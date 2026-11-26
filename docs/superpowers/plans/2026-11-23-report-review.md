# Report review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lead and manager review each topic test report and the test plan document in TMT: approve, comment with pictures, mark fixed; any later change sends the document back to review.

**Architecture:** A new `report_reviews` table (one row per plan + topic key, `@plan` = the test plan document) holds the status. Comments get `parent_id`, `resolved_at`, `resolved_by_id` and a new entity type `topic_report` (entityId = review id). One helper, `markReviewsChanged(tx, …)`, is called inside every transaction that changes a plan's runs, results, texts or header; it flips approved reviews back to draft and notifies the approver.

**Tech Stack:** Prisma 7 + hand-written SQL migration, NestJS, Zod (`@tmt/shared`), Next.js + TanStack Query, `@tmt/excel` placeholders, ExcelJS built-in workbooks.

**Spec:** `docs/superpowers/specs/2026-11-23-report-review-design.md`

## Global Constraints

- No company names, real product model names or real person names in code, seed or tests (use ACU-xx, TEAM, RA_01, v4).
- Every new route goes into `apps/api/src/modules/openapi/route-docs.ts`.
- Activity log and notifications are written inside the transaction of the change; `notifyUsers` never throws and skips the actor.
- Manager never gets `writePlans` / `execute`.
- Completed plan: comment, mark fixed, approve, un-approve allowed; texts and test plan rows not (409 `PLAN_LOCKED`).

## Deviation from the spec (builder's call)

Status lives in a new `report_reviews` table instead of columns on `topic_report_notes`: notes rows are copied across plans (`copiedFrom`) while a review belongs to exactly one plan, and the test plan document (`@plan`) has no notes row. Same fields as the spec, plus `changed_by_id` and `change_note` (the mockup's "changed by … — result of X changed").

## Review Focus

1. Run deleted after approval → its topic's review goes back to review (topic must be computed before the delete).
2. A run whose suite has a topic: a change reverts both the topic report and the sub-topic report (`runsInScope` matches suite.topic or suite name).
3. Manager posting a picture to a report comment (attachment upload permission is `comment` = tester today).
4. Reply to a reply → 422 (threads are one level).
5. Approving a topic that does not exist in the plan → 404 TOPIC_NOT_FOUND.

---

### Task 1: Shared contracts

**Files:** `packages/shared/src/enums.ts`, `logic/permissions.ts`, `schemas/review.ts` (new), `schemas/execution.ts`, `dto.ts`, `labels.ts`, `logic/messages.ts`, `index.ts`; test `packages/shared/test/review.test.ts`.

**Produces:**

- `COMMENT_ENTITY_TYPES` += `'topic_report'`; `NOTIFICATION_KINDS` += `'report_comment' | 'report_approved' | 'report_changed'`.
- `REVIEW_STATUSES = ['draft','approved']`, `PLAN_REVIEW_TOPIC = '@plan'`.
- PERMISSIONS: none changed; ROLE_SETS += `editReports: ['manager','tester','lead']`, `approveReports: ['manager','lead']`, `commentReports: ['manager','tester','lead']`.
- `reviewTopicSchema = z.object({ topic: z.string().trim().min(1).max(200) })`.
- `createCommentSchema` += `parentId: z.number().int().positive().optional()`.
- `ReportReviewDTO { id: number|null; topic: string; status: ReviewStatus; approvedBy: UserRef|null; approvedAt: string|null; changedAfterApprovalAt: string|null; changedBy: UserRef|null; changeNote: string; openComments: number }`.
- `CommentDTO` += `parentId: number|null; resolvedAt: string|null; resolvedBy: UserRef|null`.
- `reviewStatusLabel(r: {status, approvedBy, approvedAt}|null): 'Draft'|'Approved'` and `planReviewStatus(reviews: ReportReviewDTO[], topics: string[]): 'Draft'|'Approved'` (Approved only if every topic approved).
- Messages `report_comment`, `report_approved`, `report_changed` (en + th).

- [ ] Test: `can('manager','approveReports')` true, `can('tester','approveReports')` false, `can('viewer','commentReports')` false, `can('manager','writePlans')` false; `planReviewStatus` → Approved only when all approved; `createCommentSchema` accepts `topic_report` with parentId.
- [ ] Implement, `pnpm --filter @tmt/shared build`, tests pass, commit.

### Task 2: Database

**Files:** `packages/database/prisma/schema.prisma`, migration `20261127000000_report_reviews/migration.sql`.

- `enum ReviewStatus { draft approved }`; `CommentEntityType` += `topic_report`; `NotificationKind` += 3 kinds.
- `model ReportReview` (`report_reviews`): id, projectId, planId (cascade), topic, topicKey, status (default draft), approvedById?, approvedAt?, changedAfterApprovalAt?, changedById?, changeNote (default ''), createdAt, updatedAt; `@@unique([planId, topicKey])`.
- `comments`: parent_id (FK comments, cascade), resolved_at, resolved_by_id (FK users, set null); index (parent_id).
- [ ] Apply to tmt_next_dev and tmt_next_test, `db:generate`, build database, commit.

### Task 3: API reviews + change hook

**Files:** `apps/api/src/modules/execution/reviews.service.ts`, `reviews.controller.ts`, `review-changes.ts`, wire in `execution.module.ts`; call sites in `results.service.ts`, `runs.service.ts`, `run-changes.service.ts`, `plans.service.ts` (update), `topic-summary.service.ts` (saveNotes), `automation/junit-import.service.ts`; `topic-summary.controller.ts` notes → `editReports`; route-docs.

**Produces:**

- `GET plans/:planId/reviews` → `ReportReviewDTO[]` (one per topic scope of the plan + `@plan`; missing rows → id null, draft).
- `POST plans/:planId/reviews` `{topic}` (commentReports) → ensures the row, returns DTO.
- `POST plans/:planId/reviews/approve|unapprove` `{topic}` (approveReports) → DTO; approve notifies testers of the topic's runs (`report_approved`).
- `markReviewsChanged(tx: Db, a: { projectId; planId; actorId; note: string; runIds?: number[]; topics?: string[] }): Promise<void>` — no-op without approved rows; affected = `@plan` + topic keys of the given runs (suite.topic and suite.name) + given topics; sets draft, changedAfterApprovalAt=now, changedById, changeNote; notifies the approver (`report_changed`, dedupe per review + timestamp).
- [ ] e2e `apps/api/test/report-review.e2e-spec.ts`: manager approves; tester gets 403 on approve; result change by tester → status draft + changeNote + approver notified; run delete → draft; plan completed → approve OK, notes PUT 409; manager PUT notes OK, manager PUT result 403; unknown topic 404.

### Task 4: API comments threads, resolve, pictures

**Files:** `collab/comments.service.ts`, `comments.controller.ts`, `comments.mapper.ts`, `entities.queries.ts`, `attachments.service.ts`/controller (permission), route-docs.

- `resolveEntity('topic_report', id)` → review row of the project (404 `REVIEW_NOT_FOUND`), label `"<topic> report"`, plan.
- Create: permission `read` on the route; service requires `commentReports` for `topic_report`, else `comment`. parentId must be a top-level comment of the same entity (422 `BAD_PARENT`). New `topic_report` comment notifies testers of the topic + earlier participants (`report_comment`).
- `POST comments/:id/resolve`, `POST comments/:id/reopen` (commentReports; only top-level `topic_report` comments, else 422 `NOT_RESOLVABLE`).
- Attachment upload to `entity_type=comment` whose comment is `topic_report`: allowed for `commentReports`.
- [ ] e2e in the same spec file: manager comments + reply + picture upload; reply to reply 422; resolve/reopen; open count in GET reviews.

### Task 5: Exports carry the status

**Files:** `packages/excel/src/export/report-data.ts`, `placeholders.ts`; `apps/api/src/modules/templates/report-data.ts`, `test-plan-xlsx.ts`; `execution/topic-summary-xlsx.ts`, `topic-summary.service.ts` (DTO gets `review`).

- `ReportScopeInfo` += `status`, `approvedBy`, `approvedAt`; workbook `plan.reviewStatus`, `plan.approvedBy`, `plan.approvedAt`. Topic export → that review; run export → its suite's review; plan export → `planReviewStatus`.
- Built-in Team form: "Status" row under the title (`DRAFT` / `APPROVED <name> · <date>`). Built-in test plan: column "Status" per row + plan status in header.
- [ ] Unit test in excel for placeholder list; e2e: topic export contains "APPROVED" after approval.

### Task 6: Web

**Files:** `apps/web/src/lib/api/reviews.ts` (new), `lib/api/comments` hooks, `features/plans/review-bar.tsx`, `features/plans/report-comments.tsx` (new), `topic-summary-page.tsx`, `test-plan-form.tsx`, `features/reports/summary-report.tsx` (remove form mode outside a plan), notification labels, i18n th.

- `ReviewBar({plan, topic, label})`: pill Draft / Approved by X · date / Waiting for review (+ change note), Approve / Approve again / Undo approval for `approveReports`.
- `ReportComments({plan, topic})`: threads, reply, Mark fixed / Reopen, pictures (paste or pick) shown as thumbnails; count of open threads in the title.
- Topic picker items show status + open count; Test plan tab gets ReviewBar for `@plan`, comments, Status column; edit buttons for `editReports` when plan not completed.
- [ ] Web tests: review bar per role; comment post with reply + mark fixed; Reports summary page has no Team form mode.

### Task 7: Verify and deliver

- [ ] `pnpm test` (timeout 590), API e2e full, lint, build.
- [ ] Update project docs, zip, send.

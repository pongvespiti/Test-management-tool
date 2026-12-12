# Test plan rounds 2–4 (sign-off, cell comments, print / compare) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make / Check / Approve with signatures for the test plan and the topic summary reports, row review marks, comments on table cells with drawn pictures, a print / PDF view and comparison with another step.

**Architecture:** `report_reviews` gets three signature slots (who, when, PNG bytes) and a derived status; `markReviewsChanged` clears all slots of any signed document. Signatures are stored as bytes (users and review copies), no files. Cell comments are `topic_report` comments with an `anchor`. Print is a web route with print CSS (PDF = browser "Save as PDF").

**Spec:** `docs/superpowers/specs/2026-11-24-test-plan-document-design.md` (Decided 8–14, calls incl. admin approval for a manager).

## Global Constraints

- Status: `draft` (nothing signed) → `submitted` (Make) → `checked` (Check) → `approved` (Approve); approve allowed from any state; complete = approved + checked + made.
- Make: tester, lead (admins act as lead). Check: lead. Approve: manager, or admin naming a manager member (box shows "for <manager>").
- Signing needs the user's signature (422 `SIGNATURE_REQUIRED`); each slot signs once; a change after any signature clears all slots (note + notify signers).
- Reset (clear all): lead, manager, admin.
- Row marks: lead / manager own mark; editing a row clears its marks; marks do not reset signatures.
- No real names in code or tests.

## Review Focus

1. Manager approves before lead check → status approved, `complete` false; lead check later → complete.
2. Result change on a linked run after full sign-off → draft, all slots empty, all three signers notified.
3. Admin approve without `forUserId` → 422; with a non-manager → 422.
4. Signature PNG over 200 KB or not PNG/JPEG → 422.
5. Print view of a plan without table → falls back to the empty message, no crash.

---

### Task R2-1: DB + shared

- Migration `20261129000000_signoff`: `users.signature BYTEA`; `review_status` += `submitted`, `checked`; `report_reviews` += `made_by_id, made_at, made_signature, checked_by_id, checked_at, checked_signature, approved_signature, approved_for_id`; `test_plan_rows` += `lead_reviewed_by_id, lead_reviewed_at, manager_reviewed_by_id, manager_reviewed_at`.
- Shared: `REVIEW_STATUSES` 4 values; ROLE_SETS `submitReports: ['tester','lead']`, `checkReports: ['lead']`, `approveReports: ['manager']`; `approveReviewSchema {topic, forUserId?}`; `signatureSchema {image: data URL ≤ 270 000 chars}`; `rowMarkSchema {on: boolean}`.
- `ReportReviewDTO` += `made|checked|approved: SignSlotDTO | null` (`{by: UserRef; at: string; for: UserRef|null}`), `complete: boolean`; `TestPlanItemDTO` += `leadReviewed`, `managerReviewed: {by; at} | null`; `MeDTO.hasSignature`.
- `reviewStatusLabel`: Approved only when approved.

### Task R2-2: API

- `reviews`: `POST submit|check|approve|reset` (`unapprove` removed), `GET :reviewId/signature/:slot` (PNG); `markReviewsChanged` resets every signed review.
- `auth`: `PUT me/signature` (data URL), `DELETE me/signature`, `GET me/signature`.
- `test-plan`: `POST rows/:rowId/mark`; `updateRow` clears marks.
- Exports: signature images + dates in Approve / Check / Make of the built-in test plan and Team form; `?blank=1` leaves them empty; placeholders `${plan|report.makeBy,makeAt,checkBy,checkAt,approveBy,approveAt}`.
- e2e `signoff.e2e-spec.ts` covering Review Focus 1–4.

### Task R2-3: Web

- Review bar: three boxes (signature, name, date, "for …"), buttons by role, admin approve dialog (pick manager), Reset; warning before Check / Approve when rows unmarked or comments open (test plan).
- Account menu → "My signature": draw pad + upload, preview, clear.
- Test plan rows: lead ✓ / manager ✓ marks (click to toggle own).

### Task R3: Cell comments + drawing

- `comments.anchor` (text ≤ 100, `row:<id>:<field>` / `topic:<id>`), create accepts it for `topic_report`; DTO `anchor`.
- Test plan: "Review mode" → click a cell → pop-over composer (text + pictures + Draw) → open anchored threads make the cell yellow; Comments card shows the anchor, jump to cell.
- Annotate dialog: picture (picked / pasted) → box, arrow, pen, highlighter, text, undo → PNG attached.

### Task R4: Print / PDF and compare

- `/projects/:id/plans/:planId/form/print?blank=0|1`: A4 landscape, title, Doc No., signature boxes, the table (grey rows, pictures), print button; PDF via the browser.
- Test plan header: "View another step" (go to that plan's Test plan tab) and "Compare with" (plan select): changed cells outlined, new rows tagged "new" (match by topic + sub-topic name).

### Task V: Verify and deliver

- `pnpm test`, API e2e, lint, build, browser check, project docs, zip.

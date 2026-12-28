# Architecture

## System overview

```mermaid
flowchart LR
  B[Browser] -->|HTML, JS, /api/*| W[Next.js web<br/>apps/web :3000]
  W -->|proxy.ts rewrites /api/*| A[NestJS API<br/>apps/api :4000]
  A -->|Prisma + adapter-pg| D[(PostgreSQL 16)]
  A --> F[(DATA_DIR<br/>uploads, templates, secrets)]
  A -.->|optional| J[Jira Server/DC]
  C[CI / scripts] -->|Bearer API token| A
```

- The browser only ever talks to the web app. `apps/web/src/proxy.ts` forwards `/api/*` to the API
  (`API_URL`, read at runtime) so the session cookie is first-party and no CORS is needed.
- Automation (CI, JUnit upload, scripts) calls the REST API directly with a personal API token.
- Everything stateful is in PostgreSQL (data) and `DATA_DIR` (uploaded files, generated secret).

## Workspaces and dependencies

```mermaid
flowchart TD
  web[apps/web] --> shared[packages/shared]
  api[apps/api] --> shared
  api --> database[packages/database]
  api --> excel[packages/excel]
  excel --> shared
  database --> prisma[(schema.prisma<br/>migrations)]
```

| Workspace           | Responsibility                                                                     |
| ------------------- | ---------------------------------------------------------------------------------- |
| `packages/shared`   | Contract: enums, labels, Zod schemas, DTO types, permissions, pure domain logic    |
| `packages/database` | Prisma schema, SQL migrations, `createPrismaClient()`, table list for schema tests |
| `packages/excel`    | Reading/writing workbooks, CSV and JUnit parsing, template-based report generation |
| `apps/api`          | HTTP, authentication/authorisation, use cases, persistence, OpenAPI                |
| `apps/web`          | Pages, forms, data fetching, layout — no business rules that the API also enforces |

Dependencies point one way: apps → packages. Packages never import apps; `shared` imports nothing
from the others.

## API structure (`apps/api/src`)

| Folder                                             | Content                                                                                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `common/`                                          | decorators (`@ProjectPermission`, `@AdminOnly`, `@SessionOnly`), guards, error filter, CSRF, rate limiter                             |
| `config/`                                          | `env.schema.ts` (Zod) and the typed `AppConfig`                                                                                       |
| `prisma/`                                          | `PrismaService` (single client)                                                                                                       |
| `modules/auth`, `users`                            | sign-in, sessions, password change, API tokens, user administration                                                                   |
| `modules/projects`                                 | projects, members, roles, project settings, releases and their builds                                                                 |
| `modules/library`                                  | suites, sections, test cases, versions, review workflow, shared steps                                                                 |
| `modules/imports`                                  | Excel import wizard (preview, dry run, commit), JUnit import                                                                          |
| `modules/execution`                                | plans, runs (also one project-wide run list), run cases, results, history, bulk actions                                               |
| `modules/defects`                                  | defects, links to run cases, workflow transitions                                                                                     |
| `modules/templates`                                | report templates (upload, check, default)                                                                                             |
| `modules/reports`                                  | run report, plan/run Excel export, trend, summary by dimensions (+ saved views), reopens, schedule                                    |
| `modules/reports` (`traceability`, `compare`)      | requirement → case → result → defect table; comparison of two runs or builds; `build-matrix` = latest result per case over 2–8 builds |
| `modules/dimensions`                               | environment dimension lists of a project (Platform → OS ver / Mobile model), stored with the project                                  |
| `modules/requirements`                             | requirements table, Excel import, read-only Jira import/refresh, links to cases                                                       |
| `modules/sessions`                                 | exploratory sessions: charter, time box, notes timeline, linked defects                                                               |
| `modules/dashboard`                                | release overview, results per build, readiness, retest queue, topics, due runs, requirement coverage                                  |
| `modules/run-units`                                | the AC unit a run tested: IDs as read, matching with the catalog, environment fill, check before a plan is completed                  |
| `modules/topics`                                   | progress by topic → suite → run in a release (whole team or one person), runs still to hand out, handing a run to a person            |
| `modules/my-work`                                  | cases waiting for the signed-in user and a day/week summary of their results                                                          |
| `modules/notifications`                            | in-app notifications: assignment, calendar reminders (sweep), retest, changed requirement                                             |
| `modules/devices`                                  | test device registry (units, phones, routers) with check-out / return                                                                 |
| `modules/stands`                                   | lab test stands (not per project): zones, stands, bookings, install requests, stand sheet import                                      |
| `modules/catalog`                                  | product catalog (not per project): AC models, classes, SW/EEPROM sets and periods, functions and declared spec, history, Excel import |
| `modules/collab`                                   | comments, attachments                                                                                                                 |
| `modules/integrations`                             | Jira settings and client                                                                                                              |
| `modules/automation`                               | JUnit XML upload for CI                                                                                                               |
| `modules/activity`, `storage`, `openapi`, `health` | audit log, file storage, OpenAPI document, health check                                                                               |

Request flow:

```mermaid
sequenceDiagram
  participant C as Client
  participant G as Guards (auth, project access)
  participant K as Controller
  participant S as Service
  participant P as Prisma
  C->>G: HTTP + cookie or Bearer token
  G->>G: session/token, CSRF header, role ≥ required
  G->>K: CurrentUser, CurrentProject
  K->>K: validate Body/Query/Param with shared Zod schema
  K->>S: use case
  S->>P: $transaction (data + ActivityService.log)
  S-->>K: DTO (mapper)
  K-->>C: JSON, or { error: { code, message, details } }
```

Errors always have the same shape, with a stable `UPPER_SNAKE` code that the web maps to field
messages or toasts.

The OpenAPI document (`/api/v1/openapi.json`, Swagger UI at `/api/docs`) is generated from the
controllers and the shared Zod schemas, then completed with human-written titles, sections and
success responses from `modules/openapi/route-docs.ts`. The "REST API" page of the web app renders
that document, so the reference can never drift from the code.

## Web structure (`apps/web/src`)

`app/` holds routes only (`page.tsx` renders one feature component), `features/<feature>/` holds the
pages and their components, `components/ui` the shadcn/ui primitives, `components/common` shared
building blocks, `services` the REST client with one React Query hook set per resource, and
`providers/` auth, project and query providers. See [conventions.md](conventions.md).

## Data model

Authorisation roles per project: `viewer < manager = developer < tester < lead`. What a role may do is decided only by the matrix in
`packages/shared/src/logic/permissions.ts`: a lowest role per action (`PERMISSIONS`), or an exact set where the rank does
not fit (`ROLE_SETS`). A manager sees the Team page, hands out topics, and creates, edits and deletes releases and builds
like a lead, but records no results; testers manage builds, not releases; a developer works on defects only. Administrators manage users and can see
every project. The ERD shows ownership (a project owns its data); optional "created by / assigned
to" links to `User` are omitted for readability.

```mermaid
erDiagram
  User ||--o{ Session : has
  User ||--o{ ApiToken : owns
  User ||--o{ ProjectMember : "member of"
  Project ||--o{ ProjectMember : has
  Project ||--o{ Release : has
  Project ||--o{ Suite : has
  Project ||--o{ SharedStep : has
  Project ||--o{ TestPlan : has
  Project ||--o{ Defect : has
  Project ||--o{ ReportTemplate : has
  Project ||--o{ Attachment : has
  Project ||--o{ Comment : has
  Project ||--o{ Import : has
  Project ||--o{ ProjectIntegration : "integrates (one per kind)"
  Project ||--o{ ActivityLog : audits
  Project ||--o{ Requirement : has
  Requirement ||--o{ RequirementCase : "tested by"
  TestCase ||--o{ RequirementCase : "tests"
  Project ||--o{ ExploratorySession : has
  ExploratorySession ||--o{ ExploratoryNote : "timeline"
  ExploratorySession ||--o{ ExploratoryDefect : "found"
  Defect ||--o{ ExploratoryDefect : "found in session"
  Project ||--o{ SavedView : "summary views"
  Suite ||--o{ Section : "organised in"
  Section ||--o{ Section : "sub-sections"
  Suite ||--o{ TestCase : contains
  Section |o--o{ TestCase : groups
  TestCase ||--o{ TestCaseVersion : "history"
  Release |o--o{ TestPlan : "tested in"
  Release ||--o{ Build : "has builds"
  Build |o--o{ TestRun : "tested on"
  Build |o--o{ Defect : "found in / fixed in"
  TestPlan ||--o{ TestRun : has
  Suite ||--o{ TestRun : "executed from"
  TestRun ||--o{ RunCase : "snapshots"
  TestCase |o--o{ RunCase : "source of"
  RunCase ||--o{ RunCaseResult : "result history"
  TestRun |o--o{ TestRun : "re-run of"
  Defect ||--o{ DefectLink : "found in"
  RunCase |o--o{ DefectLink : "linked"
  Release |o--o{ Defect : "found/fixed in"
  ReportTemplate }o--|| Attachment : "stored as"
  TestPlan }o--o| ReportTemplate : "uses"
```

How the team's words map to the model:

| Team wording                             | In the tool                                                         |
| ---------------------------------------- | ------------------------------------------------------------------- |
| Product / project (e.g. "Smart control") | Project                                                             |
| Step (e.g. 1.1.7, 1.1.8)                 | Release                                                             |
| Application build (e.g. `1.1.7(2.0.0)`)  | Build, listed under its release; chosen on each run                 |
| Test topic (system test, modbus test, …) | Suite                                                               |
| Test report document                     | Test plan (belongs to one release)                                  |
| One device / configuration               | Run (Test ID) with its environment entries (model, firmware, phone) |

Reports added later, all computed on request (no stored aggregates):

- **Summary** counts the run cases of the runs in scope by environment dimension (Platform, OS ver,
  Mobile model, App version, Unit model, FW version, Router …) and the built-ins topic / release /
  build. One run is one environment, so every run case counts once, in the cell of its run. Views
  (rows, columns, filters) can be saved per user or shared with the project (`saved_views`).
- **Traceability** joins requirements, the cases that test them and the latest results and defects.
  A case counts for a requirement when it is linked in the table (`requirement_cases`) or writes the
  key in its References text (key spellings such as `req 1` and `REQ-1` are the same key). Deleted,
  deprecated and archived cases do not count. Requirements come from Excel/CSV (column mapping,
  preview, one transaction), from Jira (read only: by issue keys or JQL, refreshed on demand; Jira is
  the authority for the title, description and status of those requirements) or are typed in.
  PDF and meeting-minutes sources are kept as a text reference (`source_ref`) only.
- **Compare** shows, per library case, the result on two runs or the latest result on two builds and
  what changed (a case that passed and now fails is a regression).
- **Schedule** (Gantt) places plans and runs on their planned dates (plan start/due, run due date),
  by topic or person.
- **Reopens** counts how often a defect was reopened from the activity log (entity `defect`, to =
  `reopened`), by release, build, platform and topic, and lists defects reopened twice or more.
- **Exploratory sessions** (`exploratory_sessions`, notes, linked defects) are unscripted, time-boxed
  testing with a charter; they belong to a release and optionally a build and can cite requirements
  in their references.
- **Requirement changes.** When the title or description of a requirement changes (edit, Excel
  re-import, Jira refresh) it is flagged `needsReview` (`text_changed_at` later than `reviewed_at`)
  until someone confirms the cases are still right; the testers of open runs that contain those
  cases are notified. A change of the source document alone does not flag.
- **Notifications** (`notifications`) are per user and project, created by the events above plus
  run assignment, a topic handed out and a defect set to resolved (retest). Calendar events have no
  event of their own, so `ReminderScheduler` runs `RemindersService.sweepAll` every
  `REMINDER_SWEEP_MINUTES` (0 = off) and finds: runs due soon (2 days) or overdue (to the tester),
  releases ending or past their end with open plans (to the leads and managers), stand bookings starting soon
  (to the booking's tester), devices held longer than `DEVICE_HELD_REMINDER_DAYS` (to the holder).
  A user listing notifications also gets their own run reminders up to date, so they still appear
  with the sweep off. Each notification has a `dedupe_key`, so a repeated sweep never notifies twice.
  In-app only; there is no e-mail.
- **Devices** (`devices`) are the physical units, phones and routers of a project. A device is held
  exactly when it is `in_use` (database check constraint); taking one is a conditional update, so
  two people cannot both get it; the holder or a lead returns it; a held device cannot be sent to
  repair.
- **Product catalog** (`catalog_*`, ADR-011) belongs to all projects: `catalog_models` (code with `**`), `catalog_classes`
  (one size of a model, one may be the reference class), `catalog_configurations` (a set of four SW/EEPROM IDs) used in
  periods by `catalog_class_configurations`, `catalog_functions` and `catalog_specs` (declared spec per model and
  control path), `catalog_function_headers` and `catalog_imports` (Excel import; the file itself is not kept) and
  `catalog_changes` (history). `app_versions` and `catalog_app_supports` hold the app support plan (no row = Not set);
  its board is grouped by a pure function of `packages/shared` from the lists of models and versions, without a route of
  its own; AC models counts and filters the same places. `catalog_server_features` and `catalog_server_enablements` hold
  what the server switches on, per class and per market or all of them (`market` empty; no row = Not recorded, which is
  not Off), since which app version; what a whole model shows is worked out by pure functions of `packages/shared`.
  `catalog_proposals` are requests of testers to change the SW/EEPROM set of a class, each with a run as evidence and at
  most one waiting per class and four IDs; approving one writes the set like a direct change. `run_configurations` holds the
  unit of a run (one row per run): the class and four IDs as they were read, which never change, and the link to the set or
  the request they stand for. A correction moves links, also of completed plans, and never writes `test_runs`, so reports
  and signatures stay. The environment text of the run stays the only source of the reports; saving a unit fills its empty
  rows. What a person sees of the run
  behind a request is decided in one mapper of the API: its members and admins all, other leads and managers no project,
  plan and environment, everybody else no sender, note and reason either. Earlier tests of a
  unit (Compare SW/EEPROM, the page of a model) are not stored: they are read from `run_configurations` and the results,
  a test being a linked run with a case that is OK, OK with condition or NG, of its own class only. Every
  write takes its locks in one order: codes, sets, functions, server features, app versions, then models, classes and
  sizes. Leads and managers edit and approve; testers send requests; the server team (`users.is_server_team`) edits the server features and nothing else;
  everyone signed in but technicians reads.
- **Test stands** (`stand_zones`, `stands`, `stand_bookings`, `stand_requests`, `stand_issues`) belong to the lab,
  not to a project. Bookings of one stand may not overlap (checked under a row lock on the stand,
  409 `STAND_BOOKED`). A request goes requested → accepted (with the day the technician will do it)
  → done, or is rejected (reason) or cancelled; done writes the requested model to the stand.
  A request of kind `other` (work without a stand, e.g. making a cable) has a free `title` and an optional stand;
  completing it writes nothing to the stand and the technician's yearly report counts it in its own column.
  Bookings are whole days or hours (`start_minute` / `end_minute`, overlap checked to the minute)
  and name who tests. Every change of the unit on a stand is kept in `stand_events` (done
  request, hand edit, sheet import) with the project and who did it, for the unit history and the
  technician's year (`GET /stands/work`).
  Each step notifies the other side with a lab-wide notification (`notifications.project_id`
  null). Users with `is_technician` pass the auth guard only on routes marked `@TechnicianAllowed`
  and cannot be project members, so they never see test cases. `users.is_server_team`, also set by an
  admin and never together with technician, limits nothing; its only right is to edit the server
  features of the product catalog.
- **Notifications in the reader's language.** A notification stores its title and body as a
  message key with values (`notifications.message`, templates in `packages/shared/src/logic/messages.ts`);
  the web renders them in English or Thai, older rows keep their English text.
- **Evidence uploads** stream to `DATA_DIR/tmp/uploads` (hashed on the way) and are renamed into
  storage, up to `MAX_ATTACHMENT_MB`. The web forwards them with a route handler under `/upload`
  instead of the `/api` proxy, which would hold the body in memory.
- **Report template tables.** Besides `runs`, `cases` and `envList`, any sheet of a template can
  repeat rows for `${table:requirements.*}` (requirements that the plan's case rows test, by link
  or by citing the key, with their results and open defects), `${table:dimensions.*}` (results by
  environment label value and build) and `${table:sessions.*}` (exploratory sessions of the plan's
  release). They are built from the run snapshots and the project's requirements and sessions.
- **Language.** Every page can be shown in Thai (account menu). The English text is the key:
  `useT()` gives `t(text, values?)`, toasts and dialogs use `translateNow()`; the Thai wording lives
  in `apps/web/src/lib/i18n/th/` (one file per area, `kept.ts` lists texts that stay English). A text
  without an entry shows in English. `th-coverage.test.ts` fails when a text written in the sources
  has no Thai (the stands page keeps its own dictionary and test). Each page has an ⓘ next to its
  title (`PageHeader help="…"`, wording in `components/common/page-help-content.ts`, English and
  Thai) with a link to the manual.

A run may name a build of its plan's release (422 `BAD_BUILD` otherwise). Defects take a
"found in" and a "fixed in" build; a defect reported from a result starts with the build of that
run. A build that runs or defects use cannot be deleted (409 `BUILD_IN_USE`).

Design rules behind the model (details in the ADRs):

- **Run cases are snapshots** of the library case at the time the run is created, so editing the
  library never rewrites history; every result change is appended to `RunCaseResult` (ADR-003).
- **Deleting a project cascades** to everything it owns; references to users use `SET NULL` so
  removing an account keeps the audit trail; a suite used by a run cannot be deleted (`RESTRICT`).
- **Custom fields** of a suite are stored as JSONB on the case and described by the suite's
  field definitions (ADR-005).
- **Document numbers** of plans follow a per-project pattern (`{YY}TR-…-{MM}-{SEQ}`) and are unique
  per project.
- **Secrets** (Jira token) are sealed with AES-256-GCM; passwords use scrypt; session and API
  tokens are stored only as SHA-256 hashes (ADR-004, 007, 008).

## Testing strategy

| Level      | Tool                           | Scope                                                         |
| ---------- | ------------------------------ | ------------------------------------------------------------- |
| Unit (API) | Jest + `createPrismaMock()`    | services, guards, mappers, pure helpers                       |
| Unit (web) | Jest + Testing Library + jsdom | pages and components against a stubbed `fetch`                |
| Contract   | Jest (`packages/database`)     | schema contains the expected tables/columns                   |
| End to end | Jest + supertest + PostgreSQL  | HTTP → database for every module, permissions and error codes |

# CLAUDE.md — Test Management Tool (TMT)

> ไฟล์นี้สรุปบริบทของโปรเจกต์ให้ Claude Code อ่านก่อนทำงาน รายละเอียดเฉพาะแต่ละส่วนอยู่ใน `CLAUDE.md`
> ของโฟลเดอร์นั้น ๆ (`apps/api`, `apps/web`, `packages/*`)

## โปรเจกต์นี้คืออะไร

เว็บแอป **on-premise** สำหรับทีมทดสอบ (QA) ใช้จัดการ test case, test plan, test run, defect และรายงาน
เป็นการ refactor เครื่องมือเดิม (เวอร์ชันแรกใช้ Fastify/Drizzle) มาเป็น typed monorepo โดย **คงดีไซน์ที่
ได้รับอนุมัติแล้ว (approved mockup) ไว้เหมือนเดิม**

ศัพท์ของทีม → ในระบบ:

| ทีมเรียกว่า                              | ในระบบ                                                   |
| ---------------------------------------- | -------------------------------------------------------- |
| Product / project (เช่น "Smart control") | Project                                                  |
| Step (เช่น 1.1.7, 1.1.8)                 | Release                                                  |
| Application build (เช่น `1.1.7(2.0.0)`)  | Build (อยู่ใต้ release, เลือกในแต่ละ run)                |
| Test topic (system test, modbus test, …) | Suite                                                    |
| เอกสาร Test report                       | Test plan (อยู่ใน release เดียว, มีเลขเอกสาร)            |
| อุปกรณ์ / configuration หนึ่งชุด         | Run (Test ID) พร้อม environment (model, firmware, phone) |

ฟีเจอร์หลักที่มีแล้ว: library (suite/section/case/version/review/shared steps), Excel/CSV/JUnit import,
plan/run/result history, defect workflow, report จาก Excel template ของทีม, รายงาน Summary / Trend /
Traceability / Compare / Schedule (Gantt) / Reopens, requirements (Excel + Jira แบบอ่านอย่างเดียว),
exploratory sessions, dashboard, topics, my work, in-app notifications, device registry (ยืม-คืน),
**Test stands ของแล็บ** (zone, การจองรายวัน/รายชั่วโมง, คำขอติดตั้งถึงช่าง, ประวัติยูนิต, บัญชีช่าง),
API token, Jira integration, เมนู/ชื่อหน้าภาษาไทย–อังกฤษ, แนบหลักฐาน (evidence) ได้ถึง 500 MB

## เทคโนโลยี

| ส่วน     | Stack                                                                            |
| -------- | -------------------------------------------------------------------------------- |
| Frontend | Next.js 16 (App Router) · React 19 · shadcn/ui · Tailwind CSS 4 · TanStack Query |
| Backend  | NestJS · REST + OpenAPI (Swagger) · Zod schema ใช้ร่วมกับเว็บ                    |
| Database | PostgreSQL 16 · Prisma 7 (adapter-pg, SQL migrations)                            |
| Tooling  | pnpm 10 workspaces · Turborepo · TypeScript strict · Jest 30 · oxlint · Prettier |
| Deploy   | Docker Compose บนเซิร์ฟเวอร์เดียว (db → migrate → api → web), Node ≥ 22.12       |

```
apps/api        NestJS REST API              → apps/api/CLAUDE.md
apps/web        Next.js web app              → apps/web/CLAUDE.md
packages/shared contract (enum, Zod, DTO, permission, domain logic) → packages/shared/CLAUDE.md
packages/database Prisma schema + migrations → packages/database/CLAUDE.md
packages/excel  Excel/CSV/JUnit import + report จาก template → packages/excel/CLAUDE.md
packages/jest-config, packages/tsconfig  preset ที่ใช้ร่วมกัน
docs/           architecture.md, conventions.md, deployment.md, adr/
scripts/        backup.sh, restore.sh
```

ทิศทาง dependency: apps → packages เท่านั้น, `shared` ไม่ import แพ็กเกจอื่น
เบราว์เซอร์คุยกับเว็บอย่างเดียว เว็บ proxy `/api/*` ไป API (`apps/web/src/proxy.ts`) ส่วนการอัปโหลดไฟล์ใหญ่
ใช้ route handler `/upload` แทน

## คำสั่งที่ใช้บ่อย

```bash
pnpm bootstrap          # install → prisma generate → build → migrate → seed demo
pnpm dev                # API :4000, web :3000  (Swagger: :4000/api/docs)
pnpm typecheck && pnpm lint && pnpm format:check
pnpm test               # unit ทั้งหมด
pnpm test:e2e           # API e2e — ล้าง schema ของ TEST_DATABASE_URL ทิ้ง! ห้ามชี้ไป DB จริง
pnpm db:migrate         # สร้าง migration หลังแก้ schema.prisma (dev)
docker compose up -d --build
```

บัญชี demo: `demo.lead`, `demo.manager`, `demo.tester`, `demo.viewer`, `demo.tech` (ช่าง) — รหัสคือ
`SEED_USER_PASSWORD`; `admin` สร้างตอนเริ่มครั้งแรก (รหัสชั่วคราวพิมพ์ใน log, ต้องเปลี่ยนตอนล็อกอินแรก)

## ข้อกำหนดสำคัญ (ห้ามละเมิด)

1. **ห้าม hard-code config** — ทุกอย่างมาจาก env ที่ validate ตอนเริ่ม (`apps/api/src/config/env.schema.ts`,
   `apps/web/src/lib/env.ts`, ดู `.env.example`) ค่าคงที่ของโดเมนอยู่ใน `@tmt/shared`
2. **Contract มีที่เดียว** — Zod schema, DTO, enum, label, permission อยู่ใน `packages/shared`
   ห้ามประกาศซ้ำใน app
3. **คงดีไซน์ที่อนุมัติแล้ว** — page header + card บนพื้นเทา, palette ใน `globals.css`, สีสถานะจาก
   `src/lib/status.ts`, ใช้ shadcn/ui + lucide
4. **Run case เป็น snapshot** ของ library case; ผลทุกครั้ง append ลง `RunCaseResult` (ADR-003)
5. **Report คำนวณตอนขอ** จาก history (ไม่เก็บ aggregate) และ export โดยเติม Excel template ที่ทีมควบคุม
   (ADR-002, 009)
6. **สิทธิ์**: role ต่อโปรเจกต์ `viewer < manager < tester < lead` (manager ดูหน้า Team / แจก topic ได้
   แต่บันทึกผลไม่ได้), admin จัดการผู้ใช้; **บัญชีช่าง (`is_technician`) เข้าได้เฉพาะ route test stands**
   (403 `TECHNICIAN_NOT_ALLOWED`) และเป็นสมาชิกโปรเจกต์ไม่ได้
7. **Test stands เป็นของแล็บ ไม่ใช่ของโปรเจกต์**; การจองห้ามซ้อนกัน (ล็อกแถว stand, 409 `STAND_BOOKED`,
   ตรวจถึงระดับนาที)
8. ทุกการเปลี่ยนแปลงเขียน activity log ใน transaction เดียวกัน; error รูปแบบเดียว
   `{ error: { code, message, details? } }` ด้วย code `UPPER_SNAKE` ที่คงที่
9. **ความปลอดภัย**: scrypt, HTTP-only session cookie + CSRF header, rate limit/lock-out ต่อ username,
   token เก็บเป็น SHA-256, Jira token เข้ารหัส AES-256-GCM ด้วย `APP_SECRET`
10. **ภาษา**: โค้ด/คอมเมนต์/commit เป็นภาษาอังกฤษ; UI เป็นอังกฤษและมีคำแปลไทยใน
    `apps/web/src/lib/i18n/th.ts` (หน้า Test stands ใช้ภาษาไทยเป็นหลัก, `features/stands/stand-i18n.ts`);
    notification เก็บเป็น message key (`packages/shared/src/logic/messages.ts`) แสดงตามภาษาผู้อ่าน
11. ทุกโมดูล/หน้าใหม่ต้องมีเทสต์; ทุก route ใหม่ต้องมี entry ใน `route-docs.ts` (มี e2e ตรวจ)
12. Commit เล็ก ๆ หัวข้อแบบ imperative (`feat(api): …`, `fix: …`), ห้าม commit `.env` หรือไฟล์ข้อมูลลูกค้าจริง
13. ต้องรันได้หลัง **corporate proxy** (ส่ง `HTTPS_PROXY` ตอน build, อนุญาต `binaries.prisma.sh`)

อ่านเพิ่ม: `docs/architecture.md` → `docs/conventions.md` → `docs/deployment.md` → `docs/adr/`

## สถานะล่าสุด

- งานล่าสุด (2026-11-16): จอง stand รายชั่วโมงพร้อมระบุผู้ทดสอบ, ประวัติยูนิตบน stand (`stand_events`),
  สรุปงานของช่างรายปี (`GET /stands/work`), notification ภาษาไทย
- Migration ล่าสุด: `20261122000000_stand_history`
- CI (`.github/workflows/ci.yml`): format, lint, typecheck, build, unit + coverage, e2e (PostgreSQL), Docker build

## งานที่ค้างอยู่ / สิ่งที่ตกลงในแชทเดิม

<!--
  วางสรุปจากแชทเดิมบน claude.ai ลงในส่วนนี้ ใช้ prompt นี้ในแชทเดิมได้เลย:

  "ช่วยสรุปเพื่อย้ายงานไป Claude Code เป็น Markdown โดยแบ่งหัวข้อ:
   1) ข้อตกลง/การตัดสินใจที่ทำไว้ (ที่ยังไม่อยู่ใน docs ของ repo)
   2) งานที่ค้าง เรียงตามความสำคัญ พร้อมเงื่อนไขว่าเสร็จเมื่อไร
   3) บั๊กหรือปัญหาที่รู้แล้วแต่ยังไม่แก้
   4) ข้อมูลหน้างาน (เซิร์ฟเวอร์, proxy, ผู้ใช้, ไฟล์ stand sheet) ที่ต้องรู้ — ห้ามใส่รหัสผ่าน/secret"
-->

### ข้อตกลงเพิ่มเติม

- _(วางจากแชทเดิม)_

### งานที่ค้าง (เรียงตามความสำคัญ)

- [ ] _(วางจากแชทเดิม)_

### ปัญหาที่รู้แล้วแต่ยังไม่แก้

- _(วางจากแชทเดิม)_

### ข้อมูลหน้างาน (deploy / pilot)

- _(วางจากแชทเดิม — ห้ามใส่รหัสผ่านหรือ secret)_

# CLAUDE.md — apps/api (`@tmt/api`, NestJS)

REST API ของ TMT: auth/authorisation, use case, persistence, OpenAPI. อ่าน `../../CLAUDE.md` ก่อน

## โครงสร้าง

```
src/
  common/     decorators (@ProjectPermission, @AdminOnly, @SessionOnly, @TechnicianAllowed, @ApiErrorCodes),
              guards, errors (AppException), http, security (CSRF, rate limit), types
  config/     env.schema.ts (Zod) + AppConfig — inject AppConfig, ห้ามอ่าน process.env ตรง ๆ
  prisma/     PrismaService (client เดียว) → this.prisma.db
  modules/<feature>/  *.module.ts, *.controller.ts, *.service.ts, *.queries.ts, *.mapper.ts, *.spec.ts
  scripts/    seed.ts, demo-data.ts  (pnpm db:seed)
test/         *.e2e-spec.ts + helpers.ts (createTestApp, createUser, login), unit fixtures ใน test/unit
```

โมดูล: auth, users, projects, library, imports, execution, defects, templates, reports (+traceability,
compare), dimensions, requirements, sessions, dashboard, topics, my-work, notifications, devices,
**stands** (ของแล็บ), collab, integrations (Jira), automation (JUnit), activity, storage, openapi, health

## กฎการเขียนโค้ด

- **Controller** = HTTP เท่านั้น; ทุก project route มี `@ProjectPermission('<key>')` (key อยู่ใน
  `PERMISSIONS` ของ `@tmt/shared`), validate ด้วย `@Body({ schema })` / `@Query({ schema })` /
  `@Param('x', ID)` ใช้ Zod จาก shared — ห้าม validate เอง
- **ทุก route ใหม่ต้องเพิ่มใน `src/modules/openapi/route-docs.ts`** — `test/openapi.e2e-spec.ts` จะ fail ถ้าขาด
- **Error**: โยน `AppException` helper (`notFound`, `conflict`, `unprocessable`, `forbidden`) พร้อม code
  `UPPER_SNAKE` คงที่; unique violation ใช้ `isUniqueViolation(e, 'constraint')`
- **Data**: Prisma เท่านั้น; ถ้าจำเป็นต้อง raw ใช้ `$queryRaw` แบบ tagged template; งานหลายขั้นใช้
  `this.prisma.db.$transaction(async (tx) => …)` แล้วส่ง `tx` ต่อ
- **Audit**: ทุกการเปลี่ยนแปลงเรียก `ActivityService.log(tx, …)` ใน transaction เดียวกัน
- **Project scoping**: ทุก query กรองด้วย project id จาก `@CurrentProject()`; id ของโปรเจกต์อื่น → 404/422
- ข้ามโมดูลได้ผ่าน `*.queries.ts` / `*.mapper.ts` หรือ service ที่ export — ห้าม import controller
- **ESM (NodeNext)**: relative import ลงท้าย `.js`; dependency ต้องเป็น ESM หรือ CJS ธรรมดา (Jest รัน native ESM)
- บัญชีช่างผ่าน guard เฉพาะ route ที่มี `@TechnicianAllowed`; notification ระดับแล็บมี `project_id = null`
- ไฟล์ evidence stream ลง `DATA_DIR/tmp/uploads` (hash ระหว่างทาง) แล้ว rename เข้า storage
  สูงสุด `MAX_ATTACHMENT_MB`; ไฟล์ import/template ตรวจในหน่วยความจำ สูงสุด `MAX_UPLOAD_MB`

## เทสต์

```bash
pnpm --filter @tmt/api test        # unit: สร้าง service ตรง ๆ กับ createPrismaMock()
pnpm --filter @tmt/api test:e2e    # e2e: PostgreSQL จริงจาก TEST_DATABASE_URL (ถูก drop/สร้างใหม่!)
```

- `import { describe, expect, it, jest } from '@jest/globals'`
- Unit: assert Prisma call ที่สำคัญ (where, data) และ error code
- E2E: ครอบคลุม HTTP → DB, สิทธิ์ของแต่ละ role และ error code ของทุกโมดูล
- เพิ่มตารางใหม่ → อัปเดต `ALL_TABLES` ใน `packages/database/src/tables.ts` ด้วย (ใช้ล้าง DB เทสต์)

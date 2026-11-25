# CLAUDE.md — packages/shared (`@tmt/shared`)

**Contract เดียว** ที่ทั้ง API และเว็บใช้ร่วมกัน — ห้ามประกาศ DTO / enum / schema ซ้ำใน app

```
src/
  enums.ts, labels.ts, constants.ts   สถานะ, ป้ายชื่อ, ค่าคงที่ของโดเมน (limit ที่เป็นส่วนของ contract)
  dto.ts                              response DTO types
  schemas/*.ts                        Zod request schemas ต่อโดเมน (library, execution, stands, …)
  logic/                              pure domain logic:
    permissions.ts   PERMISSIONS: permission key → role ขั้นต่ำ (viewer < manager < tester < lead)
    doc-no.ts        เลขเอกสาร test plan ({YY}TR-TEAM-{MM}-{SEQ})
    references.ts    แยก requirement key จากข้อความ References (`req 1` = `REQ-1`)
    messages.ts      template ข้อความ notification (EN/TH) เก็บเป็น message key + values
    env-dimensions.ts, summary-view.ts, matrix.ts, metrics.ts, steps.ts, text.ts
```

กฎ:

- **ไม่ import แพ็กเกจอื่นใน monorepo** (dependency มีแค่ `zod`), ต้องเป็น pure function ไม่มี I/O
- เปลี่ยน schema/enum แล้วต้องตรวจทั้ง `apps/api` และ `apps/web` (`pnpm typecheck` ที่ root)
- เพิ่ม message ของ notification ต้องมีทั้งอังกฤษและไทย และ row เก่าที่เป็นข้อความอังกฤษต้องยังแสดงได้
- Build ด้วย tsup (`pnpm --filter @tmt/shared build`) — app ใช้ไฟล์ใน `dist`, แก้แล้วต้อง build ใหม่
  (Turborepo จัดการให้เมื่อรันจาก root)
- เทสต์ใน `test/**/*.test.ts`; logic ทุกตัวควรครอบคลุมทุก branch

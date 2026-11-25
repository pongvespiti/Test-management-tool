# CLAUDE.md — packages/database (`@tmt/database`)

Prisma 7 schema, SQL migrations และ `createPrismaClient()` (node-postgres adapter) สำหรับ PostgreSQL 16

```
prisma/schema.prisma        โมเดลทั้งหมด
prisma/migrations/          SQL migrations (ชื่อ YYYYMMDDHHMMSS_<name>; ล่าสุด 20261122000000_stand_history)
prisma.config.ts            อ่าน DATABASE_URL
src/client.ts               createPrismaClient()
src/tables.ts               ALL_TABLES — รายชื่อตารางทั้งหมด (ใช้ล้าง DB เทสต์ + contract test)
src/generated/              ไฟล์ที่ Prisma generate (ไม่ commit)
test/schema-contract.test.ts  ตรวจว่า schema มีตาราง/คอลัมน์ที่คาดไว้
```

ขั้นตอนเมื่อแก้ schema:

1. แก้ `schema.prisma` → `pnpm db:migrate` (dev) เพื่อสร้าง migration ใหม่ ตรวจ SQL ที่ได้
2. **ตารางใหม่ต้องเพิ่มใน `ALL_TABLES`** และอัปเดต contract test
3. ใช้ check constraint / row lock ใน DB สำหรับกฎที่ต้องไม่หลุด (เช่น device `in_use`, การจอง stand ห้ามซ้อน)
4. Production ใช้ `pnpm db:deploy` (ใน Docker คือ service `migrate` ก่อน API start) — ห้ามแก้ migration
   ที่ deploy ไปแล้ว ให้สร้างใหม่แทน

หลักการของโมเดล:

- ลบ project → cascade ทุกอย่างที่เป็นเจ้าของ; อ้างอิง user ใช้ `SET NULL` (เก็บ audit ไว้);
  suite ที่ run ใช้อยู่ลบไม่ได้ (`RESTRICT`)
- Run case เป็น snapshot, ผลเป็น append-only (`run_case_results`)
- Custom field ของ suite เก็บเป็น JSONB บน case
- Test stands (`stand_zones`, `stands`, `stand_bookings`, `stand_requests`, `stand_events`) ไม่ผูกกับ
  project; notification ระดับแล็บมี `project_id` เป็น null
- Prisma engine ดาวน์โหลดจาก `binaries.prisma.sh` — หลัง proxy ต้องอนุญาตโดเมนนี้

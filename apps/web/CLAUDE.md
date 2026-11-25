# CLAUDE.md — apps/web (`@tmt/web`, Next.js App Router)

หน้าเว็บ, ฟอร์ม, การดึงข้อมูล และ layout ของ TMT ไม่มี business rule ที่ซ้ำกับฝั่ง API อ่าน `../../CLAUDE.md` ก่อน

## โครงสร้าง

```
src/
  app/                 route เท่านั้น: page.tsx render feature component เดียว + metadata
                       (app)/ หน้าหลังล็อกอิน, (auth)/ หน้า sign-in, upload/ route handler ส่งไฟล์ใหญ่ไป API
  proxy.ts             forward /api/* → API_URL (อ่านตอน runtime) ให้ cookie เป็น first-party
  features/<feature>/  <feature>-page.tsx, dialog, table, hooks use-*.ts, เทสต์ *.test.tsx
  components/ui/       shadcn/ui primitives (แก้เฉพาะ design token)
  components/common/   ชิ้นส่วนที่ใช้ร่วม (status pill, page header, combobox, list controls …)
  components/layout/   app shell (header, sidebar, project switcher, user menu)
  lib/api/             REST client + React Query hooks ต่อ resource (query key `qk` ใน keys.ts)
  lib/                 routes.ts, forms, format, status.ts (สี), i18n/, upload-*, env.ts
  providers/           auth, project, React Query
  test/                setup, render helpers, mocks (next-navigation)
```

## กฎ

- **ดีไซน์ต้องตาม mockup ที่อนุมัติ**: page header + card บนพื้นเทา, palette ใน `src/app/globals.css`,
  สีสถานะจาก `src/lib/status.ts`, ไอคอน lucide (stroke 1.8 ใน navigation), shadcn/ui + Tailwind;
  ห้าม inline style ยกเว้นสีแบบ dynamic
- **ห้าม `fetch` ใน component** — ใช้ hooks ใน `src/lib/api/*`; mutation ต้อง invalidate `qk` ที่เกี่ยวข้อง
- **ฟอร์ม**: `react-hook-form` + `formResolver(sharedSchema)` + `Form*` components; map error code จาก
  server (เช่น `PROJECT_KEY_TAKEN`) เป็น field error ด้วย `form.setError`, อื่น ๆ ใช้ `notifyError`
- **ลิงก์**: สร้าง URL ด้วย `routes` จาก `src/lib/routes.ts`; state ของ filter/รายการที่เลือกอยู่ใน search
  params และ component ที่อ่านต้องอยู่ใต้ `<Suspense>`
- **สิทธิ์**: ซ่อน/ปิดปุ่มด้วย `useProject().can('<permission>')` (API บังคับอีกชั้น)
- **Feedback**: `notifySuccess`/`notifyError`, `confirmDelete`/`confirmAction`, `QueryState`, `EmptyState`
- ของที่ใช้มากกว่าหนึ่ง feature ให้ย้ายออกจาก `features/`; feature import กันได้เฉพาะส่วนโดเมน
  (เช่น runs ↔ defects, collab)
- **ภาษา**: เมนู/ชื่อหน้าแปลไทยใน `src/lib/i18n/th.ts` (ข้อความที่ไม่มีในไฟล์จะแสดงตามเดิม);
  หน้า Test stands ใช้ข้อความไทยจาก `features/stands/stand-i18n.ts`; notification render จาก message key
- **บัญชีช่าง** เห็นเฉพาะหน้า Test stands
- อัปโหลดไฟล์ใหญ่ (evidence สูงสุด 500 MB) ส่งผ่าน `/upload` (stream) ไม่ใช่ proxy `/api`
- Config ผ่าน `src/lib/env.ts` (`API_URL`, ดู `.env.example`)

## เทสต์

```bash
pnpm --filter @tmt/web test     # Jest + jsdom + Testing Library
```

- Render ด้วย `renderWithProviders()` (`src/test/render.tsx`), stub `fetch` ด้วย `jsonResponse(...)`,
  ขับ UI ด้วย `user` (user-event); `next/navigation` mock ใน `src/test/mocks/next-navigation.ts`
- ทดสอบพฤติกรรม: ผู้ใช้เห็นอะไร และส่ง request อะไร — ทุกหน้าใหม่ต้องมีเทสต์

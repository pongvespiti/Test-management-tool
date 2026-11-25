# CLAUDE.md — packages/excel (`@tmt/excel`)

อ่าน/เขียน Excel, CSV, JUnit และสร้าง test report โดย **เติม Excel template ที่ทีมควบคุม** (ADR-002)
ใช้ `exceljs` + `jszip`, ขึ้นกับ `@tmt/shared` เท่านั้น

```
src/import/   analyze, detect, parse, synonyms (เดาชื่อหัวคอลัมน์), csv, workbook, zip-guard (กัน zip bomb)
src/export/   render-report, fill-sheet, placeholders (${...}), report-data, styles, inspect (ตรวจ template)
assets/default-report.xlsx      template ตั้งต้น — สร้างใหม่ด้วย `pnpm --filter @tmt/excel template:build`
scripts/build-default-template.ts
```

กฎ:

- Import ทำฝั่ง server เป็นขั้น: preview → dry run → commit (ADR-005); อ่านไฟล์ในหน่วยความจำ ขนาดไม่เกิน
  `MAX_UPLOAD_MB`
- Placeholder ของ template: ตาราง `runs`, `cases`, `envList` และ
  `${table:requirements.*}`, `${table:dimensions.*}`, `${table:sessions.*}` — สร้างจาก run snapshot,
  requirement และ session ของ release นั้น
- **ต้องรักษารูปแบบ/สไตล์ของ template ของทีม** (เป็นเอกสารควบคุม) — เติมค่า ห้ามจัดรูปแบบใหม่
- ห้าม commit workbook/report ของลูกค้าจริง; fixture เทสต์ต้องเป็นข้อมูลสมมติ
- ต้องรับมือข้อมูลใหญ่ได้ (ทดสอบแล้ว ~20,000 cases / 270,000 run cases โดยหน่วยความจำไม่โต)
- เทสต์ใน `test/**/*.test.ts`

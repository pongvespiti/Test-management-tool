# แผนทำ Queue item 3: Run page, normal view (non-GUI suites) — แก้ไขหลังตรวจกับโค้ดและ mockup

Repo `/home/user/tmt-next`, branch `claude/test-management-migration-2xe0q0`. ผมไม่ได้รัน test หรือแอป (read-only) ตัวเลข baseline ในแผนเดิมไม่ได้ตรวจซ้ำ ข้อมูลอื่นอ่านจากโค้ดและ PNG โดยตรง

## 0. สิ่งที่แก้จากแผนเดิม (สรุปก่อน)

**ข้อเท็จจริงที่แผนเดิมผิดหรือพลาด**

1. **Run หนึ่งมี suite เดียว** (`TestRun.suiteId` ที่ `schema.prisma` ~939, `RunDTO.suite` ที่ `packages/shared/src/dto.ts` 473-482)
   - ดังนั้นไม่มี "run เดียวที่มีทั้งเคส GUI และไม่ใช่ GUI"
   - Chunk 0 ไม่ต้องเพิ่ม `RunCaseDTO.caseView` และไม่ต้อง join ใน `loadRunCaseDTOs`
   - ให้ใส่ flag ที่ `RunDTO.suite` (สร้างใน `apps/api/src/modules/execution/execution.mapper.ts` 99-106) และเลือก layout ที่ระดับ run
   - ความเสี่ยงข้อสุดท้ายใน §4 เดิมจึงตัดทิ้ง
2. **"test_case attachments มีใน API (cases.service.ts 141, 235; enum schema line 220)" อ่านผิด**
   - `cases.service.ts` อยู่ที่ `apps/api/src/modules/library/cases.service.ts`
   - บรรทัด 141/235/261/305 เป็น `activity.log({entityType:'test_case'})` ไม่ใช่ไฟล์แนบ
   - สิ่งที่มีจริงคือ `'test_case'` อยู่ใน `ATTACHMENT_ENTITY_TYPES` (`packages/shared/src/enums.ts` 148-158), `resolveEntity` รองรับ (`apps/api/src/modules/collab/entities.queries.ts` 53), `AttachableType` ฝั่งเว็บรวม `'test_case'` (`services/collab.ts` 14-15), และมี `useAttachments(projectId, entityType, entityId | null)` (`services/collab.ts` 73-84, ปิดตัวเองเมื่อ id เป็น null)
   - `GET /projects/:id/attachments` ไม่ตรวจ role นอกจากเป็นสมาชิกโปรเจกต์ (`attachments.service.ts` `list` 47-59)
   - เว็บไม่มี UI อัปโหลด test_case เลย: `AttachmentsPanel` ถูกใช้แค่ใน `defect-detail-page.tsx` และ `run-case-detail.tsx`
   - **Chunk 4 จึงไม่ต้องแก้ API/DTO** (ไม่ต้องเพิ่ม `RunCaseDetailDTO.referencePictures`) ให้ใช้ `useAttachments(projectId,'test_case', rc.testCaseId)` กรอง `mimeType` ที่ขึ้นต้นด้วย `image/` ในเว็บ
3. **Suite default template ทำเสร็จแล้ว** (commit `13403c4`, migration `20261216000000_suite_default_template`, `Suite.defaultTemplate`)
   - README-queue ข้อ 3 ที่เขียนว่า "Suite gets a default case template field" จึงไม่ต้องทำซ้ำ
   - commit นี้ใช้เป็นแบบรายการไฟล์ที่ต้องแตะเมื่อเพิ่ม field ของ suite (ดู §Chunk 0)
4. **ข้อกำหนด README-queue ข้อ 3 ที่แผนเดิมไม่มี:** "Case text: clickable http(s) links, lines starting with '-' shown as check lists"
   - ตอนนี้ `MultilineText` (`apps/web/src/components/common/multiline-text.tsx`) เป็นแค่ `<p whitespace-multiline>` ไม่มี linkify/checklist
   - เพิ่มเป็น Chunk 3b
5. **Header ใน mockup มี type badge ด้วย** (v5: `UO-007 [Normal] ● Low · Unit operation test › Temperature`; A3: `UI-021 [Normal] [ui] ● Normal · App UI › Home`)
   - Q6 จึงตอบได้จาก mockup: เก็บ `CaseTypeBadge`; code badge (`ui`) อยู่ใน A3 แต่ไม่อยู่ใน v5; เก็บ code badge เฉพาะเมื่อ `rc.code` มีค่า
   - path ต้องเป็น **ชื่อ suite › section** ไม่ใช่แค่ section: `rc.sectionPath` ไม่มีชื่อ suite (`run-cases.ts` `PATH_SEP`) ให้ใช้ `run.suite.name`
   - ปุ่ม copy-link ยังอยู่ขวาบนข้าง Full screen
6. **คอลัมน์ในรายการเคส:** ตอนนี้ `<col>` คือ checkbox, ID, title, priority (w-7), assignee (38px), defects (42px), result (98px)
   - แผนเดิมระบุเลขบรรทัดของ priority/assignee ถูก
   - เพิ่มเติม: ช่อง ID แสดง `rc.code` เป็นบรรทัดที่สอง (`run-case-list.tsx` ~377-386) แต่ mockup แสดงแค่ ID ให้เอาบรรทัด code ออก (หา/กรองด้วย code ยังได้จากช่อง filter)
   - ไม่มี test ของ list โดยเฉพาะ (`run-page.test.tsx` ไม่ assert คอลัมน์ priority/assignee) ต้องเขียน `run-case-list.test.tsx` ใหม่
7. **ความสูงแถวแปรผัน** (แผนเดิมเลื่อนไว้) ทำให้ mockup ต่างแน่นอน: v5 แสดงชื่อ 3 บรรทัด (UO-003) แต่ `ROW_H = 52` + `line-clamp-2` ตัดที่ 2 บรรทัด ให้เขียนไว้ในรายงานความต่างอย่างชัดเจน (ไม่ใช่ "ตัดสินใจเลื่อน" เฉย ๆ)
8. **Chunk 2:** แบ่งเป็น 2a (หน้าเว็บ ตัวแบ่ง % + limits ใน OptionsDTO ไม่มี migration) และ 2b (เก็บต่อคนใน DB) เพื่อให้แต่ละ commit รีวิวและย้อนได้ง่ายขึ้น
9. **Chunk 5:** GUI-suite ยังต้องใช้ layout เดิม ซึ่งใช้ `ResultForm` ก้อนเดียว การยก state เป็น hook ต้องคงตัวห่อ `ResultForm` เดิมไว้ให้ legacy ใช้ ไม่ใช่ลบ (ดู §Chunk 5)
10. **เลขบรรทัดใน `run-page.tsx` ของแผนเดิมคลาดเคลื่อน** แก้ตามที่ตรวจจริง: `workRef` 328, `onKey` 350-388, `getDraft` 396, `<RunCaseDetail>` 401-414, grid 512-516, `INLINE_QUERY` 72, `WORK_H` 74
11. **ของที่ mockup v5 มีและแผนเดิมไม่ได้ลงรายการเลื่อน** เพิ่มใน §1 "เลื่อน" (ดูด้านล่าง)
12. **Q3 (คอลัมน์ defects) ไม่ต้องถาม owner:** owner สั่งซ่อนแค่ priority dot กับ avatar (PENDING A23 คำตอบ ข้อ 2) icon defects ไม่ถูกพูดถึง ให้คงไว้ (ไม่ผิด mockup เพราะแถวตัวอย่างไม่มีเคสที่มี defect) แล้วรายงานเป็นข้อสังเกต

**สิ่งที่ตรวจแล้วถูกต้อง (ไม่ต้องแก้):**

- `result-form.tsx` 648 `Save & next`, `th/fragments.ts` 171
- migration ล่าสุดคือ `20261216000000_suite_default_template`
- `preferencesSchema` ที่ `schemas/test-plan.ts` 108-112
- `MeDTO.preferences` ที่ `dto.ts` 100
- `savePreferences` คืนก่อนเวลาเมื่อไม่มี `deviceTableView` (`auth.service.ts` 100-107)
- `useSavePreferences` (`services/auth.ts` 87-93) ซึ่ง invalidate `qk.me`
- `usePaneWidth`/`PaneResizer` เป็น px ฝั่งขวา ใช้ใน `defects-page.tsx` และ `defect-inspector.tsx`
- รายชื่อ fixtures ของ `MeDTO.preferences` ทั้ง 7 ไฟล์มีอยู่จริง (grep `deviceTableView`): `src/test/render.tsx`, `providers/auth-provider.test.tsx`, `features/auth/login-form.test.tsx`, `features/auth/require-auth.test.tsx`, `features/stands/stands-page.test.tsx`, `features/plans/test-plan-form.test.tsx`, `apps/api/test/unit/fixtures.ts`
- `testOptions()` ที่ `features/cases/test-utils.ts:80`; `options.e2e-spec.ts` ใช้ `toEqual` ทั้ง body (บรรทัด ~28)
- e2e อยู่ที่ `apps/api/test/*.e2e-spec.ts` (ไม่มีโฟลเดอร์ `test/e2e`)
- `th-coverage.test.ts` อยู่ที่ `apps/web/src/lib/i18n/th-coverage.test.ts` และตรวจทุก `t('…')`/`translateNow('…')` ใน source
- `page-help-content.ts` และ `page-help.test.tsx` มีจริง
- CI = `format:check, lint, typecheck, build, test:cov` และ job e2e แยก
- ไม่มี Playwright config ในรีโป: screenshot ต้องทำมือผ่านปลั๊กอิน/MCP กับ dev server ที่มีฐานข้อมูล ไม่อยู่ใน CI

## 1. ขอบเขต

**ทำใน item 3 (normal view, non-GUI)**

- รายการเคส: เหลือ ID, title, result (คง checkbox และ icon defects)
- ตัวแบ่ง 40/60 ลากได้ จำความกว้างต่อคน
- หัวแผงเคส (ID · type badge · [code] · priority · suite › section, copy-link), title + "Saved result" badge, info box บรรทัดเดียว
- แถบ Precondition + thumbnail "Reference pictures (n) / Click to enlarge"
- แท็บ Result / History (n) / Defects (n) / Other runs (n)
- ข้อความเคส: ลิงก์ http(s) กดได้ และบรรทัดที่ขึ้นต้นด้วย `-` เป็น checklist
- ปุ่ม "Save & next" ไม่ต้องแก้

**เลื่อน (ไม่แตะใน item 3 รายการเดิม)**

- Steps block A3 / F1 / F2 / F3 / F4 / expanded view (item 4) / A27 environment / A25 API-text views / GUI-test layout: เหมือนแผนเดิม

**เลื่อน (เพิ่มจากการเทียบ mockup v5 และ A3)**

- ใน v5 state1/state2 ส่วน **Steps ทั้งก้อนเป็นแถวซ้อน**: หัว "Steps (3)" + progress bar, Pictures Small/Large, ปุ่ม Mark all OK, ปุ่มผลต่อแถว 1/2/3, thumbnail ภาพต่อ step, Compare (V), Enlarge, Attach picture or video, ช่อง "How is it different from expected?" ของ NG, แถบ suggested result + Apply, แถบ keys hint → ทั้งหมดอยู่ใน A3 ไม่ใช่ item 3 ดังนั้น **mockup v5 จะตรงเพียงครึ่งล่าง (แท็บ) กับครึ่งบน (header/info/precondition) เท่านั้น** ต้องบอก owner ตั้งแต่ต้นไม่ให้ตกใจตอนเทียบ screenshot
- ส่วนของแท็บ Result ที่ผูกกับ A3: ข้อความ "Notes of NG and Blocked steps are copied into the defect automatically…", ป้าย PROPOSAL และการเติม Actual result จากหมายเหตุ NG ของ step
- Keys hint ของ mockup เป็น `O C N B T A · Enter` (ไม่มี J/K) ปัจจุบันมี J/K ที่ `result-form.tsx` ~527-531 ให้ปรับพร้อม A3
- **ข้อควรระวังสำหรับ A3:** ตอนนี้ ArrowUp/ArrowDown เลื่อน **เคส** (`run-page.tsx` onKey `case 'ArrowDown'/'ArrowUp'`) แต่ mockup A3 ให้ ↑↓ เลื่อน **step** ต้องเหลือแค่ J/K สำหรับเคสเมื่อทำ A3 ไม่ต้องแก้ใน item 3
- ปุ่ม "Full screen F" และเงื่อนไขของมัน: item 4

## 2. ลำดับ chunk (แต่ละ commit CI เขียว)

ทุก chunk ต้อง

- `pnpm format:check`, `lint`, `typecheck`, `build`, `test` (และ e2e เมื่อแตะ API)
- เพิ่ม TH string ใน `apps/web/src/lib/i18n/th/runs.ts` (หรือไฟล์หมวดที่ตรง) ใน commit เดียวกัน
- แก้ fixtures ที่ DTO เปลี่ยนใน commit เดียวกัน
- screenshot หน้าจริงที่ 1440 px เทียบ `docs/mockups/approved-queue/A23-Run-normal-v5-state1-EN.png` และรายงานความต่าง
- อัปเดต `PENDING.md` (A23, C17) และ roadmap

### Chunk 0: ตัวสลับ "GUI test" ระดับ suite (C17) — S–M

- **DB:** `Suite.isGuiTest Boolean @default(false) @map("is_gui_test")` ใน `schema.prisma` ~503-535 + migration `20261217000000_suite_gui_test` แล้ว `pnpm db:generate`, build `@tmt/database`
  - ใช้ boolean ไม่ใช้ enum เพื่อไม่ต้องมีรายการใน `OptionsDTO` (ตามกฎข้อ 4)
- **Shared:**
  - `SuiteDTO` (`dto.ts` ~175-180)
  - create/update suite schema (`schemas/library.ts` 66, 77)
  - `RunDTO.suite` เพิ่ม `isGuiTest: boolean` (`dto.ts` 473)
- **API:** รอยเท้าไฟล์เดียวกับ commit `13403c4`:
  - `library.mapper.ts`, `library.queries.ts`, `suites.service.ts`
  - `execution.mapper.ts` 99-106 และ type `RunSuite` + query ที่โหลด suite ของ run
  - `templates.queries.ts`/`templates.mapper.ts` ถ้า suite ผ่านมา (ตรวจ)
  - `route-docs`/openapi ถ้า schema ถูกบันทึก
- **Web:**
  - checkbox ในฟอร์ม suite: `suite-form.ts`, `suite-editor.tsx`, `create-suite-dialog.tsx` (เทียบ `default-template-field.tsx`)
  - `run-page.tsx` เลือก layout ที่จุดเดียวจาก `run.suite.isGuiTest`
  - ย้าย `RunCaseDetail` ปัจจุบันเป็น `run-case-detail-legacy.tsx` (ห้ามแก้เนื้อ) เพื่อให้ GUI ใช้ต่อ และสร้าง `run-case-detail.tsx` ใหม่ใน chunk 3
  - ใน chunk 0 ให้ทั้งสองทางยังชี้ไปไฟล์เดิม เพื่อไม่เปลี่ยนพฤติกรรม
- **Test/fixtures ที่ต้องแก้พร้อมกัน:**
  - `apps/api/test/unit/fixtures.ts` (`suiteRow` บรรทัด ~107)
  - `features/runs/test-fixtures.ts` (`makeRun().suite` บรรทัด ~36)
  - `features/cases/test-utils.ts`, `suite-form.test.ts`, `suites-settings-page.test.tsx`
  - `library.mapper.spec.ts`, `suites.service.spec.ts`, `library.e2e-spec.ts`
  - `packages/shared/test/schemas.test.ts` และ `v11.test.ts`
  - `execution.mapper.spec.ts` และ `run-page.test.tsx` (เคส GUI ใช้ layout เดิม)
- **คำถาม Q1:** ค่าเริ่มต้นสำหรับ suite เดิม: เสนอ `false` (ได้ layout ใหม่) แล้ว owner ติ๊ก GUI เอง และรายการเคส/ตัวแบ่ง 40/60 ใช้กับ GUI suite ด้วย (เป็นระดับหน้า) flag คุมเฉพาะแผนเคส
- **ข้อควรระวัง:** chunk 0 ไม่มีผลที่ผู้ใช้เห็นจนกว่า chunk 3 ลงไป จะเลื่อนไปทำหลัง chunk 2 ก็ได้ แต่ต้องมาก่อน chunk 3

### Chunk 1: รายการเคสเรียบ — S, เว็บอย่างเดียว

- **ไฟล์:** `apps/web/src/features/runs/run-case-list.tsx`
- **แก้:**
  - ลบ `<col>` priority (184) และ assignee (185), `<th>` 219-224, `<td>` priority และ assignee ในแถว ~395-406
  - `cols` (line 163) เหลือ 5 (4 เมื่อไม่ selectable)
  - ลบ import `CasePriorityLabel`, `UserAvatar`, `effectiveAssignee` และ prop `run` ของ `CaseRow` (ตรวจว่า `RunCaseList` ยังใช้ `run` ที่อื่นหรือไม่)
  - ลบบรรทัด `rc.code` ใต้ ID
  - คง checkbox และคอลัมน์ defects
  - ความกว้าง: ID ราว `w-[84px]` (ID แบบ mono 12px พอ), result 98px, defects 42px, checkbox 40px เพื่อให้ title ได้พื้นที่มากสุดเมื่อแผนซ้ายเหลือ ~40%
- **Test:** เขียน `run-case-list.test.tsx` ใหม่ (ไม่มีอยู่): มีคอลัมน์ ID/title/result/defects, ไม่มี priority/assignee/code, checkbox เมื่อ selectable; ตรวจว่า `run-page.test.tsx` ยังผ่าน
- **ความต่างที่ต้องรายงาน:** แถวสูงคงที่ 52 px (mockup สูงตามชื่อ 1-3 บรรทัด)

### Chunk 2a: ตัวแบ่ง 40/60 (ยังไม่เก็บต่อคน) — M

- **Shared:** เพิ่ม limits ใน `OptionsDTO.limits` (`dto.ts` ~2264-2273) เช่น `runListPercent: { min, max, default, step }` ที่มาเดียวกับ `maxCaseSteps` (`options.service.ts`, env/config ที่ validate ตอนเริ่ม) แล้ว `pnpm --filter @tmt/shared build`
- **API:** `options.service.ts` ส่ง limits; แก้ `options.e2e-spec.ts` (`toEqual` ทั้ง body), unit spec ของ options, shared `options.test.ts`
- **Web:**
  - hook ใหม่ `use-split-percent.ts` (หรือโหมด percent ใน `PaneResizer` โดยไม่เปลี่ยนพฤติกรรมหน้า Defects) เก็บเป็น **เปอร์เซ็นต์** ของความกว้าง container
  - วัดจาก `workRef` (`run-page.tsx` 328)
  - แทน grid class บรรทัด 514 ด้วย CSS variable + ตัวแบ่งตรงกลาง
  - ความกว้างขั้นต่ำฝั่งเคส ~450-500 px
  - ปุ่มลูกศร/Home/End, `role="separator"`
  - disable จนกว่า `useOptions()` มา
  - ต่ำกว่า 1200 px (`INLINE_QUERY`, line 72) ยังเป็น `Sheet` ตัวแบ่งไม่ปรากฏ
  - `testOptions()` (`features/cases/test-utils.ts:80`) เพิ่ม limits
  - state อยู่ใน component (ยังไม่เก็บถาวร)
- **Test:** hook test (ลาก, clamp ตาม limits, คีย์บอร์ด), `run-page.test.tsx` ส่วน layout
- **Mockup compare:** สัดส่วน 40/60 ที่ 1440 px (ในภาพ v5 แผนเคสกว้างราว 670 px)

### Chunk 2b: เก็บความกว้างต่อคน — M

- **DB:** `User.runListPercent Int? @map("run_list_percent")` (ตามแบบ `deviceTableView` ที่ `schema.prisma` 261) + migration ถัดไป + generate/build
- **Shared:**
  - `preferencesSchema` (`schemas/test-plan.ts` 108-112)
  - `MeDTO.preferences` (`dto.ts` 100)
  - ตรวจ min/max ที่ schema โดยค่ามาจากที่เดียวกับ limits (หรือตรวจฝั่ง service ด้วย config)
- **API:**
  - `AuthService.savePreferences` (`auth.service.ts` 100-107) ต้องเลิก early-return และอัปเดตเฉพาะ field ที่ส่งมา
  - `me()` คืน field ใหม่
  - `route-docs`
  - validate ค่าอยู่ในช่วง limits ฝั่ง API
- **Web:**
  - ลาก = เปลี่ยน state ทันที, ส่ง `useSavePreferences` (`services/auth.ts` 87-93) **ครั้งเดียวตอนปล่อย pointer** (และหลังคีย์บอร์ดแบบ debounce)
  - ค่าเริ่มต้นจาก `me.preferences.runListPercent`; null = default จาก options
  - ระวัง `onSuccess` invalidate `qk.me` อาจ re-render หน้า: ใช้ค่าจาก me เป็นค่าตั้งต้นครั้งแรกเท่านั้น
- **Test:** `test-plan-table.e2e-spec.ts` 437-447 แบบ preference ใหม่ (ค่าในช่วง, นอกช่วง 400, null, ไม่ส่ง field แล้วค่าเดิมคงอยู่), unit spec ของ `AuthService`
- **fixtures ที่ต้องแก้พร้อมกัน (7 ไฟล์):** รายการใน §0 ข้อ "ตรวจแล้วถูกต้อง"
- เพิ่มชื่อ migration ใหม่ในรายการ deploy ของ `CLAUDE.md`
- **หมายเหตุ:** ถ้า owner รับ "ต่อเบราว์เซอร์" ได้ จะใช้ `storageGet/storageSet` อย่าง `usePaneWidth` แทน 2b ได้ แต่ PENDING A23 ข้อ (1) ระบุ "ต่อคน" จึงยึด DB

### Chunk 3: หัวแผงเคส + info box + แถบ Precondition (ข้อความอย่างเดียว) — M

- **ไฟล์:** สร้าง `run-case-detail.tsx` ใหม่จากเนื้อหา header (เดิม 82-109), `<dl>` (111-159), Precondition (161); ไฟล์เล็ก ๆ ใหม่: `case-header.tsx`, `case-info-bar.tsx`, `precondition-strip.tsx`
- **หัว:**
  - บรรทัดแรก: `MonoId` · `CaseTypeBadge` · code badge (เมื่อมี `rc.code`) · `CasePriorityLabel` · `ชื่อ suite › sectionPath` (ใช้ `run.suite.name` และ `PATH_SEP`)
  - ขวา: `CopyButton` (และ `Close` เมื่อเป็น Sheet)
  - บรรทัดถัดไป: title + badge "Saved result: <ResultBadge ของ rc.status>" ข้อความ "Saved result" ยังไม่มีใน source ต้องเพิ่ม EN+TH
- **Info box (บรรทัดเดียว flex-wrap มีเส้นคั่น):** Assignee, Written by, Estimate, Last executed, Tags (chip) ตามลำดับ mockup
  - ใช้ `CaseAuthor` เดิม, `effectiveAssignee`, `TagList`
- **ของที่ไม่อยู่ใน 5 รายการ:** Owner (เมื่อต่างจากผู้เขียน), References, custom fields, Case note (`rc.caseRemark`), Test procedure/Expected (เคสแบบ text): ห้ามทิ้ง
  - เสนอแถว "More" พับได้ใต้ info box (Q2) ถ้า owner ยังไม่ตอบ ให้ทำตามข้อเสนอและบันทึกใน PENDING
  - เคสแบบ text (`rc.steps.length === 0`) ยังแสดง procedure/expected เหมือนเดิม (A25 ยังเลื่อน)
- **Precondition strip:** ข้อความซ้าย, ขวาเว้นให้ chunk 4; ไม่ผูกกับ Q ใด
- **Test:** `run-page.test.tsx` (assert ข้อความ header/info, "Who wrote the case…" test บรรทัด 305), test เล็กของ component
- **Mockup compare:** ครึ่งบนของแผนขวาใน v5 state1/state2 (ไม่มีปุ่ม Full screen จนกว่า item 4)

### Chunk 3b: ข้อความเคสแบบลิงก์/เช็กลิสต์ — S

- ปรับ `MultilineText` (ใช้โดย `TextBlock` ใน `run-ui.tsx` และที่อื่น) หรือทำ component ใหม่ที่ `TextBlock` เรียก:
  - แปลง `http(s)://` เป็น `<a target="_blank" rel="noopener noreferrer">` (ไม่รองรับ scheme อื่น, ไม่ใช้ `dangerouslySetInnerHTML`)
  - บรรทัดที่ขึ้นต้นด้วย `- ` เป็นรายการ checklist (ติ๊กเป็นตัวช่วยในเบราว์เซอร์เท่านั้น ไม่บันทึก ตามที่ README ระบุกับ A25)
  - ตรวจว่าที่ใช้ `MultilineText` ตัวอื่นไม่เปลี่ยนพฤติกรรมโดยไม่ตั้งใจ (เพิ่ม prop เปิดใช้เฉพาะหน้า Run)
- **Test:** unit test ของ parser (URL, ลิงก์ติดวงเล็บ, XSS string, บรรทัด `-`)

### Chunk 4: Thumbnail "Reference pictures (n)" — M, เว็บอย่างเดียว (ไม่มี API/migration)

- ใช้ `useAttachments(projectId, 'test_case', rc.testCaseId)` (มีอยู่แล้ว) กรองไฟล์ภาพจาก `mimeType`; `testCaseId === null` คืนว่าง (hook ปิดตัวเองอยู่แล้ว)
- component `reference-pictures.tsx`: thumbnail 64 px + "Reference pictures (n)" + "Click to enlarge" เปิด dialog ดูภาพ (ใช้ `Dialog` เดิม, URL จาก `attachmentUrl` ที่ `services/collab.ts:150`); ซ่อนทั้งส่วนเมื่อไม่มีภาพ
- **ข้อจำกัด:** ภาพอ่านสดจากเคสในไลบรารี (แก้/ลบแล้วเปลี่ยนตาม) ไม่ใช่ snapshot ของ run
- **Q4 (ยังต้องถาม owner):** เว็บไม่มีที่อัปโหลดภาพให้เคสไลบรารี ถ้าไม่ทำ thumbnail จะว่างเสมอ
  - เสนอ: เพิ่ม `AttachmentsPanel entityType="test_case"` ในหน้ารายละเอียดเคส (`features/cases/case-detail.tsx`/`case-details-tab.tsx`) เป็น chunk 4b (S) เพราะ panel รองรับ `test_case` อยู่แล้ว และ README item 5 บอกให้ "reuse the case attachments (no second upload)"
  - ต้องกำหนดสิทธิ์อัปโหลด: `resolveEntity` ให้ permission `'comment'` สำหรับ test_case (`entities.queries.ts` 53-55) ตรวจว่า role ที่ owner ต้องการอัปโหลดภาพอ้างอิงมีสิทธิ์นี้
- **Test:** web test (มีภาพ/ไม่มี/เคสถูกลบ/ขยาย) ด้วย fixture `makeRunCase` และ `fetchMock` สำหรับ `GET /attachments`

### Chunk 5: แท็บ Result / History / Defects / Other runs + แยก ResultForm — L (เสี่ยงสุด)

- **ไฟล์:** `result-form.tsx` (656 บรรทัด), `run-case-detail.tsx` (ใหม่จาก chunk 3), `run-page.tsx` (`formRef`, `onKey` 350-388, `getDraft` 396)
- **ข้อเท็จจริงที่ต้องเคารพ:** draft อยู่ใน `useState` ของ `ResultForm` (`edit`, line ~244) และเขียนลง `store` เมื่อ unmount เฉพาะกรณี timer วิ่ง (line ~274-282) การ unmount ฟอร์มตอนสลับแท็บจะทำ draft หาย → ต้องยก state ออก (หรือ `forceMount` ส่วนเนื้อหา) ข้อสังเกต: ถ้าเลือกวิธี `forceMount` ใน Radix `TabsContent` ที่ยังคง `ResultForm` เดียว แต่ mockup ต้องการ steps อยู่เหนือแท็บและ save bar อยู่ใต้แท็บ จึงยังต้องแยก
- **ขั้นตอน (แยก commit):**
  - **5a (refactor ไม่เปลี่ยน UI):** ยก draft/timer/save/`ResultFormHandle` (`setStatus`, `save`, `getDraft`, `addWaiting`) เป็น hook `use-result-form.ts` โดย **คง `<ResultForm>` เดิมเป็นตัวห่อบางที่เรียก hook เดียวกัน** ให้ `run-case-detail-legacy.tsx` (GUI) ใช้ต่อ; ทุก test เดิมต้องเขียวโดยไม่แก้ assertion (`drafts.test.ts`, `result-body.test.ts` ห้ามเปลี่ยน)
  - **5b:** สร้าง UI ใหม่: `steps-section` (ยังใช้ `StepExecution` เดิมเหนือแท็บ), `result-fields` (ปุ่มผล, keys hint, Actual result, Remark อยู่ในแท็บ Result), `save-bar` (sticky เดิม: timer, "…", Save, Save & next)
  - **5c:** แท็บ controlled: `Tabs` เปลี่ยน `defaultValue` จาก `"history"` เป็น `"result"`; แท็บ History (n), Defects (n) (เนื้อหา `RunCaseDefects` + ปุ่ม link/สร้าง defect ที่ตอนนี้อยู่ section "Linked defects" บรรทัด 199-212), Other runs (n); เมื่อกดตัวอักษรผล (O/N/C/B/T/A) หรือ Ctrl+Enter/Enter ขณะอยู่แท็บอื่นให้สลับกลับ Result ก่อน
  - **Evidence/Comments (Q5):** ไม่อยู่ใน mockup ระหว่างรอคำตอบให้ Evidence (`AttachmentsPanel run_case` + `pasteToUpload`) อยู่ในแท็บ Result ใต้ Remark และ Comments เป็นแท็บที่ห้า (ห้ามทิ้ง เพราะยังเป็นฟังก์ชันที่ใช้อยู่)
  - รวม fold "Defects of this run" (`RunDefectsCard`) ที่หัวหน้า ไม่แตะ
- **ปุ่ม Save & next:** ไม่แก้ข้อความ; ตัว badge/timer/"…" ใน save bar คงเดิม
- **Test ที่ต้องปรับ/เพิ่ม:**
  - `run-page.test.tsx`: shortcut (it ที่ 96), steps (118), draft J/K (151), history (316), defects fold (466)
  - `run-dialogs.test.tsx` (defect จาก NG)
  - เพิ่ม: สลับแท็บแล้ว draft/timer ไม่หาย, กดตัวอักษรบนแท็บ History สลับกลับ Result, `getDraft` ใช้ได้ทุกแท็บ (defect prefill), เคส viewer (read-only) ยังเห็น Actual/Remark
- **ข้อควรระวัง:** `RunCaseDetail` ถูก remount ด้วย `key={active.id}` (`run-page.tsx` 403) จึงคงพฤติกรรม draft ต่อเคส ต้องไม่ทำให้ hook ผูกกับ key อื่น

### Chunk 6: เก็บงาน — S

- Page help (`components/common/page-help-content.ts` EN+TH, `page-help.test.tsx`), manuals/slides ที่กล่าวถึง Run page
- `PENDING.md` (A23 ปิดส่วน layout/divider/reference pictures, C17 ความคืบหน้า, Q1-Q6 ที่ตอบแล้ว), `CLAUDE.md` เพิ่มชื่อ migration ใหม่ (chunk 0 และ 2b) ในรายการ deploy, roadmap, ซิงก์ `claude/TMT_PENDING.md`
- Screenshot สุดท้ายที่ 1440 px และ <1200 px (Sheet) เทียบ v5 state1/state2 แล้วรายงานความต่างที่เหลือ: steps block A3, ความสูงแถวแปรผัน, ปุ่ม Full screen, Environment/Time card ของ A27

## 3. DB/API/shared รวม (แก้แล้ว)

| Chunk             | Migration                | OptionsDTO              | DTO ใหม่/เปลี่ยน                                                   |
| ----------------- | ------------------------ | ----------------------- | ------------------------------------------------------------------ |
| 0                 | `suites.is_gui_test`     | ไม่                     | `SuiteDTO`, `RunDTO.suite.isGuiTest` (ไม่มี `RunCaseDTO.caseView`) |
| 1, 3, 3b, 4, 5, 6 | ไม่                      | ไม่                     | ไม่ (4 ใช้ endpoint attachments เดิม)                              |
| 2a                | ไม่                      | `limits.runListPercent` | ไม่                                                                |
| 2b                | `users.run_list_percent` | ไม่                     | `MeDTO.preferences`, `preferencesSchema`                           |

## 4. ความเสี่ยงหลัก

- `MeDTO.preferences` เปลี่ยนแล้ว fixtures 7 ไฟล์พังพร้อมกัน (2b)
- `OptionsDTO` เปลี่ยนแล้ว `options.e2e-spec.ts` (`toEqual` ทั้ง body) และ `testOptions()` พัง (2a)
- เพิ่ม field ใน Suite/RunDTO.suite ต้องแก้ `suiteRow`, `makeRun` และ mapper/spec หลายไฟล์ (0)
- การแยก `ResultForm` กระทบ shortcut/draft/timer; ต้องแยก 5a ออกจาก 5b/5c และคง wrapper สำหรับ legacy (ไม่ทำซ้ำโค้ด ตามกฎข้อ 3)
- `th-coverage.test.ts` ล้มทั้ง suite ถ้าลืมคำแปล (ข้อความใหม่: "Saved result", "Reference pictures", "Click to enlarge", ชื่อแท็บ, ป้ายตัวแบ่ง ฯลฯ)
- Prettier เป็น gate ใน CI; e2e ต้องใช้ PostgreSQL จริง (`TEST_DATABASE_URL`) ให้ logic อยู่ใน unit spec เป็นหลัก
- `next build` อาจล้มครั้งเดียว (`_global-error useContext`) ให้รันซ้ำ
- mockup v5 ตรงเพียงบางส่วนจนกว่าจะทำ A3 (ดู §0 ข้อ 11) ต้องบอก owner ก่อนเทียบ
- ไฟล์ใหญ่ `result-form.tsx` 656 บรรทัด และ `run-page.tsx` 614 บรรทัด ไม่มี lint จำกัดขนาด ต้องแยกเองตามกฎข้อ 3
- กฎ CLAUDE.md ที่เช็กแล้วว่าแผนนี้ปฏิบัติตาม: limits ของตัวแบ่งมาจาก `OptionsDTO` (ข้อ 4), ไม่มี `fetch` ในคอมโพเนนต์ ใช้ `services/` (ข้อ 5), ไม่ฝังชื่อ suite GUI ในโค้ด (C17), ตัวอย่างข้อมูลใช้ชื่อสมมติ (ข้อ 6), TH string ครบ (ข้อ 7)

## 5. คำถามที่ต้องให้ owner ตัดสินใจ (เหลือเท่านี้)

- **Q1 (C17):** ค่าเริ่มต้นของ flag GUI test สำหรับ suite เดิม (เสนอ: ไม่ใช่ GUI) และให้รายการเคส + ตัวแบ่ง 40/60 ใช้กับ GUI suite ด้วย (เสนอ: ใช่)
- **Q2:** Owner / References / custom fields / Case note ที่ไม่อยู่ใน info box 5 รายการ (เสนอ: แถว "More" พับได้ใต้ info box)
- **Q4:** ภาพ reference อ่านสดจากไฟล์แนบของเคสไลบรารีใช่ไหม และให้เพิ่มที่อัปโหลดในหน้าเคส (chunk 4b) ใน item นี้ไหม (ไม่มีที่อัปโหลด thumbnail จะว่างเสมอ)
- **Q5:** Evidence และแท็บ Comments ที่ไม่อยู่ใน mockup 4 แท็บ (เสนอ: Evidence ในแท็บ Result, Comments เป็นแท็บที่ห้า)
- ตัดออกจากรายการคำถาม: **Q3** (คงไอคอน defects ตามคำตอบ owner ข้อ 2 ที่ซ่อนเฉพาะ priority กับ avatar) และ **Q6** (mockup เก็บ type badge; code badge เก็บเมื่อมีค่า)

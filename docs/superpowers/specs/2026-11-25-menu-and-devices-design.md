# Menu regrouping and one Devices menu — design

Status: approved by the owner (2026-11-25), to be built before phases 3–7 of
`2026-11-25-device-under-test-design.md`.

## Why

Before the pilot starts and before the user manual and slides are updated, the owner asked for a
review of the side menu: overlaps, menus to split, and a grouping that fits the team's work. The
review found:

- **Devices** (physical units / phones: serial, status, who holds it) and **Device library** (the
  tree of models and versions) are separate menus in different groups; model names are typed twice.
- "**Reviews**" (test case review) clashes with the Make / Check / Approve review of reports.
- Load per person is shown in three places: Team page, My work (another person), Reports → Workload.
- The **Testing** group holds 9 items mixing daily work, lab and reports; Releases (= the team's
  steps, created every round) sits at the bottom among settings pages; four settings pages are
  separate menu items.
- On a phone, dialogs such as New test run run off the right edge.

## Goals

1. New grouping (owner approved, 6 groups):

   | Group (Thai label)                 | Items                                                   |
   | ---------------------------------- | ------------------------------------------------------- |
   | Overview (ภาพรวม)                  | Dashboard · Reports                                     |
   | Testing (งานทดสอบ)                 | My work · Test plans · Exploratory · Defects            |
   | Planning (วางแผน)                  | Releases · Team                                         |
   | Lab (แล็บ)                         | Devices · Test stands                                   |
   | Library                            | Test cases · Requirements · Shared steps · Case reviews |
   | Project settings (ตั้งค่าโปรเจกต์) | Members · Suites & fields · Settings                    |

2. **One Devices menu** with two tabs: **Library** (the device library tree, as built) and **Lab
   devices** (the physical devices). A lab device points to a library item (its model); model text
   is no longer typed twice.
3. Rename "Reviews" → "Case reviews" (page title too).
4. "Import from Excel" leaves the menu; it is a button on the Test cases page (same import page).
5. One **Settings** page with tabs: General · Report templates · Integrations.
6. Reports → **Workload** tab removed; the Team page is the place for load per person.
7. Items a role cannot use are hidden: Suites & fields (`manageSuites`), Settings (shown when the
   user has any of `manageTemplates`, `manageIntegrations`, or the project-settings right used by
   General today). Team stays as today (manager, lead).
8. Every old URL keeps working: moved pages redirect to the new place.
9. Dialogs fit a 390 px wide screen (scroll inside the dialog when long).
10. Thai menu labels updated.

## Non-goals

- No change to what pages do, apart from the items above.
- No drag-and-drop, no new permissions.
- Workload logic itself stays (the Team page already uses it).

## Anti-goals

- A user who bookmarked an old page must not land on a 404.
- Testers must not lose a page they use daily.

## Lab devices linked to the library (decided by the owner: option ก)

```
Devices  [ Library ]  [ Lab devices (12) ]
Name    Model (from library)   Serial  Current OS  Status   Holder
PH-01   Android › Phone A      SN123   15          In use   Alice
PH-02   iOS › Phone C          SN456   18          Free     —
ACU-07  RA › Model A           —       —           Repair   —
```

- Add / edit a lab device: the model is picked from the library (any item; shown with its path);
  "Current OS" offers the OS values found under that item, free typing allowed.
- Take / return / repair work as today.
- Existing devices: when the device's model text matches exactly one library item value
  (`envKey`), it is linked automatically; otherwise it shows "Not in the library" with actions
  "Link to…" (pick an item) and "Add to the library" (adds the model, choosing where).
- Pick from library (run environment dialog) shows, next to an item that has lab devices, how many
  and how many are free (e.g. "2 in lab · 1 free").
- Permissions unchanged: library = `manageDimensions` (lead); lab devices = `writeDevices`
  (tester) / `deleteDevices` (lead).

## Designer's calls (owner may change)

- `devices.library_item_id` (nullable text, the library item id). The old `kind` and `model` text
  stay for unlinked devices; for linked ones the model shown is the item's path.
- Auto-link runs lazily when the lab devices list is read (like the library conversion), and only
  links unambiguous matches; it never creates library items.
- If a linked library item is deleted, the device keeps its last model text and becomes
  "Not in the library" (the library PUT clears links to removed items in the same transaction).
- Settings tabs are URL routes (`/settings/general`, `/settings/templates`, `/settings/integrations`)
  under one layout with a tab bar; `/settings/environment` redirects to `/devices?tab=library`.
- Reviews URL stays `/reviews`; only the label changes. `/import` stays a page, reached from the
  Test cases button.
- Group headers stay visible even when a group has one visible item.
- Device `kind` (unit / phone / router / other) stays required, in the form, list column, sort and
  filter, for linked and unlinked devices alike (the mockup only left it out for space).
- Auto-link only considers library items that have at least one item under them (model-level items
  such as Phone A or Model A), so a model text like "15" never links to an OS value.
- "Current OS" suggestions = values of items below the linked item whose type label contains "os",
  "fw", "firmware" or "version" (case-insensitive); free typing allowed.
- Reports → Workload removed for everyone; `/reports?tab=workload` opens the default Reports tab.
  Testers and viewers lose the workload chart (it is not part of their daily work); the Team page
  stays manager / lead only.
- Settings, Report templates and Integrations stay reachable by URL read-only for roles without the
  right, as today; only the menu item is hidden.

## Left to the builder

Component structure, exact Thai wording, how redirects are done (Next.js redirects or page-level
`redirect()`), the mobile dialog fix technique, test layout.

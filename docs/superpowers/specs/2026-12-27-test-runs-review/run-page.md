# Run page review (part 2 of the Test runs review)

Working notes, in progress. Judged from the running review copy (commit ebcbe6f) and the source.

## Block 0: first geometry (big run 2811, 400 cases)

- Work area (case list + case panel) starts at y = 553 of 900 (1440 wide) and y = 556 of 720 (1280 wide); its height is the 520 px minimum, so 347 px / 164 px shows on opening. Completed plan: y = 640.
- Document height is 4,456 px (1440) to 6,423 px (1280, lead) although the main area ends at 1,121 px. To check: phantom scroll.
- v5 mockup is a full-page picture with the same stack of cards; the fold is not shown there.

## Block 1: confirmed so far (raw)

- Phantom scroll CONFIRMED: `sr-only` spans of the step buttons and the hidden file inputs are absolutely positioned with no positioned ancestor inside the scrolling case panel, so the document is 4,456 / 6,420 px high and scrolling the page ends in an empty grey page (y = 3,556).
- Best possible page position still wastes ~310 px at 900 (panel fixed to 520 px) and shows no step of the case.
- Work height 520: first step row at 476 px (1440) / 580 px (1280) below the panel top; result buttons at 3,539 / 5,503 px (10 steps).
- KEYS: result key pressed before the next case has rendered goes to the PREVIOUS case as an unsaved draft; Enter then skips the new case silently as Untested. CPU 4x slower, 250 ms and 400 ms between keys: 7 of 10 and 5 of 10 results lost, no message. Full speed: 0 of 10 at >= 150 ms (one run lost 2 of 10 at 120-150 ms).
- J to next title: median 59 ms (400 cases).

## Block 2: tasks and position (raw)

- 10 OK in a row, step cases: keyboard 20 keys, 0 scroll. Mouse 20 clicks + 95 wheel turns of 300 px (28,500 px) because the result buttons sit under all steps.
- Mark all OK (13 of 13 steps OK) then Save & next: saved with `"status":"untested"`, moves on, no message.
- NG with note + picture + defect: 6 clicks, 1 file choice, 1 typed note, 13 wheel turns (1440 and 1280). Title, steps, build, release prefilled, evidence copied. Good.
- Toast "BUG-319 reported." covers Save and Save & next at both sizes.
- Deep link `?case=` to case 83 / 251 / 391 and reload: the case opens but the list stays at the top (scrollTop 0), active row not rendered. After J/K it jumps to the right place.
- Step table columns 1440: # 42, Action 180, Expected 237, Result 172; 1280: 42 / 114 / 207 / 172. Step rows 105 to 633 px high.
- Back from the run goes to the list in one press (case changes do not fill the history). Back from a defect: case kept, tab falls back to Result.

## Block 3: errors, drafts, navigation (raw)

- Save & next goes to the next row, not the next untested one; no key or button for "next untested". The legend chip "Untested" filters in 1 click; with it Save & next works well (goes to the next remaining case).
- Case NG without any text is saved with no message although the field says "What happened? (required for NG)". Only an NG step needs a note.
- Unsaved text survives reload, leaving the page and Back (good). Key is per run and browser, not per user (`drafts.ts:100`).
- 500 on save after moving on: toast 8 s, row goes back to Untested with a blue dot. Good, but nothing remains after 8 s.
- Offline: 5 results recorded in a row; the rows show OK for the whole time (12 s), no message anywhere, server still untested. They are sent when the network returns.
- Background refresh fails (one GET of the run, 503, three tries, 3.0 s after a save): the whole page is replaced by "Something went wrong". Try again brings case and draft back.

## Block 4: data loss, keys, bulk, roles (raw)

- TEXT LOST (confirmed 5 ways): Save or Save & next while the session has expired (401), or while offline / slow and the tab is closed: the browser draft is already deleted during the save. 401 -> login page -> the typed note is gone. Cause: the optimistic row makes draft == saved, so the effect in `use-result-form.ts` removes the draft before the server has answered. A 500 with the page open keeps it.
- THAI KEYBOARD: O C N B T A and J K read `e.key`, so with a Thai layout nothing happens (step keys 1 2 3 read `e.code` and work). O + Enter x 5: 0 saved, 5 cases skipped, no message.
- Bulk Set result: 17 cases incl. 10 with a result became NG in 3 clicks, no question, no undo. Section box or header box (all 400) works the same. History keeps the old result per case.
- With rows ticked, a result letter changes the open case, not the ticked ones (menu shows the same letters).
- Only looking at an untested case for 4 s leaves an "Unsaved changes" dot (time only).
- Bulk assign 17 cases: 5 clicks. Change run tester: 4 clicks; list of 27 people without search, includes viewers and developers. Esc in Edit test run throws typed text away without asking.
- Manager sees no action to give the run to somebody (the API allows it, Team page has it) and no "read-only" reason.
- Times (400 cases, production build, shared machine): first row 441 ms, case 453 ms, J 59 ms, filter 17 ms, Save to "Saved" 129 ms.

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

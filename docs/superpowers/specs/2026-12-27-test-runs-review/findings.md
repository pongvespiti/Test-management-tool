# Test runs review: verified findings (WORK IN PROGRESS)

Checked so far by the fourth reviewer on an own copy of run 2811 (run 3410 VERIFY-A, delete at the end):
- run C1 confirmed and WIDER: Save & next + ordinary server error (500) loses the typed note in 5 of 5 tries with the page still open (toast only). Save (without next) keeps it. Session expired: note lost when saved; when not saved the 60 s bell poll finds the 401 first and the draft survives.
- run C2, C3 confirmed. C5 confirmed only when the next key comes 500 ms or less after Enter on a 4x slowed CPU; none at full speed (5 series) -> Major.
- run M1, M2 (relative fixes it: 4456 -> 1121), M3, M4, M5 confirmed. M11: title column 56 px at 25 %, not 0.

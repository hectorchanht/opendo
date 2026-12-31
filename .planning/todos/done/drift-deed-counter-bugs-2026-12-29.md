# Deed counter: damaged count never recovers; button dead when storage is blocked (medium)
Source: .planning/audits/drift-2026-12-29.md F3, first reported in coverage-2026-12-28.md bugs 2 and 3. Evidence: `index.html:51`.
Do: write a failing test for each, then treat a non-numeric `opendo-deeds` as 0 and guard the localStorage reads and writes. When nothing can be saved, say so instead of showing "Recorded".
Done when: both tests pass, along with fresh (0 to 1) and saved (5 to 6) counts.

Done 2026-12-31 with deed templates v1. Tests: test/site.test.mjs.

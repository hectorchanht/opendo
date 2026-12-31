# The 繁中 button translates only one text (medium)
Source: .planning/audits/drift-2026-12-29.md F4. Evidence: `index.html:47-51`, `:61`.
Do: add Traditional Chinese for STATUS, the heading, roadmap, deed text, button and count. Set `<html lang>` on toggle and remember the choice. The deed script writes its own English strings, so it must follow the language too.
Done when: no English sentence is left in 繁中 mode (fixed terms aside), and the choice survives a reload.

Done 2026-12-31 with deed templates v1. Tests: test/site.test.mjs.

# CI: old Node version, no scheduled chrome check, stale comment (low)
Source: .planning/audits/drift-2026-12-29.md F6. Evidence: `.github/workflows/dawn-chrome.yml:4`, `:12`; `scripts/dawn-chrome.mjs:5`.
Do: move the chrome job to Node 24 like the publish job. Consider a weekly `schedule` trigger so a shared header change is noticed without a push. Correct "dawn-gate CI" in the script comment. The workflow and script look shared across Dawn repos, so fix them at the source if so.
Done when: both jobs use the same supported Node version and the chrome check has run once on it.

# Inlined analytics module is v1.1.0, canonical is v1.5.0 (high)
Source: .planning/audits/drift-2026-12-29.md F1. Evidence: `index.html:64-261`, version at `:148`.
Do: replace the module block with `browser/dawn-analytics.js` from `hectorchanht/dawn-analytics`, byte for byte. Keep the `DA.init` and click-tracking block after it. Add that repo's `scripts/check-inline.mjs` to CI, fetched rather than copied.
Note: v1.3.0 and later also send client error events by default. v1.5.0 renames `duration_bucket` to `duration_s`.
Done when: `check-inline.mjs index.html` exits 0 in CI, and leaving the page sends `session_end`.

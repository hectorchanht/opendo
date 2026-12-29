# The page claims an analytics opt-out it does not have (high)
Source: .planning/audits/drift-2026-12-29.md F2. Evidence: `index.html:62`, `:240`; footer Privacy link at `:56`.
The opt-out on dawnstudio.app/privacy sets localStorage for that origin only, so it has no effect on opendo.dawnstudio.app.
Do: add a visible control that calls `DA.setOptOut(true/false)` and shows the current state. Other Dawn subdomains may have the same gap, so consider solving it in the shared footer (`dawn-chrome`).
Done when: a visitor can turn analytics off on this site, and no event is sent afterwards, including after a reload.

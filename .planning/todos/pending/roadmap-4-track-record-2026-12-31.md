# Roadmap item 4: one track record across Dawn products
Today the record is in one browser: localStorage `opendo-log` as `{day, id, who}`, shown as lit points (`#deedMap`) and a list.
First step: let a signed-in visitor keep the record on the shared Dawn account (dawn-auth), and merge the device record into it once. Signed out, the page keeps working as it does now.
Rules: one owner for the record, other products read it and never copy it. `who` stays on the device; the account gets `day` and `id` only. Merge on `day` + `id`, so a second sign-in adds nothing twice. The pre-template count `opendo-deeds` has no days: decide how it is carried over before the merge.
Open dependency: the shared Knowledge Map has no public home. Its first owner must be named (Dawn-Gold-Lines: the map owns 見, the School owns 知, the products own 行) and must publish how a node is addressed. Then OpenDo sends `{day, id}` to it.
Done when: a deed recorded on one device shows as a lit point on a second device after sign-in, a test covers the merge and the signed-out page, and STATUS says so in the same change.

State 2027-01-01: the code is live and off. The page shows sign-in by itself once `ACCOUNTS_DB` and `RESEND_API_KEY` are bound to the Pages project (GET /api/record answers `ready: true`), and STATUS and ROADMAP change with it.
Decided: `opendo-deeds` stays on the device, because a count without days cannot be merged twice safely. The record's owner is OpenDo's own D1.
Left: bind the two (board ticket vm-opendo-accounts-provision-2027-01-01), then check two devices on the live site. After that, a way for other Dawn products to read the record, and an owner for the Knowledge Map.
Fixed 2027-01-01, before the switch-on: an opened sign-in link asks first ("Finish signing in", Sign in / Not now). It used to sign the visitor in at once and move this device's record to whoever sent the link.

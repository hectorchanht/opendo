# Roadmap item 3: show-back, deeds light the Knowledge Map
Follows deed templates v1 (`deeds.js`). Today a deed is recorded only on the device, as `{day, id, who}` in localStorage `opendo-log`.
First step: find who owns the Knowledge Map and how a node is lit, and write that down here. Then show the visitor's own deeds as lit points on the OpenDo page, read from `opendo-log`.
Rules: the map's owner keeps the map data, OpenDo only sends or reads. The name in `who` never leaves the device. Move to the shared Dawn account before any cross-device record (roadmap item 4).
Done when: a recorded deed visibly lights its point, a browser test covers it, and STATUS says so in the same change.

Done 2026-12-31. No Dawn product has a Knowledge Map online: the only one is a private note that Muse keeps, with no address to read or send to. So the page lights what OpenDo owns, one point for each deed template, from `opendo-log`. The bridge to a shared map is in roadmap-4-track-record-2026-12-31.md. Tests: test/site.test.mjs.

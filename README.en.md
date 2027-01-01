# OpenDo

**[繁體中文](README.md) | [English](README.en.md)**

**Knowledge, then the deed.**

A Dawn Studio project — live at https://opendo.dawnstudio.app

Source of the live-initialized landing page; the page itself carries the project's END GOAL, ROADMAP and current STATUS.

## The record and the account

Signed out, the record lives in the browser (`opendo-log`). Signed in, OpenDo's own D1 owns it: one row per user, day and deed (`schema.sql`), so merging a device twice adds nothing. The name typed into a deed never leaves the device.

- API: `functions/api/[[path]].js`. Sign-in: `@dawn-studio/auth`, as a generated copy in `functions/_vendor/`, because Cloudflare Pages installs nothing here (update: `test/vendor.mjs`).
- Bindings on the Pages project: `ACCOUNTS_DB` (D1, with the auth package's `schema.sql`, then this repo's) and `RESEND_API_KEY` (secret). Preview and production each have their own database. Without them the page hides sign-in and works from the device.
- Tests: `cd test && npm ci && npm test`.

Built in the open by one human + AI — Dawn Studio.

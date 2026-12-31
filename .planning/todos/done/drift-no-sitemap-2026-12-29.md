# No sitemap (low)
Source: .planning/audits/drift-2026-12-29.md F8. Evidence: `https://opendo.dawnstudio.app/sitemap.xml` answers 404.
Do: add `sitemap.xml` with the home page and allowlist it in `_routes.json`, or list this site in a shared Dawn sitemap if there is one.
Done when: the sitemap answers 200 and `dawn-publish.mjs check .` still passes.

Done 2026-12-31 with deed templates v1. Tests: test/site.test.mjs.

# Development increment — 24 December 2026

Base: `0a936591b03d633ff5c79717c382a48c5fa73def`. This page describes the integrated candidate, not a deployed version; see the main README for the last live deployment evidence.

| Owner request | Candidate implementation | Limitation |
| --- | --- | --- |
| Separate account profiles | `/account/profile` and `/profile`, server-derived Access identity, isolated D1 preferences, read-back and delete; migration `0004_account_profiles.sql` | Does not provision new accounts, persist all conversation history or broaden owner/admin permissions. Migration not applied remotely. |
| Practical coding | `/coding <task>` (also `/kodovanie`) for verified primary owner; 45s model budget, 2,048 tokens, client 60s; ordinary chat unchanged | Code output is an unexecuted draft; not evidence of a safe runner or lesson completion. |
| Know tools | `/tool-status` and `/stav-nastrojov`: 19 concrete capability rows; distinguish implementation, binding configuration, permission and unwired functions | No tool invocation or live connector verification in the inventory itself. Background work and arbitrary local execution remain unwired. |
| Chat shortcuts and UI | Accessible `/` and `@` suggestions; choose/insert without auto-send; owner-only coding suggestion | Actual physical mobile not verified. Not a complete UI redesign. |
| Academy / Evolve | Primary owner-only tab and read-only review ledger; seven practical school levels listed | A review record is not a completed agent action. The prior 7-day schedule remains stopped. |
| Documentation | Active doc plus one previous snapshot in `.documentation/previous/`; older backups not in active checkout. Removed one verified identical, unreferenced duplicate. | Unique legal, audit and technical documents retained; Git history not rewritten. |
| Release guard | Exact already-approved stage `DEV_SITE_PREVIEWS` R2 target allowed in manifest validation; all other training R2 denied | No Cloudflare resource or route changed by the guard correction. |

## Verification

- The integrated core passed 1,697/1,697 full Trinity tests after locked dependencies were installed; final runtime handbook and integration checks: 59/59 targeted tests; 74/74 portal package tests including real local workerd and D1.
- Build passed as a Wrangler dry-run only. Do not equate packaging with deployment.
- No live deployment, remote migration, provider/permission changes or payment made by this candidate. Confirm the deployment tag, bindings, owner login, chat, profile persistence, Evolve and USC preview after explicit release approval.

## Deployment and corrective release

Main `b5001d316014d2969a4e670cd2178e7a93bd8439` was deployed by Cloudflare Build `1d0a37e4-b51e-4212-a76f-0666936f5919`, Worker `5e08909a-dc89-495f-ab75-a057a2843c6d`, 100% traffic, all 181 binding identities unchanged. The owner-approved D1 profile table was created and schema read back. The owner also approved exact WAF GET `/academy/evolve`, GET/POST `/account/profile`, with Access unchanged. Evolve loaded and read real review records in an authenticated browser. Live verification found two regressions: the bundled chat asset invoked an undefined `__name`, and the native profile POST rejected the browser's Origin. The corrective source below removes function serialization dependence and requires an account-bound, secure CSRF cookie/token for profile mutations, without relaxing cross-origin rejection. Neither correction is proven live until the corrected release is verified.

Hotfix `ac65103c1b02b164215bcac0fc8294c9d986c434` deployed, Worker `aebd3968-87ba-4c6a-b1c4-25b257f7cbe3`, 100% and unchanged 181 binding identities. Live authenticated browser: `/` and `@` open menus; `/tool-status` returns 19 rows; `/coding` generated an explicitly labelled draft (finite-number validation still incomplete); profile save confirmed by D1 read-back in UI; Evolve real ledger read succeeded. GitHub Actions remains 7/7 failed.

Next candidate: explicit five-login canonical Owner preferences and ten Matrix specialist identities. These are internal advisory contracts, not separately authenticated Slack/Discord/Replit bots. Individual login CSRF/ticket scope remains separate. Live aliases require authentication by their owner and are not established by local fixtures.

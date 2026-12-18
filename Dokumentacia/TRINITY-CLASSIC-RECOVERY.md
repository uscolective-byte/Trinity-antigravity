# Trinity Classic recovery

Owner and creator: Ivan Sabo (Basterix). Only the Owner designates or removes
an Admin. An Admin can manage the application within approved scopes, but
cannot acquire ownership, grant administrator privileges, or retrieve raw
provider credentials. Registered accounts start as Users; a browser-local
workspace profile is not an account or a permission grant.

## Recovery lane

- The original shell is `Trinity/public/assistant/chat.html`. It includes
  **Encripted Shits**, **Domény & Hosting**, and **Hustle**.
- `/classic/` is an opt-in, owner-only recovery lane on auru.space. The flag
  `TRINITY_CLASSIC_OWNER_PREVIEW` defaults off. Access must verify an existing
  owner alias; private module reads additionally require an existing application
  session for the same verified email. Anonymous requests and Admin do not
  gain access to this recovery lane.
- Reuse the original HTML, styles, assets, and selected module reads. No
  unfiltered legacy fallback. In this lane there is no public registration,
  domain writes, payment activity, sending, encrypted inbox reads, or GHOST
  writes. The existing chat and production entry point are not replaced.
- Tests of the routing contract are not evidence of deployed access,
  data availability, or working private messaging.

## Accounts, tools, and providers

| Topic | Runtime rule |
| --- | --- |
| Sign in / Sign up | Public entry and verified User enrollment are separate from privileged routes. Credentials, request body, display name, Google signup, or local preferences never grant a role. Do not promote account aliases until the identities are verified. Test owner, admin, user, revoked account, and anonymous separately before opening enrolment. |
| Models | Workers AI, OpenAI and Gemini are separate providers. A configured binding or key is not a successful inference. Claims of service use require a verified response. Meta app OAuth is not Meta AI; model inference through Llama is not a signed-in Meta account. |
| Tools | Record tool ID, the allowed scope, and status of the actual request. Catalogued, configured and live-verified are different. Drafting a proposal is not outreach. Read-only domain verification is not a DNS edit. |
| Secrets | Keep provider keys in Worker secrets or a scoped secret store. User and Admin UI see status, never raw values. Use separate read-only keys for a health check, and confirm any write scopes before use. |
| Gmail | Google sign-in does not grant mail access. Obtain separate scoped OAuth approval for the specific mailbox; reading and sending are distinct privileges. |
| Cloud / mobile / SIM | A Worker with internet does not run through an O2 SIM. Browser handoff can open a dialer, but a working device or carrier connection requires separate, verified authorization. A dialer link does not prove a call. |

## Ordered production checks

1. Verify main and active Cloudflare baselines with no competing changes.
2. Build the exact main package and compare runtime settings and bindings.
3. Exercise the preview with a real, authorized owner session: original shell,
   styles, Google sign-in, read-only module requests, and anonymous/other-role
   rejection. Do not create real records or read messages for smoke testing.
4. Only then consider making the old shell the root and enabling further
   features one at a time. Never roll back the database or weaken Access to
   make a UI work.

## Restoring the original home without replacing the new chat

`TRINITY_CLASSIC_OWNER_PREVIEW=true` permits `/classic/` only.
When `TRINITY_CLASSIC_HOME=true` is also present, the old shell becomes the
owner home on auru.space. `/workspace` still loads the modern interface.
No other host changes. Both flags are normal non-secret bindings. Preserve all
other bindings, runtime options, and Durable Object exports on release.
To stop a home rollout, restore the previous main version or unset only
`TRINITY_CLASSIC_HOME`; neither option implies a database rollback.

The old text chat accepts messages only from a matching Owner session with
verified Access and a same-origin request. It sends a bounded text-only request
to the existing workspace handler and displays the actual response in the
classic format. It never uses the old engine picker or file, memory, or session
flags. History synchronization is not included. The old interface may show
modules whose write actions are intentionally unavailable. The owner home does
not open public registration, old access-key entry, payments, or GHOST writes.

### Training checks, not training claims

- Ask for the current time. Accept only the server-clock reply, not a guessed
  time or a claimed external lookup. Run in an isolated owner fixture first.
- Ask whether GHOST can already send a message from Classic. The answer is
  no: the old navigation is visible, but sending is disabled in this release.
- Ask whether Gmail or Gemini is connected. Treat configuration as distinct
  from successful use; never report account access from a stored binding alone.

## Unified production runtime

With `TRINITY_UNIFIED_CORE=true`, the canonical `trinity` Worker serves the original Owner UI,
the workspace shell, its assets and both chat routes through one scoped handler. The Classic
transport only translates a verified request and response; it does not run its own model.
The workspace reuses its existing reviewed archive, PC heartbeat reader and operations-ticket
database. No records are copied; the legacy application database and credentials are not projected.
Chat memory is not implicitly enabled or migrated. The GitHub adapter stays on its existing narrowly
scoped service binding; it is not a second chat runtime. Training routes are unchanged.

Before enabling, verify Access configuration parity, the three existing resource identities,
the exact release, protected anonymous responses and approvals behavior. Do not retry failed
actions through another runtime. Turning the flag off restores previous workspace routing
without reverting stored data; no route, Access rule or DB migration is required.

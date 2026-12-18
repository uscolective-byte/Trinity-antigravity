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

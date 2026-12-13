# Hustle agent architecture

Hustle coordinates bounded roles; the specialists are private Workers called
through service bindings. No new public routes, tokens, or scheduled jobs
are required for this draft-only phase.

| Role | Runs in | Reads | Produces |
| --- | --- | --- | --- |
| Scout | Hustle Scout | Bounded category and location query | OpenStreetMap listing evidence with a strict source URL |
| Evidence reviewer | Hustle | Records from the private Scout binding | Validated, de-duplicated records with only requested fields |
| Offer planner | Trinity | Validated records and current offer catalog | Suggested offer and a next verification step |
| Draft writer | Hustle | Requested mode, brief, and offer | AI draft or an explicitly marked deterministic fallback |
| Owner reviewer | Outside generation | Proposal and its evidence | Human approval remains a separate action |

## Discovery

Trinity calls Hustle through its existing service binding. Hustle calls Scout
through the existing private binding. Scout uses a shared deadline for its
directory providers, with short caps per attempt. It can distinguish an empty
directory response from upstream failure. Hustle validates the response again;
Trinity uses the same evidence rules on its legacy fallback.

A listed website or email is not verified by visiting it. A missing website
field is not proof that the company has no website. The legacy
`without_website_count` response field remains for compatibility and its basis
is now reported explicitly. The UI uses “website not listed.”

## Drafts

The planner selects a catalog offer. Generation has no external action tools.
Existing checks screen for unsupported claims; this is not a factual
certification. Drafts carry an additive handoff with the real generation
status and an explicit human-review requirement. The draft path does not send,
publish, charge, or deploy anything.

## Rollout

Validate both Workers with their authored Wrangler configurations, deploy to
staging together, and verify a valid discovery response and a provider failure
before promoting. Keep both Workers private. Validate the main Trinity UI
separately because it is deployed from the parent Worker.

## Split Worker topology

Hustle is the sole coordinator. It calls Scout (discovery), Planner (bounded
task plan), Reviewer (unsupported-action screening), and Outreach (candidate
checks) over private service bindings. Planner, Reviewer, and Outreach do
not bind AI, databases, mail credentials, or unrelated services. Hustle
retains its draft-only AI binding. A failed configured specialist blocks its
operation rather than silently being counted as successful. The substages
are separate authorities, not additional user-facing login identities.

Outreach is a private **preflight**. It compares the claimed channel with
the supplied consent scope, suppression state, and prior-contact state; caller
fields are not proof from a trusted consent ledger. It cannot deliver a message.
Before enabling dispatch: connect a trusted contact/consent ledger, store
suppression and idempotency state atomically, set caps and a kill switch,
and have the owner approve the channel, message and initial recipients. No
provider key should be given to the preflight or discovery Workers.

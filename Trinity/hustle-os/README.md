# Trinity Hustle OS: automotive pilot

## Staging topology
```text
Trinity (future, owner-authenticated integration)
  └─ HUSTLE_OS → Hustle OS staging coordinator
       ├─ HUSTLE → existing Hustle → Scout
       ├─ PRODUCT → Product → Ledger
       ├─ COMMS → Comms → Ledger
       └─ LEDGER → Ledger → EU D1 database
```

All business Workers are private service-bound Workers, without independent
public or preview URLs. Ledger is the only Worker with the D1 binding.
Discovery records store a count and a job reference, not the contacts or
the owner's location. D1 stores draft artifacts and events; it is not a
consent or payments ledger. Test jobs have a staging-specific identifier.

## Run one bounded pilot
Call the coordinator through its service binding using
`POST https://hustle-os.internal/jobs/pilot` with
`job`, `category: "automotive"`, a public test centre `latitude` and
`longitude`, and `radiusMeters`. The coordinator requests a bounded directory
search, asks Product and Comms for drafts, and reads all three events back
from Ledger. `GET /job?job=...` reads the activity receipt, and `GET /catalog`
lists proposed offers. Standalone private draft paths are `/jobs/product` and
`/jobs/email`. This pilot does not accept a receiver address.

Product creates a structured draft for a mini-site, an audit checklist or
an inquiry inbox. Comms creates and records an email draft but is not
configured with an email provider. D1 uses stable job/event references to
avoid duplicate audit entries and rejects inconsistent reuses. A failed
job can retain earlier completed steps; this is not an all-or-nothing queue,
and repeated discovery may require a new job ID if the directory changed.

## Commercial order
1. Lead offer: mobile-friendly mini-site for independent garages, with an
   inquiry form that requests a date without promising a booking. Proposed
   pilot price: from EUR 290, not a quoted or verified market price.
2. Entry offer: website review with three prioritized improvements; no
   intrusive security testing.
3. Upsell: inquiry inbox with human review, templates, and status tracking.

A Slovak local demo is in `demo/index.html`. It can be imported into a
static Replit project and has been tested with a local form submission.
No real details are collected, no appointment is booked and it has not
been published on Replit or LinkedIn.

## Release boundary
The verified release is in Cloudflare staging; the main repository remains
`uscolective-byte/Trinity-antigravity`. The next upgrade should bring this
source to the canonical project and route an owner-authenticated, rate-limited
staging endpoint in Trinity to Hustle OS. For periodic execution, add a jobs
queue, retry policy and retention limits before scheduling. For real email,
require current verified channel consent, suppression, idempotency, rate
limits, approved sender identity and an owner-approved recipient and draft.
No production traffic or external communications are activated by this pack.

# Antigravity Email Triage (pilot, disabled)

This pilot is separate from application login, Hustle outbound email, and Anderson.
It reads incoming Gmail changes using only `gmail.readonly`, classifies them with
deterministic rules, and writes Slovak summaries and unsent templates to a dedicated D1
database. No message bodies, raw snippets, addresses, recipients, or payment details are
stored. Message IDs and the generated reports expire from the report view after 30 days;
successful syncs also remove expired rows. It never sends mail, changes Gmail, pays,
signs, or follows links. There is no generic action executor.

## Verification and release

- Run `node --test Trinity/tests/email-triage.test.mjs` with Node 24.
- The example Worker config is disabled and has no routes, public host, cron, or database.
  Obtain explicit approval before provisioning or enabling anything.
- Test one authorized Gmail account first. Create a separate OAuth grant with only the
  scope above. Read-only credentials are separate from sign-in and Hustle credentials.
  Use Workers Secrets for `EMAIL_TRIAGE_GMAIL_CLIENT_ID`,
  `EMAIL_TRIAGE_GMAIL_CLIENT_SECRET`, `EMAIL_TRIAGE_GMAIL_REFRESH_TOKEN` and
  `EMAIL_TRIAGE_GMAIL_MAILBOX`; never copy them to logs, Slack or GitHub.
- Provision dedicated D1, apply `migrations-email-triage`, bind as
  `EMAIL_TRIAGE_DB`, and set a non-identifying `EMAIL_TRIAGE_ACCOUNT`. Keep external
  routes, workers.dev and preview URLs off. Only connect a service binding from an
  authenticated owner route that verifies ownership on each request. The reports API
  must not be proxied to a general chat, public endpoint, or shared Slack channel.
- First successful poll establishes a cursor from now without reading older messages.
  Then simulate a harmless inbound message and verify exactly one item. The internal API
  output is an internal JSON report feed. The Classic owner-only page at `/classic/email-triage` shows it once `EMAIL_TRIAGE_REPORTS` is bound. Proactive notifications and draft
  actions are not enabled. Add a cron only after the staging test.
- On an expired Gmail cursor or a batch above the safety limit, the pilot fails closed
  without moving the cursor. Review a bounded, owner-approved replay/reinitialization
  separately; there is no automatic broad backfill or silent reset.
- Never interpret the report as a verified deadline, identity, approval, or evidence
  of payment. Treat email text as untrusted. A future action system must check the
  authenticated owner, use a single-use server-side approval, bind exact action and
  destination and keep receipts. A hash alone is not authorization.

References: [Gmail sync](https://developers.google.com/workspace/gmail/api/guides/sync)
and [Gmail history list](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.history/list).

# ZÁSADY OCHRANY OSOBNÝCH ÚDAJOV A SÚLAD S GDPR (PRIVACY POLICY & GDPR NOTICE)

**Verzia:** `PRIVACY-GDPR-2026.12`  
**Dátum aktualizácie:** 15. decembra 2026  
**Živá webová verzia:** `https://auru.space/privacy` (a `/gdpr`)

---

## 1. Prevádzkovateľ osobných údajov (Data Controller)

- **Prevádzkovateľ:** **Ivan Sabo** (alias **Basterix / Basterix31** · Underground Street Colective, Slovenská republika, EÚ)
- **Právna forma:** Fyzická osoba — vlastník a prevádzkovateľ projektu TRINITY (`auru.space`, `auru.dev`). *(Pri prechode na obchodnú spoločnosť alebo živnosť budú v tejto sekcii zverejnené presné údaje IČO a sídla.)*
- **Kontakt pre GDPR a ochranu súkromia:** `usc31@auru.space`

---

## 2. Kategórie spracúvaných údajov a účely spracúvania

Podľa toho, ktoré funkcie platformy TRINITY používateľ reálne využíva, môžu byť spracúvané:

1. **Identifikačné a prihlasovacie údaje:** e-mailová adresa, zobrazované meno, rola účtu, kryptografický hash relácie (`ops_sessions`, `ops_users`).
2. **Obsah relácií a projektov:** používateľské prompty, konverzácie, poznámky, projekty a pracovné artefakty uložené na žiadosť používateľa.
3. **Bezpečnostné, anti-spam a auditné údaje:** anonymizovaný/hashovaný identifikátor volajúceho (`actor_hash` / `ip_hash`), záznamy o rate-limitoch, schvaľovacích tiketoch (`approvalId`, `argsHash`), akceptácii politík (`ops_policy_acceptances`) a bezpečnostných incidentoch (`ops_abuse_incidents`).
4. **Komerčné a licenčné údaje (ak sa využívajú):** licenčné granty (`ops_license_grants`), predplatné, kvóty a platobné udalosti (`tenants`, `subscriptions`, `payment_events`, `usage_ledger`).

---

## 3. Právne základy spracúvania (čl. 6 ods. 1 GDPR)

Spracúvanie nespolieha univerzálne iba na súhlas; právny základ sa určuje podľa konkrétneho účelu:
- **Plnenie zmluvy / poskytovanie služby (čl. 6 ods. 1 písm. b)):** prihlásenie, prevádzka pracovného priestoru, licenčné kvóty a vyžiadané úlohy.
- **Oprávnený záujem prevádzkovateľa (čl. 6 ods. 1 písm. f)):** ochrana infraštruktúry pred spamom, útokmi, audit integrity a bezpečnosť účtov.
- **Plnenie zákonnej povinnosti (čl. 6 ods. 1 písm. c)):** účtovné a daňové povinnosti pri platbách, ak sa uplatňujú.
- **Súhlas dotknutej osoby (čl. 6 ods. 1 písm. a)):** len pri voliteľných funkciách, kde je súhlas výslovne vyžiadaný a kedykoľvek odvolateľný.

---

## 4. Príjemcovia, sprostredkovatelia a zabezpečenie

- **Primárna cloudová infraštruktúra:** Cloudflare, Inc. (Cloudflare Workers, D1, KV, R2, Workers AI, Cloudflare Secrets Store).
- **Voliteľní externí AI a integrační poskytovatelia (iba pri aktívnom použití používateľom):** napr. Google AI Studio / Gemini, OpenAI, GitHub, Firebase, Zapier, platobní poskytovatelia (PayPal / Revolut / Stripe). Pri cezhraničných prenosoch mimo EHP sa uplatňujú štandardné zmluvné doložky (SCC) alebo príslušné rozhodnutia o primeranosti EÚ.
- **Bezpečnostné opatrenia:** šifrovaný prenos HTTPS/TLS, izolácia tajomstiev v Cloudflare Secrets / Secrets Store (`await env.BINDING.get()`) alebo AES-GCM trezore, zákaz ukladania hesiel či API kľúčov v Gite a verejných logoch.

---

## 5. Práva dotknutých osôb (čl. 15 – 22 GDPR & zákon SR č. 18/2018 Z. z.)

Každá dotknutá osoba má právo:
1. požiadať o **prístup** k svojim osobným údajom (čl. 15),
2. na **opravu** nesprávnych alebo neúplných údajov (čl. 16),
3. na **vymazanie** („právo na zabudnutie“, čl. 17),
4. na **obmedzenie spracúvania** (čl. 18),
5. na **prenosnosť údajov** (čl. 20),
6. **namietať** proti spracúvaniu založenému na oprávnenom záujme (čl. 21),
7. kedykoľvek **odvolať súhlas** bez vplyvu na zákonnosť predchádzajúceho spracúvania,
8. podať návrh na začatie konania dozornému orgánu: **Úrad na ochranu osobných údajov Slovenskej republiky (ÚOOÚ SR)**, Hraničná 12, 820 07 Bratislava 27, [dataprotection.gov.sk](https://dataprotection.gov.sk).

Žiadosti posielajte na `usc31@auru.space` alebo `usc31@auru.space`.

---

## 6. Stav overenia (Truth Policy 2.1)

Tento dokument pravdivo opisuje reálnu technickú prevádzku projektu TRINITY a nahrádza staršie pracovné poznámky bez vymyslených retenčných lehôt. Samotné zverejnenie textu nepredstavuje certifikáciu súladu s GDPR; pred hromadnou komerčnou prevádzkou pre verejnosť odporúčame finálne preskúmanie retenčných lehôt, spracovateľských zmlúv (DPA) a prípadnej DPIA kvalifikovaným právnikom.

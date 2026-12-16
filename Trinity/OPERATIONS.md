# Prevádzka Trinity

**Vlastník projektu:** Ivan Sabo (Basterix). Vlastník schvaľuje produkčné zmeny. Toto označenie v dokumentácii ani v rozhraní neprideľuje prihlasovacie oprávnenia.

## Rozsah prístupu

- Produkčný panel vyžaduje overenú Cloudflare Access identitu a presnú zhodu s explicitným zoznamom vlastníckych účtov. Nepotvrdené aliasy neplatia. Účty jednotlivých používateľov majú oddelené lístky. Práva tu nepridávajú oprávnenia do správneho účtu Cloudflare alebo GitHub.
- Tréning používa vlastnú Access aplikáciu a audience. Tréningové oprávnenie neplatí v produkcii.
- Lístky obsahujú iba nevyhnutné údaje. Nepatria sem poverenia, zákaznícke údaje ani súkromné denníky.
- Lístok alebo schválenie nie je potvrdenie vykonania. Panel zobrazuje rozhodnutie oddelene od vykonania. Akcie, odosielanie zákazníkom a platby sa z tohto panelu nespúšťajú.
- Staré automatizácie a Base sú mimo rozsahu tohto panelu. Nepripájať legacy cron, automatické odosielanie ani platobné bindings.

## Úložisko a prvé nasadenie

1. Pre každé prostredie pripraviť novú izolovanú D1 databázu s vlastnou identitou bindingu; nepoužiť starú produkčnú databázu. Skontrolovať migráciu a návrat k predchádzajúcej verzii.
2. V tréningu overiť odmietnutie používateľa bez Access identity, cudzieho originu a nezhodného hash argumentov. Overiť, že chýbajúca D1 nič neuloží ani neohlási úspech.
3. Vytvoriť fiktívny lístok, obnoviť stránku, overiť rovnaké ID a skúsiť schválenie aj zamietnutie na oddelených lístkoch. Po každom rozhodnutí overiť, že vykonané zostáva **nie** a nevznikli žiadne externé účinky.
4. Pred produkciou overiť presný účet vlastníka, samostatnú produkčnú audience a správne D1. Zaznamenať schválenie vlastníka, testy a verziu na rollback; potom overiť produkčný prístup bez reálnych zákazníckych údajov.

Tento postup popisuje kontrolný zoznam. Nie je dôkazom nasadenia ani vykonanej operácie.

Prihlásenie používateľov spravuje Cloudflare Access. Staré lokálne heslá ani passkeys sa sem automaticky neprenášajú. Neobchádzajte overenie a nepripájajte staré úložisko prihlasovacích údajov k tomuto panelu.

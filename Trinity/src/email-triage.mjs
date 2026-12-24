const rules = [
  ['bezpecnost', /bezpečnost|security alert|unusual activity|únik údajov|kompromit|sign.in attempt|overovací kód|verification code/iu],
  ['zmluva-kontrola', /pandadoc|docusign|zmluv|agreement|signature required/iu],
  ['dlh-ponuka', /intrum|klarna|pohľadávk|vyrovnanie dlhu|debt settlement/iu],
  ['refund', /refund|vrátenie platby|chargeback/iu],
  ['predplatne-platba', /predplatn|subscription|renewal|payment declined|zamietnutá platba/iu],
  ['praca-hr', /volkswagen|práceneschop|\bHR\b|pracovn[áéíy]/iu],
  ['obchod-lead', /payhip|dopyt|objednávk|zákazk|miniweb|new order/iu]
];

const text = {
  bezpecnost: 'Možné bezpečnostné upozornenie. Over ho priamo v oficiálnej aplikácii, nie cez odkaz z e-mailu.',
  'zmluva-kontrola': 'Správa môže obsahovať zmluvu. Over adresáta a podmienky. Nič nebolo podpísané.',
  'dlh-ponuka': 'Možná ponuka súvisiaca s dlhom. Sumy a termín over v pôvodnej správe. Nič nebolo zaplatené.',
  refund: 'Možná správa o vrátení platby. Nepotvrdzuje, že peniaze už prišli.',
  'predplatne-platba': 'Možná správa o predplatnom alebo platbe. Nič nebolo zmenené.',
  'praca-hr': 'Možná pracovná správa. Skontroluj, či vyžaduje odpoveď alebo má termín.',
  'obchod-lead': 'Možný obchodný dopyt. Skontroluj, čo zákazník potrebuje.',
  bezne: 'Bežná správa.'
};
const drafts = {
  'zmluva-kontrola': 'Dobrý deň, prosím, potvrďte, pre koho je dokument určený. Ďakujem.',
  'dlh-ponuka': 'Dobrý deň, prosím o písomné potvrdenie celkovej sumy, termínu a dostupných možností. Ďakujem.',
  refund: 'Dobrý deň, prosím o informáciu o stave vrátenia platby a predpokladanom termíne. Ďakujem.',
  'predplatne-platba': 'Dobrý deň, prosím o potvrdenie stavu predplatného a dátumu najbližšej platby. Ďakujem.',
  'praca-hr': 'Dobrý deň, ďakujem za správu. Prosím, potvrďte, čo odo mňa potrebujete a do akého termínu.',
  'obchod-lead': 'Dobrý deň, ďakujem za dopyt. Môžete mi prosím doplniť, čo potrebujete a aký máte termín?'
};

export function triageEmail(message) {
  const subject = String(message?.subject ?? '').slice(0, 1000);
  const from = String(message?.from ?? '').slice(0, 320);
  const snippet = String(message?.snippet ?? '').slice(0, 750);
  const input = [subject, from, snippet].join(' ');
  const category = rules.find(([, match]) => match.test(input))?.[0] ?? 'bezne';
  const priority = ['bezpecnost', 'zmluva-kontrola'].includes(category) ? 'immediate' :
    ['dlh-ponuka', 'refund', 'predplatne-platba'].includes(category) ? 'today' : 'daily';
  // Never persist quoted message content, addresses, amounts, links, or credentials.
  return { category, priority, report: text[category], draft: drafts[category] ?? null };
}

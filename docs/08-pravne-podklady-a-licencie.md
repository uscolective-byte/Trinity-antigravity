# 08 · Licencie, vlastnícke práva a GDPR podklady

> Pracovné právne podklady. Vlastnícke tvrdenia, licencie a podmienky ochrany údajov vyžadujú samostatné overenie.

**Tvorca, zakladateľ a výlučný vlastník projektu TRINITY:** Ivan Sabo (Basterix)

## 1. Duševné vlastníctvo a licencie
- **Vlastníctvo jadra a značky:** Koncept, architektúra, názov **TRINITY**, používateľské rozhranie a vlastný zdrojový kód patria výlučne vlastníkovi **Ivanovi Sabovi (Basterix)**.
- **Open-source komponenty:** Knižnice a balíky tretích strán zahrnuté v projekte si zachovávajú svoje pôvodné licencie (najmä MIT / Apache-2.0) uvedené v lockfile a `LICENSE` súboroch repozitára.

## 2. Prehľad ochrany osobných údajov (GDPR)
- **Rozsah spracúvaných údajov:** Identifikátory prihlásených účtov (e-mailové adresy správcov a používateľov), prevádzkové auditné záznamy (`traceId`, `verifiedAt`) a technická telemetria pripojených uzlov.
- **Účel spracúvania:** Zabezpečenie prístupu k systému, ochrana pred neoprávneným vykonaním príkazov (schvaľovacie tikety) a diagnostika prevádzky.
- **Podklady potrebné doplniť pred verejným spustením pre externých klientov:**
  1. Presné identifikačné a fakturačné údaje prevádzkovateľa (živnosť / obchodná spoločnosť).
  2. Zoznam sprostredkovateľov (Cloudflare, poskytovatelia AI modelov) a ich zmluvné podmienky spracúvania dát.
  3. Presné lehoty uchovávania konverzačných vlákien a auditných logov.

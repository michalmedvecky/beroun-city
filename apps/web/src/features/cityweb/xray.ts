import { defineXRay } from '@beroun/ui';

/* X-ray description of the city web (package 13). */

export const cityWebXRay = defineXRay({
  id: 'surface.web',
  title: 'Web města',
  owner: '13-web-mesta',
  summary:
    'Nová tvář webu města: úvod podle potřeb, hledání s okamžitou odpovědí, životní situace, adresář odborů, aktuality, akce, úřední deska a město v číslech. Web jen ukazuje, akce (ptát se, hlásit, hlasovat) vedou do aplikace.',
  records:
    'Čte převzatý obsah (city.beroun.content.imported: aktuality, stránky, životní situace, formuláře, kontakty, úřední deska, usnesení, smlouvy), akce (city.beroun.community.event), veřejné dotazy (city.beroun.office.question), krizová upozornění a otázku týdne. Odbory a rychlost jejich odpovědí bere ze serveru (/api/office). Sám žádný záznam nevytváří a nemá vlastní kopii obsahu.',
  signer:
    'Nikdo. Čte záznamy, které podepsal konektor při převzetí obsahu, instituce nebo lidé v aplikaci. Server jejich podpisy ověřil při příjmu, web je znovu neověřuje.',
  storage:
    'V ostrém provozu leží převzatý obsah ve veřejném úložišti instance Beroun, odkud ho čte kdokoli. Index hledání se skládá v prohlížeči z už načtených záznamů a nikam se neukládá.',
  audience:
    'Všichni: web je veřejný a čte jen veřejné záznamy. Úřední deska ukazuje jen název, datum a odkaz, žádná jména.',
  real: [
    'obsah, který stránky ukazují, je skutečně načtený ze záznamů, každá převzatá stránka nese zdroj, datum převzetí a odkaz na originál',
    'hledání: index se staví z těch záznamů, snese překlepy a chybějící diakritiku, odpoví do 200 ms po dopsání',
    'akce, veřejné dotazy, krizová upozornění a otázka týdne se mění živě, jak přicházejí záznamy',
    'odbory a rychlost jejich odpovědí se počítají z veřejných dotazů a odpovědí (balík 07)',
    'smlouvy a zakázky mají u každé položky zdroj Hlídač státu s odkazem',
  ],
  simulated: [
    'aktuálnost: obsah je stav ke dni převzetí, ne živý web města',
    'dokud se nespustil skutečný import (pnpm import:data), jsou místo převzatého obsahu smyšlené ukázky a jsou tak označené',
    'životní situace: kroky „co potřebuješ“ a „kolik to stojí“ web hádá z textu stránky podle slov, nejsou to strukturovaná data města',
    'QR kód na velké obrazovce vede na adresu aplikace bez přístupového kódu, na demu se tedy musí zadat',
    '„Zeptat se Medvěda“ je jen odkaz: odpovídá aplikace (balík 12), ne tento web',
  ],
});

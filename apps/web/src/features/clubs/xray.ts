import { defineXRay } from '@beroun/ui';

/* X-ray descriptions of the clubs feature (package 10). */

const OWNER = '10-spolky-a-vyzvy';

export const clubsXRay = defineXRay({
  id: 'feature.clubs',
  title: 'Spolky',
  owner: OWNER,
  summary:
    'Prostor každého spolku a oddílu: popis, členové a role, příspěvky, nábor, tréninky s docházkou, kroužky a tábory s přihláškami dětí.',
  records:
    'Čte stránku spolku (city.beroun.community.club), členství (city.beroun.org.membership), akce spolku, přihlášky (city.beroun.community.enrollment), docházku (city.beroun.community.attendance) a příspěvky spolku (city.beroun.feed.post).',
  signer:
    'Trenér a členové podepisují za spolek (klíč jejich zařízení, v záznamu „actingFor“). Rodič podepisuje přihlášku a omluvenku svého dítěte, žadatel svou žádost.',
  storage:
    'V ostrém provozu leží záznamy spolku v úložišti spolku, přihlášky a docházka dětí jen u spolku a u rodiče. V demu je všechno v jedné databázi serveru dema.',
  audience:
    'Stránka spolku, tréninky a příspěvky jsou veřejné. Docházku a přihlášky dětí vidí jen členové spolku a rodič; server je nikomu jinému nevydá, ani přes rozhraní pro záznamy.',
  real: [
    'členství, role, akce, přihlášky a docházka jsou skutečné podepsané záznamy',
    'viditelnost hlídá server: docházku a přihlášky nikdo mimo spolek a rodiče nepřečte, ani přímým dotazem na záznamy; to ověřuje test',
    'dítě přihlásí jen jeho rodič z dětského účtu a rozhodnout smí jen člen spolku',
  ],
  simulated: [
    'platba za kroužek je naoko: tlačítko jen zapíše, že rodič „zaplatil“, žádné peníze nejdou',
    'údaje o dětech nejsou šifrované: server je vidí (a smí je číst jen kvůli vynucení viditelnosti). Šifrování mezi zařízeními v demu není nikde, ani u zpráv',
  ],
});

export const clubsListXRay = defineXRay({
  id: 'clubs.list',
  title: 'Seznam spolků',
  owner: OWNER,
  summary: 'Spolky obou měst, moje na prvním místě, a kde je nábor.',
  records:
    'Čte instituce (city.beroun.org.institution) a stránky spolků (city.beroun.community.club).',
  signer: 'Nic se tu nepodepisuje. Instituci založila instance, stránku spolku napsal člen spolku.',
  storage: 'V ostrém provozu v úložištích spolků a města, v demu v databázi serveru dema.',
  audience: 'Všichni, kdo prošli přístupovým kódem dema. Seznam je veřejný.',
  real: ['seznam se skládá ze skutečných záznamů institucí a stránek spolků'],
  simulated: [
    'spolky v demu jsou smyšlené, i když mají podobné názvy jako skutečné',
    'obrázek spolku v obrázkovém vzhledu je jen barevná výplň s emoji podle názvu; vlastní fotku spolky v demu nemají',
  ],
});

export const clubPageXRay = defineXRay({
  id: 'clubs.page',
  title: 'Prostor spolku',
  owner: OWNER,
  summary:
    'Popis, nábor, členové, přihlášky, tréninky s docházkou, kroužky a tábory a příspěvky jednoho spolku.',
  records:
    'Vytváří žádost o členství a přihlášku dítěte (enrollment), členství (membership), docházku a omluvenku (attendance), tréninky a kroužky (event), příspěvky (post) a stránku spolku (club).',
  signer:
    'Klíč tvého zařízení. Za spolek podepisuje jeho člen; přihlášku, žádost i omluvenku podepisuje rodič nebo žadatel. Server ověří, že dítě přihlašuje jeho rodič a že rozhoduje člen spolku.',
  storage:
    'V ostrém provozu leží stránka a akce v úložišti spolku, přihlášky a docházka jen u spolku a u rodiče.',
  audience:
    'Stránka, tréninky a příspěvky jsou veřejné. Přihlášky a docházku vidí jen spolek a rodič. Ostatním je server nevydá.',
  real: [
    'přihláška dítěte, rozhodnutí spolku, docházka a omluvenka jsou skutečné záznamy s hlídanou viditelností',
    'příjem do spolku je skutečné členství podepsané správcem',
    'opakované tréninky jsou skutečné akce v kalendáři, každý termín zvlášť',
  ],
  simulated: [
    'obrázek nahoře v obrázkovém vzhledu je jen barevná výplň s emoji podle názvu spolku',
    'platba je naoko: tlačítko „Zaplatit (naoko)“ nic neplatí a spolek nic nedostane',
    'příspěvky spolku tu jsou jen jednoduchý seznam; plný feed se štítky moderátora je v Dění',
    'údaje o dětech nejsou šifrované, server je vidí',
  ],
});

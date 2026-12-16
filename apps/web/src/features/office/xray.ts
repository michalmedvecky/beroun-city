import { defineXRay } from '@beroun/ui';

const OWNER = '07-zpravy-a-urad';

const CASE_REAL = [
  'případ je skutečný záznam city.beroun.office.case, zprávy v něm jsou skutečné obálky zpráv; uvidí je jen občan a členové odboru, kteří v něm jsou právě teď (server to kontroluje při každém čtení)',
  'stav otevřeno a uzavřeno, předání kolegovi i převzetí jsou nové podepsané záznamy; platí ten poslední',
  'uzavřený případ zmizí za 30 dní po uzavření, zprávy v něm po 30 dnech od odeslání',
  'po odebrání ze členů odboru úředník nové zprávy neuvidí, nový člen uvidí rozdělané případy',
];

const CASE_SIMULATED = [
  'zprávy NEJSOU šifrované a server vidí, kdo komu píše. V ostrém provozu by klíče skupiny „odbor“ přegenerovalo odebrání člena a odebraný by nové zprávy nedešifroval; v demu jde jen o to, co server vydá',
  'protože zprávy nejsou šifrované, odebraný člen ve skutečnosti nepřichází o klíč, jen o oprávnění číst; staré zprávy také přestane vidět, nový člen je uvidí všechny',
  'úřední zařízení (přidělený telefon nebo token úředníka) v demu není: úředník se přihlašuje stejným způsobem jako občan, postavou z přepínače rolí',
  'žádné napojení na spisovou službu úřadu',
];

export const officeXRay = defineXRay({
  id: 'feature.office',
  title: 'Úřad',
  owner: OWNER,
  summary:
    'Lidský kontakt s úřadem: veřejný dotaz s veřejnou odpovědí (výchozí), soukromý případ s odborem, pracoviště úředníka a přehled rychlosti odpovědí.',
  records:
    'Veřejný dotaz je city.beroun.office.question a odpověď city.beroun.office.answer. Soukromý případ je city.beroun.office.case a zprávy v něm city.beroun.message.envelope. Termín a stav žádosti žádný záznam nevytváří.',
  signer:
    'Dotaz a případ podepisuje klíč zařízení občana. Odpověď a zprávy úředníka podepisuje klíč jeho zařízení a nesou číslo instituce, za kterou píše; občan vidí „jméno, odbor“.',
  storage:
    'V ostrém provozu by veřejné dotazy a odpovědi ležely v úložišti města jako veřejný archiv a případy šifrované jen pro členy odboru. V demu všechno v databázi serveru dema.',
  audience:
    'Dotaz a odpověď vidí každý. Případ vidí občan a členové odboru. Přehled rychlosti je veřejný.',
  real: [
    'veřejný dotaz, odpověď, seznam, hledání a stav jsou skutečné záznamy a skutečné čtení',
    'role v instituci a pracoviště úředníka: odpovídat za odbor smí jen jeho člen, server to kontroluje',
    ...CASE_REAL.slice(0, 2),
    'přehled rychlosti se počítá ze skutečných veřejných dotazů a odpovědí',
  ],
  simulated: [
    ...CASE_SIMULATED.slice(0, 1),
    'rezervace termínu a stav žádosti jsou jen předvedení v telefonu',
    ...CASE_SIMULATED.slice(2),
  ],
});

export const askXRay = defineXRay({
  id: 'office.ask',
  title: 'Zeptej se radnice',
  owner: OWNER,
  summary:
    'Veřejný dotaz na odbor. Vybereš téma, telefon napoví odbor (bez umělé inteligence), napíšeš dotaz. Odpověď úřadu je také veřejná.',
  records: 'Vznikne záznam city.beroun.office.question: odbor, nadpis, text a téma. Je veřejný.',
  signer: 'Klíč tvého zařízení. Server ověří podpis a že psát smí aspoň návštěvník (anonymní ne).',
  storage:
    'V ostrém provozu v úložišti města, jako veřejný archiv dotazů a odpovědí, rok. V demu v databázi serveru dema, za rok zmizí.',
  audience: 'Každý, kdo je v demu. Proto do dotazu nepiš nic osobního.',
  real: [
    'dotaz je skutečný veřejný záznam podepsaný tebou; odbor, který se ptá, musí skutečně existovat',
    'anonymní identita se zeptat nemůže, server to odmítne',
  ],
  simulated: [
    'tabulka témat, která napovídá odbor, je jednoduchá a občas se splete; není to žádná umělá inteligence',
    'odbory a úředníci v demu jsou smyšlení',
  ],
});

export const questionsXRay = defineXRay({
  id: 'office.questions',
  title: 'Dotazy a odpovědi úřadu',
  owner: OWNER,
  summary: 'Veřejný seznam dotazů se stavem a hledáním. Odpověď je dohledatelná.',
  records:
    'Čtou se záznamy city.beroun.office.question a city.beroun.office.answer. Stav (čeká, odpovězeno) se z nich skládá v telefonu.',
  signer: 'Čtení je veřejné, nic nepodepisuješ.',
  storage: 'V demu v databázi serveru dema; v ostrém provozu v úložišti města jako veřejný archiv.',
  audience: 'Každý.',
  real: ['seznam, hledání (bez ohledu na diakritiku) a stav jsou skutečná veřejná data z dema'],
  simulated: [
    'dotazy a odpovědi z přednastaveného světa jsou smyšlené; nové zakládají lidé v místnosti',
  ],
});

export const questionXRay = defineXRay({
  id: 'office.question',
  title: 'Dotaz a odpověď úřadu',
  owner: OWNER,
  summary:
    'Jeden veřejný dotaz s odpověďmi. Člen odboru tu odpovídá za úřad: odpověď nese číslo instituce a občan vidí „jméno, odbor“.',
  records:
    'Čte se city.beroun.office.question a k němu city.beroun.office.answer. Odpověď vytvoříš, když jsi členem odboru, který se ptal.',
  signer:
    'Odpověď podepisuje klíč tvého zařízení a nese actingFor, číslo odboru. Server ověří, že jsi jeho člen právě teď.',
  storage: 'V demu v databázi serveru dema; v ostrém provozu veřejný archiv města.',
  audience: 'Každý. Odpověď je veřejná.',
  real: [
    'odpovědět za odbor smí jen jeho člen; odebraný člen odpověď server odmítne',
    'odpověď je skutečný veřejný záznam, nejde ji potají změnit',
  ],
  simulated: ['úředník v demu je postava z přepínače rolí, ne skutečný člověk z radnice'],
});

export const casesXRay = defineXRay({
  id: 'office.cases',
  title: 'Moje případy',
  owner: OWNER,
  summary: 'Soukromé věci, které máš otevřené s odbory. Uzavřený případ zmizí za 30 dní.',
  records:
    'Čtou se záznamy city.beroun.office.case (otevřeno, uzavřeno, předáno) a zprávy city.beroun.message.envelope.',
  signer: 'Čtení podepisuje klíč tvého zařízení, aby server poznal, které případy ti vydat.',
  storage:
    'V ostrém provozu šifrované jen pro tebe a členy odboru. V demu čitelně v databázi serveru dema.',
  audience: 'Ty a členové odboru, kterému případ patří.',
  real: CASE_REAL,
  simulated: CASE_SIMULATED,
});

export const newCaseXRay = defineXRay({
  id: 'office.case.new',
  title: 'Nový případ',
  owner: OWNER,
  summary: 'Otevřeš soukromý případ s odborem. Odbor ti napoví telefon z tabulky témat.',
  records:
    'Vzniknou dva záznamy: city.beroun.office.case (odbor, téma, stav otevřeno) a první zpráva city.beroun.message.envelope.',
  signer: 'Klíč tvého zařízení. Případ je adresovaný instituci, ne konkrétnímu úředníkovi.',
  storage: 'V ostrém provozu šifrovaně pro členy odboru. V demu čitelně v databázi serveru dema.',
  audience: 'Ty a členové odboru, kteří v něm jsou právě teď.',
  real: CASE_REAL.slice(0, 2),
  simulated: CASE_SIMULATED,
});

export const caseXRay = defineXRay({
  id: 'office.case',
  title: 'Případ',
  owner: OWNER,
  summary:
    'Konverzace s odborem. Úředník odpovídá, převezme případ, předá ho kolegovi nebo ho uzavře. Občan vidí, kdo ho vyřizuje.',
  records:
    'Čtou a vznikají city.beroun.office.case (změna stavu, převzetí, předání) a city.beroun.message.envelope (zprávy; úředník píše za instituci).',
  signer:
    'Klíč zařízení toho, kdo píše. Zprávy úředníka nesou číslo odboru, proto je občan vidí jako „jméno, odbor“.',
  storage:
    'V ostrém provozu šifrovaně pro skupinu odboru; odebrání člena by skupině přegenerovalo klíče. V demu čitelně v databázi serveru dema.',
  audience: 'Občan, který případ otevřel, a členové odboru. Nikdo třetí.',
  real: CASE_REAL,
  simulated: CASE_SIMULATED,
});

export const workplaceXRay = defineXRay({
  id: 'office.workplace',
  title: 'Pracoviště úředníka',
  owner: OWNER,
  summary:
    'Fronta pro člena odboru: veřejné dotazy bez odpovědi a soukromé případy. Odpověď, převzetí, předání a uzavření.',
  records:
    'Čtou se city.beroun.office.question, city.beroun.office.answer a city.beroun.office.case. Členství je city.beroun.org.membership.',
  signer:
    'Čtení podepisuje klíč tvého zařízení. Server podle členství pozná, že smíš číst případy odboru.',
  storage:
    'V ostrém provozu by úředník pracoval na úředním zařízení, které mu přidělí úřad. V demu se přihlašuješ postavou z přepínače rolí.',
  audience: 'Jen členové odboru. Občan vidí jen svůj případ.',
  real: [
    'fronta se skládá ze skutečných záznamů a vidí ji jen člen odboru',
    'když tě správce odebere, nové případy a zprávy přestaneš vidět',
  ],
  simulated: [
    'úřední zařízení (token, přidělený telefon) v demu není',
    'napojení na spisovou službu úřadu v demu není',
    'jména úředníků jsou smyšlená',
  ],
});

export const teamXRay = defineXRay({
  id: 'office.team',
  title: 'Tým odboru a výměna úředníka',
  owner: OWNER,
  summary:
    'Správce odboru odebere člena a přidá nového. Odebraný nové zprávy odboru neuvidí, nový uvidí rozdělané případy.',
  records:
    'Změna členství je záznam city.beroun.org.membership (role člen, správce, jen čtení, nebo „removed“ pro odebrání). Platí poslední záznam.',
  signer:
    'Klíč zařízení správce, za instituci. Server ověří, že je správcem. Tlačítko „stát se správcem (naoko)“ podepisuje klíč instance.',
  storage:
    'V ostrém provozu leží členství veřejně v úložišti města. U šifrovaných zpráv by odebrání člena přegenerovalo klíče skupiny: odebraný by nové zprávy nepřečetl ani z odposlechu. A nový člen by dostal klíče od správce zařízení. V demu zprávy šifrované nejsou, takže jde jen o to, co server vydá.',
  audience: 'Členství je veřejné: každý vidí, kdo je v odboru.',
  real: [
    'odebrání a přidání člena je skutečný podepsaný záznam a server hned změní, co kdo smí číst',
    'jen správce smí členy měnit; ostatním to server odmítne',
  ],
  simulated: [
    'přegenerování klíčů skupiny se v demu nekoná, protože zprávy nejsou šifrované',
    'úřední zařízení: nový úředník nedostává přidělený telefon, jen se přepne postava',
    'tlačítko „stát se správcem (naoko)“ existuje jen v demu; v ostrém provozu správce jmenuje město',
  ],
});

export const speedXRay = defineXRay({
  id: 'office.speed',
  title: 'Rychlost odpovědí',
  owner: OWNER,
  summary: 'Veřejný přehled, jak dlouho trvá odbor odpovědět na veřejný dotaz.',
  records:
    'Počítá se server z city.beroun.office.question a city.beroun.office.answer. Nic nevzniká.',
  signer: 'Nic se nepodepisuje, čtení je veřejné.',
  storage: 'Počet a medián se spočítá při dotazu z veřejných záznamů.',
  audience: 'Každý. Počítají se jen veřejné dotazy, soukromé případy ne.',
  real: [
    'čísla jsou spočítaná ze skutečných veřejných záznamů, čas odpovědi je čas přijetí serverem',
  ],
  simulated: ['v demu je dotazů málo, takže čísla nic neříkají o skutečné radnici'],
});

export const appointmentXRay = defineXRay({
  id: 'office.appointment',
  title: 'Termín a stav žádosti',
  owner: OWNER,
  summary:
    'Předvedení rezervace termínu, stavu žádosti a připomínky typu „za měsíc ti končí občanka“.',
  records: 'Nevzniká žádný záznam. Rezervace se pamatuje jen v tomhle prohlížeči.',
  signer: 'Nic se nepodepisuje.',
  storage:
    'V ostrém provozu by termín ležel v rezervačním systému úřadu a stav žádosti by pocházel ze spisové služby. V demu jen v paměti prohlížeče.',
  audience: 'Jen ty, na tomhle zařízení.',
  real: ['obrazovka a její ovládání se opravdu chovají tak, jak je vidíš'],
  simulated: [
    'všechno: termín se nikam neodešle, úřad o něm neví, stav „zpracovává se“ si posouváš sám a připomínka nic nepošle',
  ],
});

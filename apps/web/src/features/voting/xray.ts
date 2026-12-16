import { defineXRay } from '@beroun/ui';

/*
 * X-ray descriptions of the voting feature (package 09). The honest core:
 * what the demo server can see about a vote, and what it would not see in
 * production. Never call the vote secret towards the server.
 */

const OWNER = '09-rozhodovani';

const SERVER_SEES_BALLOT =
  'server dema vydává lístky i přijímá hlasy, takže vidí adresu a čas obou požadavků a při troše snahy by je spároval; tajnost vůči serveru je naoko';

export const votingXRay = defineXRay({
  id: 'feature.voting',
  title: 'Rozhodování',
  owner: OWNER,
  summary:
    'Hlasování, otázka týdne, rozpočty, návrhy občanů a závazky radnice „co s tím uděláme“. Jeden ověřený člověk, jeden hlas, výsledek si přepočítá kdokoli.',
  records:
    'Čte vyhlášení hlasování (city.beroun.vote.poll), vydané lístky (…vote.ballotIssuance), hlasy (…vote.vote), návrhy občanů (…vote.proposal), podpisy (…vote.proposalSignature) a závazky (…vote.commitment). Počty, termíny a dluhy z nich počítá server (/api/voting) podle hodin serveru.',
  signer:
    'Vyhlášení a závazky podepisuje člen instituce klíčem svého zařízení (za instituci). Vydání lístku podepisuje agent vydavatel lístků klíčem serveru. Hlas podepisuje jednorázový klíč, který vznikl jen pro něj. Návrh a podpis návrhu podepisuje tvoje identita.',
  storage:
    'V ostrém provozu leží záznamy v úložištích platformy, hlasy navíc v nezávislých kopiích a lístky by razítkovali dva nezávislí vydavatelé. V demu je všechno v jedné databázi serveru dema, včetně klíčů vydavatele lístků.',
  audience:
    'Všechno kromě volby je veřejné: vyhlášení, to, kdo si vyzvedl lístek, seznam hlasů (až se smí zveřejnit), podpisy návrhů i závazky. Volba je veřejná jen jako hlas bez jména; jméno k ní v záznamu není.',
  real: [
    'jeden člověk, jeden hlas podle identity: druhý lístek server nevydá, ani z jiného zařízení téže identity',
    'práh pro výsledky (v nastavení serveru, na obrazovce hlasování se ukazuje hodnota, která platí): pod ním odpovědi serveru nemají žádné rozdělení hlasů a hlasy nejde přečíst ani jinou cestou',
    'práh podpisů návrhů, lhůta na odpověď radnice, uzávěrky a dluhy se počítají na serveru z podepsaných záznamů a hodin serveru',
    'seznam hlasů je veřejný a ke stažení; v prohlížeči si ho přepočítáš a zkontroluješ podpis na každém lístku',
  ],
  simulated: [
    SERVER_SEES_BALLOT,
    'druhý nezávislý vydavatel lístků a anonymní odeslání přes prostředníka v demu nejsou, jen je popisuje rentgen hlasování',
    'ověření věku a stupně vychází z ověření naoko (banka, stát, úřad), takže věk je tak důvěryhodný jako ono ověření',
    'lístek žije jen v tomhle prohlížeči; když ho smažeš dřív, než hlasuješ, nový ti server nevydá',
  ],
});

export const pollXRay = defineXRay({
  id: 'voting.poll',
  title: 'Hlasování',
  owner: OWNER,
  summary:
    'Jedno hlasování: vyzvedneš si lístek, odešleš hlas, dostaneš potvrzenku. V rozhraní stačí zvolit a klepnout na Hlasovat, kroky se dělají za sebou.',
  records:
    '1. Vyzvednutí lístku vytvoří veřejný záznam city.beroun.vote.ballotIssuance (hlasování a identita, která si lístek vzala). 2. Odeslání hlasu vytvoří záznam city.beroun.vote.vote (hlasování, volby, lístek s razítkem vydavatele). 3. Potvrzenka je otisk toho hlasu; podle ní svůj hlas najdeš v seznamu. Čte se vyhlášení hlasování city.beroun.vote.poll.',
  signer:
    'Vydání lístku podepsal agent vydavatel lístků (klíč serveru). Hlas podepsal jednorázový klíč vytvořený v tomhle zařízení jen pro tenhle hlas a pak zahozený; v záznamu není tvoje identita ani klíč zařízení. Razítko na lístku je zaslepený podpis RSA (RFC 9474) klíčem vydavatele pro tohle hlasování.',
  storage:
    'V ostrém provozu: lístky razítkují dva nezávislí vydavatelé, hlas jde na server anonymně přes prostředníka, který skryje adresu, po náhodné době. Veřejný seznam hlasů by byl zrcadlený na více místech. V demu: jeden vydavatel, jeden server, žádný prostředník.',
  audience:
    'Účast (kdo si lístek vyzvedl) je veřejná. Volba je veřejná jako hlas bez jména. Výsledek a seznam hlasů se zveřejní až od prahu hlasů (jaký platí, píše obrazovka) a u rozpočtu a ostatních hlasování po uzávěrce. U otázky týdne hned po dosažení prahu.',
  real: [
    'jeden hlas na identitu: server vydá lístek jen oprávněnému (stupeň od „bydlí v obci“, obec, věk z neveřejného potvrzení) a jen jednou',
    'lístek má skutečný zaslepený podpis RSA: vydavatel podepsal zakrytou zprávu, takže z obsahu lístku nepozná, komu ho dal',
    'hlas je podepsaný jednorázovým klíčem, bez identity v záznamu; lístek jde použít jen jednou a podvržený lístek server odmítne',
    'pod prahem server nevydá rozdělení hlasů ani hlasy samotné, nikde (ani přes obecné čtení záznamů a živé změny)',
    'tlačítko „přepočítat u mě“ stáhne seznam, ověří podpis každého lístku a spočítá výsledek bez serveru; porovná ho s výsledkem serveru',
  ],
  simulated: [
    SERVER_SEES_BALLOT,
    'v demu chybí náhodná prodleva i prostředník, který skrývá adresu; jeden vydavatel místo dvou nezávislých',
    'klíč vydavatele i databáze patří provozovateli dema, ten by mohl vydat lístky navíc; jde to poznat jen tak, že hlasů je víc než vydaných lístků (obrazovka to hlídá)',
    'věk a stupeň plynou z ověření naoko',
    'hlasování z domova se dá ukázat nebo prodat; není to pro volby ani referendum a žádná technika to nevyřeší',
    'hlasy v hlasováních z ukázkových dat nesou zástupný lístek („demo-lístek-…“), který žádný klíč nepodepsal; přepočet je započítá, ale označí',
  ],
});

export const proposalsXRay = defineXRay({
  id: 'voting.proposals',
  title: 'Návrhy občanů',
  owner: OWNER,
  summary:
    'Ověřený člověk podá návrh, ostatní ho veřejně podpoří podpisem. Po dosažení prahu podpisů běží radnici lhůta na veřejnou odpověď.',
  records:
    'Podání vytvoří city.beroun.vote.proposal. Podpora vytvoří city.beroun.vote.proposalSignature s otiskem návrhu. Čte se i závazek city.beroun.vote.commitment, kterým radnice odpoví.',
  signer:
    'Návrh i podpis podepisuje tvoje identita klíčem zařízení. Podpis návrhu je veřejný a se jménem identity, na rozdíl od hlasu.',
  storage:
    'V ostrém provozu v úložištích platformy, veřejně čitelné. V demu v databázi serveru dema.',
  audience: 'Každý v demu: návrhy i podpisy včetně toho, kdo podepsal, jsou veřejné.',
  real: [
    'podání a podpis jsou podepsané záznamy, server ověří podpis i stupeň (od návštěvníka)',
    'jeden člověk podepíše návrh jednou a vlastní návrh nepodepisuje',
    'práh podpisů je v nastavení serveru a obrazovka ukazuje hodnotu, která platí; lhůta na odpověď běží od okamžiku, kdy podpis práh překročil',
    'chybějící odpověď po lhůtě je veřejný dluh instituce',
  ],
  simulated: [
    'počet podpisů je počet identit v demu; jedna osoba si v demu může založit identit víc, ověření stupně je naoko',
    'který úřad návrh dluží odpovědět, určuje demo zjednodušeně: úřad obce (instituce druhu úřad), když existuje',
    'schvalování návrhů radnicí před zveřejněním není, návrh je vidět hned',
  ],
});

export const debtsXRay = defineXRay({
  id: 'voting.debts',
  title: 'Co s tím uděláme',
  owner: OWNER,
  summary:
    'Přehled institucí: co dluží odpověď po hlasování nebo návrhu, a co už slíbily. Dluh svítí veřejně, dokud instituce nepřipojí závazek.',
  records:
    'Čte city.beroun.vote.poll (termín „do kdy odpovíme“), city.beroun.vote.proposal (lhůta od dosažení prahu) a city.beroun.vote.commitment (odpověď instituce). Dluh se nikde neukládá, server ho vždy spočítá z těchto záznamů a hodin.',
  signer:
    'Závazek podepsal člen instituce za instituci klíčem svého zařízení. Dluh nikdo nepodepisuje, vychází z toho, že závazek chybí.',
  storage:
    'V ostrém provozu v úložištích platformy, veřejně čitelné. V demu v databázi serveru dema.',
  audience: 'Každý. Závazky i dluhy jsou veřejné.',
  real: [
    'termíny, dluhy a splněné závazky se počítají ze skutečných podepsaných záznamů a hodin serveru',
    'závazek smí zapsat jen člen instituce, která hlasování vyhlásila (u návrhu instituce z téže obce)',
    'po zapsání závazku dluh zmizí hned',
  ],
  simulated: [
    'stav „splněno“ si instituce píše sama; nikdo nezávislý ho nepotvrzuje',
    'demo se dá předvést zrychleně: při vypsání hlasování jde nastavit termín odpovědi třeba na pár vteřin po uzávěrce',
  ],
});

export const workplaceXRay = defineXRay({
  id: 'voting.workplace',
  title: 'Pracoviště: hlasování',
  owner: OWNER,
  summary:
    'Pro člena instituce: vypsat hlasování, zapsat závazek „co s tím uděláme“ a odpovědět na návrh občanů.',
  records:
    'Vypsání vytvoří city.beroun.vote.poll, odpověď city.beroun.vote.commitment. Obojí s „psáno za instituci“.',
  signer:
    'Člen instituce klíčem svého zařízení; záznam nese i instituci, za kterou píše. Server ověří, že člen v instituci opravdu je.',
  storage:
    'V ostrém provozu v úložištích platformy, veřejně čitelné. V demu v databázi serveru dema.',
  audience: 'Každý: vyhlášení hlasování i závazky jsou veřejné.',
  real: [
    'vypsat hlasování a zapsat závazek smí jen člen instituce, server to hlídá podle členství',
    'server odmítne hlasování bez termínu odpovědi, s nižším stupněm než „bydlí v obci“ a druhou otázku týdne ve stejné době',
  ],
  simulated: [
    'je to jen jednoduchá obrazovka dema, ne skutečné pracoviště úředníka (to je v Úřadu, kde hlasování zatím není)',
    'regionální hlasování by vyhlašovali členové obcí společně, v demu ho vyhlásí jedna instituce s oprávněním pro víc obcí',
    'zkrácené lhůty „na ukázku“ (pár vteřin) jsou jen pro předvedení',
  ],
});

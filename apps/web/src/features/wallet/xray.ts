import { defineXRay } from '@beroun/ui';

export const walletXRay = defineXRay({
  id: 'feature.wallet',
  title: 'Peněženka',
  owner: '08-kazdy-den',
  summary:
    'Parkování ve městě s běžícím lístkem a prodloužením, místní poplatky a průkazky s kódem k ukázání. Platí se naoko.',
  records:
    'Koupě lístku vytvoří záznam city.beroun.wallet.parkingTicket (zóna, SPZ, od kdy do kdy, cena), prodloužení nový lístek s odkazem na předchozí. Zaplacený poplatek je city.beroun.wallet.feePayment, přidaná průkazka city.beroun.wallet.card. Všechny tři jsou neveřejné. Obrazovka je čte zpátky jen pro tebe.',
  signer:
    'Klíč tohoto zařízení za identitu, která je zrovna zvolená v přepínači rolí. Server podpis ověří a hlídá stupeň: parkování od návštěvníka, poplatky a průkazky od stupně „bydlí v Berouně“. Kód průkazky podepisuje stejný klíč a platí minutu.',
  storage:
    'V ostrém provozu v úložišti města jako neveřejné záznamy, které uvidíš ty a pověřený systém parkování nebo knihovna. V demu v databázi serveru dema, čte je jen jejich autor. Lístek skončí tím, že mu uplyne čas, záznam sám zmizí z databáze 30 dní po konci.',
  audience:
    'Jen ty. Záznamy peněženky jsou neveřejné (viditelnost private) a server je vydá jen jejich autorovi.',
  real: [
    'lístky, platby poplatků a průkazky jsou podepsané záznamy, které server ověřil a uložil',
    'lístek po vypršení sám skončí: odpočet doběhne na nulu a lístek přejde mezi skončené',
    'prodloužení je nový podepsaný lístek, který odkazuje na předchozí',
    'server odmítne lístek, který končí před začátkem nebo trvá víc než den, a poplatky pod stupněm „bydlí v Berouně“',
    'kód průkazky je podepsaný klíčem zařízení a po minutě se obnoví',
  ],
  simulated: [
    'platby: nic se nestrhává, zůstatek je jen součet vymyšleného počátečního kreditu a tvých záznamů',
    'parkovací zóny, ceny a čtyři zvolené délky jsou vymyšlené, nic nejde do parkovacího systému města a nikdo SPZ nekontroluje',
    'poplatky za psa a odpad jsou ukázkové a termíny splatnosti vymyšlené (konec měsíce); neodpovídají žádnému registru',
    'průkazku nevydala knihovna ani muzeum, přidáš si ji sám; u dveří kód nikdo nečte',
    'zrychlení času 60× mění jen odpočet v téhle obrazovce, záznamy nesou skutečný čas',
  ],
});

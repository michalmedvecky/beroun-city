import { defineXRay } from '@beroun/ui';

export const feedXRay = defineXRay({
  id: 'feature.feed',
  title: 'Dění',
  owner: '05-deni',
  summary:
    'Místo, kam nakoukneš, zjistíš, co se ve městě děje, a jdeš dál. Příspěvky a příběhy lidí, radnice, spolků a podniků, podle toho, od koho je chceš. Feed má konec.',
  records:
    'Čte příspěvky (city.beroun.feed.post), příběhy (…feed.story), reakce (…feed.reaction), recept (…feed.recipe), štítky moderátora (…moderation.label), odvolání (…moderation.appeal) a stažení (…moderation.takedown). Vytváří příspěvek nebo příběh, reakci, recept při přepnutí zdroje, odvolání, smazání autorem (…record.retraction) a „poslat kámošům“ jako soukromou zprávu (…message.envelope). Převzatý příspěvek z jiné sítě je obyčejný příspěvek se značkou #brana a uvedeným původem.',
  signer:
    'Klíč tohoto zařízení za identitu, která je zrovna zvolená (tvoje, nebo postava z přepínače). Příspěvek za instituci podepíše člen instituce. Štítky podepisuje agent moderátor, stažení město. Server každý podpis ověří.',
  storage:
    'V ostrém provozu ve schránkách autorů a institucí a v zrcadlech instance, feed by se skládal v aplikaci čtenáře. V demu v jedné databázi SQLite na serveru, fotky a videa v úložišti souborů. Příspěvek zmizí podle expirace, kterou nastavil autor (příspěvek výchozí 90 dní, příběh 24 hodin, akce den po konání); smazat ho autor může hned.',
  audience:
    'Příspěvky, příběhy, reakce, recepty i štítky jsou veřejné záznamy: čte je každý v demu v téže instanci. „Jen pro kámoše“ je u dospělých jen filtr, ne soukromí, protože záznam je dál veřejný. Soukromé je jen „poslat kámošům“, a to jen jako neveřejná zpráva.',
  real: [
    'příspěvky, příběhy a reakce jsou podepsané záznamy, které server ověřuje',
    'recept (zdroje a řazení) je veřejný podepsaný záznam a feed se podle něj skládá v tvém telefonu, vypnutí zdroje změní feed a příběhy hned',
    'u dítěte recept nastavuje a zamyká rodič a server odmítne, aby ho dítě přepsalo',
    '„Proč to vidím“ je spočítané z toho, co o příspěvku a o tobě opravdu víme (kámoš, kámoš kámoše, instituce, turista)',
    'expirace a smazání autorem (příspěvek zmizí u všech, příběh po 24 hodinách)',
    'štítek moderátora je skutečný záznam a příspěvek se podle něj schová za upozornění s důvodem, u dítěte podle nastavení rodiče úplně; příspěvek se přitom nesmaže',
    'odvolání autora je podepsaný záznam, stažený příspěvek ukazuje jen veřejný důvod',
    'nový příspěvek se na druhém telefonu objeví do pár vteřin přes živé změny',
  ],
  simulated: [
    'bez klíče OpenAI moderátor vydává štítek podle krátkého seznamu slov, ne podle smyslu textu; s klíčem rozhoduje AI (rentgen Moderace)',
    'o odvolání rozhoduje člověk z úřadu nebo odboru na obrazovce Moderace; samostatná role moderátora v demu není',
    'propojení účtu z Instagramu je naoko: nikam se nepřihlašuješ a nic se neověřuje; tlačítko jen vytvoří příspěvek se značkou #brana, který bys v ostrém provozu dostal(a) od konektoru',
    'příspěvky dětí by v ostrém provozu byly šifrované, v demu nejsou; šifrování se tu jen říká, neděje se',
    '„Jen pro kámoše“ není soukromí: záznam je veřejný a server i správce dema ho vidí',
    '„Poslat kámošům“ pošle soukromou zprávu, která v demu NENÍ šifrovaná (rentgen Zprávy)',
    'fotky se zmenšují v telefonu, video se jen nahraje bez zpracování',
    'fotky u smyšlených příspěvků a příběhů jsou ilustrační pohledy na Beroun a okolí z Wikimedia Commons (autor a licence u fotky), s textem věcně nesouvisí',
    'turista je ten, kdo má v instanci jen stupeň anonymní nebo návštěvník; skutečné rozlišení turistů by bylo jemnější',
  ],
});

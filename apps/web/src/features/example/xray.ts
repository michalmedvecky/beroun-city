import { defineXRay } from '@beroun/ui';

export const exampleXRay = defineXRay({
  id: 'feature.example',
  title: 'Ukázka',
  owner: '02-zaznamy-a-server',
  summary:
    'Ukázková funkce. Předvádí sdílené komponenty v obou vzhledech a celou cestu záznamu: podpis v telefonu, ověření na serveru a živé změny u ostatních.',
  records:
    'Tlačítko „Vytvořit ukázkový záznam“ vytvoří skutečný záznam typu city.beroun.demo.note (ukázkový záznam) podle schématu z packages/records. Seznam „Živě z dema“ čte stejné záznamy ze serveru a nové dostává hned přes Server-Sent Events.',
  signer:
    'Klíč tohoto zařízení (Ed25519 ve WebCrypto, nejde z prohlížeče vytáhnout). Při prvním otevření vznikne klíč a k němu anonymní identita; v přepínači rolí můžeš podepisovat za postavu. Server podpis ověří a záznam se změněným obsahem odmítne.',
  storage:
    'V ostrém provozu ve schránce v úložištích platformy, jeho otisk v podepsaném seznamu instance. V demu v databázi SQLite na serveru dema a otisk v minutovém seznamu. Za den záznam zmizí ze čtení, po další lhůtě se smaže a zůstane jen otisk.',
  audience: 'Všichni, kdo jsou v demu ve stejné instanci. Záznam je veřejný.',
  real: [
    'podpis klíčem zařízení v prohlížeči a ověření podpisu na serveru',
    'kontrola schématu stejnou definicí v prohlížeči i na serveru',
    'živé změny: druhý telefon záznam uvidí do pár vteřin',
    'minutový podepsaný seznam otisků a expirace se smazáním',
    'registr funkcí a oba vzhledy na všech základních komponentách',
  ],
  simulated: [
    'podepisuje identita, která je zrovna zvolená v přepínači rolí (tvoje, nebo postava); stupeň si postavy berou bez ověření a ověření tvé vlastní identity je naoko',
    'klíč instance, který podepisuje seznam, je jeden klíč v proměnné prostředí, ne klíč rozdělený mezi držitele',
    'záznam leží v jedné databázi, ne ve dvou ze tří úložišť; seznam nikdo nezávislý nespolupodepisuje (svědci naoko)',
    'identifikátor identity did:demo:… není zapsaný v žádném skutečném adresáři',
  ],
});

import { defineXRay } from '@beroun/ui';

export const moderatorXRay = defineXRay({
  id: 'feature.moderator',
  title: 'Moderace',
  owner: '12-medved',
  summary:
    'Veřejná pravidla moderace, fronta AI moderátora a odvolání, o kterých rozhoduje člověk s rolí moderátora.',
  records:
    'Čte štítky (city.beroun.moderation.label), odvolání (…moderation.appeal) a příspěvky, ke kterým patří. Rozhodnutí o odvolání je nový štítek: stejná hodnota štítek potvrdí, štítek „v pořádku“ s polem negates ho zruší. Původní štítek ani příspěvek se nemění.',
  signer:
    'Štítky AI moderátora podepisuje na serveru klíč agenta moderátor. Rozhodnutí o odvolání podepisuje klíč zařízení člověka za úřad nebo odbor (actingFor); jiný člověk štítek vydat nesmí, server ho odmítne.',
  storage:
    'V ostrém provozu veřejné záznamy ve schránkách platformy a v podepsaném seznamu města. V demu v databázi serveru dema. Fronta moderátora je tabulka na serveru: když API nejde, příspěvky čekají a mezitím jsou vidět.',
  audience: 'Všichni. Štítky, důvody, pravidla i verze modelu jsou veřejné.',
  real: [
    'štítky AI moderátora jako podepsané záznamy agenta s vlastním klíčem; obsah se nemění ani nemaže',
    's klíčem OpenAI: moderační rozhraní OpenAI a pravidla platformy přes model; při výpadku fronta a opakování',
    'odvolání a rozhodnutí člověka z úřadu jako další podepsaný záznam',
    'šifrované a neveřejné příspěvky moderátor nečte vůbec',
  ],
  simulated: [
    'bez klíče OpenAI rozhoduje zástupka podle krátkého seznamu slov (model „seznam-slov-zastupka“), ne AI; nerozumí smyslu',
    'roli moderátora má v demu každý člen úřadu nebo odboru, samostatná role moderátora zatím není',
    'příspěvky dětí v demu šifrované nejsou, takže je moderátor čte; až šifrované budou, číst je nebude',
    'fotky a videa moderátor neposuzuje, jen text',
  ],
});

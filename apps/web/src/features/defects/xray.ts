import { defineXRay } from '@beroun/ui';

export const defectsXRay = defineXRay({
  id: 'feature.defects',
  title: 'Závady',
  owner: '08-kazdy-den',
  summary:
    'Nahlášení závady fotkou, místem na mapě a druhem. Veřejná mapa se stavem nahlášeno, převzato, vyřešeno. Člen instituce závadu převezme a veřejně odpoví.',
  records:
    'Nahlášení vytvoří záznam city.beroun.city.defect (druh, popis, přesné místo závady, fotka). „Taky mi to vadí“ je city.beroun.feed.reaction s hodnotou metoo. Převzetí a vyřešení je city.beroun.city.defectStatus s veřejnou odpovědí. Mapa a seznam čtou všechny tři typy a mění se živě.',
  signer:
    'Závadu a „taky mi to vadí“ podepisuje klíč tohoto zařízení za zvolenou identitu (od stupně návštěvník). Stav závady podepisuje člen instituce klíčem svého zařízení za instituci (actingFor); server ověří, že v ní opravdu je.',
  storage:
    'V ostrém provozu veřejné záznamy instance města, archivované bez mazání. Fotka v úložišti souborů. V demu v databázi serveru dema a v jeho úložišti souborů, na displeji a v jiných telefonech se ukážou do pár vteřin přes živé změny.',
  audience:
    'Všichni, kdo jsou v demu v téže instanci. Závada je veřejná a nese přesné místo závady. Poloha člověka v ní není.',
  real: [
    'závada, reakce i stav jsou podepsané záznamy, které server ověřil, a druhý telefon je vidí do pár vteřin',
    'server odmítne závadu mimo Beroun a okolí a stav od někoho, kdo není členem instituce',
    'fotku telefon zmenší a překreslí (zmizí z ní údaje z fotoaparátu, třeba poloha) a nahraje do úložiště',
    'poloha telefonu se nikam neposílá, ukládá se jen místo, které sis vybral na mapě',
    'mapa je MapLibre GL; podklad z OpenStreetMap se načte, když server zná adresu dlaždic, jinak jsou piny na prázdném pozadí',
  ],
  simulated: [
    'smyšlení obyvatelé z ukázkových dat nahlásili vymyšlené závady a vymyšlený stav a odpovědi u nich je jen ukázka',
    'člen instituce je postava z přepínače rolí; skutečné úředníky a jejich systém demo nezná',
    'seznam „Pracoviště“ je jednoduchý seznam nevyřešených závad, ne fronta úředníka z balíku zprávy a úřad',
    'nic z toho nejde do skutečné evidence závad města ani technických služeb',
  ],
});

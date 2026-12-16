import { defineXRay } from '@beroun/ui';

export const exampleXRay = defineXRay({
  id: 'feature.example',
  title: 'Ukázka',
  owner: '01-zaklad',
  summary:
    'Ukázková funkce základu. Předvádí sdílené komponenty v obou vzhledech a to, jak funkce předá rentgenu poslední záznam.',
  records:
    'Tlačítko „Vytvořit ukázkový záznam“ sestaví objekt ve tvaru podobném záznamu. Není to skutečný záznam podle schématu, ta přinese balík 02.',
  signer: 'Nikdo. Ukázkový objekt se nepodepisuje, podpis klíčem zařízení přinese balík 02.',
  storage:
    'Nikam se neukládá, žije jen v paměti této stránky. Skutečné záznamy by ležely v úložišti instance.',
  audience: 'Jen ty, na této obrazovce.',
  real: [
    'registr funkcí: tahle funkce je v navigaci díky jednomu záznamu v registru',
    'předání posledního objektu rentgenu a jeho zobrazení čitelně i jako surová data',
    'oba vzhledy na všech základních komponentách',
  ],
  simulated: [
    'ukázkový objekt není podepsaný ani odeslaný na server',
    'autor a instance v objektu jsou jen popisky z přepínačů',
  ],
});

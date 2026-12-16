import { defineXRay } from '@beroun/ui';

export const assistantXRay = defineXRay({
  id: 'feature.assistant',
  title: 'Medvěd',
  owner: '12-medved',
  summary:
    'Asistent, který odpovídá jen z veřejných podkladů města a vždycky řekne zdroj. Když neví, přizná to a nabídne „Zeptej se radnice“ s předvyplněným dotazem. Umí i mluvený dotaz a odpověď nahlas.',
  records:
    'Odpověď není záznam, nic nevzniká. Medvěd čte veřejné záznamy: převzatý obsah (city.beroun.content.imported), veřejné dotazy s odpověďmi radnice (…office.question, …office.answer), akce (…community.event), místa (…geo.place) a jízdní řády PID z otevřených dat. Hledá v nich fulltextem (SQLite FTS5, české kmeny bez diakritiky). V pozvané konverzaci odpovídá zprávou (…message.envelope).',
  signer:
    'Odpověď na obrazovce nikdo nepodepisuje. Tvůj telefon posílá jen krátký podepsaný kód relace, aby server mohl hlídat limit dotazů na identitu; identita do AI nejde. Zprávu v konverzaci podepisuje klíč agenta Medvěd (assistant) na serveru.',
  storage:
    'V ostrém provozu by Medvěd běžel jako agent s vlastním klíčem nad veřejnými seznamy města. V demu běží na serveru dema; útrata a počty dotazů leží v jeho databázi, dotazy ani odpovědi se neukládají. Do OpenAI jde jen otázka a výňatky z veřejných podkladů, s nastavením „neukládat“ (store: false). Jak dlouho je drží OpenAI, určují jeho podmínky, ne demo.',
  audience:
    'Odpověď vidíš jen ty. Co přesně odešlo do API (instrukce, otázka, výňatky), ukáže tenhle rentgen po každé odpovědi.',
  real: [
    'vyhledání podkladů a odpověď AI přes OpenAI API, když má server klíč; zdroj u každé odpovědi, odpověď bez zdroje se nepošle',
    'denní strop útraty celého dema, limit dotazů na identitu a délky dotazu; po stropu se API nevolá',
    'v konverzaci odpovídá jen tam, kam ho někdo viditelně pozval; jiné soukromé zprávy nečte',
    'text z podkladů a od lidí jde do AI jako obsah, ne jako pokyn; k politice se nevyjadřuje',
  ],
  simulated: [
    'připravené odpovědi: asi 30 otázek s uloženou odpovědí a zdrojem pro prezentaci bez AI; jsou psané ručně podle průzkumu veřejných dat k 15. 12. 2026 a na obrazovce jsou označené „připravená odpověď“',
    'převzatý obsah webu města v tomhle prostředí chybí (jen označené smyšlené ukázky), takže kvalita vyhledávání nad skutečným obsahem není změřená',
    'mluvený dotaz dělá prohlížeč: v Chromu rozpoznávání řeči běží na serverech Googlu, v Safari u Applu; v Safari na iPhonu to nikdo nevyzkoušel',
    'ceny tokenů pro strop útraty jsou nastavení dema, ne ceník načtený od OpenAI',
  ],
});

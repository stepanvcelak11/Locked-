/** Tip of the day on the desk calendar. Short, practical, one idea each. */
export const TIPS: { title: string; body: string }[] = [
  { title: 'Méně síly', body: 'Na napínák tlač jen vahou prstu. Většina zaseknutí je z přílišného napětí, ne z malého.' },
  { title: 'Poslouchej cvaknutí', body: 'Nastavené stavítko často slyšíš dřív, než ho ucítíš. Zkus pokus v tichu.' },
  { title: 'Začni vzadu', body: 'Projdi stavítka od zadního k přednímu a jen je ťukni. To tuhé je tvoje binding pin.' },
  { title: 'Pootočení = spool', body: 'Když se bubínek nečekaně pootočí víc, je to false set. Pusť trochu napětí a zvedej dál.' },
  { title: 'Protitlak je dobrá zpráva', body: 'Když napínák při zvedání tlačí zpátky, máš pod planžetou spool. Povol, ať se bubínek vrátí.' },
  { title: 'Ruka na stole', body: 'Opři zápěstí nebo malíček o zámek. Pevný bod dává planžetě o polovinu jemnější pohyb.' },
  { title: 'TOK vs. BOK', body: 'Napínák nahoře (TOK) uvolní celý otvor pro planžetu. U úzkých profilů to dělá rozdíl.' },
  { title: 'Krátké bloky', body: 'Deset minut denně je víc než hodina jednou týdně. Prsty si pamatují pocit jen pár dní.' },
  { title: 'Dýchej', body: 'Když se třese ruka, vydechni a zkus to pomaleji. Rychlost přijde sama.' },
  { title: 'Hrábě na rozehřátí', body: 'Pár tahů hráběmi často nastaví snadná stavítka. Zbytek dočisti hákem.' },
  { title: 'Zapiš si pořadí', body: 'Binding order se u jednoho zámku nemění. Ulož si ho ve Výbavě a příště víš, kam jít.' },
  { title: 'Ztráta = informace', body: 'Když všechno spadne, víš, že napětí bylo málo. Zkus to znovu o chlup silněji.' },
  { title: 'Přemačknuté stavítko', body: 'Tvrdé stavítko, které nejde nahoru ani nepruží, je nejspíš přemačknuté. Povol, až cvakne dolů.' },
  { title: 'Čistý nástroj', body: 'Otři planžetu od mastnoty a prachu. Hladký nástroj klouže a cítíš přes něj víc.' },
  { title: 'Mazivo opatrně', body: 'Na zámky grafit nebo suchý PTFE, ne olej. Olej chytá prach a stavítka pak lepí.' },
  { title: 'Pozor na nástroj', body: 'Netlač planžetu proti stěně bubínku. Ohnutá špička už nikdy nesedí jako dřív.' },
  { title: 'Jeden zámek do hloubky', body: 'Otevři stejný zámek desetkrát za sebou. Naučíš se víc než na deseti různých.' },
  { title: 'Přeskládej si zámek', body: 'Když už zámek otevřeš poslepu, změň mu stavítka. Nový zámek za nula korun.' },
  { title: 'Pravidlo č. 1', body: 'Otevírej jen zámky, které jsou tvoje, nebo máš svolení majitele. A nikdy ne zámek v provozu.' },
  { title: 'Serrated cvaká víc', body: 'Vroubkované stavítko cvakne několikrát. Zvedej po malých krocích a hlídej napínák.' },
  { title: 'Hledej mezery', body: 'U průhledného zámku sleduj mezery mezi spodním a horním stavítkem, ne jejich špičky.' },
  { title: 'Prohoď ruce', body: 'Zkus občas držet napínák druhou rukou. Ukáže ti, co dělá ruka bez přemýšlení.' },
  { title: 'Poslepu', body: 'Zavři oči a otevři zámek, který znáš. Hmat se zostří rychleji než s očima.' },
  { title: 'Měř se', body: 'Stopky nejsou o závodu. Ukážou, jestli dnešní styl funguje lépe než včerejší.' },
  { title: 'Plný napínák', body: 'Napínák musí sedět pevně. Když klouže, zkus silnější nebo jinou polohu.' },
  { title: 'Zámek do svěráku', body: 'Zámek ve svěráku uvolní ruku. Pro dlouhé učení je to pohodlnější i přesnější.' },
  { title: 'Zahraj si', body: 'Simulátor naučí pořadí kroků bez rizika ohnutí planžety. Ideální na cesty.' },
  { title: 'Pauza pomáhá', body: 'Když něco nejde dvacet minut, odlož to. Druhý den to často cvakne napoprvé.' },
  { title: 'Štítkuj pokusy', body: 'Po pokusu klepni, co se dělo. Statistiky ti pak ukážou, na čem se zasekáváš.' },
  { title: 'Hloubka háku', body: 'Na krátké stavítko za dlouhým potřebuješ hlubší hák nebo jiný úhel. Zkus Deep Hook.' },
];

/** today's tip, stable for the whole day */
export function tipIndexForToday(d = new Date()): number {
  const start = new Date(d.getFullYear(), 0, 0).getTime();
  const day = Math.floor((d.getTime() - start) / 86_400_000);
  return day % TIPS.length;
}

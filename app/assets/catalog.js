// core/catalog — catalogue de consoles et de jeux (données). Pour ajouter un jeu : une ligne dans `games`.
// Champs d'un jeu :
//   name  nom affiché          year  année de sortie
//   q     nom + console, sert à reconnaître les annonces (tous les mots du nom doivent y être). Mettre le numéro
//         d'épisode s'il y en a un (« GTA 5 PS4 ») : un numéro absent de q écarte les suites (« Kingdom Hearts II »).
//   s     texte de recherche envoyé aux sites (par défaut : q)
//   need  l'annonce doit contenir ceci (optionnel)   not  l'annonce est écartée si elle contient ceci (optionnel)
// Les motifs need / not s'appliquent au titre en minuscules, sans accents ni ponctuation.
(function (root) {
  const consoles = [
    { id: 'ps4', short: 'PS4', name: 'PlayStation 4', games: [
      { name: 'God of War', year: 2018, q: 'God of War PS4', not: /\b(ragnarok|iii|3|remastered|ascension|collection)\b/ },
      { name: 'The Last of Us Part II', year: 2020, q: 'Last of Us 2 PS4', s: 'the last of us part 2 ps4', need: /\b(part|partie) (ii|2)\b|\bus (ii|2)\b/, not: /\bremastered\b/ },
      { name: 'Red Dead Redemption 2', year: 2018, q: 'Red Dead Redemption 2 PS4' },
      { name: "Marvel's Spider-Man", year: 2018, q: 'Spider Man PS4', s: 'spider-man ps4', not: /\b(miles|morales|2|ii)\b/ },
      { name: 'Bloodborne', year: 2015, q: 'Bloodborne PS4' },
      { name: 'Uncharted 4 : A Thief\'s End', year: 2016, q: 'Uncharted 4 PS4' },
      { name: 'Horizon Zero Dawn', year: 2017, q: 'Horizon Zero Dawn PS4' },
      { name: 'Ghost of Tsushima', year: 2020, q: 'Ghost of Tsushima PS4' },
      { name: 'GTA V', year: 2014, q: 'GTA 5 PS4', s: 'gta 5 ps4', need: /\b(gta|grand theft auto) ?(v|5)\b/, not: /\b(iv|4|san andreas|vice city|trilogy|trilogie)\b/ },
      { name: 'The Witcher 3 : Wild Hunt', year: 2015, q: 'Witcher 3 PS4' },
      { name: 'Days Gone', year: 2019, q: 'Days Gone PS4' },
      { name: "Marvel's Spider-Man : Miles Morales", year: 2020, q: 'Miles Morales PS4' },
      { name: 'God of War Ragnarök', year: 2022, q: 'God of War Ragnarok PS4' },
      { name: 'Gran Turismo Sport', year: 2017, q: 'Gran Turismo Sport PS4' },
      { name: 'Crash Bandicoot N. Sane Trilogy', year: 2017, q: 'Crash Bandicoot PS4', s: 'crash bandicoot n sane trilogy ps4', need: /\b(sane|trilogy|trilogie)\b/ },
      { name: 'Elden Ring', year: 2022, q: 'Elden Ring PS4' },
      { name: 'Final Fantasy VII Remake', year: 2020, q: 'Final Fantasy Remake PS4', s: 'final fantasy vii remake ps4', need: /\b(vii|7)\b/ },
      { name: 'Persona 5 Royal', year: 2020, q: 'Persona 5 Royal PS4' },
      { name: 'Detroit: Become Human', year: 2018, q: 'Detroit Become Human PS4' },
      { name: 'Death Stranding', year: 2019, q: 'Death Stranding PS4', not: /\b(2|director)\b/ },
    ] },
    { id: 'switch', short: 'Switch', name: 'Nintendo Switch', games: [
      { name: 'Mario Kart 8 Deluxe', year: 2017, q: 'Mario Kart 8 Switch' },
      { name: 'Zelda Breath of the Wild', year: 2017, q: 'Zelda Switch', s: 'zelda breath of the wild switch', need: /\b(breath of the wild|botw)\b/ },
      { name: 'Animal Crossing New Horizons', year: 2020, q: 'Animal Crossing New Horizons Switch' },
      { name: 'Super Smash Bros Ultimate', year: 2018, q: 'Smash Bros Ultimate Switch' },
      { name: 'Pokémon Écarlate', year: 2022, q: 'Pokemon Ecarlate Switch', not: /\bviolet\b/ },
    ] },
    // Switch 2 : les exclusivités Nintendo sont reconnues même si l'annonce dit juste « Switch » (q sans console,
    // `not` écarte les autres consoles). Les jeux qui existent aussi sur Switch 1 exigent « Switch 2 » dans l'annonce.
    { id: 'switch2', short: 'Switch 2', name: 'Nintendo Switch 2', games: [
      { name: 'Mario Kart World', year: 2025, q: 'Mario Kart World', s: 'mario kart world switch 2', not: /\b(ps4|ps5|xbox|pc)\b/ },
      { name: 'Donkey Kong Bananza', year: 2025, q: 'Donkey Kong Bananza', s: 'donkey kong bananza switch 2', not: /\b(ps4|ps5|xbox|pc)\b/ },
      { name: 'Kirby Air Riders', year: 2025, q: 'Kirby Air Riders', s: 'kirby air riders switch 2', not: /\b(gamecube|ngc|gc)\b/ },
      { name: 'Hyrule Warriors : Les Chroniques du Sceau', year: 2025, q: 'Hyrule Warriors', s: 'hyrule warriors chroniques du sceau switch 2', need: /\b(sceau|imprisonment)\b/ },
      { name: 'Pokémon Pokopia', year: 2026, q: 'Pokopia', s: 'pokemon pokopia switch 2' },
      { name: 'Mario Tennis Fever', year: 2026, q: 'Mario Tennis Fever', s: 'mario tennis fever switch 2' },
      { name: 'Super Mario Bros. Wonder – Switch 2 Edition', year: 2026, q: 'Mario Wonder Switch 2' },
      { name: 'Metroid Prime 4 : Beyond', year: 2025, q: 'Metroid Prime 4 Switch 2' },
      { name: 'Légendes Pokémon : Z-A – Switch 2 Edition', year: 2025, q: 'Pokemon Switch 2', s: 'legendes pokemon z-a switch 2', need: /\bz ?a\b/ },
      { name: 'Zelda Tears of the Kingdom – Switch 2 Edition', year: 2025, q: 'Zelda Switch 2', s: 'zelda tears of the kingdom switch 2', need: /\b(tears of the kingdom|totk)\b/ },
      { name: 'Zelda Breath of the Wild – Switch 2 Edition', year: 2025, q: 'Zelda Switch 2', s: 'zelda breath of the wild switch 2', need: /\b(breath of the wild|botw)\b/ },
      { name: 'Super Mario Party Jamboree + Jamboree TV', year: 2025, q: 'Mario Party Jamboree Switch 2' },
      { name: 'Kirby et le monde oublié – Switch 2 Edition', year: 2025, q: 'Kirby Switch 2', s: 'kirby monde oublie switch 2', need: /\b(monde oublie|forgotten land|star crossed)\b/ },
      { name: 'Animal Crossing New Horizons – Switch 2 Edition', year: 2026, q: 'Animal Crossing Switch 2' },
      { name: 'Cyberpunk 2077 : Ultimate Edition', year: 2025, q: 'Cyberpunk 2077 Switch 2' },
      { name: 'Hogwarts Legacy', year: 2025, q: 'Hogwarts Legacy Switch 2' },
      { name: 'Street Fighter 6', year: 2025, q: 'Street Fighter 6 Switch 2' },
      { name: 'Final Fantasy VII Remake Intergrade', year: 2026, q: 'Final Fantasy Remake Switch 2', s: 'final fantasy vii remake intergrade switch 2', need: /\b(vii|7)\b/ },
      { name: 'Resident Evil Requiem', year: 2026, q: 'Resident Evil Requiem Switch 2' },
      { name: 'Sonic X Shadow Generations', year: 2025, q: 'Sonic Shadow Generations Switch 2' },
    ] },
    { id: 'ds', short: 'DS', name: 'Nintendo DS', games: [
      { name: 'Pokémon Platine', year: 2009, q: 'Pokemon Platine DS' },
      { name: 'New Super Mario Bros', year: 2006, q: 'New Super Mario Bros DS', not: /\b(2|ii|wii)\b/ },
      { name: 'Mario Kart DS', year: 2005, q: 'Mario Kart DS', not: /\b(7)\b/ },
      { name: 'Pokémon Argent SoulSilver', year: 2010, q: 'Pokemon DS', s: 'pokemon soulsilver ds', need: /\b(soul ?silver|argent)\b/ },
      { name: "Professeur Layton et l'Étrange Village", year: 2008, q: 'Layton DS', s: 'professeur layton etrange village ds', need: /\betrange village\b/ },
    ] },
    { id: 'ps2', short: 'PS2', name: 'PlayStation 2', games: [
      { name: 'GTA San Andreas', year: 2004, q: 'GTA San Andreas PS2' },
      { name: 'Kingdom Hearts', year: 2002, q: 'Kingdom Hearts PS2', not: /\b(ii|2|final mix|chain)\b/ },
      { name: 'Shadow of the Colossus', year: 2005, q: 'Shadow of the Colossus PS2' },
      { name: 'Final Fantasy X', year: 2002, q: 'Final Fantasy X PS2', s: 'final fantasy x ps2', need: /\b(x|10)\b/, not: /\bx ?2\b|\bxii\b|\b12\b|\bx 2\b/ },
      { name: 'Jak and Daxter', year: 2001, q: 'Jak Daxter PS2', not: /\b(ii|2|3|iii|x|lost frontier)\b/ },
    ] },
    { id: 'gba', short: 'GBA', name: 'Game Boy Advance', games: [
      { name: 'Pokémon Émeraude', year: 2005, q: 'Pokemon Emeraude GBA', s: 'pokemon emeraude game boy advance' },
      { name: 'Zelda The Minish Cap', year: 2004, q: 'Zelda Minish Cap GBA', s: 'zelda minish cap game boy advance' },
      { name: 'Mario Kart Super Circuit', year: 2001, q: 'Mario Kart Super Circuit GBA', s: 'mario kart super circuit gba' },
      { name: 'Metroid Fusion', year: 2002, q: 'Metroid Fusion GBA', s: 'metroid fusion game boy advance' },
      { name: 'Pokémon Rouge Feu', year: 2004, q: 'Pokemon Rouge Feu GBA', s: 'pokemon rouge feu game boy advance' },
    ] },
  ];
  consoles.forEach((c) => c.games.forEach((g, i) => { g.id = `${c.id}-${i}-${g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`; g.console = c.id; }));

  const api = { consoles };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).catalog = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

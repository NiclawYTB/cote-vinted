// Noms de jeux pièges : mots interdits dans le nom, chiffres romains, millésimes, « 1 + 2 », mots collés, consoles vendues avec un jeu.
// Vérifie aussi la recherche envoyée aux sites et la clé des cotes gardées. Titres SIMULÉS, aucune requête réseau.
const mem = new Map();
global.localStorage = { get length() { return mem.size; }, getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i] ?? null };
const L = require('../app/assets/lot.js'), Q = require('../app/assets/query.js');
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('ÉCHEC', m); } };

// Recherche | titre d'annonce qui doit compter.
const OUI = `Luigi's Mansion 3 Switch|Luigi's Mansion 3 Nintendo Switch complet
Code Lyoko DS|Code Lyoko Nintendo DS
Code Vein PS4|Code Vein PS4 comme neuf
Qui veut gagner des millions DS|Qui veut gagner des millions DS complet
Demon's Souls PS3|Demon's Souls PS3
Demon Slayer Switch|Demon Slayer Hinokami Chronicles Switch
Guitar Hero 3 PS2|Guitar Hero III PS2 jeu seul sans guitare
Case Closed One Truth Prevails Wii|Case Closed One Truth Prevails Wii
Le Livre de la Jungle DS|Le livre de la jungle DS
Tetris DS|Tetris DS complet
Console Wars PS4|Console Wars PS4
Pokemon Or HeartGold DS|Pokemon version or HeartGold DS
Pokemon Or HeartGold DS|Pokemon Heart Gold DS + boite
Pokémon Version Platine DS|Pokemon Platine DS FR
Rayman Raving Rabbids Wii|Rayman contre les lapins crétins Wii
Mario & Luigi Superstar Saga GBA|Mario et Luigi Superstar Saga GBA
Ratchet & Clank PS4|Ratchet and Clank PS4
Sonic & Sega All-Stars Racing DS|Sonic et Sega All Stars Racing DS
Banjo-Kazooie N64|Banjo Kazooie Nintendo 64
The Last of Us Part II PS4|the last of us 2 ps4
The Last of Us PS3|The last of us PS3 complet
Resident Evil 4 Wii Edition|Resident Evil 4 Wii edition Wii
Final Fantasy X PS2|Final Fantasy 10 PS2
Final Fantasy X/X-2 HD Remaster PS4|Final Fantasy X / X-2 HD Remaster PS4
Pikmin 1 + 2 Switch|Pikmin 1+2 Nintendo Switch
Pikmin 1 + 2 Switch|Pikmin 1 & 2 Switch
Shenmue I & II PS4|Shenmue 1 et 2 PS4
Spyro Reignited Trilogy PS4|Spyro Reignited Trilogy PS4 tres bon etat
Crash Bandicoot N. Sane Trilogy PS4|Crash bandicoot n sane trilogy ps4
Metal Gear Solid V The Phantom Pain PS4|Metal Gear Solid 5 Phantom Pain PS4
FIFA 06 PS2|FIFA 2006 PS2
FIFA 2006 PS2|fifa 06 ps2
NBA 2K23 PS5|NBA 2K 23 PS5
Coupe du monde FIFA 2010 PS3|Coupe du Monde de la FIFA 2010 Afrique du Sud PS3
PES 2013 PS3|pro evolution soccer 2013 ps3
Just Dance 2014 Wii|Just dance 2014 wii
F1 2020 PS4|F1 2020 PS4
Zelda Link's Awakening DX Game Boy Color|zelda links awakening dx gbc
Zelda Link's Awakening Switch|The legend of zelda link awakening switch
Zelda Oracle of Ages GBC|zelda oracle of ages game boy
Super Mario Land 2 Game Boy|Super Mario Land 2 6 golden coins gameboy
Wario Land Super Mario Land 3 Game Boy|Wario Land : Super Mario Land 3 GB
Sims 2 PS2|Les Sims 2 PS2
Les Sims PS2|les sims ps2
Killzone PS2|Killzone PS2 jeu complet notice
Black PS2|Black PS2 EA
Doom 3 Xbox|DOOM 3 xbox complet
Ninja Gaiden Xbox|ninja gaiden xbox
Professeur Kawashima DS|Programme d'entraînement cérébral du Dr Kawashima DS
Donkey Kong Country Returns 3D 3DS|Donkey Kong Country Returns 3D Nintendo 3DS
Kirby Star Allies Switch|Kirby Star Allies Switch boite
Kirby et le monde oublié Switch|kirby et le monde oublié switch
Kirby et le monde oublié Switch|Kirby and the Forgotten Land Switch
Mario + Lapins Crétins Kingdom Battle Switch|Mario et les lapins crétins kingdom battle switch
Mario + Lapins Crétins Kingdom Battle Switch|Mario + The Lapins Crétins Kingdom Battle - Switch
Animal Crossing Let's Go to the City Wii|Animal crossing wii let's go to the city + wii speak
Kingdom Hearts 358/2 Days DS|Kingdom Hearts 358/2 days DS
Kingdom Hearts HD 1.5 + 2.5 ReMIX PS4|Kingdom Hearts HD 1.5 + 2.5 Remix PS4
Mega Man X PS1|Megaman X PS1
Street Fighter II SNES|street fighter 2 super nintendo
Super Street Fighter IV 3DS|Super Street Fighter 4 3D Edition 3DS
Ace Combat 7 PS4|Ace Combat 7 Skies Unknown PS4
Assassin's Creed II PS3|Assassin creed 2 ps3
Assassin's Creed Odyssey PS4|assassins creed odyssey ps4
Call of Duty Modern Warfare 3 PS3|COD MW3 ps3
Call of Duty Black Ops 2 PS3|call of duty black ops II ps3
Inazuma Eleven 2 Tempête de feu DS|inazuma eleven 2 tempete de feu ds complet
Inazuma Eleven Go Lumière 3DS|Inazuma Eleven GO Lumière 3DS
Yoshi's Island SNES|Super Mario World 2 Yoshi's Island SNES
Yakuza 0 PS4|Yakuza 0 PS4 
Portal 2 PS3|PORTAL 2 ps3 vf
Mini Ninjas DS|Mini Ninjas DS
Pro Evolution Soccer 2019 PS4|PS4 Pro Evolution Soccer 2019
Wii Party Wii|Jeu Wii Party Nintendo Wii
Wii Play Wii|Wii play complet
Wii Fit Wii|Wii Fit jeu seul
Nintendo Land Wii U|Nintendo Land Wii U
Game & Watch Gallery Game Boy|Game et Watch Gallery gameboy
Tomb Raider II PS1|Tomb raider 2 ps1
Medal of Honor PS1|medal of honor ps1 platinum
Gran Turismo PS1|Gran Turismo PS1 complet
Driver PS1|driver ps1 tbe
Tekken 3 PS1|Tekken 3 PS1 platinum complet
Asterix et Obelix Game Boy|Astérix & Obélix game boy
Monstres & Cie L'île de l'épouvante PS1|Monstres et Cie L'ile de l'épouvante PS1
Alice au pays des merveilles DS|Alice au Pays des Merveilles Nintendo DS
Le Monde de Nemo PS2|Le monde de némo ps2 complet
Bob l'éponge DS|Bob l'eponge ds
Lego Star Wars The Complete Saga Wii|Lego star wars la saga complete wii
Lego Star Wars La Saga complète Wii|Lego Star Wars The Complete Saga Wii
Minecraft PS4|minecraft ps4 edition
Minecraft Switch|Minecraft Nintendo Switch Edition
Red Dead Redemption 2 PS4|Red dead redemption II PS4 2 cd
Pokemon Donjon Mystere Equipe de secours bleue DS|Pokémon Donjon Mystère Équipe de Secours Bleue DS
Pokemon Ranger DS|Pokemon Ranger Nintendo DS
Pokemon Stadium 2 N64|Pokemon Stadium 2 N64
Pokemon Cristal GBC|Pokemon Cristal game boy color
Shadow of the Colossus PS2|Shadow of the colossus playstation 2 avec cartes
Beyond Two Souls PS3|Beyond : Two Souls PS3
Heavy Rain PS3|heavy rain ps3
Fallout 4 PS4|Fallout 4 ps4 avec poster
Batman Arkham City PS3|Batman arkham city ps3 fr
Star Fox Adventures GameCube|Starfox adventures game cube
Metroid Prime GameCube|metroid prime gamecube pal
Fire Emblem Path of Radiance GameCube|fire emblem path of radiance gamecube fr
SSX Tricky PS2|ssx tricky ps2
007 GoldenEye N64|Goldeneye 007 nintendo 64
Goldeneye N64|007 Goldeneye N64
Perfect Dark N64|perfect dark n64 rare
Mario Kart DS|Nintendo DS Lite jeu Mario Kart DS`;
// Recherche | titre d'annonce à écarter.
const NON = `Doom PS4|Doom 3 PS4
Pokemon Rubis GBA|Pokemon Rubis Omega GBA
Mario Party DS|Mario Party 8 DS
The Last of Us PS4|The Last of Us 2 PS4
Super Mario Galaxy Wii|Super Mario Galaxy 2 Wii
Zelda Ocarina of Time N64|Zelda Majora N64
Final Fantasy X PS2|Final Fantasy X-2 PS2
Final Fantasy X PS2|Final Fantasy XII PS2
Assassin's Creed PS3|Assassin's Creed 2 PS3
Assassin's Creed Origins PS4|Assassin's Creed Odyssey PS4
Resident Evil PS1|Resident Evil 2 PS1
Resident Evil 4 PS4|Resident Evil 7 PS4
Metal Gear Solid 3 PS2|Metal Gear Solid 2 PS2
Pikmin 2 GameCube|Pikmin 1 et 2 gamecube
Sims 2 PS2|Les Sims PS2
Halo 3 Xbox 360|Halo 3 ODST et Halo Reach Xbox 360
FIFA 10 PS3|Coupe du monde FIFA 2010 PS3
FIFA 23 PS4|FIFA 2022 PS4
Just Dance 4 Wii|Just Dance 2014 Wii
Dragon Quest VIII PS2|Dragon Quest IX DS
Yoshi's Island DS|Yoshi's Island GBA
Inazuma Eleven 2 Tempête de feu DS|Inazuma eleven 2 Tempête de glace DS
Pokemon Epee Switch|Pokemon Bouclier Switch
Mario Kart Wii|Notice + boite mario kart wii sans jeu
Call of Duty 4 PS3|Call of Duty 4 + Call of Duty 5 PS3
Kirby Mass Attack DS|Kirby Les souris attaquent DS
Kirby Mass Attack DS|Kirby Super Star Ultra DS
Metroid Prime GameCube|Metroid Prime 2 Echoes GameCube
Metroid Prime 3 Wii|Metroid Prime Trilogy Wii
Tomb Raider Legend PS2|Tomb Raider Underworld PS2
Harry Potter à l'école des sorciers PS1|Harry Potter et la chambre des secrets PS1
Mario Kart DS|DS Lite rose avec Mario Kart DS
Super Mario World SNES|Super Nintendo + Super Mario World
Zelda Switch|Nintendo Switch OLED Zelda
Mario Kart World Switch 2|Pack Switch 2 Mario Kart World
FIFA 23 PS4|Code FIFA 23 PS4 points FUT
GTA V PS4|Compte GTA 5 PS4
Just Dance 2020 Switch|Just Dance 2020 et 2021 Switch
Crash Bandicoot PS1|Crash Bandicoot 1 2 3 PS1
Halo Combat Evolved Xbox|Halo Combat Evolved PC
Ico PS2|Demo Ico PS2
Alex Kidd in Miracle World Master System|Alex Kidd in Shinobi World Master System
Super Mario Bros NES|Super Mario Bros / Duck Hunt NES`;
for (const [list, want] of [[OUI, true], [NON, false]]) for (const l of list.split('\n')) {
  const [q, t] = l.split('|'), r = L.matchWhy(q, t);
  ok(!r.why === want, `${want ? 'gardée' : 'écartée'} attendue : « ${t} » pour « ${q} » (${r.why || 'gardée'})`);
}

// Tri d'ensemble : « Doom Eternal » part si au moins 3 annonces disent « Doom » tout court ; sinon tout reste (recherche raccourcie).
const it = (title, price) => ({ title, price });
const d = L.strictStats('Doom PS4', [it('Doom PS4', 11), it('Doom PS4 complet', 13), it('jeu doom ps4', 12), it('Doom Eternal PS4', 30), it('Doom Eternal PS4', 32), it('Doom VFR PS4', 28)], 'cib');
ok(d.n === 3 && d.med === 12 && d.out['autre jeu ou édition'] === 3, `Doom Eternal et VFR écartés (${d.n}, ${d.med} €)`);
const c = L.strictStats('Detective Conan Wii', [it('Detective Conan Enquête à Mirapolis Wii', 19), it('Detective Conan Enquete Mirapolis Wii', 21), it('Détective Conan Mirapolis Wii', 20)], 'cib');
ok(c.n === 3 && c.med === 20, `recherche raccourcie : le sous-titre ne fait rien perdre (${c.n})`);

// Game Gear : boîte en carton, « Columns Game Gear » tout court est la cartouche seule.
const gg = L.strictStats('Columns Game Gear', [it('Columns Game Gear', 6), it('jeu columns game gear', 7), it('Columns Sega Game Gear', 8), it('Columns Game Gear complet en boite', 22)], L.wantFor('Columns Game Gear', 'cib'));
ok(gg.med === 7, `Game Gear : cartouche cotée comme une cartouche (${gg.med} €)`);

// Recherche envoyée : un mot d'état qui fait partie du nom y reste.
const F = { 'Professeur Layton et la Boîte de Pandore DS': 'Professeur Layton et la Boîte de Pandore DS', 'Lego Star Wars The Complete Saga Wii': 'Lego Star Wars The Complete Saga Wii', 'Nintendogs Labrador et ses amis DS': 'Nintendogs Labrador DS',
  'Mario Kart Wii boite et notice': 'Mario Kart Wii', 'Pokémon Rouge complet Game Boy': 'Pokémon Rouge Game Boy', 'Pokemon Or HeartGold DS complet': 'Pokemon Or HeartGold DS', 'Zelda Wii neuf': 'Zelda Wii' };
for (const [q, want] of Object.entries(F)) ok(Q.forSource('vinted', q) === want, `recherche « ${q} » → « ${Q.forSource('vinted', q)} »`);
ok(Q.forSource('pricecharting', 'Les Sims 2 Animaux & Cie PS2') === 'sims 2 pets ps2', 'PriceCharting : titre anglais des Sims 2 Animaux & Cie');

// Pokémon X et Pokémon Y : deux cotes. Une cote déjà enregistrée sous l'ancienne clé sert encore, pour le bon jeu seulement.
const now = Date.now(), e = (est) => ({ est, flags: [] });
mem.set('cotes', JSON.stringify({ '3ds pokemon|cib': { name: 'Pokémon X 3DS', want: 'cib', at: now, m: 4, e: e(25), s: {} }, 'kart mario wii|cib': { name: 'Mario Kart Wii', want: 'cib', at: now, m: 4, e: e(18), s: {} } }));
global.VH = { lot: L };
require('../app/assets/cotes.js');
const C = global.VH.cotes;
ok(C.key('Mario Kart Wii') === 'kart mario wii|cib', 'clé inchangée pour les autres jeux');
ok(C.key('Pokémon X 3DS') !== C.key('Pokémon Y 3DS') && C.key('Final Fantasy X PS2') !== C.key('Final Fantasy PS2'), 'clés distinctes pour X, Y et sans lettre');
ok(C.get('Pokémon X 3DS', 'cib')?.e.est === 25 && C.get('Pokémon Y 3DS', 'cib') === null && C.get('Mario Kart Wii', 'cib').e.est === 18, 'ancienne cote reprise pour X, pas pour Y');
C.put('Pokémon Y 3DS', 'cib', e(22), {}); C.put('Pokémon X 3DS', 'cib', e(26), {});
ok(C.get('Pokémon X 3DS', 'cib').e.est === 26 && C.get('Pokémon Y 3DS', 'cib').e.est === 22 && C.all().length === 3, 'deux cotes séparées, sans doublon');
C.flush();
console.log(fails ? `${fails} échec(s)` : `tout est bon (${n} vérifications)`);
process.exit(fails ? 1 : 0);

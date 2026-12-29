// Accessoires (v45) : cas réel « Wiimote blanche », coté 26 € parce que des consoles entières et une dragonne comptaient.
const p = require('path').join(__dirname, '../app/assets') + '/';
const L = require(p + 'lot.js'), C = require(p + 'lotcalc.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok ' : 'ÉCHEC ') + m); if (!c) fails++; };
const Q = 'Wiimote blanche';
ok(L.platformOf(Q)[0] === 'wii' && L.platformOf('Nunchuk blanc')[0] === 'wii' && L.platformOf('Manette DualShock 4')[0] === 'ps4' && L.platformOf('Joy-Con bleu')[0] === 'switch', 'console déduite de l\'accessoire');
ok(!L.platformOf('Manette sans fil').length && !L.platformOf('Pull blanc').length, 'pas de console inventée');
const bad = ['Dragonne Blanche pour Wiimote', 'Manette sans fil Freaks and Geeks de type Wiimote blanche,', 'Console Nintendo Wii Blanche Complète + Manette Wiimote, Nunchuk & Câbles',
  'Console Nintendo Wii Blanche modele retrocompatible GameCube Wiimote', 'Nintendo Wii blanche avec boîte d’origine et nombreux accessoires – Sans manette', 'Wii + wiimote blanche', '2 wiimotes blanches', 'Housse wiimote blanche'];
const good = ['Wiimote blanche', 'Manette Wii blanche officielle', 'Télécommande Wii blanche Nintendo', 'Manette Wii Remote blanche', 'Wiimote blanche avec dragonne'];
for (const t of bad) ok(!L.matchWhy(Q, t).score, `écartée : ${t}`);
for (const t of good) ok(L.matchWhy(Q, t).score > 0, `gardée : ${t} ${L.matchWhy(Q, t).why || ''}`);
const items = [...bad.map((title, i) => ({ title, price: 40 + i })), ...good.map((title, i) => ({ title, price: 13 + i }))];
const e = L.estimateWant(Q, { vinted: items }, 'cib').e;
ok(e.est >= 10 && e.est <= 16, `cote ${e.est} €, pas celle d'une console`);
const [r] = C.readLines('2 Wiimotes blanches Wii');
ok(r.qty === 2 && r.query === 'Wiimote blanche Wii', `« 2 Wiimotes blanches Wii » = 2 × ${r.query}`);
ok(C.readLines('2 Nunchuks blancs Wii')[0].query === 'Nunchuk blanc Wii', '2 nunchuks');
const q = (s) => L.parseLine(s).query;
ok(q('1080 Snowboarding N64') === '1080 Snowboarding N64' && q('1942 NES') === '1942 NES' && q('51 Worldwide Games Switch').startsWith('51'), 'numéro du titre gardé');
ok(q('3. Zelda Wii') === 'Zelda Wii' && q('- Zelda Wii') === 'Zelda Wii' && q('2 Mario Kart Wii') === 'Mario Kart Wii' && q('12) FIFA 14 PS3') === 'FIFA 14 PS3', 'liste numérotée');
const M = require('fs').readFileSync(p + 'mescotes.js', 'utf8'); const g = { VH: { lot: L, stats: require(p + 'stats.js') } };
new Function('globalThis', M)(g);
const X = { name: 'Pokémon X 3DS', plat: '3DS', want: 'cib', cote: 25, at: 1 }, Y = { ...X, name: 'Pokémon Y 3DS', cote: 22 };
ok(C.upsertMine([X], Y, g.VH.mesCotes.cardKey).list.length === 2, 'garder Pokémon Y n\'écrase pas Pokémon X');
console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);

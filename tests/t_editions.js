const assert = require('node:assert/strict');
const E = require('../app/assets/editions.js');
const lot = require('../app/assets/lot.js');
const platformOf = (s) => {
  const t = E.fold(s);
  return [
    [/\b(?:switch|nintendo switch)\b/, 'switch'],
    [/\b(?:ds|nintendo ds)\b/, 'ds'],
    [/\b(?:3ds|nintendo 3ds)\b/, '3ds'],
    [/\bwii\b/, 'wii'],
    [/\b(?:ps2|playstation 2)\b/, 'ps2'],
    [/\b(?:ps3|playstation 3)\b/, 'ps3'],
    [/\b(?:ps4|playstation 4)\b/, 'ps4'],
    [/\bxbox\b/, 'xbox']
  ].filter(([re]) => re.test(t)).map(([, id]) => id);
};
const same = (q, t) => E.compare(q, t, platformOf);
assert.equal(same('Mario Kart 8 Deluxe Switch', 'Mario Kart 8 Deluxe Nintendo Switch').ok, true);
assert.equal(same('The Ultimate Spider-Man PS2', 'Ultimate Spider-Man PS2').ok, true);
assert.equal(same('The Collection DS', 'The Collection DS').ok, true);
assert.equal(same('The Legend of Zelda Collector Edition DS', 'Zelda DS').why, 'édition non confirmée');
assert.equal(same('Zelda DS', 'Zelda Collector Edition DS').why, 'autre édition');
assert.equal(same('Zelda Platinum PS2', 'Zelda PS2').why, 'édition non confirmée');
assert.equal(E.classify('Pokémon Platinum DS').edition, 'standard');
assert.equal(same('Pokémon Platinum DS', 'Pokémon Platinum Nintendo DS').ok, true);
assert.equal(same('Zelda Nintendo Selects Wii', 'Zelda Wii').why, 'édition non confirmée');
assert.equal(same('Zelda Essentials PS3', 'Zelda Essentials PS3').ok, true);
assert.equal(same('Zelda GOTY PS3', 'Zelda Game of the Year Edition PS3').ok, true);
assert.equal(same('Zelda Limited Edition Switch', 'Zelda Special Edition Switch').why, 'autre édition');
assert.equal(same('Zelda Bundle Switch', 'Zelda Switch').why, 'édition non confirmée');
assert.equal(same('Zelda Japan DS', 'Zelda USA DS').why, 'autre région');
assert.equal(same('Zelda PAL DS', 'Zelda Japan DS').why, 'autre région');
assert.equal(E.classify('Zelda Standard Edition DS').edition, 'standard');
assert.equal(same('Zelda PS2', 'Zelda PS3').why, 'autre console');
assert.equal(same('Zelda DS', 'Zelda 3DS').why, 'autre console');
assert.equal(same('Mario Kart Switch', 'Mario Kart Wii').why, 'autre console');
assert.equal(same('Zelda PS2', 'Zelda PS3').why, 'autre console');
assert.equal(lot.matchWhy('Zelda DS', 'Zelda Collector Edition DS').why, 'autre édition');
assert.equal(lot.matchWhy('Zelda DS', 'Zelda DS').score > 0, true);
assert.equal(E.classify('Zelda Collector Edition / Limited Edition').ambiguous, true);
assert.equal(E.classify('Zelda NTSC DS').ambiguous, true);
assert.equal(E.classify('The Ultimate Spider-Man').edition, 'standard');
assert.equal(E.classify('The Collection').edition, 'standard');
assert.equal(E.classify('Zelda Edition Deluxe').edition, 'standard');
console.log('tout est bon');

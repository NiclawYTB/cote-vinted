const assert = require('node:assert/strict');
const E = require('../app/assets/editions.js');
const lot = require('../app/assets/lot.js');
const platformOf = lot.platformOf;
const same = (q, t) => E.compare(q, t, platformOf);
const edition = (s) => E.classify(s, platformOf).edition;

// Compatibilité générale et faux positifs de titres.
assert.equal(same('Mario Kart 8 Deluxe Switch', 'Mario Kart 8 Deluxe Nintendo Switch').ok, true);
assert.equal(same('The Ultimate Spider-Man PS2', 'Ultimate Spider-Man PS2').ok, true);
assert.equal(same('The Collection DS', 'The Collection DS').ok, true);
assert.equal(edition('The Ultimate Spider-Man'), 'standard');
assert.equal(edition('The Collection'), 'standard');
assert.equal(edition('Zelda Edition Deluxe'), 'standard');

// Platinum : marqueur de réédition anglais et français.
assert.equal(edition('Zelda Platinum PS2'), 'platinum');
assert.equal(edition('Zelda Platinum Hits Xbox'), 'platinum');
assert.equal(edition('Zelda Platinum Edition PS2'), 'platinum');
assert.equal(edition('Zelda édition platine PS2'), 'platinum');
assert.equal(edition('Zelda édition platinum PS2'), 'platinum');
assert.equal(edition('The Platinum Collection PS2'), 'standard');
assert.equal(edition('The Platinum Collection'), 'standard');
assert.equal(edition('Platinum'), 'standard');
assert.equal(same('Zelda Platinum PS2', 'Zelda PS2').why, 'édition non confirmée');
assert.equal(same('Zelda PS2', 'Zelda Platinum PS2').ok, true); // réédition comptée avec le standard

// Pokémon Platinum est un titre de jeu, pas une édition Platinum.
assert.equal(edition('Pokémon Platinum DS'), 'standard');
assert.equal(edition('Pokemon Platinum Nintendo DS'), 'standard');
assert.equal(same('Pokémon Platinum DS', 'Pokémon Platinum Nintendo DS').ok, true);
assert.equal(edition('Pokémon Platinum PS2'), 'standard');

// Essentials : reconnu uniquement avec un contexte d'édition explicite.
assert.equal(edition('Ratchet & Clank Essentials PS3'), 'essentials');
assert.equal(edition('Ratchet & Clank Essentials PSP'), 'essentials');
assert.equal(edition('Ratchet & Clank Essentials Edition PS3'), 'essentials');
assert.equal(edition('Ratchet & Clank édition Essentials PS3'), 'essentials');
assert.equal(edition('Ratchet & Clank édition essentielle PS3'), 'essentials');
assert.equal(edition('Ratchet & Clank édition essentielles PS3'), 'essentials');
assert.equal(edition('The Essentials of Gaming PS3'), 'standard');
assert.equal(edition('Essentials of Liberty City Stories PSP'), 'standard');
assert.equal(edition('Astuces et essentials pour jouer PS3'), 'standard');
assert.equal(edition('Zelda Essentials Switch'), 'standard');
assert.equal(edition('Zelda Essentials'), 'standard');

// Bundle : uniquement les mentions explicites d'un bundle console/édition.
assert.equal(edition('Nintendo Switch Console Bundle'), 'bundle');
assert.equal(edition('Zelda Bundle Edition Switch'), 'bundle');
assert.equal(edition('Zelda édition bundle Switch'), 'bundle');
assert.equal(edition('Pack console Nintendo Switch avec Mario Kart'), 'bundle');
assert.equal(edition('Lot de 3 jeux PS2'), 'standard');
assert.equal(edition('Lot de jeux Nintendo DS'), 'standard');
assert.equal(edition('Pack de 4 jeux PS3'), 'standard');
assert.equal(edition('Bundle de 3 games Xbox'), 'standard');
assert.equal(edition('Bundle'), 'standard');
assert.equal(edition('Game Bundle PS2'), 'standard');
assert.equal(edition('3 jeux Nintendo Switch'), 'standard');
assert.equal(E.classify('Lot de 3 jeux PS2', platformOf).multiGameLot, true);
assert.equal(E.classify('Bundle de 4 games Xbox', platformOf).multiGameLot, true);

// Autres marqueurs anglais/français.
assert.equal(edition('Zelda Nintendo Selects Wii'), 'nintendo-selects');
assert.equal(edition('Zelda GOTY PS3'), 'goty');
assert.equal(edition('Zelda Game of the Year Edition PS3'), 'goty');
assert.equal(edition('Zelda Collector Edition DS'), 'collector');
assert.equal(edition('Zelda édition collector DS'), 'collector');
assert.equal(edition('Zelda Limited Edition Switch'), 'limited');
assert.equal(edition('Zelda édition limitée Switch'), 'limited');
assert.equal(edition('Zelda Special Edition Switch'), 'special');
assert.equal(edition('Zelda édition spéciale Switch'), 'special');
assert.equal(edition('Zelda Standard Edition DS'), 'standard');

// Les éditions différentes, plateformes et régions restent séparées.
assert.equal(same('Zelda DS', 'Zelda Collector Edition DS').why, 'autre édition');
assert.equal(same('Zelda Limited Edition Switch', 'Zelda Special Edition Switch').why, 'autre édition');
assert.equal(same('Zelda Japan DS', 'Zelda USA DS').why, 'autre région');
assert.equal(same('Zelda PAL DS', 'Zelda Japan DS').why, 'autre région');
assert.equal(same('Zelda PS2', 'Zelda PS3').why, 'autre console');
assert.equal(same('Zelda DS', 'Zelda 3DS').why, 'autre console');
assert.equal(same('Mario Kart Switch', 'Mario Kart Wii').why, 'autre console');

// Les annonces contradictoires sont refusées.
assert.equal(E.classify('Zelda Collector Edition / Limited Edition', platformOf).ambiguous, true);
assert.equal(E.classify('Zelda NTSC DS', platformOf).ambiguous, true);

// Vérifie le branchement réel du filtre, sans réécrire les autres fonctions de lot.js.
assert.equal(lot.matchWhy('Zelda DS', 'Zelda Collector Edition DS').why, 'autre édition');
assert.equal(lot.matchWhy('Zelda DS', 'Zelda DS').score > 0, true);
// Rééditions comptées avec le standard, plusieurs consoles citées acceptées (titres courants sur Vinted).
assert.equal(same('Mario Kart Wii', 'Mario Kart Wii Nintendo Selects').ok, true);
assert.equal(same('Gran Turismo 5 PS3', 'Gran Turismo 5 PS3 essentials').ok, true);
assert.equal(same('Gran Turismo 5 Platinum PS3', 'Gran Turismo 5 Platinum PS3').ok, true);
assert.equal(same('FIFA 23 PS4', 'FIFA 23 PS4 compatible PS5').ok, true);
assert.equal(same('Mario Kart Wii', 'Mario Kart Wii jeu Wii compatible Wii U').ok, true);
assert.equal(same('Gran Turismo 5 PS3', 'Gran Turismo 5 édition collector PS3').why, 'autre édition');
assert.equal(same('Skyrim PS3', 'Skyrim GOTY PS3').why, 'autre édition');
console.log('t_editions: tout est bon');

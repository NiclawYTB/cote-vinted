// core/query — ce que l'appli demande à chaque site, et comment elle reconnaît le même jeu malgré la langue de
// l'annonce, les fautes de frappe et les façons d'écrire (fonctions pures, testables hors appli).
// Utilisé par lot.js (matchWhy) et app.js (texte envoyé aux sites). Chargé avant lot.js.
// Mots-clés : analyze, near, offTopic, bundle, sequel, spinOff, fix, forSource, toEnglish, stripCond.
(function (root) {
  const S = typeof module !== 'undefined' && module.exports ? require('./stats.js') : root.VH.stats;
  const fold = S.fold;
  // lot.js (chargé après) : seulement à l'appel, pour savoir si une recherche contient une console.
  const lot = () => (root.VH && root.VH.lot) || (typeof module !== 'undefined' && module.exports ? require('./lot.js') : null);

  // ------------------------------------------------------------ fautes de frappe
  // Distance d'édition (ajout, retrait, remplacement, 2 lettres voisines inversées), arrêtée dès qu'elle dépasse max.
  function dist(a, b, max) {
    const n = a.length, m = b.length;
    if (Math.abs(n - m) > max) return max + 1;
    let pp = null, p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const c = [i];
      let low = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
        c[j] = v;
        if (v < low) low = v;
      }
      if (low > max) return max + 1;
      pp = p; p = c;
    }
    return p[m];
  }
  const swapped = (a, b) => { if (a.length !== b.length) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; return i < a.length - 1 && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); };
  // Deux mots « presque pareils » ? Prudent : même première lettre, jamais de chiffres, tolérance selon la longueur
  // (4–5 lettres : 2 lettres inversées seulement, « Crash » ≠ « Crush » ; 6–9 : une faute, « Survivor » ≠ « Survival » ;
  // 10 et plus : deux fautes). Les fautes de la recherche elle-même sont corrigées à part (fix, vocabulaire des jeux).
  const single = (w) => w.replace(/(.)\1/g, '$1');
  function near(a, b) {
    if (a === b) return true;
    if (!a || !b || a[0] !== b[0] || /\d/.test(a) || /\d/.test(b)) return false;
    const n = Math.min(a.length, b.length);
    if (n >= 3 && single(a) === single(b)) return true; // lettre doublée ou non : « Kid » = « Kidd », « Aladin » = « Aladdin »
    if (n < 4) return false;
    if (a === b + 's' || b === a + 's') return true; // « Luigis Mansion » = « Luigi's Mansion »
    if (n < 6) return swapped(a, b) || (n === 5 && a.length !== b.length && dist(a, b, 1) <= 1); // « Breth » = « Breath » : lettre oubliée, jamais remplacée
    const k = n >= 10 ? 2 : 1;
    return dist(a, b, k) <= k;
  }
  // Mots collés ou coupés autrement que dans la recherche : « EldenRing », « AstroBot », « LittleBig Planet », « Star Fox ». Rend le titre écrit comme la recherche.
  function glue(qc, ct) {
    const q = qc.split(' '), t = ct.split(' '), out = [];
    const full = new Set(q);
    for (let i = 0; i < t.length;) {
      let done = false;
      for (let k = 3; k >= 2 && !done; k--) {
        if (t[i].length >= 6 && !full.has(t[i])) for (let j = 0; j + k <= q.length; j++) if (q.slice(j, j + k).join('') === t[i] && /^[a-z]+$/.test(t[i])) { out.push(...q.slice(j, j + k)); i++; done = true; break; }
        if (!done && i + k <= t.length) { const w = t.slice(i, i + k).join(''); if (w.length >= 6 && /^[a-z]+$/.test(w) && full.has(w)) { out.push(w); i += k; done = true; } }
      }
      if (!done) out.push(t[i++]);
    }
    return out.join(' ');
  }

  // Correcteur de la recherche (vocabulaire des jeux, mots réels protégés) : un peu plus tolérant, 2 fautes dès 8 lettres.
  function nearFix(a, b) {
    if (a === b) return true;
    if (!a || !b || a[0] !== b[0]) return false;
    const n = Math.min(a.length, b.length);
    if (n < 4) return false;
    if (n < 6) return swapped(a, b);
    const k = n >= 8 ? 2 : 1;
    return dist(a, b, k) <= k;
  }

  // ------------------------------------------------------------ pluriel / féminin
  // « Pokémon noir » = « Pokémon Noire », « Wii Sport » = « Wii Sports ». Appliqué aux deux textes comparés.
  const GENDER = { noire: 'noir', noires: 'noir', noirs: 'noir', blanche: 'blanc', blanches: 'blanc', blancs: 'blanc', verte: 'vert', vertes: 'vert', verts: 'vert',
    bleue: 'bleu', bleues: 'bleu', bleus: 'bleu', grise: 'gris', violette: 'violet', petite: 'petit', grande: 'grand', nouvelle: 'nouveau', nouvel: 'nouveau',
    nouveaux: 'nouveau', derniere: 'dernier', premiere: 'premier', perdue: 'perdu', oubliee: 'oublie', maudite: 'maudit', sacree: 'sacre', secrete: 'secret',
    princesse: 'princess', heroes: 'hero', heros: 'hero', colour: 'color', colours: 'color', mysteries: 'mystery', stories: 'story' };
  const KEEP_S = new Set('chaos paris tennis sims bros plus zeus atlas texas tetris iris osiris thomas lucas nicolas vegas dallas kansas genesis atlantis olympus pegasus cactus versus marcus lotus campus bonus focus virus status'.split(' '));
  function foldWord(w) {
    const g = GENDER[w];
    if (g) return g;
    if (w.length >= 5 && w.endsWith('s') && !/(ss|us|is|os)$/.test(w) && !KEEP_S.has(w) && !/\d/.test(w)) return w.slice(0, -1);
    return w;
  }

  // ------------------------------------------------------------ tables de noms
  // Ligne « de|vers|anglais|portée » : « de » = mots (au singulier, sans accents) remplacés par « vers » pour comparer
  // les annonces ; « anglais » = texte envoyé à PriceCharting (site anglais) ; portée = mot(s) dont l'un doit être dans le texte (a/b).
  // Une ligne marquée * (à la fin) = nom italien / espagnol / allemand (voir ONE_LANG).
  const rows = (txt) => txt.trim().split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).flatMap((l) => {
    const [from, to, en, scope] = l.split('|').map((x) => (x || '').trim());
    const f = from.endsWith('*');
    return from.replace(/\*$/, '').split(',').map((v) => ({ from: v.trim().split(' ').map(foldWord), to: to.split(' ').filter(Boolean).map(foldWord), en: en || to,
      scope: scope ? scope.split('/') : null, foreign: f }));
  });
  // Abréviations et mots collés (toujours développés, pour comparer et pour PriceCharting).
  const ABBR = rows(`
    botw|breath of the wild
    totk|tears of the kingdom
    oot|ocarina of time
    acnh|animal crossing new horizons
    acnl|animal crossing new leaf
    mk 8,mk8|mario kart 8
    mk8d,mk8dx,mk 8 deluxe,mk 8 dx|mario kart 8 deluxe
    nsmb|new super mario bros
    nsmbu|new super mario bros u
    ssbu|super smash bros ultimate
    ssbb|super smash bros brawl
    ssbm|super smash bros melee
    gow|god of war
    gta|grand theft auto
    cod|call of duty
    rdr|red dead redemption
    nfs|need for speed
    mgs|metal gear solid
    dbz|dragon ball z
    lbp,littlebigplanet|little big planet
    pes|pro evolution soccer
    ff|final fantasy
    ffx|final fantasy x
    ffxii|final fantasy xii
    ffxiii|final fantasy xiii
    ffxv|final fantasy xv
    ffix|final fantasy ix
    ffviii|final fantasy viii
    ffvii|final fantasy vii
    gt 2,gt2|gran turismo 2
    gt 3,gt3|gran turismo 3
    gt 4,gt4|gran turismo 4
    gt 5,gt5|gran turismo 5
    gt 6,gt6|gran turismo 6
    gt 7,gt7|gran turismo 7
    kh|kingdom hearts
    dkc|donkey kong country
    tlou|the last of us
    spiderman|spider man
    megaman|mega man
    pacman|pac man
    starfox|star fox
    mariokart|mario kart
    donkeykong|donkey kong
    smashbros|smash bros
    supermario|super mario
    goldeneye|golden eye
    pokeball,poke ball|pokeball|poke ball
    mario cart|mario kart
    p4g|persona 4 golden
    mh3u|monster hunter 3 ultimate
    mh4u|monster hunter 4 ultimate
    grand theft auto sa|grand theft auto san andreas
    grand theft auto vc|grand theft auto vice city
    jo|jeux olympique|olympic games|sonic
    ac|assassin creed|assassin's creed|unity/odyssey/valhalla/origin/syndicate/rogue/brotherhood/revelation/mirage/shadow
    bt 3|budokai tenkaichi 3|budokai tenkaichi 3|dragon/dbz
    bt 2|budokai tenkaichi 2|budokai tenkaichi 2|dragon/dbz
    re 0|resident evil 0
    re 1|resident evil 1
    re 2|resident evil 2
    re 3|resident evil 3
    re 4|resident evil 4
    re 5|resident evil 5
    re 6|resident evil 6
    re 7|resident evil 7
    mw 2,mw2|modern warfare 2|modern warfare 2|cod/duty
    mw 3,mw3|modern warfare 3|modern warfare 3|cod/duty
    bo 2,bo2|black ops 2|black ops 2|cod/duty
    bo 3,bo3|black ops 3|black ops 3|cod/duty
  `);
  // « The Legend of Zelda » = « Zelda » (pour comparer seulement : le texte tapé reste tel quel pour les sites).
  const CONTRACT = rows(`
    the legend of zelda,legend of zelda,legende de zelda,la legende de zelda|zelda
  `);
  // Versions Pokémon (FR / EN, puis IT / ES / DE*). Le mot commun (black, ruby…) sert aussi à repérer une autre version.
  const PK = rows(`
    equipe de secours rouge,red rescue team|mdred|red rescue team
    equipe de secours bleu,blue rescue team|mdblue|blue rescue team
    equipe de secours dx,rescue team dx|mddx|rescue team dx
    explorateur du temp,explorer of time|mdtime|explorers of time
    explorateur de l ombre,explorer of darkness|mddark|explorers of darkness
    explorateur du ciel,explorer of sky|mdsky|explorers of sky
    porte de l infini,gate to infinity|mdgates|gates to infinity
    mega donjon mystere,super mystery dungeon|supermd|super mystery dungeon
    donjon mystere,mystery dungeon|mystery dungeon
    rouge feu,rouge-feu,firered,fire red|firered|firered
    rosso fuoco,rojo fuego,feuerrot,feuerrote*|firered|firered
    vert feuille,leafgreen,leaf green|leafgreen|leafgreen
    verde foglia,verde hoja,blattgrun,blattgrune*|leafgreen|leafgreen
    or heartgold,heartgold,heart gold|heartgold|heartgold
    oro heartgold,goldene edition heartgold,goldene heartgold*|heartgold|heartgold
    argent soulsilver,soulsilver,soul silver|soulsilver|soulsilver
    argento soulsilver,plata soulsilver,silberne edition soulsilver,silberne soulsilver*|soulsilver|soulsilver
    rubis omega,omega ruby,ruby omega|omegaruby|omega ruby
    rubino omega,rubi omega,omega rubin*|omegaruby|omega ruby
    saphir alpha,alpha sapphire,sapphire alpha,alpha saphir|alphasapphire|alpha sapphire
    zaffiro alpha,zafiro alfa*|alphasapphire|alpha sapphire
    diamant etincelant,brilliant diamond|brilliantdiamond|brilliant diamond
    diamante lucente,diamante brillante,strahlender diamant*|brilliantdiamond|brilliant diamond
    perle scintillante,shining pearl|shiningpearl|shining pearl
    perla splendente,perla reluciente,leuchtende perle*|shiningpearl|shining pearl
    ultra soleil,ultrasoleil,ultra sun,ultrasun|ultrasun|ultra sun
    ultrasole,ultra sole,ultrasol,ultra sol,ultrasonne,ultra sonne*|ultrasun|ultra sun
    ultra lune,ultralune,ultra moon,ultramoon|ultramoon|ultra moon
    ultraluna,ultra luna,ultramond,ultra mond*|ultramoon|ultra moon
    let go pikachu,lets go pikachu|letsgopikachu|let's go pikachu
    let go evoli,lets go evoli,let go eevee,lets go eevee|letsgoeevee|let's go eevee
    rouge,red|red|red
    rosso,rojo,rot,rote*|red|red
    bleu,blue|blue|blue
    blu,azul,blau,blaue*|blue|blue
    jaune,yellow|yellow|yellow
    giallo,amarillo,gelb,gelbe*|yellow|yellow
    or,gold|gold|gold
    oro,goldene*|gold|gold
    argent,silver|silver|silver
    argento,plata,silber,silberne*|silver|silver
    cristal,crystal|crystal|crystal
    cristallo,kristall*|crystal|crystal
    rubis,ruby|ruby|ruby
    rubino,rubin,rubi*|ruby|ruby
    saphir,sapphire|sapphire|sapphire
    zaffiro,zafiro*|sapphire|sapphire
    emeraude,emerald|emerald|emerald
    smeraldo,esmeralda,smaragd*|emerald|emerald
    diamant,diamond|diamond|diamond
    diamante*|diamond|diamond
    perle,pearl|pearl|pearl
    perla,perl*|pearl|pearl
    platine,platinum,platinium|platinum|platinum
    platino,platin*|platinum|platinum
    noir,black|black|black
    nero,nera,negro,negra,schwarz,schwarze*|black|black
    blanc,white|white|white
    bianco,bianca,blanco,blanca,weiss,weisse*|white|white
    x|pkx|x
    y|pky|y
    z a,za|pkza|z-a
    soleil,sun|sun|sun
    sole,sol,sonne*|sun|sun
    lune,moon|moon|moon
    luna,mond*|moon|moon
    epee,sword|sword|sword
    spada,espada,schwert*|sword|sword
    bouclier,shield|shield|shield
    scudo,escudo,schild*|shield|shield
    ecarlate,scarlet|scarlet|scarlet
    scarlatto,escarlata,karmesin*|scarlet|scarlet
    violet|violet|violet
    violetto,purpura,purpur*|violet|violet
  `);
  // Le Pokémon cherché est une de ces versions : une annonce qui en cite une autre (« Noire et Blanche ») est écartée.
  const PK_VER = new Set(PK.map((r) => r.to[0]).filter((w) => !/ /.test(w) && w !== 'mystery'));
  // Titres français ≠ titres anglais (PriceCharting, eBay international) et sous-titres traduits.
  const TR = rows(`
    professeur|professor
    legende|legend
    aventure|adventure
    mystere|mystery
    chronique|chronicle
    trilogie|trilogy
    olympique|olympic
    jeux olympique|olympic games
    hiver|winter
    londre|london
    lapin cretin,raving rabbid|rabbid|rabbids
    grosse aventure,go home|go home|go home|rabbid/lapin
    partent en live,tv party|tv party|tv party|rabbid/lapin
    retour vers le passe,travel in time|travel in time|travel in time|rabbid/lapin
    etrange village,curious village|curious village|curious village|layton
    boite de pandore,pandora box,diabolical box|diabolical box|diabolical box|layton
    destin perdu,lost future,unwound future|unwound future|unwound future|layton
    appel du spectre,spectre call,specter call,last specter|last specter|last specter|layton
    masque des miracle,miracle mask|miracle mask|miracle mask|layton
    heritage des aslante,azran legacy|azran legacy|azran legacy|layton
    ecole des sorcier,sorcerer stone,philosopher stone|philosopher stone|philosopher's stone|potter
    chambre des secret|chamber secret|chamber of secrets|potter
    prisonnier d azkaban|prisoner azkaban|prisoner of azkaban|potter
    coupe de feu|goblet fire|goblet of fire|potter
    ordre du phenix|order phoenix|order of the phoenix|potter
    prince de sang mele|half blood prince|half-blood prince|potter
    relique de la mort|deathly hallow|deathly hallows|potter
    seigneur des anneaux|lord ring|lord of the rings
    retour du roi|return king|return of the king|ring/anneaux
    deux tour|two tower|two towers|ring/anneaux
    communaute de l anneau|fellowship ring|fellowship of the ring|ring/anneaux
    bob l eponge,bob leponge,sponge bob|spongebob|spongebob
    schtroumpf|smurf|smurfs
    roi lion|lion king|lion king
    indestructible|incredible|incredibles
    reine des neige|frozen|frozen
    monde de nemo|finding nemo|finding nemo
    livre de la jungle|jungle book|jungle book
    age de glace|ice age|ice age
    monde oublie|forgotten land|forgotten land|kirby
    parrain|godfather|godfather
    quel age a votre cerveau,brain age|brain training|brain training
    voyage au centre de bowser|bowser inside story|bowser's inside story|luigi
    frere du temp|partners in time|partners in time|luigi
    age perdu|lost age|lost age|golden
    sombre aube|dark dawn|dark dawn|golden
    let go to the city|city folk|city folk|crossing
    animaux cie,animaux et cie,animaux compagnie,animaux et compagnie|pets|pets|sims
    naufrage|castaway|castaway|sims
    enquete|investigation|investigation|conan/closed
    detective conan|case closed|case closed
    monstre et cie,monstre cie,monstre et compagnie|monster inc|monsters inc
    moi moche et mechant|despicable me|despicable me
    alice au pay des merveille|alice in wonderland|alice in wonderland
    princess et la grenouille|princess and the frog|princess and the frog
    pirate des caraibe|pirates of the caribbean|pirates of the caribbean
    planete au tresor|treasure planet|treasure planet
    retour vers le futur|back to the future|back to the future
  `);
  // Sous-titres d'une même série : deux sous-titres différents = deux jeux différents.
  const GROUPS = [
    { scope: 'zelda', opt: ['zelda'], m: ['ocarina', 'majora', 'wind waker', 'twilight princess', 'skyward sword', 'breath wild', 'tear kingdom', 'phantom hourglass',
      'spirit track', 'minish cap', 'link awakening', 'link between world', 'link to past', 'echoe wisdom', 'four sword', 'oracle ages', 'oracle season', 'triforce hero', 'adventure link'] },
    { scope: 'layton', opt: ['layton', 'professor'], m: ['curious village', 'diabolical box', 'unwound future', 'last specter', 'miracle mask', 'azran legacy', 'phoenix wright'] },
    { scope: 'potter', opt: [], m: ['philosopher stone', 'chamber secret', 'prisoner azkaban', 'goblet fire', 'order phoenix', 'half blood prince', 'deathly hallow'] },
    { scope: 'crossing', opt: [], m: ['wild world', 'city folk', 'new leaf', 'new horizon', 'happy home', 'amiibo festival'] },
  ].map((g) => ({ ...g, m: g.m.map((p) => p.split(' ')) }));
  // Jeux dérivés d'une série : « Minecraft Dungeons » n'est pas « Minecraft », « Wii Sports Resort » n'est pas « Wii Sports ».
  const SPIN = [
    { scope: ['minecraft'], m: ['dungeon', 'legend', 'story mode', 'earth'] },
    { scope: ['wii', 'sport'], m: ['resort', 'club'] },
    { scope: ['wii', 'fit'], m: ['plus', 'u'] },
    { scope: ['mario', 'kart'], m: ['live', 'arcade'] },
    { scope: ['kingdom', 'heart'], m: ['chain', 'birth sleep', 'dream drop', 'coded', 'remix', 'final mix', 'melody'] },
    { scope: ['spider', 'man'], m: ['miles', 'morales'] },
    { scope: ['god', 'war'], m: ['ascension', 'ragnarok', 'chains', 'ghost sparta', 'collection', 'betrayal'] },
  ].map((g) => ({ ...g, m: g.m.map((p) => p.split(' ')) }));
  // Mots sans rapport avec le nom du jeu (en plus de ceux de lot.js) : liaisons en anglais, italien, espagnol, allemand…
  // (« of » seulement en anglais : « To the Moon », « From the Bunker », « Die Hard » gardent leurs petits mots.)
  const MNOISE = new Set(('of il lo gli di della delle dei per con nel al el los las para der das und mit fur von im zum ein eine ' +
    'aux au contre vs versus versione edizione edicion ausgabe gioco giochi juego juegos spiel spiele videogioco videojuego videogame original originale originali ' +
    'officiel officielle authentique teste testee fonctionne fonctionnel nickel impeccable').split(' '));
  // Mots à ne pas exiger : « Professeur Layton » = « Layton », « Marvel's Spider-Man » = « Spider-Man ».
  const OPT = new Set('professor marvel tom clancy disney pixar sid meier dr'.split(' '));
  // Consoles à cartouches d'une seule langue (Pokémon GB / GBA / DS) : un nom italien, espagnol ou allemand = version étrangère.
  // Dès la 3DS, les cartouches européennes contiennent toutes les langues : le nom de l'annonce importe peu.
  const ONE_LANG = new Set(['gb', 'gbc', 'gba', 'ds']);
  const ROMAN = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10', xi: '11', xii: '12', xiii: '13', xiv: '14', xv: '15', xvi: '16' };

  const YEARLY = new Set('fifa fc nba nhl madden wwe motogp wrc f1 soccer dance'.split(' '));

  function compile(list) {
    const idx = new Map(), singles = [];
    for (const r of list) {
      if (!idx.has(r.from[0])) idx.set(r.from[0], []);
      idx.get(r.from[0]).push(r);
      if (r.from.length === 1 && r.from[0].length >= 4) singles.push(r);
    }
    for (const l of idx.values()) l.sort((a, b) => b.from.length - a.from.length);
    return { idx, singles };
  }
  const C_ABBR = compile(ABBR), C_CONTRACT = compile(CONTRACT), C_PK = compile(PK), C_TR = compile(TR);
  // Remplace les expressions d'une table dans une suite de mots (le premier mot exact, les suivants à une faute près).
  // opt.has : mots présents (portée) ; opt.fuzzy : un mot seul peut aussi être reconnu malgré une faute (« Platinne » = Platine) ;
  // opt.out(r) : ce qui remplace (r.to pour comparer, r.en pour PriceCharting) ; opt.orig : mots à garder tels quels sinon.
  const inScope = (r, has) => !r.scope || r.scope.some((w) => has.has(w) || (w.length >= 6 && [...has].some((x) => near(w, x)))); // « Leyton »
  function apply(tok, tb, opt) {
    const res = [];
    for (let i = 0; i < tok.length;) {
      let hit = null;
      for (const r of tb.idx.get(tok[i]) || []) {
        if (!inScope(r, opt.has)) continue;
        const f = r.from;
        if (i + f.length > tok.length) continue;
        let ok = true;
        for (let k = 1; k < f.length && ok; k++) ok = tok[i + k] === f[k] || (f[k].length >= 4 && near(f[k], tok[i + k]));
        if (ok) { hit = r; break; }
      }
      if (!hit && opt.fuzzy && tok[i].length >= 4 && !/\d/.test(tok[i])) {
        let best = null, bd = 9, tie = false;
        for (const r of tb.singles) {
          if (!inScope(r, opt.has) || !near(r.from[0], tok[i])) continue;
          const d = dist(r.from[0], tok[i], 2);
          if (d < bd) { bd = d; best = r; tie = false; } else if (d === bd && best.to.join() !== r.to.join()) tie = true;
        }
        if (best && !tie) hit = best;
      }
      if (hit) { if (opt.on) opt.on(hit); res.push(...opt.out(hit)); i += hit.from.length; }
      else { res.push(opt.orig ? opt.orig[i] : tok[i]); i++; }
    }
    return res;
  }
  const findSeq = (tok, p) => { for (let i = 0; i + p.length <= tok.length; i++) { let ok = true; for (let k = 0; k < p.length && ok; k++) ok = tok[i + k] === p[k] || (p[k].length >= 4 && near(p[k], tok[i + k])); if (ok) return i; } return -1; };

  // ------------------------------------------------------------ analyse d'un texte (recherche ou titre d'annonce)
  // ct = texte normalisé par lot.js (canon : minuscules, sans accents, consoles remplacées par leur code).
  // → { seq : mots dans l'ordre (consoles et mots vides compris), names : mots du nom, nums : numéros, ver : versions
  //     Pokémon, mem : sous-titres connus, foreign : nom de version italien / espagnol / allemand, plats }
  const MEMO = new Map();
  function analyze(ct, plats, noise) {
    let a = MEMO.get(ct);
    if (a) return a;
    let t = String(ct || '').split(' ').filter(Boolean);
    // « fifa22 » = « fifa 22 », « gta5 » = « gta 5 » (pas les codes de console : ps4, switch2…).
    t = t.flatMap((w) => { if (plats.has(w)) return [w]; const m = /^([a-z]{2,})(\d{1,4})$/.exec(w); return m ? [m[1], m[2]] : [w]; });
    t = t.map((w) => (plats.has(w) ? w : foldWord(w)));
    const has = new Set(t);
    t = apply(t, C_ABBR, { has, out: (r) => r.to });
    t = apply(t, C_CONTRACT, { has, out: (r) => r.to });
    let foreign = false;
    if (t.includes('pokemon')) {
      // « y » espagnol (« Sol y Luna ») ≠ Pokémon Y.
      t = t.filter((w, i) => !(w === 'y' && (PK_WORD.has(t[i + 1]) || t[i + 1] === 'y')));
      t = apply(t, C_PK, { has: new Set(t), fuzzy: true, out: (r) => r.to, on: (r) => { if (r.foreign) foreign = true; } });
    }
    t = apply(t, C_TR, { has: new Set(t), out: (r) => r.to });
    // Chiffres romains (Final Fantasy VII = 7) ; « x » ou « v » collé à un chiffre (« x2 », « 2 x ») = quantité, laissé tel quel.
    t = t.map((w, i) => { const r = ROMAN[w]; if (!r) return w; if ((w === 'v' || w === 'x') && (/^\d/.test(t[i - 1] || '') || /^\d/.test(t[i + 1] || '') || t[i - 1] === 'lot')) return w; return r; });
    // Jeux annuels : « FIFA 2023 » = « FIFA 23 », « NBA 2K 23 » = « NBA 2K23 ». Pas « Coupe du monde FIFA 2010 » (autre jeu que FIFA 10).
    if (t.some((w) => YEARLY.has(w)) && !t.some((w) => /^(coupe|cup|monde|mondial)$/.test(w))) t = t.map((w) => (/^(2k)?20\d\d$/.test(w) ? w.replace(/^(2k)?20/, '$1') : w));
    t = t.flatMap((w, i) => (w === '2k' && /^\d\d$/.test(t[i + 1] || '') ? ['2k' + t[i + 1]] : /^\d\d$/.test(w) && t[i - 1] === '2k' ? [] : [w]));
    const names = [...new Set(t.filter((w) => !plats.has(w) && !noise.has(w) && !MNOISE.has(w) && (w.length > 1 || /\d/.test(w))))];
    const ver = new Set(t.includes('pokemon') ? names.filter((w) => PK_VER.has(w)) : []);
    const mem = new Map();
    for (const g of GROUPS) {
      if (!names.includes(g.scope) && !g.opt.some((w) => names.includes(w)) && g.scope !== 'zelda') continue;
      for (const p of g.m) if (findSeq(names, p) >= 0) mem.set(p.join(' '), g);
    }
    a = { seq: t, names, nums: names.filter((w) => /^\d+$/.test(w)), ver, mem, foreign, plats: t.filter((w) => plats.has(w)) };
    if (MEMO.size >= 4000) MEMO.clear();
    MEMO.set(ct, a);
    return a;
  }
  const PK_WORD = new Set(PK.flatMap((r) => (r.from.length === 1 ? [r.from[0]] : [])));

  // Le titre parle d'un autre jeu de la série ? (versions Pokémon, sous-titres connus, jeux dérivés)
  function otherVersion(qa, ta) {
    if (qa.ver.size) {
      for (const v of qa.ver) if (!ta.ver.has(v)) return true;
      for (const v of ta.ver) if (!qa.ver.has(v)) return true;
    }
    for (const [k, g] of qa.mem) if (!ta.mem.has(k) && ta.names.includes(g.scope)) return true;
    for (const [k, g] of ta.mem) if (!qa.mem.has(k) && [...qa.mem.values()].includes(g)) return true;
    return false;
  }
  function spinOff(qa, ta) {
    for (const g of SPIN) {
      if (!g.scope.every((w) => ta.seq.includes(w))) continue;
      for (const p of g.m) if (findSeq(ta.names, p) >= 0 && findSeq(qa.names, p) < 0) return true;
    }
    return false;
  }
  // Mots du nom qu'on peut ne pas trouver dans l'annonce (préfixes de série, nom de la série quand le sous-titre est là).
  function optional(qa, ta) {
    const o = new Set([...qa.names].filter((w) => OPT.has(w)));
    for (const [k, g] of qa.mem) if (ta.mem.has(k)) { g.opt.forEach((w) => o.add(w)); qa.names.forEach((w) => { if (/^(time|mask|wild|princess|sword)$/.test(w)) o.add(w); }); } // « Zelda Ocarina N64 »
    if (qa.names.includes('mario') && !ta.names.includes('super')) o.add('super'); // « Mario 64 » = « Super Mario 64 »
    // « Sonic Mega Drive » = « Sonic the Hedgehog », si le titre ne nomme rien d'autre (pas « Sonic Spinball »).
    const alone = !ta.names.some((w) => !/^\d+$/.test(w) && !SELL.has(w) && !qa.names.includes(w));
    if (alone) for (const [a, b] of [['sonic', 'hedgehog'], ['spyro', 'dragon'], ['crash', 'bandicoot']]) if (qa.names.includes(a) && ta.names.includes(a)) o.add(b);
    return o;
  }
  // Suite numérotée : « Pokémon Noire 2 », « Kingdom Hearts II », « Black Ops 3 » quand la recherche n'a pas ce numéro.
  // Le numéro doit suivre le dernier mot de la recherche trouvé dans l'annonce, et n'est pas une quantité (« 2 jeux », « 3 CD »).
  // Seulement de vraies unités : « Pokémon Noire 2 version française », « … 2 boîte + notice », « … 2 jeu DS » restent des suites.
  const UNIT = new Set('cd disque disc dvd joueur player jeux giochi juego spiele an ans go mo euro eur x piece pcs manette fois mois exemplaire'.split(' '));
  const SKIP = new Set(['version', 'edition', 'versione', 'edicion', 'edizione', 'ausgabe']);
  function sequel(qa, ta) {
    const q = qa.names.filter((w) => !/^\d+$/.test(w));
    if (!q.length) return false;
    const s = ta.seq;
    let last = -1;
    for (let i = 0; i < s.length; i++) if (q.some((w) => near(w, s[i]))) last = i;
    if (last < 0) return false;
    let j = last + 1;
    while (SKIP.has(s[j])) j++;
    const nx = s[j];
    if (!nx || !/^\d{1,2}$/.test(nx) || nx === '1' || qa.nums.includes(nx)) return false;
    if (UNIT.has(s[j + 1])) return false;
    if ((nx === '64' && ta.plats.concat(qa.plats).includes('n64')) || (nx === '3' && s[j + 1] === 'd')) return false;
    return true;
  }
  // Plusieurs jeux réunis par « + » (« Minecraft + Mario Kart 8 ») : un morceau après « + » qui nomme 2 mots hors recherche.
  function bundle(qa, ct, plats, noise) {
    if (!ct.includes('+')) return false;
    const parts = ct.split('+').slice(1);
    return parts.some((p) => /\b\d+ (jeux|jeu|games?|giochi|juegos|spiele)\b/.test(p) || otherGame(qa, analyze(p.trim(), plats, noise), false, true)); // « + 2 jeux offerts »
  }
  // Un morceau de titre (« … + Mario Kart », « … et FIFA 22 ») nomme-t-il un autre jeu ? weak : séparateur peu sûr (« / »), il faut des mots de jeux connus.
  // plus : après un « + », un seul mot de jeu suffit (« Resident Evil 4 + Zero »).
  function otherGame(qa, pa, weak, plus) {
    const word = (w) => !/^\d+$/.test(w);
    const other = pa.names.filter((w) => word(w) && w.length > 2 && !SELL.has(w) && !qa.names.some((q) => near(q, w)));
    if (other.some((w) => FAMOUS.has(w))) return true;
    const shared = pa.names.some((w) => word(w) && qa.names.some((q) => near(q, w))), num = pa.nums.some((n) => !qa.nums.includes(n));
    const lex = other.filter((w) => lexicon().s.has(w));
    if (weak) return lex.length >= 2 || (shared && (num || lex.length > 0));
    return other.length >= 2 || (shared && (num || other.length > 0)) || ((num || plus) && lex.length > 0); // « + Mario Kart » pour un autre Mario ; « et The Last of Us 2 »
  }
  // Plusieurs numéros à la suite : « 1 et 2 », « 1 + 2 + 3 », « 2020 et 2021 », « VII + VIII ». Lot, sauf si la recherche les cite tous.
  // Sans mot de liaison, il faut des numéros qui se suivent (« 1 2 3 ») ; « 10/10 », « PS4 et 5 », « 2 joueurs » ne comptent pas.
  function several(qa, title, query) {
    const cut = (s) => fold(s).replace(/\b\d+ ?\/ ?10\b/g, ' ').replace(/[+&]/g, ' et ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map((w, i, a) => (w === 'i' && ROMAN[a[i + 1] === 'et' ? a[i + 2] : a[i + 1]] ? '1' : (w === 'x' || w === 'v') && !/^(et|x|v|\d+)$/.test(a[i + 1] || '') ? w : ROMAN[w] || w));
    const t = cut(title), qt = new Set(cut(query)); // « Shenmue I & II », « Pikmin 1 + 2 » cherchés tels quels
    const yr = (n) => /^(19|20)\d\d$/.test(n), ok = (n) => /^\d{1,2}$/.test(n) || yr(n);
    for (let i = 0; i < t.length; i++) {
      if (!ok(t[i]) || /^(ps|playstation|switch|pegi)$/.test(t[i - 1] || '')) continue;
      const link = /^(et|and|e|y|und)$/.test(t[i + 1] || ''), j = i + (link ? 2 : 1), a = t[i], b = t[j] || '';
      if (!ok(b) || a === b || yr(a) !== yr(b) || UNIT.has(foldWord(t[j + 1] || ''))) continue;
      if (!link && +b !== +a + 1) continue;
      const known = (n) => qt.has(n) || qa.nums.includes(n) || qa.nums.includes(n.slice(-2)) && yr(n);
      if (!known(a) || !known(b)) return true;
    }
    return false;
  }

  // ------------------------------------------------------------ annonces hors sujet pour un jeu
  // Vêtements, cartes Pokémon, peluches… (Vinted renvoie beaucoup de produits dérivés), accessoires, boîtes vides, HS, copies.
  const MERCH = new RegExp('\\b(' + ['t ?shirt', 'tee ?shirt', 'sweat ?shirt', 'sweat', 'hoodie', 'pull', 'veste', 'blouson', 'casquette', 'bonnet', 'echarpe', 'chaussettes?',
    'pyjama', 'maillot', 'jogging', 'legging', 'chemise', 'polo', 'robe', 'jupe', 'baskets?', 'chaussures?', 'chaussons?', 'taille (xxs|xs|s|m|l|xl|xxl|\\d{1,2}( ans)?)',
    'peluches?', 'doudou', 'plush', 'porte ?cles?', 'keychain', 'sac a dos', 'sac', 'cartable', 'trousse', 'mug', 'tasse', 'gourde', 'lampe', 'veilleuse', 'coussin', 'plaid',
    'couette', 'montre', 'bracelet', 'collier', 'pendentif', 'badges?', 'pins', 'stickers?', 'autocollants?', 'magnets?', 'jouets?', 'deguisement', 'costume',
    'blu ?ray', 'saison \\d+', 'cartes? pokemon', 'pokemon cartes?(?! de jeu| jeu| seule?)', 'boosters?',
    'display', 'etb', 'coffret dresseur', 'tcg', 'jcc', 'holo', 'reverse', 'psa \\d+', 'pca', 'gradee?', 'classeur', 'portfolio', 'sleeves?', 'figurines?', 'statuette',
    'hot ?wheels', 'bijoux?', 'bagues?', 'tome \\d+', 'raquettes?', 'puzzle \\d+', 'vinyle', 'casquettes?', 'porte ?clefs?',
    'lego(?= (pokemon|minecraft|mario|zelda|sonic|nes|gb)\\b)'].join('|') + ')\\b');
  // Livres, films… seulement si l'annonce ne cite aucune console (« DVD Harry Potter » ; mais « Wonderbook : Le Livre des Sorts PS3 », jeux PS2 sur DVD).
  const MERCH_NOPLAT = /\b(dvd|coffret dvd|livre(?! de la jungle)|roman|film|manga|bd|cahier|calendrier|buch|libro|book|vhs|k7)\b/;
  const GAME_ACC = /\b(joycon|cables?|chargeurs?|dock|housses?|sacoche|pochette(?! (carton|cartonnee|d origine))|casques?|stylets?|micros?|microphones?|guitare|batterie|camera|eye ?toy|zapper|pistolet|carte memoire|memory card|capteur|alimentation|adaptateur|coques?|grip|pokeball|poke ball plus|protection ecran)\b/;
  const EMPTY = /\b(boite seule|boitier seul|(boite|boitier)( \w+){0,8} sans (les? )?(jeu|cd|disque|umd|cartouche)|sans (le )?jeu|boite uniquement|boitier uniquement|empty box|box only|case only|solo custodia|solo scatola|solo caja|caja vacia|nur ovp|nur hulle|leerhulle|leere hulle)\b/;
  const BROKEN = /\b(defectueux|defectueuse|ne fonctionne pas|ne marche pas|ne se lance pas|ne lit pas|non fonctionnel|a reparer|en panne)\b/;
  const FAKE = /\b(repro|mod|moddee?|romhack|hack rom|reproduction|contrefacon|fausse cartouche|faux|fausse|bootleg|fake|copie)\b/;
  // Pas de jeu dans le colis : code, clé, compte, monnaie du jeu, extension. « avec code VIP », « code non utilisé » restent.
  const DIGITAL = /^(code|cle|compte|dlc|pass|carte prepayee)\b|\bcode$|\bcode (de |d )?(telechargement|activation|numerique|digital|dlc|psn|steam|eshop)\b|\bdematerialise\w*|\b(version|jeu|edition|format) (digitale?|numerique)\b|\bcarte prepayee\b|\b(season|expansion|battle) pass\b|\bcompte (psn|steam|ps ?\d|xbox|nintendo|epic)\b|\bmillions?\b/;
  const DEMO = /\b(demo|disque de demo|version demo)\b/;
  // Consoles que l'appli ne cote pas : « Halo Combat Evolved PC » n'est pas le jeu Xbox.
  const OTHER_PLAT = /\b(pc|cd rom|steam|mac|amiga|amstrad|commodore|atari (2600|7800|st|jaguar|lynx)|neo ?geo|pc engine|mega cd|32x|virtual boy|3do|android|ipad|iphone)\b/;
  // Taille de vêtement donnée par Vinted (size_title) : ce n'est pas un jeu.
  const SIZE = /^(xxs|xs|s|m|l|xl|xxl|xxxl|\d?xl|\d{2}|\d{2} ?[/-] ?\d{2}|t ?\d{1,2}|\d{1,2} ans|\d{1,2} mois|eu ?\d{2}|w\d{2}.*)$/i;
  // Deux jeux vendus ensemble avec « et » ou « & » (« Mario Kart 8 Deluxe et Zelda Switch »), v44. On coupe le titre à chaque
  // « et » / « & » ; si un morceau contient déjà tout le nom cherché et qu'un autre nomme un autre jeu (2 mots, ou un jeu très
  // connu, ou un autre numéro), c'est un lot. « Ratchet & Clank », « Mario & Sonic », « La princesse et la grenouille » :
  // le nom prend tous les morceaux, il ne reste rien en plus.
  const PAIR_NOISE = new Set(('teste testee testes testees fonctionnel fonctionnelle fonctionne propre rapide envoi envoie expedition soigne soignee main propres remise possible livraison livre offert offerte offerts protege protection emballage emballe ' +
    'nickel parfait parfaite impeccable comme facture garantie garanti original originale originaux authentique officiel prix ferme negociable boitier boite boites jaquette jaquettes notice notices manuel carte cartes code point points vip poster map plan livret ' +
    'complet complete rare collector steelbook francais anglais multi langue langues nouveau jamais ouvert ouverte ouverts utilise utilisee joue jouee peu bien super top cd dvd disque disques cartouche cartouches jeu jeux console switch envoyer envoye suivi suivie ' +
    'mondial relay remis entier entiere soin petit petite prevoir voir photo photos plus son sa ses tout toute tous dans plastique origine etui fourni fournis inclus incluse').split(' '));
  const FAMOUS = new Set(('minecraft fortnite fifa zelda splatoon tetris pokemon mario kirby sonic metroid pikmin bayonetta overwatch skyrim fallout cyberpunk uncharted battlefield tekken naruto crash spyro rayman spiderman ' +
    'sekiro bloodborne persona yakuza shinobi shenmue bioshock borderlands xenoblade onimusha okami killzone resistance ratchet daxter wolfenstein burnout forza halo starfield hogwarts returnal nintendogs layton wario yoshi').split(' '));
  // Mots de vendeur, d'éditeur et d'état, en plus de PAIR_NOISE : ils ne nomment jamais un autre jeu.
  const SELL = new Set([...PAIR_NOISE, ...('vend vends vendu vente achat acheter achete lien annonce annonces lire description desc jamais servi utilise neufs etat etats bonne bons excellent excellente propres correct correcte usure usage rayure rayures raye micro ' +
    'part partie episode volume chapitre pochette fourreau seul seule seuls seules umd vrac carton cartonnee fah frg fra noe eur ukv sms gc tres super state rares dispo disponible serie console compatible retrogaming version origine boitiers livrets cadeaux pile sauvegarde sauvegardes save garantis vintage retro ancien ancienne culte mythique collection collectionneur gaming gamer geek enfant enfants noel cadeau idee ideal ideale port frais compris gratuit mondialrelay colissimo poste ' +
    'rapidement soigneux soignes euro euros eur ttbe tbo abe tresbon playstations konami capcom ubisoft atari namco bandai square enix eidos bethesda rockstar activision thq acclaim infogrames blizzard warner koei tecmo electronic arts sports ' +
    'disney pixar marvel dreamworks lucasarts microids nacon focus hedgehog dragon bandicoot francophone langue textes audio multilingue edition selects select choix joueurs joueur classics hits platinum platine essentials bestseller greatest ' +
    'usato perfetto ottimo ottime condizioni buone nuovo come buen estado nuevo perfecto usado sehr gut zustand gebraucht neu anleitung werkt goed staat used good very excellent condition tested working great disc cartridge ' +
    'ses mes leur leurs son sur dans chez deux trois quatre region zone free europeen europeenne europe eur boxart arcade action course combat plateforme sport rpg aventure').split(' ').map(foldWord), ...PAIR_NOISE].map((w) => w));
  // Mot inconnu collé au nom du jeu : « Doom Eternal », « Tetris Attack », « Elden Ring Nightreign », « Deca Sports ». Souvent un autre jeu de la série,
  // parfois le vrai sous-titre : c'est lot.js (sift) qui tranche en regardant les autres annonces. Rend ce mot, ou null.
  // Recherche avec numéro (« Uncharted 2 ») : « Among Thieves » est le sous-titre du même jeu, on ne regarde que « … Edition ».
  const HWORD = ['switch', 'nintendo', 'playstation', 'gamecube', 'gameboy', 'dreamcast', 'megadrive', 'advance', 'color']; // « swicth »
  function subtitle(qa, ta, noise) {
    const s = ta.seq, mine = (w) => qa.names.some((q) => near(q, w));
    let a = -1, b = -1;
    for (let i = 0; i < s.length; i++) if (mine(s[i])) { if (a < 0) a = i; b = i; }
    if (a < 0) return null;
    const odd = (w) => w && !HWORD.some((h) => near(h, w)) && !ta.plats.includes(w) && !/\d/.test(w) && (w.length > 2 || w === 'dx' || w === 'vr') && !SELL.has(w) && !noise.has(w) && !MNOISE.has(w);
    const skip = (w) => w && !ta.plats.includes(w) && (noise.has(w) && !/^(jeu|jeux|pal)$/.test(w) || MNOISE.has(w));
    let j = b + 1; while (skip(s[j])) j++;
    if (odd(s[j]) && (!qa.nums.length || s.slice(j, j + 4).includes('edition'))) return s[j];
    let i = a - 1; while (skip(s[i])) i--;
    if (odd(s[i])) return s[i];
    const num = s.findIndex((w) => qa.nums.includes(w)); // « Donkey Kong Country 2 Diddy's Kong Quest » : après le numéro, c'est le sous-titre
    for (i = a + 1; i < (num > a ? num : b); i++) if (!mine(s[i]) && odd(s[i])) return s[i]; // « Wario Land Super Mario Land 3 »
    return null;
  }
  // Mots du titre qui ne sont ni dans la recherche, ni du vocabulaire de vendeur.
  const strangers = (qa, ta) => ta.names.filter((w) => !/\d/.test(w) && w.length > 2 && !SELL.has(w) && !qa.names.some((q) => near(q, w)));
  function pair(qa, title, canon, plats, noise) {
    const raw = String(title || '');
    if (!/\bet\b|[&+]|\band\b| \/ /i.test(raw)) return false;
    const cut = raw.split(/(\s+et\s+|\s*[&+]\s*|\s+and\s+|\s+\/\s+)/i), parts = [], weak = [];
    for (let i = 0; i < cut.length; i += 2) { parts.push(analyze(canon(cut[i]), plats, noise)); weak.push(cut[i - 1] !== undefined && cut[i - 1].includes('/')); }
    if (parts.length < 2 || !qa.names.length) return false;
    // Plus petite suite de morceaux qui contient tout le nom (« Ratchet » + « Clank PS4 ») : les autres sont en plus.
    const has = (a, b) => qa.names.every((w) => parts.slice(a, b).some((p) => p.names.some((x) => x === w || near(w, x))));
    let from = -1, to = -1;
    for (let len = 1; len < parts.length && from < 0; len++) for (let a = 0; a + len <= parts.length; a++) if (has(a, a + len)) { from = a; to = a + len; break; }
    if (from < 0) return false;
    return parts.some((p, k) => (k < from || k >= to) && otherGame(qa, p, k < from ? weak[from] : weak[k]));
  }
  function offTopic(qc, ct, item, titlePlats) {
    const m = (re, t = ct) => { const x = t.match(re); return x && !qc.includes(x[0]) ? x[0] : null; };
    if (m(MERCH) || (!titlePlats.length && m(MERCH_NOPLAT)) || (item && item.size && SIZE.test(String(item.size).trim()))) return 'produit dérivé';
    if (m(EMPTY) || (!titlePlats.length && m(/\bsteelbook\b/))) return 'boîte seule'; // steelbook sans console citée = le boîtier seul
    if (m(BROKEN)) return 'HS';
    if (m(FAKE)) return 'copie';
    if (m(DIGITAL)) return 'code ou compte';
    if (m(DEMO)) return 'démo';
    if (!titlePlats.length && m(OTHER_PLAT)) return 'autre console';
    if (m(GAME_ACC, ct.replace(/\bsans (les? |la |l )?\w+/g, ' '))) return 'accessoire / console';
    return null;
  }

  // ------------------------------------------------------------ texte envoyé aux sites
  // Mots d'état tapés dans la recherche (« complet », « jeu seul »…) : l'état est choisi à part et filtré sur nos annonces ;
  // demandés au site, ils lui font écarter les annonces qui ne les écrivent pas.
  const COND_WORDS = [['tres', 'bon', 'etat'], ['bon', 'etat'], ['comme', 'neuf'], ['jeu', 'seul'], ['cartouche', 'seule'], ['sans', 'boite'], ['sans', 'notice'],
    ['sous', 'blister'], ['en', 'boite'], ['avec', 'notice'], ['boite', 'et', 'notice'], ['boite', '+', 'notice'], ['version', 'francaise'],
    ['complet'], ['complete'], ['cib'], ['loose'], ['neuf'], ['neuve'], ['scelle'], ['scellee'], ['blister'], ['tbe'], ['occasion'], ['pal'], ['vf'], ['fra'], ['fr'],
    ['notice'], ['boite'], ['boitier'], ['manuel'], ['cartouche'], ['seul'], ['seule']];
  const fw = (w) => fold(w).replace(/[^a-z0-9+]+/g, '');
  // « Nintendogs Labrador et ses amis » : « et ses amis » est commun à toute la série, il cachait la race (v45).
  // Mentions de collection qui ne font pas partie du nom du jeu : « Nouvelle façon de jouer ! » / « New Play Control! »
  // (rééditions Wii de jeux GameCube). Peu de vendeurs les écrivent : les exiger écartait la plupart des annonces
  // (« Pikmin 2 Wii ») et ne gardait que les plus chères. Retirées de la recherche et de la comparaison des titres.
  const LABEL = /(?:^|\s)(?:nouvelle\s+fa[cç]on\s+de\s+jouer|new\s+play\s+control|(?:et|&)\s+ses\s+(?:nouveaux\s+)?amis|(?:&|and)\s+(?:new\s+)?friends)\s*!?(?=\s|$)/gi;
  function stripLabel(q) {
    const s = String(q || '');
    const out = s.replace(LABEL, ' ').replace(/\s+/g, ' ').trim();
    return out.length >= 2 ? out : s.trim();
  }
  // Mot d'état qui fait partie du nom : un mot du nom avant ET après (« Layton et la Boîte de Pandore », « The Complete Saga »). Avant v45, la recherche
  // partait sans ce mot (« et la de Pandore »).
  const STATE1 = new Set(['boite', 'complet', 'complete', 'seul', 'seule', 'neuf', 'neuve', 'cartouche', 'manuel']), CW = new Set(COND_WORDS.flat());
  function inName(w, i, p) {
    const L = lot();
    if (p.length > 1 || !STATE1.has(p[0]) || !L) return false;
    const named = (a) => L.nameToks(a.join(' ')).some((x) => !CW.has(x) && !SELL.has(x));
    return named(w.slice(0, i)) && named(w.slice(i + 1));
  }
  function stripCond(q) {
    const w = String(q || '').split(/\s+/).filter(Boolean), f = w.map(fw), drop = new Array(w.length).fill(false);
    for (let i = 0; i < w.length; i++) {
      for (const p of COND_WORDS) if (p.every((x, k) => f[i + k] === x) && !inName(w, i, p)) { for (let k = 0; k < p.length; k++) drop[i + k] = true; break; }
    }
    const out = w.filter((_, i) => !drop[i] && f[i] !== '').join(' ');
    return out.length >= 3 ? out : String(q || '').trim();
  }
  // Vocabulaire des noms de jeux (pour corriger « Minceaft » → « minecraft » avant d'interroger les sites).
  const LEX = (`minecraft mario kart zelda pokemon sonic crash bandicoot spyro rayman lapin cretin rabbid donkey kong country returns tropical freeze kirby yoshi luigi mansion
    wario ware peach bowser toad party galaxy odyssey sunshine wonder world land bros super smash ultimate brawl melee metroid prime fusion dread samus fire emblem xenoblade
    chronicles splatoon pikmin animal crossing horizons leaf wild city folk nintendogs brain training kawashima professor professeur layton etrange village pandore
    destin perdu spectre miracle masque inazuma eleven tennis golf olympic olympique jeux sports resort fit party just dance sing star singstar guitar hero rock band buzz
    pokemon noire blanche black white platine platinum diamant diamond perle pearl rubis ruby saphir sapphire emeraude emerald rouge jaune bleu cristal argent heartgold soulsilver
    soleil lune epee bouclier ecarlate violet arceus legends legende pikachu evoli eevee donjon mystere mystery dungeon ranger stadium colosseum snap
    twilight princess ocarina majora skyward sword breath tears kingdom link awakening minish phantom hourglass spirit tracks between worlds echoes wisdom hyrule warriors
    final fantasy kingdom hearts dragon quest ball budokai tenkaichi sparking xenoverse naruto storm ninja bleach piece warriors persona yakuza tekken soul calibur street fighter
    mortal kombat resident evil silent hill metal gear solid snake devil cry bayonetta god war ragnarok ascension uncharted last thief ratchet clank jak daxter sly cooper
    gran turismo horizon zero dawn forbidden ghost tsushima spider miles morales marvel avengers batman arkham asylum knight lego star wars harry potter indiana jones
    pirates caraibes lord rings seigneur anneaux hobbit grand theft auto vice san andreas liberty red dead redemption call duty black ops modern warfare ghosts infinite
    battlefield fifa football manager pro evolution soccer nba madden need speed burnout forza motorsport halo gears fable assassin creed unity origins odyssey valhalla
    syndicate brotherhood revelations far cry watch dogs tom clancy rainbow six splinter cell ghost recon division prince persia witcher wild hunt cyberpunk elden ring dark
    souls bloodborne sekiro skyrim elder scrolls oblivion fallout bioshock borderlands destiny overwatch fortnite rocket league overcooked crew cars toy story disney pixar
    frozen reine neiges roi lion nemo indestructibles incredibles shrek simpson schtroumpf smurf bob eponge spongebob tintin asterix obelix lucky luke titeuf
    detroit become human heavy rain beyond until days gone death stranding bloodborne demon returnal ratchet astro bot sackboy little big planet tearaway
    sims animaux cie cooking mama imagine petz babyz dogz catz horse haven equestrian ultimate deluxe edition collection remastered remake definitive complete trilogy
    chapter episode origins generations colours colors unleashed adventure heroes riders forces mania frontiers shadow knuckles tails amy
    pac man mega bomberman tetris puyo street rage golden axe streets outrun virtua cop fighter jet radio shenmue phantasy crazy taxi
    goldeneye perfect dark banjo kazooie tooie conker diddy blast corps wave race excitebike punch out duck hunt castlevania contra ninja gaiden bomberman
    moon castle crash team racing nitro fueled spyro reignited sane trilogy medievil ape escape gex klonoa wipeout twisted metal syphon filter parasite eve
    chrono trigger cross secret mana tales symphonia vesperia berseria arise graces abyss xillia zestiria star ocean valkyrie profile suikoden breath fire wild arms
    ace attorney phoenix wright okami viewtiful onimusha dino crisis monster hunter rise world stories capcom
    pikmin captain toad treasure tracker paper origami thousand door color splash sticker luigi dream team superstar saga partners bowser inside story
    advance wars fire emblem three houses engage awakening fates echoes radiant dawn path radiance kid icarus uprising star fox assault zero command
    animal crossing new leaf happy home designer amiibo festival wild world
    switch nintendo playstation xbox series wii gamecube game boy advance color portable vita psp dreamcast saturn mega drive megadrive master system genesis
    lot lots jeu jeux video console manette nunchuk wiimote volant pack bundle collector limitee limited steelbook essentials classics selects
    complet complete notice boite boitier cartouche disque neuf neuve scelle blister occasion seul seule manuel etat tres bon sans avec version francaise francais
    edition vendu vends cartes carte`).split(/\s+/).filter(Boolean);
  // Vrais mots de noms de jeux tout proches d'un mot du vocabulaire (« Rogue » / rouge, « Hollow » / hallow, « Valkyria » / valkyrie) :
  // jamais corrigés. Relevés sur les ~34 000 noms de l'eShop France (titledb) : test/gen_protect.js.
  let PROTECT = new Set(`
    advanced adventurer adventurers apple astor aventurier bandle blaster breathe buncle cattle center chronos classix coliseum collecte collective
    colossus commande commando compete completely complex complots connection cooler copper county couper crate cretan crossline cruising crysis crystar
    cyberfunk cychronicle darknesss designed dessin dexter diabolic dragoon duckness edicion editon edtion edtition elevee embleme escaped escapee
    essentiel etincelante evoluzione exploded explodes explore fantasm festives fighterz fitter foosball forgotton franchise freezer frontiere gaem
    galaxyx garden godfeather harlow hermitage hollow hunted hunterx incredibly insanity jungler kanashimi landon liberte loin maiden manage manual marcel
    matter medieval meel megalan mister moderne monstre myastere naruko novice odissey olympia onnamusha origine overclocked paradise parent patter persha
    persian person personal phantasia phantasma pionnier pirated planes planeta planete plante plortable poisoned porter poster princesses prisonela
    prisonniere processor rabbit racine racket reception remaster report rescube residence returned revolution rogue romastered satura scarlett sclash
    selest sign singular sinister smashers solver sorceress sorciere sparkling speaking splashy splatter splintered splitter sprinters standing starring
    starting starving stitch suelle sunshore supercar supermart superstore switchy swtich symphonie symphony systeme there tracer trackher trapping
    tropicale tropicalia trucker twister unbound valkyria versione villager violett virtual virtue volante voyager wander warface warriorb watcher weight
    winner witches`.split(/\s+/).filter(Boolean));
  let LEXS = null;
  function lexicon() {
    if (LEXS) return LEXS;
    const s = new Set();
    const add = (w) => { for (const x of fold(w).split(/[^a-z0-9]+/)) if (x.length >= 3 && !/\d/.test(x)) s.add(foldWord(x)); };
    LEX.forEach(add);
    for (const r of [...ABBR, ...PK, ...TR]) if (!r.foreign) { r.from.forEach(add); r.to.forEach(add); add(r.en); } // noms IT/ES/DE : jamais proposés
    try { for (const c of root.VH.catalog.consoles) for (const g of c.games) add(g.name + ' ' + (g.s || '') + ' ' + g.q); } catch (_) {}
    const byFirst = new Map();
    for (const w of s) { if (!byFirst.has(w[0])) byFirst.set(w[0], []); byFirst.get(w[0]).push(w); }
    return (LEXS = { s, byFirst });
  }
  // Corrige une faute de frappe dans un mot du nom (mot inconnu, un seul mot connu tout proche). → { q, fixed: [[faute, mot]] }
  const FIXED = new Map(); // appelé à chaque rendu de l'onglet Prix : résultat gardé
  function fix(q) {
    const key = String(q || '');
    if (FIXED.has(key)) return FIXED.get(key);
    const r = fixNow(key);
    if (FIXED.size > 300) FIXED.clear();
    FIXED.set(key, r);
    return r;
  }
  function fixNow(q) {
    const L = lexicon(), fixed = [];
    const out = String(q || '').split(/\s+/).filter(Boolean).map((word) => {
      const f = fold(word);
      if (f.length < 4 || /[^a-z]/.test(f) || L.s.has(foldWord(f)) || L.s.has(f) || PROTECT.has(f)) return word;
      let best = null, bd = 9, tie = false;
      for (const c of L.byFirst.get(f[0]) || []) {
        if (!nearFix(f, c)) continue;
        const d = dist(f, c, 2);
        if (d < bd) { bd = d; best = c; tie = false; } else if (d === bd) tie = true;
      }
      if (!best || tie) return word;
      fixed.push([word, best]);
      return best;
    });
    return { q: out.join(' '), fixed };
  }
  // PriceCharting est en anglais : noms français traduits, abréviations développées, mots de liaison français retirés.
  const FR_SMALL = new Set('le la les l de du des d et un une au aux en sur pour avec contre version jeu jeux video'.split(' '));
  function toEnglish(q) {
    let orig = fold(q).replace(/[’'`´]/g, ' ').replace(/[^a-z0-9+ ]+/g, ' ').split(' ').filter(Boolean);
    const step = (tb, fuzzy) => {
      const tok = orig.map(foldWord);
      orig = apply(tok, tb, { has: new Set(tok), fuzzy, orig, out: (r) => r.en.split(' ') });
    };
    step(C_ABBR, false);
    if (orig.includes('pokemon')) step(C_PK, true);
    step(C_TR, false);
    return orig.filter((w) => !FR_SMALL.has(w)).join(' ');
  }
  // Texte de recherche pour un site. Jeu vidéo (la recherche cite une console) : faute de frappe corrigée, mots d'état retirés,
  // et en anglais pour PriceCharting. Autre article : inchangé (déjà réduit par normQuery).
  function forSource(id, q) {
    const raw = String(q || '').trim();
    const L = lot();
    if (!L || !L.platformOf(raw).length) return raw;
    let t = stripLabel(stripCond(fix(raw).q));
    if (!L.platformOf(t).length) t = raw;
    if (id === 'pricecharting') t = toEnglish(t) || t;
    return t;
  }

  // Mesures (test/stress_names.js) : remplacer la liste protégée par une autre.
  const setProtect = (words) => { PROTECT = new Set(words); FIXED.clear(); };
  const api = { pair, several, subtitle, strangers, glue, analyze, near, dist, foldWord, otherVersion, spinOff, optional, sequel, bundle, offTopic, fix, stripCond, stripLabel, toEnglish, forSource, setProtect, ONE_LANG };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).query = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

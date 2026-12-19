// Lance tous les tests tests/t_*.js l'un après l'autre.
// Un test échoue s'il sort avec une erreur ou s'il affiche « ÉCHEC » / « échec(s) ».
// Pour ajouter un test : créer tests/t_xxx.js, sans toucher à package.json.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const only = process.argv.slice(2);
const files = fs.readdirSync(__dirname)
  .filter((f) => /^t_.*\.js$/.test(f))
  .filter((f) => !only.length || only.some((o) => f.includes(o)))
  .sort();
let bad = [];
for (const f of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8', timeout: 10 * 60000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const failed = r.status !== 0 || /ÉCHEC|\d+ échec\(s\)/.test(out);
  console.log(`${failed ? 'ÉCHEC' : 'ok  '} ${f} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  if (failed) {
    bad.push(f);
    console.log(out.split('\n').filter((l) => /ÉCHEC|échec|Error|assert/i.test(l) && !/Not implemented/.test(l)).slice(0, 15).map((l) => '    ' + l).join('\n'));
  }
}
console.log(bad.length ? `${bad.length} fichier(s) en échec : ${bad.join(', ')}` : `tout est bon (${files.length} fichiers)`);
process.exit(bad.length ? 1 : 0);

# Cote

Appli Android (WebView) pour coter les jeux vidéo, les lots et, depuis la v32, tout le catalogue Vinted (vêtements, high-tech…). Package `com.niclaw.cote`. Version de ce dépôt : **v38**.

## Contenu

- `app/assets/` : toute l'appli (HTML + JS). C'est ici qu'on modifie presque tout.
  - `index.html` : interface (onglets Prix, Lot, Stock, Catalogue, Mes cotes, Recherche, Radar).
  - `app.js` : cœur de l'appli, onglet Prix (jeux vidéo), appels au pont Android.
  - `parse.js`, `query.js`, `stats.js`, `cotes.js` : lecture des annonces, requêtes, calcul des cotes de jeux.
  - `lot.js`, `lotapp.js`, `lotplan.js` : estimation des lots.
  - `stock.js`, `stockapp.js` : stock et bénéfices.
  - `catalog.js`, `catapp.js`, `mescotes.js`, `mescotesapp.js` : catalogue consoles et Mes cotes.
  - `vsearch.js`, `vparse.js`, `radar.js`, `radarapp.js` : recherche Vinted et radar.
  - `estim.js`, `estimapp.js`, `brands.js`, `calib.js`, `ai.js` : estimateur « Tout Vinted » (photo, texte, lien), reconnaissance IA (Gemini / Claude), marques, calibration.
  - `fonts/` : polices Barlow (licence OFL).
- `android/` : partie Android décompilée avec apktool 3.0.3 (`AndroidManifest.xml`, `res/`, `smali/`). La `MainActivity` et ses ponts JS (`Native`, Vinted, sélecteur de photo) sont dans `smali/com/niclaw/cote/`.
- `tools/build_apk.py` : reconstruit l'APK en remplaçant les assets, aligne et signe (signature v2).

## Construire l'APK

```
python3 tools/build_apk.py Cote-Vinted-v38.apk app/assets Cote-Vinted-v39.apk <dossier_clé>
```

Le premier argument est une APK existante : on garde sa partie Android et on remplace seulement `assets/`.

**Clé de signature** : elle n'est pas dans ce dépôt et ne doit jamais y être (`.gitignore` bloque `*.pem`, `*.der`, `*.p12`). Pour installer une nouvelle version par-dessus l'ancienne sans perdre les données (cotes, stock, Mes cotes), il faut signer avec la même clé. Si le dossier de clé est vide, le script en crée une nouvelle. Android refusera alors la mise à jour, et désinstaller l'appli efface ses données.

## Données de l'utilisateur

Tout est stocké dans le `localStorage` de la WebView. Clés à ne jamais casser : `cotes`, `mescotes`, `stock`, `flash`, `cotesV`, et les préfixes `ct:`, `vt:`, `vg:`.

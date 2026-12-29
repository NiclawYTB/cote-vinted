# Cote

Appli Android (WebView) pour coter les jeux vidéo, les lots et, depuis la v32, tout le catalogue Vinted (vêtements, high-tech…). Package `com.niclaw.cote`. Version de ce dépôt : **v45**.

## Contenu

- `app/assets/` : toute l'appli (HTML + JS). C'est ici qu'on modifie presque tout.
  - `index.html` : interface (onglets Prix, Lot, Stock, Catalogue, Mes cotes, Recherche, Radar).
  - `app.js` : cœur de l'appli, onglet Prix (jeux vidéo), appels au pont Android.
  - `parse.js`, `query.js`, `stats.js`, `cotes.js` : lecture des annonces, requêtes, calcul des cotes de jeux.
  - `lot.js`, `lotapp.js`, `lotplan.js` : estimation des lots.
  - `lotcalc.js` : lecture de la liste du lot (quantités, boîtes étrangères), prix final, copies, derniers lots.
  - `guide.js`, `guideapp.js` : guide de prix importé par l'utilisateur, utilisé dans Prix et Lot.
  - `stock.js`, `stockapp.js`, `vente.js`, `annonce.js` : stock, bénéfices, ventes groupées, annonces prêtes à coller.
  - `catalog.js`, `catapp.js`, `mescotes.js`, `mescotesapp.js` : catalogue consoles et Mes cotes.
  - `vsearch.js`, `vparse.js`, `radar.js`, `radarapp.js` : recherche Vinted et radar.
  - `filtres.js` : mots interdits de base et catégories ; `sauvegarde.js` : sauvegarde complète.
  - `estim.js`, `estimapp.js`, `brands.js`, `calib.js`, `ai.js` : estimateur « Tout Vinted » (photo, texte, lien), reconnaissance IA (Gemini / Claude), marques, calibration.
  - `fonts/` : polices Barlow (licence OFL).
- `android/` : partie Android décompilée avec apktool 3.0.3 (`AndroidManifest.xml`, `res/`, `smali/`, numéro de version dans `apktool.yml`). La `MainActivity` et ses ponts JS (`Native`, Vinted, sélecteur de photo) sont dans `smali/com/niclaw/cote/`.
- `tools/build_apk.py` : reconstruit l'APK en remplaçant les assets, aligne et signe (signature v2).

## Construire l'APK

Il faut Python 3 avec `cryptography`, Java 17+ et [apktool](https://apktool.org) 3.x, plus la clé `cote-release.p12` (jamais dans ce dépôt).

```
# 1. Numéro de version +1 dans android/apktool.yml (versionCode et versionName, ex. 45 → 46)
# 2. Partie Android
java -jar apktool.jar b -f android -o /tmp/base.apk   # -f : sinon l'ancien numéro de version peut rester en cache
# 3. Assets + alignement + signature (la clé est lue dans cote-release.p12, mot de passe « cotevinted »
#    ou variable COTE_KEY_PASS)
python3 tools/build_apk.py /tmp/base.apk app/assets Cote-Vinted-v46.apk <dossier_contenant_cote-release.p12>
```

Le script affiche l'empreinte du certificat. Elle doit être `3a67abb2110ff9de2f7af9d284f2e26590ca1c19ea1546c1474472a4d6f83f33` (clé utilisée depuis la v39) : sinon, l'APK ne s'installera pas par-dessus la version du téléphone. Sans clé, le script s'arrête. `--new-key` en crée une nouvelle, mais il faudra alors désinstaller l'appli, ce qui efface ses données : à ne jamais faire sans sauvegarde.

`releases/` garde la dernière APK stable (v41).

## Données de l'utilisateur

Tout est stocké dans le `localStorage` de la WebView. Clés à ne jamais casser : `cotes`, `mescotes`, `stock`, `flash`, `cotesV`, et les préfixes `ct:`, `vt:`, `vg:`.

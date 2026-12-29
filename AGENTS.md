# Consignes pour les agents qui travaillent sur Cote

Lis `README.md` d'abord : il décrit chaque fichier.

## Règles absolues

1. **Ne jamais casser les données de l'utilisateur.** Tout est dans le `localStorage` de la WebView. Ne renomme pas, ne vide pas et ne change pas le format de ces clés : `cotes`, `mescotes`, `stock`, `flash`, `cotesV`, ni les préfixes `ct:`, `vt:`, `vg:`. Les nouvelles fonctions utilisent de nouvelles clés. Les tests vérifient que ces clés restent identiques.
2. **Ne jamais committer de clé de signature ni de clé d'API** (`*.pem`, `*.p12`, `*.der`, clés Gemini/Claude). Le `.gitignore` les bloque, ne le contourne pas.
3. **Pas de nouvelles requêtes automatiques vers Vinted.** Le compte Vinted de l'utilisateur a reçu un avertissement pour activité automatisée. N'ajoute pas de recherches en arrière-plan, de pages supplémentaires ou de radar plus fréquent, et ne cherche pas à rendre les requêtes indétectables. Tout ce qui réduit le nombre de requêtes est bienvenu. Depuis la v41 : radar seulement à la main (1 recherche par minute au plus, aucun service en arrière-plan), une requête Vinted à la fois espacée de 1,5 s, cote d'un jeu gardée 24 h, Tout Vinted limité à la page 1 et une recherche élargie. `tests/t_requests.js` vérifie ces limites : ne les relâche pas.
4. **Ne pas toucher à `android/`** sauf demande explicite. Seule exception : augmenter `versionCode` et `versionName` dans `android/apktool.yml` avant chaque build (voir README, « Construire l'APK »).
5. Le JS tourne dans une WebView Android : pas de modules ES, pas de dépendances externes, pas de build. Les fichiers sont chargés par des `<script>` dans `index.html`, dans un ordre qui compte (`brands.js` avant `estim.js`, `calib.js` avant `estimapp.js`).
6. Les textes affichés sont en français, simples, sans jargon.

## Tester

```
npm install
npm test
```

`npm test` lance automatiquement tous les fichiers `tests/t_*.js` (voir `tests/run.js`) : pour ajouter un test, crée `tests/t_xxx.js`, **ne modifie pas `package.json`**. Tout doit finir par `tout est bon`. Les tests simulent les annonces Vinted et l'IA (aucun accès réseau). Ajoute un test pour chaque nouvelle fonction.

**Lance `npm test` avant d'ouvrir ou de mettre à jour une PR, et colle le résultat dans sa description.** Une PR dont les tests n'ont pas été lancés n'est pas relue. `tests/t_jeux.js` et `tests/JEUX_BASELINE.md` sont la référence de la cote jeux : si ta PR change un résultat, mets à jour la référence et explique pourquoi c'est mieux.

## Travailler à plusieurs

- Une branche par tâche (`feat/mots-exclus`, `fix/...`), une pull request vers `main`, tests au vert avant de fusionner.
- Garde les changements petits et limités à leur sujet : plusieurs agents modifient souvent les mêmes gros fichiers (`estim.js`, `estimapp.js`, `app.js`).
- Dans la description de la PR, dis ce qui change pour l'utilisateur et quels fichiers sont touchés.

## Tâches ouvertes

- **Mots interdits et catégories (v44)** : `filtres.js` (fonctions pures) donne les mots de base selon la catégorie et la console cherchée. Dans Prix › Jeux vidéo, c'est le moteur (`lot.js`) qui écarte, partout pareil ; la croix enlève le mot des titres pendant le calcul (`L.withStrip`), sinon Prix et Lot donneraient deux cotes. Clés : `exclOff` (mots remis), `excl` (mes mots, jeux), `exclT` (mes mots, Tout Vinted). Aucune requête ajoutée.
- **Sauvegarde (v44)** : `sauvegarde.js` copie stock, mescotes, flash et réglages. Toute nouvelle donnée saisie par l'utilisateur doit y être ajoutée. Jamais la clé IA.
- **Âge des annonces** : branché dans le prix depuis la v41 (`ageAdjust` dans `lot.js` : demi-vie 45 jours, au moins 60 % d'annonces datées, résultat borné entre Q1 et Q3, médiane simple gardée dans `medRaw` et affichée). Les dates viennent du timestamp des photos Vinted : à confirmer sur de vraies annonces.
- **Moteur statistique** : `strictStats` joint les mesures de `S.robustStats` dans le champ `robust` (PR #7), sans changer le prix. Ne basculer le prix vers une autre méthode qu'avec une comparaison chiffrée sur de vraies annonces.
- **Ventes détectées** : un seul suivi, `vt:` / `vg:` dans `app.js`. Ne pas créer de second système (voir PR #1, fermée).
- **Précision sur les ventes réelles** : `gamecalib.js` (v41) compare la cote jeux au prix de vente des jeux du stock, affiche la précision dans l'onglet Stock et corrige la cote à partir de 5 ventes (facteur borné 0,8–1,2, historique `gc:hist`). Depuis la v44, le prix de vente n'est plus prérempli ; les ventes plus anciennes au prix exact de la cote restent douteuses.
- **v45** : `guide` (guide de prix, payant : jamais dans le dépôt), `mesprix`, `lotHist`, `lotRate`, `lotCut`, `lotOpt`, `annonce` sont les nouvelles clés. Dans Lot, `row.e` reste la cote de la version française et tout prix affiché ou additionné passe par `priced(row)` / `view()`. Un prix venu du guide, saisi à la main ou réduit porte `mine: 1` dans le stock et ne sert pas à mesurer la précision. `tests/t_banc_jeux.js` mesure le tri des annonces sur des titres simulés : ses taux ne doivent pas baisser. Accessoire écrit sans console (« Wiimote blanche ») : console déduite dans `platformOf`.
- **À faire** : langue de la boîte lue sur la photo par l'IA (`ai.js`) ; recoter dans Stock un jeu en boîte étrangère redonne le prix français ; `cardKey` (Mes cotes) confond Pokémon X et Y ; un seul mot « Broken » classe un jeu comme cassé.

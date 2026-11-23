# Traduction anglaise (passe 241) : preuves

Build `c01c3a3` + corrections de la passe, Chrome headless, Radeon 780M (GPU réel), 2026-11-22.

## 1. Balayage des écrans, deux langues, deux tailles (`node tools/i18n-balayage.mjs`)

38 écrans par langue et par taille : Duel standard (accueil, aide, options, nouvelle partie, rencontres, préparation, duel, menu,
options du duel, résultat, deck, collection), aventure (titre, nouvelle aventure, ville, bulle, dialogue, préparation du duel, duel,
résultat, foule, choix de la voie, confirmation, menu, chapitre II, journal, deck, collection, registre, Salle des Bannières,
engagement, Préparation du Récit guidé, titre avec reprise). Rapports : `balayage-1280.json`, `balayage-1920.json`.

| | 1280 × 720 | 1920 × 1080 |
|---|---|---|
| Français : DOM de chaque écran identique au build d'avant (sans `?lang=`, comme un joueur en QA) | 38 / 38 | 38 / 38 |
| Anglais : texte d'allure française | 0 | 0 |
| Anglais : étapes en échec, erreurs de console | 0, 0 | 0, 0 |
| Anglais : débordements qui n'existent pas en français | 0 | 0 |
| Anglais : textes identiques au français (relus : noms propres et mots communs aux deux langues) | 160 | 160 |

Les débordements listés (29 en français, 26 en anglais à 1280 ; 25 et 22 à 1920) sont les mêmes dans les deux langues : boutons dans des panneaux
défilants et noms de Signatures sur une ligne ; ils existaient avant la passe.

## 2. Parcours existants, en français (contrôles inchangés)

| Parcours | Résultat |
|---|---|
| `m10-aventure` (`qa:aventure`) | exit 0 |
| `m10e-ville` (`qa:vivante`) | 35 / 35 |
| `m14-recit-guide` | 45 / 45 |
| `m16-chasse` | 27 / 27 |
| `manette` | 34 / 34 |
| `protagoniste-aventure` | 9 / 9 |
| `m17-lecons` | 131 / 131 |
| `m18-tour` | 111 / 111 |
| `m10d-voies` (`qa:voies`) | 62 / 62 |
| `m10c-parcours` (`qa:maison`) | 29 / 29 |
| `qa-techniques` | 4 / 4 |
| `qa-product` | 9 parcours |
| `qa-browser` | 3 duels complets |

## 3. Les mêmes parcours en anglais (`LQV_LANG=en`, `tools/langue-qa.mjs`)

Chaque navigation reçoit `?lang=en` et tous les textes qui s'affichent sont relevés (`node tools/i18n-textes.mjs`). Des contrôles
des parcours attendent un libellé français (leurs intitulés le disent) : ils échouent en anglais sans que le jeu soit en cause ;
seuls les textes relevés comptent. Aucun texte français relevé, hors le message `<noscript>` de la page (visible sans JavaScript).

| Parcours | Textes distincts relevés | Contrôles |
|---|---|---|
| `m14-recit-guide` (du prologue au titre, Kaï K1 à K6, HUD et marche après le titre) | 747 | la trame va au bout ; seuls des contrôles de menu cherchent du français |
| `m11-cinematiques` | 317 | 24 / 28 |
| `m16-chasse` | 352 | 19 / 27 |
| `m17-lecons` | 1 332 | 127 / 131 |
| `m10e-ville` | 294 | 27 / 35 |
| `m11-vue` | 309 | 28 / 29 |
| `repere-objectif` | non relevé | 36 / 41 |
| `m10-championnat` | 533 | échecs de libellés (titre, proclamation) |
| `m10d-voies` | 1 450 | 51 / 62 |
| `m10c-parcours` | 865 | 25 / 29 |
| `m10-aventure` | 633 | échecs de libellés |
| `m12-activations` | 1 312 | 30 / 30 (ses temps forts sont calculés dans Node, en français : planche de l'outil) |
| `m14-preparation` | 46 | arrêt sur une attente de libellé |

Les rapports `artifacts/qa/**` suivis par git n'ont pas été remplacés par ces rejeux en anglais.

## 4. Tests

`npx vitest run` : tous verts (`test/i18n.test.ts` : mécanisme, clés présentes et sans orphelines, mêmes trous, aucun français
dans l'anglais, vocabulaire des règles, noms de lieux et de personnages, et un duel IA contre IA entier joué dans les deux langues
avec les mêmes commandes, événements, vainqueur et PV sur cinq graines).

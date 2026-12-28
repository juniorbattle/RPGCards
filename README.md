# Les Quatre Voies

RPG de cartes solo pour ordinateur, en français et en anglais. On incarne un duelliste sans famille ; après un premier duel public, quatre maisons
l'invitent, on choisit sa voie, on affronte cadets, bras droits et chefs, puis le Championnat. Le duel est un jeu de cartes tactique : posture secrète
(Assaut ou Garde), deux Secondaires de soutien, choix simultanés.

**Version 0.18.0** : le jeu est complet et en clôture vers la 1.0.0 (`docs/ETAT_PROJET_ET_LIMITES.md`).

- **Aventure** : une ville de nuit en six quartiers, menée par la carte de la ville (on choisit ses rivaux, quartier par quartier), du prologue au titre ; leçons jouables ; chasse aux cartes.
- **Duel standard** : duels libres et Tournoi du Quai, éditeur de deck, collection de 68 cartes, leçons (« Apprendre »).
- **Commandes** : souris, clavier ou manette. Le jeu mobile n'est pas prévu pour la 1.0.
- **Presque tout est dessiné, animé et joué par du code** : cartes, personnages du duel, lieux, bruitages, musique. Seules les images de la ville
  (personnages et décors) sont générées, tracées et approuvées une à une (ADR 027 et 028).

## Démarrer

Node 20 ou plus.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # typage puis construction dans dist/
npm run preview    # sert dist/ sur http://localhost:4173
npm run typecheck
npm test           # tests unitaires (moteur, visibilité, IA, aventure, traduction…)
```

L'adresse nue ouvre l'aventure ; le Duel standard s'ouvre par `?standard=1`. Tout est local : aucun compte, aucun réseau ; les
parties sont gardées dans le navigateur (`lqv.aventure`, `lqv.save`), avec une copie de secours.

## Règles

Règlement V3.0 (`source/`) et ses avenants approuvés (`contracts/02`, `07`, `08`, `09` ; `06` et `10` pour l'aventure) : étiquette `V3.0+delta-V3.4`. L'aide et les
leçons du jeu les expliquent.

## Paramètres d'adresse

Pour le joueur :

| Paramètre | Effet |
|---|---|
| `standard=1` / `aventure=1` | ouvre le Duel standard / l'aventure |
| `lang=fr\|en` | langue (l'emporte sur le réglage) |
| `tour=assiste\|classique` | affichage du tour de duel |
| `reducedMotion=1` | mouvement réduit |
| `qualite=auto\|fixe` | repli automatique de la qualité de la ville, ou rendu toujours complet |
| `relief=0`, `volume=0` | ville sans relief, ou sans volumes éclairés (comparaison) |
| `pace=normal\|fast\|instant`, `scale=1.2` | rythme de présentation, taille du texte |

Pour la vérification, `qa=1` ouvre les crochets de test (`window.__lqv`, `__lqvShell`, `__lqvAventure`) et rend l'affichage reproductible. **Avec `qa=1`, les
nouveautés restent coupées sans leur propre paramètre.** Les principaux :

| Paramètre (avec `qa=1`) | Effet |
|---|---|
| `tour=assiste`, `tenir=1`, `conseils=1`, `cine=1`, `vue=1`, `son=1`, `repere=1`, `choix=1`, `lecons=1`, `finale=1`, `grand=1`, `qualite=auto` | rétablit chacun un réglage normal d'un joueur |
| `seed=N`, `profileSeed=N`, `aiDelay=0` | tirage des duels, profil créé, délai du rival |
| `depart=III`, `recit=guide`, `famille=Ronce` | aventure ouverte à un chapitre, en Récit guidé, dans une famille |
| `carte=1` | en QA, le jeu du joueur : la carte (sans lui, `qa=1` garde l'ancien parcours à pied) |
| `autostart=1`, `scenario=…`, `rival=…`, `venue=salle\|rue\|bar\|arene` | duel direct, scénario préparé, rival et lieu imposés |
| `freeze=1`, `gallery=1`, `setup=1` | images figées, galerie des cartes, ancien écran de réglage |

`?ville=1` et `?musique=1` ouvrent les laboratoires de la ville et de la musique. Liste exacte : `src/app/params.ts` ; détail des paramètres de mesure :
`docs/historique/README_2026-12-22.md`.

## Vérifier

Les parcours au navigateur demandent un build et un Chrome local : `CHROMIUM_PATH=<Chrome>`, `LQV_GPU=1` pour la vraie carte graphique,
`LQV_CHROME_ARGS=--force_high_performance_gpu` pour la carte dédiée, `LQV_VP=1920x1080`, `LQV_PREVIEW_PORT=<port>` si plusieurs tournent.

| Commande | Ce qu'elle vérifie |
|---|---|
| `node tools/jalon-final.mjs` | la QA finale entière (voir l'en-tête du script) |
| `npm run qa:product`, `qa:browser`, `qa:techniques`, `qa:rc` | Duel standard : parcours complets, reprise, sauvegarde, secrets, lieux |
| `npm run qa:aventure`, `qa:maison`, `qa:voies`, `qa:championnat`, `qa:vivante`, `qa:vue` | aventure, du prologue au titre |
| `node tools/m19-carte-quai.mjs`, `m19-carte-recit.mjs` | la carte : le Quai, puis tout le récit |
| `npx tsx tools/m19-gardiens-mesure.ts [N]` | cartes gardées : mesure IA contre IA, avant et après |
| `node tools/m19-carte-joueur.mjs` | la carte aux réglages d'un joueur, duels joués pour de bon ; mémoire et fluidité |
| `node tools/m20-finale.mjs` | la fin d'un duel, filmée et mesurée : `LQV_ISSUE=defaite`, `LQV_CIBLE=chef-Cendre\|cadet-Cendre\|standard`, `LQV_FILM=0` |
| `node tools/m14-recit-guide.mjs`, `m14-preparation.mjs`, `m14-fluidite.mjs` | ancien Récit guidé (en QA) et transitions |
| `node tools/m16-chasse.mjs`, `m17-lecons.mjs`, `m18-tour.mjs`, `manette.mjs`, `clavier-ecrans.mjs`, `tailles-fenetres.mjs`, `repere-objectif.mjs` | chasse aux cartes, leçons, tour assisté, manette, clavier (aucun écran ne glisse), taille des fenêtres (aucune ne déborde), repère |
| `node tools/langue-duel-sauvegarde.mjs`, `langue-deux-modes.mjs`, `i18n-balayage.mjs` | langues ; `LQV_LANG=en` joue n'importe quel parcours en anglais |
| `node tools/perf-duree.mjs`, `m10f-perf-ville.mjs`, `perf-play.mjs`, `qualite-ville.mjs` | performances |
| `npm run sim` | 200 duels entre IA |

## Code

```
src/game/         moteur pur : catalogue, Clash, phases, IA, visibilité, rejeu
src/app/          duel : contrôleur, session, paramètres, scénarios
src/presentation/ plateau, cartes, scène du Clash, temps forts
src/scene/        arène Three.js, lieux, personnages du duel
src/aventure/     aventure : progression, scènes, écrans, sauvegarde
src/ville/        ville : quartiers, décors, personnages, caméra
src/lecons/       leçons jouables
src/shell/        écrans du Duel standard        src/product/  sa sauvegarde et son parcours
src/son/          bruitages et musique            src/i18n/     langues
src/entree/       manette                         src/art/      illustrations
test/  tests     tools/  parcours et mesures     docs/adr/  décisions d'architecture
```

Travailler sur le projet : `CLAUDE.md`, `AGENTS.md`, `JOURNAL.md`.

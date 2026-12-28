# ADR 049 — L'interface hors combat de l'aventure

**Date :** 2026-11-01. **Statut : APPLIQUÉ, À RECEVOIR** (passe 184 ; demande du responsable : « peaufine moi le UI/HUD du
jeu [...] il faut que nous soyons tres qualitatif »).

## Constat

Captures de tous les écrans hors combat (`tools/m14-ui-audit.mjs`) : des boîtes arrondies d'application web sur un décor de
JRPG, deux polices mélangées, six éléments de HUD dispersés aux quatre coins, un menu en boutons jetés dans la boîte de
dialogue. Trois défauts francs : la nouvelle aventure débordait de 254 px en 1280 × 720, « Commencer » hors de l'écran ; le
« Fermer » du journal était coupé ; le titre recouvrait le buste du personnage.

## Décision

- **Un langage commun** (`src/ville/ui.ts`, `src/aventure/styles.ts`) : variables `--lqv-*`, cadre à filet double et losanges
  des coins dessiné par code en SVG (`--lqv-cadre`), coins carrés, Georgia pour ce qui se lit et se clique, police système
  pour les petites données. Aucune police ni image externe.
- **HUD :** un seul cartouche en haut à gauche (lieu, chapitre, voie, objectif), sur un voile qui laisse le décor visible ;
  les outils groupés à droite ; plus rien en bas, sauf « Suite du récit ». Il grandit avec l'écran.
- **Dialogues :** bandeau cadré, nom sur une plaque, texte en Georgia, choix à droite.
- **Menu :** un panneau à droite, une entrée par ligne, sa valeur au bout.
- **Écrans :** titre et résultat sous le buste ; nouvelle aventure en deux colonnes, sans défilement ; journal en deux
  colonnes, quêtes finies repliées, étape courante marquée ; boutons d'une fenêtre toujours visibles.

## Périmètre

Mode Aventure et ville. Le jeu par défaut ne charge pas ces styles : son accueil et son jeu au repos ne changent pas. Le
duel, les cartes et l'enveloppe du Duel standard n'ont pas été touchés.

## Amendement 1 (2026-11-01, fiche M14, S2) : l'enveloppe du Duel standard

L'accueil, les Rencontres, la préparation, le deck, la collection, les Options et l'Aide adoptent la même langue, par une couche de styles sous `#shell` (`src/shell/shell.css`) : mêmes variables (`src/interface.css`), coins carrés, cadre sur les grands panneaux, boutons de la ville. Le plateau et le duel ne sont pas restylés. **La garantie « jeu par défaut au repos identique au pixel près » prend fin pour l'accueil et l'enveloppe** ; elle reste vraie du duel, dont les règles et le rendu ne changent pas.

## Amendement 2 (2026-11-01) : le jeu s'ouvre sur l'aventure

Ordre du responsable : le jeu lance l'aventure, avec cette interface, et non le prototype. **L'adresse nue ouvre l'écran titre de l'aventure** (`params.aventure`). Le jeu standard s'ouvre par `?standard=1` (le lien de l'écran titre est retiré depuis le 2026-12-28, passe 259) ; `?aventure=1` force l'aventure ; `?demo=1`, les scénarios et les outils de QA (`?qa=1`) gardent leur chemin. Les sauvegardes des deux modes restent séparées et ne bougent pas. Corrigé au passage : le dégradé du bas de l'accueil (`.shell.scr-home::after`) voilait le titre de l'aventure.

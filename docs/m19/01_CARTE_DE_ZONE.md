# M19 — Contrat 1 : la carte de zone (essai du Quai)

**Date :** 2026-12-23. **Statut : ESSAI, derrière `?carte=1`.** Maquette validée par le responsable (« On est sur la bonne direction », puis
« Oui, lance le Quai ») : https://claude.ai/artifact/9wxsiyfLbjAfqmLig6wrZ1 (page privée). **Code :** `src/aventure/carte.ts` (pur),
`src/aventure/carteEcran.ts` (écran), branchements dans `src/aventure/app.ts`.

## 1. But

Que le joueur voie d'un coup d'œil ce qu'il a à faire, choisisse une personne sur une vue fixe de son quartier, et joue son duel après une
courte scène. Aucune règle, carte, récompense ni sauvegarde d'aventure ne change : la carte est un autre chemin vers les mêmes duels.

## 2. L'essai

- **Sans `?carte=1`, rien ne change** (ni pour un joueur, ni en QA).
- Avec `?carte=1`, l'aventure s'écrit **à part** (`lqv.aventure.carte`) : l'aventure en cours n'est ni lue ni écrite.
- L'écran titre propose « Essayer la carte du Quai » : une aventure d'essai au chapitre I, voie de la Cendre, en Récit guidé.

## 3. L'écran

- Le Quai vu de face, sans marche. Tout le monde est au premier plan (places de présentation seulement : la Promenade libre ne bouge pas).
- **En haut à gauche, toujours :** « À faire maintenant », une phrase, le lieu, et le chemin du chapitre I.
- **Médaillons** posés sur les personnes, avec un mot et une couleur : or, le récit ; violet, Épreuve ou Joute ; bleu, entraînement ;
  gris, plus tard (la raison est donnée, rien n'est caché) ; vert, battue.
- **En haut à droite :** Mon deck, Journal, Menu, « ? ». **En bas :** les six quartiers ; les cinq autres sont « à venir ».

## 4. Quand la carte remplace la Préparation

Quand la suite du récit est une personne du Quai, ou Kaï qui doit surgir sur le Quai (bouton « Suite du récit » : il surgit comme avant, sans
s'annoncer). Cela vaut à tout chapitre : le chapitre II d’une autre maison du Quai (la Ronce) s’y joue aussi ; le chemin, lui, n’est dessiné qu’au
chapitre I. Dans tous les autres cas (choix, Salle des Bannières, Championnat, autre quartier), la Préparation reste, inchangée.

## 5. Choisir, parler, jouer

- **Fiche** à droite : qui, sa réplique, ce qu'on gagne, les points de vie, ce qui se passe si l'on perd, un seul gros bouton. Une personne
  « plus tard » donne la raison.
- **Scène** au premier duel contre une figure du récit : gros plan, sa réplique, deux réponses au choix (couleur seulement, sans effet),
  « Passer la scène ». Ensuite, et pour tous les autres duels, le duel directement.
- **Retour :** les écrans de choix de carte et de résultat du jeu. Après une défaite : « Rejouer », « Changer mon deck », « Retour au Quai ».
  Une victoire ramène à la carte, avec « Nouvel objectif ».

## 6. Aide, écrans, confort

- **Aide** en quatre repères à la première visite, puis par « ? » : elle tient lieu de leçon (le catalogue de leçons est celui du duel).
- Utilisable à la souris, au clavier, à la manette et au doigt (cibles d'au moins 44 px, rien qui ne dépende du survol) ; disposition
  propre aux écrans bas (téléphone à l'horizontale).
- « Mouvement réduit » : ni pulsation, ni glissement de caméra. Aucune coupe sèche : le rideau noir d'entrée et de sortie.

## 7. Hors de cet essai

Les cinq autres quartiers ; le retrait de la marche à pied, du repère d'objectif et des rivaux qui repèrent le joueur ; la chasse aux cartes
(en Récit guidé, pas de carte à ramasser : fiche M16, C5, inchangée) ; la mise à jour du contrat M14, de l'ADR 048 et de l'avenant 06. Tout cela
attend l'essai du responsable et son accord.

## 8. Vérification

Tests de la logique (`test/carte.test.ts`), parcours `tools/m19-carte-quai.mjs` (entrée, fiche, scène, duel, victoire, défaite, aide,
clavier, manette, changement de mode, reprise,
écran bas, anglais), typage, tests, construction.

# M19 — Contrat 2 : la carte pour toute la ville et tout le récit

**Statut : en essai, derrière `?carte=1`** (le responsable a validé le Quai le 2026-12-23 : « La carte me va »). Complète `01_CARTE_DE_ZONE.md`,
dont le §4 (« la Préparation reste dans les autres cas ») et le §7 (« les cinq autres quartiers ») sont remplacés par ce qui suit.

## 1. Ce qui change

- En Récit guidé, avec `?carte=1`, **la carte remplace la Préparation partout** : toute étape, tout quartier, et la ville après le titre.
- Les scènes qui s'enchaînent seules (prologue, émissaire, Salle des Bannières, Kaï) restent jouées comme aujourd'hui. La carte prend la
  suite quand le jeu attend le joueur.
- La Promenade libre, et tout le jeu sans `?carte=1`, ne changent pas.

## 2. Les quartiers

- Les six vignettes du bas sont des boutons : un clic y mène, sous le rideau noir. La vignette de l'objectif porte « ★ Objectif », les autres
  disent combien de duels y attendent. Un quartier fermé par la ville reste fermé.
- Chaque quartier est vu de face, sans marche, ses personnes au premier plan. La carte s'ouvre sur le quartier de l'objectif quand
  l'objectif change, sinon là où le joueur était.

## 3. L'objectif

Toujours une phrase, un lieu, et de quoi y aller :

| Étape du récit | Titre | Comment avancer |
|---|---|---|
| Une personne | « Défiez … », « Écoutez … » | son médaillon or ; « Aller … » si elle est dans un autre quartier |
| Un choix (voie, prochain défi) | « Choisissez votre voie », « Le prochain défi » | un bouton par personne, avec sa famille ; l’étoile des vignettes dit les quartiers |
| Salle des Bannières | « Engagez un défi » | « Aller à la Salle des Bannières » |
| Championnat | « Le Championnat des Champions » | « Entrer en lice » |
| Kaï | « La suite du récit » | « Suite du récit » (il ne s'annonce pas, et vient là où l'on est : aucun lieu n'est dit) |
| Après le titre | « Le titre est à vous » | rien d'imposé : tout se rejoue |

Le chemin (les trois duellistes d'une famille) suit la famille de la personne visée.

## 4. Médaillons et fiches

- Comme au contrat 1. Un émissaire : sa fiche montre les quatre cartes de base offertes, puis « L'écouter » ouvre sa scène habituelle.
  Le héraut : « Lui parler ». Une figure qui propose de changer de voie : « Lui parler ».
- Quand un quartier compte plus de monde que de places, les adversaires **déjà battus** se rangent sous un seul médaillon « Revanches », dont la
  fiche les liste. Aucune revanche (ni carte à gagner) n'est perdue.
- La fiche tient lieu de confirmation : aucune seconde fenêtre avant un duel lancé depuis la carte, après le titre compris.
- La personne de l'étape ne se tient pas sous le panneau d'objectif : elle est ramenée vers le centre au besoin.

## 5. Ce qui ne change pas

Règles, cartes, récompenses, progression, sauvegarde de l'aventure du joueur. Pas de point de collecte en Récit guidé (fiche M16, C5). Les
rumeurs ne sont pas sur la carte. Aucune image générée.

## 6. Hors de cet essai

Retirer la marche à pied, faire de la carte le seul mode et sans paramètre, mettre à jour le contrat M14, l'ADR 048 et l'avenant 06 : sur
accord du responsable, après son essai.

## 7. Vérification

`test/carte.test.ts` ; `tools/m19-carte-quai.mjs` (le Quai) ; `tools/m19-carte-recit.mjs` (tout le récit, du prologue au titre) ; typage,
tests, construction ; `tools/m14-recit-guide.mjs` sans le paramètre.

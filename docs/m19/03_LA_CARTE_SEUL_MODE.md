# M19 — Contrat 3 : la carte, seul écran de l'aventure

**Statut : APPLIQUÉ sur ordre du responsable** (2026-12-23, « tu peux le faire de suite », en réponse à « je retire la marche et fais de la
carte le Récit guidé par défaut ? »). Remplace, pour le joueur, le contrat M14 (deux modes, Préparation) et le §6 du contrat 2.

## 1. Ce que voit le joueur

- **Un seul mode.** Plus de choix « Promenade libre / Récit guidé » à la nouvelle aventure ni au menu. Plus de marche, plus de repère
  d'objectif, plus de rivaux qui repèrent le joueur.
- Entre les scènes et les duels, **la carte de la ville** ; la ville en volume reste le décor des scènes.
- Toute aventure déjà commencée s'ouvre sur la carte, à l'étape où elle en est. Rien n'est effacé ; le champ `recit` de la sauvegarde reste
  lu et écrit, sans effet sur ce que voit le joueur.
- Le bouton d'essai et la sauvegarde d'essai (`lqv.aventure.carte`) disparaissent ; la carte lit la sauvegarde du joueur.

## 2. Rien de ce qui se gagnait à pied n'est perdu

| À pied | Sur la carte |
|---|---|
| Cartes qui scintillent (fiche M16, C1 à C4) | une carte qui brille au sol, dans son quartier ; « Ramasser la carte » |
| Point gardé par un joueur de rue | la fiche dit qui la garde ; « Jouer pour la carte », puis on la ramasse |
| Membres des familles, revanche de Kaï | adversaires d'entraînement, une fois par chapitre comme les autres joueurs de rue |

Quand un quartier est plein (sept places), les personnes d'un même genre se rangent sous un seul médaillon avec sa liste : « Revanches »,
puis « Entraînement », puis « Cartes ». Personne n'est perdu.

La fiche M16 C5 (« points réservés à la Promenade libre ») n'a plus d'objet. Mêmes conditions, mêmes cartes, mêmes points de vie.

> **2026-12-24.** Les cartes qui brillent sont désormais toutes gardées et se gagnent en duel : `04_LES_CARTES_GARDEES.md` (ADR 053).

## 3. Ce qui disparaît (ambiance, sans effet sur le jeu)

Les rumeurs des passants, les phrases de la foule, les descriptions des places et du Fanal. Les rumeurs ne servaient à la chasse qu'à
annoncer des cartes, qui sont maintenant toujours visibles.

## 4. Pour la vérification

Avec `?qa=1`, l'ancien parcours à pied reste celui par défaut, pour que les outils d'avant M19 gardent leur valeur ; `&carte=1` donne le
jeu du joueur. La QA finale (`tools/jalon-final.mjs`) joue aussi les deux parcours de la carte. Le code de la marche sera retiré au
nettoyage, avec les outils qui l'emploient.

## 5. Contrat de l'aventure : approuvé et versé (2026-12-23, « J'approuve »)

`contracts/10` §2 disait « des variantes se trouvent aussi en ville, en Promenade libre (… C1 à C5) ». Il dit désormais : « Des variantes se trouvent aussi en ville : sur la carte, là où une carte brille (chasse aux cartes,
fiche M16, C1 à C4). »

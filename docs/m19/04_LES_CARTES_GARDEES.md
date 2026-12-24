# M19 — Contrat 4 : les cartes de la ville se gagnent en duel

**Statut : APPLIQUÉ sur accord du responsable** (2026-12-24, « Oui, fais-le », en réponse à la proposition « chaque carte qui brille devient un
duel »). **Au test complet.** Remplace la garde mélangée de la fiche M16 (C3).

**Demande du responsable :** sur la carte de zone, les cartes à trouver ne sont plus un défi de recherche ; les faire gagner autrement, par des
duels comme les variantes les plus importantes.

## 1. Ce que voit le joueur

1. **Une carte qui brille est gardée**, les dix sans exception. Sept nouvelles personnes, avec des silhouettes existantes (aucune image
   générée), et les trois gardiens d'avant.
2. **La carte est montrée** sur la fiche avant le duel, puis à la préparation. Elle reste la même d'une visite à l'autre.
3. **Elle est dans le deck adverse.**
4. **Niveau :** rue aux chapitres I et II, cadet à partir du III. Techniques à armes égales.
5. **La carte seule, pas de PV**, pour les dix (les trois gardiens d'avant perdent leurs +3 PV).
6. **Perdu : rien n'est perdu.** La carte reste gardée, à disputer quand on veut.

La première carte gardée ouverte explique la règle en une phrase sur sa fiche. Pas de leçon jouée : aucun geste de duel nouveau.

Une carte déjà ramassée dans une sauvegarde reste acquise. Un gardien battu avant ce lot dont la carte n'a pas été ramassée s'efface : elle se
ramasse comme avant.

**Après le titre du Championnat**, qui donne toutes les variantes manquantes, plus aucune carte ne brille ; le Journal le dit.

## 2. Mesure (IA contre IA)

800 duels par chapitre et par version, `artifacts/qa/m19/gardiens/mesure.md` (`npx tsx tools/m19-gardiens-mesure.ts`).

| Chapitre | Victoires du joueur avant (rue, sans la carte) | Après | La carte en jeu a été jouée |
|---|---|---|---|
| I | 67,6 % | 68,0 % | 63,4 % |
| II | 77,0 % | 78,0 % | 57,8 % |
| III | 80,8 % | 68,1 % | 57,5 % |
| IV | 82,8 % | 69,0 % | 60,5 % |
| V | 85,9 % | 75,8 % | 55,4 % |

Avant, sept cartes sur dix se ramassaient sans duel ; ces pourcentages « avant » sont ceux d'un duel de rue ordinaire.

## 3. Limites

- La carte est dans le deck adverse, mais la pioche ne l'amène pas toujours : elle est jouée dans environ six duels sur dix.
- La mesure compare des IA ; elle ne dit rien du plaisir de jeu, à juger au test complet.
- Les images des sept nouvelles personnes reprennent des silhouettes provisoires de la ville.

## 4. Contrat de l'aventure : une phrase à accorder (en attente)

`contracts/10` §5 (a) donne +3 PV pour tout « gain au registre ». Proposition, à approuver avant d'être versée : « … un duel de la trame, ou un
gain au registre, **sauf le duel pour une carte gardée, qui ne donne que la carte**. »

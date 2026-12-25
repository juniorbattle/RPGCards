# ADR 053 — Les cartes de la ville se gagnent en duel

**Statut : accepté** (accord du responsable, 2026-12-24). Remplace la garde mélangée de la fiche M16 (C3) : libres, gardées, annoncées.

**Contexte.** La chasse aux cartes (M16) reposait sur la marche : il fallait trouver les cartes. Depuis que la carte de zone est le seul mode
(ADR 052), elles se voient toutes et sept sur dix se ramassaient d'un clic : plus de défi.

**Décision.** Chaque carte qui brille a un gardien. La carte est annoncée, placée dans le deck adverse et gagnée à la victoire ; aucun PV. Niveau
rue aux chapitres I et II, cadet ensuite. La sauvegarde retient la carte annoncée (`collecte.annonces`, facultatif).

**Options écartées.** Garder des cartes à ramasser (plus de défi) ; retirer les dix points (la ville perd une raison de s'y arrêter).

**Conséquences.** Dix duels facultatifs de plus, tous disponibles après une défaite. Après le titre, qui donne toutes les variantes, plus rien ne
brille. `contracts/10` §5 (a) le dit (2026-12-25).

**Vérifications.** Mesure IA contre IA avant et après ; tests (`test/m16.test.ts`) ; parcours de la carte et pilote aux réglages d'un joueur.

**Détail :** `docs/m19/04_LES_CARTES_GARDEES.md`.

# ADR 052 — La carte, seul écran de l'aventure

**Statut : accepté** (ordre du responsable, 2026-12-23). Remplace l'ADR 048 (Promenade libre et Récit guidé) pour le joueur.

**Contexte.** Le responsable veut un jeu simple à comprendre, avec des rivaux choisis sur une carte de zone, à la manière d'un jeu de cartes
mobile. La carte a été essayée derrière un paramètre (M19, contrats 1 et 2) puis validée.

**Décision.** Un seul mode : le récit mené par la carte de la ville. La marche n'est plus offerte au joueur. Ce qui ne se gagnait qu'à pied
(cartes à ramasser, quelques duels facultatifs) passe sur la carte.

**Conséquences.** La Préparation de M14 n'est plus affichée. Les sauvegardes se relisent sans conversion. L'ancien parcours à pied ne vit plus
qu'en QA (`?qa=1` sans `&carte=1`) jusqu'au nettoyage. Les rumeurs et les descriptions de places ne sont plus lues.

**Détail :** `docs/m19/03_LA_CARTE_SEUL_MODE.md`.

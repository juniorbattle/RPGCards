# ADR 031 — Récompenses de l'ascension familiale (M10)

> **Note du 2026-12-22.** Appliqué. Le calendrier des Techniques a changé avec M16 (une au départ, l'autre au premier cadet, celle d'une famille à son chef) et les variantes avec `contracts/09` (`contracts/10`).

Date : 2026-10-20. **Statut : APPROUVÉ — ordre narratif et catégories des récompenses ; adaptations moteur à cadrer séparément.**

> **DÉCISIONS DU RESPONSABLE (2026-10-20, fiche M10 <https://claude.ai/artifact/P6QSq7ACy25pkB6581Cvg7>) :** **Amendement 1** : deux lieutenants par famille donnent les variantes III (cadet) et IV (bras droit) ; **les variantes I et II viennent des compétitions facultatives** (Épreuve du quartier, Joute de la maison) : la phrase des tests « variantes aux seules victoires des lieutenants » est amendée en ce sens (ARB-M10-06) ; chaque famille enseigne **sa Technique avec ses Basics** (ARB-M10-05, récompense ajoutée) ; « chef » = chef vaincu (ARB-M10-01) ; changement d’affiliation jusqu’au premier défi de lieutenant (ARB-M10-08). Tableau complet : `docs/FICHE_ARBITRAGES_M10.md`, « Décisions du responsable ».

## Décisions du responsable

**Prologue :** seize cartes neutres de populace (quatre exemplaires de chaque Rang I, II, III et IV), sans famille, bonus ni effet individuel (ADR 030). Le duel public attire les Quatre Voies ; le joueur conserve la liberté d'affiliation (ADR 029).

**Règle identique pour les quatre familles :**

1. À la **confirmation de l'affiliation choisie**, le joueur reçoit **ensemble les quatre cartes Basic I–IV** de cette famille. Pas de collecte progressive des quatre Basics lors des victoires internes.
2. **Lieutenants de la famille d'accueil** : chaque victoire de progression octroie une **variante** d'une carte familiale déjà acquise, selon un catalogue et une distribution encore à définir.
3. **Chef de cette famille** : sa défaite donne au joueur **la carte Signature ∞ de cette famille**, point culminant de son ascension.
4. Pour **chacune des trois autres familles**, lorsqu'un **défi officiel** est engagé, le joueur reçoit **les quatre Basics I–IV de cette nouvelle famille**. Entrer dans son quartier ne déclenche pas automatiquement cette remise.
5. **Lieutenants de chaque famille défiée** : victoires = variantes ; **chef vaincu** : sa **Signature ∞**.
6. Après quatre arcs familiaux : **16 identités Basic collectées**, des variantes gagnées et **jusqu'à quatre Signatures possédées** ; le Championnat des Champions constitue l'objectif narratif suivant.

Le principe « gagner une meilleure carte après chaque victoire » signifie **des récompenses hiérarchiquement marquantes et utiles stratégiquement**, et non une hausse systématique des statistiques. Les variantes sont des versions alternatives d'une identité déjà possédée, jamais une 17e identité ordinaire ; conditions, risques et contre-jeu préservés. Les gains uniques sont idempotents en cas de revanche/replay/reprise. Aucune Signature n'est octroyée au recrutement, au prologue ou par un lieutenant.

## Frontière des règles existantes

- **Possession ≠ équipement.** Le duel standard conserve 16 identités ordinaires uniques + **une Signature équipée**. Collectionner plusieurs Signatures n'autorise pas à les jouer simultanément.
- Les neutres **ne sont pas une cinquième famille**. Leurs valeurs de Puissance, leur emploi en Secondaire, les Techniques du prologue, le mode Aventure avant première Signature, le remplacement des cartes neutres et le passage au deck 17 cartes **nécessitent un avenant M10-A**. Une piste à étudier, **non ratifiée**, serait le remplacement d'une copie de chaque Rang neutre par la Basic du même Rang lors de chaque lot familial.
- Nombre et identité des lieutenants, attribution exacte des variantes, conditions de défaite/revanche, changement éventuel d'affiliation et progression/sauvegardes : **à concevoir** ; ne pas créer arbitrairement de monnaie, XP, pouvoirs ou seuils.
- Le duel standard V3.x, les sauvegardes/replays existants et les secrets du moteur restent inchangés. La ville M09 et ses assets ne sont pas modifiés.

## Tests de conception attendus pour M10-A

Quatre voies sélectionnables (ADR 029) ; lots Basic fournis **après confirmation**, jamais avant ; variantes aux seules victoires des lieutenants et pour des identités possédées ; Signature uniquement à la victoire du chef ; même séquence dans les trois autres voies ; récompenses uniques en cas de rechargement, reprise ou revanche ; une seule Signature équipée dans le deck standard ; aucun changement des règles de Clash.

**M09 est en pause depuis la passe 69 selon la décision la plus récente. La prochaine mission cloud porte sur la structuration narrative ; cet ADR n'autorise pas à lui seul de modifier le moteur.**

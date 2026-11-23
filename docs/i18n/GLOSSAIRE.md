# Glossaire français → anglais (traduction anglaise, passe 241)

Statut : **proposé** (fiche d'arbitrages « Traduction anglaise », entrées N1 à N6 et L1). Les choix recommandés sont appliqués
en attendant les réponses ; un choix différent ne change que ce fichier et le dictionnaire.
Règle : un mot de règle ou de nom se traduit **toujours de la même façon**. `test/i18n.test.ts` contrôle les termes ci-dessous
(si la clé française contient le terme français, la traduction contient le terme anglais).

## Vocabulaire des règles

| Français | Anglais | Note |
|---|---|---|
| Assaut | Assault | mode d'une Primaire ; badge « ASSAUT » → « ASSAULT » |
| Garde | Guard | mode d'une Primaire ; « GARDE » → « GUARD » |
| Primaire | Primary | la carte posée au centre |
| Secondaire | Secondary | les deux cartes de soutien |
| Insight | Insight | inchangé (déjà un mot anglais du jeu) |
| Clash | Clash | inchangé ; « Clashes » au pluriel |
| Technique | Technique | |
| Signature | Signature | carte Primaire unique de chaque famille |
| Rang | Rank | « Rang IV » → « Rank IV » |
| Puissance | Power | |
| Priorité | Priority | score de Clash |
| Interférer, Interférence | Interfere, Interference | « Interférée » → « Interfered » |
| Amplifier le Rang / les dégâts | Amplify Rank / Damage | modes tactiques d'une Secondaire |
| Repousser, Repoussement | Repel, Repulsion | une carte cachée envoyée sous la pioche ou en main |
| Dégâts, dégâts fixes | Damage, fixed damage | « blessure » → « hit » seulement quand la phrase le demande |
| PV, points de vie | HP, hit points | « PV » → « HP » partout |
| Réserve | Reserve | « réserve cachée » → « hidden reserve » |
| Chargement, en chargement | Charging | état d'une Secondaire qui vient d'être posée |
| ARMÉ | ARMED | effet en attente de sa condition |
| Engager, engagement | Commit, commitment | « Engager » (bouton) → « Commit » |
| Verrouiller | Lock in | |
| Révéler, révélation | Reveal, reveal | |
| Soutien | Support | |
| Affinité | Affinity | « affinité +1 » → « affinity +1 » |
| Coefficient | Multiplier | |
| Prolongation | Overtime | |
| K.-O. | KO | « double K.-O. » → « double KO » |
| Tour, Manche | Turn, Round | « Manche 2 sur 3 » → « Round 2 of 3 » (série de duels) |
| Camouflage, Dissimulation | Concealment | « masqué » → « masked » |
| Basic | Basic | cartes de base, inchangé |
| Variante A, B, C | Variant A, B, C | |
| Rareté : Basic, Rare, Épique, Légendaire, Signature | Basic, Rare, Epic, Legendary, Signature | |
| Famille | Family | « Maison » (récit) → « House » |
| Voie | Path | « la voie de la Cendre » → « the path of the Cendre » |
| Chef, bras droit, cadet | Leader, lieutenant, junior | écriture épicène : pas de genre en anglais pour les rôles |
| Duel, Duel standard | Duel, Standard Duel | |
| Promenade libre, Récit guidé | Free Roam, Guided Story | modes de l'aventure |
| Préparation | Preparation | écran avant un duel du Récit guidé |
| Leçon, Apprendre | Lesson, Learn | |
| Collection, Deck | Collection, Deck | |
| Épreuve, Joute | Trial, Joust | compétitions de la Cendre / du Voile (Épreuve) et de la Ronce / de l'Astre (Joute) |
| Cadet | junior member | « le premier cadet » → « the first junior member » ; jamais de genre |
| Maître de table | table master | le personnage qui donne les leçons |
| Abandonner | Forfeit | un duel en cours ; « Forfeit » seul pour le bouton |
| Mouvement réduit | Reduced motion | réglage du jeu, jamais déduit du système |
| Repère d'objectif | Objective marker | losange d'or de la Promenade libre |
| Conseils du duel, Cinématiques | Duel tips, Cutscenes | réglages du menu de l'aventure |
| Journal | Journal | quêtes et « Les cartes de la ville » → « The cards of the city » |

## Techniques (choix N6)

| Français | Anglais recommandé |
|---|---|
| Sondage | Probe |
| Recentrage | Refocus |
| Lecture | Read |
| Ancrage | Anchor |
| Rupture | Breach |
| Dissipation | Dispel |

## Noms propres (choix N1 à N4)

- Titre : **Les Quatre Voies**, gardé (N1).
- Familles : **Cendre, Voile, Ronce, Astre**, gardées, avec l'article anglais : « the Cendre », « the Voile », « the Ronce », « the Astre » (N2).
- Personnages : noms gardés (Kaï, Maëlle, Sélène, Orin, Halvard, Ysolde, Tessa, Bran, Gaspard, Lior, Ilse, Mira, Mère Aubépine) ;
  titres et surnoms traduits : « la Braise du quai » → « the Ember of the Quay », « le Premier Feu » → « the First Flame »,
  « la Gardienne du Fanal » → « the Keeper of the Fanal », « la Dame aux Voiles » → « the Lady of Veils »,
  « le Cartographe » → « the Cartographer », « la Tenante du titre » → « the Title Holder » (N3).
- Lieux (N4) : noms descriptifs traduits, « Fanal » gardé : le Quai → the Quay ; le Parvis → the Forecourt ; les Ruelles →
  the Alleys ; la Grande Cour → the Great Court ; la Place du Fanal → Fanal Square ; la Ville haute → the Upper Town ;
  l'Observatoire → the Observatory ; la Salle des Bannières → the Hall of Banners ; le Belvédère → the Belvedere ;
  l'arène → the arena ; le Fanal (taverne du port) → the Fanal.
- Cartes, effets et variantes (N5) : traduits (56 noms), un seul nom anglais par nom français.

## Constat de la passe 241 : dictionnaire complet

3 140 clés dans neuf fichiers de zone (`src/i18n/en/`) : aventure, écrans de l'aventure, cartes, duel, interface, leçons, récit,
règles, ville. Tout y suit ce glossaire ; `test/i18n.test.ts` contrôle les termes, les trous `{nom}` et l'absence de français
(les noms propres sont bornés par `p{L}`, car `` ne reconnaît pas « Kaï »). Les noms de lieux se déclinent selon un seul patron :
« the Quay », « the Forecourt », « the Alleys »… avec l'article, partout (HUD, journal, repère d'objectif, scènes, quêtes).

## Style

- Orthographe américaine (L3). Guillemets anglais “ ” pour les répliques ; tirets d'incise « — » gardés.
- Registre (L2) : le français distingue « tu » (rue, rivaux, maître de table) et « vous » (narration, interface) ; l'anglais
  rend la nuance par le ton : contractions et tournures familières dans la rue et chez les rivaux, phrases nettes et sans
  contractions dans l'interface et les règles.
- Écriture épicène : « you » pour le joueur ; aucun pronom genré pour le protagoniste ni dans les phrases génériques ;
  les personnages nommés gardent le genre que leur donne le récit (champ `gender` de `src/aventure/modele.ts`).
- Ponctuation anglaise : pas d'espace avant « : ; ? ! % » ; « 50 % » → « 50% ».
- Pluriels : `tn(n, un, plusieurs)` ; en anglais, le singulier seulement à 1 (« 0 cards », « 1 card »).

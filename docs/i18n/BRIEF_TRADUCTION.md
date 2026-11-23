# Brief — traduire un lot en anglais (traduction anglaise, passe 241)

Projet : « Les Quatre Voies », RPG de cartes en français, qui se joue maintenant aussi en anglais. Le texte français de chaque
phrase du jeu est sa clé ; tu écris l'anglais d'un **lot** de ces clés. Tu ne touches à aucun fichier du code.

## Entrée et sortie

- Ton lot : un fichier `lot-<zone>-<NN>.fr.txt`. Une ligne par clé : `indice<TAB>français<TAB>fichier:ligne · contexte`.
  Le contexte te dit où le texte s'affiche (bouton, infobulle, réplique d'un personnage, journal du duel…) ; ouvre le fichier du
  code (`src/…`) à cette ligne quand le sens n'est pas clair (qui parle, à qui, quand).
- Ta sortie : `lot-<zone>-<NN>.en.txt` dans le même dossier. **Une ligne par clé, dans le même ordre : `indice<TAB>anglais`.**
  Aucune ligne manquante, aucun commentaire, aucune ligne vide. Un saut de ligne dans le texte s'écrit `\n` (deux caractères).
  Écris le fichier avec l'outil Write.
- Relis ton fichier avant de rendre la main : même nombre de lignes, mêmes indices.

## Les règles qui ne se discutent pas

1. **Trous.** `{nom}` se garde tel quel, avec les mêmes noms des deux côtés ; tu peux changer leur place dans la phrase. Un trou
   vaut un nom ou un nombre : ne le conjugue pas, n'ajoute rien qui dépende de sa valeur. Pluriels : le code appelle la phrase
   au singulier ou au pluriel dans deux clés séparées (« {n} carte » et « {n} cartes ») ; traduis chacune pour son nombre
   (« {n} card », « {n} cards »).
2. **Début et fin.** Beaucoup de clés sont collées à d'autres textes : garde les **espaces et séparateurs de début et de fin**
   exactement comme en français (`" · bonus masqué"` → `" · hidden bonus"`), la majuscule ou la minuscule du premier mot (une clé
   qui commence par une minuscule est un morceau de phrase : l'anglais aussi), et le point final s'il y en a un.
3. **Vocabulaire des règles.** Lis `docs/i18n/GLOSSAIRE.md` : Assaut → Assault, Garde → Guard, Primaire → Primary, Secondaire →
   Secondary, Rang → Rank, Puissance → Power, PV → HP, Interférer → Interfere, Amplifier → Amplify, Repousser → Repel, Engager →
   Commit, Verrouiller → Lock in, Révéler → Reveal, K.-O. → KO, etc. **Un mot de règle se traduit toujours de la même façon.**
   Insight, Clash, Technique et Signature ne changent pas. Les majuscules des termes de règle restent comme en français.
4. **Noms.** Ne traduis ni les noms de personnages (Kaï, Maëlle, Sélène, Orin, Halvard, Ysolde, Tessa, Bran, Gaspard, Lior, Ilse,
   Mira, Mère Aubépine) ni les quatre familles (Cendre, Voile, Ronce, Astre : « la Cendre » → « the Cendre », « de l’Astre » →
   « of the Astre », « à la Ronce » → « to the Ronce », « Maison » → « House »). Les titres et surnoms se traduisent (glossaire).
   Les noms de cartes, d'effets, de Techniques et de lieux : **reprends exactement** ceux de `src/i18n/en/cartes.json`,
   `src/i18n/en/recit.json` et `src/i18n/en/ville.json` s'ils y sont (ce sont les noms arrêtés) ; sinon suis le glossaire.
5. **Trous nés de petites aides.** `{la}` / `{leF}` = « the Cendre » ; `{de}` / `{deF}` = « of the Cendre » ; `{a}` / `{aF}` = « to the
   Cendre » (avec Voile, Ronce, Astre à la place) ; `{leChef}` = « the leader » ; `{capitale}` = le mot suivant mis en capitale.
   Écris la phrase anglaise comme si ces mots y étaient déjà.
6. **Écriture épicène.** « You » pour le joueur ; aucun pronom genré pour le protagoniste ni dans les phrases génériques. Les
   personnages nommés gardent le genre que leur donne le récit. Les rôles sont neutres : chef → leader, bras droit → lieutenant,
   cadet → junior.
7. **Pas de français qui reste.** Aucun accent français ni mot français dans l'anglais, hors noms propres. Un test le vérifie.

## Le ton

- Anglais américain, naturel, qui se lit comme écrit en anglais. Pas de mot à mot : garde le sens, le rythme et l'effet.
- **Interface et règles** : phrases nettes, à l'impératif pour les boutons, sans contractions, sans familiarité. Boutons et
  titres : majuscule au premier mot seulement (comme le français), sauf termes de règle et noms.
- **Dialogues** (répliques de Kaï, des joueurs de rue, des rivaux, des guetteurs, du maître de table des leçons, rumeurs) :
  la voix du personnage compte. Le français distingue « tu » (la rue, les rivaux, le maître de table) et « vous »
  (narration, interface) ; l'anglais rend la nuance par le ton : contractions et tournures familières dans la rue, plus
  posé chez les chefs et les figures officielles. Kaï : insolent, joueur, un peu vantard. Maëlle : chaleureuse, terre à terre.
  Sélène : calme, énigmatique. Orin : solennel, maître de l'arène. Le maître de table : patient, direct, jamais condescendant.
  Les répliques sont entre guillemets « … » en français : mets les guillemets anglais “ … ” (courbes), pas d'espace dedans.
- **Typographie** : pas d'espace avant `: ; ? !` ni `%` (« 50% »), `…` garde le caractère d'ellipse, `—` d'incise reste, `×` reste.
  Les listes « a, b et c » → « a, b, and c ».
- **Longueur** : un bouton ou une étiquette ne dépasse pas la longueur du français de plus de 30 % (l'espace est compté) ; coupe,
  reformule, ne t'étends pas. Une infobulle peut être plus longue mais reste brève.

## Cas particuliers

- Texte de règle des cartes : exact et uniforme (mêmes tournures pour les mêmes cas : « If the Primary wins and hurts: +2 fixed
  damage after multiplication and absorption. »). Respecte les mots du glossaire à la lettre.
- Journal du duel (« Vous », « Le rival ») : « You » et « The rival » ; le temps présent, comme en français.
- Une clé qui est un seul signe, un nombre ou un nom propre se recopie telle quelle.
- Si un texte est ambigu, ouvre le code autour de la ligne indiquée. Si tu bloques vraiment, traduis au plus probable et
  signale le doute dans ton rapport (pas dans le fichier).

## Rapport attendu (très court)

Combien de lignes écrites ; les doutes de sens (indice et raison) ; les mots de glossaire que tu as dû trancher sans appui (français → anglais).

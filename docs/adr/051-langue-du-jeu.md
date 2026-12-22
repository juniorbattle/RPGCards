# ADR 051 — La langue du jeu : français par défaut, anglais au choix (texte source comme clé)

**Date :** 2026-11-22. **Statut : APPROUVÉ** (fiche remplie, `docs/FICHE_ARBITRAGES_TRADUCTION.md`) (demande du responsable, 2026-11-22 : « ajouter une traduction anglaise afin de proposer
de jouer au jeu en français ou en anglais à partir du menu ; s'assurer que les dialogues soient bien implémentés et cohérents » ;
les décisions de noms, de ton et de menus sont à la fiche d'arbitrages « Arbitrages de la traduction anglaise »,
<https://claude.ai/artifact/QnvceoVEUdAG73LUADhMrW> ; les 14 choix sont sur l'option recommandée).
Passe 241.

## Constat

Tout texte visible est en français, dans le code : environ 2 600 clés et 20 000 mots répartis dans 75 fichiers (interface du Duel
standard et de l'aventure, journal du duel, règles des cartes, 17 leçons, répliques et récits, quêtes, infobulles). Le jeu doit pouvoir
se jouer dans les deux langues sans changer les règles, le moteur, l'IA, la sauvegarde ni les rejeux, et rester identique au pixel près
en français.

## Décision

1. **Le texte français est la clé.** `tr('Nouvelle aventure')` rend la chaîne telle quelle en français (identique par construction :
   les 1 021 tests de l'époque passent sans changement après l'enveloppe automatique) et, en anglais, l'entrée du dictionnaire.
   Les gabarits nomment leurs trous (`tr('{n} cartes grises', { n })`) ; les pluriels passent par `tn(n, un, plusieurs)` (français :
   singulier à 0 et à 1 ; anglais : à 1 seulement). Le nom `tr` (et non `t`) évite le masquage par les variables locales `t`, très
   courantes. Alternative écartée : des clés sémantiques (`menu.options.titre`) : 2 600 clés à inventer et à tenir synchrones, un
   texte français désormais éloigné de son usage, et aucune garantie d'identité en français.
2. **Une langue par chargement de page.** Choix lu une fois : `?lang=fr|en`, puis la mémoire du navigateur (`lqv.langue`, ignorée en
   QA `?qa=1`), sinon le français. Le dictionnaire anglais (`src/i18n/en/*.json`, un fichier par zone) est un import dynamique attendu en
   tête de module : un joueur français ne le charge jamais, et les tables de données qui appellent `tr` à l'import voient déjà la bonne
   langue. Changer de langue depuis un menu recharge la page sous le rideau noir (`src/i18n/changer.ts`, pas de coupe sèche) ; le choix
   est grisé pendant un duel affiché ; avec un duel sauvegardé, il demande confirmation (voir 6). La langue ne s'écrit dans aucune sauvegarde.
3. **Rien de dynamique dans les clés.** Un outil lit les appels `tr` et `tn` avec le compilateur TypeScript (`tools/i18n-cles.mjs`) :
   les clés sont des littéraux ; un nom choisi parmi un ensemble fermé passe par une table de littéraux. Les phrases bâties par
   morceaux conjugués ou accordés (`verb(...)`, suffixes de pluriel) sont réécrites en phrases entières, une clé par variante.
4. **Garde-fous** (`test/i18n.test.ts`) : chaque clé a sa traduction, aucune clé orpheline, mêmes trous des deux côtés, aucun mot ni
   accent français dans l'anglais, vocabulaire des règles constant (`docs/i18n/GLOSSAIRE.md`). Un balayage au navigateur
   (`tools/i18n-balayage.mjs`) parcourt les écrans en anglais et signale tout texte français restant et tout débordement.
5. **Périmètre.** Traduits : tout ce que voit un joueur, y compris les textes que le code dessine (badges, cartes, panneaux 3D). Laissés
   en français : les écrans de développement (laboratoire de la musique, de la ville, scénarios), les identifiants, la sauvegarde. Les
   images ne contiennent aucun texte (règle du contrat des images, vérifiée) ; la musique n'a ni paroles ni sous-titres.

6. **Le texte du journal d'un duel suit la langue ; la logique, jamais.** Les textes de règles que le moteur écrit dans ses événements
   (`detail`, motifs, noms d'effets) sont traduits à l'émission, donc l'empreinte d'un duel (`hashGame`, qui couvre les
   événements) dépend de la langue. Un duel sauvegardé reprend dans la langue où il a commencé, et changer de langue le
   recommence depuis le début (passe 242 : le réglage était d'abord grisé sans un mot, et un joueur au prologue croyait le bouton
   cassé ; il demande maintenant confirmation, puis remet ce duel à zéro) ; changer la façon de calculer l'empreinte aurait invalidé les sauvegardes et
   les empreintes de référence. Les décisions, dégâts et issues, eux, ne dépendent pas de la langue : `test/i18n.test.ts` joue des
   duels entiers d'IA contre IA dans les deux langues (cinq graines, modules neufs à chaque partie, comme un rechargement) et exige
   les mêmes commandes, les mêmes événements, le même vainqueur et les mêmes PV. Les identifiants (Techniques, effets, cartes) restent
   français partout ; seul l'affichage passe par une couche (`nomTechnique`).

## Conséquences

- Nouveau texte visible : l'écrire en français dans `tr(...)`, puis `node tools/i18n-extraire.mjs --manquants` donne ce qui reste à
  traduire ; le test échoue tant qu'une clé manque.
- Changer un texte français change sa clé : l'ancienne entrée devient orpheline (le test le dit) et la nouvelle est à traduire.
- Les noms de lieux, de cartes, de Techniques et de personnages dépendent des décisions de la fiche (glossaire).
- Coût : aucune dépendance ; le dictionnaire anglais (3 140 clés en neuf fichiers de zone) pèse environ 200 Ko avant compression, chargé à la demande.
- Le texte anglais s'améliore par édition directe des fichiers JSON (la clé française ne change pas) ; `node tools/i18n-extraire.mjs --relecture` en tire le tableau de relecture (`docs/i18n/en-relecture.tsv`).

## Complément du 2026-12-22 (passe 245)

La langue est commune aux deux modes de jeu : la confirmation tient donc compte d'un duel entamé dans l'aventure **et** au Duel standard, et les deux
repartent de zéro (`duelEntame`, `recommencerDuel`). Si la partie ne peut pas être enregistrée, le jeu ne recharge qu'avec l'accord du joueur.

# AGENTS.md — règles permanentes de travail

Contrat de travail des agents sur **Les Quatre Voies**. L'état du projet et les décisions permanentes du responsable sont dans `CLAUDE.md`, à lire
d'abord. Les anciens encadrés de livraison sont rangés dans `docs/historique/AGENTS_2026-12-22.md` ; ils ne font plus foi.

## Rôle et autorité

Tu développes un jeu existant, complet et en clôture. Tu ne décides pas seul d'une règle, d'une valeur de carte, d'une image approuvée ni d'une
direction artistique : tu proposes, avec preuves, et tu attends la décision.

**Hiérarchie de vérité :** demande explicite et récente du responsable > ses décisions consignées (fiches `docs/FICHE_ARBITRAGES_*.md`) > avenants
approuvés (`contracts/02`, `07`, `08`, `09` ; `06` et `10` pour l'aventure) > `source/CONTRAT_REGLES_V3_0_HISTORIQUE.md` > contrats d'architecture et d'interface
(qui ne changent pas les règles) > simulateur de référence > anciens documents. En cas de conflit entre deux textes : le signaler, ne pas choisir en
silence (`contracts/00_GOUVERNANCE_AUTORITE.md`).

**Textes protégés :** `source/`, `contracts/` et `simulator_ref/` ne se modifient pas sans autorisation.

## Non négociable

- Dépôt isolé ; développement sur `main` (commit et push après typecheck, tests et build), sans branche provisoire ni PR sauf demande explicite ; jamais
  de réécriture de l'historique.
- TypeScript strict ; moteur de combat pur et déterministe (`src/game`), sans DOM, rendu ni minuteries. États privé, public et par joueur distincts.
- L'état du jeu fait autorité ; les animations consomment des événements et ne décident jamais des dégâts.
- Choix tactiques **après** la révélation des Primaires, secrets et simultanés. Aucune phase d'interférence réactive.
- Duel joué sur les cartes : clic, glisser-déposer, clavier, manette, inspection ; aucun formulaire comme mécanique centrale.
- **Art par code**, reproductible (graines « jeu » et « art » séparées) : ni image, ni police, ni son, ni modèle 3D externes. **Seule exception : les
  images de la ville** (plus bas). Toute dépendance nouvelle est justifiée et autorisée.
- Un nouvel élément de jeu est livré avec sa leçon (`docs/m17/01_TUTORIEL_DU_DUEL.md`, §4).
- Ne jamais masquer un défaut par du texte ou une animation.
- Aucun chiffre inventé, aucune capture fabriquée : chaque résultat renvoie à sa commande, sa machine et son commit. Un échec se dit.

## Workflow de chaque passe

1. Lire les contrats et le dernier journal ; inspecter le dépôt ; `git status`, relever le commit initial ; résumer ce qui existe / manque / est contradictoire.
2. Si le travail est substantiel, proposer un plan découpé (P0-P1...), dépendances, risques, acceptation. Attendre l'accord du responsable pour tout ce qui change une règle, une image ou une décision déjà prise.
3. Implémenter une tranche verticale **exécutable** et testable, puis tests unitaires / invariants / QA navigateur. Si un outil de capture ou GPU est indisponible, déclarer la limite.
4. Fournir screenshots reproductibles (seed et état public), logs, diff et compte rendu de performance de la machine utilisée quand pertinents. Conserver les preuves utiles dans `artifacts/qa/` ou `screenshots/qa/`.
5. **Avant de terminer la passe, mettre à jour `JOURNAL.md`** : `[OK]`, `[KO]`, `[?]`, preuves, les causes, « Pensée », prochaines actions. Écrire un ADR dans `docs/adr/` pour toute décision d'architecture structurante.
6. Rendre au responsable : commit(s) poussé(s) sur `main`, fichiers touchés, tests exécutés et leur résultat, captures, limites, décisions nécessitant accord, recommandations ordonnées.

## Garde-fous de technique

- Si un framework d'UI est envisagé, argumenter en fonction de la manipulation directe et des flux d'état, sans refondre le moteur.
- Aucun `Math.random()` non contrôlé dans la simulation ni dans la génération visuelle devant être reproductible. Seeds séparées « gameplay » et « art » ; changements de visuel ne modifient pas le tirage de cartes.
- Ne jamais donner à l'IA un accès au plan secret courant du joueur ; elle observe seulement sa vue autorisée.
- L'état gameplay fait autorité ; les animations consomment des événements, ne gouvernent pas les dégâts.
- Qualité : tests de types, unitaires, intégration, et capture navigateur sur 1280×720 / 1920×1080, à la souris, au clavier et à la manette (mobile hors de la 1.0). Zoom et police ajustables ; clavier et clic alternatifs au drag.
- Reporter les demandes hors-scope au backlog ; refuser les ajouts « gratuits » qui multiplient fenêtres, états ou ressources.

## Serveurs de dev et processus de fond (règle du responsable, 2026-10-17)
- Lancer les serveurs de dev avec l'outil de session `preview_start` et une entrée de `.claude/launch.json` (`dev` sur 5173, `preview` sur 4173) ; pour un nouveau port, ajouter une entrée plutôt que de le lancer à la main. Les arrêter avec `preview_stop`.
- Lancer les scripts longs (`npm run qa:rc`, `qa:browser`, `qa:product`, `perf`, `perf:trace`, `shots*`, `video`…) avec `run_in_background` de l'outil Bash, et les arrêter avec `TaskStop` sur leur identifiant de tâche.
- Ne jamais utiliser `taskkill`, `Stop-Process` ni un balayage des processus du système (`Get-CimInstance Win32_Process`, listes de processus filtrées par ligne de commande) pour retrouver ou arrêter des restes : chaque usage exige l'accord du responsable et peut toucher des programmes sans rapport. Si un processus échappe aux outils (un orphelin qui occupe un port), signaler le port et le PID propriétaire (`Get-NetTCPConnection -LocalPort <port>`) et laisser le responsable décider.
- Avant de terminer une session, arrêter tous les serveurs et tâches de fond qu'elle a lancés.

## Images générées : références, sauf images de la ville (décisions du responsable, 2026-10-19)

- Une clé OpenAI est disponible **en local seulement** (`.env.local` du dossier principal, ignoré par git, jamais commité, jamais injecté dans le build : pas de préfixe `VITE_`). Les sessions cloud n'y ont pas accès.
- Les images générées sont des **références de conception** (ville et quartiers, ambiance, essais de caméra, fiches de personnages). Elles n'entrent pas dans le jeu ni dans le build, **sauf les images de la ville : feuilles de personnages et décors des îlots** (section suivante, ADR 027 et 028) ; pour tout le reste (duel, lieux de duel, cartes, interface), la règle « art par code, aucune image externe au runtime » est inchangée.
- Elles doivent rester **cohérentes avec le thème et l'atmosphère du jeu** : HD-2D théâtral ; nuit à dominante indigo / ardoise, pierre froide, ivoire désaturé ; **pour la ville, cible décidée par le responsable le 2026-10-19 (ADR 028)** : la référence initiale, **le Quai la nuit vu de face** (`reference/generated/2026-10-19-quai-nuit-cameras/02.png`), en **HD-2D stylisé** : personnages et accessoires en pixel art net, décor peint au grain fin, lumière ambrée des lanternes, **couleurs des quatre familles** sur les bannières et les accents (Cendre braise, Voile bleu argenté, Ronce vert, Astre or), emblèmes du jeu (pas les enseignes du jeu de cartes classique) ; la direction D encrée (ADR 026) n'est plus la cible ; l'univers des Quatre Voies (familles Cendre, Voile, Ronce, Astre ; le Quai, le Fanal, la salle de jeu de cartes, l'arène, la Grande Cour). Pas de style étranger au jeu.
- **Demandes depuis une session sans clé (cloud)** : par git, selon `demandes-images/README.md` ; la session principale génère et commite les images dans `reference/generated/<demande>/` avec leur fiche, au statut « référence de travail, non approuvée » (exception validée par le responsable le 2026-10-19).
- Traçabilité : brouillons dans `art-gen/` (ignoré par git) ; une image approuvée par le responsable est copiée dans `reference/generated/` avec une fiche (prompt, modèle, date, usage).
- Coût : générer seulement pour une tâche en cours, en annonçant le nombre d'images.

## Images de la ville : feuilles de personnages et décors (amendements du responsable, 2026-10-19, ADR 027 et 028)

- **Périmètre** : seules les feuilles de sprites des personnages qui marchent dans la ville (duelliste joueur, rivaux, PNJ et passants des îlots) et **les décors des îlots de la ville** (plans peints du diorama, accessoires, textures ; ADR 028) peuvent être des images produites avec gpt-image-2 et/ou Aseprite. Les lieux de duel, les cartes et leurs illustrations, les personnages du duel (vectoriel V2), l'interface, les polices et les sons restent en code. Toute autre exception demande une nouvelle décision du responsable.
- **Provenance** : chaque image figure dans un manifeste de `public/` (feuilles : `public/sprites/manifest.json`, contrats v1 à v3, v3 pour le pixel art ; plans de décor : `public/decors/manifest.json`, contrat v1 des plans, passe 55) avec fichier, empreinte SHA-256, géométrie, provenance et statut, et a une fiche `art-src/<sprites|decors>/<id>/fiche.json` : outils et versions (modèle gpt-image-2 et sa date, Aseprite 1.3.x), prompts complets, images d'entrée (chemin et empreinte), paramètres (taille, qualité, fond), date, scripts de traitement, auteur, chaîne des empreintes du brut à l'image finale.
- **Approbation** : `approved: true` seulement après une décision explicite du responsable, citée au JOURNAL. Registre : `art-src/approbations.json` (image et empreinte), appliqué par `tools/m09-approbations.mjs` et vérifié par `test/approbations.test.ts` : aucun drapeau posé à la main ; une image retraitée perd son approbation (passe 104). Hors QA, le jeu refuse une image non approuvée et garde le dessin par code.
- **Contenu** : aucun texte lisible, lettre, chiffre, signature, filigrane ni logo ; pas d'enseignes du jeu de cartes classique (pique, cœur, carreau, trèfle) : seuls les emblèmes des familles du jeu ; aucun personnage d'une autre œuvre, aucune ressemblance avec une personne réelle, aucun nom d'artiste vivant ni de franchise dans les prompts ; style conforme à la cible de l'ADR 028 (référence initiale, HD-2D stylisé) et à l'univers des Quatre Voies.
- **Retouches** : par scripts seulement (Aseprite en mode batch, Lua, Node : détourage, mise à l'échelle, palette, alignement, assemblage, contrôles) ; aucune retouche à la main ; une image qui ne tient pas est régénérée, dans le budget (ADR 028). gpt-image-2 refuse le fond transparent (essai, passe 56) : demander un fond uni absent du sujet (magenta pour un décor, cyan pour un personnage) et le détourer par script (`tools/m09-essai-v4.mjs`).
- **Entrées autorisées** : seulement des images du projet (références approuvées de `reference/generated/`, captures du jeu, nos propres images) ; aucune image trouvée en ligne, aucun pack d'assets tiers.
- **Licences** : la fiche note les conditions en vigueur à la date de production (conditions d'OpenAI pour les sorties de l'API, licence d'Aseprite) ; un point juridique douteux est remonté au responsable, jamais tranché par un agent.
- **Secret** : la clé reste dans `.env.local` du dossier principal ; les scripts de génération la lisent à l'exécution, ne l'affichent jamais et ne sont pas dans le build ; aucune variable `VITE_` ; la QA des images vérifie que `dist/` ne contient aucune clé.
- **Coût** : annoncer le nombre d'images avant chaque génération ; budget par lot fixé par le responsable (**porte du Quai, décor et duelliste joueur : 30 images au plus**, ADR 028) ; usage relevé dans la fiche.
- **Réversible et sûr** : sans manifeste ou sur une image refusée (forme, grille, empreinte, dimensions, statut), le moteur garde le dessin par code et la QA rapporte la raison ; le jeu par défaut (duel) reste identique au pixel près.
- **Reproductibilité** : la génération n'est pas reproductible ; l'image commitée et son empreinte font foi. Les variations des PNJ par graine (recoloration) restent déterministes.
- **Budget** : une feuille PNG ≤ 1 Mo ; un plan de décor PNG ≤ 8 Mo et ≤ 4096 px de côté, 12 plans (8 jusqu'à la passe 60 : diorama plus profond), 32 Mo de fichiers et 160 Mo de mémoire GPU au plus par îlot (contrat v1 des plans, passe 55) ; mémoire GPU des images d'un îlot mesurée et notée au JOURNAL.
- **Tout ou rien** : un îlot n'est dessiné par son diorama que si tous ses plans sont conformes et admis ; sinon il garde son décor par code (jamais de mélange des deux).
- Cahier des charges et chaîne de production : `docs/M09_PERSONNAGES_VILLE_CADRAGE.md` (§3 et §4, amendés par l'ADR 028 : pixel art, scripts seulement) ; décisions : ADR 027 et 028.

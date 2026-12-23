# CLAUDE.md — Les Quatre Voies

RPG de cartes solo pour ordinateur, en TypeScript, Vite et Three.js : une aventure (prologue, quatre familles, Championnat) et un Duel standard,
en français et en anglais. **Version 0.18.0 : jeu complet, en clôture vers la 1.0.0.**

## À lire avant de travailler

1. Ce fichier, puis `AGENTS.md` (règles permanentes de travail).
2. `JOURNAL.md` : seulement « Dernière passe », « À reprendre », « Principes à garder », puis les passes utiles à la tâche (recherche ciblée).
3. Selon le sujet : les contrats (`contracts/`), les ADR (`docs/adr/`), le contrat de la mission (`docs/m10/` à `docs/m18/`), les fiches de
   décisions du responsable (`docs/FICHE_ARBITRAGES_*.md`).

`docs/ETAT_PROJET_ET_LIMITES.md` dit ce qui est livré ; `docs/DECISIONS_OUVERTES_ET_ADR.md`, ce qui attend le responsable. `docs/historique/`
garde les anciens encadrés et mandats : ils ne font plus foi.

## Où en est le projet

Ordre de clôture décidé (fiche de clôture, F2) : lot de correction (fait), **test complet du responsable**, fiche de réception finale (F3), QA finale
sur les deux cartes graphiques et aux réglages par défaut d'un joueur (`tools/jalon-final.mjs`), nettoyage, 1.0.0. Puis une vidéo de présentation, à son feu vert.

## Règles du jeu en vigueur

`V3.0+delta-V3.4` (`RULES_LABEL`, `src/game/model/types.ts`) :

- `source/CONTRAT_REGLES_V3_0_HISTORIQUE.md`, modifié par `contracts/02` (affinité au Rang), `07` (Garde dominée), `08` (Signatures annoncées, une
  révision) et `09` (48 variantes) ; `contracts/06` pour l'aventure seule (neutres, deck R-AV, progression).
- Le contrat 06 est en retard sur des décisions plus récentes du responsable : l'amendement attend son accord
  (`docs/m10/AMENDEMENT_1_AVENANT_06_PROPOSE.md`) ; d'ici là, les fiches citées dans ce texte font foi.
- **Aucune règle, valeur de carte ni annexe de calibrage (`docs/m10/CALIBRAGE_M10A.md`) ne change sans décision du responsable.** Une règle changée
  prend une nouvelle étiquette et des mesures avant / après.
- Secrets (ADR 011) : ni l'interface, ni le journal, ni le son, ni l'IA ne révèlent ce que le joueur ne doit pas savoir.

## Décisions permanentes du responsable

- **Git** : tout se fait sur `main` (commit puis push après `tsc`, tests et build). Pas de force-push ni de réécriture. Les identifiants de commit
  cités avant le 2026-11-12 sont les anciens : `docs/CORRESPONDANCE_COMMITS.md`.
- **QA complète aux jalons seulement** ; entre deux, des vérifications ciblées.
- **Images** : aucune génération sans accord explicite. Un drapeau `approved` ne change que sur ordre, dans une passe à part, par le registre
  (`art-src/approbations.json`). Détail : `AGENTS.md`.
- **Tout nouvel élément de jeu est livré avec sa leçon** (M17, B6 ; `src/lecons/`).
- **Duel** : composition de bureau approuvée, rival de face (ADR 013, 016). Un bouton (« Engager », « Valider », « Défausser ») dès qu'il y a plusieurs
  choix ; une question oui/non avance à la réponse ; une Technique ne se joue que par « Utiliser » (T1 et T2, 2026-11-13, qui remplacent « un clic
  par étape »).
- **Ville** : caméra frontale 2.5D (ADR 024) ; les figures de l'aventure ne bougent pas sans décision.
- **Écrans** : aucune coupe sèche, un seul rideau noir (`src/aventure/rideau.ts`). « Mouvement réduit » est un réglage du jeu, jamais pris au système.
- **Textes** : l'essentiel à l'écran, le détail en infobulle. Écriture épicène sans point médian ; aucun genre pour le protagoniste. Une seule
  maison de l'Astre : l'Observatoire de la Ville haute.
- **Langues** : tout texte visible s'écrit en français dans `tr(...)` ou `tn(...)`, jamais par morceaux ; `node tools/i18n-extraire.mjs --manquants`
  liste ce qui reste à traduire (ADR 051, `docs/i18n/GLOSSAIRE.md`).
- **Musique** : le jazz actuel reste le défaut. Aucune bascule vers la palette 16 bits (M15) sans écoute comparée.
- **Mobile** : hors de la 1.0.
- **Isolation** : ne jamais développer dans `RPG-ArtByCode` ni pousser dessus.

## Travailler et vérifier

- Commandes, paramètres d'adresse et outils : `README.md`.
- **En QA (`?qa=1`), toute nouveauté reste coupée sans son propre paramètre**, pour que les parcours et les comparaisons au pixel près restent
  valables. Conséquence : la QA ne voit pas le jeu d'un joueur ; vérifier aussi avec ses réglages (`tour=assiste&tenir=1&conseils=1&cine=1&vue=1&son=1&repere=1&qualite=auto`).
- Une sauvegarde existante doit toujours se relire : nouveaux champs facultatifs, jamais de perte.
- Mesures d'images : la Radeon 780M affiche l'écran ; une autre charge dessus fausse les résultats, ceux de la RTX 4060 compris.
- **Avant de finir une passe** : mettre à jour `JOURNAL.md` (une entrée en bas, la ligne « Dernière passe », « À reprendre »).

# Audit d'alignement (2026-12-22, passe 244)

Demande du responsable : « une analyse poussée afin de nous assurer que le projet est à présent bien aligné ». État audité : `main` à `8b6d86e`
(0.18.0). Trois relectures indépendantes en lecture seule (décisions contre code ; code des passes 233 à 243 ; documents), une mesure en jeu, et
une contre-vérification des points marqués ✔. **Aucun code du jeu modifié par cet audit.**

## Verdict

**Les règles sont alignées ; ce que le jeu en dit, et les documents d'entrée, ne le sont pas entièrement.** Le moteur, les 48 variantes et les 21
décisions de clôture concordent (réserves ci-dessous sur B3 et E3) ; E6 (documents), la QA finale et la 1.0.0 restent à faire, comme prévu par F2.

## 1. Défauts du jeu

> **Corrigés à la passe 245 (J1 à J12), sur l'accord du responsable.** J6 : chacun des trois adversaires d'une Épreuve rapporte ses 3 PV une seule
> fois, même si la série est à recommencer. Preuves : `test/alignement-2026-12.test.ts`, `tools/langue-deux-modes.mjs`, journal.

| # | Gravité | Défaut | Preuve |
|---|---|---|---|
| J1 | Important ✔ | Le menu tactique affiche un bonus faux pour les variantes à bonus (Surenchère avec une Primaire Voile : « +3 », réel +5 ; Boussole, Mur de ronces, Zénith, Tison, Harmonie, Constellation) | `controller.ts` `supportLabel` |
| J2 | Important ✔ | L'aventure annonce l'ancienne règle des PV (« à chaque combat, victoire ou défaite ») ; après une défaite, l'infobulle parle d'abandon (décision B3) | `app.ts:2191`, aide `app.ts:2510`, anglais compris |
| J3 | Important ✔ | Le duel perd halo puis tous ses effets d'image en 7 s quand l'écran passe de 165 à 60 Hz, alors que rien n'est lent (même faux déclenchement que celui corrigé pour la ville, passe 243) | `postFallback.ts`, seuils de l'arène |
| J4 | Important ✔ | Changer de langue dans l'aventure ne prévient pas pour un duel sauvegardé au Duel standard, et inversement : ce duel n'est plus repris exactement | `app.ts` `changerLangue`, `options.ts` |
| J5 | Important | Changer de langue recharge la page même si la sauvegarde vient d'échouer : progression non écrite perdue | `changer.ts` `appliquerLangue` |
| J6 | Moyen | B3 contournable : une Épreuve perdue après une victoire redonne +3 PV à chaque essai ; et l'historique coupé à 60 duels fait oublier une vieille victoire | `fin.ts:107-116` |
| J7 | Moyen | Qualité réduite de la ville : la passe d'encre et le reflet tournent encore pour rien, et un flou de bascule apparaît | `ville.ts` `applyRig`, `render` |
| J8 | Moyen | « Qualité graphique » sans effet et libellé faux quand la ville n'est pas construite (Récit guidé après rechargement) | `app.ts` `etatQualite` |
| J9 | Mineur ✔ | Lettres A, B, C fausses au choix d'une variante quand l'une est déjà possédée | `app.ts:2158` |
| J10 | Mineur | En anglais : nom français d'une Technique gagnée au résultat et au registre ; mauvais son pour un effet masqué annulé ; un contresens (`lecons.json:149`) | `app.ts:2844, 2911, 2920`, `evenements.ts:57` |
| J11 | Mineur | Textes : Fournaise contre Rempart annoncées toutes deux réussies ; résumé d'Entrave ; « six leçons de base » (sept) ; « deux Techniques » dans l'aide ; Épreuve et Joute qui ne nomment que la variante A ; verdict d'Équinoxe ; raison de Rupture contre Bravade ; détail du Rang avec Harmonie | relecture |
| J12 | Mineur | Recentrage choisi sur une carte déjà marquée pour la défausse : choix perdu (aucun Insight dépensé) ; `?seed=` agit sans `?qa=1` (E3) | `controller.ts:806`, `app.ts:1906`, `shell.ts:257` |

## 2. Ralentissement signalé

- Mesuré cette fois comme chez le responsable : densité 1,75, tour assisté, temps forts tenus, conseils, son ; titre et ville aussi sans `?qa=1`.
  Premier duel et reprise après rechargement : au rythme de l'écran (60 images par seconde ce jour-là). **Toujours pas reproduit.**
- Les erreurs « Feedback loop » de `chrome://gpu` ne viennent pas du jeu, d'après la relecture : ses passes plein écran dessinent sans index, ses
  surfaces qui lisent un reflet en sont exclues, ses points écrivent leur taille. Une autre page 3D du même Chrome est l'origine la plus probable
  (supposé) ; ouverte en même temps, elle pourrait aussi expliquer le ralentissement (supposé).

## 3. Documents et outils

> **Fait à la passe 246 :** documents d'entrée, statuts et script de QA finale (`tools/jalon-final.mjs`). L'amendement du contrat 06, approuvé
> par le responsable, est versé (`contracts/10_AMENDEMENT_1_MODE_AVENTURE.md`, passe 247). Le poids du dépôt reste pour le nettoyage.

- **Trompeur** : `CLAUDE.md` et `README` donnent le contrat 02 comme seul delta (07, 08, 09 approuvés) ; mandats M01 à M03 dits « actifs » ; règle
  M18 « un clic sans valider » sans renvoi à T1 ; M09 « en pause », M11 à M13 « à recevoir », avenant 09 « proposé ».
- **Contrat 06 dépassé par des décisions postérieures** : deux Techniques (M16), revanche sans récompense (contrat 09), PV à chaque combat (B3).
  Amendement à faire approuver par le responsable.
- **La QA finale échouerait** ✔ : `jalon-2026-10.sh`, `m10f-campagne.sh`, `v33-jalon.sh` appellent `tools/m09-demo.mjs`, supprimé ; le premier compare
  aussi en `?cartes=v1`, retiré. Il faut un script de jalon final (M14 à M18, manette, langue, réglages d'un joueur).
- **ADR** 001, 002, 005 à 010, 012, 015 « proposés » alors qu'ils sont en production ; ADR 043, 048, 049 réellement ouverts.
- **Dépôt** : 548 Mo suivis, dont 356 Mo de captures (239 Mo à la passe 230) ; 59 fichiers suivis bien qu'ignorés. Aucun secret trouvé.

## 4. Ce qui attend le responsable

- **Test complet** : M11 (C1, R4, S3), M12 (R4), M13 (S1 à S5, N1, N2), M14 (R1 à R3, T1, T2), M16, M17, M18 et retours T1 à T4, manette, Préparation,
  relecture de l'anglais (M5) ; puis la fiche de réception finale (F3).
- **À trancher** : l'amendement du contrat 06 ; M15 (son 16 bits) dans la 1.0 ou après ; voile et épaisseur des façades (ADR 050).

## 5. Ordre proposé

1. Lot de correction : J1 à J12 (ils appliquent des décisions déjà prises, sauf un détail à fixer pour J6 : ce que rapporte une Épreuve recommencée).
2. Documents (E6) et script de jalon final. 3. Test complet et fiche F3. 4. QA finale sur les deux cartes graphiques. 5. 1.0.0, puis la vidéo.

## Limites

Mesures d'équilibre non refaites ; rendu des défauts non regardé à l'écran ; J5 à J8 et J10 à J12 établis par lecture du code, sans reproduction en
navigateur ; RTX 4060 non mesurée.

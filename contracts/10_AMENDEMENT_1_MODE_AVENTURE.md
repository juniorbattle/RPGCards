# 10 — Amendement 1 de l'avenant 06 (mode Aventure)

**Statut : FIGÉ / APPROUVÉ** par le responsable le 2026-12-22 (« J'approuve »), point 5 (b) compris. Proposé le 2026-12-22 (passe 246), versé à la passe 247.
§2, dernier point, remplacé le 2026-12-23 (« J'approuve », passe 252) : la carte est le seul mode de l'aventure (ADR 052).
§5 (a), exception des cartes gardées ajoutée le 2026-12-25 (« Oui, ajoute », passe 255, ADR 053).
§4, premier point, accordé le 2026-12-28 (« Oui, accorde-le », passe 260) : l'écran titre ne mène plus au Duel standard.
Il prime sur les passages du contrat 06 qu'il modifie ; le reste du contrat 06 ne change pas.

**Pourquoi.** Le contrat 06 date du 2026-10-20. Le responsable a pris depuis des décisions qui le contredisent, déjà appliquées dans le jeu. Cet
amendement **ne change rien au jeu** : il met le contrat d'accord avec ces décisions.

## 1. Techniques (AV-03 point 5, AV-04, AV-05) — fiche M16, T1 à T6

- Un deck d'aventure porte **une ou deux** Techniques distinctes.
- **Nouvelle aventure** : une seule Technique, au choix, Sondage ou Recentrage. L'autre se gagne à la **première victoire contre un cadet**. La
  Technique d'une famille se gagne en battant **son chef**, avec la Signature (et non plus avec les Basics).
- **À armes égales** : un adversaire n'équipe pas plus de Techniques que le joueur n'en a apprises (une au moins, deux au plus).
- Une aventure commencée avant ce calendrier garde le sien.

## 2. Variantes et revanches (AV-07) — avenant 09, fiche M12

- Quarante-huit variantes, trois (A, B, C) par identité, au lieu de seize.
- La première victoire qui donne une variante laisse **choisir** entre celles de l'identité. **Une revanche gagnée au même endroit donne la suivante**
  qui manque ; quand il n'en manque plus, rien. Le titre du Championnat donne toutes celles qui manquent.
- Des variantes se trouvent aussi en ville : sur la carte, là où une carte brille (chasse aux cartes, fiche M16, C1 à C4).

## 3. Contraintes des Joutes (AV-07) — fiche de clôture, C1

Cendre : une variante Cendre IV équipée. Voile : au moins deux variantes Voile. Astre : au moins deux familles. Ronce : inchangée.

## 4. Lieux et ouverture du jeu (AV-00, AV-10, AV-12) — fiches M09, M11 (D2), ordre du 2026-11-01

- Le jeu s'ouvre sur l'aventure ; le Duel standard, par `?standard=1` seulement. La démo est retirée.
- La maison de l'Astre est **l'Observatoire de la Ville haute** ; ses figures reçoivent les défis au Parvis.
- Les images de la ville sont approuvées : les six quartiers en rangs sont le décor du jeu ; la ville dessinée par code reste en secours.

## 5. Points de vie du joueur (AV-08) — fiche de clôture, B3

- **(a)** +3 PV, sans plafond, seulement pour une **victoire qui apporte quelque chose** : la première contre une rencontre, un duel de la trame, ou un gain
  au registre, **sauf le duel pour une carte gardée, qui ne donne que la carte**. Ni défaite, ni abandon, ni revanche sans gain. Remplace « à chaque combat ».
- **(b)** Dans une Épreuve, chacun des trois adversaires compte **une seule fois**, même si la série est à recommencer.

## 6. Sauvegarde (AV-09)

Schéma `aventure/2` (une sauvegarde `aventure/1` se migre sans perte, son original gardé à part) ; catalogue `catalogue-V3.0+48v+4s+6t+4n`.

## 7. Contrat 00 (ordre d'autorité)

`contracts/02`, `07`, `08` et `09` priment sur les seuls passages qu'ils modifient, le plus récent l'emportant ; `06` et le présent amendement pour le seul mode
Aventure. Appliqué dans `contracts/00`.

## Preuves dans le code

`src/aventure/deck.ts` (une ou deux Techniques), `aventure.ts` (`calendrier`, cas `combat`), `rencontres.ts` (`techniquesAdverses`), `fin.ts`
(`choixVariante`, `enjeuVariante`, `dejaVaincus`), `competitions.ts` (`CONTRAINTE_JOUTE`), `modele.ts` (maisons), `sauvegarde.ts` (schéma, catalogue) ; tests
`m16`, `m12-aventure-variantes`, `cloture-aventure`, `alignement-2026-12`.

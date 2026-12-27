# M20 — La fin d'un duel

**Statut :** livré le 2026-12-27 (passe 256), à recevoir au test complet. **Décision :** ADR 054.

**Demande du responsable :** « oui je veux surtout mettre une importance sur l'aspect visuel », à la proposition « un vrai coup final, et la carte gagnée
qui se retourne en grand avant d'entrer au registre ; aucune règle changée, aucune image générée ».

## Ce que voit le joueur

1. **Le coup final** (aventure et Duel standard). Le coup s'arrête sur image : entaille, chiffre des dégâts, fentes qui courent sur la carte vaincue. Elle
   se brise en éclats ; la carte gagnante avance au centre dans la lumière de sa famille ; le reste de l'interface s'efface. Le rival réagit
   au coup, puis au verdict. Environ trois secondes, puis le noir.
2. **Le résultat** (aventure). « Victoire » s'écrit lettre par lettre, en or, dans une lumière qui tourne ; « Défaite », en argent, sous une cendre froide. Le
   bilan arrive ensuite, les PV gagnés se comptent.
3. **La carte gagnée.** Elle glisse face cachée, se charge selon sa rareté, se retourne dans la lumière de sa famille et dit son nom et son effet. Le
   premier clic (Espace, Entrée, manette) finit l'animation, le second range la carte dans « Entre au registre ». Une Technique se montre sous
   la forme de son sceau. Une carte que le joueur vient de choisir n'est pas révélée une seconde fois.
4. **Le choix d'une variante.** Les trois cartes se retournent l'une après l'autre, en plus grand.

## Ce qui ne change pas

Aucune règle, valeur de carte ni progression. L'écriture au registre a lieu avant la mise en scène : la passer ou fermer le jeu ne perd rien. Les leçons
gardent leur fin simple. Ce n'est pas un nouvel élément de jeu : pas de leçon à ajouter.

## Comment c'est fait

| Fichier | Rôle |
|---|---|
| `src/presentation/finale.ts` | ce qui est permis, les temps, la géométrie des éclats (pur, testé) |
| `src/presentation/coupFinal.ts`, `eclats.ts` | le coup final, préparé pendant le face-à-face, joué au coup |
| `src/presentation/lumiere.ts`, `poussiere.ts` | rayons et grains, dessinés sur des toiles |
| `src/presentation/prechauffe.ts` | la scène jouée une fois, invisible, sous le noir avant le premier duel : la carte graphique compile ses effets à ce moment-là |
| `src/aventure/revelation.ts`, `sceauGrand.ts`, `finaleStyles.ts` | la carte gagnée, le sceau d'une Technique, les styles |

Adresse : `?finale=0` coupe la mise en scène ; en QA (`?qa=1`), il faut `finale=1`. « Mouvement réduit » : la carte vaincue s'efface, la carte gagnée paraît
de face, rien ne vole ni ne tourne. Le Duel standard passe désormais par le rideau noir entre le coup final et le résultat (il coupait net).

Planche image par image : `screenshots/qa/m20/planche-victoire.png`.

## Mesures

`node tools/m20-finale.mjs` (Radeon 780M, 1280 × 720, navigateur neuf) : pendant le coup final, une image toutes les 6 ms en médiane comme à 95 % ; la plus
longue, 30 à 48 ms. Avant la préparation sous le noir, trois arrêts de 200 à 440 ms ; l'ancienne fin en avait un de 333 ms.

Reste un arrêt de 100 à 160 ms au résultat ou à l'arrivée de la carte, une seule fois par navigateur.

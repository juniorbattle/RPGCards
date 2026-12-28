# ADR 054 — La fin d'un duel est mise en scène

**Statut : accepté** (accord du responsable sur la proposition, passe 256). À recevoir au test complet.

**Contexte.** Le dernier Clash ressemblait aux autres : des particules, le noir, un panneau calme avec la carte gagnée en vignette. Depuis l'ADR 053,
chaque carte de la ville se gagne en duel : ce moment est la récompense du jeu.

**Décision.** Trois temps forts : le coup final (la carte vaincue se brise), l'arrivée du résultat, la carte gagnée retournée en grand puis rangée au
registre. Tout est dessiné par le code. Active pour le joueur, `?finale=0` la coupe, `?finale=1` la rétablit en QA.

**Options écartées.** Une séquence vidéo ou des images générées (accord exigé, style étranger aux cartes) ; la même mise en scène à chaque Clash
(elle perdrait son poids et allongerait les duels) ; une révélation qui s'enchaîne seule (le joueur garde la main).

**Conséquences.** La fin d'un duel dure environ trois secondes de plus, abrégeables par « Passer » puis d'un clic. Le Duel standard gagne un fondu au noir. Les cartes
neutres, grises, tiennent maintenant le centre de l'écran. **Décision du responsable (2026-12-27) :** elles gardent leur dessin actuel, sobre, parce
qu'elles sont neutres ; trois habillages dessinés par le code ont été montrés et écartés (passe 257).

**Vérifications.** `test/m20-finale.test.ts` ; `tools/m20-finale.mjs` filme et mesure victoire, défaite, choix, Signature, Duel standard et mouvement réduit.

**Détail :** `docs/m20/01_LA_FIN_D_UN_DUEL.md`.

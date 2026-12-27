/**
 * M20 (ADR 054) — styles de la fin d'un duel : le mot du résultat, son décor, la carte révélée en grand et le choix d'une
 * variante. Posés avec ceux de l'aventure ; tout est sous `.av-finale` ou `.av-revelation` (rien ne change sans la mise en
 * scène). Les entrées ne jouent que sous `.lqv-fondus` (réglage « Mouvement réduit » du jeu).
 */
export const STYLES_FINALE = `
.av-fin-decor { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
.av-fin-decor.gagne { background: linear-gradient(180deg, rgba(30, 18, 6, 0) 30%, rgba(46, 28, 8, 0.35) 100%); }
.av-fin-decor.perd { background: linear-gradient(180deg, rgba(14, 20, 36, 0.55), rgba(8, 10, 18, 0.35)); }
.av-fin-rais, .av-fin-halo { position: absolute; left: 50%; top: 50%; translate: -50% -50%; }
.av-fin-rais { width: 170vh; height: 170vh; opacity: 0.5; }
.av-fin-halo { width: 120vh; height: 60vh; background: radial-gradient(ellipse, rgba(255, 206, 120, 0.36), rgba(255, 180, 90, 0.12) 45%, transparent 70%); }
.lqv-fondus .av-fin-decor { transition: opacity 0.4s ease; }
.av-fin-decor:has(~ .derriere) { opacity: 0; }
.lqv-fondus .av-fin-rais { animation: av-fin-leve 1.6s 0.6s cubic-bezier(0.16, 0.84, 0.28, 1) both; }
.lqv-fondus .av-fin-halo { animation: lqv-texte 1.2s 0.2s ease-out both; }
@keyframes av-fin-leve { from { opacity: 0; scale: 0.5; } to { opacity: 0.5; scale: 1; } }

.av-resultat.av-finale .av-h1 { position: relative; display: flex; justify-content: center; margin: 0 0 4px; font-size: clamp(54px, 14.5vh, 168px); line-height: 1; letter-spacing: 0.015em; text-shadow: none; }
.av-resultat.av-finale.av-serre .av-h1 { font-size: clamp(40px, 8.5vh, 96px); }
.av-mot > span { display: inline-block; white-space: pre; color: transparent; -webkit-background-clip: text; background-clip: text; background-image: linear-gradient(180deg, #fffdf2 12%, #ffe6a4 36%, #f0b84e 56%, #b8752a 72%, #ffdf96 90%); filter: drop-shadow(0 0.025em 0 #4a2708) drop-shadow(0 0.05em 0.08em rgba(0, 0, 0, 0.75)); }
.issue-defaite .av-mot > span { background-image: linear-gradient(180deg, #eef0f6 14%, #b9bfce 42%, #75788c 64%, #4c4a5c 88%); filter: drop-shadow(0 0.05em 0.1em rgba(0, 0, 0, 0.85)); }
.issue-abandon .av-mot > span { background-image: linear-gradient(180deg, #efe9dc, #a79f90); }
.lqv-fondus .issue-victoire .av-mot > span { animation: av-lettre 0.62s calc(0.7s + var(--i) * 0.055s) cubic-bezier(0.2, 1.35, 0.4, 1) both; }
.lqv-fondus .issue-defaite .av-mot > span { animation: av-lettre-tombe 0.95s calc(0.6s + var(--i) * 0.075s) cubic-bezier(0.2, 0.7, 0.2, 1) both; }
@keyframes av-lettre { from { opacity: 0; transform: translateY(-0.18em) scale(2.1); } 45% { opacity: 1; } to { opacity: 1; transform: none; } }
@keyframes av-lettre-tombe { from { opacity: 0; transform: translateY(-0.32em); } to { opacity: 1; transform: none; } }
/* un reflet qui traverse le mot, une fois */
.issue-victoire .av-mot::after { content: attr(aria-label); position: absolute; inset: 0; display: grid; place-items: center; color: transparent; -webkit-background-clip: text; background-clip: text; background-image: linear-gradient(105deg, transparent 42%, rgba(255, 255, 255, 0.95) 50%, transparent 58%); background-size: 260% 100%; background-position: 130% 0; pointer-events: none; }
.lqv-fondus .issue-victoire .av-mot::after { animation: av-reflet 1.15s 1.5s ease-in-out both; }
@keyframes av-reflet { from { background-position: 130% 0; } to { background-position: -40% 0; } }

/* le bilan suit le mot, case par case ; il attend la carte s'il y en a une à révéler */
.av-finale { --des: 1.35s; }
.lqv-fondus .av-finale :is(.av-surtitre, .av-trait) { animation: lqv-entree 0.5s 1.15s ease-out both; }
.lqv-fondus .av-finale .av-bilan-panneau { animation: lqv-entree 0.5s var(--des) cubic-bezier(0.22, 0.61, 0.36, 1) both; }
.lqv-fondus .av-finale .av-bilan-panneau :is(.av-bilan-case, .av-bilan-gains, .av-bilan-note) { animation: lqv-entree 0.45s calc(var(--des) + 0.14s) ease-out both; }
.lqv-fondus .av-finale .av-bilan-panneau .av-bilan-gains { animation-delay: calc(var(--des) + 0.26s); }
.lqv-fondus .av-finale .av-bilan-panneau .av-bilan-note { animation-delay: calc(var(--des) + 0.38s); }
.lqv-fondus .av-finale .av-items { animation: lqv-entree 0.45s calc(var(--des) + 0.5s) ease-out both; }
/* après le choix d'une variante : « Victoire » est déjà à l'écran, seul le bilan change */
.av-finale.av-deja { --des: 0.1s; }
.lqv-fondus .av-finale.av-deja :is(.av-mot > span, .av-mot, .av-surtitre, .av-trait), .lqv-fondus .av-finale.av-deja .av-mot::after { animation: none; }
.lqv-fondus .av-finale.av-deja .av-gain > :first-child { animation: av-posee 0.75s 0.55s ease-out both; }
.lqv-fondus .av-finale { transition: opacity 0.4s ease; }
.av-finale.derriere { opacity: 0; }
.av-finale.range { --des: 0.1s; }
.av-finale.en-attente :is(.av-bilan-panneau, .av-items) { opacity: 0; animation: none; }
.av-finale .av-gains.peu { --card-w: 92px; }
.av-finale .av-gains.peu .av-gain figcaption b { font-size: 16px; }
.av-gain.vient > :first-child { visibility: hidden; }
.lqv-fondus .av-gain.posee > :first-child { animation: av-posee 0.75s ease-out; }
@keyframes av-posee { 0% { filter: brightness(2.1); transform: scale(1.09); } 100% { filter: none; transform: none; } }
.av-pv b.monte { display: inline-block; }
.lqv-fondus .av-pv b.monte { animation: av-monte 0.55s ease-out; }
@keyframes av-monte { 0% { transform: scale(1); } 35% { transform: scale(1.32); color: #fff6d8; } 100% { transform: none; } }

/* --- la carte révélée --- */
.av-revelation { --card-h: min(50vh, 560px); --card-w: calc(var(--card-h) / 1.4); --radius: calc(var(--card-w) * 0.07); --rev-y: 44%; position: fixed; inset: 0; z-index: 6; overflow: hidden; color: var(--lqv-ivoire); text-align: center; cursor: pointer; }
.rev-nuit { position: absolute; inset: 0; background: radial-gradient(ellipse 62% 74% at 50% var(--rev-y), color-mix(in srgb, var(--revc) 13%, rgba(5, 5, 11, 0.86)), rgba(3, 3, 8, 0.95) 78%); }
.rev-rais, .rev-halo, .rev-onde, .rev-eclair { position: absolute; left: 50%; top: var(--rev-y); transform: translate(-50%, -50%); pointer-events: none; }
.rev-rais { width: 165vh; height: 165vh; }
.rev-halo { width: 96vh; height: 96vh; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--revc) 72%, #fff) 0%, color-mix(in srgb, var(--revc) 42%, transparent) 26%, transparent 68%); }
.rev-onde { width: 50vh; height: 50vh; border-radius: 50%; border: 0.55vh solid color-mix(in srgb, var(--revc) 55%, #fff); box-shadow: 0 0 3.4vh var(--revc), inset 0 0 3.4vh color-mix(in srgb, var(--revc) 60%, transparent); opacity: 0; }
.rev-eclair { width: 110vh; height: 110vh; border-radius: 50%; background: radial-gradient(circle, #fff 0%, rgba(255, 250, 232, 0.75) 22%, color-mix(in srgb, var(--revc) 40%, transparent) 46%, transparent 70%); opacity: 0; }
.rev-poussiere { position: absolute; }
.rev-scene { position: absolute; left: 50%; top: var(--rev-y); width: var(--card-w); height: var(--card-h); margin: calc(var(--card-h) / -2) 0 0 calc(var(--card-w) / -2); perspective: 1200px; will-change: transform; }
.rev-incline, .rev-carte { position: absolute; inset: 0; transform-style: preserve-3d; }
.lqv-fondus .rev-incline { transition: transform 0.18s ease-out; }
.rev-face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.rev-face.devant { transform: rotateY(180deg); }
.rev-face .card { --card-w: inherit; --card-h: inherit; cursor: inherit; box-shadow: 0 0 0 calc(var(--card-w) * 0.018) var(--famc), 0 0 calc(var(--card-w) * 0.22) color-mix(in srgb, var(--revc) 75%, transparent), 0 calc(var(--card-w) * 0.1) calc(var(--card-w) * 0.2) rgba(0, 0, 0, 0.7); }
.rev-face.dos .card { box-shadow: 0 0 0 calc(var(--card-w) * 0.018) #b89a5e, 0 0 calc(var(--card-w) * 0.2) color-mix(in srgb, var(--gemme) 55%, transparent), 0 calc(var(--card-w) * 0.1) calc(var(--card-w) * 0.2) rgba(0, 0, 0, 0.7); }
.rev-lustre { position: absolute; top: -10%; bottom: -10%; left: 0; width: 55%; transform: translateX(-130%) skewX(-18deg); background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.16) 30%, rgba(255, 255, 255, 0.55) 50%, rgba(255, 255, 255, 0.16) 70%, transparent); pointer-events: none; }
.rev-sur { position: absolute; left: 50%; top: calc(var(--rev-y) - var(--card-h) / 2 - 6.4vh); margin: 0; transform: translateX(-50%); color: var(--lqv-or-clair); font: 700 clamp(13px, 2vh, 20px)/1.2 Georgia, serif; letter-spacing: 0.26em; text-transform: uppercase; white-space: nowrap; text-shadow: 0 2px 6px #000; }
.rev-texte { position: absolute; left: 0; right: 0; top: calc(var(--rev-y) + var(--card-h) / 2 + 2.2vh); display: grid; justify-items: center; gap: 0.6vh; padding: 0 5vw; }
.rev-nom { margin: 0; font: 700 clamp(28px, 5.4vh, 62px)/1.05 Georgia, serif; color: #fff6de; text-shadow: 0 0 0.5em color-mix(in srgb, var(--revc) 80%, transparent), 0 0.05em 0.12em #000; }
.rev-nature { display: flex; align-items: center; gap: 14px; margin: 0; font: 700 clamp(15px, 2.35vh, 25px)/1.2 Georgia, serif; color: color-mix(in srgb, var(--revc) 55%, #fff); text-shadow: 0 1px 4px #000; }
.rev-rarete { display: inline-flex; align-items: center; gap: 8px; padding: 0.22em 0.8em; border: 1px solid color-mix(in srgb, var(--gemme) 60%, transparent); border-radius: 999px; background: rgba(8, 8, 14, 0.6); color: var(--gemme); font: 700 clamp(11px, 1.6vh, 16px)/1.2 system-ui, sans-serif; letter-spacing: 0.06em; }
.rev-rarete i { width: 0.6em; height: 0.6em; transform: rotate(45deg); background: var(--gemme); box-shadow: 0 0 8px var(--gemme); }
.rev-effet { margin: 0; max-width: 720px; color: #e6dcc6; font: clamp(14px, 2.05vh, 21px)/1.35 Georgia, serif; text-shadow: 0 1px 4px #000; }
.rev-suite { position: absolute; left: 50%; bottom: 3.6vh; transform: translateX(-50%); min-width: min(320px, 80vw) !important; }
.rev-sceau { --famc: #d6a24a; color: #ffe7b0; background: #120c06; }
.rev-sceau > span { position: absolute; display: block; } .rev-sceau svg { display: block; width: 100%; height: 100%; }
.rev-sceau-fond { inset: 0; }
.rev-sceau-ico { left: 31%; top: 26.3%; width: 38%; height: 27.2%; filter: drop-shadow(0 0 calc(var(--card-w) * 0.03) #ffc65a); }
.rev-sceau-nom { left: 0; right: 0; top: 79.6%; text-align: center; } .rev-sceau-nom b { display: block; font: 700 calc(var(--card-w) * 0.098)/1.15 Georgia, serif; color: #fff3d2; }
.rev-sceau-nom small { display: block; font: 700 calc(var(--card-w) * 0.042)/1.4 Georgia, serif; letter-spacing: 0.2em; text-transform: uppercase; color: #e2b45c; }
.av-finale .av-tech { background: radial-gradient(circle at 50% 38%, #5a441d, #17100a 78%); } .av-finale .av-tech > i { display: block; width: 34px; height: 34px; } .av-finale .av-tech > b { display: none; }

/* --- le choix d'une variante : trois cartes qui se retournent l'une après l'autre --- */
.av-finale .av-choix-cartes { gap: clamp(14px, 2.4vw, 44px); margin: 2.6vh 0 0.6vh; }
.av-finale .av-choix-carte { --card-w: clamp(116px, 21vh, 236px); --card-h: calc(var(--card-w) * 1.4); --revc: #ffd98a; --gemme: #ffd98a; width: calc(var(--card-w) + 46px); }
.av-choix-vol { position: relative; width: var(--card-w); height: calc(var(--card-w) * 1.4); perspective: 900px; transition: transform 0.2s ease-out; }
.av-choix-vol > div { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateY(180deg); }
.av-choix-carte:is(:hover, :has(:focus-visible)) .av-choix-vol { transform: translateY(-5px) scale(1.03); }
.lqv-fondus .av-choix-vol > div { animation: av-choix-tour 0.78s calc(1.15s + var(--k) * 0.2s) cubic-bezier(0.3, 0.7, 0.3, 1) both; }
@keyframes av-choix-tour { 0% { transform: rotateY(0) scale(0.92); } 55% { transform: rotateY(195deg) scale(1.07); } 100% { transform: rotateY(180deg); } }
.lqv-fondus .av-finale .av-choix-carte > :not(.av-choix-vol) { animation: lqv-entree 0.4s calc(1.6s + var(--k) * 0.2s) ease-out both; }
@media (max-height: 620px) { .av-revelation { --card-h: 44vh; --rev-y: 40%; } }
`;

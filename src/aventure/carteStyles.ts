/**
 * M19 — styles de la carte de zone. Les tailles sont en unités de maquette (`u` : 1 px à 1280 × 720, jusqu'à 1,5 px sur un
 * grand écran) ; sous 500 px de haut (téléphone à l'horizontale), une disposition resserrée. Les mouvements ne tournent
 * que sous `.lqv-fondus` (réglage « Mouvement réduit » du jeu).
 */
const u = (n: number) => `calc(${n} * var(--u))`;

let fait = false;
export function installerStylesCarte(): void {
  if (fait) return;
  fait = true;
  const s = document.createElement('style');
  s.textContent = `
.carte { --u: clamp(1px, min(0.078125vw, 0.13889vh), 1.5px); --fond: rgba(10, 13, 24, .93); --bord: rgba(201, 163, 92, .55);
  position: fixed; inset: 0; overflow: hidden; color: #f0e8d8; font-family: Georgia, 'Times New Roman', serif; pointer-events: none; }
.carte button, .carte-fiche, .carte-aide { pointer-events: auto; }
.carte button { font-family: inherit; color: inherit; cursor: pointer; }
.carte button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.carte [hidden] { display: none !important; }
.carte-voile { position: absolute; inset: 0; background: linear-gradient(rgba(5,6,12,.6), rgba(5,6,12,0) 28%, rgba(5,6,12,0) 70%, rgba(5,6,12,.88)); }

.carte-objectif, .carte-fiche { box-sizing: border-box; background: var(--fond); border: 1px solid var(--bord); border-radius: ${u(10)}; box-shadow: 0 10px 30px rgba(0,0,0,.55); }
.carte-objectif { position: absolute; left: ${u(24)}; top: ${u(20)}; width: ${u(372)}; padding: ${u(14)} ${u(18)} ${u(12)}; pointer-events: auto; }
.carte-sur { display: block; font-size: ${u(12)}; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #f2c75c; }
.carte-objectif h1 { margin: ${u(2)} 0 0; font-size: ${u(30)}; line-height: 1.2; color: #fff3d4; }
.carte-detail { margin: ${u(2)} 0 0; font-size: ${u(14)}; color: #c3b8a2; }
.carte-chapitre { margin: ${u(12)} 0 0; padding-top: ${u(9)}; border-top: 1px solid rgba(201,163,92,.3); font-size: ${u(12)}; color: #c3b8a2; }
.carte-chemin { display: flex; align-items: flex-start; margin: ${u(9)} 0 0; padding: 0; list-style: none; }
.carte-pas { position: relative; flex: 1; display: flex; flex-direction: column; align-items: center; gap: ${u(4)}; font-size: ${u(13)}; font-weight: 700; color: #c3b8a2; }
.carte-pas + .carte-pas::before { content: ''; position: absolute; top: ${u(22)}; right: calc(50% + ${u(27)}); width: calc(100% - ${u(54)}); height: 2px; background: rgba(154,160,176,.45); }
.carte-pas img, .carte-pas > b { width: ${u(44)}; height: ${u(44)}; border-radius: 50%; object-fit: cover; box-sizing: border-box; }
.carte-pas img { box-shadow: 0 0 0 2px #9aa0b0; }
.carte-pas.apres img { filter: grayscale(1) brightness(.6); }
.carte-pas.ici { color: #ffe9ae; }
.carte-pas.ici img { box-shadow: 0 0 0 3px #f2c75c, 0 0 14px #ffcf6a99; }
.carte-pas.fait img { box-shadow: 0 0 0 2px #8fd19a; }
.carte-pas > b { display: flex; align-items: center; justify-content: center; border: 2px dashed #f2c75c; color: #f2c75c; font-size: ${u(20)}; }
.carte-objectif .carte-gros { margin-top: ${u(12)}; }
.carte-objectif .carte-gros.long { font-size: ${u(18.5)}; }

.carte-outils { position: absolute; right: ${u(24)}; top: ${u(20)}; display: flex; gap: ${u(8)}; }
.carte-outil { display: flex; align-items: center; justify-content: center; min-height: max(44px, ${u(44)}); padding: 0 ${u(18)}; box-sizing: border-box; font-size: ${u(15)}; font-weight: 700; background: var(--fond); border: 1px solid var(--bord); border-radius: ${u(10)}; }
.carte-outil.rond { width: max(44px, ${u(44)}); padding: 0; }
.carte-outil:hover, .carte-pin:hover .carte-etiquette { border-color: #ffe7a8; }
/* le repère du clavier et de la manette entoure le médaillon, pas tout le bloc */
/* fiche ouverte, la caméra s'est décalée : une personne coupée par le bord s'efface au lieu de dépasser */
.carte.choisi .carte-ancre.dehors:not(.choisie) { visibility: hidden; }
.carte button.carte-pin:focus-visible { outline: none; }
.carte-pin:focus-visible .carte-medaillon { outline: 3px solid #fff; outline-offset: 6px; }
.carte-pin:focus-visible .carte-etiquette { border-color: #fff; }
.carte-gros { display: flex; align-items: center; justify-content: center; gap: .4em; width: 100%; min-height: max(48px, ${u(54)}); font-size: ${u(21)}; font-weight: 700; color: #201604 !important; background: linear-gradient(#ffedb4, #e5b04a); border: 0; border-radius: ${u(10)}; box-shadow: 0 6px 18px #000a; }

.carte-ancre { position: absolute; width: 0; height: 0; }
.carte-pin { --teinte: #f2c75c; position: absolute; left: 0; bottom: 0; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; min-width: ${u(92)}; padding: 0; background: none; border: 0; transition: opacity .2s; }
.carte-pin.epreuve, .carte-pin.joute, .carte-fiche.epreuve, .carte-fiche.joute { --teinte: #c59bf2; }
.carte-pin.entrainement, .carte-fiche.entrainement { --teinte: #8fc7ef; }
.carte-pin.verrou, .carte-fiche.verrou { --teinte: #9aa0b0; }
.carte-pin.battue, .carte-fiche.battue, .carte-pin.revanches { --teinte: #8fd19a; }
.carte-pin.lueur, .carte-fiche.lueur { --teinte: #6fe3d2; }
.carte-bulle { position: relative; margin-bottom: ${u(14)}; padding: ${u(7)} ${u(14)}; border-radius: 999px; background: linear-gradient(#ffedb4, #e5b04a); color: #201604; font-size: ${u(15)}; font-weight: 700; white-space: nowrap; box-shadow: 0 6px 18px #000b; }
.carte-bulle::after { content: ''; position: absolute; left: 50%; top: 100%; transform: translateX(-50%); border: 7px solid transparent; border-bottom: 0; border-top: 8px solid #e5b04a; }
.carte-medaillon { display: block; width: ${u(66)}; height: ${u(66)}; border-radius: 50%; overflow: hidden; background: #141826; box-shadow: 0 0 0 3px var(--teinte), 0 6px 18px #000a; }
.carte-medaillon img { display: block; width: 100%; height: 100%; object-fit: cover; }
.carte-pin.cible .carte-medaillon { width: ${u(92)}; height: ${u(92)}; box-shadow: 0 0 0 4px #ffe7a8, 0 0 28px 8px #ffcf6a99; }
.carte-pin.verrou .carte-medaillon img, .carte-fiche.verrou header img { filter: grayscale(1) brightness(.6); }
.carte-etiquette { display: flex; flex-direction: column; align-items: center; gap: 1px; margin-top: ${u(7)}; padding: ${u(4)} ${u(11)} ${u(5)}; background: var(--fond); border: 1px solid color-mix(in srgb, var(--teinte) 60%, transparent); border-radius: ${u(8)}; white-space: nowrap; }
.carte-etiquette b { max-width: ${u(132)}; font-size: ${u(15)}; line-height: 1.15; color: #fff3d4; white-space: normal; text-align: center; }
.carte-mot { display: inline-flex; align-items: center; gap: ${u(5)}; font-size: ${u(12)}; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--teinte, #f2c75c); }
.carte-icone { display: inline-flex; width: ${u(12)}; height: ${u(12)}; }
.carte-icone svg { width: 100%; height: 100%; }
.carte-pointe { border: 7px solid transparent; border-bottom: 0; border-top: 8px solid var(--teinte); margin-top: 1px; }
.carte.choisi .carte-ancre:not(.choisie) .carte-pin { opacity: .3; }
.carte.en-scene { visibility: hidden; }

.carte-quartiers { position: absolute; left: ${u(24)}; right: ${u(24)}; bottom: ${u(14)}; display: grid; grid-template-columns: repeat(6, 1fr); gap: ${u(10)}; }
.carte-quartier { position: relative; height: max(44px, ${u(80)}); padding: 0; overflow: hidden; background: #0b0e18; border: 2px solid rgba(201,163,92,.35); border-radius: ${u(10)}; }
.carte-quartier.ici { border-color: #ffe7a8; box-shadow: 0 0 16px #ffcf6a66; }
.carte-quartier-fond { position: absolute; inset: 0; background-color: #2a3352; background-size: 230% auto; }
.carte-quartier:hover:not(.clos):not(.ici) { border-color: #ffe7a8; }
.carte-quartier.ici .carte-quartier-fond { filter: brightness(1.35); }
.carte-quartier.objectif { border-color: #f2c75c; }
.carte-quartier.clos { cursor: default; }
.carte-quartier.clos .carte-quartier-fond { filter: grayscale(1) brightness(.6); }
.carte-quartier-nom { position: absolute; left: 0; right: 0; bottom: 0; padding: ${u(4)} 2px ${u(5)}; background: rgba(8,10,18,.82); font-size: ${u(14)}; font-weight: 700; white-space: nowrap; }
.carte-quartier.clos .carte-quartier-nom { color: #8d867a; }
.carte-quartier-note { position: absolute; left: ${u(6)}; top: ${u(6)}; padding: 1px ${u(8)}; border-radius: 999px; background: rgba(8,10,18,.85); font-size: ${u(11)}; font-weight: 700; color: #c3b8a2; }
.carte-quartier.objectif:not(.ici) .carte-quartier-note { background: #f2c75c; color: #201604; }
.carte-quartier.ici .carte-quartier-note { background: #fff3d4; color: #201604; }
.carte-quartier-lueur { position: absolute; right: ${u(5)}; top: ${u(5)}; padding: 0 ${u(5)}; border-radius: 999px; background: #6fe3d2; color: #06231f; font-size: ${u(11)}; line-height: 1.5; }

/* l'objectif à plusieurs : un bouton par personne, avec son quartier */
.carte-choix { display: grid; grid-template-columns: 1fr 1fr; gap: ${u(8)}; margin: ${u(10)} 0 0; padding: 0; list-style: none; }
.carte-choix .carte-outil { width: 100%; justify-content: flex-start; gap: ${u(8)}; padding: ${u(4)} ${u(8)}; text-align: left; }
.carte-choix img { flex: none; width: ${u(36)}; height: ${u(36)}; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 2px #f2c75c; }
.carte-choix span { display: flex; flex-direction: column; min-width: 0; }
.carte-choix small { font-size: ${u(11)}; font-weight: 400; color: #c3b8a2; }
.carte-vide { position: absolute; left: 50%; bottom: ${u(118)}; transform: translateX(-50%); margin: 0; padding: ${u(7)} ${u(16)}; border-radius: 999px; background: var(--fond); border: 1px solid var(--bord); font-size: ${u(14)}; white-space: nowrap; }
.carte-revanches { margin: ${u(12)} 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: ${u(8)}; }
.carte-revanches li { display: flex; align-items: center; gap: ${u(10)}; }
.carte-revanches img { width: ${u(44)}; height: ${u(44)}; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 2px #8fd19a; }
.carte-revanches b { flex: 1; font-size: ${u(16)}; }

.carte-fiche { --card-w: ${u(62)}; position: absolute; right: ${u(24)}; top: ${u(78)}; width: ${u(436)}; max-height: calc(100% - ${u(188)}); overflow: auto; padding: ${u(16)} ${u(20)}; }
.carte-fiche header { display: flex; gap: ${u(14)}; align-items: center; }
.carte-fiche header img { width: ${u(80)}; height: ${u(80)}; border-radius: ${u(10)}; border: 2px solid var(--teinte, #f2c75c); object-fit: cover; }
.carte-fiche header div { display: flex; flex-direction: column; align-items: flex-start; }
.carte-fiche h2 { margin: 0; font-size: ${u(30)}; line-height: 1.15; color: #fff3d4; }
.carte-fiche-titre { font-size: ${u(14)}; color: #c3b8a2; }
.carte-replique { margin: ${u(10)} 0 0; font-size: ${u(15)}; font-style: italic; line-height: 1.4; }
.carte-fiche h3 { margin: ${u(10)} 0 ${u(3)}; font-size: ${u(12)}; letter-spacing: .14em; text-transform: uppercase; color: #f2c75c; }
.carte-gain { display: flex; align-items: center; gap: ${u(9)}; }
.carte-gain .card { --card-h: calc(var(--card-w) * 1.4); --radius: calc(var(--card-w) * 0.07); cursor: default; flex: none; }
.carte-gain p { display: flex; flex-direction: column; margin: 0 0 0 ${u(4)}; font-size: ${u(14)}; }
.carte-gain small { font-size: ${u(13)}; color: #c3b8a2; }
.carte-rien, .carte-pv, .carte-pasencore p { margin: 0; font-size: ${u(15)}; }
.carte-pv b { font-size: ${u(18)}; }
.carte-lecon { margin: ${u(10)} 0 0; padding: ${u(8)} ${u(10)}; border: 1px solid rgba(94,208,196,.55); border-radius: ${u(8)}; background: rgba(94,208,196,.12); font-size: ${u(13)}; }
.carte-perdre { margin: ${u(10)} 0 0; padding-top: ${u(9)}; border-top: 1px solid rgba(201,163,92,.3); font-size: ${u(13)}; color: #c3b8a2; }
.carte-fiche-actions { margin-top: ${u(10)}; }
.carte-fiche-pied { display: flex; gap: ${u(10)}; margin-top: ${u(10)}; }
.carte-fiche-pied .carte-outil { flex: 1; }

.carte-aide { position: absolute; inset: 0; background: rgba(3,4,10,.7); }
.carte-aide ol { margin: 0; padding: 0; list-style: none; }
.carte-repere { position: absolute; display: flex; gap: ${u(10)}; box-sizing: border-box; padding: ${u(12)} ${u(14)}; background: #fff5dc; color: #201604; border-radius: ${u(10)}; box-shadow: 0 10px 30px #000b; font-size: ${u(15)}; line-height: 1.45; }
.carte-repere b { flex: none; display: flex; align-items: center; justify-content: center; width: ${u(26)}; height: ${u(26)}; border-radius: 50%; background: #201604; color: #fff5dc; font-size: ${u(13)}; }
.carte-repere p { margin: 0; }
.carte-repere.r1 { left: ${u(410)}; top: ${u(34)}; width: ${u(270)}; }
.carte-repere.r2 { left: ${u(420)}; top: ${u(190)}; width: ${u(300)}; }
.carte-repere.r3 { right: ${u(24)}; top: ${u(250)}; width: ${u(246)}; }
.carte-repere.r4 { left: calc(50% - ${u(165)}); bottom: ${u(104)}; width: ${u(330)}; }
.carte-aide .carte-gros { position: absolute; right: ${u(50)}; bottom: ${u(150)}; width: ${u(190)}; }

.lqv-fondus .carte-pin.cible .carte-medaillon { animation: carte-halo 2.2s ease-in-out infinite; }
.lqv-fondus .carte-bulle { animation: carte-saute 1.4s ease-in-out infinite; }
.lqv-fondus .carte-fiche { animation: carte-entre .22s ease-out; }
.lqv-fondus .carte-aide { animation: carte-voile .25s ease-out; }
@keyframes carte-halo { 50% { box-shadow: 0 0 0 5px #ffe7a8, 0 0 42px 14px #ffcf6acc; } }
@keyframes carte-saute { 50% { transform: translateY(-7px); } }
@keyframes carte-entre { from { opacity: 0; transform: translateX(14px); } }
@keyframes carte-voile { from { opacity: 0; } }

/* fenêtre étroite ou basse : les étiquettes passent à la ligne */
@media (max-width: 1100px), (max-height: 500px) {
  .carte-etiquette { max-width: 98px; white-space: normal; text-align: center; line-height: 1.2; }
  .carte-etiquette b { font-size: 13px; }
  .carte-mot { font-size: 9px; letter-spacing: .02em; gap: 3px; }
}
@media (max-height: 500px) {
  .carte { --u: 1px; }
  .carte-objectif { left: 10px; top: 8px; width: 216px; padding: 7px 11px 8px; }
  .carte-objectif h1 { font-size: 18px; }
  .carte-sur { font-size: 10px; }
  .carte-detail, .carte-chemin { display: none; }
  .carte-chapitre { margin: 3px 0 0; padding: 0; border: 0; font-size: 11px; }
  .carte-objectif .carte-gros, .carte-objectif .carte-gros.long { margin-top: 6px; min-height: 44px; font-size: 15px; }
  .carte-outils { right: 10px; top: 8px; }
  .carte-outil[data-key="carte-journal"] { display: none; }
  .carte-bulle { margin-bottom: 9px; padding: 4px 10px; font-size: 12px; }
  .carte-medaillon { width: 40px; height: 40px; }
  .carte-pin.cible .carte-medaillon { width: 52px; height: 52px; }
  .carte-pin { min-width: 56px; }
  .carte-etiquette { margin-top: 4px; padding: 2px 7px 3px; }
  .carte-etiquette b { font-size: 12px; }
  .carte-quartiers { left: 8px; right: 8px; bottom: 6px; gap: 6px; }
  .carte-quartier { height: 44px; }
  .carte-quartier-fond, .carte-quartier-note { display: none; }
  .carte-quartier.objectif .carte-quartier-nom::before { content: '★'; margin-right: 3px; color: #f2c75c; }
  .carte-quartier.clos .carte-quartier-nom { opacity: .6; }
  .carte-objectif.a-choisir { width: 232px; }
  .carte-objectif.a-choisir .carte-chapitre { display: none; }
  .carte-choix { gap: 4px; margin-top: 5px; }
  .carte-choix .carte-outil { min-height: 44px; gap: 5px; padding: 2px 5px; font-size: 11px; }
  .carte-choix img { width: 26px; height: 26px; }
  .carte-choix small { font-size: 9px; }
  .carte-vide { bottom: 56px; font-size: 12px; }
  .carte-revanches { gap: 4px; margin-top: 6px; }
  .carte-revanches img { width: 32px; height: 32px; }
  .carte-revanches .carte-outil { font-size: 12px; }
  .carte-quartier-nom { top: 0; display: flex; align-items: center; justify-content: center; background: none; font-size: 12px; }
  .carte-fiche { --card-w: 30px; right: 8px; top: 8px; bottom: 8px; width: min(400px, 52vw); max-height: none; padding: 8px 13px 0; }
  .carte-fiche header img { width: 44px; height: 44px; }
  .carte-fiche h2 { font-size: 20px; }
  .carte-replique { margin-top: 4px; font-size: 11px; line-height: 1.3; }
  .carte-fiche h3 { margin: 4px 0 2px; font-size: 9px; }
  .carte-gain p { font-size: 12px; }
  .carte-pv, .carte-pasencore p { font-size: 12px; }
  .carte-pv b { font-size: 14px; }
  .carte-perdre { margin-top: 4px; padding-top: 3px; font-size: 11px; }
  .carte-lecon { margin-top: 4px; padding: 3px 6px; font-size: 11px; }
  /* les boutons restent sous les yeux : sur une ligne, au bas de la fiche, même quand le texte défile */
  .carte-fiche-actions { position: sticky; bottom: 0; display: flex; gap: 6px; margin-top: 6px; padding: 6px 0 8px; background: #0a0d18; }
  .carte-fiche-actions .carte-gros { flex: 3; min-height: 44px; font-size: 16px; }
  .carte-fiche-actions .carte-fiche-pied { flex: 4; gap: 6px; margin: 0; }
  .carte-fiche-actions .carte-outil { padding: 0 6px; font-size: 12px; }
  .carte-repere { font-size: 12px; padding: 7px 9px; }
  .carte-repere.r1 { left: 236px; top: 8px; width: 210px; }
  .carte-repere.r2 { left: 40px; top: 130px; width: 220px; }
  .carte-repere.r3 { right: 10px; top: 80px; width: 210px; }
  .carte-repere.r4 { left: calc(50% - 130px); bottom: 58px; width: 260px; }
  .carte-aide .carte-gros { right: 20px; bottom: 60px; width: 160px; min-height: 44px; font-size: 16px; }
}
`;
  document.head.append(s);
}

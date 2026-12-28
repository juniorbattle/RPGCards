// M19 — la carte avec les réglages d'un joueur : nouvelle aventure, scènes regardées en entier, son allumé, tour assisté,
// temps forts tenus, conseils, et chaque duel joué carte par carte à la vraie cadence (aucune issue imposée). Relève la
// durée des scènes et des duels, les changements d'écran sans voile noir, les blocages, les sons lancés et la console.
// Le son n'est pas écouté : on vérifie seulement qu'il part. Après chaque duel : mémoire, nœuds de la page, images par seconde.
// Le pilote n'est pas fort : après LQV_DEFAITES défaites contre la même personne, la victoire est imposée (et notée).
// Dès qu'une carte gardée se voit, il la dispute (LQV_CARTES fois, une par défaut) : fiche, explication, duel.
// Usage : npm run build && [LQV_DUELS=4] [LQV_CARTES=1] [LQV_VP=1280x720] [LQV_REDUIT_SYSTEME=1] node tools/m19-carte-joueur.mjs [dossier]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, startPreview, watchConsole, webglRenderer } from './browser.mjs';
import { aDefausser, decisionIa } from './pilote-qa.mjs';

const VP = (process.env.LQV_VP ?? '1280x720').split('x').map(Number);
const DUELS = Number(process.env.LQV_DUELS) || 4;
const DEFAITES = Number(process.env.LQV_DEFAITES) || 2;
const defaites = {};
const CARTES = Number(process.env.LQV_CARTES ?? 1);
let cartes = 0;
const mesures = [];
const DIR = process.argv[2] ?? `screenshots/qa/m19/carte-joueur-${VP[0]}`;
mkdirSync(DIR, { recursive: true });
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4303, process.env.LQV_DIST || 'dist');
const browser = await launch();
const issues = [];
const notes = [];
const duels = [];
const scenes = [];
const journal = [];
let n = 0;
const dire = (x) => { notes.push(x); console.log(x); };
let duelAttendu = false;

let p;
try {
  const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, reducedMotion: process.env.LQV_REDUIT_SYSTEME === '1' ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(() => {
    window.__sons = 0;
    for (const C of [window.AudioBufferSourceNode, window.OscillatorNode, window.ConstantSourceNode]) {
      if (!C) continue;
      const d = C.prototype.start;
      C.prototype.start = function (...a) { window.__sons++; return d.apply(this, a); };
    }
  });
  p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  watchConsole(p, issues);
  p.on('crash', () => dire('PLANTAGE de la page'));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  const mesurer = async (ou) => {
    await cdp.send('HeapProfiler.collectGarbage');
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const ips = await p.evaluate(() => new Promise((res) => { let k = 0; const t = performance.now(); const f = () => { k++; if (performance.now() - t < 2000) requestAnimationFrame(f); else res(Math.round(k / 2)); }; requestAnimationFrame(f); }));
    const x = { ou, memoireMo: Math.round(m.JSHeapUsedSize / 1048576), noeuds: m.Nodes, ecouteurs: m.JSEventListeners, ips };
    mesures.push(x);
    dire(`mesure ${JSON.stringify(x)}`);
  };
  const shot = async (nom) => writeFileSync(`${DIR}/${String(++n).padStart(2, '0')}-${nom.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 50)}.png`, await p.screenshot());
  const av = (fn, arg) => p.evaluate(fn, arg);
  const essayer = async (sel) => p.click(sel, { timeout: 2500 }).then(() => true, () => false);

  await p.goto(`${server.base}/?aventure=1&qa=1&carte=1&tour=assiste&tenir=1&conseils=1&cine=1&vue=1&son=1&repere=1&choix=1&lecons=1&finale=1&grand=1&qualite=auto&profileSeed=31`, { timeout: 90000 });
  dire(`rendu : ${await webglRenderer(p).catch(() => '?')}`);
  // à chaque image : un changement d'écran doit se faire sous le voile noir ou dans un fondu
  const guetter = () => av(() => {
    window.__coupes = [];
    const a = window.__lqvAventure;
    let avant = a.ecran;
    let voileAvant = false;
    const tour = () => {
      const voile = a.rideau.noir || a.rideau.enCours || !!document.querySelector('.ville-fade, .av-cine');
      if (a.ecran !== avant) {
        if (!voile && !voileAvant) window.__coupes.push(`${avant}>${a.ecran}`);
        avant = a.ecran;
      }
      voileAvant = voile;
      requestAnimationFrame(tour);
    };
    tour();
  });
  await guetter();
  await shot('titre');
  if (await p.$('.lqv-infobulle.visible')) issues.push('une infobulle ouverte seule sur l’écran titre');
  await p.click('[data-key="av-new"]');
  await p.fill('[data-key="av-name"]', 'Lou');
  await p.click('[data-key="av-suite"]');
  await p.click('[data-key="av-start"]');

  let duel = null;
  let scene = null;
  let dernier = '';
  let depuis = Date.now();
  const captures = new Set();
  const unefois = async (cle, delai = 600) => { if (captures.has(cle)) return; captures.add(cle); await p.waitForTimeout(delai); await shot(cle); };
  const t0 = Date.now();
  const LIMITE = 40 * 60000;

  while (Date.now() - t0 < LIMITE) {
    const vu = await av((chercher) => {
      const a = window.__lqvAventure;
      const q = (s) => document.querySelector(s);
      const vis = (s) => { const x = q(s); return !!x && !x.hidden && x.getClientRects().length > 0; };
      // les fenêtres de leçon passent au-dessus de tout, noir compris : le joueur y répond, le pilote aussi
      if (q('.lecon-profil')) return q('[data-key="carte-aide-voile"]') ? 'question-sur-aide' : 'question-lecons';
      if (vis('[data-key="lecon-plus-tard"]')) return 'lecon-offre';
      if (q('.ville-fade.in') || a.rideau.enCours) return 'attente';
      if (vis('#activations .act.tenu')) return 'temps-fort';
      if (vis('[data-key="tip-ok"]')) return `conseil:${q('.tip')?.dataset.tip ?? ''}`;
      // M20 : la carte gagnée se montre en grand ; le bilan attend qu'elle soit rangée
      if (q('.av-revelation')) return 'revelation';
      if (q('[data-screen="av-resultat"].en-attente')) return 'attente';
      if (vis('[data-screen="av-resultat"]')) return 'resultat';
      if (vis('[data-screen="av-choix"]')) return 'variante';
      if (a.ecran === 'duel') {
        const c = window.__lqv?.controller;
        if (!c) return 'attente';
        const v = c.view;
        const moi = v.awaitingMe || (v.phase === 'REPEL' && !!v.repel?.mine);
        return `duel:${v.turn}:${v.phase}:${moi ? 1 : 0}:${c.sequencing ? 1 : 0}:${v.me.hp}:${v.opp.hp}`;
      }
      if (vis('[data-key="av-duel-go"]')) return 'fenetre-de-duel';
      if (a.cine) return `cine:${a.cine.id ?? a.cine.cle ?? document.querySelector('.av-cine')?.dataset.cine ?? ''}`;
      if (q('.av-modal')) return `modal:${q('.av-modal h2')?.textContent ?? ''}`;
      if (q('.ville-dialog')) return `dialogue:${q('.ville-dialog b')?.textContent ?? ''}:${q('.ville-dialog p')?.textContent?.slice(0, 40) ?? ''}`;
      if (a.ecran === 'carte' && vis('[data-screen="carte"]') && !a.rideau.noir) {
        if (vis('[data-key="carte-aide-voile"]')) return 'aide';
        const c = a.carte.donnees;
        const fiche = q('[data-key="carte-fiche"]');
        const pin = c.marques.find((m) => m.cible);
        const lueur = chercher && !fiche ? c.marques.find((m) => m.genre === 'lueur') : null;
        if (lueur) return lueur.groupe ? `lueur:${lueur.groupe[0].id}:${lueur.id}` : `lueur:${lueur.id}:`;
        if (fiche) return `fiche:${fiche.dataset.pour}`;
        if (q('[data-key^="carte-choix-"]')) return `choix:${c.objectif.cle}`;
        if (pin) return `pin:${pin.id}:${c.objectif.titre}`;
        if (vis('[data-key="carte-aller"]')) return `aller:${c.objectif.cle}`;
        if (vis('[data-key="carte-suite"]')) return `suite:${c.objectif.cle}`;
        return `sans-issue:${c.objectif.cle}:${c.zone}`;
      }
      return `attente:${a.ecran}`;
    }, cartes < CARTES);

    if (vu !== dernier) { dernier = vu; depuis = Date.now(); journal.push(`${Math.round((Date.now() - t0) / 1000)}s ${vu}`); } else if (Date.now() - depuis > 90000) {
      await shot(`bloque-${vu}`);
      dire(`BLOQUÉ 90 s sur ${vu}`);
      break;
    }
    if (scene && !vu.startsWith('cine:')) { scene.duree = (Date.now() - scene.debut) / 1000; scenes.push(scene); scene = null; }

    if (vu === 'temps-fort') { await unefois('temps-fort', 250); await essayer('#activations .act.tenu'); }
    else if (vu.startsWith('conseil:')) { await unefois(`conseil-${vu.slice(8)}`, 300); await essayer('[data-key="tip-ok"]'); }
    else if (vu.startsWith('cine:')) {
      scene ??= { nom: vu.slice(5), debut: Date.now() };
      await unefois(`scene-${scenes.length + 1}`, 1800);
      await p.waitForTimeout(400);
    } else if (vu.startsWith('duel:')) {
      duelAttendu = false;
      if (!duel) {
        duel = { rival: await av(() => window.__lqv.controller.view.opp.name ?? ''), debut: Date.now(), gestes: 0, tours: 0, sonsAvant: await av(() => window.__sons) };
        await unefois(`duel-${duels.length + 1}-debut`, 1500);
        depuis = Date.now();
      }
      const [, tour, phase, moi, seq, pvMoi, pvRival] = vu.split(':');
      duel.tours = Number(tour);
      duel.pv = `${pvMoi} / ${pvRival}`;
      if ((defaites[duel.rival] ?? 0) >= DEFAITES && moi === '1' && seq !== '1') {
        duel.imposee = true;
        defaites[duel.rival] = 0;
        await av(() => window.__lqvAventure.qaTerminer('victoire'));
        await p.waitForSelector('[data-screen="av-resultat"], [data-screen="av-choix"]');
        continue;
      }
      if (moi !== '1' || (seq === '1' && phase !== 'REPEL') || phase === 'ENDED') { await p.waitForTimeout(150); continue; }
      await unefois(`duel-${duels.length + 1}-${phase}`, 500);
      const e = await av(() => {
        const c = window.__lqv.controller;
        const v = c.view;
        const vis = (s) => [...document.querySelectorAll(s)].some((x) => x.getClientRects().length && !x.disabled);
        const tech = document.querySelector('.ask-tech[data-key^="ask-tech-"]');
        return {
          v: JSON.parse(JSON.stringify(v)), events: window.__lqv.events(),
          defausse: !!document.querySelector('[data-key="decision-defausse"]'), trim: c.ui.trim, start: vis('[data-key="act-start"]'),
          tech: tech?.dataset.key.slice(9) ?? null, reserve: document.querySelector('[data-key^="reveal-oui-"]')?.dataset.key ?? null,
          menu: c.ui.menuSlot, plansFaits: c.ui.plans, technique: !!c.ui.technique, cible: c.ui.targetingFor !== null || v.phase === 'REPEL' ? document.querySelector('.side.opp .zone.targetable')?.dataset.key ?? null : null,
          draft: c.ui.draft, selected: c.ui.selected,
          valider: ['act-tactics', 'act-prepare', 'act-dissip-pass', 'act-lecture-pass', 'act-start', 'act-next', 'act-repel-skip'].filter((k) => vis(`[data-key="${k}"]`)),
        };
      });
      let sel = null;
      if (phase === 'REPEL') sel = e.cible ?? 'act-repel-skip';
      else if (e.defausse) sel = e.start ? 'act-start' : `hand-${aDefausser(e.v).find((id) => !e.trim.includes(id))}`;
      else if (e.tech) sel = `tech-${e.tech === 'Sondage' ? 'oui' : 'non'}-${e.tech}`;
      else if (e.reserve) sel = e.reserve;
      else if (e.menu !== null) sel = `menu-${e.menu}-${(await decisionIa(e.v, e.events)).plans[e.menu]?.mode ?? 'keep'}`;
      else if (e.cible) sel = e.cible;
      else if (phase === 'TACTICS') {
        const ia = await decisionIa(e.v, e.events);
        const i = e.v.me.slots.findIndex((s, k) => s && ia.plans[s.slot] && ia.plans[s.slot].mode !== 'keep' && !e.plansFaits[s.slot]);
        sel = i >= 0 ? `zone-me-${e.v.me.slots[i].slot}` : 'act-tactics';
      }
      else if (phase === 'REVISION') sel = 'act-revision-keep';
      else if (phase === 'LECTURE_CHANGE') sel = 'stance-guard';
      else if (phase === 'COMMIT') {
        const ia = await decisionIa(e.v, e.events);
        if (!e.draft.primaryId) sel = e.selected === ia.primaryId ? `place-${ia.stance}` : `hand-${ia.primaryId}`;
        else if (ia.secondaryId && !e.draft.secondaryId && e.v.me.slots.some((s) => s === null)) sel = e.selected === ia.secondaryId ? 'place-secondary' : `hand-${ia.secondaryId}`;
        else sel = 'act-commit';
      } else sel = e.valider[0] ?? null;
      if (sel) {
        // le temps qu'un joueur met à lire avant de toucher
        await p.waitForTimeout(350);
        if (await essayer(`[data-key="${sel}"]`)) duel.gestes++;
        else await p.waitForTimeout(300);
      } else await p.waitForTimeout(150);
      continue;
    } else if (vu === 'resultat') {
      const gagne = await av(() => window.__lqvAventure.save.historique.at(-1));
      duel ??= { rival: '?', debut: Date.now() };
      duels.push({ ...duel, duree: (Date.now() - duel.debut) / 1000, issue: gagne?.issue ?? gagne?.resultat ?? JSON.stringify(gagne).slice(0, 80), sons: (await av(() => window.__sons)) - (duel.sonsAvant ?? 0) });
      duel = null;
      dire(`duel ${duels.length} : ${JSON.stringify(duels.at(-1))}`);
      if (gagne?.rencontre?.startsWith('gardien:')) dire(`carte gardée : ${gagne.issue}, gagnées ${await av(() => window.__lqvAventure.etat.collecte?.trouves.join(',') ?? '')}`);
      await mesurer(`après le duel ${duels.length}`);
      const d = duels.at(-1);
      if (d.issue === 'defaite') defaites[d.rival] = (defaites[d.rival] ?? 0) + 1;
      await unefois(`duel-${duels.length}-resultat`, 900);
      if (duels.length >= DUELS) { await essayer('[data-key="av-retour"], [data-key="av-continuer"]'); break; }
      await essayer('[data-key="av-rejouer"]') || await essayer('[data-key="av-retour"], [data-key="av-continuer"]');
      await p.waitForTimeout(400);
    } else if (vu === 'variante') { await unefois('choix-variante'); await essayer('[data-screen="av-choix"] .av-choix-carte button'); }
    else if (vu === 'revelation') { await unefois(`carte-gagnee-${duels.length + 1}`, 3400); await essayer('[data-key="av-rev-suite"]'); await p.waitForTimeout(700); }
    else if (vu === 'fenetre-de-duel') { await unefois(`preparation-${duels.length + 1}`); await essayer('[data-key="av-duel-go"]'); }
    else if (vu === 'lecon-offre') { await unefois('lecon-offre'); await essayer('[data-key="lecon-plus-tard"]'); }
    else if (vu.startsWith('question-')) {
      await unefois(vu);
      if (vu === 'question-sur-aide') dire('DÉFAUT : la question des leçons s’ouvre sur l’aide de la carte');
      await essayer('.lecon-profil:last-child');
      duelAttendu = true;
    }
    else if (vu.startsWith('modal:')) { await unefois(`modal-${vu.slice(6)}`); await essayer('.av-modal .primary'); }
    else if (vu.startsWith('dialogue:')) {
      await unefois(`dialogue-${duels.length + 1}-${vu.split(':')[1]}`, 900);
      await p.waitForTimeout(900);
      await essayer('.ville-dialog .primary') || await essayer('.ville-dialog button');
    } else if (duelAttendu && (vu === 'aide' || vu.startsWith('pin:'))) {
      dire('DÉFAUT : « Je connais » ramène à la carte au lieu de lancer le duel du prologue');
      duelAttendu = false;
    } else if (vu === 'aide') { await unefois('aide'); await essayer('[data-key="carte-compris"]'); }
    else if (vu.startsWith('fiche:')) {
      await unefois(`fiche-${vu.slice(6)}`, 700);
      if (await p.$('[data-key="carte-lecon"]')) dire('carte gardée : expliquée à la première');
      await essayer('[data-key="carte-go"]');
    } else if (vu.startsWith('lueur:')) {
      const [, , id, groupe] = vu.split(':');
      const clef = `collecte:${id}`;
      await unefois(`lueur-${id}`, 900);
      const ok = groupe ? (await essayer(`[data-key="carte-${groupe}"]`)) && (await essayer(`[data-key="carte-prendre-${clef}"]`)) : await essayer(`[data-key="carte-${clef}"]`);
      if (ok) { cartes++; dire(`carte gardée disputée : ${id}`); }
    }
    else if (vu.startsWith('choix:')) { await unefois('choix-voie'); await essayer('[data-key^="carte-choix-"]'); }
    else if (vu.startsWith('pin:')) { await unefois(`carte-${vu.split(':')[1]}`, 1200); await essayer(`[data-key="carte-${vu.split(':')[1]}"]`); }
    else if (vu.startsWith('aller:')) await essayer('[data-key="carte-aller"]');
    else if (vu.startsWith('suite:')) await essayer('[data-key="carte-suite"]');
    else if (vu.startsWith('sans-issue')) { await shot(vu); dire(`IMPASSE ${vu}`); break; }
    await p.waitForTimeout(120);
  }

  const coupes = await av(() => window.__coupes ?? []);
  dire(`scènes : ${scenes.map((s) => `${s.nom || '?'} ${s.duree.toFixed(1)} s`).join(', ') || 'aucune'}`);
  dire(`changements d'écran sans voile : ${coupes.length ? coupes.join(', ') : 'aucun'}`);
  dire(`sons lancés en tout : ${await av(() => window.__sons)}`);
  await p.reload();
  await p.click('[data-key="av-continue"]');
  await p.waitForSelector('[data-screen="carte"]', { timeout: 60000 });
  await p.waitForTimeout(2500);
  await shot('reprise');
  dire('reprise : la carte');
} catch (e) {
  dire(`ARRÊT : ${e.message.split('\n')[0]}`);
  if (p) writeFileSync(`${DIR}/arret.png`, await p.screenshot().catch(() => Buffer.alloc(0)));
} finally {
  await browser.close();
  server.stop();
  writeFileSync(`${DIR}/rapport.json`, JSON.stringify({ notes, duels, mesures, scenes, issues, journal }, null, 1));
  console.log(issues.length ? `console :\n${[...new Set(issues)].slice(0, 12).join('\n')}` : '0 message de console');
  console.log(`${duels.length}/${DUELS} duels joués jusqu'au résultat`);
  const rate = duels.length < DUELS || issues.length || notes.some((x) => /^(DÉFAUT|BLOQUÉ|IMPASSE|ARRÊT|PLANTAGE)|sans voile : (?!aucun)/.test(x));
  if (rate) process.exitCode = 1;
}

// M20 — le coup final, l'arrivée du résultat et la carte gagnée, filmés image par image (captures du navigateur à la volée).
// Un vrai duel de l'aventure joué à la vraie cadence ; seuls les PV de départ sont baissés pour finir vite (QA). Le pilote joue
// jusqu'au K.-O. ; le film commence au dernier Clash et finit au bouton du résultat.
// Usage : npm run build && [LQV_ISSUE=victoire|defaite] [LQV_VP=1280x720] [LQV_DEPART=I] [LQV_FAMILLE=Cendre]
//         [LQV_FILM=0 : sans film, la fluidité seule (écarts entre deux images, tâches longues)] [LQV_CIBLE=collecte:quai-chapelle] [LQV_PARAMS='&finale=1'] [LQV_PAS=120] node tools/m20-finale.mjs [dossier]
//         [LQV_PASSER=300 : « Passer » pressé 300 ms après le coup]
//         [LQV_PROFIL=dossier : profil gardé d'un lancement à l'autre, programmes graphiques en cache comme chez un joueur]
import { mkdirSync, rmSync, readdirSync, writeFileSync } from 'node:fs';
import { launch, launchPersistent, startPreview, watchConsole } from './browser.mjs';
import { aDefausser, decisionIa } from './pilote-qa.mjs';

const VP = (process.env.LQV_VP ?? '1280x720').split('x').map(Number);
const ISSUE = process.env.LQV_ISSUE ?? 'victoire';
const DEPART = process.env.LQV_DEPART ?? 'I';
const FAMILLE = process.env.LQV_FAMILLE ?? 'Cendre';
const CIBLE = process.env.LQV_CIBLE ?? 'collecte:quai-chapelle';
const STANDARD = CIBLE === 'standard';
const RESULTAT = STANDARD ? '[data-screen="result"]' : '[data-screen="av-resultat"], [data-screen="av-choix"]';
const PARAMS = process.env.LQV_PARAMS ?? '&finale=1';
const PAS = Number(process.env.LQV_PAS) || 120;
const FILM = process.env.LQV_FILM !== '0';
const PASSER = process.env.LQV_PASSER ? Number(process.env.LQV_PASSER) : null;
const DIR = process.argv[2] ?? `screenshots/qa/m20/finale-${ISSUE}`;
mkdirSync(DIR, { recursive: true });
for (const f of readdirSync(DIR)) if (/\.(jpg|json)$/.test(f)) rmSync(`${DIR}/${f}`);
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4307, process.env.LQV_DIST || 'dist');
const VUE = { viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, reducedMotion: process.env.LQV_REDUIT_SYSTEME === '1' ? 'reduce' : 'no-preference' };
const browser = process.env.LQV_PROFIL ? await launchPersistent(process.env.LQV_PROFIL, VUE) : await launch();
const issues = [];
let rate = 0;
const check = (ok, nom) => { if (!ok) rate++; console.log(`${ok ? 'OK' : 'ÉCHEC'} ${nom}`); };
try {
  const ctx = process.env.LQV_PROFIL ? browser : await browser.newContext(VUE);
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  watchConsole(p, issues);
  const av = (fn, arg) => p.evaluate(fn, arg);
  if (STANDARD) {
    // le Duel standard : un profil neuf, le premier duel du tableau
    await p.goto(`${server.base}/?qa=1&tour=assiste&qualite=auto&lecons=0${PARAMS}`, { timeout: 90000 });
    for (const k of ['home-new', 'new-create', 'enc-quai-1']) await p.click(`[data-key="${k}"]`);
    await p.waitForSelector('[data-screen="prep"]');
    await p.waitForTimeout(2600);
    await p.click('[data-key="prep-start"]');
    await p.waitForFunction(() => window.__lqvShell.flow.screen === 'duel' && !!window.__lqv?.controller);
  } else {
    await p.goto(`${server.base}/?aventure=1&qa=1&carte=1&tour=assiste&choix=1&qualite=auto&profileSeed=31&depart=${DEPART}&famille=${FAMILLE}${PARAMS}`, { timeout: 90000 });
    // un profil gardé retrouve son aventure : ce navigateur repart de zéro
    if (process.env.LQV_PROFIL) { await av(() => localStorage.clear()); await p.reload(); }
    await p.click('[data-key="av-depart"]');
    await p.waitForFunction(() => window.__lqvAventure.ecran === 'carte' && !window.__lqvAventure.rideau.noir && !window.__lqvAventure.rideau.enCours, null, { timeout: 90000 });
    await p.waitForTimeout(1500);
    if (await p.$('[data-key="carte-compris"]')) await p.click('[data-key="carte-compris"]');
    // un chef : son cadet et son bras droit déjà vaincus
    if (CIBLE.startsWith('chef-')) await av((f) => { window.__lqvAventure.save.etat.vaincues.push(`cadet-${f}`, `brasDroit-${f}`); }, CIBLE.slice(5));
    // une marque de la carte, ou n'importe quelle rencontre du récit (`chef-Cendre`)
    await av((id) => { const a = window.__lqvAventure; if (a.marqueDeCarte(id)) a.lancerDeCarte(id); else a.preparer(a.prevuDeCarte(id, 'recit')); }, CIBLE);
    for (let k = 0; k < 40 && await av(() => window.__lqvAventure.ecran !== 'duel'); k++) { if (await p.$('[data-key="dlg-passer"]')) await p.click('[data-key="dlg-passer"]', { timeout: 1000 }).catch(() => {}); await p.waitForTimeout(150); }
    await p.waitForFunction(() => window.__lqvAventure.ecran === 'duel' && !!window.__lqv?.controller && !window.__lqvAventure.rideau.noir);
  }
  await p.waitForTimeout(1200);

  // la fluidité : chaque écart entre deux images, avec le temps de la mise en scène où il tombe
  await av(() => {
    const m = (window.__m20 = { ecarts: [], longues: [], t0: 0 });
    new PerformanceObserver((l) => { for (const x of l.getEntries()) m.longues.push([Math.round(x.startTime), Math.round(x.duration)]); }).observe({ entryTypes: ['longtask'] });
    let avant = performance.now();
    const scene = () => (document.querySelector('.av-revelation') ? 'revelation' : document.querySelector('[data-screen="av-resultat"], [data-screen="av-choix"], [data-screen="result"]') ? 'resultat' : document.querySelector('.clash-stage.cf') ? 'coup final' : document.querySelector('.clash-stage') ? 'clash' : 'duel');
    const f = (t) => { m.ecarts.push([Math.round(t), Math.round(t - avant), scene()]); avant = t; requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });

  // LQV_PASSER=ms : « Passer » pressé tant de millisecondes après le coup final, comme un joueur pressé
  if (PASSER !== null) await av((ms) => {
    const t = setInterval(() => { if (document.body.classList.contains('en-finale')) { clearInterval(t); setTimeout(() => { const b = document.querySelector('[data-key="act-skip"]'); window.__passer = b ? { cle: b.dataset.key, atteint: (() => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })() } : 'aucun bouton'; b?.click(); }, ms); } }, 10);
  }, PASSER);

  // tout ce qui précède le dernier Clash se joue au rythme instantané ; le Clash qui finit le duel, à la vraie cadence
  await av(() => {
    const c = window.__lqv.controller;
    c.params.pace = 'instant';
    c.params.aiDelay = 0;
    const debut = c.startSequence.bind(c);
    c.startSequence = (...a) => { if (c.match.state.phase === 'ENDED') c.params.pace = 'normal'; debut(...a); };
  });

  // le film : chaque image rendue par le navigateur, datée ; on n'en garde qu'une toutes les PAS ms
  const cdp = await ctx.newCDPSession(p);
  const images = [];
  let filme = false;
  let derniere = 0;
  cdp.on('Page.screencastFrame', (f) => {
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    const t = f.metadata.timestamp * 1000;
    if (!filme || t - derniere < PAS) return;
    derniere = t;
    images.push({ t, data: f.data });
  });
  const debut = Date.now();
  let fini = false;
  while (!fini && Date.now() - debut < 240000) {
    const e = await av((issue) => {
      const ecran = window.__lqvAventure ? window.__lqvAventure.ecran : window.__lqvShell.flow.screen;
      if (ecran !== 'duel' || !window.__lqv) return { fini: true };
      const c = window.__lqv.controller;
      const j = c.match.state.players;
      if (c.view.phase !== 'ENDED') { const perdant = issue === 'victoire' ? 'p2' : 'p1'; if (j[perdant].hp > 1) { j[perdant].hp = 1; c.view[issue === 'victoire' ? 'opp' : 'me'].hp = 1; } const autre = perdant === 'p2' ? 'p1' : 'p2'; if (j[autre].hp < 40) j[autre].hp = 40; }
      const v = c.view;
      const vis = (s) => [...document.querySelectorAll(s)].some((x) => x.getClientRects().length && !x.disabled);
      return {
        termine: v.phase === 'ENDED', seq: c.sequencing, moi: v.awaitingMe || (v.phase === 'REPEL' && !!v.repel?.mine), phase: v.phase,
        v: JSON.parse(JSON.stringify(v)), events: window.__lqv.events(), tenu: vis('#activations .act.tenu'), tip: vis('[data-key="tip-ok"]'),
        defausse: !!document.querySelector('[data-key="decision-defausse"]'), trim: c.ui.trim, start: vis('[data-key="act-start"]'),
        tech: document.querySelector('.ask-tech[data-key^="ask-tech-"]')?.dataset.key.slice(9) ?? null, reserve: document.querySelector('[data-key^="reveal-oui-"]')?.dataset.key ?? null,
        menu: c.ui.menuSlot, plansFaits: c.ui.plans, cible: document.querySelector('.side.opp .zone.targetable')?.dataset.key ?? null, draft: c.ui.draft, selected: c.ui.selected,
        valider: ['act-tactics', 'act-prepare', 'act-dissip-pass', 'act-lecture-pass', 'act-start', 'act-next', 'act-repel-skip'].filter((k) => vis(`[data-key="${k}"]`)),
      };
    }, ISSUE);
    if (e.fini) { fini = true; break; }
    if (e.termine && !filme) { filme = true; if (FILM) await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 78, everyNthFrame: 1 }); }
    if (e.termine) { await p.waitForTimeout(80); continue; }
    if (e.tenu) { await p.click('#activations .act.tenu', { timeout: 1500 }).catch(() => {}); continue; }
    if (e.tip) { await p.click('[data-key="tip-ok"]', { timeout: 1500 }).catch(() => {}); continue; }
    if (!e.moi || (e.seq && e.phase !== 'REPEL')) { await p.waitForTimeout(100); continue; }
    let sel = null;
    if (e.phase === 'REPEL') sel = e.cible ?? 'act-repel-skip';
    else if (e.defausse) sel = e.start ? 'act-start' : `hand-${aDefausser(e.v).find((id) => !e.trim.includes(id))}`;
    else if (e.tech) sel = `tech-non-${e.tech}`;
    else if (e.reserve) sel = e.reserve;
    else if (e.menu !== null) sel = `menu-${e.menu}-${(await decisionIa(e.v, e.events)).plans[e.menu]?.mode ?? 'keep'}`;
    else if (e.cible) sel = e.cible;
    else if (e.phase === 'TACTICS') {
      const ia = await decisionIa(e.v, e.events);
      const i = e.v.me.slots.findIndex((s) => s && ia.plans[s.slot] && ia.plans[s.slot].mode !== 'keep' && !e.plansFaits[s.slot]);
      sel = i >= 0 ? `zone-me-${e.v.me.slots[i].slot}` : 'act-tactics';
    } else if (e.phase === 'REVISION') sel = 'act-revision-keep';
    else if (e.phase === 'LECTURE_CHANGE') sel = 'stance-guard';
    else if (e.phase === 'COMMIT') {
      const ia = await decisionIa(e.v, e.events);
      if (!e.draft.primaryId) sel = e.selected === ia.primaryId ? 'place-assault' : `hand-${ia.primaryId}`;
      else if (ia.secondaryId && !e.draft.secondaryId && e.v.me.slots.some((s) => s === null)) sel = e.selected === ia.secondaryId ? 'place-secondary' : `hand-${ia.secondaryId}`;
      else sel = 'act-commit';
    } else sel = e.valider[0] ?? null;
    if (sel) await p.click(`[data-key="${sel}"]`, { timeout: 1500 }).catch(() => {});
    await p.waitForTimeout(100);
  }
  // le résultat (et le choix de la variante, s'il y en a un)
  await p.waitForSelector(RESULTAT, { timeout: 30000 });
  const finDuel = await av(() => (window.__lqvAventure ? window.__lqvAventure.save.historique?.at(-1)?.issue ?? null : null));
  const choisie = !!(await p.$('[data-screen="av-choix"]'));
  if (choisie) {
    await p.waitForTimeout(3400);
    writeFileSync(`${DIR}/choix.png`, await p.screenshot());
    await p.click('[data-screen="av-choix"] .av-choix-carte button');
    await p.waitForSelector('[data-screen="av-resultat"]');
  }
  // la révélation : on la laisse jouer, on montre la carte tenue, puis on la range
  const revelee = !STANDARD && await p.waitForSelector('[data-key="av-rev-suite"]', { timeout: 5000 }).then(() => true, () => false);
  if (revelee) {
    await p.waitForTimeout(3600);
    writeFileSync(`${DIR}/tenue.png`, await p.screenshot());
    for (let k = 0; k < 4 && await p.$('[data-key="av-rev-suite"]'); k++) { await p.click('[data-key="av-rev-suite"]').catch(() => {}); await p.waitForTimeout(3200); }
  }
  await p.waitForTimeout(2500);
  if (FILM) await cdp.send('Page.stopScreencast');
  const m = await av(() => window.__m20);
  for (const s of ['clash', 'coup final', 'resultat', 'revelation']) {
    const e = m.ecarts.filter((x) => x[2] === s).map((x) => x[1]).sort((a, b) => a - b);
    if (e.length) console.log(`${s} : ${e.length} images, médiane ${e[e.length >> 1]} ms, 95 % ${e[Math.floor(e.length * 0.95)]} ms, pire ${e.at(-1)} ms`);
  }
  // les accrocs, datés depuis le début de leur temps (le dernier Clash seul)
  const dernier = m.ecarts.findLastIndex((x) => x[2] === 'clash');
  let premier = dernier;
  while (premier > 0 && m.ecarts[premier - 1][2] === 'clash') premier--;
  const temps = m.ecarts.slice(premier);
  const debutDe = {};
  for (const x of temps) debutDe[x[2]] ??= x[0];
  console.log(`accrocs de plus de 50 ms : ${temps.filter((x) => x[1] > 50).map((x) => `${x[2]} +${x[0] - debutDe[x[2]]} (${x[1]} ms)`).join(', ') || 'aucun'}`);
  console.log(`tâches longues : ${m.longues.filter((x) => x[1] >= 80).map((x) => { const i = m.ecarts.find((y) => y[0] >= x[0]); return `${x[1]} ms (${i?.[2] ?? '?'})`; }).slice(-12).join(', ') || 'aucune de plus de 80 ms'}`);
  writeFileSync(`${DIR}/resultat.png`, await p.screenshot());
  const t0 = images[0]?.t ?? 0;
  images.forEach((x, i) => writeFileSync(`${DIR}/${String(i).padStart(3, '0')}-${String(Math.round(x.t - t0)).padStart(5, '0')}.jpg`, Buffer.from(x.data, 'base64')));
  if (PASSER !== null) { const x = await av(() => window.__passer); check(x?.atteint === true, `« Passer » reste sous la main pendant le coup final (${JSON.stringify(x)})`); }
  check((finDuel ?? ISSUE) === ISSUE, `duel fini par un K.-O. joué (${ISSUE})`);
  check(await av(() => !document.querySelector('.clash-stage, .av-revelation, .coup-final') && !document.body.classList.contains('en-finale')), 'plus rien de la mise en scène au résultat');
  check(await av(() => { const b = document.querySelector('[data-screen="av-resultat"] [data-shell-primary], [data-screen="result"] [data-shell-primary]'); return !!b && document.elementFromPoint(b.getBoundingClientRect().x + 20, b.getBoundingClientRect().y + 10)?.closest('button') === b; }), 'le bouton du résultat est libre');
  if (PARAMS.includes('finale=1') && !choisie && !STANDARD) check(revelee === (ISSUE === 'victoire'), ISSUE === 'victoire' ? 'la carte gagnée est révélée' : 'aucune révélation après une défaite');
  check(!issues.length, `console propre (${issues.slice(0, 3).join(' | ')})`);
  console.log(`${images.length} images dans ${DIR}`);
} catch (e) {
  rate++;
  console.log(`ARRÊT : ${e.message.split('\n')[0]}`);
} finally {
  await browser.close();
  server.stop();
  if (rate) process.exitCode = 1;
}

// M19 — la carte pour toute la ville (`docs/m19/02` et `03`), parcours navigateur : le récit entier sur la carte, du prologue
// à l'après-titre, comme un joueur (objectif, médaillon, fiche, scène, duel à l'issue imposée, retour), puis les six
// quartiers, « Revanches », « Entraînement », les cartes gardées, la reprise et le menu. Le titre lui-même est proclamé par le crochet après un duel
// de Championnat (ses règles sont vérifiées par `qa:championnat`).
// Usage : npm run build && [LQV_FAMILLE=Voile] [LQV_VP=1280x720] node tools/m19-carte-recit.mjs [dossier]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, startPreview, watchConsole } from './browser.mjs';

const FAMILLE = process.env.LQV_FAMILLE ?? 'Voile';
const VP = (process.env.LQV_VP ?? '1280x720').split('x').map(Number);
const DIR = process.argv[2] ?? `screenshots/qa/m19/carte-recit-${FAMILLE}-${VP[0]}`;
mkdirSync(DIR, { recursive: true });
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4302, process.env.LQV_DIST || 'dist');
const browser = await launch();
const issues = [];
const checks = [];
const check = (ok, what) => { checks.push(!!ok); console.log(`${ok ? 'OK' : 'ÉCHEC'} ${what}`); };
let n = 0;
const journal = [];

try {
  const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  watchConsole(p, issues);
  const shot = async (nom) => writeFileSync(`${DIR}/${String(++n).padStart(2, '0')}-${nom.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60)}.png`, await p.screenshot());
  const av = (fn, arg) => p.evaluate(fn, arg);
  const calme = () => p.waitForFunction(() => { const a = window.__lqvAventure; return !!a && !a.rideau.enCours && !a.rideau.noir; }, null, { timeout: 60000 });
  const surCarte = async () => { await p.waitForSelector('[data-screen="carte"]'); await calme(); await p.waitForTimeout(700); };
  /** Les médaillons à l'écran : dans la fenêtre, sans se recouvrir, sans passer sur l'objectif, les outils ni les quartiers. */
  const geometrie = () => av(() => {
    const boite = (e) => e.getBoundingClientRect();
    const pins = [...document.querySelectorAll('.carte-pin')].filter((e) => !e.parentElement.hidden && getComputedStyle(e).visibility !== 'hidden').map((e) => ({ id: e.dataset.key, r: boite(e) }));
    const touche = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
    const fautes = [];
    for (const x of pins) {
      if (x.r.left < 0 || x.r.right > innerWidth || x.r.top < 0 || x.r.bottom > innerHeight) fautes.push(`${x.id} hors fenêtre`);
      for (const y of pins) if (x.id < y.id && touche(x.r, y.r)) fautes.push(`${x.id} recouvre ${y.id}`);
      for (const sel of ['.carte-objectif', '.carte-outils', '.carte-quartiers']) if (touche(x.r, boite(document.querySelector(sel)))) fautes.push(`${x.id} sur ${sel}`);
    }
    const poses = window.__lqvAventure.carte?.donnees.marques.length ?? 0;
    return { n: pins.length, poses, fautes };
  });
  const lire = () => av(() => {
    const c = window.__lqvAventure.carte.donnees;
    return { cle: c.objectif.cle, titre: c.objectif.titre, detail: c.objectif.detail, zone: c.zone };
  });

  await p.goto(`${server.base}/?aventure=1&qa=1&carte=1&aiDelay=0&profileSeed=31&cine=1&choix=1`, { timeout: 90000 });
  await p.click('[data-key="av-new"]');
  await p.fill('[data-key="av-name"]', 'Lou');
  await p.click('[data-key="av-suite"]');
  await p.waitForSelector('[data-key="av-start"]', { state: 'visible' });
  check(!(await p.$('[data-key="av-recit-guide"]')), 'nouvelle aventure : le personnage et la Technique, plus de choix du récit');
  await p.click('[data-key="av-start"]');
  // à chaque image : la ville au repos (ni scène ni noir) alors que la carte devrait l'avoir remplacée
  // à réinstaller après une reprise ; le pire est gardé d'une page à l'autre
  let pireAvant = 0;
  const guetter = () => av(() => {
    const g = window.__repos = { depuis: 0, pire: 0 };
    const a = window.__lqvAventure;
    const tour = () => {
      const repos = a.ecran === 'ville' && !document.querySelector('.ville-host')?.hidden && a.verrouRecit && !a.dialog && !a.modal && !a.cine && !a.force && !a.enVoyage && !a.apresTransition && !document.querySelector('.ville-fade');
      if (!repos) g.depuis = 0; else { g.depuis ||= performance.now(); g.pire = Math.max(g.pire, performance.now() - g.depuis); }
      requestAnimationFrame(tour);
    };
    tour();
  });
  await guetter();

  const vus = new Set();
  const fautesVues = [];
  let bloque = 0;
  let champ = 0;
  let champDuels = 0;
  let gagnes = -1;
  let defaite = false;
  let dernier = '';
  let repete = 0;
  let choisi = false;
  let repris = false;
  for (let i = 0; i < 6000; i++) {
    const vu = await av(() => {
      const a = window.__lqvAventure;
      const q = (s) => document.querySelector(s);
      const vis = (s) => { const x = q(s); return !!x && !x.hidden && x.getClientRects().length > 0; };
      if (q('.ville-fade.in') || a.rideau.enCours) return 'attente';
      if (vis('[data-screen="av-resultat"]')) return 'resultat';
      if (vis('[data-screen="av-choix"]')) return 'variante';
      if (a.ecran === 'duel') return window.__lqv?.controller?.view?.awaitingMe ? 'duel' : 'attente';
      if (vis('[data-key="av-duel-go"]')) return 'fenetre-de-duel';
      if (a.cine) return 'cine';
      if (q('[data-key="av-bannieres"]')) return 'bannieres';
      if (q('.av-modal')) return 'modal';
      if (q('.ville-dialog')) return `dialogue:${q('.ville-dialog b')?.textContent ?? ''}`;
      if (a.ecran === 'carte' && vis('[data-screen="carte"]') && !a.rideau.noir) {
        if (vis('[data-key="carte-aide-voile"]')) return 'aide';
        const c = a.carte.donnees;
        const fiche = q('[data-key="carte-fiche"]');
        const pin = c.marques.find((m) => m.cible);
        if (fiche) return `fiche:${fiche.dataset.pour}`;
        if (a.etat.competitions.championnat.titre && !a.verrouRecit) return 'fin';
        if (q('[data-key^="carte-choix-emissaire-"], [data-key^="carte-choix-cadet-"], [data-key^="carte-choix-chef-"], [data-key^="carte-choix-brasDroit-"]')) return `choix:${c.objectif.cle}`;
        if (pin) return `pin:${pin.id}`;
        if (vis('[data-key="carte-aller"]')) return `aller:${c.objectif.cle}`;
        if (vis('[data-key="carte-suite"]')) return `suite:${c.objectif.cle}`;
        return `sans-issue:${c.objectif.cle}:${c.zone}`;
      }
      return `attente:${a.ecran}`;
    });
    if (vu === 'fin') break;
    if (vu === 'cine') await p.keyboard.press('Escape');
    if (vu.startsWith('attente') || vu === 'cine') {
      if (++bloque > 300) throw new Error(`bloqué sur ${vu} après ${journal.slice(-6).join(' > ')}`);
      await p.waitForTimeout(100);
      continue;
    }
    bloque = 0;
    // le premier émissaire : on demande les autres voies, le choix passe alors par la carte
    if (vu.startsWith('dialogue:') && !choisi && await p.$('.ville-dialog [data-key="dlg-chercher"]')) {
      choisi = true;
      await p.click('[data-key="dlg-chercher"]');
      continue;
    }
    // sur la carte, à quatre personnes : on quitte, on revient
    if (vu.startsWith('choix:choix:emissaire') && !repris) {
      repris = true;
      pireAvant = await av(() => window.__repos.pire);
      await p.reload();
      await p.click('[data-key="av-continue"]');
      await surCarte();
      await guetter();
      check((await p.$$('[data-key^="carte-choix-emissaire-"]')).length === 4, 'le choix de la voie sur la carte, reprise comprise : quatre personnes');
      continue;
    }
    repete = vu === dernier ? repete + 1 : 0;
    dernier = vu;
    if (repete > 12) throw new Error(`tourne en rond sur ${vu} après ${journal.slice(-6).join(' > ')}`);
    if (journal.at(-1) !== vu) journal.push(vu);
    if (vu === 'aide') await p.click('[data-key="carte-compris"]');
    else if (vu === 'fenetre-de-duel') throw new Error('une fenêtre de duel en Récit guidé');
    else if (vu.startsWith('sans-issue')) throw new Error(vu);
    else if (vu.startsWith('fiche:')) {
      const go = await p.$('[data-key="carte-go"]');
      if (!go) throw new Error(`fiche sans bouton (${vu})`);
      if (vu.includes('emissaire')) { await p.waitForTimeout(500); await shot('fiche-emissaire'); }
      await go.click();
    } else if (vu.startsWith('pin:') || vu.startsWith('choix:') || vu.startsWith('aller:') || vu.startsWith('suite:')) {
      await surCarte();
      const c = await lire();
      if (!vus.has(c.cle)) {
        vus.add(c.cle);
        const g = await geometrie();
        console.log(`   objectif [${c.zone}] ${c.titre} — ${c.detail} (${g.n}/${g.poses} médaillons)`);
        if (g.fautes.length || g.n !== g.poses) fautesVues.push(`${c.cle} [${c.zone}] ${g.n}/${g.poses} ${g.fautes.join(', ')}`);
        await shot(`objectif-${c.cle}`);
      }
      if (vu.startsWith('choix:')) {
        const cible = await p.$(`[data-key^="carte-choix-"][data-key$="-${FAMILLE}"]`);
        await (cible ?? await p.$('[data-key^="carte-choix-"] ')).click();
      } else if (vu.startsWith('pin:')) await p.click(`[data-key="carte-${vu.slice(4)}"]`);
      else await p.click(`[data-key="carte-${vu.startsWith('aller:') ? 'aller' : 'suite'}"]`);
      await p.waitForTimeout(250);
    } else if (vu === 'resultat') await p.click('[data-key="av-retour"], [data-key="av-continuer"]');
    else if (vu === 'variante') await p.click('[data-screen="av-choix"] .av-choix-carte button');
    else if (vu === 'duel') {
      // une défaite au milieu du récit : on rejoue depuis le résultat
      const perdre = !defaite && journal.length > 40;
      await av((i) => window.__lqvAventure.qaTerminer(i), perdre ? 'defaite' : 'victoire');
      await p.waitForSelector('[data-screen="av-resultat"], [data-screen="av-choix"]');
      if (perdre) {
        defaite = true;
        await p.waitForSelector('[data-key="av-rejouer"]');
        await p.click('[data-key="av-rejouer"]');
      }
    } else if (vu === 'bannieres') {
      await p.click('.av-banniere.etat-engageable button');
      await p.waitForFunction(() => !document.querySelector('[data-key="av-bannieres"]') || !!document.querySelector('.av-modal .primary'));
      await p.click('.av-modal .primary');
    } else if (vu === 'modal') await p.click('.av-modal .primary');
    else if (vu.startsWith('dialogue:')) {
      // le titre proclamé, ses dialogues se lisent comme les autres
      const champion = await av(() => { const e = window.__lqvAventure.etat; return !e.competitions.championnat.titre && Object.values(e.familles).every((f) => f === 'chef'); });
      if (champion && /Championnat|Championship|héraut|herald|Bannières|Banners/i.test(vu)) {
        champ++;
        const poule = await p.$('.ville-dialog [data-key^="dlg-poule-"]');
        if (poule && champDuels === 0) {
          champDuels++;
          await av(() => { window.__avantPoule = JSON.stringify(window.__lqvAventure.save.etat); });
          await poule.click(); repete = 0; await p.waitForTimeout(300); continue;
        }
        // l'inscription puis un duel ; ensuite le titre, par le crochet (qui part d'un Championnat neuf)
        if (champDuels > 0) {
          gagnes = await av(() => Object.keys(window.__lqvAventure.etat.competitions.championnat.poule).length);
          await shot('championnat');
          const proclame = await av(() => { const a = window.__lqvAventure; a.fermerDialogue(); a.save.etat = JSON.parse(window.__avantPoule); return a.qaTitre(); });
          if (!proclame) throw new Error('le titre n’a pas pu être proclamé');
          continue;
        }
        if (champ > 4) throw new Error('aucun duel des Quatre Bannières proposé');
      }
      const primaire = await p.$('.ville-dialog .primary');
      await (primaire ?? await p.$('.ville-dialog button')).click();
      repete = 0;
    }
    await p.waitForTimeout(30);
  }

  const fin = await av(() => { const a = window.__lqvAventure; return { titre: a.etat.competitions.championnat.titre, chefs: Object.values(a.etat.familles).filter((f) => f === 'chef').length, faits: Object.keys(a.etat.rival?.faits ?? {}).sort(), repos: window.__repos.pire }; });
  check(fin.titre && fin.chefs === 4, `tout le récit sur la carte, jusqu’au titre (${vus.size} objectifs)`);
  check(fin.faits.join() === 'K1,K2,K3,K4,K5,K6', `Kaï K1 à K6 (${fin.faits.join(' ')})`);
  check(!fautesVues.length, `médaillons en place à chaque objectif ${fautesVues.join(' | ')}`);
  check(defaite, 'une défaite puis « Rejouer » au milieu du récit');
  check(champDuels === 1 && gagnes === 1, `un duel des Quatre Bannières gagné depuis la carte (${gagnes} bannière)`);
  check(repris, 'le choix de la voie fait depuis la carte');
  const pire = Math.max(pireAvant, fin.repos);
  check(pire <= 700, `jamais la ville au repos (au pire ${Math.round(pire)} ms)`);

  // après le titre : la carte, et les six quartiers
  await surCarte();
  check((await p.textContent('[data-key="carte-titre"]')) === 'Le titre est à vous', `après le titre : ${await p.textContent('[data-key="carte-titre"]')}`);
  const quartiers = await av(() => window.__lqvAventure.carte.donnees.quartiers.map((q) => q.id));
  check(quartiers.length === 6, `six quartiers ouverts (${quartiers.join(' ')})`);
  let revanche = false;
  for (const q of quartiers) {
    if ((await av(() => window.__lqvAventure.carte.donnees.zone)) !== q) {
      await p.click(`[data-key="carte-quartier-${q}"]`);
      await p.waitForSelector(`[data-key="carte-quartier-${q}"].ici`);
    }
    await surCarte();
    const g = await geometrie();
    check(!g.fautes.length && g.n === g.poses && g.n >= 1, `${q} : ${g.n}/${g.poses} médaillons en place ${g.fautes.join(', ')}`);
    await shot(`apres-${q}`);
    if (!revanche && await p.$('[data-key="carte-revanches"]')) {
      revanche = true;
      await p.click('[data-key="carte-revanches"]');
      await p.waitForSelector('[data-key^="carte-rejouer-"]');
      await p.waitForTimeout(500);
      await shot('revanches');
      await p.click('[data-key^="carte-rejouer-"]');
      await p.waitForFunction(() => window.__lqvAventure.ecran === 'duel' && !!window.__lqvAventure.live);
      await calme();
      await av(() => window.__lqvAventure.qaTerminer('victoire'));
      await p.waitForSelector('[data-screen="av-resultat"], [data-screen="av-choix"]');
      if (await p.$('[data-screen="av-choix"]')) await p.click('[data-screen="av-choix"] .av-choix-carte button');
      await p.waitForSelector('[data-screen="av-resultat"]');
      await calme();
      await p.click('[data-key="av-retour"]');
      await surCarte();
      check((await av(() => window.__lqvAventure.carte.donnees.zone)) === q, '« Revanches » : rejouer, puis retour au même quartier');
    }
  }
  check(revanche, 'un médaillon « Revanches » quand il y a trop de monde');

  // les cartes gardées (M19, ADR 053) : la carte face visible sur la fiche ; perdu, elle reste gardée ; gagné, elle est à soi, sans PV
  const allerQuartier = async (q) => {
    if ((await av(() => window.__lqvAventure.carte.donnees.zone)) !== q) {
      await p.click(`[data-key="carte-quartier-${q}"]`);
      await p.waitForSelector(`[data-key="carte-quartier-${q}"].ici`);
    }
    await surCarte();
  };
  const lueurs = () => av(() => window.__lqvAventure.carte.donnees.marques.filter((m) => m.genre === 'lueur').flatMap((m) => (m.groupe ? m.groupe.map((x) => ({ id: x.id, apparence: x.apparence, groupe: m.id })) : [{ id: m.id, apparence: m.apparence, groupe: null }])));
  const bilan = () => av(() => { const e = window.__lqvAventure.etat; return { trouves: e.collecte?.trouves.length ?? 0, combats: e.combats, variantes: e.registre.filter((g) => g.kind === 'variante').map((g) => g.items[0]) }; });
  const duelLance = async () => {
    await p.waitForFunction(() => window.__lqvAventure.ecran === 'duel' && !!window.__lqvAventure.live && !!window.__lqv?.controller);
    await calme();
  };
  const finir = async (issue) => {
    await av((i) => window.__lqvAventure.qaTerminer(i), issue);
    await p.waitForSelector('[data-screen="av-resultat"]');
    await calme();
  };
  const duelGagne = async () => {
    await p.waitForFunction(() => window.__lqvAventure.ecran === 'duel' && !!window.__lqvAventure.live);
    await calme();
    await av(() => window.__lqvAventure.qaTerminer('victoire'));
    await p.waitForSelector('[data-screen="av-resultat"], [data-screen="av-choix"]');
    if (await p.$('[data-screen="av-choix"]')) await p.click('[data-screen="av-choix"] .av-choix-carte button');
    await p.waitForSelector('[data-screen="av-resultat"]');
    await calme();
    await p.click('[data-key="av-retour"]');
    await surCarte();
  };
  // le titre a donné toutes les variantes : plus rien ne brille. Pour rallumer les lueurs, on rend les variantes (QA)
  check(!(await lueurs()).length, 'après le titre, toutes les variantes acquises : aucune lueur');
  await av(() => {
    const a = window.__lqvAventure;
    const e = a.save.etat;
    e.registre = e.registre.filter((g) => g.kind !== 'variante');
    e.deck.cartes = e.deck.cartes.map((c) => (c.startsWith('neutre-') || c.startsWith('sig-') ? c : c.replace(/-[^-]+$/, '-basic')));
    a.persist();
  });
  await allerQuartier((await av(() => window.__lqvAventure.carte.donnees.zone)) === 'quai' ? 'parvis' : 'quai');
  let lueur = null;
  let ici = null;
  for (const q of quartiers) {
    await allerQuartier(q);
    lueur = (await lueurs())[0] ?? null;
    if (lueur) { ici = q; break; }
  }
  check(!!lueur, 'une carte brille en ville');
  if (lueur) {
    check(!!lueur.apparence, `${lueur.id} : quelqu'un la garde`);
    await shot('lueur');
    // la première carte gardée dit ce que c'est (?lecons=1 en QA), une seule fois
    const adresse = await av(() => location.search);
    await av((q) => history.replaceState(null, '', q), `${adresse}&lecons=1`);
    const ouvrir = async () => {
      if (lueur.groupe) { await p.click(`[data-key="carte-${lueur.groupe}"]`); await p.click(`[data-key="carte-prendre-${lueur.id}"]`); }
      else await p.click(`[data-key="carte-${lueur.id}"]`);
      await p.waitForSelector('[data-key="carte-go"]');
      await p.waitForTimeout(500);
    };
    await ouvrir();
    const fiche = await av((id) => { const a = window.__lqvAventure; const f = document.querySelector('[data-key="carte-fiche"]'); return { carte: a.etat.collecte?.annonces?.[id.slice(9)] ?? null, face: !!f.querySelector('.carte-gain .card'), texte: f.textContent, lecon: !!f.querySelector('[data-key="carte-lecon"]') }; }, lueur.id);
    await shot('fiche-gardee');
    const debord = await av(() => { const f = document.querySelector('[data-key="carte-fiche"]'); return f.scrollHeight - f.clientHeight; });
    check(debord <= 1, `la fiche tient sans défiler, explication comprise (${debord} px)`);
    check(!!fiche.carte && fiche.face && /deck adverse/.test(fiche.texte), `la fiche montre la carte en jeu (${fiche.carte})`);
    check(fiche.lecon && !/\+\d+ PV/.test(fiche.texte), 'première carte gardée : expliquée, et aucun PV en jeu');
    await p.click('[data-key="carte-fermer"]');
    await ouvrir();
    check(!(await p.$('[data-key="carte-lecon"]')), 'l’explication ne revient pas');
    check(await av((id) => window.__lqvAventure.etat.collecte.annonces[id.slice(9)], lueur.id) === fiche.carte, 'la même carte à la seconde visite');
    await av((q) => history.replaceState(null, '', q), adresse);
    const avant = await bilan();
    await p.click('[data-key="carte-go"]');
    await duelLance();
    check(await av((c) => Object.values(window.__lqv.controller.match.state.cards).some((x) => x.owner === 'p2' && x.defId === c), fiche.carte), 'le gardien a la carte dans son deck');
    await p.waitForTimeout(1500);
    await shot('duel-gardien');
    await finir('defaite');
    const perdu = await bilan();
    check(perdu.trouves === avant.trouves && !perdu.variantes.includes(fiche.carte), 'perdu : la carte reste gardée');
    await p.click('[data-key="av-rejouer"]');
    // après le titre, « Rejouer » repasse par la préparation (qui remontre la carte) ; pendant le récit, le duel part tout de suite
    await p.waitForSelector('[data-key="av-duel-go"], .duel-pret, [data-key="av-duel-go"]', { timeout: 5000 }).catch(() => null);
    if (await p.$('[data-key="av-duel-go"]')) {
      check(!!(await p.$('[data-key="av-preparation"] .av-enjeu .card')), 'la préparation remontre la carte');
      await p.waitForTimeout(1200);
      await shot('preparation-gardien');
      await p.click('[data-key="av-duel-go"]');
    }
    await duelLance();
    await finir('victoire');
    await p.waitForTimeout(1200);
    await shot('resultat-gardien');
    const gagne = await bilan();
    check(gagne.trouves === avant.trouves + 1 && gagne.variantes.includes(fiche.carte), `gagné : la carte est au registre (${avant.trouves} puis ${gagne.trouves})`);
    check(gagne.combats === avant.combats, 'sans PV de plus');
    check(/La carte en jeu est à vous/.test(await p.textContent('[data-screen="av-resultat"]')), 'le résultat le dit');
    await p.click('[data-key="av-retour"]');
    await surCarte();
    await allerQuartier(ici);
    check(!(await lueurs()).some((x) => x.id === lueur.id), 'la lueur s’est éteinte');
  }

  // un joueur d'entraînement sous le médaillon commun, quand un quartier est plein
  for (const q of quartiers) {
    await allerQuartier(q);
    if (!(await p.$('[data-key="carte-entrainement"]'))) continue;
    await p.click('[data-key="carte-entrainement"]');
    await p.waitForSelector('[data-key^="carte-defier-"]');
    await p.waitForTimeout(500);
    await shot('entrainement');
    await p.click('[data-key^="carte-defier-"]');
    await duelGagne();
    check((await av(() => window.__lqvAventure.carte.donnees.zone)) === q, '« Entraînement » : défier, puis retour au même quartier');
    break;
  }

  // reprise, puis le menu : un seul mode
  await p.reload();
  await p.click('[data-key="av-continue"]');
  await surCarte();
  check((await p.textContent('[data-key="carte-titre"]')) === 'Le titre est à vous', 'reprise après le titre : la carte');
  await p.click('[data-key="carte-menu"]');
  await p.waitForSelector('[data-key="menu-help"]');
  check(!(await p.$('[data-key="menu-recit"]')) && !(await p.$('[data-key="menu-repere"]')), 'menu après le titre : ni choix du récit ni repère');
  await ctx.close();
} catch (err) {
  checks.push(false);
  console.log(`ÉCHEC parcours interrompu : ${err.message.split('\n')[0]}`);
  console.log(journal.slice(-20).join('\n'));
  for (const c of browser.contexts()) for (const pg of c.pages()) writeFileSync(`${DIR}/arret.png`, await pg.screenshot().catch(() => Buffer.alloc(0)));
} finally {
  await browser.close();
  server.stop();
}
for (const i of issues) console.log(i);
const rates = checks.filter((c) => !c).length;
console.log(`${checks.length - rates}/${checks.length} contrôles ; ${issues.length} message(s) de console`);
process.exit(rates ? 1 : 0);

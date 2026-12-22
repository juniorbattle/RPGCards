/**
 * Options (M04) : présentation et accessibilité (jamais les règles), conseils, mode démo de
 * collection, seed esthétique ; gestion de la sauvegarde (exporter, importer, effacer).
 */
import { parseSave } from '../product/save';
import { downloadText } from './screens';
import type { Shell } from './shell';
import { btn, chip, cls, confirmDialog, h, screen } from './ui';
import { son } from '../son/moteur';
import { ecrireTour, tourDeLAdresse } from '../app/params';
import { LANGUES, langue, tr } from '../i18n';
import { appliquerLangue, confirmerAvecDuel, duelEntame, NOM_LANGUE, recommencerDuel, selecteurVisible, TITRE_REGLAGE } from '../i18n/changer';

export function renderOptions(sh: Shell, inDuel: boolean): HTMLElement {
  const save = sh.save;
  const o = save?.options;
  const p = sh.params;
  // Avec un profil : option sauvegardée puis appliquée ; sans profil : réglage de la session seulement.
  const commit = (fn: () => void) => {
    fn();
    if (save) { sh.persist(); sh.applyOptions(); } else sh.applyParams();
    sh.live?.session.render();
    sh.render();
  };
  const seg = (label: string, key: string, items: Array<[string, string, boolean, () => void]>) => h('div', { class: 'sh-opt' },
    h('span', { class: 'sh-opt-l', id: `opt-${key}` }, label),
    h('div', { class: 'sh-seg', role: 'radiogroup', 'aria-labelledby': `opt-${key}` }, items.map(([k, t, on, fn]) => h('button', { class: cls('sh-filter', on && 'on'), type: 'button', role: 'radio', 'aria-checked': String(on), 'data-key': `opt-${key}-${k}`, onclick: () => commit(fn) }, t))));
  const rows: HTMLElement[] = [
    seg(tr('Rythme des animations'), 'pace', [['normal', tr('Normal'), p.pace === 'normal', () => { p.pace = 'normal'; if (save) save.options.pace = 'normal'; }], ['fast', tr('Rapide'), p.pace === 'fast', () => { p.pace = 'fast'; if (save) save.options.pace = 'fast'; }], ['instant', tr('Instantané'), p.pace === 'instant', () => { p.pace = 'instant'; if (save) save.options.pace = 'instant'; }]]),
    // M18 (P1) : le tour du duel ; « Assisté » (par défaut) annonce les étapes et enchaîne, « Classique » garde l'affichage d'avant
    seg(tourDeLAdresse(location.search) ? tr('Tour du duel (imposé par l’adresse)') : tr('Tour du duel'), 'tour', [
      ['assiste', tr('Assisté'), p.tour === 'assiste', () => { if (!tourDeLAdresse(location.search)) { p.tour = 'assiste'; ecrireTour('assiste'); } }],
      ['classique', tr('Classique'), p.tour === 'classique', () => { if (!tourDeLAdresse(location.search)) { p.tour = 'classique'; ecrireTour('classique'); } }],
    ]),
    // §6 bis : réglage du jeu, désactivé par défaut, jamais pris au système (ni « comme le système »)
    seg(new URLSearchParams(location.search).has('reducedMotion') ? tr('Mouvement réduit (imposé par l’adresse)') : tr('Mouvement réduit'), 'motion', [
      ['on', tr('Activé'), save ? o!.reducedMotion === true : p.reducedMotion, () => { if (save) save.options.reducedMotion = true; else p.reducedMotion = true; }],
      ['off', tr('Désactivé'), save ? o!.reducedMotion !== true : !p.reducedMotion, () => { if (save) save.options.reducedMotion = false; else p.reducedMotion = false; }],
    ]),
    h('div', { class: 'sh-opt' }, h('span', { class: 'sh-opt-l' }, tr('Taille du texte : {pourcent} %', { pourcent: Math.round(p.scale * 100) })),
      h('div', { class: 'sh-seg' },
        btn('A−', () => commit(() => { p.scale = Math.max(0.8, Math.round((p.scale - 0.1) * 10) / 10); if (save) save.options.scale = p.scale; }), { ghost: true, key: 'opt-scale-down', disabled: p.scale <= 0.8 }),
        btn('A+', () => commit(() => { p.scale = Math.min(1.5, Math.round((p.scale + 0.1) * 10) / 10); if (save) save.options.scale = p.scale; }), { ghost: true, key: 'opt-scale-up', disabled: p.scale >= 1.5 }))),
    // M11-E : le son (synthétisé par code) : coupure et volume général, mémorisés dans ce navigateur (`lqv.son`)
    seg(tr('Son'), 'son', [['on', tr('Activé'), !son().reglages().coupe, () => son().regler({ coupe: false })], ['off', tr('Coupé'), son().reglages().coupe, () => son().regler({ coupe: true })]]),
    h('div', { class: 'sh-opt' }, h('span', { class: 'sh-opt-l' }, son().permis ? tr('Volume : {pourcent} %', { pourcent: Math.round(son().reglages().volume * 100) }) : tr('Volume : {pourcent} % (son désactivé par l’adresse)', { pourcent: Math.round(son().reglages().volume * 100) })),
      h('div', { class: 'sh-seg' },
        btn('−', () => commit(() => son().regler({ volume: son().reglages().volume - 0.1 })), { ghost: true, key: 'opt-son-moins', disabled: son().reglages().volume <= 0 }),
        btn('+', () => commit(() => son().regler({ volume: son().reglages().volume + 0.1 })), { ghost: true, key: 'opt-son-plus', disabled: son().reglages().volume >= 1 }))),
    // M13 : la musique (jazz synthétisé par code), son volume propre sous le volume général ; à 0 %, rien n'est calculé
    h('div', { class: 'sh-opt' }, h('span', { class: 'sh-opt-l', 'data-key': 'opt-musique-l' }, son().reglages().musique ? tr('Musique : {pourcent} %', { pourcent: Math.round(son().reglages().musique * 100) }) : tr('Musique : coupée')),
      h('div', { class: 'sh-seg' },
        btn('−', () => commit(() => son().regler({ musique: son().reglages().musique - 0.1 })), { ghost: true, key: 'opt-musique-moins', disabled: son().reglages().musique <= 0 }),
        btn('+', () => commit(() => son().regler({ musique: son().reglages().musique + 0.1 })), { ghost: true, key: 'opt-musique-plus', disabled: son().reglages().musique >= 1 }))),
  ];
  // passe 241 (ADR 051) : la langue ; elle recharge la page sous le rideau noir, donc grisée pendant un duel (comme la seed)
  if (selecteurVisible()) {
    rows.unshift(h('div', { class: 'sh-opt' },
      h('span', { class: 'sh-opt-l', id: 'opt-langue' }, TITRE_REGLAGE),
      h('div', { class: 'sh-seg', role: 'radiogroup', 'aria-labelledby': 'opt-langue' }, LANGUES.map((l) => h('button', {
        class: cls('sh-filter', langue() === l && 'on'), type: 'button', role: 'radio', 'aria-checked': String(langue() === l), 'data-key': `opt-langue-${l}`,
        disabled: inDuel ? true : null, title: inDuel ? tr('Modifiable hors duel') : null,
        onclick: () => void (async () => {
          if (l === langue()) return;
          const a = sh.save?.activeDuel;
          if (!(await confirmerAvecDuel(!!a, duelEntame('aventure')))) return;
          // le duel sauvegardé recommence depuis le début dans la nouvelle langue (son empreinte dépend de la langue)
          if (a && sh.save?.activeDuel === a) sh.save.activeDuel = { ...a, commands: [], hash: '', turn: 0 };
          const fait = await appliquerLangue(l, { avant: () => { const ok = !sh.save || sh.persist(); if (ok) recommencerDuel('aventure'); return ok; } });
          if (!fait && a && sh.save) sh.save.activeDuel = a;
        })(),
      }, NOM_LANGUE[l])))));
  }
  if (save && o) {
    rows.push(seg(tr('Conseils pendant le duel'), 'tips', [['on', tr('Affichés'), o.tips, () => { save.options.tips = true; }], ['off', tr('Masqués'), !o.tips, () => { save.options.tips = false; }]]));
    rows.push(h('div', { class: 'sh-opt' }, h('span', { class: 'sh-opt-l' }, tr('Conseils déjà lus : {nombre}', { nombre: save.tipsSeen.length })), btn(tr('Tout réafficher'), () => commit(() => { save.tipsSeen = []; }), { ghost: true, key: 'opt-tips-reset', disabled: !save.tipsSeen.length })));
    rows.push(seg(tr('Collection (mode démo)'), 'full', [['off', tr('Progression'), !o.fullCollection, () => { save.options.fullCollection = false; }], ['on', tr('Tout le catalogue'), o.fullCollection, () => { save.options.fullCollection = true; }]]));
    rows.push(h('p', { class: 'sh-note' }, chip(tr('démo'), 'proto'), tr(' « Tout le catalogue » rend équipables les 48 variantes (A, B et C), 4 Signatures et 6 Techniques sans les débloquer : réversible, sans effet sur l’historique. Revenir en « Progression » peut rendre votre deck illégal : il faudra le corriger avant le prochain duel.')));
    rows.push(h('div', { class: 'sh-opt' },
      h('label', { class: 'sh-opt-l', for: 'opt-art' }, tr('Seed esthétique (illustrations, rival)')),
      h('div', { class: 'sh-seg' },
        h('input', { id: 'opt-art', class: 'sh-input small', type: 'number', min: '0', max: '999999', value: String(o.artSeed), disabled: inDuel ? true : null, 'data-key': 'opt-art' }),
        btn(tr('Appliquer'), () => {
          const v = Math.floor(Number((document.getElementById('opt-art') as HTMLInputElement).value));
          if (!Number.isFinite(v) || v < 0) { sh.toast(tr('Seed esthétique : entier positif attendu.'), 'error'); return; }
          save.options.artSeed = v;
          sh.persist();
          sh.applyOptions();
          sh.d.resetArena();
          sh.render();
        }, { ghost: true, key: 'opt-art-apply', disabled: inDuel, title: inDuel ? tr('Modifiable hors duel') : tr('N’affecte jamais le tirage des cartes') }))));
  }
  const saveRows = save ? [
    h('h2', null, tr('Sauvegarde locale')),
    h('p', { class: 'sh-note' }, sh.store.available ? tr('Enregistrée automatiquement dans ce navigateur à chaque étape (aucun compte, aucun envoi réseau). Une copie de secours de la version précédente est conservée.') : tr('Stockage local indisponible : la progression sera perdue à la fermeture.')),
    h('div', { class: 'btn-row start' },
      btn(tr('Exporter (fichier)'), () => downloadText(`les-quatre-voies-${save.profile.name.replace(/[^\w-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(save, null, 2)), { ghost: true, key: 'opt-export' }),
      inDuel ? null : importButton(sh),
      inDuel ? null : btn(tr('Effacer la sauvegarde…'), () => void sh.eraseSave(), { ghost: true, key: 'opt-erase', danger: true })),
  ] : [];
  return screen('options', tr('Options'), inDuel ? tr('Duel en pause — les réglages s’appliquent immédiatement, sans rien changer aux règles.') : tr('Présentation et accessibilité : aucun réglage ne modifie les règles du duel.'),
    h('div', { class: 'sh-opts' }, ...rows, ...saveRows),
    h('div', { class: 'sh-actions' }, inDuel
      ? btn(tr('Retour au menu du duel'), () => sh.setOverlay('menu'), { key: 'opt-back', primary: true })
      : btn(tr('Retour'), () => void sh.leaveConsult(), { key: 'opt-back', primary: true })));
}

function importButton(sh: Shell): HTMLElement {
  const input = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', 'data-key': 'opt-import-file', 'aria-label': tr('Fichier de sauvegarde à importer') }) as HTMLInputElement;
  input.addEventListener('change', async () => {
    const f = input.files?.[0];
    if (!f) return;
    const r = parseSave(await f.text());
    if (!r.ok) { sh.toast(tr('Import refusé : {reason}', { reason: r.reason }), 'error'); return; }
    const ok = await confirmDialog({ title: tr('Importer cette sauvegarde ?'), text: tr('Profil « {nom} », {duels} duel(s). La progression actuelle sera remplacée (elle reste disponible une fois comme copie de secours).', { nom: r.save.profile.name, duels: r.save.history.length }), confirm: tr('Importer') });
    if (ok !== 'confirm') return;
    sh.save = r.save;
    sh.load = { status: 'ok', save: r.save, migratedFrom: r.migratedFrom };
    sh.persist();
    sh.applyOptions();
    sh.toast(tr('Sauvegarde importée.'), 'ok');
    sh.render();
  });
  return h('span', null, input, btn(tr('Importer…'), () => input.click(), { ghost: true, key: 'opt-import' }));
}

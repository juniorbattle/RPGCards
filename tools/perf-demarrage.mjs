// Les premières minutes après le chargement (passe 243) : images lentes et CPU des processus toutes les `LQV_PERF_PAS` s (5), pendant
// `LQV_PERF_SEC` s (120), sans changer de quartier. Montre si le jeu ralentit pendant que la musique calcule ses instruments.
import { launch, startPreview } from './browser.mjs';
const SEC = Number(process.env.LQV_PERF_SEC ?? 120);
const PAS = Number(process.env.LQV_PERF_PAS ?? 5) * 1000;
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4395, process.env.LQV_DIST || 'dist');
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: Number((process.env.LQV_VP ?? '1280x720').split('x')[0]), height: Number((process.env.LQV_VP ?? '1280x720').split('x')[1]) }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(120000);
  await p.goto(`${server.base}/?aventure=1&qa=1&profileSeed=31&repere=1&vue=1&cine=1&conseils=1${process.env.LQV_PERF_DEPART === '1' ? '&depart=III&famille=Ronce' : ''}${process.env.LQV_PERF_QUERY ?? ''}`, { timeout: 120000 });
  if (process.env.LQV_PERF_DEPART === '1') await p.click('[data-key="av-depart"]');
  else { await p.click('[data-key="av-new"]'); await p.click('[data-key="av-suite"]'); await p.click('[data-key="av-start"]'); }
  await p.waitForFunction(() => { const t = window.__lqvAventure?.town; return !!t && t.stats().frames > 2 && !document.querySelector('.ville-host').hidden; }, null, { timeout: 120000 });
  const br = await browser.newBrowserCDPSession();
  const lire = async () => (await br.send('SystemInfo.getProcessInfo')).processInfo;
  await p.evaluate(() => { const iv = []; window.__iv = iv; let last = performance.now(); const tick = (t) => { iv.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  let a = await lire();
  const debut = Date.now();
  console.log(`requête « ${process.env.LQV_PERF_QUERY ?? ''} »`);
  while (Date.now() - debut < SEC * 1000) {
    const fin = Date.now() + PAS;
    while (Date.now() < fin) { await p.keyboard.down('KeyD'); await p.waitForTimeout(1250); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyA'); await p.waitForTimeout(1250); await p.keyboard.up('KeyA'); }
    const b = await lire();
    const iv = await p.evaluate(() => window.__iv.splice(0).slice(1));
    const s = [...iv].sort((x, y) => x - y);
    const avant = new Map(a.map((x) => [x.id, x]));
    const cpu = (type) => { const t = b.filter((x) => x.type === type).reduce((sum, x) => sum + x.cpuTime - (avant.get(x.id)?.cpuTime ?? 0), 0); return Math.round((t / (PAS / 1000)) * 100); };
    console.log(`t=${String(Math.round((Date.now() - debut) / 1000)).padStart(3)} s  images ${String(iv.length).padStart(4)}  médiane ${s[Math.floor(s.length / 2)]?.toFixed(1)} ms  >33 ms ${String(s.filter((d) => d > 33.4).length).padStart(3)}  renderer ${cpu('renderer')} %  GPU ${cpu('GPU')} %  audio ${cpu('audio.mojom.AudioService')} %  utilitaires ${cpu('utility')} %`);
    a = b;
  }
  await ctx.close();
} finally { await browser.close(); server.stop(); }

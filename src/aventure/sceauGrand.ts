/**
 * M20 (ADR 054) — une Technique n'a pas d'illustration : gagnée, elle se montre en grand comme une carte, sous la forme de
 * son sceau. Tout est tracé ici, dans la langue du dos des cartes : cadre double, anneau gradué, les quatre losanges des
 * familles autour du signe. Aucune image.
 */
import { nomTechnique, type TechniqueId } from '../game/catalog/techniques';
import { FAMILIES } from '../game/catalog/cards';
import { paletteOf } from '../art/palette';
import { techniqueSeal } from '../presentation/effectIcons';
import { h } from '../presentation/dom';
import { tr } from '../i18n';

const L = 240, H = 336, CX = 120, CY = 134;
const polaire = (r: number, a: number): string => `${(CX + Math.cos(a) * r).toFixed(1)} ${(CY + Math.sin(a) * r).toFixed(1)}`;
const losange = (x: number, y: number, r: number, attr: string): string => `<path d="M${x} ${y - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z" ${attr}/>`;

function fond(): string {
  const rayons = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2 + 0.03;
    return `<path d="M${polaire(88, a)}L${polaire(i % 2 ? 200 : 260, a)}" stroke-opacity="${i % 4 === 0 ? 0.3 : 0.12}"/>`;
  }).join('');
  const crans = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2;
    return `<path d="M${polaire(74, a)}L${polaire(i % 5 ? 77 : 81, a)}"/>`;
  }).join('');
  const familles = FAMILIES.map((f, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 2;
    const x = Math.round(CX + Math.cos(a) * 85), y = Math.round(CY + Math.sin(a) * 85);
    return losange(x, y, 9, 'fill="#17110a" stroke="#ffd98a" stroke-width="1"') + losange(x, y, 5, `fill="${paletteOf(f).glow}"`);
  }).join('');
  const coins = [[17, 17], [L - 17, 17], [17, H - 17], [L - 17, H - 17]].map(([x, y]) => losange(x!, y!, 5, 'fill="#ffd98a"')).join('');
  return `<svg viewBox="0 0 ${L} ${H}" preserveAspectRatio="none" aria-hidden="true">
<defs>
<radialGradient id="sg-fond" cx="0.5" cy="0.4" r="0.75"><stop offset="0" stop-color="#6b5122"/><stop offset="0.5" stop-color="#33240f"/><stop offset="1" stop-color="#120c06"/></radialGradient>
<radialGradient id="sg-disque" cx="0.5" cy="0.38" r="0.7"><stop offset="0" stop-color="#3a2c5a"/><stop offset="1" stop-color="#120e20"/></radialGradient>
<linearGradient id="sg-or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset="0.5" stop-color="#e2b45c"/><stop offset="1" stop-color="#8a5f22"/></linearGradient>
</defs>
<rect width="${L}" height="${H}" fill="url(#sg-fond)"/>
<g stroke="#ffd98a" stroke-width="1.4" fill="none">${rayons}</g>
<rect x="9" y="9" width="${L - 18}" height="${H - 18}" rx="7" fill="none" stroke="url(#sg-or)" stroke-width="1.6"/>
<rect x="14" y="14" width="${L - 28}" height="${H - 28}" rx="4" fill="none" stroke="#ffd98a" stroke-opacity="0.35"/>
<circle cx="${CX}" cy="${CY}" r="85" fill="none" stroke="#ffd98a" stroke-opacity="0.45"/>
<circle cx="${CX}" cy="${CY}" r="72" fill="url(#sg-disque)" stroke="url(#sg-or)" stroke-width="4"/>
<circle cx="${CX}" cy="${CY}" r="64" fill="none" stroke="#ffd98a" stroke-opacity="0.4"/>
<g stroke="#ffd98a" stroke-opacity="0.7">${crans}</g>${familles}${coins}
<path d="M34 262H${L - 34}M34 312H${L - 34}" stroke="#ffd98a" stroke-opacity="0.4"/>${losange(CX, 262, 4, 'fill="#ffd98a"')}</svg>`;
}

export const sceauEnGrand = (id: TechniqueId): HTMLElement => h('div', { class: 'card rev-sceau', 'aria-label': nomTechnique(id) },
  h('span', { class: 'rev-sceau-fond', html: fond() }), h('span', { class: 'rev-sceau-ico', html: techniqueSeal(id, 100) }),
  h('span', { class: 'rev-sceau-nom' }, h('b', null, nomTechnique(id)), h('small', null, tr('Technique'))));

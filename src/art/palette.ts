/**
 * Palettes des familles : source unique des couleurs des cartes, des lieux de duel, de la ville et des tenues.
 * Les familles se distinguent aussi par symbole et motif.
 *
 * Couleurs canoniques (décision du responsable du 2026-10-27, ADR 046 : l'Astre et le Voile ne doivent plus se confondre) :
 * Cendre rouille et orange, Voile marine et indigo (reflets cyan), Ronce vert, Astre ocre, ambre et or — comme les
 * bannières peintes de la ville (pavillon du Parvis, façades de la Grande Cour, Observatoire) et le manteau d'Orin.
 */
import type { Family, Rarity } from '../game/catalog/cards';
import { tr } from '../i18n';

export interface FamilyPalette {
  deep: string;
  mid: string;
  light: string;
  accent: string;
  glow: string;
  ink: string;
  /** Couleur numérique pour Three.js. */
  hex: number;
}

export const FAMILY_PALETTE: Record<Family, FamilyPalette> = {
  Cendre: { deep: '#1d0905', mid: '#7a2410', light: '#d0541f', accent: '#ffb347', glow: '#ff7a2e', ink: '#fff1e0', hex: 0xff6a2a },
  Voile: { deep: '#0b0b1f', mid: '#2f2d6e', light: '#5d63c4', accent: '#a8e6ff', glow: '#8fb8ff', ink: '#eef2ff', hex: 0x7f8cff },
  Ronce: { deep: '#06140b', mid: '#1d4a29', light: '#3f8a46', accent: '#d4ec7a', glow: '#8fdc6a', ink: '#effbe4', hex: 0x6fd66a },
  Astre: { deep: '#1a1206', mid: '#6b4c14', light: '#b8882c', accent: '#ffe08a', glow: '#ffd36b', ink: '#fff9e6', hex: 0xffcf5a },
};

/**
 * Avenant M10-A (AV-01, ADR 030) : cartes NEUTRES et duelliste sans Signature (deck d'aventure avant le premier chef) :
 * blanc et gris, sans couleur de famille (mêmes tons que la tenue grise des marcheurs, `ville/sprites.ts`).
 */
export const NEUTRE_PALETTE: FamilyPalette = { deep: '#141519', mid: '#4f5259', light: '#8a8c93', accent: '#c8c5bd', glow: '#d6d3cb', ink: '#f2f0ea', hex: 0xa8a8a8 };

/** Palette d'une famille, ou la palette neutre (`null`). */
export const paletteOf = (family: Family | null): FamilyPalette => (family ? FAMILY_PALETTE[family] : NEUTRE_PALETTE);

export const RARITY_FRAME: Record<Rarity, { a: string; b: string; label: string }> = {
  Basic: { a: '#6d6a66', b: '#a9a49c', label: tr('Basic') },
  Uncommon: { a: '#3f6b4c', b: '#9fd1a4', label: tr('Peu commune') },
  Rare: { a: '#2d5b9a', b: '#a6cdfa', label: tr('Rare') },
  Epic: { a: '#5a2b8f', b: '#d2a6ff', label: tr('Épique') },
  Legendary: { a: '#8a5a12', b: '#ffe08a', label: tr('Légendaire') },
  Signature: { a: '#7a1f6e', b: '#ffd0f4', label: 'Signature ∞' },
};

export interface SiteCle { fichier: string; ligne: number; ctx: string; plur: boolean }
export function extraireCles(racine?: string): {
  cles: Map<string, SiteCle[]>;
  dynamiques: Array<{ fichier: string; ligne: number; texte: string }>;
};
export function trous(s: string): string[];

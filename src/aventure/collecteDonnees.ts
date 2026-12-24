/**
 * M16 — les points de collecte de la ville (contrat `docs/m16/01_CHASSE_ET_TECHNIQUES.md` §2, fiche C1 à C5) : DONNÉES
 * pures, sans dépendance à la logique de l'aventure (qui les lit). Dix points, deux par chapitre de la trame (I à V),
 * répartis sur les six quartiers de la ville en rangs. Depuis M19 (ADR 053), chaque carte a son gardien : elle se gagne
 * en duel (les points libres et les rumeurs de C3 n'existent plus). Places choisies sur la géométrie réelle des quartiers
 * (`tools/m16-points-sonde.ts` : praticables, accessibles depuis l'arrivée, hors des zones d'interaction, loin des places
 * des personnages ; vérifiées par `test/m16.test.ts`).
 */
import type { Facing } from '../ville/monde';
import type { IlotId } from '../ville/ilots';
import { tr } from '../i18n';

export type ChapitreTrame = 'I' | 'II' | 'III' | 'IV' | 'V';

export interface Gardien {
  /** Apparence d'un PNJ de la ville (`pnj-<gabarit>-<graine>`, feuilles recolorées par graine : aucune image nouvelle). */
  apparence: string;
  nom: string;
  at: { x: number; z: number };
  facing: Facing;
  /** Ce qu'il dit quand on approche de sa carte. */
  ligne: string;
}

export interface PointCollecte {
  id: string;
  ilot: IlotId;
  at: { x: number; z: number };
  /** Chapitre à partir duquel le point s'allume (il reste allumé ensuite tant qu'on ne l'a pas ramassé). */
  chapitre: ChapitreTrame;
  /** Où la carte a été trouvée (carton de la découverte, Collection). */
  lieu: string;
  /** La piste qu'en donne une rumeur (passants « ? »). */
  piste: string;
  gardien: Gardien;
}

export const POINTS_COLLECTE: readonly PointCollecte[] = [
  { id: 'quai-caisses', ilot: 'quai', at: { x: 7, z: 1 }, chapitre: 'I', lieu: tr('entre les caisses du Quai'),
    piste: tr('« Un docker jure avoir vu une carte briller entre les caisses, au bout du Quai. »'),
    gardien: { apparence: 'pnj-docker-81', nom: tr('un docker du Quai'), at: { x: 8.2, z: 1 }, facing: 'gauche', ligne: tr('« Coincée entre deux caisses, qu’elle était. Une partie, et tu l’emportes. »') } },
  { id: 'quai-chapelle', ilot: 'quai', at: { x: -8, z: -40 }, chapitre: 'I', lieu: tr('derrière la cour de la Chapelle'),
    piste: tr('« On raconte qu’une carte dort derrière la cour de la Chapelle, tout en haut du Quai. »'),
    gardien: { apparence: 'pnj-marchande-82', nom: tr('une marchande de cierges'), at: { x: -6.8, z: -40 }, facing: 'gauche', ligne: tr('« Ramassée derrière la cour. Elle te plaît ? Alors joue. »') } },
  { id: 'parvis-tableau', ilot: 'parvis', at: { x: 2, z: -14.2 }, chapitre: 'II', lieu: tr('près de la placette du Tableau'),
    piste: tr('« Une joueuse garde une carte près de la placette du Tableau, au Parvis. Elle ne la cède qu’à qui la bat. »'),
    gardien: { apparence: 'pnj-joueuse-61', nom: tr('une joueuse du Tableau'), at: { x: 3.2, z: -14.2 }, facing: 'gauche', ligne: tr('« Cette carte ? Je l’ai vue la première. Gagne-la, si tu peux. »') } },
  { id: 'ruelles-porche', ilot: 'ruelles', at: { x: -8, z: -5.2 }, chapitre: 'II', lieu: tr('sous un porche des Ruelles'),
    piste: tr('« Dans les Ruelles, une lueur passe sous un porche, côté ouest. »'),
    gardien: { apparence: 'pnj-commis-83', nom: tr('un commis des Ruelles'), at: { x: -8.9, z: -5.5 }, facing: 'droite', ligne: tr('« Ce porche, c’est le mien. La carte aussi, tant que tu ne m’as pas fait plier. »') } },
  { id: 'cour-angle', ilot: 'cour', at: { x: -15, z: -9 }, chapitre: 'III', lieu: tr('dans l’angle ouest de la Grande Cour'),
    piste: tr('« Il paraît qu’une carte s’est perdue dans l’angle ouest de la Grande Cour, loin de l’estrade. »'),
    gardien: { apparence: 'pnj-joueuse-84', nom: tr('une joueuse de la Grande Cour'), at: { x: -13.8, z: -9 }, facing: 'gauche', ligne: tr('« Personne ne passe par cet angle. Toi, si : voyons si tu joues aussi bien que tu cherches. »') } },
  { id: 'port-filets', ilot: 'port', at: { x: -11, z: -13 }, chapitre: 'III', lieu: tr('repêchée dans les filets du Port'),
    piste: tr('« Au Port, un vieux pêcheur veille sur une carte repêchée. Il ne la donne qu’à qui le bat aux cartes. »'),
    gardien: { apparence: 'pnj-docker-62', nom: tr('un vieux pêcheur'), at: { x: -12.1, z: -13 }, facing: 'droite', ligne: tr('« Repêchée cette nuit, celle-là. Elle ira à qui me bat, pas à qui la demande. »') } },
  { id: 'haute-astronomes', ilot: 'haute', at: { x: 0, z: -17 }, chapitre: 'IV', lieu: tr('dans la rue des Astronomes'),
    piste: tr('« Une carte scintille dans la Ville haute, au milieu de la rue des Astronomes. »'),
    gardien: { apparence: 'pnj-marchande-85', nom: tr('une marchande d’almanachs'), at: { x: 1.2, z: -17 }, facing: 'gauche', ligne: tr('« Les astres me l’ont confiée. Pour la reprendre, il faudra jouer. »') } },
  { id: 'quai-chantier', ilot: 'quai', at: { x: 15, z: -13 }, chapitre: 'IV', lieu: tr('au bord du Chantier'),
    piste: tr('« Un commis du Chantier a trouvé une carte sur le Quai, côté est. Il veut un duel pour la rendre. »'),
    gardien: { apparence: 'pnj-commis-63', nom: tr('un commis du Chantier'), at: { x: 16.2, z: -13 }, facing: 'gauche', ligne: tr('« Trouvée, gardée. Une partie, et elle est à toi si tu gagnes. »') } },
  { id: 'ruelles-fond', ilot: 'ruelles', at: { x: 7, z: -38.2 }, chapitre: 'V', lieu: tr('au fond de la dernière ruelle'),
    piste: tr('« On dit que la dernière ruelle cache une carte, tout au fond, là où plus personne ne passe. »'),
    gardien: { apparence: 'pnj-docker-86', nom: tr('un docker de la dernière ruelle'), at: { x: 8.2, z: -38.2 }, facing: 'gauche', ligne: tr('« Tout au fond, ici, on ne donne rien : on joue. »') } },
  { id: 'parvis-arene', ilot: 'parvis', at: { x: -6, z: -45.2 }, chapitre: 'V', lieu: tr('au pied de l’arène'),
    piste: tr('« Au pied de l’arène, sur le Parvis, une carte attend le champion qui passera. »'),
    gardien: { apparence: 'pnj-joueuse-87', nom: tr('une joueuse du pied de l’arène'), at: { x: -4.8, z: -45.2 }, facing: 'gauche', ligne: tr('« Au pied de l’arène, une carte se mérite. Assieds-toi. »') } },
];

export const pointCollecte = (id: string): PointCollecte | undefined => POINTS_COLLECTE.find((p) => p.id === id);

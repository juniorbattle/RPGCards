/**
 * Dictionnaire anglais : texte français (clé) vers anglais (passe 241). Un fichier JSON par zone du jeu (outil :
 * `tools/i18n-extraire.mjs`, qui répartit les clés et fusionne les traductions) ; réunis ici, chargés seulement en anglais.
 */
import type { Dico } from '../index';
import aventure from './aventure.json';
import aventureEcrans from './aventure-ecrans.json';
import cartes from './cartes.json';
import duel from './duel.json';
import interfaceJeu from './interface.json';
import lecons from './lecons.json';
import recit from './recit.json';
import regles from './regles.json';
import ville from './ville.json';

export const DICO_EN: Dico = { ...cartes, ...regles, ...duel, ...interfaceJeu, ...lecons, ...aventure, ...aventureEcrans, ...recit, ...ville };

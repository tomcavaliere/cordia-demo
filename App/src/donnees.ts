import type { Besoin, Passage, Store } from './types.ts'
import { ajouterJours } from './jours.ts'

/** La démo se joue pendant l'été du pilote. */
export const PREMIER_JOUR = '2027-07-07'

/** Données fictives, calculées à partir du jour donné. */
export function donneesDemo(jour: string): Store {
  const j = (n: number) => ajouterJours(jour, n)

  const passage = (id: string, userId: string, refugeId: string, dans: number, personnes: number, plus: Partial<Passage> = {}): Passage => ({
    id, userId, refugeId, jour: j(dans), personnes, porteur: false, confirme: false, annule: false, ...plus,
  })
  const besoin = (
    id: string, refugeId: string, commerceId: string, produit: string, quantite: string, poids: number,
    [publie, limite]: [number, number], plus: Partial<Besoin> = {},
  ): Besoin => ({
    id, refugeId, commerceId, produit, quantite, poids, publieLe: j(publie), limite: j(limite), statut: 'valider', ...plus,
  })

  return {
    jour,
    premierJour: jour,
    // Refuges fictifs, posés à un endroit du massif qui a à peu près cette altitude.
    refuges: [
      { id: 'lac-noir', nom: 'Refuge du Lac Noir', massif: 'Belledonne', altitude: 2150, latitude: 45.125, longitude: 5.91 },
      { id: 'combe-grise', nom: 'Refuge de la Combe Grise', massif: 'Belledonne', altitude: 1980, latitude: 45.305, longitude: 6.11 },
      { id: 'hauts-paturages', nom: 'Refuge des Hauts Pâturages', massif: 'Chartreuse', altitude: 1720, latitude: 45.385, longitude: 5.81 },
      { id: 'aiguille-rousse', nom: 'Refuge de l’Aiguille Rousse', massif: 'Écrins', altitude: 2560, latitude: 44.98, longitude: 6.375 },
      { id: 'vallon-clair', nom: 'Refuge du Vallon Clair', massif: 'Écrins', altitude: 2290, latitude: 44.785, longitude: 6.17 },
      { id: 'col-des-marmottes', nom: 'Refuge du Col des Marmottes', massif: 'Vanoise', altitude: 2480, latitude: 45.24, longitude: 6.655 },
      { id: 'dent-grise', nom: 'Refuge de la Dent Grise', massif: 'Vanoise', altitude: 2390, latitude: 45.445, longitude: 6.83 },
    ],
    // Commerces fictifs, posés dans un bourg proche des refuges qu'ils fournissent.
    commerces: [
      { id: 'boulangerie', nom: 'Boulangerie du village', refugeIds: ['lac-noir', 'combe-grise'], latitude: 45.3, longitude: 5.99 },
      { id: 'epicerie', nom: 'Épicerie de la vallée', refugeIds: ['lac-noir', 'combe-grise', 'hauts-paturages'], latitude: 45.358, longitude: 5.95 },
      { id: 'magasin', nom: 'Magasin du bourg', refugeIds: ['aiguille-rousse', 'vallon-clair', 'col-des-marmottes', 'dent-grise'], latitude: 45.166, longitude: 6.43 },
    ],
    users: [
      { id: 'marion', nom: 'Marion Faure', email: 'marion@lac-noir.demo', role: 'gardien', refugeId: 'lac-noir' },
      { id: 'boulangerie', nom: 'Boulangerie du village', email: 'contact@boulangerie.demo', role: 'commercant', commerceId: 'boulangerie' },
      { id: 'lea', nom: 'Léa Martin', email: 'lea@randonnee.demo', role: 'randonneur' },
      { id: 'epicerie', nom: 'Épicerie de la vallée', email: 'contact@epicerie.demo', role: 'commercant', commerceId: 'epicerie' },
      { id: 'paul', nom: 'Paul Girard', email: 'paul@aiguille-rousse.demo', role: 'gardien', refugeId: 'aiguille-rousse' },
      { id: 'magasin', nom: 'Magasin du bourg', email: 'contact@magasin.demo', role: 'commercant', commerceId: 'magasin' },
      { id: 'claire', nom: 'Claire Vidal', email: 'claire@combe-grise.demo', role: 'gardien', refugeId: 'combe-grise' },
      { id: 'denis', nom: 'Denis Perrin', email: 'denis@hauts-paturages.demo', role: 'gardien', refugeId: 'hauts-paturages' },
      { id: 'sophie', nom: 'Sophie Lacroix', email: 'sophie@vallon-clair.demo', role: 'gardien', refugeId: 'vallon-clair' },
      // Autres randonneurs, présents dans les données mais pas proposés à la connexion.
      { id: 'hugo', nom: 'Hugo Bernard', email: 'hugo@randonnee.demo', role: 'randonneur' },
      { id: 'nina', nom: 'Nina Roche', email: 'nina@randonnee.demo', role: 'randonneur' },
      { id: 'karim', nom: 'Karim Blanc', email: 'karim@randonnee.demo', role: 'randonneur' },
      { id: 'ines', nom: 'Inès Morel', email: 'ines@randonnee.demo', role: 'randonneur' },
    ],
    besoins: [
      besoin('noix', 'lac-noir', 'boulangerie', 'Biscuits aux noix', '4 paquets', 1.2, [-1, 8]),
      besoin('sarrasin', 'lac-noir', 'epicerie', 'Farine de sarrasin', '3 kg', 3, [0, 10]),
      besoin('cafe', 'lac-noir', 'epicerie', 'Café moulu', '6 paquets', 1.5, [-3, 7], { statut: 'disponible', prix: 2340 }),
      besoin('lentilles', 'lac-noir', 'epicerie', 'Lentilles', '4 sachets', 2, [-2, 9], { statut: 'disponible', prix: 780 }),
      besoin('pates', 'lac-noir', 'epicerie', 'Pâtes', '5 paquets', 2.5, [-4, 5], { statut: 'pris', prix: 925, passageId: 'p-lea' }),
      besoin('croissants', 'lac-noir', 'boulangerie', 'Croissants', '20 pièces', 1.4, [-5, 6], { statut: 'pris', prix: 2400, passageId: 'p-hugo' }),
      besoin('pain', 'lac-noir', 'boulangerie', 'Pain de campagne', '3 pièces', 3, [-6, 2], { statut: 'montee', prix: 1560, passageId: 'p-nina', retireLe: j(0) }),
      besoin('confiture', 'lac-noir', 'epicerie', 'Confiture de myrtilles', '4 pots', 1.6, [-9, 0], { statut: 'livre', prix: 1880, passageId: 'p-lea-avant', retireLe: j(-2), livreLe: j(-2) }),
      besoin('miel', 'lac-noir', 'epicerie', 'Miel de montagne', '4 pots', 2.2, [-28, -18], { statut: 'livre', prix: 3200, passageId: 'p-karim-juin', retireLe: j(-20), livreLe: j(-20) }),
      besoin('pain-epices', 'lac-noir', 'boulangerie', 'Pain d’épices', '3 pièces', 1.5, [-27, -18], { statut: 'livre', prix: 1950, passageId: 'p-karim-juin', retireLe: j(-20), livreLe: j(-20) }),
      besoin('huile', 'lac-noir', 'epicerie', 'Huile de noix', '2 bouteilles', 1.8, [-4, 6], { statut: 'indisponible' }),
      besoin('soupe', 'combe-grise', 'epicerie', 'Soupe en brique', '6 briques', 6, [-2, 8], { statut: 'disponible', prix: 1410 }),
      besoin('riz', 'hauts-paturages', 'epicerie', 'Riz', '3 kg', 3, [-1, 12], { statut: 'disponible', prix: 960 }),
      besoin('chocolat', 'aiguille-rousse', 'magasin', 'Chocolat en poudre', '2 boîtes', 1.6, [0, 9]),
      besoin('tomates', 'aiguille-rousse', 'magasin', 'Tomates en conserve', '8 boîtes', 3.4, [-3, 10], { statut: 'disponible', prix: 1240 }),
      besoin('the', 'vallon-clair', 'magasin', 'Thé noir', '5 boîtes', 0.8, [-2, 11], { statut: 'disponible', prix: 1650 }),
    ],
    passages: [
      passage('p-karim-juin', 'karim', 'lac-noir', -20, 2, { porteur: true, confirme: true }),
      passage('p-lea-avant', 'lea', 'lac-noir', -2, 2, { porteur: true, confirme: true }),
      passage('p-nina', 'nina', 'lac-noir', 0, 2, { porteur: true, confirme: true }),
      passage('p-hugo', 'hugo', 'lac-noir', 1, 1, { porteur: true, rappelLe: j(-1) }),
      passage('p-lea', 'lea', 'lac-noir', 2, 2, { porteur: true, rappelLe: jour }),
      passage('p-karim', 'karim', 'lac-noir', 4, 3),
      passage('p-lea-apres', 'lea', 'lac-noir', 6, 4),
      passage('p-ines', 'ines', 'lac-noir', 9, 2),
      passage('p-karim-combe', 'karim', 'combe-grise', 3, 2),
      passage('p-ines-aiguille', 'ines', 'aiguille-rousse', 5, 2),
      passage('p-nina-hauts', 'nina', 'hauts-paturages', 7, 1),
    ],
    notifications: [
      { id: 'notif-lea', type: 'rappel', userId: 'lea', refugeId: 'lac-noir', passageId: 'p-lea', jour, lue: false },
      { id: 'notif-cafe', type: 'dispo', userId: 'lea', refugeId: 'lac-noir', besoinId: 'cafe', jour: j(-2), lue: true },
      { id: 'notif-hugo', type: 'rappel', userId: 'hugo', refugeId: 'lac-noir', passageId: 'p-hugo', jour: j(-1), lue: false },
    ],
  }
}

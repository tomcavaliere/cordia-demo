import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as r from '../src/regles.ts'
import { donneesDemo } from '../src/donnees.ts'
import { ajouterJours } from '../src/jours.ts'
import type { Store } from '../src/types.ts'

const J = '2027-07-05'
const j = (n: number) => ajouterJours(J, n)

function base(): Store {
  return {
    jour: J,
    jourReel: J,
    refuges: [
      { id: 'lac', nom: 'Refuge du Lac', massif: 'Belledonne', altitude: 2000, latitude: 45, longitude: 6.12 },
      { id: 'col', nom: 'Refuge du Col', massif: 'Vanoise', altitude: 2400, latitude: 45.1, longitude: 6 },
    ],
    commerces: [{ id: 'epicerie', nom: 'Épicerie', refugeIds: ['lac'] }],
    users: [
      { id: 'g', nom: 'Gardien', email: 'g@x.demo', role: 'gardien', refugeId: 'lac' },
      { id: 'c', nom: 'Épicerie', email: 'c@x.demo', role: 'commercant', commerceId: 'epicerie' },
      { id: 'lea', nom: 'Léa', email: 'lea@x.demo', role: 'randonneur' },
      { id: 'hugo', nom: 'Hugo', email: 'hugo@x.demo', role: 'randonneur' },
    ],
    besoins: [],
    passages: [],
    notifications: [],
  }
}

const farine = { refugeId: 'lac', commerceId: 'epicerie', produit: 'Farine', quantite: '2 kg', poids: 2, limite: j(10) }
const publie = (s = base(), plus = {}) => {
  const n = r.publier(s, { ...farine, ...plus })
  return { s: n, id: n.besoins.at(-1)!.id }
}
const disponible = (s = base(), plus = {}) => {
  const p = publie(s, plus)
  return { s: r.valider(p.s, p.id, 450), id: p.id }
}
const annonce = (s: Store, userId: string, dans: number, besoinIds: string[] = [], personnes = 1) =>
  r.annoncer(s, { userId, refugeId: 'lac', jour: j(dans), personnes, besoinIds })
const avancer = (s: Store, n: number) => Array.from({ length: n }).reduce<Store>((x) => r.jourSuivant(x), s)
const besoin = (s: Store, id: string) => s.besoins.find((b) => b.id === id)!
const notifs = (s: Store, userId: string, type: string) => s.notifications.filter((n) => n.userId === userId && n.type === type)

test('un besoin publié attend la validation du commerçant', () => {
  const { s, id } = publie()
  assert.equal(besoin(s, id).statut, 'valider')
  assert.equal(besoin(s, id).publieLe, J)
})

test('un panier va jusqu’à « livré »', () => {
  let { s, id } = disponible()
  assert.equal(besoin(s, id).statut, 'disponible')
  assert.equal(besoin(s, id).prix, 450)
  s = annonce(s, 'lea', 1, [id])
  assert.equal(besoin(s, id).statut, 'pris')
  s = r.confirmerRetrait(s, id)
  assert.equal(besoin(s, id).statut, 'montee')
  s = r.confirmerReception(s, id)
  assert.equal(besoin(s, id).statut, 'livre')
  assert.equal(besoin(s, id).livreLe, J)
})

test('les actions ne modifient pas l’état reçu', () => {
  const { s, id } = publie()
  r.valider(s, id, 450)
  assert.equal(besoin(s, id).statut, 'valider')
})

test('une action hors de son étape ne change rien', () => {
  const { s, id } = publie()
  assert.equal(besoin(r.confirmerRetrait(s, id), id).statut, 'valider')
  assert.equal(besoin(r.confirmerReception(s, id), id).statut, 'valider')
})

test('un produit refusé devient indisponible puis peut quitter la liste', () => {
  const p = publie()
  let s = r.refuser(p.s, p.id)
  assert.equal(besoin(s, p.id).statut, 'indisponible')
  s = r.retirerDeLaListe(s, p.id)
  assert.equal(besoin(s, p.id).masque, true)
})

test('un produit pris en charge ne peut pas être retiré de la liste', () => {
  const d = disponible()
  const s = r.retirerDeLaListe(annonce(d.s, 'lea', 1, [d.id]), d.id)
  assert.ok(!besoin(s, d.id).masque)
})

test('un produit pris par un randonneur ne peut pas être repris par un autre', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 1, [d.id])
  const porteur = besoin(s, d.id).passageId
  s = annonce(s, 'hugo', 1, [d.id])
  assert.equal(besoin(s, d.id).passageId, porteur)
})

test('un produit ne peut pas être pris pour un passage après sa date limite', () => {
  const d = disponible(base(), { limite: j(3) })
  assert.equal(besoin(annonce(d.s, 'lea', 4, [d.id]), d.id).statut, 'disponible')
})

test('la facture compte les retraits du mois, avec un sous-total par commerce', () => {
  const a = disponible()
  const b = disponible(a.s)
  let s = annonce(b.s, 'lea', 1, [a.id, b.id])
  assert.equal(r.facture(s, 'lac').total, 0)
  s = r.confirmerRetrait(s, a.id)
  const f = r.facture(s, 'lac')
  assert.equal(f.total, 450)
  assert.deepEqual(f.parCommerce, [{ commerceId: 'epicerie', total: 450 }])
  assert.equal(r.facture({ ...s, jour: '2027-08-01' }, 'lac').total, 0)
})

test('un produit non arrivé reste dans la facture', () => {
  const d = disponible()
  let s = r.confirmerRetrait(annonce(d.s, 'lea', 1, [d.id]), d.id)
  s = r.signalerNonArrive(s, d.id)
  assert.equal(besoin(s, d.id).statut, 'perdu')
  assert.equal(r.facture(s, 'lac').total, 450)
  assert.equal(r.facture(s, 'lac').aRembourser, 450)
})

test('un engagement à moins de 2 jours est confirmé d’office, sinon non', () => {
  const d = disponible()
  assert.equal(annonce(d.s, 'lea', 1, [d.id]).passages[0].confirme, true)
  assert.equal(annonce(d.s, 'lea', 2, [d.id]).passages[0].confirme, false)
})

test('le rappel arrive à J-2, une seule fois', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 4, [d.id])
  s = avancer(s, 1)
  assert.equal(notifs(s, 'lea', 'rappel').length, 0)
  s = avancer(s, 1)
  assert.equal(notifs(s, 'lea', 'rappel').length, 1)
  s = avancer(s, 1)
  assert.equal(notifs(s, 'lea', 'rappel').length, 1)
})

test('un passage sans produit ne reçoit ni rappel ni annulation', () => {
  const s = avancer(annonce(base(), 'lea', 3), 3)
  assert.equal(s.notifications.length, 0)
  assert.equal(s.passages[0].annule, false)
})

test('sans confirmation, l’engagement est annulé le jour J et les autres sont prévenus', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 3, [d.id])
  s = annonce(s, 'hugo', 6)
  s = avancer(s, 2)
  assert.equal(besoin(s, d.id).statut, 'pris')
  s = avancer(s, 1)
  assert.equal(besoin(s, d.id).statut, 'disponible')
  assert.equal(s.passages[0].annule, true)
  assert.equal(notifs(s, 'lea', 'annule').length, 1)
  assert.equal(notifs(s, 'lea', 'dispo').length, 0)
  assert.equal(notifs(s, 'hugo', 'dispo').length, 1)
})

test('un engagement confirmé n’est pas annulé le jour J', () => {
  const d = disponible()
  let s = avancer(annonce(d.s, 'lea', 3, [d.id]), 1)
  s = avancer(r.confirmer(s, s.passages[0].id), 2)
  assert.equal(besoin(s, d.id).statut, 'pris')
})

test('après le retrait, il n’y a plus rien à confirmer', () => {
  const d = disponible()
  let s = r.confirmerRetrait(annonce(d.s, 'lea', 4, [d.id]), d.id)
  s = avancer(s, 4)
  assert.equal(notifs(s, 'lea', 'rappel').length, 0)
  assert.equal(s.passages[0].annule, false)
})

test('un produit confirmé mais jamais retiré redevient disponible après le passage', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 1, [d.id])
  s = avancer(s, 1)
  assert.equal(besoin(s, d.id).statut, 'pris')
  s = avancer(s, 1)
  assert.equal(besoin(s, d.id).statut, 'disponible')
  assert.equal(besoin(s, d.id).passageId, undefined)
})

test('un nouveau produit prévient une fois ceux qui passent avant la date limite', () => {
  let s = annonce(base(), 'lea', 2)
  s = annonce(s, 'lea', 5)
  s = annonce(s, 'hugo', 11)
  const d = disponible(s)
  assert.equal(notifs(d.s, 'lea', 'dispo').length, 1)
  assert.equal(notifs(d.s, 'hugo', 'dispo').length, 0)
})

test('un produit dont la date limite est passée n’est plus proposé, et le gardien peut l’enlever', () => {
  const d = disponible(base(), { limite: j(1) })
  assert.equal(r.aMonter(d.s, 'lac').length, 1)
  let s = avancer(d.s, 2)
  assert.equal(r.aMonter(s, 'lac').length, 0)
  s = r.retirerDeLaListe(s, d.id)
  assert.equal(besoin(s, d.id).masque, true)
})

test('une deuxième annonce le même jour complète le passage', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 3, [], 2)
  s = annonce(s, 'lea', 3, [d.id], 3)
  assert.equal(s.passages.length, 1)
  assert.equal(r.personnesLe(s, 'lac', j(3)), 3)
  assert.equal(s.passages[0].porteur, true)
})

test('renoncer à un passage libère les produits et ne laisse pas de trace', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 1, [d.id])
  s = r.renoncer(s, s.passages[0].id)
  assert.equal(besoin(s, d.id).statut, 'disponible')
  assert.equal(s.passages.length, 0)
})

test('renoncer à un seul produit garde le passage, sans nom s’il ne porte plus rien', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 1, [d.id])
  s = r.renoncer(s, s.passages[0].id, d.id)
  assert.equal(besoin(s, d.id).statut, 'disponible')
  assert.equal(s.passages.length, 1)
  assert.equal(s.passages[0].porteur, false)
})

test('renoncer après un retrait partiel ne libère que les produits non retirés', () => {
  const a = disponible()
  const b = disponible(a.s)
  let s = r.confirmerRetrait(annonce(b.s, 'lea', 1, [a.id, b.id]), a.id)
  s = r.renoncer(s, s.passages[0].id)
  assert.equal(besoin(s, a.id).statut, 'montee')
  assert.equal(besoin(s, b.id).statut, 'disponible')
  assert.equal(s.passages.length, 1)
})

test('le nombre de personnes exclut les passages annulés', () => {
  const d = disponible()
  let s = annonce(d.s, 'lea', 3, [d.id], 4)
  s = annonce(s, 'hugo', 3, [], 2)
  assert.equal(r.personnesLe(s, 'lac', j(3)), 6)
  assert.equal(r.personnesLe(avancer(s, 3), 'lac', j(3)), 2)
})

test('revenir à aujourd’hui garde les événements passés', () => {
  const d = disponible()
  const s = r.revenir(avancer(annonce(d.s, 'lea', 3, [d.id]), 3))
  assert.equal(s.jour, J)
  assert.equal(s.passages[0].annule, true)
})

test('le bilan du gardien et du randonneur compte les produits livrés', () => {
  const d = disponible()
  const s = r.confirmerReception(r.confirmerRetrait(annonce(d.s, 'lea', 1, [d.id]), d.id), d.id)
  assert.deepEqual(r.bilanLivraisons(s, s.users[0]), { produits: 1, poids: 2 })
  assert.deepEqual(r.bilanLivraisons(s, s.users[2]), { produits: 1, poids: 2 })
  assert.deepEqual(r.bilanLivraisons(s, s.users[3]), { produits: 0, poids: 0 })
})

test('le taux de réussite compte les refus et les dates dépassées comme des échecs', () => {
  const a = disponible()
  const b = publie(a.s)
  const c = disponible(b.s, { limite: J })
  const e = publie(c.s)
  let s = r.confirmerRetrait(annonce(e.s, 'lea', 1, [a.id]), a.id)
  s = avancer(r.refuser(s, b.id), 1)
  assert.deepEqual(r.bilanCommerce(s, 'epicerie'), { recues: 4, retirees: 1, enCours: 1, taux: 33 })
  assert.equal(r.bilanCommerce(base(), 'epicerie').taux, null)
})

test('le prix accepte la virgule et refuse le reste', () => {
  assert.equal(r.lirePrix('12,50'), 1250)
  assert.equal(r.lirePrix(' 8 € '), 800)
  assert.equal(r.lirePrix('4.05'), 405)
  for (const faux of ['', 'abc', '-3', '0', '1,234']) assert.equal(r.lirePrix(faux), null, faux)
})

test('lire les notifications les marque pour ce randonneur seulement', () => {
  let s = annonce(annonce(base(), 'lea', 2), 'hugo', 2)
  s = r.marquerLues(disponible(s).s, 'lea')
  assert.equal(notifs(s, 'lea', 'dispo')[0].lue, true)
  assert.equal(notifs(s, 'hugo', 'dispo')[0].lue, false)
})

test('créer un compte commerçant crée aussi son commerce', () => {
  const s = r.creerCompte(base(), { role: 'commercant', nom: 'Ana', email: 'ana@x.demo', commerce: 'Fournil', refugeIds: ['col'] })
  const u = s.users.at(-1)!
  assert.deepEqual(s.commerces.find((c) => c.id === u.commerceId), { id: u.commerceId, nom: 'Fournil', refugeIds: ['col'] })
})

test('les données de démo offrent les scénarios prévus', () => {
  let s = donneesDemo(J)
  assert.deepEqual([s.refuges.length, s.commerces.length, s.besoins.length, s.passages.length], [7, 3, 14, 10])
  const lea = s.users.find((u) => u.nom === 'Léa Martin')!
  const hugo = s.users.find((u) => u.nom === 'Hugo Bernard')!
  assert.equal(notifs(s, lea.id, 'rappel').length, 1)
  const aValider = s.besoins.find((b) => b.statut === 'valider' && b.refugeId === 'lac-noir' && b.commerceId === 'boulangerie')!
  assert.ok(notifs(r.valider(s, aValider.id, 900), lea.id, 'dispo').some((n) => n.besoinId === aValider.id))
  const avant = notifs(s, lea.id, 'dispo').length
  s = r.jourSuivant(s)
  assert.equal(notifs(s, hugo.id, 'annule').length, 1)
  assert.equal(notifs(s, lea.id, 'dispo').length, avant + 1)
})

test('le refuge le plus proche tient compte du resserrement des longitudes', () => {
  const { refuges } = base()
  assert.equal(r.plusProche(refuges, { latitude: 45, longitude: 6 }).id, 'lac')
  assert.equal(r.plusProche(refuges, { latitude: 45.2, longitude: 6 }).id, 'col')
})

test('chaque refuge de démo est placé dans les Alpes du Nord', () => {
  for (const { nom, latitude, longitude } of donneesDemo(J).refuges) {
    assert.ok(latitude > 44.7 && latitude < 45.6 && longitude > 5.7 && longitude < 7, nom)
  }
})

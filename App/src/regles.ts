import type { Besoin, Notification, Passage, Position, Refuge, Store, User } from './types.ts'
import { ajouterJours, ecartJours } from './jours.ts'

/* Chaque action reçoit l'état et en rend un nouveau. Une action hors de son étape ne change rien. */

let compteur = 0
const nouvelId = () => `n${++compteur}`

const besoinDe = (s: Store, id: string) => s.besoins.find((b) => b.id === id)
export const produitsDe = (s: Store, passageId: string) => s.besoins.filter((b) => b.passageId === passageId)
const porteurDe = (s: Store, b: Besoin) => s.passages.find((p) => p.id === b.passageId)
const dansLePasse = (s: Store, b: Besoin) => b.limite < s.jour

/** Travaille sur une copie de l'état. */
function changer(s: Store, action: (copie: Store) => void): Store {
  const copie = structuredClone(s)
  action(copie)
  return copie
}

function notifier(s: Store, n: Omit<Notification, 'id' | 'jour' | 'lue'>) {
  s.notifications.unshift({ ...n, id: nouvelId(), jour: s.jour, lue: false })
}

/** Prévient, une fois chacun, les randonneurs qui passent d'ici la date limite. */
function prevenirDisponible(s: Store, b: Besoin, sauf?: string) {
  const concernes = s.passages.filter(
    (p) => p.refugeId === b.refugeId && !p.annule && p.jour >= s.jour && p.jour <= b.limite && p.userId !== sauf,
  )
  for (const userId of new Set(concernes.map((p) => p.userId))) {
    s.notifications = s.notifications.filter((n) => !(n.type === 'dispo' && n.userId === userId && n.besoinId === b.id))
    notifier(s, { type: 'dispo', userId, refugeId: b.refugeId, besoinId: b.id })
  }
}

function liberer(s: Store, b: Besoin) {
  const userId = porteurDe(s, b)?.userId
  b.statut = 'disponible'
  delete b.passageId
  prevenirDisponible(s, b, userId)
}

/* Gardien */

export type NouveauBesoin = Pick<Besoin, 'refugeId' | 'commerceId' | 'produit' | 'quantite' | 'poids' | 'limite'>

export const publier = (s: Store, besoin: NouveauBesoin) =>
  changer(s, (c) => {
    c.besoins.push({ ...besoin, id: nouvelId(), publieLe: c.jour, statut: 'valider' })
  })

export const peutQuitterLaListe = (s: Store, b: Besoin) =>
  b.statut === 'indisponible' || ((b.statut === 'valider' || b.statut === 'disponible') && dansLePasse(s, b))

export const retirerDeLaListe = (s: Store, id: string) =>
  changer(s, (c) => {
    const b = besoinDe(c, id)
    if (b && peutQuitterLaListe(c, b)) b.masque = true
  })

export const confirmerReception = (s: Store, id: string) =>
  changer(s, (c) => {
    const b = besoinDe(c, id)
    if (b?.statut !== 'montee') return
    b.statut = 'livre'
    b.livreLe = c.jour
  })

export const signalerNonArrive = (s: Store, id: string) =>
  changer(s, (c) => {
    const b = besoinDe(c, id)
    if (b?.statut === 'montee') b.statut = 'perdu'
  })

/* Commerçant */

export const valider = (s: Store, id: string, prix: number) =>
  changer(s, (c) => {
    const b = besoinDe(c, id)
    if (b?.statut !== 'valider') return
    b.statut = 'disponible'
    b.prix = prix
    prevenirDisponible(c, b)
  })

export const refuser = (s: Store, id: string) =>
  changer(s, (c) => {
    const b = besoinDe(c, id)
    if (b?.statut === 'valider') b.statut = 'indisponible'
  })

export const confirmerRetrait = (s: Store, id: string) =>
  changer(s, (c) => {
    const b = besoinDe(c, id)
    if (b?.statut !== 'pris') return
    b.statut = 'montee'
    b.retireLe = c.jour
    porteurDe(c, b)!.confirme = true
  })

/* Randonneur */

export type Annonce = { userId: string; refugeId: string; jour: string; personnes: number; besoinIds: string[] }

export const passageDuJour = (s: Store, userId: string, refugeId: string, jour: string) =>
  s.passages.find((p) => p.userId === userId && p.refugeId === refugeId && p.jour === jour && !p.annule)

export const annoncer = (s: Store, a: Annonce) =>
  changer(s, (c) => {
    let p = passageDuJour(c, a.userId, a.refugeId, a.jour)
    if (p) p.personnes = a.personnes
    else {
      const { userId, refugeId, jour, personnes } = a
      p = { id: nouvelId(), userId, refugeId, jour, personnes, porteur: false, confirme: false, annule: false }
      c.passages.push(p)
    }
    const produits = aMonter(c, a.refugeId).filter((b) => a.besoinIds.includes(b.id) && b.limite >= a.jour)
    for (const b of produits) {
      b.statut = 'pris'
      b.passageId = p.id
    }
    if (produits.length) {
      p.porteur = true
      if (ecartJours(c.jour, p.jour) < 2) p.confirme = true
    }
  })

const enAttente = (s: Store, p: Passage) =>
  !p.annule && !p.confirme && produitsDe(s, p.id).some((b) => b.statut === 'pris')

/** Le randonneur peut confirmer à partir de J-2. */
export const aConfirmer = (s: Store, p: Passage) => enAttente(s, p) && ecartJours(s.jour, p.jour) <= 2

export const confirmer = (s: Store, passageId: string) =>
  changer(s, (c) => {
    const p = c.passages.find((x) => x.id === passageId)
    if (p && !p.annule) p.confirme = true
  })

/** Renonce à un produit, ou à tout le passage. Les produits déjà retirés restent au randonneur. */
export const renoncer = (s: Store, passageId: string, besoinId?: string) =>
  changer(s, (c) => {
    const p = c.passages.find((x) => x.id === passageId)
    if (!p) return
    for (const b of produitsDe(c, p.id)) if (b.statut === 'pris' && (!besoinId || b.id === besoinId)) liberer(c, b)
    p.porteur = produitsDe(c, p.id).length > 0
    if (!besoinId && !p.porteur) c.passages = c.passages.filter((x) => x !== p)
  })

export const marquerLues = (s: Store, userId: string) =>
  changer(s, (c) => {
    for (const n of c.notifications) if (n.userId === userId) n.lue = true
  })

/* Jour simulé */

/** Rappels à J-2, annulations au jour J, produits jamais retirés remis à disposition. */
export const planifier = (s: Store) =>
  changer(s, (c) => {
    for (const p of c.passages) {
      const pris = produitsDe(c, p.id).filter((b) => b.statut === 'pris')
      const ecart = ecartJours(c.jour, p.jour)
      const { userId, refugeId } = p
      if (enAttente(c, p) && ecart <= 0) {
        p.annule = true
        pris.forEach((b) => liberer(c, b))
        notifier(c, { type: 'annule', userId, refugeId, passageId: p.id })
      } else if (enAttente(c, p) && ecart <= 2 && !p.rappelLe) {
        p.rappelLe = c.jour
        notifier(c, { type: 'rappel', userId, refugeId, passageId: p.id })
      } else if (ecart < 0) pris.forEach((b) => liberer(c, b))
    }
  })

export const jourSuivant = (s: Store) => planifier({ ...s, jour: ajouterJours(s.jour, 1) })
export const revenir = (s: Store): Store => ({ ...s, jour: s.jourReel })

/* Comptes */

export type NouveauCompte = { nom: string; email: string } & (
  | { role: 'gardien'; refugeId: string }
  | { role: 'commercant'; commerce: string; refugeIds: string[] }
  | { role: 'randonneur' }
)

export const creerCompte = (s: Store, compte: NouveauCompte) =>
  changer(s, (c) => {
    const user: User = { id: nouvelId(), nom: compte.nom, email: compte.email, role: compte.role }
    if (compte.role === 'gardien') user.refugeId = compte.refugeId
    if (compte.role === 'commercant') {
      user.commerceId = nouvelId()
      c.commerces.push({ id: user.commerceId, nom: compte.commerce, refugeIds: compte.refugeIds })
    }
    c.users.push(user)
  })

/* Lectures */

export const aMonter = (s: Store, refugeId: string) =>
  s.besoins.filter((b) => b.refugeId === refugeId && b.statut === 'disponible' && !dansLePasse(s, b))

export const personnesLe = (s: Store, refugeId: string, jour: string) =>
  s.passages.filter((p) => p.refugeId === refugeId && p.jour === jour && !p.annule).reduce((t, p) => t + p.personnes, 0)

/** Refuge le plus proche à vol d'oiseau (formule de haversine, sans le rayon terrestre). */
export function plusProche(refuges: Refuge[], p: Position) {
  const rad = (degres: number) => (degres * Math.PI) / 180
  const ecart = (r: Refuge) =>
    Math.sin(rad(r.latitude - p.latitude) / 2) ** 2 +
    Math.cos(rad(p.latitude)) * Math.cos(rad(r.latitude)) * Math.sin(rad(r.longitude - p.longitude) / 2) ** 2
  return refuges.reduce((a, b) => (ecart(b) < ecart(a) ? b : a))
}

const somme = (besoins: Besoin[]) => besoins.reduce((t, b) => t + (b.prix ?? 0), 0)

export function facture(s: Store, refugeId: string) {
  const lignes = s.besoins
    .filter((b) => b.refugeId === refugeId && b.retireLe?.slice(0, 7) === s.jour.slice(0, 7))
    .sort((a, b) => a.retireLe!.localeCompare(b.retireLe!))
  return {
    lignes,
    parCommerce: [...new Set(lignes.map((b) => b.commerceId))].map((commerceId) => ({
      commerceId,
      total: somme(lignes.filter((b) => b.commerceId === commerceId)),
    })),
    total: somme(lignes),
    aRembourser: somme(lignes.filter((b) => b.statut === 'perdu')),
  }
}

export function bilanLivraisons(s: Store, user: User) {
  const livres = s.besoins.filter(
    (b) =>
      b.statut === 'livre' &&
      (user.role === 'gardien' ? b.refugeId === user.refugeId : porteurDe(s, b)?.userId === user.id),
  )
  return { produits: livres.length, poids: livres.reduce((t, b) => t + b.poids, 0) }
}

export function bilanCommerce(s: Store, commerceId: string) {
  const recues = s.besoins.filter((b) => b.commerceId === commerceId)
  const retirees = recues.filter((b) => b.retireLe).length
  const echecs = recues.filter((b) => !b.retireLe && (b.statut === 'indisponible' || dansLePasse(s, b))).length
  const finies = retirees + echecs
  return {
    recues: recues.length,
    retirees,
    enCours: recues.length - finies,
    taux: finies ? Math.round((100 * retirees) / finies) : null,
  }
}

/** « 12,50 » → 1250 centimes ; null si le texte n'est pas un prix positif. */
export function lirePrix(texte: string) {
  const m = texte.replace(/[\s€]/g, '').match(/^(\d+)(?:[.,](\d{1,2}))?$/)
  const centimes = m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : 0
  return centimes || null
}

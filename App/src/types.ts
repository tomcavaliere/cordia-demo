export type Role = 'gardien' | 'commercant' | 'randonneur'
export type Statut = 'valider' | 'disponible' | 'pris' | 'montee' | 'livre' | 'indisponible' | 'perdu'

export type Page = { nom: string; refugeId?: string; jour?: string }

export type Position = { latitude: number; longitude: number }
export type Refuge = Position & { id: string; nom: string; massif: string; altitude: number }
/** Un commerce créé pendant la démo n'a pas de position. */
export type Commerce = Partial<Position> & { id: string; nom: string; refugeIds: string[] }

export type User = {
  id: string
  nom: string
  email: string
  role: Role
  refugeId?: string
  commerceId?: string
}

export type Besoin = {
  id: string
  refugeId: string
  commerceId: string
  produit: string
  quantite: string
  poids: number
  publieLe: string
  limite: string
  statut: Statut
  /** En centimes, fixé par le commerçant. */
  prix?: number
  passageId?: string
  retireLe?: string
  livreLe?: string
  /** Retiré de la liste par le gardien ; compte encore dans le bilan du commerçant. */
  masque?: boolean
}

export type Passage = {
  id: string
  refugeId: string
  userId: string
  jour: string
  personnes: number
  /** Des produits ont été pris : le gardien peut voir le nom. */
  porteur: boolean
  confirme: boolean
  annule: boolean
  rappelLe?: string
}

export type Notification = {
  id: string
  type: 'dispo' | 'rappel' | 'annule'
  userId: string
  refugeId: string
  besoinId?: string
  passageId?: string
  jour: string
  lue: boolean
}

export type Store = {
  jour: string
  /** Jour où la démo commence. */
  premierJour: string
  refuges: Refuge[]
  commerces: Commerce[]
  users: User[]
  besoins: Besoin[]
  passages: Passage[]
  notifications: Notification[]
}

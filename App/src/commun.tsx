import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Page, Statut, Store, User } from './types.ts'

export type VueRefuges = 'carte' | 'liste'

export type OptionsMessage = {
  /** Propose d'annuler l'action. */
  annulable?: boolean
  /** Produit dont l'étape suivante est proposée. */
  relais?: (apres: Store) => string | undefined
}

type Contexte = {
  s: Store
  moi: User
  /** Applique une règle à l'état et affiche un message. */
  agir: (regle: (s: Store) => Store, message?: string, options?: OptionsMessage) => void
  aller: (page: Page) => void
  vueRefuges: VueRefuges
  setVueRefuges: (vue: VueRefuges) => void
}

export const AppContexte = createContext<Contexte | null>(null)
export const useApp = () => useContext(AppContexte)!

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
const monnaie = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const kg = (n: number) => `${nombre.format(n)} kg`
export const euros = (centimes: number) => monnaie.format(centimes / 100)
export const altitude = (m: number) => `${m.toLocaleString('fr-FR')} m`
export const pluriel = (n: number, mot: string, mots = mot + 's') => `${n} ${n > 1 ? mots : mot}`

export const nomRefuge = (s: Store, id: string) => s.refuges.find((r) => r.id === id)!.nom
export const nomCommerce = (s: Store, id: string) => s.commerces.find((c) => c.id === id)!.nom
export const porteur = (s: Store, passageId?: string) => {
  const passage = s.passages.find((p) => p.id === passageId)
  return passage && { passage, nom: s.users.find((u) => u.id === passage.userId)!.nom }
}

export const LIBELLES: Record<Statut, string> = {
  valider: 'À valider',
  disponible: 'Disponible',
  pris: 'Pris en charge',
  montee: 'En montée',
  livre: 'Livré',
  indisponible: 'Indisponible',
  perdu: 'Pas arrivé',
}

export const Badge = ({ statut }: { statut: Statut }) => <span className={`badge s-${statut}`}>{LIBELLES[statut]}</span>

export function Panneau({ children, sous }: { children: ReactNode; sous?: ReactNode }) {
  return (
    <header className="entete">
      <h1 className="panneau">
        <span>{children}</span>
      </h1>
      {sous && <p className="sous-titre">{sous}</p>}
    </header>
  )
}

export const Vide = ({ children }: { children: ReactNode }) => <p className="vide">{children}</p>

export function Fenetre({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  // Un geste commencé dans la fenêtre, comme sélectionner du texte, ne la ferme pas.
  const depuisLeFond = useRef(false)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={fermer}
      onPointerDown={(e) => { depuisLeFond.current = e.target === ref.current }}
      onClick={(e) => e.target === ref.current && depuisLeFond.current && fermer()}
    >
      <div className="fenetre">
        <div className="fenetre-tete">
          <h2 id={id}>{titre}</h2>
          <button type="button" className="discret icone" aria-label="Fermer" onClick={fermer}>
            <X aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Champ({ libelle, erreur, aide, children }: {
  libelle: string
  erreur?: string
  aide?: string
  children: (attributs: { id: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode
}) {
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      {children({ id, 'aria-invalid': !!erreur, 'aria-describedby': id + 'm' })}
      <p id={id + 'm'} className={erreur ? 'erreur' : 'aide'}>
        {erreur ?? aide}
      </p>
    </div>
  )
}

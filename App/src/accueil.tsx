import { useState, type FormEvent } from 'react'
import { Backpack, House, Store as Boutique } from 'lucide-react'
import { Champ, Fenetre, Panneau, nomCommerce, nomRefuge } from './commun.tsx'
import { creerCompte } from './regles.ts'
import type { Role, Store, User } from './types.ts'

type Entrer = (s: Store, user: User) => void

const ROLES = [
  { id: 'marion', titre: 'Gardienne', icone: House },
  { id: 'boulangerie', titre: 'Commerçant', icone: Boutique },
  { id: 'lea', titre: 'Randonneuse', icone: Backpack },
]

export function Accueil({ s, entrer }: { s: Store; entrer: Entrer }) {
  const [fenetre, setFenetre] = useState<'connexion' | 'compte' | null>(null)

  const detail = (u: User) => {
    if (u.role === 'gardien') return nomRefuge(s, u.refugeId!)
    if (u.role === 'commercant') return `Fournit ${s.commerces.find((c) => c.id === u.commerceId)!.refugeIds.length} refuges`
    return 'Monte des produits aux refuges'
  }

  const comptes = (role: Role) => s.users.filter((u) => u.role === role && !ROLES.some((r) => r.id === u.id))
  const autres = [
    { titre: 'Autres commerces', comptes: comptes('commercant') },
    { titre: 'Autres refuges', comptes: comptes('gardien') },
  ]

  return (
    <div className="accueil">
      <main>
        <img className="logo" src="./logo.png" alt="CordiA" width="876" height="243" />
        <p className="accroche">Une cordée alimentaire entre la vallée et les refuges.</p>

        <Panneau sous="Pour suivre un panier, commencez par la gardienne.">Choisissez un rôle</Panneau>
        <div className="roles">
          {ROLES.map(({ id, titre, icone: Icone }) => {
            const u = s.users.find((x) => x.id === id)!
            return (
              <button key={id} onClick={() => entrer(s, u)}>
                <Icone aria-hidden />
                <span className="role">{titre}</span>
                <strong>{u.nom}</strong>
                <span>{detail(u)}</span>
              </button>
            )
          })}
        </div>

        {autres.map(({ titre, comptes }) => (
          <div key={titre} className="autres">
            <h2>{titre}</h2>
            {comptes.map((u) => (
              <button key={u.id} className="discret" onClick={() => entrer(s, u)}>
                {u.role === 'gardien' ? nomRefuge(s, u.refugeId!) : nomCommerce(s, u.commerceId!)}
              </button>
            ))}
          </div>
        ))}

        <div className="actions">
          <button className="secondaire" onClick={() => setFenetre('connexion')}>
            Se connecter par e-mail
          </button>
          <button className="discret" onClick={() => setFenetre('compte')}>
            Créer un compte
          </button>
        </div>
        <p className="fictif">Version de démonstration : comptes, refuges et commerces fictifs.</p>
      </main>
      <svg className="relief" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden>
        <path d="M0 108 L180 104 L300 98 L420 88 L500 90 L600 66 L660 70 L740 40 L790 46 L880 12 L930 24 L1000 8 V120 H0 Z" />
      </svg>
      {fenetre === 'connexion' && <Connexion s={s} entrer={entrer} fermer={() => setFenetre(null)} />}
      {fenetre === 'compte' && <NouveauCompte s={s} entrer={entrer} fermer={() => setFenetre(null)} />}
    </div>
  )
}

type Props = { s: Store; entrer: Entrer; fermer: () => void }
const memeEmail = (s: Store, email: string) => s.users.find((u) => u.email === email.trim().toLowerCase())

function Connexion({ s, entrer, fermer }: Props) {
  const [email, setEmail] = useState('')
  const [mdp, setMdp] = useState('')
  const [erreurs, setErreurs] = useState<Record<string, string>>({})

  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    const user = memeEmail(s, email)
    const err: Record<string, string> = {}
    if (!user) err.email = 'Aucun compte avec cette adresse. Vérifiez-la ou créez un compte.'
    if (!mdp) err.mdp = 'Saisissez un mot de passe.'
    setErreurs(err)
    if (user && mdp) entrer(s, user)
  }

  return (
    <Fenetre titre="Se connecter" fermer={fermer}>
      <form onSubmit={envoyer} noValidate>
        <Champ libelle="E-mail" erreur={erreurs.email}>
          {(a) => <input {...a} type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Champ>
        <Champ libelle="Mot de passe" erreur={erreurs.mdp} aide="Démonstration : tout mot de passe convient.">
          {(a) => <input {...a} type="password" autoComplete="off" value={mdp} onChange={(e) => setMdp(e.target.value)} />}
        </Champ>
        <button className="principal">Se connecter</button>
      </form>
    </Fenetre>
  )
}

function NouveauCompte({ s, entrer, fermer }: Props) {
  const [role, setRole] = useState<Role>('randonneur')
  const [f, setF] = useState({ nom: '', email: '', mdp: '', refugeId: '', commerce: '' })
  const [refugeIds, setRefugeIds] = useState<string[]>([])
  const [majeur, setMajeur] = useState(false)
  const [erreurs, setErreurs] = useState<Record<string, string>>({})

  const texte = (cle: 'nom' | 'email' | 'mdp' | 'commerce', libelle: string, type = 'text', aide?: string) => (
    <Champ libelle={libelle} erreur={erreurs[cle]} aide={aide}>
      {(a) => <input {...a} type={type} autoComplete="off" value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })} />}
    </Champ>
  )

  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    const nom = f.nom.trim()
    const email = f.email.trim().toLowerCase()
    const commerce = f.commerce.trim()
    const err: Record<string, string> = {}
    if (!nom) err.nom = 'Saisissez votre nom.'
    if (!/^\S+@\S+\.\S+$/.test(email)) err.email = 'Saisissez une adresse complète, par exemple nom@exemple.fr.'
    else if (memeEmail(s, email)) err.email = 'Un compte existe déjà avec cette adresse.'
    if (f.mdp.length < 6) err.mdp = 'Choisissez au moins 6 caractères.'
    if (role === 'gardien' && !f.refugeId) err.refuge = 'Choisissez votre refuge.'
    if (role === 'commercant' && !commerce) err.commerce = 'Saisissez le nom de votre commerce.'
    if (role === 'commercant' && !refugeIds.length) err.refuges = 'Cochez au moins un refuge.'
    if (role === 'randonneur' && !majeur) err.majeur = 'Les porteurs doivent avoir 18 ans ou plus.'
    setErreurs(err)
    if (Object.keys(err).length) return

    const suite = creerCompte(s, {
      nom,
      email,
      ...(role === 'gardien' ? { role, refugeId: f.refugeId } : role === 'commercant' ? { role, commerce, refugeIds } : { role }),
    })
    entrer(suite, suite.users.at(-1)!)
  }

  return (
    <Fenetre titre="Créer un compte" fermer={fermer}>
      <form onSubmit={envoyer} noValidate>
        <fieldset>
          <legend>Vous êtes</legend>
          <div className="choix">
            {(['randonneur', 'gardien', 'commercant'] as const).map((r) => (
              <label key={r} className="coche">
                <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} />
                {{ randonneur: 'Randonneur', gardien: 'Gardien', commercant: 'Commerçant' }[r]}
              </label>
            ))}
          </div>
        </fieldset>
        {texte('nom', 'Nom')}
        {texte('email', 'E-mail', 'email')}
        {texte('mdp', 'Mot de passe', 'password', '6 caractères minimum. Démonstration : n’utilisez pas un vrai mot de passe.')}

        {role === 'gardien' && (
          <Champ libelle="Refuge" erreur={erreurs.refuge}>
            {(a) => (
              <select {...a} value={f.refugeId} onChange={(e) => setF({ ...f, refugeId: e.target.value })}>
                <option value="">Choisir un refuge</option>
                {s.refuges.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nom} ({r.massif})
                  </option>
                ))}
              </select>
            )}
          </Champ>
        )}
        {role === 'commercant' && (
          <>
            {texte('commerce', 'Nom du commerce')}
            <fieldset aria-describedby="err-refuges">
              <legend>Refuges fournis</legend>
              {s.refuges.map((r) => (
                <label key={r.id} className="coche">
                  <input
                    type="checkbox"
                    checked={refugeIds.includes(r.id)}
                    onChange={(e) => setRefugeIds(e.target.checked ? [...refugeIds, r.id] : refugeIds.filter((x) => x !== r.id))}
                  />
                  {r.nom}
                </label>
              ))}
              <p id="err-refuges" className="erreur">
                {erreurs.refuges}
              </p>
            </fieldset>
          </>
        )}
        {role === 'randonneur' && (
          <div className="champ">
            <label className="coche">
              <input type="checkbox" checked={majeur} aria-describedby="err-majeur" onChange={(e) => setMajeur(e.target.checked)} />
              J’ai 18 ans ou plus
            </label>
            <p id="err-majeur" className="erreur">
              {erreurs.majeur}
            </p>
          </div>
        )}
        <button className="principal">Créer mon compte</button>
      </form>
    </Fenetre>
  )
}

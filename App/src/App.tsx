import { useEffect, useState, type ComponentType } from 'react'
import { Bell, CalendarDays, ClipboardCheck, House, LogOut, Mountain, PackageCheck, ReceiptEuro, Route, type LucideIcon } from 'lucide-react'
import { AppContexte, kg, nomRefuge, pluriel, type VueRefuges } from './commun.tsx'
import { Accueil } from './accueil.tsx'
import { PREMIER_JOUR, donneesDemo } from './donnees.ts'
import { Besoins, Facture, Passages } from './gardien.tsx'
import { Demandes, Retraits } from './commercant.tsx'
import { FicheRefuge, MesPassages, Notifications, Refuges } from './randonneur.tsx'
import { jourCourt } from './jours.ts'
import { aConfirmer, bilanCommerce, bilanLivraisons, jourSuivant, revenir } from './regles.ts'
import type { Page, Role, Store, User } from './types.ts'

type Entree = { nom: string; libelle: string; icone: LucideIcon; ecran: ComponentType; aFaire?: (s: Store, moi: User) => number }

const MENU: Record<Role, Entree[]> = {
  gardien: [
    { nom: 'besoins', libelle: 'Besoins', icone: House, ecran: Besoins, aFaire: (s, moi) => s.besoins.filter((b) => b.refugeId === moi.refugeId && b.statut === 'montee').length },
    { nom: 'passages', libelle: 'Passages annoncés', icone: CalendarDays, ecran: Passages },
    { nom: 'facture', libelle: 'Facture du mois', icone: ReceiptEuro, ecran: Facture },
  ],
  commercant: [
    { nom: 'demandes', libelle: 'Demandes à valider', icone: ClipboardCheck, ecran: Demandes, aFaire: (s, moi) => s.besoins.filter((b) => b.commerceId === moi.commerceId && b.statut === 'valider' && b.limite >= s.jour).length },
    { nom: 'retraits', libelle: 'Retraits', icone: PackageCheck, ecran: Retraits, aFaire: (s, moi) => s.besoins.filter((b) => b.commerceId === moi.commerceId && b.statut === 'pris').length },
  ],
  randonneur: [
    { nom: 'refuges', libelle: 'Refuges', icone: Mountain, ecran: Refuges },
    { nom: 'notifications', libelle: 'Notifications', icone: Bell, ecran: Notifications, aFaire: (s, moi) => s.notifications.filter((n) => n.userId === moi.id && !n.lue).length },
    { nom: 'mes-passages', libelle: 'Mes passages', icone: Route, ecran: MesPassages, aFaire: (s, moi) => s.passages.filter((p) => p.userId === moi.id && aConfirmer(s, p)).length },
  ],
}

export function App() {
  const [s, setS] = useState(() => donneesDemo(PREMIER_JOUR))
  const [moiId, setMoiId] = useState<string | null>(null)
  const [page, setPage] = useState<Page>({ nom: '' })
  const [message, setMessage] = useState('')
  const [vueRefuges, setVueRefuges] = useState<VueRefuges>('carte')
  const moi = s.users.find((u) => u.id === moiId)

  useEffect(() => {
    if (!message) return
    const minuterie = setTimeout(() => setMessage(''), 4000)
    return () => clearTimeout(minuterie)
  }, [message])

  const aller = (p: Page) => {
    setPage(p)
    window.scrollTo(0, 0)
  }
  const entrer = (etat: Store, user: User) => {
    setS(etat)
    setMoiId(user.id)
    setVueRefuges('carte')
    aller({ nom: MENU[user.role][0].nom })
  }

  if (!moi) return <Accueil s={s} entrer={entrer} />

  const agir = (regle: (s: Store) => Store, texte = '') => {
    setS(regle)
    setMessage(texte)
  }
  const menu = MENU[moi.role]
  const Ecran = menu.find((e) => e.nom === page.nom)?.ecran
  const lieu = moi.role === 'gardien' ? nomRefuge(s, moi.refugeId!) : moi.role === 'commercant' ? 'Commerce' : 'Randonneur'

  return (
    <AppContexte value={{ s, moi, agir, aller, vueRefuges, setVueRefuges }}>
      <div className="cadre">
        <div className="barre">
          <img className="logo" src="./logo.png" alt="CordiA" width="876" height="243" />
          <div className="jour">
            <span>
              Jour simulé : <strong>{jourCourt(s.jour)}</strong>
            </span>
            {s.jour !== s.premierJour && (
              <button className="discret" onClick={() => agir(revenir)}>
                Revenir à aujourd’hui
              </button>
            )}
            <button className="secondaire" onClick={() => agir(jourSuivant)}>
              Jour suivant
            </button>
          </div>
        </div>

        <aside className="cote">
          <nav aria-label="Menu principal">
            {menu.map(({ nom, libelle, icone: Icone, aFaire }) => {
              const n = aFaire?.(s, moi) ?? 0
              const actif = page.nom === nom || (nom === 'refuges' && page.nom === 'refuge')
              return (
                <button key={nom} aria-current={actif ? 'page' : undefined} onClick={() => aller({ nom })}>
                  <Icone aria-hidden />
                  <span>{libelle}</span>
                  {n > 0 && (
                    <b className="pastille">
                      {n}
                      <span className="lecteur"> à traiter</span>
                    </b>
                  )}
                </button>
              )
            })}
          </nav>
        </aside>

        <main>
          {Ecran ? <Ecran /> : <FicheRefuge refugeId={page.refugeId} jour={page.jour} />}
        </main>

        <footer className="pied">
          <Bilan s={s} moi={moi} />
          <div className="compte">
            <div>
              <strong>{moi.nom}</strong>
              <span>{lieu}</span>
            </div>
            <button className="discret" onClick={() => setMoiId(null)}>
              <LogOut aria-hidden /> Changer de rôle
            </button>
          </div>
        </footer>
      </div>
      <div className="message" role="status">
        {message && <p>{message}</p>}
      </div>
    </AppContexte>
  )
}

function Bilan({ s, moi }: { s: Store; moi: User }) {
  if (moi.role === 'commercant') {
    const b = bilanCommerce(s, moi.commerceId!)
    return (
      <div className="bilan">
        <h2>Commandes retirées</h2>
        <p className="chiffre">{b.taux === null ? '–' : `${b.taux} %`}</p>
        <p>
          {pluriel(b.recues, 'reçue')}, {pluriel(b.retirees, 'retirée')}, {b.enCours} en cours
        </p>
      </div>
    )
  }
  const b = bilanLivraisons(s, moi)
  return (
    <div className="bilan">
      <h2>{moi.role === 'gardien' ? 'Livré au refuge' : 'Mes livraisons'}</h2>
      <p className="chiffre">{kg(b.poids)}</p>
      <p>{pluriel(b.produits, 'produit monté', 'produits montés')}</p>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Badge, Champ, Fenetre, Panneau, Vide, euros, kg, nomRefuge, porteur, useApp } from './commun.tsx'
import { jourCourt } from './jours.ts'
import { confirmerRetrait, lirePrix, refuser, valider } from './regles.ts'
import type { Besoin, Statut } from './types.ts'

export function Demandes() {
  const { s, moi, agir } = useApp()
  const [aTarifer, setATarifer] = useState<Besoin | null>(null)
  const demandes = s.besoins.filter((b) => b.commerceId === moi.commerceId && b.statut === 'valider' && b.limite >= s.jour)

  return (
    <>
      <Panneau sous={moi.nom}>Demandes à valider</Panneau>
      {demandes.length ? (
        <ul className="liste">
          {demandes.map((b) => (
            <li key={b.id}>
              <Produit b={b} />
              <div className="actions">
                <button className="principal" onClick={() => setATarifer(b)}>
                  Disponible
                </button>
                <button className="secondaire" onClick={() => agir((x) => refuser(x, b.id), 'Produit marqué indisponible', { annulable: true })}>
                  Indisponible
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Vide>Aucune demande en attente. Les besoins publiés par les refuges que vous fournissez arrivent ici.</Vide>
      )}
      {aTarifer && <Prix b={aTarifer} fermer={() => setATarifer(null)} />}
    </>
  )
}

function Prix({ b, fermer }: { b: Besoin; fermer: () => void }) {
  const { s, agir } = useApp()
  const [texte, setTexte] = useState('')
  const [erreur, setErreur] = useState<string>()

  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    const prix = lirePrix(texte)
    if (!prix) return setErreur('Saisissez un prix en euros, par exemple 12,50.')
    agir((x) => valider(x, b.id, prix), 'Produit disponible', { relais: () => b.id })
    fermer()
  }

  return (
    <Fenetre titre={b.produit} fermer={fermer}>
      <form onSubmit={envoyer} noValidate>
        <p>
          {b.quantite} pour le {nomRefuge(s, b.refugeId)}
        </p>
        <Champ libelle="Prix total (€)" erreur={erreur}>
          {(a) => <input {...a} inputMode="decimal" autoFocus value={texte} onChange={(e) => setTexte(e.target.value)} />}
        </Champ>
        <button className="principal">Confirmer la disponibilité</button>
      </form>
    </Fenetre>
  )
}

const GROUPES: { titre: string; statuts: Statut[]; vide?: string }[] = [
  { titre: 'À remettre au randonneur', statuts: ['pris'], vide: 'Aucun retrait prévu. Un produit arrive ici quand un randonneur s’engage à le monter.' },
  { titre: 'Encore sans randonneur', statuts: ['disponible'] },
  { titre: 'Retirés', statuts: ['montee', 'livre', 'perdu'] },
]

export function Retraits() {
  const { s, moi, agir } = useApp()
  const miens = s.besoins.filter((b) => b.commerceId === moi.commerceId && !b.masque)
  return (
    <>
      <Panneau sous={moi.nom}>Retraits</Panneau>
      {GROUPES.map(({ titre, statuts, vide }) => {
        const besoins = miens.filter((b) => statuts.includes(b.statut))
        if (!besoins.length && !vide) return null
        return (
          <section key={titre}>
            <h2>{titre}</h2>
            {besoins.length ? (
              <ul className="liste">
                {besoins.map((b) => (
                  <li key={b.id}>
                    <Produit b={b} />
                    <Badge statut={b.statut} />
                    {b.statut === 'pris' && (
                      <button className="principal" onClick={() => agir((x) => confirmerRetrait(x, b.id), 'Retrait confirmé', { relais: () => b.id })}>
                        Confirmer le retrait
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Vide>{vide}</Vide>
            )}
          </section>
        )
      })}
    </>
  )
}

function Produit({ b }: { b: Besoin }) {
  const { s } = useApp()
  const p = porteur(s, b.passageId)
  return (
    <div>
      <strong>{b.produit}</strong>
      <span>
        {b.quantite}, {kg(b.poids)}
        {b.prix && `, ${euros(b.prix)}`}
      </span>
      <span>
        {nomRefuge(s, b.refugeId)},{' '}
        {b.retireLe ? `retiré ${jourCourt(b.retireLe)}` : p ? `monte ${jourCourt(p.passage.jour)}` : `jusqu’au ${jourCourt(b.limite)}`}
        {p && ` par ${p.nom}`}
      </span>
    </div>
  )
}

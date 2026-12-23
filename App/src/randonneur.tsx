import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, List, Map } from 'lucide-react'
import { Badge, Champ, Fenetre, Panneau, Vide, altitude, kg, nomCommerce, nomRefuge, pluriel, useApp } from './commun.tsx'
import { Carte } from './carte.tsx'
import { ajouterJours, jourCourt, jourLong } from './jours.ts'
import { aConfirmer, aMonter, annoncer, confirmer, marquerLues, passageDuJour, passagePour, personnesLe, produitsDe, renoncer } from './regles.ts'
import type { Besoin, Notification, Passage, Store } from './types.ts'

const lieuxDeRetrait = (s: Store, produits: Besoin[]) =>
  [...new Set(produits.map((b) => b.commerceId))].map((id) => nomCommerce(s, id)).join(' et ')

export function Refuges() {
  const { vueRefuges, setVueRefuges } = useApp()
  return (
    <>
      <Panneau>Refuges</Panneau>
      <div className="vues" role="group" aria-label="Affichage">
        <button aria-pressed={vueRefuges === 'carte'} onClick={() => setVueRefuges('carte')}>
          <Map aria-hidden /> Carte
        </button>
        <button aria-pressed={vueRefuges === 'liste'} onClick={() => setVueRefuges('liste')}>
          <List aria-hidden /> Liste
        </button>
      </div>
      {vueRefuges === 'carte' ? <Carte /> : <ListeRefuges />}
    </>
  )
}

function ListeRefuges() {
  const { s, aller } = useApp()
  const massifs = [...new Set(s.refuges.map((r) => r.massif))]
  const semaine = Array.from({ length: 7 }, (_, i) => ajouterJours(s.jour, i))
  return (
    <>
      {massifs.map((massif) => (
        <section key={massif}>
          <h2>{massif}</h2>
          <ul className="liste">
            {s.refuges
              .filter((r) => r.massif === massif)
              .map((r) => {
                const n = aMonter(s, r.id).length
                const personnes = semaine.reduce((t, x) => t + personnesLe(s, r.id, x), 0)
                return (
                  <li key={r.id}>
                    <button className="lien-ligne" onClick={() => aller({ nom: 'refuge', refugeId: r.id })}>
                      <span>
                        <strong>{r.nom}</strong>
                        <span>
                          {altitude(r.altitude)}, {pluriel(personnes, 'personne')} dans les 7 jours
                        </span>
                      </span>
                      <span className={n ? 'badge s-disponible' : 'etat'}>{n ? `${pluriel(n, 'produit')} à monter` : 'Rien à monter'}</span>
                      <ChevronRight aria-hidden />
                    </button>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </>
  )
}

export function FicheRefuge({ refugeId, jour: jourVoulu }: { refugeId?: string; jour?: string }) {
  const { s, moi, agir, aller } = useApp()
  const refuge = s.refuges.find((r) => r.id === refugeId)!
  const [jour, setJour] = useState(jourVoulu ?? '')
  const [personnes, setPersonnes] = useState(() => (jourVoulu && passageDuJour(s, moi.id, refuge.id, jourVoulu)?.personnes) || 1)
  const [coches, setCoches] = useState<string[]>([])
  const [erreur, setErreur] = useState<string>()
  const [fait, setFait] = useState<{ jour: string; lieux: string } | null>(null)

  const confirmation = useRef<HTMLDivElement>(null)
  useEffect(() => {
    confirmation.current?.scrollIntoView({ block: 'nearest' })
  }, [fait])

  const produits = aMonter(s, refuge.id)
  const possible = (b: Besoin) => !jour || b.limite >= jour
  const choisis = produits.filter((b) => coches.includes(b.id) && possible(b))
  const existant = jour ? passageDuJour(s, moi.id, refuge.id, jour) : undefined
  const autres = jour ? personnesLe(s, refuge.id, jour) - (existant?.personnes ?? 0) : 0
  const poids = choisis.reduce((t, b) => t + b.poids, 0)

  const choisirJour = (x: string) => {
    setJour(x)
    setErreur(undefined)
    const deja = x && passageDuJour(s, moi.id, refuge.id, x)
    if (deja) setPersonnes(deja.personnes)
  }
  const envoyer = () => {
    if (!jour) return setErreur('Choisissez le jour de votre passage.')
    if (jour < s.jour) return setErreur('Choisissez un jour à venir.')
    agir((x) => annoncer(x, { userId: moi.id, refugeId: refuge.id, jour, personnes, besoinIds: choisis.map((b) => b.id) }), 'Passage annoncé', { relais: () => choisis[0]?.id })
    setFait({ jour, lieux: lieuxDeRetrait(s, choisis) })
    setCoches([])
    setJour('')
  }

  const n = choisis.length
  const verbe = existant ? 'Mettre à jour' : 'Annoncer'
  return (
    <>
      <button className="discret retour" onClick={() => aller({ nom: 'refuges' })}>
        <ArrowLeft aria-hidden /> Tous les refuges
      </button>
      <Panneau sous={`${refuge.massif}, ${altitude(refuge.altitude)}`}>{refuge.nom}</Panneau>

      {fait && (
        <div ref={confirmation} className="encadre" role="status">
          <p>
            <strong>Passage annoncé {jourLong(fait.jour)}.</strong>{' '}
            {fait.lieux && `Produits à retirer avant de monter : ${fait.lieux}. `}Merci !
          </p>
          <button className="secondaire" onClick={() => aller({ nom: 'mes-passages' })}>
            Voir mes passages
          </button>
        </div>
      )}

      <div className="fiche-refuge">
        <section>
          <h2>Produits à monter</h2>
          {produits.length ? (
            <ul className="liste">
              {produits.map((b) => (
                <li key={b.id}>
                  <label className="coche produit">
                    <input
                      type="checkbox"
                      disabled={!possible(b)}
                      checked={choisis.includes(b)}
                      onChange={(e) => setCoches(e.target.checked ? [...coches, b.id] : coches.filter((x) => x !== b.id))}
                    />
                    <span>
                      <strong>{b.produit}</strong>
                      <span>
                        {b.quantite}, {kg(b.poids)}
                      </span>
                      <span>
                        {nomCommerce(s, b.commerceId)}, jusqu’au {jourCourt(b.limite)}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <Vide>Rien à monter pour le moment. Annoncez votre passage : vous serez prévenu si un produit s’ajoute.</Vide>
          )}
        </section>

        <section className="annonce">
          <h2>Annoncer mon passage</h2>
          <Champ
            libelle="Jour"
            erreur={erreur}
            aide={
              jour
                ? `${existant ? 'Vous avez déjà annoncé ce jour. ' : ''}${autres ? `${pluriel(autres, 'autre personne annoncée', 'autres personnes annoncées')}` : 'Personne d’autre pour l’instant'}.`
                : undefined
            }
          >
            {(a) => <input {...a} type="date" data-vide={!jour || undefined} min={s.jour} value={jour} onChange={(e) => choisirJour(e.target.value)} />}
          </Champ>
          <Champ libelle="Nombre de personnes">
            {(a) => (
              <select {...a} value={personnes} onChange={(e) => setPersonnes(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
          </Champ>
          <p className="poids">
            À porter <strong>{kg(poids)}</strong>
          </p>
          <button className="principal" onClick={envoyer}>
            {n ? `${verbe} et monter ${pluriel(n, 'produit')}` : `${verbe} mon passage`}
          </button>
        </section>
      </div>
    </>
  )
}

export function Notifications() {
  const { s, moi, agir, aller } = useApp()
  const miennes = s.notifications.filter((n) => n.userId === moi.id)
  const [nouvelles] = useState(() => miennes.filter((n) => !n.lue).map((n) => n.id))
  const nonLues = miennes.some((n) => !n.lue)
  useEffect(() => {
    if (nonLues) agir((x) => marquerLues(x, moi.id))
  })

  return (
    <>
      <Panneau>Notifications</Panneau>
      {miennes.length ? (
        <ul className="liste">
          {miennes.map((n) => (
            <li key={n.id}>
              <div>
                <strong>{TITRES[n.type]}</strong>
                <Texte n={n} />
                <span>{jourCourt(n.jour)}</span>
              </div>
              {nouvelles.includes(n.id) && <span className="badge s-montee">Nouveau</span>}
              <Action n={n} />
            </li>
          ))}
        </ul>
      ) : (
        <Vide>Aucune notification. Annoncez un passage : vous serez prévenu quand un produit est à monter.</Vide>
      )}
    </>
  )

  function Action({ n }: { n: Notification }) {
    const passage = s.passages.find((p) => p.id === n.passageId)
    const besoin = s.besoins.find((b) => b.id === n.besoinId)
    if (n.type === 'rappel' && passage && aConfirmer(s, passage)) return <Confirmer p={passage} />
    if (besoin && aMonter(s, n.refugeId).includes(besoin)) {
      return (
        <button className="secondaire" onClick={() => aller({ nom: 'refuge', refugeId: n.refugeId, jour: passagePour(s, moi.id, besoin)?.jour })}>
          Voir le refuge
        </button>
      )
    }
    return null
  }
}

const TITRES = { dispo: 'Nouveau produit à monter', rappel: 'Engagement à confirmer', annule: 'Engagement annulé' }

function Texte({ n }: { n: Notification }) {
  const { s, moi } = useApp()
  const lieu = nomRefuge(s, n.refugeId)
  const jour = s.passages.find((p) => p.id === n.passageId)?.jour
  if (n.type === 'dispo') {
    const b = s.besoins.find((x) => x.id === n.besoinId)!
    return (
      <span>
        {b.produit} ({b.quantite}), {lieu}, jusqu’au {jourCourt(b.limite)}
      </span>
    )
  }
  if (!jour) return <span>{lieu}. Vous avez renoncé à ce passage.</span>
  if (n.type === 'rappel')
    return (
      <span>
        {lieu}, {jourCourt(jour)} : à confirmer jusqu’à la veille au soir. E-mail simulé à {moi.email}.
      </span>
    )
  return (
    <span>
      {lieu}, {jourCourt(jour)} : sans confirmation, les produits sont proposés à d’autres randonneurs.
    </span>
  )
}

function Confirmer({ p }: { p: Passage }) {
  const { agir } = useApp()
  return (
    <button className="principal" onClick={() => agir((x) => confirmer(x, p.id), 'Engagement confirmé', { relais: (x) => produitsDe(x, p.id).find((b) => b.statut === 'pris')?.id })}>
      Confirmer mon engagement
    </button>
  )
}

export function MesPassages() {
  const { s, moi, aller } = useApp()
  const miens = s.passages.filter((p) => p.userId === moi.id).sort((a, b) => a.jour.localeCompare(b.jour))
  const aVenir = miens.filter((p) => p.jour >= s.jour && !p.annule)
  const autres = miens.filter((p) => !aVenir.includes(p)).reverse()
  return (
    <>
      <Panneau>Mes passages</Panneau>
      {aVenir.length ? (
        <>
          <h2 className="lecteur">À venir</h2>
          {aVenir.map((p) => (
            <CartePassage key={p.id} p={p} />
          ))}
        </>
      ) : (
        <>
          <Vide>Aucun passage à venir.</Vide>
          <button className="principal" onClick={() => aller({ nom: 'refuges' })}>
            Choisir un refuge
          </button>
        </>
      )}
      {autres.length > 0 && (
        <>
          <h2 className="separe">Passés ou annulés</h2>
          {autres.map((p) => (
            <CartePassage key={p.id} p={p} />
          ))}
        </>
      )}
    </>
  )
}

function CartePassage({ p }: { p: Passage }) {
  const { s, agir } = useApp()
  const [aConfirmerRenoncer, setRenoncer] = useState(false)
  const produits = produitsDe(s, p.id)
  const libres = produits.filter((b) => b.statut === 'pris')
  const actif = !p.annule && p.jour >= s.jour
  const etat = p.annule
    ? 'Engagement annulé'
    : !libres.length
      ? ''
      : p.confirme
        ? 'Engagement confirmé'
        : aConfirmer(s, p)
          ? ''
          : `À confirmer à partir du ${jourCourt(ajouterJours(p.jour, -2))}`
  const rienDeRetire = libres.length === produits.length

  return (
    <article className={p.annule ? 'passage annule' : 'passage'}>
      <h3>{jourLong(p.jour)}</h3>
      <p>
        {nomRefuge(s, p.refugeId)}, {pluriel(p.personnes, 'personne')}
      </p>
      {etat && <p className="etat">{etat}</p>}
      {produits.length > 0 && (
        <ul className="liste">
          {produits.map((b) => (
            <li key={b.id}>
              <div>
                <strong>{b.produit}</strong>
                <span>
                  {b.quantite}, {kg(b.poids)}
                </span>
                {b.statut === 'pris' && <span>À retirer : {nomCommerce(s, b.commerceId)}</span>}
              </div>
              <Badge statut={b.statut} />
              {actif && b.statut === 'pris' && produits.length > 1 && (
                <button className="discret" onClick={() => agir((x) => renoncer(x, p.id, b.id), 'Produit proposé à d’autres randonneurs')}>
                  Ne plus monter
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {actif && (
        <div className="actions">
          {aConfirmer(s, p) && <Confirmer p={p} />}
          {(rienDeRetire || libres.length > 0) && (
            <button className="secondaire" onClick={() => setRenoncer(true)}>
              {rienDeRetire ? 'Renoncer à ce passage' : 'Renoncer aux produits restants'}
            </button>
          )}
        </div>
      )}
      {aConfirmerRenoncer && (
        <Fenetre titre={rienDeRetire ? 'Renoncer à ce passage ?' : 'Renoncer aux produits restants ?'} fermer={() => setRenoncer(false)}>
          <p>{libres.length ? 'Les produits seront proposés à d’autres randonneurs. ' : ''}En montagne, changer d’avis est normal.</p>
          <div className="actions">
            <button
              className="principal"
              onClick={() => {
                setRenoncer(false)
                agir((x) => renoncer(x, p.id), rienDeRetire ? 'Passage retiré' : 'Produits proposés à d’autres randonneurs')
              }}
            >
              Renoncer
            </button>
            <button className="secondaire" onClick={() => setRenoncer(false)}>
              Garder
            </button>
          </div>
        </Fenetre>
      )}
    </article>
  )
}

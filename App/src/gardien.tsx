import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Badge, Champ, Fenetre, LIBELLES, Panneau, Vide, euros, kg, nomCommerce, nomRefuge, pluriel, porteur, useApp } from './commun.tsx'
import { ajouterJours, jourCourt, jourLong, lundi, moisCourt, moisLong, numero } from './jours.ts'
import { confirmerReception, facture, modifier, moisFactures, personnesLe, peutEtreSupprime, peutQuitterLaListe, produitsDe, publier, retirerDeLaListe, signalerNonArrive, supprimer } from './regles.ts'
import type { Besoin, Passage, Statut } from './types.ts'

const ETAPES: Statut[] = ['valider', 'disponible', 'pris', 'montee', 'livre']

/** Fait glisser un produit de son ancienne borne à la nouvelle. Rien au premier affichage. */
function useGlissement() {
  const { s } = useApp()
  const trace = useRef<HTMLDivElement>(null)
  const places = useRef(new Map<string, { x: number; y: number }>())
  useLayoutEffect(() => {
    const origine = trace.current!.getBoundingClientRect()
    const nouvelles: typeof places.current = new Map()
    for (const e of trace.current!.querySelectorAll<HTMLElement>('[data-produit]')) {
      const r = e.getBoundingClientRect()
      const place = { x: r.x - origine.x, y: r.y - origine.y }
      const avant = places.current.get(e.dataset.produit!)
      nouvelles.set(e.dataset.produit!, place)
      if (avant && (avant.x !== place.x || avant.y !== place.y) && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        e.animate([{ transform: `translate(${avant.x - place.x}px, ${avant.y - place.y}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })
    }
    places.current = nouvelles
  }, [s])
  return trace
}

export function Besoins() {
  const { s, moi, agir } = useApp()
  const [publication, setPublication] = useState(false)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [aModifier, setAModifier] = useState<Besoin | null>(null)
  const trace = useGlissement()

  const besoins = s.besoins.filter((b) => b.refugeId === moi.refugeId && !b.masque)
  const horsParcours = besoins.filter((b) => peutQuitterLaListe(s, b))
  const surLeParcours = besoins.filter(
    (b) => !horsParcours.includes(b) && (b.statut !== 'livre' || b.livreLe! >= ajouterJours(s.jour, -7)),
  )
  const enMontee = besoins.filter((b) => b.statut === 'montee').length
  const fiche = besoins.find((b) => b.id === ouvert)

  return (
    <>
      <Panneau sous={nomRefuge(s, moi.refugeId!)}>Besoins</Panneau>
      <div className="ligne-actions">
        <button className="principal" onClick={() => setPublication(true)}>
          <Plus aria-hidden /> Publier un besoin
        </button>
        {enMontee > 0 && <p>{pluriel(enMontee, 'produit')} en montée : confirmez la réception à l’arrivée.</p>}
      </div>

      <div ref={trace} className="itineraire">
        <svg viewBox="0 0 1000 130" preserveAspectRatio="none" aria-hidden>
          <path className="sol" d="M0 118 L100 114 L300 106 L400 100 L500 88 L580 74 L640 72 L700 54 L760 42 L810 40 L860 18 L900 14 L1000 14 V130 H0 Z" />
          <path className="trace" d="M0 118 L100 114 L300 106 L400 100 L500 88 L580 74 L640 72 L700 54 L760 42 L810 40 L860 18 L900 14 L1000 14" />
        </svg>
        <ol>
          {ETAPES.map((etape, i) => {
            const produits = surLeParcours.filter((b) => b.statut === etape)
            return (
              <li key={etape} className={`etape-${i + 1}`}>
                <h2>
                  {LIBELLES[etape]}
                  <span className="lecteur"> : {pluriel(produits.length, 'produit')}</span>
                </h2>
                <span className="borne" aria-hidden>
                  {i + 1}
                </span>
                <ul>
                  {produits.map((b) => (
                    <li key={b.id}>
                      <button data-produit={b.id} className={`etiquette s-${b.statut}`} onClick={() => setOuvert(b.id)}>
                        <strong>{b.produit}</strong>
                        <span>{b.quantite}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ol>
      </div>

      {horsParcours.length > 0 && (
        <section>
          <h2>À retirer de la liste</h2>
          <ul className="liste">
            {horsParcours.map((b) => (
              <li key={b.id}>
                <div>
                  <strong>{b.produit}</strong>
                  <span>
                    {b.quantite}, {nomCommerce(s, b.commerceId)}
                  </span>
                </div>
                {b.statut === 'indisponible' ? <Badge statut="indisponible" /> : <span className="badge s-indisponible">Date dépassée</span>}
                <button className="secondaire" onClick={() => agir((x) => retirerDeLaListe(x, b.id), 'Produit retiré de la liste')}>
                  Retirer de la liste
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {publication && <Publication fermer={() => setPublication(false)} />}
      {aModifier && <Publication b={aModifier} fermer={() => setAModifier(null)} />}
      {fiche && (
        <Fiche
          b={fiche}
          fermer={() => setOuvert(null)}
          modifier={() => {
            setOuvert(null)
            setAModifier(fiche)
          }}
        />
      )}
    </>
  )
}

function Fiche({ b, fermer, modifier }: { b: Besoin; fermer: () => void; modifier: () => void }) {
  const { s, agir } = useApp()
  const p = porteur(s, b.passageId)
  const infos: [string, string | undefined][] = [
    ['Quantité', `${b.quantite} (${kg(b.poids)})`],
    ['Commerce', nomCommerce(s, b.commerceId)],
    ['Prix', b.prix ? euros(b.prix) : undefined],
    ['Publié', jourCourt(b.publieLe)],
    ['Date limite', jourCourt(b.limite)],
    ['Randonneur', p && `${p.nom}, passage ${jourCourt(p.passage.jour)}`],
    ['Retiré', b.retireLe && jourCourt(b.retireLe)],
    ['Reçu', b.livreLe && jourCourt(b.livreLe)],
  ]
  const finir = (regle: typeof confirmerReception, message: string, annulable = false) => {
    agir((x) => regle(x, b.id), message, { annulable })
    fermer()
  }
  return (
    <Fenetre titre={b.produit} fermer={fermer}>
      <Badge statut={b.statut} />
      <dl>
        {infos.map(
          ([nom, valeur]) =>
            valeur && (
              <div key={nom}>
                <dt>{nom}</dt>
                <dd>{valeur}</dd>
              </div>
            ),
        )}
      </dl>
      {b.statut === 'montee' && (
        <div className="actions">
          <button className="principal" onClick={() => finir(confirmerReception, 'Réception confirmée')}>
            Confirmer la réception
          </button>
          <button className="secondaire" onClick={() => finir(signalerNonArrive, 'Produit signalé, à rembourser par CordiA', true)}>
            Pas arrivé
          </button>
        </div>
      )}
      {peutEtreSupprime(s, b) && (
        <div className="actions">
          {b.statut === 'valider' && (
            <button className="principal" onClick={modifier}>
              Modifier
            </button>
          )}
          <button className="secondaire" onClick={() => finir(supprimer, 'Besoin supprimé', true)}>
            Supprimer
          </button>
        </div>
      )}
    </Fenetre>
  )
}

/** Publie un besoin, ou modifie celui qui est donné. */
function Publication({ b, fermer }: { b?: Besoin; fermer: () => void }) {
  const { s, moi, agir } = useApp()
  const refugeId = moi.refugeId!
  const commerces = s.commerces.filter((c) => c.refugeIds.includes(refugeId))
  const [f, setF] = useState({
    produit: b?.produit ?? '',
    quantite: b?.quantite ?? '',
    poids: b ? String(b.poids).replace('.', ',') : '',
    commerceId: b?.commerceId ?? commerces[0]?.id ?? '',
    limite: b?.limite ?? '',
  })
  const [erreurs, setErreurs] = useState<Record<string, string>>({})
  const maj = (cle: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [cle]: e.target.value })

  const passants = s.passages
    .filter((p) => p.refugeId === refugeId && !p.annule && p.jour >= s.jour && p.jour <= f.limite)
    .reduce((t, p) => t + p.personnes, 0)

  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    const produit = f.produit.trim()
    const quantite = f.quantite.trim()
    const poids = Number(f.poids.replace(',', '.'))
    const err: Record<string, string> = {}
    if (!produit) err.produit = 'Saisissez le produit.'
    if (!quantite) err.quantite = 'Saisissez la quantité, par exemple 2 kg ou 12 pièces.'
    if (!(poids > 0)) err.poids = 'Saisissez un poids en kilos, par exemple 1,5.'
    if (!f.limite) err.limite = 'Choisissez une date limite.'
    else if (f.limite < s.jour) err.limite = 'Choisissez une date à venir.'
    setErreurs(err)
    if (Object.keys(err).length) return
    const besoin = { refugeId, commerceId: f.commerceId, produit, quantite, poids, limite: f.limite }
    if (b) agir((x) => modifier(x, b.id, besoin), 'Besoin modifié', { relais: () => b.id })
    else agir((x) => publier(x, besoin), 'Besoin publié', { relais: (x) => x.besoins.at(-1)!.id })
    fermer()
  }

  if (!commerces.length)
    return (
      <Fenetre titre="Publier un besoin" fermer={fermer}>
        <p>Aucun commerce ne fournit encore votre refuge. Vous pourrez publier dès qu’un commerçant l’aura ajouté.</p>
      </Fenetre>
    )

  return (
    <Fenetre titre={b ? 'Modifier le besoin' : 'Publier un besoin'} fermer={fermer}>
      <form onSubmit={envoyer} noValidate>
        <p className="encadre">Pas de produits frais : choisissez ce qui se conserve sans réfrigération.</p>
        <Champ libelle="Produit" erreur={erreurs.produit}>
          {(a) => <input {...a} value={f.produit} onChange={maj('produit')} />}
        </Champ>
        <div className="deux">
          <Champ libelle="Quantité" erreur={erreurs.quantite}>
            {(a) => <input {...a} value={f.quantite} onChange={maj('quantite')} />}
          </Champ>
          <Champ libelle="Poids estimé (kg)" erreur={erreurs.poids}>
            {(a) => <input {...a} inputMode="decimal" value={f.poids} onChange={maj('poids')} />}
          </Champ>
        </div>
        <Champ libelle="Commerce">
          {(a) => (
            <select {...a} value={f.commerceId} onChange={maj('commerceId')}>
              {commerces.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          )}
        </Champ>
        <Champ
          libelle="Date limite"
          erreur={erreurs.limite}
          aide={f.limite >= s.jour ? `${pluriel(passants, 'personne annoncée', 'personnes annoncées')} d’ici là` : undefined}
        >
          {(a) => <input {...a} type="date" min={s.jour} value={f.limite} onChange={maj('limite')} />}
        </Champ>
        <button className="principal">{b ? 'Enregistrer' : 'Publier le besoin'}</button>
      </form>
    </Fenetre>
  )
}

const ATTENDUS: Statut[] = ['valider', 'disponible', 'pris', 'montee']

export function Passages() {
  const { s, moi } = useApp()
  const refugeId = moi.refugeId!
  const [choisi, setChoisi] = useState<string | null>(null)
  const detail = useRef<HTMLDivElement>(null)
  const debut = lundi(s.jour)
  const fin = ajouterJours(debut, 20)
  const jour = !choisi || choisi < debut || choisi > fin ? s.jour : choisi

  useEffect(() => {
    if (choisi) detail.current?.scrollIntoView({ block: 'nearest' })
  }, [choisi])

  const attendus = s.besoins.filter((b) => b.refugeId === refugeId && ATTENDUS.includes(b.statut) && b.limite >= s.jour)
  const passages = s.passages.filter((p) => p.refugeId === refugeId && p.jour === jour)
  const echeances = attendus.filter((b) => b.limite === jour)

  return (
    <>
      <Panneau sous={nomRefuge(s, refugeId)}>Passages annoncés</Panneau>
      <div className="semaines">
        {[0, 7, 14].map((decalage) => {
          const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(debut, decalage + i))
          return (
            <Fragment key={decalage}>
              <div className="semaine">
                {jours.map((x) => {
                  const n = personnesLe(s, refugeId, x)
                  return (
                    <button
                      key={x}
                      className={x === s.jour ? 'case aujourdhui' : 'case'}
                      aria-pressed={x === jour}
                      aria-label={`${jourLong(x)}, ${pluriel(n, 'personne')}`}
                      onClick={() => setChoisi(x)}
                    >
                      <span>
                        {jourCourt(x).slice(0, 3)} {numero(x)} <i>{moisCourt(x)}</i>
                      </span>
                      <b>{n > 0 && <>{n} <i>pers.</i></>}</b>
                    </button>
                  )
                })}
                {attendus
                  .filter((b) => b.publieLe <= jours[6] && b.limite >= jours[0])
                  .map((b) => {
                    const de = Math.max(0, jours.indexOf(b.publieLe))
                    const a = b.limite > jours[6] ? 6 : jours.indexOf(b.limite)
                    const bords = `${b.publieLe >= jours[0] ? ' debut' : ''}${b.limite <= jours[6] ? ' fin' : ''}`
                    return (
                      <span key={b.id} className={`duree s-${b.statut}${bords}`} style={{ '--de': de + 1, '--a': a + 2 } as CSSProperties} aria-hidden>
                        {b.produit}
                      </span>
                    )
                  })}
              </div>
              <div aria-live="polite">
                {jours.includes(jour) && (
                  <div ref={detail} className="detail">
                    <h2 className="majuscule">{jourLong(jour)}</h2>
                    {passages.length ? (
                      <ul className="liste">
                        {passages.map((p) => (
                          <LignePassage key={p.id} p={p} />
                        ))}
                      </ul>
                    ) : (
                      <Vide>Aucun passage annoncé ce jour-là.</Vide>
                    )}
                    {echeances.length > 0 && (
                      <>
                        <h3>Attendus au plus tard ce jour</h3>
                        <ul className="liste">
                          {echeances.map((b) => (
                            <li key={b.id}>
                              <div>
                                <strong>{b.produit}</strong>
                                <span>{b.quantite}</span>
                              </div>
                              <Badge statut={b.statut} />
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
              </div>
            </Fragment>
          )
        })}
      </div>
      <p className="legende">
        Chaque trait va de la publication à la date limite.
        {ATTENDUS.map((x) => (
          <Badge key={x} statut={x} />
        ))}
      </p>
    </>
  )
}

function LignePassage({ p }: { p: Passage }) {
  const { s } = useApp()
  const produits = produitsDe(s, p.id)
  const personnes = pluriel(p.personnes, 'personne')
  return (
    <li className={p.annule ? 'annule' : undefined}>
      <div>
        <strong>{p.porteur ? porteur(s, p.id)!.nom : personnes}</strong>
        {p.porteur && <span>{personnes}</span>}
        {produits.length > 0 && <span>Monte : {produits.map((b) => b.produit).join(', ')}</span>}
      </div>
      {p.porteur && <span className="etat">Engagement {p.annule ? 'annulé' : p.confirme ? 'confirmé' : 'en attente'}</span>}
    </li>
  )
}

export function Facture() {
  const { s, moi } = useApp()
  const moisProposes = moisFactures(s, moi.refugeId!)
  const [choisi, setChoisi] = useState('')
  const mois = moisProposes.includes(choisi) ? choisi : s.jour.slice(0, 7)
  const f = facture(s, moi.refugeId!, mois)
  return (
    <>
      <Panneau sous={<span className="majuscule">{moisLong(mois + '-01')}</span>}>Facture du mois</Panneau>
      {moisProposes.length > 1 && (
        <div className="mois">
          <Champ libelle="Mois">
            {(a) => (
              <select {...a} value={mois} onChange={(e) => setChoisi(e.target.value)}>
                {moisProposes.map((m) => (
                  <option key={m} value={m}>
                    {moisLong(m + '-01').replace(/^./, (x) => x.toUpperCase())}
                  </option>
                ))}
              </select>
            )}
          </Champ>
        </div>
      )}
      {f.lignes.length ? (
        <>
          <table>
            <thead>
              <tr>
                <th>Retrait</th>
                <th>Produit</th>
                <th>Commerce</th>
                <th>Randonneur</th>
                <th className="montant">Montant</th>
              </tr>
            </thead>
            <tbody>
              {f.lignes.map((b) => (
                <tr key={b.id}>
                  <td>{jourCourt(b.retireLe!)}</td>
                  <td>
                    <strong>{b.produit}</strong>
                    {b.statut === 'perdu' && <span className="rembourser">À rembourser par CordiA</span>}
                  </td>
                  <td>{nomCommerce(s, b.commerceId)}</td>
                  <td>{porteur(s, b.passageId)?.nom}</td>
                  <td className="montant">{euros(b.prix!)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="totaux">
            {f.parCommerce.map((c) => (
              <div key={c.commerceId}>
                <dt>{nomCommerce(s, c.commerceId)}</dt>
                <dd>{euros(c.total)}</dd>
              </div>
            ))}
            <div className="total">
              <dt>Total à régler aux commerces</dt>
              <dd>{euros(f.total)}</dd>
            </div>
            {f.aRembourser > 0 && (
              <div>
                <dt>Dont à rembourser par CordiA</dt>
                <dd>{euros(f.aRembourser)}</dd>
              </div>
            )}
          </dl>
        </>
      ) : (
        <Vide>Aucun retrait ce mois-ci. Chaque produit apparaît ici quand un randonneur le retire chez le commerçant.</Vide>
      )}
      <p className="encadre">CordiA rembourse le coût des produits qui n’arrivent pas.</p>
    </>
  )
}

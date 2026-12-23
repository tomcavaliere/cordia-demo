import { useEffect, useRef, useState } from 'react'
import * as L from 'leaflet'
import { LocateFixed } from 'lucide-react'
import { altitude, pluriel, useApp } from './commun.tsx'
import { aMonter, plusProche } from './regles.ts'
import type { Position } from './types.ts'

const FONDS = {
  'Plan IGN': {
    url: 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
    source: '© <a href="https://geoservices.ign.fr">IGN</a>',
  },
  OpenStreetMap: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    source: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
}
type Fond = keyof typeof FONDS

const MAISON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 4l9 7M6 9v11h12V9M10 20v-6h4v6"/></svg>'
const lieu = (p: Position): L.LatLngTuple => [p.latitude, p.longitude]

export function Carte() {
  const { s, aller } = useApp()
  const boite = useRef<HTMLDivElement>(null)
  const carte = useRef<L.Map>(null)
  const reperes = useRef(new Map<string, L.Marker>())
  const fiche = useRef<HTMLElement>(null)
  const moi = useRef<L.Marker>(null)
  const [choisiId, setChoisiId] = useState<string>()
  const [fond, setFond] = useState<Fond>('Plan IGN')
  const [fondAbsent, setFondAbsent] = useState(false)
  const [recherche, setRecherche] = useState(false)
  const [etat, setEtat] = useState('')
  const choisi = s.refuges.find((r) => r.id === choisiId)
  const n = choisi ? aMonter(s, choisi.id).length : 0

  // Laisse la place des boutons posés sur la carte.
  const cadrer = (points: Position[]) =>
    carte.current!.fitBounds(L.latLngBounds(points.map(lieu)), { paddingTopLeft: [60, 32], paddingBottomRight: [32, 92], maxZoom: 13 })

  useEffect(() => {
    const anime = !matchMedia('(prefers-reduced-motion: reduce)').matches
    const c = L.map(boite.current!, {
      zoomControl: false, maxZoom: 18, zoomAnimation: anime, fadeAnimation: anime, markerZoomAnimation: anime, inertia: anime,
    })
    carte.current = c
    c.attributionControl.setPrefix(false)
    L.control.zoom({ zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(c)
    cadrer(s.refuges)
    for (const r of s.refuges) {
      const m = L.marker(lieu(r), { icon: L.divIcon({ className: 'repere', iconSize: [44, 44] }) }).addTo(c)
      m.on('click', () => setChoisiId(r.id))
      m.on('keydown', ({ originalEvent: e }) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        setChoisiId(r.id)
      })
      reperes.current.set(r.id, m)
    }
    return () => {
      c.remove()
      carte.current = null
      moi.current = null
      reperes.current.clear()
    }
  }, [])

  useEffect(() => {
    for (const r of s.refuges) {
      const m = reperes.current.get(r.id)!
      const e = m.getElement()!
      const produits = aMonter(s, r.id).length
      e.innerHTML = MAISON + (produits ? `<b class="pastille">${produits}</b>` : '')
      e.classList.toggle('demande', produits > 0)
      e.classList.toggle('choisi', r.id === choisiId)
      e.setAttribute('aria-label', `${r.nom}, ${produits ? `${pluriel(produits, 'produit')} à monter` : 'rien à monter'}`)
      e.setAttribute('aria-pressed', String(r.id === choisiId))
      m.setZIndexOffset(r.id === choisiId ? 1000 : 0)
    }
  }, [s, choisiId])

  useEffect(() => {
    const { url, source } = FONDS[fond]
    const tuiles = L.tileLayer(url, { attribution: source, maxZoom: 18 })
    // Une tuile manquante ne compte pas : le fond est absent quand aucune n'arrive.
    let arrivees = 0
    tuiles.on('loading', () => { arrivees = 0 })
    tuiles.on('tileload', () => {
      arrivees++
      setFondAbsent(false)
    })
    tuiles.on('load', () => setFondAbsent(!arrivees))
    tuiles.addTo(carte.current!)
    return () => {
      tuiles.remove()
    }
  }, [fond])

  useEffect(() => {
    fiche.current?.scrollIntoView({ block: 'nearest' })
  }, [choisiId])

  const localiser = () => {
    setRecherche(true)
    setEtat('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // La carte a pu être fermée pendant la recherche.
        if (!carte.current) return
        const proche = plusProche(s.refuges, coords)
        moi.current?.remove()
        moi.current = L.marker(lieu(coords), { icon: L.divIcon({ className: 'moi', iconSize: [20, 20] }), interactive: false, keyboard: false })
          .bindTooltip('Vous', { permanent: true, direction: 'bottom', offset: [0, 10] })
          .addTo(carte.current)
        cadrer([coords, proche])
        setChoisiId(proche.id)
        setRecherche(false)
        setEtat(`Refuge le plus proche : ${proche.nom}.`)
      },
      (e) => {
        setRecherche(false)
        setEtat(
          e.code === e.PERMISSION_DENIED
            ? 'Position refusée. Autorisez la localisation dans votre navigateur, puis réessayez.'
            : 'Position introuvable. Vérifiez que la localisation est activée, puis réessayez.',
        )
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  return (
    <>
      <div className="carte">
        <div ref={boite} className="fond" role="region" aria-label="Carte des refuges" />
        <div className="sur-carte">
          <select aria-label="Fond de carte" value={fond} onChange={(e) => setFond(e.target.value as Fond)}>
            {Object.keys(FONDS).map((nom) => (
              <option key={nom}>{nom}</option>
            ))}
          </select>
          <button className="secondaire" disabled={recherche} onClick={localiser}>
            <LocateFixed aria-hidden /> {recherche ? 'Recherche…' : 'Me localiser'}
          </button>
        </div>
      </div>
      <p className="aide">Refuges et positions fictifs.</p>
      <div role="status">
        {fondAbsent && <p className="encadre">Le fond de carte ne se charge pas. Vérifiez votre connexion, changez de fond ou passez à la liste.</p>}
        {etat && <p className="etat-position">{etat}</p>}
      </div>
      {choisi ? (
        <section ref={fiche} className="refuge-choisi">
          <div>
            <h2>{choisi.nom}</h2>
            <p className="etat">
              {choisi.massif}, {altitude(choisi.altitude)}
            </p>
          </div>
          <span className={n ? 'badge s-disponible' : 'etat'}>{n ? `${pluriel(n, 'produit')} à monter` : 'Rien à monter'}</span>
          <button className="principal" onClick={() => aller({ nom: 'refuge', refugeId: choisi.id })}>
            Voir le refuge
          </button>
        </section>
      ) : (
        <p className="vide">Choisissez un refuge sur la carte.</p>
      )}
    </>
  )
}

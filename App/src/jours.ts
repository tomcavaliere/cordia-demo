/** Les jours sont des textes AAAA-MM-JJ : ils se comparent avec < et >. */
const date = (jour: string) => new Date(jour + 'T12:00:00Z')
const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' })
  return (jour: string) => f.format(date(jour))
}

export const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())

export function ajouterJours(jour: string, n: number) {
  const d = date(jour)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const ecartJours = (de: string, a: string) => Math.round((date(a).getTime() - date(de).getTime()) / 86_400_000)

export const lundi = (jour: string) => ajouterJours(jour, -((date(jour).getUTCDay() + 6) % 7))

export const jourCourt = format({ weekday: 'short', day: 'numeric', month: 'short' })
export const jourLong = format({ weekday: 'long', day: 'numeric', month: 'long' })
export const moisLong = format({ month: 'long', year: 'numeric' })
export const moisCourt = format({ month: 'short' })
export const numero = (jour: string) => Number(jour.slice(8))

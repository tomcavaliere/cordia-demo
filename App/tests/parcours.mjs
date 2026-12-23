// Suit un besoin de la publication à la livraison, à travers les trois rôles, sur téléphone et ordinateur.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

await build({ logLevel: 'error' })
const serveur = await preview({ preview: { port: 4199 }, logLevel: 'error' })
const url = serveur.resolvedUrls.local[0]
const navigateur = await chromium.launch({ channel: 'chrome' })

try {
  await Promise.all([390, 1366].map(async (width) => {
    const page = await navigateur.newPage({ viewport: { width, height: 800 }, locale: 'fr-FR' })
    page.setDefaultTimeout(5000)
    const erreurs = []
    page.on('pageerror', (e) => erreurs.push(e.message))
    page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()))

    let n = 0
    const vue = async (nom) => {
      const depasse = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(depasse <= 0, `${nom} dépasse de ${depasse} px à ${width} px`)
      await page.screenshot({ path: `captures/${width}-${String(++n).padStart(2, '0')}-${nom}.png`, fullPage: true, animations: 'disabled' })
    }
    const bouton = (name) => page.getByRole('button', { name })
    const ligne = (texte) => page.getByRole('listitem').filter({ hasText: texte }).last()
    const menu = (name) => page.getByRole('navigation').getByRole('button', { name }).click()
    const role = async (name) => {
      if (await bouton('Changer de rôle').count()) await bouton('Changer de rôle').click()
      await bouton(name).click()
    }
    const jour = (dans) => page.evaluate((d) => {
      const x = new Date(Date.now() + d * 864e5)
      return x.toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' })
    }, dans)

    await page.goto(url)
    await vue('accueil')

    await role(/Marion Faure/)
    await vue('besoins')
    await bouton('Publier un besoin').click()
    await bouton('Publier le besoin').click()
    await page.getByText('Saisissez le produit.').waitFor()
    await vue('publication')
    await page.getByLabel('Produit').fill('Sucre roux')
    await page.getByLabel('Quantité').fill('5 paquets')
    await page.getByLabel('Poids estimé').fill('2,5')
    await page.getByLabel('Commerce').selectOption('Boulangerie du village')
    await page.getByLabel('Date limite').fill(await jour(9))
    await bouton('Publier le besoin').click()
    await bouton(/Sucre roux/).waitFor()
    await menu(/Passages/)
    await vue('passages')
    const [texte, fond] = await page.locator('.case.aujourdhui').evaluate((c) => [getComputedStyle(c.firstElementChild).color, getComputedStyle(c).backgroundColor])
    if (texte === fond) erreurs.push('la date du jour sélectionné est illisible')
    await menu(/Facture/)
    await vue('facture')

    await role(/Boulangerie du village/)
    await vue('demandes')
    await ligne('Sucre roux').getByRole('button', { name: 'Disponible', exact: true }).click()
    await page.getByLabel('Prix total').fill('12,50')
    await vue('prix')
    await bouton('Confirmer la disponibilité').click()

    await role(/Léa Martin/)
    await vue('refuges')
    if (width >= 900) {
      const visible = await page.locator('.compte strong').evaluate((e) => {
        const { x, y } = e.getBoundingClientRect()
        return document.elementFromPoint(x + 5, y + 5) === e
      })
      if (!visible) erreurs.push('le menu recouvre le bas de la colonne')
    }
    await menu(/Notifications/)
    await ligne('Sucre roux').getByText('Nouveau', { exact: true }).waitFor()
    await vue('notifications')
    if (await page.getByText('..').count()) erreurs.push('double point dans une notification')
    await ligne('Sucre roux').getByRole('button', { name: 'Voir le refuge' }).click()
    assert.equal(await page.getByLabel('Jour', { exact: true }).inputValue(), await jour(2), 'le passage prévu est proposé')
    await page.getByLabel(/Sucre roux/).check()
    await vue('refuge')
    assert.equal(await page.getByText('12,50').count(), 0, 'le randonneur ne voit pas les prix')
    await bouton('Mettre à jour et monter 1 produit').click()
    await page.getByText('Boulangerie du village.').waitFor()
    await menu(/Mes passages/)
    await vue('mes-passages')
    await bouton('Confirmer mon engagement').click()
    await page.getByText('Engagement confirmé').first().waitFor()

    await role(/Boulangerie du village/)
    await menu(/Retraits/)
    await vue('retraits')
    await ligne('Sucre roux').getByRole('button', { name: 'Confirmer le retrait' }).click()

    await role(/Marion Faure/)
    await bouton(/Sucre roux/).click()
    await vue('fiche')
    await bouton('Confirmer la réception').click()
    assert.ok(await page.locator('.etape-5').getByText('Sucre roux').isVisible(), 'produit livré')
    await bouton(/Pain de campagne/).click()
    await bouton('Pas arrivé').click()
    await menu(/Facture/)
    await page.getByText('À rembourser par CordiA', { exact: true }).waitFor()
    await vue('facture-finale')

    await bouton('Jour suivant').click()
    await menu(/Passages/)
    await page.getByText('Engagement annulé').waitFor()
    await vue('annulation')
    await bouton('Revenir à aujourd’hui').click()

    await bouton('Changer de rôle').click()
    await bouton('Créer un compte').click()
    await bouton('Créer mon compte').click()
    await page.getByText('18 ans ou plus.').waitFor()
    await vue('compte')
    await page.getByLabel('Commerçant').check()
    await page.getByLabel('Nom', { exact: true }).fill('Ana Test')
    await page.getByLabel('E-mail').fill('ana@test.demo')
    await page.getByLabel('Mot de passe').fill('secret')
    await page.getByLabel('Nom du commerce').fill('Fournil du col')
    await page.getByLabel('Refuge de la Dent Grise').check()
    await bouton('Créer mon compte').click()
    await page.getByText('Aucune demande en attente').waitFor()

    assert.deepEqual(erreurs, [], 'aucune erreur dans le navigateur')
    console.log(`${width} px : parcours complet`)
    await page.close()
  }))
} finally {
  await navigateur.close()
  await new Promise((fin) => serveur.httpServer.close(fin))
}

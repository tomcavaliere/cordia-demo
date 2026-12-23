// Suit un besoin de la publication à la livraison, à travers les trois rôles, sur téléphone et ordinateur.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

await build({ logLevel: 'error' })
const serveur = await preview({ preview: { port: 4199 }, logLevel: 'error' })
const url = serveur.resolvedUrls.local[0]
const navigateur = await chromium.launch({ channel: 'chrome' })

try {
  await Promise.all([360, 390, 1366].map(async (width) => {
    const page = await navigateur.newPage({
      viewport: { width, height: 800 }, locale: 'fr-FR',
      permissions: ['geolocation'], geolocation: { latitude: 45.19, longitude: 5.72 },
    })
    page.setDefaultTimeout(5000)
    const erreurs = []
    page.on('pageerror', (e) => erreurs.push(e.message))
    page.on('console', (m) => m.type() === 'error' && !(reseauCoupe && m.text().includes('ERR_FAILED')) && erreurs.push(m.text()))

    // Fonds de carte simulés, et demandes de position comptées puis pilotées par « reponse ».
    let reseauCoupe = false
    await page.route(/data\.geopf\.fr|tile\.openstreetmap\.org/, (r) => (reseauCoupe ? r.abort() : r.fulfill({ path: 'public/icone.png' })))
    await page.addInitScript(() => {
      window.demandes = 0
      const lire = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation)
      navigator.geolocation.getCurrentPosition = (ok, non, options) => {
        window.demandes++
        if (window.reponse === 'refus') non({ code: 1, PERMISSION_DENIED: 1 })
        else if (window.reponse === 'attente') window.finir = () => ok({ coords: { latitude: 45, longitude: 6 } })
        else lire(ok, non, options)
      }
    })

    // Visible sans défiler, et pas caché sous la barre du haut ou le menu du bas.
    const aLEcran = (cible) => cible.evaluate((e) => {
      const b = e.getBoundingClientRect()
      return e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + 3)) && e.contains(document.elementFromPoint(b.x + b.width / 2, b.bottom - 3))
    })
    let n = 0
    const vue = async (nom) => {
      const depasse = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(depasse <= 0, `${nom} dépasse de ${depasse} px à ${width} px`)
      if (await page.locator('dialog, .accueil').count() === 0) assert.ok(await aLEcran(bouton('Changer de rôle')), `« Changer de rôle » hors écran : ${nom}`)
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
      return new Date(Date.UTC(2027, 6, 7 + d)).toISOString().slice(0, 10)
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
    await page.getByText('Engagement annulé', { exact: true }).waitFor()
    await vue('annulation')
    await bouton('Revenir au premier jour').click()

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

    // Carte des refuges
    await role(/Léa Martin/)
    const reperes = page.locator('.carte .repere')
    const repere = (nom) => page.locator('.carte').getByRole('button', { name: nom })
    assert.equal(await reperes.count(), 7, 'un repère par refuge')
    await repere('Refuge de la Dent Grise, rien à monter').waitFor()
    const chevauche = await reperes.evaluateAll((es) => {
      const b = es.map((e) => e.getBoundingClientRect())
      return b.some((x, i) => b.some((y, k) => k > i && x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom))
    })
    assert.ok(!chevauche, 'les repères ne se chevauchent pas')

    // Massifs et commerces
    const visibles = page.locator('.carte .repere:visible')
    const commerces = page.locator('.carte .commerce')
    const massif = page.getByLabel('Massif')
    // Repères et noms entièrement dans la carte, sans se recouvrir.
    const lisibles = (nom) => page.waitForFunction(() => {
      const cadre = document.querySelector('.carte').getBoundingClientRect()
      const b = [...document.querySelectorAll('.carte .choisi, .carte .commerce, .carte .leaflet-tooltip, .sur-carte > *, .leaflet-control-zoom')].map((e) => e.getBoundingClientRect())
      return b.every((x) => x.left >= cadre.left && x.right <= cadre.right && x.top >= cadre.top && x.bottom <= cadre.bottom)
        && !b.some((x, i) => b.some((y, k) => k > i && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1))
    }).catch(async () => { await vue(`illisible-${nom}`); erreurs.push(`commerces illisibles : ${nom}`) })
    assert.equal(await commerces.count(), 0, 'aucun commerce avant le choix')
    await massif.selectOption('Écrins')
    assert.equal(await visibles.count(), 2, 'seuls les refuges des Écrins')
    await vue('massif')
    await repere('Refuge du Vallon Clair').click()
    assert.equal(await commerces.count(), 1)
    await massif.selectOption('Belledonne')
    assert.equal(await commerces.count(), 0, 'refuge choisi hors du massif')
    await page.getByText('Choisissez un refuge sur la carte.').waitFor()
    await massif.selectOption('Chartreuse')
    await bouton('Me localiser').click()
    await page.getByText('Refuge le plus proche : Refuge du Lac Noir').waitFor()
    assert.equal(await massif.inputValue(), '', 'le filtre laisse voir le refuge le plus proche')
    await bouton('Liste').click()
    await bouton('Carte').click()
    await page.evaluate(() => { window.demandes = 0 })
    for (const nom of ['Lac Noir', 'Combe Grise', 'Hauts Pâturages', 'Aiguille Rousse', 'Vallon Clair', 'Col des Marmottes', 'Dent Grise']) {
      await repere(nom).focus()
      await page.keyboard.press('Enter')
      await lisibles(nom)
      assert.equal(await page.locator('.carte .repere.retrait').count(), 6, 'les autres refuges sont en retrait')
      if (nom === 'Lac Noir' || nom === 'Vallon Clair') await vue(`commerces-${nom}`)
      if (nom === 'Dent Grise') {
        assert.equal(await commerces.count(), 1, 'un commerce sans position n’a pas de repère')
        await page.locator('.refuge-choisi').getByText('Magasin du bourg et Fournil du col').waitFor()
      }
      await page.keyboard.press('Escape')
      assert.equal(await commerces.count(), 0, 'choix annulé au clavier')
    }
    await repere('Refuge du Lac Noir').click()
    assert.equal(await commerces.count(), 2)
    await lisibles('Lac Noir au clic')
    await page.locator('.carte .fond').click({ position: { x: 150, y: 12 } })
    assert.equal(await commerces.count(), 0, 'choix annulé en touchant le fond')

    await repere('Refuge du Lac Noir, 3 produits à monter').focus()
    await page.keyboard.press('Enter')
    await vue('carte')
    const mesures = await page.evaluate(() => {
      const zoom = document.querySelector('.leaflet-control-zoom-in').getBoundingClientRect()
      const cible = document.querySelector('.refuge-choisi button').getBoundingClientRect()
      return {
        rond: getComputedStyle(document.querySelector('.repere')).display,
        zoom: [zoom.width, zoom.height],
        visible: document.elementFromPoint(cible.x + cible.width / 2, cible.bottom - 2)?.textContent === 'Voir le refuge',
      }
    })
    if (mesures.rond !== 'grid') erreurs.push(`repère déformé : ${mesures.rond}`)
    if (Math.min(...mesures.zoom) < 44) erreurs.push(`boutons de zoom trop petits : ${mesures.zoom}`)
    if (!mesures.visible) erreurs.push('le refuge choisi est hors de l’écran')
    await bouton('Voir le refuge').click()
    await page.getByRole('heading', { name: 'Refuge du Lac Noir' }).waitFor()
    await bouton('Tous les refuges').click()
    assert.equal(await reperes.count(), 7, 'retour sur la carte')
    await bouton('Liste').click()
    assert.equal(await reperes.count(), 0)
    await vue('liste')
    await bouton(/Refuge du Vallon Clair/).click()
    await bouton('Tous les refuges').click()
    await bouton(/Refuge du Vallon Clair/).waitFor()
    await bouton('Carte').click()

    const demandes = () => page.evaluate(() => window.demandes)
    assert.equal(await demandes(), 0, 'aucune demande de position avant le clic')
    await bouton('Me localiser').click()
    await page.getByText('Refuge le plus proche : Refuge du Lac Noir').waitFor()
    assert.equal(await demandes(), 1)
    await vue('position')
    await page.context().setGeolocation({ latitude: 48.85, longitude: 2.35 })
    await bouton('Me localiser').click()
    await page.getByText('Refuge le plus proche : Refuge des Hauts Pâturages').waitFor()
    await page.waitForFunction(() => {
      const cadre = document.querySelector('.carte').getBoundingClientRect()
      return [...document.querySelectorAll('.carte .moi, .carte .choisi')].filter((e) => {
        const b = e.getBoundingClientRect()
        return b.left >= cadre.left && b.right <= cadre.right && b.top >= cadre.top && b.bottom <= cadre.bottom
      }).length === 2
    })
    await page.evaluate(() => { window.reponse = 'refus' })
    await bouton('Me localiser').click()
    await page.getByText('Position refusée').waitFor()
    await vue('position-refusee')
    await page.evaluate(() => { window.reponse = 'attente' })
    await bouton('Me localiser').click()
    await bouton('Liste').click()
    await page.evaluate(() => window.finir())
    await bouton('Carte').click()

    for (let i = 0; i < 7; i++) await bouton('Jour suivant').click()
    await repere('Refuge du Lac Noir, 2 produits à monter').waitFor()

    reseauCoupe = true
    await page.getByLabel('Fond de carte').selectOption('OpenStreetMap')
    await page.getByText('Le fond de carte ne se charge pas').waitFor()
    assert.equal(await reperes.count(), 7, 'les repères restent sans réseau')
    await vue('fond-absent')
    const source = await page.locator('.leaflet-control-attribution').textContent()
    if (source !== '© OpenStreetMap') erreurs.push(`mention de source : ${source}`)
    reseauCoupe = false
    await page.getByLabel('Fond de carte').selectOption('Plan IGN')
    await page.getByText('Le fond de carte ne se charge pas').waitFor({ state: 'detached' })

    // Relais : du café de l'épicerie jusqu'à « Livré », sans repasser par l'accueil
    await page.reload()
    await page.getByText('commencez par la gardienne').waitFor()
    for (const nom of ['Épicerie de la vallée', 'Magasin du bourg', 'Refuge de la Combe Grise']) await bouton(nom).waitFor()
    await role(/Léa Martin/)
    await repere('Refuge du Lac Noir, 2 produits à monter').click()
    await bouton('Voir le refuge').click()
    await page.getByLabel(/Café moulu/).check()
    await page.getByLabel('Jour', { exact: true }).fill(await jour(1))
    await bouton('Annoncer et monter 1 produit').click()
    assert.ok(await aLEcran(page.locator('main .encadre')), 'le lieu de retrait est à l’écran')
    await vue('relais')
    await bouton('Continuer avec Épicerie de la vallée').click()
    await ligne('Café moulu').getByRole('button', { name: 'Confirmer le retrait' }).click()
    await bouton('Continuer avec Marion Faure').click()
    await bouton(/Café moulu/).click()
    await bouton('Confirmer la réception').click()
    assert.ok(await page.locator('.etiquette').evaluateAll((es) => es.some((e) => e.getAnimations().length)), 'le produit glisse')
    assert.ok(await page.locator('.etape-5').getByText('Café moulu').isVisible())
    assert.equal(await bouton(/^Continuer avec/).count(), 0, 'fin de la chaîne')

    // Annuler, modifier, supprimer
    await bouton(/Pain de campagne/).click()
    await bouton('Pas arrivé').click()
    await bouton('Annuler').click()
    await page.locator('.etape-4').getByText('Pain de campagne').waitFor()
    await bouton(/Farine de sarrasin/).click()
    await bouton('Modifier').click()
    assert.equal(await page.getByLabel('Quantité').inputValue(), '3 kg')
    await page.getByLabel('Quantité').fill('4 kg')
    await bouton('Enregistrer').click()
    await bouton(/Farine de sarrasin 4 kg/).click()
    await bouton('Supprimer').click()
    assert.equal(await bouton(/Farine de sarrasin/).count(), 0)
    await bouton('Annuler').click()
    await bouton(/Farine de sarrasin 4 kg/).waitFor()

    // Clavier, et texte sélectionné jusqu'en dehors de la fenêtre
    await bouton('Publier un besoin').focus()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid', 'focus visible sur « À valider »')
    await bouton('Publier un besoin').click()
    await page.getByLabel('Produit').fill('Sucre')
    const champ = await page.getByLabel('Produit').boundingBox()
    await page.mouse.move(champ.x + 40, champ.y + 20)
    await page.mouse.down()
    await page.mouse.move(champ.x + 40, 20, { steps: 4 })
    await page.mouse.up()
    assert.equal(await page.getByLabel('Produit').inputValue(), 'Sucre', 'la saisie est gardée')
    await page.mouse.click(5, 5)
    await page.locator('dialog').waitFor({ state: 'detached' })

    // Passages, facture de juin, jour suivant
    await menu(/Passages/)
    for (const nom of [/^dimanche 11 juillet/, /^vendredi 16 juillet/, /^dimanche 25 juillet/]) {
      await bouton(nom).click()
      await page.waitForTimeout(50)
      assert.ok(await aLEcran(page.locator('.detail h2')), `détail du jour à l’écran : ${nom}`)
    }
    await vue('jour-choisi')
    await menu(/Facture/)
    await page.getByLabel('Mois').selectOption('Juin 2027')
    await page.getByText('Miel de montagne').waitFor()
    await vue('facture-juin')
    await role(/Boulangerie du village/)
    await bouton('Indisponible').click()
    await bouton('Annuler').click()
    await ligne('Biscuits aux noix').waitFor()
    await role(/Léa Martin/)
    await menu(/Notifications/)
    await bouton('Jour suivant').click()
    await page.getByText('1 engagement annulé faute de confirmation. De nouveau à monter : Croissants.').waitFor()
    await page.waitForTimeout(200)
    assert.ok(await page.getByText('1 engagement annulé').isVisible(), 'le résumé reste affiché')
    await vue('jour-suivant')

    assert.deepEqual(erreurs, [], 'aucune erreur dans le navigateur')
    console.log(`${width} px : parcours complet`)
    await page.close()
  }))
} finally {
  await navigateur.close()
  await new Promise((fin) => serveur.httpServer.close(fin))
}

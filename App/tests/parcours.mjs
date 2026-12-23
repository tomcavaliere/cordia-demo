// Suit un besoin de la publication à la livraison, à travers les trois rôles, sur téléphone et ordinateur.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { build, preview } from 'vite'

await build({ logLevel: 'error' })
const serveur = await preview({ preview: { port: 4199 }, logLevel: 'error' })
const url = serveur.resolvedUrls.local[0]
const navigateur = await chromium.launch({ channel: 'chrome' })
const safari = await webkit.launch()

try {
  await Promise.all([carteAuDoigt(), dateVide(), texteAgrandi(), nomsEtStructure(), ...[360, 390, 1366].map(async (width) => {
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
    for (const nom of [/^dim 11 juil/, /^ven 16 juil/, /^dim 25 juil/]) {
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
  })])
} finally {
  await navigateur.close()
  await safari.close()
  await new Promise((fin) => serveur.httpServer.close(fin))
}

async function ouvrir(nav, options, compte) {
  const page = await nav.newPage({ locale: 'fr-FR', viewport: { width: 390, height: 800 }, ...options })
  page.setDefaultTimeout(5000)
  await page.route(/data\.geopf\.fr|tile\.openstreetmap\.org/, (r) => r.fulfill({ path: 'public/icone.png' }))
  await page.goto(url)
  await page.getByRole('button', { name: compte }).click()
  return page
}

// Un doigt fait défiler la page, deux doigts déplacent la carte, la souris la déplace toujours.
async function carteAuDoigt() {
  for (const viewport of [{ width: 390, height: 800 }, { width: 844, height: 390 }]) {
    const page = await ouvrir(navigateur, { viewport, hasTouch: true, isMobile: true }, /Léa Martin/)
    const cdp = await page.context().newCDPSession(page)
    const aide = page.getByText('Utilisez deux doigts pour déplacer la carte.')
    const cadre = await page.locator('.carte .fond').boundingBox()
    if (viewport.height < 800) await page.evaluate((y) => window.scrollTo(0, y), cadre.y - 100)
    const place = () => page.locator('.carte .repere').first().evaluate((e) => {
      const [a, b] = [e, document.querySelector('.carte')].map((x) => x.getBoundingClientRect())
      return [Math.round(a.x - b.x), Math.round(a.y - b.y)]
    })
    const [x, y] = [viewport.width / 2, viewport.height < 800 ? 200 : 450]
    const [avant, haut] = [await place(), await page.evaluate(() => scrollY)]
    assert.equal(await aide.count(), 0)
    await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -100, gestureSourceType: 'touch', speed: 600 })
    await aide.waitFor()
    assert.ok(await page.evaluate(() => scrollY) > haut + 50, `un doigt sur la carte fait défiler la page (${viewport.width} px)`)
    assert.deepEqual(await place(), avant, 'un doigt ne déplace pas la carte')
    await page.screenshot({ path: `captures/doigt-${viewport.width}.png` })
    await aide.waitFor({ state: 'detached' })
    const doigts = (type, dx) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - 40 + dx, y, id: 0 }, { x: x + 40 + dx, y, id: 1 }] })
    await doigts('touchStart', 0)
    for (const dx of [20, 40, 60]) await doigts('touchMove', dx)
    await page.waitForTimeout(100)
    await doigts('touchEnd')
    await page.waitForTimeout(400)
    assert.ok((await place())[0] > avant[0] + 40, 'deux doigts déplacent la carte')
    await page.close()
  }
  const page = await ouvrir(navigateur, { viewport: { width: 1366, height: 800 } }, /Léa Martin/)
  const repere = page.locator('.carte .repere').first()
  const { x } = await repere.boundingBox()
  const b = await page.locator('.carte .fond').boundingBox()
  await page.mouse.move(b.x + 400, b.y + 40)
  await page.mouse.down()
  await page.mouse.move(b.x + 460, b.y + 40, { steps: 4 })
  await page.mouse.up()
  assert.ok((await repere.boundingBox()).x > x + 40, 'la souris déplace la carte')
  await page.close()
  console.log('carte au doigt : complet')
}

// Safari écrit la date réelle dans un champ vide : elle ne doit pas se voir.
async function dateVide() {
  for (const compte of [/Marion Faure/, /Léa Martin/]) {
    const page = await ouvrir(safari, { viewport: { width: 1366, height: 800 } }, compte)
    if (compte.test('Marion Faure')) await page.getByRole('button', { name: 'Publier un besoin' }).click()
    else {
      await page.getByRole('button', { name: 'Refuge du Lac Noir' }).click()
      await page.getByRole('button', { name: 'Voir le refuge' }).click()
    }
    const champ = page.locator('input[type=date]')
    const image = async () => (await champ.screenshot({ animations: 'disabled' })).toString('base64')
    await page.waitForTimeout(300)
    const vide = await image()
    const style = await page.addStyleTag({ content: 'input::-webkit-datetime-edit { visibility: hidden }' })
    assert.ok(vide === await image(), 'une date vide a l’air vide')
    await champ.fill('2027-07-15')
    const cachee = await image()
    await style.evaluate((e) => e.remove())
    assert.ok(cachee !== await image(), 'une date choisie se lit')
    await page.close()
  }
  console.log('date vide : complet')
}

// Texte à 200 % : rien ne dépasse, les jours ne se chevauchent pas, la barre laisse la place au contenu.
async function texteAgrandi() {
  const page = await ouvrir(navigateur, {}, /Marion Faure/)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  const verifier = async (nom) => {
    await page.screenshot({ path: `captures/texte200-${nom}.png` })
    const m = await page.evaluate(() => {
      const texte = (e) => {
        const r = document.createRange()
        r.selectNodeContents(e)
        // Le mois est masqué sur téléphone.
        if (e.querySelector('i')) r.setEndBefore(e.querySelector('i'))
        return r.getBoundingClientRect()
      }
      const jours = [...document.querySelectorAll('.case > span')].map(texte)
      return {
        depasse: document.documentElement.scrollWidth - innerWidth,
        barre: document.querySelector('.barre').offsetHeight,
        menu: [...document.querySelectorAll('.cote nav button > span')].filter((e) => texte(e).right > innerWidth).length,
        jours: jours.filter((a, i) => jours.some((b, k) => k > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length,
        coupes: [...document.querySelectorAll('.duree')].filter((e) => e.scrollHeight > e.clientHeight).length,
      }
    })
    assert.ok(m.barre <= 160, `barre de ${m.barre} px à 200 % : ${nom}`)
    assert.deepEqual({ ...m, barre: 0 }, { depasse: 0, barre: 0, menu: 0, jours: 0, coupes: 0 }, `texte à 200 % : ${nom}`)
  }
  await verifier('besoins')
  await page.getByRole('button', { name: /Passages/ }).click()
  await verifier('passages')
  for (const [compte, nom] of [[/Boulangerie du village/, 'demandes'], [/Léa Martin/, 'refuges']]) {
    await page.getByRole('button', { name: 'Changer de rôle' }).click()
    await page.getByRole('button', { name: compte }).click()
    await verifier(nom)
  }
  console.log('texte à 200 % : complet')
  await page.close()
}

// Le nom lu d'un jour commence par ce qui est écrit ; la barre est un en-tête ; aucun niveau de titre n'est sauté.
async function nomsEtStructure() {
  const page = await ouvrir(navigateur, {}, /Marion Faure/)
  await page.getByRole('banner').getByRole('button', { name: 'Changer de rôle' }).waitFor()
  await page.getByRole('button', { name: /Passages/ }).click()
  await page.getByRole('button', { name: 'mer 7 juil. 2 pers.', exact: true }).waitFor()
  await page.getByRole('button', { name: 'mar 6 juil. 0 pers.', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Changer de rôle' }).click()
  await page.getByRole('button', { name: /Léa Martin/ }).click()
  await page.getByRole('button', { name: /Mes passages/ }).click()
  const niveaux = await page.locator('main').locator('h1, h2, h3').evaluateAll((es) => es.map((e) => Number(e.tagName[1])))
  assert.ok(niveaux.every((n, i) => n <= (niveaux[i - 1] ?? 0) + 1), `niveaux de titre : ${niveaux}`)
  console.log('noms et structure : complet')
  await page.close()
}

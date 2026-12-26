/* The picture a link to each of the owner's other charts shows: the card
 * tools/og-image.js draws for the site, with the chart's own name,
 * description and logo. build.py lists them in dist/chart-cards.json and
 * puts the site's card in each chart's page until this draws its own.
 *
 *     node tools/chart-cards.js [dist]
 *
 * CI runs it after the build and never fails a publish on it.
 */
const fs = require('fs'), path = require('path');
const {card, fitWords, openBrowser} = require('./og-image.js');

const DIST = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist'));

(async () => {
  const listed = path.join(DIST, 'chart-cards.json');
  if(!fs.existsSync(listed)) return;
  const cards = JSON.parse(fs.readFileSync(listed, 'utf8'));
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await openBrowser();
  try{
    const ctx = await browser.newContext({viewport: {width: 1200, height: 630}, deviceScaleFactor: 1, ignoreHTTPSErrors: !!proxy});
    const page = await ctx.newPage();
    for(const c of cards){
      await page.setContent(card(c), {waitUntil: 'load'});
      await page.evaluate(() => document.fonts.ready);
      await fitWords(page);
      await page.screenshot({path: path.join(DIST, 'site', 'c', c.slug, 'og-image.png')});
    }
    console.log(`chart-cards: drew ${cards.length} card(s)`);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });

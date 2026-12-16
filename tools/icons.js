/* The site's icons, drawn from the one drawing of E·R (src/favicon.svg; R·P before 0.33.0).
 *
 * The tab shows the SVG itself (build.py, favicon_link), sharp at any size.
 * What cannot be an SVG is drawn from it here: the PNG a browser without
 * SVG icons falls back to, and the three a phone puts on its home screen
 * and its launch screen (src/site/). Those were the 87-pixel PNG scaled up,
 * which is why the installed app opened on a blurred R·P (the owner's list
 * of 19.11). The home-screen ones stand the letters in more white, as they
 * stood before: a launcher may cut the icon to a circle, and the letters
 * have to be inside it.
 *
 *     node tools/icons.js
 */
const {chromium} = require('playwright');
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SVG = fs.readFileSync(path.join(ROOT, 'src', 'favicon.svg'), 'utf8');
/* The drawing is 87 units across with the letters 61 tall; on the home
   screen they were 41% of the icon, so the frame is widened to match. */
const PAD = (87 * 61 / 87 / 0.41 - 87) / 2;
/* The tab's mark is round (the owner's list of 30.11, evening): a white
   disc with the letters drawn smaller inside it. The home screen's stay
   square, the letters at their full size in more white, since a launcher
   cuts its own shape; they are the same drawing with the disc made a
   square and the letters let out again. */
const DISC = '<circle cx="43.5" cy="43.5" r="43.5" fill="#ffffff"/>';
const SHRINK = '<g transform="translate(43.5 43.5) scale(0.78) translate(-43.5 -43.5)">';
if(!SVG.includes(DISC) || !SVG.includes(SHRINK)) throw new Error('src/favicon.svg is not the round drawing this expects');
const padded = SVG.replace('viewBox="0 0 87 87"', `viewBox="${-PAD} ${-PAD} ${87 + 2 * PAD} ${87 + 2 * PAD}"`)
  .replace(DISC, `<rect x="${-PAD}" y="${-PAD}" width="${87 + 2 * PAD}" height="${87 + 2 * PAD}" fill="#ffffff"/>`)
  .replace(SHRINK, '<g>');

/* The tab's PNG is only for a browser that cannot draw the SVG, and the
   page carries it inline: round, its corners are see-through and the
   edge of the disc is shaded, which at 96 pixels made it nearly twice the
   bytes of the square one and put the site's page over its ceiling
   (tests/build_guard.py). 48 is a tab's size at twice its density. */
const OUT = [
  {file: path.join(ROOT, 'src', 'favicon.png'), size: 48, svg: SVG, round: true},
  {file: path.join(ROOT, 'src', 'site', 'icon-192.png'), size: 192, svg: padded},
  {file: path.join(ROOT, 'src', 'site', 'icon-512.png'), size: 512, svg: padded},
  {file: path.join(ROOT, 'src', 'site', 'apple-touch-icon.png'), size: 180, svg: padded},
];

(async ()=>{
  const browser = await chromium.launch();
  for(const {file, size, svg, round} of OUT){
    const page = await browser.newPage({viewport: {width: size, height: size}, deviceScaleFactor: 1});
    await page.setContent(`<body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
    fs.writeFileSync(file, await page.screenshot({clip: {x: 0, y: 0, width: size, height: size}, omitBackground: !!round}));
    await page.close();
    console.log(path.relative(ROOT, file), size + '×' + size);
  }
  await browser.close();
})();

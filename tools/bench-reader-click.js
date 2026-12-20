/* What a reader's press costs: a switch flipped, a lever moved, on a
 * synthetic chain of N entries in the reader's view. Medians of five,
 * split by the functions the time goes to, as tools/bench-edit.js splits
 * an edit.
 *
 * 8.12.2026, at 600 entries: a press was rebuildChart, 126 ms (a switch)
 * and 132 (a lever), of which drawing every entry 36, the connectors 41
 * and the drawers' lists 39. readerTurned (19-selection-search.js) draws
 * the entry the press changed and the connectors only when its colour
 * did: see docs/performance.md for what it is now.
 *
 *     node tools/bench-reader-click.js     # against dist/, so build first
 */
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.BENCH_PORT || 8843);
const SIZES = (process.env.BENCH_SIZES || '200,600').split(',').map(Number);
const REPEATS = 5;
const PARTS = (process.env.BENCH_PARTS ? process.env.BENCH_PARTS.split(',') : []).concat(['takeSnapshot', 'buildModel', 'renderNodes', 'redrawEdges', 'routeEdge',
               'buildSideTabs', 'updateStats', 'applyVisibility', 'selectNode', 'refreshSaveUI',
               'dropIgnoredBends', 'ignoredBendRoutes', 'paintSuggestionMarks', 'drawBioCard']);

const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url).split('?')[0].replace(/^\/+/, '') || 'rizomatica.html';
  fs.readFile(path.join(ROOT, 'dist', rel), (e, b) => {
    if (e) { res.statusCode = 404; return res.end('no'); }
    res.setHeader('content-type', rel.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream');
    res.end(b);
  });
});

(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const PINNED = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(PINNED) ? {executablePath: PINNED} : {});
  const ctx = await browser.newContext({viewport: {width: 1500, height: 950}});
  const page = await ctx.newPage();
  await page.route('https://fonts.googleapis.com/**', r => r.abort());
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/rizomatica.html`, {waitUntil: 'load'});
  await page.waitForFunction(() => typeof rebuildChart === 'function');

  const rows = await page.evaluate(({sizes, repeats, parts}) => {
    const spent = {}, calls = {};
    for (const name of parts) {
      const orig = window[name];
      if (typeof orig !== 'function') continue;
      window[name] = function (...a) {
        const t0 = performance.now();
        try { return orig.apply(this, a); }
        finally { spent[name] = (spent[name] || 0) + performance.now() - t0; calls[name] = (calls[name] || 0) + 1; }
      };
    }
    const chartOf = (n) => {
      const list = [];
      for (let i = 0; i < n; i++) {
        list.push(['b' + i, 'Entry number ' + i + (i % 3 === 0 ? '\nwith a second line' : ''),
                   i > 0 ? 'b' + (i - 1) : null, null, null, null, {tags: ['t' + (i % 5)]}]);
      }
      return list;
    };
    const out = [];
    for (const n of sizes) {
      workingNodes = chartOf(n);
      workingNodes.push(['sw', 'Switch', 'b5', null, null, null, {switch: {}, pos: [0, 0]}]);
      workingNodes.push(['sc', 'Lamp', 'b8', null, null, null, {switch: {onColor: '#cc2222'}, pos: [400, 0]}]);
      workingNodes.push(['lv', '', 'b6', null, null, null, {switch: {look: 'lever', count: 3}, pos: [200, 0]}]);
      rebuildChart();
      readOnlyView = true; document.body.classList.add('read-only'); rebuildChart();
      for (const [label, act] of Object.entries({'flip a switch': ()=> flipSwitch('sw'), 'flip a coloured one': ()=> flipSwitch('sc'), 'move a lever': ()=> flipLever('lv')})) {
        act();
        const times = [], per = {};
        for (let k = 0; k < repeats; k++) {
          for (const p of parts) { spent[p] = 0; calls[p] = 0; }
          const t0 = performance.now();
          act();
          times.push(performance.now() - t0);
          for (const p of parts) (per[p] = per[p] || []).push(spent[p]);
        }
        const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
        const row = {n, label, total: +med(times).toFixed(1)};
        for (const p of parts) row[p] = +med(per[p]).toFixed(1);
        out.push(row);
      }
      readOnlyView = false;
    }
    return out;
  }, {sizes: SIZES, repeats: REPEATS, parts: PARTS});

  for (const r of rows) {
    const big = PARTS.filter(p => r[p] >= 0.5 && p !== 'routeEdge').map(p => `${p} ${r[p]}`).join(', ');
    console.log(`${String(r.n).padStart(4)}  ${r.label.padEnd(20)} ${String(r.total + ' ms').padStart(10)}` +
                `   routeEdge ${r.routeEdge} ms   [${big}]`);
  }
  await browser.close();
  srv.close();
})();

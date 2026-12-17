/* What a phone feels when the owner carries an entry and types in one.
 *
 * The owner's videos of 14.12 showed both on a phone: an entry carried
 * across the chart stuttering, and the words typed into an entry arriving
 * late, now and then with the drawing blinking under them. This asks both
 * questions of the owner's own chart (dist/rizomatica.html, as built) opened as
 * a phone opens it — 412×915, touch, the processor slowed four times — and
 * drives it with the browser's own touch and text input, not with calls
 * into the page, so what is measured is what a finger and a keyboard get.
 *
 * The carry: a finger put on an entry and moved for two seconds, one move
 * every 8 ms (a 120 Hz screen reports that often). Reported: how often a
 * frame was painted, the longest gap between two, and the script the
 * carry ran, by function; and the same while the finger moves, without
 * the drop, with how long the drop held the page.
 *
 * The typing: a field opened on an entry and twenty letters typed at a
 * phone's pace, one every 120 ms, through an IME's composition as Gboard
 * types them. Reported: for each letter, how long from the key to the
 * next frame (the Event Timing API's duration), and the script it ran.
 *
 *     node tools/bench-phone.js               # against dist/, so build first
 *     BENCH_CPU=6 node tools/bench-phone.js   # a slower phone
 *     BENCH_GROUP=all node tools/bench-phone.js # carry every entry, picked
 *     BENCH_GROUP=20 node tools/bench-phone.js  # the 20 nearest it, picked
 *     BENCH_ONLY=carry                          # leave the typing out
 *     BENCH_PROFILE=/tmp/carry.cpuprofile       # V8's profile of the second carry
 *     BENCH_TRACE=/tmp/carry.json               # the browser's trace of it (style, layout, paint)
 *     BENCH_EVAL='followStyleBar = () => {}'    # a trial, run in the page before each carry
 */
const {chromium, devices} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.BENCH_PORT || 8846);
const CPU = Number(process.env.BENCH_CPU || 4);
const WATCH = (process.env.BENCH_WATCH ? process.env.BENCH_WATCH.split(',') : []).concat([
  'redrawEdges', 'routeEdge', 'renderNodes', 'rebuildChart', 'applyVisibility', 'paintSelectionHighlight',
  'drawHops', 'positionNodeEditor', 'renderLabelPreview', 'commitNodeEditorText', 'syncField',
  'followStyleBar', 'refreshSaveUI', 'buildSideTabs', 'takeSnapshot', 'isDirty', 'drawMinimap', 'paintMinimap',
  'updateStats', 'buildTextView', 'drawBioCard', 'paintMultiSelection', 'syncNodeEditorLook']);

const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
              '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json'};
const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url).split('?')[0].replace(/^\/+/, '') || 'rizomatica.html';
  fs.readFile(path.join(ROOT, 'dist', rel), (e, b) => {
    if (e) { res.statusCode = 404; return res.end('no'); }
    res.setHeader('content-type', MIME[path.extname(rel)] || 'application/octet-stream');
    res.end(b);
  });
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };

async function watch(page){
  await page.evaluate((names) => {
    window.__spent = {}; window.__calls = {};
    for (const name of names) {
      const orig = window[name];
      if (typeof orig !== 'function' || orig.__w) continue;
      const w = function (...a) {
        const t0 = performance.now();
        try { return orig.apply(this, a); }
        finally { __spent[name] = (__spent[name] || 0) + performance.now() - t0; __calls[name] = (__calls[name] || 0) + 1; }
      };
      w.__w = true;
      window[name] = w;
    }
  }, WATCH);
}
async function readWatch(page){
  return page.evaluate(() => {
    const out = Object.entries(__spent).map(([k, v]) => [k, v, __calls[k]]).sort((a, b) => b[1] - a[1]);
    window.__spent = {}; window.__calls = {};
    return out;
  });
}
function printWatch(rows){
  for (const [k, v, c] of rows.slice(0, 12)) console.log(`    ${k.padEnd(26)} ${v.toFixed(0).padStart(6)} ms  ${String(c).padStart(4)} calls`);
}

(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const PINNED = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(PINNED) ? {executablePath: PINNED} : {});
  const ctx = await browser.newContext({...devices['Pixel 7']});
  const page = await ctx.newPage();
  await page.route('https://fonts.googleapis.com/**', r => r.fulfill({status: 200, contentType: 'text/css', body: ''}));
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${PORT}/rizomatica.html`, {waitUntil: 'load'});
  await page.waitForFunction(() => typeof rebuildChart === 'function' && document.querySelector('.node'));
  await sleep(1500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: CPU});
  console.log(`Pixel 7 viewport, CPU ×${CPU}, ${await page.evaluate(() => nodes.size)} entries`);

  /* The entry nearest the middle of the screen, and a free path for it. */
  const pick = await page.evaluate(() => {
    const W = innerWidth, H = innerHeight;
    let best = null, d = Infinity;
    document.querySelectorAll('#canvas .node[data-id]').forEach(g => {
      const r = g.getBoundingClientRect();
      if (r.width < 20 || r.top < 120 || r.bottom > H - 120 || r.left < 0 || r.right > W) return;
      const k = Math.hypot(r.left + r.width / 2 - W / 2, r.top + r.height / 2 - H / 2);
      if (k < d) { d = k; best = {id: g.dataset.id, x: r.left + r.width / 2, y: r.top + r.height / 2}; }
    });
    return best;
  });
  if (!pick) { console.log('no entry on screen to carry'); process.exit(1); }

  /* Every frame painted, and every frame on which the carried entry
     stood somewhere new: a frame that paints the entry where it stood
     the frame before is no step of the carry, however smooth the count
     of frames looks. */
  async function frameProbe(on){
    await page.evaluate(([on, id]) => {
      if (on) {
        window.__frames = []; window.__steps = [];
        let was = '';
        const tick = (t) => {
          __frames.push(t);
          const n = nodes.get(id), at = n ? n.x + ',' + n.y : '';
          if (at !== was){ __steps.push(t); was = at; }
          if (window.__frames) window.__raf = requestAnimationFrame(tick);
        };
        window.__raf = requestAnimationFrame(tick);
      } else { cancelAnimationFrame(window.__raf); }
    }, [on, pick.id]);
  }
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent',
    {type, touchPoints: type === 'touchEnd' ? [] : [{x, y, id: 1, radiusX: 4, radiusY: 4, force: 1}]});

  const GROUP = process.env.BENCH_GROUP;
  for (let round = 0; round < 2; round++) {
    if (GROUP) {
      const n = await page.evaluate(([id, many]) => {
        const at = nodes.get(id);
        const ids = [...nodes.values()].filter(m => m.x !== undefined)
          .sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))
          .slice(0, many === 'all' ? Infinity : Number(many)).map(m => m.id);
        multiSelection.clear(); ids.forEach(i => multiSelection.add(i)); multiSelection.add(id);
        paintMultiSelection();
        return multiSelection.size;
      }, [pick.id, GROUP]);
      console.log(`\n${n} entries picked`);
    }
    /* Off the grid, as Ctrl carries under a mouse: on the grid a slow
       finger moves an entry a step at a time, which is the grid and not
       the page's speed (BENCH_GRID=1 keeps it). */
    if (!process.env.BENCH_GRID) await page.evaluate(() => { window.dragIsFree = () => true; });
    // A trial: something run in the page before the carry (BENCH_EVAL='followStyleBar = () => {}').
    if (process.env.BENCH_EVAL) await page.evaluate(process.env.BENCH_EVAL);
    console.log(`\nCarry ${pick.id}, round ${round + 1}`);
    await watch(page);
    const profile = process.env.BENCH_PROFILE && round === 1;
    const trace = process.env.BENCH_TRACE && round === 1;
    if (trace) await browser.startTracing(page, {path: process.env.BENCH_TRACE, categories: (process.env.BENCH_TRACE_CATS || 'devtools.timeline,blink,v8.execute').split(',')});
    if (profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {interval: 200}); await cdp.send('Profiler.start'); }
    await frameProbe(true);
    const now = () => page.evaluate(() => performance.now());
    const tDown = await now();
    await touch('touchStart', pick.x, pick.y);
    await sleep(40);
    const t0 = Date.now(); let k = 0;
    while (Date.now() - t0 < 2000) {
      k++;
      const s = (Date.now() - t0) / 2000;
      const dx = Math.sin(s * Math.PI * 2) * 120, dy = Math.sin(s * Math.PI * 4) * 60 + s * 40;
      /* Not waited for: a finger does not wait for the page, and a move
         sent while the page is busy is folded into the next frame's, as
         the browser folds a phone's. Waiting for each let in only a dozen
         moves a second at a phone's pace, and the carry was measured at
         the bench's speed rather than the page's (17.12). */
      touch('touchMove', pick.x + dx, pick.y + dy).catch(() => {});
      await sleep(8);
    }
    if (trace) await browser.stopTracing();
    if (profile) fs.writeFileSync(process.env.BENCH_PROFILE, JSON.stringify((await cdp.send('Profiler.stop')).profile));
    const tUp = await now();
    await touch('touchEnd');
    await sleep(600);
    await frameProbe(false);
    const [frames, steps] = await page.evaluate(() => { const f = [__frames, __steps]; window.__frames = null; return f; });
    const gaps = frames.slice(1).map((t, i) => t - frames[i]);
    if (process.env.BENCH_GAPS) console.log('  gaps: ' + gaps.map((g, i) => [i, Math.round(frames[i + 1] - frames[0]), Math.round(g)]).filter(x => x[2] > 20).map(x => x[1] + ':' + x[2]).join(' '));
    const span = frames[frames.length - 1] - frames[0];
    console.log(`  ${k} moves; ${frames.length} frames in ${span.toFixed(0)} ms = ${(frames.length / span * 1000).toFixed(1)} fps; ` +
                `gap median ${median(gaps).toFixed(1)}, p95 ${pct(gaps, 0.95).toFixed(1)}, max ${Math.max(...gaps).toFixed(0)} ms; ` +
                `gaps over 50 ms: ${gaps.filter(g => g > 50).length}`);
    /* The hand moving, apart from the drop, which draws the chart once
       where it now stands: its own line says how long that takes. */
    const moving = frames.filter(t => t >= tDown && t <= tUp), mg = moving.slice(1).map((t, i) => t - moving[i]);
    const stepped = steps.filter(t => t >= tDown && t <= tUp), sg = stepped.slice(1).map((t, i) => t - stepped[i]);
    const after = [moving[moving.length - 1] || tUp].concat(frames.filter(t => t > tUp));
    const drop = Math.max(0, ...after.slice(1).map((t, i) => t - after[i]));
    console.log(`  while moving: ${(mg.length / (moving[moving.length - 1] - moving[0]) * 1000).toFixed(1)} fps; ` +
                `gap median ${median(mg).toFixed(1)}, p95 ${pct(mg, 0.95).toFixed(1)}, max ${Math.max(...mg).toFixed(0)} ms; ` +
                `the drop: ${drop.toFixed(0)} ms`);
    console.log(`  the entry moved on ${(sg.length / (stepped[stepped.length - 1] - stepped[0]) * 1000).toFixed(1)} frames a second; ` +
                `gap median ${median(sg).toFixed(1)}, p95 ${pct(sg, 0.95).toFixed(1)}, max ${Math.max(...sg).toFixed(0)} ms`);
    printWatch(await readWatch(page));
    await page.evaluate(() => { if (typeof undoLastEdit === 'function') undoLastEdit(); });
    await sleep(800);
  }

  if (process.env.BENCH_ONLY === 'carry') { await browser.close(); srv.close(); return; }
  /* Typing: the field opened as a double tap opens it. */
  console.log(`\nType into ${pick.id}`);
  await page.evaluate((id) => { selectNode(id); openNodeEditor(id); }, pick.id);
  await sleep(800);
  const opened = await page.evaluate(() => !!(typeof nodeEditorTarget !== 'undefined' && nodeEditorTarget) &&
                                            document.activeElement && document.activeElement.isContentEditable);
  if (!opened) { console.log('  the field did not open'); }
  await page.evaluate(() => {
    const sel = getSelection(), s = document.activeElement;
    const r = document.createRange(); r.selectNodeContents(s); r.collapse(false);
    sel.removeAllRanges(); sel.addRange(r);
    window.__events = [];
    new PerformanceObserver(l => { for (const e of l.getEntries()) __events.push({name: e.name, d: e.duration, id: e.interactionId}); })
      .observe({type: 'event', durationThreshold: 16, buffered: false});
  });
  await watch(page);
  await frameProbe(true);
  const word = ' asdfghjkl qwertyuiop';
  let comp = '';
  for (const ch of word) {
    /* As Gboard types a word: each letter grows the composition; a space commits it. */
    if (ch === ' ') { if (comp) await cdp.send('Input.insertText', {text: comp}); comp = '';
                      await cdp.send('Input.insertText', {text: ' '}); }
    else { comp += ch; await cdp.send('Input.imeSetComposition', {text: comp, selectionStart: comp.length, selectionEnd: comp.length}); }
    await sleep(120);
  }
  if (comp) await cdp.send('Input.insertText', {text: comp});
  await sleep(1200);
  await frameProbe(false);
  const frames = await page.evaluate(() => { const f = __frames; window.__frames = null; return f; });
  const gaps = frames.slice(1).map((t, i) => t - frames[i]);
  const ev = await page.evaluate(() => __events);
  const byName = {};
  ev.forEach(e => (byName[e.name] = byName[e.name] || []).push(e.d));
  console.log(`  frames: gap median ${median(gaps).toFixed(1)}, p95 ${pct(gaps, 0.95).toFixed(1)}, max ${Math.max(...gaps).toFixed(0)} ms; over 50 ms: ${gaps.filter(g => g > 50).length}`);
  for (const [k, v] of Object.entries(byName)) console.log(`  ${k.padEnd(18)} ${v.length} slow events, median ${median(v).toFixed(0)} ms, max ${Math.max(...v).toFixed(0)} ms`);
  printWatch(await readWatch(page));
  const typed = await page.evaluate(() => nodeEditorText.value);
  console.log(`  field holds: ${JSON.stringify(typed.slice(-30))}`);
  if (errors.length) console.log('page errors:', errors.slice(0, 5));
  await browser.close(); srv.close();
})();

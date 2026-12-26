/* tests/scenarios/10-drawing-speed.js
 *
 * Work not repeated: what an edit, a carry, a press or a pick asks the
 * layout and redraws, the caches nobody can see, and the glow and frames
 * of a carry.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */
  /* ---- 28. the measured block cache is invisible ----
   *
   * More than half of what a rebuild cost was measureTextBlock, at exactly
   * two calls per entry — the box is sized from every text the entry can
   * show, then the active one is measured again to centre it, with the same
   * maxChars and the same fit. Remembering the answers took a rebuild of
   * 600 entries from 772 ms to 288 ms.
   *
   * A cache is only allowed to exist here if nothing can tell. The one
   * piece of state its arguments do not carry is the order of REFS: a
   * citation draws as the number its reference has in the list, so moving
   * one changes [1] to [11] and with it the width of every text that cites
   * it. These check both halves — that a remembered answer equals a
   * computed one, and that the answer still moves when that order does. */
  await scenario("the measured block cache is invisible", async () => {
  const rCache = await page.evaluate(() => {
    const out = {};
    const opts = {fontSize: NODE_FS, family: fontFamilyFor(null)};
    const fit = {maxWidth: 164, fontSize: NODE_FS, family: fontFamilyFor(null)};
    const call = t => measureTextBlock(t, 30, LINE_H, 1, opts, fit);
    const same = (a, b) => a.width === b.width && a.height === b.height && a.mid === b.mid;

    const texts = ['', 'x', 'a label long enough that it has to wrap somewhere',
                   'two\nlines', '{{s:images}}', 'a [[base|anno]] reading',
                   '{{#cc2222|coloured}} and {{u:solid|ruled}}'];
    out.hitEqualsFresh = texts.every(t => {
      blockCache.clear();
      return same(call(t), call(t));
    });

    // The mark's width has to actually change, so the reference is moved
    // past ten others: [1] and [11] are not the same number of glyphs.
    const kept = REFS.slice();
    const key = kept.length ? kept[0].key : null;
    if (key) {
      const cited = 'cites {{r:' + key + '}} here';
      const pad = () => { for (let i = 0; i < 10; i++) REFS.push({key: '__p' + i, title: 'p'}); };
      blockCache.clear();
      REFS.length = 0; kept.forEach(x => REFS.push(x)); pad();
      const front = call(cited);
      REFS.length = 0; pad(); kept.forEach(x => REFS.push(x));
      const back = call(cited);
      REFS.length = 0; kept.forEach(x => REFS.push(x)); pad();
      const backAgain = call(cited);
      REFS.length = 0; kept.forEach(x => REFS.push(x));
      out.refsMatter = front.width !== back.width;
      out.refsRestore = same(front, backAgain);
    } else {
      out.refsMatter = out.refsRestore = null;   // no reference to move
    }

    // And a whole chart has to come out identical drawn cold and drawn warm.
    const before = workingNodes;
    const list = [];
    for (let i = 0; i < 40; i++) {
      list.push(['mc' + i, 'Entry ' + i + (i % 3 ? '' : '\nsecond line'),
                 i ? 'mc' + (i - 1) : null, null, null, null, {}]);
    }
    workingNodes = list;
    const geom = () => JSON.stringify([...nodes.values()].map(n => [n.id, n.x, n.y, n.w, n.h]));
    blockCache.clear();
    rebuildChart();
    const cold = geom();
    rebuildChart();
    out.geometrySame = cold === geom();
    workingNodes = before;
    rebuildChart();
    return out;
  });
  check('a remembered measurement equals a computed one', rCache.hitEqualsFresh);
  check('moving a reference still changes what a citing text measures',
        rCache.refsMatter !== false, String(rCache.refsMatter));
  check('and restoring its place restores the measurement',
        rCache.refsRestore !== false, String(rCache.refsRestore));
  check('a chart lays out identically with the cache cold and warm',
        rCache.geometrySame);

  });
  /* ---- 30. snapshots hold the bytes once ----
   *
   * takeSnapshot runs on every edit and isDirty on every keystroke. Both
   * used to serialize entries whole, portraits and all: 60 entries carrying
   * one each cost 2.05 ms a keystroke and 62 MB of undo stack, sixty copies
   * of the same pictures. Lifting the long strings out and holding them by
   * reference takes that to 0.07 ms and 2.6 MB.
   *
   * It is only allowed to do that if nothing is lost or confused on the way
   * back, which is what these ask. */
  await scenario("snapshots hold the bytes once", async () => {
  const rSnap = await page.evaluate(() => {
    const out = {};
    const blob = 'data:image/jpeg;base64,' + 'Q'.repeat(20000);
    const before = workingNodes;

    // A chart with everything awkward in it: a portrait, a long note that
    // is not base64, nested options, and two entries sharing one picture.
    workingNodes = [
      ['a', 'First', null, null, 'x'.repeat(900), 'ellipse',
       {image: blob, tags: ['t'], colors: ['#123456'], pos: [10, 20]}],
      ['b', 'Second', 'a', null, null, null, {image: blob, size: [90, 40]}],
      ['c', 'Third', 'a', null, null, null, undefined]
    ];
    // Compared as the file has them: lists go in, the page's entries come out.
    const original = JSON.stringify(workingNodes.map(recordOfEntry));

    const snap = takeSnapshot();
    workingNodes = [['z', 'wiped', null, null, null, null, {}]];
    restoreSnapshot(snap);
    out.roundTrips = JSON.stringify(workingNodes.map(recordOfEntry)) === original;
    out.portraitIntact = workingNodes[0][6].image === blob;
    out.longNoteIntact = workingNodes[0][4] === 'x'.repeat(900);
    out.nestedIntact = JSON.stringify(workingNodes[0][6].pos) === '[10,20]';

    /* Every long string is lifted out, whatever it is — the two portraits
       and the long note, three in all. A picture worn by two entries is
       listed twice and that is right: both slots hold the SAME string
       object, which costs a pointer, and deduplicating them would mean
       hashing twenty thousand characters to save it. What matters is that
       none of those characters is in the text that gets compared on every
       keystroke, and that sixty undo steps share the one copy. */
    const n = snap.n;
    out.blobsLifted = n.blobs.length;
    out.sharedByReference = n.blobs[0] === n.blobs[1] || n.blobs[1] === n.blobs[2];
    out.textIsSmall = n.json.length < 1000;
    out.textHasNoBase64 = n.json.indexOf('Q'.repeat(100)) < 0;

    // Changing only the portrait still reads as a change.
    savedParts = snapshotParts();
    out.cleanAtRest = !isDirty();
    workingNodes[0][6].image = blob.slice(0, -1) + 'R';
    out.dirtyAfterPortraitEdit = isDirty();
    workingNodes[0][6].image = blob;
    out.cleanAgainWhenPutBack = !isDirty();

    workingNodes = before;
    rebuildChart();
    savedParts = snapshotParts();
    return out;
  });
  check('a snapshot restores exactly what it was given', rSnap.roundTrips);
  check('a portrait comes back byte for byte', rSnap.portraitIntact);
  check('so does a long note that is not a picture', rSnap.longNoteIntact);
  check('and the nested options under an entry', rSnap.nestedIntact);
  check('every long string is lifted out, a long note as well as a picture',
        rSnap.blobsLifted === 3, String(rSnap.blobsLifted));
  check('and a picture worn by two entries is the one string, twice named',
        rSnap.sharedByReference);
  check('what is left to compare per keystroke is small',
        rSnap.textIsSmall && rSnap.textHasNoBase64,
        JSON.stringify({small: rSnap.textIsSmall, noBase64: rSnap.textHasNoBase64}));
  check('a chart that has not changed is not dirty', rSnap.cleanAtRest);
  check('changing only a portrait is still noticed', rSnap.dirtyAfterPortraitEdit);
  check('and putting it back is clean again', rSnap.cleanAgainWhenPutBack);
  });
  await scenario("the router asks only the lines a segment can share", async () => {
  /* scorePath looks the routed segments up by the line they stand on
     and the stretch of it they cover (routedNear) instead of walking all of
     them. Routing is order-sensitive
     and every connector steers round the ones before it, so the only
     acceptable answer is the same picture: every route on a crowded chart
     drawn both ways, compared point for point. */
  const eq = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const linear = function(pts, obstacles){
      let score = pathLength(pts) + countBends(pts)*PENALTY_BEND;
      for(let i = 0; i < pts.length-1; i++){
        const a = pts[i], b = pts[i+1];
        for(const rect of obstacles){ if(segIntersectsRect(a.x, a.y, b.x, b.y, rect)) score += PENALTY_NODE; }
        const seg = {x1:a.x, y1:a.y, x2:b.x, y2:b.y};
        for(const other of routedSegments){ if(segmentsOverlap(seg, other) > 8) score += PENALTY_OVERLAP; }
        /* …and every line it crosses at right angles, inside both. */
        const level = s=> Math.abs(s.y1 - s.y2) < 0.5 && Math.abs(s.x1 - s.x2) >= 0.5;
        const upright = s=> Math.abs(s.x1 - s.x2) < 0.5 && Math.abs(s.y1 - s.y2) >= 0.5;
        const inside = (v, p, q)=> v > Math.min(p, q) + CROSS_CLEAR && v < Math.max(p, q) - CROSS_CLEAR;
        for(const other of routedSegments){
          const [h, v] = level(seg) && upright(other) ? [seg, other] : upright(seg) && level(other) ? [other, seg] : [null, null];
          if(h && inside(v.x1, h.x1, h.x2) && inside(h.y1, v.y1, v.y2)) score += PENALTY_CROSS;
        }
      }
      return score;
    };
    const snap = ()=>{ const m = {}; drawnRoutes.forEach((r, k)=>{ m[k] = JSON.stringify((r.pts || []).map(q=> [+q.x.toFixed(3), +q.y.toFixed(3)])); }); return m; };
    let seed = 3; const rnd = ()=> (seed = (seed*16807) % 2147483647) / 2147483647;
    const M = 200, cols = Math.ceil(Math.sqrt(M));
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      for(let i = 0; i < M; i++) workingNodes.push(['rq' + i, 'Entry ' + i,
        i > 0 ? 'rq' + Math.max(0, i - 1 - Math.floor(rnd()*cols*1.5)) : null, null, null, null,
        {pos:[(i % cols)*170 + (rnd()-0.5)*40, Math.floor(i / cols)*90 + (rnd()-0.5)*30]}]); });
    redrawEdges();
    const filed = snap();
    const keep = window.scorePath;
    window.scorePath = linear;
    routeLast = null;   // or the second pass would hand back the first one's routes
    try{ redrawEdges(); } finally { window.scorePath = keep; }
    const walked = snap();
    const keys = Object.keys(walked);
    const differ = keys.filter(k=> filed[k] !== walked[k]);
    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                    EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    return {routes: keys.length, differ: differ.length, first: differ[0] ? [differ[0], filed[differ[0]], walked[differ[0]]] : null};
  });
  check('every route comes out the same with the segments filed by line', eq.routes >= 199 && eq.differ === 0, JSON.stringify(eq));
  });
  await scenario("the site's first drawing, before the program", async () => {
  if(MODE === 'src'){
    check('the drawing is put in the site\'s page, so there is nothing to check from src', true);
    return;
  }
  /* tools/prerender.js draws the chart once when the site is published and
     writes it into the page, so a reader sees it before the program has
     arrived. What has to hold: the drawing is the chart, it stands where
     the program will put its own, the program takes it away as it draws
     (nothing left behind, no id twice), and nothing made from the page —
     an export — carries it. */
  const {withSnapshot, drawingOf} = require(path.join(ROOT, 'tools', 'prerender.js'));
  const SITE_DIR = path.join(DIR, 'site');
  const built = withFixture(fs.readFileSync(path.join(SITE_DIR, 'index.html'), 'utf8'));
  const quiet = r => r.fulfill({status: 200, contentType: 'text/css', body: ''});
  const silence = async p => { await p.route('https://fonts.googleapis.com/**', quiet); await p.route('https://fonts.gstatic.com/**', quiet);
    await p.route(/\/index\.html$/, r => r.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: built}));
    await p.route(/\/media\/[0-9a-f]{64}\.[a-z0-9]+$/, r => { const f = mediaFile(new URL(r.request().url()).pathname);
      return f ? r.fulfill({status: 200, body: fs.readFileSync(f)}) : r.continue(); }); };
  const snap = await drawingOf(browser, SITE_DIR, {route: silence});
  const html = withSnapshot(built, snap);
  const TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png'};
  const srv = http.createServer((q, r) => {
    const rel = q.url.split('?')[0].replace(/^\/+/, '');
    if(!rel || rel === 'index.html'){ r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); return r.end(html); }
    const file = rel.startsWith('media/') ? path.join(DIR, rel) : path.join(SITE_DIR, rel);
    fs.readFile(file, (e, b) => { if(e){ r.writeHead(404); return r.end(); } r.writeHead(200, {'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream'}); r.end(b); });
  });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  const at = `http://127.0.0.1:${srv.address().port}/`;
  const look = async (opts) => {
    const c = await browser.newContext({viewport: opts.viewport || {width: 1500, height: 950}, serviceWorkers: 'block'});
    const p = await c.newPage();
    await silence(p);
    const errs = [], violations = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if(/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
    if(opts.view) await p.addInitScript(v => { try{ localStorage.setItem('rizomatica.view:' + (location.pathname + location.search || 'default'), JSON.stringify(v)); }catch(e){} }, opts.view);
    if(opts.noProgram) await p.route(/app\.[0-9a-f]+\.js$/, r => r.abort());
    await p.goto(at, {waitUntil: 'load'});
    if(!opts.noProgram) await p.waitForFunction(() => typeof rebuildChart === 'function');
    await p.waitForTimeout(300);
    const out = await p.evaluate(() => {
      const pre = document.getElementById('prerendered');
      const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
      return {pre: !!pre,
              preNodes: pre ? pre.querySelectorAll('.node').length : 0,
              preView: pre ? document.getElementById('prerenderedView').getAttribute('transform') : null,
              view: document.getElementById('viewport').getAttribute('transform'),
              liveNodes: document.querySelectorAll('#viewport .node').length,
              stat: document.getElementById('statNodes').textContent,
              twice: ids.filter((id, i) => ids.indexOf(id) !== i).slice(0, 5)};
    });
    out.errs = errs;
    if(!opts.noProgram){
      out.exportClean = await p.evaluate(async () => {
        const src = await readOwnSource();
        return !src.includes('<g id="prerendered"') && !src.includes('rizomatica:prerendered--' + '>') &&
               !src.includes('prerenderedView\').setAttribute') && chartSpanIn(src) !== null;
      });
      /* The version log is a file beside the program on the site, fetched
         when the history is unfolded; a copy holds it again, as a program
         that still parses. */
      out.history = await p.evaluate(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const named = typeof VERSION_LOG === 'string' ? VERSION_LOG : null;
        const d = document.querySelector('#versionLog details');
        const folded = d ? d.querySelectorAll('.version-entry').length : -1;
        if(d) d.open = true;
        for(let i = 0; i < 40 && d && !d.querySelector('.version-entry'); i++) await wait(50);
        const heads = d ? [...d.querySelectorAll('.version-head b')].map(b => b.textContent) : [];
        const src = await readOwnSource();
        const program = [...src.matchAll(/<script>\n?([\s\S]*?)<\/script>/g)].map(m => m[1]).find(t => t.includes('const APP_VERSION')) || '';
        return {named, folded, heads, copyNames: VERSION_LOG_FILE_RE.test(src),
                copyHolds: src.includes('{"v":"' + APP_VERSION + '"'), program};
      });
      /* Parsed here rather than in the page: the site's policy forbids
         making a function from a string, as it should. */
      try{ new Function(out.history.program); out.history.parses = true; }catch(e){ out.history.parses = false; }
      delete out.history.program;
      out.history.policy = await p.evaluate(() => {
        const m = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
        return m ? m.content : '';
      });
      out.history.violations = violations.slice();
    }
    await c.close();
    return out;
  };
  try{
    const before = await look({noProgram: true});
    const after = await look({});
    const viewed = {x: 120, y: -40, s: 0.5};
    const beforeV = await look({noProgram: true, view: viewed, viewport: {width: 390, height: 844}});
    const afterV = await look({view: viewed, viewport: {width: 390, height: 844}});
    check('with no program yet, the page shows the chart',
          before.pre && before.preNodes > 0 && before.preNodes === after.liveNodes && before.stat === after.stat,
          JSON.stringify({drawn: before.preNodes, live: after.liveNodes, stat: [before.stat, after.stat]}));
    check('the drawing stands where the program then draws, on the first visit and on a kept view',
          before.preView === after.view && beforeV.preView === afterV.view && beforeV.preView !== before.preView,
          JSON.stringify({first: [before.preView, after.view], kept: [beforeV.preView, afterV.view]}));
    check('the program takes the drawing away as it draws, with no id left twice and nothing thrown',
          !after.pre && after.liveNodes > 0 && !after.twice.length && !after.errs.length && !before.errs.length,
          JSON.stringify({pre: after.pre, twice: after.twice, errs: after.errs.concat(before.errs).slice(0, 2)}));
    check('a copy exported from the site carries no drawing', after.exportClean === true);
    const logHere = await page.evaluate(() => VERSION_LOG.map(r => r.v));
    const h = after.history || {};
    check('the site\'s program names its version log instead of holding it, and unfolding the history fetches it',
          /^versions\.[0-9a-f]{16}\.js$/.test(h.named || '') && h.folded === 0 &&
          JSON.stringify(h.heads) === JSON.stringify(logHere), JSON.stringify({named: h.named, folded: h.folded, heads: (h.heads || []).slice(0, 3)}));
    check('and a copy exported from the site holds the log again, in a program that parses',
          h.copyHolds && !h.copyNames && h.parses, JSON.stringify({holds: h.copyHolds, names: h.copyNames, parses: h.parses}));
    /* The owner's session is in localStorage; the policy is what keeps a
       script nobody wrote from reading it (site_policy, build.py). It has
       to let everything the page itself does through — the program, the
       drawing's placement, the fonts' onload, the history — or the page
       is broken by its own guard. */
    const policy = h.policy || '';
    check('the site carries a policy that runs no string as code and lets nothing embedded in',
          /script-src 'self'/.test(policy) && !/unsafe-eval/.test(policy) && !/script-src[^;]*'unsafe-inline'/.test(policy)
          && /object-src 'none'/.test(policy) && /base-uri 'none'/.test(policy), policy);
    check('and the page breaks none of it: the drawing is placed, the program runs, the history unfolds',
          !before.history && !(after.history.violations || []).length && JSON.stringify(h.heads) === JSON.stringify(logHere)
          && beforeV.preView === afterV.view, JSON.stringify((after.history.violations || []).slice(0, 3)));
    {
      const c = await browser.newContext({serviceWorkers: 'block'});
      const p = await c.newPage();
      await silence(p);
      const v = [];
      p.on('console', m => { if(/Content Security Policy/i.test(m.text())) v.push(m.text()); });
      await p.goto(at, {waitUntil: 'load'});
      await p.waitForFunction(() => typeof rebuildChart === 'function');
      const ran = await p.evaluate(() => {
        const s = document.createElement('script');
        s.textContent = 'window.__planted = localStorage.length;';
        document.body.appendChild(s);
        /* As a timer's string rather than Function() here: the tool that
           runs this line is let past the policy itself, the timer is not. */
        setTimeout('window.__made = 1', 0);
        return {planted: '__planted' in window};
      });
      await p.waitForTimeout(200);
      ran.made = await p.evaluate(() => '__made' in window);
      await c.close();
      check('a script put into the page from outside is refused, and so is code from a string',
            !ran.planted && !ran.made && v.length >= 2, JSON.stringify(ran) + ' ' + v.length);
    }
    check('the drawing asks for no pictures, which would hold the program up', !/<image[^>]*href=/.test(snap.view + snap.defs));
  } finally {
    srv.close();
  }
  });
  await scenario("the router asks only the boxes a leg can cross", async () => {
  /* scorePath and pathClearParts look the boxes up by the band of x or y a
     leg stands in (obstaclesNear) instead of walking every one. The same
     answer is the only acceptable one, so a crowded chart — boxes of every
     size, a few tall and wide ones among them, some exactly on a band's
     edge — is routed both ways and compared point for point, and a move
     is routed both ways after it. */
  const eq = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const snap = ()=>{ const m = {}; drawnRoutes.forEach((r, k)=>{ m[k] = JSON.stringify((r.pts || []).map(q=> [+q.x.toFixed(3), +q.y.toFixed(3)])); }); return m; };
    const walking = function(rects, x1, y1, x2, y2, visit){ for(const r of rects) if(visit(r) === false) return; };
    const bothWays = ()=>{
      redrawEdges();
      const banded = snap();
      const keep = window.obstaclesNear;
      window.obstaclesNear = walking;
      routeLast = null;
      try{ redrawEdges(); } finally { window.obstaclesNear = keep; }
      const walked = snap();
      routeLast = null;
      const keys = Object.keys(walked);
      return {routes: keys.length, differ: keys.filter(k=> banded[k] !== walked[k])};
    };
    let seed = 11; const rnd = ()=> (seed = (seed*16807) % 2147483647) / 2147483647;
    const M = 220, cols = Math.ceil(Math.sqrt(M));
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      for(let i = 0; i < M; i++){
        const big = i % 37 === 5;
        workingNodes.push(['ob' + i, (big ? 'A wide entry with a long label\n'.repeat(1 + i % 4) : 'Entry ') + i,
          i > 0 ? 'ob' + Math.max(0, i - 1 - Math.floor(rnd()*cols*1.5)) : null, null, null, null,
          {pos:[i % 9 === 0 ? (i % cols)*128 : (i % cols)*170 + (rnd()-0.5)*60,
                i % 11 === 0 ? Math.floor(i / cols)*128 : Math.floor(i / cols)*95 + (rnd()-0.5)*40]}]);
      }
    });
    const out = {first: bothWays()};
    applyEdit(()=>{ workingNodes[40][6] = Object.assign({}, workingNodes[40][6], {pos:[333, 777]}); });
    out.moved = bothWays();
    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                    EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    return out;
  });
  check('every route comes out the same with the boxes filed by band',
        eq.first.routes >= 219 && !eq.first.differ.length && eq.moved.routes >= 219 && !eq.moved.differ.length,
        JSON.stringify({first: eq.first.routes, moved: eq.moved.routes, differ: eq.first.differ.slice(0, 3).concat(eq.moved.differ.slice(0, 3))}));
  });
  await scenario("an edit that moves nothing re-routes nothing", async () => {
  /* A redraw hands back last pass's routes while the chart the router sees
     is the same and every call so far has been asked as before. The claim
     is that this is exact, so it is checked as exact: after each kind of
     edit, every route against a pass that routes everything afresh. */
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const snap = ()=>{ const m = {}; drawnRoutes.forEach((q, k)=>{ m[k] = JSON.stringify((q.pts || []).map(p=> [+p.x.toFixed(3), +p.y.toFixed(3)])); });
      m.paths = [...document.querySelectorAll('#edgeLayer path')].map(p=> p.getAttribute('d')).join('|'); return m; };
    const cold = ()=>{ routeLast = null; redrawEdges(); return snap(); };
    let fresh = 0;
    const real = window.pathFromPortsFresh;
    window.pathFromPortsFresh = function(...a){ fresh++; return real.apply(this, a); };
    const out = {};
    try{
      let seed = 11; const rnd = ()=> (seed = (seed*16807) % 2147483647) / 2147483647;
      const M = 60, cols = 8;
      applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
        for(let i = 0; i < M; i++) workingNodes.push(['rm' + i, 'Entry ' + i,
          i > 0 ? 'rm' + Math.max(0, i - 1 - Math.floor(rnd()*cols)) : null, null, null, null,
          {pos:[(i % cols)*170 + (rnd()-0.5)*40, Math.floor(i / cols)*110 + (rnd()-0.5)*30],
           colors: i % 7 === 0 ? ['#cc2222', '#2222cc'] : undefined, border: i % 9 === 0 ? 'wavy' : undefined}]);
        workingNodes.push(['rmA', 'Merge', ['rm3', 'rm12'], null, null, null, {merge:true, pos:[600, 1000]}]);
        EDGE_STYLES.push({from:'rm1', to:'rm2', routing:'curve', dash:'dashed', arrow:true});
        EDGE_STYLES.push({from:'rm4', to:'rm5', routing:'straight', dash:'double', arrow:true});
      });
      const opt = id=> { const it = workingNodes.find(x=> x[0] === id); it[6] = Object.assign({}, it[6]); return it[6]; };
      const EDITS = {
        recolour: ()=> { opt('rm20').colors = ['#22aa22']; },
        tag: ()=> { opt('rm21').tags = ['probe']; },
        note: ()=> { workingNodes.find(x=> x[0] === 'rm22')[4] = 'A note'; },
        rename: ()=> { workingNodes.find(x=> x[0] === 'rm23')[1] = 'Entry 2x'; },
        rings: ()=> { opt('rm24').colors = ['#22aa22', '#aa22aa', '#2222aa']; },
        move: ()=> { opt('rm25').pos = [333, 444]; },
        restyle: ()=> { EDGE_STYLES.push({from: workingNodes.find(x=> x[0] === 'rm30')[2], to:'rm30', routing:'straight', dash:'dotted', arrow:true}); }
      };
      out.calls = {}; out.same = {};
      for(const [k, edit] of Object.entries(EDITS)){
        fresh = 0;
        applyEdit(edit);
        out.calls[k] = fresh;
        const warm = snap();
        const c = cold();
        out.same[k] = Object.keys(c).length > 50 && Object.keys(c).every(x=> c[x] === warm[x]);
      }
    } finally {
      window.pathFromPortsFresh = real;
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    }
    return out;
  });
  check('after every kind of edit, each route is the one a fresh pass draws', Object.values(r.same).every(Boolean), JSON.stringify(r));
  check('recolouring, tagging or retyping a note routes nothing again',
        ['recolour', 'tag', 'note'].every(k=> r.calls[k] === 0), JSON.stringify(r.calls));
  check('while a new name, more rings, a move and a new style do route again',
        r.calls.rename > 0 && r.calls.rings > 0 && r.calls.move > 0 && r.calls.restyle > 0,
        JSON.stringify(r.calls));
  });
  await scenario("a carry and a pick ask the layout nothing they already know", async () => {
  /* A connector's note asked the browser for its face and for where its
     letters stand as soon as it was drawn, and every such question in the
     middle of a redraw laid the whole page out again; a tap that picked
     an entry set two fields writable to what they already were, which
     restyled the page twice; and a drop drew the connectors twice over
     (the owner's report). What is checked: the answers are the
     ones the layout gives, and the questions are not asked again. */
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const out = {};
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    try{
      applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
        for(let i = 0; i < 12; i++) workingNodes.push(['lq' + i, i % 3 ? 'Entry ' + i : '**Bold** and *it* ' + i,
          i ? 'lq' + (i - 1) : null, null, null, null, {pos: [(i % 4) * 220, Math.floor(i / 4) * 160]}]);
        EDGE_STYLES.push({from:'lq0', to:'lq1', note:'along the line', noteAlong:true});
        EDGE_STYLES.push({from:'lq1', to:'lq2', note:'on it', noteAlong:true, notePos:'on'});
        EDGE_STYLES.push({from:'lq2', to:'lq3', note:'a level **note**'});
        EDGE_STYLES.push({from:'lq4', to:'lq5', note:'below *it*', notePos:'below'});
        EDGE_STYLES.push({from:'lq5', to:'lq6', note:'גבע mixed', noteAlong:true});
      });
      await wait(200);
      /* Every run's box, as inkBoxOf gives it and as the layout does. */
      const legacy = (txtEl)=>{
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for(const ts of txtEl.querySelectorAll('tspan')){
          const s = ts.textContent || ''; if(!s.trim()) continue;
          const p = ts.getStartPositionOfChar(0), cs = getComputedStyle(ts);
          inkCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * INK_SCALE}px ${cs.fontFamily}`;
          const m = inkCtx.measureText(s);
          x0 = Math.min(x0, p.x - m.actualBoundingBoxLeft / INK_SCALE); y0 = Math.min(y0, p.y - m.actualBoundingBoxAscent / INK_SCALE);
          x1 = Math.max(x1, p.x + m.actualBoundingBoxRight / INK_SCALE); y1 = Math.max(y1, p.y + m.actualBoundingBoxDescent / INK_SCALE);
        }
        return x1 >= x0 ? {x: x0, y: y0, width: x1 - x0, height: y1 - y0} : null;
      };
      const texts = [...document.querySelectorAll('#viewport text')].filter(t=> t.querySelector('tspan[x][y]'));
      let worst = 0;
      texts.forEach(t=>{
        const a = inkBoxOf(t), b = legacy(t);
        if(!a || !b) return;
        worst = Math.max(worst, ...['x', 'y', 'width', 'height'].map(k=> Math.abs(a[k] - b[k])));
      });
      out.texts = texts.length; out.worst = worst;
      /* The along notes: their length against the layout's, now. */
      out.lengths = [...document.querySelectorAll('text.edge-note-along')].map(t=>
        Math.abs(noteAlongMeasure(t.textContent, t).len - t.getComputedTextLength()) < 1e-9);
      /* A redraw with the measures remembered is the drawing a redraw with
         none remembered makes. */
      /* Written with each element's attributes in order of name: a plate
         kept from the pass before has them in the order they were first
         set, and that is not a difference anyone can see. */
      const markup = e=> e.nodeType !== 1 ? e.textContent :
        '<' + e.tagName + [...e.attributes].map(a=> ' ' + a.name + '="' + a.value + '"').sort().join('') + '>' +
        [...e.childNodes].map(markup).join('') + '</>';
      const notes = ()=> [...arrowLayer.querySelectorAll('.edge-note')].map(g=> markup(g).replace(/note-along-\d+/g, 'n')).join('|');
      redrawEdges(); const warm = notes();
      faceCache.clear(); noteAlongCache.clear(); redrawEdges(); const cold = notes();
      out.sameDrawing = warm === cold && warm.length > 200; out.drawn = warm.length;
      /* And asks the layout nothing about them. */
      const T = SVGTextContentElement.prototype, asked = {style: 0, start: 0, length: 0};
      const was = {gcs: window.getComputedStyle, start: T.getStartPositionOfChar, len: T.getComputedTextLength};
      window.getComputedStyle = function(...a){ if(a[0] && a[0].closest && a[0].closest('.edge-note')) asked.style++; return was.gcs.apply(this, a); };
      T.getStartPositionOfChar = function(...a){ if(this.closest('.edge-note')) asked.start++; return was.start.apply(this, a); };
      T.getComputedTextLength = function(...a){ if(this.closest('.edge-note')) asked.length++; return was.len.apply(this, a); };
      try{ redrawEdges(); } finally { window.getComputedStyle = was.gcs; T.getStartPositionOfChar = was.start; T.getComputedTextLength = was.len; }
      out.asked = asked;
      /* Picking entries one after another leaves the fields that are
         already as they should be alone. */
      const seen = [];
      const mo = new MutationObserver(list=> list.forEach(m=> seen.push(m.target.className)));
      /* The first pick may lock what nothing picked left open; that is a
         change. The ones after it find everything as they want it. */
      deselect(); toggleInSelection('lq0'); await wait(30);
      mo.observe(document.body, {subtree: true, attributes: true, attributeFilter: ['contenteditable']});
      ['lq3', 'lq7', 'lq9', 'lq10'].forEach(id=> toggleInSelection(id));
      await wait(50);
      mo.disconnect();
      out.editableWrites = seen.length;
      /* A drop after a frame still owed draws the connectors once before
         the rebuild, not twice. */
      const g = document.querySelector('.node[data-id="lq9"]');
      const b = g.getBoundingClientRect(), sx = b.x + b.width/2, sy = b.y + b.height/2;
      g.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
      for(let k = 1; k <= 4; k++){ window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:sx + k*12, clientY:sy + k*8})); await wait(20); }
      window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:sx + 64, clientY:sy + 40}));
      out.owed = !!(dragRedrawFrame || dragRedrawTimer);
      let draws = 0; const real = window.redrawEdges;
      window.redrawEdges = function(...a){ draws++; return real.apply(this, a); };
      try{ window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true})); } finally { window.redrawEdges = real; }
      out.dropDraws = draws;
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
      deselect();
    }
    return out;
  });
  check('a note\'s ink is measured where the layout puts its letters, without asking it',
        r.texts >= 10 && r.worst < 1e-6, JSON.stringify({texts: r.texts, worst: r.worst}));
  check('a note along its line has the length the layout gives it',
        r.lengths.length >= 3 && r.lengths.every(Boolean), JSON.stringify(r.lengths));
  check('remembered, the notes are drawn as they are with nothing remembered', r.sameDrawing, JSON.stringify(r.drawn));
  check('and a redraw asks the layout nothing about them', !r.asked.style && !r.asked.start && !r.asked.length, JSON.stringify(r.asked));
  check('picking entry after entry sets no field writable that already was', r.editableWrites === 0, String(r.editableWrites));
  check('a drop with a frame still owed draws the connectors once before the rebuild',
        r.owed && r.dropDraws === 2, JSON.stringify({owed: r.owed, draws: r.dropDraws}));
  });
  await scenario("an edit redraws only the entries it changed", async () => {
  /* Every entry is still drawn each pass, and one whose drawing comes out
     as it was keeps the drawing it had (drawOrKeep). Two claims, checked:
     an edit to one entry leaves every other entry's drawing the very same
     element, and what is kept is, entry by entry, the markup a pass that
     keeps nothing would draw. */
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const out = {kept: {}, same: {}};
    try{
      applyEdit(()=>{ workingNodes.length = 0;
        for(let i = 0; i < 60; i++) workingNodes.push(['dk' + i, 'Entry ' + i, i ? 'dk' + Math.floor((i - 1) / 2) : null, null,
          i % 5 === 0 ? 'A note' : null, i % 11 === 0 ? 'ellipse' : null,
          {pos:[(i % 8)*170, Math.floor(i / 8)*110], colors: i % 7 === 0 ? ['#cc2222', '#2222cc'] : undefined,
           border: i % 9 === 0 ? 'wavy' : undefined, tags: i % 6 === 0 ? ['probe'] : undefined}]);
      });
      const opt = id=> { const it = workingNodes.find(x=> x[0] === id); it[6] = Object.assign({}, it[6]); return it[6]; };
      const EDITS = {
        recolour: ['dk20', ()=> { opt('dk20').colors = ['#22aa22']; }],
        rename: ['dk23', ()=> { workingNodes.find(x=> x[0] === 'dk23')[1] = 'Entry 2x'; }],
        move: ['dk25', ()=> { opt('dk25').pos = [2000, 2000]; }],
        tag: ['dk27', ()=> { opt('dk27').tags = ['other']; }]
      };
      const drawn = ()=> new Map([...document.querySelectorAll('#nodeLayer .node[data-id]')].map(g=> [g.dataset.id, g]));
      for(const [k, [id, edit]] of Object.entries(EDITS)){
        const was = drawn();
        applyEdit(edit);
        await new Promise(res=> setTimeout(res, 50));
        const now = drawn();
        out.kept[k] = {others: [...now].filter(([x, g])=> x !== id && g !== was.get(x)).length,
                       changed: now.get(id) !== was.get(id), total: now.size};
        const warm = new Map([...drawnEntries].map(([x, rec])=> [x, drawingSig(rec.pieces)]));
        drawnEntries = new Map(); renderNodes();
        const cold = new Map([...drawnEntries].map(([x, rec])=> [x, rec.sig]));
        out.same[k] = cold.size === warm.size && cold.size >= 60 && [...cold].every(([x, s])=> warm.get(x) === s);
      }
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x)); });
    }
    return out;
  });
  check('an edit to one entry keeps every other entry\'s drawing, and draws that one anew',
        Object.values(r.kept).every(k=> k.others === 0 && k.changed && k.total >= 60), JSON.stringify(r.kept));
  check('what is kept is, entry by entry, what a pass that keeps nothing draws',
        Object.values(r.same).every(Boolean), JSON.stringify(r.same));
  });
  await scenario("an edit redraws only the connectors it changed", async () => {
  /* The connectors' half of the scenario above (keepEdgeDrawings): every
     connector is still routed and drawn each pass, and one whose drawing
     comes out as it was keeps the element it had. Checked: an edit that
     moves nothing keeps every line but the ones it changed, and what is
     kept is, element for element, the markup a pass that keeps nothing
     draws — with gradients, notes, double lines and hops among them. */
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice()), beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {kept: {}, same: {}};
    const lines = ()=> [...edgeLayer.querySelectorAll(':scope > path.edge.struct:not(.dbl-inner)')];
    const markup = ()=> [edgeLayer, arrowLayer, leaderHitLayer].map(L=> [...L.childNodes]
      .filter(e=> e.nodeType === 1).map(e=> e.outerHTML).join('\n')).join('\n--\n');
    try{
      applyEdit(()=>{
        workingNodes.length = 0;
        for(let i = 0; i < 60; i++) workingNodes.push(['ek' + i, 'Entry ' + i, i ? 'ek' + Math.floor((i - 1) / 2) : null, null, null, null,
          {pos:[(i % 8)*190, Math.floor(i / 8)*130], tags: i % 6 === 0 ? ['probe'] : undefined}]);
        EDGE_STYLES.length = 0;
        EDGE_STYLES.push({from:'ek1', to:'ek3', gradient:['#2f9a4a', '#2b54c8']},
                         {from:'ek2', to:'ek5', note:'a note', notePos:'above'},
                         {from:'ek4', to:'ek9', dash:'double'},
                         {from:'ek6', to:'ek13', routing:'straight'});
      });
      const opt = id=> { const it = workingNodes.find(x=> x[0] === id); it[6] = Object.assign({}, it[6]); return it[6]; };
      // A note's plate is styled once its words have landed; the chart settles first.
      await new Promise(res=> setTimeout(res, 50));
      applyEdit(()=>{});
      const EDITS = {
        recolour: [[], ()=> { opt('ek40').colors = ['#22aa22']; }],
        note: [[], ()=> { workingNodes.find(x=> x[0] === 'ek41')[4] = 'A note of its own'; }],
        line: [['ek4|ek9'], ()=> { EDGE_STYLES.find(s=> s.to === 'ek9').dash = 'dashed'; }],
        // A sweep is in edgeDefs, drawn afresh: the line keeps its element and wears the new one.
        gradient: [[], ()=> { EDGE_STYLES.find(s=> s.to === 'ek3').gradient = ['#cc2222', '#2222cc']; }]
      };
      for(const [k, [changed, edit]] of Object.entries(EDITS)){
        const was = new Map(lines().map(p=> [p.dataset.from + '|' + p.dataset.to, {el: p, html: p.outerHTML}]));
        applyEdit(edit);
        await new Promise(res=> setTimeout(res, 50));
        const now = lines();
        const key = p=> p.dataset.from + '|' + p.dataset.to;
        out.kept[k] = {asWas: now.filter(p=> was.get(key(p)) && was.get(key(p)).html === p.outerHTML).length,
                       /* A line drawn as it was, but whose head or cap at the entry the
           edit touched is not, goes with them: a connector is kept whole. */
                       lost: now.filter(p=> was.get(key(p)) && was.get(key(p)).html === p.outerHTML && was.get(key(p)).el !== p
                                            && !(k === 'recolour' && p.dataset.to === 'ek40')).length,
                       changed: changed.every(c=> { const p = now.find(q=> key(q) === c); return p && p !== was.get(c).el; }),
                       total: now.length};
        if(k === 'gradient'){
          const p = now.find(q=> key(q) === 'ek1|ek3');
          const g = document.getElementById(((p && p.getAttribute('stroke')) || '').replace(/^url\(#|\)$/g, ''));
          out.sweep = g ? [...g.querySelectorAll('stop')].map(st=> st.getAttribute('stop-color')).join(' ') : null;
        }
        const warm = markup();
        drawnEdges = new Map(); redrawEdges();
        out.same[k] = warm === markup() && warm.length > 1000;
      }
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    }
    return out;
  });
  check('an edit keeps every connector\'s drawing but those it changed, and draws those anew',
        Object.values(r.kept).every(k=> k.lost === 0 && k.asWas >= k.total - 3 && k.changed && k.total >= 59), JSON.stringify(r.kept));
  check('a kept line wears the sweep its connector has now', r.sweep === '#cc2222 #2222cc', r.sweep);
  check('what is kept is what a pass that keeps nothing draws, connector for connector',
        Object.values(r.same).every(Boolean), JSON.stringify(r.same));
  });
  await scenario("an entry's controls are built when something reaches them", async () => {
  /* The grips, the turning handle and the connector strips are built the
     first time the pointer, a selection or a connector drag reaches an
     entry (nodeControlsWanted). What is checked is that nothing a person
     can do finds them missing: under the pointer they are there, selected
     they are there, and a connector dragged onto an entry the pointer had
     never visited still lands on the ring it is over. */
  const setup = await page.evaluate(async ()=>{
    const out = {before: workingNodes.map(x=> x.slice()), beforeStyles: EDGE_STYLES.length};
    applyEdit(()=>{
      workingNodes.length = 0;
      for(let i = 0; i < 40; i++) workingNodes.push(['ncX' + i, 'Filler ' + i, null, null, null, null, {pos:[2000 + (i % 8)*170, 2000 + Math.floor(i / 8)*110]}]);
      workingNodes.push(['ncA', 'From here', null, null, null, null, {pos:[0, 0]}]);
      workingNodes.push(['ncB', 'To there', null, null, null, null, {pos:[400, 0], colors:['#cc2222', '#2222cc']}]);
      workingNodes.push(['ncC', 'Picked', null, null, null, null, {pos:[0, 200]}]);
    });
    deselect();
    vs = 1; vx = 300; vy = 300; applyTransform();
    await new Promise(r=> setTimeout(r, 300));
    const box = id=> { const b = document.querySelector(`.node[data-id="${id}"] rect`).getBoundingClientRect();
                       return {x: b.left, y: b.top, w: b.width, h: b.height}; };
    out.a = box('ncA'); out.b = box('ncB');
    out.builtAtFirst = [...document.querySelectorAll('.node .node-controls')].filter(c=> c.childElementCount).length;
    out.perEntry = document.querySelectorAll('#nodeLayer .node *').length / nodes.size;
    selectNode('ncC');
    out.selectedGrips = document.querySelectorAll('.node[data-id="ncC"] .node-resize').length;
    return out;
  });
  await page.mouse.move(setup.a.x + setup.a.w/2, setup.a.y + setup.a.h/2);
  await wait(80);
  const hovered = await page.evaluate(()=> ({
    grips: document.querySelectorAll('.node[data-id="ncA"] .node-resize').length,
    strips: document.querySelectorAll('.node[data-id="ncA"] .node-handle').length,
    bUnbuilt: !document.querySelector('.node[data-id="ncB"] .node-handle')}));
  /* From A's right strip onto the outer ring of B's left side. */
  const right = await page.evaluate(()=>{
    const h = document.querySelector('.node[data-id="ncA"] .node-handle[data-side="right"] .node-handle-hit').getBoundingClientRect();
    return {x: h.left + h.width/2, y: h.top + h.height/2};
  });
  await page.mouse.move(right.x, right.y);
  await page.mouse.down();
  for(let i = 1; i <= 8; i++){ await page.mouse.move(right.x + i*20, right.y); await wait(16); }
  /* Where B's outer ring will be grabbed, worked out from the box rather
     than read off the strip, which must not exist yet. */
  const outer = await page.evaluate(()=>{
    const n = nodes.get('ncB');
    const hit = sideBandRect(n, n.h, 'left', -ringStepFor(n), BAND_HIT_DEFAULT).hit;
    const p = new DOMPoint(hit.x + hit.width/2, hit.y + hit.height/2).matrixTransform(nodeLayer.getScreenCTM());
    return {x: p.x, y: p.y, unbuilt: nodeControlsWanted.has('ncB')};
  });
  await page.mouse.move(outer.x, outer.y);
  await wait(60);
  const over = await page.evaluate(()=>{
    const t = document.querySelector('.node-handle.drop-target');
    return {target: t ? t.dataset.id + ':' + t.dataset.side + ':' + t.dataset.ring : null};
  });
  await page.mouse.up();
  await wait(200);
  const done = await page.evaluate((setup)=>{
    const made = EDGE_STYLES.find(s=> s.from === 'ncA' && s.to === 'ncB') ||
                 (nodes.get('ncB') && nodes.get('ncB').parent === 'ncA') ||
                 workingNodes.some(x=> x[0] === 'ncB' && JSON.stringify(x[2]).includes('ncA'));
    applyEdit(()=>{ workingNodes.length = 0; setup.before.forEach(x=> workingNodes.push(x));
                    EDGE_STYLES.length = setup.beforeStyles; });
    deselect();
    return {made: !!made};
  }, setup);
  check('a redraw builds no entry\'s controls the pointer has not reached', setup.builtAtFirst === 0,
        setup.builtAtFirst);
  check('so an entry is a handful of elements, not forty', setup.perEntry < 12, setup.perEntry);
  check('an entry under the pointer has its four grips and four strips', hovered.grips === 4 && hovered.strips === 4,
        JSON.stringify(hovered));
  check('…and one the pointer has not been to has none yet', hovered.bUnbuilt);
  check('a selected entry has its grips', setup.selectedGrips === 4, setup.selectedGrips);
  check('a connector dragged onto an entry never visited lights the ring it is over',
        outer.unbuilt && over.target === 'ncB:left:1', JSON.stringify({outer, over}));
  check('and is drawn when let go', done.made, JSON.stringify(done));
  });


  /* A reader's press, worked out by the reckoner and drawn in place
     (readerTurned, the third review's item 3): only what it changed
     is drawn again, and what it draws is what a whole redraw would. */
  await scenario("a reader's press draws only what it changes, as a whole redraw would", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      applyEdit(()=>{
        workingNodes.push(['rt1', 'Lamp', null, null, null, null, {pos: [9000, 9000], switch: {onColor: '#cc2222'}}]);
        workingNodes.push(['rt2', '', null, null, null, null, {pos: [9300, 9000], size: [64, 64], switch: {look: 'lever', count: 3, inks: ['#2222cc', '#22cc22', '#cc22cc']}}]);
        workingNodes.push(['rt3', '3', null, null, null, null, {pos: [9000, 9300], math: 'number'}]);
        workingNodes.push(['rt4', '4', null, null, null, null, {pos: [9200, 9300], math: 'number'}]);
        workingNodes.push(['rt5', '', ['rt3', 'rt4'], null, null, null, {pos: [9100, 9500], math: 'result'}]);
        workingNodes.push(['rt6', 'Fed by the lamp', 'rt1', null, null, null, {pos: [9000, 9200]}]);
        EDGE_STYLES.push({from: 'rt4', to: 'rt5', note: '×'});
      });
      await wait(60);
      readOnlyView = true; rebuildChart(); await wait(40);
      /* What is drawn, as markup, and which drawings are still the same
         elements: a whole redraw would make them all anew. */
      const drawn = ()=> [nodeLayer, edgeLayer].map(L=> L.innerHTML).join('\n');
      const els = ()=> new Map([...nodeLayer.querySelectorAll('.node[data-id]')].map(g=> [g.dataset.id, g]));
      const same = (a, b, but)=> [...a].filter(([id, g])=> !but.includes(id) && b.get(id) === g).length;
      let before = els();
      const spent = [];
      const timed = fn=>{ const t0 = performance.now(); fn(); spent.push(performance.now() - t0); };
      timed(()=> flipSwitch('rt1'));
      out.on = nodes.get('rt1').switch.on === true && nodes.get('rt1').color === '#cc2222';
      out.edgeInk = structEdges.find(e=> e.from === 'rt1' && e.to === 'rt6').color === nodes.get('rt6').color;
      const others = before.size - 1;
      out.kept = same(before, els(), ['rt1']) === others;
      const pressed = drawn();
      rebuildChart(); await wait(20);
      out.asWhole = drawn() === pressed;
      before = els();
      timed(()=> flipLever('rt2'));
      out.lever = nodes.get('rt2').lever.at === 1 && nodes.get('rt2').color === '#22cc22';
      out.leverKept = same(before, els(), ['rt2']) === before.size - 1;
      const moved = drawn();
      rebuildChart(); await wait(20);
      out.leverAsWhole = drawn() === moved;
      before = els();
      scnShown = scnShown || new Set();
      timed(()=> scenarioSteps([{do: 'set', node: 'rt4', value: 5}], 0));
      out.sum = nodes.get('rt5').mathValue === 15 && nodes.get('rt5').label === '15';
      const counted = drawn();
      rebuildChart(); await wait(20);
      out.sumAsWhole = drawn() === counted;
      out.spent = spent.map(t=> Math.round(t));
      readOnlyView = false; switchFlips.clear(); switchSteps.clear(); mathSets.clear(); rebuildChart();
      return out;
    });
    check('a switch pressed by a reader is drawn on, in its own colour, and what runs from it as before', r.on && r.edgeInk, JSON.stringify(r));
    check('…with every other entry\'s drawing left as it was', r.kept, JSON.stringify(r));
    check('…and the chart is what a whole redraw draws', r.asWhole, JSON.stringify(r));
    check('a lever moved by a reader the same: its colour, the rest untouched, as a whole redraw', r.lever && r.leverKept && r.leverAsWhole, JSON.stringify(r));
    check('a number a scenario sets is counted into its sum, as a whole redraw counts it', r.sum && r.sumAsWhole, JSON.stringify(r));
  });

  await scenario("on a phone a carry and a letter draw only what they change, as a whole pass would", async () => {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      const frame = () => new Promise(res => requestAnimationFrame(() => res()));
      const out = {};
      /* The connectors' layers, the defs they name and the entries, as
         markup; a callout's note is numbered by the pass, not the chart. */
      /* A callout whose line moved under it follows by a translation
         (nudgeCalloutCard) until an entry is next drawn from the chart,
         so it is compared by where it stands on screen. */
      const snap = (followed = new Set()) => JSON.stringify({
        layers: [edgeLayer, arrowLayer, leaderHitLayer].map(l => [...l.children].map(c => c.outerHTML).join('\n')),
        defs: [...edgeDefs.children].map(c => c.outerHTML).sort().join('\n'),
        nodes: [...document.querySelectorAll('#canvas .node')].map(g => followed.has(g.dataset.id)
          ? g.dataset.id + ' at ' + ['x', 'y', 'width', 'height'].map(k => Math.round(g.getBoundingClientRect()[k] * 4) / 4).join()
          : g.outerHTML).join('\n'),
        ignored: [...redrawEdges.ignored].sort().join()
      }).replace(/note-along-[0-9]+/g, 'note-along');
      const keep = keepCarriedDrawing, keepMerge = keepCarriedAmalgam;
      let kept = 0;
      keepCarriedDrawing = (...a) => { const y = keep(...a); if(y) kept++; return y; };
      keepCarriedAmalgam = (...a) => { const y = keepMerge(...a); if(y) kept++; return y; };
      try{
        rebuildChart();
        /* 1: every entry carried three steps, each frame drawn as a carry
           draws it and then again by a pass that keeps nothing, on the
           same held routes. */
        const differ = []; let frames = 0;
        for(const id of [...nodes.keys()]){
          const n = nodes.get(id), x0 = n.x, y0 = n.y;
          const memo = seedCarryRoutes(), moving = new Set([id]);
          for(let i = 0; i < 3; i++){
            n.x += 23; n.y += 17;
            dragRouteHold = {memo, moving}; try{ redrawEdges(); } finally{ dragRouteHold = null; }
            const a = snap();
            drawnEdges = new Map();
            dragRouteHold = {memo, moving}; try{ redrawEdges(); } finally{ dragRouteHold = null; }
            frames++;
            if(a !== snap()) differ.push(id + '/' + i);
          }
          n.x = x0; n.y = y0; redrawEdges();
        }
        out.carry = {frames, kept, differ: differ.slice(0, 5)};

        /* 2: words typed into an entry grow it; what the preview drew is
           what drawing the whole chart again on the same routes draws. */
        /* Drawn twice first: a link turned to face an entry drawn after
           it faces where that entry stood before (linkNodeTarget), and
           the second pass is what a pass drawn on a drawn chart draws. */
        rebuildChart(); renderNodes(); await wait(60);
        selectNode('n7'); openNodeEditor('n7'); await wait(300);
        const surf = richFields.get('nodeEditorText').surface;
        surf.focus();
        const end = document.createRange(); end.selectNodeContents(surf); end.collapse(false);
        getSelection().removeAllRanges(); getSelection().addRange(end);
        const box = () => { const n = nodes.get('n7'); return [n.x, n.y, n.w, n.h].join(); }, box0 = box();
        let drawnAll = 0;
        const all = renderNodes;
        renderNodes = (o) => { if(!o) drawnAll++; return all(o); };
        try{
          for(const w of [' and a good many words more', ' to make it grow']){
            document.execCommand('insertText', false, w); await frame(); await frame();
          }
        } finally{ renderNodes = all; }
        out.grew = box() !== box0;
        out.drawnAll = drawnAll;
        const followed = new Set([...document.querySelectorAll('#canvas .node[data-follow-d-x]')].map(g => g.dataset.id));
        const typed = snap(followed);
        drawnEdges = new Map();
        renderNodes();
        dragRouteHold = {memo: labelPreview.routeMemo, moving: new Set(['n7'])};
        try{ redrawEdges(); } finally{ dragRouteHold = null; }
        applyVisibility(); paintSelectionHighlight('n7'); paintMultiSelection();
        document.querySelector('.node[data-id="n7"]').classList.add('selected'); nodeControlsOn('n7');
        const fresh = snap(followed); out.typedSame = typed === fresh;
        out.links = previewDrawn('n7').length - 1;
        if(!out.typedSame){ let j = 0; while(typed[j] === fresh[j]) j++; out.at = [typed.slice(Math.max(0, j - 80), j + 80), fresh.slice(Math.max(0, j - 80), j + 80)]; }
        closeNodeEditor(); await wait(60);
      } finally{
        keepCarriedDrawing = keep; keepCarriedAmalgam = keepMerge;
      }

      /* 3: while a word is being composed in a field with a reading,
         nothing but its letters changes in the field. */
      selectNode('n1'); openNodeEditor('n1'); await wait(300);
      const field = richFields.get('nodeEditorText').surface;
      field.focus();
      const at = document.createRange(); at.selectNodeContents(field); at.collapse(false);
      getSelection().removeAllRanges(); getSelection().addRange(at);
      const seen = [];
      const watch = new MutationObserver(rs => rs.forEach(m => { if(m.type === 'childList') seen.push([...m.addedNodes, ...m.removedNodes].map(x => x.nodeName).join()); }));
      field.dispatchEvent(new CompositionEvent('compositionstart', {bubbles: true, data: ''}));
      watch.observe(field, {subtree: true, childList: true});
      const last = (() => { const w = document.createTreeWalker(field, NodeFilter.SHOW_TEXT); let t, z = null; while((t = w.nextNode())) z = t; return z; })();
      for(const ch of 'bdx'){ last.textContent += ch; field.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertCompositionText', data: ch})); await frame(); await frame(); }
      await wait(80);
      watch.disconnect();
      out.composing = seen.slice(0, 6);
      field.dispatchEvent(new CompositionEvent('compositionend', {bubbles: true, data: 'bdx'}));
      await wait(80);
      out.composedText = field.textContent.endsWith('bdx') && !/bdxb|bbdx/.test(field.textContent);
      out.composeEnded = fieldComposing === false;
      closeNodeEditor(); await wait(60);
      return out;
    });
    check('a carry draws only the connectors that change', r.carry.frames > 100 && r.carry.kept > 0 && !r.carry.differ.length, JSON.stringify(r.carry));
    check('a letter typed into an entry draws that entry, not the chart', r.grew && r.drawnAll === 0, JSON.stringify([r.grew, r.drawnAll]));
    check('…and what it draws is what a whole pass draws, an entry that goes to it called what it now says', r.typedSame && r.links > 0, JSON.stringify(r.at || r.links));
    check('while a word is composed, nothing is put into the field or taken out of it but its letters', !r.composing.length, JSON.stringify(r.composing));
    check('…and the word is there once when it is done', r.composedText && r.composeEnded);
  });

  await scenario("a group carried moves the lines inside it rather than drawing them, and everything carried moves the drawing", async () => {
    /* By the picture: a line moved is the same line drawn there only to
       the eye, since its markup says where it was and by how much. The
       pictures and anything that moves by itself are hidden, and the
       style bar, which follows the hand on a timer of its own. */
    const look = async () => (await page.screenshot()).toString('base64');
    const spots = (a, b) => page.evaluate(async ([a, b]) => {
      const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
      const read = img => { const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data; };
      const [x, y] = (await Promise.all([load(a), load(b)])).map(read);
      let n = 0;
      for(let i = 0; i < x.length; i += 4) if(Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i+1] - y[i+1]), Math.abs(x[i+2] - y[i+2])) > 40) n++;
      return n;
    }, [a, b]);
    const pick = (share, plate) => page.evaluate(([share, plate]) => {
      if(!plate) carryPlate = () => null;
      fitToView(20);
      const st = document.createElement('style');
      st.textContent = 'image{visibility:hidden!important} *{animation:none!important;transition:none!important} #styleBar{display:none!important}';
      document.head.appendChild(st);
      const ids = [...nodes.keys()].filter(id => !isArrayNode(nodes.get(id)));
      const c = nodes.get(ids[0]);
      const picked = share >= 1 ? [...nodes.keys()]
        : ids.map(id => nodes.get(id)).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))
             .slice(0, Math.ceil(ids.length * share)).map(n => n.id);
      multiSelection.clear(); picked.forEach(id => multiSelection.add(id)); paintMultiSelection();
      window.__counts = {kept: 0, drawn: 0};
      const keep = keepCarriedDrawing, all = redrawEdges;
      keepCarriedDrawing = (...a) => { const y = keep(...a); if(y) __counts.kept++; return y; };
      redrawEdges = (...a) => { __counts.drawn++; return all(...a); };
      const r = document.querySelector(`#canvas .node[data-id="${CSS.escape(ids[0])}"]`).getBoundingClientRect();
      return {x: r.left + r.width / 2, y: r.top + r.height / 2};
    }, [share, plate]);
    const out = {};

    /* 1: half the chart in the hand, and every frame of the carry against
       a pass that keeps nothing, on the same held routes. */
    let at = await pick(0.5, true);
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    out.group = [];
    for(let i = 1; i <= 3; i++){
      await page.mouse.move(at.x + i * 17, at.y + i * 11, {steps: 2});
      await page.waitForTimeout(150);
      const a = await look();
      await page.evaluate(() => {
        const st = nodeDragState, moving = new Set(st.members.map(m => m.id));
        refitArraysForDrag([...moving]).forEach(id => moving.add(id));
        drawnEdges = new Map();
        dragRouteHold = {memo: st.routeMemo, moving};
        try{ redrawEdges(); } finally{ dragRouteHold = null; }
        applyVisibility({edgesOnly: true});
        if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId, {edgesOnly: true});
      });
      out.group.push(await spots(a, await look()));
    }
    out.kept = await page.evaluate(() => __counts.kept);
    await page.mouse.up();

    /* 2: all of it in the hand, once moved as a drawing and once drawn
       as an ordinary carry draws, the same way by the same hand. */
    const whole = async (plate) => {
      await freshPage();
      /* Settled first: a face that lands in the middle of a carry sizes
         entries again, and the two carries would not be of one chart. */
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      at = await pick(1, plate);
      // Counted from the press: a page still settling may draw before it.
      await page.mouse.move(at.x, at.y); await page.mouse.down();
      await page.evaluate(() => { __counts.drawn = 0; });
      await page.mouse.move(at.x + 40, at.y + 25, {steps: 4});
      await page.mouse.move(at.x + 61, at.y + 33, {steps: 4});
      await page.waitForTimeout(150);
      const during = await page.evaluate(() => ({
        plate: !!carryPlateNow, drawn: __counts.drawn,
        moved: [edgeLayer, nodeLayer, arrowLayer].map(l => l.getAttribute('transform') || '')
      }));
      await page.mouse.up(); await page.waitForTimeout(300);
      return Object.assign(during, {
        picture: await look(),
        chart: await page.evaluate(() => JSON.stringify([workingNodes, EDGE_STYLES])),
        after: await page.evaluate(() => ({plate: !!carryPlateNow,
          moved: [edgeLayer, nodeLayer, arrowLayer].some(l => l.hasAttribute('transform'))}))
      });
    };
    const moved = await whole(true), drawn = await whole(false);
    out.whole = {plate: moved.plate, drawn: moved.drawn, moved: moved.moved, ordinary: [drawn.plate, drawn.drawn],
                 after: moved.after, sameChart: moved.chart === drawn.chart, diff: (()=>{const A=JSON.parse(moved.chart),B=JSON.parse(drawn.chart);const d=[];A[0].forEach((r,i)=>{if(JSON.stringify(r)!==JSON.stringify(B[0][i]))d.push(JSON.stringify(r).slice(0,400)+' VS '+JSON.stringify(B[0][i]).slice(0,400))});A[1].forEach((r,i)=>{if(JSON.stringify(r)!==JSON.stringify(B[1][i]))d.push(JSON.stringify(r)+' VS '+JSON.stringify(B[1][i]))});if(A[1].length!==B[1].length)d.push('len');return d.slice(0,3);})(), spots: await spots(moved.picture, drawn.picture)};

    /* 3: one entry left on the paper makes it an ordinary carry. */
    await freshPage();
    out.leftOne = await page.evaluate(() => {
      const ids = [...nodes.keys()].filter(id => !isArrayNode(nodes.get(id)));
      multiSelection.clear(); ids.slice(1).forEach(id => multiSelection.add(id));
      const n = nodes.get(ids[1]);
      return !!carryPlate({members: [...multiSelection].map(id => ({id, node: nodes.get(id)})), node: n});
    });
    check('a group carried moves the lines between its own entries, and the picture is what drawing them there draws',
          out.kept > 0 && out.group.every(s => s < 50), JSON.stringify([out.kept, out.group]));
    check('everything carried moves the drawing and draws no line while the hand is down',
          out.whole.plate && out.whole.drawn === 0 && out.whole.moved.every(t => /^translate\(/.test(t)) &&
          !out.whole.ordinary[0] && out.whole.ordinary[1] > 0, JSON.stringify(out.whole));
    check('…and the drop leaves the chart and its picture as an ordinary carry leaves them',
          out.whole.sameChart && out.whole.spots < 50 && !out.whole.after.plate && !out.whole.after.moved, JSON.stringify(out.whole));
    check('a carry that leaves one entry behind is an ordinary one', out.leftOne === false);
  });

  await scenario("a line between two entries carried together keeps its shape, while carried and once let go", async () => {
    /* n4 → n8 is a curve across the fixture, routed round entries that
       stay behind when the two are carried: routed again, it came out
       another shape at the first frame and again at the drop. */
    const shape = () => page.evaluate(() => {
      const r = drawnRoutes.get(calloutEdgeKey('n4', 'n8')), a = nodes.get('n4');
      return r.pts.map(q => [Math.round((q.x - a.x) * 10) / 10, Math.round((q.y - a.y) * 10) / 10]);
    });
    const same = (p, q) => JSON.stringify(p.filter((v, i) => !i || i === p.length - 1 || !(v[0] === p[i-1][0] && v[0] === p[i+1][0] || v[1] === p[i-1][1] && v[1] === p[i+1][1])))
      === JSON.stringify(q.filter((v, i) => !i || i === q.length - 1 || !(v[0] === q[i-1][0] && v[0] === q[i+1][0] || v[1] === q[i-1][1] && v[1] === q[i+1][1])));
    const carry = async (pin) => {
      await freshPage();
      await page.evaluate((pin) => {
        if(!pin) pinCarriedShapes = () => {};
        /* The shape is kept as carried; whether it may cross more is another check's. */
        else crossingsOf = () => 0;
        fitToView(20); setSelection(['n4', 'n8'], 'n4');
        const r = document.querySelector('#canvas .node[data-id="n4"]').getBoundingClientRect();
        return {x: r.left + r.width / 2, y: r.top + r.height / 2};
      }, pin);
      const before = await shape(), seen = [];
      for(let k = 0; k < 3; k++){
        const p = await page.evaluate(() => { const r = document.querySelector('#canvas .node[data-id="n4"]').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
        await page.mouse.move(p.x, p.y); await page.mouse.down();
        await page.mouse.move(p.x + 25, p.y + 14, {steps: 5}); await page.waitForTimeout(200);
        const during = await shape();
        await page.mouse.up(); await page.waitForTimeout(300);
        seen.push([same(during, before), same(await shape(), before)]);
      }
      return {seen, bends: await page.evaluate(() => bendListOf('n4', 'n8').length)};
    };
    const kept = await carry(true), routed = await carry(false);
    check('a line between two entries carried together moves as it is from the first frame', kept.seen.every(s => s[0]), JSON.stringify(kept));
    check('…and keeps that shape when they are let go, written down as its corners', kept.seen.every(s => s[1]) && kept.bends > 0, JSON.stringify(kept));
    check('…where routed again at the drop it would have come out another shape', routed.seen.some(s => !s[1]), JSON.stringify(routed));

    /* An array whose members are all carried is moved, not drawn, and
       one the carry does not reach is kept: by the picture, against
       every array drawn again. */
    await freshPage();
    await page.evaluate(() => {
      fitToView(20);
      const st = document.createElement('style');
      st.textContent = 'image{visibility:hidden!important} *{animation:none!important;transition:none!important} #styleBar{display:none!important}';
      document.head.appendChild(st);
      setSelection(['n21', 'n22', 'n24'], 'n21');
    });
    const p = await page.evaluate(() => { const r = document.querySelector('#canvas .node[data-id="n21"]').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
    const look = async () => (await page.screenshot()).toString('base64');
    const spots = (a, b) => page.evaluate(async ([a, b]) => {
      const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
      const read = img => { const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data; };
      const [x, y] = (await Promise.all([load(a), load(b)])).map(read);
      let n = 0;
      for(let i = 0; i < x.length; i += 4) if(Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i+1] - y[i+1]), Math.abs(x[i+2] - y[i+2])) > 40) n++;
      return n;
    }, [a, b]);
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    const frames = [];
    for(let i = 1; i <= 3; i++){
      await page.mouse.move(p.x + i * 21, p.y + i * 9, {steps: 2}); await page.waitForTimeout(150);
      // The frame round n21, n22 and n24 moved as it was; n27 not drawn again either.
      const held = await page.evaluate(() => ({ids: [...arrayLayer.children].map(g => g.dataset.id + (g.getAttribute('transform') ? '+' : ''))}));
      const a = await look();
      await page.evaluate(() => {
        const st = nodeDragState, moving = new Set(st.members.map(m => m.id));
        renderNodes({arraysOnly: true});
        drawnEdges = new Map();
        dragRouteHold = {memo: st.routeMemo, moving};
        try{ redrawEdges(); } finally{ dragRouteHold = null; }
        applyVisibility({edgesOnly: true});
        // Picked and lit as the page had them, which drawing an array again forgets.
        paintMultiSelection();
        if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
      });
      const b = await look();
      frames.push(Object.assign(held, {spots: await spots(a, b)}));
    }
    await page.mouse.up();
    check('an array whose members are all carried is moved rather than drawn again, and looks as drawing it again draws it',
          frames.every(f => f.spots < 50 && f.ids.includes('n25+') && f.ids.includes('n27')), JSON.stringify(frames));
  });

  await scenario("a drop draws only the entries it moved, and the chart comes out as a whole pass draws it", async () => {
    /* Every scenario checks that an entry kept undrawn is the entry
       drawing makes (RIZOMATICA_VERIFY_KEPT, drawOrKeep); this one turns
       that off, so a drop really keeps what it did not move, and holds
       the picture against a whole pass. */
    await page.evaluate(() => {
      window.RIZOMATICA_VERIFY_KEPT = false;
      fitToView(20);
      const st = document.createElement('style');
      st.textContent = 'image{visibility:hidden!important} *{animation:none!important;transition:none!important} #styleBar{display:none!important}';
      document.head.appendChild(st);
      window.__texts = 0;
      const text = renderNodeText;
      renderNodeText = (...a) => { __texts++; return text(...a); };
    });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const p = await page.evaluate(() => { const r = document.querySelector('#canvas .node[data-id="n4"]').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
    const look = async () => (await page.screenshot()).toString('base64');
    const spots = (a, b) => page.evaluate(async ([a, b]) => {
      const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
      const read = img => { const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data; };
      const [x, y] = (await Promise.all([load(a), load(b)])).map(read);
      let n = 0;
      for(let i = 0; i < x.length; i += 4) if(Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i+1] - y[i+1]), Math.abs(x[i+2] - y[i+2])) > 40) n++;
      return n;
    }, [a, b]);
    // A pass of the whole chart, for how many texts drawing every entry writes.
    const all = await page.evaluate(() => { __texts = 0; rebuildChart(); return __texts; });
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.mouse.move(p.x + 30, p.y + 18, {steps: 4}); await page.waitForTimeout(150);
    await page.evaluate(() => { __texts = 0; });
    await page.mouse.up(); await page.waitForTimeout(300);
    const out = await page.evaluate(() => ({drop: __texts, moved: !!workingEntry('n4')}));
    out.all = all;
    const a = await look();
    out.picked = await page.evaluate(() => selectedId || null);
    await page.evaluate(() => { rebuildChart(); });
    await page.waitForTimeout(200);
    out.spots = await spots(a, await look());
    check('a drop draws the entry it moved and not the rest of the chart', out.drop > 0 && out.drop < out.all / 4, JSON.stringify(out));
    check('…and the chart comes out as drawing all of it again draws it', out.spots < 50, JSON.stringify(out));
  });

  await scenario("a line may wait a frame or two in a carry, and none waits longer, and the hand at rest sees every line in place", async () => {
    /* The frame's budget for lines (CARRY_LINE_BUDGET) is spent at the
       bench's pace and rarely here; at nothing, every line that may wait
       does, so the waiting is what is checked: that lines do wait, that
       none waits past CARRY_MAX_WAIT frames, that a hand held still is
       caught up by frames of its own, and that the drop is exact. */
    await page.evaluate(() => {
      fitToView(20);
      const st = document.createElement('style');
      st.textContent = 'image{visibility:hidden!important} *{animation:none!important;transition:none!important} #styleBar{display:none!important}';
      document.head.appendChild(st);
      CARRY_LINE_BUDGET = 0;
      window.__budgets = [];
      const budget = carryBudget;
      carryBudget = st => { const b = budget(st); __budgets.push(b); return b; };
      setSelection(['n4', 'n8'], 'n4');
    });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const p = await page.evaluate(() => { const r = document.querySelector('#canvas .node[data-id="n4"]').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
    /* The lines alone: the entries, the frames and their lit outlines
       are what other checks hold, and an array carried with its members
       is drawn undimmed until the drop. */
    const look = async () => {
      await page.evaluate(() => { const s = document.createElement('style'); s.id = 'linesOnly'; s.textContent = '#nodeLayer,#arrayLayer,#bgLayer,#frontLayer{visibility:hidden!important}'; document.head.appendChild(s); });
      const shot = (await page.screenshot()).toString('base64');
      await page.evaluate(() => document.getElementById('linesOnly').remove());
      return shot;
    };
    const spots = (a, b) => page.evaluate(async ([a, b]) => {
      const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
      const read = img => { const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data; };
      const [x, y] = (await Promise.all([load(a), load(b)])).map(read);
      let n = 0;
      for(let i = 0; i < x.length; i += 4) if(Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i+1] - y[i+1]), Math.abs(x[i+2] - y[i+2])) > 40) n++;
      return n;
    }, [a, b]);
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    for(let i = 1; i <= 12; i++){ await page.mouse.move(p.x + i * 7, p.y - i * 6); await page.waitForTimeout(20); }
    await page.waitForTimeout(400);
    const out = await page.evaluate(() => {
      const streak = new Map();
      let longest = 0, waited = 0;
      for(const b of __budgets){
        waited += b.waited;
        /* A line with nothing to draw this frame is not waiting. */
        for(const k of [...streak.keys()]) if(!b.need.has(k)) streak.delete(k);
        for(const k of b.need.keys()){
          const n = b.chosen.has(k) ? 0 : (streak.get(k) || 0) + 1;
          streak.set(k, n); longest = Math.max(longest, n);
        }
      }
      return {passes: __budgets.length, waited, longest, most: CARRY_MAX_WAIT};
    });
    // The hand at rest: what is on screen against every line drawn afresh.
    const a = await look();
    await page.evaluate(() => {
      const st = nodeDragState, moving = new Set(st.members.map(m => m.id));
      drawnEdges = new Map();
      dragRouteHold = {memo: st.routeMemo, moving};
      try{ redrawEdges(); } finally{ dragRouteHold = null; }
      applyVisibility({edgesOnly: true});
      paintMultiSelection();
      if(selectedId && nodes.has(selectedId)) paintSelectionHighlight(selectedId);
    });
    out.still = await spots(a, await look());
    await page.mouse.up(); await page.waitForTimeout(300);
    const c = await look();
    await page.evaluate(() => { rebuildChart(); });
    await page.waitForTimeout(200);
    out.drop = await spots(c, await look());
    check('in a carry over its budget, lines wait for a later frame', out.waited > 0, JSON.stringify(out));
    check('…and none waits more than CARRY_MAX_WAIT frames', out.longest > 0 && out.longest < out.most, JSON.stringify(out));
    check('…a hand held still sees every line where a fresh pass draws it', out.still < 50, JSON.stringify(out));
    check('…and the drop leaves the chart as drawing all of it again draws it', out.drop < 50, JSON.stringify(out));
  });

  await scenario("#fps puts a meter of a carry's frames on the page, and nothing without it", async () => {
    const carry = async () => {
      const p = await page.evaluate(() => { fitToView(20); const r = document.querySelector('#canvas .node[data-id="n4"]').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
      await page.mouse.move(p.x, p.y); await page.mouse.down();
      for(let i = 1; i <= 8; i++){ await page.mouse.move(p.x + i * 5, p.y + i * 3); await page.waitForTimeout(20); }
      const during = await page.evaluate(() => { const b = document.querySelector('.carry-meter'); return b ? b.textContent : null; });
      await page.mouse.up(); await page.waitForTimeout(300);
      const after = await page.evaluate(() => { const b = document.querySelector('.carry-meter'); return b ? b.textContent : null; });
      return {during, after};
    };
    const plain = await carry();
    await freshPage();
    await page.evaluate(() => { location.hash = 'fps'; });
    const metered = await carry();
    const moved = await page.evaluate(() => !!workingEntry('n4') && nodes.get('n4').x);
    check('without #fps a carry puts no meter on the page', plain.during === null && plain.after === null, JSON.stringify(plain));
    check('with #fps the meter counts the frames while carrying', /^carrying: \d+ fps$/.test(metered.during || ''), JSON.stringify(metered));
    check('…and once let go says the carry\'s frame rate, its longest frame and the drop',
          /^carry: \d+ fps · longest frame \d+ ms · drop \d+ ms$/.test(metered.after || ''), JSON.stringify([metered, moved]));
    /* A carry of the whole chart moves the drawing rather than drawing it
       (carryPlate), and the meter stayed away (the owner's recording of
       18.12, which carried everything). */
    await freshPage();
    await page.evaluate(() => { location.hash = 'fps'; const all = [...nodes.keys()]; setSelection(all, 'n4'); });
    const whole = await carry();
    // A trial puts one thing out for the carry only, and says so.
    await freshPage();
    await page.evaluate(() => { location.hash = 'fps&trial=noglow,nolines'; });
    const trial = await page.evaluate(() => { window.__classes = []; new MutationObserver(() => __classes.push(document.body.className)).observe(document.body, {attributes: true, attributeFilter: ['class']}); return true; }) && await carry();
    const seen = await page.evaluate(() => ({during: __classes.some(c => /carry-trial-noglow/.test(c) && /carry-trial-nolines/.test(c)),
      after: !/carry-trial/.test(document.body.className)}));
    check('a trial on the meter puts its things out while carrying and back once let go, and says it ran',
          seen.during && seen.after && /^trial noglow, nolines · carry: \d+ fps/.test(trial.after || ''), JSON.stringify([trial, seen]));
    check('…a carry of the whole chart is metered too', /^carrying: \d+ fps$/.test(whole.during || '') &&
          /^carry: \d+ fps · longest frame \d+ ms · drop \d+ ms$/.test(whole.after || ''), JSON.stringify(whole));
  });

  /* The owner's phone, 18.12 (#fps&trial=noglow): a big group carried at
     10 frames a second with its glow and 120 without, so a finger's carry
     puts the glow out as a finger's pan already did, and the desktop keeps
     it (markCarryMoving). */
  await scenario("a finger's carry puts the glow out for as long as the hand is down", async () => {
    const carry = async () => {
      const p = await page.evaluate(() => { fitToView(20); setSelection(['n4', 'n5'], 'n4');
        const r = document.querySelector('#canvas .node[data-id="n4"]').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
      const halo = () => page.evaluate(() => { const lit = [...document.querySelectorAll('#canvas .node[data-id="n4"] *')].filter(e => getComputedStyle(e).filter !== 'none');
        return {cls: document.body.classList.contains('carry-moving'), filter: lit.length ? getComputedStyle(lit[0]).filter : 'none', lit: lit.length}; });
      // fitToView moves the view, and on a touch screen a moving view is unlit (markViewMoving) until it settles.
      await page.waitForFunction(() => !document.body.classList.contains('view-moving'), null, {timeout: 3000}).catch(() => {});
      await page.waitForTimeout(150); const before = await halo();
      await page.mouse.move(p.x, p.y); await page.mouse.down();
      for(let i = 1; i <= 6; i++){ await page.mouse.move(p.x + i * 5, p.y + i * 3); await page.waitForTimeout(20); }
      const during = await halo();
      await page.mouse.up(); await page.waitForTimeout(200);
      return {before, during, after: await halo()};
    };
    const desk = await carry();
    await freshPage();
    await page.evaluate(() => document.body.classList.add('touch-input'));
    const finger = await carry();
    check('a carry on a desktop keeps the glow on the picked entries', !desk.during.cls && desk.during.lit > 0 &&
          desk.during.filter === desk.before.filter, JSON.stringify(desk));
    check('…a finger\'s carry puts it out while the hand is down', finger.before.lit > 0 && finger.during.cls &&
          finger.during.lit === 0, JSON.stringify(finger));
    check('…and it is back once the hand lets go', !finger.after.cls && finger.after.filter === finger.before.filter, JSON.stringify(finger));
  });

  /* What a finger's carry keeps of the glow: the light of every piece it
     moves whole, drawn once as a picture (carryGlowPictures) — which must
     look as the glow it stands for, or a carry would flicker at its
     start and at its drop. Compared where nothing else changes: the same
     picked entries, lit by the stylesheet and then by their pictures. */
  await scenario("a carry's glow drawn as pictures looks as the glow does", async () => {
    const setUp = () => page.evaluate(() => {
      fitToView(20);
      const ids = ['n4', ...[...document.querySelectorAll('#canvas .node[data-id]')].map(g => g.dataset.id).filter(id => id !== 'n4').slice(0, 7)];
      multiSelection.clear(); ids.forEach(i => multiSelection.add(i)); paintMultiSelection();
      document.body.classList.add('touch-input');
      // A moving picture is never twice the same; the comparison leaves it out.
      document.querySelectorAll('#canvas .node-bio image').forEach(im => { im.style.opacity = 0; });
      return ids;
    });
    const ids = await setUp();
    // Each picture once it has stopped changing: a loaded file or a late paint is not the glow's doing.
    // Under a loaded machine a late paint can take seconds, so it is waited for longer than it ever takes alone.
    let unsettled = 0;
    const still = async () => { let was = null;
      for(let i = 0; i < 30; i++){ await page.waitForTimeout(150); const now = (await page.screenshot()).toString('base64'); if(now === was) return now; was = now; }
      unsettled++; return was; };
    const lit = await still();
    const laid = await page.evaluate(async ids => {
      const st = {plate: null, members: ids.map(id => ({g: document.querySelector(`#canvas .node[data-id="${CSS.escape(id)}"]`)}))};
      const pieces = glowPieces(st), glowing = pieces.length, halos = pieces.filter(([, f]) => /^url/.test(f)).length;
      carryGlowPictures(st);
      document.body.classList.add('carry-moving');
      for(let i = 0; i < 100 && document.querySelectorAll('.glow-pic').length < glowing; i++) await new Promise(r => setTimeout(r, 30));
      return {glowing, halos, pics: document.querySelectorAll('.glow-pic').length,
        unlit: [...document.querySelectorAll('.glow-pictured')].filter(e => getComputedStyle(e).filter !== 'none').length};
    }, ids);
    const pictured = await still();
    const diff = await page.evaluate(async ([a, b]) => {
      const load = async src => { const im = new Image(); im.src = 'data:image/png;base64,' + src; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const A = await load(a), B = await load(b);
      let off = 0, sum = 0;
      for(let i = 0; i < A.length; i += 4){
        const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
        sum += d; if(d > 24) off++;
      }
      return {off, mean: +(sum / (A.length / 4)).toFixed(3)};
    }, [lit, pictured]);
    await page.evaluate(() => { dropGlowPictures(); document.body.classList.remove('carry-moving'); });
    const gone = await page.evaluate(() => { document.querySelectorAll('#canvas .node-bio image').forEach(im => { im.style.opacity = ''; });
      return document.querySelectorAll('.glow-pic, .glow-pictured').length; });
    check('every glowing piece of the picked entries gets its picture', laid.glowing > 0 && laid.halos > 0 && laid.pics === laid.glowing, JSON.stringify(laid));
    check('…which looks as the glow it stands for, by the pixel near enough', diff.off < 40 && diff.mean < 0.1, JSON.stringify(Object.assign(diff, {unsettled})));
    check('…and goes with the carry', gone === 0, String(gone));
    /* And in a carry made by hand: pictures while the hand is down, none after. */
    await page.evaluate(() => { window.dragIsFree = () => true; });
    const p = await page.evaluate(id => { const r = document.querySelector(`#canvas .node[data-id="${CSS.escape(id)}"]`).getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; }, ids[0]);
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    for(let i = 1; i <= 6; i++){ await page.mouse.move(p.x + i * 4, p.y + i * 3); await page.waitForTimeout(25); }
    await page.waitForTimeout(300);
    const during = await page.evaluate(() => document.querySelectorAll('.glow-pic').length);
    await page.mouse.up(); await page.waitForTimeout(200);
    const after = await page.evaluate(() => document.querySelectorAll('.glow-pic, .glow-pictured').length);
    check('a finger\'s carry lays the pictures while the hand is down and takes them up at the drop', during > 0 && after === 0, JSON.stringify({during, after}));
    /* Made ahead while the entries stood picked (glowPrepareSoon), the
       pictures are there with the first step of the next carry. */
    await page.waitForTimeout(1500);
    const q = await page.evaluate(id => { const r = document.querySelector(`#canvas .node[data-id="${CSS.escape(id)}"]`).getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; }, ids[0]);
    await page.mouse.move(q.x, q.y); await page.mouse.down();
    await page.mouse.move(q.x + 6, q.y + 6); await page.mouse.move(q.x + 12, q.y + 10);
    // A moment: an array's frame is drawn again as the carry begins, and its picture is drawn after it.
    await page.waitForFunction(n => document.querySelectorAll('.glow-pic').length >= n, during, {timeout: 1500}).catch(() => {});
    const first = await page.evaluate(() => ({pics: document.querySelectorAll('.glow-pic').length, carrying: document.body.classList.contains('carry-moving')}));
    await page.mouse.up(); await page.waitForTimeout(200);
    check('…and, made while the entries stood picked, are there as the next begins', first.carrying && first.pics >= during, JSON.stringify([first, during]));
  });
  await scenario("everything the selection frame keeps, carried in the far view, keeps its lines and their glow", async () => {
    /* Every glowing piece of the whole chart picked has its picture made —
       a joint's bead among them, whose pair of ids is joined by a NUL. */
    const whole = await page.evaluate(async () => {
      document.body.classList.add('touch-input');
      setSelection([...nodes.keys()], [...nodes.keys()][0]);
      const pieces = glowPieces({members: [...nodes.keys()].map(id => ({g: document.querySelector(`#canvas .node[data-id="${CSS.escape(id)}"]`)})).filter(m => m.g)});
      const jobs = pieces.map(([e, f]) => glowPicJob(e, f, devicePixelRatio || 1)).filter(Boolean);
      glowTally = {pieces: jobs.length, ahead: 0, most: 0, lost: 0, bad: 0, fail: ''};
      const made = (await glowPicsMade(jobs)).filter(Boolean).length;
      return {pieces: pieces.length, jobs: jobs.length, made, paired: pieces.filter(([e]) => e.dataset.pair || e.querySelector('[data-pair]')).length,
        notes: pieces.filter(([e]) => e.closest('.edge-note')).length, along: pieces.filter(([e]) => e.querySelector('textPath')).length,
        unseen: pieces.filter(([e]) => getComputedStyle(e).display === 'none').length, fail: glowTally.fail, bad: glowTally.bad};
    });
    check('every glowing piece of the whole chart picked has its picture, a joint\'s bead too', whole.jobs > 0 && whole.paired > 0 && whole.made === whole.jobs && !whole.fail, JSON.stringify(whole));
    /* The owner's meter said 155 of 165 — five line notes,
       refused for their words, and five pieces the chart does not show. */
    check('…a line\'s note too, its words in the picture, and nothing the chart does not show is counted', whole.notes > 0 && whole.jobs === whole.pieces && whole.unseen === 0, JSON.stringify(whole));
    await page.evaluate(() => { deselect(); });
    const set = await page.evaluate(() => {
      document.body.classList.add('touch-input');
      window.dragIsFree = () => true;
      setAreaTool(true);
      selArea = {x: -1e5, y: -1e5, w: 2e5, h: 2e5, base: new Set(), mode: 'set'};
      areaSelect(); drawArea();
      fitToView(20); vs = vs / 4; applyTransform();
      // The frame lies over everything; the hand takes an entry under it.
      document.querySelectorAll('.sel-area, .sel-area *').forEach(e => { e.style.pointerEvents = 'none'; });
      const g = [...document.querySelectorAll('#canvas .node.lod-keep[data-id]')].find(g => g.getBoundingClientRect().width > 0);
      const r = g.getBoundingClientRect();
      return {lod: document.body.classList.contains('lod') && document.body.classList.contains('lod-keeping'),
        all: lodKept().size === nodes.size, x: r.left + r.width / 2, y: r.top + r.height / 2};
    });
    await page.waitForTimeout(1500);
    await page.mouse.move(set.x, set.y); await page.mouse.down();
    for(let i = 1; i <= 6; i++){ await page.mouse.move(set.x + i * 4, set.y + i * 3); await page.waitForTimeout(30); }
    await page.waitForTimeout(400);
    const during = await page.evaluate(() => {
      const shown = e => getComputedStyle(e).display !== 'none';
      const lines = qEdges('.edge.struct.lod-keep');
      const pics = [...document.querySelectorAll('#edgeLayer > .glow-pic')];
      return {plate: !!(nodeDragState && nodeDragState.plate), lines: lines.length, hidden: lines.filter(e => !shown(e)).length,
        pics: pics.length, picsHidden: pics.filter(e => !shown(e)).length};
    });
    await page.mouse.up(); await page.waitForTimeout(300);
    const after = await page.evaluate(() => qEdges('.edge.struct.lod-keep').filter(e => getComputedStyle(e).display === 'none').length);
    await page.evaluate(() => { selArea = null; setAreaTool(false); });
    check('the far view, with every entry in the selection frame', set.lod && set.all, JSON.stringify(set));
    check('…carries the drawing whole, as it does nearer', during.plate, JSON.stringify(during));
    check('…and every line it keeps is still drawn while the hand is down, and after', during.lines > 0 && during.hidden === 0 && after === 0, JSON.stringify([during, after]));
    check('…with the pictures of their glow shown beside them', during.pics > 0 && during.picsHidden === 0, JSON.stringify(during));
  });

  await scenario("a finger pulling the selection frame puts the glow out until it lets go", async () => {
    const at = await page.evaluate(() => {
      document.body.classList.add('touch-input');
      location.hash = 'fps';
      fitToView(20);
      setAreaTool(true);
      const r = document.getElementById('canvas').getBoundingClientRect(), f = svg.getBoundingClientRect();
      // From a corner outside the drawing but on the chart, past the far corner.
      const x = Math.max(f.left + 4, r.left - 10), y = Math.max(f.top + 4, r.top - 10);
      return {x, y, w: r.right + 10 - x, h: r.bottom + 10 - y};
    });
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    for(let i = 1; i <= 8; i++){ await page.mouse.move(at.x + i * at.w / 8, at.y + i * at.h / 8); await page.waitForTimeout(30); }
    const during = await page.evaluate(() => {
      return {moving: document.body.classList.contains('area-moving'), picked: multiSelection.size,
        glowing: [...document.querySelectorAll('#viewport *')].filter(e => /drop-shadow|sel-halo/.test(getComputedStyle(e).filter)).length, meter: (document.querySelector('.carry-meter') || {}).textContent || ''};
    });
    await page.mouse.up(); await page.waitForTimeout(200);
    const after = await page.evaluate(() => ({moving: document.body.classList.contains('area-moving'), picked: multiSelection.size,
      glowing: [...document.querySelectorAll('#viewport *')].filter(e => /drop-shadow|sel-halo/.test(getComputedStyle(e).filter)).length,
      meter: (document.querySelector('.carry-meter') || {}).textContent || ''}));
    await page.evaluate(() => { setAreaTool(false); deselect(); location.hash = ''; });
    check('while the frame is pulled the glow of what it picks is out, and the meter counts its frames', during.moving && during.picked > 1 && during.glowing === 0 && /^frame: \d+ fps/.test(during.meter), JSON.stringify(during));
    check('…and it is back once the hand lets go, on what the frame picked', !after.moving && after.picked === during.picked && after.glowing > 0 && /^frame: \d+ fps · longest frame/.test(after.meter), JSON.stringify(after));
  });

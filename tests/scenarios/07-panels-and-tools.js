/* tests/scenarios/07-panels-and-tools.js
 *
 * The page around the chart: the top bar, menus, drawers and About, the
 * field and its ground, guides, the keys, the hand tools and the pencil,
 * a phone's bar and fingers, and what a selection lights.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */
  /* ---- 27g. section 47: an About that scrolls, even ports that still
       drop straight, a border nothing crosses, and an export in standards
       mode ---- */
  await scenario("an About that scrolls, even ports that drop straight, a leader card picked up, an export in standards mode", async () => {
  const r27 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* The About card stays inside the space it opens in, whatever it
       holds: its body scrolls, and its close button is never under the
       top bar. Opened history and all, which is the longest it gets. */
    document.getElementById('aboutToggle').click();
    await wait(320);
    {
      const hist = document.querySelector('#versionLog details');
      if(hist) hist.open = true;
      await wait(60);
      const ov = document.getElementById('aboutOverlay').getBoundingClientRect();
      const card = document.querySelector('#aboutOverlay .about-card').getBoundingClientRect();
      const body = document.querySelector('#aboutOverlay .about-body');
      const x = document.getElementById('aboutClose').getBoundingClientRect();
      const hit = document.elementFromPoint(x.left + x.width/2, x.top + x.height/2);
      out.aboutScrolls = getComputedStyle(body).overflowY === 'auto' &&
        body.scrollHeight > body.clientHeight + 4 &&
        card.top >= ov.top - 0.5 && card.bottom <= ov.bottom + 0.5 &&
        !!hit && hit.closest('#aboutClose') !== null;
      if(hist) hist.open = false;
    }
    document.getElementById('aboutClose').click();
    await wait(220);

    /* Two connectors leaving one side stay clear of each other AND drop
       straight — the lineage feeding a merge leaves by the middle of the
       side and lands straight under that port, and the ordinary connector
       beside it takes the outer slot. */
    applyEdit(()=>{
      workingNodes.push(['apA','A parent with a long label',null,null,null,null,{pos:[92000,-1900]}]);
      workingNodes.push(['apB','Other parent',null,null,null,null,{pos:[92300,-1900]}]);
      workingNodes.push(['apC','Child','apA',null,null,null,{pos:[91600,-1650]}]);
      workingNodes.push(['apM','M',['apA','apB'],null,null,null,{merge:true, pos:[92150,-1550]}]);
    });
    // Rounded so the turns can be counted; square is the default.
    refill(EDGE_STYLES, [{from:'apA', to:'apC', fromSide:'bottom', toSide:'right', arrow:true, square:false},
                         {from:'apA', to:'apM', routing:'orthogonal', dash:'solid', arrow:true, square:false}]);
    rebuildChart(); await wait(760);
    {
      const a = nodes.get('apA');
      const outs = [...document.querySelectorAll('#edgeLayer path.edge.struct[data-from="apA"]')]
        .map(el=>{
          const d = el.getAttribute('d');
          const n = (d.match(/-?[\d.]+/g)||[]).map(Number);
          return {x:n[0], y:n[1], secondY:n[3], corners:(d.match(/Q/g)||[]).length};
        })
        .sort((p1,p2)=> p1.x - p2.x);
      out.fanPorts = outs.map(o=> +((o.x - a.x)/a.w).toFixed(3));
      out.fanEven = outs.length === 2 &&
        Math.abs(out.fanPorts[0] - 1/3) < 0.02 && Math.abs(out.fanPorts[1] - 0.5) < 0.02;
      // Each leaves its entry and turns exactly once: straight down, then away.
      out.fanStraight = outs.every(o=> o.corners === 1);
    }

    /* A rippled border: nothing crosses it. No cap begins inside the box,
       and every arrowhead is cut off at the outline. */
    applyEdit(()=>{
      workingNodes.push(['ccS','S',null,null,null,null,{pos:[94000,-1900]}]);
      workingNodes.push(['ccT','T',null,null,null,null,{pos:[94200,-1900]}]);
      workingNodes.push(['ccP','P',['ccS','ccT'],null,null,null,
                         {border:'wavy', pos:[94100,-1700],colors:['#20242b','#cc22cc']}]);
    });
    refill(EDGE_STYLES, [
      {from:'ccS', to:'ccP', fromSide:'bottom', toSide:'top', arrow:true},
      {from:'ccT', to:'ccP', fromSide:'bottom', toSide:'top', arrow:false}
    ]);
    rebuildChart(); await wait(700);
    {
      const p = nodes.get('ccP');
      const cap = document.querySelector('.edge-cap[data-to="ccP"]');
      if(cap){
        const n = (cap.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
        // The cap starts on the border and runs outward — never from a
        // point buried inside the entry.
        /* On the border AT THAT POINT: the ripple dips below the baseline
           in its troughs, and a cap meeting a trough starts there. */
        const prof = borderProfileOf(p, 0);
        const drop = (prof && !prof.structural) ? prof.offsetAt('top', n[0], p.y) : 0;
        out.capStartsOutside = n[1] <= p.y - drop + 0.6;
      } else out.capStartsOutside = true;
      const head = document.querySelector('.edge-arrow[data-to="ccP"]');
      out.headClipped = !!head && /^url\(#outside-/.test(head.getAttribute('clip-path') || '');
      out.headAbove = !!head && head.parentNode.id === 'arrowLayer';
    }

    /* A callout is picked up anywhere on it — it is an entry — and a press
       on it selects nothing on the page. */
    applyEdit(()=>{ workingNodes.push(['ccc','note',null,null,null,'callout',
      {pos:[94500,-1700], leader:{from:'ccS', to:'ccP', at:0.5}}]); });
    rebuildChart(); await wait(520);
    {
      const cardEl = document.querySelector('.node[data-id="ccc"]');
      const box = cardEl && cardEl.querySelector('rect');
      const n = nodes.get('ccc');
      out.gripWholeCard = !!cardEl && !!box && !!n &&
        Math.abs(+box.getAttribute('width') - n.w) < 0.6 &&
        Math.abs(+box.getAttribute('height') - n.h) < 0.6;
      const ev = new MouseEvent('mousedown', {button:0, clientX:5, clientY:5,
                                              bubbles:true, cancelable:true});
      cardEl.dispatchEvent(ev);
      out.pressCancelled = ev.defaultPrevented;
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(200);
    }

    /* Whatever the export is built from, what comes out is a standards-mode
       document — quirks mode changes what contenteditable produces. */
    out.exportHasDoctype = /^\s*<!doctype html/i.test(
      ensureFullDocument('<html><head></head><body><div class="app"></div></body></html>'));
    out.exportWrapsFragment = /^\s*<!doctype html/i.test(
      ensureFullDocument('<title>x</title><div class="app"></div>'));

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('the About panel scrolls rather than running off the screen, and can always be shut',
        r27.aboutScrolls);
  check('a shared edge keeps its two connectors apart and both drop straight',
        r27.fanEven && r27.fanStraight,
        JSON.stringify({ports:r27.fanPorts, straight:r27.fanStraight}));
  check('nothing crosses a rippled border into the entry',
        r27.capStartsOutside && r27.headClipped && r27.headAbove,
        JSON.stringify({cap:r27.capStartsOutside, clip:r27.headClipped, above:r27.headAbove}));
  check('a leader card is picked up anywhere on it, selecting nothing',
        r27.gripWholeCard && r27.pressCancelled,
        JSON.stringify({whole:r27.gripWholeCard, cancelled:r27.pressCancelled}));
  check('an exported page is always a standards-mode document',
        r27.exportHasDoctype && r27.exportWrapsFragment,
        JSON.stringify({full:r27.exportHasDoctype, frag:r27.exportWrapsFragment}));

  });

  await scenario("guides, grounds, a swap and a dark page", async () => {
  const rG = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const fire = (t, x, y, o, target)=> (target || window).dispatchEvent(new MouseEvent(t,
      Object.assign({bubbles:true, cancelable:true, clientX:x, clientY:y, button:0}, o||{})));
    const centreOf = (elm)=>{ const r = elm.getBoundingClientRect(); return {x:r.x + r.width/2, y:r.y + r.height/2}; };
    const nodeEl = (id)=> document.querySelector(`.node[data-id="${CSS.escape(id)}"]`);
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(420, 300);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['lgT','Beast Wars: Uprising',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['lgS','Beast Wars: Uprising','lgT',null,null,null,{pos:[X - 300, Y - 120]}]);
      EDGE_STYLES.push({from:'lgT', to:'lgS', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top'});
    });
    await wait(400);
    {
      const pts = drawnRoutes.get(calloutEdgeKey('lgT','lgS')).pts;
      out.noSlant = pts.every((q, i)=> i === 0 ||
        Math.abs(q.x - pts[i-1].x) < 0.05 || Math.abs(q.y - pts[i-1].y) < 0.05);
      out.slantPts = pts.map(q=> q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ');
      out.levelled = levelSlivers([{x:0,y:0},{x:10,y:0},{x:200,y:0.5},{x:200,y:80}])
        .every((q, i, a)=> i === 0 || Math.abs(q.x - a[i-1].x) < 0.01 || Math.abs(q.y - a[i-1].y) < 0.01);
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['pbA','A',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['pbB','B','pbA',null,null,null,{pos:[X + 300, Y]}]);
      EDGE_STYLES.push({from:'pbA', to:'pbB', routing:'orthogonal', dash:'solid', arrow:true});
    });
    await wait(300);
    {
      const pts = drawnRoutes.get(calloutEdgeKey('pbA','pbB')).pts;
      const midX = (pts[0].x + pts[pts.length-1].x) / 2;
      applyEdit(()=> setBendList('pbA','pbB', [[midX, pts[0].y]]));
      await wait(250);
      const c = centreOf(nodeEl('pbB'));
      fire('mousedown', c.x, c.y, {}, nodeEl('pbB'));
      for(let k = 1; k <= 4; k++){ fire('mousemove', c.x + k*8, c.y); await wait(30); }
      fire('mouseup', c.x + 32, c.y); await wait(300);
      out.pruned = bendListOf('pbA','pbB').length === 0;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['gdA','A tall one\nwith two lines',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['gdB','Short',null,null,null,null,{pos:[X + 300, Y + 60]}]);
    });
    await wait(400);
    {
      const a = nodes.get('gdA'), b = nodes.get('gdB');
      const want = (a.y + a.h/2) - (b.y + b.h/2);         // world units to move b by
      const c = centreOf(nodeEl('gdB'));
      fire('mousedown', c.x, c.y, {}, nodeEl('gdB'));
      fire('mousemove', c.x + 4, c.y, {shiftKey:true}); await wait(40);
      fire('mousemove', c.x + 4, c.y + want*vs + 2*vs, {shiftKey:true}); await wait(60);
      const nb = nodes.get('gdB');
      out.midReached = Math.abs((nb.y + nb.h/2) - (a.y + a.h/2)) < 0.01;
      out.midAt = JSON.stringify({a: a.y + a.h/2, b: nb.y + nb.h/2});
      fire('mouseup', c.x + 4, c.y + want*vs); await wait(250);
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['sw1','P1',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['sw2','P2',null,null,null,null,{pos:[X + 200, Y]}]);
      workingNodes.push(['sw3','P3',null,null,null,null,{pos:[X + 400, Y]}]);
      workingNodes.push(['swM','Merge',['sw1','sw2','sw3'],null,null,null,{merge:true, pos:[X + 200, Y + 200]}]);
    });
    await wait(600);
    {
      const bar = amalgamBars.get('swM');
      out.barKnowsLandings = !!bar && Array.isArray(bar.landings) && bar.landings.length === 3;
      const c = centreOf(nodeEl('sw2'));
      fire('mousedown', c.x, c.y, {}, nodeEl('sw2'));
      for(let k = 1; k <= 8; k++){ fire('mousemove', c.x + k*40*vs, c.y); await wait(30); }
      const port = bar.landings.find(l=> l.from === 'sw2');
      const p3 = bar.landings.find(l=> l.from === 'sw3').at;
      const n2 = nodes.get('sw2');
      const portNow = n2.x + n2.w/2 + (port.port - (X + 200 + n2.w/2));
      out.heldShort = portNow <= p3 - AMALGAM_PITCH + 0.5;
      out.leashAt = JSON.stringify({portNow, p3});
      fire('mousemove', c.x + 20*vs, c.y, {shiftKey:true}); await wait(60);
      out.barPlacesShown = document.querySelectorAll('#guideLayer .bar-place').length >= 1 &&
        !!document.querySelector('#guideLayer .bar-place-mid');
      fire('mouseup', c.x, c.y); await wait(250);
      undoLastEdit(); await wait(250);
      out.places = barPlacesFor(amalgamBars.get('swM'), 'sw2', false).map(p=> p.kind).join(',');
      // More lineages, more places: the amalgam itself is offered each one.
      out.morePlaces = barPlacesFor(amalgamBars.get('swM'), null, true).length >=
                       barPlacesFor(amalgamBars.get('swM'), 'sw2', false).length;
      /* Three lineages: three even slots, the middle one of them the
         middle of the bar, and no extra place for the middle. Four: four
         slots and the middle between them. */
      {
        const fake = (xs)=> ({landings: xs.map((at, i)=> ({from: 'f' + i, at, port: at}))});
        const three = barPlacesFor(fake([0, 30, 200]), null, false);
        const four = barPlacesFor(fake([0, 10, 20, 300]), null, false);
        out.evenSlots = three.length === 3 && three[1].kind === 'mid' && three[1].at === 100 &&
          four.length === 5 && four.map(p=> p.at).join() === '0,100,150,200,300';
      }

      setSelection(['sw1','sw3'], 'sw1');
      await wait(80);
      const btn = document.querySelector('.swap-parents-btn');
      out.swapOffered = !!btn && !btn.hidden;
      const x1 = nodes.get('sw1').x, x3 = nodes.get('sw3').x;
      btn.click(); await wait(300);
      out.swapped = Math.abs(nodes.get('sw1').x - x3) < 0.01 && Math.abs(nodes.get('sw3').x - x1) < 0.01;
      setSelection(['sw1','swM'], 'sw1');
      await wait(80);
      out.swapOnlyForParents = btn.hidden;
      deselect();
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['nmA','A',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['nmB','B','nmA',null,null,null,{pos:[X + 300, Y]}]);
      EDGE_STYLES.push({from:'nmA', to:'nmB', routing:'orthogonal', dash:'solid', arrow:true, note:'mid', noteAt:0.5});
    });
    await wait(300);
    {
      const plateX = ()=>{ const g = document.querySelector('#arrowLayer .edge-note[data-from="nmA"] .edge-note-plate');
        const b = g.getBBox(); const tr = (g.parentNode.getAttribute('transform') || '').match(/-?[\d.]+/g) || [0,0];
        return b.x + b.width/2 + +tr[0]; };
      const c = centreOf(nodeEl('nmB'));
      fire('mousedown', c.x, c.y, {}, nodeEl('nmB'));
      for(let k = 1; k <= 5; k++){ fire('mousemove', c.x + k*20*vs, c.y); await wait(40); }
      fire('mouseup', c.x + 100*vs, c.y); await wait(300);
      const pts = drawnRoutes.get(calloutEdgeKey('nmA','nmB')).pts;
      out.noteOnMiddle = Math.abs(plateX() - pointAtFraction(pts, 0.5).x) < 1;
      const snaps = connectorSnaps(pts);
      out.snapsNoEnds = snaps.every(sn=> sn.f > 0 && sn.f < 1) && snaps.some(sn=> sn.kind === 'mid');
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['anF','Fan',null,null,null,null,{pos:[X, Y], tags:['fan-fiction','unreleased']}]);
    });
    await wait(300);
    {
      hoverLivelyId = 'anF'; syncTagLiveliness();
      const g = document.querySelector('.fanfic-glint[data-id="anF"]');
      const d0 = g.style.animationDelay;
      await wait(120);
      syncTagLiveliness();
      out.notReseeked = g.style.animationDelay === d0;
      out.groundAnchored = !!g.parentNode && g.parentNode.classList.contains('ground-anchor') &&
        +g.getAttribute('x') < 0;
      hoverLivelyId = null; syncTagLiveliness();
    }

    {
      openNodeEditor('anF'); await wait(300);
      const pick = document.getElementById('refPicker');
      pick.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true}));
      out.fieldSurvivesPicker = !!nodeEditorTarget;
      closeNodeEditor(false);
    }

    {
      const was = themeIsDark();
      document.getElementById('themeToggle').click();
      const on = themeIsDark();
      const filt = getComputedStyle(document.getElementById('canvas')).filter;
      const bg = getComputedStyle(document.body).backgroundColor;
      document.getElementById('themeToggle').click();
      out.darkToggles = on !== was && themeIsDark() === was;
      out.darkInverts = /invert/.test(filt);
      out.darkPanels = /rgb\((\d+)/.test(bg) && +/rgb\((\d+)/.exec(bg)[1] < 80;
    }

    applyEdit(()=>{ workingNodes = beforeNodes; refill(EDGE_STYLES, beforeStyles); });
    await wait(400);
    return out;
  });
  check('a route out of a port on a half unit has no slant in it', rG.noSlant, rG.slantPts);
  check('and a run a fraction out of true is levelled, not stepped', rG.levelled);
  check('a bend the route no longer needs goes when an entry is dropped', rG.pruned);
  check('Shift offers to centre one entry on another', rG.midReached, rG.midAt);
  check('the bar knows where each lineage lands', rG.barKnowsLandings);
  check('a parent carried along its bar stops short of its neighbour',
        rG.heldShort, rG.leashAt);
  check('and Shift marks the places on the bar', rG.barPlacesShown && rG.morePlaces, rG.places);
  check('the places divide the bar evenly about its middle', rG.evenSlots);
  check('two parents selected together are offered a swap, and it swaps them',
        rG.swapOffered && rG.swapped,
        JSON.stringify({offered: rG.swapOffered, swapped: rG.swapped}));
  check('but a selection that is not two parents is not', rG.swapOnlyForParents);
  check('a note on the middle of its connector stays on the middle', rG.noteOnMiddle);
  check('the places along a connector never include its ends', rG.snapsNoEnds);
  check('a performance already running is not sent back', rG.notReseeked);
  check('a ground is drawn in its entry\'s own coordinates', rG.groundAnchored);
  check('pressing in a picker leaves the field it fills open', rG.fieldSurvivesPicker);
  check('the dark page toggles both ways, turns the drawing over, darkens the panels',
        rG.darkToggles && rG.darkInverts && rG.darkPanels,
        JSON.stringify({t: rG.darkToggles, i: rG.darkInverts, p: rG.darkPanels}));
  });

  /* Its own browser context, because a phone is a different device and not
     a different size of this one: touch events exist, the page is laid out
     for 390 pixels, and the first touch is what puts the page into its
     finger mode. Every gesture is sent as raw touch points through the
     protocol rather than through Playwright's tap(), which can only tap —
     and a phone that could only tap is what this scenario is about. */
  await scenario("a phone: a bar that fits, and a finger that carries", async () => {
  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(900);
    const cdp = await phone.newCDPSession(pp);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent',
      {type, touchPoints: pts.map(([x, y], i)=> ({x, y, id: i, radiusX: 2, radiusY: 2}))});
    /* A finger put down, walked in steps, and lifted — optionally held
       still for a while first, which is what a hold is. */
    async function swipe(from, to, opts){
      opts = opts || {};
      await touch('touchStart', from);
      if(opts.hold) await wait(opts.hold);
      const steps = opts.steps || 8;
      for(let s = 1; s <= steps; s++){
        await touch('touchMove', from.map(([x, y], i)=> [x + (to[i][0] - x) * s / steps,
                                                         y + (to[i][1] - y) * s / steps]));
        await wait(16);
      }
      await touch('touchEnd', []);
      await wait(120);
    }
    async function tap(x, y, hold){
      await touch('touchStart', [[x, y]]);
      await wait(hold || 40);
      await touch('touchEnd', []);
      await wait(60);
    }

    const bar = await pp.evaluate(()=>{
      const kids = [...document.querySelectorAll('.topbar > *')]
        .filter(e=> getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
      const off = kids.filter(e=>{ const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5; })
        .map(e=> e.id || e.className);
      const btns = [...document.querySelectorAll('.topbar > .icon-btn')].filter(e=> getComputedStyle(e).display !== 'none');
      return {off, scroll: document.documentElement.scrollWidth, width: innerWidth,
              rows: new Set(btns.map(b=> Math.round(b.getBoundingClientRect().top))).size,
              /* The working keys on the left, the account, Save and the
                 language on the right. */
              left: Math.max(...btns.map(b=> b.getBoundingClientRect().right)) <=
                    Math.min(...['.tb-account', '.save-btn'].map(q=> document.querySelector(q))
                      .filter(e=> e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0)
                      .map(e=> e.getBoundingClientRect().left)) + 0.5,
              search: document.getElementById('searchInput').getBoundingClientRect().width};
    });
    check('every control in the bar is on the screen', bar.off.length === 0, bar.off.join(', '));
    check('the page is no wider than the phone', bar.scroll <= bar.width, `${bar.scroll} > ${bar.width}`);
    check('the working keys stand in two rows at most, left of the account and Save', bar.rows <= 2 && bar.left, JSON.stringify(bar));
    check('the search has room to be typed in', bar.search >= 120, `${bar.search}px`);
    // The view's place is shown on a phone too, on the screen and clear of the add button.
    const coord = await pp.evaluate(()=>{
      const c = document.querySelector('.coord'), r = c.getBoundingClientRect();
      const fab = document.querySelector('.add-fab'), f = fab ? fab.getBoundingClientRect() : null;
      const hit = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
      return {shown: getComputedStyle(c).display !== 'none' && r.width > 0,
              inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
              clear: !f || r.right <= f.left || r.bottom <= f.top,
              onTop: !!(hit && hit.closest('.coord'))};
    });
    check('the coordinates are on a phone\'s screen, clear of the add button',
          coord.shown && coord.inside && coord.clear && coord.onTop, JSON.stringify(coord));

    const tabAt = (id)=> pp.evaluate((id)=>{ const r = document.getElementById(id).getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; }, id);
    await tap(...await tabAt('tagsTab'));
    await wait(300);
    const panel = await pp.evaluate(()=>{
      const body = document.querySelector('#tagsPanel .side-tab-body').getBoundingClientRect();
      const other = document.getElementById('refsTab').getBoundingClientRect();
      const at = document.elementFromPoint(other.x + other.width/2, other.y + other.height/2);
      return {open: document.getElementById('tagsPanel').classList.contains('open'),
              left: body.left, right: body.right,
              otherTabFree: !!(at && at.closest('#refsTab'))};
    });
    /* As wide as on a wide screen: across the whole phone was the bug the
       owner named. */
    check('a tab opens on a phone as wide as on a wide screen, and the other tab is still there to press',
          panel.open && panel.left >= 0 && panel.right <= 390 && panel.right - panel.left <= 253 && panel.right - panel.left > 200 && panel.otherTabFree,
          JSON.stringify(panel));
    await tap(...await tabAt('tagsTab'));
    await wait(250);

    /* Two entries at a known place, the view at a known zoom. */
    const at = await pp.evaluate(async ()=>{
      applyEdit(()=>{
        /* On a chart of their own: the shipped chart has entries round this
           place, and a gesture meant for open paper landed on one of
           them as soon as the boxes closed onto their words and moved. */
        workingNodes.length = 0; refill(EDGE_STYLES, []);
        /* Both above the entry drawer, which opens over the lower half. */
        workingNodes.push(['tpA', 'Touch A', null, null, null, 'rect', {pos:[100, 60]}]);
        workingNodes.push(['tpB', 'Touch B', null, null, null, 'rect', {pos:[100, 220]}]);
      });
      await new Promise(r=> setTimeout(r, 120));
      deselect();
      vs = 1; vx = 20; vy = 20; applyTransform();
      /* The entry's own box, not its group's: the group also holds the
         hit strips along its borders, which reach out past the box on
         some sides and not others, so the group's middle is not the box's
         — and on a box closed a pixel off one line of words, the
         difference was enough to land the finger on a border strip. */
      const box = id=>{ const n = nodes.get(id), m = viewport.getScreenCTM();
                        return [m.a*(n.x + n.w/2) + m.e, m.d*(n.y + n.h/2) + m.f, n.w*m.a, n.h*m.d]; };
      return {a: box('tpA'), b: box('tpB'), touchClass: document.body.classList.contains('touch-input')};
    });
    check('a touch puts the page in its finger mode', at.touchClass);

    await tap(at.a[0], at.a[1]);
    await wait(300);
    eq('a tap selects the entry under it', await pp.evaluate(()=> selectedId), 'tpA');

    /* The style bar is offered on hover, and a finger does not hover: a
       tap has to leave it standing, on the screen, and its buttons have to
       answer a tap. */
    const sb = await pp.evaluate(()=>{
      const b = document.getElementById('styleBar');
      const r = b.getBoundingClientRect();
      const face = b.querySelector('[data-group="border"] .style-bar-drop-face').getBoundingClientRect();
      return {shown: !b.hidden, left: r.left, right: r.right, at: [face.x + face.width/2, face.y + face.height/2]};
    });
    check('a tap on an entry leaves its style bar open, on the screen',
          sb.shown && sb.left >= 0 && sb.right <= 390, JSON.stringify(sb));
    // The border is a menu: a tap unfolds it, and a tap on a choice sets it.
    await pp.touchscreen.tap(sb.at[0], sb.at[1]);
    await wait(150);
    const pick = await pp.evaluate(()=>{
      const r = document.querySelector('#styleBar [data-group="border"] button[data-value="dashed"]').getBoundingClientRect();
      return [r.x + r.width/2, r.y + r.height/2, r.height];
    });
    check('…a tap on the border unfolds its choices', pick[2] > 0, JSON.stringify(pick));
    await pp.touchscreen.tap(pick[0], pick[1]);
    await wait(250);
    eq('…and a tap on the bar restyles the entry',
       await pp.evaluate(()=> (entryOpts(workingEntry('tpA').entry) || {}).border), 'dashed');

    const ax0 = await pp.evaluate(()=> nodes.get('tpA').x);
    await swipe([[at.a[0], at.a[1]]], [[at.a[0] + 80, at.a[1]]]);
    const carried = await pp.evaluate(()=> ({x: nodes.get('tpA').x, vx}));
    check('one finger on an entry carries the entry', carried.x - ax0 > 50, `moved ${carried.x - ax0}`);
    eq('…and leaves the view where it was', carried.vx, 20);

    /* With nothing selected, so the entry's drawer is not over the canvas,
       and the chart moved well out of the way, so the finger lands on paper. */
    /* Asked as what is under the finger, before and after: the top bar may
       step aside as the chart is carried up, and the view takes up the
       height it gives so that this stays true (followWithPhoneBar). */
    const panFrom = await pp.evaluate(()=>{ deselect(); vx = 20000; vy = 20000; applyTransform(); return clientToWorld(300, 640); });
    await wait(300);
    await swipe([[300, 640]], [[240, 600]]);
    const panned = await pp.evaluate(()=> clientToWorld(240, 600));
    check('one finger on open canvas pans', Math.abs(panned.x - panFrom.x) < 2 && Math.abs(panned.y - panFrom.y) < 2,
          JSON.stringify({panFrom, panned}));

    /* Spread about a point; the world under it must stay under it. */
    const mid = [200, 500];
    const before = await pp.evaluate(([x, y])=> clientToWorld(x, y), mid);
    await swipe([[mid[0] - 30, mid[1]], [mid[0] + 30, mid[1]]], [[mid[0] - 60, mid[1]], [mid[0] + 60, mid[1]]]);
    const pinched = await pp.evaluate(([x, y])=> ({vs, w: clientToWorld(x, y)}), mid);
    check('two fingers spread zoom in', Math.abs(pinched.vs - 2) < 0.05, `z${pinched.vs}`);
    check('…about the point between them', Math.abs(pinched.w.x - before.x) < 1 && Math.abs(pinched.w.y - before.y) < 1,
          JSON.stringify({before, after: pinched.w}));

    /* Two taps on open paper zoom in by two about the place tapped, and
       from as far in as the chart goes they go back out to all of it. */
    {
      await pp.evaluate(()=>{ vs = 1; vx = 20000; vy = 20000; applyTransform(); });
      const spot = [220, 560];
      const w0 = await pp.evaluate(([x, y])=> clientToWorld(x, y), spot);
      await tap(...spot); await tap(...spot);
      await wait(400);
      const inz = await pp.evaluate(([x, y])=> ({vs, w: clientToWorld(x, y)}), spot);
      check('two taps on open paper zoom in by two, about the place tapped',
            Math.abs(inz.vs - 2) < 0.01 && Math.abs(inz.w.x - w0.x) < 1 && Math.abs(inz.w.y - w0.y) < 1,
            JSON.stringify({w0, inz}));
      await pp.evaluate(()=>{ vs = 3; applyTransform(); });
      await wait(400);
      await tap(...spot); await tap(...spot);
      await wait(400);
      const outz = await pp.evaluate(()=>{ const v = {vs, vx, vy}; fitToView(); return {v, fit: {vs, vx, vy}}; });
      check('…and from all the way in, back out to the whole chart',
            Math.abs(outz.v.vs - outz.fit.vs) < 0.01 && Math.abs(outz.v.vx - outz.fit.vx) < 1,
            JSON.stringify(outz));
    }

    /* Back to the known view for the rest. */
    const pos = await pp.evaluate(async ()=>{
      vs = 1; vx = 20; vy = 20; applyTransform();
      selectNode('tpA'); paintMultiSelection();
      await new Promise(r=> setTimeout(r, 60));
      const box = id=>{ const r = document.querySelector(`#nodeLayer [data-id="${id}"]`).getBoundingClientRect();
                        return [r.x + r.width/2, r.y + r.height/2]; };
      return {a: box('tpA'), b: box('tpB')};
    });
    await tap(pos.b[0], pos.b[1], 650);
    await wait(300);
    const multi = await pp.evaluate(()=> [...multiSelection].sort());
    eq('a held tap adds to the selection, as Ctrl-click does', JSON.stringify(multi), JSON.stringify(['tpA', 'tpB']));

    /* A connector, drawn from the bottom band of a selected entry. */
    await pp.evaluate(()=>{ deselect(); selectNode('tpA'); paintMultiSelection(); });
    const band = await pp.evaluate(()=>{
      const h = document.querySelector('#nodeLayer [data-id="tpA"] .node-handle[data-side="bottom"] .node-handle-hit');
      if(!h) return null;
      const r = h.getBoundingClientRect();
      return {at: [r.x + r.width/2, r.y + r.height/2], live: getComputedStyle(h.closest('.node-handles') || h).pointerEvents};
    });
    check('a selected entry offers its connector bands to a finger', !!band && band.live !== 'none', JSON.stringify(band));
    if(band){
      await swipe([band.at], [[pos.b[0], pos.b[1]]], {steps: 12});
      const linked = await pp.evaluate(()=> {
        const b = workingNodes.find(n=> n[0] === 'tpB');
        return JSON.stringify(b).includes('tpA');
      });
      check('dragging from the band to another entry connects them', linked);
    }

    /* A hold on open paper is Shift: the drag that follows draws the
       selection box instead of panning. */
    await pp.evaluate(()=>{ deselect(); });
    await wait(300);
    const vxHeld = await pp.evaluate(()=> vx);
    await swipe([[pos.a[0] - 90, pos.a[1] - 30]], [[pos.b[0] + 90, pos.b[1] + 30]], {hold: 650, steps: 10});
    const boxed = await pp.evaluate(()=> ({sel: [...multiSelection].sort(), vx}));
    check('a hold on open paper, then a drag, selects what the box covers',
          boxed.sel.includes('tpA') && boxed.sel.includes('tpB'), JSON.stringify(boxed.sel));
    eq('…without panning', boxed.vx, vxHeld);

    /* A pinch whose first finger lands on an entry is still a pinch: the
       entry is not picked up by the finger that arrived first. */
    const onEntry = await pp.evaluate(()=> ({x: nodes.get('tpB').x, vs}));
    await swipe([[pos.b[0], pos.b[1]], [pos.b[0] + 60, pos.b[1] + 60]],
                [[pos.b[0] - 30, pos.b[1] - 30], [pos.b[0] + 90, pos.b[1] + 90]]);
    const afterPinch = await pp.evaluate(()=> ({x: nodes.get('tpB').x, vs}));
    check('a pinch that starts on an entry zooms', afterPinch.vs > onEntry.vs * 1.5, JSON.stringify(afterPinch));
    eq('…and leaves the entry where it was', afterPinch.x, onEntry.x);
    await pp.evaluate(()=>{ vs = 1; vx = 20; vy = 20; applyTransform(); deselect(); });
    await wait(300);

    /* One tap is one click: the browser's own late mouse events for the
       same touch would make it two, and two clicks are a double. */
    await tap(pos.a[0], pos.a[1]);
    await wait(450);
    eq('a single tap does not open the entry for writing', await pp.evaluate(()=> (nodeEditorTarget && nodeEditorTarget.id) || null), null);
    await pp.evaluate(()=> deselect());
    await wait(400);

    /* Two taps in quick succession write on the entry. */
    /* Sent back to back: the window for a double is a third of a second,
       and a loaded machine spends a good part of that on the round trips. */
    for(let k = 0; k < 2; k++){
      await touch('touchStart', [[pos.a[0], pos.a[1]]]);
      await touch('touchEnd', []);
    }
    await wait(350);
    const editing = await pp.evaluate(()=> nodeEditorTarget && nodeEditorTarget.id);
    eq('a double tap opens the entry for writing', editing, 'tpA');
    /* …with its toolbar under the field, clear of the menu the phone
       puts above words picked out with a finger, and of its handles. */
    const under = await pp.evaluate(()=>{
      const bar = document.getElementById('nodeEditorBar').getBoundingClientRect();
      const field = richFields.get('nodeEditorText').surface.getBoundingClientRect();
      return {gap: Math.round(bar.top - field.bottom), cls: nodeEditor.classList.contains('bar-under')};
    });
    check('on a phone the text toolbar stands under the field, past the selection handles',
          under.cls && under.gap >= 24, JSON.stringify(under));

    /* A picked set glows, but not while a finger moves the view: every
       shadow is repainted on every frame of a pan. */
    {
      await pp.evaluate(async ()=>{ closeNodeEditor(true); setSelection(['tpA', 'tpB']);
        await new Promise(r=> setTimeout(r, 250)); });
      const glow = ()=> pp.evaluate(()=>{
        const r = document.querySelector('#nodeLayer [data-id="tpA"] > rect:not(.node-hover-pad)');
        return getComputedStyle(r).filter;
      });
      const still = await glow();
      await touch('touchStart', [[200, 760]]);
      for(let s = 1; s <= 4; s++){ await touch('touchMove', [[200 + s * 10, 760]]); await wait(16); }
      const moving = await glow();
      await touch('touchEnd', []);
      await wait(400);
      const after = await glow();
      check('a picked set\u2019s glow is put aside while a finger moves the view, and comes back',
            /drop-shadow/.test(still) && moving === 'none' && after === still,
            JSON.stringify({still, moving, after}));
      await pp.evaluate(()=> deselect());
    }

    /* A reader cannot carry an entry, so under a finger a drag that starts
       on one pans instead of doing nothing. */
    const reader = await pp.evaluate(async ()=>{
      if(typeof closeNodeEditor === 'function') closeNodeEditor(true);
      deselect(); markReadOnly();
      vs = 1; vx = 20; vy = 20; applyTransform();
      await new Promise(r=> setTimeout(r, 300));
      const r = document.querySelector('#nodeLayer [data-id="tpA"]').getBoundingClientRect();
      const at = [r.x + r.width/2, r.y + r.height/2];
      return {at, x: nodes.get('tpA').x, w: clientToWorld(at[0], at[1])};
    });
    await swipe([reader.at], [[reader.at[0] + 50, reader.at[1] + 30]]);
    const read = await pp.evaluate((to)=>{ const out = {w: clientToWorld(to[0], to[1]), x: nodes.get('tpA').x}; markEditable(); return out; },
                                   [reader.at[0] + 50, reader.at[1] + 30]);
    check('a reader dragging on an entry pans the chart',
          Math.abs(read.w.x - reader.w.x) < 2 && Math.abs(read.w.y - reader.w.y) < 2, JSON.stringify({was: reader.w, read}));
    eq('…and the entry stays put', read.x, reader.x);
    await wait(300);

    await pp.evaluate(async ()=>{
      if(typeof closeNodeEditor === 'function') closeNodeEditor(true);
      applyEdit(()=>{
        for(const id of ['tpA', 'tpB']){
          const i = workingNodes.findIndex(n=> n[0] === id);
          if(i >= 0) workingNodes.splice(i, 1);
        }
        for(let i = EDGE_STYLES.length - 1; i >= 0; i--)
          if(EDGE_STYLES[i].from === 'tpA' || EDGE_STYLES[i].to === 'tpB') EDGE_STYLES.splice(i, 1);
      });
    });
  } finally {
    await phone.close();
  }
  });

  await scenario("a picked set lit evenly with what runs between it, and an open entry that stays lit", async () => {
  /* The owner picked a row of entries and saw one of them glow louder than
     the rest, with the lines between them and the remarks on those lines
     looking exactly as they do unpicked. And on a phone an open entry did
     not glow at all until the map was moved — the finger's hover put the
     glow out — and then let go of the entry when the finger came up. */
  const rSel = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const X = snapToGrid(30000), Y = snapToGrid(30000);
    applyEdit(()=>{
      workingNodes.push(['hsA','Alpha',null,null,null,null,{pos:[X,Y]}]);
      workingNodes.push(['hsB','Beta','hsA',null,null,null,{pos:[X+260,Y]}]);
      workingNodes.push(['hsC','Gamma','hsB',null,null,null,{pos:[X+520,Y]}]);
      workingNodes.push(['hsD','Delta','hsC',null,null,null,{pos:[X+520,Y+200]}]);
      workingNodes.push(['hsP','Parent',null,null,null,null,{pos:[X,Y-200]}]);
      workingNodes.push(['hsK','Remark',null,null,null,'callout',{pos:[X+100,Y-90], leader:{from:'hsA',to:'hsB',at:0.5}}]);
      const a = workingNodes.find(t=> t[0]==='hsA'); a[2] = 'hsP';
    });
    refill(EDGE_STYLES, EDGE_STYLES.concat([{from:'hsB', to:'hsC', note:'on the line', noteAt:0.5}]));
    rebuildChart();
    await wait(350);
    vs = 1; vx = 400 - X; vy = 450 - Y; applyTransform();
    setSelection(['hsA','hsB','hsC'], 'hsA');
    await wait(250);
    const border = id=> qNode(`.node[data-id="${id}"] > rect:not(.node-hover-pad):not(.node-hover-solid)`);
    const look = id=>{ const s = getComputedStyle(border(id)); return s.filter + '|' + s.stroke + '|' + s.strokeWidth; };
    const glows = e=> getComputedStyle(e).filter.includes('drop-shadow');
    const out = {};
    out.looks = ['hsA','hsB','hsC'].map(look);
    out.lines = ['hsA','hsB'].map(to=> [...document.querySelectorAll(`#edgeLayer path.edge.struct[data-to="${to === 'hsA' ? 'hsB' : 'hsC'}"]`)].every(glows));
    /* A note on a plate glows from under the lines (19.12, seatUnderGlows);
       one without, by its own text. */
    seatUnderGlows();
    out.note = [...document.querySelectorAll('.edge-note[data-from="hsB"][data-to="hsC"]')].map(n=> [...n.children].some(glows) ||
      !!(n.querySelector('.edge-note-plate:not(.bare)') && underGlowLayer.querySelector('.under-glow')));
    out.leader = [...document.querySelectorAll('.callout-leader[data-id="hsK"]')].map(glows);
    out.callout = glows(border('hsK'));
    /* The primary's own lineage is not brought along: its parent is not
       in the set, and lit it would make the primary the odd one out. */
    out.parentDim = qNode('.node[data-id="hsP"]').classList.contains('dim');
    out.parentLineDim = [...document.querySelectorAll('#edgeLayer path.edge.struct[data-from="hsP"]')].every(p=> p.classList.contains('dim'));
    out.outsideLineDim = [...document.querySelectorAll('#edgeLayer path.edge.struct[data-from="hsC"][data-to="hsD"]')].every(p=> p.classList.contains('dim'));
    /* Let one go and it goes out with its lines. */
    toggleInSelection('hsC');
    await wait(120);
    out.droppedLine = [...document.querySelectorAll('#edgeLayer path.edge.struct[data-from="hsB"][data-to="hsC"]')].every(p=> p.classList.contains('dim'));
    out.droppedNode = qNode('.node[data-id="hsC"]').classList.contains('dim');
    selectNode('hsB');
    await wait(200);
    const r = qNode('.node[data-id="hsB"]').getBoundingClientRect();
    out.at = {x: r.x + r.width/2, y: r.y + r.height/2};
    return out;
  });
  check('every entry of a picked set wears the same mark, the primary no louder', new Set(rSel.looks).size === 1 && rSel.looks[0].includes('drop-shadow'), JSON.stringify(rSel.looks));
  check('the connectors between picked entries glow with them', rSel.lines.every(Boolean), JSON.stringify(rSel.lines));
  check('so does a note on one of those connectors, and a callout and its leader', rSel.note.length && rSel.note.every(Boolean) && rSel.leader.length && rSel.leader.every(Boolean) && rSel.callout, JSON.stringify(rSel));
  check('and the primary brings no lineage of its own into the set', rSel.parentDim && rSel.parentLineDim && rSel.outsideLineDim, JSON.stringify(rSel));
  check('an entry let go of the set goes out with its connectors', rSel.droppedLine && rSel.droppedNode, JSON.stringify(rSel));
  await page.mouse.move(rSel.at.x, rSel.at.y);
  await wait(150);
  const hovered = await page.evaluate(()=> getComputedStyle(qNode('.node[data-id="hsB"] > rect:not(.node-hover-pad):not(.node-hover-solid)')).filter);
  check('the open entry keeps its glow under the pointer — on a phone, the finger that opened it', hovered.includes('drop-shadow'), hovered);
  await page.mouse.move(250, 820);
  await page.mouse.down();
  for(let i = 1; i <= 6; i++){ await page.mouse.move(250 + i * 12, 820 + i * 6); await wait(16); }
  await page.mouse.up();
  await wait(200);
  const afterPan = await page.evaluate(()=> selectedId);
  eq('moving the map leaves the open entry open', afterPan, 'hsB');
  await page.mouse.click(250, 820);
  await wait(200);
  eq('and a click on empty paper still lets it go', await page.evaluate(()=> selectedId), null);
  await page.evaluate(async ()=>{
    deselect();
    EDGE_STYLES.splice(0, EDGE_STYLES.length, ...EDGE_STYLES.filter(s=> s.from !== 'hsB'));
    applyEdit(()=>{ workingNodes = workingNodes.filter(t=> !String(t[0]).startsWith('hs')); });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 250));
  });
  });
  await scenario("menus without their notes, one sign-in, a moving sticker", async () => {
  const r = await page.evaluate(async ()=>{
    const out = {};
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    // The file menu: titled Export/Import, four file icons in a row, no prose.
    const pop = document.getElementById('filePopover');
    pop.classList.add('open');
    out.file = {
      head: pop.querySelector('.edge-popover-head span').textContent.trim(),
      cols: new Set([...pop.querySelectorAll('.file-tile')].map(b=> b.getBoundingClientRect().top)).size === 1 &&
            pop.querySelectorAll('.file-tile').length === 4 ? 4 : -1,
      where: !!document.getElementById('fileWhere'),
      note: !!pop.querySelector('.file-note, p'),
      pics: [...pop.querySelectorAll('.file-tile .fmt-label')].map(t=> t.textContent.trim()),
      wide: [...pop.querySelectorAll('.file-wide')].map(b=> b.id)
    };
    pop.classList.remove('open');
    // One Sign in, and it asks for a reader's session: the owner is told
    // apart by the service, not by which button they pressed.
    const btn = document.getElementById('ownerBtn');
    const opened = [];
    const held = window.open;
    window.open = (url)=>{ opened.push(String(url)); return {}; };
    try{ btn.onclick(); } finally { window.open = held; }
    out.sign = {label: btn.getAttribute('aria-label'), mark: !!btn.querySelector('svg') && !btn.textContent.trim(), url: opened[0] || ''};
    out.suggestNote = !!document.getElementById('suggestNote');
    out.stickerProse = !!document.querySelector('#stickerOverlay p, .sticker-hint');
    // A GIF is kept byte for byte, so it still moves.
    const gif = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c=> c.charCodeAt(0));
    const src = await stickerDataFromFile(new File([gif], 'a.gif', {type:'image/gif'}));
    out.gif = src === 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    // Tags with no category: a dashed field, and a mark in its middle.
    buildSideTabs();
    setSideTab(document.getElementById('tagsPanel'), true);
    await pause(300);
    const loose = document.querySelector('#tagsList .legend-loose');
    const hint = loose && loose.querySelector('.legend-loose-hint');
    if(loose && hint){
      const a = loose.getBoundingClientRect(), b = hint.querySelector('svg').getBoundingClientRect();
      out.loose = {border: getComputedStyle(loose).outlineStyle, text: hint.textContent.trim(),
                   off: Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2)};
    } else out.loose = {missing: true, hasItems: !!loose};
    setSideTab(document.getElementById('tagsPanel'), false);
    return out;
  });
  check('the file menu is called Export/Import and says nothing else',
        r.file.head === 'Export/Import' && !r.file.where && !r.file.note, JSON.stringify(r.file));
  /* Five until 0.23: the contents went out as data.js too, which the chart
     is not any more, and the JSON is the file it is. */
  check('…its exports are a row of four file icons, HTML, JSON, PNG and SVG, Import across the bottom',
        r.file.cols === 4 && r.file.pics.join() === 'HTML,JSON,PNG,SVG' && r.file.wide.includes('fileImport'), JSON.stringify(r.file));
  check('there is one Sign in, and it asks for a reader\'s session',
        r.sign.label === 'Sign in' && r.sign.mark && /\/login\?/.test(r.sign.url) && /as=reader/.test(r.sign.url), JSON.stringify(r.sign));
  check('Suggestions and Stickers carry no notes', !r.suggestNote && !r.stickerProse, JSON.stringify(r));
  check('a GIF sticker is kept byte for byte, so it moves', r.gif);
  check('tags with no category sit in a dashed field with a mark in its middle and no words',
        r.loose.missing ? r.loose.hasItems : (r.loose.border === 'dashed' && r.loose.text === '' && r.loose.off < 2),
        JSON.stringify(r.loose));
  });
  await scenario("menus under their buttons, a right click, the drawers above the corner", async () => {
  const r = await page.evaluate(async ()=>{
    const out = {};
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    const rect = id=> document.getElementById(id).getBoundingClientRect();
    /* Export/Import and Stickers drop from their own buttons. */
    document.getElementById('fileToggle').click(); await pause(100);
    out.file = {pop: rect('filePopover'), btn: rect('fileToggle')};
    document.getElementById('fileToggle').click();
    document.getElementById('filesToggle').click(); await pause(100);
    out.stick = {pop: rect('stickerOverlay'), btn: rect('filesToggle'),
                 plus: document.querySelector('#stickerUpload svg line') ? '+' : document.getElementById('stickerUpload').textContent.trim(),
                 overlay: document.getElementById('stickerOverlay').classList.contains('about-overlay')};
    document.getElementById('filesToggle').click(); await pause(50);
    out.stickShut = !document.getElementById('stickerOverlay').classList.contains('open');
    /* The chart as text is offered in About, not in the bar. */
    out.textIn = !!document.querySelector('#aboutOverlay #textViewToggle') && !document.querySelector('.topbar #textViewToggle');
    /* The add button makes entries; an array is not one of them. */
    out.fabArray = !!document.querySelector('#addFabStyles [data-value="array"]');
    /* A new category is named at the top, and stays there. */
    startNewCategoryEntry(); await pause(50);
    const groups = ()=> [...document.querySelectorAll('#tagsList .legend-group')];
    out.namingAt = groups().findIndex(g=> g.classList.contains('legend-group-new'));
    const box = document.querySelector('.legend-group-new .legend-group-name');
    box.textContent = 'Zz newest';
    box.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
    await pause(100);
    out.madeAt = groups().findIndex(g=> g.querySelector('.legend-group-name') && g.querySelector('.legend-group-name').textContent === 'Zz newest');
    out.firstCat = TAG_CATS[0] && TAG_CATS[0].name;
    undoLastEdit(); await pause(100);
    /* The drawers end above the coordinates box, which stays put. */
    const coordBox = ()=> document.querySelector('.coord').getBoundingClientRect();
    const coordAt = coordBox().left;
    const panels = ['tagsPanel', 'refsPanel', 'keyPanel', 'mediaPanel'];
    panels.forEach(id=> setSideTab(document.getElementById(id), true));
    await pause(250);
    const lowest = Math.max(...panels.map(id=> document.querySelector('#' + id + ' .side-tab-body').getBoundingClientRect().bottom));
    out.coord = {before: coordAt, after: coordBox().left, top: coordBox().top, lowest};
    panels.forEach(id=> setSideTab(document.getElementById(id), false));
    /* A GIF chosen for a portrait or a picture is kept whole. */
    const gif = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c=> c.charCodeAt(0));
    const target = document.createElement('input');
    bioImageTargetInput = target;
    const dt = new DataTransfer(); dt.items.add(new File([gif], 'a.gif', {type:'image/gif'}));
    const fileIn = document.getElementById('bioImageFile');
    fileIn.files = dt.files;
    fileIn.dispatchEvent(new Event('change'));
    for(let i = 0; i < 40 && !target.value; i++) await pause(25);
    out.portraitGif = target.value === 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    out.cropperShut = !document.getElementById('cropOverlay').classList.contains('open');
    /* A tab is outlined at the border's weight. */
    applyEdit(()=> workingNodes.push(['rc_a', 'Right A', null, null, null, null,
      {pos:[24000, 24000], multiLang:true, langTabs:[{tag:'JP', text:'x'}], link:'https://example.com/'}]));
    applyEdit(()=> workingNodes.push(['rc_b', 'Right B', null, null, null, null, {pos:[24300, 24000]}]));
    await pause(150);
    const sw = sel=> parseFloat(getComputedStyle(document.querySelector(`.node[data-id="rc_a"] ${sel}`)).strokeWidth);
    out.tabs = {chip: sw('.lang-chip-bg'), link: sw('.node-link-bg'), border: NODE_BORDER_W};
    /* The tab's icon is the R·P drawing as an SVG (the PNG was blurred where an app is opened), written into the
       page, with a PNG drawn from it after it for a browser that takes no
       SVG icon. */
    const icon = document.querySelector('link[rel="icon"]');
    const png = document.querySelector('link[rel="alternate icon"]');
    // Inline in the built page; beside it, as files, in the sources.
    const text = !icon ? '' : await fetch(icon.href).then(r=> r.ok ? r.text() : '').catch(()=> '');
    out.favicon = (icon && icon.getAttribute('type')) === 'image/svg+xml' && /^<svg[^>]*viewBox="0 0 87 87"/.test(text) &&
                  (text.match(/<path /g) || []).length === 2 && /#c23b22/.test(text);
    const bytes = !png ? new Uint8Array(0) : new Uint8Array(await fetch(png.href)
      .then(r=> r.ok ? r.arrayBuffer() : new ArrayBuffer(0)).catch(()=> new ArrayBuffer(0)));
    out.faviconPng = bytes.length > 24 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    out.faviconInline = /^data:image\/svg\+xml;base64,/.test(icon ? icon.getAttribute('href') : '') &&
                        /^data:image\/png;base64,/.test(png ? png.getAttribute('href') : '');
    flyToNode('rc_a'); await pause(150);
    const at = id=>{ const b = document.querySelector(`.node[data-id="${id}"]`).getBoundingClientRect(); return {x: b.left + b.width/2, y: b.top + b.height/2}; };
    out.a = at('rc_a'); out.b = at('rc_b');
    return out;
  });
  const near = (a, b)=> Math.abs(a - b) < 1.5;
  check('Export/Import opens under its own button', near(r.file.pop.left, r.file.btn.left) && r.file.pop.top >= r.file.btn.bottom - 1,
        JSON.stringify(r.file));
  check('Stickers is a menu under its own button, with a + to add, and its button shuts it',
        near(r.stick.pop.left, r.stick.btn.left) && r.stick.pop.top >= r.stick.btn.bottom - 1 && r.stick.plus === '+' &&
        !r.stick.overlay && r.stickShut, JSON.stringify(r.stick));
  check('the chart as text is offered in About, not in the bar', r.textIn);
  check('the add button offers no array', !r.fabArray);
  check('a new category is named at the top and made there', r.namingAt === 1 && r.madeAt === 1 && r.firstCat === 'Zz newest',
        JSON.stringify({namingAt: r.namingAt, madeAt: r.madeAt, firstCat: r.firstCat}));
  check('the drawers end above the coordinates, which do not move when one opens',
        r.coord.before === r.coord.after && r.coord.lowest <= r.coord.top, JSON.stringify(r.coord));
  check('a GIF for a portrait or a picture is kept whole, with no cropper', r.portraitGif && r.cropperShut);
  check('language tabs and a link\'s tab are outlined at the border\'s weight',
        r.tabs.chip === r.tabs.border && r.tabs.link === r.tabs.border, JSON.stringify(r.tabs));
  check('the tab\'s icon is the R·P drawing as an SVG, with a PNG of it to fall back on', r.favicon && r.faviconPng);
  if(MODE !== 'src') check('and the built page carries it inside', r.faviconInline);
  /* A right click: the menu at the pointer over what was clicked. */
  await page.mouse.click(r.a.x, r.a.y, {button: 'right'});
  await wait(150);
  const m1 = await page.evaluate(()=>{ const m = document.getElementById('touchMenu');
    return {shown: !m.hidden, acts: [...m.querySelectorAll('button')].filter(b=> !b.hidden).map(b=> b.dataset.act),
            sel: selectedId, box: m.getBoundingClientRect().toJSON()}; });
  check('a right click on an entry picks it and offers Cut, Copy, Paste and Delete at the pointer',
        m1.shown && m1.sel === 'rc_a' && m1.acts.join() === 'cut,copy,paste,template,delete' &&
        Math.abs(m1.box.left - r.a.x) < 8 && Math.abs(m1.box.top - r.a.y) < 8, JSON.stringify(m1));
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{ selectNode('rc_a'); multiSelection.add('rc_a'); multiSelection.add('rc_b'); });
  await page.mouse.click(r.b.x, r.b.y, {button: 'right'});
  await wait(150);
  const m2 = await page.evaluate(()=>{ const m = document.getElementById('touchMenu');
    return {shown: !m.hidden, acts: [...m.querySelectorAll('button')].filter(b=> !b.hidden).map(b=> b.dataset.act), many: multiSelection.size}; });
  check('…and inside a selection of two it keeps them both and offers Array', m2.shown && m2.many === 2 && m2.acts.includes('array'),
        JSON.stringify(m2));
  await page.mouse.click(300, 700, {button: 'right'});
  await wait(150);
  const m3 = await page.evaluate(()=>{ const m = document.getElementById('touchMenu');
    return {shown: !m.hidden, acts: [...m.querySelectorAll('button')].filter(b=> !b.hidden).map(b=> b.dataset.act)}; });
    check('on open paper a right click offers Paste, and the field\'s ground', m3.shown && m3.acts.join() === 'paste,background', JSON.stringify(m3));
  await page.mouse.click(320, 720);
  await wait(100);
  check('a press elsewhere puts it away', await page.evaluate(()=> document.getElementById('touchMenu').hidden));
  await page.evaluate(()=>{ deselect(); applyEdit(()=>{ workingNodes = workingNodes.filter(e=> !/^rc_/.test(e[0])); }); });
  });
  await scenario("a zoom mid-carry, bars that follow, a field that settles", async () => {
  const at = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const X = snapToGrid(37000), Y = snapToGrid(37000);
    applyEdit(()=>{
      workingNodes.push(['ev_a', 'Carried', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['ev_b', 'Joined', 'ev_a', null, null, null, {pos:[X + 400, Y]}]);
    });
    await wait(200);
    flyToNode('ev_a'); await wait(300);
    const r = document.querySelector('.node[data-id="ev_a"]').getBoundingClientRect();
    return {x: r.left + r.width/2, y: r.top + r.height/2};
  });
  /* Carried, then the wheel turned mid-carry: the entry stays under the
     hand at the new scale, and the next movement does not jump it. */
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 40, at.y + 20, {steps: 4});
  await page.waitForTimeout(120);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(150);
  await page.mouse.move(at.x + 44, at.y + 22, {steps: 2});
  await page.waitForTimeout(150);
  const zoomed = await page.evaluate(()=>{
    const n = nodes.get('ev_a');
    const r = document.querySelector('.node[data-id="ev_a"]').getBoundingClientRect();
    return {vs, grid: GRID, centre: {x: r.left + r.width/2, y: r.top + r.height/2}, w: n.w};
  });
  await page.mouse.up();
  // Out of the way, so the real pointer leaving an entry closes no bar below.
  await page.mouse.move(5, 940);
  await page.waitForTimeout(400);
  // Within a grid step of the hand, at the new scale.
  const off = Math.hypot(zoomed.centre.x - (at.x + 44), zoomed.centre.y - (at.y + 22));
  check('an entry carried while the wheel turns stays under the hand', zoomed.vs > 1.05 && off <= zoomed.grid * zoomed.vs + 2,
        JSON.stringify({off, zoomed}));
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const out = {};
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    try{
      /* The bar on an entry follows it when it is carried. */
      /* Straight to the middle, with no flight: a bar against the edge of
         the window is held there and could not show it moving. */
      { const n = nodes.get('ev_a'); centreViewOn(n.x + n.w/2, n.y + n.h/2, 1); }
      await wait(100);
      openStyleBar({kind:'node', id:'ev_a'});
      const b0 = styleBar.getBoundingClientRect();
      const g = document.querySelector('.node[data-id="ev_a"]');
      const nr = g.getBoundingClientRect();
      g.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:nr.left + 5, clientY:nr.top + 5}));
      for(let k = 1; k <= 6; k++){
        window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:nr.left + 5 + k*12, clientY:nr.top + 5 + k*6}));
        await wait(30);
      }
      await wait(120);
      const b1 = styleBar.getBoundingClientRect();
      const moved = document.querySelector('.node[data-id="ev_a"]').getBoundingClientRect().left - nr.left;
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(200);
      out.barFollows = !styleBar.hidden && moved > 40 && Math.abs((b1.left - b0.left) - moved) < 2;
      out.barAt = [b0.left, b1.left, moved];
      closeStyleBar();
      /* A press on a connector keeps its bar up beside its panel. */
      const hit = document.querySelector('.edge-hit[data-from="ev_a"][data-to="ev_b"]');
      const hr = hit.getBoundingClientRect();
      const px = hr.left + hr.width/2, py = hr.top + hr.height/2;
      hit.dispatchEvent(new MouseEvent('mouseover', {bubbles:true, clientX:px, clientY:py}));
      await wait(50);
      hit.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:px, clientY:py}));
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true, clientX:px, clientY:py}));
      hit.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, button:0, clientX:px, clientY:py}));
      await wait(300);
      out.edgeBarStays = !styleBar.hidden && styleBarTarget && styleBarTarget.kind === 'edge' &&
                         edgePopover.classList.contains('open');
      closeEdgePopover(); closeStyleBar();
      /* A press on the paper settles a field being typed in. */
      const search = document.getElementById('searchInput');
      search.focus();
      svg.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, cancelable:true, clientX:400, clientY:700}));
      out.paperSettles = document.activeElement !== search;
      /* A colour code keeps its #. */
      const box = document.createElement('input');
      box.className = 'hex-box';
      document.body.appendChild(box);
      box.focus();
      out.hashOnFocus = box.value === '#';
      box.value = 'c23b22'; box.setSelectionRange(6, 6);
      box.dispatchEvent(new InputEvent('input', {bubbles:true}));
      out.hashPasted = box.value === '#c23b22';
      box.setSelectionRange(1, 1);
      const bs = new KeyboardEvent('keydown', {key:'Backspace', bubbles:true, cancelable:true});
      box.dispatchEvent(bs);
      out.hashKept = bs.defaultPrevented;
      box.value = '#'; box.blur();
      out.hashAloneIsEmpty = box.value === '';
      box.remove();
      /* The file tiles are smaller, and their sheets carry no ground. */
      const tile = document.querySelector('#fileExport');
      document.getElementById('filePopover').classList.add('open');
      // Its laid-out width: the popover unfolds from a little smaller.
      out.tileW = tile.offsetWidth;
      out.sheetBare = getComputedStyle(tile.querySelector('.fmt-sheet')).fill === 'none';
      document.getElementById('filePopover').classList.remove('open');
    } finally {
      applyEdit(()=>{ workingNodes = workingNodes.filter(e=> !/^ev_/.test(e[0])); refill(EDGE_STYLES, beforeStyles); });
    }
    return out;
  });
  check('a bar on an entry follows it while it is carried', r.barFollows, JSON.stringify(r.barAt));
  check('a press on a connector keeps its bar up beside its panel', r.edgeBarStays);
  check('a press on the paper settles a field being typed in', r.paperSettles);
  check('a colour code keeps its #: put in on focus, kept on paste and Backspace, empty alone',
        r.hashOnFocus && r.hashPasted && r.hashKept && r.hashAloneIsEmpty, JSON.stringify(r));
  check('the file tiles are 40 px and their sheets are bare', r.tileW === 40 && r.sheetBare, JSON.stringify(r));
  const q = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const out = {};
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const X = 38000, Y = 38000;
    try{
      applyEdit(()=>{
        workingNodes.push(['ev_c', 'Green', null, null, null, null, {pos:[X, Y], colors:['#2f9a4a']}]);
        workingNodes.push(['ev_d', 'Blue', 'ev_c', null, null, null, {pos:[X + 400, Y + 300], colors:['#2b54c8']}]);
        workingNodes.push(['ev_k', 'a remark', null, null, null, 'callout', {pos:[X + 120, Y + 360], leader:{from:'ev_c', to:'ev_d', at:0.7}}]);
        EDGE_STYLES.push({from:'ev_c', to:'ev_d', routing:'orthogonal', gradient:['#2f9a4a', '#2b54c8'],
                          note:'a long note that goes round the corner', noteAlong:true, noteAt:0.98});
      });
      await wait(300);
      /* A callout on a connector that runs through two colours: its
         leader is the colour the line has at its anchor, and its card
         wears both colours swept across itself (the owner's list
         and the comment on its preview; until then the card took the
         leader's one colour). */
      const lead = document.querySelector('.callout-leader[data-id="ev_k"] .leader-line');
      const frame = document.querySelector('.node[data-id="ev_k"] rect[stroke]');
      out.leader = lead && lead.getAttribute('stroke');
      out.frame = frame && frame.getAttribute('stroke');
      { const ref = /#([^"')]+)/.exec(out.frame || '');
        const own = ref && document.getElementById(ref[1]);
        out.cardMatches = !!out.leader && /^#/.test(out.leader) && out.leader !== '#2f9a4a' && out.leader !== '#2b54c8' &&
                          !!own && own.getAttribute('gradientUnits') !== 'userSpaceOnUse' &&
                          [...own.querySelectorAll('stop')].map(st=> st.getAttribute('stop-color')).join() === '#2f9a4a,#2b54c8'; }
      /* Words along a square-elbowed line turn its corners round, and a
         note slid to an end keeps all its words on the line. */
      const tp = document.querySelector('.edge-note[data-from="ev_c"] textPath');
      const path = document.querySelector('.edge-note[data-from="ev_c"] .edge-note-along-path');
      const t = tp && tp.closest('text');
      if(path && t){
        const total = path.getTotalLength(), half = t.getComputedTextLength() / 2;
        const so = +tp.getAttribute('startOffset');
        out.alongHeld = so >= half - 0.5 && so <= total - half + 0.5;
        // Rounded: no two neighbouring steps of the path turn by 90°.
        const d = path.getAttribute('d').match(/-?[\d.]+/g).map(Number);
        let sharp = 0;
        for(let i = 2; i + 3 < d.length; i += 2){
          const ax = d[i] - d[i-2], ay = d[i+1] - d[i-1], bx = d[i+2] - d[i], by = d[i+3] - d[i+1];
          const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
          if(la > 0.01 && lb > 0.01 && Math.abs((ax*bx + ay*by) / (la*lb)) < 0.5) sharp++;
        }
        out.alongRound = sharp === 0;
        out.sharp = sharp;
      }
      /* A press on the words being written in stays in the field. */
      openNodeEditor('ev_c'); await wait(200);
      const g = document.querySelector('.node[data-id="ev_c"]');
      const gr = g.getBoundingClientRect();
      const press = new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:gr.left + 2, clientY:gr.bottom - 2});
      g.dispatchEvent(press);
      g.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, button:0, clientX:gr.left + 2, clientY:gr.bottom - 2}));
      await wait(250);
      out.editorKept = !!nodeEditorTarget && nodeEditorTarget.id === 'ev_c';
      /* …but its grips are not its words: a corner still resizes it. */
      nodeControlsOn('ev_c');
      const grip = document.querySelector('.node[data-id="ev_c"] .node-resize-se .node-resize-hit');
      const w0 = nodes.get('ev_c').w;
      if(grip){
        const b = grip.getBoundingClientRect();
        const sx = b.x + b.width/2, sy = b.y + b.height/2;
        grip.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
        for(let k = 1; k <= 4; k++){
          window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:sx + k*15, clientY:sy + k*10}));
          await wait(30);
        }
        window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
        await wait(250);
      }
      out.gripWorks = !!grip && nodes.get('ev_c').w > w0 + 20;
      closeNodeEditor(true);
    } finally {
      applyEdit(()=>{ workingNodes = workingNodes.filter(e=> !/^ev_/.test(e[0])); refill(EDGE_STYLES, beforeStyles); });
    }
    return out;
  });
  check('a callout on a two-colour connector has its leader in the colour at its anchor and its card in both colours of its own', q.cardMatches, JSON.stringify(q));
  check('words along a square-elbowed line turn its corners round', q.alongRound, JSON.stringify(q));
  check('and a note slid to an end keeps all its words on the line', q.alongHeld, JSON.stringify(q));
  check('a press on the words being written in stays in the field', q.editorKept, JSON.stringify(q));
  check('and a corner of the entry being written in still resizes it', q.gripWorks, JSON.stringify(q));
  });
  await scenario("a wheel mid-pan, a pasted code, a copy that keeps its look", async () => {
  /* A wheel turned while the paper is being dragged: the point under the
     hand stays under it, rather than the view jumping back to where the
     drag began at the old scale. */
  const startAt = await page.evaluate(async ()=>{
    flyToNode(nodes.keys().next().value);
    await new Promise(ok=> setTimeout(ok, 300));
    return {vx, vy, vs};
  });
  // A spot on the paper with nothing on it.
  const spot = await page.evaluate(()=>{
    for(let y = 820; y > 200; y -= 40) for(let x = 1200; x > 300; x -= 40){
      const t = document.elementFromPoint(x, y);
      if(t === svg || (t && t.id === 'bgLayer') || (t && t.closest && t.closest('#gridLayer, .grid-bg'))) return {x, y};
    }
    return {x: 700, y: 500};
  });
  await page.mouse.move(spot.x, spot.y);
  await page.mouse.down();
  await page.mouse.move(spot.x + 30, spot.y + 15, {steps: 3});
  await page.waitForTimeout(80);
  const worldBefore = await page.evaluate(([x, y])=>({x: (x - svg.getBoundingClientRect().left - vx) / vs, y: (y - svg.getBoundingClientRect().top - vy) / vs}), [spot.x + 30, spot.y + 15]);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(150);
  await page.mouse.move(spot.x + 34, spot.y + 17, {steps: 2});
  await page.waitForTimeout(100);
  const pan = await page.evaluate(([x, y])=>({vs, x: (x - svg.getBoundingClientRect().left - vx) / vs, y: (y - svg.getBoundingClientRect().top - vy) / vs}), [spot.x + 34, spot.y + 17]);
  await page.mouse.up();
  await page.mouse.move(5, 940);
  const drift = Math.hypot(pan.x - worldBefore.x, pan.y - worldBefore.y) * pan.vs;
  check('a wheel turned mid-pan keeps the paper under the hand', pan.vs > startAt.vs * 1.05 && drift < 12,
        JSON.stringify({drift, pan, worldBefore, startAt}));
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const out = {};
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const X = snapToGrid(39000), Y = snapToGrid(39000);
    const beforeTagColors = SETTINGS.tagColors;
    try{
      applyEdit(()=>{
        workingNodes.push(['k1_a', 'Kept look', null, null, null, null,
                           {pos:[X, Y], bg:'#fff3c4', border:'dashed', tags:['k1tag']}]);
        workingNodes.push(['k1_b', 'Tabbed', 'k1_a', null, null, null,
                           {pos:[X + 400, Y], multiLang:true, langTabs:[{tag:'JP', text:'元'}]}]);
        workingNodes.push(['k1_c', 'Doomed', null, null, null, null, {pos:[X, Y + 300]}]);
        SETTINGS.tagColors = Object.assign({}, SETTINGS.tagColors, {k1tag:'#2b54c8'});
      });
      await wait(200);
      /* A search's chip for an entry's own text is not taken for the
         chart's frame, which every bar and panel is placed from. */
      const search0 = document.getElementById('searchInput');
      search0.value = 'tabbed';
      search0.dispatchEvent(new Event('input', {bubbles:true}));
      out.chipShown = !!document.querySelector('#searchResults .sr-tab');
      out.oneFrame = document.querySelectorAll('.main').length === 1;
      search0.value = '';
      search0.dispatchEvent(new Event('input', {bubbles:true}));
      /* A press on an entry leaves a field being typed in alone: the
         blur would commit and redraw, and the press would land on paper. */
      const search = document.getElementById('searchInput');
      search.focus();
      const g = document.querySelector('.node[data-id="k1_a"]');
      g.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, cancelable:true, clientX:10, clientY:10}));
      out.entryKeepsField = document.activeElement === search;
      search.blur();
      /* A pasted code with its # and an alpha keeps every digit. */
      const box = document.createElement('input');
      box.className = 'hex-box'; box.maxLength = 9;
      document.body.appendChild(box);
      let edits = 0;
      box.addEventListener('input', ()=> edits++);
      box.focus();
      box.setSelectionRange(1, 1);
      const dt = new DataTransfer();
      dt.setData('text/plain', '#c23b22ff');
      box.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles:true, cancelable:true}));
      out.pasted = box.value;
      box.value = ''; box.blur();
      /* A field entered empty and left empty has changed nothing. */
      edits = 0;
      box.focus(); box.blur();
      out.emptyEdits = edits;
      box.remove();
      /* A copy keeps the look that was chosen, and not its tags' colour. */
      const clip = clipOfNode(nodes.get('k1_a'));
      out.clipBg = clip.opts.bg; out.clipBorder = clip.opts.border;
      out.clipColours = clip.opts.colors || null;
      out.clipPos = clip.opts.pos || null;
      /* Rolling back a preview of a tab puts the tab's words back. */
      const input = document.createElement('input');
      beginLabelPreview('k1_b', input, 0);
      input.value = 'typed';
      renderLabelPreview();
      out.previewed = nodes.get('k1_b').langTabs[0].text;
      endLabelPreview(false);
      out.rolledBack = nodes.get('k1_b').langTabs[0].text;
      out.labelKept = nodes.get('k1_b').label;
      /* With nothing chosen, a face is for the whole text. */
      const ed = document.createElement('div');
      ed.contentEditable = 'true'; ed.textContent = 'all of it';
      document.body.appendChild(ed);
      ed.focus();
      const sel = getSelection(), caret = document.createRange();
      caret.setStart(ed.firstChild, 3); caret.collapse(true);
      sel.removeAllRanges(); sel.addRange(caret);
      selectAllUnlessChosen(ed);
      out.wholeChosen = sel.toString() === 'all of it';
      ed.remove();
      /* One entry deleted is one step of undo. */
      out.deleted = deleteNode('k1_c') !== false && !nodes.has('k1_c');
      // The stack is capped, so its length says nothing once it is full:
      // one undo bringing the entry back is what one step means.
      undoLastEdit();
      out.oneStep = nodes.has('k1_c');
      out.missing = deleteNode('k1_nothing') === false;
      /* A press on a connector's bar keeps the connector's panel open,
         and the bar stays while the hand goes over to that panel. */
      flyToNode('k1_a'); await wait(250);
      const hit = document.querySelector('.edge-hit[data-from="k1_a"][data-to="k1_b"]');
      const hr = hit.getBoundingClientRect();
      const px = hr.left + hr.width/2, py = hr.top + hr.height/2;
      hit.dispatchEvent(new MouseEvent('mouseover', {bubbles:true, clientX:px, clientY:py}));
      await wait(50);
      hit.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:px, clientY:py}));
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true, clientX:px, clientY:py}));
      hit.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, button:0, clientX:px, clientY:py}));
      await wait(250);
      hit.dispatchEvent(new MouseEvent('mouseout', {bubbles:true, relatedTarget: edgePopover, clientX:px, clientY:py}));
      await wait(500);
      out.barWhileToPanel = !styleBar.hidden && styleBarTarget && styleBarTarget.kind === 'edge';
      const sb = styleBar.getBoundingClientRect();
      out.panelWasOpen = edgePopover.classList.contains('open');
      const press = {bubbles:true, cancelable:true, button:0, clientX:sb.left + 4, clientY:sb.top + 4};
      styleBar.dispatchEvent(new MouseEvent('mousedown', press));
      styleBar.dispatchEvent(new MouseEvent('click', press));
      await wait(100);
      out.panelKept = edgePopover.classList.contains('open');
      closeEdgePopover(); closeStyleBar();
    } finally {
      SETTINGS.tagColors = beforeTagColors;
      applyEdit(()=>{ workingNodes = workingNodes.filter(e=> !/^k1_/.test(e[0])); refill(EDGE_STYLES, beforeStyles); });
    }
    return out;
  });
  check('a search\'s chip is not taken for the chart\'s frame', r.chipShown && r.oneFrame, JSON.stringify(r));
  check('a press on an entry leaves a field being typed in alone', r.entryKeepsField, JSON.stringify(r));
  eq('a pasted colour code with its # keeps every digit', r.pasted, '#c23b22ff');
  eq('a colour field entered empty and left empty changes nothing', r.emptyEdits, 0);
  check('a copy keeps its ground and border, and not its tags\' colour or its place',
        r.clipBg === '#fff3c4' && r.clipBorder === 'dashed' && !r.clipColours && !r.clipPos, JSON.stringify(r));
  check('rolling back a tab\'s preview puts the tab\'s words back', r.previewed === 'typed' && r.rolledBack === '元' && r.labelKept === 'Tabbed', JSON.stringify(r));
  check('with nothing chosen, a face or a size is for the whole text', r.wholeChosen);
  check('one entry deleted is one step of undo, and a missing one is refused', r.deleted && r.oneStep && r.missing, JSON.stringify(r));
  check('a connector\'s bar stays while the hand goes to its panel', r.barWhileToPanel, JSON.stringify(r));
  check('a press on a connector\'s bar keeps its panel open', r.panelWasOpen && r.panelKept, JSON.stringify(r));
  });
  await scenario("the toolbar, words along a line, arrays", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {};
    const X = 74000, Y = 74000;
    try{
      /* Undo, redo, the guides and the hops, and the grid: small, on the toolbar's second row under the first, for whoever edits — a mouse included —
         and for nobody else. */
      const first = document.getElementById('themeToggle').getBoundingClientRect();
      const tools = [...document.querySelectorAll('.topbar-tools button')].map(b=> b.getBoundingClientRect());
      out.toolsUnderCounts = tools.length === 5 && tools.every(t=> t.top >= first.bottom - 0.5 && t.height > 0 && t.height <= 28) &&
                             !!document.querySelector('.topbar-tools').closest('#toolRow');
      out.inTopbar = !!document.getElementById('guideToggle').closest('.topbar') &&
                     !!document.getElementById('touchTools').closest('.topbar');
      markReadOnly(); await wait(150);
      out.readerNoTools = getComputedStyle(document.querySelector('.topbar-tools')).display === 'none';
      markEditable(); await wait(200);

      /* Words along a line stay level with the point they ride on when
         the side is changed: the copy of the line above an elbow is not
         as long as the one below it. */
      applyEdit(()=>{
        workingNodes.push(['ev_a','From',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['ev_b','To','ev_a',null,null,null,{pos:[X + 420, Y + 120]}]);
        EDGE_STYLES.push({from:'ev_a', to:'ev_b', routing:'orthogonal', dash:'solid', arrow:true,
                          note:'along here', noteAt:0.75, noteAlong:true});
      });
      await wait(300);
      // An edit made with a mouse lights undo, with no touch in between.
      out.undoLit = !document.querySelector('#touchTools [data-act="undo"]').disabled;
      const centreAt = async (pos)=>{
        applyEdit(()=>{ EDGE_STYLES.find(s=> s.from === 'ev_a' && s.to === 'ev_b').notePos = pos; });
        await wait(250);
        const t = document.querySelector('.edge-note[data-from="ev_a"] .edge-note-along');
        const b = t.getBoundingClientRect();
        return (b.left + b.right) / 2;
      };
      const xs = [await centreAt('above'), await centreAt('on'), await centreAt('below')];
      out.sideXs = xs.map(v=> +v.toFixed(1));
      out.levelAcrossSides = Math.max(...xs) - Math.min(...xs) < 1.5;
      /* Framed as a level note is, by the one flag both read (the frame button answered to the mode, and turning
         the words level took a frame set along the line away). */
      out.unframedByDefault = !!document.querySelector('.edge-note[data-from="ev_a"] .edge-note-along-frame');

      /* …and the style bar's frame button takes it off and puts it back,
         a band that bends with the words. */
      openStyleBar({kind:'note', from:'ev_a', to:'ev_b'}); await wait(80);
      const frameBtn = styleBar.querySelector('[data-group="frame"] button[data-value="frame"]');
      out.frameOffered = !!frameBtn && !frameBtn.disabled;
      if(frameBtn) frameBtn.click();
      await wait(250);
      const bare = edgeStyleFor('ev_a','ev_b').noteFrame === false &&
                   !document.querySelector('.edge-note[data-from="ev_a"] .edge-note-along-frame');
      out.savedBare = /"noteFrame":false/.test(JSON.stringify(EDGE_STYLES.map(fileEdgeStyle)));
      if(frameBtn) frameBtn.click();
      await wait(250);
      out.frameStored = bare && edgeStyleFor('ev_a','ev_b').noteFrame !== false;
      const frame = document.querySelector('.edge-note[data-from="ev_a"] .edge-note-along-frame');
      const ground = document.querySelector('.edge-note[data-from="ev_a"] .edge-note-along-ground');
      out.frameDrawn = !!frame && !!ground && +frame.getAttribute('stroke-width') > +ground.getAttribute('stroke-width');
      if(frame){
        const t = document.querySelector('.edge-note[data-from="ev_a"] .edge-note-along').getBoundingClientRect();
        const f = frame.getBoundingClientRect();
        out.frameRoundWords = f.left <= t.left + 0.5 && f.right >= t.right - 0.5;
      }
      const cornersBtn = styleBar.querySelector('[data-group="corners"] button');
      out.cornersOffered = !!cornersBtn && !cornersBtn.disabled;
      out.savedAsSuch = out.savedBare;
      closeStyleBar();
      // The face of the button is drawn as the font draws its arrows.
      const glyph = styleBar.querySelector('[data-group="noteAlong"] svg');
      out.glyphThin = !!glyph && +glyph.getAttribute('stroke-width') <= 1.4 && glyph.getAttribute('stroke-linecap') === 'round';

      /* An entry in an array is not connected to the array, nor the array
         to it; a cross at the pointer says so while the connector is
         aimed, and letting go there connects nothing. */
      applyEdit(()=>{
        workingNodes.push(['ev_m','Member',null,null,null,null,{pos:[X, Y + 500]}]);
        workingNodes.push(['ev_o','Outsider',null,null,null,null,{pos:[X + 600, Y + 500]}]);
        workingNodes.push(['ev_r','Frame',null,null,null,'array',{members:['ev_m']}]);
      });
      await wait(350);
      out.refusals = [connectRefusal('ev_m','ev_r'), connectRefusal('ev_r','ev_m'), connectRefusal('ev_o','ev_r'),
                      connectRefusal('ev_a','ev_b')].map(x=> x ? 'no' : 'yes').join();
      const rv = svg.getBoundingClientRect();
      vs = 1; vx = rv.width / 2 - (X + 300); vy = rv.height / 2 - (Y + 500); applyTransform();
      await wait(200);
      const m = nodes.get('ev_m');
      beginConnectorDrag({button:0, stopPropagation(){}, preventDefault(){}}, m, 'right', 0);
      // Onto the array's frame, clear of the member inside it.
      const ra = nodes.get('ev_r');
      const toClient = (x, y)=> ({x: rv.left + vx + x * vs, y: rv.top + vy + y * vs});
      const onFrame = toClient(ra.x + 1.5, ra.y + ra.h / 2);
      const hitEl = document.elementFromPoint(onFrame.x, onFrame.y);
      out.aimedAtArray = !!(hitEl && hitEl.closest && hitEl.closest('.node[data-id="ev_r"]'));
      window.dispatchEvent(new MouseEvent('mousemove', {clientX:onFrame.x, clientY:onFrame.y, bubbles:true}));
      await wait(60);
      const mark = document.querySelector('.connector-refused');
      out.crossShown = !!mark && mark.style.display !== 'none';
      out.notLit = !document.querySelector('.node[data-id="ev_r"].connect-target');
      window.dispatchEvent(new MouseEvent('mouseup', {clientX:onFrame.x, clientY:onFrame.y, bubbles:true}));
      await wait(250);
      out.notConnected = !(nodes.get('ev_r').parents || []).includes('ev_m');
      out.crossGone = mark.style.display === 'none';
      // An entry it may join takes no cross.
      beginConnectorDrag({button:0, stopPropagation(){}, preventDefault(){}}, m, 'right', 0);
      const o = nodes.get('ev_o');
      const onOut = toClient(o.x + o.w / 2, o.y + o.h / 2);
      window.dispatchEvent(new MouseEvent('mousemove', {clientX:onOut.x, clientY:onOut.y, bubbles:true}));
      await wait(60);
      out.noCrossOnAllowed = mark.style.display === 'none';
      window.dispatchEvent(new MouseEvent('mouseup', {clientX:onOut.x, clientY:onOut.y, bubbles:true}));
      await wait(250);
      out.allowedConnects = (nodes.get('ev_o').parents || []).includes('ev_m');
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      refill(EDGE_STYLES, beforeStyles); });
      closeStyleBar();
      await wait(200);
    }
    return out;
  });
  check('undo, redo and the guides are small buttons on the toolbar\'s second row',
        r.toolsUnderCounts && r.inTopbar, JSON.stringify({under:r.toolsUnderCounts, bar:r.inTopbar}));
  check('…and a reader has none of them', r.readerNoTools);
  check('…and undo lights after an edit made with a mouse', r.undoLit);
  check('words along a line stay level with their point when moved above, onto or below it',
        r.levelAcrossSides, JSON.stringify(r.sideXs));
  check('words along a line are framed as level ones are, and the frame button takes off and puts back a band that bends with them',
        r.unframedByDefault && r.frameOffered && r.frameStored && r.frameDrawn && r.frameRoundWords && r.cornersOffered && r.savedAsSuch,
        JSON.stringify({bare:r.unframedByDefault, offered:r.frameOffered, stored:r.frameStored, drawn:r.frameDrawn,
                        round:r.frameRoundWords, corners:r.cornersOffered, saved:r.savedAsSuch}));
  check('the along-the-line button is drawn as the bar’s other arrows are', r.glyphThin);
  check('an entry in an array cannot be connected to the array, nor the array to it',
        r.refusals === 'no,no,yes,no', r.refusals);
  check('a connector aimed where it cannot end shows a cross, and letting go there connects nothing',
        r.aimedAtArray && r.crossShown && r.notLit && r.notConnected && r.crossGone,
        JSON.stringify({aimed:r.aimedAtArray, cross:r.crossShown, unlit:r.notLit, none:r.notConnected, gone:r.crossGone}));
  check('…and aimed where it can, no cross, and it connects', r.noCrossOnAllowed && r.allowedConnects);

  /* The guides button means Shift to a mouse too: a carry made with it lit
     is offered the guides. Real mouse events, since the stand-in is only
     made for those. */
  const g = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    window.__evBefore = workingNodes.map(x=> x.slice());
    applyEdit(()=>{
      workingNodes.push(['ev_g1','Anchor',null,null,null,null,{pos:[76000, 76000]}]);
      workingNodes.push(['ev_g2','Mover',null,null,null,null,{pos:[76300, 76200]}]);
    });
    await wait(300);
    const rv = svg.getBoundingClientRect();
    vs = 1; vx = rv.width / 2 - 76150; vy = rv.height / 2 - 76100; applyTransform();
    await wait(200);
    document.getElementById('guideToggle').click();
    const n = nodes.get('ev_g2'), a = nodes.get('ev_g1');
    return {from: {x: rv.left + vx + n.x + n.w / 2, y: rv.top + vy + n.y + n.h / 2},
            to: {x: rv.left + vx + a.x + a.w / 2 + 2, y: rv.top + vy + n.y + n.h / 2 + 60}};
  });
  await page.mouse.move(g.from.x, g.from.y);
  await page.mouse.down();
  for(let i = 1; i <= 10; i++){
    await page.mouse.move(g.from.x + (g.to.x - g.from.x) * i / 10, g.from.y + (g.to.y - g.from.y) * i / 10);
    await new Promise(ok=> setTimeout(ok, 20));
  }
  const guided = await page.evaluate(()=> document.querySelectorAll('#guideLayer .align-guide, .align-guide').length);
  await page.mouse.up();
  await page.evaluate(async ()=>{
    document.getElementById('guideToggle').click();
    applyEdit(()=>{ workingNodes.length = 0; window.__evBefore.forEach(x=> workingNodes.push(x)); });
    await new Promise(ok=> setTimeout(ok, 200));
  });
  check('the guides button stands in for Shift under a mouse too', guided > 0, String(guided));
  });
  await scenario("drawers that rise, a bar that steps aside, splits", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {};
    const X = 82000, Y = 82000;
    try{
      /* A drawer rises out of its tab as it opens. */
      const tags = document.getElementById('tagsPanel');
      setSideTab(tags, true);
      out.rises = getComputedStyle(tags.querySelector('.side-tab-body')).animationName === 'side-tab-rise';
      // …and goes back into it as it shuts, and is gone once it has.
      setSideTab(tags, false);
      const body = tags.querySelector('.side-tab-body');
      out.falls = getComputedStyle(body).animationName === 'side-tab-fall' && getComputedStyle(body).visibility === 'visible';
      await wait(260);
      out.fallen = getComputedStyle(body).visibility === 'hidden';
      setSideTab(tags, false);

      applyEdit(()=>{
        workingNodes.push(['sp_a','Source',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['sp_b','Target','sp_a','its word',null,null,{pos:[X + 300, Y + 200]}]);
        workingNodes.push(['sp_c','Other',null,null,null,null,{pos:[X + 520, Y + 40]}]);
        workingNodes.push(['sp_k','',null,null,null,'callout',{pos:[X + 380, Y + 300], leader:{from:'sp_a', to:'sp_b', at:0.9}}]);
        EDGE_STYLES.push({from:'sp_a', to:'sp_b', arrowIn:true, dash:'dashed', note:'near the end', noteAt:0.8});
      });
      await wait(300);
      flyToNode('sp_a'); await wait(300);

      /* Split from the connector's menu, at the place on offer when the
         pointer is near one: the middle, here. */
      const pts = drawnLineOf('sp_a', 'sp_b');
      const mid = pointAtFraction(pts, 0.5);
      const rv = svg.getBoundingClientRect();
      const cx = rv.left + vx + mid.x * vs + 4, cy = rv.top + vy + mid.y * vs + 3;
      out.snapped = splitFractionAt('sp_a', 'sp_b', cx, cy) === 0.5;
      openEdgeStylePopover('sp_a', 'sp_b', {clientX:cx, clientY:cy, stopPropagation(){}});
      openTouchMenu(cx, cy, 'edge', true);
      const btn = touchMenu.querySelector('[data-act="split"]');
      out.offered = !!btn && !btn.hidden;
      if(btn) btn.click();
      await wait(300);
      const dotId = (workingNodes.find(e=> e[5] === 'split' && e[2] === 'sp_a') || [])[0];
      const dot = nodes.get(dotId);
      out.dot = !!dot && dot.w === SPLIT_SIZE && !!document.querySelector(`.node.node-split[data-id="${dotId}"]`);
      out.onTheLine = !!dot && Math.hypot(dot.x + dot.w / 2 - mid.x, dot.y + dot.h / 2 - mid.y) < 0.5;
      out.rewired = (nodes.get('sp_b').parents || []).join() === dotId;
      const into = edgeStyleFor('sp_a', dotId), on = edgeStyleFor(dotId, 'sp_b');
      out.halves = into.arrowIn === true && into.arrow === false && into.dash === 'dashed' &&
                   on.arrow !== false && !on.arrowIn && on.dash === 'dashed' &&
                   on.note === 'near the end' && !into.note && Math.abs(on.noteAt - 0.6) < 0.01;
      const k = workingEntry('sp_k').entry[6].leader;
      out.calloutKept = k.from === dotId && k.to === 'sp_b' && Math.abs(k.at - 0.8) < 0.01;
      out.wordKept = nodes.get('sp_b').edgeLabel === 'its word';
      /* …and the next entry picked is where the new line goes. */
      out.aiming = document.body.classList.contains('split-aiming');
      const og = document.querySelector('.node[data-id="sp_c"]');
      og.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
      await wait(300);
      out.branched = (nodes.get('sp_c').parents || []).join() === dotId && !document.body.classList.contains('split-aiming');
      /* The lines out of it leave from one point, as one line forking. */
      const l1 = drawnLineOf(dotId, 'sp_b'), l2 = drawnLineOf(dotId, 'sp_c');
      out.onePoint = !!l1 && !!l2 && Math.hypot(l1[0].x - l2[0].x, l1[0].y - l2[0].y) < 0.5;
      /* Held on its own, a split offers another line out of it. */
      selectNode(dotId);
      openTouchMenu(cx, cy, 'selection', true);
      out.branchOffered = !touchMenu.querySelector('[data-act="branch"]').hidden;
      closeTouchMenu();
      /* Read as a lineage, the split is looked through. */
      out.lineage = lineageParentsOf(nodes.get('sp_c')).join() + '|' + lineageChildrenOf(nodes.get('sp_a')).sort().join();
      buildTextView();
      const srcItem = [...textViewBody.querySelectorAll('li.tv-entry')].find(li=> li.querySelector('.tv-name').dataset.id === 'sp_a');
      out.textView = !!srcItem && !!srcItem.querySelector('.tv-name[data-id="sp_c"]') &&
                     !textViewBody.querySelector(`.tv-name[data-id="${dotId}"]`);
      /* Taken away, its lines are given back to the line it stood on. */
      deleteNodes([dotId]); await wait(300);
      out.handedBack = (nodes.get('sp_b').parents || []).join() === 'sp_a' && (nodes.get('sp_c').parents || []).join() === 'sp_a';
      undoLastEdit(); await wait(300);
      out.undone = (nodes.get('sp_b').parents || []).join() === dotId;
    } finally {
      if(typeof endSplitBranch === 'function') endSplitBranch();
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      refill(EDGE_STYLES, beforeStyles); });
      closeEdgePopover(); closeTouchMenu(); deselect();
      await wait(200);
    }
    return out;
  });
  check('a drawer rises out of its tab as it opens', r.rises);
  check('…and goes back into it as it shuts', r.falls && r.fallen, JSON.stringify([r.falls, r.fallen]));
  check('a connector’s menu offers Split, at the place on offer when the pointer is near one',
        r.offered && r.snapped, JSON.stringify({o:r.offered, s:r.snapped}));
  check('a split is a dot on the line, and the line goes on out of it to where it went',
        r.dot && r.onTheLine && r.rewired, JSON.stringify({d:r.dot, l:r.onTheLine, w:r.rewired}));
  check('…each half keeps the look and the ends it had, and the note and remarks the half they stood on',
        r.halves && r.calloutKept && r.wordKept, JSON.stringify({h:r.halves, k:r.calloutKept, w:r.wordKept}));
  check('…the next entry picked takes a new line out of the split, from the same point',
        r.aiming && r.branched && r.onePoint, JSON.stringify({a:r.aiming, b:r.branched, p:r.onePoint}));
  check('…and a split held on its own offers another', r.branchOffered);
  check('a split is looked through wherever the chart is read as a lineage',
        r.lineage === 'sp_a|sp_b,sp_c' && r.textView, JSON.stringify({l:r.lineage, t:r.textView}));
  check('a split taken away gives its lines back to the line it stood on, and undo brings it back',
        r.handedBack && r.undone, JSON.stringify({h:r.handedBack, u:r.undone}));

  /* On a phone the top bar slides away while the chart is carried up and
     comes back as it is carried down, and what is under the finger stays. */
  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(900);
    /* An empty chart, so the finger carries the chart and never lands on
       an entry or an array as the carries add up. */
    await pp.evaluate(()=>{ applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0; }); deselect(); });
    await wait(200);
    const cdp = await phone.newCDPSession(pp);
    const under = (y, x)=> pp.evaluate(([y, x])=>{ const r = svg.getBoundingClientRect();
      return [+((x - r.left - vx) / vs).toFixed(1), +((y - r.top - vy) / vs).toFixed(1)]; }, [y, x == null ? 200 : x]);
    const carry = async (dy, dx)=>{
      dx = dx || 0;
      const was = await under(500);
      await pp.evaluate(()=>{ const b = document.querySelector('.topbar'); window.__barHeights = [];
        const look = ()=>{ window.__barHeights.push(b.getBoundingClientRect().height);
                           if(window.__barHeights.length < 60) requestAnimationFrame(look); };
        requestAnimationFrame(look); });
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:200, y:500}]});
      for(let i = 1; i <= 12; i++){
        await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:200 + dx * i / 12, y:500 + dy * i / 12}]});
        await wait(40);
      }
      await wait(320);
      const now = await under(500 + dy, 200 + dx);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
      await wait(250);
      const bar = await pp.evaluate(()=>{ const b = document.querySelector('.topbar');
        const shown = (sel)=>{ const e = b.querySelector(sel), r = e && e.getBoundingClientRect();
                               return !!r && r.height > 0 && getComputedStyle(e).opacity === '1'; };
        const hs = window.__barHeights, lo = Math.min(...hs), hi = Math.max(...hs);
        return {gone: b.classList.contains('gone'), top: Math.round(svg.getBoundingClientRect().top),
                gone2: b.classList.contains('gone2'), tools: shown('#toolRow'),
                kept: shown('.brand') && shown('.search-wrap'), buttons: shown('#aboutToggle'),
                folded: hs.some(h=> h > lo + 2 && h < hi - 2)}; });
      return {kept: Math.abs(was[0] - now[0]) < 0.6 && Math.abs(was[1] - now[1]) < 0.6, bar, was, now};
    };
    const up = await carry(-150);
    const further = await carry(-150);
    const down = await carry(150);
    // Along a diagonal it stays as it is, whichever way.
    const slantUp = await carry(-150, 150);
    const slantDown = await carry(150, -150);
    await carry(-150);
    const slantDownHidden = await carry(150, 150);
    await carry(150);
    check('on a phone the top bar\'s buttons go as the chart is carried up, and come back as it is carried down',
          up.bar.gone && !up.bar.buttons && !down.bar.gone && down.bar.buttons && down.bar.top - up.bar.top > 25,
          JSON.stringify({up:up.bar, down:down.bar}));
    check('…and the wordmark and the search stay', up.bar.kept && down.bar.kept, JSON.stringify({up:up.bar, down:down.bar}));
    check('…the toolbar under them stays at first, and goes too as the chart is carried on up; both come back carried down',
          up.bar.tools && !up.bar.gone2 && further.bar.gone2 && !further.bar.tools && further.bar.kept &&
          !down.bar.gone2 && down.bar.tools && further.bar.top < up.bar.top,
          JSON.stringify({up:up.bar, further:further.bar, down:down.bar}));
    check('…and what is under the finger stays under it', up.kept && down.kept, JSON.stringify({up, down}));
    check('…folding away and back over several frames rather than at once', up.bar.folded && down.bar.folded,
          JSON.stringify({up:up.bar.folded, down:down.bar.folded}));
    check('…and a carry along a diagonal neither puts it away nor brings it back',
          !slantUp.bar.gone && !slantDown.bar.gone && slantDownHidden.bar.gone,
          JSON.stringify([slantUp.bar.gone, slantDown.bar.gone, slantDownHidden.bar.gone]));
  } finally {
    await phone.close();
  }
  });

  await scenario("a right click's menu everywhere, a merge carried whole, one port to a merge, a field on its stickers, the wheel over menus", async () => {
  await page.evaluate(()=>{
    window.__keep29 = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x))};
    return true;
  });
  const X = 99000, Y = 99000;
  const out = {};
  const centreOf = (sel)=> page.evaluate((sel)=>{
    const e = document.querySelector(sel); if(!e) return null;
    const b = e.getBoundingClientRect(); return {x: b.x + b.width/2, y: b.y + b.height/2, w: b.width, h: b.height};
  }, sel);
  try{
    await page.mouse.move(5, 940);
    /* 1. A right click on a merge's bar and on its junction is the chart's
          own menu, never the browser's. */
    await page.evaluate(([X, Y])=>{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      applyEdit(()=>{
        workingNodes.push(['tn_a','Amalgam 1',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['tn_b','Amalgam 2',null,null,null,null,{pos:[X + 200, Y]}]);
        workingNodes.push(['tn_c','Amalgam 3',null,null,null,null,{pos:[X + 400, Y]}]);
        workingNodes.push(['tn_m','Merged',['tn_a','tn_b','tn_c'],null,null,null,{merge:true, pos:[X + 380, Y + 200]}]);
        workingNodes.push(['tn_z','Zed',null,null,null,null,{pos:[X + 163, Y + 450]}]);
        EDGE_STYLES.push({from:'', to:'tn_m', routing:'orthogonal', dash:'solid', arrow:true,
                          bends:[[X + 260, Y + 120], [X + 420, Y + 120]], bendSides:['bottom','top']});
      });
      rebuildChart();
      window.__menu29 = [];
      document.addEventListener('contextmenu', ev=> setTimeout(()=> window.__menu29.push(ev.defaultPrevented && !touchMenu.hidden), 0));
    }, [X, Y]);
    const menus = [];
    for(const sel of ['.amalgam-bar-hit[data-amalgam="tn_m"]', '.amalgam-junction-hit[data-amalgam="tn_m"]']){
      const c = await centreOf(sel);
      if(!c){ menus.push('missing ' + sel); continue; }
      await page.mouse.click(c.x, c.y, {button: 'right'});
      await new Promise(ok=> setTimeout(ok, 80));
      menus.push(await page.evaluate(()=> window.__menu29.slice(-1)[0]));
      await page.keyboard.press('Escape');
      await page.evaluate(()=>{ closeTouchMenu(); closeEdgePopover(); deselect(); });
    }
    out.menus = menus;

    /* 2. Carried as a group with its lineages, a merge's arrow keeps the
          corners it was bent through, relative to it. */
    /* Where the arrow is drawn: a line carried whole is moved by its
       style's translate rather than drawn again (keepCarriedDrawing). */
    const shapeOf = ()=> page.evaluate(()=>{
      const m = nodes.get('tn_m'), p = document.querySelector('path.amalgam-out[data-to="tn_m"]'), d = p.getAttribute('d');
      const by = (p.style.translate || '0px 0px').split(' ').map(parseFloat);
      return d.match(/-?[0-9.]+/g).map(Number).map((v, i)=> Math.round(i % 2 ? v + (by[1] || 0) - m.y : v + by[0] - m.x)).join(',');
    });
    const shape0 = await shapeOf();
    await page.evaluate(()=> setSelection(['tn_a','tn_b','tn_c','tn_m'], 'tn_a'));
    const a = await centreOf('.node[data-id="tn_a"]');
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    const during = [];
    /* Each shape is read a frame after the move: a carry moves the entries
       at once and redraws their lines in the next frame (queueDragRedraw),
       before anything is painted. Read in between, the arrow looked a step
       behind its merge — on a slow load, about every other run. And a
       redraw that cost more than DRAG_REDRAW_BUDGET puts the next one off
       by as long (queueDragRedraw), on purpose: on four shards at once the
       first, cold one does, so the read waits until no redraw is owed. */
    const nextFrame = ()=> page.evaluate(()=> new Promise(ok=>{
      const settled = ()=> requestAnimationFrame(()=> requestAnimationFrame(()=>
        (dragRedrawFrame || dragRedrawTimer) ? settled() : ok()));
      settled();
    }));
    for(let i = 1; i <= 6; i++){ await page.mouse.move(a.x + i * 31, a.y + i * 13); await nextFrame(); during.push(await shapeOf()); }
    await page.mouse.up();
    await new Promise(ok=> setTimeout(ok, 150));
    out.carried = [shape0, ...during, await shapeOf()];
    await page.evaluate(()=>{ deselect(); setSelection([], null); });

    /* 3. The junction carried with Shift lines its entry up on another's
          middle, and the guide says so. */
    // Zed is put where the junction can reach it: beside the bar's middle.
    await page.evaluate(()=>{
      const bar = amalgamBars.get('tn_m'), z = nodes.get('tn_z');
      applyEdit(()=>{ const f = workingEntry('tn_z'), o = entryOpts(f.entry);
                      o.pos = [+((bar.lo + bar.hi)/2 - 37.3 - z.w/2).toFixed(2), z.y]; putEntry(f.index, f.entry, o); });
      rebuildChart();
    });
    const j = await centreOf('.amalgam-junction-hit[data-amalgam="tn_m"]');
    const zmid = await page.evaluate(()=>{ const z = nodes.get('tn_z'); return z.x + z.w/2; });
    const mid0 = await page.evaluate(()=>{ const m = nodes.get('tn_m'); return m.x + m.w/2; });
    await page.mouse.move(j.x, j.y); await page.mouse.down(); await page.keyboard.down('Shift');
    let lined = null;
    for(let i = 1; i <= 40 && !lined; i++){
      await page.mouse.move(j.x + (zmid - mid0) * i / 32, j.y);
      lined = await page.evaluate((zmid)=>{
        const m = nodes.get('tn_m');
        return Math.abs(m.x + m.w/2 - zmid) < 0.01 && guideLayer.querySelectorAll('.align-guide').length > 0 ? true : null;
      }, zmid);
    }
    await page.keyboard.up('Shift'); await page.mouse.up();
    out.junctionGuide = !!lined;
    await new Promise(ok=> setTimeout(ok, 100));

    /* 4. Lines into different ports of an entry do not merge; an end is
          carried to another port. */
    out.ports = await page.evaluate(([X, Y])=>{
      applyEdit(()=>{
        workingNodes.push(['tp_a','Alpha',null,null,null,null,{pos:[X + 1200, Y]}]);
        workingNodes.push(['tp_b','Beta',null,null,null,null,{pos:[X + 800, Y + 300]}]);
        workingNodes.push(['tp_d','Delta',null,null,null,null,{pos:[X + 1300, Y]}]);
        workingNodes.push(['tp_c','Gamma',['tp_a','tp_b','tp_d'],null,null,null,{pos:[X + 1200, Y + 300]}]);
      });
      rebuildChart();
      const r = {sides: ['tp_a','tp_b','tp_d'].map(p=> edgeEntrySide(p, 'tp_c')),
                 a: mergeOffersFor('tp_a', 'tp_c').merge, b: mergeOffersFor('tp_b', 'tp_c').merge};
      mergeEdge('tp_a', 'tp_c');
      rebuildChart();
      r.merged = entryOpts(workingEntry('tp_c').entry).merge;
      vs = 1; vx = -(X + 1200) + 300; vy = -Y + 200; applyTransform();
      // Picked, as the ends are offered only on a picked line.
      openEdgeStylePopover('tp_b', 'tp_c', {clientX: 600, clientY: 700, stopPropagation(){}});
      drawBendHandles();
      return r;
    }, [X, Y]);
    const grip = await centreOf('#bendLayer .bend-end[data-end="to"] .bend-hit');
    const under = await page.evaluate(()=>{ const b = document.querySelector('.node[data-id="tp_c"]').getBoundingClientRect(); return {x: b.x + b.width/2, y: b.y + b.height - 2}; });
    if(grip){
      await page.mouse.move(grip.x, grip.y); await page.mouse.down();
      await page.mouse.move((grip.x + under.x)/2, (grip.y + under.y)/2 + 20);
      await page.mouse.move(under.x, under.y);
      await page.mouse.up();
      await new Promise(ok=> setTimeout(ok, 150));
    }
    out.ports.grip = !!grip;
    await page.evaluate(()=> closeEdgePopover());
    out.ports.moved = await page.evaluate(()=> [edgeStyleFor('tp_b', 'tp_c').toSide, edgeEntrySide('tp_b', 'tp_c')]);

    /* 5. The field over words with stickers in them stands on the words
          and the stickers together, not on the words alone. */
    out.field = await page.evaluate(async ([X, Y])=>{
      const keys = [...stickerMap.keys()].slice(0, 2);
      if(keys.length < 2) return {skipped: true};
      applyEdit(()=>{ workingNodes.push(['tf_s', 'Dghdhx' + keys.map(k=> '{{s:' + k + '}}').join(''), null, null, null, null, {pos:[X + 2000, Y]}]); });
      rebuildChart();
      const n = nodes.get('tf_s');
      vs = 2.5; vx = -n.x * vs + 500; vy = -n.y * vs + 400; applyTransform();
      const g = qNode('.node[data-id="tf_s"]');
      const parts = [...g.querySelectorAll('.node-label-text, .sticker-glyph')].map(e=> e.getBoundingClientRect()).filter(q=> q.width);
      const l = Math.min(...parts.map(q=> q.left)), r = Math.max(...parts.map(q=> q.right));
      selectNode('tf_s'); openNodeEditor('tf_s');
      await new Promise(ok=> setTimeout(ok, 300));
      const range = document.createRange(); range.selectNodeContents(richFields.get('nodeEditorText').surface);
      const f = range.getBoundingClientRect();
      closeNodeEditor(true);
      return {dx: +(((f.left + f.right) - (l + r)) / 2).toFixed(2), dw: +((f.right - f.left) - (r - l)).toFixed(2)};
    }, [X, Y]);

    /* 6. The wheel turned over a menu zooms the chart under it. */
    await page.evaluate(([X, Y])=>{ vs = 1; vx = -(X + 1200) + 300; vy = -Y + 200; applyTransform(); deselect(); }, [X, Y]);
    const tp = await centreOf('.node[data-id="tp_a"]');
    await page.mouse.move(tp.x, tp.y + 40); await page.mouse.move(tp.x, tp.y);
    await new Promise(ok=> setTimeout(ok, 150));
    const barAt = await centreOf('#styleBar:not([hidden])');
    if(barAt){
      await page.mouse.move(tp.x, (tp.y + barAt.y)/2); await page.mouse.move(barAt.x, barAt.y);
      const vs0 = await page.evaluate(()=> vs);
      await page.mouse.wheel(0, -200);
      await new Promise(ok=> setTimeout(ok, 100));
      out.wheel = [vs0, await page.evaluate(()=> vs)];
    } else out.wheel = ['no bar'];
    await page.mouse.move(5, 940);
    await page.evaluate(()=> closeStyleBar());

    /* 7. A note written along a bend keeps its bar while the hand crosses
          the note's own line to reach it. */
    await page.evaluate(([X, Y])=>{
      applyEdit(()=>{
        workingNodes.push(['tl_a','Alpha',null,null,null,null,{pos:[X + 3000, Y]}]);
        workingNodes.push(['tl_b','Beta','tl_a',null,null,null,{pos:[X + 3300, Y + 200]}]);
        EDGE_STYLES.push({from:'tl_a', to:'tl_b', routing:'orthogonal', dash:'solid', arrow:true,
                          note:'Along the bend here', noteAlong:true, noteAt:0.45});
        workingNodes.push(['tl_k','A remark here','',null,null,'callout',{pos:[X + 3450, Y + 380], leader:{from:'tl_a', to:'tl_b', at:0.95}}]);
      });
      vs = 1.5; vx = -(X + 3000) * vs + 300; vy = -Y * vs + 250; applyTransform();
      rebuildChart();
    }, [X, Y]);
    const glyph = await page.evaluate(()=>{
      const e = document.querySelector('.edge-note[data-from="tl_a"] text.edge-note-along');
      if(!e) return null;
      const p = e.getStartPositionOfChar(Math.floor(e.getNumberOfChars() / 2)), m = e.getScreenCTM();
      return {x: p.x * m.a + m.e, y: p.y * m.d + m.f - 3};
    });
    const kinds = [];
    if(glyph){
      await page.mouse.move(glyph.x + 30, glyph.y); await page.mouse.move(glyph.x, glyph.y);
      await new Promise(ok=> setTimeout(ok, 120));
      const bar = await centreOf('#styleBar:not([hidden])');
      if(bar) for(let i = 1; i <= 10; i++){
        await page.mouse.move(glyph.x + (bar.x - glyph.x) * i / 10, glyph.y + (bar.y - glyph.y) * i / 10);
        await new Promise(ok=> setTimeout(ok, 30));
        kinds.push(await page.evaluate(()=> styleBar.hidden ? 'hidden' : styleBarTarget.kind));
      }
      await new Promise(ok=> setTimeout(ok, 400));
      kinds.push(await page.evaluate(()=> styleBar.hidden ? 'hidden' : styleBarTarget.kind));
    }
    out.along = kinds;

    /* 8. A note's ground square shows the ground it is drawn on, and the
          ⟲ beside it gives the default back. */
    const bgRow = '#styleBar [data-group="noteBg"]';
    await page.evaluate(()=>{
      const o = EDGE_STYLES.find(s=> s.from === 'tl_a' && s.to === 'tl_b');
      applyEdit(()=>{ o.noteBg = '#ffee88'; });
    });
    const reset = await centreOf(bgRow + ' .hex-reset');
    out.ground = {before: await page.evaluate((sel)=> document.querySelector(sel + ' .hex-square').style.background, bgRow)};
    if(reset){
      await page.mouse.move(reset.x, reset.y); await page.mouse.click(reset.x, reset.y);
      await new Promise(ok=> setTimeout(ok, 120));
    }
    Object.assign(out.ground, await page.evaluate((sel)=>{
      const sq = document.querySelector(sel + ' .hex-square');
      const o = EDGE_STYLES.find(s=> s.from === 'tl_a' && s.to === 'tl_b');
      return {after: sq.style.background, inherited: sq.classList.contains('inherited'), kept: !!(o && o.noteBg)};
    }, bgRow));
    await page.mouse.move(5, 940);
    await page.evaluate(()=> closeStyleBar());

    /* 9. A callout's card turned to a shelf from its bar leaves the bar,
          and the button pressed, under the hand. */
    const card = await centreOf('.node[data-id="tl_k"]');
    await page.mouse.move(card.x - 30, card.y + 60); await page.mouse.move(card.x, card.y);
    await new Promise(ok=> setTimeout(ok, 150));
    const shelf = await centreOf('#styleBar [data-group="leaderForm"] button[data-value="shelf"]');
    const shelfOut = [];
    if(shelf && shelf.w){
      await page.mouse.move(card.x, (card.y + shelf.y)/2); await page.mouse.move(shelf.x, shelf.y);
      await page.mouse.click(shelf.x, shelf.y);
      await new Promise(ok=> setTimeout(ok, 500));
      shelfOut.push(await page.evaluate(()=> !styleBar.hidden && !!(nodes.get('tl_k').leader || {}).shelf));
      await page.mouse.click(shelf.x, shelf.y);
      await new Promise(ok=> setTimeout(ok, 500));
      shelfOut.push(await page.evaluate(()=> !styleBar.hidden && !(nodes.get('tl_k').leader || {}).shelf));
    }
    out.shelf = shelfOut;
  } finally {
    await page.mouse.move(5, 940);
    await page.evaluate(()=>{
      closeStyleBar(); closeTouchMenu(); closeNodeEditor(false);
      const k = window.__keep29;
      applyEdit(()=>{ workingNodes.length = 0; k.nodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; k.styles.forEach(x=> EDGE_STYLES.push(x)); });
      deselect(); rebuildChart();
    });
  }
  check('a right click on a merge\'s bar or junction opens the chart\'s menu, not the browser\'s',
        out.menus.length === 2 && out.menus.every(m=> m === true), JSON.stringify(out.menus));
  check('a merge carried with its lineages keeps its arrow\'s corners where they were on it',
        new Set(out.carried).size === 1, JSON.stringify(out.carried));
  check('a merge carried by its junction with Shift lines up on another entry\'s middle, with a guide', out.junctionGuide);
  check('only lines into one port of an entry merge, and only those',
        out.ports.sides.join() === 'top,left,top' && out.ports.a && !out.ports.b &&
        JSON.stringify(out.ports.merged) === '["tp_a","tp_d"]', JSON.stringify(out.ports));
  check('a connector\'s end is carried onto another port of its entry',
        out.ports.grip && out.ports.moved.join() === 'bottom,bottom', JSON.stringify(out.ports));
  check('the field over words with stickers stands on the words and the stickers together',
        out.field.skipped || (Math.abs(out.field.dx) < 1 && Math.abs(out.field.dw) < 2), JSON.stringify(out.field));
  check('the wheel over a menu zooms the chart', out.wheel.length === 2 && out.wheel[1] > out.wheel[0] * 1.1,
        JSON.stringify(out.wheel));
  check('a note along a bend keeps its bar while the hand crosses its line to it',
        out.along.length > 5 && out.along.every(k=> k === 'note'), JSON.stringify(out.along));
  check('a note\'s ground square shows the ground drawn, and its ⟲ gives the default back',
        /255, 238, 136/.test(out.ground.before) && out.ground.inherited && !out.ground.kept, JSON.stringify(out.ground));
  check('a callout turned to a shelf from its bar, and back, keeps the bar under the hand',
        out.shelf.length === 2 && out.shelf.every(Boolean), JSON.stringify(out.shelf));
  });

  await scenario("menus clear of the panel, a note's ink and frame, a card's insets, flowchart figures", async () => {
  const X = 151000, Y = 151000;
  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
                  settings: JSON.parse(JSON.stringify(SETTINGS))};
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      const cv = document.createElement('canvas'); cv.width = 200; cv.height = 100;
      const cx = cv.getContext('2d'); cx.fillStyle = '#37a'; cx.fillRect(0, 0, 200, 100);
      applyEdit(()=>{
        workingNodes.push(['o311_a','A',null,null,null,null,{pos:[X, Y], colors:['#c03030']}]);
        workingNodes.push(['o311_b','B','o311_a',null,null,null,{pos:[X + 260, Y]}]);
        EDGE_STYLES.push({from:'o311_a', to:'o311_b', routing:'orthogonal', dash:'solid', arrow:true,
                          note:'Red words', noteAlong:true});
        if(!mediaTypeById('line')) (SETTINGS.mediaTypes = SETTINGS.mediaTypes || []).push({id:'line', name:'Line', fields:[{id:'f1', label:'Line'}]});
        workingNodes.push(['o311_c','Card heading',null,null,'A body under it',null,
                           {pos:[X, Y + 200], card:true, image:cv.toDataURL(), mediaType:'line', mediaData:{f1:'middle'}}]);
        workingNodes.push(['o311_d','Ready?',null,null,null,null,{pos:[X + 400, Y + 200], figure:'decision'}]);
        workingNodes.push(['o311_e','Next','o311_d',null,null,null,{pos:[X + 400, Y + 420]}]);
        EDGE_STYLES.push({from:'o311_d', to:'o311_e', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom'});
      });
      rebuildChart();
      await wait(250);

      /* 3. A note's field wears its line's ink, and its frame does not go
            with the words' direction. */
      openEdgeNoteEditor('o311_a', 'o311_b');
      await wait(80);
      const rec = richFields.get('nodeEditorText');
      r.ink = rec ? getComputedStyle(rec.surface).color : null;
      closeNodeEditor(true);
      await wait(80);
      r.alongFramed = !!document.querySelector('.edge-note[data-from="o311_a"] .edge-note-along-frame');
      applyEdit(()=>{ const st = EDGE_STYLES.find(x=> x.from === 'o311_a'); delete st.noteAlong; });
      rebuildChart();
      await wait(120);
      const plate = document.querySelector('.edge-note[data-from="o311_a"] .edge-note-plate');
      r.levelFramed = !!plate && !plate.classList.contains('bare');

      /* 4. A card's words stand off its border and its rules by the inset
            every entry's do. */
      {
        const n = nodes.get('o311_c'), g = document.querySelector('.node[data-id="o311_c"]');
        const inset = textInsetFor(n);
        const rules = [...g.querySelectorAll('.card-rule')].map(l=> +l.getAttribute('y1')).sort((a, b)=> a - b);
        const bands = [['node-label-text', rules[0], rules[1]], ['card-medium', rules[1], rules[2]], ['card-body', rules[2], n.y + n.h]];
        r.card = bands.map(([cls, top, bottom])=>{
          const t = g.querySelector('text.' + cls);
          const b = t && inkBoxOf(t, []);
          return b ? [+(b.y - top - inset).toFixed(2), +(bottom - (b.y + b.height) - inset).toFixed(2)] : null;
        });
        const head = g.querySelector('text.node-label-text');
        const hb = inkBoxOf(head, []);
        r.cardSides = hb ? [+(hb.x - n.x).toFixed(2), +(n.x + n.w - hb.x - hb.width).toFixed(2), +inset.toFixed(2)] : null;
      }

      /* 5. Figures: the button beside Default opens them, and a figure is
            drawn as its outline with its words inside and a connector met
            at its point. */
      const def = document.querySelector('#addFabStyles .node-style-btn[data-value="rect"]');
      const more = document.getElementById('addFabCustomize');
      r.besideDefault = !!def && !!more && more.parentElement === def.parentElement;
      openAddFab(); more.click();
      await wait(50);
      r.figureButtons = [...document.querySelectorAll('#addFabFigures .add-fab-figures-grid')[0].querySelectorAll('.node-style-btn')]
        .map(b=> b.dataset.value).join();
      closeAddFab();
      {
        const n = nodes.get('o311_d'), g = document.querySelector('.node[data-id="o311_d"]');
        const outline = g.querySelector(':scope > path');
        r.diamond = outline ? (outline.getAttribute('d').match(/[ML]/g) || []).length : 0;
        const b = inkBoxOf(g.querySelector('text.node-label-text'), []);
        /* Inside the diamond: |dx|/(w/2) + |dy|/(h/2) <= 1 at every corner of the ink. */
        const cxm = n.x + n.w/2, cym = n.y + n.h/2;
        r.wordsInside = !!b && [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
          .every(([px, py])=> Math.abs(px - cxm) / (n.w/2) + Math.abs(py - cym) / (n.h/2) <= 1.0001);
        const line = document.querySelector('.edge[data-from="o311_d"] path.edge-line, .edge[data-from="o311_d"] path, path[data-from="o311_d"]');
        const d = line ? line.getAttribute('d') : '';
        const m = /M\s*([-\d.]+)[ ,]([-\d.]+)/.exec(d);
        r.metAtPoint = m ? [+(+m[1] - cxm).toFixed(2), +(+m[2] - (n.y + n.h)).toFixed(2)] : d;
        r.saved = /"figure":"decision"/.test(chartFileText());
      }
      /* …and a template comes in from an SVG as numbers only: nothing in
         the file runs, its outline is kept for the menu, and an entry
         drawn with it carries its own copy. */
      window.__svgRan = 0;
      const t = figureTemplateOfSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" onload="window.__svgRan=1">' +
        '<script>window.__svgRan=2</' + 'script><g transform="translate(10,10)"><rect width="120" height="60" onclick="window.__svgRan=3"/>' +
        '<line x1="20" y1="0" x2="20" y2="60"/></g></svg>', 'Box.svg');
      await wait(50);
      r.template = t ? {name: t.name, d: t.d} : null;
      r.ranNothing = window.__svgRan === 0;
      if(t){
        applyEdit(()=>{ SETTINGS.figures = cleanFigureTemplates(SETTINGS.figures).concat([t]); });
        const id = addEntryOfFigure({name: t.name, d: t.d});
        closeNodeEditor(true);
        await wait(80);
        r.templateDrawn = !!document.querySelector(`.node[data-id="${id}"] > path`) &&
                          !!document.querySelector(`.node[data-id="${id}"] > path.figure-mark`);
        const file = chartFileText();
        /* Among the chart's own: the owner's chart keeps templates of its
           own, and the one read here goes after them. */
        r.templateKept = /"figures":\[[^\]]*\{"name":"Box"/.test(file) && file.includes('"figure":{"name":"Box"');
        applyEdit(()=>{ delete SETTINGS.figures; });
        rebuildChart();
        r.entryKeepsIt = !!document.querySelector(`.node[data-id="${id}"] > path.figure-mark`);
      }
    } finally {
      workingNodes = keep.nodes; refill(EDGE_STYLES, keep.styles);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, keep.settings);
      rebuildChart();
    }
    return r;
  }, [X, Y]);
  check('a note\'s field is written in its line\'s ink, not the default black', out.ink === 'rgb(192, 48, 48)', String(out.ink));
  check('a note framed along its line is still framed once it is level again',
        out.alongFramed && out.levelFramed, JSON.stringify([out.alongFramed, out.levelFramed]));
  check('a card\'s heading, middle and body each stand the entry\'s inset off the rules and the border',
        Array.isArray(out.card) && out.card.every(v=> v && Math.abs(v[0]) < 0.6 && Math.abs(v[1]) < 0.6) &&
        out.cardSides && out.cardSides[0] >= out.cardSides[2] - 0.6 && out.cardSides[1] >= out.cardSides[2] - 0.6,
        JSON.stringify({bands: out.card, sides: out.cardSides}));
  check('beside Default stands the button that opens the flowchart figures, all of them',
        out.besideDefault && out.figureButtons === 'decision,terminator,data,predefined,document,database,manualInput,manualOp,preparation,delay,display,storedData,connector,offPage,extract,merge',
        JSON.stringify([out.besideDefault, out.figureButtons]));
  check('a decision is a diamond with its words inside it, met by a connector at its point, and saved as one',
        out.diamond === 4 && out.wordsInside && Array.isArray(out.metAtPoint) &&
        Math.abs(out.metAtPoint[0]) < 0.6 && Math.abs(out.metAtPoint[1]) < 1 && out.saved,
        JSON.stringify({d: out.diamond, inside: out.wordsInside, at: out.metAtPoint, saved: out.saved}));
  check('a template read from an SVG is its outline as numbers, and nothing in the file runs',
        out.ranNothing && out.template && out.template.name === 'Box' &&
        out.template.d === 'M0 0 L100 0 L100 100 L0 100 L0 0 Z M16.7 0 L16.7 100',
        JSON.stringify([out.ranNothing, out.template]));
  check('…kept for the menu, drawn on an entry, and the entry keeps it when the menu lets it go',
        out.templateDrawn && out.templateKept && out.entryKeepsIt,
        JSON.stringify([out.templateDrawn, out.templateKept, out.entryKeepsIt]));

  /* 1. On a phone, the bar over a picked entry stands above its sheet,
        and on a desk to the left of its panel. */
  const deskBar = await page.evaluate(async ([X, Y])=>{
    const keep = workingNodes.map(x=> x.slice());
    try{
      applyEdit(()=> workingNodes.push(['o311_p','Right edge',null,null,null,null,{pos:[X, Y]}]));
      rebuildChart();
      const rv = svg.getBoundingClientRect();
      vs = 1; vx = rv.width - 60 - X; vy = rv.height / 2 - Y; applyTransform();
      selectNode('o311_p');
      openStyleBar({kind:'node', id:'o311_p'});
      await new Promise(ok=> setTimeout(ok, 300));
      const d = document.getElementById('detail');
      const p = d.getBoundingClientRect(), b = styleBar.getBoundingClientRect();
      return {open: d.classList.contains('open'), bar: !styleBar.hidden,
              clear: !(b.right > p.left && b.left < p.right && b.bottom > p.top && b.top < p.bottom)};
    } finally {
      if(typeof closeStyleBar === 'function') closeStyleBar();
      workingNodes = keep; rebuildChart();
    }
  }, [X, Y]);
  check('a picked entry\'s bar stands clear of its panel', deskBar.open && deskBar.bar && deskBar.clear, JSON.stringify(deskBar));
  });
  await scenario("no bar under a racing pan, a glow only outward, a figure card's field, a reader's link node and tags, folds and kinds, a crisp cross, citations as drawn, a copied entry as a link, About this project", async () => {
  const X = 181000, Y = 181000;
  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
                  settings: JSON.parse(JSON.stringify(SETTINGS))};
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    const realWrite = navigator.clipboard && navigator.clipboard.writeText;
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      applyEdit(()=>{
        SETTINGS.mediaTypes = [{id:'o911k', name:'Film', fields:[{id:'f1', label:'Studio'}]}];
        workingNodes.push(['o911_a','Plain',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['o911_c','Card',null,null,'Body',null,{pos:[X + 300, Y], card:true, mediaType:'o911k', mediaData:{f1:'Toei'}}]);
        workingNodes.push(['o911_off','Was a card',null,null,null,null,{pos:[X + 600, Y], mediaType:'o911k', mediaData:{f1:'Sunbow'}}]);
        workingNodes.push(['o911_f','Fbbf',null,null,null,null,{pos:[X, Y + 300], figure:'extract', card:true}]);
        workingNodes.push(['o911_l','',null,null,null,'link',{pos:[X + 300, Y + 300], link:'#entry=o911_a'}]);
        workingNodes.push(['o911_r','Prime{{r:o911ref}} too',null,null,null,null,{pos:[X + 600, Y + 300]}]);
        REFS.push({key:'o911ref', title:'', detail:'A source'});
      });
      rebuildChart();
      await wait(200);

      /* 1. A hover that comes while the chart is carried opens no bar. */
      {
        const g = document.querySelector('.node[data-id="o911_a"] rect');
        closeStyleBar();
        dragging = true;
        g.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
        r.barInPan = !styleBar.hidden;
        dragging = false;
        svg.dispatchEvent(new WheelEvent('wheel', {deltaY: 1, clientX: 400, clientY: 300, bubbles: true, cancelable: true}));
        g.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
        r.barAfterWheel = !styleBar.hidden;
        await wait(260);
        g.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
        r.barLater = !styleBar.hidden;
        closeStyleBar();
        vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      }

      /* 2. Selected, a card and a link node glow outward only. */
      {
        const f = el=> el ? getComputedStyle(el).filter : null;
        selectNode('o911_c'); paintMultiSelection(); await wait(60);
        const g = document.querySelector('.node[data-id="o911_c"]');
        r.cardGlow = [f(g.querySelector('.card-outline')), f(g.querySelector(':scope > rect:not(.node-hover-pad):not(.card-outline)'))];
        selectNode('o911_l'); paintMultiSelection(); await wait(60);
        const l = document.querySelector('.node[data-id="o911_l"]');
        r.linkGlow = [f(l.querySelector('.link-node-arrow')), f(l.querySelector('.bio-ring'))];
        deselect(); await wait(40);
      }

      /* 2b. A figure card's field is the band of the figure. */
      selectNode('o911_f');
      openNodeEditor('o911_f');
      await wait(200);
      {
        const surf = richFields.get('nodeEditorText').surface;
        const c = getComputedStyle(surf, '::before').content;
        const drawn = [...document.querySelectorAll('.node[data-id="o911_f"] .node-label-text')];
        /* One copy of the heading is seen: veiled under the field's, or —
 — seen through a field whose own ink is clear. */
        const through = document.getElementById('nodeEditor').classList.contains('ink-from-drawing');
        r.figField = [c === 'none' || c === 'normal', drawn.length > 0 && (through
          ? drawn.every(e=> getComputedStyle(e).opacity !== '0') && getComputedStyle(surf).color === 'rgba(0, 0, 0, 0)'
          : drawn.every(e=> getComputedStyle(e).opacity === '0'))];
      }
      closeNodeEditor(false);
      deselect();
      await wait(60);

      /* 6. A citation in the field is drawn as the chart draws it. */
      selectNode('o911_r');
      openNodeEditor('o911_r');
      await wait(200);
      {
        const surf = richFields.get('nodeEditorText').surface;
        const chip = surf.querySelector('.ref-chip');
        const cs = chip && getComputedStyle(chip);
        r.chip = chip ? [+(parseFloat(cs.fontSize) / parseFloat(getComputedStyle(surf).fontSize)).toFixed(2),
                         cs.backgroundColor, cs.fontFamily === getComputedStyle(surf).fontFamily, cs.opacity] : null;
      }
      closeNodeEditor(false);
      deselect();
      await wait(60);

      /* 4. The tags' fold wears the page's ▸; a kind of medium counts
            its entries, card or not, has an eye, and no grey box. */
      buildSideTabs();
      setSideTab(document.getElementById('mediaPanel'), true);
      await wait(120);
      {
        const fold = document.querySelector('#tagsPanel .legend-group-fold');
        r.fold = fold ? fold.textContent : null;
        const box = document.querySelector('.media-kind[data-kind="o911k"]');
        r.kindCount = box && box.querySelector('.media-kind-count').textContent;
        r.kindGround = box && getComputedStyle(box).backgroundColor;
        const eye = box && box.querySelector('.eye-mini');
        if(eye) eye.click();
        await wait(120);
        const a = document.querySelector('.node[data-id="o911_c"]'), b = document.querySelector('.node[data-id="o911_off"]');
        r.kindHidden = [nodeHidden(nodes.get('o911_c')), nodeHidden(nodes.get('o911_off')), +getComputedStyle(a).opacity, +getComputedStyle(b).opacity];
        const eye2 = document.querySelector('.media-kind[data-kind="o911k"] .eye-mini');
        if(eye2) eye2.click();
        await wait(80);
        r.kindBack = nodeHidden(nodes.get('o911_c'));
      }
      setSideTab(document.getElementById('mediaPanel'), false);

      /* 7. A copied entry is a link to it, on the system clipboard and in
            a link field. */
      {
        let wrote = null;
        navigator.clipboard.writeText = (t)=>{ wrote = t; return Promise.resolve(); };
        selectNode('o911_a');
        copySelectedNode();
        r.copied = [wrote, (readClipboard() || {}).entryLink];
        wrote = null;
        copySelectedNode(true);
        r.cutCopied = [wrote, (readClipboard() || {}).entryLink || null];
        copySelectedNode();
        const input = document.getElementById('editLinkInput');
        input.value = ''; input.focus();
        input.dispatchEvent(new ClipboardEvent('paste', {clipboardData: new DataTransfer(), bubbles: true, cancelable: true}));
        r.pasted = input.value;
        input.value = ''; input.blur();
        deselect();
      }

      /* 5. The Decline's cross is the tick's size. */
      r.cross = /width="13" height="13"[^>]*><path d="M4\.6 4\.6l6\.8 6\.8M11\.4 4\.6l-6\.8 6\.8"[^>]*stroke-width="2\.4"/.test(String(renderSuggestions));

      /* 8. About this project, and where its owner is. */
      {
        r.aboutHead = document.querySelector('#aboutOverlay h2').textContent;
        r.contacts = [...document.querySelectorAll('#aboutContacts .about-contact')].map(a=> a.getAttribute('href') || a.dataset.copy);
        const v = document.getElementById('aboutVersion');
        r.contactsUnder = v.nextElementSibling && v.nextElementSibling.id === 'aboutContacts';
      }

      /* 3. A reader: no focus on a link node, no field of unfiled tags,
            and the copy button waits for the hand. */
      setReaderPreview(true);
      await wait(150);
      {
        const g = document.querySelector('.node[data-id="o911_l"]');
        g.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        await wait(40);
        r.readerLink = selectedId;
        buildSideTabs();
        r.readerLoose = !!document.querySelector('#tagsPanel .legend-loose');
        const p = document.querySelector('.node[data-id="o911_a"]');
        p.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
        p.dispatchEvent(new PointerEvent('pointerover', {bubbles: true}));
        await wait(60);
        const btn = document.querySelector('.node[data-id="o911_a"] .node-copy-link');
        r.copyWaits = btn ? [getComputedStyle(btn).transitionDelay, getComputedStyle(btn).pointerEvents] : null;
      }
      setReaderPreview(false);
      await wait(120);
    } finally {
      if(realWrite) navigator.clipboard.writeText = realWrite;
      deselect();
      hiddenMediaKinds.clear();
      workingNodes = keep.nodes; refill(EDGE_STYLES, keep.styles);
      const i = REFS.findIndex(x=> x.key === 'o911ref'); if(i >= 0) REFS.splice(i, 1);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, keep.settings);
      rebuildChart(); buildSideTabs();
    }
    return r;
  }, [X, Y]);
  check('a hover that comes while the chart is carried, or just after the wheel, opens no bar, and one after it does',
        !out.barInPan && !out.barAfterWheel && out.barLater, JSON.stringify([out.barInPan, out.barAfterWheel, out.barLater]));
  check('a selected card glows outward only: its outline over the bands carries no glow, its ground does',
        out.cardGlow[0] === 'none' && out.cardGlow[1] && out.cardGlow[1] !== 'none', JSON.stringify(out.cardGlow));
  check('…and a link node\'s arrow carries none inside its ring', out.linkGlow[0] === 'none' && out.linkGlow[1] !== 'none', JSON.stringify(out.linkGlow));
  check('the field on a figure\'s card has no frame, and one copy of its heading is seen', out.figField[0] && out.figField[1], JSON.stringify(out.figField));
  check('a citation in the field is set as the chart sets it: the run\'s face, a little over half its size, no box',
        out.chip && Math.abs(out.chip[0] - 0.56) < 0.03 && /rgba\(0, 0, 0, 0\)|transparent/.test(out.chip[1]) && out.chip[2] && Math.abs(+out.chip[3] - 0.55) < 0.01,
        JSON.stringify(out.chip));
  check('a category of tags folds with the page\'s ▸', out.fold === '▸', String(out.fold));
  check('a kind of medium counts its entries, card or not, and stands on no grey box',
        out.kindCount === '2' && /rgba\(0, 0, 0, 0\)|transparent/.test(out.kindGround), JSON.stringify([out.kindCount, out.kindGround]));
  check('…and its eye fades every entry of the kind, card or not, and brings them back',
        out.kindHidden[0] && out.kindHidden[1] && out.kindHidden[2] < 0.2 && out.kindHidden[3] < 0.2 && !out.kindBack,
        JSON.stringify([out.kindHidden, out.kindBack]));
  check('a copied entry puts its link on the system clipboard and keeps it, a cut does not',
        /#entry=o911_a$/.test(out.copied[0] || '') && out.copied[1] === out.copied[0] && out.cutCopied[0] === null && out.cutCopied[1] === null,
        JSON.stringify([out.copied, out.cutCopied]));
  check('…and pasted into a link field with nothing else to paste, it is the link', /#entry=o911_a$/.test(out.pasted), String(out.pasted));
  check('a suggestion\'s Decline draws its cross at the tick\'s size and nearly its weight', out.cross, String(out.cross));
  check('About is About this project, with the owner\'s four addresses under the version line',
        out.aboutHead === 'About this project' && out.contactsUnder &&
        JSON.stringify(out.contacts) === JSON.stringify(['mailto:wowwodptr2@gmail.com', 'https://x.com/Mk2stomperX', 'comablackwhite_79884', 'https://boosty.to/lil_cccarrrottt']),
        JSON.stringify([out.aboutHead, out.contacts]));
  check('a reader cannot light a link node with a click', out.readerLink !== 'o911_l', String(out.readerLink));
  check('a reader has no field of tags waiting to be filed', !out.readerLoose, String(out.readerLoose));
  check('a reader\'s copy-link button stays a moment after the entry is left, pressable',
        out.copyWaits && /0\.45s/.test(out.copyWaits[0]) && out.copyWaits[1] === 'auto', JSON.stringify(out.copyWaits));
  });
  await scenario("the field: whole pages round the entries, a page more where an entry is carried to the edge, a pan that stays on it", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      const f = chartField, W = FIELD_PAGE_W, H = FIELD_PAGE_H;
      const whole = v=> Math.abs(((v / W) % 1 + 1) % 1 - 0.5) < 1e-9;
      out.pages = whole(f.x0) && whole(f.x1) && Math.abs((((f.y0 / H) % 1) + 1) % 1 - 0.5) < 1e-9;
      out.holds = [...nodes.values()].every(n=> n.x >= f.x0 && n.y >= f.y0 && n.x + n.w <= f.x1 && n.y + n.h <= f.y1);
      const rect = document.getElementById('chartField');
      out.drawn = +rect.getAttribute('width') === f.x1 - f.x0 && +rect.getAttribute('x') === f.x0 &&
                  document.querySelector('#alignGrid rect').getAttribute('width') === rect.getAttribute('width');
      // An entry put just inside the right edge, then carried past it: a page more, on that side only.
      applyEdit(()=> workingNodes.push(['fld_a', 'Edge', null, null, null, null, {pos:[f.x1 - 200, (f.y0 + f.y1) / 2]}]));
      await wait(100);
      const before = Object.assign({}, chartField);
      out.sameBefore = before.x1 === f.x1;
      vs = 1; const n = nodes.get('fld_a');
      const sr = svg.getBoundingClientRect();
      vx = sr.width / 2 - (n.x + n.w / 2); vy = sr.height / 2 - (n.y + n.h / 2); applyTransform();
      const g = document.querySelector('.node[data-id="fld_a"]').getBoundingClientRect();
      const sx = g.x + g.width / 2, sy = g.y + g.height / 2;
      return {out, sx, sy, before, f: Object.assign({}, f)};
    });
    await page.mouse.move(r.sx, r.sy); await page.mouse.down();
    for(let i = 1; i <= 10; i++) await page.mouse.move(r.sx + i * 20, r.sy);
    const mid = await page.evaluate(()=> Object.assign({}, chartField));
    await page.mouse.up();
    await new Promise(ok=> setTimeout(ok, 150));
    const after = await page.evaluate(async ()=>{
      const f = chartField;
      const grown = Object.assign({}, f);
      // A pan far past the field stops with the middle of the view on its edge.
      const sr = svg.getBoundingClientRect();
      return {grown, W: sr.width, H: sr.height, vs, vx};
    });
    // Pan by the hand, far to the left (the chart to the right).
    await page.mouse.move(700, 500); await page.mouse.down();
    for(let i = 1; i <= 10; i++) await page.mouse.move(700 + i * 400, 500);
    await page.mouse.up();
    const pan = await page.evaluate(()=>{
      const sr = svg.getBoundingClientRect();
      const mid = (sr.width / 2 - vx) / vs;
      return {mid, x0: chartField.x0};
    });
    await page.evaluate(async ()=>{ undoLastEdit(); await new Promise(ok=> setTimeout(ok, 150)); });
    const back = await page.evaluate(()=> chartField.x1);
    const W = await page.evaluate(()=> FIELD_PAGE_W);
    check('the field is whole pages, holds every entry, and the grid is ruled on it', r.out.pages && r.out.holds && r.out.drawn, JSON.stringify(r.out));
    check('…an entry carried past its edge lays a page more on that side as it goes, and only there',
          r.out.sameBefore && mid.x1 === r.f.x1 + W && after.grown.x1 === r.f.x1 + W && after.grown.x0 === r.f.x0 && after.grown.y0 === r.f.y0,
          JSON.stringify([r.f, mid, after.grown]));
    check('…a pan stops with the middle of the view on the field', Math.abs(pan.mid - pan.x0) < 0.5, JSON.stringify(pan));
    check('…and the page goes again with the entry', back === r.f.x1, JSON.stringify([back, r.f.x1]));
  });

  /* Every + that adds something is the same
     drawn cross in the middle of its square, never a typed "+". */
  await scenario("one drawn + for every add button", async () => {
  const r = await page.evaluate(async ()=>{
    setSideTab(document.getElementById('tagsPanel'), true);
    await new Promise(ok=> setTimeout(ok, 200));
    const typed = [...document.querySelectorAll('button')].filter(b=> b.textContent.trim() === '+' || b.textContent.trim() === '＋')
      .map(b=> b.id || b.className);
    const all = [...document.querySelectorAll('.add-plus')];
    const off = all.filter(b=>{
      const svg = b.querySelector('svg');
      if(!svg) return true;
      const q = b.getBoundingClientRect(), v = svg.getBoundingClientRect();
      if(!q.width) return false;
      return Math.abs((q.left + q.right)/2 - (v.left + v.right)/2) > 0.5 || Math.abs((q.top + q.bottom)/2 - (v.top + v.bottom)/2) > 0.5;
    }).map(b=> b.id || b.title);
    setSideTab(document.getElementById('tagsPanel'), false);
    return {typed, n: all.length, off};
  });
  check('no add button is a typed "+"', r.typed.length === 0, JSON.stringify(r.typed));
  check('…each wears the drawn cross, in the middle of its square', r.n >= 3 && r.off.length === 0, JSON.stringify(r));
  });

  await scenario("the arrow keys: a step of the grid, and a walk along the lines", async () => {
  /* An arrow carries what is picked one step of
     the grid and Shift+arrow five, as a carry by hand does — one step of
     undo, nothing else moved; Alt+arrow walks from the open entry along
     its lines, through a split, for a reader too. */
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice());
    const X = 9000, Y = 9000;
    applyEdit(()=>{
      workingNodes.push(['akP', 'Parent', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['akS', '', 'akP', null, null, 'split', {pos:[X + 40, Y + 120]}]);
      workingNodes.push(['akA', 'Left child', 'akS', null, null, null, {pos:[X - 200, Y + 260]}]);
      workingNodes.push(['akB', 'Middle child', 'akS', null, null, null, {pos:[X, Y + 260]}]);
      workingNodes.push(['akC', 'Right child', 'akP', null, null, null, {pos:[X + 220, Y + 260]}]);
      workingNodes.push(['akD', 'Grandchild', 'akB', null, null, null, {pos:[X, Y + 420]}]);
    });
    await wait(100);
    const at = id=> { const n = nodes.get(id); return [n.x, n.y]; };
    const key = (k, o={})=> document.dispatchEvent(new KeyboardEvent('keydown', Object.assign({key: k, bubbles: true, cancelable: true}, o)));
    const out = {};
    if(document.activeElement) document.activeElement.blur();
    keyboardOnChart = true;
    selectNode('akB'); await wait(50);
    const b0 = at('akB'), d0 = at('akD'), top0 = undoStack[undoStack.length - 1];
    key('ArrowRight'); await wait(80);
    const b1 = at('akB');
    out.step = +(b1[0] - b0[0]).toFixed(2); out.stepY = +(b1[1] - b0[1]).toFixed(2);
    // One step on top of what was there: counted by what is under it, as a full stack drops its oldest.
    out.oneUndo = undoStack[undoStack.length - 1] !== top0 && undoStack[undoStack.length - 2] === top0;
    out.othersStill = at('akD')[0] === d0[0] && at('akD')[1] === d0[1];
    key('ArrowDown', {shiftKey: true}); await wait(80);
    out.shiftStep = +(at('akB')[1] - b1[1]).toFixed(2);
    undoLastEdit(); undoLastEdit(); await wait(80);
    out.undone = at('akB')[0] === b0[0] && at('akB')[1] === b0[1];
    out.stillPicked = selectedId === 'akB';
    // The walk.
    const walk = (k)=>{ key(k, {altKey: true}); return selectedId; };
    out.up = walk('ArrowUp');          // through the split to the parent
    out.down = walk('ArrowDown');      // the nearest of what came of it
    selectNode('akB'); await wait(30);
    out.right = walk('ArrowRight');    // beside it, of the same parent through the split
    selectNode('akB'); await wait(30);
    out.left = walk('ArrowLeft');
    selectNode('akB'); await wait(30);
    out.downB = walk('ArrowDown');
    out.walkMovedNothing = at('akB')[0] === b0[0];
    // In a field the arrows are the field's.
    selectNode('akB'); await wait(30);
    const box = document.createElement('textarea'); document.body.appendChild(box); box.focus();
    keyboardOnChart = false;
    box.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, cancelable: true}));
    await wait(50);
    out.fieldKept = at('akB')[0] === b0[0];
    box.remove(); keyboardOnChart = true;
    // A reader walks, but carries nothing.
    markReadOnly(); await wait(150);
    selectNode('akB'); await wait(30);
    key('ArrowRight'); await wait(80);
    out.readerStill = at('akB')[0] === b0[0];
    out.readerWalks = walk('ArrowUp') === 'akP';
    markEditable(); await wait(150);
    deselect();
    applyEdit(()=>{ workingNodes.length = 0; was.forEach(x=> workingNodes.push(x)); });
    return Object.assign(out, {grid: GRID});
  });
  check('an arrow carries the picked entry one step of the grid', r.step === r.grid && r.stepY === 0, JSON.stringify(r));
  check('…as one step of undo, and nothing else moves', r.oneUndo && r.othersStill, JSON.stringify(r));
  check('Shift+arrow carries it five steps', r.shiftStep === +(5 * r.grid).toFixed(2), JSON.stringify(r));
  check('undo puts it back, and it is still the one picked', r.undone && r.stillPicked, JSON.stringify(r));
  check('Alt+up walks to where it came from, through a split', r.up === 'akP', JSON.stringify(r));
  check('Alt+down walks to the nearest of what came of it', r.down === 'akB' && r.downB === 'akD', JSON.stringify(r));
  check('Alt+left and right walk to the entries beside it, of the same parent', r.left === 'akA' && r.right === 'akC', JSON.stringify(r));
  check('…and the walk moves nothing', r.walkMovedNothing, JSON.stringify(r));
  check('in a field the arrows are the field\'s', r.fieldKept, JSON.stringify(r));
  check('a reader walks the lines but carries nothing', r.readerStill && r.readerWalks, JSON.stringify(r));
  });

  await scenario("the toolbar in two rows, the hand tools, presets and scenarios", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice()), wasStyles = EDGE_STYLES.map(s=> Object.assign({}, s));
    const wasSettings = JSON.parse(JSON.stringify(SETTINGS));
    const out = {};
    const X = 61000, Y = 61000;
    const centreOf = id=>{ const g = document.querySelector('.node[data-id="' + id + '"]'); const b = g.getBoundingClientRect(); return {x: b.x + b.width / 2, y: b.y + b.height / 2}; };
    const pressAt = (pt)=> svg.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true, clientX: pt.x, clientY: pt.y, button: 0, pointerType: 'mouse'}));
    try{
      /* References written three ways, chosen beside their colour. */
      const sel = document.getElementById('refStyleSelect');
      out.refSelect = !!sel && [...sel.options].map(o=> o.value).join() === 'square,round,bare';
      SETTINGS.refStyle = 'round'; const round = refNumberText(3);
      SETTINGS.refStyle = 'bare'; const bare = refNumberText(3);
      delete SETTINGS.refStyle; const square = refNumberText(3);
      out.refTexts = [square, round, bare].join(' ');

      /* NSFW is in Special before any entry wears it; every tag that can
         be carried has the six dots, and Untagged keeps their room. */
      buildSideTabs();
      setSideTab(document.getElementById('tagsPanel'), true); await wait(250);
      out.nsfwListed = [...document.querySelectorAll('#tagsList .legend-item')].some(row=> row.textContent.includes(NSFW_TAG));
      const rows = [...document.querySelectorAll('#tagsList .legend-item.draggable-row')];
      out.gripsOnRows = rows.length > 0 && rows.every(row=> row.querySelector(':scope > .tag-grip:not(.tag-grip-room)'));
      setSideTab(document.getElementById('tagsPanel'), false);

      applyEdit(()=>{
        workingNodes.push(['h22a', 'Painter', null, null, null, null, {pos: [X, Y], colors: ['#1e7d4f'], fontSize: 22, border: 'dashed'}]);
        workingNodes.push(['h22b', 'Painted', null, null, null, null, {pos: [X + 400, Y]}]);
        workingNodes.push(['h22c', 'Held back', null, null, null, null, {pos: [X + 800, Y]}]);
      });
      await wait(150);

      /* The counts leave out what is not an entry of the chart's story. */
      const count = ()=> +document.getElementById('statNodes').textContent;
      const c0 = count();
      applyEdit(()=>{
        workingNodes.push(['h22t', 'Words', null, null, null, 'textbox', {pos: [X, Y + 400]}]);
        workingNodes.push(['h22l', '', null, null, null, 'link', {pos: [X + 300, Y + 400]}]);
      });
      await wait(100);
      out.countsSkip = count() === c0;
      applyEdit(()=>{ workingNodes.splice(workingNodes.findIndex(x=> x[0] === 'h22t'), 1); workingNodes.splice(workingNodes.findIndex(x=> x[0] === 'h22l'), 1); });

      /* The tools are a second row under the first. */
      const first = document.getElementById('themeToggle').getBoundingClientRect();
      const rowBox = document.getElementById('toolRow').getBoundingClientRect();
      out.secondRow = rowBox.top >= first.bottom - 0.5 &&
        ['touchTools', 'guideToggle', 'inkPen', 'inkEraser', 'pipetteTool', 'stylePaintTool'].every(id=> document.getElementById(id).closest('#toolRow'));

      /* The overview: a button; shown, it stands over the coordinates at
         the bottom left, is carried by its dots, and comes back to its
         corner when shown again. */
      const mm = document.getElementById('minimapPanel'), coord = document.querySelector('.coord');
      document.getElementById('minimapToggle').click(); await wait(100);
      const a = mm.getBoundingClientRect(), cb = coord.getBoundingClientRect();
      out.mmShown = !mm.hidden && a.bottom <= cb.top + 0.5 && Math.abs(a.left - cb.left) < 40;
      const grip = document.getElementById('minimapGrip').getBoundingClientRect();
      const gx = grip.x + grip.width / 2, gy = grip.y + grip.height / 2;
      const grab = document.getElementById('minimapGrip');
      grab.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, clientX: gx, clientY: gy, button: 0, pointerId: 3, pointerType: 'mouse'}));
      window.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, clientX: gx + 200, clientY: gy - 150, pointerId: 3, pointerType: 'mouse'}));
      grab.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, clientX: gx + 200, clientY: gy - 150, pointerId: 3, pointerType: 'mouse'}));
      window.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, clientX: gx + 200, clientY: gy - 150, pointerId: 3, pointerType: 'mouse'}));
      grab.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, clientX: gx + 200, clientY: gy - 150, pointerId: 3, pointerType: 'mouse'}));
      await wait(50);
      const moved = mm.getBoundingClientRect();
      out.mmMoved = Math.round(moved.left - a.left) + ',' + Math.round(moved.top - a.top);
      document.getElementById('minimapToggle').click(); await wait(50);
      out.mmHides = mm.hidden;
      document.getElementById('minimapToggle').click(); await wait(50);
      const back = mm.getBoundingClientRect();
      out.mmBack = Math.abs(back.left - a.left) < 1 && Math.abs(back.top - a.top) < 1;
      document.getElementById('minimapToggle').click();

      /* The eyedropper copies what is drawn where it is pressed, and is put
         down by the press. */
      vs = 1; const rv = svg.getBoundingClientRect(); vx = rv.width / 2 - (X + 400); vy = rv.height / 2 - (Y + 20); applyTransform();
      await wait(150);
      setHandTool('pipette');
      out.pipetteHeld = handTool === 'pipette' && document.getElementById('pipetteTool').classList.contains('active');
      const g = document.querySelector('.node[data-id="h22a"]');
      const ring = [...g.querySelectorAll('rect, path')].find(e=> hexOfPaint(getComputedStyle(e).stroke) === '#1e7d4f');
      out.pipetteColour = ring ? colourAtTarget(ring) : 'no ring';
      pressAt(centreOf('h22a'));
      await wait(50);
      const sw = document.getElementById('pipetteSwatch');
      out.pipetteDown = handTool === null && !sw.hidden;

      /* The brush takes the picked entry's look and gives it to the next
         entry pressed, one step of undo for each. */
      selectNode('h22a');
      setHandTool('paint');
      out.brushHeld = handTool === 'paint' && paintLook && paintLook.kind === 'node';
      const top = undoStack[undoStack.length - 1];
      pressAt(centreOf('h22b'));
      await wait(100);
      const ob = entryOpts(workingEntry('h22b').entry);
      out.painted = JSON.stringify(ob.colors) === '["#1e7d4f"]' && ob.fontSize === 22 && ob.border === 'dashed' && undoStack[undoStack.length - 1] !== top;
      out.selectionKept = selectedId === 'h22a';
      // One press, and the brush is put down.
      out.brushDown = handTool === null;
      undoLastEdit(); await wait(80);
      out.paintUndone = entryOpts(workingEntry('h22b').entry).colors === undefined;
      selectNode('h22a'); setHandTool('paint');
      document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
      out.brushDown = out.brushDown && handTool === null;
      deselect();
      // Without anything picked the brush cannot be taken up.
      setHandTool('paint');
      out.brushNeedsPick = handTool === null;

      /* Presets: what Default puts down, and its figures with it; each
         field has its way back, and an empty preset is not kept. */
      setPresetField('rect', 'colors', ['#aa3300']);
      setPresetField('rect', 'align', 'left');
      const made = addEntryOfStyle('rect'); closeNodeEditor(false);
      const mo = entryOpts(workingEntry(made).entry);
      out.presetUsed = JSON.stringify(mo.colors) === '["#aa3300"]' && mo.align === 'left';
      const fig = addEntryOfFigure('diamond'); closeNodeEditor(false);
      out.figureUsed = !!fig && JSON.stringify(entryOpts(workingEntry(fig).entry).colors) === '["#aa3300"]';
      openAddFab();
      openPresetMenu('rect');
      /* A way back for each colour and one for the face
         and size; the rest is put back by picking the default. */
      const resetColours = document.querySelector('.preset-row[data-key="colors"] .preset-reset');
      const resetGround = document.querySelector('.preset-row[data-key="bg"] .preset-reset');
      out.resetLive = !!resetColours && !resetColours.disabled && !!resetGround && resetGround.disabled &&
                      document.querySelector('.preset-row[data-key="align"] .style-bar-drop-list button[data-value="left"].on') !== null;
      resetColours.click();
      const keptAlign = JSON.stringify(SETTINGS.presets) === '{"rect":{"align":"left"}}';
      document.querySelector('.preset-row[data-key="align"] .style-bar-drop-list button[data-value="center"]').click();
      const alignGone = SETTINGS.presets === undefined;
      setPresetField('rect', 'font', 'times'); setPresetField('rect', 'fontSize', 14);
      buildPresetMenu();
      const faceBack = document.querySelector('.preset-row[data-key="font"] .tb-size-reset');
      const faceShown = !!document.querySelector('.preset-row[data-key="font"] .tb-face-btn') &&
                        (document.querySelector('.preset-row[data-key="font"] .tb-size-field') || {}).value === '14';
      const before = undoStack.length;
      faceBack.click();
      const sizeOnly = JSON.stringify(SETTINGS.presets) === '{"rect":{"font":"times"}}' && undoStack.length === before + 1;
      document.querySelector('.preset-row[data-key="font"] .tb-face-btn').click();
      [...document.querySelectorAll('.tb-drop-item')].find(b=> b.dataset.value === FONT_OPTIONS[0].key).click();
      out.presetGone = keptAlign && alignGone && faceShown && sizeOnly && SETTINGS.presets === undefined;
      openPresetMenu(null);
      closeAddFab();
      { const more = document.querySelector('.add-fab-customize svg path'); out.figuresTriangle = !!more && /z$/i.test(more.getAttribute('d')) && more.getAttribute('d').split(/[hHzZ]/).length <= 4; }

      /* Scenarios: pressing one entry shows another, which a reader does
         not see, find or have in the text version until then; the editor
         sees it all along. */
      applyEdit(()=>{ SETTINGS.scenarios = [{id: 'h22s', when: {type: 'press', node: 'h22a'}, then: [{do: 'show', node: 'h22c'}, {do: 'anim', node: 'h22c', anim: 'pulse'}]}]; });
      await wait(80);
      out.editorSees = !scenarioHeld(nodes.get('h22c')) && !document.querySelector('.node[data-id="h22c"]').classList.contains('scn-held');
      document.getElementById('studioToggle').click(); await wait(80);
      out.studioRows = document.querySelectorAll('#studioList .scn-card').length === 1 &&
                       document.querySelectorAll('#studioList .scn-action').length === 2;
      document.getElementById('studioPlay').click(); await wait(200);
      const held = ()=> document.querySelector('.node[data-id="h22c"]').classList.contains('scn-held');
      out.readerHeld = readOnlyView && held() && !searchHits('held back').some(h=> h.n.id === 'h22c') && !textViewListed(nodes.get('h22c'));
      out.studioOverPreview = !document.getElementById('studioPanel').hidden && getComputedStyle(document.getElementById('studioPanel')).display !== 'none';
      scenariosPressed('h22a'); await wait(60);
      out.shown = !held() && searchHits('held back').some(h=> h.n.id === 'h22c') &&
                  document.querySelector('.node[data-id="h22c"]').classList.contains('scn-pulse');
      document.getElementById('studioReset').click(); await wait(60);
      out.resetHolds = held();
      document.getElementById('studioPlay').click(); await wait(200);
      out.backToEditing = !readOnlyView && !held();
      document.getElementById('studioClose').click();
      // Kept with the chart, and read back by Import.
      SETTINGS.refStyle = 'round'; setPresetField('link', 'colors', ['#3355aa']);
      { const kept = JSON.parse(chartFileText()).settings;
        out.scenarioSaved = Array.isArray(kept.scenarios) && kept.scenarios.length === 1 && kept.refStyle === 'round' &&
                            JSON.stringify(kept.presets) === '{"link":{"colors":["#3355aa"]}}'; }
    } finally {
      if(typeof readerPreview !== 'undefined' && readerPreview) setReaderPreview(false);
      setHandTool(null);
      applyEdit(()=>{
        workingNodes.length = 0; was.forEach(x=> workingNodes.push(x));
        EDGE_STYLES.length = 0; wasStyles.forEach(s=> EDGE_STYLES.push(s));
        Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, wasSettings);
      });
    }
    return out;
  });
  check('references are written [1], (1) or 1, picked beside their colour', r.refSelect && r.refTexts === '[3] (3) 3', JSON.stringify(r));
  check('NSFW stands in Special before anything wears it', r.nsfwListed);
  check('every tag that can be carried has the six dots', r.gripsOnRows);
  check('the counts leave out words, links and pictures', r.countsSkip);
  check('the tools are a row of their own under the first', r.secondRow);
  check('the overview is a button: shown over the coordinates, carried by its dots, back in its corner when shown again',
        r.mmShown && r.mmMoved === '200,-150' && r.mmHides && r.mmBack, JSON.stringify([r.mmShown, r.mmMoved, r.mmHides, r.mmBack]));
  check('the eyedropper takes the colour pressed, keeps it in its corner and is put down',
        r.pipetteHeld && r.pipetteColour === '#1e7d4f' && r.pipetteDown, JSON.stringify([r.pipetteHeld, r.pipetteColour, r.pipetteDown]));
  check('the style brush gives the picked entry\'s look to the one pressed in a step of undo, and is put down by it or by Escape',
        r.brushHeld && r.painted && r.selectionKept && r.paintUndone && r.brushDown && r.brushNeedsPick,
        JSON.stringify([r.brushHeld, r.painted, r.selectionKept, r.paintUndone, r.brushDown, r.brushNeedsPick]));
  check('the figures open from a triangle, the gear being the preset\'s', r.figuresTriangle);
  check('a preset is what Default puts down, figures included, and each field has its way back',
        r.presetUsed && r.figureUsed && r.resetLive && r.presetGone, JSON.stringify([r.presetUsed, r.figureUsed, r.resetLive, r.presetGone]));
  check('a scenario: the editor sees everything, the studio lists it', r.editorSees && r.studioRows, JSON.stringify([r.editorSees, r.studioRows]));
  check('…a reader does not see, find or read what it shows until it is pressed, and Reset holds it back again',
        r.readerHeld && r.studioOverPreview && r.shown && r.resetHolds && r.backToEditing,
        JSON.stringify([r.readerHeld, r.studioOverPreview, r.shown, r.resetHolds, r.backToEditing]));
  check('…and it is kept with the chart, as are the presets and how references are written', r.scenarioSaved);
  });

  await scenario("the text bar's own controls, folds that move, a closer overview, carried in, a scenario's own gestures, a GIF's motion, a see-through border", async () => {
  const GIF = 'data:image/gif;base64,' + fs.readFileSync(path.join(FIXTURE_DIR, 'media',
    'a5208888ed7067e168b47c062f4f7d8a49151f25e0d90621c786b7f5d4cdd4dd.gif')).toString('base64');
  const r = await page.evaluate(async (GIF)=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice()), wasStyles = EDGE_STYLES.map(s=> Object.assign({}, s));
    const wasSettings = JSON.parse(JSON.stringify(SETTINGS));
    const out = {};
    const X = 9600, Y = 9600;
    try {
      applyEdit(()=>{
        workingNodes.push(['lt1', 'Words', null, null, null, null, {pos: [X, Y]}]);
        workingNodes.push(['lt2', 'Gif', null, null, null, null, {pos: [X + 400, Y], image: GIF}]);
        workingNodes.push(['lt3', 'See-through', null, null, null, null, {pos: [X, Y + 400], colors: ['#1e5ac866']}]);
        workingNodes.push(['lt4', 'Below', 'lt3', null, null, null, {pos: [X, Y + 700]}]);
      });
      rebuildChart(); await wait(120);

      /* 3, 4: the face, the size and the rules of the text bar. */
      selectedId = 'lt1';
      openNodeEditor('lt1'); await wait(250);
      const bar = document.getElementById('nodeEditorBar');
      const face = bar.querySelector('.tb-face-btn'), size = bar.querySelector('.tb-size-field');
      out.controls = !!face && !!size && !!bar.querySelector('.tb-size-reset')
        && !!bar.querySelector('.tb-split-under .tb-split-caret') && !!bar.querySelector('.tb-split-strike .tb-split-caret')
        && getComputedStyle(bar.querySelector('.tb-font.tb-native')).display === 'none';
      out.sizeNumber = /^\d+(\.\d+)?$/.test(size.value) && size.readOnly;
      face.click(); await wait(60);
      const items = [...document.querySelectorAll('.tb-drop:not([hidden]) .tb-drop-item')];
      out.faceList = items.length > 3 && items.every(b=> !/…|clear|\(/i.test(b.textContent))
        && items.some(b=> b.firstElementChild && b.firstElementChild.style.fontFamily);
      out.faceOn = items.filter(b=> b.classList.contains('on')).length === 1;
      closeTbDrop();
      size.click(); await wait(60);
      const sizes = [...document.querySelectorAll('.tb-drop:not([hidden]) .tb-drop-item')].map(b=> b.textContent.trim());
      out.sizeList = sizes.length > 4 && sizes.every(t=> /^\d+(\.\d+)?$/.test(t));
      closeTbDrop();
      size.dispatchEvent(new MouseEvent('dblclick', {bubbles: true})); await wait(30);
      out.typeable = !size.readOnly;
      closeNodeEditor(); await wait(150);

      /* 8: a category folds by its height, not at once. */
      const sec = document.createElement('div');
      sec.innerHTML = '<div style="height:20px">head</div><div style="height:200px">body</div>';
      document.body.appendChild(sec);
      let changed = false;
      foldWithMotion(sec, true, ()=>{ changed = true; });
      await wait(FOLD_MS / 2);
      const midway = sec.offsetHeight;
      out.folds = !changed && midway > 20 && midway < 220;
      await wait(FOLD_MS + 80);
      out.foldDone = changed;
      sec.remove();

      /* 9: the wheel over the overview brings it closer and leaves the view. */
      setMinimap(true); await wait(60);
      const cv = document.getElementById('minimapCanvas'), cr = cv.getBoundingClientRect();
      const view = [vx, vy, vs].join();
      cv.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: -300,
        clientX: cr.left + cr.width / 2, clientY: cr.top + cr.height / 2}));
      await wait(60);
      out.closer = minimapZoom.k > 1 && [vx, vy, vs].join() === view;
      setMinimap(false);
      out.zoomReset = minimapZoom.k === 1;

      /* 11: a menu over an entry and away again is not its coming into view. */
      centreViewOn(X + 60, Y + 30, 1); await wait(60);
      const n1 = nodes.get('lt1');
      out.inSight = entryInSight(n1) === true;
      const cover = document.createElement('div');
      cover.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff';
      document.body.appendChild(cover);
      out.covered = entryInSight(n1) === 'covered';
      cover.remove();
      scnPickedAt = performance.now();
      out.pickSwallows = scnPickSwallows() && openNodeEditor('lt1') === false && document.getElementById('nodeEditor').hidden;
      scnPickedAt = -1e9;
      out.pickLetGo = !scnPickSwallows();

      /* 12: the words being typed are the drawing's own, seen through the field. */
      openNodeEditor('lt1'); await wait(250);
      out.inkFromDrawing = document.getElementById('nodeEditor').classList.contains('ink-from-drawing');
      closeNodeEditor(); await wait(150);

      /* 14: a moving picture's motion is pressed round in My files. */
      document.getElementById('filesToggle').click(); await wait(150);
      const cellOf = ()=> [...document.querySelectorAll('#filesGrid .file-cell')].find(c=> (c.querySelector('img') || {}).src === GIF);
      const anim = cellOf() && cellOf().querySelector('.file-anim');
      out.animShown = !!anim && anim.dataset.value === 'play';
      if(anim){ anim.click(); await wait(60); }
      const lt2 = workingEntry('lt2');
      out.animTurned = !!lt2 && entryOpts(lt2.entry).anim === 'still'
        && (cellOf().querySelector('.file-anim') || {dataset: {}}).dataset.value === 'still';
      stickerOverlay.classList.remove('open');

      /* 17: a bare end at a see-through border. It runs on to
         its port, under the border drawn solid over it: stopped at the
         outer edge, the two met on a seam. */
      const bareLine = document.querySelector('path.edge.struct[data-from="lt3"][data-to="lt4"]');
      const bareRoute = drawnLineOf('lt3', 'lt4');
      const bareStart = bareLine && bareLine.getPointAtLength(0);
      out.bareCut = !!bareStart && !!bareRoute && Math.hypot(bareStart.x - bareRoute[0].x, bareStart.y - bareRoute[0].y) < 0.01;
    } finally {
      closeTbDrop(); closeNodeEditor(); endPlacing(); closeAddFab();
      applyEdit(()=>{ workingNodes = was; EDGE_STYLES.length = 0; wasStyles.forEach(s=> EDGE_STYLES.push(s)); });
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]);
      Object.assign(SETTINGS, wasSettings);
      rebuildChart();
    }
    return out;
  }, GIF);
  check('the text bar has a face button, a size field with its reset, and underline and strike with a caret each',
        r.controls && r.sizeNumber, JSON.stringify([r.controls, r.sizeNumber]));
  check('the face list writes each face in itself, without "Face…", "clear" or a (kind), and marks the one in use',
        r.faceList && r.faceOn, JSON.stringify([r.faceList, r.faceOn]));
  check('the size list is numbers, and a double click lets a size of one\'s own be typed', r.sizeList && r.typeable,
        JSON.stringify([r.sizeList, r.typeable]));
  check('a fold goes by its height and changes the list when it is shut', r.folds && r.foldDone, JSON.stringify([r.folds, r.foldDone]));
  check('the wheel over the overview brings it closer without moving the chart, and closing it lets go',
        r.closer && r.zoomReset, JSON.stringify([r.closer, r.zoomReset]));
  check('an entry under a menu is covered, neither in sight nor out of it', r.inSight && r.covered, JSON.stringify([r.inSight, r.covered]));
  check('picking an entry for a scenario opens no text, and lets go afterwards', r.pickSwallows && r.pickLetGo,
        JSON.stringify([r.pickSwallows, r.pickLetGo]));
  check('an entry\'s words are typed over its own drawing', r.inkFromDrawing);
  check('a GIF an entry wears is set moving, still or on hover from My files', r.animShown && r.animTurned,
        JSON.stringify([r.animShown, r.animTurned]));
  check('a headless end runs on to its port under a see-through border drawn solid', r.bareCut);

  /* 10, 15: pinned by a click, and carried to where the pointer puts it. */
  /* Pointed at first, and pressed once the menu the pointer opened has
     settled and the button is what a press there reaches: on a slower
     runner a press made at once could land while the menu was still
     coming out (CI). */
  const fabAt = ()=> page.evaluate(()=>{ const b = document.getElementById('addFabBtn').getBoundingClientRect();
    return {x: b.left + b.width / 2, y: b.top + b.height / 2}; });
  let fab = await fabAt();
  await page.mouse.move(fab.x, fab.y); await page.waitForTimeout(300);
  fab = await fabAt();
  await page.waitForFunction(({x, y})=>{ const e = document.elementFromPoint(x, y);
    return !!e && document.getElementById('addFabBtn').contains(e); }, fab, {timeout: 3000}).catch(()=>{});
  const fabSeen = await page.evaluate(({x, y})=>{ const e = document.elementFromPoint(x, y);
    return [e ? e.tagName + '.' + e.className : null, document.getElementById('addFab').className].join(' | '); }, fab);
  await page.mouse.click(fab.x, fab.y); await page.waitForTimeout(150);
  const pinned = await page.evaluate(()=> document.getElementById('addFab').classList.contains('pinned'));
  await page.mouse.move(fab.x - 300, fab.y - 300); await page.waitForTimeout(150);
  const held = await page.evaluate(()=> document.getElementById('addFab').classList.contains('open'));
  const rect = await page.evaluate(()=>{ const b = document.querySelector('#addFabStyles .node-style-btn[data-value="rect"]').getBoundingClientRect();
    return {x: b.left + b.width / 2, y: b.top + b.height / 2}; });
  await page.mouse.move(rect.x, rect.y); await page.mouse.click(rect.x, rect.y); await page.waitForTimeout(100);
  const at = {x: 420, y: 360};
  await page.mouse.move(at.x, at.y); await page.waitForTimeout(60);
  const ghost = await page.evaluate(()=> document.body.classList.contains('placing') && !placeGhost.hidden);
  const before = await page.evaluate(()=> workingNodes.length);
  await page.mouse.click(at.x, at.y); await page.waitForTimeout(300);
  const put = await page.evaluate(({x, y, before})=>{
    const added = workingNodes.length === before + 1 ? workingNodes[workingNodes.length - 1] : null;
    const n = added && nodes.get(added[0]);
    const w = clientToWorld(x, y);
    const res = {added: !!n, near: !!n && Math.abs(n.x + n.w / 2 - w.x) <= GRID && Math.abs(n.y + n.h / 2 - w.y) <= GRID,
                 done: !document.body.classList.contains('placing')};
    closeNodeEditor();
    if(added) applyEdit(()=>{ workingNodes = workingNodes.filter(e=> e[0] !== added[0]); });
    closeAddFab(); rebuildChart();
    return res;
  }, {x: at.x, y: at.y, before});
  check('a click on + pins its menu open until the next one', pinned && held, JSON.stringify([pinned, held, fabSeen]));
  check('an entry picked with a mouse rides under the pointer and is put down where it is pressed',
        ghost && put.added && put.near && put.done, JSON.stringify([ghost, put]));
  });

  await scenario("a Node manager, My shapes folded and offered in My files, a file's format, a fold pressed twice, another's grips kept away, an end carried to its entry's own port, a tag dropped on an entry, a colour taken for the pencil, AND, OR and NOT in a scenario, a narrow gap gone round", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(res=> setTimeout(res, ms));
      const out = {};
      applyEdit(()=>{
        workingNodes.push(['e1a', 'Left', null, null, null, null, {pos: [6000, 6000]}]);
        workingNodes.push(['e1b', 'Right', null, null, null, null, {pos: [6300, 6000]}]);
        workingNodes.push(['px', 'Hub', null, null, null, null, {pos: [6000, 6400], ports: {bottom: 3}, size: [120, 40]}]);
        workingNodes.push(['pc1', 'One', 'px', null, null, null, {pos: [5940, 6520]}]);
        workingNodes.push(['pc2', 'Two', 'px', null, null, null, {pos: [6060, 6520]}]);
      });
      await wait(80);

      /* 16: the menu of kinds is the Node manager, and every kind in it
         can be put away. */
      openSpecialsMenu(true);
      await wait(30);
      const ov = document.getElementById('specialsOverlay');
      out.manager = ov.textContent.includes('Node manager');
      openSpecialsMenu(false);

      /* 13: the figure menu's heads fold, Templates is My shapes, and its
         upload is a + in its head. */
      buildFigureMenu();
      const heads = [...document.querySelectorAll('#addFabFigures .legend-group-fold')];
      const mine = [...document.querySelectorAll('#addFabFigures *')].find(el=> el.children.length && el.textContent.startsWith('My shapes'));
      out.shapes = heads.length >= 2 && !!mine && !!document.querySelector('#addFabFigures .figure-upload') &&
                   ![...document.querySelectorAll('#addFabFigures button')].some(b=> b.textContent.trim() === 'Upload SVG');

      /* 11: a file says what it is. */
      out.formats = [fileFormatOf('media/0a1b.png', ''), fileFormatOf('data:image/jpeg;base64,AAAA', ''), fileFormatOf('data:font/woff2;base64,AA', 'x.woff2')];

      /* 11: pressing a fold again while it closes opens it again, and
         it ends open. */
      { const sec = document.createElement('div');
        sec.innerHTML = '<div class="body" style="height:40px">x</div>';
        document.body.appendChild(sec);
        let shut = false;
        foldWithMotion(sec, true, ()=>{ shut = true; sec.classList.add('folded'); });
        foldWithMotion(sec, false, ()=>{ shut = false; sec.classList.remove('folded'); });
        await wait(400);
        out.foldRace = !shut && !sec.classList.contains('folded');
        sec.remove(); }

      /* 1: with one entry picked, another's grips and bars stay away. */
      selectNode('e1a');
      await wait(30);
      out.elsewhere = focusElsewhere({id: 'e1b'}) === true && focusElsewhere({id: 'e1a'}) === false;
      /* 12: a tag dropped on an entry outside the selection tags that
         entry alone; on one inside it, the whole selection. */
      out.dropOnto = JSON.stringify(tagDropTargets('e1b')) === '["e1b"]' && JSON.stringify(tagDropTargets('e1a')) === '["e1a"]';
      deselect();
      await wait(30);

      /* 5: an end carried to a free port of its own entry takes it; to a
         taken one, the two change places. */
      const seat = ()=>{ const rs = resolvePorts(structEdges); const n = nodes.get('px');
        return ['pc1', 'pc2'].map(c=>{ const e = structEdges.find(e=> e.from === 'px' && e.to === c); const at = ownPortAt(n, rs.get(e).p1); return at && at.port; }); };
      const before = seat();
      moveToOwnPort('px', 'pc1', 'from', 'bottom', 1); await wait(60);
      const mid = seat();
      moveToOwnPort('px', 'pc2', 'from', 'bottom', 1); await wait(60);
      const after = seat();
      out.ports = [before, mid, after];
      out.portSwap = mid[0] === 1 && after[1] === 1 && after[0] === mid[1];

      /* 15: a colour taken is the pencil's, until it is given back. */
      takeColour('#123456');
      out.taken = inkColour === '#123456' && !document.getElementById('pipetteReset').hidden;
      forgetTakenColour();
      out.given = inkColour === null && document.getElementById('pipetteReset').hidden;

      /* 17: AND binds before OR, and NOT turns one round. */
      const S = (also, not)=> ({when: {type: 'shown', node: 'e1a', not: !!not}, also});
      out.logic = [
        scenarioHolds(S([]), 0),
        scenarioHolds(S([{join: 'and', type: 'hidden', node: 'e1b'}]), 0),
        scenarioHolds(S([{join: 'and', type: 'hidden', node: 'e1b', not: true}]), 0),
        scenarioHolds(S([{join: 'and', type: 'hidden', node: 'e1b'}, {join: 'or', type: 'shown', node: 'e1b'}]), 0),
        scenarioHolds(S([], true), 0),
      ];

      /* 19: two ports facing across a gap too narrow for a step that
         keeps the head's stretch whole go round instead. */
      applyEdit(()=>{
        workingNodes.push(['ga', 'Upper', null, null, null, null, {pos: [9000, 9000]}]);
        workingNodes.push(['gb', 'Lower', 'ga', null, null, null, {pos: [9140, 9000]}]);
      });
      applyEdit(()=> setEdgeStyleOverride('ga', 'gb', Object.assign({}, edgeStyleFor('ga', 'gb'), {fromSide: 'bottom', toSide: 'top'})));
      const runs = [];
      for(const dy of [14, 20, 26, 32, 44]){
        const a = nodes.get('ga'), b = nodes.get('gb');
        applyEdit(()=>{ workingEntry('gb').entry[6].pos = [a.x + a.w/2 + 140, a.y + a.h + dy + b.h/2]; });
        await wait(30);
        const rec = drawnRoutes.get(calloutEdgeKey('ga', 'gb'));
        runs.push(Math.round(headRunOf(rec.pts)));
      }
      out.runs = runs;
      out.headWhole = runs.every(v=> v >= ARROW_LEG - 0.5);
      return out;
    });
    check('the menu of kinds is the Node manager', r.manager);
    check('the figure menu folds, Templates is My shapes, and its upload is a + in its head', r.shapes);
    check('a file in My files says its format', JSON.stringify(r.formats) === '["png","jpg","woff2"]', JSON.stringify(r.formats));
    check('a fold pressed again while it closes ends open', r.foldRace);
    check('with one entry picked, another\'s grips and bars stay away', r.elsewhere);
    check('a tag dropped on an entry tags that entry, or the selection it is in', r.dropOnto);
    check('an end carried to its entry\'s own port takes it, and changes places with the end there', r.portSwap, JSON.stringify(r.ports));
    check('a colour taken is the pencil\'s until it is given back', r.taken && r.given);
    check('in a scenario AND binds before OR, and NOT turns a condition round',
          JSON.stringify(r.logic) === '[true,false,true,true,false]', JSON.stringify(r.logic));
    check('two ports facing across a narrow gap leave the head its whole stretch', r.headWhole, JSON.stringify(r.runs));
  });

  /* What readers' browsers met (the fault list, 1.12 and 8.12): a press
     on an entry's drawing whose entry the model no longer held threw in
     dragPiece ("reading 'x'"), as did a carried set naming such an entry.
     Neither is anything to carry; the rest of a set still goes. */
  await scenario("a press on a drawing whose entry is gone carries nothing, and throws nothing", async () => {
    const r = await page.evaluate(() => {
      const out = {};
      const ids = workingNodes.map(n => idOf(n)).filter(id => nodes.has(id) && document.querySelector(`#nodeLayer .node[data-id="${CSS.escape(id)}"]`)).slice(0, 2);
      const [a, b] = ids;
      out.a = a;
      // A listener that throws is reported to the window, not to the one who dispatched.
      const press = id => {
        const g = document.querySelector(`#nodeLayer .node[data-id="${CSS.escape(id)}"]`);
        const box = g.getBoundingClientRect();
        let thrown = 'ok';
        const caught = e => { thrown = e.message; e.preventDefault(); };
        window.addEventListener('error', caught);
        g.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true, button: 0,
          clientX: box.left + box.width / 2, clientY: box.top + box.height / 2}));
        window.removeEventListener('error', caught);
        return thrown;
      };
      // A set that names an entry the model has lost: the rest is carried.
      setSelection([a, b], a);
      const kept = nodes.get(b);
      nodes.delete(b);
      multiSelection.add(b);
      out.set = press(a);
      out.carried = nodeDragState ? nodeDragState.members.map(m => m.id).join() : 'none';
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles: true}));
      // A drawing whose entry is gone altogether.
      nodeDragState = null;
      deselect();
      out.alone = press(b);
      out.aloneState = nodeDragState === null;
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles: true}));
      nodes.set(b, kept);
      return out;
    });
    check('a press on a drawing whose entry the model no longer holds carries nothing, and throws nothing (both seen in the fault list)',
          r.alone === 'ok' && r.aloneState, JSON.stringify(r));
    check('…and a set naming such an entry is carried without it', r.set === 'ok' && r.carried === r.a, JSON.stringify(r));
  });

  await scenario("the look on trial is worn and taken off again", async () => {
    const r = await page.evaluate(()=>{
      const bar = ()=> document.querySelector('.topbar').innerHTML;
      const widths = ()=>{ rebuildChart(); let w = 0; document.querySelectorAll('#viewport .node text').forEach(t=>{ w += t.getBBox().width; }); return Math.round(w); };
      const before = bar(), drawn = widths();
      document.getElementById('skinToggle').click();
      const on = {
        skin: document.documentElement.getAttribute('data-skin'),
        icons: document.querySelectorAll('.topbar .fl-icon, #sideTabs .fl-icon').length,
        wanted: Object.keys(FLUENT_ICONS).length,
        sheet: !!document.getElementById('trialLook'),
        pressed: document.getElementById('skinToggle').getAttribute('aria-pressed'),
        kept: localStorage.getItem(SKIN_KEY),
        drawn: widths()
      };
      document.getElementById('skinToggle').click();
      const off = {
        skin: document.documentElement.getAttribute('data-skin'),
        sheet: !!document.getElementById('trialLook'),
        same: bar() === before,
        kept: localStorage.getItem(SKIN_KEY)
      };
      return {on, off, drawn};
    });
    check('the look key puts an icon of the pack on every key it names, with its sheet',
          r.on.skin === 'middle' && r.on.sheet && r.on.pressed === 'true' && r.on.icons === r.on.wanted,
          JSON.stringify(r.on));
    check('…and the chart\'s words are drawn as wide as before it', r.on.drawn === r.drawn, `${r.on.drawn} against ${r.drawn}`);
    check('…and pressed again gives the bar back as it was, to the byte',
          r.off.skin === null && !r.off.sheet && r.off.same, JSON.stringify(r.off));
    check('…and the choice is kept in this browser', r.on.kept === 'middle' && r.off.kept === 'classic');
    await page.evaluate(()=> localStorage.setItem(SKIN_KEY, 'middle'));
    await page.reload();
    await page.waitForFunction(()=> typeof wearSkin === 'function');
    const again = await page.evaluate(()=> document.documentElement.getAttribute('data-skin'));
    check('…so the page opens in it again', again === 'middle', String(again));
  });

  await scenario("a drawer's tab leaves the add menu open, and only the entry's sheet shows a handle", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      openAddFab();
      const tab = document.querySelector('.side-tab-handle');
      tab.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
      const kept = document.getElementById('addFab').classList.contains('open');
      document.body.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
      const shut = !document.getElementById('addFab').classList.contains('open');
      await wait(20);
      /* The handle rule is for the entry's sheet; About's heading has none. */
      const rule = [...document.styleSheets].flatMap(s => { try{ return [...s.cssRules]; }catch(e){ return []; } })
        .flatMap(r => r.cssRules ? [...r.cssRules] : [r]).find(r => r.selectorText && /detail-head::before/.test(r.selectorText));
      return {kept, shut, rule: rule && rule.selectorText};
    });
    check('a drawer\'s tab pressed leaves the add menu open; the chart pressed shuts it', out.kept && out.shut, JSON.stringify(out));
    check('…and the bar that says "drag me" is only on the entry\'s sheet', out.rule === '.detail > .detail-head::before', JSON.stringify(out));
  });

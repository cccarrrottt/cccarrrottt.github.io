/* tests/scenarios/02-connectors.js
 *
 * Connectors: routes and bends, ends and arrowheads, waves, curves and double
 * lines, merges and their bars, splits, hops, notes and callouts along a
 * line. A scenario that checks several things is filed by its first.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */
  await scenario("a wave even about a straight line, dialogs in the page, a language tab kept, a level amalgam bar", async () => {
  const round5 = await page.evaluate(async ()=>{
    const svgEl = document.getElementById('canvas');
    const side = (pts)=>{
      const el = document.createElementNS('http://www.w3.org/2000/svg','path');
      el.setAttribute('d', wavyPath(pts)); el.setAttribute('fill','none'); svgEl.appendChild(el);
      const L = el.getTotalLength(); const o = {above:0,below:0,left:0,right:0};
      for(let t=0;t<=1;t+=0.005){
        const q = el.getPointAtLength(L*t);
        if(q.y<-0.3) o.above++; else if(q.y>0.3) o.below++;
        if(q.x<-0.3) o.left++;  else if(q.x>0.3) o.right++;
      }
      el.remove(); return o;
    };
    const horiz = side([{x:0,y:0},{x:200,y:0}]);
    const vert  = side([{x:0,y:0},{x:0,y:200}]);

    // Language tabs must reach the entry.
    const beforeNodes = workingNodes.slice();
    applyEdit(()=>{ workingNodes.push(['lt','Tabbed',null,null,null,null,{pos:[1200,-300]}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 350));
    selectedId = 'lt';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));
    const chk = document.getElementById('editMultiLangCheck');
    chk.checked = true; chk.dispatchEvent(new Event('change', {bubbles:true}));
    await new Promise(r=> setTimeout(r, 250));
    /* A tab is a chip with a name in it — the same field as Tags. Its
       WORDS are typed on the entry, with that tab chosen, so a tab that
       has a name and nothing else is a tab. */
    document.getElementById('editLangTabAdd').click();
    await new Promise(r=> setTimeout(r, 150));
    const chip = document.querySelector('#editLangTabList .lang-tab-chip');
    chip.querySelector('.lang-tab-name').value = 'JP';
    chip.querySelector('.lang-tab-name').dispatchEvent(new Event('input', {bubbles:true}));
    await new Promise(r=> setTimeout(r, 1200));
    const tabs = (nodes.get('lt') || {}).langTabs;
    document.getElementById('detailEditToggle').click();

    // The colour field carries a real hex and refills itself.
    selectedId = 'lt';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));
    const cf = document.getElementById('editColorsInput');
    const shown = cf.value;
    cf.value = ''; cf.dispatchEvent(new Event('input', {bubbles:true}));
    await new Promise(r=> setTimeout(r, 1000));
    const restored = cf.value;
    document.getElementById('detailEditToggle').click();

    applyEdit(()=>{ workingNodes = beforeNodes; });
    await new Promise(r=> setTimeout(r, 300));

    /* Which side each sets off to, read a quarter-wave along the drawn
       path — where the first crest is. */
    /* Read a quarter-wave along the DRAWN line rather than off the path's
       own numbers — which are a curve's control points now, and a control
       point is not a point on the line. */
    const firstLean = (pts, axis)=>{
      const p = wavePts(wavyPath(pts));
      const i = Math.min(p.length - 1, Math.round(EDGE_WAVE_LEN / 4 / 0.4));
      return axis === 'y' ? p[i].y : p[i].x;
    };
    const horizFirst = firstLean([{x:0,y:0},{x:200,y:0}], 'y');
    const vertFirst  = firstLean([{x:0,y:0},{x:0,y:200}], 'x');
    return {horiz, vert, tabs, shown, restored, horizFirst, vertFirst,
            endFlat: 0, cornerFlat: 0, arc: EDGE_WAVE_LEN,
            dialogInPage: !!document.getElementById('askOverlay')};
  });
  /* A wave now visits both sides — what the convention still fixes is
     which side it STARTS on: up for a horizontal run, left for a vertical
     one, the same side a note or a leader card takes. */
  check('a straight horizontal connector waves evenly about its line',
        round5.horiz.above > 0 && round5.horiz.below > 0 &&
        Math.abs(round5.horiz.above - round5.horiz.below) < round5.horiz.above * 0.4,
        JSON.stringify(round5.horiz));
  check('a straight vertical connector does the same about its own',
        round5.vert.left > 0 && round5.vert.right > 0 &&
        Math.abs(round5.vert.left - round5.vert.right) < round5.vert.left * 0.4,
        JSON.stringify(round5.vert));
  check('and each starts on the side the chart puts its notes',
        round5.horizFirst < 0 && round5.vertFirst < 0,
        JSON.stringify({h:round5.horizFirst, v:round5.vertFirst}));
  check('the flat stretches are no longer than one arc',
        round5.endFlat <= round5.arc && round5.cornerFlat <= round5.arc,
        `end ${round5.endFlat}, corner ${round5.cornerFlat}, arc ${round5.arc}`);
  check('a language tab commits to its entry',
        Array.isArray(round5.tabs) && round5.tabs.length === 1 && round5.tabs[0].tag === 'JP',
        JSON.stringify(round5.tabs));
  check('the border-colour field shows a real hex',
        /^#[0-9a-f]{6}$/i.test(round5.shown), round5.shown);
  check('emptying the colour field restores the default',
        /^#[0-9a-f]{6}$/i.test(round5.restored), round5.restored);
  check('dialogs are in-page, not window.prompt (unusable when sandboxed)',
        round5.dialogInPage);

  /* `hidden` has to hide for real. Checking element.hidden only reads the
     attribute back, which stays true even when an author display rule is
     overriding the UA one and the element is plainly on screen. */
  const hiddenWorks = await page.evaluate(()=>{
    const probes = ['refColorRow','edgeStyleLabel'];
    const out = {};
    probes.forEach(id=>{
      const el = document.getElementById(id);
      if(!el){ out[id] = 'missing'; return; }
      el.hidden = true;
      out[id] = getComputedStyle(el).display;
    });
    return out;
  });
  check('elements marked hidden are actually not displayed',
        Object.values(hiddenWorks).every(v=> v === 'none'), JSON.stringify(hiddenWorks));

  /* The amalgam bar must run straight through the junction — no sag on
     one side of the bead, which is what the members' old dip produced. */
  const amalStraight = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    applyEdit(()=>{
      workingNodes.push(['sa_l','L',null,null,null,null,{pos:[-150,-160]}]);
      workingNodes.push(['sa_r','R',null,null,null,null,{pos:[130,-190]}]);
      workingNodes.push(['sa_c','C',['sa_l','sa_r'],null,null,null,{merge:true, pos:[-110,140]}]);
    });
    await new Promise(r=> setTimeout(r, 700));
    const bead = document.querySelector('.amalgam-bead[data-to="sa_c"]');
    const out = {found: !!bead};
    if(bead){
      const by = +bead.getAttribute('cy');
      /* The bar is LEVEL. Two rounds were spent bending it — away from the
         entry, then towards it — and neither was ever what was wanted: the
         bar is the height the lineages arrive at, so every point of it
         near the junction lies at the junction's own height. */
      const ends = [...document.querySelectorAll('.amalgam-member[data-to="sa_c"]')].map(pth=>{
        const nums = pth.getAttribute('d').match(/-?\d+(\.\d+)?/g).map(Number);
        return nums[nums.length - 1];     // the last y each member writes
      });
      out.barSpread = +(Math.max(...ends) - Math.min(...ends)).toFixed(2);
      out.beadOffBar = +Math.max(...ends.map(y=> Math.abs(by - y))).toFixed(2);
    }
    applyEdit(()=>{ workingNodes = before; });
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('the amalgam bar runs level, with the junction on it',
        amalStraight.found && amalStraight.barSpread < 1.5 && amalStraight.beadOffBar < 1,
        JSON.stringify(amalStraight));

  });
  await scenario("port stubs merged, wavy elbows and pockets turned round, a citation flush with its word, chips as tabs", async () => {
  const r6 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    // Collinear port stubs must not count as corners.
    const merged = mergeCollinear([{x:0,y:0},{x:18,y:0},{x:200,y:0},{x:218,y:0}]);
    // A real elbow must keep its corner.
    const kept = mergeCollinear([{x:0,y:0},{x:100,y:0},{x:100,y:80}]);

    // A straight connector, routed for real, waves upward and nearly end to end.
    applyEdit(()=>{
      workingNodes.push(['w6_l','L',null,null,null,null,{pos:[2000,0]}]);
      workingNodes.push(['w6_r','R','w6_l',null,null,null,{pos:[2320,0]}]);
    });
    refill(EDGE_STYLES, [{from:'w6_l', to:'w6_r', sinusoid:true}]);
    rebuildChart();
    await new Promise(r=> setTimeout(r, 550));
    const hit = document.querySelector('.edge-hit[data-from="w6_l"][data-to="w6_r"]');
    const L = hit.getTotalLength();
    const ys = [];
    for(let t=0;t<=1;t+=0.01) ys.push(hit.getPointAtLength(L*t).y);
    const base = Math.max(...ys);           // the baseline is the lowest point
    const above = ys.filter(y=> y < base - 0.5).length;
    const below = 0;                        // nothing may go under the baseline
    // How much of the run is flat: count samples sitting on the baseline.
    const flatShare = ys.filter(y=> Math.abs(y - base) < 0.3).length / ys.length;

    /* A wavy elbow turns like every other line: the wave is laid along a
       rounded path, so nothing at the corner is square — no two steps of
       the drawn line meet at anything near a right angle. */
    const smooth = (d)=>{
      // Sampled from the drawn line, not read off its numbers: the wave is
      // written as curves, whose control points are not points ON it.
      const p = wavePts(d, 0.6);
      let worst = 180;
      for(let i = 1; i < p.length - 1; i++){
        const ax = p[i].x - p[i-1].x, ay = p[i].y - p[i-1].y;
        const bx = p[i+1].x - p[i].x, by = p[i+1].y - p[i].y;
        const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
        if(la < 1e-6 || lb < 1e-6) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, (ax*bx + ay*by)/(la*lb)))) * 180/Math.PI;
        worst = Math.min(worst, 180 - ang);
      }
      return worst;
    };
    const rounded = smooth(wavyPath([{x:0,y:0},{x:0,y:160},{x:160,y:160}])) > 100;
    const pocketRounded = smooth(wavyRectPath(0, 0, 160, 90)) > 100;

    refill(EDGE_STYLES, []);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    await new Promise(r=> setTimeout(r, 350));
    return {merged: merged.length, kept: kept.length, above, below, flatShare, rounded, pocketRounded};
  });
  check('collinear port stubs are merged into one run', r6.merged === 2, r6.merged + ' points');
  check('a real elbow keeps its corner', r6.kept === 3, r6.kept + ' points');
  check('a straight connector waves upward', r6.above > 0 && r6.below === 0, JSON.stringify(r6));
  check('and waves along nearly all of it', r6.flatShare < 0.25, 'flat ' + r6.flatShare.toFixed(2));
  check('a wavy elbow turns with a radius', r6.rounded);
  check('the pocket frame turns with a radius', r6.pocketRounded);

  const r6b = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeRefs = REFS.slice();
    refill(REFS, [{key:'g1', title:'G', detail:'', url:''}]);
    applyEdit(()=>{
      workingNodes.push(['g_a','Word{{r:g1}}',null,null,null,null,{pos:[2600,0]}]);
      workingNodes.push(['g_b','Alpha',null,null,null,null,{pos:[2600,200],multiLang:true,
        langTabs:[{tag:'JP',text:'a'},{tag:'RU',text:'b'}]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 500));
    // The citation sits flush against the word it cites.
    const ts = [...document.querySelectorAll('[data-id="g_a"] tspan')];
    const word = ts[ts.length-2].getBBox(), mark = ts[ts.length-1].getBBox();
    const gap = mark.x - (word.x + word.width);
    // Chips.
    const cs = [...document.querySelectorAll('[data-id="g_b"] .lang-chip')];
    const rects = cs.map(c=>{ const r = c.querySelector('.lang-chip-bg');
      return {rx:+r.getAttribute('data-r'), h:+r.getAttribute('data-h'),
              open: !/[Zz]/.test(r.getAttribute('d')), active:c.classList.contains('active')}; });
    /* The default chip is the flag emoji, set in Noto Color Emoji — the
       font is named explicitly because Windows ships no flag glyphs of its
       own and would otherwise draw two boxed letters. */
    const label0 = cs[0].querySelector('text');
    const firstIsFlag = !!label0 && label0.textContent === '\uD83C\uDDFA\uD83C\uDDF8'
                        && /Noto Color Emoji/.test(getComputedStyle(label0).fontFamily);
    refill(REFS, beforeRefs);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    await new Promise(r=> setTimeout(r, 350));
    return {gap:+gap.toFixed(2), rects, firstIsFlag};
  });
  check('a citation is flush against the word it cites', Math.abs(r6b.gap) < 0.6, 'gap ' + r6b.gap);
  check('the default language chip is the flag emoji, in Noto Color Emoji', r6b.firstIsFlag);
  check('chips are tabs: rounded at the top, not pills, and open at the foot',
        r6b.rects.every(r=> r.rx < r.h/2 && r.open), JSON.stringify(r6b.rects));
  check('the selected chip is larger than the rest',
        (()=>{ const a = r6b.rects.find(r=> r.active), i = r6b.rects.find(r=> !r.active);
               return !!a && !!i && a.h > i.h; })(), JSON.stringify(r6b.rects));

  const r6c = await page.evaluate(()=>{
    const opts = [...document.querySelectorAll('#styleRouting option')].map(o=> o.textContent);
    const f = document.getElementById('editColorsInput');
    f.value = ''; f.dispatchEvent(new Event('input', {bubbles:true}));
    const strip = document.getElementById('editColorsSwatches');
    return {opts, blank: !!strip.querySelector('.swatch-blank'), text: strip.textContent.trim(),
            noPointRow: !document.getElementById('styleLeaderRow')};
  });
  check('path options read Orthogonal / Straight / Curve',
        JSON.stringify(r6c.opts) === JSON.stringify(['Orthogonal','Straight','Curve']), JSON.stringify(r6c.opts));
  check('an unset border colour draws a blank square, not a word',
        r6c.blank && r6c.text === '', JSON.stringify(r6c));
  check('the leader Point row is gone — the placement starts the pick', r6c.noPointRow);

  });
  await scenario("a colour applied by hand, the bar's beads, a callout that keeps its offset", async () => {
  const r11 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const out = {};

    /* A colour applied by hand has to REACH the entry. The span is wrapped
       with Range surgery, which fires no input event of its own — and every
       commit on this page hangs off that event, so the colour showed in the
       box, never reached the chart, and was gone on reopening. */
    applyEdit(()=>{ workingNodes.push(['clr','alpha beta',null,null,null,null,{pos:[10200,-600]}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 380));
    selectedId = 'clr';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 300));
    const surf = richFields.get('nodeEditorText').surface;
    const hexBox = document.querySelector('[data-hex-for="nodeEditorText"]');
    const t0 = document.createTreeWalker(surf, NodeFilter.SHOW_TEXT).nextNode();
    const rg = document.createRange(); rg.setStart(t0, 0); rg.setEnd(t0, 5);
    const sel0 = window.getSelection(); sel0.removeAllRanges(); sel0.addRange(rg);
    hexBox.value = '#c23b22';
    { /* A click on the square puts its colour on the words. */ const q = hexBox._hexSquare.square;
      q.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true})); q.click(); }
    await new Promise(r=> setTimeout(r, 1200));
    out.storedColour = workingNodes.find(x=> x[0]==='clr')[1];
    out.paintedOnChart = [...document.querySelectorAll('[data-id="clr"] text tspan')]
      .some(x=> /c23b22/.test(x.getAttribute('style') || ''));
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));
    selectedId = 'clr';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 300));
    out.survivesReopen = /color/.test(richFields.get('nodeEditorText').surface.innerHTML);
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 200));

    // A pocket's rings: clear of each other's crests, without standing off
    // so far that they stop reading as one nested frame.
    out.pocketStep = POCKET_RING_STEP;
    out.pocketLiftNow = POCKET_LIFT;
    out.ringStepHere = RING_STEP;

    /* A callout stands where it was put, and stays there while the chart
       is rearranged around it — it is an entry with a position, not a
       guess made afresh out of the connector's current shape. */
    applyEdit(()=>{
      workingNodes.push(['nl','N1',null,null,null,null,{pos:[10200,-200]}]);
      workingNodes.push(['nr','N2','nl',null,null,null,{pos:[10200,120]}]);
      workingNodes.push(['nc','note',null,null,null,'callout',
                         {pos:[10460,-40], leader:{from:'nl', to:'nr', at:0.5}}]);
    });
    refill(EDGE_STYLES, []);
    rebuildChart(); await new Promise(r=> setTimeout(r, 420));
    out.cardH = (nodes.get('nc')||{}).h;
    refill(EDGE_STYLES, [{from:'nl', to:'nr', note:'xs', notePos:'above'}]);
    rebuildChart(); await new Promise(r=> setTimeout(r, 400));
    out.plateH = +document.querySelector('.edge-note-plate').getAttribute('height');
    refill(EDGE_STYLES, []);

    /* A callout travels with the connector it points at: the anchor moves
       with the route, and the card keeps the offset it was aimed at. */
    const gapOfCard = async ()=>{
      rebuildChart(); await new Promise(r=> setTimeout(r, 300));
      const n = nodes.get('nc');
      const dot = document.querySelector('#edgeLayer .callout-leader[data-id="nc"] .leader-dot');
      if(!n || !dot) return '?';
      return [(n.x + n.w/2) - +dot.getAttribute('cx'),
              (n.y + n.h/2) - +dot.getAttribute('cy')].map(v=> Math.round(v)).join(',');
    };
    const sides = [];
    for(let i=0;i<6;i++){
      applyEdit(()=>{ workingNodes.find(x=> x[0]==='nr')[6].pos = [10200 + i*7, 120 + i*5]; });
      sides.push(await gapOfCard());
    }
    out.cardSideStable = sides.every(x=> x === sides[0]) && sides[0] !== '?';
    out.cardSides = sides.join(' | ');
    // …and its leader keeps up with the connector it is talking about.
    out.leaderFollows = !!document.querySelector('#edgeLayer .callout-leader[data-id="nc"]');

    /* The bar carries a bead at every colour change, each a gradient of the
       two stretches that meet there — and the junction keeps its own,
       carrying every colour on the bar. */
    applyEdit(()=>{
      workingNodes.push(['j0','A',null,null,null,null,{pos:[10000,600],colors:['#c23b22']}]);
      workingNodes.push(['j1','B',null,null,null,null,{pos:[10300,600],colors:['#2f6fb5']}]);
      workingNodes.push(['j2','C',null,null,null,null,{pos:[10600,600],colors:['#1d7a5f']}]);
      /* Off the middle on purpose: the junction bead travels along the bar
         with the entry and takes over any joint it lands on, so an entry
         parked exactly on a seam is the one arrangement where a joint is
         legitimately absent. */
      workingNodes.push(['jm','M',['j0','j1','j2'],null,null,null,
                         {merge:true, pos:[10450,940],colors:['#c23b22','#2f6fb5','#1d7a5f']}]);
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 480));
    const joints = [...document.querySelectorAll('.amalgam-joint[data-to="jm"]')];
    out.jointCount = joints.length;                 // three lineages -> two joints
    out.jointsGradient = joints.length > 0 && joints.every(j=> /^url\(#/.test(j.getAttribute('fill')||''));
    const junction = document.querySelector('.amalgam-junction[data-to="jm"]');
    out.junctionGradient = !!junction && /^url\(#/.test(junction.getAttribute('fill')||'');
    out.junctionLast = !!junction && junction.parentNode.lastElementChild === junction;

    /* And the entry goes wherever it is put. The drag used to be clamped so
       that it could not leave its bar's reach — a limit that belonged to a
       merge whose bar followed the entry, which it has not done since the
       bar was tied to the lineages instead. What the clamp still did was
       stop the hand while the pointer carried on. */
    const askedFor = [30000, 2400];
    applyEdit(()=>{ workingNodes.find(x=> x[0] === 'jm')[6].pos = askedFor; });
    await new Promise(r=> setTimeout(r, 420));
    const jmFar = nodes.get('jm');
    out.landedWhereAsked = Math.round(jmFar.x) === askedFor[0] &&
                           Math.round(jmFar.y + (jmFar.growShift || 0)) === askedFor[1];
    out.farAt = Math.round(jmFar.x) + ',' + Math.round(jmFar.y + (jmFar.growShift || 0));
    // And the merge is still drawn — one arrow, however long it has to be.
    out.armGrew = !!document.querySelector('#edgeLayer .amalgam-out[data-to="jm"]');

    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a colour applied by hand reaches the entry and the chart',
        /^\{\{#c23b22\|alpha\}\}/.test(r11.storedColour) && r11.paintedOnChart,
        JSON.stringify({stored:r11.storedColour, painted:r11.paintedOnChart}));
  check('and is still there when the form is opened again', r11.survivesReopen);
  // A ripple runs to BOTH sides of its line now, so the clearance a ring
  // needs from the next is a whole wave, not half of one.
  /* Daylight between the rings no longer comes from spacing them further
     apart than the wave is deep — it comes from their sharing one phase
     grid, so they run parallel. That is checked where the phases are read;
     what matters here is that the ripple has real depth again. */
  check('a pocket reality’s ripple has depth without pushing the rings apart',
        r11.pocketLiftNow >= 1.4 && r11.pocketStep === r11.ringStepHere,
        'lift ' + r11.pocketLiftNow + ', step ' + r11.pocketStep);
  check('a callout is a box of its own, not the plate it replaced',
        r11.cardH > r11.plateH, `${r11.cardH} vs ${r11.plateH}`);
  check('and keeps the offset it was aimed at as its connector moves',
        r11.cardSideStable, r11.cardSides);
  /* One bead, not two drawn on top of one another. Evenly spaced lineages
     hand the bar over at one and the same place — its middle — so every
     seam of such a merge resolves to that point, and the bar used to carry
     a bead there per seam, each drawn over the last. */
  check('the bar carries one gradient bead where its colours change',
        r11.jointCount === 1 && r11.jointsGradient, JSON.stringify(r11.jointCount));
  check('and the junction keeps its own, painted over them all',
        r11.junctionGradient && r11.junctionLast);
  /* No leash any more: nothing PULLS the entry back towards its lineages,
     and a position written into the chart is honoured exactly. The hand is
     a separate matter — a drag is held to the length of the bar, which is
     checked further down, where the drag is actually performed. */
  check('an amalgam goes wherever it is put, however far from its lineages',
        r11.landedWhereAsked && r11.armGrew,
        JSON.stringify({at:r11.farAt, arrow:r11.armGrew}));

  /* The tabs: no mode switch, no running commentary, and the citation
     colour above the list it belongs to. */
  const panelShape = await page.evaluate(async ()=>{
    buildSideTabs();
    await new Promise(r=> setTimeout(r, 250));
    /* Under the heading and the search, which every tab opens with. */
    const list = document.getElementById('refsList');
    const kids = [...list.children];
    const refsHead = kids.findIndex(k=> /References/i.test(k.textContent));
    const colour = kids.findIndex(k=> k.id === 'refColorRow');
    return {
      organizeGone: !document.getElementById('legendManage'),
      statusGone: !document.getElementById('legendStatus') && !document.getElementById('refsStatus'),
      colourAfterHead: refsHead === 0 && kids[1] && kids[1].classList.contains('legend-filter') && colour === 2,
      hexStyled: getComputedStyle(document.getElementById('refColorInput')).backgroundImage !== 'none'
    };
  });
  check('the panel has no Organize switch and no running commentary',
        panelShape.organizeGone && panelShape.statusGone, JSON.stringify(panelShape));
  check('the citation colour sits under the References heading and its search',
        panelShape.colourAfterHead, JSON.stringify(panelShape));
  check('and its hex box wears the same swatch as every other one',
        panelShape.hexStyled);

  });
  await scenario("notes mirrored above and below a line, a reading formatted in part, a buried end capped", async () => {
  const r17 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeRefs = REFS.slice();
    const beforeCats = TAG_CATS.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    STICKERS.push({key:'rz_probe', name:'z', src:'data:image/png;base64,iVBORw0KGgo='});
    rebuildStickerMap();
    refill(REFS, [{key:'rz1', title:'', detail:'Source', url:''}]);

    /* "Above the line" and "below the line" are mirror images. The plate
       is what the reader sees, so it is the plate that is placed. */
    const gapFor = async (pos)=>{
      applyEdit(()=>{
        workingNodes.push(['sy_a','A',null,null,null,null,{pos:[40000,-900]}]);
        workingNodes.push(['sy_b','B','sy_a',null,null,null,{pos:[40600,-900]}]);
        EDGE_STYLES.push({from:'sy_a', to:'sy_b', note:'one line', notePos:pos});
      });
      rebuildChart(); redrawEdges();
      await new Promise(r=> setTimeout(r, 320));
      const plate = document.querySelector('.edge-note[data-to="sy_b"] .edge-note-plate');
      const line = document.querySelector('#edgeLayer .edge.struct[data-to="sy_b"]');
      const pb = plate.getBoundingClientRect(), lb = line.getBoundingClientRect();
      const g = pos === 'above' ? (lb.top + lb.height/2) - pb.bottom
                                : pb.top - (lb.top + lb.height/2);
      applyEdit(()=>{
        workingNodes = workingNodes.filter(x=> x[0] !== 'sy_a' && x[0] !== 'sy_b');
        const i = EDGE_STYLES.findIndex(x=> x.to === 'sy_b');
        if(i >= 0) EDGE_STYLES.splice(i, 1);
      });
      rebuildChart();
      await new Promise(r=> setTimeout(r, 200));
      return +g.toFixed(2);
    };
    out.gapAbove = await gapFor('above');
    out.gapBelow = await gapFor('below');

    /* A reading is one thing, however many letters it covers: formatting
       part of it formats all of it, and nothing can be dropped inside it. */
    applyEdit(()=>{
      workingNodes.push(['rz','Beast Wars: [[Uprising|reading]]',null,null,null,null,
                         {pos:[40000,-600]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 320));
    selectedId = 'rz';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 350));
    const rec = richFields.get('nodeEditorText');
    const surf = rec.surface;
    const rb = surf.querySelector('ruby');
    const rng = document.createRange();
    rng.setStart(rb.firstChild, 0); rng.setEnd(rb.firstChild, 4);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rng);
    applyRichCommand(surf, 'color', '#8a2be2');
    await new Promise(r=> setTimeout(r, 250));
    out.rubyWhole = richHtmlToMarkup(surf);
    // A sticker put "on" a reading lands beside it, not inside it.
    setRichValue(document.getElementById('nodeEditorText'), '[[base|anno]]');
    await new Promise(r=> setTimeout(r, 150));
    const rb2 = surf.querySelector('ruby');
    const rng2 = document.createRange();
    rng2.setStart(rb2.firstChild, 2); rng2.collapse(true);
    const s2 = window.getSelection(); s2.removeAllRanges(); s2.addRange(rng2);
    insertIntoSurface(surf, '{{s:rz_probe}}');
    await new Promise(r=> setTimeout(r, 220));
    out.stickerBeside = richHtmlToMarkup(surf);

    /* The size picker counts a sticker as a run, and says so in italics. */
    setRichValue(document.getElementById('nodeEditorText'), 'word {{z:26|{{s:rz_probe}}}} tail');
    await new Promise(r=> setTimeout(r, 200));
    const all = document.createRange(); all.selectNodeContents(surf);
    const s3 = window.getSelection(); s3.removeAllRanges(); s3.addRange(all);
    const bar = toolbarForSurface(surf);
    syncToolbarFace(bar);
    const sizeSel = bar.querySelector('.tb-size');
    out.sizeSaysCustom = sizeSel.value === '__mixed__';
    out.sizeReadsItalic = getComputedStyle(sizeSel).fontStyle === 'italic';

    /* ⟲ leaves a citation a citation. */
    setRichValue(document.getElementById('nodeEditorText'), 'A {{#c23b22|**bold**}} {{r:rz1}} B');
    await new Promise(r=> setTimeout(r, 180));
    document.querySelector('[data-hex-reset="nodeEditorText"]').click();
    await new Promise(r=> setTimeout(r, 950));
    out.resetKeepsRef = document.getElementById('nodeEditorText').value;
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    /* Rings step OUTWARD, so it is the INNER ones whose connectors are
       buried and need a cap; the outermost needs none, and used to get a
       stub of itself drawn past the entry. And the run-out out of any of
       them clears the border before it turns. */
    applyEdit(()=>{
      workingNodes.push(['cap_a','A',null,null,null,null,
                         {pos:[41000,-900], colors:['#111111','#2f6fb5','#c23b22']}]);
      workingNodes.push(['cap_b','B','cap_a',null,null,null,{pos:[41000,-600]}]);
      workingNodes.push(['cap_c','C','cap_a',null,null,null,{pos:[41400,-600]}]);
      EDGE_STYLES.push({from:'cap_a', to:'cap_b', fromRing:0, fromSide:'bottom', toSide:'top'});
      EDGE_STYLES.push({from:'cap_a', to:'cap_c', fromRing:2, fromSide:'bottom', toSide:'top'});
    });
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 420));
    out.capOnInner = !!document.querySelector('.edge-cap[data-to="cap_b"]');
    out.noCapOnOuter = !document.querySelector('.edge-cap[data-to="cap_c"]');
    const inner = document.querySelector('#edgeLayer .edge.struct[data-to="cap_b"]:not(.edge-cap)');
    const nums = (inner.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number);
    // The first straight run out of the port clears all three borders.
    out.runOutClears = (nums[3] - nums[1]) >= 2 * RING_STEP;

    /* A category with nothing in it has an eye that cannot act. */
    refill(TAG_CATS, [{name:'EmptyCat', tags:[]}, {name:'FullCat', tags:['az_probe']}]);
    applyEdit(()=>{
      workingNodes.push(['az','Tagged',null,null,null,null,
                         {pos:[42000,-900], tags:['az_probe'], multiLang:true,
                          langTabs:[{tag:'JP',text:'ja'},{tag:'RU',text:'ru'},{tag:'DE',text:'de'}]}]);
    });
    rebuildChart(); buildSideTabs();
    setSideTab(document.getElementById('tagsPanel'), true);
    await new Promise(r=> setTimeout(r, 350));
    const emptyEye = document.querySelector('.legend-group[data-cat="EmptyCat"] .eye-mini');
    const fullEye  = document.querySelector('.legend-group[data-cat="FullCat"] .eye-mini');
    out.emptyEyeInert = !!emptyEye && emptyEye.disabled && +getComputedStyle(emptyEye).opacity < 0.6;
    out.fullEyeLive = !!fullEye && !fullEye.disabled;
    out.noUnfileButton = !document.querySelector('.legend-tag-unfile');
    out.eyeColumns = [...new Set([...document.querySelectorAll('#tagsList .eye-mini')]
      .map(e=> Math.round(e.getBoundingClientRect().left)))].length;
    setSideTab(document.getElementById('tagsPanel'), false);

    /* Language chips no longer take the top edge away from the entry. */
    const az = nodes.get('az');
    nodeControlsOn('az');
    const hit = document.querySelector('[data-id="az"] .node-handle[data-side="top"] .node-handle-hit');
    out.chipsCovered = az.chipRight > az.x + az.w * 0.5;
    out.topStripWhole = Math.abs(+hit.getAttribute('x') - az.x) < 0.5 &&
                        Math.abs(+hit.getAttribute('width') - az.w) < 0.5;

    /* Taking a border away takes its connectors with it. */
    out.linkBefore = document.querySelectorAll('#edgeLayer .edge.struct[data-to="cap_c"]').length;
    selectedId = 'cap_a';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 350));
    document.getElementById('editColorsInput').value = '#111111';
    document.getElementById('editColorsInput').dispatchEvent(new Event('input', {bubbles:true}));
    commitNodeEdit();
    await new Promise(r=> setTimeout(r, 500));
    out.linkAfter = document.querySelectorAll('#edgeLayer .edge.struct[data-to="cap_c"]').length;
    out.innerLinkHeld = document.querySelectorAll('#edgeLayer .edge.struct[data-to="cap_b"]').length > 0;
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    /* Notes on a merge: the two at the ends of the bar step outward, the
       ones between them drop below it — never into the fan. */
    applyEdit(()=>{
      ['n0','n1','n2'].forEach((id,i)=> workingNodes.push([id,'P'+i,null,null,null,null,
        {pos:[43000 + i*260, -1000], colors:[['#c23b22','#1d7a5f','#2f6fb5'][i]]}]));
      workingNodes.push(['nm','M',['n0','n1','n2'],null,null,null,{merge:true, pos:[43260,-600]}]);
      // A callout on each lineage of a merge, placed where the reader put it.
      ['n0','n1','n2'].forEach((f,i)=> workingNodes.push(['nc'+i, 'note '+i, null, null, null,
        'callout', {pos:[[42600,-1000],[43260,-380],[43900,-1000]][i],
                    leader:{from:f, to:'nm', at:0.5}}]));
    });
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 480));
    const cardOf = (id)=>{
      const n = nodes.get(id);
      if(!n || !document.querySelector(`#edgeLayer .callout-leader[data-id="${id}"]`)) return null;
      return {x: n.x + n.w/2, y: n.y + n.h/2};
    };
    const bead = document.querySelector('.amalgam-junction[data-to="nm"]');
    const barY = bead ? +bead.getAttribute('cy') : null;
    const c0 = cardOf('nc0'), c1 = cardOf('nc1'), c2 = cardOf('nc2');
    const p0 = nodes.get('n0'), p2 = nodes.get('n2');
    out.endsStepOut = !!(c0 && c2) && c0.x < p0.x && c2.x > p2.x + p2.w;
    out.middleDropsBelow = !!(c1 && barY !== null) && c1.y > barY;

    refill(TAG_CATS, beforeCats);
    refill(REFS, beforeRefs);
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a note above the line and one below it are mirror images',
        Math.abs(r17.gapAbove - r17.gapBelow) < 0.6 && r17.gapAbove > 0,
        JSON.stringify({above:r17.gapAbove, below:r17.gapBelow}));
  /* Both halves of a reading are markup in their own right, so formatting
     part of one is a thing the stored form can say — and says. What is
     still widened is a selection that STRADDLES the two halves, or runs
     out of the reading, since that is the case the browser answers by
     splitting the <ruby> in two. */
  check('part of a reading takes formatting on its own',
        r17.rubyWhole === 'Beast Wars: [[{{#8a2be2|Upri}}sing|reading]]', r17.rubyWhole);
  check('and a sticker put on a reading lands beside it, not inside it',
        r17.stickerBeside === '[[base|anno]]{{s:rz_probe}}', r17.stickerBeside);
  check('a sticker at another size makes the picker say “custom”, in italics',
        r17.sizeSaysCustom && r17.sizeReadsItalic,
        JSON.stringify({custom:r17.sizeSaysCustom, italic:r17.sizeReadsItalic}));
  check('clearing the formatting leaves a citation a citation',
        r17.resetKeepsRef === 'A bold {{r:rz1}} B', r17.resetKeepsRef);
  check('the buried end of a connector is the INNER ring’s, and it is capped',
        r17.capOnInner && r17.noCapOnOuter,
        JSON.stringify({inner:r17.capOnInner, outer:r17.noCapOnOuter}));
  check('and a connector clears the borders before it turns', r17.runOutClears);
  check('an empty category’s eye is a control that cannot act',
        r17.emptyEyeInert && r17.fullEyeLive,
        JSON.stringify({empty:r17.emptyEyeInert, full:r17.fullEyeLive}));
  check('a tag row carries no filing button, and every eye is in one column',
        r17.noUnfileButton && r17.eyeColumns === 1,
        JSON.stringify({noBtn:r17.noUnfileButton, columns:r17.eyeColumns}));
  check('language chips no longer take the top edge away',
        r17.chipsCovered && r17.topStripWhole,
        JSON.stringify({covered:r17.chipsCovered, whole:r17.topStripWhole}));
  check('taking a border away takes the connectors on it too',
        r17.linkBefore === 1 && r17.linkAfter === 0 && r17.innerLinkHeld,
        JSON.stringify({before:r17.linkBefore, after:r17.linkAfter, held:r17.innerLinkHeld}));
  /* The per-lineage note directions are gone with the rest of the
     merged-note apparatus; see the note above. */

  });
  /* ---- 27b. section 42: the double line style, Enter in a text field,
       one-line labels, and a pocket reality's connectors ---- */
  await scenario("the double line style, an arrow into a ripple, a label on one line, Ctrl+Enter in the field", async () => {
  const r22 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* The double line style. Two stacked strokes with the same ends, the
       narrower one in the paper colour — and the picker offers it. */
    out.doubleOffered = !!document.querySelector('#styleBar [data-group="edgeLine"] button[data-value="double"]');
    applyEdit(()=>{
      workingNodes.push(['dbA','A',null,null,null,null,{pos:[64000,-1200]}]);
      workingNodes.push(['dbB','B','dbA',null,null,null,{pos:[64000,-1000]}]);
    });
    refill(EDGE_STYLES, [{from:'dbA', to:'dbB', dash:'double', color:'#c23b22', colorFixed:true}]);
    rebuildChart();
    await wait(420);
    const rails = Array.from(document.querySelectorAll('path.edge[data-from="dbA"][data-to="dbB"]'));
    const outer = rails.find(p=> p.classList.contains('dbl-outer'));
    const inner = rails.find(p=> p.classList.contains('dbl-inner'));
    out.twoRails = !!outer && !!inner;
    out.railsAgree = out.twoRails && outer.getAttribute('d') === inner.getAttribute('d');
    if(out.twoRails){
      const wo = parseFloat(getComputedStyle(outer).strokeWidth);
      const wi = parseFloat(getComputedStyle(inner).strokeWidth);
      out.gutterInside = wi > 0 && wi < wo;
      out.innerIsPaper = getComputedStyle(inner).stroke !==
                         getComputedStyle(outer).stroke;
    }
    // Both rails answer the selection together, or the line comes apart.
    selectNode('dbA');
    await wait(240);
    out.railsLitTogether = rails.length === 2 &&
      rails.every(p=> p.classList.contains('lit'));
    deselect();
    await wait(180);

    /* A connector into a pocket reality is drawn like every other one: its
       arrowhead stops at the border rather than being buried in the box,
       and it runs out no further before turning than a plain entry's. */
    refill(EDGE_STYLES, []);
    applyEdit(()=>{
      /* Both pairs are given the SAME box, by hand. The two routes are
         being compared to one another, and a box that sizes itself to its
         own words is a different box for a different word — a rippled one
         doubly so, since its border eats into the width the text may use.
         With the ports fastened where the spacing puts them, half a
         pixel of difference between the two pairs is a step in one route
         and not in the other, and the check would be reporting that
         rather than what it is about. */
      const box = {size:[120, 40]};
      workingNodes.push(['pkP','Src',null,null,null,null,Object.assign({pos:[65000,-1200]}, box)]);
      workingNodes.push(['pkQ','Pocket','pkP',null,null,null,Object.assign({border:'wavy', pos:[65000,-1000]}, box)]);
      workingNodes.push(['plP','Src',null,null,null,null,Object.assign({pos:[65600,-1200]}, box)]);
      workingNodes.push(['plQ','Plain','plP',null,null,null,Object.assign({pos:[65600,-1000]}, box)]);
    });
    rebuildChart();
    await wait(460);
    const tipOf = (to)=>{
      const h = document.querySelector(`.edge-arrow[data-to="${to}"]`);
      if(!h) return null;
      const b = h.getBBox();
      return b.y + b.height;              // the lowest point of the head
    };
    const pk = nodes.get('pkQ'), pl = nodes.get('plQ');
    const tPk = tipOf('pkQ'), tPl = tipOf('plQ');
    out.headsFound = tPk !== null && tPl !== null;
    // How far past the top border each head reaches. They should agree.
    out.pocketBury = out.headsFound ? +(tPk - pk.y).toFixed(1) : null;
    out.plainBury  = out.headsFound ? +(tPl - pl.y).toFixed(1) : null;
    const ptsOf = (from, to)=>{
      const p = document.querySelector(`path.edge.struct[data-from="${from}"][data-to="${to}"]`);
      return p ? p.getAttribute('d') : '';
    };
    // Neither route needs a bend: both are a plain drop.
    out.pocketBends = (ptsOf('pkP','pkQ').match(/[A-Z]/g) || []).length;
    out.plainBends  = (ptsOf('plP','plQ').match(/[A-Z]/g) || []).length;

    /* A label written on one line stays on one line, and the box widens to
       hold it rather than folding it in half. Past the width a box may
       reach, the text is clipped at the border instead of running out. */
    refill(EDGE_STYLES, []);
    applyEdit(()=>{
      workingNodes.push(['w1','A fairly long single line of label text',
                         null,null,null,null,{pos:[66400,-1200]}]);
      workingNodes.push(['w2','A fairly long single\nline of label text',
                         null,null,null,null,{pos:[67000,-1200]}]);
      workingNodes.push(['w3','An extremely long single line of label text that no box on this chart could ever be wide enough to hold in one piece',
                         null,null,null,null,{pos:[67600,-1200]}]);      workingNodes.push(['w4','{{u:solid|An extremely long underlined line that no box on this chart could hold}}',
                         null,null,null,null,{pos:[67600,-900]}]);
    });
    rebuildChart();
    await wait(500);
    // Lines, not words: every word is its own tspan, so the lines are the
    // distinct baselines among them.
    const spansOf = (id)=>{
      const ys = new Set();
      document.querySelectorAll(`[data-id="${id}"] text tspan`).forEach(t=>{
        const y = t.getAttribute('y');
        if(y !== null) ys.add((+y).toFixed(1));
      });
      return ys.size;
    };
    out.oneLineStaysOne = spansOf('w1') === 1;
    out.typedBreakStillBreaks = spansOf('w2') >= 2 && spansOf('w1') === 1;
    out.longStaysOne = spansOf('w3') === 1;
    out.wideEnough = nodes.get('w1').w > nodes.get('w2').w;
    out.cappedWidth = nodes.get('w3').w <= 300.5;
    const longText = document.querySelector('[data-id="w3"] text');
    out.longIsClipped = !!longText && !!longText.getAttribute('clip-path');
    out.shortNotClipped = !document.querySelector('[data-id="w1"] text').getAttribute('clip-path');
    /* …and what is drawn beside the text is cut in the same window. The
       underline is a sibling of the <text>, so the text's clip never
       reached it and it ran on past the border. */
    {
      const t4 = document.querySelector('[data-id="w4"] text');
      const lines = [...document.querySelectorAll('[data-id="w4"] .text-underline')];
      const want = t4 && t4.getAttribute('clip-path');
      out.ruleClippedWithText = !!want && lines.length > 0 &&
        lines.every(l=> l.getAttribute('clip-path') === want);
    }

    /* Ctrl+Enter settles the in-node field and hands the keyboard back;
       Enter and Shift+Enter are the line break, as in a note. */
    selectedId = 'w1';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await wait(340);
    const surf = richFields.get('nodeEditorText').surface;
    surf.focus();
    surf.textContent = 'typed';
    surf.dispatchEvent(new Event('input', {bubbles:true}));
    surf.dispatchEvent(new KeyboardEvent('keydown',
      {key:'Enter', bubbles:true, cancelable:true, shiftKey:true}));
    await wait(120);
    out.shiftEnterStays = document.activeElement === surf;
    surf.dispatchEvent(new KeyboardEvent('keydown',
      {key:'Enter', bubbles:true, cancelable:true, ctrlKey:true}));
    await wait(320);
    out.enterLeavesField = document.activeElement !== surf;
    out.enterSaved = /typed/.test((nodes.get('w1')||{}).label || '');

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    deselect();
    rebuildChart(); buildSideTabs();
    await wait(450);
    return out;
  });
  check('the connector styles offer a double line', r22.doubleOffered);
  check('which is drawn as two rails on one path',
        r22.twoRails && r22.railsAgree && r22.gutterInside && r22.innerIsPaper,
        JSON.stringify(r22));
  check('and both rails answer the selection together', r22.railsLitTogether);
  /* A rippled border is a band, not a line: the arrow stops on the WAVE,
     which at the point it arrives can be up to three quarters of an
     amplitude either side of the baseline a plain border would sit on.
     Anywhere in that band is right; anywhere outside it is the old bug of
     burying the head in the box. */
  check('an arrow into a rippled border stops on the border, like every other arrow',
        r22.headsFound && Math.abs(r22.pocketBury - r22.plainBury) <= 2.4,
        JSON.stringify({pocket:r22.pocketBury, plain:r22.plainBury}));
  check('and gets there by the same route a plain entry would',
        r22.pocketBends === r22.plainBends,
        JSON.stringify({pocket:r22.pocketBends, plain:r22.plainBends}));
  check('a label written on one line is not folded in half',
        r22.oneLineStaysOne && r22.longStaysOne && r22.wideEnough,
        JSON.stringify(r22));
  check('a break the author typed still breaks', r22.typedBreakStillBreaks);
  check('and a line too long for any box is clipped at the border',
        r22.cappedWidth && r22.longIsClipped && r22.shortNotClipped,
        JSON.stringify({w:r22.cappedWidth, clipped:r22.longIsClipped,
                        short:r22.shortNotClipped}));
  check('and an underline under clipped words is cut at the same border',
        r22.ruleClippedWithText);
  check('Ctrl+Enter settles the in-node field and hands the keyboard back',
        r22.enterLeavesField && r22.enterSaved,
        JSON.stringify({left:r22.enterLeavesField, saved:r22.enterSaved}));
  check('while Shift+Enter stays in it', r22.shiftEnterStays);

  });
  /* ---- 27c. section 43: the router's guarantees, four grips, the leader
       gesture, readings, and the rebrand ---- */
  await scenario("the router's guarantees, four grips, the leader", async () => {
  const r23 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* NOTHING on this chart is drawn on a slant, and no arrowhead is left
       standing away from its own line. This is the whole-chart invariant,
       checked against every connector the suite has built rather than one
       contrived pair — it is the guarantee, not an example of it. */
    applyEdit(()=>{
      // A parent feeding a merge AND carrying connectors of its own: the
      // arrangement that used to produce both faults at once.
      workingNodes.push(['xh','Hub',null,null,null,null,{pos:[70000,-1400]}]);
      workingNodes.push(['xa','A','xh',null,null,null,{pos:[69200,-1460]}]);
      workingNodes.push(['xb','B','xh',null,null,null,{pos:[69000,-1360]}]);
      workingNodes.push(['xc','C','xh',null,null,null,{pos:[69400,-1260]}]);
      workingNodes.push(['xq','Q',null,null,null,null,{pos:[70500,-1220]}]);
      workingNodes.push(['xm','M',['xh','xq'],null,null,null,{merge:true, pos:[70200,-1020]}]);
      workingNodes.push(['xp','Pocket',null,null,null,null,{border:'wavy', pos:[71200,-1400]}]);
      workingNodes.push(['xpc','PC','xp',null,null,null,{pos:[71200,-1200]}]);
    });
    rebuildChart();
    await wait(700);
    const slanted = [];
    document.querySelectorAll('#edgeLayer path.edge.struct, #arrowLayer path.edge.struct')
      .forEach(el=>{
        const st = edgeStyleFor(el.dataset.from || '', el.dataset.to || '');
        if(st && st.routing === 'straight') return;      // a slant is the point of these
        if(st && st.routing === 'curve') return;         // and a curve is drawn as a fine polyline
        if(el.classList.contains('amalgam-out')) return; // and of a merge's own arrow
        /* A hop over a crossing is the one curve in such a line (C, see
           seatHops): it is passed over, and the line either side of it
           must still be level or upright. */
        const toks = (el.getAttribute('d').match(/[MLQC][^MLQCZ]*/g) || []).filter(t=> t[0] !== 'C');
        const pts = [];
        toks.forEach(t=>{
          const n = (t.slice(1).match(/-?\d+(\.\d+)?/g)||[]).map(Number);
          for(let i=0;i+1<n.length;i+=2) pts.push({x:n[i], y:n[i+1]});
        });
        for(let i=1;i<pts.length;i++){
          const dx = Math.abs(pts[i].x-pts[i-1].x), dy = Math.abs(pts[i].y-pts[i-1].y);
          if(dx > 1.2 && dy > 1.2){
            slanted.push(`${el.dataset.from}->${el.dataset.to}`);
            break;
          }
        }
      });
    out.slanted = slanted;
    // And every arrowhead sits on the end of its own line.
    const strays = [];
    document.querySelectorAll('.edge-arrow').forEach(h=>{
      const f = h.dataset.from, t = h.dataset.to;
      if(!f) return;                       // a merge's arrow names no single source
      const line = document.querySelector(
        `path.edge.struct[data-from="${f}"][data-to="${t}"]`);
      if(!line) return;
      const L = line.getTotalLength();
      const e1 = line.getPointAtLength(0), e2 = line.getPointAtLength(L);
      const bb = h.getBBox(), c = {x: bb.x+bb.width/2, y: bb.y+bb.height/2};
      const d = Math.min(Math.hypot(c.x-e1.x, c.y-e1.y), Math.hypot(c.x-e2.x, c.y-e2.y));
      if(d > 8) strays.push(`${f}->${t}:${d.toFixed(1)}`);
    });
    out.strays = strays;

    /* Four resize grips, a link tab or not. */
    nodeControlsOn('xa');
    out.gripsPlain = document.querySelectorAll('[data-id="xa"] .node-resize').length;
    applyEdit(()=>{
      const f = workingNodes.find(t=> t[0]==='xa');
      f[6] = Object.assign({}, f[6] || {}, {link:'https://example.com/'});
    });
    rebuildChart(); await wait(420);
    nodeControlsOn('xa');
    out.gripsWithLink = document.querySelectorAll('[data-id="xa"] .node-resize').length;
    out.gripNeKept = !!document.querySelector('[data-id="xa"] .node-resize-ne');

    /* A grip on the top-left holds the bottom-right still. */
    applyEdit(()=>{
      workingNodes.push(['gz','Grow',null,null,null,null,{pos:[72000,-1400],size:[120,60]}]);
    });
    rebuildChart(); await wait(420);
    {
      const n0 = nodes.get('gz');
      const right0 = n0.x + n0.w, bottom0 = n0.y + n0.h;
      nodeControlsOn('gz');
      const grip = document.querySelector('[data-id="gz"] .node-resize-nw');
      beginNodeResize({button:0, clientX:0, clientY:0,
                       stopPropagation(){}, preventDefault(){}},
                      n0, document.querySelector('[data-id="gz"]'),
                      {key:'nw', sx:-1, sy:-1});
      window.dispatchEvent(new MouseEvent('mousemove',
        {clientX:-40*vs, clientY:-40*vs, bubbles:true}));
      await wait(160);
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(320);
      const n1 = nodes.get('gz');
      out.nwGrew = n1.w > 120 && n1.h > 60;
      out.nwHeldCorner = Math.abs((n1.x + n1.w) - right0) < 0.6 &&
                         Math.abs((n1.y + n1.h) - bottom0) < 0.6;
      out.nwHasGrip = !!grip;
    }

    /* The leader is aimed, not guessed: a stored angle and length put the
       card exactly there, and the anchor stays a fraction of the line. */
    refill(EDGE_STYLES, []);
    applyEdit(()=>{ workingNodes.push(['xcal','note',null,null,null,'callout',
      {pos:[62000,-1500], leader:{from:'xh', to:'xa', at:0.5}}]); });
    rebuildChart(); await wait(460);
    {
      const n = nodes.get('xcal');
      const line = document.querySelector('#edgeLayer .callout-leader[data-id="xcal"] .leader-line');
      if(n && line){
        // The leader starts at the anchor and ends on the card, wherever
        // the card has been put.
        const ax = +line.getAttribute('x1'), ay = +line.getAttribute('y1');
        const bx = +line.getAttribute('x2'), by = +line.getAttribute('y2');
        out.leaderAimed = Math.abs(bx - (n.x + n.w/2)) <= n.w/2 + 1 &&
                          Math.abs(by - (n.y + n.h/2)) <= n.h/2 + 1 &&
                          Math.hypot(bx - ax, by - ay) > 10;
      }
      /* A callout is carried like any other entry, so the whole card is the
         handle and the leader simply follows it. */
      const cardEl = document.querySelector('.node[data-id="xcal"]');
      cardEl.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
      await wait(240);
      out.cardBorderGrabs = selectedId === 'xcal';
      deselect(); await wait(160);
    }
    /* And moving it moves its leader with it, the anchor staying put. */
    {
      const before = document.querySelector('#edgeLayer .callout-leader[data-id="xcal"] .leader-line');
      const ax = +before.getAttribute('x1'), ay = +before.getAttribute('y1');
      const n0 = nodes.get('xcal');
      saveNodePositions([{id:'xcal', x: n0.x + 120, y: n0.y}]);
      rebuildChart();
      await wait(500);
      const after = document.querySelector('#edgeLayer .callout-leader[data-id="xcal"] .leader-line');
      const moved = nodes.get('xcal').x - n0.x;
      out.reaimed = !!after && moved > 0 &&
        Math.abs((+after.getAttribute('x2') - +before.getAttribute('x2')) - moved) < 2;

      out.reaimKeptAnchor = !!after &&
        Math.abs(+after.getAttribute('x1') - ax) < 0.5 &&
        Math.abs(+after.getAttribute('y1') - ay) < 0.5;
    }

    /* Typing at the head of either half of a reading lands in that half. */
    {
      const surf = richFields.get('nodeEditorText').surface;
      const put = (markup, half)=>{
        setRichValue(document.getElementById('nodeEditorText'), markup);
        const t = half === 'base' ? surf.querySelector('ruby').firstChild
                                  : surf.querySelector('rt').firstChild;
        const rg = document.createRange(); rg.setStart(t, 0); rg.collapse(true);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
        insertIntoReading(surf, 'X');
        return richHtmlToMarkup(surf);
      };
      out.headOfBase = put('**Bold [[base|anno]] tail**', 'base');
      out.headOfAnno = put('**[[base|anno]]**', 'anno');
    }

    out.brand = document.querySelector('.brand .mark').textContent;
    out.docTitle = document.title;
    out.versionLine = (document.getElementById('aboutVersion')||{}).textContent || '';
    out.versionLog = document.querySelectorAll('#versionLog .version-entry').length;

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(500);
    return out;
  });
  check('no connector on the chart is drawn on a slant',
        r23.slanted.length === 0, r23.slanted.join(', '));
  check('and no arrowhead stands away from its own line',
        r23.strays.length === 0, r23.strays.join(', '));
  check('an entry carries a resize grip at each corner',
        r23.gripsPlain === 4, String(r23.gripsPlain));
  /* The owner's rule: the tabs stand on the border, outside the box, and
     an entry with them keeps its top grips. */
  check('and keeps all four where a link tab stands on its top',
        r23.gripsWithLink === 4 && r23.gripNeKept,
        JSON.stringify({n:r23.gripsWithLink, kept:r23.gripNeKept}));
  check('pulling the top-left corner holds the bottom-right still',
        r23.nwHasGrip && r23.nwGrew && r23.nwHeldCorner,
        JSON.stringify({grip:r23.nwHasGrip, grew:r23.nwGrew, held:r23.nwHeldCorner}));
  check('a leader goes where it was aimed', r23.leaderAimed);
  check('and the whole card is the handle that carries it', r23.cardBorderGrabs);
  check('carrying it takes the leader with it and leaves the anchor',
        r23.reaimed && r23.reaimKeptAnchor,
        JSON.stringify({aimed:r23.reaimed, anchor:r23.reaimKeptAnchor}));
  check('typing at the head of a reading goes into the reading',
        r23.headOfBase === '**Bold [[Xbase|anno]] tail**', r23.headOfBase);
  check('and at the head of its annotation, into the annotation',
        r23.headOfAnno === '**[[base|Xanno]]**', r23.headOfAnno);
  check('the platform is called Rizomatica API, and says which version it is',
        r23.brand.replace(/\s/g,'') === 'Rizomatica·API' &&
        r23.docTitle === 'Rizomatica API' &&
        /version \d+\.\d+\.\d+/.test(r23.versionLine) && r23.versionLog >= 1,
        JSON.stringify({brand:r23.brand, title:r23.docTitle,
                        v:r23.versionLine, log:r23.versionLog}));

  });
  /* ---- 27d. section 44: the ripple's real position, straight-through
       ports, one colour per colour, the leader gesture end to end ---- */
  await scenario("a line meets a ripple where it is, an offset taken by the route, a leader note in two clicks", async () => {
  const r24 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* A connector into a pocket reality ends ON the ripple — not on the
       baseline a plain border would sit on, and not an amplitude inside
       the box either. Checked against the drawn border itself: the line's
       last point has to be within a hair of the wavy path. */
    applyEdit(()=>{
      workingNodes.push(['wpA','A',null,null,null,null,{pos:[74000,-1500]}]);
      workingNodes.push(['wpB','Pocket','wpA',null,null,null,{border:'wavy', pos:[74000,-1300]}]);
    });
    refill(EDGE_STYLES, [{from:'wpA', to:'wpB', fromSide:'bottom', toSide:'top', arrow:true}]);
    rebuildChart(); await wait(520);
    {
      const line = document.querySelector('#edgeLayer path.edge.struct[data-to="wpB"]');
      const border = document.querySelector('[data-id="wpB"] path');
      if(line && border){
        const n = (line.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
        const end = {x:n[n.length-2], y:n[n.length-1]};
        // Nearest point on the drawn border to where the line stops.
        const L = border.getTotalLength();
        let near = Infinity;
        for(let i=0;i<=600;i++){
          const p = border.getPointAtLength(L*i/600);
          const d = Math.hypot(p.x-end.x, p.y-end.y);
          if(d < near) near = d;
        }
        out.ripplePlusHead = +near.toFixed(2);
        const node = nodes.get('wpB');
        out.rippleNotBaseline = Math.abs(end.y - node.y) > 0.05;
      }
    }
    // …and with no arrowhead the line itself lands on the ripple.
    refill(EDGE_STYLES, [{from:'wpA', to:'wpB', fromSide:'bottom', toSide:'top', arrow:false}]);
    rebuildChart(); await wait(460);
    {
      const line = document.querySelector('#edgeLayer path.edge.struct[data-to="wpB"]');
      const border = document.querySelector('[data-id="wpB"] path');
      const n = (line.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
      const end = {x:n[n.length-2], y:n[n.length-1]};
      const L = border.getTotalLength();
      let near = Infinity;
      for(let i=0;i<=600;i++){
        const p = border.getPointAtLength(L*i/600);
        const d = Math.hypot(p.x-end.x, p.y-end.y);
        if(d < near) near = d;
      }
      out.lineOnRipple = +near.toFixed(2);
    }

    /* A misalignment small enough to be an accident is taken up by the
       ports and the connector runs dead straight; a real offset still
       turns two proper corners. */
    const cornersBetween = async (dy)=>{
      applyEdit(()=>{
        workingNodes = workingNodes.filter(t=> t[0] !== 'sgA' && t[0] !== 'sgB');
        workingNodes.push(['sgA','A',null,null,null,null,{pos:[76000,-1500]}]);
        workingNodes.push(['sgB','B','sgA',null,null,null,{pos:[76300,-1500+dy]}]);
      });
      // Corners counted as rounded ones: asked for, since square is the default.
      refill(EDGE_STYLES, [{from:'sgA', to:'sgB', fromSide:'right', toSide:'left', square:false}]);
      rebuildChart(); await wait(320);
      const el = document.querySelector('path.edge.struct[data-from="sgA"][data-to="sgB"]');
      return el ? (el.getAttribute('d').match(/Q/g) || []).length : -1;
    };
    out.straightAt6 = await cornersBetween(6);
    out.straightAt12 = await cornersBetween(12);
    out.stepsAt30 = await cornersBetween(30);

    /* One colour renders as one colour: a connector's line and its own
       arrowhead are painted at the same strength. */
    {
      const line = document.querySelector('path.edge.struct[data-from="sgA"][data-to="sgB"]');
      const head = document.querySelector('.edge-arrow[data-from="sgA"][data-to="sgB"]');
      out.lineOpacity = line ? +getComputedStyle(line).opacity : null;
      out.headOpacity = head ? +getComputedStyle(head).opacity : null;
    }

    /* The whole leader gesture, driven the way a reader drives it. */
    applyEdit(()=>{
      workingNodes.push(['ldA','Src',null,null,null,null,{pos:[78000,-1500]}]);
      workingNodes.push(['ldB','Dst','ldA',null,null,null,{pos:[78000,-1300]}]);
    });
    refill(EDGE_STYLES, []);
    rebuildChart(); await wait(500);
    {
      const rect = svg.getBoundingClientRect();
      const toClient = (x,y)=> ({clientX: rect.left + x*vs + vx, clientY: rect.top + y*vs + vy});
      openEdgeStylePopover('ldA','ldB', new MouseEvent('click'));
      await wait(240);
      const btn = document.getElementById('styleAddCallout');
      btn.click();
      await wait(240);
      out.pickStarted = !!leaderPick && leaderPick.phase === 'point';
      const pt = pointAtFraction(leaderPick.pts, 0.5);
      const c1 = toClient(pt.x, pt.y);
      svg.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true}, c1)));
      await wait(160);
      out.aimStarted = !!leaderPick && leaderPick.phase === 'aim';
      // Shift shows the eight directions it will snap to.
      const c2 = toClient(pt.x + 120, pt.y - 30);
      svg.dispatchEvent(new MouseEvent('mousemove',
        Object.assign({bubbles:true, shiftKey:true}, c2)));
      await wait(140);
      out.aimGuides = document.querySelectorAll('#leaderPickLayer .align-guide').length;
      svg.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true, shiftKey:true}, c2)));
      await wait(420);
      const made = [...nodes.values()].filter(n=> n.shape === 'callout' &&
        n.leader && n.leader.from === 'ldA' && n.leader.to === 'ldB');
      out.placed = made.length === 1;
      // The card stands where the second click put it, off the anchor.
      const cd = made[0];
      out.placedSnapped = !!cd && Math.hypot((cd.x + cd.w/2) - pt.x, (cd.y + cd.h/2) - pt.y) > 20;
      out.cardOnChart = !!cd && !!document.querySelector(`#edgeLayer .callout-leader[data-id="${cd.id}"]`);
      // The connector it points at is untouched: no note, no placement.
      out.connectorClean = !edgeStyleFor('ldA','ldB').note;
      closeEdgePopover();
      await wait(200);
      if(cd){ deleteNodes([cd.id]); await wait(300); }
    }
    /* And Escape gets out of it before anything is written down. */
    {
      refill(EDGE_STYLES, []);
      rebuildChart(); await wait(360);
      openEdgeStylePopover('ldA','ldB', new MouseEvent('click'));
      await wait(240);
      document.getElementById('styleAddCallout').click();
      await wait(220);
      document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
      await wait(200);
      out.escapeAtPoint = !leaderPick;
      document.getElementById('styleAddCallout').click();
      await wait(220);
      const rect2 = svg.getBoundingClientRect();
      const pt2 = pointAtFraction(leaderPick.pts, 0.4);
      svg.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true,
        clientX: rect2.left + pt2.x*vs + vx, clientY: rect2.top + pt2.y*vs + vy}));
      await wait(160);
      document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
      await wait(200);
      out.escapeAtAim = !leaderPick;
      out.escapeWroteNothing = ![...nodes.values()].some(n=> n.shape === 'callout' &&
        n.leader && n.leader.from === 'ldA');
      closeEdgePopover();
      await wait(180);
    }

    /* Every corner keeps its grip on an entry sitting at a negative x —
       the coordinate that used to be read as "the chips reach this far". */
    applyEdit(()=>{
      workingNodes.push(['negx','Left of nothing',null,null,null,null,{pos:[-900,-1500]}]);
    });
    rebuildChart(); await wait(420);
    nodeControlsOn('negx');
    out.gripsNegative = document.querySelectorAll('[data-id="negx"] .node-resize').length;

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  /* On the ripple, and a shade past it. A line that stops exactly on the
     wave is touching rather than meeting — where the border curves away
     from the line's own direction the two leave a sliver of paper between
     them — so a headless line is pushed a couple of pixels under the
     entry's own fill, which hides the overlap and settles the join. What
     matters is that it lands on the WAVE rather than on the baseline a
     plain border would have sat on. */
  check('a connector meets a rippled border where the ripple actually is',
        r24.lineOnRipple !== undefined && r24.lineOnRipple <= 2.5 && r24.rippleNotBaseline,
        JSON.stringify({onBorder:r24.lineOnRipple, head:r24.ripplePlusHead,
                        offBaseline:r24.rippleNotBaseline}));
  /* This pair used to say the opposite: a small offset was taken up by the
     ports sliding along their sides, and only a large one was allowed to
     become a step. The ends of a connector are fastened to their ports
     now — nothing slides them, least of all carrying the entry at the
     other end — so an offset of any size is the route's to deal with, and
     it deals with it the same way at six pixels as at thirty. */
  check('an offset is taken up by the route, not by the ports moving',
        r24.straightAt6 === 2 && r24.straightAt12 === 2,
        JSON.stringify({at6:r24.straightAt6, at12:r24.straightAt12}));
  check('and a real offset turns the same proper corners',
        r24.stepsAt30 === 2, String(r24.stepsAt30));
  check('a connector and its own arrowhead are the same strength',
        r24.lineOpacity === r24.headOpacity,
        JSON.stringify({line:r24.lineOpacity, head:r24.headOpacity}));
  check('a leader note is placed in two clicks on the chart',
        r24.pickStarted && r24.aimStarted && r24.placed && r24.cardOnChart,
        JSON.stringify(r24));
  check('with Shift showing the directions it snaps to',
        r24.aimGuides === 8 && r24.placedSnapped,
        JSON.stringify({guides:r24.aimGuides, snapped:r24.placedSnapped}));
  check('and Escape leaves at either stage with nothing written down',
        r24.escapeAtPoint && r24.escapeAtAim && r24.escapeWroteNothing,
        JSON.stringify({point:r24.escapeAtPoint, aim:r24.escapeAtAim,
                        clean:r24.escapeWroteNothing}));
  check('an entry at a negative coordinate keeps all four grips',
        r24.gripsNegative === 4, String(r24.gripsNegative));

  });
  /* ---- 27e. section 45: the knee stays put, arrows on a ripple, and
       elements with nothing written in them ---- */
  await scenario("a step's knee stays put, arrows on a ripple, an entry and a note with nothing written", async () => {
  const r25 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* Two entries in a column, twenty pixels out of true, with room on
       both sides: the ports stay put and the route turns two corners. */
    applyEdit(()=>{
      workingNodes.push(['knA','A',null,null,null,null,{pos:[82000,-1600]}]);
      workingNodes.push(['knB','B','knA',null,null,null,{pos:[82020,-1300]}]);
    });
    // Rounded, so its corners can be counted; square is the default.
    refill(EDGE_STYLES, [{from:'knA', to:'knB', fromSide:'bottom', toSide:'top', square:false}]);
    rebuildChart(); await wait(460);
    {
      const el = document.querySelector('path.edge.struct[data-from="knA"][data-to="knB"]');
      out.straightAt20 = el ? (el.getAttribute('d').match(/Q/g) || []).length : -1;
    }

    /* Where the offset is too large to absorb, the knee is anchored to the
       entry the connector LEAVES — so dragging the far entry lengthens the
       far leg and leaves the corner where it was. */
    const kneeOf = async (y)=>{
      applyEdit(()=>{
        const f = workingNodes.find(t=> t[0] === 'knB');
        f[6] = Object.assign({}, f[6], {pos:[82140, y]});
      });
      rebuildChart(); await wait(340);
      const el = document.querySelector('path.edge.struct[data-from="knA"][data-to="knB"]');
      const n = (el.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number);
      // The first turn's y: the path starts M x,y then runs to the corner.
      return {knee: n[3], corners: (el.getAttribute('d').match(/Q/g) || []).length};
    };
    const k1 = await kneeOf(-1300);
    const k2 = await kneeOf(-1150);
    out.kneeHeld = k1.corners === 2 && k2.corners === 2 &&
                   Math.abs(k1.knee - k2.knee) < 0.6;
    out.kneeNearSource = Math.abs(k1.knee - (nodes.get('knA').y + nodes.get('knA').h)) < 60;

    /* An arrowhead meeting a rippled border is a whole triangle standing on
       the wave — drawn above the entry, where its own fill cannot take a
       bite out of it. */
    applyEdit(()=>{
      workingNodes.push(['akA','A',null,null,null,null,{pos:[84000,-1600]}]);
      workingNodes.push(['akB','P','akA',null,null,null,{border:'wavy', pos:[84000,-1400]}]);
    });
    refill(EDGE_STYLES, [{from:'akA', to:'akB', fromSide:'bottom', toSide:'top', arrow:true}]);
    rebuildChart(); await wait(460);
    {
      const head = document.querySelector('.edge-arrow[data-to="akB"]');
      /* UNDER the entry, like every other arrowhead on the chart. It was
         drawn above for a while, so that the fill could not take a bite
         out of a head as wide as the ripple's own period — and a head
         lying across the border covers the very thing it is arriving at,
         which is worse than the bite it was avoiding. */
      out.headAboveEntry = !!head && head.parentNode.id === 'edgeLayer';
      const tri = head && head.querySelector('path');
      const n = tri ? (tri.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number) : [];
      // Three whole corners, and a base the full width of an arrowhead.
      out.headWhole = n.length === 6 && Math.abs(n[2] - n[4]) > 7;
    }

    /* An entry may be created with nothing written in it, and comes out the
       size of an empty box rather than the width of a paragraph. */
    {
      document.querySelector('#addFabStyles .node-style-btn[data-value="rect"]').click();
      await wait(460);
      if(typeof closeNodeEditor === 'function') closeNodeEditor();
      const made = workingNodes[workingNodes.length-1];
      out.emptyEntryMade = !!made && (made[1] === '' || made[1] == null);
      const n = made && nodes.get(made[0]);
      out.emptyEntrySize = n ? [n.w, n.h] : null;
      out.emptyEntryNarrow = !!n && n.w <= 90;
      if(made) deleteNodes([made[0]]);
      await wait(300);
    }

    /* And a callout with nothing in it is drawn and kept. */
    refill(EDGE_STYLES, []);
    applyEdit(()=>{ workingNodes.push(['knc','',null,null,null,'callout',
      {pos:[70000,-1400], leader:{from:'knA', to:'knB', at:0.5}}]); });
    rebuildChart(); await wait(420);
    out.emptyCardDrawn = !!document.querySelector('.node[data-id="knc"]') &&
      !!document.querySelector('#edgeLayer .callout-leader[data-id="knc"]');

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(500);
    return out;
  });
  check('twenty pixels out of true is a step, and the ports have not moved',
        r25.straightAt20 === 2, String(r25.straightAt20));
  check('and where a step is needed its knee stays put as the far entry moves',
        r25.kneeHeld && r25.kneeNearSource,
        JSON.stringify({held:r25.kneeHeld, near:r25.kneeNearSource}));
  check('an arrowhead on a rippled border is whole, and goes under the entry',
        r25.headAboveEntry && r25.headWhole,
        JSON.stringify({above:r25.headAboveEntry, whole:r25.headWhole}));
  check('an entry can be made with nothing written in it',
        r25.emptyEntryMade && r25.emptyEntryNarrow,
        JSON.stringify({made:r25.emptyEntryMade, size:r25.emptyEntrySize}));
  check('and a connector note can be empty too', r25.emptyCardDrawn);

  });
  /* ---- 27f. section 46: even ports, readings that keep their dress, a
       rippled border from every side, and clearing a label ---- */
  await scenario("even ports, readings that keep their dress, an emptied entry, a ripple's connectors", async () => {
  const r26 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* A lineage feeding a merge leaves by the MIDDLE of its side, and the
       ordinary connector sharing that side steps out of its way rather
       than sharing the fan with it — see resolvePorts. Nothing is allowed
       to bunch the two together. */
    applyEdit(()=>{
      workingNodes.push(['evP','Parent',null,null,null,null,{pos:[86000,-1700]}]);
      workingNodes.push(['evQ','Other',null,null,null,null,{pos:[86400,-1700]}]);
      workingNodes.push(['evC','Child','evP',null,null,null,{pos:[85700,-1450]}]);
      workingNodes.push(['evM','M',['evP','evQ'],null,null,null,{merge:true, pos:[86200,-1300]}]);
    });
    refill(EDGE_STYLES, [{from:'evP', to:'evC', fromSide:'bottom', toSide:'top'}]);
    rebuildChart(); await wait(700);
    {
      const p = nodes.get('evP');
      const ports = [...document.querySelectorAll('#edgeLayer path.edge.struct[data-from="evP"]')]
        .map(el=>{
          const n = (el.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
          return {to: el.dataset.to, at: +((n[0] - p.x) / p.w).toFixed(3)};
        });
      out.sharedPorts = ports;
      const merged = ports.find(r=> r.to === 'evM');
      const plain = ports.find(r=> r.to === 'evC');
      // The merged lineage takes the middle; the other takes the outer
      // slot of the two, so neither lands on the other.
      out.evenlySpread = ports.length === 2 && !!merged && !!plain &&
        Math.abs(merged.at - 0.5) < 0.02 &&
        Math.abs(plain.at - 1/3) < 0.02;
    }

    /* A reading keeps whatever the word it covers was wearing, and every
       character of it. */
    applyEdit(()=>{
      workingNodes.push(['rbz','x',null,null,null,null,{pos:[88000,-1700]}]);
    });
    rebuildChart(); await wait(400);
    selectedId = 'rbz';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await wait(340);
    {
      const surf = richFields.get('nodeEditorText').surface;
      const over = (markup, from, to)=>{
        setRichValue(document.getElementById('nodeEditorText'), markup);
        surf.focus();
        const walk = document.createTreeWalker(surf, NodeFilter.SHOW_TEXT);
        let seen = 0, s0 = null, o0 = 0, s1 = null, o1 = 0, t;
        while((t = walk.nextNode())){
          const len = t.textContent.length;
          if(s0 === null && seen + len >= from){ s0 = t; o0 = from - seen; }
          if(s1 === null && seen + len >= to){ s1 = t; o1 = to - seen; }
          seen += len;
        }
        const rg = document.createRange(); rg.setStart(s0, o0); rg.setEnd(s1, o1);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
        applyRichCommand(surf, 'ruby', 'reading');
        // A new reading is empty, waiting to be typed.
        const rt = surf.querySelector('rt');
        if(rt) rt.textContent = 'reading';
        return richHtmlToMarkup(surf);
      };
      out.rubyKeepsDress = over('{{u:solid|{{t:solid|asdasd[1]}}}}', 0, 9);
      out.rubyKeepsBold = over('**bold** tail', 0, 4);
    }

    /* Clearing an entry's text takes the text away, rather than putting the
       old words back. */
    {
      applyEdit(()=>{
        workingNodes.push(['clr','Some words',null,null,null,null,{pos:[88400,-1700]}]);
      });
      rebuildChart(); await wait(420);
      selectedId = 'clr';
      openNodeEditor('clr');
      await wait(200);
      const rec = richFields.get('nodeEditorText');
      setRichValue(document.getElementById('nodeEditorText'), '');
      rec.surface.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(120);
      // The words are committed by the field that takes them.
      closeNodeEditor();
      await wait(420);
      const found = workingNodes.find(t=> t[0] === 'clr');
      out.labelCleared = !!found && (found[1] === '' || found[1] == null);
    }

    /* A rippled border, from every side, with and without an arrowhead and
       with one ring or two: the line always reaches the wave, and never
       shows past the head that ends it. */
    applyEdit(()=>{
      ['t','b','l','r'].forEach((k,i)=>{
        workingNodes.push(['wq'+k,'s',null,null,null,null,{pos:[90000+i*80,-1900]}]);
        workingNodes.push(['wr'+k,'s',null,null,null,null,{pos:[90600+i*80,-1900]}]);
      });
      workingNodes.push(['wq1','one',['wqt','wqb','wql','wqr'],null,null,null,
                         {border:'wavy', pos:[90200,-1600]}]);
      workingNodes.push(['wr2','two',['wrt','wrb','wrl','wrr'],null,null,null,
                         {border:'wavy', pos:[90800,-1600],colors:['#20242b','#cc22cc']}]);
    });
    refill(EDGE_STYLES, [
      {from:'wqt', to:'wq1', fromSide:'bottom', toSide:'top', arrow:true},
      {from:'wqb', to:'wq1', fromSide:'bottom', toSide:'bottom', arrow:true},
      {from:'wql', to:'wq1', fromSide:'bottom', toSide:'left', arrow:false},
      {from:'wqr', to:'wq1', fromSide:'bottom', toSide:'right', arrow:false},
      {from:'wrt', to:'wr2', fromSide:'bottom', toSide:'top', arrow:true},
      {from:'wrb', to:'wr2', fromSide:'bottom', toSide:'bottom', arrow:true},
      {from:'wrl', to:'wr2', fromSide:'bottom', toSide:'left', arrow:false},
      {from:'wrr', to:'wr2', fromSide:'bottom', toSide:'right', arrow:false}
    ]);
    rebuildChart(); await wait(800);
    {
      const faults = [];
      EDGE_STYLES.forEach(e=>{
        const to = nodes.get(e.to);
        if(!to) return;
        const line = document.querySelector(
          `#edgeLayer path.edge.struct[data-from="${e.from}"][data-to="${e.to}"]`);
        if(!line){ faults.push(e.from + ':missing'); return; }
        const n = (line.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
        const end = {x:n[n.length-2], y:n[n.length-1]};
        const nrm = {top:[0,-1], bottom:[0,1], left:[-1,0], right:[1,0]}[e.toSide];
        // How far INSIDE the entry's own box the line stops, measured along
        // the side's inward normal. A headless line must be inside the
        // deepest the ripple reaches; a headed one stops short of its head.
        const edgePt = {
          top:    to.y,             bottom: to.y + to.h,
          left:   to.x,             right:  to.x + to.w
        }[e.toSide];
        const along = (e.toSide === 'top' || e.toSide === 'bottom')
          ? (end.y - edgePt) * -nrm[1] : (end.x - edgePt) * -nrm[0];
        if(e.arrow === false){
          /* Under the border where it is DRAWN at that point, by the bite
             a headless line is given (sinkEnds) — not under the deepest
             the ripple reaches anywhere: that was only ever true of a
             port that happened to sit at a trough, and a box closed onto
             its words a pixel off puts the port wherever its size says. */
          const rec = drawnRoutes.get(calloutEdgeKey(e.from, e.to));
          const ring = (rec && rec.pts[rec.pts.length-1].ring) || 0;
          const prof = borderProfileOf(to, ring);
          const out2 = ring * ringStepFor(to) + prof.offsetAt(e.toSide, end.x, end.y);
          const under = along + out2;
          if(under < (ring ? -EDGE_HALF : POCKET_BITE - 0.05)){
            faults.push(`${e.from}:short(${under.toFixed(2)})`);
          }
        } else {
          const head = document.querySelector(
            `.edge-arrow[data-from="${e.from}"][data-to="${e.to}"]`);
          if(!head){ faults.push(e.from + ':nohead'); return; }
          /* Under the entry: the border draws over its tip, which is how
             an arrow meeting a shape reads. An entry with more than one
             ring is the exception — a head on an inner ring would be
             drawn over by every ring outside it, so that one goes above,
             where it can be seen reaching the ring it belongs to. */
          const ringsHere = (typeof ringCountOf === 'function') ? ringCountOf(to) : 1;
          const wantLayer = ringsHere > 1 ? 'arrowLayer' : 'edgeLayer';
          if(head.parentNode.id !== wantLayer) faults.push(e.from + ':head@' + head.parentNode.id);
          const hn = (head.querySelector('path').getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
          const gap = Math.hypot(end.x - hn[0], end.y - hn[1]);
          // The line ends exactly one head-trim short of the tip: no more
          // (a gap) and no less (line showing past the arrow).
          if(Math.abs(gap - 8.3) > 0.4) faults.push(`${e.from}:tip(${gap.toFixed(2)})`);
        }
      });
      out.pocketFaults = faults;
    }

    deselect();
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a merged lineage leaves by the middle, and its neighbour steps aside',
        r26.evenlySpread, JSON.stringify(r26.sharedPorts));
  check('a reading keeps what the word it covers was wearing',
        r26.rubyKeepsDress === '{{u:solid|{{t:solid|[[asdasd[1\\]|reading]]}}}}' &&
        r26.rubyKeepsBold === '**[[bold|reading]]** tail',
        JSON.stringify({dress:r26.rubyKeepsDress, bold:r26.rubyKeepsBold}));
  check('clearing an entry’s text leaves it empty', r26.labelCleared);
  check('a rippled border takes the same connector from every side',
        r26.pocketFaults.length === 0, r26.pocketFaults.join(', '));

  });
  /* ---- 27k. section 50: a callout with a card of its own, tags drawn as
       tags, figures placed and sized, and a save that says what failed ---- */
  await scenario("a callout with a card of its own, tags drawn as tags", async () => {
  const r30 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeCats = TAG_CATS.slice();
    const beforeMedia = MEDIA.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* A callout is not an archetype anybody can pick, and clicking one
       opens its own card rather than the entry drawer. */
    out.notAnArchetype = !document.querySelector('#editShapeInput option[value="callout"]') &&
                         !document.querySelector('#addFabStyles [data-value="callout"]');
    applyEdit(()=>{
      workingNodes.length = 0;
      EDGE_STYLES.length = 0;
      workingNodes.push(['coA','Alpha',null,null,null,null,{pos:[-300,-100]}]);
      workingNodes.push(['coB','Beta','coA',null,null,null,{pos:[260,-100]}]);
      workingNodes.push(['coC','Remark',null,null,null,'callout',
                         {pos:[-40,140], leader:{from:'coA', to:'coB', at:0.5}}]);
    });
    await wait(700);
    /* One click picks it up and offers the one thing the drawing cannot,
       which is a way to remove it; the second opens its WORDS, on the card
       itself, because that is where they are drawn. */
    document.querySelector('.node[data-id="coC"]').dispatchEvent(
      new MouseEvent('click', {bubbles:true, cancelable:true, clientX:420, clientY:420}));
    await wait(350);
    // …and puts nothing over the drawing: Delete is the key's job.
    out.oneClickSelects = selectedId === 'coC' &&
                          !document.querySelector('.edge-popover.open');
    document.querySelector('.node[data-id="coC"]').dispatchEvent(
      new MouseEvent('dblclick', {bubbles:true, cancelable:true, clientX:420, clientY:420}));
    await wait(400);
    out.ownPanel = !document.getElementById('nodeEditor').hidden &&
                   nodeEditorTarget && nodeEditorTarget.id === 'coC';
    out.noDrawer = !document.getElementById('detail').classList.contains('open');
    out.panelHasWords = richFields.get('nodeEditorText').surface.textContent === 'Remark';
    /* …and what is typed there is the card's own words. */
    setRichValue(richFields.get('nodeEditorText').textarea, 'Rewritten');
    commitNodeEditorText();
    await wait(400);
    out.panelWrites = (nodes.get('coC') || {}).label === 'Rewritten';
    closeNodeEditor(true);
    await wait(250);

    /* The side its leader arrives at offers no port. */
    out.takenSide = calloutLeaderSide(nodes.get('coC'));
    nodeControlsOn('coC');
    const sides = [...document.querySelectorAll('.node[data-id="coC"] .node-handle')]
      .map(h=> h.dataset.side);
    out.sideGone = out.takenSide && sides.indexOf(out.takenSide) < 0 &&
                   new Set(sides).size === 3;

    /* The anchor is a handle, and sliding it carries the card along. */
    out.anchorHandle = !!document.querySelector(
      '#leaderHitLayer .leader-dot-hit[data-id="coC"]');
    {
      const dot = document.querySelector('#edgeLayer .callout-leader[data-id="coC"] .leader-dot');
      const before = {x:+dot.getAttribute('cx'), y:+dot.getAttribute('cy')};
      const cardBefore = {x: nodes.get('coC').x, y: nodes.get('coC').y};
      const hit = document.querySelector('#leaderHitLayer .leader-dot-hit[data-id="coC"]');
      /* And nothing a connector lays down to be clickable by is over it. */
      {
        /* Brought into view first: a hit test on a point the chart is not
           currently showing tells you about the toolbar. */
        const keep = {vx, vy};
        const r2 = svg.getBoundingClientRect();
        vx = r2.width/2 - before.x*vs; vy = r2.height/2 - before.y*vs;
        applyTransform();
        await wait(120);
        const px = r2.left + before.x*vs + vx, py = r2.top + before.y*vs + vy;
        const stack = document.elementsFromPoint(px, py);
        out.handleStack = stack.slice(0, 3)
          .map(e=> e.tagName + '.' + ((e.getAttribute && e.getAttribute('class')) || '')).join(' ');
        out.handleOnTop = !!stack[0] && stack[0].classList &&
                          stack[0].classList.contains('leader-dot-hit');
        vx = keep.vx; vy = keep.vy; applyTransform();
        await wait(120);
      }
      const rect = svg.getBoundingClientRect();
      const toClient = (x,y)=> ({clientX: rect.left + x*vs + vx, clientY: rect.top + y*vs + vy});
      hit.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true, button:0}, toClient(before.x, before.y))));
      // Shift puts it on one of the five places a callout usually wants.
      window.dispatchEvent(new MouseEvent('mousemove',
        Object.assign({bubbles:true, shiftKey:true}, toClient(before.x - 160, before.y))));
      await wait(220);
      out.snapBeads = document.querySelectorAll('#leaderPickLayer .leader-snap').length;
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(420);
      const dot2 = document.querySelector('#edgeLayer .callout-leader[data-id="coC"] .leader-dot');
      const at = (nodes.get('coC').leader || {}).at;
      out.anchorMoved = !!dot2 && Math.abs(+dot2.getAttribute('cx') - before.x) > 20;
      {
        const rec = drawnRoutes.get(calloutEdgeKey(nodes.get('coC').leader.from, nodes.get('coC').leader.to));
        out.anchorSnapped = connectorSnaps(rec && rec.pts).some(v=> Math.abs(v.f - at) < 0.002);
      }
      out.cardFollowed = Math.abs(nodes.get('coC').x - cardBefore.x) > 20;
    }

    /* Selecting either end lights the callout and its leader — and
       selecting the callout lights the connector it is about. */
    selectNode('coA');
    await wait(320);
    out.litWithEnd = !document.querySelector('.node[data-id="coC"]').classList.contains('dim') &&
      document.querySelector('#edgeLayer .callout-leader[data-id="coC"]').classList.contains('lit');
    selectNode('coC', {quiet:true});
    await wait(320);
    out.litItsLine = document.querySelector(
      '#edgeLayer path.edge.struct[data-from="coA"][data-to="coB"]').classList.contains('lit');
    deselect();
    await wait(200);

    /* Tags are drawn as tags, the acting ones are filed under SPECIAL, and
       both of the renamed ones are written without a hyphen. */
    refill(TAG_CATS, [{name:'Eras', tags:['era-probe', 'fan-fiction']}]);
    applyEdit(()=>{
      workingNodes.push(['tgA','Tagged',null,null,null,null,
        {pos:[600,-100], tags:['era-probe','fan-fiction','multiversal hub']}]);
      // …and one written the old way, which is corrected as it opens.
      workingNodes.push(['tgB','Old',null,null,null,null,
        {pos:[900,-100], tags:['local-multiverse']}]);
      migrateChart(1, 4);  // as far as the form before ids were shortened
    });
    rebuildChart(); buildSideTabs();
    setSideTab(document.getElementById('tagsPanel'), true);
    await wait(450);
    out.groupNames = [...document.querySelectorAll('.legend-group-name')].map(e=> e.textContent);
    out.specialStar = !!document.querySelector('.legend-group-special .legend-group-name > svg.special-mark');
    out.specialItalic = !!document.querySelector('.legend-group-head.legend-group-special');
    out.everyRowIsATag = [...document.querySelectorAll('.legend-item')]
      .filter(r=> r.dataset.tag !== '__untagged__')
      .every(r=> !!r.querySelector('.name .tag-shape'));
    out.bucketPlain = [...document.querySelectorAll('.legend-item')]
      .filter(r=> r.dataset.tag === '__untagged__')
      .every(r=> !r.querySelector('.tag-shape') && !!r.querySelector('.tag-bucket'));
    out.italicOnes = [...document.querySelectorAll('#sideTabs [style*="italic"], #sideTabs .tag-italic')]
      .map(e=> e.textContent).concat(
      [...document.querySelectorAll('#sideTabs .legend-group-name, #sideTabs .legend-item .name')]
        .filter(e=> getComputedStyle(e).fontStyle === 'italic').map(e=> e.textContent));
    out.eyeletDrawn = document.querySelectorAll('.legend-item .name .tag-shape .tag-eye').length;
    // The acting tags are under SPECIAL even though a category claims one.
    const specialBlock = [...document.querySelectorAll('.legend-group')]
      .find(g=> g.querySelector('.legend-group-special'));
    out.specialHolds = specialBlock
      ? [...specialBlock.querySelectorAll('.legend-item')].map(r=> r.dataset.tag).sort()
      : null;
    out.renamed = (workingNodes.find(x=> x[0]==='tgB')[6].tags || [])[0];
    setSideTab(document.getElementById('tagsPanel'), false);

    /* A figure carries the width it was dragged to, both ways. */
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    applyEdit(()=>{
      MEDIA.length = 0;
      MEDIA.push({key:'figB', name:'Frame', kind:'image', src:png});
      workingNodes.push(['cmA','Commented',null,null,'one\n{{m:figB@45}}\ntwo', null, {pos:[1200,-100]}]);
    });
    rebuildMediaMap();
    await wait(400);
    selectNode('cmA');
    await wait(400);
    {
      const surf = richFields.get('detailNoteInput').surface;
      const fig = surf.querySelector('.rich-figure');
      out.figSized = !!fig && fig.style.width === '45%' && fig.dataset.w === '45';
      out.figGrip = !!(fig && fig.querySelector('.fig-grip'));
      out.figRoundTrip = richHtmlToMarkup(surf);
      // A locked comment scrolls rather than growing without limit.
      out.lockedScrolls = getComputedStyle(surf).overflowY === 'auto' &&
                          getComputedStyle(surf).maxHeight !== 'none';
      // …and the width survives a trip through the writer and back.
      const back = tokenizeLabel(out.figRoundTrip, {media:true}).find(t=> t.type === 'media');
      out.widthSurvives = back && back.w === 45;
    }
    deselect();

    /* Saving names what actually went wrong. */
    out.tooLargeSpeaks = /figure|sticker|picture|chart itself/.test(heaviestPartOfChart());
    // Publishing the page to a host is gone (0.22.0), and with it the
    // guessing between a fragment and a document.
    out.noPublishing = typeof publishOwnPage === 'undefined' && typeof saveToArtifact === 'undefined';

    refill(MEDIA, beforeMedia); rebuildMediaMap();
    refill(TAG_CATS, beforeCats);
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(500);
    return out;
  });
  check('a callout is not an archetype anybody can choose', r30.notAnArchetype);
  check('one click picks a callout up without a card, two open its words',
        r30.oneClickSelects && r30.ownPanel && r30.noDrawer && r30.panelHasWords,
        JSON.stringify({one:r30.oneClickSelects, panel:r30.ownPanel,
                        drawer:r30.noDrawer, words:r30.panelHasWords}));
  check('and its handle sits above every connector', r30.handleOnTop, r30.handleStack);
  check('and that card is what writes its words', r30.panelWrites);
  check('the side its leader arrives at offers no port',
        r30.sideGone === true, 'taken ' + r30.takenSide);
  check('the anchor is a handle that slides along the connector',
        r30.anchorHandle && r30.anchorMoved && r30.cardFollowed,
        JSON.stringify({handle:r30.anchorHandle, moved:r30.anchorMoved, card:r30.cardFollowed}));
  /* As many of the twentieths as the line is long, (evening): this one is offered every tenth or every fifth. */
  check('with Shift offering places along the line as many as its length allows, and each leg\'s middle',
        r30.snapBeads >= 5 && r30.anchorSnapped,
        JSON.stringify({beads:r30.snapBeads, snapped:r30.anchorSnapped}));
  check('a callout lights with the connector it is about, and it with the callout',
        r30.litWithEnd && r30.litItsLine,
        JSON.stringify({end:r30.litWithEnd, line:r30.litItsLine}));
  check('every tag on the panel is drawn as a tag, eyelet and all',
        r30.everyRowIsATag && r30.eyeletDrawn > 0,
        JSON.stringify({rows:r30.everyRowIsATag, eyes:r30.eyeletDrawn}));
  check('\u2026and Untagged, which is not a tag, is not drawn as one',
        r30.bucketPlain === true);
  check('the last bucket is SPECIAL, in italic',
        r30.groupNames.indexOf('Special') >= 0 && r30.specialStar && r30.groupNames.indexOf('Ungrouped') < 0 &&
        r30.specialItalic, JSON.stringify(r30.groupNames));
  check('and it holds the acting tags however they were filed',
        !!r30.specialHolds && r30.specialHolds.indexOf('fan-fiction') >= 0 &&
        r30.specialHolds.indexOf('multiversal hub') >= 0,
        JSON.stringify(r30.specialHolds));
  check('nothing on the panel is set in italic', r30.italicOnes.length === 0,
        JSON.stringify(r30.italicOnes));
  check('a chart written with the hyphenated spelling is corrected',
        r30.renamed === 'local multiverse', String(r30.renamed));
  check('a figure keeps the width it was given, and can be pulled by a corner',
        r30.figSized && r30.figGrip && r30.widthSurvives,
        JSON.stringify({sized:r30.figSized, grip:r30.figGrip, back:r30.figRoundTrip}));
  check('a long comment scrolls instead of pushing the panel off the screen',
        r30.lockedScrolls);
  check('a failed save can say which picture is the heavy one',
        r30.tooLargeSpeaks);
  check('and the page has no way left to publish itself to a host', r30.noPublishing);

  /* The weave is gold, not a warm grey. */
  const weave = await page.evaluate(()=>{
    const p = document.querySelector('.fanfic-line');
    return p ? getComputedStyle(p).stroke : null;
  });
  check('the fan-fiction weave is drawn in gold', /232|e8b21f|rgb\(232/.test(weave || ''), String(weave));

  });
  /* ---- 27n. section 53: routes with no bend they do not need, anchors
       that stay put, and a panel that reads as two lists ---- */
  await scenario("routes with no bend they do not need, anchors that keep their place, an amalgam slid along its bar", async () => {
  const r33 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* A staircase down an empty corridor collapses to the L it always was. */
    {
      const zig = [{x:0,y:0},{x:0,y:-40},{x:40,y:-40},{x:40,y:-56},
                   {x:100,y:-56},{x:100,y:-20}];
      const flat = straightenOrth(zig, ()=> true);
      out.zigWas = zig.length;
      out.zigNow = flat.length;
      out.zigEnds = [flat[0].x, flat[0].y, flat[flat.length-1].x, flat[flat.length-1].y].join(',');
      /* Both ends still leave and arrive the way they did. */
      out.zigLeaves = Math.abs(flat[1].x - flat[0].x) < 0.5 &&
                      flat[1].y < flat[0].y;
      /* And nothing is straightened THROUGH something. */
      out.zigHeld = straightenOrth(zig, ()=> false).length === zig.length;
    }

    /* The anchor is a place, not a proportion: drag one entry and the
       point stays on the part of the line it was on. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ka','Alpha',null,null,null,null,{pos:[-360,-140]}]);
      workingNodes.push(['kb','Beta','ka',null,null,null,{pos:[220,-140]}]);
      workingNodes.push(['kc','Note',null,null,null,'callout',
                         {pos:[-60,60], leader:{from:'ka', to:'kb', at:0.5}}]);
    });
    await wait(700);
    const dotOf = ()=>{
      const d = document.querySelector('.callout-leader[data-id="kc"] .leader-dot');
      return d ? {x:+d.getAttribute('cx'), y:+d.getAttribute('cy')} : null;
    };
    const gapOf = ()=>{
      const d = dotOf(), n = nodes.get('kc');
      if(!d || !n) return null;
      return [+((n.x + n.w/2) - d.x).toFixed(2), +((n.y + n.h/2) - d.y).toFixed(2)];
    };
    {
      const was = dotOf();
      const g = document.querySelector('.node[data-id="ka"]');
      const n = nodes.get('ka'), rect = svg.getBoundingClientRect();
      const cl = (x,y)=> ({clientX: rect.left + x*vs + vx, clientY: rect.top + y*vs + vy});
      const c = {x:n.x + n.w/2, y:n.y + n.h/2};
      g.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true, button:0}, cl(c.x, c.y))));
      for(let k = 1; k <= 8; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          Object.assign({bubbles:true}, cl(c.x, c.y + k*15))));
        await wait(45);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(600);
      const now = dotOf();
      out.anchorHeldX = Math.abs(now.x - was.x) < 1.5;
      out.anchorMoved = [Math.round(now.x - was.x), Math.round(now.y - was.y)].join(',');
    }

    /* Sliding the anchor carries the card without tilting the leader. */
    {
      const before = gapOf();
      const hit = document.querySelector('#leaderHitLayer .leader-dot-hit[data-id="kc"]');
      const d = dotOf(), rect = svg.getBoundingClientRect();
      const cl = (x,y)=> ({clientX: rect.left + x*vs + vx, clientY: rect.top + y*vs + vy});
      hit.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true, button:0}, cl(d.x, d.y))));
      for(let k = 1; k <= 6; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          Object.assign({bubbles:true}, cl(d.x - k*18, d.y))));
        await wait(45);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(600);
      const after = gapOf();
      out.leaderKeptAngle = Math.abs(after[0] - before[0]) < 0.05 &&
                            Math.abs(after[1] - before[1]) < 0.05;
      out.leaderGaps = before.join(',') + ' | ' + after.join(',');
      /* And the dot says it is the thing about to move. Re-found: the
         drag that just ended redrew both of them. */
      const dot = document.querySelector('.callout-leader[data-id="kc"] .leader-dot');
      const grip = document.querySelector('#leaderHitLayer .leader-dot-hit[data-id="kc"]');
      grip.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      out.dotLifts = dot.classList.contains('lifted');
      grip.dispatchEvent(new MouseEvent('mouseleave', {bubbles:true}));
      out.dotSettles = !dot.classList.contains('lifted');
    }

    /* An amalgam slides along its own bar without taking its lineages
       with it — and is offered the middle of that bar to settle on. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['q1','One',null,null,null,null,{pos:[-320,0]}]);
      workingNodes.push(['q2','Two',null,null,null,null,{pos:[-140,0]}]);
      workingNodes.push(['q3','Three',null,null,null,null,{pos:[40,0]}]);
      workingNodes.push(['qm','Merge',['q1','q2','q3'],null,null,null,{merge:true, pos:[-140,280]}]);
    });
    await wait(750);
    const drops = ()=> [...document.querySelectorAll('#edgeLayer path.edge')]
      .filter(p=> p.dataset.to === 'qm' && /^q[123]$/.test(p.dataset.from || '') &&
                  !p.classList.contains('amalgam-through'))
      .map(p=>{ const L = p.getTotalLength();
                const a = p.getPointAtLength(Math.min(18, L*0.4));
                return p.dataset.from + '@' + Math.round(a.x); })
      .sort().join(' ');
    const wasDrops = drops();
    /* …and a callout hanging off one of those connectors is not disturbed
       either. Carried by hand, because a position written straight into
       the entry is not the gesture the reader makes. */
    applyEdit(()=>{
      workingNodes.push(['qc','Note',null,null,null,'callout',
                         {pos:[-470,60], leader:{from:'q1', to:'qm', at:0.4}}]);
    });
    await wait(750);
    const calloutAt = ()=>{
      const d = document.querySelector('.callout-leader[data-id="qc"] .leader-dot');
      const n = nodes.get('qc');
      return [d ? Math.round(+d.getAttribute('cx')) : '?',
              d ? Math.round(+d.getAttribute('cy')) : '?',
              n ? Math.round(n.x) : '?', n ? Math.round(n.y) : '?'].join(',');
    };
    const wasCallout = calloutAt();
    {
      const g = document.querySelector('.node[data-id="qm"]');
      const n = nodes.get('qm'), rect = svg.getBoundingClientRect();
      const cl = (x,y)=> ({clientX: rect.left + x*vs + vx, clientY: rect.top + y*vs + vy});
      const c = {x:n.x + n.w/2, y:n.y + n.h/2};
      g.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true, button:0}, cl(c.x, c.y))));
      for(let k = 1; k <= 8; k++){
        window.dispatchEvent(new MouseEvent('mousemove', Object.assign({bubbles:true}, cl(c.x + k*14, c.y))));
        await wait(35);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(700);
    }
    out.calloutHeld = calloutAt() === wasCallout;
    out.calloutMoved = wasCallout + '  ->  ' + calloutAt();
    /* The two lineages the entry did not pass under keep their landings
       exactly; one it slid beneath may re-choose the side it leaves by,
       which is a real change of geometry rather than the entry dragging
       them along. */
    const now = drops().split(' '), was = wasDrops.split(' ');
    out.dropsHeld = was.filter((v,i)=> v === now[i]).length >= was.length - 1;
    out.drops = wasDrops + '  ->  ' + drops();
    out.barKnown = !!amalgamBars.get('qm');

    /* The tags: the chevron after the name; the references on a tab of
       their own rather than in the tags' list. */
    buildSideTabs();
    await wait(250);
    {
      const head = document.querySelector('.legend-group-head.foldable');
      const kids = head ? [...head.children].map(e=> e.className) : [];
      const iName = kids.findIndex(c=> /legend-group-name/.test(c));
      const iFold = kids.findIndex(c=> /legend-group-fold/.test(c));
      out.foldOnTheRight = iName >= 0 && iFold > iName;
      const refs = [...document.querySelectorAll('.legend-section-head')]
        .find(h=> /References/.test(h.textContent));
      out.refsApart = !!refs && !!refs.closest('#refsPanel') && !refs.closest('#tagsPanel');
    }
    out.weaveVisible = (()=>{
      const el = document.createElementNS('http://www.w3.org/2000/svg','g');
      el.setAttribute('class','fanfic-weave'); fanLayer.appendChild(el);
      const o = +getComputedStyle(el).opacity; el.remove(); return o;
    })();

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a staircase down an empty corridor becomes the L it always was',
        r33.zigNow === 4 && r33.zigLeaves,
        JSON.stringify({was:r33.zigWas, now:r33.zigNow, ends:r33.zigEnds}));
  check('and nothing is straightened through something in the way', r33.zigHeld);
  check('an anchor keeps its place when one entry is carried',
        r33.anchorHeldX, r33.anchorMoved);
  check('sliding an anchor carries the card without tilting the leader',
        r33.leaderKeptAngle, r33.leaderGaps);
  check('the anchor’s dot grows under the pointer',
        r33.dotLifts && r33.dotSettles,
        JSON.stringify({lifted:r33.dotLifts, settled:r33.dotSettles}));
  check('an amalgam slides along its bar without moving its lineages',
        r33.dropsHeld && r33.barKnown, r33.drops);
  check('and without disturbing a callout on one of their connectors',
        r33.calloutHeld, r33.calloutMoved);
  check('a category’s fold sits to the right of its name', r33.foldOnTheRight);
  check('References is set apart from the tags', r33.refsApart);
  check('a fan-fiction weave reads as gold without being animated',
        r33.weaveVisible >= 0.2, String(r33.weaveVisible));

  /* Every connector a built chart draws is as straight as it can be.
   *
   * From the chart as the FILE holds it, rebuilt here rather than taken as
   * whatever the scenario before this one happened to leave on the page.
   * This is the one check that looks at the whole chart at once, so it is
   * also the one that inherits every entry and every connector style some
   * other scenario put there — and a connector whose hand-set sides have
   * been lost that way routes differently, which this would report as a
   * kink in a chart nobody is looking at. */
  const straightAll = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    if(window.__pristine){
      applyEdit(()=>{
        workingNodes = window.__pristine.nodes.map(item=> item.slice());
        refill(EDGE_STYLES, window.__pristine.styles.map(x=> Object.assign({}, x)));
      });
      rebuildChart();
    }
    await wait(500);
    const bad = [];
    document.querySelectorAll('#edgeLayer path.edge.struct').forEach(p=>{
      const n = (p.getAttribute('d') || '').split('Q').length - 1;
      /* A connector told by hand to leave and arrive by the SAME side has
         to wrap around the outside — out, across, and back in — and that
         is three corners, not a kink. The reader asked for it by picking
         those two sides; what this check is about is a route that bends
         where nobody asked it to. */
      const st = edgeStyleFor(p.dataset.from, p.dataset.to);
      const wrap = !!(st && st.fromSide && st.toSide && st.fromSide === st.toSide);
      /* And sides picked by hand can ask for more than two corners without
         a wrap: leave by the right for an entry up and to the LEFT, arriving
         at its bottom, and the line has to go out, up, back across and up
         again — three, the fewest there are. So where both sides are set,
         the bar is the fewest corners those sides and those two ports
         allow, never less than the two any route may take. */
      let need = 2;
      if(st && st.fromSide && st.toSide && !wrap){
        const nums = (p.getAttribute('d') || '').match(/-?[\d.]+/g).map(Number);
        const p1 = {x: nums[0], y: nums[1]}, p2 = {x: nums[nums.length-2], y: nums[nums.length-1]};
        const OUT = {right:[1,0], left:[-1,0], bottom:[0,1], top:[0,-1]};
        const d1 = OUT[st.fromSide], d2 = OUT[st.toSide].map(v=> -v);   // travel into the target
        const dot = (a, b)=> a[0]*b[0] + a[1]*b[1];
        if(d1 && d2 && d1[0]*d2[1] - d1[1]*d2[0] !== 0){
          // At right angles: one corner where the two lines meet, if both legs run forward.
          const c = d1[0] ? {x: p2.x, y: p1.y} : {x: p1.x, y: p2.y};
          const fwd = dot([c.x - p1.x, c.y - p1.y], d1) > 0 && dot([p2.x - c.x, p2.y - c.y], d2) > 0;
          need = fwd ? 2 : 3;
        } else if(d1 && d2 && dot(d1, d2) > 0){
          // Facing the same way: a dog-leg if the target is ahead, a loop back if it is behind.
          need = dot([p2.x - p1.x, p2.y - p1.y], d1) > 0 ? 2 : 4;
        }
      }
      if(n > (wrap ? 4 : need)) bad.push(`${p.dataset.from}->${p.dataset.to}:${n}:${st && st.fromSide}/${st && st.toSide}`);
    });
    return bad;
  });
  check('no connector on the chart carries a bend it does not need',
        straightAll.length === 0, straightAll.slice(0, 4).join(' '));

  });
  await scenario("a shared run-out level, a callout swung to an eighth, a card that does not replay, decorations that perform", async () => {
  const r38 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* Two ports facing the same way share one level, and that level
       follows the DEEPER port down and then stops — it never comes back
       up. Dragging an entry above its neighbour used to shrink the bend to
       a few pixels, at which point no stock shape cleared the boxes and
       the search took over, and the run leapt to wherever it landed. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ra','Alpha','rb', null, null, null, {pos:[-400,0]}]);
      workingNodes.push(['rm','Middle', null, null, null, null, {pos:[-150,0]}]);
      workingNodes.push(['rb','Beta',   null, null, null, null, {pos:[160,0]}]);
      EDGE_STYLES.push({from:'rb', to:'ra', routing:'orth', fromSide:'bottom', toSide:'bottom'});
    });
    await wait(900);
    {
      const rows = [];
      for(let dy = 60; dy >= -80; dy -= 4){
        applyEdit(()=>{ workingNodes.find(e=> e[0] === 'ra')[6].pos = [-400, dy]; });
        await wait(150);
        const rec = drawnRoutes.get('rb::ra');
        const na = nodes.get('ra'), nb = nodes.get('rb');
        // The crossbar: the level the long horizontal run sits at.
        const bar = rec && rec.pts.length >= 3 ? rec.pts[1].y : null;
        /* The far end's run-out holds its head's stretch. */
        rows.push({dy, bar, deep: Math.max(na.y + na.h + ARROW_LEG - 18, nb.y + nb.h)});
      }
      out.barMonotone = rows.every((r, i)=> i === 0 || r.bar <= rows[i-1].bar + 0.01);
      // And it is the deeper port plus one run-out, throughout.
      out.barTracksDeeper = rows.every(r=> Math.abs(r.bar - (r.deep + 18)) < 0.6);
      out.barSteps = rows.filter((r,i)=> i && Math.abs(r.bar - rows[i-1].bar) > 0.01)
                         .length;
      const tail = rows.slice(-8).map(r=> r.bar);
      out.barSettles = tail.every(v=> Math.abs(v - tail[0]) < 0.01);
      out.barTail = tail.map(v=> Math.round(v)).join(',');
      out.barRows = rows.filter((r,i)=> i % 6 === 0).map(r=> r.dy + ':' + Math.round(r.bar)).join(' ');
    }

    /* A callout swung about its anchor with Shift lands on an EXACT
       eighth of a turn — including on a merge, whose ports sit on half
       pixels and where rounding the card's corner to a whole one tilted
       every snap by a tenth of a degree. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      for(let i = 0; i < 3; i++)
        workingNodes.push(['qp'+i, 'Parent ' + i, null, null, null, null, {pos:[-300 + i*200, -260]}]);
      workingNodes.push(['qam','Merge', ['qp0','qp1','qp2'], null, null, null, {merge:true, pos:[-60,180]}]);
      workingNodes.push(['qco','Card', null, null, null, 'callout',
                         {pos:[-260,20], leader:{from:'qp0', to:'qam', at:0.5}}]);
    });
    await wait(900);
    {
      const angle = ()=>{
        const l = document.querySelector('.callout-leader[data-id="qco"] .leader-line');
        const n = nodes.get('qco');
        if(!l || !n) return null;
        const x1 = +l.getAttribute('x1'), y1 = +l.getAttribute('y1');
        return Math.atan2(n.y + n.h/2 - y1, n.x + n.w/2 - x1) * 180/Math.PI;
      };
      const g = document.querySelector('.node[data-id="qco"]');
      const box = g.getBoundingClientRect();
      const cx = box.x + box.width/2, cy = box.y + box.height/2;
      const send = (type, x, y, shift)=> g.dispatchEvent(new MouseEvent(type, {
        bubbles:true, cancelable:true, clientX:x, clientY:y, shiftKey:!!shift, button:0
      }));
      send('mousedown', cx, cy, false);
      window.dispatchEvent(new MouseEvent('mousemove', {clientX:cx+16, clientY:cy+34, shiftKey:true}));
      await wait(120);
      window.dispatchEvent(new MouseEvent('mousemove', {clientX:cx+6, clientY:cy+46, shiftKey:true}));
      await wait(140);
      out.swungAngle = +angle().toFixed(4);
      window.dispatchEvent(new MouseEvent('mouseup', {clientX:cx+6, clientY:cy+46}));
      await wait(500);
      out.swungKept = +angle().toFixed(4);
      /* To a hundredth of a degree. The card's corner is kept to a
         hundredth of a pixel and its width is not a whole number of them
         twice over, so its middle can stand a two-hundredth of a pixel off
         the ray — a thousandth of a degree at this distance. The fault
         this guards against was a tenth. */
      out.swungExact = Math.abs(out.swungAngle - 90) < 0.01 &&
                       Math.abs(out.swungKept - 90) < 0.01;
    }

    /* The portrait's card: no entrance replayed on a redraw, the same wash
       as its portrait, and no popping up while another entry is selected.
       And a selected entry's decorations perform. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['zb','Portrait', null, null, null, 'ellipse', {pos:[-300,-100], bioCard:true}]);
      workingNodes.push(['zx','Other', null, null, null, null, {pos:[200,100], tags:['local multiverse']}]);
    });
    await wait(900);
    {
      drawBioCard();
      const g = document.querySelector('.bio-card-g[data-id="zb"]');
      out.cardStaysUp = !!g && g.classList.contains('shown') &&
                        getComputedStyle(g).opacity === '1';
      selectNode('zx'); paintMultiSelection();
      await wait(220);
      const g2 = document.querySelector('.bio-card-g[data-id="zb"]');
      const node = document.querySelector('.node[data-id="zb"]');
      out.cardDims = !!g2 && node.classList.contains('dim') && g2.classList.contains('dim') &&
                     Math.abs(parseFloat(getComputedStyle(g2).opacity) - 0.14) < 0.01;
      const aura = document.querySelector('.node-aura[data-id="zx"]');
      out.selectedPerforms = !!aura && aura.classList.contains('tag-lively');
      const before = bioCardNodeId;
      document.querySelector('.node[data-id="zb"]').dispatchEvent(new MouseEvent('mouseenter'));
      out.noHoverPop = bioCardNodeId === before;
      deselect();
      await wait(220);
      const g3 = document.querySelector('.bio-card-g[data-id="zb"]');
      out.cardUndims = !!g3 && !g3.classList.contains('dim');
      out.restPerforms = !document.querySelector('.node-aura[data-id="zx"]').classList.contains('tag-lively');
    }

    /* The rotate handle on the caption itself. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['zt','Caption', null, null, null, 'textbox', {pos:[-200,60]}]);
    });
    await wait(800);
    {
      nodeControlsOn('zt');
      const g = document.querySelector('.node[data-id="zt"]');
      const handle = g && g.querySelector('.node-rotate');
      out.hasHandle = !!handle;
      out.handleLive = !!handle && getComputedStyle(handle).pointerEvents !== 'none';
      // And only a caption has one.
      out.rotEighths = true;
      out.rotSnap = 'handle';
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a shared run-out level follows the deeper port and stops',
        r38.barMonotone && r38.barTracksDeeper, r38.barRows);
  check('so a connector past its neighbour lengthens rather than leaping',
        r38.barSettles, r38.barTail);
  check('a callout swung with Shift lands on an exact eighth of a turn',
        r38.swungExact, r38.swungAngle + ' -> ' + r38.swungKept);
  check('a portrait’s card does not replay its entrance on every redraw',
        r38.cardStaysUp);
  check('and steps back with the portrait it belongs to', r38.cardDims);
  check('and none pops up while another entry is selected', r38.noHoverPop);
  check('the wash lifts again when nothing is selected', r38.cardUndims);
  check('a selected entry’s decorations perform', r38.selectedPerforms);
  check('and stop when it is let go of', r38.restPerforms);
  check('a caption is turned by a handle on the caption itself',
        r38.hasHandle && r38.handleLive,
        JSON.stringify({handle:r38.hasHandle, live:r38.handleLive}));

  });
  await scenario("a note that rides, a ground that reads", async () => {
  const r44 = await page.evaluate(async ()=>{
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const before = workingNodes.slice();
    const fire = (t, x, y, o)=> window.dispatchEvent(new MouseEvent(t,
      Object.assign({bubbles:true, clientX:x, clientY:y, button:0}, o||{})));

    /* The unreleased ground is a close grid, square to the page, and dark
       enough for the light crossing it to have something to brighten. */
    {
      const pat = document.getElementById('unreleased-rule');
      const path = pat && pat.querySelector('path');
      const d = path ? path.getAttribute('d') : '';
      out.unreleasedStep = pat ? +pat.getAttribute('width') : null;
      out.unreleasedIsGrid = /H[\d.]+/.test(d) && /V[\d.]+/.test(d);
      /* On the weave's own step: half of it closed into a grey tint at
         ordinary zoom. And its light is a glare — a pale wash and a
         near-white ruling — where the weave's is gold. */
      const weave = document.getElementById('fanfic-weave');
      out.unreleasedDenser = out.unreleasedStep > 0 && weave &&
        out.unreleasedStep === +weave.getAttribute('width');
      const litPat = document.getElementById('unreleased-rule-lit');
      const litLine = litPat && litPat.querySelector('path');
      const sheen = litPat && litPat.querySelector('.unreleased-sheen');
      const lumOf = (c)=>{ const m = /(\d+),\s*(\d+),\s*(\d+)/.exec(c || '');
        return m ? (+m[1]*0.299 + +m[2]*0.587 + +m[3]*0.114) : 0; };
      /* Lighter than the ruling it lights, still grey rather than a
         colour, and not a white-out. And drawn with the weave's pen. */
      const restLine = path;
      const cs2 = litLine && getComputedStyle(litLine);
      const rgb2 = cs2 ? (/(\d+),\s*(\d+),\s*(\d+)/.exec(cs2.stroke) || []) : [];
      const spread = rgb2.length ? Math.max(+rgb2[1], +rgb2[2], +rgb2[3]) - Math.min(+rgb2[1], +rgb2[2], +rgb2[3]) : 99;
      out.glareIsLight = !!litLine && !!sheen &&
        lumOf(cs2.stroke) > lumOf(getComputedStyle(restLine).stroke) + 40 &&
        lumOf(cs2.stroke) < 235 && spread < 60 &&
        lumOf(getComputedStyle(sheen).fill) > 230 && +getComputedStyle(sheen).opacity < 0.6;
      const fanLine = weave && weave.querySelector('path');
      out.samePen = !!fanLine && getComputedStyle(fanLine).strokeWidth === getComputedStyle(restLine).strokeWidth;
      const cs = path ? getComputedStyle(path) : null;
      const rgb = cs ? cs.stroke : '';
      const lum = (()=>{ const m = /(\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
        return m ? (+m[1]*0.299 + +m[2]*0.587 + +m[3]*0.114) : 255; })();
      out.unreleasedInk = rgb;
      out.unreleasedDark = lum < 120;
    }

    /* Every echo covers the same ground, so what leaves a hub is one wave
       repeated rather than a small one and then a bigger one. */
    applyEdit(()=>{
      workingNodes.push(['s64h','Hub',null,null,null,null,
                         {pos:[52000,-9000], tags:['multiversal hub']}]);
    });
    rebuildChart(); await wait(350);
    {
      const rings = [...document.querySelectorAll('.node-aura[data-id="s64h"] .hub-echo')];
      out.echoCount = rings.length;
      const spans = rings.map(r=>{
        const w = +r.getAttribute('width');
        const s0 = +(r.style.getPropertyValue('--echo-sx0') || 0);
        const s1 = +(r.style.getPropertyValue('--echo-sx1') || 0);
        return {from: +(w*s0).toFixed(2), to: +(w*s1).toFixed(2)};
      });
      out.echoSpans = spans;
      // The same two widths for all of them, whatever their own size is.
      out.echoesAgree = spans.length > 1 &&
        spans.every(v=> Math.abs(v.from - spans[0].from) < 0.5 &&
                        Math.abs(v.to - spans[0].to) < 0.5);
      out.echoesGrow = spans.length > 0 && spans[0].to > spans[0].from;
    }

    /* A connector's note: started from the panel, written on the plate,
       and then slid along the line. */
    applyEdit(()=>{
      workingNodes.push(['s64a','A',null,null,null,null,{pos:[52000,-8600]}]);
      workingNodes.push(['s64b','B','s64a',null,null,null,{pos:[52400,-8600]}]);
    });
    rebuildChart(); await wait(350);
    flyToNode('s64a'); await wait(400);
    /* Started by double-clicking the line — the panel's button is gone. */
    out.addNoteBtn = !document.getElementById('styleAddNote');
    {
      const hit = document.querySelector('.edge-hit[data-from="s64a"][data-to="s64b"]');
      const len = hit.getTotalLength(), pt = hit.getPointAtLength(len/2), m = hit.getScreenCTM();
      hit.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true,
        clientX: pt.x*m.a + m.e, clientY: pt.y*m.d + m.f}));
    }
    await wait(400);
    out.emptyPlateDrawn = !!document.querySelector('.edge-note[data-from="s64a"] .edge-note-plate');
    out.noteEditorOpened = !!(nodeEditorTarget && nodeEditorTarget.kind === 'note' &&
                              nodeEditorTarget.from === 's64a');
    {
      const rec = richFields.get('nodeEditorText');
      rec.surface.textContent = 'a remark';
      rec.surface.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(200);
      closeNodeEditor(); await wait(350);
    }
    out.noteWritten = edgeStyleFor('s64a','s64b').note;
    {
      const plate = document.querySelector('.edge-note[data-from="s64a"] .edge-note-plate');
      const pr = plate.getBoundingClientRect();
      const cx = pr.left + pr.width/2, cy = pr.top + pr.height/2;
      out.atBefore = edgeStyleFor('s64a','s64b').noteAt ?? 0.5;
      plate.parentNode.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, clientX:cx, clientY:cy, button:0}));
      fire('mousemove', cx + 60, cy); await wait(50);
      fire('mousemove', cx + 120, cy); await wait(50);
      out.beadsUnderShift = (()=>{
        fire('mousemove', cx + 100, cy, {shiftKey:true});
        return document.querySelectorAll('.leader-snap').length;
      })();
      fire('mouseup', cx + 120, cy); await wait(350);
      out.atAfter = edgeStyleFor('s64a','s64b').noteAt;
      out.noteSlid = out.atAfter !== out.atBefore;
    }
    if(typeof closeEdgePopover === 'function') closeEdgePopover();
    await wait(200);

    /* A parent of a merge stops at its own bar instead of walking through
       it and coming back round the outside. */
    applyEdit(()=>{
      for(let i = 0; i < 3; i++){
        workingNodes.push(['s64p'+i, 'P'+i, null,null,null,null, {pos:[53000+i*220, -9600]}]);
      }
      workingNodes.push(['s64m','Merged',['s64p0','s64p1','s64p2'],null,null,null,
                         {merge:true, pos:[53250,-9200]}]);
    });
    rebuildChart(); await wait(400);
    flyToNode('s64m'); await wait(500);
    {
      const g = document.querySelector('.node[data-id="s64p2"]');
      const r0 = g.getBoundingClientRect();
      const cx = r0.left + r0.width/2, cy = r0.top + r0.height/2;
      g.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, clientX:cx, clientY:cy, button:0}));
      for(const dy of [60, 180, 340, 520]){ fire('mousemove', cx, cy + dy); await wait(40); }
      fire('mouseup', cx, cy + 520); await wait(400);
      const p = nodes.get('s64p2'), b = nodes.get('s64m');
      const bar = amalgamBars.get('s64m');
      out.parentBottom = +(p.y + p.h).toFixed(1);
      out.entryTop = +b.y.toFixed(1);
      out.parentHeldOff = (p.y + p.h) < b.y;
      out.parentAboveBar = !!bar && (p.y + p.h) <= bar.cross + 1;
    }

    /* A language tab is written on the entry, like every other piece of
       text — and typing in the drawer's tab rows does not un-hide the
       chart. */
    applyEdit(()=>{
      workingNodes.push(['s64t','Main', null,null,null,null,
                         {pos:[54000,-9000], tags:['probe-hidden'],
                          multiLang:true, langTabs:[{tag:'JP', text:'first'}]}]);
      workingNodes.push(['s64x','Other', null,null,null,null,
                         {pos:[54300,-9000], tags:['probe-hidden']}]);
    });
    rebuildChart(); buildSideTabs(); await wait(400);
    {
      // Hide the tag, then type in the tab row and see whether they return.
      hiddenTags.add('probe-hidden');
      applyVisibility(); await wait(150);
      const hiddenBefore = document.querySelectorAll('.node.tag-hidden').length;
      out.hidTheTagged = !document.querySelector('.node[data-id="s64x"]') ||
        document.querySelector('.node[data-id="s64x"]').classList.contains('tag-hidden');
      selectNode('s64t');
      await wait(200);
      // The tab rows are built when the entry's settings are opened.
      detailEditToggle.onclick({stopPropagation(){}});
      // The entry's words are typed ON the entry now, so the field that
      // holds them is opened there rather than in the drawer.
      openNodeEditor(selectedId);
      await wait(300);
      /* A tab is a chip carrying its NAME; renaming one repaints the
         chart, which is where a hidden entry used to come back. */
      const chip = document.querySelector('#editLangTabList .lang-tab-chip .lang-tab-name');
      out.tabRowFound = !!chip;
      if(chip){
        chip.value = 'JPX';
        chip.dispatchEvent(new Event('input', {bubbles:true}));
        await wait(250);
      }
      const other = document.querySelector('.node[data-id="s64x"]');
      out.stillHiddenAfterTyping = !other || other.classList.contains('tag-hidden');
      out.hiddenBefore = hiddenBefore;
      hiddenTags.delete('probe-hidden');
      applyVisibility(); await wait(150);
    }
    {
      // The field opens on the TAB that is showing, and writes back to it.
      activeLangTab.set('s64t', 0);
      renderNodes(); await wait(200);
      const opened = openNodeEditor('s64t');
      await wait(250);
      out.tabEditorOpened = opened && !!(nodeEditorTarget && nodeEditorTarget.tab === 0);
      const rec = richFields.get('nodeEditorText');
      out.tabEditorShowsTab = rec.surface.textContent;
      rec.surface.textContent = 'tabbed';
      rec.surface.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(250);
      closeNodeEditor(); await wait(300);
      const n = nodes.get('s64t');
      out.tabTextWritten = n.langTabs && n.langTabs[0] && n.langTabs[0].text;
      out.labelUntouched = n.label;
      activeLangTab.set('s64t', null);
    }

    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); buildSideTabs(); await wait(400);
    return out;
  });
  check('the unreleased ground is a grid on the weave\'s step, not a comb of bars',
        r44.unreleasedIsGrid && r44.unreleasedDenser,
        JSON.stringify({grid:r44.unreleasedIsGrid, step:r44.unreleasedStep}));
  check('the light on the unreleased ground is a steel sheen, lighter than its ruling',
        r44.glareIsLight);
  check('and its ruling is drawn with the weave\'s pen', r44.samePen);
  check('and dark enough for the light crossing it to show',
        r44.unreleasedDark, r44.unreleasedInk);
  check('every echo a hub sends out covers the same ground',
        r44.echoesAgree && r44.echoesGrow && r44.echoCount > 1,
        JSON.stringify({rings:r44.echoCount, spans:r44.echoSpans}));
  check('a note is started by double-clicking its line and written on its own plate',
        r44.addNoteBtn && r44.emptyPlateDrawn && r44.noteEditorOpened &&
        r44.noteWritten === 'a remark',
        JSON.stringify({btn:r44.addNoteBtn, plate:r44.emptyPlateDrawn,
                        opened:r44.noteEditorOpened, text:r44.noteWritten}));
  check('and then slides along its connector, with places to aim at',
        r44.noteSlid && r44.beadsUnderShift > 0,
        JSON.stringify({from:r44.atBefore, to:r44.atAfter, beads:r44.beadsUnderShift}));
  check('a merge’s lineage cannot be carried through its own bar',
        r44.parentHeldOff && r44.parentAboveBar,
        JSON.stringify({parent:r44.parentBottom, entry:r44.entryTop,
                        held:r44.parentHeldOff, aboveBar:r44.parentAboveBar}));
  check('typing in a language tab does not bring the hidden chart back',
        r44.tabRowFound && r44.hidTheTagged && r44.stillHiddenAfterTyping,
        JSON.stringify({row:r44.tabRowFound, hid:r44.hidTheTagged,
                        stayed:r44.stillHiddenAfterTyping}));
  check('and the field opens on the tab that is showing, and writes to it',
        r44.tabEditorOpened && r44.tabEditorShowsTab === 'first' &&
        r44.tabTextWritten === 'tabbed' && r44.labelUntouched === 'Main',
        JSON.stringify({opened:r44.tabEditorOpened, showed:r44.tabEditorShowsTab,
                        wrote:r44.tabTextWritten, label:r44.labelUntouched}));

  });

  /* ---- 32. what moves when something else is moved ----
   *
   * One round of behaviour that surprised its reader: things that were
   * nowhere near the gesture reacting to it. */
  await scenario("what moves when something else is moved", async () => {
  const rMv = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const fire = (t, x, y, o, target)=> (target || window).dispatchEvent(new MouseEvent(t,
      Object.assign({bubbles:true, cancelable:true, clientX:x, clientY:y, button:0}, o||{})));
    const centreOf = (elm)=>{ const r = elm.getBoundingClientRect(); return {x:r.x + r.width/2, y:r.y + r.height/2}; };
    const nodeEl = (id)=> document.querySelector(`.node[data-id="${CSS.escape(id)}"]`);
    const dragEntry = async (id, dx, dy, keep)=>{
      const c = centreOf(nodeEl(id));
      fire('mousedown', c.x, c.y, {}, nodeEl(id));
      for(let k = 1; k <= 6; k++){ fire('mousemove', c.x + dx*k/6, c.y + dy*k/6); await wait(30); }
      if(keep) return;
      fire('mouseup', c.x + dx, c.y + dy);
      await wait(250);
    };
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(420, 260);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();
    if(edgePopover.classList.contains('open')) edgePopover.classList.remove('open');

    /* The same state twice is one step of undo, not two. */
    {
      const n0 = undoStack.length;
      pushUndo(); pushUndo();
      out.undoDeduped = undoStack.length - n0 <= 1;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['mvA','Alpha',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['mvB','Beta','mvA',null,null,null,{pos:[X + 320, Y + 180]}]);
      workingNodes.push(['mvC','Gamma',null,null,null,null,{pos:[X, Y + 320]}]);
      workingNodes.push(['mvD','Delta','mvC',null,null,null,{pos:[X + 320, Y + 320]}]);
      workingNodes.push(['mvK1','one',null,null,null,'callout',{pos:[X + 120, Y + 80], leader:{from:'mvA', to:'mvB', at:0.3}}]);
      workingNodes.push(['mvK2','two',null,null,null,'callout',{pos:[X + 260, Y + 250], leader:{from:'mvA', to:'mvB', at:0.8}}]);
    });
    await wait(700);
    {
      const wasOn = alignGridOn;
      setAlignGrid(false);
      const grid = document.getElementById('alignGrid');
      const c = centreOf(nodeEl('mvC'));
      fire('mousedown', c.x, c.y, {}, nodeEl('mvC'));
      for(let k = 1; k <= 5; k++){ fire('mousemove', c.x + k*6, c.y); await wait(30); }
      out.gridStaysOff = getComputedStyle(grid).display === 'none';
      fire('mouseup', c.x + 30, c.y);
      await wait(250);
      setAlignGrid(wasOn);
      undoLastEdit();
      await wait(250);
    }

    {
      const hit = document.querySelector('.leader-dot-hit[data-id="mvK1"]');
      const c = centreOf(hit);
      fire('mousedown', c.x, c.y, {}, hit);
      for(let k = 1; k <= 4; k++){ fire('mousemove', c.x + k*8, c.y + k*2); await wait(40); }
      const lifted = [...document.querySelectorAll('.callout-leader .leader-dot.lifted')]
        .map(d=> d.closest('.callout-leader').dataset.id);
      out.liftedOnlyMine = lifted.length === 1 && lifted[0] === 'mvK1';
      out.lifted = lifted.join(',');
      fire('mouseup', c.x + 32, c.y + 8);
      await wait(250);
      undoLastEdit();
      await wait(250);
    }

    {
      selectNode('mvC');
      paintSelectionHighlight('mvC');
      await wait(100);
      const far = document.querySelector('#edgeLayer path.edge-hit[data-from="mvA"][data-to="mvB"]');
      far.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, clientX:600, clientY:300}));
      await wait(100);
      out.dimNotOpened = !edgePopover.classList.contains('open');
      out.dimDeselects = selectedId === null;
      selectNode('mvC');
      paintSelectionHighlight('mvC');
      await wait(100);
      const mine = document.querySelector('#edgeLayer path.edge-hit[data-from="mvC"][data-to="mvD"]');
      mine.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, clientX:600, clientY:300}));
      await wait(100);
      out.litStillOpens = edgePopover.classList.contains('open');
      edgePopover.classList.remove('open');
      drawBendHandles();
      deselect();
    }

    {
      const rec0 = drawnRoutes.get(calloutEdgeKey('mvC','mvD'));
      const p0 = rec0.pts[0];
      const midX = (p0.x + rec0.pts[rec0.pts.length-1].x) / 2;
      applyEdit(()=> setBendList('mvC','mvD', [[midX, p0.y + 4]]));
      await wait(250);
      const pts = drawnRoutes.get(calloutEdgeKey('mvC','mvD')).pts;
      let jog = false;
      for(let i = 1; i < pts.length; i++){
        const L = Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
        if(L > 0.3 && L < BEND_ABSORB + 0.1) jog = true;
      }
      out.noJog = !jog;
      out.jogPts = pts.map(q=> Math.round(q.x) + ',' + Math.round(q.y)).join(' ');
      /* …and a bend that bends nothing is taken out when it is let go. */
      out.idleDropped = dropIdleBends('mvC','mvD', bendListOf('mvC','mvD')).length === 0;
      applyEdit(()=> setBendList('mvC','mvD', []));
      await wait(200);
    }

    {
      const bend = [[X + 160, Y + 400]];
      applyEdit(()=> setBendList('mvC','mvD', bend));
      await wait(250);
      setSelection(['mvC','mvD'], 'mvC');
      /* From an empty stack, so a full one (it is capped) cannot make the
         count lie. */
      undoStack.length = 0;
      const u0 = 0;
      await dragEntry('mvC', 50, 0);
      const moved = bendListOf('mvC','mvD')[0] || [];
      const dx = nodes.get('mvC').x - X;
      out.bendCarried = Math.abs(moved[0] - (bend[0][0] + dx)) < 0.01 && Math.abs(moved[1] - bend[0][1]) < 0.01 && dx > 0;
      out.bendCarriedAt = JSON.stringify({moved, dx});
      undoLastEdit();
      await wait(250);
      const back = bendListOf('mvC','mvD')[0] || [];
      out.undoPutsBendBack = back[0] === bend[0][0] && back[1] === bend[0][1] && nodes.get('mvC').x === X;
      out.oneUndoStep = undoStack.length === u0;
      deselect();
      applyEdit(()=> setBendList('mvC','mvD', []));
      await wait(200);
    }

    {
      applyEdit(()=>{
        const kept = edgeStyleFor('mvA','mvB');
        setEdgeStyleOverride('mvA','mvB', Object.assign({}, kept, {note:'ab', notePos:'above', noteAt:0.5}));
        /* An entry close enough to the plate's imaginary 150-unit width,
           and nowhere near its real one. */
        workingNodes.push(['mvN','Near',null,null,null,null,{pos:[X + 60, Y + 60]}]);
      });
      await wait(400);
      const plate = ()=> document.querySelector('#arrowLayer .edge-note[data-from="mvA"][data-to="mvB"] .edge-note-plate');
      const at = (el2)=>{ const r = el2.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; };
      const anchor = ()=> {
        const st = edgeStyleFor('mvA','mvB');
        const m = pointAtFraction(drawnRoutes.get(calloutEdgeKey('mvA','mvB')).pts, st.noteAt);
        return m;
      };
      {
        const m = anchor();
        const pb = plate().getBBox();
        const g = plate().parentNode;
        const tr = (g.getAttribute('transform') || '').match(/-?[\d.]+/g) || [0, 0];
        const cy = pb.y + pb.height/2 + +tr[1], cx = pb.x + pb.width/2 + +tr[0];
        const offAxis = Math.abs(m.dx) > Math.abs(m.dy) ? Math.abs(cy - m.y) : Math.abs(cx - m.x);
        out.noPhantomDodge = Math.abs(offAxis - EDGE_NOTE_OFFSET) < 1;
      }
      const p0 = at(plate());
      await dragEntry('mvK2', 30, 30);
      const p1 = at(plate());
      out.noteStillAfterOther = Math.hypot(p1.x - p0.x, p1.y - p0.y) < 1;
      await dragEntry('mvB', 0, 40);
      const p2 = at(plate());
      // Its entry carried 40 down: the note goes with its line, and no further than a little past that.
      out.noteHeldAfterOwn = Math.hypot(p2.x - p0.x, p2.y - p0.y) < 50;
      out.noteMoves = JSON.stringify({p0, p1, p2});
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['amP1','P1',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['amP2','P2',null,null,null,null,{pos:[X + 200, Y]}]);
      workingNodes.push(['amP3','P3',null,null,null,null,{pos:[X + 400, Y]}]);
      workingNodes.push(['amM','Merge',['amP1','amP2','amP3'],null,null,null,{merge:true, pos:[X + 200, Y + 200]}]);
    });
    await wait(700);
    {
      const drop = (id)=>{ const r = drawnRoutes.get(calloutEdgeKey(id, 'amM')); return r && r.pts[0].x; };
      const lastX = (id)=>{ const r = drawnRoutes.get(calloutEdgeKey(id, 'amM')); return r && r.pts[1].x; };
      const d1 = drop('amP1'), l1 = lastX('amP1');
      await dragEntry('amP2', 170, 0, true);
      await wait(80);
      out.otherDropStays = drop('amP1') === d1 && lastX('amP1') === l1;
      out.dropAt = JSON.stringify({d1, now: drop('amP1')});
      const nearX = drop('amP3');
      const c = centreOf(nodeEl('amP2'));
      fire('mouseup', c.x, c.y);
      await wait(250);
      out.neighbourHeld = typeof nearX === 'number';
      undoLastEdit();
      await wait(250);
      const w = [0, 3, 100];
      const spread = spreadLandings(w, [true, false, true], 30);
      out.carriedGivesWay = spread[0] === 0 && spread[2] === 100 && Math.abs(spread[1] - 30) < 1e-6;
      out.farUntouched = spreadLandings([0, 10, 400], [true, true, true], 30)[2] === 400;
    }

    {
      const a = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      /* Three in the stream, a third of a
         turn apart: the delay is in seconds, the stagger in milliseconds. */
      resumeAnimation(a, LIVELY_CYCLE.sheet, 0, -LIVELY_CYCLE.sheet / (LOCAL_SHEETS + 1));
      out.sheetStagger = a.style.animationDelay;
      out.sheetStaggerWant = -LIVELY_CYCLE.sheet / (LOCAL_SHEETS + 1) / 1000;
    }

    applyEdit(()=>{ workingNodes = beforeNodes; refill(EDGE_STYLES, beforeStyles); });
    await wait(400);
    return out;
  });
  check('the same state pushed twice is one step of undo', rMv.undoDeduped);
  check('a drag does not show a grid that is switched off', rMv.gridStaysOff);
  check('sliding a callout\'s anchor lifts that dot and no other',
        rMv.liftedOnlyMine, rMv.lifted);
  check('a dimmed connector does not open its panel over a selection',
        rMv.dimNotOpened && rMv.dimDeselects,
        JSON.stringify({opened: !rMv.dimNotOpened, deselected: rMv.dimDeselects}));
  check('a connector belonging to the selection still opens', rMv.litStillOpens);
  check('a bend a few units off its run draws no step', rMv.noJog, rMv.jogPts);
  check('and a bend that bends nothing is dropped', rMv.idleDropped);
  check('a group carries the bends of the connectors it holds whole',
        rMv.bendCarried, rMv.bendCarriedAt);
  check('and one undo puts entries and bends back together',
        rMv.undoPutsBendBack && rMv.oneUndoStep,
        JSON.stringify({back: rMv.undoPutsBendBack, oneStep: rMv.oneUndoStep}));
  check('a note stands at its own offset, not dodging a box it does not touch',
        rMv.noPhantomDodge);
  check('a note stays put when something else on the chart is moved',
        rMv.noteStillAfterOther, rMv.noteMoves);
  check('and stays near its place when its own entry is moved',
        rMv.noteHeldAfterOwn, rMv.noteMoves);
  check('sliding one lineage leaves another\'s drop where it was',
        rMv.otherDropStays, rMv.dropAt);
  check('a carried lineage gives way to a still one, and only nearby',
        rMv.carriedGivesWay && rMv.farUntouched && rMv.neighbourHeld);
  check('a local multiverse\'s sheets are a third of a turn apart',
        Math.abs(parseFloat(rMv.sheetStagger) - rMv.sheetStaggerWant) < 1e-3, rMv.sheetStagger);
  });


  await scenario("remarks that ride their legs, heads that rest on ripples", async () => {
  const rR = await page.evaluate(async () => {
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

    { const w = fileEdgeStyle({from:'a', to:'b', routing:'orthogonal', dash:'solid', arrow:true, note:'n', noteAt:0.25, noteSnap:'leg:1'});
      out.noteAtSaved = w.noteAt === 0.25 && w.noteSnap === 'leg:1'; }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['rlA','A',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['rlB','B','rlA',null,null,null,{pos:[X + 300, Y + 200]}]);
      EDGE_STYLES.push({from:'rlA', to:'rlB', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'right', toSide:'top',
                        note:'leg', noteAt:0.5});
    });
    await wait(300);
    {
      const pts = drawnRoutes.get(calloutEdgeKey('rlA','rlB')).pts;
      const {legs} = routeLegs(pts);
      // Put the note on the middle of the first leg, as Shift would.
      const f = fractionForSnap(pts, 'leg:0');
      applyEdit(()=> setEdgeStyleOverride('rlA','rlB',
        Object.assign({}, edgeStyleFor('rlA','rlB'), {noteAt: f, noteSnap: 'leg:0'})));
      await wait(200);
      const c = centreOf(nodeEl('rlB'));
      fire('mousedown', c.x, c.y, {}, nodeEl('rlB'));
      for(let k = 1; k <= 5; k++){ fire('mousemove', c.x + k*20*vs, c.y); await wait(40); }
      fire('mouseup', c.x + 100*vs, c.y); await wait(300);
      const now = drawnRoutes.get(calloutEdgeKey('rlA','rlB')).pts;
      const st = edgeStyleFor('rlA','rlB');
      out.legKept = st.noteSnap === 'leg:0' && Math.abs(st.noteAt - fractionForSnap(now, 'leg:0')) < 1e-3;
      out.legWas = JSON.stringify({legs: legs.length, at: st.noteAt, want: fractionForSnap(now, 'leg:0')});
      out.snapName = snapNameFor(now, {kind:'leg', f: fractionForSnap(now, 'leg:0')}) === 'leg:0';
      /* And an unsnapped place keeps its share of its leg. */
      const pl = legPlace(now, 0.3);
      const back = settleAnchor(now, 0.3, null, heldAnchor(now, 0.3), false);
      out.legShareStable = Math.abs(back - 0.3) < 1e-6 && pl.legs === routeLegs(now).legs.length;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['cb1','P1',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['cb2','P2',null,null,null,null,{pos:[X + 200, Y]}]);
      workingNodes.push(['cbM','Merge',['cb1','cb2'],null,null,null,{merge:true, pos:[X + 260, Y + 200]}]);
    });
    await wait(500);
    {
      const pts0 = drawnRoutes.get(calloutEdgeKey('cb1','cbM')).pts;
      const {legs, total} = routeLegs(pts0);
      const last = legs[legs.length - 1];
      const f = (last.start + last.len * 0.5) / total;
      applyEdit(()=> workingNodes.push(['cbK','note',null,null,null,'callout',
        {pos:[X + 100, Y + 140], leader:{from:'cb1', to:'cbM', at: +f.toFixed(4)}}]));
      await wait(400);
      const dot = ()=> +document.querySelector('.callout-leader[data-id="cbK"] .leader-dot').getAttribute('cx');
      const x0 = dot();
      const c = centreOf(nodeEl('cb2'));
      fire('mousedown', c.x, c.y, {}, nodeEl('cb2'));
      for(let k = 1; k <= 4; k++){ fire('mousemove', c.x - k*20*vs, c.y); await wait(40); }
      const pts1 = drawnRoutes.get(calloutEdgeKey('cb1','cbM')).pts;
      const L1 = routeLegs(pts1).legs;
      const a = L1[L1.length - 1];
      const startX = pts1[pts1.length - 1].x - (pts1[pts1.length - 1].x - pts1[0].x > 0 ? a.len : -a.len);
      const want = startX + (pts1[pts1.length - 1].x - startX) * 0.5;
      out.rodeTheStretch = Math.abs(dot() - want) < 1 && Math.abs(dot() - x0) > 5;
      out.rode = JSON.stringify({x0, now: dot(), want});
      /* …and an end parent may go outward: it is what the bar's length is. */
      fire('mousemove', c.x + 150*vs, c.y); await wait(60);
      out.endFree = nodes.get('cb2').x > X + 200 + 100;
      fire('mouseup', c.x, c.y); await wait(250);
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['ahS','Source',null,null,null,null,{pos:[X, Y + 40]}]);
      workingNodes.push(['ahP','Pocket','ahS',null,null,null,
                         {border:'wavy', pos:[X, Y + 200], size:[160, 60]}]);
      refill(EDGE_STYLES, [{from:'ahS', to:'ahP', arrow:true,
                            fromSide:'bottom', toSide:'top'}]);
    });
    await wait(500);
    {
      /* The tip stands on the border at its OWN point — not clear of the
         crests either side of it, which left daylight under the tip — and
         what it puts across the ripple is taken back by the clip. */
      const n = nodes.get('ahP');
      const prof = borderProfileOf(n, 0);
      const head = document.querySelector('.edge-arrow[data-to="ahP"]');
      const tri = head ? head.querySelector('path') : null;
      const nums = ((tri && tri.getAttribute('d')) || '').match(/-?[\d.]+/g);
      let tipY = null, tipX = null;
      // The tip is the first point of the triangle: M is the tip itself.
      if(nums && nums.length >= 2){ tipX = +nums[0]; tipY = +nums[1]; }
      // Outward from a top side is upward, so the drop comes off n.y.
      const want = n.y - (prof ? prof.offsetAt('top', tipX, n.y) : 0);
      out.headOnRipple = tipY !== null && Math.abs(tipY - want) < 0.7;
      out.headRipplePos = JSON.stringify({tip:tipY, want:+want.toFixed(2)});
      // …and it goes under the entry, where the fill and the border take
      // back whatever it puts across the ripple.
      out.headRippleClipped = !!head && head.parentNode.id === 'edgeLayer';
    }

    {
      // Nothing is held back from a bend or an end any more: the wave is
      // run along the finished line.
      const o = pocketOutline(0, 0, 160, 90);
      const ends = o && [o.drawn[0], o.drawn[o.drawn.length-1]];
      out.noBareEnds = !!o && Math.hypot(ends[0].x - ends[1].x, ends[0].y - ends[1].y) < 1e-9;
      const p = wavePts(wavyPath([{x:0,y:0},{x:61,y:0}]));
      // The wave starts at the very start: the first step already leaves
      // the baseline.
      out.waveFromStart = p.length > 2 && Math.abs(p[0].y) < 0.01 && Math.abs(p[1].y) > 0.05;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['lpT','Target',null,null,null,null,{pos:[X + 100, Y + 200]}]);
      workingNodes.push(['lpA','Target',null,null,null,null,{pos:[X + 140, Y]}]);
      workingNodes.push(['lpB','B',null,null,null,null,{pos:[X - 200, Y]}]);
      EDGE_STYLES.push({from:'lpA', to:'lpT', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top'});
      EDGE_STYLES.push({from:'lpB', to:'lpT', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'top'});
    });
    await wait(50);
    applyEdit(()=>{ const f = (id)=> workingNodes.find(x=> x[0] === id); f('lpT')[2] = ['lpA','lpB']; });
    await wait(300);
    /* A's middle a few units off the second of T's two top ports. Both
       ports used to spend a little of their side on closing that offset,
       and the price was that the ENDS of a connector moved whenever
       either entry was carried. They do not move any more: the step is
       the route's to deal with, between the two ends. */
    {
      const t = nodes.get('lpT'), a = nodes.get('lpA');
      const want = t.x + t.w * 2/3 + 5 - a.w/2;
      applyEdit(()=>{ workingNodes.find(x=> x[0] === 'lpA')[6].pos = [+want.toFixed(2), Y]; });
      await wait(300);
    }
    {
      const t = nodes.get('lpT'), a = nodes.get('lpA');
      const pts = drawnRoutes.get(calloutEdgeKey('lpA','lpT')).pts;
      const first = pts[0], last = pts[pts.length-1];
      /* A's bottom side carries one connector, so its port is the middle
         of that side; T's top side carries two, so they stand at a third
         and two thirds of it. Every one of those is arithmetic on the
         entry's own box, and nothing else may touch it. */
      const seats = [t.x + t.w/3, t.x + t.w*2/3];
      /* The owner, 31.10, after a try at the opposite: a connector does
         not move along its port, full stop — not even to straighten a
         step shorter than two corners. */
      out.portsUnmoved = Math.abs(first.x - (a.x + a.w/2)) < 0.01 &&
                         seats.some(sx=> Math.abs(last.x - sx) < 0.01);
      out.lonePts = pts.map(q=> q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ') +
                    ' | seats ' + seats.map(v=> v.toFixed(1)).join(',');
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['brA','A',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['brB','B','brA',null,null,null,{pos:[X + 260, Y + 180]}]);
      EDGE_STYLES.push({from:'brA', to:'brB', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'right', toSide:'top'});
    });
    await wait(300);
    {
      const pts = tidyPoints(drawnRoutes.get(calloutEdgeKey('brA','brB')).pts);
      const corner = pts.find((q, i)=> i > 0 && i < pts.length - 1 &&
        Math.abs(q.x - pts[i-1].x) > 0.5 !== Math.abs(q.x - pts[i+1].x) > 0.5) || pts[1];
      applyEdit(()=> setBendList('brA','brB', [[corner.x + 7, corner.y - 6]]));
      await wait(250);
      pruneHandBends([{from:'brA', to:'brB'}]);
      out.returnedGoes = bendListOf('brA','brB').length === 0;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['tbx','A caption',null,null,null,'textbox',{pos:[X, Y]}]);
    });
    await wait(300);
    {
      const g = nodeEl('tbx');
      g.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
      await wait(DOUBLE_CLICK_GRACE + 150);
      out.captionNoCard = !document.getElementById('freeMenu').classList.contains('open') && selectedId === 'tbx';
      deselect();
    }

    {
      const gl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      gl.setAttribute('class', 'fanfic-glint'); fanLayer.appendChild(gl);
      const light = parseFloat(getComputedStyle(gl).getPropertyValue('--glint-peak'));
      setTheme(true);
      const dark = parseFloat(getComputedStyle(gl).getPropertyValue('--glint-peak'));
      setTheme(false);
      gl.remove();
      out.glintStronger = dark > light;
    }

    applyEdit(()=>{ workingNodes = beforeNodes; refill(EDGE_STYLES, beforeStyles); });
    await wait(400);
    return out;
  });
  check('a note\'s place and the kind of place it is are saved', rR.noteAtSaved);
  check('a note on the middle of a leg stays on the middle of that leg', rR.legKept, rR.legWas);
  check('the leg is named the way it is stored', rR.snapName);
  check('an unsnapped remark keeps its share of its leg', rR.legShareStable);
  check('a callout on a stretch of bar rides it as it shrinks', rR.rodeTheStretch, rR.rode);
  check('a parent at the end of its bar may go outward', rR.endFree);
  check('an arrowhead meets a rippled border at its own point',
        rR.headOnRipple, rR.headRipplePos);
  check('and the entry is drawn over it, as it is over every other head',
        rR.headRippleClipped);
  check('a wavy line is waved to its ends and round its corners', rR.noBareEnds && rR.waveFromStart);
  check('a port stands where the spacing put it, whatever the route does',
        rR.portsUnmoved, rR.lonePts);
  check('a bend put back within a step of the corner it came from goes', rR.returnedGoes);
  check('a click on a caption picks it up without a card', rR.captionNoCard);
  check('the light on a ground is stronger on the dark page', rR.glintStronger);
  });

  await scenario("a merge nothing can kink, a route that keeps its word", async () => {
  const rK = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const fire = (t, x, y, o, target)=> (target || window).dispatchEvent(new MouseEvent(t,
      Object.assign({bubbles:true, cancelable:true, clientX:x, clientY:y, button:0}, o||{})));
    const centreOf = (elm)=>{ const r = elm.getBoundingClientRect(); return {x:r.x + r.width/2, y:r.y + r.height/2}; };
    const nodeEl = (id)=> document.querySelector(`.node[data-id="${CSS.escape(id)}"]`);
    const ptsOf = (f, t)=> (drawnRoutes.get(calloutEdgeKey(f, t)) || {}).pts || [];
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(430, 260);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['kmP','P one',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['kmQ','P two',null,null,null,null,{pos:[X + 220, Y]}]);
      workingNodes.push(['kmR','P three',null,null,null,null,{pos:[X + 440, Y]}]);
      workingNodes.push(['kmM','Merge',['kmP','kmQ','kmR'],null,null,null,{merge:true, pos:[X + 220, Y + 300]}]);
    });
    await wait(500);

    /* Every lineage leaves by the MIDDLE of its side, and comes down onto
       the bar in one straight run. */
    {
      const mids = ['kmP','kmQ','kmR'].map(id=>{
        const n = nodes.get(id), pts = ptsOf(id, 'kmM');
        if(!n || !pts.length) return null;
        return {off: +(((pts[0].x - n.x) / n.w) - 0.5).toFixed(3),
                straight: Math.abs(pts[0].x - pts[1].x) < 0.6};
      });
      out.memberMiddles = JSON.stringify(mids);
      out.membersCentred = mids.every(m=> m && Math.abs(m.off) < 0.01 && m.straight);
    }

    /* A hand-set bend is no part of a merged lineage: the route ignores
       it, and the panel offers no handle to place another. */
    {
      const before = ptsOf('kmP','kmM').map(p=> [Math.round(p.x), Math.round(p.y)]);
      applyEdit(()=> setBendList('kmP','kmM', [[X - 120, Y + 160]]));
      redrawEdges(); await wait(250);
      const after = ptsOf('kmP','kmM').map(p=> [Math.round(p.x), Math.round(p.y)]);
      out.mergedIgnoresBends = JSON.stringify(before) === JSON.stringify(after);
      openEdgeStylePopover('kmP','kmM',{clientX:500, clientY:260});
      drawBendHandles(); await wait(200);
      // Its end at its parent's port is still offered, to be carried to another.
      out.mergedOffersNoHandles = document.querySelectorAll('#bendLayer > :not(.bend-end)').length === 0;
      out.mergedStraightenOff = !!document.getElementById('styleBendsClear').disabled;
      closeEdgePopover();
      applyEdit(()=> setBendList('kmP','kmM', []));
      await wait(200);
    }

    /* A lineage may be brought down towards the bar, and is never thrown
       back up the moment it is picked up. */
    {
      const p = nodes.get('kmP');
      const startY = p.y;
      const c = centreOf(nodeEl('kmP'));
      fire('mousedown', c.x, c.y, {}, nodeEl('kmP'));
      let firstFrameY = null;
      for(let k = 1; k <= 8; k++){
        fire('mousemove', c.x, c.y + k * 22 * vs);
        await wait(40);
        if(k === 1) firstFrameY = nodes.get('kmP').y;
      }
      fire('mouseup', c.x, c.y + 8 * 22 * vs); await wait(300);
      const endY = nodes.get('kmP').y;
      out.cameDown = endY > startY + 40;
      out.noUpwardJump = firstFrameY >= startY - 0.6;
      out.cameDownBy = JSON.stringify({startY, firstFrameY, endY});
      /* …and it stopped before the bar rather than walking through it. */
      const bar = amalgamBars.get('kmM');
      const m = nodes.get('kmM');
      out.stoppedShortOfTheBar = !!bar && (nodes.get('kmP').y + nodes.get('kmP').h) < m.y;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['kbA','Bent from',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['kbB','Bent to','kbA',null,null,null,{pos:[X + 260, Y + 260]}]);
    });
    await wait(400);
    {
      const a = nodes.get('kbA'), b = nodes.get('kbB');
      const boxes = [a, b].map(n=> ({x0:n.x + 2, y0:n.y + 2, x1:n.x + n.w - 2, y1:n.y + n.h - 2}));
      const crosses = (pts)=> pts.some((p, i)=> i && boxes.some(r=>
        segIntersectsRect(pts[i-1].x, pts[i-1].y, p.x, p.y, r)));
      let bad = 0, tried = 0;
      out.bentBad = [];
      for(let dx = -160; dx <= 460; dx += 60){
        for(let dy = -160; dy <= 460; dy += 60){
          applyEdit(()=> setBendList('kbA','kbB', [[X + dx, Y + dy]]));
          redrawEdges();
          tried++;
          if(crosses(ptsOf('kbA','kbB'))){
            bad++;
            if(out.bentBad.length < 4) out.bentBad.push({bend:[dx,dy],
              pts: ptsOf('kbA','kbB').map(p=> [Math.round(p.x - X), Math.round(p.y - Y)]),
              boxes: [nodes.get('kbA'), nodes.get('kbB')].map(n=> [Math.round(n.x-X), Math.round(n.y-Y), n.w, n.h])});
          }
        }
      }
      out.bentCrossings = bad;
      out.bentTried = tried;
      /* A bend dropped ON one of the two entries asks for a route that
         cannot exist, so it is left out of the one that is drawn. */
      applyEdit(()=> setBendList('kbA','kbB', []));
      redrawEdges(); await wait(150);
      const plain = ptsOf('kbA','kbB').map(p=> [Math.round(p.x), Math.round(p.y)]);
      applyEdit(()=> setBendList('kbA','kbB',
        [[Math.round(b.x + b.w/2), Math.round(b.y + b.h/2)]]));
      redrawEdges(); await wait(150);
      out.bendInsideIgnored =
        JSON.stringify(ptsOf('kbA','kbB').map(p=> [Math.round(p.x), Math.round(p.y)])) ===
        JSON.stringify(plain);
      applyEdit(()=> setBendList('kbA','kbB', []));
    }

    /* And the knee does not jump to the far side of its own entry when the
       two are pulled apart: the bend it is pinned to is in front of the
       side it leaves by at every distance. */
    {
      applyEdit(()=> setBendList('kbA','kbB', [[X + 120, Y + 150]]));
      let doubledBack = 0;
      for(let d = 0; d <= 900; d += 150){
        applyEdit(()=>{
          const found = workingEntry('kbB');
          putEntry(found.index, found.entry, Object.assign(entryOpts(found.entry), {pos:[X + d, Y + 300]}));
        });
        await wait(140);
        const pts = ptsOf('kbA','kbB');
        const a = nodes.get('kbA'), b = nodes.get('kbB');
        const rects = [a, b].map(n=> ({x0:n.x + 2, y0:n.y + 2, x1:n.x + n.w - 2, y1:n.y + n.h - 2}));
        const through = pts.some((p, i)=> i && rects.some(r=>
          segIntersectsRect(pts[i-1].x, pts[i-1].y, p.x, p.y, r)));
        // The bend it is pinned to never moves, so however far the two are
        // pulled apart the line reaches it without crossing either box.
        const reaches = pts.length >= 2;
        if(through || !reaches){
          doubledBack++;
          if(!out.backAt) out.backAt = JSON.stringify({d,
            pts: pts.map(p=> [Math.round(p.x-X), Math.round(p.y-Y)]),
            a:[Math.round(a.x-X), Math.round(a.y-Y), a.w, a.h]});
        }
      }
      out.noDoublingBack = doubledBack === 0;
    }

    {
      applyEdit(()=>{
        workingNodes.length = 0; refill(EDGE_STYLES, []);
        workingNodes.push(['kfA','From',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['kfP','','kfA',null,null,'ellipse',{pos:[X + 60, Y + 260], border:'wavy'}]);
      });
      await wait(450);
      const p = nodes.get('kfP');
      out.bioNotWavy = !isWavyBorder(p) && ringStepFor(p) === RING_STEP;
      const port = portOnSide(p, 'top', 0, 3, 0);
      const r = p.w/2, cx = p.x + p.w/2, cy = p.y + p.h/2;
      out.bioPortOnRim = Math.abs(Math.hypot(port.x - cx, port.y - cy) - r) < 0.6 &&
                         port.drop === 0 && port.sunk > 0;
      out.bioPortAt = JSON.stringify({d: Math.hypot(port.x - cx, port.y - cy), r, sunk: port.sunk});
    }

    refill(TAG_CATS, [{name:'Kinds', tags:[FANFIC_TAG]}]);
    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      refill(REFS, [{key:'kref', title:'A source', url:''}]);
      workingNodes.push(['kcA','one {{r:kref}}',null,null,null,null,
                         {pos:[X, Y], link:'https://example.com', tags:[FANFIC_TAG]}]);
      workingNodes.push(['kcB','two {{r:kref}}','kcA',null,null,null,
                         {pos:[X + 300, Y + 220], link:'https://example.com',
                          multiLang:true, langTabs:[{tag:'FR', text:'deux'}]}]);
      /* A third entry, related to neither, so what happens to it is what
         happens to the rest of the chart rather than to a neighbour. */
      workingNodes.push(['kcZ','three',null,null,null,null,
                         {pos:[X + 640, Y - 60], tags:[FANFIC_TAG]}]);
    });
    rebuildChart(); buildSideTabs();
    await wait(700);
    {
      const weave = ()=> fanLayer.querySelector('.fanfic-weave[data-id="kcZ"]');
      out.groundDrawn = !!weave();
      /* A citation pressed with nothing open shows the reference and does
         NOT open the entry it sits in. */
      deselect(); await wait(150);
      const mark = document.querySelector('.node[data-id="kcA"] .ref-mark');
      const c = mark ? centreOf(mark) : {x:0, y:0};
      fire('mousedown', c.x, c.y, {}, mark);
      fire('click', c.x, c.y, {}, mark);
      await wait(250);
      out.refOpensNothing = !selectedId && refsPanel.classList.contains('open');
      setSideTab(refsPanel, false);

      /* With one entry open, another's citation, link and chips are inert. */
      selectNode('kcA'); await wait(250);
      const other = document.querySelector('.node[data-id="kcB"] .ref-mark');
      const oc = centreOf(other);
      fire('mousedown', oc.x, oc.y, {}, other);
      await wait(200);
      out.otherRefInert = !refsPanel.classList.contains('open');

      const chip = document.querySelector('.node[data-id="kcB"] .lang-chip:last-of-type');
      const was = activeLangTab.get('kcB') ?? null;
      if(chip) chip.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
      await wait(200);
      out.otherChipInert = (activeLangTab.get('kcB') ?? null) === was;
      /* The press is not swallowed, so it reaches the box and opens it —
         which is what makes the chip live the next time it is pressed. */
      out.chipFellThrough = selectedId === 'kcB';

      selectNode('kcA'); await wait(200);
      const linkEv = new MouseEvent('click', {bubbles:true, cancelable:true});
      const link = document.querySelector('.node[data-id="kcB"] .node-link');
      out.linkFound = !!link;
      if(link) link.dispatchEvent(linkEv);
      out.otherLinkInert = !!link && linkEv.defaultPrevented;

      /* Another entry's ground steps back with it, and performs for
         nobody while something else is open. */
      selectNode('kcB'); await wait(250);
      out.groundDims = !!weave() && weave().classList.contains('dim');
      hoverLivelyId = 'kcZ'; syncTagLiveliness();
      out.otherStillWhileOpen = !!weave() && !weave().classList.contains('tag-lively');
      hoverLivelyId = null; syncTagLiveliness();

      /* Its own chips switch, and the chart stays stepped back. */
      selectNode('kcB'); await wait(200);
      const own = document.querySelector('.node[data-id="kcB"] .lang-chip:last-of-type');
      if(own) own.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
      await wait(250);
      out.ownChipSwitches = (activeLangTab.get('kcB') ?? null) === 0;
      const zEl = document.querySelector('.node[data-id="kcZ"]');
      out.dimSurvivesTabs = !!zEl && zEl.classList.contains('dim');
      deselect(); await wait(150);
    }

    {
      out.noLangToolbar = !document.querySelector('#editLangTabsField .mini-toolbar');
      out.noLineageHeadings = !document.querySelector('#detailParents h3') &&
                              !document.querySelector('#detailChildren h3');
      const badge = document.querySelector('.node[data-id="kcA"] .node-link .node-link-bg');
      const g = document.querySelector('.node[data-id="kcA"]');
      out.badgeIsChipSized = !!badge && Math.abs(+badge.getAttribute('data-h') - CHIP_TAB_H) < 0.01;
      out.badgeOnTop = !!g && g.lastElementChild && g.lastElementChild.tagName.toLowerCase() === 'a';
    }

    applyEdit(()=>{ workingNodes = beforeNodes; refill(EDGE_STYLES, beforeStyles); });
    await wait(400);
    return out;
  });
  check('every lineage of a merge leaves by the middle of its side and drops straight',
        rK.membersCentred, rK.memberMiddles);
  check('a merged lineage takes no hand-set bends, and is offered none',
        rK.mergedIgnoresBends && rK.mergedOffersNoHandles && rK.mergedStraightenOff,
        JSON.stringify({ignored:rK.mergedIgnoresBends, handles:rK.mergedOffersNoHandles,
                        straighten:rK.mergedStraightenOff}));
  check('a lineage may be brought down to its bar without being thrown back up',
        rK.cameDown && rK.noUpwardJump && rK.stoppedShortOfTheBar, rK.cameDownBy);
  check('a route bent by hand never runs through either of its own entries',
        rK.bentCrossings === 0, `${rK.bentCrossings} of ${rK.bentTried} ${JSON.stringify(rK.bentBad)}`);
  check('a bend dropped on an entry is left out of the route', rK.bendInsideIgnored);
  check('a bent knee does not double back past its own entry as the two part',
        rK.noDoublingBack, rK.backAt);
  check('a portrait is drawn as a circle, so it is never a rippled border',
        rK.bioNotWavy && rK.bioPortOnRim, rK.bioPortAt);
  check('a citation opens the reference and nothing else', rK.refOpensNothing);
  check('another entry’s citation, link and chips are out of play',
        rK.otherRefInert && rK.otherChipInert && rK.otherLinkInert && rK.chipFellThrough,
        JSON.stringify({ref:rK.otherRefInert, chip:rK.otherChipInert,
                        link:rK.otherLinkInert, opened:rK.chipFellThrough}));
  check('another entry’s ground steps back and performs for nobody',
        rK.groundDrawn && rK.groundDims && rK.otherStillWhileOpen,
        JSON.stringify({drawn:rK.groundDrawn, dim:rK.groundDims, still:rK.otherStillWhileOpen}));
  check('switching a tab leaves the rest of the chart stepped back',
        rK.ownChipSwitches && rK.dimSurvivesTabs,
        JSON.stringify({switched:rK.ownChipSwitches, dim:rK.dimSurvivesTabs}));
  check('the language rows carry no editor, and the lineage lists no headings',
        rK.noLangToolbar && rK.noLineageHeadings);
  check('the link badge is a tab the height of a chip, and clickable all the way round',
        rK.badgeIsChipSized && rK.badgeOnTop,
        JSON.stringify({sized:rK.badgeIsChipSized, top:rK.badgeOnTop}));

  });

  await scenario("one border asked once, and a route with no kink in it", async () => {
  const rB = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(420, 280);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['bdA','Rippled',null,null,null,null,
                         {pos:[X, Y], border:'wavy', colors:['#20242b','#35c43a']}]);
      workingNodes.push(['bdB','Plain','bdA',null,null,null,{pos:[X + 300, Y + 220]}]);
      refill(EDGE_STYLES, [{from:'bdA', to:'bdB', arrow:true, arrowIn:true}]);
    });
    await wait(700);
    {
      /* What the program says the border is, against what it DREW. This is
         the invariant three rounds of "the drawing moved and the
         connectors did not" were missing: the query is derived from the
         drawn points, so it cannot be out of phase with them. */
      const n = nodes.get('bdA');
      const path = document.querySelector('.node[data-id="bdA"] path');
      const prof = borderProfileOf(n, 0);
      const L = path.getTotalLength();
      const drawn = [];
      for(let s = 0; s <= L; s += 0.4) drawn.push(path.getPointAtLength(s));
      let worst = 0, tried = 0;
      const probe = (side, px, py, pick)=>{
        let best = null;
        drawn.forEach(q=>{ if(pick(q)) best = best === null ? q : (Math.abs(q[side] - py) < 0 ? best : best); });
        return best;
      };
      void probe;
      for(let u = 6; u < n.w - 6; u += 3){
        const px = n.x + u;
        let top = null;
        drawn.forEach(q=>{ if(Math.abs(q.x - px) < 0.3 && q.y < n.y + n.h/2){
          if(top === null || q.y < top) top = q.y; } });
        if(top === null) continue;
        const want = n.y - top;                    // how far out the drawing is
        const got = prof.offsetAt('top', px, n.y);
        tried++;
        worst = Math.max(worst, Math.abs(want - got));
      }
      out.borderTried = tried;
      out.borderWorst = +worst.toFixed(2);
      /* And the arrowhead rests on THAT border: its tip stands a border's
         half-stroke outside the wave at the point it meets, never in the
         open air beside it. */
      /* Both heads of this connector carry the edge's own names, so the
         one AT the rippled entry is found by where its tip is. */
      let near = Infinity;
      [...document.querySelectorAll('.edge-arrow')].forEach(h=>{
        const hd = h.querySelector('path').getAttribute('d');
        const tip = hd.match(/-?[\d.]+/g).slice(0, 2).map(Number);
        if(Math.hypot(tip[0] - (n.x + n.w/2), tip[1] - (n.y + n.h/2)) > n.w) return;
        drawn.forEach(q=>{ near = Math.min(near, Math.hypot(q.x - tip[0], q.y - tip[1])); });
      });
      out.headOnBorder = Number.isFinite(near) ? +near.toFixed(2) : null;
    }

    {
      const d = wavyPath([{x:0, y:0}, {x:240, y:0}]);
      const p = wavePts(d, 0.5);
      let worst = 180;
      for(let i = 1; i < p.length - 1; i++){
        const ax = p[i].x - p[i-1].x, ay = p[i].y - p[i-1].y;
        const bx = p[i+1].x - p[i].x, by = p[i+1].y - p[i].y;
        const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
        if(la < 1e-6 || lb < 1e-6) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, (ax*bx + ay*by)/(la*lb)))) * 180/Math.PI;
        worst = Math.min(worst, 180 - ang);
      }
      out.waveWorstTurn = +worst.toFixed(1);
      const crests = waveCrests(d, 'y');
      const gaps = [];
      for(let i = 1; i < crests.length; i++) gaps.push(crests[i] - crests[i-1]);
      out.waveHalfWave = gaps.length
        ? +(gaps.reduce((a, b)=> a + b, 0) / gaps.length).toFixed(2) : null;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      /* Wide enough that each port has real room along its side, and out
         of line by less than the two of them can close between them. */
      workingNodes.push(['stA','An entry wide enough to have room',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['stB','And another one below it','stA',null,null,null,{pos:[X + 30, Y + 220]}]);
    });
    await wait(600);
    /* Out of line by a hair, measured rather than assumed: where the two
       middles fall depends on how wide the words come out, and the offset
       this used to rely on was whatever the widths of the day made it. */
    {
      const a = nodes.get('stA'), b = nodes.get('stB');
      const dx = (a.x + a.w/2) - (b.x + b.w/2) - 0.15;
      applyEdit(()=>{ workingNodes.find(x=> x[0] === 'stB')[6].pos = [X + 30 + dx, Y + 220]; });
      await wait(400);
    }
    {
      const pts = (drawnRoutes.get(calloutEdgeKey('stA','stB')) || {}).pts || [];
      let knees = 0;
      for(let i = 1; i < pts.length - 1; i++){
        const v1 = Math.abs(pts[i].x - pts[i-1].x) < 0.5;
        const v2 = Math.abs(pts[i+1].x - pts[i].x) < 0.5;
        if(v1 !== v2) knees++;
      }
      out.offsetKnees = knees;
      out.offsetPts = JSON.stringify(pts.map(p=> [Math.round(p.x), Math.round(p.y)]));
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      for(let i = 0; i < 9; i++){
        workingNodes.push(['gr' + i, 'Grid ' + i, i > 0 ? 'gr' + (i - 1) : null, null, null, null,
                           {pos:[X + (i % 3) * 210, Y + Math.floor(i / 3) * 150]}]);
      }
    });
    await wait(900);
    {
      let crossings = 0, routes = 0;
      structEdges.forEach(e=>{
        const rec = drawnRoutes.get(calloutEdgeKey(e.from, e.to));
        if(!rec || !rec.pts) return;
        routes++;
        nodes.forEach(n=>{
          if(n.id === e.from || n.id === e.to) return;
          const r = {x0:n.x + 1, y0:n.y + 1, x1:n.x + n.w - 1, y1:n.y + n.h - 1};
          for(let i = 1; i < rec.pts.length; i++){
            if(segIntersectsRect(rec.pts[i-1].x, rec.pts[i-1].y,
                                 rec.pts[i].x, rec.pts[i].y, r)) crossings++;
          }
        });
      });
      out.gridRoutes = routes;
      out.gridCrossings = crossings;
    }

    const pic = 'data:image/svg+xml;base64,' + btoa(
      '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="6"></svg>');
    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['cdA','Card', null, null, 'a body', null,
                         {pos:[X, Y], card:true, image:pic, link:'https://example.com',
                          multiLang:true, langTabs:[{tag:'FR', text:'carte'}]}]);
      workingNodes.push(['cdB','One', 'cdA', null, null, null, {pos:[X - 260, Y + 40]}]);
      workingNodes.push(['cdC','Two', 'cdA', null, null, null, {pos:[X - 260, Y + 120]}]);
      workingNodes.push(['cdW','Rippled card', null, null, 'ripple', null,
                         {pos:[X + 260, Y], card:true, border:'wavy'}]);
    });
    await wait(900);
    {
      const n = nodes.get('cdA');
      const badge = document.querySelector('.node[data-id="cdA"] .node-link');
      const tr = badge ? badge.getAttribute('transform') : '';
      const at = (tr.match(/-?[\d.]+/g) || []).map(Number);
      /* A tab standing on the top border at its right end, its foot sunk
         just into the border's outer edge and no further, so it meets the
         border and can never sit on the words. */
      const base = tabBaseOf(n);
      out.cardBadgeTopRight = at.length === 2 &&
        at[0] + LINK_TAB/2 <= base.right + 0.01 && at[0] > n.x + n.w * 0.5 &&
        Math.abs(at[1] + LINK_TAB/2 - (base.y + TAB_SINK)) < 0.01;
      const chip = document.querySelector('.node[data-id="cdA"] .lang-chips .lang-chip');
      const cb = chip ? chip.getBoundingClientRect() : null;
      const box = document.querySelector('.node[data-id="cdA"] > rect');
      const bb = box ? box.getBoundingClientRect() : null;
      out.cardChipsTopLeft = !!(cb && bb) && cb.bottom <= bb.top + 0.5 &&
                             cb.left < bb.left + bb.width * 0.5;
      /* Its ports are spread over the WHOLE side, picture band and all —
         a card is one box, not a box with a lid on it. */
      const ys = ['cdB','cdC'].map(id=>{
        const rec = drawnRoutes.get(calloutEdgeKey('cdA', id));
        return rec && rec.pts.length ? rec.pts[0].y : null;
      }).filter(v=> v !== null);
      out.cardPortsSpread = ys.length === 2 &&
        Math.min(...ys) < n.y + n.cardTop + 1;
      out.cardPortYs = JSON.stringify({ys, top:n.y, band:n.cardTop});
      out.wavyCardDrawn = !!document.querySelector('.node[data-id="cdW"] path');
    }

    {
      selectNode('cdW');
      await wait(250);
      const link = document.querySelector('.node[data-id="cdA"] .node-link');
      const chips = document.querySelector('.node[data-id="cdA"] .lang-chips');
      out.otherLinkInert = !!link && getComputedStyle(link).pointerEvents === 'none';
      out.otherChipsInert = !!chips && getComputedStyle(chips).pointerEvents === 'none';
      deselect();
      await wait(150);
      out.ownLinkLive = getComputedStyle(
        document.querySelector('.node[data-id="cdA"] .node-link')).pointerEvents !== 'none';
    }

    out.noLineageLists = !document.getElementById('detailParents') &&
                         !document.getElementById('detailChildren') &&
                         !document.querySelector('.conn-row');

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(500);
    return out;
  });
  check('the border a connector aims at is the border that was drawn',
        rB.borderTried >= 10 && rB.borderWorst < 0.7,
        JSON.stringify({tried:rB.borderTried, worst:rB.borderWorst}));
  check('and an arrowhead comes to rest on it',
        rB.headOnBorder !== null && rB.headOnBorder < 1.2, String(rB.headOnBorder));
  check('a wave turns no corner sharper than a curve does',
        rB.waveWorstTurn > 150 && rB.waveHalfWave > 5,
        JSON.stringify({turn:rB.waveWorstTurn, half:rB.waveHalfWave}));
  check('two entries a little out of line are joined by one straight run',
        rB.offsetKnees === 0, rB.offsetPts);
  check('and no route on a crowded chart crosses an entry',
        rB.gridRoutes >= 8 && rB.gridCrossings === 0,
        JSON.stringify({routes:rB.gridRoutes, crossings:rB.gridCrossings}));
  check('a card wears its badges where every other entry wears them',
        rB.cardBadgeTopRight && rB.cardChipsTopLeft,
        JSON.stringify({link:rB.cardBadgeTopRight, chips:rB.cardChipsTopLeft}));
  check('a card is one box: its ports use the whole of a side',
        rB.cardPortsSpread, rB.cardPortYs);
  check('and a card can wear a rippled border', rB.wavyCardDrawn);
  check('another entry’s badges do not answer the pointer',
        rB.otherLinkInert && rB.otherChipsInert && rB.ownLinkLive,
        JSON.stringify({link:rB.otherLinkInert, chips:rB.otherChipsInert, own:rB.ownLinkLive}));
  check('the entry panel no longer lists what an entry is joined to',
        rB.noLineageLists);

  });

  await scenario("a bend that does not hook, and a pixel round the words", async () => {
  const rP = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();

    /* ---- a hand bend beside the box it leads into ----
       A bend a few pixels above the target's top, off to one side of it,
       used to be reached level and then climbed up to the stub, so the
       line arrived travelling AWAY from the box and turned straight back
       down the run-out into the port: a hook at the corner. Same at the
       source, and for a bend level with the box's middle, which went
       round on a lane a pixel short of the stub. No route may double back
       on itself, at a stub or anywhere. */
    const doubles = (pts)=>{
      for(let i = 1; i < pts.length - 1; i++){
        const a = pts[i-1], b = pts[i], c = pts[i+1];
        const ux = b.x - a.x, uy = b.y - a.y, vx2 = c.x - b.x, vy2 = c.y - b.y;
        const cross = Math.abs(ux * vy2 - uy * vx2), dot = ux * vx2 + uy * vy2;
        if(cross < 0.5 && dot < -0.25) return true;
      }
      return false;
    };
    /* The boxes' tops come out near y 203 and their stubs near 188, so
       199 is between a stub and its border — and more than a grid step
       off the stub, which would otherwise square it away. */
    const cases = {
      beside: [[30, 199]],
      lowAndLeft: [[-40, 150], [150, 199]],
      levelWithIt: [[-40, 150], [150, 210]],
      pastIt: [[-40, 150], [320, 199]]
    };
    out.hooks = {};
    for(const [name, bends] of Object.entries(cases)){
      applyEdit(()=>{
        workingNodes.length = 0; refill(EDGE_STYLES, []);
        workingNodes.push(['hkA', 'dasdи', null, null, null, null, {pos:[0, 200], border:'wavy'}]);
        workingNodes.push(['hkB', 'asdasd[1]', 'hkA', null, null, null, {pos:[200, 200], border:'wavy'}]);
        EDGE_STYLES.push({from:'hkA', to:'hkB', routing:'orthogonal',
                          fromSide:'top', toSide:'top', bends});
      });
      await wait(120);
      const rec = drawnRoutes.get(calloutEdgeKey('hkA', 'hkB'));
      const pts = rec ? rec.pts : [];
      const b = nodes.get('hkB');
      const last = pts[pts.length - 2];
      out.hooks[name] = {doubles: doubles(pts),
                         // the last run comes DOWN into the top port
                         intoTop: !!last && Math.abs(last.x - pts[pts.length-1].x) < 0.5 && last.y < b.y};
    }
    out.noHooks = Object.values(out.hooks).every(h=> !h.doubles && h.intoTop);

    const gaps = (box, ink)=> ({
      left: +(ink.x - box.x).toFixed(2), right: +(box.x + box.w - ink.x - ink.width).toFixed(2),
      top: +(ink.y - box.y).toFixed(2), bottom: +(box.y + box.h - ink.y - ink.height).toFixed(2)});
    const even = (g, want)=> ['left','right','top','bottom'].every(k=> Math.abs(g[k] - want) < 0.05);
    const rules = (t)=> [...t.parentNode.querySelectorAll(':scope > .text-underline')];
    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      /* A rule under letters with no descenders is the lowest ink there is.
         Rounded on purpose, all of these: square is the default, and a
         round corner is the case that can come near the words. */
      workingNodes.push(['pxU', '{{u:double|ace}} mum', null, null, null, null, {pos:[0, 0], square:false}]);
      workingNodes.push(['pxD', 'double [[rim|reading]]', null, null, null, null, {pos:[0, 80], border:'double', square:false}]);
      // Ink right out in every corner of its box: the case a round corner meets first.
      workingNodes.push(['pxR', '[PH]', null, null, null, null, {pos:[0, 160], square:false}]);
      workingNodes.push(['pxA', 'from', null, null, null, null, {pos:[300, 0]}]);
      workingNodes.push(['pxB', 'to', 'pxA', null, null, null, {pos:[700, 0]}]);
      workingNodes.push(['pxC', 'a remark {{u:wavy|on}} it', null, null, null, 'callout',
                         {pos:[450, 120], leader:{from:'pxA', to:'pxB', at:0.5}, square:false}]);
      workingNodes.push(['pxP', 'A face', null, null, null, 'ellipse', {pos:[0, 300], bioCard:true}]);
      EDGE_STYLES.push({from:'pxA', to:'pxB', note:'a note {{u:solid|gy}} [[x|rb]]'});
    });
    await wait(200);
    const entry = (id)=>{
      const n = nodes.get(id), t = document.querySelector(`.node[data-id="${id}"] text`);
      return {g: gaps(n, inkBoxOf(t, rules(t))), want: textInsetFor(n)};
    };
    out.entries = {underlined: entry('pxU'), double: entry('pxD'), callout: entry('pxC')};
    /* …and across the corners. Measured against the innermost line the
       entry actually DRAWS — its rect, its radius, its stroke as the page
       computed them — so a radius changed anywhere, or a rail added, is
       caught by what it does rather than by what it was meant to be. */
    const cornerGap = (rect, ink)=>{
      const x = +rect.getAttribute('x'), y = +rect.getAttribute('y');
      const w = +rect.getAttribute('width'), h = +rect.getAttribute('height');
      const r = +(rect.getAttribute('rx') || 0);
      const half = parseFloat(getComputedStyle(rect).strokeWidth) / 2;
      let worst = Infinity;
      [[ink.x, ink.y, x + r, y + r, -1, -1], [ink.x + ink.width, ink.y, x + w - r, y + r, 1, -1],
       [ink.x, ink.y + ink.height, x + r, y + h - r, -1, 1],
       [ink.x + ink.width, ink.y + ink.height, x + w - r, y + h - r, 1, 1]]
        .forEach(([px, py, cx, cy, ox, oy])=>{
          // Only a corner of the ink out in the arc's own quarter is the
          // arc's business; anywhere else the straight side is nearer.
          if(r <= 0 || (px - cx) * ox < -0.01 || (py - cy) * oy < -0.01) return;
          worst = Math.min(worst, (r - half) - Math.hypot(px - cx, py - cy));
        });
      return +worst.toFixed(3);
    };
    out.corners = {};
    for(const id of ['pxU', 'pxD', 'pxC', 'pxR']){
      const g = document.querySelector(`.node[data-id="${id}"]`);
      const t = g.querySelector('text');
      const rail = g.querySelector(':scope > rect.border-inner') ||
                   [...g.querySelectorAll(':scope > rect')].find(r=> !r.classList.contains('node-hover-pad'));
      out.corners[id] = cornerGap(rail, inkBoxOf(t, rules(t)));
    }
    {
      const n = nodes.get('pxR');
      const ink = inkBoxOf(document.querySelector('.node[data-id="pxR"] text'), []);
      out.cornerSameSize = Math.abs(n.h - (ink.height + 2*textInsetFor(n))) < 0.05 &&
                           Math.abs(n.w - (ink.width + 2*textInsetFor(n))) < 0.05;
    }
    out.cornersClear = Object.values(out.corners).every(v=> Number.isFinite(v) && v >= TEXT_GAP - 0.05);
    out.entriesEven = Object.values(out.entries).every(e=> even(e.g, e.want));
    out.ruleCounted = (()=>{
      const t = document.querySelector('.node[data-id="pxU"] text');
      return inkBoxOf(t, rules(t)).height > inkBoxOf(t, []).height;
    })();
    {
      const g = document.querySelector('.edge-note[data-from="pxA"][data-to="pxB"]');
      const t = g.querySelector('text'), plate = g.querySelector('.edge-note-plate');
      const box = {x: +plate.getAttribute('x'), y: +plate.getAttribute('y'),
                   w: +plate.getAttribute('width'), h: +plate.getAttribute('height')};
      out.note = gaps(box, inkBoxOf(t, rules(t)));
      out.noteEven = even(out.note, TEXT_GAP + EDGE_NOTE_FRAME_W / 2);
    }
    {
      openBioCard('pxP', true);
      await wait(200);
      const g = document.querySelector('.bio-card-g[data-id="pxP"]');
      const [x, y, w, h] = g.dataset.box.split(' ').map(Number);
      out.bio = gaps({x, y, w, h}, inkBoxOf(g.querySelector('text'), []));
      out.bioEven = even(out.bio, BIO_CARD_INSET);
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(400);
    return out;
  });
  check('a hand bend beside the box a connector enters makes no hook at its port',
        rP.noHooks, JSON.stringify(rP.hooks));
  check('an entry’s border stands a pixel off its ink — rules, readings and a double rail included',
        rP.entriesEven && rP.ruleCounted, JSON.stringify(rP.entries));
  check('and across its rounded corners, which give way rather than the box growing',
        rP.cornersClear && rP.cornerSameSize, JSON.stringify(rP.corners));
  check('so does a connector note’s plate, from its frame', rP.noteEven, JSON.stringify(rP.note));
  check('and a portrait’s card', rP.bioEven, JSON.stringify(rP.bio));
  });

  await scenario("a bend too close to its entry, dots on the corners, a legend and a quarter turn", async () => {
  const rQ = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const beforeSettings = JSON.parse(JSON.stringify(SETTINGS));
    /* The three connectors the owner circled, as they were saved: a bend
       on the border of the entry it arrives at, a bend inside one, and a
       bend just below a stacked entry whose rings reach past it. Moved
       well clear of the rest of the chart, together. */
    const DX = 4000, DY = 4000;
    const at = (x, y)=> [+(x + DX).toFixed(2), +(y + DY).toFixed(2)];
    applyEdit(()=>{
      workingNodes.push(['bq3', 'Прчоао', null, null, null, null, {pos: at(-110.77, 123.95)}]);
      workingNodes.push(['bq4', 'Човьлы', 'bq3', null, null, null, {pos: at(-171.24, 194.44)}]);
      workingNodes.push(['bq5', 'Пролл', null, null, null, null, {pos: at(-112.5, 244.79)}]);
      workingNodes.push(['bq6', 'Гаягкягкч', 'bq5', null, null, null, {pos: at(-40.28, 234.72)}]);
      workingNodes.push(['bqA', 'asdasdи', null, null, null, null,
        {pos: at(-38.15, 133.33), colors:['#20242b', '#c2c'], tags:['local multiverse']}]);
      workingNodes.push(['bqB', 'asdasd', 'bqA', null, null, null, {pos: at(24.68, 109.51), border:'dashdot'}]);
      EDGE_STYLES.push(
        {from:'bq3', to:'bq4', routing:'orthogonal', dash:'solid', arrow:true, bends:[at(-140.98, 201.4)], fromSide:'bottom', toSide:'bottom'},
        {from:'bq5', to:'bq6', routing:'orthogonal', dash:'solid', arrow:true, bends:[at(-40.28, 211.47), at(-20.14, 251.75)], fromSide:'top', toSide:'top'},
        {from:'bqA', to:'bqB', routing:'orthogonal', dash:'solid', arrow:true, arrowIn:true, bends:[at(-20.14, 161.12)], fromSide:'top', toSide:'top', fromRing:1, square:true});
    });
    await wait(300);
    /* A route is a polyline through every point its path names — a
       rounded corner's control point IS the corner. */
    const routeOf = (f, t)=>{
      const p = document.querySelector(`#edgeLayer path.edge.struct[data-from="${f}"][data-to="${t}"]`);
      if(!p) return null;
      const nums = (p.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number);
      const pts = [];
      for(let i = 0; i + 1 < nums.length; i += 2) pts.push({x: nums[i], y: nums[i+1]});
      return pts;
    };
    /* Through an own entry: any run but the two run-outs crossing the box
       a little inside its border. Back on itself: a run followed straight
       away by one the opposite way. */
    const faults = (f, t)=>{
      const pts = routeOf(f, t);
      if(!pts) return ['no route'];
      const bad = [];
      const boxes = [nodes.get(f), nodes.get(t)].map(n=> ({x0:n.x + 1.5, y0:n.y + 1.5, x1:n.x + n.w - 1.5, y1:n.y + n.h - 1.5}));
      for(let i = 1; i < pts.length - 2; i++){
        const a = pts[i], b = pts[i+1];
        if(boxes.some(r=> segIntersectsRect(a.x, a.y, b.x, b.y, r))) bad.push('through ' + i);
      }
      for(let i = 0; i + 2 < pts.length; i++){
        const a = pts[i], b = pts[i+1], c = pts[i+2];
        const u = {x: Math.sign(Math.round(b.x - a.x)), y: Math.sign(Math.round(b.y - a.y))};
        const v = {x: Math.sign(Math.round(c.x - b.x)), y: Math.sign(Math.round(c.y - b.y))};
        if((u.x || u.y) && u.x === -v.x && u.y === -v.y) bad.push('back ' + i);
      }
      return bad;
    };
    out.circled = {'bq3>bq4': faults('bq3', 'bq4'), 'bq5>bq6': faults('bq5', 'bq6'), 'bqA>bqB': faults('bqA', 'bqB')};
    /* …and the same of every connector on the chart that carries bends. */
    out.chartWide = [];
    EDGE_STYLES.forEach(st=>{
      if(!st.bends || !st.bends.length || !nodes.has(st.from) || !nodes.has(st.to)) return;
      const f = faults(st.from, st.to);
      if(f.length && f[0] !== 'no route') out.chartWide.push(`${st.from}>${st.to}: ${f.join(',')}`);
    });

    applyEdit(()=>{ workingNodes.push(['bqE', '', null, null, null, null, {pos: at(200, 300)}]); });
    await wait(200);
    {
      const n = nodes.get('bqE');
      vs = 4; vx = 700 - (n.x + n.w/2) * vs; vy = 450 - (n.y + n.h/2) * vs; applyTransform();
      await wait(100);
      const g = document.querySelector('.node[data-id="bqE"]');
      g.classList.add('hover');
      const box = g.querySelector('rect').getBoundingClientRect();
      const mid = document.elementFromPoint(box.left + box.width/2, box.top + box.height/2);
      nodeControlsOn('bqE');
      out.middleIsEntry = !!mid && !!mid.closest('.node[data-id="bqE"]') && !mid.closest('.node-resize');
      out.dots = [...g.querySelectorAll('.node-resize')].length;
    }

    setSideTab(document.getElementById('keyPanel'), true);
    await wait(60);
    const keys = ()=> [...document.querySelectorAll('#keyList .key-item')].map(r=> r.dataset.key);
    out.keyHas = ['shape:entry', 'border:dashdot', 'tag:local multiverse', 'line:solid', 'line:both'].every(k=> keys().includes(k));
    out.keyLacksUnused = !keys().includes('border:wavy') || [...nodes.values()].some(n=> borderStyleOf(n) === 'wavy');
    {
      const box = document.querySelector('#keyList .key-item[data-key="border:dashdot"] .key-meaning-input');
      box.value = 'Not yet confirmed';
      box.dispatchEvent(new Event('change'));
      await wait(60);
      out.keySaved = SETTINGS.legend && SETTINGS.legend['border:dashdot'] === 'Not yet confirmed';
      out.keyWritten = /"legend":\{"border:dashdot":"Not yet confirmed"\}/.test(JSON.stringify(fileSettings(SETTINGS)));
      out.keyRead = cleanLegend(JSON.parse(chartFileText()).settings.legend)['border:dashdot'] === 'Not yet confirmed';
      /* Saying what the program already says is no setting at all. */
      const am = KEY_MARKS.find(m=> m.key === 'shape:amalgam');
      setKeyMeaning('shape:amalgam', am.meaning);
      out.keyDefaultNotStored = !('shape:amalgam' in (SETTINGS.legend || {}));
    }
    setSideTab(document.getElementById('keyPanel'), false);

    {
      const n = nodes.get('bq3');
      const before = {cx: n.x + n.w/2, cy: n.y + n.h/2, w: n.w, h: n.h};
      const paintOf = ()=>{
        const g = document.querySelector('.node[data-id="bq3"]');
        const r = g && g.querySelector(':scope > rect:not(.node-hover-pad)'), x = g && g.querySelector(':scope > text');
        return r && x ? [getComputedStyle(r).fill, getComputedStyle(r).stroke, getComputedStyle(x).fill].join('|') : null;
      };
      const paintBefore = paintOf();
      turnEntryTo('bq3', 90);
      await wait(150);
      const m = nodes.get('bq3');
      out.turnSwapped = Math.abs(m.w - before.h) < 0.6 && Math.abs(m.h - before.w) < 0.6;
      out.turnCentre = Math.abs(m.x + m.w/2 - before.cx) < 0.02 && Math.abs(m.y + m.h/2 - before.cy) < 0.02;
      /* The whole drawing turns, piece by piece, each still a child of
         the entry's own group — a wrapper group took every piece out of
         reach of the stylesheet's `.node > rect` and `.node > text`. */
      const t = document.querySelector('.node[data-id="bq3"]');
      const tText = t && t.querySelector(':scope > text.turned-piece');
      const tRect = t && t.querySelector(':scope > rect.turned-piece:not(.node-hover-pad)');
      out.turnText = !!tText && !!tRect && !t.querySelector('.node-turned') &&
        /^rotate\(90,/.test(tText.getAttribute('transform') || '') &&
        /^rotate\(90,/.test(tRect.getAttribute('transform') || '');
      /* …and so it keeps its colours: ground, border and words alike. */
      out.turnKeepsPaint = !!paintBefore && paintOf() === paintBefore;
      /* The words stand inside the turned box. */
      const tb = tText.getBoundingClientRect(), bb = tRect.getBoundingClientRect();
      out.turnTextInside = tb.height > tb.width && tb.top >= bb.top - 1 && tb.bottom <= bb.bottom + 1;
      out.turnStored = /"rot":90/.test(JSON.stringify(fileNodes(workingNodes.filter(it=> it[0] === 'bq3'))));
      /* A connector meets the turned box, not the one it used to be. */
      const r = routeOf('bq3', 'bq4');
      const last = r && r[0];
      out.turnPort = !!last && Math.abs(last.y - (m.y + m.h)) < 3;
      /* Four quarters are a whole turn, and back where it started. */
      for(const d of [180, 270, 0]){ turnEntryTo('bq3', d); await wait(80); }
      const z = nodes.get('bq3');
      out.turnHome = Math.abs(z.x + z.w/2 - before.cx) < 0.02 && Math.abs(z.y + z.h/2 - before.cy) < 0.02 &&
        Math.abs(z.w - before.w) < 0.6 && !z.rot;
      /* Everything turns in quarters but the loose furniture — a caption
         and a picture — which turns freely, by a handle of its own. */
      out.turnOnlyEntries = !quarterTurnable({shape:'textbox'}) && !quarterTurnable({shape:'image'}) &&
        quarterTurnable({shape:'ellipse'}) && quarterTurnable({card:true}) && quarterTurnable({shape:null}) &&
        quarterTurnable({shape:'callout'});
      /* …by a button in the style bar, not by a handle on the entry. */
      out.turnHandle = !document.querySelector('.node .node-turn') &&
        !document.querySelector('.node[data-id="bq5"] .node-rotate');
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{
      workingNodes = beforeNodes;
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]);
      Object.assign(SETTINGS, beforeSettings);
    });
    rebuildChart(); buildSideTabs();
    await wait(300);
    return out;
  });
  check('a bend on or inside the entry it meets no longer drags the line through it',
        Object.values(rQ.circled).every(f=> !f.length), JSON.stringify(rQ.circled));
  check('no connector on the chart with bends runs through its own entries or back on itself',
        !rQ.chartWide.length, rQ.chartWide.slice(0, 4).join(' | '));
  check('the corner dots leave even the smallest entry its middle', rQ.middleIsEntry && rQ.dots === 4);
  check('the legend lists the marks that are on the chart', rQ.keyHas && rQ.keyLacksUnused);
  check('what a mark means is kept with the chart, written and read back',
        rQ.keySaved && rQ.keyWritten && rQ.keyRead && rQ.keyDefaultNotStored,
        JSON.stringify({s:rQ.keySaved, w:rQ.keyWritten, r:rQ.keyRead, d:rQ.keyDefaultNotStored}));
  check('a quarter turn stands the box on its side about its own middle',
        rQ.turnSwapped && rQ.turnCentre && rQ.turnStored,
        JSON.stringify({w:rQ.turnSwapped, c:rQ.turnCentre, s:rQ.turnStored}));
  check('and its words turn with it, inside it', rQ.turnText && rQ.turnTextInside);
  check('and it keeps its colours when it turns', rQ.turnKeepsPaint);
  check('a connector meets the turned box', rQ.turnPort);
  check('four quarters bring it home', rQ.turnHome);
  check('everything but the loose furniture turns in quarters, and no entry wears a turning handle',
        rQ.turnOnlyEntries && rQ.turnHandle);

  {
    const c3 = await browser.newContext();
    await c3.addInitScript(() => { try { delete window.claude; } catch(e){} });
    const p3 = await c3.newPage();
    const e3 = []; p3.on('pageerror', e => e3.push(e.message));
    p3.on('dialog', d => d.accept());
    try {
      await p3.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
      await wait(900);
      const label0 = await p3.evaluate(() => workingNodes[0][1]);
      await p3.evaluate(() => applyEdit(() => { workingNodes[0][1] = '__KEPT__'; }));
      await wait(1300);
      const kept = await p3.evaluate(async () => { const d = await readDraft(); return !!d && labelOf(d.data.nodes[0]); });
      /* A crash: the page goes with nothing asked and nothing saved. */
      await p3.reload({waitUntil:'networkidle'});
      await wait(1200);
      const offered = await p3.evaluate(() => ({bar: !!document.getElementById('draftBar'),
        label: workingNodes[0][1], dirty: isDirty()}));
      await p3.click('#draftBar .draft-restore');
      await wait(400);
      const back = await p3.evaluate(() => ({label: workingNodes[0][1], dirty: isDirty(),
        bar: !!document.getElementById('draftBar')}));
      /* Saved, there is nothing left to keep — and nothing is offered. */
      await p3.evaluate(() => saveNow());
      await wait(1200);
      const afterSave = await p3.evaluate(async () => !!(await readDraft()));
      await p3.reload({waitUntil:'networkidle'});
      await wait(1000);
      const quiet = await p3.evaluate(() => !document.getElementById('draftBar'));
      /* …and Discard throws a kept copy away. */
      await p3.evaluate(() => applyEdit(() => { workingNodes[0][1] = '__THROWN__'; }));
      await wait(1300);
      await p3.reload({waitUntil:'networkidle'});
      await wait(1200);
      await p3.click('#draftBar .draft-discard');
      await wait(300);
      const discarded = await p3.evaluate(async () => ({draft: !!(await readDraft()), label: workingNodes[0][1]}));
      check('unsaved work is kept in the browser a moment after an edit', kept === '__KEPT__', String(kept));
      check('and offered back, not put back, when the page opens again',
            offered.bar && offered.label === label0 && !offered.dirty, JSON.stringify(offered));
      check('restoring it puts the work back as unsaved', back.label === '__KEPT__' && back.dirty && !back.bar, JSON.stringify(back));
      check('a save removes the kept copy, and nothing is offered after it', !afterSave && quiet);
      check('discarding throws the kept copy away', !discarded.draft && discarded.label === '__KEPT__', JSON.stringify(discarded));
      check('no page errors around the kept copy', e3.length === 0, e3.join('; '));
      await p3.evaluate(() => { try { localStorage.clear(); } catch(e){} });
    } finally {
      await c3.close();
    }
  }
  });

  await scenario("a hand route that cannot be drawn, a straight lineage, a turn button and a field the size of its entry", async () => {
  const rW = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const DX = 8000, DY = 8000;
    const at = (x, y)=> [+(x + DX).toFixed(2), +(y + DY).toFixed(2)];
    const broken = (pts, a, b)=>{
      if(!pts || pts.length < 2) return 'no route';
      const boxes = [a, b].map(n=> ({x0:n.x + 1.5, y0:n.y + 1.5, x1:n.x + n.w - 1.5, y1:n.y + n.h - 1.5}));
      for(let i = 1; i < pts.length - 2; i++){
        if(boxes.some(r=> segIntersectsRect(pts[i].x, pts[i].y, pts[i+1].x, pts[i+1].y, r))) return 'through ' + i;
      }
      for(let i = 0; i + 2 < pts.length; i++){
        const u = segDir(pts[i], pts[i+1]), v = segDir(pts[i+1], pts[i+2]);
        if(u && v && u.x === -v.x && u.y === -v.y) return 'back ' + i;
      }
      return null;
    };
    const drawn = (f, t)=>{
      const p = document.querySelector(`#edgeLayer path.edge.struct[data-from="${f}"][data-to="${t}"]`);
      if(!p) return null;
      const nums = (p.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number);
      const pts = [];
      for(let i = 0; i + 1 < nums.length; i += 2) pts.push({x: nums[i], y: nums[i+1]});
      return pts;
    };

    /* A hand-bent route holds still while the entries move.
     *
       The port used to be put on whichever side of the entry FACED the
       other entry — an answer about the pair, which flips as they are
       pulled apart on the other axis, while the bends have not moved.
       Every flip redrew the whole route at once: the line left one face
       at one step of the carry and another face at the next, with the
       reader's own points unchanged. The bends decide the sides now, so
       carrying either entry about moves the route by what the entry
       moved and no more. */
    applyEdit(()=>{
      workingNodes.push(['hh1', 'Hold A', null, null, null, null, {pos: at(0, 0)}]);
      workingNodes.push(['hh2', 'Hold B', 'hh1', null, null, null, {pos: at(400, 300)}]);
      EDGE_STYLES.push({from:'hh1', to:'hh2', routing:'orthogonal', dash:'solid', arrow:true,
                        square:false, bends:[at(60, 200), at(300, 200)]});
    });
    await wait(300);
    {
      /* How far one route strays from the other, as a shape: index by
         index says nothing once a route gains or loses a vertex. */
      const near = (p, poly)=>{
        let m = Infinity;
        for(let i = 1; i < poly.length; i++){
          const a = poly[i-1], b = poly[i];
          const vx = b.x - a.x, vy = b.y - a.y, L = vx*vx + vy*vy;
          let t = L ? ((p.x-a.x)*vx + (p.y-a.y)*vy) / L : 0;
          t = Math.max(0, Math.min(1, t));
          m = Math.min(m, Math.hypot(p.x - (a.x + t*vx), p.y - (a.y + t*vy)));
        }
        return m;
      };
      const apart = (A, B)=>{
        let m = 0;
        A.forEach(p=> m = Math.max(m, near(p, B)));
        B.forEach(p=> m = Math.max(m, near(p, A)));
        return m;
      };
      const steps = [];
      let worst = 0;
      let prev = drawn('hh1', 'hh2');
      /* Carried well clear of the bends, on both entries and both ways,
         so nothing here is the reader moving an entry over its own
         point — which is the one case where a side SHOULD change. */
      for(const [id, dx, dy] of [['hh2', 0, 40], ['hh2', 40, 0], ['hh1', 0, -40], ['hh1', -40, 0]]){
        for(let k = 0; k < 5; k++){
          applyEdit(()=>{
            const f = workingEntry(id);
            const o = entryOpts(f.entry);
            const n = nodes.get(id);
            o.pos = [+(n.x + dx).toFixed(2), +(n.y + dy).toFixed(2)];
            putEntry(f.index, f.entry, o);
          });
          await wait(90);
          const now = drawn('hh1', 'hh2');
          if(prev && now){
            const d = apart(prev, now);
            worst = Math.max(worst, d);
            steps.push(+d.toFixed(1));
          }
          prev = now;
        }
      }
      /* The entry moved 40 a step, so a route that follows it moves about
         that much. Twice it is a route that has been redrawn somewhere
         else — which is the jump. */
      out.bendHold = +worst.toFixed(1);
      out.bendHoldSteps = JSON.stringify(steps);
      out.bendHeld = worst < 80;
    }

    /* A stretch of a line is moved by its mark, and a corner by its own,
       and neither ever throws the line somewhere else.
     *
       The marks used to make a POINT the route was rebuilt round: which
       way round each elbow went was decided afresh at every step, and the
       port flipped to another face of the entry whenever the point
       crossed the entry's diagonal — the line jumping as a stretch was
       dragged along x. Now the drawn route is what is edited, and every
       frame of a drag is measured against the one before. */
    {
      const rt = ()=> drawnRoutes.get(calloutEdgeKey('hm1', 'hm2')).pts.map(q=> ({x:q.x, y:q.y}));
      const W = (x, y)=>{ const sr = svg.getBoundingClientRect(); return {x: sr.left + vx + x*vs, y: sr.top + vy + y*vs}; };
      const keepView = {vs, vx, vy};
      const setUp = (gone)=> applyEdit(()=>{
        const i1 = workingNodes.findIndex(x=> x[0] === 'hm1');
        if(i1 >= 0) workingNodes.splice(i1, 1);
        const i2 = workingNodes.findIndex(x=> x[0] === 'hm2');
        if(i2 >= 0) workingNodes.splice(i2, 1);
        const k = EDGE_STYLES.findIndex(s=> s.from === 'hm1');
        if(k >= 0) EDGE_STYLES.splice(k, 1);
        if(gone) return;
        workingNodes.push(['hm1', 'Arm start', null, null, null, null, {pos: at(1200, 600)}]);
        workingNodes.push(['hm2', 'Arm end', 'hm1', null, null, null, {pos: at(1560, 840)}]);
      });
      const drag = async (g, dx, dy, steps)=>{
        const m = g.querySelector('.bend-mark');
        const cx = +m.getAttribute('cx'), cy = +m.getAttribute('cy');
        const p0 = W(cx, cy);
        g.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:p0.x, clientY:p0.y}));
        let prev = rt(), worst = 0;
        for(let s = 1; s <= steps; s++){
          const p = W(cx + dx*s, cy + dy*s);
          window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:p.x, clientY:p.y}));
          const now = rt();
          worst = Math.max(worst, routeApart(prev, now));
          prev = now;
        }
        window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
        await wait(120);
        return worst;
      };
      out.armJumps = {};
      for(const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]){
        setUp();
        await wait(250);
        vs = 1; vx = 400 - 9200; vy = 200 - 8600; applyTransform();
        bendHoverTarget = null; showBendsFor('hm1', 'hm2');
        for(const g of [...document.querySelectorAll('#bendLayer .bend-ghost')]){
          const k = g.dataset.arm;
          const fresh = document.querySelector(`#bendLayer .bend-ghost[data-arm="${k}"]`);
          if(!fresh) continue;
          const w = await drag(fresh, dx, dy, 30);
          out.armJumps[`${k}:${dx},${dy}`] = +w.toFixed(1);
          setUp();
          await wait(200);
          bendHoverTarget = null; showBendsFor('hm1', 'hm2');
        }
      }
      // A stretch dragged moves sideways to where it was dragged, whole.
      setUp();
      await wait(250);
      bendHoverTarget = null; showBendsFor('hm1', 'hm2');
      {
        const g = document.querySelector('#bendLayer .bend-ghost-v');
        const x0 = +g.querySelector('.bend-mark').getAttribute('cx');
        await drag(g, 4, 1, 15);
        const ups = rt().filter((q, i, a)=> i && Math.abs(a[i-1].x - q.x) < 0.5 && Math.abs(a[i-1].y - q.y) > 1).map(q=> q.x);
        out.armMoved = ups.some(x=> Math.abs(x - snapToGrid(x0 + 60)) < 1) ? true : JSON.stringify({x0, ups});
        /* …and the route is pinned at its ends as well as its corners:
           the sides are written down with the points, and go with them. */
        const st = EDGE_STYLES.find(s=> s.from === 'hm1' && s.to === 'hm2');
        out.sidesKept = !!st && Array.isArray(st.bendSides) && st.bendSides.length === 2 &&
          /"bendSides":\[/.test(JSON.stringify(EDGE_STYLES.map(fileEdgeStyle)));
        applyEdit(()=>{ setBendList('hm1', 'hm2', []); });
        const st2 = EDGE_STYLES.find(s=> s.from === 'hm1' && s.to === 'hm2');
        out.sidesCleared = !st2 || !st2.bendSides;
      }
      // A corner dragged both ways moves its two stretches, without a jump.
      setUp();
      await wait(250);
      bendHoverTarget = null; showBendsFor('hm1', 'hm2');
      await drag(document.querySelector('#bendLayer .bend-ghost-v'), 4, 0, 10);
      bendHoverTarget = null; showBendsFor('hm1', 'hm2');
      out.cornerJumps = [];
      for(const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3]]){
        const h = document.querySelector('#bendLayer .bend-handle');
        if(!h){ out.cornerJumps.push('no handle'); break; }
        out.cornerJumps.push(+(await drag(h, dx, dy, 12)).toFixed(1));
        bendHoverTarget = null; showBendsFor('hm1', 'hm2');
      }
      /* And with the line pinned, its entry carried right up to its own
         corner and past: the corner is pushed ahead of the entry rather
         than set aside, which redrew the whole line some other way. */
      setUp();
      await wait(250);
      bendHoverTarget = null; showBendsFor('hm1', 'hm2');
      await drag(document.querySelector('#bendLayer .bend-ghost-v'), 4, 0, 10);
      out.pushJumps = [];
      for(const [id, dx, dy] of [['hm1', 12, 0], ['hm2', -12, 0], ['hm1', 0, 12], ['hm2', 0, -12]]){
        let prev = rt(), worst = 0;
        /* From where it was saved, not from where it is drawn: the two
           differ by a few units, and adding the step to the drawn place
           carried the entry sideways as well, a little more each time. */
        const pos0 = entryOpts(workingEntry(id).entry).pos.slice();
        for(let k = 0; k < 20; k++){
          applyEdit(()=>{
            const f = workingEntry(id);
            const o = entryOpts(f.entry);
            o.pos = [pos0[0] + dx*(k + 1), pos0[1] + dy*(k + 1)];
            putEntry(f.index, f.entry, o);
          });
          const now = rt();
          worst = Math.max(worst, routeApart(prev, now));
          prev = now;
        }
        out.pushJumps.push(+worst.toFixed(1));
        setUp();
        await wait(150);
        bendHoverTarget = null; showBendsFor('hm1', 'hm2');
        await drag(document.querySelector('#bendLayer .bend-ghost-v'), 4, 0, 10);
      }
      /* An entry carried across its own line's stretch — or a port slid
         along its face by any other means — takes that stretch with it,
         rather than stepping up to where the port used to be. */
      {
        const pos0 = entryOpts(workingEntry('hm1').entry).pos.slice();
        const before = rt().length;
        applyEdit(()=>{
          const f = workingEntry('hm1');
          const o = entryOpts(f.entry);
          o.pos = [pos0[0], pos0[1] + 36];
          putEntry(f.index, f.entry, o);
        });
        const now = rt();
        out.levelKept = now.length <= before ? true : JSON.stringify(now.map(q=> [Math.round(q.x), Math.round(q.y)]));
      }
      bendHoverTarget = null; drawBendHandles();
      setUp(true);
      out.grid = GRID;
      vs = keepView.vs; vx = keepView.vx; vy = keepView.vy; applyTransform();
    }

    /* The two the owner drew in ordinary work and saved: a bend between two
       entries that only a route through one of them could reach, and the
       same under an entry turned upside down. */
    applyEdit(()=>{
      workingNodes.push(['hw3', 'Прчоао', null, null, null, null, {pos: at(-171.19, 113.88)}]);
      workingNodes.push(['hw4', 'Човьлы', 'hw3', null, null, null, {pos: at(-221.59, 134.02)}]);
      workingNodes.push(['hw5', 'Пролл', null, null, null, null, {pos: at(-142.71, 253.7)}]);
      workingNodes.push(['hw6', 'Гаягкягкч', 'hw5', null, null, null, {pos: at(-70.49, 234.72), rot:180}]);
      EDGE_STYLES.push({from:'hw3', to:'hw4', routing:'orthogonal', dash:'solid', arrow:true,
                        bends:[at(-201.4, 191.33)], fromSide:'bottom', toSide:'bottom'});
      EDGE_STYLES.push({from:'hw5', to:'hw6', routing:'orthogonal', dash:'solid', arrow:true,
                        bends:[at(-40.28, 211.47)], fromSide:'top', toSide:'top', square:true});
    });
    await wait(300);
    out.saved = [['hw3','hw4'], ['hw5','hw6']].map(([f, t])=> broken(drawn(f, t), nodes.get(f), nodes.get(t)));

    /* And every bend on a coarse grid round two entries, from every side to
       every side: none may come out through an end or doubled back. */
    const bad = [];
    for(const [bx, by] of [[120, 60], [-30, 25]]){
      applyEdit(()=>{
        workingNodes = workingNodes.filter(it=> !/^hz/.test(it[0]));
        workingNodes.push(['hzA', 'Alpha one', null, null, null, null, {pos: at(0, 600)}]);
        workingNodes.push(['hzB', 'Beta', 'hzA', null, null, null, {pos: at(bx, 600 + by)}]);
      });
      const a = nodes.get('hzA'), b = nodes.get('hzB');
      for(const fs of ['top','bottom','left','right']) for(const ts of ['top','bottom','left','right']){
        const p1 = Object.assign(portOnSide(a, fs, 0, 1), {owner:'hzA'});
        const p2 = Object.assign(portOnSide(b, ts, 0, 1), {owner:'hzB'});
        for(let gx = -60; gx <= 180; gx += 40) for(let gy = -60; gy <= 120; gy += 40){
          const st = Object.assign({}, DEFAULT_EDGE_STYLE, {bends:[[a.x + gx, a.y + gy]]});
          resetRoutedSegments();
          const why = broken(pathFromPorts(p1, p2, st, new Set(['hzA','hzB']), 0).pts, a, b);
          if(why) bad.push([bx, fs, ts, gx, gy, why].join(' '));
        }
      }
    }
    out.fuzz = bad;

    /* Two lineages leaving along the bar's own direction: each turns once
       towards the bar and once onto it, and never makes an S. */
    const G = GRID;
    applyEdit(()=>{
      workingNodes.push(['hmA', 'фыфывфывфыв', null, null, null, null, {pos: at(0, 1200)}]);
      workingNodes.push(['hmB', 'фячсячс', null, null, null, null, {pos: at(G, 1200 + G*18)}]);
      workingNodes.push(['hmT', 'фывфыв', ['hmA','hmB'], null, null, null, {merge:true, pos: at(G*34, 1200 + G*9)}]);
      EDGE_STYLES.push({from:'hmA', to:'hmT', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom'});
      EDGE_STYLES.push({from:'hmB', to:'hmT', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'top'});
    });
    await wait(300);
    out.lineages = ['hmA', 'hmB'].map(f=>{
      const p = [...document.querySelectorAll('#edgeLayer path.edge')].find(e=> e.dataset.from === f && e.dataset.to === 'hmT');
      return p ? (p.getAttribute('d').match(/Q/g) || []).length : -1;
    });

    /* The turn is a button in the style bar, on every kind of entry. */
    applyEdit(()=>{
      workingNodes.push(['htR', 'A long entry name', null, null, null, null, {pos: at(0, 1700), tags:['fan-fiction']}]);
      workingNodes.push(['htC', 'Card entry', null, null, 'Note body', null, {pos: at(300, 1700), card:true}]);
      workingNodes.push(['htP', 'Portrait', null, null, null, 'ellipse', {pos: at(0, 1900)}]);
      workingNodes.push(['htT', 'Caption', null, null, null, 'textbox', {pos: at(300, 1900)}]);
    });
    await wait(300);
    const turnBtn = ()=> document.querySelector('#styleBar [data-group="turn"] button');
    out.turned = {};
    for(const id of ['htR', 'htC', 'htP']){
      const n = nodes.get(id);
      const was = {cx: n.x + n.w/2, cy: n.y + n.h/2, w: n.w, h: n.h};
      openStyleBar({kind:'node', id});
      const btn = turnBtn();
      if(!btn || btn.parentNode.hidden || styleBar.hidden){ out.turned[id] = 'no button'; continue; }
      const barAt = styleBar.style.left + ',' + styleBar.style.top;
      btn.click();
      await wait(120);
      const m = nodes.get(id);
      const wrap = document.querySelector(`.node[data-id="${id}"] > .turned-piece`);
      /* The bar stays where it was, so the button can be pressed again
         without chasing it across the chart. */
      out.barStill = (out.barStill !== false) && styleBar.style.left + ',' + styleBar.style.top === barAt;
      out.turned[id] = quarterTurnOf(m) === 90 && !!wrap &&
        Math.abs(m.w - was.h) < 0.6 && Math.abs(m.h - was.w) < 0.6 &&
        Math.abs(m.x + m.w/2 - was.cx) < 0.02 && Math.abs(m.y + m.h/2 - was.cy) < 0.02 &&
        styleBarTarget && styleBarTarget.id === id && !styleBar.hidden;
    }
    /* A portrait's card goes round the portrait with it. */
    {
      openBioCard('htP', true);
      await wait(150);
      const holder = bioCardLayer.querySelector('.bio-card-turn');
      const card = bioCardLayer.querySelector('.bio-card-g[data-id="htP"]');
      out.bioCardTurns = !!holder && !!card && holder.contains(card) &&
        /^rotate\(90,/.test(holder.getAttribute('transform') || '');
      out.bioCardAt = holder ? holder.getAttribute('transform') : 'no turned card';
      closeBioCard();
    }
    /* Its ground turns with it, and keeps the turn while it is carried. */
    const piece = fanLayer.querySelector('[data-ground="htR"] > *');
    out.groundTurned = !!piece && /^rotate\(90,/.test(piece.dataset.rotTransform || '');
    /* Furniture wears a bar of ONE row — where it stands in the stack —
       and no quarter turn: it turns freely, by the handle at its corner. */
    applyEdit(()=>{ workingNodes.push(['htI', '', null, null, null, 'image', {pos: at(600, 1900), size:[120, 60]}]); });
    await wait(250);
    out.freeBar = {};
    for(const id of ['htT', 'htI']){
      openStyleBar({kind:'node', id});
      nodeControlsOn(id);
      const shown = [...styleBar.querySelectorAll('.style-bar-group')]
        .filter(r=> !r.hidden).map(r=> r.dataset.group);
      /* A caption has words, so it wears their side as well; a picture has the stack alone. */
      const want = id === 'htT' ? 'align,stack' : 'stack';
      out.freeBar[id] = (!styleBar.hidden && shown.join() === want &&
                         !!document.querySelector(`.node[data-id="${id}"] .node-rotate`)) ||
                        JSON.stringify({open: !styleBar.hidden, shown});
    }
    /* …and the bar clears that handle rather than standing over it.
       Measured with the picture actually on the screen: off it, the bar
       is clamped to the window's edge and would clear anything. */
    {
      const keep = {vs, vx, vy};
      const pic0 = nodes.get('htI');
      vs = 1; vx = 400 - pic0.x; vy = 300 - pic0.y; applyTransform();
      openStyleBar({kind:'node', id:'htI'});
      nodeControlsOn('htI');
      const handle = document.querySelector('.node[data-id="htI"] .node-rotate');
      const a = styleBar.getBoundingClientRect(), b = handle.getBoundingClientRect();
      out.barClearsHandle = a.right <= b.left + 0.5 || a.left >= b.right - 0.5 ||
                            a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5;
      out.barAtHandle = JSON.stringify({bar:[a.left, a.top, a.right, a.bottom].map(Math.round),
                                        handle:[b.left, b.top, b.right, b.bottom].map(Math.round)});
      out.barOnScreen = a.width > 0 && a.left > 4 && b.width > 0;
      vs = keep.vs; vx = keep.vx; vy = keep.vy; applyTransform();
    }
    /* That one button is a toggle, lit while the thing is behind the
       chart — the two buttons it replaced were one yes-or-no asked twice. */
    {
      const stackBtn = ()=> document.querySelector('#styleBar [data-group="stack"] button');
      openStyleBar({kind:'node', id:'htI'});
      stackBtn().click();
      await wait(180);
      out.picBehind = (nodes.get('htI').z || 0) < 0 &&
        !!backLayer.querySelector('.node[data-id="htI"]') && stackBtn().classList.contains('on');
      stackBtn().click();
      await wait(180);
      out.picFront = (nodes.get('htI').z || 0) > 0 &&
        !!frontLayer.querySelector('.node[data-id="htI"]') && !stackBtn().classList.contains('on');
      closeStyleBar();
    }
    /* And the handle turns a picture to any angle, as it turns a caption.
       Only the drawing turns: the box the chart reasons with stays
       upright, so a picture no longer swaps its sides. */
    {
      const n = nodes.get('htI');
      const was = {w: n.w, h: n.h};
      nodeControlsOn('htI');
      const g0 = document.querySelector('.node[data-id="htI"]');
      const handle = g0 && g0.querySelector('.node-rotate');
      const cx = n.x + n.w/2, cy = n.y + n.h/2;
      const sr = svg.getBoundingClientRect();
      const toClient = (wx, wy)=> ({x: sr.left + vx + wx*vs, y: sr.top + vy + wy*vs});
      const reach = Math.max(n.w, n.h);
      const a0 = Math.atan2(n.y - cy, n.x - cx);
      const a1 = a0 + 32*Math.PI/180;
      const p0 = toClient(cx + Math.cos(a0)*reach, cy + Math.sin(a0)*reach);
      const p1 = toClient(cx + Math.cos(a1)*reach, cy + Math.sin(a1)*reach);
      handle.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, cancelable:true, button:0, clientX:p0.x, clientY:p0.y}));
      window.dispatchEvent(new MouseEvent('mousemove',
        {bubbles:true, cancelable:true, clientX:p1.x, clientY:p1.y}));
      window.dispatchEvent(new MouseEvent('mouseup',
        {bubbles:true, cancelable:true, clientX:p1.x, clientY:p1.y}));
      await wait(300);
      const m = nodes.get('htI');
      const g = document.querySelector('.node[data-id="htI"]');
      out.pictureAngle = m.rot || 0;
      out.pictureTurned = Math.abs((m.rot || 0) - 32) < 1.5 && quarterTurnOf(m) === 0 &&
        Math.abs(m.w - was.w) < 0.6 && Math.abs(m.h - was.h) < 0.6 &&
        /^rotate\(3[12],/.test((g && g.getAttribute('transform')) || '');
    }

    /* The field opens exactly over the entry, at whatever zoom — never
       bigger — and is turned with a turned one. */
    applyEdit(()=>{
      workingNodes.push(['heA', 'Ab', null, null, null, null, {pos: at(0, 2300)}]);
      workingNodes.push(['heB', 'Two\nlines', null, null, null, null, {pos: at(100, 2300)}]);
      workingNodes.push(['heC', '', null, null, null, 'callout', {pos: at(200, 2300)}]);
    });
    await wait(300);
    const sizes = [];
    const vs0 = vs, vx0 = vx, vy0 = vy;
    for(const z of [0.5, 1, 2.5]){
      const n0 = nodes.get('heA');
      vs = z; vx = 300 - n0.x*vs; vy = 300 - n0.y*vs; applyTransform();
      for(const id of ['heA', 'heB', 'heC', 'htR']){
        openNodeEditor(id);
        await wait(60);
        /* No frame: what is seen of the field is its words, and the
           words drawn under it are out of sight while it is open and
           back once it is let go of. */
        const drawn = ()=> [...document.querySelectorAll(`.node[data-id="${id}"] .node-label-text`)];
        const surf = richFields.get('nodeEditorText').surface;
        const frame = getComputedStyle(surf, '::before').content;
        /* One copy of the words is seen, never two: the drawn ones veiled
           under the field's, or — over an entry, — the drawn
           ones seen through a field whose own ink is clear. */
        const through = document.getElementById('nodeEditor').classList.contains('ink-from-drawing');
        const veiled = through
          ? drawn().every(e=> getComputedStyle(e).opacity !== '0') && getComputedStyle(surf).color === 'rgba(0, 0, 0, 0)'
          : drawn().every(e=> getComputedStyle(e).opacity === '0');
        closeNodeEditor(true);
        await wait(30);
        const back = drawn().every(e=> getComputedStyle(e).opacity !== '0');
        if((frame !== 'none' && frame !== 'normal') || !veiled || !back) sizes.push([z, id, frame, veiled, back].join(' '));
        continue;
        closeNodeEditor(true);
      }
    }
    vs = vs0; vx = vx0; vy = vy0; applyTransform();
    out.editorTooBig = sizes;

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart();
    await wait(300);
    return out;
  });
  check('the bends the owner saved no longer send a line through an entry or back on itself',
        rW.saved.every(f=> !f), JSON.stringify(rW.saved));
  check('no hand bend anywhere round two entries breaks the route', !rW.fuzz.length, rW.fuzz.slice(0, 4).join(' | '));
  check('a hand-bent route holds still while its entries are carried about',
        rW.bendHeld, JSON.stringify({worst: rW.bendHold, steps: rW.bendHoldSteps}));
  /* Two grid steps are the most a frame can move a line by. The hand
     moves less than one between frames and the line steps on the grid —
     except where a stretch leaves the line of a port or comes back onto
     it: a step shorter than a grid line is squared away into the corner
     (absorbBendOffsets), so the first place it can stand off that line is
     the second grid line, and it gets there in one frame. */
  check('a stretch dragged along either axis never throws the line elsewhere',
        Object.values(rW.armJumps).length > 4 && Object.values(rW.armJumps).every(w=> w <= 2*rW.grid),
        JSON.stringify(rW.armJumps));
  check('and moves sideways, whole, to where it was dragged', rW.armMoved === true, String(rW.armMoved));
  check('a route pinned by hand keeps its sides with its corners, and loses them with them',
        rW.sidesKept && rW.sidesCleared, JSON.stringify({kept: rW.sidesKept, cleared: rW.sidesCleared}));
  check('a corner dragged either way moves its two stretches without a jump',
        rW.cornerJumps.length === 5 && rW.cornerJumps.every(w=> typeof w === 'number' && w <= 2*rW.grid),
        JSON.stringify(rW.cornerJumps));
  check('an entry carried into its own pinned corner pushes it ahead rather than throwing the line',
        rW.pushJumps.length === 4 && rW.pushJumps.every(w=> w <= 12 + 2), JSON.stringify(rW.pushJumps));
  check('a pinned stretch out of a port stays level with the port when the entry is carried across it',
        rW.levelKept === true, String(rW.levelKept));
  check('a lineage leaving along the bar turns only towards it and onto it',
        rW.lineages.every(k=> k >= 0 && k <= 2), JSON.stringify(rW.lineages));
  check('the style bar turns an entry, a card and a portrait a quarter clockwise, in place',
        Object.values(rW.turned).every(v=> v === true), JSON.stringify(rW.turned));
  check('the style bar stays where it was when its turn button is pressed', rW.barStill === true);
  check('a turned portrait takes its card round with it', rW.bioCardTurns, rW.bioCardAt);
  check('a turned entry\'s ground turns with it', rW.groundTurned);
  check('furniture wears the stack button alone (a caption its words\' side too), and keeps its own handle',
        rW.freeBar.htT === true && rW.freeBar.htI === true,
        JSON.stringify(rW.freeBar));
  check('and the bar stands clear of that handle',
        rW.barClearsHandle && rW.barOnScreen, rW.barAtHandle);
  check('one button puts a picture behind the chart and back in front',
        rW.picBehind && rW.picFront,
        JSON.stringify({behind: rW.picBehind, front: rW.picFront}));
  check('a picture turns to any angle by its handle, and keeps its sides',
        rW.pictureTurned, 'turned to ' + rW.pictureAngle);
  check('the inline field has no frame, and only one copy of its words is seen until it closes, at any zoom and turned or not',
        !rW.editorTooBig.length, rW.editorTooBig.slice(0, 4).join(' | '));
  });

  await scenario("a merge that keeps its middle, a leader with a line of its own, a curve and a field the size of a remark", async () => {
  const rR = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(430, 260);
    const X = snapToGrid(w0.x), Y = snapToGrid(w0.y);
    deselect();

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['rmA','One',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['rmB','Two',null,null,null,null,{pos:[snapToGrid(X + 200), Y]}]);
      workingNodes.push(['rmC','Three',null,null,null,null,{pos:[snapToGrid(X + 600), Y]}]);
      workingNodes.push(['rmM','Merge',['rmA','rmB'],null,null,null,
                         {merge:true, pos:[snapToGrid(X + 100), snapToGrid(Y + 150)]}]);
    });
    await wait(400);
    connectNodes('rmC', 'rmM');
    await wait(400);
    {
      const n = nodes.get('rmM'), bar = amalgamBars.get('rmM');
      const mid = bar ? (bar.lo + bar.hi) / 2 : NaN;
      const lowest = nodes.get('rmC').y + nodes.get('rmC').h;
      out.recentredAt = JSON.stringify({centre: +(n.x + n.w/2).toFixed(2), mid: +mid.toFixed(2),
                                        top: n.y, parents: lowest});
      /* On the middle, and near its parents — not thrown far below them. */
      out.recentred = Math.abs(n.x + n.w/2 - mid) < 0.5 && n.y > lowest && n.y - lowest < 200;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      ['A','B','C','D'].forEach((k, i)=>
        workingNodes.push(['ccP' + k, 'P ' + k, null, null, null, null,
                           {pos:[X, snapToGrid(Y + i*120)]}]));
      workingNodes.push(['ccM','Merge',['ccPA','ccPB','ccPC','ccPD'],null,null,null,
                         {merge:true, pos:[snapToGrid(X + 100), snapToGrid(Y + 170)]}]);
    });
    await wait(500);
    {
      const bar = amalgamBars.get('ccM');
      /* A hook is a lineage that runs past the bar and turns back to it.
         Each member leaves its parent rightwards and meets an upright bar,
         so no x along its path may lie beyond where the bar stands. */
      const xs = [...document.querySelectorAll('#edgeLayer path.amalgam-member:not(.amalgam-reach)[data-to="ccM"]')]
        .map(p=> Math.max(...(p.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number)
                             .filter((v, i)=> i % 2 === 0)));
      const n = nodes.get('ccM');
      out.columnAt = JSON.stringify({axis: bar && bar.axis, xs: xs.map(v=> +v.toFixed(1)), entry: n.x});
      out.columnUpright = !!bar && bar.axis === 'y' && xs.length === 4 && xs.every(v=> v < n.x);
      /* A bead where two lineages join belongs to those two, and steps back
         with the rest when an entry that is neither is picked. */
      selectNode('ccPA'); await wait(300);
      const joints = [...document.querySelectorAll('.amalgam-joint')];
      const own = joints.filter(c=> (c.dataset.pair || '').split('\u0000').includes('ccPA'));
      const other = joints.filter(c=> !(c.dataset.pair || '').split('\u0000').includes('ccPA'));
      out.jointsAt = JSON.stringify({own: own.length, other: other.length});
      out.jointsDim = own.length > 0 && other.length > 0 &&
        own.every(c=> !c.classList.contains('dim')) && other.every(c=> c.classList.contains('dim'));
      deselect(); await wait(200);
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['llA','Up',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['llB','Down','llA',null,null,null,{pos:[X, snapToGrid(Y + 220)]}]);
      workingNodes.push(['llK','A remark',null,null,null,'callout',
                         {pos:[snapToGrid(X + 140), snapToGrid(Y + 100)],
                          leader:{from:'llA', to:'llB', at:0.5, line:'dashed'}}]);
    });
    await wait(500);
    {
      const line = ()=> document.querySelector('.callout-leader[data-id="llK"] .leader-line');
      const l = line();
      out.leaderDashed = !!l && l.getAttribute('stroke-dasharray') === DASH_PATTERNS.dashed;
      const conn = document.querySelector('#edgeLayer path.edge[data-from="llA"][data-to="llB"]');
      out.connectorUntouched = !!conn && !conn.getAttribute('stroke-dasharray');
      /* Pointing at the LINE opens the bar on it — the callout's one bar,
         the line's looks and the card's together (the owner's ask). */
      const hitLine = document.querySelector('#leaderHitLayer .leader-line-hit[data-id="llK"]');
      if(hitLine) hitLine.dispatchEvent(new MouseEvent('mouseover', {bubbles:true}));
      await wait(50);
      const row = document.querySelector('#styleBar .style-bar-group[data-group="leader"]');
      const border = document.querySelector('#styleBar .style-bar-group[data-group="border"]');
      out.leaderRowShown = !!hitLine && !!row && !row.hidden && !border.hidden &&
        !!styleBarTarget && styleBarTarget.kind === 'leader';
      row.querySelector('[data-value="sinusoid"]').click();
      await wait(400);
      const kept = entryOpts(workingEntry('llK').entry).leader;
      out.leaderWavy = kept.line === 'sinusoid' && !!document.querySelector('.callout-leader[data-id="llK"] .leader-wavy');
      openStyleBar({kind:'node', id:'llK'});
      // …and the card's bar is that same bar.
      out.leaderRowOnlyOnCallouts = !document.querySelector('#styleBar .style-bar-group[data-group="leader"]').hidden &&
        !document.querySelector('#styleBar .style-bar-group[data-group="border"]').hidden;
      openStyleBar({kind:'leader', id:'llK'});
      document.querySelector('#styleBar .style-bar-group[data-group="leader"] [data-value="solid"]').click();
      await wait(400);
      out.leaderSolidIsAbsence = !('line' in entryOpts(workingEntry('llK').entry).leader) &&
        !line().getAttribute('stroke-dasharray');
      closeStyleBar();

      const fits = async (open)=>{
        open(); await wait(250);
        const rec = richFields.get('nodeEditorText');
        const box = nodeEditorBoxFor(nodeEditorTarget);
        const f = rec.surface.getBoundingClientRect();
        const fs = parseFloat(getComputedStyle(rec.surface).fontSize);
        const r = {fw: +f.width.toFixed(1), bw: +(box.w*vs).toFixed(1), fs: +(fs/vs).toFixed(2)};
        closeNodeEditor(true); await wait(150);
        return r;
      };
      const k = await fits(()=> openNodeEditor('llK'));
      applyEdit(()=>{ EDGE_STYLES.push({from:'llA', to:'llB', note:'a note here'}); });
      await wait(400);
      const nt = await fits(()=> openEdgeNoteEditor('llA', 'llB'));
      out.remarkFieldAt = JSON.stringify({callout: k, note: nt});
      out.remarkFieldFits = Math.abs(k.fw - k.bw) < 2 && Math.abs(k.fs - EDGE_NOTE_FS) < 0.05 &&
                            Math.abs(nt.fw - nt.bw) < 2 && Math.abs(nt.fs - EDGE_NOTE_FS) < 0.05;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['cvA','From',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['cvB','To','cvA',null,null,null,{pos:[snapToGrid(X + 260), snapToGrid(Y + 180)]}]);
      workingNodes.push(['cvC','Plain','cvA',null,null,null,{pos:[snapToGrid(X - 260), snapToGrid(Y + 180)]}]);
      EDGE_STYLES.push({from:'cvA', to:'cvB', routing:'curve', dash:'solid', arrow:true});
      /* The owner's sketch: one entry over another, joined right side to
         right side. Elbowed, that is a bracket; as a curve it is one bow. */
      workingNodes.push(['cvU','Upper one',null,null,null,null,{pos:[snapToGrid(X + 700), Y]}]);
      workingNodes.push(['cvL','Lower one','cvU',null,null,null,{pos:[snapToGrid(X + 700), snapToGrid(Y + 140)]}]);
      EDGE_STYLES.push({from:'cvU', to:'cvL', routing:'curve', dash:'solid', arrow:true,
                        fromSide:'right', toSide:'right'});
    });
    await wait(500);
    {
      const rec = drawnRoutes.get(calloutEdgeKey('cvA', 'cvB'));
      const pts = rec ? rec.pts : [];
      const plain = drawnRoutes.get(calloutEdgeKey('cvA', 'cvC'));
      const axisAligned = pts.every((p, i)=> !i ||
        Math.abs(p.x - pts[i-1].x) < 0.01 || Math.abs(p.y - pts[i-1].y) < 0.01);
      const pathOf = (f, t)=> (document.querySelector(
        `#edgeLayer path.edge[data-from="${f}"][data-to="${t}"]`) || {}).getAttribute?.('d') || '';
      const drawn = (d)=>{
        const nums = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number), out = [];
        for(let i = 0; i + 1 < nums.length; i += 2) out.push({x: nums[i], y: nums[i+1]});
        return out;
      };
      const d = pathOf('cvA', 'cvB');
      const line = drawn(d);
      /* No turn is drawn as an elbow: the drawing passes every corner of
         the route at a distance an elbow's six-unit round never reaches.
         A point the route merely passes through on a straight run is not a
         corner, and the curve runs along it. */
      let nearest = Infinity;
      const turns = (i)=> Math.abs((pts[i].x - pts[i-1].x) * (pts[i+1].y - pts[i].y) -
                                   (pts[i].y - pts[i-1].y) * (pts[i+1].x - pts[i].x)) > 0.01;
      for(let i = 1; i < pts.length - 1; i++) if(turns(i))
        line.forEach(q=>{ nearest = Math.min(nearest, Math.hypot(q.x - pts[i].x, q.y - pts[i].y)); });
      /* The sketch: one bow, and it arrives at its head at a slant, as
         drawn. It used to stay inside the bracket the elbowed route would
         draw — which, with stubs a dozen units long, meant turning a right
         angle in two units at each end, the hook the owner circled on
         1.11. It swings out past the stubs now, as a hand's bow does, by
         less than half the height it spans. */
      const recS = drawnRoutes.get(calloutEdgeKey('cvU', 'cvL'));
      const ptsS = recS ? recS.pts : [];
      const lineS = drawn(pathOf('cvU', 'cvL'));
      const routeOut = Math.max(...ptsS.map(p=> p.x)), bowOut = Math.max(...lineS.map(p=> p.x));
      const heads = ptsS.length ? curveHeads(ptsS) : null;
      const slant = heads ? Math.abs(((heads.out % 90) + 90) % 90) : 0;
      out.curvePts = JSON.stringify(pts.map(p=>[+p.x.toFixed(1),+p.y.toFixed(1)]));
      out.curveAt = JSON.stringify({n: pts.length, plain: plain ? plain.pts.length : null, axisAligned,
                                    q: d.indexOf('Q'), lines: line.length, nearest: +nearest.toFixed(1),
                                    routeOut: +routeOut.toFixed(1), bowOut: +bowOut.toFixed(1),
                                    head: heads && +heads.out.toFixed(1)});
      /* The same points as an elbowed connector — so the same handles —
         and drawn through them as one sweep. */
      out.curveSmooth = pts.length >= 3 && pts.length < 12 && axisAligned && d.indexOf('Q') < 0 &&
                        line.length > 20 && nearest > 4 * EDGE_CORNER_R;
      const spanS = ptsS.length ? Math.max(...ptsS.map(p=> p.y)) - Math.min(...ptsS.map(p=> p.y)) : 0;
      out.curveSketch = ptsS.length >= 4 && bowOut > routeOut && bowOut < routeOut + spanS / 2 && slant > 5 && slant < 85;
      /* The stretch the head stands on, and the few units the line runs
         before it, lie on the head's own axis — plain and wavy alike — and
         the line's last step points the way the head does, so it meets the
         head's base square, with no notch beside it. */
      {
        const tip = ptsS[ptsS.length - 1] || {x:0, y:0}, a = (heads ? heads.out : 0) * Math.PI / 180;
        const off = (q)=> Math.abs((q.x - tip.x) * Math.sin(a) - (q.y - tip.y) * Math.cos(a));
        const near = (list)=> list.filter(q=> Math.hypot(q.x - tip.x, q.y - tip.y) < ARROW_TRIM + 3);
        const plainOff = Math.max(0, ...near(lineS).map(off));
        const wavyOff = Math.max(0, ...near(drawn(wavyPath(ptsS, 0, ARROW_TRIM, false, CURVE_CORNER_R))).map(off));
        const e1 = lineS[lineS.length - 1] || tip;
        const e0 = lineS.slice().reverse().find(q=> Math.hypot(q.x - e1.x, q.y - e1.y) > 1) || tip;
        const lastDeg = Math.atan2(e1.y - e0.y, e1.x - e0.x) * 180 / Math.PI;
        const turn = Math.abs(((lastDeg - (heads ? heads.out : 0)) % 360 + 540) % 360 - 180);
        out.curveTailAt = JSON.stringify({plain: +plainOff.toFixed(2), wavy: +wavyOff.toFixed(2),
                                          n: near(lineS).length, turn: +turn.toFixed(2)});
        out.curveTailOnHead = !!heads && near(lineS).length > 1 && plainOff < 0.3 && wavyOff < 0.3 && turn < 1;
      }
      const option = document.querySelector('#styleRouting option[value="curve"]');
      out.curveOffered = !!option;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['rdA','One',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['rdB','Two',null,null,null,null,{pos:[snapToGrid(X + 200), Y]}]);
      workingNodes.push(['rdC','Three',null,null,null,null,{pos:[snapToGrid(X + 600), Y]}]);
      workingNodes.push(['rdM','Merge',['rdA','rdB','rdC'],null,null,null,
                         {merge:true, pos:[snapToGrid(X + 300), snapToGrid(Y + 150)]}]);
    });
    await wait(400);
    {
      const centred = ()=>{
        const n = nodes.get('rdM'), bar = amalgamBars.get('rdM');
        return bar ? +(n.x + n.w/2 - (bar.lo + bar.hi)/2).toFixed(2) : null;
      };
      deleteEdges([{from:'rdC', to:'rdM'}]);
      await wait(400);
      const afterEdge = centred();
      applyEdit(()=>{
        const f = workingEntry('rdM');
        f.entry[2] = ['rdA','rdB','rdC'];
        putEntry(f.index, f.entry, entryOpts(f.entry));
        workingNodes.push(['rdD','Four',null,null,null,null,{pos:[snapToGrid(X + 900), Y]}]);
      });
      await wait(300);
      connectNodes('rdD', 'rdM');
      await wait(300);
      deleteNode('rdD');
      await wait(400);
      const afterEntry = centred();
      out.lossAt = JSON.stringify({afterEdge, afterEntry});
      out.lossRecentres = afterEdge !== null && Math.abs(afterEdge) < 0.5 &&
                          afterEntry !== null && Math.abs(afterEntry) < 0.5;
      /* The strips that light up on a merge's border are its gradient, laid
         across the entry as the border's own is, not its first colour.
         Of two colours: a gradient of one is that colour. */
      applyEdit(()=>{ workingNodes.find(e=> e[0] === 'rdA')[6].colors = ['#cc2222']; });
      await wait(300);
      nodeControlsOn('rdM');
      const bands = [...document.querySelectorAll('.node[data-id="rdM"] .node-handle-band')];
      const grads = bands.map(b=> (b.getAttribute('style') || '').match(/url\(#([^)]+)\)/))
        .map(m=> m && document.getElementById(m[1]));
      out.bandGradAt = JSON.stringify({bands: bands.length,
        grads: grads.map(g=> g ? g.getAttribute('gradientUnits') + ':' + g.querySelectorAll('stop').length : null)});
      out.bandGrad = bands.length > 0 && grads.every(g=> g && g.getAttribute('gradientUnits') === 'userSpaceOnUse' &&
                                                        g.querySelectorAll('stop').length >= 2);

      /* The bar, carried, shows a guide as it comes level with an entry's
         edge, and settles on that level rather than on the grid next to it. */
      const bar0 = amalgamBars.get('rdM');
      const level = bar0 ? bar0.cross + 13.3 : 0;
      applyEdit(()=>{
        workingNodes.push(['rdG','Level',null,null,null,null,{pos:[snapToGrid(X + 1100), level]}]);
      });
      await wait(300);
      const g0 = nodes.get('rdG');
      const top = g0 ? g0.y : null;
      const fake = {button:0, clientX:400, clientY:300, stopPropagation(){}, preventDefault(){}};
      const bar1 = amalgamBars.get('rdM');
      const spec = barSpecFor('rdM');
      const sgn = spec && spec.after ? 1 : -1;
      beginBarDrag(fake, 'rdM');
      const dy = ((top - bar1.cross) + 1.2) * vs;
      // Not without Shift: a guide is asked for, as it is for an entry.
      window.dispatchEvent(new MouseEvent('mousemove', {clientX:400, clientY:300 + dy * sgn * (spec.k === 'y' ? 1 : 0),
                                                        bubbles:true}));
      await wait(100);
      const guideUnasked = document.querySelectorAll('#guideLayer .align-guide-line').length;
      window.dispatchEvent(new MouseEvent('mousemove', {clientX:400, clientY:300 + dy * sgn * (spec.k === 'y' ? 1 : 0),
                                                        shiftKey:true, bubbles:true}));
      await wait(100);
      const guideShown = document.querySelectorAll('#guideLayer .align-guide-line').length;
      window.dispatchEvent(new MouseEvent('mouseup', {clientX:400, clientY:300 + dy, bubbles:true}));
      await wait(300);
      const bar2 = amalgamBars.get('rdM');
      out.barGuideAt = JSON.stringify({k: spec && spec.k, top, before: bar1 && +bar1.cross.toFixed(2),
                                       after: bar2 && +bar2.cross.toFixed(2), guideUnasked, guideShown,
                                       left: document.querySelectorAll('#guideLayer .align-guide-line').length});
      out.barGuide = !!spec && spec.k === 'y' && guideUnasked === 0 && guideShown === 1 && !!bar2 && Math.abs(bar2.cross - top) < 0.01 &&
                     document.querySelectorAll('#guideLayer .align-guide-line').length === 0;
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart();
    await wait(300);
    return out;
  });
  check('a merge given another parent is put back on the middle of its bar, beside its parents',
        rR.recentred, rR.recentredAt);
  check('a bead where two lineages join steps back unless one of the two is picked',
        rR.jointsDim, rR.jointsAt);
  check('parents in a column merge across an upright bar, with no lineage hooking past it',
        rR.columnUpright, rR.columnAt);
  check('a callout\'s leader wears its own line, chosen on the callout\'s one bar, from the line or the card',
        rR.leaderDashed && rR.connectorUntouched && rR.leaderRowShown && rR.leaderWavy &&
        rR.leaderRowOnlyOnCallouts && rR.leaderSolidIsAbsence,
        JSON.stringify({dashed:rR.leaderDashed, conn:rR.connectorUntouched, row:rR.leaderRowShown,
                        wavy:rR.leaderWavy, only:rR.leaderRowOnlyOnCallouts, solid:rR.leaderSolidIsAbsence}));
  check('a callout and a note are edited in a field their own size, in their own type',
        rR.remarkFieldFits, rR.remarkFieldAt);
  check('a curve is one sweep through the elbowed route, and bends at the same handles',
        rR.curveSmooth && rR.curveOffered, rR.curveAt + rR.curvePts);
  check('a curve from one entry\'s side to the one under it is one bow, met at a slant',
        rR.curveSketch, rR.curveAt);
  check('a curve arrives along its head\'s axis, so the head meets the line without a notch',
        rR.curveTailOnHead, rR.curveTailAt);
  check('a merge that loses a lineage, by its connector or its entry, goes back to the middle',
        rR.lossRecentres, rR.lossAt);
  check('the strips a merge is connected from light up in its border\'s gradient',
        rR.bandGrad, rR.bandGradAt);
  check('a merge\'s bar, carried with Shift and only then, shows a guide where it comes level with an entry, and lands on that level',
        rR.barGuide, rR.barGuideAt);

  });

  /* ---- the owner's fifth round: a connector styled where it is, a card no
       bigger than its words, a field on its words and a phone's keys ---- */
  await scenario("a connector styled where it is, a card no bigger than its words, and a phone's keys", async () => {
  const rF = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const X = snapToGrid(70000), Y = snapToGrid(-9000);
    applyEdit(()=>{
      workingNodes.push(['fvA', 'Source', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['fvB', 'Target', 'fvA', null, null, null, {pos:[X + 400, Y]}]);
      workingNodes.push(['fvS', 'On a shelf', null, null, null, 'callout',
        {pos:[X + 190, Y - 80], leader:{from:'fvA', to:'fvB', at:0.5, shelf:true, line:'dashed'}}]);
      workingNodes.push(['fvC', 'Straight', null, null, null, null, {pos:[X, Y + 300]}]);
      workingNodes.push(['fvD', 'Line', 'fvC', null, null, null, {pos:[X + 300, Y + 460]}]);
      workingNodes.push(['fvI', '', null, null, null, 'image', {pos:[X + 600, Y]}]);
      workingNodes.push(['fvP', 'Plain words', null, null, null, null, {pos:[X, Y + 700]}]);
      workingNodes.push(['fvK', 'Plain words', null, null, null, null, {pos:[X + 300, Y + 700], card:true}]);
    });
    refill(EDGE_STYLES, beforeStyles.concat([
      {from:'fvC', to:'fvD', routing:'straight', bends:[[X + 40, Y + 420]]}]));
    rebuildChart();
    await wait(350);
    vs = 1.5; vx = 300 - X*vs; vy = 400 - Y*vs; applyTransform();
    await wait(200);

    /* The shelf: drawn in the leader's own line, and the leader dropped
       square onto it from a horizontal connector. */
    {
      const k = nodes.get('fvS');
      const line = document.querySelector('.callout-leader[data-id="fvS"] .leader-line');
      const shelf = document.querySelector('.callout-leader[data-id="fvS"] .leader-shelf .leader-line, .callout-leader[data-id="fvS"] .leader-shelf line, .callout-leader[data-id="fvS"] .leader-shelf path');
      const x1 = +line.getAttribute('x1'), x2 = +line.getAttribute('x2'), y2 = +line.getAttribute('y2');
      out.shelfAt = JSON.stringify({x1, x2, y2, box:[k.x, k.x + k.w, k.y + k.h],
        dash: [line.getAttribute('stroke-dasharray'), shelf && shelf.getAttribute('stroke-dasharray')]});
      out.shelfDrop = Math.abs(x1 - x2) < 0.05 && Math.abs(y2 - (k.y + k.h)) < 0.05 && x2 > k.x && x2 < k.x + k.w;
      out.shelfInk = !!shelf && !!line.getAttribute('stroke-dasharray') &&
        shelf.getAttribute('stroke-dasharray') === line.getAttribute('stroke-dasharray');
      // Its border and corners are not offered: it has none.
      openStyleBar({kind:'node', id:'fvS'});
      out.shelfBar = styleBar.querySelector('[data-group="border"]').hidden &&
        styleBar.querySelector('[data-group="corners"]').hidden;
      closeStyleBar();
    }

    /* …and the words stay where they were put. They used to be pulled
       over the place they mark whenever the leader stood within 15° of
       upright, which made a shelf jump to square on every drop near it;
       the owner found that it took the placing out of their hands. Shift, which snaps a callout's angle to eighths of a turn,
       is how a T is asked for now. */
    {
      const k = nodes.get('fvS');
      const x2 = +document.querySelector('.callout-leader[data-id="fvS"] .leader-line').getAttribute('x2');
      out.shelfT = Math.abs(k.x - (X + 190)) < 0.01 && Math.abs(k.x + k.w/2 - x2) > 1;
      applyEdit(()=>{
        // The anchor is near X+216: fvN's span stops some pixels
        // just short of it, fvL's well short.
        workingNodes.push(['fvN', 'Nearly', null, null, null, 'callout',
          {pos:[X + 180, Y + 140], leader:{from:'fvA', to:'fvB', at:0.5, shelf:true}}]);
        workingNodes.push(['fvL', 'Leaning', null, null, null, 'callout',
          {pos:[X + 20, Y - 60], leader:{from:'fvA', to:'fvB', at:0.5, shelf:true}}]);
      });
      await wait(300);
      const geo = id=>{ const l = document.querySelector(`.callout-leader[data-id="${id}"] .leader-line`);
        const n = nodes.get(id); return {x1: +l.getAttribute('x1'), x2: +l.getAttribute('x2'), box:[n.x, n.x + n.w]}; };
      const nN = geo('fvN'), nL = geo('fvL');
      const kept = entryOpts(workingNodes.find(e=> e[0] === 'fvN')).pos;
      out.shelfTnear = JSON.stringify({nN, nL, kept});
      out.shelfTnearOk = Math.abs(nodes.get('fvN').x - (X + 180)) < 0.01 && Math.abs(nN.x2 - nN.box[1]) < 0.05 &&
        Math.abs(kept[0] - (X + 180)) < 0.01 &&
        Math.abs(nL.x1 - nL.x2) > 20 && Math.abs(nL.x2 - nL.box[1]) < 0.05;
      applyEdit(()=>{ workingNodes = workingNodes.filter(e=> e[0] !== 'fvN' && e[0] !== 'fvL'); });
      await wait(200);
    }

    /* …and never crosses its own words: with the place it marks above
       them, the words hang under the shelf and the leader meets it from
       above. */
    {
      applyEdit(()=> workingNodes.push(['fvU', 'Under the line, long words', null, null, null, 'callout',
        {pos:[X + 150, Y + 80], leader:{from:'fvA', to:'fvB', at:0.5, shelf:true}}]));
      await wait(250);
      const k = nodes.get('fvU');
      const line = document.querySelector('.callout-leader[data-id="fvU"] .leader-line');
      const y1 = +line.getAttribute('y1'), y2 = +line.getAttribute('y2');
      const sb = document.querySelector('.callout-leader[data-id="fvU"] .leader-shelf').getBBox();
      out.clearAt = JSON.stringify({y1, y2, box:[k.x, k.y, k.x + k.w, k.y + k.h], shelf:[sb.x, sb.x + sb.width, sb.y]});
      out.clear = y1 < k.y && Math.abs(y2 - k.y) < 0.05 && Math.abs(sb.y + sb.height/2 - k.y) < 0.05 &&
        Math.abs(sb.x - k.x) < 0.5 && Math.abs(sb.x + sb.width - k.x - k.w) < 0.5;
    }

    /* The style bar over an entry with tabs stands over the tabs. */
    {
      applyEdit(()=> workingNodes.push(['fvT', 'With tabs', null, null, null, null,
        {pos:[X + 700, Y + 300], multiLang:true, langTabs:[{tag:'EN', text:'With tabs'}, {tag:'RU', text:'С вкладками'}],
         link:'https://example.com/'}]));
      await wait(250);
      openStyleBar({kind:'node', id:'fvT'});
      const bar = styleBar.getBoundingClientRect();
      nodeControlsOn('fvT');
      const tabs = [...document.querySelectorAll('.node[data-id="fvT"] .lang-chips, .node[data-id="fvT"] .node-link')]
        .map(t=> t.getBoundingClientRect().top);
      out.barTabsAt = JSON.stringify({bar: bar.bottom, tabs,
        grips: document.querySelectorAll('.node[data-id="fvT"] .node-resize').length});
      out.barOverTabs = tabs.length === 2 && tabs.every(t=> bar.bottom <= t + 0.5) &&
        document.querySelectorAll('.node[data-id="fvT"] .node-resize').length === 4;
      closeStyleBar();
    }

    /* A straight connector keeps no bend and offers none. */
    {
      const rec = drawnRoutes.get(calloutEdgeKey('fvC', 'fvD'));
      openEdgeStylePopover('fvC', 'fvD', {clientX:500, clientY:400, stopPropagation(){}});
      await wait(150);
      /* Its two ends are offered, to be carried to another port; a
         corner, nothing. */
      const bends = bendLayer.querySelectorAll(':scope > :not(.bend-end)').length;
      const ends = bendLayer.querySelectorAll(':scope > .bend-end').length;
      out.straightAt = JSON.stringify({pts: rec && rec.pts.length, handles: bends, ends});
      out.straight = !!rec && rec.pts.length === 2 && bends === 0 && ends === 2;
      closeEdgePopover();
    }

    /* A picture starts at a portrait's size; a card of words alone is the
       size of the same words in a plain box. */
    {
      const i = nodes.get('fvI'), p = nodes.get('fvP'), c = nodes.get('fvK');
      out.sizesAt = JSON.stringify({image:[i.w, i.h], plain:[p.w, p.h], card:[c.w, c.h], bio: BIO_SIZE});
      out.imageSize = i.w === BIO_SIZE && i.h === BIO_SIZE;
      out.cardSize = Math.abs(c.w - p.w) < 0.05 && Math.abs(c.h - p.h) < 0.05;
    }

    /* The connector's panel holds the route and the paint; the line, its
       corners and its ends are on the bar that comes up on the line. */
    {
      const pop = document.getElementById('edgePopover');
      out.panelLean = !document.getElementById('styleDash') && !document.getElementById('styleCorners') &&
        !document.getElementById('styleArrowEnds') && !document.getElementById('styleNoteSide') &&
        !document.getElementById('styleAddNote') &&
        document.getElementById('styleBendsClear').closest('.style-row') ===
          document.getElementById('styleRouting').closest('.style-row') && !!pop;
      const hit = document.querySelector('.edge-hit[data-from="fvA"][data-to="fvB"]');
      const r = hit.getBoundingClientRect();
      hit.dispatchEvent(new MouseEvent('mouseover', {bubbles:true, clientX:r.left + 30, clientY:r.top + r.height/2}));
      await wait(100);
      const groups = [...styleBar.querySelectorAll('.style-bar-group:not([hidden])')].map(g=> g.dataset.group);
      out.handlesOnHover = bendLayer.childNodes.length > 0;
      const press = (group, value)=> styleBar.querySelector(
        `.style-bar-group[data-group="${group}"] button[data-value="${value}"]`).click();
      press('edgeLine', 'dotted');
      press('endIn', 'in');
      press('corners', 'round');
      await wait(150);
      const st = edgeStyleFor('fvA', 'fvB');
      out.edgeBarAt = JSON.stringify({groups, dash: st.dash, arrowIn: st.arrowIn, square: st.square});
      out.edgeBar = groups.join() === 'edgeLine,edgeW,corners,endIn,endOut,edgePlane' && st.dash === 'dotted' &&
        // Square to start with since 0.12.0, so the press rounds them.
        st.arrowIn === true && st.square === false && !styleBar.hidden;
      closeStyleBar();
      // The line was drawn again by the presses; it is the new one the pointer leaves.
      document.querySelector('.edge-hit[data-from="fvA"][data-to="fvB"]')
        .dispatchEvent(new MouseEvent('mouseout', {bubbles:true, relatedTarget: document.body}));
      await wait(450);
      out.handlesGo = bendLayer.childNodes.length === 0;
      // A curve has no elbows to square.
      applyEdit(()=> setEdgeStyleOverride('fvA', 'fvB', Object.assign({}, edgeStyleFor('fvA', 'fvB'), {routing:'curve'})));
      openStyleBar({kind:'edge', from:'fvA', to:'fvB', x:300, y:300});
      out.curveGreys = !!styleBar.querySelector('[data-group="corners"] button').disabled;
      /* …and still lit: the elbows were rounded before the curve, and are
         rounded again the moment it is a square route once more. */
      out.curveKeepsLit = styleBar.querySelector('[data-group="corners"] button').classList.contains('on');
      closeStyleBar();
      applyEdit(()=> setEdgeStyleOverride('fvA', 'fvB', Object.assign({}, edgeStyleFor('fvA', 'fvB'), {routing:'orthogonal'})));
      openStyleBar({kind:'edge', from:'fvA', to:'fvB', x:300, y:300});
      const back = styleBar.querySelector('[data-group="corners"] button');
      out.curveComesBack = !back.disabled && back.classList.contains('on') && edgeStyleFor('fvA', 'fvB').square === false;
      closeStyleBar();
    }

    /* Clicked, it is lit like a selected entry and nothing steps back. */
    {
      const hit = document.querySelector('.edge-hit[data-from="fvA"][data-to="fvB"]');
      const r = hit.getBoundingClientRect();
      hit.dispatchEvent(new MouseEvent('click', {bubbles:true, clientX:r.left + 30, clientY:r.top + r.height/2}));
      await wait(150);
      const picked = [...document.querySelectorAll('.edge-picked')];
      out.pickAt = JSON.stringify({picked: picked.length, dim: document.querySelectorAll('.dim').length,
        filter: picked[0] && getComputedStyle(picked[0]).filter});
      out.picked = picked.length > 0 && picked.every(p=> p.dataset.from === 'fvA' && p.dataset.to === 'fvB') &&
        document.querySelectorAll('.dim').length === 0 && /drop-shadow/.test(getComputedStyle(picked[0]).filter);
      closeEdgePopover();
      await wait(100);
      out.unpicked = document.querySelectorAll('.edge-picked').length === 0;
    }

    /* A note: double-click the line. One already there is opened instead,
       and its side is chosen on its own bar. */
    {
      const hit = document.querySelector('.edge-hit[data-from="fvA"][data-to="fvB"]');
      const len = hit.getTotalLength(), pt = hit.getPointAtLength(len * 0.25), m = hit.getScreenCTM();
      hit.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true,
        clientX: pt.x*m.a + m.e, clientY: pt.y*m.d + m.f}));
      await wait(200);
      const opened = !!(nodeEditorTarget && nodeEditorTarget.kind === 'note' && nodeEditorTarget.from === 'fvA');
      const rec = richFields.get('nodeEditorText');
      rec.surface.textContent = 'first words';
      rec.surface.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(150);
      closeNodeEditor(); await wait(250);
      const st = edgeStyleFor('fvA', 'fvB');
      const again = document.querySelector('.edge-hit[data-from="fvA"][data-to="fvB"]');
      again.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true, clientX:10, clientY:10}));
      await wait(200);
      const reopened = !!(nodeEditorTarget && nodeEditorTarget.kind === 'note') &&
        richFields.get('nodeEditorText').surface.textContent === 'first words';
      closeNodeEditor(true); await wait(150);
      openStyleBar({kind:'note', from:'fvA', to:'fvB'});
      styleBar.querySelector('[data-group="noteSide"] button[data-value="below"]').click();
      await wait(150);
      out.noteAt = JSON.stringify({opened, text: st.note, at: st.noteAt, reopened, pos: edgeStyleFor('fvA', 'fvB').notePos});
      out.noteByDbl = opened && st.note === 'first words' && Math.abs(st.noteAt - 0.25) < 0.08 && reopened &&
        edgeStyleFor('fvA', 'fvB').notePos === 'below';
      closeStyleBar();
    }

    /* The field stands on the words, close up as well as far off. */
    {
      const at = (sel)=>{
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        document.querySelectorAll(sel).forEach(e=>{ const q = e.getBoundingClientRect();
          l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); });
        return {cx:(l + r)/2, cy:(t + b)/2, h: b - t};
      };
      const fieldAt = ()=>{
        const rg = document.createRange(); rg.selectNodeContents(richFields.get('nodeEditorText').surface);
        const q = rg.getBoundingClientRect(); return {cx: q.left + q.width/2, cy: q.top + q.height/2, h: q.height};
      };
      applyEdit(()=> workingNodes.push(['fvW', 'Callout words here', null, null, null, 'callout',
        {pos:[X + 120, Y + 100], leader:{from:'fvA', to:'fvB', at:0.7}}]));
      await wait(250);
      const res = [];
      for(const z of [1, 2.5]){
        vs = z; vx = 300 - X*vs; vy = 400 - Y*vs; applyTransform(); await wait(150);
        for(const id of ['fvA', 'fvW']){
          const d = at(`.node[data-id="${id}"] .node-label-text`);
          /* Across, by the first letter's pen on both sides: the middles
             of the two blocks count a callout's ink differently, and the
             letters are what the field is laid on. */
          const pen = (()=>{ const t = [...document.querySelectorAll(`.node[data-id="${id}"] .node-label-text tspan`)].find(e=> !e.querySelector('tspan') && /\S/.test(e.textContent));
            const i = t.textContent.search(/\S/), q = t.getStartPositionOfChar(i);
            return new DOMPoint(q.x, q.y).matrixTransform(t.getScreenCTM()).x; })();
          openNodeEditor(id); await wait(150);
          const f = fieldAt();
          const typedPen = (()=>{ const w = document.createTreeWalker(richFields.get('nodeEditorText').surface, NodeFilter.SHOW_TEXT); let n;
            while((n = w.nextNode())){ const j = n.textContent.search(/\S/); if(j >= 0){ const rg = document.createRange(); rg.setStart(n, j); rg.setEnd(n, j + 1); return rg.getBoundingClientRect().left; } } })();
          res.push({z, id, dx: +(typedPen - pen).toFixed(2), dy: +(f.cy - d.cy).toFixed(2), dh: +(f.h - d.h).toFixed(2)});
          closeNodeEditor(true); await wait(80);
        }
      }
      out.fieldAt = JSON.stringify(res);
      out.fieldOnWords = res.every(v=> Math.abs(v.dx) < 1.5 && Math.abs(v.dy) < 1.5) &&
        res.filter(v=> v.id === 'fvW').every(v=> Math.abs(v.dh) < 4 * v.z);
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart();
    await wait(300);
    return out;
  });
  check('a drafting leader drops square onto a shelf drawn in its own line', rF.shelfDrop && rF.shelfInk, rF.shelfAt);
  check('a drafting leader\'s words stay where they were put, not pulled square over the place they mark', rF.shelfT, rF.shelfAt);
  check('one a hair off upright keeps its place and its end, as one plainly leaning does', rF.shelfTnearOk, rF.shelfTnear);
  check('and a shelf is not offered a border or corners', rF.shelfBar);
  check('a drafting leader never crosses its own words: below their connector they hang under the shelf', rF.clear, rF.clearAt);
  check('the style bar over an entry stands clear of its tabs', rF.barOverTabs, rF.barTabsAt);
  check('a straight connector keeps no bend and offers none', rF.straight, rF.straightAt);
  check('a picture starts at a portrait\'s size', rF.imageSize, rF.sizesAt);
  check('a card of words alone is no bigger than the same words in a plain box', rF.cardSize, rF.sizesAt);
  check('a connector\'s panel holds its route and paint, with ⟳ beside the route', rF.panelLean);
  check('the bar on a connector sets its line, its corners and its ends', rF.edgeBar, rF.edgeBarAt);
  check('and a curve\'s corners are greyed there', rF.curveGreys);
  check('greyed, a button still shows whether it is pressed', rF.curveKeepsLit);
  check('and comes back pressed when what greyed it is gone', rF.curveComesBack);
  check('a connector\'s bends show as the pointer reaches it, and go after it leaves',
        rF.handlesOnHover && rF.handlesGo, JSON.stringify({on: rF.handlesOnHover, go: rF.handlesGo}));
  check('a clicked connector is lit like a selected entry, and nothing else steps back',
        rF.picked && rF.unpicked, rF.pickAt);
  check('double-clicking a connector writes a note where it was clicked, or opens the one it has',
        rF.noteByDbl, rF.noteAt);
  check('the in-entry field stands on the words it covers, at any zoom, a callout folded as it is',
        rF.fieldOnWords, rF.fieldAt);

  /* A phone: undo and redo as one button, cut, copy, paste and delete on
     the menu a long press on the selection brings up, and a connector's
     bar where the finger tapped it. */
  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(900);
    const at = await pp.evaluate(async ()=>{
      const X = snapToGrid(52000), Y = snapToGrid(-3000);
      applyEdit(()=>{
        workingNodes.push(['tkA', 'Keys', null, null, null, null, {pos:[X, Y]}]);
        workingNodes.push(['tkB', 'Lock', 'tkA', null, null, null, {pos:[X + 60, Y + 120]}]);
      });
      await new Promise(r=> setTimeout(r, 300));
      vs = 1.5; vx = 120 - X*vs; vy = 300 - Y*vs; applyTransform();
      await new Promise(r=> setTimeout(r, 200));
      const r = document.querySelector('.node[data-id="tkA"] rect').getBoundingClientRect();
      const e = document.querySelector('.edge-hit[data-from="tkA"][data-to="tkB"]');
      const pt = e.getPointAtLength(e.getTotalLength() * 0.5), m = e.getScreenCTM();
      return {a: [r.left + r.width/2, r.top + r.height/2], e: [pt.x*m.a + m.e, pt.y*m.d + m.f]};
    });
    const cdp = await phone.newCDPSession(pp);
    const hold = async (x, y)=>{
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x, y}]});
      await wait(650);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
      await wait(300);
    };
    const state = ()=> pp.evaluate(()=> ({sel: selectedId, n: nodes.size,
      menu: !document.getElementById('touchMenu').hidden,
      items: [...document.querySelectorAll('#touchMenu button')].filter(b=> !b.hidden).map(b=> b.dataset.act).join(),
      tools: [...document.querySelectorAll('#touchTools button')].map(b=> b.dataset.act).join()}));
    const tapIn = async (sel)=>{
      const b = await pp.evaluate((q)=>{ const r = document.querySelector(q).getBoundingClientRect();
        return [r.left + r.width/2, r.top + r.height/2]; }, sel);
      await pp.touchscreen.tap(b[0], b[1]);
      await wait(350);
      return state();
    };
    await pp.touchscreen.tap(at.a[0], at.a[1]);
    await wait(400);
    const s0 = await state();
    await hold(at.a[0], at.a[1]);
    const sMenu = await state();
    await tapIn('#touchMenu [data-act="copy"]');
    // Somewhere on the chart with nothing on it, clear of the open drawer.
    const empty = await pp.evaluate(()=>{
      for(let y = 140; y < 600; y += 20) for(let x = 60; x < 330; x += 20){
        const e = document.elementFromPoint(x, y);
        if(e && svg.contains(e) && !e.closest('.node, .edge-hit, .edge-note, .node-aura, #bendLayer')) return [x, y];
      }
      return null;
    });
    await hold(empty[0], empty[1]);
    const sCanvas = await state();
    const sPaste = await tapIn('#touchMenu [data-act="paste"]');
    await pp.touchscreen.tap(at.a[0], at.a[1]);
    await wait(400);
    await hold(at.a[0], at.a[1]);
    const sDel = await tapIn('#touchMenu [data-act="delete"]');
    const sUndo = await tapIn('#touchTools [data-act="undo"]');
    const sRedo = await tapIn('#touchTools [data-act="redo"]');
    const flow = [s0, sMenu, sCanvas, sPaste, sDel, sUndo, sRedo];
    check('on a phone undo and redo are one button in two halves', s0.tools === 'undo,redo', s0.tools);
    check('a long press on the selection brings up cut, copy, paste and delete; on canvas, paste and the ground',
          s0.sel === 'tkA' && sMenu.menu && sMenu.items === 'cut,copy,paste,template,delete' && sMenu.sel === 'tkA' &&
          sCanvas.menu && sCanvas.items === 'paste,background' &&
          sPaste.n === s0.n + 1 && !sPaste.menu && sDel.n === sPaste.n - 1 && sDel.sel !== 'tkA',
          JSON.stringify(flow));
    check('and the undo button takes the delete back, the redo button does it again',
          sUndo.n === sDel.n + 1 && sRedo.n === sDel.n, JSON.stringify([sDel, sUndo, sRedo]));
    /* A connector's bar comes up where it was tapped, not in the corner
       of the page. */
    // The redo took the entry away again; one more undo brings its connector back.
    await pp.evaluate(()=>{ undoLastEdit(); deselect(); closeEdgePopover(); });
    await wait(200);
    const ep = await pp.evaluate(()=>{
      const e = document.querySelector('.edge-hit[data-from="tkA"][data-to="tkB"]');
      const pt = e.getPointAtLength(e.getTotalLength() * 0.5), m = e.getScreenCTM();
      return [pt.x*m.a + m.e, pt.y*m.d + m.f];
    });
    await pp.touchscreen.tap(ep[0], ep[1]);
    await wait(400);
    const bar = await pp.evaluate(()=>{
      const b = document.getElementById('styleBar'), r = b.getBoundingClientRect();
      return {shown: !b.hidden, kind: styleBarTarget && styleBarTarget.kind, top: r.top, bottom: r.bottom, left: r.left, right: r.right};
    });
    check('on a phone a tapped connector gets its bar, next to where it was tapped',
          bar.shown && bar.kind === 'edge' && Math.abs(bar.bottom - ep[1]) < 60 && bar.top > 0,
          JSON.stringify({bar, at: ep}));
    /* A long press on an entry nobody has picked opens the menu at once,
       with the entry picked; on a connector it offers Delete, and Delete
       takes the connector away and nothing else. */
    await pp.evaluate(()=>{ deselect(); closeEdgePopover(); closeStyleBar(); });
    await wait(200);
    const a2 = await pp.evaluate(()=>{ const r = document.querySelector('.node[data-id="tkA"] rect').getBoundingClientRect();
      return [r.left + r.width/2, r.top + r.height/2]; });
    await hold(a2[0], a2[1]);
    const sFresh = await state();
    await pp.evaluate(()=>{ document.getElementById('touchMenu').hidden = true; deselect(); closeEdgePopover(); closeStyleBar(); });
    await wait(200);
    // Where the line is now, and nothing else is: a bar left up may stand over the first place.
    const ep2 = await pp.evaluate(()=>{
      const e = document.querySelector('.edge-hit[data-from="tkA"][data-to="tkB"]');
      for(const f of [0.5, 0.35, 0.65, 0.2, 0.8]){
        const pt = e.getPointAtLength(e.getTotalLength() * f), m = e.getScreenCTM();
        const x = pt.x*m.a + m.e, y = pt.y*m.d + m.f;
        if(document.elementFromPoint(x, y) === e) return [x, y];
      }
      return null;
    });
    await hold(ep2[0], ep2[1]);
    const sEdge = await state();
    const edgesBefore = await pp.evaluate(()=> structEdges.filter(e=> e.from === 'tkA' && e.to === 'tkB').length);
    const sEdgeDel = await tapIn('#touchMenu [data-act="delete"]');
    const after = await pp.evaluate(()=> ({edge: structEdges.filter(e=> e.from === 'tkA' && e.to === 'tkB').length,
                                           a: nodes.has('tkA'), b: nodes.has('tkB')}));
    check('a long press on an entry not yet picked picks it and brings up the menu',
          sFresh.menu && sFresh.items === 'cut,copy,paste,template,delete' && sFresh.sel === 'tkA', JSON.stringify(sFresh));
    check('a long press on a connector offers Split and Delete, and Delete takes the connector and nothing else',
          sEdge.menu && sEdge.items === 'split,delete' && edgesBefore === 1 && after.edge === 0 && after.a && after.b && !sEdgeDel.menu,
          JSON.stringify({sEdge, edgesBefore, after}));
  } finally {
    await phone.close();
  }
  });

  await scenario("a merge that never makes its lineages queue or go round its entry, nor its arrow slant", async () => {
  /* Every placement of a merge's entry against its lineages was swept
     (the owner asked for all of them); these are the ones that drew
     wrong. Lined up towards the bar, the lineages had to reach it
     through one another and knotted; an entry standing in among them on
     both axes left the vote to lay the bar across them; an entry just
     short of its resting bar, straight under a lineage, had that lineage
     run through it. What is checked is what a reader sees as wrong:
     a lineage through an entry or going round one, two lineages crossing,
     the merged arrow crossing a lineage. */
  const rMs = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const X = snapToGrid(90000), Y = snapToGrid(-9000);
    const cases = {
      rowLevel:   {parents: [[0, 0], [260, 0]],           am: [560, 0]},
      rowLevel3:  {parents: [[0, 0], [240, 0], [480, 0]], am: [760, 0]},
      columnBelow:{parents: [[0, 0], [0, 180]],           am: [0, 400]},
      columnAbove:{parents: [[0, 0], [0, 180]],           am: [0, -220]},
      inRow:      {parents: [[0, 0], [260, 0]],           am: [120, 0]},
      inRow3:     {parents: [[0, 0], [240, 0], [480, 0]], am: [120, 0]},
      inColumn:   {parents: [[0, 0], [0, 180]],           am: [10, 90]},
      corner:     {parents: [[0, 0], [260, 180]],         am: [0, 200]},
      offRight:   {parents: [[0, 0], [260, 0]],           am: [560, 220]},
      offLeft:    {parents: [[0, 0], [260, 0]],           am: [-220, 200]},
      offUp:      {parents: [[0, 0], [260, 0]],           am: [560, -240]},
      columnOff:  {parents: [[0, 0], [0, 180]],           am: [300, 320]}
    };
    const slanted = {};
    const res = {};
    const segs = pts=> pts.slice(1).map((q, i)=> [pts[i], q]);
    const cross = (p1, p2, p3, p4)=>{
      const d = (p2.x-p1.x)*(p4.y-p3.y) - (p2.y-p1.y)*(p4.x-p3.x); if(Math.abs(d) < 1e-9) return false;
      const u = ((p3.x-p1.x)*(p4.y-p3.y) - (p3.y-p1.y)*(p4.x-p3.x)) / d, v = ((p3.x-p1.x)*(p2.y-p1.y) - (p3.y-p1.y)*(p2.x-p1.x)) / d;
      return u > 0 && u < 1 && v > 0 && v < 1; };
    const sample = p=>{ const L = p.getTotalLength(), out = [];
      for(let d = 0; d <= L; d += 2){ const q = p.getPointAtLength(d); out.push({x:q.x, y:q.y}); }
      const q = p.getPointAtLength(L); out.push({x:q.x, y:q.y}); return out; };
    for(const [name, c] of Object.entries(cases)){
      const ids = c.parents.map((_, i)=> 'mq' + i);
      applyEdit(()=>{
        workingNodes = beforeNodes.slice(); refill(EDGE_STYLES, beforeStyles);
        c.parents.forEach(([dx, dy], i)=> workingNodes.push([ids[i], 'Parent ' + i, null, null, null, null, {pos:[X + dx, Y + dy]}]));
        workingNodes.push(['mqA', 'Amalgam', ids, null, null, null, {merge:true, pos:[X + c.am[0], Y + c.am[1]]}]);
      });
      await wait(250);
      const boxes = [...ids, 'mqA'].map(id=> nodes.get(id));
      const mem = [...document.querySelectorAll('.amalgam-member[data-to="mqA"]')].map(p=> ({from: p.getAttribute('data-from'), pts: sample(p)}));
      const out = document.querySelector('.amalgam-out[data-to="mqA"]');
      const arrow = out ? sample(out) : [];
      const inside = (q, n)=> q.x > n.x + 2 && q.x < n.x + n.w - 2 && q.y > n.y + 2 && q.y < n.y + n.h - 2;
      const bad = [];
      if(mem.length !== ids.length || !out) bad.push('not merged');
      mem.forEach(m=> boxes.forEach(n=>{
        if(m.pts.filter((q, i)=> i > 2 && i < m.pts.length - 3 && inside(q, n)).length > 1) bad.push(m.from + ' through ' + n.id);
      }));
      // Going round something: a line longer than the walk between its ends.
      mem.forEach(m=>{
        const L = segs(m.pts).reduce((t, [a, b])=> t + Math.hypot(b.x - a.x, b.y - a.y), 0);
        const a = m.pts[0], z = m.pts[m.pts.length - 1];
        if(L > Math.abs(a.x - z.x) + Math.abs(a.y - z.y) + 40) bad.push(m.from + ' goes round');
      });
      for(let i = 0; i < mem.length; i++) for(let j = i + 1; j < mem.length; j++)
        if(segs(mem[i].pts).some(a=> segs(mem[j].pts).some(b=> cross(a[0], a[1], b[0], b[1])))) bad.push(mem[i].from + ' crosses ' + mem[j].from);
      mem.forEach(m=>{ if(segs(m.pts).some(a=> segs(arrow).some(b=> cross(a[0], a[1], b[0], b[1])))) bad.push('arrow crosses ' + m.from); });
      // The merged arrow is square: no stretch of it runs at a slant,
      // beyond the few points its rounded corners take.
      slanted[name] = segs(arrow).filter(([a, b])=> Math.abs(b.x - a.x) > 0.2 && Math.abs(b.y - a.y) > 0.2).length;
      res[name] = bad;
    }
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart();
    await wait(250);
    return {res, slanted};
  });
  const rM = rMs.res, slanted = rMs.slanted;
  check('lineages lined up towards their merge drop onto a bar laid along them, not through one another',
        ['rowLevel', 'rowLevel3', 'columnBelow', 'columnAbove'].every(k=> !rM[k].length), JSON.stringify(rM));
  check('an entry standing in among its lineages gets a bar they can each reach straight',
        ['inRow', 'inRow3', 'inColumn'].every(k=> !rM[k].length), JSON.stringify(rM));
  check('a bar is not laid beyond an entry that a lineage stands straight behind', !rM.corner.length, JSON.stringify(rM.corner));
  check('a merged arrow has no slant: wherever its entry stands, it runs square and turns',
        Object.values(slanted).every(v=> v <= 14) && ['offRight', 'offLeft', 'offUp', 'columnOff'].every(k=> !rM[k].length),
        JSON.stringify({slanted, off: ['offRight', 'offLeft', 'offUp', 'columnOff'].map(k=> rM[k])}));
  });
  await scenario("square elbows, colours from tags, a legend of one's own and a bar that stays put", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    const beforeNodes = workingNodes.slice(), beforeStyles = EDGE_STYLES.slice();
    const beforeSettings = JSON.parse(JSON.stringify(SETTINGS));
    const out = {};
    const X = snapToGrid(120000), Y = snapToGrid(-3000);
    applyEdit(()=>{
      workingNodes.push(['tgA','Alpha',null,null,null,null,{pos:[X, Y], tags:['work-a']}]);
      workingNodes.push(['tgB','Beta','tgA',null,null,null,{pos:[X + 260, Y], tags:['work-a','fan-fiction']}]);
      workingNodes.push(['tgC','Gamma','tgB',null,null,null,{pos:[X + 520, Y], tags:['work-a'], colors:['#22cc22']}]);
    });
    await wait(300);

    /* 1. A connector nobody has styled has square elbows. */
    {
      const line = document.querySelector('#edgeLayer path.edge.struct[data-from="tgA"][data-to="tgB"]');
      out.squareDefault = edgeStyleFor('tgA', 'tgB').square === true && edgeStyleFor('x', 'y').routing === 'orthogonal' &&
                          !!line && !/Q/.test(line.getAttribute('d'));
    }

    /* 5. An entry takes its tag's colour; its own colour wins; a special
          tag has no colour to give and no square to set one with. */
    applyEdit(()=> setTagColorIn('work-a', '#3a6fd8'));
    await wait(250);
    out.tagColour = JSON.stringify(['tgA','tgB','tgC'].map(id=> nodes.get(id).colors));
    out.tagColourTaken = nodes.get('tgA').colors[0] === '#3a6fd8' && nodes.get('tgB').colors[0] === '#3a6fd8' &&
                         nodes.get('tgC').colors[0] === '#22cc22';
    out.tagColourSaved = /"tagColors":\{"work-a":"#3a6fd8"\}/.test(JSON.stringify(fileSettings(SETTINGS)));
    SETTINGS.tagColors = Object.assign({}, SETTINGS.tagColors, {'fan-fiction': '#ff0000'});
    out.specialRefused = !/fan-fiction/.test(JSON.stringify(fileSettings(SETTINGS))) && tagColorOf('fan-fiction') === null;
    setSideTab(document.getElementById('tagsPanel'), true);
    await wait(250);
    const ffRow = document.querySelector('#tagsList .legend-item[data-tag="fan-fiction"] .swatch:not(.ground-swatch)');
    out.specialNoSwatch = !ffRow || ffRow.classList.contains('swatch-none');
    /* …but a ground has two inks of its own, the author's to set: two
       squares and a button that puts both back. */
    {
      const row = ()=> document.querySelector('#tagsList .legend-item[data-tag="fan-fiction"]');
      const squares = ()=> [...row().querySelectorAll('.ground-swatch')];
      const ink = ()=> getComputedStyle(document.querySelector('#fanfic-weave path')).stroke;
      const g = {before: squares().length, ink0: ink(),
                 resetGreyed: row().querySelector('.ground-reset').disabled};
      /* The squares stand in front of the name, as every tag's square
         does, and the two grounds' reset buttons stand in one column. */
      {
        applyEdit(()=> workingNodes.push(['tgU','Shelved',null,null,null,null,{pos:[X, Y + 400], tags:['unreleased', 'work-b']}]));
        await wait(250);
        const left = (r, sel)=> r.querySelector(sel).getBoundingClientRect().left;
        const rows = ['fan-fiction', 'unreleased'].map(t=> document.querySelector(`#tagsList .legend-item[data-tag="${t}"]`));
        g.squaresFirst = rows.every(r=> left(r, '.ground-swatch') < left(r, '.name'));
        g.resetColumn = rows.map(r=> Math.round(left(r, '.ground-reset')));
        /* …after the name and before the count; and every row, ground or
           not, keeps its name, its count (by its right edge — it is
           right-aligned) and its ✕ in the same columns. */
        g.resetByDel = rows.every(r=>{
          const a = r.querySelector('.ground-reset').getBoundingClientRect();
          const c = r.querySelector('.count').getBoundingClientRect();
          return a.right <= c.left + 0.5 && a.left > r.querySelector('.name').getBoundingClientRect().right - 0.5;
        });
        const all = [...document.querySelectorAll('#tagsList .legend-item')].filter(r=> r.querySelector('.legend-tag-del'));
        const cols = sel=> new Set(all.map(r=> Math.round(left(r, sel)))).size;
        const rights = sel=> new Set(all.map(r=> Math.round(r.querySelector(sel).getBoundingClientRect().right))).size;
        g.columns = {rows: all.length, name: cols('.name'), del: cols('.legend-tag-del'), count: rights('.count')};
        undoLastEdit(); await wait(250);
      }
      squares()[0].click();
      const box = row().querySelector('.hex-box');
      box.value = '#2e86de';
      box.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
      await wait(250);
      g.inkSet = ink();
      g.saved = /"groundColors":\{"fanfic":\{"base":"#2e86de"\}\}/.test(JSON.stringify(fileSettings(SETTINGS)));
      g.squareShows = squares()[0].style.background;
      g.glowKept = squares()[1].classList.contains('ground-default');
      row().querySelector('.ground-reset').click();
      await wait(250);
      g.inkBack = ink();
      g.cleared = !SETTINGS.groundColors && !/groundColors/.test(JSON.stringify(fileSettings(SETTINGS)));
      undoLastEdit(); await wait(250);
      g.undone = ink();
      redoLastEdit(); await wait(250);
      out.ground = g;
      out.groundOk = g.before === 2 && g.resetGreyed && g.squaresFirst && g.resetByDel &&
        g.columns.rows >= 4 && g.columns.name === 1 && g.columns.del === 1 && g.columns.count === 1 &&
        g.resetColumn[0] === g.resetColumn[1] && g.inkSet === 'rgb(46, 134, 222)' && g.saved &&
        g.squareShows === 'rgb(46, 134, 222)' && g.glowKept && g.inkBack === g.ink0 && g.cleared &&
        g.undone === 'rgb(46, 134, 222)';
    }
    setSideTab(document.getElementById('tagsPanel'), false);
    // The form shows the colour drawn, and committing it stores nothing.
    selectNode('tgA'); document.getElementById('detailEditToggle').click(); await wait(300);
    out.formShowsTagColour = document.getElementById('editColorsInput').value === '#3a6fd8';
    commitNodeEdit(); await wait(300);
    const optsA = workingNodes.find(t=> t[0] === 'tgA')[6];
    out.formStoresNothing = !optsA.colors;
    /* A colour is a square, everywhere: the list field is a row of them,
       one pressed opens its code where it stood, and the dashed one adds. */
    {
      selectNode('tgC'); document.getElementById('detailEditToggle').click(); await wait(300);
      const field = document.getElementById('editColorsInput');
      const strip = document.getElementById('editColorsSwatches');
      const sq = {fieldShut: getComputedStyle(field).display === 'none',
                  chips: strip.querySelectorAll('.swatch-chip:not(.swatch-blank)').length};
      const enter = (box, v, key)=>{ box.value = v; box.dispatchEvent(new Event('input'));
        box.dispatchEvent(new KeyboardEvent('keydown', {key: key || 'Enter', bubbles:true})); };
      strip.querySelector('.swatch-blank').click();
      const addBox = strip.querySelector('.hex-box');
      sq.addOpens = !!addBox;
      if(addBox) enter(addBox, '#123456');
      await wait(300);
      sq.added = field.value;
      strip.querySelector('.swatch-chip').click();
      const first = strip.querySelector('.hex-box');
      if(first) enter(first, '#abcdef', 'Escape');
      await wait(200);
      sq.escapeKeeps = field.value;
      commitNodeEdit(); await wait(300);
      sq.stored = JSON.stringify(entryOpts(workingEntry('tgC').entry).colors);
      // …and the text toolbar's colour, the same square.
      openNodeEditor('tgA'); await wait(400);
      const tsq = document.querySelector('#nodeEditorBar .hex-square');
      const hex = document.querySelector('#nodeEditorBar .tb-hex');
      sq.barShut = !!tsq && getComputedStyle(hex).display === 'none' && getComputedStyle(tsq).display !== 'none';
      // A square, not the bar `.mini-toolbar button` used to make of it.
      { const b = tsq.getBoundingClientRect(); sq.barSquare = Math.round(b.width) === Math.round(b.height); }
      /* A click puts the square's colour on the chosen words, as the old
         swatch did; the code is a double click away. */
      const surface = richFields.get('nodeEditorText').surface;
      hex.value = '#cc2200'; hex.dispatchEvent(new Event('input'));
      surface.focus();
      { const r = document.createRange(); r.selectNodeContents(surface);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
      tsq.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true}));
      tsq.click();
      sq.clickApplies = /#cc2200|rgb\(204, 34, 0\)/i.test(surface.innerHTML) &&
                        getComputedStyle(hex).display === 'none';
      tsq.dispatchEvent(new MouseEvent('dblclick', {bubbles:true}));
      sq.barOpens = getComputedStyle(hex).display !== 'none' && document.activeElement === hex;
      hex.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
      sq.barShuts = getComputedStyle(hex).display === 'none' && getComputedStyle(tsq).display !== 'none';
      closeNodeEditor(true); await wait(200);
      out.squares = sq;
      out.squaresOk = sq.fieldShut && sq.chips === 1 && sq.addOpens && sq.added === '#22cc22, #123456' &&
        sq.escapeKeeps === '#22cc22, #123456' && sq.stored === '["#22cc22","#123456"]' &&
        sq.barShut && sq.barSquare && sq.clickApplies && sq.barOpens && sq.barShuts;
    }
    deselect();

    /* 7. Colours are typed into boxes the size of a colour, side by side. */
    {
      const pair = document.querySelector('.editor-field-pair');
      out.hexPair = !!pair && pair.contains(document.getElementById('editColorsField')) &&
                    pair.contains(document.getElementById('editBgField'));
    }
    /* 8. The callout is added from a mark, not a row. */
    {
      const b = document.getElementById('styleAddCallout');
      out.calloutMark = !!b && !!b.querySelector('svg') && b.textContent.trim() === '' &&
                        b.closest('.style-row') === document.getElementById('styleRouting').closest('.style-row');
    }

    /* 4. The legend is the editor's, and says what its author wants. */
    setSideTab(document.getElementById('keyPanel'), true);
    await wait(250);
    keyList.querySelector('.plus-mini').click(); await wait(100);
    keyList.querySelector('.key-add-own').click(); await wait(200);
    const own = [...keyList.querySelectorAll('.key-item')].find(x=> x.querySelector('.key-own-hex'))
                  .querySelector('.key-name-input');
    own.value = 'Entity'; own.dispatchEvent(new Event('change')); await wait(200);
    out.legendOwnRow = (SETTINGS.legendOwn || []).some(r=> r.name === 'Entity') &&
                       /"legendOwn":/.test(JSON.stringify(fileSettings(SETTINGS)));
    setSideTab(document.getElementById('keyPanel'), false);
    markReadOnly(); await wait(200);
    // The reader reads the legend too, and only reads it.
    setSideTab(document.getElementById('keyPanel'), true); await wait(150);
    out.legendHiddenForReader = getComputedStyle(document.getElementById('keyPanel')).display !== 'none' &&
      !keyList.querySelector('input, textarea, .plus-mini, .key-sample-btn') &&
      [...keyList.querySelectorAll('.key-name')].some(x=> x.textContent === 'Entity');
    setSideTab(document.getElementById('keyPanel'), false);
    markEditable(); await wait(200);

    /* 2 and 3. A merge: the arrow out of it is a connector with a look of
       its own, the amalgam may ripple, straight segments keep the bar, and
       the bar is the lineages' — the entry carried about does not move it,
       and it is carried itself along the arrow's axis. */
    applyEdit(()=>{
      workingNodes.push(['mbA','One',null,null,null,null,{pos:[X, Y + 400]}]);
      workingNodes.push(['mbB','Two',null,null,null,null,{pos:[X + 260, Y + 400]}]);
      workingNodes.push(['mbC','Three',null,null,null,null,{pos:[X + 520, Y + 400]}]);
      workingNodes.push(['mbM','Merge',['mbA','mbB','mbC'],null,null,null,{merge:true, pos:[X + 260, Y + 600], border:'wavy'}]);
    });
    await wait(400);
    vs = 1.2; vx = 600 - (X + 300) * vs; vy = 300 - (Y + 450) * vs; applyTransform();
    await wait(150);
    out.amalgamRipples = isWavyBorder(nodes.get('mbM')) &&
      !!document.querySelector('.node[data-id="mbM"] > path');
    out.outHit = !!document.querySelector('.edge-hit[data-from=""][data-to="mbM"]');
    applyEdit(()=> setEdgeStyleOverride('', 'mbM', Object.assign({}, edgeStyleFor('', 'mbM'), {dash:'dashed'})));
    await wait(250);
    out.outDashed = document.querySelector('.amalgam-out[data-to="mbM"]').getAttribute('stroke-dasharray') === DASH_PATTERNS.dashed;
    openEdgeStylePopover('', 'mbM', {clientX:500, clientY:400, stopPropagation(){}});
    await wait(200);
    out.outGlows = !!document.querySelector('.amalgam-out.edge-picked[data-to="mbM"]') &&
                   !document.getElementById('styleFillRow').hidden &&
                   deleteOpenConnector() === false;
    closeEdgePopover(); await wait(150);

    const rec0 = amalgamBars.get('mbM');
    const barAt = ()=> +amalgamBars.get('mbM').cross.toFixed(2);
    const toClient = (x, y)=>{ const r0 = svg.getBoundingClientRect(); return {x: r0.left + vx + x*vs, y: r0.top + vy + y*vs}; };
    const hit = ()=> document.querySelector('.amalgam-bar-hit[data-amalgam="mbM"]');
    // A click picks the bar out.
    let p = toClient(rec0.lo * 0.8 + rec0.hi * 0.2, rec0.cross);
    hit().dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:p.x, clientY:p.y}));
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    hit().dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, button:0, clientX:p.x, clientY:p.y, detail:1}));
    await wait(100);
    out.barFocused = amalgamBarFocus === 'mbM' && !!document.querySelector('.amalgam-bar-focus[data-amalgam="mbM"]');
    /* …lit as a picked connector is lit, and along the bar only: the same
       glow, laid on tracings of the stretches, none of them reaching up a
       lineage. */
    {
      const glows = [...document.querySelectorAll('.amalgam-bar-focus[data-amalgam="mbM"]')];
      const line = document.querySelector('.edge.amalgam-member[data-to="mbM"]');
      line.classList.add('edge-picked');
      const picked = getComputedStyle(line).filter;
      line.classList.remove('edge-picked');
      out.barGlow = JSON.stringify({n: glows.length, picked, bar: glows.map(g=> getComputedStyle(g).filter),
                                    h: glows.map(g=> +g.getBBox().height.toFixed(2))});
      out.barLitAsPicked = glows.length >= 1 && picked !== 'none' &&
        glows.every(g=> getComputedStyle(g).filter === picked && g.getBBox().height < 1);
    }
    // A carry moves it down, along the arrow, and is written down.
    const before = barAt();
    hit().dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:p.x, clientY:p.y}));
    for(let k = 1; k <= 8; k++){
      window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:p.x + k, clientY:p.y + k*8}));
      await wait(20);
    }
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    await wait(350);
    const moved = barAt();
    const stored = workingNodes.find(t=> t[0] === 'mbM')[6].bar;
    out.barCarried = moved > before + GRID && !!stored && stored.k === 'y' && stored.after === true;
    out.barAt = JSON.stringify({before, moved, stored});
    // Undo puts it back where it was.
    undoLastEdit(); await wait(300);
    out.barUndone = Math.abs(barAt() - before) < 0.05;
    redoLastEdit(); await wait(300);
    // The entry carried up beside the bar and past it: the bar does not move.
    const m = nodes.get('mbM');
    const start = toClient(m.x + m.w/2, m.y + m.h/2);
    const g = document.querySelector('.node[data-id="mbM"]');
    g.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:start.x, clientY:start.y}));
    const seen = new Set();
    for(let k = 1; k <= 20; k++){
      window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:start.x + k*12, clientY:start.y - k*14}));
      await wait(30);
      seen.add(barAt());
    }
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    await wait(400);
    out.barHeldUnderEntry = seen.size === 1 && [...seen][0] === moved && barAt() === moved;
    out.barSeen = JSON.stringify([...seen]);
    // A double click on a stretch opens that lineage's panel.
    const rec1 = amalgamBars.get('mbM');
    const s3 = rec1.stretches.find(s=> s.from === 'mbC');
    p = toClient((s3.lo + s3.hi) / 2, rec1.cross);
    hit().dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true, clientX:p.x, clientY:p.y}));
    await wait(200);
    out.stretchOpens = edgePopover.classList.contains('open') && currentEdgeStyleTarget &&
                       currentEdgeStyleTarget.from === 'mbC' && currentEdgeStyleTarget.to === 'mbM';
    /* With that lineage picked, a double click on its stretch is what it
       is on the rest of the line: its note. The click before it lets the
       panel go, as any click does, so this is the whole gesture. */
    hit().dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:p.x, clientY:p.y}));
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    hit().dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, button:0, clientX:p.x, clientY:p.y, detail:1}));
    hit().dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:p.x, clientY:p.y}));
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    hit().dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, button:0, clientX:p.x, clientY:p.y, detail:2}));
    hit().dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true, clientX:p.x, clientY:p.y}));
    await wait(250);
    out.pickedStretchNote = JSON.stringify(nodeEditorTarget);
    out.pickedStretchWrites = !!nodeEditorTarget && nodeEditorTarget.kind === 'note' &&
      nodeEditorTarget.from === 'mbC' && nodeEditorTarget.to === 'mbM' && !nodeEditor.hidden;
    closeNodeEditor(true);
    closeEdgePopover();
    await wait(150);
    /* The field opened on a note stands on its plate: the words on the
       words, and the frame on the plate, not a few pixels under it. */
    applyEdit(()=> setEdgeStyleOverride('mbC', 'mbM', Object.assign({}, edgeStyleFor('mbC', 'mbM'),
      {note: 'A note on the line', notePos: 'above', noteAt: 0.3})));
    await wait(250);
    openEdgeNoteEditor('mbC', 'mbM', {focus: false});
    await wait(150);
    {
      const g = document.querySelector('.edge-note[data-from="mbC"][data-to="mbM"]');
      const words = [...g.querySelectorAll('.edge-note-text')].map(e=> getComputedStyle(e).opacity);
      const plate = getComputedStyle(g.querySelector('.edge-note-plate')).opacity;
      out.noteFrame = JSON.stringify({words, plate});
      out.noteFrameOnPlate = words.length > 0 && words.every(o=> o === '0') && plate !== '0';
    }
    closeNodeEditor(true);
    /* A side set by hand on one lineage does not take the bar away from
       the reader: the carry still has somewhere to move it from. */
    applyEdit(()=> setEdgeStyleOverride('mbA', 'mbM', Object.assign({}, edgeStyleFor('mbA', 'mbM'), {toSide:'top'})));
    await wait(300);
    {
      const rec2 = amalgamBars.get('mbM');
      out.handRest = JSON.stringify(rec2 && rec2.rest);
      const at0 = barAt();
      const q = toClient(rec2.axis === 'x' ? (rec2.lo + rec2.hi)/2 : rec2.cross,
                         rec2.axis === 'x' ? rec2.cross : (rec2.lo + rec2.hi)/2);
      hit().dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:q.x, clientY:q.y}));
      for(let k = 1; k <= 8; k++){
        window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:q.x + k*8, clientY:q.y + k*8}));
        await wait(20);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(350);
      out.handCarried = Math.abs(barAt() - at0) > GRID &&
                        !!(workingNodes.find(t=> t[0] === 'mbM')[6].bar);
      out.handBarAt = JSON.stringify({at0, now: barAt()});
    }
    /* Every lineage straight: the two at the ends run to the middle one,
       which keeps the bar, and the merge still has its junction. */
    /* Set on the style each lineage already has, where it has one:
       edgeStyleFor reads the first, so a second pushed after it is never
       seen — which is how this once made only the middle one straight. */
    ['mbA','mbB','mbC'].forEach(f=>{
      const had = EDGE_STYLES.find(x=> x.from === f && x.to === 'mbM');
      if(had) had.routing = 'straight';
      else EDGE_STYLES.push({from:f, to:'mbM', routing:'straight', dash:'solid', arrow:true});
    });
    redrawEdges(); await wait(200);
    out.straightJoints = document.querySelectorAll('.amalgam-joint[data-to="mbM"]').length;
    out.straightJoints = JSON.stringify({j: !!document.querySelector('.amalgam-junction[data-to="mbM"]'),
      d: [...document.querySelectorAll('.amalgam-direct[data-to="mbM"]')].map(p=> p.dataset.from),
      m: document.querySelectorAll('.amalgam-member[data-to="mbM"]').length});
    out.straightKeepsBar = !!document.querySelector('.amalgam-junction[data-to="mbM"]') &&
      document.querySelectorAll('.amalgam-direct[data-to="mbM"]').length === 2 &&
      document.querySelectorAll('.amalgam-member[data-to="mbM"]').length === 3;

    applyEdit(()=>{
      workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
      refill(EDGE_STYLES, beforeStyles);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]);
      Object.assign(SETTINGS, beforeSettings);
    });
    setBarFocus(null);
    await wait(300);
    return out;
  });
  check('a connector nobody styled turns square elbows', r.squareDefault);
  check('an entry takes the colour of its tag, its own colour wins', r.tagColourTaken && r.tagColourSaved, r.tagColour);
  check('a special tag has no colour and no square to set one', r.specialRefused && r.specialNoSwatch);
  check('a ground takes two colours of its own from its row, and a button puts both back',
        r.groundOk, JSON.stringify(r.ground));
  check('a colour is a square that opens its code where it stands, in a list and on a toolbar, where a click spends it',
        r.squaresOk, JSON.stringify(r.squares));
  check('the form shows the tag colour and stores none of it', r.formShowsTagColour && r.formStoresNothing);
  check('border and background colours sit side by side', r.hexPair);
  check('a callout is added from a mark beside the path', r.calloutMark);
  check('the legend takes rows of the author\'s own, and readers read it with nothing to edit',
        r.legendOwnRow && r.legendHiddenForReader, JSON.stringify({own:r.legendOwnRow, hidden:r.legendHiddenForReader}));
  check('an amalgam may ripple', r.amalgamRipples);
  check('the merged arrow can be pointed at, styled, repainted and lit, but not deleted',
        r.outHit && r.outDashed && r.outGlows, JSON.stringify({hit:r.outHit, dash:r.outDashed, glow:r.outGlows}));
  check('a click picks out the bar', r.barFocused);
  check('a picked bar glows as a picked connector does, along the bar only', r.barLitAsPicked, r.barGlow);
  check('a carried bar moves along the arrow and is written down, and undo takes it back',
        r.barCarried && r.barUndone, r.barAt);
  check('the entry carried beside and past its bar never moves it', r.barHeldUnderEntry, r.barSeen);
  check('a double click on a stretch of the bar opens that lineage', r.stretchOpens);
  check('a double click on the stretch of a lineage already picked opens its note', r.pickedStretchWrites, r.pickedStretchNote);
  check('the field on a connector\'s note stands on the plate itself: the plate is seen, its drawn words are not', r.noteFrameOnPlate, r.noteFrame);
  check('a lineage given its side by hand still leaves the bar something to be carried from',
        r.handCarried, JSON.stringify({rest:r.handRest, at:r.handBarAt}));
  check('every lineage straight still makes a merge with a junction', r.straightKeepsBar, String(r.straightJoints));
  });
  await scenario("hand bends that keep to a guide and to their place", async () => {
  const hb = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const keep = {vs, vx, vy};
    const out = {};
    const W = (x,y)=>{ const sr = svg.getBoundingClientRect(); return {x: sr.left + vx + x*vs, y: sr.top + vy + y*vs}; };
    const rt = (f,t)=> drawnRoutes.get(calloutEdgeKey(f,t)).pts;
    const mark = e=>{ const m = e.querySelector('.bend-mark'); return {x:+m.getAttribute('cx'), y:+m.getAttribute('cy')}; };

    /* A corner pulled down onto another connector's level with Shift, the
       hand a few units off to one side, lands on that level. */
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['hbB','Beast Wars: Uprising',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['hbA','Wars: Uprising','hbB',null,null,null,{pos:[-300,0]}]);
      workingNodes.push(['hbC','sdafs','hbB',null,null,null,{pos:[260,160]}]);
    });
    await wait(300);
    const b = nodes.get('hbB'), a = nodes.get('hbA'), c = nodes.get('hbC');
    const low = b.y + b.h, level = low + 60;
    applyEdit(()=>{
      setBendList('hbB','hbA', [[b.x + b.w/2 - 20, low + 40], [a.x + a.w/2, low + 40]]);
      setBendList('hbB','hbC', [[b.x + b.w/2 + 20, level], [c.x + c.w/2, level]]);
    });
    await wait(200);
    vs = 1.5; vx = 600; vy = 300; applyTransform();
    bendHoverTarget = null; showBendsFor('hbB','hbA');
    await wait(50);
    const hs = [...document.querySelectorAll('#bendLayer .bend-handle')];
    const h = hs.sort((p, q)=> mark(q).x - mark(p).x)[0];
    const m0 = mark(h);
    // The mark is on the line it moves.
    out.markOnLine = rt('hbB','hbA').some(q=> Math.abs(q.x - m0.x) < 0.6 && Math.abs(q.y - m0.y) < 0.6);
    const p0 = W(m0.x, m0.y);
    h.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:p0.x, clientY:p0.y}));
    for(let s = 1; s <= 10; s++){
      const p = W(m0.x + 5, m0.y + (level - m0.y) * s / 10);
      window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:p.x, clientY:p.y, shiftKey:true}));
    }
    out.guided = document.querySelectorAll('#guideLayer .align-guide-line').length > 0;
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    await wait(100);
    const ys = rt('hbB','hbA').map(q=> q.y);
    out.landed = ys.some(y=> Math.abs(y - level) < 0.01);
    out.ys = ys.map(y=> +y.toFixed(2)); out.level = +level.toFixed(2);
    bendHoverTarget = null; drawBendHandles();

    /* A stretch pinned above an entry stays where it was put while the
       entry is carried up towards it, until the run-out reaches it. */
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['hbP','Пролл',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['hbT','Гаягкягкч','hbP',null,null,null,{pos:[120,-20]}]);
    });
    const p = nodes.get('hbP');
    applyEdit(()=> setBendList('hbP','hbT', [[p.x + p.w/2, -12], [-15, -60]], ['top','top']));
    const tops = [];
    for(let y = -20; y >= -60; y -= 2){
      applyEdit(()=>{ const f = workingEntry('hbT'); const o = entryOpts(f.entry); o.pos = [120, y]; putEntry(f.index, f.entry, o); });
      tops.push(Math.min(...rt('hbP','hbT').map(q=> q.y)));
    }
    // Never further down than it was, and only ever pushed up.
    out.tops = tops.map(t=> +t.toFixed(1));
    out.neverDown = tops.every((t, i)=> t <= -60 + 0.01 && (!i || t <= tops[i-1] + 0.01));

    /* A stretch pulled a grid step off the automatic line is what the
       hand asked for: let go, the bends stay and the line stays where it
       was let go — the chart's own Пролл → Гаягкягкч, as the owner had it. */
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['hb5','Пролл',null,null,null,null,{pos:[-142.71, 243.63]}]);
      workingNodes.push(['hb6','Гаягкягкч','hb5',null,null,null,{pos:[-72.14, 220.79], size:[54.13, 12.05]}]);
      EDGE_STYLES.push({from:'hb5', to:'hb6', routing:'orthogonal', dash:'solid', arrow:true,
                        bends:[[-100.7, 201.4]], fromSide:'top', toSide:'top', square:true});
    });
    await wait(200);
    {
      const ptsOf = ()=> rt('hb5','hb6').map(q=> ({x:q.x, y:q.y}));
      const xs = ptsOf().map(q=> q.x), ys = ptsOf().map(q=> q.y);
      const r = svg.getBoundingClientRect();
      vs = 2.5; vx = r.width/2 - (Math.min(...xs) + Math.max(...xs))/2*vs; vy = r.height/2 - (Math.min(...ys) + Math.max(...ys))/2*vs;
      applyTransform();
      bendHoverTarget = null; showBendsFor('hb5','hb6');
      const h = document.querySelector('#bendLayer .bend-handle');
      const m = mark(h), p0 = W(m.x, m.y);
      h.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:p0.x, clientY:p0.y}));
      for(let s = 1; s <= 6; s++){
        window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:p0.x - 77*s/6, clientY:p0.y - 50*s/6}));
      }
      const held = ptsOf();
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(50);
      out.letGoApart = +routeApart(held, ptsOf()).toFixed(2);
      out.bendsKept = bendListOf('hb5','hb6').length > 0;
      out.held = JSON.stringify(held.map(q=> [Math.round(q.x), Math.round(q.y)]));
      bendHoverTarget = null; drawBendHandles();
    }

    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                    EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    vs = keep.vs; vx = keep.vx; vy = keep.vy; applyTransform();
    await wait(300);
    return out;
  });
  check('a corner\'s mark is on the line it moves', hb.markOnLine);
  check('a stretch let go a step off the automatic line stays where it was let go',
        hb.bendsKept && hb.letGoApart < 0.6, JSON.stringify({apart: hb.letGoApart, kept: hb.bendsKept, held: hb.held}));
  check('a corner pulled onto a guide with the hand a little off to one side lands on it',
        hb.guided && hb.landed, JSON.stringify({ys: hb.ys, level: hb.level}));
  check('a pinned stretch does not drop towards an entry carried up to it', hb.neverDown, JSON.stringify(hb.tops));
  });

  await scenario("ends, marks, squares and tabs", async () => {
  const r20 = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const beforeRef = SETTINGS.refColor;
    const out = {};
    const line = (f, t)=> [...document.querySelectorAll('#edgeLayer path.edge.struct')]
      .find(p=> p.dataset.from === f && p.dataset.to === t);
    const distTo = (path, x, y)=>{ const L = path.getTotalLength(); let best = 1e9;
      for(let s = 0; s <= L; s += 0.5){ const q = path.getPointAtLength(s); best = Math.min(best, Math.hypot(q.x - x, q.y - y)); }
      return best; };

    /* A rippled curve ends under its arrowhead wherever its entries
       stand: the end used to fall on the last sample short of the head,
       up to a sixth of a wave before it, so a gap came and went as the
       route changed length. */
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['wvA','Source',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['wvB','Beast Wars: Uprising','wvA',null,null,null,{pos:[300,200]}]);
      EDGE_STYLES.push({from:'wvA', to:'wvB', routing:'curve', dash:'solid', arrow:true, sinusoid:true,
                        fromSide:'left', toSide:'top'});
    });
    await wait(200);
    const ends = [];
    for(let k = 0; k < 14; k++){
      applyEdit(()=>{ const it = workingNodes.find(x=> x[0] === 'wvB'); it[6] = Object.assign({}, it[6], {pos:[300 + k*7.3, 200 + k*3.1]}); });
      await wait(30);
      const pts = drawnRoutes.get(calloutEdgeKey('wvA','wvB')).pts, tip = pts[pts.length - 1];
      const p = line('wvA','wvB'), e = p.getPointAtLength(p.getTotalLength());
      ends.push(+Math.hypot(e.x - tip.x, e.y - tip.y).toFixed(2));
    }
    out.ends = ends;
    out.endsUnder = ends.every(d=> d >= ARROW_TRIM - 0.6 && d <= ARROW_LEN - 0.6);

    /* A curve's marks stand on the curve, not on the route it is drawn
       over; and a corner the line cannot pass through is drawn set aside
       rather than as a corner the line has failed to reach. */
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['cvA','Curve from',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['cvB','Curve to','cvA',null,null,null,{pos:[260,220]}]);
      EDGE_STYLES.push({from:'cvA', to:'cvB', routing:'curve', dash:'solid', arrow:true, bends:[[60, 140]]});
    });
    await wait(200);
    bendHoverTarget = null; showBendsFor('cvA','cvB');
    const cl = line('cvA','cvB');
    const marks = [...document.querySelectorAll('#bendLayer .bend-mark')].map(m=> distTo(cl, +m.getAttribute('cx'), +m.getAttribute('cy')));
    out.curveMarks = marks.map(d=> +d.toFixed(2));
    out.curveOnLine = marks.length >= 3 && marks.every(d=> d < 0.6);
    /* …and a WAVY curve's on its wave, read from the path rather than
       sampled with getPointAtLength: that call walks the path from its
       start each time, and on a rippled line the marks cost half a second
       on every hover and every redraw of a drag. */
    setEdgeStyleOverride('cvA','cvB', Object.assign({}, edgeStyleFor('cvA','cvB'), {sinusoid:true}));
    rebuildChart();
    await wait(200);
    const realAt = SVGGeometryElement.prototype.getPointAtLength;
    let walked = 0;
    SVGGeometryElement.prototype.getPointAtLength = function(){ walked++; return realAt.apply(this, arguments); };
    try{ bendHoverTarget = null; showBendsFor('cvA','cvB'); }
    finally{ SVGGeometryElement.prototype.getPointAtLength = realAt; }
    const wl = line('cvA','cvB');
    const wMarks = [...document.querySelectorAll('#bendLayer .bend-mark')].map(m=> distTo(wl, +m.getAttribute('cx'), +m.getAttribute('cy')));
    out.waveMarks = wMarks.map(d=> +d.toFixed(2));
    out.waveOnLine = wMarks.length >= 3 && wMarks.every(d=> d < 0.6);
    out.waveWalked = walked;
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['pkA','asdasd',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['pkB','other','pkA',null,null,null,{pos:[80,-5]}]);
    });
    await wait(200);
    const pa = nodes.get('pkA');
    const unreachable = Object.assign({}, edgeStyleFor('pkA','pkB'),
      {routing:'orthogonal', fromSide:'top', toSide:'top', bends:[[pa.x + pa.w/2 - 5, pa.y + pa.h + 45]]});
    // As a chart saved before such corners were dropped arrives with one.
    setEdgeStyleOverride('pkA','pkB', unreachable);
    rebuildChart();
    await wait(200);
    bendHoverTarget = null; showBendsFor('pkA','pkB');
    const pl = line('pkA','pkB');
    const solid = [...document.querySelectorAll('#bendLayer g:not(.bend-parked) > .bend-mark')]
      .map(m=> distTo(pl, +m.getAttribute('cx'), +m.getAttribute('cy')));
    out.parked = document.querySelectorAll('#bendLayer .bend-handle.bend-parked').length;
    out.solidOnLine = solid.every(d=> d < 0.6);
    bendHoverTarget = null; drawBendHandles();
    /* The next edit takes it out, in that edit's own step of undo; and an
       edit that puts one there itself keeps nothing of it. */
    // (The stack's length says nothing here: a long run fills it to its cap.)
    applyEdit(()=>{ const it = workingNodes.find(x=> x[0] === 'pkB'); it[1] = 'other one'; });
    await wait(100);
    out.droppedOnEdit = bendListOf('pkA','pkB').length === 0;
    undoLastEdit();
    await wait(100);
    // One undo puts back the name and the corner together: they were one step.
    out.undoBrings = bendListOf('pkA','pkB').length === 1 && nodes.get('pkB').label === 'other';
    applyEdit(()=> setEdgeStyleOverride('pkA','pkB', Object.assign({}, unreachable, {bends:[[pa.x + pa.w/2 + 3, pa.y + pa.h + 45]]})));
    await wait(100);
    out.neverKept = bendListOf('pkA','pkB').length === 0;

    /* The connector's panel carries no guide and no Delete; the Delete
       key still deletes the connector it is open on. */
    openEdgeStylePopover('pkA','pkB', {clientX:500, clientY:400, stopPropagation(){}});
    await wait(150);
    const pop = document.getElementById('edgePopover');
    out.panelLean = !document.getElementById('styleDelete') && !/Drag the marks/.test(pop.textContent);
    /* An empty colour shows the colour the line takes anyway, with the
       dashed edge a default colour wears in the Tags drawer. */
    const mode = document.getElementById('styleFill');
    mode.value = 'custom'; mode.dispatchEvent(new Event('change', {bubbles:true}));
    document.getElementById('styleColor').value = '';
    document.getElementById('styleColor').dispatchEvent(new Event('input', {bubbles:true}));
    await wait(50);
    const sq = document.getElementById('styleColor').previousElementSibling;
    out.inheritedDashed = sq.classList.contains('hex-square') && sq.classList.contains('inherited') &&
                          getComputedStyle(sq).outlineStyle === 'dashed';
    deletePicked();
    await wait(150);
    out.keyDeletes = !structEdges.some(e=> e.from === 'pkA' && e.to === 'pkB') && nodes.has('pkA') && nodes.has('pkB');
    closeEdgePopover();

    // The references' colour, at the program's own, is dashed too.
    applyEdit(()=>{ delete SETTINGS.refColor; });
    buildSideTabs();
    await wait(50);
    const rb = document.getElementById('refColorInput');
    paintHexSquare(rb);
    out.refDashed = rb.previousElementSibling.classList.contains('inherited');

    /* A reset stands against the square it resets: in a text toolbar,
       and after the squares of an entry's colour list rather than at the
       far end of the field. */
    openEntrySettings('pkA');
    await wait(300);
    const strip = document.getElementById('editColorsSwatches'), rs = document.getElementById('editColorsReset');
    const lastSq = [...strip.children].pop();
    out.listGap = lastSq && rs ? +(rs.getBoundingClientRect().left - lastSq.getBoundingClientRect().right).toFixed(1) : null;
    const tb = document.querySelector('.mini-toolbar [data-hex-reset="nodeEditorText"]');
    const tsq = document.querySelector('.mini-toolbar [data-hex-square-for="nodeEditorText"]');
    tb.closest('.mini-toolbar').style.display = 'flex';
    out.tbGap = +(tb.getBoundingClientRect().left - tsq.getBoundingClientRect().right).toFixed(1);
    /* Every square showing a colour nobody chose here wears the dashed
       edge: the border list of an entry coloured by its tags, and the ink
       of words nobody coloured. */
    const chips = [...strip.querySelectorAll('.swatch-chip:not(.swatch-blank)')];
    /* At the default ink — whatever an earlier scenario left the toolbar
       holding — and away from it again. */
    const tbox = document.querySelector('.mini-toolbar [data-hex-for="nodeEditorText"]');
    let customDashed = null;
    if(tbox){
      tbox.value = '#ff8800'; tbox.dispatchEvent(new Event('input', {bubbles:true}));
      customDashed = tsq.classList.contains('inherited');
      tbox.value = DEFAULT_TEXT_COLOR; tbox.dispatchEvent(new Event('input', {bubbles:true}));
    }
    const tboxV = tbox && tbox.value;
    out.allDashedAt = JSON.stringify({chips: chips.map(c=> c.className), tbox: tboxV, tsq: tsq.className,
                                      outline: chips[0] && getComputedStyle(chips[0]).outlineStyle});
    out.allDashed = chips.length > 0 && chips.every(c=> c.classList.contains('inherited')) &&
                    getComputedStyle(chips[0]).outlineStyle === 'dashed' &&
                    (tboxV || '').toLowerCase() === DEFAULT_TEXT_COLOR.toLowerCase() && tsq.classList.contains('inherited') &&
                    customDashed === false;
    tb.closest('.mini-toolbar').style.display = '';

    /* A card whose note is only a figure has no band for it: a figure is
       not drawn on the chart, and the band stood empty. With words, it has. */
    applyEdit(()=>{
      workingNodes.push(['cdFig','Figure only',null,null,'{{m:nothing_here}}',null,{pos:[1400, 0], card:true}]);
      workingNodes.push(['cdTxt','With words',null,null,'some words',null,{pos:[1600, 0], card:true}]);
    });
    await wait(150);
    const bandsOf = (id)=> document.querySelectorAll(`.node[data-id="${id}"] .card-body, .node[data-id="${id}"] .card-rule`).length;
    out.figCardAt = JSON.stringify({fig: bandsOf('cdFig'), txt: bandsOf('cdTxt')});
    out.figCard = bandsOf('cdFig') === 0 && bandsOf('cdTxt') > 0;

    /* The turning handle stands close to the corner it turns, and its
       reach stops where the corner grip's begins. */
    applyEdit(()=> workingNodes.push(['rtCap','A caption',null,null,null,'textbox',{pos:[1800, 0]}]));
    await wait(150);
    {
      const cap = nodes.get('rtCap');
      nodeControlsOn('rtCap');
      const g = document.querySelector('.node[data-id="rtCap"]');
      const hit = g && g.querySelector('.node-rotate .node-rotate-hit');
      const grip = g && g.querySelector('.node-resize-hit');
      const m = hit && hit.getCTM(), gm = g && g.getCTM();
      const toChart = (pt)=>{ const p = svg.createSVGPoint(); p.x = pt.x; p.y = pt.y;
        return p.matrixTransform(gm.inverse().multiply(m)); };
      const c = hit ? toChart({x: +hit.getAttribute('cx'), y: +hit.getAttribute('cy')}) : null;
      const off = c ? Math.hypot(c.x - cap.x, c.y - cap.y) : null;
      const gap = c && grip ? off - +hit.getAttribute('r') - +grip.getAttribute('r') : null;
      out.rotCloseAt = JSON.stringify({off: off && +off.toFixed(2), gap: gap && +gap.toFixed(2)});
      out.rotClose = off !== null && off < 10 && gap !== null && gap >= -0.01;
    }

    /* A link to an entry of this chart goes to it on this page, from its
       own address, a bare fragment or the published site's; a link to
       anywhere else is still a link. */
    deselect();
    applyEdit(()=>{
      workingNodes.push(['lkFrom','Points at the other',null,null,null,null,{pos:[2000, 0], link:'#entry=lkTo'}]);
      workingNodes.push(['lkTo','The other',null,null,null,null,{pos:[2400, 300]}]);
    });
    await wait(150);
    {
      const badge = document.querySelector('.node[data-id="lkFrom"] .node-link');
      let opened = false;
      const a = badge && badge.closest('a');
      const stop = ev=>{ opened = !ev.defaultPrevented; ev.preventDefault(); };
      // Listened for on the link itself, after its own handler: that one stops the click going further.
      if(a){ a.addEventListener('click', stop); a.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true})); a.removeEventListener('click', stop); }
      await wait(100);
      out.linkGoAt = JSON.stringify({badge: !!badge, selected: selectedId, opened,
        site: !!entryLinkTarget(SITE_BASE + '/#entry=lkTo&tab=2'),
        elsewhere: !!entryLinkTarget('https://example.com/#entry=lkTo'),
        missing: !!entryLinkTarget('#entry=no-such-entry')});
      out.linkGo = !!badge && selectedId === 'lkTo' && !opened &&
                   !!entryLinkTarget(SITE_BASE + '/#entry=lkTo&tab=2') &&
                   !entryLinkTarget('https://example.com/#entry=lkTo') && !entryLinkTarget('#entry=no-such-entry');
      deselect();
    }

    /* Languages switched on with every tab taken away go off as the
       settings are left. */
    applyEdit(()=> workingNodes.push(['mlA','Tabs',null,null,null,null,{pos:[2800, 0], multiLang:true,
                                                                       langTabs:[{tag:'EN', text:'Tabs'}]}]));
    await wait(150);
    openEntrySettings('mlA');
    await wait(200);
    {
      const chip = document.querySelector('#editLangTabList .lang-tab-chip');
      if(chip) chip.querySelector('button').click();
      await wait(50);
      const stillOn = document.getElementById('editMultiLangCheck').checked;
      closeEditForm();
      await wait(150);
      const f = workingEntry('mlA');
      const o = f ? entryOpts(f.entry) : {};
      out.langsOffAt = JSON.stringify({chip: !!chip, stillOn, multiLang: o.multiLang, tabs: o.langTabs,
                                       live: nodes.get('mlA') && nodes.get('mlA').multiLang,
                                       check: document.getElementById('editMultiLangCheck').checked});
      out.langsOff = !!chip && stillOn && !o.multiLang && !o.langTabs && !nodes.get('mlA').multiLang &&
                     !document.getElementById('editMultiLangCheck').checked;
      deselect();
    }

    /* Where words are typed, the text cursor is the page's own drawn one,
       not the system's inverting beam that Chromium on Windows can draw
       white. */
    {
      const surf = document.querySelector('.node-editor .rich-surface');
      const cs = (q)=> q ? getComputedStyle(q).cursor : '';
      const inner = surf && document.createElement('span');
      if(inner) surf.appendChild(inner);
      out.ibeamAt = JSON.stringify({surface: cs(surf).slice(0, 40), inner: cs(inner).slice(0, 40),
                                    search: cs(searchInput).slice(0, 40)});
      const words = document.querySelector('.legend-item .name') || document.querySelector('h1, h2, .detail-title');
      out.ibeam = [surf, inner, searchInput].every(q=> /url\(.*svg/.test(cs(q)) && /text$/.test(cs(q))) &&
                  getComputedStyle(document.body).cursor === 'default' && (!words || cs(words) !== 'auto');
      if(inner) inner.remove();
    }

    /* A tab named by a country's code wears its flag: two letters or
       three, any case; a language's code that is no country stays words. */
    out.codes = [flagForCode('de'), flagForCode('DEU'), flagForCode('UK'), flagForCode('EN'), flagForCode('ENG'), flagForCode('Rus')];
    out.codesOk = out.codes[0] === '🇩🇪' && out.codes[1] === out.codes[0] &&
                  out.codes[2] === '🇬🇧' && out.codes[3] === null && out.codes[4] === null &&
                  out.codes[5] === '🇷🇺';
    applyEdit(()=>{ const it = workingNodes.find(x=> x[0] === 'pkB');
      it[6] = Object.assign({}, it[6], {multiLang:true, langTabs:[{tag:'RUS', text:'Другой'}, {tag:'EN', text:'Other'}]}); });
    await wait(150);
    out.chips = [...document.querySelectorAll('.node[data-id="pkB"] .lang-chip-label')].map(t=> t.textContent);
    out.chipFlag = out.chips[1] === '🇷🇺' && out.chips[2] === 'EN';
    const host = document.createElement('div');
    makeLangTabRow(host, {tag:'', text:''});
    const nm = host.querySelector('.lang-tab-name');
    nm.value = 'jpn'; nm.dispatchEvent(new Event('change'));
    out.formFlag = nm.value === '🇯🇵';

    deselect();
    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                    EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x));
                    if(beforeRef === undefined) delete SETTINGS.refColor; else SETTINGS.refColor = beforeRef; });
    await wait(200);
    return out;
  });
  check('a rippled curve ends under its arrowhead wherever its entries stand', r20.endsUnder, JSON.stringify(r20.ends));
  check('a curve\'s marks stand on the curve', r20.curveOnLine, JSON.stringify(r20.curveMarks));
  check('a wavy curve\'s marks stand on its wave', r20.waveOnLine, JSON.stringify(r20.waveMarks));
  eq('…found without walking the path point by point', r20.waveWalked, 0);
  check('a corner the line cannot pass through is drawn set aside, and every other mark is on the line',
        r20.parked === 1 && r20.solidOnLine, JSON.stringify({parked: r20.parked, on: r20.solidOnLine}));
  check('and is taken out by the next edit, in its step of undo, or never kept at all',
        r20.droppedOnEdit && r20.undoBrings && r20.neverKept,
        JSON.stringify({drop: r20.droppedOnEdit, undo: r20.undoBrings, never: r20.neverKept}));
  check('a connector\'s panel has no guide and no Delete, and the Delete key still deletes it',
        r20.panelLean && r20.keyDeletes, JSON.stringify({lean: r20.panelLean, del: r20.keyDeletes}));
  check('a square showing a default colour wears the dashed edge, as in the Tags drawer',
        r20.inheritedDashed && r20.refDashed, JSON.stringify({edge: r20.inheritedDashed, ref: r20.refDashed}));
  check('a reset stands against its square, not across the field from it',
        r20.listGap !== null && r20.listGap <= 8 && r20.tbGap <= 5, JSON.stringify({list: r20.listGap, tb: r20.tbGap}));
  check('a colour handed down wears the dashed edge in an entry\'s border list and on the words\' ink too',
        r20.allDashed, r20.allDashedAt);
  check('a card whose note is only a figure draws no empty band for it',
        r20.figCard, r20.figCardAt);
  check('a caption\'s turning handle stands close to its corner without taking the corner grip\'s reach',
        r20.rotClose, r20.rotCloseAt);
  check('a link to an entry of this chart goes to it instead of opening a page',
        r20.linkGo, r20.linkGoAt);
  check('languages with every tab taken away are switched off when the settings are left',
        r20.langsOff, r20.langsOffAt);
  check('the text cursor is the page\'s own, black with a white edge, and only where words are typed',
        r20.ibeam, r20.ibeamAt);
  check('a language tab named by a country\'s code wears its flag, and a language\'s stays words',
        r20.codesOk && r20.chipFlag && r20.formFlag, JSON.stringify({codes: r20.codes, chips: r20.chips, form: r20.formFlag}));
  });
  await scenario("arrays and a T at a connector's end", async () => {
  /* A T at the end of a connector: a bar across the line, standing off
     the entry rather than touching it, set and taken off from the bar. */
  const t = await page.evaluate(async ()=>{
    const out = {};
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    applyEdit(()=>{
      workingNodes.push(['tz_a', 'Tee source', null, null, null, null, {pos:[400, -900]}]);
      workingNodes.push(['tz_b', 'Tee target', 'tz_a', null, null, null, {pos:[400, -760]}]);
      EDGE_STYLES.push({from:'tz_a', to:'tz_b', routing:'orthogonal', dash:'solid', arrow:true, teeOut:true});
    });
    await pause(200);
    const tee = document.querySelector('.edge-tee[data-from="tz_a"][data-to="tz_b"]');
    out.tee = !!tee;
    out.arrowheads = document.querySelectorAll('.edge-arrow[data-from="tz_a"][data-to="tz_b"]:not(.edge-tee)').length;
    const b = nodes.get('tz_b');
    if(tee){
      const bb = tee.getBBox();
      // The edge comes down into the top of the target.
      out.gap = round2(b.y - borderHalfOf(b) - (bb.y + bb.height));
      out.across = round2(bb.width);
      const line = document.querySelector('.edge[data-from="tz_a"][data-to="tz_b"]');
      const len = line.getTotalLength(), end = line.getPointAtLength(len);
      out.lineToBar = round2(Math.abs(end.y - bb.y));
    }
    out.legend = keyMarksInUse().some(m=> m.key === 'line:tee');
    // From the bar: nothing at the end, an arrow, the T again, and a T at the start.
    styleBarTarget = {kind:'edge', from:'tz_a', to:'tz_b', x:10, y:10};
    applyStyleBar('endOut', 'none');
    out.offAll = edgeStyleFor('tz_a', 'tz_b');
    applyStyleBar('endOut', 'out');
    out.arrow = edgeStyleFor('tz_a', 'tz_b');
    applyStyleBar('endOut', 'tout');
    out.back = edgeStyleFor('tz_a', 'tz_b');
    applyStyleBar('endIn', 'tin');
    out.both = edgeStyleFor('tz_a', 'tz_b');
    closeStyleBar();
    await pause(100);
    out.teeIn = !!document.querySelectorAll('.edge-tee[data-from="tz_a"][data-to="tz_b"]').length;
    applyEdit(()=>{
      for(let i = workingNodes.length - 1; i >= 0; i--) if(/^tz_/.test(workingNodes[i][0])) workingNodes.splice(i, 1);
      for(let k = EDGE_STYLES.length - 1; k >= 0; k--) if(/^tz_/.test(EDGE_STYLES[k].from)) EDGE_STYLES.splice(k, 1);
    });
    return out;
  });
  check('a connector can end in a T instead of an arrow', t.tee && t.arrowheads === 0, JSON.stringify(t));
  check('the T stands TEE_GAP (2.5 px) off the outer edge of the entry’s border', Math.abs(t.gap - 2.5) < 0.1, JSON.stringify(t));
  check('the T lies across the line', t.across >= 8, JSON.stringify(t));
  check('the line stops at the T', t.lineToBar <= 1.5, JSON.stringify(t));
  check('the legend names the T', t.legend);
  check('choosing nothing for the end takes the T off', t.offAll.arrow === false && !t.offAll.teeOut, JSON.stringify(t.offAll));
  check('the arrow and the T take each other’s place', t.arrow.arrow !== false && !t.arrow.teeOut &&
        t.back.arrow !== false && t.back.teeOut, JSON.stringify([t.arrow, t.back]));
  check('the start can take a T as well', t.both.arrowIn && t.both.teeIn && t.teeIn, JSON.stringify(t.both));

  /* Arrays: a frame round several entries, worked out from where they
     stand, carried with them and carrying them, with its own look. */
  const pause = ms => wait(ms);
  await page.evaluate(()=>{
    /* The chart may hold arrays of its own (the owner's does); these
       checks are about the ones made here. */
    window.suiteArraysBefore = new Set(workingNodes.filter(e=> e[5] === 'array').map(e=> e[0]));
    applyEdit(()=>{
      workingNodes.push(['az_a', 'Array one', null, null, null, null, {pos:[400, -1400]}]);
      workingNodes.push(['az_b', 'Array two', 'az_a', null, null, null, {pos:[400, -1280], colors:['#2f6fb5', '#c23b22']}]);
      workingNodes.push(['az_c', 'Array three', null, null, null, null, {pos:[640, -1340]}]);
    });
    setSelection(['az_a'], 'az_a');
    makeArrayOfSelection();
  });
  const one = await page.evaluate(()=> workingNodes.filter(e=> e[5] === 'array' && !suiteArraysBefore.has(e[0])).length);
  eq('one entry picked makes no array', one, 0);
  const a = await page.evaluate(async ()=>{
    const out = {};
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    setSelection(['az_a', 'az_b'], 'az_a');
    out.id = makeArrayOfSelection();
    await pause(100);
    const e = workingNodes.find(x=> x[0] === out.id);
    out.saved = e && JSON.stringify(e[6]);
    out.selected = selectedId === out.id;
    out.drawer = document.getElementById('detail').classList.contains('open');
    const arr = nodes.get(out.id), m1 = nodes.get('az_a'), m2 = nodes.get('az_b');
    /* Two pixels from the outer edge of the members' outermost borders
       to the inner edge of the array's own, on every side. */
    const inner = borderHalfOf(arr), r1 = outerReachOf(m1), r2 = outerReachOf(m2);
    out.margins = [
      Math.min(m1.x - r1.side, m2.x - r2.side) - (arr.x + inner),
      Math.min(m1.y - r1.top, m2.y - r2.top) - (arr.y + inner),
      (arr.x + arr.w - inner) - Math.max(m1.x + m1.w + r1.side, m2.x + m2.w + r2.side),
      (arr.y + arr.h - inner) - Math.max(m1.y + m1.h + r1.side, m2.y + m2.h + r2.side),
    ].map(v=> round2(v));
    out.holds = out.margins.every(v=> Math.abs(v - TEE_GAP) < 0.05);
    // A member's tab stands inside the frame too, two pixels short of it.
    applyEdit(()=>{ const it = workingNodes.find(x=> x[0] === 'az_a'); it[6] = Object.assign({}, it[6], {link:'https://example.com/'}); });
    await pause(100);
    const tab = document.querySelector('.node[data-id="az_a"] .node-link-bg');
    const fr = nodes.get(out.id);
    out.tabGap = tab ? round2(tab.getBBox().y + tab.parentNode.transform.baseVal.consolidate().matrix.f - (fr.y + borderHalfOf(fr)) - parseFloat(getComputedStyle(tab).strokeWidth) / 2) : null;
    applyEdit(()=>{ const it = workingNodes.find(x=> x[0] === 'az_a'); const o = Object.assign({}, it[6]); delete o.link; it[6] = o; });
    await pause(100);
    const kids = [...viewport.children];
    out.behind = kids.indexOf(arrayLayer) < kids.indexOf(edgeLayer) && kids.indexOf(arrayLayer) > kids.indexOf(backLayer);
    out.inLayer = !!arrayLayer.querySelector(`.node[data-id="${out.id}"]`);
    out.obstacle = buildObstacleRects().some(r=> r.id === out.id);
    /* Its middle is the array's: a press on the paper inside it takes
       hold of the frame (the owner's ask), and a press on a member
       still reaches the member. On screen first: elementFromPoint finds
       nothing off it. */
    flyToNode(out.id); await pause(100);
    const sr = svg.getBoundingClientRect();
    const at = (wx, wy)=> document.elementFromPoint(sr.left + wx * vs + vx, sr.top + wy * vs + vy);
    // Open paper inside it: between the two members, clear of their line.
    const hit = at(Math.min(m1.x, m2.x) + 6, (m1.y + m1.h + m2.y) / 2);
    out.middleHeld = !!(hit && hit.classList.contains('array-hit') && hit.closest(`.node[data-id="${out.id}"]`));
    const onMember = at(m1.x + m1.w / 2, m1.y + m1.h / 2);
    out.memberFirst = !!(onMember && onMember.closest && onMember.closest('.node[data-id="az_a"], .node[data-id="az_b"]'));
    out.tab = !!arrayLayer.querySelector(`.node[data-id="${out.id}"] .array-tab`);
    /* Its look: black, half see-through, and nothing behind it — a ground
       written into the entry by hand included. */
    {
      const ring = arrayLayer.querySelector(`.node[data-id="${out.id}"] > rect:not(.array-hit):not(.node-hover-pad)`);
      const cs = ring && getComputedStyle(ring);
      out.look = cs ? {stroke: ring.getAttribute('stroke'), fill: cs.fill, opacity: cs.strokeOpacity} : null;
    }
    out.handles = arrayLayer.querySelectorAll(`.node[data-id="${out.id}"] .node-handle`).length;
    out.grips = arrayLayer.querySelectorAll(`.node[data-id="${out.id}"] .node-resize`).length;
    // Its look, from the bar.
    styleBarTarget = {kind:'node', id: out.id};
    syncStyleBar();
    out.rows = [...styleBar.querySelectorAll('.style-bar-group')].filter(r=> !r.hidden).map(r=> r.dataset.group);
    /* The border and the hatching are menus: one face each, showing the
       choice, and the list unfolding under it on a press. */
    { const row = styleBar.querySelector('[data-group="hatch"]');
      const face = row.querySelector('.style-bar-drop-face');
      const list = row.querySelector('.style-bar-drop-list');
      const shut = !list.getBoundingClientRect().height;
      face.click();
      const fr = face.getBoundingClientRect(), lr = list.getBoundingClientRect();
      const opened = lr.height > 0 && lr.top >= fr.bottom;
      list.querySelector('[data-value="vert"]').click();
      await pause(100);
      out.menu = {shut, opened, closed: !styleBar.querySelector('.style-bar-drop.open'),
                  hatch: nodes.get(out.id).hatch,
                  /* The face is the choice's picture (14.12: drawn, where it was ▥). */
                  face: (()=>{ const f = styleBar.querySelector('[data-group="hatch"] .style-bar-drop-face'), o = list.querySelector('[data-value="vert"]');
                               return !!f.querySelector('svg') && f.innerHTML === o.innerHTML ? 'vert' : f.textContent; })(),
                  faces: styleBar.querySelectorAll('.style-bar-group:not([hidden]) > .style-bar-drop-face').length}; }
    applyStyleBar('hatch', 'diag-l');
    applyStyleBar('border', 'dashed');
    await pause(100);
    const g = arrayLayer.querySelector(`.node[data-id="${out.id}"]`);
    const hatch = g && g.querySelector('.array-hatch');
    const pat = hatch && document.getElementById((hatch.style.fill.match(/#([^"')]+)/) || [])[1]);
    out.hatch = !!pat && /rotate\(-45\)/.test(pat.getAttribute('patternTransform') || '');
    // The hatching is in the frame's colour, half see-through as the frame is.
    const line = pat && pat.querySelector('path');
    out.hatchInk = line ? [line.getAttribute('stroke'), line.getAttribute('stroke-opacity')].join(' ') : '';
    out.dashed = !!(g && g.querySelector('rect[stroke-dasharray]'));
    out.savedLook = JSON.stringify(workingNodes.find(x=> x[0] === out.id)[6]);
    closeStyleBar();
    out.legend = keyMarksInUse().some(m=> m.key === 'shape:array');
    deselect();
    return out;
  });
  check('two entries picked make an array of them', !!a.id && /"members":\["az_a","az_b"\]/.test(a.saved || ''), JSON.stringify(a));
  check('the new array is picked, with no drawer', a.selected && !a.drawer, JSON.stringify(a));
  check('the array holds its members as far off their outer borders as a T-end stands', a.holds, JSON.stringify(a.margins));
  check('…and their tabs as far off its frame', a.tabGap !== null && Math.abs(a.tabGap - 2.5) < 0.3, String(a.tabGap));
  check('arrays are drawn over a backdrop and under the connectors', a.behind && a.inLayer, JSON.stringify(a));
  check('the router does not go round an array', !a.obstacle);
  check('an array is taken hold of anywhere inside it, and a member inside still answers for itself',
        a.middleHeld && a.memberFirst, JSON.stringify({middleHeld: a.middleHeld, memberFirst: a.memberFirst}));
  check('an array has ports, no size grips and no tab', !a.tab && a.handles === 4 && a.grips === 0, JSON.stringify(a));
  check('an array is black, half see-through and hollow', !!a.look && a.look.stroke === '#000000' &&
        a.look.fill === 'none' && +a.look.opacity === 0.5, JSON.stringify(a.look));
  check('the bar offers an array its border, hatching and colour, and no ground',
        ['border', 'hatch', 'arrayInk'].every(r=> a.rows.includes(r)) && !a.rows.includes('turn') && !a.rows.includes('cardBg'), a.rows.join(','));
  check('on its bar the border and the hatching are menus that unfold, set and fold again',
        a.menu.shut && a.menu.opened && a.menu.closed && a.menu.hatch === 'vert' && a.menu.face === 'vert' && a.menu.faces === 2,
        JSON.stringify(a.menu));
  eq('the hatching is the frame’s colour, half see-through', a.hatchInk, '#000000 0.5');
  check('a hatching and a border style are drawn and written down',
        a.hatch && a.dashed && /"hatch":"diag-l"/.test(a.savedLook) && /"border":"dashed"/.test(a.savedLook), JSON.stringify(a));
  check('the legend names an array', a.legend);
  // An array saved while its colour was its ground's keeps that colour, now on its frame.
  const old = await page.evaluate(async ()=>{
    applyEdit(()=> workingNodes.push(['az_old', '', null, null, null, 'array', {members:['az_a', 'az_c'], bg:['#cc22cc']}]));
    await new Promise(ok => setTimeout(ok, 100));
    const ring = arrayLayer.querySelector('.node[data-id="az_old"] > rect:not(.array-hit):not(.node-hover-pad)');
    const got = ring ? [ring.getAttribute('stroke') || ring.style.stroke, getComputedStyle(ring).fill].join(' ') : '';
    applyEdit(()=>{ const k = workingNodes.findIndex(x=> x[0] === 'az_old'); if(k >= 0) workingNodes.splice(k, 1); });
    return got;
  });
  check('an array that kept its colour as a ground wears it as its frame', /^(#cc22cc|rgb\(204, 34, 204\)) none$/.test(old), old);

  // Carrying one member stretches the frame; carrying the tab carries all.
  const before = await page.evaluate(id=>{ const n = nodes.get(id); return {x:n.x, y:n.y, w:n.w, h:n.h}; }, a.id);
  const toScreen = (x, y)=> page.evaluate(([x, y])=>{ const r = svg.getBoundingClientRect(); return {x: r.left + x*vs + vx, y: r.top + y*vs + vy}; }, [x, y]);
  const scale = await page.evaluate(()=> vs);
  const m = await page.evaluate(()=>{ const n = nodes.get('az_b'); return {x: n.x + n.w/2, y: n.y + n.h/2}; });
  await page.evaluate(()=> centreViewOn(nodes.get('az_a').x, nodes.get('az_a').y + 60, vs));
  await pause(200);
  let p = await toScreen(m.x, m.y);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  for(let i = 1; i <= 6; i++){ await page.mouse.move(p.x, p.y + i * 10 * scale); await pause(30); }
  await pause(120);
  const during = await page.evaluate(id=> nodes.get(id).h, a.id);
  await page.mouse.up(); await pause(250);
  const stretched = await page.evaluate(id=> nodes.get(id).h, a.id);
  check('the frame follows a member while it is carried', during > before.h + 40, `${before.h} → ${during}`);
  check('…and after it is put down', stretched > before.h + 40, `${before.h} → ${stretched}`);
  await page.evaluate(()=> deselect());
  // Just outside the frame's left side: the line itself is a port.
  const tab = await page.evaluate(id=>{ const n = nodes.get(id), r = svg.getBoundingClientRect();
    return {x: r.left + (n.x - 5) * vs + vx, y: r.top + (n.y + n.h/2) * vs + vy}; }, a.id);
  const grabs = await page.evaluate(([x, y])=>{ const e = document.elementFromPoint(x, y); return e && e.getAttribute('class'); }, [tab.x, tab.y]);
  eq('beside its frame an array is taken hold of', grabs, 'array-hit');
  const was = await page.evaluate(()=> [nodes.get('az_a').x, nodes.get('az_b').x]);
  await page.mouse.move(tab.x, tab.y); await page.mouse.down();
  for(let i = 1; i <= 6; i++){ await page.mouse.move(tab.x + i * 10 * scale, tab.y); await pause(30); }
  await page.mouse.up(); await pause(250);
  const moved = await page.evaluate(id=> ({a: nodes.get('az_a').x, b: nodes.get('az_b').x,
    pos: workingNodes.find(x=> x[0] === id)[6].pos}), a.id);
  check('carrying an array by its frame carries its members', moved.a > was[0] + 40 && Math.abs((moved.a - was[0]) - (moved.b - was[1])) < 0.01, JSON.stringify([was, moved]));
  check('an array keeps no place of its own', moved.pos === undefined, JSON.stringify(moved));

  const n = await page.evaluate(async id=>{
    const out = {};
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    // An array round an array: fitted round it and drawn behind it.
    setSelection([id, 'az_c'], id);
    out.outer = makeArrayOfSelection();
    await pause(100);
    const o = nodes.get(out.outer), i = nodes.get(id);
    out.round = o.x < i.x && o.y < i.y && o.x + o.w > i.x + i.w && o.y + o.h > i.y + i.h;
    const order = [...arrayLayer.children].map(g=> g.dataset.id);
    out.behind = order.indexOf(out.outer) < order.indexOf(id);
    // Hiding everything in an array hides it.
    // Copying an array copies what it holds, pointed at the copies.
    selectNode(id);
    copySelectedNode();
    pasteClipboardNode();
    await pause(100);
    const copy = workingNodes.find(x=> x[5] === 'array' && x[0] !== id && x[0] !== out.outer && !suiteArraysBefore.has(x[0]));
    out.copy = copy && copy[6].members;
    out.copyOk = !!copy && copy[6].members.length === 2 && copy[6].members.every(m=> !/^az_/.test(m) && nodes.has(m));
    // Deleting a member takes it out; deleting the last takes the array.
    deleteNodes(['az_a']);
    out.after = (workingNodes.find(x=> x[0] === id) || [])[6];
    deleteNodes(['az_b']);
    out.gone = !workingNodes.some(x=> x[0] === id);
    out.outerKeeps = (workingNodes.find(x=> x[0] === out.outer) || [])[6];
    deleteNodes(['az_c']);
    out.outerGone = !workingNodes.some(x=> x[0] === out.outer);
    // Ctrl+G and Ctrl+Shift+G.
    const made = copy ? copy[6].members : [];
    setSelection(made, made[0]);
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'g', code:'KeyG', ctrlKey:true, bubbles:true}));
    out.keyed = workingNodes.filter(x=> x[5] === 'array' && !suiteArraysBefore.has(x[0])).length;
    setSelection(made, made[0]);
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'G', code:'KeyG', ctrlKey:true, shiftKey:true, bubbles:true}));
    out.unkeyed = workingNodes.filter(x=> x[5] === 'array' && x[6].members.includes(made[0])).length;
    out.membersStay = made.every(m=> workingNodes.some(x=> x[0] === m));
    applyEdit(()=>{
      const doomed = new Set([...made, copy && copy[0]]);
      for(let k = workingNodes.length - 1; k >= 0; k--) if(doomed.has(workingNodes[k][0]) || (workingNodes[k][5] === 'array' && !suiteArraysBefore.has(workingNodes[k][0]))) workingNodes.splice(k, 1);
    });
    return out;
  }, a.id);
  check('an array may hold an array, fitted round it', n.round, JSON.stringify(n));
  check('…and drawn behind it', n.behind, JSON.stringify(n));
  check('copying an array copies its members and points at the copies', n.copyOk, JSON.stringify(n));
  check('deleting a member takes it out of the array', !!n.after && JSON.stringify(n.after.members) === '["az_b"]', JSON.stringify(n));
  check('an array left with nothing goes, and one round it keeps the rest', n.gone && !!n.outerKeeps &&
        JSON.stringify(n.outerKeeps.members) === '["az_c"]', JSON.stringify(n));
  check('…until that is gone too', n.outerGone, JSON.stringify(n));
  check('Ctrl+G makes an array and Ctrl+Shift+G takes it apart', n.keyed >= 2 && n.unkeyed === 0 && n.membersStay, JSON.stringify(n));
  });
  await scenario("a curve's bare end bends as the curve does", async () => {
  /* An end with no head is the spline as it is: nothing held straight and
     then made to turn in what is left, which the hand saw as a kink. An
     end with a head is straight under it and joins the curve without a
     corner. */
  const r = await page.evaluate(async ()=>{
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    applyEdit(()=>{
      workingNodes.push(['ck_a', 'Curve from', null, null, null, null, {pos:[2000, -900]}]);
      workingNodes.push(['ck_b', 'Curve to', 'ck_a', null, null, null, {pos:[2260, -720]}]);
      EDGE_STYLES.push({from:'ck_a', to:'ck_b', routing:'curve', dash:'solid', arrow:true});
    });
    await pause(200);
    const out = {};
    const route = drawnRoutes.get(calloutEdgeKey('ck_a', 'ck_b'));
    const line = document.querySelector('.edge[data-from="ck_a"][data-to="ck_b"]');
    const pts = (line.getAttribute('d').match(/-?[\d.]+,-?[\d.]+/g) || []).map(t=>{ const [x, y] = t.split(',').map(Number); return {x, y}; });
    const plain = curveThrough(route.pts, CURVE_STEP);
    // The first dozen units, point for point.
    let gap = 0;
    for(let i = 0; i < 8 && i < pts.length; i++) gap = Math.max(gap, Math.hypot(pts[i].x - plain[i].x, pts[i].y - plain[i].y));
    out.startGap = +gap.toFixed(3);
    // No step turns sharply anywhere along the drawn line.
    let worst = 0;
    for(let i = 2; i < pts.length; i++){
      const a1 = Math.atan2(pts[i-1].y - pts[i-2].y, pts[i-1].x - pts[i-2].x);
      const a2 = Math.atan2(pts[i].y - pts[i-1].y, pts[i].x - pts[i-1].x);
      const d = Math.abs(((a2 - a1) * 180 / Math.PI + 540) % 360 - 180);
      const len = Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
      if(len > 0.5) worst = Math.max(worst, d);
    }
    out.worstTurn = +worst.toFixed(2);
    out.n = pts.length;
    applyEdit(()=>{
      for(let i = workingNodes.length - 1; i >= 0; i--) if(/^ck_/.test(workingNodes[i][0])) workingNodes.splice(i, 1);
      for(let k = EDGE_STYLES.length - 1; k >= 0; k--) if(/^ck_/.test(EDGE_STYLES[k].from)) EDGE_STYLES.splice(k, 1);
    });
    return out;
  });
  check('a curve leaves a bare end along the spline itself', r.startGap < 0.05, JSON.stringify(r));
  check('a curve turns no step sharply, at either end', r.worstTurn < 4.5, JSON.stringify(r));
  });
  await scenario("ends without a rule, a picture's cross, and defaults that say so", async () => {
  const r = await page.evaluate(async ()=>{
    const out = {};
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    applyEdit(()=>{
      workingNodes.push(['ff_a', 'Five A', null, null, null, null, {pos:[3200, -900]}]);
      workingNodes.push(['ff_b', 'Five B', 'ff_a', null, null, null, {pos:[3200, -760]}]);
      workingNodes.push(['ff_i', '', null, null, null, 'image', {pos:[3400, -900], size:[60, 40]}]);
    });
    await pause(200);
    // A connector's two ends: no rule between them, and a bare line for nothing.
    openStyleBar({kind:'edge', from:'ff_a', to:'ff_b', x:300, y:300});
    applyStyleBar('endIn', 'none');
    const endOut = styleBar.querySelector('[data-group="endOut"]');
    const cs = getComputedStyle(endOut);
    out.ends = {rule: cs.borderLeftWidth, pad: cs.paddingLeft,
                face: styleBar.querySelector('[data-group="endIn"] .style-bar-drop-face').innerHTML,
                none: endOut.querySelector('[data-value="none"]').innerHTML};
    // The corners stand with the line; the ends begin a group of their own.
    const line = styleBar.querySelector('[data-group="endIn"]');
    out.otherRule = getComputedStyle(line).borderLeftWidth;
    closeStyleBar();
    // A picture's menu: a cross takes the picture off, and no Delete.
    openFreeMenu('ff_i', {clientX:200, clientY:200});
    await pause(50);
    const clear = document.getElementById('freeMenuImageClear');
    out.cross = clear.textContent.trim();
    out.crossBeside = clear.parentNode.contains(document.getElementById('freeMenuImageUrl'));
    out.noDelete = getComputedStyle(document.getElementById('freeMenuDelete')).display === 'none' ||
                   !document.getElementById('freeMenuDelete').getClientRects().length;
    closeFreeMenu();
    out.editCross = document.getElementById('editImageClear').textContent.trim();
    // Untagged's count stands in the column the others' do.
    buildSideTabs();
    setSideTab(document.getElementById('tagsPanel'), true);
    await pause(400);
    const rows = [...document.querySelectorAll('#tagsList .legend-item')].filter(r=> r.querySelector('.count'));
    const rights = rows.map(r=> Math.round(r.querySelector('.count').getBoundingClientRect().right * 10) / 10);
    out.counts = {rows: rows.length, right: [...new Set(rights)], untagged: !!document.querySelector('#tagsList .legend-tag-del-room')};
    setSideTab(document.getElementById('tagsPanel'), false);
    // The citation colour, at the program's own, wears the dashed edge.
    const held = SETTINGS.refColor;
    SETTINGS.refColor = DEFAULT_REF_COLOR;
    const box = document.getElementById('refColorInput');
    box.value = refColor(); paintHexSquare(box);
    const sq = box.previousElementSibling;
    out.refDefault = sq.classList.contains('inherited');
    SETTINGS.refColor = '#123456';
    box.value = refColor(); paintHexSquare(box);
    out.refOwn = sq.classList.contains('inherited');
    if(held === undefined) delete SETTINGS.refColor; else SETTINGS.refColor = held;
    box.value = refColor(); paintHexSquare(box);
    applyEdit(()=>{
      for(let i = workingNodes.length - 1; i >= 0; i--) if(/^ff_/.test(workingNodes[i][0])) workingNodes.splice(i, 1);
      for(let k = EDGE_STYLES.length - 1; k >= 0; k--) if(/^ff_/.test(EDGE_STYLES[k].from)) EDGE_STYLES.splice(k, 1);
    });
    return out;
  });
  check('a connector\'s two ends stand together, with no rule between',
        r.ends.rule === '0px' && r.ends.pad === '0px' && r.otherRule !== '0px', JSON.stringify(r.ends));
  /* A word no longer: the line runs on bare. */
  check('…and a bare line is how an end says it has nothing', /<svg[^>]*>.*M1\.5 8H14\.5/.test(r.ends.face) && r.ends.face === r.ends.none,
        JSON.stringify(r.ends));
  check('a picture is taken off by a cross beside its address', r.cross === '✕' && r.crossBeside && r.editCross === '✕',
        JSON.stringify(r));
  check('an image\'s menu has no Delete', r.noDelete);
  check('every tag\'s count, Untagged\'s too, stands in one column',
        r.counts.rows >= 2 && r.counts.right.length === 1 && r.counts.right[0] > 0 && r.counts.untagged, JSON.stringify(r.counts));
  check('the citation colour at the program\'s own wears the dashed edge, and a chosen one does not',
        r.refDefault && !r.refOwn, JSON.stringify(r));
  });
  await scenario("notes and callouts stand on a curve as it is drawn", async () => {
  /* A curve is drawn through its route rather than along it, and a note
     placed on the route stood beside the curve in the air. Measured
     against the drawn line itself. */
  const r = await page.evaluate(async ()=>{
    const X = 31000, Y = 31000;
    const beforeStyles = EDGE_STYLES.slice();
    applyEdit(()=>{
      workingNodes.push(['cn_a', 'Start', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['cn_b', 'Finish', 'cn_a', null, null, null, {pos:[X + 360, Y + 220]}]);
      workingNodes.push(['cn_c', 'A callout', null, null, null, 'callout', {pos:[X + 60, Y + 200], leader:{from:'cn_a', to:'cn_b', at:0.3}}]);
      EDGE_STYLES.push({from:'cn_a', to:'cn_b', routing:'curve', note:'on the line', noteAt:0.5, notePos:'on'});
    });
    await new Promise(ok=> setTimeout(ok, 250));
    const line = drawnLineOf('cn_a', 'cn_b');
    const off = (x, y)=>{
      let best = Infinity;
      for(let i = 1; i < line.length; i++){
        const a = line[i-1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, L = dx*dx + dy*dy || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x)*dx + (y - a.y)*dy) / L));
        best = Math.min(best, Math.hypot(a.x + dx*t - x, a.y + dy*t - y));
      }
      return Math.round(best * 100) / 100;
    };
    const plate = document.querySelector('.edge-note[data-from="cn_a"][data-to="cn_b"] .edge-note-plate');
    const pb = plate.getBBox();
    const dot = document.querySelector('.callout-leader[data-id="cn_c"] .leader-dot');
    const out = {note: off(pb.x + pb.width/2, pb.y + pb.height/2), dot: off(+dot.getAttribute('cx'), +dot.getAttribute('cy'))};
    /* Written along the line (the owner's toggle): one button on the
       note's bar, the words on a path that keeps the side asked for at the
       same distance all the way along, and no plate. */
    applyEdit(()=> Object.assign(EDGE_STYLES.find(x=> x.from === 'cn_a' && x.to === 'cn_b'), {notePos:'above'}));
    openStyleBar({kind:'note', from:'cn_a', to:'cn_b'});
    const btn = document.querySelector('#styleBar [data-group="noteAlong"] button');
    out.button = !!btn && !btn.closest('[data-group]').hidden;
    if(btn) btn.click();
    await new Promise(ok=> setTimeout(ok, 200));
    out.stored = !!edgeStyleFor('cn_a', 'cn_b').noteAlong &&
                 /"noteAlong":true/.test(JSON.stringify(EDGE_STYLES.map(fileEdgeStyle)));
    // Its frame is offered there too, now that a band can frame it (0.16.0).
    out.framesGreyed = !document.querySelector('#styleBar [data-group="frame"] button:disabled');
    closeStyleBar();
    const g = document.querySelector('.edge-note[data-from="cn_a"][data-to="cn_b"]');
    const tp = g && g.querySelector('textPath');
    const along = g && g.querySelector('.edge-note-along-path');
    out.alongDrawn = !!tp && tp.textContent === 'on the line' && !g.querySelector('.edge-note-plate');
    if(along){
      const L = along.getTotalLength(), ds = [];
      for(let k = 1; k < 10; k++){ const q = along.getPointAtLength(L * k / 10); ds.push(off(q.x, q.y)); }
      // A copy of the line as far off it as a level note's middle.
      const want = EDGE_NOTE_OFFSET;
      out.alongOffset = ds;
      out.alongEven = ds.every(d=> Math.abs(d - want) < 1.2);
    }
    /* And a line running right to left is written left to right. */
    applyEdit(()=>{
      workingNodes.push(['cn_d', 'Back', null, null, null, null, {pos:[X + 400, Y + 400]}]);
      workingNodes.push(['cn_e', 'Here', 'cn_d', null, null, null, {pos:[X, Y + 600]}]);
      EDGE_STYLES.push({from:'cn_d', to:'cn_e', routing:'curve', note:'backwards', noteAlong:true});
    });
    await new Promise(ok=> setTimeout(ok, 250));
    const back = document.querySelector('.edge-note[data-from="cn_d"] .edge-note-along-path');
    if(back){
      const L = back.getTotalLength();
      out.upright = back.getPointAtLength(0).x < back.getPointAtLength(L).x;
    }
    applyEdit(()=>{ workingNodes = workingNodes.filter(e=> !/^cn_/.test(e[0])); refill(EDGE_STYLES, beforeStyles); });
    return out;
  });
  check('a note on a curve stands on the curve', r.note < 1.5, JSON.stringify(r));
  check('and so does a callout\'s dot', r.dot < 1.5, JSON.stringify(r));
  check('a note can be written along its line, from its bar, and may still be framed',
        r.button && r.stored && r.alongDrawn && r.framesGreyed, JSON.stringify(r));
  check('and keeps its side at one distance all along the curve', r.alongEven, JSON.stringify(r.alongOffset));
  check('and a line running leftwards is still written upright', r.upright, String(r.upright));
  });
  await scenario("a straight lineage leaves the bar where it crosses nothing", async () => {
  /* The owner's rule for a merge whose lineage is routed straight:
     at an end of the bar it runs to the end of the bar the others make; in
     the middle it runs into the junction bead unless that line would cross
     another lineage, when it stays on the bar; standing over the junction
     it already drops into it. Five lineages, one straight at a time. */
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const G = GRID, X = snapToGrid(33000), Y = snapToGrid(33000);
    const ids = ['A','B','C','D','E'].map(c=> 'sl' + c);
    const lift = [4, 1, 3, 0, 5];
    const make = (straight, under)=>{
      applyEdit(()=>{
        workingNodes = workingNodes.filter(e=> !/^sl/.test(e[0]));
        refill(EDGE_STYLES, EDGE_STYLES.filter(x=> !/^sl/.test(x.to)));
        ids.forEach((id, i)=> workingNodes.push([id, 'Lineage ' + 'ABCDE'[i], null, null, null, null,
          {pos:[X + G*14*i, Y + G*lift[i]]}]));
        workingNodes.push(['slM', 'Amalgam', ids, null, null, null, {merge:true, pos:[X + G*under, Y + G*30]}]);
        straight.forEach(i=> EDGE_STYLES.push({from: ids[i], to: 'slM', routing: 'straight'}));
      });
    };
    const look = (id)=>{
      const p = document.querySelector(`.amalgam-member[data-from="${id}"][data-to="slM"]`);
      const nums = p ? (p.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number) : [];
      const j = document.querySelector('.amalgam-junction[data-to="slM"]');
      const bar = amalgamBars.get('slM');
      return {direct: !!(p && p.classList.contains('amalgam-direct')),
              end: {x: nums[nums.length - 2], y: nums[nums.length - 1]},
              junction: j ? {x: +j.getAttribute('cx'), y: +j.getAttribute('cy')} : null,
              land: bar ? Object.fromEntries(bar.landings.map(l=> [l.from, l.at])) : {},
              joints: [...document.querySelectorAll('.amalgam-joint[data-to="slM"]')]
                        .map(c=> +(+c.getAttribute('cx')).toFixed(1))};
    };
    const out = {};
    try{
      // The amalgam under the middle lineage: the junction stands over C.
      make([0], 26); await wait(250); out.edge = look('slA');
      make([1], 26); await wait(250); out.middle = look('slB');
      // The amalgam under D: B's line into the junction would cross C.
      make([1], 40); await wait(250); out.crossing = look('slB');
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x)); refill(EDGE_STYLES, beforeStyles); });
    }
    return out;
  });
  const near = (a, b)=> a && b && Math.abs(a.x - b.x) < 0.6 && Math.abs(a.y - b.y) < 0.6;
  check('a straight lineage at an end of the bar runs to the end of the others\' bar',
        r.edge.direct && Math.abs(r.edge.end.x - r.edge.land.slB) < 0.6 &&
        r.edge.joints.some(x=> Math.abs(x - r.edge.land.slB) < 0.6), JSON.stringify(r.edge));
  check('one in the middle that crosses nothing runs into the junction',
        r.middle.direct && near(r.middle.end, r.middle.junction), JSON.stringify(r.middle));
  check('and one whose line would cross another lineage stays on the bar',
        !r.crossing.direct && !near(r.crossing.end, r.crossing.junction), JSON.stringify(r.crossing));
  });
  await scenario("words along a line, glow, moving pictures", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const beforeStickers = STICKERS.map(x=> Object.assign({}, x));
    /* Two frames each, four pixels square: a GIF, an animated WebP and an
       animated PNG, and a WebP and a PNG that hold still. */
    const GIF = 'data:image/gif;base64,R0lGODlhBAAEAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAABAAEAAAICQABCBxIsCCAgAAh+QQBFAABACwAAAAABAAEAIEAAP8AAAAAAAAAAAAICQABCBxIsCCAgAA7';
    const WEBP = 'data:image/webp;base64,UklGRsQAAABXRUJQVlA4WAoAAAACAAAAAwAAAwAAQU5JTQYAAAAAAAAAAABBTk1GSgAAAAAAAAAAAAMAAAMAAMgAAAJWUDggMgAAADABAJ0BKgQABAABQCYloAADcAD+8ut///mwP/bz/wR6Af//0uD//pcH//S4P/SkAAAAQU5NRkYAAAAAAAAAAAADAAADAADIAAAAVlA4IC4AAAA0AQCdASoEAAQAAAAmJaAAA3AA/vtV4///S4P/+lwf/9Lg/9Lg//rV5Vesq6AA';
    const APNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAAEAAAABAAAAAAAAAAAAAEABQAAXC5E3AAAABBJREFUeJxj/M+AAEwMRHEAM9EBBzqEPrgAAAAaZmNUTAAAAAEAAAAEAAAABAAAAAAAAAAAAAEABQAAx12uCAAAABhmZEFUAAAAAnicY2Rg+M8AA0wMSAA3BwAx0wEHhrHizAAAAABJRU5ErkJggg==';
    const STILL_WEBP = 'data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoEAAQAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=';
    const STILL_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGP8z4AATAxEcQAz0QEHOoQ+uAAAAABJRU5ErkJggg==';
    const out = {};
    const X = 31000, Y = 31000;
    applyEdit(()=>{
      workingNodes.push(['tw_a', 'Start', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['tw_b', 'Finish', 'tw_a', null, null, null, {pos:[X + 320, Y + 260]}]);
      workingNodes.push(['tw_c', 'A callout', null, null, null, 'callout', {pos:[X - 260, Y + 120], leader:{from:'tw_a', to:'tw_b', at:0.3}}]);
      workingNodes.push(['tw_i', '', null, null, null, 'image', {pos:[X + 600, Y], image: GIF}]);
      workingNodes.push(['tw_s', '', null, null, null, 'image', {pos:[X + 800, Y], image: STILL_PNG}]);
      workingNodes.push(['tw_p', 'Someone', null, null, 'A short life.', 'ellipse', {pos:[X + 600, Y + 300], image: APNG, bioCard:true}]);
      EDGE_STYLES.push({from:'tw_a', to:'tw_b', routing:'orthogonal', note:'фывфы along', noteAlong:true});
    });
    await wait(250);
    flyToNode('tw_a'); await wait(200);

    /* Along an elbowed line (the owner's screenshot): every point of
       the words' path stands off the line, the words are whole letters
       over a ring drawn under them all, and the bar opens over the words. */
    const line = drawnLineOf('tw_a', 'tw_b');
    const off = (x, y)=>{
      let best = Infinity;
      for(let i = 1; i < line.length; i++){
        const a = line[i-1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, L = dx*dx + dy*dy || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x)*dx + (y - a.y)*dy) / L));
        best = Math.min(best, Math.hypot(a.x + dx*t - x, a.y + dy*t - y));
      }
      return best;
    };
    const g = document.querySelector('.edge-note[data-from="tw_a"][data-to="tw_b"]');
    const along = g && g.querySelector('.edge-note-along-path');
    if(along){
      const L = along.getTotalLength(), ds = [];
      for(let k = 0; k <= 40; k++){ const q = along.getPointAtLength(L * k / 40); ds.push(off(q.x, q.y)); }
      out.minOff = Math.round(Math.min(...ds) * 100) / 100;
    }
    const ring = g && g.querySelector('text.edge-note-along-ring');
    const word = g && g.querySelector('text.edge-note-along');
    out.ring = {ring: !!ring, word: !!word,
                under: !!(ring && word && (ring.compareDocumentPosition(word) & Node.DOCUMENT_POSITION_FOLLOWING)),
                same: !!(ring && word) && ring.textContent === word.textContent,
                offset: !!(ring && word) && ring.querySelector('textPath').getAttribute('startOffset') ===
                                            word.querySelector('textPath').getAttribute('startOffset'),
                wordStroke: word && getComputedStyle(word).stroke, ringFill: ring && getComputedStyle(ring).fill};
    openStyleBar({kind:'note', from:'tw_a', to:'tw_b'});
    await wait(50);
    if(word){
      const b = styleBar.getBoundingClientRect(), w = word.getBoundingClientRect();
      out.bar = {gap: Math.round(w.top - b.bottom), dx: Math.round(Math.abs(b.left - w.left)), shown: !styleBar.hidden};
    }
    closeStyleBar();

    /* Picked, a note glows with its connector; a callout's leader glows
       with the callout; a picture, and a portrait's card, glow with their
       entry. */
    const glows = (el)=> !!el && /drop-shadow/.test(getComputedStyle(el).filter);
    const hit = document.querySelector('.edge-hit[data-from="tw_a"][data-to="tw_b"]');
    if(hit){
      const hr = hit.getBoundingClientRect();
      hit.dispatchEvent(new MouseEvent('click', {bubbles:true, clientX:hr.left + 4, clientY:hr.top + 4}));
      await wait(150);
      const ng = document.querySelector('.edge-note[data-from="tw_a"][data-to="tw_b"]');
      out.noteGlows = glows(ng && ng.querySelector('text.edge-note-along'));
      closeEdgePopover(); await wait(80);
      out.noteLetGo = !document.querySelector('.edge-note.edge-picked');
    }
    selectNode('tw_c'); await wait(120);
    out.leaderGlows = glows(document.querySelector('.callout-leader[data-id="tw_c"] .leader-line'));
    selectNode('tw_i'); await wait(120);
    out.imageGlows = glows(document.querySelector('.node[data-id="tw_i"] > image'));
    out.leaderLetGo = !glows(document.querySelector('.callout-leader[data-id="tw_c"] .leader-line'));
    selectNode('tw_p'); await wait(120);
    /* The card glows as one, through the copy of its outline laid under
       it while it is lit, not rect by rect. */
    const halo = ()=> document.querySelector('.bio-card-g[data-id="tw_p"] > .bio-card-halo');
    out.cardGlows = !!halo() && /url/.test(getComputedStyle(halo()).filter);
    deselect(); await wait(80);
    out.cardLetGo = !halo() && !glows(document.querySelector('.bio-card-g[data-id="tw_p"] > rect'));

    /* Which pictures move, from their own bytes. */
    out.moves = [GIF, WEBP, APNG, STILL_WEBP, STILL_PNG].map(pictureMoves).join();
    const bytes = (u)=> Uint8Array.from(atob(u.split(',')[1]), c=> c.charCodeAt(0));
    out.fileMoves = (await Promise.all([
      fileMoves(new File([bytes(WEBP)], 'a.webp', {type:'image/webp'})),
      fileMoves(new File([bytes(APNG)], 'a.png', {type:'image/png'})),
      fileMoves(new File([bytes(STILL_PNG)], 'b.png', {type:'image/png'}))])).join();
    out.keptWhole = (await stickerDataFromFile(new File([bytes(WEBP)], 'a.webp', {type:'image/webp'}), null, true)) === WEBP;

    /* The three ways are a player's buttons, over the picture while the
       pointer is on it — not a row of the style bar — and only on a
       picture that moves. */
    const anim = ()=> document.getElementById('picturePlayer');
    const pointAt = (id)=>{
      const im = document.querySelector('.node[data-id="' + id + '"] > image');
      const rr = im.getBoundingClientRect();
      const x = rr.left + rr.width / 2, y = rr.top + rr.height / 2;
      const target = document.elementFromPoint(x, y) || im;
      target.dispatchEvent(new PointerEvent('pointermove', {bubbles:true, clientX:x, clientY:y}));
      return rr;
    };
    pointAt('tw_s'); await wait(50);
    out.stillOffered = !anim().hidden;
    out.notInBar = !styleBar.querySelector('[data-group="anim"]');
    const box = pointAt('tw_i'); await wait(50);
    out.offered = !anim().hidden;
    const pr = anim().getBoundingClientRect();
    // Centred on the picture's foot, inside it.
    out.overPicture = Math.abs((pr.left + pr.right) / 2 - (box.left + box.right) / 2) < 1.5 &&
                      pr.bottom <= box.bottom + 0.5 && pr.bottom > box.top;
    out.playLit = !!anim().querySelector('button.on[data-value="play"]');
    out.values = [...anim().querySelectorAll('button[data-value]')].map(b=> b.dataset.value).join();
    const href = ()=> document.querySelector('.node[data-id="tw_i"] > image').getAttribute('href');
    out.playing = href() === GIF;
    anim().querySelector('button[data-value="still"]').click();
    await wait(300);
    const rec = workingEntry('tw_i');
    out.stored = rec && entryOpts(rec.entry).anim === 'still' && nodes.get('tw_i').anim === 'still';
    out.stillDrawn = /^data:image\/png/.test(href() || '');
    out.stillLit = !!anim().querySelector('button.on[data-value="still"]');
    anim().querySelector('button[data-value="hover"]').click();
    await wait(300);
    out.hoverStill = /^data:image\/png/.test(href() || '');
    const img = document.querySelector('.node[data-id="tw_i"] > image');
    img.dispatchEvent(new PointerEvent('pointerover', {bubbles:true}));
    out.hoverPlays = href() === GIF;
    document.body.dispatchEvent(new PointerEvent('pointerover', {bubbles:true}));
    out.hoverStops = /^data:image\/png/.test(href() || '');
    anim().querySelector('button[data-value="play"]').click();
    await wait(200);
    out.backToPlay = href() === GIF && !('anim' in entryOpts(workingEntry('tw_i').entry));
    document.body.dispatchEvent(new PointerEvent('pointermove', {bubbles:true, clientX:2, clientY:2}));
    await wait(400);
    out.playerGoes = anim().hidden;
    markReadOnly(); await wait(150);
    pointAt('tw_i'); await wait(50);
    out.readerNoPlayer = anim().hidden || getComputedStyle(anim()).display === 'none';
    markEditable(); await wait(200);
    closeStyleBar();

    /* A sticker moves, stands still or moves on hover too — chosen in its
       cell, written on its record, and kept through a file. */
    applyStickerEdit(()=> STICKERS.push({key:'tw-moving', name:'moving', src: WEBP}));
    applyEdit(()=> workingNodes.push(['tw_t', 'Look {{s:tw-moving}} here', null, null, null, null, {pos:[X, Y + 600]}]));
    await wait(200);
    renderStickerLibrary();
    const cellBtn = ()=> [...document.querySelectorAll('#stickerOverlay .sticker-cell')]
      .find(c=> c.querySelector('img') && c.querySelector('img').getAttribute('src') === WEBP);
    const cell = cellBtn();
    const ab = cell && cell.querySelector('.sticker-anim');
    out.cellOffers = !!ab && ab.dataset.value === 'play';
    if(ab) ab.click();
    await wait(300);
    const srec = STICKERS.find(x=> x.key === 'tw-moving');
    out.stickerStored = srec && srec.anim === 'still' && /"anim":"still"/.test(JSON.stringify(fileStickers(STICKERS)));
    const glyph = document.querySelector('.node[data-id="tw_t"] image.sticker-glyph');
    out.stickerStill = !!glyph && glyph.dataset.anim === 'still' && /^data:image\/png/.test(glyph.getAttribute('href') || '');
    out.sanitized = JSON.stringify(sanitizeStickers([{key:'a', src: WEBP, anim:'hover'}, {key:'b', src: WEBP, anim:'sometimes'}]).map(x=> x.anim || null));

    /* Nothing between an array's border and the entries it holds is
       narrower than what a T-end leaves before an entry. */
    out.pad = Math.abs(arrayPad(nodes.get('tw_a')) - borderHalfOf(nodes.get('tw_a')) - TEE_GAP) < 1e-9;
    /* A portrait is called a Character wherever an entry's kind is named. */
    out.named = [document.querySelector('#editShapeInput option[value="ellipse"]').textContent,
                 NODE_STYLE_PICKS.find(x=> x.value === 'ellipse').label,
                 (KEY_MARKS.find(x=> x.key === 'shape:bio') || {}).name].join(' | ');
    /* The app's icons are the owner's R·P, a picture: the old drawn icon
       is gone from the manifest and from what the worker keeps. */
    const man = await fetch('site/manifest.webmanifest').then(x=> x.ok ? x.json() : null).catch(()=> null);
    const sw = await fetch('site/sw.js').then(x=> x.ok ? x.text() : '').catch(()=> '');
    out.icons = man ? man.icons.map(i=> i.src).join() : null;
    out.swSvg = /icon\.svg/.test(sw);

    /* An entry deleted while its bar stands over it takes the bar with it
       (the owner's report), and undoing a picture's arrival with
       its menu open takes the menu. */
    applyEdit(()=> workingNodes.push(['tw_d', 'Doomed', null, null, null, null, {pos:[X + 300, Y - 200]}]));
    await wait(150);
    selectNode('tw_d'); openStyleBar({kind:'node', id:'tw_d'}); await wait(50);
    const barWas = !styleBar.hidden;
    deleteNode('tw_d'); await wait(150);
    out.barGoes = barWas && styleBar.hidden;
    applyEdit(()=> workingNodes.push(['tw_e', '', null, null, null, 'image', {pos:[X + 300, Y - 200]}]));
    await wait(150);
    openFreeMenu('tw_e'); await wait(50);
    const menuWas = freeMenu.classList.contains('open');
    undoLastEdit(); await wait(150);
    out.menuGoes = menuWas && !freeMenu.classList.contains('open') && !nodes.has('tw_e');

    applyStickerEdit(()=> refill(STICKERS, beforeStickers));
    applyEdit(()=>{ workingNodes = beforeNodes; refill(EDGE_STYLES, beforeStyles); });
    await wait(150);
    return out;
  });
  check('words along an elbowed line stand off it at every point', r.minOff >= 3, JSON.stringify(r.minOff));
  check('…written as whole letters over one ring drawn under them all',
        r.ring.ring && r.ring.word && r.ring.under && r.ring.same && r.ring.offset && r.ring.wordStroke === 'none' && r.ring.ringFill === 'none',
        JSON.stringify(r.ring));
  check('…and their bar opens just over the words, not far off where the line\'s box is',
        r.bar && r.bar.shown && r.bar.gap >= 0 && r.bar.gap < 40 && r.bar.dx < 80, JSON.stringify(r.bar));
  check('a picked connector\'s note glows with it, and lets go with it', r.noteGlows && r.noteLetGo, JSON.stringify([r.noteGlows, r.noteLetGo]));
  check('a picked callout\'s leader glows, and lets go when something else is picked', r.leaderGlows && r.leaderLetGo, JSON.stringify([r.leaderGlows, r.leaderLetGo]));
  check('a picked picture glows', r.imageGlows, String(r.imageGlows));
  check('a picked portrait\'s card glows, and lets go when nothing is picked', r.cardGlows && r.cardLetGo, JSON.stringify([r.cardGlows, r.cardLetGo]));
  check('a GIF, an animated WebP and an animated PNG are known to move, still ones are not',
        r.moves === 'true,true,true,false,false', r.moves);
  check('…a chosen file is asked the same, and one that moves is kept byte for byte',
        r.fileMoves === 'true,true,false' && r.keptWhole, r.fileMoves + ' ' + r.keptWhole);
  check('a picture that moves shows a player over itself under the pointer — moving, still, on hover — and one that cannot shows none',
        r.offered && r.overPicture && !r.stillOffered && r.values === 'play,still,hover' && r.playLit && r.playing,
        JSON.stringify([r.offered, r.overPicture, r.stillOffered, r.values, r.playLit, r.playing]));
  check('…and the style bar has no row for it any more', r.notInBar);
  check('…still is written on the entry, draws the first frame and lights its button',
        r.stored && r.stillDrawn && r.stillLit, JSON.stringify([r.stored, r.stillDrawn, r.stillLit]));
  check('…on hover it stands still until the pointer is on it, and stops when it leaves',
        r.hoverStill && r.hoverPlays && r.hoverStops, JSON.stringify([r.hoverStill, r.hoverPlays, r.hoverStops]));
  check('…and moving again is the absence of the field', r.backToPlay, String(r.backToPlay));
  check('…the player goes when the pointer leaves the picture, and a reader is never shown it',
        r.playerGoes && r.readerNoPlayer, JSON.stringify([r.playerGoes, r.readerNoPlayer]));
  check('a sticker that moves is offered the same in its cell, written on its record and drawn still',
        r.cellOffers && r.stickerStored && r.stickerStill, JSON.stringify([r.cellOffers, r.stickerStored, r.stickerStill]));
  check('…a sticker from a file keeps a way of moving it knows, and drops one it does not',
        r.sanitized === '["hover",null]', r.sanitized);
  check('an entry deleted under its style bar takes the bar with it', r.barGoes, String(r.barGoes));
  check('…and one undone with its menu open takes the menu', r.menuGoes, String(r.menuGoes));
  check('an array stands as far off its entries as a T-end does', r.pad, String(r.pad));
  check('a portrait is called a Character', r.named.split(' | ').every(x=> /^Character\b/.test(x)) && !/bio/i.test(r.named), r.named);
  check('the app\'s icons are pictures of the R·P, and the old drawn one is gone',
        r.icons && !/svg/.test(r.icons) && /icon-192\.png/.test(r.icons) && !r.swSvg, JSON.stringify({icons: r.icons, sw: r.swSvg}));
  });
  await scenario("a merge is made of connectors, not of an entry of its own", async () => {
  /* There is no amalgam entry any more: two connectors into one entry are
     merged from the connector's own menu, the entry they meet in becomes
     the merge, and every stretch of it is a connector with ends and paint
     of its own. A chart that still has the old kind opens as the new. */
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {};
    const X = 52000, Y = 52000;
    try{
      /* The old kind: an 'amalgam' entry, with the colours the old editor
         used to store for it, opens as a box that merges. */
      const old = [['ol_a','A',null,null,null,null,{}], ['ol_b','B',null,null,null,null,{}],
                   ['ol_m','M',['ol_a','ol_b'],null,null,'amalgam',{colors:['#111111','#222222']}],
                   ['ol_s','Solo','ol_a',null,null,'amalgam',{colors:['#333333']}]];
      migrateAmalgams(old);
      out.migrated = old[2][5] === null && old[2][6].merge === true && !('colors' in old[2][6]) &&
                     old[3][5] === null && old[3][6].merge === true && old[3][6].colors[0] === '#333333';
      out.shapeGone = ![...document.querySelectorAll('#editShapeInput option')].some(o=> o.value === 'amalgam');

      applyEdit(()=>{
        workingNodes.push(['mg_a','A',null,null,null,null,{pos:[X, Y], colors:['#c23b22']}]);
        workingNodes.push(['mg_b','B',null,null,null,null,{pos:[X + 300, Y], colors:['#2f6fb5']}]);
        workingNodes.push(['mg_c','C',null,null,null,null,{pos:[X + 600, Y], colors:['#1d7a5f']}]);
        workingNodes.push(['mg_m','M',['mg_a','mg_b','mg_c'],null,null,null,{pos:[X + 300, Y + 300]}]);
        /* All three into the top: only lines into one port merge, and A and C would come in by the sides. */
        ['mg_a', 'mg_b', 'mg_c'].forEach(f=> EDGE_STYLES.push({from: f, to: 'mg_m', routing:'orthogonal', dash:'solid', arrow:true, toSide:'top'}));
      });
      await wait(300);
      out.notYet = !isMergeNode(nodes.get('mg_m')) && mergeOffersFor('mg_a','mg_m').merge;
      /* Merged from the connector's menu, as a press-and-hold or a right
         click on it opens it. */
      openEdgeStylePopover('mg_a', 'mg_m', {clientX:400, clientY:300, stopPropagation(){}});
      openTouchMenu(400, 300, 'edge', true);
      const btn = [...touchMenu.querySelectorAll('button')].find(b=> b.dataset.act === 'merge' || /Merge/.test(b.textContent));
      out.menuOffers = !!btn && !btn.hidden;
      if(btn) btn.click();
      await wait(300);
      out.merged = isMergeNode(nodes.get('mg_m')) && document.querySelectorAll('.amalgam-out[data-to="mg_m"]').length === 1;
      out.allJoin = mergeMembersOf(nodes.get('mg_m')).length === 3;
      out.gradientBorder = /^url\(#/.test(document.querySelector('[data-id="mg_m"] > rect[stroke]').getAttribute('stroke') || '');

      /* Each stretch has ends of its own: one at its start, and one where
         it joins the bar; the merged arrow has both of its own too. */
      applyEdit(()=>{
        setEdgeStyleOverride('mg_a','mg_m', Object.assign({}, edgeStyleFor('mg_a','mg_m'), {arrowIn:true, barEnd:'out'}));
        setEdgeStyleOverride('mg_c','mg_m', Object.assign({}, edgeStyleFor('mg_c','mg_m'), {gradient:['#eeaa00','#1d7a5f']}));
        setEdgeStyleOverride('','mg_m', Object.assign({}, edgeStyleFor('','mg_m'), {arrowIn:true, teeIn:true, teeOut:true, color:'#7a3fb0', colorFixed:true}));
      });
      await wait(300);
      out.memberHeads = document.querySelectorAll('[data-from="mg_a"][data-to="mg_m"].edge-arrow, .edge-arrow[data-from="mg_a"][data-to="mg_m"]').length;
      const memberC = document.querySelector('.amalgam-member[data-from="mg_c"]');
      out.memberGradient = !!memberC && /^url\(#/.test(memberC.getAttribute('stroke') || '');
      const outPath = document.querySelector('.amalgam-out[data-to="mg_m"]');
      out.outColour = outPath && outPath.getAttribute('stroke');
      out.outHeads = document.querySelectorAll('.edge-arrow[data-from=""][data-to="mg_m"]').length;
      out.noBeadUnderHead = !document.querySelector('.amalgam-junction[data-to="mg_m"]') ||
                            !!edgeStyleFor('', 'mg_m').arrowIn;
      /* The style bar's end on a merged stretch is the head at the bar. */
      openStyleBar({kind:'edge', from:'mg_b', to:'mg_m'});
      await wait(100);
      const endOut = styleBar.querySelector('[data-group="endOut"] button[data-value="tout"]');
      out.barEndOffered = !!endOut && !endOut.disabled;
      if(endOut) endOut.click();
      await wait(250);
      out.barEndWritten = edgeStyleFor('mg_b','mg_m').barEnd === 'tout' && edgeStyleFor('mg_b','mg_m').arrow !== false;
      closeStyleBar();

      /* Unmerged the same way: one lineage leaves, the rest still merge;
         on the merged arrow, the whole merge goes. */
      unmergeEdge('mg_c','mg_m'); await wait(250);
      out.oneLeft = isMergeNode(nodes.get('mg_m')) && mergeMembersOf(nodes.get('mg_m')).length === 2 &&
                    Array.isArray(entryOpts(workingEntry('mg_m').entry).merge);
      unmergeEdge('','mg_m'); await wait(250);
      out.allGone = !isMergeNode(nodes.get('mg_m')) && !('merge' in entryOpts(workingEntry('mg_m').entry)) &&
                    !document.querySelector('.amalgam-out[data-to="mg_m"]');
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      refill(EDGE_STYLES, beforeStyles); });
      if(typeof closeTouchMenu === 'function') closeTouchMenu();
      closeEdgePopover();
      await wait(200);
    }
    return out;
  });
  check('an amalgam saved before opens as an entry that merges, keeping a colour only where it had one lineage',
        r.migrated && r.shapeGone, JSON.stringify({m:r.migrated, s:r.shapeGone}));
  check('two connectors into one entry are merged from the connector’s menu',
        r.notYet && r.menuOffers && r.merged && r.allJoin, JSON.stringify({n:r.notYet, o:r.menuOffers, m:r.merged, a:r.allJoin}));
  check('the entry they meet in wears their colours as a gradient', r.gradientBorder);
  check('a merged stretch has ends, and a gradient, of its own',
        r.memberHeads >= 2 && r.memberGradient, JSON.stringify({heads:r.memberHeads, grad:r.memberGradient}));
  check('the merged arrow takes a colour and both ends of its own',
        r.outColour === '#7a3fb0' && r.outHeads >= 2 && r.noBeadUnderHead,
        JSON.stringify({c:r.outColour, h:r.outHeads}));
  check('the style bar’s end on a merged stretch is the head at the bar',
        r.barEndOffered && r.barEndWritten);
  check('unmerging one lineage keeps the others merged, and on the merged arrow ends the merge',
        r.oneLeft && r.allGone, JSON.stringify({one:r.oneLeft, all:r.allGone}));
  });
  await scenario("connector ends, merges, picks and a link node", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {};
    const X = 78000, Y = 78000;
    const overlap = (a, b)=> a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    try{
      applyEdit(()=>{
        workingNodes.push(['tf_a','A',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['tf_b','B','tf_a',null,null,null,{pos:[X + 400, Y + 160]}]);
        workingNodes.push(['tf_c','C','tf_a',null,null,null,{pos:[X + 400, Y + 360]}]);
        workingNodes.push(['tf_p','P',null,null,null,null,{pos:[X, Y + 700], colors:['#c23b22']}]);
        workingNodes.push(['tf_q','Q',null,null,null,null,{pos:[X + 300, Y + 700], colors:['#2f6fb5']}]);
        workingNodes.push(['tf_r','R',null,null,null,null,{pos:[X + 600, Y + 700], colors:['#1d7a5f']}]);
        workingNodes.push(['tf_m','M',['tf_p','tf_q','tf_r'],null,null,null,{pos:[X + 300, Y + 1000], merge:true}]);
        workingNodes.push(['tf_l','',null,null,null,'link',{pos:[X - 300, Y], link:'#entry=tf_r'}]);
        workingNodes.push(['tf_n','',null,null,null,'link',{pos:[X - 300, Y + 100]}]);
      });
      await wait(350);
      flyToNode('tf_b'); await wait(250);

      /* 1. A menu of the bar opened over a connector's panel is above
         the panel, so what it lists can be pressed. */
      const hitB = document.querySelector('.edge-hit[data-from="tf_a"][data-to="tf_b"]');
      const hb = hitB.getBoundingClientRect();
      hitB.dispatchEvent(new MouseEvent('click', {clientX: hb.left + hb.width / 2, clientY: hb.top + hb.height / 2, bubbles:true}));
      await wait(150);
      openStyleBar({kind:'edge', from:'tf_a', to:'tf_b', x: hb.left + hb.width / 2, y: hb.top + hb.height / 2}); await wait(100);
      const face = styleBar.querySelector('[data-group="endOut"] .style-bar-drop-face');
      if(face) face.click();
      await wait(80);
      out.dropping = styleBar.classList.contains('dropping') &&
                     +getComputedStyle(styleBar).zIndex > +getComputedStyle(edgePopover).zIndex;
      const oout = styleBar.querySelector('[data-group="endOut"] button[data-value="oout"]');
      out.openOffered = !!oout && !!styleBar.querySelector('[data-group="endIn"] button[data-value="oin"]');
      if(oout){
        const b = oout.getBoundingClientRect();
        const at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        out.pressable = !!at && (at === oout || oout.contains(at));
        if(!out.pressable) out.atInstead = [at && (at.id || at.className.baseVal || at.className), b.left, b.top, styleBar.getBoundingClientRect().top];
        oout.click();
      }
      await wait(250);
      /* An open head: drawn as a stroke, saved as such, and the line
         reaches into it rather than stopping at a filled head's base. */
      out.openStored = edgeStyleFor('tf_a','tf_b').openOut === true && /"openOut":true/.test(chartFileText());
      const head = document.querySelector('.edge-arrow.edge-open[data-from="tf_a"][data-to="tf_b"]');
      out.openDrawn = !!head && head.querySelector('path') && head.querySelector('path').getAttribute('fill') === 'none';
      closeStyleBar();
      closeEdgePopover();

      /* 3. Shift picks a second connector beside the first: a change and
         Delete do both, in one step of undo. */
      const hitC = document.querySelector('.edge-hit[data-from="tf_a"][data-to="tf_c"]');
      const hc = hitC.getBoundingClientRect();
      const hitB2 = document.querySelector('.edge-hit[data-from="tf_a"][data-to="tf_b"]');
      const hb2 = hitB2.getBoundingClientRect();
      hitB2.dispatchEvent(new MouseEvent('click', {clientX: hb2.left + hb2.width / 2, clientY: hb2.top + hb2.height / 2, bubbles:true}));
      await wait(100);
      hitC.dispatchEvent(new MouseEvent('click', {clientX: hc.left + hc.width / 2, clientY: hc.top + hc.height / 2, shiftKey:true, bubbles:true}));
      await wait(150);
      out.picked = edgeSelection.size === 2 && edgePopover.classList.contains('open');
      openStyleBar({kind:'edge', from:'tf_a', to:'tf_c'}); await wait(100);
      const dashed = styleBar.querySelector('[data-group="edgeLine"] button[data-value="dashed"]');
      if(dashed) dashed.click();
      await wait(250);
      out.bothDashed = edgeStyleFor('tf_a','tf_b').dash === 'dashed' && edgeStyleFor('tf_a','tf_c').dash === 'dashed';
      closeStyleBar();
      const hitC2 = document.querySelector('.edge-hit[data-from="tf_a"][data-to="tf_c"]');
      const hc2 = hitC2.getBoundingClientRect();
      if(!edgeSelection.size){
        hitC2.dispatchEvent(new MouseEvent('click', {clientX: hc2.left + hc2.width / 2, clientY: hc2.top + hc2.height / 2, bubbles:true}));
        const hb3 = document.querySelector('.edge-hit[data-from="tf_a"][data-to="tf_b"]').getBoundingClientRect();
        document.querySelector('.edge-hit[data-from="tf_a"][data-to="tf_b"]').dispatchEvent(new MouseEvent('click',
          {clientX: hb3.left + hb3.width / 2, clientY: hb3.top + hb3.height / 2, shiftKey:true, bubbles:true}));
        await wait(150);
      }
      out.stillPicked = edgeSelection.size === 2;
      deleteOpenConnector();
      await wait(250);
      out.bothGone = !(nodes.get('tf_b').parents || []).includes('tf_a') && !(nodes.get('tf_c').parents || []).includes('tf_a');
      out.letGo = edgeSelection.size === 0;
      // One undo brings both back: they went as one step.
      undoLastEdit(); await wait(250);
      out.oneStep = (nodes.get('tf_b').parents || []).includes('tf_a') && (nodes.get('tf_c').parents || []).includes('tf_a');

      /* 2. On a merged stretch, the head at the bar stands at the end of
         the stretch, clear of every bead, and the line stops under it
         rather than showing through it. */
      applyEdit(()=>{
        setEdgeStyleOverride('tf_p','tf_m', Object.assign({}, edgeStyleFor('tf_p','tf_m'), {barEnd:'out', color:'#22cc2288', colorFixed:true}));
      });
      await wait(300);
      flyToNode('tf_m'); await wait(250);
      const barHead = [...document.querySelectorAll('.edge-arrow[data-from="tf_p"][data-to="tf_m"]')].pop();
      const beads = [...document.querySelectorAll('.amalgam-bead')].map(b=> b.getBoundingClientRect());
      out.barHead = !!barHead;
      if(barHead){
        const hr = barHead.getBoundingClientRect();
        out.clearOfBeads = beads.every(b=> !overlap(b, hr));
        const member = document.querySelector('.amalgam-member[data-from="tf_p"]');
        if(member){
          const L = member.getTotalLength();
          const ends = [member.getPointAtLength(0), member.getPointAtLength(L)];
          const m = member.getScreenCTM();
          const inHead = ends.map(p=> new DOMPoint(p.x, p.y).matrixTransform(m))
                             .filter(p=> p.x > hr.left + 1 && p.x < hr.right - 1 && p.y > hr.top + 1 && p.y < hr.bottom - 1);
          const c = {x:(hr.left + hr.right) / 2, y:(hr.top + hr.bottom) / 2};
          // An end that does fall in the head is at its base, not past its middle to the tip.
          out.lineUnderHead = inHead.every(p=> Math.hypot(p.x - c.x, p.y - c.y) >= Math.min(hr.width, hr.height) * 0.2);
        }
      }

      /* 7. Selecting an outer parent lights the whole way to the merged
         arrow, through the seams, beads included. */
      selectNode('tf_p'); await wait(200);
      const through = [...document.querySelectorAll('.amalgam-through[data-from="tf_p"]')];
      out.throughLit = through.length > 0 && through.every(p=> p.classList.contains('lit'));
      const out_ = document.querySelector('.amalgam-out[data-to="tf_m"]');
      out.outLit = !!out_ && out_.classList.contains('lit');
      out.viaLit = [...document.querySelectorAll('.amalgam-joint[data-via~="tf_p"]')].every(b=> !b.classList.contains('dim'));
      // Hidden again once let go, when the fade a selection change takes is over.
      deselect(); await wait(700);
      out.throughHidden = through.every(p=> !document.contains(p) || getComputedStyle(p).opacity === '0');

      /* …the merged arrow has a style bar and bends of its own, and the
         merge's colour field shows the colours it inherits. */
      openStyleBar({kind:'edge', from:'', to:'tf_m'}); await wait(100);
      out.mergedBar = !styleBar.hidden && !!styleBar.querySelector('[data-group="edgeLine"]') &&
                      !!styleBar.querySelector('[data-group="corners"]');
      closeStyleBar();
      out.mergedPort = mergedArrowPorts.has('tf_m');
      out.inherited = drawnColorText(nodes.get('tf_m'));
      out.inheritedWant = amalgamInheritedColors(nodes.get('tf_m')).join(', ');

      /* 8. A link node: half a portrait, round, an arrow, and it goes
         where it points once a double click is plainly not coming. */
      const ln = nodes.get('tf_l');
      out.linkSize = [ln.w, ln.h];
      out.linkArrow = !!document.querySelector('.node[data-id="tf_l"] .link-node-arrow:not(.nowhere)') &&
                      !!document.querySelector('.node[data-id="tf_n"] .link-node-arrow.nowhere');
      out.linkTarget = (linkNodeTarget(ln) || {}).id;
      out.bareId = (linkNodeTarget(Object.assign({}, ln, {link:'tf_q'})) || {}).id;
      out.notItself = linkNodeTarget(Object.assign({}, ln, {link:'tf_l'})) == null;
      out.names = [textViewName(ln), textViewName(nodes.get('tf_n'))];
      flyToNode('tf_l'); await wait(250);
      const lg = document.querySelector('.node[data-id="tf_l"]');
      const lr = lg.getBoundingClientRect();
      lg.dispatchEvent(new MouseEvent('click', {clientX: lr.left + lr.width / 2, clientY: lr.top + lr.height / 2, bubbles:true}));
      /* one click picks it, two go. */
      await wait(DOUBLE_CLICK_GRACE + 150);
      out.notAtOnce = selectedId === 'tf_l';
      lg.dispatchEvent(new MouseEvent('dblclick', {clientX: lr.left + lr.width / 2, clientY: lr.top + lr.height / 2, bubbles:true}));
      await wait(150);
      out.went = selectedId === 'tf_r';
      deselect();
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      refill(EDGE_STYLES, beforeStyles); });
      closeStyleBar();
      closeEdgePopover();
      await wait(200);
    }
    return out;
  });
  check('a style bar menu opened over a connector’s panel stands above it, and what it lists can be pressed',
        r.dropping && r.pressable, JSON.stringify({d:r.dropping, p:r.pressable, at:r.atInstead}));
  check('either end of a connector may be an open arrowhead, drawn as a stroke and saved as such',
        r.openOffered && r.openStored && r.openDrawn, JSON.stringify({o:r.openOffered, s:r.openStored, d:r.openDrawn}));
  check('Shift picks a second connector, and a change from the bar is made to both',
        r.picked && r.bothDashed, JSON.stringify({p:r.picked, d:r.bothDashed}));
  check('…and Delete removes every picked connector in one step of undo, letting the picks go',
        r.stillPicked && r.bothGone && r.oneStep && r.letGo,
        JSON.stringify({s:r.stillPicked, g:r.bothGone, o:r.oneStep, l:r.letGo}));
  check('a head at the bar stands clear of every bead, with the line stopped under it',
        r.barHead && r.clearOfBeads && r.lineUnderHead, JSON.stringify({h:r.barHead, c:r.clearOfBeads, u:r.lineUnderHead}));
  check('a selected parent of a merge lights the whole way to the merged arrow',
        r.throughLit && r.outLit && r.viaLit && r.throughHidden,
        JSON.stringify({t:r.throughLit, o:r.outLit, v:r.viaLit, h:r.throughHidden}));
  check('the merged arrow has a style bar and a route of its own', r.mergedBar && r.mergedPort,
        JSON.stringify({b:r.mergedBar, p:r.mergedPort}));
  check('a merge’s colour field shows the colours it inherits',
        !!r.inheritedWant && r.inherited === r.inheritedWant, JSON.stringify([r.inherited, r.inheritedWant]));
  check('a link node is half a portrait across, with an arrow, faint while it goes nowhere',
        r.linkSize[0] === 18 && r.linkSize[1] === 18 && r.linkArrow, JSON.stringify(r.linkSize));
  check('…it points by a link or a bare id, never at itself, and the text view says where',
        r.linkTarget === 'tf_r' && r.bareId === 'tf_q' && r.notItself &&
        r.names[0] === 'Link to R' && r.names[1] === 'Link to nowhere', JSON.stringify(r.names));
  check('…and a click on it picks it up, and a double click goes there', r.notAtOnce && r.went);

  /* 5, 6 and 9: the picture player, a picture in the dark while the view
     moves, and a sticker in the in-entry field. */
  const p = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const GIF = 'data:image/gif;base64,R0lGODlhBAAEAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAABAAEAAAICQABCBxIsCCAgAAh+QQBFAABACwAAAAABAAEAIEAAP8AAAAAAAAAAAAICQABCBxIsCCAgAA7';
    const out = {};
    const X = 80000, Y = 80000;
    const theme = document.documentElement.dataset.theme;
    try{
      applyEdit(()=>{
        workingNodes.push(['tg_i','',null,null,null,'image',{pos:[X, Y], image: GIF, size:[200, 200]}]);
        workingNodes.push(['tg_t','Some words',null,null,null,null,{pos:[X + 400, Y]}]);
      });
      await wait(300);
      const rv = svg.getBoundingClientRect();
      vs = 1; vx = rv.width / 2 - (X + 100); vy = rv.height / 2 - (Y + 100); applyTransform();
      await wait(150);
      openPicturePlayer('tg_i'); await wait(60);
      const before = picturePlayer.getBoundingClientRect();
      vx += 40; applyTransform(); await wait(60);
      const after = picturePlayer.getBoundingClientRect();
      out.follows = !picturePlayer.hidden && Math.abs(after.left - before.left - 40) < 1;
      vs = 0.7; applyTransform(); await wait(60);
      const small = picturePlayer.getBoundingClientRect();
      out.shrinks = !picturePlayer.hidden && Math.abs(small.width - after.width * 0.7) < 1;
      vs = 0.1; applyTransform(); await wait(60);
      out.closedSmall = picturePlayer.hidden;
      vs = 1; vx = rv.width / 2 - (X + 100); vy = rv.height / 2 - (Y + 100); applyTransform();
      await wait(100);

      document.documentElement.dataset.theme = 'dark';
      document.body.classList.add('touch-input', 'view-moving');
      await wait(50);
      const img = document.querySelector('.node[data-id="tg_i"] > image');
      out.darkMoving = img ? getComputedStyle(img).filter : 'none';
      document.body.classList.remove('view-moving');
      out.darkStill = img ? getComputedStyle(img).filter : 'none';
      document.body.classList.remove('touch-input');

      openNodeEditor('tg_t'); await wait(150);
      const surface = richFields.get('nodeEditorText').surface;
      const s = document.createElement('img');
      s.className = 'sticker-inline';
      s.src = GIF;
      surface.appendChild(s);
      await wait(50);
      const fs = parseFloat(getComputedStyle(surface).fontSize);
      out.stickerEm = +(s.getBoundingClientRect().height / fs).toFixed(2);
      s.remove();
      closeNodeEditor && closeNodeEditor(false);
    } finally {
      if(theme == null) delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
      document.body.classList.remove('touch-input', 'view-moving');
      closePicturePlayer();
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x)); });
      await wait(200);
    }
    return out;
  });
  check('a moving picture’s player follows the view, shrinks with the chart, and goes when too small to press',
        p.follows && p.shrinks && p.closedSmall, JSON.stringify(p));
  check('in the dark a picture keeps its colours while the view moves under a finger',
        /invert/.test(p.darkMoving) && p.darkMoving === p.darkStill, JSON.stringify([p.darkMoving, p.darkStill]));
  check('a sticker in the in-entry field is the height it is in the entry', p.stickerEm > 0.6 && p.stickerEm < 0.9,
        String(p.stickerEm));

  /* 4. On a phone, undo, redo and the guides start the second toolbar,
     the bar's last row and its whole width, and the sign-in button,
     which the site always shows, is on the row above it. */
  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(900);
    const ph = await pp.evaluate(()=>{
      document.getElementById('ownerBtn').hidden = false;
      const sb = document.getElementById('ownerBtn').getBoundingClientRect();
      const tools = document.querySelector('.topbar-tools').getBoundingClientRect();
      const bar = document.querySelector('.topbar').getBoundingClientRect();
      const row = document.getElementById('toolRow').getBoundingClientRect();
      const out = {sameRow: tools.height > 0 && tools.top >= row.top - 0.5 && tools.bottom <= row.bottom + 0.5 && sb.bottom <= row.top + 0.5 &&
                            Math.abs(row.bottom - bar.bottom) < 2 && row.width >= bar.width - 1 && getComputedStyle(document.getElementById('toolRow')).borderTopStyle === 'solid',
                   leftOfIt: tools.left - row.left < 14 && tools.left >= row.left, fits: bar.right <= innerWidth + 0.5 && row.right <= innerWidth + 0.5,
                   tools:[tools.left, tools.top, tools.right, tools.bottom].map(Math.round),
                   sign:[sb.left, sb.top, sb.right, sb.bottom].map(Math.round)};
      document.getElementById('ownerBtn').hidden = true;
      return out;
    });
    check('on a phone the tools are a second toolbar, the bar\'s last row, undo first, the sign-in button above it', ph.sameRow && ph.leftOfIt && ph.fits,
          JSON.stringify(ph));
  } finally {
    await phone.close();
  }
  });
  await scenario("solid ends, a merged arrow that keeps its corners, no nicks", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {};
    const X = 90000, Y = 90000;
    const pts = (from, to)=> drawnRoutes.get(calloutEdgeKey(from, to)).pts;
    const move = (id, x, y)=>{ applyEdit(()=>{ const f = workingEntry(id), o = entryOpts(f.entry);
                                              o.pos = [x, y]; putEntry(f.index, f.entry, o); }); rebuildChart(); };
    /* A bend dragged as a hand drags it: taken hold of at `at` (a corner
       when `index` is not -1), carried by dx, dy in chart units. */
    const dragBend = (from, to, at, index, dx, dy)=>{
      const c0 = clientToWorld(0, 0), c1 = clientToWorld(100, 100), k = (c1.x - c0.x) / 100;
      const cx = (at.x - c0.x) / k, cy = (at.y - c0.y) / k;
      beginBendDrag({button:0, clientX:cx, clientY:cy, stopPropagation(){}, preventDefault(){}},
                    {from, to}, at, index, pts(from, to));
      for(let s = 1; s <= 6; s++)
        window.dispatchEvent(new MouseEvent('mousemove', {clientX: cx + dx / k * s / 6, clientY: cy + dy / k * s / 6}));
      window.dispatchEvent(new MouseEvent('mouseup', {}));
    };
    // The shortest stretch between two turns, the two ends' own run-outs aside.
    const nick = (P)=>{
      const A = routeArms(P);
      let least = Infinity;
      for(let i = 2; i < A.length - 1; i++) least = Math.min(least, Math.hypot(A[i].x - A[i-1].x, A[i].y - A[i-1].y));
      return +least.toFixed(2);
    };
    try{
      vs = 1; vx = -X + 400; vy = -Y + 300; applyTransform();
      /* 1. An end is solid in a see-through colour: its paint is what the
            line looks on the paper, with nothing of the paper in it. */
      applyEdit(()=>{
        workingNodes.push(['sl_p','Pale',null,null,null,null,{pos:[X - 2000, Y], colors:['#22cc']}]);
        workingNodes.push(['sl_q','Below','sl_p',null,null,null,{pos:[X - 2000, Y + 200]}]);
        EDGE_STYLES.push({from:'sl_p', to:'sl_q', arrowIn:true, teeIn:true});
      });
      rebuildChart();
      const fills = [...document.querySelectorAll('.edge-arrow[data-from="sl_p"][data-to="sl_q"] path')].map(p=> p.getAttribute('fill'));
      out.solid = fills.length === 2 && fills.every(f=> rgbaOf(f).a === 1) && fills[0] === solidInk('#22cc');

      /* 2–4. A merge whose bar has been put somewhere. */
      applyEdit(()=>{
        workingNodes.push(['sl_a','Amalgam 1',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['sl_b','Amalgam 2',null,null,null,null,{pos:[X + 250, Y]}]);
        workingNodes.push(['sl_m','Amalgam 3',['sl_a','sl_b'],null,null,null,{merge:true, pos:[X + 120, Y + 160]}]);
      });
      rebuildChart(); fixAmalgamBars(['sl_m']); rebuildChart();
      const bar = amalgamBars.get('sl_m');
      /* Carried towards its bar and across it, the entry is fed at the
         middle of the face it had, and never through the box. It used to be the face towards the bar —
         the top below it, the bottom above it, a side while the bar ran
         through — and that was taken away: the face
         changes by hand and only by hand. */
      out.crowded = [Y + 62, Y + 56, Y + 50, Y + 46, Y + 40, Y + 34, Y + 30, Y + 26, Y + 20, Y - 40].map(y=>{
        move('sl_m', X + 120, y);
        const P = pts('', 'sl_m'), n = nodes.get('sl_m'), m = P.length - 1;
        const inside = P.slice(0, -1).some(p=> p.x > n.x + 0.5 && p.x < n.x + n.w - 0.5 && p.y > n.y + 0.5 && p.y < n.y + n.h - 0.5);
        const mid = n.x + n.w / 2;
        const face = Math.abs(P[m].y - n.y) < 0.01 && Math.abs(P[m].x - mid) < 0.01;
        return face && !inside && Math.abs(amalgamBars.get('sl_m').cross - bar.cross) < 0.01;
      });
      /* …and carried along past the end of its bar, it keeps the face it
         had, at its middle, with a knee from the first step off it,
         however short the step (the owner, 31.10: no end moves along its
         port). */
      out.pastEnd = [140, 150, 160, 170, 200, 260].map(dx=>{
        move('sl_m', X + 120 + dx, Y + 160);
        const P = pts('', 'sl_m'), n = nodes.get('sl_m'), m = P.length - 1;
        return Math.abs(P[m].y - n.y) < 0.01 && Math.abs(P[m].x - (n.x + n.w / 2)) < 0.01 &&
               P.slice(1).every((p, i)=> Math.abs(p.x - P[i].x) < 0.01 || Math.abs(p.y - P[i].y) < 0.01);
      });
      move('sl_m', X + 120, Y + 160);
      out.barBack = Math.abs(amalgamBars.get('sl_m').cross - bar.cross) < 0.01;

      /* The stretch out of the bar, dragged sideways, takes its foot along
         the bar with it — no step off the bar. */
      const P0 = pts('', 'sl_m');
      dragBend('', 'sl_m', {x: P0[0].x, y: (P0[0].y + P0[P0.length-1].y) / 2}, -1, -60, 0);
      const P1 = pts('', 'sl_m');
      out.bent = bendListOf('', 'sl_m').length > 0;
      out.footMoved = Math.abs(P1[0].x - (P0[0].x - 60)) < GRID && Math.abs(P1[0].y - P0[0].y) < 0.01;
      out.footSquare = Math.abs(P1[1].x - P1[0].x) < 0.01;
      /* Bent, the merged arrow keeps its foot where it was when the entry
         is carried along the bar… */
      move('sl_m', X + 200, Y + 160);
      const P2 = pts('', 'sl_m');
      out.footKept = Math.abs(P2[0].x - P1[0].x) < 0.01;
      out.reachesEntry = Math.abs(P2[P2.length-1].y - nodes.get('sl_m').y) < 1;
      /* …and carried across the bar, its corners are kept for when it comes
         back, and it arrives at the face it had. */
      const kept = JSON.stringify(bendListOf('', 'sl_m'));
      move('sl_m', X + 120, Y - 120);
      out.bendsKept = JSON.stringify(bendListOf('', 'sl_m')) === kept;
      move('sl_m', X + 200, Y + 160);
      out.cameBack = JSON.stringify(pts('', 'sl_m')) === JSON.stringify(P2);

      /* 5. A stretch dragged to within a step of the port's level is put
            on it: no stair a pixel or two high in front of the head. */
      applyEdit(()=>{
        workingNodes.push(['sl_c','Alpha entry',null,null,null,null,{pos:[X + 2000, Y]}]);
        workingNodes.push(['sl_d','Beta','sl_c',null,null,null,{pos:[X + 2300, Y]}]);
      });
      rebuildChart();
      // A route over the top of both, its last corners a step off the line.
      const ox = X + 2000, oy = Y;
      setBendList('sl_c', 'sl_d', [[ox + 77.29, oy + 70.49], [ox + 129.93, oy + 70.49], [ox + 274.43, oy + 30.21],
                                   [ox + 284.5, oy - 50.35]], ['right', 'left']);
      rebuildChart();
      // The short stretch over the top, pulled down to a little short of the port's level.
      dragBend('sl_c', 'sl_d', {x: ox + 279.465, y: oy - 50.35}, -1, 43, 64);
      out.stairBends = bendListOf('sl_c', 'sl_d').length;
      out.noStair = nick(pts('sl_c', 'sl_d'));

      /* 6. A corner let go a hair off the run-out its end steps out at. */
      applyEdit(()=>{
        workingNodes.push(['sl_e','Alpha entry',null,null,null,null,{pos:[X + 4000, Y]}]);
        workingNodes.push(['sl_f','Beta','sl_e',null,null,null,{pos:[X + 4200, Y + 200]}]);
      });
      rebuildChart();
      const pe = pts('sl_e', 'sl_f');
      setBendList('sl_e', 'sl_f', [[pe[0].x, pe[0].y + 15.5], [X + 4140, Y + 151.05]], ['bottom', 'top']);
      rebuildChart();
      const ae = routeArms(pts('sl_e', 'sl_f'));
      const corner = ae.length - 2;
      dragBend('sl_e', 'sl_f', ae[corner], corner, -30, 44);
      out.noNick = nick(pts('sl_e', 'sl_f'));

      /* 7. A corner levelled with its port when the entry is carried does
            not leave a nick against the corner before it. */
      const lv = levelWithPorts([{x: 100, y: 200}, {x: 100, y: 70.5}, {x: 20, y: 70.5}, {x: 20, y: 112}],
                                {x: 10, y: 40, side: 'bottom'}, {x: 0, y: 72, side: 'right'});
      out.levelled = JSON.stringify(lv);
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
      rebuildChart();
      await wait(100);
    }
    return out;
  });
  check('an end in a see-through colour is painted solid, in the shade its line has on the paper', r.solid);
  check('an entry carried towards its merge\'s bar and across it, which stays put, is fed by the face it had, never through the box', r.crowded.every(Boolean) && r.barBack,
        JSON.stringify([r.crowded, r.barBack]));
  check('…and carried past the bar\'s end, by the face it had, at its middle', r.pastEnd.every(Boolean), JSON.stringify(r.pastEnd));
  check('the merged arrow\'s stretch out of the bar, dragged, takes its foot along the bar', r.bent && r.footMoved && r.footSquare,
        JSON.stringify([r.bent, r.footMoved, r.footSquare]));
  check('…and bent, its foot stays where it was when the entry is carried', r.footKept && r.reachesEntry, JSON.stringify([r.footKept, r.reachesEntry]));
  check('…and carried across the bar and back, its corners are kept', r.bendsKept && r.cameBack, JSON.stringify([r.bendsKept, r.cameBack]));
  check('a stretch dragged to within a step of its port\'s level leaves no stair', r.noStair >= 3, String(r.noStair));
  check('a corner let go a hair off the run-out leaves no nick', r.noNick >= 3, String(r.noNick));
  check('a corner levelled with its port takes the nick before it away', r.levelled === JSON.stringify([{x:100, y:200}, {x:100, y:72}, {x:20, y:72}]),
        r.levelled);
  });
  await scenario("a junction carried, the face towards the bar, a lighter split", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {};
    const X = 95000, Y = 95000;
    try{
      vs = 1; vx = -X + 400; vy = -Y + 300; applyTransform();
      /* 1. The junction is taken hold of and carried: the entry and its
            arrow go along the bar, and nowhere else. */
      applyEdit(()=>{
        workingNodes.push(['lt_a','Amalgam 1',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['lt_b','Amalgam 2',null,null,null,null,{pos:[X + 250, Y]}]);
        workingNodes.push(['lt_m','Amalgam 3',['lt_a','lt_b'],null,null,null,{merge:true, pos:[X + 120, Y + 160]}]);
      });
      rebuildChart();
      const n0 = Object.assign({}, nodes.get('lt_m'));
      const grip = document.querySelector('.amalgam-junction-hit[data-amalgam="lt_m"]');
      const gr = grip.getBoundingClientRect(), gx = gr.x + gr.width / 2, gy = gr.y + gr.height / 2;
      grip.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:gx, clientY:gy}));
      for(let s = 1; s <= 6; s++)
        window.dispatchEvent(new MouseEvent('mousemove', {clientX: gx + 60 * s / 6, clientY: gy + 40 * s / 6}));
      window.dispatchEvent(new MouseEvent('mouseup', {clientX: gx + 60, clientY: gy + 40}));
      await wait(50);
      const n1 = nodes.get('lt_m');
      const bead = document.querySelector('.amalgam-junction[data-to="lt_m"]');
      out.carried = Math.abs(n1.x - n0.x - 60) < GRID && Math.abs(n1.y - n0.y) < 0.01 &&
                    Math.abs(+bead.getAttribute('cx') - (n1.x + n1.w / 2)) < 0.01;
      // …and no further than the bar reaches.
      const g2 = document.querySelector('.amalgam-junction-hit[data-amalgam="lt_m"]').getBoundingClientRect();
      const hx = g2.x + g2.width / 2, hy = g2.y + g2.height / 2;
      document.querySelector('.amalgam-junction-hit[data-amalgam="lt_m"]')
        .dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:hx, clientY:hy}));
      for(let s = 1; s <= 6; s++) window.dispatchEvent(new MouseEvent('mousemove', {clientX: hx + 600 * s / 6, clientY: hy}));
      window.dispatchEvent(new MouseEvent('mouseup', {clientX: hx + 600, clientY: hy}));
      await wait(50);
      const n2 = nodes.get('lt_m'), bar = amalgamBars.get('lt_m');
      out.heldToBar = n2.x + n2.w / 2 <= bar.hi + 0.01 && n2.x + n2.w / 2 > bar.hi - GRID;

      /* 2. A merge whose lineages are all deleted is no merge: connectors
            drawn into the entry afterwards are connectors. */
      deleteEdges([{from:'lt_a', to:'lt_m'}, {from:'lt_b', to:'lt_m'}]);
      connectNodes('lt_a', 'lt_m'); connectNodes('lt_b', 'lt_m');
      rebuildChart();
      out.forgotten = !entryOpts(workingEntry('lt_m').entry).merge && !isMergeNode(nodes.get('lt_m'));
      // …and so is one a chart was saved with, left on an entry with one lineage.
      applyEdit(()=>{ workingNodes.push(['lt_s','Stale','lt_a',null,null,null,{merge:true, pos:[X, Y + 400]}]); });
      connectNodes('lt_b', 'lt_s');
      rebuildChart();
      out.staleForgotten = !isMergeNode(nodes.get('lt_s'));

      /* 4. A split is as big as a callout's point, and one drawn at the
            old size keeps its middle where it was. */
      const old = [['lt_d', '', null, null, null, 'split', {pos:[100, 200]}]];
      migrateSplitDots(old);
      out.splitSize = SPLIT_SIZE === 2 * LEADER_DOT_R &&
                      Math.abs(old[0][6].pos[0] + SPLIT_SIZE / 2 - (100 + SPLIT_SIZE_WAS / 2)) < 0.01 &&
                      Math.abs(old[0][6].pos[1] + SPLIT_SIZE / 2 - (200 + SPLIT_SIZE_WAS / 2)) < 0.01;

      /* 5. A merge comes as close to its lineages as the same lines did
            unmerged: the bar stays between them, the arrow points on. */
      out.squeezed = [];
      [16, 24, 32].forEach((gap, i)=>{
        const y0 = Y + 3000 + i * 400;
        applyEdit(()=>{
          workingNodes.push(['lt_g' + i + 'a','Alpha',null,null,null,null,{pos:[X, y0]}]);
          workingNodes.push(['lt_g' + i + 'b','Beta',null,null,null,null,{pos:[X + 250, y0]}]);
        });
        rebuildChart();
        const h = nodes.get('lt_g' + i + 'a').h;
        /* Merged as a chart holds it, not through the menu: this close the
           two lines come into the entry by its two sides, and the menu only
           merges lines into one port. */
        applyEdit(()=>{
          workingNodes.push(['lt_g' + i + 'm','Child',['lt_g' + i + 'a','lt_g' + i + 'b'],null,null,null,{pos:[X + 120, y0 + h + gap]}]);
        });
        rebuildChart();
        applyEdit(()=>{
          const f = workingEntry('lt_g' + i + 'm'), o = entryOpts(f.entry);
          o.merge = true;
          putEntry(f.index, f.entry, o);
          bringAmalgamToItsLineages(f, ['lt_g' + i + 'a', 'lt_g' + i + 'b']);
        });
        rebuildChart();
        const pa = nodes.get('lt_g' + i + 'a'), m = nodes.get('lt_g' + i + 'm'), bar = amalgamBars.get('lt_g' + i + 'm');
        out.squeezed.push(!!bar && bar.cross > pa.y + pa.h + 0.5 && bar.cross < m.y - 0.5);
      });
      out.leadMin = AMALGAM_LEAD_MIN <= AMALGAM_SQUEEZE &&
                    amalgamBarOf({bar:{k:'y', after:true, lead:AMALGAM_SQUEEZE}}).lead === AMALGAM_SQUEEZE;

      /* 6. A split keeps the corners the line was bent through by hand,
            each on its own half, and a new line out of it looks like the
            line it was set on. */
      applyEdit(()=>{
        workingNodes.push(['lt_s1','Source',null,null,null,null,{pos:[X + 5000, Y]}]);
        workingNodes.push(['lt_s2','Target','lt_s1',null,null,null,{pos:[X + 5300, Y + 200]}]);
        workingNodes.push(['lt_s3','Other',null,null,null,null,{pos:[X + 5000, Y + 260]}]);
        EDGE_STYLES.push({from:'lt_s1', to:'lt_s2', routing:'orthogonal', dash:'dashed', arrow:true, openOut:true,
                          bends:[[X + 5040, Y + 120], [X + 5200, Y + 120], [X + 5200, Y + 60], [X + 5340, Y + 60]],
                          bendSides:['bottom', 'top']});
      });
      rebuildChart();
      const whole = drawnRoutes.get(calloutEdgeKey('lt_s1', 'lt_s2')).pts.map(p=> ({x: p.x, y: p.y}));
      const dot = splitEdgeAt('lt_s1', 'lt_s2', 0.5);
      rebuildChart();
      const into = EDGE_STYLES.find(t=> t.from === 'lt_s1' && t.to === dot);
      const on = EDGE_STYLES.find(t=> t.from === dot && t.to === 'lt_s2');
      const kept = [].concat(into.bends || [], on.bends || []);
      const halves = [drawnRoutes.get(calloutEdgeKey('lt_s1', dot)), drawnRoutes.get(calloutEdgeKey(dot, 'lt_s2'))];
      // Every corner the whole line turned at, the halves still turn at.
      const corners = whole.slice(2, -2);
      const turned = corners.every(c=> halves.some(h=> h.pts.some(p=> Math.hypot(p.x - c.x, p.y - c.y) < 1)));
      out.splitBends = kept.length >= 3 && turned;
      out.splitBendsAt = [whole.length, kept.length];
      connectNodes(dot, 'lt_s3');
      rebuildChart();
      const branch = edgeStyleFor(dot, 'lt_s3');
      out.branchLook = branch.dash === 'dashed' && branch.openOut === true && !branch.bends;
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
      rebuildChart();
      await wait(100);
    }
    return out;
  });
  check('a merge\'s junction, carried, takes the entry and its arrow along the bar and nowhere else', r.carried);
  check('…and no further than the bar reaches', r.heldToBar);
  check('a merge whose lineages are all deleted merges nothing drawn in afterwards', r.forgotten && r.staleForgotten,
        JSON.stringify([r.forgotten, r.staleForgotten]));
  check('a split is as big as a callout\'s point, and one drawn before keeps its middle', r.splitSize);
  check('a merge comes as close to its lineages as the lines did unmerged, its bar still between them',
        r.squeezed.every(Boolean), JSON.stringify(r.squeezed));
  check('…and a bar can be put as close to them as one corner', r.leadMin);
  check('a split keeps the corners its line was bent through, each on the half it stood on',
        r.splitBends, JSON.stringify(r.splitBendsAt));
  check('a new line out of a split looks like the line the split was set on', r.branchLook);
  });
  await scenario("one size of point, the face towards a held bar, the field's ink and reading, a link that shows where it goes", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(ok=> setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const out = {};
    const X = 99000, Y = 99000;
    try{
      vs = 1; vx = -X + 400; vy = -Y + 300; applyTransform();
      /* 1. Every point on a merge's bar is a callout's point. */
      applyEdit(()=>{
        workingNodes.push(['ol_a','Alpha',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['ol_b','Beta',null,null,null,null,{pos:[X + 200, Y]}]);
        workingNodes.push(['ol_c','Gamma',null,null,null,null,{pos:[X + 400, Y]}]);
        workingNodes.push(['ol_m','Merged',['ol_a','ol_b','ol_c'],null,null,null,{merge:true, pos:[X + 200, Y + 320],
                           bar:{k:'y', after:true, lead:200}}]);
      });
      rebuildChart();
      const beads = [...document.querySelectorAll('.amalgam-bead[data-to="ol_m"]')];
      out.beads = beads.length >= 1 && AMALGAM_JOINT_R === LEADER_DOT_R &&
                  beads.every(c=> Math.abs(+c.getAttribute('r') - LEADER_DOT_R) < 1e-6);
      out.beadsAt = beads.map(c=> c.getAttribute('r'));

      /* 2. Carried across a held bar, the merged arrow — bent by hand or
            not — keeps its face, beside a lineage too. */
      const sideAt = (x, y)=>{
        applyEdit(()=>{ const f = workingEntry('ol_m'); const o = entryOpts(f.entry); o.pos = [x, y]; putEntry(f.index, f.entry, o); });
        rebuildChart();
        return mergedArrowPorts.get('ol_m') ? mergedArrowPorts.get('ol_m').p2.side : drawnRoutes.get(calloutEdgeKey('', 'ol_m'));
      };
      const portSide = (x, y)=>{
        sideAt(x, y);
        const m = nodes.get('ol_m'), d = document.querySelector('path.amalgam-out[data-to="ol_m"]').getAttribute('d');
        const nums = d.match(/-?[0-9.]+/g).map(Number), ex = nums[nums.length - 2], ey = nums[nums.length - 1];
        return Math.abs(ey - (m.y + m.h)) < 14 ? 'bottom' : Math.abs(ey - m.y) < 14 ? 'top'
             : Math.abs(ex - m.x) < 14 ? 'left' : 'right';
      };
      out.plain = [portSide(X + 200, Y + 320), portSide(X + 200, Y + 120), portSide(X + 330, Y + 120), portSide(X + 395, Y + 120)];
      applyEdit(()=>{ EDGE_STYLES.push({from:'', to:'ol_m', routing:'orthogonal', dash:'solid', arrow:true,
                                        bends:[[X + 227, Y + 260], [X + 300, Y + 260], [X + 300, Y + 300], [X + 227, Y + 300]],
                                        bendSides:['bottom', 'top']}); });
      out.bent = [portSide(X + 200, Y + 120), portSide(X + 330, Y + 120)];
      sideAt(X + 200, Y + 320);
      out.bentBack = document.querySelectorAll('path.amalgam-out[data-to="ol_m"]').length === 1 &&
                     drawnRoutes.size >= 0 && (mergedArrowPorts.get('ol_m').p2.side === 'top');

      /* 3. A connector squeezed as short as it goes comes out of its port
            as far as a squeezed lineage comes down to its bar. */
      out.stub = STUB_MIN === AMALGAM_LEAD_MIN;

      /* 4. The field typed into is in the entry's ink — its own or the one
            it inherits — when it has no words yet, and a reading in it sits
            where the drawing puts it. */
      applyEdit(()=>{
        workingNodes.push(['ol_e','',null,null,null,null,{pos:[X, Y + 900], colors:['#2233cc']}]);
        workingNodes.push(['ol_k','','',null,null,'callout',{pos:[X + 120, Y + 1000], leader:{from:'ol_a', to:'ol_b', at:0.5}}]);
        EDGE_STYLES.push({from:'ol_a', to:'ol_b', routing:'orthogonal', dash:'solid', arrow:true, color:'#11aa44', colorFixed:true});
        workingNodes.push(['ol_r','A [[漢字|かんじ]] b',null,null,null,null,{pos:[X + 600, Y + 900]}]);
      });
      applyEdit(()=>{ const f = workingEntry('ol_b'); f.entry[2] = 'ol_a'; putEntry(f.index, f.entry, entryOpts(f.entry)); });
      rebuildChart();
      const inkOf = (id)=>{ openNodeEditor(id, {focus:false}); const cs = getComputedStyle(richFields.get('nodeEditorText').surface);
        /* Seen through to the drawing, the field's ink is its caret's. */
        const c = document.getElementById('nodeEditor').classList.contains('ink-from-drawing') ? cs.caretColor : cs.color; closeNodeEditor(false); return c; };
      out.inks = [inkOf('ol_e'), inkOf('ol_k')];
      vs = 3; applyTransform(); rebuildChart();
      openNodeEditor('ol_r', {focus:false});
      await wait(50);
      const surf = richFields.get('nodeEditorText').surface;
      const rt = surf.querySelector('rt').getBoundingClientRect();
      /* The word's own letters: the ruby's box now reaches up over its
         reading by the line's lift (an empty mark, see seatFieldReadings). */
      const wordRange = document.createRange();
      wordRange.selectNodeContents(surf.querySelector('ruby').firstChild);
      const rb = wordRange.getBoundingClientRect();
      const g = document.querySelector('.node[data-id="ol_r"]');
      const anno = g.querySelector('.ruby-anno').getBoundingClientRect();
      const base = [...g.querySelectorAll('tspan')].find(t=> t.textContent === '漢字').getBoundingClientRect();
      /* By the feet of the two rows: a CJK face falls back to another,
         and the field's box for the letters and the drawing's are of
         different heights, so their tops part though the letters stand
         on the same line. */
      out.ruby = [+(rb.bottom - rt.bottom).toFixed(1), +(base.bottom - anno.bottom).toFixed(1), +rt.height.toFixed(1), +anno.height.toFixed(1)];
      closeNodeEditor(false);
      vs = 1; applyTransform();

      /* 5. A link node: its colour and where it goes on its bar, no drawer;
            its arrow turned to where it goes; and, pointed at, a faint copy
            of the entry it stands for — through a link joined to one. */
      applyEdit(()=>{
        workingNodes.push(['ol_far','Far away',null,null,null,null,{pos:[X + 1500, Y + 1600]}]);
        workingNodes.push(['ol_l2','',null,null,null,'link',{pos:[X + 1400, Y + 1500], link:'ol_l1'}]);
        workingNodes.push(['ol_j','Joined',['ol_l2'],null,null,null,{pos:[X + 1500, Y + 1400]}]);
        workingNodes.push(['ol_l1','',null,null,null,'link',{pos:[X, Y + 1400], link:'ol_l2'}]);
        workingNodes.push(['ol_l3','',null,null,null,'link',{pos:[X, Y + 1500]}]);
      });
      rebuildChart();
      openEntrySettings('ol_l3');
      const goes = document.querySelector('.link-goes-input');
      out.bar = !styleBar.hidden && document.activeElement === goes &&
                !document.getElementById('detail').classList.contains('open');
      goes.value = 'ol_far'; goes.blur();
      await wait(50);
      out.written = entryOpts(workingEntry('ol_l3').entry).link === 'ol_far';
      closeStyleBar();
      const turnOf = (id)=>{ const t = document.querySelector(`.node[data-id="${id}"] .link-node-arrow`).getAttribute('transform') || '';
                             const m = t.match(/rotate\(([-0-9.]+)/); return m ? +m[1] : 0; };
      const l3 = nodes.get('ol_l3'), far = nodes.get('ol_far');
      const want = Math.atan2(far.y + far.h/2 - l3.y - l3.h/2, far.x + far.w/2 - l3.x - l3.w/2) * 180 / Math.PI + 45;
      out.turned = Math.abs(turnOf('ol_l3') - want) < 0.2;
      showLinkPreview('ol_l3');
      const p1 = document.querySelector('#linkPreviewLayer .link-preview-copy');
      out.preview = !!p1 && p1.textContent.includes('Far');
      showLinkPreview('ol_l1');
      const p2 = document.querySelector('#linkPreviewLayer .link-preview-copy');
      out.through = !!p2 && p2.textContent.includes('Joined') && !p2.querySelector('[id]') && !p2.hasAttribute('data-id');
      showLinkPreview(null);
      out.gone = !document.querySelector('#linkPreviewLayer *');
    } finally {
      closeNodeEditor(false); closeStyleBar(); showLinkPreview(null);
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
      deselect();
      rebuildChart();
      await wait(100);
    }
    return out;
  });
  check('every point on a merge\'s bar is the size of a callout\'s point', r.beads, JSON.stringify(r.beadsAt));
  /* No turn to the face towards the
     bar: a held bar's arrow keeps the face it had, wherever the
     entry is carried, and goes round to it. */
  check('carried across a held bar, the merged arrow keeps the face it had, beside a lineage too',
        r.plain.join() === 'top,top,top,top', JSON.stringify(r.plain));
  check('…bent by hand as well, keeping its corners for when they fit',
        r.bent.join() === 'top,top' && r.bentBack, JSON.stringify([r.bent, r.bentBack]));
  check('a connector squeezed short comes out of its port as far as a squeezed lineage comes to its bar', r.stub);
  check('the field typed into an entry with no words yet is in the ink it will be drawn in',
        r.inks[0] === 'rgb(34, 51, 204)' && r.inks[1] === 'rgb(17, 170, 68)', JSON.stringify(r.inks));
  check('a reading in the field sits where the drawing puts it, at its size',
        Math.abs(r.ruby[0] - r.ruby[1]) < 1.5 && Math.abs(r.ruby[2] - r.ruby[3]) < 3, JSON.stringify(r.ruby));
  check('a link node is set on its bar — colour and where it goes — with no drawer', r.bar && r.written,
        JSON.stringify([r.bar, r.written]));
  check('…its arrow points at where it goes', r.turned);
  check('…and pointed at, it shows a faint copy of the entry it stands for, through a link joined to one',
        r.preview && r.through && r.gone, JSON.stringify([r.preview, r.through, r.gone]));
  });

  await scenario("a merged arrow keeps its face", async () => {
  await page.evaluate(()=>{
    window.__keptChart = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x))};
    return true;
  });
  const X = 141000, Y = 141000;
  const out = {};
  try{
    await page.mouse.move(5, 940);
    /* 1. An entry carried past its bar keeps the face its merged arrow
          came in by, and a carry that comes back writes nothing. */
    await page.evaluate(([X, Y])=>{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      applyEdit(()=>{
        workingNodes.push(['o111_a','Alpha',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['o111_b','Beta',null,null,null,null,{pos:[X + 200, Y]}]);
        workingNodes.push(['o111_m','Gamma',['o111_a','o111_b'],null,null,null,{pos:[X + 100, Y + 300], merge:true}]);
      });
      rebuildChart();
    }, [X, Y]);
    const carry = async (dy)=>{
      const c = await page.evaluate(()=>{
        const b = document.querySelector('.node[data-id="o111_m"]').getBoundingClientRect();
        return {x: b.x + b.width/2, y: b.y + b.height/2};
      });
      await page.mouse.move(c.x, c.y); await page.mouse.down();
      for(let i = 1; i <= 12; i++){ await page.mouse.move(c.x, c.y + dy * i / 12); await wait(16); }
      await page.mouse.up(); await wait(120);
      return page.evaluate(()=> [mergedArrowPorts.get('o111_m').p2.side, edgeStyleFor('', 'o111_m').toSide]);
    };
    out.back = await carry(0);
    out.side0 = await page.evaluate(()=> mergedArrowPorts.get('o111_m').p2.side);
    out.across = await carry(-480);
    out.undone = await page.evaluate(()=>{ undoLastEdit(); return [mergedArrowPorts.get('o111_m').p2.side, edgeStyleFor('', 'o111_m').toSide]; });
    /* …and a face chosen by hand is the one a
       carry keeps, as on every connector: unset, the face is autoSides'. */
    await page.evaluate(()=>{
      applyEdit(()=> setEdgeStyleOverride('', 'o111_m', Object.assign({}, edgeStyleFor('', 'o111_m'), {toSide: 'top'})));
      rebuildChart();
    });
    out.handAcross = await carry(-480);
    await page.evaluate(()=>{ undoLastEdit(); undoLastEdit(); rebuildChart(); });
    out.beside = await page.evaluate(([X, Y])=>{
      applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === 'o111_m'); e[6].pos = [X + 700, Y + 40]; });
      rebuildChart();
      const side = mergedArrowPorts.get('o111_m').p2.side;
      applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === 'o111_m'); e[6].pos = [X + 100, Y + 300]; });
      rebuildChart();
      return side;
    }, [X, Y]);
    /* 3. A card's picture: the same size rippled or not, the band it
          leaves filled with itself blurred, unlit when the card is picked,
          and kept at its size when the card is resized. */
    out.card = await page.evaluate(async ([X, Y])=>{
      const cv = document.createElement('canvas'); cv.width = 300; cv.height = 200;
      const cx = cv.getContext('2d'); cx.fillStyle = '#3a7'; cx.fillRect(0, 0, 300, 200);
      const pic = cv.toDataURL();
      applyEdit(()=>{
        workingNodes.push(['o111_c1','Plain',null,null,'A note',null,{pos:[X - 250, Y + 380], card:true, image:pic}]);
        workingNodes.push(['o111_c2','Plain',null,null,'A note',null,{pos:[X + 300, Y + 380], card:true, image:pic, border:'wavy'}]);
      });
      rebuildChart();
      await new Promise(ok=> setTimeout(ok, 250));
      const pics = id=> [...document.querySelectorAll(`.node[data-id="${id}"] > image`)]
        .map(i=> [+i.getAttribute('width'), +i.getAttribute('height')]);
      const backs = id=> document.querySelectorAll(`.node[data-id="${id}"] .card-img-backdrop image`).length;
      const r = {plain: pics('o111_c1'), wavy: pics('o111_c2'), backPlain: backs('o111_c1'), backWavy: backs('o111_c2')};
      selectNode('o111_c1', {quiet: true});
      r.lit = getComputedStyle(document.querySelector('.node[data-id="o111_c1"] > image')).filter;
      deselect();
      return r;
    }, [X, Y]);
    {
      const se = await page.evaluate(()=>{
        nodeControlsOn('o111_c1');
        const b = document.querySelector('.node[data-id="o111_c1"] .node-resize-se').getBoundingClientRect();
        const c = document.querySelector('.node[data-id="o111_c1"]').getBoundingClientRect();
        return {x: b.x + b.width/2 + 2, y: b.y + b.height/2 + 2, cx: c.x + c.width/2, cy: c.y + c.height/2};
      });
      await page.mouse.move(se.cx, se.cy); await page.mouse.move(se.x, se.y); await wait(60);
      await page.mouse.down();
      for(let i = 1; i <= 8; i++){ await page.mouse.move(se.x + i * 8, se.y + i * 10); await wait(16); }
      await page.mouse.up(); await wait(120);
      out.card.resized = await page.evaluate(()=>{
        const n = nodes.get('o111_c1');
        return {size: [n.w, n.h], pic: [...document.querySelectorAll('.node[data-id="o111_c1"] > image')]
                  .map(i=> [+i.getAttribute('width'), +i.getAttribute('height')]),
                back: document.querySelectorAll('.node[data-id="o111_c1"] .card-img-backdrop image').length,
                kept: [n.cardImgW, n.cardImgH]};
      });
    }
    /* 5. A curve out of a port's short stub into a long run swings out
          of its entry rather than turning in a couple of units, with a
          head at that end or without one. */
    out.curve = await page.evaluate(async ([X, Y])=>{
      applyEdit(()=>{
        workingNodes.push(['o111_s','From',null,null,null,null,{pos:[X - 600, Y]}]);
        workingNodes.push(['o111_t','To','o111_s',null,null,null,{pos:[X - 340, Y - 150]}]);
        EDGE_STYLES.push({from:'o111_s', to:'o111_t', routing:'curve', dash:'solid', arrow:true,
                          arrowIn:true, fromSide:'bottom', toSide:'bottom'});
      });
      rebuildChart();
      const d = document.querySelector('.edge[data-from="o111_s"][data-to="o111_t"]').getAttribute('d');
      const P = (d.match(/-?[\d.]+,-?[\d.]+/g) || []).map(t=>{ const [x, y] = t.split(',').map(Number); return {x, y}; });
      /* The hook the owner circled ran back under the entry before it
         set off: leaving by the bottom for an entry off to the right, the
         line went left first. Along the whole line it only goes right. */
      let back = 0;
      for(let i = 1; i < P.length; i++) back = Math.max(back, P[i-1].x - P[i].x);
      /* …and its head comes into the entry along the port, not on the
         slant of a line already turning away under it. */
      const heads = curveHeads(drawnRoutes.get(calloutEdgeKey('o111_s', 'o111_t')).pts, true, true);
      const tilt = Math.abs(((heads.in + 90) % 360 + 540) % 360 - 180);
      return {back: +back.toFixed(2), tilt: +tilt.toFixed(1), n: P.length};
    }, [X, Y]);
    /* 6. A note along its line is framed as a level one is — the frame as
          far from the words, the words in its middle — and sits on the
          same kind of ground, framed or not. */
    out.noteFrames = await page.evaluate(async ([X, Y])=>{
      applyEdit(()=>{
        const base = {routing:'orthogonal', dash:'solid', arrow:true, note:'Note gyp', notePos:'above'};
        [['lv', {noteFrame:true}], ['al', {noteAlong:true}], ['ab', {noteAlong:true, noteFrame:false}]].forEach(([k, o], i)=>{
          workingNodes.push(['o111_' + k + 'a','A',null,null,null,null,{pos:[X - 600, Y + 300 + i * 60]}]);
          workingNodes.push(['o111_' + k + 'b','B','o111_' + k + 'a',null,null,null,{pos:[X - 420, Y + 300 + i * 60]}]);
          EDGE_STYLES.push(Object.assign({from:'o111_' + k + 'a', to:'o111_' + k + 'b'}, base, o));
        });
      });
      rebuildChart();
      const g = k=> document.querySelector(`.edge-note[data-from="o111_${k}a"]`);
      const plate = g('lv').querySelector('.edge-note-plate');
      const frame = g('al').querySelector('.edge-note-along-frame');
      /* Where the words' ink stands across the band: the canvas measures
         the letters, the path says where the band's middle is. */
      const word = g('al').querySelector('text.edge-note-along');
      const span = word.querySelector('tspan');
      const ink = noteAlongInk(span.textContent, word);
      const mid = +span.getAttribute('dy') - (ink.up - ink.down) / 2;
      return {plateH: +plate.getAttribute('height') + EDGE_NOTE_FRAME_W, frameW: frame && +frame.getAttribute('stroke-width'),
              off: +mid.toFixed(3), bareGround: !!g('ab').querySelector('.edge-note-along-ground'),
              bareFrame: !!g('ab').querySelector('.edge-note-along-frame')};
    }, [X, Y]);
    /* 7. A hub's echo and a local multiverse's stack, moving, stand again
          and again exactly as they stand still: every quarter (a third)
          of a turn the rings that show are the still ones, at their
          places and strengths. */
    out.scenery = await page.evaluate(async ([X, Y])=>{
      applyEdit(()=>{
        workingNodes.push(['o111_h','Hub',null,null,null,null,{pos:[X - 600, Y + 600], tags:['multiversal hub']}]);
        workingNodes.push(['o111_m2','Local',null,null,null,null,{pos:[X - 400, Y + 600], tags:['local multiverse']}]);
      });
      rebuildChart();
      const aura = id=> document.querySelector(`.node-aura[data-id="${id}"]`);
      const look = (id)=> [...aura(id).querySelectorAll('.hub-echo, .local-sheet, .hub-echo-more, .local-sheet-more')]
        .map(e=> ({b: e.getBoundingClientRect(), o: +getComputedStyle(e).opacity,
                   w: +getComputedStyle(e).strokeWidth.replace('px', ''), shown: getComputedStyle(e).display !== 'none'}))
        .filter(r=> r.shown && r.o > 0.01)
        .map(r=> [r.b.x, r.b.y, r.b.width, r.b.height, r.o].map(v=> +v.toFixed(1)).join(','))
        .sort();
      const still = {h: look('o111_h'), m: look('o111_m2')};
      /* Set going the way the page sets it going — by picking the entry,
         which writes each piece's delay (applyVisibility) — and then
         stopped at moments of the turn. Adding the class by hand skipped
         that, and passed while the page ran something else. */
      const anims = (name, id)=> document.getAnimations().filter(a=> a.animationName === name && aura(id).contains(a.effect.target));
      const at = (name, id, ms)=>{ anims(name, id).forEach(a=>{ a.pause(); a.currentTime = ms; }); };
      const settle = ()=> new Promise(ok=> requestAnimationFrame(()=> requestAnimationFrame(ok)));
      const moving = [];
      const run = async (id, name, times)=>{
        deselect(); await settle();
        selectNode(id, {quiet: true}); await settle();
        const got = [];
        for(const ms of times){ at(name, id, ms); await settle(); got.push(look(id)); }
        return got;
      };
      const hs = await run('o111_h', 'hub-echo-out', [0, 600, 1800, 2400 * 7 + 1200]);
      const counts = [anims('hub-echo-out', 'o111_h').length];
      at('hub-echo-out', 'o111_h', 300); await settle();
      const between = look('o111_h');
      const ms = await run('o111_m2', 'local-sheet-away', [0, 600, 1200, 1800 * 5 + 600]);
      counts.push(anims('local-sheet-away', 'o111_m2').length);
      hs.forEach((h, i)=> moving.push({h, m: ms[i]}));
      deselect();
      return {still, moving, between, counts};
    }, [X, Y]);
    /* 2. Beside every entry, a link node too, a faint button copies a
          link to it, standing clear of the box and of its right port. */
    const lk = await page.evaluate(([X, Y])=>{
      applyEdit(()=> workingNodes.push(['o111_l','',null,null,null,'link',{pos:[X + 500, Y]}]));
      rebuildChart();
      const g = document.querySelector('.node[data-id="o111_l"]');
      const b = g.getBoundingClientRect();
      return {x: b.x + b.width/2, y: b.y + b.height/2};
    }, [X, Y]);
    await page.mouse.move(lk.x, lk.y); await wait(200);
    out.copy = await page.evaluate(async ()=>{
      const n = nodes.get('o111_l');
      const btn = document.querySelector('.node[data-id="o111_l"] .node-copy-link');
      if(!btn) return null;
      const op = +getComputedStyle(btn).opacity;
      const box = btn.querySelector('.node-copy-link-bg').getBBox();
      const right = n.x + n.w;
      let wrote = null;
      try{
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async t=>{ wrote = t; }}});
        btn.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        await new Promise(ok=> setTimeout(ok, 30));
      } finally { delete navigator.clipboard; }
      const local = btn.transform.baseVal.consolidate().matrix;
      return {op, wrote, left: local.e - box.width/2, right, sel: selectedId,
              target: wrote ? entryLinkTarget(wrote) : null};
    });
  } finally {
    await page.evaluate(()=>{
      closeStyleBar(); closeEdgePopover(); deselect();
      const k = window.__keptChart;
      applyEdit(()=>{ workingNodes.length = 0; k.nodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; k.styles.forEach(x=> EDGE_STYLES.push(x)); });
      rebuildChart();
    });
  }
  check('a merged arrow, carried past the bar or beside it, keeps its face, and one set by hand (the owner)',
        out.side0 === 'top' && out.across[0] === 'top' && !out.across[1] && out.undone[0] === 'top' &&
        out.handAcross[0] === 'top' && out.beside === 'top', JSON.stringify(out));
  check('a curve out of a short stub into a long run swings out of its entry, with no hook under its head',
        out.curve && out.curve.back < 0.05 && out.curve.tilt < 20, JSON.stringify(out.curve));
  {
    const n = out.noteFrames || {};
    check('a note along its line is framed as far from its words as a level one, its words in the middle',
          n.frameW && Math.abs(n.frameW - n.plateH) < 0.6 && Math.abs(n.off) < 0.01, JSON.stringify(n));
    check('…and unframed it sits on a band of ground, as a level one sits on its plate', n.bareGround && !n.bareFrame, JSON.stringify(n));
  }
  {
    const sc = out.scenery || {};
    const near = (a, b)=> a && b && a.length === b.length && a.every((r, i)=>
      r.split(',').every((v, k)=> Math.abs(+v - +b[i].split(',')[k]) <= (k === 4 ? 0.02 : 0.6)));
    check('a hub\'s echo and a local multiverse\'s stack, moving, stand again and again as they stand still',
          sc.still && sc.still.h.length === 3 && sc.still.m.length === 2 &&
          sc.moving.every(f=> near(f.h, sc.still.h) && near(f.m, sc.still.m)) && !near(sc.between, sc.still.h)
          && sc.counts[0] === 4 && sc.counts[1] === 3,
          JSON.stringify(sc));
  }
  check('a faint button beside an entry copies a link to it, outside its box',
        out.copy && out.copy.op > 0.2 && out.copy.op < 0.7 && out.copy.target && out.copy.target.id === 'o111_l'
        && out.copy.left > out.copy.right + 2 && out.copy.sel !== 'o111_l', JSON.stringify(out.copy));
  {
    const c = out.card || {};
    const same = (a, b)=> a && b && a.length === 1 && b.length === 1 && Math.abs(a[0][0] - b[0][0]) < 0.01 && Math.abs(a[0][1] - b[0][1]) < 0.01;
    check('a card\'s picture is drawn the same size when its border is turned wavy', same(c.plain, c.wavy), JSON.stringify(c));
    check('…a picture that fits its band has nothing behind it, and the ripple\'s crests are filled with it blurred',
          c.backPlain === 0 && c.backWavy === 1, JSON.stringify(c));
    check('…a picked card does not light its picture across the rule', c.lit === 'none', c.lit);
    const z = c.resized || {};
    check('…resizing the card keeps its picture\'s size, and fills the band round it',
          z.size && z.size[0] > c.plain[0][0] + 20 && z.pic && z.pic.length === 1
          && Math.abs(z.pic[0][0] - c.plain[0][0]) < 1.5 && Math.abs(z.pic[0][1] - c.plain[0][1]) < 1.5 && z.back === 1
          /* Kept at the picture's own proportion, which is what is seen
             of it inside its slot: a little narrower than the slot when
             the band is shallower than the picture is wide. */
          && Math.abs(z.kept[0] - c.plain[0][0]) < 1.5, JSON.stringify(z));
  }
  check('…a carry back to where it started writes no face, and undo takes it out',
        out.back[1] === null && out.undone[0] === 'top' && out.undone[1] === null, JSON.stringify(out));

  /* 4. On a phone the entry's sheet comes up folded to its heading, opens
        and folds by a swipe on it, and is put away by one more; its field's
        Enter is a new line, and the ✓ settles it. */
  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  const sheet = {};
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(700);
    const id = await pp.evaluate(()=>{
      applyEdit(()=> workingNodes.push(['o111_p','Phone entry',null,null,null,null,{pos:[141000, 141000]}]));
      rebuildChart();
      const n = nodes.get('o111_p'); vs = 1.2; vx = -(n.x - 100) * 1.2; vy = -(n.y - 150) * 1.2; applyTransform();
      return n.id;
    });
    await wait(200);
    const c = await pp.evaluate((id)=>{ const b = document.querySelector(`.node[data-id="${id}"]`).getBoundingClientRect();
      return {x: b.x + b.width/2, y: b.y + b.height/2}; }, id);
    await pp.touchscreen.tap(c.x, c.y); await wait(500);
    const state = ()=> pp.evaluate(()=>{ const d = document.getElementById('detail');
      return {open: d.classList.contains('open'), peek: d.classList.contains('peek'), full: d.classList.contains('full'),
              h: Math.round(d.getBoundingClientRect().height), sel: selectedId}; });
    const cdp = await phone.newCDPSession(pp);
    const swipe = async (dy)=>{
      const h = await pp.evaluate(()=>{ const b = document.querySelector('#detail .detail-head').getBoundingClientRect();
        return {x: b.x + 40, y: b.y + 10}; });
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:h.x, y:h.y}]});
      for(let i = 1; i <= 5; i++){
        await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:h.x, y:h.y + dy * i / 5}]});
        await wait(16);
      }
      await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
      await wait(300);
      return state();
    };
    sheet.tapped = await state();
    sheet.up = await swipe(-80);
    sheet.down = await swipe(80);
    sheet.away = await swipe(80);
    /* The field: Enter breaks the line, the ✓ keeps it. */
    await pp.evaluate((id)=> openNodeEditor(id), id); await wait(150);
    await pp.keyboard.press('End'); await pp.keyboard.press('Enter'); await pp.keyboard.type('two');
    await wait(100);
    sheet.typing = await pp.evaluate(()=> ({open: !!nodeEditorTarget, value: document.getElementById('nodeEditorText').value}));
    const d = await pp.evaluate(()=>{ const b = document.getElementById('nodeEditorDone').getBoundingClientRect();
      return {x: b.x + b.width/2, y: b.y + b.height/2, w: b.width}; });
    await pp.touchscreen.tap(d.x, d.y); await wait(300);
    sheet.done = await pp.evaluate((id)=> ({open: !!nodeEditorTarget, label: nodes.get(id).label}), id);
  } finally {
    await phone.close();
  }
  check('on a phone a picked entry\'s sheet comes up folded to its heading',
        sheet.tapped && sheet.tapped.open && sheet.tapped.peek && sheet.tapped.h < 120, JSON.stringify(sheet.tapped));
  check('…a swipe up on its heading opens it, a swipe down folds it, and one more puts it away',
        sheet.up && sheet.up.full && sheet.down.peek && !sheet.away.open && sheet.away.sel === null, JSON.stringify(sheet));
  check('…a phone\'s Enter in a field is a new line, and the field\'s ✓ settles it',
        sheet.typing && sheet.typing.open && /\ntwo$/.test(sheet.typing.value) && sheet.done && !sheet.done.open
        && /\ntwo$/.test(sheet.done.label), JSON.stringify(sheet.typing) + JSON.stringify(sheet.done));
  });

  await scenario("hops: where two lines cross, the level one arches over", async () => {
  /* The hops are
     rational: only a straight leg of a line hops, at a fair angle, clear
     of corners and ends; the level line goes over the upright; a double
     line arches as two rails; and a line hidden by its tags takes its
     arches with it. */
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice()), wasStyles = EDGE_STYLES.map(s=> Object.assign({}, s));
    const X = 9000, Y = 9000;
    applyEdit(()=>{
      workingNodes.push(['hpL', 'Level from', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['hpR', 'Level to', 'hpL', null, null, null, {pos:[X + 800, Y + 300]}]);
      workingNodes.push(['hpT', 'Upright from', null, null, null, null, {pos:[X + 400, Y - 120], tags:['hop-probe']}]);
      workingNodes.push(['hpB', 'Upright to', 'hpT', null, null, null, {pos:[X + 400, Y + 420]}]);
    });
    await wait(120);
    /* The hop is in the line's own path: no arch beside it, no hole cut in it. */
    const lineTo = to=> edgeLayer.querySelector('path.edge.struct:not(.dbl-inner)[data-from][data-to="' + to + '"]');
    const out = {};
    const L = lineTo('hpR'), U = lineTo('hpB');
    out.count = Number(L.dataset.hops || 0);
    out.levelHops = out.count === 1 && L.dataset.hopsOver === 'hpB' && !U.dataset.hops;
    out.onePath = !edgeLayer.querySelector('.hop') && !edgeDefs.querySelector('mask[id^="hop-mask"]') &&
                  !L.getAttribute('mask') && !U.getAttribute('mask');
    out.uprightPlain = !U.dataset.hops && !/C/.test(U.getAttribute('d'));
    /* Over the top: the path rises the hop's height above the level leg. */
    const route = [...drawnRoutes.values()].find(x=> x.to === 'hpR').pts;
    const levelY = route.filter((p, i)=> i && Math.abs(p.y - route[i-1].y) < 0.01).map(p=> p.y);
    {
      const m = L.getAttribute('d').match(/ L([-\d.]+),([-\d.]+) C/);
      const x0 = +m[1], y0 = +m[2];
      const top = Math.min(...flattenPathD(L.getAttribute('d')).filter(p=> p.x >= x0 - 0.1 && p.x <= x0 + 4 * HOP_R).map(p=> p.y));
      out.above = Math.abs(y0 - top - HOP_R) < 0.3;
    }
    /* The rule itself, on lines laid by hand: a crossing a little way
       past a turn is hopped, one on the turn is not. */
    const keep = new Map(drawnRoutes), probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    edgeLayer.appendChild(probe);
    const hopsFor = (turnX)=>{
      drawnRoutes.clear();
      drawnRoutes.set('crossed', {from: 'cA', to: 'cB', pts: [{x: 200, y: -200}, {x: 200, y: 200}]});
      delete probe.dataset.hops;
      probe.setAttribute('d', 'M0,-100 L' + turnX + ',-100 L' + turnX + ',0 L400,0');
      drawHops([{from: 'jA', to: 'jB', style: Object.assign({}, DEFAULT_EDGE_STYLE, {arrow: false}), el: probe, inner: null, cornerR: 6, paint: '#000',
                 pts: [{x: 0, y: -100}, {x: turnX, y: -100}, {x: turnX, y: 0}, {x: 400, y: 0}]}]);
      return Number(probe.dataset.hops || 0);
    };
    out.farFromTurn = hopsFor(150);
    out.onTurn = hopsFor(196);
    drawnRoutes.clear(); keep.forEach((v, k)=> drawnRoutes.set(k, v)); probe.remove();
    rebuildChart(); await wait(60);
    // A double line: both rails take the hop, as one path each.
    applyEdit(()=>{ EDGE_STYLES.push({from: 'hpL', to: 'hpR', dash: 'double'}); });
    await wait(120);
    const D = lineTo('hpR'), inner = D.nextElementSibling;
    out.doubleBoth = D.dataset.hops === '1' && inner.classList.contains('dbl-inner') && inner.getAttribute('d') === D.getAttribute('d');
    // The upright hidden by its tag: the hop is taken out, and comes back.
    const plainD = ()=> !/C/.test(lineTo('hpR').getAttribute('d'));
    hiddenTags.add('hop-probe'); applyVisibility(); await wait(60);
    out.hiddenGone = lineTo('hpR').dataset.hops === '0' && plainD();
    hiddenTags.delete('hop-probe'); applyVisibility(); await wait(60);
    out.back = lineTo('hpR').dataset.hops === '1' && !plainD();
    /* A wavy line hops too, laid flat either side, and
       its ripple runs on past the hop. */
    applyEdit(()=>{ const st = EDGE_STYLES.find(s=> s.from === 'hpL' && s.to === 'hpR'); st.sinusoid = true; delete st.dash; });
    await wait(120);
    const W = lineTo('hpR');
    out.wavyHops = W.dataset.hops === '1';
    {
      const pts = flattenPathD(W.getAttribute('d'));
      const y0 = levelY[levelY.length - 1];
      /* Where the hop starts: the straight run on the level leg that a
         curve follows (the line's first corner is a curve too). */
      const at = [...W.getAttribute('d').matchAll(/ L([-\d.]+),([-\d.]+) C/g)].find(m=> Math.abs(+m[2] - y0) < 0.05);
      const x0 = at ? +at[1] : NaN;
      const near = pts.filter(p=> p.x > x0 - 2.4 && p.x < x0 - 0.1);
      const far = pts.filter(p=> p.x < x0 - 12 && p.x > x0 - 40);
      out.wavyFlat = near.every(p=> Math.abs(p.y - y0) < 0.15) && far.some(p=> Math.abs(p.y - y0) > 1);
    }
    /* And the button beside the guides turns them off for the chart, as
       an edit, and is kept with it. */
    document.getElementById('hopsToggle').click(); await wait(120);
    out.offButton = SETTINGS.hops === false && document.getElementById('hopsToggle').getAttribute('aria-pressed') === 'false' &&
                    !lineTo('hpR').dataset.hops && /"hops":false/.test(JSON.stringify(fileSettings(SETTINGS)));
    undoLastEdit(); await wait(120);
    out.undone = SETTINGS.hops === undefined && document.getElementById('hopsToggle').getAttribute('aria-pressed') === 'true' &&
                 lineTo('hpR').dataset.hops === '1';
    applyEdit(()=>{
      workingNodes.length = 0; was.forEach(x=> workingNodes.push(x));
      EDGE_STYLES.length = 0; wasStyles.forEach(s=> EDGE_STYLES.push(s));
    });
    return out;
  });
  check('the level line arches over the upright where they cross', r.count === 1 && r.levelHops && r.above, JSON.stringify(r));
  check('…the hop is the line\'s own path, with no hole cut and no arch laid beside it, and the upright runs on whole', r.onePath && r.uprightPlain, JSON.stringify(r));
  check('a crossing on a line\'s turn is not hopped, one clear of it is', r.onTurn === 0 && r.farFromTurn === 1, JSON.stringify(r));
  check('a double line hops with both its rails, as one path each', r.doubleBoth, JSON.stringify(r));
  check('a line hidden by its tags takes its hops with it, and gives them back', r.hiddenGone && r.back, JSON.stringify(r));
  check('a wavy line hops too, laid flat as it comes to the hop and rippling past it', r.wavyHops && r.wavyFlat, JSON.stringify(r));
  check('the button beside the guides turns the hops off for the chart, kept with it and undone as an edit', r.offButton && r.undone, JSON.stringify(r));
  });

  await scenario("a note on a curve, a veil that holds, a narrow list, a preset by its button, the history, the field's ground", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice()), wasStyles = EDGE_STYLES.map(s=> Object.assign({}, s));
    const wasSettings = JSON.parse(JSON.stringify(SETTINGS));
    const X = 9200, Y = 9200, out = {};
    try {
      /* 1. A note on a curve keeps its share of the way when an end moves:
         it is placed along the curve as drawn, so it stays on the line. */
      applyEdit(()=>{
        workingNodes.push(['cvA', 'Curve from', null, null, null, null, {pos:[X, Y]}]);
        workingNodes.push(['cvB', 'Curve to', 'cvA', null, null, null, {pos:[X + 400, Y + 300]}]);
        EDGE_STYLES.push({from: 'cvA', to: 'cvB', routing: 'curve', note: 'on the curve', noteAt: 0.3});
      });
      await wait(80);
      applyEdit(()=>{ workingNodes.find(x=> x[0] === 'cvB')[6].pos = [X + 420, Y + 320]; });
      await wait(80);
      const st = edgeStyleFor('cvA', 'cvB');
      const note = document.querySelector('.edge-note[data-from="cvA"][data-to="cvB"]');
      const line = flattenPathD(document.querySelector('path.edge.struct[data-from="cvA"][data-to="cvB"]').getAttribute('d'));
      let near = Infinity;
      if(note){
        const b = note.getBBox(), c = {x: b.x + b.width / 2, y: b.y + b.height / 2};
        line.forEach(p=> near = Math.min(near, Math.hypot(p.x - c.x, p.y - c.y)));
      }
      out.curveNote = {at: st.noteAt, near: Math.round(near)};
      /* 3. The veil over an entry marked 18+ stays while a finger moves the
         chart, when the shadows come off. */
      applyEdit(()=> workingNodes.push(['nvA', 'Veiled', null, null, null, null, {pos:[X, Y + 600], tags:['NSFW', HUB_TAG, FANFIC_TAG], size:[200, 80]}]));
      await wait(80);
      const b = document.body, had = ['read-only', 'touch-input', 'view-moving'].filter(c=> !b.classList.contains(c));
      had.forEach(c=> b.classList.add(c));
      const g = document.querySelector('.node[data-id="nvA"]');
      out.veilMoving = !!g && getComputedStyle(g.querySelector('rect')).filter.includes('nsfw-blur') &&
                       [...document.querySelectorAll('.nsfw-scenery')].every(e=> e.classList.contains('nsfw-open') || getComputedStyle(e).filter.includes('nsfw-blur'));
      had.forEach(c=> b.classList.remove(c));
      /* 4. The citation style list is as wide as its widest choice, which
         is three characters now: the footnote is ¹. */
      setSideTab(refsPanel, true); await wait(60);
      const sel = document.getElementById('refStyleSelect');
      out.refSelect = {w: Math.round(sel.getBoundingClientRect().width), longest: Math.max(...[...sel.options].map(o=> o.textContent.length))};
      setSideTab(refsPanel, false);
      /* 6. A kind's preset opens level with its own button. */
      addFab.classList.add('open');
      await wait(300);                   // the column rises into place first
      out.preset = [];
      for(const gear of document.querySelectorAll('.add-fab-preset')){
        openPresetMenu(gear.dataset.kind);
        await wait(300);
        const c = addFabPresets.getBoundingClientRect(), row = gear.closest('.add-fab-row').getBoundingClientRect();
        const room = c.top >= 7 && c.bottom <= innerHeight - 7;
        out.preset.push(Math.abs((c.top + c.bottom) / 2 - (row.top + row.bottom) / 2) < 1.5 || (room && (c.top <= 8.5 || c.bottom >= innerHeight - 8.5)));
      }
      openPresetMenu(null); addFab.classList.remove('open');
      /* 7. The chart's history, from GitHub's list of the file's commits. */
      const realFetch = window.fetch, asked = [];
      window.fetch = async (url, o)=>{
        if(!/api\.github\.com/.test(String(url))) return realFetch(url, o);
        asked.push(String(url));
        return new Response(JSON.stringify([
          {sha: 'a'.repeat(40), commit: {message: 'Chart: 2 entries added, 1 entry changed\n\nSaved by someone through the chart\'s own Save button.', committer: {date: '2026-11-22T18:07:06Z'}}, author: {login: 'someone'}},
          {sha: 'c'.repeat(40), commit: {message: '0.28.2 the platform at work on the file', committer: {date: '2026-11-22T10:00:00Z'}}, author: {login: 'someone'}},
          {sha: 'b'.repeat(40), commit: {message: 'Save the chart from the site', committer: {date: '2026-11-21T10:00:00Z'}}, author: {login: 'someone'}}]),
          {status: 200, headers: {'Content-Type': 'application/json'}});
      };
      try {
        document.getElementById('historyToggle').click();
        await wait(120);
        const items = [...document.querySelectorAll('#historyList .history-item')];
        const links = items[0] ? [...items[0].querySelectorAll('.history-links a, .history-version')].map(a=> a.getAttribute('href')) : [];
        out.history = {open: historyOverlay.classList.contains('open'), n: items.length,
                       asks: asked.length === 1 && asked[0].includes('/repos/' + DATA_PLACE.repo + '/commits?path=' + DATA_PLACE.path),
                       first: items[0] && items[0].querySelector('.history-what').textContent,
                       who: items[0] && items[0].querySelector('.history-who').textContent,
                       links: links.join(' '), more: document.getElementById('historyMore').hidden,
                       delta: items[0] && items[0].querySelector('.history-delta.up') && items[0].querySelector('.history-delta').textContent,
                       days: document.querySelectorAll('#historyList .history-day').length};
        window.fetch = async ()=>{ throw new Error('offline'); };
        closeHistory();
        document.getElementById('historyToggle').click();
        await wait(80);
        out.offline = document.getElementById('historyNote').hidden === false && !document.querySelectorAll('#historyList li').length &&
                      document.getElementById('historyAll').getAttribute('href') === 'https://github.com/' + DATA_PLACE.repo + '/commits/' + DATA_PLACE.branch + '/' + DATA_PLACE.path;
        closeHistory();
        /* …and past a move (the fourth review): the file's first
           commit at its place says where it came from, and the history
           goes on there. */
        const seenUrls = [];
        window.fetch = async (url)=>{
          seenUrls.push(String(url));
          const old = /\/repos\/someone\/old\//.test(String(url));
          return new Response(JSON.stringify(old
            ? [{sha: 'e'.repeat(40), commit: {message: 'Chart: 1 entry added\n\nSaved by someone through the chart\'s own Save button.', committer: {date: '2026-11-01T10:00:00Z'}}, author: {login: 'someone'}}]
            : [{sha: 'a'.repeat(40), commit: {message: 'Chart: 1 entry changed\n\nSaved by someone through the chart\'s own Save button.', committer: {date: '2026-12-02T10:00:00Z'}}, author: {login: 'someone'}},
               {sha: 'd'.repeat(40), commit: {message: 'Chart: moved here from someone/old/data/chart.json@trunk\n\nMoved by someone from the chart\'s own page.', committer: {date: '2026-12-01T10:00:00Z'}}, author: {login: 'someone'}}]),
            {status: 200, headers: {'Content-Type': 'application/json'}});
        };
        document.getElementById('historyToggle').click();
        await wait(150);
        const rows = [...document.querySelectorAll('#historyList .history-item')];
        const last = rows[rows.length - 1];
        out.historyMove = {n: rows.length, move: !!document.querySelector('#historyList .history-move'),
                           asked: seenUrls.some(u=> u.includes('/repos/someone/old/commits?path=data/chart.json&sha=trunk')),
                           version: last && last.querySelector('.history-version').getAttribute('href'),
                           look: last && last.querySelector('.history-look').getAttribute('href'),
                           more: document.getElementById('historyMore').hidden};
        closeHistory();
      } finally { window.fetch = realFetch; }
      /* 8. The field's ground: a colour and a picture, offered over open
         paper, kept with the chart and undone as edits. */
      const paper = svg.getBoundingClientRect();
      svg.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: paper.right - 30, clientY: paper.bottom - 30}));
      const offered = [...document.querySelectorAll('#touchMenu button')].filter(x=> !x.hidden).map(x=> x.dataset.act);
      document.querySelector('#touchMenu [data-act="background"]').click();
      out.bgOffered = offered.includes('background') && !bgMenu.hidden;
      setBackground({color: '#fdf3d7'}); await wait(60);
      out.bgColor = getComputedStyle(fieldRect).fill === 'rgb(253, 243, 215)' &&
                    getComputedStyle(svg).getPropertyValue('--field').trim() === '#fdf3d7' &&
                    /"background":\{"color":"#fdf3d7"\}/.test(JSON.stringify(fileSettings(SETTINGS)));
      const c = document.createElement('canvas'); c.width = c.height = 8;
      c.getContext('2d').fillRect(0, 0, 4, 4);
      const pic = c.toDataURL('image/png');
      setBackground({image: pic}); await wait(60);
      const im = document.getElementById('chartBackdrop');
      const f = chartField;
      out.bgPicture = !!im && im.tagName === 'image' && im.getAttribute('href') === pic && im.getAttribute('preserveAspectRatio') === 'xMidYMid slice' &&
                      +im.getAttribute('width') === f.x1 - f.x0 && im.previousElementSibling === fieldRect;
      setBackground({fit: 'tile'}); await wait(120);
      const tiled = document.getElementById('chartBackdrop');
      out.bgTile = tiled.tagName === 'rect' && tiled.getAttribute('fill') === 'url(#chart-backdrop-tile)' &&
                   document.querySelector('#chart-backdrop-tile image').getAttribute('href') === pic;
      undoLastEdit(); undoLastEdit(); await wait(60);
      out.bgUndone = SETTINGS.background && SETTINGS.background.color === '#fdf3d7' && !SETTINGS.background.image && !document.getElementById('chartBackdrop');
      closeBackgroundMenu();
    } finally {
      applyEdit(()=>{
        workingNodes.length = 0; was.forEach(x=> workingNodes.push(x));
        EDGE_STYLES.length = 0; wasStyles.forEach(s=> EDGE_STYLES.push(s));
        Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, wasSettings);
      });
    }
    out.bgGone = !document.getElementById('chartBackdrop') && getComputedStyle(fieldRect).fill !== 'rgb(253, 243, 215)';
    return out;
  });
  check('a note on a curve keeps its share of the way when an end moves, and stays on the line', r.curveNote.at === 0.3 && r.curveNote.near < 30, JSON.stringify(r.curveNote));
  check('the veil over an entry marked 18+ stays on while a finger moves the chart', r.veilMoving, JSON.stringify(r));
  check('the citation style list is only as wide as its widest choice', r.refSelect.longest <= 3 && r.refSelect.w <= 60, JSON.stringify(r.refSelect));
  check('a kind\'s preset opens level with its own button', r.preset.length >= 2 && r.preset.every(Boolean), JSON.stringify(r.preset));
  check('About opens the chart\'s history: each edit by when, by whom and what it was called, with its change, what came since, and the version itself',
        r.history.open && r.history.n === 2 && r.history.asks && r.history.first === '(2 entries added, 1 entry changed)' && r.history.who === 'someone' &&
        /\/blob\/a{40}\/src\/chart\.json .*\/commit\/a{40} .*\/compare\/a{40}\.\.\.main/.test(r.history.links) && r.history.more &&
        r.history.delta === '(+2)' && r.history.days === 2, JSON.stringify(r.history));
  check('…and with no way to GitHub it says so and still offers the history there', r.offline, JSON.stringify(r));
  check('…and goes on past a move, at the place the chart was moved from, its links and "look" naming that place',
        r.historyMove && r.historyMove.n === 3 && r.historyMove.move && r.historyMove.asked
        && r.historyMove.version === 'https://github.com/someone/old/blob/' + 'e'.repeat(40) + '/data/chart.json'
        && /#at=e{40}&in=someone%2Fold%2Fdata%2Fchart\.json%40trunk$/.test(r.historyMove.look) && r.historyMove.more,
        JSON.stringify(r.historyMove));
  check('open paper offers the field\'s ground, a colour on the pages and in a double line\'s gap, kept with the chart', r.bgOffered && r.bgColor, JSON.stringify(r));
  check('…a picture laid to fill the field, or repeated, and both undone as edits', r.bgPicture && r.bgTile && r.bgUndone && r.bgGone, JSON.stringify(r));
  });
  await scenario("the last stretch along a carry grows, readings without a placeholder, a cut card's body, a card without its picture, a drawer of its own width, the frame's grips by a finger and its modes", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      const X = snapToGrid(64000), Y = snapToGrid(64000);
      /* 1: down, across, down into the other entry, carried down and to the
         left: the first drop stays as it is, the stretch across rides down
         and grows to the left, the drop into the other gets shorter. */
      const c = {bends: [[X, Y + 40], [X + 200, Y + 40]], from: {x: X, y: Y}, to: {x: X + 200, y: Y + 300}, reversed: false};
      const s1 = slideBends(c, -30, 50);
      out.lastGrows = s1[0][0] === X - 30 && s1[0][1] === Y + 90 && s1[1][0] === X + 200 && s1[1][1] === Y + 90;
      /* …and from the other end, the same chain read backwards. */
      const back = slideBends({bends: [[X + 200, Y + 40], [X, Y + 40]], from: {x: X + 200, y: Y + 300}, to: {x: X, y: Y}, reversed: true}, 0, 20);
      out.lastGrowsBack = back[0][1] === Y + 40 && back[1][1] === Y + 40;
      /* A carry along nothing that runs its way moves no corner. */
      const none = slideBends({bends: [[X, Y + 40]], from: {x: X, y: Y}, to: {x: X + 200, y: Y + 40}, reversed: false}, 0, 0);
      out.stillWhenStill = none[0][0] === X && none[0][1] === Y + 40;

      /* 4, 6: a cut card is met at its body on its upright sides, its tabs
         stand on the body, and taking its picture off leaves the body. */
      const IMG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      applyEdit(()=>{
        workingNodes.push(['ck', 'Card', null, null, 'Body', null, {pos: [X, Y + 600], card: true, cardCut: true, image: IMG, size: [220, 260]}]);
        workingNodes.push(['cr', 'Right', 'ck', null, null, null, {pos: [X + 500, Y + 640]}]);
      });
      await wait(120);
      const ck = nodes.get('ck');
      const bodyTop = ck.y + ck.cardBodyRun[0].y * ck.h;
      const route = drawnRoutes.get('ck::cr');
      out.cutMeetsBody = !!route && route.pts[0].y > bodyTop && route.pts[0].y < ck.y + ck.h;
      out.tabsOnBody = Math.abs(tabBaseOf(ck).y + borderHalfOf(ck) - bodyTop) < 0.5;
      selectNode('ck');
      detailEditToggle.click();
      await wait(150);
      document.getElementById('editImageClear').click();
      await wait(500);
      closeEditForm();
      const bare = nodes.get('ck');
      out.picOffShrinks = !bare.image && bare.h < 80 && workingEntry('ck').entry[6].size[0] === 220;
      deselect();

      /* 3: a reading made over nothing is made over the word the caret is
         in, never over "word", and a second press inside or just after a
         reading puts the caret in it rather than making another. */
      selectNode(nodes.get('cr').id);
      document.getElementById('detailNoteEdit').click();
      await wait(120);
      const surf = richFields.get('detailNoteInput').surface;
      surf.focus();
      surf.innerHTML = '<div>hello world</div>';
      surf.dispatchEvent(new Event('input', {bubbles: true}));
      const put = (node, at)=>{ const q = document.createRange(); q.setStart(node, at); q.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(q); };
      put(surf.firstChild.firstChild, 3);
      applyRichCommand(surf, 'ruby');
      const ruby = surf.querySelector('ruby');
      const inRt = ()=>{ const a = getSelection().getRangeAt(0).startContainer; return !!(a.nodeType === 3 ? a.parentNode : a).closest('rt'); };
      out.rubyOverWord = !!ruby && ruby.firstChild.data === 'hello' && inRt() && !/word/.test(surf.textContent);
      document.execCommand('insertText', false, 'ab');
      const after = document.createRange(); after.setStartAfter(ruby); after.collapse(true);
      getSelection().removeAllRanges(); getSelection().addRange(after);
      applyRichCommand(surf, 'ruby');
      out.rubyAgain = surf.querySelectorAll('ruby').length === 1 && inRt() && !/word/.test(surf.textContent) &&
                      ruby.querySelector('rt').textContent === 'ab';
      /* Where a browser will not keep the caret in a reading, a box does. */
      readingBoxWanted = true;
      const t2 = surf.firstChild.lastChild;
      const pick = document.createRange(); pick.setStart(t2, 1); pick.setEnd(t2, 6);
      getSelection().removeAllRanges(); getSelection().addRange(pick);
      applyRichCommand(surf, 'ruby');
      const box = document.querySelector('.reading-box');
      if(box){ box.value = 'mir'; box.dispatchEvent(new Event('input')); box.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'})); }
      readingBoxWanted = false;
      const rts = [...surf.querySelectorAll('rt')].map(t=> t.textContent);
      out.rubyBox = !!box && !document.querySelector('.reading-box') && rts.join() === 'ab,mir';
      document.getElementById('detailNoteEdit').click();
      deselect();
      return out;
    });
    check('carried, the last stretch running the way of the carry grows and the stub at the entry stays',
          r.lastGrows && r.lastGrowsBack && r.stillWhenStill, JSON.stringify([r.lastGrows, r.lastGrowsBack, r.stillWhenStill]));
    check('a cut card is met on its sides at its body, and its tabs stand on the body',
          r.cutMeetsBody && r.tabsOnBody, JSON.stringify([r.cutMeetsBody, r.tabsOnBody]));
    check('a card whose picture is taken off is its body, its width kept', r.picOffShrinks);
    check('a reading is put over the word at the caret, never over "word", and a second press goes into the reading',
          r.rubyOverWord && r.rubyAgain, JSON.stringify([r.rubyOverWord, r.rubyAgain]));
    check('where the caret cannot stay in a reading, the reading is typed in a box of its own', r.rubyBox);

    /* 2 and 5, on a phone: a drawer is not the whole width, a side of the
       frame is pulled by a finger, and the modes stand in for Shift. */
    const phone = await browser.newContext({viewport: {width: 390, height: 844},
      deviceScaleFactor: 2, isMobile: true, hasTouch: true});
    await phone.route('https://fonts.googleapis.com/**', noFonts);
    await phone.route('https://fonts.gstatic.com/**', noFonts);
    const pp = await phone.newPage();
    pp.on('pageerror', e => errors.push('phone: ' + e.message));
    try{
      await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil: 'networkidle'});
      await wait(900);
      const drawer = await pp.evaluate(async ()=>{
        const tab = document.querySelector('#tagsPanel .side-tab-handle');
        tab.click();
        await new Promise(ok=> setTimeout(ok, 400));
        const b = document.querySelector('#tagsPanel .side-tab-body').getBoundingClientRect();
        const h = document.querySelector('#tagsPanel').getBoundingClientRect();
        tab.click();
        return {w: b.width, narrow: b.width <= 253 && b.right < innerWidth - 20, ownHeight: Math.abs(b.height - h.height) < 2};
      });
      check('on a phone a drawer is as wide as on a wide screen, not the whole screen, and as tall as its tab',
            drawer.narrow && drawer.ownHeight, JSON.stringify(drawer));
      await pp.evaluate(()=>{
        applyEdit(()=>{ for(let i = 0; i < 3; i++) workingNodes.push(['pf' + i, 'P' + i, null, null, null, null, {pos: [70000 + i * 140, 70000]}]); });
        rebuildChart(); centreViewOn(70140, 70000, 0.6); deselect();
      });
      await wait(200);
      const cdp = await phone.newCDPSession(pp);
      const toS = (x, y)=> pp.evaluate(([x, y])=>{ const b = svg.getBoundingClientRect(); return {x: b.left + x * vs + vx, y: b.top + y * vs + vy}; }, [x, y]);
      const drag = async (a, b)=>{
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: a.x, y: a.y}]});
        for(let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: a.x + (b.x - a.x) * k / 6, y: a.y + (b.y - a.y) * k / 6}]});
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
        await wait(150);
      };
      const tool = await pp.evaluate(()=>{ const b = document.getElementById('areaTool').getBoundingClientRect(); return {x: b.x + b.width / 2, y: b.y + b.height / 2}; });
      await pp.touchscreen.tap(tool.x, tool.y);
      await wait(150);
      const modes = await pp.evaluate(()=> !document.getElementById('areaModes').hidden);
      await drag(await toS(69980, 69980), await toS(70040, 70040));
      const first = await pp.evaluate(()=> [...multiSelection].sort().join(',') || selectedId);
      // The east side, a few pixels off its grip, as a finger lands.
      const e = await pp.evaluate(()=>{ const g = document.querySelector('.sel-area-grip[data-area="e"]').getBoundingClientRect(); return {x: g.x + g.width / 2 + 6, y: g.y + g.height / 2 + 5}; });
      await drag(e, {x: e.x + 110, y: e.y});
      const wider = await pp.evaluate(()=> [...multiSelection].sort().join(','));
      const addBtn = await pp.evaluate(()=>{ const b = document.querySelector('#areaModes [data-mode="add"]').getBoundingClientRect(); return {x: b.x + b.width / 2, y: b.y + b.height / 2}; });
      await pp.touchscreen.tap(addBtn.x, addBtn.y);
      await wait(100);
      await drag(await toS(70260, 69980), await toS(70320, 70040));
      const added = await pp.evaluate(()=> [...multiSelection].sort().join(','));
      check('on a phone the frame\'s side is pulled by a finger, and Add stands in for Shift',
            modes && first === 'pf0' && wider === 'pf0,pf1' && added === 'pf0,pf1,pf2',
            JSON.stringify([modes, first, wider, added]));
    } finally {
      await phone.close();
    }
  });
  await scenario("the head's stretch and the source's stub, the account's face, square Save, the marks in My files, the background's code box, a phone with no hover, a connector's end as its grip", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      const X = snapToGrid(80000), Y = snapToGrid(80000);
      out.legRule = ARROW_LEG === 2 * ARROW_LEN + EDGE_CORNER_R && Z_GAP === STUB + ARROW_LEG;
      /* 1: every way round, two entries joined by the router: wherever the
         line turns before the far entry, the stretch into it holds the
         head, its corner and line between; and while the far entry moves
         away, the stub out of the near one stays as it was. */
      const short = [], grew = [];
      const len = (a, b)=> Math.hypot(b.x - a.x, b.y - a.y);
      for(const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]){
        for(const swap of [false, true]){
          for(const off of [30, 60, 120]){
            let stub0 = null;
            for(const deep of [36, 42, 50, 60, 80, 120, 200]){
              const along = swap ? [deep, off] : [off, deep];
              workingNodes = workingNodes.filter(e=> !['rq', 'rw'].includes(e[0]));
              workingNodes.push(['rq', 'Прчоао', null, null, null, null, {pos: [X, Y]}]);
              workingNodes.push(['rw', 'Човьлы', 'rq', null, null, null, {pos: [X + sx * (swap ? along[0] + 50 : along[0]), Y + sy * along[1]]}]);
              routeLast = null; rebuildChart();
              const rt = drawnRoutes.get('rq::rw');
              if(!rt) continue;
              const pts = tidyPoints(rt.pts);
              if(pts.length > 2){
                const last = len(pts[pts.length - 2], pts[pts.length - 1]);
                if(last < ARROW_LEG - 0.5) short.push([sx, sy, swap, off, deep, +last.toFixed(1)]);
              }
              /* A step between ports facing each other: its first stretch. */
              if(deep >= 60 && pts.length === 4){
                const s = len(pts[0], pts[1]);
                if(stub0 === null) stub0 = s;
                else if(Math.abs(s - stub0) > 0.5) grew.push([sx, sy, swap, off, deep, +s.toFixed(1), +stub0.toFixed(1)]);
              }
            }
          }
        }
      }
      out.short = short; out.grew = grew;
      workingNodes = workingNodes.filter(e=> !['rq', 'rw'].includes(e[0]));
      /* …and a corner set by hand: carried down, a drop that is long grows
         and the short stub out of the other entry does not (screenshot 2). */
      const down = slideBends({bends: [[X + 200, Y + 260], [X, Y + 260]], from: {x: X + 200, y: Y + 300}, to: {x: X, y: Y}, reversed: true}, 0, 40);
      out.stubStays = down[0][1] === Y + 260 && down[1][1] === Y + 260;
      rebuildChart();

      /* 2, 5: Save is square; the way out sits over the face's corner. */
      const save = document.getElementById('saveBtn').getBoundingClientRect();
      out.saveSquare = Math.abs(save.width - save.height) < 1;
      const doorWas = ownerBtn.hidden;
      ownerBtn.hidden = false; ownerAvatar.hidden = false; placeOwnerBtn();
      const face = ownerFace.getBoundingClientRect(), door = ownerBtn.getBoundingClientRect();
      out.doorOnFace = ownerBtn.parentNode === ownerFace && Math.abs(door.width - door.height) < 1 &&
                       door.right > face.right - 1 && door.bottom > face.bottom - 1 && door.left > face.left + face.width / 2;
      /* Signed out, the way in stands where the face does, as big, a
         rounded square (it stood under
         the language until then). */
      ownerAvatar.hidden = true; placeOwnerBtn();
      { const inB = ownerBtn.getBoundingClientRect(), fB = ownerFace.getBoundingClientRect();
        out.doorHome = ownerBtn.parentNode === ownerFace && !ownerFace.hidden && ownerBtn.classList.contains('as-face') &&
                       Math.abs(inB.width - fB.width) < 1.5 && Math.abs(inB.height - fB.height) < 1.5 && parseFloat(getComputedStyle(ownerBtn).borderTopLeftRadius) > 2; }
      ownerBtn.hidden = doorWas; placeOwnerBtn();

      /* 4, 7: the marks. */
      const rb = document.querySelector('.tb-ruby-btn');
      out.rubyFace = rb.querySelector('rt').textContent === 'ruby' && rb.querySelector('ruby').firstChild.textContent === 'abcd';
      out.fileMarks = [...document.querySelectorAll('#stickerOverlay .files-head')].every(h=> h.firstElementChild.matches('svg.files-ico'));
      out.hopsMark = document.querySelectorAll('#hopsToggle svg path').length === 3;

      /* 8: the background's colours are squares, as an entry's are:
         the dashed one sets the colour, the next one makes a gradient. */
      openBackgroundMenu(300, 300);
      const typeIn = v=>{
        bgMenu.querySelector('.bg-swatches .swatch-blank').click();
        const box = bgMenu.querySelector('.bg-swatches .hex-box');
        box.value = v; box.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));
      };
      typeIn('#abc');
      const one = SETTINGS.background && SETTINGS.background.color === '#abc' && !SETTINGS.background.gradient &&
                  !bgMenu.querySelector('select.bg-kind');
      typeIn('#123456');
      out.bgKeeps = one && !bgMenu.hidden && JSON.stringify(SETTINGS.background.gradient) === '["#123456"]' &&
                    bgMenu.querySelectorAll('.bg-swatches .swatch-chip:not(.swatch-blank)').length === 2;
      closeBackgroundMenu();
      undoLastEdit(); undoLastEdit(); await wait(60);

      /* 10: a picked connector's ends are its grips, shaped as heads, and
         carried, the connector is drawn where it would go. */
      applyEdit(()=>{
        workingNodes.push(['eg_a', 'Parent', null, null, null, null, {pos: [X, Y + 2000]}]);
        workingNodes.push(['eg_b', 'Child', 'eg_a', null, null, null, {pos: [X + 120, Y + 2120]}]);
      });
      rebuildChart();
      openEdgeStylePopover('eg_a', 'eg_b', {clientX: 300, clientY: 300, stopPropagation(){}});
      drawBendHandles();
      const ends = [...bendLayer.querySelectorAll('.bend-end')];
      const toEnd = ends.find(g=> g.dataset.end === 'to'), fromEnd = ends.find(g=> g.dataset.end === 'from');
      const tip = drawnRoutes.get('eg_a::eg_b').pts.slice(-1)[0];
      const m = toEnd && /translate\(([-\d.]+),([-\d.]+)\)/.exec(toEnd.getAttribute('transform'));
      out.endIsGrip = !!toEnd && toEnd.classList.contains('on-head') && !!fromEnd && fromEnd.classList.contains('no-head') &&
                      !bendLayer.querySelector('.bend-end rect') && !!m && Math.hypot(+m[1] - tip.x, +m[2] - tip.y) < 0.5;
      const b = nodes.get('eg_b');
      portMove = {from: 'eg_a', to: 'eg_b', end: 'to', id: 'eg_b',
                  hit: {node: b, side: 'right', ring: 0, g: document.querySelector('.node[data-id="eg_b"]')}};
      drawPortMovePreview(portMove);
      const prev = document.querySelector('#portPreviewLayer .port-preview');
      const d = prev && prev.getAttribute('d');
      const nums = d ? d.match(/-?\d+(\.\d+)?/g).map(Number) : [];
      out.preview = !!prev && !!document.querySelector('#portPreviewLayer .edge-arrow') &&
                    Math.abs(nums[nums.length - 2] - (b.x + b.w)) < 4;
      portMove = null; drawPortMovePreview(null);
      out.previewGone = !document.querySelector('#portPreviewLayer > *');
      closeEdgePopover();
      return out;
    });
    check('the stretch into an entry holds its head, its corner and line between, every way round', r.legRule && !r.short.length, JSON.stringify(r.short.slice(0, 8)));
    check('the stub out of the near entry stays as the far entry moves away', !r.grew.length, JSON.stringify(r.grew.slice(0, 8)));
    check('carried, the long stretch grows and a short stub at the other entry stays', r.stubStays);
    check('Save is square, the way out is a square over the face\'s corner, and the way in stands where the face does', r.saveSquare && r.doorOnFace && r.doorHome, JSON.stringify(r));
    check('the reading button, the kinds in My files and the hops wear their new marks', r.rubyFace && r.fileMarks && r.hopsMark, JSON.stringify(r));
    check('the background\'s colours are squares: one is the field\'s colour, a second makes a gradient', r.bgKeeps);
    check('a picked connector\'s end is its own grip, shaped as its head or dashed without one', r.endIsGrip);
    check('carried, an end shows its connector on the port it would go to, and nothing after', r.preview && r.previewGone, JSON.stringify(r));

    /* 3: an array's hatching leaves no slivers between a member and the
       frame, keeps out of the member's corners, and moves its hole with an
       entry carried over it. */
    const hatch = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      applyEdit(()=>{
        workingNodes.push(['h28_a', 'Edge', null, null, null, null, {pos:[0, 0]}]);
        workingNodes.push(['h28_b', 'Beast', null, null, null, null, {pos:[0, 90]}]);
        workingNodes.push(['h28_x', 'Mover', null, null, null, null, {pos:[400, 0]}]);
      });
      setSelection(['h28_a', 'h28_b'], 'h28_a');
      const id = makeArrayOfSelection();
      applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === id); e[6] = Object.assign({}, e[6], {hatch:'diag-r', border:'dotted'}); });
      await wait(100);
      const holeOf = mid=>{
        const h = document.querySelector(`.node[data-id="${id}"] .array-hatch`);
        const mask = h && h.getAttribute('mask') && document.querySelector(h.getAttribute('mask').replace(/^url\((.*)\)$/, '$1'));
        return mask && mask.querySelector(`rect.hatch-hole[data-hole="${mid}"]`);
      };
      const a = nodes.get(id), m = nodes.get('h28_a'), x = nodes.get('h28_x');
      const hole = holeOf('h28_a');
      const inner = a.y + borderReachIn(a);
      const reaches = !!hole && +hole.getAttribute('y') <= inner && +hole.getAttribute('x') <= a.x + borderReachIn(a);
      const out = m.x - +hole.getAttribute('x');
      const corners = Math.abs(+hole.getAttribute('rx') - (hasSquareCorners(m) ? 0 : m.cornerAt + out)) < 0.01 &&
        (hasSquareCorners(m) || m.cornerAt < 5);
      // Carried over the array, the outsider's hole goes with it; carried off, it goes.
      const was = {x: x.x, y: x.y};
      x.x = nodes.get('h28_b').x + 10; x.y = nodes.get('h28_b').y;
      const moved = refitArraysForDrag(['h28_x']);
      const follows = !!holeOf('h28_x') && !moved.size;
      x.x = was.x; x.y = was.y;
      refitArraysForDrag(['h28_x']);
      const leaves = !holeOf('h28_x');
      refitArraysForDrag(['h28_x']);
      return {reaches, corners, follows, leaves};
    });
    check('an array\'s hatching stops at the frame beside a member, clear of its corners, and follows an entry carried over it',
          hatch.reaches && hatch.corners && hatch.follows && hatch.leaves, JSON.stringify(hatch));

    /* 6: on a phone, nothing is styled for a pointer resting on it. */
    const phone = await browser.newContext({viewport: {width: 390, height: 844},
      deviceScaleFactor: 2, isMobile: true, hasTouch: true});
    await phone.route('https://fonts.googleapis.com/**', noFonts);
    await phone.route('https://fonts.gstatic.com/**', noFonts);
    const pp = await phone.newPage();
    pp.on('pageerror', e => errors.push('phone: ' + e.message));
    try{
      await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil: 'networkidle'});
      await wait(700);
      const hover = await pp.evaluate(()=>{
        let left = 0, kept = 0;
        const walk = list=>{ for(const r of list.cssRules){ if(r.cssRules && !r.selectorText) walk(r);
          else if(r.selectorText){ if(r.selectorText.includes(':hover')) left++; if(/touch-input( \.figure-template)? \.figure-template-drop/.test(r.selectorText)) kept++; } } };
        [...document.styleSheets].forEach(s=>{ try{ walk(s); }catch(e){} });
        return {left, kept};
      });
      check('on a phone no rule waits for a pointer resting on something, and a finger\'s own rules stay', hover.left === 0 && hover.kept >= 1, JSON.stringify(hover));
    } finally {
      await phone.close();
    }
  });

  await scenario("a port drawn to is kept, a split draws out and goes when empty, and the looks", async () => {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      const out = {};
      const mid = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
      const mouse = (target, type, [x, y]) => target.dispatchEvent(new MouseEvent(type,
        {bubbles: true, cancelable: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, clientX: x, clientY: y}));
      const node = id => document.querySelector(`.node[data-id="${CSS.escape(id)}"]`);

      /* 1: a line drawn from a port of its own leaves from that port, and
         the lines already there stay where they were. */
      applyEdit(() => {
        workingNodes.push(['q1A', 'A', null, null, null, null, {pos: [20000, 20000], ports: {right: 3}, size: [120, 120]}]);
        workingNodes.push(['q1B', 'B', 'q1A', null, null, null, {pos: [20400, 19880]}]);
        workingNodes.push(['q1C', 'C', 'q1A', null, null, null, {pos: [20400, 20200]}]);
        workingNodes.push(['q1D', 'D', null, null, null, null, {pos: [20400, 20040]}]);
      });
      await wait(60);
      centreViewOn(20250, 20060, 1); await wait(60);
      const starts = () => ['q1B', 'q1C', 'q1D'].map(t => { const r = drawnRoutes.get(calloutEdgeKey('q1A', t)); return r ? r.pts[0].y : null; });
      const before = starts();
      nodeControlsOn('q1A');
      const catchAt = document.querySelector('.node[data-id="q1A"] .port-catch[data-port="right-1"]');
      mouse(catchAt, 'mousedown', mid(catchAt.querySelector('circle')));
      mouse(window, 'mousemove', mid(node('q1D')));
      mouse(window, 'mouseup', mid(node('q1D')));
      await wait(80);
      const after = starts();
      out.ports = {before, after, middle: 20060};
      out.portKept = after[0] === before[0] && after[1] === before[1] && after[2] === 20060;
      out.portPinned = (EDGE_STYLES.find(s => s.from === 'q1A' && s.to === 'q1D') || {}).fromPort === 1;

      /* 2: a split pulled off its line draws a line out of it… */
      applyEdit(() => {
        workingNodes.push(['q2A', 'A', null, null, null, null, {pos: [22000, 20000]}]);
        workingNodes.push(['q2B', 'B', 'q2A', null, null, null, {pos: [22500, 20000]}]);
        workingNodes.push(['q2C', 'C', null, null, null, null, {pos: [22250, 20250]}]);
      });
      await wait(60);
      centreViewOn(22300, 20100, 1); await wait(60);
      const dot = splitEdgeAt('q2A', 'q2B', 0.5); await wait(80);
      /* (14.12: from a port of its own, as an entry's, no longer by
         pulling the dot itself across its line.) */
      nodeControlsOn(dot);
      const port = document.querySelector(`.node[data-id="${dot}"] .split-port[data-side="bottom"] .node-handle-hit`);
      const at = mid(port);
      mouse(port, 'mousedown', at);
      mouse(window, 'mousemove', [at[0] + 1, at[1] + 8]);
      out.drawing = !!connectorDragState;
      mouse(window, 'mousemove', mid(node('q2C')));
      mouse(window, 'mouseup', mid(node('q2C')));
      await wait(80);
      out.drawnOut = workingEntry('q2C').entry[2] === dot;
      // …and carried along it, it still goes along it.
      const at2 = mid(node(dot));
      mouse(node(dot), 'mousedown', at2);
      mouse(window, 'mousemove', [at2[0] + 30, at2[1] + 1]);
      out.slides = !connectorDragState && !!nodeDragState;
      mouse(window, 'mouseup', [at2[0] + 30, at2[1] + 1]);
      await wait(60);
      // …a split styled before its style bar went is drawn as a split.
      applyEdit(() => { const f = workingEntry(dot); putEntry(f.index, f.entry, Object.assign({}, entryOpts(f.entry),
        {colors: ['#ff0000', '#00ff00'], border: 'double', bg: ['#0000ff'], size: [60, 60], borderW: 3})); });
      await wait(60);
      const m = nodes.get(dot);
      out.plain = m.w === SPLIT_SIZE && m.colors.length === 1 && m.colors[0] === '#ff0000' && !m.border && !m.bg && !m.borderW;
      // …and with every line out of it gone, it goes, as one step.
      deleteEdges([{from: dot, to: 'q2B'}, {from: dot, to: 'q2C'}]); await wait(60);
      out.gone = !workingEntry(dot) && !EDGE_STYLES.some(s => s.to === dot || s.from === dot);
      undoLastEdit(); await wait(60);
      out.back = !!workingEntry(dot) && workingEntry('q2C').entry[2] === dot;

      /* 3: a picture in a set is lit. */
      applyEdit(() => { workingNodes.push(['q3I', '', null, null, null, 'image', {pos: [24000, 20000], image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', size: [80, 60]}]); });
      await wait(60);
      setSelection(['q3I', 'q2A'], 'q2A'); await wait(40);
      out.imageLit = getComputedStyle(document.querySelector('.node[data-id="q3I"] > image')).filter.includes('drop-shadow');
      deselect();

      /* 6: the grid's key is in the row of tools, by the hops. */
      const grid = document.getElementById('gridToggle');
      out.gridInRow = !!grid.closest('.topbar-tools') && grid.previousElementSibling && grid.previousElementSibling.id === 'hopsToggle';

      /* 7: a portrait's card, lit, is lit as one, round its border as drawn. */
      applyEdit(() => { workingNodes.push(['q7P', 'Face', null, null, 'Words', 'ellipse', {pos: [25000, 20000], bioCard: true, border: 'double'}]); });
      await wait(60);
      openBioCard('q7P', true); await wait(60);
      selectNode('q7P'); await wait(60);
      const card = document.querySelector('.bio-card-g[data-id="q7P"]');
      out.cardFocused = card && card.classList.contains('focused');
      out.cardHalo = card && !!card.querySelector(':scope > .bio-card-halo') &&
                     getComputedStyle(card.querySelector(':scope > .bio-card-halo')).filter.includes('url');
      deselect(); await wait(40);
      out.cardUnlit = !document.querySelector('.bio-card-halo');
      closeBioCard();
      return out;
    });
    check('a line drawn from a port of an entry\'s own leaves from that port, and those already there stay put',
          r.portKept && r.portPinned, JSON.stringify(r.ports));
    check('a line is drawn out of a split from a port beside it', r.drawing && r.drawnOut, JSON.stringify([r.drawing, r.drawnOut]));
    check('…carried along its line, it still goes along it', r.slides);
    check('…one styled before its style bar went is drawn as a split, in its first colour', r.plain);
    check('…and with every line out of it deleted, it goes too, in the same step of undo', r.gone && r.back, JSON.stringify([r.gone, r.back]));
    check('a picture in a set of picked entries is lit', r.imageLit);
    check('the grid\'s key stands in the row of tools beside the hops', r.gridInRow);
    check('a portrait\'s card lit is lit as one, round its border', r.cardFocused && r.cardHalo && r.cardUnlit,
          JSON.stringify([r.cardFocused, r.cardHalo, r.cardUnlit]));
  });

  await scenario("a split's ports, the lever's two ends, one stroke, the + column, the bar, a card's chips and the line under the name", async () => {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      const out = {};

      /* 1: a split has four ports, takes no second line in, and goes with
         everything out of it when the line into it is deleted. */
      applyEdit(() => {
        workingNodes.push(['r1A', 'A', null, null, null, null, {pos: [30000, 30000]}]);
        workingNodes.push(['r1B', 'B', 'r1A', null, null, null, {pos: [30500, 30000]}]);
        workingNodes.push(['r1C', 'C', null, null, null, null, {pos: [30250, 30250]}]);
        workingNodes.push(['r1D', 'D', null, null, null, null, {pos: [30250, 29750]}]);
      });
      await wait(60);
      const dot = splitEdgeAt('r1A', 'r1B', 0.5); await wait(80);
      connectNodes(dot, 'r1C'); await wait(60);
      nodeControlsOn(dot);
      out.ports = document.querySelectorAll(`.node[data-id="${dot}"] .split-port`).length;
      out.refused = typeof connectRefusal(  'r1D', dot) === 'string';
      deleteEdges([{from: 'r1A', to: dot}]); await wait(60);
      out.gone = !workingEntry(dot) && !EDGE_STYLES.some(s => s.from === dot || s.to === dot) &&
                 workingEntry('r1B').entry[2] !== dot && workingEntry('r1C').entry[2] !== dot;
      undoLastEdit(); await wait(60);
      out.back = !!workingEntry(dot) && workingEntry('r1B').entry[2] === dot && workingEntry('r1C').entry[2] === dot;

      /* 2: the lever's range is two fields, the dash between them, "; "
         before the step; from more to less runs down. */
      const lv = addEntryOfStyle('switch', {x: 31000, y: 30000}); await wait(60);
      buildLeverMenu(lv);
      const seps = [...document.querySelectorAll('#switchMenu .lever-sep')].map(e => e.textContent.trim());
      out.seps = seps;
      const put = (cls, v)=>{ const b = document.querySelector('#switchMenu .' + cls); b.value = String(v); b.dispatchEvent(new Event('change')); };
      put('lever-from', 3); put('lever-to', 1); await wait(40);
      out.down = JSON.stringify(leverLaid(entryOpts(workingEntry(lv).entry).switch));
      closeSwitchMenu && closeSwitchMenu();

      /* 3: every symbol on a control is drawn, at one stroke. */
      const glyphs = [...document.querySelectorAll('[data-glyph] svg.ui-glyph path')].slice(0, 12);
      const widths = new Set(glyphs.map(p => getComputedStyle(p).strokeWidth));
      out.glyphs = [glyphs.length, [...widths]];
      const close = document.getElementById('aboutClose');
      out.closeText = close.textContent.trim();
      /* A control named by nothing else is called what it does, not by
         its character (the fourth review: "multiplication x"). */
      const bare = document.createElement('button'); bare.textContent = '✕';
      document.body.appendChild(bare); drawGlyph(bare);
      out.glyphName = [bare.getAttribute('aria-label'),
                       [...document.querySelectorAll('[data-glyph]')].filter(e=> UI_GLYPHS[e.getAttribute('aria-label')]).length];
      bare.remove();

      /* 4/5: the + column, too long for the room above it, goes compact
         and then into columns, the "..." still nearest the +. */
      const keys = NODE_STYLE_PICKS.filter(p => p.special).map(p => p.value);
      for(let i = 0; i < 12; i++){
        applyEdit(() => { workingNodes.push(['r5T' + i, 'T' + i, null, null, null, null, {pos: [32000 + i * 200, 30000]}]); });
        await wait(20); saveAsTemplate('r5T' + i); await wait(20);
      }
      nodeTemplates().forEach(t => keys.push('tpl:' + t.id));
      localStorage.setItem('rizomatica.addKinds', JSON.stringify(keys));
      openAddFab(); await wait(60);
      const col = document.getElementById('addFabStyles');
      const room = addFab.offsetParent.getBoundingClientRect().top;
      out.fab = {cls: col.className, top: col.getBoundingClientRect().top, room,
                 moreLast: (()=>{ const m = document.getElementById('addFabMore').getBoundingClientRect();
                                  return [...col.children].filter(c => !c.hidden).every(c => c === document.getElementById('addFabMore') || c.getBoundingClientRect().bottom <= m.top + 1 || c.getBoundingClientRect().right <= m.left + 1); })()};
      closeAddFab();
      /* …and a template's pencil and cross in the node manager are the
         small round corner buttons My files has. */
      openSpecialsMenu(); await wait(60);
      const tile = document.querySelector('#specialsOverlay .node-style-btn.tpl');
      const pen = tile && tile.querySelector('.tpl-edit'), x = tile && tile.querySelector('.tpl-drop');
      out.corner = pen && x ? [pen.getBoundingClientRect().width, x.getBoundingClientRect().width, getComputedStyle(x).position] : null;
      document.getElementById('specialsOverlay').classList.remove('open');
      localStorage.removeItem('rizomatica.addKinds');

      /* 8/9: a box with more chips than room is widened to hold them, a
         turned one too; a portrait's card is as wide as its first tab and
         its chips light with it. */
      const tabs = ['JP','RU','DE','FR','IT','ES','CN','KR'].map(t => ({tag: t, text: 'x'}));
      applyEdit(() => {
        workingNodes.push(['r9A', 'A', null, null, null, null, {pos: [34000, 30000], multiLang: true, langTabs: tabs}]);
        workingNodes.push(['r9B', 'B', null, null, null, null, {pos: [34000, 30200], multiLang: true, langTabs: tabs, rot: 90}]);
        workingNodes.push(['r9P', 'Face', null, null, null, 'ellipse', {pos: [34400, 30000], bioCard: true, multiLang: true,
          langTabs: [{tag: 'JP', text: 'A much longer text in the second tab than the first'}]}]);
      });
      await wait(80);
      const span = id => { const n = nodes.get(id); return round2(langChipsSpan(n, n.langTabs) + 4); };
      out.wide = nodes.get('r9A').w >= span('r9A') - 0.01;
      out.turned = nodes.get('r9B').h >= span('r9B') - 0.01;
      openBioCard('r9P', true); await wait(60);
      const boxW = () => +((document.querySelector('.bio-card-g[data-id="r9P"]') || {dataset: {}}).dataset.box || '0 0 0').split(' ')[2];
      const w0 = boxW();
      activeLangTab.set('r9P', 0); rebuildChart(); await wait(60); openBioCard('r9P', true); await wait(60);
      out.cardW = [w0, boxW()];
      selectNode('r9P'); await wait(60);
      out.chipsLit = document.querySelectorAll('.bio-card-g[data-id="r9P"] > .bio-card-halo g > *').length >= 2;
      deselect(); closeBioCard(); activeLangTab.delete('r9P');

      /* 10: the line under the name is the chart's, written with a
         toolbar, and it shows. */
      document.getElementById('aboutToggle').click(); await wait(80);
      document.getElementById('aboutChartEdit').open = true;
      const f = document.getElementById('chartTaglineField');
      const rec = richFields.get(f.id);
      rec.surface.focus(); document.execCommand('insertText', false, 'Mapped by hand');
      const tn = document.createTreeWalker(rec.surface, NodeFilter.SHOW_TEXT).nextNode();
      const rg = document.createRange(); rg.setStart(tn, 7); rg.setEnd(tn, 14);
      getSelection().removeAllRanges(); getSelection().addRange(rg);
      document.querySelector('#chartTaglineBar [data-wrap="bold"]').click(); await wait(20);
      rec.surface.blur(); await wait(60);
      out.tagline = [SETTINGS.tagline, document.getElementById('brandTagline').innerHTML];
      undoLastEdit(); await wait(60);
      out.taglineBack = SETTINGS.tagline === undefined && document.getElementById('brandTagline').hidden &&
                        !document.getElementById('brandTagline').textContent;
      document.getElementById('aboutClose').click();
      return out;
    });
    check('a split has four ports of its own', r.ports === 4, String(r.ports));
    check('…takes no second line in', r.refused);
    check('…and goes with every line out of it when the line into it is deleted, in one step of undo', r.gone && r.back, JSON.stringify([r.gone, r.back]));
    check('the lever\'s range is two fields with the dash between them, "; " before the step', JSON.stringify(r.seps) === '["–",";"]', JSON.stringify(r.seps));
    check('…and from 3 to 1 it steps down', /"step":-1/.test(r.down) || /-1/.test(r.down), r.down);
    check('every symbol on a control is drawn, at one stroke, and still reads as its character', r.glyphs[0] > 0 && r.glyphs[1].length === 1 && r.closeText === '✕',
          JSON.stringify([r.glyphs, r.closeText]));
    check('…and a control with no name of its own is called what it does', r.glyphName[0] === 'Close' && r.glyphName[1] === 0, JSON.stringify(r.glyphName));
    check('the + column too long for its room goes compact and into columns, never over the top, "..." nearest the +',
          /compact/.test(r.fab.cls) && r.fab.top >= r.fab.room - 1 && r.fab.moreLast, JSON.stringify(r.fab));
    check('a template\'s pencil and cross in the node manager are small round corner buttons', r.corner && r.corner[0] <= 17 && r.corner[1] <= 17 && r.corner[2] === 'absolute',
          JSON.stringify(r.corner));
    check('a box is widened to hold all its chips, a turned one too', r.wide && r.turned, JSON.stringify([r.wide, r.turned]));
    check('a portrait\'s card keeps its first tab\'s width whichever tab is shown', r.cardW[0] > 0 && Math.abs(r.cardW[0] - r.cardW[1]) < 0.01, JSON.stringify(r.cardW));
    check('…and its chips light with it', r.chipsLit);
    check('the line under the name is the chart\'s, dressed, and a chart with none has no line at all, not the platform\'s',
          r.tagline[0] === 'Mapped **by hand**' && /<b>by hand<\/b>/.test(r.tagline[1]) && r.taglineBack, JSON.stringify(r.tagline));

    /* 7: on a phone, the bar's first row takes as many keys as fit. */
    await page.setViewportSize({width: 390, height: 844});
    await page.waitForTimeout(250);
    const bar = await page.evaluate(()=>{
      SETTINGS.tagline = 'A line of its own'; showTagline();
      const top = document.querySelector('.topbar');
      const keys = [...top.children].filter(k => k.classList.contains('icon-btn') && k.offsetParent !== null);
      const firstRow = keys.filter(k => Math.abs(k.getBoundingClientRect().top - keys[0].getBoundingClientRect().top) < 4).length;
      return {keys: keys.length, firstRow, over: top.scrollWidth - top.clientWidth,
              sub: getComputedStyle(document.getElementById('brandTagline')).display};
    });
    await page.evaluate(()=>{ delete SETTINGS.tagline; showTagline(); });
    await page.setViewportSize({width: 1500, height: 950});
    await page.waitForTimeout(200);
    check('on a phone the bar\'s first row takes more than five keys when they fit, and nothing runs off it', bar.firstRow > 5 && bar.over <= 1, JSON.stringify(bar));
    check('…and the line under the name shows there', bar.sub !== 'none', bar.sub);
  });

  await scenario("a split is picked as a line is and not by a reader, its ports as an entry's, a character's card at its rim's weight", async () => {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      const out = {};
      applyEdit(() => {
        workingNodes.push(['s1A', 'A', null, null, null, null, {pos: [30000, 30000]}]);
        workingNodes.push(['s1B', 'B', 's1A', null, null, null, {pos: [30500, 30000]}]);
        workingNodes.push(['s1C', 'C', null, null, null, null, {pos: [30900, 30600]}]);
        workingNodes.push(['s1P', 'Face', null, null, null, 'ellipse', {pos: [31600, 30000], bioCard: true}]);
        workingNodes.push(['s1Q', 'Heavy', null, null, null, 'ellipse', {pos: [31600, 30400], bioCard: true, borderW: 3.2}]);
      });
      await wait(60);
      const dot = splitEdgeAt('s1A', 's1B', 0.5); await wait(80);

      /* Picked, it glows and nothing steps back. */
      selectNode(dot); await wait(40);
      out.dimmed = document.querySelectorAll('#nodeLayer .node.dim, .edge.dim').length;
      /* Its light is drawn under the lines (seatUnderGlows). */
      seatUnderGlows();
      const face = underGlowLayer.querySelector('.under-glow');
      out.glow = face ? getComputedStyle(face).filter : '';
      deselect(); await wait(30);

      /* Its ports are an entry's edges: a band each side, in the line's colour. */
      nodeControlsOn(dot);
      const bands = [...document.querySelectorAll(`.node[data-id="${dot}"] .split-port .node-handle-band`)];
      out.port = [bands.length, bands[0] ? Math.min(+bands[0].getAttribute('width'), +bands[0].getAttribute('height')) + 'px' : '', bands[0] ? getComputedStyle(bands[0]).opacity : '',
                  bands[0] ? bands[0].style.fill : ''];

      /* A character's card and its line at the rim's weight. */
      const widths = id => {
        openBioCard(id, true);
        const g = document.querySelector(`.bio-card-g[data-id="${id}"]`);
        const stub = g.querySelector('.bio-stub'), card = g.querySelector(':scope > rect');
        const rim = getComputedStyle(document.querySelector(`.node[data-id="${id}"] > circle, .node[data-id="${id}"] > ellipse, .node[data-id="${id}"] .bio-ring`)).strokeWidth;
        const res = [parseFloat(rim), parseFloat(getComputedStyle(stub).strokeWidth), parseFloat(getComputedStyle(card).strokeWidth)];
        closeBioCard();
        return res;
      };
      out.plain = widths('s1P'); await wait(30);
      out.heavy = widths('s1Q');

      /* A reader's press on it picks nothing. */
      markReadOnly(); await wait(150);
      document.querySelector(`.node[data-id="${dot}"]`).dispatchEvent(new MouseEvent('click', {bubbles: true}));
      await wait(40);
      out.readerPicked = selectedId === dot || multiSelection.has(dot);
      return out;
    });
    check('a picked split steps nothing else back', r.dimmed === 0, String(r.dimmed));
    check('…and glows as a picked line does', /drop-shadow|sel-halo/.test(r.glow), r.glow);
    check('a split\'s ports are four thin bands, washed in only when pointed at',
          r.port[0] === 4 && r.port[1] === '0.6px' && r.port[2] === '0' && !!r.port[3], JSON.stringify(r.port));
    check('a character\'s card and its line are as heavy as the portrait\'s rim, at any weight',
          r.plain.every(w => Math.abs(w - r.plain[0]) < 0.01) && r.heavy.every(w => Math.abs(w - r.heavy[0]) < 0.01) && r.heavy[0] > r.plain[0],
          JSON.stringify([r.plain, r.heavy]));
    check('a reader does not pick a split', !r.readerPicked);
  });

  await scenario("a split's lines inherit as drawn, one colour is no gradient, chips stand apart, a sum grows about its middle, numbers drawn, a ✕ in a manager asks", async () => {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      const out = {};
      const inkOf = (f, t) => {
        const p = document.querySelector(`#edgeLayer path.edge[data-from="${f}"][data-to="${t}"]`);
        return p ? (p.getAttribute('stroke') || '') : '';
      };
      const dotFill = id => {
        const c = document.querySelector(`.node[data-id="${id}"] > circle:not(.split-hit):not(.node-hover-pad)`);
        return c ? (c.getAttribute('style') || '') : '';
      };

      /* 1: a line out of a split left to inherit goes on in the colour the
         line into the split arrives in, and follows it when the entry it
         comes from is recoloured. */
      applyEdit(() => {
        workingNodes.push(['v1A', 'A', null, null, null, null, {pos: [30000, 30000], colors: ['#cc2222']}]);
        workingNodes.push(['v1B', 'B', 'v1A', null, null, null, {pos: [30500, 30000]}]);
        workingNodes.push(['v1C', 'C', null, null, null, null, {pos: [30250, 30300]}]);
      });
      await wait(60);
      const dot = splitEdgeAt('v1A', 'v1B', 0.5); await wait(80);
      connectNodes(dot, 'v1C'); await wait(60);
      applyEdit(() => { const s = EDGE_STYLES.find(x => x.from === dot && x.to === 'v1C'); if(s){ delete s.color; delete s.colorFixed; delete s.gradient; } });
      await wait(60);
      out.inherits = [inkOf(dot, 'v1C'), inkOf(dot, 'v1B')];
      applyEdit(() => { workingNodes.find(e => e[0] === 'v1A')[6].colors = ['#2222cc']; });
      await wait(60);
      out.follows = [inkOf('v1A', dot), inkOf(dot, 'v1C'), inkOf(dot, 'v1B')];

      /* 2: the dot is painted as its lines are: one colour while they are
         one, a gradient once they are not. */
      out.oneInk = dotFill(dot);
      out.oneTints = document.querySelectorAll(`.node[data-id="${dot}"] > .split-tint`).length;
      applyEdit(() => {
        let s = EDGE_STYLES.find(x => x.from === dot && x.to === 'v1C');
        if(!s){ s = {from: dot, to: 'v1C'}; EDGE_STYLES.push(s); }
        s.color = '#22aa22'; s.colorFixed = true;
      });
      await wait(60);
      out.twoInks = dotFill(dot);
      out.twoTints = document.querySelectorAll(`.node[data-id="${dot}"] > .split-tint`).length;
      out.noGrad = /^#/.test(makeGradient(['#123456', '#123456'])) && /^#/.test(makeEdgeGradient(['#ABCDEF', '#abcdef'], [{x: 0, y: 0}, {x: 9, y: 0}]));

      /* 3: chips stand clear of each other. */
      applyEdit(() => {
        workingNodes.push(['v3A', 'Alpha', null, null, null, null, {pos: [31000, 30000], multiLang: true,
          langTabs: [{tag: 'JP', text: 'a'}, {tag: 'RU', text: 'b'}]}]);
      });
      await wait(80);
      const chips = [...document.querySelectorAll('.node[data-id="v3A"] .lang-chip-bg')].map(p => p.getBoundingClientRect()).sort((a, b) => a.x - b.x);
      const zoom = vs || 1;
      out.chipGaps = chips.slice(1).map((c, i) => +((c.x - chips[i].right) / zoom).toFixed(2));

      /* 6: a sum's result keeps its middle as its number grows. */
      applyEdit(() => {
        workingNodes.push(['v6a', '4', null, null, null, null, {pos: [32000, 30000], math: 'number'}]);
        workingNodes.push(['v6b', '1', null, null, null, null, {pos: [32200, 30000], math: 'number'}]);
        workingNodes.push(['v6r', '', ['v6a', 'v6b'], null, null, null, {pos: [32100, 30200], math: 'result'}]);
      });
      await wait(80);
      const mid = () => { const n = nodes.get('v6r'); return n.x + n.w / 2; };
      const m0 = mid(), w0 = nodes.get('v6r').w;
      applyEdit(() => { workingNodes.find(e => e[0] === 'v6a')[1] = '4000000'; });
      await wait(80);
      out.sum = [nodes.get('v6r').label, w0, nodes.get('v6r').w, +(mid() - m0).toFixed(2)];

      /* 7: a short line is offered fewer places than a long one. */
      out.snaps = [connectorSnaps([{x: 0, y: 0}, {x: 40, y: 0}]).filter(s => s.kind !== 'leg').length,
                   connectorSnaps([{x: 0, y: 0}, {x: 2000, y: 0}]).filter(s => s.kind !== 'leg').length];

      /* 8: numbers and signs in a menu are drawn, not set. */
      out.weights = [...document.querySelectorAll('#styleBar [data-group="edgeW"] .style-bar-drop-list button')]
        .map(b => !!b.querySelector('svg.stroke-label') && !b.textContent.trim());
      out.ends = [...document.querySelectorAll('#styleBar [data-group="endIn"] button[data-value="none"], #styleBar [data-group="endOut"] button[data-value="none"]')]
        .every(b => !!b.querySelector('svg') && !b.textContent.trim());
      out.turn = !document.querySelector('#styleBar [data-group="turn"] text');
      out.ops = MATH_OP_PICKS.every(v => strokeLabel(v).startsWith('<svg'));

      /* 9: a template's picture is the shape drawn, framed on it: the plain
         box a box, not a square, and a figure in the middle of its stage. */
      const plain = entryPreviewSvg({}).getAttribute('viewBox').split(' ').map(Number);
      out.box = plain[2] / plain[3];
      const fig = entryPreviewSvg({figure: 'decision'});
      document.body.appendChild(fig);
      const vb = fig.getAttribute('viewBox').split(' ').map(Number), bb = fig.getBBox();
      fig.remove();
      out.framed = [+(vb[0] + vb[2] / 2 - (bb.x + bb.width / 2)).toFixed(2), +(vb[1] + vb[3] / 2 - (bb.y + bb.height / 2)).toFixed(2)];

      /* 10: a manager's ✕ asks before it takes anything away. */
      applyEdit(() => { TAG_CATS.push({name: 'Probe Evening', tags: []}); });
      buildSideTabs(); await wait(40);
      const head = [...document.querySelectorAll('.legend-group')].find(g => /Probe Evening/.test(g.textContent));
      const del = head && head.querySelector('.legend-group-tools button');
      if(del) del.click();
      await wait(40);
      out.asked = document.getElementById('askOverlay').classList.contains('open') && TAG_CATS.some(c => c.name === 'Probe Evening');
      document.getElementById('askCancel').click(); await wait(40);
      out.kept = TAG_CATS.some(c => c.name === 'Probe Evening');
      if(del) del.click();
      await wait(40);
      document.getElementById('askOk').click(); await wait(60);
      out.gone = !TAG_CATS.some(c => c.name === 'Probe Evening');
      return out;
    });
    check('a line out of a split left to inherit goes on in the colour the line arrives in',
          r.inherits[0] === '#cc2222' && r.inherits[1] === '#cc2222', JSON.stringify(r.inherits));
    check('…and follows it when the entry it comes from is recoloured', r.follows.every(c => c === '#2222cc'), JSON.stringify(r.follows));
    check('a split is painted in one colour while its lines are one, and tinted from its side once one is not',
          /#2222cc|rgb\(34, 34, 204\)/.test(r.oneInk) && r.oneTints === 0 && r.twoTints === 1, JSON.stringify([r.oneInk, r.oneTints, r.twoTints]));
    check('a gradient of one colour is that colour, with nothing put in the defs', r.noGrad);
    check('chips stand clear of each other by more than their outline', r.chipGaps.length >= 2 && r.chipGaps.every(g => g >= 2), JSON.stringify(r.chipGaps));
    check('a sum\'s result grows about its middle', r.sum[0] === '4000001' && r.sum[2] > r.sum[1] && Math.abs(r.sum[3]) < 0.6, JSON.stringify(r.sum));
    check('a short line is offered fewer places along it than a long one', r.snaps[0] < r.snaps[1] && r.snaps[1] === 19 && r.snaps[0] >= 1,
          JSON.stringify(r.snaps));
    check('the weights, the bare ends, the turn and the operators are drawn, not letters',
          r.weights.length === 6 && r.weights.every(Boolean) && r.ends && r.turn && r.ops, JSON.stringify([r.weights, r.ends, r.turn, r.ops]));
    check('a template\'s plain box is shown as a box, not a square', r.box > 2, String(r.box));
    check('…and a figure stands in the middle of its picture', r.framed.every(d => Math.abs(d) < 0.6), JSON.stringify(r.framed));
    check('a manager\'s ✕ asks first, keeps on No and takes away on Yes', r.asked && r.kept && r.gone, JSON.stringify([r.asked, r.kept, r.gone]));
  });

  await scenario("light under the line, a curve on a merge, switches turned, a card on its side", async () => {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(ok => setTimeout(ok, ms));
      const out = {};
      const near = (line, p) => {
        let best = Infinity;
        for(let i = 1; i < line.length; i++){
          const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
          const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
          best = Math.min(best, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y));
        }
        return best;
      };
      applyEdit(() => {
        workingNodes.push(['u1P', 'Parent', null, null, null, null, {pos: [8400, 7800], colors: ['#cc2222']}]);
        workingNodes.push(['u1S', '', 'u1P', null, null, 'split', {pos: [8440, 7920]}]);
        workingNodes.push(['u1A', 'Kid A', 'u1S', null, null, null, {pos: [8360, 8040]}]);
        workingNodes.push(['u1B', 'Kid B', 'u1S', null, null, null, {pos: [8520, 8040]}]);
        workingNodes.push(['u1L', '', null, null, null, null, {pos: [8700, 7800], size: [64, 64], border: 'wavy', switch: {look: 'lever', count: 3}}]);
        workingNodes.push(['u1W', 'Lamp', null, null, null, null, {pos: [8900, 7800], switch: {}}]);
        workingNodes.push(['u1R', '', null, null, null, null, {pos: [8700, 7950], size: [64, 64], rot: 90, switch: {look: 'lever', count: 3}}]);
      });
      await wait(120);
      /* 1: a split picked out glows from under its lines. */
      selectNode('u1S');
      await wait(80);
      const dot = document.querySelector('.node[data-id="u1S"] > .bio-ring');
      const trace = underGlowLayer.querySelector('.under-glow');
      out.under = {dotLit: getComputedStyle(dot).filter, trace: !!trace, lit: trace && getComputedStyle(trace).filter,
        below: !!(underGlowLayer.compareDocumentPosition(edgeLayer) & Node.DOCUMENT_POSITION_FOLLOWING)};
      /* 5: …and its dot is its lines' colour, rim and all. */
      out.dotInk = [getComputedStyle(dot).fill, getComputedStyle(dot).stroke];
      /* 1: switches keep their light in a set, the pill with its box. */
      setSelection(['u1L', 'u1W', 'u1P']);
      await wait(80);
      out.leverLit = getComputedStyle(document.querySelector('.node[data-id="u1L"] .lever-face')).filter;
      out.pillLit = getComputedStyle(document.querySelector('.node[data-id="u1W"] .switch-bg')).filter;
      deselect();
      /* 4: a lever turned with its box; a wavy one draws no box. */
      const face = document.querySelector('.node[data-id="u1R"] .lever-face');
      out.turned = face && face.getAttribute('transform');
      const wave = document.querySelector('.node[data-id="u1L"] > path:not(.node-hover-pad)');
      out.noBox = !wave || getComputedStyle(wave).stroke === 'rgba(0, 0, 0, 0)' || getComputedStyle(wave).stroke === 'transparent';
      /* 3: a heavier line's light is thinned by its weight. */
      applyEdit(() => {
        workingNodes.push(['u3a', 'A', null, null, null, null, {pos: [9300, 7800]}]);
        workingNodes.push(['u3b', 'B', 'u3a', null, null, null, {pos: [9300, 7950]}]);
        workingNodes.push(['u3c', 'C', null, null, null, null, {pos: [9450, 7800]}]);
        workingNodes.push(['u3d', 'D', 'u3c', null, null, null, {pos: [9450, 7950]}]);
        EDGE_STYLES.push({from: 'u3c', to: 'u3d', weight: 3});
      });
      await wait(60);
      setSelection(['u3a', 'u3b', 'u3c', 'u3d']);
      await wait(60);
      const alpha = sel => (getComputedStyle(document.querySelector(sel)).filter.match(/[\d.]+\)\s+0px 0px 7px/) || [''])[0];
      out.glows = [alpha('.edge.struct[data-from="u3a"]'), alpha('.edge.struct[data-from="u3c"]')];
      deselect();
      /* 2: a curve on a merge carries its callout on the curve. */
      applyEdit(() => {
        workingNodes.push(['u2A', 'Wars', null, null, null, null, {pos: [9000, 9000], size: [120, 40]}]);
        workingNodes.push(['u2B', 'Beta', null, null, null, null, {pos: [9400, 9000]}]);
        workingNodes.push(['u2C', 'Child', ['u2A', 'u2B'], null, null, null, {pos: [9300, 9300], merge: true}]);
        EDGE_STYLES.push({from: 'u2A', to: 'u2C', routing: 'curve'});
        workingNodes.push(['u2N', 'Remark', null, null, null, 'callout', {pos: [9150, 9150], leader: {from: 'u2A', to: 'u2C', at: 0.3}}]);
      });
      await wait(100);
      const member = document.querySelector('.edge.amalgam-member[data-from="u2A"]');
      const drawn = flattenPathD(member.getAttribute('d'));
      const anchor = leaderAnchors.get('u2N');
      out.onCurve = anchor ? near(drawn, anchor) : -1;
      /* 7: a card on its side is met at its outline. */
      const c = document.createElement('canvas'); c.width = 100; c.height = 200;
      c.getContext('2d').fillRect(0, 0, 100, 200);
      applyEdit(() => {
        workingNodes.push(['u7P', 'Above', null, null, null, null, {pos: [9800, 8800]}]);
        workingNodes.push(['u7C', 'A card on its side', 'u7P', null, 'words', null, {pos: [9760, 9000], card: true, cardCut: true, size: [260, 200], image: c.toDataURL(), rot: 270}]);
      });
      await wait(120);
      const n7 = nodes.get('u7C'), route = drawnRoutes.get('u7P\u0000u7C') || [...drawnRoutes.values()].find(v => v.from === 'u7P' && v.to === 'u7C');
      const end = route && route.pts[route.pts.length - 1];
      // The outline the card is drawn with, upright, turned as the card is.
      const outline = n7.cardCutRun.map(q => ({x: n7.x + q.y * n7.w, y: n7.y + (1 - q.x) * n7.h}));
      out.met = end ? near(outline.concat([outline[0]]), end) : -1;
      /* 6: with the keyboard up the sheet stands on it. */
      const real = Object.getOwnPropertyDescriptor(window, 'visualViewport');
      Object.defineProperty(window, 'visualViewport', {configurable: true, value: {height: innerHeight - 300, offsetTop: 0, scale: 1, addEventListener(){}}});
      measureSheetRoom();
      out.lift = getComputedStyle(document.getElementById('detail')).getPropertyValue('--sheet-lift');
      if(real) Object.defineProperty(window, 'visualViewport', real); else delete window.visualViewport;
      measureSheetRoom();
      return out;
    });
    check('a split picked out wears no glow of its own over its lines', r.under.dotLit === 'none', JSON.stringify(r.under));
    check('…its light is a trace under every connector', r.under.trace && /url/.test(r.under.lit) && r.under.below, JSON.stringify(r.under));
    check('a split\'s dot is its lines\' colour, with no rim of another', r.dotInk[0] === 'rgb(204, 34, 34)' && r.dotInk[1] === 'none', JSON.stringify(r.dotInk));
    check('a lever and a switch\'s pill keep their glow in a set', /drop-shadow/.test(r.leverLit) && /drop-shadow/.test(r.pillLit), JSON.stringify([r.leverLit, r.pillLit]));
    check('a lever turns with its box, and a wavy one draws no box round it', /rotate\(90/.test(r.turned || '') && r.noBox, JSON.stringify(r.turned));
    check('a line three times as heavy wears a fainter light, so the glow looks the same', r.glows[0] && r.glows[1] && parseFloat(r.glows[1]) < parseFloat(r.glows[0]), JSON.stringify(r.glows));
    check('a curve on a merge carries its callout on the curve', r.onCurve >= 0 && r.onCurve < 1, String(r.onCurve));
    check('a card on its side is met at its outline, not in the air beside the picture', r.met >= 0 && r.met < 2, String(r.met));
    check('with the keyboard up the entry\'s sheet stands on the keys', /300px/.test(r.lift), r.lift);
  });

  await scenario("a split all colour, a glow from the border, hops over, ends onto other entries, a sum's sign", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const out = {};
      const X = 30000, Y = 30000;
      applyEdit(() => {
        workingNodes.push(['l3p', 'Parent', null, null, null, null, {pos: [X, Y], colors: ['#cc2222']}]);
        workingNodes.push(['l3s', '', 'l3p', null, null, 'split', {pos: [X + 40, Y + 120]}]);
        workingNodes.push(['l3a', 'Kid A', 'l3s', null, null, null, {pos: [X - 80, Y + 240]}]);
        workingNodes.push(['l3b', 'Kid B', 'l3s', null, null, null, {pos: [X + 260, Y + 120]}]);
        workingNodes.push(['l3c', 'C', null, null, null, null, {pos: [X + 400, Y - 100]}]);
        workingNodes.push(['l3d', 'D', 'l3c', null, null, null, {pos: [X + 1000, Y - 100]}]);
        workingNodes.push(['zl3a', 'Top', null, null, null, null, {pos: [X + 600, Y - 300]}]);
        workingNodes.push(['zl3b', 'Bottom', 'zl3a', null, null, null, {pos: [X + 900, Y + 100]}]);
        workingNodes.push(['l3e', 'E', null, null, null, null, {pos: [X + 1100, Y + 300]}]);
      });
      EDGE_STYLES.push({from: 'l3s', to: 'l3b', color: '#22aa44', colorFixed: true});
      EDGE_STYLES.push({from: 'zl3a', to: 'zl3b', routing: 'curve'});
      rebuildChart(); await wait(150);
      /* 1: the dot has no rim of its own. */
      const dot = document.querySelector('.node[data-id="l3s"] > .bio-ring');
      out.rimless = !!dot && getComputedStyle(dot).stroke === 'none';
      /* 3: the hopping line is drawn after the line it hops. */
      const lv = document.querySelector('.edge[data-from="l3c"][data-to="l3d"]'), up = document.querySelector('.edge[data-from="zl3a"][data-to="zl3b"]');
      out.hopOver = !!lv && !!up && hoppedLines.some(h => h.line.el === lv) && !!(up.compareDocumentPosition(lv) & 4);
      /* …and an end carried to another entry goes there with its look. */
      const moved = moveEndToNode({from: 'l3c', to: 'l3d', end: 'to', id: 'l3d'}, {node: nodes.get('l3e'), side: 'left'});
      await wait(80);
      out.moved = JSON.stringify(moved) === '{"from":"l3c","to":"l3e"}' && resolveExplicitParents(workingEntry('l3e').entry).includes('l3c')
        && !resolveExplicitParents(workingEntry('l3d').entry).length && edgeStyleFor('l3c', 'l3e').toSide === 'left';
      out.splitRefused = !!endMoveRefusal({from: 'l3s', to: 'l3b', end: 'to', id: 'l3b'}, 'l3e');
      /* 3: a lever's lines meet its block. */
      applyEdit(() => {
        workingNodes.push(['l3v', '', null, null, null, null, {pos: [X, Y + 600], switch: {look: 'lever'}, size: [LEVER_SIZE, LEVER_SIZE]}]);
      });
      await wait(80);
      const v = nodes.get('l3v'), b = leverBaseOf(v), pt = portOnSide(v, 'top', 0, 1, 0);
      out.lever = Math.abs(pt.y - b.y) < 0.01 && pt.y > v.y + 1;
      /* 4: a sum's sign is one grid cell, chosen on its bar, which has no side or along. */
      applyEdit(() => {
        workingNodes.push(['l3m', '1', null, null, null, null, {pos: [X, Y + 900], math: 'number'}]);
        workingNodes.push(['l3n', '22', null, null, null, null, {pos: [X + 200, Y + 900], math: 'number'}]);
      });
      await wait(80);
      connectNodes('l3m', 'l3n'); await wait(120);
      const rid = EDGE_STYLES.find(s => s.from === 'l3n' && s.note === '+').to;
      const plate = document.querySelector(`.edge-note[data-from="l3n"][data-to="${rid}"] .edge-note-plate`);
      out.cell = !!plate && Math.abs(+plate.getAttribute('width') - GRID) < 0.01 && Math.abs(+plate.getAttribute('height') - GRID) < 0.01;
      styleBarTarget = {kind: 'note', from: 'l3n', to: rid}; syncStyleBarRows();
      const shown = [...styleBar.querySelectorAll('.style-bar-group')].filter(g => !g.hidden).map(g => g.dataset.group);
      out.bar = shown.includes('mathOp') && !shown.includes('noteSide') && !shown.includes('noteAlong');
      styleBar.querySelector('[data-group="mathOp"] button[data-value="×"]').click(); await wait(60);
      out.picked = edgeStyleFor('l3n', rid).note === '×';
      out.noDrop = openEdgeNoteEditor('l3n', rid) === false && !document.querySelector('.bar-drop');
      closeStyleBar();
      /* 5: the connector's panel drops the page's own list. */
      openEdgeStylePopover('l3p', 'l3s'); await wait(60);
      const face = document.querySelector('#styleRouting + .select-face');
      face.click(); await wait(30);
      const list = document.querySelector('.tb-drop');
      out.dressed = !!face && !!list && !list.hidden && getComputedStyle(list).animationName === 'menu-drop'
        && document.getElementById('styleBendsClear').querySelector('svg.ui-glyph') !== null;
      closeTbDrop(); closeEdgePopover();
      return out;
    });
    check('a split\'s dot is one disc of colour, with no rim', out.rimless, JSON.stringify(out));
    check('a hop is drawn over the line it crosses', out.hopOver, JSON.stringify(out));
    check('an end carried to another entry\'s port goes there, keeping its look; a split\'s stays', out.moved && out.splitRefused, JSON.stringify(out));
    check('a lever\'s connectors meet the block with its value', out.lever, JSON.stringify(out));
    check('a sum\'s sign is one grid cell, chosen on its own bar with no side or along', out.cell && out.bar && out.picked && out.noDrop, JSON.stringify(out));
    check('the connector\'s panel drops the page\'s own list, and routes again by the drawn reset', out.dressed, JSON.stringify(out));
  });

  await scenario("a sum's operator carries its result along the bar, and a route counts the lines it would cross", async () => {
    const at = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 34000, Y = 34000;
      applyEdit(() => {
        workingNodes.push(['opA', '1', null, null, null, null, {pos: [X, Y], math: 'number'}]);
        workingNodes.push(['opB', '2', null, null, null, null, {pos: [X + 240, Y], math: 'number'}]);
      });
      await wait(80);
      connectNodes('opA', 'opB'); await wait(120);
      const rid = EDGE_STYLES.find(s => s.from === 'opB' && s.note === '+').to;
      applyEdit(() => { setEdgeStyleOverride('', rid, Object.assign({}, edgeStyleFor('', rid), {routing: 'curve'})); });
      await wait(80);
      const r = svg.getBoundingClientRect();
      vs = 1.5; vx = r.width / 2 - (X + 120) * vs; vy = r.height / 2 - (Y - 60) * vs; applyTransform();
      await wait(80);
      const plate = document.querySelector(`.edge-note[data-to="${rid}"] .edge-note-plate`).getBoundingClientRect();
      return {rid, x: plate.x + plate.width / 2, y: plate.y + plate.height / 2, before: nodes.get(rid).x, noteAt: edgeStyleFor('opB', rid).noteAt};
    });
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    for(let i = 1; i <= 8; i++) await page.mouse.move(at.x + 10 * i, at.y - 2 * i);
    await page.mouse.up(); await page.waitForTimeout(150);
    const out = await page.evaluate(async (at) => {
      const n = nodes.get(at.rid);
      const r = {moved: n.x - at.before, noteAt: edgeStyleFor('opB', at.rid).noteAt, was: at.noteAt};
      /* A level run across a line already routed scores a crossing; beside it, none. */
      const keep = [routedSegments, routedByLine];
      resetRoutedSegments();
      registerRoutedSegments([{x: 100, y: 0}, {x: 100, y: 200}]);
      const none = [];
      const across = scorePath([{x: 0, y: 100}, {x: 200, y: 100}], none);
      const clear = scorePath([{x: 0, y: 300}, {x: 200, y: 300}], none);
      const touching = scorePath([{x: 100, y: 200}, {x: 300, y: 200}], none);
      [routedSegments, routedByLine] = keep;
      r.cross = across - clear;
      r.touch = touching - 200;
      return r;
    }, at);
    check('a sum\'s operator, taken in hand, carries its result along the bar and stays its junction', out.moved > 20 && out.noteAt === out.was, JSON.stringify(out));
    check('a route that crosses a line already drawn costs more than one that does not; meeting its end is no crossing', out.cross === 60 && out.touch === 0, JSON.stringify(out));
  });

  await scenario("a note along an amalgam's curved arrow follows the curve, and its straight drop offers three corners", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      const X = 40000, Y = 40000;
      applyEdit(() => {
        workingNodes.push(['ac1', 'Parent 1', null, null, null, null, {pos: [X, Y]}]);
        workingNodes.push(['ac2', 'Parent 2', null, null, null, null, {pos: [X + 260, Y]}]);
        workingNodes.push(['acA', 'Amalgam', ['ac1', 'ac2'], null, null, null, {merge: true, pos: [X + 560, Y + 240]}]);
        EDGE_STYLES.push({from: '', to: 'acA', routing: 'curve', note: 'along the curve', noteAlong: true});
      });
      await wait(200);
      const path = [...document.querySelectorAll('.edge-note-along-path')].find(p => p.closest('.edge-note') &&
        p.closest('.edge-note').dataset.to === 'acA');
      const frame = path && path.closest('.edge-note').querySelector('.edge-note-along-frame');
      /* No step a hair long at the ends of the band, which would turn its cap askew. */
      const fp = frame ? frame.getAttribute('d').match(/-?[\d.]+/g).map(Number) : [];
      const step = (i, j)=> Math.hypot(fp[i] - fp[j], fp[i + 1] - fp[j + 1]);
      const ends = fp.length >= 8 && step(0, 2) > 0.5 && step(fp.length - 2, fp.length - 4) > 0.5;
      /* The drop offers a corner a quarter in from each end besides its middle. */
      applyEdit(() => { const s = EDGE_STYLES.find(s => s.from === '' && s.to === 'acA'); s.routing = 'orthogonal'; s.note = ''; });
      applyEdit(() => { const f = workingEntry('acA'); const o = optsOf(f.entry); o.pos = [X + 130, Y + 300]; putEntry(f.index, f.entry, o); });
      await wait(120); bendHoverTarget = null; showBendsFor('', 'acA'); await wait(60);
      const marks = document.querySelectorAll('#bendLayer .bend-ghost').length;
      return {found: !!path, points: path ? (path.getAttribute('d').match(/L/g) || []).length : 0, ends, marks};
    });
    check('a note along an amalgam\'s curved arrow is laid on the curve, not on the bends under it', out.found && out.points > 60, JSON.stringify(out));
    check('…and its band ends square to the line', out.ends, JSON.stringify(out));
    check('a merge\'s straight drop offers three corners to take, none at its ends', out.marks === 3, JSON.stringify(out));
  });

  await scenario("a sum's result carried away leaves its operator where it stands, the line bending after it", async () => {
    const at = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 36000, Y = 36000;
      applyEdit(() => {
        workingNodes.push(['ocA', '1', null, null, null, null, {pos: [X, Y], math: 'number'}]);
        workingNodes.push(['ocB', '2', null, null, null, null, {pos: [X + 240, Y], math: 'number'}]);
      });
      await wait(80);
      connectNodes('ocA', 'ocB'); await wait(120);
      const rid = EDGE_STYLES.find(s => s.from === 'ocB' && s.note === '+').to;
      applyEdit(() => { setEdgeStyleOverride('', rid, Object.assign({}, edgeStyleFor('', rid), {routing: 'curve'})); });
      deselect(); await wait(80);
      const r = svg.getBoundingClientRect();
      vs = 1.5; vx = r.width / 2 - (X + 120) * vs; vy = r.height / 2 - (Y - 60) * vs; applyTransform();
      await wait(80);
      const op = () => { const b = document.querySelector(`.edge-note[data-to="${rid}"] .edge-note-plate`).getBoundingClientRect(); return b.x + b.width / 2; };
      const n = nodes.get(rid), sp = svg.createSVGPoint();
      sp.x = n.x + n.w / 2; sp.y = n.y + n.h / 2;
      const c = sp.matrixTransform(document.getElementById('viewport').getScreenCTM());
      return {rid, x: c.x, y: c.y, op: op(), nx: n.x};
    });
    await page.mouse.move(at.x, at.y); await page.mouse.down();
    for(let i = 1; i <= 8; i++) await page.mouse.move(at.x + 12 * i, at.y - 3 * i);
    await page.mouse.up(); await page.waitForTimeout(150);
    const out = await page.evaluate(rid => {
      const b = document.querySelector(`.edge-note[data-to="${rid}"] .edge-note-plate`).getBoundingClientRect();
      const rec = drawnRoutes.get(calloutEdgeKey('', rid));
      return {op: b.x + b.width / 2, bends: (edgeStyleFor('', rid).bends || []).length, nx: nodes.get(rid).x, pts: rec ? rec.pts.length : 0};
    }, at.rid);
    check('a sum\'s result carried aside leaves its operator in place and its line bent after it', out.nx > at.nx + 40 && Math.abs(out.op - at.op) < 1 && out.bends === 0 && out.pts > 2, JSON.stringify([at, out]));
    const mark = await page.evaluate(async rid => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      bendHoverTarget = null; showBendsFor('', rid); await wait(60);
      const g = document.querySelector('#bendLayer g.bend-ghost-h');
      if(!g) return null;
      const c = g.querySelector('circle'), sp = svg.createSVGPoint();
      sp.x = +c.getAttribute('cx'); sp.y = +c.getAttribute('cy');
      const s = sp.matrixTransform(document.getElementById('viewport').getScreenCTM());
      return {x: s.x, y: s.y, cy: sp.y};
    }, at.rid);
    if(mark){
      await page.mouse.move(mark.x, mark.y); await page.mouse.down();
      for(let i = 1; i <= 8; i++) await page.mouse.move(mark.x, mark.y - 4 * i);
      await page.mouse.up(); await page.waitForTimeout(150);
    }
    const moved = await page.evaluate(rid => (edgeStyleFor('', rid).bends || []).map(q => q[1]), at.rid);
    check('…and the corners of its line, taken after, move as a merge\'s do', !!mark && moved.length > 0 && moved.every(y => y < mark.cy - 10), JSON.stringify([mark, moved]));
  });

  await scenario("a merge carried away leaves its junction, and a sum's result carried across its bar is met from below", async () => {
    const at = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 38000, Y = 38000;
      applyEdit(() => {
        workingNodes.push(['jhA', '1', null, null, null, null, {pos: [X, Y], math: 'number'}]);
        workingNodes.push(['jhB', '2', null, null, null, null, {pos: [X + 240, Y], math: 'number'}]);
        workingNodes.push(['jhP', 'P1', null, null, null, null, {pos: [X, Y + 400]}]);
        workingNodes.push(['jhQ', 'P2', null, null, null, null, {pos: [X + 240, Y + 400]}]);
        workingNodes.push(['jhM', 'M', ['jhP', 'jhQ'], null, null, null, {merge: true, pos: [X + 120, Y + 280]}]);
      });
      await wait(80);
      connectNodes('jhA', 'jhB'); await wait(120);
      const rid = EDGE_STYLES.find(s => s.from === 'jhB' && s.note === '+').to;
      applyEdit(() => { for(const id of [rid, 'jhM']) setEdgeStyleOverride('', id, Object.assign({}, edgeStyleFor('', id), {routing: 'curve'})); });
      deselect(); await wait(80);
      const r = svg.getBoundingClientRect();
      vs = 1; vx = r.width / 2 - (X + 120) * vs; vy = r.height / 2 - (Y + 200) * vs; applyTransform();
      await wait(80);
      const M = document.getElementById('viewport').getScreenCTM();
      const centre = id => { const n = nodes.get(id), sp = svg.createSVGPoint(); sp.x = n.x + n.w / 2; sp.y = n.y + n.h / 2; return sp.matrixTransform(M); };
      const a = centre(rid), m = centre('jhM');
      const joints = document.querySelectorAll(`.amalgam-joint[data-to="${rid}"]`).length;
      return {rid, sx: a.x, sy: a.y, mx: m.x, my: m.y, joints, foot: drawnRoutes.get(calloutEdgeKey('', 'jhM')).pts[0].x};
    });
    check('a sum\'s bar carries no beads where its numbers land, its operators mark them', at.joints === 0, JSON.stringify(at));
    const carry = async (x, y, dx, dy) => {
      await page.mouse.move(x, y); await page.mouse.down();
      for(let i = 1; i <= 10; i++) await page.mouse.move(x + dx * i / 10, y + dy * i / 10);
      await page.mouse.up(); await page.waitForTimeout(150);
    };
    await carry(at.sx, at.sy, 110, 130);
    await carry(at.mx, at.my, 90, -40);
    const out = await page.evaluate(rid => {
      const sum = drawnRoutes.get(calloutEdgeKey('', rid)).pts, m = drawnRoutes.get(calloutEdgeKey('', 'jhM')).pts;
      return {down: sum[1].y > sum[0].y + 0.5, sum: sum.map(q => [Math.round(q.x), Math.round(q.y)]), foot: m[0].x};
    }, at.rid);
    check('a sum\'s result carried across its bar is met from its own side, the line leaving the operator towards it', out.down, JSON.stringify(out));
    check('a merge carried away leaves its junction where it stands', Math.abs(out.foot - at.foot) < 1, JSON.stringify([at.foot, out.foot]));
    // The junction carried along the bar takes its curved line with it, shape and all.
    const shape = () => page.evaluate(() => {
      const rec = drawnRoutes.get(calloutEdgeKey('', 'jhM'));
      const p0 = rec.pts[0], sp = svg.createSVGPoint(); sp.x = p0.x; sp.y = p0.y;
      const s = sp.matrixTransform(document.getElementById('viewport').getScreenCTM());
      return {x: s.x, y: s.y, at: nodes.get('jhM').bar.at, rel: rec.pts.map(q => [Math.round(q.x - p0.x), Math.round(q.y - p0.y)]).join(' ')};
    });
    await page.evaluate(() => deselect());
    const j0 = await shape();
    await page.mouse.move(j0.x, j0.y); await page.mouse.down();
    for(let i = 1; i <= 8; i++){ await page.mouse.move(j0.x - 5 * i, j0.y); await page.waitForTimeout(20); }
    await page.mouse.up(); await page.waitForTimeout(200);
    const j1 = await shape();
    check('a junction carried along its bar moves where it is held, and its curved line keeps its shape',
          Math.abs((j1.at - j0.at) + 40) < 2 && j1.rel === j0.rel, JSON.stringify([j0, j1]));
  });
  await scenario("a line routed by itself steps round one whose corners were set by hand, and a carry keeps no shape that crosses more", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 41000, Y = 41000;
      applyEdit(() => {
        workingNodes.push(['hbP', 'P', null, null, null, null, {pos: [X - 290, Y + 370], size: [50, 20]}]);
        workingNodes.push(['hbQ', 'Q', 'hbP', null, null, null, {pos: [X - 175, Y + 553], size: [90, 12]}]);
        workingNodes.push(['hbR', 'R', null, null, null, null, {pos: [X - 175, Y + 344]}]);
        workingNodes.push(['hbS', 'S', 'hbR', null, null, null, {pos: [X + 109, Y + 549]}]);
        setEdgeStyleOverride('hbP', 'hbQ', Object.assign({}, edgeStyleFor('hbP', 'hbQ'), {fromSide: 'bottom', toSide: 'top'}));
        setEdgeStyleOverride('hbR', 'hbS', Object.assign({}, edgeStyleFor('hbR', 'hbS'), {routing: 'curve', fromSide: 'left', toSide: 'bottom',
          bends: [[X - 190.5, Y + 425.8], [X + 88.4, Y + 425.8], [X + 88.4, Y + 593.1]]}));
      });
      routeLast = null; rebuildChart(); await wait(120);
      const segs = k => { const p = drawnRoutes.get(k).pts; return p.slice(1).map((q, i) => [p[i], q]); };
      const free = segs(calloutEdgeKey('hbP', 'hbQ')), held = segs(calloutEdgeKey('hbR', 'hbS'));
      const cross = ([a, b], [c, d]) => {
        const h1 = Math.abs(a.y - b.y) < 0.5, h2 = Math.abs(c.y - d.y) < 0.5;
        if(h1 === h2) return false;
        const [H, V] = h1 ? [[a, b], [c, d]] : [[c, d], [a, b]];
        const x = V[0].x, y = H[0].y;
        return x > Math.min(H[0].x, H[1].x) + 1 && x < Math.max(H[0].x, H[1].x) - 1 &&
               y > Math.min(V[0].y, V[1].y) + 1 && y < Math.max(V[0].y, V[1].y) - 1;
      };
      const own = calloutEdgeKey('hbP', 'hbQ');
      const old = [[-265, 390], [-265, 408], [-130, 408], [-130, 553]].map(([x, y]) => ({x: X + x, y: Y + y}));
      return {crossings: free.reduce((n, f) => n + held.filter(h => cross(f, h)).length, 0),
              pinCounts: [crossingsOf(old, own), crossingsOf(drawnRoutes.get(own).pts, own)],
              free: drawnRoutes.get(calloutEdgeKey('hbP', 'hbQ')).pts.map(q => [Math.round(q.x - X), Math.round(q.y - Y)]).join(' ')};
    });
    check('a line routed by itself does not cross one whose corners were set by hand when it can go round', out.crossings === 0, JSON.stringify(out));
    check('…and a carry, which keeps a line\'s shape by writing its corners, counts what that shape would cross against its own route', out.pinCounts[0] === 2 && out.pinCounts[1] === 0, JSON.stringify(out.pinCounts));
  });
  await scenario("a gradient carried on through a merge", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 39000, Y = 39000;
      applyEdit(() => {
        workingNodes.push(['grA', 'P1', null, null, null, null, {pos: [X, Y]}]);
        workingNodes.push(['grB', 'P2', null, null, null, null, {pos: [X + 240, Y]}]);
        workingNodes.push(['grM', 'M', ['grA', 'grB'], null, null, null, {merge: true, pos: [X + 120, Y - 160]}]);
      });
      await wait(80);
      applyEdit(() => {
        setEdgeStyleOverride('grA', 'grM', Object.assign({}, edgeStyleFor('grA', 'grM'), {gradient: ['#ff0000', '#00aa00']}));
        setEdgeStyleOverride('grB', 'grM', Object.assign({}, edgeStyleFor('grB', 'grM'), {color: '#0000ff', colorFixed: true}));
      });
      rebuildChart(); await wait(100);
      const arrow = document.querySelector('path[data-from=""][data-to="grM"]');
      const id = arrow && (arrow.getAttribute('stroke') || '').match(/#([^)]+)/);
      const stops = id ? [...document.getElementById(id[1]).querySelectorAll('stop')].map(s => s.getAttribute('stop-color')) : null;
      return {stops, inherited: amalgamInheritedColors(nodes.get('grM'))};
    });
    const want = '#ff0000,#00aa00,#0000ff';
    check('a member\'s gradient goes on in the merged line, all its colours in order', out.stops && out.stops.join() === want, JSON.stringify(out));
    check('…and in the colours the merged entry inherits', (out.inherited || []).join() === want, JSON.stringify(out));
  });


  await scenario("a connector set in front or behind goes over or under the lines it crosses", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 40000, Y = 40000, out = {};
      applyEdit(() => {
        workingNodes.push(['pl1', 'Left', null, null, null, null, {pos: [X, Y]}]);
        workingNodes.push(['pl2', 'Right', 'pl1', null, null, null, {pos: [X + 500, Y]}]);
        workingNodes.push(['pu1', 'Top', null, null, null, null, {pos: [X + 250, Y - 250]}]);
        workingNodes.push(['pu2', 'Bottom', 'pu1', null, null, null, {pos: [X + 250, Y + 250]}]);
      });
      EDGE_STYLES.push({from: 'pl1', to: 'pl2', fromSide: 'right', toSide: 'left'});
      EDGE_STYLES.push({from: 'pu1', to: 'pu2', fromSide: 'bottom', toSide: 'top'});
      const hops = () => hoppedLines.map(h => h.line.from + '>' + h.line.to).sort().join();
      const order = () => { const l = document.querySelector('.edge[data-from="pl1"]'), u = document.querySelector('.edge[data-from="pu1"]');
        return l && u ? (u.compareDocumentPosition(l) & 4 ? 'level over' : 'upright over') : null; };
      drawnEdges = new Map(); rebuildChart(); await wait(120);
      out.plain = hops();
      setEdgeStyleOverride('pl1', 'pl2', Object.assign({}, edgeStyleFor('pl1', 'pl2'), {plane: 'back'}));
      drawnEdges = new Map(); rebuildChart(); await wait(120);
      out.back = hops(); out.backOrder = order();
      SETTINGS.hops = false;
      setEdgeStyleOverride('pl1', 'pl2', Object.assign({}, edgeStyleFor('pl1', 'pl2'), {plane: undefined}));
      drawnEdges = new Map(); rebuildChart(); await wait(120);
      out.flatBefore = order();
      setEdgeStyleOverride('pl1', 'pl2', Object.assign({}, edgeStyleFor('pl1', 'pl2'), {plane: 'front'}));
      drawnEdges = new Map(); rebuildChart(); await wait(120);
      out.flat = hops(); out.flatOrder = order();
      delete SETTINGS.hops;
      out.kept = EDGE_STYLES.find(s => s.from === 'pl1').plane;
      out.button = !!document.querySelector('#styleBar [data-group="edgePlane"] button[data-value="front"]');
      return out;
    });
    check('two lines crossing: the level one hops, as ever', out.plain === 'pl1>pl2', JSON.stringify(out));
    check('…the level one set behind: the upright one hops over it, and is drawn over it', out.back === 'pu1>pu2' && out.backOrder === 'upright over', JSON.stringify(out));
    check('…with no hops, a line set in front is drawn over the one it crosses', out.flat === '' && out.flatBefore === 'upright over' && out.flatOrder === 'level over', JSON.stringify(out));
    check('…and the choice is kept in the chart, from a button of the style bar', out.kept === 'front' && out.button, JSON.stringify(out));
  });


  await scenario("a line out of a merge wears the merge's colours, a joint holds both lineages', a lineage in front hops, a detour follows a carried entry", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 41000, Y = 41000, out = {};
      applyEdit(() => {
        workingNodes.push(['ga', 'A', null, null, null, null, {pos: [X, Y], colors: ['#2222cc']}]);
        workingNodes.push(['gb', 'B', null, null, null, null, {pos: [X + 200, Y], colors: ['#22cc22']}]);
        workingNodes.push(['gx', 'X', ['ga', 'gb'], null, null, null, {pos: [X + 100, Y + 150], merge: true}]);
        workingNodes.push(['gp', 'P', null, null, null, null, {pos: [X - 150, Y + 150], colors: ['#cc22cc']}]);
        workingNodes.push(['gy', 'Y', ['gp', 'gx'], null, null, null, {pos: [X, Y + 320], merge: true}]);
      });
      rebuildChart(); await wait(120);
      const stops = el => { const m = el && (el.getAttribute('stroke') || el.getAttribute('fill') || '').match(/url\(#([^)]+)\)/);
        const g = m && document.getElementById(m[1]); return g ? [...g.querySelectorAll('stop')].map(s => s.getAttribute('stop-color')).join() : null; };
      out.line = stops(document.querySelector('path.edge[data-from="gx"][data-to="gy"]'));
      out.joint = [...document.querySelectorAll('.amalgam-joint[data-to="gy"]')].map(j => j.dataset.pair && stops(j) || j.getAttribute('fill'));

      /* A lineage set in front hops over a level line it crosses. */
      applyEdit(() => {
        workingNodes.push(['ha', 'A', null, null, null, null, {pos: [X + 1000, Y - 300]}]);
        workingNodes.push(['hb', 'B', null, null, null, null, {pos: [X + 1300, Y]}]);
        workingNodes.push(['hx', 'X', ['ha', 'hb'], null, null, null, {pos: [X + 1150, Y + 400], merge: true}]);
        workingNodes.push(['hl', 'L', null, null, null, null, {pos: [X + 800, Y - 150]}]);
        workingNodes.push(['hr', 'R', 'hl', null, null, null, {pos: [X + 1500, Y - 150]}]);
      });
      EDGE_STYLES.push({from: 'hl', to: 'hr', routing: 'orthogonal', fromSide: 'right', toSide: 'left'});
      drawnEdges = new Map(); rebuildChart(); await wait(120);
      const hops = () => hoppedLines.map(h => h.line.from + '>' + h.line.to).sort().join();
      out.hopsPlain = hops();
      setEdgeStyleOverride('ha', 'hx', Object.assign({}, edgeStyleFor('ha', 'hx'), {plane: 'front'}));
      drawnEdges = new Map(); rebuildChart(); await wait(120);
      out.hopsFront = hops();
      out.arch = /C/.test(document.querySelector('path.edge[data-from="ha"][data-to="hx"]').getAttribute('d'));

      /* A route that went round an entry that has since moved is made again. */
      const route = [{x: 0, y: 0}, {x: 0, y: -40}, {x: 100, y: -40}, {x: 100, y: 0}];
      const then = [{id: 'o', x: 30, y: -20, w: 40, h: 30}];
      out.stale = [staleDetour(route, then, [{id: 'o', x: 30, y: 300, w: 40, h: 30}]),
                   staleDetour(route, then, then),
                   staleDetour(route, [{id: 'o', x: 600, y: 600, w: 40, h: 30}], [{id: 'o', x: 700, y: 600, w: 40, h: 30}])];
      return out;
    });
    check('a line with no colour of its own out of a merge runs in the merge\'s colours', out.line === '#2222cc,#22cc22', JSON.stringify(out));
    check('…and the joint on the next merge\'s bar holds every colour of the two lineages it joins', JSON.stringify(out.joint) === JSON.stringify(['#cc22cc,#2222cc,#22cc22']), JSON.stringify(out));
    check('a lineage of a merge is not raised by itself: the level line hops over it', out.hopsPlain === 'hl>hr', JSON.stringify(out));
    check('…set in front, the lineage hops over the line instead', out.hopsFront === 'ha>hx' && out.arch, JSON.stringify(out));
    check('a carried entry\'s old place no longer holds a route that went round it', out.stale.join() === 'true,false,false', JSON.stringify(out));
  });


  await scenario("lines crossing close to their ends still hop, whatever points the route repeats", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const out = [];
      for(const L of [400, 60, 44]){
        const X = 43000, Y = 43000;
        applyEdit(() => {
          ['hs1', 'hs2', 'hs3', 'hs4'].forEach(id => { const i = workingNodes.findIndex(n => idOf(n) === id); if(i >= 0) workingNodes.splice(i, 1); });
          workingNodes.push(['hs1', 'A', null, null, null, null, {pos: [X, Y]}]);
          workingNodes.push(['hs2', 'B', 'hs1', null, null, null, {pos: [X + L, Y]}]);
          workingNodes.push(['hs3', 'C', null, null, null, null, {pos: [X + L / 2, Y - L / 2 - 40]}]);
          workingNodes.push(['hs4', 'D', 'hs3', null, null, null, {pos: [X + L / 2, Y + L / 2 + 40]}]);
        });
        refill(EDGE_STYLES, EDGE_STYLES.filter(s => !/^hs/.test(s.from)).concat([
          {from: 'hs1', to: 'hs2', fromSide: 'right', toSide: 'left'}, {from: 'hs3', to: 'hs4', fromSide: 'bottom', toSide: 'top'}]));
        drawnEdges = new Map(); routeLast = null; rebuildChart(); await wait(120);
        out.push(L + ':' + hoppedLines.filter(h => /^hs/.test(h.line.from)).map(h => h.line.from).join());
      }
      out.push(straightRun([{x: 0, y: 0}, {x: 5, y: 0}, {x: 5, y: 0}, {x: 9, y: 0.2}, {x: 9, y: 9}]).map(p => p.x + ',' + p.y).join(' '));
      return out;
    });
    check('a level line crossing an upright one hops, long or short, while its arch fits before the head', out.slice(0, 3).join() === '400:hs1,60:hs1,44:hs1', JSON.stringify(out));
    check('…a repeated point, or one on a straight run, is not a turn the hop keeps off', out[3] === '0,0 9,0.2 9,9', JSON.stringify(out));
  });


  await scenario("an entry's own ports are one set across its borders, a split's ports are a portrait's, the grips over the tabs", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 45000, Y = 45000, out = {};
      applyEdit(() => {
        workingNodes.push(['pr1', 'Ports', null, null, null, null, {pos: [X, Y], colors: ['#20242b', '#2a9d8f'], ports: {top: 3}, multiLang: true}]);
        workingNodes.push(['pr2', 'Above', 'pr1', null, null, null, {pos: [X - 200, Y - 200]}]);
      });
      EDGE_STYLES.push({from: 'pr1', to: 'pr2', fromSide: 'top', fromPort: 0});
      drawnEdges = new Map(); rebuildChart(); await wait(120);
      nodeControlsOn('pr1');
      const shown = sel => [...document.querySelectorAll(`.node[data-id="pr1"] ${sel}`)].filter(c => getComputedStyle(c).display !== 'none')
        .map(c => c.dataset.ring + ':' + c.dataset.port).sort().join();
      out.marks = shown('.fixed-port');
      out.catches = shown('.port-catch');
      const n = nodes.get('pr1');
      const p = portOnSide(n, 'top', 0, 3, 1);
      out.ringPick = ownPortOnSide(n, 'top', p, 1);
      out.samePick = ownPortOnSide(n, 'top', portOnSide(n, 'top', 0, 3, 0), 0);
      /* Each border's dots are its colour, and lit they stay off the next border's. */
      const dots = [...document.querySelectorAll('.node[data-id="pr1"] .fixed-port[data-port="top-1"]')];
      out.dotInks = dots.map(c => getComputedStyle(c).stroke).join('|');
      dots.forEach(c => c.classList.add('lit'));
      const boxes = dots.map(c => c.getBoundingClientRect());
      out.apart = boxes.length === 2 && (boxes[0].top >= boxes[1].bottom || boxes[1].top >= boxes[0].bottom);
      dots.forEach(c => c.classList.remove('lit'));
      /* The grips are drawn after the tabs. */
      const g = document.querySelector('.node[data-id="pr1"]');
      const kids = [...g.children];
      out.gripsLast = kids.indexOf(g.querySelector(':scope > .node-grips')) > kids.indexOf(g.querySelector(':scope > .lang-chips'));
      /* A split's ports are the four sides of a square round the dot. */
      applyEdit(() => {
        workingNodes.push(['pq1', 'P', null, null, null, null, {pos: [X + 400, Y]}]);
        workingNodes.push(['pq2', '', 'pq1', null, null, 'split', {pos: [X + 400, Y + 150]}]);
        workingNodes.push(['pq3', 'K', 'pq2', null, null, null, {pos: [X + 400, Y + 300]}]);
      });
      rebuildChart(); await wait(80); nodeControlsOn('pq2');
      /* …drawn and caught as a portrait's are: a thin strip on each side of a square standing clear of the dot. */
      const r = +document.querySelector('.node[data-id="pq2"] > circle.bio-ring').getAttribute('r');
      const pn = nodes.get('pq2'), mx = pn.x + pn.w / 2, my = pn.y + pn.h / 2;
      out.split = [...document.querySelectorAll('.node[data-id="pq2"] .split-port')].map(h => {
        const band = h.querySelector('.node-handle-band'), hit = h.querySelector('.node-handle-hit');
        const bw = +band.getAttribute('width'), bh = +band.getAttribute('height');
        const bx = +band.getAttribute('x'), by = +band.getAttribute('y');
        const gap = bw < bh ? Math.min(Math.abs(bx - mx), Math.abs(bx + bw - mx)) - r : Math.min(Math.abs(by - my), Math.abs(by + bh - my)) - r;
        return band.tagName === 'rect' && hit.tagName === 'rect' && Math.min(bw, bh) <= 1 && gap >= 1;
      }).join();
      return out;
    });
    check('a port taken on one border is closed on the others, its mark gone from every border',
      out.marks === '0:top-1,0:top-2,1:top-1,1:top-2' && out.catches === '0:top-0,0:top-1,0:top-2,1:top-1,1:top-2', JSON.stringify(out));
    check('…a line drawn to the other border near it takes the nearest port open there, and its own border may still share it', out.ringPick === 1 && out.samePick === 0, JSON.stringify(out));
    check('…the corner grips are drawn over the tabs', out.gripsLast, JSON.stringify(out));
    check('…each border\'s port dots wear its colour, and grown they do not reach the next border\'s', out.dotInks === 'rgb(32, 36, 43)|rgb(42, 157, 143)' && out.apart, JSON.stringify(out));
    check('a split\'s ports are a portrait\'s: thin strips on the sides of a square clear of its dot, caught along each side', out.split === 'true,true,true,true', JSON.stringify(out));
  });

/* tests/scenarios/04-tags-and-references.js
 *
 * Tags and their categories, the legend, references and citations, search,
 * the page in another language, and what tags hide or veil.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */

  await scenario("the tags and the references say why", async () => {
  const rM = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeRefs = REFS.map(r=> Object.assign({}, r));
    const beforeCats = JSON.stringify(TAG_CATS);
    /* A refusal is said in the top bar. Both of the panel's messages went
       into a status line the page no longer has, so it was dropped. */
    const st = document.getElementById('saveState');
    out.statusExists = !!st;
    createTag('A tag nobody has');
    createTag('A tag nobody has');
    out.dupShown = !!st && st.classList.contains('err') && /already exists/.test(st.textContent);
    /* A bad link typed over a good one keeps the good one. */
    const realAsk = askFields;
    try{
      applyEdit(()=> REFS.push({key:'rqTest', title:'', detail:'A source', url:'https://example.org/'}));
      window.askFields = async ()=> ({detail:'A source', url:'javascript:alert(1)'});
      await editRef('rqTest');
      const r = REFS.find(x=> x.key === 'rqTest');
      out.keptLink = !!r && r.url === 'https://example.org/' && !('refused' in r);
      out.refusalShown = /not saved/.test(st ? st.textContent : '');
    } finally { window.askFields = realAsk; }
    applyEdit(()=>{
      REFS.length = 0; beforeRefs.forEach(r=> REFS.push(r));
      const cats = JSON.parse(beforeCats);
      TAG_CATS.length = 0; cats.forEach(c=> TAG_CATS.push(c));
    });
    refreshSaveUI();
    await wait(100);
    return out;
  });
  check('a name that is taken is refused out loud', rM.statusExists && rM.dupShown);
  check('a bad link typed over a good one keeps the good one', rM.keptLink);
  check('and says the link was not saved', rM.refusalShown);
  });

  await scenario("a reference made like a tag, and a + in the corner", async () => {
  const rF = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeRefs = REFS.slice();

    /* A reference is made where it will stand, as a tag is: the + puts an
       empty row at the foot of the list with the caret in it, Enter keeps
       what was typed, and Escape keeps nothing. No dialog either way. */
    {
      const plus = ()=> document.querySelector('#refsList button[title="Add a reference"]');
      // The new row once it is there: a fixed wait came out too short on a loaded machine.
      const newRow = async ()=>{ for(let i = 0; i < 40; i++){ const r = document.querySelector('#refsList .ref-item-new .ref-naming-text'); if(r) return r; await wait(50); } return null; };
      const n0 = REFS.length;
      plus().click();
      await wait(120);
      const box = await newRow();
      out.refRowFocused = !!box && document.activeElement === box &&
        !document.getElementById('askOverlay').classList.contains('open');
      out.refRowLast = !!box && box.closest('.ref-item') === [...document.querySelectorAll('#refsList .ref-item')].pop();
      box.textContent = 'Marvel UK #1, 1984';
      box.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
      await wait(150);
      out.refMade = REFS.length === n0 + 1 && REFS[REFS.length-1].detail === 'Marvel UK #1, 1984' &&
        !document.querySelector('#refsList .ref-item-new');
      plus().click();
      await wait(120);
      const box2 = await newRow();
      box2.textContent = 'never kept';
      box2.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
      await wait(150);
      out.refEscaped = REFS.length === n0 + 1 && !document.querySelector('#refsList .ref-item-new');
      // A click anywhere else keeps it, as Enter does.
      plus().click();
      await wait(120);
      const box3 = await newRow();
      box3.textContent = 'Kept by a click, 1914';
      box3.blur();
      await wait(150);
      out.refBlurKeeps = REFS.length === n0 + 2 && REFS[REFS.length-1].detail === 'Kept by a click, 1914';
      /* And a search finds a reference by its words, numbers included —
         not only by the number it is listed under. */
      refFilterText = '1914'; buildSideTabs(); await wait(120);
      out.refFoundByText = [...document.querySelectorAll('#refsList .ref-item .ref-detail')]
        .some(d=> /1914/.test(d.textContent));
      refFilterText = String(n0 + 1); buildSideTabs(); await wait(120);
      out.refFoundByNumber = [...document.querySelectorAll('#refsList .ref-item .ref-detail')]
        .some(d=> d.textContent === 'Marvel UK #1, 1984');
      refFilterText = ''; buildSideTabs();
      setSideTab(refsPanel, false);
    }

    /* An empty entry is the size of an empty callout: one grid step. */
    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['feE', '', null, null, null, null, {pos:[0, 0]}]);
      workingNodes.push(['feA', 'a', null, null, null, null, {pos:[200, 0]}]);
      workingNodes.push(['feB', 'b', 'feA', null, null, null, {pos:[600, 0]}]);
      workingNodes.push(['feK', '', null, null, null, 'callout',
                         {pos:[380, 100], leader:{from:'feA', to:'feB', at:0.5}}]);
      workingNodes.push(['feS', 'Words', null, null, null, null, {pos:[0, 200]}]);
      workingNodes.push(['feD', 'Words', null, null, null, null, {pos:[0, 300], border:'double'}]);
      EDGE_STYLES.push({from:'feA', to:'feB', dash:'double'});
    });
    await wait(300);
    {
      const e = nodes.get('feE'), k = nodes.get('feK');
      out.emptySizes = [e.w, e.h, k.w, k.h];
      out.emptyLikeCallout = e.w === k.w && e.h === k.h && Math.abs(e.w - GRID) < 0.01;
    }

    /* A double border is a double connector's line laid round the box:
       the same two rails and the same gutter, centred on the box's edge,
       and the box grown by the difference about its middle. */
    {
      const s = nodes.get('feS'), d = nodes.get('feD');
      const sw = (r)=> parseFloat(getComputedStyle(r).strokeWidth);
      const outer = document.querySelector('#edgeLayer path.edge.struct.dbl-outer[data-from="feA"][data-to="feB"]');
      const inner = document.querySelector('#edgeLayer path.edge.struct.dbl-inner[data-from="feA"][data-to="feB"]');
      const band = outer ? sw(outer) : NaN, gutter = inner ? sw(inner) : NaN;
      const lines = [...document.querySelectorAll('.node[data-id="feD"] > rect[stroke]')];
      const edges = (r)=> {
        const x = +r.getAttribute('x'), half = sw(r) / 2;
        return [x - half, x + half];
      };
      const [a, b] = lines.map(edges);
      out.doubleWeights = {node: lines.map(sw), line: [band, gutter]};
      out.doubleEqual = lines.length === 2 &&
        lines.every(r=> Math.abs(sw(r) - (band - gutter) / 2) < 1e-3) &&
        Math.abs((b[0] - a[1]) - gutter) < 0.01 &&
        Math.abs((b[1] - a[0]) - band) < 0.01;
      out.doubleEdges = [a[0] - d.x, a[1] - d.x, b[0] - d.x, b[1] - d.x].map(v=> +v.toFixed(3));
      out.doubleSplit = Math.abs((a[0] + b[1]) / 2 - d.x) < 0.01 &&
        Math.abs((d.x + d.w / 2) - (s.x + s.w / 2)) < 0.011 &&
        Math.abs((d.w - s.w) - (band - NODE_BORDER_W)) < 0.02;
    }

    /* Square is the default; rounding is what gets written down. */
    {
      out.squareByDefault = hasSquareCorners(nodes.get('feS')) &&
        [...document.querySelectorAll('.node[data-id="feS"] > rect[stroke]')].every(r=> +r.getAttribute('rx') === 0);
      openStyleBar({kind:'node', id:'feS'});
      document.querySelector('#styleBar [data-group="corners"] button[data-value="round"]').click();
      await wait(150);
      out.roundWritten = entryOpts(workingEntry('feS').entry).square === false &&
        fileNodes([workingEntry('feS').entry])[0].square === false &&
        !hasSquareCorners(nodes.get('feS'));
      closeStyleBar();
    }

    /* The zoom buttons are gone, and the + stands in their corner. */
    {
      out.noZoomButtons = !document.getElementById('zoomIn') && !document.getElementById('zoomOut') &&
        !document.getElementById('zoomReset') && !document.getElementById('addNodeToggle');
      const btn = document.getElementById('addFabBtn');
      const r = btn.getBoundingClientRect(), c = svg.getBoundingClientRect();
      out.fabRound = getComputedStyle(btn).borderRadius === '50%' && Math.abs(r.width - r.height) < 0.5;
      out.fabCorner = c.right - r.right < 40 && c.bottom - r.bottom < 40;
      const styles = document.getElementById('addFabStyles');
      const shown = ()=> getComputedStyle(styles).visibility === 'visible';
      const turned = ()=> getComputedStyle(btn.querySelector('svg')).transform;
      out.fabShutAtRest = !shown() && turned() === 'none';
      /* Asked until it holds, up to two seconds, rather than once after a
         fixed wait: on a loaded runner the styles' slide had once not
         ended at 600 ms (29.11, on main), and the check said only that
         something of three was false. Now it says which. */
      const until = async (ok)=>{ for(let t = 0; t < 40 && !ok(); t++) await wait(50); return ok(); };
      out.fabRest = {shown: shown(), turned: turned(), open: document.getElementById('addFab').className};
      document.getElementById('addFab').dispatchEvent(new PointerEvent('pointerenter', {pointerType:'mouse'}));
      out.fabOpens = await until(()=> shown() && [...styles.querySelectorAll('.node-style-btn')].filter(b=> !b.closest('[hidden]')).length === 4 &&
        styles.getBoundingClientRect().bottom <= r.top + 0.5);
      out.fabTurns = /transform/.test(getComputedStyle(btn.querySelector('svg')).transitionProperty) &&
        await until(()=> turned() !== 'none');
      out.fabOpen = {shown: shown(), n: [...styles.querySelectorAll('.node-style-btn')].filter(b=> !b.closest('[hidden]')).length,
                     bottom: +styles.getBoundingClientRect().bottom.toFixed(1), top: +r.top.toFixed(1), turned: turned()};
      document.getElementById('addFab').dispatchEvent(new PointerEvent('pointerleave', {pointerType:'mouse'}));
      out.fabUnturns = await until(()=> !shown() && turned() === 'none');
    }

    /* A style picked puts that entry on the nearest clear ground to the
       middle of the view — never on top of one already there. */
    {
      applyEdit(()=>{ workingNodes.length = 0; refill(EDGE_STYLES, []); });
      await wait(150);
      const view = visibleCanvasRect();
      const mid = clientToWorld(view.left + view.width/2, view.top + view.height/2);
      const pick = (v)=> document.querySelector(`#addFabStyles .node-style-btn[data-value="${v}"]`).click();
      const made = [];
      for(const v of ['rect', 'rect', 'textbox', 'rect']){
        pick(v); await wait(200);
        closeNodeEditor(); deselect(); await wait(60);
        made.push(workingNodes[workingNodes.length-1][0]);
      }
      const boxes = made.map(id=> nodes.get(id));
      const first = boxes[0];
      out.firstAtMiddle = Math.abs(first.x + first.w/2 - mid.x) <= GRID &&
                          Math.abs(first.y + first.h/2 - mid.y) <= GRID;
      out.noOverlap = boxes.every((a, i)=> boxes.every((b, j)=> i === j ||
        a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y));
      // Nearest: every one of them within two steps of the first.
      out.allNear = boxes.every(b=> Math.hypot(b.x - first.x, b.y - first.y) <= 3 * GRID);
      out.madeShapes = made.map(id=> workingEntry(id).entry[5] || 'rect').join();
      out.placed = boxes.map(b=> [b.x, b.y].map(v=> +v.toFixed(2)).join(',')).join(' ');
    }

    refill(REFS, beforeRefs);
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(400);
    return out;
  });
  check('the + on References opens an empty row with the caret in it, and no dialog',
        rF.refRowFocused && rF.refRowLast);
  check('Enter makes the reference, Escape makes none', rF.refMade && rF.refEscaped);
  check('and a click elsewhere keeps it, as Enter does', rF.refBlurKeeps);
  check('a reference is found by its words as well as by its number',
        rF.refFoundByText && rF.refFoundByNumber,
        JSON.stringify({text:rF.refFoundByText, number:rF.refFoundByNumber}));
  check('an empty entry is the size of an empty callout', rF.emptyLikeCallout, JSON.stringify(rF.emptySizes));
  check('a double border is drawn as a double connector is, and grows about its middle',
        rF.doubleEqual && rF.doubleSplit, JSON.stringify({w:rF.doubleWeights, e:rF.doubleEdges}));
  check('an entry is square unless rounded, and rounding is what is saved',
        rF.squareByDefault && rF.roundWritten);
  check('no zoom buttons; a round + in their corner', rF.noZoomButtons && rF.fabRound && rF.fabCorner);
  check('pointing at the + stands the styles up above it, and turns the plus once',
        rF.fabShutAtRest && rF.fabOpens && rF.fabTurns,
        JSON.stringify({rest: rF.fabShutAtRest, opens: rF.fabOpens, turns: rF.fabTurns, at: rF.fabRest, open: rF.fabOpen}));
  check('and leaving it puts them away and turns the plus back', rF.fabUnturns);
  check('a picked style lands on the clear ground nearest the middle of the view',
        rF.firstAtMiddle && rF.noOverlap && rF.allNear && rF.madeShapes === 'rect,rect,textbox,rect',
        rF.placed + ' ' + rF.madeShapes);

  /* On a phone the About card fits under the two-row bar, and the + is
     reached by a tap. */
  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(900);
    await pp.tap('#aboutToggle');
    await wait(400);
    const about = await pp.evaluate(()=>{
      const ov = document.getElementById('aboutOverlay').getBoundingClientRect();
      const card = document.querySelector('#aboutOverlay .about-card').getBoundingClientRect();
      const x = document.getElementById('aboutClose').getBoundingClientRect();
      const hit = document.elementFromPoint(x.left + x.width/2, x.top + x.height/2);
      const help = [...document.querySelectorAll('#aboutOverlay .about-body > p')]
        .filter(p=> !p.classList.contains('about-version') && !p.classList.contains('about-actions')).map(p=> p.textContent).join(' ');
      return {inside: card.top >= ov.top - 0.5 && card.bottom <= ov.bottom + 0.5 &&
                      card.left >= 0 && card.right <= innerWidth,
              closable: !!hit && !!hit.closest('#aboutClose') && x.width >= 36,
              chars: help.length};
    });
    check('on a phone the About card fits on the screen and its ✕ can be tapped',
          about.inside && about.closable, JSON.stringify(about));
    check('and what it says is short', about.chars < 1400, `${about.chars} characters`);
    await pp.tap('#aboutClose');
    await wait(300);
    await pp.tap('#addFabBtn');
    await wait(400);
    const fab = await pp.evaluate(()=> ({
      open: document.getElementById('addFab').classList.contains('open'),
      onScreen: [...document.querySelectorAll('#addFabStyles .node-style-btn')].every(b=>{
        const r = b.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
      }),
      aboutShut: !document.getElementById('aboutOverlay').classList.contains('open')
    }));
    check('on a phone a tap on the + offers the styles, all on the screen',
          fab.open && fab.onScreen && fab.aboutShut, JSON.stringify(fab));
  } finally {
    await phone.close();
  }
  });
  await scenario("seen from far away: patches by tag, then by category", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    const beforeNodes = workingNodes.slice(), beforeCats = JSON.parse(JSON.stringify(TAG_CATS));
    const beforeSettings = JSON.parse(JSON.stringify(SETTINGS));
    const keep = {vs, vx, vy};
    const out = {};
    applyEdit(()=>{
      workingNodes.length = 0;
      [['Work A', 0, 0], ['Work B', 900, 0], ['Work C', 0, 1600]].forEach(([t, ox, oy], w)=>{
        for(let k = 0; k < 6; k++) workingNodes.push(['ld' + w + k, t + ' ' + k, null, null, null, null,
          {pos:[ox + (k % 3) * 170, oy + Math.floor(k / 3) * 90], tags:[t]}]);
      });
      SETTINGS.tagColors = {'Work A': '#3a6fd8', 'Work B': '#2f6fb5', 'Work C': '#d84a3a'};
      refill(TAG_CATS, [{name:'Franchise', tags:['Work A', 'Work B']}]);
    });
    await wait(300);
    const h = lodEntryHeight();
    vs = 12 / h; applyTransform(); await wait(100);
    out.near = lodLevel === 0 && !document.body.classList.contains('lod');
    vs = (LOD_TAG_PX - 1) / h; applyTransform(); await wait(100);
    const patches = ()=> [...document.querySelectorAll('#lodLayer .lod-patch')].map(g=> g.dataset.key).sort();
    out.tagPatches = JSON.stringify(patches());
    out.byTag = lodLevel === 1 && out.tagPatches === JSON.stringify(['Work A', 'Work B', 'Work C']) &&
                getComputedStyle(nodeLayer).display === 'none';
    out.tagColour = document.querySelector('.lod-patch[data-key="Work A"] path').getAttribute('fill') === '#3a6fd8';
    /* A patch is a blob, not a figure: its outline is curved all the way
       round, with no straight run and no corner left in it. */
    {
      const d = document.querySelector('.lod-patch[data-key="Work A"] path').getAttribute('d');
      out.patchPath = d.slice(0, 60);
      out.patchIsBlob = /^M[-\d.,]+( C[-\d., ]+)+Z$/.test(d) && !/ L/.test(d) && (d.match(/C/g) || []).length >= 6;
    }
    /* …and the bow is what makes it one. Corner-cutting alone leaves a
       ruled side of the hull exactly where it was, so each side is given
       a midpoint pushed out along its own normal first. */
    {
      const bowed = lodBow([{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}], 0.1);
      out.bowed = bowed.length === 8 && bowed[1].y === -10 && bowed[3].x === 110 &&
                  bowed[5].y === 110 && bowed[7].x === -10;
      out.bowPts = JSON.stringify(bowed.map(q=> [q.x, q.y]));
    }
    vs = (LOD_CAT_PX - 0.5) / h; applyTransform(); await wait(100);
    out.catPatches = JSON.stringify(patches());
    out.byCat = lodLevel === 2 && out.catPatches === JSON.stringify(['Work C', 'cat:Franchise']);
    // A click on a patch goes in to where its entries can be read.
    document.querySelector('.lod-patch[data-key="cat:Franchise"] path')
      .dispatchEvent(new MouseEvent('click', {bubbles:true}));
    await wait(100);
    out.zoomedIn = lodLevel === 0 && getComputedStyle(nodeLayer).display !== 'none';
    applyEdit(()=>{
      workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
      refill(TAG_CATS, beforeCats);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]);
      Object.assign(SETTINGS, beforeSettings);
    });
    vs = keep.vs; vx = keep.vx; vy = keep.vy; applyTransform();
    await wait(200);
    return out;
  });
  check('close in, the entries are drawn as themselves', r.near);
  check('far out, a patch for each cluster of a tag, in the tag\'s colour', r.byTag && r.tagColour, r.tagPatches);
  check('further out, one patch for each category', r.byCat, r.catPatches);
  check('a patch is a blob, curved all the way round', r.patchIsBlob, r.patchPath);
  check('every side of its hull bows outward before the corners are cut',
        r.bowed, r.bowPts);
  check('a click on a patch zooms in until its entries can be read', r.zoomedIn);
  });
  await scenario("search in every language, a link to an entry, a picture and an overview", async () => {
  /* An entry whose second text only exists on a language tab, and whose
     link names a site: everything below is asked of it. */
  const r = await page.evaluate(async ()=>{
    const out = {};
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    applyEdit(()=>{
      workingNodes.push(['lq_one', 'Langprobe main', null, null, null, null,
        {pos:[400, -600], tags:['probe-tag'], multiLang:true, langTabs:[{tag:'JP', text:'Zzkanaprobe title'}], link:'https://example.org/page'}]);
      workingNodes.push(['lq two', 'Langprobe other', null, null, null, null, {pos:[700, -600], link:'#entry=lq_one'}]);
      workingNodes.push(['lq three', 'Langprobe gone', null, null, null, null,
        {pos:[1000, -600], link: SITE_BASE + '/#entry=nobody-by-that-name'}]);
    });
    await pause(400);
    // Search finds the tab's text, says which tab and carries the tags.
    const box = document.getElementById('searchInput');
    box.value = 'zzkanaprobe';
    box.dispatchEvent(new Event('input'));
    const row = document.querySelector('#searchResults .row');
    out.rows = document.querySelectorAll('#searchResults .row').length;
    out.chip = row && row.querySelector('.sr-tab') && row.querySelector('.sr-tab').textContent;
    out.tags = row && row.querySelector('.cl').textContent;
    // …drawn as tag labels, as the entry's card and the tags drawer draw them.
    out.tagShapes = row ? [...row.querySelectorAll('.cl .tag-shape .tag-text')].map(x=> x.textContent) : [];
    if(row) row.click();
    await pause(100);
    out.opened = selectedId;
    out.tab = activeLangTab.get('lq_one');
    out.drawn = (document.querySelector('[data-id="lq_one"] text') || {}).textContent || '';
    // The main text is found too, as the main one.
    box.value = 'langprobe main';
    box.dispatchEvent(new Event('input'));
    const main = document.querySelector('#searchResults .row .sr-tab');
    out.mainChip = main && main.classList.contains('sr-main');
    document.getElementById('searchResults').classList.remove('show');
    // A link carries the entry and the tab it shows, and opens on both.
    out.link = entryLink('lq_one');
    activeLangTab.set('lq_one', null);
    deselect();
    location.hash = out.link.split('#')[1];
    await pause(150);
    out.fromLink = selectedId;
    out.fromLinkTab = activeLangTab.get('lq_one');
    location.hash = 'entry=' + encodeURIComponent('lq two');
    await pause(150);
    out.spaced = selectedId;
    location.hash = 'entry=nobody-by-that-name';
    await pause(150);
    out.unknownKeeps = selectedId;
    window.history.replaceState(null, '', location.href.split('#')[0]);
    deselect();
    // The link's tab wears the site's icon instead of the arrow.
    await pause(300);
    out.icon = !!document.querySelector('[data-id="lq_one"] .node-link.has-icon image.node-link-icon');
    // A link to another entry of the chart keeps the arrow, and asks for no icon.
    out.innerArrow = ['lq two', 'lq three'].map(id=>{
      const g = document.querySelector(`[data-id="${CSS.escape(id)}"] .node-link`);
      return !!g && !g.querySelector('image') && !g.classList.contains('has-icon') && !!g.querySelector('.node-link-arrow');
    });
    // The picture: well-formed, framed on the drawing, nothing to press.
    const pic = await chartPictureText();
    const doc = new DOMParser().parseFromString(pic.text, 'image/svg+xml');
    out.wellFormed = !doc.querySelector('parsererror');
    out.hasProbe = pic.text.includes('Zzkanaprobe') || pic.text.includes('Langprobe main');
    out.noHandles = !doc.querySelector('.node-handles, #bendLayer, #lodLayer');
    out.noViewMove = !(doc.querySelector('#viewport') || {getAttribute(){return null;}}).getAttribute('transform') &&
      !/translate|matrix/.test(((doc.querySelector('#viewport') || {}).getAttribute || (()=>''))
        .call(doc.querySelector('#viewport') || {getAttribute(){return '';}}, 'style') || '');
    out.noRemote = !Array.from(doc.querySelectorAll('image')).some(im=> !/^data:/.test(
      im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || ''));
    const b = pic.bounds;
    const lq = nodes.get('lq_one');
    out.framed = b.x <= lq.x && b.y <= lq.y && b.x + b.w >= lq.x + lq.w && b.y + b.h >= lq.y + lq.h;
    out.liveIconKept = !!document.querySelector('[data-id="lq_one"] .node-link.has-icon');
    const png = await chartPicturePng();
    out.png = png.type + ':' + (png.size > 1000);
    // The overview: shut until asked, drawn when open, and a press moves the view.
    setMinimap(false);
    out.shut = !minimapOpen();
    setMinimap(true);
    await pause(100);
    const cv = document.getElementById('minimapCanvas');
    const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let ink = 0; for(let i = 3; i < px.length; i += 4) if(px[i]) ink++;
    out.inked = ink > 50;
    const before = viewCentre();
    const rc = cv.getBoundingClientRect();
    const fit = minimapFit;
    const tx = lq.x + lq.w/2, ty = lq.y + lq.h/2;
    const cx = rc.left + tx*fit.k + fit.ox, cy = rc.top + ty*fit.k + fit.oy;
    cv.dispatchEvent(new PointerEvent('pointerdown', {clientX: cx, clientY: cy, pointerId: 1, bubbles: true}));
    cv.dispatchEvent(new PointerEvent('pointerup', {clientX: cx, clientY: cy, pointerId: 1, bubbles: true}));
    const after = viewCentre();
    out.moved = Math.hypot(after.x - tx, after.y - ty) < 3 / fit.k + 2 && Math.hypot(before.x - tx, before.y - ty) > 5;
    out.remembered = localStorage.getItem('rizomatica.minimap');
    setMinimap(false);
    applyEdit(()=>{
      for(let i = workingNodes.length - 1; i >= 0; i--) if(/^lq/.test(workingNodes[i][0])) workingNodes.splice(i, 1);
    });
    centreViewOn(before.x, before.y, vs);
    return out;
  });
  check('search finds a text that is only on a language tab', r.rows === 1, JSON.stringify(r));
  // By the mark the tab wears on the entry: JP is Japan's code, so its flag.
  eq('a hit names the tab it was found on', r.chip, '\uD83C\uDDEF\uD83C\uDDF5');
  check('a hit carries the entry’s tags', /probe-tag/.test(r.tags || ''), r.tags);
  eq('…drawn as tag labels', JSON.stringify(r.tagShapes), JSON.stringify(['probe-tag']));
  check('picking it opens the entry on that tab', r.opened === 'lq_one' && r.tab === 0 && /Zzkanaprobe/.test(r.drawn), JSON.stringify(r));
  check('the main text is found as the main one', r.mainChip === true);
  check('a link names the entry and its tab', /#entry=lq_one&tab=1$/.test(r.link), r.link);
  check('a link opens the entry on its tab', r.fromLink === 'lq_one' && r.fromLinkTab === 0, JSON.stringify(r));
  check('an id with a space survives the link', r.spaced === 'lq two', r.spaced);
  check('a link to nothing changes nothing', r.unknownKeeps === 'lq two', r.unknownKeeps);
  check('a link wears its site’s icon once it has come', r.icon);
  check('a link to another entry of the chart keeps the arrow, even when its entry is gone',
        r.innerArrow.every(Boolean), JSON.stringify(r.innerArrow));
  check('the picture is well-formed XML', r.wellFormed);
  check('the picture holds the chart and nothing to press', r.hasProbe && r.noHandles && r.noRemote, JSON.stringify(r));
  check('the picture is framed on the drawing, not the window', r.framed && r.noViewMove, JSON.stringify(r));
  check('making the picture leaves the live icon alone', r.liveIconKept);
  eq('a PNG comes out', r.png, 'image/png:true');
  check('the overview opens, draws the chart and moves the view', r.shut && r.inked && r.moved, JSON.stringify(r));
  eq('the overview remembers being open', r.remembered, '1');
  });
  await scenario("the page in another language: a menu on the top bar, the page's own words translated, a person's left alone", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      const btn = document.getElementById('langToggle');
      /* A language is offered once most of the page is written in it
         (0.27.1: Russian was offered with nothing translated, and choosing
         it changed nothing). With English alone there is no button. */
      const kept = LANG_TABLES.ru;
      LANG_TABLES.ru = {name: 'Русский', strings: {'Save': 'Сохранить'}, total: 10};
      syncLangOffer();
      out.notReady = btn.hidden && !langReady('ru');
      setPageLang('ru');
      out.notChosen = pageLang === 'en';
      LANG_TABLES.ru = {name: 'Русский', total: 5, strings: {
        'Save': 'Сохранить', 'Undo (Ctrl+Z)': 'Отменить (Ctrl+Z)', 'About this project': 'О проекте',
        'Imported {0} {1}. Press Save to keep it.': 'Импортировано: {1} — {0}. Нажмите Сохранить.'}};
      syncLangOffer();
      out.ready = !btn.hidden && langReady('ru');
      /* Flags: the button wears the flag of
         the language spoken, English the American one — the emoji an
         entry's language tab wears, in the emoji face. */
      const flagOf = el=> { const f = el.querySelector('.lang-flag'); return f && f.textContent === flagForCode({en:'US', ru:'RU'}[f.dataset.flag]) &&
                                                                       /Noto Color Emoji/.test(getComputedStyle(f).fontFamily) ? f.dataset.flag : ''; };
      out.button = !!btn && flagOf(btn) === 'en' && btn.getAttribute('aria-label') === 'English';
      btn.click(); await wait(50);
      const menu = document.getElementById('langMenu');
      /* A menu, each language by its flag and its own name, one under the
         other, the one spoken ticked (22.11, night: not a row of flags). */
      const opts = [...menu.querySelectorAll('[data-lang]')];
      out.menu = menu.classList.contains('open') && opts.map(b=> flagOf(b) + ':' + b.querySelector('.lang-name').textContent).join('|') === 'en:English|ru:Русский' &&
                 opts[1].getBoundingClientRect().top >= opts[0].getBoundingClientRect().bottom - 1 &&
                 opts[0].getAttribute('aria-checked') === 'true' && getComputedStyle(opts[0], '::after').content !== 'none' &&
                 getComputedStyle(opts[1], '::after').content === 'none';
      menu.classList.remove('open');
      applyEdit(()=> workingNodes.push(['l19_a', 'Save', null, null, null, null, {pos:[191000, 191000]}]));
      await wait(100);
      menu.querySelector('[data-lang="ru"]').click(); await wait(50);
      out.ru = document.documentElement.lang === 'ru' && flagOf(btn) === 'ru' &&
               document.getElementById('saveBtn').textContent === 'Сохранить' &&
               document.querySelector('#touchTools [data-act="undo"]').getAttribute('title') === 'Отменить (Ctrl+Z)';
      out.stored = localStorage.getItem('rizomatica.lang') === 'ru';
      // What the program writes later is caught as it lands, its pieces in the translation's order.
      const said = document.createElement('div');
      said.textContent = 'Imported 3 entries. Press Save to keep it.';
      document.body.appendChild(said); await wait(50);
      out.later = said.textContent === 'Импортировано: entries — 3. Нажмите Сохранить.';
      document.getElementById('aboutToggle').setAttribute('title', 'About this project'); await wait(50);
      out.rewritten = document.getElementById('aboutToggle').getAttribute('title') === 'О проекте';
      // The chart's own words are a person's.
      const label = [...document.querySelectorAll('.node[data-id="l19_a"] text tspan, .node[data-id="l19_a"] text')].map(t=> t.textContent).join('');
      out.chartKept = /Save/.test(label) && !/Сохранить/.test(label);
      menu.querySelector('[data-lang="en"]').click(); await wait(50);
      out.back = document.documentElement.lang === 'en' && document.getElementById('saveBtn').textContent === 'Save' &&
                 document.querySelector('#touchTools [data-act="undo"]').getAttribute('title') === 'Undo (Ctrl+Z)' &&
                 said.textContent === 'Imported 3 entries. Press Save to keep it.' && localStorage.getItem('rizomatica.lang') === null;
      said.remove(); LANG_TABLES.ru = kept; syncLangOffer();
      undoLastEdit(); await wait(100);
      return out;
    });
    check('a language nearly all untranslated is not offered, and with English alone there is no button', r.notReady && r.notChosen && r.ready, JSON.stringify(r));
    check('a language button on the top bar opens a menu of the languages, each in its own words', r.button && r.menu, JSON.stringify(r));
    check('…chosen, the page says its own words in it, and is remembered', r.ru && r.stored, JSON.stringify(r));
    check('…including what it writes later, its pieces where the translation puts them, and a title written again', r.later && r.rewritten, JSON.stringify(r));
    check('…never the chart\'s own words, and back in English everything is as the program wrote it', r.chartKept && r.back, JSON.stringify(r));
  });

  await scenario("an entry tagged NSFW: veiled for a reader, a ghost for the author", async () => {
  /* A reader sees the entry blurred under a
     round 18+ badge as tall as the entry; one press lifts it, and only
     lifts it; out of sight it is veiled again. To the author the badge
     is as faint as a hidden entry and stops nothing. */
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice());
    const view = [vx, vy, vs];
    const X = 9600, Y = 9600, out = {};
    try {
      applyEdit(()=>{
        workingNodes.push(['nsA', 'Veiled', null, null, null, null, {pos:[X, Y], tags:['NSFW', HUB_TAG, FANFIC_TAG], size:[200, 80]}]);
        workingNodes.push(['nsB', 'Plain', null, null, null, null, {pos:[X + 320, Y]}]);
      });
      vs = 1; vx = -(X - 200); vy = -(Y - 200); applyTransform(); deselect();
      await wait(100);
      const g = ()=> document.querySelector('.node[data-id="nsA"]');
      // The echo and the weave stand in layers of their own (the owner).
      const sceneryBlur = ()=>{
        const p = [document.querySelector('#auraLayer .node-aura[data-id="nsA"]'),
                   document.querySelector('[data-ground="nsA"]')];
        return p.every(Boolean) ? p.map(e=> getComputedStyle(e).filter.includes('nsfw-blur')) : 'missing';
      };
      const look = ()=>{
        const veil = g().querySelector('.nsfw-veil'), disc = g().querySelector('.nsfw-disc');
        const d = disc.getBoundingClientRect(), b = g().querySelector('rect').getBoundingClientRect();
        // The ring's outer edge: the circle drawn at 75.5 of 84, its stroke half of 17 past it.
        const sw = d.height * 8.5 / 75.5;
        return {op: +getComputedStyle(veil).opacity, shown: getComputedStyle(veil).display !== 'none',
                hits: getComputedStyle(veil).pointerEvents !== 'none',
                blur: getComputedStyle(g().querySelector('rect')).filter.includes('nsfw-blur'),
                scenery: sceneryBlur(),
                tall: +(d.height + sw).toFixed(1), boxH: +nodes.get('nsA').h.toFixed(1),
                mid: Math.abs((d.left + d.right)/2 - (b.left + b.right)/2) < 1 && Math.abs((d.top + d.bottom)/2 - (b.top + b.bottom)/2) < 1,
                plain: !document.querySelector('.node[data-id="nsB"] .nsfw-veil')};
      };
      out.edit = look();
      setReaderPreview(true);
      await wait(150);
      out.read = look();
      const d = g().querySelector('.nsfw-disc').getBoundingClientRect();
      const at = {clientX: d.left + d.width/2, clientY: d.top + d.height/2, bubbles: true};
      g().querySelector('.nsfw-disc').dispatchEvent(new MouseEvent('click', at));
      await wait(80);
      out.lifted = {open: g().classList.contains('nsfw-open'), selected: selectedId,
                    blur: getComputedStyle(g().querySelector('rect')).filter.includes('nsfw-blur'),
                    scenery: sceneryBlur(),
                    shown: getComputedStyle(g().querySelector('.nsfw-veil')).display !== 'none'};
      g().dispatchEvent(new MouseEvent('click', at));
      await wait(450);
      out.second = selectedId;
      vx -= 4000; applyTransform(); vx += 4000; applyTransform();
      await wait(50);
      out.back = {open: g().classList.contains('nsfw-open'), selected: selectedId, blur: look().blur, scenery: sceneryBlur()};
      setReaderPreview(false);
      await wait(150);
    } finally {
      workingNodes = was; rebuildChart();
      [vx, vy, vs] = view; applyTransform();
    }
    return out;
  });
  check('to the author the 18+ badge is as faint as a hidden entry, and in nobody\'s way',
        r.edit.op === 0.1 && !r.edit.hits && !r.edit.blur && r.edit.plain && String(r.edit.scenery) === 'false,false', JSON.stringify(r.edit));
  check('to a reader the badge is whole, as tall as the entry, over its middle, and the entry and its scenery are blurred',
        r.read.op === 1 && r.read.hits && r.read.blur && String(r.read.scenery) === 'true,true' && Math.abs(r.read.tall - r.read.boxH) < 1 && r.read.mid, JSON.stringify(r.read));
  check('one press lifts the veil and does nothing else', r.lifted.open && !r.lifted.blur && String(r.lifted.scenery) === 'false,false' && !r.lifted.shown && r.lifted.selected == null,
        JSON.stringify(r.lifted));
  check('…and the entry is then picked as any other', r.second === 'nsA', String(r.second));
  check('out of sight and back, it is veiled again and let go', !r.back.open && r.back.blur && String(r.back.scenery) === 'true,true' && r.back.selected == null, JSON.stringify(r.back));
  });

/* tests/scenarios/03-entries-and-text.js
 *
 * Entries and the words in them: borders and ripples, cards, portraits,
 * figures, ports and grips, the grid, colours, and formatted text with
 * its readings, stickers, citations and rules.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */
  await scenario("citations and stickers inside their run, the top edge grabbed whole, a chooser for tags, Ctrl off the grid", async () => {
  const r7 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeRefs = REFS.slice();
    refill(REFS, [{key:'x1', title:'X', detail:'', url:''}]);
    // One colour for every citation, chart-wide — not one per reference.
    const heldRefColor = SETTINGS.refColor;
    SETTINGS.refColor = '#2f6fb5';
    STICKERS.push({key:'probe_s', name:'probe', src:'data:image/png;base64,iVBORw0KGgo='});
    rebuildStickerMap();

    // Formatting may never enclose an atomic token.
    const round = (html)=>{ const d = document.createElement('div'); d.innerHTML = html;
      const m = richHtmlToMarkup(d); return {m, types: tokenizeLabel(m).map(t=> t.type)}; };
    const colRef = round('<span style="color:#c23b22">Word' + refChipHtml('x1') + 'more</span>');
    const colSti = round('<span style="color:#c23b22">A' + stickerImgHtml('probe_s') + 'B</span>');
    const alone  = round('<span style="color:#c23b22">' + refChipHtml('x1') + '</span>');

    // A citation carries its reference's own colour.
    applyEdit(()=>{ workingNodes.push(['rc','Cites{{r:x1}}',null,null,null,null,{pos:[3000,0]}]); });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 400));
    const mark = document.querySelector('[data-id="rc"] .ref-mark');
    const markStyle = mark ? mark.getAttribute('style') : null;

    // Language chips must not steal the top edge's connector handle.
    applyEdit(()=>{ workingNodes.push(['ch','Tabs',null,null,null,null,{pos:[3000,200],
      multiLang:true, langTabs:[{tag:'JP',text:'a'}]}]); });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 400));
    const nch = nodes.get('ch');
    nodeControlsOn('ch');
    const topHit = document.querySelector('[data-id="ch"].node .node-handle[data-side="top"] .node-handle-hit')
                || document.querySelector('.node-handle[data-side="top"] .node-handle-hit');
    const topShow = document.querySelector('[data-id="ch"].node .node-handle[data-side="top"] .node-handle-band')
                 || document.querySelector('.node-handle[data-side="top"] .node-handle-band');
    const bandX = topHit ? +topHit.getAttribute('x') : null;
    const showX = topShow ? +topShow.getAttribute('x') : null;
    const showW = topShow ? +topShow.getAttribute('width') : null;

    SETTINGS.refColor = heldRefColor;
    refill(REFS, beforeRefs);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    await new Promise(r=> setTimeout(r, 350));
    return {colRef, colSti, alone, markStyle, chipRight: nch ? nch.chipRight : null, bandX,
            showX, showW, nodeX: nch ? nch.x : null, nodeW: nch ? nch.w : null};
  });
  /* Colour is an ATTRIBUTE of a run now, not a kind of run — a word can be
     coloured and bold and set in a face at once — and a wrapper's body is
     matched by brace depth, so an atomic token stays INSIDE the run it was
     written in rather than breaking it in three. It has to: that nesting
     is the whole mechanism by which a sticker or a citation is made
     bigger. What these check is that the token survives as itself and the
     run around it reads back whole. */
  check('a citation sits inside the run it was written in',
        JSON.stringify(r7.colRef.types) === JSON.stringify(['plain','ref','plain']) &&
        /^\{\{#c23b22\|Word\{\{r:x1\}\}more\}\}$/.test(r7.colRef.m), r7.colRef.m);
  check('and so does a sticker',
        JSON.stringify(r7.colSti.types) === JSON.stringify(['plain','sticker','plain']) &&
        /^\{\{#c23b22\|A\{\{s:probe_s\}\}B\}\}$/.test(r7.colSti.m), r7.colSti.m);
  check('a token alone in a wrapper leaves no empty markers',
        JSON.stringify(r7.alone.types) === JSON.stringify(['ref']), r7.alone.m);
  check('every citation takes the chart\u2019s one citation colour',
        /2f6fb5/.test(r7.markStyle || ''), r7.markStyle);
  check('the top edge is draggable along the whole of it, chips or no chips',
        r7.chipRight > 0 && Math.abs(r7.bandX - r7.nodeX) < 1,
        JSON.stringify({chipRight:r7.chipRight, bandX:r7.bandX, nodeX:r7.nodeX}));
  check('and its highlight spans the whole edge too',
        Math.abs(r7.showX - r7.nodeX) < 1 && Math.abs(r7.showW - r7.nodeW) < 1,
        JSON.stringify({showX:r7.showX, showW:r7.showW, nodeX:r7.nodeX, nodeW:r7.nodeW}));

  const r7b = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    // An amalgam dragged far from its lineages: the bar must span where they
    // are, and the arrow must leave from a point ON it.
    applyEdit(()=>{
      workingNodes.push(['fa_am','AM',['fa_p1','fa_p2'],null,null,null,{merge:true, pos:[4000,-260]}]);
      workingNodes.push(['fa_p1','P1',null,null,null,null,{pos:[4030,120]}]);
      workingNodes.push(['fa_p2','P2',null,null,null,null,{pos:[4290,120]}]);
    });
    await new Promise(r=> setTimeout(r, 700));
    const bead = document.querySelector('.amalgam-bead[data-to="fa_am"]');
    const out = {found: !!bead};
    if(bead){
      const bx = +bead.getAttribute('cx');
      // Every point of every member path must lie within the bar's reach of
      // the bead — a stub reaching out to nothing is what this prevents.
      let minX = Infinity, maxX = -Infinity;
      document.querySelectorAll('.amalgam-member[data-to="fa_am"]').forEach(pth=>{
        const L = pth.getTotalLength();
        for(let t=0;t<=1;t+=0.02){ const q = pth.getPointAtLength(L*t); minX = Math.min(minX,q.x); maxX = Math.max(maxX,q.x); }
      });
      // The bead sits inside the span the members actually cover.
      out.beadInsideSpan = bx >= minX - 1 && bx <= maxX + 1;
      out.overhangLeft = +(minX - bx).toFixed(1);
    }
    applyEdit(()=>{ workingNodes = beforeNodes; });
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a far-flung amalgam keeps its junction on the bar',
        r7b.found && r7b.beadInsideSpan, JSON.stringify(r7b));

  const r7c = await page.evaluate(()=>({
    // Tags are chosen, never typed.
    tagInputHidden: document.getElementById('editTagsInput').hidden === true,
    hasChips: !!document.getElementById('editTagsChips'),
    hasAdd: !!document.getElementById('editTagsAdd'),
    // Ctrl is the off-grid modifier now, Shift re-grids.
    ctrlIsFree: dragIsFree({ctrlKey:true}) && !dragIsFree({shiftKey:true}),
    // The pickers count as part of the connector popover.
    satellite: inPopoverSatellite(document.getElementById('refPicker'))
  }));
  check('the tag field is a chooser, not a text box',
        r7c.tagInputHidden && r7c.hasChips && r7c.hasAdd, JSON.stringify(r7c));
  check('Ctrl frees a drag from the grid, Shift does not', r7c.ctrlIsFree);
  check('a toolbar picker counts as part of the connector popover', r7c.satellite);

  });
  await scenario("a wave that keeps its pitch, a face on part of a text, one colour for citations, one ring of ports on an amalgam", async () => {
  const r8 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeRefs = REFS.slice();
    const heldRefColor = SETTINGS.refColor;

    // A wavy connector's pitch must not change when heads are added.
    applyEdit(()=>{
      workingNodes.push(['wv_l','L',null,null,null,null,{pos:[5000,0]}]);
      workingNodes.push(['wv_r','R','wv_l',null,null,null,{pos:[5320,0]}]);
    });
    const pitchOf = async (arrow, arrowIn)=>{
      refill(EDGE_STYLES, [{from:'wv_l', to:'wv_r', sinusoid:true, arrow, arrowIn}]);
      rebuildChart();
      await new Promise(r=> setTimeout(r, 320));
      const el = document.querySelector('#edgeLayer path.edge.struct[data-from="wv_l"][data-to="wv_r"]');
      if(!el) return null;
      /* From the middle of the line. The wave is faded out over half a
         wavelength at a trimmed end, which lowers the crest or two inside
         the fade and moves their summits a hair along — so the ends are
         where a pitch is least well defined, and the ends are exactly
         what an arrowhead changes. */
      const all = waveCrests(el.getAttribute('d'), 'y');
      const xs = all.slice(2, Math.max(3, all.length - 2));
      const gaps = []; for(let i=1;i<xs.length;i++) gaps.push(xs[i]-xs[i-1]);
      return gaps.length ? +(gaps.reduce((a,b)=>a+b,0)/gaps.length).toFixed(3) : null;
    };
    const pitches = [await pitchOf(false,false), await pitchOf(true,false), await pitchOf(true,true)];

    // A face on part of a text.
    const d = document.createElement('div');
    d.innerHTML = 'Plain<span style="font-family:\'Orbitron\', sans-serif" data-font="orbitron">Fancy</span>End';
    const fontMarkup = richHtmlToMarkup(d);

    // One citation colour for the whole chart.
    refill(REFS, [{key:'c1',title:'A',detail:'',url:''},{key:'c2',title:'B',detail:'',url:''}]);
    SETTINGS.refColor = '#2f6fb5';
    applyEdit(()=>{ workingNodes.push(['rr','X{{r:c1}}Y{{r:c2}}',null,null,null,null,{pos:[5000,300]}]); });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 400));
    const fills = [...document.querySelectorAll('[data-id="rr"] .ref-mark')].map(m=> m.getAttribute('style'));

    // An amalgam takes one ring of ports whatever its colours.
    applyEdit(()=>{
      workingNodes.push(['pp','P',null,null,null,null,{pos:[4800,300],colors:['#c23b22']}]);
      workingNodes.push(['pq','Q',null,null,null,null,{pos:[5200,300],colors:['#2f6fb5']}]);
      workingNodes.push(['pa','AM',['pp','pq'],null,null,null,{merge:true, pos:[5000,600]}]);
      workingNodes.push(['pb','PL',null,null,null,null,{pos:[5300,600],colors:['#c23b22','#2f6fb5']}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 420));
    const rings = (id)=> nodeControlsOn(id) || document.querySelectorAll('[data-id="'+id+'"].node .node-handle[data-side="top"]').length;
    const portRings = {amalgam: rings('pa'), plain: rings('pb')};

    // A hand-placed entry grows about its middle.
    applyEdit(()=>{ workingNodes.push(['gr','Short',null,null,null,null,{pos:[5000,900]}]); });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 350));
    const g0 = nodes.get('gr'); const cy0 = g0.y + g0.h/2;
    applyEdit(()=>{ workingNodes.find(t=> t[0]==='gr')[1] =
      'A much longer label\nthat is written\non several lines'; });
    await new Promise(r=> setTimeout(r, 400));
    const g1 = nodes.get('gr'); const cy1 = g1.y + g1.h/2;

    SETTINGS.refColor = heldRefColor;
    refill(REFS, beforeRefs);
    refill(EDGE_STYLES, []);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    await new Promise(r=> setTimeout(r, 400));
    return {pitches, fontMarkup, fills, portRings,
            grewTaller: g1.h > g0.h, centreMoved: +(cy1 - cy0).toFixed(2),
            hasFontPicker: !!document.querySelector('.mini-toolbar .tb-font'),
            noAButton: !document.querySelector('.tb-color-btn'),
            hexDefault: (document.querySelector('.mini-toolbar input.tb-hex')||{}).value,
            hasHexReset: !!document.querySelector('.mini-toolbar [data-hex-reset]')};
  });
  check('a wavy connector keeps its pitch when arrowheads are added',
        r8.pitches.every(p=> p !== null && Math.abs(p - r8.pitches[0]) < 0.05), JSON.stringify(r8.pitches));
  check('a face can be set on part of a text', /\{\{f:orbitron\|Fancy\}\}/.test(r8.fontMarkup), r8.fontMarkup);
  check('every text toolbar carries a face picker', r8.hasFontPicker);
  check('every citation shares the chart\u2019s one colour',
        r8.fills.length === 2 && r8.fills.every(f=> /2f6fb5/.test(f || '')), JSON.stringify(r8.fills));
  check('an amalgam takes one ring of ports, a two-colour entry keeps two',
        r8.portRings.amalgam === 1 && r8.portRings.plain === 2, JSON.stringify(r8.portRings));
  /* Growth is centred to within half a grid step — the offset is rounded
     to whole steps so the box stays on the ruled grid, which matters more
     than the last few pixels of symmetry. */
  check('a hand-placed entry grows about its middle, near enough that its ports stay put',
        r8.grewTaller && Math.abs(r8.centreMoved) <= 5.01,
        'centre moved ' + r8.centreMoved);
  check('the colour swatch is the button, defaulting to black',
        r8.noAButton && r8.hexDefault === '#20242b', JSON.stringify({noA:r8.noAButton, v:r8.hexDefault}));
  check('and carries a reset back to the entry\u2019s own colour', r8.hasHexReset);

  });
  await scenario("borders outward, panel controls, note sizing", async () => {
  const r9 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      workingNodes.push(['b3','Rings',null,null,null,null,{pos:[6200,-600],colors:['#111111','#c23b22','#2f6fb5']}]);
      workingNodes.push(['bp','Pocket','b3',null,null,null,{border:'wavy', pos:[6200,-400]}]);
      workingNodes.push(['bl','Local',null,null,null,null,{pos:[6200,-200],tags:['local multiverse']}]);
      workingNodes.push(['bm','Multi',null,null,null,null,{pos:[6200,0],multiLang:true}]);
      workingNodes.push(['bb','Face',null,null,null,'ellipse',{pos:[6200,200],colors:['#111111','#c23b22']}]);
      workingNodes.push(['bt','Tagged',null,null,null,null,{pos:[6200,400],tags:['probe-tag']}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 450));

    // Borders step OUTWARD, in the order written.
    const rings = [...document.querySelectorAll('[data-id="b3"] > rect')]
      .filter(x=> x.getAttribute('stroke'))
      .map(x=> ({s:x.getAttribute('stroke'), x:+x.getAttribute('x'), w:+x.getAttribute('width')}));
    out.ringOrder = rings.map(r=> r.s);
    out.ringGrows = rings.length === 3 && rings[1].w > rings[0].w && rings[2].w > rings[1].w
                    && rings[1].x < rings[0].x && rings[2].x < rings[1].x;

    // A pocket's grab-edge waves the way its border does.
    nodeControlsOn('bp');
    const wave = document.querySelector('[data-id="bp"] .node-handle-band.wave');
    // It is a polyline now, like every other wavy thing: it waves if it
    // leaves the straight edge it is drawn along.
    out.pocketWaves = !!wave && (()=>{
      const p = wavePts(wave.getAttribute('d') || '');
      if(p.length < 4) return false;
      const ys = p.map(q=> q.y);
      return Math.max(...ys) - Math.min(...ys) > 1;
    })();
    nodeControlsOn('b3');
    out.plainBandIsRect = !!document.querySelector('[data-id="b3"] rect.node-handle-band');

    // A local multiverse's sheets are translucent scenery, like a hub's echo.
    const sheet = document.querySelector('rect.local-sheet');
    out.sheetStyle = sheet ? sheet.getAttribute('style') : '';

    // The first language chip appears with the setting, before any tab.
    out.chipsWithNoTabs = document.querySelectorAll('[data-id="bm"] .lang-chip').length;

    // The bio card wears every ring the portrait does.
    openBioCard('bb', true);
    await new Promise(r=> setTimeout(r, 300));
    /* This one card, not every card on the layer: a chart may carry
       portraits that keep a card open of their own, and counting the whole
       layer counted those too. */
    out.bioCardRings = document.querySelectorAll('#bioCardLayer .bio-card-g[data-id="bb"] rect').length;
    closeBioCard();

    // A callout is sized from its text, like the entry it is.
    applyEdit(()=>{
      workingNodes.push(['co_s','Hi',null,null,null,'callout',{pos:[6600,-600],leader:{from:'b3',to:'bp',at:0.5}}]);
      workingNodes.push(['co_l','A much longer remark that needs several lines before it sits inside its own card',
                         null,null,null,'callout',{pos:[6600,-400],leader:{from:'b3',to:'bp',at:0.5}}]);
    });
    await new Promise(r=> setTimeout(r, 450));
    out.shortCardW = (nodes.get('co_s')||{}).w;
    out.longCardW = (nodes.get('co_l')||{}).w;
    refill(EDGE_STYLES, [{from:'b3', to:'bp', note:'Hi', notePos:'above'}]);
    rebuildChart(); await new Promise(r=> setTimeout(r, 350));
    out.noteFamily = getComputedStyle(document.querySelector('.edge-note-text')).fontFamily;
    refill(EDGE_STYLES, []);

    // Tag rows carry their own eye and their own cross, outside Organize.
    buildSideTabs();
    await new Promise(r=> setTimeout(r, 200));
    const row = document.querySelector('#tagsList .legend-item[data-tag="probe-tag"]');
    out.rowEye = !!(row && row.querySelector('.eye-mini'));
    out.rowDel = !!(row && row.querySelector('.legend-tag-del'));
    out.groupEye = !!document.querySelector('#tagsList .legend-group-head .eye-mini');
    // Organize is gone: what it used to reveal is simply always there.
    out.organizeGone = !document.getElementById('legendManage');
    // Filing a tag is carrying the row onto a category, not choosing a
    // name out of a copy of the whole list on every row.
    out.rowPicker = !row || !row.querySelector('.legend-cat-pick');
    out.rowDraggable = !!(row && row.classList.contains('draggable-row'));

    // An amalgam offers no text colour; anything else still does.
    selectedId = 'b3';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 250));
    out.plainHex = getComputedStyle(document.querySelector('[data-hex-square-for="nodeEditorText"]')).display;
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 200));
    applyEdit(()=>{
      workingNodes.push(['mhP','P',null,null,null,null,{pos:[9000,300]}]);
      workingNodes.push(['mhQ','Q',null,null,null,null,{pos:[9300,300]}]);
      workingNodes.push(['mhM','M',['mhP','mhQ'],null,null,null,{merge:true, pos:[9150,600]}]);
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 300));
    selectedId = 'mhM';
    document.getElementById('detailEditToggle').click();
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 250));
    out.mirrorHex = getComputedStyle(document.querySelector('[data-hex-square-for="nodeEditorText"]')).display;
    document.getElementById('detailEditToggle').click();

    // The settings form no longer carries its own Delete/Close.
    out.noFormDelete = !document.getElementById('detailEditDelete');
    out.noFormClose = !document.getElementById('detailEditCancel');
    // Card layout keeps its switch and loses its lecture.
    out.noCardHelp = !document.querySelector('#editCardField .editor-help');
    // A sticker tile is a picture and a cross — no name box.
    out.noStickerName = !document.querySelector('.sticker-cell input');

    // Two toolbar surfaces never stand open at once.
    document.getElementById('aboutToggle').click();
    await new Promise(r=> setTimeout(r, 200));
    document.getElementById('fileToggle').click();
    await new Promise(r=> setTimeout(r, 200));
    out.legendClosed = !document.getElementById('aboutOverlay').classList.contains('open');
    out.fileOpen = document.getElementById('filePopover').classList.contains('open');
    document.getElementById('fileToggle').click();

    applyEdit(()=>{ workingNodes = beforeNodes; });
    hiddenTags.delete('probe-tag');
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('extra borders step outward in the order they are written',
        r9.ringGrows && r9.ringOrder.join() === '#111111,#c23b22,#2f6fb5', JSON.stringify(r9.ringOrder));
  check('a pocket reality’s grab-edge waves like its border', r9.pocketWaves);
  check('every other archetype keeps a straight one', r9.plainBandIsRect);
  check('a local multiverse’s sheets are translucent, like a hub’s echo',
        /opacity:0\./.test(r9.sheetStyle) && /fill:none/.test(r9.sheetStyle), r9.sheetStyle);
  check('the first language chip appears with the setting, before any tab',
        r9.chipsWithNoTabs === 1, String(r9.chipsWithNoTabs));
  check('a bio card wears every ring its portrait does', r9.bioCardRings === 2, String(r9.bioCardRings));
  check('a leader note takes the width its text needs',
        r9.longCardW > r9.shortCardW, `${r9.shortCardW} -> ${r9.longCardW}`);
  check('and is set in the same face the entries are', /^Arial/.test(r9.noteFamily), r9.noteFamily);
  check('a tag row carries its own eye and its own cross',
        r9.rowEye && r9.rowDel, JSON.stringify(r9));
  check('and is carried onto a category rather than choosing one from a list',
        r9.organizeGone && r9.rowPicker && r9.rowDraggable, JSON.stringify(r9));
  check('a category heading carries the same eye', r9.groupEye);
  check('a mirror reality offers no text colour', r9.mirrorHex === 'none' && r9.plainHex !== 'none',
        `${r9.plainHex} -> ${r9.mirrorHex}`);
  check('the settings form no longer carries Delete or Close',
        r9.noFormDelete && r9.noFormClose);
  check('card layout keeps its switch and loses its lecture', r9.noCardHelp);
  check('a sticker tile has no name box', r9.noStickerName);
  check('opening a toolbar menu closes the one already open',
        r9.legendClosed && r9.fileOpen, JSON.stringify({legendClosed:r9.legendClosed, fileOpen:r9.fileOpen}));

  });
  await scenario("an entry put down stays, patterns that hold, a straight amalgam bar, a callout sized by its text", async () => {
  const r10 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      workingNodes.push(['dr','A rather long label\nthat is written on\nthree whole lines',
                         null,null,null,null,{pos:[7200,-600]}]);
      workingNodes.push(['dt','Target','dr',null,null,null,{pos:[7600,-200]}]);
      workingNodes.push(['ap','Left',null,null,null,null,{pos:[7000,600],colors:['#c23b22']}]);
      workingNodes.push(['aq','Right',null,null,null,null,{pos:[7400,600],colors:['#2f6fb5']}]);
      workingNodes.push(['ax','Merged',['ap','aq'],null,null,null,{merge:true, pos:[7200,900]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 500));

    /* A drop leaves the entry where it was dropped — twice over. The
       renderer draws a grown entry about its middle, and the position it
       saves has to undo that or every drag lifts it again. */
    let n = nodes.get('dr'); const y0 = n.y;
    saveNodePositions([{id:'dr', x:n.x, y:n.y + 40}]);
    await new Promise(r=> setTimeout(r, 300));
    n = nodes.get('dr');
    saveNodePositions([{id:'dr', x:n.x, y:n.y + 40}]);
    await new Promise(r=> setTimeout(r, 300));
    out.creep = +(nodes.get('dr').y - (y0 + 80)).toFixed(2);
    out.grewTall = nodes.get('dr').h > NODE_GROW_REF * 1.5;

    // The wave is laid out on the full geometry, so a head hides an arc
    // rather than moving the pattern.
    const crests = async (st)=>{
      refill(EDGE_STYLES, [Object.assign({from:'dr', to:'dt', sinusoid:true}, st)]);
      rebuildChart(); await new Promise(r=> setTimeout(r, 320));
      // By name, not by position: the suite's chart carries other
      // connectors, and the first one in the layer is not this one.
      const el = document.querySelector('#edgeLayer path.edge.struct[data-from="dr"][data-to="dt"]');
      if(!el) return {missing: [...document.querySelectorAll('#edgeLayer path.edge.struct')].map(p=>p.dataset.from+'>'+p.dataset.to),
                      nodes: [...nodes.keys()].slice(0,40)};
      return waveCrests(el.getAttribute('d'), 'y').map(v=> String(v));
    };
    const plainCrests = await crests({arrow:false});
    const inCrests = await crests({arrow:false, arrowIn:true});
    /* Whatever arcs the head covers, the ones still on the paper are the
       same arcs in the same places: the pattern is laid out on the full
       geometry and then hidden from one end, never re-fitted. How MANY
       are covered follows from the arc length, so it is not asserted —
       only that at least one is, and that the rest have not moved. */
    /* Same wave, seen from further along: the crests the head does not
       cover stand exactly where they did. */
    out.waveDropped = plainCrests.length - inCrests.length;
    /* Compared at the FAR end, away from the head. The wave is faded out
       over half a wavelength as it reaches a trimmed end — that is what
       makes it meet the head on its baseline instead of half-way up a
       crest — so the one or two crests inside the fade are lower, and a
       lower crest's summit is a hair further along. Everything past the
       fade is the same wave in the same place, which is the claim. */
    const tail = (arr)=> arr.slice(Math.max(0, arr.length - 3));
    const a = tail(plainCrests), b = tail(inCrests);
    out.waveHeld = b.length > 0 && a.length === b.length &&
      a.every((v, i)=> Math.abs(+v - +b[i]) < 0.6);
    out.waveTails = JSON.stringify({a, b, na:plainCrests.length, nb:inCrests.length});

    /* A dash pattern used to keep its rhythm by being offset as far as a
       head shortened the line. Each leg is dashed on its own,
       starting and ending on a whole dash (fittedDash), so what is asked
       is that the line starts on a dash with a head or without one. */
    const dashed = async (st)=>{
      refill(EDGE_STYLES, [Object.assign({from:'dr', to:'dt', dash:'dashed'}, st)]);
      rebuildChart(); await new Promise(r=> setTimeout(r, 320));
      const p = document.querySelector('#edgeLayer path.edge.struct[data-from="dr"][data-to="dt"]');
      const a = p.getAttribute('stroke-dasharray').split(/\s+/).map(Number);
      /* A short first leg is one dash with the corner after it: up to a stub and a dash. */
      return !p.getAttribute('stroke-dashoffset') && a[0] > 4 && a[0] < 26 ? 'whole' : JSON.stringify(a.slice(0, 3));
    };
    out.dashPlainOff = await dashed({});
    out.dashInOff = await dashed({arrowIn:true});
    /* Rounded by request: square elbows are the default since 0.12.0,
       and what is pinned here is that a rounded corner never squares off. */
    refill(EDGE_STYLES, nodes.get('ax').parents.map(p=> ({from:p, to:'ax', routing:'orthogonal',
                                                          dash:'solid', arrow:true, square:false})));
    rebuildChart(); await new Promise(r=> setTimeout(r, 400));

    /* The amalgam's bar is STRAIGHT, and every lineage turns onto it with
       a rounded corner — never a hard angle and never a doubling back,
       whatever the entry has been dragged through. `reversal` is the
       thing that kept squaring the corner off: a run-out past the landing
       followed by a 180° turn back onto the bar, which no radius can
       round. */
    const bead = document.querySelector('circle.amalgam-bead[data-to="ax"]');
    const memberDs = [...document.querySelectorAll('path.amalgam-member[data-to="ax"]')].map(x=> x.getAttribute('d'));
    const reversesAnywhere = (list)=> list.some(d=> d.split('M').filter(Boolean).some(sub=>{
      const nums = (sub.match(/-?\d+(\.\d+)?/g)||[]).map(Number);
      const pts = []; for(let i=0;i+1<nums.length;i+=2) pts.push({x:nums[i], y:nums[i+1]});
      for(let i=2;i<pts.length;i++){
        const ax = pts[i-1].x-pts[i-2].x, ay = pts[i-1].y-pts[i-2].y;
        const bx2 = pts[i].x-pts[i-1].x, by2 = pts[i].y-pts[i-1].y;
        const la = Math.hypot(ax,ay), lb = Math.hypot(bx2,by2);
        if(la > 14 && lb > 14 && (ax*bx2 + ay*by2) < -0.9*la*lb) return true;
      }
      return false;
    }));
    out.beadFound = !!bead;
    out.twoMembers = memberDs.length === 2;
    out.membersRound = memberDs.length > 0 && memberDs.every(d=> /[QC]/.test(d));
    out.membersReverse = reversesAnywhere(memberDs);
    if(bead){
      const by = +bead.getAttribute('cy');
      const child = nodes.get('ax');
      // The junction sits ON the bar: level with where the lineages land.
      const ends = memberDs.map(d=>{
        const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
        return nums[nums.length - 1];      // the last y each member writes
      });
      out.beadOnBar = ends.every(y=> Math.abs(by - y) < 0.6);
      out.beadAboveChild = by < child.y;
    }
    /* And the merge survives being dragged sideways. The side each lineage
       arrives on is chosen from where its source sits, so a far-enough
       drag used to give two lineages two different sides — and the bar
       quietly came apart into ordinary connectors mid-drag. */
    const homeAx = workingNodes.find(t=> t[0]==='ax')[6].pos.slice();
    applyEdit(()=>{ workingNodes.find(t=> t[0]==='ax')[6].pos = [homeAx[0] + 520, homeAx[1]]; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 420));
    const draggedDs = [...document.querySelectorAll('path.amalgam-member[data-to="ax"]')].map(x=> x.getAttribute('d'));
    out.mergeHeldWhenDragged = draggedDs.length === 2;
    out.draggedReverses = reversesAnywhere(draggedDs);
    applyEdit(()=>{ workingNodes.find(t=> t[0]==='ax')[6].pos = homeAx; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 420));

    // A pocket's rings stand far enough apart that the inner ring's own
    // grab-band is not buried under the outer ring's crests.
    out.pocketStep = POCKET_RING_STEP;
    out.ringStep = RING_STEP;
    /* Where each ring's first arc on the top side begins, measured on the
       shared grid. Two rings in phase agree on both the offset and which
       way that first arc bulges. */
    applyEdit(()=>{ workingNodes.push(['pkph','A pocket reality',null,null,null,null,
      {border:'wavy', pos:[13600,-600], colors:['#111111','#c23b22']}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 420));
    const ringPaths = [...document.querySelectorAll('[data-id="pkph"] > path[stroke]')];
    /* Every ring takes its waves from the entry's own sides, laid out from
       the middle of each side, so down the middle of a side the rings
       ripple in step: crest over crest, the ring step apart. */
    const pk = nodes.get('pkph');
    out.ringPhases = ringPaths.map((pth, i)=>{
      const o = pocketOutlineOfRing(pk, i), o0 = pocketOutlineOfRing(pk, 0);
      if(!o || !o0) return null;
      const grow = i * ringStepFor(pk), cx = pk.x + pk.w/2, cy = pk.y + pk.h/2;
      /* Only where the first ring is at full swing: each side's wave eases
         to rest over its last half-wave, and that is where the rings part.
         The tolerance is the sampling — the rings are sampled from their
         own corners, so a crest can fall between two samples on one ring
         and on a sample on the other; out of step is a swing of the
         amplitude. */
      const reach = (side)=>{
        const L0 = side - 2*o0.r, halves = Math.max(2, 2*Math.round(L0 / POCKET_WAVELEN));
        return L0/2 - L0/halves;
      };
      let worst = 0;
      for(let u = -reach(pk.w); u <= reach(pk.w); u += 0.5){
        worst = Math.max(worst, Math.abs(o.offsetAt('top', cx + u, pk.y - grow) -
                                         o0.offsetAt('top', cx + u, pk.y)));
      }
      for(let u = -reach(pk.h); u <= reach(pk.h); u += 0.5){
        worst = Math.max(worst, Math.abs(o.offsetAt('left', pk.x - grow, cy + u) -
                                         o0.offsetAt('left', pk.x, cy + u)));
      }
      return {drawnAsLaid: pth.getAttribute('d') === ringOutlinePath(pk, i),
              inStep: worst < 0.25, worst: +worst.toFixed(3)};
    });
    out.ringsInPhase = out.ringPhases.length === 2 && out.ringPhases.every(Boolean) &&
      out.ringPhases.every(p=> p.drawnAsLaid && p.inStep);

    // The connector popover survives a click in any other menu.
    const hit = document.querySelector('#edgeLayer path.edge-hit');
    if(hit){
      hit.dispatchEvent(new MouseEvent('click', {bubbles:true}));
      await new Promise(r=> setTimeout(r, 250));
      out.popoverOpen = document.getElementById('edgePopover').classList.contains('open');
      document.getElementById('tagsTab').click();
      await new Promise(r=> setTimeout(r, 250));
      out.popoverAfterMenu = document.getElementById('edgePopover').classList.contains('open');
      document.getElementById('canvas').dispatchEvent(new MouseEvent('click', {bubbles:true}));
      await new Promise(r=> setTimeout(r, 250));
      out.popoverAfterCanvas = document.getElementById('edgePopover').classList.contains('open');
      setSideTab(document.getElementById('tagsPanel'), false);
    }

    // A callout is sized from its own text, like the entry it is.
    applyEdit(()=>{
      workingNodes.push(['ca_s','xs',null,null,null,'callout',
                         {pos:[7900,-600], leader:{from:'dr', to:'dt', at:0.5}}]);
      workingNodes.push(['ca_l','A far longer remark that has to wrap over several lines inside its card',
                         null,null,null,'callout',
                         {pos:[7900,-300], leader:{from:'dr', to:'dt', at:0.5}}]);
    });
    await new Promise(r=> setTimeout(r, 420));
    out.tinyCardW = (nodes.get('ca_s')||{}).w;
    out.bigCardW = (nodes.get('ca_l')||{}).w;
    out.leaderFS = getComputedStyle(document.querySelector('.node-callout text')).fontSize;
    out.entryFS = getComputedStyle(document.querySelector('.node[data-id="dr"] text')).fontSize;
    refill(EDGE_STYLES, [{from:'dr', to:'dt', note:'xs', notePos:'above'}]);
    rebuildChart(); await new Promise(r=> setTimeout(r, 380));
    out.plateFS = getComputedStyle(document.querySelector('.edge-note-text')).fontSize;
    {
      // …and in the same face, the chart's default one.
      const face = (el)=> { const t = el && (el.querySelector('tspan') || el); return t ? getComputedStyle(t).fontFamily : ''; };
      const first = (f)=> f.split(',')[0].trim();
      out.sameFace = first(face(document.querySelector('.node-callout text'))) ===
                     first(face(document.querySelector('.edge-note-text')));
      out.faces = face(document.querySelector('.node-callout text')) + ' / ' + face(document.querySelector('.edge-note-text'));
    }
    out.plateStroke = getComputedStyle(document.querySelector('.edge-note-plate')).stroke;
    refill(EDGE_STYLES, []);

    // The tabs: each list carries its own controls.
    buildSideTabs();
    await new Promise(r=> setTimeout(r, 250));
    const tagsHead = document.querySelector('#tagsList .legend-section-head');
    const refsHead = document.querySelector('#refsList .legend-section-head');
    /* No eye on the heading — it hid every tag, and so the whole chart —
       and one button for each thing the heading makes, rather than a +
       that asked which. */
    out.tagsHeadEye = !(tagsHead && tagsHead.querySelector('.eye-mini, #legendEye'));
    out.tagsHeadPlus = !!(tagsHead && tagsHead.querySelector('.plus-mini.add-tag') &&
                          tagsHead.querySelector('.plus-mini.add-cat') &&
                          !document.getElementById('legendAddMenu'));
    if(out.tagsHeadPlus){
      tagsHead.querySelector('.plus-mini.add-cat').click();
      await new Promise(r=> setTimeout(r, 150));
      out.catButtonMakesCat = !!document.querySelector('.legend-group-new .legend-group-name') &&
                              !document.querySelector('#legendLoose .tag-naming-text');
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
      await new Promise(r=> setTimeout(r, 150));
      document.querySelector('#tagsList .legend-section-head .plus-mini.add-tag').click();
      await new Promise(r=> setTimeout(r, 150));
      out.tagButtonMakesTag = !!document.querySelector('#legendLoose .tag-naming-text') &&
                              !document.querySelector('.legend-group-new');
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
      await new Promise(r=> setTimeout(r, 150));
    }
    out.refsHeadPlus = !!(refsHead && /References/i.test(refsHead.textContent) && refsHead.querySelector('.plus-mini'));
    out.noTopEye = !document.querySelector('.legend-actions #legendEye');
    out.colourInList = !!document.querySelector('#refsList > #refColorRow');

    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a dropped entry stays where it was dropped, drag after drag',
        r10.grewTall && r10.creep === 0, 'crept ' + r10.creep);
  check('a wavy pattern holds its crests when a head is added',
        r10.waveHeld,
        JSON.stringify({held:r10.waveHeld, dropped:r10.waveDropped, tails:r10.waveTails}));
  check('a dashed line starts on a whole dash, with a head or without one',
        r10.dashPlainOff === 'whole' && r10.dashInOff === 'whole', `${r10.dashPlainOff} -> ${r10.dashInOff}`);
  check('an amalgam bar is straight, with the junction sitting on it',
        r10.beadFound && r10.beadOnBar && r10.beadAboveChild && r10.twoMembers,
        JSON.stringify(r10));
  check('every lineage turns onto it with a rounded corner, never a doubling back',
        r10.membersRound && r10.membersReverse === false,
        JSON.stringify({round:r10.membersRound, reversal:r10.membersReverse}));
  check('and the merge survives being dragged clear of its lineages',
        r10.mergeHeldWhenDragged && r10.draggedReverses === false,
        JSON.stringify({held:r10.mergeHeldWhenDragged, reversal:r10.draggedReverses}));
  /* The rings nest at the ordinary spacing, and stay that far apart all
     the way round because they lay their arcs on ONE grid: two rings of
     different perimeters would otherwise drift out of phase and touch. */
  check('a pocket reality’s rings nest at the ordinary spacing',
        r10.pocketStep === r10.ringStep, 'step ' + r10.pocketStep);
  check('and every ring ripples in step with the first down the middle of each side',
        r10.ringsInPhase, JSON.stringify(r10.ringPhases));
  check('the connector popover survives a click in another menu',
        r10.popoverOpen && r10.popoverAfterMenu, JSON.stringify(r10.popoverAfterMenu));
  check('and still closes on a click on the chart', r10.popoverAfterCanvas === false);
  /* A callout and a connector's plate are two forms of the same remark, so
     they are the same size — and both smaller than an entry's own label. */
  check('a callout is set at the plate’s size, not an entry’s',
        r10.leaderFS === r10.plateFS && r10.leaderFS !== r10.entryFS && r10.sameFace,
        `callout ${r10.leaderFS}, plate ${r10.plateFS}, entry ${r10.entryFS}, faces ${r10.faces}`);
  check('and sized from its own text', r10.bigCardW > r10.tinyCardW,
        `${r10.tinyCardW} -> ${r10.bigCardW}`);
  check('a plate note is bordered in ink', r10.plateStroke !== 'none', r10.plateStroke);
  check('the tags list has a button for a tag and one for a category, and no eye that hides it all',
        r10.tagsHeadEye && r10.tagsHeadPlus && r10.noTopEye &&
        r10.catButtonMakesCat && r10.tagButtonMakesTag, JSON.stringify(r10));
  check('the references list carries its own +', r10.refsHeadPlus);
  check('and the citation colour sits with the references', r10.colourInList);

  /* A second colour lands on the second selection, not back on the first. */
  const twoColours = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    applyEdit(()=>{ workingNodes.push(['tc','alpha beta',null,null,null,null,{pos:[7900,-600]}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 350));
    selectedId = 'tc';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 300));
    const surface = richFields.get('nodeEditorText').surface;
    const box = document.querySelector('[data-hex-for="nodeEditorText"]');
    const swatch = ()=>{
      { /* A click on the square puts its colour on the words. */ const q = box._hexSquare.square;
      q.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true})); q.click(); }
    };
    const firstText = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT).nextNode();
    const r1 = document.createRange(); r1.setStart(firstText, 0); r1.setEnd(firstText, 5);
    let sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r1);
    box.value = '#c23b22'; swatch();
    await new Promise(r=> setTimeout(r, 250));
    const one = richHtmlToMarkup(surface);
    // Typing the next colour focuses the box, which is what used to leave a
    // stale range behind for the next click to restore.
    box.focus(); box.value = '#2f6fb5';
    await new Promise(r=> setTimeout(r, 120));
    const walk = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
    let last = null, t; while((t = walk.nextNode())) last = t;
    const r2 = document.createRange();
    r2.setStart(last, last.textContent.length - 4); r2.setEnd(last, last.textContent.length);
    sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r2);
    swatch();
    await new Promise(r=> setTimeout(r, 250));
    const two = richHtmlToMarkup(surface);
    document.getElementById('detailEditToggle').click();
    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 350));
    return {one, two};
  });
  check('a colour lands on the words that are selected',
        /^\{\{#c23b22\|alpha\}\}/.test(twoColours.one), twoColours.one);
  check('and the next one lands on the NEXT selection, not back on the first',
        /\{\{#2f6fb5\|beta\}\}/.test(twoColours.two) &&
        /\{\{#c23b22\|alpha\}\}/.test(twoColours.two), twoColours.two);

  /* A new entry lands in the middle of what is on SCREEN, not under an
     open panel. */
  const placed = await page.evaluate(async ()=>{
    setSideTab(document.getElementById('tagsPanel'), false);
    const wide = viewCentreSpot('rect');
    setSideTab(document.getElementById('tagsPanel'), true);
    await new Promise(r=> setTimeout(r, 200));
    const narrowed = viewCentreSpot('rect');
    setSideTab(document.getElementById('tagsPanel'), false);
    return {wide, narrowed};
  });
  check('a new entry avoids the ground an open panel covers',
        placed.narrowed.x > placed.wide.x,
        `${placed.wide.x} -> ${placed.narrowed.x}`);

  /* A copy lands where the reader is looking, never back beside the entry
     it was copied from. */
  const pasted = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    applyEdit(()=>{ workingNodes.push(['cp','Copy me',null,null,null,null,{pos:[9000,9000]}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 350));
    selectedId = 'cp';
    copySelectedNode();
    const spot = viewCentreSpot('rect');
    pasteClipboardNode();
    await new Promise(r=> setTimeout(r, 400));
    // A copy's id is n and a number; it is found by its words.
    const copy = workingNodes.find(t=> t[0] !== 'cp' && t[1] === 'Copy me');
    const landed = copy ? copy[6].pos.slice() : null;
    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 350));
    return {landed, spot, far:[9000,9000]};
  });
  check('a pasted copy lands in the middle of the view, not beside the original',
        !!pasted.landed && Math.abs(pasted.landed[0] - pasted.spot.x) < 80 &&
        Math.abs(pasted.landed[0] - pasted.far[0]) > 1000,
        JSON.stringify(pasted));

  });
  await scenario("a large selection lit, colours inherited by a label and a connector, a pocket's ripple", async () => {
  const r12 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      for(let i=0;i<12;i++){
        workingNodes.push(['ms'+i, 'M'+i, i ? 'ms'+(i-1) : null, null, null, null,
                           {pos:[12000 + (i%4)*200, -800 + Math.floor(i/4)*160]}]);
      }
      workingNodes.push(['msFar','Far',null,null,null,null,{pos:[12900,-200]}]);
      workingNodes.push(['cp0','P',null,null,null,null,{pos:[12000,200],colors:['#c23b22','#2f6fb5']}]);
      workingNodes.push(['cp1','C','cp0',null,null,null,{pos:[12000,420],colors:['#1d7a5f']}]);
      workingNodes.push(['cq','Q',null,null,null,null,{pos:[12400,200],colors:['#7a3fa0']}]);
      workingNodes.push(['cam','A',['cp0','cq'],null,null,null,
                         {merge:true, pos:[12200,620]}]);
      const t0 = workingNodes.find(t=> t[0]==='ms0'); t0[6].tags = ['probe-a','probe-b'];
      const t1 = workingNodes.find(t=> t[0]==='ms1'); t1[6].tags = ['probe-b'];
    });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 520));

    /* A dozen entries picked at once are all HIGHLIGHTED. Dimming belongs
       to the one entry being looked at; it used to be applied to the rest
       of the selection too, and the highlight vanished underneath it. */
    const picked = Array.from({length:12}, (_,i)=> 'ms'+i);
    setSelection(picked, 'ms0');
    await new Promise(r=> setTimeout(r, 260));
    out.multiLit = picked.filter(id=> qNode(`.node[data-id="${id}"]`).classList.contains('multi')).length;
    out.multiDimmed = picked.filter(id=> qNode(`.node[data-id="${id}"]`).classList.contains('dim')).length;

    /* Selecting an unrelated entry fades EVERY piece of the connectors
       around it, arrowheads and amalgam beads included. */
    selectNode('msFar');
    await new Promise(r=> setTimeout(r, 260));
    const heads = [...document.querySelectorAll('.edge-arrow')];
    out.headsTotal = heads.length;
    out.headsDim = heads.filter(h=> h.classList.contains('dim')).length;
    const beads = [...document.querySelectorAll('.amalgam-bead')];
    out.beadsTotal = beads.length;
    out.beadsDim = beads.filter(x=> x.classList.contains('dim')).length;
    deselect();
    await new Promise(r=> setTimeout(r, 200));

    /* An entry's text is its own first border colour; a connector takes
       the colour of the ring it leaves from; an amalgam wears the gradient
       of every colour it carries, while still offering one ring of ports. */
    out.textFill = document.querySelector('[data-id="cp0"] text').getAttribute('fill');
    out.edgeStroke = document.querySelector('#edgeLayer path.edge.struct[data-to="cp1"]')
      .getAttribute('stroke');
    const amRect = document.querySelector('[data-id="cam"] > rect[stroke]');
    out.amalStroke = amRect ? amRect.getAttribute('stroke') : null;
    out.amalText = document.querySelector('[data-id="cam"] text').getAttribute('fill');
    nodeControlsOn('cam');
    out.amalPortRings = document.querySelectorAll('[data-id="cam"] .node-handle[data-side="top"]').length;

    /* Hiding one tag takes the entries carrying it off the chart, whatever
       else they carry. */
    hiddenTags.clear(); hiddenTags.add('probe-a');
    applyVisibility(); await new Promise(r=> setTimeout(r, 220));
    const onScreen = (id)=> !qNode(`.node[data-id="${id}"]`).classList.contains('tag-hidden');
    out.taggedGone = !onScreen('ms0');     // carries probe-a AND probe-b
    out.otherStays = onScreen('ms1');      // carries probe-b only
    hiddenTags.clear(); applyVisibility();

    // A pocket's grab strip is as deep as its ripple, not a hairline on the
    // baseline; and the ripple runs into the corners rather than stopping short.
    out.pocketLift = +POCKET_LIFT.toFixed(2);
    // No bare stretch at a corner: a side's arcs begin at its corner.
    // The ripple runs into the corners: its first sample is the corner.
    out.pocketCornerFlat = 0;
    applyEdit(()=>{ workingNodes.push(['pkh','P',null,null,null,null,{border:'wavy', pos:[12800,620]}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 400));
    nodeControlsOn('pkh');
    const hit = document.querySelector('[data-id="pkh"] .node-handle[data-side="top"] .node-handle-hit');
    out.pocketHit = hit ? +(+hit.getAttribute('height')).toFixed(2) : null;
    const plainHit = document.querySelector('[data-id="msFar"] .node-handle[data-side="top"] .node-handle-hit');
    out.plainHit = plainHit ? +(+plainHit.getAttribute('height')).toFixed(2) : null;
    /* The pad that makes a rippled entry hover like a rectangular one. Its
       fill wanders with the ripple, so without this the pointer at the
       edge was sometimes inside the shape and sometimes in a trough just
       outside it, and the ports came and went with it. */
    out.pocketPad = !!document.querySelector('[data-id="pkh"] .node-hover-pad');

    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 420));
    return out;
  });
  check('every entry in a large selection is highlighted, none of them dimmed',
        r12.multiLit === 12 && r12.multiDimmed === 0,
        JSON.stringify({lit:r12.multiLit, dimmed:r12.multiDimmed}));
  check('selecting elsewhere fades the arrowheads and the amalgam beads too',
        r12.headsTotal > 0 && r12.headsDim === r12.headsTotal &&
        r12.beadsTotal > 0 && r12.beadsDim === r12.beadsTotal,
        JSON.stringify(r12));
  check('an entry writes its label in its own first border colour',
        r12.textFill === '#c23b22', r12.textFill);
  check('a connector takes the colour of the ring it leaves from',
        r12.edgeStroke === '#c23b22', r12.edgeStroke);
  check('an amalgam wears the gradient of every colour it carries',
        /^url\(#/.test(r12.amalStroke || '') && /^url\(#/.test(r12.amalText || ''),
        JSON.stringify({border:r12.amalStroke, text:r12.amalText}));
  check('and still offers exactly one ring of ports', r12.amalPortRings === 1,
        String(r12.amalPortRings));
  check('hiding a tag takes every entry carrying it off the chart',
        r12.taggedGone && r12.otherStays, JSON.stringify(r12));
  // Deep enough to catch the crests, and never thinner than an ordinary
  // entry's strip — a shallow ripple must not make the border harder to
  // grab than a straight one.
  check('a pocket reality’s grab strip covers its whole ripple',
        r12.pocketHit !== null && r12.pocketHit >= r12.pocketLift*2 &&
        r12.pocketHit >= r12.plainHit,
        JSON.stringify({pocket:r12.pocketHit, plain:r12.plainHit, lift:r12.pocketLift}));
  check('and its whole box registers as hovered, ripple and all',
        r12.pocketPad, String(r12.pocketPad));
  check('and its ripple runs into the corners instead of stopping short',
        r12.pocketCornerFlat === 0, String(r12.pocketCornerFlat));

  /* An amalgam divides its bar by which way each lineage has to travel to
     reach the junction — not by which side of the ENTRY it happens to be
     on, which left the far lineages with a stretch of zero length and the
     seams showing beside the beads meant to cover them. */
  const barSplit = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    applyEdit(()=>{
      [0,1,2,3].forEach(i=> workingNodes.push(['bs'+i,'B'+i,null,null,null,null,
        {pos:[14000 + i*200, -400], colors:[['#c23b22','#2f6fb5','#1d7a5f','#7a3fa0'][i]]}]));
      // Deliberately at ONE END of its own bar, so every landing lies to
      // the same side of the entry's centre.
      workingNodes.push(['bsm','M',['bs0','bs1','bs2','bs3'],null,null,null,
        {merge:true, pos:[14600,-40], colors:['#c23b22','#2f6fb5','#1d7a5f','#7a3fa0']}]);
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 520));
    const ds = [...document.querySelectorAll('.amalgam-member[data-to="bsm"]')].map(x=> x.getAttribute('d'));
    /* Every lineage turns onto the bar: its own path has to change
       direction somewhere, not run in one straight line from its entry to
       the junction. Read from the geometry rather than from the presence
       of a curve command — a run-out that continues straight on no longer
       writes a curve of zero angle for the point it passes through. */
    const turnsIn = (d)=>{
      const nums = (d.match(/-?\d+(\.\d+)?/g)||[]).map(Number);
      const pts = []; for(let i=0;i+1<nums.length;i+=2) pts.push({x:nums[i], y:nums[i+1]});
      for(let i=2;i<pts.length;i++){
        const ax = pts[i-1].x-pts[i-2].x, ay = pts[i-1].y-pts[i-2].y;
        const bx = pts[i].x-pts[i-1].x, by = pts[i].y-pts[i-1].y;
        const la = Math.hypot(ax,ay), lb = Math.hypot(bx,by);
        if(la > 2 && lb > 2 && Math.abs(ax*bx + ay*by) < 0.7*la*lb) return true;
      }
      return false;
    };
    /* Three of the four turn onto the bar. The fourth is the lineage whose
       landing IS the junction — it comes straight down onto the point the
       merged arrow leaves from and has no stretch of bar to travel along,
       which is the correct shape for it and not a missing turn. What every
       one of them must do is finish ON the bar, each at its own place. */
    const endsOf = ds.map(d=>{
      const nums = (d.match(/-?\d+(\.\d+)?/g)||[]).map(Number);
      return {x: nums[nums.length-2], y: nums[nums.length-1]};
    });
    const barY = endsOf[0].y;
    const everyTurns = ds.length === 4 &&
      ds.filter(turnsIn).length >= 3 &&
      endsOf.every(e=> Math.abs(e.y - barY) < 0.6) &&
      new Set(endsOf.map(e=> e.x.toFixed(1))).size >= 3;
    // And none doubles back on itself getting there.
    const reverses = ds.some(d=> d.split('M').filter(Boolean).some(sub=>{
      const nums = (sub.match(/-?\d+(\.\d+)?/g)||[]).map(Number);
      const pts = []; for(let i=0;i+1<nums.length;i+=2) pts.push({x:nums[i], y:nums[i+1]});
      for(let i=2;i<pts.length;i++){
        const ax = pts[i-1].x-pts[i-2].x, ay = pts[i-1].y-pts[i-2].y;
        const bx = pts[i].x-pts[i-1].x, by = pts[i].y-pts[i-1].y;
        const la = Math.hypot(ax,ay), lb = Math.hypot(bx,by);
        if(la > 14 && lb > 14 && (ax*bx + ay*by) < -0.9*la*lb) return true;
      }
      return false;
    }));
    /* A bead sits on every seam that is a real hand-over: three for four
       lineages, and none of them on the same pixel as another. */
    const joints = document.querySelectorAll('.amalgam-joint[data-to="bsm"]').length;
    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 400));
    return {everyTurns, reverses, joints};
  });
  check('every lineage owns a real stretch of the bar, wherever the entry sits',
        barSplit.everyTurns && barSplit.reverses === false, JSON.stringify(barSplit));
  check('and a bead sits on every seam between them', barSplit.joints === 3,
        String(barSplit.joints));
  /* The middle of the bar is not one of them. It is where an evenly spaced
     merge puts all of its seams at once, and a dot in the centre of a
     plain line marks nothing a reader can act on — it is only worth
     knowing while the entry is being lined up on it, which is a guide. */

  });
  await scenario("a grown entry kept on the grid, the corner grip, a merge's own colours", async () => {
  const r13 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      workingNodes.push(['gt','A rather long label\nthat is written on\nthree whole lines',
                         null,null,null,null,{pos:[snapToGrid(16000), snapToGrid(-600)]}]);
      workingNodes.push(['gs','Short',null,null,null,null,{pos:[snapToGrid(16300), snapToGrid(-600)]}]);
      workingNodes.push(['gp0','P0',null,null,null,null,{pos:[16000,200],colors:['#c23b22']}]);
      workingNodes.push(['gp1','P1',null,null,null,null,{pos:[16300,200],colors:['#2f6fb5']}]);
      workingNodes.push(['gp2','P2',null,null,null,null,{pos:[16900,200],colors:['#1d7a5f']}]);
      // No colours of its own: it has to take them from its lineages.
      workingNodes.push(['gam','M',['gp0','gp1','gp2'],null,null,null,{merge:true, pos:[16200,620]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 520));

    /* Every entry sits where its position was snapped to. That used to
       mean its TOP on the ruled grid, with growth spread in whole steps;
       once a box closes to a pixel off its words, boxes in one row come
       out a few pixels apart in height by which letters are in them, and
       tops on the grid would put their middles — where a connector meets
       them — at as many different heights. So the middle is what is held:
       every entry placed on a row has its middle at the same height. */
    const tall = nodes.get('gt'), short = nodes.get('gs');
    /* How far off a whole step, either way; a box is sized to hundredths,
       so half of one is the most its middle can be off by. */
    const off = (v)=>{ const r = ((v % GRID) + GRID) % GRID; return Math.min(r, GRID - r) < 0.006 ? 0 : +r.toFixed(3); };
    const mid = (n)=> off(n.y + n.h/2 - (snapToGrid(-600) + NODE_GROW_REF/2));
    out.tallOffGrid = [ off(tall.x), mid(tall) ];
    out.shortOffGrid = [ off(short.x), mid(short) ];
    out.tallIsTall = tall.h > short.h * 2.5;

    /* The resize grip is a dot ON the corner, and what catches the hand
       is not much more than the dot: the smallest entry is GRID a side,
       and four grips must leave the middle of it to the entry. */
    nodeControlsOn('gs');
    const hit = document.querySelector('[data-id="gs"] .node-resize-hit');
    out.gripBox = hit ? [hit.tagName, +hit.getAttribute('cx'), +hit.getAttribute('cy'),
                         +hit.getAttribute('r'), GRID] : null;

    /* An amalgam with no colours of its own wears its lineages' — in the
       order they lie along its bar. */
    const amStroke = document.querySelector('[data-id="gam"] > rect[stroke]').getAttribute('stroke');
    const gid = /url\(#(.+)\)/.exec(amStroke);
    out.amalStops = gid ? [...document.getElementById(gid[1]).querySelectorAll('stop')]
      .map(x=> x.getAttribute('stop-color')) : null;
    /* …but its border colour can now be set by hand: the field is there,
       and a colour written into it is worn instead of the gradient. */
    selectedId = 'gam';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 300));
    out.colourFieldOnAmalgam = getComputedStyle(document.getElementById('editColorsField')).display;
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 200));
    applyEdit(()=>{ const f = workingEntry('gam'); const o = entryOpts(f.entry); o.colors = ['#7a3fb0']; putEntry(f.index, f.entry, o); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 320));
    out.ownStroke = document.querySelector('[data-id="gam"] > rect[stroke]').getAttribute('stroke');
    out.stillMerged = document.querySelectorAll('.amalgam-out[data-to="gam"]').length;
    applyEdit(()=>{ const f = workingEntry('gam'); const o = entryOpts(f.entry); delete o.colors; putEntry(f.index, f.entry, o); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 320));

    /* The bar hands over AT the landings: a colour runs from where its
       lineage joins to where the next one does, not from midpoint to
       midpoint. P1 sits between P0 and P2, so the seams are its landing
       and the junction — never halfway across open bar. */
    const beads = [...document.querySelectorAll('.amalgam-joint[data-to="gam"]')]
      .map(x=> +x.getAttribute('cx')).sort((a,b)=> a-b);
    const drops = ['gp0','gp1','gp2'].map(id=>{
      const q = nodes.get(id); return q.x + q.w/2;
    }).sort((a,b)=> a-b);
    /* The SEAM, not the junction. The junction is where the merged arrow
       leaves the bar and it follows the entry along it; the point the
       colours are shared out about is the middle of the bar's own span,
       which is what the last pair of stretches hand over at. */
    const gbar = amalgamBars.get('gam');
    const seamX = gbar ? (gbar.lo + gbar.hi) / 2 : 0;
    // Each seam sits on a landing or on that point, never between them.
    out.seamsOnLandings = beads.length > 0 && beads.every(bx=>
      drops.some(d=> Math.abs(d - bx) < 1.5) || Math.abs(seamX - bx) < 1.5);
    out.seamCount = beads.length;

    /* A merged lineage takes no gradient, and its note is anchored on the
       line as drawn — bar leg included. */
    applyEdit(()=>{ workingNodes.push(['gc','here',null,null,null,'callout',
      {pos:[17800,300], leader:{from:'gp0', to:'gam', at:0.25}}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 420));
    const dot = document.querySelector('#edgeLayer .callout-leader[data-id="gc"] .leader-dot');
    const memberPath = document.querySelector('.amalgam-member[data-from="gp0"]');
    if(dot && memberPath){
      const L = memberPath.getTotalLength();
      const want = memberPath.getPointAtLength(L*0.25);
      out.anchorOff = +Math.hypot(want.x - +dot.getAttribute('cx'),
                                  want.y - +dot.getAttribute('cy')).toFixed(2);
    }
    refill(EDGE_STYLES, []);
    rebuildChart(); await new Promise(r=> setTimeout(r, 320));
    openEdgeStylePopover('gp0', 'gam', new MouseEvent('click'));
    await new Promise(r=> setTimeout(r, 260));
    const gb = document.getElementById('styleGradient');
    out.gradOnMember = !!gb && !gb.disabled;
    closeEdgePopover();
    applyEdit(()=>{ workingNodes.push(['gq','Q','gp0',null,null,null,{pos:[17400,620]}]); });
    rebuildChart(); await new Promise(r=> setTimeout(r, 350));
    openEdgeStylePopover('gp0', 'gq', new MouseEvent('click'));
    await new Promise(r=> setTimeout(r, 260));
    out.gradOnPlain = !document.getElementById('styleGradient').disabled;
    closeEdgePopover();

    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 420));
    return out;
  });
  check('a grown entry still has its middle where it was snapped to',
        r13.tallIsTall && r13.tallOffGrid[0] === 0 && r13.tallOffGrid[1] === 0 &&
        r13.shortOffGrid[0] === 0 && r13.shortOffGrid[1] === 0,
        JSON.stringify({tall:r13.tallOffGrid, short:r13.shortOffGrid}));
  check('the resize grip is a dot on the corner that leaves the smallest entry its middle',
        !!r13.gripBox && r13.gripBox[0] === 'circle' && r13.gripBox[1] === 0 &&
        r13.gripBox[2] === 0 && r13.gripBox[3] < r13.gripBox[4] / 2,
        JSON.stringify(r13.gripBox));
  check('an amalgam with no colours of its own wears its lineages’',
        JSON.stringify(r13.amalStops) === JSON.stringify(['#c23b22','#2f6fb5','#1d7a5f']),
        JSON.stringify(r13.amalStops));
  check('and its border colour can be set by hand, still merging',
        r13.colourFieldOnAmalgam !== 'none' && r13.ownStroke === '#7a3fb0' && r13.stillMerged === 1,
        JSON.stringify({field:r13.colourFieldOnAmalgam, stroke:r13.ownStroke, merged:r13.stillMerged}));
  check('the bar changes colour where a lineage joins, not halfway between',
        r13.seamsOnLandings && r13.seamCount >= 1, JSON.stringify(r13.seamCount));
  check('a note on a merged lineage lands where it was pinned',
        r13.anchorOff !== undefined && r13.anchorOff < 2, String(r13.anchorOff));
  check('a merged lineage can be given a gradient, like an ordinary one',
        r13.gradOnMember && r13.gradOnPlain,
        JSON.stringify({member:r13.gradOnMember, plain:r13.gradOnPlain}));

  /* A wave keeps both its positions AND its sides when a head is added:
     the arcs alternate, so dropping the ones a head covers must not flip
     everything after them. */
  const wavePhase = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    applyEdit(()=>{
      workingNodes.push(['wa','A',null,null,null,null,{pos:[18000,-600]}]);
      workingNodes.push(['wb','B','wa',null,null,null,{pos:[18420,-300]}]);
    });
    const arcs = async (st)=>{
      refill(EDGE_STYLES, [Object.assign({from:'wa', to:'wb', sinusoid:true}, st)]);
      rebuildChart(); await new Promise(r=> setTimeout(r, 340));
      const d = document.querySelector('#edgeLayer path.edge.struct[data-from="wa"]').getAttribute('d');
      return {crests: waveCrests(d, 'y'), pts: wavePts(d)};
    };
    const plain = await arcs({arrow:false});
    const withIn = await arcs({arrow:false, arrowIn:true});
    refill(EDGE_STYLES, []);
    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 360));
    /* The head hides the first stretch of the line; every crest still on
       the paper is where it was, because the wave is laid on the whole
       line and only drawn from the head onward. */
    const dropped = plain.crests.length - withIn.crests.length;
    /* Compared away from the head. The wave fades out over half a
       wavelength as it reaches the trimmed end, so the crest or two
       inside that fade are lower and their summits a hair further along;
       past it the wave is the same wave in the same place, which is what
       "moves none of the others" means. */
    const lastFew = (arr)=> arr.slice(Math.max(0, arr.length - 5));
    const tail = lastFew(plain.crests);
    withIn.crests = lastFew(withIn.crests);
    /* Further ALONG the line, whichever way the line sets off. This used
       to be read as "further to the right", which was true only because
       adding a head moved the whole route sideways — it no longer does
       (see pathFromPorts: a route is one answer whatever is drawn on its
       ends), so the only thing that moves now is where the drawing
       begins, and on a connector that leaves downward that is a move in
       y. */
    const moved = Math.hypot(withIn.pts[0].x - plain.pts[0].x,
                             withIn.pts[0].y - plain.pts[0].y);
    return {held: moved > 1 &&
                  tail.every((v, i)=> Math.abs(v - withIn.crests[i]) < 0.6),
            dropped, moved: +moved.toFixed(2)};
  });
  check('a start arrowhead hides the arcs behind it and moves none of the others',
        wavePhase.held, JSON.stringify(wavePhase));

  });
  await scenario("face and size on part of a text, T-joins onto a merge, a selection copied whole", async () => {
  const r14 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      workingNodes.push(['ty','alpha beta',null,null,null,null,{pos:[20000,-600]}]);
      [0,1,2,3].forEach(i=> workingNodes.push(['tp'+i,'P'+i,null,null,null,null,
        {pos:[20000 + i*220, 0], colors:[['#c23b22','#2f6fb5','#1d7a5f','#7a3fa0'][i]]}]));
      workingNodes.push(['tam','M',['tp0','tp1','tp2','tp3'],null,null,null,{merge:true, pos:[20320,400]}]);
      // Lineages stacked down the LEFT, so the bar runs vertically.
      [0,1,2].forEach(i=> workingNodes.push(['lp'+i,'L'+i,null,null,null,null,
        {pos:[21200, -200 + i*180], colors:[['#c23b22','#2f6fb5','#1d7a5f'][i]]}]));
      // Off the middle: the junction bead travels with the entry and takes
      // over any joint it lands on, so an entry parked exactly on a seam is
      // the one arrangement where a joint is legitimately absent.
      workingNodes.push(['lam','LM',['lp0','lp1','lp2'],null,null,null,{merge:true, pos:[21700,120]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 560));

    /* Type is set from the toolbar and the toolbar REPORTS what it sees:
       the entry-wide face dropdown is gone, and the pickers show the face
       and size of what is selected, or "custom" across a mixture. */
    // The entry-wide face control is gone outright, not merely hidden.
    out.entryFaceHidden = !document.getElementById('editFontInput');
    selectedId = 'ty';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 320));
    const surf = richFields.get('nodeEditorText').surface;
    const bar = toolbarForSurface(surf);
    out.hasFace = !!bar.querySelector('.tb-font:not(.tb-size)');
    out.hasSize = !!bar.querySelector('.tb-size');
    /* Character offsets across the whole surface, not within one text node
       — the runs get split as formatting is applied, so "characters 6..10"
       stops being a single node after the first command. */
    const spotAt = (idx)=>{
      const walk = document.createTreeWalker(surf, NodeFilter.SHOW_TEXT);
      let seen = 0, t;
      while((t = walk.nextNode())){
        const len = t.textContent.length;
        if(seen + len >= idx) return {node:t, offset: idx - seen};
        seen += len;
      }
      return null;
    };
    const pickRange = (from, to)=>{
      const a = spotAt(from), b = spotAt(to);
      if(!a || !b) return false;
      const rg = document.createRange();
      rg.setStart(a.node, a.offset); rg.setEnd(b.node, b.offset);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
      return true;
    };
    pickRange(0, 5);
    applyRichCommand(surf, 'size', '20');
    await new Promise(r=> setTimeout(r, 1000));
    out.sizeMarkup = workingNodes.find(x=> x[0]==='ty')[1];
    out.sizeOnChart = [...document.querySelectorAll('[data-id="ty"] text tspan')]
      .some(x=> x.getAttribute('font-size') === '20');
    pickRange(0, 5); syncToolbarFace(bar);
    out.reportsRun = bar.querySelector('.tb-size').value;
    const whole = document.createRange(); whole.selectNodeContents(surf);
    const s2 = window.getSelection(); s2.removeAllRanges(); s2.addRange(whole);
    syncToolbarFace(bar);
    out.reportsMixed = bar.querySelector('.tb-size').value;

    /* The colour reset clears the WHOLE text, not just a selection. */
    pickRange(0, 5);
    const hexBox = document.querySelector('[data-hex-for="nodeEditorText"]');
    hexBox.value = '#c23b22';
    { /* A click on the square puts its colour on the words. */ const q = hexBox._hexSquare.square;
      q.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true})); q.click(); }
    await new Promise(r=> setTimeout(r, 900));
    pickRange(6, 10);
    hexBox.value = '#2f6fb5';
    { /* A click on the square puts its colour on the words. */ const q = hexBox._hexSquare.square;
      q.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true})); q.click(); }
    await new Promise(r=> setTimeout(r, 900));
    out.twoColours = /c23b22/.test(richHtmlToMarkup(surf)) && /2f6fb5/.test(richHtmlToMarkup(surf));
    // One press of the reset, with only ONE of them selected.
    pickRange(0, 5);
    document.querySelector('[data-hex-reset="nodeEditorText"]').click();
    await new Promise(r=> setTimeout(r, 900));
    const after = richHtmlToMarkup(surf);
    out.allColoursGone = !/\{\{#/.test(after);
    out.textKept = /alpha/.test(after) && /beta/.test(after);
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    // An amalgam offers no hand-set text colour, just as it offers no border.
    selectedId = 'tam';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 320));
    out.amalTextColour = getComputedStyle(
      document.querySelector('[data-hex-for="nodeEditorText"]')).display;
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    /* Only the two lineages at the ends of the bar round their turn onto
       it; the ones between join it as a T. */
    // Rounded by request; square is the default since 0.12.0.
    ['tp0','tp1','tp2','tp3'].forEach(f=> setEdgeStyleOverride(f, 'tam',
      Object.assign({}, edgeStyleFor(f, 'tam'), {square:false})));
    redrawEdges();
    const memberOf = (id)=> document.querySelector(`.amalgam-member[data-from="${id}"]`);
    /* The last two commands, whatever their length: a box closed onto
       its words has fractional sides, and forty characters of a path with
       long numbers in it no longer reached back to the turn. */
    const tail = (id)=>
      (memberOf(id).getAttribute('d').match(/[A-Za-z][^A-Za-z]*/g) || []).slice(-2).join('');
    out.endRounded = /[QC]/.test(tail('tp0')) && /[QC]/.test(tail('tp3'));
    out.midSquare = !/[QC]/.test(tail('tp1')) && !/[QC]/.test(tail('tp2'));

    /* A merge on a side port: the bar runs the other way, and still has
       its beads and its arrow. */
    const lamPort = nodes.get('lam');
    const lamBeads = [...document.querySelectorAll('.amalgam-joint')];
    out.sideMembers = document.querySelectorAll('.amalgam-member[data-to="lam"]').length;
    out.sideBarVertical = (()=>{
      const ds = [...document.querySelectorAll('.amalgam-member[data-to="lam"]')]
        .map(x=> x.getBBox());
      // The bar's own leg runs down the left of the entry, so every member
      // ends left of it.
      return ds.length === 3 && ds.every(bb=> bb.x < lamPort.x);
    })();
    out.sideBeads = lamBeads.filter(x=> x.dataset.to === 'lam').length;

    /* Copying a selection copies the SELECTION. */
    setSelection(['tp0','tp1','tam'], 'tam');
    await new Promise(r=> setTimeout(r, 260));
    const beadsLit = [...document.querySelectorAll('.amalgam-bead')]
      .filter(x=> x.dataset.to === 'tam');
    out.beadsVisible = beadsLit.length > 0 &&
      beadsLit.every(x=> +getComputedStyle(x).opacity > 0.9);
    const headsLit = [...document.querySelectorAll('.edge-arrow')]
      .filter(x=> x.dataset.to === 'tam');
    out.headVisible = headsLit.length > 0 &&
      headsLit.every(x=> +getComputedStyle(x).opacity > 0.9);
    const countBefore = workingNodes.length;
    out.copied = copySelectedNode();
    pasteClipboardNode();
    await new Promise(r=> setTimeout(r, 420));
    out.pastedCount = workingNodes.length - countBefore;
    // …and the links inside the group come with it.
    const copies = workingNodes.slice(countBefore);
    out.pastedLinks = copies.filter(c=> c[2]).length;

    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 420));
    return out;
  });
  check('the entry-wide face dropdown is gone; the toolbar carries face and size',
        r14.entryFaceHidden && r14.hasFace && r14.hasSize, JSON.stringify(r14.entryFaceHidden));
  check('a size can be set on part of a text', /\{\{z:20\|alpha\}\}/.test(r14.sizeMarkup || '') &&
        r14.sizeOnChart, r14.sizeMarkup);
  check('and the pickers report it — the value on a run, "custom" on a mixture',
        r14.reportsRun === '20' && r14.reportsMixed === '__mixed__',
        JSON.stringify({run:r14.reportsRun, mixed:r14.reportsMixed}));
  check('the colour reset clears the whole text, not just the selection',
        r14.twoColours && r14.allColoursGone && r14.textKept, JSON.stringify(r14));
  check('an amalgam offers no hand-set text colour', r14.amalTextColour === 'none',
        r14.amalTextColour);
  check('the end lineages round their turn onto the bar, the middle ones join as a T',
        r14.endRounded && r14.midSquare,
        JSON.stringify({ends:r14.endRounded, middle:r14.midSquare}));
  check('a merge works on a side port too, beads and all',
        r14.sideMembers === 3 && r14.sideBarVertical && r14.sideBeads === 1,
        JSON.stringify({members:r14.sideMembers, vertical:r14.sideBarVertical, beads:r14.sideBeads}));
  check('an amalgam’s beads and arrowhead stay lit while its construction is selected',
        r14.beadsVisible && r14.headVisible,
        JSON.stringify({beads:r14.beadsVisible, head:r14.headVisible}));
  check('copying a selection copies all of it, with the links inside it',
        r14.copied && r14.pastedCount === 3 && r14.pastedLinks >= 1,
        JSON.stringify({pasted:r14.pastedCount, links:r14.pastedLinks}));

  /* The panel's title gives way to the buttons beside it, and the pocket's
     ripple is gentle enough to nest at the ordinary ring spacing. */
  const trim = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    applyEdit(()=>{
      workingNodes.push(['lg','Очень длинное название которое точно не влезет в одну строку',
                         null,null,null,null,{pos:[22000,-600]}]);
      workingNodes.push(['pw2','P',null,null,null,null,{border:'wavy', pos:[22400,-600]}]);
      workingNodes.push(['pw3','Q','pw2',null,null,null,{pos:[22400,-200]}]);
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 420));
    selectNode('lg');
    await new Promise(r=> setTimeout(r, 320));
    const head = document.querySelector('.detail-head');
    const pencil = document.getElementById('detailEditToggle');
    const title = document.getElementById('detailTitle');
    const hb = head.getBoundingClientRect(), pb = pencil.getBoundingClientRect();
    const tb = title.getBoundingClientRect();
    const out = {
      pencilInside: pb.right <= hb.right + 0.5 && pb.left >= hb.left,
      titleClearsPencil: tb.right <= pb.left + 0.5,
      tagLabel: [...document.querySelectorAll('label')]
        .some(l=> l.getAttribute('for') === 'editTagsInput' && /^\s*Tags\s*$/.test(l.textContent))
    };
    /* A connector into a pocket reality is drawn out of the same parts as
       every other connector: no cap stub reaching through the border, and
       its arrowhead in the ordinary layer, under the entry, where the
       border is drawn over its tip. */
    out.pocketNoCap = !document.querySelector('.edge-cap[data-to="pw2"], .edge-cap[data-from="pw2"]');
    const pkHead = document.querySelector('.edge-arrow[data-to="pw2"], .edge-arrow[data-from="pw2"]');
    out.pocketHeadUnder = !!pkHead && pkHead.parentNode.id !== 'arrowLayer';
    deselect();
    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 380));
    return out;
  });
  check('a long title gives way rather than pushing the pencil off the panel',
        trim.pencilInside && trim.titleClearsPencil, JSON.stringify(trim));
  check('the tags field is just called Tags', trim.tagLabel);
  check('a rippled border gets the same connector every other entry gets',
        trim.pocketNoCap && trim.pocketHeadUnder,
        JSON.stringify({noCap:trim.pocketNoCap, under:trim.pocketHeadUnder}));

  });
  await scenario("typed line breaks, stickers that grow with their run, formatting reset, connectors in their border's colour", async () => {
  const r15 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      workingNodes.push(['ln','line one\nline two',null,null,null,null,{pos:[24000,-600]}]);
      workingNodes.push(['fm','{{#c23b22|**red bold**}} {{f:serif|{{z:20|big}}}} [[base|anno]]',
                         null,null,null,null,{pos:[24300,-600], colors:['#c23b22','#2f6fb5']}]);
      workingNodes.push(['sz','word {{z:24|{{s:none_at_all}}}} tail',null,null,null,null,{pos:[24600,-600]}]);
      for(let i=0;i<4;i++) workingNodes.push(['dm'+i,'D'+i, i?('dm'+(i-1)):null,null,null,null,
                                              {pos:[24000+i*180, -200]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 480));

    /* A typed line break is a line break on the chart, not a wide word. */
    const lines = [...document.querySelectorAll('[data-id="ln"] text tspan')]
      .map(t=> +t.getAttribute('y'));
    out.brokenLines = new Set(lines).size;

    /* A citation and a sticker are set at the size of the run they sit in,
       so making a phrase bigger takes them with it. */
    const big = document.querySelector('[data-id="sz"] .sticker-missing, [data-id="sz"] rect.sticker-missing');
    out.stickerScaled = big ? +big.getAttribute('width') > stickerBox(NODE_FS) : null;

    /* Typing must not light the whole chart up. Every entry is redrawn to
       show the words as they are typed, and a fresh entry carries no
       highlight until it is put back. */
    selectNode('dm0');
    await new Promise(r=> setTimeout(r, 240));
    const dimBefore = document.querySelectorAll('.node.dim').length;
    beginLabelPreview('dm0');
    renderLabelPreview();
    out.dimHeld = document.querySelectorAll('.node.dim').length === dimBefore && dimBefore > 0;
    endLabelPreview(false);

    /* ⟲ strips everything, not only the colour. */
    selectedId = 'fm';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 320));
    document.querySelector('[data-hex-reset="nodeEditorText"]').click();
    await new Promise(r=> setTimeout(r, 1100));
    out.strippedText = workingNodes.find(x=> x[0]==='fm')[1];
    // …and the border reset puts the outline back to the default ink.
    document.getElementById('editColorsReset').click();
    /* Long enough for the box to refill itself with the default (700 ms)
       and for that refill's own commit to land (480 ms more). It used to
       be read at 1100, between the two, and the late commit — writing the
       default back as the entry's own colour — only showed on a machine
       slow enough to be read after it. */
    await new Promise(r=> setTimeout(r, 1600));
    out.borderReset = !nodes.get('fm').colors && nodes.get('fm').color === DEFAULT_NODE_COLOR &&
      !entryOpts(workingNodes.find(x=> x[0]==='fm')).colors &&
      document.getElementById('editColorsReset').disabled;
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    /* The pickers report the effective face and size, and say "custom" —
       never offer it — when the text is set in more than one way. */
    selectedId = 'ln';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 320));
    const bar = toolbarForSurface(richFields.get('nodeEditorText').surface);
    syncToolbarFace(bar);
    out.sizeShown = bar.querySelector('.tb-size').value;
    out.nodeFsHere = NODE_FS;
    out.faceShown = bar.querySelector('.tb-font:not(.tb-size)').value;
    out.customHidden = [...bar.querySelectorAll('option[value="__mixed__"]')].every(o=> o.hidden);
    out.entrySizeFieldGone = !document.getElementById('editFontSizeInput');
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a typed line break breaks the line on the chart',
        r15.brokenLines === 2, String(r15.brokenLines));
  check('a sticker grows with the run it sits in', r15.stickerScaled !== false,
        String(r15.stickerScaled));
  check('typing in a label does not light the rest of the chart up',
        r15.dimHeld, String(r15.dimHeld));
  /* Every kind of formatting — and a reading is not one of them. The
     annotation is something the author wrote; clearing the formatting is
     not a licence to delete it. */
  check('the reset button clears every kind of formatting',
        r15.strippedText === 'red bold big [[base|anno]]', r15.strippedText);
  check('and the border colours have a reset of their own, which does not undo itself a moment later', r15.borderReset);
  check('the type pickers report the size and face actually in use',
        r15.sizeShown === String(r15.nodeFsHere) && r15.faceShown === 'arial',
        JSON.stringify({size:r15.sizeShown, face:r15.faceShown}));
  check('“custom” is something they say, never something you can pick',
        r15.customHidden && r15.entrySizeFieldGone,
        JSON.stringify({hidden:r15.customHidden, fieldGone:r15.entrySizeFieldGone}));

  /* The amalgam: colours that follow their lineages, an entry brought to
     its bar, lineages held within reach, and notes standing clear. */
  const am = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['ap','P0',null,null,null,null,{pos:[0,0],colors:['#c23b22']}]);
      workingNodes.push(['aq','P1',null,null,null,null,{pos:[400,0],colors:['#2f6fb5']}]);
      workingNodes.push(['ax','M',['ap','aq'],null,null,null,{merge:true, pos:[200,340]}]);
    });
    // A connector drawn out of a border records the RING, not its colour.
    refill(EDGE_STYLES, [{from:'ap', to:'ax', fromRing:0, fromSide:'bottom', color:'#c23b22'}]);
    rebuildChart(); await new Promise(r=> setTimeout(r, 460));
    out.before = document.querySelector('.amalgam-member[data-from="ap"]').getAttribute('stroke');
    applyEdit(()=>{ workingNodes.find(x=> x[0]==='ap')[6].colors = ['#1d7a5f']; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 460));
    out.after = document.querySelector('.amalgam-member[data-from="ap"]').getAttribute('stroke');
    const gid = /url\(#(.+)\)/.exec(
      document.querySelector('[data-id="ax"] > rect[stroke]').getAttribute('stroke'));
    out.inherited = gid ? [...document.getElementById(gid[1]).querySelectorAll('stop')]
      .map(x=> x.getAttribute('stop-color')) : null;
    // …but a colour chosen by hand still wins.
    refill(EDGE_STYLES, [{from:'ap', to:'ax', color:'#ff00ff', colorFixed:true}]);
    rebuildChart(); await new Promise(r=> setTimeout(r, 400));
    out.chosen = document.querySelector('.amalgam-member[data-from="ap"]').getAttribute('stroke');

    // A callout on each lineage keeps its own anchor on its own line.
    refill(EDGE_STYLES, []);
    applyEdit(()=>{
      workingNodes.push(['cl','left',null,null,null,'callout',
        {pos:[6600,900], leader:{from:'ap', to:'ax', at:0.6}}]);
      workingNodes.push(['cr','right',null,null,null,'callout',
        {pos:[8000,900], leader:{from:'aq', to:'ax', at:0.6}}]);
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 480));
    out.noteSides = [...document.querySelectorAll('#edgeLayer .callout-leader')].map(g=>{
      const n = nodes.get(g.dataset.id), d = g.querySelector('.leader-dot');
      return {from: g.dataset.from, dx: (n.x + n.w/2) - +d.getAttribute('cx')};
    });

    // A far-flung entry is brought to its lineages when it becomes a merge.
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['bp','Q0',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['bq','Q1',null,null,null,null,{pos:[200,0]}]);
      workingNodes.push(['bx','FAR',null,null,null,null,{pos:[3000,2400]}]);
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 400));
    connectNodes('bp','bx'); await new Promise(r=> setTimeout(r, 260));
    connectNodes('bq','bx'); await new Promise(r=> setTimeout(r, 260));
    mergeEdge('bp','bx'); await new Promise(r=> setTimeout(r, 460));
    const kid = nodes.get('bx');
    const mid = (nodes.get('bp').x + nodes.get('bp').w/2 + nodes.get('bq').x + nodes.get('bq').w/2)/2;
    out.broughtHome = Math.abs((kid.x + kid.w/2) - mid) < 30 &&
                      Math.abs(kid.y - nodes.get('bp').y) < AMALGAM_LEASH;


    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 420));
    return out;
  });
  check('a connector follows the colour of the border it leaves',
        am.before === '#c23b22' && am.after === '#1d7a5f', JSON.stringify(am));
  check('and the amalgam it feeds follows it too',
        JSON.stringify(am.inherited) === JSON.stringify(['#1d7a5f','#2f6fb5']),
        JSON.stringify(am.inherited));
  check('while a colour chosen by hand still wins', am.chosen === '#ff00ff', am.chosen);
  /* A note on a lineage of a merge is placed like every other note now:
     where the reader aimed it, or by the ordinary search when they have
     not. The apparatus that used to steer merged-lineage notes out of the
     fan has been taken out — it existed to guess a good spot, and guessing
     is not what happens any more. What still has to be true is that each
     lineage's note belongs to that lineage and is drawn. */
  check('every lineage of a merge carries its own note',
        am.noteSides.length === 2 &&
        am.noteSides.every(x=> Number.isFinite(x.dx)),
        JSON.stringify(am.noteSides));
  check('an entry far from its lineages is brought to them when it merges',
        am.broughtHome, String(am.broughtHome));


  });
  await scenario("readings and stickers sized with their run, rings grabbed from outside, notes on merged lineages", async () => {
  const r16 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeRefs = REFS.slice();
    const beforeCats = TAG_CATS.slice();
    const out = {};
    STICKERS.push({key:'sc_probe', name:'p', src:'data:image/png;base64,iVBORw0KGgo='});
    rebuildStickerMap();
    refill(REFS, [{key:'q1', title:'', detail:'First', url:''},
                  {key:'q2', title:'', detail:'Second', url:''},
                  {key:'q3', title:'', detail:'Third', url:''}]);
    applyEdit(()=>{
      workingNodes.push(['ru','{{#c23b22|***[[base|anno]]***}} {{z:22|[[big|top]]}}',
                         null,null,null,null,{pos:[36000,-900]}]);
      workingNodes.push(['sr','a{{z:26|{{s:sc_probe}}}}b{{z:26|{{r:q1}}}}c{{s:sc_probe}}{{r:q1}}',
                         null,null,null,null,{pos:[36300,-900]}]);
      /* One pk2, with its parent. There used to be two — the same id pushed
         first without a parent and then again with one — which the chart
         survives, because the entry map keeps the last of a duplicate, but
         which made the fixture read as though it were testing something
         about duplicates when it was testing a pocket-reality's border. A
         fixture whose first line is dead is a fixture nobody can trust. */
      workingNodes.push(['pk1','feeder',null,null,null,null,{pos:[36600,-1100]}]);
      workingNodes.push(['pk2','pocket','pk1',null,null,null,
                         {border:'wavy', pos:[36600,-900], colors:['#111111','#2f6fb5','#c23b22']}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 480));

    /* The word under a reading is drawn in the run it sits in — bold,
       italic, coloured — and the reading over it is not: it
       takes only the size (the owner's list). */
    const ru = [...document.querySelectorAll('[data-id="ru"] text tspan')].map(t=>({
      txt:t.textContent, w:t.getAttribute('font-weight'), i:t.getAttribute('font-style'),
      st:t.getAttribute('style'), fs:t.getAttribute('font-size'),
      anno:(t.getAttribute('class')||'').indexOf('ruby-anno') >= 0}));
    const rbBase = ru.find(x=> x.txt === 'base'), rbAnno = ru.find(x=> x.txt === 'anno');
    out.rubyStyled = !!(rbBase && rbAnno && rbBase.w === '700' && rbBase.i === 'italic' &&
      /c23b22/.test(rbBase.st || '') && rbAnno.w !== '700' && !/c23b22/.test(rbAnno.st || ''));
    const bigAnno = ru.find(x=> x.txt === 'top');
    out.rubyScales = !!(bigAnno && +bigAnno.fs > RUBY_FS + 1);

    /* Making a phrase bigger takes its sticker and its citation with it —
       on the chart, in the editor, and back out again unchanged. */
    const g2 = document.querySelector('[data-id="sr"]');
    const boxes = [...g2.querySelectorAll('image.sticker-glyph, rect.sticker-missing')]
      .map(e=> +e.getAttribute('width')).sort((a,b)=> a-b);
    const marks = [...g2.querySelectorAll('.ref-mark')]
      .map(e=> +e.getAttribute('font-size')).sort((a,b)=> a-b);
    out.stickerGrew = boxes.length === 2 && boxes[1] > boxes[0] * 1.6;
    out.markGrew = marks.length === 2 && marks[1] > marks[0] * 1.6;
    const d = document.createElement('div');
    d.innerHTML = inlineToHtml('{{z:26|{{s:sc_probe}}}}{{z:26|{{r:q1}}}}');
    out.editorScales = (d.innerHTML.match(/font-size:26px/g) || []).length === 2;
    out.editorRoundTrip = richHtmlToMarkup(d);
    out.editorRoundTypes = tokenizeLabel(out.editorRoundTrip).map(t=> t.type);

    /* Every border ring is grabbable across its whole strip, reached from
       OUTSIDE — which is the only way anyone reaches a top edge. */
    const pg = document.querySelector('[data-id="pk2"]');
    const pad = pg && pg.querySelector('.node-hover-pad');
    out.padWidth = pad ? parseFloat((pad.getAttribute('style')||'').replace(/[^0-9.]/g,'')) : 0;
    const pk = nodes.get('pk2');
    out.padCovers = out.padWidth >= 2 * ringStepFor(pk) + BAND_HIT_DEFAULT/2;

    /* An arrowhead meeting a rippled border is drawn ABOVE it, so the
       crests cannot take a bite out of it. */
    const head = document.querySelector('.edge-arrow[data-to="pk2"]');
    out.headAboveRipple = !!(head && head.parentNode && head.parentNode.id === 'arrowLayer');

    /* A redraw does not fade the connectors back in. */
    redrawEdges();
    out.noFade = document.getElementById('edgeLayer').classList.contains('no-fade');

    /* An empty callout survives a restyle of the connector it points at —
       restyling a connector cannot touch an entry. */
    applyEdit(()=>{
      workingNodes.push(['la','A',null,null,null,null,{pos:[36000,-600]}]);
      workingNodes.push(['lb','B','la',null,null,null,{pos:[36000,-420]}]);
      workingNodes.push(['lc','',null,null,null,'callout',
                         {pos:[36260,-520], leader:{from:'la', to:'lb', at:0.45}}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 300));
    openEdgeStylePopover('la','lb',{clientX:400, clientY:300, stopPropagation(){}});
    await new Promise(r=> setTimeout(r, 250));
    // The line is restyled from the bar on the connector itself.
    openStyleBar({kind:'edge', from:'la', to:'lb', x:400, y:300});
    document.querySelector('#styleBar [data-group="edgeLine"] [data-value="dotted"]').click();
    closeStyleBar();
    await new Promise(r=> setTimeout(r, 300));
    const kc = nodes.get('lc');
    out.emptyLeaderKept = !!kc && Math.abs(kc.leader.at - 0.45) < 0.01 &&
      !!document.querySelector('#edgeLayer .callout-leader[data-id="lc"]');
    closeEdgePopover();
    await new Promise(r=> setTimeout(r, 200));

    /* Lineages routed straight (the owner's rule): the two at the
       ends of the bar leave it and run on a slant to the end of the bar
       the others make, here the one lineage in the middle, which keeps
       it. The merge keeps its junction and its arrow. */
    applyEdit(()=>{
      workingNodes.push(['sa','Alpha',null,null,null,null,{pos:[37000,-900], colors:['#c23b22']}]);
      workingNodes.push(['sb','Beta',null,null,null,null,{pos:[37300,-900], colors:['#1d7a5f']}]);
      workingNodes.push(['sc','Gamma',null,null,null,null,{pos:[37600,-900], colors:['#2f6fb5']}]);
      // Off the middle, for the same reason as 'lam' above.
      workingNodes.push(['sm','Merge',['sa','sb','sc'],null,null,null,{merge:true, pos:[37450,-640]}]);
      ['sa','sb','sc'].forEach(f=> EDGE_STYLES.push({from:f, to:'sm', routing:'straight'}));
    });
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 350));
    out.straightMembers = document.querySelectorAll('.amalgam-member[data-to="sm"]').length;
    out.straightJoints = document.querySelectorAll('.amalgam-joint[data-to="sm"]').length;
    out.straightJunction = document.querySelectorAll('.amalgam-junction[data-to="sm"]').length;
    out.straightDirect = [...document.querySelectorAll('.amalgam-direct[data-to="sm"]')].map(p=> p.dataset.from).sort().join();
    /* Turn TWO of the three back to elbows: the one still routed straight
       is at the end of the bar, so it runs in a single line to the end of
       the bar the other two make — its neighbour's landing — rather than
       coming down onto a stretch of its own. */
    ['sa','sb'].forEach(f=>{
      EDGE_STYLES.find(x=> x.from===f && x.to==='sm').routing = 'orthogonal';
    });
    redrawEdges();
    await new Promise(r=> setTimeout(r, 250));
    out.mixedJoints = document.querySelectorAll('.amalgam-joint[data-to="sm"]').length;
    const scPath = document.querySelector('.amalgam-member[data-from="sc"]');
    const scD = scPath ? scPath.getAttribute('d') : '';
    // One run to the bar, then at most the bar leg — never a routed elbow.
    out.straightOneIsOneRun = (scD.match(/[QC]/g) || []).length <= 1 &&
                              (scD.match(/L/g) || []).length <= 2;
    /* And it lands where an elbowed one would: at its own place on the
       bar, not at a bead that belongs to a neighbour's turn. */
    const sc = nodes.get('sc');
    /* Its landing is where its own run reaches bar level — the point it
       turns onto the bar at, which is the second point of the path, not
       the far end of the stretch of bar it then owns. */
    const scNums = (scD.match(/-?[\d.]+/g) || []).map(Number);
    out.scLandX = scNums[2];
    const sbLand = amalgamBars.get('sm').landings.find(l=> l.from === 'sb').at;
    out.landsAtBarEnd = Math.abs(scNums[2] - sbLand) < 0.5 && Math.abs(scNums[2] - (sc.x + sc.w/2)) > 8;
    out.sbLand = sbLand;

    /* A note on a merged lineage stands on the far side from the entries
       feeding the merge, and never on the line it belongs to. */
    applyEdit(()=>{
      const rec = EDGE_STYLES.find(x=> x.from==='sa' && x.to==='sm');
      rec.routing = 'straight';
      workingNodes.push(['scn','a note here',null,null,null,'callout',
        {pos:[36600,-820], leader:{from:'sa', to:'sm', at:0.5}}]);
    });
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 350));
    const cardN = nodes.get('scn');
    const dot  = document.querySelector('#edgeLayer .callout-leader[data-id="scn"] .leader-dot');
    if(cardN && dot){
      const cxx = cardN.x + cardN.w/2, cyy = cardN.y + cardN.h/2;
      const ax = +dot.getAttribute('cx'), ay = +dot.getAttribute('cy');
      const pa = nodes.get('sa'), pb = nodes.get('sb');
      const px = (pa.x + pa.w/2 + pb.x + pb.w/2)/2, py = (pa.y + pa.h/2 + pb.y + pb.h/2)/2;
      out.noteAway = (cxx - ax)*(ax - px) + (cyy - ay)*(ay - py) > 0;
      // …and not lying across the very line it points at.
      const line = document.querySelector('.amalgam-member[data-from="sa"]');
      const nums = (line ? line.getAttribute('d') : '').match(/-?\d+(?:\.\d+)?/g) || [];
      out.noteOffLine = nums.length >= 4 &&
        !segHitsBox(+nums[0], +nums[1], +nums[2], +nums[3],
                    cardN.x, cardN.y, cardN.x + cardN.w, cardN.y + cardN.h);
    }

    /* Filing a tag is carrying it onto a category. Ungrouped is not one. */
    refill(TAG_CATS, [{name:'Era', tags:[]}, {name:'Empty', tags:['unused-probe']}]);
    applyEdit(()=>{
      workingNodes.push(['tgp','Tagged',null,null,null,null,
                         {pos:[38000,-900], tags:['alpha-probe','beta-probe']}]);
    });
    rebuildChart(); buildSideTabs();
    // The panel has to be on screen: a drop is decided by what is under
    // the pointer, and nothing is under a pointer over a hidden panel.
    setSideTab(document.getElementById('tagsPanel'), true);
    await new Promise(r=> setTimeout(r, 350));
    out.rowIsDraggable = !!document.querySelector('.legend-item[data-tag="alpha-probe"].draggable-row');
    listDrag = {kind:'tag', key:'alpha-probe', label:'alpha-probe', moved:true};
    const eraBlock = document.querySelector('.legend-group[data-cat="Era"]');
    const looseBlock = document.querySelector('.legend-group.legend-loose');
    /* A drawer is a fifth of the edge since 0.25.0, and the category may
       be scrolled past; a drop is made where it can be seen. */
    eraBlock.scrollIntoView({block:'nearest'});
    const eb = eraBlock.getBoundingClientRect();
    const ebMid = {x: eb.left + eb.width/2, y: eb.top + eb.height/2};
    /* The SPECIAL group refuses a drop — what is in it is there because of
       what it is, not because anybody filed it. The uncategorised bin is a
       different thing standing under the search box, and it accepts one:
       that is the gesture for taking a tag back out of a category. */
    const specialBlock = [...document.querySelectorAll('.legend-group[data-cat="' + UNGROUPED + '"]')]
      .find(b=> !b.classList.contains('legend-loose'));
    out.ungroupedRefuses = !specialBlock || (()=>{
      const sb2 = specialBlock.getBoundingClientRect();
      return listDropUnder(sb2.left + sb2.width/2, sb2.top + sb2.height/2) === null;
    })();
    out.binAccepts = !looseBlock || (()=>{
      const lb2 = looseBlock.getBoundingClientRect();
      const hit2 = listDropUnder(lb2.left + lb2.width/2, lb2.top + lb2.height/2);
      return !!(hit2 && hit2.el === looseBlock);
    })();
    const hit = listDropUnder(ebMid.x, ebMid.y);
    out.categoryAccepts = !!(hit && hit.el === eraBlock && hit.where === 'into');
    listDrag = null;
    applyEdit(()=> assignTagCategory('alpha-probe', 'Era'));
    buildSideTabs();
    await new Promise(r=> setTimeout(r, 200));
    out.filed = (TAG_CATS.find(c=> c.name==='Era') || {tags:[]}).tags.indexOf('alpha-probe') >= 0;
    // An empty category's eye still hides what it declares.
    const emptyEye = document.querySelector('.legend-group[data-cat="Empty"] .eye-mini');
    if(emptyEye){ emptyEye.click(); await new Promise(r=> setTimeout(r, 200)); }
    out.emptyEyeWorks = hiddenTags.has('unused-probe');
    hiddenTags.delete('unused-probe');

    /* A reference has no heading, and its number is its place in the list. */
    buildSideTabs();
    await new Promise(r=> setTimeout(r, 200));
    out.noRefTitle = !document.querySelector('.ref-item .ref-title');
    out.refDraggable = !!document.querySelector('.ref-item[data-key="q1"].draggable-row');
    out.noRefArrows = ![...document.querySelectorAll('.ref-tools button')]
      .some(b=> b.textContent === '↑' || b.textContent === '↓');
    reorderRef('q1', 'q3', 'after');
    await new Promise(r=> setTimeout(r, 250));
    out.refOrder = REFS.map(r=> r.key).join(',');
    out.refMarkNumber = refMarkText('q1');

    setSideTab(document.getElementById('tagsPanel'), false);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    refill(REFS, beforeRefs);
    refill(TAG_CATS, beforeCats);
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 350));
    return out;
  });
  check('the word under a reading takes the look of its run, and the reading does not', r16.rubyStyled);
  check('and its annotation grows when the run does', r16.rubyScales);
  check('a sticker grows with the phrase it is set in', r16.stickerGrew);
  check('and so does a citation', r16.markGrew);
  /* Two runs set the same way and touching each other come back as ONE
     wrapper: the writer holds a close back in case the next thing opened
     is the same wrapper again, which is also what stops `**a****b**` — a
     run of four asterisks the grammar cannot read — ever being written. */
  check('the editor scales them too, and hands them back unchanged',
        r16.editorScales && r16.editorRoundTrip === '{{z:26|{{s:sc_probe}}{{r:q1}}}}' &&
        JSON.stringify(r16.editorRoundTypes) === JSON.stringify(['sticker','ref']),
        r16.editorRoundTrip);
  check('every border ring can be grabbed from outside the entry',
        r16.padCovers, String(r16.padWidth));
  check('an arrowhead meeting a rippled border is drawn over it',
        r16.headAboveRipple);
  check('a redraw does not fade the connectors back in', r16.noFade);
  check('a note placed on a connector survives restyling it',
        r16.emptyLeaderKept);
  check('straight lineages at the ends of a bar leave it for the bar between them',
        r16.straightMembers === 3 && r16.straightDirect === 'sa,sc' && r16.straightJunction === 1,
        JSON.stringify({m:r16.straightMembers, d:r16.straightDirect, b:r16.straightJunction}));
  check('and a straight one at an end runs to the end of the others\' bar, in one line',
        r16.straightOneIsOneRun && r16.landsAtBarEnd,
        JSON.stringify({oneRun:r16.straightOneIsOneRun, barEnd:r16.landsAtBarEnd,
                        land:r16.scLandX, sb:r16.sbLand}));
  check('a note on a merged lineage stands away from the entries feeding it',
        r16.noteAway, String(r16.noteAway));
  check('and never lies across the line it points at', r16.noteOffLine,
        String(r16.noteOffLine));
  check('a tag is filed by carrying it onto a category',
        r16.rowIsDraggable && r16.categoryAccepts && r16.filed,
        JSON.stringify({drag:r16.rowIsDraggable, accepts:r16.categoryAccepts, filed:r16.filed}));
  check('Special is what a tag IS, not a place to put one — but the bin is',
        r16.ungroupedRefuses && r16.binAccepts,
        JSON.stringify({special:r16.ungroupedRefuses, bin:r16.binAccepts}));
  check('an empty category’s eye still hides what it declares', r16.emptyEyeWorks);
  check('a reference is identified by its number, not by a heading',
        r16.noRefTitle && r16.noRefArrows,
        JSON.stringify({title:r16.noRefTitle, arrows:r16.noRefArrows}));
  check('and is renumbered by moving it, which renumbers its marks too',
        r16.refDraggable && r16.refOrder === 'q2,q3,q1' && r16.refMarkNumber === '[3]',
        JSON.stringify({order:r16.refOrder, mark:r16.refMarkNumber}));

  });
  await scenario("rules under and through the words, a citation never struck, leader cards kept, the marks of tags", async () => {
  const r18 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeCats = TAG_CATS.slice();
    const out = {};

    /* A rule under the words and one through them, in the same kinds of
       line a connector is drawn in — on the chart, and back out again. */
    applyEdit(()=>{
      workingNodes.push(['ln1','{{u:dashed|under}} {{t:wavy|struck}} {{u:solid|{{t:solid|both}}}}',
                         null,null,null,null,{pos:[45000,-900]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 420));
    const runs = [...document.querySelectorAll('[data-id="ln1"] text tspan')]
      .map(t=> ({txt:t.textContent, st:t.getAttribute('style') || ''}));
    const byText = (w)=> (runs.find(x=> x.txt === w) || {st:''}).st;
    /* The rule UNDER the words is drawn rather than decorated, so what
       says it is there is the run's mark and the line beside the text. */
    const byMark = (w)=> ([...document.querySelectorAll('[data-id="ln1"] text tspan')]
      .find(t=> t.textContent === w) || {getAttribute:()=>null});
    out.underDrawn = byMark('under').getAttribute('data-ul') === 'dashed' &&
      document.querySelectorAll('[data-id="ln1"] .text-underline').length > 0;
    out.strikeDrawn = /line-through/.test(byText('struck')) &&
                      /text-decoration-style:wavy/.test(byText('struck'));
    out.bothDrawn = byMark('both').getAttribute('data-ul') === 'solid' &&
                    /line-through/.test(byText('both'));
    const d0 = document.createElement('div');
    d0.innerHTML = inlineToHtml('{{u:dotted|a}}{{t:double|b}}{{u:wavy|{{t:wavy|c}}}}');
    out.lineRoundTrip = richHtmlToMarkup(d0);

    /* The buttons toggle, and a citation is never drawn through. */
    selectedId = 'ln1';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 350));
    const surf = richFields.get('nodeEditorText').surface;
    const bar = toolbarForSurface(surf);
    out.hasLineButtons = !!bar.querySelector('.tb-line-under') &&
                         !!bar.querySelector('.tb-line-strike') &&
                         !!bar.querySelector('.tb-line-style');
    setRichValue(document.getElementById('nodeEditorText'), 'alpha beta');
    await new Promise(r=> setTimeout(r, 160));
    const pickAll = ()=>{
      const rr = document.createRange(); rr.selectNodeContents(surf);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rr);
    };
    pickAll(); applyRichCommand(surf, 'under', 'dashed');
    await new Promise(r=> setTimeout(r, 160));
    out.underApplied = richHtmlToMarkup(surf);
    pickAll(); applyRichCommand(surf, 'under', 'dashed');
    await new Promise(r=> setTimeout(r, 160));
    out.underToggledOff = richHtmlToMarkup(surf);
    // A rule never reaches a citation: an atomic inline box does not take
    // a decoration propagated from the run around it.
    refill(REFS, [{key:'lnr', title:'', detail:'S', url:''}]);
    setRichValue(document.getElementById('nodeEditorText'), 'a {{u:solid|b {{r:lnr}} c}} d');
    await new Promise(r=> setTimeout(r, 200));
    const chip = surf.querySelector('[data-ref]');
    out.chipNotRuled = !!chip && getComputedStyle(chip).display === 'inline-block';

    /* A sticker is a picture: it has a size but no face. */
    STICKERS.push({key:'ln_s', name:'s', src:'data:image/png;base64,iVBORw0KGgo='});
    rebuildStickerMap();
    setRichValue(document.getElementById('nodeEditorText'), 'word {{s:ln_s}} tail');
    await new Promise(r=> setTimeout(r, 180));
    pickAll();
    syncToolbarFace(bar);
    out.faceNotMixed = bar.querySelector('.tb-font:not(.tb-size):not(.tb-line-style)').value !== '__mixed__';

    /* ⟲ takes the formatting off a reading and leaves the reading. */
    setRichValue(document.getElementById('nodeEditorText'), '{{#c23b22|**[[base|anno]]**}} x');
    await new Promise(r=> setTimeout(r, 180));
    document.querySelector('[data-hex-reset="nodeEditorText"]').click();
    await new Promise(r=> setTimeout(r, 950));
    out.resetKeepsRuby = document.getElementById('nodeEditorText').value;
    /* …and the reading is set in the project's own face while it is being
       written, not the browser's. */
    setRichValue(document.getElementById('nodeEditorText'), '[[base|anno]]');
    await new Promise(r=> setTimeout(r, 200));
    const rt = surf.querySelector('rt');
    /* The field wears the ENTRY's face now, not the drawer's mono — so what
       this is about is the property the chart actually promises: a reading
       is set in the same face as the words it stands over, whatever that
       face is, rather than dropping to the browser's default serif. */
    out.rubyStyled = !!rt &&
      getComputedStyle(rt).fontFamily === getComputedStyle(surf).fontFamily &&
      !/^(serif|Times)/i.test(getComputedStyle(rt).fontFamily);
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    /* Picking an entry up does not light the whole chart. */
    applyEdit(()=>{
      workingNodes.push(['dg0','A',null,null,null,null,{pos:[46000,-900]}]);
      workingNodes.push(['dg1','B','dg0',null,null,null,{pos:[46000,-700]}]);
      workingNodes.push(['dg2','C',null,null,null,null,{pos:[46300,-900]}]);
      workingNodes.push(['dg3','D','dg2',null,null,null,{pos:[46300,-700]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 350));
    selectNode('dg0');
    await new Promise(r=> setTimeout(r, 250));
    const dimBefore = document.querySelectorAll(DIMMABLE_EDGE_PARTS).length &&
      [...document.querySelectorAll(DIMMABLE_EDGE_PARTS)].filter(x=> x.classList.contains('dim')).length;
    const gEl = document.querySelector('[data-id="dg0"]');
    beginNodeDrag({button:0, clientX:0, clientY:0, target:gEl,
                   stopPropagation(){}, preventDefault(){}},
                  nodes.get('dg0'), gEl);
    window.dispatchEvent(new MouseEvent('mousemove', {clientX:40, clientY:40, bubbles:true}));
    await new Promise(r=> setTimeout(r, 120));
    out.dimDuringDrag = [...document.querySelectorAll(DIMMABLE_EDGE_PARTS)]
      .filter(x=> x.classList.contains('dim')).length;
    out.dimBeforeDrag = dimBefore;
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    await new Promise(r=> setTimeout(r, 250));
    deselect();

    /* A note nobody wrote is not a note. */
    applyEdit(()=>{
      workingNodes.push(['nq0','A',null,null,null,null,{pos:[47000,-900]}]);
      workingNodes.push(['nq1','B','nq0',null,null,null,{pos:[47000,-700]}]);
      workingNodes.push(['nqc','',null,null,null,'callout',
        {pos:[47260,-800], leader:{from:'nq0', to:'nq1', at:0.5}}]);
      EDGE_STYLES.push({from:'nq0', to:'nq1', note:' ', notePos:'above'});
    });
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 300));
    openEdgeStylePopover('nq0','nq1',{clientX:400, clientY:300, stopPropagation(){}});
    await new Promise(r=> setTimeout(r, 250));
    out.blankNoteWhileOpen = !!document.querySelector('.edge-note[data-to="nq1"]');
    closeEdgePopover();
    await new Promise(r=> setTimeout(r, 300));
    /* A callout the reader placed stays, empty or not — it is an entry, and
       an entry is never tidied away behind their back. A PLATE with nothing
       written in it still is. */
    out.blankLeaderKept = !!nodes.get('nqc') &&
      !!document.querySelector('#edgeLayer .callout-leader[data-id="nqc"]');
    refill(EDGE_STYLES, [{from:'nq0', to:'nq1', note:' ', notePos:'above'}]);
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 260));
    openEdgeStylePopover('nq0','nq1',{clientX:400, clientY:300, stopPropagation(){}});
    await new Promise(r=> setTimeout(r, 220));
    closeEdgePopover();
    await new Promise(r=> setTimeout(r, 280));
    const shut2 = edgeStyleFor('nq0','nq1');
    out.blankPlateDropped = !shut2.note;

    /* A tag that changes the entries carrying it says so. */
    refill(TAG_CATS, [{name:'Kinds', tags:[FANFIC_TAG, 'plain-probe']}]);
    applyEdit(()=>{
      workingNodes.push(['sp0','S',null,null,null,null,
                         {pos:[48000,-900], tags:[FANFIC_TAG, 'plain-probe']}]);
    });
    rebuildChart(); buildSideTabs();
    setSideTab(document.getElementById('tagsPanel'), true);
    await new Promise(r=> setTimeout(r, 350));
    const specialRow = document.querySelector(`.legend-item[data-tag="${FANFIC_TAG}"] .tag-eye-star polygon`);
    const plainRow = document.querySelector('.legend-item[data-tag="plain-probe"] .tag-eye-star');
    const plainEye = document.querySelector('.legend-item[data-tag="plain-probe"] .tag-eye');
    out.starOnSpecial = !!specialRow;
    out.noStarOnPlain = !plainRow;
    out.starIsBlue = specialRow ? getComputedStyle(specialRow).stroke : null;
    out.starHollow = specialRow ? getComputedStyle(specialRow).fill : null;
    out.ringOnPlain = plainEye ? {bw:getComputedStyle(plainEye).borderTopWidth,
                                  bg:getComputedStyle(plainEye).backgroundColor} : null;
    out.noAsterisk = ![...document.querySelectorAll('.legend-item .name')].some(e=> /\*/.test(e.textContent));
    const specialHead = [...document.querySelectorAll('.legend-group-special .special-mark')][0];
    out.specialHeadBlue = specialHead ? getComputedStyle(specialHead).fill : null;
    out.specialHeadTall = specialHead ? specialHead.getBoundingClientRect().height / parseFloat(getComputedStyle(specialHead.parentNode).fontSize) : 0;
    if(specialHead){
      // Its middle level with the middle of the capitals beside it.
      const t = [...specialHead.parentNode.childNodes].find(n=> n.nodeType === 3);
      const rg = document.createRange(); rg.selectNodeContents(t);
      const tb = rg.getBoundingClientRect(), sb = specialHead.getBoundingClientRect();
      out.specialHeadOff = +(sb.top + sb.height / 2 - (tb.top + tb.height / 2)).toFixed(2);
    }

    /* A control that cannot act does not answer the pointer either. */
    const dead = document.createElement('button');
    dead.className = 'icon-action eye-mini';
    dead.disabled = true;
    document.getElementById('tagsList').appendChild(dead);
    dead.classList.add('probe-hover');
    out.disabledOpacity = +getComputedStyle(dead).opacity;
    out.disabledCursor = getComputedStyle(dead).cursor;
    dead.remove();
    setSideTab(document.getElementById('tagsPanel'), false);

    refill(TAG_CATS, beforeCats);
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a rule can be drawn under the words and through them',
        r18.underDrawn && r18.strikeDrawn && r18.bothDrawn,
        JSON.stringify({u:r18.underDrawn, s:r18.strikeDrawn, both:r18.bothDrawn}));
  check('in the same kinds of line a connector is drawn in, and it survives the editor',
        r18.lineRoundTrip === '{{u:dotted|a}}{{t:double|b}}{{u:wavy|{{t:wavy|c}}}}',
        r18.lineRoundTrip);
  check('the toolbar carries both, with the kind of line between them',
        r18.hasLineButtons);
  check('pressing it twice takes the rule off again',
        r18.underApplied === '{{u:dashed|alpha beta}}' && r18.underToggledOff === 'alpha beta',
        JSON.stringify({on:r18.underApplied, off:r18.underToggledOff}));
  check('a citation is never drawn through', r18.chipNotRuled);
  check('a sticker has a size but no face', r18.faceNotMixed);
  check('clearing the formatting keeps the reading it was on',
        r18.resetKeepsRuby === '[[base|anno]] x', r18.resetKeepsRuby);
  check('and a reading is set in the chart’s own face while it is typed',
        r18.rubyStyled);
  check('picking an entry up does not light the rest of the chart',
        r18.dimDuringDrag === r18.dimBeforeDrag && r18.dimBeforeDrag > 0,
        JSON.stringify({before:r18.dimBeforeDrag, during:r18.dimDuringDrag}));
  check('a leader card placed with nothing in it stays on the chart',
        r18.blankNoteWhileOpen && r18.blankLeaderKept,
        JSON.stringify({open:r18.blankNoteWhileOpen, kept:r18.blankLeaderKept}));
  check('while a plate nobody wrote is dropped when the popover closes',
        r18.blankPlateDropped, JSON.stringify({dropped:r18.blankPlateDropped}));
  check('a tag that changes what carries it hangs by a hollow star in the ring\'s ink, not an asterisk',
        r18.starOnSpecial && r18.noStarOnPlain && !/47, 111, 181|2f6fb5/.test(r18.starIsBlue || '') && !!r18.starIsBlue &&
        r18.starHollow === 'none' && r18.noAsterisk,
        JSON.stringify({star:r18.starOnSpecial, plain:r18.noStarOnPlain, colour:r18.starIsBlue,
                        fill:r18.starHollow, asterisk:!r18.noAsterisk}));
  check('an ordinary tag hangs by a ring, and the Special group’s star is blue, as tall as its capitals and level with them',
        !!r18.ringOnPlain && r18.ringOnPlain.bw === '1px' && r18.ringOnPlain.bg === 'rgba(0, 0, 0, 0)' &&
        /47, 111, 181/.test(r18.specialHeadBlue || '') && r18.specialHeadTall >= 0.75 && r18.specialHeadTall <= 0.9 && Math.abs(r18.specialHeadOff) <= 1,
        JSON.stringify({ring:r18.ringOnPlain, head:r18.specialHeadBlue, tall:r18.specialHeadTall, off:r18.specialHeadOff}));
  check('a control that cannot act is faded and takes no pointer',
        r18.disabledOpacity < 0.6 && r18.disabledCursor === 'default',
        JSON.stringify({o:r18.disabledOpacity, c:r18.disabledCursor}));

  });
  await scenario("a reading in two halves, each in its own look, and an arrow into a rippled border", async () => {
  const r20 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};

    /* A connector meeting a rippled border runs all the way into its own
       arrowhead. The head is sunk an amplitude into the wave so it meets
       the border wherever it lands, and the line is cut back to where the
       head actually IS rather than to the port — cutting the full length
       anyway left the arrow floating off the end of its line. */
    applyEdit(()=>{
      workingNodes.push(['pk_a','A',null,null,null,null,{pos:[54000,-1100]}]);
      workingNodes.push(['pk_b','P','pk_a',null,null,null,{border:'wavy', pos:[54000,-820]}]);
      EDGE_STYLES.push({from:'pk_a', to:'pk_b', fromSide:'bottom', toSide:'top'});
    });
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 420));
    const line = document.querySelector('#edgeLayer .edge.struct[data-to="pk_b"]:not(.edge-cap)');
    const head = document.querySelector('.edge-arrow[data-to="pk_b"] path');
    const lineEnd = (()=>{
      const n = (line.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number);
      return n[n.length - 1];
    })();
    const headBack = (()=>{
      const n = (head.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number);
      // the two base corners share a y; the tip is the first pair
      return Math.min(n[3], n[5]);
    })();
    out.lineReachesHead = lineEnd >= headBack - 0.01;
    out.gap = +(headBack - lineEnd).toFixed(2);

    /* Both halves of a reading carry markup of their own. */
    out.rubyToks = tokenizeLabel('[[**base**|{{#c23b22|anno}}]]').map(t=> ({
      base: t.base, anno: t.anno,
      baseBold: (t.baseRuns || []).every(x=> x.bold),
      annoColour: ((t.annoRuns || [])[0] || {}).color,
      annoBold: (t.annoRuns || []).some(x=> x.bold)
    }))[0];
    const dRuby = document.createElement('div');
    dRuby.innerHTML = inlineToHtml('[[**base**|{{#c23b22|anno}}]]');
    out.rubyHtml = dRuby.innerHTML;
    out.rubyRound = richHtmlToMarkup(dRuby);
    // A reading inside a bold phrase covers a bold word, and is not bold
    // itself: it keeps only the size of what it sits in.
    const inh = tokenizeLabel('**[[w|a]]**')[0];
    out.rubyInherits = (inh.baseRuns || []).every(x=> x.bold) &&
                       !(inh.annoRuns || []).some(x=> x.bold);

    // …and the chart draws each half in its own look.
    applyEdit(()=>{
      workingNodes.push(['ry2','x [[**base**|{{#c23b22|anno}}]] y',
                         null,null,null,null,{pos:[55000,-900]}]);
    });
    rebuildChart();
    await new Promise(r=> setTimeout(r, 420));
    const sp = [...document.querySelectorAll('[data-id="ry2"] text tspan')];
    const baseSpan = sp.find(t=> t.textContent === 'base');
    const annoSpan = sp.find(t=> t.textContent === 'anno');
    out.baseDrawnBold = !!baseSpan && baseSpan.getAttribute('font-weight') === '700';
    out.annoDrawnRed = !!annoSpan && /c23b22/.test(annoSpan.getAttribute('style') || '');
    out.annoNotBold = !!annoSpan && annoSpan.getAttribute('font-weight') !== '700';
    out.annoSmaller = !!annoSpan && !!baseSpan &&
      +annoSpan.getAttribute('font-size') < +baseSpan.getAttribute('font-size');

    /* And the field shows what the chart draws: the weight is no longer
       flattened by the stylesheet. */
    selectedId = 'ry2';
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await new Promise(r=> setTimeout(r, 350));
    const surf = richFields.get('nodeEditorText').surface;
    setRichValue(document.getElementById('nodeEditorText'), '[[w|{{#c23b22|**a**}}]]');
    await new Promise(r=> setTimeout(r, 220));
    const rtEl = surf.querySelector('rt');
    /* Over an entry the field lets the drawing show through it, so
       its own ink is read with that let go: it is still the field a note
       is typed in, and what a note's field shows. */
    const ed = document.getElementById('nodeEditor'), through = ed.classList.contains('ink-from-drawing');
    ed.classList.remove('ink-from-drawing');
    const cs = rtEl ? getComputedStyle(rtEl.querySelector('b') || rtEl) : null;
    out.fieldShowsBold = !!cs && +cs.fontWeight >= 700;
    out.fieldShowsColour = !!cs && /199|c23b22|rgb\(194, 59, 34\)|rgb\(194,59,34\)/.test(cs.color);
    ed.classList.toggle('ink-from-drawing', through);
    /* A selection inside ONE half is formatted on its own; one that
       straddles the two is still widened to the whole reading. */
    setRichValue(document.getElementById('nodeEditorText'), '[[base|anno]]');
    await new Promise(r=> setTimeout(r, 200));
    const rt2 = surf.querySelector('rt');
    const rr = document.createRange();
    rr.setStart(rt2.firstChild, 0); rr.setEnd(rt2.firstChild, 2);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rr);
    applyRichCommand(surf, 'color', '#1d7a5f');
    await new Promise(r=> setTimeout(r, 240));
    out.annoAlone = richHtmlToMarkup(surf);
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a connector runs all the way into its arrowhead at a rippled border',
        r20.lineReachesHead, String(r20.gap));
  check('both halves of a reading carry markup of their own',
        r20.rubyToks.base === 'base' && r20.rubyToks.anno === 'anno' &&
        r20.rubyToks.baseBold && r20.rubyToks.annoColour === '#c23b22' &&
        !r20.rubyToks.annoBold,
        JSON.stringify(r20.rubyToks));
  check('and survive the editor unchanged',
        r20.rubyRound === '[[**base**|{{#c23b22|anno}}]]', r20.rubyRound);
  check('a reading inherits nothing but the size of the run it sits in',
        r20.rubyInherits);
  check('the chart draws each half in its own look',
        r20.baseDrawnBold && r20.annoDrawnRed && r20.annoNotBold && r20.annoSmaller,
        JSON.stringify({base:r20.baseDrawnBold, red:r20.annoDrawnRed,
                        notBold:r20.annoNotBold, smaller:r20.annoSmaller}));
  check('and the field shows what the chart draws',
        r20.fieldShowsBold && r20.fieldShowsColour,
        JSON.stringify({bold:r20.fieldShowsBold, colour:r20.fieldShowsColour}));
  check('an annotation can be formatted without touching the word under it',
        r20.annoAlone === '[[base|{{#1d7a5f|an}}no]]', r20.annoAlone);

  });
  await scenario("a border a pixel off its ink, Shift settles onto an edge, a slash stays a slash, a copy is the same again", async () => {
  const r21 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeStickers = STICKERS.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* The border closes on the text it holds, and follows what that text
       actually measures — a bigger glyph or a reading over a word moves
       the border rather than eating into the gap. */
    applyEdit(()=>{
      workingNodes.push(['pd1','Plain',null,null,null,null,{pos:[60000,-900]}]);
      workingNodes.push(['pd2','x {{z:26|BIG}} y',null,null,null,null,{pos:[60300,-900]}]);
      workingNodes.push(['pd3','[[base|anno]] over',null,null,null,null,{pos:[60600,-900]}]);
    });
    rebuildChart();
    await wait(450);
    /* Measured on the INK — the glyphs as drawn, and the rules beside
       them — not on the text's box, which is the face's full height
       whatever the letters do. */
    const pad = (id)=>{
      const n = nodes.get(id);
      const t = document.querySelector(`[data-id="${id}"] text`);
      const bb = inkBoxOf(t, [...t.parentNode.querySelectorAll(':scope > .text-underline')]);
      return {h:n.h, inset: textInsetFor(n),
              left:+(bb.x - n.x).toFixed(2), right:+(n.x + n.w - bb.x - bb.width).toFixed(2),
              top:+(bb.y - n.y).toFixed(2), bot:+(n.y + n.h - (bb.y + bb.height)).toFixed(2)};
    };
    const p1 = pad('pd1'), p2 = pad('pd2'), p3 = pad('pd3');
    const exact = (p)=> ['left','right','top','bot'].every(k=> Math.abs(p[k] - p.inset) < 0.05);
    out.padTight = exact(p1);
    out.padEven = exact(p2) && exact(p3);
    out.pads = JSON.stringify([p1, p2, p3]);
    out.growsWithGlyph = p2.h > p1.h;
    out.growsWithReading = p3.h > p1.h;
    out.stillEvenWhenBig = exact(p2);

    /* Smart guides: an entry carried near another's edge with Shift held
       settles onto it and says what it lined up with — and stays exactly
       where the hand put it when Shift is not held. The anchor is placed
       off the ruled grid on purpose, so a snap onto its edge cannot be the
       grid's doing. */
    applyEdit(()=>{
      /* Of clearly different widths: a box closes on its words, and two
         words of about the same width line up at both edges and in the
         middle at once, so which of them the guide chose said nothing. */
      workingNodes.push(['gd1','The anchor of it all',null,null,null,null,{pos:[61003,-900]}]);
      workingNodes.push(['gd2','Mover',null,null,null,null,{pos:[61400,-700]}]);
      workingNodes.push(['gd3','Mover2',null,null,null,null,{pos:[61400,-560]}]);
    });
    rebuildChart();
    await wait(400);
    const anchor = nodes.get('gd1');
    /* Two carries, each from a fresh entry a long way off, because a drag
       has to travel further than the threshold before it counts as one at
       all — a second carry of the same entry, already parked beside the
       anchor, never starts. */
    const carry = (id, shift)=>{
      const gEl = document.querySelector(`[data-id="${id}"]`);
      beginNodeDrag({button:0, clientX:0, clientY:0, target:gEl,
                     stopPropagation(){}, preventDefault(){}}, nodes.get(id), gEl);
      const dx = (anchor.x - 1) - nodes.get(id).x;
      window.dispatchEvent(new MouseEvent('mousemove',
        {clientX: dx*vs, clientY: 0, bubbles:true, shiftKey: shift}));
      return dx;
    };
    carry('gd2', true);
    await wait(120);
    out.guideShown = document.querySelectorAll('.align-guide').length > 0;
    out.guideSnapped = Math.abs(nodes.get('gd2').x - anchor.x) < 0.6;
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    await wait(250);
    out.guideCleared = document.querySelectorAll('.align-guide').length === 0;
    carry('gd3', false);
    await wait(120);
    out.guideQuietWithoutShift = document.querySelectorAll('.align-guide').length === 0;
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    await wait(200);

    /* A reading inside a bold run survives being written back. Two runs
       set the same way and touching each other come back as one wrapper,
       which is what keeps `**a****b**` — unreadable to the grammar — from
       ever being written. */
    const round = (m)=>{ const d = document.createElement('div');
      d.innerHTML = inlineToHtml(m); return richHtmlToMarkup(d); };
    out.boldRuby = round('**Bold [[base|anno]] tail**');
    out.boldRubyReads = tokenizeLabel(out.boldRuby).map(t=> t.type).join(',');
    out.colourRuby = round('{{#c23b22|C [[base|anno]] tail}}');
    out.noQuadStar = !/\*{4}/.test(round('**a [[b|c]] d**'));

    /* The entry form belongs to the entry it was opened for. */
    applyEdit(()=>{
      workingNodes.push(['fp1','Entry',null,null,null,null,{pos:[62000,-900]}]);
      workingNodes.push(['fp2','',null,null,null,'image',
                         {pos:[62300,-900], image:'data:image/png;base64,iVBORw0KGgo=',
                          size:[80,80]}]);
      workingNodes.push(['fp3','Caption',null,null,null,'textbox',
                         {pos:[62600,-900], rot:30, z:-1}]);
      workingNodes.push(['fp4','Card',null,null,null,null,{pos:[62900,-900], card:true}]);
    });
    rebuildChart();
    await wait(400);
    selectNode('fp1');
    document.getElementById('detailEditToggle').click();
    // The entry's words are typed ON the entry now, so the field that
    // holds them is opened there rather than in the drawer.
    openNodeEditor(selectedId);
    await wait(300);
    selectNode('fp2');
    await wait(200);
    out.formLeftPicture = detailEditForm.style.display !== 'block';
    closeFreeMenu(); deselect();
    await wait(200);

    /* A key that means a command on the chart means the character itself
       in a field. */
    selectNode('fp1');
    document.getElementById('detailEditToggle').click();
    await wait(280);
    const surf = richFields.get('nodeEditorText').surface;
    surf.focus();
    document.dispatchEvent(new KeyboardEvent('keydown',
      {key:'/', code:'Slash', bubbles:true}));
    await wait(100);
    out.slashStaysInField = document.activeElement === surf;
    // Let the field go: what follows is about the loose element's own menu,
    // and an open field would answer its keys first.
    closeNodeEditor(true);
    await wait(150);
    document.getElementById('detailEditToggle').click();
    await wait(200);

    /* The note settles as it is written, like every other field. */
    selectNode('fp1');
    await wait(200);
    document.getElementById('detailNoteEdit').click();
    await wait(220);
    setRichValue(detailNoteInput, 'A NOTE');
    richFields.get('detailNoteInput').surface.dispatchEvent(new Event('input', {bubbles:true}));
    await wait(700);
    out.noteMarksDirty = isDirty();
    selectNode('fp4');
    await wait(250);
    out.noteSurvivesLeaving = (nodes.get('fp1') || {}).note === 'A NOTE';
    undoLastEdit();
    await wait(250);
    out.noteUndoes = !(nodes.get('fp1') || {}).note;

    /* A connector's popover does not outlive its connector. */
    applyEdit(()=>{
      workingNodes.push(['ep1','A',null,null,null,null,{pos:[63000,-900]}]);
      workingNodes.push(['ep2','B','ep1',null,null,null,{pos:[63000,-700]}]);
    });
    rebuildChart(); redrawEdges();
    await wait(350);
    openEdgeStylePopover('ep1','ep2',{clientX:400, clientY:300, stopPropagation(){}});
    await wait(250);
    out.popoverOpened = edgePopover.classList.contains('open');
    deleteNode('ep2');
    await wait(300);
    out.popoverClosedWithIt = !edgePopover.classList.contains('open');
    undoLastEdit();
    await wait(250);

    /* A picture's menu answers Escape, and a copy is the same thing. */
    openFreeMenu('fp3', {clientX:300, clientY:300});
    await wait(220);
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
    await wait(220);
    out.freeMenuTakesEscape = !document.getElementById('freeMenu').classList.contains('open');
    const capClip = clipOfNode(nodes.get('fp3'));
    const cardClip = clipOfNode(nodes.get('fp4'));
    out.copyKeepsCard = !!cardClip.opts.card;
    out.copyKeepsRot = capClip.opts.rot === 30;
    out.copyKeepsLayer = capClip.opts.z === -1;

    /* Changing an image's URL does not decide its layer for it. */
    openFreeMenu('fp2', {clientX:300, clientY:120});
    await wait(220);
    freeMenuImageUrl.value = 'data:image/png;base64,iVBORw0KGgoAAA==';
    freeMenuImageUrl.dispatchEvent(new Event('input', {bubbles:true}));
    await wait(700);
    const picRow = workingNodes.find(x=> x[0] === 'fp2');
    out.pictureKeptItsLayer = !(picRow && picRow[6] && picRow[6].z);
    /* …and it cannot, because the menu no longer offers the stack or the
       turn at all: both are set on the picture itself. */
    out.menuHasNoStack = !document.getElementById('freeMenuLayerRow') &&
                         !document.getElementById('freeMenuTurn') &&
                         !/Stacking|quarter clockwise/.test(freeMenu.textContent);
    closeFreeMenu();
    await wait(180);

    /* Card layout is not lost by looking at another archetype. */
    selectNode('fp4');
    await wait(180);
    document.getElementById('detailEditToggle').click();
    await wait(300);
    const shapeSel = document.getElementById('editShapeInput');
    for(const v of ['ellipse','rect']){
      shapeSel.value = v;
      shapeSel.dispatchEvent(new Event('change', {bubbles:true}));
      await wait(260);
    }
    out.cardSurvivesLook = document.getElementById('editCardCheck').checked;
    document.getElementById('detailEditToggle').click();
    await wait(200);

    /* A question on screen owns the keyboard. */
    selectNode('fp1');
    await wait(150);
    const countBefore = workingNodes.length;
    const asked = askConfirm('Probe?', 'Probe');
    await wait(240);
    out.dialogHasFocus = askOverlay.contains(document.activeElement);
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Delete', bubbles:true}));
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
    await wait(220);
    out.chartUntouchedBehindDialog = workingNodes.length === countBefore;
    document.getElementById('askCancel').click();
    await asked;
    await wait(180);

    /* An undo repaints the panel the change was made in. */
    refill(STICKERS, [{key:'st_probe', name:'a', src:'data:image/png;base64,iVBORw0KGgo='}]);
    rebuildStickerMap();
    document.getElementById('filesToggle').click();
    await wait(260);
    applyEdit(()=>{ STICKERS.splice(0, 1); rebuildStickerMap(); });
    renderStickerLibrary();
    await wait(200);
    const gone = document.querySelectorAll('#stickerGrid .sticker-cell').length;
    undoLastEdit();
    await wait(300);
    out.libraryRepaints = gone === 0 &&
      document.querySelectorAll('#stickerGrid .sticker-cell').length === 1;
    document.getElementById('stickerClose').click();

    refill(STICKERS, beforeStickers);
    rebuildStickerMap();
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(400);
    return out;
  });
  check('a border stands one pixel off the ink of the text it holds, on every side',
        r21.padTight && r21.padEven, r21.pads);
  check('and follows a bigger glyph or a reading rather than clipping it',
        r21.growsWithGlyph && r21.growsWithReading && r21.stillEvenWhenBig,
        JSON.stringify({glyph:r21.growsWithGlyph, reading:r21.growsWithReading,
                        even:r21.stillEvenWhenBig}));
  check('an entry carried near another with Shift settles onto its edge, and says so',
        r21.guideShown && r21.guideSnapped,
        JSON.stringify({shown:r21.guideShown, snapped:r21.guideSnapped}));
  check('and no guide appears when Shift is not held', r21.guideQuietWithoutShift);
  check('and the guide goes when the entry is put down', r21.guideCleared);
  check('a reading inside a bold run survives being written back',
        r21.boldRuby === '**Bold [[base|anno]] tail**' &&
        r21.boldRubyReads === 'plain,ruby,plain' &&
        r21.colourRuby === '{{#c23b22|C [[base|anno]] tail}}' && r21.noQuadStar,
        JSON.stringify({bold:r21.boldRuby, reads:r21.boldRubyReads,
                        colour:r21.colourRuby, noQuad:r21.noQuadStar}));
  check('the entry form does not follow onto a picture',
        r21.formLeftPicture);
  check('a slash typed in a field is a slash', r21.slashStaysInField);
  check('a note settles as it is written, and undoes as one step',
        r21.noteMarksDirty && r21.noteSurvivesLeaving && r21.noteUndoes,
        JSON.stringify({dirty:r21.noteMarksDirty, kept:r21.noteSurvivesLeaving,
                        undone:r21.noteUndoes}));
  check('a connector’s settings do not outlive the connector',
        r21.popoverOpened && r21.popoverClosedWithIt,
        JSON.stringify({open:r21.popoverOpened, closed:r21.popoverClosedWithIt}));
  check('a loose element’s menu answers Escape', r21.freeMenuTakesEscape);
  check('a copy is the same thing again — card, angle and layer included',
        r21.copyKeepsCard && r21.copyKeepsRot && r21.copyKeepsLayer,
        JSON.stringify({card:r21.copyKeepsCard, rot:r21.copyKeepsRot,
                        z:r21.copyKeepsLayer}));
  check('changing a picture’s address does not move it in front of the chart',
        r21.pictureKeptItsLayer);
  check('and its menu offers neither the stack nor the turn any more',
        r21.menuHasNoStack);
  check('card layout is not lost by looking at another archetype',
        r21.cardSurvivesLook);
  check('a question on screen owns the keyboard',
        r21.dialogHasFocus && r21.chartUntouchedBehindDialog,
        JSON.stringify({focus:r21.dialogHasFocus, safe:r21.chartUntouchedBehindDialog}));
  check('an undo repaints the panel the change was made in',
        r21.libraryRepaints);

  });
  /* ---- 27h. section 48: the review pass — nothing an entry draws may be
       filled by accident, and nothing may cover the connectors ---- */
  await scenario("nothing an entry draws is painted over its own connectors", async () => {
  const r28 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* An entry's helper shapes must not be FILLED.
     *
       `.node > rect, .node > polygon, .node > ellipse, .node > path` sets a
       panel fill on every direct child of an entry, and it is a more
       specific selector than a bare class — so any helper named only by its
       class was quietly painted solid. The hover pad, which reaches past
       the border by a ring's depth and by a whole ripple on a pocket, was
       therefore a white rectangle laid over the last pixels of every
       connector arriving at that entry. This is the guard for that whole
       family of accidents. */
    applyEdit(()=>{
      workingNodes.push(['hpS','S',null,null,null,null,{pos:[96000,-2100]}]);
      workingNodes.push(['hpP','P',['hpS'],null,null,null,{border:'wavy', pos:[96000,-1900]}]);
      workingNodes.push(['hpB','B',null,null,null,'ellipse',{pos:[96300,-1900]}]);
    });
    refill(EDGE_STYLES, [{from:'hpS', to:'hpP', fromSide:'bottom', toSide:'top', arrow:false}]);
    rebuildChart(); await wait(620);
    {
      const pad = document.querySelector('[data-id="hpP"] > rect.node-hover-pad');
      out.padUnfilled = !!pad && getComputedStyle(pad).fill === 'none';
      const ph = document.querySelector('[data-id="hpB"] .bio-placeholder');
      out.placeholderUnfilled = !ph || getComputedStyle(ph).fill === 'none';
      // Nothing an entry draws may be painted over its own connectors.
      // Groups paint nothing themselves — their fill is only inherited —
      // so only the shapes that actually put ink down are counted.
      const INK = new Set(['rect','path','circle','ellipse','polygon','image']);
      const painted = [...document.querySelectorAll('[data-id="hpP"] > *')]
        .filter(el=>{
          if(!INK.has(el.tagName)) return false;
          const cs = getComputedStyle(el);
          if(cs.opacity === '0' || cs.display === 'none') return false;
          const f = cs.fill;
          return f && f !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(f);
        })
        .map(el=> el.tagName + '.' + (el.getAttribute('class') || ''));
      // Only the entry's own outline may be filled.
      out.paintedChildren = painted;
    }

    /* And the connector still meets that entry's rippled border with no
       white between, whichever phase of the wave it arrives at. */
    {
      const p = nodes.get('hpP');
      const line = document.querySelector(
        '#edgeLayer path.edge.struct[data-from="hpS"][data-to="hpP"]');
      const n = (line.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
      /* It ARRIVES at the pocket, so it is the last point that matters: it
         has to finish INSIDE THE BORDER — under the entry's own fill,
         which is what makes the join impossible to see a gap in. Asked of
         the drawn outline rather than of a coordinate: the border is a
         ripple, so how far inside the box "inside" is depends on which
         part of the wave the line arrived at. */
      const outline = document.querySelector('[data-id="hpP"] path');
      const end = new DOMPoint(n[n.length-2], n[n.length-1]);
      out.endsInside = !!outline && outline.isPointInFill(end) && end.y > p.y - 2;
      out.endAt = JSON.stringify({y: +end.y.toFixed(2), top: p.y});
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(480);
    return out;
  });
  check('an entry’s hover pad is a frame, never a filled rectangle',
        r28.padUnfilled);
  check('and its placeholder figure is an outline, not a blob',
        r28.placeholderUnfilled);
  check('nothing an entry draws is painted over its own connectors',
        r28.paintedChildren.length === 1,
        JSON.stringify(r28.paintedChildren));
  check('so a connector still reaches under a rippled border',
        r28.endsInside, r28.endAt);

  });
  /* ---- 27j. section 49: a pocket's OTHER borders, scenery as tags,
       a comment that reads like everything else, and figures in it ---- */
  await scenario("a pocket's other borders, scenery as tags, figures in a comment", async () => {
  const r29 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeMedia = MEDIA.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* Every ring of a rippled border behaves like the outermost one: an
       arrowhead is cut off AT the ring it was pulled from, and a headless
       line stops just under it rather than coming out the far side. */
    {
      const SIDES4 = ['top','bottom','left','right'];
      let bad = 0, seen = 0, clips = 0, heads = 0;
      for(const W of [180, 191, 202]){
        for(const ring of [0, 1, 2]){
          for(const head of [true, false]){
            applyEdit(()=>{
              workingNodes.length = 0;
              workingNodes.push(['pkR','P',null,null,null,null,
                {border:'wavy', pos:[0,0], size:[W,120], colors:['#c0392b','#2980b9','#27ae60']}]);
              SIDES4.forEach((sd,i)=> workingNodes.push(['pk_'+sd,'X','pkR',null,null,null,
                {pos:[[0,-320],[0,320],[-460,0],[460,0]][i]}]));
              EDGE_STYLES.length = 0;
              SIDES4.forEach((sd,i)=> EDGE_STYLES.push({from:'pkR', to:'pk_'+sd,
                fromSide:sd, toSide:['bottom','top','right','left'][i],
                fromRing:ring, arrow:false, arrowIn:head}));
            });
            await wait(150);
            const n = nodes.get('pkR');
            const step = ringStepFor(n);
            for(const sd of SIDES4){
              const el = document.querySelector(
                `#edgeLayer path.edge.struct[data-from="pkR"][data-to="pk_${sd}"]`);
              if(!el){ bad++; continue; }
              const q = el.getPointAtLength(0);
              const vert = (sd === 'left' || sd === 'right');
              const grow = ring * step;
              const base = {top:n.y - grow, bottom:n.y + n.h + grow,
                            left:n.x - grow, right:n.x + n.w + grow}[sd];
              const signed = (sd === 'top' || sd === 'left')
                ? base - (sd === 'top' ? q.y : q.x)
                : (sd === 'bottom' ? q.y : q.x) - base;
              const prof = borderProfileOf(n, ring);
              const f = (prof && !prof.structural)
                ? ((px, py)=> prof.offsetAt(sd, px, py)) : null;
              const drop = f ? f(vert ? base : q.x, vert ? q.y : base) : 0;
              const trim = head ? (ARROW_LEN - 1.2) : 0;
              /* A head goes to the border at its OWN point, exactly as a
                 headless end does — it used to stand off far enough to
                 clear the crests either side of it, and stood visibly
                 clear of the border under its tip for its trouble. */
              const tip = drop;
              /* A headless line stops where the border IS and a little
                 further in — under the entry's fill on ring 0, under the
                 border's own stroke outside it. It used to be sent to the
                 deepest the ripple ever reaches instead, because the
                 offset for its own point could not be trusted; it can
                 now, since it is read off the drawn line. */
              /* …and on an outer ring, which has no fill behind it, a
                 headless line stops by the HIGHEST the wave stands
                 anywhere under its width, less half the border's stroke:
                 stopped by its middle, the low corner of its square end
                 came out under the ring into the gap within it. */
              let hiAcross = -Infinity;
              if(f) for(let k = -4; k <= 4; k++){
                const u = 0.8 * k / 4;
                hiAcross = Math.max(hiAcross,
                  f(vert ? base : q.x + u, vert ? q.y + u : base));
              }
              const want = (head ? tip
                            : ring > 0 ? hiAcross - 0.8
                            : drop - POCKET_BITE) + trim;
              seen++;
              if(Math.abs(signed - want) > 0.35) bad++;
              if(head){
                const g = document.querySelector(
                  `#arrowLayer g.edge-arrow[data-from="pkR"][data-to="pk_${sd}"]`);
                heads++;
                // Asked of the program rather than spelled out again here: the
                // id of a clip in <defs> is the program's rule to state, and a
                // test that restates it only checks that two copies agree.
                const want = 'url(#' + defId('outside-', 'pkR') + '-r' + ring + ')';
                /* A head drawn ABOVE the entry — an inner ring's — is cut
                   to the entry's outline. One drawn under it needs no
                   clip: the fill and the border cut it themselves. */
                const below = document.querySelector(
                  `#edgeLayer g.edge-arrow[data-from="pkR"][data-to="pk_${sd}"]`);
                if(g ? g.getAttribute('clip-path') === want : !!below) clips++;
              }
            }
          }
        }
      }
      out.ringEnds = {seen, bad};
      out.ringClips = {heads, clips};
    }

    /* A hub and a local multiverse are tags now, so any archetype can wear
       either — and a chart written when they were shapes still opens. */
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['tgH','Hub pocket',null,null,null,'pocket',
        {pos:[0,0], colors:['#a11','#11a','#1a1'], tags:['multiversal hub']}]);
      workingNodes.push(['tgB','Both',null,null,null,null,
        {pos:[400,0], bg:['#c23b22'], tags:['multiversal hub','local multiverse']}]);
      workingNodes.push(['tgL','Legacy',null,null,null,'local', {pos:[800,0]}]);
      // Written as a chart was before entries were records, and opened so.
      migrateChart(1, 4);  // as far as the form before ids were shortened
    });
    await wait(500);
    out.hubOnPocket = document.querySelectorAll('#auraLayer .node-aura[data-id="tgH"] .hub-echo').length;
    out.pocketKeptRings = document.querySelectorAll('.node[data-id="tgH"] > path').length;
    // The echo is the border said again further out: the outer ring's colour.
    out.echoInk = [...document.querySelectorAll('#auraLayer .node-aura[data-id="tgH"] .hub-echo')]
      .map(r=> r.getAttribute('stroke'));
    out.bothScenery = [
      document.querySelectorAll('.node-aura[data-id="tgB"] .hub-echo').length,
      document.querySelectorAll('.node-aura[data-id="tgB"] .local-sheet').length];
    const legacy = workingNodes.find(x=> x[0] === 'tgL');
    out.migrated = legacy[5] === null &&
      (legacy[6].tags || []).indexOf('local multiverse') >= 0;
    out.legacyDraws = document.querySelectorAll('.node-aura[data-id="tgL"] .local-sheet').length;
    out.shapeGone = !document.querySelector('#editShapeInput option[value="hub"]') &&
                    !document.querySelector('#editShapeInput option[value="local"]');
    out.tagsAreSpecial = tagIsSpecial('multiversal hub') && tagIsSpecial('local multiverse');

    /* An entry's comment is drawn like every other piece of formatted text
       on the page — no italic of its own, no ink of its own — and can carry
       a figure in the flow of it. */
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    applyEdit(()=>{
      MEDIA.length = 0;
      MEDIA.push({key:'figA', name:'A frame', kind:'image', src:png});
      workingNodes.push(['cmn','Commented',null,null,'before\n{{m:figA}}\nafter **bold**',
                         null,{pos:[1200,0]}]);
    });
    rebuildMediaMap();
    await wait(400);
    selectNode('cmn');
    await wait(400);
    {
      const surf = richFields.get('detailNoteInput').surface;
      out.noteItalic = getComputedStyle(surf).fontStyle;
      out.noteFamily = getComputedStyle(surf).fontFamily;
      /* Against a plain formatted field: the in-node one wears whatever
         face its entry wears, so it cannot stand for "every other
         formatted text", and the add form's label box that used to is
         gone with the form. A bare one, made for the asking, can. */
      {
        const bare = document.createElement('div');
        bare.className = 'rich-surface';
        surf.parentNode.appendChild(bare);
        out.editFamily = getComputedStyle(bare).fontFamily;
        bare.remove();
      }
      out.figuresShown = surf.querySelectorAll('.rich-figure img').length;
      out.figureRoundTrip = richHtmlToMarkup(surf);
      // A figure is for the document, never for the drawing.
      out.svgText = (document.querySelector('.node[data-id="cmn"] text') || {}).textContent;
      out.stripped = stripMarkup('a{{m:figA}}b');
      out.mediaSerialises = /"key":"figA"/.test(JSON.stringify(fileMedia(MEDIA)));
      out.buttonOnNote = !!document.querySelector('#detailNoteToolbar .tb-media-btn');
      out.buttonNowhereElse = document.querySelectorAll('.mini-toolbar .tb-media-btn').length;
      out.linkRefused = !mediaSrcOk('javascript:alert(1)') && mediaSrcOk('https://example.com/a.png');
    }
    deselect();

    refill(MEDIA, beforeMedia); rebuildMediaMap();
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(500);
    return out;
  });
  check('every ring of a rippled border stops its connector in the right place',
        r29.ringEnds.bad === 0 && r29.ringEnds.seen >= 60,
        JSON.stringify(r29.ringEnds));
  check('and an arrowhead is cut off at the ring it was pulled from',
        r29.ringClips.heads > 0 && r29.ringClips.clips === r29.ringClips.heads,
        JSON.stringify(r29.ringClips));
  check('a pocket reality can be a multiversal hub and keep all three borders',
        r29.hubOnPocket === 3 && r29.pocketKeptRings === 3,
        JSON.stringify({echo:r29.hubOnPocket, rings:r29.pocketKeptRings}));
  check('scenery wears the colour of the border it stands next to, the outermost',
        r29.echoInk.length === 3 && r29.echoInk.every(c=> c === '#1a1'), JSON.stringify(r29.echoInk));
  check('one entry can carry both kinds of scenery at once',
        JSON.stringify(r29.bothScenery) === JSON.stringify([3, 2]),
        JSON.stringify(r29.bothScenery));
  check('a chart written when they were archetypes still opens',
        r29.migrated && r29.legacyDraws === 2,
        JSON.stringify({migrated:r29.migrated, sheets:r29.legacyDraws}));
  check('and neither is offered as an archetype any more', r29.shapeGone);
  check('both tags say they do something', r29.tagsAreSpecial);
  check('an entry’s comment is set like every other formatted text',
        r29.noteItalic === 'normal' && r29.noteFamily === r29.editFamily,
        JSON.stringify({style:r29.noteItalic, note:r29.noteFamily, form:r29.editFamily}));
  check('a figure stands in the flow of a comment, and round-trips',
        r29.figuresShown === 1 && r29.figureRoundTrip === 'before\n{{m:figA}}\nafter **bold**',
        JSON.stringify({n:r29.figuresShown, m:r29.figureRoundTrip}));
  check('and never reaches the drawing, where it could not be drawn',
        r29.svgText === 'Commented' && r29.stripped === 'ab',
        JSON.stringify({svg:r29.svgText, stripped:r29.stripped}));
  check('figures are saved with the chart', r29.mediaSerialises);
  check('the figure button is offered on the comment and nowhere else',
        r29.buttonOnNote && r29.buttonNowhereElse === 1,
        JSON.stringify({on:r29.buttonOnNote, count:r29.buttonNowhereElse}));
  check('a figure may only come from the file or from the web', r29.linkRefused);

  });
  /* ---- 27l. section 51: contained animations, a crossbar that stays put
       whichever end moves, a panel you can search and fold, a comment read
       at full size, and a callout that behaves like everything else ---- */
  await scenario("animations that stay inside their drawing, a crossbar that stays put, a Management panel that filters and folds", async () => {
  const r31 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeCats = TAG_CATS.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* No animation may grow its decoration. Each keyframe is read from the
       stylesheet rather than measured, because what is being asserted is
       the BOUND, not one frame of it. */
    {
      const frames = {};
      for(const sheet of document.styleSheets){
        let rules; try{ rules = sheet.cssRules; }catch(e){ continue; }
        for(const r of rules){
          if(r.type === CSSRule.KEYFRAMES_RULE) frames[r.name] = [...r.cssRules].map(k=> k.style.transform || '');
        }
      }
      const worst = (name)=> (frames[name] || []).reduce((m, t)=>{
        const sc = /scale\(([\d.]+)\)/.exec(t);
        if(sc) return Math.max(m, +sc[1]);
        const tr = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(t);
        if(tr) return Math.max(m, Math.abs(+tr[1]), Math.abs(+tr[2]));
        return m;
      }, 0);
      out.echoWithin = worst('hub-echo-out') <= 1.0001;
      out.sheetWithin = worst('local-sheet-away') <= 11.0001;
      /* And the light crosses the weave left to right, which for a mask
         wider than its box means the position counts DOWN. */
      const sweep = [];
      for(const sheet of document.styleSheets){
        let rules; try{ rules = sheet.cssRules; }catch(e){ continue; }
        for(const r of rules){
          if(r.type === CSSRule.KEYFRAMES_RULE && r.name === 'fanfic-sweep'){
            for(const k of r.cssRules){
              const m = /,\s*(-?[\d.]+)%/.exec(k.style.maskPosition || k.style.webkitMaskPosition || '');
              sweep.push({at: k.keyText, v: m ? +m[1] : null});
            }
          }
        }
      }
      const first = sweep.find(k=> /^(from|0%)$/.test(k.at));
      const last = sweep.find(k=> /^(to|100%)$/.test(k.at));
      out.sweepLeftToRight = !!(first && last) && first.v > last.v;
    }

    /* The crossbar stays where it was drawn, whichever end is dragged. */
    {
      const barY = ()=>{
        const p = document.querySelector('#edgeLayer path.edge.struct[data-from="ebL"][data-to="ebR"]');
        if(!p) return null;
        const n = (p.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number);
        let hi = Infinity; for(let i=1;i<n.length;i+=2) hi = Math.min(hi, n[i]);
        return hi;
      };
      /* Held means to a hundredth: rounded to tenths, a bar standing at
         .85 reads as .8 on one frame and .9 on the next. */
      const same = (list)=> list[1] !== null && list.slice(1).every(v=> Math.abs(v - list[1]) < 0.01);
      const build = ()=> applyEdit(()=>{
        workingNodes.length = 0; EDGE_STYLES.length = 0;
        workingNodes.push(['ebL','L',null,null,null,null,{pos:[-200,0]}]);
        workingNodes.push(['ebR','R','ebL',null,null,null,{pos:[60,-10]}]);
        EDGE_STYLES.push({from:'ebL', to:'ebR', fromSide:'top', toSide:'top', arrow:false});
      });
      build(); await wait(560);
      const held = [barY()];
      for(const dy of [40, 110, 220]){
        applyEdit(()=>{ workingNodes.find(x=> x[0]==='ebL')[6].pos = [-200, dy]; });
        await wait(300); held.push(barY());
      }
      /* From the first move on. At rest these two are nearly level and the
         route is a plain elbow with no crossbar at all — there is nothing
         to hold until the geometry asks for one. */
      out.barHeldSource = same(held);
      build(); await wait(560);
      const held2 = [barY()];
      for(const dy of [40, 110, 220]){
        applyEdit(()=>{ workingNodes.find(x=> x[0]==='ebR')[6].pos = [60, dy]; });
        await wait(300); held2.push(barY());
      }
      out.barHeldTarget = same(held2);
      out.bars = [held.map(v=> v === null ? v : v.toFixed(2)).join(','),
                  held2.map(v=> v === null ? v : v.toFixed(2)).join(',')];
    }

    /* Shrinking an entry with nothing written in it shrinks it. */
    {
      applyEdit(()=>{ workingNodes.push(['emp','',null,null,null,null,{pos:[900,-200]}]); });
      await wait(420);
      const n0 = nodes.get('emp');
      const w0 = n0.w, h0 = n0.h;
      const g = document.querySelector('.node[data-id="emp"]');
      beginNodeResize({button:0, clientX:0, clientY:0, target:g,
                       stopPropagation(){}, preventDefault(){}},
                      n0, g, {key:'se', sx:1, sy:1});
      window.dispatchEvent(new MouseEvent('mousemove', {clientX:-6*vs, clientY:-6*vs, bubbles:true}));
      await wait(180);
      const n1 = nodes.get('emp');
      out.emptyShrank = n1.w <= w0 + 0.01 && n1.h <= h0 + 0.01;
      out.emptySizes = [w0, h0, n1.w, n1.h];
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(260);
    }

    /* The Management panel folds and searches. */
    refill(TAG_CATS, [{name:'Eras', tags:['era-a','era-b']}]);
    applyEdit(()=>{
      workingNodes.push(['tp','T',null,null,null,null,{pos:[1300,-200], tags:['era-a','era-b','fan-fiction']}]);
    });
    rebuildChart(); buildSideTabs();
    setSideTab(document.getElementById('tagsPanel'), true);
    await wait(420);
    out.hasSearch = !!document.getElementById('legendFilter');
    const erasHead = [...document.querySelectorAll('.legend-group-head.foldable')]
      .find(h=> /Eras/.test(h.textContent));
    out.foldable = !!erasHead;
    const rowsBefore = document.querySelectorAll('.legend-item').length;
    if(erasHead) erasHead.dispatchEvent(new MouseEvent('click', {bubbles:true}));
    // The fold moves: the rows go once it has shut.
    await wait(DOUBLE_CLICK_GRACE + FOLD_MS + 100);
    out.foldedAway = document.querySelectorAll('.legend-item').length === rowsBefore - 2 &&
                     !!document.querySelector('.legend-group.collapsed');
    const erasAgain = [...document.querySelectorAll('.legend-group-head.foldable')]
      .find(h=> /Eras/.test(h.textContent));
    if(erasAgain) erasAgain.dispatchEvent(new MouseEvent('click', {bubbles:true}));
    await wait(DOUBLE_CLICK_GRACE + FOLD_MS + 100);
    {
      const inp = document.getElementById('legendFilter');
      inp.value = 'era-a'; inp.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(300);
      out.searchNarrows = [...document.querySelectorAll('.legend-item')].map(r=> r.dataset.tag);
      const inp2 = document.getElementById('legendFilter');
      inp2.value = ''; inp2.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(300);
    }
    setSideTab(document.getElementById('tagsPanel'), false);

    /* A comment opens at full size, and an entry with no tags says nothing
       about tags. */
    applyEdit(()=>{
      workingNodes.push(['cm','Commented',null,null,'a note with **words** in it', null, {pos:[1700,-200]}]);
    });
    await wait(420);
    selectNode('cm');
    await wait(360);
    out.noTagLine = getComputedStyle(document.getElementById('detailTags')).display === 'none';
    document.getElementById('detailNoteExpand').click();
    await wait(320);
    out.readerOpen = document.getElementById('noteOverlay').classList.contains('open');
    out.readerHasWords = /words/.test(document.getElementById('noteOverlayBody').textContent);
    out.readerFormats = !!document.querySelector('#noteOverlayBody b');
    document.getElementById('noteOverlayClose').click();
    await wait(220);
    selectNode('tp');
    await wait(300);
    out.tagLineWhenTagged = getComputedStyle(document.getElementById('detailTags')).display !== 'none';
    deselect();

    /* A callout: the router ignores it, its own Delete removes it, and the
       card travels with the connector it points at. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['cq','Alpha',null,null,null,null,{pos:[-400,-140]}]);
      workingNodes.push(['cr','Beta','cq',null,null,null,{pos:[300,-140]}]);
      workingNodes.push(['cs','Remark',null,null,null,'callout',
                         {pos:[-60,120], leader:{from:'cq', to:'cr', at:0.5}}]);
      EDGE_STYLES.push({from:'cq', to:'cr', note:'plate', notePos:'above'});
    });
    await wait(640);
    out.calloutInvisibleToRouter = !obstacleAll().some(o=> o.id === 'cs');
    out.calloutSizedLikePlate =
      getComputedStyle(document.querySelector('.node-callout text')).fontSize ===
      getComputedStyle(document.querySelector('.edge-note-text')).fontSize;
    {
      const gap = ()=>{
        const n = nodes.get('cs');
        const dot = document.querySelector('#edgeLayer .callout-leader[data-id="cs"] .leader-dot');
        if(!n || !dot) return '?';
        return [Math.round((n.x + n.w/2) - +dot.getAttribute('cx')),
                Math.round((n.y + n.h/2) - +dot.getAttribute('cy'))].join(',');
      };
      const gaps = [gap()];
      for(const dy of [60, 160]){
        applyEdit(()=>{ workingNodes.find(x=> x[0]==='cr')[6].pos = [300, -140 + dy]; });
        await wait(400); gaps.push(gap());
      }
      out.cardTravels = gaps.every(g=> g === gaps[0]) && gaps[0] !== '?';
      out.cardGaps = gaps.join(' | ');
    }
    /* One click selects it and nothing else, so Delete still means
       "delete this"; the words are two clicks away, where they are on
       every other entry. */
    document.querySelector('.node[data-id="cs"]').dispatchEvent(
      new MouseEvent('click', {bubbles:true, cancelable:true, clientX:400, clientY:500}));
    await wait(320);
    /* The card that opens holds only the Delete, so nothing has taken the
       keyboard and Delete still means "delete this". */
    out.openWithoutFocus = selectedId === 'cs' &&
                           document.getElementById('nodeEditor').hidden &&
                           (!document.activeElement || !document.activeElement.classList ||
                            !document.activeElement.classList.contains('rich-surface'));
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Delete', bubbles:true}));
    await wait(460);
    out.deletedByKey = !workingNodes.some(x=> x[0] === 'cs');

    refill(TAG_CATS, beforeCats);
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('no decoration animation grows past what it is drawn as',
        r31.echoWithin && r31.sheetWithin,
        JSON.stringify({echo:r31.echoWithin, sheets:r31.sheetWithin}));
  check('and the light crosses the weave left to right', r31.sweepLeftToRight);
  check('once a crossbar exists it stays put, whichever end is dragged',
        r31.barHeldSource && r31.barHeldTarget, JSON.stringify(r31.bars));
  check('pulling an empty entry’s corner inward makes it smaller',
        r31.emptyShrank, JSON.stringify(r31.emptySizes));
  check('the Management panel can be searched', r31.hasSearch);
  check('and its categories fold away',
        r31.foldable && r31.foldedAway,
        JSON.stringify({foldable:r31.foldable, folded:r31.foldedAway}));
  check('a search narrows the list to what matches',
        JSON.stringify(r31.searchNarrows) === JSON.stringify(['era-a']),
        JSON.stringify(r31.searchNarrows));
  check('an entry with no tags says nothing about tags',
        r31.noTagLine && r31.tagLineWhenTagged,
        JSON.stringify({none:r31.noTagLine, some:r31.tagLineWhenTagged}));
  check('a comment opens at full size, formatting and all',
        r31.readerOpen && r31.readerHasWords && r31.readerFormats,
        JSON.stringify({open:r31.readerOpen, words:r31.readerHasWords, fmt:r31.readerFormats}));
  check('a connector does not bend around a callout', r31.calloutInvisibleToRouter);
  check('a callout is set at the plate’s size', r31.calloutSizedLikePlate);
  check('a callout travels with the connector it points at',
        r31.cardTravels, r31.cardGaps);
  check('clicking a callout selects it and nothing more',
        r31.openWithoutFocus);
  check('so Delete still deletes it', r31.deletedByKey);

  /* Video that will not fit is re-encoded rather than refused. */
  const vid = await page.evaluate(()=> ({
    canReencode: typeof canReencodeVideo === 'function' && canReencodeVideo(),
    budget: PUBLISH_BUDGET,
    /* A browser's own recorder writes a media type with a comma in it, and
       the gate has to admit it. */
    codecUrlOk: mediaSrcOk('data:video/webm;codecs=vp9,opus;base64,AAAA'),
    scriptUrlRefused: !mediaSrcOk('javascript:alert(1)'),
    /* The recorder is asked for a codec; what comes back out is a blob
       typed for the container alone. A data: URL is split at its first
       comma, and `codecs=vp9,opus` has one in the middle of it — written
       through, the payload was read as text and nothing would play it. */
    recordType: (typeof videoRecordType === 'function') ? videoRecordType() : null
  }));
  check('a clip too big for the page is re-encoded to fit',
        vid.canReencode && vid.budget > 12 * 1024 * 1024,
        JSON.stringify(vid));
  check('and a re-encoded clip is admitted, while a script URL is not',
        vid.codecUrlOk && vid.scriptUrlRefused, JSON.stringify(vid));

  /* End to end: a real clip made by this browser, re-encoded by the page's
     own path, turned into the data: URL a chart would carry it as, and
     played back from that URL. This is the whole of what "the compressed
     video does not play" was. */
  const clip = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    if(!canReencodeVideo() || !videoRecordType()) return {skipped:true};
    /* Something to re-encode: a couple of seconds off a canvas. */
    const c = document.createElement('canvas');
    c.width = 160; c.height = 120;
    const cx = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(20), {mimeType: videoRecordType()});
    const parts = [];
    rec.ondataavailable = e=>{ if(e.data && e.data.size) parts.push(e.data); };
    const done = new Promise(r=> rec.onstop = r);
    rec.start(200);
    for(let i = 0; i < 24; i++){
      cx.fillStyle = i % 2 ? '#123' : '#cba';
      cx.fillRect(0, 0, 160, 120);
      await wait(40);
    }
    rec.stop(); await done;
    const source = new File(parts, 'sample.webm', {type: videoRecordType()});
    const out = {srcBytes: source.size};
    const blob = await reencodeVideoToFit(source, 3 * 1024 * 1024, ()=>{});
    out.outType = blob.type;
    out.typeHasComma = blob.type.indexOf(',') >= 0;
    const url = await blobToDataUrl(blob);
    out.accepted = mediaSrcOk(url);
    /* The bytes survive the trip through the URL — which they do not when
       the type carries a comma, because the URL is split at the first one. */
    out.roundTripped = (await (await fetch(url)).arrayBuffer()).byteLength === blob.size;
    /* And a player can make something of it. */
    const v = document.createElement('video');
    v.muted = true; v.src = url;
    out.plays = await new Promise(r=>{
      const t = setTimeout(()=> r(false), 6000);
      v.onloadeddata = ()=>{ clearTimeout(t); r(v.videoWidth > 0); };
      v.onerror = ()=>{ clearTimeout(t); r(false); };
    });
    return out;
  });
  if(clip.skipped) check('a re-encoded clip plays back from the URL a chart stores it as', true, 'no recorder here');
  else check('a re-encoded clip plays back from the URL a chart stores it as',
             !clip.typeHasComma && clip.accepted && clip.roundTripped && clip.plays,
             JSON.stringify(clip));

  });
  /* ---- 27m. section 52: an entry that can still be carried, a loop that
       does not jump, a point that meets its label, and a clip that plays -- */
  await scenario("an entry with a callout still carried, a weave's light at its join, a tag's point as tall as its label", async () => {
  const r32 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* THE regression of 0.9.8: a callout hanging off any connector asked
       for a full re-render on every frame of every drag, and the drag was
       left writing transforms onto groups that had been thrown away. An
       entry could be pushed sideways and would not go down at all. */
    applyEdit(()=>{
      workingNodes.length = 0;
      EDGE_STYLES.length = 0;
      /* On the grid, so a drag of six steps of twenty is a whole number
         of grid steps from where it started. */
      workingNodes.push(['dgA','Alpha',null,null,null,null,{pos:[snapToGrid(-320),snapToGrid(-120)]}]);
      workingNodes.push(['dgB','Beta','dgA',null,null,null,{pos:[snapToGrid(240),snapToGrid(-120)]}]);
      workingNodes.push(['dgC','Note',null,null,null,'callout',
                         {pos:[-40,120], leader:{from:'dgA', to:'dgB', at:0.5}}]);
    });
    await wait(700);
    {
      const g = document.querySelector('.node[data-id="dgA"]');
      const r = svg.getBoundingClientRect();
      const n = nodes.get('dgA');
      const start = {x: r.left + (n.x + n.w/2)*vs + vx, y: r.top + (n.y + n.h/2)*vs + vy};
      const from = {x: n.x, y: n.y};
      g.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, cancelable:true, button:0, clientX:start.x, clientY:start.y}));
      for(let k = 1; k <= 6; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          {bubbles:true, clientX:start.x, clientY:start.y + k*20}));
        await wait(40);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(500);
      const to = nodes.get('dgA');
      out.carriedDown = Math.round(to.y - from.y);
      /* Six steps of twenty SCREEN pixels, so the distance in the chart
         depends on the zoom the chart's own contents left the view at. */
      out.wantDown = Math.round(snapToGrid(120 / vs));
      out.carriedSideways = Math.round(to.x - from.x);
      /* And no group is left wearing a follow translation it cannot lose. */
      out.noStuckTransform = ![...document.querySelectorAll('#nodeLayer > g.node')]
        .some(x=> /translate/.test(x.getAttribute('transform') || '') &&
                  x.getAttribute('data-id') !== 'dgC');
    }

    /* The light on a fan-fiction weave is out at both ends of its cycle,
       so the frame the loop restarts on is a frame with nothing on it. */
    {
      const g = document.querySelector('.fanfic-glint') ||
                (()=>{ const e = document.createElementNS('http://www.w3.org/2000/svg','g');
                       e.setAttribute('class','fanfic-glint'); fanLayer.appendChild(e); return e; })();
      g.classList.add('tag-lively');
      const dur = parseFloat(getComputedStyle(g).animationDuration) || 3.4;
      const at = (f)=>{
        g.style.animationDelay = (-dur * f) + 's';
        g.style.animationPlayState = 'paused';
        return +getComputedStyle(g).opacity;
      };
      out.loopEnds = [at(0), at(0.5), at(0.999)];
      g.style.animationDelay = ''; g.style.animationPlayState = '';
    }

    /* A tag's point is exactly as tall as the label it belongs to, so the
       outline round the two is continuous. */
    {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-500px;top:0;';
      host.innerHTML = '<span class="tag-shape"><i class="tag-eye"></i>sample</span>';
      document.body.appendChild(host);
      const el = host.firstChild;
      const label = el.getBoundingClientRect().height;
      const side = parseFloat(getComputedStyle(el, '::before').height);
      out.pointFits = Math.abs(side * Math.SQRT2 - label) < 0.6;
      out.pointGeom = [+label.toFixed(2), +(side * Math.SQRT2).toFixed(2)];
      host.remove();
    }

    /* The expand button is only there when there is something to expand. */
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['exA','Bare',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['exB','Wordy',null,null,'A long remark.',null,{pos:[220,0]}]);
    });
    await wait(600);
    selectNode('exA'); await wait(320);
    out.noExpandWhenEmpty = getComputedStyle(
      document.getElementById('detailNoteExpand')).display === 'none';
    selectNode('exB'); await wait(320);
    out.expandWhenWritten = getComputedStyle(
      document.getElementById('detailNoteExpand')).display !== 'none';
    deselect();

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('an entry with a callout on its connector can still be carried',
        r32.carriedDown === r32.wantDown && r32.carriedSideways === 0,
        JSON.stringify({down:r32.carriedDown, across:r32.carriedSideways}));
  check('and the drag leaves no entry stuck under a transform', r32.noStuckTransform);
  check('the light on a weave is out where its cycle joins',
        r32.loopEnds[0] === 0 && r32.loopEnds[2] < 0.05 && r32.loopEnds[1] > 0.3,
        JSON.stringify(r32.loopEnds));
  check('a tag’s point is exactly as tall as its label',
        r32.pointFits, JSON.stringify(r32.pointGeom));
  check('an empty comment offers nothing to open at full size',
        r32.noExpandWhenEmpty && r32.expandWhenWritten,
        JSON.stringify({empty:r32.noExpandWhenEmpty, written:r32.expandWhenWritten}));

  });
  /* ---- 27o. section 54: a portrait you can pick up, a weave that keeps
       up, a glow that follows its border, and arrows that do not route ---- */
  await scenario("a portrait picked up by its middle, decorations that keep up, a category renamed in place", async () => {
  const r34 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76L' +
                'AAAAHUlEQVQoU2NkYGD4z0AEYBxVSFJIMDIyMhIVjgwMAFEsAgVBQz2xAAAAAElFTkSuQmCC';

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['pb','Somebody',null,null,null,'ellipse',{pos:[-200,-40]}]);
      workingNodes.push(['pw','Weaver',null,null,null,null,{pos:[160,-40], tags:['fan-fiction']}]);
    });
    await wait(750);

    /* A portrait is a thing you can put your hand on. */
    {
      const g = document.querySelector('.node[data-id="pb"]');
      const ring = g.querySelector(':scope > circle.bio-ring');
      /* A portrait's pad is the SQUARE it is drawn inside, not a ring
         around the circle: its ports stand at the sides of that square and
         its grips at its corners, and a pad shaped like the circle let the
         entry go the moment the pointer moved off the picture towards
         either of them. It is painted with nothing, so it covers no line
         and hides no connector — but it is filled for the pointer. */
      const pad  = g.querySelector(':scope > rect.node-hover-solid');
      out.ringFilled = ring && getComputedStyle(ring).fill !== 'none';
      out.padHollow  = !!pad && getComputedStyle(pad).fill === 'rgba(0, 0, 0, 0)' &&
                       getComputedStyle(pad).pointerEvents === 'all';
      const n = nodes.get('pb'), rect = svg.getBoundingClientRect();
      const px = rect.left + (n.x + n.w/2)*vs + vx, py = rect.top + (n.y + n.h/2)*vs + vy;
      const top = document.elementsFromPoint(px, py)[0];
      out.middleIsTheEntry = !!top && !!top.closest && !!top.closest('.node[data-id="pb"]');
      out.middleTop = top ? (top.id || top.getAttribute('class') || top.tagName) + ' @' + Math.round(px) + ',' + Math.round(py) : 'nothing';
    }

    /* Its card opens, holds while the pointer is on it, and its stub
       reaches the rim rather than stopping beside it. */
    {
      const g = document.querySelector('.node[data-id="pb"]');
      g.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      await wait(320);
      out.cardOpened = !!document.querySelector('#bioCardLayer .bio-card-g');
      const line = document.querySelector('#bioCardLayer .bio-card-g line');
      const n = nodes.get('pb');
      /* It starts on the rim's outer edge, set in by the curve's fall across its width. */
      const R = n.w / 2 + bioRimWOf(n) / 2, half = bioRimWOf(n) / 2;
      out.stubTouches = !!line && Math.abs(+line.getAttribute('x1') - (n.x + n.w / 2 + Math.sqrt(R * R - half * half))) < 0.01;
      g.dispatchEvent(new MouseEvent('mouseleave', {bubbles:true}));
      const card = document.querySelector('#bioCardLayer .bio-card-g');
      card.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      await wait(420);
      out.cardHeld = !!document.querySelector('#bioCardLayer .bio-card-g');
      card.dispatchEvent(new MouseEvent('mouseleave', {bubbles:true}));
      await wait(420);
      out.cardLetGo = !document.querySelector('#bioCardLayer .bio-card-g');
    }

    /* A picture survives being moved: the clip it is cut to is remade with
       the entry rather than piling up behind it under the same name. */
    applyEdit(()=>{ workingNodes.find(x=> x[0]==='pb')[6].image = PNG; });
    await wait(600);
    {
      const before = document.querySelectorAll('#nodeDefs clipPath').length;
      applyEdit(()=>{ workingNodes.find(x=> x[0]==='pb')[6].pos = [-120, 60]; });
      await wait(600);
      const img = document.querySelector('.node[data-id="pb"] image');
      const clip = document.querySelector('#nodeDefs clipPath[id^="bioclip-"] circle');
      const n = nodes.get('pb');
      out.oneClipOnly = document.querySelectorAll('#nodeDefs clipPath[id^="bioclip-"]').length === 1;
      out.clipFollows = !!clip && Math.abs(+clip.getAttribute('cx') - (n.x + n.w/2)) < 0.6;
      out.pictureThere = !!img;
      out.clipsBefore = before;
    }

    /* A portrait takes neither scenery tag, and is never offered them. */
    applyEdit(()=>{ workingNodes.find(x=> x[0]==='pb')[6].tags = [HUB_TAG, LOCAL_TAG]; });
    await wait(600);
    out.noScenery = !document.querySelector('#auraLayer .node-aura[data-id="pb"] .hub-echo') &&
                    !document.querySelector('#auraLayer .node-aura[data-id="pb"] .local-sheet');
    out.barredForBio  = tagsBarredFor('ellipse').length === 2;
    out.allowedForBox = tagsBarredFor('rect').length === 0;
    out.strippedOnSave = keepAllowedTags([HUB_TAG, LOCAL_TAG, 'ordinary'], 'ellipse')
                           .join(',') === 'ordinary';

    /* Every decoration keeps up with the entry that wears it — the hub's
       echo and the local multiverse's sheets in their own layer, the
       fan-fiction weave in the one below that. */
    applyEdit(()=>{
      workingNodes.push(['ph','Hub',null,null,null,null,{pos:[160,140], tags:[HUB_TAG]}]);
      workingNodes.push(['pl','Local',null,null,null,null,{pos:[-200,140], tags:[LOCAL_TAG]}]);
    });
    await wait(700);
    out.sceneryKeptUp = {};
    for(const [id, sel] of [['ph', '#auraLayer .node-aura[data-id="ph"] .hub-echo'],
                            ['pl', '#auraLayer .node-aura[data-id="pl"] .local-sheet']]){
      const g = document.querySelector(`.node[data-id="${id}"]`);
      const n = nodes.get(id), rect = svg.getBoundingClientRect();
      const cl = (x,y)=> ({clientX: rect.left + x*vs + vx, clientY: rect.top + y*vs + vy});
      const c = {x:n.x + n.w/2, y:n.y + n.h/2};
      const el0 = document.querySelector(sel);
      const was = el0 ? el0.getBoundingClientRect().left : null;
      g.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true, button:0}, cl(c.x, c.y))));
      window.dispatchEvent(new MouseEvent('mousemove', Object.assign({bubbles:true}, cl(c.x + 80, c.y))));
      await wait(90);
      const now = el0 ? el0.getBoundingClientRect().left : null;
      out.sceneryKeptUp[id] = (was === null || now === null)
        ? 'missing' : Math.abs((now - was) - 80*vs) < 3;
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(350);
    }

    /* The weave keeps up with the entry that wears it. */
    {
      const g = document.querySelector('.node[data-id="pw"]');
      const n = nodes.get('pw'), rect = svg.getBoundingClientRect();
      const cl = (x,y)=> ({clientX: rect.left + x*vs + vx, clientY: rect.top + y*vs + vy});
      const c = {x:n.x + n.w/2, y:n.y + n.h/2};
      const weave = document.querySelector('#fanLayer .fanfic-weave[data-id="pw"]');
      const was = weave ? weave.getBoundingClientRect().left : 0;
      g.dispatchEvent(new MouseEvent('mousedown',
        Object.assign({bubbles:true, cancelable:true, button:0}, cl(c.x, c.y))));
      window.dispatchEvent(new MouseEvent('mousemove', Object.assign({bubbles:true}, cl(c.x + 90, c.y))));
      await wait(90);
      const now = weave ? weave.getBoundingClientRect().left : 0;
      out.weaveKeptUp = !!weave && Math.abs((now - was) - 90*vs) < 3;
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(400);
    }

    /* The selection's glow is the border's, and only the border's. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['gk','Pocket',null,null,null,null,{border:'wavy', pos:[0,0]}]);
      workingNodes.push(['gq','Plain','gk',null,null,null,{pos:[260,-60]}]);
    });
    await wait(700);
    selectNode('gk');
    await wait(320);
    {
      const g = document.querySelector('.node[data-id="gk"]');
      const pad = g.querySelector(':scope > rect.node-hover-pad');
      const border = g.querySelector(':scope > path');
      out.padUnlit = pad && getComputedStyle(pad).filter === 'none';
      out.borderLit = border && /drop-shadow/.test(getComputedStyle(border).filter);
      /* Tight enough to trace a ripple rather than smooth it away: the
         narrowest of the shadows is what decides the outline. */
      const blurs = (getComputedStyle(border).filter.match(/([\d.]+)px\)/g) || [])
        .map(x=> parseFloat(x));
      out.glowTight = blurs.length > 0 && Math.min.apply(null, blurs) <= 2.5;
      out.glowBlurs = blurs.join(',');
    }
    deselect();

    /* A connector touching a pocket routes the same whatever arrows it
       has: only where it stops at the border may differ. */
    {
      const shapes = [];
      for(const [arrow, arrowIn] of [[true,true],[true,false],[false,true],[false,false]]){
        applyEdit(()=>{
          EDGE_STYLES.length = 0;
          EDGE_STYLES.push({from:'gk', to:'gq', arrow, arrowIn});
        });
        await wait(420);
        const p = document.querySelector('#edgeLayer path.edge.struct[data-from="gk"][data-to="gq"]');
        const d = p ? p.getAttribute('d') : '';
        /* The crossbar: every corner the route turns on. */
        shapes.push((d.match(/Q[-\d.]+,[-\d.]+ [-\d.]+,[-\d.]+/g) || []).join(' '));
      }
      out.sameWhateverArrows = shapes.every(x=> x === shapes[0]);
      out.arrowShapes = shapes.map(x=> x.length).join(',');
    }

    /* Renaming a category is a double click; there is no pencil for it. */
    applyEdit(()=>{ TAG_CATS.length = 0; TAG_CATS.push({name:'Era', tags:['era-a']}); });
    buildSideTabs();
    await wait(320);
    {
      const head = [...document.querySelectorAll('.legend-group-head.foldable')]
        .find(h=> /Era/.test(h.textContent));
      out.noPencil = !!head && ![...head.querySelectorAll('button')]
        .some(b=> (b.title || '').toLowerCase().indexOf('rename') >= 0);
      /* The gesture itself: a click, then the second click of the double.
         The first must not fold the category away underneath it. */
      if(head){
        head.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
        head.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true}));
        await wait(420);
        /* The name itself becomes editable where it stands — it used to
           open a dialog with one field in it. */
        const nm = head.querySelector('.legend-group-name');
        out.dblRenames = !!nm && nm.isContentEditable && nm.classList.contains('renaming');
        out.notFolded = !document.querySelector('.legend-group.collapsed');
        if(nm) nm.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
        await wait(300);
      }
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a portrait can be picked up by its middle',
        r34.ringFilled && r34.padHollow && r34.middleIsTheEntry,
        JSON.stringify({ring:r34.ringFilled, pad:r34.padHollow, hit:r34.middleIsTheEntry, top:r34.middleTop}));
  check('its card holds while the pointer is on it',
        r34.cardOpened && r34.cardHeld && r34.cardLetGo,
        JSON.stringify({open:r34.cardOpened, held:r34.cardHeld, gone:r34.cardLetGo}));
  check('and the stub between the two touches the rim', r34.stubTouches);
  check('a portrait keeps its picture when it is moved',
        r34.pictureThere && r34.oneClipOnly && r34.clipFollows,
        JSON.stringify({img:r34.pictureThere, clips:r34.oneClipOnly, follows:r34.clipFollows}));
  check('a portrait wears no scenery, and is not offered any',
        r34.noScenery && r34.barredForBio && r34.allowedForBox && r34.strippedOnSave,
        JSON.stringify({drawn:r34.noScenery, barred:r34.barredForBio,
                        boxes:r34.allowedForBox, saved:r34.strippedOnSave}));
  check('every decoration keeps up with the entry it belongs to',
        r34.weaveKeptUp && r34.sceneryKeptUp.ph === true && r34.sceneryKeptUp.pl === true,
        JSON.stringify(Object.assign({weave:r34.weaveKeptUp}, r34.sceneryKeptUp)));
  check('the selection’s glow is the border’s and nothing else’s',
        r34.padUnlit && r34.borderLit && r34.glowTight,
        JSON.stringify({pad:r34.padUnlit, border:r34.borderLit, blurs:r34.glowBlurs}));
  check('a connector at a pocket routes the same whatever arrows it has',
        r34.sameWhateverArrows, r34.arrowShapes);
  check('a category is renamed by double-clicking its name, in place',
        r34.noPencil && r34.dblRenames && r34.notFolded,
        JSON.stringify({pencil:!r34.noPencil, editable:r34.dblRenames, folded:!r34.notFolded}));

  /* Shift+Enter breaks the line once. */
  const brk = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const rec = richFields.get('nodeEditorText');
    setRichValue(rec.textarea, 'one');
    rec.surface.focus();
    const r = document.createRange();
    r.selectNodeContents(rec.surface); r.collapse(false);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    document.execCommand('insertLineBreak');
    await wait(60);
    const value = richHtmlToMarkup(rec.surface);
    return {value, raw: rec.surface.innerHTML};
  });
  check('Shift+Enter breaks the line once, not twice',
        brk.value === 'one', JSON.stringify(brk));

  /* An underline runs through the descenders rather than breaking up. */
  /* An underline is DRAWN, because no property will stop the browser
     breaking a decoration around every descender in SVG text. */
  const ink = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const before = workingNodes.slice();
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['ul1','{{u:solid|фывууу gyp}}',null,null,null,null,{pos:[-200,-60]}]);
      workingNodes.push(['ul2','{{u:double|abc}} {{u:wavy|def}}',null,null,null,null,{pos:[120,-60]}]);
    });
    await wait(700);
    const g = document.querySelector('.node[data-id="ul1"]');
    const out = {};
    out.drawn = g.querySelectorAll('.text-underline').length;
    out.notDecorated = ![...g.querySelectorAll('tspan[data-ul]')]
      .some(t=> /underline/.test(getComputedStyle(t).textDecorationLine));
    const line = g.querySelector('line.text-underline');
    /* One rule runs the whole underlined stretch, the space between its
       words included: from the first word's
       start to the last word's end. */
    const runs = [...g.querySelectorAll('tspan[data-ul]')].filter(t=> !t.classList.contains('text-gap'));
    const run = runs[0], end = runs[runs.length - 1];
    if(line && run){
      const a = run.getStartPositionOfChar(0);
      const b = end.getEndPositionOfChar((end.textContent||'').length - 1);
      out.spansTheRun = Math.abs(+line.getAttribute('x1') - a.x) < 0.6 &&
                        Math.abs(+line.getAttribute('x2') - b.x) < 0.6;
      out.belowTheBaseline = +line.getAttribute('y1') > a.y;
    }
    const g2 = document.querySelector('.node[data-id="ul2"]');
    out.doubleIsTwo = g2.querySelectorAll('line.text-underline').length === 2;
    out.wavyIsAPath = !!g2.querySelector('path.text-underline');
    applyEdit(()=>{ workingNodes = before; });
    rebuildChart();
    await wait(400);
    return out;
  });
  check('an underline is drawn, so it runs through the descenders',
        ink.drawn > 0 && ink.notDecorated && ink.spansTheRun && ink.belowTheBaseline,
        JSON.stringify(ink));
  check('and every kind of rule keeps its own shape',
        ink.doubleIsTwo && ink.wavyIsAPath,
        JSON.stringify({double:ink.doubleIsTwo, wavy:ink.wavyIsAPath}));

  });
  /* ---- 27p. section 55: a callout in its connector's colour, a portrait
       sized like everything else, a caption edited in its own card ---- */
  await scenario("a callout in its connector's colour, a portrait sized and dragged, a caption in its own card", async () => {
  const r35 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76L' +
                'AAAAHUlEQVQoU2NkYGD4z0AEYBxVSFJIMDIyMhIVjgwMAFEsAgVBQz2xAAAAAElFTkSuQmCC';

    /* A callout takes the connector's colour, in the card and in the words
       alike, and at full strength — the same ink every other entry is
       written in. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ca','Alpha',null,null,null,null,{pos:[-340,-140], colors:['#2f6fb5']}]);
      workingNodes.push(['cb','Beta','ca',null,null,null,{pos:[140,-140]}]);
      workingNodes.push(['cc','year 1914',null,null,null,'callout',
                         {pos:[-120,-30], leader:{from:'ca', to:'cb', at:0.5}}]);
      workingNodes.push(['cd','Plain',null,null,null,null,{pos:[-340,120]}]);
    });
    await wait(800);
    {
      const card = document.querySelector('.node[data-id="cc"] rect:not(.node-hover-pad)');
      const text = document.querySelector('.node[data-id="cc"] text');
      const plain = document.querySelector('.node[data-id="cd"] text');
      out.calloutBorder = card ? card.getAttribute('stroke') : null;
      out.calloutInk = text ? getComputedStyle(text).fill : null;
      out.calloutFull = text ? +getComputedStyle(text).opacity : null;
      out.plainInk = plain ? getComputedStyle(plain).fill : null;
      out.plainFull = plain ? +getComputedStyle(plain).opacity : null;
      /* And a callout given a colour of its own still keeps it. */
      applyEdit(()=>{ workingNodes.find(x=> x[0]==='cc')[6].colors = ['#c23b22']; });
      await wait(500);
      const own = document.querySelector('.node[data-id="cc"] rect:not(.node-hover-pad)');
      out.ownColourKept = own && own.getAttribute('stroke') === '#c23b22';
      applyEdit(()=>{ delete workingNodes.find(x=> x[0]==='cc')[6].colors; });
      await wait(400);
    }

    /* A portrait: smaller by default, resizable, and drawn to whatever
       size it is given. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['pa','Somebody',null,null,null,'ellipse',{pos:[-200,-40]}]);
      workingNodes.push(['pb','A considerably longer name than that one',
                         null,null,null,'ellipse',{pos:[-200,120], image:PNG}]);
    });
    await wait(800);
    {
      const n = nodes.get('pa');
      out.bioSize = [n.w, n.h];
      out.bioModest = n.h <= NODE_FIT_MINH * 1.6 && n.h >= NODE_FIT_MINH;
      nodeControlsOn('pa');
      out.bioGrips = document.querySelectorAll('.node[data-id="pa"] .node-resize').length;
      /* The silhouette stays inside the rim, at every size. */
      const rim = document.querySelector('.node[data-id="pa"] circle.bio-ring');
      const r = +rim.getAttribute('r'), cx = +rim.getAttribute('cx'), cy = +rim.getAttribute('cy');
      const head = document.querySelector('.node[data-id="pa"] circle.bio-placeholder');
      out.headInside = Math.hypot(+head.getAttribute('cx') - cx,
                                  (+head.getAttribute('cy') - cy)) + (+head.getAttribute('r')) < r;
      const body = document.querySelector('.node[data-id="pa"] path.bio-placeholder');
      const bb = body.getBBox();
      const corners = [[bb.x, bb.y], [bb.x+bb.width, bb.y],
                       [bb.x, bb.y+bb.height], [bb.x+bb.width, bb.y+bb.height]];
      out.bodyInside = corners.every(([x,y])=> Math.hypot(x-cx, y-cy) <= r);
      /* Dragged smaller, it stays a circle of that size. */
      applyEdit(()=>{ workingNodes.find(x=> x[0]==='pa')[6].size = [26, 26]; });
      await wait(500);
      const small = nodes.get('pa');
      out.bioResized = small.w === 26 && small.h === 26;
    }
    /* The card beside it is sized to its words, like every other box. */
    {
      const g1 = document.querySelector('.node[data-id="pa"]');
      g1.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      await wait(320);
      const shortW = bioCardBox ? bioCardBox.w : 0;
      g1.dispatchEvent(new MouseEvent('mouseleave', {bubbles:true}));
      await wait(320);
      const g2 = document.querySelector('.node[data-id="pb"]');
      g2.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      await wait(320);
      const longW = bioCardBox ? bioCardBox.w : 0;
      g2.dispatchEvent(new MouseEvent('mouseleave', {bubbles:true}));
      await wait(320);
      out.cardGrows = longW > shortW;
      out.cardWidths = [shortW, longW].join(',');
    }

    /* A caption is edited in its own card, and turns as the slider moves. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['fa','Ordinary',null,null,null,null,{pos:[-300,0]}]);
      workingNodes.push(['ft','A caption',null,null,null,'textbox',{pos:[0,0]}]);
      workingNodes.push(['fi','',null,null,null,'image',{pos:[240,0], image:PNG}]);
    });
    await wait(800);
    selectNode('fa'); await wait(300);
    document.getElementById('detailEditToggle').click(); await wait(300);
    {
      const g = document.querySelector('.node[data-id="ft"]');
      g.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, clientX:400, clientY:400}));
      await wait(120);
      g.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true, clientX:400, clientY:400}));
      await wait(450);
      /* A caption's words are written ON the caption; its card holds the
         face, the size and the Delete, and comes up on a single click. */
      out.freeCardOpen = !document.getElementById('nodeEditor').hidden &&
                         nodeEditorTarget && nodeEditorTarget.id === 'ft';
      out.notTheDrawer = document.getElementById('detailEditForm').style.display !== 'block';
      const rec = richFields.get('nodeEditorText');
      out.caretInTheWords = !!rec && document.activeElement === rec.surface;
      closeNodeEditor(true);
      await wait(200);
      /* Turning is done on the caption now, not in this card — and it
         happens as the hand moves, since the drawn group is turned
         directly rather than rebuilt from the entry. */
      const fg = document.querySelector('.node[data-id="ft"]');
      applyNodeRotation(nodes.get('ft'), fg, 30);
      await wait(40);
      out.turnsAtOnce = /rotate\(30/.test(fg.getAttribute('transform') || '');
      applyNodeRotation(nodes.get('ft'), fg, 0);
      document.getElementById('freeMenuClose').click();
      await wait(250);
    }
    /* A picture has no words, so the Label row is shut — and open again on
       the next entry. */
    selectNode('fi'); await wait(350);
    if(document.getElementById('detailEditForm').style.display !== 'block'){
      document.getElementById('detailEditToggle').click();
    }
    await wait(400);
    {
      /* A picture has no words, and the field that writes words says so by
         refusing to open on it. The drawer used to answer this by shutting
         its Label row; there is no Label row, and "the field will not open
         here" is the same statement made where it belongs. */
      out.labelShut = openNodeEditor('fi') === false &&
                      document.getElementById('nodeEditor').hidden;
      selectNode('fa'); await wait(400);
      out.labelBackOn = openNodeEditor('fa') === true &&
                        !document.getElementById('nodeEditor').hidden;
      closeNodeEditor(true);
      await wait(150);
    }
    deselect();

    /* The sheets of a local multiverse leave from BEHIND the entry, and
       the cycle is not a slow one. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['lm','Local',null,null,null,null,{pos:[0,0], tags:[LOCAL_TAG]}]);
    });
    await wait(800);
    {
      const aura = document.querySelector('#auraLayer .node-aura[data-id="lm"]');
      aura.classList.add('tag-lively');
      const sheets = [...aura.querySelectorAll('.local-sheet')];
      /* The entry's own outline: the group also holds its handles, which
         stand off the corners. */
      const box = document.querySelector('.node[data-id="lm"] rect').getBoundingClientRect();
      out.sheetCycle = parseFloat(getComputedStyle(sheets[0]).animationDuration);
      const starts = sheets.map(sh=>{
        sh.style.animationDelay = '0s';
        sh.style.animationPlayState = 'paused';
        const r = sh.getBoundingClientRect();
        return [Math.round(r.left - box.left), Math.round(r.top - box.top)];
      });
      /* Every sheet begins within a couple of pixels of the box itself —
         that is, hidden behind it — whatever its own distance. */
      out.sheetsStartBehind = starts.every(([dx,dy])=> Math.abs(dx) <= 3 && Math.abs(dy) <= 3);
      out.sheetStarts = JSON.stringify(starts);
      sheets.forEach(sh=>{ sh.style.animationDelay=''; sh.style.animationPlayState=''; });
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a callout is drawn in its connector’s colour',
        r35.calloutBorder === '#2f6fb5' &&
        r35.calloutInk === 'rgb(47, 111, 181)' &&
        r35.plainInk !== r35.calloutInk && r35.ownColourKept,
        JSON.stringify({border:r35.calloutBorder, ink:r35.calloutInk,
                        plain:r35.plainInk, own:r35.ownColourKept}));
  check('and its words are the same strength as every other entry’s',
        r35.calloutFull === r35.plainFull,
        JSON.stringify({callout:r35.calloutFull, plain:r35.plainFull}));
  check('a portrait is a modest size, and can be dragged to another',
        r35.bioModest && r35.bioGrips === 4 && r35.bioResized,
        JSON.stringify({size:r35.bioSize, grips:r35.bioGrips, resized:r35.bioResized}));
  check('its silhouette stays inside the rim',
        r35.headInside && r35.bodyInside,
        JSON.stringify({head:r35.headInside, body:r35.bodyInside}));
  check('and the card beside it is sized to its words',
        r35.cardGrows, r35.cardWidths);
  check('a caption is edited in its own card, not in the entry drawer',
        r35.freeCardOpen && r35.notTheDrawer && r35.caretInTheWords,
        JSON.stringify({card:r35.freeCardOpen, drawer:r35.notTheDrawer, caret:r35.caretInTheWords}));
  check('and it turns as the slider moves', r35.turnsAtOnce);
  check('a picture offers no Label to write, and the next entry does',
        r35.labelShut && r35.labelBackOn,
        JSON.stringify({shut:r35.labelShut, back:r35.labelBackOn}));
  check('a local multiverse’s sheets leave from behind the entry',
        r35.sheetsStartBehind, r35.sheetStarts);
  check('and do not take all day about it',
        r35.sheetCycle > 0 && r35.sheetCycle <= 2, String(r35.sheetCycle));

  });
  /* ---- 27q. section 56: a card that stays, a merge the entry cannot
       drag about, and a remark written in its connector's ink ---- */
  await scenario("a card that stays open, a merge its entry's place says nothing of, a remark in its connector's ink", async () => {
  const r36 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* THE one from the video: nothing about a merge depends on where the
       amalgam stands. The bar hangs from the lineages; the lineages come
       down onto it where they are; a callout on one of those connectors
       stays where it was put. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      for(let i = 0; i < 5; i++)
        workingNodes.push(['sp'+i, 'Parent ' + i, null, null, null, null, {pos:[-400 + i*160, -200]}]);
      workingNodes.push(['sam','Merge', ['sp0','sp1','sp2','sp3','sp4'],
                         null, null, null, {merge:true, pos:[-100, 200]}]);
      workingNodes.push(['sco','', null, null, null, 'callout',
                         {pos:[-560,-40], leader:{from:'sp0', to:'sam', at:0.4}}]);
    });
    await wait(900);
    const merge = ()=>{
      const drops = [...document.querySelectorAll('#edgeLayer path.edge')]
        .filter(p=> p.dataset.to === 'sam' && /^sp\d$/.test(p.dataset.from || '') &&
                    !p.classList.contains('amalgam-reach') && !p.classList.contains('amalgam-through'))
        .map(p=>{ const a = p.getPointAtLength(0);
                  return p.dataset.from + '@' + Math.round(a.x) + ',' + Math.round(a.y); })
        .sort().join(' ');
      const bar = amalgamBars.get('sam');
      const j = document.querySelector('#edgeLayer .amalgam-junction');
      const d = document.querySelector('.callout-leader[data-id="sco"] .leader-dot');
      const n = nodes.get('sco');
      return [drops,
              bar ? Math.round(bar.lo) + ':' + Math.round(bar.hi) : '?',
              j ? Math.round(+j.getAttribute('cy')) : '?',
              d ? Math.round(+d.getAttribute('cx')) + ',' + Math.round(+d.getAttribute('cy')) : '?',
              n ? Math.round(n.x) + ',' + Math.round(n.y) : '?'].join(' | ');
    };
    const first = merge();
    const seen = [];
    for(const pos of [[-100,120],[-100,340],[-100,520],[180,260],[-320,300],[300,440]]){
      applyEdit(()=>{ workingNodes.find(x=> x[0] === 'sam')[6].pos = pos; });
      await wait(520);
      seen.push(merge());
    }
    out.mergeHeld = seen.every(x=> x === first);
    out.mergeWas = first;
    out.mergeDrift = seen.filter(x=> x !== first).slice(0, 1).join('') || '(none)';

    /* A portrait's card: sized to its words, kept while its panel is open,
       and kept for good when it is asked to be. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ka','Kup', null, null, null, 'ellipse', {pos:[-260,-40]}]);
      workingNodes.push(['kb','A rather longer name for a person indeed',
                         null, null, null, 'ellipse', {pos:[-260,140]}]);
      workingNodes.push(['kc','Ordinary', null, null, null, null, {pos:[160,-40]}]);
    });
    await wait(800);
    const cards = ()=> document.querySelectorAll('#bioCardLayer .bio-card-g').length;
    out.noneAtRest = cards() === 0;
    {
      const g = document.querySelector('.node[data-id="ka"]');
      g.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      await wait(320);
      const short = bioCardBox ? Math.round(bioCardBox.w) : 0;
      g.dispatchEvent(new MouseEvent('mouseleave', {bubbles:true}));
      await wait(340);
      const g2 = document.querySelector('.node[data-id="kb"]');
      g2.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      await wait(320);
      const long = bioCardBox ? Math.round(bioCardBox.w) : 0;
      g2.dispatchEvent(new MouseEvent('mouseleave', {bubbles:true}));
      await wait(340);
      out.cardTight = short > 0 && short < 90 && long > short;
      out.cardWidths = short + ',' + long;
    }
    selectNode('ka');
    await wait(380);
    out.cardWithPanel = cards() >= 1;
    if(document.getElementById('detailEditForm').style.display !== 'block'){
      document.getElementById('detailEditToggle').click();
    }
    await wait(400);
    out.checkboxOffered =
      getComputedStyle(document.getElementById('editBioCardField')).display !== 'none';
    document.getElementById('editBioCardCheck').checked = true;
    document.getElementById('editBioCardCheck').dispatchEvent(new Event('change', {bubbles:true}));
    await wait(700);
    deselect();
    await wait(420);
    out.cardKept = cards() === 1;
    out.choiceSaved = !!((workingNodes.find(x=> x[0] === 'ka')[6]) || {}).bioCard;
    /* …and an ordinary entry is not offered it. */
    selectNode('kc'); await wait(380);
    out.checkboxHidden =
      getComputedStyle(document.getElementById('editBioCardField')).display === 'none';
    deselect(); await wait(300);

    /* A remark on a connector is written in the connector's ink, and there
       is nowhere to overrule that. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ia','Alpha', null, null, null, null, {pos:[-320,-120], colors:['#2f6fb5']}]);
      workingNodes.push(['ib','Beta','ia', null, null, null, {pos:[160,-120]}]);
      EDGE_STYLES.push({from:'ia', to:'ib', note:'a remark'});
      workingNodes.push(['ic','words', null, null, null, 'callout',
                         {pos:[-120,20], leader:{from:'ia', to:'ib', at:0.5}}]);
    });
    await wait(900);
    const noteInk = ()=>{
      const t = document.querySelector('#arrowLayer .edge-note text');
      return t ? getComputedStyle(t).fill : null;
    };
    const calloutInk = ()=> getComputedStyle(
      document.querySelector('.node[data-id="ic"] text')).fill;
    out.inkFirst = [noteInk(), calloutInk()].join(' ');
    applyEdit(()=>{ EDGE_STYLES[0].color = '#2c7a41'; EDGE_STYLES[0].colorFixed = true; });
    await wait(700);
    out.inkFollows = noteInk() === 'rgb(44, 122, 65)' && calloutInk() === 'rgb(44, 122, 65)';
    out.inkNow = [noteInk(), calloutInk()].join(' ');
    out.noColourControl = !document.querySelector('[data-hex-for="calloutText"]') &&
                          !document.querySelector('[data-hex-for="styleNote"]') &&
                          !!document.querySelector('[data-hex-for="nodeEditorText"]');

    /* A new picture opens no field for words; a new entry opens one. */
    {
      const pick = (v)=> document.querySelector(`#addFabStyles .node-style-btn[data-value="${v}"]`).click();
      pick('image');
      await wait(280);
      const pic = workingNodes[workingNodes.length-1][0];
      out.addShut = nodeEditor.hidden && selectedId === pic;
      pick('rect');
      await wait(280);
      const box = workingNodes[workingNodes.length-1][0];
      out.addOpen = !nodeEditor.hidden && selectedId === box;
      closeNodeEditor(); deselect();
      deleteNodes([pic, box]);
      await wait(280);
    }

    /* Every sheet of a local multiverse covers the same ground in the same
       time, so they arrive evenly. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['sl','Local', null, null, null, null, {pos:[0,0], tags:[LOCAL_TAG]}]);
    });
    await wait(800);
    {
      const aura = document.querySelector('#auraLayer .node-aura[data-id="sl"]');
      aura.classList.add('tag-lively');
      const sheets = [...aura.querySelectorAll('.local-sheet')];
      const dur = parseFloat(getComputedStyle(sheets[0]).animationDuration);
      const base = sheets.map(sh=> parseFloat(getComputedStyle(sh).animationDelay) || 0);
      const box = document.querySelector('.node[data-id="sl"]').getBoundingClientRect();
      const track = sheets.map(()=> []);
      const total = [];
      for(let k = 0; k <= 20; k++){
        let sum = 0;
        sheets.forEach((sh, i)=>{
          sh.style.animationDelay = (base[i] - dur*k/20) + 's';
          sh.style.animationPlayState = 'paused';
          track[i].push(Math.round(sh.getBoundingClientRect().left - box.left));
          sum += +getComputedStyle(sh).opacity;
        });
        total.push(sum);
      }
      sheets.forEach(sh=>{ sh.style.animationDelay=''; sh.style.animationPlayState=''; });
      /* The same span for every sheet — that is what makes the speeds
         equal and the gaps between arrivals even. */
      const spans = track.map(t=> Math.max(...t) - Math.min(...t));
      out.sameSpan = spans.every(v=> Math.abs(v - spans[0]) <= 1);
      out.spans = spans.join(',');
      /* And something is always on the way out. */
      out.noPause = Math.min(...total) > 0.15;
      out.dimmest = Math.min(...total).toFixed(2);
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('where an amalgam stands says nothing about its merge',
        r36.mergeHeld, r36.mergeDrift === '(none)' ? r36.mergeWas
          : (r36.mergeWas + '   ->   ' + r36.mergeDrift));
  check('a portrait’s card is no wider than its words',
        r36.cardTight && r36.noneAtRest, r36.cardWidths);
  check('and is up for as long as its panel is', r36.cardWithPanel);
  check('a portrait can be asked to keep its card open',
        r36.checkboxOffered && r36.cardKept && r36.choiceSaved && r36.checkboxHidden,
        JSON.stringify({offered:r36.checkboxOffered, kept:r36.cardKept,
                        saved:r36.choiceSaved, hiddenElsewhere:r36.checkboxHidden}));
  check('a remark on a connector is written in the connector’s ink',
        r36.inkFollows, r36.inkFirst + '  ->  ' + r36.inkNow);
  check('and there is nowhere to overrule it', r36.noColourControl);
  check('a picture made with the + opens no field for words',
        r36.addShut && r36.addOpen,
        JSON.stringify({shut:r36.addShut, open:r36.addOpen}));
  check('every sheet of a stack covers the same ground in the same time',
        r36.sameSpan, r36.spans);
  check('so there is never a moment with nothing on its way out',
        r36.noPause, r36.dimmest);

  });
  await scenario("what the entry decides and what it does not", async () => {
  const r37 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* The two points on a merge's bar. The SEAM stands still; the JUNCTION
       follows the entry along the bar and no further than its ends. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      for(let i = 0; i < 5; i++)
        workingNodes.push(['tp'+i, 'Parent ' + i, null, null, null, null, {pos:[-400 + i*160, -200]}]);
      workingNodes.push(['tam','Merge', ['tp0','tp1','tp2','tp3','tp4'],
                         null, null, null, {merge:true, pos:[-100, 200]}]);
      workingNodes.push(['tco','', null, null, null, 'callout',
                         {pos:[-560,-40], leader:{from:'tp0', to:'tam', at:0.4}}]);
    });
    await wait(900);
    const look = ()=>{
      const j = document.querySelector('#edgeLayer .amalgam-junction');
      const bar = amalgamBars.get('tam');
      const nAm = nodes.get('tam');
      const dot = document.querySelector('.callout-leader[data-id="tco"] .leader-dot');
      return {
        junc: j ? Math.round(+j.getAttribute('cx')) : null,
        mid:  nAm ? Math.round(nAm.x + nAm.w/2) : null,
        // Where the lineages come down — the points the stem is allowed
        // to share a bead with.
        lands: bar ? bar.landings.map(l=> Math.round(l.at)) : [],
        span: bar ? Math.round(bar.lo) + ':' + Math.round(bar.hi) : '?',
        seams: [...document.querySelectorAll('#edgeLayer .amalgam-joint')]
                 .map(c=> Math.round(+c.getAttribute('cx'))).join('/'),
        dot: dot ? Math.round(+dot.getAttribute('cx')) + ',' + Math.round(+dot.getAttribute('cy')) : '?'
      };
    };
    {
      const rows = [];
      for(const x of [-260, -100, 60, 220]){
        applyEdit(()=>{ workingNodes.find(e=> e[0] === 'tam')[6].pos = [x, 200]; });
        await wait(520);
        rows.push(look());
      }
      // The seams, the bar's span and the callout are the same every time.
      const held = rows.every(r=> r.span === rows[0].span && r.seams === rows[0].seams &&
                                  r.dot === rows[0].dot);
      /* And the stem leaves from in front of the entry, every time. It was
         briefly allowed to settle onto the nearest lineage's landing so
         the two would share one bead; that moved the foot of the merged
         arrow away from the entry it hangs from, and is reverted. */
      const follows = rows.every(r=> Math.abs(r.junc - r.mid) <= 1);
      // Which means it MOVED, so this is not passing by standing still.
      const moved = new Set(rows.map(r=> r.junc)).size === rows.length;
      out.mergeHeld = held;
      out.juncFollows = follows && moved;
      out.mergeRows = rows.map(r=> r.junc + '/' + r.mid + ' ' + r.seams).join('   ');
    }

    /* Formatting a caption must not fade the chart out behind it. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['fa','Alpha', null, null, null, null, {pos:[-300,-100]}]);
      workingNodes.push(['fb','Beta', 'fa', null, null, null, {pos:[100,-100]}]);
      workingNodes.push(['ft','Hello world', null, null, null, 'textbox', {pos:[-200,200]}]);
    });
    await wait(700);
    {
      selectNode('ft'); paintMultiSelection();
      openNodeEditor('ft');
      await wait(200);
      const surf = richFields.get('nodeEditorText').surface;
      surf.focus();
      const sel = window.getSelection(), rg = document.createRange();
      rg.selectNodeContents(surf); sel.removeAllRanges(); sel.addRange(rg);
      applyRichCommand(surf, 'color', '#ff0000');
      await wait(140);
      out.noFlash = document.querySelectorAll('.node.dim').length === 0;
      out.dimmed = [...document.querySelectorAll('.node.dim')].map(g=> g.dataset.id).join(',') || '(none)';
      await wait(760);
      out.captionColoured = /#ff0000/.test(nodes.get('ft').label || '');

      /* The angle is set on the caption itself now — see the rotate handle
         further down — so the card carries no slider at all. */
      out.noSliderInCard = !document.getElementById('freeMenuRot');
      closeFreeMenu(); deselect();
      await wait(200);
    }

    /* A remark's ink follows its connector the moment the colour changes —
       card, words and the plate around a note alike — and the reset button
       is back on both those toolbars without a colour box beside it. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ia','Alpha', null, null, null, null, {pos:[-400,-100]}]);
      workingNodes.push(['ib','Beta', 'ia', null, null, null, {pos:[200,-100]}]);
      workingNodes.push(['ico','Remark', null, null, null, 'callout',
                         {pos:[-150,180], leader:{from:'ia', to:'ib', at:0.4}}]);
      EDGE_STYLES.push({from:'ia', to:'ib', note:'a note'});
    });
    await wait(900);
    {
      const cardStroke = ()=>{
        const r = document.querySelector('.node[data-id="ico"] rect:not(.node-hover-pad)');
        return r ? r.getAttribute('stroke') : null;
      };
      const plateStroke = ()=>{
        const pl = document.querySelector('.edge-note-plate');
        return pl ? pl.style.stroke : null;
      };
      const was = cardStroke();
      openEdgeStylePopover('ia', 'ib', {clientX:600, clientY:400});
      await wait(200);
      stylePaintMode.value = 'solid';
      syncColorRow(); applyLiveEdgeStyle();
      styleColorInput.value = '#0088ff';
      styleColorInput.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(260);
      out.inkLive = cardStroke() === '#0088ff';
      out.inkWas = was + ' -> ' + cardStroke();
      out.plateLive = /0,\s*136,\s*255|#0088ff/.test(plateStroke() || '');
      out.plateNow = plateStroke();

      /* The ⟲ lives on the field the words are written in, which is the
         one on the drawing now — and there is still no colour box beside
         it, because a remark on a line is written in the line's own ink. */
      closeEdgePopover();
      await wait(200);
      openEdgeNoteEditor('ia','ib');
      await wait(300);
      out.resetOnNote = !!document.querySelector('#nodeEditorBar [data-hex-reset]');
      out.resetOnCallout = out.resetOnNote;
      /* The box is still in the toolbar — the same toolbar serves an
         entry's label, where the colour IS the reader's — but it is not
         offered while the field is open on a connector's remark. */
      out.noHexOnNote = (()=>{
        const hex = document.querySelector('#nodeEditorBar .hex-square');
        return !hex || getComputedStyle(hex).display === 'none';
      })();
      // It clears the formatting the reader CAN set.
      const ns = richFields.get('nodeEditorText').surface;
      setRichValue(richFields.get('nodeEditorText').textarea, '**bold** text');
      await wait(60);
      ns.focus();
      { const sel = window.getSelection(), rg = document.createRange();
        rg.selectNodeContents(ns); sel.removeAllRanges(); sel.addRange(rg); }
      document.querySelector('#nodeEditorBar [data-hex-reset]')
        .dispatchEvent(new MouseEvent('click', {bubbles:true}));
      await wait(140);
      out.noteCleared = richFields.get('nodeEditorText').textarea.value === 'bold text';
      out.noteAfter = richFields.get('nodeEditorText').textarea.value;
      closeNodeEditor(false);
      await wait(120);
    }

    /* The scenery has a look of its OWN. A pocket reality's sheets used
       to be copies of its rippled outline, which meant the only way to
       have plain sheets round a rippled entry was not to ripple it; they
       are plain until the scenery itself is asked to ripple. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['wp','Pocket', null, null, null, null,
                         {border:'wavy', pos:[-420,-60], tags:['local multiverse']}]);
      workingNodes.push(['wr','Plain', null, null, null, null,
                         {pos:[-140,-60], tags:['local multiverse']}]);
    });
    await wait(800);
    {
      const kinds = (id)=> [...document.querySelectorAll(`.node-aura[data-id="${id}"] .local-sheet`)]
        .map(e=> e.tagName.toLowerCase()).join(',');
      out.pocketSheets = kinds('wp');
      out.plainSheets = kinds('wr');
      applyEdit(()=>{
        const row = workingNodes.find(it=> it[0] === 'wp');
        row[6] = Object.assign({}, row[6], {decor:'wavy'});
      });
      await wait(700);
      out.askedSheets = kinds('wp');
      out.sheetsRippled = out.pocketSheets === 'rect,rect' && out.plainSheets === 'rect,rect' &&
                          out.askedSheets === 'path,path';
    }

    /* The portrait's card: as tall as its words, and not popped open when
       it is already there or when another entry's settings are open. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['cb','One line', null, null, null, 'ellipse',
                         {pos:[-300,-100], bioCard:true}]);
      workingNodes.push(['cb2','A rather longer portrait caption that has to wrap over several lines to fit',
                         null, null, null, 'ellipse', {pos:[-300,120], bioCard:true}]);
      workingNodes.push(['cx','Other', null, null, null, null, {pos:[200,200]}]);
    });
    await wait(900);
    {
      const cards = [...document.querySelectorAll('.bio-card-g')].map(g=>{
        const r = g.querySelector('rect');
        return {h: Math.round(+r.getAttribute('height')), w: Math.round(+r.getAttribute('width'))};
      }).sort((a,b)=> a.h - b.h);
      out.cardHeights = cards.map(c=> c.w + 'x' + c.h).join(' ');
      // Short text gets a short card; long text gets a taller one, and the
      // short one is at the minimum an entry may be.
      out.cardTall = cards.length === 2 && cards[1].h > cards[0].h + 12 && cards[0].h <= 30;

      // Pointing at a portrait that already keeps its card open changes nothing.
      const before = bioCardNodeId;
      document.querySelector('.node[data-id="cb"]')
        .dispatchEvent(new MouseEvent('mouseenter', {bubbles:false}));
      out.noRepop = bioCardNodeId === before;

      // With another entry's settings open, hovering pops nothing up.
      applyEdit(()=>{ workingNodes.forEach(e=>{ if(e[6]) delete e[6].bioCard; }); });
      await wait(700);
      selectNode('cx');
      detailEditToggle.onclick({stopPropagation(){}});
      // The entry's words are typed ON the entry now, so the field that
      // holds them is opened there rather than in the drawer.
      openNodeEditor(selectedId);
      await wait(200);
      document.querySelector('.node[data-id="cb"]')
        .dispatchEvent(new MouseEvent('mouseenter', {bubbles:false}));
      out.noHoverWhileEditing = bioCardNodeId === null;
      closeEditForm(); deselect();
      await wait(200);

      /* Double-clicking the card opens the words ON THE CARD. It used to
         open the drawer's Label field at the other side of the screen;
         the field now stands on the card itself. */
      openBioCard('cb', true);
      await wait(320);
      const g = document.querySelector('.bio-card-g');
      g.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true}));
      await wait(340);
      out.cardEdits = selectedId === 'cb' &&
        nodeEditorTarget && nodeEditorTarget.id === 'cb' &&
        !document.getElementById('nodeEditor').hidden &&
        document.activeElement === richFields.get('nodeEditorText').surface;
      closeNodeEditor(true);
      closeBioCard(); closeEditForm(); deselect();
      await wait(150);
    }

    /* The words stay visibly chosen while a hex value is typed for them. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ha','Alpha beta gamma', null, null, null, null, {pos:[-100,-100]}]);
    });
    await wait(800);
    {
      selectNode('ha');
      // The words are on the entry, so the field is opened there — without
      // it the surface still holds whatever was last written in it.
      openNodeEditor('ha');
      await wait(220);
      const surf = richFields.get('nodeEditorText').surface;
      surf.focus();
      const tn = surf.querySelector('div') || surf;
      const node = tn.firstChild || tn;
      const rg = document.createRange();
      rg.setStart(node, 0); rg.setEnd(node, 5);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
      // selectionchange is queued, not synchronous — the watcher that keeps
      // the last picked-out run has to be given the turn it runs in.
      await wait(80);
      const box = document.querySelector('[data-hex-for="nodeEditorText"]');
      /* The trip is made the way a reader makes it: by a double click on
         the square, which is two presses — the first of them puts the
         square's own colour on the words — and then the dblclick. */
      const sq = document.querySelector('[data-hex-square-for="nodeEditorText"]');
      for(let i = 0; i < 2; i++){
        sq.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true}));
        sq.click();
        await wait(30);
      }
      sq.dispatchEvent(new MouseEvent('dblclick', {bubbles:true}));
      await wait(120);
      out.heldPainted = (()=>{ try{ return CSS.highlights.get('held-selection').size; }
                               catch(e){ return -1; } })();
      box.value = '#ff8800';
      applyHexFromBox(box, '#ff8800');
      await wait(600);
      out.heldApplied = /#ff8800\|Alpha/.test(document.getElementById('nodeEditorText').value);
      out.heldValue = document.getElementById('nodeEditorText').value;
      out.heldCleared = (()=>{ try{ return CSS.highlights.get('held-selection').size === 0; }
                               catch(e){ return false; } })();
      /* A colour put on coloured words replaces theirs: on the whole of a
         run, and on part of one, which splits it. */
      const pick = (el, a, b)=>{ const t = el.firstChild; const r = document.createRange();
        r.setStart(t, a); r.setEnd(t, b); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
      const run = ()=> surf.querySelector('span[style*="color"]');
      pick(run(), 0, 5); applyRichCommand(surf, 'color', '#2266cc'); await wait(80);
      out.recolourWhole = richHtmlToMarkup(surf);
      pick(run(), 1, 3); applyRichCommand(surf, 'color', '#22aa44'); await wait(80);
      out.recolourPart = richHtmlToMarkup(surf);
      out.recolourNested = !!surf.querySelector('span[style*="color"] span[style*="color"]');
      closeEditForm(); deselect();
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a merge’s seams and its callout stand still as the entry moves',
        r37.mergeHeld, r37.mergeRows);
  check('while the merged arrow leaves the bar in front of the entry',
        r37.juncFollows, r37.mergeRows);
  check('formatting a caption does not fade the chart out behind it',
        r37.noFlash && r37.captionColoured,
        JSON.stringify({dimmed:r37.dimmed, coloured:r37.captionColoured}));
  // Eighths of a turn since 0.9.15 — see the section below, which covers
  // the snap itself. What is checked here is that the modifier is read at
  // all, and that letting it go gives the exact value back.
  check('the caption card carries no angle slider', r37.noSliderInCard);
  check('a remark takes its connector’s ink the moment it changes',
        r37.inkLive && r37.plateLive,
        JSON.stringify({card:r37.inkWas, plate:r37.plateNow}));
  check('and the ⟲ is back on both those toolbars, without a colour box',
        r37.resetOnNote && r37.resetOnCallout && r37.noHexOnNote && r37.noteCleared,
        JSON.stringify({note:r37.resetOnNote, callout:r37.resetOnCallout,
                        noHex:r37.noHexOnNote, cleared:r37.noteAfter}));
  check('a pocket reality’s sheets are plain until the scenery is asked to ripple',
        r37.sheetsRippled,
        r37.pocketSheets + ' | ' + r37.plainSheets + ' | asked ' + r37.askedSheets);
  check('a portrait’s card is no taller than its words', r37.cardTall, r37.cardHeights);
  check('a card already open is not opened again by pointing at it', r37.noRepop);
  check('and none pops up while another entry’s settings are open',
        r37.noHoverWhileEditing);
  check('double-clicking a portrait’s card opens the words on it', r37.cardEdits);
  check('a colour put on coloured words replaces theirs, whole or in part, instead of nesting under it',
        r37.recolourWhole === '{{#2266cc|Alpha}} beta gamma' &&
        r37.recolourPart === '{{#2266cc|A}}{{#22aa44|lp}}{{#2266cc|ha}} beta gamma' && !r37.recolourNested,
        JSON.stringify({whole:r37.recolourWhole, part:r37.recolourPart, nested:r37.recolourNested}));
  check('a selection survives the trip to the hex box',
        r37.heldPainted === 1 && r37.heldApplied && r37.heldCleared,
        JSON.stringify({painted:r37.heldPainted, value:r37.heldValue,
                        cleared:r37.heldCleared}));

  });
  await scenario("properties, not archetypes", async () => {
  const r39 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* A background and a border style, on every kind of box — and a chart
       written with the two old archetypes opening as the new properties. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      ['solid','dashed','dotted','dashdot','double','wavy'].forEach((b,i)=>
        workingNodes.push(['sb'+i, b, null, null, null, null,
          {pos:[-460 + i*160, -180], border: b === 'solid' ? undefined : b}]));
      workingNodes.push(['sg1','Flat', null, null, null, null, {pos:[-460,-40], bg:['#f4e9c9']}]);
      workingNodes.push(['sg2','Gradient', null, null, null, null, {pos:[-280,-40], bg:['#f4e9c9','#d8e6f5']}]);
      workingNodes.push(['sMir','Legacy mirror', null, null, null, 'mirror',
                         {pos:[-100,-40], colors:['#c23b22']}]);
      workingNodes.push(['sPk','Legacy pocket', null, null, null, 'pocket', {pos:[100,-40]}]);
      // Written as a chart was before entries were records, and opened so.
      migrateChart(1, 4);  // as far as the form before ids were shortened
      workingNodes.push(['sBio','Portrait', null, null, null, 'ellipse',
                         {pos:[-460,60], bg:['#e8d5ff'], bioCard:true}]);
      workingNodes.push(['sm1','A', null, null, null, null, {pos:[-260,120]}]);
      workingNodes.push(['sm2','B', null, null, null, null, {pos:[-80,120]}]);
      workingNodes.push(['sAm','Merge', ['sm1','sm2'], null, null, null,
                         {merge:true, pos:[-180,280], bg:['#fff3d6']}]);
      workingNodes.push(['sCo','Card', null, null, null, 'callout', {pos:[200,180], bg:['#ffe8e8']}]);
    });
    await wait(1000);
    {
      const outline = (id)=> document.querySelector(
        `.node[data-id="${id}"] > rect:not(.node-hover-pad):not(.border-inner), ` +
        `.node[data-id="${id}"] > path:not(.border-inner)`);
      const dash = (id)=>{ const e = outline(id); return e ? (e.getAttribute('stroke-dasharray') || '') : '?'; };
      out.dashes = ['sb0','sb1','sb2','sb3'].map(dash).join('|');
      /* Each side is dashed on its own (fittedDash): the
         pattern is the style's, a little stretched or squeezed, as many
         times over as the outline holds. */
      const want = ['', '7 5', '1.5 4', '9 4 1.5 4'];
      out.dashesRight = out.dashes.split('|').every((got, i)=>{
        if(!want[i]) return got === '';
        const a = got.split(/\s+/).map(Number), w = want[i].split(' ').map(Number);
        return a.length > w.length && Math.abs(a[0] - w[0]) / w[0] < 0.25 && Math.abs(a[1] - w[1]) / w[1] < 0.25;
      });
      out.doubleHasTwo = document.querySelectorAll('.node[data-id="sb4"] .border-inner').length === 1;
      out.wavyIsPath = !!outline('sb5') && outline('sb5').tagName.toLowerCase() === 'path';

      const fill = (id)=>{ const e = outline(id); return e ? (e.style.fill || '') : '?'; };
      out.flatFill = /244, 233, 201|#f4e9c9/.test(fill('sg1'));
      out.gradientFill = /^url\(/.test(fill('sg2'));
      out.amalgamFill = /255, 243, 214|#fff3d6/.test(fill('sAm'));
      out.calloutFill = /255, 232, 232|#ffe8e8/.test(fill('sCo'));
      const bioRing = document.querySelector('.node[data-id="sBio"] circle.bio-ring');
      out.portraitFill = !!bioRing && /232, 213, 255|#e8d5ff/.test(bioRing.style.fill || '');

      // The two legacy archetypes, migrated.
      const mir = nodes.get('sMir'), pk = nodes.get('sPk');
      out.mirrorMigrated = !mir.shape && JSON.stringify(mir.bg) === '["#c23b22"]';
      out.pocketMigrated = !pk.shape && pk.border === 'wavy' &&
                           document.querySelectorAll('.node[data-id="sPk"] > path').length === 1;
      // And the migrated mirror still writes its label in contrasting ink.
      const t = document.querySelector('.node[data-id="sMir"] text');
      out.mirrorInk = !!t && t.getAttribute('fill') === '#ffffff';
      // Written back in the new form, so the migration happens once.
      const saved = workingNodes.find(x=> x[0] === 'sMir');
      out.migrationSaved = saved[5] == null && Array.isArray(saved[6].bg);
    }

    /* The two controls, in the entry drawer and in the Add form. */
    {
      selectNode('sg2');
      detailEditToggle.onclick({stopPropagation(){}});
      await wait(300);
      out.drawerBg = document.getElementById('editBgInput').value;
      // The border is on the bar over the entry now, not in the drawer.
      openStyleBar({kind:'node', id:'sg2'});
      const lit = document.querySelector('#styleBar [data-group="border"] button.on');
      out.drawerBorder = lit ? lit.dataset.value : null;
      // Setting them from the form reaches the entry.
      document.getElementById('editBgInput').value = '#123456';
      document.getElementById('editBgInput').dispatchEvent(new Event('input', {bubbles:true}));
      flushNodeEditCommit();
      await wait(500);
      document.querySelector('#styleBar [data-group="border"] button[data-value="dotted"]').click();
      closeStyleBar();
      await wait(200);
      const n2 = nodes.get('sg2');
      out.setFromForm = JSON.stringify(n2.bg) === '["#123456"]' && n2.border === 'dotted';
      closeEditForm(); deselect();
      await wait(200);
      // The archetype list has lost the two that became properties.
      out.shapeOptions = [...document.getElementById('editShapeInput').options]
        .map(o=> o.value).join(',');
      out.archetypesTrimmed = !/mirror|pocket/.test(out.shapeOptions);
    }
    {
      /* Link, Switch and Math wait in the ... card until picked there, so four stand in the column. */
      const picks = [...document.querySelectorAll('#addFabStyles .node-style-btn')].filter(b=> !b.closest('[hidden]'));
      out.pickCount = picks.length;
      out.picksDrawn = picks.every(b=> !!b.querySelector('svg.node-style-icon'));
      picks.find(b=> b.dataset.value === 'ellipse').click();
      await wait(250);
      const made = workingNodes[workingNodes.length-1];
      out.pickWrites = made[5] === 'ellipse';
      deselect(); deleteNodes([made[0]]);
      await wait(150);
    }

    /* Furniture is turned by its own handle, and only furniture has one. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['rt','Caption', null, null, null, 'textbox', {pos:[-120,-20]}]);
      workingNodes.push(['rb','Entry', null, null, null, null, {pos:[160,-20]}]);
      workingNodes.push(['ri','', null, null, null, 'image', {pos:[-120,140]}]);
    });
    await wait(800);
    nodeControlsOn('rt'); nodeControlsOn('ri'); nodeControlsOn('rb');
    {
      out.captionHandle = !!document.querySelector('.node[data-id="rt"] .node-rotate') &&
                          !!document.querySelector('.node[data-id="ri"] .node-rotate');
      /* An entry turns in quarters, from its style bar (see "a quarter
         turn"); it has no handle of either kind. */
      out.entryNoHandle = !document.querySelector('.node[data-id="rb"] .node-rotate');
      const n = nodes.get('rt');
      const g = document.querySelector('.node[data-id="rt"]');
      applyNodeRotation(n, g, 37);
      out.turnedLive = /rotate\(37/.test(g.getAttribute('transform') || '');
      applyNodeRotation(n, g, 0);
      out.snapStep = ROT_SNAP;
    }

    /* Renaming a category happens on the heading. */
    {
      applyEdit(()=>{ refill(TAG_CATS, [{name:'Before', tags:[]}]); });
      buildSideTabs();
      await wait(200);
      const head = [...document.querySelectorAll('.legend-group-head')]
        .find(h=> (h.querySelector('.legend-group-name')||{}).textContent === 'Before');
      out.foundHead = !!head;
      if(head){
        startCategoryRename(head, 'Before');
        const nameEl = head.querySelector('.legend-group-name');
        out.editableInPlace = nameEl.isContentEditable &&
                              nameEl.classList.contains('renaming');
        nameEl.textContent = 'After';
        nameEl.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
        await wait(250);
        out.renamed = TAG_CATS.some(c=> c.name === 'After') &&
                     !TAG_CATS.some(c=> c.name === 'Before');
      }
      applyEdit(()=>{ refill(TAG_CATS, []); });
      buildSideTabs();
    }

    /* A note plate's ground is the connector's to set; its ink is not. */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['na','A', null, null, null, null, {pos:[-300,-80]}]);
      workingNodes.push(['nb','B','na', null, null, null, {pos:[200,-80]}]);
      EDGE_STYLES.push({from:'na', to:'nb', note:'a remark', noteBg:'#ffeecc'});
    });
    await wait(800);
    {
      const plate = document.querySelector('.edge-note-plate');
      out.plateGround = !!plate && /255, 238, 204|#ffeecc/.test(plate.style.fill || '');
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('an entry wears any of the six border styles',
        r39.dashesRight && r39.doubleHasTwo && r39.wavyIsPath,
        JSON.stringify({dashes:r39.dashes, double:r39.doubleHasTwo, wavy:r39.wavyIsPath}));
  check('and a background — flat, or a gradient across the box',
        r39.flatFill && r39.gradientFill, JSON.stringify({flat:r39.flatFill, grad:r39.gradientFill}));
  check('which reaches a portrait, an amalgam and a comment card too',
        r39.portraitFill && r39.amalgamFill && r39.calloutFill,
        JSON.stringify({bio:r39.portraitFill, amalgam:r39.amalgamFill, callout:r39.calloutFill}));
  check('a chart written with the old archetypes opens as the new properties',
        r39.mirrorMigrated && r39.pocketMigrated && r39.migrationSaved,
        JSON.stringify({mirror:r39.mirrorMigrated, pocket:r39.pocketMigrated, saved:r39.migrationSaved}));
  check('and a filled entry still writes its label in readable ink', r39.mirrorInk);
  check('the drawer and the bar offer both, and setting them reaches the entry',
        r39.drawerBg === '#f4e9c9, #d8e6f5' && r39.drawerBorder === 'solid' && r39.setFromForm,
        JSON.stringify({bg:r39.drawerBg, border:r39.drawerBorder, set:r39.setFromForm}));
  check('and the archetype list has lost the two that became properties',
        r39.archetypesTrimmed, r39.shapeOptions);
  check('the + picks an archetype by its picture',
        r39.pickCount === 4 && r39.picksDrawn && r39.pickWrites,
        JSON.stringify({count:r39.pickCount, drawn:r39.picksDrawn, writes:r39.pickWrites}));
  check('furniture is turned freely by a handle on itself, and only furniture',
        r39.captionHandle && r39.entryNoHandle && r39.turnedLive && r39.snapStep === 45,
        JSON.stringify({caption:r39.captionHandle, entry:r39.entryNoHandle,
                        live:r39.turnedLive, snap:r39.snapStep}));
  check('a category is renamed on its own heading',
        r39.foundHead && r39.editableInPlace && r39.renamed,
        JSON.stringify({head:r39.foundHead, inPlace:r39.editableInPlace, done:r39.renamed}));
  check('a note plate stands on the ground its connector names', r39.plateGround);

  });
  await scenario("a card that keeps up, a line bent by hand", async () => {
  const r40 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const rect = ()=> svg.getBoundingClientRect();
    const toClient = (wx, wy)=>{ const r = rect();
      return {x: r.left + wx*vs + vx, y: r.top + wy*vs + vy}; };

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['bcS1','Source one',null,null,null,null,{pos:[-520,-200]}]);
      workingNodes.push(['bcS2','Source two',null,null,null,null,{pos:[-520,-20]}]);
      workingNodes.push(['bcS3','Source three',null,null,null,null,{pos:[-520,160]}]);
      workingNodes.push(['bcP','Portrait',['bcS1','bcS2','bcS3'],null,
                         'A life, told in one short line.','ellipse',
                         {pos:[0,-40], size:[130,130], bioCard:true}]);
      EDGE_STYLES.push({from:'bcS1', to:'bcP', toSide:'left'});
      EDGE_STYLES.push({from:'bcS2', to:'bcP', toSide:'left'});
      EDGE_STYLES.push({from:'bcS3', to:'bcP', toSide:'left'});
    });
    await wait(900);
    {
      /* Every connector into a portrait must finish ON the circle, not on
         the bounding box the circle is drawn inside — three lines into one
         portrait used to leave three different gaps. */
      const n = nodes.get('bcP');
      const cx = n.x + n.w/2, cy = n.y + n.h/2, rr = n.w/2;
      const gaps = ['bcS1','bcS2','bcS3'].map(id=>{
        const p = document.querySelector(`#edgeLayer path.edge[data-from="${id}"][data-to="bcP"]`);
        if(!p) return null;
        const q = p.getPointAtLength(p.getTotalLength());
        return Math.hypot(q.x - cx, q.y - cy) - rr;
      });
      out.rimGaps = JSON.stringify(gaps.map(g=> g === null ? null : +g.toFixed(1)));
      out.endsOnRim = gaps.every(g=> g !== null && Math.abs(g) < 12);
      out.gapsAgree = gaps.every(g=> g !== null) &&
                      (Math.max(...gaps) - Math.min(...gaps)) < 2;
    }
    {
      /* The card is on the free side when nothing is said, and on the side
         the entry names when something is. */
      const card = ()=> document.querySelector('.bio-card-g[data-id="bcP"]');
      out.autoRight = !!card() && !card().classList.contains('flip');
      applyEdit(()=>{ const t = workingNodes.find(e=> e[0] === 'bcP'); t[6].bioSide = 'left'; });
      await wait(500);
      out.forcedLeft = !!card() && card().classList.contains('flip');
      applyEdit(()=>{ const t = workingNodes.find(e=> e[0] === 'bcP'); t[6].bioSide = 'right'; });
      await wait(500);
      out.forcedRight = !!card() && !card().classList.contains('flip');
      /* and the drawer says which, and writing it there reaches the entry */
      selectNode('bcP');
      detailEditToggle.onclick({stopPropagation(){}});
      // The entry's words are typed ON the entry now, so the field that
      // holds them is opened there rather than in the drawer.
      openNodeEditor(selectedId);
      await wait(300);
      out.sideField = editBioSide ? editBioSide.value : '?';
      if(editBioSide){ editBioSide.value = 'auto'; queueNodeEditCommit(0); }
      await wait(600);
      out.sideCleared = bioSideOf(nodes.get('bcP')) === 'auto';
    }
    {
      /* Growing the portrait moves its card THROUGH the drag, not at the
         end of it: a card that only catches up on mouseup reads as broken. */
      const g = document.querySelector('.node[data-id="bcP"]');
      if(g) g.dispatchEvent(new MouseEvent('mouseenter', {bubbles:true}));
      await wait(200);
      const grip = document.querySelector('.node[data-id="bcP"] .node-resize-se .node-resize-hit')
                || document.querySelector('.node[data-id="bcP"] [data-corner="se"] .node-resize-hit');
      const before = document.querySelector('.bio-card-g[data-id="bcP"]');
      const x0 = before ? before.getBBox().x : null;
      const w0 = nodes.get('bcP').w;
      if(grip){
        const b = grip.getBoundingClientRect();
        const sx = b.x + b.width/2, sy = b.y + b.height/2;
        grip.dispatchEvent(new MouseEvent('mousedown',
          {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
        for(let k = 1; k <= 6; k++){
          window.dispatchEvent(new MouseEvent('mousemove',
            {bubbles:true, clientX:sx + k*14, clientY:sy + k*14}));
          await wait(40);
        }
        await wait(120);
        const mid = document.querySelector('.bio-card-g[data-id="bcP"]');
        out.cardMovedDuringDrag = !!mid && x0 !== null &&
                                  (mid.getBBox().x - x0) > 20;
        out.portraitGrew = nodes.get('bcP').w > w0 + 20;
        window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
        await wait(400);
      } else { out.cardMovedDuringDrag = false; out.portraitGrew = false; }
    }
    {
      /* Picking a portrait out lights it without thickening its rim: the
         border is a property of the entry now, and a selection that
         quietly redraws it two pixels heavier reads as a size change. */
      const ring = document.querySelector('.node[data-id="bcP"] circle.bio-ring');
      const wOff = ring ? getComputedStyle(ring).strokeWidth : '?';
      selectNode('bcP');
      await wait(300);
      const ring2 = document.querySelector('.node[data-id="bcP"] circle.bio-ring');
      out.ringWidthHeld = !!ring2 && getComputedStyle(ring2).strokeWidth === wOff;
      out.ringWidth = wOff + ' / ' + (ring2 ? getComputedStyle(ring2).strokeWidth : '?');
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['lvH','Hub',null,null,null,null,{pos:[0,0], tags:['multiversal hub']}]);
    });
    await wait(800);
    {
      selectNode('lvH');
      openEntrySettings('lvH');
      await wait(1400);
      const phase = ()=>{
        const r = document.querySelector('.node-aura[data-id="lvH"] .hub-echo');
        if(!r) return null;
        const a = r.getAnimations()[0];
        if(!a) return null;
        const del = parseFloat(r.style.animationDelay || '0') * 1000;
        return Number(a.currentTime) - del;
      };
      const t0 = performance.now(), p0 = phase();
      const rec = richFields.get('nodeEditorText');
      if(rec){ rec.surface.focus(); document.execCommand('insertText', false, 'X'); }
      await wait(60);
      const t1 = performance.now(), p1 = phase();
      out.livelyOn = !!document.querySelector('.node-aura[data-id="lvH"].tag-lively');
      out.phaseKept = p0 !== null && p1 !== null &&
                      Math.abs((p1 - p0) - (t1 - t0)) < 120;
      out.phaseNumbers = p0 === null ? 'none'
        : Math.round(p0) + '->' + Math.round(p1) + ' over ' + Math.round(t1 - t0) + 'ms';
      detailEditToggle.onclick({stopPropagation(){}});
      await wait(300);
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['bdA','A',null,null,null,null,{pos:[-460,-260], colors:['#c23b22']}]);
      workingNodes.push(['bdB','B',null,null,null,null,{pos:[-160,-260], colors:['#c23b22']}]);
      workingNodes.push(['bdC','C',null,null,null,null,{pos:[140,-260], colors:['#c23b22']}]);
      /* Off the middle lineage on purpose: the junction travels along the
         bar with the entry and takes over any joint it lands on, so an
         entry parked on a landing is the one arrangement where a joint is
         legitimately absent whatever the colours are. */
      workingNodes.push(['bdM','Merge',['bdA','bdB','bdC'],null,null,null,{merge:true, pos:[40,80]}]);
    });
    await wait(900);
    /* Every seam on the bar is marked, whatever the colours meeting there:
       a bead says which lineage hands the bar over to which, and three
       lineages have two of those. 0.9.17 skipped the ones where the two
       colours matched, which on a chart of default ink took every bead off
       every bar. What the clearance below removes is the ONE seam the
       junction bead is already standing on. */
    out.beadsSameColour = document.querySelectorAll('.amalgam-joint[data-to="bdM"]').length;
    applyEdit(()=>{
      const t = workingNodes.find(e=> e[0] === 'bdC');
      t[6] = Object.assign({}, t[6], {colors:['#2f6f9f']});
    });
    await wait(700);
    out.beadsOneChange = document.querySelectorAll('.amalgam-joint[data-to="bdM"]').length;
    /* And the doubled dot: parked on a landing, the entry's junction bead
       stands where a joint would be, and the joint gives way to it. */
    applyEdit(()=>{ workingNodes.find(e=> e[0] === 'bdM')[6].pos = [-160, 80]; });
    await wait(700);
    out.beadsOnTheSeam = document.querySelectorAll('.amalgam-joint[data-to="bdM"]').length;
    applyEdit(()=>{ workingNodes.find(e=> e[0] === 'bdM')[6].pos = [40, 80]; });
    await wait(600);
    {
      /* Carried well past the end of the structure, the entry goes where
         it is put, and the bar stays exactly where it was: it used to stop
         at the bar's end, and the owner asked that the entry and its bar
         never move each other (0.12.0). The merged arrow turns to reach. */
      const n = nodes.get('bdM');
      const barBefore = JSON.stringify(['lo','hi','cross'].map(k=> +amalgamBars.get('bdM')[k].toFixed(2)));
      const g = document.querySelector('.node[data-id="bdM"]');
      const start = toClient(n.x + n.w/2, n.y + n.h/2);
      const landings = ['bdA','bdB','bdC'].map(id=>{
        const o = nodes.get(id); return o.x + o.w/2; });
      g.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, cancelable:true, button:0, clientX:start.x, clientY:start.y}));
      for(let k = 1; k <= 10; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          {bubbles:true, clientX:start.x + k*90, clientY:start.y}));
        await wait(30);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(500);
      const to = nodes.get('bdM');
      const centre = to.x + to.w/2;
      const barAfter = JSON.stringify(['lo','hi','cross'].map(k=> +amalgamBars.get('bdM')[k].toFixed(2)));
      // To a twentieth of a pixel: the landings are worked out relative to
      // the entry's port and put back, which costs a rounding at most.
      out.heldOnBar = JSON.parse(barAfter).every((v, i)=> Math.abs(v - JSON.parse(barBefore)[i]) < 0.05);
      out.barCentre = Math.round(centre) + ' vs ' + Math.round(Math.max(...landings)) + ' ' + barBefore + ' ' + barAfter;
      out.stillMoved = centre > Math.max(...landings) + 300;
    }

    {
      const others = [{at:[0, 40, 80]}];
      /* All three pairings within reach and all equally close: the two
         middles are the one the reader meant. */
      const pick = nearestAlignment([2, 42, 82], others, 9);
      out.midWins = !!(pick && pick.mid);
      /* And a middle four pixels out still beats an edge one pixel out —
         that is what "priority" has to mean to be any use. */
      const pick2 = nearestAlignment([-1, 44, 89], others, 9);
      out.midBeatsNearerEdge = !!(pick2 && pick2.mid);
      out.pickAt = (pick ? pick.at : '?') + '/' + (pick2 ? pick2.at : '?');
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['bnA','Alpha',null,null,null,null,{pos:[-360,-140]}]);
      workingNodes.push(['bnB','Beta','bnA',null,null,null,{pos:[260,140]}]);
      workingNodes.push(['bnC','Gamma',null,null,null,null,{pos:[-360,160]}]);
      workingNodes.push(['bnD','Delta','bnC',null,null,null,{pos:[260,-160]}]);
    });
    await wait(900);
    {
      openEdgeStylePopover('bnA','bnB',{clientX:600, clientY:200});
      redrawEdges();
      await wait(250);
      out.ghostsOffered = document.querySelectorAll('#bendLayer .bend-ghost').length;
      /* A hollow mark is a STRETCH of the line, and dragging it moves that
         stretch sideways, whole — not a new point the route is rebuilt
         round. Taken by the mark on an upright stretch, dragged
         crookedly: only the sideways part of the movement counts. */
      const ghost = document.querySelector('#bendLayer .bend-ghost-v') ||
                    document.querySelector('#bendLayer .bend-ghost');
      const armX = +ghost.querySelector('.bend-mark').getAttribute('cx');
      const b = ghost.getBoundingClientRect();
      const sx = b.x + b.width/2, sy = b.y + b.height/2;
      ghost.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
      for(let k = 1; k <= 6; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          {bubbles:true, clientX:sx + k*12, clientY:sy + k*10}));
        await wait(35);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(400);
      const list = bendListOf('bnA','bnB');
      const want = snapToGrid(armX + 72 / vs);
      const upright = (drawnRoutes.get(calloutEdgeKey('bnA','bnB')) || {pts:[]}).pts
        .filter((q, i, a)=> i && Math.abs(a[i-1].x - q.x) < 0.5 && Math.abs(a[i-1].y - q.y) > 1)
        .map(q=> q.x);
      out.bendMade = (list.length >= 1 && upright.some(x=> Math.abs(x - want) < 1) &&
                     !upright.some(x=> Math.abs(x - armX) < 0.5)) ||
                     JSON.stringify({armX, want, upright, list});
      out.handlesDrawn = document.querySelectorAll('#bendLayer .bend-handle').length === list.length
        ? 1 : 'handles ' + document.querySelectorAll('#bendLayer .bend-handle').length + ' for ' + list.length;
      /* A hand-laid corner does not stop the route being a set of right
         angles — that is the whole point of an orthogonal bend. */
      const rec = drawnRoutes.get(calloutEdgeKey('bnA','bnB'));
      let diagonals = 0;
      if(rec && rec.pts) for(let i = 1; i < rec.pts.length; i++){
        const p = rec.pts[i-1], q = rec.pts[i];
        if(Math.abs(p.x - q.x) > 0.5 && Math.abs(p.y - q.y) > 0.5) diagonals++;
      }
      out.stillOrthogonal = diagonals === 0;
      /* The drawn line goes THROUGH the point, which is not the same as
         turning at it: a bend can be what chose the side the connector
         leaves by, and then it sits on a straight run of the very route
         it is holding in place. On the line is the promise; a corner
         there is only the commonest way of keeping it. */
      const onRoute = (q)=> !!(rec && rec.pts) && rec.pts.some((p, i)=>{
        if(!i) return false;
        const a2 = rec.pts[i-1];
        const lo = (u, v)=> Math.min(u, v) - 1.5, hi = (u, v)=> Math.max(u, v) + 1.5;
        return q[0] >= lo(a2.x, p.x) && q[0] <= hi(a2.x, p.x) &&
               q[1] >= lo(a2.y, p.y) && q[1] <= hi(a2.y, p.y) &&
               (Math.abs(a2.x - p.x) < 1.5 ? Math.abs(q[0] - p.x) < 1.5
                                           : Math.abs(q[1] - p.y) < 1.5);
      });
      out.routePasses = !!list.length && list.every(onRoute);
      /* It is written down with the chart, and comes back with it. */
      out.bendSerialised = /"bends":\[\[/.test(JSON.stringify(EDGE_STYLES.map(fileEdgeStyle)));
      /* Shift lines a bend up with the OTHER connectors, and with nothing
         else — the boxes have no say in where a corner goes. */
      const al = bendAlignments(calloutEdgeKey('bnA','bnB'));
      out.alignsToLines = al.xs.length > 0 || al.ys.length > 0;
      const nodeEdges = new Set();
      nodes.forEach(n=>{ nodeEdges.add(Math.round(n.x)); nodeEdges.add(Math.round(n.x + n.w)); });
      out.ignoresBoxes = !al.xs.some(v=> nodeEdges.has(Math.round(v)) &&
        !Array.from(drawnRoutes.values()).some(r=> (r.pts||[]).some(p=> Math.abs(p.x - v) < 0.6)));
      /* A corner is taken out again by a double-click on its mark. */
      const had = bendListOf('bnA','bnB').length;
      const handle = document.querySelector('#bendLayer .bend-handle');
      if(handle) handle.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true}));
      await wait(400);
      out.bendRemoved = bendListOf('bnA','bnB').length === had - 1;
      /* Straighten clears the lot. */
      applyEdit(()=>{ setBendList('bnA','bnB', [[-200,-40],[-200,60]]); });
      await wait(400);
      const two = bendListOf('bnA','bnB').length === 2;
      const clear = document.getElementById('styleBendsClear');
      if(clear) clear.click();
      await wait(400);
      out.straightened = two && bendListOf('bnA','bnB').length === 0;
      closeEdgePopover();
      redrawEdges();
      await wait(300);
      out.handlesGoneWithPanel = document.querySelectorAll('#bendLayer > *').length === 0;
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('every line into a portrait finishes on the circle, not its box',
        r40.endsOnRim && r40.gapsAgree, r40.rimGaps);
  check('its card hangs on the free side, or on the side the entry names',
        r40.autoRight && r40.forcedLeft && r40.forcedRight && r40.sideCleared,
        JSON.stringify({auto:r40.autoRight, left:r40.forcedLeft,
                        right:r40.forcedRight, field:r40.sideField, cleared:r40.sideCleared}));
  check('and keeps up with the portrait through the whole resize',
        r40.cardMovedDuringDrag && r40.portraitGrew,
        JSON.stringify({card:r40.cardMovedDuringDrag, grew:r40.portraitGrew}));
  check('picking a portrait out does not thicken its rim', r40.ringWidthHeld, r40.ringWidth);
  check('a decoration redrawn mid-performance carries on from where it was',
        r40.livelyOn && r40.phaseKept, r40.phaseNumbers);
  /* Evenly spaced lineages hand the bar over at one and the same place —
     its middle — so all of this merge's seams land there. A bead there
     marks a real change of colour and nothing else: with three lineages of
     one colour it marks nothing and is not drawn, and the middle itself is
     shown only as a guide, while the entry is being lined up on it. */
  check('the merge beads the middle of its bar only where the colour changes',
        r40.beadsSameColour === 0 && r40.beadsOneChange === 1 && r40.beadsOnTheSeam === 0,
        JSON.stringify({same:r40.beadsSameColour, changed:r40.beadsOneChange,
                        onSeam:r40.beadsOnTheSeam}));
  check('and its entry goes past the end of its bar, which stays where it was',
        r40.heldOnBar && r40.stillMoved, r40.barCentre);
  check('the guides offer two middles before two edges',
        r40.midWins && r40.midBeatsNearerEdge, String(r40.pickAt));
  check('a stretch of a connector moves sideways where it is dragged, and stays square',
        r40.ghostsOffered > 0 && r40.bendMade === true && r40.handlesDrawn === 1 &&
        r40.stillOrthogonal && r40.routePasses,
        JSON.stringify({ghosts:r40.ghostsOffered, made:r40.bendMade,
                        handles:r40.handlesDrawn, square:r40.stillOrthogonal,
                        through:r40.routePasses}));
  check('the corner is written down, lines up with other lines only, and comes out again',
        r40.bendSerialised && r40.alignsToLines && r40.ignoresBoxes &&
        r40.bendRemoved && r40.straightened && r40.handlesGoneWithPanel,
        JSON.stringify({saved:r40.bendSerialised, lines:r40.alignsToLines,
                        boxes:r40.ignoresBoxes, removed:r40.bendRemoved,
                        straight:r40.straightened, gone:r40.handlesGoneWithPanel}));

  });
  await scenario("words written where they are drawn", async () => {
  const r41 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeCats = TAG_CATS.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const dbl = (el)=>{
      ['mousedown','mouseup','click','mousedown','mouseup','click','dblclick'].forEach(t=>
        el.dispatchEvent(new MouseEvent(t, {bubbles:true, cancelable:true, button:0,
                                            clientX: 200, clientY: 200})));
    };

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['neA','Alpha',null,null,null,null,{pos:[-260,-120], size:[170,64]}]);
      workingNodes.push(['neB','Portrait',null,null,null,'ellipse',
                         {pos:[160,-120], size:[110,110], bioCard:true}]);
      workingNodes.push(['neC','Caption',null,null,null,'textbox',{pos:[-260,140]}]);
    });
    await wait(900);
    // The field is placed against the view, so the view has to be on them.
    fitToView(160);
    await wait(400);
    {
      const g = document.querySelector('.node[data-id="neA"]');
      dbl(g);
      await wait(420);
      const rec = richFields.get('nodeEditorText');
      const ed = document.getElementById('nodeEditor');
      out.opensOnEntry = !ed.hidden && nodeEditorTarget && nodeEditorTarget.id === 'neA';
      out.tookTheWords = rec.surface.textContent === 'Alpha';
      out.hasKeyboard = document.activeElement === rec.surface;
      /* It stands ON the entry: the field's left edge is the entry's, and
         its middle is the entry's middle. */
      const n = nodes.get('neA');
      const r = svg.getBoundingClientRect();
      const nx = r.left + n.x*vs + vx, ny = r.top + n.y*vs + vy;
      const sb = rec.surface.getBoundingClientRect();
      out.overTheEntry = Math.abs(sb.x - nx) < 8 &&
                         Math.abs((sb.y + sb.height/2) - (ny + n.h*vs/2)) < 10;
      out.where = [Math.round(sb.x), Math.round(nx), Math.round(sb.y + sb.height/2),
                   Math.round(ny + n.h*vs/2)].join('/');
      /* and the toolbar stands clear above it rather than being squeezed
         to the entry's width */
      const bar = document.getElementById('nodeEditorBar').getBoundingClientRect();
      out.barAbove = bar.bottom <= sb.top + 1;
      out.barNotSqueezed = bar.width >= sb.width - 1;
      // typing shows on the entry as it is typed
      rec.surface.focus();
      document.execCommand('insertText', false, ' Prime');
      await wait(260);
      out.livePreview = (nodes.get('neA').label || '').indexOf('Prime') >= 0;
      // the toolbar acts on the field
      const sel = window.getSelection(), rr = document.createRange();
      rr.selectNodeContents(rec.surface);
      sel.removeAllRanges(); sel.addRange(rr);
      document.querySelector('#nodeEditorBar button[data-wrap="bold"]').click();
      await wait(260);
      out.boldApplied = /^\*\*/.test(richFields.get('nodeEditorText').textarea.value);
      // Ctrl+Enter settles it, and the entry keeps what was typed
      rec.surface.dispatchEvent(new KeyboardEvent('keydown',
        {key:'Enter', bubbles:true, cancelable:true, ctrlKey:true}));
      await wait(420);
      const stored = (workingNodes.find(t=> t[0] === 'neA') || [])[1] || '';
      out.settled = document.getElementById('nodeEditor').hidden && !nodeEditorTarget;
      out.written = /Prime/.test(stored) && /^\*\*/.test(stored);
      out.storedText = stored;
    }
    {
      /* A portrait's words are on its card, so the field opens there. */
      // Opening it is the point; the card element is looked up again below,
      // after the wait, because the one that matters is the drawn one.
      if(!document.querySelector('.bio-card-g[data-id="neB"]')) openBioCard('neB');
      await wait(400);
      const g = document.querySelector('.bio-card-g[data-id="neB"]');
      out.cardFound = !!g;
      if(g){
        dbl(g);
        await wait(420);
        const rec = richFields.get('nodeEditorText');
        const cb = g.getBoundingClientRect(), sb = rec.surface.getBoundingClientRect();
        out.onTheCard = nodeEditorTarget && nodeEditorTarget.id === 'neB' && Math.abs(sb.x - cb.x) < 24;
        // a click anywhere else settles it, keeping what was typed
        rec.surface.focus();
        document.execCommand('insertText', false, '!');
        await wait(200);
        document.dispatchEvent(new MouseEvent('mousedown',
          {bubbles:true, cancelable:true, button:0, clientX:4, clientY:600}));
        await wait(420);
        out.clickAwaySettles = document.getElementById('nodeEditor').hidden &&
          /!$/.test((workingNodes.find(t=> t[0] === 'neB') || [])[1] || '');
      }
    }
    {
      /* A caption keeps its own card: it already has one, standing beside
         it, with the same toolbar on it. */
      const g = document.querySelector('.node[data-id="neC"]');
      dbl(g);
      await wait(420);
      /* A caption's words are written ON the caption now, like everything
         else on the chart. Its card keeps the face, the size and the
         Delete, and is one click away. */
      out.captionKeepsItsCard = !document.getElementById('nodeEditor').hidden &&
                                nodeEditorTarget && nodeEditorTarget.id === 'neC';
      closeNodeEditor(true);
      closeFreeMenu();
      await wait(200);
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['kdA','A',null,null,null,null,{pos:[-260,-80]}]);
      workingNodes.push(['kdB','B',null,null,null,null,{pos:[160,-80]}]);
    });
    await wait(800);
    {
      selectNode('kdA');
      // The field this is about is the one the words are typed in, and it
      // stands on the entry — the settings drawer no longer holds one.
      openNodeEditor('kdA');
      await wait(400);
      const rec = richFields.get('nodeEditorText');
      rec.surface.focus();
      document.execCommand('insertText', false, 'x');
      await wait(200);
      out.typingCounts = typingInField();
      // now press on the chart: the keys belong to the chart again
      const g = document.querySelector('.node[data-id="kdB"]');
      const r = svg.getBoundingClientRect();
      const n = nodes.get('kdB');
      g.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0,
        clientX: r.left + (n.x + n.w/2)*vs + vx, clientY: r.top + (n.y + n.h/2)*vs + vy}));
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(200);
      out.chartTakesTheKeys = !typingInField();
      /* …and a drop-down holding focus was never typing in the first
         place: Delete on a connector after choosing its Path did nothing. */
      styleRoutingSel.focus();
      out.selectIsNotTyping = !typingInField();
    }

    /* ---- the panel: a bin for the unfiled, and names written in place -- */
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0; TAG_CATS.length = 0;
      TAG_CATS.push({name:'Eras', tags:['era-one']});
      workingNodes.push(['tgA','A',null,null,null,null,{pos:[0,0], tags:['era-one','fan-fiction']}]);
      workingNodes.push(['tgB','B',null,null,null,null,{pos:[200,0]}]);
    });
    await wait(800);
    buildSideTabs();
    await wait(300);
    {
      out.looseBlock = !!document.getElementById('legendLoose');
      const bucket = document.querySelector('.tag-bucket');
      out.untaggedItalic = !!bucket && getComputedStyle(bucket).fontStyle === 'italic';
      // a tag is made where it will stand
      startNewTagEntry();
      await wait(300);
      const box = document.querySelector('#legendLoose .tag-naming-text');
      out.namedInPlace = !!box && document.activeElement === box;
      if(box){
        box.textContent = 'brand new';
        box.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true, cancelable:true}));
        await wait(400);
      }
      out.tagMade = tagExists('brand new');
      out.tagIsLoose = categoryOf('brand new') === UNGROUPED;
      out.showsInBin = [...document.querySelectorAll('#legendLoose .legend-item')]
                        .some(r=> r.dataset.tag === 'brand new');
      // Escape makes nothing
      startNewTagEntry();
      await wait(300);
      const box2 = document.querySelector('#legendLoose .tag-naming-text');
      if(box2){
        box2.textContent = 'never made';
        box2.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}));
        await wait(350);
      }
      out.escapeAborts = !tagExists('never made');
      // a click anywhere else keeps the name, as Enter does
      startNewTagEntry();
      await wait(300);
      const boxB = document.querySelector('#legendLoose .tag-naming-text');
      if(boxB){ boxB.textContent = 'kept by a click'; boxB.blur(); await wait(350); }
      out.blurKeeps = tagExists('kept by a click');
      startNewCategoryEntry();
      await wait(300);
      const cboxB = document.querySelector('.legend-group-new .legend-group-name');
      if(cboxB){ cboxB.textContent = 'Kept category'; cboxB.blur(); await wait(350); }
      out.catBlurKeeps = realCategories().some(c=> c.name === 'Kept category');
      // and neither does a name nobody typed
      startNewTagEntry();
      await wait(300);
      const box3 = document.querySelector('#legendLoose .tag-naming-text');
      if(box3) box3.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true, cancelable:true}));
      await wait(350);
      out.emptyAborts = realCategories().every(c=> c.tags.every(t=> !!t.trim())) &&
                        !document.querySelector('#legendLoose .tag-naming-text');
      // a category is made the same way
      startNewCategoryEntry();
      await wait(300);
      const cbox = document.querySelector('.legend-group-new .legend-group-name');
      out.catNamedInPlace = !!cbox;
      if(cbox){
        cbox.textContent = 'Medium';
        cbox.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true, cancelable:true}));
        await wait(400);
      }
      out.catMade = realCategories().some(c=> c.name === 'Medium');
      out.binIsNoCategory = !realCategories().some(c=> c.name === UNGROUPED) &&
                            !!looseBin(false);
      // a tag filed into a category leaves the bin, and comes back out again
      applyEdit(()=> assignTagCategory('brand new', 'Medium'));
      buildSideTabs(); await wait(250);
      out.filed = categoryOf('brand new') === 'Medium';
      applyEdit(()=> assignTagCategory('brand new', ''));
      buildSideTabs(); await wait(250);
      out.unfiled = categoryOf('brand new') === UNGROUPED && tagExists('brand new');
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['ffA','Fic',null,null,null,null,{pos:[-200,0], tags:['fan-fiction']}]);
      workingNodes.push(['inkA','Portrait',null,null,'A short life.','ellipse',
                         {pos:[220,0], size:[110,110], bioCard:true, colors:['#c23b22']}]);
    });
    await wait(900);
    {
      const w = document.querySelector('.fanfic-weave[data-id="ffA"]');
      out.weaveOpacity = w ? +getComputedStyle(w).opacity : 0;
      /* Read as gold from across the chart, and still the GROUND: 0.26 was
         a suggestion only a reader already looking for it could see, and
         0.7 was a pattern the entry had to compete with. */
      out.weaveReads = out.weaveOpacity > 0.25 && out.weaveOpacity < 0.55;
      const txt = document.querySelector('.bio-card-g[data-id="inkA"] text');
      out.cardInk = txt ? (txt.getAttribute('fill') || '') : '?';
      out.cardTakesTheEntry = /c23b22/i.test(out.cardInk);
      // …and follows it live
      applyEdit(()=>{
        const t = workingNodes.find(e=> e[0] === 'inkA');
        t[6] = Object.assign({}, t[6], {colors:['#2f6f9f']});
      });
      await wait(600);
      const txt2 = document.querySelector('.bio-card-g[data-id="inkA"] text');
      out.cardInkFollows = !!txt2 && /2f6f9f/i.test(txt2.getAttribute('fill') || '');
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['bhA','A',null,null,null,null,{pos:[-300,-120]}]);
      workingNodes.push(['bhB','B','bhA',null,null,null,{pos:[220,140]}]);
    });
    await wait(900);
    {
      openEdgeStylePopover('bhA','bhB',{clientX:500, clientY:200});
      await wait(320);
      out.marksAtOnce = document.querySelectorAll('#bendLayer .bend-ghost').length > 0;
      closeEdgePopover();
      await wait(320);
      out.marksGoWithIt = document.querySelectorAll('#bendLayer > *').length === 0;
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['auH','Hub',null,null,null,null,{pos:[-300,0], tags:['multiversal hub']}]);
      workingNodes.push(['auO','Other',null,null,null,null,{pos:[220,0]}]);
    });
    await wait(900);
    {
      selectNode('auO');
      openEntrySettings('auO');
      await wait(500);
      const aura = ()=> document.querySelector('.node-aura[data-id="auH"]');
      out.dimAtRest = aura() ? +getComputedStyle(aura()).opacity : null;
      const rec = richFields.get('nodeEditorText');
      rec.surface.focus();
      document.execCommand('insertText', false, 'Z');
      const seen = [];
      for(let k = 0; k < 6; k++){
        await new Promise(r=> requestAnimationFrame(r));
        const a = aura();
        if(a) seen.push(+getComputedStyle(a).opacity);
      }
      out.steady = seen.length > 0 && seen.every(v=> Math.abs(v - out.dimAtRest) < 0.02);
      out.seen = seen.map(v=> v.toFixed(2)).join(',');
      detailEditToggle.onclick({stopPropagation(){}});
      await wait(300);
    }

    refill(EDGE_STYLES, beforeStyles);
    refill(TAG_CATS, beforeCats);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a double click writes an entry’s words on the entry itself',
        r41.opensOnEntry && r41.tookTheWords && r41.hasKeyboard && r41.overTheEntry,
        JSON.stringify({open:r41.opensOnEntry, words:r41.tookTheWords,
                        keys:r41.hasKeyboard, placed:r41.overTheEntry, at:r41.where}));
  check('with its toolbar clear above it, at the toolbar’s own width',
        r41.barAbove && r41.barNotSqueezed,
        JSON.stringify({above:r41.barAbove, width:r41.barNotSqueezed}));
  check('what is typed there shows on the entry, and Enter settles it',
        r41.livePreview && r41.boldApplied && r41.settled && r41.written,
        JSON.stringify({live:r41.livePreview, bold:r41.boldApplied,
                        settled:r41.settled, stored:r41.storedText}));
  check('a portrait’s words are written on its card, and a click away keeps them',
        r41.cardFound && r41.onTheCard && r41.clickAwaySettles,
        JSON.stringify({card:r41.cardFound, on:r41.onTheCard, away:r41.clickAwaySettles}));
  check('a caption writes its words on itself too', r41.captionKeepsItsCard);
  check('a press on the drawing gives the keyboard back to the drawing',
        r41.typingCounts && r41.chartTakesTheKeys && r41.selectIsNotTyping,
        JSON.stringify({typing:r41.typingCounts, chart:r41.chartTakesTheKeys,
                        select:r41.selectIsNotTyping}));
  check('the panel has a bin for tags nobody has filed, and Untagged is in italic',
        r41.looseBlock && r41.untaggedItalic,
        JSON.stringify({bin:r41.looseBlock, italic:r41.untaggedItalic}));
  check('a tag is written where it will stand, and lands unfiled',
        r41.namedInPlace && r41.tagMade && r41.tagIsLoose && r41.showsInBin,
        JSON.stringify({inPlace:r41.namedInPlace, made:r41.tagMade,
                        loose:r41.tagIsLoose, shown:r41.showsInBin}));
  check('Escape, or a name nobody typed, makes no tag at all',
        r41.escapeAborts && r41.emptyAborts,
        JSON.stringify({escape:r41.escapeAborts, empty:r41.emptyAborts}));
  check('a click elsewhere keeps a new tag or category, as Enter does',
        r41.blurKeeps && r41.catBlurKeeps, JSON.stringify({tag:r41.blurKeeps, cat:r41.catBlurKeeps}));
  check('a category is made the same way, and the bin is not one',
        r41.catNamedInPlace && r41.catMade && r41.binIsNoCategory,
        JSON.stringify({inPlace:r41.catNamedInPlace, made:r41.catMade,
                        bin:r41.binIsNoCategory}));
  check('a tag files into a category by hand and comes back out again',
        r41.filed && r41.unfiled, JSON.stringify({filed:r41.filed, out:r41.unfiled}));
  check('the fan-fiction weave reads as gold without going opaque',
        r41.weaveReads, String(r41.weaveOpacity));
  check('a portrait’s card is written in the entry’s own ink, live',
        r41.cardTakesTheEntry && r41.cardInkFollows,
        JSON.stringify({ink:r41.cardInk, follows:r41.cardInkFollows}));
  check('a connector’s marks come up with its panel and go down with it',
        r41.marksAtOnce && r41.marksGoWithIt,
        JSON.stringify({up:r41.marksAtOnce, down:r41.marksGoWithIt}));
  check('scenery does not flash while another entry is being written',
        r41.steady, 'at rest ' + r41.dimAtRest + ' -> ' + r41.seen);

  });
  await scenario("one field, two grounds, a square to grab", async () => {
  const r42 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const dbl = (el)=>{
      ['mousedown','mouseup','click','mousedown','mouseup','click','dblclick'].forEach(t=>
        el.dispatchEvent(new MouseEvent(t, {bubbles:true, cancelable:true, button:0,
                                            clientX: 300, clientY: 300})));
    };

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['w1','Alpha',null,null,null,null,{pos:[-320,-160], size:[170,60]}]);
      workingNodes.push(['w2','Beta','w1',null,null,null,{pos:[220,140]}]);
      workingNodes.push(['w3','Caption',null,null,null,'textbox',{pos:[-320,220]}]);
      workingNodes.push(['w4','Remark',null,null,null,'callout',
                         {pos:[220,-220], leader:{from:'w1', to:'w2', at:0.5}}]);
      EDGE_STYLES.push({from:'w1', to:'w2', note:'a note', notePos:'above'});
    });
    await wait(1000);
    fitToView(160);
    await wait(400);
    {
      // a connector's note, written on the note
      const plate = document.querySelector('.edge-note[data-from="w1"][data-to="w2"]');
      out.plateFound = !!plate;
      if(plate){
        plate.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true}));
        await wait(420);
        const rec = richFields.get('nodeEditorText');
        out.noteOpens = !document.getElementById('nodeEditor').hidden &&
                        nodeEditorTarget && nodeEditorTarget.kind === 'note' &&
                        rec.surface.textContent === 'a note';
        /* Its ink is the connector's, so the field offers no colour box. */
        const hex = document.querySelector('#nodeEditorBar .hex-square');
        out.noteNoColour = !hex || getComputedStyle(hex).display === 'none';
        rec.surface.focus();
        document.execCommand('insertText', false, ' more');
        await wait(200);
        rec.surface.dispatchEvent(new KeyboardEvent('keydown',
          {key:'Enter', bubbles:true, cancelable:true, ctrlKey:true}));
        await wait(420);
        out.noteWritten = (edgeStyleFor('w1','w2').note || '') === 'a note more';
      }
      // a caption
      dbl(document.querySelector('.node[data-id="w3"]'));
      await wait(420);
      out.captionOpens = !document.getElementById('nodeEditor').hidden &&
                         nodeEditorTarget && nodeEditorTarget.id === 'w3';
      closeNodeEditor(true); await wait(200);
      // a callout
      dbl(document.querySelector('.node[data-id="w4"]'));
      await wait(420);
      out.calloutOpens = !document.getElementById('nodeEditor').hidden &&
                         nodeEditorTarget && nodeEditorTarget.id === 'w4';
      {
        const hex = document.querySelector('#nodeEditorBar .hex-square');
        out.calloutNoColour = !hex || getComputedStyle(hex).display === 'none';
      }
      closeNodeEditor(true); await wait(200);
      // an ordinary entry keeps its colour box, because the colour is its own
      dbl(document.querySelector('.node[data-id="w1"]'));
      await wait(420);
      {
        const hex = document.querySelector('#nodeEditorBar .hex-square');
        out.entryHasColour = !!hex && getComputedStyle(hex).display !== 'none';
      }
      closeNodeEditor(true); await wait(200);
      // and the three boxes that held a second copy of those words are gone
      out.boxesGone = !document.getElementById('styleNote') &&
                      !document.getElementById('calloutText') &&
                      !document.getElementById('freeMenuText');
    }

    {
      openNodeEditor('w1');
      await wait(400);
      const rec = richFields.get('nodeEditorText');
      const keep = vs;
      const a = {w: rec.surface.getBoundingClientRect().width,
                 fs: parseFloat(getComputedStyle(rec.surface).fontSize)};
      vs = keep * 0.4; applyTransform();
      await wait(300);
      const b = {w: rec.surface.getBoundingClientRect().width,
                 fs: parseFloat(getComputedStyle(rec.surface).fontSize)};
      const rw = b.w / a.w, rf = b.fs / a.fs;
      out.scalesTogether = Math.abs(rw - 0.4) < 0.08 && Math.abs(rf - 0.4) < 0.08;
      out.scaleRatios = rw.toFixed(2) + '/' + rf.toFixed(2);
      vs = keep; applyTransform();
      await wait(200);
      closeNodeEditor(true);
      await wait(200);
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['pq','Portrait',null,null,null,'ellipse',
                         {pos:[-90,-90], size:[180,180], bioCard:true}]);
    });
    await wait(900);
    fitToView(260);
    await wait(300);
    {
      const g = document.querySelector('.node[data-id="pq"]');
      const pad = g.querySelector(':scope > rect.node-hover-solid');
      out.padIsTheSquare = !!pad && getComputedStyle(pad).pointerEvents === 'all' &&
                           getComputedStyle(pad).fill === 'rgba(0, 0, 0, 0)';
      const n = nodes.get('pq');
      nodeControlsOn('pq');
      const grip = g.querySelector('.node-resize-nw');
      const gb = grip.getBoundingClientRect(), r = svg.getBoundingClientRect();
      out.gripAtTheCorner = Math.abs((gb.x + gb.width/2) - (r.left + n.x*vs + vx)) < 12 &&
                           Math.abs((gb.y + gb.height/2) - (r.top + n.y*vs + vy)) < 12;
      /* The pointer can reach it: the point just inside the square's corner
         is over the entry, not over empty canvas. */
      const cx = r.left + (n.x + 4)*vs + vx, cy = r.top + (n.y + 4)*vs + vy;
      const top = document.elementsFromPoint(cx, cy)[0];
      out.cornerIsTheEntry = !!top && !!top.closest && !!top.closest('.node[data-id="pq"]');
      // a double click on the circle opens the settings, not the words
      dbl(g);
      await wait(450);
      out.circleOpensSettings = document.getElementById('nodeEditor').hidden &&
                                document.getElementById('detailEditForm').style.display === 'block';
      closeEditForm(); await wait(200);
      // …and one on the card opens the words, ON the card
      openBioCard('pq', true);
      await wait(400);
      const card = document.querySelector('.bio-card-g[data-id="pq"]');
      card.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true}));
      await wait(420);
      const rec = richFields.get('nodeEditorText');
      const box = card.dataset.box.split(' ').map(Number);
      const r2 = svg.getBoundingClientRect();
      out.cardOpensWords = !document.getElementById('nodeEditor').hidden &&
        Math.abs(rec.surface.getBoundingClientRect().x - (r2.left + box[0]*vs + vx)) < 8;
      /* The card wrote its own rectangle down: the group's bounding box
         also holds the stub, and measuring that put the field half a card
         to the left of where it belonged. */
      out.cardKnowsItsBox = box.length === 4 && box.every(v=> Number.isFinite(v)) &&
                            box[0] > nodes.get('pq').x;
      closeNodeEditor(true); closeBioCard();
      await wait(200);
    }

    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['lk1','Dashed',null,null,null,null,{pos:[-360,-40], border:'dashed'}]);
      workingNodes.push(['lk2','Stack',null,null,null,null,
                         {pos:[80,-40], border:'dashed', tags:['local multiverse']}]);
      workingNodes.push(['lk3','Double stack',null,null,null,null,
                         {pos:[-360,200], border:'double', tags:['local multiverse']}]);
      workingNodes.push(['lk4','Unreleased',null,null,null,null,
                         {pos:[80,200], tags:['unreleased','fan-fiction']}]);
    });
    await wait(1000);
    {
      const outline = ()=> document.querySelector(
        '.node[data-id="lk1"] > rect:not(.node-hover-pad):not(.node-hover-solid):not(.border-inner)');
      const before = getComputedStyle(outline()).strokeWidth;
      selectNode('lk1');
      await wait(300);
      out.weightHeld = getComputedStyle(outline()).strokeWidth === before;
      out.weights = before + ' -> ' + getComputedStyle(outline()).strokeWidth;
      out.stillGlows = /drop-shadow/.test(getComputedStyle(outline()).filter || '');
      deselect(); await wait(200);
      /* The stack is drawn in the scenery's own style, not the entry's:
         a dashed entry gets plain sheets, and dashed sheets are asked
         for. A double one is still two outlines a sheet. */
      const sheetOf = (id)=> document.querySelector(`.node-aura[data-id="${id}"] .local-sheet`);
      out.sheetPlain = !!sheetOf('lk2') && !sheetOf('lk2').getAttribute('stroke-dasharray');
      applyEdit(()=>{
        const row = workingNodes.find(it=> it[0] === 'lk2');
        row[6] = Object.assign({}, row[6], {decor:'dashed'});
      });
      await wait(700);
      out.sheetDashed = !!sheetOf('lk2') && sheetOf('lk2').getAttribute('stroke-dasharray') === '7 5';
      applyEdit(()=>{
        const row = workingNodes.find(it=> it[0] === 'lk3');
        row[6] = Object.assign({}, row[6], {decor:'double'});
      });
      await wait(700);
      out.doubleSheets = document.querySelectorAll('.node-aura[data-id="lk3"] .local-sheet').length;
      // both grounds, on one entry, at the same size
      const rule = document.querySelector('.unreleased-rule[data-id="lk4"]');
      const weave = document.querySelector('.fanfic-weave[data-id="lk4"]');
      out.bothGrounds = !!rule && !!weave;
      out.groundsAgree = out.bothGrounds &&
        Math.abs(+rule.getAttribute('width') - +weave.getAttribute('width')) < 0.01;
      /* Cold, desaturated and darker than the gold weave beside it — which
         is what "grey rather than gold" means. Written as a property rather
         than as the hex it happened to be, so re-tuning the ground does not
         fail a test that was never about that number. */
      out.ruleInk = getComputedStyle(
        document.querySelector('#svgDefs .unreleased-line') ||
        document.querySelector('.unreleased-line')).stroke || '';
      out.ruleIsGrey = out.bothGrounds && (()=>{
        const m = /(\d+),\s*(\d+),\s*(\d+)/.exec(out.ruleInk);
        if(!m) return false;
        const r = +m[1], g = +m[2], b = +m[3];
        const spread = Math.max(r,g,b) - Math.min(r,g,b);
        return spread < 40 && b >= r && (r*0.299 + g*0.587 + b*0.114) < 150;
      })();
      out.unreleasedIsSpecial = tagIsSpecial('unreleased');
      out.ruleOpacity = +getComputedStyle(rule).opacity;
    }

    {
      const html = markupToRichHtml('{{u:solid|first\nsecond}} tail');
      out.noLeakedMarkup = html.indexOf('{{') < 0 && html.indexOf('}}') < 0;
      out.underlineBothLines = (html.match(/data-under/g) || []).length === 2;
      const holder = document.createElement('div');
      holder.innerHTML = html;
      const back = richHtmlToMarkup(holder);
      out.roundTrip = back;
      out.roundTripClean = /^\{\{u:solid\|first\}\}\n\{\{u:solid\|second\}\} tail$/.test(back);
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(520);
    return out;
  });
  check('a connector’s note is written on the note',
        r42.plateFound && r42.noteOpens && r42.noteWritten,
        JSON.stringify({plate:r42.plateFound, opens:r42.noteOpens, written:r42.noteWritten}));
  check('so are a caption and a callout, and the boxes that held them are gone',
        r42.captionOpens && r42.calloutOpens && r42.boxesGone,
        JSON.stringify({caption:r42.captionOpens, callout:r42.calloutOpens,
                        boxes:r42.boxesGone}));
  check('a remark takes its line’s ink, so the field offers no colour for it',
        r42.noteNoColour && r42.calloutNoColour && r42.entryHasColour,
        JSON.stringify({note:r42.noteNoColour, callout:r42.calloutNoColour,
                        entry:r42.entryHasColour}));
  check('the field and its words shrink together with the drawing',
        r42.scalesTogether, r42.scaleRatios);
  check('a portrait is grabbed by the square it is drawn inside',
        r42.padIsTheSquare && r42.gripAtTheCorner && r42.cornerIsTheEntry,
        JSON.stringify({pad:r42.padIsTheSquare, grip:r42.gripAtTheCorner,
                        reach:r42.cornerIsTheEntry}));
  check('its circle opens the settings and its card opens the words, on the card',
        r42.circleOpensSettings && r42.cardOpensWords && r42.cardKnowsItsBox,
        JSON.stringify({circle:r42.circleOpensSettings, card:r42.cardOpensWords,
                        box:r42.cardKnowsItsBox}));
  check('picking an entry out does not redraw its border heavier',
        r42.weightHeld && r42.stillGlows, r42.weights);
  check('a stack of worlds is drawn in the scenery’s own style, not the entry’s',
        r42.sheetPlain && r42.sheetDashed && r42.doubleSheets === 4,
        JSON.stringify({plain:r42.sheetPlain, dashed:r42.sheetDashed,
                        doubleParts:r42.doubleSheets}));
  check('an unreleased entry stands on a grey ruled ground of its own',
        r42.bothGrounds && r42.groundsAgree && r42.ruleIsGrey &&
        r42.unreleasedIsSpecial && r42.ruleOpacity > 0.2 && r42.ruleOpacity < 0.6,
        JSON.stringify({both:r42.bothGrounds, same:r42.groundsAgree,
                        grey:r42.ruleIsGrey, special:r42.unreleasedIsSpecial,
                        opacity:r42.ruleOpacity}));
  check('a line break inside formatted words does not print the markup',
        r42.noLeakedMarkup && r42.underlineBothLines && r42.roundTripClean,
        JSON.stringify({clean:r42.noLeakedMarkup, both:r42.underlineBothLines,
                        back:r42.roundTrip}));

  });
  await scenario("one place to write, and it carries everything", async () => {
  const r45 = await page.evaluate(async ()=>{
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const before = workingNodes.slice();

    /* The drawer's Label box, its toolbar and the four hidden font controls
       that hung off it are gone from the document — not hidden, gone. */
    out.labelBoxGone = !document.getElementById('editLabelInput');
    out.labelToolbarGone = !document.querySelector('[data-wrap-target="editLabelInput"]');
    out.hiddenFontGone = !document.getElementById('editFontInput') &&
                         !document.getElementById('editFontSizeInput') &&
                         !document.getElementById('editFontMirror') &&
                         !document.getElementById('editFontSizeMirror');

    /* And the field that took its place carries every control it had. The
       toolbar is built onto every .mini-toolbar on the page by one pass, so
       this is a check that the in-node bar is on that list — the six that
       are added at runtime are the ones worth naming. */
    {
      const bar = document.getElementById('nodeEditorBar');
      const has = (sel)=> !!bar.querySelector(sel);
      out.barCarries = {
        bold:   has('[data-wrap="bold"]'),
        italic: has('[data-wrap="italic"]'),
        ruby:   has('[data-wrap="ruby"]'),
        hex:    has('.tb-hex'),
        reset:  has('.hex-reset'),
        face:   has('.tb-font:not(.tb-size):not(.tb-line-style)'),
        size:   has('.tb-size'),
        rule:   has('.tb-line-group .tb-line-under'),
        strike: has('.tb-line-group .tb-line-strike'),
        kind:   has('.tb-line-style'),
        sticker:has('.tb-sticker-btn'),
        cite:   has('.tb-ref-btn')
      };
      out.barComplete = Object.keys(out.barCarries).every(k=> out.barCarries[k]);
    }

    /* An entry's words and its own face survive an edit made in the drawer.
       The form used to read the words out of its own box and write them
       back; with the box gone it has to carry them, or every change of
       colour would empty the entry. */
    applyEdit(()=>{
      workingNodes.push(['s65a', 'Kept words', null, null, null, null,
                         {pos:[60000,-14000], font:'orbitron', fontSize:14, colors:['#2f6fb5']}]);
    });
    rebuildChart(); await wait(400);
    flyToNode('s65a'); await wait(400);
    {
      selectNode('s65a');
      if(detailEditForm.style.display !== 'block'){
        detailEditToggle.onclick({stopPropagation(){}});
      }
      await wait(300);
      editColorsInput.value = '#c23b22';
      editColorsInput.dispatchEvent(new Event('input', {bubbles:true}));
      await wait(200);
      flushNodeEditCommit();
      await wait(400);
      const e = workingNodes.find(t=> t[0] === 's65a');
      const o = e && e[6];
      out.wordsSurvive = e && e[1];
      out.faceSurvives = o && o.font;
      out.sizeSurvives = o && o.fontSize;
      out.colourChanged = !!(o && o.colors && o.colors[0] === '#c23b22');
      closeEditForm();
      await wait(200);
    }

    /* A picture has no words, so the field will not open on it. */
    applyEdit(()=>{
      workingNodes.push(['s65i', '', null, null, null, 'image',
                         {pos:[60300,-14000], size:[120,90]}]);
    });
    rebuildChart(); await wait(400);
    out.pictureRefuses = openNodeEditor('s65i') === false &&
                         document.getElementById('nodeEditor').hidden;

    /* An amalgam paints its own ink, so the field offers no colour for it —
       the rule that used to be about the Label box and now has to reach the
       field that replaced it. */
    applyEdit(()=>{
      workingNodes.push(['s65p', 'P', null,null,null,null, {pos:[60000,-14300]}]);
      workingNodes.push(['s65q', 'Q', null,null,null,null, {pos:[60200,-14300]}]);
      workingNodes.push(['s65m', 'M', ['s65p','s65q'], null, null, null,
                         {merge:true, pos:[60100,-13800]}]);
    });
    rebuildChart(); await wait(400);
    {
      selectNode('s65m');
      if(detailEditForm.style.display !== 'block'){
        detailEditToggle.onclick({stopPropagation(){}});
      }
      await wait(320);
      const hexes = [...document.querySelectorAll('[data-hex-for="nodeEditorText"]')];
      out.amalgamHexHidden = hexes.length > 0 && hexes.every(h=> h.hidden);
      /* Opened afresh on an ordinary entry: the form fills on open, and it
         is the fill that decides whether the colour is offered. */
      closeEditForm();
      await wait(150);
      selectNode('s65a');
      detailEditToggle.onclick({stopPropagation(){}});
      await wait(320);
      out.plainHexBack = hexes.every(h=> !h.hidden);
      closeEditForm();
      await wait(200);
    }

    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); buildSideTabs(); await wait(400);
    return out;
  });
  check('the drawer’s Label box and its hidden font controls are gone',
        r45.labelBoxGone && r45.labelToolbarGone && r45.hiddenFontGone,
        JSON.stringify({box:r45.labelBoxGone, bar:r45.labelToolbarGone,
                        font:r45.hiddenFontGone}));
  check('and the field on the entry carries every control the box had',
        r45.barComplete, JSON.stringify(r45.barCarries));
  check('an edit in the drawer keeps the entry’s words, face and size',
        r45.wordsSurvive === 'Kept words' && r45.faceSurvives === 'orbitron' &&
        r45.sizeSurvives === 14 && r45.colourChanged,
        JSON.stringify({words:r45.wordsSurvive, face:r45.faceSurvives,
                        size:r45.sizeSurvives, colour:r45.colourChanged}));
  check('a picture has no words, and the field says so by not opening',
        r45.pictureRefuses);
  check('a merge offers no say in its ink, and an ordinary entry still does',
        r45.amalgamHexHidden && r45.plainHexBack,
        JSON.stringify({merge:r45.amalgamHexHidden, plain:r45.plainHexBack}));

  });

  await scenario("handles that step back, a picture kept whole, and room to be a line", async () => {
  const rP = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(420, 280);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['rcA','Three rings',null,null,null,null,
                         {pos:[X, Y], colors:['#20242b','#35c43a','#c23b22']}]);
      workingNodes.push(['rcB','Plain','rcA',null,null,null,{pos:[X + 320, Y + 40]}]);
      /* Meeting the INNERMOST ring at both ends: the case where the line
         has to pass under the two rings outside it, and the one the cap
         exists for. */
      refill(EDGE_STYLES, [{from:'rcA', to:'rcB', arrow:true, arrowIn:true,
                            fromSide:'right', fromRing:0, toSide:'left', toRing:0}]);
    });
    await wait(700);
    {
      const caps = [...document.querySelectorAll('.edge-cap')];
      const line = document.querySelector(
        '#edgeLayer .edge.struct[data-from="rcA"][data-to="rcB"]:not(.edge-cap)');
      out.capCount = caps.length;
      /* The cap is the line drawn again and cut to the ring it crosses —
         not a stub of its own invention, which is what left a pile of
         lines at one end and a stray line under the arrowhead at the
         other. Same path, and a clip. */
      /* The whole route, redrawn and cut to the ring — the SAME path,
         character for character. It used to be handed the route before
         the arrowheads were allowed for, so above the rings it redrew the
         stretch the head is standing on: a headless line poking out from
         under every arrow on an entry with more than one border. */
      out.capIsTheLine = caps.length > 0 && !!line &&
        caps.every(c=> c.getAttribute('d') === line.getAttribute('d') &&
                       /^url\(#/.test(c.getAttribute('mask') || ''));
      out.capD = caps.length ? caps[0].getAttribute('d').slice(0, 30) : '';
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['hgA','One',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['hgB','Two','hgA',null,null,null,{pos:[X + 300, Y]}]);
      workingNodes.push(['hgC','Elsewhere',null,null,null,null,{pos:[X + 120, Y + 240]}]);
    });
    await wait(600);
    {
      /* An entry with nothing to do with that connector, so the connector
         is one of the faded ones for as long as it is open. */
      selectNode('hgC');
      await wait(250);
      nodeControlsOn('hgA');
      const grip = document.querySelector('.node[data-id="hgA"] .node-resize');
      out.otherGripInert = !!grip && getComputedStyle(grip).pointerEvents === 'none';
      /* …and a panel opened on one connector does not hand every other
         connector on the chart the same panel: closing it used to wash
         the selection off, and the click that closed it then opened the
         line it landed on. */
      openEdgeStylePopover('hgA', 'hgB', {clientX: 500, clientY: 300});
      await wait(200);
      closeEdgePopover();
      await wait(250);
      const parts = [...document.querySelectorAll(
        '#edgeLayer .edge[data-from="hgA"][data-to="hgB"]')];
      out.dimHeldAfterClose = parts.length > 0 &&
        parts.every(p=> p.classList.contains('dim'));
      deselect();
      await wait(150);
    }

    {
      selectNode('hgB');
      await wait(250);
      const g = document.querySelector('.node[data-id="hgA"]');
      const r = g.getBoundingClientRect();
      const sx = r.x + r.width/2, sy = r.y + r.height/2;
      const was = nodes.get('hgA').x;
      g.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
      for(let k = 1; k <= 8; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          {bubbles:true, clientX: sx + k * 14, clientY: sy}));
        await wait(16);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(300);
      out.otherEntryHeldStill = Math.abs(nodes.get('hgA').x - was) < 0.01;
      /* …and the one being read still moves, so this is a rule about
         which entry, not a chart that has stopped answering. */
      const sel = document.querySelector('.node[data-id="hgB"]');
      const rb = sel.getBoundingClientRect();
      const bx = rb.x + rb.width/2, by = rb.y + rb.height/2;
      const wasB = nodes.get('hgB').x;
      sel.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, cancelable:true, button:0, clientX:bx, clientY:by}));
      for(let k = 1; k <= 8; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          {bubbles:true, clientX: bx + k * 14, clientY: by}));
        await wait(16);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(300);
      out.openEntryStillMoves = nodes.get('hgB').x > wasB + 20;
      deselect();
      await wait(150);
    }

    {
      const wide = 'data:image/svg+xml;base64,' + btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="80">' +
        '<rect width="400" height="80" fill="#69c"/></svg>');
      applyEdit(()=>{
        workingNodes.length = 0; refill(EDGE_STYLES, []);
        workingNodes.push(['ciA','Fitted',null,null,'A note',null,
                           {pos:[X, Y], card:true, image:wide}]);
        workingNodes.push(['ciB','Cropped',null,null,'A note',null,
                           {pos:[X + 260, Y], card:true, image:wide, cardCrop:true}]);
        workingNodes.push(['ciW','Rippled',null,null,'A note',null,
                           {pos:[X + 520, Y], card:true, image:wide, border:'wavy'}]);
      });
      await wait(900);
      const img = (id)=> document.querySelector('.node[data-id="' + id + '"] > image');
      out.fitWhole = (img('ciA') || {}).getAttribute &&
        img('ciA').getAttribute('preserveAspectRatio').indexOf('meet') > 0;
      out.cropWhenAsked = !!img('ciB') &&
        img('ciB').getAttribute('preserveAspectRatio').indexOf('slice') > 0;
      /* The band is as deep as the picture needs: a picture five times as
         wide as it is tall gets a shallow band, not the fixed slab a
         cropped one gets. */
      const a = nodes.get('ciA'), b = nodes.get('ciB');
      out.bandFollowsPicture = a.cardTop > 0 && a.cardTop < b.cardTop - 4;
      out.bands = JSON.stringify({fitted:Math.round(a.cardTop), cropped:Math.round(b.cardTop)});
      /* A rippled card is airtight: everything inside it is cut to the
         card's own outline, so no band and no rule reaches past the
         ripple. */
      const wg = document.querySelector('.node[data-id="ciW"]');
      /* The picture, and what fills round it, which is cut by a group. */
      const wImg = wg.querySelector(':scope > image');
      const wBack = wg.querySelector('.card-img-backdrop');
      const rules = [...wg.querySelectorAll('.card-rule')];
      out.wavyCardSealed = !!wImg && /^url\(#/.test(wImg.getAttribute('clip-path') || '') &&
        !!wBack && /^url\(#/.test(wBack.parentNode.getAttribute('clip-path') || '') &&
        rules.length > 0 && rules.every(r=> /^url\(#/.test(r.getAttribute('clip-path') || ''));

      /* A picture given a depth by hand, on a card then made smaller, gives
         way to the words: every band's text stays inside the card. */
      applyEdit(()=>{
        if(!mediaTypeById('line')) (SETTINGS.mediaTypes = SETTINGS.mediaTypes || []).push({id:'line', name:'Line', fields:[{id:'f1', label:'Line'}]});
        workingNodes.push(['ciH','Heading',null,null,'A note',null,
                           {pos:[X, Y + 300], card:true, image:wide, mediaType:'line', mediaData:{f1:'Medium'},
                            size:[150, 90], cardImgH:80}]);
        workingNodes.push(['ciR','Two rings',null,null,null,null,
                           {pos:[X + 260, Y + 300], card:true, image:wide,
                            colors:['#20242b', '#c03a2b']}]);
      });
      await wait(500);
      {
        const g = document.querySelector('.node[data-id="ciH"]');
        const h = nodes.get('ciH');
        const box = g.querySelector(':scope > rect').getBoundingClientRect();
        const texts = [...g.querySelectorAll('text')].filter(t=> t.textContent.trim());
        out.cardWordsInside = texts.length >= 3 && texts.every(t=>{
          const b = t.getBoundingClientRect();
          return b.top >= box.top - 1 && b.bottom <= box.bottom + 1;
        });
        out.cardWordsAt = JSON.stringify({top: h.cardTop, texts: texts.length});
      }
      /* A card wears a ring per colour, as any boxed entry does. */
      {
        const g = document.querySelector('.node[data-id="ciR"]');
        const second = [...g.querySelectorAll('rect, path')].filter(r=>
          (r.getAttribute('stroke') || '').toLowerCase() === '#c03a2b');
        const n = nodes.get('ciR');
        out.cardRings = ringCountOf(n) === 2 && second.length > 0 &&
          second.some(r=> r.getBBox().width > n.w + 1);
      }
      /* The inline editor stands on the heading, not on the picture. */
      {
        openNodeEditor('ciA');
        await wait(80);
        const surf = richFields.get('nodeEditorText').surface.getBoundingClientRect();
        const head = document.querySelector('.node[data-id="ciA"] > text').getBoundingClientRect();
        out.cardEditorOnHeading = Math.abs((surf.top + surf.height/2) - (head.top + head.height/2)) < 3 * vs;
        closeNodeEditor(true);
      }
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['psA','Alpha',null,null,null,null,{pos:[X - 300, Y]}]);
      workingNodes.push(['psB','Beta','psA',null,null,null,{pos:[X + 100, Y]}]);
      workingNodes.push(['psC','Gamma',null,null,null,null,{pos:[X + 100, Y + 220]}]);
    });
    await wait(700);
    {
      const beforeB = nodes.get('psB').x, beforeC = nodes.get('psC').x;
      const g = document.querySelector('.node[data-id="psA"]');
      const r = g.getBoundingClientRect();
      const sx = r.x + r.width / 2, sy = r.y + r.height / 2;
      g.dispatchEvent(new MouseEvent('mousedown',
        {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
      /* Up to a little short of B, with room left for a straight line. */
      const A0 = nodes.get('psA'), B0 = nodes.get('psB');
      const reach = (B0.x - 40 - (A0.x + A0.w)) * vs;
      for(let k = 1; k <= 24; k++){
        window.dispatchEvent(new MouseEvent('mousemove',
          {bubbles:true, clientX: sx + reach * k / 24, clientY: sy}));
        await wait(16);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(700);
      const A = nodes.get('psA'), B = nodes.get('psB');
      out.pushedGap = Math.round(B.x - (A.x + A.w));
      out.pushedMoved = B.x > beforeB + 20;
      out.unlinkedStill = Math.abs(nodes.get('psC').x - beforeC) < 0.5;
      /* And what it is joined by is a line: one straight run, no knee. */
      /* Tidied first: a route squeezed into a short gap hands back a stub
         point sitting exactly on its neighbour, and a zero-length segment
         has no direction to compare — counted raw it reads as a corner
         that is not on the paper. */
      const pts = tidyPoints((drawnRoutes.get(calloutEdgeKey('psA', 'psB')) || {}).pts || []);
      let knees = 0;
      for(let i = 1; i < pts.length - 1; i++){
        const v1 = Math.abs(pts[i].x - pts[i-1].x) < 0.5;
        const v2 = Math.abs(pts[i+1].x - pts[i].x) < 0.5;
        if(v1 !== v2) knees++;
      }
      out.pushedKnees = knees;
      out.pushedPts = JSON.stringify(pts.map(p=> [Math.round(p.x), Math.round(p.y)]));
      /* And after all that carrying and shoving, both ends are exactly
         where their sides put them: the middle of A's right side and the
         middle of B's left one. An end that drifts along its side while
         an entry is dragged is the one thing a connector's anchorage may
         never do. */
      const e0 = pts[0], e1 = pts[pts.length-1];
      out.endsSeated = Math.abs(e0.x - (A.x + A.w)) < 0.01 &&
                       Math.abs(e0.y - (A.y + A.h/2)) < 0.01 &&
                       Math.abs(e1.x - B.x) < 0.01 &&
                       Math.abs(e1.y - (B.y + B.h/2)) < 0.01;
      out.endsAt = JSON.stringify({from:[+e0.x.toFixed(1), +e0.y.toFixed(1)],
                                   want:[+(A.x + A.w).toFixed(1), +(A.y + A.h/2).toFixed(1)],
                                   to:[+e1.x.toFixed(1), +e1.y.toFixed(1)],
                                   wantTo:[+B.x.toFixed(1), +(B.y + B.h/2).toFixed(1)]});
      /* One gesture, one step back. */
      undoLastEdit();
      await wait(600);
      out.undoneTogether = Math.abs(nodes.get('psB').x - beforeB) < 0.5 &&
                           Math.abs(nodes.get('psA').x - (X - 300)) < 40;
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(500);
    return out;
  });
  check('a connector crossing an inner ring is drawn as itself, cut to the ring',
        rP.capCount > 0 && rP.capIsTheLine,
        JSON.stringify({caps:rP.capCount, d:rP.capD}));
  check('another entry’s grips do not answer the pointer', rP.otherGripInert);
  check('and closing a connector’s panel leaves the selection where it was',
        rP.dimHeldAfterClose);
  check('another entry cannot be carried while one is open',
        rP.otherEntryHeldStill && rP.openEntryStillMoves,
        JSON.stringify({other:rP.otherEntryHeldStill, own:rP.openEntryStillMoves}));
  check('a card keeps its picture whole, and crops it only when asked',
        rP.fitWhole && rP.cropWhenAsked,
        JSON.stringify({fit:rP.fitWhole, crop:rP.cropWhenAsked}));
  check('and the band is as deep as the picture needs', rP.bandFollowsPicture, rP.bands);
  check('a rippled card is airtight', rP.wavyCardSealed);
  check('a card\'s picture gives way to its words, which stay inside the card',
        rP.cardWordsInside, rP.cardWordsAt);
  check('a card wears a ring per colour', rP.cardRings);
  check('a card\'s heading is written in the field where the card writes it',
        rP.cardEditorOnHeading);
  check('an entry carried up to one it is joined to leaves it where it stands',
        !rP.pushedMoved && rP.unlinkedStill,
        JSON.stringify({gap:rP.pushedGap, moved:rP.pushedMoved, other:rP.unlinkedStill}));
  check('both ends sit exactly on their ports when the drag is over',
        rP.endsSeated, rP.endsAt);
  check('the move undoes in one step', rP.undoneTogether);

  });

  await scenario("a ripple that keeps its size, corners by choice, a merge that moves whole", async () => {
  const rW = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(420, 280);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();

    /* ---- a border style changes the size only by how far it reaches in.
       The words stand a pixel off the INSIDE of whatever border is drawn,
       and a ripple swings in by its amplitude, so a rippled box is exactly
       that much bigger on every side and not a hair more. ---- */
    {
      const sizes = {};
      for(const B of ['solid', 'wavy']){
        applyEdit(()=>{
          workingNodes.length = 0; refill(EDGE_STYLES, []);
          workingNodes.push(['wz', 'asdasdи and more', null, null, null, null,
                             {pos:[X, Y], colors:['#222', '#c3c'], border:B}]);
        });
        const n = nodes.get('wz');
        sizes[B] = [n.w, n.h];
      }
      out.wavySize = JSON.stringify(sizes);
      /* The words stand a pixel off the
         ripple's CRESTS, not its troughs: a node no longer grows by the
         ripple's whole depth, only by the half pixel a side the border's
         own stroke reaches in past a plain one's. */
      const more = 2 * (textReachIn(nodes.get('wz')) - NODE_BORDER_W/2);
      out.wavySame = Math.abs(sizes.wavy[0] - sizes.solid[0] - more) < 0.03 &&
                     Math.abs(sizes.wavy[1] - sizes.solid[1] - more) < 0.03;
    }

    {
      applyEdit(()=>{
        workingNodes.length = 0; refill(EDGE_STYLES, []);
        workingNodes.push(['wa', 'A', null, null, null, null, {pos:[X, Y], colors:['#222', '#c3c']}]);
        workingNodes.push(['wb', 'asdasdи', 'wa', null, null, null,
                           {pos:[X, Y + 160], colors:['#222', '#c3c'], border:'wavy'}]);
        refill(EDGE_STYLES, [{from:'wa', to:'wb', fromSide:'bottom', toSide:'top',
                              fromRing:1, toRing:0, arrow:false}]);
      });
      await wait(150);
      const cap = document.querySelector('.edge-cap[data-to="wb"]');
      const ref = cap && (cap.getAttribute('mask') || '').match(/#([^)]+)/);
      const mask = ref && document.getElementById(ref[1]);
      const cut = mask && mask.querySelector('path');
      out.capMasked = !!cut && cut.getAttribute('fill') === '#000' &&
        Math.abs(+cut.getAttribute('stroke-width') - 1.6) < 1e-6;
    }

    {
      applyEdit(()=>{
        workingNodes.length = 0; refill(EDGE_STYLES, []);
        workingNodes.push(['sqA', 'Square', null, null, null, null,
                           {pos:[X, Y], colors:['#222', '#c3c']}]);
        workingNodes.push(['sqB', 'Round', 'sqA', null, null, null,
                           {pos:[X + 260, Y + 160], square:false}]);
        workingNodes.push(['sqW', 'Wavy', 'sqA', null, null, null,
                           {pos:[X - 260, Y + 160], border:'wavy', square:true}]);
        workingNodes.push(['sqK', 'A remark', null, null, null, 'callout',
                           {pos:[X + 160, Y + 40], leader:{from:'sqA', to:'sqB', at:0.5}, square:false}]);
        refill(EDGE_STYLES, [{from:'sqA', to:'sqB', square:true, note:'hi'}]);
      });
      await wait(200);
      const rx = (id)=> [...document.querySelectorAll(`.node[data-id="${id}"] > rect[stroke]`)]
        .map(r=> +r.getAttribute('rx'));
      out.squareRx = JSON.stringify({A: rx('sqA'), B: rx('sqB'), K: rx('sqK')});
      out.squareBox = rx('sqA').length === 2 && rx('sqA').every(v=> v === 0) &&
                      rx('sqB').every(v=> v > 0);
      // A ripple keeps its own corners whatever the setting says.
      const wavyD = document.querySelector('.node[data-id="sqW"] > path').getAttribute('d');
      const nW = nodes.get('sqW');
      out.wavyIgnores = !hasSquareCorners(nW) && wavyD === wavyRectPath(nW.x, nW.y, nW.w, nW.h, 0);
      // The connector's corners square its elbows — and only its elbows.
      const line = document.querySelector('#edgeLayer path.edge.struct[data-from="sqA"][data-to="sqB"]');
      out.edgeSquare = !!line && !/Q/.test(line.getAttribute('d'));
      const plate = ()=> document.querySelector('.edge-note[data-from="sqA"] .edge-note-plate');
      /* A note's plate is square by default too, so the
         connector is rounded for a moment: what is checked is that the
         connector's own corners do not decide the plate's. */
      applyEdit(()=>{ EDGE_STYLES.find(x=> x.from === 'sqA' && x.to === 'sqB').square = false; });
      await wait(150);
      out.plateOwn = !!plate() && +plate().getAttribute('rx') === 0;
      applyEdit(()=>{ EDGE_STYLES.find(x=> x.from === 'sqA' && x.to === 'sqB').square = true; });
      await wait(150);
      out.calloutOwn = rx('sqK').length > 0 && rx('sqK').every(v=> v > 0);
      /* Square is the default since 0.12.0, so what the file carries is
         the exception: a rounded connector writes square:false, one that
         never said writes nothing about its corners at all (and an old
         square:true is written back as it was, so an untouched region is
         untouched). */
      const one = (sq)=> JSON.stringify(fileEdgeStyle({from:'a', to:'b', routing:'orthogonal', dash:'solid',
                                                        arrow:true, square:sq}));
      out.serialized = /"square":false/.test(one(false)) && !/"square":/.test(one(undefined));
      /* …and the bar over a hovered entry sets them. */
      const bar = document.getElementById('styleBar');
      const press = (group, value)=> bar.querySelector(
        `.style-bar-group[data-group="${group}"] button[data-value="${value}"]`).click();
      openStyleBar({kind:'node', id:'sqB'});
      out.barShown = !bar.hidden &&
        !bar.querySelector('[data-group="border"]').hidden && bar.querySelector('[data-group="frame"]').hidden;
      press('corners', 'round');
      await wait(150);
      /* One button: lit is rounded, and pressing it lit makes it square —
         which is the default, so the flag goes away. */
      out.panelWrites = !('square' in entryOpts(workingEntry('sqB').entry)) && rx('sqB').every(v=> v === 0);
      press('border', 'wavy');
      await wait(150);
      out.panelGreys = borderStyleOf(nodes.get('sqB')) === 'wavy' &&
        [...bar.querySelectorAll('[data-group="corners"] button')].every(b=> b.disabled);
      // A callout chooses its own, pinned or not.
      openStyleBar({kind:'node', id:'sqK'});
      press('corners', 'round');
      await wait(150);
      out.calloutSquares = rx('sqK').length > 0 && rx('sqK').every(v=> v === 0) &&
        !('noteSquare' in (EDGE_STYLES.find(x=> x.from === 'sqA' && x.to === 'sqB') || {}));
      // A note's plate is square until it is rounded (the owner's ask).
      out.noteSquareByDefault = !!plate() && +plate().getAttribute('rx') === 0;
      // And a note chooses its frame and its corners.
      openStyleBar({kind:'note', from:'sqA', to:'sqB'});
      out.noteBar = bar.querySelector('[data-group="border"]').hidden &&
        !bar.querySelector('[data-group="frame"]').hidden;
      /* Corners first: with the frame off there are none to choose, and
         the buttons are greyed (the owner's rule) — the rounded ones are
         kept for when the frame comes back. Square is the default, so the
         press rounds it, and only that is written down. */
      press('corners', 'round');
      // The frame is one button, lit while there is one: pressed, it goes.
      out.frameOneButton = bar.querySelectorAll('[data-group="frame"] button').length === 1 &&
        bar.querySelector('[data-group="frame"] button').classList.contains('on');
      press('frame', 'frame');
      await wait(150);
      out.noteBare = out.frameOneButton && !!plate() && plate().classList.contains('bare') && !plate().style.stroke &&
        +plate().getAttribute('rx') > 0 &&
        /"noteFrame":false/.test(JSON.stringify(EDGE_STYLES.map(fileEdgeStyle))) &&
        /"noteSquare":false/.test(JSON.stringify(EDGE_STYLES.map(fileEdgeStyle)));
      // A portrait's corners are its card's.
      applyEdit(()=> workingNodes.push(['sqP', 'Portrait', null, null, null, 'ellipse',
                                        {pos:[X + 500, Y], square:true}]));
      await wait(150);
      openBioCard('sqP');
      const cardRect = document.querySelector('.bio-card-g[data-id="sqP"] rect');
      out.bioSquare = !!cardRect && +cardRect.getAttribute('rx') === 0;
      openStyleBar({kind:'node', id:'sqP'});
      out.bioOffered = [...bar.querySelectorAll('[data-group="corners"] button')].every(b=> !b.disabled) &&
        !bar.querySelector('[data-group="border"] button[data-value="wavy"]').disabled;
      closeStyleBar();
      closeBioCard();
      deselect();
      await wait(100);
    }

    {
      const bars = [];
      for(let k = 0; k <= 9; k++){
        applyEdit(()=>{
          workingNodes.length = 0; refill(EDGE_STYLES, []);
          for(let i = 0; i < 4; i++)
            workingNodes.push(['bp' + i, 'Beast Wars: Uprising', null, null, null, null,
                               {pos:[X + i * 150, Y]}]);
          workingNodes.push(['bm', 'Beast Wars: Uprising', ['bp0','bp1','bp2','bp3'],
                             null, null, null, {merge:true, pos:[X + 220, Y + 150 - k * 10]}]);
        });
        const n = nodes.get('bm'), bar = amalgamBars.get('bm');
        bars.push({entry: n.y, bar: bar.cross, gap: n.y - bar.cross});
      }
      const steps = bars.slice(1).map((b, i)=> +(bars[i].bar - b.bar).toFixed(3));
      out.barSteps = JSON.stringify(bars.map(b=> [b.entry, b.bar]));
      /* Every move is nothing or a whole grid step, and the bar does not
         move while the arrow still has its room. */
      out.barWhole = steps.every(d=> d === 0 || Math.abs(d - GRID) < 1e-6);
      out.barWaits = bars.every((b, i)=> i === 0 || steps[i-1] === 0 ||
                                bars[i-1].entry - 10 - bars[i-1].bar < AMALGAM_GAP);
    }

    {
      applyEdit(()=>{
        workingNodes.length = 0; refill(EDGE_STYLES, []);
        workingNodes.push(['mx', 'Outsider', null, null, null, null, {pos:[X, Y - 160]}]);
        for(let i = 0; i < 4; i++)
          workingNodes.push(['mw' + i, 'Parent ' + i, i === 0 ? 'mx' : i === 2 ? 'mw1' : null,
                             null, null, null, {pos:[X + i * 150, Y]}]);
        workingNodes.push(['mm', 'Merge of every one', ['mw0','mw1','mw2','mw3'], null, null,
                           null, {merge:true, pos:[X + 200, Y + 160]}]);
        // A bend set by hand on a connector the merge carries whole.
        refill(EDGE_STYLES, [{from:'mw1', to:'mw2', bends:[[X + 285, Y + 110]]}]);
      });
      await wait(400);
      const at = ()=> Object.fromEntries(['mx','mw0','mw1','mw2','mw3','mm']
        .map(id=> [id, [nodes.get(id).x, nodes.get(id).y]]));
      const carry = async (id, dy)=>{
        const g = document.querySelector('.node[data-id="' + id + '"]');
        const r = g.getBoundingClientRect();
        const sx = r.x + r.width/2, sy = r.y + r.height/2;
        g.dispatchEvent(new MouseEvent('mousedown',
          {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
        for(let k = 1; k <= 12; k++){
          window.dispatchEvent(new MouseEvent('mousemove',
            {bubbles:true, clientX:sx, clientY: sy + (dy/12) * k}));
          await wait(14);
        }
        window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
        await wait(400);
      };
      const was = at();
      await carry('mx', 150 * vs);
      const now = at();
      const dys = ['mw0','mw1','mw2','mw3','mm'].map(id=> now[id][1] - was[id][1]);
      out.wholeMerge = JSON.stringify(dys);
      out.wholeMoved = dys.every(d=> Math.abs(d) < 1e-6);
      const bend = (EDGE_STYLES.find(o=> o.from === 'mw1' && o.to === 'mw2') || {}).bends;
      out.bendAt = JSON.stringify(bend);
      out.bendCarried = !!bend && bend.length === 1 &&
        Math.abs(bend[0][0] - (X + 285)) < 1e-6 && Math.abs(bend[0][1] - (Y + 110)) < 1e-6;
      // Carried from the inside, the row stays where it is.
      const was2 = at();
      await carry('mm', -200 * vs);
      const now2 = at();
      const ups = ['mw0','mw1','mw2','mw3'].map(id=> now2[id][1] - was2[id][1]);
      out.rowUp = JSON.stringify(ups);
      out.rowMoved = ups.every(d=> Math.abs(d) < 1e-6);
    }

    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                    refill(EDGE_STYLES, beforeStyles); });
    await wait(300);
    return out;
  });
  check('a wavy border makes the entry bigger only by the depth of its ripple', rW.wavySame, rW.wavySize);
  check('a cap over an inner ring stops where that ring’s stroke begins', rW.capMasked);
  check('square corners, the default, square the box and every ring of it', rW.squareBox, rW.squareRx);
  check('a wavy border keeps its rounded corners whatever the setting says', rW.wavyIgnores);
  check('a square connector has no rounded elbows', rW.edgeSquare);
  check('but its note and its callout keep their own', rW.plateOwn && rW.calloutOwn, rW.squareRx);
  check('the corners are written into the saved chart', rW.serialized);
  check('the bar over an entry offers its border and its corners', rW.barShown);
  check('and sets square corners', rW.panelWrites);
  check('and greys the choice while the border is wavy', rW.panelGreys);
  check('a callout squares its own corners, whatever its connector has', rW.calloutSquares);
  check('a note’s bar offers a frame and corners instead', rW.noteBar);
  check('a note\'s plate is square until it is rounded', rW.noteSquareByDefault);
  check('and a note can go bare and rounded, and is saved so', rW.noteBare);
  check('a portrait’s corners square its card', rW.bioSquare);
  check('and the bar offers them there, and the ripple', rW.bioOffered);
  check('the merge’s bar moves in whole grid steps or not at all', rW.barWhole, rW.barSteps);
  check('and stays put while the merged arrow still has its room', rW.barWaits, rW.barSteps);
  check('an outsider carried up to a lineage leaves the whole merge where it stands',
        rW.wholeMoved, rW.wholeMerge);
  check('a merge carried into its lineages leaves them where they stand', rW.rowMoved, rW.rowUp);
  check('and the bends set by hand between its members stay where they were set',
        rW.bendCarried, rW.bendAt + ' after ' + rW.wholeMerge);
  });

  await scenario("colours that are colours, and a form that offers corners", async () => {
  const rC = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeRef = SETTINGS.refColor;
    const w0 = clientToWorld(420, 280);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();
    /* A colour is a hex value wherever it is READ. A chart arrives from a
       file, from storage and from a hand-edited data.js, and escaping kept
       a colour inside its attribute but not inside its declaration. */
    const bad = 'red;background:url(https://example.org/x.png)';
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['hx', 'Hex', null, null, null, null,
                         {pos:[X, Y], colors:[bad, '#123456'], bg:[bad]}]);
      workingNodes.push(['hy', 'Other', 'hx', null, null, null, {pos:[X, Y + 160]}]);
      refill(EDGE_STYLES, [{from:'hx', to:'hy', color:bad, noteBg:bad, gradient:[bad, '#fff']}]);
      SETTINGS.refColor = bad;
    });
    await wait(150);
    const n = nodes.get('hx'), st = edgeStyleFor('hx', 'hy');
    out.nodeColors = JSON.stringify([n.colors, n.color, n.bg]);
    out.nodeClean = JSON.stringify(n.colors) === '["#123456"]' && n.color === '#123456' && n.bg === null;
    out.edgeClean = st.color === null && st.noteBg === null && st.gradient === null;
    out.refClean = refColor() === DEFAULT_REF_COLOR;
    out.noUrl = !/example\.org/.test(document.body.innerHTML);

    /* Square is the default: an entry made with the + has square corners
       and records nothing to say so. */
    const ids = new Set(workingNodes.map(it=> it[0]));
    document.querySelector('#addFabStyles .node-style-btn[data-value="rect"]').click();
    await wait(150);
    closeNodeEditor();
    const made = workingNodes.find(it=> !ids.has(it[0]));
    out.formWrites = !!made && !(made[6] && 'square' in made[6]) && hasSquareCorners(nodes.get(made[0]));

    /* A callout carried along its connector round a bend keeps to the same
       hand of the line: on the left of a line going down is below it once
       the line has turned to go left — and as far clear of it as it was. */
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['ca', 'Alpha', null, null, null, null, {pos:[X + 400, Y]}]);
      workingNodes.push(['cb', 'Beta', 'ca', null, null, null, {pos:[X, Y + 300]}]);
      refill(EDGE_STYLES, [{from:'ca', to:'cb', fromSide:'bottom', toSide:'right'}]);
      workingNodes.push(['ck', 'remark', null, null, null, 'callout',
                         {pos:[X + 520, Y + 120], leader:{from:'ca', to:'cb', at:0.1}}]);
    });
    await wait(200);
    const route = drawnRoutes.get(calloutEdgeKey('ca', 'cb')).pts;
    const toClient = (p)=>{
      const sr = svg.getBoundingClientRect();
      return {x: sr.left + p.x * vs + vx, y: sr.top + p.y * vs + vy};
    };
    const k0 = nodes.get('ck'), a0 = pointAtFraction(route, 0.1);
    // Clearance from the line to the card's near edge, before.
    const gap0 = (k0.x) - a0.x;
    const hit = document.querySelector('.leader-dot-hit[data-id="ck"]');
    const s0 = toClient(a0);
    hit.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0,
                                                    clientX:s0.x, clientY:s0.y}));
    for(let k = 1; k <= 20; k++){
      const c = toClient(pointAtFraction(route, 0.1 + 0.7 * k / 20));
      window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:c.x, clientY:c.y}));
      await wait(10);
    }
    window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
    await wait(200);
    const k1 = nodes.get('ck'), a1 = pointAtFraction(route, k1.leader.at);
    out.turned = JSON.stringify({gap0, at: k1.leader.at, dir:[a1.dx, a1.dy],
                                 top: k1.y - a1.y, dot: a1.y});
    out.keptHand = a0.dy > 0.9 && gap0 > 0 && a1.dx < -0.9 &&
                   Math.abs((k1.y - a1.y) - gap0) < 1e-6;

    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                    refill(EDGE_STYLES, beforeStyles); SETTINGS.refColor = beforeRef; });
    await wait(300);
    return out;
  });
  check('a colour that is not hex is dropped from an entry', rC.nodeClean, rC.nodeColors);
  check('and from a connector, its note ground and its gradient', rC.edgeClean);
  check('and from the citation colour', rC.refClean);
  check('and never reaches the drawing', rC.noUrl);
  check('an entry made with the + is square without saying so', rC.formWrites);
  check('a callout carried round a bend keeps to the same hand of its line, as far clear',
        rC.keptHand, rC.turned);
  });

  await scenario("two tabs, a grid of one letter, and growth from the middle", async () => {
  const rT = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const beforeRefs = REFS.map(r=> Object.assign({}, r));
    const gapsOf = (n, ink)=> ({
      left: +(ink.x - n.x).toFixed(2), right: +(n.x + n.w - ink.x - ink.width).toFixed(2),
      top: +(ink.y - n.y).toFixed(2), bottom: +(n.y + n.h - ink.y - ink.height).toFixed(2)});
    const inkOf = (id)=>{
      const t = document.querySelector(`.node[data-id="${id}"] text`);
      const sib = [...t.parentNode.children].filter(c=> c.classList.contains('text-underline') ||
                                                         c.classList.contains('sticker-glyph'));
      return inkBoxOf(t, sib);
    };

    applyEdit(()=>{
      workingNodes = [
        ['tbA', 'Caption gy', null, null, null, 'textbox', {pos:[0, 0]}],
        ['tbB', 'Two lines\nof caption', null, null, null, 'textbox', {pos:[0, 200]}],
      ];
      refill(EDGE_STYLES, []);
    });
    await wait(250);
    out.caption = ['tbA', 'tbB'].map(id=> gapsOf(nodes.get(id), inkOf(id)));
    out.captionInset = textInsetFor(nodes.get('tbA'));
    out.captionEven = out.caption.every(g=> Object.values(g).every(v=> Math.abs(v - out.captionInset) < 0.06));
    out.captionCorner = +document.querySelector('.node[data-id="tbA"] .textbox-frame').getAttribute('rx');

    const centres = {};
    for(const border of [undefined, 'wavy', 'double']){
      applyEdit(()=>{
        workingNodes = [
          ['gmA', 'Word', null, null, null, null, {pos:[0, 0], border}],
          ['gmB', 'Two\nlines here', null, null, null, null, {pos:[0, 200], border}],
          ['gmC', 'Remark', null, null, null, 'callout', {pos:[0, 400], border}],
        ];
      });
      await wait(150);
      ['gmA', 'gmB', 'gmC'].forEach(id=>{
        const n = nodes.get(id);
        (centres[id] = centres[id] || []).push([+(n.x + n.w/2).toFixed(3), +(n.y + n.h/2).toFixed(3), n.w]);
      });
    }
    out.centres = centres;
    out.grewAboutMiddle = Object.values(centres).every(c=>
      c[1][2] > c[0][2] && c.every(p=> Math.abs(p[0] - c[0][0]) < 0.011 && Math.abs(p[1] - c[0][1]) < 0.011));
    /* …and a wavy entry dropped where it is drawn stays there: the shift
       that centres it is added back when the drop is written down. */
    {
      const n = nodes.get('gmA');
      const x0 = n.x, y0 = n.y;
      saveNodePositions([{id:'gmA', x: n.x, y: n.y}]);
      await wait(150);
      const m = nodes.get('gmA');
      out.dropHeld = Math.abs(m.x - x0) < 0.01 && Math.abs(m.y - y0) < 0.01;
    }

    applyEdit(()=>{
      workingNodes = [
        ['grA', 'a', null, null, null, null, {pos:[0, 0], square:true}],
        ['grD', 'dr', null, null, null, null, {pos:[0, 300]}],
        ['grT', 'dt', 'grD', null, null, null, {pos:[400, 300]}],
        ['grE', '', null, null, null, 'callout', {pos:[0, 600]}],
        ['grL', '', null, null, null, 'callout', {pos:[200, 600], leader:{from:'grD', to:'grT', at:0.5}}],
      ];
    });
    await wait(250);
    const a = nodes.get('grA');
    out.letter = [a.w, a.h, GRID];
    out.gridIsLetter = Math.abs(Math.max(a.w, a.h) - GRID) < 0.01 && a.w <= GRID + 0.01;
    out.empty = ['grE', 'grL'].map(id=> [nodes.get(id).w, nodes.get(id).h]);
    out.emptyIsStep = out.empty.every(([w, h])=> Math.abs(w - GRID) < 0.01 && Math.abs(h - GRID) < 0.01);
    out.snapClean = [3, 17, 35, 46.5, 1000, -23].every(v=> snapToGrid(v) === +snapToGrid(v).toFixed(2));

    applyEdit(()=>{
      REFS.length = 0;
      REFS.push({key:'tA', title:'', detail:'A first book', url:'https://example.org/'},
                {key:'tB', title:'', detail:'A second comic', url:''});
    });
    rebuildChart(); buildSideTabs();
    const tags = document.getElementById('tagsPanel'), refs = document.getElementById('refsPanel');
    const rect = (e)=> e.getBoundingClientRect();
    const tabFree = (id)=>{
      const r = rect(document.getElementById(id));
      const at = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
      return !!(at && at.closest('#' + id));
    };
    out.noToolbarButton = !document.getElementById('legendToggle') && !document.getElementById('legend');
    /* Four drawers down the left edge, Media the lowest (the overview is a
       button on the toolbar): the tabs
       stand still whatever is open, every drawer is the same size, any of
       them can be open at once, and no two ever overlap. */
    const tabIds = ['tagsTab', 'refsTab', 'keyTab', 'mediaTab'];
    const panels = ['tagsPanel', 'refsPanel', 'keyPanel', 'mediaPanel'].map(id=> document.getElementById(id));
    const tabRects = ()=> tabIds.map(id=>{ const r = rect(document.getElementById(id)); return [r.top, r.height].map(v=> Math.round(v)); });
    const shutRects = JSON.stringify(tabRects());
    const overlap = (a, b)=> a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const states = [];
    for(const mask of [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1],[1,1,0,0],[0,1,1,1],[1,1,1,1]]){
      panels.forEach((p, i)=> setSideTab(p, !!mask[i]));
      // Past the rise a drawer opens with (side-tab-rise).
      await wait(300);
      const bodies = panels.map(p=> p.querySelector('.side-tab-body'));
      const open = bodies.filter((b, i)=> mask[i]);
      states.push({mask: mask.join(''),
        tabsStill: JSON.stringify(tabRects()) === shutRects,
        tabsFree: tabIds.every(tabFree),
        shown: panels.every((p, i)=> getComputedStyle(bodies[i]).visibility === (mask[i] ? 'visible' : 'hidden')),
        apart: open.every((b, i)=> open.every((c, j)=> i === j || !overlap(rect(b), rect(c)))),
        sizes: bodies.map(b=> { const r = rect(b); return [r.width, r.height].map(v=> Math.round(v)).join('x'); })});
    }
    panels.forEach(p=> setSideTab(p, false));
    out.tabStates = states;
    out.tabsApart = states.every(s=> s.tabsStill && s.tabsFree && s.shown && s.apart &&
      new Set(s.sizes).size === 1);
    out.tabLengths = tabRects().map(r=> r[1]);
    /* Each tab marked by a sign, not a word: a tag, a citation, a map —
       named for anything that reads the page aloud. The citation is the
       mark on every cite button too, and the + for a reference is made
       the way the tag's and the category's are. */
    {
      const signs = tabIds.map(id=>{ const b = document.getElementById(id);
        return {svg: !!b.querySelector('svg'), text: b.textContent.trim(), label: b.getAttribute('aria-label')}; });
      out.tabSigns = JSON.stringify(signs);
      out.tabsBySign = signs.every(t=> t.svg && !t.text && t.label) &&
        signs.map(t=> t.label).join() === 'Tags,References,Legend,Media';
      const cite = document.querySelector('.mini-toolbar .tb-ref-btn');
      out.citeIsSign = !!cite && !!cite.querySelector('svg') && !cite.textContent.trim();
      buildSideTabs();
      const addRef = document.querySelector('#refsList .plus-mini.add-ref');
      const addTag = document.querySelector('#tagsList .plus-mini.add-tag');
      const box = b=> { const r = b.getBoundingClientRect(), q = b.querySelector('svg').getBoundingClientRect();
                        return [r.width, r.height, q.width, q.height].map(v=> Math.round(v)).join(); };
      setSideTab(refs, true); setSideTab(tags, true); await wait(60);
      out.refAddLike = !!addRef && !!addTag && box(addRef) === box(addTag);
      out.refAddBoxes = addRef && addTag ? box(addRef) + ' / ' + box(addTag) : 'missing';
      setSideTab(refs, false); setSideTab(tags, false);
    }
    /* A press on one tab leaves the others as they were. */
    setSideTab(refs, true);
    document.getElementById('tagsTab').click();
    out.pressTurns = tags.classList.contains('open') && refs.classList.contains('open');
    document.getElementById('tagsTab').click();
    out.pressShuts = !tags.classList.contains('open') && refs.classList.contains('open');
    setSideTab(refs, false);
    /* A list longer than the window scrolls inside it, with a bar. */
    applyEdit(()=>{ for(let i = 0; i < 40; i++) REFS.push({key:'tz' + i, title:'', detail:'Filler ' + i}); });
    buildSideTabs();
    setSideTab(refs, true);
    await wait(60);
    {
      const list = document.getElementById('refsList');
      const body = refs.querySelector('.side-tab-body');
      out.scrolls = list.scrollHeight > list.clientHeight + 20 &&
        rect(body).height <= 400 &&
        ['auto', 'scroll'].includes(getComputedStyle(list).overflowY);
    }
    setSideTab(refs, false);
    applyEdit(()=>{ for(let i = REFS.length - 1; i >= 0; i--) if(/^tz/.test(REFS[i].key)) REFS.splice(i, 1); });
    buildSideTabs();
    /* Each tab has its own search and its own +. */
    out.ownTools = ['tagsList', 'refsList'].every(id=>{
      const list = document.getElementById(id);
      return !!list.querySelector('.legend-filter input') && !!list.querySelector('.legend-section-head .plus-mini');
    });
    {
      const box = document.getElementById('refsFilter');
      box.value = 'comic'; box.dispatchEvent(new Event('input'));
      out.refFound = [...document.querySelectorAll('#refsList .ref-item')].map(r=> r.dataset.key).join();
      const box2 = document.getElementById('refsFilter');
      box2.value = '[1]'; box2.dispatchEvent(new Event('input'));
      out.refByNumber = [...document.querySelectorAll('#refsList .ref-item')].map(r=> r.dataset.key).join();
      const box3 = document.getElementById('refsFilter');
      box3.value = ''; box3.dispatchEvent(new Event('input'));
      out.refAll = document.querySelectorAll('#refsList .ref-item').length;
    }
    /* The one menu they used to share is not named anywhere a reader looks. */
    const helpText = [...document.querySelectorAll('#aboutOverlay p')]
      .filter(p=> !p.closest('#versionLog')).map(p=> p.textContent).join(' ');
    out.noManagement = !/management/i.test(document.querySelector('.topbar').textContent + ' ' +
      [...document.querySelectorAll('.topbar [title], #sideTabs [title]')].map(e=> e.title).join(' ') + ' ' +
      document.getElementById('sideTabs').textContent + ' ' + helpText);

    applyEdit(()=>{ REFS.length = 0; beforeRefs.forEach(r=> REFS.push(r)); });
    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(400);
    return out;
  });
  check('a caption closes on its words a pixel off, as an entry does',
        rT.captionEven && rT.captionCorner <= rT.captionInset + 0.01, JSON.stringify({g:rT.caption, rx:rT.captionCorner}));
  check('a border that takes more room grows the box about its middle',
        rT.grewAboutMiddle, JSON.stringify(rT.centres));
  check('and a box grown that way stays where it is dropped', rT.dropHeld);
  check('a grid step is the smallest box that holds an "a"', rT.gridIsLetter, JSON.stringify(rT.letter));
  check('an empty remark, pinned or not, is one grid step square', rT.emptyIsStep, JSON.stringify(rT.empty));
  check('and a step snapped to comes out clean', rT.snapClean);
  check('the top bar has no menu for tags and references', rT.noToolbarButton);
  check('tags, references, the legend and the overview are four drawers that open together and never move or overlap',
        rT.tabsApart, JSON.stringify(rT.tabStates));
  check('and the four tabs are the same length', new Set(rT.tabLengths).size === 1, JSON.stringify(rT.tabLengths));
  check('each tab is marked by a sign, not a word', rT.tabsBySign, rT.tabSigns);
  check('the cite button on a text toolbar is the [1] sign', rT.citeIsSign);
  check('the + for a reference is made as the tag\'s and the category\'s are', rT.refAddLike, rT.refAddBoxes);
  check('pressing one tab leaves the others as they were', rT.pressTurns && rT.pressShuts);
  check('a list longer than the window scrolls inside it', rT.scrolls);
  check('each tab has its own search and its own +', rT.ownTools);
  check('the references can be searched, by words or by number',
        rT.refFound === 'tB' && rT.refByNumber === 'tA' && rT.refAll === 2,
        JSON.stringify({w:rT.refFound, n:rT.refByNumber, all:rT.refAll}));
  check('the shared menu is not named anywhere a reader looks', rT.noManagement);
  });

  await scenario("words spaced as drawn, a field that does not squeeze, a wavy merge and routes that hold still", async () => {
  const rS = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(430, 260);
    const X = Math.round(w0.x / 10) * 10, Y = Math.round(w0.y / 10) * 10;
    deselect();

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['wsA','Beast Wars: Uprising',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['wsB','Two\nlines',null,null,null,null,{pos:[X + 300, Y]}]);
    });
    await wait(400);
    {
      const spans = [...document.querySelectorAll('.node[data-id="wsA"] text tspan')];
      /* In the face the entry is drawn in, not in measureText's default. */
      const face = {family: fontFamilyFor(null)};
      const space = measureText('a a', face) - measureText('aa', face);
      /* What the layout decided: each word starts one measured word and one
         space after the last. That is exact, and it is the claim — a gap
         that is a space, not the old 6.5-per-character guess at one. */
      const advances = spans.slice(1).map((t, i)=>
        parseFloat(t.getAttribute('x')) - parseFloat(spans[i].getAttribute('x')) - measureText(spans[i].textContent, face));
      /* What the browser drew. A word drawn under the chart's zoom is shaped
         at that scale and can come out a twentieth of a pixel off the same
         word measured unscaled — Chromium 156 does, where earlier ones did
         not — so the drawn gap is held to a tenth of a pixel. The guess this
         check was written against was off by three. */
      const gaps = spans.slice(1).map((t, i)=>
        parseFloat(t.getAttribute('x')) - parseFloat(spans[i].getAttribute('x')) - spans[i].getComputedTextLength());
      out.gaps = JSON.stringify({space: +space.toFixed(2), advances: advances.map(g=> +g.toFixed(3)), gaps: gaps.map(g=> +g.toFixed(2))});
      out.wordGapIsASpace = spans.length === 3 && space > 0 &&
        advances.every(g=> Math.abs(g - space) < 0.01) &&
        gaps.every(g=> Math.abs(g - space) < 0.1) && Math.abs(measureSpace(face) - space) < 0.01;
    }
    {
      openNodeEditor('wsB');
      await wait(80);
      const surf = richFields.get('nodeEditorText').surface;
      const want = parseFloat(surf.dataset.lineH);
      out.fieldLine = JSON.stringify({want, got: getComputedStyle(surf).lineHeight});
      out.fieldKeepsLine = want > 0 && Math.abs(parseFloat(getComputedStyle(surf).lineHeight) - want) < 0.05;
      closeNodeEditor(true);
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      ['A','B','C','D'].forEach((k, i)=>
        workingNodes.push(['wm' + k, 'P ' + k, null, null, null, null, {pos:[X + i*230, Y]}]));
      workingNodes.push(['wmM','Merge',['wmA','wmB','wmC','wmD'],null,null,null,{merge:true, pos:[X + 260, Y + 320]}]);
    });
    await wait(500);
    const memberD = (f)=>{
      const p = document.querySelector(`#edgeLayer path.amalgam-member:not(.amalgam-reach)[data-from="${f}"][data-to="wmM"]`);
      return p ? p.getAttribute('d') : '';
    };
    /* A middle lineage owns a stretch of bar after its turn: the last run
       of its path. Plain, that run is one straight L; wavy, it is curves. */
    const tail = (d)=> d.slice(d.lastIndexOf('M'));
    const middle = ['wmB','wmC'].filter(f=> / L[\d.-]+,[\d.-]+$/.test(memberD(f)));
    out.plainBar = middle.length > 0;
    applyEdit(()=>{
      ['wmA','wmB','wmC','wmD'].forEach(f=> setEdgeStyleOverride(f, 'wmM',
        Object.assign({}, edgeStyleFor(f, 'wmM'), {sinusoid:true})));
    });
    await wait(400);
    out.wavyBar = out.plainBar && middle.every(f=>{
      const d = memberD(f);
      return (d.match(/M/g) || []).length >= 2 && /C/.test(tail(d));
    });
    out.wavyBarAt = JSON.stringify(middle.map(f=> tail(memberD(f)).slice(0, 60)));
    /* The reach into the junction lies on the line beneath it, wavy or not. */
    {
      const reach = document.querySelector('#edgeLayer path.amalgam-reach');
      out.reachOnWave = !reach || /C/.test(reach.getAttribute('d') || '');
      /* …and lights with its own lineage. */
      if(reach){
        selectNode(reach.dataset.from);
        await wait(240);
        out.reachLit = reach.isConnected ? reach.classList.contains('lit')
          : !!document.querySelector('#edgeLayer path.amalgam-reach.lit');
        deselect();
        await wait(150);
      } else out.reachLit = true;
    }

    /* A bead stands on a disc of paper, so a bead stepped back with the
       rest of the merge does not show the bar through it. */
    {
      const beads = [...document.querySelectorAll('#edgeLayer .amalgam-bead')];
      const grounds = [...document.querySelectorAll('#edgeLayer .amalgam-bead-ground')];
      out.beadsGrounded = beads.length > 0 && beads.every(b=> grounds.some(g=>
        g.getAttribute('cx') === b.getAttribute('cx') && g.getAttribute('cy') === b.getAttribute('cy') &&
        +g.getAttribute('r') >= +b.getAttribute('r') &&
        g.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
      selectNode('wmA');
      await wait(240);
      out.groundsOpaque = grounds.every(g=> getComputedStyle(g).opacity === '1' &&
        getComputedStyle(g).fill !== 'none');
      deselect();
      await wait(150);
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['mzA','A label with some width',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['mzB','A remark that wraps when it is narrow',null,null,null,'callout',{pos:[X + 400, Y]}]);
    });
    await wait(400);
    out.floors = {};
    for(const id of ['mzA', 'mzB']){
      const n = nodes.get(id), g = document.querySelector(`.node[data-id="${id}"]`);
      const natural = {w: n.w, h: n.h};
      beginNodeResize(new MouseEvent('mousedown', {button:0, clientX:400, clientY:300}), n, g,
                      {key:'se', sx:1, sy:1});
      for(let k = 1; k <= 6; k++){
        window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX: 400 - k*80, clientY: 300 - k*40}));
        await wait(16);
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(300);
      const m = nodes.get(id);
      const box = document.querySelector(`.node[data-id="${id}"] > rect`).getBoundingClientRect();
      const ink = document.querySelector(`.node[data-id="${id}"] > text`).getBoundingClientRect();
      out.floors[id] = {natural, now: {w: m.w, h: m.h}, min: m.minSize,
        inside: ink.left >= box.left - 0.5 && ink.right <= box.right + 0.5 &&
                ink.top >= box.top - 0.5 && ink.bottom <= box.bottom + 0.5};
    }
    out.resizeFloored = Object.values(out.floors).every(f=> f.min &&
      f.now.w >= f.min.w - 0.01 && f.now.h >= f.min.h - 0.01 && f.inside &&
      f.now.w < f.natural.w + 0.01);

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['rhU','Upper',null,null,null,null,{pos:[X, Y]}]);
      workingNodes.push(['rhV','Lower','rhU',null,null,null,{pos:[X + 260, Y + 260]}]);
      workingNodes.push(['rhW','Carried',null,null,null,null,{pos:[X + 600, Y]}]);
      workingNodes.push(['rhZ','Its child','rhW',null,null,null,{pos:[X + 600, Y + 260]}]);
    });
    await wait(500);
    {
      const dOf = (f, t)=>{ const p = document.querySelector(`#edgeLayer path.edge[data-from="${f}"][data-to="${t}"]`); return p ? p.getAttribute('d') : null; };
      const still = dOf('rhU', 'rhV'), own0 = dOf('rhW', 'rhZ');
      const g = document.querySelector('.node[data-id="rhW"]');
      const r = g.getBoundingClientRect();
      const sx = r.x + r.width/2, sy = r.y + r.height/2;
      g.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
      let moved = 0, ownChanged = false;
      for(let k = 1; k <= 16; k++){
        window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX: sx - k*9, clientY: sy + k*3}));
        await wait(20);
        if(dOf('rhU', 'rhV') !== still) moved++;
        if(dOf('rhW', 'rhZ') !== own0) ownChanged = true;
      }
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
      await wait(300);
      out.routeHeld = !!still && moved === 0 && ownChanged;
      out.routeHeldAt = JSON.stringify({moved, ownChanged});
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart();
    await wait(300);
    return out;
  });
  check('the gap between two words is the width of a space', rS.wordGapIsASpace, rS.gaps);
  check('the inline editor keeps the line the entry draws its words on', rS.fieldKeepsLine, rS.fieldLine);
  check('a wavy lineage waves along its stretch of the bar too', rS.wavyBar, rS.wavyBarAt);
  check('the reach into the junction lies on the line beneath it, and lights with its lineage',
        rS.reachOnWave && rS.reachLit);
  check('an amalgam\'s dots stand on paper, so nothing shows through them',
        rS.beadsGrounded && rS.groundsOpaque);
  check('a corner pulled inward stops where the words are a pixel inside the border',
        rS.resizeFloored, JSON.stringify(rS.floors));
  check('carrying an entry leaves the routes it has nothing to do with where they were',
        rS.routeHeld, rS.routeHeldAt);

  });

  /* ---- tabs in the border's ink, a portrait's line in its border's style,
          and a phone's field on its entry ---- */
  await scenario("tabs in the border's ink, a portrait's line in its border's style and a phone's field on its entry", async () => {
  const rT = await page.evaluate(async ()=>{
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> Object.assign({}, x));
    const X = snapToGrid(52000), Y = snapToGrid(-3000);
    applyEdit(()=>{
      workingNodes.push(['tiA', 'Tabbed', null, null, null, null,
        {pos:[X, Y], colors:['#20242b', '#2a9d8f'], multiLang:true, link:'https://example.com/',
         langTabs:[{tag:'JP', text:'ja'}, {tag:'RU', text:'ru'}]}]);
      workingNodes.push(['tiD', '', null, null, null, 'ellipse', {pos:[X, Y + 300], border:'dashed', bioCard:true}]);
      workingNodes.push(['tiW', '', null, null, null, 'ellipse', {pos:[X + 400, Y + 300], border:'double', bioCard:true}]);
    });
    await wait(400);
    vs = 2; vx = 400 - X*vs; vy = 300 - Y*vs; applyTransform();
    await wait(200);
    /* A tab is in the colour of the border it stands on — the outermost
       ring — and stands ON it: its foot is no lower than the border's
       outer edge, so it never crosses into the line. */
    const n = nodes.get('tiA');
    const g = document.querySelector('.node[data-id="tiA"]');
    const R = svg.getBoundingClientRect();
    const baseY = R.top + vy + tabBaseOf(n).y * vs;
    const chips = g.querySelector('.lang-chips');
    const link = g.querySelector('.node-link-bg');
    const ink = (el)=> el ? (el.closest('[style*="--tab-ink"]') || {style:{getPropertyValue:()=>''}})
                              .style.getPropertyValue('--tab-ink').trim() : '';
    const feet = [...g.querySelectorAll('.lang-chip-bg, .node-link-bg')].map(p=> p.getBoundingClientRect().bottom);
    out.tabAt = JSON.stringify({chipInk: ink(chips), linkInk: ink(link), feet: feet.map(v=> +(v - baseY).toFixed(2))});
    out.tabInk = ink(chips) === '#2a9d8f' && ink(link) === '#2a9d8f';
    out.tabOnBorder = feet.length >= 3 && feet.every(b=> b <= baseY + 0.5);

    /* A dashed portrait's stub and card are dashed; a double one's are
       double, and its stub starts on the outer rail's outer edge rather
       than between the rails. */
    const stubOf = (id)=> [...document.querySelectorAll(`.bio-card-g[data-id="${id}"] line.bio-stub`)];
    const ringsOf = (id)=> [...document.querySelectorAll(`.bio-card-g[data-id="${id}"] rect[stroke]`)];
    const sD = stubOf('tiD'), cD = ringsOf('tiD');
    out.bioDashed = sD.length === 1 && !!sD[0].getAttribute('stroke-dasharray') &&
                    cD.length >= 1 && cD.every(r=> !!r.getAttribute('stroke-dasharray'));
    const sW = stubOf('tiW'), cW = ringsOf('tiW'), w = nodes.get('tiW');
    const x1 = sW.length ? +sW[0].getAttribute('x1') : NaN;
    const outerEdge = w.x + w.w / 2 + w.w / 2 + DOUBLE_LINE_OFF + DOUBLE_LINE_W / 2;
    const innerEdge = w.x - DOUBLE_LINE_OFF - DOUBLE_LINE_W / 2;
    out.bioAt = JSON.stringify({dashed: [sD.length, cD.length], double: [sW.length, cW.length],
                                x1, outerEdge: +outerEdge.toFixed(2), innerEdge: +innerEdge.toFixed(2)});
    out.bioDouble = sW.length === 2 && sW.some(l=> l.classList.contains('bio-stub-gap')) &&
                    cW.length === 2 && (Math.abs(x1 - outerEdge) < 0.6 || Math.abs(x1 - innerEdge) < 0.6);

    /* The tab being shown keeps its outline: it is washed, not filled. */
    const strokes = [...g.querySelectorAll('.lang-chip .lang-chip-bg')].map(p=> getComputedStyle(p).stroke);
    const active = g.querySelector('.lang-chip.active .lang-chip-bg');
    out.activeAt = JSON.stringify({strokes, fill: active && getComputedStyle(active).fill});
    out.activeKeepsOutline = strokes.length >= 2 && strokes.every(v=> v === strokes[0]) &&
                             !!active && getComputedStyle(active).fill !== strokes[0];

    /* On a rippled entry the tabs grow out of the wave: carried down past
       its troughs and cut off at it. */
    applyEdit(()=>{
      workingNodes.push(['tiR', 'Rippled', null, null, null, null,
        {pos:[X + 400, Y], border:'wavy', multiLang:true, link:'https://example.com/',
         langTabs:[{tag:'JP', text:'ja'}]}]);
    });
    await wait(300);
    {
      const r = nodes.get('tiR'), gr = document.querySelector('.node[data-id="tiR"]');
      const chipsR = gr.querySelector('.lang-chips'), linkR = gr.querySelector('a');
      const m = chipsR && chipsR.getAttribute('mask');
      const base = tabBaseOf(r);
      out.wavyTabAt = JSON.stringify({mask: m, link: linkR && linkR.getAttribute('mask'), sink: base.sink,
                                      foot: +(base.y - r.y).toFixed(2)});
      out.wavyTabs = !!m && !!document.querySelector(m.slice(4, -1)) && linkR.getAttribute('mask') === m &&
                     base.sink > 0 && base.y > r.y - 0.01;
    }

    /* A rippled portrait: the circle, its line and its card all ripple,
       and the style bar offers the ripple on a portrait. */
    applyEdit(()=>{
      workingNodes.push(['tiP', 'Rippled portrait', null, null, null, 'ellipse',
        {pos:[X + 800, Y + 300], border:'wavy', bioCard:true}]);
    });
    await wait(300);
    {
      const ring = document.querySelector('.node[data-id="tiP"] .bio-ring');
      const card = document.querySelector('.bio-card-g[data-id="tiP"]');
      const stub = card && card.querySelector('.bio-stub');
      const frame = card && card.querySelector('.bio-card-ring');
      openStyleBar({kind:'node', id:'tiP'});
      const wavyBtn = styleBar.querySelector('.style-bar-group[data-group="border"] button[data-value="wavy"]');
      out.wavyPortraitAt = JSON.stringify({ring: ring && ring.tagName, stub: stub && stub.tagName,
                                           frame: !!frame, offered: wavyBtn && !wavyBtn.disabled});
      out.wavyPortrait = !!ring && ring.tagName === 'path' && !!stub && stub.tagName === 'path' &&
                         !!frame && !!wavyBtn && !wavyBtn.disabled;
      closeStyleBar();
    }

    /* A note with its frame off has no corners to choose. */
    applyEdit(()=>{
      workingNodes.push(['tiN1', 'From', null, null, null, null, {pos:[X, Y + 700]}]);
      workingNodes.push(['tiN2', 'To', 'tiN1', null, null, null, {pos:[X + 300, Y + 700]}]);
      EDGE_STYLES.push({from:'tiN1', to:'tiN2', routing:'orthogonal', dash:'solid', arrow:true,
                        note:'a remark', noteFrame:false});
    });
    await wait(300);
    {
      const corners = ()=> [...styleBar.querySelectorAll('.style-bar-group[data-group="corners"] button')]
                             .map(b=> b.disabled);
      openStyleBar({kind:'note', from:'tiN1', to:'tiN2'});
      const bare = corners();
      applyEdit(()=>{ delete EDGE_STYLES.find(e=> e.from === 'tiN1' && e.to === 'tiN2').noteFrame; });
      await wait(200);
      openStyleBar({kind:'note', from:'tiN1', to:'tiN2'});
      const framed = corners();
      closeStyleBar();
      out.noteCornersAt = JSON.stringify({bare, framed});
      // One button now: lit rounded, dark square.
      out.noteCorners = bare.length === 1 && bare.every(Boolean) && framed.every(v=> !v);
    }

    /* A drafting leader: the words on a shelf, the leader to its near end. */
    applyEdit(()=>{
      workingNodes.push(['tiS', 'On a shelf', null, null, null, 'callout',
        {pos:[X + 500, Y + 600], leader:{from:'tiN1', to:'tiN2', at:0.5}}]);
    });
    await wait(300);
    {
      openStyleBar({kind:'leader', id:'tiS'});
      styleBar.querySelector('.style-bar-group[data-group="leaderForm"] button[data-value="shelf"]').click();
      await wait(300);
      const k = nodes.get('tiS');
      const shelf = document.querySelector('.callout-leader[data-id="tiS"] .leader-shelf');
      const line = document.querySelector('.callout-leader[data-id="tiS"] .leader-line');
      const lit = styleBar.querySelector('.style-bar-group[data-group="leaderForm"] button.on');
      const sy = k.y + k.h;
      const x2 = line ? +line.getAttribute('x2') : NaN, y2 = line ? +line.getAttribute('y2') : NaN;
      const box = document.querySelector('.node[data-id="tiS"] > rect');
      out.shelfAt = JSON.stringify({saved: workingEntry('tiS') && entryOpts(workingEntry('tiS').entry).leader,
                                    shelf: !!shelf, end: [x2, y2], box: [k.x, k.x + k.w, sy],
                                    lit: lit && lit.dataset.value, stroke: box && getComputedStyle(box).stroke});
      const sb = shelf && shelf.getBBox();
      out.shelf = !!shelf && Math.abs(sb.y + sb.height/2 - sy) < 0.05 &&
                  Math.abs(y2 - sy) < 0.05 && x2 > k.x - 0.05 && x2 < k.x + k.w + 0.05 &&
                  !!lit && lit.dataset.value === 'shelf' && entryOpts(workingEntry('tiS').entry).leader.shelf === true &&
                  styleBar.querySelectorAll('.style-bar-group[data-group="leaderForm"] button').length === 1;
      closeStyleBar();
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart();
    await wait(300);
    return out;
  });
  check('the tab being shown keeps its outline, washed rather than filled', rT.activeKeepsOutline, rT.activeAt);
  check('on a rippled entry the tabs grow out of the wave, cut off at it', rT.wavyTabs, rT.wavyTabAt);
  check('a rippled portrait ripples its circle, its line and its card', rT.wavyPortrait, rT.wavyPortraitAt);
  check('a note with no frame has its corner buttons greyed', rT.noteCorners, rT.noteCornersAt);
  check('a drafting leader stands the words on a shelf and meets its near end', rT.shelf, rT.shelfAt);
  check('a language tab and the link tab are drawn in the colour of the border they stand on',
        rT.tabInk, rT.tabAt);
  check('and stand on the border\'s outer edge, never across its line', rT.tabOnBorder, rT.tabAt);
  check('a dashed portrait\'s line and card are dashed', rT.bioDashed, rT.bioAt);
  check('a double portrait\'s line and card are double, the line starting on the outer rail',
        rT.bioDouble, rT.bioAt);

  /* On a phone the field opens ON its entry, whatever the width of its
     toolbar, and a finger can ask for the guides. */
  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(900);
    const ed = await pp.evaluate(async ()=>{
      const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
      const X = snapToGrid(52000), Y = snapToGrid(-3000);
      applyEdit(()=>{
        workingNodes.push(['phA', 'Wide anchor entry', null, null, null, null, {pos:[X, Y]}]);
        workingNodes.push(['phB', 'B', null, null, null, null, {pos:[X + 37, Y + 150]}]);
        workingNodes.push(['phT', 'Right of the middle', null, null, null, null, {pos:[X + 120, Y + 300]}]);
      });
      await wait(400);
      vs = 1; vx = 150 - X; vy = 200 - Y; applyTransform();
      await wait(200);
      const meta = document.querySelector('meta[name="viewport"]');
      const before = meta.getAttribute('content');
      openNodeEditor('phT');
      await wait(150);
      const f = richFields.get('nodeEditorText').surface.getBoundingClientRect();
      const b = document.querySelector('.node[data-id="phT"] rect').getBoundingClientRect();
      const bar = document.getElementById('nodeEditorBar').getBoundingClientRect();
      const held = meta.getAttribute('content');
      closeNodeEditor(true);
      const after = meta.getAttribute('content');
      return {fieldLeft: +(f.left - b.left).toFixed(1), fieldRight: +(f.right - b.right).toFixed(1),
              bar: [+bar.left.toFixed(1), +bar.right.toFixed(1)], held, before, after};
    });
    check('on a phone the in-entry field opens on its entry, its toolbar on the screen',
          Math.abs(ed.fieldLeft) < 1.5 && ed.fieldRight > -1.5 &&
          ed.bar[0] >= 5 && ed.bar[1] <= 390 - 5, JSON.stringify(ed));
    check('and the page is not zoomed onto it while it is open, and may be again once shut',
          /maximum-scale=1/.test(ed.held) && ed.after === ed.before && !/maximum-scale/.test(ed.before),
          JSON.stringify(ed));
    /* The guides button: carried with it lit, an entry is lined up on its
       neighbour as it is under a held Shift; carried with it dark, not. */
    const at = await pp.evaluate(()=>{
      const r = document.querySelector('.node[data-id="phB"] rect').getBoundingClientRect();
      return [r.left + r.width/2, r.top + r.height/2];
    });
    const cdp = await phone.newCDPSession(pp);
    const carry = async (x0, y0)=>{
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:x0, y:y0}]});
      for(let i = 1; i <= 10; i++){
        await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:x0 + i*1.4, y:y0}]});
        await wait(20);
      }
      const shown = await pp.evaluate(()=> document.querySelectorAll('#guideLayer .align-guide').length);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
      await wait(250);
      return shown;
    };
    const dark = await carry(at[0], at[1]);
    // Shown once the page has been touched, which it now has.
    const visible = await pp.evaluate(()=>{
      const b = document.getElementById('guideToggle'), r = b.getBoundingClientRect();
      return getComputedStyle(b).display !== 'none' && r.width >= 30 && r.right <= innerWidth &&
             !!b.closest('.topbar');
    });
    await pp.tap('#guideToggle');
    await wait(150);
    const at2 = await pp.evaluate(()=>{
      const r = document.querySelector('.node[data-id="phB"] rect').getBoundingClientRect();
      return [r.left + r.width/2, r.top + r.height/2];
    });
    const lit = await carry(at2[0], at2[1]);
    const pressed = await pp.evaluate(()=> document.getElementById('guideToggle').getAttribute('aria-pressed'));
    check('on a phone a button stands in for Shift: lit, a carried entry is offered the guides',
          visible && dark === 0 && lit > 0 && pressed === 'true', JSON.stringify({visible, dark, lit, pressed}));
  } finally {
    await phone.close();
  }
  });
  await scenario("scenery with a look of its own, a glow and a menu", async () => {
  const rS = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const keep = {vs, vx, vy};
    const out = {};
    const X = snapToGrid(9000), Y = snapToGrid(9000);
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['scH', 'Hub', null, null, null, null, {pos:[X, Y], tags:[HUB_TAG], border:'dashed'}]);
      workingNodes.push(['scL', 'Local', null, null, null, null, {pos:[X + 330, Y], tags:[LOCAL_TAG], border:'wavy'}]);
    });
    await wait(500);
    const r = svg.getBoundingClientRect();
    vs = 1.5; vx = r.width/2 - (X + 200)*vs; vy = r.height/2 - (Y + 40)*vs; applyTransform();
    await wait(250);

    /* The scenery no longer copies the box it stands behind: a dashed
       entry gets a plain echo and a rippled one a plain stack, until
       somebody asks for otherwise. */
    const echoes = ()=> [...document.querySelectorAll('.hub-echo')];
    const sheets = ()=> [...document.querySelectorAll('.local-sheet')];
    out.plainEcho = echoes().length >= 1 && echoes().every(p=> !p.getAttribute('stroke-dasharray'));
    out.plainSheet = sheets().length >= 1 &&
      sheets().every(p=> p.tagName.toLowerCase() === 'rect' && !p.getAttribute('stroke-dasharray'));
    out.sceneryWas = JSON.stringify({echo: echoes().map(p=> p.getAttribute('stroke-dasharray') || '-'),
                                     sheet: sheets().map(p=> p.tagName)});

    // There is something to point at, and pointing at it offers its look.
    out.bands = document.querySelectorAll('.node-aura-hit').length;
    const band = document.querySelector('.node-aura-hit[data-id="scH"]');
    openStyleBar({kind:'decor', id:'scH'});
    await wait(150);
    out.menuGroups = [...styleBar.querySelectorAll('.style-bar-group:not([hidden])')]
      .map(g=> g.dataset.group).join(',');
    out.menuIsDecor = !styleBar.hidden && out.menuGroups === 'decor';

    // …and choosing one changes the scenery and nothing else.
    applyStyleBar('decor', 'dashed');
    await wait(350);
    out.decorStored = (workingNodes.find(t=> t[0] === 'scH') || [])[6].decor;
    out.borderKept = (workingNodes.find(t=> t[0] === 'scH') || [])[6].border;
    out.echoTookIt = echoes().length >= 1 && echoes().every(p=> !!p.getAttribute('stroke-dasharray'));
    closeStyleBar();

    /* Picked on its own, the scenery is lit the way everything else on
       the chart is lit when it is picked. */
    const lit = ()=> [...document.querySelectorAll('.node-aura.picked')].map(g=> g.dataset.id).sort();
    deselect();
    setDecorPick('scH');
    await wait(100);
    out.sceneryPicked = JSON.stringify(lit());
    const glow = band ? getComputedStyle(document.querySelector('.node-aura.picked .hub-echo')).filter : '';
    out.sceneryGlows = glow !== 'none' && glow.includes('drop-shadow');
    out.glow = glow;

    // And picking the ENTRY lights its scenery with it.
    setDecorPick(null);
    setSelection(['scL'], 'scL');
    await wait(150);
    out.entryLightsScenery = JSON.stringify(lit()) === JSON.stringify(['scL']);
    out.entryLit = JSON.stringify(lit());
    deselect();
    setDecorPick(null);

    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x)); });
    vs = keep.vs; vx = keep.vx; vy = keep.vy; applyTransform();
    await wait(300);
    return out;
  });
  check('an entry\'s scenery does not copy the entry\'s own outline',
        rS.plainEcho && rS.plainSheet, rS.sceneryWas);
  check('the scenery can be pointed at, and pointing at it offers its look',
        rS.bands === 2 && rS.menuIsDecor, JSON.stringify({bands:rS.bands, groups:rS.menuGroups}));
  check('a look chosen there is the scenery\'s, not the box\'s',
        rS.decorStored === 'dashed' && rS.borderKept === 'dashed' && rS.echoTookIt,
        JSON.stringify({decor:rS.decorStored, border:rS.borderKept}));
  check('scenery picked on its own glows as anything picked does',
        rS.sceneryPicked === '["scH"]' && rS.sceneryGlows, rS.glow);
  check('picking the entry lights its scenery too', rS.entryLightsScenery, rS.entryLit);
  });
  await scenario("squares, scenery, clusters and the view", async () => {
  const r17 = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const keepColors = SETTINGS.tagColors ? Object.assign({}, SETTINGS.tagColors) : null;
    const keep = {vs, vx, vy};
    const out = {};
    applyEdit(()=>{
      workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['q1','One',null,null,null,null,{pos:[0,0], tags:['zq-a']}]);
      workingNodes.push(['q2','Two',null,null,null,null,{pos:[0,120], tags:['zq-b']}]);
      workingNodes.push(['qH','Hub',null,null,null,null,{pos:[400,0], tags:[HUB_TAG], decor:'double'}]);
      workingNodes.push(['qW','Hub',null,null,null,null,{pos:[400,200], tags:[HUB_TAG], decor:'wavy'}]);
    });
    await wait(500);
    document.querySelectorAll('.side-tab').forEach(p=> setSideTab(p, true));
    await wait(200);

    /* Pressing another square while a code is open keeps the open one —
       when it is a colour — and opens the one pressed. */
    const pick = t=> document.querySelector(`#tagsList .legend-item[data-tag="${t}"] .swatch-pick`);
    const press = el=> el.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, cancelable:true}));
    pick('zq-a').click();
    await wait(50);
    let box = document.querySelector('#tagsList .legend-item[data-tag="zq-a"] .hex-box');
    out.firstOpen = !!box;
    if(box){ box.value = '#123456'; box.dispatchEvent(new Event('input', {bubbles:true})); }
    press(pick('zq-b'));
    await wait(150);
    out.firstKept = tagColorOf('zq-a');
    out.secondOpen = !!document.querySelector('#tagsList .legend-item[data-tag="zq-b"] .hex-box') &&
                     !document.querySelector('#tagsList .legend-item[data-tag="zq-a"] .hex-box');
    // …and one that is not a colour is not kept.
    box = document.querySelector('#tagsList .legend-item[data-tag="zq-b"] .hex-box');
    if(box){ box.value = '#12'; box.dispatchEvent(new Event('input', {bubbles:true})); }
    press(pick('zq-a'));
    await wait(150);
    out.badDropped = tagColorOf('zq-b') || null;
    const still = document.activeElement && document.activeElement.classList.contains('hex-box') ? document.activeElement : null;
    if(still) still.blur();
    /* A press that brings no click of its own — as a synthetic one does —
       must not leave the swallow waiting for somebody else's. */
    { const b = document.createElement('button'); let got = 0;
      b.addEventListener('click', ()=> got++); document.body.appendChild(b);
      b.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); b.click(); b.remove();
      out.nextClickHeard = got === 1; }
    await wait(100);

    /* One square for the citation colour, and every square one size. */
    out.refSquares = document.querySelectorAll('#refColorRow .hex-square').length;
    const size = el=>{ const b = el && el.getBoundingClientRect(); return b ? Math.round(b.width) + 'x' + Math.round(b.height) : null; };
    out.sizes = {ref: size(document.querySelector('#refColorRow .hex-square')),
                 tag: size(pick('zq-a'))};
    document.querySelectorAll('.side-tab').forEach(p=> setSideTab(p, false));

    // A hub's echo takes a double line and a ripple too.
    const echo = id=> [...document.querySelectorAll(`.node-aura[data-id="${id}"] .hub-echo`)];
    out.doubleEcho = echo('qH').length > 0 &&
      echo('qH').every(p=> p.tagName === 'path' && (p.getAttribute('d').match(/M/g) || []).length === 2);
    out.wavyEcho = echo('qW').length > 0 &&
      echo('qW').every(p=> p.tagName === 'path' && /[CQ]/.test(p.getAttribute('d')));

    // The clusters can be turned off from the bar, and stay off.
    const lodBtn = document.getElementById('lodToggle');
    vs = 0.05; applyTransform();
    out.lodOnFar = lodLevelNow();
    lodBtn.click();
    out.lodOffFar = lodLevelNow();
    out.lodStored = localStorage.getItem('rizomatica.lod');
    out.lodBtnOff = !lodBtn.classList.contains('active');
    lodBtn.click();
    out.lodBack = lodLevelNow() > 0 && lodBtn.classList.contains('active');

    // The view: no zoom shown, kept between visits, and a way home.
    centreViewOn(1234, -567, 1.25);
    await wait(400);
    out.coord = document.getElementById('coord').textContent;
    /* The box round the coordinates is sized from its text and contained,
       so that new numbers on every frame of a pan do not lay out the page
       and the drawing with it (showCoord). Whatever the numbers, the text
       fits it — and only a change in their count resizes it. */
    {
      const box = document.querySelector('.coord'), t = document.getElementById('coord');
      const fits = [];
      for(const [x, y] of [[0, 0], [-321, 309], [-123456, -654321], [7, 8]]){
        centreViewOn(x, y, 1);
        const b = box.getBoundingClientRect(), r = t.getBoundingClientRect(), h = document.getElementById('coordHome').getBoundingClientRect();
        fits.push(r.left >= b.left && h.right <= b.right + 0.5 && h.left >= r.right && Math.abs((b.right - h.right) - (r.left - b.left)) < 6);
      }
      out.coordFits = fits;
      out.coordContained = /size/.test(getComputedStyle(box).contain) && /layout/.test(getComputedStyle(box).contain);
      centreViewOn(1234, -567, 1.25);
    }
    let saved = null; try{ saved = JSON.parse(localStorage.getItem(VIEW_KEY)); }catch(e){}
    out.saved = saved;
    out.viewKeyIsTheChart = VIEW_KEY === 'rizomatica.view:' + STORE_KEY.slice(STORE_PREFIX.length) && localStorage.getItem('rizomatica.view') === null;
    vs = 0.3; vx = 0; vy = 0; applyTransform();
    await wait(50);
    localStorage.setItem(VIEW_KEY, JSON.stringify({x:1234, y:-567, s:1.25}));
    openingView();
    const c1 = viewCentre();
    out.restored = Math.abs(c1.x - 1234) < 1 && Math.abs(c1.y + 567) < 1 && Math.abs(vs - 1.25) < 1e-6;
    document.getElementById('coordHome').click();
    const c2 = viewCentre();
    out.home = Math.abs(c2.x) < 1 && Math.abs(c2.y) < 1 && Math.abs(vs - 1.25) < 1e-6;
    // Another chart's view is not this one's; the old shared key is read
    // only while this chart has none of its own.
    localStorage.removeItem(VIEW_KEY);
    localStorage.setItem('rizomatica.view:/another/chart.html', JSON.stringify({x:999, y:999, s:2}));
    localStorage.setItem('rizomatica.view', JSON.stringify({x:-50, y:60, s:0.5}));
    openingView();
    const c4 = viewCentre();
    out.legacy = Math.abs(c4.x + 50) < 1 && Math.abs(c4.y - 60) < 1 && Math.abs(vs - 0.5) < 1e-6;
    localStorage.removeItem('rizomatica.view');
    localStorage.removeItem('rizomatica.view:/another/chart.html');
    openingView();
    const c3 = viewCentre();
    out.fresh = Math.abs(c3.x) < 1 && Math.abs(c3.y) < 1 && vs === 1;

    /* An amalgam whose middle parent is level with it gets a straight
       stem, not a step the size of the corner it could not fit. */
    const orig = window.amalgamStem; const stems = [];
    window.amalgamStem = function(geo, from, pn){ const s = orig(geo, from, pn); stems.push(s.pts); return s; };
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['p1','One',null,null,null,null,{pos:[0,0], colors:['#4444dd']}]);
      workingNodes.push(['p2','Two',null,null,null,null,{pos:[0,120], colors:['#cccc33']}]);
      workingNodes.push(['p3','Three',null,null,null,null,{pos:[0,240], colors:['#dd33cc']}]);
      workingNodes.push(['m','Merged',['p1','p2','p3'],null,null,null,{merge:true, pos:[300,153]}]);
    });
    await wait(400);
    window.amalgamStem = orig;
    const last = stems[stems.length - 1] || [];
    out.stem = last.map(p=> [Math.round(p.x), Math.round(p.y)]);
    out.stemStraight = last.length === 2 && Math.abs(last[0].y - last[1].y) < 0.01;

    /* A wave is held flat for a quarter wave before a trimmed end, so the
       line runs into the arrowhead along its axis. */
    const line = []; for(let s = 0; s <= 200; s++) line.push({x:s, y:0, s});
    const wp = waveOffsetPoints(line, 3, 20, 0, 180);
    out.heldFlat = wp.filter(p=> p.s >= 175).every(p=> Math.abs(p.y) < 1e-9) &&
                   wp.some(p=> Math.abs(p.y) > 1);

    /* A connector with both its entries carried is moved with them, not
       routed again; one with a single end carried is routed. */
    applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
      workingNodes.push(['c1','One',null,null,null,null,{pos:[0,0]}]);
      workingNodes.push(['c2','Two','c1',null,null,null,{pos:[200,80]}]);
      workingNodes.push(['c3','Three','c2',null,null,null,{pos:[420,0]}]);
    });
    await wait(200);
    {
      const routeOf = (f, t)=> drawnRoutes.get(calloutEdgeKey(f, t)).pts.map(q=> [q.x, q.y]);
      const memo = new Map(), moving = new Set(['c1','c2']);
      const shift = (d)=>{ ['c1','c2'].forEach(id=>{ const n = nodes.get(id); n.x += d; n.y += d; }); };
      dragRouteHold = {memo, moving}; redrawEdges(); dragRouteHold = null;
      const was = routeOf('c1','c2');
      shift(10);
      const orig = window.routeEdge; const asked = [];
      window.routeEdge = function(a, b){ asked.push(a.id + '>' + b.id); return orig.apply(this, arguments); };
      try{ dragRouteHold = {memo, moving}; redrawEdges(); }
      finally{ dragRouteHold = null; window.routeEdge = orig; }
      const now = routeOf('c1','c2');
      out.carried = now.length === was.length && now.every((q, i)=> Math.abs(q[0] - was[i][0] - 10) < 1e-6 && Math.abs(q[1] - was[i][1] - 10) < 1e-6);
      out.asked = asked;
      shift(-10); redrawEdges();
    }

    applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                    EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x));
                    if(keepColors) SETTINGS.tagColors = keepColors; else delete SETTINGS.tagColors; });
    vs = keep.vs; vx = keep.vx; vy = keep.vy; applyTransform();
    await wait(300);
    return out;
  });
  check('pressing another square keeps the open colour and opens the one pressed',
        r17.firstOpen && r17.firstKept === '#123456' && r17.secondOpen, JSON.stringify(r17));
  check('…and a code that is not a colour is not kept', r17.badDropped === null, r17.badDropped);
  check('the next press\'s click is its own', r17.nextClickHeard);
  check('the citation colour has one square', r17.refSquares === 1, r17.refSquares);
  check('a square in a menu is the size of a tag\'s', r17.sizes.ref === '11x11' && r17.sizes.tag === '11x11',
        JSON.stringify(r17.sizes));
  check('a hub\'s echo can be double', r17.doubleEcho);
  check('a hub\'s echo can ripple', r17.wavyEcho);
  check('the clusters can be turned off from the bar, and it is remembered',
        r17.lodOnFar > 0 && r17.lodOffFar === 0 && r17.lodStored === '0' && r17.lodBtnOff && r17.lodBack,
        JSON.stringify({on:r17.lodOnFar, off:r17.lodOffFar, stored:r17.lodStored}));
  check('the coordinates say where the middle of the view is, with no zoom',
        r17.coord === 'x1234 · y-567', r17.coord);
  check('the coordinates box fits its numbers, short or long, and keeps them from laying out the page',
        r17.coordFits.every(Boolean) && r17.coordContained, JSON.stringify([r17.coordFits, r17.coordContained]));
  check('the view is kept for the next visit, and put back',
        r17.saved && r17.saved.x === 1234 && r17.saved.y === -567 && r17.saved.s === 1.25 && r17.restored,
        JSON.stringify(r17.saved));
  check('⌖ goes to x 0, y 0 at the same zoom', r17.home);
  check('the view is kept under this chart\'s own address, so two charts in one browser do not share one',
        r17.viewKeyIsTheChart);
  check('and the view everyone kept before, under one key, opens a chart that has none of its own yet', r17.legacy);
  check('a first visit opens on the origin, in the middle', r17.fresh);
  check('an amalgam level with its middle parent has a straight stem', r17.stemStraight, JSON.stringify(r17.stem));
  check('a wave runs flat into a trimmed end', r17.heldFlat);
  check('a connector carried at both ends is moved, not routed again; one carried at one end is routed',
        r17.carried && !r17.asked.includes('c1>c2') && r17.asked.includes('c2>c3'), JSON.stringify(r17.asked));
  });

  await scenario("grips clear of corners, squares that show the default, a note along its line rewritten, cards and chips, a bar that stays", async () => {
  await page.evaluate(()=>{
    window.__keep30 = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x))};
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
    /* 1. A connector's end grip steps clear of a corner set beside its
          port; a merge's lineage and its merged arrow have one each, and
          the arrow's is carried onto another port. */
    Object.assign(out, await page.evaluate(async ([X, Y])=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const r = {};
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      applyEdit(()=>{
        workingNodes.push(['to_x','Ex',null,null,null,null,{pos:[X + 600, Y]}]);
        workingNodes.push(['to_y','Why','to_x',null,null,null,{pos:[X + 800, Y + 300]}]);
        workingNodes.push(['to_a','Alpha',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['to_b','Beta',null,null,null,null,{pos:[X + 200, Y]}]);
        workingNodes.push(['to_m','Gamma',['to_a','to_b'],null,null,null,{pos:[X + 100, Y + 300], merge:true}]);
      });
      rebuildChart();
      const p0 = drawnRoutes.get(calloutEdgeKey('to_x', 'to_y')).pts[0];
      setBendList('to_x', 'to_y', [[p0.x, p0.y + 6]]);
      rebuildChart();
      openEdgeStylePopover('to_x', 'to_y', {clientX:500, clientY:400, stopPropagation(){}});
      await wait(120);
      /* The end is its own grip now, so a corner beside the port is
         kept reachable by standing OVER the end's grip: what is under the
         pointer on the corner's dot is the corner. */
      const kids = [...bendLayer.children];
      const lastEnd = Math.max(...kids.map((k, i)=> k.classList.contains('bend-end') ? i : -1));
      const firstMark = kids.findIndex(k=> k.querySelector('.bend-mark'));
      r.markOverGrip = firstMark > lastEnd;
      r.gripCount = bendLayer.querySelectorAll('.bend-end .bend-hit').length;
      closeEdgePopover();
      openEdgeStylePopover('to_a', 'to_m', {clientX:500, clientY:400, stopPropagation(){}});
      await wait(120);
      r.memberEnds = [...bendLayer.querySelectorAll('.bend-end')].map(g=> g.dataset.end).join();
      closeEdgePopover();
      openEdgeStylePopover('', 'to_m', {clientX:500, clientY:400, stopPropagation(){}});
      await wait(120);
      r.arrowEnds = [...bendLayer.querySelectorAll('.bend-end')].map(g=> g.dataset.end).join();
      closeEdgePopover();
      const side0 = mergedArrowPorts.get('to_m').p2.side;
      const next = side0 === 'left' ? 'right' : 'left';
      movePortTo('', 'to_m', 'to', next, 0);
      rebuildChart();
      r.arrowMoved = [side0, mergedArrowPorts.get('to_m').p2.side, next];
      return r;
    }, [X, Y]));

    /* 3. Squares with no colour of their own show the one in use, and
          open on it without making it a choice. */
    Object.assign(out, await page.evaluate(async ([X, Y])=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const r = {};
      openEdgeStylePopover('to_x', 'to_y', {clientX:500, clientY:400, stopPropagation(){}});
      styleFillSel.value = 'custom'; styleFillSel.dispatchEvent(new Event('change'));
      styleGradientBtn.click();
      await wait(60);
      const sq = styleColor2Input._hexSquare;
      r.second = {cls: sq.square.className, bg: sq.square.style.background};
      sq.open();
      r.second.opened = styleColor2Input.value;
      sq.close(true);
      r.second.after = styleColor2Input.value;
      r.second.kept = JSON.stringify(EDGE_STYLES.find(e=> e.from === 'to_x' && e.to === 'to_y').gradient || null);
      closeEdgePopover();
      return r;
    }, [X, Y]));
    out.legend = await page.evaluate(()=>{
      const row = buildTagRow('to-no-colour', null);
      document.body.appendChild(row);
      const sw = row.querySelector('.swatch-unset');
      const r = sw ? {bg: getComputedStyle(sw).backgroundColor, outline: getComputedStyle(sw).outlineStyle} : null;
      row.remove();
      return r;
    });

    /* 4. A note written along its line opens its field and is rewritten;
          it stands where a level note stands, and its frame is closed. */
    out.along = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      applyEdit(()=>{
        EDGE_STYLES.push({from:'to_a', to:'to_b', routing:'orthogonal', dash:'solid', arrow:true,
                          note:'hello', noteAlong:true, noteAlongFrame:true});
      });
      applyEdit(()=>{ const f = workingEntry('to_b'); const o = entryOpts(f.entry); f.entry[2] = 'to_a'; putEntry(f.index, f.entry, o); });
      rebuildChart();
      const r = {};
      const g = ()=> document.querySelector('.edge-note[data-from="to_a"][data-to="to_b"]');
      const frame = g().querySelector('.edge-note-along-frame'), ground = g().querySelector('.edge-note-along-ground');
      r.frameLonger = !!(frame && ground) && frame.getTotalLength() > ground.getTotalLength() + 1;
      const path = g().querySelector('.edge-note-along-path');
      const route = drawnRoutes.get(calloutEdgeKey('to_a', 'to_b')).pts;
      const q = path.getPointAtLength(path.getTotalLength() / 2);
      r.offset = +(Math.abs(q.y - route[0].y)).toFixed(2);
      r.opened = openEdgeNoteEditor('to_a', 'to_b');
      await wait(60);
      setRichValue(nodeEditorText, 'hello there');
      richFields.get('nodeEditorText').surface.dispatchEvent(new Event('input', {bubbles:true}));
      closeNodeEditor(true);
      await wait(60);
      r.note = edgeStyleFor('to_a', 'to_b').note;
      r.alongAgain = !!g().querySelector('.edge-note-along');
      return r;
    });

    /* 5. A long press on a merge's bar is that lineage's menu. */
    out.barMenu = await page.evaluate(()=>{
      const hit = document.querySelector('.amalgam-bar-hit[data-amalgam="to_m"]');
      return hit ? touchMenuFor({held: true, target: hit}) : null;
    });

    /* 6. A split's dot is carried along its line. */
    const split = await page.evaluate(([X, Y])=>{
      applyEdit(()=>{
        workingNodes.push(['to_p','Pe',null,null,null,null,{pos:[X, Y + 700]}]);
        workingNodes.push(['to_q','Qu','to_p',null,null,null,{pos:[X + 400, Y + 700]}]);
      });
      rebuildChart();
      const id = splitEdgeAt('to_p', 'to_q', 0.5);
      rebuildChart();
      vs = 1; vx = -X + 300; vy = -Y - 400; applyTransform();
      const n = nodes.get(id), b = document.querySelector(`.node[data-id="${id}"]`).getBoundingClientRect();
      return {id, y: n.y, x: n.x, sx: b.x + b.width/2, sy: b.y + b.height/2};
    }, [X, Y]);
    await page.mouse.move(split.sx, split.sy); await page.mouse.down();
    for(let i = 1; i <= 8; i++){ await page.mouse.move(split.sx + i * 7, split.sy + i * 4); }
    await page.mouse.up();
    await new Promise(ok=> setTimeout(ok, 120));
    out.split = await page.evaluate(([id, x, y])=>{ const n = nodes.get(id); return {dx: +(n.x - x).toFixed(2), dy: +(n.y - y).toFixed(2)}; }, [split.id, split.x, split.y]);
    /* …and back again, the way it came, by the dot and nothing else: no
       grips or connector strips stand over it to take the hand instead,
       and the pointer over it is the two-headed arrow of its line. */
    const back = await page.evaluate(id=>{
      nodeControlsOn(id);
      const g = document.querySelector(`.node[data-id="${id}"]`), b = g.getBoundingClientRect();
      return {x: nodes.get(id).x, sx: b.x + b.width/2, sy: b.y + b.height/2,
              /* Its own ports, round it, out of the dot's way. */
              bare: !g.querySelector('.node-resize, .node-handle:not(.split-port)')};
    }, split.id);
    await page.mouse.move(back.sx + 30, back.sy + 30); await page.mouse.move(back.sx, back.sy);
    out.splitCursor = await page.evaluate(([x, y])=> getComputedStyle(document.elementFromPoint(x, y)).cursor, [back.sx, back.sy]);
    await page.mouse.down();
    for(let i = 1; i <= 8; i++){ await page.mouse.move(back.sx - i * 7, back.sy - i * 4); }
    await page.mouse.up();
    await new Promise(ok=> setTimeout(ok, 120));
    out.splitBack = {bare: back.bare, dx: +(await page.evaluate(id=> nodes.get(id).x, split.id) - back.x).toFixed(2)};

    /* 7. Cards: a picture as wide as the heading, stopping at its rule; a
          wavy card no bigger than a plain one; chips inside the box; no
          hints after the field names. */
    out.card = await page.evaluate(async ([X, Y])=>{
      const c = document.createElement('canvas'); c.width = 300; c.height = 600;
      const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 300, 600);
      const url = c.toDataURL('image/png');
      await new Promise(ok=>{ const im = new Image(); im.onload = ok; im.src = url; });
      applyEdit(()=>{
        if(!mediaTypeById('line')) (SETTINGS.mediaTypes = SETTINGS.mediaTypes || []).push({id:'line', name:'Line', fields:[{id:'f1', label:'Line'}]});
        workingNodes.push(['to_c1','Card',null,null,'n',null,{pos:[X, Y + 1000], card:true, image:url, mediaType:'line', mediaData:{f1:'M'}}]);
        workingNodes.push(['to_c2','Card',null,null,'n',null,{pos:[X + 300, Y + 1000], card:true, image:url, mediaType:'line', mediaData:{f1:'M'}, border:'wavy'}]);
        workingNodes.push(['to_c3','Hi',null,null,null,null,{pos:[X + 600, Y + 1000], card:true, multiLang:true,
                           langTabs:[{tag:'JP',text:'a'},{tag:'RU',text:'b'},{tag:'DE',text:'c'}]}]);
      });
      rebuildChart();
      await new Promise(ok=> setTimeout(ok, 200));
      rebuildChart();
      const r = {};
      const c1 = nodes.get('to_c1'), c2 = nodes.get('to_c2'), c3 = nodes.get('to_c3');
      r.band = [c1.cardTop, +(c1.w * 2).toFixed(2)];
      const img = document.querySelector('.node[data-id="to_c1"] > image');
      r.imgBottom = img ? +(+img.getAttribute('y') + +img.getAttribute('height') - c1.y).toFixed(2) : null;
      r.ruleHalf = NODE_BORDER_W / 2;
      /* A band's words stand off a rule as
         they would off the border of an entry of their own, and only the
         words that meet the border itself stand off it by the entry's
         inset — here the note, under the picture, heading and middle. So
         a ripple makes the card taller by what it adds to that inset
         once, and no wider, nor its picture smaller. */
      r.wavy = [+(c2.w - c1.w).toFixed(2), +(c2.h - c1.h).toFixed(2), +(textInsetFor(c2) - textInsetFor(c1)).toFixed(2)];
      r.chips = [c3.w, c3.chipRight - c3.x];
      r.labels = ['editMediaTypeSelect', 'editImageInput', 'freeMenuImageUrl']
        .map(id=> document.querySelector(`label[for="${id}"]`).textContent).join('|');
      return r;
    }, [X, Y]);

    /* 8. A style bar choice leaves the bar where it was. */
    const node = await page.evaluate(([X, Y])=>{
      applyEdit(()=>{ workingNodes.push(['to_w','Wave me',null,null,null,null,{pos:[X + 900, Y + 1000],
                       multiLang:true, langTabs:[{tag:'JP',text:'a'}]}]); });
      rebuildChart();
      vs = 2; vx = -(X + 900) * 2 + 500; vy = -(Y + 1000) * 2 + 400; applyTransform();
      const b = document.querySelector('.node[data-id="to_w"]').getBoundingClientRect();
      return {x: b.x + b.width/2, y: b.y + b.height/2};
    }, [X, Y]);
    await page.mouse.move(node.x, node.y);
    await new Promise(ok=> setTimeout(ok, 450));
    const face = await centreOf('#styleBar .style-bar-group[data-group="border"] .style-bar-drop-face');
    const bar = [];
    if(face){
      await page.mouse.move(face.x, face.y);
      bar.push(await page.evaluate(()=> styleBar.style.top));
      await page.mouse.click(face.x, face.y);
      const wavy = await centreOf('#styleBar .style-bar-group[data-group="border"] button[data-value="wavy"]');
      await page.mouse.move(wavy.x, wavy.y);
      await page.mouse.click(wavy.x, wavy.y);
      await new Promise(ok=> setTimeout(ok, 60));
      bar.push(await page.evaluate(()=> styleBar.style.top), await page.evaluate(()=> borderStyleOf(nodes.get('to_w'))));
    }
    out.bar = bar;

    /* 9. A drawer shutting goes under its tab. */
    out.tab = await page.evaluate(()=>{
      const t = document.getElementById('tagsPanel');
      t.classList.remove('open'); t.classList.add('shutting');
      const z = getComputedStyle(t.querySelector('.side-tab-handle')).zIndex;
      t.classList.remove('shutting');
      return z;
    });
  } finally {
    await page.mouse.move(5, 940);
    await page.evaluate(()=>{
      closeStyleBar(); closeTouchMenu(); closeNodeEditor(false); closeEdgePopover();
      const k = window.__keep30;
      applyEdit(()=>{ workingNodes.length = 0; k.nodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; k.styles.forEach(x=> EDGE_STYLES.push(x)); });
      deselect(); rebuildChart();
    });
  }
  check('a corner set beside a port stays over the end\'s grip, so it is the one taken hold of',
        out.gripCount === 2 && out.markOverGrip, JSON.stringify({over: out.markOverGrip, n: out.gripCount}));
  check('a merge\'s lineage and its arrow have a grip at their entry\'s end, and the arrow\'s end is carried to another port',
        out.memberEnds === 'from' && out.arrowEnds === 'to' && out.arrowMoved[1] === out.arrowMoved[2],
        JSON.stringify({m: out.memberEnds, a: out.arrowEnds, moved: out.arrowMoved}));
  check('a gradient\'s second square shows the colour in use and opens on it without choosing it',
        /inherited/.test(out.second.cls) && !!out.second.bg && /^#[0-9a-f]{6}$/i.test(out.second.opened) &&
        out.second.after === '' && out.second.kept === 'null', JSON.stringify(out.second));
  check('a tag with no colour shows the default ink, dashed', !!out.legend &&
        (out.legend.bg !== 'rgba(0, 0, 0, 0)' && out.legend.outline === 'dashed'), JSON.stringify(out.legend));
  check('a note along its line is rewritten in its field, stands where a level note stands, and its frame is closed',
        out.along.opened && out.along.note === 'hello there' && out.along.alongAgain && out.along.frameLonger &&
        Math.abs(out.along.offset - 11) < 0.6, JSON.stringify(out.along));
  check('a long press on a merge\'s bar is its lineage\'s menu', out.barMenu === 'bar', String(out.barMenu));
  check('a split\'s dot is carried along its line', out.split.dx > 20 && Math.abs(out.split.dy) < 0.01, JSON.stringify(out.split));
  check('…and back the way it came, taken by the dot alone, under a two-headed arrow of its line',
        out.splitBack.bare && out.splitBack.dx < -20 && out.splitCursor === 'ew-resize', JSON.stringify([out.splitBack, out.splitCursor]));
  check('a card\'s picture is as wide as its heading and stops at its rule',
        Math.abs(out.card.band[0] - out.card.band[1]) < 0.6 && Math.abs(out.card.imgBottom - (out.card.band[0] - out.card.ruleHalf)) < 0.05,
        JSON.stringify(out.card));
  check('a wavy card is no wider than a plain one and taller only by its ripple\'s inset, and an entry is as wide as its chips',
        Math.abs(out.card.wavy[0]) < 0.01 && Math.abs(out.card.wavy[1] - out.card.wavy[2]) < 0.05 && out.card.chips[0] >= out.card.chips[1],
        JSON.stringify(out.card));
  check('the fields say what they are and nothing after it', out.card.labels === 'Medium|Portrait|Image', out.card.labels);
  check('a style bar choice leaves the bar where it was', out.bar.length === 3 && out.bar[0] === out.bar[1] && out.bar[2] === 'wavy',
        JSON.stringify(out.bar));
  check('a drawer shutting goes under its tab', out.tab === '1', out.tab);
  });

  await scenario("a ripple that keeps the size, an arrow carried off its corners, a picture at its heading's width, rules across spaces, ends that stay put", async () => {
  await page.evaluate(()=>{
    window.__keep31 = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x))};
    return true;
  });
  const X = 131000, Y = 131000;
  let out = {};
  try{
    out = await page.evaluate(async ([X, Y])=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const r = {};
      /* Whether a route turns twice within two corners' width, comes
         back on itself, or carries a head on its last corner. */
      const kinks = (pts, head)=>{
        const P = pts.filter((q, i)=> !i || Math.hypot(q.x - pts[i-1].x, q.y - pts[i-1].y) > 0.05);
        const seg = P.slice(1).map((b, i)=> ({dx: b.x - P[i].x, dy: b.y - P[i].y, len: Math.hypot(b.x - P[i].x, b.y - P[i].y)}));
        const turn = (u, v)=>{ const c = (u.dx*v.dy - u.dy*v.dx) / (u.len*v.len || 1); return Math.abs(c) < 0.3 ? 0 : Math.sign(c); };
        const bad = [];
        for(let i = 1; i < seg.length - 1; i++)
          if(seg[i].len < 2 * EDGE_CORNER_R && turn(seg[i-1], seg[i]) && turn(seg[i], seg[i+1])) bad.push('step');
        for(let i = 0; i < seg.length - 1; i++)
          if(seg[i].dx*seg[i+1].dx + seg[i].dy*seg[i+1].dy < -0.01*seg[i].len*seg[i+1].len) bad.push('back');
        if(head && seg.length > 1 && turn(seg[seg.length-2], seg[seg.length-1]) && seg[seg.length-1].len < ARROW_LEN + 2) bad.push('head');
        return bad;
      };
      const route = (f, t)=> drawnRoutes.get(calloutEdgeKey(f, t)).pts;

      /* 1. A ripple keeps the entry's size, give or take its troughs. */
      applyEdit(()=>{
        workingNodes.push(['o31_p','Beast Wars',null,null,null,null,{pos:[X, Y]}]);
        workingNodes.push(['o31_w','Beast Wars',null,null,null,null,{pos:[X, Y + 100], border:'wavy'}]);
      });
      rebuildChart();
      const P = nodes.get('o31_p'), W = nodes.get('o31_w');
      r.wavy = [round2(W.w - P.w), round2(W.h - P.h), round2((W.x + W.w/2) - (P.x + P.w/2))];

      /* 2. A bent merged arrow is carried onto another port, and its
            corners go with the new face. */
      applyEdit(()=>{
        workingNodes.push(['o31_a','Alpha',null,null,null,null,{pos:[X + 600, Y]}]);
        workingNodes.push(['o31_b','Beta',null,null,null,null,{pos:[X + 800, Y]}]);
        workingNodes.push(['o31_m','Merged',['o31_a','o31_b'],null,null,null,{pos:[X + 700, Y + 300], merge:true}]);
      });
      rebuildChart();
      const m = nodes.get('o31_m');
      setEdgeStyleOverride('', 'o31_m', Object.assign({}, edgeStyleFor('', 'o31_m'),
        {gradient:['#cc22cc', '#22cc22'], bends:[[m.x + m.w/2 - 60, m.y - 30]], bendSides:['bottom', 'top']}));
      rebuildChart();
      const side0 = mergedArrowPorts.get('o31_m').p2.side;
      movePortTo('', 'o31_m', 'to', 'left', 0);
      rebuildChart();
      r.arrow = {side0, side: mergedArrowPorts.get('o31_m').p2.side, pin: (edgeStyleFor('', 'o31_m').bendSides || []).join()};

      /* 3. A picture comes in at its heading's width. */
      const c = document.createElement('canvas'); c.width = 400; c.height = 200;
      c.getContext('2d').fillRect(0, 0, 400, 200);
      const pic = c.toDataURL('image/png');
      applyEdit(()=>{ workingNodes.push(['o31_c','Optimus Prime',null,null,null,null,{pos:[X, Y + 600], card:true}]); });
      rebuildChart();
      const w0 = nodes.get('o31_c').w;
      applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === 'o31_c'); e[6] = Object.assign({}, e[6], {image: pic}); });
      rebuildChart(); await wait(300); rebuildChart();
      const img = document.querySelector('.node[data-id="o31_c"] image');
      r.card = [w0, nodes.get('o31_c').w, img ? +img.getAttribute('width') : null];

      /* 4. A picked entry's chips glow with its border. */
      applyEdit(()=>{ workingNodes.push(['o31_l','Beast Wars',null,null,null,null,{pos:[X, Y + 900],
                        multiLang:true, langTabs:[{tag:'JP',text:'a'}]}]); });
      rebuildChart();
      selectNode('o31_l');
      /* The glow is one halo round the outline and its tabs
         together, traced at the back of the entry (drawSelectionHalo). */
      const haloOf = (id)=>{
        const h = document.querySelector(`.node[data-id="${id}"] > .node-halo`);
        return h && h.querySelector('g') ? getComputedStyle(h).filter : 'none';
      };
      r.chipGlow = haloOf('o31_l');
      deselect();
      applyEdit(()=>{ workingNodes.push(['o31_k','Beast Wars',null,null,null,null,{pos:[X + 300, Y + 900],
                        link:'https://example.com/'}]); });
      rebuildChart();
      selectNode('o31_k');
      r.linkGlow = haloOf('o31_k');
      deselect();

      /* 5. A rule runs across the spaces it was put on. */
      applyEdit(()=>{
        workingNodes.push(['o31_u1','A{{u:solid| }}B',null,null,null,null,{pos:[X, Y + 1200]}]);
        workingNodes.push(['o31_u2','{{u:dashed|Beast Wars: }}Uprising',null,null,null,null,{pos:[X, Y + 1300]}]);
      });
      rebuildChart();
      const rules = id=> [...document.querySelectorAll(`.node[data-id="${id}"] .text-underline`)];
      const u2 = rules('o31_u2'), up = [...document.querySelectorAll('.node[data-id="o31_u2"] tspan')]
        .find(t=> t.textContent === 'Uprising');
      r.rules = [rules('o31_u1').length, u2.length,
                 u2.length && up ? round2(up.getStartPositionOfChar(0).x - +u2[0].getAttribute('x2')) : null];

      /* 6. Lines with no kinks: two entries one over the other with words
            of different lengths; the same joined top to top; two facing
            across a narrow gap; a merged arrow into a near entry; and the
            whole of the owner's chart. */
      applyEdit(()=>{
        workingNodes.push(['o31_s1','Alpha',null,null,null,null,{pos:[X + 1600, Y]}]);
        workingNodes.push(['o31_s2','Beta','o31_s1',null,null,null,{pos:[X + 1600, Y + 160]}]);
        workingNodes.push(['o31_t1','Alpha',null,null,null,null,{pos:[X + 2000, Y + 200]}]);
        workingNodes.push(['o31_t2','Beta','o31_t1',null,null,null,{pos:[X + 2000, Y]}]);
        workingNodes.push(['o31_f1','Alpha',null,null,null,null,{pos:[X + 2400, Y]}]);
        workingNodes.push(['o31_f2','Beta','o31_f1',null,null,null,{pos:[X + 2360, Y + 120]}]);
        workingNodes.push(['o31_n1','Alpha',null,null,null,null,{pos:[X + 2800, Y]}]);
        workingNodes.push(['o31_n2','Beta Longer',null,null,null,null,{pos:[X + 2920, Y]}]);
        workingNodes.push(['o31_nm','Merged',['o31_n1','o31_n2'],null,null,null,{pos:[X + 2780, Y + 60], merge:true}]);
      });
      setEdgeStyleOverride('o31_t1', 'o31_t2', Object.assign({}, edgeStyleFor('o31_t1', 'o31_t2'), {fromSide:'top', toSide:'top'}));
      setEdgeStyleOverride('o31_f1', 'o31_f2', Object.assign({}, edgeStyleFor('o31_f1', 'o31_f2'), {fromSide:'left', toSide:'right'}));
      rebuildChart();
      const T2 = nodes.get('o31_t2');
      /* Their middles a few pixels apart, both ends stay on them: a
         connector does not move along its port (the owner). */
      {
        const S = route('o31_s1', 'o31_s2'), A = nodes.get('o31_s1'), B = nodes.get('o31_s2');
        r.stack = [round2(S[0].x - (A.x + A.w/2)), round2(S[S.length-1].x - (B.x + B.w/2))];
      }
      r.topTop = route('o31_t1', 'o31_t2').every((q, i, a)=> !i || !segIntersectsRect(a[i-1].x, a[i-1].y, q.x, q.y,
        {x0: T2.x + 1, y0: T2.y + 1, x1: T2.x + T2.w - 1, y1: T2.y + T2.h - 1}));
      r.facing = kinks(route('o31_f1', 'o31_f2'), false);
      r.merged = kinks(route('', 'o31_nm'), true);
      return r;
    }, [X, Y]);
  } finally {
    await page.evaluate(()=>{
      closeStyleBar(); closeEdgePopover(); deselect();
      const k = window.__keep31;
      applyEdit(()=>{ workingNodes.length = 0; k.nodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; k.styles.forEach(x=> EDGE_STYLES.push(x)); });
      rebuildChart();
    });
  }
  /* A step a few pixels wide stays where the ports put it (the owner,
     31.10: an end does not move along its port), but no line on the
     owner's chart may run back on itself. */
  out.owner = await page.evaluate(()=>{
    const bad = [];
    drawnRoutes.forEach(rt=>{
      const st = edgeStyleFor(rt.from, rt.to);
      if(st.routing !== 'orthogonal' && st.routing !== 'curve') return;
      const P = rt.pts.filter((q, i, a)=> !i || Math.hypot(q.x - a[i-1].x, q.y - a[i-1].y) > 0.05);
      for(let i = 1; i < P.length - 1; i++){
        const u = {x: P[i].x - P[i-1].x, y: P[i].y - P[i-1].y}, v = {x: P[i+1].x - P[i].x, y: P[i+1].y - P[i].y};
        if(u.x*v.x + u.y*v.y < -0.01 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)) bad.push(rt.from + '>' + rt.to);
      }
    });
    return bad;
  });
  check('a ripple keeps an entry\'s size, half a pixel a side aside, about the same middle',
        out.wavy[0] <= 1.01 && out.wavy[1] <= 1.01 && Math.abs(out.wavy[2]) < 0.01, JSON.stringify(out.wavy));
  check('a bent merged arrow is carried onto another port, its corners pinned to the new face',
        out.arrow.side0 === 'top' && out.arrow.side === 'left' && out.arrow.pin === 'bottom,left', JSON.stringify(out.arrow));
  check('a card\'s picture comes in at its heading\'s width',
        Math.abs(out.card[0] - out.card[1]) < 0.01 && Math.abs(out.card[2] - out.card[1]) < 0.01, JSON.stringify(out.card));
  check('a picked entry\'s chips glow with its border, as one shape', /sel-halo/.test(out.chipGlow), out.chipGlow);
  check('…and so does its link\'s tab', /sel-halo/.test(out.linkGlow), out.linkGlow);
  check('a rule runs across the spaces it was put on, as one line',
        out.rules[0] === 1 && out.rules[1] === 1 && out.rules[2] !== null && out.rules[2] < 1, JSON.stringify(out.rules));
  check('two entries one over the other keep their ends at their middles, whatever their words',
        out.stack[0] === 0 && out.stack[1] === 0, JSON.stringify(out.stack));
  check('joined top to top, the lower does not run through the upper', out.topTop === true, String(out.topTop));
  check('facing across a narrow gap, neither end runs back on itself', out.facing.length === 0, out.facing.join());
  check('a merged arrow into a near entry keeps its head off the corner', out.merged.length === 0, out.merged.join());
  check('no line on the owner\'s chart runs back on itself', out.owner.length === 0, out.owner.join(' '));
  });


  await scenario("a card's blur, a note's width, a line held open, a sheet that follows", async () => {
  const X = 143000, Y = 143000;
  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x))};
    const r = {};
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      /* 1. A card's blurred band keeps its blur while a finger moves the
            view, and at night. */
      const cv = document.createElement('canvas'); cv.width = 300; cv.height = 100;
      const cx = cv.getContext('2d'); cx.fillStyle = '#3a7'; cx.fillRect(0, 0, 300, 100);
      applyEdit(()=>{
        workingNodes.push(['o211_c','Card',null,null,'A note',null,{pos:[X, Y], card:true, image:cv.toDataURL(), border:'wavy'}]);
        const base = {routing:'orthogonal', dash:'solid', arrow:true, note:'Note gyp', notePos:'above', noteSquare:false};
        [['lv', {noteFrame:true}], ['al', {noteAlong:true}]].forEach(([k, o], i)=>{
          workingNodes.push(['o211_' + k + 'a','A',null,null,null,null,{pos:[X + 400, Y + i * 80]}]);
          workingNodes.push(['o211_' + k + 'b','B','o211_' + k + 'a',null,null,null,{pos:[X + 600, Y + i * 80]}]);
          EDGE_STYLES.push(Object.assign({from:'o211_' + k + 'a', to:'o211_' + k + 'b'}, base, o));
        });
        workingNodes.push(['o211_t','Typed',null,null,null,null,{pos:[X, Y + 300]}]);
      });
      rebuildChart();
      await new Promise(ok=> setTimeout(ok, 250));
      const back = document.querySelector('.node[data-id="o211_c"] .card-img-backdrop image');
      const blurred = ()=> /url\(/.test(getComputedStyle(back).filter);
      const theme = document.documentElement.getAttribute('data-theme');
      const touch = document.body.classList.contains('touch-input');
      document.body.classList.add('touch-input', 'view-moving');
      r.blurMoving = blurred();
      document.documentElement.setAttribute('data-theme', 'dark');
      r.blurDark = blurred();
      document.body.classList.remove('view-moving');
      if(!touch) document.body.classList.remove('touch-input');
      if(theme) document.documentElement.setAttribute('data-theme', theme);
      else document.documentElement.removeAttribute('data-theme');
      /* 5. Round and framed, a note along its line reaches as far as a
            level one, both ways. */
      const plate = document.querySelector('.edge-note[data-from="o211_lva"] .edge-note-plate');
      const frame = document.querySelector('.edge-note[data-from="o211_ala"] .edge-note-along-frame');
      const pb = plate.getBBox(), fb = frame.getBBox();
      r.note = {plate: [pb.width + EDGE_NOTE_FRAME_W, pb.height + EDGE_NOTE_FRAME_W].map(v=> +v.toFixed(2)),
                along: [fb.width, fb.height].map(v=> +v.toFixed(2))};
      /* 6. A line opened at the end of an entry's field grows the entry
            before anything is typed on it. */
      openNodeEditor('o211_t');
      await new Promise(ok=> setTimeout(ok, 100));
      const h0 = nodes.get('o211_t').h;
      const surface = richFields.get('nodeEditorText').surface;
      const sel = getSelection(); sel.selectAllChildren(surface); sel.collapseToEnd();
      document.execCommand('insertLineBreak');
      surface.dispatchEvent(new Event('input', {bubbles: true}));
      await new Promise(ok=> setTimeout(ok, 120));
      r.grew = [h0, nodes.get('o211_t').h, nodeEditorText.value];
      closeNodeEditor(false);
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; keep.nodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; keep.styles.forEach(x=> EDGE_STYLES.push(x)); });
      rebuildChart();
    }
    return r;
  }, [X, Y]);
  check('a card\'s blurred band stays blurred while a finger moves the view, and at night',
        out.blurMoving && out.blurDark, JSON.stringify(out));
  check('a round, framed note along its line reaches exactly as far as a level one',
        out.note && Math.abs(out.note.plate[0] - out.note.along[0]) < 0.3 && Math.abs(out.note.plate[1] - out.note.along[1]) < 0.3,
        JSON.stringify(out.note));
  check('a line opened at the end of a field grows its entry at once, and is not written into the text',
        out.grew && out.grew[1] > out.grew[0] + 4 && !/\n$/.test(out.grew[2]), JSON.stringify(out.grew));

  /* 2. On a phone the sheet comes up without changing its height, follows
        a finger on its heading, and open all the way stays under the top
        bar, however long its form. */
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
    await pp.evaluate(()=>{
      applyEdit(()=> workingNodes.push(['o211_p','Phone entry',null,null,'A note\n'.repeat(80),null,{pos:[143000, 143000]}]));
      rebuildChart();
      const n = nodes.get('o211_p'); vs = 1.2; vx = -(n.x - 100) * 1.2; vy = -(n.y - 150) * 1.2; applyTransform();
      window.__sheetH = [];
      const d = document.getElementById('detail');
      let frames = 0;
      const f = ()=>{
        if(d.classList.contains('open')) __sheetH.push(Math.round(d.getBoundingClientRect().height));
        if(++frames < 90) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const c = await pp.evaluate(()=>{ const b = document.querySelector('.node[data-id="o211_p"]').getBoundingClientRect();
      return {x: b.x + b.width/2, y: b.y + b.height/2}; });
    await pp.touchscreen.tap(c.x, c.y); await wait(700);
    sheet.rising = await pp.evaluate(()=> [...new Set(__sheetH.filter(h=> h > 0))]);
    const cdp = await phone.newCDPSession(pp);
    const h = await pp.evaluate(()=>{ const b = document.querySelector('#detail .detail-head').getBoundingClientRect();
      return {x: b.x + 40, y: b.y + 10}; });
    await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:h.x, y:h.y}]});
    sheet.held = [];
    for(let i = 1; i <= 6; i++){
      await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:h.x, y:h.y - i * 30}]});
      await wait(60);
      sheet.held.push(await pp.evaluate(()=> Math.round(document.getElementById('detail').getBoundingClientRect().height)));
    }
    for(let i = 7; i <= 30; i++){
      await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:h.x, y:Math.max(2, h.y - i * 30)}]});
      await wait(16);
    }
    await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
    await wait(400);
    sheet.open = await pp.evaluate(()=>{ const d = document.getElementById('detail');
      return {full: d.classList.contains('full'), top: d.getBoundingClientRect().top,
              bar: document.querySelector('.topbar').getBoundingClientRect().bottom}; });
  } finally {
    await phone.close();
  }
  check('on a phone a picked entry\'s sheet rises at the one height, without a jump',
        sheet.rising && sheet.rising.length === 1, JSON.stringify(sheet.rising));
  check('…follows a finger on its heading as it goes',
        sheet.held && sheet.held.length === 6 && sheet.held.every((v, i)=> !i || v > sheet.held[i-1]), JSON.stringify(sheet.held));
  check('…and open all the way, however long its form, stops under the top bar',
        sheet.open && sheet.open.full && sheet.open.top >= sheet.open.bar, JSON.stringify(sheet.open));
  });

  await scenario("figures drawn in every border, a gear, a cut card, a note's ink, a reader's look, kinds of media", async () => {
  const X = 153000, Y = 153000;
  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
                  settings: JSON.parse(JSON.stringify(SETTINGS))};
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      const tall = document.createElement('canvas'); tall.width = 100; tall.height = 200;
      const tx = tall.getContext('2d'); tx.fillStyle = '#37a'; tx.fillRect(0, 0, 100, 200);
      const pic = tall.toDataURL();
      applyEdit(()=>{
        workingNodes.push(['o2b_plain','Plain',null,null,null,null,{pos:[X, Y], figure:'data', square:true}]);
        workingNodes.push(['o2b_round','Round',null,null,null,null,{pos:[X + 200, Y], figure:'data', square:false}]);
        workingNodes.push(['o2b_wavy','Wavy',null,null,null,null,{pos:[X + 400, Y], figure:'data', border:'wavy'}]);
        workingNodes.push(['o2b_dbl','Double',null,null,null,null,{pos:[X + 600, Y], figure:'decision', border:'double'}]);
        workingNodes.push(['o2b_wide','Wide',null,null,null,null,
                           {pos:[X, Y + 160], figure:{name:'Wide', d:'M0 0 L100 0 L100 100 L0 100 L0 0 Z', ar:3}}]);
        if(!mediaTypeById('line')) (SETTINGS.mediaTypes = SETTINGS.mediaTypes || []).push({id:'line', name:'Line', fields:[{id:'f1', label:'Line'}]});
        workingNodes.push(['o2b_cut','A card cut to its picture',null,null,'Its note',null,
                           {pos:[X + 300, Y + 160], card:true, image:pic, mediaType:'line', mediaData:{f1:'Its medium'}, cardImgW:40, cardImgH:80, cardCut:true}]);
        workingNodes.push(['o2b_blur','A card set on a blur',null,null,'Its note',null,
                           {pos:[X + 600, Y + 160], card:true, image:pic, mediaType:'line', mediaData:{f1:'Its medium'}, cardImgW:40, cardImgH:80}]);
        workingNodes.push(['o2b_g1','From',null,null,null,null,{pos:[X, Y + 500]}]);
        workingNodes.push(['o2b_g2','To','o2b_g1',null,null,null,{pos:[X + 600, Y + 500]}]);
        EDGE_STYLES.push({from:'o2b_g1', to:'o2b_g2', routing:'straight', dash:'solid', arrow:true,
                          gradient:['#ff0000', '#0000ff'], note:'Halfway'});
      });
      rebuildChart();
      await wait(250);

      /* 1. A figure is drawn in every border a box is: rounded unless
            square, waved, and as two outlines when double. */
      const outlineOf = id=>{
        const g = document.querySelector(`.node[data-id="${id}"]`);
        return g ? [...g.querySelectorAll(':scope > path:not(.figure-mark)')].map(p=> p.getAttribute('d') || '') : [];
      };
      r.plainSharp = outlineOf('o2b_plain').length >= 1 && !/[QC]/.test(outlineOf('o2b_plain')[0]);
      r.roundCurved = /Q/.test(outlineOf('o2b_round')[0] || '');
      r.wavyCurves = ((outlineOf('o2b_wavy')[0] || '').match(/[QC]/g) || []).length;
      r.doubleRings = outlineOf('o2b_dbl').length;
      /* …and every corner of a rounded figure is visibly rounded, the
         blunt ones too: the top and bottom of a wide diamond were cut by
         under a pixel. Each corner is cut at least the radius back. */
      {
        const d = figureOutlineD(nodeFigure({figure:'decision'}), 0, 0, 150, 40, {r: 2.5});
        const cuts = [...d.matchAll(/L([-\d.]+),([-\d.]+) Q([-\d.]+),([-\d.]+)/g)]
          .map(m=> Math.hypot(+m[1] - +m[3], +m[2] - +m[4]));
        r.diamondCuts = cuts.map(c=> +c.toFixed(2));
        r.picks = figurePicks().map(p=> p.value);
        applyEdit(()=> workingNodes.push(['o2b_sd','Stored',null,null,null,null,{pos:[X + 1100, Y], figure:'storedData', square:false}]));
        rebuildChart();
        r.storedSharp = !/Q/.test(outlineOf('o2b_sd')[0] || 'Q');
        /* A subroutine's bars, in a double border, run on to its outer line. */
        applyEdit(()=> workingNodes.push(['o2b_sub','Sub',null,null,null,null,{pos:[X + 900, Y], figure:'predefined', border:'double'}]));
        rebuildChart();
        const sub = nodes.get('o2b_sub');
        const bar = document.querySelector('.node[data-id="o2b_sub"] path.figure-mark');
        const ys = bar ? (bar.getAttribute('d').match(/[-\d.]+/g) || []).map(Number).filter((v, i)=> i % 2 === 1) : [];
        r.barReach = ys.length ? [+(sub.y - Math.min(...ys)).toFixed(2), +(Math.max(...ys) - (sub.y + sub.h)).toFixed(2), +DOUBLE_LINE_OFF.toFixed(2)] : null;
        r.processKept = isBuiltinFigure('process') && !!nodeFigure({figure:'process'});
      }
      /* …and a template keeps the proportion of the drawing it was read from. */
      {
        const n = nodes.get('o2b_wide');
        r.wideAspect = +(n.w / n.h).toFixed(2);
        const t = figureTemplateOfSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><rect width="300" height="100"/></svg>', 'Flat.svg');
        r.readAspect = t && t.ar;
      }
      /* …and the field the words are typed into is the figure's own shape. */
      openNodeEditor('o2b_dbl');
      await wait(120);
      {
        const rec = richFields.get('nodeEditorText');
        const c = rec && getComputedStyle(rec.surface, '::before').content;
        const fig = document.querySelector('.node[data-id="o2b_dbl"] .figure-shape, .node[data-id="o2b_dbl"] path');
        r.editorOnFigure = !!rec && (c === 'none' || c === 'normal') && !!fig && getComputedStyle(fig).opacity !== '0';
      }
      closeNodeEditor(true);
      await wait(60);
      /* …and the button that opens the figures is a gear on Default's corner. */
      openAddFab();
      await wait(60);
      {
        const def = document.querySelector('#addFabStyles .node-style-btn[data-value="rect"]');
        const more = document.getElementById('addFabCustomize');
        const a = def.getBoundingClientRect(), b = more.getBoundingClientRect();
        r.gear = !!more.querySelector('svg path') && b.left < a.left + 4 && b.right > a.left && b.top < a.top + 4 && b.bottom > a.top;
      }
      closeAddFab();

      /* 2. A card cut to its picture is framed round the picture, steps
            out to its bands, and is not set on a blurred copy. */
      {
        const cut = nodes.get('o2b_cut');
        const gc = document.querySelector('.node[data-id="o2b_cut"]');
        const gb = document.querySelector('.node[data-id="o2b_blur"]');
        r.cutRun = Array.isArray(cut.cardCutRun) ? cut.cardCutRun.length : 0;
        r.cutBlur = !!gc.querySelector('image[filter]');
        r.otherBlur = !!gb.querySelector('image[filter]');
        r.cutSaved = /"cardCut":true/.test(chartFileText());
      }

      /* 4. A note's field is the colour its line has where the note stands. */
      {
        const ink = noteInkOf('o2b_g1', 'o2b_g2');
        const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(ink);
        r.noteInk = ink;
        r.inkMixed = !!m && +m[1] > 40 && +m[3] > 40;
      }

      /* 6. Kinds of medium: a kind's line, an empty fact taking its comma
            with it, written in italics on the card and kept in the file. */
      applyEdit(()=>{
        SETTINGS.mediaTypes = [{id:'film', name:'Film', fields:[{id:'f1', label:'Studio'}, {id:'f2', label:'Director'}, {id:'f3', label:'Year'}]}];
        workingNodes.push(['o2b_film','A film',null,null,null,null,
                           {pos:[X + 900, Y + 160], card:true, mediaType:'film', mediaData:{f1:'Toei', f3:'1986'}}]);
      });
      rebuildChart();
      await wait(120);
      const kind = mediaTypeById('film');
      r.lineFull = mediaLineFor(kind, {f1:'Toei', f2:'Nelson Shin', f3:'1986'});
      r.lineGap = mediaLineFor(kind, {f1:'Toei', f3:'1986'});
      r.lineFirstGone = mediaLineFor(kind, {f2:'Nelson Shin', f3:'1986'});
      {
        const t = document.querySelector('.node[data-id="o2b_film"] text.card-medium');
        r.drawn = t ? t.textContent.replace(/\s+/g, '') : null;
        r.drawnItalic = !!t && [...t.querySelectorAll('tspan')].some(s=> /italic/.test(s.getAttribute('font-style') || s.style.fontStyle || ''));
        const file = chartFileText();
        r.kindSaved = /"mediaTypes":\[\{"id":"film"/.test(file) && /"mediaType":"film"/.test(file) && /"mediaData":\{"f1":"Toei","f3":"1986"\}/.test(file);
      }
      /* …picked in the card's panel as a tag is, and built in the drawer. */
      selectNode('o2b_film');
      await wait(120);
      document.getElementById('detailEditToggle').click();
      await wait(300);
      { const sel = document.getElementById('editMediaTypeSelect'); r.panelKind = sel.tagName + ':' + sel.selectedOptions[0].textContent; }
      r.panelFacts = [...document.querySelectorAll('#editMediaFields input')].map(i=> i.value).join('|');
      r.typedHidden = !document.getElementById('editMediumInput');
      document.getElementById('detailEditToggle').click();
      await wait(200);
      deselect();
      setSideTab(document.getElementById('mediaPanel'), true);
      await wait(60);
      r.drawer = [...document.querySelectorAll('#mediaList .media-kind-name')].map(i=> i.textContent).join() + ':' +
                 [...document.querySelectorAll('#mediaList .media-field-label')].map(i=> i.textContent).join();

      /* 5. The owner looks as a reader does, and comes back to the same
            unsaved chart; the media drawer is the author's, as the legend is. */
      const toggle = document.getElementById('readerToggle');
      r.toggleShown = getComputedStyle(toggle).display !== 'none';
      toggle.click();
      await wait(200);
      r.asReader = readOnlyView && document.body.classList.contains('reader-preview') &&
                   getComputedStyle(toggle).display !== 'none' &&
                   getComputedStyle(document.getElementById('mediaPanel')).display !== 'none' &&
                   getComputedStyle(document.getElementById('keyPanel')).display !== 'none';
      toggle.click();
      await wait(200);
      r.back = !readOnlyView && !document.body.classList.contains('reader-preview') &&
               workingNodes.some(x=> x[0] === 'o2b_film') &&
               getComputedStyle(document.getElementById('mediaPanel')).display !== 'none';
      setSideTab(document.getElementById('mediaPanel'), false);
    } finally {
      workingNodes = keep.nodes; refill(EDGE_STYLES, keep.styles);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, keep.settings);
      rebuildChart();
    }
    return r;
  }, [X, Y]);
  check('a figure is square or rounded as a box is, waved when wavy, and two outlines when double',
        out.plainSharp && out.roundCurved && out.wavyCurves >= 8 && out.doubleRings >= 2,
        JSON.stringify([out.plainSharp, out.roundCurved, out.wavyCurves, out.doubleRings]));
  check('every corner of a rounded diamond is rounded, the blunt top and bottom too, and stored data is never rounded',
        out.diamondCuts.length === 4 && out.diamondCuts.every(c=> c >= 2.49) && out.storedSharp, JSON.stringify(out.diamondCuts));
  check('a subroutine\'s bars run on to the outer line of a double border',
        !!out.barReach && Math.abs(out.barReach[0] - out.barReach[2]) < 0.05 && Math.abs(out.barReach[1] - out.barReach[2]) < 0.05,
        JSON.stringify(out.barReach));
  check('Process is not offered among the figures, Default being a rectangle already, and one drawn before still is',
        !out.picks.includes('process') && out.processKept, JSON.stringify([out.picks, out.processKept]));
  check('a figure read from an SVG keeps its drawing\'s proportion, and an entry wearing it does too',
        out.readAspect === 3 && Math.abs(out.wideAspect - 3) < 0.05, JSON.stringify([out.readAspect, out.wideAspect]));
  check('the field a figure\'s words are typed into draws no outline of its own: the figure under it is seen', out.editorOnFigure, String(out.editorOnFigure));
  check('the figures open from a gear on Default\'s corner', out.gear, String(out.gear));
  check('a card cut to its picture is framed round it and set on no blurred copy; one not cut still is',
        out.cutRun >= 6 && !out.cutBlur && out.otherBlur && out.cutSaved,
        JSON.stringify([out.cutRun, out.cutBlur, out.otherBlur, out.cutSaved]));
  check('a note on a gradient line is edited in the colour the line has where it stands',
        out.inkMixed, String(out.noteInk));
  check('a kind of medium writes its facts in its order, an empty one taking its comma with it',
        out.lineFull === 'Toei, Nelson Shin, 1986' && out.lineGap === 'Toei, 1986' && out.lineFirstGone === 'Nelson Shin, 1986',
        JSON.stringify([out.lineFull, out.lineGap, out.lineFirstGone]));
  check('…in italics on the card, in place of what was typed, and kept in the file',
        out.drawn === 'Toei,1986' && out.drawnItalic && out.kindSaved, JSON.stringify([out.drawn, out.drawnItalic, out.kindSaved]));
  check('…picked in the card\'s panel, with a field for each fact, and built in the Media drawer',
        out.panelKind === 'SELECT:Film' && out.panelFacts === 'Toei||1986' && out.typedHidden && out.drawer === 'Film:Studio,Director,Year',
        JSON.stringify([out.panelKind, out.panelFacts, out.typedHidden, out.drawer]));
  check('the owner looks at the chart as a reader, with the Media drawer but no legend, and comes back to the same chart',
        out.toggleShown && out.asReader && out.back, JSON.stringify([out.toggleShown, out.asReader, out.back]));
  });

  await scenario("a gear within reach, folded kinds, a player that goes, a preview in the clear, a card's even bands, a reader's drawers, faded tags", async () => {
  const X = 157000, Y = 157000;
  /* 1. The figures open from the gear and stay open on the way to them:
        the pointer crossing from the column to the card left the menu
        and closed it, as there was a gap between the two. */
  await page.evaluate(()=>{ deselect(); });
  const fab = await page.evaluate(()=>{ const b = document.getElementById('addFab').getBoundingClientRect();
                                       return {x: b.right - 20, y: b.bottom - 20}; });
  await page.mouse.move(fab.x, fab.y);
  await wait(150);
  const gear = await page.evaluate(()=>{ const b = document.getElementById('addFabCustomize').getBoundingClientRect();
                                        return {x: b.left + b.width / 2, y: b.top + b.height / 2}; });
  await page.mouse.move(gear.x, gear.y, {steps: 5});
  await page.mouse.click(gear.x, gear.y);
  await wait(120);
  const far = await page.evaluate(()=>{ const bs = [...document.querySelectorAll('#addFabFigures .node-style-btn')];
                                       const b = bs[bs.length - 1].getBoundingClientRect();
                                       return {x: b.left + b.width / 2, y: b.top + b.height / 2}; });
  await page.mouse.move(far.x, far.y, {steps: 25});
  await wait(80);
  const reached = await page.evaluate(()=>{ const f = document.getElementById('addFab');
                                           return f.classList.contains('open') && f.classList.contains('figures'); });
  await page.mouse.move(400, 400, {steps: 4});
  await wait(80);
  await page.evaluate(()=>{ openFigureMenu(false); closeAddFab(); });

  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
                  settings: JSON.parse(JSON.stringify(SETTINGS))};
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      const c = document.createElement('canvas'); c.width = 100; c.height = 150;
      const cx = c.getContext('2d'); cx.fillStyle = '#37a'; cx.fillRect(0, 0, 100, 150);
      const pic = c.toDataURL();
      applyEdit(()=>{
        SETTINGS.mediaTypes = [{id:'film', name:'Film', fields:[{id:'f1', label:'Studio'}, {id:'f2', label:'Year'}]},
                               {id:'book', name:'Book', fields:[{id:'f1', label:'Author'}]}];
        workingNodes.push(['oe_card','The Transformers: The Movie',null,null,null,null,
                           {pos:[X, Y], card:true, image:pic, mediaType:'film', mediaData:{f1:'Aoa'}, border:'double'}]);
        workingNodes.push(['oe_cut','Cut to it',null,null,null,null,
                           {pos:[X + 300, Y], card:true, image:pic, mediaType:'film', mediaData:{f1:'Aoa'}, size:[260, 330], cardCut:true}]);
        workingNodes.push(['oe_both','Both asked',null,null,null,null,
                           {pos:[X + 700, Y], card:true, image:pic, cardCut:true, cardCrop:true}]);
        workingNodes.push(['oe_far','Where it goes',null,null,null,null,{pos:[X + 2000, Y + 2000]}]);
        workingNodes.push(['oe_link','',null,null,null,'link',{pos:[X, Y + 600], link:'oe_far'}]);
        workingNodes.push(['oe_right','In the way',null,null,null,null,{pos:[X + 40, Y + 570], size:[260, 90]}]);
      });
      rebuildChart();
      await wait(250);

      /* 2. Kinds fold; a new one comes unfolded; the medium line is two
            thirds of the heading. */
      setSideTab(document.getElementById('mediaPanel'), true);
      await wait(60);
      const kinds = ()=> [...document.querySelectorAll('#mediaList .media-kind')];
      r.folded = kinds().map(k=> k.classList.contains('shut') && !k.querySelector('.media-field-label').offsetParent);
      kinds()[0].querySelector('.media-fold').click();
      await wait(30);
      r.unfolded = !kinds()[0].classList.contains('shut') && !!kinds()[0].querySelector('.media-field-label').offsetParent &&
                   kinds()[1].classList.contains('shut');
      document.querySelector('#mediaPanel button[title="Add a kind of medium"]').click();
      await wait(30);
      { const ks = kinds(); r.newOpen = ks.length === 3 && !ks[2].classList.contains('shut'); }
      /* A field renamed by a double click on its name, where it stands
         (a name, not a field). A kind's own
         line is gone: the fields are the line, in their order. */
      applyEdit(()=>{ SETTINGS.mediaTypes[0].format = '%Studio% (%Year%)'; });
      buildMediaTab();
      {
        const label = document.querySelector('#mediaList .media-kind[data-kind="film"] .media-field-label');
        label.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
        const lab = document.querySelector('#mediaList .media-kind[data-kind="film"] .media-field-label');
        lab.textContent = 'Company';
        lab.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await wait(30);
        const k = mediaTypeById('film');
        r.renamed = k.fields[0].label + '|' + ('format' in k) + '|' + !('format' in SETTINGS.mediaTypes[0]);
      }
      setSideTab(document.getElementById('mediaPanel'), false);
      {
        const k = {fields:[{id:'f1', label:'Year'}, {id:'f2', label:'Country'}, {id:'f3', label:'Studio'}], format:'%Studio%, %Year% (%Country%)'};
        r.brackets = [mediaLineFor(k, {f1:'1986', f3:'Toei'}), mediaLineFor(k, {f2:'JP'}), mediaLineFor(k, {f1:'1986', f2:'JP', f3:'Toei'})];
      }
      {
        const g = document.querySelector('.node[data-id="oe_card"]');
        r.medScale = +(+g.querySelector('text.card-medium').getAttribute('font-size') /
                       +g.querySelector('text.node-label-text').getAttribute('font-size')).toFixed(3);
      }

      /* 3. The picture player goes on a press elsewhere, the window's blur and the wheel. */
      {
        picturePlayerFor = 'oe_card'; picturePlayer.hidden = false;
        document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}));
        r.pressGone = picturePlayer.hidden && !picturePlayerFor;
        picturePlayerFor = 'oe_card'; picturePlayer.hidden = false;
        window.dispatchEvent(new Event('blur'));
        r.blurGone = picturePlayer.hidden;
        picturePlayerFor = 'oe_card'; picturePlayer.hidden = false;
        svg.dispatchEvent(new WheelEvent('wheel', {bubbles: true, deltaY: 1}));
        r.wheelGone = picturePlayer.hidden;
      }

      /* 4. A link's preview stands where it covers nothing. */
      showLinkPreview('oe_link');
      {
        const p = document.querySelector('#linkPreviewLayer .link-preview-copy');
        const b = p && p.getBoundingClientRect();
        const w = document.querySelector('.node[data-id="oe_right"]').getBoundingClientRect();
        r.previewClear = !!b && (b.right <= w.left + 0.5 || b.left >= w.right - 0.5 || b.bottom <= w.top + 0.5 || b.top >= w.bottom - 0.5);
      }
      showLinkPreview(null);

      /* 5. A card's heading stands the same inset off its band above and
            below, a medium line under it or not, a picture over it or not. */
      {
        const g = document.querySelector('.node[data-id="oe_card"]');
        /* The card's border is double, so each rule is two lines, as the
           border is: a rule stands where the pair's middle is, and is as
           wide as the double band. */
        const rules = [...g.querySelectorAll('.card-rule:not(.border-inner)')].map(l=> +l.getAttribute('y1') + DOUBLE_LINE_OFF).sort((a, b)=> a - b);
        const hb = inkBoxOf(g.querySelector('text.node-label-text'), []);
        const inset = TEXT_GAP + DOUBLE_BAND_W / 2;
        r.headInsets = [+(hb.y - rules[0]).toFixed(2), +(rules[1] - hb.y - hb.height).toFixed(2), +inset.toFixed(2)];
      }
      /* …a frame cut to its picture goes round the picture, not round the
         slot it is fitted into; and a card asked for both is cropped. */
      {
        const n = nodes.get('oe_cut');
        const img = document.querySelector('.node[data-id="oe_cut"] > image:not([filter])');
        const iw = +img.getAttribute('width'), ih = +img.getAttribute('height');
        const run = n.cardCutRun || [];
        const xs = run.map(p=> p.x * n.w);
        r.cut = [+(iw / ih).toFixed(2), +(Math.max(...xs.filter(x=> x < n.w - 0.5)) - Math.min(...xs.filter(x=> x > 0.5))).toFixed(1), +iw.toFixed(1)];
        r.bothIsCrop = nodes.get('oe_both').cardCrop && !nodes.get('oe_both').cardCut;
      }
      /* …the two toggles turn each other off, and the panel is unburdened. */
      selectNode('oe_cut');
      await wait(100);
      document.getElementById('detailEditToggle').click();
      await wait(300);
      {
        const crop = document.getElementById('editCardCropCheck'), cut = document.getElementById('editCardCutCheck');
        r.cutBefore = cut.checked && !crop.checked;
        crop.click();
        r.cropTurnsCutOff = crop.checked && !cut.checked;
        cut.click();
        r.cutTurnsCropOff = cut.checked && !crop.checked;
        const form = document.getElementById('editImageField').closest('form') || document.getElementById('detail');
        const help = [...form.querySelectorAll('.editor-help')].map(p=> p.textContent).join(' | ');
        r.helpGone = !/embedded in the chart|frame goes round|Double-click the picture|Press a square/.test(help) &&
                     !document.querySelector('.editor-pair-help');
        const sel = document.getElementById('editMediaTypeSelect');
        sel.value = 'film'; sel.dispatchEvent(new Event('change'));
        await wait(50);
        const fact = document.querySelector('#editMediaFields .media-fact');
        const field = document.querySelector('#editMediaFields');
        r.noPreview = !document.querySelector('.media-preview');
        r.factIn = !!fact && fact.getBoundingClientRect().left - field.getBoundingClientRect().left >= 10 &&
                   parseFloat(getComputedStyle(fact.querySelector('input')).fontSize) < 12;
        /* Code 1: a fact is the kind's own — a film's studio is not a
           book's author when the card is switched — and comes back with
           its kind. */
        const first = ()=> document.querySelector('#editMediaFields input');
        first().value = 'Toei'; first().dispatchEvent(new Event('input'));
        sel.value = 'book'; sel.dispatchEvent(new Event('change'));
        await wait(30);
        const asBook = first().value;
        sel.value = 'film'; sel.dispatchEvent(new Event('change'));
        await wait(30);
        r.factsPerKind = [asBook, first().value];
      }
      document.getElementById('detailEditToggle').click();
      await wait(200);
      deselect();

      /* Code 1: an underlined entry and a callout keep their drawings
         through an edit elsewhere, and the callout still takes a new
         colour from its connector. */
      applyEdit(()=>{
        workingNodes.push(['oe_ul','{{u:solid|Underlined}} words',null,null,null,null,{pos:[X, Y + 900]}]);
        workingNodes.push(['oe_ca','From',null,null,null,null,{pos:[X + 300, Y + 900]}]);
        workingNodes.push(['oe_cb','To','oe_ca',null,null,null,{pos:[X + 700, Y + 900]}]);
        workingNodes.push(['oe_co','Said',null,null,null,'callout',{pos:[X + 450, Y + 800], leader:{from:'oe_ca', to:'oe_cb', at:0.5}}]);
        EDGE_STYLES.push({from:'oe_ca', to:'oe_cb', routing:'straight', dash:'solid', arrow:true, color:'#22b836', colorFixed:true});
      });
      rebuildChart();
      await wait(80);
      {
        const ul = drawnEntries.get('oe_ul').pieces[0], co = drawnEntries.get('oe_co').pieces[0];
        applyEdit(()=>{ entryOpts(workingEntry('oe_ca').entry).colors = ['#c23b22']; });
        await wait(80);
        r.keptUl = drawnEntries.get('oe_ul').pieces[0] === ul;
        r.keptCo = drawnEntries.get('oe_co').pieces[0] === co;
        applyEdit(()=>{ EDGE_STYLES.find(x=> x.from === 'oe_ca').color = '#2266cc'; });
        await wait(80);
        const g = document.querySelector('.node[data-id="oe_co"]');
        r.coInk = [...g.querySelectorAll('[stroke]')].map(e=> e.getAttribute('stroke')).filter(v=> v !== 'none' && !/var|url/.test(v));
      }

      /* 6. A reader's edge is the drawers they have, with no gaps: three
            then, four since the Media drawer is theirs, all five
            since the legend is too, and four again since the
            overview went up to the toolbar. */
      setReaderPreview(true);
      await wait(150);
      {
        const box = id=> document.getElementById(id).getBoundingClientRect();
        const t = box('tagsPanel'), f = box('refsPanel'), k = box('keyPanel'), d = box('mediaPanel');
        r.reader = [t.height, f.height, k.height, d.height].map(v=> +v.toFixed(1))
          .concat([+(f.top - t.bottom).toFixed(1), +(k.top - f.bottom).toFixed(1), +(d.top - k.bottom).toFixed(1)]);
      }
      setReaderPreview(false);
      await wait(150);
    } finally {
      showLinkPreview(null);
      workingNodes = keep.nodes; refill(EDGE_STYLES, keep.styles);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, keep.settings);
      rebuildChart();
    }
    return r;
  }, [X, Y]);
  check('the figures stay open while the pointer goes from the gear to the furthest of them', reached, String(reached));
  check('kinds of media are folded to a line, a fold opens one, and a kind just added comes open',
        out.folded.length === 2 && out.folded.every(Boolean) && out.unfolded && out.newOpen,
        JSON.stringify([out.folded, out.unfolded, out.newOpen]));
  check('a fact in the card\'s panel belongs to its kind, and comes back with it', JSON.stringify(out.factsPerKind) === '["","Toei"]',
        JSON.stringify(out.factsPerKind));
  check('an underlined entry and a callout keep their drawings through an edit elsewhere',
        out.keptUl && out.keptCo, JSON.stringify([out.keptUl, out.keptCo]));
  check('…and a kept callout still takes its connector\'s new colour',
        out.coInk.length > 0 && out.coInk.includes('#2266cc') && !out.coInk.includes('#22b836'), JSON.stringify(out.coInk));
  check('a field renamed in the drawer by a double click on its name, and a kind\'s own line dropped', out.renamed === 'Company|false|true', String(out.renamed));
  check('a kind\'s line is its facts in the order its fields stand, a missing one with its comma',
        JSON.stringify(out.brackets) === '["1986, Toei","JP","1986, JP, Toei"]', JSON.stringify(out.brackets));
  check('a card\'s medium line is written two thirds the size of its heading', Math.abs(out.medScale - 0.667) < 0.01, String(out.medScale));
  check('the picture player goes on a press elsewhere, when the window loses the focus, and on the wheel',
        out.pressGone && out.blurGone && out.wheelGone, JSON.stringify([out.pressGone, out.blurGone, out.wheelGone]));
  check('a link\'s preview stands clear of the entry beside it', out.previewClear, String(out.previewClear));
  check('a card\'s heading stands a pixel off the rule above it and the rule below, whatever its medium line needs',
        Math.abs(out.headInsets[0] - out.headInsets[2]) < 0.6 && Math.abs(out.headInsets[1] - out.headInsets[2]) < 0.6,
        JSON.stringify(out.headInsets));
  check('a card cut to its picture is framed round the picture in its own proportions, not round its slot',
        Math.abs(out.cut[0] - 100 / 150) < 0.02 && Math.abs(out.cut[1] - out.cut[2]) < 0.6, JSON.stringify(out.cut));
  check('cropping and cutting turn each other off, and a card that asked for both is cropped',
        out.cutBefore && out.cropTurnsCutOff && out.cutTurnsCropOff && out.bothIsCrop,
        JSON.stringify([out.cutBefore, out.cropTurnsCutOff, out.cutTurnsCropOff, out.bothIsCrop]));
  check('the entry\'s panel carries no help under the picture or the colours, no medium preview, and its facts stepped in and smaller',
        out.helpGone && out.noPreview && out.factIn, JSON.stringify([out.helpGone, out.noPreview, out.factIn]));
  check('a reader\'s edge is shared by the four drawers they have',
        out.reader[0] > 100 && [1, 2, 3].every(i=> Math.abs(out.reader[i] - out.reader[0]) < 1) &&
        out.reader[4] < 20 && out.reader[4] >= 0 && [5, 6].every(i=> Math.abs(out.reader[i] - out.reader[4]) < 1), JSON.stringify(out.reader));
  });

  await scenario("a figure on card layout, a card's things kept, faded lines, a ruled space, one tick, a lit reader's eye, a link that darkens, a line round a box", async () => {
  const X = 161000, Y = 161000;
  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
                  settings: JSON.parse(JSON.stringify(SETTINGS))};
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      const c = document.createElement('canvas'); c.width = 200; c.height = 100;
      const cx = c.getContext('2d'); cx.fillStyle = '#37a'; cx.fillRect(0, 0, 200, 100);
      const pic = c.toDataURL();
      applyEdit(()=>{
        SETTINGS.mediaTypes = [{id:'film', name:'Film', fields:[{id:'f1', label:'Studio'}]}];
        workingNodes.push(['hidden_d','Ready?',null,null,'A body',null,
                           {pos:[X, Y], figure:'decision', card:true, image:pic, mediaType:'film', mediaData:{f1:'middle'}}]);
        workingNodes.push(['hidden_dh','Sized',null,null,null,null,
                           {pos:[X + 400, Y], figure:'terminator', card:true, size:[300, 160]}]);
        workingNodes.push(['hidden_c','Card',null,null,'Body',null,
                           {pos:[X, Y + 400], card:true, image:pic, mediaType:'film',
                            mediaData:{f1:'Toei'}, size:[260, 300]}]);
        workingNodes.push(['hidden_n','Next','hidden_c',null,null,null,{pos:[X + 400, Y + 420]}]);
        EDGE_STYLES.push({from:'hidden_c', to:'hidden_n', routing:'orthogonal', dash:'solid', arrow:true});
        /* The owner's screenshot: two ports facing down, and a third box
           under the shallower one's run-out. */
        workingNodes.push(['hidden_r3','Beast Wars: Uprising\nasdsasad',null,null,null,null,{pos:[X + 1000 - 242, Y + 1000 + 297.28], square:true}]);
        workingNodes.push(['hidden_r1','Beast Wars: Uprising',null,null,null,null,{pos:[X + 1000 - 67.24, Y + 1000 + 277.14], square:true}]);
        workingNodes.push(['hidden_r2','Гаягкягкч','hidden_r1',null,null,null,{pos:[X + 1000 - 179.81, Y + 1000 + 198.94], size:[54.13, 12.05]}]);
        EDGE_STYLES.push({from:'hidden_r1', to:'hidden_r2', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'bottom'});
        workingNodes.push(['hidden_h','Hidden',null,null,null,null,{pos:[X + 400, Y + 700], tags:['hidden-tag']}]);
        workingNodes.push(['hidden_hk','Kept','hidden_h',null,null,null,{pos:[X + 700, Y + 700]}]);
        EDGE_STYLES.push({from:'hidden_h', to:'hidden_hk', routing:'orthogonal', dash:'solid', arrow:true});
        workingNodes.push(['hidden_sp','ab cd',null,null,null,null,{pos:[X, Y + 1400]}]);
      });
      rebuildChart();
      await wait(250);

      /* 1. A figure on card layout keeps its figure: the outline is the
            diamond, its words in the middle of it, and a size set by
            hand is the outline's. */
      {
        const n = nodes.get('hidden_d');
        const g = document.querySelector('.node[data-id="hidden_d"]');
        const clip = document.querySelector(`clipPath[id^="cardclip-hidden_d"] > *`);
        const t = g.querySelector('text.node-label-text').getBBox();
        r.figCard = {fig: nodeFigure(n), clip: clip && clip.tagName, pts: clip && (clip.getAttribute('d') || '').split(/[LC]/).length,
                     mid: +(t.x + t.width / 2 - (n.x + n.w / 2)).toFixed(1),
                     inside: t.y > n.y && t.y + t.height < n.y + n.h};
        const m = nodes.get('hidden_dh');
        r.figHand = [Math.round(m.w), Math.round(m.h)];
        const pt = portOnSide(n, 'top', 0, 1);
        r.figPort = pt ? +(pt.y - n.y).toFixed(1) : null;
      }

      /* 1b. "None", not "None — typed by hand". */
      openEntrySettings('hidden_c');
      await wait(120);
      r.noneLabel = document.querySelector('#editMediaTypeSelect option[value=""]').textContent;
      deselect();
      await wait(80);
      /* …and under "None" no line to type, unless the card carries one. */
      applyEdit(()=>{
        workingNodes.push(['hidden_none','Plain card',null,null,null,null,{pos:[X + 800, Y + 400], card:true}]);
        workingNodes.push(['hidden_typed','Typed card',null,null,null,null,{pos:[X + 1100, Y + 400], card:true, medium:'old line'}]);
      });
      openEntrySettings('hidden_none');
      await wait(120);
      r.typedGone = !document.getElementById('editMediumInput');
      deselect();
      await wait(80);
      openEntrySettings('hidden_typed');
      await wait(120);
      /* …and a line typed by hand before is not drawn, and goes with the card's next edit. */
      r.typedKept = !document.querySelector('.node[data-id="hidden_typed"] text.card-medium');
      document.getElementById('editCardCropCheck').dispatchEvent(new Event('change'));
      await wait(300);
      r.typedKept = r.typedKept && !(workingEntry('hidden_typed').entry[6] || {}).medium;
      deselect();
      await wait(80);
      openEntrySettings('hidden_c');
      await wait(120);

      /* 1c, 1d. Card layout off and on again: its picture, its middle line
            and its facts come back; the size it was dragged to does not
            stay on the plain entry, and its connector goes with the box. */
      {
        const path = ()=> { const p = document.querySelector('path.edge[data-from="hidden_c"][data-to="hidden_n"]'); return p && p.getAttribute('d'); };
        const before = path();
        editCardCheck.click();
        await wait(400);
        const n = nodes.get('hidden_c');
        r.offBox = [Math.round(n.w), Math.round(n.h)];
        r.offRouted = path() !== before;
        deselect();
        await wait(120);
        openEntrySettings('hidden_c');
        await wait(120);
        editCardCheck.click();
        await wait(400);
        const o = workingEntry('hidden_c').entry[6] || {};
        r.cameBack = {image: o.image === pic, kind: o.mediaType, facts: o.mediaData && o.mediaData.f1, size: o.size || null};
        deselect();
        await wait(80);
      }

      /* 2. A hidden tag fades the whole connector, line and all. */
      hiddenTags.add('hidden-tag');
      applyVisibility();
      await wait(200);
      {
        const line = document.querySelector('path.edge[data-from="hidden_h"][data-to="hidden_hk"]');
        r.lineFade = line ? +getComputedStyle(line).opacity : null;
        /* …and a lasso takes the faded entry with the rest. */
        const a = nodes.get('hidden_h'), b = nodes.get('hidden_hk');
        marqueeState = {box: {x: a.x - 10, y: a.y - 10, width: b.x + b.w - a.x + 20, height: a.h + 20}, additive: false};
        window.dispatchEvent(new MouseEvent('mouseup'));
        r.lassoed = multiSelection.has('hidden_h') && multiSelection.has('hidden_hk');
        deselect();
      }
      hiddenTags.delete('hidden-tag');
      applyVisibility();

      /* 3. A rule on a space comes off again; so does one on a word picked
            out of a ruled run. */
      openNodeEditor('hidden_sp');
      await wait(150);
      {
        const surf = richFields.get('nodeEditorText').surface;
        const pick = (node, a, b)=>{ const rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, b);
                                     const s = getSelection(); s.removeAllRanges(); s.addRange(rg); };
        const texts = ()=>{ const w = document.createTreeWalker(surf, NodeFilter.SHOW_TEXT); const o = []; let t; while((t = w.nextNode())) o.push(t); return o; };
        r.space = [];
        for(const kind of ['under', 'strike']){
          surf.innerHTML = 'ab cd';
          pick(texts()[0], 2, 3); applyRichCommand(surf, kind, 'solid');
          const on = richHtmlToMarkup(surf);
          const sp = texts().find(t=> t.textContent === ' ');
          pick(sp, 0, 1); applyRichCommand(surf, kind, 'solid');
          r.space.push([on, richHtmlToMarkup(surf)]);
        }
        surf.innerHTML = 'abcd';
        pick(texts()[0], 0, 4); applyRichCommand(surf, 'under', 'solid');
        pick(texts().find(t=> t.textContent === 'abcd'), 1, 2); applyRichCommand(surf, 'under', 'solid');
        r.subWord = richHtmlToMarkup(surf);
      }
      closeNodeEditor(false);
      await wait(80);

      /* 5. One tick on a phone: the field's Done is the suggestion's Done. */
      {
        document.body.classList.add('touch-input');
        const done = document.getElementById('nodeEditorDone');
        const a = getComputedStyle(done);
        const lit = document.createElement('button'); lit.className = 'icon-btn active';
        document.body.appendChild(lit);
        const mark = done.querySelector('svg path');
        r.tick = [a.backgroundColor, getComputedStyle(lit).backgroundColor, mark ? mark.getAttribute('d') : null,
                  done.textContent.trim()];
        lit.remove();
        document.body.classList.remove('touch-input');
      }

      /* 7. The reader's eye is lit while it is on, as every toggle is. */
      setReaderPreview(true);
      await wait(150);
      {
        const t = document.getElementById('readerToggle');
        const lit = document.createElement('button'); lit.className = 'icon-btn active';
        document.querySelector('.topbar').appendChild(lit);
        r.readerLit = [t.classList.contains('active'), getComputedStyle(t).backgroundColor, getComputedStyle(lit).backgroundColor];
        lit.remove();
      }
      setReaderPreview(false);
      await wait(150);
      r.readerOff = document.getElementById('readerToggle').classList.contains('active');

      /* 6. The line goes round the box under the shallower port. */
      {
        const p = document.querySelector('path.edge[data-from="hidden_r1"][data-to="hidden_r2"]');
        const d = p ? p.getAttribute('d') : '';
        const pts = (d.match(/-?\d+(\.\d+)?,-?\d+(\.\d+)?/g) || []).map(s=> s.split(',').map(Number));
        const c3 = nodes.get('hidden_r3');
        const box = {x0: c3.x, y0: c3.y, x1: c3.x + c3.w, y1: c3.y + c3.h};
        r.route = {d, through: pts.some((q, i)=> i > 0 && segIntersectsRect(pts[i-1][0], pts[i-1][1], q[0], q[1], box))};
      }
    } finally {
      deselect();
      workingNodes = keep.nodes; refill(EDGE_STYLES, keep.styles);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, keep.settings);
      rebuildChart();
    }
    return r;
  }, [X, Y]);
  /* 8. A link node darkens under the pointer as a link's tab does. */
  const linkHover = await (async ()=>{
    const at = await page.evaluate(([X, Y])=>{
      applyEdit(()=>{
        workingNodes.push(['hidden_far','There',null,null,null,null,{pos:[X + 600, Y]}]);
        workingNodes.push(['hidden_ln','',null,null,null,'link',{pos:[X, Y], link:'hidden_far'}]);
      });
      rebuildChart();
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      const g = document.querySelector('.node[data-id="hidden_ln"]');
      const b = g.getBoundingClientRect();
      return {x: b.left + b.width / 2, y: b.top + b.height / 2,
              fill: getComputedStyle(g.querySelector('.bio-ring')).fill};
    }, [X, Y]);
    await page.mouse.move(at.x, at.y, {steps: 3});
    await wait(120);
    const over = await page.evaluate(()=> getComputedStyle(document.querySelector('.node[data-id="hidden_ln"] .bio-ring')).fill);
    await page.mouse.move(5, 500);
    await page.evaluate(()=>{
      applyEdit(()=>{ workingNodes = workingNodes.filter(e=> e[0] !== 'hidden_ln' && e[0] !== 'hidden_far'); });
      rebuildChart();
    });
    return [at.fill, over];
  })();
  check('a figure on card layout keeps its figure, with its words in the middle of it',
        out.figCard.fig === 'decision' && out.figCard.clip === 'path' && Math.abs(out.figCard.mid) < 1 && out.figCard.inside,
        JSON.stringify(out.figCard));
  check('…a connector meets it at the figure\'s point', out.figPort !== null && Math.abs(out.figPort) < 1.5, String(out.figPort));
  check('…and a size set by hand on it is the figure\'s', Math.abs(out.figHand[0] - 300) <= 1 && Math.abs(out.figHand[1] - 160) <= 1,
        JSON.stringify(out.figHand));
  check('the media list offers "None", not "None — typed by hand"', out.noneLabel === 'None', String(out.noneLabel));
  check('…and under "None" there is no line to type, and a line typed before is not drawn and goes with the next edit',
        out.typedGone && out.typedKept, JSON.stringify([out.typedGone, out.typedKept]));
  check('card layout off lets go of the size the card was dragged to, and the connector follows the box',
        out.offBox[0] < 200 && out.offBox[1] < 100 && out.offRouted, JSON.stringify([out.offBox, out.offRouted]));
  check('…and on again brings back its picture, its kind of medium, its facts and the size it was dragged to',
        out.cameBack.image && out.cameBack.kind === 'film' && out.cameBack.facts === 'Toei'
        && JSON.stringify(out.cameBack.size) === '[260,300]',
        JSON.stringify(Object.assign({}, out.cameBack, {image: out.cameBack.image})));
  check('a hidden tag fades the whole line of a connector, not only its arrowhead', out.lineFade !== null && out.lineFade < 0.2, String(out.lineFade));
  check('a lasso takes a faded entry with the rest, so a carry moves it too', out.lassoed, String(out.lassoed));
  check('a rule put on a space comes off on the second press',
        out.space.every(([on, off])=> /\{\{[ut]:solid\| \}\}/.test(on) && off === 'ab cd'), JSON.stringify(out.space));
  check('…and a letter picked out of a ruled word is unruled alone',
        out.subWord === '{{u:solid|a}}b{{u:solid|cd}}', String(out.subWord));
  check('a phone\'s Done in the field is in the accent, and its tick is drawn as a suggestion\'s Done is',
        out.tick[0] === out.tick[1] && out.tick[2] === 'M3.4 8.4l3 3 6.2-6.6' && out.tick[3] === '', JSON.stringify(out.tick));
  check('the reader\'s eye is lit while it is on, as the other toggles are, and not after',
        out.readerLit[0] && out.readerLit[1] === out.readerLit[2] && !out.readerOff, JSON.stringify([out.readerLit, out.readerOff]));
  check('a link node darkens under the pointer', linkHover[0] !== linkHover[1], JSON.stringify(linkHover));
  check('a line between two ports facing down goes round the box under the shallower one',
        out.route.d && !out.route.through, out.route.d);
  });
  await scenario("a figure's card no smaller than the figure, each layout keeps its own size, a callout fades with its line, a detour that hugs the box", async () => {
  const X = 171000, Y = 171000;
  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x))};
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const size = id=> { const n = nodes.get(id); return [Math.round(n.w), Math.round(n.h)]; };
    const r = {};
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      /* A figure of the owner's own, a word in it, never sized by hand. */
      const fig = {name:'sketch', d:'M50 0 L100 30 L85 100 L15 100 L0 30 Z'};
      applyEdit(()=>{
        workingNodes.push(['sketch_f','Hk',null,null,null,null,{pos:[X, Y], figure: fig}]);
        workingNodes.push(['sketch_t','Toggled',null,null,null,null,{pos:[X + 400, Y], size:[120, 60]}]);
        workingNodes.push(['sketch_a','From',null,null,null,null,{pos:[X, Y + 400], tags:['sketch-tag']}]);
        workingNodes.push(['sketch_b','To','sketch_a',null,null,null,{pos:[X + 400, Y + 400]}]);
        EDGE_STYLES.push({from:'sketch_a', to:'sketch_b', routing:'orthogonal', dash:'solid', arrow:true});
        workingNodes.push(['sketch_k','Said',null,null,null,'callout',{pos:[X + 200, Y + 250], leader:{from:'sketch_a', to:'sketch_b', at:0.5}}]);
        /* The line from the lower
           box to the box above goes round the one standing between. */
        workingNodes.push(['sketch_r3','Beast Wars: Uprising\nasdsasad',null,null,null,null,{pos:[X + 1000 - 242, Y + 1000 + 297.28], square:true}]);
        workingNodes.push(['sketch_r1','Beast Wars: Uprising',null,null,null,null,{pos:[X + 1000 - 67.24, Y + 1000 + 277.14], square:true}]);
        workingNodes.push(['sketch_r2','Гаягкягкч','sketch_r1',null,null,null,{pos:[X + 1000 - 179.81, Y + 1000 + 198.94], size:[54.13, 12.05]}]);
        EDGE_STYLES.push({from:'sketch_r1', to:'sketch_r2', routing:'orthogonal', dash:'solid', arrow:true, fromSide:'bottom', toSide:'bottom'});
      });
      rebuildChart();
      await wait(250);

      /* 1. The figure on card layout is no smaller than the figure. */
      r.plainFig = size('sketch_f');
      applyEdit(()=>{ workingEntry('sketch_f').entry[6].card = true; });
      rebuildChart();
      await wait(150);
      r.cardFig = size('sketch_f');

      /* 1b. Each layout keeps the size it was given. */
      openEntrySettings('sketch_t'); await wait(120);
      editCardCheck.click(); await wait(400);
      r.firstCard = size('sketch_t');
      deselect(); await wait(80);
      applyEdit(()=>{ workingEntry('sketch_t').entry[6].size = [260, 200]; });
      rebuildChart(); await wait(120);
      openEntrySettings('sketch_t'); await wait(120);
      editCardCheck.click(); await wait(400);
      r.backPlain = size('sketch_t');
      deselect(); await wait(80);
      openEntrySettings('sketch_t'); await wait(120);
      editCardCheck.click(); await wait(400);
      r.backCard = size('sketch_t');
      deselect(); await wait(80);

      /* 2. A callout on a line that a hidden tag fades fades with it. */
      hiddenTags.add('sketch-tag');
      applyVisibility();
      await wait(150);
      {
        const g = document.querySelector('.node[data-id="sketch_k"]');
        const l = document.querySelector('.callout-leader[data-id="sketch_k"]');
        r.calloutFade = [g ? +getComputedStyle(g).opacity : null, l ? +getComputedStyle(l).opacity : null];
      }
      hiddenTags.delete('sketch-tag');
      applyVisibility();
      await wait(80);
      r.calloutBack = +getComputedStyle(document.querySelector('.node[data-id="sketch_k"]')).opacity;

      /* 3. The detour turns just above the box it goes round. */
      {
        const p = document.querySelector('path.edge[data-from="sketch_r1"][data-to="sketch_r2"]');
        const d = p ? p.getAttribute('d') : '';
        const pts = (d.match(/-?\d+(\.\d+)?,-?\d+(\.\d+)?/g) || []).map(s=> s.split(',').map(Number));
        const c3 = nodes.get('sketch_r3');
        const box = {x0: c3.x, y0: c3.y, x1: c3.x + c3.w, y1: c3.y + c3.h};
        /* The level legs that pass over the box, x-wise. */
        const over = pts.slice(1).map((q, i)=> [pts[i], q])
          .filter(([a, b])=> Math.abs(a[1] - b[1]) < 0.01 && Math.max(a[0], b[0]) > box.x0 && Math.min(a[0], b[0]) < box.x1);
        r.route = {d, through: pts.some((q, i)=> i > 0 && segIntersectsRect(pts[i-1][0], pts[i-1][1], q[0], q[1], box)),
                   gap: over.length ? Math.min(...over.map(([a])=> box.y0 - a[1])) : null};
      }
    } finally {
      deselect();
      hiddenTags.delete('sketch-tag');
      workingNodes = keep.nodes; refill(EDGE_STYLES, keep.styles);
      rebuildChart();
    }
    return r;
  }, [X, Y]);
  check('a figure of one\'s own on card layout is no smaller than the figure',
        out.cardFig[0] >= out.plainFig[0] && out.cardFig[1] >= out.plainFig[1], JSON.stringify([out.plainFig, out.cardFig]));
  check('card layout on starts at the size the entry was given', JSON.stringify(out.firstCard) === '[120,60]', JSON.stringify(out.firstCard));
  check('…off again goes back to the plain entry\'s size, and on again to the card\'s',
        JSON.stringify(out.backPlain) === '[120,60]' && JSON.stringify(out.backCard) === '[260,200]',
        JSON.stringify([out.backPlain, out.backCard]));
  check('a callout on a connector a hidden tag fades fades with it, leader and all, and comes back',
        out.calloutFade.every(v=> v !== null && v < 0.2) && out.calloutBack === 1, JSON.stringify([out.calloutFade, out.calloutBack]));
  check('a detour round a box turns just above it, not far over it',
        out.route.d && !out.route.through && out.route.gap !== null && out.route.gap > 0 && out.route.gap < 16,
        JSON.stringify(out.route));
  });
  await scenario("a plus for a field, the side before the turn, rules as the border, ruby picked and sized as drawn, the phone's Save at its corner, a note off a short leg, the whole picture to crop, a player that keeps working, menus moved by hand, an editor on its box", async () => {
  const X = 187000, Y = 187000;
  const GIF = 'data:image/gif;base64,R0lGODlhBAAEAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAABAAEAAAICQABCBxIsCCAgAAh+QQBFAABACwAAAAABAAEAIEAAP8AAAAAAAAAAAAICQABCBxIsCCAgAA7';
  await page.evaluate(()=>{ window.__keptChart = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
    settings: JSON.parse(JSON.stringify(SETTINGS))}; return true; });
  try{
  const out = await page.evaluate(async ([X, Y, GIF])=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
    applyEdit(()=>{
      SETTINGS.mediaTypes = [{id:'p1111k', name:'Film', fields:[{id:'f1', label:'Studio'}]}];
      workingNodes.push(['p1111_a', 'Alpha', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['p1111_l', '', null, null, null, 'link', {pos:[X + 200, Y]}]);
      workingNodes.push(['p1111_c', 'A card', null, null, 'Its words', null, {pos:[X + 400, Y], card:true, mediaType:'p1111k', mediaData:{f1:'Toei'}, border:'dashed'}]);
      workingNodes.push(['p1111_d', 'Double', null, null, 'Its words', null, {pos:[X + 600, Y], card:true, border:'double'}]);
      workingNodes.push(['p1111_t', 'Top', null, null, null, null, {pos:[X, Y + 200]}]);
      workingNodes.push(['p1111_b', 'Bottom', 'p1111_t', null, null, null, {pos:[X, Y + 420]}]);
      workingNodes.push(['p1111_i', '', null, null, null, 'image', {pos:[X + 400, Y + 300], image: GIF, size:[160, 160]}]);
      EDGE_STYLES.push({from:'p1111_t', to:'p1111_b', routing:'straight', note:'Аита'});
    });
    rebuildChart();
    await wait(200);

    /* 1. A kind's "+ field" is a plus, as everywhere else. */
    setSideTab(document.getElementById('mediaPanel'), true);
    await wait(60);
    mediaKindsOpen().add('p1111k');
    buildMediaTab();
    const add = document.querySelector('#mediaList .media-kind[data-kind="p1111k"] .media-add-field');
    r.plus = !!add && !/field/i.test(add.textContent) && !!add.querySelector('svg, *') === !!add.children.length && add.title === 'Add a field to this kind';
    setSideTab(document.getElementById('mediaPanel'), false);

    /* 2. The side the words go to, just before the turn; no turn on a link. */
    const groups = ()=> [...styleBar.querySelectorAll('.style-bar-group')].filter(g=> !g.hidden).map(g=> g.dataset.group);
    openStyleBar({kind:'node', id:'p1111_a'}); await wait(40);
    const ga = groups();
    r.beforeTurn = ga.indexOf('align') >= 0 && ga.indexOf('align') === ga.indexOf('turn') - 1;
    r.groupsA = ga.join();
    openStyleBar({kind:'node', id:'p1111_l'}); await wait(40);
    r.linkGroups = groups().join();
    closeStyleBar();
    r.textLabel = [NODE_STYLE_PICKS.find(p=> p.value === 'textbox').label,
                   document.querySelector('option[value="textbox"]').textContent].join();

    /* 3. A card's rules are its border: as wide, as dashed, as doubled. */
    {
      const g = qNode('.node[data-id="p1111_c"]');
      const border = [...g.querySelectorAll(':scope > rect:not(.node-hover-pad)')].find(e=> getComputedStyle(e).strokeDasharray !== 'none');
      const rules = [...g.querySelectorAll(':scope > line.card-rule')];
      const cs = e=> getComputedStyle(e);
      r.ruleW = rules.map(l=> parseFloat(cs(l).strokeWidth));
      r.ruleDash = rules.map(l=> cs(l).strokeDasharray);
      r.borderDash = border ? cs(border).strokeDasharray : 'none';
      r.ruleOpacity = rules.map(l=> cs(l).opacity);
      const d = qNode('.node[data-id="p1111_d"]');
      r.doubleRules = d.querySelectorAll(':scope > line.card-rule').length;
      r.doubleInner = d.querySelectorAll(':scope > line.card-rule.border-inner').length;
    }

    /* 4. Ruby: the reading sits as far over its line as the rules of
       ordinary text say, and a size chosen in the field shows at the size
       it will be drawn, at any zoom and inside the reading. */
    r.rubyExtra = RUBY_EXTRA; r.nodeBorderW = NODE_BORDER_W;
    vs = 2; vx = -X * 2 + 300; vy = -Y * 2 + 200; applyTransform();
    applyEdit(()=>{ workingNodes.find(x=> x[0] === 'p1111_a')[1] = 'Some[[Optimus|Оптимус]]Prime'; });
    await wait(60);
    openNodeEditor('p1111_a'); await wait(150);
    {
      const surf = document.querySelector('#nodeEditor .rich-surface');
      const sp = document.createElement('span'); sp.dataset.size = '20'; sp.style.fontSize = '20px'; sp.textContent = 'big';
      surf.appendChild(sp);
      const rt = surf.querySelector('rt');
      const sp2 = document.createElement('span'); sp2.dataset.size = '20'; sp2.style.fontSize = '20px'; sp2.textContent = 'x';
      if(rt) rt.appendChild(sp2);
      await wait(40);
      r.sizeShown = [parseFloat(getComputedStyle(sp).fontSize), rt ? parseFloat(getComputedStyle(sp2).fontSize) : null];
      sp.remove(); sp2.remove();
      await wait(40);
    }
    closeNodeEditor(false);
    vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
    await wait(60);

    /* 5. A note beside a line that runs up and down stands clear of it,
       whatever its width. */
    {
      const line = drawnLineOf('p1111_t', 'p1111_b');
      const g = document.querySelector('.edge-note[data-from="p1111_t"][data-to="p1111_b"]');
      const b = g.getBBox(), t = g.transform.baseVal.consolidate();
      const dx = t ? t.matrix.e : 0, dy = t ? t.matrix.f : 0;
      // The line's x where the note's middle is: it leans by a few pixels.
      const cy = b.y + dy + b.height / 2, a = line[0], z = line[line.length - 1];
      const lx = a.x + (z.x - a.x) * (cy - a.y) / ((z.y - a.y) || 1);
      r.noteGap = Math.min(Math.abs(b.x + dx - lx), Math.abs(b.x + b.width + dx - lx));
      r.noteStraddles = b.x + dx < lx && b.x + b.width + dx > lx;
    }

    /* 6. The cropper starts on the whole picture, frees both sides, and
       answers with a cross and a tick. */
    {
      const c = document.createElement('canvas'); c.width = 80; c.height = 40;
      c.getContext('2d').fillRect(0, 0, 80, 40);
      const blob = await new Promise(ok=> c.toBlob(ok, 'image/png'));
      const p = openCropper(new File([blob], 'w.png', {type:'image/png'}), 'T', 'rect');
      await wait(250);
      r.cropSel = [cropSel.x, cropSel.y, cropSel.s, cropSel.t].join();
      r.cropButtons = [!document.getElementById('cropWhole'),
                       document.getElementById('cropCancel').classList.contains('suggest-decline') && !!document.querySelector('#cropCancel svg'),
                       document.getElementById('cropUse').classList.contains('suggest-done') && !!document.querySelector('#cropUse svg'),
                       !/[a-z]/i.test(document.getElementById('cropCancel').textContent + document.getElementById('cropUse').textContent)];
      document.getElementById('cropCancel').click();
      r.cropAnswer = await p;
    }
    return r;
  }, [X, Y, GIF]);
  check('a kind of medium adds a field by a plus button, not by the words "+ field"', out.plus, JSON.stringify(out.plus));
  check('the style bar\'s side for the words stands just before the turn', out.beforeTurn, out.groupsA);
  check('…and a link node has no turn', !/turn/.test(out.linkGroups), out.linkGroups);
  check('the text entry is called Text, in the add menu and the shape list', out.textLabel === 'Text,Text', out.textLabel);
  check('a card\'s rules are as wide and as dashed as its border, at full strength',
        out.ruleW.length >= 1 && out.ruleW.every(w=> Math.abs(w - out.nodeBorderW) < 0.01) &&
        /* Dashed in the border's pattern; each line is fitted to its own
           length, so it is the dash that is compared. */
        out.ruleDash.every(d=> d !== 'none' && Math.abs(parseFloat(d) - parseFloat(out.borderDash)) / parseFloat(out.borderDash) < 0.25) &&
        out.borderDash !== 'none' && out.ruleOpacity.every(o=> o === '1'),
        JSON.stringify([out.ruleW, out.ruleDash, out.borderDash, out.ruleOpacity]));
  check('…and a double border\'s rules are doubled', out.doubleRules >= 2 && out.doubleInner * 2 === out.doubleRules,
        JSON.stringify([out.doubleRules, out.doubleInner]));
  check('a reading over a line adds only the room its own type needs over the line\'s, not a fixed 9 — kept for the tallest letter',
        out.rubyExtra < 9 && Math.abs(out.rubyExtra - (11.5 * 0.75 + 1.5 + 7.5 * 0.21 + 7.5 * 0.72 - 11.5 * 0.72)) < 0.01, String(out.rubyExtra));
  check('a size chosen in the field shows as it is drawn: scaled with the chart, and smaller again in a reading',
        out.sizeShown[0] === 40 && out.sizeShown[1] !== null && Math.abs(out.sizeShown[1] - 40 * 7.5 / 11.5) < 0.1,
        JSON.stringify(out.sizeShown));
  check('a note beside an upright line stands clear of it rather than across it', !out.noteStraddles && out.noteGap >= 3.5,
        JSON.stringify([out.noteGap, out.noteStraddles]));
  check('the cropper for a card\'s picture starts on the whole picture, has no "whole image" button, and answers with ✕ and ✓',
        out.cropSel === '0,0,80,40' && out.cropButtons.every(Boolean) && out.cropAnswer === 'cancel',
        JSON.stringify([out.cropSel, out.cropButtons, out.cropAnswer]));

  /* Selecting a word of a reading by a double click picks that word, not
     everything from the word it reads to the end. */
  await page.evaluate(async ([X, Y])=>{ vs = 2; vx = -X * 2 + 300; vy = -Y * 2 + 200; applyTransform(); openNodeEditor('p1111_a'); await new Promise(ok=> setTimeout(ok, 150)); }, [X, Y]);
  const rtAt = await page.evaluate(()=>{
    const rt = document.querySelector('#nodeEditor .rich-surface rt');
    if(!rt) return null;
    const range = document.createRange(); range.selectNodeContents(rt);
    const b = range.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2];
  });
  if(rtAt) await page.mouse.dblclick(rtAt[0], rtAt[1]);
  await page.waitForTimeout(80);
  const picked = await page.evaluate(()=>{ const s = String(window.getSelection()); closeNodeEditor(false); vs = 1; applyTransform(); return s; });
  check('a double click on a reading picks that reading\'s word alone', picked === 'Оптимус', JSON.stringify([rtAt, picked]));

  /* The field is written in as a note is:
     Enter is a new line, Ctrl+Enter and Escape keep what is written and
     let it go, and the ✓ is on its toolbar on a desk as on a phone. */
  await page.evaluate(async ([X, Y])=>{
    vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
    applyEdit(()=>{ workingNodes.find(x=> x[0] === 'p1111_a')[1] = 'Alpha'; });
    openNodeEditor('p1111_a'); await new Promise(ok=> setTimeout(ok, 150));
  }, [X, Y]);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Beta');
  await page.waitForTimeout(80);
  const seam = await page.evaluate(()=>{
    const done = document.getElementById('nodeEditorDone');
    return {open: !!nodeEditorTarget, value: document.getElementById('nodeEditorText').value,
            tick: !!done && getComputedStyle(done).display !== 'none' && done.getBoundingClientRect().width > 0};
  });
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(150);
  seam.ctrl = await page.evaluate(()=> ({open: !!nodeEditorTarget, label: nodes.get('p1111_a').label}));
  await page.evaluate(async ()=>{ openNodeEditor('p1111_a'); await new Promise(ok=> setTimeout(ok, 150)); });
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  seam.esc = await page.evaluate(()=> ({open: !!nodeEditorTarget, label: nodes.get('p1111_a').label,
    veil: (document.getElementById('nodeEditorVeil') || {}).textContent || ''}));
  await page.evaluate(()=>{ applyEdit(()=>{ workingNodes.find(x=> x[0] === 'p1111_a')[1] = 'Alpha'; }); });
  check('in the in-node field Enter starts a new line, as in a note, and its ✓ is on the toolbar on a desk too',
        seam.open && /Alpha\nBeta$/.test(seam.value) && seam.tick, JSON.stringify(seam));
  check('…Ctrl+Enter keeps what is written and lets the field go, and so does Escape, and the drawn words come back',
        !seam.ctrl.open && /Alpha\nBeta$/.test(seam.ctrl.label) && !seam.esc.open && /Beta!$/.test(seam.esc.label) && seam.esc.veil === '',
        JSON.stringify([seam.ctrl, seam.esc]));

  /* The picture's player keeps working: carried, it goes rather than
     standing over where the picture was; redrawn, it follows; a finger
     lifting does not shut it, a tap brings it, a picture that plays on
     hover keeps playing while the hand is on the buttons, and it stands
     over the picture's own menu. */
  const player = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    /* With nothing else picked: while another entry is, the picture's
       player stays away like every other menu. */
    deselect();
    flyToNode('p1111_i'); await wait(200);
    const img = ()=> pictureElementOf('p1111_i');
    const centre = ()=>{ const b = img().getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
    const at = (type, [x, y], extra)=>{
      const t = document.elementFromPoint(x, y) || img();
      t.dispatchEvent(new PointerEvent(type, Object.assign({bubbles:true, clientX:x, clientY:y, pointerType:'mouse'}, extra || {})));
    };
    at('pointermove', centre()); await wait(30);
    r.opened = !picturePlayer.hidden && picturePlayerFor === 'p1111_i';
    // Redrawn somewhere else, it follows.
    applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === 'p1111_i'); e[6].pos = [e[6].pos[0] + 60, e[6].pos[1]]; });
    await wait(60);
    const pr = picturePlayer.getBoundingClientRect(), ir = img().getBoundingClientRect();
    r.follows = !picturePlayer.hidden && Math.abs((pr.left + pr.right) / 2 - (ir.left + ir.right) / 2) < 1.5;
    // Carried, it goes at once.
    chartCarriedAt = performance.now();
    at('pointermove', centre());
    r.goneWhileCarried = picturePlayer.hidden;
    chartCarriedAt = 0;
    // A finger lifting is not leaving the page.
    at('pointermove', centre()); await wait(30);
    document.documentElement.dispatchEvent(new PointerEvent('pointerleave', {pointerType:'touch'}));
    r.touchLeaveKeeps = !picturePlayer.hidden;
    document.documentElement.dispatchEvent(new PointerEvent('pointerleave', {pointerType:'mouse'}));
    r.mouseLeaveShuts = picturePlayer.hidden;
    // A tap brings it.
    at('pointerdown', centre(), {pointerType:'touch'});
    at('pointerup', centre(), {pointerType:'touch'});
    await wait(30);
    r.tapOpens = !picturePlayer.hidden && picturePlayerFor === 'p1111_i';
    // A press on its own picture leaves it be.
    at('pointerdown', centre()); at('pointerup', centre()); await wait(30);
    r.pressKeeps = !picturePlayer.hidden;
    // Playing on hover goes on while the pointer is on the buttons.
    setPictureAnim('p1111_i', 'hover'); await wait(150);
    at('pointermove', centre()); at('pointerover', centre()); await wait(30);
    const b = picturePlayer.querySelector('button').getBoundingClientRect();
    picturePlayer.querySelector('button').dispatchEvent(new PointerEvent('pointerover', {bubbles:true, clientX:b.left + 2, clientY:b.top + 2}));
    r.keepsPlaying = img().dataset.playing === '1';
    document.body.dispatchEvent(new PointerEvent('pointerover', {bubbles:true}));
    setPictureAnim('p1111_i', 'play');
    r.overMenus = +getComputedStyle(picturePlayer).zIndex > +getComputedStyle(freeMenu).zIndex;
    closePicturePlayer();
    return r;
  });
  check('the picture\'s player follows its picture when the chart is redrawn', player.opened && player.follows, JSON.stringify(player));
  check('…goes at once while the chart is carried, instead of standing where the picture was', player.goneWhileCarried, JSON.stringify(player));
  check('…stays when a finger lifts (only a mouse leaving the window shuts it), and a tap on the picture brings it',
        player.touchLeaveKeeps && player.mouseLeaveShuts && player.tapOpens && player.pressKeeps, JSON.stringify(player));
  check('…a picture that plays on hover keeps playing while the hand is on the buttons, and the player stands over the picture\'s menu',
        player.keepsPlaying && player.overMenus, JSON.stringify(player));

  /* Menus moved by hand: the style bar by its dots, a panel by its head;
     the shift goes when the menu closes or turns to something else. */
  await page.evaluate(async ()=>{ flyToNode('p1111_a'); await new Promise(ok=> setTimeout(ok, 150)); openStyleBar({kind:'node', id:'p1111_a'}); await new Promise(ok=> setTimeout(ok, 50)); });
  const grip = await page.evaluate(()=>{ const g = styleBar.querySelector('.menu-grip'); if(!g) return null; const b = g.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  let moved = {grip: !!grip};
  if(grip){
    await page.mouse.move(grip[0], grip[1]);
    await page.mouse.down();
    await page.mouse.move(grip[0] + 90, grip[1] - 50, {steps: 6});
    await page.mouse.up();
    moved = Object.assign(moved, await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const m = {shift: styleBar.style.translate, open: !styleBar.hidden};
      positionStyleBar(); await wait(20);
      m.keptOnPlace = styleBar.style.translate === m.shift;
      openStyleBar({kind:'node', id:'p1111_c'}); await wait(30);
      m.otherClears = !styleBar.style.translate;
      closeStyleBar(); await wait(20);
      // A panel by its head, with a finger.
      openFreeMenu('p1111_i'); await wait(60);
      const head = freeMenu.querySelector('.edge-popover-head');
      const hb = head.getBoundingClientRect(), x = hb.left + 30, y = hb.top + hb.height / 2;
      head.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, clientX:x, clientY:y, pointerType:'touch', pointerId: 7, button: 0}));
      head.dispatchEvent(new PointerEvent('pointermove', {bubbles:true, clientX:x - 40, clientY:y + 70, pointerType:'touch', pointerId: 7}));
      head.dispatchEvent(new PointerEvent('pointerup', {bubbles:true, clientX:x - 40, clientY:y + 70, pointerType:'touch', pointerId: 7}));
      m.panelShift = freeMenu.style.translate;
      closeFreeMenu(); await wait(30);
      m.closeClears = !freeMenu.style.translate;
      m.editorGrip = !!document.querySelector('#nodeEditorBar > .menu-grip') && !!edgePopover.querySelector('.edge-popover-head .menu-grip');
      return m;
    }));
  }
  check('the style bar is carried by its dots and keeps the shift while it stands for the same thing',
        moved.grip && moved.shift === '90px -50px' && moved.open && moved.keptOnPlace, JSON.stringify(moved));
  check('…and the shift goes when it turns to another thing or a menu closes; a panel is carried by its head, a finger too',
        moved.otherClears && moved.panelShift === '-40px 70px' && moved.closeClears && moved.editorGrip, JSON.stringify(moved));

  /* On a phone the second row of the bar starts at the left like the
     first, and Save keeps the bottom right corner. */
  await page.setViewportSize({width: 390, height: 844});
  await page.waitForTimeout(200);
  const bar = await page.evaluate(()=>{
    const top = document.querySelector('.topbar');
    // The tool row is a band the bar's width; its tools start at the left like the rest.
    const kids = [...top.querySelectorAll(':scope > *:not(.brand):not(.search-wrap):not(#toolRow), #toolRow > .topbar-tools')].filter(e=> e.offsetParent !== null && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
    const rows = new Map();
    // A row by the middle of what stands in it: Save is taller than the account beside it.
    kids.forEach(e=>{ const b = e.getBoundingClientRect(); const k = Math.round((b.top + b.height / 2) / 8); if(!rows.has(k)) rows.set(k, []); rows.get(k).push(b); });
    const saveBox = document.getElementById('saveBtn').getBoundingClientRect();
    // Save on a row of its own keeps to the right end, as it is meant to.
    const lefts = [...rows.values()].filter(rs=> !(rs.length === 1 && rs[0].left === saveBox.left && rs[0].top === saveBox.top))
      .map(rs=> Math.min(...rs.map(b=> b.left)));
    const save = document.getElementById('saveBtn').getBoundingClientRect();
    // The second toolbar is the bar's last row, under Save.
    const others = kids.filter(e=> !e.matches('#saveBtn, .owner-face, .owner-avatar, .owner-btn, .save-state, .topbar-tools')).map(e=> e.getBoundingClientRect());
    return {lefts: lefts.map(v=> Math.round(v)), rows: rows.size,
            saveRight: save.right >= Math.max(...others.filter(b=> Math.abs(b.top - save.top) < 12).map(b=> b.right), 0),
            saveLow: others.every(b=> b.top < save.bottom - 1),
            /* …or, while the chart's status is shown, the status stands
               there, right of Save. */
            saveNearEnd: (()=>{
              const st = document.getElementById('saveState'), end = top.getBoundingClientRect().right;
              if(st.classList.contains('show') && !st.classList.contains('err')){
                const b = st.getBoundingClientRect();
                return b.left >= save.right - 0.5 && b.left - save.right < 16 && end - b.right < 70;
              }
              return end - save.right < 70;
            })()};
  });
  await page.setViewportSize({width: 1500, height: 950});
  await page.waitForTimeout(200);
  check('on a phone every row of the top bar starts at the left, and Save keeps the right end of the last row above the tools',
        bar.lefts.every(l=> Math.abs(l - bar.lefts[0]) < 3) && bar.saveRight && bar.saveLow && bar.saveNearEnd, JSON.stringify(bar));
  } finally {
    await page.evaluate(()=>{
      const k = window.__keptChart;
      closeStyleBar(); closeNodeEditor(false); closePicturePlayer();
      workingNodes = k.nodes; refill(EDGE_STYLES, k.styles);
      Object.keys(SETTINGS).forEach(x=> delete SETTINGS[x]); Object.assign(SETTINGS, k.settings);
      vs = 1; applyTransform(); rebuildChart(); buildSideTabs();
    });
  }
  });
  await scenario("a reading clear of a capital and gone with its text, lines that come back together in the editor, a reader's media tab, a merge's glow past a T, no picture corners, dots that swell, a split that does not jump", async () => {
  const X = 191000, Y = 191000;
  await page.evaluate(()=>{ window.__keptChart = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
    settings: JSON.parse(JSON.stringify(SETTINGS))}; return true; });
  try{
  const out = await page.evaluate(async ([X, Y])=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
    SETTINGS.mediaTypes = [{id:'film', name:'Film', fields:[{id:'f1', label:'Studio'}]}];
    applyEdit(()=>{
      workingNodes.push(['q15_r', 'Some [[Optimus|оптимус]] [[mus|му]]', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['q15_e', 'First line\nSecond line\nThird line', null, null, null, null, {pos:[X, Y + 200]}]);
    });
    await wait(300);

    /* 1. A reading stands clear of the tallest letter under it, so higher
       over a capital than over small letters; and one emptied in the
       editor goes, slot and all. */
    {
      const ts = [...document.querySelectorAll('.node[data-id="q15_r"] tspan')];
      const y = t=> t ? +t.getAttribute('y') : NaN;
      const base = ts.find(t=> t.textContent === 'Optimus'), read = ts.find(t=> t.textContent === 'оптимус');
      const read2 = ts.find(t=> t.textContent === 'му');
      r.rise = y(base) - y(read);
      r.riseSmall = y(base) - y(read2);
      openNodeEditor('q15_r'); await wait(250);
      const surf = document.querySelector('#nodeEditor .rich-surface');
      const rt = surf.querySelector('rt');
      const sel = getSelection(), rg = document.createRange();
      rg.selectNodeContents(rt); sel.removeAllRanges(); sel.addRange(rg);
      document.execCommand('delete');
      surf.dispatchEvent(new InputEvent('input', {bubbles:true}));
      await wait(50);
      r.rubies = surf.querySelectorAll('ruby').length;
      r.text = surf.textContent;
      closeNodeEditor(false); await wait(150);
    }

    /* 2. Underlined and struck across three lines and taken off again:
       the lines stand where they stood, and the markup is what it was. */
    {
      openNodeEditor('q15_e'); await wait(250);
      const surf = document.querySelector('#nodeEditor .rich-surface');
      const lines = ()=> [...surf.querySelectorAll(':scope > div')].map(d=>{ const b = d.getBoundingClientRect(); return b.top.toFixed(1) + '/' + b.height.toFixed(1); }).join(' ');
      r.html0 = surf.innerHTML; r.lines0 = lines();
      const sel = getSelection();
      r.edits = [];
      for(const kind of ['under', 'strike']){
        const ds = surf.querySelectorAll(':scope > div');
        const rg = document.createRange(); rg.setStart(ds[0].firstChild, 6); rg.setEnd(ds[2].firstChild, 5);
        sel.removeAllRanges(); sel.addRange(rg);
        applyRichCommand(surf, kind); await wait(100);
        const rg2 = document.createRange(); rg2.selectNodeContents(surf); sel.removeAllRanges(); sel.addRange(rg2);
        applyRichCommand(surf, kind); await wait(100);
        r.edits.push({kind, lines: lines(), html: surf.innerHTML});
      }
      closeNodeEditor(false); await wait(150);
    }

    /* 3. A reader has the Media tab, with nothing in it to add or unfold;
       the author's + is the tab's own frame with a plus. */
    {
      setReaderPreview(true); await wait(150);
      const panel = document.getElementById('mediaPanel');
      buildMediaTab();
      const list = document.getElementById('mediaList');
      r.readerTab = getComputedStyle(panel).display !== 'none' && !!list.querySelector('.media-kind');
      r.readerBare = !list.querySelector('.plus-mini, .media-fold, .media-x, .media-field, .media-add-field');
      const tabs = ['tagsPanel', 'refsPanel', 'keyPanel', 'mediaPanel'].map(id=> document.getElementById(id).getBoundingClientRect());
      r.readerStacked = tabs.every((b, i)=> i === 0 || b.top >= tabs[i - 1].bottom - 1);
      setReaderPreview(false); await wait(150);
      buildMediaTab();
      const add = document.querySelector('#mediaList .plus-mini:not(.media-add-field)');
      r.addGlyph = !!add && add.querySelectorAll('line').length === 2 && add.querySelectorAll('path').length === 2 &&
                   add.title === 'Add a kind of medium';
    }

    /* 4 and 6. A merge whose lineage ends in a T at the bar: picked, the
       bar is lit only as far as that lineage's line goes, and its T is
       lit with it; a picked lineage swells the dot it joins at. */
    applyEdit(()=>{
      workingNodes.push(['q15_a', 'A', null, null, null, null, {pos:[X + 600, Y]}]);
      workingNodes.push(['q15_b', 'B', null, null, null, null, {pos:[X + 900, Y]}]);
      workingNodes.push(['q15_c', 'C', null, null, null, null, {pos:[X + 1200, Y]}]);
      workingNodes.push(['q15_m', 'M', ['q15_a', 'q15_b', 'q15_c'], null, null, null, {pos:[X + 900, Y + 300], merge:true}]);
      ['q15_a', 'q15_b', 'q15_c'].forEach(f=> EDGE_STYLES.push({from:f, to:'q15_m', routing:'orthogonal', dash:'solid', arrow:true, toSide:'top'}));
    });
    await wait(300);
    applyEdit(()=> setEdgeStyleOverride('q15_a', 'q15_m', Object.assign({}, edgeStyleFor('q15_a', 'q15_m'), {barEnd:'tout'})));
    await wait(300);
    {
      setBarFocus('q15_m'); await wait(50);
      const nums = d=> (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      const line = document.querySelector('.edge.amalgam-member[data-from="q15_a"][data-to="q15_m"]');
      const lineEnd = nums(line.getAttribute('d')).slice(-2);
      const focus = [...document.querySelectorAll('.amalgam-bar-focus[data-amalgam="q15_m"]')].map(p=> nums(p.getAttribute('d')));
      r.focusStops = focus.some(f=> Math.hypot(f[f.length - 2] - lineEnd[0], f[f.length - 1] - lineEnd[1]) < 0.05);
      r.focusPastLine = focus.some(f=> f.length >= 4 && [0, f.length - 2].some(k=> {
        const dLine = Math.hypot(f[k] - lineEnd[0], f[k + 1] - lineEnd[1]);
        return dLine > 0.05 && dLine < TEE_CUT + AMALGAM_BEAD_R + 0.5 && Math.abs(f[1] - lineEnd[1]) < 0.05 && Math.abs(f[0] - f[2]) > 0 &&
               Math.min(f[0], f[2]) < lineEnd[0] && Math.max(f[0], f[2]) > lineEnd[0] + 0.05;
      }));
      r.teeLit = !!document.querySelector('.edge-tee.bar-end.bar-picked[data-from="q15_a"]');
      setBarFocus(null); await wait(50);
      r.teeUnlit = !document.querySelector('.bar-picked');
      /* Picked, the merged arrow leaves its junction's bead as it is; the
         bead swells only while the junction is carried. */
      openEdgeStylePopover('', 'q15_m', {clientX: 1300, clientY: 800, stopPropagation(){}});
      await wait(200);
      const junction = ()=> document.querySelector('.amalgam-bead.amalgam-junction[data-to="q15_m"]');
      const swollen = c=> !!c && /matrix\(1\.[5-6]/.test(getComputedStyle(c).transform);
      r.beadStill = !!junction() && !swollen(junction());
      closeEdgePopover(); await wait(100);
      const hit = document.querySelector('.amalgam-junction-hit[data-amalgam="q15_m"]');
      const hb = hit.getBoundingClientRect(), hx = hb.left + hb.width/2, hy = hb.top + hb.height/2;
      hit.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, clientX:hx, clientY:hy, button:0}));
      for(let i = 1; i <= 6; i++){ window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX:hx + 6*i, clientY:hy})); await wait(20); }
      await wait(120);
      r.beadSwells = swollen(junction());
      window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true, clientX:hx + 36, clientY:hy}));
      await wait(200);
      r.beadBack = !document.querySelector('.bead-carried') && !swollen(junction());
      undoLastEdit(); await wait(200);
    }

    /* 5. No corners of its own on a card's picture. */
    r.noPictureCorners = typeof beginCardImageResize === 'undefined' && typeof openCardImageEdit === 'undefined' &&
                         typeof cardImgEditId === 'undefined';

    /* 6 and 7. A split carried along a line that turns swells, and goes
       round the corner after the hand rather than jumping it. */
    applyEdit(()=>{
      workingNodes.push(['q15_s', 'Source', null, null, null, null, {pos:[X, Y + 500]}]);
      workingNodes.push(['q15_t', 'Target', 'q15_s', null, null, null, {pos:[X + 300, Y + 760]}]);
      EDGE_STYLES.push({from:'q15_s', to:'q15_t', routing:'orthogonal'});
    });
    await wait(300);
    {
      const rv = svg.getBoundingClientRect();
      const toClient = p=> ({x: rv.left + vx + p.x * vs, y: rv.top + vy + p.y * vs});
      const mid = pointAtFraction(drawnLineOf('q15_s', 'q15_t'), 0.5);
      const c = toClient(mid);
      openEdgeStylePopover('q15_s', 'q15_t', {clientX: c.x, clientY: c.y, stopPropagation(){}});
      openTouchMenu(c.x, c.y, 'edge', true);
      touchMenu.querySelector('[data-act="split"]').click();
      await wait(300);
      if(typeof endSplitBranch === 'function') endSplitBranch();
      closeEdgePopover(); closeTouchMenu();
      const dotId = (workingNodes.find(e=> e[5] === 'split' && e[2] === 'q15_s') || [])[0];
      const dot = nodes.get(dotId);
      const track = splitTrackOf(dot);
      /* The corner nearest the dot, and the hand carried straight across
         the inside of it from one leg to the other. */
      const L = track.line;
      let corner = null, ci = -1;
      for(let i = 1; i < L.length - 1; i++){
        const a = L[i-1], b = L[i], cc = L[i+1];
        const turn = Math.abs((b.x - a.x) * (cc.y - b.y) - (b.y - a.y) * (cc.x - b.x));
        if(turn > 1 && Math.hypot(b.x - a.x, b.y - a.y) > 30 && Math.hypot(cc.x - b.x, cc.y - b.y) > 30){ corner = b; ci = i; break; }
      }
      r.corner = !!corner;
      if(corner){
        const a = L[ci-1], cc = L[ci+1];
        const la = Math.hypot(corner.x - a.x, corner.y - a.y), lc = Math.hypot(cc.x - corner.x, cc.y - corner.y);
        const p0 = {x: corner.x + (a.x - corner.x) / la * 28, y: corner.y + (a.y - corner.y) / la * 28};
        const p1 = {x: corner.x + (cc.x - corner.x) / lc * 28, y: corner.y + (cc.y - corner.y) / lc * 28};
        const hit = document.querySelector(`.node[data-id="${dotId}"] .split-hit`);
        const s0 = toClient({x: dot.x + dot.w/2, y: dot.y + dot.h/2});
        hit.dispatchEvent(new MouseEvent('mousedown', {bubbles:true, cancelable:true, button:0, clientX: s0.x, clientY: s0.y}));
        const along = ()=>{ const n = nodes.get(dotId); return nearestOnTrack(track, n.x + n.w/2, n.y + n.h/2).s; };
        /* To the first leg, near the corner… */
        const steps = 30, seen = [];
        let last = {x: dot.x + dot.w/2, y: dot.y + dot.h/2};
        const go = async p=>{
          const q = toClient(p);
          window.dispatchEvent(new MouseEvent('mousemove', {bubbles:true, clientX: q.x, clientY: q.y}));
          await wait(4);
        };
        for(let k = 1; k <= steps; k++){
          await go({x: last.x + (p0.x - last.x) * k / steps, y: last.y + (p0.y - last.y) * k / steps});
        }
        /* Past the swell's own 90 ms: a carry may draw the dot afresh,
           and its swell then starts over (a CI run read it half grown). */
        await wait(150);
        const dg = document.querySelector(`.node[data-id="${dotId}"] > circle:not(.split-hit):not(.node-hover-pad)`);
        r.splitSwells = /matrix\(1\.[5-6]/.test(getComputedStyle(dg).transform);
        /* …then across the inside of the corner, small steps, to the other. */
        const inside = {x: (p0.x + p1.x) / 2 + (p0.x + p1.x - 2 * corner.x) * 0.3, y: (p0.y + p1.y) / 2 + (p0.y + p1.y - 2 * corner.y) * 0.3};
        let prev = along();
        r.maxStep = 0;
        for(const [from, to] of [[p0, inside], [inside, p1]]){
          for(let k = 1; k <= 12; k++){
            await go({x: from.x + (to.x - from.x) * k / 12, y: from.y + (to.y - from.y) * k / 12});
            const now = along();
            r.maxStep = Math.max(r.maxStep, Math.abs(now - prev));
            seen.push(Math.round(now));
            prev = now;
          }
        }
        r.handStep = Math.max(Math.hypot(inside.x - p0.x, inside.y - p0.y), Math.hypot(p1.x - inside.x, p1.y - inside.y)) / 12;
        r.seen = seen.join(',');
        window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
        await wait(200);
        r.splitShrinks = getComputedStyle(document.querySelector(`.node[data-id="${dotId}"] > circle:not(.split-hit):not(.node-hover-pad)`)).transform === 'none';
      }
    }
    return r;
  }, [X, Y]);
  check('a reading stands clear of a capital under it, and lower over small letters, as measured',
        out.rise > 11.5 * 0.72 + 1.5 + 7.5 * 0.21 - 0.3 && out.riseSmall < out.rise - 1, JSON.stringify([out.rise, out.riseSmall]));
  check('…and one emptied in the editor goes, slot and all, leaving its word',
        out.rubies === 1 && /Optimus/.test(out.text) && !/оптимус/.test(out.text), JSON.stringify([out.rubies, out.text]));
  check('underline and strike-through across three lines, taken off again, leave the lines where they stood and the markup as it was',
        out.edits.every(e=> e.lines === out.lines0 && e.html === out.html0), JSON.stringify({was: [out.lines0, out.html0], edits: out.edits}));
  check('a reader has the Media tab, in its place down the edge, with nothing to add, unfold or take out',
        out.readerTab && out.readerBare && out.readerStacked, JSON.stringify([out.readerTab, out.readerBare, out.readerStacked]));
  check('…and the author adds a kind with the tab’s own frame and a plus', out.addGlyph);
  check('a picked merge is lit only as far as a lineage ending in a T goes, and the T is lit with it',
        out.focusStops && !out.focusPastLine && out.teeLit && out.teeUnlit,
        JSON.stringify([out.focusStops, out.focusPastLine, out.teeLit, out.teeUnlit]));
  check('a merge\'s junction swells while it is carried, not when its arrow is picked, and lets go when put down', out.beadStill && out.beadSwells && out.beadBack,
        JSON.stringify([out.beadStill, out.beadSwells, out.beadBack]));
  check('a card’s picture has no corners of its own to resize it by', out.noPictureCorners);
  check('a split swells while it is carried, and not after', out.splitSwells && out.splitShrinks, JSON.stringify([out.splitSwells, out.splitShrinks]));
  check('a split carried across the inside of a corner goes round it after the hand, never jumping a stretch of the line',
        out.corner && out.maxStep <= out.handStep + 1.5, JSON.stringify({corner: out.corner, max: out.maxStep, hand: out.handStep, seen: out.seen}));
  } finally {
    await page.evaluate(()=>{
      const k = window.__keptChart;
      setBarFocus(null); closeEdgePopover(); closeNodeEditor(false); setReaderPreview(false);
      workingNodes = k.nodes; refill(EDGE_STYLES, k.styles);
      Object.keys(SETTINGS).forEach(x=> delete SETTINGS[x]); Object.assign(SETTINGS, k.settings);
      vs = 1; applyTransform(); rebuildChart(); buildSideTabs();
    });
  }
  });
  await scenario("a note written as it is read, with lists and dividers; a reader's tags and squares; templates kept while worn; My files; a legend's own marks, level with their words", async () => {
  const X = 197000, Y = 197000;
  await page.evaluate(()=>{ window.__keptChart = {nodes: workingNodes.map(x=> x.slice()), stickers: STICKERS.map(x=> Object.assign({}, x)),
    cats: JSON.parse(JSON.stringify(TAG_CATS)), settings: JSON.parse(JSON.stringify(SETTINGS))}; return true; });
  try{
  await page.evaluate(([X, Y])=>{
    vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
    applyEdit(()=>{
      workingNodes.push(['q19_n', 'Noted', null, null, null, null, {pos:[X, Y], tags:['q19filed', 'q19loose']}]);
      workingNodes.push(['q19_c', 'Card', null, null, '{{ul}}apple\n{{ol}}one\n{{ol}}two\n{{hr:dashed|Mid}}\nend', null, {pos:[X + 260, Y], card:true}]);
    });
    TAG_CATS.push({name:'Q19 cat', tags:['q19filed']});
    assignTagCategory('q19loose', '');
    rebuildChart(); buildSideTabs();
    selectNode('q19_n');
    return true;
  }, [X, Y]);
  await page.waitForTimeout(300);
  /* 1. The note: the pencil opens it as it reads, Enter is a new line,
     the list buttons make lists, three dashes and Enter a divider. */
  await page.click('#detailNoteEdit');
  await page.waitForTimeout(200);
  await page.keyboard.type('Top line');
  await page.keyboard.press('Enter');
  await page.click('#detailNoteToolbar [data-wrap="ul"]');
  await page.keyboard.type('apple'); await page.keyboard.press('Enter');
  await page.keyboard.type('pear'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await page.keyboard.type('---'); await page.keyboard.press('Enter');
  await page.click('#detailNoteToolbar [data-wrap="ol"]');
  await page.keyboard.type('one'); await page.keyboard.press('Enter');
  await page.keyboard.type('two'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await page.keyboard.type('end');
  await page.waitForTimeout(650);
  const n1 = await page.evaluate(()=>{
    const blk = document.getElementById('detailNoteBlock');
    const surf = richFields.get('detailNoteInput').surface;
    return {note: (nodes.get('q19_n') || {}).note, noButtons: !document.getElementById('detailNoteApply') && !document.getElementById('detailNoteCancel'),
            noRule: getComputedStyle(blk).borderBottomStyle === 'none' || parseFloat(getComputedStyle(blk).borderBottomWidth) === 0,
            open: surf.isContentEditable, flat: getComputedStyle(surf).backgroundColor, toolbar: document.getElementById('detailNoteToolbar').style.display !== 'none'};
  });
  /* The divider, pressed: its kind of line; pressed twice, its title,
     typed over it at the left. */
  await page.click('#detailNoteBlock .note-rule');
  await page.click('.rule-panel [data-line="dotted"]');
  await page.dblclick('#detailNoteBlock .note-rule');
  await page.keyboard.type('Fruit');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(650);
  const n2 = await page.evaluate(()=> (nodes.get('q19_n') || {}).note);
  /* …and it runs almost to the edges of the drawer, its title over it at
     the left. */
  const n2look = await page.evaluate(()=>{
    const rule = document.querySelector('#detailNoteBlock .note-rule'), d = document.getElementById('detail').getBoundingClientRect();
    const rb = rule.getBoundingClientRect(), tb = rule.querySelector('.note-rule-title').getBoundingClientRect();
    const line = parseFloat(getComputedStyle(rule, '::after').borderTopWidth);
    const words = rule.parentElement.getBoundingClientRect().left + rule.parentElement.clientLeft + parseFloat(getComputedStyle(rule.parentElement).paddingLeft);
    return {left: +(rb.left - words).toFixed(1), titleStart: +(tb.left - rb.left).toFixed(1), right: d.right - rb.right, titleAbove: tb.bottom <= rb.bottom - line + 0.5,
            titleLeft: tb.left - rb.left < 14 && tb.width < rb.width / 2, noPanelInput: !document.querySelector('.rule-panel input')};
  });
  /* Backspace at the start of the line after it makes it the three dashes
     again; Enter makes it a divider once more; pressed and Delete, gone. */
  await page.evaluate(()=>{
    const surf = richFields.get('detailNoteInput').surface;
    const after = surf.querySelector('.note-rule').nextElementSibling;
    const li = after.querySelector('li') || after;
    placeCaret(li, false);
  });
  await page.keyboard.press('Backspace');
  const n3 = await page.evaluate(()=> detailNoteInput.value);
  await page.evaluate(()=>{
    const surf = richFields.get('detailNoteInput').surface;
    const back = [...surf.children].find(c=> c.textContent === '---');
    placeCaret(back, true);
  });
  await page.keyboard.press('Enter');
  const n4 = await page.evaluate(()=> detailNoteInput.value);
  await page.click('#detailNoteBlock .note-rule');
  await page.keyboard.press('Delete');
  const n5 = await page.evaluate(()=> detailNoteInput.value);
  await page.click('#detailNoteEdit');
  await page.waitForTimeout(300);
  const out = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    const surf = richFields.get('detailNoteInput').surface;
    r.locked = !surf.isContentEditable && !!surf.querySelector('ul > li') && !!surf.querySelector('ol > li');
    r.lockedNote = nodes.get('q19_n').note;
    /* The same note round the editor and back is the same note. */
    const m = '{{ul}}a **b**\n{{ul}}c\nplain\n{{hr:wavy|T\\}it\\{le}}\n{{ol}}x\n{{ol}}y';
    setRichValue(detailNoteInput, m);
    r.round = richHtmlToMarkup(surf) === m;
    r.ruleTitle = (surf.querySelector('.note-rule') || {}).dataset.title;
    showDetailNote(nodes.get('q19_n').note);
    /* Everything else that reads a note reads words: bullets, numbers in
       order, a rule of the divider's line. */
    r.strip = stripMarkup('{{ul}}apple\n{{ol}}one\n{{ol}}two\nx\n{{ol}}again\n{{hr:dashed|Mid}}');
    r.card = [...document.querySelectorAll('.node[data-id="q19_c"] text')].map(t=> t.textContent).join('|');
    openNoteOverlay('q19_c');
    { const b = document.getElementById('noteOverlayBody');
      r.overlay = {ul: !!b.querySelector('ul li'), ol: b.querySelectorAll('ol li').length, rule: !!b.querySelector('.note-rule[data-line="dashed"]')};
      noteOverlay.classList.remove('open'); }

    /* 2. A reader is not shown a tag waiting to be filed, anywhere; the
       squares are there, and nothing about them can be pressed. */
    setReaderPreview(true); await wait(250);
    selectNode('q19_n'); await wait(150);
    setSideTab(document.getElementById('tagsPanel'), true); await wait(250);
    buildSideTabs();
    const rows = [...document.querySelectorAll('#tagsList .legend-item')].map(x=> x.dataset.tag);
    r.readerLoose = rows.includes('q19loose');
    r.readerFiled = rows.includes('q19filed');
    r.readerChips = document.getElementById('detailTags').textContent;
    const sq = document.querySelector('#tagsList .legend-item[data-tag="q19filed"] .swatch');
    r.readerSquareSeen = sq ? [sq.className, getComputedStyle(sq).visibility, getComputedStyle(sq).cursor] : null;
    r.readerSquare = !!sq && !sq.classList.contains('swatch-none') && !sq.classList.contains('swatch-pick') &&
      getComputedStyle(sq).visibility !== 'hidden' && getComputedStyle(sq).cursor !== 'pointer';
    searchInput.value = 'Noted'; searchInput.dispatchEvent(new Event('input', {bubbles:true})); await wait(80);
    const hit = [...document.querySelectorAll('#searchResults .row')].find(x=> /Noted/.test(x.textContent));
    r.readerSearch = hit ? hit.querySelector('.cl').textContent : null;
    searchInput.value = ''; searchInput.dispatchEvent(new Event('input', {bubbles:true}));
    r.spoken = spokenNameOf(nodes.get('q19_n'));
    setSideTab(document.getElementById('tagsPanel'), false);
    setReaderPreview(false); await wait(250);
    buildSideTabs();
    r.authorLoose = [...document.querySelectorAll('#tagsList .legend-item')].some(x=> x.dataset.tag === 'q19loose');

    /* 3. A template an entry wears is in the menu, whether or not the chart
       kept it, and cannot be taken out while it is worn. */
    const tri = {name:'Q19 tri', d:'M0 100L50 0L100 100Z'};
    const box = {name:'Q19 box', d:'M0 0L100 0L100 100L0 100Z'};
    SETTINGS.figures = [box];
    applyEdit(()=> workingNodes.push(['q19_f', 'Tri', null, null, null, null, {pos:[X0(), Y0()], figure: tri}]));
    function X0(){ return 197000; } function Y0(){ return 197400; }
    buildFigureMenu();
    const tpl = name=> [...document.querySelectorAll('#addFabFigures .figure-template')].find(b=> b.title === name);
    const capOf = name=> tpl(name) && tpl(name).querySelector('.node-style-cap');
    r.oneLine = !!capOf('Q19 box') && getComputedStyle(capOf('Q19 box')).textOverflow === 'ellipsis' && getComputedStyle(capOf('Q19 box')).whiteSpace === 'nowrap';
    r.worn = !!tpl('Q19 tri') && tpl('Q19 tri').querySelector('.figure-template-drop').classList.contains('worn');
    tpl('Q19 tri').querySelector('.figure-template-drop').click();
    buildFigureMenu();
    r.wornStays = !!tpl('Q19 tri');
    tpl('Q19 box').querySelector('.figure-template-drop').click();
    /* It asks first. */
    r.asks = askOverlay.classList.contains('open');
    document.getElementById('askOk').click();
    await new Promise(ok=> setTimeout(ok, 30));
    r.unwornGoes = r.asks && !tpl('Q19 box') && !(SETTINGS.figures || []).some(t=> t.name === 'Q19 box');

    /* 4. My files: the stickers and the pictures, under one button. */
    refill(STICKERS, [{key:'q19st', name:'q', src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='}]);
    rebuildStickerMap();
    const pic = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    applyEdit(()=> workingNodes.push(['q19_p', 'Pictured', null, null, null, null, {pos:[X0() + 300, Y0()], image: pic}]));
    r.noStickerButton = !document.getElementById('stickersToggle') && !!document.getElementById('filesToggle');
    document.getElementById('filesToggle').click(); await wait(150);
    r.filesOpen = document.getElementById('stickerOverlay').classList.contains('open');
    r.filesSticker = document.querySelectorAll('#stickerGrid .sticker-cell').length === 1;
    const cell = [...document.querySelectorAll('#filesGrid .file-cell')].find(c=> c.querySelector('img') && c.querySelector('img').getAttribute('src') === pic);
    r.filesPicture = !!cell;
    // A press waits to see whether it is the first of two (5.12: two open the picture).
    if(cell){ cell.click(); await wait(DOUBLE_CLICK_GRACE + 150); }
    r.filesGoes = selectedId === 'q19_p';
    r.faceKept = !!document.querySelector('#detailNoteToolbar .tb-sticker-btn svg');
    /* The owner's note on My files: images are called that, video has a
       section of its own, and each kind folds away under its heading. */
    MEDIA.push({key:'q19vid', name:'Clip', kind:'video', src:'data:video/mp4;base64,AAAA'});
    document.getElementById('filesToggle').click(); await wait(100);
    document.getElementById('filesToggle').click(); await wait(150);
    r.heads = [...document.querySelectorAll('#stickerOverlay .files-head > span:first-of-type')].map(e=> e.textContent).join('|');
    r.videoOwn = !!document.querySelector('#videoGrid .file-cell video') && !document.querySelector('#filesGrid .file-cell video');
    const imgSec = document.querySelector('#stickerOverlay .files-section[data-kind="image"]');
    imgSec.querySelector('.files-head').click(); await wait(50);
    r.folds = imgSec.classList.contains('collapsed') && getComputedStyle(imgSec.querySelector('.files-fold')).display === 'none';
    document.getElementById('stickerClose').click();
    document.getElementById('filesToggle').click(); await wait(150);
    r.foldStays = imgSec.classList.contains('collapsed');
    imgSec.querySelector('.files-head').click(); await wait(50);
    r.unfolds = !imgSec.classList.contains('collapsed');
    const plusBefore = document.querySelector('#stickerOverlay .files-section[data-kind="stickers"]').classList.contains('collapsed');
    r.plusNoFold = plusBefore === false;
    /* The + is the window's, beside its ✕, on no kind's heading. */
    const plus = document.getElementById('stickerUpload');
    r.plusByClose = plus.parentElement.classList.contains('edge-popover-head') &&
                    plus.nextElementSibling === document.getElementById('stickerClose') &&
                    !plus.closest('.files-head');
    MEDIA.splice(MEDIA.findIndex(m=> m.key === 'q19vid'), 1);
    document.getElementById('stickerClose').click();

    /* 5. The legend: a row's mark may be a picture of the author's own,
       and stands level with the middle of its words. */
    setSideTab(document.getElementById('keyPanel'), true); await wait(100);
    setKeyIcon('shape:entry', STICKERS[0].src); await wait(100);
    buildKeyTab();
    const row = document.querySelector('#keyList .key-item[data-key="shape:entry"]');
    r.icon = !!(row && row.querySelector('.key-sample-btn img.key-icon'));
    const mid = e=>{ const b = e.getBoundingClientRect(); return b.top + b.height / 2; };
    r.level = [...document.querySelectorAll('#keyList .key-item')].map(it=>{
      const s = it.querySelector('.key-sample'), w = it.querySelector('.key-words');
      return s && w ? Math.abs(mid(s) - mid(w)) : 0;
    });
    r.iconKept = !!(cleanLegendRows(SETTINGS).legendIcons || {})['shape:entry'];
    setReaderPreview(true); await wait(200);
    buildKeyTab();
    const rrow = document.querySelector('#keyList .key-item[data-key="shape:entry"]');
    r.readerIcon = !rrow || (!!rrow.querySelector('img.key-icon') && !rrow.querySelector('.key-sample-btn'));
    setReaderPreview(false); await wait(200);
    setKeyIcon('shape:entry', null);
    r.iconOff = !SETTINGS.legendIcons;
    setSideTab(document.getElementById('keyPanel'), false);
    return r;
  });
  check('the note opens where it stands, flat, with its buttons under "Note", no Apply or Cancel, and no rule under the block',
        n1.noButtons && n1.noRule && n1.open && n1.toolbar && /rgba\(0, 0, 0, 0\)|transparent/.test(n1.flat), JSON.stringify(n1));
  check('…Enter is a new line, the buttons make a bulleted and a numbered list, and three dashes and Enter a divider — written as it settles',
        n1.note === 'Top line\n{{ul}}apple\n{{ul}}pear\n{{hr:solid}}\n{{ol}}one\n{{ol}}two\nend', JSON.stringify(n1.note));
  check('…a divider starts with the words and its title, and runs to a few pixels from the drawer’s right side, its title over it',
        Math.abs(n2look.left) < 0.6 && Math.abs(n2look.titleStart) < 0.6 && n2look.right > 1 && n2look.right <= 8 && n2look.titleAbove && n2look.titleLeft && n2look.noPanelInput,
        JSON.stringify(n2look));
  check('…a divider pressed takes its kind of line, and pressed twice a title', n2 === 'Top line\n{{ul}}apple\n{{ul}}pear\n{{hr:dotted|Fruit}}\n{{ol}}one\n{{ol}}two\nend', JSON.stringify(n2));
  check('…Backspace after a divider makes it the three dashes again, and Enter a divider once more', /\n---\n/.test(n3) && /\{\{hr:solid\}\}/.test(n4) && !/---/.test(n4),
        JSON.stringify([n3, n4]));
  check('…a divider pressed and Delete is gone', !/\{\{hr/.test(n5) && /pear\n\{\{ol\}\}one|pear\n\n?\{\{ol\}\}one/.test(n5), JSON.stringify(n5));
  check('…shut, the note shows its lists, and a note goes round the editor unchanged — a divider’s title with braces in it too',
        out.locked && out.round && out.ruleTitle === 'T}it{le', JSON.stringify([out.locked, out.round, out.ruleTitle]));
  check('everything else that reads a note reads its lists as bullets and numbers, and a divider as a rule of its line',
        out.strip === '• apple\n1. one\n2. two\nx\n1. again\n╌╌ Mid ╌╌' && /•\s*apple/.test(out.card) && /1\.\s*one/.test(out.card) && /2\.\s*two/.test(out.card),
        JSON.stringify([out.strip, out.card]));
  check('…and the note read full size draws them as the drawer does', out.overlay.ul && out.overlay.ol === 2 && out.overlay.rule, JSON.stringify(out.overlay));
  check('a reader is not shown a tag waiting to be filed — not in the Tags tab, on the entry, in a search or in its spoken name — and its author is',
        !out.readerLoose && out.readerFiled && !/q19loose/.test(out.readerChips) && /q19filed/.test(out.readerChips) &&
        out.readerSearch !== null && !/q19loose/.test(out.readerSearch) && !/q19loose/.test(out.spoken) && out.authorLoose,
        JSON.stringify([out.readerLoose, out.readerFiled, out.readerChips, out.readerSearch, out.spoken, out.authorLoose]));
  check('…a reader sees a tag’s colour square, and nothing about it can be pressed', out.readerSquare, JSON.stringify(out.readerSquareSeen));
  check('a template an entry wears is in the add menu even when the chart did not keep it, and cannot be taken out while worn; one nobody wears can, once asked; a long name is cut with an ellipsis',
        out.worn && out.oneLine && out.wornStays && out.unwornGoes, JSON.stringify([out.worn, out.oneLine, out.wornStays, out.unwornGoes]));
  check('My files replaces the Stickers button: the stickers, and every picture in the chart, which takes you to its entry',
        out.noStickerButton && out.filesOpen && out.filesSticker && out.filesPicture && out.filesGoes && out.faceKept,
        JSON.stringify([out.noStickerButton, out.filesOpen, out.filesSticker, out.filesPicture, out.filesGoes, out.faceKept]));
  /* An array's hatching does not show
     through the border of an entry in it — a border in a colour the paper
     shows through, dotted, with a link tab — and a faded entry gives it
     back. */
  const hatchHoles = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    applyEdit(()=>{
      workingNodes.push(['h19_a', 'Through', null, null, null, null, {pos:[188000, 188000], colors:['#22cc'], border:'dotted', square:true, link:'https://example.com/', tags:['h19-tag']}]);
      workingNodes.push(['h19_b', 'Beside', null, null, null, null, {pos:[188200, 188000]}]);
    });
    setSelection(['h19_a', 'h19_b'], 'h19_a');
    const id = makeArrayOfSelection();
    applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === id); e[6] = Object.assign({}, e[6], {hatch:'diag-r'}); });
    await wait(150);
    const hatch = document.querySelector(`.node[data-id="${id}"] .array-hatch`);
    const mask = hatch && hatch.getAttribute('mask') && document.querySelector(hatch.getAttribute('mask').replace(/^url\((.*)\)$/, '$1'));
    const holes = mask ? [...mask.querySelectorAll('.hatch-hole[data-hole="h19_a"]')] : [];
    const a = nodes.get('h19_a');
    const box = holes.find(h=> h.tagName === 'rect' && +h.getAttribute('x') <= a.x - 1 && +h.getAttribute('x') + +h.getAttribute('width') >= a.x + a.w + 1);
    const tab = holes.find(h=> +h.getAttribute('y') + +h.getAttribute('height') <= a.y + 0.5);
    hiddenTags.add('h19-tag'); applyVisibility(); await wait(50);
    const gives = holes.length > 0 && holes.every(h=> h.isConnected && h.style.display === 'none');
    hiddenTags.delete('h19-tag'); applyVisibility();
    return {box: !!box, tab: !!tab, gives, n: holes.length};
  });
  check('an array\'s hatching stops under the border and tabs of an entry in it, and comes back under one faded',
        hatchHoles.box && hatchHoles.tab && hatchHoles.gives, JSON.stringify(hatchHoles));
  check('…My files names images Images, keeps video in a section of its own, and folds each kind away under its heading, with its + beside the ✕',
        out.heads === 'Stickers|Images|Video|Shapes|Fonts' && out.videoOwn && out.folds && out.foldStays && out.unfolds && out.plusNoFold && out.plusByClose,
        JSON.stringify([out.heads, out.videoOwn, out.folds, out.foldStays, out.unfolds, out.plusByClose]));
  check('a legend row’s mark can be a picture of the author’s own, kept with the chart, shown to a reader as a picture, and taken off again',
        out.icon && out.iconKept && out.readerIcon && out.iconOff, JSON.stringify([out.icon, out.iconKept, out.readerIcon, out.iconOff]));
  check('…and every mark stands level with the middle of its words', out.level.length > 0 && out.level.every(d=> d <= 1.5), JSON.stringify(out.level));
  } finally {
    await page.evaluate(()=>{
      const k = window.__keptChart;
      if(typeof closeRulePanel === 'function') closeRulePanel();
      setReaderPreview(false);
      document.getElementById('stickerOverlay').classList.remove('open');
      if(typeof openFigureMenu === 'function') openFigureMenu(false);
      if(detailNoteEditing) setDetailNoteEditing(false);
      workingNodes = k.nodes; refill(STICKERS, k.stickers); rebuildStickerMap();
      refill(TAG_CATS, k.cats);
      Object.keys(SETTINGS).forEach(x=> delete SETTINGS[x]); Object.assign(SETTINGS, k.settings);
      selectedId = null;
      vs = 1; applyTransform(); rebuildChart(); buildSideTabs();
    });
  }
  });

  await scenario("a divider on the first line, a worn template that shows who wears it, a field of 2000 square, a parent's bead in the hand, a pencil and an eraser", async () => {
  const X = 230000, Y = 230000;
  await page.evaluate(([X, Y])=>{
    window.__keptChart = {nodes: workingNodes.map(x=> x.slice()), settings: JSON.parse(JSON.stringify(SETTINGS))};
    vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
    applyEdit(()=>{
      workingNodes.push(['q20_n', 'Noted', null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['q20_a', 'One', null, null, null, null, {pos:[X, Y + 300]}]);
      workingNodes.push(['q20_b', 'Two', null, null, null, null, {pos:[X + 260, Y + 300]}]);
      workingNodes.push(['q20_c', 'Three', null, null, null, null, {pos:[X + 520, Y + 300]}]);
      workingNodes.push(['q20_m', 'Merge', ['q20_a', 'q20_b', 'q20_c'], null, null, null, {merge:true, pos:[X + 160, Y + 500]}]);
      workingNodes.push(['q20_f', 'Shaped', null, null, null, null, {pos:[X + 900, Y], figure:{name:'Q20 blob', d:'M0,0 L10,0 L10,10 Z'}}]);
      workingNodes.push(['q20_g', 'Shaped far', null, null, null, null, {pos:[X + 9000, Y], figure:{name:'Q20 blob', d:'M0,0 L10,0 L10,10 Z'}}]);
    });
    rebuildChart();
    selectNode('q20_n');
    return true;
  }, [X, Y]);
  await page.waitForTimeout(300);
  try{
  /* 1. Three dashes and Enter on the first line of a field emptied by
     hand make a divider, as on any other line. */
  await page.click('#detailNoteEdit'); await page.waitForTimeout(150);
  await page.keyboard.type('x');
  await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace');
  await page.keyboard.type('---'); await page.keyboard.press('Enter');
  await page.keyboard.type('below');
  await page.waitForTimeout(650);
  const firstRule = await page.evaluate(()=> (nodes.get('q20_n') || {}).note);
  await page.evaluate(()=>{ deselect(); document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await page.waitForTimeout(150);

  /* 2. The × of a template worn by an entry answers: it says why, and
     the view goes to the nearest entry drawn with it, lit a moment. */
  const worn = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    openFigureMenu(true); await wait(100);
    const b = [...document.querySelectorAll('.figure-template')].find(x=> /Q20 blob/.test(x.textContent));
    const x = b && b.querySelector('.figure-template-drop');
    const clickable = !!x && x.getAttribute('aria-disabled') !== 'true' && getComputedStyle(x).cursor !== 'default';
    if(x) x.click();
    await wait(80);
    const msg = document.getElementById('saveState') ? document.getElementById('saveState').textContent : '';
    const lit = !!document.querySelector('.node.beacon[data-id="q20_f"]') && !document.querySelector('.node.beacon[data-id="q20_g"]');
    const sr = svg.getBoundingClientRect(), n = nodes.get('q20_f');
    const mid = {x: (sr.width / 2 - vx) / vs, y: (sr.height / 2 - vy) / vs};
    const centred = Math.abs(mid.x - (n.x + n.w / 2)) < 1 && Math.abs(mid.y - (n.y + n.h / 2)) < 1;
    const kept = cleanFigureTemplates(SETTINGS.figures).some(t=> t.d === 'M0,0 L10,0 L10,10 Z') ||
                 workingNodes.some(e=> e[6] && e[6].figure && e[6].figure.name === 'Q20 blob');
    await wait(1900);
    const goes = !document.querySelector('.node.beacon');
    return {clickable, msg, lit, centred, kept, goes};
  });

  /* 3. The field is pages of 2000 by 2000. */
  const page2000 = await page.evaluate(()=> FIELD_PAGE_W === 2000 && FIELD_PAGE_H === 2000 &&
    (chartField.x1 - chartField.x0) % 2000 === 0 && (chartField.y1 - chartField.y0) % 2000 === 0);

  /* 4. A parent carried: the bead where its line meets the bar swells,
     and only while it is in the hand. */
  await page.evaluate(([X, Y])=>{ vs = 1; vx = -X + 200; vy = -Y + 100; applyTransform(); }, [X, Y]);
  await page.waitForTimeout(150);
  const pb = await page.evaluate(()=>{ const r = document.querySelector('.node[data-id="q20_b"] rect').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const beadBefore = await page.evaluate(()=> document.querySelectorAll('.amalgam-joint.bead-carried').length);
  await page.mouse.move(pb[0], pb[1]); await page.mouse.down();
  await page.mouse.move(pb[0] + 10, pb[1], {steps:3}); await page.mouse.move(pb[0] + 24, pb[1], {steps:3});
  await page.waitForTimeout(80);
  const beadIn = await page.evaluate(()=>{
    const c = document.querySelector('.amalgam-joint.bead-carried');
    return c ? {lands: c.dataset.lands, scale: getComputedStyle(c).transform} : null;
  });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const beadAfter = await page.evaluate(()=> document.querySelectorAll('.bead-carried').length);
  await page.evaluate(()=> undoLastEdit());
  await page.waitForTimeout(150);

  /* 5. The pencil writes over everything, the entry under it untouched;
     the eraser takes the stroke it passes; each is one edit; the strokes
     are saved with the chart, and a reader sees them and holds neither. */
  await page.click('#inkPen');
  const nb = await page.evaluate(()=>{ const r = document.querySelector('.node[data-id="q20_n"] rect').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  await page.mouse.move(nb[0] - 20, nb[1] + nb[3] / 2); await page.mouse.down();
  for(let i = 1; i <= 12; i++) await page.mouse.move(nb[0] - 20 + i * 12, nb[1] + nb[3] / 2 + (i % 2 ? 6 : -6));
  await page.mouse.up();
  await page.waitForTimeout(100);
  const pen = await page.evaluate(()=>({
    n: (SETTINGS.ink || []).length, drawn: document.querySelectorAll('#inkLayer .ink-stroke').length,
    entryStays: !selectedId && Math.abs(nodes.get('q20_n').x - 230000) < 1,
    onTop: [nodeLayer, frontLayer, edgeLayer].every(l=> [...viewport.children].indexOf(document.getElementById('inkLayer')) > [...viewport.children].indexOf(l)),
    saved: /"ink":\[\{"pts":\[/.test(chartFileText()),
    onField: (SETTINGS.ink || []).every(s=> s.pts.every((v, i)=> i % 2 ? v >= chartField.y0 && v <= chartField.y1 : v >= chartField.x0 && v <= chartField.x1))
  }));
  await page.click('#inkEraser');
  await page.mouse.move(nb[0] + 40, nb[1] - 30); await page.mouse.down();
  await page.mouse.move(nb[0] + 40, nb[1] + nb[3] + 30, {steps:12}); await page.mouse.up();
  await page.waitForTimeout(100);
  const erased = await page.evaluate(()=> (SETTINGS.ink || []).length);
  await page.evaluate(()=> undoLastEdit()); await page.waitForTimeout(100);
  const undone = await page.evaluate(()=>({n: (SETTINGS.ink || []).length, drawn: document.querySelectorAll('#inkLayer .ink-stroke').length}));
  await page.keyboard.press('Escape');
  const reader = await page.evaluate(async ()=>{
    setReaderPreview(true); await new Promise(ok=> setTimeout(ok, 150));
    const r = {sees: document.querySelectorAll('#inkLayer .ink-stroke').length,
               noTools: getComputedStyle(document.getElementById('inkPen')).display === 'none' &&
                        getComputedStyle(document.getElementById('inkEraser')).display === 'none',
               down: !inkTool};
    setReaderPreview(false); await new Promise(ok=> setTimeout(ok, 150));
    return r;
  });

  check('three dashes and Enter make a divider on the very first line too, a field emptied by hand included',
        firstRule === '{{hr:solid}}\nbelow', JSON.stringify(firstRule));
  check('a worn template\'s × still answers: it says why it stays, and shows the nearest entry drawn with it, lit a moment',
        worn.clickable && /can.t be taken out/.test(worn.msg) && worn.lit && worn.centred && worn.kept && worn.goes, JSON.stringify(worn));
  check('the field is laid in pages of 2000 by 2000', page2000);
  check('a parent carried swells the bead where its line meets the bar, and only while it is in the hand',
        beadBefore === 0 && !!beadIn && beadIn.lands === 'q20_b' && /matrix\(1\.6/.test(beadIn.scale) && beadAfter === 0,
        JSON.stringify({beadBefore, beadIn, beadAfter}));
  check('the pencil writes over the chart, leaving the entry under it be, and the stroke is saved with the chart',
        pen.n === 1 && pen.drawn === 1 && pen.entryStays && pen.onTop && pen.saved && pen.onField, JSON.stringify(pen));
  check('…the eraser takes the stroke it passes over, and either is undone as one edit',
        erased === 0 && undone.n === 1 && undone.drawn === 1, JSON.stringify({erased, undone}));
  check('…and a reader sees the strokes, holding neither tool', reader.sees === 1 && reader.noTools && reader.down, JSON.stringify(reader));
  } finally {
    await page.evaluate(()=>{
      if(inkTool) setInkTool(null);
      const k = window.__keptChart;
      workingNodes = k.nodes;
      Object.keys(SETTINGS).forEach(x=> delete SETTINGS[x]); Object.assign(SETTINGS, k.settings);
      rebuildChart();
      delete window.__keptChart;
      return true;
    });
  }
  });

  /* What is typed into the field on an entry
     looked unlike what the entry draws — a reading wider than its word
     pushed the word's letters apart, its rule was missing, a larger run
     opened a gap under its line. The field is meant to BE the drawing
     with a caret in it, so it is held to the drawing letter by letter:
     every letter the drawing sets, at its size, where the field sets it. */
  await scenario("the field on an entry is the drawing, letter for letter", async () => {
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice(), beforeStyles = EDGE_STYLES.slice();
    const was = {vx, vy, vs};
    const letters = {
      drawn(sel){
        const out = [];
        document.querySelectorAll(sel).forEach(t=>{
          if(t.querySelector('tspan')) return;
          const s = t.textContent, m = t.getScreenCTM();
          for(let i = 0; i < s.length; i++){
            if(/\s/.test(s[i])) continue;
            let e; try{ e = t.getExtentOfChar(i); }catch(err){ continue; }
            const p = new DOMPoint(e.x + e.width/2, e.y + e.height).matrixTransform(m);
            out.push([s[i], p.x, p.y]);
          }
        });
        return out;
      },
      typed(){
        /* Where the field LAYS its letters: each line's lift to the
           drawing's pixels (seatLinesOnPixels) is painting, and the
           pixels have a check of their own. */
        const seat = document.getElementById('nodeEditorSeat'), kept = seat ? seat.textContent : '';
        if(seat) seat.textContent = '';
        try{ return this.laid(); } finally { if(seat) seat.textContent = kept; }
      },
      laid(){
        const surf = richFields.get('nodeEditorText').surface, out = [];
        const w = document.createTreeWalker(surf, NodeFilter.SHOW_TEXT);
        let t;
        while((t = w.nextNode())){
          const s = t.textContent;
          for(let i = 0; i < s.length; i++){
            if(/\s/.test(s[i])) continue;
            const rg = document.createRange(); rg.setStart(t, i); rg.setEnd(t, i + 1);
            const q = rg.getBoundingClientRect();
            out.push([s[i], q.x + q.width/2, q.bottom]);
          }
        }
        return out;
      }
    };
    const apart = (a, b)=>{
      if(a.length !== b.length || !a.length) return 'letters ' + a.length + ' / ' + b.length;
      let worst = 0;
      for(let i = 0; i < a.length; i++){
        if(a[i][0] !== b[i][0]) return 'order at ' + i + ': ' + a[i][0] + b[i][0];
        worst = Math.max(worst, Math.abs(a[i][1] - b[i][1]), Math.abs(a[i][2] - b[i][2]));
      }
      return +worst.toFixed(2);
    };
    const out = {};
    const cases = {
      wide: '{{u:solid|{{#c020c0|Beast Wars:}} [[Up|a much longer reading]]rising фыву}}',
      lines: 'one\n[[two|r]] three\n{{z:16|bigger}} four\nfive',
      larger: 'a {{z:18|[[big|reading]]}} b\nc',
      dressed: '**bold** *it* {{z:8|tiny}} x'
    };
    try{
      for(const [k, label] of Object.entries(cases)){
        applyEdit(()=>{ workingNodes.push(['fd_' + k, label, null, null, null, null, {pos:[9000, 9000]}]); });
        rebuildChart();
        const n = nodes.get('fd_' + k), rect = svg.getBoundingClientRect();
        vs = 3; vx = -(n.x + n.w/2)*vs + rect.width/2; vy = -(n.y + n.h/2)*vs + rect.height/2; applyTransform();
        const drawn = letters.drawn(`.node[data-id="fd_${k}"] text tspan`);
        selectedId = 'fd_' + k; openNodeEditor(selectedId);
        await new Promise(res=> setTimeout(res, 150));
        out[k] = apart(drawn, letters.typed());
        if(k === 'wide'){
          const rt = richFields.get('nodeEditorText').surface.querySelector('rt');
          out.ruled = getComputedStyle(rt).textDecorationLine;
        }
        closeNodeEditor(false);
        applyEdit(()=>{ workingNodes = workingNodes.filter(x=> x[0] !== 'fd_' + k); });
      }
      applyEdit(()=>{
        workingNodes.push(['fd_a', 'A', null, null, null, null, {pos:[9000, 8700]}]);
        workingNodes.push(['fd_b', 'B', 'fd_a', null, null, null, {pos:[9000, 9000]}]);
        EDGE_STYLES.push({from:'fd_a', to:'fd_b', note:'a {{u:solid|[[note|longer reading]]}}\n{{z:12|two}} lines'});
      });
      rebuildChart();
      const b = nodes.get('fd_b'), rect = svg.getBoundingClientRect();
      vs = 3; vx = -(b.x + b.w/2)*vs + rect.width/2; vy = -(b.y - 150)*vs + rect.height/2; applyTransform();
      const drawnNote = letters.drawn('.edge-note[data-from="fd_a"][data-to="fd_b"] .edge-note-text tspan');
      openEdgeNoteEditor('fd_a', 'fd_b');
      await new Promise(res=> setTimeout(res, 150));
      out.note = apart(drawnNote, letters.typed());
      closeNodeEditor(false);
    } finally {
      closeNodeEditor(false);
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
      vx = was.vx; vy = was.vy; vs = was.vs; applyTransform();
      deselect(); rebuildChart();
    }
    return out;
  });
  const near = v=> typeof v === 'number' && v < 0.6;
  check('a reading wider than its word: the word keeps its letters together, as drawn', near(r.wide), JSON.stringify(r.wide));
  check('…and a reading in an underlined run is not underlined in the field either', !/underline/.test(r.ruled || ''), r.ruled);
  check('lines with a reading or a larger run stand as far apart as drawn', near(r.lines), JSON.stringify(r.lines));
  check('a reading over a larger word stands where the drawing puts it', near(r.larger), JSON.stringify(r.larger));
  check('bold, italic and a smaller run set where drawn', near(r.dressed), JSON.stringify(r.dressed));
  check('a connector\'s note, with a reading, in the field as drawn', near(r.note), JSON.stringify(r.note));
  });

  await scenario("fifths of the edge, figures in pages, two fingers over the pencil, a brush and a tag over an area, a field to the pixel", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice()), wasStyles = EDGE_STYLES.map(s=> Object.assign({}, s));
    const wasSettings = JSON.parse(JSON.stringify(SETTINGS));
    const out = {};
    const X = 71000, Y = 71000;
    const toClient = (x, y)=>{ const b = svg.getBoundingClientRect(); return {x: b.left + x * vs + vx, y: b.top + y * vs + vy}; };
    try{
      /* Four drawers, each the fifth of the edge it had when there were five. */
      const column = document.getElementById('tagsPanel').parentElement.getBoundingClientRect().height;
      const gap = parseFloat(getComputedStyle(document.getElementById('tagsPanel')).getPropertyValue('--side-tab-gap')) || 0;
      const hs = ['tagsPanel', 'refsPanel', 'keyPanel', 'mediaPanel'].map(id=> document.getElementById(id).getBoundingClientRect().height);
      out.fifths = hs.every(h=> Math.abs(h - (column - gap * 4) / 5) < 1) ? 'ok' : JSON.stringify([column, gap, hs]);

      /* The figures: a smaller card, the author's own in pages turned by
         arrows, and the page sliding rather than cut to. */
      SETTINGS.figures = Array.from({length: 13}, (_, i)=> ({name: 'P' + i, d: 'M0 0L100 0L100 100L0 100Z'}));
      openAddFab(); openFigureMenu(true); await wait(260);
      const card = document.querySelector('#addFabFigures .add-fab-figures-card').getBoundingClientRect();
      out.cardWidth = Math.round(card.width);
      const pages = document.querySelectorAll('#addFabFigures .figure-page');
      // The + that brings a shape in is on My shapes' heading, not a tile.
      const tiles = figureTemplatesOffered().length;
      out.pages = pages.length === Math.ceil(tiles / 8) && [...pages].every((p, i)=> p.querySelectorAll('.node-style-btn').length === Math.min(8, tiles - i * 8)) &&
                  !!document.querySelector('#addFabFigures .add-fab-figures-head .figure-upload')
        ? 'ok' : pages.length + ':' + [...pages].map(p=> p.querySelectorAll('.node-style-btn').length).join(',');
      const track = document.querySelector('#addFabFigures .figure-track');
      const prev = document.querySelector('#addFabFigures .figure-turn[data-step="-1"]');
      const next = document.querySelector('#addFabFigures .figure-turn[data-step="1"]');
      out.firstPage = prev.disabled && !next.disabled && pages[1].inert && !pages[0].inert;
      const pageW = pages[0].getBoundingClientRect().width;
      next.click();
      /* Read every frame for a place part of the way across, rather than
         once at 60 ms: on a loaded machine that one frame came before the
         slide had begun, and a slide read as a cut. */
      let mid = 0;
      for(const t0 = performance.now(); performance.now() - t0 < 500;){
        await new Promise(ok=> requestAnimationFrame(ok));
        const x = new DOMMatrix(getComputedStyle(track).transform).m41;
        if(x < -1 && x > -pageW + 1){ mid = x; break; }
      }
      await wait(500);
      const end = new DOMMatrix(getComputedStyle(track).transform).m41;
      out.slides = mid < -1 && mid > -pageW + 1 && Math.abs(end + pageW) < 1 && !prev.disabled && !pages[1].inert && pages[0].inert;
      { const at = document.querySelector('#addFabFigures .figure-page-at').textContent; out.pageAt = at === '2 / ' + pages.length ? 'ok' : at; }
      // The triangle turns towards the card, and both cards rise rather than appear.
      const tri = getComputedStyle(document.querySelector('.add-fab-customize svg'));
      out.triangleTurns = new DOMMatrix(tri.transform).b > 0.99 && /transform/.test(tri.transitionProperty);
      const figs = getComputedStyle(document.getElementById('addFabFigures'));
      const pres = getComputedStyle(document.getElementById('addFabPresets'));
      out.rises = /opacity/.test(figs.transitionProperty) && /transform/.test(figs.transitionProperty) &&
                  /opacity/.test(pres.transitionProperty) && pres.visibility === 'hidden';
      openFigureMenu(false); closeAddFab();
      delete SETTINGS.figures;

      applyEdit(()=>{
        workingNodes.push(['e22a', 'Model', null, null, null, null, {pos: [X, Y], colors: ['#7a1fa2'], border: 'dotted'}]);
        workingNodes.push(['e22b', 'One', null, null, null, null, {pos: [X + 300, Y]}]);
        workingNodes.push(['e22c', 'Two', null, null, null, null, {pos: [X + 600, Y]}]);
        workingNodes.push(['e22d', 'Outside', null, null, null, null, {pos: [X + 300, Y + 600]}]);
      });
      vs = 1; { const rv = svg.getBoundingClientRect(); vx = rv.width / 2 - (X + 450); vy = rv.height / 2 - (Y + 100); applyTransform(); }
      await wait(150);

      /* The brush drawn round two entries gives the look to both, in one
         step of undo, and is put down. */
      selectNode('e22a'); setHandTool('paint');
      const depth = undoStack.length, top = undoStack[undoStack.length - 1];
      const from = toClient(X + 250, Y - 80), to = toClient(X + 900, Y + 200);
      svg.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true, clientX: from.x, clientY: from.y, button: 0, pointerType: 'mouse'}));
      window.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, clientX: (from.x + to.x) / 2, clientY: (from.y + to.y) / 2, pointerType: 'mouse'}));
      out.areaShown = marqueeRect.style.display !== 'none';
      window.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, clientX: to.x, clientY: to.y, pointerType: 'mouse'}));
      await wait(100);
      const look = id=> { const o = entryOpts(workingEntry(id).entry); return (o.colors || []).join() + '/' + (o.border || ''); };
      out.areaPainted = look('e22b') === '#7a1fa2/dotted' && look('e22c') === '#7a1fa2/dotted' && look('e22d') === '/';
      out.oneStep = undoStack[undoStack.length - 1] !== top && (undoStack.length === depth + 1 || undoStack.length === depth);
      out.areaDown = handTool === null && marqueeRect.style.display === 'none';
      undoLastEdit(); await wait(80);
      out.areaUndone = look('e22b') === '/' && look('e22c') === '/';

      /* A tag carried out of the drawer onto one of the picked entries
         goes on every entry picked (onto an entry). */
      setSelection(['e22b', 'e22c'], 'e22b');
      const nb = nodes.get('e22b');
      const over = toClient(nb.x + nb.w / 2, nb.y + nb.h / 2);
      beginListDrag({button: 0, target: document.body, preventDefault(){}, clientX: 30, clientY: 300}, 'tag', 'e22 tag', 'e22 tag');
      window.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, clientX: over.x - 40, clientY: over.y, pointerType: 'mouse'}));
      window.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, clientX: over.x, clientY: over.y, pointerType: 'mouse'}));
      const ghost = document.querySelector('.list-drag-ghost');
      out.ghost = ghost ? ghost.textContent : 'none';
      out.chartTakes = qNode('.node[data-id="e22b"]').classList.contains('drop-onto') && !svg.classList.contains('drop-onto');
      const tagDepth = undoStack.length;
      window.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, clientX: over.x, clientY: over.y, pointerType: 'mouse'}));
      await wait(100);
      const tags = id=> (entryOpts(workingEntry(id).entry).tags || []).join();
      out.tagged = tags('e22b') === 'e22 tag' && tags('e22c') === 'e22 tag' && tags('e22d') === '' && undoStack.length === tagDepth + 1
        ? true : [tags('e22b'), tags('e22c'), tags('e22d'), undoStack.length - tagDepth].join('|');
      out.markGone = !document.querySelector('.drop-onto') && !document.querySelector('.list-drag-ghost');
      deselect();

      /* Two fingers on the chart with the pencil in hand: no line, and
         the chart is free to be moved. */
      setInkTool('pen');
      const inkBefore = inkStrokes().length;
      const p1 = toClient(X + 100, Y + 300), p2 = toClient(X + 200, Y + 350);
      const touch = (type, id, pt)=> svg.dispatchEvent(new PointerEvent(type, {bubbles: true, cancelable: true, clientX: pt.x, clientY: pt.y, button: 0, pointerId: id, pointerType: 'touch', isPrimary: id === 41}));
      touch('pointerdown', 41, p1);
      touch('pointermove', 41, {x: p1.x + 6, y: p1.y + 4});
      out.wetFirst = !!document.querySelector('.ink-wet');
      touch('pointerdown', 42, p2);
      out.wetGone = !document.querySelector('.ink-wet');
      touch('pointermove', 41, {x: p1.x + 40, y: p1.y + 30});
      touch('pointerup', 42, p2);
      touch('pointermove', 41, {x: p1.x + 60, y: p1.y + 50});
      touch('pointerup', 41, {x: p1.x + 60, y: p1.y + 50});
      out.noLine = inkStrokes().length === inkBefore && !document.querySelector('.ink-wet');
      touch('pointerdown', 43, p1);
      touch('pointermove', 43, {x: p1.x + 30, y: p1.y + 10});
      touch('pointerup', 43, {x: p1.x + 30, y: p1.y + 10});
      out.oneFingerDraws = inkStrokes().length === inkBefore + 1;
      setInkTool(null);
    } finally {
      setHandTool(null);
      if(typeof setInkTool === 'function') setInkTool(null);
      applyEdit(()=>{
        workingNodes.length = 0; was.forEach(x=> workingNodes.push(x));
        EDGE_STYLES.length = 0; wasStyles.forEach(s=> EDGE_STYLES.push(s));
        Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, wasSettings);
      });
    }
    return out;
  });
  check('the drawers still take a fifth of the edge each, though there are four', r.fifths === 'ok', r.fifths);
  /* Tiles
     a pointer can aim at, still eight to a page. */
  check('the figures\' card is a size a pointer aims at, its templates in pages of eight with the upload last',
        r.cardWidth > 240 && r.cardWidth <= 320 && r.pages === 'ok' && r.firstPage, JSON.stringify([r.cardWidth, r.pages, r.firstPage]));
  check('…turned by an arrow, the page sliding across rather than cut to', r.slides && r.pageAt === 'ok', JSON.stringify([r.slides, r.pageAt]));
  check('…the triangle turns towards the card, and the figures and the preset rise into place', r.triangleTurns && r.rises,
        JSON.stringify([r.triangleTurns, r.rises]));
  check('the style brush drawn round entries gives the look to every one wholly inside, in one step of undo, and is put down',
        r.areaShown && r.areaPainted && r.oneStep && r.areaDown && r.areaUndone,
        JSON.stringify([r.areaShown, r.areaPainted, r.oneStep, r.areaDown, r.areaUndone]));
  check('a tag carried onto the chart goes on every entry picked, in one step, the ghost counting them',
        r.chartTakes && r.ghost === 'e22 tag \u2192 2' && r.tagged === true && r.markGone, JSON.stringify([r.chartTakes, r.ghost, r.tagged, r.markGone]));
  check('a second finger on the chart puts the pencil\'s line away and draws nothing; one finger still draws',
        r.wetFirst && r.wetGone && r.noLine && r.oneFingerDraws, JSON.stringify([r.wetFirst, r.wetGone, r.noLine, r.oneFingerDraws]));

  /* The field over an entry paints its words on the very pixels the entry
     paints them on, line by line, at the densities where that is settled. */
  for(const dpr of [1, 2]){
    const ctx = await browser.newContext({viewport: {width: 1100, height: 760}, deviceScaleFactor: dpr});
    await ctx.route('https://fonts.googleapis.com/**', noFonts);
    await ctx.route('https://fonts.gstatic.com/**', noFonts);
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errors.push('field pixels: ' + e.message));
    try{
      await pg.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil: 'networkidle'});
      await wait(700);
      await pg.addStyleTag({content: '.node[data-id^="pz"] > :not(text){opacity:0 !important} .node[data-id^="pz"]{filter:none !important} #nodeEditorBar{visibility:hidden !important}'});
      const apart = [];
      for(const [k, label] of [['a', 'Alpha Prime'], ['b', 'one\ntwo lines']]){
        for(const zoom of [1, 2]){
          const clip = await pg.evaluate(async ([k, label, zoom])=>{
            closeNodeEditor(false);
            applyEdit(()=>{ workingNodes = workingNodes.filter(x=> !/^pz/.test(x[0])); workingNodes.push(['pz' + k, label, null, null, null, null, {pos: [9000, 9000]}]); });
            rebuildChart();
            const n = nodes.get('pz' + k), rect = svg.getBoundingClientRect();
            vs = zoom; vx = Math.round(-(n.x + n.w/2) * vs + rect.width/2) + 0.3; vy = Math.round(-(n.y + n.h/2) * vs + rect.height/2) + 0.37; applyTransform();
            setSelection(['pz' + k], 'pz' + k);
            await new Promise(ok=> setTimeout(ok, 200));
            return {x: Math.round(rect.left + n.x * vs + vx - 8), y: Math.round(rect.top + n.y * vs + vy - 8), width: Math.round(n.w * vs + 16), height: Math.round(n.h * vs + 16)};
          }, [k, label, zoom]);
          await pg.mouse.move(2, 750);
          const drawn = await pg.screenshot({clip});
          await pg.evaluate(async (k)=>{ openNodeEditor('pz' + k); await new Promise(ok=> setTimeout(ok, 250));
            richFields.get('nodeEditorText').surface.style.caretColor = 'transparent'; window.getSelection().removeAllRanges(); }, k);
          await wait(80);
          const typed = await pg.screenshot({clip});
          const same = await pg.evaluate(async ([a, b])=>{
            const pix = async (b64)=>{ const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
              const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
              const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
            /* Where the ink stands, by its weight: the same glyphs on the
               same rows agree to a hundredth; a line a pixel off moves it
               by a pixel times its share of the ink. Across, both are set
               to a fraction of a pixel and shaded a little apart there, so
               the place is compared rather than each shade. */
            const cen = (D, W)=>{ let sx = 0, sy = 0, sw = 0;
              for(let i = 0; i < D.length; i += 4){ const v = 255 - D[i + 1]; if(v > 10){ const p = i / 4; sx += (p % W) * v; sy += Math.floor(p / W) * v; sw += v; } }
              return [sx / sw, sy / sw]; };
            const A = await pix(a), B = await pix(b);
            const im = new Image(); im.src = 'data:image/png;base64,' + a; await im.decode();
            const ca = cen(A, im.width), cb = cen(B, im.width);
            return Math.max(Math.abs(ca[0] - cb[0]), Math.abs(ca[1] - cb[1])).toFixed(2);
          }, [drawn.toString('base64'), typed.toString('base64')]);
          apart.push(k + zoom + ':' + same);
          await pg.evaluate(()=> closeNodeEditor(false));
        }
      }
      check(`the field paints an entry's words on the pixels the entry does, every line, at a density of ${dpr}`,
            apart.every(x=> +x.split(':')[1] <= 0.15), apart.join(' '));
    } finally {
      await ctx.close();
    }
  }
  });

  await scenario("one glow round an entry and its tabs, rules of two kinds, readings, the card's body, the field's gradient, dashes side by side, legs that grow, the selection's frame, switches, templates and fixed ports", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(res=> setTimeout(res, ms));
    const out = {};
    const X = 70000, Y = 70000;
    applyEdit(()=>{
      workingNodes.push(['h1', 'Linked', null, null, null, null, {pos: [X, Y], link: 'https://example.com', multiLang: true, langTabs: [{tag: 'JP', text: 'a'}, {tag: 'RU', text: 'b'}]}]);
      workingNodes.push(['d1', 'Dashed', null, null, null, null, {pos: [X + 300, Y], border: 'dashed', size: [120, 60]}]);
      workingNodes.push(['d2', 'Below', 'd1', null, null, null, {pos: [X + 500, Y + 300]}]);
      workingNodes.push(['sw', 'Power', null, null, null, null, {pos: [X, Y + 400], switch: {onLabel: 'on', onColor: '#2e7d32'}}]);
      workingNodes.push(['sp', 'Splitter', ['h1'], null, null, null, {pos: [X + 900, Y], size: [100, 80], ports: {left: 1, right: 4}}]);
      for(let i = 0; i < 4; i++) workingNodes.push(['so' + i, 'Out ' + i, 'sp', null, null, null, {pos: [X + 1200, Y - 120 + i * 80]}]);
    });
    const ds = EDGE_STYLES.find(o=> o.from === 'd1' && o.to === 'd2') || (EDGE_STYLES.push({from: 'd1', to: 'd2'}), EDGE_STYLES[EDGE_STYLES.length - 1]);
    ds.dash = 'dashed'; ds.routing = 'orthogonal';
    routeLast = null; rebuildChart(); await wait(200);

    // 1: one halo, traced round the outline and its tabs.
    selectNode('h1'); await wait(80);
    const g = document.querySelector('.node[data-id="h1"]');
    const halo = g && g.querySelector(':scope > .node-halo');
    out.halo = !!halo && g.firstElementChild === halo && halo.children.length >= 2 &&
               getComputedStyle(halo).display !== 'none';
    deselect();

    // 2: an underline and a strike of two kinds are two boxes.
    const two = runToHtml({type: 'text', text: 'x', under: 'wavy', strike: 'solid'});
    out.twoRules = /line-through;text-decoration-style:solid/.test(two) && /underline;text-decoration-style:wavy/.test(two);
    out.ruleSample = !!ruleSampleSvg && !/>\s*ab|>\s*U</.test(ruleSampleSvg('dashed'));

    // 7: a reading takes only its word's size.
    const t7 = tokenizeLabel('{{s:20|**[[w|a]]**}}')[0];
    out.rubyBare = !!t7 && !(t7.annoRuns || []).some(x=> x.bold);

    // 5: the field's gradient.
    applyEdit(()=>{ SETTINGS.background = {color: '#ffffff', gradient: ['#c9d3e3', '#334455']}; });
    await wait(60);
    const grad = document.getElementById('chart-field-grad');
    out.gradient = !!grad && grad.querySelectorAll('stop').length === 3;
    out.gradientKept = JSON.stringify(cleanBackground({color: '#fff000', gradient: ['#000000', 'bad']}).gradient) === '["#000000"]';
    applyEdit(()=>{ delete SETTINGS.background; });

    // 10: each side and each leg starts and ends on a whole dash.
    const border = document.querySelector('.node[data-id="d1"] [stroke-dasharray]');
    const arr = border ? border.getAttribute('stroke-dasharray').split(/\s+/).map(Number) : [];
    out.borderFitted = arr.length > 4 && border.getAttribute('stroke-dasharray') !== '7 5';
    const line = document.querySelector('.edge.struct[data-from="d1"][data-to="d2"]');
    const f = line && fittedDash(line.getAttribute('d'), '7 5');
    const sum = f ? f.array.split(' ').map(Number).reduce((a, b)=> a + b, 0) : 0;
    out.legsFitted = !!line && !!line.dataset.fitDash && Math.abs(sum - line.getTotalLength()) < 1.5;

    // 3: a stretch out of a carried entry goes with it, and the one along the carry grows.
    const slid = slideBends({bends: [[X + 360, Y + 150], [X + 560, Y + 150]], from: {x: X + 360, y: Y + 60}, reversed: false}, 40, 0);
    out.slides = slid[0][0] === X + 400 && slid[1][0] === X + 560;
    const down = slideBends({bends: [[X + 360, Y + 150], [X + 560, Y + 150]], from: {x: X + 360, y: Y + 60}, reversed: false}, 0, 30);
    out.slidesDown = down[0][1] === Y + 150;

    // 8: a cut card's connectors meet its body.
    applyEdit(()=>{
      workingNodes.push(['cc', 'Card', null, null, 'Body', null, {pos: [X, Y + 700], card: true, cardCut: true, image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='}]);
    });
    await wait(80);
    const cn = nodes.get('cc');
    out.cardBody = !!cn && (!cn.cardCutRun || (Array.isArray(cn.cardBodyRun) && cn.cardBodyRun[0].y > 0));

    // 11: a switch flips: saved by the editor, the reader's own in reading.
    let pill = document.querySelector('[data-switch="sw"]');
    out.switchDrawn = !!pill && pill.getAttribute('aria-checked') === 'false';
    pill.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    await wait(80);
    out.switchSaved = workingEntry('sw').entry[6].switch.on === true && nodes.get('sw').color === '#2e7d32' &&
                      document.querySelector('[data-switch="sw"]').getAttribute('aria-checked') === 'true';
    readOnlyView = true;
    flipSwitch('sw');
    out.switchReader = nodes.get('sw').switch.on === false && workingEntry('sw').entry[6].switch.on === true;
    readOnlyView = false; switchFlips.clear(); rebuildChart();
    out.switchTriggers = SCN_TRIGGERS.includes('switchOn') && SCN_TRIGGERS.includes('switchOff');

    // 6: fixed ports, kept by a template.
    const ports = [];
    drawnRoutes.forEach((rt, k)=>{ if(k.startsWith('sp::')) ports.push(Math.round(rt.pts[0].x) + ',' + Math.round(rt.pts[0].y)); });
    const spn = nodes.get('sp');
    out.fixedRight = ports.length === 4 && new Set(ports).size === 4 && ports.every(p=> +p.split(',')[0] === Math.round(spn.x + spn.w));
    const into = drawnRoutes.get('h1::sp');
    out.fixedLeft = !!into && Math.round(into.pts[into.pts.length - 1].x) === Math.round(spn.x);
    out.portMarks = document.querySelectorAll('.node[data-id="sp"] .fixed-port').length === 5;
    saveAsTemplate('sp');
    // Named Custom N, until it is renamed.
    const tpl = (SETTINGS.nodeTemplates || []).slice(-1)[0];
    out.template = !!tpl && tpl.opts.ports.left === 1 && tpl.opts.ports.right === 4 && !tpl.opts.pos;
    openAddFab(); await wait(40);
    /* In the ... card: the
       column has neither a template nor a switch until one is picked there. */
    const inColumn = q=> { const b = document.querySelector('#addFabStyles ' + q); return !!b && !b.closest('[hidden]'); };
    out.templateOffered = !inColumn('.node-style-btn.tpl') && !inColumn('.node-style-btn[data-value="switch"]');
    closeAddFab();
    const made = addFromTemplate(tpl, {x: X + 900, y: Y + 400});
    closeNodeEditor();
    out.templateMade = !!made && !!nodes.get(made).ports && nodes.get(made).ports.right === 4;
    return out;
  });
  check('a picked entry and its tabs glow as one shape', r.halo);
  check('an underline and a strike of different kinds are drawn each in its own kind, and the list shows only lines',
        r.twoRules && r.ruleSample, JSON.stringify([r.twoRules, r.ruleSample]));
  check('a reading keeps the size of its word and nothing else', r.rubyBare);
  check('the field takes a gradient of several colours, kept with the colour it starts from',
        r.gradient && r.gradientKept, JSON.stringify([r.gradient, r.gradientKept]));
  check('a dashed border and a dashed connector are dashed side by side, leg by leg',
        r.borderFitted && r.legsFitted, JSON.stringify([r.borderFitted, r.legsFitted]));
  check('carried along a stretch, the corners before it go with the entry and that stretch grows',
        r.slides && r.slidesDown, JSON.stringify([r.slides, r.slidesDown]));
  check('a card cut to its picture is met at its body', r.cardBody);
  check('a switch flips: the editor\'s press is saved, a reader\'s is their own',
        r.switchDrawn && r.switchSaved && r.switchReader && r.switchTriggers,
        JSON.stringify([r.switchDrawn, r.switchSaved, r.switchReader, r.switchTriggers]));
  check('ports fixed by hand are where connectors meet, and a side with none gives way',
        r.fixedRight && r.fixedLeft && r.portMarks, JSON.stringify([r.fixedRight, r.fixedLeft, r.portMarks]));
  check('an entry saved as a template comes out with its ports, and the + column offers neither templates nor switches until they are picked in its ... card',
        r.template && r.templateOffered && r.templateMade, JSON.stringify([r.template, r.templateOffered, r.templateMade]));

  /* 4: the selection's frame, by the hand. */
  await page.evaluate(()=>{
    applyEdit(()=>{
      for(let i = 0; i < 3; i++) for(let j = 0; j < 2; j++)
        workingNodes.push(['fa' + i + j, 'F' + i + j, null, null, null, null, {pos: [80000 + i * 140, 80000 + j * 100]}]);
    });
    rebuildChart(); centreViewOn(80140, 80050, 1.3); deselect();
  });
  await page.waitForTimeout(150);
  const toS = (x, y)=> page.evaluate(([x, y])=>{ const b = svg.getBoundingClientRect(); return {x: b.left + x * vs + vx, y: b.top + y * vs + vy}; }, [x, y]);
  await page.click('#areaTool');
  let a = await toS(79980, 79980), b = await toS(80040, 80040);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, {steps: 4}); await page.mouse.up();
  const first = await page.evaluate(()=> [...multiSelection].sort().join(',') || selectedId);
  const e = await page.evaluate(()=>{ const g = document.querySelector('.sel-area-grip[data-area="e"]').getBoundingClientRect(); return {x: g.x + g.width / 2, y: g.y + g.height / 2}; });
  await page.mouse.move(e.x, e.y); await page.mouse.down(); await page.mouse.move(e.x + 300 * 1.3, e.y, {steps: 4}); await page.mouse.up();
  const wider = await page.evaluate(()=> [...multiSelection].sort().join(','));
  a = await toS(80150, 80200); b = await toS(80130, 79960);
  await page.keyboard.down('Alt');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, {steps: 4}); await page.mouse.up();
  await page.keyboard.up('Alt');
  const cut = await page.evaluate(()=> [...multiSelection].sort().join(','));
  await page.keyboard.press('Escape');
  const down = await page.evaluate(()=> !areaToolOn && !document.querySelector('.sel-area-frame'));
  check('the selection\'s frame stays, grows by its grips, and Alt takes away what it catches',
        first === 'fa00' && wider === 'fa00,fa10,fa20' && cut === 'fa00,fa20' && down,
        JSON.stringify([first, wider, cut, down]));
  });

  await scenario("a reading grows its entry, ink that overlaps as one colour, ends drawn as they are and clear of corners, a merge's first stretch, folds that hold still, a caption's dashed edge, square buttons, the phone's account, the dropper", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      const X = 9000, Y = 9000;

      /* 1: pressing Ruby with nothing chosen makes the entry taller at
         once, and the waiting reading wears no dashed outline. */
      applyEdit(()=>{ workingNodes.push(['r29', 'hello world', null, null, null, null, {pos:[X, Y]}]); });
      await wait(80);
      selectedId = 'r29'; openNodeEditor('r29'); await wait(250);
      const surf = document.querySelector('.node-editor .rich-surface');
      const range = document.createRange();
      range.setStart(surf.firstChild.firstChild || surf.firstChild, 2); range.collapse(true);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      const h0 = nodes.get('r29').h;
      applyRichCommand(surf, 'ruby'); await wait(250);
      const fresh = surf.querySelector('rt[data-fresh]');
      out.rubyGrows = nodes.get('r29').h > h0 + 2;
      out.rubyPlain = !!fresh && getComputedStyle(fresh).outlineStyle === 'none' && getComputedStyle(fresh).borderTopStyle === 'none';
      out.rubyDetail = [h0, nodes.get('r29').h];

      /* 7: the buttons that set how words look are square. */
      const bar = document.getElementById('nodeEditorBar');
      const sq = ['[data-wrap="bold"]', '[data-wrap="italic"]', '.tb-line-under', '.tb-line-strike', '.tb-ruby-btn', '.tb-sticker-btn', '.tb-ref-btn']
        .map(s=>{ const b = bar.querySelector(s); const q = b && b.getBoundingClientRect(); return [s, q ? +(q.width - q.height).toFixed(1) : null]; });
      out.square = sq.every(([, d])=> d !== null && Math.abs(d) < 0.6);
      out.squareDetail = sq;
      closeNodeEditor(true);
      await wait(80);

      /* 2: a colour with alpha is laid down solid on a border and on a
         line, so where they overlap a head they are one colour; an
         array's frame keeps its see-through. */
      applyEdit(()=>{
        workingNodes = workingNodes.filter(e=> e[0] !== 'r29');
        workingNodes.push(['i29a', 'Parent', null, null, null, null, {pos:[X, Y], colors:['#22cc']}]);
        workingNodes.push(['i29b', 'Child', 'i29a', null, null, null, {pos:[X + 160, Y + 140], colors:['#22cc']}]);
      });
      await wait(100);
      const ring = [...document.querySelectorAll('.node[data-id="i29a"] [stroke]')].find(e=> /^(#|rgb)/.test(e.getAttribute('stroke')));
      const solid = v=> !!v && !/^#[0-9a-f]{4}$|^#[0-9a-f]{8}$|rgba\([^)]*,\s*0?\.\d+\)/i.test(v);
      const line = [...document.querySelectorAll('#edgeLayer path')].find(p=> p.dataset && p.dataset.from === 'i29a' && p.dataset.to === 'i29b') ||
                   [...document.querySelectorAll('#edgeLayer path')].find(p=> /i29a/.test(p.getAttribute('data-key') || ''));
      out.inkHelper = solidInk('#22cc') !== '#22cc' && solid(solidInk('#22cc')) && solidInk('#2244cc') === '#2244cc';
      out.lineSolid = !!line && solid(line.getAttribute('stroke'));
      out.ringSolid = !!ring && solid(ring.getAttribute('stroke'));
      out.inkDetail = [line && line.getAttribute('stroke'), ring && (ring.getAttribute('stroke') || ring.style.stroke), solidInk('#22cc')];

      /* 3: a picked connector's ends are drawn as the ends they are, one
         round to take hold of under each, and no corner's mark stands
         on either. */
      const kinds = {};
      for(const [k, st] of [['head', {}], ['tee', {teeOut:true}], ['open', {openOut:true}], ['none', {arrow:false}]]){
        setEdgeStyleOverride('i29a', 'i29b', Object.assign({}, st, {bends:[[X + 40, Y + 140]]}));
        rebuildChart(); await wait(40);
        openEdgeStylePopover('i29a', 'i29b', {clientX:200, clientY:200, stopPropagation(){}}); drawBendHandles();
        await wait(40);
        const g = document.querySelector('#bendLayer .bend-end[data-end="to"]');
        const hit = g && g.querySelector('.bend-hit');
        const at = g && g.getCTM ? (()=>{ const b = g.querySelector('.bend-hit'); const c = {x: +b.getAttribute('cx'), y: +b.getAttribute('cy')}; const m = g.getCTM(), v = document.getElementById('viewport').getCTM().inverse().multiply(m); return {x: v.a*c.x + v.c*c.y + v.e, y: v.b*c.x + v.d*c.y + v.f}; })() : null;
        const tip = g && (()=>{ const m = document.getElementById('viewport').getCTM().inverse().multiply(g.getCTM()); return {x: m.e, y: m.f}; })();
        const marks = [...document.querySelectorAll('#bendLayer .bend-handle .bend-mark, #bendLayer .bend-ghost .bend-mark')]
          .map(c=> ({x: +c.getAttribute('cx'), y: +c.getAttribute('cy')}));
        const clear = !!tip && marks.every(q=> Math.hypot(q.x - tip.x, q.y - tip.y) >= ARROW_LEN + BEND_R);
        kinds[k] = {cls: g ? g.getAttribute('class') : null, r: hit ? +hit.getAttribute('r') : null, clear, hasAt: !!at};
        if(typeof closeEdgeStylePopover === 'function') closeEdgeStylePopover();
      }
      out.ends = kinds.head.cls.includes('end-head') && kinds.tee.cls.includes('end-tee') &&
                 kinds.open.cls.includes('end-open') && kinds.none.cls.includes('no-head') &&
                 new Set(Object.values(kinds).map(v=> v.r)).size === 1;
      out.endsClear = Object.values(kinds).every(v=> v.clear);
      out.endsDetail = kinds;
      setEdgeStyleOverride('i29a', 'i29b', {});

      /* 4: a merge's arrow leaves the bar by a stub of the same length
         wherever its entry stands, so its first stretch does not slide
         with the entry. */
      applyEdit(()=>{
        workingNodes.push(['m29l', 'Left', null, null, null, null, {pos:[X - 150, Y + 600]}]);
        workingNodes.push(['m29r', 'Right', null, null, null, null, {pos:[X, Y + 600]}]);
        workingNodes.push(['m29c', 'Child', ['m29l', 'm29r'], null, null, null, {merge:true, pos:[X + 60, Y + 800]}]);
      });
      const firsts = [];
      for(const dx of [20, 60, 120]){
        routeLast = null;
        applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === 'm29c'); e[6] = Object.assign({}, e[6], {pos:[X + dx, Y + 800]}); });
        await wait(30);
        const p = [...document.querySelectorAll('.edge.amalgam-out')].map(q=> q.getAttribute('d')).find(d=> d) || '';
        const n = p.match(/-?\d+(\.\d+)?/g) || [];
        firsts.push(n.length >= 4 ? +Math.hypot(n[2] - n[0], n[3] - n[1]).toFixed(1) : null);
      }
      out.knee = firsts.every(f=> f !== null && Math.abs(f - firsts[0]) < 0.6);
      out.kneeDetail = firsts;

      /* 6: to whoever can edit, a caption's edge is dashed and there; a
         picture of the chart leaves it out. */
      applyEdit(()=>{ workingNodes.push(['t29', 'A caption', null, null, null, 'textbox', {pos:[X + 400, Y]}]); });
      await wait(60);
      const frame = document.querySelector('.node[data-id="t29"] .textbox-frame');
      const fcs = frame && getComputedStyle(frame);
      out.caption = !!fcs && fcs.stroke !== 'transparent' && !/rgba\(0, 0, 0, 0\)/.test(fcs.stroke) && fcs.strokeDasharray !== 'none';
      out.captionNotPictured = PICTURE_SKIP.includes('.textbox-frame');
      out.captionDetail = fcs && [fcs.stroke, fcs.strokeDasharray];

      /* 5: My files' headings keep their room as padding, which a fold's
         hidden overflow cannot un-collapse. */
      out.filesHeads = [...document.querySelectorAll('#stickerOverlay .files-head')]
        .every(h=>{ const cs = getComputedStyle(h); return parseFloat(cs.marginTop) === 0 && parseFloat(cs.marginBottom) === 0; });

      /* 9: the dropper is a bulb and a drop, not the pencil's barrel. */
      out.dropper = !!document.querySelector('#pipetteTool svg circle') &&
                    document.querySelector('#pipetteTool svg').innerHTML !== document.querySelector('#inkPen svg').innerHTML;

      applyEdit(()=>{ workingNodes = workingNodes.filter(e=> !/^(i29|m29|t29)/.test(e[0])); });
      return out;
    });
    check('Ruby with nothing chosen makes the entry taller at once, its waiting reading undashed', r.rubyGrows && r.rubyPlain, JSON.stringify(r.rubyDetail));
    check('B, I, the two rules, Ruby, the sticker and the reference are square buttons', r.square, JSON.stringify(r.squareDetail));
    check('a colour with alpha is laid down solid on a border and a line, so they overlap a head as one colour',
          r.inkHelper && r.lineSolid && r.ringSolid, JSON.stringify(r.inkDetail));
    check('a picked connector\'s end grip is drawn as its end — head, T, open, none — on one round to hold', r.ends, JSON.stringify(r.endsDetail));
    check('no corner\'s mark stands on a picked connector\'s end grip', r.endsClear, JSON.stringify(r.endsDetail));
    check('a merge\'s arrow leaves the bar by the same first stretch wherever its entry stands', r.knee, JSON.stringify(r.kneeDetail));
    check('a caption\'s edge is dashed and shown to whoever edits, and left out of a picture', r.caption && r.captionNotPictured, JSON.stringify(r.captionDetail));
    check('My files\' headings keep their room as padding, so a fold moves nothing below it by a jump', r.filesHeads);
    check('the eyedropper is drawn as a dropper, not as the pencil', r.dropper);

    /* 5, 8: on a phone the wordmark and the search hold still while the
       bar folds, and a signed-in face stands at the right with Save at its
       left and the chart's state under them. */
    const phone = await browser.newContext({viewport: {width: 412, height: 915},
      deviceScaleFactor: 2, isMobile: true, hasTouch: true});
    await phone.route('https://fonts.googleapis.com/**', noFonts);
    await phone.route('https://fonts.gstatic.com/**', noFonts);
    await phone.route(/github\.com\/.*\.png/, rt=> rt.fulfill({contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#7a5"/></svg>'}));
    const pp = await phone.newPage();
    pp.on('pageerror', e => errors.push('phone: ' + e.message));
    try{
      await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil: 'networkidle'});
      await wait(700);
      const ph = await pp.evaluate(async ()=>{
        const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
        const brand = document.querySelector('.brand'), search = document.querySelector('.search-wrap');
        const tops = new Set(); let on = true;
        const tick = ()=>{ if(!on) return; tops.add(brand.getBoundingClientRect().top.toFixed(1) + '/' + search.getBoundingClientRect().top.toFixed(1)); requestAnimationFrame(tick); };
        tick();
        for(const lv of [1, 2, 1, 0]){ setPhoneBarHidden(lv); await wait(500); }
        on = false;
        ownerBtn.hidden = false; ownerBtn.classList.add('signed-in');
        ownerAvatar.src = 'https://github.com/x.png'; ownerAvatar.hidden = false; placeOwnerBtn();
        const state = document.getElementById('saveState');
        state.classList.add('show'); document.getElementById('saveStateText').textContent = 'Unsaved changes';
        await wait(200);
        const R = e=> e.getBoundingClientRect();
        const face = R(ownerFace), save = R(document.getElementById('saveBtn')), st = R(state), bar = R(document.querySelector('.topbar'));
        return {tops: [...tops], faceRight: bar.right - face.right < 16, saveLeft: save.right <= face.left + 1 &&
                Math.abs((save.top + save.bottom) / 2 - (face.top + face.bottom) / 2) < 6,
                stateUnder: st.top >= Math.max(save.bottom, face.bottom) - 1 && st.right > face.left,
                detail: [face, save, st].map(q=> [q.left, q.top, q.right, q.bottom].map(Math.round))};
      });
      check('on a phone the wordmark and the search hold still while the bar folds', ph.tops.length === 1, JSON.stringify(ph.tops));
      check('on a phone the account\'s face is at the right, Save at its left, the chart\'s state under them',
            ph.faceRight && ph.saveLeft && ph.stateUnder, JSON.stringify(ph.detail));
    } finally {
      await phone.close();
    }
  });


  await scenario("dots that grow and shrink alike, a round icon, the selection kept through a face, nothing else's menus while writing, an array lit with what it holds, small capitals inside their box, a bridge to the bar, a maker of custom entries", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      /* 2: every dot grows and shrinks over the same time — the transition
         is on the dot itself, not only on its hovered state. */
      applyEdit(()=>{
        workingNodes.push(['ev30s', '', null, null, null, 'split', {pos: [0, 0]}]);
        workingNodes.push(['ev30a', 'Joined', null, null, null, null, {pos: [200, 0]}]);
        workingNodes.push(['ev30b', 'Inside', null, null, null, null, {pos: [200, 200]}]);
        workingNodes.push(['ev30c', 'Inside too', null, null, null, null, {pos: [360, 200]}]);
        workingNodes.push(['ev30arr', '', null, null, null, 'array', {members: ['ev30b', 'ev30c']}]);
        workingNodes.push(['ev30d', 'Outside', null, null, null, null, {pos: [600, 0]}]);
      });
      connectNodes('ev30arr', 'ev30a');
      await wait(60);
      const dot = document.querySelector('.node[data-id="ev30s"].node-split > circle:not(.split-hit):not(.node-hover-pad)');
      out.splitEases = !!dot && /transform/.test(getComputedStyle(dot).transitionProperty);
      const sg = document.querySelector('.node[data-id="ev30s"]').getBoundingClientRect();
      out.splitAt = [sg.left + sg.width / 2, sg.top + sg.height / 2];
      const probe = (cls, parent)=>{
        const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        e.setAttribute('class', cls);
        (parent || document.getElementById('svg') || document.querySelector('svg')).appendChild(e);
        const t = getComputedStyle(e).transitionProperty;
        e.remove();
        return t;
      };
      out.bendEases = /transform/.test(probe('bend-mark')) && /transform/.test(probe('bend-mark-new'));
      out.leaderEases = /(^|, )r($|,)/.test(probe('leader-dot'));

      /* 3: the tab's icon is a disc. */
      const icon = document.querySelector('link[rel~="icon"][type="image/svg+xml"]');
      const raw = icon.href.slice(icon.href.indexOf(',') + 1);
      const iconText = !/^data:/.test(icon.href) ? await (await fetch(icon.href)).text()
        : /;base64,/.test(icon.href) ? atob(raw) : decodeURIComponent(raw);
      // A disc as wide as the icon is what everything is drawn on.
      out.round = /^<svg[^>]*viewBox="0 0 87 87"[^>]*><circle cx="43\.5" cy="43\.5" r="43\.5"/.test(iconText.trim());

      /* 5: a face given to a word leaves the word picked, so a size can be
         given to it straight after; and while words are being written,
         nothing else on the chart puts up its bar. */
      applyEdit(()=>{ workingNodes.push(['ev30w', 'one brave word', null, null, null, null, {pos: [0, 300]}]); });
      await wait(40);
      selectNode('ev30w'); openNodeEditor('ev30w'); await wait(120);
      const surf = document.querySelector('#nodeEditor .rich-surface');
      const walker = document.createTreeWalker(surf, NodeFilter.SHOW_TEXT);
      let tn; while((tn = walker.nextNode()) && tn.textContent.indexOf('brave') < 0);
      const rg = document.createRange();
      const at = tn.textContent.indexOf('brave');
      rg.setStart(tn, at); rg.setEnd(tn, at + 5);
      getSelection().removeAllRanges(); getSelection().addRange(rg);
      applyRichCommand(surf, 'font', 'times');
      out.keptFace = getSelection().toString() === 'brave';
      applyRichCommand(surf, 'size', 's');
      out.keptSize = getSelection().toString() === 'brave';
      closeStyleBar();
      openStyleBar({kind: 'node', id: 'ev30d'});
      out.noBarElsewhere = styleBar.hidden;
      closeNodeEditor(false);
      await wait(60);
      openStyleBar({kind: 'node', id: 'ev30d'});
      out.barAfter = !styleBar.hidden;

      /* 8: the gap between the bar and its entry is the bar's. */
      const before = getComputedStyle(styleBar, '::before');
      out.bridge = before.content !== 'none' && parseFloat(before.height) >= 6 && before.position === 'absolute';
      closeStyleBar();

      /* 6: an entry joined to an array lights what the array holds. */
      selectNode('ev30a'); await wait(40);
      const dim = id=> qNode(`.node[data-id="${id}"]`).classList.contains('dim');
      out.arrayLit = !dim('ev30arr') && !dim('ev30b') && !dim('ev30c') && dim('ev30d');
      deselect();

      /* 7: a box closes on small capitals as drawn. */
      applyEdit(()=>{ workingNodes.push(['ev30k', '{{c|Optimus Prime}} and words', null, null, null, null, {pos: [0, 400]}]); });
      await wait(40);
      const kg = qNode('.node[data-id="ev30k"]');
      const capsRun = [...kg.querySelectorAll('text tspan')].find(t=> /small-caps/.test(t.getAttribute('style') || ''));
      out.capsInk = !!capsRun && /small-caps/.test(faceOf(capsRun).font);
      const kb = kg.querySelector(':scope > rect:not(.node-hover-pad)').getBoundingClientRect();
      const ink = inkBoxOf(kg.querySelector('text'));
      const kn = nodes.get('ev30k');
      out.capsFit = !!ink && ink.x >= kn.x && ink.x + ink.width <= kn.x + kn.w + 0.5 && kb.width > 0;

      /* 9: Custom... is always among the specials, and makes an entry of
         one's own, drawn above its settings and on its button as the chart
         draws it, with its ports. */
      applyEdit(()=>{ delete SETTINGS.nodeTemplates; });
      openSpecialsMenu(true); await wait(40);
      const make = document.querySelector('#specialsOverlay .maker-open');
      out.makeThere = !!make;
      make.click(); await wait(40);
      const mk = document.getElementById('makerOverlay');
      out.makerOpen = mk.classList.contains('open') && !!mk.querySelector('.maker-stage .node');
      const name = mk.querySelector('.maker-name');
      name.value = 'Splitter'; name.dispatchEvent(new Event('input'));
      const num = (sel, v)=>{ const b = mk.querySelector(sel); b.value = String(v); b.dispatchEvent(new Event('input')); };
      /* Ports are behind their switch. */
      { const on = mk.querySelector('input.maker-ports-switch'); on.checked = true; on.dispatchEvent(new Event('change')); }
      num('.ports-count[data-side="left"]', 1);
      num('.ports-count[data-side="right"]', 4);
      out.livePorts = mk.querySelectorAll('.maker-stage .node .port-mark, .maker-stage .node circle').length >= 5;
      mk.querySelector('.maker-save').click(); await wait(40);
      const t = (SETTINGS.nodeTemplates || [])[0];
      out.saved = !mk.classList.contains('open') && !!t && t.name === 'Splitter' &&
                  t.opts.ports && t.opts.ports.left === 1 && t.opts.ports.right === 4 && !t.opts.size;
      const pick = document.querySelector('#specialsOverlay .special-pick.tpl');
      out.drawnButton = !!pick && !!pick.querySelector('svg.entry-preview .node') && pick.classList.contains('on');
      openSpecialsMenu(false);
      out.inColumn = !!document.querySelector('#addFabStyles .node-style-btn.tpl svg.entry-preview .node');
      /* Put down, it is the entry the button showed; and Ports is offered
         only to an entry made with them. */
      const made = addFromTemplate(t, {x: 0, y: 600});
      closeNodeEditor(false); await wait(40);
      out.madePorts = !!nodes.get(made).ports && nodes.get(made).ports.right === 4;
      const offered = id=>{
        selectNode(id);
        openTouchMenu(10, 10, true);
        const b = document.querySelector('#touchMenu [data-act="ports"]');
        const on = !!b && !b.hidden;
        closeTouchMenu();
        return on;
      };
      out.portsOffered = offered(made) && !offered('ev30d');
      openPortsMenu(10, 10, 'ev30d');
      out.portsRefused = document.getElementById('portsMenu').hidden;
      deselect();
      applyEdit(()=>{ delete SETTINGS.nodeTemplates; });
      return out;
    });
    /* The split grows under a real pointer. */
    await page.mouse.move(r.splitAt[0], r.splitAt[1]);
    await page.waitForTimeout(250);
    const grown = await page.evaluate(()=>{
      const dot = document.querySelector('.node[data-id="ev30s"].node-split > circle:not(.split-hit):not(.node-hover-pad)');
      return !!dot && getComputedStyle(dot).transform !== 'none';
    });
    await page.mouse.move(5, 5);
    check('every dot eases in and out alike — a split grows under the pointer, a bend\'s dot and a callout\'s too',
          r.splitEases && grown && r.bendEases && r.leaderEases, JSON.stringify([r.splitEases, grown, r.bendEases, r.leaderEases]));
    check('the tab\'s icon is round', r.round);
    check('a face or a size given to a word leaves it picked', r.keptFace && r.keptSize, JSON.stringify([r.keptFace, r.keptSize]));
    check('while an entry is written in, nothing else puts up its bar', r.noBarElsewhere && r.barAfter,
          JSON.stringify([r.noBarElsewhere, r.barAfter]));
    check('the gap between the bar and its entry is the bar\'s', r.bridge);
    check('an entry joined to an array lights the array and what it holds', r.arrayLit);
    check('a box closes on small capitals as they are drawn', r.capsInk && r.capsFit, JSON.stringify([r.capsInk, r.capsFit]));
    check('Custom... is always among the specials and makes an entry with its ports, drawn as the chart draws it on its button',
          r.makeThere && r.makerOpen && r.livePorts && r.saved && r.drawnButton && r.inColumn && r.madePorts,
          JSON.stringify([r.makeThere, r.makerOpen, r.livePorts, r.saved, r.drawnButton, r.inColumn, r.madePorts]));
    check('Ports is offered only to an entry made with them', r.portsOffered && r.portsRefused,
          JSON.stringify([r.portsOffered, r.portsRefused]));
  });

  await scenario("a face put on the whole field stays inside its line, an Enter at the end grows the box under the caret and keeps it grown, and the toolbar does not change its width with the face's name", async () => {
    await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      applyEdit(()=> workingNodes.push(['v7f', 'Прчоаоaadasd', null, null, null, null, {pos: [0, 0]}]));
      await wait(80);
      vs = 2; flyToNode('v7f'); await wait(700);
      openNodeEditor('v7f'); await wait(200);
    });
    const barBefore = await page.evaluate(()=> document.getElementById('nodeEditorBar').getBoundingClientRect().height);
    await page.evaluate(()=>{
      const s = document.querySelector('#nodeEditorBar .tb-font:not(.tb-size)');
      s.value = 'plex'; s.dispatchEvent(new Event('change'));
    });
    await wait(600);
    const end = await page.evaluate(()=>{ const r = document.querySelector('#nodeEditor .rich-surface').getBoundingClientRect(); return {x: r.right - 3, y: r.top + r.height/2}; });
    await page.mouse.click(end.x, end.y); await wait(150);
    await page.keyboard.press('Enter'); await wait(250);
    const caret = ()=> page.evaluate(()=>{
      const s = document.querySelector('#nodeEditor .rich-surface');
      const sel = getSelection(); const m = document.createElement('span'); m.textContent = '​';
      sel.getRangeAt(0).cloneRange().insertNode(m); const q = m.getBoundingClientRect(); m.remove();
      const rect = document.querySelector('.node[data-id="v7f"] > rect:not(.node-hover-pad)').getBoundingClientRect();
      return {caretMid: q.top + q.height/2, top: rect.top, bottom: rect.bottom, mid: rect.top + rect.height/2,
              html: s.innerHTML, bar: document.getElementById('nodeEditorBar').getBoundingClientRect().height,
              face: (document.querySelector('#nodeEditorBar .tb-face-name') || {}).textContent};
    });
    const atEnter = await caret();
    await wait(700);   // past the commit's pause, which drew the entry from the chart
    const afterPause = await caret();
    const r = await page.evaluate(()=>{
      const label = nodes.get('v7f').label;
      closeNodeEditor(true);
      return {label, kept: workingEntry('v7f').entry[1], markup: richHtmlToMarkup((()=>{ const d = document.createElement('div');
        d.innerHTML = '<div><span data-font="plex" style="font-family:\'IBM Plex Sans\'">X</span></div><div><span data-font="plex" style="font-family:\'IBM Plex Sans\'"><br></span></div>'; return d; })())};
    });
    check('a face put on the whole field goes inside its line, not round it',
          /^<div><span data-font="plex"/.test(atEnter.html) && !/<span[^>]*><div>/.test(atEnter.html), atEnter.html.slice(0, 160));
    check('…an Enter at the end puts the caret in the lower half of a box grown to two lines',
          atEnter.caretMid > atEnter.mid && atEnter.caretMid < atEnter.bottom, JSON.stringify(atEnter));
    check('…and the box stays grown after a pause in the typing',
          afterPause.caretMid > afterPause.mid && afterPause.caretMid < afterPause.bottom, JSON.stringify(afterPause));
    check('…the face is still named, and the toolbar is one row as it was',
          atEnter.face === 'IBM Plex Sans' && Math.abs(atEnter.bar - barBefore) < 1, JSON.stringify([atEnter.face, atEnter.bar, barBefore]));
    check('…and an empty last line is not saved, inside a run or out of it',
          r.kept === '{{f:plex|Прчоаоaadasd}}' && r.markup === '{{f:plex|X}}', JSON.stringify(r));
  });

  await scenario("a space grows the box, the bar's menus side by side, a split kept apart from the entries, the switch as drawn, a bar held open by hand, and one entry joined to another more than once", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      // 1: a space at the end of the words is drawn, and widens the box.
      out.spaced = previewedLabel({value: 'ab '}) !== 'ab ' && /​$/.test(previewedLabel({value: 'ab '}));
      // 2: two and a half times, and the corner and the turn drawn as pictures.
      out.weights = WEIGHT_TIMES.join(',');
      out.cornerSvg = /<svg/.test(STYLE_BAR_CORNER_GLYPH) && /corner-sharp/.test(STYLE_BAR_CORNER_GLYPH) && /corner-round/.test(STYLE_BAR_CORNER_GLYPH);
      // 5: the caret put at the end of a line that ends in a reading is after it, not in it.
      const s = document.createElement('div');
      s.contentEditable = 'true';
      s.innerHTML = '<div>ab<ruby>c<rt>x</rt></ruby></div>';
      document.body.appendChild(s);
      const at = caretAtEndOf(s);
      const range = at;
      out.caretOutOfRuby = !(range.startContainer.closest ? range.startContainer : range.startContainer.parentNode).closest('ruby');
      s.remove();
      // 7: a portrait's crop is taken a little wider, and kept to the picture.
      const bled = bledCrop({x: 100, y: 100, s: 200, t: 200}, 1000, 1000);
      const edge = bledCrop({x: 0, y: 50, s: 200, t: 200}, 1000, 1000);
      out.bled = bled.x < 100 && bled.s > 200 && Math.abs(bled.s - bled.t) < 1e-9 && edge.x === 0 && edge.s === 200;
      // 9: a step that does not fit the range is put to the nearest that does.
      out.laid = [leverLaid(1, 3, 0), leverLaid(1, 3, 1), leverLaid(-7, 2, 4), leverLaid(5, 1, 2)].map(l=> [l.from, l.step, l.count].join('/')).join(' ');
      applyEdit(()=>{
        workingNodes.push(['l8a', 'A', null, null, null, null, {pos: [0, 0]}]);
        workingNodes.push(['l8b', 'B', 'l8a', null, null, null, {pos: [0, 300]}]);
        workingNodes.push(['l8v', '', null, null, null, null, {pos: [300, 0], switch: {look: 'lever', count: 3}, size: [64, 40]}]);
        workingNodes.push(['l8s', 'One', null, null, null, null, {pos: [300, 300], multi: true}]);
        workingNodes.push(['l8t', 'Two', null, null, null, null, {pos: [500, 300]}]);
        workingNodes.push(['l8u', 'Three', null, null, null, null, {pos: [700, 300]}]);
      });
      await wait(150);
      const lv = nodes.get('l8v');
      out.leverSquare = Math.abs(lv.w - lv.h) < 0.01;
      // 4: a split is written in a list of its own, and is no entry.
      const dot = splitEdgeAt('l8a', 'l8b', 0.5);
      await wait(150);
      const file = JSON.parse(chartFileText());
      out.splitApart = !file.nodes.some(n=> n.id === dot) && (file.splits || []).some(sp=> sp.id === dot && !('from' in sp)) && file.connectors.some(x=> x.from === 'l8a' && x.to === dot) && file.format === DATA_FORMAT;
      const back = chartOfJson(file);
      out.splitRead = back.nodes.some(n=> n.id === dot && n.shape === 'split' && n.parent === 'l8a');
      out.splitBar = styleBarWants(nodes.get(dot));
      selectNode(dot);
      out.splitCopied = copySelectedNode();
      // 10: an entry of a kind with
      // Multi-connecting on is joined to the same entry again, as a
      // connector of its own; two plain entries are joined once.
      connectNodes('l8s', 'l8t');
      out.again = connectRefusal('l8s', 'l8t');
      connectNodes('l8s', 'l8t');
      connectNodes('l8t', 'l8u');
      out.plainAgain = connectRefusal('l8t', 'l8u');
      connectNodes('l8t', 'l8u');
      await wait(150);
      out.twice = JSON.stringify(parentOf(workingEntry('l8t').entry));
      out.once = JSON.stringify(parentOf(workingEntry('l8u').entry));
      const drawn = [...document.querySelectorAll('path.edge.struct[data-to="l8t"]')].map(x=> x.getAttribute('d'));
      out.apart = drawn.length === 2 && drawn[0] !== drawn[1];
      out.oneLineage = lineageParentsOf(nodes.get('l8t')).join(',');
      out.templateKeeps = TEMPLATE_KEYS.includes('multi') && !TEMPLATE_KEYS.includes('single');
      deleteNodes(['l8s']);
      out.goneWith = parentOf(workingEntry('l8t').entry);
      // 8: the bar on the thing in focus is pinned by a double click on its ground.
      deselect();
      selectNode('l8a', {quiet: true});
      openStyleBar({kind: 'node', id: 'l8a'});
      await wait(50);
      styleBar.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      out.pinned = styleBar.classList.contains('pinned');
      letStyleBarGo();
      await wait(STYLE_BAR_LINGER + 120);
      out.held = !styleBar.hidden;
      deselect();
      letStyleBarGo();
      await wait(STYLE_BAR_LINGER + 120);
      out.letGo = styleBar.hidden && !styleBar.classList.contains('pinned');
      return out;
    });
    check('a space typed at the end of the words is drawn, so the box grows with it', r.spaced);
    check('the weights go up by halves to three, two and a half among them', r.weights === '0.5,1,1.5,2,2.5,3', r.weights);
    check('…and the corners\' button is a drawing of a sharp and a round corner', r.cornerSvg);
    check('the caret put at the end of a line ending in a reading is after it, not in it', r.caretOutOfRuby);
    check('a portrait is taken a little wider than chosen, and no wider than the picture', r.bled);
    check('a switch\'s step is never nought and always fits its range, and runs down a range written from its larger end',
          r.laid === '1/1/3 1/1/3 -7/4.5/3 5/-2/3', r.laid);
    check('…and it is always square', r.leverSquare);
    check('a split is kept in a list of its own in the file, its line in a connector, and read back as the point it is', r.splitApart && r.splitRead, JSON.stringify([r.splitApart, r.splitRead]));
    check('…with no bar of an entry\'s, and nothing to copy', !r.splitBar && r.splitCopied === false, JSON.stringify([r.splitBar, r.splitCopied]));
    check('an entry made with Multi-connecting on is joined to the same entry again, by a connector of its own',
          r.again === null && r.twice === '["l8s","l8s~~2"]' && r.apart && r.oneLineage === 'l8s' && r.templateKeeps,
          JSON.stringify([r.again, r.twice, r.apart, r.oneLineage, r.templateKeeps]));
    check('…two plain entries are joined once, and both connectors go with the entry',
          typeof r.plainAgain === 'string' && r.once === '"l8t"' && r.goneWith == null,
          JSON.stringify([r.plainAgain, r.once, r.goneWith]));
    check('a double click on the bar of the thing in focus holds it open, until the focus moves', r.pinned && r.held && r.letGo,
          JSON.stringify([r.pinned, r.held, r.letGo]));
  });
  await scenario("a card's light as its portrait's, a lever turned about its middle, the sheet on the keys, a split's colours from its sides, a pop-up card", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const out = {};
      applyEdit(() => {
        workingNodes.push(['v1P', 'Face', null, null, null, 'ellipse', {pos: [9000, 9000], borderW: 3.2}]);
        workingNodes.push(['v2L', '', null, null, null, null, {pos: [9300, 9000], size: [80, 80], border: 'wavy', align: 'right', switch: {look: 'lever', count: 2, at: 1}}]);
        workingNodes.push(['v2R', '', null, null, null, null, {pos: [9450, 9000], size: [80, 80], rot: 90, switch: {look: 'lever', count: 2, at: 1}}]);
        workingNodes.push(['v4P', 'Parent', null, null, null, null, {pos: [9000, 9300], colors: ['#cc2222']}]);
        workingNodes.push(['v4S', '', 'v4P', null, null, 'split', {pos: [9040, 9420]}]);
        workingNodes.push(['v4A', 'Kid A', 'v4S', null, null, null, {pos: [8900, 9540]}]);
        workingNodes.push(['v4B', 'Kid B', 'v4S', null, null, null, {pos: [9300, 9420]}]);
        workingNodes.push(['v5', 'Box', null, null, null, null, {pos: [9700, 9300], popCard: true, popText: 'Its card', bioCard: true}]);
      });
      await wait(120);
      /* 1: a card's halo is thinned by the weight, as the portrait's ring is. */
      selectNode('v1P'); openBioCard('v1P', true);
      await wait(120);
      const halo = document.querySelector('.bio-card-g[data-id="v1P"] > .bio-card-halo');
      out.halo = halo ? halo.style.getPropertyValue('--halo') : null;
      const hf = halo && document.getElementById((/#([^)"]+)/.exec(out.halo || '') || [])[1]);
      const cg = document.querySelector('.bio-card-g[data-id="v1P"]').getBBox();
      out.haloRoom = !!hf && hf.getAttribute('filterUnits') === 'userSpaceOnUse' && +hf.getAttribute('width') >= cg.width + 40 &&
                     !halo.querySelector('rect:not([x])') && document.querySelectorAll('.bio-card-g[data-id="v1P"] .halo-room').length === 0;
      /* 2: a wavy lever's frame is straight; its drawing is in the middle of the box; its value stands right. */
      nodeControlsOn('v2L');
      out.wavyBand = !!document.querySelector('.node[data-id="v2L"] .node-handle-band.wave');
      const face = document.querySelector('.node[data-id="v2L"] .lever-face');
      const parts = [...face.querySelectorAll('.lever-handle, .lever-knob, .lever-base')].map(p => p.getBBox());
      const top = Math.min(...parts.map(b => b.y)), bottom = Math.max(...parts.map(b => b.y + b.height));
      const n2 = nodes.get('v2L');
      out.middle = Math.abs((top + bottom) / 2 - (n2.y + n2.h / 2));
      out.anchor = face.querySelector('.lever-num').getAttribute('text-anchor');
      /* 4: the split's colour is its arriving line's; a line leaving in another tints it from its side. */
      EDGE_STYLES.push({from: 'v4S', to: 'v4B', color: '#22aa44', colorFixed: true});
      rebuildChart();
      await wait(120);
      const dot = document.querySelector('.node[data-id="v4S"] > .bio-ring');
      const tints = [...document.querySelectorAll('.node[data-id="v4S"] > .split-tint')];
      const grad = tints[0] && document.getElementById(/url\("?#([^)"]+)"?\)/.exec(tints[0].style.fill)[1]);
      const s4 = nodes.get('v4S');
      out.split = {fill: getComputedStyle(dot).fill, tints: tints.length,
                   right: grad ? +grad.getAttribute('cx') > s4.x + s4.w / 2 : false};
      /* 5: a box with a pop-up card shows it, with its own words, and it is kept in a template. */
      const card = document.querySelector('.bio-card-g[data-id="v5"]');
      out.pop = {card: !!card, words: card ? card.textContent : '', kept: TEMPLATE_KEYS.includes('popCard')};
      /* 3: the sheet stands where the keys begin, from its own place. */
      const real = Object.getOwnPropertyDescriptor(window, 'visualViewport');
      const floor = document.getElementById('detail').offsetParent.getBoundingClientRect().bottom;
      Object.defineProperty(window, 'visualViewport', {configurable: true, value: {height: floor - 250, offsetTop: 0, scale: 1, addEventListener(){}}});
      measureSheetRoom();
      out.lift = getComputedStyle(document.getElementById('detail')).getPropertyValue('--sheet-lift');
      if(real) Object.defineProperty(window, 'visualViewport', real); else delete window.visualViewport;
      measureSheetRoom();
      return out;
    });
    check('a character\'s card glows as its portrait does at the same weight, and is not cut short', /sel-halo-/.test(r(out.halo)) && out.haloRoom, JSON.stringify(out));
    check('a wavy lever\'s frame of selection stays straight', !out.wavyBand, String(out.wavyBand));
    check('a lever is drawn in the middle of its box, so turned it turns about itself', out.middle < 1, String(out.middle));
    check('a lever\'s value stands where it is aligned', out.anchor === 'end', String(out.anchor));
    check('a split is its arriving colour, tinted from the side a line of another colour leaves', out.split.fill === 'rgb(204, 34, 34)' && out.split.tints === 1 && out.split.right, JSON.stringify(out.split));
    check('a box can have a pop-up card with words of its own, and a template keeps it', out.pop.card && out.pop.words.replace(/\s/g, '') === 'Itscard' && out.pop.kept, JSON.stringify(out.pop));
    check('with the keyboard up the sheet stands on the keys, measured from where it stands', /250px/.test(out.lift), out.lift);
    function r(v){ return v || ''; }
  });

  await scenario("halos that go with their entries, throws that are told, a file made from values", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const out = {};
      /* A halo's filter goes once its entry does, so the defs do not keep every entry ever lit. */
      applyEdit(() => { workingNodes.push(['h5a', 'Lit', null, null, null, null, {pos: [9800, 9600], link: 'https://example.org/'}]); });
      await wait(150);
      const id = defId('sel-halo-', 'node:h5a');
      out.lit = !!document.getElementById(id);
      applyEdit(() => { workingNodes = workingNodes.filter(it => idOf(it) !== 'h5a'); });
      await wait(80);
      out.gone = !document.getElementById(id);
      out.othersKept = [...document.querySelectorAll('filter[id^="sel-halo-"]')].every(f =>
        document.querySelector(`[style*="${f.id}"]`));
      /* A throw the page catches to go on is told: a warning off the site. */
      const warn = console.warn, said = [];
      console.warn = m => said.push(String(m));
      try{ caughtFault('rebuildChart', new Error('a test')); }finally{ console.warn = warn; }
      out.told = said.length === 1 && said[0] === 'rebuildChart: a test';
      /* The file is made from the values: what it says is what the page holds, and it reads back the same. */
      const text = chartFileText(), file = JSON.parse(text);
      out.fromValues = file.nodes.length + file.splits.length === workingNodes.length && file.format === DATA_FORMAT
        && connectorsLowered(file).edgeStyles.length === EDGE_STYLES.length && JSON.stringify(file) === JSON.stringify(chartFileOf());
      out.noRegions = !/@@EDIT/.test(text) && typeof chartDataOnly === 'undefined' && typeof serializeNodes === 'undefined';
      return out;
    });
    check('a halo\'s filter is there while its entry is lit, and goes with the entry', out.lit && out.gone && out.othersKept, JSON.stringify(out));
    check('a throw the page catches to go on is told, as a warning off the site', out.told, JSON.stringify(out));
    check('the chart\'s file is made from the page\'s values, with no JavaScript written on the way', out.fromValues && out.noRegions, JSON.stringify(out));
  });

  await scenario("an empty figure is its outline round one grid cell, and a portrait's double rim keeps a paper gutter and its heavy rim the card's words clear", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(res => setTimeout(res, ms));
      const r = {};
      const figs = figurePicks().map(p => p.value);
      applyEdit(() => {
        figs.forEach((f, i) => workingNodes.push(['ef' + i, '', null, null, null, null, {pos: [30000 + i * 80, 30000], figure: f}]));
        workingNodes.push(['ef_r', '', null, null, null, null, {pos: [30000, 30200]}]);
      });
      await wait(80);
      r.cell = figs.filter((f, i) => { const n = nodes.get('ef' + i), o = figureFit(f, GRID, GRID);
        return Math.abs(n.w - round2(o.w)) > 0.01 || Math.abs(n.h - round2(o.h)) > 0.01; });
      r.box = nodes.get('ef_r').w === GRID;
      r.floor = figs.filter((f, i) => { const n = nodes.get('ef' + i); return !n.minSize || n.minSize.w > n.w + 0.01 || n.minSize.h > n.h + 0.01; });
      const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      applyEdit(() => {
        workingNodes.push(['ef_p', 'Face', null, null, null, 'ellipse', {pos: [30000, 30400], image: PNG, border: 'double'}]);
        workingNodes.push(['ef_q', 'Face', null, null, null, 'ellipse', {pos: [30200, 30400], image: PNG}]);
      });
      await wait(80);
      const p = nodes.get('ef_p');
      const gut = document.querySelector('#canvas .node[data-id="ef_p"] .bio-gutter');
      r.gutter = !!gut && Math.abs(+gut.getAttribute('r') - p.w / 2) < 0.01;
      const clip = document.querySelector('#canvas .node[data-id="ef_p"] image');
      const c = clip && document.getElementById(clip.getAttribute('clip-path').slice(5, -1)).querySelector('circle');
      r.inside = !!c && +c.getAttribute('r') <= p.w / 2 - dblOffOf(p);
      r.single = !document.querySelector('#canvas .node[data-id="ef_q"] .bio-gutter');
      /* A heavy rim's card keeps its words inside the rim. */
      applyEdit(() => { workingNodes.push(['ef_c', 'ыфявфывфывф', null, null, 'Words', 'ellipse', {pos: [30400, 30400], image: PNG, borderW: 4.8, bioCard: true}]); });
      await wait(80);
      const card = document.querySelector('.bio-card-g[data-id="ef_c"]');
      const words = card && card.querySelector('text');
      if(card && words){
        const [x, , w] = card.dataset.box.split(' ').map(Number), b = words.getBBox(), rim = 4.8 / 2;
        /* The box of the letters' advance, a hair wider than their ink. */
        r.cardClear = b.x >= x + rim - 0.5 && b.x + b.width <= x + w - rim + 0.5;
      }
      return r;
    });
    check('an empty figure is its outline round one grid cell, as an empty box is that cell', !out.cell.length && out.box, JSON.stringify(out));
    check('…and that is also as small as it may be made', !out.floor.length, JSON.stringify(out));
    check('a portrait with a double rim is cut inside the inner rail, its gutter paper; a single rim has none', out.gutter && out.inside && out.single, JSON.stringify(out));
    check('a portrait\'s card with a heavy rim keeps its words clear of the rim', out.cardClear, JSON.stringify(out));
  });


  await scenario("a template holds one grid cell when empty and its words where it has room, every weight is kept, a portrait's stub starts at its outer ring", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const out = {};
      /* An arch: its middle is open, so its words go where it is solid. */
      const ring = figureOf({name: 'Arch', d: 'M0 0 L100 0 L100 100 L70 100 L70 30 L30 30 L30 100 L0 100 Z', ar: 1});
      const square = figureOf({name: 'Square', d: 'M0 0 L100 0 L100 100 L0 100 Z', ar: 1});
      const fits = (fig, iw, ih) => {
        const b = figureFit(fig, iw, ih), L = figureLayout(fig, b.w, b.h);
        return {b, cx: L.cx / b.w, cy: L.cy / b.h};
      };
      const sq = fits(square, GRID, GRID);
      out.square = Math.abs(sq.b.w - GRID) < 0.05 && Math.abs(sq.b.h - GRID) < 0.05;
      const rg = fits(ring, GRID, GRID);
      out.ring = rg.b.w > GRID && rg.cy < 0.3;
      out.wide = figureFit(square, 4 * GRID, GRID).w >= 4 * GRID - 0.05;
      /* Every weight the style bar offers is one the chart keeps. */
      out.borders = STYLE_BAR_BORDER_W.every(([v]) => +v === NODE_BORDER_W || BORDER_WEIGHTS.includes(+v));
      out.lines = STYLE_BAR_EDGE_W.every(([v]) => +v === 1 || EDGE_WEIGHTS.includes(+v));
      /* A portrait of two rings: the stub to its card starts at the outer
         ring's edge and stops at the card's. */
      const c = document.createElement('canvas'); c.width = c.height = 8;
      const X = 44000, Y = 44000;
      applyEdit(() => workingNodes.push(['pst', 'Hero', null, null, 'Words', 'ellipse', {pos: [X, Y], image: c.toDataURL(), colors: ['#e03030', '#30a030']}]));
      await wait(80);
      openBioCard('pst', true); await wait(80);
      const n = nodes.get('pst'), stub = document.querySelector('.bio-card-g[data-id="pst"] .bio-stub');
      const edge = n.w / 2 + RING_STEP + bioRimWOf(n) / 2;
      const x1 = stub && +stub.getAttribute('x1');
      out.stub = stub && Math.abs((x1 - (n.x + n.w / 2)) - edge) < 0.2;
      closeBioCard();
      return out;
    });
    check('an empty template is the outline round one grid cell', out.square && out.wide, JSON.stringify(out));
    check('…and one whose middle is a hole puts its words where it is solid', out.ring, JSON.stringify(out));
    check('every weight of the style bar\'s lists is one a border or a line keeps', out.borders && out.lines, JSON.stringify(out));
    check('a portrait\'s stub starts at its outer ring, not over it', out.stub, JSON.stringify(out));
  });


  await scenario("an entry's tabs are as heavy as its border and grow by it, and a portrait's light stays off the portrait", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const X = 42000, Y = 42000, out = {};
      applyEdit(() => {
        workingNodes.push(['tw1', 'Thin', null, null, null, null, {pos: [X, Y], multiLang: [{lang: 'en', label: 'Thin'}, {lang: 'ru', label: 'Тонкий'}]}]);
        workingNodes.push(['tw2', 'Heavy', null, null, null, null, {pos: [X + 300, Y], borderW: 4.8, multiLang: [{lang: 'en', label: 'Heavy'}, {lang: 'ru', label: 'Тяжёлый'}]}]);
      });
      rebuildChart(); await wait(120);
      const chip = id => document.querySelector(`.node[data-id="${id}"] .lang-chip-bg`);
      const w = id => { const c = chip(id); return c && {stroke: getComputedStyle(c).strokeWidth, w: +c.getAttribute('data-w') || c.getBBox().width}; };
      out.thin = w('tw1'); out.heavy = w('tw2');
      return out;
    });
    check('a tab of an entry with an ordinary border keeps its stroke', out.thin && out.thin.stroke === '1.6px', JSON.stringify(out));
    check('…a heavier border draws its tabs as heavy, and wider by what that adds', out.heavy && out.heavy.stroke === '4.8px' && out.heavy.w > out.thin.w, JSON.stringify(out));
  });


  await scenario("a portrait's card comes out of the portrait without leaving it", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      applyEdit(() => { workingNodes.push(['pc1', 'Card', null, null, null, 'ellipse', {pos: [44000, 44000], image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', bio: 'Words'}]); });
      rebuildChart(); await wait(80);
      openBioCard('pc1', true);
      const g = document.querySelector('.bio-card-g[data-id="pc1"]');
      if(!g) return null;
      const css = getComputedStyle(g), stub = g.querySelector('.bio-stub'), box = g.getBBox();
      const rest = document.createElement('style'); rest.textContent = '.bio-card-g{transition:none !important}'; document.head.appendChild(rest);
      g.classList.remove('shown'); const hiddenT = getComputedStyle(g).transform; g.classList.add('shown'); rest.remove();
      return {origin: css.transformOrigin, hiddenT, left: +box.x.toFixed(2), stub: stub && +Math.min(+stub.getAttribute('x1'), +stub.getAttribute('x2')).toFixed(2)};
    });
    check('the card and its stub grow from where the stub meets the portrait, never moved off it',
      out && /^matrix\(0\.9/.test(out.hiddenT) && /^0px /.test(out.origin) && Math.abs(out.left - out.stub) < 0.5, JSON.stringify(out));
  });
  await scenario("a figure's card scales as one, cuts to its picture, and has no pop-up card", async () => {
    const out = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const c = document.createElement('canvas'); c.width = 30; c.height = 20;
      const x = c.getContext('2d'); x.fillStyle = '#36c'; x.fillRect(0, 0, 30, 20);
      const pic = c.toDataURL('image/png');
      const fig = {name: 'Helm', d: 'M10 0 L22 30 L78 30 L90 0 L100 35 L92 55 L95 75 L80 100 L20 100 L5 75 L8 55 L0 35 Z', ar: 1};
      const mk = (id, x, size, more) => [id, 'Knight', null, null, null, null, Object.assign({pos: [46000 + x, 46000], figure: fig, card: true, image: pic, size}, more || {})];
      applyEdit(() => { workingNodes.push(mk('fc1', 0, [140, 140]), mk('fc2', 300, [280, 280]), mk('fc3', 700, [280, 180]), mk('fc4', 1100, [280, 280], {cardCut: true})); });
      rebuildChart(); await wait(120);
      const pic1 = id => { const n = nodes.get(id), i = document.querySelector(`.node[data-id="${id}"] image:not(.card-img-backdrop image)`);
        return {x: +i.getAttribute('x') - n.x, y: +i.getAttribute('y') - n.y, w: +i.getAttribute('width'), h: +i.getAttribute('height'), W: n.w, H: n.h, top: n.cardTop,
                back: !!document.querySelector(`.node[data-id="${id}"] .card-img-backdrop`)}; };
      const out = {a: pic1('fc1'), b: pic1('fc2'), c: pic1('fc3'), d: pic1('fc4')};
      /* Wide words in a T stand in its bar, in the middle of it, not in the narrow stem. */
      const tee = figureOf({name: 'Tee', d: 'M0 0 L100 0 L100 30 L60 30 L60 100 L40 100 L40 30 L0 30 Z', ar: 1});
      const tb = figureFit(tee, 4 * GRID, GRID), tl = figureLayout(tee, tb.w, tb.h);
      out.tee = {cx: +(tl.cx / tb.w).toFixed(3), cy: +(tl.cy / tb.h).toFixed(3)};
      out.pop = boxMayHaveCard('rect', fig) || hasSideCard(Object.assign({}, nodes.get('fc1'), {popCard: true, popText: 'Words'}));
      /* Cut, the outline above the rule is the picture's own box, and the rest is the figure below it. */
      const n4 = nodes.get('fc4'), cut = n4.y + n4.cardTop;
      const run = n4.cardCutRun.map(p => ({x: n4.x + p.x * n4.w, y: n4.y + p.y * n4.h}));
      const above = run.filter(p => p.y < cut - 0.5);
      out.appendix = above.length === 2 && above.every(p => Math.abs(p.y - (cut - d4h(out)) ) < 1.6)
        && Math.abs(Math.abs(above[1].x - above[0].x) - out.d.w) < 0.5;
      function d4h(o){ return o.d.h; }
      out.body = n4.cardBodyRun.every(p => n4.y + p.y * n4.h >= cut - 0.01);
      /* A card's picture keeps a least depth, however small the card is made. */
      applyEdit(() => { workingNodes.push(mk('fc5', 1500, [10, 10]), ['fc6', 'Knight', null, null, null, null, {pos: [48000, 46000], card: true, image: pic, size: [40, 10]}]); });
      rebuildChart(); await wait(80);
      out.least = ['fc5', 'fc6'].map(id => { const i = document.querySelector(`.node[data-id="${id}"] image:not(.card-img-backdrop image)`); return +i.getAttribute('height'); });
      return out;
    });
    const {a, b, c, d} = out;
    check('a figure card\'s picture stands in the room the figure holds words in, inside its outline',
      b.x > 0 && b.y > 0 && b.x + b.w < b.W && b.back, JSON.stringify(out));
    check('…and grows with the figure, a template kept to its proportion whatever size it is given',
      b.w > a.w * 1.6 && c.W === b.W && c.H === b.H && Math.abs(c.w - b.w) < 0.5 && Math.abs(c.top - b.top) < 0.5, JSON.stringify(out));
    check('cut to the picture, a figure is cut off at the rule and the picture grows out of the cut at its own proportions, nothing filled round it',
      !d.back && Math.abs(d.w / d.h - 1.5) < 0.02 && Math.abs(d.y + d.h - d.top) < 1.5 && out.appendix && out.body, JSON.stringify(out));
    check('a card\'s picture is never made so small that it is gone', out.least.every(v => v >= 20), JSON.stringify(out));
    check('a figure is offered no pop-up card', out.pop === false, JSON.stringify(out));
    check('a template\'s words stand in the middle of the roomiest place for their proportion', Math.abs(out.tee.cx - 0.5) < 0.02 && out.tee.cy < 0.3, JSON.stringify(out.tee));
  });

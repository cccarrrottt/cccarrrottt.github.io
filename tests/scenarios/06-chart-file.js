/* tests/scenarios/06-chart-file.js
 *
 * The chart as a file: what Save, Export and Import carry, the JSON and its
 * schema, the text version, ids and migrations, the chart's own name and
 * its history of edits.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */
  /* ---- 25. saving must not break the page it saves ----
     The page reads its own source to save an edited copy. Fetching its own
     URL is the good way; a host that refuses it leaves only the live DOM,
     which contains whatever the HOST also put in the document. Publishing
     that embedded the host's runtime in the chart and nested one document
     inside another — a save that left a page rendering half a chart and
     responding to nothing. The markers make the fallback exact. */
  await scenario("saving must not break the page it saves", async () => {
  if(MODE === 'src'){
    /* The split sources carry no page markers — build.py adds them — so
       reading its own source is exactly what index.html cannot do, and
       refusing is the correct answer rather than a failure. */
    const refused = await page.evaluate(async ()=>{
      try { await readOwnSource(true); return null; } catch(e){ return e.message; }
    });
    check('split sources refuse to read themselves, with a reason',
          typeof refused === 'string' && refused.length > 0, refused || 'it did not refuse');
  } else {
  const selfSource = await page.evaluate(async ()=>{
    const real = await readOwnSource(true);
    // What the fallback produces when the document is the host's, with our
    // content inside it and the host's own script alongside.
    const hostDoc = '<!doctype html><html><head><meta charset="utf-8">' +
      '<script>window.__HOST__=1;<' + '/script></head><body>\n' + real + '\n</body></html>';
    const carved = ownContent(hostDoc);
    return {
      // Our own source is a fragment, never a whole document.
      realIsFragment: !isFullDocument(real),
      realHasNodes: chartSpanIn(real) !== null,
      // Carving the host's document gives back exactly our content.
      carvedMatches: carved === real,
      carvedDropsHost: !!carved && carved.indexOf('__HOST__') < 0
    };
  });
  check('the page reads its own source as a fragment',
        selfSource.realIsFragment && selfSource.realHasNodes, JSON.stringify(selfSource));
  check('carving the host document returns exactly our own content',
        selfSource.carvedMatches, selfSource.carvedMatches);
  check('and leaves the host\u2019s own scripts behind', selfSource.carvedDropsHost);
  }

  });
  /* ---- 34. the review pass: nothing saved may be lost, nothing typed
             may be rewritten ---- */
  await scenario("nothing saved may be lost, nothing typed altered: references, runs of formatting, asterisks", async () => {
  const audit = await page.evaluate(async ()=>{
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeRefs = JSON.parse(JSON.stringify(REFS));
    const beforeCats = JSON.parse(JSON.stringify(TAG_CATS));
    const beforeColour = SETTINGS.refColor;

    /* Every region the save writes has to count as a change. References,
       categories and the chart's settings were saved but never compared,
       so editing one left the Save button reading "Saved" and the work was
       gone on the next reload with no warning. */
    savedParts = snapshotParts();
    out.cleanToStart = !isDirty();
    applyEdit(()=>{ REFS.push({key:'audit_r', title:'T', detail:'', url:''}); });
    out.refDirties = isDirty();
    savedParts = snapshotParts();
    applyEdit(()=>{ TAG_CATS.push({name:'AuditCat', tags:[]}); });
    out.catDirties = isDirty();
    savedParts = snapshotParts();
    applyEdit(()=>{ SETTINGS.refColor = '#123456'; });
    out.settingDirties = isDirty();
    // …and undo has to put them back, or deleting a cited reference is a
    // one-way door: the marks come back, the reference does not.
    undoLastEdit();
    await new Promise(r=> setTimeout(r, 260));
    out.undoRestoresSetting = SETTINGS.refColor !== '#123456';

    refill(REFS, beforeRefs); refill(TAG_CATS, beforeCats);
    SETTINGS.refColor = beforeColour;

    /* A reader's own words can never break the document that stores them.
       The chart lives inside a script element of this page, and an HTML
       parser ends that element at a closing script tag wherever it
       appears. */
    applyEdit(()=>{
      workingNodes.length = 0;
      workingNodes.push(['sc', 'a </' + 'script> tag', undefined, undefined,
                         'note with </' + 'script> too', undefined, {pos:[0,0]}]);
    });
    // The src build is three loose files with no data regions in them, so
    // there is no document to write; those checks are skipped for it.
    let doc = null;
    try{ doc = writeChart(PRISTINE_HTML); }catch(e){ doc = null; }
    out.canWrite = !!doc;
    out.scriptSurvives = !doc ? true : (()=>{
      const at = chartSpanIn(doc);
      if(!at) return 'no chart element';
      const inside = doc.slice(at.from, at.to);
      if(/<\/script/i.test(inside)) return 'the tag stands in the chart as written';
      let c;
      try{ c = JSON.parse(inside); }catch(e){ return 'ERR ' + e.message; }
      return c.nodes[0].label === 'a </' + 'script> tag' && c.nodes[0].note === 'note with </' + 'script> too' ? true : 'the words came back changed';
    })();

    /* Export and import back is the one path that owes nothing to any
       host, so it must not rewrite a single character of what it carries.
       Each of these broke it: a sticker token (`key:` was being quoted
       inside string contents), a newline (`\\n` was never un-escaped), a
       colon in ordinary prose, and a quote. */
    const nasty = ['Hello {{s:cat}} world', 'Line one\nLine two', 'Note: a, b: c',
                   "it's a 'quoted' word", 'back\\slash', 'a </' + 'script> tag'];
    applyEdit(()=>{
      workingNodes.length = 0;
      nasty.forEach((t,i)=> workingNodes.push(['w'+i, t, undefined, undefined, t,
                                               undefined, {pos:[i*160, 0]}]));
    });
    refill(REFS, [{key:'rt', title:'Ref: one', detail:'two\nlines', url:''}]);
    refill(TAG_CATS, [{name:'Cat: one', tags:['x']}]);
    SETTINGS.refColor = '#2f6fb5';
    let text = null;
    try{ text = writeChart(PRISTINE_HTML); }catch(e){ text = null; }
    const sent = JSON.stringify(workingNodes.map(recordOfEntry));
    const sentRefs = JSON.stringify(REFS), sentCats = JSON.stringify(TAG_CATS);
    applyEdit(()=>{ workingNodes.length = 0; });
    refill(REFS, []); refill(TAG_CATS, []); SETTINGS.refColor = '#000000';
    if(text){
      out.importedCount = importChartFromText(text);
      out.roundTripExact = JSON.stringify(workingNodes.map(recordOfEntry)) === sent;
      out.refsRoundTrip = JSON.stringify(REFS) === sentRefs;
      out.catsRoundTrip = JSON.stringify(TAG_CATS) === sentCats;
      out.settingsRoundTrip = SETTINGS.refColor === '#2f6fb5';
    }

    applyEdit(()=>{ workingNodes = beforeNodes; });
    refill(REFS, beforeRefs); refill(TAG_CATS, beforeCats);
    SETTINGS.refColor = beforeColour;
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 380));
    return out;
  });
  check('a reference, a category or a setting counts as an unsaved change',
        audit.cleanToStart && audit.refDirties && audit.catDirties && audit.settingDirties,
        JSON.stringify(audit));
  check('and undo puts them back', audit.undoRestoresSetting);
  if(MODE !== 'src'){
    check('a closing script tag in an entry cannot break the saved document',
          audit.scriptSurvives === true, String(audit.scriptSurvives));
    check('export and import carry every character exactly',
          audit.importedCount === 6 && audit.roundTripExact, JSON.stringify(audit.roundTripExact));
    check('…including the references, the categories and the settings',
          audit.refsRoundTrip && audit.catsRoundTrip && audit.settingsRoundTrip,
          JSON.stringify(audit));
  }

  /* Formatting nests, and typed text is text. */
  const nesting = await page.evaluate(()=>{
    const attrs = (m)=> tokenizeLabel(m).map(t=> ({
      type:t.type, text:t.text, bold:!!t.bold, italic:!!t.italic,
      color:t.color||null, font:t.font||null, size:t.size||null}));
    const trip = (m)=>{ const d = document.createElement('div');
                        d.innerHTML = inlineToHtml(m); return richHtmlToMarkup(d); };
    const bi = attrs('***text***')[0];
    const fz = attrs('{{f:serif|{{z:14|word}}}}')[0];
    const bc = attrs('{{#ff0000|**bold** x}}');
    return {
      boldAndItalic: bi && bi.bold && bi.italic && bi.text === 'text',
      faceAndSize: fz && fz.font === 'serif' && fz.size === 14 && fz.text === 'word',
      boldInsideColour: bc.length === 2 && bc[0].bold && bc[0].color === '#ff0000',
      typedStars: attrs('2 \\* 3 = 6 and 4 \\* 5 = 20').map(t=> t.text).join(''),
      realItalicsKept: attrs('*real*')[0].italic,
      tripBoldItalic: trip('***text***'),
      tripFaceSize: trip('{{f:serif|{{z:14|word}}}}'),
      // A sticker whose picture was removed keeps its token through the editor.
      tripMissingSticker: trip('A{{s:gone_forever}}B')
    };
  });
  check('bold and italic together survive as one run that is both',
        nesting.boldAndItalic, JSON.stringify(nesting.boldAndItalic));
  check('a face and a size together survive as one run that is both',
        nesting.faceAndSize, JSON.stringify(nesting.faceAndSize));
  check('and bold inside a coloured run is bold AND coloured',
        nesting.boldInsideColour, JSON.stringify(nesting.boldInsideColour));
  check('a typed asterisk stays an asterisk',
        nesting.typedStars === '2 * 3 = 6 and 4 * 5 = 20', nesting.typedStars);
  check('while real italics still work', nesting.realItalicsKept);
  check('both survive the editor round-trip',
        /\*\*\*text\*\*\*/.test(nesting.tripBoldItalic) &&
        /\{\{f:serif\|\{\{z:14\|word\}\}\}\}/.test(nesting.tripFaceSize),
        JSON.stringify({bi:nesting.tripBoldItalic, fz:nesting.tripFaceSize}));
  check('a sticker whose picture is gone keeps its place in the text',
        /\{\{s:gone_forever\}\}/.test(nesting.tripMissingSticker), nesting.tripMissingSticker);

  /* Cut takes what copy took, notes see the entries they must avoid, and a
     tight cluster of lineages keeps its bar centred. */
  const lastPass = await page.evaluate(async ()=>{
    const before = workingNodes.slice();
    const out = {};
    applyEdit(()=>{
      workingNodes.length = 0;
      [0,1,2].forEach(i=> workingNodes.push(['cut'+i,'C'+i,undefined,undefined,undefined,
                                             undefined,{pos:[i*200, 0]}]));
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 380));
    // Read the rects while there are still entries to make them from.
    const r0 = obstacleAll()[0];
    out.rectShape = r0 ? Object.keys(r0).sort().join(',') : '';
    setSelection(['cut0','cut1','cut2'], 'cut0');
    await new Promise(r=> setTimeout(r, 220));
    cutSelectedNode();
    await new Promise(r=> setTimeout(r, 320));
    out.leftAfterCut = workingNodes.length;

    /* A tight cluster keeps its bar centred on itself. Measured against
       the PORTS the lineages leave by rather than the middles of the
       entries: a landing now sits under its own port (see alongOf), which
       is what lets a fan leave evenly spaced and still drop straight, and
       on entries of different widths the two are not the same point. */
    applyEdit(()=>{
      workingNodes.length = 0;
      [0,5,10,15,20].forEach((dx,i)=> workingNodes.push(['tc'+i,'P'+i,undefined,undefined,undefined,
        undefined,{pos:[300+dx, 0], colors:[['#c23b22','#2f6fb5','#1d7a5f','#7a3fa0','#e08a1e'][i]]}]));
      workingNodes.push(['tcm','M',[0,1,2,3,4].map(i=>'tc'+i),undefined,undefined,null,{merge:true, pos:[300,340]}]);
    });
    rebuildChart(); await new Promise(r=> setTimeout(r, 480));
    const boxes = [...document.querySelectorAll('.amalgam-member[data-to="tcm"]')].map(x=> x.getBBox());
    const lo = Math.min(...boxes.map(x=> x.x)), hi = Math.max(...boxes.map(x=> x.x + x.width));
    const starts = [...document.querySelectorAll('.amalgam-member[data-to="tcm"]')]
      .map(x=> (x.getAttribute('d').match(/-?[\d.]+/g)||[]).map(Number)[0]);
    const mid = starts.reduce((a,b)=> a+b, 0) / (starts.length || 1);
    out.barOffCentre = +(((lo + hi)/2) - mid).toFixed(1);

    applyEdit(()=>{ workingNodes = before; });
    rebuildChart(); await new Promise(r=> setTimeout(r, 380));
    return out;
  });
  check('cut removes the whole selection, not just one of it',
        lastPass.leftAfterCut === 0, String(lastPass.leftAfterCut));
  check('the obstacle rects a note avoids are corners, and are read as corners',
        lastPass.rectShape === 'id,x0,x1,y0,y1', lastPass.rectShape);
  check('a tight cluster of lineages keeps its bar centred on itself',
        Math.abs(lastPass.barOffCentre) < 1, String(lastPass.barOffCentre));

  });
  await scenario("line breaks, braces and brackets kept, a value that cannot close its attribute, a border taken with its connector", async () => {
  const r19 = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const out = {};

    /* A typed line break is a line break wherever it falls — including at
       the end of a run, and between two of them. */
    const lineCount = async (label)=>{
      applyEdit(()=>{
        workingNodes.push(['br_p', label, null, null, null, null, {pos:[50000,-900]}]);
      });
      rebuildChart();
      await new Promise(r=> setTimeout(r, 380));
      const n = new Set([...document.querySelectorAll('[data-id="br_p"] text tspan')]
        .map(t=> t.getAttribute('y'))).size;
      applyEdit(()=>{ workingNodes = workingNodes.filter(x=> x[0] !== 'br_p'); });
      rebuildChart();
      await new Promise(r=> setTimeout(r, 180));
      return n;
    };
    out.breakPlain = await lineCount('one\ntwo');
    out.breakBeforeRun = await lineCount('one\n**two**');
    out.breakBetweenRuns = await lineCount('{{#c23b22|Red}}\n{{#2f6fb5|Blue}}');

    /* Braces in ordinary text cannot cut a styled run short. */
    out.braceEscaped = escapeMarkup('a}}b');
    out.braceRuns = tokenizeLabel('{{#c23b22|' + escapeMarkup('a}}b') + '}}')
      .map(t=> `${t.text}@${t.color || '-'}`).join('|');
    out.braceRunsTriple = tokenizeLabel('{{#c23b22|' + escapeMarkup('a}}}b') + '}}')
      .map(t=> `${t.text}@${t.color || '-'}`).join('|');
    // …and a reading's halves cannot be written with a bracket in them.
    const dr = document.createElement('div');
    dr.innerHTML = '<ruby>Ark]2<rt>reading</rt></ruby>';
    out.rubyBracketSafe = richHtmlToMarkup(dr);
    const rbToks = tokenizeLabel(out.rubyBracketSafe);
    out.rubyBracketReads = rbToks.map(t=> t.type).join(',');
    out.rubyBracketText = (rbToks[0] || {}).base;

    // A value from the chart's data cannot close an attribute it is put in.
    out.quoteEscaped = escapeHtml('a"b');

    /* A colour chosen by hand is kept, applied, and written down. */
    applyEdit(()=>{
      workingNodes.push(['cf_a','A',null,null,null,null,{pos:[51000,-900], colors:['#1d7a5f']}]);
      workingNodes.push(['cf_b','B','cf_a',null,null,null,{pos:[51000,-700]}]);
    });
    rebuildChart(); redrawEdges();
    await new Promise(r=> setTimeout(r, 320));
    openEdgeStylePopover('cf_a','cf_b',{clientX:400, clientY:300, stopPropagation(){}});
    await new Promise(r=> setTimeout(r, 260));
    { const f = document.getElementById('styleFill'); f.value = 'custom';
      f.dispatchEvent(new Event('change', {bubbles:true})); }
    await new Promise(r=> setTimeout(r, 200));
    document.getElementById('styleColor').value = '#ff00ff';
    document.getElementById('styleColor').dispatchEvent(new Event('input', {bubbles:true}));
    await new Promise(r=> setTimeout(r, 320));
    const cfStyle = edgeStyleFor('cf_a','cf_b');
    out.chosenKept = !!cfStyle.colorFixed && cfStyle.color === '#ff00ff';
    out.chosenDrawn = (document.querySelector('#edgeLayer .edge.struct[data-to="cf_b"]:not(.edge-cap)')
      || {getAttribute:()=>''}).getAttribute('stroke');
    out.chosenWritten = /"colorFixed":true/.test(JSON.stringify(EDGE_STYLES.map(fileEdgeStyle)));
    /* Fill is a choice of inherited or custom; custom shows two squares,
       the second greyed until the gradient's switch turns it on. */
    {
      const row = document.getElementById('styleColorRow');
      const sqs = row.querySelectorAll('.hex-square');
      const g = document.getElementById('styleGradient');
      const f = {shown: !row.hidden, squares: sqs.length, secondOff: !!sqs[1] && sqs[1].disabled};
      g.click(); await new Promise(r=> setTimeout(r, 250));
      f.secondOn = !sqs[1].disabled && g.classList.contains('on');
      styleColor2Input.value = '#00ff00';
      styleColor2Input.dispatchEvent(new Event('input', {bubbles:true}));
      await new Promise(r=> setTimeout(r, 250));
      f.gradient = JSON.stringify(edgeStyleFor('cf_a','cf_b').gradient);
      g.click(); await new Promise(r=> setTimeout(r, 250));
      f.backToOne = sqs[1].disabled && edgeStyleFor('cf_a','cf_b').color === '#ff00ff';
      const sel = document.getElementById('styleFill');
      sel.value = 'default'; sel.dispatchEvent(new Event('change', {bubbles:true}));
      await new Promise(r=> setTimeout(r, 250));
      f.inherits = row.hidden && !edgeStyleFor('cf_a','cf_b').color;
      out.fill = f;
    }
    closeEdgePopover();
    await new Promise(r=> setTimeout(r, 250));

    /* Taking a border away takes an INCOMING connector's connection too,
       not only its style record. */
    applyEdit(()=>{
      workingNodes.push(['rb_a','A',null,null,null,null,{pos:[52000,-900]}]);
      workingNodes.push(['rb_b','B','rb_a',null,null,null,
                         {pos:[52000,-700], colors:['#111111','#2f6fb5','#c23b22']}]);
      EDGE_STYLES.push({from:'rb_a', to:'rb_b', toRing:2});
    });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 350));
    selectedId = 'rb_b';
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 350));
    document.getElementById('editColorsInput').value = '#111111';
    document.getElementById('editColorsInput').dispatchEvent(new Event('input', {bubbles:true}));
    commitNodeEdit();
    await new Promise(r=> setTimeout(r, 480));
    out.incomingStyleGone = !EDGE_STYLES.some(x=> x.from === 'rb_a' && x.to === 'rb_b');
    const rbEntry = workingNodes.find(x=> x[0] === 'rb_b');
    out.incomingLinkGone = !rbEntry || !resolveExplicitParents(rbEntry).includes('rb_a');
    out.incomingNotDrawn = !document.querySelector('#edgeLayer .edge.struct[data-to="rb_b"]');
    document.getElementById('detailEditToggle').click();
    await new Promise(r=> setTimeout(r, 250));

    /* The lattice keeps the two points it has to start and finish on,
       however much of the middle it thins away. */
    const many = [];
    for(let i = 0; i < 200; i++) many.push(i * 7);
    const kept = uniqSorted(many, 46, [503, 719]);
    out.latticeKeepsEnds = kept.includes(503) && kept.includes(719);

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await new Promise(r=> setTimeout(r, 400));
    return out;
  });
  check('a typed line break breaks the line wherever it falls',
        r19.breakPlain === 2 && r19.breakBeforeRun === 2 && r19.breakBetweenRuns === 2,
        JSON.stringify({plain:r19.breakPlain, beforeRun:r19.breakBeforeRun,
                        betweenRuns:r19.breakBetweenRuns}));
  check('braces in ordinary text cannot cut a styled run short',
        r19.braceRuns === 'a}}b@#c23b22' && r19.braceRunsTriple === 'a}}}b@#c23b22',
        JSON.stringify({two:r19.braceRuns, three:r19.braceRunsTriple, esc:r19.braceEscaped}));
  /* A bracket in a half is escaped rather than thrown away: the character
     the author typed survives, and the reading still reads as a reading. */
  check('a bracket in a reading is escaped, not lost',
        r19.rubyBracketSafe === '[[Ark\\]2|reading]]' && r19.rubyBracketReads === 'ruby' &&
        r19.rubyBracketText === 'Ark]2',
        JSON.stringify({m:r19.rubyBracketSafe, reads:r19.rubyBracketReads,
                        text:r19.rubyBracketText}));
  check('a value from the chart cannot close an attribute it is put in',
        r19.quoteEscaped === 'a&quot;b', r19.quoteEscaped);
  check('a connector colour chosen by hand is applied and written down',
        r19.chosenKept && r19.chosenDrawn === '#ff00ff' && r19.chosenWritten,
        JSON.stringify({kept:r19.chosenKept, drawn:r19.chosenDrawn, written:r19.chosenWritten}));
  check('a connector\u2019s fill is inherited or custom, and custom is two squares with a gradient switch',
        r19.fill.shown && r19.fill.squares === 2 && r19.fill.secondOff && r19.fill.secondOn &&
        r19.fill.gradient === '["#ff00ff","#00ff00"]' && r19.fill.backToOne && r19.fill.inherits,
        JSON.stringify(r19.fill));
  check('a border taken away takes an incoming connector with it, link and all',
        r19.incomingStyleGone && r19.incomingLinkGone && r19.incomingNotDrawn,
        JSON.stringify({style:r19.incomingStyleGone, link:r19.incomingLinkGone,
                        drawn:r19.incomingNotDrawn}));
  check('the routing lattice keeps the points it has to start and finish on',
        r19.latticeKeepsEnds);

  });
  await scenario("ids that cannot collide, keys that survive a rename", async () => {
  const r43 = await page.evaluate(async ()=>{
    const out = {};
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));

    /* A definition in <defs> is named after the entry it belongs to. Two
       entries whose ids differ only in characters that are not legal in an
       SVG id must still arrive at two different definitions — an id
       collision there is legal SVG, so nothing warns and one entry is
       simply clipped by the other's mask. */
    out.defIdDistinct = defId('cardclip-', 'Ark 2') !== defId('cardclip-', 'Ark.2');
    out.defIdStable   = defId('cardclip-', 'Ark 2') === defId('cardclip-', 'Ark 2');
    out.defIdReadable = defId('cardclip-', 'Ark 2').indexOf('cardclip-Ark_2') === 0;
    out.defIdByScript = defId('bioclip-', 'Прайм') !== defId('bioclip-', 'Праим');
    out.defIdLegal    = /^[A-Za-z0-9_-]+$/.test(defId('textclip-', 'Прайм «1»'));

    /* What an id may be is "anything a person writes a name in". What it may
       not be is something that cannot survive being written down. */
    const okId = (id)=>{ try{ validateNodes([[id, 'x']]); return true; }catch(e){ return false; } };
    out.acceptsCyrillic = okId('Прайм');
    out.acceptsPunct    = okId('a"b\'c]');
    out.rejectsControl  = !okId('a\u0007b');
    out.rejectsNewline  = !okId('a\nb');
    out.rejectsBlank    = !okId('   ');

    /* The project changed its name; a browser holding the only copy of a
       chart must not lose it to that. */
    try{
      localStorage.removeItem('rizomatica.__probeA');
      localStorage.removeItem('axiomNexus.__probeA');
      localStorage.setItem('axiomNexus.__probeA', 'kept');
      out.carriedName  = carryOverKey('axiomNexus.__probeA', 'rizomatica.__probeA')
                         === 'rizomatica.__probeA';
      out.carriedValue = localStorage.getItem('rizomatica.__probeA') === 'kept';
      // The old key stays: an older copy of this same file must still open.
      out.oldLeftAlone = localStorage.getItem('axiomNexus.__probeA') === 'kept';
      // And a stale pre-rename value must never overwrite newer work.
      localStorage.setItem('rizomatica.__probeA', 'newer');
      carryOverKey('axiomNexus.__probeA', 'rizomatica.__probeA');
      out.newerWins = localStorage.getItem('rizomatica.__probeA') === 'newer';
      localStorage.removeItem('rizomatica.__probeA');
      localStorage.removeItem('axiomNexus.__probeA');
    }catch(e){ out.carryThrew = String(e); }
    out.keysRenamed = STORE_PREFIX === 'rizomatica.chart:' &&
                      ALIGN_GRID_KEY.indexOf('rizomatica.') === 0 &&
                      CLIP_KEY.indexOf('rizomatica.') === 0;
    out.fileName  = chartFileName();
    out.fileNamed = /^rizomatica-api-\d{4}-\d{2}-\d{2}\.html$/.test(out.fileName);

    /* Every region is snapshotted with its long strings lifted out and held
       by reference, so an undo step costs the small text that is left and
       the base64 is stored once however deep the stack goes. */
    const bigSrc = 'data:image/png;base64,' + 'A'.repeat(4000);
    applyEdit(()=>{ STICKERS.push({key:'hv_probe', name:'heavy', src:bigSrc});
                    rebuildStickerMap(); });
    const snap = snapshotParts();
    const live = STICKERS.find(x=> x.key === 'hv_probe');
    // None of those four thousand characters is in the text that gets
    // compared on every keystroke...
    out.heavyIsStructural = snap.s.json.indexOf('A'.repeat(100)) < 0 &&
                            snap.s.blobs.length >= 1;
    // ...and what the snapshot holds is the very same string object, not a
    // copy of it. That is the whole saving.
    out.heavyShares = !!live && snap.s.blobs.indexOf(live.src) >= 0;
    out.cleanNow = !partsDiffer(snap);
    // An image replaced in place — which is how a sticker is replaced — is
    // still a change, and the structural form has to see it.
    live.src = bigSrc + 'B';
    out.seesInPlaceEdit = partsDiffer(snap);
    live.src = bigSrc;
    out.seesItBack = !partsDiffer(snap);
    // A restore must hand over copies, or a later edit reaches back and
    // rewrites the history it was undone from.
    restoreSnapshot(snap);
    const after = STICKERS.find(x=> x.key === 'hv_probe');
    out.restoreCopies = !!after && after !== live && after.src === bigSrc;
    after.src = 'touched';
    out.historyIntact = snap.s.blobs.indexOf(bigSrc) >= 0;
    /* A shape a shallow copy could not have spoken for. The form this
       replaced kept a flat record per item and fell back to text when an
       item turned out to have an object inside it; there is nothing to fall
       back to now, because lifting long strings out of a structure does not
       care what the structure is. The claim to check is the one that
       mattered either way: the answer is exact. */
    const odd = snapRegion([{key:'k', meta:{deep:1}, src:bigSrc}]);
    out.oddHoldsBytesOnce = odd.json.indexOf('A'.repeat(100)) < 0 &&
                            odd.blobs.length === 1;
    out.oddCompares  = !regionDiffers([{key:'k', meta:{deep:1}, src:bigSrc}], odd) &&
                        regionDiffers([{key:'k', meta:{deep:2}, src:bigSrc}], odd);

    undoLastEdit();
    await wait(240);
    out.undoRemovedIt = !STICKERS.some(x=> x.key === 'hv_probe');
    rebuildChart(); buildSideTabs();
    await wait(240);
    return out;
  });
  check('two entries whose ids differ only in punctuation get two clip paths',
        r43.defIdDistinct && r43.defIdStable && r43.defIdByScript,
        JSON.stringify({distinct:r43.defIdDistinct, stable:r43.defIdStable,
                        script:r43.defIdByScript}));
  check('a definition’s id stays readable and stays a legal id',
        r43.defIdReadable && r43.defIdLegal,
        JSON.stringify({readable:r43.defIdReadable, legal:r43.defIdLegal}));
  check('an id may be written in any script, but not in control characters',
        r43.acceptsCyrillic && r43.acceptsPunct && r43.rejectsControl &&
        r43.rejectsNewline && r43.rejectsBlank,
        JSON.stringify({cyrillic:r43.acceptsCyrillic, punct:r43.acceptsPunct,
                        ctrl:r43.rejectsControl, nl:r43.rejectsNewline,
                        blank:r43.rejectsBlank}));
  check('the rename carries the old keys over instead of losing them',
        r43.carriedName && r43.carriedValue && r43.oldLeftAlone && r43.newerWins,
        JSON.stringify({name:r43.carriedName, value:r43.carriedValue,
                        old:r43.oldLeftAlone, newer:r43.newerWins,
                        threw:r43.carryThrew || null}));
  check('and every key, and the file it exports, carries the project’s own name',
        r43.keysRenamed && r43.fileNamed,
        JSON.stringify({keys:r43.keysRenamed, file:r43.fileName}));
  check('a sticker’s bytes are held once, not once per undo step',
        r43.heavyIsStructural && r43.heavyShares,
        JSON.stringify({structural:r43.heavyIsStructural, shared:r43.heavyShares}));
  check('and lifting the bytes out stays exactly as exact as comparing text',
        r43.cleanNow && r43.seesInPlaceEdit && r43.seesItBack &&
        r43.oddHoldsBytesOnce && r43.oddCompares,
        JSON.stringify({clean:r43.cleanNow, sees:r43.seesInPlaceEdit,
                        back:r43.seesItBack, nested:r43.oddHoldsBytesOnce,
                        exact:r43.oddCompares}));
  check('an undone library is restored as copies, leaving its history alone',
        r43.restoreCopies && r43.historyIntact && r43.undoRemovedIt,
        JSON.stringify({copies:r43.restoreCopies, intact:r43.historyIntact,
                        undone:r43.undoRemovedIt}));

  });
  await scenario("entries written with their fields named", async () => {
  /* The file writes an entry as a record, {id, label, parent, …}, and the
     page still works on the list it always did. What has to hold: every
     entry survives the trip there and back, a file of either form opens,
     and a file from a newer page is refused rather than half-read. */
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const out = {};
    try{
      applyEdit(()=>{ workingNodes.length = 0; EDGE_STYLES.length = 0;
        workingNodes.push(['fa', 'First\nline', null, null, 'A note', null, {pos:[0, 0], tags:['x'], colors:['#cc2222']}]);
        workingNodes.push(['fb', 'Second', 'fa', 'via', null, 'callout', {pos:[200, 0], leader:{from:'fa', to:'fc', at:0.5}}]);
        workingNodes.push(['fc', 'Third', ['fa', 'fb'], null, null, null, {merge:true}]);
        workingNodes.push(['fd', 'Fourth']);
      });
      /* The regions a page before 0.23 wrote the chart in, each a JS literal
         (JSON is one), as the page still reads them. */
      const oldParts = ()=>{
        const f = connectorsLowered(chartFileOf()), rows = (n, l)=> `const ${n} = [\n` + l.map(x=> '  ' + JSON.stringify(x) + ',').join('\n') + '\n];';
        return {NODES: rows('NODES', fileNodes(workingNodes)), EDGESTYLES: rows('EDGE_STYLES', f.edgeStyles),
                STICKERS: rows('STICKERS', f.stickers), MEDIA: rows('MEDIA', f.media), COMMENTS: rows('COMMENTS', f.comments),
                TAGCATS: rows('TAG_CATS', f.tagCats), REFS: rows('REFS', f.refs),
                SETTINGS: 'const SETTINGS = ' + JSON.stringify(Object.assign({format: DATA_FORMAT}, f.settings)) + ';'};
      };
      out.lines = chartFileText().split('\n').filter(l=> /^    \{"id":/.test(l));
      out.records = out.lines.length === workingNodes.length;
      const norm = it=> { const a = Array.from({length: 6}, (_, i)=> it[i] === undefined ? null : it[i]); if(it[6] && Object.keys(it[6]).length) a.push(it[6]); return JSON.stringify(a); };
      out.roundTrip = workingNodes.every(it=> norm(entryInMemory(recordOfEntry(it))) === norm(it));
      out.trips = workingNodes.filter(it=> norm(entryInMemory(recordOfEntry(it))) !== norm(it)).map(it=> [norm(it), norm(entryInMemory(recordOfEntry(it)))]);
      out.named = out.lines[1] === '    {"id":"fb","label":"Second","shape":"callout","pos":[200,0],"leader":{"from":"fa","to":"fc","at":0.5}},';
      out.lineRecords = chartFileText().split('\n').filter(l=> /^    \{"from":/.test(l));
      const regions = oldParts();
      const file = Object.keys(regions).map(k=> `/* @@EDIT:${k}:START@@ */\n${regions[k]}\n/* @@EDIT:${k}:END@@ */`).join('\n\n') + '\n';
      out.settingsSay = JSON.parse(chartFileText()).format === DATA_FORMAT && file.includes('const SETTINGS = {"format":' + DATA_FORMAT + ',');
      // Read back as this file, as the list form older pages wrote, and from a newer page.
      const listForm = file.replace(/(@@EDIT:NODES:START@@ \*\/\n)[\s\S]*?(\n\/\* @@EDIT:NODES:END)/,
        (m0, a, b)=> a + 'const NODES = [\n' + workingNodes.map(it=> '  ' + JSON.stringify(it.slice(0, 7)) + ',').join('\n') + '\n];' + b)
        /* Its form left as this page's: one older than 5 has its ids made
           short as it opens (migrateShortIds), and this asks only that a
           list is read as a record is. */
        ;
      const newer = file.replace('{"format":' + DATA_FORMAT + ',', '{"format":' + (DATA_FORMAT + 1) + ',');
      const wanted = JSON.stringify(workingNodes.map(norm));
      applyEdit(()=>{ workingNodes.length = 0; workingNodes.push(['zz', 'Empty']); });
      importChartFromText(file);
      out.readsRecords = JSON.stringify(workingNodes.map(norm)) === wanted;
      out.got = [wanted, JSON.stringify(workingNodes.map(norm))];
      applyEdit(()=>{ workingNodes.length = 0; workingNodes.push(['zz', 'Empty']); });
      importChartFromText(listForm);
      out.readsLists = JSON.stringify(workingNodes.map(norm)) === wanted;
      try{ importChartFromText(newer); out.newer = 'taken'; }catch(e){ out.newer = e.message; }
      out.newerLeftAlone = JSON.stringify(workingNodes.map(norm)) === wanted;
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    }
    return out;
  });
  check('each entry is written as a record with its fields named, one to a line', r.records && r.named, JSON.stringify(r.lines));
  check('and each line into it as a record of its own, in its parents\' order, its word for the line on each',
        JSON.stringify(r.lineRecords) === JSON.stringify(['    {"from":"fa","to":"fb","label":"via"},', '    {"from":"fa","to":"fc"},', '    {"from":"fb","to":"fc"}']),
        JSON.stringify(r.lineRecords));
  check('and comes back from it exactly as it was', r.roundTrip, JSON.stringify(r.trips));
  check('the settings say which form the entries are written in', r.settingsSay);
  check('a file of records opens', r.readsRecords, JSON.stringify(r.got));
  check('and so does one written as lists, before records', r.readsLists);
  check('a file from a newer page is refused, and the open chart is left as it was',
        /newer version/.test(r.newer) && r.newerLeftAlone, r.newer);
  });
  await scenario("the chart as text", async () => {
  /* The same chart written out as a document (41-text-view.js), for a
     screen reader and for whatever reads the page without running it.
     It is in the page from start-up, before anyone opens it; every entry
     is in it once; and a name in it opens that entry on the chart. */
  const boot = await page.evaluate(()=>({
    built: document.querySelectorAll('#textViewBody .tv-name').length > 0,
    open: document.getElementById('textViewOverlay').classList.contains('open')
  }));
  check('the text is in the page before anyone opens it', boot.built && !boot.open, JSON.stringify(boot));
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const out = {};
    try{
      applyEdit(()=>{
        workingNodes.push(['tv_a', 'Alpha {{u:solid|one}}', null, null, 'A note\non two lines', null, {pos:[4000, 3000], tags:['tvtag'], link:'https://example.com/a'}]);
        workingNodes.push(['tv_b', 'Beta', 'tv_a', 'adapted', null, null, {pos:[4300, 3000], multiLang:true, langTabs:[{tag:'JP', text:'ベータ'}]}]);
        workingNodes.push(['tv_c', 'Gamma', ['tv_b', 'tv_a'], 'merged', null, null, {pos:[4600, 3000]}]);
        workingNodes.push(['tv_d', 'A remark', 'tv_a', null, null, 'callout', {pos:[4000, 3300]}]);
        workingNodes.push(['tv_e', 'Frame', null, null, null, 'array', {members:['tv_a', 'tv_b']}]);
        workingNodes.push(['tv_f', 'Caption', null, null, null, 'textbox', {pos:[4000, 3500]}]);
        workingNodes.push(['tv_g', 'Delta', ['tv_a', 'tv_a'], null, null, null, {pos:[4900, 3000], link:'#entry=tv_c'}]);
        EDGE_STYLES.push({from:'tv_a', to:'tv_c', note:'and also'});
      });
      document.getElementById('textViewToggle').click();
      const box = document.getElementById('textViewOverlay');
      out.opened = box.classList.contains('open') && document.getElementById('textViewToggle').getAttribute('aria-expanded') === 'true';
      out.focusInside = box.contains(document.activeElement);
      const heads = Array.from(box.querySelectorAll('.tv-head .tv-name')).map(a=> a.dataset.id);
      const listed = Array.from(nodes.values()).filter(n=> !isArrayNode(n) && !isFreeShape(n.shape) && n.shape !== 'callout' && !isSplitNode(n)).map(n=> n.id);
      out.eachOnce = heads.length === listed.length && new Set(heads).size === heads.length && listed.every(id=> heads.includes(id));
      out.leftOut = ['tv_d', 'tv_e', 'tv_f'].filter(id=> heads.includes(id));
      const item = id=> box.querySelector(`.tv-head .tv-name[data-id="${id}"]`).closest('.tv-entry');
      const a = item('tv_a'), b = item('tv_b'), c = item('tv_c');
      out.aText = a.querySelector('.tv-head').textContent;
      out.aNote = a.querySelector(':scope > .tv-note').textContent;
      out.aLink = a.querySelector(':scope > .tv-link a').href;
      out.bUnderA = b.parentElement.closest('.tv-entry') === a;
      out.bFrom = b.querySelector(':scope > .tv-from').textContent;
      out.bAlso = b.querySelector(':scope > .tv-also').textContent;
      out.cUnderB = c.parentElement.closest('.tv-entry') === b;
      out.cFrom = Array.from(c.querySelectorAll(':scope > .tv-from')).map(p=> p.textContent);
      const d = item('tv_g');
      out.dFrom = d.querySelectorAll(':scope > .tv-from').length;
      out.dSee = d.querySelector(':scope > .tv-link').textContent;
      out.dSeeId = d.querySelector(':scope > .tv-link a').dataset.id;
      /* An edit while it is open is in it at once. */
      applyEdit(()=>{ workingNodes[workingIndex('tv_b')][1] = 'Beta renamed'; });
      out.renamed = box.querySelector('.tv-head .tv-name[data-id="tv_b"]').textContent;
      /* A name opens its entry, and the reader is taken to its panel. */
      box.querySelector('.tv-head .tv-name[data-id="tv_c"]').click();
      out.picked = selectedId;
      out.closed = !box.classList.contains('open') && document.getElementById('textViewToggle').getAttribute('aria-expanded') === 'false';
      out.focusTitle = document.activeElement && document.activeElement.id;
      deselect();
      /* On the drawing: one image per entry, named in words; the frame and
         the connectors are not read at all. */
      const g = id=> document.querySelector(`.node[data-id="${id}"]`);
      out.role = g('tv_a').getAttribute('role');
      out.label = g('tv_a').getAttribute('aria-label');
      out.arrayHidden = g('tv_e').getAttribute('aria-hidden');
      out.edgesHidden = document.getElementById('edgeLayer').getAttribute('aria-hidden');
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    }
    return out;
  });
  check('it opens from the bar, says so, and takes the focus', r.opened && r.focusInside, JSON.stringify(r));
  check('every entry is in it once', r.eachOnce, JSON.stringify(r));
  eq('callouts, frames and captions are not entries in it', r.leftOut.join(','), '');
  check('a name is said in words, with its tags', r.aText.includes('Alpha one') && r.aText.includes('tvtag'), r.aText);
  check('with its note and its link', r.aNote === 'A note\non two lines' && r.aLink === 'https://example.com/a', JSON.stringify([r.aNote, r.aLink]));
  check('an entry stands under the one it comes from, with what its line says', r.bUnderA && r.bFrom === 'adapted', JSON.stringify(r));
  eq('and the names it goes by on its tabs', r.bAlso, 'Also: ベータ');
  check('two parents: under the first, and the second named with its line', r.cUnderB &&
        r.cFrom.length === 2 && r.cFrom[0] === 'merged' && r.cFrom[1] === 'Also from Alpha one — merged — and also',
        JSON.stringify(r.cFrom));
  check('a parent named twice is one parent', r.dFrom === 0, JSON.stringify(r.dFrom));
  check('and a link into the chart is a name that opens that entry', r.dSee === 'See Gamma' && r.dSeeId === 'tv_c', JSON.stringify([r.dSee, r.dSeeId]));
  eq('an edit while it is open is in it at once', r.renamed, 'Beta renamed');
  check('a name opens its entry and takes the reader to its panel', r.picked === 'tv_c' && r.closed && r.focusTitle === 'detailTitle',
        JSON.stringify([r.picked, r.closed, r.focusTitle]));
  check('on the drawing an entry is one image named in words', r.role === 'img' && r.label === 'Alpha one (tvtag)', JSON.stringify([r.role, r.label]));
  check('and frames and connectors are not read off it', r.arrayHidden === 'true' && r.edgesHidden === 'true', JSON.stringify([r.arrayHidden, r.edgesHidden]));
  /* The first key press reaches the way to the text, and Escape shuts it. */
  /* From the top of the page, as a reader arriving: focusing the body
     moves where the next Tab starts from. */
  await page.evaluate(()=>{ document.body.tabIndex = -1; document.body.focus(); });
  await page.keyboard.press('Tab');
  await page.evaluate(()=> document.body.removeAttribute('tabindex'));
  const first = await page.evaluate(()=> document.activeElement && document.activeElement.id);
  await page.keyboard.press('Enter');
  const viaSkip = await page.evaluate(()=> document.getElementById('textViewOverlay').classList.contains('open'));
  await page.keyboard.press('Escape');
  const shut = await page.evaluate(()=> !document.getElementById('textViewOverlay').classList.contains('open') &&
                                       document.getElementById('textViewToggle').getAttribute('aria-expanded') === 'false');
  check('the first Tab reaches the way to the text, and Enter takes it', first === 'skipToText' && viaSkip, JSON.stringify([first, viaSkip]));
  check('Escape shuts it like the other panels', shut);
  });
  await scenario("the contents as JSON, as the schema says", async () => {
  /* The open form of the chart: what Export as JSON writes is what
     src/site/chart.schema.json describes, and Import reads it back to the
     same chart. Checked on the chart the page opened with — the owner's —
     and on one that uses every kind of thing a chart can hold. */
  const Ajv = require('ajv');
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'site', 'chart.schema.json'), 'utf8'));
  const ajv = new Ajv({allErrors: true});
  const validate = ajv.compile(schema);
  const r = await page.evaluate(async ()=>{
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const out = {};
    try{
      out.owners = chartFileText();
      applyEdit(()=>{
        workingNodes.push(['js_a', 'A {{u:solid|thing}}', null, 'from', 'A note', null,
          {pos:[4000, 3000], tags:['x'], colors:['#cc2222'], bg:['#ffffff'], border:'dashed', square:true,
           langTabs:[{tag:'JP', text:'あ'}], multiLang:true, link:'https://example.com'}]);
        workingNodes.push(['js_b', 'B', 'js_a', null, null, 'callout', {pos:[4300, 3000], leader:{from:'js_a', to:'js_c', at:0.25, line:'dashed'}}]);
        workingNodes.push(['js_c', 'C', ['js_a', 'js_b'], null, null, null, {merge:true, bar:{k:'x', lead:40}}]);
        workingNodes.push(['js_d', 'Frame', null, null, null, 'array', {members:['js_a', 'js_b'], hatch:'vert'}]);
        workingNodes.push(['js_e', '', null, null, null, 'link', {pos:[4600, 3000], link:'#entry=js_a'}]);
        workingNodes.push(['js_f', '', 'js_a', null, null, 'split', {pos:[4700, 3000], colors:['#123456']}]);
        EDGE_STYLES.push({from:'js_a', to:'js_c', barEnd:'oout', openIn:true, arrowIn:true});
        // The merged arrow's own look: a style with no entry at its start.
        EDGE_STYLES.push({from:'', to:'js_c', color:'#7a3fb0', colorFixed:true, arrowIn:true});
        EDGE_STYLES.push({from:'js_a', to:'js_b', routing:'curve', dash:'dotted', arrow:true, arrowIn:true, openOut:true,
                          note:'on it', notePos:'on', noteAt:0.3, bends:[[4100, 2950]], bendSides:['right', 'left'],
                          color:'#123456', fromSide:'right', toSide:'left', fromRing:1, square:false});
      });
      const text = chartFileText();
      out.full = text;
      out.oneToALine = text.split('\n').filter(l=> /^    \{"id":/.test(l)).length === workingNodes.length;
      // As the page would write it: the same chart is the same file.
      /* The file, not the page's own list: a split is kept in a
         list of its own, so it comes back after the entries, and the file
         it writes is the same. */
      const norm = ()=> chartFileText();
      const wanted = norm();
      applyEdit(()=>{ workingNodes.length = 0; workingNodes.push(['zz', 'Empty']); EDGE_STYLES.length = 0; });
      importChartFromText(text);
      out.back = norm() === wanted;
      // The same chart as a page of form 7 wrote it: parents, and the looks apart.
      applyEdit(()=>{ workingNodes.length = 0; workingNodes.push(['zz', 'Empty']); EDGE_STYLES.length = 0; });
      importChartFromText(JSON.stringify(Object.assign(connectorsLowered(JSON.parse(text)), {format: 7})));
      out.backFrom7 = norm() === wanted;
      if(!out.back){ const got = norm(); let i = 0; while(i < got.length && got[i] === wanted[i]) i++;
                     out.diff = [wanted.slice(Math.max(0, i - 120), i + 120), got.slice(Math.max(0, i - 120), i + 120)]; }
      const newer = JSON.parse(text); newer.format = DATA_FORMAT + 1;
      try{ importChartFromText(JSON.stringify(newer)); out.newer = 'taken'; }catch(e){ out.newer = e.message; }
      try{ importChartFromText('{"nodes": 3}'); out.notChart = 'taken'; }catch(e){ out.notChart = e.message; }
      const noEnd = JSON.parse(text); noEnd.connectors.push({from: 'js_a', to: ''});
      try{ importChartFromText(JSON.stringify(noEnd)); out.noEnd = 'taken'; }catch(e){ out.noEnd = e.message; }
      try{ importChartFromText('{"nodes": ['); out.broken = 'taken'; }catch(e){ out.broken = e.message; }
    } finally {
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    }
    return out;
  });
  const owners = JSON.parse(r.owners), full = JSON.parse(r.full);
  const okOwners = validate(owners), errsOwners = validate.errors;
  const okFull = validate(full), errsFull = validate.errors;
  check('the chart as JSON is what the schema describes', okOwners,
        JSON.stringify(errsOwners && errsOwners.slice(0, 3).map(e => [e.dataPath, e.message, JSON.stringify(e.dataPath.split(/[.[\]]+/).filter(Boolean).reduce((o, k) => o && o[k], owners))])));
  check('and so is one with every kind of thing a chart holds', okFull, JSON.stringify(errsFull && errsFull.slice(0, 3)));
  check('it names its schema and its form, at the top', full.$schema === 'https://encyclopediarizomatica.github.io/chart.schema.json' &&
        full.format === 8 && !('format' in full.settings), JSON.stringify({s: full.$schema, f: full.format}));
  check('one entry to a line, so two exports compare line by line', r.oneToALine);
  check('Import reads it back to the same chart', r.back, JSON.stringify(r.diff));
  check('and reads the same chart written in form 7, its lines as parents, to the same file of form 8', r.backFrom7);
  check('a JSON chart from a newer page is refused', /newer version/.test(r.newer), r.newer);
  check('and JSON that is not a chart, or does not parse, says so', /no Rizomatica API chart/.test(r.notChart) && /not a chart/.test(r.broken),
        JSON.stringify([r.notChart, r.broken]));
  check('a merged arrow\'s style, with no entry at its start, is read back, and a style with no end is not',
        r.back && JSON.parse(r.full).connectors.some(st=> st.from === '' && st.to === 'js_c') && /needs the ids/.test(r.noEnd),
        r.noEnd);
  check('and the schema refuses what the page would refuse',
        !validate({format: 2, nodes: []}) && !validate({format: 2, nodes: [{id: 'a'}]}) &&
        !validate({format: 2, nodes: [{id: 'a', label: 'A', pos: [1]}]}) &&
        !validate({format: 2, nodes: [{id: 'a', label: 'A'}], edgeStyles: [{from: 'a', to: 'b', bends: [[1, 'x']]}]}) &&
        !validate({format: 2, nodes: [{id: 'a', label: 'A'}], edgeStyles: [{from: 'a', to: ''}]}) &&
        !validate({format: 8, nodes: [{id: 'a', label: 'A'}], connectors: [{from: 'a', to: ''}]}) &&
        !validate({format: 8, nodes: [{id: 'a', label: 'A'}], connectors: [{from: 'a', to: 'a', again: 1}]}));
  });
  await scenario("a chart that opens with a coloured tag and a picture from the web", async () => {
  /* Both are asked about while the first chart is built, in part 02 — and
     both used to be answered by a const of a later part, so the page threw
     before it drew anything. tools/tdz.js found them; this opens them. */
  const c = await browser.newContext({viewport:{width:1200, height:800}});
  await c.route('https://fonts.googleapis.com/**', r => r.fulfill({status: 200, contentType: 'text/css', body: ''}));
  await c.route('https://fonts.gstatic.com/**', r => r.fulfill({status: 200, contentType: 'text/css', body: ''}));
  await c.route('https://pictures.example/**', r => r.fulfill({status: 200, contentType: 'image/png', body: TINY_PNG}));
  await c.addInitScript(key => {
    try{ localStorage.setItem(key, JSON.stringify({v: 1, settings: {format: 2, tagColors: {coloured: '#cc2222'}},
      nodes: [['oa', 'Tagged', null, null, null, null, {tags: ['coloured'], pos: [0, 0]}],
              ['ob', 'Pictured', 'oa', null, null, 'ellipse', {image: 'https://pictures.example/p.png', pos: [300, 0]}]]})); }catch(e){}
  }, 'rizomatica.chart:/' + PAGE);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil: 'load'});
  const opened = await p.waitForFunction(() => typeof rebuildChart === 'function' && document.querySelectorAll('#nodeLayer .node').length === 2,
                                         null, {timeout: 8000}).then(() => true, () => false);
  const got = opened ? await p.evaluate(() => { const id = o => (SETTINGS.formerIds || {})[o] || o; return {colour: nodes.get(id('oa')).color, image: nodes.get(id('ob')).image}; }) : null;
  check('a chart with a coloured tag and a picture from a web address opens, and draws both',
        opened && errs.length === 0 && got.colour === '#cc2222' && got.image === 'https://pictures.example/p.png',
        JSON.stringify({opened, errs, got}));
  await c.close();
  });
  await scenario("a chart edited by hand, and words that look like its markers", async () => {
  /* What a hand-edited file can hold that the editor never writes, and
     what a reader can type that looks like the file's own seams. */
  const r = await page.evaluate(async ()=>{
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    const beforeNodes = workingNodes.map(x=> x.slice());
    const beforeStyles = EDGE_STYLES.map(x=> JSON.parse(JSON.stringify(x)));
    const out = {};
    const warned = [];
    const warn = console.warn;
    console.warn = (...a)=> { warned.push(a.join(' ')); };
    try{
      // Two entries under one name: the first is the entry.
      applyEdit(()=>{
        workingNodes.push(['hx_a', 'The first', null, null, null, null, {pos:[3000, 2000]}]);
        workingNodes.push(['hx_a', 'The second', null, null, null, null, {pos:[3400, 2400]}]);
      });
      await pause(50);
      const drawn = [...document.querySelectorAll('#nodeLayer .node')].filter(n=> n.dataset.id === 'hx_a');
      out.dupDrawn = drawn.length;
      out.dupFirst = nodes.get('hx_a').label === 'The first' && nodes.get('hx_a').pos.x === 3000;
      out.dupWarned = warned.some(w=> /"hx_a"/.test(w));
      const warnedOnce = warned.length;
      rebuildChart();
      out.dupWarnedOnce = warned.length === warnedOnce;
      applyEdit(()=>{ workingNodes.splice(workingNodes.length - 1, 1); });

      // Bends that are not points, and a position that is not a number.
      applyEdit(()=>{
        workingNodes.push(['hx_b', 'To', 'hx_a', null, null, null, {pos:[3300, 2000]}]);
        workingNodes.push(['hx_c', 'Nowhere', null, null, null, null, {pos:[NaN, 5]}]);
        EDGE_STYLES.push({from:'hx_a', to:'hx_b', routing:'orthogonal', dash:'solid', arrow:true,
                          bends:[[3150, 1950], [NaN, 4], {x: 1, y: 2}, [3200, 'x']]});
      });
      await pause(50);
      const route = drawnRoutes.get(calloutEdgeKey('hx_a', 'hx_b'));
      out.bendsKept = JSON.stringify(edgeStyleFor('hx_a', 'hx_b').bends);
      out.routeFinite = !!route && route.pts.every(p=> Number.isFinite(p.x) && Number.isFinite(p.y));
      out.posDropped = nodes.get('hx_c').pos === null;
      // Out again before the file is written: import refuses them, rightly.
      applyEdit(()=>{
        const hc = workingNodes.find(it=> it[0] === 'hx_c');
        hc[2] = 'hx_a'; hc[6] = {pos:[3300, 2300]};
        EDGE_STYLES.splice(EDGE_STYLES.findIndex(st=> st.from === 'hx_a' && st.to === 'hx_b'), 1);
      });

      // A note that quotes an older file's region marker is only words.
      const quote = 'see /* @@EDIT:NODES:END@@ */ and @@@ too';
      applyEdit(()=>{ workingNodes.push(['hx_d', quote]); });
      const file = chartFileText();
      applyEdit(()=>{ workingNodes.length = 0; workingNodes.push(['zz', 'Empty']); });
      importChartFromText(file);
      const back = workingNodes.find(it=> it[0] === 'hx_d');
      out.quoteBack = !!back && back[1] === quote;

      // The note's ground: switching notes with the field still focused is a second step.
      applyEdit(()=>{
        EDGE_STYLES.push({from:'hx_a', to:'hx_b', routing:'orthogonal', dash:'solid', arrow:true, note:'One'});
        EDGE_STYLES.push({from:'hx_a', to:'hx_c', routing:'orthogonal', dash:'solid', arrow:true, note:'Two'});
      });
      await pause(50);
      const field = document.querySelector('#styleBar [data-group="noteBg"] input');
      openStyleBar({kind:'note', from:'hx_a', to:'hx_b'});
      field.focus();
      field.value = '#ffeeaa'; field.dispatchEvent(new Event('input'));
      field.value = '#ffeebb'; field.dispatchEvent(new Event('input'));
      openStyleBar({kind:'note', from:'hx_a', to:'hx_c'});
      field.value = '#aaeeff'; field.dispatchEvent(new Event('input'));
      // One undo takes back the second note's ground and leaves the first's.
      undoLastEdit();
      const bgOf = (f, t)=> (EDGE_STYLES.find(st=> st.from === f && st.to === t) || {}).noteBg || null;
      out.afterUndo = [bgOf('hx_a', 'hx_b'), bgOf('hx_a', 'hx_c')];
      field.blur();
      closeStyleBar && closeStyleBar();
      // A note started on a plain connector is written with the connector's defaults.
      applyEdit(()=>{ for(let k = EDGE_STYLES.length - 1; k >= 0; k--) if(EDGE_STYLES[k].from === 'hx_a' && EDGE_STYLES[k].to === 'hx_b') EDGE_STYLES.splice(k, 1); });
      startEdgeNote('hx_a', 'hx_b');
      const raw = EDGE_STYLES.find(st=> st.from === 'hx_a' && st.to === 'hx_b');
      raw.note = 'A remark';
      out.plainNote = JSON.stringify(fileEdgeStyle(EDGE_STYLES.find(st=> st.from === 'hx_a' && st.to === 'hx_b')));
      try{ closeNodeEditor(true); }catch(e){}
    } finally {
      console.warn = warn;
      applyEdit(()=>{ workingNodes.length = 0; beforeNodes.forEach(x=> workingNodes.push(x));
                      EDGE_STYLES.length = 0; beforeStyles.forEach(x=> EDGE_STYLES.push(x)); });
    }
    return out;
  });
  check('of two entries under one name only the first is drawn, and it is the first one\'s',
        r.dupDrawn === 1 && r.dupFirst, JSON.stringify(r));
  check('and the console says so, once, not on every redraw', r.dupWarned && r.dupWarnedOnce);
  check('a bend that is not a pair of numbers is left out, and the route stays on the chart',
        r.bendsKept === '[[3150,1950]]' && r.routeFinite, r.bendsKept);
  check('a position that is not a number is no position', r.posDropped);
  check('a note quoting an older file\'s region marker reads back as typed', r.quoteBack);
  check('a note started on a plain connector keeps the connector\'s line and arrow when written',
        !!r.plainNote && /"routing":"orthogonal","dash":"solid","arrow":true/.test(r.plainNote) && !/undefined|"arrow":null/.test(r.plainNote), r.plainNote);
  check('a note\'s ground typed into, then another note\'s, is two steps of undo, not one',
        r.afterUndo[0] === '#ffeebb' && r.afterUndo[1] === null, JSON.stringify(r.afterUndo));
  });

  await scenario("the chart's own name and description", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const wasSettings = JSON.parse(JSON.stringify(SETTINGS));
    const out = {};
    const type = (id, v)=>{ const f = document.getElementById(id); f.focus(); f.value = v; f.dispatchEvent(new Event('change')); f.blur(); };
    try{
      ['title', 'description', 'about'].forEach(k=> delete SETTINGS[k]);
      rebuildChart();
      out.platformName = document.title === APP_NAME;
      document.getElementById('aboutToggle').click(); await wait(150);
      out.formShown = getComputedStyle(document.getElementById('aboutChartEdit')).display !== 'none';
      out.emptyHidden = getComputedStyle(document.getElementById('aboutChart')).display === 'none';
      type('chartTitleField', '  Rivers of the North  ');
      type('chartAboutField', 'Where the *water* goes.\n\nSecond paragraph.');
      type('chartDescField', 'One sentence.');
      await wait(50);
      out.saved = SETTINGS.title === 'Rivers of the North' && SETTINGS.description === 'One sentence.'
        && SETTINGS.about === 'Where the *water* goes.\n\nSecond paragraph.';
      out.tab = document.title === 'Rivers of the North';
      const box = document.getElementById('aboutChart');
      out.shown = box.querySelector('.about-chart-title').textContent === 'Rivers of the North'
        && !!box.querySelector('.about-chart-text em, .about-chart-text i') && box.textContent.includes('Second paragraph.');
      out.notTranslated = box.getAttribute('translate') === 'no';
      out.dirty = isDirty();
      /* One undo step a field, and the field follows it back. */
      undoLastEdit(); await wait(50);
      out.undone = SETTINGS.description === undefined && document.getElementById('chartDescField').value === '';
      /* An empty field is no setting: the platform's name comes back. */
      type('chartTitleField', '   ');
      out.cleared = SETTINGS.title === undefined && document.title === APP_NAME;
      /* A chart brought in from a file brings its words, and one that has
         none does not keep the words of the chart it replaced. */
      const file = chartText({format: DATA_FORMAT, nodes: [{id: 'w1', label: 'One'}],
        settings: {title: 'Imported', about: 'From a file.'}});
      const keep = workingNodes.map(x=> x.slice());
      importChartFromText(file); await wait(50);
      out.imported = SETTINGS.title === 'Imported' && SETTINGS.about === 'From a file.' && SETTINGS.description === undefined
        && document.title === 'Imported' && document.getElementById('chartTitleField').value === 'Imported';
      importChartFromText(chartText({format: DATA_FORMAT, nodes: [{id: 'w2', label: 'Two'}], settings: {}})); await wait(50);
      out.importedNone = SETTINGS.title === undefined && SETTINGS.about === undefined && document.title === APP_NAME;
      applyEdit(()=>{ workingNodes = keep; });
      /* A reader reads the words and has no fields to change them. */
      SETTINGS.title = 'Read only'; SETTINGS.about = 'Words.';
      document.body.classList.add('read-only');
      rebuildChart();
      out.readerNoForm = getComputedStyle(document.getElementById('aboutChartEdit')).display === 'none'
        && document.getElementById('aboutChart').textContent.includes('Words.');
      document.body.classList.remove('read-only');
      /* Where the page is the site: at the site's address or below it,
         and a site under a path is not its neighbours on the same origin. */
      out.atSite = [
        atSite('https://a.github.io/', 'https://a.github.io'),
        atSite('https://a.github.io/#entry=x', 'https://a.github.io/'),
        atSite('https://a.github.io/charts/', 'https://a.github.io/charts'),
        atSite('https://a.github.io/charts', 'https://a.github.io/charts'),
        atSite('https://a.github.io/charts/index.html?x', 'https://a.github.io/charts'),
        !atSite('https://a.github.io/chartsandmore/', 'https://a.github.io/charts'),
        !atSite('https://a.github.io/', 'https://a.github.io/charts'),
        !atSite('https://b.github.io/charts/', 'https://a.github.io/charts'),
        !atSite('http://a.github.io/', 'https://a.github.io')
      ].every(Boolean);
    } finally {
      document.getElementById('aboutClose').click();
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]);
      Object.assign(SETTINGS, wasSettings);
      rebuildChart();
    }
    return out;
  });
  check('a chart that names nothing is called by the platform\'s name, and About shows no words for it',
        r.platformName && r.emptyHidden, JSON.stringify([r.platformName, r.emptyHidden]));
  check('the owner writes its name, its sentence and its About in About, kept in the chart\'s settings',
        r.formShown && r.saved && r.dirty, JSON.stringify([r.formShown, r.saved, r.dirty]));
  check('the name is the tab\'s title, and About shows it and the text, in the markup a note is, untranslated',
        r.tab && r.shown && r.notTranslated, JSON.stringify([r.tab, r.shown, r.notTranslated]));
  check('each field is a step of undo, and an empty one is no setting', r.undone && r.cleared, JSON.stringify([r.undone, r.cleared]));
  check('an imported chart brings its own words, and one with none keeps none', r.imported && r.importedNone,
        JSON.stringify([r.imported, r.importedNone]));
  check('a reader reads them and has nothing to fill in', r.readerNoForm);
  check('the page is on the site at the site\'s address or below it, and only there', r.atSite);
  });

  /* A save in the history, opened as the chart it was, with what has
     changed since marked on it (openLookBack, the third review's item 14). The version is the fixture with one entry more, one fewer, one
     changed and one moved, as GitHub's API would hand it over. */
  await scenario("a save from the history drawn as it stood, with what has changed since marked", async () => {
    const now = JSON.parse(FIXTURE_RAW.toString('utf8'));
    const then = JSON.parse(JSON.stringify(now));
    then.nodes = then.nodes.filter(n => n.id !== 'n12');
    then.nodes.find(n => n.id === 'n4').label = 'As it was';
    const n5 = then.nodes.find(n => n.id === 'n5'); n5.pos = [n5.pos[0] + 300, n5.pos[1]];
    then.nodes.push({id: 'lb1', label: 'Gone since', pos: [400, -400]});
    const asked = [];
    await page.route('https://api.github.com/**', r => {
      const u = r.request().url();
      asked.push({u, accept: r.request().headers().accept});
      if(/contents\/src\/chart\.json\?ref=feedbee1/.test(u)) return r.fulfill({status: 200, headers: {'Access-Control-Allow-Origin': '*'}, contentType: 'text/plain', body: JSON.stringify(then)});
      return r.fulfill({status: 404, headers: {'Access-Control-Allow-Origin': '*'}, body: '{}'});
    });
    const base = page.url().split('#')[0];
    await page.goto(base + '#at=feedbee1', {waitUntil: 'load'});
    await page.waitForFunction(() => document.querySelector('#lookBackBar [data-count="gone"]') && document.querySelector('#lookBackBar [data-count="gone"]').textContent !== '…', null, {timeout: 5000}).catch(() => {});
    const look = () => page.evaluate(() => ({
      readOnly: readOnlyView, cls: document.body.classList.contains('looking-back'),
      n4: labelOf(workingNodes.find(e => idOf(e) === 'n4')), lb1: workingNodes.some(e => idOf(e) === 'lb1'), n12: workingNodes.some(e => idOf(e) === 'n12'),
      counts: Object.fromEntries([...document.querySelectorAll('#lookBackBar [data-count]')].map(el => [el.dataset.count, el.textContent])),
      marks: [...document.querySelectorAll('#lookBackLayer .look-back-mark')].map(m => m.getAttribute('class').replace('look-back-mark ', '')).sort().join(','),
      pressed: document.querySelector('#lookBackBar [aria-pressed="true"]') && document.querySelector('#lookBackBar [aria-pressed="true"]').dataset.show,
      dirtyAsk: (()=>{ const e = new Event('beforeunload', {cancelable: true}); window.dispatchEvent(e); return e.defaultPrevented; })()
    }));
    const a = await look();
    check('an address with #at=<commit> opens that version of the chart, read-only', a.readOnly && a.cls && a.n4 === 'As it was' && a.lb1 && !a.n12, JSON.stringify(a));
    check('…asked of GitHub\'s API for that commit\'s file, raw', asked.some(x => /\/contents\/src\/chart\.json\?ref=feedbee1$/.test(x.u) && /raw/.test(x.accept || '')), JSON.stringify(asked));
    check('…with what is gone since, added since, changed and moved marked and counted', a.pressed === 'then' &&
      JSON.stringify(a.counts) === JSON.stringify({gone: '1', added: '1', changed: '1', moved: '1'}) &&
      a.marks === 'added ghost,changed,gone,moved', JSON.stringify(a));
    check('…and leaving it asks nothing: there is nothing in it to lose', !a.dirtyAsk);
    await page.locator('#lookBackBar [data-show="now"]').click();
    const b = await look();
    check('"Now" draws today\'s chart with the marks turned round', b.pressed === 'now' && b.n4 === 'asdasd' && !b.lb1 && b.n12 &&
      JSON.stringify(b.counts) === JSON.stringify(a.counts) && b.marks === 'added,changed,gone ghost,moved', JSON.stringify(b));
    await page.locator('#lookBackBar [data-show="then"]').click();
    check('…and "Then" back again', (await look()).n4 === 'As it was');
    /* A version GitHub cannot hand over: the chart as it is, and said so.
       The 404 is this check's own, answered on purpose, so the browser's
       report of it is not a page error (it surfaced only once the shards
       fell so that a later scenario's check counted it). */
    const errorsBefore = errors.length;
    await page.goto(base + '#at=deadbee2', {waitUntil: 'load'});
    await page.waitForFunction(() => document.querySelector('#lookBackBar.failed'), null, {timeout: 5000}).catch(() => {});
    for(let i = errors.length - 1; i >= errorsBefore; i--) if(/status of 404/.test(errors[i])) errors.splice(i, 1);
    const c = await page.evaluate(() => ({failed: !!document.querySelector('#lookBackBar.failed'), n4: labelOf(workingNodes.find(e => idOf(e) === 'n4')), readOnly: readOnlyView}));
    check('a version that cannot be read leaves the chart as it is, and says so', c.failed && c.n4 === 'asdasd' && c.readOnly, JSON.stringify(c));
    for(let i = errors.length - 1; i >= errorsBefore; i--) if(/status of 404/.test(errors[i])) errors.splice(i, 1);
    await page.goto(base, {waitUntil: 'load'});
  });
  await scenario("the wordmark is the chart's name, or the platform's when it has none", async () => {
    // The chart's name is the wordmark; none is the platform's.
    const named = await page.evaluate(() => {
      const mark = () => document.getElementById('wordmark').textContent.replace(/\s/g, '');
      const before = mark();
      applyEdit(() => { SETTINGS.title = 'A Map of <Rivers>'; });
      showChartWords();
      const after = mark(), title = document.title, html = document.getElementById('wordmark').innerHTML;
      applyEdit(() => { delete SETTINGS.title; });
      showChartWords();
      return {before, after, title, back: mark(), escaped: !/<Rivers>/.test(html) && /<wbr>/.test(html)};
    });
    check('a chart that names nothing is called by the platform\'s name on the top bar',
          named.before === 'Rizomatica·API' && named.back === 'Rizomatica·API', JSON.stringify(named));
    check('and one that names itself is called by its own, its words joined by the dot, as text',
          named.after === 'A·Map·of·<Rivers>' && named.title === 'A Map of <Rivers>' && named.escaped, JSON.stringify(named));
  });

  await scenario("what the chart is called goes with its Save", async () => {
    // Typed in About as the owner types it, then read as Save sends it.
    const out = await page.evaluate(() => {
      const put = (id, v) => { const f = document.getElementById(id); f.value = v; f.dispatchEvent(new Event('change')); };
      put('chartTitleField', 'Encyclopedia Rizomatica');
      put('chartDescField', 'What crosses what');
      put('chartAboutField', 'A long word about it.');
      applyEdit(() => { SETTINGS.tagline = 'A cartography of crossed realities'; });
      const sent = JSON.parse(chartFileText()).settings;
      put('chartTitleField', '');
      const emptied = JSON.parse(chartFileText()).settings;
      return {title: sent.title, description: sent.description, about: sent.about, tagline: sent.tagline,
              gone: !('title' in emptied), taglineStays: emptied.tagline === 'A cartography of crossed realities'};
    });
    check('the name, the description, the tagline and the word in About are in what Save sends',
          out.title === 'Encyclopedia Rizomatica' && out.description === 'What crosses what' &&
          out.about === 'A long word about it.' && out.tagline === 'A cartography of crossed realities', JSON.stringify(out));
    check('and a name taken away is taken out of it, the rest staying', out.gone && out.taglineStays, JSON.stringify(out));
  });

  await scenario("a pop-up card with no words, and every setting carried by Import", async () => {
    const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'site', 'chart.schema.json'), 'utf8'));
    const keys = Object.keys(schema.definitions.settings.properties);
    const out = await page.evaluate(async (keys) => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const out = {};
      /* A box given a pop-up card by a template, before any words are written for it, shows no empty card. */
      applyEdit(() => { workingNodes.push(['p5e', 'Plain box', null, null, null, null, {pos: [9700, 9500], popCard: true}]); });
      await wait(120);
      selectNode('p5e'); await wait(120);
      openBioCard('p5e', true); await wait(120);
      out.emptyCard = !!document.querySelector('.bio-card-g[data-id="p5e"]');
      /* Every setting the file can hold comes back from Export through Import, and a file without it takes it away. */
      SETTINGS.title = 'A title'; SETTINGS.description = 'Described'; SETTINGS.tagline = 'A line under the name'; SETTINGS.about = 'About it';
      const text = chartFileText();
      const written = Object.keys(JSON.parse(text).settings);
      SETTINGS.tagline = 'left over';
      importChartFromText(text);
      out.tagline = SETTINGS.tagline;
      const plain = JSON.parse(text); delete plain.settings.tagline;
      importChartFromText(JSON.stringify(plain));
      out.taglineGone = SETTINGS.tagline === undefined;
      out.unknownToPage = keys.filter(k => k !== 'format' && !SETTINGS_FILE_KEYS.includes(k));
      out.unknownToSchema = SETTINGS_FILE_KEYS.filter(k => !keys.includes(k));
      out.written = written;
      return out;
    }, keys);
    check('a box asked for a pop-up card shows none until it has words', !out.emptyCard, String(out.emptyCard));
    check('Import takes the line under the wordmark from the file', out.tagline === 'A line under the name', String(out.tagline));
    check('…and a file without one leaves none from the chart it replaced', out.taglineGone, String(out.taglineGone));
    check('the settings a file carries are the ones its schema names', !out.unknownToPage.length && !out.unknownToSchema.length, JSON.stringify(out));
  });

  await scenario("the chart's own logo on the top bar beside its name, where the owner puts it", async () => {
    /* A picture made in the page, noisy enough to be past 2 KB, as the file the owner picks. */
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 300; c.height = 80;
      const g = c.getContext('2d');
      for(let i = 0; i < 400; i++){ g.fillStyle = `hsl(${i * 37 % 360},60%,50%)`; g.fillRect(i * 7 % 300, i * 13 % 80, 6, 6); }
      return c.toDataURL('image/png').split(',')[1];
    });
    await page.evaluate(() => { SETTINGS.title = 'Rivers of the North'; delete SETTINGS.logo; rebuildChart(); });
    const before = await page.evaluate(() => ({mark: !document.getElementById('wordmark').hidden,
      logo: !document.getElementById('brandLogo').hidden}));
    await page.locator('#aboutToggle').click();
    await page.locator('#aboutChartEdit summary').click();
    const empty = await page.evaluate(() => !document.getElementById('chartLogoEmpty').hidden && document.getElementById('chartLogoClear').hidden);
    await page.setInputFiles('#chartLogoFile', {name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64')});
    await page.waitForFunction(() => !!SETTINGS.logo, null, {timeout: 5000}).catch(() => {});
    await page.waitForTimeout(150);
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(ok => setTimeout(ok, ms));
      const out = {};
      const img = document.getElementById('brandLogo');
      out.kept = /^data:image\/png;base64,/.test(SETTINGS.logo || '');
      const mark = document.getElementById('wordmark');
      const head = document.getElementById('brandHead');
      const box = el => el.getBoundingClientRect();
      out.shown = !img.hidden && img.getAttribute('src') === SETTINGS.logo && !mark.hidden
        && head.dataset.place === 'left' && box(img).right <= box(mark).left;
      out.alt = img.alt;
      out.loaded = img.complete && img.naturalWidth === 300;
      out.preview = !document.getElementById('chartLogoImage').hidden && document.getElementById('chartLogoEmpty').hidden
        && !document.getElementById('chartLogoClear').hidden;
      out.dirty = isDirty();
      out.inFile = JSON.parse(chartFileText()).settings.logo === SETTINGS.logo;
      const lifted = await liftMedia({chart: chartFileText()});
      const sentLogo = JSON.parse(lifted.parts.chart).settings.logo;
      out.lifted = /^media\/[0-9a-f]{64}\.png$/.test(sentLogo) && !!lifted.files[sentLogo];
      const logo = SETTINGS.logo;
      undoLastEdit(); await wait(50);
      out.undone = SETTINGS.logo === undefined && img.hidden && !document.getElementById('wordmark').hidden;
      redoLastEdit(); await wait(50);
      out.redone = SETTINGS.logo === logo && !img.hidden;
      /* Each place the owner presses puts the logo there against the name, and is a step of undo. */
      const places = document.getElementById('chartLogoPlace');
      out.placesOffered = !places.hidden && places.querySelector('[data-logo-place="left"]').getAttribute('aria-pressed') === 'true';
      const press = async p => { places.querySelector(`[data-logo-place="${p}"]`).click(); await wait(60); };
      await press('right');
      out.right = SETTINGS.logoPlace === 'right' && !mark.hidden && box(img).left >= box(mark).right
        && places.querySelector('[data-logo-place="right"]').getAttribute('aria-pressed') === 'true';
      await press('above');
      out.above = SETTINGS.logoPlace === 'above' && box(img).bottom <= box(mark).top + 1;
      await press('below');
      out.below = SETTINGS.logoPlace === 'below' && box(img).top >= box(mark).bottom - 1;
      await press('alone');
      out.alone = SETTINGS.logoPlace === 'alone' && mark.hidden && !img.hidden;
      out.placeInFile = JSON.parse(chartFileText()).settings.logoPlace === 'alone';
      undoLastEdit(); await wait(50);
      out.placeUndone = SETTINGS.logoPlace === 'below' && !mark.hidden;
      await press('left');
      out.leftIsNoSetting = SETTINGS.logoPlace === undefined && head.dataset.place === 'left';
      /* What is not a picture is no logo; an SVG is one, and stays inside the chart rather than going as a file. */
      const file = s => chartText({format: DATA_FORMAT, nodes: [{id: 'g1', label: 'One'}], settings: s});
      importChartFromText(file({title: 'Imported', logo: 'javascript:alert(1)'})); await wait(50);
      out.refusedScript = SETTINGS.logo === undefined && img.hidden;
      const svg = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60">'
        + '<rect width="200" height="60" fill="#c23b22"/>' + '<circle cx="30" cy="30" r="20" fill="#fff"/>'.repeat(60) + '</svg>');
      importChartFromText(file({logo: svg})); await wait(50);
      const svgSent = JSON.parse((await liftMedia({chart: chartFileText()})).parts.chart).settings.logo;
      out.svgKept = SETTINGS.logo === svg && svgSent === svg;
      importChartFromText(file({title: 'Imported', logo, logoPlace: 'right'})); await wait(50);
      out.imported = SETTINGS.logo === logo && !img.hidden && img.alt === 'Imported' && SETTINGS.logoPlace === 'right';
      importChartFromText(file({logo, logoPlace: 'nowhere'})); await wait(50);
      out.badPlace = SETTINGS.logoPlace === undefined && document.getElementById('brandHead').dataset.place === 'left';
      /* A logo that does not load gives the name back, even where it stood alone. */
      importChartFromText(file({title: 'Broken', logo: 'data:image/png;base64,AAAA', logoPlace: 'alone'})); await wait(200);
      out.brokenName = img.hidden && !document.getElementById('wordmark').hidden
        && document.getElementById('wordmark').textContent.includes('Broken');
      importChartFromText(file({logo, logoPlace: 'alone'})); await wait(100);
      out.againAfterBroken = !img.hidden && document.getElementById('wordmark').hidden;
      /* A reader sees the logo and has nothing to change it with. */
      document.body.classList.add('read-only');
      out.reader = !img.hidden && getComputedStyle(document.getElementById('aboutChartEdit')).display === 'none';
      document.body.classList.remove('read-only');
      return out;
    });
    await page.locator('#chartLogoClear').click();
    const cleared = await page.evaluate(() => SETTINGS.logo === undefined && document.getElementById('brandLogo').hidden
      && !document.getElementById('wordmark').hidden && document.getElementById('chartLogoClear').hidden);
    check('with no logo the top bar writes the name, and About offers to choose one', before.mark && !before.logo && empty,
          JSON.stringify([before, empty]));
    check('a picture chosen in About is the chart\'s logo, kept in its settings, and stands left of the name',
          r.kept && r.shown && r.loaded && r.dirty, JSON.stringify(r));
    check('the owner puts it right of the name, above, below, or alone in its place',
          r.placesOffered && r.right && r.above && r.below && r.alone, JSON.stringify(r));
    check('the place is in the file, a step of undo, and left of the name is no setting',
          r.placeInFile && r.placeUndone && r.leftIsNoSetting, JSON.stringify([r.placeInFile, r.placeUndone, r.leftIsNoSetting]));
    check('…named by the chart\'s name for whoever cannot see it, and shown in About with a way to take it off',
          r.alt === 'Rivers of the North' && r.preview, JSON.stringify([r.alt, r.preview]));
    check('the logo is in what Export and Save write, and Save sends it as a file beside the chart', r.inFile && r.lifted,
          JSON.stringify([r.inFile, r.lifted]));
    check('choosing it is a step of undo', r.undone && r.redone, JSON.stringify([r.undone, r.redone]));
    check('a file\'s logo and its place come in with it; one that is not a picture is none, and a place it does not know is left',
          r.imported && r.refusedScript && r.badPlace, JSON.stringify([r.imported, r.refusedScript, r.badPlace]));
    check('an SVG logo is kept, and Save sends it inside the chart, never as a file', r.svgKept, String(r.svgKept));
    check('a logo that does not load gives the name back, and the next one shows', r.brokenName && r.againAfterBroken,
          JSON.stringify([r.brokenName, r.againAfterBroken]));
    check('a reader sees the logo and cannot change it', r.reader);
    check('Take it off brings the name back', cleared);
  });

/* tests/scenarios/05-pictures-and-media.js
 *
 * Pictures, clips and kinds of media, My files, the owner's cloud drives,
 * a chart's own fonts, and whose a file is.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */

  /* ---- 31. a picture from somebody else's file ----
   *
   * Import sanitized MEDIA, TAGCATS and REFS and passed STICKERS straight
   * through; a portrait went in as whatever opts.image said. Nothing about
   * that ran anyone's code — an <img> and an SVG <image> do not execute a
   * javascript: source — but a src on a foreign chart could still name a
   * host, and opening the chart would call on it. Every picture is asked the
   * same question the figures were always asked. */
  await scenario("a picture from somebody else's file", async () => {
  const rPic = await page.evaluate(() => {
    const out = {};
    const good = 'data:image/png;base64,iVBORw0KGgo=';

    out.admits = pictureSrcOk(good) && pictureSrcOk('https://example.com/a.png');
    out.refusesScript = !pictureSrcOk('javascript:alert(1)');
    out.refusesBlob = !pictureSrcOk('blob:https://example.com/x');
    out.refusesFile = !pictureSrcOk('file:///etc/passwd');
    /* A bare path is NOT refused, and should not be: it resolves against
       the page, so `images/a.png` beside a chart on a web server is an
       ordinary picture. What comes out is an http(s) URL like any other. */
    out.resolvesRelative = pictureSrcOk('images/a.png');
    out.refusesHtmlPayload = !pictureSrcOk('data:text/html;base64,PHNjcmlwdD4=');
    // A sticker is a picture in a line of text; a clip is a figure's business.
    out.refusesVideo = !pictureSrcOk('data:video/mp4;base64,AAAA');

    const kept = sanitizeStickers([
      {key: 'ok_one', name: 'fine', src: good},
      {key: 'bad_src', name: 'script', src: 'javascript:alert(1)'},
      {key: 'has spaces', name: 'unreachable key', src: good},
      {key: 'ok_one', name: 'duplicate', src: good},
      {key: 'phones_home', name: 'http', src: 'http://example.com/x.png'},
      null, 'not an object'
    ]);
    out.keptKeys = kept.map(s => s.key).join(',');

    // And a portrait that is not a picture simply does not draw, whatever
    // path it arrived by.
    const before = workingNodes;
    workingNodes = [
      ['pgood', 'Good', null, null, null, 'ellipse', {image: good}],
      ['pbad', 'Bad', null, null, null, 'ellipse', {image: 'javascript:alert(1)'}]
    ];
    buildModel();
    out.goodPortraitDraws = nodes.get('pgood').image === good;
    out.badPortraitDropped = nodes.get('pbad').image === null;
    workingNodes = before;
    rebuildChart();
    return out;
  });
  check('an embedded picture and an http one are both admitted', rPic.admits);
  check('a javascript:, a blob: and a file: are not',
        rPic.refusesScript && rPic.refusesBlob && rPic.refusesFile,
        JSON.stringify({script: rPic.refusesScript, blob: rPic.refusesBlob,
                        file: rPic.refusesFile}));
  check('but a path beside the page is an ordinary picture', rPic.resolvesRelative);
  check('nor is a data: URI that is not a picture at all',
        rPic.refusesHtmlPayload && rPic.refusesVideo,
        JSON.stringify({html: rPic.refusesHtmlPayload, video: rPic.refusesVideo}));
  check('an imported library keeps what the markup could name and drops the rest',
        rPic.keptKeys === 'ok_one,phones_home', rPic.keptKeys);
  check('a portrait that is a picture still draws', rPic.goodPortraitDraws);
  check('and one that is not simply does not', rPic.badPortraitDropped);
  });

  await scenario("a picture with corners of its own, and words that keep their line", async () => {
  const rC = await page.evaluate(async () => {
    const wait = (ms)=> new Promise(r=> setTimeout(r, ms));
    const out = {};
    const beforeNodes = workingNodes.slice();
    const beforeStyles = EDGE_STYLES.slice();
    const w0 = clientToWorld(420, 280);
    /* On the grid, so where the entries land does not depend on wherever
       the chart's own contents have left the view: a box at an odd
       fraction of a unit lays its words out by a different rounding. */
    const X = snapToGrid(w0.x), Y = snapToGrid(w0.y);
    deselect();
    const pic = 'data:image/svg+xml;base64,' + btoa(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200">' +
      '<rect width="300" height="200" fill="#69c"/></svg>');

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['wrA', 'A heading long enough to have been folded\nand a second line the author typed',
                         null, null, null, null, {pos:[X, Y]}]);
      workingNodes.push(['wrB', 'Rippled words here', null, null, null, null,
                         {pos:[X + 360, Y], border:'wavy'}]);
    });
    await wait(700);
    {
      /* Counted as LINES, not as tspans: a line is drawn as however many
         runs its words and marks need, and they share one baseline. */
      const ys = new Set([...document.querySelectorAll('.node[data-id="wrA"] text tspan')]
        .map(t=> t.getAttribute('y')).filter(v=> v != null));
      // Exactly the two the author typed — no more, however long they are.
      out.linesKept = ys.size === 2;
      out.lineCount = ys.size;
      /* …and the words of a rippled entry stop short of its border, which
         swings a whole amplitude into the box and is stroked on top of
         that. Measured against the box, not against the drawn wave: the
         box is where the ripple's baseline is. */
      const n = nodes.get('wrB');
      const t = document.querySelector('.node[data-id="wrB"] text');
      /* The INK, which is what the box is laid out from. The text's own
         box runs to the advance of the last glyph, which overhangs or
         falls short of its ink by a fraction of a unit depending on
         where the word happens to start, so the same entry passed or
         failed by where the chart's contents had left the view. */
      const b = t ? inkBoxOf(t) : null;
      const need = POCKET_AMP + NODE_BORDER_W / 2;
      out.clearOfRipple = !!b && (b.x - n.x) >= need && ((n.x + n.w) - (b.x + b.width)) >= need;
      out.rippleGaps = b ? JSON.stringify([+(b.x - n.x).toFixed(2),
                                           +((n.x + n.w) - (b.x + b.width)).toFixed(2)]) : '';
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      workingNodes.push(['szA', 'Short', null, null, null, null,
                         {pos:[X, Y], size:[300, 120]}]);
    });
    await wait(500);
    {
      out.handSize = [nodes.get('szA').w | 0, nodes.get('szA').h | 0];
      openNodeEditor('szA');
      await wait(200);
      nodeEditorText.value = 'Short, but written again';
      commitNodeEditorText();
      closeNodeEditor(true);
      await wait(600);
      const n = nodes.get('szA');
      out.refitAfterEdit = Math.abs(n.w - 300) < 1 && Math.abs(n.h - 120) < 1 &&
        !!(workingEntry('szA').entry[6] || {}).size;
      out.refitSize = [n.w | 0, n.h | 0];
      /* …and more words than it holds grow it, rather than run out. */
      openNodeEditor('szA');
      await wait(200);
      nodeEditorText.value = Array.from({length: 12}, (_, i)=> 'Line number ' + i).join('\n');
      commitNodeEditorText();
      closeNodeEditor(true);
      await wait(600);
      const m = nodes.get('szA');
      out.grewForWords = m.h > 120 + 20 && Math.abs(m.w - 300) < 1;
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      if(!mediaTypeById('line')) (SETTINGS.mediaTypes = SETTINGS.mediaTypes || []).push({id:'line', name:'Line', fields:[{id:'f1', label:'Line'}]});
      workingNodes.push(['cdM', 'A heading', null, null, 'The note under it', null,
                         {pos:[X, Y], card:true, image:pic, mediaType:'line', mediaData:{f1:'Collectible card [back]'}}]);
      workingNodes.push(['cdH', 'Hand-sized', null, null, 'Note', null,
                         {pos:[X + 300, Y], card:true, image:pic, size:[180, 260]}]);
    });
    await wait(900);
    {
      out.mediumDrawn = !!document.querySelector('.node[data-id="cdM"] text.card-medium');
      // Picture, heading, medium, note: three rules divide four bands.
      out.cardRules = document.querySelectorAll('.node[data-id="cdM"] .card-rule').length;
      /* A card given more room by hand gives it to the PICTURE. Its text
         bands take what their words need and no more — which they do not
         when the picture is held at a fixed depth and the heading swells
         to fill the rest. */
      const hn = nodes.get('cdH');
      out.handCardBand = Math.round(hn.cardTop);
      out.bandTookTheRoom = hn.cardTop > 120;
    }

    {
      const g = document.querySelector('.node[data-id="cdM"]');
      const r = g.getBoundingClientRect();
      g.dispatchEvent(new MouseEvent('dblclick', {bubbles:true, cancelable:true,
        clientX: r.x + r.width/2, clientY: r.y + 14}));
      await wait(350);
      out.picGrips = document.querySelectorAll('.card-img-grip, .card-img-frame').length;
      out.picNoResizer = typeof beginCardImageResize === 'undefined' && typeof openCardImageEdit === 'undefined';
      closeNodeEditor();
      deselect();
      await wait(150);
    }

    applyEdit(()=>{
      workingNodes.length = 0; refill(EDGE_STYLES, []);
      for(let i = 0; i < 3; i++)
        workingNodes.push(['mp' + i, 'Parent ' + i, null, null, null, null,
                           {pos:[X - 200 + i * 200, Y]}]);
      workingNodes.push(['mam', 'Merge', ['mp0','mp1','mp2'], null, null, null,
                         {merge:true, pos:[X, Y + 420]}]);
    });
    await wait(900);
    {
      const carry = async (id, dy)=>{
        const g = document.querySelector('.node[data-id="' + id + '"]');
        const r = g.getBoundingClientRect();
        const sx = r.x + r.width/2, sy = r.y + r.height/2;
        g.dispatchEvent(new MouseEvent('mousedown',
          {bubbles:true, cancelable:true, button:0, clientX:sx, clientY:sy}));
        for(let k = 1; k <= 18; k++){
          window.dispatchEvent(new MouseEvent('mousemove',
            {bubbles:true, clientX:sx, clientY: sy + (dy/18) * k}));
          await wait(14);
        }
        window.dispatchEvent(new MouseEvent('mouseup', {bubbles:true}));
        await wait(500);
      };
      const wasParent = nodes.get('mp1').y;
      await carry('mam', -390);                    // the merge, up into its parents
      out.mergePushedParent = nodes.get('mp1').y < wasParent - 5;
      out.mergePushAt = JSON.stringify({was:Math.round(wasParent), now:Math.round(nodes.get('mp1').y)});
      const wasMerge = nodes.get('mam').y;
      await carry('mp1', 260);                     // a parent, down into the merge
      out.parentHeldMerge = Math.abs(nodes.get('mam').y - wasMerge) < 0.5;
    }

    refill(EDGE_STYLES, beforeStyles);
    applyEdit(()=>{ workingNodes = beforeNodes; });
    rebuildChart(); buildSideTabs();
    await wait(500);
    return out;
  });
  check('a text is folded only where the author folded it',
        rC.linesKept, String(rC.lineCount));
  check('and the words of a rippled entry keep clear of its border',
        rC.clearOfRipple, rC.rippleGaps);
  check('writing in a box sized by hand keeps the size it was given',
        rC.refitAfterEdit, JSON.stringify({hand:rC.handSize, after:rC.refitSize}));
  check('and words that need more room than it gives grow it',
        rC.grewForWords);
  check('a card has a middle band between its heading and its note',
        rC.mediumDrawn && rC.cardRules === 3,
        JSON.stringify({medium:rC.mediumDrawn, rules:rC.cardRules}));
  check('and a card sized by hand gives the room to its picture',
        rC.bandTookTheRoom, String(rC.handCardBand));
  check('a double click on a card’s picture shows no corners of its own, and nothing resizes it by them',
        rC.picGrips === 0 && rC.picNoResizer, JSON.stringify({grips:rC.picGrips, gone:rC.picNoResizer}));
  check('a merge carried into its parents leaves them where they stand',
        !rC.mergePushedParent, rC.mergePushAt);
  check('and a parent carried into the merge leaves the merge where it stands',
        rC.parentHeldMerge);

  });
  await scenario("a kind of medium's names as text, its fold before its count, no line of its own; a tag renamed by its name; words set left, centred or right", async () => {
  const X = 183000, Y = 183000;
  const out = await page.evaluate(async ([X, Y])=>{
    const keep = {nodes: workingNodes.map(x=> x.slice()), styles: EDGE_STYLES.map(x=> Object.assign({}, x)),
                  settings: JSON.parse(JSON.stringify(SETTINGS)), cats: JSON.parse(JSON.stringify(TAG_CATS))};
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const r = {};
    try{
      vs = 1; vx = -X + 300; vy = -Y + 200; applyTransform();
      const long = 'Short\nA much longer second line\nMid line';
      applyEdit(()=>{
        SETTINGS.mediaTypes = [{id:'renamingk', name:'Film', fields:[{id:'f1', label:'Studio'}, {id:'f2', label:'Year'}], format:'%Year% %Studio%'}];
        TAG_CATS.push({name:'Renaming cat', tags:['renaming-tag']});
        SETTINGS.tagColors = Object.assign({}, SETTINGS.tagColors || {}, {'renaming-tag': '#aa3300'});
        workingNodes.push(['renaming_a', long, null, null, null, null, {pos:[X, Y], tags:['renaming-tag', 'renaming-other']}]);
        workingNodes.push(['renaming_c', long, null, null, 'A body of words that wraps over two lines at least', null,
                           {pos:[X + 400, Y], card:true, mediaType:'renamingk', mediaData:{f1:'Toei', f2:'1986'}}]);
      });
      rebuildChart();
      await wait(200);

      /* 1. The media drawer. */
      setSideTab(document.getElementById('mediaPanel'), true);
      await wait(60);
      mediaKindsOpen().add('renamingk');
      buildMediaTab();
      {
        const box = document.querySelector('#mediaList .media-kind[data-kind="renamingk"]');
        const top = box.querySelector('.media-kind-top');
        r.order = [...top.children].map(c=> c.classList.contains('eye-mini') ? 'eye'
          : c.classList.contains('media-kind-name') ? 'name' : c.classList.contains('media-fold') ? 'fold'
          : c.classList.contains('media-kind-count') ? 'count' : c.classList.contains('media-x') ? 'x' : (c.className || c.tagName));
        r.inputs = document.querySelectorAll('#mediaList input:not(#mediaFilter)').length;
        r.writtenAs = !!document.querySelector('.media-written .media-line') && !document.querySelector('.media-format');
        const name = box.querySelector('.media-kind-name'), label = box.querySelector('.media-field-label');
        r.nameTag = name.tagName + ':' + label.tagName;
        const head = document.querySelector('#tagsList .legend-group[data-cat] .legend-group-head .legend-group-name'), row = document.querySelector('#tagsList .legend-item');
        const cs = e=> getComputedStyle(e);
        r.nameFont = [cs(name).fontFamily === cs(head).fontFamily, cs(name).fontSize === cs(head).fontSize,
                      cs(name).borderTopStyle === 'none' || cs(name).borderTopWidth === '0px'];
        r.labelFont = [cs(label).fontFamily === cs(row).fontFamily, cs(label).fontSize === cs(row).fontSize];
        name.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        name.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        name.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
        const live = document.querySelector('#mediaList .media-kind[data-kind="renamingk"] .media-kind-name');
        r.renaming = live.isContentEditable;
        live.textContent = 'Picture';
        live.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await wait(DOUBLE_CLICK_GRACE + 60);
        const b2 = document.querySelector('#mediaList .media-kind[data-kind="renamingk"]');
        r.renamedKind = mediaTypeById('renamingk').name + '|' + !b2.classList.contains('shut');
        b2.querySelector('.media-kind-name').dispatchEvent(new MouseEvent('click', {bubbles: true}));
        /* The fold moves now: the list changes once it has shut. */
        await wait(DOUBLE_CLICK_GRACE + FOLD_MS + 80);
        r.headFolds = document.querySelector('#mediaList .media-kind[data-kind="renamingk"]').classList.contains('shut');
        r.line = document.querySelector('.node[data-id="renaming_c"] text.card-medium').textContent.replace(/\s+/g, ' ').trim();
        r.formatGone = !('format' in SETTINGS.mediaTypes[0]);
      }
      setSideTab(document.getElementById('mediaPanel'), false);

      /* 2. A tag renamed by pressing its name. */
      setSideTab(document.getElementById('tagsPanel'), true);
      collapsedCats.delete('Renaming cat');
      buildSideTabs();
      await wait(60);
      {
        const row = document.querySelector('#tagsList .legend-item[data-tag="renaming-tag"]');
        const words = row.querySelector('.tag-text');
        words.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        r.tagRenaming = words.isContentEditable;
        words.textContent = 'renaming-renamed';
        words.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await wait(60);
        const e = workingNodes.find(x=> x[0] === 'renaming_a');
        r.tagRenamed = [e[6].tags.join(), (TAG_CATS.find(c=> c.name === 'Renaming cat') || {tags: []}).tags.join(),
                        (SETTINGS.tagColors || {})['renaming-renamed'] || null, 'renaming-tag' in (SETTINGS.tagColors || {}),
                        !!document.querySelector('#tagsList .legend-item[data-tag="renaming-renamed"]')];
        /* Taken already: refused, and nothing changes. */
        const w2 = document.querySelector('#tagsList .legend-item[data-tag="renaming-renamed"] .tag-text');
        w2.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        w2.textContent = 'renaming-other';
        w2.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await wait(60);
        r.tagTaken = workingNodes.find(x=> x[0] === 'renaming_a')[6].tags.join();
        const special = Object.keys(SPECIAL_TAGS)[0];
        const srow = document.querySelector(`#tagsList .legend-item[data-tag="${CSS.escape(special)}"] .tag-text`);
        r.specialFixed = !srow || !srow.classList.contains('tag-renamable');
      }
      setSideTab(document.getElementById('tagsPanel'), false);

      /* 3. Words to a side. */
      const lines = (id, cls)=>{
        const t = document.querySelector(`.node[data-id="${id}"] text.${cls || 'node-label-text'}`);
        const by = new Map();
        [...t.querySelectorAll('tspan')].forEach(sp=>{
          if(!sp.textContent.trim()) return;
          const y = sp.getAttribute('y'), x = +sp.getAttribute('x'), x2 = x + sp.getComputedTextLength();
          const o = by.get(y) || {l: Infinity, r: -Infinity};
          o.l = Math.min(o.l, x); o.r = Math.max(o.r, x2); by.set(y, o);
        });
        return [...by.values()];
      };
      const box = id=> { const n = nodes.get(id); return {x: n.x, w: n.w, h: n.h}; };
      const spread = (a, k)=> Math.max(...a.map(o=> o[k])) - Math.min(...a.map(o=> o[k]));
      const before = box('renaming_a');
      const mid = lines('renaming_a');
      openStyleBar({kind: 'node', id: 'renaming_a'});
      await wait(30);
      r.barRow = !!styleBar.querySelector('.style-bar-group[data-group="align"]') &&
                 !styleBar.querySelector('.style-bar-group[data-group="align"]').hidden &&
                 styleBar.querySelectorAll('.style-bar-group[data-group="align"] button[data-value]').length;
      styleBar.querySelector('.style-bar-group[data-group="align"] button[data-value="left"]').click();
      await wait(60);
      const left = lines('renaming_a'), atLeft = box('renaming_a');
      r.leftSaved = workingNodes.find(x=> x[0] === 'renaming_a')[6].align;
      styleBar.querySelector('.style-bar-group[data-group="align"] button[data-value="right"]').click();
      await wait(60);
      const right = lines('renaming_a'), atRight = box('renaming_a');
      r.lit = (styleBar.querySelector('.style-bar-group[data-group="align"] button.on') || {}).dataset;
      r.lit = r.lit ? r.lit.value : null;
      styleBar.querySelector('.style-bar-group[data-group="align"] button[data-value="center"]').click();
      await wait(60);
      r.centreGone = !('align' in workingNodes.find(x=> x[0] === 'renaming_a')[6]);
      const again = lines('renaming_a');
      const ins = textInsetFor(nodes.get('renaming_a'));
      r.align = {
        lines: mid.length,
        leftFlush: spread(left, 'l') < 0.6 && spread(left, 'r') > 5,
        leftEdge: +(left[0].l - (atLeft.x + ins)).toFixed(2),
        rightFlush: spread(right, 'r') < 0.6 && spread(right, 'l') > 5,
        rightEdge: +((atRight.x + atRight.w - ins) - right[0].r).toFixed(2),
        sameBox: [atLeft, atRight].every(b=> b.w === before.w && b.h === before.h),
        centreBack: JSON.stringify(again) === JSON.stringify(mid)
      };
      closeStyleBar();
      /* A card's bands go the same way as its heading. */
      applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === 'renaming_c'); e[6].align = 'left'; });
      await wait(60);
      {
        const n = nodes.get('renaming_c'), inn = textInsetFor(n);
        const lefts = ['node-label-text', 'card-medium', 'card-body'].map(c=> Math.min(...lines('renaming_c', c).map(o=> o.l)));
        r.cardLeft = lefts.map(l=> +(l - (n.x + inn)).toFixed(1));
      }
      /* The field typed in sets its words the same way. */
      applyEdit(()=>{ const e = workingNodes.find(x=> x[0] === 'renaming_a'); e[6].align = 'right'; });
      await wait(60);
      openNodeEditor('renaming_a');
      await wait(120);
      const surf = document.querySelector('#nodeEditor .rich-surface');
      r.fieldAlign = surf ? surf.style.textAlign : null;
      closeNodeEditor(false);
      await wait(60);
      r.inFile = /"align":"right"/.test(chartFileText());
    } finally {
      setSideTab(document.getElementById('mediaPanel'), false);
      setSideTab(document.getElementById('tagsPanel'), false);
      workingNodes = keep.nodes; refill(EDGE_STYLES, keep.styles);
      TAG_CATS.splice(0, TAG_CATS.length, ...keep.cats);
      Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, keep.settings);
      rebuildChart(); buildSideTabs();
    }
    return r;
  }, [X, Y]);
  check('a kind of medium\'s heading reads eye, name, ▸, count, ✕ — the fold before the count, as a category\'s',
        JSON.stringify(out.order) === '["eye","name","fold","count","x"]', JSON.stringify(out.order));
  /* "Written as" came back — as the line
     itself, its facts as chips and the words between typed in place, not
     as a field of %Name% markup. */
  check('the media drawer holds no fields: its names are text, in the type of a category\'s heading and a tag row, and "Written as" is the line, not a field',
        out.inputs === 0 && out.writtenAs && out.nameTag === 'SPAN:SPAN' && out.nameFont.every(Boolean) && out.labelFont.every(Boolean),
        JSON.stringify([out.inputs, out.writtenAs, out.nameTag, out.nameFont, out.labelFont]));
  check('…a double click types over a kind\'s name where it stands and does not fold it; a single click on the heading folds',
        out.renaming && out.renamedKind === 'Picture|true' && out.headFolds, JSON.stringify([out.renaming, out.renamedKind, out.headFolds]));
  check('a kind\'s line is its fields top to bottom, whatever line it once had of its own, and that line is dropped on the next edit',
        /^Toei,\s*1986$/.test(out.line) && out.formatGone, JSON.stringify([out.line, out.formatGone]));
  check('a tag is renamed by pressing its name: on its entries, in its category, with its colour',
        out.tagRenaming && JSON.stringify(out.tagRenamed) === JSON.stringify(['renaming-renamed,renaming-other', 'renaming-renamed', '#aa3300', false, true]),
        JSON.stringify([out.tagRenaming, out.tagRenamed]));
  check('…not into a name already taken, and not a tag that acts', out.tagTaken === 'renaming-renamed,renaming-other' && out.specialFixed,
        JSON.stringify([out.tagTaken, out.specialFixed]));
  check('the style bar sets an entry\'s words left, centred or right, and lights the one chosen', out.barRow === 3 && out.lit === 'right' && out.leftSaved === 'left' && out.centreGone,
        JSON.stringify([out.barRow, out.lit, out.leftSaved, out.centreGone]));
  check('…to the left every line starts at the inset, to the right every line ends there, and the box keeps its size',
        out.align.lines >= 2 && out.align.leftFlush && out.align.rightFlush && Math.abs(out.align.leftEdge) < 1.5 &&
        Math.abs(out.align.rightEdge) < 1.5 && out.align.sameBox && out.align.centreBack, JSON.stringify(out.align));
  check('…a card\'s heading, medium line and body go to the side together', out.cardLeft.every(d=> Math.abs(d) < 1.5), JSON.stringify(out.cardLeft));
  check('…the field the words are typed in sets them the same way, and the file keeps the side', out.fieldAlign === 'right' && out.inFile,
        JSON.stringify([out.fieldAlign, out.inFile]));
  });

  await scenario("the chart's own fonts: in My files under a heading of their own, brought in by its +, offered wherever a face is chosen, kept while worn", async () => {
  const f = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const keep = {nodes: workingNodes.map(e=> e.slice()), settings: JSON.parse(JSON.stringify(SETTINGS))};
    const r = {};
    try{
      /* Autobot Characters is the owner's chart's own face now, a file in
         media/ rather than a data: URI in the stylesheet. */
      const auto = fontOptions().find(x=> x.key === 'autobot');
      r.autobot = !!auto && auto.own && /^media\/[0-9a-f]{64}\.ttf$/.test(auto.src);
      r.cssClean = ![...document.styleSheets].some(sh=>{ try{ return [...sh.cssRules].some(x=> /Autobot/.test(x.cssText)); }catch(e){ return false; } });
      const bytes = await (await fetch(auto.src)).arrayBuffer();
      applyEdit(()=>{ delete SETTINGS.fonts; });
      r.gone = !fontOptions().some(x=> x.own);
      applyEdit(()=>{ workingNodes.push(['q20f_n', 'Faced', null, null, null, null, {pos: {x: 240000, y: 240000}}]); });
      document.getElementById('filesToggle').click(); await wait(200);
      r.heading = [...document.querySelectorAll('#stickerOverlay .files-section .files-head > span:first-of-type')].map(e=> e.textContent).join();
      r.accept = document.getElementById('stickerFile').accept;
      await addOwnFonts([new File([bytes], 'My Face.ttf'), new File([new Uint8Array([1, 2, 3, 4])], 'Broken.otf')]);
      await wait(200);
      const mine = fontOptions().find(x=> x.key === 'my-face');
      r.added = !!mine && mine.label === 'My Face' && /^data:font\/ttf;base64,/.test(mine.src);
      r.refusedBad = /Broken\.otf/.test(document.getElementById('fontStatus').textContent) && fontOptions().filter(x=> x.own).length === 1;
      r.cell = !!document.querySelector('#fontGrid .font-cell[data-font="my-face"] .font-sample') &&
               getComputedStyle(document.querySelector('#fontGrid .font-cell[data-font="my-face"] .font-sample')).fontFamily.includes('My Face');
      /* Offered by a toolbar's face list, and drawn when chosen. */
      const sel = document.querySelector('#nodeEditorBar .tb-font:not(.tb-size)');
      fillFaceSelect(sel);
      r.offered = [...sel.options].some(o=> o.value === 'my-face' && o.textContent === 'My Face');
      applyEdit(()=>{ workingNodes.find(e=> e[0] === 'q20f_n')[1] = '{{f:my-face|Faced}}'; });
      await document.fonts.ready; await wait(300);
      r.drawn = [...document.querySelectorAll('.node[data-id="q20f_n"] .node-label-text tspan')]
        .some(t=> /My Face/.test(t.getAttribute('style') || ''));
      r.loaded = [...document.fonts].some(x=> x.family.replace(/["']/g, '') === 'My Face' && x.status === 'loaded');
      /* Kept while anything is set in it; taken out once nothing is. */
      renderStickerLibrary(); await wait(50);
      document.querySelector('#fontGrid .font-cell[data-font="my-face"] .sticker-del').click();
      r.kept = /can.t be taken out/.test(document.getElementById('fontStatus').textContent) && fontOptions().some(x=> x.key === 'my-face');
      r.picture = /@font-face\{font-family:'My Face';src:url\(data:font\/ttf/.test(await pictureFontCss(chartPictureSvg().copy));
      r.saved = /"fonts":\[\{"key":"my-face","name":"My Face","src":"data:font\/ttf;base64,/.test(chartFileText());
      applyEdit(()=>{ workingNodes.find(e=> e[0] === 'q20f_n')[1] = 'Faced'; });
      renderStickerLibrary(); await wait(50);
      document.querySelector('#fontGrid .font-cell[data-font="my-face"] .sticker-del').click();
      await wait(50);
      // Asked about first, and taken out on yes.
      r.asked = document.getElementById('askOverlay').classList.contains('open') && fontOptions().some(x=> x.own);
      document.getElementById('askOk').click();
      await wait(50);
      r.removed = !fontOptions().some(x=> x.own) && !('fonts' in SETTINGS);
      undoLastEdit(); await wait(50);
      r.undone = fontOptions().some(x=> x.key === 'my-face');
      /* A file of the chart's that is a font is no picture. */
      r.notPicture = !mediaSrcOk(auto.src) && fontSrcOk(auto.src) && mediaRefKind(auto.src) === 'font';
      r.reader = await (async ()=>{
        setReaderPreview(true); await wait(150);
        renderStickerLibrary();
        const x = {cells: document.querySelectorAll('#fontGrid .font-cell').length,
                   del: document.querySelectorAll('#fontGrid .sticker-del').length};
        setReaderPreview(false); await wait(150);
        return x;
      })();
    } finally {
      document.getElementById('stickerOverlay').classList.remove('open');
      workingNodes = keep.nodes;
      Object.keys(SETTINGS).forEach(x=> delete SETTINGS[x]); Object.assign(SETTINGS, keep.settings);
      rebuildChart();
    }
    return r;
  });
  check('Autobot Characters is the chart\'s own face, a file in media/, and the stylesheet no longer carries it',
        f.autobot && f.cssClean, JSON.stringify([f.autobot, f.cssClean]));
  check('My files has a Fonts heading, and its + takes font files beside pictures',
        /Fonts/.test(f.heading) && /\.ttf/.test(f.accept) && /\.woff2/.test(f.accept), JSON.stringify([f.heading, f.accept]));
  check('a font brought in is listed set in itself, and a file that is no font is refused with its name',
        f.gone && f.added && f.cell && f.refusedBad, JSON.stringify(f));
  check('…it is offered in a field\'s face list, and words set in it are drawn in it',
        f.offered && f.drawn && f.loaded, JSON.stringify([f.offered, f.drawn, f.loaded]));
  check('…it stays while anything is set in it, and goes once nothing is, asked about first, undone as one edit',
        f.kept && f.asked && f.removed && f.undone, JSON.stringify([f.kept, f.asked, f.removed, f.undone]));
  check('…it is saved with the chart and carried into a picture of it, and a font file is never taken for a picture',
        f.saved && f.picture && f.notPicture, JSON.stringify([f.saved, f.picture, f.notPicture]));
  check('…and a reader sees the fonts but cannot take one out',
        f.reader.cells >= 1 && f.reader.del === 0, JSON.stringify(f.reader));
  });

  /* The owner's cloud drives on the site (0.26.2): connected from My files,
     looked through in a window of their own, a picture picked from one
     kept in My files with the drive's mark, at the write service's
     address. The service is answered from here; its own half is in
     tests/worker.js. */
  await scenario("the owner's cloud drives on the published site", async () => {
  if(MODE === 'src'){
    check('the site serves the built file, so there is nothing to check from src', true);
    return;
  }
  const config = fs.readFileSync(path.join(ROOT, 'src', 'app', '00-config.js'), 'utf8');
  const SITE_ORIGIN = /^\s*site: '([^']+)'/m.exec(config)[1];
  const SITE_API = /^\s*api: '([^']*)'/m.exec(config)[1].replace(/\/+$/, '');
  const html = withFixture(fs.readFileSync(path.join(DIR, PAGE), 'utf8'));
  const dataRaw = FIXTURE_RAW;
  const dataSha = require('crypto').createHash('sha1')
    .update(Buffer.concat([Buffer.from(`blob ${dataRaw.length}\0`), dataRaw])).digest('hex');
  const api = {connected: [], asked: [], fileAsked: 0};
  const WHO = {name: 'The Owner', email: 'owner@example.com', photo: null};
  const c = await browser.newContext({viewport:{width:1500, height:950}, serviceWorkers: 'block'});
  const quiet = r => r.fulfill({status: 200, contentType: 'text/css', body: ''});
  await c.route('https://fonts.googleapis.com/**', quiet);
  await c.route('https://fonts.gstatic.com/**', quiet);
  await c.route(/^https:\/\/github\.com\/[^/]+\.png/, r => r.fulfill({status: 200, contentType: 'image/png', body: TINY_PNG}));
  await c.route('https://api.github.com/**', r => r.fulfill({status: 200, headers: {'Access-Control-Allow-Origin': '*'}, contentType: 'application/json', body: '[]'}));
  await c.route(SITE_ORIGIN + '/**', r => {
    const u = new URL(r.request().url());
    const m = /^\/(media\/[0-9a-f]{64}\.[a-z0-9]+)$/.exec(u.pathname);
    if(m && mediaFile(m[1])) return r.fulfill({status: 200, body: fs.readFileSync(mediaFile(m[1]))});
    return r.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: html});
  });
  await c.route(SITE_API + '/**', async r => {
    const q = r.request(), u = new URL(q.url());
    const cors = {'Access-Control-Allow-Origin': SITE_ORIGIN, 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
                  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'};
    const reply = (status, body) => r.fulfill({status, headers: cors, contentType: 'application/json', body: JSON.stringify(body)});
    if(q.method() === 'OPTIONS') return r.fulfill({status: 204, headers: cors});
    if(/^\/cloud\/(gdrive\/file\/pic[12]|mega\/file|yadisk\/thumb)$/.test(u.pathname)){ api.fileAsked++; return r.fulfill({status: 200, headers: {'Access-Control-Allow-Origin': '*'}, contentType: 'image/png', body: TINY_PNG}); }
    if(u.pathname === '/cloud/gdrive/connect'){
      api.asked.push('connect ' + u.searchParams.get('ticket'));
      return r.fulfill({status: 200, contentType: 'text/html', body:
        `<script>opener.postMessage({rizomaticaCloud:{cloud:'gdrive', grant:'the-grant'}}, ${JSON.stringify(SITE_ORIGIN)}); close();</script>`});
    }
    /* The Picker is the service's page in a frame over the chart:
       it answers its parent. */
    /* MEGA's own picker is the service's page too, signed in there
       with megajs; what it hands back is each file's public link. */
    /* …and it is handed its ticket by postMessage once it says it is
       ready, never in its address. */
    if(u.pathname === '/cloud/mega/picker'){
      api.asked.push('mega picker ' + (u.searchParams.get('ticket') || 'for ' + u.searchParams.get('origin')));
      return r.fulfill({status: 200, contentType: 'text/html', body:
        `<script>addEventListener('message', ev => { if(ev.origin !== ${JSON.stringify(SITE_ORIGIN)} || !ev.data.rizomaticaMegaTicket) return;
           fetch('open', {method: 'POST', body: JSON.stringify({ticket: ev.data.rizomaticaMegaTicket})}).catch(() => {}).then(() =>
           setTimeout(() => parent.postMessage({rizomaticaPicked:{cloud:'mega', files:[{link:'https://mega.nz/file/AbCdEfGh#${'k'.repeat(43)}', name:'Megatron.jpg'}]}}, ${JSON.stringify(SITE_ORIGIN)}), 300)); });
         parent.postMessage({rizomaticaMegaReady: true}, ${JSON.stringify(SITE_ORIGIN)});</script>`});
    }
    if(u.pathname === '/cloud/mega/open'){
      api.asked.push('mega open ' + JSON.parse(q.postData() || '{}').ticket);
      return r.fulfill({status: 200, contentType: 'application/json', body: '{"mg":null}'});
    }
    if(u.pathname === '/cloud/gdrive/picker'){
      api.asked.push('picker ' + u.searchParams.get('ticket'));
      return r.fulfill({status: 200, contentType: 'text/html', body:
        `<script>setTimeout(() => (parent !== window ? parent : opener).postMessage({rizomaticaPicked:{cloud:'gdrive', files:[{id:'pic2', name:'Bumblebee.png'}]}}, ${JSON.stringify(SITE_ORIGIN)}), 300);</script>`});
    }
    if(q.headers()['authorization'] !== 'Bearer good-session') return reply(401, {error: 'not signed in.'});
    api.asked.push(u.pathname + ' ' + (q.postData() || ''));
    if(u.pathname === '/cloud/gdrive/picker-ticket') return reply(200, {ticket: 'ptk'});
    if(u.pathname === '/cloud/mega/picker-ticket') return reply(200, {ticket: 'mtk'});
    if(u.pathname === '/me') return reply(200, {owner: true, login: 'the-owner', sha: dataSha, media: true,
                                                clouds: {ready: ['gdrive', 'yadisk'], connected: api.connected, mega: true,
                                                         accounts: api.connected.length ? {gdrive: WHO} : {}}});
    if(u.pathname === '/cloud/gdrive/ticket') return reply(200, {ticket: 'tkt'});
    if(u.pathname === '/cloud/gdrive/attach'){
      if(JSON.parse(q.postData()).grant !== 'the-grant') return reply(400, {error: 'no'});
      api.connected = ['gdrive'];
      return reply(200, {connected: api.connected, accounts: {gdrive: WHO}, keep: 'sealed-keep'});
    }
    if(u.pathname === '/cloud/restore'){
      if(JSON.parse(q.postData()).keep !== 'sealed-keep') return reply(400, {error: 'no'});
      api.connected = ['gdrive'];
      return reply(200, {connected: api.connected, restored: ['gdrive'], lost: ['yadisk'], accounts: {gdrive: WHO}, keep: 'sealed-keep'});
    }
    if(u.pathname === '/cloud/gdrive/list'){
      const folder = JSON.parse(q.postData()).folder;
      return reply(200, {items: folder === 'fold1'
        ? [{id: 'pic1', name: 'Optimus.png', kind: 'image', mime: 'image/png', thumb: null}]
        : [{id: 'fold1', name: 'Pictures', kind: 'folder'}, {id: 'vid1', name: 'Clip.mp4', kind: 'video', mime: 'video/mp4', thumb: SITE_API + '/cloud/yadisk/thumb?t=v'}]});
    }
    if(u.pathname === '/cloud/gdrive/pick'){
      const id = JSON.parse(q.postData()).id;
      return reply(200, {src: SITE_API + '/cloud/gdrive/file/' + id + '?mark=m', name: id === 'pic2' ? 'Bumblebee.png' : 'Optimus.png', kind: 'image'});
    }
    if(u.pathname === '/cloud/mega/link'){
      if(JSON.parse(q.postData()).link !== 'https://mega.nz/file/AbCdEfGh#' + 'k'.repeat(43)) return reply(400, {error: 'not a link'});
      return reply(200, {src: SITE_API + '/cloud/mega/file?id=AbCdEfGh&key=' + 'k'.repeat(43) + '&mark=m', name: 'Megatron.jpg', kind: 'image'});
    }
    if(u.pathname === '/cloud/gdrive/forget'){ api.connected = []; return reply(200, {connected: [], accounts: {}}); }
    return reply(404, {error: 'not found'});
  });
  await c.addInitScript(([origin]) => {
    if(location.origin === origin) try{ localStorage.setItem('rizomatica.site.session', 'good-session'); }catch(e){}
  }, [SITE_ORIGIN]);
  const errs = [];
  const site = await c.newPage();
  site.on('pageerror', e => errs.push(e.message));
  site.on('console', m => { if(/Content Security Policy/i.test(m.text())) errs.push(m.text()); });
  /* Each drive as the row shows it: + signed in, x failed, - neither. */
  const rowOf = () => site.evaluate(() => [...document.querySelectorAll('#filesClouds .cloud-pair')].map(p => p.dataset.cloud +
    (p.querySelector('.cloud-state.ok') ? '+' : p.querySelector('.cloud-state.bad') ? 'x' : '-')).join());
  try{
    await site.goto(SITE_ORIGIN + '/', {waitUntil: 'load'});
    await site.waitForFunction(() => typeof rebuildChart === 'function' && !readOnlyView, null, {timeout: 8000});
    await site.click('#filesToggle');
    await wait(200);
    const before = await site.evaluate(() => ({
      marks: document.querySelectorAll('#filesClouds .cloud-btn svg').length,
      words: [...document.querySelectorAll('#filesClouds .cloud-btn')].map(b => b.textContent.trim()).join(''),
      states: document.querySelectorAll('#filesClouds .cloud-state').length
    }));
    before.row = await rowOf();
    await site.click('#filesClouds .cloud-btn[data-cloud="gdrive"]');
    await site.waitForFunction(() => document.getElementById('cloudModal').classList.contains('open') &&
                                      document.querySelectorAll('#cloudGrid .cloud-item').length === 2, null, {timeout: 8000});
    /* A preview is drawn in its cell (5.12: none ever was, because the
       picture was asked for lazily before it was in the page). */
    await site.waitForFunction(() => !!document.querySelector('#cloudGrid .cloud-item[data-kind="video"] .cloud-thumb img'), null, {timeout: 5000}).catch(() => {});
    const browsing = await site.evaluate(() => ({
      thumb: !!document.querySelector('#cloudGrid .cloud-item[data-kind="video"] .cloud-thumb img'),
      items: [...document.querySelectorAll('#cloudGrid .cloud-item')].map(c => c.dataset.kind + ':' + c.textContent.trim()).join(),
      inCard: !!document.querySelector('#cloudModal .cloud-modal-card > #cloudOverlay.open'),
      account: (document.querySelector('#cloudModal .cloud-account') || {}).textContent || '',
      head: !!document.querySelector('#cloudModal .cloud-switch') && !!document.querySelector('#cloudModal .cloud-signout'),
      up: document.getElementById('cloudUp').disabled,
      rings: document.querySelectorAll('#cloudGrid .cloud-ring').length,
      coming: (() => { const c = cloudItemCell({id: 'x', name: 'x.png', kind: 'image', thumb: 'https://x.invalid/t'});
                       return !!c.querySelector('.cloud-thumb.coming .cloud-ring[role="progressbar"]'); })(),
      ring: (() => { const r = cloudRing('cloud-ring'); const waits = r.classList.contains('wait'); r.at(0.5);
                     return {waits, fills: !r.classList.contains('wait') && r.getAttribute('aria-valuenow') === '50',
                             size: getComputedStyle(document.body.appendChild(r)).width, gone: (r.done(), !r.isConnected)}; })()
    }));
    browsing.row = await rowOf();
    await site.click('#cloudGrid .cloud-item[data-kind="folder"]');
    await site.waitForFunction(() => document.querySelector('#cloudGrid .cloud-item[data-id="pic1"]'), null, {timeout: 8000});
    const inFolder = await site.evaluate(() => ({path: [...document.querySelectorAll('#cloudPath .cloud-crumb')].map(b => b.textContent).join(' › '),
                                                 up: document.getElementById('cloudUp').disabled}));
    /* Picked as in MEGA's window: marked, then added from the foot. */
    await site.click('#cloudGrid .cloud-item[data-id="pic1"]');
    const marking = await site.evaluate(() => ({on: document.querySelector('#cloudGrid .cloud-item[data-id="pic1"]').classList.contains('picked'),
                                                add: !document.getElementById('cloudAdd').disabled, none: !MEDIA.some(m => /pic1\?/.test(m.src))}));
    await site.click('#cloudAdd');
    await site.waitForFunction(() => MEDIA.some(m => /\/cloud\/gdrive\/file\/pic1\?/.test(m.src)), null, {timeout: 8000});
    await wait(200);
    const firstStatus = await site.evaluate(() => document.getElementById('stickerStatus').textContent);
    await site.click('#filesClouds .cloud-btn[data-cloud="gdrive"]');
    await site.waitForFunction(() => document.querySelector('#cloudGrid .cloud-item[data-kind="folder"]'), null, {timeout: 8000});
    await site.click('#cloudGrid .cloud-item[data-kind="folder"]');
    await site.waitForFunction(() => document.querySelector('#cloudGrid .cloud-item[data-id="pic1"]'), null, {timeout: 8000});
    await site.click('#cloudGrid .cloud-item[data-id="pic1"]');
    await site.click('#cloudAdd');
    await wait(400);
    const picked = await site.evaluate(() => {
      const m = MEDIA.filter(x => /\/cloud\/gdrive\/file\/pic1\?/.test(x.src));
      const status = document.getElementById('stickerStatus').textContent;
      const cell = [...document.querySelectorAll('#filesGrid .file-cell')].find(x => x.querySelector('img') && /pic1\?/.test(x.querySelector('img').src));
      return {n: m.length, src: m[0] && m[0].src, kind: m[0] && m[0].kind, name: m[0] && m[0].name, status,
              mark: !!cell && !!cell.querySelector('.file-cloud[data-cloud="gdrive"] svg'),
              format: cell && cell.querySelector('.file-kind') ? cell.querySelector('.file-kind').textContent : '',
              modal: document.getElementById('cloudModal').classList.contains('open'),
              open: document.getElementById('stickerOverlay').classList.contains('open'),
              dirty: isDirty()};
    });
    await site.click('#filesClouds .cloud-btn[data-cloud="gdrive"]');
    await site.waitForFunction(() => document.getElementById('cloudModal').classList.contains('open'), null, {timeout: 8000});
    await site.click('#cloudModal .cloud-signout');
    await wait(300);
    await site.click('#filesToggle').catch(() => {});
    await wait(200);
    const after = await site.evaluate(() => ({kept: MEDIA.some(m => /\/cloud\/gdrive\/file\/pic1\?/.test(m.src)),
                                               keep: localStorage.getItem('rizomatica.site.clouds')}));
    after.row = await rowOf();
    /* With Google's Picker set up (/me's `picker`), the connected drive's
       button opens Google's window over the chart, in a frame, and what
       was picked there comes back to be shared like a file from them. */
    await site.evaluate(() => setCloudsFromService({ready: ['gdrive', 'yadisk'], connected: ['gdrive'], picker: ['gdrive'], mega: true,
                                                    accounts: {gdrive: {name: 'The Owner', email: 'owner@example.com', photo: null}}}));
    await site.click('#filesClouds .cloud-btn[data-cloud="gdrive"]');
    await site.waitForFunction(() => !!document.querySelector('#cloudModal.open iframe.cloud-frame'), null, {timeout: 8000});
    const framed = await site.evaluate(() => ({popups: 0, src: document.querySelector('#cloudModal iframe.cloud-frame').getAttribute('src')}));
    await site.waitForFunction(() => MEDIA.some(m => /\/cloud\/gdrive\/file\/pic2\?/.test(m.src)), null, {timeout: 8000});
    const viaPicker = await site.evaluate(() => ({
      name: (MEDIA.find(m => /pic2\?/.test(m.src)) || {}).name,
      modal: document.getElementById('cloudModal').classList.contains('open')
    }));
    /* MEGA, by a file's public link typed where its logo was. */
    await site.evaluate(() => openStickerLibrary());
    await site.click('#filesClouds .cloud-btn[data-cloud="mega"]');
    await site.fill('#filesClouds .cloud-link-field', 'https://mega.nz/file/AbCdEfGh#' + 'k'.repeat(43));
    await site.press('#filesClouds .cloud-link-field', 'Enter');
    await site.waitForFunction(() => MEDIA.some(m => /\/cloud\/mega\/file\?/.test(m.src)), null, {timeout: 8000});
    const mega = await site.evaluate(() => { const m = MEDIA.find(x => /\/cloud\/mega\/file\?/.test(x.src)); return {name: m.name, src: m.src, cloud: cloudOfSrc(m.src)}; });
    /* With the service offering MEGA's picker, its logo opens that over
       the chart, signed in or not, and a picked file comes in by its link. */
    await site.evaluate(() => { for(let i = MEDIA.length - 1; i >= 0; i--) if(/\/cloud\/mega\/file\?/.test(MEDIA[i].src)) MEDIA.splice(i, 1);
      setCloudsFromService({ready: ['gdrive', 'yadisk'], connected: ['gdrive'], picker: ['gdrive', 'mega'], mega: true,
                            accounts: {gdrive: {name: 'The Owner', email: 'owner@example.com', photo: null}}}); openStickerLibrary(); });
    await site.click('#filesClouds .cloud-btn[data-cloud="mega"]');
    await site.waitForFunction(() => !!document.querySelector('#cloudModal.open iframe.cloud-frame'), null, {timeout: 8000});
    const megaFramed = await site.evaluate(() => ({src: document.querySelector('#cloudModal iframe.cloud-frame').getAttribute('src'),
                                                   field: !!document.querySelector('#filesClouds .cloud-link-field')}));
    await site.waitForFunction(() => MEDIA.some(m => /\/cloud\/mega\/file\?/.test(m.src)), null, {timeout: 8000});
    const megaPicked = await site.evaluate(() => (MEDIA.find(x => /\/cloud\/mega\/file\?/.test(x.src)) || {}).name);
    /* Closed, MEGA's window is kept, hidden, so its previews go on coming,
       and opened again it is the same window. */
    await site.evaluate(() => setCloudsFromService({ready: ['gdrive', 'yadisk'], connected: ['gdrive', 'mega'], picker: ['gdrive', 'mega'], mega: true,
                            accounts: {gdrive: {name: 'The Owner', email: 'owner@example.com', photo: null}}}));
    /* A drive's previews are kept in this browser, the window closed or
       not, so the next look shows them at once. */
    const previewKept = await site.evaluate(async () => { closeCloudModal(); await new Promise(ok => setTimeout(ok, 300));
                                                          return (await cloudPreviewKept('gdrive:vid1:')) instanceof Blob; });
    const framesAsked = () => api.asked.filter(a => /^mega picker for /.test(a)).length;
    const askedBefore = framesAsked();
    await site.click('#filesClouds .cloud-btn[data-cloud="mega"]');
    await site.waitForFunction(() => !!document.querySelector('#cloudModal.open iframe.cloud-frame'), null, {timeout: 8000});
    await site.waitForFunction(() => !document.getElementById('cloudModal').classList.contains('open'), null, {timeout: 8000});
    const megaKeptAt = await site.evaluate(() => { const f = document.querySelector('#cloudModal iframe.cloud-frame'); window.__keptFrame = f;
                                                   return {there: !!f, hidden: !!f && !!f.closest('[hidden]')}; });
    await site.click('#filesClouds .cloud-btn[data-cloud="mega"]');
    await wait(300);
    const megaAgain = await site.evaluate(() => { const f = document.querySelector('#cloudModal.open iframe.cloud-frame');
                                                  return {same: !!f && f === window.__keptFrame, shown: !!f && !f.closest('[hidden]')}; });
    const megaReasked = framesAsked() - askedBefore;
    await site.evaluate(() => { closeCloudModal(); forgetCloud('mega'); });
    await wait(200);
    const megaLetGo = await site.evaluate(() => !document.querySelector('#cloudModal iframe.cloud-frame'));
    await site.evaluate(() => setCloudsFromService({ready: ['gdrive', 'yadisk'], connected: [], picker: [], mega: true}));
    const reader = await site.evaluate(async () => {
      setReaderPreview(true); await new Promise(ok => setTimeout(ok, 150));
      openStickerLibrary();
      const r = {hidden: document.getElementById('filesClouds').hidden};
      setReaderPreview(false); await new Promise(ok => setTimeout(ok, 150));
      return r;
    });
    /* Signed in again — a page opened afresh, a session with no drives:
       the drives kept in this browser come back without a window, and
       one that will not wears the cross. */
    api.connected = [];
    await site.evaluate(() => localStorage.setItem('rizomatica.site.clouds', 'sealed-keep'));
    await site.reload({waitUntil: 'load'});
    await site.waitForFunction(() => typeof rebuildChart === 'function' && !readOnlyView, null, {timeout: 8000});
    await site.click('#filesToggle');
    await site.waitForFunction(() => !!document.querySelector('#filesClouds .cloud-state.ok'), null, {timeout: 8000});
    const restored = {row: await rowOf(), asked: api.asked.some(a => /^\/cloud\/restore \{"keep":"sealed-keep"\}/.test(a))};
    check('on the site, the owner\'s My files offers each drive as its logo alone, with no mark before it has been connected',
          before.row === 'gdrive-,yadisk-,dropbox-,mega-' && before.marks === 4 && before.words === '' && before.states === 0, JSON.stringify(before));
    check('…connecting one is a popup on a ticket, its grant attached to the session, and the drive opens over the chart, to its top',
          api.asked.includes('connect tkt') && api.asked.some(a => /^\/cloud\/gdrive\/attach \{"grant":"the-grant"\}/.test(a)) &&
          browsing.items === 'folder:Pictures,video:Clip.mp4' && browsing.inCard && browsing.up && browsing.row === 'gdrive+,yadisk-,dropbox-,mega-',
          JSON.stringify({asked: api.asked, browsing}));
    check('…a file with a preview shows it in its cell', browsing.thumb);
    check('…with a ring in the cell while it comes, gone once it has, as MEGA\'s window shows',
          browsing.coming && browsing.rings === 0, JSON.stringify(browsing));
    check('…the ring as MEGA\'s works: grey and turning while it waits, filling as it comes, its size',
          browsing.ring.waits && browsing.ring.fills && browsing.ring.size === '30px' && browsing.ring.gone, JSON.stringify(browsing.ring));
    check('…with the account it is signed in to, and the ways to change it or sign out',
          /The Owner/.test(browsing.account) && /owner@example\.com/.test(browsing.account) && browsing.head, JSON.stringify(browsing));
    check('…a folder opens in the same window, and the way back up with it', inFolder.path === 'The top of the drive › Pictures' && !inFolder.up, JSON.stringify(inFolder));
    check('…a drive\'s previews are kept in this browser, to be shown at once next time', previewKept);
    check('…MEGA\'s window, closed, is kept hidden and goes on fetching, and opened again is the same window; let go of with MEGA',
          megaKeptAt.there && megaKeptAt.hidden && megaAgain.same && megaAgain.shown && megaReasked === 1 && megaLetGo,
          JSON.stringify({megaKeptAt, megaAgain, megaReasked, megaLetGo}));
    check('…a file is marked rather than added at once, and Add puts it in My files (as in MEGA\'s window)',
          marking.on && marking.add && marking.none && /Optimus/.test(firstStatus), JSON.stringify({marking, firstStatus}));
    check('…a picture picked is in My files once, at the service\'s address, with the drive\'s mark and its format, waiting for Save',
          picked.n === 1 && picked.src === SITE_API + '/cloud/gdrive/file/pic1?mark=m&fmt=png' && picked.kind === 'image' && picked.name === 'Optimus' &&
          picked.mark && picked.format === 'png' && picked.open && !picked.modal && picked.dirty && /already/.test(picked.status), JSON.stringify(picked));
    check('…a drive signed out of is offered to connect again, with no mark, and what came from it stays; the drives are kept for the next sign-in',
          after.row === 'gdrive-,yadisk-,dropbox-,mega-' && after.kept && after.keep === 'sealed-keep', JSON.stringify(after));
    check('…with Google\'s Picker, the drive opens Google\'s window over the chart on a ticket, and what is picked there is shared into My files',
          api.asked.some(a => /^\/cloud\/gdrive\/picker-ticket /.test(a)) && api.asked.includes('picker ptk') && /\/cloud\/gdrive\/picker\?ticket=ptk$/.test(framed.src) &&
          api.asked.some(a => /^\/cloud\/gdrive\/pick \{"id":"pic2"\}/.test(a)) && viaPicker.name === 'Bumblebee' && !viaPicker.modal,
          JSON.stringify({asked: api.asked, framed, viaPicker}));
    check('…MEGA\'s logo opens its own picker over the chart, handed its ticket by postMessage rather than in its address, and what is picked there comes in by its link',
          /\/cloud\/mega\/picker\?origin=/.test(megaFramed.src) && !/mtk/.test(megaFramed.src) && !megaFramed.field &&
          api.asked.includes('mega picker for ' + SITE_ORIGIN) && api.asked.includes('mega open mtk') && megaPicked === 'Megatron',
          JSON.stringify({megaFramed, megaPicked}));
    check('…a MEGA file is put in by its public link, at the service\'s address, with its format',
          mega.name === 'Megatron' && mega.cloud === 'mega' && /&fmt=jpg$/.test(mega.src), JSON.stringify(mega));
    check('…and a reader is offered no drive', reader.hidden, JSON.stringify(reader));
    check('signing in again brings the drives last connected back without a window, and marks the one that would not come',
          restored.asked && restored.row === 'gdrive+,yadiskx,dropbox-,mega-', JSON.stringify(restored));
    check('nothing the cloud drives do is refused by the site\'s own policy, or throws', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await c.close();
  }
  });

  /* A kind's line is shown as it will be
     written, its facts as chips carried along it and its fields' rows
     carried up and down, and the words between the facts typed where they
     stand. */
  await scenario("a kind's line, written where it is read, its fields carried by hand", async () => {
  const before = await page.evaluate(()=>{
    window.__mtKept = {kinds: SETTINGS.mediaTypes, nodes: workingNodes.slice()};
    applyEdit(()=>{
      SETTINGS.mediaTypes = [{id:'mtfilm', name:'Film', fields:[{id:'f1',label:'Studio'},{id:'f2',label:'Director'},{id:'f3',label:'Year'}]}];
      workingNodes.push(['mt_c','Beast Wars',null,null,null,null,{pos:[96000,96000], bioCard:true, mediaType:'mtfilm',
                         mediaData:{f1:'Mainframe', f2:'Ian Pearson', f3:'1996'}}]);
    });
    rebuildChart(); mediaKindsOpen().add('mtfilm'); buildMediaTab();
    setSideTab(document.getElementById('mediaPanel'), true);
    return mediaLineOf(nodes.get('mt_c'));
  });
  const at = (sel)=> page.evaluate(s=>{ const e = document.querySelector(s); e.scrollIntoView({block:'center'});
                                         const r = e.getBoundingClientRect(); return {x:r.x + r.width/2, y:r.y + r.height/2}; }, sel);
  const still = (sel)=> page.evaluate(s=>{ const r = document.querySelector(s).getBoundingClientRect(); return {x:r.x + r.width/2, y:r.y + r.height/2}; }, sel);
  // A row carried above another.
  const a = await at('.media-field[data-field="f3"] .media-field-label'), b = await still('.media-field[data-field="f1"]');
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(a.x, a.y - 6, {steps:2}); await page.mouse.move(b.x, b.y - 4, {steps:5}); await page.mouse.up();
  await wait(150);
  const rows = await page.evaluate(()=> ({order: mediaTypesOf()[0].fields.map(f=> f.id).join(),
    chips: [...document.querySelectorAll('.media-line .media-chip')].map(c=> c.dataset.field).join(),
    line: mediaLineOf(nodes.get('mt_c'))}));
  // The words between the first two facts typed over.
  const j = await at('.media-join[data-at="1"]');
  await page.mouse.click(j.x, j.y); await page.keyboard.press('End');
  await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace');
  await page.keyboard.type(' ('); await page.keyboard.press('Enter');
  await wait(100);
  const j3 = await at('.media-join[data-at="3"]');
  await page.mouse.click(j3.x, j3.y); await page.keyboard.type(')'); await page.keyboard.press('Enter');
  await wait(100);
  // A chip carried to the front of the line.
  const c = await at('.media-chip[data-field="f2"]'), c0 = await still('.media-line .media-chip');
  await page.mouse.move(c.x, c.y); await page.mouse.down();
  await page.mouse.move(c.x - 6, c.y, {steps:2}); await page.mouse.move(c0.x - c0.x % 1 - 4, c0.y, {steps:5}); await page.mouse.up();
  await wait(150);
  const r = await page.evaluate(()=>{
    const out = {};
    const k = mediaTypesOf()[0];
    out.order = k.fields.map(f=> f.id).join();
    out.joins = k.joins;
    out.line = mediaLineOf(nodes.get('mt_c'));
    out.preview = [...document.querySelectorAll('.media-line > *')].map(e=> e.textContent).join('|');
    // A fact not given goes with the words before it, the first one's with those after.
    out.gaps = [mediaLineFor(k, {f1:'Mainframe', f3:'1996'}), mediaLineFor(k, {f3:'1996'}), mediaLineFor(k, {})];
    // A field added and one taken out keep the words round the line.
    const t = JSON.parse(JSON.stringify(k));
    addMediaField(t, 'f4'); out.added = t.joins.slice();
    dropMediaField(t, 'f4'); out.dropped = t.joins.slice();
    dropMediaField(t, t.fields[0].id); out.dropFirst = t.joins.slice();
    out.schema = cleanMediaTypes([{id:'x', fields:[{id:'f1',label:'A'}], joins:['', '']}])[0].joins === undefined;
    applyEdit(()=>{ SETTINGS.mediaTypes = window.__mtKept.kinds; if(SETTINGS.mediaTypes === undefined) delete SETTINGS.mediaTypes;
                    workingNodes.length = 0; window.__mtKept.nodes.forEach(x=> workingNodes.push(x)); });
    setSideTab(document.getElementById('mediaPanel'), false);
    rebuildChart(); buildMediaTab();
    return out;
  });
  eq('a kind writes its facts in order, a comma between', before, 'Mainframe, Ian Pearson, 1996');
  check('a field\'s row carried above another changes the order, and the line\'s chips with it',
        rows.order === 'f3,f1,f2' && rows.chips === 'f3,f1,f2' && rows.line === '1996, Mainframe, Ian Pearson', JSON.stringify(rows));
  check('a chip carried along the line moves its field; the words between stay where they were typed',
        r.order === 'f2,f3,f1' && JSON.stringify(r.joins) === JSON.stringify(['', ' (', ', ', ')']) &&
        r.line === 'Ian Pearson (1996, Mainframe)', JSON.stringify([r.order, r.joins, r.line]));
  eq('…and the preview reads as the line does', r.preview, '|Director| (|Year|, |Studio|)');
  check('a fact not given takes the words before it with it, or the first one those after it',
        JSON.stringify(r.gaps) === JSON.stringify(['1996, Mainframe)', '1996)', '']), JSON.stringify(r.gaps));
  check('a field added goes in after a comma, before the words that end the line; one taken out takes its words',
        JSON.stringify(r.added) === JSON.stringify(['', ' (', ', ', ', ', ')']) &&
        JSON.stringify(r.dropped) === JSON.stringify(['', ' (', ', ', ')']) &&
        JSON.stringify(r.dropFirst) === JSON.stringify(['', ', ', ')']), JSON.stringify([r.added, r.dropped, r.dropFirst]));
  check('words that only say what the commas say are not kept in the file', r.schema);
  });

  await scenario("a cloud file's format from its type, a picture opened to look at, a clip from YouTube, a connector's weight, a heavier wavy and double border, a character's card heavier as a whole, a wavy link, every link that leads to one shown about it, a link's own mark, the caret on the words, a character's language tabs, a file taken out of My files, the keys of open panels lit, a port's catch, a whole sum lit", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

      /* 1: a cloud file's format, when its address says nothing, from
         the type the drive gives. */
      out.fmt = [formatOfMime('image/png'), formatOfMime('image/jpeg'), formatOfMime('video/quicktime'), formatOfMime('')];

      /* 2: a picture opened by a double click, over the page; a sticker
         is not; a clip from YouTube is that site's player, and a frame
         from anywhere else is not let in. */
      applyEdit(()=>{ workingNodes.push(['v5p', 'Pic', null, null, null, 'image', {pos: [9000, 9000], image: PIC}]); });
      await wait(60);
      { const img = document.querySelector('.node[data-id="v5p"] image');
        img.dispatchEvent(new MouseEvent('dblclick', {bubbles: true, cancelable: true}));
        await wait(30);
        out.viewerOpen = !mediaViewer.hidden && !!mediaViewer.querySelector('.media-viewer-stage img');
        out.viewerSrc = (mediaViewer.querySelector('.media-viewer-stage img') || {}).src === PIC;
        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
        await wait(20);
        out.viewerShut = mediaViewer.hidden; }
      out.yt = videoEmbedOf('https://youtu.be/dQw4w9WgXcQ?t=5');
      out.notClip = videoEmbedOf('https://example.com/watch?v=dQw4w9WgXcQ');
      out.foreignFrame = sanitizeMedia([{key: 'f', kind: 'embed', src: 'https://evil.example/embed/x'}]).length;
      out.ownFrame = sanitizeMedia([{key: 'y', kind: 'embed', src: out.yt.src}]).length;
      MEDIA.push({key: 'v5yt', name: 'YouTube', kind: 'embed', src: out.yt.src}); rebuildMediaMap();
      out.frameHtml = /<iframe src="https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ"/.test(mediaFigureHtml('v5yt'));
      MEDIA.splice(MEDIA.findIndex(m=> m.key === 'v5yt'), 1); rebuildMediaMap();

      /* 3: a connector's weight scales its line; a double border's band
         and a wavy one's line grow with the entry's weight; a character's
         card takes the weight with its portrait. */
      applyEdit(()=>{
        workingNodes.push(['v5a', 'A', null, null, null, null, {pos: [9000, 9300]}]);
        workingNodes.push(['v5b', 'B', 'v5a', null, null, null, {pos: [9000, 9500]}]);
        EDGE_STYLES.push({from: 'v5a', to: 'v5b', weight: 2});
      });
      await wait(60);
      { const path = document.querySelector('path.edge.struct[data-from="v5a"][data-to="v5b"]') || document.querySelector('path.edge[data-from="v5a"][data-to="v5b"]:not(.edge-hit)');
        out.edgeW = path ? getComputedStyle(path).strokeWidth : null; }
      out.edgeStyleW = edgeStyleFor('v5a', 'v5b').weight;
      out.dbl = [dblBandOf({borderW: NODE_BORDER_W}), dblBandOf({borderW: NODE_BORDER_W * 2})];
      out.wavyW = borderWOf({border: 'wavy', borderW: NODE_BORDER_W * 2}) === NODE_BORDER_W * 2;
      applyEdit(()=>{ workingNodes.push(['v5c', 'Char', null, null, null, 'ellipse', {pos: [9400, 9000], bioCard: true, borderW: NODE_BORDER_W * 2}]); });
      await wait(60);
      openBioCard('v5c', true); await wait(60);
      { const card = document.querySelector('.bio-card-g rect');
        out.cardW = card ? parseFloat(getComputedStyle(card).strokeWidth) : null; }
      closeBioCard();

      /* 4: a link can be wavy, wears a mark of its own, and every link that
         leads to it is shown about it, each to be pressed. */
      applyEdit(()=>{
        workingNodes.push(['v5h', 'Hub', null, null, null, null, {pos: [9800, 9000]}]);
        workingNodes.push(['v5L', '', 'v5h', null, null, 'link', {pos: [9800, 9150], linkMark: 'B2', border: 'wavy'}]);
        workingNodes.push(['v5x', 'Far X', null, null, null, null, {pos: [10200, 9000]}]);
        workingNodes.push(['v5lx', '', 'v5x', null, null, 'link', {pos: [10200, 9150], link: 'v5L'}]);
        workingNodes.push(['v5y', 'Far Y', null, null, null, null, {pos: [10500, 9000]}]);
        workingNodes.push(['v5ly', '', 'v5y', null, null, 'link', {pos: [10500, 9150], link: 'v5L'}]);
      });
      await wait(80);
      out.linkWavy = isWavyPortrait(nodes.get('v5L'));
      out.mark = (document.querySelector('.node[data-id="v5L"] .link-node-mark') || {}).textContent;
      out.shown = linkShownTargets(nodes.get('v5L')).map(q=> q.id).sort();
      showLinkPreview('v5L'); await wait(30);
      out.previews = linkPreviewLayer.querySelectorAll('.link-preview.pickable').length;
      { const ps = [...linkPreviewLayer.querySelectorAll('.link-preview.pickable')].map(p=> p.getBoundingClientRect());
        out.apart = ps.length === 2 && !(ps[0].left < ps[1].right && ps[1].left < ps[0].right && ps[0].top < ps[1].bottom && ps[1].top < ps[0].bottom); }
      showLinkPreview(null); await wait(500);

      /* Follow-up 3: a character's card carries its language tabs, and a
         tab chosen is the text the card shows. */
      applyEdit(()=>{ workingNodes.push(['v5t', 'Base', null, null, null, 'ellipse', {pos: [9400, 9600], bioCard: true, multiLang: true,
        langTabs: [{tag: 'JP', text: 'Nihongo'}, {tag: 'RU', text: 'Russkiy'}]}]); });
      await wait(60);
      openBioCard('v5t', true); await wait(60);
      { const chips = [...document.querySelectorAll('.bio-card-g[data-id="v5t"] .lang-chip')];
        out.chips = chips.length;
        const ru = chips[chips.length - 1];  // JP and RU are drawn as their flags
        if(ru) ru.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        await wait(60);
        out.cardText = (document.querySelector('.bio-card-g[data-id="v5t"]') || {}).textContent || ''; }
      closeBioCard();

      /* Follow-up 1: the caret is on the words, not a toolbar row below. */
      { openNodeEditor('v5a'); await wait(80);
        const ed = document.getElementById('nodeEditor');
        const field = ed && ed.querySelector('[contenteditable="true"]');
        const box = document.querySelector('.node[data-id="v5a"]').getBoundingClientRect();
        const f = field ? field.getBoundingClientRect() : null;
        out.caretOnWords = !!f && f.top >= box.top - 4 && f.top <= box.top + box.height / 2;
        closeNodeEditor(true); await wait(30); }

      /* 6, 7: a file is taken out of the chart from My files, as one step;
         an open panel's key is lit. */
      document.getElementById('filesToggle').click(); await wait(80);
      out.filesLit = document.getElementById('filesToggle').classList.contains('active');
      { const f = chartFiles().find(x=> x.src === PIC);
        out.removable = !!f && chartFileRemovable(f);
        removeChartFile(f); await wait(40);
        out.removed = !workingEntry('v5p').entry[6].image;
        undoLastEdit(); await wait(40);
        out.back = workingEntry('v5p').entry[6].image === PIC; }
      document.getElementById('filesToggle').click(); await wait(80);
      out.filesUnlit = !document.getElementById('filesToggle').classList.contains('active');
      document.getElementById('aboutToggle').click(); await wait(80);
      out.aboutLit = document.getElementById('aboutToggle').classList.contains('active');
      aboutOverlay.classList.remove('open'); await wait(80);

      /* 9: a port has a round catch of its own, over the corner grips. */
      applyEdit(()=>{ workingNodes.push(['v5q', 'Ports', null, null, null, null, {pos: [9800, 9600], ports: {top: 2}, size: [120, 60]}]); });
      await wait(60);
      nodeControlsOn('v5q');
      out.catches = [...document.querySelectorAll('.node[data-id="v5q"] .port-catch circle')].map(c=> +c.getAttribute('r'));

      /* 11: one number of a sum lights the whole sum. */
      applyEdit(()=>{
        workingNodes.push(['v5m1', '1', null, null, null, null, {pos: [10200, 9600], math: 'number'}]);
        workingNodes.push(['v5m2', '2', null, null, null, null, {pos: [10360, 9600], math: 'number'}]);
        workingNodes.push(['v5ms', '', ['v5m1', 'v5m2'], null, null, null, {pos: [10280, 9440], math: 'result', merge: true}]);
      });
      await wait(60);
      selectNode('v5m1'); paintMultiSelection(); await wait(40);
      out.sumLit = ['v5m2', 'v5ms'].every(id=> document.querySelector(`.node[data-id="${id}"]`).classList.contains('math-fellow'));
      deselect(); await wait(20);
      out.sumUnlit = !document.querySelector('.node.math-fellow');
      return out;
    });
    check('a cloud file\'s format is read from the type its drive gives',
          JSON.stringify(r.fmt) === JSON.stringify(['png', 'jpg', 'mov', null]) || JSON.stringify(r.fmt) === JSON.stringify(['png', 'jpg', 'mov', '']), JSON.stringify(r.fmt));
    check('a double click opens a picture over the page, and Esc puts it away', r.viewerOpen && r.viewerSrc && r.viewerShut,
          JSON.stringify([r.viewerOpen, r.viewerSrc, r.viewerShut]));
    check('a YouTube link is put in as its player, and a frame from anywhere else is not',
          !!r.yt && r.yt.src === 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' && !r.notClip && r.foreignFrame === 0 && r.ownFrame === 1 && r.frameHtml,
          JSON.stringify([r.yt, r.notClip, r.foreignFrame, r.ownFrame, r.frameHtml]));
    check('a connector\'s weight scales its line', r.edgeStyleW === 2 && parseFloat(r.edgeW) >= 2.4, JSON.stringify([r.edgeStyleW, r.edgeW]));
    check('a double border\'s band and a wavy one\'s line grow with its weight', r.dbl[1] > r.dbl[0] && r.wavyW, JSON.stringify([r.dbl, r.wavyW]));
    check('a character\'s card is as heavy as its portrait', r.cardW > 1.5, String(r.cardW));
    check('a link can be wavy and wear a mark of its own', r.linkWavy && r.mark === 'B2', JSON.stringify([r.linkWavy, r.mark]));
    check('every link that leads to a link is shown about it, apart, each to be pressed',
          JSON.stringify(r.shown) === '["v5x","v5y"]' || (r.shown.includes('v5x') && r.shown.includes('v5y')), JSON.stringify(r.shown));
    check('…as previews of their own', r.previews === 2 && r.apart, JSON.stringify([r.previews, r.apart]));
    check('a character\'s card carries its language tabs and shows the one chosen', r.chips >= 2 && /Russkiy/.test(r.cardText),
          JSON.stringify([r.chips, r.cardText.slice(0, 80)]));
    check('writing in an entry, the field is on its words', r.caretOnWords);
    check('a file is taken out of the chart from My files, as one step undone', r.removable && r.removed && r.back,
          JSON.stringify([r.removable, r.removed, r.back]));
    check('the keys of My files and About are lit while they are open', r.filesLit && r.filesUnlit && r.aboutLit,
          JSON.stringify([r.filesLit, r.filesUnlit, r.aboutLit]));
    check('each port has a round catch of its own', r.catches.length === 2 && r.catches.every(x=> x === 6), JSON.stringify(r.catches));
    check('one number of a sum lights the whole sum, and only while picked', r.sumLit && r.sumUnlit, JSON.stringify([r.sumLit, r.sumUnlit]));
  });

  /* A clip from a drive, played through the write service as a reader's
     browser meets it. The service is the real one (worker/, run
     here in Node), answering for a MEGA file that is made here as
     MEGA makes one: the bytes AES-CTR with the link's key. Only MEGA is
     stood in for. Safari asks for bytes=0-1 first and plays nothing that
     is not answered as a part, which is why CI runs this in WebKit too. */
  await scenario("a clip from a drive plays through the service, a part at a time", async () => {
    const w = (await import(path.join(ROOT, 'worker', 'node.mjs'))).default;
    const ENV = {GITHUB_CLIENT_ID: 'Iv1.test', GITHUB_CLIENT_SECRET: 'secret', SESSION_SECRET: 'a-test-secret-that-is-long-enough-to-count',
                 REPO: 'owner/site', BRANCH: 'main', OWNERS: 'TheOwner', ALLOWED_ORIGINS: 'https://owner.example'};
    const clip = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'media', '5b2e3018fbe6bfb245c2e754db873d000967b645435fa4a0a3d4d249fe76d3fc.webm'));
    const k = crypto.getRandomValues(new Uint8Array(32));
    const aes = k.slice(0, 16).map((b, i) => b ^ k[i + 16]);
    const ctr = new Uint8Array(16); ctr.set(k.subarray(16, 24));
    const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const raw = new TextEncoder().encode('MEGA' + JSON.stringify({n: 'Clip.webm'}));
    const padded = new Uint8Array(Math.ceil(raw.length / 16) * 16); padded.set(raw);
    const cbc = await crypto.subtle.importKey('raw', aes, 'AES-CBC', false, ['encrypt']);
    const at = b64u(new Uint8Array(await crypto.subtle.encrypt({name: 'AES-CBC', iv: new Uint8Array(16)}, cbc, padded)).subarray(0, padded.length));
    const ck = await crypto.subtle.importKey('raw', aes, 'AES-CTR', false, ['encrypt']);
    const sealed = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-CTR', counter: ctr, length: 64}, ck, clip));
    const id = 'ClipWebm', key = b64u(k);
    const src = 'https://drive-service.test/cloud/mega/file?id=' + id + '&key=' + key + '&mark=' + await w.fileMark(ENV, 'mega', id + '!' + key);
    const asked = [];
    const nodeFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const u = new URL(typeof input === 'string' ? input : input.url);
      if(u.host === 'g.api.mega.co.nz') return new Response(JSON.stringify([{s: sealed.length, at, g: 'https://gfs.mega.test/dl/' + id}]));
      if(u.host === 'gfs.mega.test'){
        const m = /\/(\d+)-(\d+)$/.exec(u.pathname);
        return new Response(m ? sealed.slice(Number(m[1]), Number(m[2]) + 1) : sealed);
      }
      return nodeFetch(input, init);
    };
    try{
      await page.route('https://drive-service.test/**', async r => {
        const range = r.request().headers()['range'] || '';
        // Asked for by this page, as the site's own: the service answers no other.
        const from = r.request().headers()['referer'] || '';
        const res = await w.default.fetch(new Request(r.request().url(), {headers: Object.assign(range ? {Range: range} : {}, from ? {Referer: from} : {})}),
                                          {...ENV, ALLOWED_ORIGINS: ENV.ALLOWED_ORIGINS + ',' + new URL(page.url()).origin});
        asked.push((range || 'whole') + ' ' + res.status);
        const headers = {};
        res.headers.forEach((v, n) => { headers[n] = v; });
        await r.fulfill({status: res.status, headers, body: Buffer.from(await res.arrayBuffer())});
      });
      const r = await page.evaluate(async src => {
        const v = document.createElement('video');
        v.muted = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
        document.body.appendChild(v);
        const ready = new Promise(ok => {
          v.addEventListener('loadeddata', () => ok('loaded'));
          v.addEventListener('error', () => ok('error ' + (v.error && v.error.code)));
          setTimeout(() => ok('timeout'), 8000);
        });
        v.src = src;
        const how = await ready;
        const out = {how, state: v.readyState, w: v.videoWidth};
        v.remove();
        return out;
      }, src);
      check('a clip on a drive is drawn by the reader\'s browser from the service\'s answers',
            r.how === 'loaded' && r.state >= 2 && r.w === 640, JSON.stringify({r, asked}));
      /* Chromium asks a clip for parts. WebKit under Playwright's routing
         hands the route no Range and takes the whole, as CI showed:
         there it is asked that every answer was a whole one, and that the
         service answers a Range with its part is tests/worker.js's. */
      check('…which it asked for by parts, and was answered as parts', asked.length > 0 &&
            (ENGINE === 'webkit' ? asked.every(a => /^(bytes=\d*-\d* 206|whole 200)$/.test(a)) : asked.every(a => /^bytes=\d*-\d* 206$/.test(a))),
            JSON.stringify(asked));
    } finally {
      globalThis.fetch = nodeFetch;
    }
  });

  /* The owner's choice ("Копия + оригинал"): a picture from a
     drive is kept on the chart as a lighter copy, the drive's file beside
     it as the original the window shows; MEGA's big one is read in parts;
     a picture that moves is kept as it is; a clip keeps its first frame.
     The drive is stood in for at the service's address. */
  await scenario("a picture from a drive is kept lighter, with its original, and a clip with its first frame", async () => {
    const API = await page.evaluate(() => SITE_API.replace(/\/+$/, ''));
    const big = Buffer.from(await page.evaluate(async () => {
      const cv = document.createElement('canvas');
      cv.width = 3000; cv.height = 1500;
      const g = cv.getContext('2d');
      for(let i = 0; i < 60; i++){ g.fillStyle = `hsl(${i * 6} 70% 50%)`; g.fillRect(i * 50, (i * 37) % 1200, 50, 300); }
      // Some noise, so the file is several of the parts it is answered in.
      const noise = g.createImageData(300, 300);
      for(let i = 0; i < noise.data.length; i++) noise.data[i] = (i % 4 === 3) ? 255 : Math.random() * 256;
      g.putImageData(noise, 100, 100);
      const b = new Uint8Array(await (await new Promise(ok => cv.toBlob(ok, 'image/png'))).arrayBuffer());
      let bin = '';
      for(let i = 0; i < b.length; i += 8192) bin += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
      return btoa(bin);
    }), 'base64');
    const gif = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'media', 'a5208888ed7067e168b47c062f4f7d8a49151f25e0d90621c786b7f5d4cdd4dd.gif'));
    const clip = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'media', '5b2e3018fbe6bfb245c2e754db873d000967b645435fa4a0a3d4d249fe76d3fc.webm'));
    const asked = [];
    /* Broken00 is answered 502 on purpose, below, and Chromium writes a
       failed fetch to the console: it is this scenario's own answer, not
       an error of the page's. It reached the console in some orders of
       the suite and not others, so it is taken out by what it is. */
    const errorsBefore = errors.length;
    await page.route(API + '/cloud/**', async r => {
      const u = new URL(r.request().url());
      const range = r.request().headers()['range'] || '';
      const id = u.searchParams.get('id') || u.pathname.split('/').pop();
      asked.push(id + ' ' + (range || 'whole'));
      const open = {'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length', 'Accept-Ranges': 'bytes'};
      if(id === 'Broken00') return r.fulfill({status: 502, headers: open, body: ''});
      const body = id === 'BigPic00' ? big : id === 'moves' ? gif : clip;
      const type = id === 'BigPic00' ? 'image/png' : id === 'moves' ? 'image/gif' : 'video/webm';
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if(!m){
        // MEGA answers a big file only in parts, as the service does.
        if(id === 'BigPic00') return r.fulfill({status: 404, headers: open, body: ''});
        return r.fulfill({status: 200, headers: Object.assign({'Content-Type': type}, open), body});
      }
      const from = m[1] === '' ? body.length - Number(m[2]) : Number(m[1]);
      // An answer shorter than asked, as the service's may be: the page asks on from where it ends.
      const to = Math.min(body.length - 1, m[2] === '' || m[1] === '' ? body.length - 1 : Number(m[2]), id === 'BigPic00' ? from + 65535 : Infinity);
      return r.fulfill({status: 206, headers: Object.assign({'Content-Type': type, 'Content-Range': `bytes ${from}-${to}/${body.length}`}, open),
                        body: body.subarray(from, to + 1)});
    });
    const r = await page.evaluate(async API => {
      const out = {};
      const megaSrc = API + '/cloud/mega/file?id=BigPic00&key=' + 'k'.repeat(43) + '&mark=m';
      out.big = await addCloudMedia({src: megaSrc, name: 'Big.png', kind: 'image', size: 5 * 1024 * 1024}, {});
      const rec = MEDIA.find(m => m.name === 'Big');
      out.copyType = rec && rec.src.slice(0, 15);
      out.original = rec && rec.original;
      out.side = rec && await new Promise(ok => { const i = new Image(); i.onload = () => ok(Math.max(i.naturalWidth, i.naturalHeight)); i.onerror = () => ok(0); i.src = rec.src; });
      out.again = (await addCloudMedia({src: megaSrc, name: 'Big.png', kind: 'image', size: 5 * 1024 * 1024}, {})).msg;
      out.broken = await addCloudMedia({src: API + '/cloud/mega/file?id=Broken00&key=' + 'k'.repeat(43) + '&mark=m', name: 'Broken.png', kind: 'image', size: 5 * 1024 * 1024}, {});
      out.brokenKept = MEDIA.some(m => m.name === 'Broken');
      await addCloudMedia({src: API + '/cloud/gdrive/file/moves?mark=m', name: 'Moves.gif', kind: 'image'}, {});
      const moving = MEDIA.find(m => m.name === 'Moves');
      out.moving = moving && /\/cloud\/gdrive\/file\/moves\?/.test(moving.src) && !moving.original;
      await addCloudMedia({src: API + '/cloud/gdrive/file/clip?mark=m', name: 'Clip.webm', kind: 'video'}, {});
      const clipRec = MEDIA.find(m => m.name === 'Clip');
      out.clip = clipRec && /\/cloud\/gdrive\/file\/clip\?/.test(clipRec.src) && /^data:image\//.test(clipRec.poster || '');
      out.kept = sanitizeMedia(MEDIA).filter(m => m.original || m.poster).map(m => m.name).join();
      out.refused = sanitizeMedia([{key: 'a', kind: 'image', src: rec.src, original: 'javascript:alert(1)'},
                                   {key: 'b', kind: 'video', src: clipRec.src, poster: 'data:video/webm;base64,AAAA'}])
                      .every(m => !m.original && !m.poster);
      openStickerLibrary();
      await new Promise(ok => setTimeout(ok, 100));
      const cell = [...document.querySelectorAll('#filesGrid .file-cell')].find(c => c.querySelector('img') && c.querySelector('img').src === rec.src);
      out.mark = !!cell && !!cell.querySelector('.file-cloud[data-cloud="mega"]');
      openMediaViewer(rec);
      const shown = document.querySelector('.media-viewer-stage img');
      out.first = shown.src === rec.src;
      await new Promise(ok => { const t0 = Date.now(); (function look(){ if(/^blob:/.test(shown.src) || Date.now() - t0 > 8000) ok(); else setTimeout(look, 50); })(); });
      out.then = shown.src.slice(0, 5);
      out.full = shown.naturalWidth;
      closeMediaViewer();
      return out;
    }, API);
    for(let i = errors.length - 1; i >= errorsBefore; i--) if(/status of 502/.test(errors[i])) errors.splice(i, 1);
    const parts = asked.filter(a => /^BigPic00 bytes=/.test(a)).length;
    check('a picture from a drive is kept on the chart as a copy no longer than 2048 on its longer side, the drive\'s file beside it as its original',
          r.big.added && /^data:image\/webp/.test(r.copyType) && r.side === 2048 && /\/cloud\/mega\/file\?id=BigPic00.*&fmt=png$/.test(r.original || ''),
          JSON.stringify([r.big, r.copyType, r.side, r.original]));
    check('…MEGA\'s, which it gives whole to no one past 4 MB, read from it part by part', parts > 1 && !asked.includes('BigPic00 whole'), asked.join());
    check('…picked again, it is the one file still', /already/.test(r.again) && r.kept.split(',').filter(n => n === 'Big').length === 1, r.again);
    check('…one MEGA cannot give, and no copy could be made of, is not put in, and says so', r.broken.kind === 'err' && !r.brokenKept, JSON.stringify(r.broken));
    check('…a picture that moves is kept as it is', r.moving);
    check('…a clip keeps its first frame as the picture it shows before it plays', r.clip);
    check('…both kept through a chart\'s reading, and nothing else in their place', r.kept === 'Big,Clip' && r.refused, JSON.stringify([r.kept, r.refused]));
    check('…in My files it wears its drive\'s mark', r.mark);
    check('…and opened, it shows the copy at once and then the original, as big as it is', r.first && r.then === 'blob:' && r.full === 3000,
          JSON.stringify([r.first, r.then, r.full]));
  });

  await scenario("whose a file is — said under it, kept with it, and a reader keeps none of it", async () => {
    const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const out = await page.evaluate(async (PIC) => {
      applyEdit(() => {
        MEDIA.push({key: 'cover-c64', name: 'Cover', kind: 'image', src: PIC, holder: 'Ocean Software, Hasbro', basis: 'fair-use'});
        MEDIA.push({key: 'clip-x', name: 'Clip', kind: 'video', src: 'https://example.com/a.mp4', poster: PIC, basis: 'Shown by leave of its <author>.'});
      });
      rebuildMediaMap();
      const sent = JSON.parse(chartFileText()).media;
      const cover = sent.find(m => m.key === 'cover-c64') || {}, clip = sent.find(m => m.key === 'clip-x') || {};
      openMediaViewer({src: PIC, kind: 'image', name: 'Cover'});
      const box = document.querySelector('.media-viewer-rights');
      const link = box.querySelector('a');
      const shown = {hidden: box.hidden, text: box.textContent, href: link && link.href,
                     holderNoTranslate: box.querySelector('.media-rights-holder').getAttribute('translate') === 'no'};
      closeMediaViewer();
      openMediaViewer({src: 'https://example.com/a.mp4', kind: 'video', name: 'Clip'});
      const own = {text: box.textContent, link: !!box.querySelector('a'), html: box.innerHTML};
      const ownerVideo = document.querySelector('.media-viewer-stage video').getAttribute('controlslist');
      closeMediaViewer();
      // A reader on the site.
      readOnlyView = true;
      openMediaViewer({src: 'https://example.com/a.mp4', kind: 'video', name: 'Clip'});
      const v = document.querySelector('.media-viewer-stage video');
      const reader = {list: v.getAttribute('controlslist'), pip: v.disablePictureInPicture};
      closeMediaViewer();
      openMediaViewer({src: PIC, kind: 'image', name: 'Cover'});
      const img = document.querySelector('.media-viewer-stage img');
      const ev = new MouseEvent('contextmenu', {bubbles: true, cancelable: true});
      img.dispatchEvent(ev);
      reader.menuStopped = ev.defaultPrevented;
      closeMediaViewer();
      readOnlyView = false;
      return {cover, clip, shown, own, ownerVideo, reader};
    }, PIC);
    check('a file\'s holder and basis, and a clip\'s first frame, are in what Save sends',
          out.cover.holder === 'Ocean Software, Hasbro' && out.cover.basis === 'fair-use' && out.clip.poster === PIC &&
          out.clip.basis === 'Shown by leave of its <author>.', JSON.stringify([out.cover.holder, out.cover.basis, !!out.clip.poster, out.clip.basis]));
    check('opened, a file says whose it is and quotes the law with a link to it',
          !out.shown.hidden && /\u00a9 Ocean Software, Hasbro/.test(out.shown.text) && /17 U\.S\.C\. \u00a7 107/.test(out.shown.text) &&
          /law\.cornell\.edu/.test(out.shown.href) && out.shown.holderNoTranslate, JSON.stringify(out.shown));
    check('a basis in the owner\'s own words is said as written, as text, with no link',
          /Shown by leave of its <author>\./.test(out.own.text) && !out.own.link && !/<author>/.test(out.own.html), JSON.stringify(out.own));
    check('the owner\'s clip keeps its controls as they are', out.ownerVideo === null, String(out.ownerVideo));
    check('a reader\'s clip offers no download and no picture-in-picture, and a picture no menu with Save',
          out.reader.list === 'nodownload' && out.reader.pip === true && out.reader.menuStopped, JSON.stringify(out.reader));

    // The © in My files writes them, and gives an entry's own picture a record.
    const asked = await page.evaluate(async (PIC2) => {
      const f = {src: PIC2, kind: 'image', name: 'Its picture', owners: []};
      const done = askFileRights(f);
      const field = n => document.querySelector(`#askFields [data-name="${n}"]`);
      const options = Array.from(field('basis').options).map(o => o.value);
      field('holder').value = 'Hasbro';
      field('basis').value = 'quotation-jp';
      document.getElementById('askOk').click();
      await done;
      const rec = Object.assign({}, MEDIA.find(m => m.src === PIC2));
      const again = askFileRights(f);
      const kept = {holder: field('holder').value, basis: field('basis').value};
      field('holder').value = '';
      field('basis').value = '';
      field('own').value = '';
      document.getElementById('askOk').click();
      await again;
      const cleared = MEDIA.find(m => m.src === PIC2) || {};
      return {options, rec: {holder: rec.holder, basis: rec.basis, kind: rec.kind, key: rec.key}, kept,
              cleared: {holder: 'holder' in cleared, basis: 'basis' in cleared, there: !!cleared.src}};
    }, PIC.replace('ggg==', 'ggk='));
    check('the © asks for the holder and offers the grounds it can quote',
          ['', 'fair-use', 'quotation-jp', 'cc-by-4.0', 'cc-by-sa-4.0', 'cc0', 'public-domain'].every(k => asked.options.includes(k)), JSON.stringify(asked.options));
    check('and writes them on a record of the file, made for an entry\'s picture that had none',
          asked.rec.holder === 'Hasbro' && asked.rec.basis === 'quotation-jp' && asked.rec.kind === 'image' && !!asked.rec.key, JSON.stringify(asked.rec));
    check('asked again it shows what was said, and emptied it takes them away',
          asked.kept.holder === 'Hasbro' && asked.kept.basis === 'quotation-jp' && !asked.cleared.holder && !asked.cleared.basis && asked.cleared.there,
          JSON.stringify(asked));
  });

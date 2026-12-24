/* tests/scenarios/08-late-november.js — scenarios 151 to 183 of the suite.
 *
 * From 20.11 on: the page in another language, the field, the chart's own
 * fonts, the cloud drives, the field on an entry as the drawing, NSFW, the
 * arrow keys, hops, the lists of 22.11 and 23.11, the chart's own name.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */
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
      /* Flags (the owner's list of 21.11): the button wears the flag of
         the language spoken, English the American one — the emoji an
         entry's language tab wears, in the emoji face (22.11, evening). */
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
  await scenario("the owner's list of 20.11: a divider on the first line, a worn template that shows who wears it, a field of 2000 square, a parent's bead in the hand, a pencil and an eraser", async () => {
  const X = 230000, Y = 230000;
  await page.evaluate(([X, Y])=>{
    window.__k2011 = {nodes: workingNodes.map(x=> x.slice()), settings: JSON.parse(JSON.stringify(SETTINGS))};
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

  check('three dashes and Enter make a divider on the very first line too, a field emptied by hand included (20.11)',
        firstRule === '{{hr:solid}}\nbelow', JSON.stringify(firstRule));
  check('a worn template\'s × still answers: it says why it stays, and shows the nearest entry drawn with it, lit a moment (20.11)',
        worn.clickable && /can.t be taken out/.test(worn.msg) && worn.lit && worn.centred && worn.kept && worn.goes, JSON.stringify(worn));
  check('the field is laid in pages of 2000 by 2000 (20.11)', page2000);
  check('a parent carried swells the bead where its line meets the bar, and only while it is in the hand (20.11)',
        beadBefore === 0 && !!beadIn && beadIn.lands === 'q20_b' && /matrix\(1\.6/.test(beadIn.scale) && beadAfter === 0,
        JSON.stringify({beadBefore, beadIn, beadAfter}));
  check('the pencil writes over the chart, leaving the entry under it be, and the stroke is saved with the chart (20.11)',
        pen.n === 1 && pen.drawn === 1 && pen.entryStays && pen.onTop && pen.saved && pen.onField, JSON.stringify(pen));
  check('…the eraser takes the stroke it passes over, and either is undone as one edit',
        erased === 0 && undone.n === 1 && undone.drawn === 1, JSON.stringify({erased, undone}));
  check('…and a reader sees the strokes, holding neither tool', reader.sees === 1 && reader.noTools && reader.down, JSON.stringify(reader));
  } finally {
    await page.evaluate(()=>{
      if(inkTool) setInkTool(null);
      const k = window.__k2011;
      workingNodes = k.nodes;
      Object.keys(SETTINGS).forEach(x=> delete SETTINGS[x]); Object.assign(SETTINGS, k.settings);
      rebuildChart();
      delete window.__k2011;
      return true;
    });
  }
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
      // Asked about first (the list of 15.12, evening), and taken out on yes.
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
    /* The Picker is the service's page in a frame over the chart (4.12):
       it answers its parent. */
    /* MEGA's own picker (5.12) is the service's page too, signed in there
       with megajs; what it hands back is each file's public link. */
    /* …and it is handed its ticket by postMessage once it says it is
       ready, never in its address (8.12). */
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
    /* Picked as in MEGA's window (16.12): marked, then added from the foot. */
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
       and opened again it is the same window (the owner's list of 16.12). */
    await site.evaluate(() => setCloudsFromService({ready: ['gdrive', 'yadisk'], connected: ['gdrive', 'mega'], picker: ['gdrive', 'mega'], mega: true,
                            accounts: {gdrive: {name: 'The Owner', email: 'owner@example.com', photo: null}}}));
    /* A drive's previews are kept in this browser, the window closed or
       not, so the next look shows them at once (16.12). */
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
    check('…a file with a preview shows it in its cell (5.12)', browsing.thumb);
    check('…with a ring in the cell while it comes, gone once it has, as MEGA\'s window shows (15.12)',
          browsing.coming && browsing.rings === 0, JSON.stringify(browsing));
    check('…the ring as MEGA\'s works: grey and turning while it waits, filling as it comes, its size (16.12)',
          browsing.ring.waits && browsing.ring.fills && browsing.ring.size === '30px' && browsing.ring.gone, JSON.stringify(browsing.ring));
    check('…with the account it is signed in to, and the ways to change it or sign out',
          /The Owner/.test(browsing.account) && /owner@example\.com/.test(browsing.account) && browsing.head, JSON.stringify(browsing));
    check('…a folder opens in the same window, and the way back up with it', inFolder.path === 'The top of the drive › Pictures' && !inFolder.up, JSON.stringify(inFolder));
    check('…a drive\'s previews are kept in this browser, to be shown at once next time (16.12)', previewKept);
    check('…MEGA\'s window, closed, is kept hidden and goes on fetching, and opened again is the same window; let go of with MEGA (16.12)',
          megaKeptAt.there && megaKeptAt.hidden && megaAgain.same && megaAgain.shown && megaReasked === 1 && megaLetGo,
          JSON.stringify({megaKeptAt, megaAgain, megaReasked, megaLetGo}));
    check('…a file is marked rather than added at once, and Add puts it in My files (16.12, as in MEGA\'s window)',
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
    check('…MEGA\'s logo opens its own picker over the chart, handed its ticket by postMessage rather than in its address, and what is picked there comes in by its link (5.12, 8.12)',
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

  /* The owner's video of 21.11: what is typed into the field on an entry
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
           pixels have a check of their own (the owner's list of 22.11,
           evening). */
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
  check('…and a reading in an underlined run is not underlined in the field either (25.11)', !/underline/.test(r.ruled || ''), r.ruled);
  check('lines with a reading or a larger run stand as far apart as drawn', near(r.lines), JSON.stringify(r.lines));
  check('a reading over a larger word stands where the drawing puts it', near(r.larger), JSON.stringify(r.larger));
  check('bold, italic and a smaller run set where drawn', near(r.dressed), JSON.stringify(r.dressed));
  check('a connector\'s note, with a reading, in the field as drawn', near(r.note), JSON.stringify(r.note));
  });

  /* The owner's list of 21.11: a kind's line is shown as it will be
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

  /* The owner's list of 21.11: every + that adds something is the same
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

  await scenario("an entry tagged NSFW: veiled for a reader, a ghost for the author", async () => {
  /* The owner's word of 21.11. A reader sees the entry blurred under a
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
      // The echo and the weave stand in layers of their own (the owner, 22.11).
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

  await scenario("the arrow keys: a step of the grid, and a walk along the lines", async () => {
  /* Code 2 of 21.11, item 3. An arrow carries what is picked one step of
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

  await scenario("hops: where two lines cross, the level one arches over", async () => {
  /* Code 2 of 21.11, item 6, and the owner's word that the hops be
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
    /* The hop is in the line's own path (the owner's list of 22.11,
       night): no arch beside it, no hole cut in it. */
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
    /* A wavy line hops too (22.11, night), laid flat either side, and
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

  await scenario("the owner's list of 22.11: the toolbar in two rows, the hand tools, presets and scenarios", async () => {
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
      // One press, and the brush is put down (the owner's list of 22.11, evening).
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
      /* The card of 30.11: a way back for each colour and one for the face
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

  await scenario("the owner's list of 22.11, evening: fifths of the edge, figures in pages, two fingers over the pencil, a brush and a tag over an area, a field to the pixel", async () => {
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
      // Since 1.12 (evening) the + that brings a shape in is on My shapes' heading, not a tile.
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
         slide had begun, and a slide read as a cut (7.12). */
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
         goes on every entry picked (onto an entry since 1.12, evening). */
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
  /* Made smaller on 22.11, and larger again on a computer on 24.11: tiles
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

  await scenario("the owner's list of 22.11, night: a note on a curve, a veil that holds, a narrow list, a preset by its button, the history, the field's ground", async () => {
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
        /* …and past a move (the fourth review, 14.12): the file's first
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

  /* What the chart is called and what it is about are the chart's
     (settings.title, settings.description, settings.about), written in
     About and carried with it — not the platform's words in index.html and
     build.py, which every copy of the platform published as its own. */
  /* The owner's list of 23.11: scenarios that come back into view, see
     what covers them, set each other off and wait; bold and italic
     citations; a field spaced to the drawing's letters; the phone's
     status beside Save, and a toolbar that does not blank while the bar
     folds; the reader's book and the layers. */
  await scenario("the owner's list of 23.11: scenarios in sight, in chains and on timers, citations' face, the field's spacing, the phone's bar", async () => {
  const r = await page.evaluate(async ()=>{
    const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
    const was = workingNodes.map(x=> x.slice()), wasStyles = EDGE_STYLES.map(s=> Object.assign({}, s));
    const wasSettings = JSON.parse(JSON.stringify(SETTINGS)), wasRefs = REFS.slice();
    const wasView = {vx, vy, vs};
    const X = 9600, Y = 9600, out = {};
    const realRun = runScenario;
    const fired = {};
    try {
      applyEdit(()=>{
        ['ivA', 'ivC', 'ivD', 'ivE', 'ivF'].forEach((id, i)=>
          workingNodes.push([id, 'Entry ' + id, null, null, null, null, {pos:[X + i * 300, Y]}]));
        SETTINGS.scenarios = [
          {id: 'iv', when: {type: 'inView', node: 'ivA'}, then: [{do: 'anim', node: 'ivA', anim: 'glow'}]},
          {id: 'iv1', when: {type: 'inView', node: 'ivA'}, once: true, then: [{do: 'anim', node: 'ivA', anim: 'glow'}]},
          {id: 'c1', when: {type: 'press', node: 'ivC'}, then: [{do: 'anim', node: 'ivD', anim: 'shake'}]},
          {id: 'c2', when: {type: 'animEnd', node: 'ivD'}, then: [{do: 'hide', node: 'ivE', wait: 0.3}]},
          {id: 'c3', when: {type: 'hidden', node: 'ivE'}, then: [{do: 'show', node: 'ivF'}]},
          {id: 'st', when: {type: 'start'}, then: [{do: 'anim', node: 'ivC', anim: 'pulse'}]}
        ];
      });
      await wait(80);
      out.cleaned = JSON.stringify(cleanScenarios(SETTINGS.scenarios).map(s=> [s.when.type, !!s.once, s.then.map(a=> a.wait || 0).join()]));
      runScenario = function(s, d){ fired[s.id] = (fired[s.id] || 0) + 1; return realRun(s, d); };
      setReaderPreview(true); await wait(150);
      scenariosReset(); applyVisibility(); scenariosStart(); await wait(60);
      out.started = fired.st === 1 && document.querySelector('.node[data-id="ivC"]').classList.contains('scn-pulse');
      const n = nodes.get('ivA'), rect = svg.getBoundingClientRect();
      const look = async (sx, sy)=>{ vs = 1; vx = sx - n.x; vy = sy - n.y; applyTransform(); scenariosInView(); await wait(80); };
      await look(-4000, -4000);
      const away = fired.iv || 0;
      await look(rect.width / 2, rect.height / 2);
      const first = fired.iv || 0;
      await look(-4000, -4000);
      await look(rect.width / 2, rect.height / 2);
      out.inView = [away, first, fired.iv || 0, fired.iv1 || 0].join();
      /* Under the bar: on the screen, but not in sight. */
      await look(-4000, -4000);
      const bar = document.querySelector('.topbar').getBoundingClientRect();
      await look(rect.width / 2, bar.top + 2 - rect.top);
      out.underBar = (fired.iv || 0) === 2 && !entryInSight(n);
      await look(rect.width / 2, rect.height / 2);
      out.outFromUnder = fired.iv === 3;
      /* A chain: pressed → shakes → after it, and 0.3 s more, another
         goes → its going shows a third. */
      const heldF = ()=> scenarioHeld(nodes.get('ivF'));
      out.chainBefore = heldF() && !scenarioHeld(nodes.get('ivE'));
      scenariosPressed('ivC'); await wait(40);
      out.shook = document.querySelector('.node[data-id="ivD"]').classList.contains('scn-shake');
      await wait(650);
      out.waited = !scenarioHeld(nodes.get('ivE'));
      await wait(450);
      out.chained = scenarioHeld(nodes.get('ivE')) && !heldF();
      /* Reset stops what is still waiting. */
      scenariosReset(); applyVisibility();
      scenariosPressed('ivC'); scenariosReset(); applyVisibility(); await wait(1200);
      out.resetStops = !scenarioHeld(nodes.get('ivE'));
      setReaderPreview(false); await wait(150);
      runScenario = realRun;
      /* The studio offers the new triggers, the once and the seconds. */
      document.getElementById('studioToggle').click(); await wait(80);
      const trig = document.querySelector('#studioList .scn-card .scn-select');
      const cards = [...document.querySelectorAll('#studioList .scn-card')];
      out.studio = !!trig && trig.options.length === 10 && document.querySelectorAll('#studioList .scn-secs:not(.scn-value)').length === 6 &&
                   cards.length === 6 && !cards[5].firstElementChild.querySelector('.scn-chip');
      const secs = document.querySelectorAll('#studioList .scn-secs:not(.scn-value)')[3];
      out.secsShown = secs && secs.value === '0.3';
      secs.value = '2.5'; secs.dispatchEvent(new Event('change'));
      out.secsSet = SETTINGS.scenarios[3].then[0].wait === 2.5;
      document.getElementById('studioClose').click();
      { const kept = JSON.parse(chartFileText()).settings.scenarios;
        out.saved = kept[1].once === true && kept[3].then[0].wait === 2.5 && kept[5].when.type === 'start' && !('node' in kept[5].when); }

      /* Citations in bold and italic: drawn so, measured so, kept. */
      refill(REFS, [{key: 'bi_r', title: 'One', detail: '', url: ''}]);
      applyEdit(()=> workingNodes.push(['biA', 'Cites{{r:bi_r}} here', null, null, null, null, {pos:[X, Y + 400]}]));
      await wait(60);
      const w0 = document.querySelector('.node[data-id="biA"] .ref-mark').getComputedTextLength();
      document.getElementById('refBoldToggle').click();
      document.getElementById('refItalicToggle').click();
      await wait(60);
      const m = document.querySelector('.node[data-id="biA"] .ref-mark');
      out.refFace = SETTINGS.refBold === true && SETTINGS.refItalic === true &&
                    getComputedStyle(m).fontWeight === '700' && getComputedStyle(m).fontStyle === 'italic' &&
                    document.getElementById('refBoldToggle').getAttribute('aria-pressed') === 'true' &&
                    m.getComputedTextLength() !== w0;
      const kept = JSON.parse(chartFileText()).settings;
      out.refKept = kept.refBold === true && kept.refItalic === true;
      document.getElementById('refBoldToggle').click();
      out.refOff = SETTINGS.refBold === undefined && SETTINGS.refItalic === true;

      /* The field spaced onto the drawing: where the widths the drawing
         measured run a little wider than the browser's own letters, as a
         phone's can, the field still lies on the drawing's letters. */
      const realMeasure = measureText;
      measureText = function(t, o){ return realMeasure(t, o) * 1.012; };
      measureCache.clear(); blockCache.clear(); routeLast = null;
      applyEdit(()=> workingNodes.push(['skA', '{{u:solid|Beast Wars: [[Up|a reading]]rising фыву and more}}', null, null, null, null, {pos:[X, Y + 800]}]));
      rebuildChart();
      const k = nodes.get('skA'), r2 = svg.getBoundingClientRect();
      vs = 2.4; vx = -(k.x + k.w/2)*vs + r2.width/2; vy = -(k.y + k.h/2)*vs + r2.height/2; applyTransform();
      const drawnAt = ()=>{
        const xs = [];
        document.querySelectorAll('.node[data-id="skA"] text tspan').forEach(t=>{
          if(t.querySelector('tspan') || t.classList.contains('ruby-anno') || t.classList.contains('text-gap')) return;
          const s = t.textContent, mm = t.getScreenCTM();
          for(let i = 0; i < s.length; i++){ if(/\s/.test(s[i])) continue; xs.push(new DOMPoint(t.getExtentOfChar(i).x, 0).matrixTransform(mm).x); }
        });
        return xs;
      };
      let drawn = drawnAt();
      selectedId = 'skA'; openNodeEditor('skA'); await wait(200);
      const typedAt = ()=>{
        const surf = richFields.get('nodeEditorText').surface, xs = [];
        const tw = document.createTreeWalker(surf, NodeFilter.SHOW_TEXT); let tn;
        while((tn = tw.nextNode())){
          if(tn.parentElement.closest('rt')) continue;
          for(let i = 0; i < tn.textContent.length; i++){
            if(/\s/.test(tn.textContent[i])) continue;
            const rg = document.createRange(); rg.setStart(tn, i); rg.setEnd(tn, i + 1); xs.push(rg.getBoundingClientRect().left);
          }
        }
        return xs;
      };
      const worst = xs=> xs.length === drawn.length ? Math.max(...xs.map((x, i)=> Math.abs(x - drawn[i]))) : -1;
      out.stretched = +worst(typedAt()).toFixed(2);
      const stretch = document.getElementById('nodeEditorStretch'), seat = document.getElementById('nodeEditorSeat');
      const keptStretch = stretch.textContent, keptSeat = seat.textContent;
      stretch.textContent = ''; seat.textContent = '';
      out.unstretched = +worst(typedAt()).toFixed(2);
      stretch.textContent = keptStretch; seat.textContent = keptSeat;
      closeNodeEditor(false);
      measureText = realMeasure; measureCache.clear(); blockCache.clear(); routeLast = null;
      /* …and where the two agree, it stays where it was. */
      rebuildChart(); drawn = drawnAt(); openNodeEditor('skA'); await wait(200);
      out.agreeWorst = +worst(typedAt()).toFixed(2);
      closeNodeEditor(false);

      /* The icons: an eye over a book for the reader's view, layers for
         the patches. */
      out.icons = document.querySelectorAll('#lodToggle svg path').length === 3 &&
                  !!document.querySelector('#readerToggle svg circle') && document.querySelectorAll('#readerToggle svg path').length === 3;
    } finally {
      runScenario = realRun;
      if(readerPreview) setReaderPreview(false);
      closeNodeEditor(false);
      refill(REFS, wasRefs);
      applyEdit(()=>{
        workingNodes.length = 0; was.forEach(x=> workingNodes.push(x));
        EDGE_STYLES.length = 0; wasStyles.forEach(s=> EDGE_STYLES.push(s));
        Object.keys(SETTINGS).forEach(k=> delete SETTINGS[k]); Object.assign(SETTINGS, wasSettings);
      });
      vx = wasView.vx; vy = wasView.vy; vs = wasView.vs; applyTransform();
      deselect(); rebuildChart();
    }
    return out;
  });
  check('a scenario is kept with its trigger, its once and its steps\' seconds',
        r.cleaned === '[["inView",false,"0"],["inView",true,"0"],["press",false,"0"],["animEnd",false,"0.3"],["hidden",false,"0"],["start",false,"0"]]', r.cleaned);
  check('a scenario set off by the chart opening plays when it opens', r.started);
  check('coming into view plays every time the entry comes back into view, and once if told so', r.inView === '0,1,2,1', r.inView);
  check('…an entry under the bar is not in view, and plays when it comes out from under it', r.underBar && r.outFromUnder, JSON.stringify([r.underBar, r.outFromUnder]));
  check('a chain: an animation\'s end sets off the next, which waits its seconds, and an entry going shows another',
        r.chainBefore && r.shook && r.waited && r.chained, JSON.stringify([r.chainBefore, r.shook, r.waited, r.chained]));
  check('…and Reset stops what was still waiting', r.resetStops);
  check('the studio offers its ten triggers (a lever\'s position and a number among them, 30.11) and a step\'s seconds, and keeps them with the chart',
        r.studio && r.secsShown && r.secsSet && r.saved, JSON.stringify([r.studio, r.secsShown, r.secsSet, r.saved]));
  check('citations are set in bold and italic from References, measured so, and kept', r.refFace && r.refKept && r.refOff,
        JSON.stringify([r.refFace, r.refKept, r.refOff]));
  check('where the drawing measured its words wider than the browser sets them, the field is spaced onto the drawing\'s letters',
        r.stretched >= 0 && r.stretched < 0.6 && r.unstretched > 1.5, JSON.stringify([r.stretched, r.unstretched]));
  check('…and where they agree, it stays on them', r.agreeWorst >= 0 && r.agreeWorst < 0.6, JSON.stringify(r.agreeWorst));
  check('the reader\'s view is a book with an eye, the patches are layers', r.icons);

  const phone = await browser.newContext({viewport:{width:390, height:844},
    deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await phone.route('https://fonts.googleapis.com/**', noFonts);
  await phone.route('https://fonts.gstatic.com/**', noFonts);
  const pp = await phone.newPage();
  pp.on('pageerror', e => errors.push('phone: ' + e.message));
  try{
    await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil:'networkidle'});
    await wait(900);
    const ph = await pp.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const o = {};
      applyEdit(()=>{ SETTINGS.refItalic = true; });
      await wait(100);
      const q = sel=> document.querySelector(sel).getBoundingClientRect();
      const st = q('#saveState'), sv = q('#saveBtn');
      o.status = document.getElementById('saveState').classList.contains('dirty') &&
                 st.left >= sv.right - 0.5 && Math.abs((st.top + st.bottom)/2 - (sv.top + sv.bottom)/2) < 6 &&
                 st.right <= window.innerWidth;
      /* The toolbar through the fold: at every frame it is there, at the
         bar's lower edge. */
      document.body.classList.add('touch-input');
      const bar = document.querySelector('.topbar'), row = document.getElementById('toolRow');
      let seen = 0, lost = 0;
      const t0 = performance.now();
      setPhoneBarHidden(1);
      await new Promise(done=>{
        const look = ()=>{
          if(bar.classList.contains('folding')){
            seen++;
            const b = bar.getBoundingClientRect(), t = row.getBoundingClientRect();
            if(Math.abs(t.bottom - b.bottom) > 1.5 || getComputedStyle(row).opacity !== '1') lost++;
          }
          if(performance.now() - t0 < 700) requestAnimationFrame(look); else done();
        };
        requestAnimationFrame(look);
      });
      o.fold = {seen, lost};
      setPhoneBarHidden(0); await wait(600);
      return o;
    });
    check('on a phone the chart\'s status stands to the right of Save', ph.status, JSON.stringify(ph));
    check('…and while the bar folds, its toolbar stays at its lower edge rather than blanking',
          ph.fold.seen > 2 && ph.fold.lost === 0, JSON.stringify(ph.fold));
  } finally {
    await phone.close();
  }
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

  await scenario("the owner's list of 24.11: the text bar's own controls, folds that move, a closer overview, carried in, a scenario's own gestures, a GIF's motion, a see-through border", async () => {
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

      /* 17: a bare end at a see-through border. Since 15.12 it runs on to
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
  check('a headless end runs on to its port under a see-through border drawn solid (15.12)', r.bareCut);

  /* 10, 15: pinned by a click, and carried to where the pointer puts it. */
  /* Pointed at first, and pressed once the menu the pointer opened has
     settled and the button is what a press there reaches: on a slower
     runner a press made at once could land while the menu was still
     coming out (CI, 24.11). */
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

  await scenario("the owner's list of 25.11: one glow round an entry and its tabs, rules of two kinds, readings, the card's body, the field's gradient, dashes side by side, legs that grow, the selection's frame, switches, templates and fixed ports", async () => {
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
    // Named Custom N since 29.11, evening, until it is renamed.
    const tpl = (SETTINGS.nodeTemplates || []).slice(-1)[0];
    out.template = !!tpl && tpl.opts.ports.left === 1 && tpl.opts.ports.right === 4 && !tpl.opts.pos;
    openAddFab(); await wait(40);
    /* Set aside on 26.11, and since 29.11, evening, in the ... card: the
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
  await scenario("the owner's list of 26.11: the last stretch along a carry grows, readings without a placeholder, a cut card's body, a card without its picture, a drawer of its own width, the frame's grips by a finger and its modes", async () => {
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
  await scenario("the owner's list of 28.11: the head's stretch and the source's stub, the account's face, square Save, the marks in My files, the background's code box, a phone with no hover, a connector's end as its grip", async () => {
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
         rounded square (the owner's list of 1.12, evening; it stood under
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

      /* 8: the background's colours are squares, as an entry's are (the
         owner's list of 30.11, evening, in place of the code box of 28.11):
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
    check('Save is square, the way out is a square over the face\'s corner, and the way in stands where the face does (1.12, evening)', r.saveSquare && r.doorOnFace && r.doorHome, JSON.stringify(r));
    check('the reading button, the kinds in My files and the hops wear their new marks', r.rubyFace && r.fileMarks && r.hopsMark, JSON.stringify(r));
    check('the background\'s colours are squares: one is the field\'s colour, a second makes a gradient (30.11, evening)', r.bgKeeps);
    check('a picked connector\'s end is its own grip, shaped as its head or dashed without one', r.endIsGrip);
    check('carried, an end shows its connector on the port it would go to, and nothing after', r.preview && r.previewGone, JSON.stringify(r));

    /* 3: an array's hatching leaves no slivers between a member and the
       frame, keeps out of the member's corners, and moves its hole with an
       entry carried over it (the owner's screenshots of 28.11). */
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
    check('an array\'s hatching stops at the frame beside a member, clear of its corners, and follows an entry carried over it (28.11)',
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

  await scenario("the owner's list of 29.11: a reading grows its entry, ink that overlaps as one colour, ends drawn as they are and clear of corners, a merge's first stretch, folds that hold still, a caption's dashed edge, square buttons, the phone's account, the dropper", async () => {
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
    check('Ruby with nothing chosen makes the entry taller at once, its waiting reading undashed (29.11)', r.rubyGrows && r.rubyPlain, JSON.stringify(r.rubyDetail));
    check('B, I, the two rules, Ruby, the sticker and the reference are square buttons (29.11)', r.square, JSON.stringify(r.squareDetail));
    check('a colour with alpha is laid down solid on a border and a line, so they overlap a head as one colour (29.11)',
          r.inkHelper && r.lineSolid && r.ringSolid, JSON.stringify(r.inkDetail));
    check('a picked connector\'s end grip is drawn as its end — head, T, open, none — on one round to hold (29.11)', r.ends, JSON.stringify(r.endsDetail));
    check('no corner\'s mark stands on a picked connector\'s end grip (29.11)', r.endsClear, JSON.stringify(r.endsDetail));
    check('a merge\'s arrow leaves the bar by the same first stretch wherever its entry stands (29.11)', r.knee, JSON.stringify(r.kneeDetail));
    check('a caption\'s edge is dashed and shown to whoever edits, and left out of a picture (29.11)', r.caption && r.captionNotPictured, JSON.stringify(r.captionDetail));
    check('My files\' headings keep their room as padding, so a fold moves nothing below it by a jump (29.11)', r.filesHeads);
    check('the eyedropper is drawn as a dropper, not as the pencil (29.11)', r.dropper);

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
      check('on a phone the wordmark and the search hold still while the bar folds (29.11)', ph.tops.length === 1, JSON.stringify(ph.tops));
      check('on a phone the account\'s face is at the right, Save at its left, the chart\'s state under them (29.11)',
            ph.faceRight && ph.saveLeft && ph.stateUnder, JSON.stringify(ph.detail));
    } finally {
      await phone.close();
    }
  });

  await scenario("the owner's list of 29.11, evening: scenarios named and folded, Aa, small capitals, the ... menu, a lever, numbers that add up, a history that says what, two fingers past the area tool", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      /* 2: the fonts' mark reads Aa, not the heading's capitals. */
      const ico = [...document.querySelectorAll('.files-ico text')].find(t=> t.textContent === 'Aa');
      out.aa = !!ico && getComputedStyle(ico).textTransform === 'none';

      /* 3: small capitals, a button after strike, kept as {{c|…}}. */
      applyEdit(()=>{ workingNodes.push(['c29', 'hello world', null, null, null, null, {pos: [0, 0]}]); });
      selectedId = 'c29'; openNodeEditor('c29'); await wait(250);
      const surf = document.querySelector('.node-editor .rich-surface');
      const tn = surf.firstChild.nodeType === 3 ? surf.firstChild : surf.firstChild.firstChild;
      const rg = document.createRange(); rg.setStart(tn, 6); rg.setEnd(tn, 11);
      getSelection().removeAllRanges(); getSelection().addRange(rg);
      const capsBtn = document.querySelector('#nodeEditorBar .tb-caps-btn');
      const strike = capsBtn && capsBtn.previousElementSibling;
      out.capsAfterStrike = !!strike && /strike|Strike/.test(strike.className + ' ' + (strike.title || ''));
      capsBtn.click(); await wait(80);
      out.capsOn = capsBtn.classList.contains('on');
      closeNodeEditor(true); await wait(150);
      out.capsMarkup = workingEntry('c29').entry[1];
      out.capsDrawn = [...document.querySelectorAll('.node[data-id="c29"] tspan')].some(t=> /small-caps/.test(t.getAttribute('style') || ''));

      /* 1: a scenario is named, Scenario N until it is, and folds. */
      applyEdit(()=>{ SETTINGS.scenarios = [{id: 's1', when: {type: 'start'}, then: [{do: 'show', node: 'c29'}]},
                                            {id: 's2', name: 'Opening', when: {type: 'start'}, then: [{do: 'show', node: 'c29'}]}]; });
      setStudio(true); await wait(250);
      const names = [...document.querySelectorAll('#studioPanel .scn-name')];
      out.names = names.map(n=> n.value || n.placeholder);
      names[0].value = 'First'; names[0].dispatchEvent(new Event('change')); await wait(100);
      out.named = (SETTINGS.scenarios[0] || {}).name;
      document.querySelector('#studioPanel .scn-fold').click(); await wait(100);
      const card0 = document.querySelector('#studioPanel .scn-card');
      out.folded = card0.classList.contains('folded') && [...card0.children].filter(c=> !c.classList.contains('scn-top') && c.offsetParent).length === 0;
      setStudio(false);

      /* 4: the ... at the foot of the column, its card of special kinds;
         Link is not in the column until it is picked there. */
      openAddFab();
      const col = [...document.querySelectorAll('#addFabStyles > *')];
      out.moreLast = col[col.length - 1].id === 'addFabMore';
      const shown = v=>{ const b = document.querySelector(`#addFabStyles .node-style-btn[data-value="${v}"]`); return !!b && !(b.closest('.add-fab-row') || b).hidden; };
      out.linkHidden = !shown('link') && !shown('switch') && !shown('math');
      document.getElementById('addFabMore').click(); await wait(100);
      out.specials = [...document.querySelectorAll('#addFabSpecials .special-pick[data-value]')].map(b=> b.dataset.value).join(',');
      document.querySelector('#addFabSpecials .special-pick[data-value="link"]').click(); await wait(80);
      out.linkShown = shown('link');
      document.querySelector('#addFabSpecials .special-pick[data-value="link"]').click(); await wait(80);
      out.linkGone = !shown('link');
      /* Custom: a template is Custom N, kept in the column once picked,
         and renamed in the card. */
      applyEdit(()=>{ workingNodes.push(['t29', 'Box', null, null, null, null, {pos: [400, 0], colors: ['#aa3300']}]); });
      saveAsTemplate('t29');
      const tpl = nodeTemplates()[nodeTemplates().length - 1];
      out.tplName = tpl.name;
      buildSpecialsMenu();
      document.querySelector(`#addFabSpecials .tpl[data-template="${tpl.id}"]`).click(); await wait(50);
      out.tplInColumn = !!document.querySelector(`#addFabStyles .node-style-btn.tpl[data-template="${tpl.id}"]`);
      renameTemplate(tpl.id, 'Splitter');
      out.tplRenamed = nodeTemplates().find(t=> t.id === tpl.id).name;
      setAddKindShown('tpl:' + tpl.id, false); dropTemplate(tpl.id);
      closeAddFab();

      /* 4: a lever: no words, its positions, its look, a colour each. */
      const lv = addEntryOfStyle('switch', {x: 0, y: 300});
      out.leverNoEditor = !nodeEditorTarget && !nodeTakesInlineEditor(nodes.get(lv));
      applyEdit(()=>{ const w = workingEntry(lv); const o = entryOpts(w.entry); o.switch = {look: 'dial', count: 3, inks: ['#cc2222', '#2266cc']}; putEntry(w.index, w.entry, o); });
      /* One look since the owner's list of 4.12, whatever was chosen: the
         slider and the dial are put away for later. */
      out.leverDrawn = !!document.querySelector(`.node[data-id="${lv}"] .lever-face .lever-knob`) &&
                       !document.querySelector(`.node[data-id="${lv}"] .lever-face.look-dial, .node[data-id="${lv}"] .lever-stop`);
      out.leverInk0 = nodes.get(lv).color;
      flipLever(lv);
      out.leverMoved = workingEntry(lv).entry[6].switch.at === 1 && nodes.get(lv).color === '#2266cc';
      flipLever(lv); flipLever(lv);
      out.leverRound = !('at' in workingEntry(lv).entry[6].switch);
      out.pillStill = (()=>{ applyEdit(()=>{ workingNodes.push(['p29', 'Pill', null, null, null, null, {pos: [200, 300], switch: {on: true}}]); });
                             return !!document.querySelector('.node[data-id="p29"] .switch-pill.on'); })();

      /* 5: numbers. Two joined make a result to the right, a + on each;
         a third joined with × counts after them, in reading order. */
      const mk = (id, v, y)=> applyEdit(()=>{ workingNodes.push([id, v, null, null, null, null, {pos: [0, y], math: 'number'}]); });
      mk('m29a', '7', 600); mk('m29b', '5', 700); mk('m29c', '2', 800);
      connectNodes('m29a', 'm29b');
      const sum = selectedId;
      out.sumMade = sum !== 'm29b' && nodes.get(sum).math === 'result' && isMergeNode(nodes.get(sum)) &&
                    !(nodes.get('m29b').parents || []).includes('m29a');
      out.sum = nodes.get(sum).label;
      out.plus = EDGE_STYLES.filter(s=> s.to === sum).map(s=> s.note).join('');
      connectNodes('m29c', sum);
      applyEdit(()=>{ EDGE_STYLES.find(s=> s.from === 'm29c' && s.to === sum).note = '×'; });
      out.product = nodes.get(sum).label;
      out.resultNoEditor = !nodeTakesInlineEditor(nodes.get(sum));
      out.noSplit = !splitOffered('m29a', sum);
      out.noCallout = addCalloutAt('m29a', sum, 0.5, 0, 650) === null;
      /* A number takes only a number. */
      selectedId = 'm29a'; openNodeEditor('m29a'); await wait(200);
      const ms = document.querySelector('.node-editor .rich-surface');
      ms.textContent = '7a'; ms.dispatchEvent(new Event('input', {bubbles: true})); await wait(50);
      closeNodeEditor(true); await wait(100);
      out.numberKept = workingEntry('m29a').entry[1] === '7' && nodes.get('m29a').label === '7';
      out.mathFns = [mathNumberOf('-3,5'), mathNumberOf('3 apples'), mathOpOf('*'), mathOpOf('and')];
      out.reckon = [mathReckon([7, 5, 2], ['+', '×']), mathReckon([20, 2, 3], ['−', '×']), mathReckon([2, 3, 2], ['^', '^']),
                    mathReckon([10, 4, 3], ['−', '÷']) > 8 ? 1 : 0, mathReckon([1, 2, 3], ['÷', '+']) === 3.5 ? 7 : 0];

      /* The lever, in the editor: one press picks it, a double one moves it. */
      {
        const lv2 = addEntryOfStyle('switch', {x: 0, y: 1000});
        await wait(100);
        const face = document.querySelector(`.node[data-id="${lv2}"] .lever-hit`);
        face.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}));
        face.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        out.leverOne = nodes.get(lv2).lever.at;
        document.querySelector(`.node[data-id="${lv2}"] .lever-hit`).dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
        out.leverTwo = nodes.get(lv2).lever.at;
        out.newIds = [lv2, sum];
        applyEdit(()=>{ workingNodes = workingNodes.filter(e=> e[0] !== lv2); });
      }
      out.shortIds = out.newIds.every(id=> /^n[1-9][0-9]*$/.test(id)) && newEntryId(new Set(['n3', 'x', 'n10'])) === 'n11';

      /* An old chart's ids, made short, in every place they are held. */
      {
        const kept = JSON.parse(JSON.stringify(chartData()));
        const old = {format: 4, nodes: [
          {id: 'optimus-prime', label: 'Optimus'},
          {id: 'n2', label: 'Already short'},
          {id: 'ultra-magnus', label: 'Magnus', parent: 'optimus-prime', link: '#entry=optimus-prime'},
          {id: 'merged', label: 'M', parent: ['optimus-prime', 'ultra-magnus'], merge: ['optimus-prime', 'ultra-magnus']},
          {id: 'remark', label: 'see #entry=ultra-magnus', shape: 'callout', leader: {from: 'optimus-prime', to: 'ultra-magnus', at: 0.5}},
          {id: 'frame', label: '', shape: 'array', members: ['optimus-prime', 'n2']}],
          edgeStyles: [{from: 'optimus-prime', to: 'ultra-magnus', note: 'x'}],
          settings: {scenarios: [{id: 's', when: {type: 'press', node: 'optimus-prime'}, then: [{do: 'show', node: 'ultra-magnus'}]}]}};
        importChartFromText(JSON.stringify(old));
        const by = l=> workingNodes.find(e=> e[1] === l);
        const op = by('Optimus')[0], um = by('Magnus')[0];
        const ids = workingNodes.map(e=> e[0]);
        const m = by('M'), rm = by('see #entry=' + um) || by('see #entry=ultra-magnus'), fr = workingNodes.find(e=> e[5] === 'array');
        out.migDetail = {ids, um: by('Magnus'), m, rm, fr, st: EDGE_STYLES.slice(), sc: SETTINGS.scenarios, was: SETTINGS.formerIds,
                         hash: entryFromHash('#entry=optimus-prime')};
        out.migrated = ids.every(id=> /^n\d+$/.test(id)) && ids.includes('n2') && by('Already short')[0] === 'n2' &&
          by('Magnus')[2] === op && by('Magnus')[6].link === '#entry=' + op &&
          JSON.stringify(m[2]) === JSON.stringify([op, um]) && JSON.stringify(m[6].merge) === JSON.stringify([op, um]) &&
          rm && rm[1] === 'see #entry=' + um && rm[6].leader.from === op && rm[6].leader.to === um &&
          JSON.stringify(fr[6].members) === JSON.stringify([op, 'n2']) &&
          EDGE_STYLES[0].from === op && EDGE_STYLES[0].to === um &&
          SETTINGS.scenarios[0].when.node === op && SETTINGS.scenarios[0].then[0].node === um &&
          SETTINGS.formerIds['optimus-prime'] === op && entryFromHash('#entry=optimus-prime').id === op &&
          SETTINGS.format === DATA_FORMAT && chartFileText().includes('formerIds');
        applyEdit(()=> putChartData(kept));
      }

      /* 7: what a save did, by name, in the history. */
      const hs = historySummary('Chart: entry "Optimus" moved; entry "Ultra Magnus" added');
      out.history = hs.what.includes('"Optimus" moved') && hs.delta === 1;

      applyEdit(()=>{ workingNodes = workingNodes.filter(e=> !/^(c29|t29|p29|m29|sum)/.test(e[0]) && e[0] !== lv);
                      for(let i = EDGE_STYLES.length - 1; i >= 0; i--) if(/^m29/.test(EDGE_STYLES[i].from)) EDGE_STYLES.splice(i, 1);
                      delete SETTINGS.scenarios; });
      return out;
    });
    check('the fonts in My files are marked Aa, not AA (29.11, evening)', r.aa);
    check('small capitals: a button after strike, written {{c|…}} and drawn small-caps (29.11, evening)',
          r.capsAfterStrike && r.capsOn && r.capsMarkup === 'hello {{c|world}}' && r.capsDrawn, JSON.stringify([r.capsAfterStrike, r.capsOn, r.capsMarkup, r.capsDrawn]));
    check('a scenario is named Scenario N until it is given a name, keeps the name, and folds to its top row (29.11, evening)',
          r.names.join('|') === 'Scenario 1|Opening' && r.named === 'First' && r.folded, JSON.stringify([r.names, r.named, r.folded]));
    check('the + menu ends in a flat ..., and Link, Switch and Math stand only in its card until picked there, where the program\'s own kinds are too (29.11; 1.12, evening)',
          r.moreLast && r.linkHidden && r.specials === 'rect,ellipse,textbox,image,link,switch,math' && r.linkShown && r.linkGone,
          JSON.stringify([r.moreLast, r.linkHidden, r.specials, r.linkShown, r.linkGone]));
    check('a template is Custom N, stands in the column once picked in the card, and is renamed there (29.11, evening)',
          /^Custom \d+$/.test(r.tplName) && r.tplInColumn && r.tplRenamed === 'Splitter', JSON.stringify([r.tplName, r.tplInColumn, r.tplRenamed]));
    check('a switch is a lever with no words, of so many positions, in its look and each position\'s colour, round after the last (29.11, evening)',
          r.leverNoEditor && r.leverDrawn && r.leverMoved && r.leverRound && r.pillStill,
          JSON.stringify([r.leverNoEditor, r.leverDrawn, r.leverInk0, r.leverMoved, r.leverRound, r.pillStill]));
    check('two numbers joined make a result of their own with a + on each, counted in reading order with the operators on the connectors (29.11, evening)',
          r.sumMade && r.sum === '12' && r.plus === '++' && r.product === '17', JSON.stringify([r.sumMade, r.sum, r.plus, r.product]));
    check('a sum is counted as a calculator counts it: powers, then × ÷ %, then + − (29.11, late evening)',
          JSON.stringify(r.reckon) === JSON.stringify([17, 14, 512, 1, 7]), JSON.stringify(r.reckon));
    check('a lever moves by a double press in the editor, and a single one only picks it (29.11, late evening)',
          r.leverOne === 0 && r.leverTwo === 1, JSON.stringify([r.leverOne, r.leverTwo]));
    check('a new entry\'s id is n and the next number, whatever its words (29.11, late evening)', r.shortIds, JSON.stringify(r.newIds));
    check('a chart from before has its ids made short everywhere they are held, and an address to an old id still finds it (29.11, late evening)',
          r.migrated, JSON.stringify(r.migDetail));
    check('a result takes no words, its connectors no split and no callout, and a number only a number (29.11, evening)',
          r.resultNoEditor && r.noSplit && r.noCallout && r.numberKept &&
          JSON.stringify(r.mathFns) === JSON.stringify([-3.5, null, '×', null]),
          JSON.stringify([r.resultNoEditor, r.noSplit, r.noCallout, r.numberKept, r.mathFns]));
    check('the history reads what a save did to which entry (29.11, evening)', r.history);

    /* 8: two fingers on a phone move the map while the area tool is in the hand. */
    const phone = await browser.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
    await phone.route('https://fonts.googleapis.com/**', noFonts);
    await phone.route('https://fonts.gstatic.com/**', noFonts);
    const pp = await phone.newPage();
    pp.on('pageerror', e => errors.push('phone: ' + e.message));
    try{
      await pp.goto(`http://127.0.0.1:${PORT}/${PAGE}`, {waitUntil: 'networkidle'});
      await wait(600);
      const cdp = await phone.newCDPSession(pp);
      await pp.evaluate(()=>{ setAreaTool(true); vx = 0; vy = 0; vs = 1; applyTransform(); });
      const T = (type, pts)=> cdp.send('Input.dispatchTouchEvent', {type, touchPoints: pts.map((q, i)=> ({x: q[0], y: q[1], id: i}))});
      await T('touchStart', [[200, 600]]);
      await T('touchMove', [[230, 640]]);
      await T('touchStart', [[230, 640], [300, 660]]);
      for(let k = 1; k <= 5; k++) await T('touchMove', [[230 + 20 * k, 640 + 10 * k], [300 + 20 * k, 660 + 10 * k]]);
      await T('touchEnd', []);
      await wait(100);
      const after = await pp.evaluate(()=> ({v: [vx, vy], area: !!selArea}));
      check('with the area tool in the hand two fingers still move the map, and the frame begun is let go (29.11, evening)',
            Math.abs(after.v[0]) > 40 && Math.abs(after.v[1]) > 20 && !after.area, JSON.stringify(after));
    } finally {
      await phone.close();
    }
  });
  await scenario("the owner's list of 30.11: a lever as sketched, numbers their own size and counted as typed, one operator, a result placed by room, small capitals spaced, two more triggers, the specials in a window, the frame kept from afar, the preset as one bar", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      /* 1: the lever — no box round it, its position written on its block. */
      const lv = addEntryOfStyle('switch', {x: 0, y: 0});
      await wait(80);
      const g = ()=> document.querySelector(`.node[data-id="${lv}"]`);
      /* Picked, it glows; no frame (1.12, evening). */
      out.leverPicked = /drop-shadow/.test(getComputedStyle(g().querySelector('.lever-face')).filter) &&
        getComputedStyle(g().querySelector(':scope > rect:not(.node-hover-pad)')).strokeDasharray === 'none';
      deselect();
      const box = g().querySelector(':scope > rect:not(.node-hover-pad)');
      out.leverBare = g().classList.contains('node-lever') && getComputedStyle(box).stroke === 'rgba(0, 0, 0, 0)' &&
                      !g().querySelector('.lever-stop');
      out.leverNum = g().querySelector('.lever-num').textContent;
      g().querySelector('.lever-hit').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      out.leverNum2 = g().querySelector('.lever-num').textContent;

      /* 2: numbers. Their own size, no drawer, a result over their middle
         with one operator, counted with every digit, gone with its line. */
      const mk = (id, v, x, y)=> applyEdit(()=>{ workingNodes.push([id, v, null, null, null, null, {pos: [x, y], math: 'number', size: [64, 40]}]); });
      mk('m30a', '7', 400, 400); mk('m30b', '5', 560, 400);
      out.ownSize = nodes.get('m30a').w < 30 && nodes.get('m30a').h < 30;
      selectNode('m30a');
      out.noDrawer = !document.getElementById('detail').classList.contains('open');
      connectNodes('m30a', 'm30b');
      const sum = selectedId, sn = nodes.get(sum);
      const a = nodes.get('m30a'), b = nodes.get('m30b');
      const mid = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
      out.above = Math.abs(sn.x + sn.w / 2 - mid) < 3 && sn.y + sn.h < a.y && !sn.bar;
      out.oneOp = document.querySelectorAll(`.edge-note[data-to="${sum}"]`).length === 1 && sn.mathFirst === 'm30a';
      /* …standing on the joint where the two lines meet, in the place
         of its point (the owner's list of 1.12; on 30.11 it stood over
         it, beside the arrow). */
      { const plate = document.querySelector(`.edge-note[data-to="${sum}"] .edge-note-plate`).getBoundingClientRect();
        const bead = document.querySelector(`.amalgam-junction[data-to="${sum}"]`).getBoundingClientRect();
        const jx = bead.x + bead.width / 2, jy = bead.y + bead.height / 2;
        out.overJoint = Math.abs(plate.x + plate.width / 2 - jx) < 1.5 && Math.abs(plate.y + plate.height / 2 - jy) < 1.5; }
      selectedId = 'm30a'; openNodeEditor('m30a'); await wait(150);
      const surf = document.querySelector('.node-editor .rich-surface');
      surf.textContent = '70'; surf.dispatchEvent(new Event('input', {bubbles: true}));
      out.live = nodes.get(sum).label === '75';
      closeNodeEditor(true); await wait(80);
      deleteEdges([{from: 'm30b', to: sum}]);
      out.resultGone = !nodes.has(sum) && !EDGE_STYLES.some(s=> s.to === sum);
      undoLastEdit(); await wait(80);
      out.oneUndo = nodes.has(sum) && (nodes.get(sum).parents || []).length === 2;
      /* Room taken over them: the result goes under the bar, between. */
      applyEdit(()=>{ workingNodes.push(['m30k', 'busy', null, null, null, null, {pos: [400, 350], size: [200, 20]}]); });
      mk('m30c', '2', 400, 400 + 200); mk('m30d', '3', 560, 400 + 200);
      applyEdit(()=>{ workingNodes.push(['m30l', 'busy', null, null, null, null, {pos: [400, 520], size: [200, 25]}]); });
      connectNodes('m30c', 'm30d');
      const s2 = nodes.get(selectedId);
      out.s2 = [s2.x, s2.y, s2.bar, nodes.get('m30c').y, nodes.get('m30l').y];
      out.between = !!s2.bar && s2.bar.faces === true && s2.y > nodes.get('m30c').y && s2.x > nodes.get('m30c').x;

      /* 3: small capitals are measured as small capitals. */
      out.caps = measureText('Hello world', {caps: true}) > measureText('Hello world', {}) + 1;

      /* 4: two more triggers, each with its number. */
      const sc = cleanScenarios([{when: {type: 'switchAt', node: lv, value: 2.4}, then: []}, {when: {type: 'mathIs', node: sum, value: '75'}, then: []}]);
      out.triggers = sc[0].when.value === 2.4 && sc[1].when.value === 75;
      applyEdit(()=>{ SETTINGS.scenarios = [{id: 's30', when: {type: 'mathIs', node: sum, value: 75}, then: [{do: 'show', node: 'm30a'}]}]; });
      setStudio(true); await wait(150);
      out.valueField = !!document.querySelector('#studioPanel .scn-value');
      setStudio(false);
      applyEdit(()=>{ delete SETTINGS.scenarios; });

      /* 5: the specials open over the whole chart, as About does. */
      openAddFab();
      document.getElementById('addFabMore').click(); await wait(80);
      const ov = document.getElementById('specialsOverlay');
      /* …with the + menu kept behind it (1.12, evening). */
      out.window = ov.classList.contains('open') && addFab.classList.contains('open') && ov.querySelectorAll('.special-pick').length >= 3;
      document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
      out.window = out.window && !ov.classList.contains('open');

      /* 6: what the frame holds is drawn as it is when seen from afar. */
      setAreaTool(true);
      selArea = {x: a.x - 5, y: a.y - 5, w: 200, h: 30, base: new Set(), mode: 'set'};
      areaSelect();
      const keepVs = vs; vs = 0.03; applyTransform(); await wait(100);
      const shown = id=>{ const e = qNode(`.node[data-id="${id}"]`); return !!e && getComputedStyle(e).display !== 'none'; };
      out.kept = document.body.classList.contains('lod') && shown('m30a') && !shown('m30k');
      setAreaTool(false); vs = keepVs; applyTransform();

      /* 7: the preset is the colours, then one bar. */
      openAddFab(); openPresetMenu('rect'); await wait(50);
      const bar = document.querySelector('.preset-card .preset-bar');
      out.preset = !!document.querySelector('.preset-card .preset-colours .swatch-strip') && !!bar &&
                   ['border', 'square', 'align', 'font'].every(k=> bar.querySelector(`.preset-row[data-key="${k}"]`)) &&
                   /* The face and size are the text toolbar's own controls, the
                      way back beside them (the owner's word on the card). */
                   !!bar.querySelector('.preset-row[data-key="font"].mini-toolbar > .tb-face-btn + .tb-size-field + .tb-size-reset') &&
                   !bar.querySelector('.preset-row[data-key="all"]');
      openPresetMenu('ellipse'); await wait(50);
      out.presetCharacter = !document.querySelector('.preset-card .preset-row[data-key="square"]') &&
                            !!document.querySelector('.preset-card .preset-row[data-key="border"]');
      openPresetMenu(null); closeAddFab();
      return out;
    });
    check('a lever is a block with its position on it and a stick, with no box round it (30.11)',
          r.leverBare && r.leverPicked && r.leverNum === '1' && r.leverNum2 === '2', JSON.stringify([r.leverBare, r.leverPicked, r.leverNum, r.leverNum2]));
    check('the operator stands on the joint of its two lines, where its point was (30.11, evening; 1.12)', r.overJoint);
    check('a number is its own size and opens no drawer; a sum stands over its middle with one operator, counts as it is typed, and goes with its line in one undo (30.11)',
          r.ownSize && r.noDrawer && r.above && r.oneOp && r.live && r.resultGone && r.oneUndo,
          JSON.stringify([r.ownSize, r.noDrawer, r.above, r.oneOp, r.live, r.resultGone, r.oneUndo]));
    check('with no room over two numbers their sum goes under the bar, between them (30.11)', r.between, JSON.stringify(r.s2));
    check('small capitals are measured as small capitals, so the gaps stay (30.11)', r.caps);
    check('a scenario can wait for a lever\'s position or a number, each with its value in the studio (30.11)', r.triggers && r.valueField,
          JSON.stringify([r.triggers, r.valueField]));
    check('the special entries open in a window over the chart, and Escape shuts it (30.11)', r.window);
    check('what the selection frame holds stays drawn when the chart is seen from afar (30.11)', r.kept);
    check('a preset is the colours and one bar of the style bar\'s menus, the face as the text toolbar has it, only what the kind has (30.11)', r.preset && r.presetCharacter,
          JSON.stringify([r.preset, r.presetCharacter]));
  });


  await scenario("the owner's list of 30.11, evening: dots that grow and shrink alike, a round icon, the selection kept through a face, nothing else's menus while writing, an array lit with what it holds, small capitals inside their box, a bridge to the bar, a maker of custom entries", async () => {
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
      /* Ports are behind their switch since the owner's list of 4.12. */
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
    check('every dot eases in and out alike — a split grows under the pointer, a bend\'s dot and a callout\'s too (30.11, evening)',
          r.splitEases && grown && r.bendEases && r.leaderEases, JSON.stringify([r.splitEases, grown, r.bendEases, r.leaderEases]));
    check('the tab\'s icon is round (30.11, evening)', r.round);
    check('a face or a size given to a word leaves it picked (30.11, evening)', r.keptFace && r.keptSize, JSON.stringify([r.keptFace, r.keptSize]));
    check('while an entry is written in, nothing else puts up its bar (30.11, evening)', r.noBarElsewhere && r.barAfter,
          JSON.stringify([r.noBarElsewhere, r.barAfter]));
    check('the gap between the bar and its entry is the bar\'s (30.11, evening)', r.bridge);
    check('an entry joined to an array lights the array and what it holds (30.11, evening)', r.arrayLit);
    check('a box closes on small capitals as they are drawn (30.11, evening)', r.capsInk && r.capsFit, JSON.stringify([r.capsInk, r.capsFit]));
    check('Custom... is always among the specials and makes an entry with its ports, drawn as the chart draws it on its button (30.11, evening)',
          r.makeThere && r.makerOpen && r.livePorts && r.saved && r.drawnButton && r.inColumn && r.madePorts,
          JSON.stringify([r.makeThere, r.makerOpen, r.livePorts, r.saved, r.drawnButton, r.inColumn, r.madePorts]));
    check('Ports is offered only to an entry made with them (30.11, evening)', r.portsOffered && r.portsRefused,
          JSON.stringify([r.portsOffered, r.portsRefused]));
  });

  await scenario("the owner's list of 1.12: a lever framed as a caption is and given a range and a step, numbers no smaller than a cell, no Unmerge on a sum, its operator picked and standing on the joint, a merge's notes in its gradient, a maker of pictures, Fill", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      /* 1: picked, the lever is framed as a caption being written is:
         grey, dashed, thin. */
      const lv = addEntryOfStyle('switch', {x: 0, y: 0});
      await wait(80);
      const g = ()=> document.querySelector(`.node[data-id="${lv}"]`);
      selectNode(lv); await wait(40);
      { const cs = getComputedStyle(g().querySelector(':scope > rect:not(.node-hover-pad)'));
        const probe = document.createElement('div'); probe.style.color = 'var(--ink-faint)'; document.body.appendChild(probe);
        const faint = getComputedStyle(probe).color; probe.remove();
        /* The morning's frame gave way to the glow by the evening's list. */
        out.frame = [cs.strokeDasharray, cs.stroke, faint];
        out.leverFrame = cs.strokeDasharray === 'none' && cs.stroke === 'rgba(0, 0, 0, 0)' && /drop-shadow/.test(getComputedStyle(g().querySelector('.lever-face')).filter); }
      /* …and its menu has a range and a step: from 0 by 0.5 to 2 is five
         positions, and the block writes the value. */
      buildLeverMenu(lv);
      const put = (cls, v)=>{ const b = document.querySelector('#switchMenu .' + cls); b.value = String(v); b.dispatchEvent(new Event('change')); };
      /* Since 14.12 the range is two fields, the dash between them. */
      out.fields = !!document.querySelector('#switchMenu .lever-from') && !!document.querySelector('#switchMenu .lever-to') && !!document.querySelector('#switchMenu .lever-step') &&
                   !document.querySelector('#switchMenu .lever-count, #switchMenu .lever-start, #switchMenu select.lever-look');
      put('lever-from', 0);
      put('lever-to', 2);
      put('lever-step', 0.5);
      const L = nodes.get(lv).lever;
      out.range = [L.from, L.step, L.count];
      out.rangeKept = L.from === 0 && L.step === 0.5 && L.count === 5;
      /* The colours put close: the values over their squares, then the
         look and one way back (the owner's comments on the preview). */
      { const grid = document.querySelector('#switchMenu .lever-inks');
        // …the values on their squares since 8.12.
        out.inks = !!grid && [...grid.querySelectorAll('.lever-ink')].map(v=> v.textContent).join(' ') === '0 0.5 1 1.5 2' &&
                   grid.querySelectorAll('.lever-ink').length === 5 && !grid.querySelector('.lever-look-btn') &&
                   grid.querySelectorAll('.hex-reset').length === 1; }
      out.blockShows = g().querySelector('.lever-num').textContent;
      g().querySelector('.lever-hit').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      out.blockNext = g().querySelector('.lever-num').textContent;
      deselect();

      /* 2: a number is no smaller than the chart's cell. */
      const mk = (id, v, x, y)=> applyEdit(()=>{ workingNodes.push([id, v, null, null, null, null, {pos: [x, y], math: 'number'}]); });
      mk('m112a', '1', 400, 400); mk('m112b', '2', 560, 400);
      const a = nodes.get('m112a');
      out.cell = a.w >= GRID - 0.01 && a.h >= GRID - 0.01;
      connectNodes('m112a', 'm112b');
      const sum = selectedId;
      deselect(); await wait(40);
      /* No Unmerge on its lines, in or out. */
      const offered = (from, to)=>{
        currentEdgeStyleTarget = {from, to};
        openTouchMenu(10, 10, 'edge');
        const b = document.querySelector('#touchMenu [data-act="unmerge"]');
        const on = !!b && !b.hidden;
        closeTouchMenu();
        return on;
      };
      out.noUnmerge = !offered('m112a', sum) && !offered('m112b', sum) && !offered('', sum);
      /* Its operator is picked from a list, not written. */
      openEdgeNoteEditor('m112b', sum);
      styleBarTarget = {kind: 'note', from: 'm112b', to: sum}; syncStyleBarRows();
      out.opDrop = !document.querySelector('.node-editor.open, .node-editor:not([hidden]) .rich-surface') &&
                   styleBar.querySelectorAll('[data-group="mathOp"] .style-bar-drop-list button').length === 6;
      styleBar.querySelector('[data-group="mathOp"] button[data-value="×"]').click(); await wait(60);
      closeStyleBar();
      out.opPicked = mathOpOf(edgeStyleFor('m112b', sum).note) === '×' && nodes.get(sum).label === '2';
      /* …and it stands on the joint, where the point was. */
      { const plate = document.querySelector(`.edge-note[data-to="${sum}"] .edge-note-plate`).getBoundingClientRect();
        const bead = document.querySelector(`.amalgam-junction[data-to="${sum}"]`).getBoundingClientRect();
        out.onJoint = Math.abs(plate.x + plate.width / 2 - (bead.x + bead.width / 2)) < 1.5 &&
                      Math.abs(plate.y + plate.height / 2 - (bead.y + bead.height / 2)) < 1.5; }

      /* 3: the note on a merge's way out wears its gradient, not its
         first colour. */
      applyEdit(()=>{
        workingNodes.push(['g112a', 'Red', null, null, null, null, {pos: [0, 800], colors: ['#ff0000']}]);
        workingNodes.push(['g112b', 'Blue', null, null, null, null, {pos: [300, 800], colors: ['#0000ff']}]);
        workingNodes.push(['g112m', 'Both', ['g112a', 'g112b'], null, null, null, {merge: true, pos: [150, 1100]}]);
        EDGE_STYLES.push({from: '', to: 'g112m', note: 'Out', notePos: 'onLine'});
      });
      await wait(80);
      { const out1 = document.querySelector('.edge.amalgam-out[data-to="g112m"]');
        const note = document.querySelector('.edge-note[data-from=""][data-to="g112m"] text');
        out.outPaint = out1 && out1.getAttribute('stroke');
        out.noteFill = note && (note.getAttribute('fill') || getComputedStyle(note).fill);
        /* …a sweep of its own, across it, not a window onto the line's
           (the owner's comment on the preview). */
        const ref = id=> (/#([^"')]+)/.exec(id || '') || [])[1];
        const own = ref(out.noteFill) && document.getElementById(ref(out.noteFill));
        out.ownSweep = !!own && ref(out.noteFill) !== ref(out.outPaint) && own.getAttribute('gradientUnits') !== 'userSpaceOnUse' &&
                       own.querySelectorAll('stop').length === document.getElementById(ref(out.outPaint)).querySelectorAll('stop').length;
        out.gradNote = !!out.outPaint && /^url\(/.test(out.outPaint) && out.ownSweep; }

      /* 4: the maker shows its figures as pictures, asks no size, and
         sets the outline from menus with no words. */
      applyEdit(()=>{ delete SETTINGS.nodeTemplates; });
      openMaker();
      await wait(40);
      const mk2 = document.getElementById('makerOverlay');
      const figs = mk2.querySelectorAll('.maker-figure');
      out.figures = figs.length > 5 && [...figs].every(b=> b.querySelector('svg') && !b.textContent.trim()) && !mk2.querySelector('select.maker-figure');
      out.noSize = !mk2.querySelector('.maker-w, .maker-h');
      mk2.querySelector('.maker-figure[data-value="decision"]').click();
      const face = mk2.querySelector('.maker-border .style-bar-drop-face');
      face.click();
      const dashedPicture = barDrop.querySelector('button[data-value="dashed"]').innerHTML;
      barDrop.querySelector('button[data-value="dashed"]').click();
      mk2.querySelector('.maker-corners button').click();
      /* The face shows the dashed line's picture (drawn since 14.12, where it was ╌╌). */
      out.outlineDrops = !mk2.querySelector('select') && !!face.querySelector('svg') &&
                         face.innerHTML === dashedPicture &&
                         makerDraft.opts.figure === 'decision' && makerDraft.opts.border === 'dashed' && makerDraft.opts.square === false;
      closeMaker();

      /* 5: a node's colours inside are its Fill, in every menu. */
      out.fillEditor = document.querySelector('label[for="editBgInput"]').textContent === 'Fill';
      openPresetMenu('rect');
      const bgRow = document.querySelector('#addFabPresets .preset-col[data-key="bg"] .preset-label');
      out.fillPreset = !!bgRow && bgRow.textContent === 'Fill';
      openPresetMenu(null);
      return out;
    });
    check('a picked lever has no frame and glows, as any picked entry does (1.12, evening)', r.leverFrame, JSON.stringify(r.frame));
    check('a lever has a range and a step, which say how many positions there are, and its block writes the value (1.12)',
          r.fields && r.rangeKept && r.inks && r.blockShows === '0' && r.blockNext === '0.5',
          JSON.stringify([r.fields, r.range, r.inks, r.blockShows, r.blockNext]));
    check('a number is no smaller than a cell of the chart (1.12)', r.cell);
    check('a sum\'s lines offer no Unmerge (1.12)', r.noUnmerge);
    check('a sum\'s operator is picked from a list, and stands on the joint (1.12)', r.opDrop && r.opPicked && r.onJoint,
          JSON.stringify([r.opDrop, r.opPicked, r.onJoint]));
    check('the note on a merge\'s way out wears its gradient, swept across the note itself (1.12)', r.gradNote, JSON.stringify([r.outPaint, r.noteFill]));
    check('the maker shows figures as pictures, asks no size, and sets the outline from menus without words (1.12)',
          r.figures && r.noSize && r.outlineDrops, JSON.stringify([r.figures, r.noSize, r.outlineDrops]));
    check('the colours inside an entry are its Fill (1.12)', r.fillEditor && r.fillPreset, JSON.stringify([r.fillEditor, r.fillPreset]));
  });

  await scenario("the owner's list of 1.12, evening: a Node manager, My shapes folded and offered in My files, a file's format, a fold pressed twice, another's grips kept away, an end carried to its entry's own port, a tag dropped on an entry, a colour taken for the pencil, AND, OR and NOT in a scenario, a narrow gap gone round", async () => {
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
    check('the menu of kinds is the Node manager (1.12, evening)', r.manager);
    check('the figure menu folds, Templates is My shapes, and its upload is a + in its head (1.12, evening)', r.shapes);
    check('a file in My files says its format (1.12, evening)', JSON.stringify(r.formats) === '["png","jpg","woff2"]', JSON.stringify(r.formats));
    check('a fold pressed again while it closes ends open (1.12, evening)', r.foldRace);
    check('with one entry picked, another\'s grips and bars stay away (1.12, evening)', r.elsewhere);
    check('a tag dropped on an entry tags that entry, or the selection it is in (1.12, evening)', r.dropOnto);
    check('an end carried to its entry\'s own port takes it, and changes places with the end there (1.12, evening)', r.portSwap, JSON.stringify(r.ports));
    check('a colour taken is the pencil\'s until it is given back (1.12, evening)', r.taken && r.given);
    check('in a scenario AND binds before OR, and NOT turns a condition round (1.12, evening)',
          JSON.stringify(r.logic) === '[true,false,true,true,false]', JSON.stringify(r.logic));
    check('two ports facing across a narrow gap leave the head its whole stretch (1.12, evening)', r.headWhole, JSON.stringify(r.runs));
  });

  await scenario("the owner's list of 4.12: a switch set up from its bar and travelling left to right, an operator on every joint of a sum, a note kept to its side round a bend, a connector kept picked when its end lands, the corner grip over the strips, the sun and the moon, the studio under its key and a number set, one port lit at a time, a custom entry from the preset, its size in cells, a border's weight, a template of several pieces", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};

      /* 1: a switch is set up from its own bar, not a right click; it
         travels from left to right, first position leaning left (5.12);
         it has one look, whatever was chosen. */
      applyEdit(()=>{
        workingNodes.push(['lv1', '', null, null, null, null, {pos: [7000, 7000], size: [64, 64], switch: {look: 'dial', at: 1}}]);
        workingNodes.push(['lv2', '', null, null, null, null, {pos: [7200, 7000], size: [64, 64], switch: {look: 'lever', count: 3, side: 'left'}}]);
      });
      await wait(60);
      const tipOf = id=>{ const g = document.querySelector(`.node[data-id="${id}"]`); const n = nodes.get(id);
        return +g.querySelector('.lever-knob').getAttribute('cx') - (n.x + n.w / 2); };
      /* lv1 stands at the last of two: right. lv2 at the first of three,
         with a lean of its own from 4.12 that no longer counts: left. */
      out.lean = [tipOf('lv1') > 1, tipOf('lv2') < -1,
                  !document.querySelector('.lever-face.look-dial, .lever-stop')];
      flipLever('lv2'); await wait(40);
      out.lean.push(Math.abs(tipOf('lv2')) < 0.5);
      selectNode('lv1'); await wait(60);
      openTouchMenu(10, 10, true);
      out.noRightClick = !document.querySelector('#touchMenu [data-act="switch"]:not([hidden])');
      closeTouchMenu();
      openStyleBar({kind: 'node', id: 'lv1'}); await wait(30);
      const lvRow = styleBar.querySelector('.style-bar-group[data-group="lever"]');
      out.onBar = !!lvRow && !lvRow.hidden;
      if(out.onBar){ applyStyleBar('lever', 'settings'); await wait(40); }
      out.menuOpen = !document.getElementById('switchMenu').hidden && !!document.querySelector('#switchMenu .lever-inks');
      /* No choice of which way it leans (5.12). */
      out.leftKept = !document.querySelector('#switchMenu .lever-lean');
      out.rightDropped = true;
      out.noLooks = !document.querySelector('#switchMenu .lever-look-btn');
      closeSwitchMenu();
      /* …and lit as one drawing: the glow is the whole face's. */
      selectNode('lv1'); await wait(40);
      out.oneGlow = /drop-shadow/.test(getComputedStyle(document.querySelector('.node[data-id="lv1"] .lever-face')).filter) &&
                    getComputedStyle(document.querySelector('.node[data-id="lv1"] .lever-knob')).filter === 'none';
      deselect();

      /* 2: a sum of three has an operator on each of its joints, not
         every one on the same. */
      applyEdit(()=>{
        workingNodes.push(['m4a', '1', null, null, null, null, {pos: [8000, 8000], math: 'number'}]);
        workingNodes.push(['m4b', '2', null, null, null, null, {pos: [8160, 8000], math: 'number'}]);
        workingNodes.push(['m4c', '3', null, null, null, null, {pos: [8320, 8000], math: 'number'}]);
        workingNodes.push(['m4s', '', ['m4a', 'm4b', 'm4c'], null, null, null, {pos: [8160, 7840], math: 'result', merge: true}]);
        ['m4a', 'm4b', 'm4c'].forEach(f=> EDGE_STYLES.push({from: f, to: 'm4s', note: '+'}));
      });
      await wait(80);
      const plates = [...document.querySelectorAll('.edge-note[data-to="m4s"] .edge-note-plate')].map(p=>{ const b = p.getBoundingClientRect(); return Math.round(b.x + b.width / 2); });
      out.plates = plates;
      /* The middle number lands right under the joint, which both
         stretches meeting there used to take. */
      out.ownJoints = plates.length === 2 && Math.abs(plates[0] - plates[1]) > 8;

      /* 3: a note carried round a bend keeps to its side of the line. */
      const L = [{x: 0, y: 0}, {x: 100, y: 0}, {x: 100, y: 100}], U = [{x: 0, y: 100}, {x: 100, y: 100}, {x: 100, y: 0}];
      out.turns = [noteSideTurn(L, 0.25, 0.75), noteSideTurn(U, 0.25, 0.75), noteSideTurn(L, 0.1, 0.4)];

      /* 5: a picked connector whose end lands on another port is still
         picked, with its menu. */
      applyEdit(()=>{
        workingNodes.push(['pa', 'Alpha', null, null, null, null, {pos: [9500, 7000]}]);
        workingNodes.push(['pb', 'Beta', 'pa', null, null, null, {pos: [9800, 7150], ports: {top: 2, right: 2, left: 1}, size: [120, 60]}]);
      });
      await wait(60);
      edgeSelection.set(calloutEdgeKey('pa', 'pb'), {from: 'pa', to: 'pb'});
      paintEdgePick();
      portMove = {from: 'pa', to: 'pb', end: 'to', id: 'pb', hit: {side: 'right', port: 1}, picked: true};
      window.dispatchEvent(new MouseEvent('mouseup'));
      await wait(60);
      out.keptPicked = edgeSelection.has(calloutEdgeKey('pa', 'pb')) && edgePopover.classList.contains('open') &&
                       edgeStyleFor('pa', 'pb').toSide === 'right';
      edgePopover.classList.remove('open');
      edgeSelection.clear(); paintEdgePick();

      /* 6: the corner grips lie over the side strips, and the style bar's
         bridge stops short of them. */
      selectNode('pa'); nodeControlsOn('pa'); await wait(60);
      { const ctl = document.querySelector('.node[data-id="pa"] .node-controls');
        const kids = [...ctl.children];
        const lastStrip = kids.map(c=> c.classList.contains('node-handle')).lastIndexOf(true);
        const firstGrip = kids.findIndex(c=> c.classList.contains('node-resize'));
        out.gripsOver = firstGrip > lastStrip;
        openStyleBar({kind: 'node', id: 'pa'}); await wait(30);
        out.bridge = parseFloat(styleBar.style.getPropertyValue('--bridge-l')) > 0; }
      deselect();

      /* 7: the light theme shows a sun, the dark one the moon. */
      const shown = sel=> getComputedStyle(document.querySelector('#themeToggle ' + sel)).display !== 'none';
      const wasDark = themeIsDark();
      setTheme(false); await wait(20);
      out.sun = shown('.theme-sun') && !shown('.theme-moon');
      setTheme(true); await wait(20);
      out.moon = shown('.theme-moon') && !shown('.theme-sun');
      setTheme(wasDark);

      /* 8: the studio opens under its key; set number puts a number into
         a number entry, and the sum it feeds counts with it. */
      document.getElementById('studioToggle').click(); await wait(80);
      { const p = document.getElementById('studioPanel').getBoundingClientRect(), b = document.getElementById('studioToggle').getBoundingClientRect();
        out.underKey = p.top >= b.bottom - 1 && p.right < window.innerWidth - 4; }
      document.getElementById('studioToggle').click(); await wait(40);
      out.sumBefore = nodes.get('m4s').label;
      scenarioSteps([{do: 'set', node: 'm4a', value: 10}], 0);
      await wait(40);
      out.sumAfter = nodes.get('m4s').label;
      out.notOnWords = (scenarioSteps([{do: 'set', node: 'pa', value: 3}], 0), nodes.get('pa').label === 'Alpha');
      scenariosReset();
      out.sumBack = nodes.get('m4s').label === out.sumBefore;

      /* 9: on an entry with ports of its own, the port under the pointer
         is lit, and no other. */
      selectNode('pb'); nodeControlsOn('pb'); await wait(60);
      { const g = document.querySelector('.node[data-id="pb"]');
        const ports = [...g.querySelectorAll('.fixed-port[data-side="top"]')];
        const c = ports[1], m = viewport.getScreenCTM(), pt = svg.createSVGPoint();
        pt.x = +c.getAttribute('cx'); pt.y = +c.getAttribute('cy');
        const s = pt.matrixTransform(m);
        litPortNear(g, 'top', {clientX: s.x, clientY: s.y});
        out.oneLit = ports.length === 2 && g.querySelectorAll('.fixed-port.lit').length === 1 && c.classList.contains('lit');
        litPortNear(g, null);
        out.unlit = !g.querySelector('.fixed-port.lit'); }
      deselect();
      /* …the preset of an ordinary entry makes a custom one of itself… */
      openPresetMenu('rect'); await wait(60);
      out.presetButton = !!document.querySelector('.preset-to-custom');
      openPresetMenu(null);
      /* …and the maker's size and ports are each behind a switch, the
         size counted in cells of the grid. */
      openMaker(null, {}); await wait(60);
      { const sw = [...document.querySelectorAll('#makerOverlay .toggle-switch')];
        out.makerSwitches = sw.length;
        out.cellsHidden = !document.querySelector('#makerOverlay .maker-cells') || !document.querySelector('#makerOverlay .maker-cells').offsetParent; }
      closeMaker();

      /* 10: a border's weight is the entry's own, and stock is nothing. */
      applyEdit(()=>{ workingNodes.push(['bw1', 'Heavy', null, null, null, null, {pos: [7000, 7400], borderW: 3.2}]); });
      await wait(40);
      out.weight = getComputedStyle(document.querySelector('.node[data-id="bw1"] > rect:not(.node-hover-pad)')).strokeWidth;
      selectNode('bw1'); openStyleBar({kind: 'node', id: 'bw1'}); await wait(30);
      out.weightRow = !styleBar.querySelector('.style-bar-group[data-group="borderW"]').hidden;
      applyStyleBar('borderW', String(NODE_BORDER_W)); await wait(30);
      out.stockIsNothing = !('borderW' in workingEntry('bw1').entry[6]);
      deselect();

      /* 11: a template of several closed pieces draws each piece, and
         each is the entry's to press, with one glow. */
      const d = 'M0 0 L100 0 L100 40 L0 40 Z M10 60 L40 60 L40 100 L10 100 L10 60 M60 60 L90 60 L90 100 L60 100 L60 60';
      applyEdit(()=>{ workingNodes.push(['tp', 'Pieces', null, null, null, null, {pos: [7400, 7400], figure: {name: 'T', d, ar: 1}, size: [120, 120]}]); });
      await wait(60);
      selectNode('tp'); flyToNode('tp'); await wait(400);
      { const g = document.querySelector('.node[data-id="tp"]');
        const parts = [...g.querySelectorAll(':scope > path.figure-part')];
        out.pieces = parts.length;
        out.piecesHit = parts.every(p=>{ const b = p.getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
          return !!e && !!e.closest('.node[data-id="tp"]'); });
        out.oneHalo = g.querySelectorAll('.node-halo').length === 1; }
      deselect();
      return out;
    });
    check('a switch travels from left to right, in one look, set up from its bar and not a right click (4.12, 5.12)',
          r.lean.every(Boolean) && r.noRightClick && r.onBar && r.menuOpen && r.leftKept && r.rightDropped && r.noLooks,
          JSON.stringify([r.lean, r.noRightClick, r.onBar, r.menuOpen, r.leftKept, r.rightDropped, r.noLooks]));
    check('a picked switch glows as one drawing, whatever look it was given (4.12)', r.oneGlow);
    check('each operator of a sum of three stands on a joint of its own (4.12)', r.ownJoints, JSON.stringify(r.plates));
    check('a note carried round a bend keeps to its side of the line (4.12)', JSON.stringify(r.turns) === '[-1,1,1]', JSON.stringify(r.turns));
    check('a picked connector stays picked when its end lands on another port (4.12)', r.keptPicked);
    check('the corner grips lie over the side strips, and the style bar leaves them room (4.12)', r.gripsOver && r.bridge, JSON.stringify([r.gripsOver, r.bridge]));
    check('the theme button shows a sun in the light and the moon in the dark (4.12)', r.sun && r.moon);
    check('the studio opens under its key (4.12)', r.underKey);
    check('set number puts a number into a number entry, and only there, until the scenarios are reset (4.12)',
          r.sumBefore === '6' && r.sumAfter === '15' && r.notOnWords && r.sumBack, JSON.stringify([r.sumBefore, r.sumAfter, r.notOnWords, r.sumBack]));
    check('one port is lit at a time (4.12)', r.oneLit && r.unlit);
    check('the preset makes a custom entry of itself, and the maker keeps size and ports behind switches (4.12)',
          r.presetButton && r.makerSwitches >= 2 && r.cellsHidden, JSON.stringify([r.presetButton, r.makerSwitches, r.cellsHidden]));
    check('an entry\'s border has a weight of its own, and the stock one is stored as nothing (4.12)',
          r.weight === '3.2px' && r.weightRow && r.stockIsNothing, JSON.stringify([r.weight, r.weightRow, r.stockIsNothing]));
    check('a template of several pieces draws and takes a press on each, with one glow (4.12)',
          r.pieces === 2 && r.piecesHit && r.oneHalo, JSON.stringify([r.pieces, r.piecesHit, r.oneHalo]));
  });

  await scenario("the owner's list of 5.12: a cloud file's format from its type, a picture opened to look at, a clip from YouTube, a connector's weight, a heavier wavy and double border, a character's card heavier as a whole, a wavy link, every link that leads to one shown about it, a link's own mark, the caret on the words, a character's language tabs, a file taken out of My files, the keys of open panels lit, a port's catch, a whole sum lit", async () => {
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
    check('a cloud file\'s format is read from the type its drive gives (5.12)',
          JSON.stringify(r.fmt) === JSON.stringify(['png', 'jpg', 'mov', null]) || JSON.stringify(r.fmt) === JSON.stringify(['png', 'jpg', 'mov', '']), JSON.stringify(r.fmt));
    check('a double click opens a picture over the page, and Esc puts it away (5.12)', r.viewerOpen && r.viewerSrc && r.viewerShut,
          JSON.stringify([r.viewerOpen, r.viewerSrc, r.viewerShut]));
    check('a YouTube link is put in as its player, and a frame from anywhere else is not (5.12)',
          !!r.yt && r.yt.src === 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' && !r.notClip && r.foreignFrame === 0 && r.ownFrame === 1 && r.frameHtml,
          JSON.stringify([r.yt, r.notClip, r.foreignFrame, r.ownFrame, r.frameHtml]));
    check('a connector\'s weight scales its line (5.12)', r.edgeStyleW === 2 && parseFloat(r.edgeW) >= 2.4, JSON.stringify([r.edgeStyleW, r.edgeW]));
    check('a double border\'s band and a wavy one\'s line grow with its weight (5.12)', r.dbl[1] > r.dbl[0] && r.wavyW, JSON.stringify([r.dbl, r.wavyW]));
    check('a character\'s card is as heavy as its portrait (5.12)', r.cardW > 1.5, String(r.cardW));
    check('a link can be wavy and wear a mark of its own (5.12)', r.linkWavy && r.mark === 'B2', JSON.stringify([r.linkWavy, r.mark]));
    check('every link that leads to a link is shown about it, apart, each to be pressed (5.12)',
          JSON.stringify(r.shown) === '["v5x","v5y"]' || (r.shown.includes('v5x') && r.shown.includes('v5y')), JSON.stringify(r.shown));
    check('…as previews of their own (5.12)', r.previews === 2 && r.apart, JSON.stringify([r.previews, r.apart]));
    check('a character\'s card carries its language tabs and shows the one chosen (5.12)', r.chips >= 2 && /Russkiy/.test(r.cardText),
          JSON.stringify([r.chips, r.cardText.slice(0, 80)]));
    check('writing in an entry, the field is on its words (5.12)', r.caretOnWords);
    check('a file is taken out of the chart from My files, as one step undone (5.12)', r.removable && r.removed && r.back,
          JSON.stringify([r.removable, r.removed, r.back]));
    check('the keys of My files and About are lit while they are open (5.12)', r.filesLit && r.filesUnlit && r.aboutLit,
          JSON.stringify([r.filesLit, r.filesUnlit, r.aboutLit]));
    check('each port has a round catch of its own (5.12)', r.catches.length === 2 && r.catches.every(x=> x === 6), JSON.stringify(r.catches));
    check('one number of a sum lights the whole sum, and only while picked (5.12)', r.sumLit && r.sumUnlit, JSON.stringify([r.sumLit, r.sumUnlit]));
  });

  await scenario("the owner's video of 7.12: a face put on the whole field stays inside its line, an Enter at the end grows the box under the caret and keeps it grown, and the toolbar does not change its width with the face's name", async () => {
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
    check('a face put on the whole field goes inside its line, not round it (7.12)',
          /^<div><span data-font="plex"/.test(atEnter.html) && !/<span[^>]*><div>/.test(atEnter.html), atEnter.html.slice(0, 160));
    check('…an Enter at the end puts the caret in the lower half of a box grown to two lines (7.12)',
          atEnter.caretMid > atEnter.mid && atEnter.caretMid < atEnter.bottom, JSON.stringify(atEnter));
    check('…and the box stays grown after a pause in the typing (7.12)',
          afterPause.caretMid > afterPause.mid && afterPause.caretMid < afterPause.bottom, JSON.stringify(afterPause));
    check('…the face is still named, and the toolbar is one row as it was (7.12)',
          atEnter.face === 'IBM Plex Sans' && Math.abs(atEnter.bar - barBefore) < 1, JSON.stringify([atEnter.face, atEnter.bar, barBefore]));
    check('…and an empty last line is not saved, inside a run or out of it (7.12)',
          r.kept === '{{f:plex|Прчоаоaadasd}}' && r.markup === '{{f:plex|X}}', JSON.stringify(r));
  });

  await scenario("the third review (7.12): a lever and a switch from the keyboard", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      applyEdit(()=>{
        workingNodes.push(['kb1', '', null, null, null, null, {pos: [9000, 9000], size: [64, 64], switch: {look: 'lever', count: 4}}]);
        workingNodes.push(['kb2', 'On or off', null, null, null, null, {pos: [9300, 9000], switch: {}}]);
      });
      await wait(60);
      readOnlyView = true; rebuildChart(); await wait(40);
      const key = (sel, k)=>{ const t = document.querySelector(sel); t.focus(); t.dispatchEvent(new KeyboardEvent('keydown', {key: k, bubbles: true, cancelable: true})); };
      const at = ()=> nodes.get('kb1').lever.at;
      const focused = attr=> !!document.activeElement && document.activeElement.getAttribute(attr) === (attr === 'data-lever' ? 'kb1' : 'kb2');
      key('[data-lever="kb1"]', 'ArrowRight'); await wait(20);
      out.right = at() === 1 && focused('data-lever');
      /* Pressed again on what has the focus now, not found afresh. */
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'End', bubbles: true, cancelable: true})); await wait(20);
      out.end = at() === 3 && focused('data-lever');
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, cancelable: true})); await wait(20);
      out.stops = at() === 3;
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true, cancelable: true})); await wait(20);
      out.left = at() === 2;
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Home', bubbles: true, cancelable: true})); await wait(20);
      out.home = at() === 0 && document.querySelector('[data-lever="kb1"]').getAttribute('aria-valuenow') === '0';
      key('[data-switch="kb2"]', ' '); await wait(20);
      out.sw = nodes.get('kb2').switch.on === true && focused('data-switch');
      readOnlyView = false; switchFlips.clear(); switchSteps.clear(); rebuildChart();
      return out;
    });
    check('a lever answers the arrows, Home and End as the slider it says it is, and keeps the focus (7.12)',
          r.right && r.end && r.stops && r.left && r.home, JSON.stringify(r));
    check('a switch pressed from the keyboard keeps the focus (7.12)', r.sw, JSON.stringify(r));
  });

  /* A clip from a drive, played through the write service as a reader's
     browser meets it (8.12). The service is the real one (worker/, run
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
         hands the route no Range and takes the whole, as CI showed (8.12):
         there it is asked that every answer was a whole one, and that the
         service answers a Range with its part is tests/worker.js's. */
      check('…which it asked for by parts, and was answered as parts', asked.length > 0 &&
            (ENGINE === 'webkit' ? asked.every(a => /^(bytes=\d*-\d* 206|whole 200)$/.test(a)) : asked.every(a => /^bytes=\d*-\d* 206$/.test(a))),
            JSON.stringify(asked));
    } finally {
      globalThis.fetch = nodeFetch;
    }
  });

  /* A reader's press, worked out by the reckoner and drawn in place
     (readerTurned, the third review's item 3, 8.12): only what it changed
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

  /* A save in the history, opened as the chart it was, with what has
     changed since marked on it (openLookBack, the third review's item 14,
     8.12). The version is the fixture with one entry more, one fewer, one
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
       fell so that a later scenario's check counted it, 15.12). */
    const errorsBefore = errors.length;
    await page.goto(base + '#at=deadbee2', {waitUntil: 'load'});
    await page.waitForFunction(() => document.querySelector('#lookBackBar.failed'), null, {timeout: 5000}).catch(() => {});
    for(let i = errors.length - 1; i >= errorsBefore; i--) if(/status of 404/.test(errors[i])) errors.splice(i, 1);
    const c = await page.evaluate(() => ({failed: !!document.querySelector('#lookBackBar.failed'), n4: labelOf(workingNodes.find(e => idOf(e) === 'n4')), readOnly: readOnlyView}));
    check('a version that cannot be read leaves the chart as it is, and says so', c.failed && c.n4 === 'asdasd' && c.readOnly, JSON.stringify(c));
    for(let i = errors.length - 1; i >= errorsBefore; i--) if(/status of 404/.test(errors[i])) errors.splice(i, 1);
    await page.goto(base, {waitUntil: 'load'});
  });

  await scenario("the owner's list of 8.12: a space grows the box, the bar's menus side by side, a split kept apart from the entries, the switch as drawn, a bar held open by hand, and one entry joined to another more than once", async () => {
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
      out.splitApart = !file.nodes.some(n=> n.id === dot) && (file.splits || []).some(sp=> sp.id === dot && sp.from === 'l8a') && file.format === DATA_FORMAT;
      const back = chartOfJson(file);
      out.splitRead = back.nodes.some(n=> n.id === dot && n.shape === 'split' && n.parent === 'l8a');
      out.splitBar = styleBarWants(nodes.get(dot));
      selectNode(dot);
      out.splitCopied = copySelectedNode();
      // 10 (as the owner put it on 9.12): an entry of a kind with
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
    check('a space typed at the end of the words is drawn, so the box grows with it (8.12)', r.spaced);
    check('the weights go up by halves to three, two and a half among them (8.12)', r.weights === '0.5,1,1.5,2,2.5,3', r.weights);
    check('…and the corners\' button is a drawing of a sharp and a round corner (8.12)', r.cornerSvg);
    check('the caret put at the end of a line ending in a reading is after it, not in it (8.12)', r.caretOutOfRuby);
    check('a portrait is taken a little wider than chosen, and no wider than the picture (8.12)', r.bled);
    check('a switch\'s step is never nought and always fits its range, and runs down a range written from its larger end (8.12, 14.12)',
          r.laid === '1/1/3 1/1/3 -7/4.5/3 5/-2/3', r.laid);
    check('…and it is always square (8.12)', r.leverSquare);
    check('a split is kept in a list of its own in the file, and read back as the point it is (8.12)', r.splitApart && r.splitRead, JSON.stringify([r.splitApart, r.splitRead]));
    check('…with no bar of an entry\'s, and nothing to copy (8.12)', !r.splitBar && r.splitCopied === false, JSON.stringify([r.splitBar, r.splitCopied]));
    check('an entry made with Multi-connecting on is joined to the same entry again, by a connector of its own (9.12)',
          r.again === null && r.twice === '["l8s","l8s~~2"]' && r.apart && r.oneLineage === 'l8s' && r.templateKeeps,
          JSON.stringify([r.again, r.twice, r.apart, r.oneLineage, r.templateKeeps]));
    check('…two plain entries are joined once, and both connectors go with the entry (9.12)',
          typeof r.plainAgain === 'string' && r.once === '"l8t"' && r.goneWith == null,
          JSON.stringify([r.plainAgain, r.once, r.goneWith]));
    check('a double click on the bar of the thing in focus holds it open, until the focus moves (8.12)', r.pinned && r.held && r.letGo,
          JSON.stringify([r.pinned, r.held, r.letGo]));
  });

  /* ---- a fork's own site, before its first Save (0.32.0) ----
   *
   * The platform is forked, and the fork has no chart: tools/where.py
   * keeps it in data/chart.json, which is not there yet, and build.py
   * draws the empty chart and names it as nothing (NO_CHART). The owner
   * signs in, edits, and Save first asks where the chart is to be kept —
   * the fork, or any repository the app may write to (36c-place.js) — and
   * then saves on top of nothing. Later, About moves the chart, or opens
   * one kept somewhere else. Driven at the site's address, as "the page on
   * the published site" is, with the write service answered from here. */
  await scenario("a fork with no chart yet", async () => {
  if(MODE === 'src'){
    check('the site serves the built file, so there is nothing to check from src', true);
    return;
  }
  const NONE = '0'.repeat(40);
  const config = fs.readFileSync(path.join(ROOT, 'src', 'app', '00-config.js'), 'utf8');
  const SITE_ORIGIN = /^\s*site: '([^']+)'/m.exec(config)[1];
  const SITE_API = /^\s*api: '([^']*)'/m.exec(config)[1];
  const SITE_BUILT = path.join(DIR, 'site');
  const built = fs.readFileSync(path.join(SITE_BUILT, 'index.html'), 'utf8');
  const open = '<script type="application/json" id="chart-data">\n';
  const a = built.indexOf(open), b = built.indexOf('\n</script>', a + open.length);
  /* What build.py writes for a chart that is not there yet. */
  const html = (built.slice(0, a + open.length) + '{\n  "nodes": []\n}' + built.slice(b))
    .replace(/(<meta name="rizomatica-data-sha" content=")[0-9a-f]*(")/, `$1${NONE}$2`);
  const siteFile = name => /^[\w.-]+$/.test(name) && fs.existsSync(path.join(SITE_BUILT, name)) ? fs.readFileSync(path.join(SITE_BUILT, name)) : null;
  // Written in the page's own form, as the service hands over the file it keeps.
  let kept = null;
  const {chartText} = await import(require('url').pathToFileURL(path.join(ROOT, 'worker', 'node.mjs')).href).then(m => m.default);
  const api = {sha: NONE, data: 'alice/rhizome/data/chart.json@main', saves: [], places: []};
  const c = await browser.newContext({viewport: {width: 1400, height: 900}, serviceWorkers: 'block'});
  const quiet = r => r.fulfill({status: 200, contentType: 'text/css', body: ''});
  await c.route('https://fonts.googleapis.com/**', quiet);
  await c.route('https://fonts.gstatic.com/**', quiet);
  await c.route(/^https:\/\/github\.com\/[^/]+\.png/, r => r.fulfill({status: 200, contentType: 'image/png', body: TINY_PNG}));
  await c.route('https://api.github.com/**', r => r.fulfill({status: 200, headers: {'Access-Control-Allow-Origin': '*'},
    contentType: 'application/json', body: '[]'}));
  await c.route(SITE_ORIGIN + '/**', r => {
    const u = new URL(r.request().url());
    const beside = /\.(js|css)$/.exec(u.pathname) && siteFile(u.pathname.slice(1));
    if(beside) return r.fulfill({status: 200, contentType: u.pathname.endsWith('.css') ? 'text/css' : 'text/javascript', body: beside});
    return r.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: html});
  });
  await c.route(SITE_API + '/**', async r => {
    const q = r.request(), u = new URL(q.url());
    const cors = {'Access-Control-Allow-Origin': SITE_ORIGIN, 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
                  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'};
    const reply = (status, body) => r.fulfill({status, headers: cors, contentType: 'application/json', body: JSON.stringify(body)});
    if(q.method() === 'OPTIONS') return r.fulfill({status: 204, headers: cors});
    if(q.headers()['authorization'] !== 'Bearer good-session') return reply(401, {error: 'not signed in.'});
    if(u.pathname === '/me') return reply(200, {owner: true, login: 'alice', sha: api.sha, media: true, data: api.data});
    if(u.pathname === '/faults') return reply(200, {kept: true, faults: []});
    if(u.pathname === '/places') return reply(200, {data: api.data, site: 'alice/rhizome', manage: 'https://github.com/settings/installations/7',
      places: [{repo: 'alice/rhizome', branch: 'main'}, {repo: 'alice/charts', branch: 'trunk', private: true}]});
    if(u.pathname === '/place'){
      const body = JSON.parse(q.postData());
      api.places.push(body);
      if(/taken/.test(body.data)) return reply(409, {error: 'data/taken.json in alice/charts already holds a chart. Open the chart kept there, or choose another place.'});
      api.data = body.data;
      if(body.mode === 'use'){ api.sha = 'sha-of-kept'; return reply(200, {data: body.data, sha: api.sha, published: true, chart: kept}); }
      return reply(200, {data: body.data, sha: api.sha, published: true});
    }
    if(u.pathname === '/save'){
      const body = JSON.parse(q.postData());
      api.saves.push({base: body.base, chart: body.chart, data: api.data});
      if(body.base !== api.sha) return reply(409, {error: 'the repository has a newer chart.'});
      api.sha = 'sha-after-save-' + api.saves.length;
      return reply(200, {sha: api.sha, published: !/alice\/rhizome\//.test(api.data)});
    }
    return reply(404, {error: 'not found'});
  });
  await c.addInitScript(() => { try{ localStorage.setItem('rizomatica.site.session', 'good-session'); }catch(e){} });
  const site = await c.newPage();
  const errors = [];
  site.on('pageerror', e => errors.push(e.message));
  await site.goto(SITE_ORIGIN + '/');
  await site.waitForFunction(() => typeof readOnlyView !== 'undefined' && !readOnlyView, null, {timeout: 15000}).catch(() => {});
  const first = await site.evaluate(() => ({readOnly: readOnlyView, nodes: NODES.length, base: siteBase,
    place: DATA_PLACE.repo + '/' + DATA_PLACE.path + '@' + DATA_PLACE.branch}));
  check('a fork\'s site with no chart opens empty, built from nothing, and its owner gets the editor',
        !first.readOnly && first.nodes === 0 && first.base === NONE, JSON.stringify(first));
  kept = chartText({format: await site.evaluate(() => DATA_FORMAT), nodes: [{id: 'k1', label: 'Kept elsewhere'}]});
  check('and the page learns where the chart is to be kept from the service', first.place === 'alice/rhizome/data/chart.json@main', first.place);

  /* The first Save asks where. */
  const asked = await site.evaluate(async () => {
    applyEdit(()=>{ workingNodes.push(entryInMemory({id: 'n1', label: 'The first entry'})); });
    await saveNow();
    await new Promise(r => setTimeout(r, 400));
    const box = document.getElementById('aboutPlace');
    return {open: document.getElementById('aboutOverlay').classList.contains('open'), shown: !box.hidden,
            text: box.textContent, options: [...box.querySelectorAll('option')].map(o => o.value + '@' + o.dataset.branch),
            path: box.querySelector('input').value, state: document.getElementById('saveState').textContent,
            dirty: isDirty()};
  });
  check('the first Save of a chart with no home sends nothing and opens About on where it is to be kept',
        api.saves.length === 0 && asked.open && asked.shown && /no home yet/.test(asked.text) && asked.dirty
        && /Choose where the chart is kept/.test(asked.state), JSON.stringify(asked));
  check('offering the fork and every repository the app may write to, with the file it would be',
        asked.options.join() === 'alice/rhizome@main,alice/charts@trunk' && asked.path === 'data/chart.json', JSON.stringify(asked.options));

  /* A place already holding a chart is refused, and said. */
  const refused = await site.evaluate(async () => {
    const box = document.getElementById('aboutPlace');
    box.querySelector('select').value = 'alice/charts';
    box.querySelector('input').value = 'data/taken.json';
    box.querySelector('.place-buttons .editor-btn').click();
    await new Promise(r => setTimeout(r, 400));
    return {said: box.querySelector('.place-said').textContent, place: DATA_PLACE.repo};
  });
  check('a place that already holds a chart is refused, and the refusal is said', /already holds a chart/.test(refused.said)
        && refused.place === 'alice/rhizome' && api.saves.length === 0, JSON.stringify(refused));

  /* Another repository, chosen: the place is set, then the save is sent. */
  const saved = await site.evaluate(async () => {
    const box = document.getElementById('aboutPlace');
    box.querySelector('select').value = 'alice/charts';
    box.querySelector('input').value = 'chart.json';
    box.querySelector('.place-buttons .editor-btn').click();
    for(let i = 0; i < 40 && isDirty(); i++) await new Promise(r => setTimeout(r, 100));
    return {dirty: isDirty(), place: DATA_PLACE.repo + '/' + DATA_PLACE.path + '@' + DATA_PLACE.branch, base: siteBase,
            open: document.getElementById('aboutOverlay').classList.contains('open')};
  });
  const last = api.places[api.places.length - 1];
  check('choosing another repository keeps the chart there, on its own branch, and then saves it there, on top of nothing',
        last.data === 'alice/charts/chart.json@trunk' && last.mode === 'move' && api.saves.length === 1 && api.saves[0].base === NONE
        && api.saves[0].data === 'alice/charts/chart.json@trunk' && /The first entry/.test(api.saves[0].chart)
        && !saved.dirty && saved.place === 'alice/charts/chart.json@trunk' && !saved.open,
        JSON.stringify({last, saves: api.saves.map(s => s.base + ' ' + s.data), saved}));

  /* Saved, About says where it is and offers to move it or open another. */
  const later = await site.evaluate(async () => {
    document.getElementById('aboutToggle').click();
    await new Promise(r => setTimeout(r, 400));
    const box = document.getElementById('aboutPlace');
    return {text: box.textContent, buttons: [...box.querySelectorAll('.place-buttons button')].map(b => b.textContent),
            link: box.querySelector('p a').href};
  });
  check('once saved, About names the file, links it, and offers to move the chart or open another',
        /chart\.json in alice\/charts, on trunk/.test(later.text) && later.buttons.join() === 'Move the chart there,Open the chart kept there'
        && later.link === 'https://github.com/alice/charts/blob/trunk/chart.json', JSON.stringify(later));

  const opened = await site.evaluate(async () => {
    const box = document.getElementById('aboutPlace');
    box.querySelector('select').value = 'alice/rhizome';
    box.querySelector('input').value = 'data/other.json';
    box.querySelectorAll('.place-buttons button')[1].click();
    await new Promise(r => setTimeout(r, 500));
    return {labels: workingNodes.map(n => labelOf(n)), drawn: !!document.querySelector('#nodeLayer .node[data-id="k1"]'), all: [...document.querySelectorAll('#nodeLayer .node')].map(n => n.dataset.id).join(), base: siteBase, dirty: isDirty(), said: box.querySelector('.place-said').textContent,
            place: DATA_PLACE.repo + '/' + DATA_PLACE.path};
  });
  check('opening the chart kept elsewhere shows it, as saved, and saves go on top of it',
        opened.labels.join() === 'Kept elsewhere' && opened.drawn && opened.base === 'sha-of-kept' && !opened.dirty
        && opened.place === 'alice/rhizome/data/other.json' && /^Done/.test(opened.said), JSON.stringify(opened));
  check('no uncaught page errors on a fork\'s site', errors.length === 0, errors.join(' | '));
  await c.close();
  });

  /* The owner's choice of 9.12 ("Копия + оригинал"): a picture from a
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
    check('a picture from a drive is kept on the chart as a copy no longer than 2048 on its longer side, the drive\'s file beside it as its original (9.12)',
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
    check('a press on a drawing whose entry the model no longer holds carries nothing, and throws nothing (the fault list, 1.12 and 8.12)',
          r.alone === 'ok' && r.aloneState, JSON.stringify(r));
    check('…and a set naming such an entry is carried without it', r.set === 'ok' && r.carried === r.a, JSON.stringify(r));
  });

  /* The owner's list of 13.12. */
  await scenario("13.12: a port drawn to is kept, a split draws out and goes when empty, and the looks", async () => {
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
    check('a line drawn from a port of an entry\'s own leaves from that port, and those already there stay put (13.12)',
          r.portKept && r.portPinned, JSON.stringify(r.ports));
    check('a line is drawn out of a split from a port beside it (14.12)', r.drawing && r.drawnOut, JSON.stringify([r.drawing, r.drawnOut]));
    check('…carried along its line, it still goes along it', r.slides);
    check('…one styled before its style bar went is drawn as a split, in its first colour', r.plain);
    check('…and with every line out of it deleted, it goes too, in the same step of undo', r.gone && r.back, JSON.stringify([r.gone, r.back]));
    check('a picture in a set of picked entries is lit (13.12)', r.imageLit);
    check('the grid\'s key stands in the row of tools beside the hops (13.12)', r.gridInRow);
    check('a portrait\'s card lit is lit as one, round its border (13.12)', r.cardFocused && r.cardHalo && r.cardUnlit,
          JSON.stringify([r.cardFocused, r.cardHalo, r.cardUnlit]));
  });

  await scenario("14.12: a split's ports, the lever's two ends, one stroke, the + column, the bar, a card's chips and the line under the name", async () => {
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
    check('a split has four ports of its own (14.12)', r.ports === 4, String(r.ports));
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

  await scenario("15.12: on a phone a carry and a letter draw only what they change, as a whole pass would", async () => {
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

  await scenario("15.12: a group carried moves the lines inside it rather than drawing them, and everything carried moves the drawing", async () => {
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

  await scenario("15.12: a split is picked as a line is and not by a reader, its ports as an entry's, a character's card at its rim's weight", async () => {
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
      /* Its light is drawn under the lines since 19.12 (seatUnderGlows). */
      seatUnderGlows();
      const face = underGlowLayer.querySelector('.under-glow');
      out.glow = face ? getComputedStyle(face).filter : '';
      deselect(); await wait(30);

      /* Its ports are an entry's own ports: the same ring, the same weight. */
      nodeControlsOn(dot);
      const pd = document.querySelector(`.node[data-id="${dot}"] .split-port-dot`);
      out.port = [+pd.getAttribute('r'), getComputedStyle(pd).strokeWidth, pd.getAttribute('style') || ''];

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
    check('a picked split steps nothing else back (15.12)', r.dimmed === 0, String(r.dimmed));
    check('…and glows as a picked line does', /drop-shadow|sel-halo/.test(r.glow), r.glow);
    check('a split\'s ports are drawn as an entry\'s own: 2.2 across, 1.1 of ink, no colour of their own',
          r.port[0] === 2.2 && r.port[1] === '1.1px' && !/stroke/.test(r.port[2]), JSON.stringify(r.port));
    check('a character\'s card and its line are as heavy as the portrait\'s rim, at any weight',
          r.plain.every(w => Math.abs(w - r.plain[0]) < 0.01) && r.heavy.every(w => Math.abs(w - r.heavy[0]) < 0.01) && r.heavy[0] > r.plain[0],
          JSON.stringify([r.plain, r.heavy]));
    check('a reader does not pick a split', !r.readerPicked);
  });

  await scenario("15.12, evening: a split's lines inherit as drawn, one colour is no gradient, chips stand apart, a sum grows about its middle, numbers drawn, a ✕ in a manager asks", async () => {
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
    check('a line out of a split left to inherit goes on in the colour the line arrives in (15.12, evening)',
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

  await scenario("16.12: a line between two entries carried together keeps its shape, while carried and once let go", async () => {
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

  await scenario("16.12, night: a drop draws only the entries it moved, and the chart comes out as a whole pass draws it", async () => {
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

  await scenario("17.12: a line may wait a frame or two in a carry, and none waits longer, and the hand at rest sees every line in place", async () => {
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

  await scenario("17.12, evening: #fps puts a meter of a carry's frames on the page, and nothing without it", async () => {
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
  await scenario("18.12, evening: a finger's carry puts the glow out for as long as the hand is down", async () => {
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
  await scenario("18.12, night: a carry's glow drawn as pictures looks as the glow does", async () => {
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
  await scenario("19.12: everything the selection frame keeps, carried in the far view, keeps its lines and their glow", async () => {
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
    /* 19.12, night: the owner's meter said 155 of 165 — five line notes,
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

  await scenario("19.12, night: a finger pulling the selection frame puts the glow out until it lets go", async () => {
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

  await scenario("19.12, the owner's list: light under the line, a curve on a merge, switches turned, a card on its side", async () => {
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
  await scenario("17.12: Rizomatica — the wordmark is the chart's name, and what a browser kept as Rhizome is carried over once", async () => {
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

    // What a browser holds under the old name, before the page opens.
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('rhizome.lang', 'ru');
      localStorage.setItem('rhizome.theme', 'dark');
    });
    await page.reload({waitUntil: 'load'});
    await page.waitForFunction(() => typeof rebuildChart === 'function' && document.querySelector('#nodeLayer .node'));
    const first = await page.evaluate(() => ({
      theme: localStorage.getItem('rizomatica.theme'), lang: localStorage.getItem('rizomatica.lang'),
      oldKept: localStorage.getItem('rhizome.theme') === 'dark', dark: document.body.classList.contains('dark') || document.documentElement.classList.contains('dark')}));
    check('a key kept as rhizome.* is there as rizomatica.* when the page opens, and the old one is left',
          first.theme === 'dark' && first.lang === 'ru' && first.oldKept, JSON.stringify(first));
    // Removed on purpose by the new page, it stays removed.
    await page.evaluate(() => localStorage.removeItem('rizomatica.lang'));
    await page.reload({waitUntil: 'load'});
    await page.waitForFunction(() => typeof rebuildChart === 'function' && document.querySelector('#nodeLayer .node'));
    const second = await page.evaluate(() => localStorage.getItem('rizomatica.lang'));
    check('and one the new page removed does not come back from its old name', second === null, second);
  });

  await scenario("21.12: what the chart is called goes with its Save", async () => {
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

  await scenario("21.12: whose a file is — said under it, kept with it, and a reader keeps none of it", async () => {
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
  await scenario("22.12: a card's light as its portrait's, a lever turned about its middle, the sheet on the keys, a split's colours from its sides, a pop-up card", async () => {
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

  await scenario("22.12, the fifth review: a pop-up card with no words, and every setting carried by Import", async () => {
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

  await scenario("22.12, the fifth review's proposals: halos that go with their entries, throws that are told, a file made from values", async () => {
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
        && file.edgeStyles.length === EDGE_STYLES.length && JSON.stringify(file) === JSON.stringify(chartFileOf());
      out.noRegions = !/@@EDIT/.test(text) && typeof chartDataOnly === 'undefined' && typeof serializeNodes === 'undefined';
      return out;
    });
    check('a halo\'s filter is there while its entry is lit, and goes with the entry', out.lit && out.gone && out.othersKept, JSON.stringify(out));
    check('a throw the page catches to go on is told, as a warning off the site', out.told, JSON.stringify(out));
    check('the chart\'s file is made from the page\'s values, with no JavaScript written on the way', out.fromValues && out.noRegions, JSON.stringify(out));
  });

  await scenario("23.12, the owner's list: a split all colour, a glow from the border, hops over, ends onto other entries, a sum's sign", async () => {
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

/* tests/scenarios/08-reckoner.js
 *
 * Charts that count: scenarios and their triggers, levers, switches, sums
 * and their operators, and the studio that makes them.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */

  /* What the chart is called and what it is about are the chart's
     (settings.title, settings.description, settings.about), written in
     About and carried with it — not the platform's words in index.html and
     build.py, which every copy of the platform published as its own. */
  /* Scenarios that come back into view, see
     what covers them, set each other off and wait; bold and italic
     citations; a field spaced to the drawing's letters; the phone's
     status beside Save, and a toolbar that does not blank while the bar
     folds; the reader's book and the layers. */
  await scenario("scenarios in sight, in chains and on timers, citations' face, the field's spacing, the phone's bar", async () => {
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
  check('the studio offers its ten triggers (a lever\'s position and a number among them) and a step\'s seconds, and keeps them with the chart',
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

  await scenario("scenarios named and folded, Aa, small capitals, the ... menu, a lever, numbers that add up, a history that says what, two fingers past the area tool", async () => {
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
      document.querySelector('#studioPanel .scn-fold').click(); await wait(FOLD_MS + 120);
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
      /* One look, whatever was chosen: the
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
    check('the fonts in My files are marked Aa, not AA', r.aa);
    check('small capitals: a button after strike, written {{c|…}} and drawn small-caps',
          r.capsAfterStrike && r.capsOn && r.capsMarkup === 'hello {{c|world}}' && r.capsDrawn, JSON.stringify([r.capsAfterStrike, r.capsOn, r.capsMarkup, r.capsDrawn]));
    check('a scenario is named Scenario N until it is given a name, keeps the name, and folds to its top row',
          r.names.join('|') === 'Scenario 1|Opening' && r.named === 'First' && r.folded, JSON.stringify([r.names, r.named, r.folded]));
    check('the + menu ends in a flat ..., and Link, Switch and Math stand only in its card until picked there, where the program\'s own kinds are too',
          r.moreLast && r.linkHidden && r.specials === 'rect,ellipse,textbox,image,link,switch,math' && r.linkShown && r.linkGone,
          JSON.stringify([r.moreLast, r.linkHidden, r.specials, r.linkShown, r.linkGone]));
    check('a template is Custom N, stands in the column once picked in the card, and is renamed there',
          /^Custom \d+$/.test(r.tplName) && r.tplInColumn && r.tplRenamed === 'Splitter', JSON.stringify([r.tplName, r.tplInColumn, r.tplRenamed]));
    check('a switch is a lever with no words, of so many positions, in its look and each position\'s colour, round after the last',
          r.leverNoEditor && r.leverDrawn && r.leverMoved && r.leverRound && r.pillStill,
          JSON.stringify([r.leverNoEditor, r.leverDrawn, r.leverInk0, r.leverMoved, r.leverRound, r.pillStill]));
    check('two numbers joined make a result of their own with a + on each, counted in reading order with the operators on the connectors',
          r.sumMade && r.sum === '12' && r.plus === '++' && r.product === '17', JSON.stringify([r.sumMade, r.sum, r.plus, r.product]));
    check('a sum is counted as a calculator counts it: powers, then × ÷ %, then + −',
          JSON.stringify(r.reckon) === JSON.stringify([17, 14, 512, 1, 7]), JSON.stringify(r.reckon));
    check('a lever moves by a double press in the editor, and a single one only picks it',
          r.leverOne === 0 && r.leverTwo === 1, JSON.stringify([r.leverOne, r.leverTwo]));
    check('a new entry\'s id is n and the next number, whatever its words', r.shortIds, JSON.stringify(r.newIds));
    check('a chart from before has its ids made short everywhere they are held, and an address to an old id still finds it',
          r.migrated, JSON.stringify(r.migDetail));
    check('a result takes no words, its connectors no split and no callout, and a number only a number',
          r.resultNoEditor && r.noSplit && r.noCallout && r.numberKept &&
          JSON.stringify(r.mathFns) === JSON.stringify([-3.5, null, '×', null]),
          JSON.stringify([r.resultNoEditor, r.noSplit, r.noCallout, r.numberKept, r.mathFns]));
    check('the history reads what a save did to which entry', r.history);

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
      check('with the area tool in the hand two fingers still move the map, and the frame begun is let go',
            Math.abs(after.v[0]) > 40 && Math.abs(after.v[1]) > 20 && !after.area, JSON.stringify(after));
    } finally {
      await phone.close();
    }
  });
  await scenario("a lever as sketched, numbers their own size and counted as typed, one operator, a result placed by room, small capitals spaced, two more triggers, the specials in a window, the frame kept from afar, the preset as one bar", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};
      /* 1: the lever — no box round it, its position written on its block. */
      const lv = addEntryOfStyle('switch', {x: 0, y: 0});
      await wait(80);
      const g = ()=> document.querySelector(`.node[data-id="${lv}"]`);
      /* Picked, it glows; no frame. */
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
      const mk = (id, v, x, y)=> applyEdit(()=>{ workingNodes.push([id, v, null, null, null, null, {pos: [x, y], math: 'number'}]); });
      mk('m30a', '7', 400, 400); mk('m30b', '5', 560, 400);
      out.ownSize = nodes.get('m30a').w < 30 && nodes.get('m30a').h < 30;
      /* …and a size set by hand holds, as any entry's. */
      applyEdit(()=>{ workingNodes.push(['m30s', '9', null, null, null, null, {pos: [400, 300], math: 'number', size: [64, 40]}]); });
      out.ownSize = out.ownSize && nodes.get('m30s').w === 64 && nodes.get('m30s').h === 40;
      applyEdit(()=>{ workingNodes.splice(workingNodes.findIndex(e=> idOf(e) === 'm30s'), 1); });
      selectNode('m30a');
      out.noDrawer = !document.getElementById('detail').classList.contains('open');
      connectNodes('m30a', 'm30b');
      const sum = selectedId, sn = nodes.get(sum);
      const a = nodes.get('m30a'), b = nodes.get('m30b');
      const mid = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
      out.above = Math.abs(sn.x + sn.w / 2 - mid) < 3 && sn.y + sn.h < a.y && !sn.bar;
      out.oneOp = document.querySelectorAll(`.edge-note[data-to="${sum}"]`).length === 1 && sn.mathFirst === 'm30a';
      /* …standing on the joint where the two lines meet, in the place
         of its point. */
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
      /* …with the + menu kept behind it. */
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
    check('a lever is a block with its position on it and a stick, with no box round it',
          r.leverBare && r.leverPicked && r.leverNum === '1' && r.leverNum2 === '2', JSON.stringify([r.leverBare, r.leverPicked, r.leverNum, r.leverNum2]));
    check('the operator stands on the joint of its two lines, where its point was', r.overJoint);
    check('a number is its own size and opens no drawer; a sum stands over its middle with one operator, counts as it is typed, and goes with its line in one undo',
          r.ownSize && r.noDrawer && r.above && r.oneOp && r.live && r.resultGone && r.oneUndo,
          JSON.stringify([r.ownSize, r.noDrawer, r.above, r.oneOp, r.live, r.resultGone, r.oneUndo]));
    check('with no room over two numbers their sum goes under the bar, between them', r.between, JSON.stringify(r.s2));
    check('small capitals are measured as small capitals, so the gaps stay', r.caps);
    check('a scenario can wait for a lever\'s position or a number, each with its value in the studio', r.triggers && r.valueField,
          JSON.stringify([r.triggers, r.valueField]));
    check('the special entries open in a window over the chart, and Escape shuts it', r.window);
    check('what the selection frame holds stays drawn when the chart is seen from afar', r.kept);
    check('a preset is the colours and one bar of the style bar\'s menus, the face as the text toolbar has it, only what the kind has', r.preset && r.presetCharacter,
          JSON.stringify([r.preset, r.presetCharacter]));
  });

  await scenario("a lever framed as a caption is and given a range and a step, numbers no smaller than a cell, no Unmerge on a sum, its operator picked and standing on the joint, a merge's notes in its gradient, a maker of pictures, Fill", async () => {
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
      /* The range is two fields, the dash between them. */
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
        // …the values on their squares.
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
      /* The face shows the dashed line's picture (drawn, where it was ╌╌). */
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
    check('a picked lever has no frame and glows, as any picked entry does', r.leverFrame, JSON.stringify(r.frame));
    check('a lever has a range and a step, which say how many positions there are, and its block writes the value',
          r.fields && r.rangeKept && r.inks && r.blockShows === '0' && r.blockNext === '0.5',
          JSON.stringify([r.fields, r.range, r.inks, r.blockShows, r.blockNext]));
    check('a number is no smaller than a cell of the chart', r.cell);
    check('a sum\'s lines offer no Unmerge', r.noUnmerge);
    check('a sum\'s operator is picked from a list, and stands on the joint', r.opDrop && r.opPicked && r.onJoint,
          JSON.stringify([r.opDrop, r.opPicked, r.onJoint]));
    check('the note on a merge\'s way out wears its gradient, swept across the note itself', r.gradNote, JSON.stringify([r.outPaint, r.noteFill]));
    check('the maker shows figures as pictures, asks no size, and sets the outline from menus without words',
          r.figures && r.noSize && r.outlineDrops, JSON.stringify([r.figures, r.noSize, r.outlineDrops]));
    check('the colours inside an entry are its Fill', r.fillEditor && r.fillPreset, JSON.stringify([r.fillEditor, r.fillPreset]));
  });

  await scenario("a switch set up from its bar and travelling left to right, an operator on every joint of a sum, a note kept to its side round a bend, a connector kept picked when its end lands, the corner grip over the strips, the sun and the moon, the studio under its key and a number set, one port lit at a time, a custom entry from the preset, its size in cells, a border's weight, a template of several pieces", async () => {
    const r = await page.evaluate(async ()=>{
      const wait = ms=> new Promise(ok=> setTimeout(ok, ms));
      const out = {};

      /* 1: a switch is set up from its own bar, not a right click; it
         travels from left to right, first position leaning left;
         it has one look, whatever was chosen. */
      applyEdit(()=>{
        workingNodes.push(['lv1', '', null, null, null, null, {pos: [7000, 7000], size: [64, 64], switch: {look: 'dial', at: 1}}]);
        workingNodes.push(['lv2', '', null, null, null, null, {pos: [7200, 7000], size: [64, 64], switch: {look: 'lever', count: 3, side: 'left'}}]);
      });
      await wait(60);
      const tipOf = id=>{ const g = document.querySelector(`.node[data-id="${id}"]`); const n = nodes.get(id);
        return +g.querySelector('.lever-knob').getAttribute('cx') - (n.x + n.w / 2); };
      /* lv1 stands at the last of two: right. lv2 at the first of three,
         with a lean of its own that no longer counts: left. */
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
      /* No choice of which way it leans. */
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
    check('a switch travels from left to right, in one look, set up from its bar and not a right click',
          r.lean.every(Boolean) && r.noRightClick && r.onBar && r.menuOpen && r.leftKept && r.rightDropped && r.noLooks,
          JSON.stringify([r.lean, r.noRightClick, r.onBar, r.menuOpen, r.leftKept, r.rightDropped, r.noLooks]));
    check('a picked switch glows as one drawing, whatever look it was given', r.oneGlow);
    check('each operator of a sum of three stands on a joint of its own', r.ownJoints, JSON.stringify(r.plates));
    check('a note carried round a bend keeps to its side of the line', JSON.stringify(r.turns) === '[-1,1,1]', JSON.stringify(r.turns));
    check('a picked connector stays picked when its end lands on another port', r.keptPicked);
    check('the corner grips lie over the side strips, and the style bar leaves them room', r.gripsOver && r.bridge, JSON.stringify([r.gripsOver, r.bridge]));
    check('the theme button shows a sun in the light and the moon in the dark', r.sun && r.moon);
    check('the studio opens under its key', r.underKey);
    check('set number puts a number into a number entry, and only there, until the scenarios are reset',
          r.sumBefore === '6' && r.sumAfter === '15' && r.notOnWords && r.sumBack, JSON.stringify([r.sumBefore, r.sumAfter, r.notOnWords, r.sumBack]));
    check('one port is lit at a time', r.oneLit && r.unlit);
    check('the preset makes a custom entry of itself, and the maker keeps size and ports behind switches',
          r.presetButton && r.makerSwitches >= 2 && r.cellsHidden, JSON.stringify([r.presetButton, r.makerSwitches, r.cellsHidden]));
    check('an entry\'s border has a weight of its own, and the stock one is stored as nothing',
          r.weight === '3.2px' && r.weightRow && r.stockIsNothing, JSON.stringify([r.weight, r.weightRow, r.stockIsNothing]));
    check('a template of several pieces draws and takes a press on each, with one glow',
          r.pieces === 2 && r.piecesHit && r.oneHalo, JSON.stringify([r.pieces, r.piecesHit, r.oneHalo]));
  });

  await scenario("a lever and a switch from the keyboard", async () => {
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
    check('a lever answers the arrows, Home and End as the slider it says it is, and keeps the focus',
          r.right && r.end && r.stops && r.left && r.home, JSON.stringify(r));
    check('a switch pressed from the keyboard keeps the focus', r.sw, JSON.stringify(r));
  });

  await scenario("a sum's sign drawn in strokes, its operator in the colours that meet there, and a number's own colour from the bar", async () => {
    const r = await page.evaluate(async ()=>{
      const out = {};
      const wait = ms=> new Promise(res=> setTimeout(res, ms));
      applyEdit(()=>{
        workingNodes.push(['mc1', '2', null, null, null, null, {pos: [9000, 9000], math: 'number', colors: ['#cc2222']}]);
        workingNodes.push(['mc2', '3', null, null, null, null, {pos: [9200, 9000], math: 'number', colors: ['#2266cc']}]);
      });
      await wait(60);
      connectNodes('mc1', 'mc2'); await wait(120);
      const rid = EDGE_STYLES.find(s=> s.from === 'mc2' && s.note === '+').to;
      const g = document.querySelector(`.edge-note[data-from="mc2"][data-to="${rid}"]`);
      const sign = g && g.querySelector('.edge-note-sign');
      /* The sign is the bar's own glyph, not a letter of a face. */
      out.strokes = !!sign && !g.querySelector('text') && /^M[\d.]+ [\d.]+V/.test(sign.getAttribute('d'));
      const grad = id=> id && document.getElementById(id.replace(/^url\(["']?#|["']?\)$/g, ''));
      const stops = el=>{ const q = grad(el); return q ? [...q.querySelectorAll('stop')].map(s=> s.getAttribute('stop-color')) : []; };
      const signInks = stops(sign && sign.style.stroke);
      out.signGradient = signInks.includes('#cc2222') && signInks.includes('#2266cc');
      const plate = g && g.querySelector('.edge-note-plate');
      out.frameGradient = !!plate && /url\(/.test(plate.style.stroke);
      /* A number's colour, typed into the bar. */
      selectNode('mc1'); styleBarTarget = {kind: 'node', id: 'mc1'}; syncStyleBarRows();
      const row = styleBar.querySelector('.style-bar-group[data-group="mathInk"]');
      out.row = !!row && !row.hidden;
      const input = row && row.querySelector('.hex-input');
      if(input){ input.value = '#118833'; input.dispatchEvent(new Event('input')); }
      await wait(80);
      out.typed = (optsOf(workingEntry('mc1').entry).colors || [])[0] === '#118833';
      styleBarTarget = {kind: 'node', id: 'mc2'}; syncStyleBarRows();
      applyEdit(()=>{ workingNodes.push(['mc3', 'plain', null, null, null, null, {pos: [9000, 9300]}]); });
      styleBarTarget = {kind: 'node', id: 'mc3'}; syncStyleBarRows();
      out.notOthers = row.hidden;
      deselect();
      return out;
    });
    check('a sum\'s sign is drawn in strokes, as the bar\'s glyphs are', r.strokes, JSON.stringify(r));
    check('…and it and its frame wear the colours of the numbers that meet at it', r.signGradient && r.frameGradient, JSON.stringify(r));
    check('a number takes its own colour from the bar, which no other entry shows', r.row && r.typed && r.notOthers, JSON.stringify(r));
  });


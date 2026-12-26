/* tests/scenarios/11-by-hand.js — the main paths, pressed as a person does.
 *
 * Every other scenario in the suite works the page from inside: it calls
 * `selectNode`, `applyEdit`, `flipSwitch` and asks the model what came of
 * it. That is quick and exact, and it says nothing about whether the
 * button is there, whether a press reaches it through whatever lies on
 * top, or whether the key a person presses is the one the code listens
 * for. These do it the other way round (the third review's item 12):
 * Playwright's locators, clicks, the wheel, a drag and the keyboard, on
 * the paths a reader and the owner take most — and the page is asked only
 * what a person would see, or, where the screen cannot say it, the one
 * value that shows it.
 *
 * Their names start "hands-on", so `--only=hands-on` runs all of them.
 *
 * Run by tests/regression.js, inside its main(), which is why the names
 * here are free: see SCENARIO_FILES there. */
  const entry = id => page.locator(`#nodeLayer .node[data-id="${id}"]`).first();
  /* Waits for what a person would wait for, and says whether it came:
     a check reads false rather than the scenario throwing on a timeout. */
  const until = (fn, arg, ms = 3000) => page.waitForFunction(fn, arg, {timeout: ms}).then(() => true, () => false);
  const opened = sel => until(s => { const el = document.querySelector(s); return !!el && el.classList.contains('open'); }, sel);
  const shut = sel => until(s => { const el = document.querySelector(s); return !!el && !el.classList.contains('open'); }, sel);
  const asReader = async () => {
    await page.locator('#readerToggle').click();
    return until(() => document.body.classList.contains('read-only'));
  };
  /* An entry is brought into the middle of the view first, as a person
     scrolls to what they mean to press: where the fixture happens to
     leave it is no promise that nothing else is drawn over it. */
  const inView = id => page.evaluate(id => { flyToNode(id, {instant: true}); return new Promise(r => setTimeout(r, 400)); }, id);
  const view = () => page.evaluate(() => ({x: vx, y: vy, s: vs}));
  const middle = async () => {
    const b = await page.locator('#canvas').boundingBox();
    return {x: b.x + b.width / 2, y: b.y + b.height / 2};
  };
  /* A place on the paper with nothing drawn on it, near the middle of
     the view: the first point of a widening ring where the press would
     land on the chart's own ground and nothing on it. (Not a view far off
     the chart: the view is held to the field, so a pan out there goes
     nowhere.) */
  const emptyPaper = () => page.evaluate(() => {
    const box = document.getElementById('canvas').getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const bare = (x, y) => {
      const el = document.elementFromPoint(x, y);
      return !!el && (el.id === 'canvas' || !!el.closest('#fieldLayer'));
    };
    for(let r = 0; r < Math.min(box.width, box.height) / 2 - 60; r += 24){
      for(let a = 0; a < 16; a++){
        const x = cx + r * Math.cos(a * Math.PI / 8), y = cy + r * Math.sin(a * Math.PI / 8);
        if([[0, 0], [-40, -40], [40, 40], [160, 100], [-40, 40], [40, -40]].every(([dx, dy]) => bare(x + dx, y + dy))) return {x, y};
      }
    }
    return {x: box.left + 40, y: box.bottom - 40};
  });

  await scenario("hands-on: a reader clicks an entry, its card opens, and its ✕ shuts it", async () => {
    check('hands-on: the reader\'s view is one press of the top bar away', await asReader());
    await inView('n4');
    await entry('n4').click();
    const open = await opened('#detail');
    const title = (await page.locator('#detailTitle').textContent() || '').trim();
    check('hands-on: a click on an entry opens its card with its words', open && title.includes('asdasd'), `open ${open}, title ${JSON.stringify(title)}`);
    await page.locator('#detailClose').click();
    check('hands-on: the card\'s ✕ shuts it', await shut('#detail'));
  });

  await scenario("hands-on: Escape walks back, the card first and then the pick", async () => {
    await asReader();
    await inView('n4');
    await entry('n4').click();
    await opened('#detail');
    await page.keyboard.press('Escape');
    const shutOnce = await shut('#detail');
    const picked = await page.evaluate(() => selectedId);
    check('hands-on: Escape shuts the card and lets go of the entry', shutOnce && !picked, `shut ${shutOnce}, picked ${picked}`);
  });

  await scenario("hands-on: / goes to the search, typing finds, a click on a result opens it", async () => {
    await asReader();
    await page.locator('body').click({position: {x: 5, y: 400}}).catch(() => {});
    await page.keyboard.press('Slash');
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
    check('hands-on: / puts the cursor in the search', focused === 'searchInput', String(focused));
    await page.keyboard.type('Рвивт');
    const shown = await until(() => document.getElementById('searchResults').classList.contains('show'));
    const rows = await page.locator('#searchResults .row').count();
    check('hands-on: what is typed is found, as a list under the box', shown && rows >= 1, `shown ${shown}, rows ${rows}`);
    await page.locator('#searchResults .row').first().click();
    const went = await until(() => selectedId === 'n26');
    check('hands-on: a result clicked picks its entry and opens its card', went && await opened('#detail'));
  });

  await scenario("hands-on: the wheel zooms in about the pointer, and out again", async () => {
    await asReader();
    const m = await middle();
    await page.mouse.move(m.x + 120, m.y + 60);
    const before = await view();
    await page.mouse.wheel(0, -400);
    await until(s => vs > s * 1.05, before.s);
    const near = await view();
    /* The point under the pointer stays under it: the world point there
       before and after differs by less than a pixel's worth. */
    const r = await page.evaluate(({p, a, b}) => {
      const box = document.getElementById('canvas').getBoundingClientRect();
      const wx = v => (p.x - box.left - v.x) / v.s, wy = v => (p.y - box.top - v.y) / v.s;
      return Math.hypot(wx(a) - wx(b), wy(a) - wy(b)) * b.s;
    }, {p: {x: m.x + 120, y: m.y + 60}, a: before, b: near});
    check('hands-on: the wheel rolled away zooms in', near.s > before.s * 1.05, JSON.stringify({before, near}));
    check('hands-on: …about the point under the pointer', r < 2, `drifted ${r.toFixed(2)} px`);
    await page.mouse.wheel(0, 800);
    await until(s => vs < s, near.s);
    check('hands-on: rolled toward, it zooms out', (await view()).s < near.s);
  });

  await scenario("hands-on: a reader drags the paper and the view follows the hand", async () => {
    await asReader();
    const p = await emptyPaper();
    const before = await view();
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 60, p.y + 20, {steps: 4});
    await page.mouse.move(p.x + 150, p.y + 90, {steps: 6});
    await page.mouse.up();
    const after = await view();
    const dx = after.x - before.x, dy = after.y - before.y;
    check('hands-on: a drag on the paper carries the view as far as the hand went', Math.abs(dx - 150) < 4 && Math.abs(dy - 90) < 4, JSON.stringify({dx, dy}));
    check('hands-on: …and picks nothing', !(await page.evaluate(() => selectedId)));
  });

  await scenario("hands-on: the drawers open from their tabs and one Escape shuts them all", async () => {
    await asReader();
    await page.locator('#tagsTab').click();
    const tags = await opened('#tagsPanel');
    await page.locator('#refsTab').click();
    const refs = await opened('#refsPanel');
    check('hands-on: a tab opens its drawer, and a second leaves the first open', tags && refs && await page.evaluate(() => tagsPanel.classList.contains('open')));
    await page.keyboard.press('Escape');
    check('hands-on: Escape shuts every open drawer', await shut('#tagsPanel') && await shut('#refsPanel'));
  });

  await scenario("hands-on: About opens from the top bar and shuts by its ✕ and by the shade", async () => {
    await page.locator('#aboutToggle').click();
    check('hands-on: About opens', await opened('#aboutOverlay'));
    await page.locator('#aboutClose').click();
    check('hands-on: its ✕ shuts it', await shut('#aboutOverlay'));
    await page.locator('#aboutToggle').click();
    await opened('#aboutOverlay');
    await page.locator('#aboutOverlay').click({position: {x: 6, y: 6}});
    check('hands-on: a press on the shade around it shuts it', await shut('#aboutOverlay'));
    await page.locator('#aboutToggle').click();
    await opened('#aboutOverlay');
    await page.keyboard.press('Escape');
    check('hands-on: Escape shuts it', await shut('#aboutOverlay'));
  });

  await scenario("hands-on: the text version opens from its button, an entry in it opens on the chart", async () => {
    await asReader();
    await page.locator('#aboutToggle').click();
    await page.locator('#textViewToggle').click();
    check('hands-on: the text version opens', await opened('#textViewOverlay'));
    const link = page.locator('#textViewBody a[href="#entry=n4"]').first();
    const has = await link.count();
    check('hands-on: an entry is in it as a link', has > 0);
    if(has){
      await link.click();
      check('hands-on: the link picks the entry on the chart', await until(() => selectedId === 'n4'));
    }
    if(await page.evaluate(() => textViewOverlay.classList.contains('open'))){
      await page.locator('#textViewClose').click();
    }
    check('hands-on: …and the text version is out of the way', await shut('#textViewOverlay'));
  });

  await scenario("hands-on: the top bar's theme and overview buttons turn on and off again", async () => {
    const theme = () => page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    const first = await theme();
    await page.locator('#themeToggle').click();
    const second = await theme();
    await page.locator('#themeToggle').click();
    check('hands-on: one press of the theme button changes the page\'s look, a second brings it back', first !== second && await theme() === first, `${first} → ${second}`);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check('hands-on: …and the page is painted, not transparent', !/rgba\(0, 0, 0, 0\)|transparent/.test(bg), bg);
    const lit = () => page.locator('#minimapToggle').evaluate(b => b.classList.contains('active') || b.getAttribute('aria-pressed') === 'true');
    const was = await lit();
    await page.locator('#minimapToggle').click();
    const now = await lit();
    await page.locator('#minimapToggle').click();
    check('hands-on: the overview button lights and goes out as it is pressed', now !== was && await lit() === was, `${was} → ${now}`);
  });

  await scenario("hands-on: a link to an entry opens the page on that entry", async () => {
    const url = page.url().split('#')[0] + '#entry=n26';
    await page.goto(url, {waitUntil: 'load'});
    await page.waitForFunction(() => typeof rebuildChart === 'function' && document.querySelector('#nodeLayer .node'));
    const went = await until(() => selectedId === 'n26');
    check('hands-on: an address with #entry= opens with that entry picked', went && await opened('#detail'));
    const onScreen = await entry('n26').boundingBox();
    const vp = page.viewportSize();
    check('hands-on: …and in view', !!onScreen && onScreen.x > 0 && onScreen.y > 0 && onScreen.x < vp.width && onScreen.y < vp.height, JSON.stringify(onScreen));
    await page.goto(url.split('#')[0], {waitUntil: 'load'});
  });

  await scenario("hands-on: the owner adds an entry from the + button, put down where they press", async () => {
    const count = () => page.evaluate(() => workingNodes.length);
    const before = await count();
    const p = await emptyPaper();
    await page.locator('#addFabBtn').click();
    const style = page.locator('#addFabStyles .node-style-btn').first();
    check('hands-on: the + button offers the kinds of entry', await style.isVisible());
    await style.click();
    await page.mouse.move(p.x + 30, p.y + 20, {steps: 3});
    await page.mouse.click(p.x + 40, p.y + 30);
    const added = await until(n => workingNodes.length === n + 1, before);
    check('hands-on: a kind picked and a press on the paper adds one entry', added, `${before} → ${await count()}`);
    const at = await page.evaluate(({x, y}) => {
      const id = idOf(workingNodes[workingNodes.length - 1]);
      const g = document.querySelector(`#nodeLayer .node[data-id="${CSS.escape(id)}"]`);
      if(!g) return null;
      const b = g.getBoundingClientRect();
      return {inside: x >= b.left - 40 && x <= b.right + 40 && y >= b.top - 40 && y <= b.bottom + 40, b: [b.left, b.top, b.width, b.height]};
    }, {x: p.x + 40, y: p.y + 30});
    check('hands-on: …where the press was', !!at && at.inside, JSON.stringify(at));
  });

  await scenario("hands-on: a double click writes in an entry, and a click away keeps what was written", async () => {
    await inView('n4');
    await entry('n4').dblclick();
    const editing = await until(() => !!nodeEditorTarget);
    check('hands-on: a double click on an entry opens it for writing', editing);
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Written by hand');
    await page.keyboard.press('Escape');
    const label = await page.evaluate(() => labelOf(workingNodes.find(e => idOf(e) === 'n4')));
    check('hands-on: what is typed is the entry\'s words once the field is left', label === 'Written by hand', JSON.stringify(label));
    /* Each word is drawn as a piece of its own, so the drawing's text is
       read without the spaces between them. */
    const drawn = (await entry('n4').locator('text').allTextContents()).join('').replace(/\s+/g, '');
    check('hands-on: …and drawn on the chart', drawn.includes('Writtenbyhand'), drawn.slice(0, 60));
  });

  await scenario("hands-on: Ctrl+Z takes an edit back and Ctrl+Shift+Z puts it again", async () => {
    const label = () => page.evaluate(() => labelOf(workingNodes.find(e => idOf(e) === 'n4')));
    const first = await label();
    await inView('n4');
    await entry('n4').dblclick();
    await until(() => !!nodeEditorTarget);
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Changed');
    await page.keyboard.press('Escape');
    await until(() => !nodeEditorTarget);
    await page.locator('body').click({position: {x: 5, y: 400}}).catch(() => {});
    await page.keyboard.press('ControlOrMeta+KeyZ');
    const back = await until(w => labelOf(workingNodes.find(e => idOf(e) === 'n4')) === w, first);
    check('hands-on: Ctrl+Z takes the edit back', back, JSON.stringify(await label()));
    await page.keyboard.press('ControlOrMeta+Shift+KeyZ');
    check('hands-on: Ctrl+Shift+Z puts it again', await until(() => labelOf(workingNodes.find(e => idOf(e) === 'n4')) === 'Changed'));
    await page.keyboard.press('ControlOrMeta+KeyZ');
    await page.keyboard.press('ControlOrMeta+KeyY');
    check('hands-on: Ctrl+Y puts it again too', await until(() => labelOf(workingNodes.find(e => idOf(e) === 'n4')) === 'Changed'));
  });

  await scenario("hands-on: Delete takes away the picked entry and Ctrl+Z brings it back", async () => {
    await inView('n12');
    await entry('n12').click();
    await until(() => selectedId === 'n12');
    await page.keyboard.press('Delete');
    const gone = await until(() => !workingNodes.some(e => idOf(e) === 'n12'));
    check('hands-on: Delete takes the picked entry off the chart', gone && await entry('n12').count() === 0);
    await page.keyboard.press('ControlOrMeta+KeyZ');
    check('hands-on: Ctrl+Z brings it back, drawn', await until(() => !!document.querySelector('#nodeLayer .node[data-id="n12"]')));
  });

  await scenario("hands-on: a reader's Delete takes nothing away", async () => {
    await asReader();
    await inView('n12');
    await entry('n12').click();
    await until(() => selectedId === 'n12');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Backspace');
    await page.waitForTimeout(200);
    check('hands-on: Delete and Backspace leave a reader\'s chart as it was', await entry('n12').count() === 1 && await page.evaluate(() => workingNodes.some(e => idOf(e) === 'n12')));
  });

  await scenario("hands-on: the arrow keys move the picked entry, Shift further, Alt along its lines", async () => {
    const pos = () => page.evaluate(() => optsOf(workingNodes.find(e => idOf(e) === 'n4')).pos.slice());
    await inView('n4');
    await entry('n4').click();
    await until(() => selectedId === 'n4');
    const a = await pos();
    await page.keyboard.press('ArrowRight');
    const b = await pos();
    await page.keyboard.press('Shift+ArrowDown');
    const c = await pos();
    check('hands-on: → moves the picked entry right, and only right', b[0] > a[0] && b[1] === a[1], JSON.stringify([a, b]));
    check('hands-on: Shift+↓ moves it down, further than one step', c[1] > b[1] && c[1] - b[1] > b[0] - a[0] && c[0] === b[0], JSON.stringify([b, c]));
    await page.keyboard.press('Alt+ArrowUp');
    const went = await until(() => selectedId && selectedId !== 'n4');
    const to = await page.evaluate(() => selectedId);
    check('hands-on: Alt+↑ walks to the entry it comes from', went && to === 'n3', String(to));
  });

  await scenario("hands-on: an entry carried by the mouse is put down where it is let go", async () => {
    const pos = () => page.evaluate(() => optsOf(workingNodes.find(e => idOf(e) === 'n12')).pos.slice());
    await inView('n12');
    const a = await pos();
    const box = await entry('n12').boundingBox();
    const s = (await view()).s;
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 10, {steps: 4});
    await page.mouse.move(x + 120, y + 80, {steps: 8});
    await page.mouse.up();
    await page.waitForTimeout(150);
    const b = await pos();
    const dx = (b[0] - a[0]) * s, dy = (b[1] - a[1]) * s;
    /* The grid may round where it lands, so within a cell of the hand. */
    check('hands-on: a drag carries the entry as far as the hand went', Math.abs(dx - 120) < 30 && Math.abs(dy - 80) < 30, JSON.stringify({dx, dy, s}));
    await page.keyboard.press('ControlOrMeta+KeyZ');
    check('hands-on: …and Ctrl+Z puts it back', await until(p => { const q = optsOf(workingNodes.find(e => idOf(e) === 'n12')).pos; return q[0] === p[0] && q[1] === p[1]; }, a));
  });

  await scenario("hands-on: Ctrl+C and Ctrl+V copy the picked entry", async () => {
    const count = () => page.evaluate(() => workingNodes.length);
    await inView('n12');
    await entry('n12').click();
    await until(() => selectedId === 'n12');
    const before = await count();
    await page.keyboard.press('ControlOrMeta+KeyC');
    await page.keyboard.press('ControlOrMeta+KeyV');
    const added = await until(n => workingNodes.length === n + 1, before);
    const copy = await page.evaluate(() => labelOf(workingNodes[workingNodes.length - 1]));
    check('hands-on: Ctrl+C, Ctrl+V adds a copy with the same words', added && copy === 'sdafsdf', `${before} → ${await count()}, ${JSON.stringify(copy)}`);
  });

  await scenario("hands-on: the File menu opens from the top bar and Escape shuts it", async () => {
    await page.locator('#fileToggle').click();
    const open = await until(() => [...document.querySelectorAll('.open')].some(el => /file/i.test(el.id) && el.id !== 'fileToggle'));
    check('hands-on: the File button opens its menu', open);
    await page.keyboard.press('Escape');
    check('hands-on: Escape shuts it', await until(() => ![...document.querySelectorAll('.open')].some(el => /file/i.test(el.id) && el.id !== 'fileToggle')));
  });

  await scenario("hands-on: Ctrl+S keeps the holder's chart, and the page opens on it again", async () => {
    await inView('n4');
    await entry('n4').dblclick();
    await until(() => !!nodeEditorTarget);
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Kept by Ctrl+S');
    await page.keyboard.press('Escape');
    await until(() => !nodeEditorTarget);
    const dirty = await page.evaluate(() => isDirty());
    await page.keyboard.press('ControlOrMeta+KeyS');
    const kept = await until(() => !isDirty());
    check('hands-on: Ctrl+S saves what was changed', dirty && kept, `dirty ${dirty}, kept ${kept}`);
    await page.reload({waitUntil: 'load'});
    await page.waitForFunction(() => typeof rebuildChart === 'function' && document.querySelector('#nodeLayer .node'));
    const label = await page.evaluate(() => labelOf(workingNodes.find(e => idOf(e) === 'n4')));
    check('hands-on: …and the page opens on it again', label === 'Kept by Ctrl+S', JSON.stringify(label));
  });


  await scenario("hands-on: the pencil's thickness, an overview sized by its corner, a menu that leaves as it came, lists of the page's own", async () => {
    await page.locator('#inkPen').click();
    await page.locator('#inkPen').click();
    const listed = await page.locator('.tb-drop.weights .tb-drop-item').count();
    await page.locator('.tb-drop .tb-drop-item[data-value="5"]').click();
    const lifting = await page.evaluate(() => { const d = document.querySelector('.tb-drop'); return d.hidden && getComputedStyle(d).display !== 'none' && getComputedStyle(d).animationName; });
    check('hands-on: a top bar\'s list is seen folding up as it goes', lifting === 'menu-lift', String(lifting));
    const r = await page.evaluate(() => svg.getBoundingClientRect().toJSON());
    await page.mouse.move(r.x + r.width * 0.4, r.y + r.height * 0.4); await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.45, {steps: 6}); await page.mouse.up();
    const w = await page.evaluate(() => { const s = inkStrokes(); return s.length && s[s.length - 1].w; });
    check('hands-on: the pencil pressed again offers the border\'s weights, and writes as thick as is picked', listed === 6 && w === 5, `${listed} widths, stroke ${w}`);
    await page.locator('#inkPen').click();
    const kept = await page.evaluate(() => { const on = document.querySelector('.tb-drop:not([hidden]) .tb-drop-item.on'); return on && on.dataset.value; });
    await page.locator('#inkPen').click();
    const down = await until(() => inkTool === null && document.querySelector('.tb-drop').hidden);
    check('hands-on: …the list remembers the pick, and the pencil pressed with it open is put down', kept === '5' && down, `kept ${kept}, down ${down}`);

    await page.locator('#minimapToggle').click();
    const before = await page.locator('#minimapPanel').boundingBox();
    const grip = await page.locator('#minimapSize').boundingBox();
    await page.mouse.move(grip.x + 8, grip.y + 8); await page.mouse.down();
    await page.mouse.move(grip.x + 108, grip.y - 20, {steps: 6}); await page.mouse.up();
    const after = await page.locator('#minimapPanel').boundingBox();
    check('hands-on: the overview is sized by its corner', after.width > before.width + 90, `${before.width} → ${after.width}`);
    await page.locator('#minimapToggle').click();
    await page.locator('#minimapToggle').click();
    const again = await page.locator('#minimapPanel').boundingBox();
    check('hands-on: …and shown again, it is its own size in its corner', Math.abs(again.width - before.width) < 1 && Math.abs(again.x - before.x) < 1, `${before.width} → ${after.width} → ${again.width}`);

    await page.locator('#studioToggle').click();
    await until(() => !document.getElementById('studioPanel').hidden);
    await page.locator('#studioClose').click();
    const going = await page.evaluate(() => { const p = document.getElementById('studioPanel'); return p.hidden && getComputedStyle(p).display !== 'none' && getComputedStyle(p).animationName; });
    check('hands-on: the studio goes as it came, seen sinking before it is gone', going === 'window-sink' && await until(() => getComputedStyle(document.getElementById('studioPanel')).display === 'none'), String(going));

    await page.locator('#fileToggle').click();
    await until(() => document.getElementById('filePopover').classList.contains('open'));
    const clear = await page.evaluate(() => {
      const p = document.getElementById('filePopover').getBoundingClientRect();
      return [...document.querySelectorAll('.side-tab-handle')].every(t => { const r = t.getBoundingClientRect(); return r.right <= p.left || r.bottom <= p.top || r.top >= p.bottom; });
    });
    check('hands-on: Import and Export open clear of the drawers\' tabs', clear);
    await page.locator('#fileClose').click();
    const leaving = await page.evaluate(() => document.getElementById('filePopover').classList.contains('leaving'));
    check('hands-on: …and fade as they go, then are gone', leaving && await until(() => !document.getElementById('filePopover').matches('.open, .leaving')));

    await page.evaluate(() => { const s = document.createElement('select'); s.id = 'probeSelect'; s.innerHTML = '<option value="a">A</option><option value="b">B</option>'; document.getElementById('studioPanel').before(s); });
    const dressed = await until(() => { const s = document.getElementById('probeSelect'); return s.classList.contains('tb-native') && s.nextElementSibling.classList.contains('select-face'); });
    check('hands-on: a list the editor puts up opens as the page\'s own, not the browser\'s', dressed);
    const ringWeight = await page.evaluate(() => {
      const cell = document.createElement('button'); cell.className = 'file-cell cloud-item';
      const ring = cloudRing('cloud-ring'); cell.appendChild(ring); document.body.appendChild(cell);
      const w = getComputedStyle(ring.querySelector('.track')).strokeWidth; cell.remove(); return w;
    });
    check('hands-on: a drive\'s loading ring keeps its own weight inside a button, as MEGA\'s does', ringWeight === '3px', ringWeight);
  });

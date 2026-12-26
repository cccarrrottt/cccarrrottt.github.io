/* The character-bio card: a portrait holds no words, so its text opens in a
   card beside it, drawn by the same code as a default entry. */
const bioCardLayer = el('g', {id:'bioCardLayer'}, viewport);
// Written here, read by the regression suite, which measures the card by it
// rather than by guessing at the drawing.
// eslint-disable-next-line no-unused-vars
let bioCardBox = null;   // world-space rect of the drawn card

const BIO_CARD_GAP = 16;
/* A pixel clear of the card's one-pixel border, on every side, like the
   boxes on the chart (see textInsetFor). */
const BIO_CARD_INSET = TEXT_GAP + 0.5;
function bioSideOf(n){
  const v = n && n.bioSide;
  return (v === 'left' || v === 'right') ? v : 'auto';
}

/* Every card that should be on the drawing now: hovered ones and those asked to
   stay open. */
function drawBioCard(){
  /* Cards already up before this redraw are put back without their opening
     animation. */
  const wasShown = new Set();
  bioCardLayer.querySelectorAll('.bio-card-g.shown').forEach(g=>{
    if(g.dataset.id) wasShown.add(g.dataset.id);
  });
  while(bioCardLayer.firstChild) bioCardLayer.removeChild(bioCardLayer.firstChild);
  bioCardBox = null;
  const want = [];
  nodes.forEach(n=>{ if(hasSideCard(n) && n.bioCard) want.push(n); });
  if(bioCardNodeId){
    const n = nodes.get(bioCardNodeId);
    if(n && hasSideCard(n) && want.indexOf(n) < 0) want.push(n);
  }
  want.forEach(n=> drawOneBioCard(n, wasShown.has(n.id)));
  paintBioCardDim();
}
/* A card steps back exactly as its portrait does. */
function paintBioCardDim(){
  bioCardLayer.querySelectorAll('.bio-card-g').forEach(g=>{
    let node = null;
    try{ node = qNode(`.node[data-id="${cssEscape(g.dataset.id || '')}"]`); }catch(e){}
    g.classList.toggle('dim', !!(node && node.classList.contains('dim')));
    // …and lit when it is: a picked portrait's card is the portrait's words.
    const lit = !!(node && node.classList.contains('selected'));
    g.classList.toggle('focused', lit);
    seatCardHalo(g, lit);
  });
}
/* Lit as one thing with its line: a trace of the line and the frame as drawn
   glows, not each piece. */
function seatCardHalo(g, on){
  const had = g.querySelector(':scope > .bio-card-halo');
  if(!on){ if(had) had.remove(); return; }
  if(had) return;
  const halo = document.createElementNS(NS, 'g');
  halo.setAttribute('class', 'bio-card-halo');
  halo.setAttribute('aria-hidden', 'true');
  [...g.children].forEach(p=>{
    /* The chips light with the card they stand on, as they do on any
       other entry: their grounds, each where
       its chip stands. */
    if(p.classList.contains('lang-chips')){
      const copy = document.createElementNS(NS, 'g');
      p.querySelectorAll('.lang-chip-bg').forEach(bg=>{
        const c = bg.cloneNode(false);
        ['class', 'style', 'id', 'filter'].forEach(a=> c.removeAttribute(a));
        const at = bg.parentNode.getAttribute('transform');
        if(at) c.setAttribute('transform', at);
        copy.appendChild(c);
      });
      if(copy.firstChild) halo.appendChild(copy);
      return;
    }
    if(!/^(rect|path|line)$/i.test(p.tagName) || p.classList.contains('bio-stub-gap')) return;
    const c = p.cloneNode(false);
    ['class', 'style', 'id', 'filter'].forEach(a=> c.removeAttribute(a));
    halo.appendChild(c);
  });
  haloLight(halo, g, 'card:' + g.dataset.id);
  /* Not over the portrait, whose own light it would darken: the two glow as one. */
  const n = nodes.get(g.dataset.id), base = document.getElementById('sel-halo');
  if(n && (n.shape || '') === 'ellipse' && base && base.parentNode){
    const id = defId('card-halo-cut-', g.dataset.id);
    let m = document.getElementById(id);
    if(!m){ m = document.createElementNS(NS, 'mask'); m.id = id; m.setAttribute('maskUnits', 'userSpaceOnUse'); base.parentNode.appendChild(m); }
    const R = n.w/2 + Math.max(0, ((n.colors && n.colors.length) || 1) - 1) * RING_STEP + bioRimWOf(n)/2;
    const cx = n.x + n.w/2, cy = n.y + n.h/2;
    ['x', 'y'].forEach(a=> m.setAttribute(a, '-100000'));
    ['width', 'height'].forEach(a=> m.setAttribute(a, '200000'));
    m.innerHTML = `<rect x="-100000" y="-100000" width="200000" height="200000" fill="#fff"/>` +
                  `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${R.toFixed(2)}" fill="#000"/>`;
    halo.setAttribute('mask', `url(#${id})`);
  }
  g.insertBefore(halo, g.firstChild);
}
// Builds the card with the node renderer's own primitives.
function drawOneBioCard(n, already){
  if(!n) return;
  const fontFamily = fontFamilyFor(n.font);
  const fontSize = (n.fontSize && n.fontSize>=6 && n.fontSize<=28) ? n.fontSize : NODE_FS;
  const fontScale = fontSize / NODE_FS;
  const lineH = LINE_H * fontScale;
  /* Sized to its words and closed onto them, like an entry. */
  /* The words of the language tab being shown, as on any other entry. */
  const own = (n.shape || '') !== 'ellipse';
  const tabbed = n.multiLang && !own;
  /* A box's card wears its border: weight and waves. */
  const rimW = own ? borderWOf(n) : bioRimWOf(n);
  /* A heavier rim takes its added width inside, so the words keep clear of it. */
  const inset = BIO_CARD_INSET + Math.max(0, rimW - (own ? NODE_BORDER_W : BIO_RIM_W)) / 2;
  const wavy = own ? borderStyleOf(n) === 'wavy' : isWavyPortrait(n);
  const shownText = own ? n.popText : tabbed ? textForActive(n, activeLangTab.get(n.id)) : n.label;
  /* As wide as its first tab's words, whichever tab shows, so the chips do not
     move under the finger. */
  const firstText = tabbed ? (n.label || '') : shownText;
  let w = autoNodeWidth([firstText || shownText || ''], fontSize, fontFamily, NODE_MAX_LINES, BOXW);
  /* Wrapped once, at the width the label fits, and closed onto that wrap. */
  let fit = { maxWidth: w - 16, fontSize, family: fontFamily };
  let maxChars = Math.max(8, Math.round((w - 16) / (fontSize*0.55)));
  let block = measureTextBlock(shownText, maxChars, lineH, fontScale,
                                 {fontSize, family: fontFamily}, fit);
  /* …and widened where an unbreakable word is wider than the wrap. */
  const firstBlock = firstText === shownText ? block
    : measureTextBlock(firstText, maxChars, lineH, fontScale, {fontSize, family: fontFamily}, fit);
  /* The shown tab is written into the first tab's closed width; only an
     unbreakable word widens it. */
  if(firstText !== shownText && firstBlock.width > 0){
    fit = { maxWidth: firstBlock.width + 0.5, fontSize, family: fontFamily };
    maxChars = Math.max(1, Math.round(firstBlock.width / (fontSize*0.55)));
    block = measureTextBlock(shownText, maxChars, lineH, fontScale, {fontSize, family: fontFamily}, fit);
  }
  if(firstBlock.width > 0 || block.width > 0)
    w = round2(Math.max(firstBlock.width, block.width) + inset*2);
  /* An empty card is one line high. */
  const blank = !(block.width > 0);
  if(blank && !(firstBlock.width > 0)) w = round2(Math.max(NODE_FIT_MINH * 2, inset * 2 + fontSize * 2));
  /* …and never narrower than its row of chips: standing out past the card's end, the last of them was over
     the paper. */
  if(tabbed && Array.isArray(n.langTabs) && n.langTabs.length)
    w = Math.max(w, round2(langChipsSpan(n, n.langTabs) + 4));
  /* Height from the same arithmetic as an entry: ink, padding, minimum. */
  /* …and now the same pixel off the ink every box keeps (see
     textInsetFor), the card's border being a plain one-pixel line. */
  const h = !blank ? round2(block.height + inset*2)
                   : round2(Math.max(NODE_FIT_MINH * 0.6, lineH + inset*2));

  /* Which side the card stands on: right, or left when only the right is
     occupied. */
  const cy = n.y + n.h/2;
  const wantSide = bioSideOf(n);
  const busy = (left)=>{
    const bx = left ? (n.x - BIO_CARD_GAP - w) : (n.x + n.w + BIO_CARD_GAP);
    return Array.from(nodes.values()).some(o=>
      o.id!==n.id && o.x < bx + w + 8 && o.x + o.w > bx - 8 &&
      o.y < cy + h/2 + 8 && o.y + o.h > cy - h/2 - 8);
  };
  let flip = wantSide === 'left';
  if(wantSide === 'auto') flip = busy(false) && !busy(true);
  let x = flip ? (n.x - BIO_CARD_GAP - w) : (n.x + n.w + BIO_CARD_GAP);
  const y = cy - h/2;
  bioCardBox = {x, y, w, h};

  /* Named after its portrait, since several cards can be up. */
  /* The card's own rectangle on the group, whose bounding box also includes the
     stub. */
  /* A turned portrait carries its card round with it, on a group of its own
     turned about the portrait's middle. */
  const turn = quarterTurnOf(n);
  const host = turn
    ? el('g', {class:'bio-card-turn', 'data-turn': turn,
               transform:`rotate(${turn},${(n.x + n.w/2).toFixed(2)},${cy.toFixed(2)})`}, bioCardLayer)
    : bioCardLayer;
  const g = el('g', {class:'bio-card-g' + (flip ? ' flip' : ''), 'data-id': n.id,
                     'data-box': [x, y, w, h].map(v=> (+v).toFixed(2)).join(' ')},
               host);
  /* The card holds itself open while the pointer crosses onto it. */
  g.addEventListener('mouseenter', ()=> clearTimeout(bioHoverTimer));
  g.addEventListener('mouseleave', ()=>{
    if(bioCardPinned) return;
    clearTimeout(bioHoverTimer);
    bioHoverTimer = setTimeout(()=>{ if(!bioCardPinned) closeBioCard(); }, 160);
  });
  /* Double click the card to edit its words. */
  g.addEventListener('dblclick', (ev)=>{
    ev.stopPropagation(); ev.preventDefault();
    if(document.body.classList.contains('read-only')) return;
    // On the card, which is where a portrait's words are.
    if(!own && openNodeEditor(n.id, {at: ev})) return;
    openEntrySettings(n.id);
    if(own) focusPopText();
  });
  g.addEventListener('click', ev=> ev.stopPropagation());
  /* The stub joining portrait and card, in the entry's colour. */
  /* Starting on the rim, with no gap. */
  /* …in the portrait's border style; a double border's stub starts on the outer
     rail. */
  const borderKey = borderStyleOf(n);
  const borderDash = (BORDER_STYLES[borderKey] || BORDER_STYLES.solid).dash;
  const dbl = borderKey === 'double';
  const outerR = n.w/2 + Math.max(0, ((n.colors && n.colors.length) || 1) - 1) * RING_STEP;
  const railOut = dbl ? dblOffOf(n) + dblLineOf(n) / 2 : 0;
  /* From the rim's outer edge, so the stub never lies over a ring of another
     colour; set in by the curve's fall across the stub's width, so its corners
     still meet the circle. */
  const edgeR = outerR + (dbl ? railOut : (wavy ? 0 : rimW / 2));
  const stubW = dbl ? dblBandOf(n) : rimW;
  const rim = n.w/2 - edgeR + (edgeR - Math.sqrt(Math.max(0, edgeR * edgeR - stubW * stubW / 4)));
  /* The card's rails both stand OUTSIDE its box: it is closed a pixel off
     its words, and a rail inside that box would sit on them. */
  /* A rippled frame stands a ripple and a pixel clear of the words, or
     its troughs would dip into them; the line reaches out to it. */
  const ripplePad = wavy ? POCKET_AMP + 1 : 0;
  const ringsOut = Math.max(0, ((n.colors && n.colors.length) || 1) - 1) * (RING_STEP + (dbl ? 2 * dblOffOf(n) : 0));
  /* Into the card's outer frame, to the middle of its line, so no hairline of paper shows at the seam. */
  const cardRailOut = ringsOut + (dbl ? 2 * dblOffOf(n) + dblLineOf(n) / 2 : wavy ? ripplePad : 0);
  const stub = {x1: flip ? n.x + rim : n.x + n.w - rim, y1: cy,
                x2: flip ? x + w + cardRailOut : x - cardRailOut, y2: cy};
  const rippled = wavy;
  if(rippled){
    /* A rippled portrait's stub ripples like a short wavy connector, laid from
       its middle (rippleCount). */
    el('path', {class:'bio-stub', stroke: n.color, fill:'none', 'stroke-width': +rimW.toFixed(2),
                d: wavyPath([{x: stub.x1, y: stub.y1}, {x: stub.x2, y: stub.y2}], 0, 0, true)}, g);
  } else if(dbl){
    el('line', Object.assign({class:'bio-stub', stroke: n.color,
                              'stroke-width': dblBandOf(n)}, stub), g);
    el('line', Object.assign({class:'bio-stub bio-stub-gap',
                              'stroke-width': DOUBLE_GAP_W * weightK(n)}, stub), g);
  } else {
    const a = Object.assign({class:'bio-stub', stroke: n.color, 'stroke-width': +rimW.toFixed(2)}, stub);
    if(borderDash) a['stroke-dasharray'] = borderDash;
    el('line', a, g);
  }
  /* The card wears the entry's whole border, every ring colour. */
  const cardRings = (n.colors && n.colors.length) ? n.colors : [n.color];
  /* …and its background: one colour fills, several make a gradient. */
  const cardBg = (n.bg && n.bg.length)
    ? (n.bg.length > 1 ? makeGradient(n.bg, false, nodeDefs) : n.bg[0])
    : null;
  /* In the portrait's border style; a double ring's outer rail carries the fill
     (cardRailOut). */
  cardRings.forEach((c, i)=>{
    const grow = i*RING_STEP + (dbl ? i * 2 * dblOffOf(n) : 0);
    const offs = dbl ? [2 * dblOffOf(n), 0] : [0];
    offs.forEach((off, k)=>{
      const gg = grow + off;
      if(rippled){
        // The card's frame ripples as a rippled entry's box does.
        const gp = gg + ripplePad;
        el('path', {d: wavyRectPath(x-gp, y-gp, w+gp*2, h+gp*2, gp), stroke:c, class:'bio-card-ring',
                    style: (i>0 ? 'fill:none;' : `fill:${cardBg || 'var(--panel)'};`) +
                           `stroke-width:${rimW.toFixed(2)};`}, g);
        return;
      }
      const a = {x:x-gg, y:y-gg, width:w+gg*2, height:h+gg*2,
                 rx: bioCardSquare(n) ? 0 : Math.max(0, BIO_CARD_INSET + gg),   // see inkCornerR
                 stroke:c, style: (i>0 || k>0) ? 'fill:none;'
                                               : `fill:${cardBg || 'var(--panel)'};`};
      /* The card and its line wear the portrait rim's weight. */
      if(dbl) a['stroke-width'] = dblLineOf(n);
      else a['stroke-width'] = +rimW.toFixed(2);
      if(borderDash) a['stroke-dasharray'] = borderDash;
      el('rect', a, g);
    });
  });
  /* The card is written in the entry's ink. */
  const cardInk = readableOn(cardRings[0] || 'var(--ink)',
                             (n.bg && n.bg.length) ? n.bg[0] : null);
  const txt = el('text', {class:'node-label-text', x:x+w/2, y:0, 'font-size':fontSize, fill:cardInk,
    style:`font-family:${fontFamily};`}, g);
  renderNodeText(txt, shownText, y + h/2 - (block.mid || 0), x + w/2 - (block.midX || 0),
                 maxChars, lineH, fontScale, {fontSize, family:fontFamily}, fit);

  /* A card already up is put back at full strength in the same turn, so no
     transition runs. */
  /* Its language chips stand on the card's top edge, at its left
     corner, as an entry's stand on its own. */
  if(tabbed){
    /* …on its outer edge, however heavy the frame, as an entry's do. */
    const out = (cardRings.length - 1) * RING_STEP + (dbl ? 2 * dblOffOf(n) + dblLineOf(n) / 2 : rippled ? ripplePad + POCKET_AMP : rimW / 2);
    drawLangChipRow(n, g, {y: y - out, sink: 0, left: x - (cardRings.length - 1) * RING_STEP},
                    {ink: tabInkOf(cardRings), weight: dbl ? dblLineOf(n) : rimW});
  }
  if(already) g.classList.add('shown');
  else requestAnimationFrame(()=> g.classList.add('shown'));
}

/* Whether hovering pops the card open: not when it is already kept open. */
function bioHoverWanted(id){
  const n = nodes.get(id);
  if(!n) return false;
  if(n.bioCard) return false;
  /* …nor while another entry is looked at. */
  if(selectedId && selectedId !== id) return false;
  return true;
}
function openBioCard(id, pinned){
  const n = nodes.get(id);
  if(!n) return;
  clearTimeout(bioHoverTimer);
  if(pinned) bioCardPinned = true;
  if(bioCardNodeId === id) return;   // already showing this one
  bioCardNodeId = id;
  drawBioCard();
}
function closeBioCard(){
  /* Not while its words are being written: the HTML field over it would count
     as leaving the card. */
  if(nodeEditorTarget && nodeEditorTarget.kind === 'entry' &&
     nodeEditorTarget.id === bioCardNodeId) return;
  clearTimeout(bioHoverTimer);
  bioCardPinned = false;
  bioCardNodeId = null;
  bioCardBox = null;
  // The cards that were ASKED for stay; only the transient one goes.
  drawBioCard();
}

/* Choosing which part of a picture to use, for a portrait, a sticker or a
   card's picture. */
const cropOverlay = document.getElementById('cropOverlay');
const cropStage = document.getElementById('cropStage');
const cropImage = document.getElementById('cropImage');
const cropFrame = document.getElementById('cropFrame');
let cropResolve = null;      // settles the open openCropper() promise
let cropNat = {w:0, h:0};    // the image's natural size
let cropSel = {x:0, y:0, s:0, t:0};  // selection, in natural pixels: s across, t down
/* Whether the selection is a square (a portrait, a sticker) or any
   rectangle (a card's picture, a picture element). */
let cropFree = false;
const CROP_MIN = 24;         // in natural pixels

// The preview's on-screen box, and the scale from natural px to preview px.
function cropView(){
  const img = cropImage.getBoundingClientRect();
  const stage = cropStage.getBoundingClientRect();
  return {left: img.left - stage.left, top: img.top - stage.top,
          w: img.width, h: img.height,
          k: cropNat.w ? img.width / cropNat.w : 1};
}
function paintCropFrame(){
  const v = cropView();
  cropFrame.style.left   = (v.left + cropSel.x * v.k) + 'px';
  cropFrame.style.top    = (v.top  + cropSel.y * v.k) + 'px';
  cropFrame.style.width  = (cropSel.s * v.k) + 'px';
  cropFrame.style.height = (cropSel.t * v.k) + 'px';
}
/* A square starts as the largest centred one; a rectangle as the whole picture. */
function resetCropSel(){
  if(cropFree) cropSel = {x:0, y:0, s:cropNat.w, t:cropNat.h};
  else {
    const s = Math.min(cropNat.w, cropNat.h);
    cropSel = {x:(cropNat.w - s)/2, y:(cropNat.h - s)/2, s, t:s};
  }
  paintCropFrame();
}
function closeCropper(result){
  cropOverlay.classList.remove('open');
  const done = cropResolve; cropResolve = null;
  if(cropImage.src && cropImage.src.startsWith('blob:')) URL.revokeObjectURL(cropImage.src);
  if(done) done(result);
}

/* One pointer handler: inside moves the frame, a corner grip resizes about the
   opposite corner. */
{
  let mode = null, grip = null, startPt = null, startSel = null;
  const toNatural = ev=>{
    const v = cropView();
    const stage = cropStage.getBoundingClientRect();
    return {x: (ev.clientX - stage.left - v.left) / v.k,
            y: (ev.clientY - stage.top  - v.top ) / v.k};
  };
  cropFrame.addEventListener('pointerdown', ev=>{
    ev.preventDefault(); ev.stopPropagation();
    grip = ev.target && ev.target.dataset ? ev.target.dataset.grip : null;
    mode = grip ? 'resize' : 'move';
    startPt = toNatural(ev);
    startSel = Object.assign({}, cropSel);
    cropFrame.setPointerCapture(ev.pointerId);
  });
  cropFrame.addEventListener('pointermove', ev=>{
    if(!mode) return;
    const p = toNatural(ev);
    const dx = p.x - startPt.x, dy = p.y - startPt.y;
    if(mode === 'move'){
      cropSel.x = startSel.x + dx;
      cropSel.y = startSel.y + dy;
    } else {
      // The square grows toward the pointer by whichever axis moved further.
      const west = grip === 'nw' || grip === 'sw';
      const north = grip === 'nw' || grip === 'ne';
      const anchorX = west ? startSel.x + startSel.s : startSel.x;
      const anchorY = north ? startSel.y + startSel.t : startSel.y;
      if(cropFree){
        // A rectangle follows the corner on both axes at once.
        let sw = Math.max(CROP_MIN, startSel.s + (west ? -dx : dx));
        let sh = Math.max(CROP_MIN, startSel.t + (north ? -dy : dy));
        sw = Math.min(sw, west ? anchorX : cropNat.w - anchorX);
        sh = Math.min(sh, north ? anchorY : cropNat.h - anchorY);
        cropSel.s = sw; cropSel.t = sh;
        cropSel.x = west ? anchorX - sw : anchorX;
        cropSel.y = north ? anchorY - sh : anchorY;
        clampCropSel(); paintCropFrame();
        return;
      }
      let s = Math.max(startSel.s + (west ? -dx : dx), startSel.s + (north ? -dy : dy));
      s = Math.max(CROP_MIN, s);
      // Never let a corner push the square off the picture.
      s = Math.min(s, west ? anchorX : cropNat.w - anchorX,
                      north ? anchorY : cropNat.h - anchorY);
      cropSel.s = cropSel.t = s;
      cropSel.x = west ? anchorX - s : anchorX;
      cropSel.y = north ? anchorY - s : anchorY;
    }
    clampCropSel();
    paintCropFrame();
  });
  const end = ev=>{
    if(!mode) return;
    mode = null; grip = null;
    try{ cropFrame.releasePointerCapture(ev.pointerId); }catch(e){}
  };
  cropFrame.addEventListener('pointerup', end);
  cropFrame.addEventListener('pointercancel', end);
  window.addEventListener('resize', ()=>{ if(cropOverlay.classList.contains('open')) paintCropFrame(); });
}
document.getElementById('cropUse').onclick = ()=> closeCropper(Object.assign({}, cropSel));
document.getElementById('cropCancel').onclick = ()=> closeCropper('cancel');
document.getElementById('cropClose').onclick = ()=> closeCropper('cancel');
cropOverlay.addEventListener('click', ev=>{ if(ev.target === cropOverlay) closeCropper('cancel'); });
document.addEventListener('keydown', ev=>{
  if(ev.key === 'Escape' && cropOverlay.classList.contains('open')){
    ev.stopPropagation();
    closeCropper('cancel');
  }
}, true);

/* The picture picker: a chosen file is embedded as a data: URI, scaled down
   first so the page does not bloat. */
const BIO_IMAGE_MAX = 480, PICTURE_IMAGE_MAX = 1600;
const bioImageFile = document.getElementById('bioImageFile');
let bioImageTargetInput = null;

bioImageFile.addEventListener('change', async ()=>{
  const file = bioImageFile.files && bioImageFile.files[0];
  bioImageFile.value = '';
  if(!file || !bioImageTargetInput) return;
  const target = bioImageTargetInput;
  try{
    /* The round frame is shown only for a portrait; the select is reached by id
       at call time. */
    const shapeSel = document.getElementById('editShapeInput');
    const roundTarget = !!shapeSel && shapeSel.value === 'ellipse';
    /* An animated GIF, WebP or PNG is kept as it came: a canvas would keep only
       the first frame, so it is not cropped. */
    if(await fileMoves(file)){
      target.value = await stickerDataFromFile(file, null, true);
      target.dispatchEvent(new Event('input', {bubbles:true}));
      return;
    }
    const crop = await openCropper(file, 'Choose the part of the picture to use',
                                   roundTarget ? 'circle' : 'rect');
    if(crop === 'cancel') return;
    target.value = await downscaleToDataURI(file, crop, roundTarget ? BIO_IMAGE_MAX : PICTURE_IMAGE_MAX, roundTarget);
    target.dispatchEvent(new Event('input', {bubbles:true}));
  }catch(err){
    setEditStatus('err', 'Portrait: ' + err.message);
  }
});
function wireImagePicker(pickBtnId, clearBtnId, inputId){
  const input = document.getElementById(inputId);
  document.getElementById(pickBtnId).onclick = (ev)=>{
    ev.stopPropagation();
    bioImageTargetInput = input;
    bioImageFile.click();
  };
  document.getElementById(clearBtnId).onclick = (ev)=>{
    ev.stopPropagation();
    input.value = '';
    input.dispatchEvent(new Event('input', {bubbles:true}));
  };
}
wireImagePicker('editImagePick', 'editImageClear', 'editImageInput');


/* What the editing parts keep that a reader's page also reads: declared here,
   since the editing parts are lazy on the site (LAZY_PARTS). */
var nodeEditorTarget = null;   // what the field on the drawing is writing: an entry, or a connector's note
/* While words are written on one thing, nothing else shows its hover furniture.
   `id` is an entry's; `note` a connector's {from, to}. */
function writingElsewhere(id, note){
  const t = nodeEditorTarget;
  if(!t) return false;
  if(id && t.kind === 'entry' && t.id === id) return false;
  if(note && t.kind === 'note' && t.from === note.from && t.to === note.to) return false;
  return true;
}
/* Whether something other than `what` has the focus (picked entries or
   connector, an open panel, words being written); while it does, nothing else
   shows grips, ports or bars. */
function focusElsewhere(what){
  // A reader holds no grips or bars, and keeps every reading aid.
  if(readOnlyView) return false;
  const w = what || {};
  if(writingElsewhere(w.id || null, w.from ? w : null)) return true;
  const isEdge = t=> !!t && w.from !== undefined && t.from === w.from && t.to === w.to;
  if(edgePopover.classList.contains('open') && currentEdgeStyleTarget && !isEdge(currentEdgeStyleTarget)) return true;
  if(edgeSelection.size && !(w.from !== undefined && edgeSelection.has(calloutEdgeKey(w.from, w.to)))) return true;
  if(selectedId && w.id !== selectedId) return true;
  if(multiSelection.size && !(w.id && multiSelection.has(w.id))) return true;
  return false;
}
let currentEdgeStyleTarget = null;   // {from,to} of the edge the popover is open for
const edgePopover = document.getElementById('edgePopover');
const detailEditForm = document.getElementById('detailEditForm');
const freeMenu = document.getElementById('freeMenu');
let freeMenuId = null;
const edgeSelection = new Map();     // calloutEdgeKey -> {from, to}
const stickerOverlay = document.getElementById('stickerOverlay');
const STICKER_GIF_LIMIT = 512 * 1024; // bytes of source GIF
let leaderJustPlaced = false;
const bendLayer = el('g', {id:'bendLayer'}, viewport);
const guideLayer = el('g', {id:'guideLayer', style:'pointer-events:none;'}, viewport);
const leaderPickLayer = el('g', {id:'leaderPickLayer', style:'pointer-events:none;'}, viewport);
/* Constants of the editing parts read by the gestures (18-canvas-gestures.js)
   and a merged arrow's drag (15-amalgam.js); declared here, since tools/lazy.js
   forbids lazy ones. */
const ROT_SNAP = 45;             // a caption's angle, with Shift: level, upright, the diagonals
const GUIDE_SNAP_PX = 6;         // how close counts as aligned, on screen
const GUIDE_OVERHANG = 12;       // how far a guide runs past the boxes it joins
const LEADER_AIM_STEP = 45;      // a leader's aim, in degrees, when Shift is held
const LEADER_AIM_MIN = 16;       // never so short the card sits on the line

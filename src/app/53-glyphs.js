/* ---------------------------------------------------------------------
   The page's symbols, drawn (the owner's list of 14.12).

   A button's cross, its way back, its pencil and a fold's arrow were
   letters of whatever face the button was set in, and every one of them
   drew its strokes at its own weight: a ✕ was heavier than the ⟲ beside
   it, and both than the drawn icons on the bars, each of which had been
   given a stroke of its own on a grid of its own. The owner asked for
   one weight on every button and in every menu, each symbol still
   telling itself from the rest.

   So the letters are drawn: a button (or a fold, a template's corner)
   whose whole text is one of these symbols is given the symbol as a
   drawing, and remembers the letter in data-glyph. The drawings, and
   every icon on a control, are stroked at one width in screen pixels
   (--glyph-stroke, the stylesheet), whatever grid or size they were
   drawn on. The chart and anything a person typed are never touched.
   ------------------------------------------------------------------ */
const UI_GLYPHS = {
  '✕': '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
  '⟲': '<path d="M4.1 5.6A4.6 4.6 0 1 1 3.4 9.4"/><path d="M3.6 2.6l.5 3 3-.4"/>',
  '↺': '<path d="M4.1 5.6A4.6 4.6 0 1 1 3.4 9.4"/><path d="M3.6 2.6l.5 3 3-.4"/>',
  '✎': '<path d="M3.2 12.8l.7-3 6.6-6.6 2.3 2.3-6.6 6.6z"/><path d="M9.3 4.4l2.3 2.3"/>',
  '▸': '<path d="M6.3 4.3L10 8l-3.7 3.7"/>',
  '▾': '<path d="M4.3 6.3L8 10l3.7-3.7"/>',
  // And the last two that were letters on a control (the list of 15.12, evening).
  '...': '<path d="M3.4 8.6v.1M8 8.6v.1M12.6 8.6v.1"/>',
  '←': '<path d="M13 8H3.2M7 4.2L3.2 8 7 11.8"/>'
};
/* What a control wearing one is called, when nothing else names it: the
   bare character read aloud is "multiplication x" (the fourth review). */
const UI_GLYPH_NAMES = {'✕': 'Close', '⟲': 'Reset', '↺': 'Reset', '✎': 'Edit', '▸': 'Expand', '▾': 'Collapse', '...': 'More', '←': 'Back'};
// What may wear one: a control, and the small marks that act as one.
const GLYPH_HOSTS = 'button, [role="button"], .icon-action, .legend-group-fold, .tpl-drop, .tpl-edit, .figure-template-drop';
function glyphSvg(ch){
  const d = UI_GLYPHS[ch];
  return d ? '<svg class="ui-glyph" viewBox="0 0 16 16" aria-hidden="true">' + d + '</svg>' : '';
}
function drawGlyph(host){
  if(!host || host.nodeType !== 1 || host.firstElementChild) return;
  const ch = (host.textContent || '').trim();
  if(!UI_GLYPHS[ch] || !host.matches(GLYPH_HOSTS)) return;
  if(host.closest('#canvas, [contenteditable="true"]')) return;
  host.dataset.glyph = ch;
  if(!host.getAttribute('aria-label') && !host.title) host.setAttribute('aria-label', UI_GLYPH_NAMES[ch]);
  /* The character stays, unseen, beside its drawing: what reads the
     control's text (a copy of the page, a test, a screen reader with no
     label to go by) reads what it always did. */
  host.innerHTML = glyphSvg(ch) + '<span class="ui-glyph-text">' + ch + '</span>';
}
function drawGlyphsIn(root){
  if(!root || root.nodeType !== 1) return;
  if(root.id === 'canvas' || (root.closest && root.closest('#canvas'))) return;
  drawGlyph(root);
  root.querySelectorAll(GLYPH_HOSTS).forEach(drawGlyph);
}
/* What the page makes later is drawn as it lands: a menu built when it
   opens, a row of a list, a button whose text is set again. Kept off the
   chart, whose every rebuild would otherwise be walked for nothing. */
const glyphWatch = new MutationObserver(list=>{
  list.forEach(m=>{
    if(m.type === 'characterData'){ const p = m.target.parentElement; if(p) drawGlyph(p); return; }
    if(m.target.closest && m.target.closest('#canvas')) return;
    if(m.addedNodes.length === 1 && m.addedNodes[0].nodeType === 3) drawGlyph(m.target);
    else m.addedNodes.forEach(drawGlyphsIn);
  });
});
drawGlyphsIn(document.body);
glyphWatch.observe(document.body, {childList: true, subtree: true, characterData: true});

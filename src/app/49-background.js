/* =========================================================================
   THE FIELD'S GROUND, CHOSEN
   A colour for the field or a picture on it (SETTINGS.background), set from
   Background in the menu over open paper. */
const bgMenu = document.createElement('div');
bgMenu.className = 'bg-menu';
bgMenu.id = 'bgMenu';
bgMenu.hidden = true;
bgMenu.setAttribute('role', 'dialog');
bgMenu.setAttribute('aria-label', 'Background');
const bgFile = document.createElement('input');
bgFile.type = 'file';
bgFile.accept = 'image/png,image/jpeg,image/gif,image/webp';
bgFile.hidden = true;
document.body.appendChild(bgFile);
/* A picture is drawn down to BG_IMAGE_MAX on its long side before it is kept. */
const BG_IMAGE_MAX = 2400;

function backgroundNow(){
  return cleanBackground(SETTINGS.background) || {};
}
/* `typed` is a colour coming from a code box; the menu is not rebuilt for it,
   so the box stays under the hand. */
function setBackground(change, typed){
  if(readOnlyView) return;
  const next = Object.assign({}, backgroundNow(), change);
  Object.keys(next).forEach(k=>{ if(next[k] === undefined) delete next[k]; });
  const clean = cleanBackground(next);
  if(JSON.stringify(clean) === JSON.stringify(cleanBackground(SETTINGS.background))) return;
  applyEdit(()=>{ if(clean) SETTINGS.background = clean; else delete SETTINGS.background; });
  if(!typed) buildBackgroundMenu();
}
function backgroundFromFile(file, max = BG_IMAGE_MAX){
  return new Promise((resolve, reject)=>{
    const reader = new FileReader();
    reader.onerror = ()=> reject(new Error('could not read "' + file.name + '".'));
    reader.onload = ()=>{
      const img = new Image();
      img.onerror = ()=> reject(new Error('"' + file.name + '" is not an image this browser can read.'));
      img.onload = ()=>{
        const k = Math.min(1, max / Math.max(img.width, img.height));
        /* A GIF keeps its frames, an SVG its lines, and a picture already
           small enough is kept byte for byte. */
        if(k >= 1 || /gif|svg/i.test(file.type)){ resolve(reader.result); return; }
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(/png/i.test(file.type) ? 'image/png' : 'image/jpeg', 0.88));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
bgFile.addEventListener('change', ()=>{
  const f = bgFile.files && bgFile.files[0];
  bgFile.value = '';
  if(!f) return;
  backgroundFromFile(f).then(src=> setBackground({image: src}))
    .catch(err=> flashStatus(String(err && err.message || err)));
});
function buildBackgroundMenu(){
  const bg = backgroundNow();
  bgMenu.textContent = '';
  const head = document.createElement('div');
  head.className = 'bg-menu-head';
  head.textContent = 'Background';
  bgMenu.appendChild(head);
  const row = (label)=>{
    const r = document.createElement('div');
    r.className = 'bg-menu-row';
    const l = document.createElement('span');
    l.className = 'bg-menu-label';
    l.textContent = label;
    r.appendChild(l);
    bgMenu.appendChild(r);
    return r;
  };
  const reset = (r, live, fn, title)=>{
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hex-reset';
    b.textContent = '⟲';
    b.title = title;
    b.disabled = !live;
    b.addEventListener('click', ev=>{ ev.stopPropagation(); fn(); });
    r.appendChild(b);
  };
  /* The colours as an entry's are set: squares to change or empty, a dashed one
     to add. Two or more make a gradient. */
  const cr = row('Colour');
  const parts = [bg.color, ...(bg.gradient || [])].filter(Boolean);
  const putParts = list=> setBackground(list.length
    ? {color: list[0], gradient: list.length > 1 ? list.slice(1) : undefined}
    : {color: undefined, gradient: undefined});
  const line = document.createElement('div');
  line.className = 'field-with-reset';
  const sw = document.createElement('div');
  sw.className = 'swatch-strip bg-swatches';
  parts.forEach((c, i)=>{
    const chip = document.createElement('span');
    chip.className = 'swatch-chip swatch-pick';
    chip.style.background = c;
    chip.title = c + '; press to change, empty to remove';
    chip.addEventListener('click', ev=>{
      ev.stopPropagation();
      openHexBox(chip, {value: c, placeholder: c, swatch: c, onCommit: v=>{
        const next = parts.slice();
        if(v) next[i] = v.toLowerCase(); else next.splice(i, 1);
        putParts(next);
      }});
    });
    sw.appendChild(chip);
  });
  if(parts.length < BG_GRADIENT_MAX){
    const add = document.createElement('span');
    add.className = 'swatch-chip swatch-pick swatch-blank';
    add.title = !parts.length ? 'The paper; press to set a colour'
      : parts.length === 1 ? 'Add a colour, and the field is a gradient' : 'Add another colour to the gradient';
    add.addEventListener('click', ev=>{
      ev.stopPropagation();
      const last = parts[parts.length - 1];
      openHexBox(add, {value: '', placeholder: last || '#ffffff', swatch: last, onCommit: v=>{
        if(v) putParts(parts.concat([v.toLowerCase()]));
      }});
    });
    sw.appendChild(add);
  }
  line.appendChild(sw);
  cr.appendChild(line);
  reset(cr, !!parts.length, ()=> setBackground({color: undefined, gradient: undefined}), 'Back to the paper');
  // The picture: chosen from a file, laid to fill or repeated, taken off.
  const pr = row('Picture');
  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'editor-btn bg-pick';
  pick.textContent = bg.image ? 'Replace…' : 'Choose…';
  pick.title = 'A picture to lay on the field';
  pick.addEventListener('click', ev=>{ ev.stopPropagation(); bgFile.click(); });
  pr.appendChild(pick);
  if(bg.image){
    const fit = document.createElement('select');
    fit.className = 'style-select bg-fit';
    fit.title = 'How the picture is laid on the field';
    [['cover', 'Fill'], ['tile', 'Repeat']].forEach(([v, t])=>{
      const o = document.createElement('option'); o.value = v; o.textContent = t; fit.appendChild(o);
    });
    fit.value = bg.fit === 'tile' ? 'tile' : 'cover';
    fit.addEventListener('change', ()=> setBackground({fit: fit.value === 'tile' ? 'tile' : undefined}));
    pr.appendChild(fit);
  }
  reset(pr, !!bg.image, ()=> setBackground({image: undefined, fit: undefined}), 'Take the picture off');
}
function openBackgroundMenu(x, y){
  if(readOnlyView) return;
  buildBackgroundMenu();
  bgMenu.hidden = false;
  const host = document.querySelector('.app > .main').getBoundingClientRect();
  const w = bgMenu.offsetWidth, h = bgMenu.offsetHeight;
  let left = x - host.left + 2, top = y - host.top + 2;
  if(left + w > host.width - 4) left = x - host.left - w - 2;
  if(top + h > host.height - 4) top = y - host.top - h - 2;
  bgMenu.style.left = Math.max(4, left) + 'px';
  bgMenu.style.top = Math.max(4, top) + 'px';
}
function closeBackgroundMenu(){ bgMenu.hidden = true; }
bgMenu.addEventListener('mousedown', ev=> ev.stopPropagation());
bgMenu.addEventListener('click', ev=> ev.stopPropagation());
/* Any press elsewhere puts it away, as the other menus over the chart go;
   a colour's own code box, which opens over the page, is not elsewhere. */
document.addEventListener('pointerdown', ev=>{
  if(bgMenu.hidden || bgMenu.contains(ev.target)) return;
  if(ev.target.closest && ev.target.closest('.hex-pop, .color-pop, input[type="color"]')) return;
  closeBackgroundMenu();
}, true);
document.addEventListener('keydown', ev=>{ if(ev.key === 'Escape' && !bgMenu.hidden) closeBackgroundMenu(); });
(document.querySelector('.app > .main') || document.body).appendChild(bgMenu);

/* The chart's logo (settings.logo), picked in About; kept no larger than
   LOGO_IMAGE_MAX on its long side, which is twice the top bar's height many
   times over. */
const LOGO_IMAGE_MAX = 800;
const logoFile = document.createElement('input');
logoFile.type = 'file';
/* An SVG stays inside the chart, never a file on the site (MEDIA_EXT). */
logoFile.accept = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml';
logoFile.id = 'chartLogoFile';
logoFile.hidden = true;
document.body.appendChild(logoFile);
function setChartLogo(src){
  if(readOnlyView) return;
  const was = typeof SETTINGS.logo === 'string' ? SETTINGS.logo : '';
  if((src || '') === was) return;
  applyEdit(()=>{ if(src) SETTINGS.logo = src; else delete SETTINGS.logo; });
  showChartWords();
}
logoFile.addEventListener('change', ()=>{
  const f = logoFile.files && logoFile.files[0];
  logoFile.value = '';
  if(!f) return;
  backgroundFromFile(f, LOGO_IMAGE_MAX).then(setChartLogo)
    .catch(err=> flashStatus(String(err && err.message || err)));
});
document.getElementById('chartLogoPick').addEventListener('click', ()=> logoFile.click());
document.getElementById('chartLogoClear').addEventListener('click', ()=> setChartLogo(''));
document.getElementById('chartLogoPlace').addEventListener('click', e=>{
  const b = e.target.closest('[data-logo-place]');
  if(!b || readOnlyView) return;
  const place = b.dataset.logoPlace === 'left' ? undefined : b.dataset.logoPlace;
  if(place === SETTINGS.logoPlace) return;
  applyEdit(()=>{ if(place) SETTINGS.logoPlace = place; else delete SETTINGS.logoPlace; });
  showChartWords();
});

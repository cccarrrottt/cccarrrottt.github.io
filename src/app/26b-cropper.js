/* Cropping a portrait and shrinking a picture to keep: the editor's,
   moved from 26-bio-crop.js out of a reader's program (8.12). Lazy on the
   site. */
/* `shape` is 'circle' for a character bio, 'square' for a sticker and
   'rect' for a card's picture or a picture element, which may be any
   rectangle.
   It changes only what the chooser DRAWS. The selection stays a square
   either way, because a bio's picture is stored square and clipped to a
   circle when the entry is rendered — so a circular selection would be
   the same rectangle with the corners thrown away twice. What the round
   frame buys is honesty: the user sees the part that will actually
   survive the clip, instead of picking a square and being surprised by
   which corners vanish. */
function openCropper(file, title, shape){
  return new Promise((resolve, reject)=>{
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onerror = ()=>{ URL.revokeObjectURL(url); reject(new Error(`"${file.name}" is not an image this browser can read.`)); };
    probe.onload = ()=>{
      cropNat = {w: probe.naturalWidth, h: probe.naturalHeight};
      cropImage.src = url;
      document.getElementById('cropTitle').textContent = title || 'Choose the part to use';
      cropFree = shape === 'rect';
      cropFrame.classList.toggle('circle', shape === 'circle');
      document.getElementById('cropHint').textContent = shape === 'circle'
        ? 'Drag inside the circle to move it, or a corner to resize. Only what is inside the circle is kept.'
        : cropFree ? 'Drag inside the frame to move it, or a corner to resize.'
        : 'Drag inside the square to move it, or a corner to resize.';
      cropOverlay.classList.add('open');
      cropResolve = resolve;
      // The frame can only be placed once the preview has been laid out.
      requestAnimationFrame(()=> requestAnimationFrame(resetCropSel));
    };
    probe.src = url;
  });
}
/* The part a person chooses is what they want to SEE inside the frame;
   the frame's border then lies over its edge. Taken exactly, a thin
   border (under one unit) left a gap between itself and the picture, and
   the cure was resizing the picture by hand (the owner's list of 8.12).
   So a portrait's crop is taken this much wider on every side — as far as the image
   goes — and keeps its proportion. */
const CROP_BLEED = 0.03;
function bledCrop(crop, iw, ih){
  const s = crop.s, t = crop.t || crop.s;
  const dx = s * CROP_BLEED, dy = t * CROP_BLEED;
  // As far as the image goes on its nearest side, the same share both ways.
  const k = Math.max(0, Math.min(1, crop.x/dx, crop.y/dy, (iw - crop.x - s)/dx, (ih - crop.y - t)/dy));
  if(!(k > 0)) return crop;
  return {x: crop.x - dx*k, y: crop.y - dy*k, s: s + dx*k*2, t: t + dy*k*2};
}
// `crop` is a rect in the source image's own pixels, or null for all of it.
function downscaleToDataURI(file, crop, max, bleed){
  return new Promise((resolve, reject)=>{
    const reader = new FileReader();
    reader.onerror = ()=> reject(new Error('could not read that file.'));
    reader.onload = ()=>{
      const img = new Image();
      img.onerror = ()=> reject(new Error('that file is not an image this browser can read.'));
      img.onload = ()=>{
        if(crop && bleed) crop = bledCrop(crop, img.width, img.height);
        const sx = crop ? crop.x : 0, sy = crop ? crop.y : 0;
        const sw = crop ? crop.s : img.width, sh = crop ? (crop.t || crop.s) : img.height;
        const scale = Math.min(1, (max || BIO_IMAGE_MAX)/Math.max(sw, sh));
        const w = Math.max(1, Math.round(sw*scale));
        const h = Math.max(1, Math.round(sh*scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        // JPEG unless the source had transparency worth keeping.
        const type = /png|webp|gif/i.test(file.type) ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(type, 0.92));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function clampCropSel(){
  if(cropFree){
    cropSel.s = Math.max(Math.min(CROP_MIN, cropNat.w), Math.min(cropSel.s, cropNat.w));
    cropSel.t = Math.max(Math.min(CROP_MIN, cropNat.h), Math.min(cropSel.t, cropNat.h));
  } else {
    const maxS = Math.min(cropNat.w, cropNat.h);
    cropSel.s = cropSel.t = Math.max(Math.min(CROP_MIN, maxS), Math.min(cropSel.s, maxS));
  }
  cropSel.x = Math.max(0, Math.min(cropSel.x, cropNat.w - cropSel.s));
  cropSel.y = Math.max(0, Math.min(cropSel.y, cropNat.h - cropSel.t));
}

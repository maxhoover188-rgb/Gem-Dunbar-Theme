/* Stone photos on the paper: a photo taken on a plain background has that background taken out, so the stone
   sits on the paper with no box. See-through photos are left as they are. Same method as the Studio's. */
(function(){
// Trim a shop stone photo to the stone itself, so it draws at its true size with no box around it.
// A see-through photo (already cut out) is cropped to what shows. A photo on a plain background has that
// background keyed out from the edges inwards (so pale parts inside the stone stay), with soft edges,
// then is cropped. Turned a quarter if the picture runs the other way from its listed length and width.
// Returns a canvas, or null if the picture can't be read.
function cutStone(im, L, W, keepFrame){
  const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height;
  if (!nw || !nh) return null;
  const k = Math.min(1, 900/Math.max(nw, nh)), w = Math.round(nw*k), h = Math.round(nh*k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d', {willReadFrequently:true}); x.drawImage(im, 0, 0, w, h);
  let id; try { id = x.getImageData(0, 0, w, h); } catch(e){ return null; }
  const d = id.data, N = w*h, edge = [];
  for (let i=0; i<w; i++){ edge.push(i, (h-1)*w+i); }
  for (let j=1; j<h-1; j++){ edge.push(j*w, j*w+w-1); }
  const clear = edge.filter(p=>d[p*4+3] < 200).length;
  if (clear < edge.length*.5){
    // plain background: its color is the median of the edge pixels
    const med = c=>{ const v = edge.map(p=>d[p*4+c]).sort((a,b)=>a-b); return v[v.length>>1]; };
    const bg = [med(0), med(1), med(2)], LO = 9, HI = 34;
    const dist = new Float32Array(N);
    for (let p=0; p<N; p++){ const o = p*4; dist[p] = Math.max(Math.abs(d[o]-bg[0]), Math.abs(d[o+1]-bg[1]), Math.abs(d[o+2]-bg[2])); }
    const seen = new Uint8Array(N), st = [];
    for (const p of edge) if (dist[p] < HI && !seen[p]){ seen[p] = 1; st.push(p); }
    while (st.length){
      const p = st.pop(), px = p % w, py = (p - px)/w;
      const nb = [px>0?p-1:-1, px<w-1?p+1:-1, py>0?p-w:-1, py<h-1?p+w:-1];
      for (const q of nb) if (q >= 0 && !seen[q] && dist[q] < HI){ seen[q] = 1; st.push(q); }
    }
    for (let p=0; p<N; p++){
      if (!seen[p]) continue;
      const o = p*4, a = Math.max(0, Math.min(1, (dist[p]-LO)/(HI-LO)));
      if (a <= 0){ d[o+3] = 0; continue; }
      // take the background's tint back out of the soft edge so no pale fringe is left
      for (let c=0; c<3; c++) d[o+c] = Math.max(0, Math.min(255, Math.round((d[o+c] - bg[c]*(1-a))/a)));
      d[o+3] = Math.round(a*255);
    }
    // shave the edge by two pixels and soften it, so no speckle of background grain is left around the stone
    const M = new Uint8Array(N); for (let p=0; p<N; p++) M[p] = d[p*4+3] >= 160 ? 1 : 0;
    for (let pass=0; pass<2; pass++){ const E = M.slice();
      for (let j=1; j<h-1; j++) for (let i=1; i<w-1; i++){ const p = j*w+i; if (M[p] && !(M[p-1] && M[p+1] && M[p-w] && M[p+w])) E[p] = 0; }
      M.set(E); }
    for (let j=1; j<h-1; j++) for (let i=1; i<w-1; i++){ const p = j*w+i;
      const s = (M[p-w-1]+M[p-w]+M[p-w+1]+M[p-1]+M[p]+M[p+1]+M[p+w-1]+M[p+w]+M[p+w+1])/9;
      d[p*4+3] = Math.min(d[p*4+3], Math.round(s*255)); }
    for (let i=0; i<w; i++){ d[i*4+3] = 0; d[((h-1)*w+i)*4+3] = 0; } for (let j=0; j<h; j++){ d[j*w*4+3] = 0; d[(j*w+w-1)*4+3] = 0; }
    x.putImageData(id, 0, 0);
  }
  if (keepFrame) return clear < edge.length*.5 ? cv : null;
  // crop to what shows
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j=0; j<h; j++) for (let i=0; i<w; i++) if (d[(j*w+i)*4+3] > 24){ if (i<x0) x0=i; if (i>x1) x1=i; if (j<y0) y0=j; if (j>y1) y1=j; }
  if (x1 < 0 || (x1-x0) < 8 || (y1-y0) < 8) return null;
  const bw = x1-x0+1, bh = y1-y0+1, turn = Math.abs(L-W) > .06*Math.max(L,W) && (L > W) !== (bw > bh);
  const out = document.createElement('canvas'); out.width = turn ? bh : bw; out.height = turn ? bw : bh;
  const o = out.getContext('2d');
  if (turn){ o.translate(bh, 0); o.rotate(Math.PI/2); }
  o.drawImage(cv, x0, y0, bw, bh, 0, 0, bw, bh);
  return out;
}
const SEL = '.paper__img img, .thumbs img, img.feature-img';
function fix(im){
  if (!im.matches || !im.matches(SEL) || im.dataset.cut === im.currentSrc || /^data:/.test(im.src)) return;
  if (!im.complete || !im.naturalWidth) return;
  im.dataset.cut = im.currentSrc;
  const cv = cutStone(im, 1, 1, true); if (!cv) return;
  im.srcset = ''; im.removeAttribute('sizes'); im.src = cv.toDataURL('image/png'); im.dataset.cut = im.src; im.classList.add('is-cut');
}
// images from this store's own address can be read; make sure the browser asks for them that way
document.querySelectorAll(SEL).forEach(im=>{ if (im.complete && im.naturalWidth) fix(im); });
document.addEventListener('load', e=>{ if (e.target.tagName === 'IMG') fix(e.target); }, true);
})();

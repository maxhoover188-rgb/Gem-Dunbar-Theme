/* Stone photos on the paper: a photo taken on a plain background has that background taken out, so the stone
   sits on the paper with no box. See-through photos are left as they are. Same method as the Studio's. */
(function(){
// Trim a shop stone photo to the stone itself, so it draws at its true size with no box around it.
// A see-through photo (already cut out) is cropped to what shows. A photo on a plain background has that
// background keyed out from the edges inwards (so pale parts inside the stone stay), with soft edges,
// then is cropped. Turned a quarter if the picture runs the other way from its listed length and width.
// Returns a canvas, or null if the picture can't be read.
// A stone whose cut is known (from its listing) is cut out along that shape: the shape is fitted to where the stone
// clearly is, and everything inside it is kept exactly as photographed. A pale stone on pale paper, or the edge of a
// display plate, can't eat into it or ride along with it. Returns the outline in image pixels, or null to fall back.
function fitShape(d, dist, A, w, h, key, L, W){
  if (!['round','oval','cushion','emerald','square','marquise'].includes(key)) return null;
  const fg = []; for (let p=0; p<w*h; p++) if (A[p]) fg.push(dist[p]);
  if (fg.length < 300) return null;
  fg.sort((a,b)=>a-b); const T = Math.max(40, fg[Math.floor(fg.length*.9)]*.35);
  // where the stone clearly is, and which way it lies
  let n=0, sx=0, sy=0; const S = new Uint8Array(w*h);
  for (let p=0; p<w*h; p++) if (A[p] && dist[p] > T){ S[p] = 1; n++; sx += p % w; sy += (p/w)|0; }
  if (n < 200) return null;
  const cx = sx/n, cy = sy/n; let m20=0, m02=0, m11=0;
  for (let p=0; p<w*h; p++) if (S[p]){ const dx = p%w - cx, dy = ((p/w)|0) - cy; m20 += dx*dx; m02 += dy*dy; m11 += dx*dy; }
  let t0 = .5*Math.atan2(2*m11, m20-m02); t0 = ((t0 + Math.PI/4) % (Math.PI/2) + Math.PI/2) % (Math.PI/2) - Math.PI/4;
  const R = Math.ceil(Math.hypot(w,h)/2) + 2, gapMax = Math.max(3, Math.round(.03*Math.max(w,h))), pts = [];
  for (let p=0; p<w*h; p++) if (S[p]) pts.push(p%w - cx, ((p/w)|0) - cy);
  // its edges: walk out from the middle until the stone runs out (a thin plate edge or shadow past a gap doesn't count)
  const ends = arr=>{ const m = Math.max(...arr), thr = m*.12; const go = dir=>{ let i = R, last = R, gap = 0; while (i>0 && i<arr.length-1){ i += dir; if (arr[i] >= thr){ last = i; gap = 0; } else if (++gap > gapMax) break; } return last - R; }; return [go(-1), go(1)]; };
  const boxAt = t=>{ const c = Math.cos(t), s = Math.sin(t), cu = new Float32Array(2*R), cv = new Float32Array(2*R);
    for (let i=0; i<pts.length; i+=2){ const dx = pts[i], dy = pts[i+1]; cu[Math.round(dx*c + dy*s) + R]++; cv[Math.round(-dx*s + dy*c) + R]++; }
    const [a0,a1] = ends(cu), [b0,b1] = ends(cv); return {t, u0:a0, u1:a1, v0:b0, v1:b1, area:(a1-a0+1)*(b1-b0+1)}; };
  // the angle that fits the stone most tightly, near the one its shape suggests (and square if it's close)
  let best = boxAt(0);
  for (let k=-10; k<=10; k++){ const t = Math.max(-.35, Math.min(.35, t0 + k*Math.PI/360)); const B = boxAt(t); if (B.area < best.area*.985) best = B; }
  const t = best.t, c = Math.cos(t), s = Math.sin(t);
  // pull each side in until it sits on the stone, not on paper, shadow or a plate edge
  const pix = (u,v)=>{ const x = Math.round(cx + u*c - v*s), y = Math.round(cy + u*s + v*c); return (x<0||y<0||x>=w||y>=h) ? -1 : y*w+x; };
  let {u0, u1, v0, v1} = best;
  // a clear display plate behind the stone shows as a pale, greyish band along some sides: learn its color,
  // unless the stone itself is that pale (then it can't be told apart, and nothing is taken off for it)
  const med3 = L=>{ if (!L.length) return null; const m = k=>{ const v = L.map(p=>d[p*4+k]).sort((a,b)=>a-b); return v[v.length>>1]; }; return [m(0), m(1), m(2)]; };
  const band = [], core = [], bu = (u1-u0)*.12, bv = (v1-v0)*.12;
  for (let v=v0; v<=v1; v+=1) for (let u=u0; u<=u1; u+=1){ const p = pix(u,v); if (p < 0 || dist[p] <= 28) continue;
    const o = p*4, hi = Math.max(d[o],d[o+1],d[o+2]), lo = Math.min(d[o],d[o+1],d[o+2]);
    if (u-u0 < bu || u1-u < bu || v-v0 < bv || v1-v < bv){ if (hi > 165 && hi-lo < 70) band.push(p); }
    else if (Math.abs(u-(u0+u1)/2) < (u1-u0)*.25 && Math.abs(v-(v0+v1)/2) < (v1-v0)*.25) core.push(p); }
  let plate = med3(band); const body = med3(core);
  if (plate && (band.length < 40 || !body || Math.max(...plate.map((q,i)=>Math.abs(q-body[i]))) < 55)) plate = null;
  // a stone that is clearly darker or more colorful than a pale plate: pale greyish pixels at its edge are plate
  const bodyHi = body ? Math.max(...body) : 255, bodyCh = body ? bodyHi - Math.min(...body) : 0, usePale = !!body && (bodyHi < 170 || bodyCh > 70);
  const stoneAt = p=>{ if (p < 0 || dist[p] <= 28) return false; const o = p*4;
    if (usePale){ const hi = Math.max(d[o],d[o+1],d[o+2]), lo = Math.min(d[o],d[o+1],d[o+2]); if (hi > 150 && hi-lo < 90 && hi > bodyHi + 35) return false; }
    if (!plate) return true; return Math.max(Math.abs(d[o]-plate[0]), Math.abs(d[o+1]-plate[1]), Math.abs(d[o+2]-plate[2])) > 30; };
  const onStone = (fixed, lo, hi, alongU)=>{ let n = 0, k = 0; for (let q = lo + (hi-lo)*.2; q <= hi - (hi-lo)*.2; q++){ n++; if (stoneAt(alongU ? pix(q, fixed) : pix(fixed, q))) k++; } return n ? k/n : 1; };
  const mu = (u1-u0)*(plate ? .2 : .08), mv = (v1-v0)*(plate ? .2 : .08);
  for (let i=0; i<mu && onStone(u1, v0, v1, false) < .65; i++) u1--;
  for (let i=0; i<mu && onStone(u0, v0, v1, false) < .65; i++) u0++;
  for (let i=0; i<mv && onStone(v1, u0, u1, true) < .65; i++) v1--;
  for (let i=0; i<mv && onStone(v0, u0, u1, true) < .65; i++) v0++;
  const bw = u1-u0+1, bh = v1-v0+1;
  if (bw < 12 || bh < 12) return null;
  const r1 = Math.max(bw,bh)/Math.min(bw,bh), r2 = Math.max(L,W)/Math.min(L,W) || 1;
  if (Math.abs(r1/r2 - 1) > .3) return null;
  // the cut's outline, long side along the stone's long side, pulled in a hair so no paper shows at the rim
  const inset = Math.max(.7, .025*Math.min(bw, bh)), uc = (u0+u1)/2, vc = (v0+v1)/2, a = bw/2 - inset, b = bh/2 - inset, wide = bw >= bh;
  const ring = (k, f)=>Array.from({length:k}, (_,i)=>f(i/k*Math.PI*2));
  let U;
  if (key==='emerald'){
    // how big the corners are: move each corner's cut inward until it lands on the stone
    const sh = Math.min(a, b), cut = [];
    for (const [sx2, sy2] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      let got = .5;
      for (let f=.08; f<=.5; f+=.02){ const r = sh*f; let n = 0, k = 0;
        for (let q=.25; q<=.75; q+=.05){ const u = uc + sx2*(a - r*(1-q)), v = vc + sy2*(b - r*q); n++; if (stoneAt(pix(u,v))) k++; }
        if (k/n >= .85){ got = f; break; } }
      cut.push(got); }
    cut.sort((x,y)=>x-y); const f = Math.max(.16, Math.min(.5, cut[3] + .05)), cA = f*sh/a, cB = f*sh/b;
    U = [[-1+cA,-1],[1-cA,-1],[1,-1+cB],[1,1-cB],[1-cA,1],[-1+cA,1],[-1,1-cB],[-1,-1+cB]];
  }
  else if (key==='square') U = [[-1,-1],[1,-1],[1,1],[-1,1]];
  else if (key==='cushion') U = ring(48, q=>{ const x = Math.cos(q), y = Math.sin(q); return [Math.sign(x)*Math.abs(x)**.55, Math.sign(y)*Math.abs(y)**.55]; });
  else if (key==='marquise') U = ring(48, q=>[Math.cos(q), Math.sin(q)*Math.abs(Math.sin(q))**.35]);
  else U = ring(72, q=>[Math.cos(q), Math.sin(q)]);
  if (key==='marquise' && !wide) U = U.map(([X,Y])=>[Y,X]);
  const P = U.map(([X,Y])=>{ const u = uc + X*a, v = vc + Y*b; return [cx + u*c - v*s, cy + u*s + v*c]; });
  // it has to agree with where the stone is
  const m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d', {willReadFrequently:true});
  mx.beginPath(); P.forEach(([x,y],i)=> i ? mx.lineTo(x,y) : mx.moveTo(x,y)); mx.closePath(); mx.fill();
  const md = mx.getImageData(0,0,w,h).data; let inter = 0, uni = 0, area = 0, fgN = 0;
  for (let p=0; p<w*h; p++){ const q = md[p*4+3] > 127; if (q && A[p]) inter++; if (q || A[p]) uni++; if (q) area++; if (A[p]) fgN++; }
  if (!fgN || (inter/uni < .55 && (inter/fgN < .75 || area > fgN*2.2))) return null;
  return {P, t, cx, cy, u0:uc-bw/2, v0:vc-bh/2, bw, bh};
}
// draw the photo inside the fitted outline; cropped and squared up unless the frame is kept
function shapeCanvas(im, w, h, F, keepFrame){
  const full = document.createElement('canvas'); full.width = w; full.height = h; const fx = full.getContext('2d');
  fx.beginPath(); F.P.forEach(([x,y],i)=> i ? fx.lineTo(x,y) : fx.moveTo(x,y)); fx.closePath(); fx.clip(); fx.drawImage(im, 0, 0, w, h);
  if (keepFrame) return full;
  const out = document.createElement('canvas'); out.width = Math.round(F.bw); out.height = Math.round(F.bh); const o = out.getContext('2d');
  o.translate(-F.u0, -F.v0); o.rotate(-F.t); o.translate(-F.cx, -F.cy); o.drawImage(full, 0, 0);
  return out;
}
function cutStone(im, L, W, keepFrame, key){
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
    if (key){
      const A = new Uint8Array(N); for (let p=0; p<N; p++) A[p] = seen[p] ? 0 : 1;
      const F = fitShape(d, dist, A, w, h, key, L, W);
      if (F){
        const sc = shapeCanvas(im, w, h, F, keepFrame); if (keepFrame) return sc;
        if (!(Math.abs(L-W) > .06*Math.max(L,W) && (L > W) !== (sc.width > sc.height))) return sc;
        const r = document.createElement('canvas'); r.width = sc.height; r.height = sc.width; const rx = r.getContext('2d');
        rx.translate(sc.height, 0); rx.rotate(Math.PI/2); rx.drawImage(sc, 0, 0); return r;
      }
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
function shapeKey(t){
  t = String(t || '').toLowerCase();
  if (/heart/.test(t)) return 'heart'; if (/marquise|navette/.test(t)) return 'marquise'; if (/pear|tear/.test(t)) return 'pear';
  if (/trill|trian/.test(t)) return 'trillion'; if (/cab|dome/.test(t)) return 'cab'; if (/cushion/.test(t)) return 'cushion';
  if (/emerald|rect|step|baguette|asscher|princess|square|octagon|radiant/.test(t)) return 'emerald';
  if (/round|brilliant/.test(t)) return 'round';
  return t ? 'oval' : null;
}
const SEL = '.paper__img img, .thumbs img, img.feature-img';
function fix(im){
  if (!im.matches || !im.matches(SEL) || im.dataset.cut === im.currentSrc || /^data:/.test(im.src)) return;
  if (!im.complete || !im.naturalWidth) return;
  im.dataset.cut = im.currentSrc;
  // the listing's cut and size, so the stone is cut out along its own shape
  const tag = (im.closest('[data-stone-cut]') || im).getAttribute('data-stone-cut') || '', [cutName, mmText] = tag.split('|');
  const mm = (String(mmText || '').match(/\d+(?:[.,]\d+)?/g) || []).map(v=>parseFloat(v.replace(',', '.'))).filter(v=>v > 0);
  const L = mm[0] || 1, W = mm.length > 1 ? mm[1] : (mm[0] || 1), key = mm.length ? shapeKey(cutName) : null;
  const cv = cutStone(im, L, W, true, key); if (!cv) return;
  im.srcset = ''; im.removeAttribute('sizes'); im.src = cv.toDataURL('image/png'); im.dataset.cut = im.src; im.classList.add('is-cut');
}
// images from this store's own address can be read; make sure the browser asks for them that way
document.querySelectorAll(SEL).forEach(im=>{ if (im.complete && im.naturalWidth) fix(im); });
document.addEventListener('load', e=>{ if (e.target.tagName === 'IMG') fix(e.target); }, true);
})();

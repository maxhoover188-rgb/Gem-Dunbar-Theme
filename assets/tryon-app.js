/* Try it on: camera try-on at true size. Ported from the standalone app into the theme; loaded by sections/tryon-app.liquid. */
(function(){
/* ---------- stones from the store: the section writes them as JSON from the drop and Tray collections ---------- */
// specific gravity by stone name, for estimating a size from carats when a listing has no size
const SG_BY_NAME = [[/opal/,2.1],[/moonstone|sunstone|labradorite|feldspar/,2.6],[/quartz|amethyst|citrine|ametrine|agate|chalcedony/,2.65],
  [/beryl|emerald|aquamarine|morganite|heliodor/,2.72],[/tourmaline|rubellite|indicolite|para[ií]ba/,3.06],[/kunzite|spodumene/,3.18],
  [/peridot/,3.34],[/tanzanite|zoisite/,3.35],[/diamond/,3.52],[/topaz/,3.53],[/spinel|tsavorite/,3.6],[/chrysoberyl|alexandrite/,3.72],
  [/garnet|rhodolite|almandine|hessonite|demantoid|spessartite|grossular/,3.9],[/sapphire|ruby|corundum/,4.0],[/zircon/,4.6]];
// length-to-width ratio and cut-depth factor by shape (the same table the "estimate from carats" tab uses)
const SHAPE_EST = { round:[1,.00103], oval:[1.35,.00105], cushion:[1.15,.0013], emerald:[1.4,.0013], pear:[1.5,.00095], marquise:[2,.0009], heart:[1,.00095], trillion:[1,.0009], cab:[1.3,.0012] };
function shapeKey(t){
  t = String(t || '').toLowerCase();
  if (/heart/.test(t)) return 'heart'; if (/marquise|navette/.test(t)) return 'marquise'; if (/pear|tear/.test(t)) return 'pear';
  if (/trill|trian/.test(t)) return 'trillion'; if (/cab|dome/.test(t)) return 'cab'; if (/cushion/.test(t)) return 'cushion';
  if (/emerald|rect|step|baguette|asscher|princess|square|octagon|radiant/.test(t)) return 'emerald';
  if (/round|brilliant/.test(t)) return 'round';
  return 'oval';
}
// "8 × 6", "8x6", "8 by 6 mm", or one number for a round stone: width × height in mm
function parseMM(s){
  const nums = (String(s == null ? '' : s).match(/\d+(?:[.,]\d+)?/g) || []).map(v=>parseFloat(v.replace(',', '.'))).filter(v=>v > 0);
  if (!nums.length) return null;
  return nums.length === 1 ? [nums[0], nums[0]] : [nums[0], nums[1]];
}
function fromCarat(ct, shape, name){
  const lc = String(name || '').toLowerCase(), sg = (SG_BY_NAME.find(([re])=>re.test(lc)) || [0, 3.0])[1], [ratio, F] = SHAPE_EST[shape] || SHAPE_EST.oval;
  const W = Math.cbrt(ct/(ratio*F*sg));
  return [+(W*ratio).toFixed(1), +W.toFixed(1)];
}
const absUrl = u=> !u ? '' : u.startsWith('//') ? location.protocol + u : u;
const NO_IMG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FBE3D6"/><stop offset="1" stop-color="#C79A8A"/></radialGradient></defs><ellipse cx="50" cy="50" rx="49" ry="49" fill="url(#g)"/></svg>');
// prices in the store's own money format
function money(cents){
  const fmt = String((window.GemDunbar && window.GemDunbar.moneyFormat) || '${{amount}}').replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (m, c)=>String.fromCharCode(+c)).replace(/&amp;/g, '&');
  const n = (+cents || 0)/100, grp = (v, d, ts, ds)=>{ const [i, f] = v.toFixed(d).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ts) + (f ? ds + f : ''); };
  return fmt.replace(/\{\{\s*(\w+)\s*\}\}/, (m, k)=> k==='amount_no_decimals' ? grp(n,0,',','.') : k==='amount_with_comma_separator' ? grp(n,2,'.',',')
    : k==='amount_no_decimals_with_comma_separator' ? grp(n,0,'.',',') : k==='amount_with_apostrophe_separator' ? grp(n,2,"'",'.') : grp(n,2,',','.'));
}
function shopStones(id){
  let raw = []; try{ raw = JSON.parse(document.getElementById(id).textContent) || []; }catch(e){}
  const seen = new Set(), out = [];
  raw.forEach(p=>{
    if (!p) return;
    const num = p.number == null || p.number === '' ? '' : String(p.number).trim();
    const n = /^\d+$/.test(num) ? +num : (num || 'p' + p.pid);
    if (seen.has(String(n))) return; seen.add(String(n));
    const count = Math.max(1, parseInt(p.stone_count, 10) || 1);
    const ct = parseFloat(String(p.carat == null ? '' : p.carat).replace(',', '.'));
    const shape = shapeKey(p.shape), title = String(p.title || 'Stone');
    let mm = parseMM(p.size_mm), est = false;
    if (!mm){ est = true; mm = ct > 0 ? fromCarat(ct/count, shape, `${p.kind || ''} ${title}`) : [8, 6]; }
    out.push({ n, name:title, ct: ct > 0 ? ct.toFixed(2) : '', cents: +p.cents || 0, price: (+p.cents || 0)/100, priceText: p.price || '',
      L:+mm[0], W:+mm[1], est, pair: count > 1, count, from: p.from === 'tray' ? 'tray' : 'drop', img: absUrl(p.image) || NO_IMG,
      url: p.url || '', available: p.available !== false, kind: String(p.kind || ''), shape, aspect: +p.aspect || 1 });
  });
  return out;
}
// images from the store's CDN, loaded so their pixels can be read (needed for outlines, pictures and saved photos);
// if the CDN refuses that, load them plainly so they still show
function corsImage(src, onload){
  const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async';
  i.addEventListener('error', function retry(){ i.removeEventListener('error', retry); if (i.crossOrigin){ i.removeAttribute('crossorigin'); i.src = src; } });
  if (onload) i.addEventListener('load', onload);
  i.src = src; return i;
}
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
function cutStone(im, L, W, key, keepFrame){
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
// ?stone=13 (from a product page) or #stone-13
const stoneParam = ()=>{ const q = new URLSearchParams(location.search).get('stone'); if (q) return q.trim(); const m = /^#stone-([\w-]+)$/.exec(location.hash); return m ? m[1] : null; };
function download(blob, name){
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(u), 4000);
}
const root = document.querySelector('.gd-tryon');
if (!root || !document.getElementById('stage')) return;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stage = $('stage'), vid = $('vid'), shot = $('shot'), ov = $('ov'), ctx = ov.getContext('2d');

/* trimming photos is heavy: one at a time while the phone is idle, so taps and scrolling come first; the shown stone goes first */
const cutQ = []; let cutBusy = false, touchedAt = 0, inView = false;
addEventListener('pointerdown', ()=>{ touchedAt = performance.now(); }, {capture:true, passive:true});
addEventListener('touchstart', ()=>{ touchedAt = performance.now(); }, {capture:true, passive:true});
const idleish = f=> setTimeout(function wait(){ (!inView || performance.now() - touchedAt < 700) ? setTimeout(wait, 200) : f(); }, 140);
(function(){ const root = document.querySelector('.gd-tryon'); if (!root || !('IntersectionObserver' in window)){ inView = true; return; }
  const io = new IntersectionObserver(es=>{ if (es.some(e=>e.isIntersecting)){ inView = true; io.disconnect(); } }, {rootMargin:'150px'}); io.observe(root); })();
function queueCut(s, run){ if (typeof cur !== 'undefined' && s === cur && inView){ run(); return; } cutQ.push([s, run]); if (!cutBusy){ cutBusy = true; idleish(pumpCut); } }
function pumpCut(){ const i = cutQ.findIndex(([s])=> s === cur); const next = cutQ.splice(i >= 0 ? i : 0, 1)[0]; if (next) next[1](); if (cutQ.length) idleish(pumpCut); else cutBusy = false; }
/* ---------- stones: the store's drop and Tray listings; ppmX/ppmY = image pixels per millimeter ---------- */
let relist = 0;
const stones = [];                                 // (the original's rendered sample stones are not part of the store)
const drop = shopStones('gd-tryon-data').map(d=>{
  const s = {...d, id:'d'+d.n, listing:true, sample: d.from==='drop', name: typeof d.n === 'number' ? `#${d.n} ${d.name}` : d.name,
    ct: d.ct ? `${d.ct} ct${d.pair?' total':''}` : 'carats not listed', thumb:d.img, ppmX:600/d.L, ppmY:600/(d.aspect||1)/d.W};
  // ready once the photo is trimmed (or can't be): Studio designs are drawn from the trimmed stones
  // the stone shows once its cut-out is ready (or can't be made), never the photo with its background
  let fin; const done = ()=>{ if (!s.cutDone){ s.cutDone = true; fin(); clearTimeout(relist); relist = setTimeout(()=>{ renderStones(); drawIdle(); }, 120); } };
  s.ready = new Promise(r=>fin=r); setTimeout(done, 8000);
  s.frames = [corsImage(d.img, function(){ const im = this; queueCut(s, ()=>cutNow.call(im)); })];
  function cutNow(){
    s.ppmX = this.naturalWidth/s.L; s.ppmY = this.naturalHeight/s.W; bezels.clear();
    // trim the photo to the stone so it shows at its true size, with no box around it
    let cv = null; try{ cv = cutStone(this, s.L, s.W, s.shape); }catch(e){} if (!cv) return done();
    const url = cv.toDataURL('image/png'), n = new Image();
    n.onerror = ()=>done(); n.onload = ()=>{ s.frames = [n]; s.thumb = url; s.ppmX = n.naturalWidth/s.L; s.ppmY = n.naturalHeight/s.W; bezels.clear(); done(); };
    n.src = url;
  }
  return s;
});
const sameNo = (s, sid)=> String(s.n) === String(sid);
let cur = drop[0] || null;

/* ---------- metals ---------- */
const metals = {
  yellow:['#A3812F','#FBE6A0','#DDB85C','#FFF9E2'],
  white:['#6E7378','#F2F4F6','#A9AFB5','#FFFFFF'],
  rose:['#7E4636','#F5C9B4','#B9775F','#FFF0E8'],
  silver:['#5C5F63','#E3E4E6','#979A9E','#F7F7F7']
};
const metal = () => metals[document.querySelector('input[name=metal]:checked').value];
document.querySelectorAll('input[name=metal]').forEach(r=>r.addEventListener('change', ()=>{ bezels.clear(); rebuildDesign(); }));

/* ---------- UI ---------- */
const card = s=>`<button class="stone" type="button" data-id="${esc(s.id)}" aria-pressed="${s===cur}">${s.listing && !s.own && !s.design && !s.cutDone ? '<i class="thumbPh" aria-hidden="true"></i>' : `<img alt="" src="${esc(s.thumb)}">`}<strong>${esc(s.name)}</strong><span>${s.est&&!s.own?'about ':''}${s.L} × ${s.W} mm</span>${s.pair?'<em>Pair, one shown per ear</em>':''}${s.listing&&!s.own&&s.available===false?'<em>Sold</em>':''}</button>`;
let filter = 'all';
const mine = [];                                   // stones people add themselves, kept in this browser
const pool = ()=> filter==='drop' ? drop.filter(d=>d.sample) : filter==='tray' ? drop.filter(d=>!d.sample) : filter==='mine' ? mine : filter==='studio' ? designStones() : [...designStones(), ...mine, ...drop];
function renderStones(){
  const q = ($('stoneQ').value||'').trim().toLowerCase();
  const list = pool().filter(s=>!q || `${s.name} ${s.kind||''}`.toLowerCase().includes(q));
  $('stoneList').innerHTML = list.length ? list.map(card).join('')
    : `<p class="empty">${filter==='mine' && !mine.length ? 'No stones of your own yet. Use “Add your own stone” below.' : filter==='studio' && !designs.length ? 'No Studio designs yet. In the Studio, tap “Try it on” to bring your design and saved layouts here.' : !drop.length && filter!=='mine' && filter!=='studio' ? 'No stones from the shop yet.' : 'No stones match that.'}</p>`;
}
function setFilter(f){ filter = f; document.querySelectorAll('#fchips button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.f===f)); renderStones(); }
$('fchips').addEventListener('click', e=>{ const b = e.target.closest('button'); if (b) setFilter(b.dataset.f); });
$('stoneQ').addEventListener('input', renderStones);
function pickStone(s){ cur = s; partSm = {}; $('fingerSeg').hidden = mode()!=='ring' || !!(s && s.parts); renderStones(); updatePill(); drawIdle(); bezels.clear(); }
$('stoneList').addEventListener('click', e=>{ const b = e.target.closest('.stone'); if (!b) return; const s = [...designStones(), ...mine, ...drop, ...stones].find(x=>String(x.id)===b.dataset.id); if (!s) return; if (s.design) pickDesign(s); pickStone(s); });
/* ---------- designs from the Studio ---------- */
// designs made in the Studio arrive in the link (#s=: the current design plus every saved layout; #d=: one design)
// and are kept here, so they stay in "Studio designs" for next time
const SD = 'gem-dunbar-studio-designs';
let designs = [];                                  // [{id, name, d, stone}]
const loadedImg = i=> i.complete && i.naturalWidth ? Promise.resolve() : new Promise(r=>{ i.addEventListener('load', r, {once:true}); i.addEventListener('error', ()=>setTimeout(r, 1500), {once:true}); });
const where = d=> ({ring:'ring', wrist:'wrist', neck:'neck', ear:'ear'})[d.set];
const pieceName = d=> ({ring:'Ring', wrist:'Bracelet', neck:'Necklace', ear:'Earrings', tray:'Layout'})[d.set] || 'Design';
function composeDesign(d, id, name){
  const PPM = 24, rim = d.hold==='loose' ? 0 : .6;
  const its = (d.items||[]).map(i=>({i, s:drop.find(x=>sameNo(x, i.sid))})).filter(o=>o.s && o.s.frames[0].naturalWidth);
  if (!its.length) return null;
  // box around every stone, turned as it was placed
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  its.forEach(({i,s})=>{ const a = (i.r||0)*Math.PI/180, hw = s.L/2+rim, hh = s.W/2+rim;
    [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].forEach(([u,v])=>{ const X = i.x + u*Math.cos(a) - v*Math.sin(a), Y = i.y + u*Math.sin(a) + v*Math.cos(a);
      x0=Math.min(x0,X); y0=Math.min(y0,Y); x1=Math.max(x1,X); y1=Math.max(y1,Y); }); });
  const cv = document.createElement('canvas'); cv.width = Math.ceil((x1-x0)*PPM)+2; cv.height = Math.ceil((y1-y0)*PPM)+2;
  const c = cv.getContext('2d');
  its.forEach(({i,s})=>{
    const img = s.frames[0], dw = img.naturalWidth/s.ppmX*PPM, dh = img.naturalHeight/s.ppmY*PPM, r = rim*PPM;
    c.save(); c.translate((i.x-x0)*PPM+1, (i.y-y0)*PPM+1); c.rotate((i.r||0)*Math.PI/180);
    const hold = (i.st && i.st.hold) || d.hold || 'prong';
    if (hold==='bezel') c.drawImage(bezel(s), -dw/2-r, -dh/2-r, dw+r*2, dh+r*2);
    c.drawImage(img, -dw/2, -dh/2, dw, dh);
    if (hold==='bezel') c.drawImage(lip(s), -dw/2, -dh/2, dw, dh);
    else if (hold==='prong') prongSpots(s).forEach(([px,py])=>bead(c, px*dw, py*dh, Math.max(1.5, PPM*.42)));
    c.restore();
  });
  let thumb = ''; try{ thumb = cv.toDataURL('image/png'); }catch(e){ thumb = its[0].s.thumb; }
  return {id, name, kind:'studio design', cxm:(x0+x1)/2, cym:(y0+y1)/2, L:+(x1-x0).toFixed(1), W:+(y1-y0).toFixed(1), ct:`${its.length} stone${its.length>1?'s':''}`,
          frames:[cv], thumb, ppmX:PPM, ppmY:PPM, design:true, own:true, src:d};
}
const partsOf = (d, id, name)=>{
  if (d.set !== 'ring' || !(d.parts && d.parts.length > 1)) return null;
  const P = d.parts.map(p=>({finger:p.finger, size:+p.size || 6.5, band:+p.band || 2, stone:composeDesign({...d, items:p.items}, id+'-'+p.finger, name)})).filter(p=>p.stone);
  return P.length > 1 ? P : null;
};
async function buildDesigns(){
  const need = new Set(); designs.forEach(x=>(x.d.items||[]).forEach(i=>{ const s = drop.find(y=>sameNo(y, i.sid)); if (s) need.add(s); }));
  await Promise.all([...need].map(s=>s.ready || loadedImg(s.frames[0])));
  designs.forEach(x=>{ x.stone = composeDesign(x.d, x.id, x.name); if (x.stone) x.stone.parts = partsOf(x.d, x.id, x.name); });
  designs = designs.filter(x=>x.stone);
}
const designStones = ()=> designs.map(x=>x.stone).filter(Boolean);
function keepDesigns(){ try{ localStorage.setItem(SD, JSON.stringify(designs.map(({name,d})=>({name,d})))); }catch(e){} }
function rebuildDesign(){                          // the metal changed: redo every design's settings in the new metal
  if (!designs.length) return; const wasId = cur && cur.design ? cur.id : null;
  designs.forEach(x=>{ x.stone = composeDesign(x.d, x.id, x.name) || x.stone; if (x.stone) x.stone.parts = partsOf(x.d, x.id, x.name); });
  if (wasId){ const s = designStones().find(s=>s.id===wasId); if (s){ cur = s; updatePill(); drawIdle(); } }
  renderStones();
}
function pickDesign(s, fromLink){
  // match the Studio: where it's worn (only when it first arrives from the Studio) and the ring size
  const d = s.src, w = fromLink && where(d);
  if (w){ const r = document.getElementById('m-'+w); if (r && !r.checked){ r.checked = true; r.dispatchEvent(new Event('change', {bubbles:true})); } }
  if (d.finger){ const fr = document.getElementById('f-'+d.finger); if (fr) fr.checked = true; smooth = null; }
  if (d.ringSize && [...sel.options].some(o=>+o.value===+d.ringSize)){ sel.value = String(d.ringSize); updateSize(); }
}
const unb64u = s=> Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
async function unpack(s){
  const bytes = unb64u(s.slice(1));
  if (s[0]==='z'){ const ds = new DecompressionStream('deflate-raw'); return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).text()); }
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function openBundle(cur0, saved){
  designs = [];
  if (cur0 && (cur0.items||[]).length) designs.push({id:'sd-cur', name:`Current design (${pieceName(cur0)})`, d:cur0});
  (saved||[]).forEach((l,n)=>designs.push({id:'sd'+n, name:String(l.name||`Saved layout ${n+1}`).slice(0,60), d:l.d}));
  designs.forEach((x,n)=>{ x.id = 'sd'+n; });
  // the designs are kept on this device now: take the link off the address, so switching to the necklace or earrings
  // (which reloads the page) doesn't open them again and jump back to the ring
  try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}
  // the metal from the Studio's current design
  const mt = {yellow:'mt-y', white:'mt-w', rose:'mt-r', silver:'mt-s'}[(cur0||saved?.[0]?.d||{}).metal]; if (mt){ $(mt).checked = true; bezels.clear(); }
  await buildDesigns(); keepDesigns();
  if (!designs.length){ setStatus('Those designs have no stones this page knows yet'); return; }
  setFilter('studio'); const s = designStones()[0]; pickDesign(s, true); pickStone(s);
}
function fromHash(){
  const sm = /^#s=([zj][\w-]+)$/.exec(location.hash);
  if (sm){ unpack(sm[1]).then(b=>openBundle(b.cur, b.saved)).catch(()=>setStatus('That link from the Studio didn’t open')); return; }
  const dm = /^#d=([zj][\w-]+)$/.exec(location.hash);
  if (dm){ unpack(dm[1]).then(d=>openBundle(d, [])).catch(()=>setStatus('That design link didn’t open')); return; }
  // a link from a listing, like ?stone=13 or #stone-13, opens with that stone ready
  const sp = stoneParam(); if (!sp) return;
  const d = drop.find(x=>sameNo(x, sp)); if (!d) return;
  pickStone(d);
  requestAnimationFrame(()=>document.querySelector(`.gd-tryon [data-id="${CSS.escape(d.id)}"]`)?.scrollIntoView({block:'nearest',inline:'center'}));
}
// designs kept from an earlier visit
let designsReady = Promise.resolve();
try{ designs = (JSON.parse(localStorage.getItem(SD)) || []).map((l,n)=>({id:'sd'+n, name:l.name, d:l.d})); if (designs.length) designsReady = buildDesigns().then(renderStones); }catch(e){}
addEventListener('hashchange', fromHash);

const sel = $('ringSize');
sel.innerHTML = '<option value="6.5">Not sure (average, 6.5)</option>' + Array.from({length:21},(_,i)=>3+i*.5).map(v=>`<option value="${v}">${v}</option>`).join('');
const fingerMm = () => 11.63 + 0.8128*parseFloat(sel.value);
function updateSize(){ $('sizeNote').textContent = `Finger about ${fingerMm().toFixed(1)} mm across. The camera uses this as its ruler.`; }
sel.addEventListener('change', updateSize);

const mode = () => document.querySelector('input[name=mode]:checked').value;
const finger = () => document.querySelector('input[name=finger]:checked')?.value || 'ring';
const earStyle = () => document.querySelector('input[name=ear]:checked').value;
const faceMode = () => mode()==='neck' || mode()==='ear';
function updatePill(){
  if (!cur){ $('pName').textContent = 'No stone picked'; $('pSize').textContent = drop.length ? 'Pick a stone below' : 'Add your own stone below'; return; }
  $('pName').textContent = cur.name;
  $('pSize').textContent = `${cur.est&&!cur.own?'about ':''}${cur.L} × ${cur.W} mm · ${cur.ct}`;
  // a design worn somewhere other than what it was laid out for: say so, quietly
  const made = cur.design && cur.src && where(cur.src), now = mode();
  const AS = {ring:'on a finger', wrist:'on the wrist', neck:'as a pendant', ear:'as earrings'}, OF = {ring:'Ring', wrist:'Bracelet', neck:'Necklace', ear:'Earring'};
  $('pNote').hidden = !(made && made !== now);
  if (made && made !== now) $('pNote').textContent = `${OF[made]} design, shown ${AS[now]}`;
  if (cur.parts && now==='ring'){ $('pNote').hidden = false; $('pNote').textContent = `${cur.parts.length} rings, each on its own finger`; }
}
function setStatus(t){ $('pStatus').textContent = t; }
function drawIdle(){ const wait = cur && cur.listing && !cur.own && !cur.design && !cur.cutDone; $('idleGem').hidden = !cur || wait; if (cur && !wait) $('idleGem').src = cur.thumb; }

/* ---------- add your own stone ---------- */
const dlg = $('dlg');
let own = null, method = 'know', photo = null, handles = null;
const HOW = { know:'measured', photo:'measured from photo', screen:'measured on screen', carat:'estimated from carats' };

function openDlg(){ dlg.hidden = false; $('dlgX').focus(); calcOwn(); }
function closeDlg(){ dlg.hidden = true; $('addOwn').focus(); }
$('addOwn').onclick = openDlg; $('dlgX').onclick = closeDlg; $('dlgCancel').onclick = closeDlg;
dlg.addEventListener('keydown', e=>{ if (e.key==='Escape') closeDlg(); });
dlg.addEventListener('click', e=>{ if (e.target===dlg) closeDlg(); });

/* ---------- marking the stone (and the card) on the photo ---------- */
let sbox = null;      // the stone's box, in photo pixels: [x0,y0,x1,y1]
// background fill from the edges: spreads through pixels that change gently AND stay close to the color it
// started from, so it can't creep across a soft edge into a card or a stone
function wand(p, w, h, tl=10, ta=45){
  const m = new Uint8Array(w*h), seed = new Int32Array(w*h), st = [];
  const d3 = (i,j)=>Math.abs(p[i]-p[j])+Math.abs(p[i+1]-p[j+1])+Math.abs(p[i+2]-p[j+2]);
  const add = (q,s)=>{ if(!m[q]){ m[q]=1; seed[q]=s; st.push(q); } };
  for (let i=0;i<w;i++){ add(i,i); add((h-1)*w+i,(h-1)*w+i); } for (let j=0;j<h;j++){ add(j*w,j*w); add(j*w+w-1,j*w+w-1); }
  // breadth-first, so each pixel is claimed by the nearest edge color first
  for (let hd=0; hd<st.length; hd++){ const q=st[hd], qx=q%w, qy=(q/w)|0, s0=seed[q];
    for (const nq of [qx>0?q-1:-1, qx<w-1?q+1:-1, qy>0?q-w:-1, qy<h-1?q+w:-1])
      if (nq>=0 && !m[nq] && d3(q*4,nq*4) < tl*3 && d3(s0*4,nq*4) < ta*3) add(nq,s0); }
  return m;
}
// cut the stone out of whatever is inside its box, at full photo resolution
function convexHull(pts){
  pts.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  const cr = (o,a,b)=>(a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]), lo=[], up=[];
  for (const p of pts){ while (lo.length>1 && cr(lo[lo.length-2],lo[lo.length-1],p) <= 0) lo.pop(); lo.push(p); }
  for (let i=pts.length-1;i>=0;i--){ const p=pts[i]; while (up.length>1 && cr(up[up.length-2],up[up.length-1],p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0,-1).concat(up.slice(0,-1));
}
function cutBox(){
  eView = null; eSel = -1;
  const [bx0,by0,bx1,by1] = sbox, bw = bx1-bx0, bh = by1-by0;
  // 1. find the stone's outline on a small copy
  const k = Math.min(1, 420/Math.max(bw,bh)), w = Math.max(8,Math.round(bw*k)), h = Math.max(8,Math.round(bh*k));
  const c = document.createElement('canvas'); c.width=w; c.height=h; const x = c.getContext('2d',{willReadFrequently:true});
  x.drawImage(photo, bx0, by0, bw, bh, 0, 0, w, h);
  const p = x.getImageData(0,0,w,h).data, bgm = wand(p, w, h, 8, 38);
  const lab = new Int32Array(w*h), st = [], objs = []; let best = null;
  for (let q0=0;q0<w*h;q0++){
    if (bgm[q0] || lab[q0]) continue;
    const o = {id:q0+1, n:0, cx:0, cy:0}; lab[q0]=o.id; st.push(q0);
    while (st.length){ const q=st.pop(), qx=q%w, qy=(q/w)|0; o.n++; o.cx+=qx; o.cy+=qy;
      for (const nq of [qx>0?q-1:-1, qx<w-1?q+1:-1, qy>0?q-w:-1, qy<h-1?q+w:-1]) if (nq>=0 && !bgm[nq] && !lab[nq]){ lab[nq]=o.id; st.push(nq); } }
    o.cx/=o.n; o.cy/=o.n; o.score = o.n / (1 + Math.hypot(o.cx-w/2, o.cy-h/2)/(w+h)*6); objs.push(o);
    if (!best || o.score > best.score) best = o;
  }
  // a pale stone on a pale background can come apart into pieces: the outline wraps every real piece in the box
  const keep = new Set(best ? objs.filter(o=>o.n >= Math.max(best.n*.04, w*h*.004)).map(o=>o.id) : []);
  const ok = best && [...objs].filter(o=>keep.has(o.id)).reduce((a,o)=>a+o.n,0) > w*h*.06;
  // cut stones are convex: wrap the outline so bright rims and facets that look like the background aren't lost
  let hull;
  if (ok){
    const pts = [];
    for (let y=0;y<h;y++){ let mn=-1, mx=-1; for (let xx=0;xx<w;xx++) if (keep.has(lab[y*w+xx])){ if (mn<0) mn=xx; mx=xx; } if (mn>=0){ pts.push([mn,y],[mx+1,y],[mn,y+1],[mx+1,y+1]); } }
    hull = convexHull(pts);
  } else hull = [[0,0],[w,0],[w,h],[0,h]];
  // the outline in photo pixels, thinned to a handful of dots you can move
  poly = simplify(hull.map(([qx,qy])=>[bx0 + qx/k, by0 + qy/k]), Math.max(bw,bh)*.012);
  autoPoly = poly.map(p=>p.slice()); found = ok; eShape = null; shapeChips();
  renderCut(); drawEdit();
  $('editWrap').hidden = false;
  $('ownMsg').textContent = ok ? 'Stone cut out. Check the outline below.' : 'Couldn’t separate the stone from its background. Fit the outline to the stone below, or redraw the box.';
}
let poly = null, autoPoly = null, found = false;
// fewer points, same shape (Douglas–Peucker), kept between 6 and 24 dots
function simplify(pts, tol){
  const dp = (a, b, list)=>{ let md=0, mi=-1; const [x1,y1]=a, [x2,y2]=b, L=Math.hypot(x2-x1,y2-y1)||1;
    list.forEach((p,i)=>{ const d = Math.abs((x2-x1)*(y1-p[1])-(x1-p[0])*(y2-y1))/L; if (d>md){ md=d; mi=i; } });
    if (md > tol && mi>=0){ return [...dp(a, list[mi], list.slice(0,mi)), list[mi], ...dp(list[mi], b, list.slice(mi+1))]; } return []; };
  if (pts.length < 4) return pts;
  // split the closed loop at its two farthest points
  let i0 = 0, i1 = 0, best = 0; pts.forEach((p,i)=>{ const d = Math.hypot(p[0]-pts[0][0], p[1]-pts[0][1]); if (d>best){ best=d; i1=i; } });
  const A = pts.slice(i0, i1+1), B = pts.slice(i1).concat([pts[0]]);
  let out = [pts[i0], ...dp(pts[i0], pts[i1], A.slice(1,-1)), pts[i1], ...dp(pts[i1], pts[0], B.slice(1,-1))];
  if (out.length < 6){ out = []; for (let j=0;j<8;j++) out.push(pts[Math.floor(j*pts.length/8)]); }
  while (out.length > 24){ out = out.filter((_,j)=>j%2===0); }
  return out;
}
// the tightest box around the outline at any angle: its long side is the stone's length
function minBox(pts){
  let best = null; const cx = pts.reduce((a,p)=>a+p[0],0)/pts.length, cy = pts.reduce((a,p)=>a+p[1],0)/pts.length;
  for (let deg=0; deg<180; deg+=1){
    const t = deg*Math.PI/180, c = Math.cos(t), s2 = Math.sin(t);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for (const [px,py] of pts){ const u=(px-cx)*c+(py-cy)*s2, v=-(px-cx)*s2+(py-cy)*c; if(u<x0)x0=u; if(u>x1)x1=u; if(v<y0)y0=v; if(v>y1)y1=v; }
    const area = (x1-x0)*(y1-y0);
    if (!best || area < best.area - 1e-6) best = {area, t, x0, x1, y0, y1, cx, cy};
  }
  // long side runs across
  if (best.y1-best.y0 > best.x1-best.x0){ const t = best.t + Math.PI/2; return minBoxAt(pts, t, cx, cy); }
  return best;
}
function minBoxAt(pts, t, cx, cy){
  const c = Math.cos(t), s2 = Math.sin(t); let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for (const [px,py] of pts){ const u=(px-cx)*c+(py-cy)*s2, v=-(px-cx)*s2+(py-cy)*c; if(u<x0)x0=u; if(u>x1)x1=u; if(v<y0)y0=v; if(v>y1)y1=v; }
  return {area:(x1-x0)*(y1-y0), t, x0, x1, y0, y1, cx, cy};
}
// cut the full-resolution photo along the outline, turned so the long side runs left to right
function renderCut(){
  const B = minBox(poly), lw = B.x1-B.x0, sh = B.y1-B.y0;
  const kh = Math.min(1, 1400/Math.max(lw,sh)), up = Math.max(1, Math.min(3, 600/Math.max(lw*kh, sh*kh))), z = kh*up;
  const W = Math.max(4, Math.round(lw*z)), H = Math.max(4, Math.round(sh*z)), g = Math.max(1, W/220);
  const hi = document.createElement('canvas'); hi.width = W; hi.height = H; const x = hi.getContext('2d', {willReadFrequently:true});
  // photo pixel (px,py) -> canvas: rotate by -t around the center, then shift into the box
  const place = c=>{ c.translate(-B.x0*z, -B.y0*z); c.scale(z,z); c.rotate(-B.t); c.translate(-B.cx, -B.cy); };
  x.save(); x.imageSmoothingQuality = 'high'; place(x); x.drawImage(photo, 0, 0); x.restore();
  if (up > 1.05){
    const id = x.getImageData(0,0,W,H), s0 = new Uint8ClampedArray(id.data), d = id.data, amt = Math.min(.9, .35*up);
    for (let yy=1;yy<H-1;yy++) for (let xx=1;xx<W-1;xx++){ const i=(yy*W+xx)*4;
      for (let ch=0;ch<3;ch++){ const v = s0[i+ch], bl = (s0[i+ch-4]+s0[i+ch+4]+s0[i+ch-W*4]+s0[i+ch+W*4])/4; d[i+ch] = v + (v-bl)*amt*2; } }
    x.putImageData(id,0,0);
  }
  const mk = document.createElement('canvas'); mk.width = W; mk.height = H; const m = mk.getContext('2d');
  m.filter = `blur(${Math.max(.6, g*.5)}px)`; m.save(); place(m);
  m.beginPath(); poly.forEach(([px,py],i)=> i?m.lineTo(px,py):m.moveTo(px,py)); m.closePath(); m.restore();
  m.fillStyle = '#000'; m.fill();
  x.globalCompositeOperation = 'destination-in'; x.drawImage(mk,0,0); x.globalCompositeOperation = 'source-over';
  own = { cv:hi, found, long:lw, short:sh };
  showOwn();
}

/* ---------- check the outline: move, add and remove dots ---------- */
const eCv = $('eCv'), ex = eCv.getContext('2d');
let eView = null, eSel = -1, eDrag = -1;
function drawEdit(){
  if (!poly) return;
  const xs = poly.map(p=>p[0]), ys = poly.map(p=>p[1]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (!eView || eDrag < 0){ const pad = Math.max(x1-x0, y1-y0)*.25; eView = {x0:Math.max(0,x0-pad), y0:Math.max(0,y0-pad), x1:Math.min(photo.naturalWidth,x1+pad), y1:Math.min(photo.naturalHeight,y1+pad)}; }
  const vw = eView.x1-eView.x0, vh = eView.y1-eView.y0, W = 900, s = W/vw; eView.s = s;
  eCv.width = W; eCv.height = Math.round(vh*s);
  ex.imageSmoothingQuality = 'high'; ex.drawImage(photo, eView.x0, eView.y0, vw, vh, 0, 0, W, eCv.height);
  const P = poly.map(([px,py])=>[(px-eView.x0)*s, (py-eView.y0)*s]);
  ex.fillStyle = 'rgba(20,14,12,.55)'; ex.beginPath(); ex.rect(0,0,W,eCv.height); P.forEach((p,i)=>i?ex.lineTo(...p):ex.moveTo(...p)); ex.closePath(); ex.fill('evenodd');
  ex.strokeStyle = '#F2A097'; ex.lineWidth = 3; ex.beginPath(); P.forEach((p,i)=>i?ex.lineTo(...p):ex.moveTo(...p)); ex.closePath(); ex.stroke();
  const r = Math.max(W/60, 12*W/(eCv.getBoundingClientRect().width || W));
  P.forEach((p,i)=>{ const q = P[(i+1)%P.length], mx2 = (p[0]+q[0])/2, my2 = (p[1]+q[1])/2;
    ex.beginPath(); ex.arc(mx2,my2,r*.65,0,Math.PI*2); ex.fillStyle='rgba(255,255,255,.85)'; ex.fill();
    ex.strokeStyle='#A03E0D'; ex.lineWidth=2.5; ex.beginPath(); ex.moveTo(mx2-r*.35,my2); ex.lineTo(mx2+r*.35,my2); ex.moveTo(mx2,my2-r*.35); ex.lineTo(mx2,my2+r*.35); ex.stroke(); });
  P.forEach((p,i)=>{ ex.beginPath(); ex.arc(p[0],p[1],r,0,Math.PI*2); ex.fillStyle = i===eSel ? '#A03E0D' : '#FFFFFF'; ex.fill(); ex.lineWidth = 3; ex.strokeStyle = '#2B1F1B'; ex.stroke(); });
  $('eDel').disabled = eSel < 0 || poly.length <= 3;
}
const ePt = e=>{ const r = eCv.getBoundingClientRect(), cx = (e.clientX-r.left)/r.width*eCv.width, cy = (e.clientY-r.top)/r.height*eCv.height; return [eView.x0 + cx/eView.s, eView.y0 + cy/eView.s, cx, cy]; };
eCv.addEventListener('pointerdown', e=>{
  if (!poly) return; const [px,py,cx,cy] = ePt(e), r = Math.max(eCv.width/60*1.4, 24*eCv.width/(eCv.getBoundingClientRect().width || eCv.width));
  const P = poly.map(([a,b])=>[(a-eView.x0)*eView.s, (b-eView.y0)*eView.s]);
  let i = P.findIndex(p=>Math.hypot(p[0]-cx, p[1]-cy) < r);
  if (i < 0){ // a + between two dots adds a dot there
    const j = P.findIndex((p,n)=>{ const q = P[(n+1)%P.length]; return Math.hypot((p[0]+q[0])/2-cx, (p[1]+q[1])/2-cy) < r; });
    if (j >= 0){ poly.splice(j+1, 0, [px,py]); i = j+1; }
  }
  eSel = i; eDrag = i; if (i>=0) eCv.setPointerCapture(e.pointerId); drawEdit();
});
eCv.addEventListener('pointermove', e=>{ if (eDrag<0) return; const [px,py] = ePt(e); poly[eDrag] = [Math.max(0,Math.min(photo.naturalWidth,px)), Math.max(0,Math.min(photo.naturalHeight,py))]; drawEdit(); });
eCv.addEventListener('pointerup', ()=>{ if (eDrag<0) return; eDrag = -1; renderCut(); calcOwn(); drawMeasure(); drawEdit(); });
$('eDel').onclick = ()=>{ if (eSel<0 || poly.length<=3) return; poly.splice(eSel,1); eSel = -1; renderCut(); calcOwn(); drawMeasure(); drawEdit(); };
$('eReset').onclick = ()=>{ if (!autoPoly) return; poly = autoPoly.map(p=>p.slice()); eSel = -1; eShape = null; shapeChips(); eView = null; renderCut(); calcOwn(); drawMeasure(); drawEdit(); };

/* ---------- one-tap fix: snap the outline to the stone's shape ---------- */
// each shape as points around a box from -1 to 1, long side left to right; a point, if it has one, at the right
const SHAPES = [['round','Round'],['oval','Oval'],['cushion','Cushion'],['emerald','Emerald'],['square','Square'],['pear','Pear'],['marquise','Marquise'],['heart','Heart'],['trillion','Trillion']];
function unitShape(k){
  const ring = (n, f)=>Array.from({length:n},(_,i)=>f(i/n*Math.PI*2));
  const fit = P=>{ const xs=P.map(p=>p[0]), ys=P.map(p=>p[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
    return P.map(([x,y])=>[(x-x0)/(x1-x0)*2-1, (y-y0)/(y1-y0)*2-1]); };
  if (k==='emerald'){ const c=.36, d=c*.62; return [[-1+d,-1],[1-d,-1],[1,-1+c],[1,1-c],[1-d,1],[-1+d,1],[-1,1-c],[-1,-1+c]]; }
  if (k==='square') return [[-1,-1],[1,-1],[1,1],[-1,1]];
  if (k==='trillion') return fit(ring(18, t=>{ const s=Math.round(t/(Math.PI*2/3)), a=s*Math.PI*2/3, b=t-a; const r=Math.cos(Math.PI/3)/Math.cos(b)*(1+.12*Math.cos(b*3)); return [Math.cos(t)*r, Math.sin(t)*r]; }));
  if (k==='cushion') return ring(24, t=>{ const c=Math.cos(t), s=Math.sin(t); return [Math.sign(c)*Math.abs(c)**.55, Math.sign(s)*Math.abs(s)**.55]; });
  if (k==='pear') return fit(ring(24, t=>[Math.cos(t), Math.sin(t)*Math.sin(t/2)]));
  if (k==='marquise') return ring(24, t=>[Math.cos(t), Math.sin(t)*Math.abs(Math.sin(t))**.35]);
  if (k==='heart') return fit(ring(24, t=>[-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)), 16*Math.sin(t)**3]));
  return ring(24, t=>[Math.cos(t), Math.sin(t)]);   // round and oval
}
// place a shape over the stone: same center, angle and size as the cut-out's tightest box
function shapeOn(k, ref){
  const B = minBox(ref), c = Math.cos(B.t), s = Math.sin(B.t);
  let a = (B.x1-B.x0)/2, b = (B.y1-B.y0)/2; const uc = (B.x0+B.x1)/2, vc = (B.y0+B.y1)/2;
  if (k==='round' || k==='square'){ a = b = (a+b)/2; }
  // shapes with a point: put it at the narrower end of the stone
  let flip = 1;
  if (['pear','heart','trillion'].includes(k)){
    const span = (lo, hi)=>{ let m0=1e9, m1=-1e9; ref.forEach(([px,py])=>{ const u=(px-B.cx)*c+(py-B.cy)*s, v=-(px-B.cx)*s+(py-B.cy)*c; if (u>=lo && u<=hi){ m0=Math.min(m0,v); m1=Math.max(m1,v); } }); return m1-m0; };
    const L = B.x1-B.x0; if (span(B.x1-L*.2, B.x1) > span(B.x0, B.x0+L*.2)) flip = -1;
  }
  return unitShape(k).map(([X,Y])=>{ const u = uc + X*flip*a, v = vc + Y*b; return [B.cx + u*c - v*s, B.cy + u*s + v*c]; });
}
// how closely a shape matches the cut-out (overlap over union, drawn small)
function overlap(A, B){
  const xs = A.concat(B).map(p=>p[0]), ys = A.concat(B).map(p=>p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const k = 120/Math.max(Math.max(...xs)-x0, Math.max(...ys)-y0, 1), cv = document.createElement('canvas'); cv.width = cv.height = 124;
  const g = cv.getContext('2d', {willReadFrequently:true}), path = (P, col)=>{ g.fillStyle = col; g.beginPath(); P.forEach(([x,y],i)=> i ? g.lineTo((x-x0)*k+2,(y-y0)*k+2) : g.moveTo((x-x0)*k+2,(y-y0)*k+2)); g.closePath(); g.fill(); };
  g.globalCompositeOperation = 'lighter'; path(A, '#ff0000'); path(B, '#00ff00');
  const d = g.getImageData(0,0,124,124).data; let both = 0, any = 0;
  for (let i=0;i<d.length;i+=4){ const r = d[i] > 128, gr = d[i+1] > 128; if (r||gr) any++; if (r&&gr) both++; }
  return any ? both/any : 0;
}
let eShape = null;
function shapeChips(){
  const box = $('eShapes'); if (!box || !autoPoly) return;
  const best = found ? SHAPES.map(([k])=>[k, overlap(shapeOn(k, autoPoly), autoPoly)]).sort((p,q)=>q[1]-p[1])[0][0] : null;
  box.innerHTML = SHAPES.map(([k,name])=>{
    const P = unitShape(k).map(([x,y])=>`${(x*14+16).toFixed(1)},${(y*(k==='round'||k==='square'?14:10)+16).toFixed(1)}`).join(' ');
    return `<button type="button" data-shape="${k}" aria-pressed="${eShape===k}"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><polygon points="${P}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>${name}${k===best?'<em>Best fit</em>':''}</button>`;
  }).join('');
}
$('eShapes').addEventListener('click', e=>{
  const b = e.target.closest('button[data-shape]'); if (!b || !autoPoly) return;
  eShape = b.dataset.shape; poly = shapeOn(eShape, autoPoly); eSel = -1; eView = null;
  renderCut(); calcOwn(); drawMeasure(); drawEdit(); shapeChips();
});

function showOwn(){
  const pc = $('ownCv'), k = Math.min(pc.width/own.cv.width, pc.height/own.cv.height), x = pc.getContext('2d');
  x.clearRect(0,0,pc.width,pc.height); x.drawImage(own.cv, (pc.width-own.cv.width*k)/2, (pc.height-own.cv.height*k)/2, own.cv.width*k, own.cv.height*k);
}

/* label the separate objects in a small copy of an image region */
function objects(src, sx, sy, sw, sh, max, tol){
  const k = Math.min(1, max/Math.max(sw,sh)), w = Math.max(8,Math.round(sw*k)), h = Math.max(8,Math.round(sh*k));
  const c = document.createElement('canvas'); c.width=w; c.height=h; const x = c.getContext('2d',{willReadFrequently:true});
  x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  const p = x.getImageData(0,0,w,h).data, bgm = wand(p, w, h, tol, tol*4.5), lab = new Int32Array(w*h), list = [], st = [];
  for (let q0=0;q0<w*h;q0++){
    if (bgm[q0] || lab[q0]) continue;
    const o = {id:list.length+1, n:0, x0:w, y0:h, x1:0, y1:0, sat:0, lum:0}; lab[q0]=o.id; st.push(q0);
    while (st.length){ const q=st.pop(), qx=q%w, qy=(q/w)|0, i=q*4; o.n++;
      if(qx<o.x0)o.x0=qx; if(qx>o.x1)o.x1=qx; if(qy<o.y0)o.y0=qy; if(qy>o.y1)o.y1=qy;
      const a=Math.max(p[i],p[i+1],p[i+2]), b=Math.min(p[i],p[i+1],p[i+2]); o.sat += a?(a-b)/a:0; o.lum += a;
      for (const nq of [qx>0?q-1:-1, qx<w-1?q+1:-1, qy>0?q-w:-1, qy<h-1?q+w:-1]) if (nq>=0 && !bgm[nq] && !lab[nq]){ lab[nq]=o.id; st.push(nq); } }
    o.sat/=o.n; o.lum/=o.n;
    // back to photo pixels
    o.X0 = sx + o.x0/k; o.Y0 = sy + o.y0/k; o.X1 = sx + (o.x1+1)/k; o.Y1 = sy + (o.y1+1)/k;
    o.fill = o.n / ((o.x1-o.x0+1)*(o.y1-o.y0+1));
    o.edge = o.x0<=1 || o.y0<=1 || o.x1>=w-2 || o.y1>=h-2;
    list.push(o);
  }
  return {list, lab, w, h, k};
}
// a bank card: a big, solid rectangle about 1.6 times as long as it is wide
function findCard(){
  const W = photo.naturalWidth, H = photo.naturalHeight, {list} = objects(photo, 0, 0, W, H, 360, 10);
  const cards = list.filter(o=>{ const bw=o.X1-o.X0, bh=o.Y1-o.Y0, r=Math.max(bw,bh)/Math.min(bw,bh);
    return bw*bh > W*H*.06 && o.fill > .78 && r > 1.2 && r < 2 && !o.edge; }).sort((a,b)=>b.n-a.n);
  return cards[0] || null;
}
// the object under a point: try small regions first, then larger, until the object sits wholly inside one
function objectAt(px, py, avoid){
  const W = photo.naturalWidth, H = photo.naturalHeight, m = Math.min(W,H);
  let last = null;
  for (const f of [.1,.16,.24,.34,.48]){
    const half = m*f, sx = Math.max(0,px-half), sy = Math.max(0,py-half), sw = Math.min(W,px+half)-sx, sh = Math.min(H,py+half)-sy;
    const R = objects(photo, sx, sy, sw, sh, 300, 10);
    const tx = Math.round((px-sx)*R.k), ty = Math.round((py-sy)*R.k);
    let o = R.list.find(z=>z.id === R.lab[Math.min(R.h-1,ty)*R.w + Math.min(R.w-1,tx)]);
    if (!o) o = R.list.filter(z=>z.n > 12).sort((a,b)=>Math.hypot((a.X0+a.X1)/2-px,(a.Y0+a.Y1)/2-py) - Math.hypot((b.X0+b.X1)/2-px,(b.Y0+b.Y1)/2-py))[0];
    if (!o) continue;
    if (avoid && o.X0 >= avoid.X0 && o.X1 <= avoid.X1 && o.Y0 >= avoid.Y0 && o.Y1 <= avoid.Y1 && f > .3) continue;
    last = o; if (!o.edge) break;
  }
  if (!last) return null;
  const pad = Math.max(2, (last.X1-last.X0)*.06);
  return [Math.max(0,last.X0-pad), Math.max(0,last.Y0-pad), Math.min(W,last.X1+pad), Math.min(H,last.Y1+pad)];
}
// the stone: the most colorful object that isn't the card. A plain light holder (gem jar, foam) is looked
// inside; a coin is plain too but has nothing colorful in it, so it stays a candidate for the ruler instead.
function findStone(card){
  const W = photo.naturalWidth, H = photo.naturalHeight, {list} = objects(photo, 0, 0, W, H, 360, 10);
  const outside = o => !card || o.X1 < card.X0 || o.X0 > card.X1 || o.Y1 < card.Y0 || o.Y0 > card.Y1;
  const maxN = Math.max(1, ...list.map(o=>o.n));
  const cand = list.filter(o=>o!==card && outside(o) && o.n > Math.max(20, maxN*.01) && !o.edge);
  const opts = [];
  for (const o of cand){
    if (o.lum > 140 && o.sat < .3){
      const inner = objects(photo, o.X0, o.Y0, o.X1-o.X0, o.Y1-o.Y0, 300, 10).list
        .filter(z=>!z.edge && z.n > 10 && z.sat > o.sat + .12).sort((x,y)=>y.sat*Math.sqrt(y.n) - x.sat*Math.sqrt(x.n))[0];
      if (inner && (inner.X1-inner.X0)*(inner.Y1-inner.Y0) > (o.X1-o.X0)*(o.Y1-o.Y0)*.02){ opts.push({o:inner, sat:inner.sat, holder:o}); continue; }
    }
    opts.push({o, sat:o.sat});
  }
  const best = opts.sort((x,y)=>(y.sat - x.sat) || (y.o.n - x.o.n))[0];
  if (!best) return {box:null, coin:null};
  // a round, plain object that isn't the stone (or its jar) is probably the quarter
  const z = best.o;
  const coin = cand.filter(o=>o!==best.o && o!==best.holder).find(o=>{ const bw=o.X1-o.X0, bh=o.Y1-o.Y0; return Math.max(bw,bh)/Math.min(bw,bh) < 1.15 && o.fill > .65 && o.fill < .9 && o.sat < .35; }) || null;
  // a pale stone can come apart into pieces: take in every piece touching or near the stone's box
  let X0 = z.X0, Y0 = z.Y0, X1 = z.X1, Y1 = z.Y1; const gap = Math.min(W,H)*.03;
  for (let grew = true; grew;){ grew = false;
    for (const o of cand){ if (o===z || o===coin || o===best.holder) continue;
      if (o.X0 > X1+gap || o.X1 < X0-gap || o.Y0 > Y1+gap || o.Y1 < Y0-gap) continue;
      if (o.X0<X0||o.Y0<Y0||o.X1>X1||o.Y1>Y1){ X0=Math.min(X0,o.X0); Y0=Math.min(Y0,o.Y0); X1=Math.max(X1,o.X1); Y1=Math.max(Y1,o.Y1); grew = true; } } }
  const pad = Math.max(2,(X1-X0)*.08);
  return {box:[Math.max(0,X0-pad), Math.max(0,Y0-pad), Math.min(W,X1+pad), Math.min(H,Y1+pad)], coin};
}
let cardObj = null, refFound = false;
$('ownFile').addEventListener('change', async e=>{
  const f = e.target.files[0]; if (!f) return;
  const im = new Image(); im.src = URL.createObjectURL(f); await im.decode();
  photo = im; const W = im.naturalWidth, H = im.naturalHeight;
  cardObj = findCard();
  const found = findStone(cardObj), coin = !cardObj && found.coin;
  sbox = found.box || (()=>{ const s0 = Math.min(W,H)*.15; return [W/2-s0, H/2-s0, W/2+s0, H/2+s0]; })();
  if (coin){
    const cy = (coin.Y0+coin.Y1)/2; handles = [[coin.X0, cy], [coin.X1, cy]]; $('ref').value = '24.26';
  } else if (cardObj){
    const bw = cardObj.X1-cardObj.X0, bh = cardObj.Y1-cardObj.Y0, cx = (cardObj.X0+cardObj.X1)/2, cy = (cardObj.Y0+cardObj.Y1)/2;
    handles = bw >= bh ? [[cardObj.X0, cy], [cardObj.X1, cy]] : [[cx, cardObj.Y0], [cx, cardObj.Y1]];
    $('ref').value = '85.6';
  } else {
    const scx = (sbox[0]+sbox[2])/2, cy = Math.min(H*.9, Math.max(H*.1, (sbox[1]+sbox[3])/2));
    handles = scx < W/2 ? [[W*.45, cy], [W*.92, cy]] : [[W*.08, cy], [W*.55, cy]];
  }
  $('markWrap').hidden = false; cutBox();
  // a card in the photo means they want to measure from it
  if (cardObj || coin) document.querySelector('.tabs button[data-m=photo]').click(); else { calcOwn(); drawMeasure(); }
  refFound = !!(cardObj || coin);
});

document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{
  method = b.dataset.m;
  document.querySelectorAll('.tabs button').forEach(x=>x.setAttribute('aria-selected', x===b));
  document.querySelectorAll('.pane').forEach(p=>p.hidden = p.dataset.p !== method);
  if (method==='screen') drawScreen();
  calcOwn(); drawMeasure();
}));

const mCv = $('mCv'), mx = mCv.getContext('2d');
const refName = ()=> ({'85.6':'CARD, long side','53.98':'CARD, short side','24.26':'QUARTER'})[$('ref').value] || 'CARD';
function tag(text, x, y, bg, fg, fs){
  mx.font = `600 ${fs}px "Instrument Sans", sans-serif`; const tw = mx.measureText(text).width, pd = fs*.45;
  const bx = Math.max(2, Math.min(mCv.width - tw - pd*2 - 2, x - tw/2 - pd)), by = Math.max(2, Math.min(mCv.height - fs*1.6 - 2, y));
  mx.fillStyle = bg; mx.beginPath(); mx.roundRect(bx, by, tw+pd*2, fs*1.6, fs*.8); mx.fill();
  mx.fillStyle = fg; mx.textBaseline = 'middle'; mx.fillText(text, bx+pd, by+fs*.8);
}
function drawMeasure(){
  if (!photo) return;
  const W = Math.min(1000, photo.naturalWidth), k = W/photo.naturalWidth, fs = Math.max(13, W/40);
  mCv.width = W; mCv.height = Math.round(photo.naturalHeight*k);
  mx.drawImage(photo,0,0,mCv.width,mCv.height);
  // the stone
  const [x0,y0,x1,y1] = sbox.map(v=>v*k);
  mx.fillStyle = 'rgba(0,0,0,.35)'; mx.beginPath(); mx.rect(0,0,mCv.width,mCv.height); mx.rect(x0,y0,x1-x0,y1-y0); mx.fill('evenodd');
  mx.strokeStyle = '#F2A097'; mx.lineWidth = Math.max(2, W/250); mx.setLineDash([10,6]); mx.strokeRect(x0,y0,x1-x0,y1-y0); mx.setLineDash([]);
  [[x0,y0],[x1,y0],[x0,y1],[x1,y1]].forEach(([x,y])=>{ mx.fillStyle='#F2A097'; mx.fillRect(x-fs*.35,y-fs*.35,fs*.7,fs*.7); });
  const sz = method==='photo' && sized ? ` ${sized.L.toFixed(1)} × ${sized.W.toFixed(1)} mm` : '';
  tag('STONE' + sz, (x0+x1)/2, y0 - fs*1.9 < 2 ? y1 + fs*.4 : y0 - fs*1.9, '#F2A097', '#2B1F1B', fs);
  // the card or quarter
  if (method==='photo'){
    const [a, c] = handles.map(([x,y])=>[x*k,y*k]);
    mx.strokeStyle = '#FFFFFF'; mx.lineWidth = Math.max(3, W/200); mx.beginPath(); mx.moveTo(...a); mx.lineTo(...c); mx.stroke();
    [a,c].forEach(([x,y])=>{ mx.beginPath(); mx.arc(x,y,fs*.7,0,Math.PI*2); mx.fillStyle='#FFFFFF'; mx.fill(); mx.strokeStyle='#2B1F1B'; mx.lineWidth=3; mx.stroke(); });
    tag(`${refName()} = ${$('ref').value} mm`, (a[0]+c[0])/2, Math.max(a[1],c[1]) + fs*1.1, '#FFFFFF', '#2B1F1B', fs);
    $('mTip').textContent = 'Orange box: your stone (tap the stone if it’s wrong). White dots: the two ends of the ' + ($('ref').value==='24.26' ? 'quarter' : 'card’s ' + ($('ref').value==='85.6'?'long':'short') + ' side') + (refFound ? ', found for you. Nudge them if they’re off.' : '. Drag them into place.');
  } else $('mTip').textContent = 'Is the orange box around your stone? If not, tap the stone (or drag a box around it).';
}
let mDrag = null;
const mPt = e=>{ const r = mCv.getBoundingClientRect(); return [(e.clientX-r.left)/r.width*photo.naturalWidth, (e.clientY-r.top)/r.height*photo.naturalHeight]; };
mCv.addEventListener('pointerdown', e=>{
  if (!photo) return; const p = mPt(e), r = mCv.getBoundingClientRect(), u = photo.naturalWidth/r.width, hit = 26*u;
  if (method==='photo'){ const d = handles.map(h=>Math.hypot(h[0]-p[0],h[1]-p[1])), i = d[0]<d[1]?0:1; if (d[i] < hit){ mDrag = {dot:i}; mCv.setPointerCapture(e.pointerId); return; } }
  const cs = [[0,1],[2,1],[0,3],[2,3]].map(([ix,iy],n)=>({n, d:Math.hypot(sbox[ix]-p[0], sbox[iy]-p[1]), ix, iy})).sort((a,b)=>a.d-b.d)[0];
  if (cs.d < hit) mDrag = {corner:cs};
  else if (p[0]>sbox[0] && p[0]<sbox[2] && p[1]>sbox[1] && p[1]<sbox[3]) mDrag = {move:[p[0]-sbox[0], p[1]-sbox[1]]};
  else mDrag = {draw:p, tap:true};
  mCv.setPointerCapture(e.pointerId);
});
mCv.addEventListener('pointermove', e=>{
  if (!mDrag) return; const p = mPt(e), W = photo.naturalWidth, H = photo.naturalHeight, cl = (v,m)=>Math.max(0,Math.min(m,v));
  if (mDrag.dot!==undefined) handles[mDrag.dot] = [cl(p[0],W), cl(p[1],H)];
  else if (mDrag.corner){ sbox[mDrag.corner.ix] = cl(p[0],W); sbox[mDrag.corner.iy] = cl(p[1],H); }
  else if (mDrag.move){ const bw=sbox[2]-sbox[0], bh=sbox[3]-sbox[1], nx=cl(p[0]-mDrag.move[0],W-bw), ny=cl(p[1]-mDrag.move[1],H-bh); sbox=[nx,ny,nx+bw,ny+bh]; }
  else if (mDrag.draw){ const a = mDrag.draw; if (Math.hypot(p[0]-a[0], p[1]-a[1]) < photo.naturalWidth/60 && mDrag.tap) return; mDrag.tap = false; sbox = [Math.min(a[0],p[0]), Math.min(a[1],p[1]), Math.max(a[0],p[0]), Math.max(a[1],p[1])].map((v,i)=>cl(v, i%2?H:W)); }
  if (mDrag.dot===undefined && sbox[2]-sbox[0] < 4) sbox[2] = sbox[0]+4;
  if (mDrag.dot===undefined && sbox[3]-sbox[1] < 4) sbox[3] = sbox[1]+4;
  calcOwn(); drawMeasure();
});
mCv.addEventListener('pointerup', ()=>{
  if (!mDrag) return;
  if (mDrag.tap){ // a tap: box the object under the finger
    const b = objectAt(mDrag.draw[0], mDrag.draw[1], cardObj); mDrag = null;
    if (b){ sbox = b; cutBox(); calcOwn(); drawMeasure(); } return;
  }
  const wasBox = mDrag.dot===undefined; mDrag = null;
  if (sbox[2]<sbox[0]) [sbox[0],sbox[2]]=[sbox[2],sbox[0]]; if (sbox[3]<sbox[1]) [sbox[1],sbox[3]]=[sbox[3],sbox[1]];
  if (wasBox && sbox[2]-sbox[0] > 6 && sbox[3]-sbox[1] > 6) cutBox();
  calcOwn(); drawMeasure();
});
$('ref').addEventListener('change', ()=>{ calcOwn(); drawMeasure(); });

/* lay it on the screen: find how many screen pixels make a millimeter on this device, then fit a box around the stone */
const SREF = { card:[53.98,85.6,3.2], quarter:[24.26,24.26,99] };   // upright card: short side across
// a first guess: phones pack about 6 pixels into a millimeter, computers about 3.8
let pxmm = matchMedia('(pointer:coarse)').matches ? 6 : 3.78;
try{ pxmm = +localStorage.getItem('gd-screen-pxmm') || pxmm; }catch(e){}
$('sCal').value = pxmm;
function drawScreen(){
  pxmm = +$('sCal').value;
  const [w,h,r] = SREF[$('sRef').value];
  Object.assign($('sRefShape').style, {width:w*pxmm+'px', height:h*pxmm+'px', borderRadius: r>50 ? '50%' : r*pxmm+'px'});
  Object.assign($('sBox').style, {width:+$('sL').value*pxmm+'px', height:+$('sW').value*pxmm+'px'});
  $('sCalTxt').textContent = `${pxmm.toFixed(2)} px per mm`;
}
const nudge = d=>{ $('sCal').value = Math.min(8.5, Math.max(2.4, +$('sCal').value + d)).toFixed(2); $('sCal').dispatchEvent(new Event('input')); };
$('sMinus').onclick = ()=>nudge(-.02); $('sPlus').onclick = ()=>nudge(.02);
['sRef','sCal','sL','sW'].forEach(id=>$(id).addEventListener('input',()=>{ if (id==='sCal'){ try{ localStorage.setItem('gd-screen-pxmm', $('sCal').value); }catch(e){} } drawScreen(); calcOwn(); }));
['sRef'].forEach(id=>$(id).addEventListener('change',()=>{ drawScreen(); }));

/* estimate from carats: weight = length x width x width x shape factor x density */
const SHAPE = { round:[1,.00103], oval:[1.35,.00105], cushion:[1.15,.0013], emerald:[1.4,.0013], pear:[1.5,.00095], marquise:[2,.0009], heart:[1,.00095], trillion:[1,.0009], cab:[1.3,.0012] };
['cCt','cSG','cShape','kL','kW','ownName'].forEach(id=>$(id).addEventListener('input', calcOwn));

let sized = null;
function calcOwn(){
  sized = null;
  if (method==='know'){ const L=+$('kL').value, W=+$('kW').value || L; if (L>0) sized = {L:Math.max(L,W), W:Math.min(L,W)}; }
  else if (method==='photo' && own && handles){
    const px = Math.hypot(handles[0][0]-handles[1][0], handles[0][1]-handles[1][1]), ppm = px / +$('ref').value;
    if (px > 8) sized = {L:own.long/ppm, W:own.short/ppm};
  }
  else if (method==='screen'){ sized = {L:Math.max(+$('sL').value,+$('sW').value), W:Math.min(+$('sL').value,+$('sW').value)}; }
  else if (method==='carat'){
    const ct = +$('cCt').value, sg = +$('cSG').value, [r0,F] = SHAPE[$('cShape').value];
    const ratio = own && !['round','heart','trillion'].includes($('cShape').value) ? Math.max(1, own.cv.width/own.cv.height) : r0;
    if (ct > 0){ const W = Math.cbrt(ct/(ratio*F*sg)); sized = {L:W*ratio, W, ct}; }
  }
  const res = $('ownRes');
  if (!own){ res.textContent = 'Choose a photo of the stone first.'; }
  else if (!sized){ res.textContent = 'Now add its size.'; }
  else { res.innerHTML = `<b>${sized.L.toFixed(1)} × ${sized.W.toFixed(1)} mm</b><br>${esc(HOW[method])}${method==='carat'?', so treat it as close, not exact':''}`; }
  $('ownAdd').disabled = !(own && sized);
}


/* your stones are kept in this browser */
const OWN = 'gem-dunbar-own-stones';
function ownStone(o){
  const s = {id:o.n, n:o.n, name:o.name, L:+(+o.L).toFixed(1), W:+(+o.W).toFixed(1), ctRaw:o.ct, ct: +o.ct > 0 ? `${(+o.ct).toFixed(2)} ct` : 'your stone',
             listing:true, own:true, thumb:o.src, src:o.src, how:o.how};
  const i = new Image(); i.onload = ()=>{ s.ppmX = i.naturalWidth/s.L; s.ppmY = i.naturalHeight/s.W; bezels.clear(); }; i.src = o.src; s.frames = [i];
  return s;
}
function keepOwn(){ try{ localStorage.setItem(OWN, JSON.stringify(mine.map(({n,name,L,W,ctRaw,src,how})=>({n,name,L,W,ct:ctRaw,src,how})))); return true; }catch(e){ return false; } }
try{ (JSON.parse(localStorage.getItem(OWN)) || []).forEach(o=>mine.push(ownStone(o))); }catch(e){}
if (!cur && mine.length) cur = mine[0];
$('ownAdd').onclick = ()=>{
  if (!own || !sized) return;
  const s = ownStone({ n:'u'+Date.now().toString(36), name:($('ownName').value.trim() || 'My stone').slice(0,40), L:sized.L, W:sized.W, ct: sized.ct ? String(sized.ct) : '0', src: (u=>u.startsWith('data:image/webp') ? u : own.cv.toDataURL('image/png'))(own.cv.toDataURL('image/webp', .92)), how: HOW[method] });
  mine.unshift(s); const kept = keepOwn();
  setFilter('mine'); pickStone(s); closeDlg();
  if (!kept) setStatus('Added. This browser is full, so it won’t be kept after you leave.');
  own = null; photo = null; handles = null; sbox = null; poly = null; autoPoly = null; eView = null; eSel = -1; $('markWrap').hidden = true; $('editWrap').hidden = true; $('ownFile').value = ''; $('ownCv').getContext('2d').clearRect(0,0,240,180); $('ownMsg').textContent = 'A top-down photo works best.'; calcOwn();
};

/* ---------- trackers: MediaPipe Hands and Face Mesh, loaded from the jsDelivr npm CDN (pinned versions) ---------- */
const MP = { hands:'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/', face:'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/' };
const loaded = {};
function loadScript(src){ return loaded[src] ||= new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=src; s.crossOrigin='anonymous'; s.onload=ok; s.onerror=no; document.head.appendChild(s); }); }
let hands=null, face=null, last=null, loadingMsg='';
// Hand and face tracking share global names, so only one of them can load in a page. Switching between
// hand placements (ring, wrist) and face placements (neck, ears) after one has loaded reloads the page,
// keeping the stone, metal and settings, and turns the camera back on.
const family = ()=> faceMode() ? 'face' : 'hand';
let loadedFamily = null;
async function tracker(){
  if (loadedFamily && loadedFamily !== family()){ resumeAfterReload(); return new Promise(()=>{}); }
  loadedFamily = family();
  if (faceMode()){
    if (!face){
      loadingMsg = 'Loading face tracking…'; setStatus(loadingMsg);
      await loadScript(MP.face + 'face_mesh.js');
      face = new window.FaceMesh({locateFile:f=>MP.face + f});
      face.setOptions({maxNumFaces:1, refineLandmarks:true, minDetectionConfidence:.5, minTrackingConfidence:.5});
      face.onResults(r=>{ last = {kind:'face', lm:r.multiFaceLandmarks?.[0]}; });
      await face.initialize(); loadingMsg = '';
    }
    return face;
  }
  if (!hands){
    loadingMsg = 'Loading hand tracking…'; setStatus(loadingMsg);
    await loadScript(MP.hands + 'hands.js');
    hands = new window.Hands({locateFile:f=>MP.hands + f});
    hands.setOptions({maxNumHands:1, modelComplexity:0, minDetectionConfidence:.6, minTrackingConfidence:.5});
    hands.onResults(r=>{ last = {kind:'hand', lm:r.multiHandLandmarks?.[0]}; });
    await hands.initialize(); loadingMsg = '';
  }
  return hands;
}

/* ---------- camera ---------- */
let stream=null, facing='user', running=false, source=null;
async function startCamera(){
  $('msg').textContent = '';
  try{
    stream?.getTracks().forEach(t=>t.stop());
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:facing, width:{ideal:1280}, height:{ideal:960}}, audio:false});
  }catch(e){
    $('msg').textContent = e.name==='NotAllowedError'
      ? 'The camera isn’t available here. Allow camera access for this site, or use a photo instead.'
      : 'No camera found. Use a photo instead.';
    return;
  }
  vid.controls = false; vid.srcObject = stream; try{ await vid.play(); }catch(e){}
  shot.hidden = true; vid.hidden = false; source = vid;
  const mir = facing==='user'; vid.classList.toggle('mirror',mir); ov.classList.toggle('mirror',mir);
  $('idle').hidden = true; $('flip').style.display = 'grid'; $('tools').hidden = false;
  fitStage(vid.videoWidth, vid.videoHeight);
  if (!running){ running = true; loop(); }
}
$('start').addEventListener('click', startCamera);
$('flip').addEventListener('click', ()=>{ facing = facing==='user' ? 'environment' : 'user'; startCamera(); });

async function placeOnPhoto(){
  try{ const t = await tracker(); last=null; await t.send({image:shot}); await t.send({image:shot}); smooth=null; draw(); }
  catch(err){ setStatus('Tracking failed to load'); }
}
$('photo').addEventListener('change', e=>{ const f = e.target.files[0]; if (f) usePhoto(URL.createObjectURL(f)); });
async function usePhoto(url){
  stream?.getTracks().forEach(t=>t.stop()); stream=null; running=false;
  shot.src = url; await shot.decode();
  shot.hidden = false; vid.hidden = true; source = shot;
  vid.classList.remove('mirror'); ov.classList.remove('mirror');
  $('idle').hidden = true; $('flip').style.display='none'; $('tools').hidden = false;
  fitStage(shot.naturalWidth, shot.naturalHeight);
  await placeOnPhoto();
  if (!running){ running = true; loop(); } // keeps the stone sparkling
}

function fitStage(w,h){
  stage.style.aspectRatio = `${w} / ${h}`;
  ov.width = w; ov.height = h; // draw in source pixels; CSS scales it with the video
}

let busy=false;
async function loop(){
  if (!running) return;
  if (source===vid && !busy && vid.readyState >= 2){
    busy = true;
    try{ const t = await tracker(); await t.send({image:vid}); }catch(e){ setStatus('Tracking failed to load'); }
    busy = false;
  }
  draw();
  requestAnimationFrame(loop);
}

/* ---------- scene light: match the stone's brightness to the room ---------- */
const probe = document.createElement('canvas'); probe.width = probe.height = 12;
const pctx = probe.getContext('2d', {willReadFrequently:true});
let sceneB = 1, probeTick = 0;
function senseLight(){
  if (probeTick++ % 20) return;
  try{
    pctx.drawImage(source, 0, 0, 12, 12);
    const d = pctx.getImageData(0,0,12,12).data; let s=0;
    for (let i=0;i<d.length;i+=4) s += .2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
    const lum = s/(d.length/4)/255;
    sceneB = Math.max(.62, Math.min(1.12, .55 + lum*.95));
  }catch(e){}
}

/* ---------- size check: a bank card (85.6 × 54 mm) or a US quarter (24.26 mm) ---------- */
let corr = 1, calOn = false, rawPpm = 0;
const refKind = () => document.querySelector('input[name=ref]:checked').value;
function drawRef(){
  if (!calOn) return;
  const W = ov.width, H = ov.height, ppm = (rawPpm || W/120) * corr * +$('calSize').value;
  ctx.save(); ctx.setLineDash([10,7]); ctx.lineWidth = Math.max(2, W/300); ctx.strokeStyle = '#F2A097';
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 6;
  if (refKind()==='card'){ const w = 85.6*ppm, h = 53.98*ppm; ctx.beginPath(); ctx.roundRect(W/2-w/2, H*.42-h/2, w, h, 3.2*ppm); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(W/2, H*.42, 24.26*ppm/2, 0, Math.PI*2); ctx.stroke(); }
  ctx.restore();
}
function openCal(){ calOn = true; $('cal').hidden = false; stage.classList.add('calibrating'); $('calSize').value = 1; $('calSize').focus(); if (source===shot) draw(); }
function closeCal(){ calOn = false; $('cal').hidden = true; stage.classList.remove('calibrating'); }
$('calBtn').addEventListener('click', ()=> calOn ? closeCal() : openCal());
$('calDone').addEventListener('click', ()=>{ corr *= +$('calSize').value; closeCal(); $('calBtn').lastChild.textContent = 'Size checked'; smooth = null; if (source===shot) draw(); });
$('calReset').addEventListener('click', ()=>{ corr = 1; $('calSize').value = 1; $('calBtn').lastChild.textContent = 'Check size'; if (source===shot) draw(); });
$('calSize').addEventListener('input', ()=>{ if (source===shot) draw(); });
document.querySelectorAll('input[name=ref]').forEach(r=>r.addEventListener('change', ()=>{
  $('calTip').textContent = refKind()==='card' ? 'Hold a card beside you, match the outline' : 'Hold a quarter beside you, match the circle';
  if (source===shot) draw();
}));

/* ---------- save a photo of the try-on (downloads to this device) ---------- */
$('saveBtn').addEventListener('click', async ()=>{
  if (!source) return;
  try{
    const W = ov.width, H = ov.height, band = Math.round(H*.075), cv = document.createElement('canvas');
    cv.width = W; cv.height = H + band; const c = cv.getContext('2d');
    const mir = source===vid && facing==='user';
    c.save(); if (mir){ c.translate(W,0); c.scale(-1,1); } c.drawImage(source,0,0,W,H); c.drawImage(ov,0,0); c.restore();
    c.fillStyle = '#F2A097'; c.fillRect(0,H,W,band);
    c.fillStyle = '#2B1F1B'; c.textBaseline = 'middle';
    c.font = `${Math.round(band*.42)}px Marcellus, serif`; c.fillText('THE GEM DUNBAR', band*.4, H+band/2);
    if (cur){ c.font = `${Math.round(band*.32)}px "Instrument Sans", sans-serif`; c.textAlign = 'right'; c.fillText(`${cur.name} · ${cur.ct}`, W-band*.4, H+band/2); }
    const blob = await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));
    download(blob, `gem-dunbar-${cur ? String(cur.id).replace(/[^\w-]/g,'') : 'try-on'}.jpg`); setStatus('Photo saved');
  }catch(e){ setStatus('Couldn’t save the photo'); }
});

/* ---------- placement ---------- */
let smooth = null;
const lerp=(a,b,t)=>a+(b-a)*t, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function ease(t){
  if (!smooth || smooth.kind!==t.kind){ smooth = structuredClone(t); return smooth; }
  const k = source===shot ? 1 : .35;
  let da = t.a - smooth.a; da = Math.atan2(Math.sin(da),Math.cos(da));
  for (const key of ['x','y','ppm','span']) smooth[key] = lerp(smooth[key], t[key], k);
  smooth.a += da*k;
  if (t.ears) smooth.ears = t.ears.map((e,i)=>{ const o = smooth.ears?.[i] || e; return {x:lerp(o.x,e.x,k), y:lerp(o.y,e.y,k), vis:lerp(o.vis,e.vis,k), sq:lerp(o.sq,e.sq,k)}; });
  return smooth;
}
function band(c, x1,y1,x2,y2, wpx){
  const [dk, hi, md] = metal(), ang = Math.atan2(y2-y1,x2-x1), nx = -Math.sin(ang), ny = Math.cos(ang);
  const mx=(x1+x2)/2, my=(y1+y2)/2;
  const g = c.createLinearGradient(mx-nx*wpx/2,my-ny*wpx/2,mx+nx*wpx/2,my+ny*wpx/2);
  g.addColorStop(0,dk); g.addColorStop(.35,hi); g.addColorStop(.55,md); g.addColorStop(1,dk);
  c.save(); c.shadowColor='rgba(0,0,0,.35)'; c.shadowBlur=wpx*.8; c.shadowOffsetY=wpx*.3;
  c.strokeStyle=g; c.lineWidth=wpx; c.lineCap='round'; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke(); c.restore();
}
function bead(c, x,y, r){
  const [dk, hi, md, sp] = metal();
  const g = c.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r);
  g.addColorStop(0,sp); g.addColorStop(.35,hi); g.addColorStop(.75,md); g.addColorStop(1,dk);
  c.fillStyle=g; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
}
const bezels = new Map();
const lips = new Map();
function lip(s){
  const key = s.id + metal()[0] + (s.frames[0].src || s.frames[0].width);
  if (lips.has(key)) return lips.get(key);
  const img = s.frames[0], w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.max(2, Math.min(w, h)*.07);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d");
  c.drawImage(bezel(s), 0, 0, w, h);
  c.globalCompositeOperation = "destination-out"; c.drawImage(img, k, k*h/w, w-k*2, h-k*2*h/w);
  lips.set(key, cv); return cv;
}
function bezel(s){
  const key = s.id + metal()[0];
  if (bezels.has(key)) return bezels.get(key);
  const img = s.frames[0], w = img.width, h = img.height, cv = document.createElement('canvas');
  cv.width = w; cv.height = h; const c = cv.getContext('2d');
  c.drawImage(img,0,0); c.globalCompositeOperation = 'source-in';
  const [dk, hi, md, sp] = metal(), g = c.createLinearGradient(0,0,w,h);
  g.addColorStop(0,hi); g.addColorStop(.3,sp); g.addColorStop(.55,md); g.addColorStop(1,dk);
  c.fillStyle = g; c.fillRect(0,0,w,h);
  bezels.set(key, cv); return cv;
}
function prongSpots(s){
  if (s.id==='own') return [[-.36,-.36],[.36,-.36],[-.36,.36],[.36,.36]];
  if (s.shape==='emerald') return [[-.46,-.42],[.46,-.42],[-.46,.42],[.46,.42]];
  if (s.id==='diamond') return Array.from({length:6},(_,i)=>{ const a=i/6*Math.PI*2+Math.PI/6; return [Math.cos(a)*.49, Math.sin(a)*.49]; });
  return Array.from({length:4},(_,i)=>{ const a=i/4*Math.PI*2+Math.PI/4; return [Math.cos(a)*.48, Math.sin(a)*.48]; });
}
// the stone, its sparkle and its setting; sq squeezes it sideways (an ear seen at an angle)
function gem(c, x,y, ppm, a, {sq=1, alpha=1, prongs=true, seed=0}={}){
  if (!cur) return;
  if (cur.design) prongs = false;
  const s = cur, f = s.frames, w = s.L*ppm, h = s.W*ppm;
  if (s.listing && !s.own && !s.design && !s.cutDone) return;
  if (!f[0] || (f[0].complete===false) || !(f[0].width)) return;
  const ixs = s.ppmX ? s.ppmX : s.ppm, iys = s.ppmY ? s.ppmY : s.ppm;
  const dw = f[0].width/ixs*ppm, dh = f[0].height/iys*ppm;
  c.save(); c.translate(x,y); c.rotate(a); c.scale(1, sq); c.globalAlpha = alpha;
  // a soft contact shadow under the stone
  c.save(); c.shadowColor='rgba(0,0,0,.5)'; c.shadowBlur=Math.max(4,ppm*1.4); c.shadowOffsetY=ppm*.5;
  c.fillStyle='rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0,0,w*.47,h*.47,0,0,Math.PI*2); c.fill(); c.restore();
  // crossfade between the rendered frames so the facets catch the light as you move
  if (s.listing && prongs && !s.design){ const rim = Math.max(1.5, ppm*.7), b = bezel(s); c.drawImage(b, -dw/2-rim, -dh/2-rim, dw+rim*2, dh+rim*2); }
  c.filter = `brightness(${sceneB.toFixed(2)})`;
  const ph = (((performance.now()/900 + (smooth?.a||0)*3 + seed) % f.length) + f.length) % f.length, i0 = Math.floor(ph), fr = ph - i0;
  c.drawImage(f[i0], -dw/2, -dh/2, dw, dh);
  if (f.length > 1){ c.globalAlpha = alpha*fr; c.drawImage(f[(i0+1)%f.length], -dw/2, -dh/2, dw, dh); c.globalAlpha = alpha; }
  c.filter = 'none';
  if (s.listing){
    // bezel: the rim behind the stone, and its front lip over the stone's edge
    if (prongs && !s.design) c.drawImage(lip(s), -dw/2, -dh/2, dw, dh);
  } else if (prongs && !s.design) for (const [px,py] of prongSpots(s)) bead(c, px*w, py*h, Math.max(1.4, ppm*.42));
  c.restore();
}

// each ring of a saved design on its own finger, at its own size
const FINGER_LM = {index:[5,6,[9]], middle:[9,10,[5,13]], ring:[13,14,[9,17]], pinky:[17,18,[13]]};
let partSm = {};
function drawParts(P){
  const keep = cur, k = source===shot ? 1 : .35;
  for (const p of keep.parts){
    const F = FINGER_LM[p.finger] || FINGER_LM.ring, mcp = P(F[0]), pip = P(F[1]);
    const fpx = F[2].reduce((a,j)=>a + dist(mcp,P(j)), 0)/F[2].length * (F[0]===17 ? .8 : .88);
    const t = {x:lerp(mcp[0],pip[0],.56), y:lerp(mcp[1],pip[1],.56), a:Math.atan2(pip[1]-mcp[1], pip[0]-mcp[0]), ppm:fpx/(11.63 + 0.8128*p.size)*corr, span:fpx};
    const o = partSm[p.finger];
    if (o){ let da = t.a - o.a; da = Math.atan2(Math.sin(da), Math.cos(da)); for (const key of ['x','y','ppm','span']) t[key] = lerp(o[key], t[key], k); t.a = o.a + da*k; }
    partSm[p.finger] = t;
    const cx = Math.cos(t.a), sy = Math.sin(t.a), half = t.span*.55;
    band(ctx, t.x+sy*half, t.y-cx*half, t.x-sy*half, t.y+cx*half, Math.max(2, t.ppm*p.band));
    // the ring's center is where the band crosses the finger; its stones sit around it as laid out in the Studio
    const ox = -p.stone.cym*t.ppm, oy = p.stone.cxm*t.ppm;
    cur = p.stone; gem(ctx, t.x + ox*cx - oy*sy, t.y + ox*sy + oy*cx, t.ppm, t.a + Math.PI/2); cur = keep;
  }
}
function earSpots(P, W, H){
  // face axes from the cheek edges by the ears (234 one side, 454 the other)
  const A = P(234), B = P(454), mid = [(A[0]+B[0])/2,(A[1]+B[1])/2];
  const fw = dist(A,B), xa = [(B[0]-A[0])/fw,(B[1]-A[1])/fw], ya = [-xa[1], xa[0]];
  const nose = P(1), yaw = ((nose[0]-mid[0])*xa[0] + (nose[1]-mid[1])*xa[1]) / (fw/2);
  const sides = [{top:93, low:132, out:-1, open:1 + yaw}, {top:323, low:361, out:1, open:1 - yaw}];
  return sides.map(sd=>{
    const t=P(sd.top), l=P(sd.low);
    const x = lerp(t[0],l[0],.55) + xa[0]*sd.out*fw*.045 + ya[0]*fw*.02;
    const y = lerp(t[1],l[1],.55) + xa[1]*sd.out*fw*.045 + ya[1]*fw*.02;
    const vis = Math.max(0, Math.min(1, (sd.open - .55)/.25)); // fades as that ear turns away
    const sq = Math.max(.42, Math.min(1, .5 + (sd.open - 1)*.9));
    return {x, y, vis, sq};
  });
}

function draw(){
  const W = ov.width, H = ov.height;
  ctx.clearRect(0,0,W,H);
  if (!source) return;
  senseLight();
  const m = mode();
  if (!cur){ setStatus('Pick a stone below'); drawRef(); return; }
  if (!last || !last.lm || faceMode() !== (last.kind==='face')){
    setStatus(loadingMsg || (m==='ear' ? 'Face the camera, hair tucked back' : m==='neck' ? 'Face the camera' : 'Show your hand, palm away')); smooth=null; drawRef(); return;
  }
  const P = i => [last.lm[i].x*W, last.lm[i].y*H];
  if (m==='ring' && cur.parts){ drawParts(P); drawRef(); setStatus(source===shot ? 'Placed on your photo' : 'Tracking'); return; }
  let t;
  if (m==='ring'){
    // the chosen finger's knuckle and middle joint; its width from the knuckles on either side
    const F = {index:[5,6,[9]], middle:[9,10,[5,13]], ring:[13,14,[9,17]], pinky:[17,18,[13]]}[finger()] || [13,14,[9,17]];
    const mcp=P(F[0]), pip=P(F[1]);
    const fingerPx = F[2].reduce((a,j)=>a + dist(mcp,P(j)), 0)/F[2].length * (F[0]===17 ? .8 : .88);
    // the tracker's knuckle point sits low inside the hand: the middle of the part you can see is just over halfway up
    t = {kind:m, x:lerp(mcp[0],pip[0],.56), y:lerp(mcp[1],pip[1],.56), a:Math.atan2(pip[1]-mcp[1],pip[0]-mcp[0]), ppm:fingerPx/fingerMm(), span:fingerPx};
  } else if (m==='wrist'){
    const w0=P(0), m9=P(9), fingerPx=(dist(P(13),P(9))+dist(P(13),P(17)))/2*.88;
    t = {kind:m, x:w0[0]+(w0[0]-m9[0])*.18, y:w0[1]+(w0[1]-m9[1])*.18, a:Math.atan2(m9[1]-w0[1],m9[0]-w0[0])+Math.PI/2, ppm:fingerPx/fingerMm(), span:dist(P(5),P(17))*.92}; // the wrist is a little narrower than the index-to-pinky knuckles
  } else {
    const iris = (dist(P(469),P(471)) + dist(P(474),P(476)))/2;
    const chin=P(152), top=P(10), len=dist(chin,top), ux=(chin[0]-top[0])/len, uy=(chin[1]-top[1])/len;
    t = {kind:m, x:chin[0]+ux*len*.62, y:chin[1]+uy*len*.62, a:Math.atan2(uy,ux), ppm:iris/11.7, span:dist(P(172),P(397))*.82};
    if (m==='ear') t.ears = earSpots(P, W, H);
  }
  rawPpm = t.ppm; t.ppm *= corr;
  const s = ease(t), ppm = s.ppm;
  const cx=Math.cos(s.a), sy=Math.sin(s.a);
  if (m==='ring'){
    const px=-sy, py=cx, half=s.span*.55;
    band(ctx, s.x-px*half, s.y-py*half, s.x+px*half, s.y+py*half, Math.max(2,ppm*2));
    // a Studio design is laid out across the finger, as it was drawn there
    gem(ctx, s.x, s.y, ppm, cur.design ? s.a + Math.PI/2 : s.a);
  } else if (m==='wrist'){
    const half=s.span*.5;  // edge to edge of the wrist, no further
    band(ctx, s.x-cx*half, s.y-sy*half, s.x+cx*half, s.y+sy*half, Math.max(1.5,ppm*1.1));
    gem(ctx, s.x, s.y, ppm, s.a);
  } else if (m==='neck'){
    const px=-sy, py=cx, half=s.span/2, up=ppm*cur.L/2 + ppm*1.5;
    const bx=s.x-cx*up, by=s.y-sy*up;
    const lx=s.x-px*half-cx*s.span*.55, ly=s.y-py*half-sy*s.span*.55, rx=s.x+px*half-cx*s.span*.55, ry=s.y+py*half-sy*s.span*.55;
    const [dk, hi] = metal();
    ctx.lineCap='round';
    for (const [col, lw] of [[dk, Math.max(1.6,ppm*.8)], [hi, Math.max(.8,ppm*.35)]]){
      ctx.lineWidth=lw; ctx.strokeStyle=col;
      ctx.beginPath(); ctx.moveTo(lx,ly); ctx.quadraticCurveTo(lx+(bx-lx)*.2, by, bx,by); ctx.quadraticCurveTo(rx+(bx-rx)*.2, by, rx,ry); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(bx, by+ppm*.6, Math.max(2,ppm*.8), 0, Math.PI*2); ctx.strokeStyle=metal()[2]; ctx.lineWidth=Math.max(1.2,ppm*.4); ctx.stroke();
    gem(ctx, s.x, s.y, ppm, s.a + Math.PI/2);
  } else {
    const drop = earStyle()==='drop', down = s.a; // face's downward direction
    s.ears.forEach((e, i)=>{
      if (e.vis < .05) return;
      ctx.save(); ctx.globalAlpha = e.vis;
      if (drop){
        // post on the lobe, a short link, then the stone hanging lengthwise
        const link = ppm*2.2, gx = e.x + Math.cos(down)*(link + cur.L*ppm/2), gy = e.y + Math.sin(down)*(link + cur.L*ppm/2);
        const [dk, hi] = metal();
        ctx.strokeStyle = dk; ctx.lineWidth = Math.max(1.4, ppm*.55); ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.x+Math.cos(down)*link, e.y+Math.sin(down)*link); ctx.stroke();
        ctx.strokeStyle = hi; ctx.lineWidth = Math.max(.7, ppm*.22); ctx.stroke();
        bead(ctx, e.x, e.y, Math.max(1.6, ppm*.7));
        gem(ctx, gx, gy, ppm, down, {sq:1, alpha:e.vis, seed:i*1.3});
      } else {
        gem(ctx, e.x, e.y, ppm, down, {sq:e.sq, alpha:e.vis, seed:i*1.3});
      }
      ctx.restore();
    });
  }
  drawRef();
  setStatus(calOn ? 'Match the outline' : source===shot ? 'Placed on your photo' : corr!==1 ? 'Tracking, size checked' : 'Tracking');
}

const RESUME = 'gem-dunbar-tryon-resume';
function resumeAfterReload(){
  const pick = n=> document.querySelector(`input[name=${n}]:checked`)?.value;
  let photo = null;
  if (source===shot && shot.naturalWidth){ try{ const k = Math.min(1, 1600/Math.max(shot.naturalWidth, shot.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(shot.naturalWidth*k); c.height = Math.round(shot.naturalHeight*k); c.getContext('2d').drawImage(shot,0,0,c.width,c.height); photo = c.toDataURL('image/jpeg', .88); }catch(e){} }
  const keep = o=>{ try{ sessionStorage.setItem(RESUME, JSON.stringify(o)); return true; }catch(e){ return false; } };
  const st = {mode:mode(), ear:pick('ear'), finger:pick('finger'), metal:pick('metal'), size:sel.value, stone:cur && String(cur.id), filter, camera: source===vid, facing};
  if (!(photo && keep({...st, photo}))) keep(st);
  setStatus('Switching to ' + (faceMode() ? 'face' : 'hand') + ' tracking…');
  location.reload();
}
async function resume(){
  let r = null; try{ r = JSON.parse(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME); }catch(e){}
  if (!r) return;
  const set = (n,v)=>{ const el = document.querySelector(`input[name=${n}][value="${v}"]`); if (el) el.checked = true; };
  set('mode', r.mode); set('ear', r.ear); if (r.finger) set('finger', r.finger); set('metal', r.metal); bezels.clear();
  if (r.size && [...sel.options].some(o=>o.value===r.size)){ sel.value = r.size; updateSize(); }
  await designsReady;
  if (r.filter) setFilter(r.filter);
  const s = [...designStones(), ...mine, ...drop, ...stones].find(x=>String(x.id)===r.stone); if (s) pickStone(s);
  modeChanged();
  if (r.camera){ facing = r.facing || facing; startCamera(); }
  else if (r.photo) usePhoto(r.photo);
}
function modeChanged(){
  const m = mode();
  updatePill();
  $('sizeBox').hidden = faceMode(); $('earSeg').hidden = m!=='ear'; $('fingerSeg').hidden = m!=='ring' || !!(cur && cur.parts); last=null; smooth=null;
  if (source===shot) shot.decode().then(placeOnPhoto);
}
document.querySelectorAll('input[name=mode]').forEach(r=>r.addEventListener('change', modeChanged));
document.querySelectorAll('input[name=ear]').forEach(r=>r.addEventListener('change', ()=>{ smooth=null; }));
document.querySelectorAll('input[name=finger]').forEach(r=>r.addEventListener('change', ()=>{ smooth=null; }));

renderStones(); updateSize(); updatePill(); drawIdle(); modeChanged(); fromHash(); resume();
})();

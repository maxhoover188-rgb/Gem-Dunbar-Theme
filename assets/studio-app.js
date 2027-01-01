/* The Studio: lay stones out at true size. Ported from the standalone app into the theme; loaded by sections/studio-app.liquid. */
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
      L:+mm[0], W:+mm[1], est, pair: count > 1, count, from: p.from === 'tray' ? 'tray' : p.from === 'past' ? 'past' : 'drop', img: absUrl(p.image) || NO_IMG,
      url: p.url || '', treat: String(p.treatment || ''), origin: String(p.origin || ''), nat: String(p.nat || ''), shapeName: String(p.shape || ''), available: p.available !== false && p.from !== 'past', kind: String(p.kind || ''), shape, aspect: +p.aspect || 1, vid: p.vid || null });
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
const root = document.querySelector('.gd-studio');
if (!root || !document.getElementById('svg')) return;
const $ = id => document.getElementById(id);
const svg = $('svg'), gBack = $('back'), gGrid = $('grid'), gSt = $('stones'), board = $('board');
const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CFG = (()=>{ try{ return JSON.parse($('gd-studio-config').textContent) || {}; }catch(e){ return {}; } })();

const STONES = shopStones('gd-studio-data');
STONES.forEach(s => { s.id = String(s.n); s.src = s.img; s.label = typeof s.n === 'number' ? `#${s.n} ${s.name}` : s.name; });
const byId = id => STONES.find(s => s.id === String(id));
function snapOf(items){
  const o = {};
  (items || state.items).forEach(i=>{ const s = byId(i.sid); if (s && !s.own && !s.gone) o[s.id] = [s.name, s.L, s.W, s.shapeName || '', s.img, s.count || 1, s.ct || '', s.kind || ''];
    else if (s && s.gone && state.snap && state.snap[s.id]) o[s.id] = state.snap[s.id]; });
  return o;
}
function revive(snap){
  if (!snap) return;
  Object.entries(snap).forEach(([id, v])=>{
    if (byId(id) || !Array.isArray(v)) return;
    const [name, L, W, shapeName, img, count, ct, kind] = v, n = /^\d+$/.test(id) ? +id : id;
    STONES.push({ n, id:String(id), name:String(name||'Stone'), label: typeof n === 'number' ? `#${n} ${name}` : String(name||'Stone'), L:+L||8, W:+W||6, shapeName:String(shapeName||''), shape:shapeKey(shapeName),
      img:absUrl(img)||NO_IMG, src:absUrl(img)||NO_IMG, count:+count||1, pair:(+count||1)>1, ct:String(ct||''), kind:String(kind||''), cents:0, price:0, priceText:'', est:false,
      from:'past', available:false, gone:true, aspect:1, url:'', treat:'', origin:'', nat:'', vid:null });
  });
  try{ drawList(); }catch(e){}
}
const fmtPrice = v => money(Math.round(v*100));

/* ---------- state ---------- */
let state = { set:'tray', metal:'yellow', hold:'prong', st:{n:'auto', wt:'std', tip:'round', rim:'std', half:false}, zoom:80, snap:true, grid:true, items:[], ringSize:6.5, finger:'ring', band:2, chain:'cable', chainW:1.5, neckLen:18, wrist:6.25, brace:7, bChain:'cable', bW:2, cx:0, cy:0, skin:7 };
let sel = null, undo = [], uid = 1;
const pushUndo = () => { undo.push(JSON.stringify({i:state.items, r:state.rings || null, s:state.ringSel || 0})); if (undo.length > 40) undo.shift(); $('tUndo').disabled = false; };

/* ---------- metals ---------- */
const METALS = { yellow:['#A3812F','#FBE6A0','#DDB85C','#FFF9E2'], white:['#6E7378','#F2F4F6','#A9AFB5','#FFFFFF'], rose:['#7E4636','#F5C9B4','#B9775F','#FFF0E8'], silver:['#5C5F63','#E3E4E6','#979A9E','#F7F7F7'] };
/* ---------- skin tones, very deep to very fair ---------- */
const SKIN = [
  ['Very deep','#3A2419','#24150E'], ['Deep','#5A3422','#3C2216'], ['Deep brown','#7A4A30','#5A3320'], ['Brown','#9A6544','#7A4C31'],
  ['Medium tan','#B98258','#976440'], ['Olive','#C49A6C','#A27B50'], ['Golden','#DDB688','#C29A6C'], ['Light','#E9C7A6','#CFA684'],
  ['Fair','#F2D8C4','#DDB9A0'], ['Very fair','#F8E8DC','#E7CDB9']];
// any shade between the tones: the slider runs 0 (very deep) to 9 (very fair)
const hex = h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mixC = (a,b,f)=>'#'+hex(a).map((v,i)=>Math.round(v+(hex(b)[i]-v)*f).toString(16).padStart(2,'0')).join('');
function skinAt(v){ const i = Math.min(8, Math.floor(v)), f = v - i; return [mixC(SKIN[i][1], SKIN[i+1][1], f), mixC(SKIN[i][2], SKIN[i+1][2], f)]; }
function applySkin(){
  const v = Math.max(0, Math.min(9, +state.skin)), [a, c] = skinAt(v);
  svg.style.setProperty('--s0', a); svg.style.setProperty('--s1', c);
  svg.style.setProperty('--sl', v < 3.5 ? 'rgba(0,0,0,.35)' : '#B98568');
  root.style.setProperty('--skinNow', `radial-gradient(circle at 40% 35%, ${a}, ${c})`);
  $('skinR').value = Math.round(v*100);
  $('skinR').setAttribute('aria-valuetext', SKIN[Math.round(v)][0]);
}
root.style.setProperty('--skinTrack', 'linear-gradient(90deg,' + SKIN.map(t=>t[1]).join(',') + ')');
$('skinR').addEventListener('input', ()=>{ state.skin = +$('skinR').value/100; applySkin(); });
$('skinR').addEventListener('change', save);
function applyMetal(){ METALS[state.metal].forEach((c,i)=>svg.style.setProperty('--m'+i, c)); }

const imgs = new Map();
function img(s){
  if (!imgs.has(s.id)){
    imgs.set(s.id, s.own ? corsImage(s.src) : corsImage(s.src, function(){ queueTrim(s, this); }));
    if (!s.own){ const im0 = imgs.get(s.id); setTimeout(()=>{ if (!s.trimmed && !s.failed && !(im0.complete && im0.naturalWidth)){ s.failed = true; showCut(s); } }, 8000); }   // slow or broken photo: show it as it is
  }
  return imgs.get(s.id);
}
const pending = s=> !!s && !s.own && !s.trimmed && !s.failed;
const thumbOf = s=> pending(s) ? '<i class="thumbPh" aria-hidden="true"></i>' : `<img alt="" src="${esc(s.src)}" loading="lazy">`;
let reshow = 0;
function showCut(s){ if (state.items.some(i=>i.sid===s.id)) render(); clearTimeout(reshow); reshow = setTimeout(()=>{ drawList(); try{ updatePairs(); }catch(e){} }, 120); }
// shop photos are trimmed to the stone once loaded, so it fills its true size and the setting follows its edge
let relist = 0;
// trimming a photo is heavy: one at a time with a real gap, paused while a finger is on the screen, and a stone in the
// design jumps the line. Each cut-out is kept on the phone, so the next visit needs no trimming at all.
const trimQ = []; let trimBusy = false, touchedAt = 0;
addEventListener('pointerdown', ()=>{ touchedAt = performance.now(); }, {capture:true, passive:true});
addEventListener('touchstart', ()=>{ touchedAt = performance.now(); }, {capture:true, passive:true});
const idleish = f=> setTimeout(function wait(){ performance.now() - touchedAt < 700 ? setTimeout(wait, 200) : f(); }, 140);
const cutKey = s=> 'cut:' + s.src + '|' + s.L + '|' + s.W + '|' + (s.shape||'');
function queueTrim(s, im){
  idbGet(cutKey(s)).then(url=>{
    if (url && !s.trimmed){ const n = new Image(); n.onload = ()=>{ s.src = url; s.trimmed = true; s.tried = true; imgs.set(s.id, n); outlines.delete(s.id); showCut(s); }; n.onerror = ()=> later(s, im); n.src = url; return; }
    later(s, im);
  }).catch(()=> later(s, im));
}
function later(s, im){
  if (state.items.some(i=>i.sid===s.id) || /^#js=/.test(location.hash)){ trim(s, im); return; }
  trimQ.push([s, im]); if (!trimBusy){ trimBusy = true; idleish(pumpTrim); }
}
function pumpTrim(){
  const used = trimQ.findIndex(([s])=> state.items.some(i=>i.sid===s.id));
  const next = trimQ.splice(used >= 0 ? used : 0, 1)[0];
  if (next) trim(next[0], next[1]);
  if (trimQ.length) idleish(pumpTrim); else trimBusy = false;
}
function trim(s, im){
  if (s.trimmed || s.tried) return; s.tried = true;
  let cv = null; try{ cv = cutStone(im, s.L, s.W, s.shape); }catch(e){}
  if (!cv){ s.failed = true; showCut(s); return; }
  const url = cv.toDataURL('image/png'), n = new Image();
  const orig = s.src; n.onload = ()=>{ s.src = url; s.trimmed = true; imgs.set(s.id, n); outlines.delete(s.id); showCut(s); idbSet('cut:' + orig + '|' + s.L + '|' + s.W + '|' + (s.shape||''), url); };
  n.onerror = ()=>{ s.failed = true; showCut(s); };
  n.src = url;
}

/* ---------- view: millimeters ---------- */
let vw = 80, vh = 60;
/* The board is drawn twice as wide and tall as what shows, centered on the view. While you pan or pinch, it is only
   slid and scaled as one picture (the cheapest thing a phone can do), and drawn again properly once you stop. */
let settleT = 0, fastRaf = 0, drawn = null;
const visVB = ()=> [state.cx-vw/2, state.cy-vh/2, vw, vh];
function commitView(r){
  vw = state.zoom; vh = vw * (r.height / r.width || .75);
  const vb = `${state.cx-vw} ${state.cy-vh} ${vw*2} ${vh*2}`;
  svg.setAttribute('viewBox', vb); svg.style.transform = '';
  const g = $('glow'); if (g){ g.setAttribute('viewBox', visVB().join(' ')); g.style.transform = ''; }
  drawn = {cx:state.cx, cy:state.cy, z:state.zoom};
}
function scaleBar(r){
  const mm = [1,2,5,10,20,50,100,200].reduce((a,b)=> Math.abs(b - vw/5) < Math.abs(a - vw/5) ? b : a);
  $('scaleBar').style.width = (mm / vw * r.width) + 'px'; $('scaleTxt').textContent = `${mm} mm`;
}
let lastMove = 0;
function viewFast(){ lastMove = performance.now(); if (!fastRaf) fastRaf = requestAnimationFrame(()=>{ fastRaf = 0; viewNow(); }); clearTimeout(settleT); settleT = setTimeout(view, 160); }
function viewNow(){
  const r = board.getBoundingClientRect();
  if (!drawn){ commitView(r); scaleBar(r); return; }
  vw = state.zoom; vh = vw * (r.height / r.width || .75);
  const p = r.width / state.zoom, k = drawn.z / state.zoom, tx = (drawn.cx - state.cx)*p, ty = (drawn.cy - state.cy)*p;
  // past what was drawn around the view: draw the view again now
  if (k*r.width < r.width/2 + Math.abs(tx) + 2 || k*r.height < r.height/2 + Math.abs(ty) + 2 || k > 3){ commitView(r); drawBack(); drawGrid(); }
  else { const t = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${k.toFixed(4)})`; svg.style.transform = t; const g = $('glow'); if (g) g.style.transform = t; }
  scaleBar(r);
}
function view(){
  clearTimeout(settleT);
  const r = board.getBoundingClientRect();
  commitView(r);
  scaleBar(r);
  $('scaleTag').classList.toggle('dark', state.set!=='tray');
  $('hint').style.color = state.set==='tray' ? 'rgba(246,237,228,.8)' : 'rgba(43,31,27,.7)'; $('hint').style.alignItems = state.set==='tray' ? 'center' : 'end'; $('hint').style.paddingBottom = '56px';
  drawBack(); drawGrid();
}
const ro = new ResizeObserver(view); ro.observe(board);

function el(tag, attrs, parent){ const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; }
// the tray's velvet: drawn once into a small tile that repeats, instead of a live noise filter that is redrawn on every change
const velvetTile = (()=>{
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); const id = x.createImageData(S, S), d = id.data;
  let seed = 3; const rnd = ()=>{ seed = (seed*16807) % 2147483647; return seed/2147483647; };
  const layer = n=>{ const g = new Float32Array(n*n).map(rnd); return (u,v)=>{ const fx = u*n, fy = v*n, i = Math.floor(fx), j = Math.floor(fy), a = fx-i, b = fy-j, sa = a*a*(3-2*a), sb = b*b*(3-2*b);
    const at = (p,q)=> g[((q%n+n)%n)*n + ((p%n+n)%n)]; return (at(i,j)*(1-sa) + at(i+1,j)*sa)*(1-sb) + (at(i,j+1)*(1-sa) + at(i+1,j+1)*sa)*sb; }; };
  const o1 = layer(32), o2 = layer(64), o3 = layer(128);
  for (let j=0; j<S; j++) for (let i=0; i<S; i++){ const u = i/S, v = j/S, n = o1(u,v)*.5 + o2(u,v)*.3 + o3(u,v)*.2, k = (j*S+i)*4;
    d[k] = 46; d[k+1] = 33; d[k+2] = 31; d[k+3] = Math.round(Math.max(0, Math.min(1, n)) * .4 * 255); }
  x.putImageData(id, 0, 0); return c.toDataURL('image/png');
})();
{ const defs = svg.querySelector('defs'), p = el('pattern', {id:'velvetP', patternUnits:'userSpaceOnUse', width:20, height:20}, defs);
  el('image', {href:velvetTile, width:20, height:20, preserveAspectRatio:'none'}, p); svg.querySelector('#velvet')?.remove(); }

/* ---------- settings: what's behind the stones ---------- */
const SETS = {
  tray: {zoom:80, cy:0, bg:'#2E2420', hint:'A velvet tray for laying out a collection'},
  ring: {zoom:120, cy:-22, bg:'#F3E6DA', hint:'Seen from above on a finger'},
  neck: {zoom:300, cy:40, bg:'#E9CDB5', hint:'A chain at the collarbone'},
  wrist:{zoom:240, cy:0, bg:'#EADBCD', hint:'A bracelet on the wrist, seen from above'},
  ear:  {zoom:104, cy:0, bg:'#EAD3C0', hint:'Two ears, life size, with the usual piercing spot marked'}
};
/* One hand for the ring and bracelet views: the back of a right hand, fingers pointing up (-y), thumb on the left,
   wrist crease at y = 0, forearm below. Units are mm for an average adult hand (wrist about 48 mm across).
   F: knuckle position, finger width at the ring line (d), length knuckle to tip, and the slight natural spread (lean, degrees). */
const HAND = {
  WH: 24, RING: 15,
  F: { index:{kx:-27, ky:-88, d:17.5, len:72, lean:-3}, middle:{kx:-9, ky:-92, d:18, len:80, lean:-.8},
       ring:{kx:9, ky:-89, d:17, len:75, lean:1.5}, pinky:{kx:25, ky:-80, d:14.8, len:58, lean:4.5} },
  T: {kx:-38, ky:-46, d:20, len:56, lean:-26}      // thumb, from where it leaves the hand
};
function drawHand(g, id){
  const N = v=>(+v).toFixed(2), P = ([x,y])=>`${N(x)} ${N(y)}`;
  const spline = Q=>{ let d=''; for (let i=0;i<Q.length-1;i++){ const p0=Q[Math.max(0,i-1)], p1=Q[i], p2=Q[i+1], p3=Q[Math.min(Q.length-1,i+2)];
    d += ` C ${N(p1[0]+(p2[0]-p0[0])/6)} ${N(p1[1]+(p2[1]-p0[1])/6)} ${N(p2[0]-(p3[0]-p1[0])/6)} ${N(p2[1]-(p3[1]-p1[1])/6)} ${P(p2)}`; } return d; };
  const lin = (gid, x1,y1,x2,y2, stops)=>{ const gr = el('linearGradient',{id:gid, gradientUnits:'userSpaceOnUse', x1,y1,x2,y2},g);
    stops.forEach(([o,c,op])=>el('stop',{offset:o,'stop-color':c,'stop-opacity':op??1},gr)); return `url(#${gid})`; };
  // forearm half-width: narrowest at the wrist, fuller toward the elbow
  const fh = d=>{ const u = Math.min(Math.max(d,0),160)/160; return HAND.WH + 9*u*u*(3-2*u); };
  // back of the hand and forearm as one outline; the fingers are drawn over its top edge
  const L = [], R = [];
  for (let d=420; d>=0; d-=6){ L.push([-fh(d), d]); R.unshift([fh(d), d]); }
  const top = [[31,-78],[17,-98],[0,-104],[-18,-103],[-34,-88]];
  const palm = `M ${P(L[0])} L ${L.map(P).join(' L ')}`
    + ` C -26.5 -8.5 -33.5 -18 -40 -26 C -45.5 -33 -49 -42 -49.3 -50 C -49.4 -54.5 -48.7 -57.5 -48 -60 C -46 -66 -43 -71 -40.5 -73 C -37.5 -75.5 -36 -79 ${P(top[4])}`
    + spline(top.slice().reverse()).replace(/^/,'')
    + ` C ${N(33)} -72 ${N(34)} -58 ${N(33)} -42 C ${N(32)} -28 ${N(27)} -12 ${N(HAND.WH)} 0 L ${R.map(P).join(' L ')} Z`;
  el('path',{d:palm, fill:'#000', 'fill-opacity':.06, stroke:'#000', 'stroke-opacity':.035, 'stroke-width':3, 'stroke-linejoin':'round', transform:'translate(.8 1.4)'},g);
  el('path',{d:palm, fill:lin(id+'pal',-44,0,44,0,[[0,'var(--s1)'],[.25,'var(--s0)'],[.7,'var(--s0)'],[1,'var(--s1)']])},g);
  // tendons and knuckles on the back of the hand: very faint
  Object.values(HAND.F).forEach(F=>{
    el('path',{d:`M ${N(F.kx*.25)} -6 C ${N(F.kx*.45)} -40 ${N(F.kx*.8)} -70 ${N(F.kx)} ${N(F.ky+6)}`, fill:'none', stroke:'#fff', 'stroke-width':2.2, opacity:.06, 'stroke-linecap':'round'},g);
    el('ellipse',{cx:N(F.kx), cy:N(F.ky+2), rx:N(F.d*.32), ry:N(F.d*.22), fill:'#fff', opacity:.09},g);
  });
  // one finger: knuckle at (kx, ky), pointing up, leaning a few degrees; the base fades into the hand
  const digit = (F, key, fade=[2,15], shOp=.16)=>{ const nail = true;
    const w = F.d/2*1.04, len = F.len;
    const dg = el('g',{transform:`translate(${N(F.kx)} ${N(F.ky)}) rotate(${F.lean})`},g);
    const m = el('mask',{id:id+'m'+key, maskUnits:'userSpaceOnUse', x:-w*2, y:-len-10, width:w*4, height:len+40},dg);
    el('rect',{x:-w*2, y:-len-10, width:w*4, height:len+40, fill:lin(id+'mf'+key,0,fade[0],0,fade[1],[[0,'#fff'],[1,'#000']])},m);
    const st = [[-len+w*.95,.8],[-len*.62,.86],[-len*.35,.93],[0,1],[16,1.05]];
    const Rr = st.map(([y,k])=>[w*k,y]), Ll = st.slice().reverse().map(([y,k])=>[-w*k,y]);
    const d = `M 0 ${N(-len)} C ${N(w*.5)} ${N(-len)} ${N(w*.8)} ${N(-len+w*.35)} ${P(Rr[0])}${spline(Rr)} L ${P(Ll[0])}${spline(Ll)} C ${N(-w*.8)} ${N(-len+w*.35)} ${N(-w*.5)} ${N(-len)} 0 ${N(-len)} Z`;
    const body = el('g',{mask:`url(#${id}m${key})`},dg);
    el('path',{d, fill:'#000', 'fill-opacity':shOp*.6, stroke:'#000', 'stroke-opacity':shOp*.35, 'stroke-width':1.8, 'stroke-linejoin':'round', transform:'translate(.5 .9)'},body);
    el('path',{d, fill:lin(id+'f'+key,-w*1.05,0,w*1.05,0,[[0,'var(--s1)'],[.22,'var(--s0)'],[.5,'var(--s0)'],[.8,'var(--s0)'],[1,'var(--s1)']])},body);
    el('path',{d:`M ${N(-w*.15)} ${N(-len+w*1.4)} C ${N(-w*.2)} ${N(-len*.5)} ${N(-w*.2)} ${N(-len*.2)} ${N(-w*.18)} 4`, fill:'none', stroke:'#fff', 'stroke-width':N(w*.32), opacity:.07, 'stroke-linecap':'round'},body);
    if (nail){
      const nw = w*.6, nT = -len+w*.38, nB = -len+w*1.95;
      el('path',{d:`M ${N(-nw)} ${N(nT+w*.55)} C ${N(-nw)} ${N(nT-w*.05)} ${N(nw)} ${N(nT-w*.05)} ${N(nw)} ${N(nT+w*.55)} L ${N(nw*.92)} ${N(nB-w*.45)} C ${N(nw*.85)} ${N(nB+w*.12)} ${N(-nw*.85)} ${N(nB+w*.12)} ${N(-nw*.92)} ${N(nB-w*.45)} Z`,
        fill:'#F2CFC3', 'fill-opacity':.6, stroke:'#8A5A4A', 'stroke-width':.2, 'stroke-opacity':.35},dg);
      el('path',{d:`M ${N(-nw*.9)} ${N(nT+w*.42)} C ${N(-nw*.8)} ${N(nT+w*.05)} ${N(nw*.8)} ${N(nT+w*.05)} ${N(nw*.9)} ${N(nT+w*.42)}`, fill:'none', stroke:'#F6E4DC', 'stroke-width':N(w*.12), opacity:.6, 'stroke-linecap':'round'},dg);
      el('path',{d:`M ${N(-nw*.75)} ${N(nB-w*.05)} C ${N(-nw*.4)} ${N(nB+w*.22)} ${N(nw*.4)} ${N(nB+w*.22)} ${N(nw*.75)} ${N(nB-w*.05)}`, fill:'none', stroke:'var(--sl)', 'stroke-width':.25, opacity:.35, 'stroke-linecap':'round'},dg);
      const wr = (y, n, sp, ww)=>{ for (let i=0;i<n;i++){ const yy = y+(i-(n-1)/2)*sp, k = ww*(1-Math.abs(i-(n-1)/2)*.22);
        el('path',{d:`M ${N(-w*k)} ${N(yy+.25)} Q ${N(-w*k*.2)} ${N(yy-.75)} ${N(w*k*.1)} ${N(yy-.55)} T ${N(w*k)} ${N(yy+.2)}`, fill:'none', stroke:'var(--sl)', 'stroke-width':.22, opacity:.3, 'stroke-linecap':'round'},dg); } };
      wr(Math.max(-len*.36, nB+w*1.9), 3, 1.15, .42); wr(nB+w*.6, 2, 1, .3);
    }
  };
  digit(HAND.T, 't', [-14,2], .08);
  ['pinky','index','ring','middle'].forEach(k=>digit(HAND.F[k], k));
}
/* ---------- ring stacks: up to three rings, each on its own finger (or stacked on one), each stone on one ring ---------- */
const MAX_RINGS = 3, FINGER_NAME = {index:'Index', middle:'Middle', ring:'Ring finger', pinky:'Pinky'};
const rings = ()=> state.rings && state.rings.length ? state.rings : [{y:0, band:state.band ?? 2, finger:state.finger, size:state.ringSize}];
const fingerOf = r=> HAND.F[r.finger] ? r.finger : (HAND.F[state.finger] ? state.finger : 'ring');
const sizeOf = r=> +(r.size ?? state.ringSize ?? 6.5);
const fdOf = r=> 11.63 + 0.8128*sizeOf(r);
const ringOf = it=> Math.min(it.ring || 0, rings().length - 1);
const stacked = ()=> state.set==='ring' && rings().length > 1;
let ringFocus = false;
const dimOf = it=> stacked() && (sel !== null || ringFocus) && ringOf(it) !== (state.ringSel||0);
const spread = ()=> state.set==='ring' && new Set(rings().map(fingerOf)).size > 1;
// where each finger's ring line sits on the board, and which way the finger leans.
// One finger in use: that finger points straight up with its ring line at (0, 0), as always.
// Fingers apart: the whole hand stands upright, centered on the fingers in use.
const ringPt = F=>{ const a = F.lean*Math.PI/180; return [F.kx + Math.sin(a)*HAND.RING, F.ky - Math.cos(a)*HAND.RING]; };
function frames(){
  const R = rings(), ref = R[0], F0 = HAND.F[fingerOf(ref)], sc = fdOf(ref)/F0.d, used = [...new Set(R.map(fingerOf))], out = {};
  if (used.length === 1){ out[used[0]] = {o:[0,0], ang:0}; return {sc, used, out, hand:`scale(${sc}) rotate(${-F0.lean}) translate(${-ringPt(F0)[0]} ${-ringPt(F0)[1]})`}; }
  const P = used.map(k=>ringPt(HAND.F[k])), C = [P.reduce((a,p)=>a+p[0],0)/P.length, P.reduce((a,p)=>a+p[1],0)/P.length];
  used.forEach((k,j)=>{ out[k] = {o:[(P[j][0]-C[0])*sc, (P[j][1]-C[1])*sc], ang:HAND.F[k].lean}; });
  return {sc, used, out, hand:`scale(${sc}) translate(${-C[0]} ${-C[1]})`};
}
const rot = (x,y,deg)=>{ const a = deg*Math.PI/180, c = Math.cos(a), s = Math.sin(a); return [x*c - y*s, x*s + y*c]; };
// a ring's center on the board, and the finger's lean there
function ringAt(i, FR = frames()){ const r = rings()[i], f = FR.out[fingerOf(r)] || {o:[0,0], ang:0}, d = rot(0, r.y, f.ang); return {x:f.o[0]+d[0], y:f.o[1]+d[1], ang:f.ang}; }
// a point in a ring's own frame (u across the finger, v along it, v negative toward the tip) and back
const toRing = (i, x, y, FR)=>{ const c = ringAt(i, FR), d = rot(x - c.x, y - c.y, -c.ang); return d; };
const fromRing = (i, u, v, FR)=>{ const c = ringAt(i, FR), d = rot(u, v, c.ang); return [c.x + d[0], c.y + d[1]]; };
// when a ring changes finger (or the view switches between one finger and several), carry its stones along
function moveRings(change){
  const FR0 = frames(), was = spread(), loc = state.items.map(it=>{ const i = ringOf(it), [u,v] = toRing(i, it.x, it.y, FR0); return {it, i, u, v, a:ringAt(i, FR0).ang}; });
  change();
  const FR1 = frames();
  loc.forEach(({it, i, u, v, a})=>{ const [x,y] = fromRing(i, u, v, FR1); it.x = +x.toFixed(2); it.y = +y.toFixed(2); it.r = (((it.r||0) + ringAt(i, FR1).ang - a) % 360 + 360) % 360; });
  if (was !== spread()) fitRings();
}
function fitRings(){
  if (spread()){
    const FR = frames(), C = rings().map((_,i)=>ringAt(i, FR)), xs = C.map(c=>c.x), ys = C.map(c=>c.y);
    state.cx = (Math.min(...xs) + Math.max(...xs))/2; state.cy = (Math.min(...ys) + Math.max(...ys))/2 - 6;
    state.zoom = Math.max(120, Math.min(260, Math.round((Math.max(...xs) - Math.min(...xs))*1.8 + 70)));
  } else { state.cx = 0; state.cy = SETS.ring.cy; state.zoom = SETS.ring.zoom; }
  $('zoom').value = Math.round(state.zoom); view();
}
const gBands = (()=>{ const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'bands'; gBack.after(g); return g; })();
function drawBands(){
  gBands.innerHTML = '';
  if (state.set !== 'ring') return;
  const R = rings(), many = R.length > 1, FR = frames();
  R.forEach((r,i)=>{
    const c = ringAt(i, FR), fd = fdOf(r), g = el('g',{transform:`translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) rotate(${c.ang})`},gBands);
    el('rect',{x:-fd/2-.6, y:-r.band/2, width:fd+1.2, height:r.band, rx:r.band/2, fill:'url(#band)', opacity: many && (sel !== null || ringFocus) && i!==(state.ringSel||0) ? .8 : 1},g);
    // a wider strip you can grab to slide the ring along its finger (only once there's more than one)
    if (many) el('rect',{class:'rband', 'data-ring':i, x:-fd/2-3, y:-Math.max(3, r.band/2+1.5), width:fd+6, height:Math.max(6, r.band+3), fill:'transparent'},g);
  });
}
function ringsUI(){
  const row = $('ringsRow'); if (!row) return;
  row.hidden = state.set !== 'ring';
  const R = rings(), cur = Math.min(state.ringSel || 0, R.length-1); state.ringSel = cur;
  const apart = new Set(R.map(fingerOf)).size > 1;
  $('ringTabs').innerHTML = R.length > 1 ? R.map((r,i)=>`<button type="button" class="pill" data-ring="${i}" aria-pressed="${i===cur}">Ring ${i+1}${apart ? ' · ' + FINGER_NAME[fingerOf(r)] : ''}</button>`).join('') : '';
  $('ringAdd').hidden = R.length >= MAX_RINGS;
  $('ringDel').hidden = R.length < 2;
  $('bandW').value = String(R[cur].band); $('fingerSel').value = fingerOf(R[cur]); $('ringSize').value = String(sizeOf(R[cur]));
}
function pickRing(i){ state.ringSel = i; ringFocus = true; ringsUI(); drawBands(); render(); save(); }
$('ringTabs').addEventListener('click', e=>{ const b = e.target.closest('[data-ring]'); if (b){ sel = null; pickRing(+b.dataset.ring); } });
// every ring carries its own finger and size once there's more than one
const fullRings = ()=> rings().map(r=>({...r, finger:fingerOf(r), size:sizeOf(r)}));
$('ringAdd').onclick = ()=>{
  const R = fullRings(); if (R.length >= MAX_RINGS) return;
  pushUndo();
  // the new ring goes on the same finger as the one picked, just above everything already on that finger
  const base = R[Math.min(state.ringSel||0, R.length-1)], k = base.finger, FR = frames();
  const same = R.map((r,i)=>({r,i})).filter(o=>o.r.finger===k);
  const tops = [...same.map(o=>o.r.y - o.r.band/2), ...state.items.filter(it=>R[ringOf(it)].finger===k).map(it=>{ const s = byId(it.sid), i = ringOf(it); return s ? toRing(i, it.x, it.y, FR)[1] + R[i].y - Math.max(s.L, s.W)/2 : 0; })];
  R.push({y: +Math.max(-30, Math.min(...tops) - 2 - base.band/2).toFixed(1), band:base.band, finger:k, size:base.size});
  state.rings = R; sel = null; state.ringSel = R.length - 1; ringFocus = true;
  ringsUI(); drawBands(); render(); save();
  $('sumDetail').textContent = 'Ring added. New stones go on it. Pick a finger for it, or drag its band to slide it.';
};
$('ringFlip').onclick = ()=>{
  // turn the chosen ring around on its finger: its stones swap sides and ends
  const i = state.ringSel || 0, c = ringAt(i), its = state.items.filter(it=>ringOf(it)===i); if (!its.length) return;
  pushUndo(); its.forEach(it=>{ it.x = +(2*c.x - it.x).toFixed(2); it.y = +(2*c.y - it.y).toFixed(2); it.r = ((it.r||0) + 180) % 360; });
  render(); save();
};
$('ringDel').onclick = ()=>{
  const R = rings(); if (R.length < 2) return;
  const i = state.ringSel || 0; pushUndo();
  moveRings(()=>{
    state.items = state.items.filter(it=>ringOf(it)!==i);
    const keep = R.filter((_,j)=>j!==i);
    state.items.forEach(it=>{ if ((it.ring||0) > i) it.ring--; });
    state.rings = keep; state.band = keep[0].band; state.finger = fingerOf(keep[0]); state.ringSize = sizeOf(keep[0]);
  });
  state.ringSel = Math.max(0, i-1); sel = null; ringsUI(); drawBack(); render(); save();
};
function drawBack(){
  gBack.innerHTML = ''; drawBands();
  const s = state.set, W = 4000, H = 4000;
  board.style.background = SETS[s].bg;
  if (s==='tray'){
    el('rect',{x:-W/2,y:-H/2,width:W,height:H,fill:'#3A2C27'},gBack);
    el('rect',{x:-W/2,y:-H/2,width:W,height:H,fill:'url(#velvetP)'},gBack);
  } else if (s==='ring'){
    el('rect',{x:-W/2,y:-H/2,width:W,height:H,fill:'#F3E6DA'},gBack);
    // the whole hand (back of a right hand), scaled so the first ring's finger is as wide as its ring size: with one
    // finger in use it's turned so that finger points straight up; with rings on several fingers it stands upright
    drawHand(el('g',{transform:frames().hand},gBack), 'r');
  } else if (s==='neck'){
    el('rect',{x:-W/2,y:-H/2,width:W,height:H,fill:'#F1E2D6'},gBack);
    // neck, shoulders and collarbones, life size (front view; the base of the neck is at y = 0)
    el('path',{d:'M -52 -95 L -55 -30 C -56 -8 -70 4 -110 14 C -170 28 -215 40 -240 70 C -262 98 -268 160 -270 400 L 270 400 C 268 160 262 98 240 70 C 215 40 170 28 110 14 C 70 4 56 -8 55 -30 L 52 -95 Z', fill:'url(#skin)'},gBack);
    // head and jaw, so the neck is life length (about 90 mm from the collar to under the chin)
    el('path',{d:'M -50 -88 C -58 -100 -70 -112 -74 -135 C -80 -175 -82 -215 -78 -250 C -72 -310 -40 -345 0 -348 C 40 -345 72 -310 78 -250 C 82 -215 80 -175 74 -135 C 70 -112 58 -100 50 -88 C 30 -78 -30 -78 -50 -88 Z', fill:'url(#skin)'},gBack);
    el('path',{d:'M -44 -86 C -20 -74 20 -74 44 -86', fill:'none', stroke:'var(--sl)', 'stroke-width':1.6, opacity:.35, 'stroke-linecap':'round'},gBack);
    el('path',{d:'M -18 40 C -60 30 -110 24 -165 30 M 18 40 C 60 30 110 24 165 30', fill:'none', stroke:'var(--sl)', 'stroke-width':1.4, opacity:.45, 'stroke-linecap':'round'},gBack);
    el('path',{d:'M 0 46 C -3 60 -3 80 0 100', fill:'none', stroke:'var(--sl)', 'stroke-width':1, opacity:.25},gBack);
    drawChain();
  } else if (s==='wrist'){
    el('rect',{x:-W/2,y:-H/2,width:W,height:H,fill:'#F1E2D6'},gBack);
    // the same hand, turned so the fingers point right; the wrist (narrowest point) is at x = 0
    drawHand(el('g',{transform:`rotate(90) scale(${wristHalf()/HAND.WH})`},gBack), 'w');
    drawChain();
  } else {
    el('rect',{x:-W/2,y:-H/2,width:W,height:H,fill:'#EAD3C0'},gBack);
    // two ears seen from the side, life size (about 60 mm tall), with the usual piercing spot on each lobe
    const EAR = 'M -3 -30 C 8 -33 17 -24 17 -12 C 17 -3 13 3 10 8 C 7 13 8 19 6 24 C 4 30 -3 32 -8 29 C -12 27 -12 21 -9 17 C -7 14 -10 11 -12 6 C -15 -2 -15 -12 -13 -19 C -11 -26 -8 -29 -3 -30 Z';
    const FOLD = 'M -6 -22 C 2 -25 10 -19 10 -11 C 10 -4 6 0 3 4 M -4 -14 C 0 -16 4 -12 3 -7 C 2 -3 -2 -1 -4 2';
    [[-24,-1,'Left'],[24,1,'Right']].forEach(([x,flip,name])=>{
      const g = el('g',{transform:`translate(${x} -1) scale(${flip} 1)`},gBack);
      el('path',{d:EAR, fill:'url(#skin)', stroke:'var(--sl)', 'stroke-width':.5},g);
      el('path',{d:FOLD, fill:'none', stroke:'var(--sl)', 'stroke-width':.6, 'stroke-linecap':'round', opacity:.8},g);
      el('circle',{cx:-2, cy:23, r:.7, fill:'var(--sl)'},g);   // piercing spot
      const t = el('text',{x, y:-34.5, 'text-anchor':'middle', 'font-size':3.6, fill:'#6B4A3C', 'font-family':'Instrument Sans, sans-serif'},gBack); t.textContent = name + ' ear';
    });
  }
}
// the chain: a curve from the sides of the neck, long enough to use up the length that shows at the front.
// About 230 mm of any necklace goes around the back of the neck.
const NECK_A = 58, BACK = 230;
function chainDepth(){
  const F = state.neckLen*25.4 - BACK, a = NECK_A, len = d=>{ let L=0, px=-a, py=0; for (let i=1;i<=200;i++){ const x=-a+2*a*i/200, y=d*(1-(x/a)**2); L+=Math.hypot(x-px,y-py); px=x; py=y; } return L; };
  let lo=0, hi=600; for (let n=0;n<40;n++){ const m=(lo+hi)/2; if (len(m) < F) lo=m; else hi=m; } return lo;
}
/* bracelet: wrist size and bracelet length (inches), as jewelers measure them */
const wristHalf = ()=> state.wrist*25.4*.3/2;                       // a wrist seen from above is about 0.3 of its distance around
function armHalf(x){ const k = wristHalf()/HAND.WH; if (x < 0){ const u = Math.min(-x, 160*k)/(160*k); return k*(HAND.WH + 9*u*u*(3-2*u)); } const t = Math.min(x/k, 40)/40; return k*(HAND.WH + 9*t*t*(3-2*t)); }
function braceFit(){
  const slack = (state.brace - state.wrist)*25.4;            // room between bracelet and wrist, mm
  const bx = 1 + Math.max(0, slack)*.3, bow = Math.min(18, Math.max(1.5, slack*.45));
  return {slack, bx, bow};
}
// the bracelet's centerline crossing the top of the wrist: x at a given y
function braceX(y){ const {bx, bow} = braceFit(), h = armHalf(bx); return bx + bow*Math.max(0, 1-(y/h)**2); }
const chainT = ()=> state.set==='wrist' ? state.bW : state.chainW, chainS = ()=> state.set==='wrist' ? state.bChain : state.chain;
let CHAIN = '';
function drawChain(){
  const t = chainT(), st = chainS(), D = chainDepth();
  // points along the curve, evenly spaced by distance
  const N=2400, pts=[];
  if (state.set==='wrist'){ const h = armHalf(braceFit().bx) + 1; for (let i=0;i<=N;i++){ const y=-h+2*h*i/N, x=braceX(y), q=pts[pts.length-1]; pts.push([x,y,q?q[2]+Math.hypot(x-q[0],y-q[1]):0]); } }
  else { pts.push([-NECK_A, 0, 0]); for (let i=1;i<=N;i++){ const x=-NECK_A+2*NECK_A*i/N, y=D*(1-(x/NECK_A)**2), q=pts[pts.length-1]; pts.push([x,y,q[2]+Math.hypot(x-q[0],y-q[1])]); } }
  CHAIN = 'M ' + pts.filter((_,i)=>i%20===0 || i===N).map(p=>p[0].toFixed(2)+' '+p[1].toFixed(2)).join(' L ');
  const total = pts[pts.length-1][2];
  let j = 0;
  const at = d=>{ while (j<pts.length-2 && pts[j+1][2] < d) j++; const p=pts[j], q=pts[j+1], f=(d-p[2])/((q[2]-p[2])||1);
    return [p[0]+(q[0]-p[0])*f, p[1]+(q[1]-p[1])*f, Math.atan2(q[1]-p[1], q[0]-p[0])*180/Math.PI]; };
  const inView = (x,y)=> Math.abs(x-state.cx) < vw*1.5 + 8 && Math.abs(y-state.cy) < vh*1.5 + 8;
  const g = el('g',{},gBack), out = [];
  const put = (d, svg)=>{ const [x,y,ang] = at(d); if (inView(x,y)) out.push(`<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${ang.toFixed(1)})">${svg}</g>`); };
  const ring = (rx, ry, sw)=>`<ellipse rx="${rx}" ry="${ry}" fill="none" stroke="var(--m0)" stroke-width="${sw}"/><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="var(--m1)" stroke-width="${sw*.45}"/>`;
  const bar = (w, h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="${h/2}" fill="var(--m0)"/><rect x="${-w/2+h*.15}" y="${-h*.25}" width="${w-h*.3}" height="${h*.3}" rx="${h*.15}" fill="var(--m1)"/>`;
  j = 0;
  if (st==='cable'){
    const step = t*1.45; let n=0;
    for (let d=0; d<total; d+=step, n++) put(d, n%2 ? bar(t*2.1, t*.42) : ring(t*1.05, t*.62, t*.32));
  } else if (st==='paperclip'){
    const step = t*3.1; for (let d=t*1.8; d<=total-t*1.8; d+=step) put(d, `<rect x="${-t*1.75}" y="${-t*.55}" width="${t*3.5}" height="${t*1.1}" rx="${t*.55}" fill="none" stroke="var(--m0)" stroke-width="${t*.3}"/><rect x="${-t*1.75}" y="${-t*.55}" width="${t*3.5}" height="${t*1.1}" rx="${t*.55}" fill="none" stroke="var(--m1)" stroke-width="${t*.13}"/>`);
  } else if (st==='box'){
    const step = t*1.02; for (let d=0; d<total; d+=step) put(d, `<rect x="${-t*.5}" y="${-t*.5}" width="${t}" height="${t}" fill="var(--m0)"/><rect x="${-t*.42}" y="${-t*.42}" width="${t*.84}" height="${t*.84}" fill="var(--m2)"/><rect x="${-t*.2}" y="${-t*.2}" width="${t*.4}" height="${t*.4}" fill="rgba(40,26,18,.55)"/><rect x="${-t*.42}" y="${-t*.42}" width="${t*.84}" height="${t*.14}" fill="var(--m1)"/>`);
  } else if (st==='rope'){
    const step = t*.42; let n=0;
    for (let d=0; d<total; d+=step, n++) put(d, `<g transform="rotate(-38)"><rect x="${-t*.24}" y="${-t*.62}" width="${t*.48}" height="${t*1.24}" rx="${t*.24}" fill="var(${n%2?'--m2':'--m0'})"/><rect x="${-t*.08}" y="${-t*.5}" width="${t*.16}" height="${t*1}" rx="${t*.08}" fill="var(--m1)"/></g>`);
  } else if (st==='snake'){
    out.push(`<path d="${CHAIN}" fill="none" stroke="var(--m0)" stroke-width="${t}"/><path d="${CHAIN}" fill="none" stroke="var(--m2)" stroke-width="${t*.8}"/><path d="${CHAIN}" fill="none" stroke="var(--m1)" stroke-width="${t*.28}" transform="translate(0 ${-t*.18})"/>`);
    const step = t*.28; for (let d=0; d<total; d+=step) put(d, `<rect x="${-t*.03}" y="${-t*.4}" width="${t*.06}" height="${t*.8}" fill="rgba(40,26,18,.25)"/>`);
  } else {  // figaro: three short links, then a long one
    let d=0, n=0;
    while (true){ const long = n%4===3, rx = long ? t*1.9 : t*.95, step = long ? t*3.3 : t*1.4;
      if (d + step > total) break;                 // never past the end of the chain
      d += step/2; put(d, n%2 ? bar(rx*2, t*.42) : ring(rx, t*.6, t*.3)); d += step/2; n++; }
  }
  g.innerHTML = out.join('');
}
function drawGrid(){
  gGrid.innerHTML = '';
  if (!state.grid) return;
  const col = state.set==='tray' ? '#F6EDE4' : '#2B1F1B';
  const step = vw > 400 ? 25 : vw > 160 ? 10 : vw > 60 ? 5 : 1;
  const L = state.cx-vw*1.5, R = state.cx+vw*1.5, T = state.cy-vh*1.5, Bt = state.cy+vh*1.5;
  const x0 = Math.floor(L/step)*step, y0 = Math.floor(T/step)*step;
  let d = '';
  for (let x=x0; x<=R; x+=step) d += `M${x} ${T}V${Bt}`;
  for (let y=y0; y<=Bt; y+=step) d += `M${L} ${y}H${R}`;
  el('path',{d, stroke:col, 'stroke-width': vw/900, fill:'none'},gGrid);
}

/* ---------- settings that follow each stone's own outline ---------- */
// the stone's edge, traced from the picture's transparency: 120 points in mm around its center.
// A photo with no transparency (a stone on a plain background) gets an oval outline instead.
const outlines = new Map();
function outline(s){
  if (outlines.has(s.id)) return outlines.get(s.id);
  const i = img(s), w = s.L, h = s.W, N = 120;
  const ell = Array.from({length:N},(_,k)=>{ const a=k/N*Math.PI*2; return [Math.cos(a)*w/2, Math.sin(a)*h/2]; });
  if (!i.complete || !i.naturalWidth){ if (!i._w){ i._w = 1; i.addEventListener('load', ()=>{ outlines.delete(s.id); render(); }, {once:true}); } return ell; }
  const S = 160, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d', {willReadFrequently:true}); x.drawImage(i, 0, 0, S, S);
  let d; try { d = x.getImageData(0,0,S,S).data; } catch(e){ return ell; }
  const A = (px,py)=> px<0||py<0||px>=S||py>=S ? 0 : d[(py*S+px)*4+3];
  let sx=0, sy=0, n=0; for (let py=0; py<S; py+=2) for (let px=0; px<S; px+=2) if (A(px,py)>60){ sx+=px; sy+=py; n++; }
  if (n < 20) return ell;
  if (!s.trimmed && n > (S/2)*(S/2)*.97){ outlines.set(s.id, ell); return ell; }
  const ox = sx/n, oy = sy/n, R = [];
  for (let k=0; k<N; k++){
    const a = k/N*Math.PI*2, ca = Math.cos(a), sa = Math.sin(a); let last = 0;
    for (let t=0; t<S; t+=.5){ if (A(Math.round(ox+ca*t), Math.round(oy+sa*t)) > 60) last = t; }
    R.push(last);
  }
  // photo cutouts have ragged edges: a median removes the jags but keeps real corners, then a light blur
  const med = R.map((_,k)=>{ const w = []; for (let j=-3; j<=3; j++) w.push(R[(k+j+N)%N]); return w.sort((a,b)=>a-b)[3]; });
  const Rs = med.map((_,k)=>(med[(k+N-2)%N] + 2*med[(k+N-1)%N] + 3*med[k] + 2*med[(k+1)%N] + med[(k+2)%N])/9);
  const pts = Rs.map((r,k)=>{ const a = k/N*Math.PI*2; return [((ox + Math.cos(a)*r)/S - .5)*w, ((oy + Math.sin(a)*r)/S - .5)*h]; });
  outlines.set(s.id, pts); return pts;
}
const sub = (a,b)=>[a[0]-b[0], a[1]-b[1]], nrm = v=>{ const l = Math.hypot(v[0],v[1])||1; return [v[0]/l, v[1]/l]; };
// outward normal and how sharply the edge turns at each point (in degrees)
function edgeInfo(P){
  const N = P.length, k = 4;
  return P.map((p,i)=>{
    const a = P[(i-k+N)%N], b = P[(i+k)%N], t = nrm(sub(b,a)), n = [t[1], -t[0]];
    const u = nrm(sub(a,p)), v = nrm(sub(b,p)), turn = 180 - Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1])))*180/Math.PI;
    return {n, t, turn};
  });
}
// where prongs go, always mirror-even: measured in the stone's own box, so long and short stones stay symmetric.
// Real points (pear and marquise tips, trillion corners, a heart's point) get a prong; the rest are spaced evenly from there.
function prongSpots(P, E, want){
  const N = P.length, TAU = Math.PI*2;
  let x0=1e9, x1=-1e9, y0=1e9, y1=-1e9; P.forEach(([x,y])=>{ x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); });
  const cx = (x0+x1)/2, cy = (y0+y1)/2, hw = (x1-x0)/2 || 1, hh = (y1-y0)/2 || 1;
  const ang = P.map(([x,y])=>Math.atan2((y-cy)/hh, (x-cx)/hw));
  const gap = (a,b)=>{ const d = Math.abs(a-b) % TAU; return Math.min(d, TAU-d); };
  const at = th=>{ let bi = 0, bd = 9; ang.forEach((a,i)=>{ const d = gap(a, th); if (d < bd){ bd = d; bi = i; } }); return bi; };
  // sharp outward points only, out at the edge of the stone (a heart's dip turns inward and a ragged bit of outline sits inside: neither counts)
  const edge = i=> Math.max(Math.abs((P[i][0]-cx)/hw), Math.abs((P[i][1]-cy)/hh)) > .88;
  const k = 4, convex = i=>{ const a = P[(i-k+N)%N], b = P[(i+k)%N], m = [(a[0]+b[0])/2, (a[1]+b[1])/2]; return E[i].n[0]*(P[i][0]-m[0]) + E[i].n[1]*(P[i][1]-m[1]) > 0; };
  const tips = [];
  E.map((e,i)=>({i, turn:e.turn})).filter(c=> c.turn > 60 && E[(c.i+1)%N].turn <= c.turn && E[(c.i+N-1)%N].turn < c.turn && convex(c.i) && edge(c.i))
    .sort((a,b)=>b.turn-a.turn).forEach(c=>{ if (tips.every(t=>gap(ang[t], ang[c.i]) > .5)) tips.push(c.i); });
  const T = tips.length <= 3 ? tips : [];            // four or more sharp corners: a squared stone, spaced like any other
  const n = want==='auto' ? ({3:3, 2:6, 1:5})[T.length] || 4 : +want;
  if (T.length === 3 && n === 3) return T.slice();
  // evenly spaced around the stone, starting from a point if there is one; otherwise on the diagonals (corners of a
  // step cut, the classic four on a round), or for an odd count, starting straight up so it mirrors left to right
  const base = T.length ? ang[T[0]] : n % 2 ? -Math.PI/2 : Math.PI/n;
  const out = [];
  for (let j=0; j<n; j++){
    const th = base + j*TAU/n, near = T.find(t=>gap(ang[t], th) < .35);
    out.push(near !== undefined ? near : at(th));
  }
  return [...new Set(out)];
}
// sizes in mm: scaled to the stone so a 4 mm stone doesn't get chunky prongs
const PRONG = {fine:.75, std:1, heavy:1.3}, RIM = {thin:.65, std:1, bold:1.45};
const prongMM = (s,c)=> +(Math.max(.6, Math.min(1.4, .07*Math.min(s.L,s.W) + .42)) * PRONG[c.wt]).toFixed(2);
const rimMM = (s,c)=> +(Math.max(.4, Math.min(1.1, .05*Math.min(s.L,s.W) + .32)) * RIM[c.rim]).toFixed(2);
const cfgOf = it => it.st ? {...state.st, ...it.st} : {...state.st, hold:state.hold};
const pathOf = P => 'M' + P.map(p=>p[0].toFixed(3)+' '+p[1].toFixed(3)).join('L') + 'Z';
// a soft shadow as plain shapes: quick to draw at any zoom, unlike a blur filter
const softShadow = (d, op)=>`<g class="sh" transform="translate(0 .35)"><path d="${d}" fill="none" stroke="#000" stroke-opacity="${(op*.22).toFixed(3)}" stroke-width=".9" stroke-linejoin="round"/><path d="${d}" fill="#000" fill-opacity="${(op*.55).toFixed(3)}" stroke="#000" stroke-opacity="${(op*.45).toFixed(3)}" stroke-width=".4" stroke-linejoin="round"/></g>`;
function bezelSVG(s, c, P, E){
  const t = rimMM(s,c), out = P.map((p,i)=>[p[0]+E[i].n[0]*t, p[1]+E[i].n[1]*t]), N = P.length;
  if (!c.half) return softShadow(pathOf(out), .6) + `<path d="${pathOf(out)}" fill="url(#metalL)"/>`;
  // half bezel: metal on the two long sides only, open at the ends
  const long = s.L >= s.W ? 1 : 0, keep = E.map(e=>Math.abs(e.n[long]) > .62);
  let html = '';
  for (let st=0; st<N; st++){
    if (!keep[st] || keep[(st+N-1)%N]) continue;
    const run = []; for (let j=st; keep[j%N] && run.length<N; j++) run.push(j%N);
    if (run.length < N/8) continue;
    const pts = run.map(j=>out[j]).concat(run.slice().reverse().map(j=>[P[j][0]-E[j].n[0]*.15, P[j][1]-E[j].n[1]*.15]));
    html += `<path d="M${pts.map(p=>p[0].toFixed(3)+' '+p[1].toFixed(3)).join('L')}Z" fill="url(#metalL)" stroke="var(--m0)" stroke-width=".06"/>`;
  }
  return html;
}
function lipSVG(s, c, P, E){
  // the thin wall of metal that folds over the stone's edge
  if (!c.half) return `<path d="${pathOf(P)}" fill="none" stroke="var(--m2)" stroke-width="${(rimMM(s,c)*.5).toFixed(2)}"/><path d="${pathOf(P)}" fill="none" stroke="var(--m3)" stroke-width=".07" opacity=".8"/>`;
  return '';
}
let pEdit = false, pSel = -1, pDrag = null;
const spotsOf = (it, c, P, E)=> it && it.pr ? it.pr : prongSpots(P, E, c.n);
function prongSVG(s, c, P, E, it){
  const d = prongMM(s,c), spots = spotsOf(it, c, P, E), editing = it && it.k===sel;
  let extra = '';
  if (editing){
    // an easy-to-grab spot on each prong, kept small enough on little stones that the middle still moves the stone
    const hr = Math.min(Math.max(d*.75, vw/65), .22*Math.min(s.L, s.W));
    extra = spots.map((i,j)=>`<circle class="ph" data-pi="${j}" cx="${P[i][0].toFixed(3)}" cy="${P[i][1].toFixed(3)}" r="${hr.toFixed(3)}"/>` + (j===pSel ? `<circle cx="${P[i][0].toFixed(3)}" cy="${P[i][1].toFixed(3)}" r="${(d*.9).toFixed(3)}" fill="none" stroke="#F2A097" stroke-width="${(vw/350).toFixed(3)}" pointer-events="none"/>` : '')).join('');
  }
  return spots.map(i=>{
    const p = P[i], e = E[i], ang = Math.atan2(e.n[1], e.n[0])*180/Math.PI;
    if (e.turn > 58){ // a sharp point (pear or marquise tip): a V-prong that wraps the tip
      const N = P.length, k = Math.max(3, Math.round(N*d/ (Math.hypot(s.L,s.W)*2.2))), a = P[(i-k+N)%N], b = P[(i+k)%N];
      const tip = [p[0]-e.n[0]*d*.05, p[1]-e.n[1]*d*.05];
      const pl = `${a[0].toFixed(3)} ${a[1].toFixed(3)} ${tip[0].toFixed(3)} ${tip[1].toFixed(3)} ${b[0].toFixed(3)} ${b[1].toFixed(3)}`;
      return `<polyline points="${pl}" fill="none" stroke="var(--m0)" stroke-width="${(d*.78).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pl}" fill="none" stroke="var(--m1)" stroke-width="${(d*.58).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pl}" fill="none" stroke="var(--m3)" stroke-width="${(d*.16).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
    }
    const cx = p[0]-e.n[0]*d*.12, cy = p[1]-e.n[1]*d*.12;
    if (c.tip==='claw') return `<ellipse cx="0" cy="0" rx="${(d*.62).toFixed(3)}" ry="${(d*.36).toFixed(3)}" transform="translate(${cx.toFixed(3)} ${cy.toFixed(3)}) rotate(${ang.toFixed(1)}) translate(${(-d*.12).toFixed(3)} 0)" fill="url(#bead)" stroke="var(--m0)" stroke-width=".05"/>`;
    return `<circle cx="${cx.toFixed(3)}" cy="${cy.toFixed(3)}" r="${(d/2).toFixed(3)}" fill="url(#bead)" stroke="var(--m0)" stroke-width=".05"/>`;
  }).join('') + extra;
}
function render(){
  gSt.innerHTML = state.items.map(it=>{
    const s = byId(it.sid); if (!s) return '';
    const w = s.L, h = s.W, c = cfgOf(it), P = c.hold==='loose' ? null : outline(s), E = P && edgeInfo(P);
    return `<g class="st${it.k===sel?' sel':''}${dimOf(it) ? ' dim' : ''}" data-k="${it.k}" transform="translate(${it.x} ${it.y}) rotate(${it.r})" tabindex="0" role="button" aria-label="${esc(s.label)}, ${s.L} by ${s.W} millimeters">
      ${c.hold==='bezel' ? bezelSVG(s,c,P,E) : ''}
      ${c.hold==='bezel' ? '' : softShadow(pathOf(P || outline(s)), .7)}
      ${pending(s) ? `<ellipse rx="${w/2}" ry="${h/2}" fill="#fff" opacity=".18"/>` : `<image href="${esc(s.src)}" x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" preserveAspectRatio="none"/>`}
      ${c.hold==='bezel' ? lipSVG(s,c,P,E) : c.hold==='prong' ? prongSVG(s,c,P,E,it) : ''}
      <rect class="ring" x="${-w/2-.8}" y="${-h/2-.8}" width="${w+1.6}" height="${h+1.6}" rx="1" stroke-width="${vw/400}"/>
    </g>`;
  }).join('');
  $('hint').hidden = state.items.length > 0;
  ['tRotL','tRotR','tDup','tFront','tDel'].forEach(id => $(id).disabled = sel === null);
  // the light sits on its own layer, so a pass of it never redraws the board, stones or shadows
  { const gl = $('glowSt'); if (gl) gl.innerHTML = state.items.map(it=>{ const s = byId(it.sid); return s ? `<g data-k="${it.k}" transform="translate(${it.x} ${it.y}) rotate(${it.r})">${glintSVG(s, it)}</g>` : ''; }).join(''); }
  syncDet(); summary(); save(); try{ updatePairs(); }catch(e){}
  if (!swept && state.items.length && typeof sweep === 'function'){ swept = true; setTimeout(sweep, 400); }
}
/* the Setting panel: changes go to every stone, or just the selected one */
function syncDet(){
  const it = state.items.find(i=>i.k===sel), mine = !!(it && it.st), c = it ? cfgOf(it) : {...state.st, hold:state.hold};
  $('detOnly').hidden = !it; $('onlySel').checked = mine; $('detMatch').hidden = !mine;
  $('detFor').textContent = mine ? 'This stone' : 'All stones';
  document.getElementById('h-'+c.hold).checked = true;
  $('detP').hidden = c.hold !== 'prong'; $('detB').hidden = c.hold !== 'bezel'; $('detRow').hidden = c.hold === 'loose';
  const set = (n,v)=>{ const r = document.querySelector(`input[name=${n}][value="${v}"]`); if (r) r.checked = true; };
  const P = it && c.hold==='prong' ? outline(byId(it.sid)) : null, cnt = it && it.pr ? it.pr.length : (P ? spotsOf(it, c, P, edgeInfo(P)).length : c.n);
  $('pCountT').textContent = it && it.pr ? `${cnt} prongs · custom` : c.n==='auto' && !it ? 'Auto' : `${cnt} prongs`;
  $('pMinus').disabled = cnt !== 'auto' && cnt <= 2; $('pPlus').disabled = cnt !== 'auto' && cnt >= 12;
  const auto = !(it && it.pr) && c.n==='auto';
  $('pAuto').setAttribute('aria-pressed', auto); $('pAuto').textContent = auto ? 'Auto · on' : 'Auto · off';
  $('pEditRow').hidden = c.hold!=='prong';
  $('pDel').hidden = !it || pSel < 0;
  $('pHint').textContent = !it ? 'Tap a stone on the board to move its prongs.' : pSel >= 0 ? 'Drag it along the edge, or remove it.' : 'Drag any prong along the edge to move it. Tap one to remove it.';
  set('pw', c.wt); set('pt', c.tip); set('bw', c.rim); set('bh', c.half ? 'half' : 'full');
  const s = it && byId(it.sid);
  $('detMM').textContent = s ? (c.hold==='prong' ? `${prongMM(s,c)} mm prongs on this ${s.L} × ${s.W} mm stone` : c.hold==='bezel' ? `${rimMM(s,c)} mm rim on this ${s.L} × ${s.W} mm stone` : '') : 'Sizes scale with each stone. Tap a stone to see it in mm.';
}
function setDet(k, v){
  const it = state.items.find(i=>i.k===sel);
  pushUndo();
  if (it && $('onlySel').checked){ it.st = {...cfgOf(it), [k]:v}; }
  else { if (k==='hold') state.hold = v; else state.st[k] = v; }
  render();
}
// selection only: change classes and buttons, leave the stones as they are
function markSel(){
  if (sel !== null && stacked()){ const it = state.items.find(i=>i.k===sel); if (it && ringOf(it) !== (state.ringSel||0)){ state.ringSel = ringOf(it); ringsUI(); } }
  if (state.set==='ring'){ drawBands(); gSt.querySelectorAll('.st').forEach(g=>{ const o = state.items.find(i=>i.k===+g.dataset.k); g.classList.toggle('dim', !!o && dimOf(o)); }); }
  gSt.querySelectorAll('.st').forEach(g=>g.classList.toggle('sel', +g.dataset.k===sel));
  ['tRotL','tRotR','tDup','tFront','tDel'].forEach(id => $(id).disabled = sel === null);
  syncDet();
}
function summary(){
  const its = state.items.map(i=>byId(i.sid)).filter(Boolean);
  if (!its.length){ $('sumCount').textContent='No stones yet'; $('sumDetail').textContent='Pick stones from the list'; $('sumPrice').textContent=fmtPrice(0); return; }
  // each listing counts once, even if placed twice (a pair is one listing)
  const uniq = [...new Set(its)];
  const ct = uniq.reduce((a,s)=>a+(parseFloat(s.ct)||0),0), price = uniq.reduce((a,s)=>a+(s.price||0),0);
  $('sumCount').textContent = `${its.length} stone${its.length>1?'s':''} placed`;
  const mine = uniq.filter(s=>s.own).length;
  $('sumDetail').textContent = `${uniq.length - mine} listing${uniq.length-mine===1?'':'s'}${mine?` + ${mine} of yours`:''} · ${ct.toFixed(2)} ct total`;
  $('sumPrice').textContent = fmtPrice(price);
}
const snap = v => state.snap ? Math.round(v*2)/2 : v;
// where earrings go: the piercing spot on each lobe
const PIERCE = [[-22,22],[22,22]];
const freeSpot = ([px,py]) => state.items.every(i=>Math.hypot(i.x-px, i.y-py) > 2);
function add(s, x=0, y=0, dropped=false){
  track('studio_stone_added', {stone: s.own ? 'own' : String(s.id), piece: state.set});
  if (state.set==='neck' && !dropped && !state.items.length){
    pushUndo(); const k = uid++;
    state.items.push({k, sid:s.id, x:0, y:+(chainDepth() + state.chainW/2 + s.L/2).toFixed(1), r:90, hang:true}); sel = k; render(); return;
  }
  if (state.set==='wrist' && !dropped){
    // stones go along the bracelet: the middle first, then alternating out toward each side
    pushUndo(); const k = uid++, on = state.items.filter(i=>i.hang);
    let y = 0; if (on.length){ const half = (i)=>{ const o = byId(i.sid); return o ? (i.r%180 ? o.L : o.W)/2 : 3; };
      const lo = Math.min(...on.map(i=>i.y - half(i))), hi = Math.max(...on.map(i=>i.y + half(i))); y = (on.length % 2) ? hi + 1 + s.L/2 : lo - 1 - s.L/2; }
    state.items.push({k, sid:s.id, x:+braceX(y).toFixed(2), y:+y.toFixed(2), r:90, hang:true}); sel = k; render(); return;
  }
  if (state.set==='ear' && !dropped){
    const spots = PIERCE.filter(freeSpot);
    if (s.pair && spots.length===2){
      pushUndo(); const k1 = uid++, k2 = uid++;
      state.items.push({k:k1, sid:s.id, x:PIERCE[0][0], y:PIERCE[0][1], r:0}, {k:k2, sid:s.id, x:PIERCE[1][0], y:PIERCE[1][1], r:0});
      sel = k1; render(); return;
    }
    if (spots.length){ pushUndo(); const k = uid++; state.items.push({k, sid:s.id, x:spots[0][0], y:spots[0][1], r:0}); sel = k; render(); return; }
  }
  pushUndo();
  let onRing = 0;
  if (state.set==='ring'){
    const R = rings();
    const FR = frames();
    if (dropped){ let bd = 1e9; R.forEach((r,i)=>{ const c = ringAt(i, FR), d = Math.hypot(c.x - x, c.y - y); if (d < bd){ bd = d; onRing = i; } }); }
    else {
      onRing = Math.min(state.ringSel||0, R.length-1);
      // the first stone on a new ring: move the ring so the stone clears the rings below it on the same finger
      if (R.length > 1 && !state.items.some(i=>ringOf(i)===onRing)){
        const k = fingerOf(R[onRing]);
        const others = state.items.filter(i=>ringOf(i)!==onRing && fingerOf(R[ringOf(i)])===k).map(i=>{ const o = byId(i.sid), j = ringOf(i); return o ? toRing(j, i.x, i.y, FR)[1] + R[j].y - (i.r%180 ? o.L : o.W)/2 : 0; });
        const top = Math.min(...others, ...R.filter((r,j)=>j!==onRing && fingerOf(r)===k).map(r=>r.y - r.band/2));
        if (isFinite(top)){ state.rings[onRing].y = +Math.max(-30, Math.min(R[onRing].y, top - 1 - s.W/2)).toFixed(1); drawBands(); }
      }
      const c = ringAt(onRing); x = c.x; y = c.y;
    }
  }
  // find the nearest open spot, spiraling out, so stones don't pile up
  const rad = st => Math.hypot(st.L, st.W)/2;
  const mates = state.set==='ring' ? state.items.filter(i=>ringOf(i)===onRing) : state.items;
  const free = (px,py,r)=>mates.every(i=>{ const o=byId(i.sid); return !o || Math.hypot(i.x-px,i.y-py) > r + rad(o) + .8; });
  if (state.set==='ring' && !dropped && mates.length){
    const x0 = x; for (let d=0; d<40; d+=.5){ for (const px of [x0 + d, x0 - d]){ if (mates.every(i=>{ const o=byId(i.sid); return !o || Math.abs(i.x-px) > s.L/2 + (i.r%180 ? o.W : o.L)/2 + .6 || Math.abs(i.y-y) > s.W/2 + (i.r%180 ? o.L : o.W)/2; })){ x = px; d = 99; break; } } }
  }
  if (!dropped && (state.set==='neck' || state.set==='wrist') && state.items.length){ const last = state.items[state.items.length-1]; x = last.x; y = last.y; }
  const r0 = rad(s); let best = null;
  for (let ring=0; ring<60 && !best && !(state.set==='ring' && !dropped); ring++){
    const steps = Math.max(1, ring*6);
    for (let k=0; k<steps; k++){ const a = k/steps*Math.PI*2, px = x + Math.cos(a)*ring*1.5, py = y + Math.sin(a)*ring*1.5; if (free(px,py,r0)){ best=[px,py]; break; } }
  }
  if (best){ x=best[0]; y=best[1]; }
  const k = uid++;
  const rg = onRing ? {ring:onRing} : {};
  state.items.push({k, sid:s.id, x:snap(x), y:snap(y), r:0, ...rg});
  if (s.pair){ const k2 = uid++; state.items.push({k:k2, sid:s.id, x:snap(x + s.L + 1.5), y:snap(y), r:0, ...rg}); }
  sel = k; render();
}

/* pointer: drag stones on the board */
function toMM(e){ const r = board.getBoundingClientRect(), k = vw / r.width; return {x: state.cx + (e.clientX - r.left - r.width/2)*k, y: state.cy + (e.clientY - r.top - r.height/2)*k}; }
let drag = null, ringDrag = null;
/* touch gestures: one finger drags a stone or slides the view; two fingers pinch-zoom and slide together, wherever they land */
const pts2 = new Map(); let pan = null, pinch = null, lastTap = null;
function startPinch(){
  const [a,b] = [...pts2.values()], r = board.getBoundingClientRect();
  if (drag){ if (drag.moved){ drag.it.x = drag.ox; drag.it.y = drag.oy; render(); } undo.pop(); drag = null; gGuide.innerHTML = ''; }  // the first finger had grabbed a stone: put it back, this is a zoom
  if (ringDrag){ if (ringDrag.moved){ state.rings[ringDrag.i].y = ringDrag.y0; ringDrag.its.forEach(([it, x, y])=>{ it.x = x; it.y = y; }); drawBands(); render(); } undo.pop(); ringDrag = null; }
  if (pDrag){ undo.pop(); pDrag = null; render(); }
  pan = null;
  pinch = {d:Math.max(10, Math.hypot(a[0]-b[0], a[1]-b[1])), mx:(a[0]+b[0])/2, my:(a[1]+b[1])/2, zoom:state.zoom, cx:state.cx, cy:state.cy, w:r.width, ox:r.left + r.width/2, oy:r.top + r.height/2};
}
const startPan = (x, y)=>{ pan = {x, y, cx:state.cx, cy:state.cy}; };
svg.addEventListener('pointerdown', e=>{
  pts2.set(e.pointerId, [e.clientX, e.clientY]); svg.setPointerCapture(e.pointerId);
  if (pts2.size >= 2){ if (pts2.size===2) startPinch(); return; }
  // double tap zooms in on that spot, and back out when you're already close
  const now = Date.now();
  if (lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX-lastTap.x, e.clientY-lastTap.y) < 30){
    lastTap = null; const m = toMM(e), base = SETS[state.set]?.zoom || 80;
    if (state.zoom <= 14){ state.zoom = base; state.cx = 0; state.cy = SETS[state.set]?.cy || 0; $('zoom').value = base; view(); render(); }
    else zoomAt(.45, m.x, m.y);
    return;
  }
  lastTap = {t:now, x:e.clientX, y:e.clientY};
  const rb = e.target.closest('.rband');
  if (rb && !e.target.closest('.st')){
    const i = +rb.dataset.ring; pushUndo();
    ringFocus = true; if (i !== (state.ringSel||0)){ state.ringSel = i; ringsUI(); render(); }
    const p0 = toMM(e); ringDrag = {i, p0, y0: rings()[i].y, ang: ringAt(i).ang, its: state.items.filter(it=>ringOf(it)===i).map(it=>[it, it.x, it.y]), moved:false};
    sel = null; markSel(); drawBands(); return;
  }
  const g = e.target.closest('.st');
  if (!g){
    if (sel!==null || ringFocus){ sel=null; ringFocus = false; pEdit = false; pSel = -1; markSel(); render(); }
    startPan(e.clientX, e.clientY);
    return;
  }
  const k = +g.dataset.k, it = state.items.find(i=>i.k===k), p = toMM(e);
  const h = k===sel && e.target.closest('.ph');
  if (h){ pushUndo(); pDrag = {it, j:+h.dataset.pi, moved:false}; return; }
  if (k!==sel){ pEdit = false; pSel = -1; }
  sel = k; pushUndo(); drag = {it, dx:it.x-p.x, dy:it.y-p.y, ox:it.x, oy:it.y, sx:e.clientX, sy:e.clientY, moved:false};
  markSel();
});
svg.addEventListener('pointermove', e=>{
  if (!pts2.has(e.pointerId)) return;
  pts2.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pts2.size >= 2){
    const [a,b] = [...pts2.values()];
    const d = Math.max(10, Math.hypot(a[0]-b[0], a[1]-b[1])), mx = (a[0]+b[0])/2, my = (a[1]+b[1])/2;
    const nz = Math.max(6, Math.min(600, pinch.zoom * pinch.d / d));
    // the spot that was under your fingers stays under your fingers, so pinching and sliding work together
    const s0 = pinch.zoom / pinch.w, s1 = nz / pinch.w;
    const fx = pinch.cx + (pinch.mx - pinch.ox)*s0, fy = pinch.cy + (pinch.my - pinch.oy)*s0;
    state.cx = fx - (mx - pinch.ox)*s1; state.cy = fy - (my - pinch.oy)*s1;
    state.zoom = nz; $('zoom').value = Math.round(nz); viewFast(); clearTimeout(zoomR); zoomR = setTimeout(render, 160);
    return;
  }
  if (ringDrag){
    const R = state.rings, p = toMM(e), a = ringDrag.ang*Math.PI/180, ax = -Math.sin(a), ay = Math.cos(a);   // along the finger
    const d = (p.x - ringDrag.p0.x)*ax + (p.y - ringDrag.p0.y)*ay, ny = Math.max(-30, Math.min(20, ringDrag.y0 + d)), dv = ny - ringDrag.y0;
    R[ringDrag.i].y = +ny.toFixed(2); ringDrag.its.forEach(([it, x, y])=>{ it.x = +(x + dv*ax).toFixed(2); it.y = +(y + dv*ay).toFixed(2); }); ringDrag.moved = true; lastTap = null;
    drawBands(); render(); return;
  }
  if (pan){ const mmpx = vw / board.getBoundingClientRect().width; state.cx = pan.cx - (e.clientX-pan.x)*mmpx; state.cy = pan.cy - (e.clientY-pan.y)*mmpx; viewFast(); return; }
  if (pDrag){ if (!pDrag.moved) pDrag.it.pr = curSpots(pDrag.it); pDrag.it.pr[pDrag.j] = freeIndex(pDrag.it, edgeIndex(pDrag.it, e), pDrag.j); pDrag.moved = true; lastTap = null; render(); return; }
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX-drag.sx, e.clientY-drag.sy) < 4) return; // a tiny wobble on a tap isn't a drag
  const p = toMM(e);
  const al = align(drag.it, p.x+drag.dx, p.y+drag.dy);
  drag.it.x = al.x; drag.it.y = al.y; drag.moved = true; drag.it.hang = false; lastTap = null;
  const g = gSt.querySelector(`[data-k="${drag.it.k}"]`); if (g) g.setAttribute('transform', `translate(${drag.it.x} ${drag.it.y}) rotate(${drag.it.r})`);
  $('glowSt')?.querySelector(`[data-k="${drag.it.k}"]`)?.setAttribute('transform', `translate(${drag.it.x} ${drag.it.y}) rotate(${drag.it.r})`);
  settle(drag.it, al.hit);
});
const endPointer = e=>{
  if (!pts2.delete(e.pointerId)) return;
  if (pinch){
    if (pts2.size < 2){ pinch = null; view(); render(); save();
      if (pts2.size===1){ const [x,y] = [...pts2.values()][0]; startPan(x, y); }  // keep sliding with the finger that's left
    }
    lastTap = null; return;
  }
  if (pan){ if (!pts2.size){ pan = null; save(); } return; }
  gGuide.innerHTML = '';
  if (ringDrag){ if (!ringDrag.moved) undo.pop(); else save(); ringDrag = null; return; }
  if (pDrag){ if (!pDrag.moved){ undo.pop(); pSel = pSel===pDrag.j ? -1 : pDrag.j; } pDrag = null; render(); return; }
  if (!drag) return; const moved = drag.moved; if (!moved) undo.pop(); drag = null; if (moved){ summary(); save(); }
};
svg.addEventListener('pointerup', endPointer); svg.addEventListener('pointercancel', endPointer);
svg.addEventListener('wheel', e=>{ if (!e.ctrlKey && !root.classList.contains('fullMode')) return; e.preventDefault(); const m = toMM(e); zoomAt(Math.exp(e.deltaY*.0015), m.x, m.y); }, {passive:false});
// Safari's own page zoom would fight the pinch: stop it over the board
['gesturestart','gesturechange','gestureend'].forEach(t=>board.addEventListener(t, e=>e.preventDefault(), {passive:false}));
board.addEventListener('touchmove', e=>{ if (e.touches.length > 1) e.preventDefault(); }, {passive:false});

/* keyboard on a selected stone */
gSt.addEventListener('focusin', e=>{ const g=e.target.closest('.st'); if (g && sel!==+g.dataset.k){ sel=+g.dataset.k; render(); gSt.querySelector(`[data-k="${sel}"]`)?.focus(); } });
document.addEventListener('keydown', e=>{
  // only while the focus is in the app (or nowhere in particular), never while typing
  if (sel===null || e.target.closest('input,select,textarea,[contenteditable]')) return;
  if (e.target !== document.body && !root.contains(e.target)) return;
  const it = state.items.find(i=>i.k===sel); if (!it) return;
  const d = e.shiftKey ? 2 : .5, mv = {ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,-d],ArrowDown:[0,d]}[e.key];
  if (mv){ pushUndo(); it.x+=mv[0]; it.y+=mv[1]; e.preventDefault(); }
  else if (e.key==='r' || e.key==='R'){ pushUndo(); it.r = (it.r + (e.shiftKey?-15:15)+360)%360; }
  else if (e.key==='Delete' || e.key==='Backspace'){ remove(); e.preventDefault(); return; }
  else return;
  render(); gSt.querySelector(`[data-k="${sel}"]`)?.focus();
});

/* toolbar */
const selItem = () => state.items.find(i=>i.k===sel);
$('tRotL').onclick = ()=>{ const it=selItem(); if(!it) return; pushUndo(); it.r=(it.r+345)%360; render(); };
$('tRotR').onclick = ()=>{ const it=selItem(); if(!it) return; pushUndo(); it.r=(it.r+15)%360; render(); };
$('tDup').onclick = ()=>{ const it=selItem(); if(!it) return; pushUndo(); const k=uid++; state.items.push({...it, k, x:it.x+3, y:it.y+3}); sel=k; render(); };
$('tFront').onclick = ()=>{ const i=state.items.findIndex(x=>x.k===sel); if(i<0) return; pushUndo(); state.items.push(state.items.splice(i,1)[0]); render(); };
function remove(){ const i=state.items.findIndex(x=>x.k===sel); if(i<0) return; pushUndo(); state.items.splice(i,1); sel=null; render(); }
$('tDel').onclick = remove;
$('tUndo').onclick = ()=>{ const u=undo.pop(); if(!u) return; const o = JSON.parse(u);
  if (Array.isArray(o)) state.items = o; else { state.items = o.i; state.rings = o.r; state.ringSel = o.s; }
  sel=null; $('tUndo').disabled=!undo.length; drawBands(); ringsUI(); render(); };
$('clear').onclick = ()=>{ if(!state.items.length && !(state.rings && state.rings.length > 1)) return; pushUndo(); state.items=[]; sel=null; state.rings = null; state.ringSel = 0; drawBands(); ringsUI(); render(); };

/* ---------- full screen ---------- */
// in full screen, the metal, setting and skin tone controls move into a panel over the board (and back out after)
const FS_PARTS = ['metalRow','detRow','skinRow'], fsHome = FS_PARTS.map(id=>{ const e = $(id); return [e, e.parentNode, e.nextSibling]; });
function fsOpen(open){ $('fsPanel').hidden = !open; $('fsStyle').setAttribute('aria-expanded', open); }
function fsPanelMove(on){
  if (on){ FS_PARTS.forEach(id=>$('fsPanel').appendChild($(id))); fsOpen(innerWidth > 860); }
  else { fsHome.slice().reverse().forEach(([e,p,n])=>p.insertBefore(e, n && n.parentNode===p ? n : null)); fsOpen(false); }
}
$('fsStyle').onclick = ()=> fsOpen($('fsPanel').hidden);
$('fsBtn').onclick = async ()=>{
  const on = !root.classList.contains('fullMode');
  root.classList.toggle('fullMode', on); document.documentElement.style.overflow = on ? 'hidden' : '';
  $('fsBtn').setAttribute('aria-pressed', on); $('fsBtn').lastChild.textContent = on ? 'Exit full screen' : 'Full screen';
  fsPanelMove(on);
  try{ if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen?.(); else if (!on && document.fullscreenElement) await document.exitFullscreen(); }catch(e){}
};
document.addEventListener('fullscreenchange', ()=>{ if (!document.fullscreenElement && root.classList.contains('fullMode')) $('fsBtn').click(); });
document.addEventListener('keydown', e=>{ if (e.key==='Escape' && root.classList.contains('fullMode') && dlg.hidden && $('shDlg').hidden && $('svDlg').hidden) $('fsBtn').click(); });

/* ---------- the stone list ---------- */
let filter = 'all';
function listHTML(){
  const q = $('q').value.trim().toLowerCase();
  const inTab = s => filter==='all' || (filter==='mine' ? s.own : filter==='sold' ? !s.own && !s.available : !s.own && s.from===filter && s.available);
  const empty = filter==='sold' ? '<p class="note">No sold stones yet.</p>' : filter==='mine' ? '<p class="note">No stones of yours yet. Tap “Add your own stone”.</p>' : STONES.some(s=>!s.own) ? '<p class="note">No stones match.</p>' : '<p class="note">No stones from the shop yet.</p>';
  return STONES.filter(s => inTab(s) && (!q || `${s.label} ${s.kind||''}`.toLowerCase().includes(q))).sort((a,b)=> (!a.own && !a.available) - (!b.own && !b.available))
    .map(s=>`<div class="cell">${s.own?`<button type="button" class="del" data-del="${esc(s.id)}" aria-label="Remove ${esc(s.label)} from my stones">×</button>`:''}<button type="button" class="item" data-id="${esc(s.id)}">${thumbOf(s)}<strong>${esc(s.label)}</strong><span>${s.est?'about ':''}${s.L} × ${s.W} mm</span>${s.pair?'<em>Pair</em>':''}${!s.own && s.from==='tray'?'<em>The Tray</em>':''}${!s.own && !s.available?'<em>Sold</em>':''}${s.own?`<em>Yours, ${esc(s.how)}</em>`:''}</button></div>`).join('') || empty;
}
const drawList = ()=>{ $('list').innerHTML = listHTML(); };
$('q').addEventListener('input', drawList);
document.querySelectorAll('.gd-studio .filters button').forEach(b=>b.addEventListener('click',()=>{
  filter = b.dataset.f; document.querySelectorAll('.gd-studio .filters button').forEach(x=>x.setAttribute('aria-pressed', x===b)); drawList();
}));
// tap adds to the middle; with a mouse you can also drag a stone onto the board
let lib = null;
$('list').addEventListener('pointerdown', e=>{
  if (e.target.closest('.del')) return;
  const b = e.target.closest('.item'); if (!b) return;
  lib = {id:b.dataset.id, x:e.clientX, y:e.clientY, ghost:null, mouse:e.pointerType==='mouse'};
});
addEventListener('pointermove', e=>{
  if (!lib || !lib.mouse) return;
  if (!lib.ghost && Math.hypot(e.clientX-lib.x, e.clientY-lib.y) > 6){
    lib.ghost = document.createElement('img'); lib.ghost.className='ghost'; lib.ghost.src = byId(lib.id).src; lib.ghost.alt=''; root.appendChild(lib.ghost);
  }
  if (lib.ghost){ lib.ghost.style.left = e.clientX+'px'; lib.ghost.style.top = e.clientY+'px'; }
});
addEventListener('pointerup', e=>{
  if (!lib) return; const s = byId(lib.id);
  if (lib.ghost){
    lib.ghost.remove();
    const r = board.getBoundingClientRect();
    if (s && e.clientX>r.left && e.clientX<r.right && e.clientY>r.top && e.clientY<r.bottom){ const p = toMM(e); add(s, p.x, p.y, true); }
  } else if (s && Math.hypot(e.clientX-lib.x, e.clientY-lib.y) < 8) add(s, 0, 0);
  lib = null;
});
addEventListener('pointercancel', ()=>{ if (lib?.ghost) lib.ghost.remove(); lib = null; });
let delTimer = null;
$('list').addEventListener('click', e=>{
  const d = e.target.closest('.del'); if (!d) return;
  e.stopPropagation();
  if (!d.classList.contains('sure')){
    // first tap asks, so a stray tap doesn't throw away a stone
    $('list').querySelectorAll('.del.sure').forEach(x=>{ x.classList.remove('sure'); x.textContent='×'; });
    d.classList.add('sure'); d.textContent = 'Remove?';
    clearTimeout(delTimer); delTimer = setTimeout(()=>{ d.classList.remove('sure'); d.textContent='×'; }, 3500);
    return;
  }
  const id = d.dataset.del, i = STONES.findIndex(s=>s.id===id); if (i<0) return;
  STONES.splice(i,1); keepOwn();
  if (state.items.some(t=>t.sid===id)){ pushUndo(); state.items = state.items.filter(t=>t.sid!==id); sel = null; }
  drawList(); render();
});
$('list').addEventListener('keydown', e=>{ const b=e.target.closest('.item'); if (b && (e.key==='Enter'||e.key===' ')){ e.preventDefault(); const s = byId(b.dataset.id); if (s) add(s); } });

/* ---------- controls ---------- */
const radio = n => document.querySelector(`input[name=${n}]:checked`).value;
const ringUI = ()=>{ ringsUI(); $('skinRow').hidden = state.set==='tray'; $('ringBox').hidden = $('bandBox').hidden = $('fingerBox').hidden = state.set!=='ring'; $('chainBox').hidden = $('chainWBox').hidden = !['neck','wrist'].includes(state.set); $('lenBox').hidden = state.set!=='neck'; $('wristBox').hidden = $('braceBox').hidden = state.set!=='wrist';
  $('chainStyle').value = chainS(); $('chainW').value = String(chainT()); fitNote(); };
function fitNote(){
  if (state.set!=='wrist'){ $('fitNote').hidden = true; return; }
  const sl = state.brace - state.wrist; $('fitNote').hidden = false;
  $('fitNote').textContent = sl < .25 ? 'Too tight: go at least ½" over the wrist' : sl <= .6 ? 'Snug fit' : sl <= 1.1 ? 'Comfortable fit' : 'Loose fit';
}
document.querySelectorAll('input[name=set]').forEach(r=>r.addEventListener('change',()=>{ state.set=radio('set'); state.zoom=SETS[state.set].zoom; state.cx=0; state.cy=SETS[state.set].cy; $('zoom').value=state.zoom; ringUI(); if (spread()) fitRings(); hangOnChain(); view(); neckView(); wristView(); render(); }));
$('ringSize').innerHTML = Array.from({length:21},(_,i)=>3+i*.5).map(v=>`<option value="${v}">${v}  (${(11.63+0.8128*v).toFixed(1)} mm)</option>`).join('');
$('ringSize').value = '6.5';
function setRing(k, v){
  if (!(state.rings && state.rings.length > 1)){ if (k==='finger') state.finger = v; else state.ringSize = v; if (state.rings) state.rings[0][k] = v; drawBack(); render(); save(); return; }
  pushUndo(); const i = state.ringSel || 0;
  moveRings(()=>{ state.rings = fullRings(); state.rings[i][k] = v; if (!i){ if (k==='finger') state.finger = v; else state.ringSize = v; } });
  ringsUI(); drawBack(); render(); save();
}
$('ringSize').addEventListener('change',()=>setRing('size', +$('ringSize').value));
$('fingerSel').addEventListener('change',()=>setRing('finger', $('fingerSel').value));
$('bandW').addEventListener('change',()=>{ const v = +$('bandW').value;
  if (state.rings && state.rings.length > 1){ state.rings[state.ringSel||0].band = v; if (!(state.ringSel||0)) state.band = v; } else { state.band = v; if (state.rings) state.rings[0].band = v; }
  drawBands(); save(); });
$('chainStyle').addEventListener('change',()=>{ if (state.set==='wrist') state.bChain=$('chainStyle').value; else state.chain=$('chainStyle').value; drawBack(); save(); });
$('chainW').addEventListener('change',()=>{ const r0 = anchors(); if (state.set==='wrist') state.bW=+$('chainW').value; else state.chainW=+$('chainW').value; moveAlong(r0); drawBack(); render(); });
$('wristSize').addEventListener('change',()=>{ const r0 = anchors(); state.wrist=+$('wristSize').value; moveAlong(r0); fitNote(); drawBack(); render(); });
$('braceLen').addEventListener('change',()=>{ const r0 = anchors(); state.brace=+$('braceLen').value; moveAlong(r0); fitNote(); drawBack(); render(); });
$('neckLen').addEventListener('change',()=>{ const r0 = anchors(); state.neckLen=+$('neckLen').value; moveAlong(r0); drawBack(); render(); });
// where each stone's spot on the chain is now, so stones can follow the chain when it changes
function anchors(){ const m = new Map(); state.items.forEach(i=>m.set(i.k, state.set==='wrist' ? [braceX(i.y), 0] : [0, chainDepth()+state.chainW/2])); return m; }
function moveAlong(r0){
  const r1 = anchors();
  state.items.forEach(i=>{ if (!(i.hang || state.set==='neck')) return; const a = r0.get(i.k), b = r1.get(i.k); i.x = +(i.x + b[0]-a[0]).toFixed(2); i.y = +(i.y + b[1]-a[1]).toFixed(2); });
  neckView(); wristView();
}
function wristView(){ if (state.set!=='wrist') return; state.cx = braceFit().bx + 55; state.cy = 0; view(); }
// keep the neck and the bottom of the chain centered in view
function neckView(){
  if (state.set!=='neck') return;
  const r = board.getBoundingClientRect(), asp = r.height/r.width || .75, top = -165, bot = chainDepth() + 30 + Math.max(0, ...state.items.map(i=>{ const s = byId(i.sid); return s ? i.y - chainDepth() + s.L/2 : 0; }));
  state.zoom = Math.round(Math.min(600, Math.max(300, (bot-top)*1.08/asp))); $('zoom').value = state.zoom;
  state.cx = 0; state.cy = (top + bot)/2; view();
}
// stones brought over from another view hang centered from the bottom of the chain
function hangOnChain(){
  if (!['neck','wrist'].includes(state.set) || !state.items.length || state.items.some(i=>i.hang)) return;
  if (state.set==='wrist'){ // line them up along the bracelet, centered on the top of the wrist
    const ys = state.items.map(i=>i.y), my = (Math.min(...ys)+Math.max(...ys))/2;
    state.items.forEach(i=>{ i.y = +(i.y - my).toFixed(2); i.x = +braceX(i.y).toFixed(2); i.hang = true; });
    return;
  }
  const sz = i=>{ const s = byId(i.sid); return s ? (i.r%180 ? s.L : s.W)/2 : 0; };
  const x0 = Math.min(...state.items.map(i=>i.x)), x1 = Math.max(...state.items.map(i=>i.x)), top = Math.min(...state.items.map(i=>i.y - sz(i)));
  const dx = -(x0+x1)/2, dy = chainDepth() + state.chainW/2 - top;
  state.items.forEach(i=>{ i.x = +(i.x+dx).toFixed(2); i.y = +(i.y+dy).toFixed(2); i.hang = true; });
}
document.querySelectorAll('input[name=metal]').forEach(r=>r.addEventListener('change',()=>{ state.metal=radio('metal'); applyMetal(); render(); }));
document.querySelectorAll('input[name=hold]').forEach(r=>r.addEventListener('change',()=>setDet('hold', radio('hold'))));
[['pw','wt'],['pt','tip'],['bw','rim']].forEach(([n,k])=>document.querySelectorAll(`input[name=${n}]`).forEach(r=>r.addEventListener('change',()=>setDet(k, radio(n)))));
document.querySelectorAll('input[name=bh]').forEach(r=>r.addEventListener('change',()=>setDet('half', radio('bh')==='half')));
$('onlySel').addEventListener('change',()=>{ const it = state.items.find(i=>i.k===sel); if (!it) return; pushUndo(); if ($('onlySel').checked) it.st = cfgOf(it); else delete it.st; render(); });
// prong count and hand placement
function curSpots(it){ const s = byId(it.sid), P = outline(s); return it.pr ? it.pr.slice() : prongSpots(P, edgeInfo(P), cfgOf(it).n); }
function stepProngs(dir){
  const it = state.items.find(i=>i.k===sel);
  pushUndo();
  if (!it){ const n = state.st.n==='auto' ? 4 : +state.st.n; state.st.n = Math.max(2, Math.min(12, n + dir)); render(); return; }
  const P = outline(byId(it.sid)), N = P.length, pr = curSpots(it).sort((a,b)=>a-b);
  const gap = (a,b)=> ((b - a + N) % N) || N;
  if (dir > 0 && pr.length < 12){ // add one in the widest open stretch of edge
    let gi = 0, gw = -1; pr.forEach((p,j)=>{ const g = gap(p, pr[(j+1)%pr.length]); if (g > gw){ gw = g; gi = j; } });
    pr.push((pr[gi] + Math.round(gw/2)) % N);
  } else if (dir < 0 && pr.length > 2){ // take away the selected one, or the one crowded closest to its neighbors
    let j = pSel >= 0 && pSel < pr.length ? pr.indexOf(curSpots(it)[pSel]) : -1;
    if (j < 0){ let best = 1e9; pr.forEach((p,q)=>{ const g = gap(pr[(q-1+pr.length)%pr.length], p) + gap(p, pr[(q+1)%pr.length]); if (g < best){ best = g; j = q; } }); }
    pr.splice(j, 1);
  }
  it.pr = pr; pSel = -1; render();
}
$('pMinus').onclick = ()=> stepProngs(-1);
$('pPlus').onclick = ()=> stepProngs(1);
// Auto is an on/off switch: off keeps the prongs where they are and lets you set them yourself; on puts them back
$('pAuto').onclick = ()=>{
  const it = state.items.find(i=>i.k===sel); pushUndo(); pSel = -1;
  const isAuto = $('pAuto').getAttribute('aria-pressed') === 'true';
  if (isAuto){
    if (it) it.pr = curSpots(it);
    else { const n = state.items.length ? curSpots(state.items[0]).length : 4; state.st.n = n; }
  } else if (it){ delete it.pr; if (it.st) it.st.n = 'auto'; else state.st.n = 'auto'; }
  else state.st.n = 'auto';
  render();
};
$('pDel').onclick = ()=> stepProngs(-1);
// nearest point on a stone's edge to where you tapped
function localPt(it, e){ const p = toMM(e), a = -it.r*Math.PI/180, dx = p.x-it.x, dy = p.y-it.y; return [dx*Math.cos(a) - dy*Math.sin(a), dx*Math.sin(a) + dy*Math.cos(a)]; }
// a prong can't sit on top of another: keep it at least about a prong's width from its neighbors
function freeIndex(it, want, skip){
  const s = byId(it.sid), P = outline(s), N = P.length, gapPts = Math.max(3, Math.round(N * prongMM(s, cfgOf(it))*1.6 / perim(P)));
  const near = i => it.pr.some((q,j)=> j!==skip && Math.min((i-q+N)%N, (q-i+N)%N) < gapPts);
  if (!near(want)) return want;
  for (let d=1; d<N/2; d++){ for (const i of [(want+d)%N, (want-d+N)%N]) if (!near(i)) return i; }
  return want;
}
const perim = P=> P.reduce((a,p,i)=>a + Math.hypot(p[0]-P[(i+1)%P.length][0], p[1]-P[(i+1)%P.length][1]), 0);
function edgeIndex(it, e){
  const p = toMM(e), a = -it.r*Math.PI/180, dx = p.x-it.x, dy = p.y-it.y;
  const lx = dx*Math.cos(a) - dy*Math.sin(a), ly = dx*Math.sin(a) + dy*Math.cos(a), P = outline(byId(it.sid));
  let bi = 0, bd = 1e9; P.forEach((q,i)=>{ const d = (q[0]-lx)**2 + (q[1]-ly)**2; if (d < bd){ bd = d; bi = i; } });
  return bi;
}
$('detMatch').addEventListener('click',()=>{ const it = state.items.find(i=>i.k===sel); if (!it) return; pushUndo(); delete it.st; render(); });
$('zoom').addEventListener('input',()=>{
  // zoom toward the selected stone, or the bottom of the chain on the necklace, so the thing you're looking at stays in view
  const it = state.items.find(i=>i.k===sel), f = +$('zoom').value / state.zoom;
  const tx = it ? it.x : state.set==='neck' ? 0 : state.cx, ty = it ? it.y : state.set==='neck' ? chainDepth() : state.cy;
  const k = Math.min(1, Math.max(0, 1 - f));  // the more you zoom in, the closer the view moves to the target
  state.cx += (tx - state.cx) * k * 1.6; state.cy += (ty - state.cy) * k * 1.6;
  state.zoom = +$('zoom').value; viewFast(); clearTimeout(zoomR); zoomR = setTimeout(render, 160);
});
let zoomR = 0;
function zoomAt(f, mx, my){ // zoom by f, keeping the point under the cursor still
  const nz = Math.max(6, Math.min(600, state.zoom*f)), k = nz/state.zoom;
  if (mx!==undefined){ state.cx = mx - (mx-state.cx)*k; state.cy = my - (my-state.cy)*k; }
  state.zoom = nz; $('zoom').value = Math.round(nz); viewFast(); clearTimeout(zoomR); zoomR = setTimeout(render, 160);
}
$('snap').addEventListener('change',()=>{ state.snap=$('snap').checked; save(); });
$('showGrid').addEventListener('change',()=>{ state.grid=$('showGrid').checked; drawGrid(); save(); });
// bezels need the stone image loaded first
if (document.readyState === 'complete') setTimeout(()=>render(), 0); else addEventListener('load', ()=>render());
// stones in the design load now; the rest load once the Studio is on screen (below)
state.items.forEach(i=>{ const s = STONES.find(x=>x.id===i.sid); if (s) img(s).addEventListener('load', ()=>{ outlines.delete(s.id); render(); }); });

/* ---------- saved layouts (this browser only) ---------- */
const LS = 'gem-dunbar-layouts';
const getSaved = ()=>{ try{ return JSON.parse(localStorage.getItem(LS)) || []; }catch(e){ return []; } };
function fillSaved(){ const L = getSaved(); $('loadLay').disabled = !L.length; $('loadLay').innerHTML = (L.length ? '<option value="">Choose a saved design</option>' : '<option value="">No saved designs yet</option>') + L.map((l,i)=>`<option value="${i}">${esc(l.name)}</option>`).join(''); }
$('saveLay').onclick = ()=>{
  if (!state.items.length){ $('sumDetail').textContent='Add a stone first'; return; }
  const list = getSaved(), name = `${{tray:'Stones only',ring:'Ring',neck:'Necklace',wrist:'Bracelet',ear:'Earrings'}[state.set] || 'Layout'}, ${state.items.length} stone${state.items.length===1?'':'s'}, ${new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}`;
  state.snap = snapOf(); list.unshift({name, state:JSON.parse(JSON.stringify(state))});
  try{ localStorage.setItem(LS, JSON.stringify(list.slice(0,20))); $('sumDetail').textContent='Layout saved in this browser'; }catch(e){ $('sumDetail').textContent='Couldn’t save in this browser'; }
  fillSaved();
};
$('loadLay').onchange = ()=>{ const l = getSaved()[+$('loadLay').value]; if (!l) return; pushUndo(); load(l.state); $('loadLay').value=''; closeMore(); };

/* ---------- picture ---------- */
const toData = src => fetch(src).then(r=>r.blob()).then(b=>new Promise(ok=>{ const f=new FileReader(); f.onload=()=>ok(f.result); f.readAsDataURL(b); }));
$('saveImg').onclick = async ()=>{
  if (!state.items.length){ $('sumDetail').textContent = 'Place a stone first'; return; }
  sel = null; pEdit = false; pSel = -1; render();
  try{
    const clone = svg.cloneNode(true), r = board.getBoundingClientRect(), W = Math.round(r.width*2), H = Math.round(r.height*2);
    clone.setAttribute('width', W); clone.setAttribute('height', H); clone.setAttribute('viewBox', visVB().join(' ')); clone.style.transform = '';
    const st = getComputedStyle(svg); [0,1,2,3].forEach(i=>clone.style.setProperty('--m'+i, st.getPropertyValue('--m'+i)));
    // page-only marks (selection outline, prong handles) rely on the page's CSS: drop them from the picture
    clone.querySelectorAll('.ring, .ph, [stroke-dasharray], .glint, #guides').forEach(e=>e.remove());
    // inline every picture so the export carries them
    for (const im of clone.querySelectorAll('image')){ const h = im.getAttribute('href'); if (!h.startsWith('data:')) im.setAttribute('href', await toData(h)); }
    // CSS variables don't survive outside the page: write the metal colors in
    let xml = new XMLSerializer().serializeToString(clone);
    [0,1,2,3].forEach(i=>{ xml = xml.split(`var(--m${i})`).join(METALS[state.metal][i]); });
    { const [a,c] = skinAt(Math.max(0,Math.min(9,+state.skin))); xml = xml.split('var(--s0)').join(a).split('var(--s1)').join(c).split('var(--sl)').join(state.skin < 3.5 ? 'rgba(0,0,0,.35)' : '#B98568'); }
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); await im.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.fillStyle = SETS[state.set].bg; x.fillRect(0,0,W,H); x.drawImage(im,0,0,W,H);
    // brand tag: an orange block in the bottom-left corner, rounded on its top-right corner
    const th = Math.round(Math.min(W,H)*.075), fs = Math.round(th*.42);
    x.font = `${fs}px Marcellus, serif`; const tw = Math.round(x.measureText('THE GEM DUNBAR').width + th*.9), rr = th*.45;
    x.fillStyle = '#F2A097'; x.beginPath(); x.moveTo(0, H-th); x.lineTo(tw-rr, H-th); x.arcTo(tw, H-th, tw, H-th+rr, rr); x.lineTo(tw, H); x.lineTo(0, H); x.closePath(); x.fill();
    x.fillStyle = '#2B1F1B'; x.textBaseline = 'middle'; x.fillText('THE GEM DUNBAR', th*.45, H - th/2);
    const blob = await new Promise(ok=>c.toBlob(ok,'image/jpeg',.92));
    download(blob, 'gem-dunbar-layout.jpg');
  }catch(e){ $('sumDetail').textContent='Couldn’t save the picture'; }
};

/* ---------- keep work through reloads (this browser only) ---------- */
const CUR = 'gem-dunbar-studio-current';
let saveT = null;
function save(){ clearTimeout(saveT); saveT = setTimeout(()=>{ state.snap = snapOf(); try{ localStorage.setItem(CUR, JSON.stringify({state, uid})); }catch(e){} }, 250); }
function load(s){
  state = {...state, ...s, st:{n:'auto', wt:'std', tip:'round', rim:'std', half:false, ...(s.st||{})}};
  revive(s.snap); state.snap = s.snap || {};
  state.items = (state.items||[]).filter(i=>byId(i.sid));
  if (!SETS[state.set]) state.set = 'tray';
  uid = Math.max(uid, ...state.items.map(i=>i.k+1), 1);
  document.getElementById({tray:'s-tray',ring:'s-ring',neck:'s-neck',wrist:'s-wrist',ear:'s-ear'}[state.set]).checked = true;
  $('wristSize').value = String(state.wrist ?? 6.25); $('braceLen').value = String(state.brace ?? 7);
  document.getElementById({yellow:'mt-y',white:'mt-w',rose:'mt-r',silver:'mt-s'}[state.metal] || 'mt-y').checked = true;
  document.getElementById({loose:'h-loose',prong:'h-prong',bezel:'h-bezel'}[state.hold] || 'h-prong').checked = true;
  $('zoom').value = state.zoom; $('snap').checked = state.snap; $('showGrid').checked = state.grid;
  $('ringSize').value = String(state.ringSize ?? 6.5); $('fingerSel').value = state.finger || 'ring'; $('bandW').value = String(state.band ?? 2); state.ringSel = state.ringSel || 0; ringsUI();
  $('chainStyle').value = state.chain || 'cable'; $('chainW').value = String(state.chainW ?? 1.5); $('neckLen').value = String(state.neckLen ?? 18); state.cx = state.cx || 0; state.cy = state.cy ?? (SETS[state.set]||{}).cy ?? 0; ringUI();
  sel = null; state.skin = state.skin ?? 7; applySkin(); applyMetal(); view(); render();
}
function start(d){
  if (d && d.state){ if (d.uid) uid = Math.max(uid, +d.uid || 1); load(d.state); } else { applySkin(); applyMetal(); view(); render(); }
  // a link like ?stone=13 (from a product page) or #stone-13 starts with that stone placed
  const sp = stoneParam(), s = sp && byId(sp);
  if (s && !state.items.some(i=>i.sid===s.id)) add(s);
  else if (sp && !s) $('sumDetail').textContent = 'That stone isn’t in the shop right now';
  // a shared design link (#d=...) opens that exact layout
  openFromHash();
}
// a design link (#d=...) or a jeweler sheet link (#js=...); also when the page is already open and only the link's end changes
function openFromHash(){
  const dm = /^#(d|js)=([zj][\w-]+)$/.exec(location.hash); if (!dm) return;
  unpack(dm[2]).then(d=>{ revive(d.snap); d.items = (d.items||[]).filter(i=>byId(i.sid)).map((i,n)=>({...i, k:n+1}));
    if (dm[1] === 'js'){ jsPhotos = []; sheetCache = null; }
    load({...state, ...d}); if (dm[1] === 'js') openJewelerView(); }).catch(()=>{ $('sumDetail').textContent = 'That design link didn’t open'; });
}
addEventListener('hashchange', openFromHash);
/* ---------- share a design: a link that rebuilds this exact layout, plus a spec a jeweler can quote from ---------- */
const SHARE_BASE = location.origin + location.pathname + '#d=';
const b64u = bytes=>{ let s=''; bytes.forEach(c=>s+=String.fromCharCode(c)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
const unb64u = t=> Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
async function pack(obj){
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  try { const cs = new CompressionStream('deflate-raw'), out = new Response(new Blob([raw]).stream().pipeThrough(cs)); return 'z' + b64u(new Uint8Array(await out.arrayBuffer())); }
  catch(e){ return 'j' + b64u(raw); }
}
async function unpack(t){
  const bytes = unb64u(t.slice(1));
  if (t[0]==='z'){ const ds = new DecompressionStream('deflate-raw'); return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).text()); }
  return JSON.parse(new TextDecoder().decode(bytes));
}
const KEEP = ['set','metal','hold','st','ringSize','finger','band','rings','ringSel','chain','chainW','neckLen','wrist','brace','bChain','bW','skin','zoom','cx','cy','sheet'];
function designOf(){
  const d = {}; KEEP.forEach(k=>d[k]=state[k]); d.snap = snapOf();
  d.items = state.items.filter(i=>{ const s = byId(i.sid); return s && !s.own; }).map(({sid,x,y,r,st,pr,hang,ring})=>({sid,x,y,r,...(st?{st}:{}),...(pr?{pr}:{}),...(hang?{hang}:{}),...(ring?{ring}:{})}));
  return d;
}
const fr = v=> String(v).replace('.25','¼').replace('.75','¾').replace('.5','½');
function specText(){
  const M = {yellow:'14k yellow gold', white:'14k white gold', rose:'14k rose gold', silver:'sterling silver'}, its = state.items.map(i=>({i, s:byId(i.sid)})).filter(o=>o.s);
  const CH = {cable:'cable', box:'box', rope:'rope', snake:'snake', figaro:'figaro', paperclip:'paperclip'};
  const FN = ({index:'index',middle:'middle',ring:'ring',pinky:'little'})[state.finger||'ring'];
  const FNm = {index:'index',middle:'middle',ring:'ring',pinky:'little'};
  const piece = spread() ? `${rings().length} rings on different fingers (${rings().map((r,i)=>`ring ${i+1}: ${FNm[fingerOf(r)]} finger, US size ${sizeOf(r)}, ${r.band} mm band`).join('; ')})`
    : stacked() ? `Ring stack of ${rings().length}, US size ${sizeOf(rings()[0])}, for the ${FNm[fingerOf(rings()[0])]} finger (${rings().map((r,i)=>`ring ${i+1}: ${r.band} mm band`).join('; ')})`
    : state.set==='ring' ? `Ring, US size ${state.ringSize}, ${state.band} mm band, for the ${FN} finger`
    : state.set==='neck' ? `Necklace, ${state.neckLen}" ${CH[state.chain]} chain, ${state.chainW} mm`
    : state.set==='wrist' ? `Bracelet, ${fr(state.brace)}" ${CH[state.bChain]} chain, ${state.bW} mm (for a ${fr(state.wrist)}" wrist)`
    : state.set==='ear' ? 'Earrings' : 'Loose stones, laid out together';
  const L = ['THE GEM DUNBAR · DESIGN SPEC', '', `Piece: ${piece}`, `Metal: ${M[state.metal]}`, '', `Stones (${its.length}):`];
  const groups = []; its.forEach(o=>{ const key = o.s.id + JSON.stringify(cfgOf(o.i)) + (o.i.pr ? 'p' : '') + (stacked() ? 'r'+ringOf(o.i) : ''); const g = groups.find(g=>g.key===key); if (g) g.n++; else groups.push({key, ...o, n:1}); });
  groups.forEach(({i,s,n:cnt},n)=>{
    const c = cfgOf(i); let how;
    if (c.hold==='prong'){ const P = outline(s), cnt = i.pr ? i.pr.length : prongSpots(P, edgeInfo(P), c.n).length; how = `${cnt} ${c.tip==='claw'?'claw':'round'} prongs, ${prongMM(s,c)} mm${i.pr?', placed by hand (see layout)':''}`; }
    else how = c.hold==='bezel' ? `${c.half?'half':'full'} bezel, ${rimMM(s,c)} mm rim` : 'loose';
    L.push(`${n+1}. ${stacked() ? `Ring ${ringOf(i)+1}: ` : ''}${cnt>1 ? cnt + ' × ' : ''}${s.own ? s.name + ' (customer’s own stone, ' + (s.how||'measured') + ')' : s.label}, ${s.est?'about ':''}${s.L} × ${s.W} mm${s.ct ? ', ' + s.ct + ' ct' : ''}`);
    L.push(`   Setting: ${how}`);
    if (!s.own && s.url) L.push(`   ${location.origin}${s.url}`);
  });
  const uniq = [...new Set(its.filter(o=>!o.s.own).map(o=>o.s))], price = uniq.reduce((a,s)=>a+(s.price||0),0);
  L.push('', `Stones from The Gem Dunbar: ${fmtPrice(price)}`, 'Sizes marked “about” are estimates until the stone is measured.');
  const sh = state.sheet; if (sh && ((sh.picks||[]).length || sh.note)){ L.push('', 'What the customer would like:'); (sh.picks||[]).forEach(k=>SHEET_FOR_JEWELER[k] && L.push('- ' + SHEET_FOR_JEWELER[k])); if (sh.note) L.push(`"${String(sh.note).trim()}"`); }
  return L.join('\n');
}
async function openShare(){
  if (!state.items.length){ $('sumDetail').textContent = 'Place a stone first'; return; }
  $('shLink').value = 'Making link…'; $('shSpec').value = specText(); $('shMsg').textContent = '';
  $('shOwn').hidden = !state.items.some(i=>{ const s = byId(i.sid); return s && s.own; });
  $('shDlg').hidden = false; $('shX').focus();
  $('shLink').value = SHARE_BASE + await pack(designOf());
}
async function copy(text, what){
  try { await navigator.clipboard.writeText(text); $('shMsg').textContent = what + ' copied'; }
  catch(e){ $('shMsg').textContent = 'Press and hold to copy'; }
}
$('shareBtn').onclick = openShare;
// open this design on the try-on page, and bring every layout saved here along with it, so try-on can show them all
const TRY_BASE = (CFG.tryUrl || '/pages/try-it-on') + '#s=';
const designFrom = st=>{ const d = {}; KEEP.forEach(k=>d[k]=st[k]); d.hold = st.hold;
  d.items = (st.items||[]).filter(i=>{ const s = byId(i.sid); return s && !s.own; }).map(({sid,x,y,r,st:c,pr,ring})=>({sid,x,y,r,...(c?{st:c}:{}),...(pr?{pr}:{}),...(ring?{ring}:{})}));
  // rings on different fingers: try-on puts each one on its own finger, so send each ring's stones around its own center
  const keep = state; state = {...state, ...st};
  try{ if (spread()){ const FR = frames();
    d.parts = rings().map((r,i)=>({finger:fingerOf(r), size:sizeOf(r), band:r.band, items:d.items.filter(it=>Math.min(it.ring||0, rings().length-1)===i).map(it=>{ const [u,v] = toRing(i, it.x, it.y, FR); return {...it, x:+u.toFixed(2), y:+v.toFixed(2), r:(((it.r||0) - ringAt(i, FR).ang) % 360 + 360) % 360}; })})).filter(p=>p.items.length);
  } } finally { state = keep; }
  return d; };
$('tryBtn').onclick = ()=>{
  const saved = getSaved().map(l=>({name:l.name, d:designFrom(l.state)})).filter(l=>l.d.items.length);
  if (!state.items.length && !saved.length){ $('sumDetail').textContent = 'Place a stone first'; return; }
  const bundle = {cur: state.items.length ? designFrom(state) : null, saved};
  location.href = TRY_BASE + 'j' + b64u(new TextEncoder().encode(JSON.stringify(bundle)));
  const own = state.items.some(i=>{ const s = byId(i.sid); return s && s.own; });
  $('sumDetail').textContent = own ? 'Opening try-on. Your own stones stay here, so they won’t show there yet.'
    : `Opening try-on${saved.length ? ` with your ${saved.length} saved layout${saved.length>1?'s':''}` : ''}`;
};
$('shX').onclick = ()=>{ $('shDlg').hidden = true; $('saveDesign').focus(); };
$('shDlg').addEventListener('click', e=>{ if (e.target.id==='shDlg') $('shX').click(); });
$('shDlg').addEventListener('keydown', e=>{ if (e.key==='Escape'){ e.stopPropagation(); $('shX').click(); } });
$('shCopyL').onclick = ()=>{ $('shLink').select(); copy($('shLink').value, 'Link'); };
$('shCopyS').onclick = ()=>{ $('shSpec').select(); copy($('shSpec').value, 'Spec'); };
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
function keepOwn(){ try{ localStorage.setItem(OWN, JSON.stringify(STONES.filter(s=>s.own).map(({n,name,L,W,ct,src,how})=>({n,name,L,W,ct,src,how})))); return true; }catch(e){ return false; } }
function addOwnStone(o){
  const s = {n:o.n, id:String(o.n), name:o.name, label:o.name, L:+(+o.L).toFixed(1), W:+(+o.W).toFixed(1), ct:o.ct || '0', price:0, src:o.src, own:true, how:o.how};
  STONES.unshift(s); return s;
}
try{ (JSON.parse(localStorage.getItem(OWN)) || []).forEach(addOwnStone); }catch(e){}
$('ownAdd').onclick = ()=>{
  if (!own || !sized) return;
  const s = addOwnStone({ n:'u'+Date.now().toString(36), name:($('ownName').value.trim() || 'My stone').slice(0,40), L:sized.L, W:sized.W, ct: sized.ct ? String(sized.ct) : '0', src: (u=>u.startsWith('data:image/webp') ? u : own.cv.toDataURL('image/png'))(own.cv.toDataURL('image/webp', .92)), how: HOW[method] });
  const kept = keepOwn();
  filter = 'mine'; document.querySelectorAll('.gd-studio .filters button').forEach(x=>x.setAttribute('aria-pressed', x.dataset.f==='mine')); drawList();
  add(s); closeDlg();
  if (!kept) $('sumDetail').textContent = 'Added. This browser is full, so it won’t be kept after you leave.';
  own = null; photo = null; handles = null; sbox = null; poly = null; autoPoly = null; eView = null; eSel = -1; $('markWrap').hidden = true; $('editWrap').hidden = true; $('ownFile').value = ''; $('ownCv').getContext('2d').clearRect(0,0,240,180); $('ownMsg').textContent = 'A top-down photo works best.'; calcOwn();
};


/* ---------- light: a soft glint passes over the stones now and then; tilting a phone or moving the pointer moves the sheen ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// one quick pass of light every 30 seconds (and once when a stone is first placed); nothing redraws in between
function sweep(){
  const g = $('glint'); if (!g || calm || document.hidden || !state.items.length) return;
  const t0 = performance.now(), D = 900;
  const step = t=>{ const k = Math.min(1, (t-t0)/D), e = k<.5 ? 2*k*k : 1-Math.pow(-2*k+2, 2)/2, a = -1 + 2*e;
    g.setAttribute('x1', a.toFixed(3)); g.setAttribute('x2', (a+1).toFixed(3)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
setInterval(sweep, 30000);
var swept = false;
let sheenRaf = 0, sheenAt = 0, sx0 = -1, sy0 = -1;
function moveSheen(fx, fy){
  // the light holds still while you move the view or a stone, only follows a real change, and at most 30 times a second
  const t = performance.now();
  if (calm || sheenRaf || drag || pDrag || pts2.size || t - lastMove < 400 || t - sheenAt < 33) return;
  fx = Math.max(0, Math.min(1, fx)); fy = Math.max(0, Math.min(1, fy));
  if (Math.abs(fx - sx0) + Math.abs(fy - sy0) < .02) return;
  sheenAt = t; sx0 = fx; sy0 = fy;
  sheenRaf = requestAnimationFrame(()=>{ sheenRaf = 0; const g = $('sheen'); if (!g) return;
    g.setAttribute('cx', (.2 + .6*fx).toFixed(3)); g.setAttribute('cy', (.15 + .5*fy).toFixed(3)); });
}
board.addEventListener('pointermove', e=>{ const r = board.getBoundingClientRect(); moveSheen((e.clientX-r.left)/r.width, (e.clientY-r.top)/r.height); });
// phones that report their tilt without asking (most Android phones); iPhones keep the passing glint
addEventListener('deviceorientation', e=>{ if (e.gamma == null) return; moveSheen(.5 + e.gamma/60, .5 + (e.beta - 40)/80); });
function glintSVG(s, it){ const P = outline(s), w = s.L, h = s.W;
  return `<clipPath id="gc${it.k}"><path d="${pathOf(P)}"/></clipPath><g class="glint" clip-path="url(#gc${it.k})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill="url(#sheen)"/><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill="url(#glint)"/></g>`; }

/* ---------- a light snap: a stone settles into line with another stone (or the middle of the piece) only when it's
   within a few pixels, and lets go as soon as it's moved on. "Snap to grid" off turns it off too. ---------- */
const gGuide = el('g', {id:'guides'}, svg);
function align(it, x, y){
  gGuide.innerHTML = '';
  if (!state.snap) return {x, y, hit:''};
  const rx = x, ry = y; x = snap(x); y = snap(y);
  const th = 4 * vw / (board.getBoundingClientRect().width || 1);
  const others = state.items.filter(o=>o.k!==it.k), xs = others.map(o=>o.x), ys = others.map(o=>o.y);
  if (state.set !== 'tray'){ xs.push(0); }
  let bx = null, by = null;
  for (const v of xs) if (Math.abs(v-rx) < th && (bx===null || Math.abs(v-rx) < Math.abs(bx-rx))) bx = v;
  for (const v of ys) if (Math.abs(v-ry) < th && (by===null || Math.abs(v-ry) < Math.abs(by-ry))) by = v;
  const sw = vw/500, top = state.cy - vh, bot = state.cy + vh, lft = state.cx - vw, rgt = state.cx + vw;
  if (bx !== null){ x = bx; el('line', {x1:bx, y1:top, x2:bx, y2:bot, 'stroke-width':sw}, gGuide); }
  if (by !== null){ y = by; el('line', {x1:lft, y1:by, x2:rgt, y2:by, 'stroke-width':sw}, gGuide); }
  return {x, y, hit:(bx!==null?'x'+bx:'') + (by!==null?'y'+by:'')};
}
function settle(it, hit){
  // a tiny pulse and tap the moment it lines up, never while it stays lined up
  if (!hit || drag.hit === hit) { drag.hit = hit; return; }
  drag.hit = hit; navigator.vibrate?.(6);
  const g = gSt.querySelector(`[data-k="${it.k}"]`); if (!g || calm) return;
  g.classList.remove('settle'); void g.getBoundingClientRect(); g.classList.add('settle');
}

/* ---------- smooth changes: metal colors fade (CSS), and a new setting fades in ---------- */
function fadeStones(){ if (calm) return; gSt.classList.remove('swap'); void gSt.getBoundingClientRect(); gSt.classList.add('swap'); }
document.querySelectorAll('input[name=hold], input[name=pw], input[name=pt], input[name=bw], input[name=bh]').forEach(r=>r.addEventListener('change', fadeStones));

/* ---------- pairs well with: three stones in stock that suit the one selected ---------- */
const colors = new Map();
function colOf(s){
  if (colors.has(s.id)) return colors.get(s.id);
  if (!s.own && !s.trimmed) return null;
  const i = imgs.get(s.id); if (!i || !i.complete || !i.naturalWidth) return null;
  try{
    const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', {willReadFrequently:true});
    x.drawImage(i, 0, 0, 24, 24); const d = x.getImageData(0,0,24,24).data; let r=0, g=0, b=0, n=0;
    for (let k=0; k<d.length; k+=4){ if (d[k+3] < 200) continue; r+=d[k]; g+=d[k+1]; b+=d[k+2]; n++; }
    if (!n) return null; r/=n; g/=n; b/=n;
    const mx = Math.max(r,g,b), mn = Math.min(r,g,b), sat = mx ? (mx-mn)/mx : 0; let h = 0;
    if (mx > mn){ h = mx===r ? ((g-b)/(mx-mn)) % 6 : mx===g ? (b-r)/(mx-mn) + 2 : (r-g)/(mx-mn) + 4; h *= 60; if (h < 0) h += 360; }
    const o = {h, s:sat, l:(mx+mn)/510}; colors.set(s.id, o); return o;
  }catch(e){ return null; }
}
const hueGap = (a,b)=>{ const d = Math.abs(a-b) % 360; return Math.min(d, 360-d); };
function pairsFor(s){
  const placed = new Set(state.items.map(i=>i.sid)), c0 = colOf(s), out = [], used = new Set();
  const pool = STONES.filter(o=>!o.own && o.available && o.id!==s.id && !placed.has(o.id));
  const take = (o, why)=>{ if (o && !used.has(o.id)){ used.add(o.id); out.push({o, why}); } };
  const free = ()=> pool.filter(o=>!used.has(o.id));
  if (c0){
    const withC = ()=> free().map(o=>({o, c:colOf(o)})).filter(z=>z.c), plain = c0.s < .2;
    // same family: the closest color (for a colorless stone, the closest light and dark)
    take(withC().sort((a,b)=> plain ? (Math.abs(a.c.l-c0.l) + a.c.s) - (Math.abs(b.c.l-c0.l) + b.c.s)
      : (hueGap(a.c.h,c0.h) + Math.abs(a.c.s-c0.s)*60) - (hueGap(b.c.h,c0.h) + Math.abs(b.c.s-c0.s)*60))[0]?.o, 'Same family');
    // contrast: across the color wheel (for a colorless stone, the most colorful)
    take(withC().filter(z=>z.c.s > .2).sort((a,b)=> plain ? b.c.s-a.c.s : Math.abs(160-hueGap(a.c.h,c0.h)) - Math.abs(160-hueGap(b.c.h,c0.h)))[0]?.o, 'Contrast');
  }
  // same size: a twin in size and shape, for balance
  take(free().sort((a,b)=>(Math.abs(a.L-s.L)+Math.abs(a.W-s.W)+(a.shape===s.shape?0:2)) - (Math.abs(b.L-s.L)+Math.abs(b.W-s.W)+(b.shape===s.shape?0:2)))[0], 'Same size');
  return out.slice(0, 3);
}
function updatePairs(){
  const box = $('pairs'); if (!box) return;
  const it = selItem(), s = it && byId(it.sid), ps = s ? pairsFor(s) : [];
  if (!ps.length){ box.hidden = true; box.innerHTML = ''; return; }
  box.innerHTML = '<span class="pairsT">Pairs well</span>' + ps.map(({o, why})=>`<button type="button" data-id="${esc(o.id)}" aria-label="Add ${esc(o.name)}, ${why.toLowerCase()}">${thumbOf(o)}<span><b>${esc(o.name)}</b><i>${why} · ${fmtPrice(o.price)}</i></span></button>`).join('');
  box.hidden = false;
}
$('pairs').addEventListener('click', e=>{
  const b = e.target.closest('button[data-id]'); if (!b) return;
  const s = byId(b.dataset.id), it = selItem(), o = it && byId(it.sid); if (!s) return;
  add(s, it ? it.x + (o ? o.L/2 : 0) + s.L/2 + 1 : 0, it ? it.y : 0);
});

/* ---------- finish: a picture of the piece, a card for Instagram, and how to make it real ---------- */
const METAL_NAME = {yellow:'Yellow gold', white:'White gold', rose:'Rose gold', silver:'Silver'}, HOLD_NAME = {loose:'Loose stones', prong:'Prongs', bezel:'Bezel'};
const PIECE = {tray:'Layout', ring:'Ring', neck:'Necklace', wrist:'Bracelet', ear:'Earrings'};
const dropOpen = ()=> !CFG.dropOpens || isNaN(Date.parse(CFG.dropOpens)) || Date.now() >= Date.parse(CFG.dropOpens);
const dropDay = ()=> CFG.dropOpens ? new Date(CFG.dropOpens).toLocaleDateString('en-US', {month:'short', day:'numeric', timeZone:'America/Los_Angeles'}) : '';
const uniqStones = ()=> [...new Set(state.items.map(i=>byId(i.sid)).filter(Boolean))];
function finLine(){
  const u = uniqStones(), holds = new Set(state.items.map(i=>cfgOf(i).hold));
  const ct = u.reduce((a,s)=>a+(parseFloat(s.ct)||0),0);
  return [spread() ? `${rings().length} rings` : stacked() ? `Stack of ${rings().length}` : '', METAL_NAME[state.metal], holds.size > 1 ? 'Mixed settings' : HOLD_NAME[[...holds][0]], `${state.items.length} stone${state.items.length>1?'s':''}`, ct ? `${ct.toFixed(2)} ct` : ''].filter(Boolean).join(' · ');
}
// the board drawn large, cropped square around the stones, with a soft spotlight
// S: the picture's size in px; or with ppm, a drawing at that many px per mm (no wider than maxW, else shrunk to fit)
async function beauty(S, ppm, maxW){
  const keep = sel; sel = null; pEdit = false; pSel = -1; render();
  try{
    // a square around every stone, with room to breathe, wherever the board is zoomed or moved to
    let x0=1e9, y0=1e9, x1=-1e9, y1=-1e9;
    state.items.forEach(i=>{ const s = byId(i.sid); if (!s) return; const rr = Math.hypot(s.L, s.W)/2 + 1; x0=Math.min(x0,i.x-rr); x1=Math.max(x1,i.x+rr); y0=Math.min(y0,i.y-rr); y1=Math.max(y1,i.y+rr); });
    const side = Math.max((x1-x0)*1.3, (y1-y0)*1.3, 16), mx = (x0+x1)/2, my = (y0+y1)/2;
    if (ppm) S = Math.round(Math.min(side*ppm, maxW || 1e9));
    // draw the background (hand, chain) for that square, then put the board's own view back afterwards
    const keepV = [state.cx, state.cy, vw, vh]; state.cx = mx; state.cy = my; vw = vh = side; drawBack(); [state.cx, state.cy, vw, vh] = keepV;
    const W = S, H = S;
    const clone = svg.cloneNode(true); clone.setAttribute('width', W); clone.setAttribute('height', H); clone.setAttribute('viewBox', `${mx-side/2} ${my-side/2} ${side} ${side}`); clone.style.transform = ''; drawBack();
    clone.querySelectorAll('.ring, .ph, [stroke-dasharray], .glint, #grid, #guides').forEach(e=>e.remove());
    for (const im of clone.querySelectorAll('image')){ const h = im.getAttribute('href'); if (!h.startsWith('data:')) im.setAttribute('href', await toData(h)); }
    let xml = new XMLSerializer().serializeToString(clone);
    [0,1,2,3].forEach(i=>{ xml = xml.split(`var(--m${i})`).join(METALS[state.metal][i]); });
    { const [a,c] = skinAt(Math.max(0,Math.min(9,+state.skin))); xml = xml.split('var(--s0)').join(a).split('var(--s1)').join(c).split('var(--sl)').join(state.skin < 3.5 ? 'rgba(0,0,0,.35)' : '#B98568'); }
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); await im.decode();
    const full = document.createElement('canvas'); full.width = W; full.height = H; const fx = full.getContext('2d');
    fx.fillStyle = SETS[state.set].bg; fx.fillRect(0,0,W,H); fx.drawImage(im,0,0,W,H);
    const out = full, ox = fx;
    if (!ppm){
      const g = ox.createRadialGradient(S/2, S*.46, S*.22, S/2, S/2, S*.78);
      g.addColorStop(0, 'rgba(255,248,240,.06)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,12,10,.38)');
      ox.fillStyle = g; ox.fillRect(0, 0, S, S);
    }
    out.side = side;
    return out;
  } finally { sel = keep; render(); }
}
let finCv = null;
const finDlg = $('finDlg');
function closeFin(){ finDlg.hidden = true; $('finBtn').focus(); }
$('finBtn').onclick = async ()=>{
  if (!state.items.length){ $('sumDetail').textContent = 'Add a stone to the board first. Then Next steps gives you a spec to take to a jeweler.'; return; }
  closeMore(); finDlg.hidden = false; $('finMsg').textContent = ''; $('finImg').removeAttribute('src'); $('finLine').textContent = finLine();
  $('finT').textContent = 'Your ' + (PIECE[state.set] || 'piece').toLowerCase();
  bagState(); $('finX').focus();
  try{ finCv = await beauty(1080); $('finImg').src = finCv.toDataURL('image/jpeg', .9); }
  catch(e){ finCv = null; $('finMsg').textContent = 'Couldn’t draw the picture'; }
};
$('finX').onclick = closeFin;
finDlg.addEventListener('keydown', e=>{ if (e.key==='Escape') closeFin(); });
finDlg.addEventListener('click', e=>{ if (e.target===finDlg) closeFin(); });
// a story-sized card: the piece, what it's made of, and where it was made
function wrapText(x, text, maxW){ const words = text.split(' '), lines = []; let l = ''; for (const w of words){ const t = l ? l + ' ' + w : w; if (x.measureText(t).width > maxW && l){ lines.push(l); l = w; } else l = t; } if (l) lines.push(l); return lines; }
async function storyCard(){
  if (!finCv) finCv = await beauty(1080);
  try{ await Promise.all(['64px Gloock', '40px Marcellus'].map(f=>document.fonts.load(f))); }catch(e){}
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#F2A097'); bg.addColorStop(.55, '#F5CDBB'); bg.addColorStop(1, '#F6E9DD');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.fillStyle = '#2B1F1B'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '44px Marcellus, serif'; x.fillText('THE GEM DUNBAR', W/2, 190);
  const pad = 70, S = W - pad*2, top = 280, rad = 40;
  x.save(); x.beginPath(); x.roundRect ? x.roundRect(pad, top, S, S, rad) : x.rect(pad, top, S, S); x.clip(); x.drawImage(finCv, pad, top, S, S); x.restore();
  const names = uniqStones().map(s=>s.name), title = names.length > 3 ? names.slice(0,2).join(', ') + ` + ${names.length-2} more` : names.length > 1 ? names.slice(0,-1).join(', ') + ' & ' + names[names.length-1] : (names[0] || 'My stones');
  x.font = '72px Gloock, Georgia, serif'; let y = top + S + 130;
  for (const line of wrapText(x, title, W - 160).slice(0, 2)){ x.fillText(line, W/2, y); y += 86; }
  x.font = '38px Marcellus, serif'; x.fillStyle = '#5B4840'; x.fillText(finLine(), W/2, y + 10);
  x.font = '34px Marcellus, serif'; x.fillStyle = '#2B1F1B'; x.fillText('Laid out at ' + location.host.replace(/^www\./, ''), W/2, H - 120);
  return c;
}
$('finIg').onclick = async ()=>{
  $('finMsg').textContent = 'Making your card…';
  try{
    const c = await storyCard(), blob = await new Promise(ok=>c.toBlob(ok, 'image/jpeg', .92));
    const file = new File([blob], 'gem-dunbar-design.jpg', {type:'image/jpeg'});
    if (navigator.canShare && navigator.canShare({files:[file]})){
      try{ await navigator.share({files:[file]}); $('finMsg').textContent = ''; return; }catch(e){ if (e.name === 'AbortError'){ $('finMsg').textContent = ''; return; } }
    }
    download(blob, 'gem-dunbar-design.jpg'); $('finMsg').textContent = 'Saved. Post it to your story from your photos.';
  }catch(e){ $('finMsg').textContent = 'Couldn’t make the card'; }
};
// make it real, step 1: the stones into the bag
function bagPlan(){
  const shop = uniqStones().filter(s=>!s.own), open = dropOpen();
  return { ok: shop.filter(s=>s.available && s.vid && (s.from!=='drop' || open)), sold: shop.filter(s=>!s.available), wait: shop.filter(s=>s.available && s.from==='drop' && !open), mine: uniqStones().filter(s=>s.own) };
}
function bagState(){
  const p = bagPlan(), b = $('finBag'), notes = [];
  const and = a => a.length > 1 ? a.slice(0,-1).join(', ') + ' and ' + a[a.length-1] : a[0];
  if (p.wait.length) notes.push(`${and(p.wait.map(s=>s.name))} ${p.wait.length>1?'go':'goes'} on sale ${dropDay()}.`);
  if (p.sold.length) notes.push(`${and(p.sold.map(s=>s.name))} ${p.sold.length>1?'have':'has'} sold.`);
  if (p.mine.length) notes.push(`Bring your own stone${p.mine.length>1?'s':''} to the jeweler.`);
  $('finBagNote').textContent = notes.join(' ');
  b.hidden = !p.ok.length; b.disabled = false; b.textContent = `Add ${p.ok.length > 1 ? p.ok.length + ' stones' : 'the stone'} to bag`;
}
$('finBag').onclick = async ()=>{
  const b = $('finBag'), p = bagPlan(); if (!p.ok.length) return; b.disabled = true; b.textContent = 'Adding…';
  try{
    const cart = await (await fetch('/cart.js', {headers:{Accept:'application/json'}})).json();
    const have = new Set((cart.items||[]).map(i=>i.variant_id)), need = p.ok.filter(s=>!have.has(+s.vid));
    if (need.length){
      const r = await fetch(CFG.cartAdd || '/cart/add.js', {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body: JSON.stringify({items: need.map(s=>({id:+s.vid, quantity:1}))})});
      if (!r.ok) throw new Error('add');
    }
    b.textContent = 'In your bag'; $('finMsg').innerHTML = `<a href="${esc(CFG.cartUrl || '/cart')}">View your bag</a>`;
  }catch(e){ b.disabled = false; b.textContent = 'Try again'; $('finMsg').textContent = 'Couldn’t add them. One may have just sold.'; }
};
// step 2: a jeweler near them
$('finZip').addEventListener('submit', e=>{
  e.preventDefault(); const z = $('finZipIn').value.trim();
  if (!/^\d{5}$/.test(z)){ $('finMsg').textContent = 'Zip codes are five numbers, like 92103.'; $('finZipIn').focus(); return; }
  try { localStorage.setItem('gem-dunbar-zip', z); } catch(_){}
  showJewelers(z);
});
// jewelers near the shopper, right here in Next steps (the jeweler list loads the first time it's needed)
let jwLoad = null;
const loadJewelers = ()=> jwLoad || (jwLoad = new Promise((ok, no)=>{
  if (window.GDJewelers) return ok();
  const sc = document.createElement('script'); sc.src = CFG.jewelersJs || ''; sc.onload = ()=> window.GDJewelers ? ok() : no(); sc.onerror = no; document.head.appendChild(sc);
}));
async function showJewelers(z){
  const box = $('finJw'); box.innerHTML = '<p class="jwHead">Finding jewelers…</p>';
  try { await loadJewelers(); } catch(_){ jwLoad = null; box.innerHTML = `<p class="jwHead">Couldn’t load the jeweler list. <a href="${esc(CFG.jewelerUrl || '/pages/find-a-jeweler')}?zip=${z}">Open Find a Jeweler</a></p>`; return; }
  const r = window.GDJewelers.near(z, !!CFG.showUnconfirmed);
  if (!r){ box.innerHTML = ''; $('finMsg').textContent = 'We don’t know that zip code. Check it and try again.'; return; }
  if (!r.picks.length){ box.innerHTML = `<p class="jwHead">We’re still signing up jewelers near you. <a href="${esc(CFG.jewelerUrl || '/pages/find-a-jeweler')}?zip=${z}" target="_blank" rel="noopener">See Find a Jeweler</a></p>`; return; }
  const far = !r.within, items = r.picks.slice(0, 5);
  box.innerHTML = `<p class="jwHead">${far ? 'No jeweler within 50 miles yet, so here are the closest. Ask if they’ll work with you by mail.' : `${r.within} jeweler${r.within===1?'':'s'} within 50 miles of ${z}, closest first.`}</p>`
    + items.map(j=>`<div class="jwCard"><h4>${esc(j.name)}</h4><p>${esc(j.area)} · ${j.miles < 5 ? 'under 5 miles' : 'about ' + Math.round(j.miles) + ' miles'}</p><p>${esc(j.does)}</p>`
      + (j.own ? '<span class="jwTag">WORKS WITH STONES YOU BRING</span>' : '') + (j.pending ? '<span class="jwTag">NOT CONFIRMED YET</span>' : '')
      + `<div class="jwLinks">${j.phone ? `<a href="tel:${esc(String(j.phone).replace(/[^\d+]/g,''))}">Call ${esc(j.phone)}</a>` : ''}${j.email ? `<a href="mailto:${esc(j.email)}">${esc(j.email)}</a>` : ''}${j.site ? `<a href="${esc(j.site)}" target="_blank" rel="noopener">${esc(j.siteLabel || 'Website')}</a>` : ''}</div>`
      + `<button type="button" class="jwPick" data-jw="${esc(j.name)}" aria-pressed="false">Send my sheet here</button></div>`).join('')
    + (r.within > items.length ? `<p class="jwHead"><a href="${esc(CFG.jewelerUrl || '/pages/find-a-jeweler')}?zip=${z}" target="_blank" rel="noopener">See all ${r.within}</a></p>` : '');
  $('finMsg').textContent = '';
  jwShown = items; markPick();
  track('studio_jeweler_search', {within: r.within});
}
// the jeweler the shopper picked: the sheet's Send button writes to them
let jwShown = [], jwPicked = (()=>{ try{ return JSON.parse(localStorage.getItem('gem-dunbar-jeweler')) || null; }catch(_){ return null; } })();
function markPick(){
  $('finJw').querySelectorAll('.jwPick').forEach(b=>{ const on = !!jwPicked && b.dataset.jw === jwPicked.name; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '✓ Sending my sheet here' : 'Send my sheet here'; b.closest('.jwCard').classList.toggle('picked', on); });
  const t = jwPicked ? `Sending to <b>${esc(jwPicked.name)}</b>${jwPicked.email ? '' : ' (no email listed, so you’ll pick how to send it)'} · <button type="button" class="jwClear" id="jwClear">Change</button>` : '';
  $('jwTo').innerHTML = t; $('jwTo').hidden = !jwPicked; $('jsTo').innerHTML = t ? t.replace('id="jwClear"', 'id="jwClear2"') : ''; $('jsTo').hidden = !jwPicked;
  $('jsSend').textContent = jwPicked && jwPicked.email ? 'Email it to ' + jwPicked.name : 'Send to my jeweler';
}
$('finJw').addEventListener('click', e=>{
  const b = e.target.closest('.jwPick'); if (!b) return;
  const j = jwShown.find(x=>x.name === b.dataset.jw); if (!j) return;
  jwPicked = jwPicked && jwPicked.name === j.name ? null : {name:j.name, email:j.email || '', phone:j.phone || '', area:j.area || ''};
  try{ jwPicked ? localStorage.setItem('gem-dunbar-jeweler', JSON.stringify(jwPicked)) : localStorage.removeItem('gem-dunbar-jeweler'); }catch(_){}
  markPick(); track('studio_jeweler_picked', {has_email: !!(jwPicked && jwPicked.email)});
});
document.addEventListener('click', e=>{ if (e.target.id === 'jwClear' || e.target.id === 'jwClear2'){ jwPicked = null; try{ localStorage.removeItem('gem-dunbar-jeweler'); }catch(_){} markPick(); if (e.target.id === 'jwClear2'){ closeSheet(); } $('finZipIn').focus(); } });
markPick();
try { const z0 = localStorage.getItem('gem-dunbar-zip'); if (z0) $('finZipIn').value = z0; } catch(_){}
// step 3: the design, to show the jeweler
/* ---------- the jeweler sheet: one PDF with the design, a true-size drawing, every stone, and what the customer wants ---------- */
const SHEET_PICKS = {reset:'Reset into a piece I own', metal:'Use my own gold or metal', band:'Band details', chain:'A different chain', halo:'Add a halo', engrave:'Engraving', other:'Something else'};
const SHEET_FOR_JEWELER = {reset:'Reset the stones into a piece the customer already owns (they’ll bring it)', metal:'Customer has gold or metal to melt down: please advise on credit toward the piece',
  band:'Band details beyond what’s drawn (see notes and photos)', chain:'A different chain from the one drawn (see notes and photos)', halo:'Add a halo', engrave:'Engraving (see notes)', other:'Other changes (see notes and photos)'};
const SHEET_HINT = {reset:'Bring the piece with you. Your jeweler will check that your stones fit its setting.',
  metal:'Bring your gold or metal with you. Ask your jeweler whether they can melt it down and how much credit it’s worth toward the piece.'};
const sheet = ()=> (state.sheet = state.sheet && Array.isArray(state.sheet.picks) ? state.sheet : {picks:[], note:''});
let jsPhotos = [], sheetCache = null, sheetPrep = 0, pdfBusy = false;
const jsDlg = $('jsDlg');
function sheetUI(){
  const sh = sheet();
  $('jsChips').querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed', String(sh.picks.includes(b.dataset.k))));
  const hints = sh.picks.filter(k=>SHEET_HINT[k]).map(k=>SHEET_HINT[k]);
  $('jsHint').hidden = !hints.length; $('jsHint').textContent = hints.join(' ');
  if (document.activeElement !== $('jsTxt')) $('jsTxt').value = sh.note || '';
  $('jsThumbs').innerHTML = jsPhotos.map((p,i)=>`<div class="jsThumb"><img src="${p.url}" alt="Inspiration photo ${i+1}"><button type="button" data-rm="${i}" aria-label="Remove photo ${i+1}">×</button></div>`).join('');
  document.querySelector('.gd-studio .jsAdd').hidden = jsPhotos.length >= 4;
  $('jsThumbs').querySelectorAll('img').forEach((im,i)=>{ if (jsPhotos[i] && jsPhotos[i].cloud && !jsPhotos[i].im) im.removeAttribute('crossorigin'); });
}
// the PDF is made ahead of time, so Send can open the phone's share sheet straight away
function staleSheet(){ sheetCache = null; clearTimeout(sheetPrep); sheetPrep = setTimeout(()=>{ if (!jsDlg.hidden) buildSheet().then(r=>{ sheetCache = r; }).catch(()=>{}); }, 700); }
$('finSheet').onclick = async ()=>{ finDlg.hidden = true; jsDlg.hidden = false; $('jsMsg').textContent = ''; sheetUI(); $('jsX').focus(); await restorePhotos(); await loadSheetPhotos(); sheetUI(); staleSheet(); };
function closeSheet(){ jsDlg.hidden = true; finDlg.hidden = false; $('finSheet').focus(); }
$('jsX').onclick = closeSheet;
jsDlg.addEventListener('click', e=>{ if (e.target === jsDlg) closeSheet(); });
jsDlg.addEventListener('keydown', e=>{ if (e.key === 'Escape'){ e.stopPropagation(); closeSheet(); } });
$('jsChips').addEventListener('click', e=>{ const b = e.target.closest('[data-k]'); if (!b) return; const sh = sheet(), k = b.dataset.k; sh.picks = sh.picks.includes(k) ? sh.picks.filter(x=>x!==k) : [...sh.picks, k]; sheetUI(); save(); staleSheet(); });
$('jsTxt').addEventListener('input', ()=>{ sheet().note = $('jsTxt').value.slice(0, 800); save(); staleSheet(); });
$('jsFile').addEventListener('change', async ()=>{
  for (const f of [...$('jsFile').files]){
    if (jsPhotos.length >= 4) break; if (!/^image\//.test(f.type)) continue;
    const url = URL.createObjectURL(f), im = new Image(); im.src = url;
    try{ await im.decode(); jsPhotos.push({url, im}); } catch(e){ URL.revokeObjectURL(url); $('jsMsg').textContent = 'That photo couldn’t be opened. Try a JPG or PNG.'; }
  }
  $('jsFile').value = ''; sheetUI(); staleSheet(); storePhotos();
});
$('jsThumbs').addEventListener('click', e=>{ const b = e.target.closest('[data-rm]'); if (!b) return; const [p] = jsPhotos.splice(+b.dataset.rm, 1); if (!p.cloud && !p.local) URL.revokeObjectURL(p.url); keepPhotoLinks(); sheetUI(); staleSheet(); storePhotos(); $('jsFile').focus(); });
/* ---------- inspiration photos online: uploaded when a sheet is sent to a jeweler, so the sheet's link can show them ---------- */
const CLOUD = {name:'b5qz7gnd', presets:['Jeweler Sheets', 'Jeweler-sheets', 'jeweler-sheets']};
function keepPhotoLinks(){ const sh = sheet(), on = jsPhotos.filter(p=>p.cloud).map(p=>p.cloud); if (on.length) sh.photos = on; else delete sh.photos; save(); }
// photos already online (from a saved design or a sheet link) come back into the sheet
async function loadSheetPhotos(){
  const want = (sheet().photos || []).filter(u=>/^https:\/\/res\.cloudinary\.com\//.test(u) && !jsPhotos.some(p=>p.cloud===u)).slice(0, 4 - jsPhotos.length);
  for (const url of want){
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url;
    try{ await im.decode(); jsPhotos.push({url, im, cloud:url}); }
    catch(e){ jsPhotos.push({url, im:null, cloud:url}); }   // still shown on the sheet page and as a link, just not drawn into the PDF
  }
}
async function shrinkPhoto(im){
  const k = Math.min(1, 1600/Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height)), c = document.createElement('canvas');
  c.width = Math.round((im.naturalWidth || im.width)*k); c.height = Math.round((im.naturalHeight || im.height)*k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return new Promise(r=>c.toBlob(r, 'image/jpeg', .8));
}
let goodPreset = null, uploadErr = '', sendAnyway = false;
async function uploadPhotos(){
  const todo = jsPhotos.filter(p=>!p.cloud); if (!todo.length) return true;
  let ok = true;
  for (const p of todo){
    const blob = await shrinkPhoto(p.im); let done = false;
    for (const preset of goodPreset ? [goodPreset] : CLOUD.presets){
      const f = new FormData(); f.append('file', blob, 'inspiration.jpg'); f.append('upload_preset', preset);
      try{ const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD.name}/image/upload`, {method:'POST', body:f}); const j = await r.json().catch(()=>({}));
        if (r.ok && j.secure_url){ p.cloud = j.secure_url; goodPreset = preset; done = true; break; }
        uploadErr = (j.error && j.error.message) || ('upload refused (' + r.status + ')'); } catch(e){ uploadErr = 'no connection to the photo service'; }
    }
    if (!done) ok = false;
  }
  keepPhotoLinks(); sheetCache = null; storePhotos(); return ok;
}
/* the shopper's photos also stay on their own device (shrunk), so a PDF they download later always has the real pictures */
const idb = ()=> new Promise((ok, no)=>{ const r = indexedDB.open('gem-dunbar', 1); r.onupgradeneeded = ()=> r.result.createObjectStore('kv'); r.onsuccess = ()=> ok(r.result); r.onerror = ()=> no(r.error); });
async function idbSet(k, v){ try{ const d = await idb(); await new Promise(ok=>{ const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = ok; }); } catch(e){} }
async function idbGet(k){ try{ const d = await idb(); return await new Promise(ok=>{ const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = ()=> ok(q.result); q.onerror = ()=> ok(null); }); } catch(e){ return null; } }
async function storePhotos(){
  const out = [];
  for (const p of jsPhotos){ if (!p.im) continue; if (!p.local){ const b = await shrinkPhoto(p.im); p.local = b; } out.push({blob: p.local, cloud: p.cloud || ''}); }
  idbSet('sheet-photos', out);
}
async function restorePhotos(){
  if (jsPhotos.some(p=>!p.cloud || p.im)) return;   // this session's photos are already here
  const saved = await idbGet('sheet-photos'); if (!Array.isArray(saved)) return;
  for (const s of saved.slice(0, 4)){
    if (!(s.blob instanceof Blob)) continue;
    const url = URL.createObjectURL(s.blob), im = new Image(); im.src = url;
    try{ await im.decode(); const had = s.cloud ? jsPhotos.findIndex(p=>p.cloud === s.cloud) : -1;
      if (had >= 0) jsPhotos[had] = {url, im, cloud:s.cloud, local:s.blob}; else jsPhotos.push({url, im, local:s.blob, ...(s.cloud ? {cloud:s.cloud} : {})}); } catch(e){ URL.revokeObjectURL(url); }
  }
}
const SHEET_BASE = location.origin + location.pathname + '#js=';
/* ---------- the jeweler's view: a sheet link opens the whole sheet here, with a PDF to download ---------- */
async function openJewelerView(){
  const jv = $('jvDlg'); jv.hidden = false; $('jvPages').innerHTML = '<p class="jsSub">Loading the sheet…</p>'; $('jvX').focus();
  try{
    await loadSheetPhotos(); const r = await buildSheet(); sheetCache = r;
    $('jvPages').innerHTML = ''; r.pages.forEach((c, i)=>{ const im = new Image(); im.src = c.toDataURL('image/jpeg', .85); im.alt = `Jeweler sheet, page ${i+1} of ${r.pages.length}`; $('jvPages').appendChild(im); });
    const ph = jsPhotos.filter(p=>p.cloud);
    if (ph.length){ const box = document.createElement('div'); box.className = 'jvPhotos';
      box.innerHTML = `<h3>Inspiration photos</h3><p class="jsSub">Tap a photo to open it full size.</p><div>${ph.map((p,i)=>`<a href="${esc(p.cloud)}" target="_blank" rel="noopener"><img src="${esc(p.cloud)}" alt="Inspiration photo ${i+1}"></a>`).join('')}</div>`;
      $('jvPages').appendChild(box); }
    track('studio_sheet_opened_by_jeweler', {pages: r.pages.length});
  } catch(e){ console.error(e); $('jvPages').innerHTML = '<p class="jsSub">This sheet didn’t load. Try opening the link again.</p>'; }
}
$('jvPdf').onclick = async ()=>{ try{ const {blob} = sheetCache || await buildSheet(); saveFile(blob, sheetName()); $('jvMsg').textContent = 'Saved. Look in your Downloads.'; } catch(e){ $('jvMsg').textContent = 'Couldn’t make the PDF. Please try again.'; } };
$('jvX').onclick = ()=>{ $('jvDlg').hidden = true; history.replaceState(null, '', location.pathname); };
$('jvDlg').addEventListener('keydown', e=>{ if (e.key === 'Escape'){ e.stopPropagation(); $('jvX').click(); } });

function sheetRows(){
  const groups = [];
  state.items.map(i=>({i, s:byId(i.sid)})).filter(o=>o.s).forEach(o=>{ const key = o.s.id + JSON.stringify(cfgOf(o.i)) + (o.i.pr ? 'p' : '') + (stacked() ? 'r'+ringOf(o.i) : ''); const g = groups.find(g=>g.key===key); if (g) g.n++; else groups.push({key, ...o, n:1}); });
  return groups.map(({i, s, n})=>{
    const c = cfgOf(i); let how;
    if (c.hold==='prong'){ const P = outline(s), k = i.pr ? i.pr.length : prongSpots(P, edgeInfo(P), c.n).length; how = `${k} ${c.tip==='claw'?'claw':'round'} prongs, ${prongMM(s,c)} mm${i.pr?', placed as drawn':''}`; }
    else how = c.hold==='bezel' ? `${c.half?'half':'full'} bezel, ${rimMM(s,c)} mm rim` : 'loose, no setting';
    return {s, n, ring: stacked() ? ringOf(i)+1 : 0, how};
  });
}
const PG = {w:1275, h:1650, m:96}, PPM_PDF = 150/25.4;
const SERIF = 'Gloock, Georgia, serif', SANS = '"Instrument Sans", Arial, sans-serif', INK = '#2B1F1B', SUB = '#6E5E57', RULE = '#E6D8CC';
function newCanvas(){ const c = document.createElement('canvas'); c.width = PG.w; c.height = PG.h; const x = c.getContext('2d'); x.fillStyle = '#FFFDF9'; x.fillRect(0, 0, PG.w, PG.h); x.textBaseline = 'top'; return {c, x}; }
function txt(x, s, X, Y, font, color, maxW, lh){ x.font = font; x.fillStyle = color; const lines = maxW ? wrapText(x, String(s), maxW) : [String(s)]; lines.forEach((l,k)=>x.fillText(l, X, Y + k*(lh||0))); return Y + lines.length*(lh||0); }
const linesOf = (x, s, font, maxW)=>{ x.font = font; return wrapText(x, String(s), maxW).length; };
async function stonePic(s){ try{ const src = String(s.src||'').startsWith('data:') ? s.src : await toData(s.src); const im = new Image(); im.src = src; await im.decode(); return im; } catch(e){ return null; } }
async function stonesReady(){
  // every stone's photo has to be loaded (and its outline traced) before the sheet's pictures are drawn
  const used = [...new Set(state.items.map(i=>byId(i.sid)).filter(Boolean))];
  used.forEach(s=>img(s));
  for (let t = 0; t < 250 && used.some(s=>!s.own && !s.trimmed); t++) await new Promise(r=>setTimeout(r, 100));   // shop photos are trimmed to the stone once loaded (wait up to 25 s)
  await Promise.all(used.map(s=>{ const im = img(s); return (im.complete && im.naturalWidth) ? null : im.decode().catch(()=>{}); }));
  used.forEach(s=>outlines.delete(s.id)); render();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
}
async function buildSheet(){
  try{ await Promise.all([document.fonts.load(`40px ${SERIF}`), document.fonts.load(`20px ${SANS}`), document.fonts.load(`600 20px ${SANS}`)]); } catch(e){}
  await stonesReady();
  const link = SHARE_BASE + await pack(designOf()), sh = sheet(), rows = sheetRows(), spec = specText().split('\n');
  const get = k=> (spec.find(l=>l.startsWith(k)) || '').slice(k.length);
  const word = (PIECE[state.set] || 'piece').toLowerCase(), W = PG.w - PG.m*2, BOTTOM = PG.h - 170;
  const pages = []; let P = null, y = 0;
  const start = title=>{ if (P) pages.push(P); P = newCanvas(); const x = P.x;
    txt(x, 'THE GEM DUNBAR · JEWELER SHEET', PG.m, PG.m, `600 19px ${SANS}`, SUB); x.textAlign = 'right';
    txt(x, new Date().toLocaleDateString('en-US', {month:'long', day:'numeric', year:'numeric'}), PG.w - PG.m, PG.m, `19px ${SANS}`, SUB); x.textAlign = 'left';
    y = txt(x, title, PG.m, PG.m + 44, `54px ${SERIF}`, INK, W, 62) + 26; };
  const room = h=>{ if (y + h > BOTTOM) start(`Your ${word}, continued`); };
  const heading = (t, after = 0)=>{ room(70 + after); P.x.fillStyle = RULE; P.x.fillRect(PG.m, y, W, 2); y += 22; y = txt(P.x, t, PG.m, y, `36px ${SERIF}`, INK) + 44; };
  start(`Your ${word}`);
  // the picture, and the piece beside it
  const pic = await beauty(1080), PS = 500; P.x.drawImage(pic, PG.m, y, PS, PS);
  const CX = PG.m + PS + 48, CW = W - PS - 48; let cy = y;
  const field = (label, value)=>{ if (!value) return; cy = txt(P.x, label.toUpperCase(), CX, cy, `600 17px ${SANS}`, SUB) + 26; cy = txt(P.x, value, CX, cy, `25px ${SANS}`, INK, CW, 34) + 22; };
  field('The piece', get('Piece: ')); field('Metal', get('Metal: '));
  const ct = rows.reduce((a,r)=>a + (parseFloat(r.s.ct)||0)*r.n, 0), count = rows.reduce((a,r)=>a + r.n, 0);
  field('Stones', `${count} stone${count>1?'s':''}${ct ? ', ' + ct.toFixed(2) + ' ct in all' : ''}`);
  field('From The Gem Dunbar', get('Stones from The Gem Dunbar: '));
  y = Math.max(y + PS, cy) + 40;
  // every stone
  heading('The stones', 140);
  for (const r of rows){
    const s = r.s, X = PG.m + 140, TW = W - 140;
    const title = `${r.ring ? 'Ring ' + r.ring + ': ' : ''}${r.n > 1 ? r.n + ' × ' : ''}${s.own ? (s.name || 'Customer’s stone') + ' (customer’s own stone)' : (s.label || s.name)}`;
    const size = `${s.est ? 'About ' : ''}${s.L} × ${s.W} mm${s.ct ? ' · ' + s.ct + ' ct' : ''}${s.shapeName ? ' · ' + s.shapeName : ''}`;
    const about = s.own ? 'Measured by the customer. Check before setting.' : [s.nat, 'Treatment: ' + (s.treat || 'not listed'), s.origin ? 'Origin: ' + s.origin : ''].filter(Boolean).join(' · ');
    const set = 'Setting: ' + r.how;
    const h = Math.max(116, linesOf(P.x, title, `600 25px ${SANS}`, TW)*34 + (linesOf(P.x, size, `22px ${SANS}`, TW) + linesOf(P.x, about, `22px ${SANS}`, TW) + linesOf(P.x, set, `22px ${SANS}`, TW))*31 + 8);
    room(h + 28);
    P.x.fillStyle = '#F3E9DF'; P.x.fillRect(PG.m, y, 116, 116);
    const im = await stonePic(s);
    if (im){ const k = Math.min(100/im.width, 100/im.height); P.x.drawImage(im, PG.m + 58 - im.width*k/2, y + 58 - im.height*k/2, im.width*k, im.height*k); }
    let ty = txt(P.x, title, X, y, `600 25px ${SANS}`, INK, TW, 34);
    ty = txt(P.x, size, X, ty, `22px ${SANS}`, INK, TW, 31); ty = txt(P.x, about, X, ty, `22px ${SANS}`, SUB, TW, 31); txt(P.x, set, X, ty, `22px ${SANS}`, INK, TW, 31);
    y += h + 28;
  }
  // what the customer wants
  heading('What I’d like', 120);
  const wants = sh.picks.map(k=>'• ' + SHEET_FOR_JEWELER[k]);
  if (!wants.length && !sh.note) wants.push('Make it as drawn.');
  for (const w of wants){ room(linesOf(P.x, w, `24px ${SANS}`, W)*34); y = txt(P.x, w, PG.m, y, `24px ${SANS}`, INK, W, 34) + 8; }
  if (sh.note){ const n = `“${sh.note.trim()}”`; room(linesOf(P.x, n, `italic 24px ${SANS}`, W)*34 + 10); y = txt(P.x, n, PG.m, y + 10, `italic 24px ${SANS}`, INK, W, 34) + 8; }
  y += 30;
  // the true-size drawing: print at 100% and it's life size
  const drawing = await beauty(0, PPM_PDF, 980), k = drawing.width / (drawing.side*PPM_PDF);
  heading('True-size drawing', drawing.height + 120);
  y = txt(P.x, k < .999 ? 'Shrunk to fit the page, so not actual size. The bar shows 20 mm at this scale.' : 'Print at 100% (Actual size). The bar should measure 20 mm on paper.', PG.m, y, `22px ${SANS}`, SUB, W, 31) + 18;
  P.x.drawImage(drawing, PG.m, y, drawing.width, drawing.height); y += drawing.height + 20;
  const bar = 20*PPM_PDF*k; P.x.fillStyle = INK; P.x.fillRect(PG.m, y + 8, bar, 3); P.x.fillRect(PG.m, y, 3, 19); P.x.fillRect(PG.m + bar - 3, y, 3, 19);
  txt(P.x, '20 mm', PG.m + bar + 14, y, `20px ${SANS}`, INK); y += 60;
  // inspiration photos
  const drawable = jsPhotos.filter(p=>p.im), linkOnly = jsPhotos.filter(p=>!p.im);
  if (linkOnly.length){ heading('Inspiration', 120); y = txt(P.x, `${linkOnly.length} inspiration photo${linkOnly.length>1?'s':''} on the online sheet (tap “Open this design online” below).`, PG.m, y, `22px ${SANS}`, SUB, W, 31) + 20; }
  if (drawable.length){
    if (!linkOnly.length) heading('Inspiration', 380);
    const cw = (W - 24)/2; let col = 0, rowH = 0;
    for (const p of drawable){
      const kk = Math.min(cw/p.im.width, 420/p.im.height), w = p.im.width*kk, h = p.im.height*kk;
      if (col === 0) room(h);
      P.x.drawImage(p.im, PG.m + col*(cw + 24) + (cw - w)/2, y, w, h); rowH = Math.max(rowH, h);
      if (col === 1){ y += rowH + 24; rowH = 0; } col = 1 - col;
    }
    y += rowH;
  }
  pages.push(P);
  // footers: a tappable link back to the design, the fine print, page numbers
  pages.forEach((pg, i)=>{
    const x = pg.x, fy = PG.h - 130; x.fillStyle = RULE; x.fillRect(PG.m, fy, W, 2);
    x.font = `600 21px ${SANS}`; const t = 'Open this design online ›'; x.fillStyle = '#9A3B2E'; x.fillText(t, PG.m, fy + 22); const tw = x.measureText(t).width; x.fillRect(PG.m, fy + 47, tw, 2);
    pg.link = [PG.m - 6, fy + 14, PG.m + tw + 6, fy + 56];
    txt(x, 'Sizes come from The Gem Dunbar Studio. The jeweler confirms final measurements before making the piece.', PG.m, fy + 66, `18px ${SANS}`, SUB, W - 140, 25);
    x.textAlign = 'right'; txt(x, `Page ${i+1} of ${pages.length}`, PG.w - PG.m, fy + 24, `18px ${SANS}`, SUB); x.textAlign = 'left';
  });
  return {blob: await makePDF(pages, link), link, pages: pages.map(p=>p.c)};
}
// a plain PDF: one full-page picture per page, plus the link
async function makePDF(pages, link){
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = d=>{ const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const obj = (n, body)=>{ offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
  const kk = 612/PG.w, N = pages.length, uri = link.replace(/[\\()]/g, m=>'\\' + m);
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, ()=>put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, ()=>put(`<< /Type /Pages /Kids [${pages.map((_,i)=>`${3+4*i} 0 R`).join(' ')}] /Count ${N} >>`));
  for (let i = 0; i < N; i++){
    const pg = pages[i], b = 3 + 4*i, blob = await new Promise(r=>pg.c.toBlob(r, 'image/jpeg', .9)), jpg = new Uint8Array(await blob.arrayBuffer()), cs = 'q 612 0 0 792 0 0 cm /Im0 Do Q', r = pg.link;
    obj(b, ()=>put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 ${b+2} 0 R >> >> /Contents ${b+1} 0 R /Annots [${b+3} 0 R] >>`));
    obj(b+1, ()=>put(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(b+2, ()=>{ put(`<< /Type /XObject /Subtype /Image /Width ${pg.c.width} /Height ${pg.c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); put(jpg); put('\nendstream'); });
    obj(b+3, ()=>put(`<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${(r[0]*kk).toFixed(1)} ${(792 - r[3]*kk).toFixed(1)} ${(r[2]*kk).toFixed(1)} ${(792 - r[1]*kk).toFixed(1)}] /A << /S /URI /URI (${uri}) >> >>`));
  }
  const xref = len;
  put(`xref\n0 ${3 + 4*N}\n0000000000 65535 f \n`);
  for (let n = 1; n < 3 + 4*N; n++) put(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<< /Size ${3 + 4*N} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, {type:'application/pdf'});
}
const sheetName = ()=> `Gem-Dunbar-${(PIECE[state.set] || 'design').toLowerCase()}-jeweler-sheet.pdf`;
function saveFile(blob, name){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 60000); }
async function readySheet(){ if (sheetCache) return sheetCache; $('jsMsg').textContent = 'Making your sheet…'; sheetCache = await buildSheet(); $('jsMsg').textContent = ''; return sheetCache; }
$('jsPdf').onclick = async ()=>{
  if (pdfBusy) return; pdfBusy = true;
  try{ const {blob} = await readySheet(); saveFile(blob, sheetName()); $('jsMsg').textContent = 'Saved. Look in your Downloads (or Files on a phone).'; track('studio_sheet_saved', {piece: state.set}); }
  catch(e){ console.error(e); $('jsMsg').textContent = 'Couldn’t make the PDF. Please try again.'; }
  finally{ pdfBusy = false; }
};
$('jsSend').onclick = async ()=>{
  if (pdfBusy) return; pdfBusy = true;
  try{
    const {blob, link} = await readySheet(), file = new File([blob], sheetName(), {type:'application/pdf'});
    const text = 'Hi! I’d like to have a piece made. My design, a true-size drawing and the stone details are in the attached PDF. The design online: ' + link;
    track('studio_sheet_sent', {piece: state.set, to_jeweler: !!(jwPicked && jwPicked.email)});
    if (jwPicked && jwPicked.email){
      // a site can't send mail or attach files by itself: put the photos online, then email a link to the whole sheet
      let photosOk = true;
      if (jsPhotos.some(p=>!p.cloud)){ $('jsMsg').textContent = 'Adding your photos to the sheet…'; photosOk = await uploadPhotos(); }
      if (!photosOk && !sendAnyway){ sendAnyway = true; $('jsMsg').textContent = `Your photos couldn’t be added: ${uploadErr}. Tap Send again to email it without them.`; track('studio_photo_upload_failed', {why: String(uploadErr).slice(0, 90)}); return; }
      sendAnyway = false;
      const sheetLink = SHEET_BASE + await pack(designOf()), withPics = jsPhotos.some(p=>p.cloud);
      const intro = `Hi ${jwPicked.name},\n\nI found you through The Gem Dunbar and I’d like to have a piece made. My design, a true-size drawing, every stone’s specs${withPics ? ' and my inspiration photos' : ''} are on my jeweler sheet, which you can also download as a PDF:\n\nThe Gem Dunbar Jeweler Sheet:\n${sheetLink}\n\nThe basics are below too.\n\n`;
      const body = intro + specText().slice(0, Math.max(300, 1900 - intro.length));
      location.href = 'mailto:' + encodeURIComponent(jwPicked.email) + '?subject=' + encodeURIComponent('A piece I’d like made') + '&body=' + encodeURIComponent(body);
      $('jsMsg').textContent = photosOk ? `Your email to ${jwPicked.name} is ready. Just hit send.` : `Your email to ${jwPicked.name} is ready. Your photos couldn’t be added (${uploadErr}), so send those separately.`;
    } else if (navigator.canShare && navigator.canShare({files:[file]})){
      try{ await navigator.share({files:[file], title:'My jewelry design', text}); } catch(e){ if (e.name !== 'AbortError') throw e; }
    } else {
      saveFile(blob, sheetName());
      location.href = 'mailto:?subject=' + encodeURIComponent('A piece I’d like made') + '&body=' + encodeURIComponent((text + '\n\n' + specText()).slice(0, 1500));
      $('jsMsg').textContent = 'Your PDF is saved. Attach it to the email that just opened.';
    }
  } catch(e){ console.error(e); $('jsMsg').textContent = 'Couldn’t make the PDF. Please try again.'; }
  finally{ pdfBusy = false; }
};
$('finLink').onclick = async ()=>{
  const u = SHARE_BASE + await pack(designOf());
  try{ await navigator.clipboard.writeText(u); $('finMsg').textContent = 'Design link copied. Send it to your jeweler with the picture.'; }
  catch(e){ $('finMsg').textContent = u; }
};
$('finSave').onclick = ()=>{ if (finCv) finCv.toBlob(b=>download(b, 'gem-dunbar-piece.jpg'), 'image/jpeg', .92); };

drawList(); fillSaved();
if (!/^#js=/.test(location.hash)){
  let started = false; const preload = ()=>{ if (started) return; started = true; STONES.forEach(s=>{ if (!s.own) img(s); }); };
  const root = $('app') || document.querySelector('.gd-studio');
  if (root && 'IntersectionObserver' in window){ const io = new IntersectionObserver(es=>{ if (es.some(e=>e.isIntersecting)){ io.disconnect(); preload(); } }, {rootMargin:'150px'}); io.observe(root); }
  else addEventListener('load', preload, {once:true});
}
start((()=>{ try{ return JSON.parse(localStorage.getItem(CUR)) || {}; }catch(e){ return {}; } })());

/* ---------- simpler bottom row: Save design sheet, Options menu, light usage events ---------- */
function track(name, data){ try { window.Shopify && Shopify.analytics && Shopify.analytics.publish && Shopify.analytics.publish(name, data || {}); } catch(e){} }
const moreBtn = $('moreBtn'), moreMenu = $('moreMenu');
function closeMore(){ moreMenu.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); }
moreBtn.onclick = e=>{ e.stopPropagation(); const open = moreMenu.hidden; $('moreNote').hidden = true; moreMenu.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open)); if (open) moreMenu.querySelector('select:not([disabled]), .mItem')?.focus(); };
document.addEventListener('click', e=>{ if (!moreMenu.hidden && !e.target.closest('.moreWrap')) closeMore(); });
moreMenu.addEventListener('keydown', e=>{ if (e.key==='Escape'){ e.stopPropagation(); closeMore(); moreBtn.focus(); } });
$('clear').addEventListener('click', closeMore);
const svDlg = $('svDlg');
function closeSave(){ svDlg.hidden = true; $('saveDesign').focus(); }
$('saveDesign').onclick = ()=>{
  if (!state.items.length){ $('sumDetail').textContent = 'Place a stone first'; return; }
  $('svMsg').textContent = ''; svDlg.hidden = false; $('svEmail').focus(); track('studio_save_opened', {piece: state.set, stones: state.items.length});
};
$('svX').onclick = closeSave;
svDlg.addEventListener('click', e=>{ if (e.target === svDlg) closeSave(); });
svDlg.addEventListener('keydown', e=>{ if (e.key==='Escape'){ e.stopPropagation(); closeSave(); } });
// the other ways to save close this sheet first, so their messages and dialogs show
['saveLay','saveImg','shareBtn'].forEach(id=>$(id).addEventListener('click', ()=>{ svDlg.hidden = true; track('studio_' + id, {piece: state.set}); }, true));
const postForm = fields => fetch('/contact', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body: new URLSearchParams(fields)}).then(r=>r.ok).catch(()=>false);
$('svForm').onsubmit = async e=>{
  e.preventDefault();
  const em = $('svEmail').value.trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ $('svMsg').textContent = 'Check your email address.'; $('svEmail').focus(); return; }
  $('svMsg').textContent = 'Saving…';
  const piece = {tray:'tray', ring:'ring', neck:'necklace', wrist:'bracelet', ear:'earrings'}[state.set] || 'design';
  const link = SHARE_BASE + await pack(designOf()), spec = specText();
  // 1) on the email list, tagged so you can find Studio designers  2) the design itself, to the store's inbox
  const ok = await postForm({form_type:'customer', utf8:'\u2713', 'contact[email]':em, 'contact[tags]':`studio, studio-${piece}`, 'contact[accepts_marketing]':'true'});
  await postForm({form_type:'contact', utf8:'\u2713', 'contact[email]':em, 'contact[Topic]':'Studio design saved', 'contact[body]':`New Studio design from ${em}\n\nOpen it: ${link}\n\n${spec}`});
  $('saveLay').onclick(); fillSaved();   // a copy on this device too
  track('studio_design_emailed', {piece, stones: state.items.length});
  const mail = 'mailto:' + encodeURIComponent(em) + '?subject=' + encodeURIComponent('My Gem Dunbar design') + '&body=' + encodeURIComponent('Open my design: ' + link);
  $('svMsg').innerHTML = (ok ? 'Saved with your email, and on this device.' : 'Saved on this device. We couldn\u2019t reach the store just now, so send yourself the link:')
    + `<br><a class="btn svMail" href="${mail}">Send the link to my inbox</a>`;
};
$('tryBtn').addEventListener('click', ()=>track('studio_try_on', {piece: state.set, stones: state.items.length}), true);

/* phones: the stone list can be folded away so the settings sit right under the board */
(function(){
  const lib = document.querySelector('.gd-studio .lib'), body = $('libBody'), tog = $('libTog'); if (!lib || !body || !tog) return;
  const set = open=>{ body.hidden = !open; lib.classList.toggle('closed', !open); tog.setAttribute('aria-expanded', open); tog.textContent = open ? 'Hide list' : 'Show list'; };
  let open = true; try{ open = localStorage.getItem('gem-dunbar-list') !== 'closed'; }catch(e){}
  if (matchMedia('(max-width:860px)').matches) set(open);
  tog.addEventListener('click', ()=>{ const o = body.hidden; set(o); try{ localStorage.setItem('gem-dunbar-list', o ? 'open' : 'closed'); }catch(e){} track('studio_list_' + (o ? 'open' : 'closed')); });
})();
})();

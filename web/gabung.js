// Gabung foto: badan orangnya diisi pemandangan, kepalanya tetap asli, bawahnya hilang ke kabut (double exposure).
// Semua diambil dari foto pengguna, tidak ada yang digambar ulang. Yang dibuat sendiri cuma kabut dan warna cahayanya.
const Gabung = (() => {

  const lum = (d, i) => (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) / 255;
  const pixels = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  const share = (list, ...q) => { const s = Float32Array.from(list).sort(); return q.map(k => s[Math.min(s.length - 1, k * s.length | 0)] ?? 0); };

  /* ---------- orang ---------- */
  // Buang serpihan yang terpisah dari badan utamanya
  function whole(m, w) {
    const id = new Int32Array(m.length), size = [0], todo = [];
    for (let s = 0; s < m.length; s++) {
      if (id[s] || m[s] < 0.3) continue;
      const k = size.push(0) - 1; todo.push(s); id[s] = k;
      while (todo.length) {
        const i = todo.pop(), x = i % w; size[k]++;
        for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < m.length && !id[j] && m[j] >= 0.3) { id[j] = k; todo.push(j); }
      }
    }
    const big = Math.max(...size);
    return m.map((v, i) => id[i] && size[id[i]] < big * 0.12 ? 0 : v);
  }
  // Dagu dicari dari ketebalan badan: kepala, dada, dan tangan masing-masing bukit, leher adalah pelana di antaranya
  function chinOf(M, w, h, faces, t, H) {
    const s = Math.ceil(Math.max(w, h) / 260), W = Math.ceil(w / s) + 2, K = Math.ceil(h / s) + 1, D = new Float32Array(W * K); // pinggir kosong di kiri, kanan, atas; bawah terbuka karena badan sering terpotong di situ
    for (let y = 1; y < K; y++) for (let x = 1; x < W - 1; x++) D[y * W + x] = M[Math.min(h - 1, (y - 1) * s) * w + Math.min(w - 1, (x - 1) * s)] > 0.5 ? 1e4 : 0;
    const relax = (i, a, b, c, d) => { if (D[i]) D[i] = Math.min(D[i], D[a] + 1, D[b] + 1, D[c] + 1.414, D[d] + 1.414); };
    for (let i = W; i < W * K; i++) relax(i, i - 1, i - W, i - W - 1, i - W + 1);
    for (let i = W * (K - 1) - 1; i >= W; i--) relax(i, i + 1, i + W, i + W + 1, i + W - 1);
    const order = [...D.keys()].filter(i => D[i] > 0).sort((a, b) => D[b] - D[a]), up = new Int32Array(W * K).fill(-1), hills = [];
    const top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (const i of order) {
      up[i] = i;
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (!(up[j] >= 0)) continue;
        let a = top(i), b = top(j);
        if (a === b) continue;
        if (D[a] < D[b]) [a, b] = [b, a];
        if (D[b] > D[i] * 1.08) hills.push({ x: b % W, y: b / W | 0, r: D[b], neck: i / W | 0 });
        up[b] = a;
      }
    }
    // Kepala: bukit paling atas yang cukup besar dan tidak ada badan lagi di atasnya (kuping dan topi boleh)
    const big = D[order[0]], free = p => { for (let y = Math.floor(p.y - p.r); y > 0; y--) for (let x = Math.max(0, Math.round(p.x - p.r / 2)); x < Math.min(W, p.x + p.r / 2); x++) if (D[y * W + x] > p.r * 0.4) return false; return true; }, holds = p => faces.find(f => hypot(f.x / s + 1 - p.x, f.y / s + 1 - p.y) < p.r);
    const heads = hills.filter(p => p.r > big * 0.3 && free(p)).sort((p, q) => p.y - q.y), head = heads.find(holds) || heads[0], low = f => f.y + f.ry * 0.62;
    if (head) { const f = holds(head); return s * Math.max(Math.min(head.neck, head.y + head.r * 1.35), f ? Math.min(low(f) / s, head.y + head.r * 1.5) : 0); }
    const seen = faces.filter(f => low(f) > t && low(f) < t + H * (f.ry > H * 0.3 ? 0.97 : 0.62)).map(low); // foto yang isinya muka saja: dagunya memang hampir di bawah
    if (seen.length) return Math.max(...seen);
    // Kepala menyatu dengan bahu (tudung, rambut panjang): tingginya ditaksir dari lebarnya
    let wide = 0;
    for (let y = t; y < t + H * 0.12; y++) { let c = 0; for (let x = 0; x < w; x++) c += M[y * w + x] > 0.5; wide = Math.max(wide, c); }
    return t + Math.min(wide * 0.85, H * 0.4);
  }
  // Foto yang sudah dipotong (PNG transparan): potongannya dipakai langsung. Bayangan tempelan di sekitarnya tembus pandang, jadi tidak ikut
  function ready(src) {
    const s = Engine.fit(src, 960), w = s.width, h = s.height, d = pixels(s), R = Math.max(2, Math.round(w / 70)), al = Float32Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] / 255);
    // Bayangan itu halus dan lebar, helai rambut tipis: dikikis lalu dilebarkan lagi, yang tersisa bayangannya
    const pass = (v, far, pick) => { const go = (v, step, n, m, jump) => { const o = new Float32Array(v.length); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { let b = v[j * jump + i * step]; for (let k = Math.max(0, i - far); k <= Math.min(n - 1, i + far); k++) b = pick(b, v[j * jump + k * step]); o[j * jump + i * step] = b; } return o; }; return go(go(v, 1, w, h, w), w, h, w, 1); };
    const shade = Spots.box(pass(pass(al.map(v => Math.min(v, 0.78)), R, Math.min), R, Math.max), w, h, 1), m = al.map((v, i) => clamp((v - shade[i]) / (1 - shade[i])));
    let clear = 0, solid = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let i = 0; i < m.length; i++) { if (d[i * 4 + 3] < 8) clear++; if (m[i] > 0.5) { const x = i % w, y = i / w | 0; solid++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    if (clear < m.length * 0.04 || solid < m.length * 0.02) return null;
    // Di luar badan diisi warna badan terdekat, supaya tidak ada lis gelap waktu dibesarkan
    const r = Math.max(2, Math.round(w / 60)), sum = Spots.box(m, w, h, r).map(v => v + 1e-4), o = s.getContext('2d').createImageData(w, h);
    for (let c = 0; c < 3; c++) Spots.box(m.map((v, i) => v * d[i * 4 + c]), w, h, r).forEach((v, i) => { o.data[i * 4 + c] = m[i] > 0.98 ? d[i * 4 + c] : m[i] * d[i * 4 + c] + (1 - m[i]) * v / sum[i]; });
    for (let i = 0; i < m.length; i++) o.data[i * 4 + 3] = 255;
    const fill = Gpu.canvas(w, h), full = Gpu.canvas(src.width, src.height), x = full.getContext('2d');
    fill.getContext('2d').putImageData(o, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(fill, 0, 0, src.width, src.height);
    if (Math.max(src.width, src.height) > 960) x.drawImage(src, 0, 0);
    const k = src.width / w, pad = Math.round((y1 - y0) * 0.04), bx = Math.max(0, x0 - pad), by = Math.max(0, y0 - pad), bw = Math.min(w, x1 + pad + 1) - bx, bh = Math.min(h, y1 + pad + 1) - by;
    return { src: full, box: [bx * k, by * k, bw * k, bh * k], w: bw, h: bh, m: Float32Array.from({ length: bw * bh }, (_, i) => m[((i / bw | 0) + by) * w + i % bw + bx]) };
  }
  // Peta kecil dibesarkan halus, tepinya tetap tegas tapi tidak bergerigi
  function grow(m, w, h, W, H) {
    const s = Gpu.canvas(w, h), x = s.getContext('2d'), d = x.createImageData(w, h);
    for (let i = 0; i < m.length; i++) { d.data[i * 4] = m[i] * 255 + 0.5; d.data[i * 4 + 3] = 255; }
    x.putImageData(d, 0, 0);
    const o = pixels(Gpu.resized(s, W, H)), r = Math.max(1, Math.round(W / w * 0.6)), v = Float32Array.from({ length: W * H }, (_, i) => o[i * 4] / 255);
    return Spots.box(Spots.box(v, W, H, r), W, H, r);
  }
  // Peta kasar W x H dibesarkan ke w x h
  function spread(v, W, H, w, h) {
    const o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const b = clamp((y + 0.5) * H / h - 0.5, 0, H - 1), y0 = b | 0, y1 = Math.min(H - 1, y0 + 1), q = b - y0;
      for (let x = 0; x < w; x++) { const a = clamp((x + 0.5) * W / w - 0.5, 0, W - 1), x0 = a | 0, x1 = Math.min(W - 1, x0 + 1), p = a - x0; o[y * w + x] = (v[y0 * W + x0] * (1 - p) + v[y0 * W + x1] * p) * (1 - q) + (v[y1 * W + x0] * (1 - p) + v[y1 * W + x1] * p) * q; }
    }
    return o;
  }
  // Lengan yang ada di depan badan: lebih dekat dari dada dan perut. Gunungnya nanti lewat di belakangnya.
  // Letak dada dan perut di balik lengan ditebak dengan garis lurus dari dada ke bawah. Tiap kolom lalu ditelusuri turun: begitu jaraknya mundur mendadak, lengannya habis
  async function arms(tex, M, w, h, chin, end) {
    const z = await Dalam.read(tex), W = z.w, H = z.h, at = (x, y) => M[Math.min(h - 1, Math.floor((y + 0.5) / H * h)) * w + Math.min(w - 1, Math.floor((x + 0.5) / W * w))] > 0.6;
    const low = Math.min(H - 1, Math.round(end / h * H)), top = Math.round(chin / h * H + (low - chin / h * H) * 0.04), all = [], p = [], hull = []; let wide = 1;
    for (let y = top; y <= low; y++) { const row = []; for (let x = 0; x < W; x++) if (at(x, y)) row.push(z.d[y * W + x]); all.push(...row); wide = Math.max(wide, row.length); p.push(row.length > 4 ? share(row, 0.25)[0] : p.at(-1) ?? 0); }
    const close = 1 - smooth(1.6, 2, (low - top) / wide), o = new Float32Array(W * H); // orang yang kelihatan sampai kaki: lengannya terlalu kecil untuk dibedakan
    if (!close) return new Float32Array(w * h);
    p.forEach((v, i) => { while (hull.length > 1) { const a = hull.at(-2), b = hull.at(-1); if ((p[b] - p[a]) * (i - a) < (v - p[a]) * (b - a)) break; hull.pop(); } hull.push(i); });
    const base = p.map((_, i) => { const k = Math.max(1, hull.findIndex(q => q >= i)), a = hull[k - 1], b = hull[k]; return p[a] + (p[b] - p[a]) * (i - a) / (b - a); }), [a, b] = share(all, 0.02, 0.98), S = b - a + 1e-6;
    for (let x = 0; x < W; x++) for (let y = top, peak = -1e9, off = null; y <= low; y++) {
      if (!at(x, y)) { peak = -1e9; off = null; continue; }
      const v = z.d[y * W + x]; let t = smooth(0.14, 0.32, (v - base[y - top]) / S);
      if (off !== null && v - off > S * 0.1) { off = null; peak = v; }
      if (t > 0.5) { peak = Math.max(peak, v); if (off === null && peak - v > S * 0.075) off = v; }
      if (off !== null) { off = Math.min(off, v); t = 0; }
      o[y * W + x] = t * close;
    }
    return spread(Spots.box(o, W, H, 1), W, H, w, h);
  }
  // Peta jarak itu kasar, jadi pinggir lengannya dirapikan pakai terang bajunya: dekat perbatasan, titiknya ikut yang paling mirip, lengan atau dada. Kalau terangnya sama, dibiarkan
  function fit(A, L, M, w, h) {
    const r = Math.max(4, Math.round(w / 24)), box = s => Spots.box(s, w, h, r), near = Spots.box(A, w, h, r >> 1), arm = near.map((v, i) => v > 0.93 ? M[i] : 0), rest = near.map((v, i) => v < 0.07 ? M[i] : 0);
    const p = box(arm), q = box(rest), pl = box(arm.map((v, i) => v * L[i])), ql = box(rest.map((v, i) => v * L[i])), soft = Spots.box(L, w, h, 1);
    return A.map((a, i) => { if (near[i] < 0.02 || near[i] > 0.98 || p[i] < 0.005 || q[i] < 0.005) return a; const la = pl[i] / p[i], lb = ql[i] / q[i], k = smooth(0.04, 0.10, Math.abs(la - lb)); return a * (1 - k) + k * smooth(0.25, 0.6, (soft[i] - lb) / (la - lb || 1)); });
  }
  const SMALL = 1100; // orang yang tingginya di bawah ini ditajamkan dulu. Laptop tanpa GPU: cuma yang kecil sekali, sisanya terlalu lama
  async function person(src, step = () => {}) {
    const done = ready(src), cut = done ?? await Orang.read(src);
    if (!cut) throw new Error('Orangnya tidak ketemu di foto ini. Coba foto yang orangnya kelihatan jelas');
    if (done) src = done.src;
    let { box: [bx, by, bw, bh], w, h, m } = cut;
    const raw = Math.max(bw, bh), list = (await Scan.face(src).catch(() => null))?.list || [];
    let part = Gpu.canvas(Math.round(bw), Math.round(bh)); part.getContext('2d').drawImage(src, -bx, -by);
    if (raw < SMALL && (!Gpu.soft() || Pulih.few(bw, bh))) try { part = (await Jelas.sharpen(part, list.map(f => [(f.x * src.width - bx) / bw - f.rx * src.width / bw, (f.y * src.height - by) / bh - f.ry * src.height / bh, 2 * f.rx * src.width / bw, 2 * f.ry * src.height / bh]), t => (step(t), true))).out; } catch (e) { console.warn('Tidak bisa ditajamkan', e); }
    const k = Math.min(1, 2200 / Math.max(part.width, part.height)), tex = k < 1 ? Gpu.resized(part, Math.round(part.width * k), Math.round(part.height * k)) : part;
    if (Math.max(w, h) < 900) { const z = 960 / Math.max(w, h), W = Math.round(w * z), H = Math.round(h * z); m = grow(m, w, h, W, H); w = W; h = H; }
    const n = w * h, d = pixels(Gpu.resized(tex, w, h)), L = Float32Array.from({ length: n }, (_, i) => lum(d, i * 4)), [a, b] = done ? [] : Spots.snap(Spots.guide(L, w, h, Math.max(2, Math.round(Math.max(w, h) / 160))), Spots.box(whole(m, w), w, h, 1));
    const M = Float32Array.from({ length: n }, (_, i) => done ? smooth(0.05, 0.85, m[i]) : smooth(0.22, 0.8, a[i] * L[i] + b[i]));
    // Ukuran badan, dalam pecahan kotaknya
    const row = new Float32Array(h), col = new Float32Array(w), inside = [], tint = [0, 0, 0];
    for (let i = 0; i < n; i++) if (M[i] > 0.5) { row[i / w | 0]++; col[i % w]++; inside.push(L[i]); for (let c = 0; c < 3; c++) tint[c] += d[i * 4 + c]; }
    if (inside.length < n * 0.02) throw new Error('Orangnya terlalu kecil atau tidak jelas di foto ini. Coba foto yang lebih dekat');
    const ys = [...row.keys()].filter(y => row[y] > w * 0.015), xs = [...col.keys()].filter(z => col[z] > h * 0.015), t = ys[0], e = ys.at(-1), l = xs[0], r = xs.at(-1), H = e - t;
    const edge = { top: by < 2 && t < h * 0.01 + 2, left: bx < 2 && l < w * 0.01 + 2, right: bx + bw > src.width - 2 && r > w * 0.99 - 3, foot: (by + bh > src.height - 2 && e > h * 0.98 - 3) || row[Math.max(0, e - Math.round(H * 0.012))] > Math.max(...row) * 0.45 }; // bawahnya terpotong lurus = badannya sebenarnya masih lanjut
    const faces = list.map(f => ({ x: (f.x * src.width - bx) / bw * w, y: (f.y * src.height - by) / bh * h, rx: f.rx * src.width / bw * w, ry: f.ry * src.height / bh * h }));
    const chin = chinOf(M, w, h, faces, t, H);
    // Lipatan baju = beda terang dari sekitarnya. Warna tepi diambil dari dalam badan supaya latar lamanya tidak kebawa jadi garis
    const [lo, hi] = share(inside, 0.02, 0.98), N = L.map(v => clamp((v - lo) / (hi - lo + 1e-3))), R = Math.max(3, Math.round((r - l) / 24)), far = s => Spots.box(Spots.box(s, w, h, R), w, h, R), rata = far(M), soft = far(N.map((v, i) => v * M[i])).map((v, i) => v / Math.max(rata[i], 0.02)), deep = Spots.box(M, w, h, Math.max(2, Math.round(w / 260))), near = Math.max(4, Math.round(w / 55)), rim = Spots.box(M, w, h, near), W2 = deep.map(v => smooth(0.9, 1, v) + 1e-4), sum = Spots.box(W2, w, h, near);
    const map = new Uint8Array(n * 4), wear = new Uint8Array(n * 4);
    for (let c = 0; c < 3; c++) Spots.box(W2.map((v, i) => v * d[i * 4 + c]), w, h, near).forEach((v, i) => { wear[i * 4 + c] = v / sum[i]; });
    for (let i = 0; i < n; i++) { wear[i * 4 + 3] = M[i] * 255 + 0.5; map[i * 4] = clamp(soft[i]) * 255; map[i * 4 + 1] = done ? 255 : deep[i] * 255; map[i * 4 + 2] = rim[i] * 255; }
    // Kulit di badan (tangan, lengan) dibiarkan asli supaya tidak jadi bercak putih. Kalau hampir seluruh badannya kulit, tetap boleh diisi
    const skin = new Float32Array(n); let bare = 0, trunk = 0;
    for (let i = 0; i < n; i++) if (M[i] > 0.5) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], low = i / w > chin; trunk += low; if (r > g * 1.12 && g > b * 1.02 && r - b > 28 && r > 60) { skin[i] = 1; bare += low; } }
    const keep = 1 - smooth(0.3, 0.55, bare / Math.max(1, trunk)), arm = Spots.box(Spots.box(skin, w, h, 2), w, h, 2);
    for (let i = 0; i < n; i++) map[i * 4 + 3] = smooth(0.35, 0.75, arm[i]) * keep * 255;
    // Bentuk badan: r = lengan di depan badan, g = seberapa jauh dari pinggir badan, b = tinggi-rendah lipatan kain, a = muka
    let front = new Float32Array(n);
    try { front = fit((await arms(tex, M, w, h, chin, e)).map(v => smooth(0.25, 0.75, v)), L, M, w, h); } catch (e) { console.warn('Lengan tidak terbaca', e); }
    // Dada yang tidak tertutup lengan: gunungnya dipas-in ke situ supaya kelihatan utuh
    let chest = null;
    const lap = []; for (let y = Math.round(chin); y < chin + (e - chin) * 0.5; y++) { let c = 0, s = 0, cover = 0; for (let x = l; x <= r; x++) { const i = y * w + x; if (M[i] < 0.5) continue; if (front[i] > 0.5 || map[i * 4 + 3] > 128) cover++; else { c++; s += x; } } if (cover > (c + cover) * 0.2 && c > w * 0.05) lap.push([c, s / c]); }
    if (lap.length > (e - chin) * 0.12) { const [c, x] = [0, 1].map(k => share(lap.map(v => v[k]), k ? 0.5 : 0.7)[0]); chest = { x: x / w, w: c / w }; if (c < (r - l) * 0.35) { chest = null; front.fill(0); } } // sisa dadanya terlalu sempit: orangnya menyamping, yang terbaca bukan lengan
    const form = new Uint8Array(n * 4), wave = Spots.box(Spots.box(N, w, h, Math.max(1, Math.round(w / 80))), w, h, Math.max(1, Math.round(w / 80)));
    for (let i = 0; i < n; i++) { form[i * 4] = front[i] * 255; form[i * 4 + 1] = clamp(rata[i]) * 255; form[i * 4 + 2] = wave[i] * 255; form[i * 4 + 3] = faces.reduce((v, f) => Math.max(v, 1 - smooth(0.9, 1.15, hypot((i % w - f.x) / (f.rx * 1.05), ((i / w | 0) - f.y) / (f.ry * 1.1)))), 0) * 255; }
    let collar = Math.round(chin); const mid0 = Math.round(chest ? (chest.x * w + (l + r) / 2) / 2 : (l + r) / 2); while (collar < e && map[(collar * w + mid0) * 4 + 3] > 100) collar++;
    let fold = 0; for (let i = 0; i < n; i++) if (M[i] > 0.5) fold += Math.abs(N[i] - soft[i]);
    // Semburat warna foto (misalnya serba biru di tempat teduh) dibuang secukupnya. Dihitung semburat hanya kalau orang dan sekitarnya
    // bergeser ke arah yang sama: baju merah di foto biasa tetap merah
    const all = pixels(Engine.fit(src, 64)), sums = [0, 0, 0]; all.forEach((v, i) => { if (i % 4 < 3) sums[i % 4] += v; });
    const lean = s => { const m = (s[0] + s[1] + s[2]) / 3; return s.map(v => v / m - 1); }, a1 = lean(tint), a2 = lean(sums), both = a1.map((v, i) => v * a2[i] > 0 ? Math.sign(v) * Math.min(Math.abs(v), Math.abs(a2[i])) : 0), much = done ? 0 : smooth(0.3, 0.9, Math.max(...both) - Math.min(...both));
    return { tex, w, h, map, wear, form, lo, hi, fold: fold / inside.length * 3 + 0.02, cast: both.map(v => 1 + v * much), edge, asp: bw / bh, chest, collar: collar / h, size: bh, t: t / h, b: e / h, l: l / w, r: r / w, chin: chin / h, raw: Math.round(raw), mid: share(inside, 0.5)[0] };
  }

  /* ---------- pemandangan ---------- */
  // Peta: r = langit, g = terang sekitar, b = sisi yang kena matahari dari kiri, a = lapisan depan (misalnya hutan di depan gunung)
  async function scene(src) {
    const tex = Engine.fit(src, 2048), s = Engine.fit(src, 640), w = s.width, h = s.height, n = w * h, d = pixels(s), L = Float32Array.from({ length: n }, (_, i) => lum(d, i * 4));
    const g = Spots.guide(L, w, h, 5), neat = (m, a = 0.3, b = 0.7) => { const [p, q] = Spots.snap(g, m); return m.map((_, i) => smooth(a, b, p[i] * L[i] + q[i])); };
    let sky = new Float32Array(n), far = null, isi = null;
    try { const area = await Spots.read(tex), m = area.list.find(x => x.id === 'langit')?.mask; isi = area.isi; if (m) sky = spread(m, area.w, area.h, w, h).map(v => v / 255); } catch (e) { console.warn('Langit tidak dikenali', e); }
    try { const z = await Dalam.read(tex), [a, b] = share(z.d, 0.01, 0.99); if (b > a) far = spread(z.d, z.w, z.h, w, h).map(v => clamp((v - a) / (b - a))); } catch (e) { console.warn('Jarak tidak terbaca', e); }
    if (far && sky.some(v => v > 0.5)) sky = sky.map((v, i) => v * (1 - smooth(0.12, 0.3, far[i]))); // yang dekat bukan langit
    sky = neat(sky);
    // Hampir tanpa isi sama sekali (langit atau laut polos): dipakai sebagai langit apa adanya
    const calm = Spots.box(L, w, h, 6); let busy = 0; for (let i = 0; i < n; i++) if (sky[i] < 0.5) busy += Math.abs(L[i] - calm[i]);
    if (busy < n * 0.002) sky.fill(1);
    // Punggung gunung tiap kolom, lalu puncaknya: yang paling tinggi, diutamakan yang di tengah
    const ridge = Float32Array.from({ length: w }, (_, x) => { let y = 0; while (y < h && sky[y * w + x] > 0.5) y++; return y / h; }), line = Spots.box(ridge, w, 1, Math.max(1, Math.round(w / 60)));
    let peak = { x: 0.5, y: 0 }, low = Infinity;
    const wide = Spots.box(ridge, w, 1, Math.max(1, Math.round(w / 16))); // pohon atau tiang yang menjulang bukan puncak gunung
    for (let x = Math.round(w * 0.1); x < w * 0.9; x++) { const v = wide[x] + Math.abs(x / w - 0.5) * 0.2; if (v < low) { low = v; peak = { x: x / w, y: Math.min(wide[x], line[x] + 0.02) }; } }
    const tall = ridge.filter(y => y < 0.02).length > w * 0.01; // ada yang menyentuh tepi atas foto
    if (peak.y > 0.8 || low > 0.95) peak = { x: 0.5, y: 0.35 }; // hampir semuanya langit, misalnya awan atau laut
    // Lapisan depan: jaraknya jelas terputus dari yang di belakangnya. Dicari batas yang tepinya paling tajam. Kalau terangnya juga beda (hutan gelap di depan gunung berkabut), makin yakin
    let near = new Float32Array(n), front = null;
    if (far) {
      let best = 0, at = 0, gap = 0;
      for (let t = 0.3; t < 0.86; t += 0.04) {
        let step = 0, len = 0, area = 0, tone = 0;
        for (let y = 3; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (far[i] <= t) continue; area++; if (far[i - w] <= t) { const u = Math.max(0, y - 7) * w + x; if (sky[u] < 0.5) { const q = Math.min(h - 1, y + 5) * w + x; step += far[q] - far[u]; tone += calm[q] - calm[u]; len++; } } }
        const v = area > n * 0.06 && area < n * 0.7 && len > w * 0.25 ? step / len * Math.min(1, len / (w * 0.6)) : 0;
        if (v > best) { best = v; at = t; gap = Math.abs(tone / len); }
      }
      const sharp = smooth(0.1, 0.24, best * (1 + smooth(0.06, 0.2, gap)));
      if (sharp > 0.05) {
        near = neat(far.map(v => smooth(at - 0.05, at + 0.05, v)), 0.35, 0.65);
        const top = []; for (let x = 0; x < w; x++) { let y = 0; while (y < h && near[y * w + x] < 0.5) y++; if (y < h) top.push(y / h); }
        if (top.length > w * 0.85) front = { y: share(top, 0.1)[0], sharp };
        near = near.map(v => v * sharp);
      }
    }
    const land = [], back = [], fore = [], air = [0, 0, 0, 0], skyL = [], sum = [0, 0, 0];
    for (let i = 0; i < n; i++) { if (sky[i] < 0.4) { land.push(L[i]); (near[i] > 0.5 ? fore : back).push(L[i]); for (let c = 0; c < 3; c++) sum[c] += d[i * 4 + c]; } if (sky[i] > 0.7) { for (let c = 0; c < 3; c++) air[c] += d[i * 4 + c] / 255; air[3]++; skyL.push(L[i]); } }
    const blur = (s, r) => Spots.box(Spots.box(s, w, h, r), w, h, r), range = v => { const [a, mid, hi] = share(v.length > n * 0.03 ? v : land.length > n * 0.05 ? land : L, 0.02, 0.5, 0.97), lo = Math.max(0, Math.min(a, hi - 0.32)), top = Math.max(hi, lo + 0.32); return [lo, top, clamp((mid - lo) / (top - lo), 0.08, 0.9)]; }, soft = blur(L, Math.max(2, Math.round(w / 40))), map = new Uint8Array(n * 4);
    // Sisi yang menghadap matahari: bentuk besarnya dari jarak, lekuk batunya dari terang-gelap foto
    const slope = (s, k) => { const o = s.map((_, i) => { const x = i % w; return x < k || x >= w - k ? 0 : s[i + k] - s[i - k]; }), z = Math.sqrt(o.reduce((a, v, i) => a + (sky[i] < 0.4 ? v * v : 0), 0) / Math.max(1, land.length)) + 1e-4; return o.map(v => clamp(v / z, -2, 2)); };
    const a = slope(blur(L, 2), 2), b = slope(blur(L, 6), 5), c = far ? slope(blur(far, 5), 6) : new Float32Array(n), sun = blur(a.map((v, i) => smooth(-0.15, 0.85, 0.45 * v + 0.55 * b[i] + 0.55 * c[i])), 1);
    for (let i = 0; i < n; i++) {
      const x = i % w, y = (i / w | 0) / h;
      map[i * 4] = sky[i] * 255; map[i * 4 + 1] = soft[i] * 255; map[i * 4 + 2] = 255 * sun[i] * Math.exp(-Math.max(0, y - line[x]) / 0.26) * (1 - 0.8 * near[i]); map[i * 4 + 3] = near[i] * 255;
    }
    // Langit yang memang sudah ada isinya (awan, senja, biru) dipakai aslinya. Yang polos kelabu diganti
    const has = air[3] > n * 0.03, tone = has ? air.slice(0, 3).map(v => v / air[3]) : [0.8, 0.8, 0.82], [s0, s1] = has ? share(skyL, 0.05, 0.95) : [0, 0], live = has ? smooth(0.14, 0.30, Math.max(...tone) - Math.min(...tone) + Math.max(0, s1 - s0 - 0.12) * 0.6) : 0;
    // Foto mendung semuanya kebiruan: semburat tipis yang merata dibuang, warna yang memang kuat (hutan hijau, tebing merah) dibiarkan
    const grey = (sum[0] + sum[1] + sum[2]) / 3 || 1, lean = sum.map(v => v / grey), weak = 1 - smooth(0.25, 0.6, Math.max(...lean) - Math.min(...lean));
    return { tex, map, w, h, kabut: isi ? kabutCocok(ciri(tex, isi)) : 0, asp: src.width / src.height, peak, tall, front, live, far: range(back), near: range(fore), cast: sum[0] ? lean.map(v => 1 + (v - 1) * weak * 0.85) : [1, 1, 1] };
  }

  // Suasana pemandangannya: isinya (dari pengenal bagian) dan terang, warna, serta seberapa rincinya. Dipakai buat memutuskan pantas atau tidak dikasih kabut
  function ciri(tex, isi) {
    const c = Engine.fit(tex, 160), w = c.width, h = c.height, n = w * h, { L, a, b } = Cek.lab(pixels(c), w, h), rata = Spots.box(Float32Array.from(L), w, h, 3);
    let terang = 0, beda = 0, warna = 0, rinci = 0, pucat = 0, atas = 0;
    for (let i = 0; i < n; i++) { const k = hypot(a[i], b[i]), d = Math.abs(L[i] - rata[i]); terang += L[i] / n; warna += k / n; rinci += d / n; if (i < n / 2) atas += d / (n / 2); if (L[i] > 0.55 && k < 0.05) pucat += 1 / n; }
    for (let i = 0; i < n; i++) beda += (L[i] - terang) ** 2 / n;
    return [...isi, terang, Math.sqrt(beda), warna, rinci, pucat, atas];
  }

  // Penilai kecil (regresi logistik, dilatih dari 219 foto yang dinilai satu per satu): 0..1, seberapa pantas latar ini dikasih kabut.
  // Yang lolos umumnya yang memang sudah mendung atau berkabut. Langit cerah, pantai, gurun, kota, dan dalam ruangan hampir selalu tidak
  const BOBOT = [-2.886, 1.323, 8.284, -2.109, 1.554, -3.92, -3.595, 1.201, -10.332, 1.313, 1.54, -1.101, 8.492, -49.434, -74.562, 1.88, -63.398];
  const kabutCocok = x => 1 / (1 + Math.exp(-x.reduce((t, v, i) => t + v * BOBOT[i], 2.107)));

  /* ---------- letak ---------- */
  // Satuan: tinggi bingkai = 1. Orangnya sekitar 3/4 tinggi; kalau di fotonya terpotong di pinggir, pinggir itu ditempel ke pinggir bingkai.
  // Tiap foto punya geseran dan ukuran sendiri: o = orang, a = isi badan, b = latar; x, y = geser, s = ukuran (50 = bawaan)
  const zoom = v => 2 ** ((v - 50) / 30);
  function place(P, A, B, k) {
    const tall = P.b - P.t, wide = (P.r - P.l) * P.asp, both = P.edge.left && P.edge.right;
    let asp = wide > tall * 1.15 ? 4 / 3 : 3 / 4, s = (P.edge.foot ? 0.76 : 0.75) / tall;
    if (both) s = Math.max(s, asp / P.asp); else if (wide * s > asp * 0.9) s = asp * 0.9 / wide;
    let qw = P.asp * s, x = P.edge.left ? 0 : P.edge.right ? asp - qw : asp / 2 - (P.l + P.r) / 2 * qw, y = P.edge.foot ? 1.01 - P.b * s : (1 - tall * s) * 0.55 - P.t * s;
    // Latar dihitung dari letak bawaan orangnya, jadi tidak ikut bergeser: puncaknya menjulang di belakang kepala, agak ke samping supaya kelihatan
    const top0 = y + P.t * s, head0 = (P.chin - P.t) * s, cx0 = x + (P.l + P.r) / 2 * qw, want = clamp(top0 - 0.04, 0.13, 0.36), full = B.live > 0.3 || B.tall, bw0 = Math.max(asp * 1.25, (1.02 - want) / Math.max(0.2, 1 - B.peak.y) * B.asp, full ? Math.max(1.02, Math.min(1.5, B.tall ? 0 : want / Math.max(0.01, B.peak.y))) * B.asp : 0), line0 = full ? Math.min(want, B.peak.y * bw0 / B.asp) : want, spot = v => clamp(v - B.peak.x * bw0, asp - bw0 * 0.985, -bw0 * 0.015), off = [cx0 + head0 * 0.62, cx0 - head0 * 0.62].sort((a, b) => Math.abs(spot(a) + B.peak.x * bw0 - a) - Math.abs(spot(b) + B.peak.x * bw0 - b))[0];
    const zb = zoom(k.bs), bw = bw0 * zb, bh = bw / B.asp, line = line0 + k.by, bx1 = spot(off) + B.peak.x * bw0 * (1 - zb), bx = bw >= asp ? clamp(bx1 + k.bx, asp - bw, 0) : bx1 + k.bx; // latarnya tidak bisa digeser sampai pinggirnya kelihatan
    // Orangnya dibesarkan dari tengah bawah, lalu digeser
    const zo = zoom(k.os), mx = x + (P.l + P.r) / 2 * qw, my = y + P.b * s; s *= zo; qw *= zo; x = mx - (P.l + P.r) / 2 * qw + k.ox; y = my - P.b * s + k.oy;
    const at = v => y + v * s, top = at(P.t), chin = at(P.chin), foot = at(P.b), head = chin - top, cx = x + (P.l + P.r) / 2 * qw, bodyW = wide * s;
    // Gunung di badan: puncaknya di dada, ikut ke mana orangnya pergi. Kalau fotonya habis sebelum kaki, disambung pemandangan kedua di bawahnya
    const big = zoom(k.as), mid = P.chest ? (x + P.chest.x * qw + cx) / 2 : cx, aw = (P.chest ? Math.min(bodyW * 1.3, P.chest.w * qw * 2.2) : Math.max(bodyW * 1.3, (foot - chin) * 0.62 * A.asp)) * big, ah = aw / A.asp, py = Math.min(chin + head * 0.5, Math.max(chin + head * 0.22, at(P.collar) + head * 0.04)), ax = (P.chest ? mid - A.peak.x * aw : clamp(cx - A.peak.x * aw, cx + bodyW * 0.54 - aw * 0.96, cx - bodyW * 0.54 - aw * 0.04)) + k.ax * zo, ay = py - A.peak.y * ah + k.ay * zo, end = ay + ah;
    const cw = Math.max(bodyW * 1.5, (foot - end + 0.2) * B.asp / Math.max(0.25, 1 - B.peak.y)) * Math.max(1, big), ch = cw / B.asp, cy = end - ah * 0.16 - B.peak.y * ch, more = end < foot - 0.02;
    // Paling depan: lapisan depan pemandangan (hutan, bukit), dibalik supaya tidak kembar dengan yang di badan
    const F = [A, B].filter(s => s.front && s.tex.height > 900).sort((a, b) => b.front.sharp - a.front.sharp)[0], dw = F && Math.max(asp * 1.2, 0.2 / (1 - F.front.y) * F.asp), dh = F && dw / F.asp;
    // Pinggir foto yang memotong orangnya dilembutkan kalau sampai kelihatan di dalam bingkai
    const cut = [P.edge.left && x > 0.01, P.edge.right && x + qw < asp - 0.01, P.edge.foot, P.edge.top && y + P.t * s > 0.01].map(Number);
    return { asp, Q: [x, y, qw, s], A: [ax, ay, aw, ah], C: [cx - (1 - B.peak.x) * cw + k.ax * zo + cw, cy, -cw, ch], more: more ? cy + B.peak.y * ch : 9, B: [bx, line - B.peak.y * bh, bw, bh], D: F ? [asp + (dw - asp) / 2, 0.86 - F.front.y * dh, -dw, dh] : [0, 0, 1, 1], front: F ? F === A ? 1 : 2 : 0, cut, slide: bx - bx1, chin, head, foot, top, s, line,
      box: { orang: [x + P.l * qw, top, bodyW, foot - top], badan: [ax, ay + A.peak.y * ah, aw, ah * (1 - A.peak.y)], latar: [bx, line, bw, bh * (1 - B.peak.y)] } };
  }
  // Foto mana yang ada di titik ini: badan yang sudah terisi gunung = isi badan, kepala dan tangan = orang, sisanya latar
  function pick(P, A, m, x, y) {
    const [qx, qy, qw, qh] = m.Q, u = Math.floor((x - qx) / qw * P.w), v = Math.floor((y - qy) / qh * P.h), i = (v * P.w + u) * 4;
    if (u < 0 || v < 0 || u >= P.w || v >= P.h || P.wear[i + 3] < 100) return 'latar';
    const c = (x - m.A[0]) / m.A[2], r = (y - m.A[1]) / m.A[3], j = (Math.min(A.h - 1, r * A.h | 0) * A.w + Math.min(A.w - 1, c * A.w | 0)) * 4;
    return P.map[i + 3] < 128 && y > m.chin + m.head * 0.4 && c > 0 && c < 1 && r > 0 && (r >= 1 || A.map[j] < 128) ? 'badan' : 'orang';
  }

  /* ---------- gambar ---------- */
  // Urutan dari belakang: langit, awan jauh, gunung latar, awan lembah, orangnya (kain, gunung, hutan, kabut di selanya), awan depan, bukit paling depan
  const HEAD = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
float st(float a,float b,float x){ return smoothstep(a,b,x); }
`, FRAG = HEAD + `uniform sampler2D tP,tW,tM,tL,tA,tAm,tB,tBm,tF;
uniform vec4 Q,A,B,C,D; uniform vec3 toneP,farA,nearA,castA,farB,nearB,castB,tint; uniform vec4 body,k; uniform vec3 pusat; uniform vec4 cut; uniform float panas,polos; uniform vec2 pudar; uniform float asp,more,warna,terang,front,live,kain;
const vec3 Yv=vec3(.2126,.7152,.0722);
float Y(vec3 c){ return dot(c,Yv); }
vec3 hue(vec3 c){ return mix(vec3(Y(c)),c,min(1.,warna*1.9)); } // warna cahaya ikut tombol Warna: 0 = hitam putih
// Awan: x = tebal, y = kena cahaya
vec2 awan(vec2 p,float cover){ vec4 a=texture(tF,p*.62), b=texture(tF,p*2.3+.3); float h=a.r*.82+b.r*.18; return vec2(st(cover,cover+.42,h),clamp(a.g*.72+b.g*.28,0.,1.)); }
vec3 awanWarna(float l,float senja){ return mix(hue(vec3(.40,.45,.54)),mix(hue(vec3(.80,.80,.82)),hue(vec3(.98,.76,.59)),senja),l); }
// Satu pemandangan yang dicahayai ulang: yang teduh gelap dan dingin, yang kena matahari hangat. s = langit, n = lapisan depan, a = masih di dalam fotonya
vec3 view(sampler2D t,sampler2D m,vec4 at,vec3 jauh,vec3 dekat,vec3 rona,float to,float tepi,vec2 p,float sun,out float s,out float n,out float a){
  vec2 u=(p-at.xy)/at.zw; float x=abs(mod(u.x+1.,2.)-1.); a=st(0.,.06,1.-u.y)*(tepi>1.5?st(0.,.14,u.y):tepi>.5?st(0.,.3,u.y):step(0.,u.y))*mix(1.,st(0.,.12+.06*step(1.5,tepi),min(u.x,1.-u.x)),min(1.,tepi)); u.x=x; // tepi = 0: di luar foto disambung bayangan cerminnya
  u=clamp(u,.002,.998); vec3 c=texture(t,u).rgb/rona; vec4 z=texture(m,u); s=z.r; n=z.a;
  vec3 tone=mix(jauh,dekat,n); float y=Y(c), w=tone.y-tone.x, g=pow(clamp((y-tone.x)/w,0.,1.),clamp(log(to*mix(1.,.72,n))/log(tone.z),.45,3.)); g=clamp(g+.9*(y-z.g)/w*(1.-s),0.,1.); g=mix(g,g*g*(3.-2.*g),.45);
  float lekuk=(y-Y(texture(t,u+vec2(.0045,.002)).rgb/rona))/w;
  vec3 r=mix(vec3(1.),clamp(c/max(y,.03),.3,2.2),min(1.,.25+warna*.8)), dingin=hue(vec3(.93,.99,1.10)), hangat=hue(mix(vec3(1.12,1.03,.93),vec3(1.40,.88,.50),panas));
  vec3 teduh=r*dingin*(.035+.565*g), terang=r*hangat*(.06+.94*g);
  return mix(teduh,terang,clamp(z.b*sun*clamp(.8+lekuk*5.,.1,2.),0.,1.)); }
void main(){
  vec2 p=vec2(uv.x*asp,uv.y); float gunung=k.x,kabut=k.y*2.,cahaya=k.z*1.6, y=p.y,s,n,a;
  float senja=clamp(cahaya*.95,0.,1.)*panas;
  // langit
  vec3 langit=mix(hue(vec3(.38,.46,.57)),hue(vec3(.68,.69,.71)),st(-.05,.60,y)); langit=mix(langit,hue(vec3(.90,.72,.58)),senja*.45*st(.25,.60,y));
  vec3 b=view(tB,tBm,B,farB,nearB,castB,.46,0.,p,cahaya*1.6,s,n,a);
  vec2 ub=(p-B.xy)/B.zw; ub.x=abs(mod(ub.x+1.,2.)-1.); vec3 asli=texture(tB,clamp(ub,.002,.998)).rgb; langit=mix(langit,mix(vec3(Y(asli)),asli,min(1.,.3+warna))*.92,live*st(-.02,.14,ub.y+.12*step(B.y,.0))*(1.-st(.6,.9,ub.y)));
  vec2 c1=awan(p*vec2(.85,1.1)+vec2(.11,.43),.62-.16*st(.0,.45,y)); langit=mix(langit,awanWarna(c1.y,senja*.9),c1.x*min(1.,kabut)*.85*(1.-live));
  // gunung latar, makin ke bawah makin tertelan awan lembah
  b=mix(b,hue(vec3(.60,.64,.70)),(.10+.10*st(body.w,1.,y))*min(1.,kabut)); vec3 r=mix(langit,b,(1.-s)*a);
  // Latar yang suasananya tidak cocok dikabuti juga tidak diolah berat: tampil seperti aslinya (pantai, kota, ruangan)
  vec2 uo=abs(mod((p-B.xy)/B.zw+1.,2.)-1.); vec3 ori=texture(tB,clamp(uo,.002,.998)).rgb; r=mix(r,mix(vec3(Y(ori)),ori,min(1.,.35+warna*1.5)),polos);
  vec2 c2=awan(p*vec2(.7,1.0)+vec2(.57,.12),.72-.62*st(body.w+.10,.82,y)); float dekat=st(body.w+.02,body.w+.28,y);
  r=mix(r,awanWarna(c2.y,senja*(1.-st(.55,1.,y)*.6)),clamp(c2.x*dekat*kabut*.95,0.,.97));
  // orangnya
  vec2 u=(p-Q.xy)/Q.zw; vec4 w=texture(tW,u); float M=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?0.:w.a;
  M*=mix(1.,st(0.,.07,u.y),cut.w)*mix(1.,st(0.,.06,u.x),cut.x)*mix(1.,st(0.,.06,1.-u.x),cut.y)*mix(1.,1.-st(body.z-.085,body.z-.012,y+(texture(tF,p*1.3).r-.5)*.07),cut.z*st(.0,.02,1.02-body.z)); // tepi potongan foto larut ke kabut
  float sun=0.;
  if(M>0.){
    vec4 pm=texture(tM,u); vec3 c=mix(w.rgb,texture(tP,u).rgb,st(.82,.995,pm.g))/tint;
    c*=mix(1.,min(1.,(Y(w.rgb/tint)*1.1+.015)/max(Y(c),.01)),1.-st(.90,.995,pm.b)); // cahaya dari belakang di foto lama jadi garis terang di pinggir badan: diredam
    c*=max(Y(c)-pudar.x,0.)*pudar.y/max(Y(c),.01); float cy=Y(c), N=clamp((cy/pudar.y+pudar.x-toneP.x)/(toneP.y-toneP.x),0.,1.), lip=clamp((N-pm.r)/toneP.z,-1.4,1.4), kulit=pm.a;
    float chin=body.x, head=body.y, foot=body.z; vec4 nz=texture(tF,p*1.4+.2); float robek=nz.r*.65+texture(tF,p*4.3+.37).r*.35-.5; // robek = pinggiran tidak rata seperti kabut
    float masuk=st(chin+head*.02,chin+head*.42,y+(nz.b-.5)*head*.25);
    // kepala dan kulit tetap asli, bajunya dibuat gelap seperti melawan cahaya
    float baju=st(chin-head*.05,chin+head*.35,y)*(1.-kulit); vec3 org=c*mix(1.,kain,baju); org*=1.-.20*kulit*masuk; org*=1.+.30*lip*baju; org=mix(org,vec3(Y(org)),.45*baju); org=mix(vec3(Y(org)),org,min(1.,.35+warna*1.3));
    // gunung, lalu pemandangan kedua di bawahnya
    // Gambarnya ikut melengkung menurut lipatan kain, seperti sablon di baju sungguhan
    vec4 bn=texture(tL,u); vec2 gx=vec2(.010/Q.z,0.), gy=vec2(0.,.010/Q.w), lk=vec2(texture(tL,u+gx).b-texture(tL,u-gx).b,texture(tL,u+gy).b-texture(tL,u-gy).b)/toneP.z; vec2 pk=p+clamp(lk,-1.,1.)*.004*masuk;
    float sa,na,ia,sc,nc,ic; vec3 v=view(tA,tAm,A,farA,nearA,castA,.42,2.,pk,cahaya*2.1,sa,na,ia), v2=view(tB,tBm,C,farB,nearB,castB,.20,1.,pk,0.,sc,nc,ic)*.62;
    float low=more<5.?max((1.-sc)*ic,(1.-ia)*step(A.y+A.w*.5,y)):0.; // yang di depan menutupi yang di belakang
    v=mix(v,v2,low); sa=mix(sa,sc,low); ia=mix(ia,ic,low); na*=1.-low;
    // Menyatu ke kain: yang gelap di gunungnya tembus ke bajunya (kancing, jahitan, lipatan tetap kelihatan), yang terang mewarnai kainnya.
    // Lengannya di depan, jadi gunungnya lewat di belakang dan kena bayangannya. Ke pinggir badan makin pudar
    float lengan=bn.r, muka=bn.a; kulit=max(kulit,muka); float teduhL=textureLod(tL,u-vec2(.004,.022),3.5).r*(1.-lengan), kr=0., kn=0.; for(float i=1.;i<5.5;i++){ vec2 d=vec2(head*.055*i/Q.z,0.); kr+=textureLod(tL,u-d,2.5).r*.2; kn+=textureLod(tL,u+d,2.5).r*.2; }
    float dekatL=max(kr,kn), sampingL=max(lengan,st(.0,1.,dekatL+robek*4.2*dekatL*(1.-dekatL))); // dekat lengan kiri-kanan gunungnya pudar pelan-pelan, terus sampai ke lengannya. Jangan dikali terpisah: di perbatasannya jadi garis
    v+=hue(vec3(.030,.034,.042))*na; v*=1.75/(1.+.55*max(1.75*Y(v)-.62,0.)); v*=exp2(lip*.50)*(.84+.26*N)*(1.-.45*teduhL)*mix(1.12,.72,(1.-low)*st(A.y+A.w*.02,A.y+A.w*.02+(foot-chin)*.55,y)*step(0.,A.y+A.w));
    vec2 um=clamp((pk-A.xy)/A.zw,.002,.998); float bukit=mix(textureLod(tAm,um,3.+2.6*polos).r,0.,low); // pinggir gunungnya larut ke kain, bukan guntingan
    float isi=masuk*gunung*(1.-sa)*(1.-st(.04*(1.-polos),.60,bukit+robek*2.6*bukit*(1.-bukit)))*ia*(1.-kulit)*(1.-mix(.90,.94,lengan)*sampingL)*mix(.25,1.,st(.50,1.,bn.g+(nz.r-.5)*.45)); 
    vec3 tembus=org+v*(1.-org), bd=mix(org,mix(tembus,v,.45),isi);
    // Kabut di punggung gunungnya: di belakang puncaknya, di depan kedua sisinya. Jadi puncaknya muncul dari kain dan sisinya hilang ke kabut, tidak ada garis atap
    float luas=.5*(textureLod(tAm,um,5.2).r+textureLod(tAm,um,6.4).r), sisi=st(.22,.95,abs(p.x-pusat.x+(nz.g-.5)*pusat.z*.5)/pusat.z), bawah=textureLod(tL,u+vec2(0.,.030),3.6).r, dasar=st(.06,.80,bawah+robek*3.4*bawah*(1.-bawah))*(1.-lengan);
    vec2 c5=awan(p*vec2(1.35,1.9)+vec2(.67,.21),.56-.46*sisi); float punggung=st(.04,.40,luas)*(1.-st(.70,.99,luas))*(1.-low)*c5.x*mix(mix(.10,1.,sisi),mix(.55,1.,sisi),sa)*(1.-.45*lengan)*(1.-kulit);
    punggung=max(punggung,dasar*(1.-sa)*ia*(1.-low)*awan(p*vec2(1.6,2.4)+vec2(.13,.58),.34).x*.80*(1.-.9*sampingL)+2.4*sampingL*(1.-sampingL)*(1.-sa)*ia*(1.-low)*awan(p*vec2(1.9,2.1)+vec2(.41,.12),.36).x)*masuk*st(.35,.9,bn.g+.1);
    bd=mix(bd,awanWarna(c5.y,senja)*(.55+.38*c5.y),clamp(punggung*kabut*1.1,0.,.9));
    // kabut di sela gunung dan lapisan depannya, di puncaknya, dan makin tebal ke bawah
    vec2 c3=awan(p*vec2(1.3,1.5)+vec2(.31,.77),.44); vec4 lebar=textureLod(tAm,clamp((p-A.xy)/A.zw,.002,.998),4.6); float na0=lebar.a*(1.-low), sela=st(.02,.55,na0)*(1.-na), lereng=st(chin+head*1.2,foot,y);
    float kb=c3.x*(1.-max(kulit*.8,muka))*(1.-.75*sampingL)*masuk*clamp(.95*sela*ia+.55*lereng*(1.-na*.7)+(1.-ia)*st(A.y+A.w*.6,A.y+A.w,y)*.8
      +(more<5.?1.1*(1.-low)*st(A.y+A.w*.70,A.y+A.w*.92,y)+.7*st(more-.16,more-.02,y)*(1.-st(more,more+.05,y)):0.),0.,1.);
    bd=mix(bd,awanWarna(c3.y,senja)*.92,clamp(kb*kabut,0.,.95));
    // cahaya matahari dari kiri menyapu pinggir badannya
    vec2 g=vec2(texture(tM,u+vec2(.008/Q.z,0.)).b-texture(tM,u-vec2(.008/Q.z,0.)).b,texture(tM,u+vec2(0.,.008/Q.w)).b-texture(tM,u-vec2(0.,.008/Q.w)).b);
    sun=clamp(dot(g,normalize(vec2(.9,.45)))*1.5,0.,1.)*(1.-st(.985,1.,pm.b)*.8)*cahaya; bd+=hue(mix(vec3(1.,.90,.80),vec3(1.,.58,.28),panas))*sun*(.05+.8*Y(bd))*(1.-kb);
    // Kabut lembah di luar badan diteruskan ke dalam badannya: awannya sama, jadi tidak ada garis badan yang memotong kabut
    bd=mix(bd,awanWarna(c2.y,senja*(1.-st(.55,1.,y)*.6)),clamp(c2.x*dekat*kabut*.95,0.,.97)*st(chin+head*1.1,min(foot,1.)-.03,y)*(1.-max(.5*kulit,muka)));
    r=mix(r,bd,M);
  }
  // awan depan menelan bawah badan
  vec2 c4=awan(p*vec2(.85,1.1)+vec2(.23,.05),.80-.62*st(.70,1.02,y)); r=mix(r,awanWarna(c4.y,senja*.55)*.96,clamp(c4.x*st(.62,.80,y)*kabut*.98,0.,.97));
  r=mix(r,awanWarna(.35,0.),.45*st(.80,1.02,y)*min(1.,kabut));
  if(front>.5){ float sd,nd,ad; vec3 d=front<1.5?view(tA,tAm,D,farA,nearA,castA,.34,0.,p,0.,sd,nd,ad):view(tB,tBm,D,farB,nearB,castB,.34,0.,p,0.,sd,nd,ad); float dd=nd*st(D.y,D.y+D.w*.22,y)*(1.-polos); d=mix(d,hue(vec3(.42,.47,.55)),.10+.22*c4.x*min(1.,kabut)); r=mix(r,d,st(.35,.65,dd)); } // pinggir atas lapisan depan pudar: di foto yang pohonnya sampai ke atas tadinya jadi kotak
  // satu nada: bayangan agak dingin, pinggir foto sedikit lebih gelap
  float L=Y(r); r+=(1.-L)*vec3(-.008,.0,.014)*min(1.,warna*2.); r=mix(r,r*r*(3.-2.*r),.18); vec2 z=(uv-.5)*vec2(1.25,1.4); r*=1.-.14*st(.55,1.1,length(z));
  r+=(${ACAK})/255.;
  o=vec4(pow(clamp(r,0.,1.),vec3(exp2(-terang))),1.); }`;
  // Awan sekali jadi: r = tebal (gumpalan besar dirobek pusaran, ditambah gumpalan kecil), g = sisi yang kena cahaya dari kiri atas, b = acak halus. Ujungnya nyambung
  const CLOUD = HEAD + `uniform sampler2D tN;
// texture dihaluskan sendiri: penghalus bawaan GPU cuma 256 langkah, di pola halus jadi garis-garis
vec4 T(vec2 p){ vec2 q=p*512.-.5, i=floor(q), f=q-i; f=f*f*(3.-2.*f); return texture(tN,(i+f+.5)/512.); }
float h(vec2 p){ vec4 w=T(p), v=T(p*3.+w.zw*.05); vec2 q=p+(w.xy-.5)*.11+(v.xy-.5)*.035; vec4 z=T(q*4.+.31); q+=(z.xy-.5)*.012;
  float a=T(q).z, b=T(q*2.+.5).w, c=T(q*4.+.2).x; return a*.60+(1.-abs(2.*b-1.))*.18+(1.-abs(2.*c-1.))*.08+z.z*.09+T(q*9.).y*.05; }
void main(){ float a=h(uv), l=0.; vec2 d=normalize(vec2(-.75,-.65)); for(int i=0;i<5;i++){ float e=.011*pow(1.75,float(i)); l+=(a-h(uv+d*e))*(1.2-.12*float(i)); }
  o=vec4(st(.22,.80,a),clamp(.46+l*1.15,0.,1.),texture(tN,uv*1.).x,1.); }`;
  const VERT = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`;

  // Acak dasar: 4 pola yang bisa disambung tanpa kelihatan batasnya
  let grain;
  function noise(S = 512) {
    if (grain) return grain;
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, o = new Uint8Array(S * S * 4);
    for (let c = 0; c < 4; c++) {
      const f = new Float32Array(S * S);
      for (let q = 3, g = 1; q <= 192; q *= 2, g *= 0.55) {
        const grid = Float32Array.from({ length: q * q }, rnd), ease = t => t * t * t * (t * (t * 6 - 15) + 10);
        for (let y = 0; y < S; y++) { const v = y * q / S, j = v | 0, fy = ease(v - j), j1 = (j + 1) % q; for (let x = 0; x < S; x++) { const u = x * q / S, i = u | 0, fx = ease(u - i), i1 = (i + 1) % q; f[y * S + x] += g * ((grid[j * q + i] * (1 - fx) + grid[j * q + i1] * fx) * (1 - fy) + (grid[j1 * q + i] * (1 - fx) + grid[j1 * q + i1] * fx) * fy); } }
      }
      const [a, b] = share(f, 0.01, 0.99);
      for (let i = 0; i < f.length; i++) o[i * 4 + c] = clamp((f[i] - a) / (b - a)) * 255;
    }
    return grain = o;
  }

  class Renderer {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
      if (!gl) throw new Error('Perangkat ini belum bisa menggabung foto');
      const make = code => {
        const p = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, code]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Perangkat ini belum bisa menggabung foto');
        return p;
      };
      gl.bindVertexArray(gl.createVertexArray());
      // Awannya digambar sekali ke gambar 1024 x 1024, lalu dipakai berulang supaya menggesernya tetap lancar
      const S = 1024, sky = make(CLOUD), tex = gl.createTexture(), fbo = gl.createFramebuffer();
      this.has = {}; this.p = sky; gl.useProgram(sky); this.put('tN', noise(), 512, 512, true);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, S, S);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.viewport(0, 0, S, S); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.p = make(FRAG); gl.useProgram(this.p); this.has = { tN: this.has.tN, tF: { slot: 1, tex } }; gl.uniform1i(this.at('tF'), 1);
    }
    at(n) { return this.gl.getUniformLocation(this.p, n); }
    // Gambar atau peta cuma dikirim ulang ke GPU kalau memang berganti
    put(name, data, w, h, tile) {
      const gl = this.gl, old = this.has[name];
      if (old?.data === data) return;
      const slot = old?.slot ?? Object.keys(this.has).length, tex = old?.tex ?? gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, tex);
      w ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, tile ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, tile ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(this.at(name), slot);
      this.has[name] = { data, slot, tex };
    }
    // side = tinggi gambar dalam piksel
    draw({ P, A, B }, k, side) {
      const gl = this.gl, m = place(P, A, B, k), W = Math.round(side * m.asp), H = Math.round(side), set = (n, v) => gl[`uniform${v.length}fv`](this.at(n), v);
      if (gl.canvas.width !== W || gl.canvas.height !== H) { gl.canvas.width = W; gl.canvas.height = H; }
      gl.viewport(0, 0, W, H);
      this.put('tP', P.tex); this.put('tW', P.wear, P.w, P.h); this.put('tM', P.map, P.w, P.h); this.put('tL', P.form, P.w, P.h);
      this.put('tA', A.tex); this.put('tAm', A.map, A.w, A.h); this.put('tB', B.tex); this.put('tBm', B.map, B.w, B.h);
      const dark = P.lo > 0.04 ? Math.min(0.3, P.lo * 0.85) : 0, cloth = Math.min(1, (0.17 / Math.max(P.mid, 0.02)) ** 0.75);
      for (const [n, v] of Object.entries({ Q: m.Q, A: m.A, B: m.B, C: m.C, D: m.D, toneP: [P.lo, P.hi, P.fold], farA: A.far, nearA: A.near, castA: A.cast, farB: B.far, nearB: B.near, castB: B.cast, tint: P.cast, body: [m.chin, m.head, m.foot, m.line], k: [Math.min(1, k.gunung / 70 * 0.95), k.kabut / 100, k.cahaya / 100, 0], asp: [m.asp], more: [m.more], warna: [k.warna / 100 * 1.15], terang: [k.terang / 100], front: [m.front], cut: m.cut, pudar: [dark, clamp(Math.min(P.hi, 0.75) / Math.max(0.05, P.hi - dark), 1, 1.6)], live: [B.live], pusat: [m.A[0] + A.peak.x * m.A[2], m.A[1] + A.peak.y * m.A[3], P.chest ? P.chest.w * m.Q[2] * 0.62 : (P.r - P.l) * m.Q[2] * 0.5], kain: [cloth], panas: [clamp((k.cahaya - 28) / 30)], polos: [clamp((0.75 - B.kabut) * 4)] })) set(n, v);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return m;
    }
    free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.gl.canvas.width = this.gl.canvas.height = 1; }
  }
  /* ---------- editor otomatis ---------- */
  // Seperti Juri.edit di editor biasa: beberapa versi kecil dicoba di foto ini, dilihat hasilnya, lalu dipilih. Kembali { kabut, cahaya, warna, terang }
  //   cahaya = matahari jingganya cuma kuat kalau pemandangannya memang hangat, kabut = setebal mungkin asal tidak menutup muka,
  //   warna = kepekatan hasilnya dijaga di tengah, terang = muka dan seluruh fotonya tidak kegelapan atau keterangan
  const KECIL = 260;
  function atur(r, parts, k) {
    const { P, B } = parts, rata = v => v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0;
    const coba = ubah => {
      const m = r.draw(parts, { ...k, terang: 0, ...ubah }, KECIL), { gl } = r, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, d = new Uint8ClampedArray(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
      return { m, w, h, d, ...Cek.lab(d, w, h) };
    };
    const c = Engine.fit(B.tex, 160), s = Cek.lab(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, c.width, c.height), hi = Cek.at(s.L, 0.7);
    const cahaya = Math.round(28 + 30 * smooth(-0.01, 0.05, rata([...s.b].filter((_, i) => s.L[i] > hi))));
    // Titik muka: kulit orangnya dari leher ke atas (letak dagu di foto yang sangat dekat sering kekecilan). Barisan readPixels mulai dari bawah
    const bersih = coba({ cahaya, kabut: 0 }), { m, w, h } = bersih, muka = []; let kepala = 0;
    for (let i = 0; i < w * h; i++) {
      const y = 1 - ((i / w | 0) + 0.5) / h, u = Math.floor(((i % w + 0.5) / w * m.asp - m.Q[0]) / m.Q[2] * P.w), v = Math.floor((y - m.Q[1]) / m.Q[3] * P.h), j = (v * P.w + u) * 4;
      if (y < m.chin + m.head * 0.6 && u >= 0 && v >= 0 && u < P.w && v < P.h && P.wear[j + 3] > 200) { kepala++; if (P.map[j + 3] > 128 || P.form[j + 3] > 128) muka.push(i); }
    }
    const hadap = muka.length > kepala * 0.3; // yang membelakangi kamera tidak dipaksa terang
    // Kabut cuma dipasang kalau suasana latarnya cocok (kabutCocok). Kalau cocok, dipilih setebal mungkin yang tidak menutup muka
    let kabut = 0, akhir = bersih;
    for (kabut of B.kabut < 0.5 ? [0] : B.kabut < 0.75 ? [30, 22, 14] : [50, 38, 26, 14]) {
      akhir = coba({ cahaya, kabut });
      if (Cek.at(muka.length ? muka.map(i => Math.hypot(akhir.L[i] - bersih.L[i], 2 * (akhir.a[i] - bersih.a[i]), 2 * (akhir.b[i] - bersih.b[i]))) : [0], 0.92) < 0.07) break;
    }
    const warna = Math.round(k.warna * clamp(0.034 / Math.max(0.01, Cek.chroma(akhir)), 0.85, 1.25));
    akhir = coba({ cahaya, kabut, warna });
    let terang = 0, best = Infinity;
    for (const t of [0, 6, -6, 12, -12]) {
      const L = Cek.lab(akhir.d.map((v, i) => i % 4 === 3 ? v : 255 * (v / 255) ** 2 ** (-t / 100)), w, h).L, luar = (v, a, b) => Math.max(0, a - v, v - b);
      const biaya = luar(Cek.at(L, 0.5), 0.5, 0.64) + (hadap ? 1.3 * luar(Cek.at(muka.map(i => L[i]), 0.5), 0.52, 0.72) : 0) + Math.abs(t) / 1500;
      if (biaya < best) { best = biaya; terang = t; }
    }
    return { kabut, cahaya, warna, terang };
  }
  const DEF = { gunung: 70, kabut: 50, cahaya: 45, warna: 45, terang: 0, ox: 0, oy: 0, os: 50, ax: 0, ay: 0, as: 50, bx: 0, by: 0, bs: 50 };
  return { person, scene, pick, atur, ciri, Renderer, DEF };
})();

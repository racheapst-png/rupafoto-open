// Pilih benda: dari ketukan, coretan, atau lingkaran jari, tebak benda yang dimaksud lalu buat areanya.
// Modelnya MagicTouch (lihat tflite.mjs), dihitung saraf.js di perangkat. Langit, air, tanah, dan tanaman memakai area dari spots.js.
const Pilih = (() => {
  const N = 512; // sisi gambar yang dibaca modelnya
  const count = (m, f) => { let n = 0; for (let i = 0; i < m.length; i++) if (f(m[i], i)) n++; return n; };
  // Kotak foto [x, y, lebar, tinggi] dalam titik area dibaca model dengan titik tunjuk (x, y). Hasilnya seukuran area.
  async function touch(src, w, h, [bx, by, bw, bh], x, y) {
    const k = N / Math.max(bw, bh), W = Math.round(bw * k), H = Math.round(bh * k), c = Gpu.canvas(W, H), g = c.getContext('2d', { willReadFrequently: true }), s = src.width / w;
    g.imageSmoothingQuality = 'high'; Gpu.cut(g, src, bx * s, by * s, bw * s, bh * s, 0, 0, W, H);
    const { data: d } = g.getImageData(0, 0, W, H), X = (x - bx) / bw * W | 0, Y = (y - by) / bh * H | 0, px = new Uint8ClampedArray(N * N * 4);
    Gpu.drop(c);
    // Titiknya ditulis di kanal keempat sebagai tanda tambah selebar 3 piksel, lalu semuanya dilar jadi persegi, pojok ke pojok, sama seperti waktu modelnya dilatih
    for (let i = 3; i < d.length; i += 4) d[i] = 0;
    for (const [u, v] of [[X, Y], [X - 1, Y], [X + 1, Y], [X, Y - 1], [X, Y + 1]]) if (u >= 0 && v >= 0 && u < W && v < H) d[(v * W + u) * 4 + 3] = 255;
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i * W / N, v = j * H / N, a = u | 0, b = v | 0, fx = u - a, fy = v - b, p = (b * W + a) * 4, r = a < W - 1 ? 4 : 0, q = b < H - 1 ? W * 4 : 0;
      for (let k = 0; k < 4; k++, o++) px[o] = (d[p + k] * (1 - fx) + d[p + r + k] * fx) * (1 - fy) + (d[p + q + k] * (1 - fx) + d[p + q + r + k] * fx) * fy;
    }
    const [[f]] = (await Saraf.run('benda', px, N, N).catch(e => { console.error(e); throw new Error('Pemilih benda gagal dimuat, cek koneksi lalu coba lagi'); })).list, o = new Float32Array(w * h);
    for (let j = Math.ceil(by); j < Math.min(h, by + bh); j++) for (let i = Math.ceil(bx); i < Math.min(w, bx + bw); i++) {
      const u = clamp((i + 0.5 - bx) / bw * N - 0.5, 0, N - 1.001), v = clamp((j + 0.5 - by) / bh * N - 0.5, 0, N - 1.001), a = u | 0, b = v | 0, p = b * N + a, fx = u - a, fy = v - b;
      o[j * w + i] = (f[p] * (1 - fx) + f[p + 1] * fx) * (1 - fy) + (f[p + N] * (1 - fx) + f[p + N + 1] * fx) * fy;
    }
    return o;
  }
  function bounds(m, w) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    m.forEach((v, i) => { if (v > 0.5) { const x = i % w, y = i / w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  }
  // Kotak yang sama tengahnya, dibesarkan, lalu dijaga tetap di dalam foto
  const around = ([x, y, bw, bh], side, w, h) => { const W = Math.min(w, side), H = Math.min(h, side); return [clamp(x + bw / 2 - W / 2, 0, w - W), clamp(y + bh / 2 - H / 2, 0, h - H), W, H]; };
  const alike = (a, b) => count(a, (v, i) => v > 0.5 && b[i] > 0.5) / Math.max(1, count(a, (v, i) => v > 0.5 || b[i] > 0.5));
  // Seberapa ragu tepinya: benda sungguhan tegas, bercak di langit atau air kabur
  const vague = m => count(m, v => v > 0.15 && v < 0.85) / Math.max(1, count(m, v => v > 0.5));

  const FLAT = ['langit', 'air', 'tanah', 'tanaman'];
  // Beda warna benda dengan bagian lain dari hamparan yang sama di sekitarnya, dibagi ragam warna hamparan itu
  function apart(area, m, s) {
    const { w, h, ch } = area, b = bounds(m, w), [x, y, bw, bh] = around(b, Math.max(b[2], b[3]) * 2 + 20, w, h), A = [0, 0, 0, 0], B = [0, 0, 0, 0], sq = [0, 0, 0];
    for (let j = y | 0; j < y + bh && j < h; j++) for (let i = x | 0; i < x + bw && i < w; i++) {
      const o = j * w + i, t = m[o] > 0.5 ? A : m[o] < 0.1 && s[o] > 0.5 ? B : null;
      if (!t) continue;
      t[3]++;
      ch.forEach((c, k) => { t[k] += c[o]; if (t === B) sq[k] += c[o] * c[o]; });
    }
    if (B[3] < A[3] * 0.05) return 0; // hampir seluruh hamparannya terpilih: memang hamparan itu maksudnya
    let far = 0;
    for (let k = 0; k < 3; k++) { const p = A[k] / A[3], q = B[k] / B[3]; far += (p - q) ** 2 / (Math.max(0, sq[k] / B[3] - q * q) + (k ? 0.00015 : 0.0012)); }
    return Math.sqrt(far);
  }

  // Potongan area yang tersambung ke titik itu. gap = celah yang masih dianggap nyambung, misalnya kolam di balik batang pohon.
  function piece(m, w, h, at, gap = 0) {
    const wide = gap ? Spots.box(Float32Array.from(m, v => v > 0.5 ? 1 : 0), w, h, gap) : m, on = i => wide[i] > (gap ? 0.02 : 0.5), seen = new Uint8Array(w * h), todo = [at];
    seen[at] = 1;
    while (todo.length) {
      const i = todo.pop(), x = i % w;
      for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j !== false && j >= 0 && j < seen.length && !seen[j] && on(j)) { seen[j] = 1; todo.push(j); }
    }
    return Float32Array.from(m, (v, i) => seen[i] ? v : 0);
  }

  // Satu titik jadi satu benda, atau satu hamparan (langit, air, tanah, tanaman) bila tidak ada benda di situ
  async function one(src, area, { x, y }) {
    const { w, h, list } = area, at = (y | 0) * w + (x | 0), long = Math.max(w, h);
    let m = await touch(src, w, h, [0, 0, w, h], x, y), sure = m[at] > 0.5 ? vague(m) : 9;
    const b = sure < 9 && bounds(m, w), size = b ? Math.max(b[2], b[3]) : 0, near = [];
    // Benda kecil dibaca ulang dari dekat, tepinya jadi jauh lebih rapi. Yang meragukan dicoba dari dekat juga.
    if (b && size < long * 0.45) near.push(around(b, Math.max(size * 1.7, long * 0.1), w, h));
    if (sure > 0.3) near.push(around([x, y, 0, 0], long * 0.3, w, h));
    for (const box of near) {
      const t = await touch(src, w, h, box, x, y), v = t[at] > 0.5 ? vague(t) : 9, e = v < 9 && bounds(t, w);
      if (e && e[2] < box[2] * 0.97 && e[3] < box[3] * 0.97 && v < sure * 1.1 && (sure > 0.3 || alike(m, t) > 0.6)) { m = t; sure = v; }
    }
    const flat = list.find(a => FLAT.includes(a.id) && a.mask[at] > 127);
    if (!flat) return sure < 9 ? { m } : null;
    const S = Float32Array.from(flat.mask, v => v / 255), all = count(m, v => v > 0.5), other = list.filter(a => a !== flat && a.id !== 'latar' && a.id !== 'cahaya' && a.id !== 'pinggir');
    const thing = sure < 0.25 && count(m, (v, i) => v > 0.5 && other.some(a => a.mask[i] > 127)) < all * 0.4 && apart(area, m, S) > 1.3;
    return thing ? { m } : { m: flat.id === 'langit' ? S : piece(flat.id === 'tanaman' ? S : spread(area, S, at), w, h, at, Math.round(long / 40)), flat: true };
  }
  // Hamparan dilebarkan ke tetangga yang warnanya sama, misalnya salju atau pasir yang cuma dikenali separuh
  function spread({ w, h, ch, list }, S, at) {
    const r = Math.max(w, h) / 5, x = at % w, y = at / w | 0, own = [], block = list.filter(a => a.id !== 'latar' && a.id !== 'tanah');
    for (let i = 0; i < S.length; i++) if (S[i] > 0.7 && hypot(i % w - x, (i / w | 0) - y) < r) own.push(i);
    if (own.length < 30) return S;
    const at3 = ch.map((c, k) => { const m = own.reduce((t, i) => t + c[i], 0) / own.length; return [m, own.reduce((t, i) => t + (c[i] - m) ** 2, 0) / own.length + (k ? 0.00006 : 0.0009)]; });
    const like = Float32Array.from(S, (_, i) => block.some(a => a.mask[i] > 100) ? 0 : ch.reduce((t, c, k) => t + (c[i] - at3[k][0]) ** 2 / at3[k][1], 0) < 5 ? 1 : 0);
    return Spots.box(like, w, h, 2).map((v, i) => Math.max(S[i], clamp(v * 2.2 - 0.9, 0, 1)));
  }

  const span = p => p.slice(1).reduce((s, q, i) => s + hypot(q.x - p[i].x, q.y - p[i].y), 0);
  // Titik dengan jarak sama di sepanjang coretan
  function even(p, n) {
    const step = span(p) / (n - 1), o = [p[0]];
    let left = step;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], d = hypot(b.x - a.x, b.y - a.y);
      for (; left <= d && d; left += step) o.push({ x: a.x + (b.x - a.x) * left / d, y: a.y + (b.y - a.y) * left / d });
      left -= d;
    }
    return o;
  }
  // Isi lingkaran bila coretannya menutup, kalau bukan lingkaran null
  function loop(p, w, h) {
    const X = p.map(q => q.x), Y = p.map(q => q.y), bw = Math.max(...X) - Math.min(...X), bh = Math.max(...Y) - Math.min(...Y), a = p[0], z = p.at(-1);
    let sum = 0;
    p.forEach((q, i) => { const r = p[(i + 1) % p.length]; sum += q.x * r.y - r.x * q.y; });
    if (hypot(a.x - z.x, a.y - z.y) > hypot(bw, bh) * 0.35 || Math.abs(sum) / 2 <= Math.max(60, bw * bh * 0.45)) return null; // coretan bolak-balik bukan lingkaran
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = w; c.height = h;
    p.forEach(q => g.lineTo(q.x, q.y)); g.fill();
    const d = g.getImageData(0, 0, w, h).data;
    return Float32Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] / 255);
  }
  const join = (a, b) => { b.forEach((v, i) => { if (v > a[i]) a[i] = v; }); return a; };

  // Dilingkari: benda yang ada di dalamnya. Kalau yang dilingkari cuma sebagian benda, ambil bagian itu saja.
  async function inside(src, area, Q) {
    const { w, h } = area, b = bounds(Q, w), box = around(b, Math.max(b[2], b[3]) * 1.5, w, h), all = count(Q, v => v > 0.5), got = new Float32Array(w * h);
    const soft = Spots.box(Q, w, h, 2), line = count(soft, v => v > 0.2 && v < 0.8), back = new Float32Array(w * h);
    for (const [u, v] of [[0.5, 0.5], [0.5, 0.22], [0.5, 0.78], [0.2, 0.5], [0.8, 0.5], [0.33, 0.33], [0.67, 0.67]]) {
      const x = b[0] + b[2] * u, y = b[1] + b[3] * v, at = (y | 0) * w + (x | 0);
      if (Q[at] < 0.5 || got[at] > 0.5 || back[at] > 0.5) continue;
      const m = await touch(src, w, h, box, x, y), size = count(m, k => k > 0.5), hit = count(m, (k, i) => k > 0.5 && Q[i] > 0.5);
      if (m[at] < 0.5 || hit < all * 0.03) continue;
      if (count(m, (k, i) => k > 0.5 && soft[i] > 0.2 && soft[i] < 0.8) > line * 0.6) join(back, m); // menyentuh hampir seluruh garisnya = latar
      else if (hit > size * 0.6 ? vague(m) < 0.35 : u === 0.5 && v === 0.5) join(got, m);
    }
    return count(got, v => v > 0.5) ? got.map((v, i) => Math.min(v, soft[i] * 2)) : Q;
  }

  // pts = jejak jari dalam titik area, now = yang sudah terpilih (0..1). Kembali pilihan yang baru, atau null bila tidak ketemu.
  async function find(src, area, pts, now) {
    const { w, h } = area, long = Math.max(w, h), spot = p => (p.y | 0) * w + (p.x | 0);
    const path = pts.map(p => ({ x: clamp(p.x, 0, w - 1), y: clamp(p.y, 0, h - 1) })), tap = span(path) < long * 0.025, Q = !tap && loop(path, w, h), list = tap ? [path[0]] : even(path, 20);
    let m = null;
    if (Q) m = await inside(src, area, Q);
    else {
      // Dicoret: semua benda yang kena. Hamparan di sela-selanya baru ikut kalau memang itu yang dicoret.
      let left = list;
      const things = [], flats = [], hits = t => list.filter(q => t[spot(q)] > 0.5).length;
      for (let k = 0; k < 7 && left.length && (!k || left.length > list.length * 0.08); k++) {
        const p = left[left.length >> 1], t = await one(src, area, p);
        if (t && hits(t.m) >= list.length * 0.08) (t.flat ? flats : things).push(t.m);
        left = left.filter(q => q !== p && !(t?.m[spot(q)] > 0.5));
      }
      const sum = a => a.length ? a.reduce(join, new Float32Array(w * h)) : null, a = sum(things), b = sum(flats);
      m = a && b ? hits(a) >= list.length * 0.3 ? a : b : a ?? b;
    }
    if (!m || !count(m, v => v > 0.5)) return null;
    // Yang ditunjuk sudah terpilih berarti maksudnya dikeluarkan
    const had = Q ? count(m, (v, i) => v > 0.5 && now[i] > 0.5) / count(m, v => v > 0.5) : list.filter(p => now[spot(p)] > 0.5).length / list.length;
    if (had <= 0.6) return now.map((v, i) => Math.max(v, m[i]));
    // Dilebarkan sedikit, lalu serpihan yang menempel di tepinya ikut dibuang
    const wide = Spots.box(m, w, h, 2).map(v => Math.min(1, v * 3)), rest = now.map((v, i) => v * (1 - wide[i])), near = Spots.box(wide, w, h, 4), size = count(m, v => v > 0.5), seen = new Uint8Array(w * h);
    for (let i = 0; i < rest.length; i++) if (rest[i] > 0.5 && !seen[i]) {
      const bit = piece(rest, w, h, i);
      let n = 0, by = false;
      bit.forEach((v, j) => { if (v > 0.5) { seen[j] = 1; n++; by ||= near[j] > 0; } });
      if (by && n < size * 0.05) bit.forEach((v, j) => { if (v > 0.5) rest[j] = 0; });
    }
    return rest;
  }

  return { find, touch };
})();

// Pertajam wajah: GFPGAN 1.4 (Tencent ARC, Apache 2.0), 68 MB, dihitung di perangkat lewat prosesor, di jalur sendiri.
// Model ini MENEBAK detail yang hilang. Supaya tetap orang yang sama, hasilnya dikunci ke foto aslinya piksel demi piksel:
// kalau hasilnya diburemkan lagi seburem fotonya, warna dan terangnya harus sama. Selisihnya dikembalikan.
// Berkas yang sama dipakai dua kali: di halaman untuk menempatkan wajahnya, di jalur sendiri untuk menghitung.
const Wajah = (() => {
  const N = 512; // wajahnya dilihat di kotak 512 x 512, mata, hidung dan mulutnya selalu di tempat yang sama
  /* ---------- hitungan ---------- */
  // Susunan berkasnya ada di wajah.mjs. Bobot dibuka per lapis lalu langsung dilepas, supaya memorinya cukup di HP
  // Hasil antara langsung dilepas begitu dipakai, tidak menunggu satu langkah selesai. Puncak memorinya jauh lebih kecil, supaya tab di HP tidak ditutup sistemnya
  const use = (t, fn) => { const r = fn(t); if (r !== t) t.dispose(); return r; };
  // Isi tensor langsung di memori mesinnya. tf.slice, tf.split, dan tf.concat menyalin seluruh isinya dulu ke luar, ratusan MB di ukuran 512.
  // Pandangannya kosong begitu memorinya membesar, jadi selalu diambil sesudah semua tensornya dibuat
  const heap = t => tf.backend().typedArrayFromHeap(t), blank = shape => tf.engine().makeTensorFromTensorInfo(tf.backend().makeOutput(shape, 'float32'));
  const wadah = typeof document === 'undefined' ? new Float32Array(9 * 512 * 512) : null; // bobot satu lapis, dipakai ulang
  function paint(bin, px, tick) {
    let f = 4, b = 4 + new Uint32Array(bin, 0, 1)[0] * 4;
    const floats = n => { const v = new Float32Array(bin, f, n); f += n * 4; return v; }, bytes = (n, T = Int8Array) => { const v = new T(bin, b, n); b += n; return v; };
    const leak = x => tf.leakyRelu(x, 0.2), size = (x, n) => tf.image.resizeBilinear(x, [n, n], false, true);
    // style = kekuatan tiap lapis masuk. even = disamakan lagi supaya tidak meledak
    // to = x dibesarkan 2x dulu jadi to x to. Di ukuran besar dikerjakan per lajur (dilebihkan 2 baris di tiap tepinya, lalu dibuang), jadi yang sudah dibesarkan tidak pernah ada seutuhnya di memori
    function conv(x, inn, out, k, bias, style, even, to) {
      const s = floats(out), n = k * k * inn * out, q = bytes(n), w = wadah.subarray(0, n), sum = new Float64Array(out);
      for (let i = 0, at = 0; at < n; i = (i + 1) % inn) { const g = style ? style[i] : 1; for (let o = 0; o < out; o++, at++) { const v = w[at] = q[at] * s[o] * g; if (even) sum[o] += v * v; } }
      if (even) { const d = Float32Array.from(sum, v => Math.SQRT2 / Math.sqrt(v + 1e-8)); for (let at = 0; at < n; at++) w[at] *= d[at % out]; }
      const y = use(tf.tensor4d(w, [k, k, inn, out]), f => {
        const run = t => tf.conv2d(t, f, 1, 'same');
        if (!to) return run(x);
        if (to < 256) return use(size(x, to), run);
        const h = to / 2, step = h / 4, row = h * inn, all = blank([1, to, to, out]);
        for (let i = 0; i < 4; i++) {
          const a = Math.max(0, i * step - 2), e = Math.min(h, (i + 1) * step + 2), part = blank([1, e - a, h, inn]);
          heap(part).set(heap(x).subarray(a * row, e * row));
          const got = use(use(part, t => tf.image.resizeBilinear(t, [(e - a) * 2, to], false, true)), run), wide = to * out, from = (i * step - a) * 2 * wide;
          heap(all).set(heap(got).subarray(from, from + step * 2 * wide), i * step * 2 * wide); got.dispose();
        }
        return all;
      });
      return bias ? use(y, t => tf.add(t, tf.tensor1d(floats(out).slice()))) : y;
    }
    function linear(v, out) {
      const inn = v.length, s = floats(out), bias = floats(out), q = bytes(inn * out), r = new Float32Array(out);
      for (let o = 0, at = 0; o < out; o++) { let a = 0; for (let i = 0; i < inn; i++) a += q[at++] * v[i]; r[o] = a * s[o] + bias[o]; }
      return r;
    }
    const block = (x, inn, out, n) => {
      const up = n > x.shape[1] ? n : 0, a = use(conv(x, inn, inn, 3, true), leak); // yang mengecilkan tetap sekaligus
      const b = use(up ? use(a, t => conv(t, inn, out, 3, true, null, false, up)) : use(use(a, t => size(t, n)), t => conv(t, inn, out, 3, true)), leak);
      return use(up ? conv(x, inn, out, 1, false, null, false, up) : use(size(x, n), t => conv(t, inn, out, 1)), s => use(b, t => tf.add(t, s)));
    };
    const keep = fn => tf.tidy(fn), next = (old, fn) => { const r = keep(fn); old.dispose(); return r; };

    const DOWN = [32, 64, 128, 256, 256, 256, 256, 256], UP = [256, 256, 256, 256, 256, 128, 64, 32], DRAW = [512, 512, 512, 512, 512, 256, 128, 64], skips = [];
    let x = keep(() => leak(conv(tf.tensor4d(px, [1, N, N, 3]), 3, 32, 1, true)));
    for (let i = 0; i < 7; i++) { const y = keep(() => block(x, DOWN[i], DOWN[i + 1], 256 >> i)); if (!i) x.dispose(); skips.unshift(x = y); tick(0.03 * (i + 1)); }
    x = keep(() => leak(conv(x, 256, 256, 3, true)));
    // Dari gambar terkecil jadi 16 resep gaya
    const flat = x.dataSync(), code = new Float32Array(4096), look = new Float32Array(8192), s = floats(8192), bias = floats(8192), q = bytes(4096 * 4096, Uint8Array);
    for (let i = 0; i < 4096; i++) code[(i % 256) * 16 + (i >> 8)] = flat[i];
    for (let o = 0, at = 0; o < 8192; o++) { let a = 0; for (let i = 0; i < 4096; i += 2) { const v = q[at++]; a += ((v & 15) - 8) * code[i] + ((v >> 4) - 8) * code[i + 1]; } look[o] = a * s[o] + bias[o]; }
    const style = (i, out) => linear(look.subarray(i * 512, (i + 1) * 512), out);
    function styled(y, inn, out, i, n) { // y ikut dilepas di sini, dan dibesarkan dulu kalau belum n x n
      const g = style(i, inn), z = use(y, t => conv(t, inn, out, 3, false, g, true, n > t.shape[1] ? n : 0)), base = floats(out).slice(), much = floats(1)[0] * floats(1)[0];
      const noisy = use(z, t => tf.add(t, tf.tensor4d(Float32Array.from(bytes(n * n), v => v * much), [1, n, n, 1])));
      return use(use(noisy, t => tf.add(t, tf.tensor1d(base))), leak);
    }
    const color = (y, inn, i, old, n) => { const c = conv(y, inn, 3, 1, true, style(i, inn)); return old ? use(size(old, n), u => use(c, t => tf.add(t, u))) : c; };
    let y = keep(() => styled(tf.tensor4d(floats(8192).slice(), [1, 4, 4, 512]), 512, 512, 0, 4)), rgb = keep(() => color(y, 512, 1));
    for (let i = 0; i < 7; i++) {
      const n = 8 << i, c = UP[i + 1], inn = DRAW[i], out = DRAW[i + 1], skip = skips[i];
      const sum = keep(() => tf.add(x, skip)); x.dispose(); skip.dispose();
      x = next(sum, () => block(sum, UP[i], c, n));
      // Di berkasnya bobot scale dan shift ada di depan bobot y. Dilompati dulu dan dihitung belakangan, supaya tidak ikut mengisi memori selagi y dihitung
      const at = [f, b], once = 3 * 3 * c * c; f += 4 * c * 2 * 4; b += 4 * once;
      y = next(y, () => styled(y, inn, out, 1 + i * 2, n));
      const after = [f, b]; [f, b] = at;
      // Separuh lapis y yang belakang dikali scale lalu ditambah shift, langsung di tempatnya. fround = dibulatkan seperti di mesinnya
      for (const add of [false, true]) {
        const t = keep(() => use(use(conv(x, c, c, 3, true), leak), t => conv(t, c, c, 3, true))), v = heap(y), s = heap(t), half = out / 2;
        for (let i = half, j = 0; i < v.length; i += half) for (const e = i + half; i < e; i++, j++) v[i] = add ? v[i] + s[j] : Math.fround(v[i] * s[j]);
        t.dispose();
      }
      [f, b] = after;
      y = next(y, () => styled(y, out, out, 2 + i * 2, n));
      rgb = next(rgb, () => color(y, out, 3 + i * 2, rgb, n));
      tick([0.25, 0.28, 0.32, 0.38, 0.48, 0.66, 0.9][i]);
    }
    const r = rgb.dataSync().slice(); tf.dispose([x, y, rgb]);
    return r;
  }
  // Buremkan gambar N x N, c warna
  function blur(v, c, sigma) {
    const r = Math.ceil(sigma * 3), k = Float32Array.from({ length: r + 1 }, (_, i) => Math.exp(-i * i / 2 / sigma / sigma)), all = k.reduce((a, x, i) => a + (i ? 2 : 1) * x, 0), row = N * c;
    const pass = (a, step, line) => { // step = jarak tetangga, line = panjang baris searah itu
      const o = new Float32Array(a.length);
      for (let i = 0; i < a.length; i++) {
        const at = line === 1 ? i / row | 0 : (i % row) / c | 0; let t = a[i] * k[0];
        for (let j = 1; j <= r; j++) t += k[j] * (a[i - Math.min(j, at) * step] + a[i + Math.min(j, N - 1 - at) * step]);
        o[i] = t / all;
      }
      return o;
    };
    return pass(pass(v, c, 0), row, 1);
  }
  // Seburem apa fotonya: hasil yang tajam diburemkan bermacam-macam, dicari yang paling cocok dengan fotonya. Kasar dulu, lalu diteliti di sekitarnya
  function fuzzy(y, src) {
    const luma = v => Float32Array.from({ length: N * N }, (_, i) => v[i * 3] * 0.299 + v[i * 3 + 1] * 0.587 + v[i * 3 + 2] * 0.114), a = luma(y), b = luma(src); let best = [1e9];
    const test = s => {
      const d = blur(a, 1, s).map((v, i) => v - b[i]), wide = blur(d, 1, Math.max(12, 2 * s)); let e = 0;
      for (let v = 130; v < 440; v++) for (let u = 130; u < 382; u++) e += (d[v * N + u] - wide[v * N + u]) ** 2;
      if (e < best[0]) best = [e, s];
    };
    for (let s = 0.6; s < 15; s *= 1.4) test(s);
    for (const z of [0.84, 0.92, 1.09, 1.19].map(z => z * best[1])) test(z);
    return best[1];
  }
  function lock(y, src, sigma) {
    for (let n = 0; n < 3; n++) { const back = blur(blur(y, 3, sigma).map((v, i) => src[i] - v), 3, Math.max(0.5, sigma / 2)); y = y.map((v, i) => Math.min(255, Math.max(0, v + back[i]))); }
    return y;
  }
  if (typeof document === 'undefined') { // jalur sendiri
    let bin;
    onmessage = async ({ data: d }) => {
      try {
        if (d.bin) { importScripts('vendor/tf-wasm.js'); bin = d.bin; tf.wasm.setWasmPaths(new URL('vendor/wasm/', location.href).href); tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT', false); if (!await tf.setBackend('wasm')) throw 'wasm'; await tf.ready(); return postMessage({ done: true }); }
        const src = Float32Array.from({ length: N * N * 3 }, (_, i) => d.px[(i / 3 | 0) * 4 + i % 3]);
        if (d.y) { // tebakannya sudah ada, tinggal dikunci ke fotonya
          const out = new Uint8ClampedArray(N * N * 4).fill(255); lock(d.y, src, d.sigma).forEach((v, i) => out[(i / 3 | 0) * 4 + i % 3] = v);
          return postMessage({ done: true, out }, [out.buffer]);
        }
        const y = paint(bin, src.map(v => v / 127.5 - 1), at => postMessage({ at })).map(v => Math.min(255, Math.max(0, (v + 1) * 127.5)));
        postMessage({ done: true, y, sigma: fuzzy(y, src) }, [y.buffer]);
      } catch (e) { postMessage({ fail: String(e?.message ?? e) }); }
    };
    return;
  }

  /* ---------- di halaman ---------- */
  // Seburem apa wajahnya di kotak 512 itu. Lebar isinya kira-kira 135 / angka ini, dalam piksel. Kemiripannya diukur dengan ArcFace di wajah yang aslinya diketahui:
  // 32 piksel 0,88, 23 piksel 0,69, 20 piksel 0,59, dan 16 piksel 0,21 alias sudah jadi orang lain
  const FINE = 1.2, GUESS = 3.4, LOST = 7.8; // di bawah FINE sudah jelas, mulai GUESS diberi peringatan, mulai LOST tidak dipakai
  const SPOT = [[192.98, 239.95], [318.9, 240.19], [256.63, 314.02], [257.18, 371.28]], MOST = 6, FAIL = 'Alat pertajam wajah'; // SPOT = tempat mata, mata, hidung, mulut di kotaknya
  // Geser, putar dan ukuran yang paling pas: [a, b, x, y], titik (u, v) jadi (a u - b v + x, b u + a v + y)
  function fit(from) {
    const mid = l => [0, 1].map(i => l.reduce((a, p) => a + p[i], 0) / l.length), m = mid(from), t = mid(SPOT); let a = 0, b = 0, n = 0;
    from.forEach(([x, y], i) => { const u = x - m[0], v = y - m[1], p = SPOT[i][0] - t[0], q = SPOT[i][1] - t[1]; a += u * p + v * q; b += u * q - v * p; n += u * u + v * v; });
    a /= n; b /= n;
    return [a, b, t[0] - a * m[0] + b * m[1], t[1] - b * m[0] - a * m[1]];
  }
  // Dilihat sekali lagi dari dekat dan tegak: letak mata dan mulutnya jadi pas, dan yang ternyata bukan wajah dibuang (null). Wajah sungguhan yakinnya 0,75 ke atas, velg mobil 0,66
  async function closer(src, spots) {
    const [a, b, tx, ty] = fit(spots), z = 0.6, m = (1 - z) * N / 2, d = (a * a + b * b) * z, c = Gpu.canvas(N, N), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.setTransform(a * z, b * z, -b * z, a * z, tx * z + m, ty * z + m); g.drawImage(src, 0, 0);
    const off = ([x, y, w, h]) => Math.hypot(x + w / 2 - 0.5, y + h / 2 - 0.5), near = (await Scan.every(c)).sort((p, q) => off(p) - off(q))[0]; Gpu.drop(c);
    return near && off(near) < 0.15 && near[5] > 0.75 ? fit(near[4].map(([x, y]) => { const u = x * N - tx * z - m, v = y * N - ty * z - m; return [(a * u + b * v) / d, (a * v - b * u) / d]; })) : null;
  }
  async function model(step) {
    const PART = 22843471, all = new Uint8Array(68530412); // besar satu bagian dan semuanya. Langsung ditulis ke satu wadah, supaya tidak ada tiga salinan di memori
    for (let i = 0; i < 3; i++) { // dibagi tiga: Cloudflare cuma mau berkas sampai 25 MB
      const part = all.subarray(i * PART, (i + 1) * PART);
      if (!await Gudang.ambil(`wajah.${i}.bin`, r => Gudang.baca(r, part, async n => !!await step((i + n / PART) / 3)), FAIL)) return null;
    }
    return all.buffer;
  }
  // Seburem apa kira-kira wajah ini nanti: fotonya secara keseluruhan, atau di sekitar wajahnya saja kalau fokusnya meleset
  function haze(src, k, [x, y, w, h], big) {
    const s = Math.round(Math.min(src.width, src.height, Math.max(w * src.width, h * src.height) * 2)), c = Gpu.canvas(s, s);
    Gpu.cut(c.getContext('2d'), src, (x + w / 2) * src.width - s / 2, (y + h / 2) * src.height - s / 2, s, s, 0, 0, s, s);
    const own = Jelas.sharpness(c); Gpu.drop(c);
    return 0.75 / Math.min(k, own) * big;
  }
  const jalur = () => { // stop = dimatikan di tengah jalan, tidak usah menunggu hitungannya selesai
    const w = new Worker('wajah.js'), k = { tell: null, stop: null, tutup: () => w.terminate() };
    k.ask = (m, move = []) => new Promise((ok, no) => { k.stop = () => ok(null); w.onmessage = ({ data }) => data.fail ? no(new Error(data.fail)) : data.done ? ok(data) : k.tell?.(data.at); w.onerror = e => no(new Error(e.message)); w.postMessage(m, move); });
    return k;
  };
  // Wajahnya diluruskan jadi N x N
  function tegak(src, [a, b, tx, ty]) {
    const { width: W, height: H } = src, z = Math.min(1, Math.hypot(a, b) * 2), c = Gpu.canvas(N, N), g = c.getContext('2d', { willReadFrequently: true }), s = z < 1 ? Gpu.resized(src, Math.round(W * z), Math.round(H * z)) : src;
    g.imageSmoothingQuality = 'high'; g.setTransform(a, b, -b, a, tx, ty); g.drawImage(s, 0, 0, W, H); if (s !== src) Gpu.drop(s);
    return { c, g, px: g.getImageData(0, 0, N, N).data };
  }
  // src = foto asli, base() = memuat foto yang sudah diperjelas. Dimuat paling akhir, sesudah modelnya dilepas, supaya tidak dua-duanya makan memori
  // Kembali { out, tebakan, found, sharp, small, guess }: berapa wajah yang ketemu, ditajamkan, dilewati karena terlalu kecil, dan yang sebagian besar tebakan. null = dihentikan
  // tebakan = keluaran modelnya, sebelum dikunci ke fotonya. Kalau diisi lagi (hapus grain-nya berubah), modelnya tidak dijalankan, cuma dikunci ulang: grain dan warnanya selalu ikut foto yang sekarang
  async function fix(src, base, step = () => true, tebakan) {
    tebakan ??= await tebak(src, step);
    if (!tebakan) return null;
    const { wajah, told } = tebakan, { width: W, height: H } = src;
    if (!wajah.length) return { ...told, tebakan };
    const k = jalur(), siap = [];
    try {
      for (const { y, sigma, m } of wajah) {
        const { c, g, px } = tegak(src, m), { out } = await k.ask({ px, y, sigma });
        // Yang dipakai wajahnya saja, pinggirnya dibaurkan
        g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(new ImageData(out, N, N), 0, 0);
        g.globalCompositeOperation = 'destination-in'; g.setTransform(165, 0, 0, 205, 256, 285);
        const soft = g.createRadialGradient(0, 0, 0.7, 0, 0, 1); soft.addColorStop(0, '#000'); soft.addColorStop(1, '#0000'); g.fillStyle = soft; g.fillRect(-2, -2, 4, 4);
        siap.push({ c, m });
      }
    } finally { k.tutup(); }
    const big = await base(), out = Gpu.resized(big, big.width, big.height), x = out.getContext('2d'), zx = out.width / W, zy = out.height / H; big.close?.();
    for (const { c, m: [a, b, tx, ty] } of siap) {
      const d = a * a + b * b;
      x.setTransform(a / d * zx, -b / d * zy, b / d * zx, a / d * zy, -(a * tx + b * ty) / d * zx, (b * tx - a * ty) / d * zy); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0); Gpu.drop(c);
    }
    return { ...told, tebakan, out };
  }
  async function tebak(src, step) {
    const { width: W, height: H } = src, k = Jelas.sharpness(src), found = [];
    for (const f of await Scan.every(src)) { const m = await closer(src, f[4].map(([x, y]) => [x * W, y * H])), big = m && Math.hypot(m[0], m[1]); if (m) found.push({ m, big, haze: haze(src, k, f, big) }); }
    found.sort((a, b) => a.big - b.big);
    // Kira-kiranya bisa sampai setengah lebih besar dari yang terukur nanti, jadi batas LOST-nya dilonggarkan. Yang ragu dihitung dulu
    const list = found.filter(f => f.haze > FINE && f.haze < LOST * 1.6).slice(0, MOST), wajah = [];
    const told = { found: found.length, sharp: 0, small: found.filter(f => f.haze >= LOST * 1.6).length, guess: 0 };
    if (!list.length) return { wajah, told };
    Saraf.free(); // pencari wajah dan pengenal bagian yang menganggur dilepas dulu, nanti dimuat lagi sendiri
    const bin = await model(t => step(t * 0.3));
    if (!bin) return null;
    const w = jalur();
    try {
      await w.ask({ bin }, [bin]);
      for (const [i, { m }] of list.entries()) {
        const { c, px } = tegak(src, m); Gpu.drop(c);
        w.tell = async at => { if (!await step(0.3 + 0.7 * (i + at) / list.length)) w.stop(); };
        const got = await w.ask({ px });
        if (!got) return null;
        const { y, sigma } = got;
        if (sigma >= LOST || sigma < FINE) { told.small += sigma >= LOST; continue; }
        wajah.push({ y, sigma, m }); told.sharp++; told.guess += sigma >= GUESS;
      }
    } finally { w.tutup(); }
    return { wajah, told };
  }
  return { fix };
})();

// Memulihkan foto kecil atau burem: 4xNomos8kSC (Philip Hofmann, CC BY 4.0), 16,7 MB, dihitung di perangkat.
// Jauh lebih teliti dari model ringan di jelas.js tapi juga jauh lebih berat, jadi cuma dipakai kalau pikselnya sedikit.
// Lewat prosesor, dibagi ke beberapa jalur: lewat GPU memorinya membengkak sampai tab-nya bisa ditutup HP, dan laptop tanpa GPU tetap kebagian.
// Berkas yang sama dipakai dua kali: di halaman untuk membagi kerja, di jalur sendiri untuk menghitung.
const Pulih = (() => {
  // [masuk, keluar] tiap lapis: 23 blok besar, masing-masing 3 blok isi 5 lapis
  const LAPIS = [[3, 64], ...Array.from({ length: 69 }, () => [[64, 32], [96, 32], [128, 32], [160, 32], [192, 64]]).flat(), [64, 64], [64, 64], [64, 64], [64, 64], [64, 3]];
  // px = RGB 0..1, w x h. Hasilnya RGB 4x. Warna dan bentuk besarnya dikunci ke foto asli.
  // Bobot 8 bitnya dibuka per lapis lalu langsung dilepas, dan hasil antara dilepas begitu dipakai. Kalau semua bobotnya dibuka sekaligus, satu jalur saja hampir 1 GB di Safari dan tab-nya ditutup HP.
  // Susunan berkasnya ada di pulih.mjs
  const wadah = typeof document === 'undefined' ? new Float32Array(9 * 192 * 64) : null; // dipakai ulang tiap lapis
  async function run(bin, px, w, h) {
    let l = 0, a = 0, b = LAPIS.reduce((n, [, o]) => n + o * 8, 0);
    const use = (t, fn) => { const r = fn(t); t.dispose(); return r; };
    function conv(x) { // lapis berikutnya
      const [i, o] = LAPIS[l++], n = 9 * i * o, s = new Float32Array(bin, a, o), q = new Int8Array(bin, b, n), f = wadah.subarray(0, n), bias = new Float32Array(bin, a + o * 4, o).slice();
      for (let k = 0; k < n; k++) f[k] = q[k] * s[k % o];
      a += o * 8; b += n;
      return use(use(tf.tensor4d(f, [3, 3, i, o]), t => tf.conv2d(x, t, 1, 'same')), t => use(tf.tensor1d(bias), v => tf.add(t, v)));
    }
    // Menyambung isi dua gambar piksel demi piksel. tf.concat membuat dua objek kecil per piksel, jutaan per potongan, dan Safari baru membuangnya setelah ratusan MB
    function join(x, y) {
      const a = x.shape[3], b = y.shape[3], out = tf.engine().makeTensorFromTensorInfo(tf.backend().makeOutput([1, h, w, a + b], 'float32')), [O, A, B] = [out, x, y].map(t => tf.backend().typedArrayFromHeap(t));
      for (let i = 0, j = 0, k = 0; i < O.length;) { for (let c = 0; c < a; c++) O[i++] = A[j++]; for (let c = 0; c < b; c++) O[i++] = B[k++]; }
      return out;
    }
    const leak = x => use(x, t => tf.leakyRelu(t, 0.2)), grow = (x, k) => tf.image.resizeNearestNeighbor(x, [h * k, w * k]), small = (x, y) => use(use(x, t => tf.mul(t, 0.2)), t => tf.add(t, y));
    const src = tf.tensor4d(px, [1, h, w, 3]), first = conv(src);
    let x = tf.clone(first);
    for (let b = 0; b < 23; b++) x = use(x, x => {
      let y = tf.clone(x);
      for (let d = 0; d < 3; d++) y = use(y, y => { let all = tf.clone(y); for (let c = 0; c < 4; c++) all = use(all, all => use(leak(conv(all)), t => join(all, t))); return small(use(all, conv), y); });
      return small(y, x);
    });
    x = use(use(x, conv), t => tf.add(t, first)); first.dispose();
    for (const k of [2, 4]) x = leak(use(use(x, t => grow(t, k)), conv));
    x = use(leak(use(x, conv)), conv);
    const off = tf.tidy(() => tf.image.resizeBilinear(tf.avgPool(tf.sub(src, tf.avgPool(x, 4, 4, 'valid')), 3, 1, 'same'), [h * 4, w * 4], false, true));
    x = use(x, t => use(off, o => tf.add(t, o)));
    const out = await x.data(); x.dispose(); src.dispose();
    return out;
  }
  if (typeof document === 'undefined') { // jalur sendiri
    importScripts('vendor/tf-wasm.js');
    let bin;
    onmessage = async ({ data: d }) => {
      try {
        if (d.bin) { tf.wasm.setWasmPaths(new URL('vendor/wasm/', location.href).href); tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT', false); if (!await tf.setBackend('wasm')) throw 'wasm'; await tf.ready(); bin = d.bin; return postMessage({}); }
        const out = await run(bin, d.px, d.w, d.h);
        postMessage({ out }, [out.buffer]);
      } catch (e) { postMessage({ fail: String(e?.message ?? e) }); }
    };
    return;
  }

  /* ---------- di halaman ---------- */
  const CORE = 72, PAD = 12, MOST = 240; // potongan dan pinggiran yang dibuang, dalam piksel foto kecilnya; detik paling lama
  const AGAIN = [[1, true], [1.33, false], [0.8, true]]; // wajah kecil diulang: [ukuran, dibalik kiri-kanan]. Tidak pernah lebih besar dari satu potongan biasa, supaya memorinya sama
  async function crew(bin) {
    const n = Math.min(matchMedia('(pointer: coarse)').matches ? 2 : 4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
    return Promise.all(Array.from({ length: n }, async () => {
      const w = new Worker('pulih.js'), ask = (m, move) => new Promise((ok, no) => { w.onmessage = ({ data }) => data.fail ? no(new Error(data.fail)) : ok(data.out); w.onerror = e => no(new Error(e.message)); w.postMessage(m, move); });
      await ask({ bin });
      return { do: (px, w, h) => ask({ px, w, h }, [px.buffer]), end: () => w.terminate() };
    }));
  }
  const cermin = (i, n) => { const m = 2 * n - 2 || 1, k = (i % m + m) % m; return k < n ? k : m - k; };
  const few = (w, h) => w * h <= 110e3;
  // Wajah yang cuma beberapa puluh piksel gampang diisi mata dan kerutan karangan, dan tiap ukuran karangannya beda.
  // Jadi dipulihkan beberapa kali lalu dirata-rata: karangannya saling hilang, yang memang ada di foto tinggal. Makin kecil wajahnya, makin banyak foto aslinya yang dipakai
  async function faces(team, x, small, full, until, tick) {
    const { width: W, height: H } = small, list = (await Scan.every(x.canvas).catch(() => [])).filter(f => f[2] * W < 48).map(([fx, fy, fw, fh]) => {
      const cx = (fx + fw / 2) * W, cy = (fy + fh / 2) * H, r = Math.max(fw * W, fh * H) * 0.8, l = Math.max(0, Math.floor(cx - r - 8)), t = Math.max(0, Math.floor(cy - r - 8));
      const w = Math.min(W, Math.ceil(cx + r + 8)) - l, h = Math.min(H, Math.ceil(cy + r + 8)) - t, d = x.getImageData(l * 4, t * 4, w * 4, h * 4).data;
      return { wide: fw * W, cx, cy, r, l, t, w, h, sum: Float32Array.from(d), n: 1 };
    }).sort((a, b) => b.wide - a.wide), zx = full.width / W, zy = full.height / H; let room = W * H, done = 0, go = true;
    const todo = list.flatMap(f => (room -= f.w * f.h * 3.4) > 0 ? AGAIN.map(a => [f, ...a]) : []), all = todo.length; // foto rame: tambahan kerjanya paling banyak seluas fotonya
    await Promise.all(team.map(async one => {
      while (todo.length && go && performance.now() < until) {
        const [f, much, flip] = todo.shift(), z = Math.min(much, (CORE + 2 * PAD) / Math.sqrt(f.w * f.h)), w = Math.round(f.w * z), h = Math.round(f.h * z), big = Gpu.canvas(Math.round(f.w * zx), Math.round(f.h * zy)), b = big.getContext('2d');
        if (flip) { b.translate(big.width, 0); b.scale(-1, 1); }
        b.drawImage(full, -f.l * zx, -f.t * zy);
        const s = Gpu.resized(big, w, h), d = s.getContext('2d').getImageData(0, 0, w, h).data, px = new Float32Array(w * h * 3);
        for (let i = 0, j = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) px[j++] = d[i + k] / 255;
        const o = await one.do(px, w, h), c = Gpu.canvas(w * 4, h * 4), g = c.getContext('2d'), I = g.createImageData(w * 4, h * 4);
        for (let i = 0, j = 0; i < I.data.length; I.data[i++] = 255) for (let k = 0; k < 3; k++) I.data[i++] = o[j++] * 255 + 0.5;
        g.putImageData(I, 0, 0);
        const back = Gpu.canvas(f.w * 4, f.h * 4), v = back.getContext('2d'); v.imageSmoothingQuality = 'high';
        if (flip) { v.translate(back.width, 0); v.scale(-1, 1); }
        v.drawImage(c, 0, 0, back.width, back.height);
        v.getImageData(0, 0, back.width, back.height).data.forEach((a, i) => f.sum[i] += a); f.n++;
        Gpu.drop(big, s, c, back);
        go = await tick(++done / all);
      }
    }));
    if (!go) return false;
    for (const f of list) {
      const c = Gpu.canvas(f.w * 4, f.h * 4), g = c.getContext('2d'), I = g.createImageData(c.width, c.height), part = (a, b) => Math.min(1, Math.max(0, (b - f.wide) / (b - a)));
      f.sum.forEach((a, i) => I.data[i] = a / f.n + 0.5); g.putImageData(I, 0, 0);
      Gpu.oval(x, f.cx * 4, f.cy * 4, f.r * 4, part(32, 48), c, f.l * 4, f.t * 4, c.width, c.height);
      Gpu.oval(x, f.cx * 4, f.cy * 4, f.r * 4, 0.2 * part(24, 48) + 0.5 * part(9, 24), full, 0, 0, W * 4, H * 4);
      Gpu.drop(c);
    }
    return true;
  }
  // src = kanvas kecil, full = foto aslinya. Hasilnya kanvas 4x, atau null kalau dihentikan atau perangkatnya terlalu lambat untuk ini
  async function restore(src, full, step = () => true) {
    const bin = await Gudang.angka('pulih.bin', 'Model pemulih');
    const { width: W, height: H } = src, d = src.getContext('2d').getImageData(0, 0, W, H).data, out = Gpu.canvas(W * 4, H * 4), x = out.getContext('2d'), todo = [];
    x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W * 4, H * 4);
    for (let t = 0; t < H; t += CORE) for (let l = 0; l < W; l += CORE) {
      let lo = 255, hi = 0; // potongan yang polos tidak perlu dihitung
      for (let y = t; y < Math.min(H, t + CORE); y++) for (let c = l; c < Math.min(W, l + CORE); c++) { const v = d[(y * W + c) * 4 + 1]; if (v < lo) lo = v; if (v > hi) hi = v; }
      if (hi - lo > 5) todo.push([l, t]);
    }
    const all = todo.length, team = await crew(bin), start = performance.now(); let done = 0, stop = false;
    try {
      await Promise.all(team.map(async one => {
        while (todo.length && !stop) {
          // Semua potongan sama besar; yang lewat dari pinggir foto diisi cerminan isinya. Kalau piksel tepinya yang diulang, pemulihnya melihat garis-garis dan pinggir hasilnya kotak-kotak
          const [l, t] = todo.shift(), n = CORE + 2 * PAD, px = new Float32Array(n * n * 3);
          for (let y = 0, j = 0; y < n; y++) for (let c = 0; c < n; c++) { const i = (cermin(t - PAD + y, H) * W + cermin(l - PAD + c, W)) * 4; for (let k = 0; k < 3; k++) px[j++] = d[i + k] / 255; }
          const o = await one.do(px, n, n), s = CORE * 4, I = x.createImageData(s, s);
          for (let y = 0, i = 0; y < s; y++) for (let c = 0; c < s; c++) { const j = ((y + PAD * 4) * n * 4 + c + PAD * 4) * 3; for (let k = 0; k < 3; k++) I.data[i++] = o[j + k] * 255 + 0.5; I.data[i++] = 255; }
          x.putImageData(I, l * 4, t * 4);
          done++;
          if (done >= team.length && done < all && (performance.now() - start) / done * all > MOST * 1000 || !await step(done / all * 0.8)) stop = true; // perkiraan lamanya dari potongan pertama
        }
      }));
      if (!stop) stop = !await faces(team, x, src, full, start + MOST * 1000, t => step(0.8 + t * 0.2));
    } finally { team.forEach(t => t.end()); }
    if (stop) { Gpu.drop(out); return null; }
    return out;
  }
  return { few, restore };
})();

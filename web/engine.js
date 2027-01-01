// Mesin warna. Semua hitungan di OKLab, digambar dengan WebGL2.
// Dipakai semua berkas halaman: dijepit ke rentang (bawaannya 0..1), dan naik halus dari 0 di a sampai 1 di b
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// Math.hypot membungkus tiap angkanya jadi objek: dipanggil puluhan juta kali, browser memesan puluhan MB yang tidak dikembalikan. Yang ini hasilnya sama bit per bit (diadu 40 juta pasang). Cuma untuk dua angka
const hypot = (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y)); x /= m; y /= m; return m ? Math.sqrt(x * x + y * y) * m : m; };
// Larik piksel yang sudah tidak dipakai dikembalikan sekarang juga, tidak menunggu dipungut browser. Browser lama tanpa transfer memungutnya seperti biasa
const buang = (...l) => l.forEach(a => a?.buffer.transfer?.(0));
const ACAK = 'fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5'; // titik acak tipis di rumus gambar (GLSL), supaya langit tidak bergaris. Dipakai beberapa berkas
const sesak = (apa = '') => new Error(`Memori perangkat tidak cukup untuk ${apa}foto ini`);
const Engine = (() => {
  const mix = (a, b, t) => a + (b - a) * t;
  const { LIN } = Mesin;

  const oklab = (r, g, b) => okl(LIN[r], LIN[g], LIN[b]);
  // Dari cahaya sungguhan (linear) 0..1
  function okl(r, g, b) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  // Kebalikannya: OKLab ke linear, lalu ke sRGB 0..1
  function cahaya([l, a, b]) {
    const p = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, q = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, r = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * r, -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * r, -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * r];
  }
  const gam = c => { c = clamp(c, 0, 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055; };
  const srgb = lab => cahaya(lab).map(gam);
  // Sama, tapi warna yang tidak muat di layar dikurangi pekatnya, bukan dipotong: arah warnanya tidak bergeser (paint di shader)
  function muat(l, a, b) {
    const ok = v => v.every(c => c > -1e-4 && c < 1.0001);
    let v = cahaya([l, a, b]);
    if (!ok(v)) { let x = 0, y = 1; for (let i = 0; i < 7; i++) { const q = (x + y) / 2; if (ok(cahaya([l, a * q, b * q]))) x = q; else y = q; } v = cahaya([l, a * x, b * x]); }
    return v.map(gam);
  }

  function fit(src, max) {
    const w = src.width, h = src.height, k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext('2d', { willReadFrequently: max <= 512 });
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  // Screenshot IG/TikTok punya bar polos di atas-bawah. Ambil bagian fotonya saja.
  function trim(src) {
    const c = fit(src, 400), w = c.width, h = c.height;
    const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const run = (n, bar) => { // deretan terpanjang yang bukan bar
      let best = [0, n], len = 0, from = 0, bars = 0;
      for (let i = 0; i <= n; i++) {
        if (i < n && !bar(i)) continue;
        if (i < n) bars++;
        if (i - from > len) { len = i - from; best = [from, i]; }
        from = i + 1;
      }
      return bars > n * 0.03 && len > n * 0.25 ? best : [0, n];
    };
    let box = [0, 0, w, h];
    for (const solid of [i => Math.max(d[i], d[i + 1], d[i + 2]) < 14, i => Math.min(d[i], d[i + 1], d[i + 2]) > 249]) {
      const [y0, y1] = run(h, y => { let k = 0; for (let x = 0; x < w; x++) k += solid((y * w + x) * 4); return k > w * 0.5; });
      const [x0, x1] = run(w, x => { let k = 0; for (let y = y0; y < y1; y++) k += solid((y * w + x) * 4); return k > (y1 - y0) * 0.8; });
      if ((y1 - y0) * (x1 - x0) < (box[2] - box[0]) * (box[3] - box[1])) box = [x0, y0, x1, y1];
    }
    const [x0, y0, x1, y1] = box;
    if (x1 - x0 === w && y1 - y0 === h) return src;
    const k = src.width / w, pad = 1; // buang tepi bar yang ikut terbaca
    const o = document.createElement('canvas');
    o.width = Math.round((x1 - x0 - 2 * pad) * k); o.height = Math.round((y1 - y0 - 2 * pad) * k);
    Gpu.cut(o.getContext('2d'), src, (x0 + pad) * k, (y0 + pad) * k, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }

  // Sampel kecil dari foto: terang dan warna tiap piksel.
  // Untuk contoh (isRef), putih dan hitam polos dibuang: itu biasanya tulisan atau ikon.
  function analyse(src, isRef) {
    const c = fit(src, 224);
    let d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    if (isRef) {
      const keep = [];
      for (let i = 0; i < d.length; i += 4) {
        const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
        if (lo < 246 && hi > 6) keep.push(d[i], d[i + 1], d[i + 2], 255);
      }
      if (keep.length > d.length * 0.7) d = keep;
    }
    const n = d.length / 4;
    const { L, A, B } = Mesin.lab(d);
    const s = Float32Array.from(L).sort();
    const q = p => s[Math.round(p * (n - 1))];
    let chroma = 0;
    for (let i = 0; i < n; i++) chroma += hypot(A[i], B[i]);
    return { L, A, B, n, w: c.width, q, chroma: chroma / n };
  }

  // Rata-rata warna per zona gelap-terang. Piksel yang sangat jenuh (baju merah,
  // rumput) dikecilkan bobotnya, supaya yang terbaca nuansa cahayanya, bukan isinya.
  const ZONES = [0.1, 0.3, 0.5, 0.7, 0.9], STEPS = 1024, piles = new WeakMap();
  // Warna semua piksel dikumpulkan sekali per foto ke 1024 langkah terang. Mencoba lengkung terang yang lain tinggal menghitung langkahnya, bukan pikselnya lagi
  function pile(st) {
    let s = piles.get(st);
    if (s) return s;
    piles.set(st, s = [0, 1, 2].map(() => new Float64Array(STEPS + 1)));
    for (let i = 0; i < st.n; i++) {
      const a = st.A[i], b = st.B[i], w = 1 / (1 + (a * a + b * b) / 0.0025), x = clamp(st.L[i], 0, 1) * STEPS, j = Math.min(STEPS - 1, Math.floor(x)), t = x - j;
      s[0][j] += w * a * (1 - t); s[0][j + 1] += w * a * t; s[1][j] += w * b * (1 - t); s[1][j + 1] += w * b * t; s[2][j] += w * (1 - t); s[2][j + 1] += w * t;
    }
    return s;
  }
  function zones(st, tone) {
    const acc = ZONES.map(() => [0, 0, 0]), [a, b, w] = pile(st);
    let ga = 0, gb = 0, gw = 0;
    for (let j = 0; j <= STEPS; j++) {
      if (!w[j]) continue;
      const l = tone(j / STEPS);
      ga += a[j]; gb += b[j]; gw += w[j];
      for (let z = 0; z < 5; z++) { const t = (l - ZONES[z]) / 0.12, g = Math.exp(-0.5 * t * t); acc[z][0] += g * a[j]; acc[z][1] += g * b[j]; acc[z][2] += g * w[j]; }
    }
    ga /= gw; gb /= gw;
    const prior = gw * 0.06; // zona yang hampir kosong ikut rata-rata seluruh foto
    return acc.map(([a, b, w]) => [(a + prior * ga) / (w + prior), (b + prior * gb) / (w + prior)]);
  }

  // Warna per keluarga: merah, jingga/kulit, rumput, toska, langit, ungu.
  // Tiap keluarga: [porsi, sudut warna, kepekatan, terang]. Langit ditiru ke langit, rumput ke rumput.
  const HUES = [15, 55, 115, 175, 255, 325].map(x => x * Math.PI / 180);
  const turn = x => Math.atan2(Math.sin(x), Math.cos(x));
  const near = h => { const w = HUES.map(c => Math.exp(-0.5 * (turn(h - c) / 0.42) ** 2)), t = w.reduce((a, b) => a + b); return w.map(x => x / t); };
  const NEAR = Array.from({ length: 72 }, (_, i) => near((i + 0.5) / 72 * 2 * Math.PI));
  function families(L, A, B, n) {
    const acc = HUES.map(() => [0, 0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const c = hypot(A[i], B[i]);
      if (c < 0.02 || L[i] < 0.12) continue;
      const h = Math.atan2(B[i], A[i]), w = NEAR[Math.floor((h / (2 * Math.PI) + 1) % 1 * 72) % 72];
      for (let f = 0; f < 6; f++) {
        const g = w[f] * w[f], o = acc[f];
        o[0] += g; o[1] += g * A[i]; o[2] += g * B[i]; o[3] += g * c; o[4] += g * L[i];
      }
    }
    return acc.map(([w, a, b, c, l]) => w < 1 ? [0, 0, 0, 0] : [w / n, Math.atan2(b, a), c / w, l / w]);
  }

  // Ringkasan nuansa foto contoh: hanya angka, bisa disimpan tanpa fotonya.
  const look = st => ({ v: 3, q: [0.01, 0.1, 0.5, 0.9, 0.995].map(st.q), z: zones(st, x => x), c: st.chroma, h: families(st.L, st.A, st.B, st.n) });

  // Lengkung terang tanpa patah: 0 tetap 0, 1 tetap 1, k > 1 mencerahkan.
  const lift = (x, k) => x * k / (1 + (k - 1) * x);
  const liftFor = (from, to) => to * (1 - from) / (from * (1 - to));

  // Seterang apa wajah ini pantasnya, dihitung dari fotonya sendiri. Kalau sekitarnya jauh lebih terang, orangnya memang sedang
  // di tempat teduh atau membelakangi cahaya: dibantu sedikit saja, supaya bayangan yang bikin wajahnya berdimensi tidak hilang.
  // Kalau seluruh fotonya gelap, berarti fotonya yang kurang cahaya dan boleh dibantu lebih banyak.
  const shaded = (l, st) => smooth(0.12, 0.35, st.q(0.85) - l) * (1 - smooth(0.52, 0.6, l));
  function faceGoal(l, st) {
    const s = shaded(l, st);
    return l < 0.56 ? Math.min(l + (0.56 - l) * mix(0.7, 0.4, s), l * mix(1.45, 1.22, s)) : l;
  }

  // face = { l: terang wajah, w: seberapa besar wajahnya di foto (0..1) }
  // Aturan utama: foto yang sudah pas tidak pernah digelapkan, dan wajah hanya boleh membuat foto lebih terang.
  // Foto yang keterangan dibetulkan lebih dulu di silau.js.
  function autoLight(st, face) {
    const mid = clamp(st.q(0.5), 0.03, 0.97);
    const black = Math.min(st.q(0.005), 0.12) * 0.5;
    // Kalau sudah ada yang putih betulan (matahari, lampu), sekitarnya tidak ikut diterangkan supaya tidak melebar
    let pure = 0;
    for (let i = 0; i < st.n; i++) if (st.L[i] > 0.985) pure++;
    const sun = smooth(0.0001, 0.0006, pure / st.n);
    const white = Math.max(mix(1, st.q(0.995), mix(0.75, 0.25, smooth(0.45, 0.65, mid)) * (1 - sun)), 0.7);
    const m = clamp((mid - black) / (white - black), 0.03, 0.97);
    const want = mid < 0.5 ? 0.5 - (0.5 - mid) * mix(0.22, 0.65, clamp((mid - 0.22) / 0.2, 0, 1)) : clamp(m, mid, mid + 0.02);
    // Siluet (sebagian besar hitam, tapi langitnya terang) memang harus gelap. Dipaksa terang cuma jadi noda warna.
    // Wajah yang masih kelihatan berarti bukan siluet; wajah yang hitam total tetap siluet.
    const dark = (face ? 1 - smooth(0.14, 0.26, face.l) : 1) * (1 - smooth(0.24, 0.4, mid)) * smooth(0.55, 0.75, st.q(0.94));
    let k = clamp(liftFor(m, want), 0.85, mix(4.5, 1.35, dark)), shade = 0;
    if (face) {
      const now = clamp(lift(clamp((face.l - black) / (white - black), 0.03, 0.97), k), 0.05, 0.95);
      const goal = faceGoal(face.l, st);
      if (now < goal) {
        // Wajah gelap menaikkan terang foto, tapi seluruh foto tidak boleh ikut keterangan.
        // Sisanya ditangani lewat bayangan saja (fill di bawah).
        const top = Math.max(k, liftFor(m, Math.max(want, 0.62)));
        k = Math.min(top, k * liftFor(now, mix(now, goal, 0.75)) ** face.w);
        shade = clamp((goal - now) / 0.3, 0, 1) * face.w * 0.3;
      }
    }
    // Isi cahaya di bayangan (wajah di bawah terik, objek membelakangi matahari)
    const fill = shade + 0.18 * (face ? 1 - 0.6 * shaded(face.l, st) : 1) * clamp((0.42 - st.q(0.12)) / 0.25, 0, 1) * clamp((st.q(0.85) - 0.55) / 0.2, 0, 1);
    return { black, white, k, sun, face, fill, dark };
  }

  // Wajah boleh ikut nuansa filter, tapi tidak jauh dari terang yang pantas untuknya
  const faceWant = (now, goal) => clamp(now, Math.min(goal, 0.73) - 0.03, mix(goal + 0.04, 0.8, smooth(0.54, 0.64, goal)));

  const DEKAT = []; // bobotnya selalu sama
  function setFamilies(lut, step, s) {
    for (let i = 0; i < 256; i++) {
      const w = DEKAT[i] ??= near(i / 256 * 2 * Math.PI), v = [0, 0, 0];
      for (let f = 0; f < step.length; f++) for (let k = 0; k < 3; k++) v[k] += w[f] * step[f][k] * s;
      lut.set([v[0], Math.exp(v[1]), v[2], 0], 1024 + i * 4);
    }
  }

  // Coba, ukur hasil jadinya, bandingkan dengan contoh, betulkan, ulangi.
  // Contoh adalah patokan hasil, jadi besar geserannya beda untuk tiap foto.
  const NAMES = ['Merah', 'Oranye', 'Hijau', 'Toska', 'Biru', 'Ungu'];
  // Rem: seberapa jauh tiap warna boleh digelapkan sebelum foto mulai rusak
  const LANGIT = 224 / 180 * Math.PI;
  const DARKER = [-0.08, -0.08, -0.15, -0.18, -0.26, -0.14];
  // Geseran Atur yang juga bisa dipasang di satu bagian foto saja. Urutannya sama dengan A di shader. Eksposur, Kehangatan, Tint, dan Saturasi tiap bagian lewat sv
  const LEBIH = ['brilliance', 'highlights', 'shadows', 'contrast', 'brightness', 'black', 'white', 'vibrance', 'texture', 'definition', 'dehaze'], FLAT = { auto: 100 };
  for (const k of [...LEBIH, 'exposure', 'saturation', 'warmth', 'tint', 'vignette', 'gradasi']) FLAT[k] = 0;
  // Penggambar kecil untuk mencoba setelan, dipakai bergantian dengan selera.js
  let probe = null;
  const tester = () => probe = !probe || probe.gl.isContextLost() ? new Renderer(document.createElement('canvas')) : probe;
  // Gambar kecil dan peta bagiannya dipasang ke penggambar kecil. Yang masih terpasang dari percobaan sebelumnya tidak dikirim lagi
  function pasang(photo) {
    tester();
    if (photo.area) pasangArea(photo.area); // duluan, karena memasang peta bagian menghapus tanda isinya
    const size = photo.size ?? 224, ada = probe.isi;
    if (ada.src !== photo.src || ada.size !== size || ada.map !== photo.map) { probe.setImage(fit(photo.src, size), photo.map); Object.assign(probe.isi, { src: photo.src, size, map: photo.map }); }
    return { w: probe.canvas.width, h: probe.canvas.height };
  }
  function pasangArea(area) {
    const o = Spots.layers(area), { lapis } = probe;
    if (lapis?.o === o && lapis.stamp === o.stamp) return;
    probe.setSpots(o.px, area.w, area.h); probe.lapis = { o, stamp: o.stamp };
  }
  // Foto aslinya sekecil itu juga cukup dibaca sekali. isi = { L, A, B } yang ditimpa
  const mentah = new WeakMap();
  function baca(photo, isi, gambar) {
    const list = mentah.get(photo.src) ?? {}, size = photo.size ?? 224; mentah.set(photo.src, list);
    if (!list[size]) { gambar(); list[size] = Object.fromEntries(['L', 'A', 'B'].map(k => [k, isi[k].slice()])); }
    else for (const k in list[size]) isi[k].set(list[size][k]);
  }
  // Menggambar satu titik supaya grafis perangkat menyusun rumus warnanya duluan, selagi orangnya masih memilih foto
  function warm(r) {
    const c = Gpu.canvas(8, 8), lut = new Float32Array(256 * 12);
    r.setImage(c, { w: 8, h: 8, px: new Uint8Array(256) });
    r.draw(Object.assign(lut, { faces: [] }), FLAT, false, false);
    r.mini(); r.balik(); // glow digambar lewat jalan lain, jadi disiapkan juga
    // Browser menahan perintahnya sampai ada yang butuh hasilnya. Penanda ini bikin langsung dikerjakan, jadi foto pertama tidak menunggu
    r.gl.deleteSync(r.gl.fenceSync(r.gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); r.gl.flush();
  }
  const cache = new WeakMap();
  const mean = (g, l, a, b) => {
    let x = 0, y = 0, z = 0, q = 0;
    for (let i = 0; i < g.length; i++) { q += g[i]; x += g[i] * l[i]; y += g[i] * a[i]; z += g[i] * b[i]; }
    return [x / q, y / q, z / q];
  };
  // Hasil kecil untuk diukur: L, A, B tiap piksel sesudah diedit. Baris piksel WebGL dihitung dari bawah.
  function studio(photo, lut, auto, skin) {
    const { w, h } = pasang(photo), n = w * h, area = photo.area;
    const px = new Uint8Array(n * 4), L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
    const gambar = raw => {
      probe.draw(lut, { ...FLAT, auto: auto * 100 }, skin, raw, photo.light.fill, area && { body: area.list.some(x => x.id === 'subjek') });
      probe.gl.readPixels(0, 0, w, h, probe.gl.RGBA, probe.gl.UNSIGNED_BYTE, px);
      Mesin.lab(px, { L, A, B });
    }, shot = raw => raw ? baca(photo, { L, A, B }, () => gambar(true)) : gambar(false);
    return { w, h, n, L, A, B, shot };
  }
  // Titik kulit di tiap wajah, dibaca dari foto asli (sesudah shot(true))
  function skinDots(faces, { w, n, h, A, B }) {
    const dots = faces.map(() => []);
    for (let i = 0; i < n; i++) {
      const c = hypot(A[i], B[i]), hue = Math.atan2(B[i], A[i]), x = (i % w + 0.5) / w, y = 1 - (Math.floor(i / w) + 0.5) / h;
      if (c > 0.015 && hue > 0.2 && hue < 1.6) faces.forEach((f, j) => { if (hypot((x - f[0]) / f[2], (y - f[1]) / f[3]) < 0.7) dots[j].push(i); });
    }
    return dots;
  }
  // Dimensi wajah = beda sisi terang dan sisi teduhnya, dibanding terangnya sendiri
  const middle = v => clamp(v[v.length >> 1], 0.05, 0.95), depth = v => Math.log(Math.max(v[Math.floor(v.length * 0.85)], 0.05) / Math.max(v[Math.floor(v.length * 0.15)], 0.04));
  // Tiap wajah: pengali terang dicari dari hasil jadinya sampai pantas, dan dimensinya dikembalikan kalau jadi lebih rata dari foto asli.
  // Dipanggil sesudah shot(true). Hasil tiap wajah: [pengali, tebal dimensi, terang tengahnya]
  function settle(faces, dots, goals, { L, shot }, was) {
    if (!dots.some(list => list.length >= 6)) return faces.map(f => f.slice(4)); // tidak ada wajah yang bisa diukur
    const sorted = list => list.map(i => L[i]).sort((a, b) => a - b);
    for (let t = 0; t < 5; t++) {
      shot();
      dots.forEach((list, j) => {
        if (list.length < 6) return;
        const v = sorted(list), now = middle(v), f = faces[j];
        f[4] = clamp(f[4] * faceWant(now, goals[j]) / now, 0.7, 1.6);
        f[5] = clamp(f[5] * (was[j] / Math.max(depth(v), 0.02)) ** 0.8, 1, 1.4);
        f[6] = now;
      });
    }
    return faces.map(f => f.slice(4));
  }
  const shape = (dots, L) => dots.map(list => list.length < 6 ? 0 : depth(list.map(i => L[i]).sort((a, b) => a - b)));
  // Hitungan per foto per contoh, supaya balik ke filter yang tadi tidak menghitung ulang. Dibuang kalau cahaya fotonya dihitung lagi.
  // Contoh yang sama bisa dipakai dengan atau tanpa efeknya, dan efek yang di PENENTU ikut mengubah hitungannya
  const PENENTU = ['nada', 'kabut', 'tegas', 'redup', 'saring', 'pisah', 'sejuk'];
  function kenangan(rak, photo, ref) {
    let mem = rak.get(photo);
    if (mem?.light !== photo.light) rak.set(photo, mem = { light: photo.light, got: new Map() });
    const { look, own } = ref ?? {};
    if (!mem.got.has(look)) mem.got.set(look, {});
    return mem.got.get(look)[PENENTU.map(n => own?.[n] ?? 0)] ??= {};
  }
  // Tanpa contoh, atau contohnya hitam putih
  const levels = new WeakMap();
  function level(photo, ref, skin) {
    const got = kenangan(levels, photo, ref), key = [skin, !!photo.area].join();
    if (key in got) return got[key];
    const { lut, goals } = base(photo, ref, 1, 1), s = studio(photo, lut, 1, skin);
    s.shot(true);
    const dots = skinDots(lut.faces, s), k = settle(lut.faces, dots, goals, s, shape(dots, s.L));
    return got[key] = k;
  }
  // Batas putaran warna yang kuat untuk merah, jingga, hijau, toska, biru, ungu (16 sampai 26 derajat), dari pasangan mentah dan jadi buatan fotografer
  // Kekuatan 1 = berhenti di tempat yang aman untuk foto apa pun. PENUH = suasananya sama dengan contohnya, di ujung kanan slider
  const PENUH = 1.6;
  const PUTAR = [0.28, 0.31, 0.45, 0.4, 0.28, 0.35];
  // Di luar match supaya browser meringkasnya sekali saja. Yang dibuat ulang tiap dipanggil selalu mulai dari pelan, dan tiap angkanya jadi objek buangan
  function rataWarna(g, sum, A, B, L, tint) {
    let a = 0, b = 0, c = 0, l = 0, q = 0;
    for (let i = 0; i < g.length; i++) if (g[i]) { a += g[i] * A[i]; b += g[i] * B[i]; c += g[i] * hypot(A[i], B[i]); l += g[i] * tint[i] * L[i]; q += g[i] * tint[i]; }
    return [Math.atan2(b, a), c / sum, l / q];
  }
  function match(photo, ref, auto, skin, penuh = 1) {
    const got = kenangan(cache, photo, ref), area = photo.area, key = [auto, skin, !!area, penuh].join('|');
    if (got[key]) return got[key];
    // Dicari di dua kekuatan saja, 1 dan suasana penuh (PENUH). Kekuatan lainnya diambil dari antara keduanya
    const { lut, goals } = base(photo, ref, auto, penuh), s = studio(photo, lut, auto, skin), { w, h, n, L, A, B, shot } = s;
    const heaven = area && !photo.deep ? area.list.filter(x => x.id === 'langit' || x.id === 'cahaya') : [];
    const di = i => Math.floor((h - Math.floor(i / w) - 0.5) / h * area.h) * area.w + Math.floor((i % w + 0.5) / w * area.w), who = area?.list.find(x => x.id === 'subjek')?.mask;
    const sky = i => heaven.length ? Math.min(1, heaven.reduce((t, x) => t + x.mask[di(i)] / 255, 0)) : 0;
    // Piksel yang sama diikuti terus dari awal sampai akhir
    const own = HUES.map(() => new Float32Array(n)), sum = HUES.map(() => 0);
    const read = () => own.map((g, f) => sum[f] < 1 ? [0, 0, 0] : rataWarna(g, sum[f], A, B, L, tint));
    shot(true);
    const dots = skinDots(lut.faces, s), was = shape(dots, L);
    const keep = new Float32Array(n), tint = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const c = hypot(A[i], B[i]), hue = Math.atan2(B[i], A[i]);
      const isSkin = Math.max( // sama dengan aturan kulit di shader
        1 - smooth(0.35, 0.7, Math.abs(hue - 0.9)), who && hue < 0.9 ? who[di(i)] / 255 * (1 - smooth(0.85, 1.15, 0.9 - hue)) * (1 - smooth(0.13, 0.18, c)) : 0) * smooth(0.02, 0.05, c) * (1 - smooth(0.17, 0.23, c)) * smooth(0.2, 0.4, L[i]);
      keep[i] = (1 - (skin ? 0.75 : 0) * isSkin) * (1 - smooth(0.8, 0.93, L[i]) * (1 - smooth(2, 2.4, Math.abs(hue))));
      tint[i] = 0.01 + smooth(0.005, 0.032, c);
    }
    const L0 = Float32Array.from(L), A0 = Float32Array.from(A), B0 = Float32Array.from(B);
    shot(false);
    for (let i = 0; i < n; i++) {
      const c = hypot(A[i], B[i]);
      if (c < 0.02 || L[i] < 0.12) continue;
      const hue = (Math.atan2(B[i], A[i]) + 2 * Math.PI) % (2 * Math.PI), g = NEAR[Math.floor(hue / (2 * Math.PI) * 72) % 72];
      const s = keep[i] * smooth(0.012, 0.06, c) * (1 - sky(i) * smooth(1.1, 1.5, hue) * (1 - smooth(3.4, 3.9, hue))); // sama dengan aturan langit di shader
      for (let f = 0; f < 6; f++) { own[f][i] = g[f] * g[f] * s; sum[f] += own[f][i]; }
    }
    const start = read();
    // Warna tiap keluarga di foto aslinya: [arah, kepekatan]
    const asal = own.map((g, f) => { let a = 0, b = 0; for (let i = 0; i < n; i++) if (g[i]) { a += g[i] * A0[i]; b += g[i] * B0[i]; } return [Math.atan2(b, a), hypot(a, b) / Math.max(sum[f], 1e-6)]; });
    const goal = start.map(([hp, cp, lp], f) => {
      const [sr, hr, cr, lr] = ref.look.h[f];
      // Hanya warna yang memang ada di dua-duanya
      // Warna yang jauh lebih gelap dan nyaris abu-abu di contoh biasanya bayangan, bukan langit atau rumput
      const role = 1 - smooth(0.22, 0.42, lp - lr) * (1 - smooth(0.05, 0.1, cr));
      const sure = clamp((Math.min(sum[f] / n, sr) - 0.008) / 0.04, 0, 1) * role * smooth(0.02, 0.035, cr);
      if (sure < 0.02) return null;
      const cg = Math.min(cr, 0.15 + 0.4 * Math.max(0, cr - 0.15));
      const g = { sure, h: hp + turn(hr - hp) * sure, c: mix(cp, cg, sure), l: mix(lp, lr, sure) };
      // Benda yang warnanya kuat boleh bergeser, tapi tidak jadi benda lain: mobil biru tetap biru. Yang pucat bebas ikut filternya
      if (!photo.deep) { const [ha, ca] = asal[f], d = turn(g.h - ha); g.h = ha + mix(d, clamp(d, -PUTAR[f], PUTAR[f]), smooth(0.07, 0.13, ca)); }
      // Biru dan toska di foto siang itu langitnya: boleh bergeser, tapi tetap langit yang mungkin ada
      if (f === 3 || f === 4) {
        const { k, l } = siang(photo), biru = turn(hp - LANGIT) < 0 ? hp : LANGIT; // sudut paling toska yang masih wajar
        if (k && turn(g.h - biru) < 0) g.h += turn(biru - g.h) * k;
        if (k) { g.l = mix(g.l, Math.max(g.l, Math.min(lp, l - 0.12)), k); g.c = mix(g.c, Math.min(g.c, Math.max(cp, 0.085)), k); }
      }
      return g;
    });
    const step = HUES.map(() => [0, 0, 0]), { belok } = ref.look;
    let best = null, now = start;
    for (let t = 0; t < 10; t++) {
      let miss = 0;
      goal.forEach((g, f) => { if (g) miss += g.sure * sum[f] / n * Math.hypot(now[f][2] - g.l, now[f][1] - g.c, turn(now[f][0] - g.h) * g.c); });
      if (!best || miss < best.miss) best = { miss, step: step.map(v => [...v]) };
      if (t === 9 || miss < 0.002) break;
      goal.forEach((g, f) => {
        if (!g) return;
        const v = step[f], [hn, cn, ln] = now[f];
        // Kuning tidak ditarik jauh ke hijau: kulit dan lampu bisa ikut hijau. Filter yang memang mengganti warna daun boleh lebih jauh
        // belok = batas khusus filter yang membawa hijau dan biru ke toska
        v[0] = clamp(v[0] + 0.8 * turn(g.h - hn), f === 2 || f === 3 ? -(ref.look.putar ?? 0.5) : f === 4 ? -(belok?.[1] ?? 0.5) : -0.5, f === 2 ? belok?.[0] ?? 0.2 : 0.5);
        v[1] = clamp(v[1] + 0.8 * Math.log(g.c / Math.max(cn, 0.01)), (f === 2 && belok ? -1.2 : -0.8) * penuh, 0.65 * penuh);
        v[2] = clamp(v[2] + 0.8 * (g.l - ln), DARKER[f] * penuh, 0.08 * penuh);
      });
      setFamilies(lut, step, 1);
      shot(false);
      now = read();
    }
    setFamilies(lut, best.step, 1);
    const face = settle(lut.faces, dots, goals, s, was);
    shot(false);
    const report = goal.flatMap((g, f) => {
      if (!g) return [];
      const [sr, hr, cr, lr] = ref.look.h[f];
      return [{ name: NAMES[f], share: Math.min(sum[f] / n, sr) * g.sure, own: own[f], from: mean(own[f], L0, A0, B0), to: mean(own[f], L, A, B), want: [lr, cr * Math.cos(hr), cr * Math.sin(hr)] }];
    }).filter(x => x.share > 0.02).sort((a, b) => b.share - a.share).slice(0, 3);
    return got[key] = { step: best.step, face, report };
  }

  // Langit siangnya kelihatan: 0..1, dengan [terang, a, b] rata-ratanya. Foto seperti ini tidak bisa dijadikan malam: bayangan dan tanahnya tetap kena matahari, jadi langit yang digelapkan kelihatan palsu
  const langitnya = new WeakMap();
  function siang({ area, deep }) {
    if (!area || deep) return { k: 0 };
    if (langitnya.has(area)) return langitnya.get(area);
    const m = area.list.find(x => x.id === 'langit')?.mask, { L, ch: [, A, B] } = area; let l = 0, a = 0, b = 0, n = 0;
    if (m) for (let i = 0; i < m.length; i++) if (m[i] > 200) { l += L[i]; a += A[i]; b += B[i]; n++; }
    l /= n; a /= n; b /= n; let ragam = 0; // seberapa beragam warna langitnya: awan putih di langit biru, atau biru polos
    if (n) for (let i = 0; i < m.length; i++) if (m[i] > 200) ragam += hypot(A[i] - a, B[i] - b) / n;
    const s = n ? { k: smooth(0.55, 0.7, l) * smooth(0.02, 0.08, n / m.length), l, a, b, ragam } : { k: 0 };
    langitnya.set(area, s);
    return s;
  }
  // Seberapa tipis orangnya diedit filter: 0 ikut penuh seperti sekitarnya, 1 tetap warna aslinya. Dilihat di foto: 0,6 yang paling enak kalau warnanya sendiri sudah searah cahaya filternya.
  // Yang aslinya kebiruan kena cahaya langit kembalinya lebih sedikit, kalau tidak bajunya biru sendiri di tengah suasana emas dan orangnya kelihatan seperti tempelan
  function tipisnya({ area, deep }, lut) {
    const m = !deep && area?.list.find(x => x.id === 'subjek')?.mask; if (!m) return 0;
    let l = 0, a = 0, b = 0, n = 0; const { L, ch: [, A, B] } = area;
    for (let i = 0; i < m.length; i++) if (m[i] > 200) { l += L[i]; a += A[i]; b += B[i]; n++; }
    if (!n) return 0;
    const i = Math.round(clamp(l / n, 0, 1) * 255) * 4, x = lut[i + 1], y = lut[i + 2], c = hypot(x, y) + 1e-6;
    return 0.6 - smooth(0, 0.02, y) * clamp(-(a * x + b * y) / n / (c * c), 0, 0.35);
  }
  // Hitam putih tidak punya warna, jadi bagusnya cuma dari terangnya: harus ada yang hampir hitam, ada yang putih bersih, dan tengahnya terpisah jelas.
  // Tiga-tiganya dihitung dari fotonya sendiri. Meniru rata-rata foto contoh bikin latar putih jadi abu-abu dan fotonya rata. keras: 0 = B&W Halus, 1 = B&W Tegas
  function hitamPutih(st, fix, keras, strength) {
    const lo = fix(st.q(0.01)), hi = Math.max(lo + 0.1, fix(st.q(0.99))), a = Math.min(lo, Math.max(mix(0.2, 0.16, keras), lo - mix(0.14, 0.18, keras))); // yang aslinya pucat ditarik sebagian saja, supaya bintik dan awannya tidak jadi belang
    const z = Math.max(hi, Math.min(0.985, hi + 0.08)), lurus = x => x < lo ? a * x / Math.max(lo, 1e-4) : x > hi ? z + (1 - z) * (x - hi) / Math.max(1 - hi, 1e-4) : a + (z - a) * (x - lo) / (hi - lo);
    const m = lurus(fix(st.q(0.5))), p = clamp(m, 0.42, 0.62), r = 1 + mix(0.1, 0.3, keras) * smooth(0.15, 0.4, m); // foto malam tidak ditenggelamkan lagi
    return x => { const y = fix(x), v = clamp(lurus(y), 0, 1); return mix(y, v < p ? p * (v / p) ** r : 1 - (1 - p) * ((1 - v) / (1 - p)) ** r, Math.min(1, strength)); };
  }
  // Dasar: cahaya dibetulkan dulu, lalu suasana umum contoh (terang, kontras, warna cahaya).
  // Baris 1, 256 langkah terang: [terang keluar, geser a, geser b, skala warna]
  // Baris 2, 256 langkah sudut warna: [putar, skala, geser terang, 0], diisi oleh match()
  function base(photo, ref, auto, strength) {
    const { black, white, k: lifted, sun = 0, face } = photo.light, st = photo.stats;
    const b = black * auto, w = mix(1, white, auto), k = lifted ** auto;
    const fix = x => { const y = clamp((x - b) / (w - b), 0, 1); return lift(y, k ** (1 - 0.8 * sun * smooth(0.7, 0.92, y))); };
    let tone = fix, dz = ZONES.map(() => [0, 0]), sat = 1;
    const dekat = Math.min(1, strength);
    if (ref && strength > 0) {
      const { q: [q01, q10, q50, q90], z: zr, c: rc, mood } = ref.look, bold = Math.max(ref.own?.nada ?? 0, (ref.own?.kabut ?? 0) / 70, ref.own?.tegas ?? 0) * dekat; // contoh berdebu, satu nada, atau filter yang tegas: gelap-terangnya memang keras
      const m = clamp(fix(st.q(0.5)), 0.08, 0.92);
      // Contoh yang gelap hanya meredupkan foto yang memang terang. Foto yang sudah redup tidak ikut digelapkan.
      const dim = mood.dark ? smooth(0.5, 0.8, m) : 0;
      // Filter yang memang gelap (redup): tengahnya ikut turun mendekati filternya, sorotnya tetap nyala. Foto yang sudah gelap hampir tidak disentuh
      const deep = (ref.own?.redup ?? 0) * strength * smooth(0.2, 0.42, m) * (1 - 0.72 * siang(photo).k), pekat = deep / Math.max(1, strength), sink = Math.min(0, q50 - m) * Math.min(Math.max(0.95, 0.72 * pekat), 0.72 * deep);
      const goal = m + sink + (clamp((q50 - m) * 0.45, mix(-0.025, -0.08, dim), 0.06) * strength * (1 - bold) - 0.045 * bold * smooth(0.4, 0.55, m)) * Math.max(0, 1 - deep); // terangnya nanti datang dari debunya, bukan dari fotonya
      const spread = Math.max(0.08, fix(st.q(0.9)) - fix(st.q(0.1)));
      const r = clamp(((q90 - q10) / spread) ** mix(0.6, 1, pekat), mix(0.82, 0.62, pekat), 1.16 + 0.3 * bold) ** strength;
      // Contoh bergaya film pudar: hitamnya diangkat
      const fade = clamp((q01 - 0.14) * 0.7, 0, 0.14) * strength * (1 - 0.8 * bold);
      // Seluruh foto hanya boleh sedikit lebih gelap. Langit, rumput, dan lainnya digelapkan
      // sendiri-sendiri di match(), jadi orang dan bangunan tidak ikut gelap.
      const up = 0.35, down = mix(mix(0.08, 0.35, Math.max(dim, bold)) * Math.max(1, strength), 1.8, pekat);
      tone = x => {
        const y = clamp(fix(x), 0.002, 0.998);
        const t = clamp(y < m ? goal * (y / m) ** r : 1 - (1 - goal) * ((1 - y) / (1 - m)) ** r, 0.002, 0.998);
        const g = Math.log(liftFor(y, t)), lim = g > 0 ? up * (1 - 0.95 * smooth(0.62, 0.85, y)) : down; // yang sudah terang tidak dinaikkan lagi
        return fade + (1 - fade) * lift(y, Math.exp(lim * Math.tanh(g / lim)));
      };
      if (mood.bw && ref.filter) tone = hitamPutih(st, fix, Math.min(1, ref.own?.saring ?? 0), strength);
      const zt = zones(st, tone), [la, lb, pull, gain] = mood.p;
      dz = zr.map(([a, bb], i) => {
        if (mood.bw) return [a * strength, bb * strength];
        // Tarik ke warna cahaya yang terbaca, makin terang makin ikut
        const p = pull * ZONES[i] ** 0.5;
        a = mix(a, la, p) * gain; bb = mix(bb, lb, p) * gain;
        // Warna asli foto dinetralkan penuh hanya bila searah dengan contoh;
        // selain itu setengah saja, supaya daun hijau tidak berubah jadi ungu.
        const [ta, tb] = zt[i];
        const cos = (a * ta + bb * tb) / (hypot(a, bb) * hypot(ta, tb) + 1e-6);
        const f = 0.5 + 0.5 * Math.max(0, cos);
        const da = (a - ta * f) * 0.85, db = (bb - tb * f) * 0.85;
        const s = Math.min(strength, 1.17, strength * 0.085 / (hypot(da, db) + 1e-6)); // 1,17 = sampai tepat di warna contohnya, tidak lewat
        return [da * s, db * s];
      });
      sat = mood.bw ? 1 - strength : clamp(((rc + 0.02) / (st.chroma + 0.02)) ** 0.2, 0.88, 1.11) ** strength;
    }
    // Baris 3, 256 langkah terang: [a, b, seberapa dipakai, saringan hitam putih]: warna contoh yang satu nada
    const lut = new Float32Array(256 * 12), nada = dekat * (ref?.own?.nada ?? 0);
    for (let i = 0; i < 256; i++) {
      const y = tone(i / 255);
      let a = 0, bb = 0, sum = 0;
      for (let z = 0; z < 5; z++) {
        const t = (y - ZONES[z]) / 0.12, g = Math.exp(-0.5 * t * t) + 1e-6;
        a += g * dz[z][0]; bb += g * dz[z][1]; sum += g;
      }
      if (nada) { const at = i / 255; let na = 0, nb = 0, q = 0; ref.look.z.forEach(([za, zb], z) => { const g = Math.exp(-0.5 * ((at - ZONES[z]) / 0.14) ** 2) + 1e-6; na += g * za; nb += g * zb; q += g; }); lut.set([na / q, nb / q, nada, 0], 2048 + i * 4); }
      const edge = Math.min(1, y / 0.18) * Math.min(1, (1 - y) / 0.06);
      lut.set([y, a / sum * edge, bb / sum * edge, sat], i * 4);
      lut[1025 + i * 4] = 1;
    }
    lut[2051] = dekat * (ref?.own?.saring ?? 0);
    lut[2055] = ref?.own?.sejuk ?? 0; // yang aslinya biru tidak ikut dihangatkan
    // Langitnya diganti warnanya: kabut biru di kejauhan ikut, supaya tidak ada gunung biru di bawah langit emas
    const { l, a, b: bl } = siang(photo); lut[2059] = l && ref?.area?.langit && !ref.look.mood.bw ? dekat * berlawanan('langit', [0, 0, 0, 0, 0, 0, l, a, bl], ref.area.langit, ref) : 0;
    lut[2075] = ref && !ref.look.mood.bw ? dekat * tipisnya(photo, lut) : 0;
    lut[2063] = l ?? 0; lut[2067] = a ?? 0; lut[2071] = bl ?? 0; // warna langit aslinya, dibaca shader untuk sela kecil di dekatnya
    // Kotak tiap wajah dan pengali terangnya, dicari oleh settle()
    lut.faces = (face?.list || []).map(f => [f.x, f.y, f.rx, f.ry, 1, 1, 0.5]);
    // Foto yang memang kurang cahaya: wajahnya boleh seterang foto yang sudah dibetulkan
    const goals = (face?.list || []).map(f => { const g = faceGoal(f.l, st), t = fix(f.l); return mix(Math.max(g, t), g, shaded(f.l, st)); });
    lut.sky = !photo.deep;
    if (ref?.own?.kabut) lut.dust = [ref.own.lit, ref.own.shade];
    return { lut, goals };
  }

  // Mirip banget: cahaya fotonya dibetulkan seperti biasa, lalu sebaran warna contohnya dipasang sebagai kubus warna. match() tidak ikut
  const tiruan = new WeakMap();
  function sepadan(photo, ref, auto, lut) {
    const got = kenangan(tiruan, photo, ref);
    if (got[auto]) return got[auto];
    const { L, A, B, n } = photo.stats, l = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = clamp(L[i], 0, 1) * 255, j = Math.min(254, Math.floor(x)), y = mix(lut[j * 4], lut[j * 4 + 4], x - j), k = clamp(y / Math.max(L[i], 0.03), 0.4, 2.2) ** 0.75; l[i] = y; a[i] = A[i] * k; b[i] = B[i] * k; }
    return got[auto] = Mirip.kubus(Mirip.sebar({ L: l, A: a, B: b, n }), ref.look.sebar, ref.look.mood.bw);
  }
  function buildLUT(photo, ref, { auto, strength, skin, cube, cubek }) {
    // Foto hasil Zoom tajam (patok = foto asalnya, potong = letak potongannya): warnanya dihitung di foto asalnya, supaya tidak bergeser gara-gara yang diukur cuma potongannya
    if (photo.patok) {
      const lut = buildLUT(photo.patok, ref, { auto, strength, skin, cube, cubek });
      return Object.assign(lut, { faces: Potong.wajah(photo.potong, lut.faces.map(([x, y, rx, ry, ...k]) => ({ x, y, rx, ry, k }))).map(f => [f.x, f.y, f.rx, f.ry, ...f.k]) });
    }
    if (ref?.mirip) {
      const lut = buildLUT(photo, null, { auto, strength: 0, skin });
      if (ref.own?.kabut) lut.dust = [ref.own.lit, ref.own.shade];
      return Object.assign(lut, { cube: sepadan(photo, ref, auto, lut), cubek: strength, jaga: skin ? 1 : 0 });
    }
    const { lut } = base(photo, ref, auto, strength), bw = !!ref && ref.look.mood.bw, put = k => { lut.faces.forEach((f, i) => f.splice(4, 3, ...k[i])); return Object.assign(lut, { cube, cubek }); };
    const plain = lut.faces.length ? level(photo, bw && strength ? ref : null, skin).map(([k, d, m]) => [k ** auto, d ** auto, m]) : [];
    if (!ref || !strength || bw) return put(plain);
    const got = match(photo, ref, auto, skin);
    const jauh = strength > 1 && match(photo, ref, auto, skin, PENUH), t = (strength - 1) / (PENUH - 1) * 0.5; // setengahnya saja: putaran per warna yang terlalu jauh membelah satu benda jadi dua warna, suasananya sudah dibawa warna dasarnya
    setFamilies(lut, jauh ? got.step.map((v, f) => v.map((x, k) => mix(x, jauh.step[f][k], t))) : got.step, Math.min(1, strength));
    put(plain.map((k, i) => k.map((x, z) => jauh ? got.face[i][z] ** (1 - t) * jauh.face[i][z] ** t : x ** (1 - strength) * got.face[i][z] ** strength)));
    lut.report = got.report.map(x => ({ name: x.name, own: x.own, lab: [x.from, x.to.map((v, i) => mix(x.from[i], v, Math.min(1, strength))), x.want] }));
    return lut;
  }

  // Rata-rata tiap bagian foto: [porsi, terang, a, b, kepekatan, porsi yang sudah putih polos, lalu terang, a, b, kepekatan yang berwarna saja]
  // Yang berwarna saja dipakai untuk dibandingkan dengan contoh, supaya awan putih tidak mengubah birunya langit
  function measure(area, L, A, B, w, h, flip) {
    return Object.fromEntries(area.list.map(({ id, mask }) => {
      const s = Mesin.sums(mask, area.w, area.h, [L, A, B], w, h, flip), q = s.pop();
      return [id, s.map((x, k) => k > 5 ? x / (q || 1) : k ? x / (s[0] || 1) : x / (w * h))];
    }));
  }
  const areaLook = (area, src) => { const st = analyse(src), c = fit(src, 224); return measure(area, st.L, st.A, st.B, c.width, c.height); };

  // Mau jadi seperti apa tiap bagian, dilihat dari keadaan foto itu sendiri: [geser terang, geser a, geser b, kali warna]
  // raw = bagian yang sama di foto asli, sebelum cahayanya dibetulkan. lit = terang orangnya sudah diatur lewat wajahnya
  function wish(id, m, all, raw, lit) {
    const [, l, , , c] = m, sub = all.subjek;
    if (id === 'langit') {
      if (l < 0.4) return [0, 0, 0, 1.05]; // langit malam dibiarkan
      // Foto dicerahkan demi orang atau tanahnya, langitnya jangan ikut putih
      const deep = clamp(Math.min(Math.max(raw[1], 0.6), l) - l - 0.12 * smooth(0.58, 0.84, raw[1]), -0.2, 0) * (1 - 0.7 * raw[5]) * (1 - 0.8 * smooth(0.86, 0.95, raw[1])); // langit putih polos yang digelapkan cuma jadi abu-abu
      if (raw[4] < 0.014) return [deep * 0.7, 0, 0, 1]; // mendung: jangan dipaksa berwarna
      const pale = 1 - smooth(0.05, 0.12, c);
      if (raw[2] > 0.004 && (raw[3] > 0.008 || raw[2] > 0.012)) return [deep, 0.024 * pale, 0.01 * pale, clamp(0.08 / c, 1, 1.6)]; // senja: dorong ke merah muda
      return [deep, 0, 0, clamp(0.14 / c, 1, 1.35)];
    }
    if (id === 'cahaya') { const pale = 1 - smooth(0.08, 0.16, c); return [0.015, 0.02 * pale, 0.045 * pale, 1.1]; }
    // Orang yang wajahnya ketemu sudah diatur terangnya. Selain itu dibantu paling banyak seperempat dari terang aslinya, biar yang teduh tetap teduh
    if (id === 'subjek') return [lit ? 0 : clamp(Math.min((0.6 - l) * 0.4, raw[1] * 1.25 - l), 0, 0.09) * (1 - smooth(0.7, 0.84, l)), 0, 0, 1.08];
    if (id === 'tanaman') return [clamp((0.44 - l) * 0.45, 0, 0.07), 0, 0, clamp(0.105 / Math.max(c, 0.02), 0.92, 1.28)];
    if (id === 'air') return [clamp(Math.min(Math.max(raw[1], 0.45), l) - l, -0.12, 0), 0, 0, clamp(0.1 / Math.max(c, 0.02), 1, 1.3)];
    if (id === 'tanah') return [l < 0.45 ? clamp((0.45 - l) * 0.4, 0, 0.06) : -0.04 * smooth(0.72, 0.88, l), 0, 0, clamp(0.07 / Math.max(c, 0.02), 1, 1.12)];
    // Latar putih polos (foto studio, PNG tempelan) dibiarkan: digelapkan cuma jadi abu-abu dengan lingkar putih di sekitar orangnya
    if (id === 'latar') return sub ? [-0.05 * smooth(0, 0.18, l - sub[1]) * smooth(0.45, 0.65, l) * (1 - smooth(0.88, 0.95, raw[1])), 0, 0, 0.94] : [clamp((0.4 - l) * 0.25, 0, 0.04), 0, 0, 1];
    return [-0.075 * smooth(0.35, 0.6, l), 0, 0, 0.88]; // pinggir
  }
  // Kalau foto contohnya punya bagian yang sama, bagian itu yang dikejar (langit ke langit, rumput ke rumput)
  const CHASE = { langit: 0.75, air: 0.65, tanaman: 0.6, tanah: 0.5, latar: 0.3, subjek: 0 };
  function chase(id, m, want, kali) {
    const s = Math.min(0.95, CHASE[id] * kali) * clamp((want[0] - 0.015) / 0.05, 0, 1), dl = (want[6] - m[6]) * s;
    let da = (want[7] - m[7]) * s, db = (want[8] - m[8]) * s;
    const k = Math.min(1, 0.05 * kali / (hypot(da, db) + 1e-6));
    return [clamp(dl, (id === 'langit' ? -0.08 : -0.02) * kali, 0.07 * kali), da * k, db * k, clamp((want[9] / Math.max(m[9], 0.01)) ** (0.4 * s), 0.8, 1.35)];
  }

  // Seberapa berlawanan warna asli langit atau airnya dengan filternya: 0 searah atau sudah dekat, 1 tidak terkejar dengan digeser. Filter yang langitnya memang tetap biru (sejuk) tidak ikut
  function berlawanan(id, asal, want, { own }) {
    if (id !== 'langit' && id !== 'air') return 0;
    const [,,,,,, l, a, b] = asal, [n,,,,,,, ra, rb] = want, c = hypot(a, b);
    return smooth(0.012, 0.03, c) * smooth(0.2, 0.35, l) * smooth(0.03, 0.055, hypot(ra - a, rb - b)) * (1 - smooth(0.3, 0.8, (a * ra + b * rb) / (c * hypot(ra, rb) + 1e-6))) * clamp((n - 0.01) / 0.008, 0, 1) * (1 - (own?.sejuk ?? 0));
  }

  // Contohnya tidak punya bagian itu: airnya memantulkan langit contohnya, dan langit filter yang tetap biru (sejuk) tidak lebih pekat dari biru contohnya
  function cadangan(id, m, ref) {
    const langit = ref?.area?.langit, [, h, c] = ref?.look.h[4] ?? [];
    return id === 'air' && langit ? [0.3, 0, 0, 0, 0, 0, m[6], ...langit.slice(7).map(x => x * 0.7)] : id === 'langit' && ref?.own?.sejuk === 1 ? [0.3, 0, 0, 0, 0, 0, m[6], c * Math.cos(h), c * Math.sin(h), c] : null;
  }

  // Dua bagian yang batasnya tidak kelihatan di foto (kabut, silau) harus dapat setelan yang mirip, kalau tidak jadi bercak.
  // Dilihat dari titik peralihannya: seberapa beda warna foto di kedua sisi batas itu.
  const seams = new WeakMap();
  function blend(area, v, order) {
    const { w, h, list, ch } = area;
    if (!seams.has(list)) seams.set(list, Mesin.seams(list, ch, w, h, Math.round(Math.max(w, h) / 40)).map(([p, q, gap]) => [p, q, 1 - gap])); // sama untuk semua versi yang dicoba dari foto itu
    const pull = seams.get(list).filter(([p, q]) => order.includes(p) && order.includes(q));
    for (let t = 0; t < 12; t++) for (const [p, q, same] of pull) for (let k = 0; k < 4; k++) { const d = (v[p][k] - v[q][k]) * same * 0.35; v[p][k] -= d; v[q][k] += d; }
  }

  // Setelan otomatis per bagian, dicari dengan mencoba lalu mengukur hasilnya. Hasil v: { langit: [terang, hangat, tint, saturasi], ... }, skala -1..1
  const perBagian = new WeakMap();
  function autoSpots(photo, ref, { auto, strength, skin }) {
    photo = photo.patok ?? photo; // sama seperti buildLUT
    if (ref?.mirip) ref = null; // tiap bagiannya cukup dirapikan, warnanya datang dari kubusnya
    const area = photo.area, lut = buildLUT(photo, ref, { auto, strength, skin });
    const hasil = kenangan(perBagian, photo, ref), key = [auto, strength, skin, !!ref?.area].join();
    if (hasil[key]) return hasil[key];
    const dekat = Math.min(1, strength), kali = Math.max(1, strength); // di atas 1 suasananya dikejar lebih jauh, bukan dilewati
    const { w, h } = pasang(photo), n = w * h, px = new Uint8Array(n * 4), L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
    const v = Object.fromEntries(area.list.map(x => [x.id, [0, 0, 0, 0]])), order = area.list.map(x => x.id).filter(id => !photo.deep || !['air', 'langit', 'cahaya'].includes(id)), grey = strength > 0 && ref?.look.mood.bw;
    const gambar = raw => {
      const all = new Float32Array(48);
      for (const id of order) all.set(v[id], Spots.IDS.indexOf(id) * 4);
      probe.draw(lut, { ...FLAT, auto: auto * 100 }, skin, raw, photo.light.fill, { v: all, body: !!v.subjek });
      probe.gl.readPixels(0, 0, w, h, probe.gl.RGBA, probe.gl.UNSIGNED_BYTE, px);
      Mesin.lab(px, { L, A, B });
    }, shot = raw => { if (raw) baca(photo, { L, A, B }, () => gambar(true)); else gambar(false); return measure(area, L, A, B, w, h, true); };
    const middle = () => Mesin.rank(L, 1, 0.5)[0];
    const orig = shot(true), first = shot(), before = middle(), goal = {}, lawan = {};
    for (const id of order) {
      const m = first[id], a = wish(id, m, first, orig[id], lut.faces.length > 0), r = ref?.area?.[id] ?? cadangan(id, m, ref);
      let g = a, from = 1; // from = kolom ukuran yang dipakai
      if (r && CHASE[id] && !ref.look.mood.bw) {
        const b = chase(id, m, r, kali), k = lawan[id] = berlawanan(id, orig[id], r, ref);
        // Warnanya berlawanan dengan filternya (langit biru, filternya emas): kalau cuma digeser berhenti di abu-abu. Warna aslinya dilepas dulu, baru diisi warna filternya.
        // Krem yang dipasang di langit yang lebih gelap kelihatan kusam, jadi terangnya ikut dinaikkan dan sisanya dibayar dengan warna yang lebih pekat
        if (k) {
          // Jangan kelewatan: di foto senja sungguhan pekat langitnya sekitar 0,08 dan warnanya tidak rata (ragam 0,025). Yang lebih pekat dari itu diredam, dan ragam warna aslinya disisakan sebanyak itu
          const laut = id === 'air', sisa = mix(1, laut ? 0.4 : clamp(0.025 / (siang(photo).ragam + 1e-6), 0.2, 0.36), k), naik = clamp((Math.max(r[6], laut ? 0 : 0.7) - m[6]) * 0.75, -0.05, 0.24);
          const c = hypot(r[7], r[8]) * (1 + 2.5 * clamp(r[6] - m[6] - naik, -0.16, 0.2)), wajar = 0.06 * kali, pekat = (c > wajar ? wajar + (c - wajar) * 0.4 : c) / Math.max(hypot(r[7], r[8]), 0.01) * (laut ? 0.8 : 1);
          b[0] = mix(b[0], naik, k); b[3] = sisa; for (const j of [1, 2]) b[j] = mix(b[j], r[6 + j] * pekat - m[6 + j] * sisa, k);
        }
        g = a.map((x, i) => mix(x, b[i], dekat)); if (dekat > 0.5) from = 6;
      }
      else if (ref) g = a.map((x, i) => i === 3 ? mix(x, 1, 0.5 * dekat) : i ? x * (1 - 0.6 * dekat) : x);
      // Masking seperti di foto contohnya (pisah): subjeknya tidak ikut turun, yang tenggelam di bayangan diangkat sedikit
      if (id === 'subjek' && ref?.own?.pisah) g[0] += ref.own.pisah * dekat * clamp(orig[id][1] + 0.05 * (1 - smooth(0.2, 0.45, orig[id][1])) - m[1] - g[0], 0, 0.14);
      // Langit siang tidak turun lebih dari ini dari terang aslinya
      // dan yang birunya hilang turunnya lebih sedikit lagi: abu-abu gelap di atas tanah yang kena matahari itu bukan mendung, tapi keruh
      if (id === 'langit' && ref) {
        const { k } = siang(photo), biru = smooth(0.02, 0.045, -orig[id][3]), sisa = hypot(m[2] * g[3] + g[1], m[3] * g[3] + g[2]) / Math.max(orig[id][4], 0.01);
        g[0] = mix(g[0], Math.max(g[0], orig[id][from] - 0.15 + 0.08 * biru * (1 - smooth(0.35, 0.7, sisa)) - m[from]), k);
      }
      if (grey && ref.filter && g[0] < 0) g = [g[0] * (1 - smooth(0.82, 0.93, orig[id][1])), ...g.slice(1)]; // putih tetap putih: di hitam putih langsung kelihatan kusam
      goal[id] = [m[from] + g[0], m[from + 1] * g[3] + g[1], m[from + 2] * g[3] + g[2], from];
      if (!grey) v[id][3] = g[3] - 1;
    }
    for (let t = 0; t < 4; t++) {
      const now = shot();
      for (const id of order) {
        const m = now[id], [gl, ga, gb, k] = goal[id], s = v[id], dl = gl - m[k], da = ga - m[k + 1], db = gb - m[k + 2];
        // Balikan dari rumus shader: terang, lalu (a, b) dipecah jadi hangat dan tint
        s[0] = clamp(s[0] + 0.8 * dl * (dl < 0 ? 1.8 : 2.6), -0.45, id === 'subjek' && ref?.own?.pisah || lawan[id] > 0.5 ? 0.7 : 0.3);
        if (grey) continue;
        const luas = 0.6 + 1.4 * (lawan[id] ?? 0);
        s[1] = clamp(s[1] + 0.8 * (0.018 * da + 0.07 * db) / 0.005224, -luas, luas);
        s[2] = clamp(s[2] + 0.8 * (0.06 * da - 0.018 * db) / 0.003924, -luas, luas);
      }
    }
    // Rem: seluruh foto tidak boleh jadi gelap gara-gara bagian yang diperdalam
    for (let t = 0; t < 3; t++) {
      shot();
      const drop = before - middle();
      if (drop <= 0.04 * kali) break;
      for (const id of order) if (v[id][0] < 0) v[id][0] *= 0.036 * kali / drop;
    }
    // Air memantulkan langit. Ini juga menyamarkan batasnya kalau laut sebagian terbaca sebagai langit
    if (v.air && v.langit && !photo.deep) v.air = v.air.map((x, i) => mix(x, v.langit[i], 0.5 * (1 - (lawan.air ?? 0))));
    blend(area, v, order);
    for (const id of order) v[id] = v[id].map(x => Math.round(x * 100) / 100 || 0);
    // Warna hasil yang ditampilkan di panel ikut diukur ulang
    if (lut.report) gambar(false);
    return hasil[key] = { v, report: lut.report?.map(r => ({ name: r.name, lab: [r.lab[0], mean(r.own, L, A, B), r.lab[2]] })) };
  }

  // Peta yang diburamkan: R terang radius besar, G terang radius kecil, BA warna radius kecil.
  function lightMap(src) {
    const c = fit(src, 400), w = c.width, h = c.height;
    const { L, A, B } = Mesin.lab(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data);
    const blur = (r, s = L) => { for (let t = 0; t < 3; t++) s = Mesin.box(s, w, h, r); return s; };
    const m = Math.max(w, h), big = blur(Math.max(1, Math.round(m * 0.03))), small = blur(Math.max(1, Math.round(m * 0.008)));
    // Kalau warnanya tercampur di tepi benda, langit di sebelah gunung dan gedung dikira kurang biru, tidak ikut diubah filternya, dan muncul garis terang
    const px = new Uint8Array(w * h * 4), near = Mesin.near(L, A, B, w, h, Math.max(2, Math.round(m * 0.012)));
    for (let i = 0; i < L.length; i++) { px[i * 4] = big[i] * 255 + 0.5; px[i * 4 + 1] = small[i] * 255 + 0.5; near.forEach((c, k) => { px[i * 4 + 2 + k] = clamp(c[i] * 2.5 + 0.5, 0, 1) * 255 + 0.5; }); }
    return { w, h, px };
  }

  // Arah gradasi: terang dari atas, miring ke sisi foto yang lebih terang. Tidak pernah dari bawah, walaupun pasir atau saljunya terang
  function slope({ w, h, px }) {
    let x = 0;
    for (let i = 0; i < w * h; i++) x += px[i * 4] * ((i % w + 0.5) / w - 0.5);
    x = clamp(x * 24 / 255 / (w * h), -0.6, 0.6);
    return [x, -1].map(v => v / (1 + Math.abs(x)));
  }

  const VERT = `#version 300 es
out vec2 uv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`;

  // Rumus warna untuk shader, dipakai juga oleh water.js. ok = warnanya masih bisa ditampilkan layar
  const GLSL = `// Arah sebuah warna. Abu-abu murni (B&W penuh) tidak punya arah: atan(0,0) di GPU Apple bisa "bukan angka", dan seluruh titiknya jadi hitam
float arah(float y,float x){ return atan(y,x==0.&&y==0.?1.:x); }
vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 gam(vec3 c){ return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 lab(vec3 c){
  vec3 q=pow(max(vec3(dot(c,vec3(.4122214708,.5363325363,.0514459929)),dot(c,vec3(.2119034982,.6806995451,.1073969566)),dot(c,vec3(.0883024619,.2817188376,.6299787005))),0.),vec3(1./3.));
  return vec3(dot(q,vec3(.2104542553,.793617785,-.0040720468)),dot(q,vec3(1.9779984951,-2.428592205,.4505937099)),dot(q,vec3(.0259040371,.7827717662,-.808675766)));
}
vec3 rgb(vec3 k){
  vec3 q=vec3(k.x+.3963377774*k.y+.2158037573*k.z,k.x-.1055613458*k.y-.0638541728*k.z,k.x-.0894841775*k.y-1.291485548*k.z); q=q*q*q;
  return vec3(dot(q,vec3(4.0767416621,-3.3077115913,.2309699292)),dot(q,vec3(-1.2684380046,2.6097574011,-.3413193965)),dot(q,vec3(-.0041960863,-.7034186147,1.7076147010)));
}
bool ok(vec3 c){ return all(greaterThanEqual(c,vec3(-.0005)))&&all(lessThanEqual(c,vec3(1.0005))); }
// Warna yang tidak bisa ditampilkan layar dikurangi pekatnya sampai bisa
vec3 paint(float L,vec2 ab){
  vec3 res=rgb(vec3(L,ab)); if(ok(res)) return res;
  float a=0.,b=1.; for(int i=0;i<8;i++){ float q=(a+b)*.5; if(ok(rgb(vec3(L,ab*q)))) a=q; else b=q; }
  return rgb(vec3(L,ab*a));
}
`;
  // Butiran film, dipasang paling akhir: di sini, atau di gerak.js kalau latarnya dikaburkan (yang kabur pun tetap berbutir). x = kuatnya, y = berapa butir per piksel.
  // Besarnya ikut ukuran foto, jadi layar dan hasil simpan sama. Paling terasa di tengah, hampir hilang di putih
  const FILM = `uniform vec2 film;
float acak(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float serat(vec2 p){ vec2 i=floor(p), f=p-i; f*=f*(3.-2.*f); return mix(mix(acak(i),acak(i+vec2(1,0)),f.x),mix(acak(i+vec2(0,1)),acak(i+1.),f.x),f.y)-.5; }
vec3 berbutir(vec3 c){
  if(film.x<=0.) return c;
  vec2 p=gl_FragCoord.xy*film.y; float l=dot(c,vec3(.3,.6,.1));
  return c+film.x*(serat(p)+.8*serat(p*2.17+41.))*mix(.055,.2,smoothstep(0.,.3,l)*(1.-.75*smoothstep(.5,1.,l)));
}`;
  const FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o;
uniform sampler2D src,map,lut; uniform vec2 size,butir; uniform float raw,skin,fill,sky; uniform vec4 fb[4]; uniform vec3 fk[4]; uniform float body, people;
uniform highp sampler3D cube; uniform sampler2D kurva; uniform float cubek,jaga; uniform sampler2D light; uniform float glow; uniform highp sampler2D deep; uniform sampler2D dust; uniform float beam,mist; uniform vec2 sun; uniform vec3 sunc,lit,shade; uniform vec4 lift; uniform float seen,wet,side,jarak; uniform highp sampler2DArray area; uniform vec4 sv[12]; uniform vec3 tone[12]; uniform float show[12];
uniform float exposure,saturation,warmth,tint,vignette,gradasi; uniform vec4 atur[3],lebih[36]; uniform int ada,lengkung,halus,dicampur; uniform vec3 campur[11]; ${FILM} uniform vec2 slope; uniform vec4 frame;
${GLSL}vec4 family(float h){ float p=fract(h/6.2831853)*256.; int i=int(p); return mix(texelFetch(lut,ivec2(i%256,1),0),texelFetch(lut,ivec2((i+1)%256,1),0),fract(p)); }
vec4 look(float x){ float p=clamp(x,0.,1.)*255.; int i=int(p); return mix(texelFetch(lut,ivec2(i,0),0),texelFetch(lut,ivec2(min(i+1,255),0),0),fract(p)); }
// Kedua belas bagian foto di titik ini, dan seberapa titik ini orang. Dibaca sekali di awal main(), dipakai berkali-kali
vec4 bagian[3]; float orang;
// Tetangga ke-i dari n yang tersebar rata sejauh r
vec3 dekat(int i,float n,vec2 r){ float a=float(i)*2.39996; return texture(src,uv+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/n)*r).rgb; }
vec4 petak(int g,float l,vec2 p){ return clamp(texture(area,vec3(p,float(g*2)))*l+texture(area,vec3(p,float(g*2+1))),0.,1.); }
// Seberapa titik ini ikut bagian ke-i. Yang diatur sendiri batasnya dipertegas: di sana geserannya bisa besar, dan pinggiran yang lembut jadi garis terang di sepanjang benda. Cahaya dan Pinggir memang harus memudar
float porsi(int i){ float w=bagian[i/4][i%4]; return (ada>>i&1)>0&&i!=1&&i!=7&&(halus>>i&1)<1 ? smoothstep(.25,.75,w) : w; }
// Kabut dan debu. Paling belakang tirai yang menutup langit, di depannya gumpalan di tiga jarak, tiap jarak bentuknya sendiri. Sisi yang menghadap cahaya terang, baliknya teduh.
// Yang dekat ada di depan semuanya, jadi tetap bersih. Bangunan dan gunung yang jauh menipis tapi tidak hilang, dan mataharinya tetap menembus
vec3 cloud(vec3 c,float far,float open){
  vec3 own=c;
  vec2 asp=size/max(size.x,size.y), p=uv*asp, way=(sun-uv)*asp*jarak, to=normalize(way+vec2(1e-4)); float sunny=exp(-dot(way,way)*2.6), full=min(1.,mist*1.7);
  float veil=texture(dust,p*.23+.13).r, fold=texture(dust,p*.9+.71).r;
  c=mix(c,mix(shade,lit,clamp(.10+.34*sunny+.55*(veil-.35)+.22*(fold-.5),0.,.8)),max(open*full,.62*mist*smoothstep(.25,.95,far)));
  for(int i=0;i<3;i++){
    float z=float(i), at=.90-.28*z, th=.70+.03*z-.40*mist;
    vec2 s=p*(.42+.22*z)+vec2(.37,.61)*(z+1.); vec4 t=textureLod(dust,s,1.5), f=texture(dust,s*3.7+.2,1.);
    float h=t.r+(f.r-.5)*.24, thick=smoothstep(th,th+.26+.10*z,h), front=mix(smoothstep(at-.30,at+.06,far),1.,open);
    float l=.42+dot(t.gb-.5,to)*1.0+dot(f.gb-.5,to)*.55+.26*(sunny-.3)+.30*(h-.6)-.30*(.5-t.a); l=smoothstep(-.12,1.12,l);
    c=mix(c,mix(shade,lit,l),thick*front*min(1.,mist*(1.35-.16*z)));
  }
  float disc=exp(-dot(way,way)*70.)*smoothstep(.55,.9,max(own.r,own.g));
  return mix(c,own,max(disc,.32*(1.-open)));
}
void main(){
  vec3 c=texture(src,uv).rgb;
  if(raw>.5){ o=vec4(c,1); return; }
  vec2 st=max(1.,max(butir.x,butir.y)/1800.)/butir; // satu titik fotonya, bukan satu titik layarnya: hasil di layar yang digambar lebih kecil tetap sama
  vec3 k=lab(lin(c)); vec4 m=texture(map,uv);
  // Yang nyaris hitam cuma punya beberapa tingkat gelap. Kalau diterangi, tiap tingkat jadi bercak, jadi diratakan dulu dengan tetangga yang sama gelapnya. Yang terang tidak ikut dihitung, supaya tidak ada pinggiran di sebelah benda
  float asli=k.x;
  if(asli<.14){
    vec4 s=vec4(c,1); vec2 r=max(size.x,size.y)*.014/size;
    for(int i=0;i<16;i++){ vec3 l=dekat(i,16.,r); s+=vec4(l,1)*(1.-smoothstep(.013,.052,dot(l,vec3(.25,.65,.1)))); } // warnanya dirata-rata dulu, baru dihitung terangnya sekali: tanpa GPU jauh lebih ringan
    k.x=mix(lab(lin(s.rgb/s.a)).x,asli,smoothstep(.07,.14,asli));
  }
  for(int i=0;i<3;i++) bagian[i]=petak(i,k.x,uv);
  // Geseran untuk seluruh foto, ditambah geseran tiap bagian sebanyak titik ini ikut bagian itu
  vec4 A[3]; for(int j=0;j<3;j++) A[j]=atur[j];
  if(ada>0){
    for(int i=0;i<12;i++) if((ada>>i&1)>0) for(int j=0;j<3;j++) A[j]+=porsi(i)*lebih[i*3+j];
    for(int j=0;j<3;j++) A[j]=clamp(A[j],-2.,2.);
    A[1].zw=clamp(A[1].zw,-1.,1.); A[2].z=clamp(A[2].z,-1.,1.);
  }
  float brilliance=A[0].x,highlights=A[0].y,shadows=A[0].z,contrast=A[0].w,brightness=A[1].x,black=A[1].y,white=A[1].z,vibrance=A[1].w,serat=A[2].x,definition=A[2].y,dehaze=A[2].z;
  orang=smoothstep(.55,.95,bagian[0].z);
  // Tekstur: serat yang lebih besar dari ketajaman dan lebih kecil dari definisi. Tetangga yang terangnya beda jauh (tepi benda) tidak dihitung, jadi tidak ada garis putih
  float halus=0.;
  if(serat!=0.){
    float s=0., w=0.; vec2 r=st*3.9;
    for(int i=0;i<12;i++){ float l=lab(lin(dekat(i,12.,r))).x, g=exp(-(l-k.x)*(l-k.x)/.0072); s+=g*l; w+=g; }
    float d=(k.x-s/max(w,1e-4))*min(1.,w/4.); halus= serat>0. ? serat*1.7*d*smoothstep(.0015,.008,abs(d)) : serat*.85*d;
  }
  float C0=length(k.yz), h=arah(k.z,k.y);
  float kulit=1.-smoothstep(.35,.7,abs(h-.9)), kulitnya=0.;
  if(body>.5){ // kulit yang kena cahaya merah muda. Kalau cuma sebagian yang dianggap kulit, mukanya belang. Warnanya dilihat dari sekitar titiknya: kalau per titik, langit senja yang terbaca sebagai orang jadi berbintik
    vec2 s=mix((m.ba-.50196)/2.5,k.yz,smoothstep(.04,.12,abs(k.x-m.y))); float hs=arah(s.y,s.x);
    if(hs<.9&&hs>-.3) kulit=max(kulit,(1.-smoothstep(.85,1.15,.9-hs))*(1.-smoothstep(.13,.18,length(s)))*orang);
    kulitnya=(1.-smoothstep(.45,.85,abs(hs-.85)))*smoothstep(.015,.04,length(s))*(1.-smoothstep(.17,.23,length(s)))*smoothstep(.12,.3,m.y);
  }
  float isSkin=kulit*smoothstep(.02,.05,C0)*(1.-smoothstep(.17,.23,C0))*smoothstep(.2,.4,k.x);
  float L0=k.x;
  float L=clamp(k.x+definition*.75*(k.x-m.y)*smoothstep(0.,.15,k.x),0.,1.);
  float base=clamp(m.x,0.,1.);
  vec4 t=look(L); float zone=mix(t.x,look(base).x,.6); L=t.x;
  float guard=skin*isSkin*.75;
  vec2 ab=k.yz*mix(t.w,1.,guard);
  float heaven=sky>.5 ? min(1.,bagian[0].x+bagian[0].y) : 0.;
  // Warna di sekitar titik ini (kecuali di tepi benda), supaya bintik di jalan, pasir, dan langit tidak dianggap warna sendiri-sendiri
  vec2 q0=mix((m.ba-.50196)/2.5,k.yz,smoothstep(.04,.12,abs(k.x-m.y))*(1.-heaven*step(m.y,k.x))); float Cb=length(q0), warm=mix(q0.y,k.z,smoothstep(.008,.025,abs(k.z-q0.y))); // di tepi benda pakai warna titiknya sendiri, kalau tidak muncul garis putih.
  // Kulit yang keterangan jadi kuning pucat: jangan diwarnai lagi
  vec2 shift=t.yz*(1.-guard); shift.x=mix(shift.x,max(shift.x,0.),smoothstep(.75,.9,k.x)*step(abs(h-1.4),.7));
  // Langit berubah pelan dari biru ke oranye. Hijau di tengahnya bukan daun, jadi aturan daun tidak berlaku di sana
  // Daun yang memang hijau tidak ikut warna cahaya sepenuhnya, biar tidak jadi toska atau ungu
  shift*=1.-.6*(1.-heaven)*smoothstep(.025,.07,Cb)*(1.-smoothstep(.45,.85,abs(arah(q0.y,q0.x)-2.05)));
  // Filter yang langitnya tetap biru (sejuk): warna hangatnya tidak dipasang ke yang aslinya biru
  float sejuk=texelFetch(lut,ivec2(1,2),0).w;
  if(sejuk>0.) shift*=1.-sejuk*smoothstep(.006,.024,Cb)*(1.-smoothstep(.75,1.15,abs(mod(arah(q0.y,q0.x)+6.2831853,6.2831853)-4.13)));
  shift*=1.-.5*smoothstep(.01,.05,shift.y)*(1.-smoothstep(.35,.65,L)); // kuning di bagian gelap jadinya hijau butek, bukan emas
  float up0=pow(clamp(L/max(L0,.03),.4,2.2),.75);
  ab=ab*up0+shift; q0=q0*mix(t.w,1.,guard)*up0+shift;
  // Birunya kabut dan bayangan jauh dilepas kalau langitnya jadi hangat. Orang, air, dan benda yang birunya pekat tidak
  float lepas=texelFetch(lut,ivec2(2,2),0).w;
  if(lepas>0.){ lepas*=.6*(1.-heaven)*(1.-smoothstep(0.,.5,bagian[0].z))*(1.-smoothstep(0.,.5,bagian[1].x))*smoothstep(.015,.045,Cb)*(1.-smoothstep(.1,.15,Cb))*(1.-smoothstep(.75,1.15,abs(mod(arah(m.a-.50196,m.b-.50196)+6.2831853,6.2831853)-4.13))); ab=mix(ab,shift,lepas); q0=mix(q0,shift,lepas); }
  float Cf=length(q0); vec4 fam=family(arah(q0.y,q0.x)+1e-5);
  float pale=smoothstep(.8,.93,k.x)*(1.-smoothstep(2.,2.4,abs(h)));
  float fw=smoothstep(.012,.06,Cf)*smoothstep(.004,.055,Cb)*(1.-guard)*(1.-pale);
  float H=mod(arah(q0.y,q0.x)+6.2831853,6.2831853);
  fw*=1.-heaven*smoothstep(1.1,1.5,H)*(1.-smoothstep(3.4,3.9,H));
  float an=fam.x*fw, cs=cos(an), sn=sin(an);
  float gr=mix(1.,fam.y,fw);
  ab=mat2(cs,sn,-sn,cs)*(q0*gr+(ab-q0)*min(gr,1.15));
  // Langit di dekat gunung dan gedung biasanya sedikit lebih pucat. Kalau dinilai per titik, di situ kurang digelapkan dan muncul pita terang, jadi birunya dilihat dari langit di sekitarnya
  // Masuk dan keluarnya pelan (tepi). Kalau tiba-tiba, langit yang warnanya melewati batas biru dan toska jadi bertambal
  float Cs=C0, fz=fw, tepi=smoothstep(3.4,3.7,H)*(1.-smoothstep(5.1,5.4,H));
  if(heaven>.1&&fam.z<0.&&tepi>0.){
    vec3 around=vec3(0); // bulan, lampu, dan burung tidak ikut dihitung, kalau ikut bayangannya tercetak di sekitarnya
    for(int i=0;i<16;i++){ float a=float(i)*.785398+(i<8?0.:.39); vec2 p=uv+vec2(cos(a),sin(a))*(i<8?.025:.06)*max(size.x,size.y)/size; vec4 q=texture(map,p), z=petak(0,q.y,p); around+=vec3((q.ba-.50196)/2.5,1.)*(1.-smoothstep(.05,.16,length(vec3(q.y-m.y,(q.ba-m.ba)*.8))))*min(1.,z.x+z.y)*step(abs(p.x-.5),.5)*step(abs(p.y-.5),.5); }
    around.xy/=max(around.z,1.);
    tepi*=smoothstep(.004,.04,length(around.xy*up0+shift)); // langit yang jadinya hampir netral tidak ikut, arah warnanya asal
    float blue=tepi*smoothstep(.1,.55,heaven)*length(around.xy);
    Cs=max(C0,blue); fz=max(fw,tepi*smoothstep(.012,.06,blue)*smoothstep(.004,.055,blue)*(1.-guard)*(1.-pale));
  }
  // Yang digelapkan terutama bagian terangnya, supaya tepi langit dengan benda gelap tetap mulus
  float zw=fam.z<0. ? smoothstep(.3,.72,L) : smoothstep(.1,.35,L)*(1.-smoothstep(.88,1.,L));
  // Biru yang masih pucat digelapkan sedikit saja, makin pekat makin penuh. Kalau tidak, langit senja jadi bernoda
  if(fam.z<0.) zw*=mix(1.,smoothstep(.015,.1,Cs),smoothstep(3.4,3.9,H)*(1.-smoothstep(4.9,5.4,H)));
  L=clamp(L+fam.z*fz*zw*smoothstep(.005,.032,Cs),0.,1.);
  // Hitam putih dengan saringan warna: daun, kulit, dan kayu jadi lebih terang, langit biru jadi lebih gelap
  L=clamp(L+texelFetch(lut,ivec2(0,2),0).w*warm*smoothstep(.1,.35,L),0.,1.);
  // Cahaya tambahan untuk orang jatuh ke seluruh badannya, bukan wajahnya saja, dan dikalikan seperti exposure supaya sisi terang dan teduhnya tetap beda.
  // Pinggir peta orang selalu melebar sedikit, jadi yang setengah-setengah tidak dihitung: kalau ikut, latarnya jadi bercahaya di sekeliling orang
  vec2 form=vec2(0); float ev=0., all=0., flesh=(1.-smoothstep(.5,.95,abs(h-.95)))*smoothstep(.008,.03,C0);
  for(int i=0;i<4;i++){ if(fb[i].z<=0.) continue; float r=length((uv-fb[i].xy)/max(fb[i].zw,vec2(1e-4))), d=1.-smoothstep(.75,1.7,r);
    ev+=d*log2(fk[i].x); form+=d*fk[i].yz; all+=d; }
  ev/=max(all,1.); form/=max(all,1e-4);
  float own= body>.5 ? orang : mix(.25,1.,flesh);
  ev=own*(ev+(body>.5?.8*people*(1.-min(all,1.)):0.));
  float fl=exp2(ev), Lf=L; L= fl>1. ? L*fl/(1.+(fl-1.)*L*L*L) : L*fl;
  if(form.x>1.) L=mix(L,form.y*pow(max(L,.01)/form.y,1.+(form.x-1.)*(1.-smoothstep(.65,.9,L))),own*min(all,1.));
  ab*=pow(clamp(L/max(Lf,.03),.6,1.8),.6);
  // Orangnya diedit tipis: kulit, rambut, dan bajunya sebagian kembali ke warna aslinya, sisanya tetap kena cahaya filternya supaya menyatu
  // Kulit sudah dijaga sendiri (guard), dan merahnya memang dirapikan filternya, jadi kembalinya cuma sedikit. Yang kembali tidak lebih pekat dari yang dimau filternya
  float tipis=body>.5 ? texelFetch(lut,ivec2(6,2),0).w*orang*(1.-.75*isSkin) : 0.;
  if(tipis>0.) ab=mix(ab,k.yz*min(t.w,1.)*pow(clamp(L/max(L0,.03),.4,2.2),.75),tipis);
  // Tiap bagian foto dengan setelannya sendiri: terang, hangat, tint, saturasi
  vec4 sp=vec4(0); vec4 mark=vec4(0);
  // Langit yang warnanya diganti: sela kecil di antara menara dan tepi yang ragu ikut sepenuhnya kalau warnanya masih sama dengan langit di sekitarnya. Kalau tidak, tersisa garis dan bintik biru
  float ikut=0.;
  if(sv[0].w<-.5&&bagian[0].x<.98&&bagian[1].x<.4&&orang<1.&&length((k-vec3(texelFetch(lut,ivec2(3,2),0).w,texelFetch(lut,ivec2(4,2),0).w,texelFetch(lut,ivec2(5,2),0).w))*vec3(.6,1.,1.))<.13){
    vec4 s=vec4(0); for(int i=0;i<16;i++){ float a=float(i)*2.39996; vec2 p=uv+vec2(cos(a),sin(a))*(i<8?.012:.03)*max(size.x,size.y)/size; vec4 q=texture(map,p); s+=vec4(q.y,(q.ba-.50196)/2.5,1.)*smoothstep(.6,.95,petak(0,q.y,p).x); }
    if(s.w>0.) ikut=min(1.,s.w*.4)*(1.-smoothstep(.02,.07,length((k-s.xyz/s.w)*vec3(.6,1.,1.))))*(1.-orang)*(1.-smoothstep(.1,.4,bagian[1].x));
  }
  for(int i=0;i<12;i++) if(show[i]>0.||sv[i]!=vec4(0)){ float w=porsi(i); w=i<1 ? max(w,ikut) : w*(1.-ikut); sp+=w*sv[i]; mark+=w*show[i]*vec4(tone[i],1); }
  if(sp.x!=0.){
    float a=L, u=exp2(sp.x*1.6);
    L= sp.x>0. ? L*u/(1.+(u-1.)*L) : L*mix(exp2(sp.x*.8),1.,.6*smoothstep(.95,1.,k.x));
    ab*=pow(clamp(L/max(a,.03),.5,2.),.75);
  }
  ab=ab*max(0.,1.+sp.w)+min(1.,L*3.)*(1.-.6*isSkin)*(sp.y*vec2(.018,.07)+sp.z*vec2(.06,-.018));
  // Contoh yang satu nada: semua warna ditarik ke nadanya menurut terangnya, sisanya warna sendiri. Kulit ikut lebih sedikit
  vec4 one=texelFetch(lut,ivec2(int(clamp(L,0.,1.)*255.+.5),2),0); ab=mix(ab,one.xy,one.z*(.9-max(body>.5?.35*isSkin*orang:0.,.5*tipis)));
  float L1=L;

  float g=exp2(exposure*.55);
  L= g>1. ? L*g/(1.+(g-1.)*L*L*L) : L*g;
  float lo=1.-smoothstep(.15,.85,zone), hi=smoothstep(.45,.92,zone);
  float up=shadows*.7+brilliance*.42+fill, dn=highlights*.5-brilliance*.14;
  float ks=exp2(up*lo*1.9); L=L*ks/(1.+(ks-1.)*L);
  float kh=exp2(dn*hi*1.9); L=L*kh/(1.+(kh-1.)*L);
  float kb=exp2(brightness*1.3); L=L*kb/(1.+(kb-1.)*L);
  L=clamp((L-black*.16)/(1.-black*.16),0.,1.);
  float kc=exp2((contrast+brilliance*.12)*.75);
  L= L<.55 ? .55*pow(L/.55,kc) : 1.-.45*pow((1.-L)/.45,kc);
  // Titik putih: cuma ujung terangnya yang ditarik atau ditahan
  if(white!=0.) L=clamp(L*(1.+white*.2*L*L*L),0.,1.);
  L=clamp(L+halus,0.,1.);
  // Kabut asli di foto: putih yang menumpuk rata di atas warnanya. Diambil sebanyak yang pucat dan terang di sekitar titiknya, supaya langit putihnya tetap putih
  if(dehaze!=0.){
    float tirai=smoothstep(.2,.8,base)*(1.-.65*smoothstep(.05,.16,Cb)), w=dehaze*(dehaze>0.?.7:.55)*(dehaze>0.?tirai:mix(.55,1.,tirai))*(1.-.5*(body>.5?orang:isSkin)), a=.86;
    if(w>0.){ float q=L>a ? a+(1.-a)*pow((L-a)/(1.-a),1.-.5*w) : max(max((L-a*w)/(1.-w),0.),L*(1.-.6*w)); ab/=1.-.75*w*smoothstep(.05,.3,L); L=q; }
    else { L=mix(L,.88,-w*(1.-.35*smoothstep(.5,0.,L))); ab*=1.+w; }
  }

  ab*=pow(clamp(L/max(L1,.03),.4,2.2),.75);
  float fade=min(1.,L*3.);
  ab+=fade*(warmth*vec2(.018,.07)+tint*vec2(.06,-.018));
  float C=length(ab);
  ab*=1.+vibrance*(vibrance>0.?1.1:.8)*(1.-smoothstep(.03,.2,C))*(1.-.5*isSkin);
  ab*= saturation>0. ? 1.+saturation : max(0.,1.+saturation);
  // Gradasi: sisi yang terang dinaikkan dan sedikit menguning, sisi seberangnya digelapkan. Yang sudah gelap tidak makin hitam, orangnya digelapkan separuh
  vec2 fr=(uv-frame.xy)/frame.zw; // letak di dalam bingkai potongnya
  if(gradasi>0.){
    float e=dot(fr-.5,slope)*2., a=L, u=exp2(.65*gradasi*smoothstep(.2,1.,e));
    L=L*u/(1.+(u-1.)*L); ab+=gradasi*smoothstep(.2,1.,e)*fade*min(1.,t.w)*vec2(0.,.016);
    L*=1.-.45*gradasi*(1.-smoothstep(-.45,.35,e))*smoothstep(0.,.35,L)*(1.-.5*(body>.5?orang:isSkin));
    ab*=pow(clamp(L/max(a,.03),.4,2.),.75);
  }
  vec2 v=(fr-.5)*2.; float r=smoothstep(.25,1.5,length(v));
  L=clamp(vignette>0. ? L*(1.-vignette*.75*r) : L-vignette*.45*r*(1.-L),0.,1.);

  // Yang tidak diterangi balik persis aslinya. Yang diterangi naiknya pelan, mulai dari terangnya hitam total (awal): terangnya dikali, jadi tanpa ini hitam total tetap hitam sedangkan tetangganya loncat
  L=max(L+(asli-L0)*(1.-smoothstep(1.05,1.5,L/max(L0,.02))),0.);
  float awal=max(max(L0,asli),texelFetch(lut,ivec2(0),0).x);
  if(L>awal){ float a=mix(awal,L,smoothstep(0.,.13,L0)); ab*=pow(a/L,.75); L=a; }

  vec3 res=paint(L,ab);
  // LUT punya pengguna dipasang sesudah semua koreksi, di angka sRGB biasa seperti di DaVinci dan Photoshop. Kabut, matahari, dan glow di atasnya
  if(cubek>0.){ vec3 s=gam(clamp(res,0.,1.)), awal=lab(res); float n=float(textureSize(cube,0).x); res=lin(clamp(mix(s,texture(cube,(s*(n-1.)+.5)/n).rgb,cubek),0.,1.));
    // Mirip banget: kulit orang ikut terang dan sedikit cahaya contohnya, warnanya tetap kulit
    if(jaga>0.&&body>.5){ vec3 jadi=lab(res); float muka=0.; for(int i=0;i<4;i++) muka=max(muka,1.-smoothstep(.75,1.3,length((uv-fb[i].xy)/max(fb[i].zw,vec2(1e-4))))); // pantulan mengilap di wajah hampir tidak berwarna, jadi tidak terbaca sebagai kulit
      float j=jaga*max(max(kulitnya,muka),.3)*orang, l=mix(jadi.x,awal.x,.4*j); res=paint(l,mix(jadi.yz,awal.yz*pow(clamp(l/max(awal.x,.03),.4,2.),.75),.72*j)); } }
  // Campur warna: tiap warna digeser rona, kepekatan, dan terangnya sendiri. Warna di antara dua tengah memakai campuran keduanya, jadi tidak ada batas yang patah
  if((dicampur&1)>0){
    const float T[9]=float[9](.44,.98,1.78,2.45,3.4,4.5,5.2,5.95,6.7232);
    vec3 e=lab(res); float c=length(e.yz), a=mod(arah(e.z,e.y)-T[0]+12.5663706,6.2831853)+T[0], n=smoothstep(.008,.05,c); vec3 g=vec3(0);
    for(int i=0;i<8;i++) if(a>=T[i]&&a<=T[i+1]) g=mix(campur[i],campur[(i+1)%8],smoothstep(0.,1.,(a-T[i])/(T[i+1]-T[i])));
    float x=g.x*.55, l=clamp(e.x*exp2(g.z*.9*n),0.,1.);
    res=paint(mix(e.x,l,1.-.6*smoothstep(.85,1.,e.x)),mat2(cos(x),sin(x),-sin(x),cos(x))*e.yz*(1.+g.y*(g.y>0.?1.1*(1.-.5*smoothstep(.1,.25,c)):1.)));
  }
  // Color Grading: bayangan, midtone, dan highlight diberi warna dan terangnya sendiri. Hitam dan putihnya tetap di tempat
  if(dicampur>1){
    vec3 e=lab(res), g=mix(mix(campur[8],campur[9],smoothstep(.15,.6,e.x)),campur[10],smoothstep(.56,.95,e.x));
    res=paint(pow(clamp(e.x,0.,1.),exp2(-.8*g.z)),e.yz+g.xy);
  }
  // Kurva buatan pengguna, paling akhir seperti lapisan Curves di Photoshop. Baris 0 sampai 11 kurva tiap bagian, baris 12 kurva seluruh fotonya
  if(lengkung>0) for(int i=0;i<13;i++) if((lengkung>>i&1)>0){
    #define LIHAT(x) texture(kurva,vec2(((x)*255.+.5)/256.,(float(i)+.5)/13.))
    vec3 s=gam(clamp(res,0.,1.)); vec3 e=lab(lin(vec3(LIHAT(s.r).r,LIHAT(s.g).g,LIHAT(s.b).b))); float l=LIHAT(clamp(e.x,0.,1.)).a;
    vec3 jadi=paint(l,e.yz*mix(1.,clamp(l/max(e.x,.02),0.,1.6),.6));
    if(i>11) res=jadi; else res=mix(res,jadi,porsi(i));
  }
  float dith=(${ACAK})/255.;
  res=clamp(res,0.,1.);
  float far=0.; vec4 q;
  if(beam+mist>0.){ q=texture(deep,uv); far=clamp(q.x*k.x+q.y,0.,1.); }
  if(mist>0.) res=mix(min(res,1.),cloud(min(res,1.),far,bagian[0].x*smoothstep(.6,.85,far)),1.-.92*(body>.5?orang:0.));
  float grit=smoothstep(.006,.022,abs(k.x-m.y)); // bintik halus tidak ikut ditegaskan
  if(beam>0.&&wet>.5){
    // Bawah air: bendanya tidak disentuh, itu tugas water.js. Di sini cuma cahaya yang turun dari permukaan, makin jauh dan makin ke bawah makin redup.
    float d=length((uv-sun)*size)/max(size.x,size.y)*jarak, L=lab(res).x;
    vec3 tint=mix(sunc,res/max(max(res.r,max(res.g,res.b)),.02),.6);
    res=1.-(1.-min(res,1.))*(1.-tint*(1.-exp(-beam*(.25+.75*q.z)*exp(-d*d*4.5)*mix(.1,.9,far)*smoothstep(.12,.4,L)*(1.-.6*smoothstep(.6,.85,L)))));
  }
  else if(beam>0.&&side>.5){
    // Efek filter: warnanya sudah dari filternya, jadi yang ditambah cuma cahaya yang masuk dari arah mataharinya lalu memudar. Di atas biru hampir netral, supaya tidak jadi ungu
    float d=length((uv-sun)*size)/max(size.x,size.y)*jarak, hit=(.2+.8*q.z)*(.14*exp(-d*d*1.5)+.86*exp(-d*d*7.))*mix(.5,1.,far)*mix(.45,1.,smoothstep(0.,.5,lab(res).x));
    vec3 tone=mix(sunc*vec3(1.,.84,.62),vec3(.96,.93,.88),.8*smoothstep(.04,.35,(res.b-res.r)/(res.b+.02)));
    res=1.-(1.-min(res,1.))*(1.-tone*(1.-exp(-2.6*beam*hit)));
  }
  else if(beam>0.){
    float d=length((uv-sun)*size)/max(size.x,size.y)*jarak, near=1.-smoothstep(.3,.9,far), full=min(1.,beam*1.8), air=smoothstep(.25,.6,q.w);
    // 1. Terang: bagian tengah diangkat, hitamnya tetap di tempat. Tekstur yang dekat ditegaskan, yang jauh dihaluskan.
    vec3 e=lab(res); float a=e.x>lift.x ? lift.x+(1.-lift.x)*pow((e.x-lift.x)/(1.-lift.x),lift.y) : e.x;
    float fine=(1.-smoothstep(mix(.012,.03,near),mix(.045,.1,near),abs(k.x-m.y)))*smoothstep(0.,.15,k.x)*(1.-air*(1.-near)); // tepi benda dan langit tidak disentuh, kalau tidak muncul garis di sepanjang tepinya
    a+=(k.x-m.y)*fine*(near*1.2*grit-(1.-near)*.6);
    a=mix(a,e.x,air*(1.-seen)*(1.-near)); // mataharinya tidak ada di foto: langitnya dibiarkan
    a*=1.-.14*near*smoothstep(.55,1.1,d);
    vec2 g=(e.yz-lift.zw*min(1.,e.x*3.)-(k.yz-(m.ba-.50196)/2.5)*fine*.85*(1.-near))*pow(clamp(a/max(e.x,.03),.5,2.4),.85); float Cg=length(g), Hg=mod(arah(g.y,g.x)+6.2831853,6.2831853);
    float who=max(isSkin*.6,bagian[0].z*(1.-smoothstep(.9,1.4,abs(h-.6)))); // kulit pucat warnanya hampir merah muda, jadi rentangnya lebar kalau memang di badan orang
    g=mix(g,e.yz*pow(clamp(a/max(e.x,.03),.6,1.8),.3),.85*who); // kulit tetap warnanya sendiri
    // 2. Warna: biru pucat dibuang dan digeser ke toska, jingga dan merah dipekatkan (kulit orang tidak), daun menghangat
    float blue=smoothstep(3.5,4.,Hg)*(1.-smoothstep(4.85,5.15,Hg)), strong=smoothstep(.05,.13,Cg), leaf=smoothstep(1.8,2.05,Hg)*(1.-smoothstep(2.6,3.,Hg));
    float ember=(1.-smoothstep(1.3,1.7,Hg)*(1.-smoothstep(5.9,6.2,Hg)))*smoothstep(.015,.05,Cg)*smoothstep(.15,.38,a)*(1.-.9*who);
    float turn=blue*(3.95-Hg)*mix(.75,.4,strong)-leaf*.2;
    g=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*g*mix(1.,mix(.5,.88,strong),blue)*(1.+ember*mix(.3,1.2,near)*max(0.,1.-Cg/.15));
    a+=.05*ember*near*smoothstep(.02,.07,Cg)*(1.-smoothstep(.6,.9,a));
    // 3. Kedalaman: yang dekat hangat, yang jauh dingin, sekitar mataharinya persik
    g+=smoothstep(.1,.4,a)*(1.-smoothstep(.75,.97,a))*mix(mix(vec2(-.009,-.006)*(1.-air),vec2(.016,.016),seen*exp(-d*d*4.)),vec2(.007,.015),near)*(1.-.8*who);
    res=mix(res,clamp(paint(clamp(a,0.,1.),g),0.,1.),full);
    // 4. Cahayanya ditarik dari matahari. Di atas biru dibuat netral, karena biru ditambah jingga jadi ungu.
    float hit=(.35+.65*q.z)*(.05+.95*exp(-d*d*6.5))*mix(.4*smoothstep(.3,.7,e.x),1.,seen);
    vec3 tone=mix(mix(sunc,sunc*vec3(1.,.9,.78),smoothstep(.1,.6,d)),mix(vec3(.88,.94,.93),res/max(max(res.g,res.b),.02),.8*max(strong,air*smoothstep(.045,.1,Cg))),.9*smoothstep(.08,.45,(res.b-res.r)/(res.b+.02)));
    res=1.-(1.-min(res,1.))*(1.-tone*(1.-exp(-2.2*beam*hit*mix(.04,1.,far*far*far))));
  }
  if(glow>0.) res=1.-(1.-res)*exp(-max(texture(light,uv).rgb,0.)*glow);
  c=berbutir(gam(res)+dith);
  if(mark.a>0.) c=mix(c,mark.rgb/mark.a,.6*min(1.,mark.a));
  o=vec4(c,1);
}`;

  // Glow: cahaya dari bagian yang terang merembes ke sekitarnya (pendar di rust/src/piksel.rs). Batas terang dan kuatnya diukur dari fotonya:
  // lampu kecil dikuatkan, langit luas ditahan supaya tidak keterangan. Urutannya sama dengan nomor gaya di sana.
  const GLOWS = ['bloom', 'streak', 'analog'];

  // Warna kabut = warna langit di hasil akhir, jadi ikut filternya. Terangnya dijaga: siang tidak menyilaukan, malam tidak jadi abu-abu terang.
  function mistColor(px, w, h) {
    const c = [0, 0, 0], P = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2); let q = 1e-6;
    for (let i = 0; i < w * h; i++) {
      const r = P[px[i * 4]], g = P[px[i * 4 + 1]], b = P[px[i * 4 + 2]], t = (0.02 + (i / w | 0) / h) ** 2 * (r * 0.21 + g * 0.72 + b * 0.07); // baris pertama = bawah foto
      q += t; c[0] += t * r; c[1] += t * g; c[2] += t * b;
    }
    const m = c.map(x => x / q), l = m[0] * 0.21 + m[1] * 0.72 + m[2] * 0.07, to = clamp(l, 0.05, 0.62);
    return m.map(x => (l + (x - l) * 0.7) * to / (l + 1e-6));
  }
  // Warna debu yang kena cahaya dan yang teduh. Ada contohnya: ikut contoh, tapi terangnya ikut langit foto ini. Tanpa contoh: kabut rata dari warna langitnya sendiri
  function dustColor(own, px, w, h) {
    if (!own) { const sky = mistColor(px, w, h); return [sky.map(x => Math.min(1, x * 1.15)), sky]; }
    let t = 0; // terang separuh atas fotonya: di malam hari debunya ikut gelap
    for (let i = (h >> 1) * w; i < w * h; i++) t += (px[i * 4 + 1] / 255) ** 2.2;
    const k = mix(0.25, 1, smooth(0.02, 0.16, t / (w * h - (h >> 1) * w)));
    return own.map(([L, a, b]) => srgb([Math.min(L, 0.93), a, b]).map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4) * k));
  }
  // Satu petak 512 x 512 gumpalan debu yang tepinya nyambung: R tebalnya, GB arah miring permukaannya (untuk sisi terang dan teduh), A serat halusnya
  // Isinya selalu sama, jadi dicicil 8 baris tiap giliran selagi webnya menganggur (lembutkan, dimulai begitu ada foto yang dipasang). Kalau keburu dipakai, sisanya dihitung sekaligus
  let petak, cicil;
  function puffs() { cicil ??= gumpalan(); while (!petak) petak = cicil.next().value; return petak; }
  function lembutkan() { if (!petak) { petak = cicil.next().value; setTimeout(lembutkan, 30); } }
  function* gumpalan() {
    const N = 512, n = N * N; let s = 7;
    const rnd = () => { s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0; return ((s ^ s >>> 14) >>> 0) / 4294967296; };
    const layer = g => {
      const gx = new Float32Array(g * g), gy = new Float32Array(g * g); for (let i = 0; i < g * g; i++) { const t = rnd() * 6.2832; gx[i] = Math.cos(t); gy[i] = Math.sin(t); }
      return (x, y) => {
        x = (x % 1 + 1) % 1 * g; y = (y % 1 + 1) % 1 * g;
        const a = x | 0, b = y | 0, u = x - a, v = y - b, p = u * u * u * (u * (u * 6 - 15) + 10), q = v * v * v * (v * (v * 6 - 15) + 10), a1 = (a + 1) % g, B = b % g * g, C = (b + 1) % g * g, i = B + a % g, j = B + a1, k = C + a % g, l = C + a1;
        return mix(mix(gx[i] * u + gy[i] * v, gx[j] * (u - 1) + gy[j] * v, p), mix(gx[k] * u + gy[k] * (v - 1), gx[l] * (u - 1) + gy[l] * (v - 1), p), q);
      };
    };
    const W = [3, 7, 3, 7].map(layer), O = [4, 8, 16, 32, 64].map(layer), h = new Float32Array(n), f = new Float32Array(n);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, a = u + 0.07 * W[0](u, v) + 0.035 * W[1](u, v), b = v + 0.07 * W[2](u, v) + 0.035 * W[3](u, v); let t = W[0](b, a) * 1.3, k = 0.5;
      for (let o = 0; o < 5; o++, k *= 0.52) { const c = O[o](a, b); t += k * (o < 4 ? 0.7 - 2 * Math.abs(c) : c); if (o === 3) f[y * N + x] = c; }
      h[y * N + x] = t;
      if (!(~x & 511 | ~y & 7)) yield;
    }
    const all = Float32Array.from(h).sort(), lo = all[n * 0.02 | 0], hi = all[n * 0.98 | 0], at = (x, y) => (h[(y & 511) * N + (x & 511)] - lo) / (hi - lo);
    const hasil = new Uint8Array(n * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const lean = (dx, dy) => Math.tanh(-3 * (at(x + 16 * dx, y + 16 * dy) - at(x - 16 * dx, y - 16 * dy)) - 1.6 * (at(x + 4 * dx, y + 4 * dy) - at(x - 4 * dx, y - 4 * dy)));
      hasil.set([clamp(at(x, y), 0, 1) * 255, (0.5 + 0.5 * lean(1, 0)) * 255, (0.5 + 0.5 * lean(0, 1)) * 255, clamp(0.5 + f[y * N + x], 0, 1) * 255], (y * N + x) * 4);
      if (!(~x & 511 | ~y & 7)) yield;
    }
    return hasil;
  }
  // [hitamnya, pangkat, a, b]: seberapa perlu diangkat, dan semburat birunya yang dibuang. Foto gelap diangkat banyak, yang sudah terang hampir tidak.
  // Langit tidak dihitung: langit biru itu warnanya sendiri, bukan semburat.
  function liftOf(px, w, h, sun) {
    const l = [], cast = [0, 0]; let q = 1e-6;
    for (let i = 0; i < w * h; i++) {
      const x = Math.floor((i % w + 0.5) / w * sun.w), y = Math.floor((1 - ((i / w | 0) + 0.5) / h) * sun.h), k = 1 - sun.px[(y * sun.w + x) * 4 + 3];
      if (k < 0.85) continue;
      const c = oklab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), t = smooth(0.08, 0.25, c[0]) * (1 - smooth(0.1, 0.16, hypot(c[1], c[2])));
      l.push(c[0]); q += t; cast[0] += t * c[1]; cast[1] += t * c[2];
    }
    if (l.length < 99) return [0, 1, 0, 0];
    l.sort((a, b) => a - b);
    const lo = clamp(l[l.length * 0.03 | 0], 0, 0.2), mid = l[l.length >> 1], to = mid + 0.7 * Math.max(0, 0.62 - mid), b = cast[1] / q, strong = hypot(cast[0] / q, b), k = 0.85 * smooth(0.002, 0.02, -b) * Math.min(1, 0.04 / (strong + 1e-6)) * clamp(1 + Math.abs(cast[0]) / cast[1], 0, 1); // dibatasi, kalau lebih fotonya memang biru. Toska itu laut, bukan semburat
    return [lo, clamp(Math.log((to - lo) / (1 - lo)) / Math.log(Math.max(0.02, mid - lo) / (1 - lo)), 0.5, 1), k * cast[0] / q, k * b];
  }
  // Warna cahaya matahari diambil dari sekitar mataharinya di hasil akhir, jadi senada dengan filternya. Tidak pernah putih polos.
  function sunColor(px, w, h, sun) {
    const c = [0, 0, 0];
    for (let i = 0; i < w * h; i++) {
      const d = hypot(((i % w) / w - sun.x) * w, (1 - (i / w | 0) / h - sun.y) * h) / Math.max(w, h) * sun.jarak, v = [0, 1, 2].map(k => (px[i * 4 + k] / 255) ** 2.2), l = v[0] * 0.21 + v[1] * 0.72 + v[2] * 0.07, t = Math.exp(-d * d * 14) * l * l;
      v.forEach((x, k) => { c[k] += t * x; });
    }
    const top = Math.max(...c, 1e-6), hue = c.map(x => x / top), grey = Math.max(...hue) - Math.min(...hue) < 0.02, warm = [1, 0.8, 0.56];
    const out = hue.map((x, k) => grey ? 1 : x * 0.35 + warm[k] * 0.65), m = Math.max(...out);
    return out.map(x => x / m * 0.95);
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
      if (!gl) throw new Error('webgl');
      const p = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, code); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p); gl.useProgram(this.main = p);
      gl.bindVertexArray(gl.createVertexArray());
      const letak = {}; this.u = n => letak[n] === undefined ? letak[n] = gl.getUniformLocation(p, n) : letak[n]; // di iPhone tiap pertanyaan ini menunggu GPU, jadi ditanya sekali saja
      ['src', 'map', 'lut', '', 'light', 'mini', 'deep', 'dust'].forEach((n, i) => {
        if (!n) return; // nomor 3 dipakai setSpots
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
        const f = n === 'lut' ? gl.NEAREST : gl.LINEAR;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (n !== 'mini') gl.uniform1i(this.u(n), i);
      });
      gl.uniform1i(this.u('cube'), 8);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, f, gl.LINEAR);
      for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, f, gl.CLAMP_TO_EDGE);
      gl.uniform1i(this.u('kurva'), 13);
      gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
      for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE3);
      gl.uniform1i(this.u('area'), 3);
      this.setSpots(null);
    }
    // layers = [a, b, a, b, ...], tiap lapis berisi 4 bagian foto (lihat Spots.snap). only = nomor lapis yang berubah saja
    setSpots(layers, w = 1, h = 1, only) {
      this.isi = {}; this.lapis = null;
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE3);
      if (only == null) {
        gl.deleteTexture(this.area);
        this.area = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.area);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, w, h, 6);
        for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, f, gl.LINEAR);
        for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, f, gl.CLAMP_TO_EDGE);
      }
      layers?.forEach((px, i) => { if (only == null || i >> 1 === only) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.FLOAT, px); });
    }
    get maxSide() { const gl = this.gl; return Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)); }
    // sisi = sisi panjang kanvasnya, kosong = sebesar fotonya
    setImage(src, map, sisi) {
      this.isi = {}; // tanda bahwa isinya berganti, lihat easel di selera.js
      if (map.w > 8) cicil ??= (setTimeout(lembutkan), gumpalan());
      const gl = this.gl, isi = sisi && sisi < Math.max(src.width, src.height) ? fit(src, sisi) : src; // dikecilkan halus dulu, kalau tidak tepinya bergerigi
      this.canvas.width = isi.width; this.canvas.height = isi.height; this.src = src; this.small = null; this.rembes = {};
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, isi);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, map.w, map.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, map.px);
      gl.uniform2fv(this.u('slope'), slope(map));
    }
    // spots = { v: 12 x [terang, hangat, tint, saturasi], x: 12 x geseran LEBIH, ada: bit bagian yang punya x, kurva: 12 x kurva, show: 12 x kuat tanda, tone: 12 x warna tanda }
    // cepat = dipakai selagi digeser: digambar sebesar itu saja (0..1) lalu dibesarkan, dan glow, kabut, serta sinarnya memakai hitungan terakhir. Tanpa cepat selalu penuh, jadi hasil akhirnya tidak berubah
    draw(lut, adj, skin, raw, fill = 0, spots, cepat = 0) {
      const gl = this.gl, { width, height } = this.canvas, w = Math.round(width * (cepat || 1)), h = Math.round(height * (cepat || 1));
      this.luas = [w, h];
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 256, 3, 0, gl.RGBA, gl.FLOAT, lut);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(this.u('size'), w, h); gl.uniform2f(this.u('butir'), this.src.width, this.src.height);
      gl.uniform1f(this.u('raw'), raw ? 1 : 0);
      const f = this.frame; gl.uniform4f(this.u('frame'), f?.x ?? 0, f?.y ?? 0, f?.w ?? 1, f?.h ?? 1); // gradasi dan vignette ikut pinggir potongannya
      gl.uniform1f(this.u('skin'), skin ? 1 : 0);
      gl.uniform1f(this.u('fill'), fill * adj.auto / 100);
      const { cube, cubek } = lut;
      if (cube && this.cube !== cube) {
        const { n, lo, hi, px } = this.cube = cube, all = new Float32Array(n ** 3 * 4);
        for (let i = 0; i < n ** 3; i++) for (let c = 0; c < 3; c++) all[i * 4 + c] = lo + px[i * 3 + c] / 65535 * (hi - lo);
        gl.activeTexture(gl.TEXTURE8);
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, n, n, n, 0, gl.RGBA, gl.FLOAT, all);
      }
      gl.uniform1f(this.u('cubek'), cube ? cubek : 0); gl.uniform1f(this.u('jaga'), lut.jaga ?? 0);
      const kurva = Array.from({ length: 13 }, (_, i) => Kurva.meja(i > 11 ? adj.kurva : spots?.kurva?.[i])), pakai = kurva.reduce((t, k, i) => k ? t | 1 << i : t, 0);
      if (pakai && !this.kurva?.every((k, i) => k === kurva[i])) {
        const px = new Float32Array(13 * 1024);
        (this.kurva = kurva).forEach((k, i) => { if (k) px.set(k, i * 1024); });
        gl.activeTexture(gl.TEXTURE13); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, 13, 0, gl.RGBA, gl.FLOAT, px);
      }
      gl.uniform1i(this.u('lengkung'), pakai);
      const fs = (lut.faces || []).slice(0, 4), box = new Float32Array(16).fill(-9), gain = new Float32Array(12).fill(1);
      fs.forEach((f, i) => { box.set(f.slice(0, 4), i * 4); gain.set(f.slice(4), i * 3); });
      gl.uniform4fv(this.u('fb[0]'), box); gl.uniform3fv(this.u('fk[0]'), gain);
      gl.uniform1f(this.u('people'), fs.reduce((t, f) => t + Math.log2(f[4]), 0) / (fs.length || 1)); // rata-rata, untuk badan dan orang yang wajahnya tidak ketemu
      gl.uniform1f(this.u('sky'), spots && lut.sky ? 1 : 0); // area langitnya sudah ketemu
      gl.uniform1f(this.u('body'), spots?.body ? 1 : 0); // area orangnya sudah ketemu: cahaya wajah tidak boleh bocor ke latar
      gl.uniform4fv(this.u('sv[0]'), spots?.v ?? new Float32Array(48));
      gl.uniform1fv(this.u('show[0]'), spots?.show ?? new Float32Array(12));
      if (spots?.tone) gl.uniform3fv(this.u('tone[0]'), spots.tone);
      for (const n in FLAT) if (n !== 'auto' && !LEBIH.includes(n)) gl.uniform1f(this.u(n), (adj[n] ?? 0) / 100);
      gl.uniform4fv(this.u('atur[0]'), [...LEBIH.map(n => (adj[n] ?? 0) / 100), 0]); // GPU menerimanya per empat angka, jadi digenapkan 12
      gl.uniform1i(this.u('ada'), spots?.ada ?? 0); gl.uniform1i(this.u('halus'), spots?.halus ?? 0);
      const warna = adj.grading, film = [(adj.butiran ?? 0) / 100, ({ halus: 1700, kasar: 720 }[adj.butir] ?? 1100) / Math.max(w * (f?.w ?? 1), h * (f?.h ?? 1))];
      gl.uniform1i(this.u('dicampur'), (adj.campur ? 1 : 0) + (warna ? 2 : 0));
      if (adj.campur || warna) gl.uniform3fv(this.u('campur[0]'), [...(adj.campur ?? Array(24).fill(0)).map(n => n / 100), ...[0, 3, 6].flatMap(i => { const [a, s, l] = warna?.slice(i) ?? [0, 0, 0]; return [Math.cos(a * Math.PI / 180) * s * 0.0012, Math.sin(a * Math.PI / 180) * s * 0.0012, l / 100]; })]);
      if (spots?.ada) gl.uniform4fv(this.u('lebih[0]'), spots.x);
      gl.uniform1f(this.u('glow'), 0); gl.uniform2f(this.u('film'), 0, 0);
      gl.uniform1f(this.u('beam'), 0);
      gl.uniform1f(this.u('mist'), 0);
      if (!raw && (adj.glow > 0 || (adj.sinar > 0 || adj.kabut > 0) && this.sun)) this.spill(adj, spots, lut, cepat);
      const move = !raw && (adj.gerak > 0 || adj.buram > 0 && this.body?.soft || adj.aura > 0 && this.body?.pijar) && this.body && !spots?.show?.some(v => v); // selagi memilih bagian, tandanya jangan ikut kabur
      if (move) (this.sweep ??= new Gerak.Sweep(gl)).begin(w, h); else gl.uniform2f(this.u('film'), ...film);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (move) { this.sweep.end(this.body, film, adj); gl.useProgram(this.main); }
      if (w < width) this.besarkan(w, h);
    }
    // Gambarnya tetap di kanvas yang sama (pojoknya saja), baru disalin dan dibesarkan. Kalau digambar ke tempat lain, rumusnya disusun ulang dulu: 1,4 detik tanpa GPU
    besarkan(w, h) {
      const gl = this.gl, { width, height } = this.canvas, k = this.kecil ??= { f: gl.createFramebuffer(), b: gl.createRenderbuffer() };
      if (k.w !== w || k.h !== h) {
        Object.assign(k, { w, h });
        gl.bindRenderbuffer(gl.RENDERBUFFER, k.b); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, k.b);
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, k.f);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, k.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // Sudah selesai digambar GPU-nya atau belum, tanpa menunggu
    tandai() { const gl = this.gl; if (this.janji) gl.deleteSync(this.janji); this.janji = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); this.kapan = performance.now(); gl.flush(); }
    get sibuk() {
      const gl = this.gl;
      if (!this.janji || gl.clientWaitSync(this.janji, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - this.kapan < 1000) return !!this.janji;
      gl.deleteSync(this.janji); this.janji = null; return false;
    }
    // Versi kecilnya diwarnai, untuk dibaca spill(). Ukurannya selalu sama, jadi layar dan hasil simpan kembar. Sesudahnya panggil balik()
    mini() {
      const gl = this.gl;
      if (!this.small) {
        const s = fit(this.src, 320);
        this.small = { w: s.width, h: s.height };
        gl.activeTexture(gl.TEXTURE5);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, s);
        this.fbo ??= gl.createFramebuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb ??= gl.createRenderbuffer());
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, s.width, s.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rb);
      }
      const { w, h } = this.small;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.viewport(0, 0, w, h);
      gl.uniform1i(this.u('src'), 5);
      gl.uniform1fv(this.u('show[0]'), new Float32Array(12));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    balik() {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, ...this.luas);
      gl.uniform1i(this.u('src'), 0);
    }
    // Rembesan cahaya, kabut, dan sinarnya dihitung dari versi kecil itu
    spill(adj, spots, lut, cepat) {
      const gl = this.gl, { sun } = this, r = this.rembes, sinar = adj.sinar > 0 && sun, kabut = adj.kabut > 0 && sun, gaya = Math.max(0, GLOWS.indexOf(adj.glowstyle));
      // Membaca balik gambarnya menunggu GPU selesai. Selagi digeser itu yang membuat patah-patah, jadi yang sudah pernah dihitung dipakai dulu
      if (!cepat || sinar && r.sinar !== sun || kabut && r.kabut !== sun || adj.glow > 0 && r.glow !== gaya) {
        this.mini();
        const { w, h } = this.small, px = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        this.balik();
        if (spots?.show) gl.uniform1fv(this.u('show[0]'), spots.show);
        this.rembes = { sinar, kabut, glow: adj.glow > 0 && gaya };
        if (sinar) {
          gl.uniform4fv(this.u('lift'), liftOf(px, w, h, sun));
          gl.uniform1f(this.u('seen'), sun.sure);
          gl.uniform1f(this.u('wet'), sun.wet ? 1 : 0);
          gl.uniform1f(this.u('side'), sun.side ? 1 : 0);
          gl.uniform3fv(this.u('sunc'), sun.wet ? [0.6, 0.9, 1] : sunColor(px, w, h, sun));
        }
        if (kabut) {
          if (!this.puffy) {
            this.puffy = true;
            gl.activeTexture(gl.TEXTURE7);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, puffs());
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.REPEAT);
          }
          const [lit, shade] = dustColor(lut.dust, px, w, h);
          gl.uniform3fv(this.u('lit'), lit); gl.uniform3fv(this.u('shade'), shade);
        }
        if (adj.glow > 0) {
          gl.activeTexture(gl.TEXTURE4);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, Mesin.glow(px, w, h, gaya));
        }
      }
      if (sun) { gl.uniform2f(this.u('sun'), sun.x, sun.y); gl.uniform1f(this.u('jarak'), sun.jarak); }
      if (sinar) gl.uniform1f(this.u('beam'), adj.sinar / 100);
      if (kabut) gl.uniform1f(this.u('mist'), adj.kabut / 100);
      if (adj.glow > 0) gl.uniform1f(this.u('glow'), adj.glow / 100 * 1.6);
    }
    // sun = hasil Sinar.map, atau null
    setSun(sun) {
      if (this.sun === sun) return;
      this.sun = sun;
      if (!sun) return;
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE6);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, sun.w, sun.h, 0, gl.RGBA, gl.FLOAT, sun.px);
    }
    free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.width = this.canvas.height = 1; }
  }

  return { GLSL, FILM, oklab, okl, muat, srgb, trim, PENUH, analyse, look, autoLight, buildLUT, autoSpots, areaLook, lightMap, fit, tester, LEBIH, pasangArea, warm, GLOWS, Renderer };
})();

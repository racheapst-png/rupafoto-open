// Kurva seperti di Photoshop dan Lightroom: mendatar = terang aslinya (kiri gelap, kanan terang), tegak = jadinya seberapa terang.
// Terang mengubah gelap-terangnya saja, RGB mengubah ketiga warna sekaligus (kontras naik, warnanya ikut pekat), Merah, Hijau, dan Biru menggeser warna di gelap atau terangnya saja.
const Kurva = (() => {
  const JENIS = [['terang', 'Terang'], ['rgb', 'RGB'], ['merah', 'Merah'], ['hijau', 'Hijau'], ['biru', 'Biru']], LURUS = [[0, 0], [1, 1]], RAPAT = 0.02, BANYAK = 14, N = 256;
  const JADI = [ // bentuk siap pakai
    ['Auto', undefined], // buatan editornya untuk foto dan filter ini, lurus kalau tidak ada
    ['Lurus', null],
    ['Kontras', { rgb: [[0, 0], [0.25, 0.2], [0.75, 0.8], [1, 1]] }],
    ['Lembut', { terang: [[0, 0.03], [0.25, 0.3], [0.75, 0.74], [1, 0.97]] }],
    ['Pudar', { rgb: [[0, 0.1], [0.25, 0.26], [0.75, 0.77], [1, 0.94]] }],
    ['Sinema', { merah: [[0, 0], [0.25, 0.22], [0.75, 0.78], [1, 1]], biru: [[0, 0.05], [0.25, 0.28], [0.75, 0.72], [1, 0.95]] }],
  ];
  const titik = (k, j) => k?.[j] ?? LURUS, lurus = t => t.length === 2 && t.every(([x, y]) => x === y && (x === 0 || x === 1));
  // Garis mulus lewat semua titik (Fritsch-Carlson): di antara dua titik tidak pernah melewati keduanya, jadi tidak ada gelombang yang tidak diminta
  function garis(t) {
    const n = t.length, d = t.slice(1).map((p, i) => (p[1] - t[i][1]) / (p[0] - t[i][0])), m = t.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 3 * (t[i + 1][0] - t[i - 1][0]) / ((2 * t[i + 1][0] - t[i][0] - t[i - 1][0]) / d[i - 1] + (t[i + 1][0] + t[i][0] - 2 * t[i - 1][0]) / d[i]));
    return x => {
      if (x <= t[0][0]) return t[0][1];
      if (x >= t[n - 1][0]) return t[n - 1][1];
      const i = t.findIndex(p => p[0] > x) - 1, h = t[i + 1][0] - t[i][0], u = (x - t[i][0]) / h, v = 1 - u;
      return clamp((1 + 2 * u) * v * v * t[i][1] + u * v * v * h * m[i] + u * u * (3 - 2 * u) * t[i + 1][1] - u * u * v * h * m[i + 1]);
    };
  }
  // Isi keempat kanal untuk shader: merah, hijau, biru (sudah termasuk RGB), dan terang. null = semuanya lurus
  const jadi = new WeakMap();
  function meja(k) {
    if (!k || JENIS.every(([j]) => lurus(titik(k, j)))) return null;
    if (jadi.has(k)) return jadi.get(k);
    const [l, s, ...rgb] = JENIS.map(([j]) => garis(titik(k, j))), o = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const x = i / (N - 1); rgb.forEach((f, c) => { o[i * 4 + c] = s(f(x)); }); o[i * 4 + 3] = l(x); }
    jadi.set(k, o);
    return o;
  }
  // Mengubah satu jenis kurva. Hasilnya objek baru, supaya bisa diurungkan
  const ganti = (k, j, t) => { const o = { ...k, [j]: t }; if (lurus(t)) delete o[j]; return Object.keys(o).length ? o : null; };
  // Kembali [titik-titiknya, nomor yang dipegang]. null = sudah terlalu banyak
  function tambah(t, x) {
    const dekat = t.findIndex(p => Math.abs(p[0] - x) < RAPAT * 2);
    if (dekat >= 0) return [t, dekat];
    if (t.length >= BANYAK) return null;
    const o = [...t, [x, garis(t)(x)]].sort((a, b) => a[0] - b[0]);
    return [o, o.findIndex(p => p[0] === x)];
  }
  const geser = (t, i, x, y) => t.map((p, j) => j !== i ? p : [clamp(x, i ? t[i - 1][0] + RAPAT : 0, i < t.length - 1 ? t[i + 1][0] - RAPAT : 1), clamp(y)]);
  const buang = (t, i) => i > 0 && i < t.length - 1 ? t.filter((_, j) => j !== i) : t.map((p, j) => j === i ? LURUS[i ? 1 : 0] : p);
  // Sebaran terang fotonya di belakang garis: 64 batang, 0 sampai 1
  function sebar({ src }, j) {
    const c = Engine.fit(src, 160), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, h = new Float32Array(64), pilih = { merah: 0, hijau: 1, biru: 2 }[j];
    for (let i = 0; i < d.length; i += 4) h[Math.min(63, (pilih === undefined ? 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] : d[i + pilih]) / 4 | 0)]++;
    const atas = Float32Array.from(h).sort()[60] || 1;
    return h.map(v => Math.min(1, v / atas));
  }
  return { JENIS, JADI, titik, lurus, garis, meja, ganti, tambah, geser, buang, sebar };
})();

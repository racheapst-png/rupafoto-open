// Pilihan "Mirip banget" untuk foto contoh: sebaran terang dan warna contohnya dipindah langsung ke foto pengguna lewat kubus warna (sama bentuknya dengan LUT).
// Pilihan bawaannya tetap "Disesuaikan" (match() di engine.js), yang sengaja menahan diri supaya fotonya tidak berubah jauh.
const Mirip = (() => {
  const LANGKAH = 32, LAPIS = 12, HALUS = 0.07, JAUH = 0.24, GESER = 0.1, LEBAR = 0.25, PEKAT = [0.02, 0.06], N = 33, G = 128;
  const angka = x => Math.round(x * 1e5) / 1e5;
  // Ringkasan satu foto: letak terangnya (q), lalu di tiap tingkat terang rata-rata warna dan seberapa menyebar (c: a, b, aa, ab, bb)
  function sebar({ L, A, B, n }) {
    const s = Float32Array.from(L).sort(), jumlah = Array.from({ length: LAPIS + 1 }, () => new Float64Array(6)), semua = jumlah[LAPIS];
    for (let i = 0; i < n; i++) {
      // Yang dicari warna cahayanya, bukan warna bendanya: yang pekat dihitung lebih sedikit, daun paling sedikit. Kalau tidak, contoh hutan bikin langit orang jadi hijau
      const a = A[i], b = B[i], c = hypot(a, b), w = (c > 0.04 && Math.abs(Math.atan2(b, a) - 2.15) < 0.5 ? 0.25 : 1) / (1 + c * c / 0.012), v = [w, w * a, w * b, w * a * a, w * a * b, w * b * b];
      for (let z = 0; z < LAPIS; z++) { const t = (L[i] - (z + 0.5) / LAPIS) / HALUS; if (t > 3 || t < -3) continue; const w = Math.exp(-0.5 * t * t); for (let k = 0; k < 6; k++) jumlah[z][k] += w * v[k]; }
      for (let k = 0; k < 6; k++) semua[k] += v[k];
    }
    const dasar = semua[0] * 0.004; // tingkat terang yang hampir kosong ikut rata-rata seluruh foto
    return {
      q: Array.from({ length: LANGKAH + 1 }, (_, i) => angka(s[Math.round(i / LANGKAH * (n - 1))])),
      c: jumlah.slice(0, LAPIS).map(j => { const [w, a, b, aa, ab, bb] = j.map((x, k) => x + semua[k] / semua[0] * dasar), x = a / w, y = b / w; return [x, y, aa / w - x * x, ab / w - x * y, bb / w - y * y].map(angka); }),
    };
  }
  const lapis = (c, l) => { const p = clamp(l * LAPIS - 0.5, 0, LAPIS - 1), i = Math.min(LAPIS - 2, Math.floor(p)), t = p - i; return c[i].map((x, k) => x + (c[i + 1][k] - x) * t); };
  // Akar matriks 2 x 2 yang simetris: [aa, ab, bb]
  const akar = ([a, b, d]) => { const s = Math.sqrt(Math.max(1e-12, a * d - b * b)), t = Math.sqrt(a + d + 2 * s); return [(a + s) / t, b / t, (d + s) / t]; };
  const kali = ([a, b, d], [e, f, h]) => [a * e + b * f, a * f + b * h, b * e + d * f, b * f + d * h];
  // Lengkung terang: tiap tingkat terang foto dipindah ke tingkat yang sama di contohnya. Kemiringannya dibatasi, supaya bintik di bayangan tidak meledak dan langit tidak patah-patah
  function lengkung(dari, ke) {
    const y = new Float32Array(G + 1), cari = x => {
      let i = dari.findIndex(q => q >= x), j = dari.length - 1; if (i < 0) return LANGKAH; if (!i && dari[0] >= x) i = 0;
      while (j > i && dari[j] > x) j--;
      if (dari[i] === x && j >= i) return (i + j) / 2; // banyak titik yang sama terang, misalnya langit putih polos
      return i ? i - 1 + (x - dari[i - 1]) / Math.max(dari[i] - dari[i - 1], 1e-6) : 0;
    }, di = p => { const i = Math.min(LANGKAH - 1, Math.floor(p)); return ke[i] + (ke[i + 1] - ke[i]) * (p - i); };
    const tahan = (x, v) => x + JAUH * Math.tanh((v - x) / JAUH); // foto malam tidak dipaksa seterang contoh yang siang, dan sebaliknya
    const lo = dari[0], hi = dari[LANGKAH];
    for (let i = 0; i <= G; i++) { const x = i / G; y[i] = x <= lo ? ke[0] * x / Math.max(lo, 1e-3) : x >= hi ? ke[LANGKAH] + (1 - ke[LANGKAH]) * (x - hi) / Math.max(1 - hi, 1e-3) : di(cari(x)); }
    const rata = r => { const o = y.slice(); for (let i = 0; i <= G; i++) { let s = 0, w = 0; for (let k = -r; k <= r; k++) { const j = i + k; if (j < 0 || j > G) continue; const g = 1 - Math.abs(k) / (r + 1); s += g * o[j]; w += g; } y[i] = s / w; } };
    for (let i = 0; i <= G; i++) y[i] = tahan(i / G, y[i]);
    rata(7);
    const tengah = Math.round(dari[LANGKAH / 2] * G), pusat = y[tengah], miring = i => clamp((y[i + 1] - y[i]) * G, 0.35, 1.7) / G, d = Array.from({ length: G }, (_, i) => miring(i));
    y[tengah] = pusat; for (let i = tengah; i < G; i++) y[i + 1] = y[i] + d[i]; for (let i = tengah; i > 0; i--) y[i - 1] = y[i] - d[i - 1];
    rata(3);
    return y.map(v => clamp(v, 0, 1));
  }
  // Aturan yang sama, diratakan di sepanjang tingkat terang. Yang banyak isinya di foto (q) dihitung lebih berat
  function ratakan(aturan, q) {
    const isi = aturan.map((_, i) => q.reduce((s, x) => s + Math.exp(-0.5 * ((x - i / G) / 0.05) ** 2), 0.02));
    return aturan.map((_, i) => {
      const o = [0, 0, 0, 0, 0]; let w = 0;
      aturan.forEach(([pa, pb, na, nb, k, l, m], j) => { const g = isi[j] * Math.exp(-0.5 * ((j - i) / G / LEBAR) ** 2); w += g; [na - k * pa - l * pb, nb - l * pa - m * pb, k, l, m].forEach((v, z) => { o[z] += g * v; }); });
      return [0, 0, ...o.map(v => v / w)];
    });
  }
  // [pusat lama a, b, pusat baru a, b, kali aa, ab, bb] di antara tingkat j dan j + 1
  const pakai = (aturan, j, t, A, B) => { const [pa, pb, na, nb, k, l, m] = aturan[j].map((x, z) => x + (aturan[j + 1][z] - x) * t), a = A - pa, b = B - pb; return [na + k * a + l * b, nb + l * a + m * b]; };
  const EPS = 4e-4;
  // foto dan contoh = hasil sebar(), polos = contohnya hitam putih: warna fotonya dibuang, tinggal semburat contohnya. Kubusnya n x n x n, merah paling cepat berubah, sama seperti lut.js
  function kubus(foto, contoh, polos) {
    const y = lengkung(foto.q, contoh.q), aturan = Array.from(y, (l, i) => {
      const [pa, pb, paa, pab, pbb] = lapis(foto.c, i / G), [ra, rb, raa, rab, rbb] = lapis(contoh.c, l);
      if (polos) return [0, 0, ra, rb, 0, 0, 0];
      // Warna yang menyebar di foto disempitkan atau dilebarkan sampai sebarannya sama dengan contohnya (peta Monge-Kantorovich)
      const p = akar([paa + EPS, pab, pbb + EPS]), det = p[0] * p[2] - p[1] * p[1], pi = [p[2] / det, -p[1] / det, p[0] / det];
      const m = kali(p, [raa + EPS, rab, rbb + EPS]), t = [m[0] * p[0] + m[1] * p[1], m[0] * p[1] + m[1] * p[2], m[2] * p[1] + m[3] * p[2]], r = akar(t);
      const u = kali(pi, r), v = [u[0] * pi[0] + u[1] * pi[1], u[0] * pi[1] + u[1] * pi[2], u[2] * pi[1] + u[3] * pi[2]];
      const besar = Math.max(v[0], v[2], 1e-6), k = Math.min(1, 1.8 / besar);
      const da = ra - pa, db = rb - pb, d = hypot(da, db), g = d > 1e-6 ? GESER * Math.tanh(d / GESER) / d : 1;
      return [pa, pb, pa + da * g, pb + db * g, v[0] * k, v[1] * k, v[2] * k];
    });
    // Warna netral digeser per tingkat terang (bayangan biru, sorotan hangat). Warna pekat memakai aturan yang rata: langit biru yang makin terang ke bawah harus tetap satu warna, tidak ikut abu-abunya aspal di contoh
    const rata = polos ? aturan : ratakan(aturan, foto.q);
    const px = new Uint16Array(N ** 3 * 3), lin = Array.from({ length: N }, (_, i) => { const c = i / (N - 1); return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    for (let b = 0, i = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++, i++) {
      const [L, A, B] = Engine.okl(lin[r], lin[g], lin[b]), f = clamp(L, 0, 1) * G, j = Math.min(G - 1, Math.floor(f)), t = f - j;
      const [a0, b0] = pakai(aturan, j, t, A, B), [a1, b1] = pakai(rata, j, t, A, B), s = clamp((hypot(A, B) - PEKAT[0]) / (PEKAT[1] - PEKAT[0]), 0, 1), w = s * s * (3 - 2 * s);
      const l = y[j] + (y[j + 1] - y[j]) * t, tepi = Math.min(1, l / 0.1) * Math.min(1, (1 - l) / 0.03);
      px.set(Engine.muat(l, (a0 + (a1 - a0) * w) * tepi, (b0 + (b1 - b0) * w) * tepi).map(x => Math.round(x * 65535)), i * 3);
    }
    return { n: N, lo: 0, hi: 1, px };
  }
  const biru = ({ c }) => [0, 1].some(k => c.reduce((s, x) => s + x[k], 0) / c.length < -0.02); // biru atau toska, seperti di dalam air
  return { sebar, kubus, biru };
})();

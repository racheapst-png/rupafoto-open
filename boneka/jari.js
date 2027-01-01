// Bentuk tangannya: 21 titik jari dari model kecil (MediaPipe Hand Landmarker, Apache 2.0) di perangkatnya sendiri. Baru dipanggil waktu ada benda bergagang.
// Dari situ RupaMind tahu tangannya mengepal atau terbuka, dan gagangnya harus lewat ke arah mana.
const Jari = (() => {
  const N = 224, { hypot, cos, sin, atan2, abs, min, max, PI, exp } = Math, tengah = v => v.sort((a, b) => a - b)[v.length >> 1];
  // lihat([cx, cy, L, a]) = [titik 63, yakin, titik dalam meter 63] dari kotak sisi L yang diputar a. t: tangan dari badan.js
  async function cari(t, W, H, lihat) {
    const R = t.r * H, tegak = t.arah + PI / 2; let baik = null;
    const coba = async (x, y, L, a) => { const [v, p, d] = await lihat([x, y, L, a], N), c = cos(a) * L / N, s = sin(a) * L / N; if (baik && p[0] <= baik.yakin && !(p[0] > .9)) return; const titik = [], dunia = []; for (let i = 0; i < 63; i += 3) { const p = v[i] - N / 2, q = v[i + 1] - N / 2; titik.push([x + p * c - q * s, y + p * s + q * c, v[i + 2] * L / N]); dunia.push([d[i] * cos(a) - d[i + 1] * sin(a), d[i] * sin(a) + d[i + 1] * cos(a), d[i + 2]]); } baik = { yakin: p[0], titik, dunia }; };
    for (const [L, a] of [[4.6, 0], [4.6, .9], [4.6, -.9], [6.5, 0], [3.4, 0], [4.6, 1.8], [4.6, -1.8], [6.5, 1.2], [6.5, -1.2], [4.6, PI]]) { await coba(t.x * W, t.y * H, R * L, tegak + a); if (baik.yakin > .93) break; }
    if (baik.yakin < .6) return null;
    for (let i = 0; i < 2; i++) { const P = baik.titik, xs = P.map(p => p[0]), ys = P.map(p => p[1]), x = (min(...xs) + max(...xs)) / 2, y = (min(...ys) + max(...ys)) / 2; await coba(x, y, max(max(...xs) - min(...xs), max(...ys) - min(...ys)) * 1.9, atan2(P[9][1] - P[0][1], P[9][0] - P[0][0]) + PI / 2); }
    if (baik.yakin < .85 || hypot(baik.titik[9][0] - t.x * W, baik.titik[9][1] - t.y * H) > R * 2.6) return null; // tangan yang lain
    return baca(baik);
  }
  function baca(j) {
    const D = j.dunia, P = j.titik, d = (a, b) => hypot(...[0, 1, 2].map(i => D[a][i] - D[b][i])), ruas = [[8, 5], [12, 9], [16, 13], [20, 17]].map(([u, p]) => d(0, u) / d(0, p)).sort((a, b) => a - b);
    // Ujung jarinya balik ke telapak = mengepal
    const tekuk = (ruas[1] + ruas[2] + ruas[3]) / 3, s = [0, 1, 2].map(i => D[5][i] - D[17][i] + D[6][i] - D[18][i]), L = hypot(...s), n = hypot(s[0], s[1]), rata = i => (P[i][0] + P[i + 4][0] + P[i + 8][0] + P[i + 12][0]) / 4, ratay = i => (P[i][1] + P[i + 4][1] + P[i + 8][1] + P[i + 12][1]) / 4;
    return { ...j, tekuk, kepal: tekuk < .87, sumbu: [s[0] / n, s[1] / n] /* dari kelingking ke telunjuk */, miring: abs(s[2]) / L, lebar: hypot(P[5][0] - P[17][0], P[5][1] - P[17][1], P[5][2] - P[17][2]) /* deretan buku jarinya, sekitar 7,8 cm */, pusat: [(rata(5) + rata(6) + rata(8)) / 3, (ratay(5) + ratay(6) + ratay(8)) / 3] };
  }
  const ada = (P, x, y) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
  function selubung(P) { const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), z = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), s = v => { const h = []; for (const q of v) { while (h.length > 1 && z(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }; return [...s(p), ...s(p.reverse())]; }
  // Topeng tangannya sendiri, supaya gagangnya lewat di dalam kepalannya. d: piksel kotaknya (X, Y, w, h). Kembali 0..1 per titik
  function topeng(j, d, X, Y, w, h) {
    const P = selubung(j.titik.map(p => [p[0] - X, p[1] - Y])), e = max(3, j.lebar * .26), n = w * h, jauh = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 1e9; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, f] = P[(i + 1) % P.length], u = c - a, v = f - b, g = min(1, max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); m = min(m, hypot(x - a - u * g, y - b - v * g)); } jauh[y * w + x] = ada(P, x, y) ? -m : m; }
    // Dua ember warna: yang pasti tangan dan yang pasti bukan, lalu tiap titik ditanya lebih mirip yang mana
    const B = 12, T = [new Float32Array(B ** 3), new Float32Array(B ** 3)], kode = i => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]].map(v => v / 256 * B), isi = [0, 0];
    for (let i = 0; i < n; i++) { const q = jauh[i] < -e * .3 ? 0 : jauh[i] > e && jauh[i] < e * 3.4 ? 1 : -1; if (q < 0) continue; const [r, g, b] = kode(i); isi[q]++; for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const a = (r | 0) + x, c = (g | 0) + y, f = (b | 0) + z; if (min(a, c, f) >= 0 && max(a, c, f) < B) T[q][(a * B + c) * B + f] += exp(-((a + .5 - r) ** 2 + (c + .5 - g) ** 2 + (f + .5 - b) ** 2) / .9); } }
    const v = new Float32Array(n), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { if (jauh[i] > e) continue; const [r, g, b] = kode(i), k = ((r | 0) * B + (g | 0)) * B + (b | 0), a = T[0][k] / isi[0] + 1e-6, z = T[1][k] / isi[1] + 1e-6, awal = jauh[i] < 0 ? .9 + min(.099, -jauh[i] / e * .3) : .5 * (1 - jauh[i] / e) + .02; v[i] = a * awal / (a * awal + z * (1 - awal)); }
    // Diratakan sedikit supaya pinggirnya tidak bergerigi
    const r = max(1, Math.round(j.lebar / 22)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0, m = 0; for (let q = max(0, y - r); q <= min(h - 1, y + r); q++) for (let p = max(0, x - r); p <= min(w - 1, x + r); p++) { t += v[q * w + p]; m++; } const g = min(1, max(0, (t / m - .32) / .36)); s[y * w + x] = g * g * (3 - 2 * g); }
    return s;
  }
  return { cari, baca, topeng, selubung };
})();

// Menyatukan benda dengan fotonya: gelap-terang, warna, kontras, bintik, dan tajamnya disamakan dengan foto di sekitarnya, lalu pinggirnya kena cahaya latar.
// Nadanya diputuskan jaringan kecil yang belajar dari foto asli (boneka/alat/nada.py): benda di foto asli diacak nadanya, lalu dia belajar mengembalikannya
const Nada = (() => {
  const Z = 160, LEBAR = 28, D = 25; let J = null;
  const siapkan = b => { const f = new Float32Array(b.buffer ?? b, b.byteOffset ?? 0); let i = 0; const ambil = n => f.subarray(i, i += n); J = { mu: ambil(D), sd: ambil(D), lapis: [[D * 3, 128], [128, 48], [48, 10]].map(([a, c]) => [a, c, ambil(a * c), ambil(c)]) }; };
  const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
  const maju = x => { J.lapis.forEach(([a, c, w, b], l) => { const y = new Float32Array(c); for (let j = 0; j < c; j++) { let s = b[j]; for (let i = 0; i < a; i++) s += w[j * a + i] * x[i]; y[j] = l < 2 ? s * .5 * (1 + erf(s / Math.SQRT2)) : s * .5; } x = y; }); return x; };
  // 7 titik gelap-terang tiap warna, kepekatan, dan rata-ratanya
  const ciri = (d, pilih) => {
    const h = [0, 1, 2].map(() => new Uint32Array(256)), r = [0, 0, 0]; let n = 0, s = 0; for (let i = 0; i < pilih.length; i++) if (pilih[i]) { const a = d[i * 4], b = d[i * 4 + 1], c = d[i * 4 + 2]; n++; h[0][a]++; h[1][b]++; h[2][c]++; r[0] += a; r[1] += b; r[2] += c; s += Math.max(a, b, c) - Math.min(a, b, c); }
    if (n < 12) return null; const o = []; for (const q of [.03, .15, .35, .5, .65, .85, .97]) for (const k of h) { let t = q * (n - 1), v = 0; while (v < 255 && t >= k[v]) t -= k[v++]; o.push(v / 255); }
    return [...o, s / n / 255, ...r.map(v => v / n / 255)];
  };
  const kanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, alas = kanvas(Z, Z), atas = kanvas(Z, Z), A = alas.getContext('2d', { willReadFrequently: true }), B = atas.getContext('2d', { willReadFrequently: true });
  const kecil = (y, g) => { y.clearRect(0, 0, Z, Z); y.imageSmoothingQuality = 'high'; y.drawImage(g, 0, 0, Z, Z); return y.getImageData(0, 0, Z, Z).data; };
  // Bintik dan tajam foto, dibaca sekali per foto. Bintik = goyangan di tempat yang polos. Tajam = seberapa curam tepi yang paling tegas
  function baca(d, W, H) {
    const L = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11, goyang = [], curam = [];
    for (let y = 8; y + 16 < H; y += 12) for (let x = 8; x + 16 < W; x += 12) if (d[(y * W + x) * 4 + 3] > 250 && d[((y + 8) * W + x + 8) * 4 + 3] > 250) { let s = 0, t = 0, mn = 255, mx = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = (y + j) * W + x + i, a = L(k), v = Math.abs(a * 4 - L(k + 1) - L(k - 1) - L(k + W) - L(k - W)) / 4.47, g = Math.max(Math.abs(L(k + 1) - a), Math.abs(L(k + W) - a)); s += v; t = Math.max(t, g / (Math.max(Math.abs(L(k + 3) - L(k - 2)), Math.abs(L(k + 3 * W) - L(k - 2 * W))) + 12)); mn = Math.min(mn, a); mx = Math.max(mx, a); } const r = (mn + mx) / 2; if (r > 25 && r < 235) goyang.push(s / 64 * 1.25); if (mx - mn > 45) curam.push(t); }
    const di = (a, q) => a.sort((x, y) => x - y)[a.length * q | 0] ?? null; return { bintik: Math.min(9, di(goyang, .15) ?? 0), tajam: di(curam, .7) };
  }
  // Seburam apa fotonya di tempat yang dipilih (jaraknya sama dengan bendanya), dalam piksel: tepi paling tegas di sana selebar apa. null = tidak ada tepi yang bisa diukur
  function buram(d, W, H, boleh) {
    const L = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11, o = [];
    for (let y = 12; y + 12 < H; y += 5) for (let x = 12; x + 12 < W; x += 5) if (boleh(x / W, y / H)) for (const s of [1, W]) { const k = y * W + x, naik = Math.abs(L(k + 9 * s) - L(k - 9 * s)); if (naik < 42) continue; let c = 0; for (let i = -7; i < 7; i++) c = Math.max(c, Math.abs(L(k + (i + 1) * s) - L(k + (i - 1) * s)) / 2); o.push(Math.max(.5, naik / c * .4)); }
    return o.length < 25 ? null : o.sort((a, b) => a - b)[o.length * .2 | 0];
  }
  // Matahari, cakrawala, dan keras lembutnya cahaya di foto. surya: [x, y] 0..1 atau null
  function suasana(foto) {
    const d = kecil(A, foto), n = Z * Z, L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    // Langit: dari atas ke bawah selama masih mulus. Cakrawala = tempat kebanyakan kolomnya berhenti
    const henti = []; for (let x = 2; x < Z - 2; x += 2) { let y = 1; while (y < Z * .8 && Math.abs(L[(y + 1) * Z + x] - L[y * Z + x]) < 9 && Math.abs(L[Math.min(Z - 1, y + 4) * Z + x] - L[y * Z + x]) < 20) y++; henti.push(y / Z); } henti.sort((a, b) => a - b);
    const langit = henti[henti.length * .6 | 0], ada = henti[henti.length * .35 | 0] > .08, ufuk = ada ? Math.min(.66, Math.max(.28, henti[henti.length * .75 | 0])) : .42;
    // Bulatan yang jauh lebih terang dari langit di sekelilingnya. Langit putih yang luas bukan matahari
    let mx = 0; const batasY = Math.min(Z - 1, (ufuk + .13) * Z | 0); for (let i = 0; i < batasY * Z; i++) mx = Math.max(mx, L[i]); let c = 0, sx = 0, sy = 0; const T = Math.max(222, mx - 12), cap = new Uint8Array(n); let baik = null;
    for (let s = 0; s < batasY * Z; s++) if (!cap[s] && L[s] >= T) { const a = [s]; cap[s] = 1; c = sx = sy = 0; let x0 = Z, x1 = 0, y0 = Z, y1 = 0; while (a.length) { const i = a.pop(), x = i % Z, y = i / Z | 0; c++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const j of [x && i - 1, x < Z - 1 && i + 1, y && i - Z, i + Z]) if (j && j < batasY * Z && !cap[j] && L[j] >= T) { cap[j] = 1; a.push(j); } } if (c < n * .03 && c > (x1 - x0 + 1) * (y1 - y0 + 1) * .4 && (x1 - x0) < 4 * (y1 - y0 + 1) && (y1 - y0) < 4 * (x1 - x0 + 1) && c > (baik?.[2] ?? 0)) baik = [sx / c / Z, sy / c / Z, c]; }
    if (baik) { // Di atasnya harus langit yang mulus dan makin redup makin jauh dari bulatannya
      const [x, y] = baik, r0 = Math.sqrt(baik[2] / Math.PI) / Z, ring = [0, 1, 2, 3].map(() => [0, 0]); let kasar = 0, m = 0; for (let j = 1; j < Z - 1; j++) for (let i = 1; i < Z - 1; i++) { const dy = y - j / Z, r = Math.hypot(i / Z - x, dy) - r0, q = j * Z + i; if (dy < r * .15 || r < .015 || r > .36) continue; const k = r < .05 ? 0 : r < .11 ? 1 : r < .21 ? 2 : 3; ring[k][0] += L[q]; ring[k][1]++; if (k < 3) { m++; if (Math.abs(L[q] - L[q + 1]) > 14 || Math.abs(L[q] - L[q - Z]) > 14) kasar++; } }
      const [a, b, c, e] = ring.map(([s, k]) => k > 6 ? s / k : null); if (a == null || b == null || c == null || kasar / m > .1 || a < b + 3 || b < c + 1 || c < (e ?? 0) - 6 || a - c < 14 || mx - c < 38 || y > ufuk + .13) baik = null; }
    // Cahaya keras: di tanahnya ada yang terang dan yang gelap, bukan abu rata
    const tanah = []; for (let i = Math.round(ufuk * Z) * Z; i < n; i += 3) tanah.push(L[i]); tanah.sort((a, b) => a - b); const t = q => tanah[tanah.length * q | 0], keras = Math.min(1, Math.max(0, (t(.95) - t(.05)) / (t(.95) + 25) - .25) * 1.5);
    return { surya: baik && baik.slice(0, 2), ufuk, langit: ada, keras: baik ? Math.max(.75, keras) : keras };
  }
  // foto & benda: kanvas yang sama besar, kuat 0..1
  function ukur(foto, benda, kuat = 1) {
    const a = kecil(A, foto), b = kecil(B, benda), n = Z * Z, m = new Uint8Array(n), luar = new Uint8Array(n), jauh = new Uint16Array(n).fill(999), dekat = new Uint8Array(n);
    for (let i = 0; i < n; i++) { m[i] = b[i * 4 + 3] > 200; luar[i] = b[i * 4 + 3] < 20; if (b[i * 4 + 3] > 200) jauh[i] = 0; }
    for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) { const i = y * Z + x; if (x) jauh[i] = Math.min(jauh[i], jauh[i - 1] + 1); if (y) jauh[i] = Math.min(jauh[i], jauh[i - Z] + 1); }
    for (let y = Z - 1; y >= 0; y--) for (let x = Z - 1; x >= 0; x--) { const i = y * Z + x; if (x < Z - 1) jauh[i] = Math.min(jauh[i], jauh[i + 1] + 1); if (y < Z - 1) jauh[i] = Math.min(jauh[i], jauh[i + Z] + 1); }
    for (let i = 0; i < n; i++) dekat[i] = luar[i] && jauh[i] <= LEBAR; const c = [ciri(b, m), ciri(a, dekat), ciri(a, luar)]; if (c.some(v => !v)) return null;
    const x = c.flatMap(v => v.map((t, i) => (t - J.mu[i]) / J.sd[i])), p = maju(Float32Array.from(x)).map(v => v * kuat);
    // Arah cahaya: sisi kiri atau kanan latarnya yang lebih terang
    let l = 0, r = 0, k = 0, q = 0; for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) { const i = (y * Z + x), v = a[i * 4] * .3 + a[i * 4 + 1] * .59 + a[i * 4 + 2] * .11; if (x < Z * .35) { l += v; k++; } else if (x > Z * .65) { r += v; q++; } } l /= k; r /= q;
    return { p, arah: Math.max(-1, Math.min(1, (r - l) / (r + l + 20) * 2.2)), sekitar: c[1].slice(22), hitam: [0, 1, 2].map(i => Math.min(c[1][i], c[2][i] + .03)), beda: (c[1][18] + c[1][19] + c[1][20] - c[1][0] - c[1][1] - c[1][2]) / 3 };
  }
  const kabur = (s, w, h, r) => { const t = new Float32Array(w * h), k = 1 / (2 * r + 1); for (let y = 0; y < h; y++) { let v = 0; for (let x = -r; x < w; x++) { v += x + r < w ? s[y * w + x + r] : 0; if (x - r - 1 >= 0) v -= s[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = v * k; } } const o = new Float32Array(w * h), v = new Float32Array(w); for (let y = -r; y < h; y++) for (let x = 0; x < w; x++) { if (y + r < h) v[x] += t[(y + r) * w + x]; if (y - r - 1 >= 0) v[x] -= t[(y - r - 1) * w + x]; if (y >= 0) o[y * w + x] = v[x] * k; } return o; };
  let acak = null;
  // g: gambar bendanya saja (RGBA), latar: piksel foto di tempat yang sama
  // buramnya: lebar kabur (piksel) di jarak bendanya, supaya benda di latar yang kabur ikut kabur
  const abu = ({ data: d }) => { for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; };
  function pakai(g, latar, u, foto, benda, surya, buramnya) {
    if (foto.polos) abu(g); // foto hitam putih: bendanya juga
    const { width: w, height: h, data: d } = g, n = w * h, p = u.p, lut = [0, 1, 2].map(c => { const t = new Float32Array(256), k = Math.min(p[c] * .5, u.hitam[c] + .03), a = (1 + p[3 + c] * 1.2) * (surya ? .8 : 1), m = Math.exp(p[6 + c] * 1.1); for (let i = 0; i < 256; i++) { const v = (k + (a - k) * Math.max(i / 255, 1e-4) ** m) * 255; t[i] = v > 205 ? 205 + 46 * (1 - Math.exp((205 - v) / 46)) : v; } return t; }), s = Math.exp(p[9]);
    // Yang bendanya lebih tajam dari fotonya dilembutkan sedikit
    const halus = foto.tajam && benda.tajam ? Math.min(.85, Math.max(0, (benda.tajam - foto.tajam) * 3)) : 0;
    if (halus > .05) { const o = d.slice(), i4 = w * 4; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4, a = o[i + 3]; if (!a) continue; for (let c = 0; c < 3; c++) { let v = 0, q = 0; for (const [j, b] of [[i - i4, 2], [i + i4, 2], [i - 4, 2], [i + 4, 2], [i - i4 - 4, 1], [i - i4 + 4, 1], [i + i4 - 4, 1], [i + i4 + 4, 1], [i, 4]]) { const t = o[j + 3] * b; v += o[j + c] * t; q += t; } d[i + c] = o[i + c] + (v / q - o[i + c]) * halus; } d[i + 3] = a + ((o[i - 1] + o[i + 7] + o[i - i4 + 3] + o[i + i4 + 3]) / 4 - a) * halus * .5; } }
    const kurang = buramnya > 1.3 ? Math.sqrt(buramnya ** 2 - .8) : 0; if (kurang) { const b = Math.max(1, Math.round(kurang * .85)), R = [0, 1, 2, 3].map(c => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = c < 3 ? d[i * 4 + c] * d[i * 4 + 3] : d[i * 4 + 3]; return kabur(kabur(t, w, h, b), w, h, Math.max(1, b - 1)); }); for (let i = 0; i < n; i++) { const t = R[3][i]; if (t > .5) for (let c = 0; c < 3; c++) d[i * 4 + c] = R[c][i] / t; d[i * 4 + 3] = t; } }
    const r = Math.max(2, Math.round(Math.max(w, h) * .012)), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = d[i * 4 + 3] / 255; const tipis = kabur(a, w, h, r), lat = [0, 1, 2].map(c => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = latar[i * 4 + c]; return kabur(t, w, h, r * 2); }), rata = kabur(new Float32Array(n).fill(1), w, h, r * 2);
    if (!acak) { acak = new Float32Array(65536); for (let i = 0; i < 65536; i++) acak[i] = (Math.random() + Math.random() + Math.random() - 1.5) * 2; }
    const butir = Math.sqrt(Math.max(0, foto.bintik ** 2 - (benda.bintik * .6) ** 2)); let mulai = w, akhir = 0; for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 2) if (a[y * w + x] > .5) { if (x < mulai) mulai = x; if (x > akhir) akhir = x; }
    // surya: [x, y] matahari dalam piksel gambar ini, dan warnanya. Garis cahaya di pinggirnya ditakar dari terang di sekitarnya, kalau tidak jadi garis putih di tempat gelap
    const tepi = (x, y) => a[Math.min(h - 1, Math.max(0, y | 0)) * w + Math.min(w - 1, Math.max(0, x | 0))];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = i * 4; if (!a[i]) continue; let sinar = 0; if (surya && tipis[i] < .97) { const vx = surya[0] - x, vy = surya[1] - y, q = r * .9 / (Math.hypot(vx, vy) + 1); sinar = Math.max(0, 1 - tepi(x + vx * q, y + vy * q)) * (1 - tipis[i]) * 1.5 * Math.min(1, r / 7) * Math.min(1, (lat[0][i] * .3 + lat[1][i] * .59 + lat[2][i] * .11) / rata[i] / 150) ** 1.6; } let R = lut[0][d[j]], G = lut[1][d[j + 1]], B = lut[2][d[j + 2]]; const sisi = 1 + (surya ? Math.max(-1, Math.min(1, (surya[0] - w / 2) / w)) : u.arah) * .3 * ((x - mulai) / (akhir - mulai + 1) - .5), Y = .3 * R + .59 * G + .11 * B, z = acak[(x * 167 + y * 40503 + (x * y >> 3)) & 65535] * butir, e = Math.min(1, Math.max(0, 1 - tipis[i]) * 1.7) * (surya ? .42 : .2);
      R = (Y + (R - Y) * s) * sisi; G = (Y + (G - Y) * s) * sisi; B = (Y + (B - Y) * s) * sisi;
      d[j] = R + (lat[0][i] / rata[i] - R) * e + z + (surya ? surya[2][0] * sinar * .6 : 0); d[j + 1] = G + (lat[1][i] / rata[i] - G) * e + z + (surya ? surya[2][1] * sinar * .55 : 0); d[j + 2] = B + (lat[2][i] / rata[i] - B) * e + z + (surya ? surya[2][2] * sinar * .45 : 0); if (foto.polos) d[j] = d[j + 1] = d[j + 2] = .3 * d[j] + .59 * d[j + 1] + .11 * d[j + 2];
    }
    return g;
  }
  return { siapkan, ukur, pakai, baca, buram, suasana, maju, abu };
})();

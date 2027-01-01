// Otak pengukur jarak: dari peta jauh-dekat foto (Depth Anything, d = kebalikan jarak, 0 = tak terhingga) dicari bidang tanahnya, cakrawalanya, dan sebesar apa satu meter di tiap titik tanah.
// Kamera lubang jarum: besar benda di foto = f / jarak, dan d juga berbanding dengan 1 / jarak. Jadi satu meter di titik mana pun = satu meter di kaki orangnya x d di situ / d di kakinya.
const Jarak = (() => {
  // { w, h, d } dari model, T: seberapa mungkin tanah (160 x 160), orang: peta orang (320 x 320)
  function baca({ w, h, d }, T, orang) {
    const di = (x, y) => { const X = Math.min(w - 1.001, Math.max(0, x * w - .5)), Y = Math.min(h - 1.001, Math.max(0, y * h - .5)), i = X | 0, j = Y | 0, p = X - i, q = Y - j, a = j * w + i; return (d[a] * (1 - p) + d[a + 1] * p) * (1 - q) + (d[a + w] * (1 - p) + d[a + w + 1] * p) * q; };
    const tanahnya = (x, y) => T[Math.min(159, y * 160 | 0) * 160 + Math.min(159, x * 160 | 0)], orangnya = (x, y) => orang ? orang[Math.min(319, y * 320 | 0) * 320 + Math.min(319, x * 320 | 0)] : 0;
    // Bidang tanah: d = a + b x + c y, dicocokkan berulang dan yang meleset jauh (batu, tembok, jurang) makin tidak didengar
    const t = []; let puncak = 0; for (let j = 0; j < h; j += 3) for (let i = 0; i < w; i += 3) { const x = (i + .5) / w, y = (j + .5) / h, v = d[j * w + i], g = tanahnya(x, y); puncak = Math.max(puncak, v); if (g > .35 && orangnya(x, y) < .1 && v > 0) t.push([x, y, v, g]); }
    let f = null, pas = 0; if (t.length > 120) for (let n = 0; n < 12; n++) {
      const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (const [x, y, v, g] of t) { const e = f ? (v - f[0] - f[1] * x - f[2] * y) / (puncak * .05) : 0, k = g / (1 + e * e), u = [1, x, y, v]; for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) M[a][b] += k * u[a] * u[b]; }
      M[1][1] += t.length * .02; for (let a = 0; a < 3; a++) { const p = M[a][a] || 1e-9; for (let b = 0; b < 4; b++) M[a][b] /= p; for (let r = 0; r < 3; r++) if (r !== a) { const z = M[r][a]; for (let b = 0; b < 4; b++) M[r][b] -= z * M[a][b]; } } f = M.map(r => r[3]);
    }
    if (f) pas = t.filter(([x, y, v]) => Math.abs(v - f[0] - f[1] * x - f[2] * y) < puncak * .06).length / t.length;
    const rata = f && f[2] > puncak * .25 && pas > .45, bidang = (x, y) => rata ? f[0] + f[1] * x + f[2] * y : di(x, y), ufuk = rata ? Math.max(-.6, Math.min(.8, -(f[0] + f[1] * .5) / f[2])) : null;
    const tanah = (x, y) => di(Math.min(1, Math.max(0, x)), Math.min(1, y));
    // Tanah yang jauh lebih jauh daripada bidangnya (bukit seberang, dasar jurang): sekian kali lebih kecil
    const seberang = (x, y) => { if (!rata || y > .98) return 1; const X = Math.min(.999, Math.max(0, x)); if (orangnya(X, y) > .1) return 1; const b = bidang(X, y), r = b > puncak * .08 ? di(X, y) / b : 1; return r < .6 ? Math.max(.03, r) : 1; };
    // Benda lain yang sama jauhnya di titik itu, jadi bakal bertabrakan
    const isi = (x, y, v) => { const a = di(x, y); return a > v * .8 && a < v * 1.25 && tanahnya(x, y) < .3 && orangnya(x, y) < .1; };
    // Seberapa rata tempat berpijaknya, 0 = rata, 1 = ada jurang, tangga, atau tembok di situ
    const terjal = (l, r, y) => { let n = 0, s = 0; for (let i = 0; i <= 8; i++) { const x = l + (r - l) * (.06 + .11 * i); if (x < 0 || x > 1 || orangnya(x, Math.min(.999, y)) > .1) continue; const a = di(x, Math.min(1, y)), b = rata ? bidang(x, y) : di((l + r) / 2, y); n++; s += Math.min(1, Math.max(0, Math.abs(a - b) - Math.max(b, 0) * .12 - puncak * .035) / (puncak * .1)); } return n ? s / n : 0; };
    // Kemiringan tanah persis di bawah bendanya, bukan rata-rata sefoto: naik turunnya tiap satu lebar foto, seberapa yakin (0..1), dan cekungan di satu titik (berapa tinggi foto harus turun lagi dari bidangnya)
    const lereng = (l, r, y) => {
      const t = [], L = Math.max(r - l, .06), x0 = (l + r) / 2, y0 = Math.min(y, .99); for (let i = 0; i <= 24; i++) for (let j = 0; j <= 14; j++) { const a = x0 + (i / 12 - 1) * L * .9, c = y0 + (j / 14 - .62) * Math.max(.1, L * .5); if (a < .005 || a > .995 || c < 0 || c > .995 || tanahnya(a, c) < .35 || orangnya(a, c) > .05) continue; t.push([a - x0, c - y0, di(a, c)]); }
      const nol = { miring: 0, yakin: 0, cekung: () => 0 }; if (t.length < 60) return nol; let f = null; const lebar = Math.max(...t.map(p => p[0])) - Math.min(...t.map(p => p[0]));
      for (let n = 0; n < 8; n++) { const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (const [a, c, v] of t) { const e = f ? (v - f[0] - f[1] * a - f[2] * c) / (puncak * .02) : 0, k = 1 / (1 + e * e), u = [1, a, c, v]; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) M[i][j] += k * u[i] * u[j]; } for (let i = 0; i < 3; i++) { const p = M[i][i] + 1e-9; for (let j = 0; j < 4; j++) M[i][j] /= p; for (let q = 0; q < 3; q++) if (q !== i) { const z = M[q][i]; for (let j = 0; j < 4; j++) M[q][j] -= z * M[i][j]; } } f = M.map(r => r[3]); }
      if (f[2] < puncak * .12) return nol; const pas = t.filter(([a, c, v]) => Math.abs(v - f[0] - f[1] * a - f[2] * c) < puncak * .02).length / t.length;
      const cekung = (x, y) => { let s = 0, n = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const a = x + i * .007, c = y + j * .007; if (a < 0 || a > 1 || c > .995 || tanahnya(a, c) < .35 || orangnya(a, c) > .05) continue; s += di(a, c) - f[0] - f[1] * (a - x0) - f[2] * (c - y0); n++; } return n > 7 ? -s / n / f[2] : 0; };
      return { miring: -f[1] / f[2], yakin: Math.min(1, Math.max(0, (pas - .4) / .35)) * Math.min(1, lebar / (L * 1.1)), cekung };
    };
    // Jauh-dekat orangnya, dari badannya: di mana kakinya menginjak tanah, walau kakinya di luar foto
    const kaki = s => { if (!rata) return null; const v = [], x0 = s.wajah?.x ?? (s.l + s.r) / 2; for (let i = 0; i < 400; i++) { const x = s.l + (s.r - s.l) * ((i % 20 + .5) / 20), y = s.a + (Math.min(1, s.h) - s.a) * ((i / 20 | 0) + .5) / 20; if (orangnya(x, y) > .8) v.push(di(x, y)); } if (v.length < 20) return null; v.sort((a, b) => a - b); return (v[v.length >> 1] - f[0] - f[1] * x0) / f[2]; };
    return { w, h, d, di, tanah, isi, seberang, miring: rata ? Math.max(-.3, Math.min(.3, f[1] / f[2])) : 0, layak: (x, y) => x >= 0 && x < 1 && y < 1 && tanahnya(x, Math.max(0, y)) > .3, terjal, lereng, kaki, ufuk, rata, pas, puncak };
  }
  return { baca };
})();

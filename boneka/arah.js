// Hadap mana bendanya. Tiap foto punya sudutnya: 0 menghadap kamera, 90 menghadap kanan, 180 membelakangi, -90 menghadap kiri.
// Memutar benda = mengganti fotonya dengan yang sudutnya paling dekat (boleh dicerminkan), bukan membengkokkan gambarnya: yang dibengkokkan jadi meleyot.
const Arah = (() => {
  const bulat = d => ((d + 180) % 360 + 360) % 360 - 180, beda = (a, b) => Math.abs(bulat(a - b));
  const SUDUT = { depan: [0, 20], serong: [45, 45], samping: [90, 90], belakang: [180, 160], serong_belakang: [135, 135], lari: [90, 90], makan: [90, 90], duduk: [0, 50], tidur: [0, 60] };
  const sudut = (pose, muka) => { const [lurus, miring] = SUDUT[pose] ?? [0, 90]; return muka ? miring * Math.sign(muka) : lurus; };
  const DIAM = /^(?:depan|serong|samping|belakang|serong_belakang)?$/, tegap = p => DIAM.test(p) ? '' : p;
  // Yang diketik: { sudut } hadap ke sana, { ke: 'orang' }, { serong: true, belakang } atau { samping: true } kalau sisinya tidak disebut, { putar } setengah jalan ke sana
  const HADAP = /\b(?:meng|nge|ng|m)?h?a?[dr][ae]?[ep][ope]?(?:in|kan)?\b(?=.*(?:kiri|kri|kanan|knan|depan|dpn|b\w{0,3}lakang|blkng|s[ea]?rong|samping|smping|orang|dia|sini|kamera|gw|gue|left|right|front|back))|\bhade?[ao]\b|\bfac(?:e|ing)\b|\bmembelakangi\b|\b(?:tampak|(?:di)?(?:liat|lihat|foto)\w* dari|dari(?= (?:arah )?(?:b\w{0,3}lakang|samping|depan|serong)))/;
  function baca(teks, menambah) {
    const t = teks.toLowerCase().replace(/[^a-z0-9/ ]+/g, ' , '), putar = /\b(?:p?uter|muter|putar|memutar|turn|spin)\w*/.exec(t), h = HADAP.exec(t);
    if (/\bbalik (?:badan|arah)|\b(?:puter|putar|muter) ?balik|turn around/.test(t)) return { putar: 180 };
    if (!h && !putar || /miring|tilt/.test(t) || !h && menambah || menambah && h[0] === 'dari') return null;
    // Cuma yang disebut sesudah kata hadapnya: "taruh di kiri hadap belakang"
    const s = t.slice((h ?? putar).index).split(/ , | (?:di|terus|trus|sambil|tambah\w*|and) /)[0], ada = r => r.test(s), sisi = ada(/\b(?:kiri|kri|left)\w*/) ? -1 : ada(/\b(?:kanan|knan|right)\w*/) ? 1 : 0;
    const blk = ada(/\bb\w{0,3}lakang\w*|\bblkng|\bback|\bbehind/), sr = ada(/\bs[ea]?rong|\bdiagonal|3\/4/), dpn = ada(/\b(?:depan|dpn|sini|kamera|front|camera)\w*|\bke (?:gw|gue|gua|aku|saya)\b/);
    if (!h) { const d = +(s.match(/(\d+) ?(?:derajat|drajat|deg)?/)?.[1] ?? 0); return blk ? { sudut: 180 } : dpn ? { sudut: 0 } : d && !sisi ? { putar: d } : !sisi ? /badan/.test(s) ? { putar: 90 } : null : d ? { putar: d * sisi } : /di[kt]+it|dkit|sedikit|slight|little/.test(s) ? { menuju: sisi } : { sudut: 90 * sisi }; }
    if (/membelakangi/.test(s)) return { sudut: 180 };
    if (ada(/\b(?:orang|dia|subjek|cowo|cewe|mereka|person)\w*/)) return { ke: 'orang' };
    if (sr) return sisi ? { sudut: sisi * (blk ? 135 : 45) } : { serong: true, belakang: blk };
    if (blk) return { sudut: sisi ? sisi * 135 : 180 }; if (dpn) return { sudut: sisi * 45 }; if (sisi) return { sudut: sisi * 90 }; return ada(/\bsa?mping|\bside/) ? { samping: true } : null;
  }
  // Sudut yang dituju. kini: sudutnya sekarang, sisi: orangnya ada di kiri (-1) atau kanannya (1)
  function tuju(m, kini, sisi) {
    const s = Math.sign(bulat(kini)) || 1; if (m.ke) return sisi * 60; if (m.samping) return 90 * s; if (m.serong) return s * (m.belakang ? 135 : 45); if (m.putar) return bulat(kini + m.putar);
    if (m.menuju) { const d = bulat(90 * m.menuju - kini); return bulat(kini + (Math.abs(d) < 25 ? 45 * m.menuju : Math.sign(d) * Math.min(45, Math.abs(d)))); } return m.sudut;
  }
  // Foto yang paling pas: sudutnya paling dekat, warnanya paling mirip yang sekarang (kuda cokelat jangan jadi kuda hitam), dan posenya tidak berubah kalau bisa
  // calon: [{ k, pose, muka, rona }], kini: { pose, rona }, tulisan: true kalau bendanya kendaraan (tulisannya terbalik kalau dicerminkan)
  function pilih(calon, target, kini, tulisan) {
    let baik = null; for (const c of calon) for (const balik of [1, -1]) { const meleset = beda(sudut(c.pose, c.muka) * balik, target), w = kini.rona && c.rona ? Math.min(45, Math.hypot((c.rona[0] - kini.rona[0]) * .7, (c.rona[1] - kini.rona[1]) * 2, (c.rona[2] - kini.rona[2]) * 2) * 170) : 0, n = meleset * 1.6 + w + (tegap(c.pose) === tegap(kini.pose) ? 0 : 60) + (balik < 0 ? tulisan ? 9 : 1 : 0); if (!baik || n < baik.n) baik = { n, k: c.k, balik, meleset }; }
    return baik;
  }
  const sebut = d => { const a = Math.abs(bulat(d)), s = bulat(d) < 0 ? 'kiri' : 'kanan'; return a <= 25 ? 'depan' : a < 70 ? `serong ${s}` : a <= 110 ? s : a < 155 ? `serong belakang ${s}` : 'belakang'; };
  // Warna rata-ratanya di Oklab, dan warna catnya kalau ada bagian yang pekat
  const lurus = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), lengkung = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
  const lab = (d, i) => { const r = lurus[d[i]], g = lurus[d[i + 1]], b = lurus[d[i + 2]], l = Math.cbrt(.4122 * r + .5363 * g + .0815 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
  function rupa(d) { let n = 0, q = 0, z = 0; const r = [0, 0, 0], c = [0, 0, 0]; for (let i = 0; i < d.length; i += 12) if (d[i + 3] > 200) { const v = lab(d, i), p = Math.hypot(v[1], v[2]); n++; for (let j = 0; j < 3; j++) r[j] += v[j]; if (p > .07) { z++; const w = p * p; q += w; for (let j = 0; j < 3; j++) c[j] += v[j] * w; } } return { rona: r.map(v => v / (n || 1)), cat: z > n * .18 ? c.map(v => v / q) : null }; }
  // Foto penggantinya disamakan warnanya dengan yang diganti, supaya terasa benda yang sama. Hewan digeser sedikit, kendaraan diganti catnya saja
  function samakan(d, tujuan, kendaraan) {
    const ini = rupa(d), jepit = (v, b) => Math.max(-b, Math.min(b, v)); let f;
    if (kendaraan) { if (!ini.cat) return;
      if (!tujuan.cat) { const h = Math.atan2(ini.cat[2], ini.cat[1]), g = jepit(tujuan.rona[0] - ini.cat[0], .3); f = v => { const c = Math.hypot(v[1], v[2]), w = Math.min(1, Math.max(0, (c - .02) / .04)) * Math.min(1, Math.max(0, (55 - Math.abs(bulat((Math.atan2(v[2], v[1]) - h) * 180 / Math.PI))) / 20)); return w ? [v[0] + g * w * Math.min(1, v[0] * 2), v[1] + (tujuan.rona[1] - v[1]) * w, v[2] + (tujuan.rona[2] - v[2]) * w] : null; }; } // cat abu, hitam, atau putih
      else { const [L, a, b] = ini.cat, [M, p, q] = tujuan.cat, h = Math.atan2(b, a), t = bulat((Math.atan2(q, p) - h) * 180 / Math.PI) * Math.PI / 180, z = Math.min(1.5, Math.max(.6, Math.hypot(p, q) / Math.hypot(a, b))), g = jepit(M - L, .2), C = Math.cos(t), S = Math.sin(t); if (Math.abs(t) < .12) return; f = v => { const c = Math.hypot(v[1], v[2]), e = Math.abs(bulat((Math.atan2(v[2], v[1]) - h) * 180 / Math.PI)), w = Math.min(1, Math.max(0, (c - .03) / .04)) * Math.min(1, Math.max(0, (50 - e) / 20)); return w ? [v[0] + g * w * Math.min(1, v[0] * 2), v[1] + (z * (C * v[1] - S * v[2]) - v[1]) * w, v[2] + (z * (S * v[1] + C * v[2]) - v[2]) * w] : null; }; } }
    else { const g = tujuan.rona.map((v, j) => jepit(v - ini.rona[j], j ? .035 : .1) * .85); f = v => { const w = 4 * v[0] * (1 - v[0]); return [v[0] + g[0] * w, v[1] + g[1] * w, v[2] + g[2] * w]; }; } // yang hitam dan putih tetap hitam dan putih
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const v = f(lab(d, i)); if (!v) continue; const l = (v[0] + .3963 * v[1] + .2158 * v[2]) ** 3, m = (v[0] - .1056 * v[1] - .0639 * v[2]) ** 3, s = (v[0] - .0895 * v[1] - 1.2915 * v[2]) ** 3; d[i] = lengkung(Math.max(0, 4.0767 * l - 3.3077 * m + .231 * s)); d[i + 1] = lengkung(Math.max(0, -1.2685 * l + 2.6098 * m - .3413 * s)); d[i + 2] = lengkung(Math.max(0, -.0042 * l - .7034 * m + 1.7076 * s)); }
  }
  return { baca, tuju, pilih, sudut, sebut, bulat, tegap, rupa, samakan };
})();
if (typeof module !== 'undefined') module.exports = Arah;

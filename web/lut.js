// LUT punya pengguna (.cube dari DaVinci, Premiere, Photoshop, dan .3dl) dijadikan kubus warna n x n x n untuk engine.js.
// Hasilnya { n, lo, hi, px }: merah paling cepat berubah, isinya 16 bit di antara lo dan hi
const Lut = (() => {
  const BIG = 129, BAKE = 65;
  const WHY = {
    drx: 'Node DaVinci cuma bisa dibaca DaVinci. Di halaman Color klik kanan klipnya, pilih Generate LUT, 33 Point Cube, lalu upload berkas .cube itu',
    xmp: 'Preset Lightroom belum bisa dibaca, yang bisa LUT .cube atau .3dl', lrtemplate: 'Preset Lightroom belum bisa dibaca, yang bisa LUT .cube atau .3dl',
    zip: 'Buka dulu zip-nya, lalu pilih berkas .cube di dalamnya', rar: 'Buka dulu rar-nya, lalu pilih berkas .cube di dalamnya',
  };
  const fail = t => { throw new Error(t); }, ext = name => name.toLowerCase().split('.').pop();
  const BROKEN = 'Isi LUT ini tidak lengkap atau rusak', is = name => ['cube', '3dl'].includes(ext(name));

  // Baris berisi angka dikumpulkan, baris berisi kata jadi setelan
  function lines(text) {
    const set = {}, rows = [];
    for (const raw of text.split(/[\r\n]+/)) {
      const t = raw.replace(/^\uFEFF/, '').replace(/#.*/, '').trim();
      if (!t) continue;
      const w = t.split(/[\s,]+/);
      if (/^[a-z]/i.test(t) || /^3dmesh/i.test(t)) set[w[0].toUpperCase()] = w.slice(1).map(Number);
      else rows.push(w.map(Number));
    }
    if (rows.some(r => !r.every(Number.isFinite))) fail(BROKEN);
    return { set, rows };
  }
  // Mengambil warna di antara titik-titiknya. t = isi kubus, x = tiga angka 0 sampai 1
  function mixed(t, n, x) {
    const p = x.map(v => clamp(v, 0, 1) * (n - 1)), a = p.map(v => Math.min(n - 2, Math.floor(v))), f = p.map((v, i) => v - a[i]), o = [0, 0, 0];
    for (let c = 0; c < 8; c++) {
      const b = [c & 1, c >> 1 & 1, c >> 2], w = b.reduce((s, on, i) => s * (on ? f[i] : 1 - f[i]), 1), j = 3 * (a[0] + b[0] + n * (a[1] + b[1] + n * (a[2] + b[2])));
      for (let k = 0; k < 3; k++) o[k] += w * t[j + k];
    }
    return o;
  }
  const curve = (rows, x, k) => { const p = clamp(x, 0, 1) * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(p)); return rows[i][k] + (rows[i + 1][k] - rows[i][k]) * (p - i); };

  // Satu berkas bisa berisi kurva (1D), kubus (3D), atau kurva lalu kubus seperti buatan DaVinci
  function cube(text) {
    const { set, rows } = lines(text), n1 = set.LUT_1D_SIZE?.[0] ?? 0, n = set.LUT_3D_SIZE?.[0] ?? 0;
    if (!n1 && !n) fail('Berkas ini bukan LUT .cube');
    if (n > BIG || n1 > 65536 || n === 1 || n1 === 1 || rows.length !== n1 + n ** 3 || rows.some(r => r.length !== 3)) fail(n > BIG ? `LUT ini kebesaran, paling besar ${BIG} titik` : BROKEN);
    const range = d => { const [a, b] = set[`LUT_${d}D_INPUT_RANGE`] ?? []; return a < b ? [[a, a, a], [b, b, b]] : [set.DOMAIN_MIN ?? [0, 0, 0], set.DOMAIN_MAX ?? [1, 1, 1]]; };
    const into = ([lo, hi]) => x => x.map((v, k) => (v - lo[k]) / (hi[k] - lo[k])), bend = into(range(1)), box = into(range(3)), one = rows.slice(0, n1), all = new Float32Array(n ** 3 * 3);
    for (let i = n1; i < rows.length; i++) all.set(rows[i], (i - n1) * 3);
    if (n && !n1 && String(range(3)) === '0,0,0,1,1,1') return [n, all];
    // Selain kubus biasa dihitung ulang jadi kubus biasa
    const out = new Float32Array(BAKE ** 3 * 3);
    for (let b = 0, i = 0; b < BAKE; b++) for (let g = 0; g < BAKE; g++) for (let r = 0; r < BAKE; r++, i += 3) {
      let x = [r, g, b].map(v => v / (BAKE - 1));
      if (n1) x = bend(x).map((v, k) => curve(one, v, k));
      out.set(n ? mixed(all, n, box(x)) : x, i);
    }
    return [BAKE, out];
  }
  // .3dl: angkanya bulat dan birunya yang paling cepat berubah. Baris pertama letak titiknya, yang jaraknya tidak rata belum didukung
  function mesh(text) {
    const { set, rows } = lines(text), first = rows[0]?.length > 3 ? rows.shift() : null, n = Math.round(Math.cbrt(rows.length));
    if (n < 2 || n > BIG || n ** 3 !== rows.length || rows.some(r => r.length !== 3)) fail(BROKEN);
    if (first && first.some((v, i) => Math.abs(v / first.at(-1) - i / (first.length - 1)) > 0.02)) fail('LUT .3dl jenis ini belum bisa dibaca, coba simpan sebagai .cube');
    const top = rows.reduce((m, r) => Math.max(m, ...r), 0), bits = set.MESH?.[1], white = 2 ** (bits > 7 && bits < 17 ? bits : top < 1024 ? 10 : top < 4096 ? 12 : 16) - 1, out = new Float32Array(rows.length * 3);
    rows.forEach((v, i) => { const b = i % n, g = Math.floor(i / n) % n, r = Math.floor(i / n / n); out.set(v.map(x => x / white), 3 * (r + n * (g + n * b))); });
    return [n, out];
  }
  async function read(file) {
    const e = ext(file.name);
    if (/^image\//.test(file.type)) fail('Itu foto, bukan LUT. LUT bentuknya file .cube atau .3dl. Kalau mau meniru warna fotonya, ketuk Pakai foto contoh');
    if (!is(file.name)) fail(WHY[e] ?? 'Yang bisa dibaca cuma LUT .cube atau .3dl');
    if (file.size > 9e7) fail('Berkas LUT ini kebesaran');
    const [n, all] = (e === 'cube' ? cube : mesh)(await file.text());
    let lo = Infinity, hi = -Infinity;
    for (const v of all) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (!(hi > lo)) fail(BROKEN);
    return { name: file.name.replace(/\.[^.]+$/, ''), n, lo, hi, px: Uint16Array.from(all, v => Math.round((v - lo) / (hi - lo) * 65535)) };
  }
  const same = (a, b) => a.n === b.n && a.lo === b.lo && a.hi === b.hi && a.px.every((v, i) => v === b.px[i]);
  return { read, is, same };
})();

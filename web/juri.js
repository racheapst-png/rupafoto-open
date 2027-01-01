// Juri: menilai hasil jadinya, bukan setelannya. Web mencoba beberapa kekuatan untuk langkah yang berat, lalu juri memilih yang paling bagus.
// Seleranya bukan aturan yang ditulis tangan: dilatih dari foto-foto yang pernah dibenerin (uji/pelajaran.js) dan foto bagus yang sengaja dirusak,
// lihat uji/latihjuri.js. Isi kepalanya ada di otak.js, jalan di perangkat tanpa API.
const Juri = (() => {
  const log = v => Math.log(Math.max(v, 1e-4)), known = new WeakMap();
  // Tenaga detail di tiga ukuran, dan di mana saja fotonya rata
  function detail({ L, w, h }) {
    const p = [1, 4, 14].map(r => { const d = Spots.box(L, w, h, r); let s = 0; for (let i = 0; i < d.length; i++) { d[i] = L[i] - d[i]; s += Math.fround(d[i] * d[i]); } const n = d.length; if (r > 1) buang(d); return { d, rms: Math.sqrt(s / n) }; });
    return { fine: p[0].d, rms: p.map(x => x.rms) };
  }
  // Warna yang sering jadi tanda salah: hijau dan toska (air belum beres), ungu (bayangan), dan warna di bagian yang gelap atau putih
  function paint({ L, a, b }) {
    const o = new Float64Array(10); let dark = 1, white = 1;
    for (let i = 0; i < L.length; i++) {
      const c = hypot(a[i], b[i]), k = c < 0.03 ? 0 : (Math.atan2(b[i], a[i]) / Math.PI * 180 + 360) % 360;
      o[0] += a[i]; o[1] += b[i]; o[2] += c; if (c > 0.17) o[3]++;
      if (k > 120 && k < 175) o[4]++; else if (k >= 175 && k < 225) o[5]++; else if (k >= 225 && k < 275) o[6]++; else if (k >= 275 && k < 345) o[7]++;
      if (L[i] < 0.25) { dark++; o[8] += c; } else if (L[i] > 0.85) { white++; o[9] += c; }
    }
    return Array.from(o, (v, i) => v / (i === 8 ? dark : i === 9 ? white : L.length));
  }
  const read = o => { let x = known.get(o); if (!x) known.set(o, x = { q: Cek.at(o.L, 0.03, 0.25, 0.5, 0.75, 0.97), detail: detail(o), paint: paint(o) }); return x; };

  const lepas = o => { buang(known.get(o)?.detail.fine); Cek.lepas(o); };

  // Ciri hasil B dari foto asli A. f = ciri fotonya (Selera.scene), n = hasil Cek.nilai
  function ciri(A, B, area, f, n) {
    const p = read(A), q = read(B), who = area.list.find(m => m.id === 'subjek')?.mask, one = new Float64Array(9);
    let flat = 0, grain = 0, move = 0, tint = 0;
    for (let i = 0; i < B.L.length; i++) {
      if (Math.abs(p.detail.fine[i]) < 0.004) { flat++; grain += Math.abs(q.detail.fine[i]); }
      move += Math.abs(B.L[i] - A.L[i]); tint += hypot(B.a[i] - A.a[i], B.b[i] - A.b[i]);
      const k = who ? who[Math.floor((Math.floor(i / B.w) + 0.5) / B.h * area.h) * area.w + Math.floor((i % B.w + 0.5) / B.w * area.w)] / 255 : 0;
      if (k > 0.6) { one[0]++; one[1] += B.L[i]; one[2] += B.a[i]; one[3] += B.b[i]; one[4] += A.L[i]; one[5] += A.a[i]; one[6] += A.b[i]; } else { one[7]++; one[8] += B.L[i]; }
    }
    const N = B.L.length, some = one[0] > 0.01 * N, m = i => some ? one[i] / one[0] : 0;
    return [...f, ...q.q, ...p.q, ...q.paint, ...p.paint, ...q.detail.rms.map(log), ...q.detail.rms.map((v, i) => log(v) - log(p.detail.rms[i])), log(grain / Math.max(flat, 1)), move / N, tint / N,
      some ? 1 : 0, m(1), m(2), m(3), m(4), m(5), m(6), some ? m(1) - one[8] / Math.max(one[7], 1) : 0,
      Math.sqrt(n.garis), Math.sqrt(n.bercak), n.hangus, n.hitam, log(n.tajam), n.putih, n.putihAsli, n.gosong, n.gosongAsli];
  }
  // Dua lapis kecil, otaknya beda untuk bawah air (ciri ke-6) dan darat. Kembali satu angka, makin besar makin bagus. Hanya bisa dibandingkan antar hasil dari foto yang sama
  function think(x, { mean, sd, W, b, v } = x[5] ? OTAK.air : OTAK.darat) {
    let s = 0;
    for (let j = 0; j < v.length; j++) { let t = b[j]; for (let i = 0; i < x.length; i++) t += W[j * x.length + i] / 100 * Math.min(4, Math.max(-4, (x[i] - mean[i]) / sd[i])); s += v[j] * Math.tanh(t); }
    return s;
  }
  /* ---------- rasa: filter yang dipilih, pantasnya sekuat dan seterang apa di foto ini ---------- */
  // Warna rata-rata di lima lapis terang, dari yang paling gelap. Bentuknya sama dengan look.z di filter
  function lapis(o) {
    const x = read(o); if (x.lapis) return x.lapis;
    const t = Cek.at(o.L, 0.2, 0.4, 0.6, 0.8), z = Array.from({ length: 5 }, () => [0, 0, 1e-6]);
    for (let i = 0; i < o.L.length; i += 3) { let k = 0; while (k < 4 && o.L[i] > t[k]) k++; z[k][0] += o.a[i]; z[k][1] += o.b[i]; z[k][2]++; }
    return x.lapis = z.map(v => [v[0] / v[2], v[1] / v[2]]);
  }
  // Ciri tambahan: nuansa filternya, sekuat apa dipakai, dan sejauh apa foto asli dan hasilnya dari nuansa itu
  function nuansa(A, B, { look, own }, kuat) {
    const jauh = o => lapis(o).reduce((s, z, i) => s + hypot(z[0] - look.z[i][0], z[1] - look.z[i][1]), 0) / 5, [, q1, q5, q9] = look.q, m = o => read(o).q;
    return [Math.min(1, kuat), q5, q9 - q1, look.c, ...look.mood.p.slice(0, 2), own?.redup ?? 0, own?.tegas ?? 0, jauh(A), jauh(B), m(A)[2] - q5, m(B)[2] - q5, m(B)[3] - m(B)[1] - (q9 - q1)];
  }
  const rate = (A, B, area, f) => { const n = Cek.nilai(A, B, area); return { s: think(ciri(A, B, area, f, n)), bad: n.bad }; };
  /* ---------- mencoba dan memilih ---------- */
  // Satu versi kecil dari foto p. k = kekuatan tiap langkah berat: air dan cahaya untuk foto bawah air, otomatis untuk foto lain. more = slider lain.
  function versi(p, k, more = {}) {
    const all = (k.otomatis ?? 100) / 100, src = p.plan ? k.air ? Water.clear(p.src, p.plan, k.air / 100) : p.src : p.glare && all ? Silau.fix(p.src, p.glare, all) : p.src, stats = Engine.analyse(src);
    const photo = { deep: !!p.plan || undefined, calm: !!p.glare && all > 0, src, stats, map: Engine.lightMap(src), area: { ...p.area, L: Spots.light(src, p.area.w, p.area.h) }, light: (p.plan && k.air ? Water.light : Engine.autoLight)(stats, p.face) };
    return Selera.glance({ photo, ref: null, set: { auto: all, strength: 1, skin: true }, adj: { ...Object.fromEntries(Selera.KEYS.map(n => [n, 0])), auto: 100, definition: p.plan ? 10 : 0, sinar: k.cahaya ?? 0, ...more }, sun: k.cahaya ? p.sun : null });
  }
  // Kekuatan yang dicoba. Penuh cuma titik mulai, bukan patokan.
  const TRY = { air: [100, 80, 60, 40, 20, 0], cahaya: [25, 10, 0, 45], otomatis: [100, 70, 40, 0] };
  // p = { src kecil, plan, glare, area, face, sun }, f = ciri foto. Kembali kekuatan yang dipilih dan berapa versi yang dicoba.
  // rest() dipanggil di sela-sela supaya layarnya tidak macet
  async function decide(p, f, rest = async () => {}) {
    const A = Selera.pixels(p.src), seen = [];
    let best = null;
    for (const name of p.plan ? ['air', 'cahaya'] : ['otomatis']) for (const v of TRY[name]) {
      const k = { ...(best?.k ?? (p.plan ? { air: 100, cahaya: 25 } : {})), [name]: v };
      if (seen.some(x => Object.keys(k).every(n => x[n] === k[n]))) continue;
      await rest();
      const B = versi(p, k), t = { k, ...rate(A, B, p.area, f) }; lepas(B);
      seen.push(k);
      if (!best || t.s > best.s + 0.05) best = t;
    }
    lepas(A);
    return { ...best.k, tried: seen.length };
  }
  /* ---------- editor: pengguna cuma memilih filternya, sisanya diputuskan di sini ---------- */
  // Kekuatan: penuh, dan ditipiskan cuma kalau hasilnya cacat atau warnanya patah. Berubah jauh bukan alasan menipiskan: filternya itu tujuannya, fotonya yang menyesuaikan (paksa cuma untuk saran dan RupaMind tanpa ketikan). Lalu geseran terang dan kontras, cuma kalau menurut juri jelas lebih bagus dan cacatnya tidak bertambah
  const KUAT = [1, 0.85, 0.7, 0.55], GESER = [['exposure', [-10, 10]], ['contrast', [-14, 14]], ['shadows', [-18, 18]], ['highlights', [-22, 22]]], CACAT = 0.8, BELAH = 0.1;
  // Diuji di foto yang tidak ikut dilatih: dengan batas ini yang membaik sekitar lima kali yang memburuk. Mencerahkan sampai 20 sering meleset, jadi tidak ditawarkan
  const YAKIN = 0.45;
  // Kurva Terang: bentuk gelap-terang hasilnya didekatkan ke bentuk filternya (jaraknya dari tengah, bukan terangnya, jadi fotonya tidak ikut jadi gelap atau terang). Dipakai yang paling jauh selama tidak lebih jelek menurut juri.
  // LETAK = persentil yang disimpan di look.q. Persentil yang dibandingkan harus sama, kalau tidak kontrasnya selalu bertambah
  const LETAK = [0.01, 0.1, 0.5, 0.9, 0.995], TARIK = [0.6, 0.4, 0.22], LENGKUNG = 0.05;
  function lengkung(B, q, k) {
    const s = Float32Array.from(B.L).sort(), t = LETAK.map(p => s[Math.round(p * (s.length - 1))]), o = [[0, 0]];
    for (const [j, x] of t.entries()) {
      const beda = Math.min(LENGKUNG, Math.max(-LENGKUNG, k * ((q[j] - q[2]) - (x - t[2])))), a = o.at(-1);
      if (x - a[0] < 0.06 || x > 0.95) continue;
      const y = Math.min(0.985, x + beda);
      if ((y - a[1]) / (x - a[0]) > 0.45) o.push([+x.toFixed(3), +y.toFixed(3)]);
    }
    return o.length < 3 || o.every(([x, y]) => Math.abs(x - y) < 0.012) ? null : { terang: [...o, [1, 1]] };
  }
  // Dicoba di gambar kecil: cacat yang ketemu sama dengan di ukuran biasa, waktunya kurang dari separuh. Hasil akhirnya tetap diperiksa di ukuran biasa oleh Selera.tune
  const SISI = 240;
  // Memaksa = foto diubah lebih jauh dari yang pernah dilakukan fotografer di pasangan mentah dan jadi buatan mereka: beda warna rata-rata, beda terang rata-rata, dan beda warna di sepersepuluh titik yang paling berubah
  let beda; // dipakai ulang
  function paksa(A, B, redup = 0) {
    const n = A.L.length; let l = 0, c = 0; if (!(beda?.length >= n)) beda = new Float32Array(n);
    for (let i = 0; i < n; i++) { l += Math.abs(B.L[i] - A.L[i]); c += beda[i] = hypot(B.a[i] - A.a[i], B.b[i] - A.b[i]); }
    return Math.max(c / n / 0.053, l / n / (0.15 + 0.06 * redup), Cek.at(beda.subarray(0, n), 0.9) / 0.095);
  }
  // Patah = dua titik berdekatan yang di foto asli hampir sewarna, di hasilnya jadi beda warna: batang pohon belah dua, langit bergaris
  function patah(A, B) {
    const { w, h } = A; let n = 0;
    for (const g of [3, 8]) for (let y = 0; y < h - g; y++) for (let x = 0; x < w - g; x++) {
      const i = y * w + x;
      for (const j of [i + g, i + g * w]) n += Math.max(0, Math.sqrt((B.a[j] - B.a[i]) ** 2 + (B.b[j] - B.b[i]) ** 2) - 1.7 * Math.sqrt(0.5 * (A.L[j] - A.L[i]) ** 2 + (A.a[j] - A.a[i]) ** 2 + (A.b[j] - A.b[i]) ** 2) - 0.012);
    }
    return 250 * n / w / h;
  }
  // Bagian foto yang jadi kuning kehijauan yang gelap (butek), padahal aslinya bukan
  function butek(A, B) {
    const di = ({ L, a, b }, i) => L[i] > 0.12 && L[i] < 0.62 && a[i] < 0.25 * b[i] && a[i] > -0.53 * b[i] ? Math.min(1, Math.max(0, Math.hypot(a[i], b[i]) / 0.03 - 1)) : 0;
    return A.L.reduce((n, _, i) => n + Math.max(0, di(B, i) - di(A, i)), 0) / A.L.length;
  }
  // p = { orig, photo, ref, set, spot, f, kuat }, base(kuat) = setelan awal filternya. kuat diisi kalau kekuatannya sudah dipilih pengguna
  // Kembali { kuat, adj, geser, calm, lean, bad, ids }: isinya sama dengan Selera.tune, ditambah kekuatan dan geserannya
  async function edit(p, base, rest = async () => {}) {
    const A = Selera.pixels(p.orig, SISI, p.photo.src), { area } = p.photo, redup = p.ref.own?.redup ?? 0, meja = (kuat, calm, lean) => Selera.meja({ photo: p.photo, ref: p.ref, set: { ...p.set, strength: kuat }, spot: p.spot, calm, lean, sisi: SISI });
    const lihat = (shot, kuat, adj) => { const B = shot(adj), n = Cek.nilai(A, B, area, redup * Math.min(1, kuat)); return { kuat, B, n, cacat: Object.values(n.bad).reduce((s, x) => s + Math.min(x, 4), 0) }; };
    let kuat = p.kuat, berat = Infinity;
    if (!kuat) for (const k of KUAT) {
      await rest();
      const t = lihat(meja(k), k, base(k)), b = t.cacat - Math.min(t.n.bad.BUREM ?? 0, 4) + Math.max(0, patah(A, t.B) - BELAH) * 12 + (k > 0.7 && Math.max(0, butek(A, t.B) - 0.15) * 10); // butek ditipiskan paling jauh sampai 0,7. Buram diobati Selera.tune, bukan dengan menipiskan filternya
      Cek.lepas(t.B);
      if (b < berat - 0.15) { berat = b; kuat = k; }
      if (!b) break;
    }
    await rest();
    const t = Selera.tune({ ...p, set: { ...p.set, strength: kuat }, base: base(kuat) }), geser = {};
    // Yang sudah mengikuti kebiasaan pengguna tidak digeser lagi
    if (!t.ids.length) {
      const shot = meja(kuat, t.calm, t.lean), coba = g => { const x = lihat(shot, kuat, { ...t.adj, ...ditambah(t.adj, g) }); x.s = think([...ciri(A, x.B, area, p.f, x.n), ...nuansa(A, x.B, p.ref, kuat)], OTAK.rasa) - CACAT * x.cacat; return x; };
      let best = coba({});
      for (const [n, list] of GESER) {
        await rest();
        let pilih = 0;
        for (const v of list) { const x = coba({ ...geser, [n]: v }); if (x.s > best.s + YAKIN && x.cacat <= best.cacat + 0.2) { lepas(best.B); best = x; pilih = v; } else lepas(x.B); }
        if (pilih) geser[n] = pilih;
      }
      if (!p.ref.look.mood.bw) for (const k of TARIK) {
        await rest();
        const kurva = lengkung(best.B, p.ref.look.q, k * kuat), x = kurva && lihat(shot, kuat, { ...t.adj, ...ditambah(t.adj, geser), kurva });
        if (!x) continue;
        const s = think([...ciri(A, x.B, area, p.f, x.n), ...nuansa(A, x.B, p.ref, kuat)], OTAK.rasa) - CACAT * x.cacat; lepas(x.B);
        if (s >= best.s - 0.05 && x.cacat <= best.cacat + 0.1) { geser.kurva = kurva; break; }
      }
      lepas(best.B);
    }
    lepas(A);
    return { ...t, adj: { ...t.adj, ...ditambah(t.adj, geser) }, kuat, geser };
  }
  const ditambah = (adj, geser) => Object.fromEntries(Object.entries(geser).map(([n, v]) => [n, n === 'kurva' ? v : Math.min(100, Math.max(-100, adj[n] + v))]));
  return { ciri, nuansa, think, versi, decide, edit, paksa, patah, YAKIN, GESER };
})();

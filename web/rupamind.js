// RupaMind: satu otak untuk semua yang otomatis. Keahliannya tetap di berkasnya masing-masing: juri.js menilai hasil, selera.js mengingat kesukaan orangnya, suasana.js membaca udaranya,
// orang.js dan latar.js memisahkan subjeknya, gabung.js menakar Dreamscape. Di sini fotonya dibaca sekali untuk semuanya, ditentukan siapa yang menjawab, dan pesan orangnya dijaga.
// Halaman RupaMind (pintar/, diunduh waktu dibuka) cuma membaca ketikannya, lalu menyuruh otak yang sama.
// A = alat dari app.js. cur dan gagal berubah-ubah, jadi dibaca lewat A
const OtakRupa = A => {
  const { ALAMI, BEAM, PAKET, berwarna, bisa, breathe, diatur, distance, hemat, ikutkan, kuat, pasang, patokan, refOf, sceneOf, setting, takar, used, working } = A;
  /* ---------- mata ---------- */
  // Orang atau benda utamanya, p.cut. Yang bertanya barengan menunggu jawaban yang sama
  const orang = async p => p.cut === undefined ? Orang.read(p.src).then(cut => p.cut ??= cut) : p.cut;
  const sendiri = async p => { if (p.cut === undefined) { await orang(p); Saraf.free(); } }; // selagi hidup jalurnya memegang ratusan MB
  // Peta Hapus latar. Ada mukanya = model potret, rambutnya ikut
  const subjek = async p => Latar.cari(p.src, await orang(p), !!p.light.face?.list.length, p.area.w, p.area.h);

  /* ---------- memutuskan ---------- */
  // Langkah yang berat (air, Cahaya laut, Otomatis) tidak langsung penuh: beberapa kekuatan dicoba di foto ini, hasilnya dilihat juri.js, lalu dipilih.
  // p.pick = pilihannya, dalam angka slider. Kebiasaan pengguna di foto yang mirip ditambahkan di atasnya.
  async function kekuatan(p) {
    if (p.wet && !p.plan) return;
    working('tune', 'Mencoba beberapa versi', p);
    const was = takar(p);
    try {
      const f = sceneOf(p), small = { src: Engine.fit(p.src, 420), plan: p.plan, glare: p.glare, area: p.area, face: await Scan.face(p.src).catch(() => null) };
      if (p.wet) { p.sun ??= Sinar.find(p.area, true); p.dose = Sinar.dose(p.jauh, p.sun, true); small.sun = Sinar.map(p.area, p.jauh, p.sun, true); }
      const k = await Juri.decide(small, f, () => breathe(8)), mine = Selera.habit(f), now = p.wet ? { water: k.air, sinar: k.cahaya } : { auto: k.otomatis };
      for (const n in now) now[n] = Math.round(Math.min(100, Math.max(0, now[n] + (mine[n] ?? 0))));
      p.pick = { ...now, tried: k.tried };
      ikutkan(p, was);
    } catch (e) { console.error(e); p.pick = { ...p.wet ? { water: 100, sinar: p.dose ?? 0 } : { auto: 100 }, tried: 1 }; ikutkan(p, was); }
    finally { working('tune', ''); }
  }
  // Filter atau foto contoh: kekuatannya kalau pengguna belum memilih sendiri, lalu terang dan kontrasnya. Yang dituju contohnya, atau fotonya dibiarkan asli = tidak digeser
  const gaya = async (p, meja, { ref, look, kuat }, dasar, rest) => ref?.mirip || !berwarna(p) ? { adj: dasar(), ids: [], bad: {} }
    : meja.ref && !p.wet && !look.mood.bw ? Juri.edit({ ...meja, kuat }, dasar, rest) : Selera.tune({ ...meja, base: dasar() });
  // Glow yang dipilih sendiri: foto yang sudah terang gampang pucat, dan muka yang dekat gampang berkabut, jadi ditipiskan
  const pendar = p => Math.round(44 * (1 - 0.45 * Math.min(1, Math.max(0, (p.stats.q(0.5) - 0.45) / 0.25))) * (used(p).light.face?.list ?? []).reduce((t, f) => Math.min(t, f.rx > 0.08 ? 0.6 : 1), 1));
  // Efek yang dihitung dari isi fotonya: debu atau kabut, matahari, dan latar kabur. was = pilihan web sebelumnya, fresh = contohnya baru diganti.
  // Kembali pilihan web untuk foto ini, atau null kalau contohnya diganti atau diurungkan sementara menghitung. Yang sudah digeser pengguna tidak ditimpa
  async function suasana(p, was, fresh) {
    const r = refOf(p), dulu = p.tuned, { strength, effects } = p.gaya, paket = PAKET[effects], own = p.wet ? null : paket ?? (strength ? r?.filter ? effects === 'auto' && (r.efek ?? {}) : r?.own : null), k = Math.min(1.25, kuat(p)), now = {};
    const mine = n => diatur(p, n, was, fresh);
    let saran = []; // efek yang cocok, tapi alatnya belum ada di perangkat ini
    if (paket) for (const n of ALAMI) if (own[n] && !mine(n) && !(n === 'buram' && mine('gerak')) && !(n === 'gerak' && mine('buram'))) { // yang satu diatur sendiri, yang lain tidak ditumpuk
      working('tune', 'Memasang efeknya', p);
      await breathe();
      const v = await khas(p, { [n]: own[n] }, 1);
      now[n] = n === 'kabut' ? v[n] : Math.max(v[n] ?? 0, Math.round(own[n] * 0.6)); // kabutnya cuma pelengkap, jadi tetap dilewati kalau tidak pantas
    }
    if (own && !paket && (r.filter || ALAMI.some(n => own[n]))) try {
      if (effects !== 'auto') working('tune', 'Meniru suasana contohnya', p);
      await breathe();
      if (r.filter) {
        // Patokannya dari filternya, ditambah yang diminta fotonya: ada jendela atau celah terang di dalam ruangan = cahayanya boleh masuk, walau filternya tidak punya
        // Mobil yang parkir dan yang jalan kelihatan sama di foto, jadi Gerak cuma kalau dipilih sendiri
        const minta = { sinar: mine('sinar') ? 0 : Math.max(own.sinar ?? 0, !p.sun?.geser && celah(p) ? JENDELA : 0), kabut: own.kabut, buram: mine('gerak') ? 0 : own.buram }, cocok = Object.keys(await khas(p, minta, k * TIPIS, true));
        if (!bisa(p)) saran = cocok;
        else if (cocok.length) Object.assign(now, await sopan(p, await khas(p, Object.fromEntries(cocok.map(n => [n, minta[n]])), k * TIPIS), r));
      } else {
        if (effects === 'auto' && !bisa(p)) { saran = ['kabut', 'sinar'].filter(n => own[n] * k >= 6); throw null; }
        const d = await distance(p);
        if (!p.sun || p.sun.side) p.sun = Sinar.find(p.area);
        p.dose = Sinar.dose(d, p.sun) || BEAM;
        const sun = Sinar.map(p.area, d, p.sun), photo = used(p), set = setting(p, true), habit = Selera.habit(sceneOf(p)), put = (n, v) => { v = Math.round(Math.min(100, v + habit[n])); if (v > 0) now[n] = v; };
        if (own.kabut) put('kabut', await Suasana.decide({ ...own, kabut: own.kabut * k, asap: own.asap * k }, kabut => Selera.glance({ photo, ref: r, set, adj: { ...p.adj, sinar: 0, kabut }, spot: !!p.adj.spot, sun }), breathe));
        if (own.sinar && p.sun.sure > 0.3) put('sinar', Math.min(own.sinar, p.dose) * k);
        if (effects === 'auto') Object.assign(now, await sopan(p, now, r));
      }
    } catch (e) { if (e) console.warn('Suasana contohnya tidak bisa ditiru, warnanya saja', e); }
    if (r !== refOf(p) || p.tuned !== dulu) return null;
    Object.assign(now, patokan(p, ALAMI));
    p.saran = saran.filter(n => !(n in (p.gaya.patok ?? {})));
    if (saran.length && !bisa(p) && !hemat() && !A.gagal) pasang(p);
    if (!p.wet) for (const n of ALAMI) if (!mine(n)) p.adj[n] = now[n] ?? 0;
    return now;
  }
  // Efek khas filter: angka di filter.js itu patokannya, yang ditambah cuma kekurangannya di foto ini. Foto yang sudah berkabut atau latarnya sudah kabur tidak ditambah lagi,
  // cahaya datang dari sisi yang memang lebih terang, dan yang tidak pantas dilewati (kabut di dalam ruangan, panning di orang yang diam). Efek kedua ditipiskan, supaya tidak ramai.
  // intip = kira-kira saja dari yang sudah diketahui, tanpa alat berat. Yang kira-kiranya kurang dari setengah pantas tidak disebut
  const TIPIS = 0.8, JENDELA = 30;
  // Jendela atau celah terang di dalam ruangan: satu petak yang mengumpul, jauh lebih terang dari ruangannya, dan hampir tidak berwarna (yang berwarna itu lampu neon).
  // Lampu kecil terlalu sempit, tembok putih terlalu lebar, orang dan bajunya tidak dihitung. Kembali letaknya, atau null
  function celah(p) {
    const { w, h, L, ch: [, A, B], list } = p.area, n = w * h, mask = id => list.find(x => x.id === id)?.mask, luas = id => (mask(id) ?? []).reduce((t, v) => t + v, 0) / 255 / n, med = p.stats.q(0.5);
    if (med < 0.1 || med > 0.55 || luas('langit') >= 0.04 || luas('tanaman') + luas('tanah') + luas('air') >= 0.35) return null;
    const batas = Math.max(0.6, med + 0.33), orang = mask('subjek');
    let k = 0, x = 0, y = 0, xx = 0, yy = 0, warna = 0;
    for (let i = 0; i < n * 0.75; i++) if (L[i] > batas && !(orang?.[i] > 128)) { const u = (i % w) / w, v = (i / w | 0) / h; k++; x += u; y += v; xx += u * u; yy += v * v; warna += hypot(A[i], B[i]); }
    if (k < n * 0.012 || k > n * 0.3 || warna / k > 0.08) return null;
    x /= k; y /= k;
    return Math.sqrt(xx / k - x * x) > 0.24 || Math.sqrt(yy / k - y * y) > 0.2 ? null : { x: +x.toFixed(3), y: +y.toFixed(3) };
  }
  async function khas(p, efek, k, intip) {
    const { w, h, L, ch: [, A, B], list, laju } = p.area, n = w * h, now = {};
    const mask = id => list.find(x => x.id === id)?.mask, share = id => (mask(id) ?? []).reduce((t, v) => t + v, 0) / 255 / n, sky = mask('langit');
    const day = smooth(0.22, 0.42, p.stats.q(0.5)), open = smooth(0.15, 0.4, ['langit', 'tanaman', 'tanah', 'air'].reduce((t, id) => t + share(id), 0)), fit = {};
    let blue = 0, clear = 0, lit = 0, q = 1; if (sky) for (let i = 0; i < n; i++) if (sky[i] > 128) { blue -= B[i]; clear += hypot(A[i], B[i]); lit += L[i]; q++; }
    const wide = smooth(0.05, 0.2, share('langit'));
    if (efek.kabut) {
      fit.kabut = open * smooth(0.02, 0.1, ['langit', 'tanaman', 'air'].reduce((t, id) => t + share(id), 0)) * (0.4 + 0.6 * day) * (1 - smooth(0.2, 0.45, share('subjek'))) * (1 - 0.85 * (intip ? 0 : smooth(0.2, 0.5, haze(p.area, await distance(p))))) * (1 - 0.8 * wide * smooth(0.03, 0.08, clear / q)) * (1 - wide * (1 - smooth(0.14, 0.3, lit / q))); // yang jauh sudah pucat = kabutnya sudah ada. Langit cerah tidak dikasih kabut, jadinya awan karangan. Langit yang hitam juga tidak, jadinya asap abu-abu
    }
    if (efek.sinar) {
      const side = [0, 0, 1e-6, 1e-6];
      for (let i = 0; i < n * 0.6; i++) { const j = i % w < w / 3 ? 0 : i % w > w * 2 / 3 ? 1 : -1; if (j >= 0) { side[j] += L[i]; side[j + 2]++; } }
      const lean = side[1] / side[3] - side[0] / side[2];
      const jendela = !p.sun?.geser && celah(p); // yang digeser sendiri tidak dipindah
      p.sun = jendela ? { ...jendela, sure: 1 } : p.sun ?? Sinar.find(p.area);
      const seen = p.sun.sure > 0.3;
      // Mataharinya tidak kelihatan: cahayanya dari luar foto. Dua sisinya sama terang = tidak ada arah cahaya, jadi tipis saja
      p.sun = seen ? { ...p.sun, side: true } : { x: lean > 0 ? 1.04 : -0.04, y: -0.06, sure: 0, side: true };
      if (!intip) p.dose = Sinar.dose(await distance(p), p.sun);
      fit.sinar = day * (0.6 + 0.4 * open) * (seen ? 1 : 0.45 + 0.55 * smooth(0.02, 0.12, Math.abs(lean))) * (1 - 0.5 * wide * smooth(0.04, 0.1, blue / q)); // langit siang yang biru pekat gampang pucat kena cahaya
      if (jendela) fit.sinar = Math.max(fit.sinar, 0.85); // ruangan memang lebih gelap dari luar, itu yang bikin cahayanya kelihatan
    }
    if (intip && (efek.buram || efek.gerak)) {
      const orang = Math.max(0, ...(used(p).light.face?.list ?? []).map(f => f.rx)), besar = share('subjek');
      if (efek.gerak) fit.gerak = smooth(0.02, 0.08, laju) * smooth(0.01, 0.05, besar) * (1 - smooth(0.5, 0.7, besar));
      if (efek.buram && !(fit.gerak > 0.3)) fit.buram = smooth(0.02, 0.05, orang) * smooth(0.01, 0.06, besar) * (1 - smooth(0.6, 0.8, besar));
    } else if (efek.buram || efek.gerak) {
      await sendiri(p);
      const { size, sharp } = p.cut ? focus(p.src, p.cut) : { size: 0, sharp: 0 };
      // Orang yang kecil berarti difoto dari jauh, dan dari jauh lensa sungguhan tidak mengaburkan latarnya. Rumah dan gunung bukan orang, jadi halamannya tidak dikaburkan
      if (efek.gerak) fit.gerak = smooth(0.02, 0.08, laju) * smooth(0.01, 0.05, size) * (1 - smooth(0.5, 0.7, size));
      if (efek.buram && !(fit.gerak > 0.3)) fit.buram = smooth(0.003, 0.02, share('subjek')) * smooth(0.01, 0.06, size) * (1 - smooth(0.6, 0.8, size)) * smooth(0.25, 0.7, sharp);
    }
    for (const [i, name] of Object.keys(fit).sort((a, b) => fit[b] * efek[b] - fit[a] * efek[a]).entries()) { const v = Math.round(efek[name] * k * fit[name] * (i ? 0.7 : 1)); if (v >= 6 && !(intip && fit[name] < 0.5)) now[name] = v; }
    return now;
  }
  // Efek yang dipasang editornya sendiri diperiksa dulu di gambar kecil: kalau cacatnya bertambah ditipiskan, kalau masih ya tidak dipakai
  async function sopan(p, now, ref) {
    if (!now.sinar && !now.kabut) return now;
    const A = Selera.pixels(p.src, 420, used(p).src), sun = Sinar.map(p.area, await distance(p), p.sun ??= Sinar.find(p.area)), lihat = async x => {
      await breathe();
      const B = Selera.glance({ photo: used(p), ref, set: setting(p, true), adj: { ...p.adj, sinar: 0, kabut: 0, ...x }, spot: !!p.adj.spot, sun });
      return Object.values(Cek.nilai(A, B, p.area, (ref.own?.redup ?? 0) * Math.min(1, kuat(p))).bad).reduce((s, v) => s + Math.min(v, 4), 0);
    }, polos = await lihat({});
    for (const k of [1, 0.6]) {
      const x = Object.fromEntries(['sinar', 'kabut'].filter(n => now[n] * k >= 6).map(n => [n, Math.round(now[n] * k)]));
      if (await lihat(x) <= polos + 0.2) return { ...now, sinar: 0, kabut: 0, ...x };
    }
    return { ...now, sinar: 0, kabut: 0 };
  }
  // Seberapa berkabut fotonya sendiri: yang jauh (bukan langit) pucat, terang, dan bedanya kecil dibanding yang dekat. 0..1
  function haze({ w, h, L, ch: [, A, B], list }, { d, w: dw, h: dh }) {
    const sky = list.find(x => x.id === 'langit')?.mask, at = (x, y) => d[Math.min(dh - 1, Math.floor((y + 0.5) / h * dh)) * dw + Math.min(dw - 1, Math.floor((x + 0.5) / w * dw))], pts = [];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = y * w + x; if (!sky || sky[i] < 60) pts.push([at(x, y), L[i], hypot(A[i], B[i])]); }
    if (pts.length < 500) return 0;
    pts.sort((a, b) => a[0] - b[0]);
    const q = pts.length / 5 | 0, low = part => part.map(x => x[1]).sort((a, b) => a - b)[part.length * 0.1 | 0], far = pts.slice(0, q), near = pts.slice(-q * 2);
    return Math.max(0, low(far) - low(near)) * (1 - Math.min(1, far.reduce((t, x) => t + x[2], 0) / q / 0.12));
  }
  // Besar orangnya di foto, dan seberapa tajam latarnya dibanding orangnya
  function focus(src, { m, w, h, box }) {
    box = box.map((v, i) => v / (i % 2 ? src.height : src.width));
    const c = Engine.fit(src, 800), W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, Y = i => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11, on = [], off = [];
    for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
      const i = y * W + x, u = Math.floor(((x + 0.5) / W - box[0]) / box[2] * w), v = Math.floor(((y + 0.5) / H - box[1]) / box[3] * h), who = u >= 0 && v >= 0 && u < w && v < h ? m[v * w + u] : 0, e = Math.abs(4 * Y(i) - Y(i - 1) - Y(i + 1) - Y(i - W) - Y(i + W));
      if (who > 0.8) on.push(e); else if (who < 0.05) off.push(e);
    }
    const top = v => v.length > 50 ? Float64Array.from(v).sort()[v.length * 0.9 | 0] : 0; // tepi paling jelasnya. Langit polos tidak dihitung kabur
    return { size: Cek.mean(m) * box[2] * box[3], sharp: top(off) / Math.max(1, top(on)) };
  }

  /* ---------- Gabung foto ---------- */
  // asal = takaran ahlinya. Kebiasaan orangnya (rata-rata gesernya, sesudah tiga kali disimpan) ditambahkan di atasnya, dan yang dilarang lewat RupaMind tetap mati
  const TAKAR = ['gunung', 'kabut', 'cahaya', 'warna', 'isi', 'asli', 'gelap'], KUNCI = 'selera-gabung', ingatan = () => { try { return JSON.parse(localStorage.getItem(KUNCI)) ?? {}; } catch { return {}; } };
  function biasa(cara, asal) {
    const m = Selera.on && ingatan()[cara], o = { ...asal };
    for (const x of TAKAR) if (x in o) o[x] = (x === 'kabut' || x === 'cahaya') && A.cur?.gaya.patok?.[x === 'kabut' ? x : 'sinar'] === 0 ? 0 : m?.n > 2 ? Math.round(clamp(o[x] + (+m.g?.[x] || 0) * m.n / (m.n + 1), 0, 100)) : o[x];
    return o;
  }
  function catat(cara, akhir, asal) {
    const s = ingatan(), { n = 0, g = {} } = s[cara] ?? {}, k = Math.min(n + 1, 12);
    for (const x of TAKAR) if (x in asal) g[x] = +((+g[x] || 0) + (akhir[x] - asal[x] - (+g[x] || 0)) / k).toFixed(2);
    try { localStorage.setItem(KUNCI, JSON.stringify({ ...s, [cara]: { n: k, g } })); } catch {}
  }
  const lupa = () => { Selera.clear(); try { localStorage.removeItem(KUNCI); } catch {} };
  return { orang, sendiri, subjek, kekuatan, gaya, pendar, suasana, celah, khas, TIPIS, biasa, catat, lupa };
};

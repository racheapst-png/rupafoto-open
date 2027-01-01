// Menyesuaikan diri: hasil otomatis ditarik ke arah yang disukai, dan caranya dicari sendiri untuk tiap foto.
// Yang diingat adalah perubahan HASILNYA (lebih terang segini, lebih hangat segini), bukan angka slidernya.
// 1. Modal awal: foto latihan yang bagus (latihan.js) memberi rentang wajar untuk suasana yang mirip.
// 2. Selera pengguna: beda antara hasil otomatis dan hasil yang akhirnya disimpan. Makin banyak yang mirip, makin selera ini yang menang.
const Selera = (() => {
  const sum = a => a.reduce((s, v) => s + v, 0);
  const PARTS = ['langit', 'subjek', 'tanaman', 'air', 'tanah'];
  const KEYS = ['exposure', 'brilliance', 'highlights', 'shadows', 'contrast', 'brightness', 'black', 'saturation', 'vibrance', 'warmth', 'tint', 'definition', 'vignette', 'gradasi', 'glow'];
  const HEAVY = ['water', 'sinar', 'kabut', 'auto']; // kekuatan langkah berat, dipilih juri.js atau suasana.js
  const least = k => ['definition', 'gradasi', 'glow'].includes(k) ? 0 : -100; // batas bawah tiap slider
  const NAME = 'selera', OFF = 'selera-mati', MAX = 200;

  /* ---------- ciri foto ---------- */
  // Ciri foto sebelum diedit: 5 porsi isi, di dalam air atau tidak, warna cahaya (a, b), lalu terang, rentang, dan kepekatannya
  function scene(st, area, wet) {
    const share = id => { const m = area.list.find(x => x.id === id)?.mask; return m ? sum(m) / 255 / m.length : 0; };
    return [...PARTS.map(id => Math.sqrt(share(id))), wet ? 1 : 0, Cek.mean(st.A), Cek.mean(st.B), st.q(0.5), st.q(0.9) - st.q(0.1), st.chroma].map(x => +x.toFixed(4));
  }
  const nuance = r => r && [r.look.q[2], r.look.q[3] - r.look.q[1], r.look.c, r.look.mood.p[0], r.look.mood.p[1]].map(x => +x.toFixed(4));
  // Beda sebesar ini dihitung satu langkah jauhnya
  const STEP = [0.3, 0.45, 0.35, 0.4, 0.45, 0.5, 0.03, 0.04, 0.25, 0.3, 0.07], REF = [0.2, 0.25, 0.06, 0.04, 0.05];
  const far = (f, g, light = 1) => sum(f.map((v, i) => ((v - g[i]) / STEP[i]) ** 2 * (i > 7 ? light : 1)));
  const apart = (r, s) => !r && !s ? 0 : !r || !s ? 1.5 : 0.6 * sum(r.map((v, i) => ((v - s[i]) / REF[i]) ** 2));
  const near = (d, wide = 2.2) => Math.exp(-d / wide); // jarak dua foto sejenis biasanya sekitar 5, foto darat dan foto bawah air sekitar 17

  // Di dalam air warnanya sudah dibersihkan water.js, jadi contoh cuma dipakai sebagian. Hitam putih tetap penuh.
  const dose = (deep, ref) => deep && !ref?.look.mood.bw && !(ref?.mirip && Mirip.biru(ref.look.sebar)) ? 0.4 : 1;

  /* ---------- rupa hasil ---------- */
  // Terang tengah, rentang gelap-terang, warna rata-rata (a, b), kepekatan
  const rupa = o => { const [lo, mid, hi] = Cek.at(o.L, 0.1, 0.5, 0.9); return [mid, hi - lo, Cek.mean(o.a), Cek.mean(o.b), Cek.chroma(o)]; };

  // Rentang wajar dari foto latihan yang suasananya mirip. Yang sudah di dalam rentang tidak disentuh.
  function schooled(f, now, hasRef) {
    const w = LATIHAN.map(g => near(far(f, g, 0.25))), all = sum(w);
    if (all < 0.8) return [0, 0, 0, 0, 0];
    // Lebar rentangnya hasil uji PULIH: kepekatan paling bisa dipercaya, terang cuma ditarik kalau jauh di luar kebiasaan
    const cap = [0.06, 0.07, 0, 0, 0.022], band = [1.6, 1.2, 0, 0, 0.6], sure = Math.min(1, all / 3) * 0.6;
    const at = [8, 9, 6, 7, 10]; // letak rupa di dalam ciri
    return now.map((v, k) => {
      if (!cap[k]) return 0;
      const m = sum(LATIHAN.map((g, i) => w[i] * g[at[k]])) / all, s = Math.sqrt(sum(LATIHAN.map((g, i) => w[i] * (g[at[k]] - m) ** 2)) / all);
      // Foto yang aslinya abu-abu (kabut, awan) tidak dipaksa berwarna. Kalau ada foto contoh, warnanya urusan foto contoh
      return clamp((clamp(v, m - band[k] * s, m + band[k] * s) - v) * sure, -cap[k], k === 4 ? Math.min(cap[k], v * 0.2) : cap[k]) * (hasRef ? k === 4 ? 0 : 0.5 : 1);
    });
  }

  /* ---------- ingatan ---------- */
  let list = [], on = true;
  const ok = m => m && Number.isFinite(m.t) && Number.isFinite(m.at) && typeof m.id === 'string' && [m.f?.length === STEP.length && m.f, m.e?.length === 5 && m.e, Object.values(m.s ?? {}), ...Object.values(m.p ?? {}), m.r ?? []].every(a => Array.isArray(a) && a.every(x => Number.isFinite(x) && Math.abs(x) <= 100));
  const local = () => { try { localStorage.setItem(NAME, JSON.stringify(list)); } catch {} };
  try { list = JSON.parse(localStorage.getItem(NAME) || '[]').filter(ok); on = !localStorage.getItem(OFF); } catch {}
  function remember(id, m) {
    list = [...list.filter(x => x.id !== id), { id, t: 1, at: Date.now(), ...m }].slice(-MAX);
    local();
  }
  // Kepercayaan ke ingatan: naik kalau hasilnya disimpan tanpa diubah, turun kalau dibilang kurang pas
  function trust(ids, k) { for (const m of list) if (ids.includes(m.id)) m.t = +clamp(m.t * k, 0.05, 2).toFixed(2); local(); }
  function clear() { list = []; local(); }

  // Rata-rata dari foto-foto mirip. sure = 0 sampai mendekati 1, makin banyak yang mirip makin yakin.
  const LIM = [0.15, 0.18, 0.04, 0.05, 0.06];
  function recall(f, r) {
    if (!on) return null;
    const w = list.map((m, i) => near(far(f, m.f, 0.7) + apart(r, m.r), 3.5) * m.t * 0.99 ** (list.length - 1 - i)), use = list.filter((_, i) => w[i] > 0.2), all = sum(w);
    if (use.length < 3) return null;
    const sure = all / (all + 1.2), mix = get => { let t = 0, q = 0; list.forEach((m, i) => { const v = get(m); if (v != null) { t += w[i] * v; q += w[i]; } }); return q ? t / q : 0; };
    return {
      sure, ids: use.map(m => m.id), e: LIM.map((x, k) => clamp(sure * mix(m => m.e[k]), -x, x)),
      s: Object.fromEntries([...KEYS, ...HEAVY].map(k => [k, sure * mix(m => m.s[k] ?? 0)])),
      p: Object.fromEntries([...new Set(use.flatMap(m => Object.keys(m.p)))].map(id => [id, [0, 1, 2, 3].map(k => clamp(sure * mix(m => m.p[id]?.[k]), -0.35, 0.35))])),
      glowstyle: Engine.GLOWS.map(g => [g, sum(list.map((m, i) => m.g === g ? w[i] : 0))]).sort((a, b) => b[1] - a[1])[0][0],
      k: r ? Math.round(clamp(100 + sure * mix(m => m.k && m.k - 100), 30, 160) / 5) * 5 : null,
    };
  }
  // Seberapa jauh pengguna biasanya menggeser kekuatan langkah berat dari pilihan juri, di foto yang mirip
  const habit = f => { const m = recall(f, null); return Object.fromEntries(HEAVY.map(k => [k, m?.s[k] ?? 0])); };
  // Filter yang pernah dipakai pengguna di foto yang mirip: { nama filter: seberapa sering }
  function picks(f) {
    const o = {};
    if (on) for (const m of list) if (typeof m.n === 'string') o[m.n] = (o[m.n] ?? 0) + near(far(f, m.f, 0.7), 3.5) * m.t * 0.6;
    return o;
  }
  // Kekuatan nuansa yang biasa dipilih untuk foto dan contoh seperti ini
  const power = (f, r) => recall(f, r)?.k;

  /* ---------- mencari setelan ---------- */
  // Menggambar versi kecil dari sebuah setelan, lalu mengembalikan pikselnya
  let probe, px, up; // px dan up dipakai ulang
  function easel(photo, ref, set, sisi = 420) {
    const lut = Engine.buildLUT(photo, ref, set), v = Engine.autoSpots(photo, ref, set).v, area = photo.area, src = Math.max(photo.src.width, photo.src.height) > sisi ? Engine.fit(photo.src, sisi) : photo.src, w = src.width, h = src.height, row = w * 4;
    let isi; // tanda isi mejanya. Mesin warna memakai meja yang sama di sela-sela, jadi gambarnya dipasang lagi kalau sudah diganti
    const pasang = () => {
      probe = Engine.tester();
      if (isi && probe.isi === isi) return;
      probe.setImage(src, photo.map);
      Engine.pasangArea(area);
      isi = probe.isi;
    };
    pasang();
    return { v, lut, pasang, shot(adj, parts) {
      adj = { ...adj, white: 0, texture: 0, dehaze: 0 }; // sentuhan akhir pengguna sendiri, tidak dinilai dan tidak dilawan
      pasang();
      const all = new Float32Array(48); if (!(up?.length >= row * h)) { px = new Uint8Array(row * h); up = new Uint8Array(row * h); }
      if (parts) for (const id in parts) all.set(parts[id], Spots.IDS.indexOf(id) * 4);
      probe.draw(lut, adj, set.skin, false, photo.light.fill, { v: all, body: !!v.subjek });
      probe.gl.readPixels(0, 0, w, h, probe.gl.RGBA, probe.gl.UNSIGNED_BYTE, px);
      for (let y = 0; y < h; y++) up.set(px.subarray(y * row, y * row + row), (h - 1 - y) * row); // WebGL membaca dari bawah
      return Cek.lab(up.subarray(0, row * h), w, h);
    } };
  }
  // Hasil sebuah setelan dalam ukuran kecil, untuk dinilai juri
  function meja({ photo, ref, set, spot = true, sun, calm, lean, sisi }) {
    const { v, shot, pasang } = easel(photo, ref, set, sisi), p = spot && parts(v, { calm, lean });
    return adj => { pasang(); probe.setSun(sun ?? null); const B = shot(adj, p); probe.setSun(null); return B; };
  }
  const glance = x => meja(x)(x.adj);
  // Seberapa gelap hasilnya memang disengaja
  const dusk = (ref, set) => (ref?.own?.redup ?? 0) * Math.min(1, set.strength);
  // Contoh hasil sebuah filter dalam ukuran kecil, seberapa cacat hasilnya (0 = bersih), dan rupanya untuk dibandingkan dengan filter lain
  let contoh;
  function sample(orig, photo, ref, set, adj, spot, sun, on) {
    const { width: w, height: h } = photo.src;
    if (contoh?.orig !== orig || contoh.w !== w || contoh.h !== h) contoh = { orig, w, h, A: pixels(orig, 420, photo.src) }; // puluhan filter dicoba berurutan di foto yang sama
    const { v, shot } = easel(photo, ref, set), p = spot && parts(v), B = shot(adj, p), { A } = contoh;
    // Yang mengubah fotonya kelewat jauh dianggap cacat juga, supaya tidak disarankan
    const bad = sum(Object.values(Cek.nilai(A, B, photo.area, dusk(ref, set)).bad).map(x => Math.min(x, 4))) + (ref && !photo.deep && !ref.look.mood.bw ? 3 * Math.max(0, Juri.paksa(A, B, dusk(ref, set)) - 1) : 0);
    if (sun) { probe.setSun(sun); shot({ ...adj, sinar: on.sinar, kabut: on.kabut }, p); probe.setSun(null); }
    const rupa = grid(B); Cek.lepas(B);
    return { url: Engine.fit(probe.gl.canvas, 200).toDataURL('image/jpeg', 0.85), bad, rupa };
  }
  // Rata-rata warna 12 x 12 kotak
  function grid({ w, h, L, a, b }) {
    const N = 12, o = new Float32Array(N * N * 3), n = new Uint32Array(N * N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = Math.floor(y / h * N) * N + Math.floor(x / w * N), i = y * w + x; n[k]++; o[k * 3] += L[i]; o[k * 3 + 1] += a[i]; o[k * 3 + 2] += b[i]; }
    return o.map((v, i) => v / n[i / 3 | 0]);
  }
  // Beda rupa dua hasil di mata orang, kira-kira: di bawah 2 nyaris tidak kelihatan, di atas 5 jelas
  const unlike = (r, s) => { let t = 0; for (let i = 0; i < r.length; i += 3) t += Math.hypot(r[i] - s[i], 2 * (r[i + 1] - s[i + 1]), 2 * (r[i + 2] - s[i + 2])); return t / r.length * 300; };
  // LUT punya pengguna dimulai penuh. Kalau itu merusak foto ini, dicari kekuatan terbesar yang cacatnya tinggal sedikit
  const FAULT = 1.5;
  function gentle({ orig, photo, set, base }) {
    const { v, lut, shot } = easel(photo, null, set), A = pixels(orig, 420, photo.src), bad = k => { lut.cubek = k; return sum(Object.values(Cek.nilai(A, shot(base, parts(v)), photo.area).bad).map(x => Math.min(x, 4))); }, was = bad(0);
    return [1, 0.85, 0.7, 0.55, 0.4].find(k => bad(k) - was < FAULT) ?? 0.4;
  }
  // acuan = gambar pembandingnya. Foto kecil yang sudah diperjelas lebih besar dari aslinya, padahal yang dibandingkan harus sama ukurannya
  const pixels = (c, sisi = 420, acuan = c) => { const k = Math.min(1, sisi / Math.max(acuan.width, acuan.height)), w = Math.max(1, Math.round(acuan.width * k)), h = Math.max(1, Math.round(acuan.height * k)), pas = Engine.fit(c, sisi), s = pas.width === w && pas.height === h ? pas : Gpu.resized(c, w, h); const o = Cek.lab(s.getContext('2d').getImageData(0, 0, w, h).data, w, h); Gpu.drop(pas, s); return o; };
  // Setelan tiap bagian foto: hasil otomatis (calm = seberapa banyak dipakai) ditambah kebiasaan pengguna
  const parts = (v, { calm = 1, lean } = {}) => Object.fromEntries(Object.entries(v).map(([id, x]) => [id, x.map((n, i) => n * calm + (lean?.[id]?.[i] ?? 0))]));

  // Setelannya dicoba, hasilnya diukur, lalu digeser lagi sampai perubahannya sesuai tujuan.
  // Karena itu angka slidernya beda-beda untuk tiap foto. Terakhir hasilnya diperiksa dan dicarikan yang paling bersih.
  // orig = foto asli, photo = foto yang dipakai mesin warna, base = setelan awal, f = ciri fotonya
  function tune({ orig, photo, ref, set, base, spot = true, f }) {
    const redup = dusk(ref, set);
    const { v, shot } = easel(photo, ref, set), draw = (t, f) => { const B = shot(t.adj, spot && parts(v, t)), x = f(B); Cek.lepas(B); return x; }, plain = { adj: { ...base }, calm: 1, lean: null };
    const now = draw(plain, rupa), mem = recall(f, nuance(ref)), sure = mem?.sure ?? 0;
    // Siluet dan filter yang memang gelap tidak ikut kebiasaan mencerahkan (0 = terang, 1 = kontras)
    const calm = (x, k) => k === 0 && x > 0 || k === 1 && x < 0 ? (1 - photo.light.dark) * (1 - redup) : 1;
    // Warna yang hilang karena silau tidak bisa dikejar dengan menambah saturasi (4 = kepekatan), kulitnya malah jadi oranye
    const pull = schooled(f, now, !!ref || !!set.cube).map((x, k) => (k === 4 && photo.calm ? Math.min(x, 0) : x * (1 - sure) * calm(x, k)) + (mem?.e[k] ?? 0));
    const mine = { adj: { ...base }, calm: 1, lean: mem && Object.keys(mem.p).length ? mem.p : null };
    const move = (t, k, x) => { t.adj[k] = clamp(t.adj[k] + x, Math.max(least(k), -60), 60); };
    if (mem) for (const k of KEYS) move(mine, k, mem.s[k]);
    if (mine.adj.glow >= 3) { if (!base.glow) mine.adj.glowstyle = mem.glowstyle; } else mine.adj.glow = 0;
    if (mem || Math.abs(pull[0]) > 0.006 || Math.abs(pull[1]) > 0.01 || Math.abs(pull[4]) > 0.003) for (let t = 0; t < 4; t++) {
      const got = draw(mine, rupa), [l, s, a, b, c] = now.map((x, k) => x + pull[k] - got[k]);
      move(mine, 'exposure', l * 0.8 / 0.0021);
      move(mine, 'contrast', s * 0.7 / 0.004);
      // Balikan dari rumus shader: a = 0,018 hangat + 0,06 tint, b = 0,07 hangat - 0,018 tint
      if (mem) { move(mine, 'warmth', 80 * (0.018 * a + 0.07 * b) / 0.005224); move(mine, 'tint', 80 * (0.06 * a - 0.018 * b) / 0.003924); }
      move(mine, 'saturation', c / Math.max(got[4], 0.02) * 70);
    }
    // Periksa diri. Tiap calon diberi nilai: jumlah cacat yang melewati batas.
    // Glow memang sengaja membuat cahaya di sekitar benda terang, jadi diperiksa tanpa glow
    const A = pixels(orig, 420, photo.src), test = t => { t.bad = draw({ ...t, adj: { ...t.adj, glow: 0 } }, B => Cek.nilai(A, B, photo.area, redup).bad); t.sum = sum(Object.values(t.bad).map(x => Math.min(x, 4))); return t; };
    const half = { ...mine, adj: { ...mine.adj, ...Object.fromEntries(KEYS.map(k => [k, (base[k] + mine.adj[k]) / 2])) }, lean: mine.lean && Object.fromEntries(Object.entries(mine.lean).map(([id, x]) => [id, x.map(n => n / 2)])) };
    let best = test(mine);
    for (const t of [half, plain]) if (best.sum && test(t).sum < best.sum * 0.85) best = t;
    const cure = { KETERANGAN: { exposure: -8, highlights: -20 }, SILAU: { highlights: -20, saturation: -8 }, KEGELAPAN: { exposure: 6, shadows: 15 }, NORAK: { saturation: -15 }, BUREM: { definition: 12 } };
    for (let i = 0; i < 4 && best.sum; i++) {
      const next = Object.keys(best.bad).map(k => {
        const t = { ...best, adj: { ...best.adj } };
        if (cure[k]) for (const n in cure[k]) move(t, n, cure[k][n]); else if (spot && t.calm > 0) t.calm = Math.max(0, t.calm - 0.4); else return best;
        return t === best ? best : test(t);
      }).sort((a, b) => a.sum - b.sum)[0];
      if (next.sum >= best.sum * 0.85) break;
      best = next;
    }
    for (const k of KEYS) best.adj[k] = Math.round(best.adj[k]);
    Cek.lepas(A);
    return { adj: best.adj, calm: best.calm, lean: best.lean, bad: best.bad, ids: mem && best !== plain ? mem.ids : [] };
  }

  // Yang diingat dari sebuah foto: beda hasil akhirnya dengan hasil polos, ditambah setelannya sebagai titik mulai
  function lesson({ photo, ref, set, base, adj, values, spot, own, strength, heavy = {}, f }) {
    const { v, shot } = easel(photo, ref, set), a = rupa(shot(base, parts(v))), b = rupa(shot(adj, spot && values));
    return {
      f, r: nuance(ref), e: a.map((x, k) => +(b[k] - x).toFixed(4)), s: { ...Object.fromEntries(KEYS.map(k => [k, adj[k] - base[k]]).filter(x => x[1])), ...heavy },
      p: Object.fromEntries(own.filter(id => v[id]).map(id => [id, values[id].map((x, i) => +(x - v[id][i]).toFixed(3))])), ...(ref && { k: strength }), ...(ref?.filter && { n: ref.filter }), ...(adj.glow && { g: adj.glowstyle }),
    };
  }

  return {
    KEYS, HEAVY, least, far, grid, unlike, picks, habit, dose, sample, gentle, glance, meja, scene, nuance, rupa, pixels, parts, power, recall, tune, lesson, remember, trust, clear,
    get count() { return list.length; },
    get on() { return on; },
    set on(v) { on = v; try { v ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, '1'); } catch {} },
  };
})();

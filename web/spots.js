// Mengenali bagian foto (langit, orang, tanaman, tanah, ...) dan membuat areanya, seperti kuas otomatis.
// Modelnya DeepLab ADE20K yang diringkas (lihat peta.mjs), dihitung di perangkat lewat saraf.js.
const Spots = (() => {
  // Urutan = nomor lapis di shader: 8 bagian otomatis lalu 4 pilihan sendiri
  const KIND = {
    langit: ['Langit', '#3b9dff'], cahaya: ['Cahaya', '#ffd84a'], subjek: ['Subjek', '#ff5a5f'], tanaman: ['Tanaman', '#54c66a'],
    air: ['Air', '#35d0c8'], tanah: ['Tanah', '#b78cff'], latar: ['Latar', '#ff9d4a'], pinggir: ['Pinggir', '#8a97ff'],
    kuas1: ['Pilihan 1', '#ff7ad1'], kuas2: ['Pilihan 2', '#c8f04a'], kuas3: ['Pilihan 3', '#7af0ff'], kuas4: ['Pilihan 4', '#ffb0a0'],
  };
  // Nomor kelas ADE20K untuk tiap bagian; sisanya masuk latar
  const CLASS = {
    langit: [3], subjek: [13, 67, 127], tanaman: [5, 10, 18, 30, 73], air: [22, 27, 61, 105, 110, 114, 129],
    tanah: [4, 7, 12, 14, 29, 47, 53, 55, 92, 95],
    benda: [21, 77, 81, 84, 91, 103, 104, 109, 117, 120, 121, 128, 133, 136], // jadi subjek bila tidak ada orang
  };
  const LAJU = [21, 81, 84, 103, 117, 128]; // mobil, bus, truk, van, motor, sepeda: yang pantas dipanning
  const IDS = Object.keys(KIND);
  // Isi fotonya (porsi 0..1), dipakai Gabung foto buat menilai suasananya: langit, gunung dan batu, pohon, rumput, air, gedung, dalam ruangan, jalan, pasir, orang, kendaraan
  const ISI = [[3], [17, 35, 69], [5, 73], [10, 18, 30], [22, 27, 61, 105, 114, 129], [2, 26, 49], [1, 4, 6, 8, 9, 11, 16, 20, 24], [7, 12], [47], [13], [21, 81, 84]];

  /* ---------- model ---------- */
  // Peluang tiap kelas untuk tiap titik, ukuran seperempat gambar masuk
  async function guess(src) {
    const k = 512 / Math.max(src.width, src.height), W = Math.round(src.width * k / 16) * 16 + 1, H = Math.round(src.height * k / 16) * 16 + 1;
    const c = Gpu.canvas(W, H), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H);
    const { list: [[p]], w, h, c: n } = await Saraf.run('peta', x.getImageData(0, 0, W, H).data, W, H).catch(e => { console.error(e); throw new Error('Pengenal bagian foto gagal dimuat, cek koneksi lalu coba lagi'); });
    return { p, w, h, n };
  }

  /* ---------- area ---------- */
  const { box, snap } = Mesin; // rata-rata kotak, dan menempelkan area ke tepi benda
  // Terang foto sebagai pemandu. Area = a * terang + b, dihitung ulang di shader pada ukuran penuh, jadi tepinya setajam fotonya.
  function guide(L, w, h, r = Math.max(2, Math.round(Math.max(w, h) / 170))) {
    const mean = box(L, w, h, r), sq = box(L.map(x => x * x), w, h, r);
    return { L, w, h, r, mean, vary: sq.map((x, i) => Math.max(0, x - mean[i] * mean[i]) + 0.0012) };
  }

  // Yang dikenali pengenalnya tapi tidak ikut terpotong: kaki, rok, atau orang di sebelahnya, bisa juga cuma bocoran ke lantai dan daun.
  // Di badan pengenalnya yakin satu jenis (yakin = peluang jenis yang paling mungkin), dan warnanya beda dari latar di sekitarnya.
  // Di bocoran dia ragu orang, hewan, atau bunga, atau warnanya sama dengan latarnya, atau cuma latar yang sama dalam versi gelap (bayangan orangnya di pasir).
  // Sebaliknya juga: yang ikut terpotong (pasir di sela kaki) dilepas kalau pengenalnya yakin bukan siapa-siapa dan warnanya sama dengan latar di sekitarnya
  function tertinggal(yakin, kira, semua, utuh, lab, w, h, faces) {
    const { W, H, n, kecil, naik } = petak(w, h, 128), [y, k, e, u, l, a, b] = [yakin, kira, semua, utuh, ...lab].map(kecil), R = 16, lepas = new Float32Array(n), nempel = box(u, W, H, 5), baris = [...u.keys()].filter(i => u[i] > 0.5).map(i => i / W | 0), atas = baris[0], tinggi = baris.at(-1) - atas;
    const sekitar = (i, r, langkah, fn) => { const x = i % W, y = i / W | 0; for (let v = -r; v <= r; v += langkah) for (let s = -r; s <= r; s += langkah) if (x + s >= 0 && x + s < W && y + v >= 0 && y + v < H) fn(i + v * W + s, hypot(s, v)); };
    // Terkurung badan yang sudah terpotong di hampir semua arah (sela kaki, ketiak, di antara tangan dan muka). Pengenalnya kasar, jadi celah begini sering dikira orangnya juga:
    // baru ditambahkan kalau warnanya memang tidak ada di latar (baju yang ketinggalan di balik anjingnya)
    const celah = i => { let c = 0; for (let v = -1; v < 2; v++) for (let s = -1; s < 2; s++) for (let r = 1, x = i % W, y = i / W | 0; (s || v) && r < 29; r++) { x += s; y += v; if (x < 0 || x >= W || y < 0 || y >= H) break; if (u[y * W + x] > 0.6) { c++; break; } } return smooth(3.5, 5, c); };
    const beda = y.map((x, i) => {
      const bocor = u[i] > 0.3 && e[i] < 0.35 && !faces?.some(f => hypot(((i % W + 0.5) / W - f.x) / f.rx, ((i / W | 0) / H - f.y) / f.ry) < 2.5);
      if (!bocor && (x < 0.55 || u[i] > 0.6)) return 0;
      const sela = bocor ? 0 : celah(i), jauh = sela > 0.5 ? 32 : R; // latar yang kelihatan di celah sering baru ada lagi agak jauh dari situ
      let sama = 0, latar = 0, teduh = 0, badan = 0, serupa = 0;
      sekitar(i, jauh, jauh / 8, (j, d) => {
        const t = 1 / (3 + d), q = l[i] / (l[j] + 0.01), mirip = () => t * (1 - smooth(0.03, 0.07, Math.hypot((l[j] - l[i]) * 0.6, (a[j] - a[i]) * 1.6, (b[j] - b[i]) * 1.6)));
        if (bocor && u[j] > 0.6 && e[j] > 0.5) { badan += t; serupa += mirip(); }
        if (d > jauh || y[j] > 0.12 || u[j] > 0.15) return;
        latar += t; sama += mirip();
        if (q > 0.45 && q < 1) teduh += t * (1 - smooth(0.012, 0.03, hypot(a[j] * q - a[i], b[j] * q - b[i])));
      });
      if (bocor) lepas[i] = latar && badan ? smooth(0.1, 0.3, sama / latar - serupa / badan) * (1 - smooth(0.15, 0.35, e[i])) * smooth(0.4, 0.6, ((i / W | 0) - atas) / tinggi) : 0;
      return smooth(0.55, 0.8, x) * (latar ? 1 - Math.max(smooth(0.12 - 0.1 * sela, 0.35 - 0.25 * sela, sama / latar), smooth(0.45, 0.7, teduh / latar) * smooth(0.02, 0.1, nempel[i])) : 1);
    });
    // Diratakan dengan tetangganya: titik yang nyasar sendirian ikut sekitarnya
    const rata = beda.map((_, i) => { let s = 0, t = 0; sekitar(i, 2, 1, j => { s += beda[j]; t++; }); return smooth(0.35, 0.6, s / t) * smooth(0.5, 0.75, y[i]); });
    // Orang lain dan kawanan yang terpisah dari potongannya ikut utuh
    const lain = gumpal(gumpal(k, u, v => v < 0.15, W, H), rata, v => v > 0.2, W, H), sisa = rata.map((x, i) => Math.max(x, lain[i] * smooth(0.5, 0.8, k[i])));
    // Batasnya cuma boleh tegas di tepi benda. Di permukaan yang polos (kerudung, punggung) dia memudar, kalau tidak terangnya patah di tengah kain
    const nol = new Float32Array(n), pudar = Mesin.spread([l, a, b, sisa.map((x, i) => Math.max(x, smooth(0.3, 0.7, u[i]))), nol, nol.map(() => 1), nol], W, H), dekat = box(sisa, W, H, 10);
    const o = new Float32Array(w * h), tepi = box(u, W, H, 2), buang = box(gumpal(lepas, u, (_, isi) => tepi.some((v, i) => v < 0.7 && isi(i)), W, H), W, H, 2); // diratakan, jadi yang cuma setitik tidak ikut dibuang
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const d = smooth(0.002, 0.02, naik(dekat, x, y)); o[i] = Math.max(smooth(0.3, 0.7, utuh[i]) * (1 - smooth(0.4, 0.7, naik(buang, x, y))), d && naik(pudar, x, y) * d); }
    return o;
  }

  // Terang tiap titik area dari foto yang sudah diubah
  function light(src, w, h) {
    const d = Engine.fit(src, 512).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    return Mesin.lab(d).L;
  }

  // Peta dikecilkan jadi petak (sisi terpanjangnya sisi), dan dibaca lagi dengan halus di ukuran asalnya
  function petak(w, h, sisi) {
    const k = Math.min(1, sisi / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), n = W * H;
    return {
      W, H, n,
      kecil: s => { const o = new Float32Array(n), t = new Float32Array(n); for (let y = 0, i = 0; y < h; y++) { const v = Math.min(H - 1, y * H / h | 0) * W; for (let x = 0; x < w; x++, i++) { const j = v + Math.min(W - 1, x * W / w | 0); o[j] += s[i]; t[j]++; } } return o.map((x, i) => x / t[i]); },
      naik: (m, x, y) => { const u = clamp((x + 0.5) * W / w - 0.5, 0, W - 1), v = clamp((y + 0.5) * H / h - 0.5, 0, H - 1), x0 = Math.min(W - 2, u | 0), y0 = Math.min(H - 2, v | 0), fx = u - x0, fy = v - y0, i = y0 * W + x0; return (m[i] * (1 - fx) + m[i + 1] * fx) * (1 - fy) + (m[i + W] * (1 - fx) + m[i + W + 1] * fx) * fy; },
    };
  }

  // Pengenalnya sering keliru di foto potret: lehernya jadi latar padahal wajahnya subjek, lalu tiap bagian diberi terang sendiri dan muncul bercak di kulit.
  // Wajah yang ketemu dijadikan jangkar, lalu subjeknya disebar ke sekitarnya mengikuti warna yang nyambung dan berhenti di tepi benda. Cuma di sekitar badannya.
  function badan(sub, [L, A, B], w, h, faces) {
    const { W, H, n, kecil, naik } = petak(w, h, 160);
    const l = kecil(L), a = kecil(A), b = kecil(B), asal = kecil(sub), kunci = new Float32Array(n), dekat = new Float32Array(n), kulit = new Float32Array(n);
    for (const f of faces) {
      const isi = [[], [], []], d = (i, fn) => fn(((i % W + 0.5) / W - f.x) / f.rx, (((i / W | 0) + 0.5) / H - f.y) / f.ry);
      for (let i = 0; i < n; i++) d(i, (x, y) => { if (x * x + y * y < 0.3) { isi[0].push(l[i]); isi[1].push(a[i]); isi[2].push(b[i]); } });
      if (!isi[0].length) continue;
      const [ml, ma, mb] = isi.map(s => s.sort((p, q) => p - q)[s.length >> 1]);
      const luar = [];
      for (let i = 0; i < n; i += 3) d(i, (x, y) => { const r = hypot(x, y); if (r > 1 && r < 2.2 && asal[i] < 0.1) luar.push(i); });
      for (let i = 0; i < n; i++) d(i, (x, y) => {
        const luas = (1 - smooth(3, 4.4, Math.abs(x))) * (1 - smooth(1.5, 2.4, -y)) * (1 - smooth(6, 9, y));
        const wajah = (1 - smooth(0.018, 0.04, hypot(a[i] - ma, b[i] - mb))) * (1 - smooth(0.16, 0.32, Math.abs(l[i] - ml))); // sewarna kulitnya
        let inti = 1 - smooth(0.55, 0.95, hypot(x, y));
        // Wajah yang menoleh tidak mengisi penuh ovalnya: yang sewarna latar di sekelilingnya jangan ikut dijadikan jangkar
        if (inti && asal[i] < 0.5 && luar.length) inti *= 1 - smooth(0.03, 0.15, luar.filter(j => hypot(a[j] - a[i], b[j] - b[i]) < 0.03 && Math.abs(l[j] - l[i]) < 0.1).length / luar.length) * (1 - wajah);
        kunci[i] = Math.max(kunci[i], inti);
        dekat[i] = Math.max(dekat[i], luas);
        kulit[i] = Math.max(kulit[i], luas * wajah);
      });
    }
    const s = Mesin.spread([l, a, b, asal, kunci, dekat, kulit], W, H);
    const o = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const k = naik(dekat, x, y); o[i] = k ? sub[i] + (naik(s, x, y) - sub[i]) * k : sub[i]; }
    return o;
  }

  // Tebakan pengenalnya kasar, jadi di pinggir benda areanya bocor: latar di sebelah dagu ikut diterangi seperti wajahnya dan jadi putih.
  // Titik di sekitar batas ikut titik-titik di sekitarnya yang warnanya paling mirip. Yang warnanya ada di badan dan juga di latar tetap ikut tebakan awal.
  function rapi(m, [L, A, B], w, h) {
    const id = Object.keys(m), orang = id.indexOf('subjek'), n = w * h, s = Math.max(w, h) / 512, tepi = new Float32Array(n), di = [];
    for (const k of id) { const o = box(m[k], w, h, Math.max(2, Math.round(9 * s))); for (let i = 0; i < n; i++) tepi[i] = Math.max(tepi[i], Math.min(o[i], 1 - o[i])); }
    for (let i = 0; i < n; i++) { if (tepi[i] > 0.02) di.push(i); tepi[i] = 1.05 - Math.min(1, tepi[i] * 2); }
    const U = [], V = []; [3, 6, 11, 18, 27].forEach((r, j) => { for (let i = 0; i < 8; i++) { U.push(Math.round(r * s * Math.cos(i * 0.785 + j * 0.39))); V.push(Math.round(r * s * Math.sin(i * 0.785 + j * 0.39))); } });
    Mesin.tidy(id.map(k => m[k]), [L, A, B], tepi, di, [...U, ...V], w, h, orang, 3);
  }

  // Tiap gumpalan yang nyambung di m (di atas 0,4) dinilai: rata-rata isinya di peta lain, dan titik mana saja yang ada di dalamnya. Yang lolos dibiarkan, sisanya dinolkan
  function gumpal(m, isi, lolos, w, h) {
    const o = new Float32Array(w * h), sudah = new Int32Array(w * h), antre = new Int32Array(w * h);
    for (let a = 0; a < o.length; a++) {
      if (sudah[a] || m[a] < 0.4) continue;
      let q = 0, z = 0, s = 0; antre[z++] = a; sudah[a] = a + 1;
      while (q < z) {
        const i = antre[q++], x = i % w; s += isi[i];
        for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < o.length && !sudah[j] && m[j] >= 0.4) { sudah[j] = a + 1; antre[z++] = j; }
      }
      if (lolos(s / z, i => sudah[i] === a + 1)) for (let k = 0; k < z; k++) o[antre[k]] = m[antre[k]];
    }
    return o;
  }

  // Kembali { w, h, L, list: [{ id, mask 0..255 }] }. faces = wajah yang ketemu (Scan.face), boleh kosong
  async function read(src, faces) {
    const c = Engine.fit(src, 512), w = c.width, h = c.height, n = w * h;
    // Pemotongnya jalan bareng pengenalnya kalau jalurnya ada dua. Kalau ternyata tidak perlu, hasilnya dibuang
    const biru = Water.maybe(src), duluan = !biru && Saraf.DUA && Orang.kira(src, w, h); if (duluan) duluan.catch(() => {});
    const { p, w: pw, h: ph, n: pn } = await guess(src), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const { L, A, B } = Mesin.lab(d);
    const share = m => { let s = 0; for (let i = 0; i < n; i++) s += m[i]; return s / n; };
    // Beberapa daftar = peluang daftar yang paling mungkin
    const area = (...daftar) => {
      const s = new Float32Array(pw * ph);
      for (let i = 0; i < s.length; i++) for (const list of daftar) { let t = 0; for (const k of list) t += p[i * pn + k]; if (t > s[i]) s[i] = t; }
      return Mesin.stretch(s, pw, ph, w, h);
    };
    const laju = share(area(LAJU));
    const m = Object.fromEntries(Object.entries(CLASS).map(([k, l]) => [k, area(l)]));
    // Pengenalnya sering cuma menangkap sebagian (kepala kucing tertinggal, baju bermotif bolong) atau bocor ke daun dan lantai di sebelahnya. Bentuk utuhnya diambil dari pemotong (orang.js)
    const benda = share(m.subjek) < 0.012 ? CLASS.benda : [], kira = area([...CLASS.subjek, 132, ...benda]), semua = area([...CLASS.subjek, 132, ...CLASS.benda]);
    // Di bawah air tidak dipakai: penjernih airnya disetel dengan peta yang pinggirnya lembut. Dengan potongan yang tegas, badannya berkabut dan bergaris
    const menyelam = biru && Water.under({ list: Object.entries(m).map(([id, x]) => ({ id, mask: x.map(v => v * 255) })) }, src);
    let bentuk = null; // potongan yang dipakai
    if (!menyelam && share(semua.map(x => x > 0.3 ? 1 : 0)) > 0.002) try {
      const potong = await (duluan || Orang.kira(src, w, h)), titik = f => clamp(Math.round(f.y * h), 0, h - 1) * w + clamp(Math.round(f.x * w), 0, w - 1);
      // Atap dan batu yang ikut terpotong tapi tidak dikenali sebagai apa-apa dibuang. Yang ada wajahnya pasti orang atau hewan
      const utuh = potong && gumpal(potong, semua, (v, di) => v > 0.06 || (faces ?? []).some(f => di(titik(f))), w, h), luas = utuh ? share(utuh) : 1, kena = utuh ? share(semua.map((x, i) => x * utuh[i])) : 0;
      // Potongan yang hampir sepenuh foto cuma dipercaya kalau isinya memang dikenali (muka dari dekat). Ada wajah yang tidak ikut terpotong = pemotongnya melewatkan orang, jadi tidak dipakai
      if (luas < (kena > luas * 0.2 ? 0.92 : 0.75) && kena > Math.min(share(semua), luas) * 0.3 && (faces ?? []).every(f => utuh[titik(f)] > 0.5)) {
        bentuk = potong;
        const badannya = tertinggal(area([13], [127], benda, faces?.length ? [] : [67, 132]), kira, semua, utuh, [L, A, B], w, h, faces);
        for (let i = 0; i < n; i++) {
          const s = badannya[i], sisa = (1 - s) / Math.max(1 - m.subjek[i], 0.02);
          if (sisa < 1) for (const k in m) m[k][i] *= sisa;
          m.subjek[i] = s;
        }
      }
    } catch (e) { console.warn('Pemotong tidak tersedia, bentuknya kira-kira saja', e); }
    // Tiga langkah di bawah cuma boleh menambah subjek di tempat yang ikut terpotong, walau tipis (rambut, bahu). Kalau tidak, celah di antara tangan dan muka ikut terisi
    const boleh = i => bentuk ? smooth(0.1, 0.4, bentuk[i]) : 1;
    if (faces?.length) {
      const sebar = badan(m.subjek, [L, A, B], w, h, faces), s = bentuk ? sebar.map((x, i) => Math.max(m.subjek[i], x * boleh(i))) : sebar;
      // Lubang yang terkurung di dalam muka (bayangan di bawah hidung) pasti muka juga
      const muka = s.map((_, i) => +faces.some(f => hypot(((i % w + 0.5) / w - f.x) / f.rx, (((i / w | 0) + 0.5) / h - f.y) / f.ry) < 1)), lubang = gumpal(s.map(x => 1 - x), muka, v => v > 0.9, w, h);
      for (let i = 0; i < n; i++) { const t = Math.min(1, s[i] + lubang[i] * boleh(i)), sisa = (1 - t) / Math.max(1 - m.subjek[i], 0.02); if (sisa < 1) for (const k in m) m[k][i] *= sisa; m.subjek[i] = t; }
    }
    const add = (a, b) => { for (let i = 0; i < n; i++) a[i] = Math.min(1, a[i] + b[i]); };
    if (share(m.subjek) < 0.012) {
      add(m.subjek, m.benda);
      // Bunga kecil di antara daun: terang dan bukan hijau. Pohon tidak dihitung, celahnya sering langit.
      const low = area([10, 18, 30]);
      let s = 0, l = 0;
      for (let i = 0; i < n; i++) { s += low[i]; l += low[i] * L[i]; }
      const f = new Float32Array(n);
      if (s > n * 0.05) for (let i = 0; i < n; i++) { const hue = Math.atan2(B[i], A[i]); f[i] = low[i] * smooth(0.16, 0.28, L[i] - l / s) * (hue > 1.75 && hue < 2.8 && hypot(A[i], B[i]) > 0.035 ? 0 : 1); }
      const near = box(box(f, w, h, 3), w, h, 3).map(x => smooth(0.12, 0.4, x)), k = share(near);
      if (k > 0.002 && k < 0.12) { add(m.subjek, near); for (let i = 0; i < n; i++) m.tanaman[i] *= 1 - near[i]; }
    }
    delete m.benda;
    for (const k in m) if (share(m[k]) < 0.012 && !(k === 'subjek' && share(m[k]) > 0.002)) delete m[k];
    // Peluang diperjelas supaya bagian yang ragu tidak setengah-setengah
    m.latar = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (const k in m) if (k !== 'latar') s += m[k][i];
      const rest = Math.max(0, 1 - s), t = Object.keys(m).reduce((q, k) => q + (k === 'latar' ? rest : m[k][i]) ** 3, 1e-6);
      for (const k in m) m[k][i] = (k === 'latar' ? rest : m[k][i]) ** 3 / t;
    }
    const dulu = bentuk && m.subjek?.slice();
    rapi(m, [L, A, B], w, h);
    if (dulu) for (let i = 0; i < n; i++) { const lebih = m.subjek[i] - Math.max(dulu[i], boleh(i)); if (lebih > 0) { m.subjek[i] -= lebih; m.latar[i] += lebih; } }
    // Sisa yang terlalu kecil jadi bagian sendiri ikut bagian di sekitarnya, supaya tidak ada noda yang tidak teredit
    if (share(m.latar) < 0.03) {
      const rest = m.latar; delete m.latar;
      const near = Object.keys(m).map(k => [m[k], box(m[k], w, h, Math.round(Math.max(w, h) / 12)).map((x, i) => k === 'subjek' ? x * (boleh(i) || 1e-3) : x)]);
      for (let i = 0; i < n; i++) { const all = near.reduce((t, x) => t + x[1][i], 1e-6); for (const [mask, x] of near) mask[i] += rest[i] * x[i] / all; }
    }

    const soft = box(L, w, h, Math.round(Math.max(w, h) / 40));
    if (m.langit) { // cahaya hangat di dekat cakrawala atau matahari
      const r = Math.round(Math.max(w, h) / 24), la = box(L, w, h, r), a = box(A, w, h, r), b = box(B, w, h, r), sky = box(m.langit, w, h, r);
      let top = h, low = 0, best = [-1, 0];
      for (let i = 0; i < n; i++) if (sky[i] > 0.6) { const y = i / w | 0; top = Math.min(top, y); low = Math.max(low, y); }
      for (let i = 0; i < n; i++) if (sky[i] > 0.6) { const y = i / w | 0, v = la[i] + 1.5 * b[i] + a[i] + 0.25 * (y - top) / (low - top + 1); if (v > best[0]) best = [v, i]; }
      const at = best[1], x0 = at % w, y0 = at / w | 0;
      if (best[0] > 0 && la[at] > 0.5 && a[at] > 0.004 && b[at] > 0 && (b[at] > 0.018 || a[at] > 0.012)) {
        const R = Math.max(w, h);
        m.cahaya = new Float32Array(n);
        for (let i = 0; i < n; i++) { const dx = (i % w - x0) / (0.42 * R), dy = ((i / w | 0) - y0) / (0.2 * R); m.cahaya[i] = Math.exp(-1.6 * (dx * dx + dy * dy)) * Math.min(1, m.langit[i] + 0.7 * (m.air?.[i] ?? 0) + 0.25); }
      }
    }
    const s = m.subjek ? share(m.subjek) : 0;
    if (s > 0.012 && s < 0.45) { // benda terang di pinggir foto yang merebut perhatian
      const wide = box(m.subjek, w, h, Math.round(Math.max(w, h) / 14)), mid = Float32Array.from(L).sort()[n >> 1], e = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i % w / w, y = (i / w | 0) / h, side = Math.min(x, 1 - x, (1 - y) * h / w);
        e[i] = (1 - smooth(0.04, 0.2, side)) * (1 - (m.langit?.[i] ?? 0)) * (1 - smooth(0.02, 0.25, wide[i])) * smooth(mid, mid + 0.18, soft[i]);
      }
      if (share(e) > 0.012) m.pinggir = e;
    }
    const isi = ISI.map(list => { let t = 0; for (let i = 0; i < pw * ph; i++) for (const k of list) t += p[i * pn + k]; return t / (pw * ph); });
    return { w, h, L, laju, isi, ch: [L, A, B], list: IDS.filter(k => m[k]).map(id => ({ id, mask: Uint8Array.from(m[id], x => x * 255 + 0.5) })) };
  }

  // Peta satu angka per titik, dilihat dari potongan f (0..1) dan dihaluskan ke W x H
  function petik(map, w, h, f, W, H) {
    const out = new map.constructor(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = clamp((f.x + f.w * (i + 0.5) / W) * w - 0.5, 0, w - 1), v = clamp((f.y + f.h * (j + 0.5) / H) * h - 0.5, 0, h - 1), x = Math.min(w - 2, u | 0), y = Math.min(h - 2, v | 0), a = u - x, b = v - y, o = y * w + x;
      out[j * W + i] = Math.round((map[o] * (1 - a) + map[o + 1] * a) * (1 - b) + (map[o + w] * (1 - a) + map[o + w + 1] * a) * b);
    }
    return out;
  }
  // Bagian foto untuk potongannya (Zoom tajam). Isinya tidak dikenali ulang: dari potongannya saja, baju dari dekat bisa dikira latar
  function potong(area, src, f) {
    const c = Engine.fit(src, 512), w = c.width, h = c.height, { L, A, B } = Mesin.lab(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data);
    const jarak = (area.jarak ?? 1) * Math.max(f.w * area.w, f.h * area.h) / Math.max(area.w, area.h); // dibanding foto asalnya, supaya jangkauan sinarnya tidak ikut mengecil
    return { w, h, L, jarak, laju: area.laju, ch: [L, A, B], list: area.list.map(({ id, mask }) => ({ id, mask: petik(mask, area.w, area.h, f, w, h) })).filter(({ mask }) => mask.reduce((t, v) => t + v, 0) > 0.002 * 255 * w * h) };
  }

  // Mask berbentuk: lingkaran, garis, atau rentang terang. Dicetak jadi lukisan biasa (part.paint), jadi yang sudah mengenal kuas otomatis mengenalnya: layar, hasil simpan, dan Zoom tajam.
  // x, y = titik tengahnya 0..1. rx, ry = jari-jari dibanding sisi terpanjang foto, untuk garis rx = lebar peralihannya. putar dalam radian, lembut 0..1.
  // kena = cuma di subjek, atau cuma di latarnya. Dibalik dulu baru dibatasi: luar lingkaran di latar = suasananya digelapkan, orangnya tidak ikut
  const BENTUK = { lingkaran: 'Radial', garis: 'Linear', terang: 'Luminance' };
  function cetak({ w, h, L, list }, { j, x, y, rx, ry, putar = 0, lembut, dari, sampai, balik, kena }) {
    const S = Math.max(w, h), c = Math.cos(putar) / S, s = Math.sin(putar) / S, orang = kena && list.find(o => o.id === 'subjek')?.mask, out = new Int8Array(w * h);
    for (let i = 0; i < out.length; i++) {
      const a = i % w + 0.5 - x * w, b = (i / w | 0) + 0.5 - y * h, u = a * c + b * s;
      let m = j === 'terang' ? smooth(dari - lembut, dari, L[i]) * (1 - smooth(sampai, sampai + lembut, L[i])) : j === 'garis' ? 1 - smooth(-rx, rx, u) : 1 - smooth(1 - lembut, 1, hypot(u / rx, (b * c - a * s) / ry));
      if (balik) m = 1 - m;
      if (orang) { const o = smooth(0.25, 0.75, orang[i] / 255); m *= kena === 'subjek' ? o : 1 - o; }
      out[i] = Math.round(m * 127);
    }
    return out;
  }

  // Lapisan siap pakai untuk shader: tiap 4 bagian jadi sepasang [a, b]. Hanya disimpan untuk foto yang sedang dibuka.
  // part[id].paint = lukisan kuas -127..127 per titik di atas area otomatis. fresh = bagian yang sedang dilukis.
  // Dua yang terakhir dipakai, biasanya foto di layar dan salinan kecilnya untuk dicoba-coba. Dikenali dari isinya, bukan objeknya, jadi salinan yang isinya sama tidak dihitung lagi
  let recent = [];
  function layers(area, part = {}, fresh) {
    const { w, h, L, list } = area;
    const open = recent.find(o => o.L === L && o.list === list) ?? { L, list, g: guide(L, w, h), px: [], done: {}, stamp: 0, touched: null };
    recent = [open, ...recent.filter(o => o !== open)].slice(0, 2);
    const was = open.stamp;
    for (const [i, id] of IDS.entries()) {
      const paint = part[id]?.paint, own = area.list.find(x => x.id === id)?.mask, key = paint ?? own;
      if (open.done[id] === key && id !== fresh) continue;
      const at = i >> 2, m = new Float32Array(w * h);
      for (let k = 0; k < m.length; k++) m[k] = clamp((own?.[k] ?? 0) / 255 + (paint?.[k] ?? 0) / 127, 0, 1);
      const b = part[id]?.bentuk, polos = b && b.j !== 'terang' && !b.kena; // lingkaran dan garis tidak punya tepi benda, jadi tidak ditempelkan ke mana-mana
      (polos ? [new Float32Array(m.length), m] : snap(open.g, m)).forEach((v, k) => { const o = open.px[at * 2 + k] ??= new Float32Array(w * h * 4); for (let j = 0, c = i % 4; j < v.length; j++, c += 4) o[c] = v[j]; });
      open.done[id] = key;
      open.touched = open.stamp === was ? at : null;
      open.stamp = was + 1;
    }
    return open;
  }
  function dab(paint, w, h, x, y, r, way) {
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(h - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(w - 1, x + r); i++) {
      const k = 127 * (1 - smooth(0.65, 1, hypot(i - x, j - y) / r)), o = j * w + i;
      paint[o] = way > 0 ? Math.max(paint[o], k) : Math.min(paint[o], -k);
    }
  }

  return { KIND, IDS, BENTUK, cetak, read, petik, potong, layers, dab, box, guide, snap, light };
})();

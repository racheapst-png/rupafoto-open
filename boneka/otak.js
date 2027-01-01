// Otak sendinya: melihat tanah, orang, dan cahaya di fotonya, mencoba beberapa gerakan, menilai sendiri hasilnya, lalu memakai yang paling pas.
// Yang dipakai selalu yang badannya tidak melar. Tidak ada yang pantas = dibiarkan persis fotonya.
const Otak = (() => {
  const D = Math.PI / 180, jepit = (v, a, b) => Math.min(b, Math.max(a, v)), MELAR = .2;
  // Tulang yang sudah ditandai (tulang.json) dipasang ke mesinnya. k: leher, kepala, moncong; p: bahu dan pinggul; d dan b: kaki depan dan belakang. ekor: ujung ekor yang ditemukan mesinnya sendiri
  function pasang(b, t) {
    if (!t) return; const T = v => [v[0] / 1000 * b.W, v[1] / 1000 * b.H], kaki = [...(t.d ?? []).map(r => ['kaki depan', r]), ...(t.b ?? []).map(r => ['kaki belakang', r])]; if (!t.k && !t.p && kaki.length < 2) return;
    const ekor = b.ujung.ekor?.[0], buntut = ekor != null ? b.ruas(ekor).map(i => b.sendi()[i]) : null, [bahu, pinggul] = t.p?.map(T) ?? [], pusat = bahu ? [(bahu[0] + pinggul[0]) / 2, (bahu[1] + pinggul[1]) / 2] : [b.W / 2, b.H * .5];
    const s = [[...pusat, -1]], u = {}, untai = (titik, induk) => { for (const p of titik) { s.push([...p, induk]); induk = s.length - 1; } return induk; }, B = bahu ? untai([bahu], 0) : 0, P = bahu ? untai([pinggul], 0) : 0;
    if (t.k) u.kepala = [untai(t.k.map(T), B)]; for (const [n, r] of kaki) (u[n] ??= []).push(untai(r.map(T), n === 'kaki depan' ? B : P));
    if (buntut?.length && !s.some(([x, y], i) => i && Math.hypot(x - buntut.at(-1)[0], y - buntut.at(-1)[1]) < Math.max(b.W, b.H) * .12)) u.ekor = [untai(buntut, P)];
    b.rangka(s); b.ujung = u; b.badan = bahu ? [B, P] : [0];
  }
  // o: { b, macam: 'kaki' | 'roda' | 'kaku' | 'batang' | 'ikan' | 'terbang', pose, muka, tapak: titik yang menyentuh tanah di gambarnya, keFoto(p), keGambar(p): bolak-balik ke piksel fotonya, sumbu }
  // f: { lereng(kiri, kanan, y): { miring, yakin, cekung(x, y) } dalam piksel foto, mata: yang dilihat, terang: -1 cahaya dari kiri .. 1 dari kanan, r: acak }
  // Kembali { putar, kata: [alasannya] }. Jaringnya sudah digerakkan di tempat
  function pikir(o, f) {
    const { b } = o, kata = []; let putar = 0; const awal = b.simpan(), berdiri = o.macam === 'kaki' && !/tidur|lari|terbang/.test(o.pose), T = o.tapak.map(p => ({ p, f: o.keFoto(p) }));
    // 1. Tanahnya: semiring apa di bawah bendanya, dan di mana tiap kakinya harus menginjak
    const xs = T.map(t => t.f[0]), ys = T.map(t => t.f[1]), L = T.length && !/ikan|terbang/.test(o.macam) ? f.lereng(Math.min(...xs), Math.max(...xs), Math.max(...ys)) : null, curam = L ? Math.atan(L.miring) : 0, wajar = jepit((40 * D - Math.abs(curam)) / (15 * D), 0, 1) /* securam tebing: salah baca, jangan diikuti */, sudut = L ? jepit(curam * L.yakin * wajar, -16 * D, 16 * D) : 0;
    const alas = T.reduce((a, t) => t.f[1] > a.f[1] ? t : a, T[0]);
    if (berdiri && b.badan /* naga dan sejenisnya tidak ditandai tulangnya */ && L && T.length > 1) {
      // Hewan di lereng: badannya mengikuti lerengnya, kakinya tetap tegak, dan tiap telapak mencari tanahnya sendiri
      const tinggi = Math.abs(o.keFoto([0, b.H])[1] - o.keFoto([0, 0])[1]), m = Math.tan(sudut), turun = x => m * (x - alas.f[0]), geser = T.map(t => { const c = t === alas ? 0 : jepit(L.cekung(...t.f) * L.yakin * wajar, -.06 * tinggi, .06 * tinggi); return turun(t.f[0]) + c; });
      const lebih = Math.max(...geser.map(Math.abs)) / tinggi; if (lebih > .008) for (const k of [1, .75, .5, .3]) {
        b.pulang(awal); const pegang = T.map((t, i) => [t.p, o.keGambar([t.f[0], t.f[1] + geser[i] * k])]); for (const i of [...b.badan, ...(b.ujung.kepala ?? []).flatMap(b.ruas)]) { const p = b.asal(i), q = o.keFoto(p); pegang.push([p, o.keGambar([q[0], q[1] + turun(q[0]) * k])]); }
        b.pegang(pegang); if (b.regang() < MELAR) { if (lebih * k > .02) kata.push(Math.abs(sudut * k) > 2.5 * D ? 'kakinya ngikutin tanah yang miring' : 'kakinya nyesuaiin tanah'); break; } b.pulang(awal);
      }
    } else if (L && o.macam !== 'batang' && Math.abs(sudut) > 1 * D) { putar = o.macam === 'roda' ? sudut : o.hidup ? jepit(sudut * .4, -3 * D, 3 * D) /* hewan yang kakinya tidak terbaca: yang hidup selalu menyeimbangkan badannya */ : jepit(b.H > b.W * 1.4 ? sudut * .35 : sudut, -8 * D, 8 * D); if (Math.abs(putar) > 2.5 * D) kata.push(o.macam === 'roda' ? 'rodanya ngikutin miringnya jalan' : 'miringnya ngikutin tanah'); }
    // 2. Kepalanya: menoleh ke orangnya, sejauh yang masih wajar buat leher dan arah hadapnya
    const K = b.ujung.kepala?.[0], ruas = K != null && b.ruas(K); if (ruas && f.mata && !/makan|tidur|belakang/.test(o.pose)) {
      const s = b.sendi(), leher = s[ruas[0]], mata = o.keGambar(f.mata), kini = b.simpan(), samping = o.muka && /^(|samping|lari|berdiri|duduk|serong)$/.test(o.pose), searah = (mata[0] - leher[0]) * o.muka > 0; let d = 0;
      if (samping && searah) { const naik = Math.atan2(leher[1] - mata[1], Math.abs(mata[0] - leher[0]) + b.H * .3) / D; d = jepit(naik * .45, -14, 14); } // dari samping: mendongak atau menunduk
      else if (!samping && !o.muka) d = jepit((mata[0] - leher[0]) / b.H * 6, -6, 6); // dari depan: kepalanya miring sedikit ke arah orangnya
      if (Math.abs(d) > 2) for (const k of [1, .6, .35]) { b.pulang(kini); samping ? b.angkat(K, d * k) : b.tekuk(K, d * k); if (b.regang() < MELAR) { if (Math.abs(d * k) > 4) kata.push(samping ? d > 0 ? 'kepalanya ndongak ke orangnya' : 'kepalanya nunduk ke orangnya' : 'kepalanya miring ke orangnya'); break; } b.pulang(kini); }
    }
    if (o.makhluk) for (const [n, a, z] of [['ekor', -30, 34], ['sayap', -20, 12]]) { const kini = b.simpan(); for (const u of b.ujung[n] ?? []) b.angkat(u, a + (z - a) * f.r()); if (b.regang() > MELAR * 1.6) b.pulang(kini); }
    // 3. Yang tidak berkaki: batangnya condong ke cahaya, ikannya meliuk, yang terbang agak miring
    if (o.macam === 'batang' && f.terang && o.sumbu) { const [p, q] = [o.sumbu(.12), o.sumbu(1)], kini = b.simpan(), d = jepit(f.terang * 14, -9, 9) * (o.balik ?? 1); if (Math.abs(d) > 1.5) { b.lengkung(p, q, d); if (b.regang() > MELAR) b.pulang(kini); else kata.push('batangnya condong ke cahaya'); } }
    if (o.macam === 'ikan' && o.sumbu) { b.lengkung(o.sumbu(.5), o.sumbu(0), (f.r() < .5 ? -1 : 1) * (8 + f.r() * 9)); kata.push('badannya meliuk'); }
    if (o.macam === 'terbang') putar = (f.r() - .5) * 14 * D;
    return { putar, kata, sudut };
  }
  // Sendi topi: pinggiran kiri dan kanan, dan puncaknya. a: gambar kecilnya n x n
  const penuh = (a, n) => (i, j) => a[(j * n + i) * 4 + 3] > 128;
  function topi(b, a, n) {
    const ada = penuh(a, n), T = (i, j) => [(i + .5) / n * b.W, (j + .5) / n * b.H]; let l, r, p; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (ada(i, j)) { l ??= [i, j]; r = [i, j]; if (!p || j < p[1]) p = [i, j]; }
    if (!l) return; const L = T(...l), R = T(...r), y = (L[1] + R[1]) / 2, antara = (q, f) => [b.W / 2 + (q[0] - b.W / 2) * f, y + (q[1] - y) * f]; b.rangka([[b.W / 2, y, -1], [...antara(L, .55), 0], [...L, 1], [...antara(R, .55), 0], [...R, 3], ...[T(...p)].map(q => [b.W / 2 + (q[0] - b.W / 2) * .3, q[1] + b.H * .04, 0])]); b.ujung = { pinggiran: [2, 4], puncak: [5] };
  }
  // Topinya dipas-kan ke kepala yang memakainya. f: { di(X, Y): titik itu orangnya, keFoto, keGambar, telinga }. Kembali sejauh apa ditariknya (0..1 dari lebar topinya)
  function kenakan(b, a, n, f) {
    const ada = penuh(a, n), W = b.W, H = b.H, baris = []; for (let j = 0; j < n; j++) { let l = 0, r = n - 1; while (l < n && !ada(l, j)) l++; while (r > l && !ada(r, j)) r--; if (r - l < n * .3) continue; let z = null; for (let i = l; i < r; i++) if (!ada(i, j)) { let e = i; while (e < r && !ada(e, j)) e++; if (!z || e - i > z[1] - z[0]) z = [i, e]; i = e; } if (z && z[1] - z[0] > n * .22) baris.push([j, ...z]); }
    const pegang = []; let jauh = 0; if (baris.length > 2) {
      // Lubangnya: tempat kepala pemakai aslinya. Ujungnya dipindah ke pinggir kepala orang ini
      const [j, l, r] = baris[baris.length * .6 | 0], y = (j + .5) / n * H, tengah = (l + r) / 2 / n * W, geser = z => { const x = (z < 0 ? l : r) / n * W; let u = 0; while (u < W * .6 && f.di(...f.keFoto([tengah + z * u, y]))) u += W * .008; const d = tengah + z * u - x; return u < W * .08 || Math.abs(d) > W * .2 ? 0 : jepit(d, -W * .09, W * .09); };
      for (const [z, i] of [[-1, l], [1, r]]) { const d = geser(z), x = i / n * W, ujung = b.asal(z < 0 ? 2 : 4); jauh = Math.max(jauh, Math.abs(d) / W); pegang.push([[x + z * W * .02, y], d, 0], [ujung, d * .7, 0], [[x, (baris[0][0] - 3) / n * H], d * .5, 0]); }
      pegang.push([[tengah, Math.max(0, baris[0][0] - 4) / n * H], 0, 0], [b.asal(5), 0, 0]);
    }
    // Yang tidak berpinggiran (kupluk) berhenti di telinga kiri dan kanannya, tidak jatuh ke pipi
    const bawah = [[0, n / 3], [n * 2 / 3, n]].map(([p, q]) => { let t = null; for (let i = p | 0; i < q; i++) for (let j = n - 1; j > n / 2; j--) if (ada(i, j)) { if (!t || j > t[1]) t = [i, j]; break; } return t && [(t[0] + .5) / n * W, (t[1] + .5) / n * H]; });
    if (W < H * 1.25 && bawah[0] && bawah[1]) { pegang.length = 0; const T = f.telinga.map(f.keGambar).sort((p, q) => p[0] - q[0]); pegang.push([[W / 2, H * .12], 0, 0], [[W * .12, H * .4], 0, 0], [[W * .88, H * .4], 0, 0]); bawah.forEach((p, i) => { const naik = jepit(T[i][1] + H * .02 - p[1], -H * .3, H * .12), dalam = jepit(T[i][0] + (i ? 1 : -1) * W * .03 - p[0], -W * .12, W * .12); jauh = Math.max(jauh, Math.abs(naik) / H); pegang.push([p, dalam, naik]); }); }
    if (jauh < .01) return 0; const kini = b.simpan(); for (const k of [1, .7, .45, .25]) { b.pulang(kini); b.pegang(pegang.map(([p, x, y]) => [p, [p[0] + x * k, p[1] + y * k]])); if (b.regang() < MELAR * 1.3) return jauh * k; } b.pulang(kini); return 0;
  }
  return { pasang, pikir, topi, kenakan };
})();

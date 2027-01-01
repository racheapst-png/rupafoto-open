// RupaMind: mengedit foto sendiri, atau menuruti yang diketik orangnya. Diambil dari gudang waktu halamannya pertama dibuka, jadi halaman awal tidak ikut berat.
// Yang diubah cuma setelan biasa (filter, geseran, Color mixer, mask), jadi semuanya masih bisa diatur sendiri sesudahnya. Tiap langkah ditulis dan bisa dimatikan satu-satu.
// Semua yang dipakai dari webnya lewat A: di hasil rakitan nama seperti Selera sudah diganti. Tulisannya dibaca Perintah (perintah.js) di perangkat. Yang dikirim cuma kalau sakelar Bantu RupaMind belajar nyala, lihat titip().
window.Pintar = A => {
  const jepit = (x, a, b) => Math.min(b, Math.max(a, x)), rata = a => a.reduce((t, x) => t + x, 0) / (a.length || 1);

  // Suasana yang diminta: filter yang boleh dicoba. Yang dipakai dipilih dengan mencobanya di fotonya
  const SUASANA = Object.fromEntries(Object.entries({
    senja: 'emas jingga kelapa ilalang rel senjakota persik', golden: 'ombak madu peri rindang dongeng kabutemas lautemas siang sepeda antara', jadul: 'vintage kenangan vfilm lawas memori piknik tanah sepia cemara',
    film: 'torii zaitun giok pulang pekat gerimis nelayan pesisir bromo samudra', sinema: 'sinema kalem london celah lerengemas sungai teduh sawah', moody: 'malamtoska malambiru bara belantara lumut fajar daunemas hujan',
    horor: 'belantara malamtoska hujan sungai neonmerah', mendung: 'lampu hujan pesisirkabut gerimis fajar', salju: 'fjord puncak putih misty', gugur: 'gugur daunemas sandya karat dongeng cermin', semi: 'lembut persik merahmuda taman pudar',
    tropis: 'toska merbabu awanbiru siang bukit', segar: 'taman merbabu embun awanbiru mimpi puncak', natural: '', bersih: 'putih lembut mimpi taman awanbiru', pastel: 'pudar persik lembut dermaga merahmuda krem',
    mimpi: 'glow lembah misty kabutemas lembut', romantis: 'persik dermaga madu rel kabutemas lembut', kopi: 'kafe melaka tanah sandya', neon: 'neon neonbiru neonmerah malamtoska kedai', malam: 'malambiru malamtoska sepeda fajar',
    hutan: 'lumut rimba hijaupagi hijaukabut kabutzamrud zaitun', gurun: 'debu tanah sandya ombak lorong', laut: 'teduh toska bromo puncak dalam karang samudra', mewah: 'pasar cermin sandya kalem lorong', ceria: 'embun bukit taman kelapa neon merbabu', bw: 'batu mono', estetik: 'zaitun pudar krem lembut kafe kalem pulang persik torii',
  }).map(([k, v]) => [k, v.split(' ').filter(Boolean)]));
  const SEBUT = { estetik: 'tampilan aesthetic', senja: 'suasana senja', golden: 'cahaya emas', jadul: 'gaya jadul', film: 'rasa kamera film', sinema: 'gaya film bioskop', moody: 'suasana moody', horor: 'suasana seram', mendung: 'suasana mendung', salju: 'suasana salju', gugur: 'warna musim gugur', semi: 'warna musim semi', tropis: 'suasana tropis', segar: 'kesan segar', natural: 'tampilan natural', bersih: 'tampilan bersih', pastel: 'warna pastel', mimpi: 'suasana mimpi', romantis: 'suasana romantis', kopi: 'warna kopi', neon: 'warna neon', malam: 'suasana malam', hutan: 'warna hutan', gurun: 'warna gurun', laut: 'warna laut', mewah: 'kesan mewah', ceria: 'warna ceria', bw: 'hitam putih' };
  // Sifat yang diminta: [geseran seluruh foto, geseran satu bagian (0..1: terang, hangat, tint, pekat), geseran lain di bagian itu, sebutannya]
  const SIFAT = {
    'terang+': [{ exposure: 24, shadows: 8 }, [0.2, 0, 0, 0], { shadows: 14 }, 'lebih terang'], 'terang-': [{ exposure: -24, highlights: -10 }, [-0.22, 0, 0, 0], { highlights: -18 }, 'lebih gelap'],
    'kontras+': [{ contrast: 28, black: -6 }, null, { contrast: 30 }, 'kontrasnya naik'], 'kontras-': [{ contrast: -26, shadows: 10 }, null, { contrast: -28 }, 'kontrasnya turun'],
    'hangat+': [{ warmth: 28 }, [0, 0.3, 0, 0.05], null, 'lebih hangat'], 'hangat-': [{ warmth: -28 }, [0, -0.3, 0, 0], null, 'lebih dingin'],
    'pekat+': [{ vibrance: 34, saturation: 10 }, [0, 0, 0, 0.26], null, 'warnanya lebih hidup'], 'pekat-': [{ saturation: -26, vibrance: -10 }, [0, 0, 0, -0.3], null, 'warnanya lebih kalem'],
    tajam: [{ texture: 26, definition: 18 }, null, { texture: 30, definition: 22 }, 'detailnya lebih jelas'], halus: [{ texture: -24, contrast: -8 }, null, { texture: -34 }, 'lebih lembut'],
    matte: [{ contrast: -16, shadows: 20, highlights: -12 }, null, null, 'hitamnya dibuat matte'], 'bayang+': [{ shadows: 36 }, null, { shadows: 40 }, 'bayangannya dibuka'], 'bayang-': [{ shadows: -32 }, null, { shadows: -36 }, 'bayangannya lebih pekat'],
    'sorot-': [{ highlights: -38 }, null, { highlights: -42 }, 'yang silau diredam'], 'sorot+': [{ highlights: 26 }, null, { highlights: 30 }, 'yang terang makin menyala'], 'kabut+': [{ kabut: 38 }, 0, 0, 'kabut tipis'], 'kabut-': [{ dehaze: 32 }, null, { dehaze: 34 }, 'kabutnya dikurangi'], 'glow+': [{ glow: 34 }, 0, 0, 'cahayanya menyebar lembut'], 'sinar+': [{ sinar: 46 }, 0, 0, 'cahayanya datang dari arah matahari'],
    'vignette+': [{ vignette: 38 }, 0, 0, 'pinggirnya digelapkan'], 'vignette-': [{ vignette: -30 }, 0, 0, 'pinggirnya diterangkan'], 'buram+': [{ buram: 46 }, 0, 0, 'latarnya kabur'], 'gerak+': [{ gerak: 45 }, 0, 0, 'latarnya bergerak, subjeknya tetap tajam'],
    'grain+': [{ butiran: 26 }, 0, 0, 'grain film dipasang'], 'grain-': [{ noise: 80 }, 0, 0, 'grain-nya dihapus'], cantik: [{ noda: 80 }, 0, 0, 'jerawat dan bekasnya dihapus'], lalat: [{ noda: 80, lalat: 1 }, 0, 0, 'tahi lalatnya dihapus'], kerut: [{ noda: 80, kerut: 1 }, 0, 0, 'keriputnya disamarkan'],
  };
  const TAKAR = { dikit: 0.5, banget: 1.6 }, takar = a => a.kuat ? TAKAR[a.kuat] ?? jepit(a.kuat / 28, 0.15, 3) : 1;
  // Nama warna di perintah: [urutannya di Color mixer, warna untuk satu bagian (hangat, tint, pekat)]
  const WARNA = { merah: [0, [0.22, 0.2, 0.2]], jingga: [1, [0.34, 0.04, 0.2]], kuning: [2, [0.3, -0.08, 0.12]], hijau: [3, [0, -0.24, 0.16]], toska: [4, [-0.22, -0.14, 0.12]], biru: [5, [-0.32, 0, 0.18]], ungu: [6, [-0.08, 0.28, 0.12]], pink: [7, [0.08, 0.3, 0.14]] };
  const TEMPAT = { langit: ['langit', 'Langit'], orang: ['subjek', 'Orangnya'], wajah: ['subjek', 'Wajahnya'], latar: ['latar', 'Latarnya'], tanaman: ['tanaman', 'Tanamannya'], air: ['air', 'Airnya'], tanah: ['tanah', 'Tanahnya'], bangunan: ['latar', 'Bangunannya'], sekitar: ['latar', 'Sekitarnya'] };
  const huruf = s => s[0].toUpperCase() + s.slice(1), gabung = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' dan ' + l.at(-1);

  /* ---------- langkah ---------- */
  // Satu langkah = { nama, isi, on, oto, adj, kurva, campur, part, gaya, latar }. Yang disimpan selisihnya, jadi mematikannya tidak membuang yang diatur sendiri sesudahnya
  function pasang(p, l, on) {
    const k = on ? 1 : -1;
    if (l.set) for (const n in l.set) { if (on) l.setTadi = { ...l.setTadi, [n]: p.adj[n] }; if (on || p.adj[n] === l.set[n]) p.adj[n] = on ? l.set[n] : l.setTadi[n]; } // gaya glow, arah, kurva: dipasang utuh, bukan selisih
    if (l.rasio) { if (on) { l.frameTadi = p.frame; p.frame = A.potong(p, l.rasio); } else if (p.frame?.r === l.rasio) p.frame = l.frameTadi ?? null; }
    if (on && l.adj?.sinar > 0) A.matahari(p);
    if (l.patok) { // angka yang disebut orangnya menggantikan bawaan filternya
      const [n, v] = l.patok, kunci = [p.gaya.ref, p.gaya.strength];
      if (on) { const b = A.bawaan(p, n); l.dulu = { kunci, b, lebih: p.adj[n] - b }; A.patok(p, n, v); p.adj[n] = v; }
      else { const { kunci: k, b, lebih } = l.dulu, sama = kunci.every((x, i) => x === k[i]), beda = p.adj[n] - v; A.patok(p, n, null, sama ? b : undefined); p.adj[n] = jepit((sama ? b : v) + lebih + beda, A.paling(n), 100); }
    }
    if (l.adj) for (const n in l.adj) if (!l.ikut || !(n in (p.gaya.patok ?? {}))) { // angka yang sudah disebut orangnya tidak ikut naik turun bersama hitungan editornya
      const lama = p.adj[n], baru = jepit(Math.round(lama + k * l.adj[n]), A.paling(n), /^(lalat|kerut)$/.test(n) ? 1 : 100);
      if (on) l.adj[n] = baru - lama; // yang mentok tidak dihitung
      p.adj[n] = baru;
    }
    if (l.kurva !== undefined) { if (on ? !p.adj.kurva : p.adj.kurva === l.kurva) p.adj.kurva = on ? l.kurva : null; }
    if (l.campur) { const c = p.adj.campur ?? Array(24).fill(0), d = c.map((v, i) => jepit(v + k * (l.campur[i] ?? 0), -100, 100)); if (on) l.campur = d.map((v, i) => v - c[i]); p.adj.campur = d.some(Boolean) ? d : null; }
    if (l.grading) { const { i, v } = l.grading, g = p.adj.grading?.slice() ?? Array(9).fill(0), kini = g.slice(i * 3, i * 3 + 3); if (on) l.grading = { i, v, tadi: kini }; if (on || kini.join() === v.join()) { g.splice(i * 3, 3, ...on ? v : l.grading.tadi); p.adj.grading = g.some(Boolean) ? g : null; } }
    if (l.part) for (const [id, isi] of Object.entries(l.part)) {
      if (isi.bentuk) { p.part = { ...p.part, [id]: { ...p.part[id] ?? isi, off: !on } }; continue; } // mask berbentuk punya tempat sendiri: cukup dimatikan
      const kini = p.part[id] ?? {}, x = { ...kini.x }; let v = kini.v;
      for (const n in isi.x) x[n] = jepit((x[n] ?? 0) + k * isi.x[n], -100, 100);
      if (isi.v) { v = A.nilai(p, id).map((a, i) => jepit(a + k * isi.v[i], -1, 1)); if (!on && A.sendiri(p, id).every((a, i) => Math.abs(a - v[i]) < 0.004)) v = undefined; } // balik mengikuti filternya
      p.part = { ...p.part, [id]: { ...kini, v, x } };
    }
    if (l.gaya) { if (!on) l.gaya = p.gaya; A.gaya(p, { ...on ? l.gaya : l.gayaTadi, patok: p.gaya.patok, skin: p.gaya.skin }); } // yang diminta orangnya tidak ikut mundur bersama filternya
    if (l.latar) A.latar(!on);
    if (l.teks) { // tulisan yang digeser atau diganti sendiri sesudahnya tetap ikut: yang dimatikan disimpan seperti terakhir
      const { baru, ganti, x, hapus, tadi } = l.teks, kini = p.teks ?? [], ubah = f => kini.map(t => t.id === ganti ? { ...t, ...f(t) } : t); let isi = kini;
      if (baru) { isi = kini.filter(t => t.id !== baru.id); if (on) isi.push(baru); else l.teks = { baru: kini.find(t => t.id === baru.id) ?? baru }; }
      else if (hapus) { isi = on ? [] : [...hapus, ...kini.filter(t => !hapus.some(h => h.id === t.id))]; if (on) l.teks = { hapus: kini }; }
      else if (on) { const o = kini.find(t => t.id === ganti); l.teks = { ganti, x, tadi: o && Object.fromEntries(Object.keys(x).map(n => [n, o[n]])) }; isi = ubah(() => x); }
      else isi = ubah(t => Object.fromEntries(Object.entries(tadi ?? {}).filter(([n]) => t[n] === x[n])));
      p.teks = isi.length ? isi : undefined;
    }
    l.on = on; p.adj.spot = 1;
  }

  // Filternya diganti, dimatikan, atau dinyalakan lagi, sedangkan semua yang pernah diminta orangnya harus tetap seperti terakhir.
  // Yang per bagian menumpang di pilihan filternya, jadi dilepas dulu lalu dipasang di atas filter yang baru
  async function teguh(p, semua, kerja) {
    const milik = semua.filter(l => l.on && !l.gaya && !l.ikut), bagian = milik.filter(l => Object.values(l.part ?? {}).some(s => !s.bentuk)), tetap = milik.flatMap(l => Object.entries(l.set ?? {})).filter(([n, v]) => p.adj[n] === v);
    for (const l of bagian) pasang(p, l, false);
    await kerja();
    for (const l of bagian) pasang(p, l, true);
    for (const [n, v] of tetap) p.adj[n] = v;
  }

  function lepas(p, l) { // langkahnya dibuang: mask-nya ikut hilang supaya tempatnya bisa dipakai lagi. Hitungan editornya (ikut) dilepas bersama filternya
    if (l.ikut ? !l.on : l.on) pasang(p, l, !!l.ikut);
    p.part = Object.fromEntries(Object.entries(p.part).filter(([id]) => !l.part?.[id]?.bentuk));
  }

  /* ---------- melihat ---------- */
  const porsi = (p, id) => { const m = p.area.list.find(x => x.id === id)?.mask; return m ? rata(m) / 255 : 0; };
  // Terang rata-rata satu bagian di hasil B (peta bagiannya beda ukuran, jadi dicocokkan letaknya). id kosong = seluruh foto
  function terang(p, B, id, muka) {
    const m = id && p.area.list.find(x => x.id === id)?.mask, { w, h } = p.area; let t = 0, n = 0;
    for (let y = 0; y < B.h; y += 2) for (let x = 0; x < B.w; x += 2) {
      const u = (x + 0.5) / B.w, v = (y + 0.5) / B.h, k = muka ? +(Math.hypot((u - muka.x) / muka.rx, (v - muka.y) / muka.ry) < 0.8) : m ? m[(v * h | 0) * w + (u * w | 0)] / 255 : 1;
      t += k * B.L[y * B.w + x]; n += k;
    }
    return n ? t / n : null;
  }
  const muka = p => (p.light.face?.list ?? []).toSorted((a, b) => b.rx - a.rx)[0];
  const periksa = (p, A0, B) => { const r = p.gaya.ref?.own?.redup ?? 0, bad = A.cacat(A0, B, p.area, r).bad; return Object.values(bad).reduce((t, x) => t + Math.min(x, 4), 0) + 3 * Math.max(0, A.paksa(A0, B, r) - 1.1); };

  // Tiap keluarga warna yang pekat di aslinya (A0): sejauh apa berputar dan berapa kali kepekatannya sekarang (B). Enam belas keluarga, supaya kacang polong di mangkuk hijau tetap terlihat sendiri
  function keluarga(A0, B) {
    const K = Array.from({ length: 16 }, () => ({ n: 0, c: 0, z: 0, x: 0, y: 0 })), N = Math.min(A0.L.length, B.L.length);
    for (let i = 0; i < N; i += 3) {
      const a = A0.a[i], b = A0.b[i], c = Math.hypot(a, b); if (c < 0.055) continue;
      const k = K[Math.floor((Math.atan2(b, a) / Math.PI + 1) * 8) & 15], u = B.a[i], v = B.b[i]; k.n += 3 / N; k.c += c; k.z += Math.hypot(u, v); k.x += (a * u + b * v) / c; k.y += (a * v - b * u) / c;
    }
    return K.map(k => ({ n: k.n, putar: k.n ? Math.abs(Math.atan2(k.y, k.x)) : 0, kali: k.n ? k.z / k.c : 1 }));
  }
  // 1 = batasnya: warna bajunya berpindah, jadi ngejreng, jadi pucat, atau langit abu-abu jadi berwarna, padahal tidak diminta
  function ubahBenda(A0, B) {
    let warna = 0; const N = Math.min(A0.L.length, B.L.length); for (let i = 0; i < N; i += 3) if (Math.hypot(A0.a[i], A0.b[i]) < 0.05 && Math.hypot(B.a[i] - A0.a[i], B.b[i] - A0.b[i]) > 0.036) warna += 3 / N;
    return Math.max(warna / 0.15, ...keluarga(A0, B).filter(k => k.n > 0.003).map(k => Math.hypot(k.putar / 0.2, Math.abs(k.kali - 1) / 0.5)));
  }

  /* ---------- memilih filter ---------- */
  // Dicoba kecil-kecil di fotonya. Yang dicari: tidak cacat, bedanya kelihatan tapi tidak menabrak tone aslinya, dan cocok dengan isi fotonya
  async function pilih(p, boleh, lewati, searah) {
    const semua = A.daftar(p), kode = boleh.length ? boleh : semua.map(x => x.filter), cocok = semua.filter(x => kode.includes(x.filter) && (boleh.length || x.group !== 'B&W')), sudah = lewati.map(f => cocok.find(x => x.filter === f)).filter(Boolean), belum = cocok.filter(x => !sudah.includes(x)),
      calon = [...belum.slice(0, boleh.length ? 9 : 16), ...new Set(belum.length ? sudah.slice(-4) : sudah)], // yang sudah dipakai cuma jadi pembanding, atau diputar lagi dari yang paling lama kalau semuanya sudah
      asli = A.rupa(p), hasil = [];
    // Rata-rata warna, terang, kepekatan, dan beda gelap-terangnya
    const nada = r => { const n = r.length / 3; let a = 0, b = 0, l = 0, c = 0, d = 0; for (let i = 0; i < r.length; i += 3) { l += r[i] / n; a += r[i + 1] / n; b += r[i + 2] / n; c += Math.hypot(r[i + 1], r[i + 2]) / n; } for (let i = 0; i < r.length; i += 3) d += (r[i] - l) ** 2 / n; return { a, b, l, c, d: Math.sqrt(d) }; }, A1 = nada(asli);
    // Searah dengan aslinya: warnanya tidak berbelok, foto yang cerah tidak jadi kusam atau rata, dan terangnya tidak jauh berubah
    // Benda yang warnanya kuat tidak jadi pucat (baju, bunga) dan tidak berpindah warna (kacang polong hijau jadi toska). Dihitung per keluarga warna, supaya benda kecil ikut terlihat
    const benda = r => {
      const K = Array.from({ length: 8 }, () => [0, 0, 0]); let t = 0, n = 0;
      for (let i = 0; i < r.length; i += 3) {
        const c = Math.hypot(asli[i + 1], asli[i + 2]), z = Math.hypot(r[i + 1], r[i + 2]); if (c < 0.06) continue;
        const h = Math.atan2(asli[i + 2], asli[i + 1]), k = K[Math.floor((h / Math.PI + 1) * 4) & 7]; k[0]++; k[1] += (asli[i + 1] * r[i + 1] + asli[i + 2] * r[i + 2]) / (c * z + 1e-6); if (c > 0.07) { t += Math.max(0, 0.88 - z / c); n++; }
      }
      return (n > r.length / 100 ? t / n * 7 : 0) + Math.max(0, ...K.filter(k => k[0] > r.length / 500).map(k => Math.acos(jepit(k[1] / k[0], -1, 1)) - 0.28)) * 6;
    };
    const jauh = (B, r) => Math.max(0, Math.hypot(B.a - A1.a, B.b - A1.b) - 0.018) * 55 + (B.a * A1.a + B.b * A1.b < 0 ? 0.6 : 0) + Math.max(0, 0.9 - B.c / (A1.c + 0.01)) * 6 + Math.max(0, B.c / (A1.c + 0.01) - 1.5) * 2 + Math.max(0, 0.95 - B.d / (A1.d + 0.01)) * 6 + benda(r) + Math.max(0, Math.abs(B.l - A1.l) - 0.05) * 14;
    for (const [i, x] of calon.entries()) {
      await A.napas(8);
      const s = A.contoh(p, x), beda = A.beda(asli, s.rupa ?? asli);
      hasil.push({ x, rupa: s.rupa, nilai: s.bad * 1.4 + i * (boleh.length ? 0.12 : 0.14) + (searah ? jauh(nada(s.rupa ?? asli), s.rupa ?? asli) + Math.max(0, beda - 13) * 0.25 : 0) + Math.max(0, 4 - beda) * 0.4 });
    }
    hasil.sort((m, n) => m.nilai - n.nilai);
    // Versi berikutnya: yang belum dipakai dan bedanya jelas dari yang sudah
    const dipakai = hasil.filter(h => lewati.includes(h.x.filter));
    const baru = hasil.filter(h => !lewati.includes(h.x.filter)), beda = baru.filter(h => dipakai.every(d => !d.rupa || !h.rupa || A.beda(d.rupa, h.rupa) > 4)), urut = [...new Set([...beda, ...baru, ...dipakai.sort((m, n) => lewati.lastIndexOf(m.x.filter) - lewati.lastIndexOf(n.x.filter))])];
    return urut.map(h => h.x);
  }

  /* ---------- memutuskan sendiri ---------- */
  const mixer = isi => { const c = Array(24).fill(0); for (const [i, r = 0, s = 0, l = 0] of isi) [r, s, l].forEach((v, j) => { c[i * 3 + j] = v; }); return c; };
  function warnai(p, K) { // Color mixer: warna yang biasanya mengganggu ditenangkan, yang jadi ciri fotonya dikuatkan
    if (p.gaya.ref?.look.mood.bw || p.wet) return null;
    const n = A.warna(p), isi = [], kata = [], langit = porsi(p, 'langit'), [L, a, b] = p.area.ch ?? [];
    const kini = (...k) => Math.max(...k.map(i => K[i].n > 0.003 ? K[i].kali : 0)); // yang sudah dipekatkan atau dikalemkan filternya tidak ditambah lagi
    let hijau = 0, jh = 0; if (a) for (let i = 0; i < a.length; i += 3) if (a[i] < -0.03 && b[i] > 0.02) { hijau += Math.hypot(a[i], b[i]); jh++; }
    if (n[3] + n[2] > 0.12 && kini(13, 14, 15) > 0.85 && jh && hijau / jh > 0.095) { isi.push([3, 14, -20, -8], [2, 8, -8, 0]); kata.push('hijaunya ditenangkan'); }
    if (langit > 0.08 && n[5] > 0.05 && kini(0, 1, 2, 3, 4) < 1.12 && !K.slice(0, 5).some(k => k.n > 0.02 && k.putar > 0.6)) { // langit yang sudah diganti emas jangan dibirukan lagi
      isi.push([5, 0, 12, -14]); kata.push('birunya lebih dalam'); }
    if (muka(p)?.rx > 0.05 && n[1] > 0.03) { isi.push([1, 0, -8, 7]); kata.push('kulit dibuat bersih'); }
    else if (n[1] + n[2] > 0.18 && !(jh / (a?.length / 3 || 1) > 0.12) && kini(10, 11) < 1.12) { isi.push([1, 0, 10, 0]); kata.push('jingganya lebih hidup'); }
    return isi.length ? { nama: 'Color mixer', isi: huruf(gabung(kata)) + '.', campur: mixer(isi) } : null;
  }
  function topengi(p) { // mask: langit yang silau, subjek yang tenggelam, sekeliling yang ramai. Dilihat dari hasil filternya, bukan foto aslinya: yang sudah diturunkan filter tidak digelapkan dua kali
    const A0 = A.lihat(p), out = [], tempat = A.kosong(p), langit = porsi(p, 'langit'), subjek = porsi(p, 'subjek'), tL = terang(p, A0, 'langit'), tS = terang(p, A0, 'subjek'), semua = terang(p, A0);
    const tambah = (nama, isi, bentuk, v, x) => { const id = tempat.shift(); if (id) out.push({ nama, isi, part: { [id]: { bentuk, paint: A.cetak(p, bentuk), v, x } } }); };
    if (langit > 0.1 && tL > 0.75 && !p.wet) { const m = p.area.list.find(x => x.id === 'langit').mask, { w, h } = p.area; let bawah = 0; for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) n += m[y * w + x] > 128; if (n > w * 0.3) bawah = y / h; } tambah('Masking Linear', 'Langit yang terlalu terang diturunkan.', { j: 'garis', x: 0.5, y: Math.max(0.12, bawah * 0.62), rx: Math.max(0.08, bawah * 0.3), putar: Math.PI / 2, ...(subjek > 0.02 && { kena: 'latar' }) }, [-jepit((tL - 0.68) * 0.6, 0.03, 0.11), 0, 0, 0.05], { highlights: -18 }); }
    if (subjek > 0.012 && subjek < 0.5) {
      const b = A.mula(p, 'lingkaran'), kalah = semua - tS;
      if (kalah > 0.05 && tS > 0.12) tambah('Masking Radial', 'Subjeknya diterangkan sedikit supaya tidak tenggelam.', { ...b, rx: b.rx * 1.15, ry: b.ry * 1.15, lembut: 0.7, kena: 'subjek' }, [jepit(kalah * 0.7, 0.05, 0.16), 0, 0, 0], { shadows: 14 });
      else if (subjek < 0.3 && semua < 0.72) tambah('Masking Radial', 'Sekeliling subjek digelapkan tipis supaya perhatian ke subjeknya.', { ...b, rx: jepit(b.rx * 1.6, 0.2, 0.6), ry: jepit(b.ry * 1.6, 0.2, 0.6), lembut: 1, balik: true, kena: 'latar' }, [-0.11, 0, 0, -0.05], null);
    }
    // Latar putih, piring, dan salju bukan silau: cuma yang memang ditandai pemeriksanya
    if (A.cacat(A0, A0, p.area).bad.SILAU && !out.some(x => /Linear/.test(x.nama))) tambah('Masking Luminance', 'Bagian yang paling terang diredam supaya tidak silau.', { j: 'terang', dari: 0.78, sampai: 1, lembut: 0.14 }, [-0.08, 0, 0, 0], { highlights: -20 });
    return out;
  }

  /* ---------- menuruti perintah ---------- */
  const BUKAN = { luar: 'Yang ini belum bisa. Yang bisa: warna, cahaya, semua fitur di web ini, dan menghapus, menambah, atau mengganti benda.', fitur: 'Sebut rasionya, misalnya "potong 4:5" atau "potong buat story". Memutar foto belum ada di web ini.', hewan: '' };
  // Fitur yang disebut namanya (alat.js)
  const ALATNYA = { exposure: 'Eksposur', brilliance: 'Brilliance', highlights: 'Highlight', shadows: 'Bayangan', contrast: 'Kontras', brightness: 'Kecerahan', black: 'Titik hitam', white: 'Titik putih', saturation: 'Saturasi', vibrance: 'Vibrance', warmth: 'Kehangatan', tint: 'Tint', texture: 'Tekstur', definition: 'Definisi', dehaze: 'Usir kabut', vignette: 'Vignette', gradasi: 'Gradasi', glow: 'Glow', aura: 'Aura', buram: 'Blur latar', gerak: 'Motion blur', sinar: 'Matahari', kabut: 'Kabut', noise: 'Hapus grain', noda: 'Percantik', butiran: 'Grain' };
  const LAWAN = { buram: 'gerak', gerak: 'buram' }, KURVANYA = ['Lurus', 'Kontras', 'Lembut', 'Pudar', 'Sinema'], ZONANYA = ['Bayangan', 'Midtone', 'Highlight'];
  const berlawanan = (p, adj) => { for (const n in LAWAN) if (adj?.[n] > 0 && p.adj[LAWAN[n]]) adj[LAWAN[n]] = -p.adj[LAWAN[n]]; return adj; }; // blur latar dan motion blur tidak bisa barengan
  const TOPENG = { lingkaran: ['Masking Radial', [-0.12, 0, 0, 0], null, 'Sekelilingnya digelapkan supaya subjeknya menonjol.', { balik: true, lembut: 1 }], garis: ['Masking Linear', [-0.13, 0, 0, 0.06], { highlights: -20 }, 'Bagian atasnya diredupkan bertahap.', {}], terang: ['Masking Luminance', [-0.09, 0, 0, 0], { highlights: -24 }, 'Bagian yang paling terang diredam.', {}] };
  function alat(p, a, catatan) {
    const set = (nama, isi, l) => ({ nama, isi, ...l }), jadi = (k, n) => ({ [k]: Math.round(n - p.adj[k]) });
    switch (a.apa) {
      case 'pesan': return catatan.push(a.isi), null;
      case 'rasio': return set('Potong', `Dipotong ${a.r}, letaknya mengikuti subjeknya.`, { rasio: a.r });
      case 'jelas': return a.mati ? p.adj.jelas ? set('Perjelas foto', 'Dimatikan.', { adj: jadi('jelas', 0), set: { wajah: 0 } }) : null : set('Perjelas foto', 'Fotonya diperjelas.', { adj: jadi('jelas', A.takaran('jelas')) });
      case 'wajah': return a.mati ? set('Pertajam wajah', 'Dimatikan.', { set: { wajah: 0 } }) : !muka(p) ? (catatan.push('Wajahnya tidak ketemu di foto ini.'), null) : set('Pertajam wajah', 'Wajahnya dipertajam. Alatnya diunduh sekali di awal.', { set: { wajah: 1 }, ...(!p.adj.jelas && { adj: jadi('jelas', A.takaran('jelas')) }) });
      case 'laut': return !p.wet ? (catatan.push('Cahaya laut cuma untuk foto di dalam air.'), null) : set('Cahaya laut', a.mati ? 'Dimatikan.' : 'Cahaya lembut dari permukaan.', { adj: jadi('sinar', a.mati ? 0 : 46) });
      case 'gayaglow': return set('Glow', `Gaya ${a.g}.`, { set: { glowstyle: a.g }, ...(p.adj.glow < 20 && { adj: jadi('glow', 40) }) });
      case 'aura': { if (a.mati) return p.adj.aura ? set('Aura', 'Dimatikan.', { adj: jadi('aura', 0) }) : null; const w = a.w ?? p.adj.auraw; return set('Aura', `Badannya menyala ${w}.`, { adj: jadi('aura', p.adj.aura || A.takaran('aura')), ...(w !== p.adj.auraw && { set: { auraw: w } }) }); }
      case 'arah': return set('Motion blur', a.arah === 90 ? 'Arahnya tegak.' : a.arah ? `Arahnya miring ${a.arah} derajat.` : 'Arahnya mendatar.', { set: { arah: a.arah }, ...(!p.adj.gerak && { adj: berlawanan(p, jadi('gerak', 45)) }) });
      case 'kurva': return set('Kurva', a.n ? `Bentuk ${KURVANYA[a.n].toLowerCase()}.` : 'Diluruskan.', { set: { kurva: a.n ? A.kurva(KURVANYA[a.n]) : null } });
      case 'mixer': { const c = Array(24).fill(0), i = a.i * 3 + a.j; c[i] = jepit(a.n, -100, 100) - (p.adj.campur?.[i] ?? 0); return set('Color mixer', `${huruf(a.w)}, ${a.s} ${a.n}.`, { campur: c }); }
      case 'butir': return set('Grain', `Butirannya ${a.g}.`, { set: { butir: a.g }, ...(p.adj.butiran < 10 && { adj: jadi('butiran', 30) }) });
      case 'grading': return set('Color Grading', `${ZONANYA[a.i]} ke ${a.w}, ${a.s}.`, { grading: { i: a.i, v: [a.h, a.s, 0] } });
      case 'geser': { const n = jepit(a.arah ? p.adj[a.k] + a.arah * a.n : a.n, A.paling(a.k), 100), adj = berlawanan(p, jadi(a.k, n));
        if (!a.arah && A.bawaan(p, a.k) !== undefined) { const { [a.k]: _, ...lawan } = berlawanan(p, { [a.k]: n }); return set(ALATNYA[a.k], n ? `Dipasang di ${n}.` : 'Dimatikan.', { patok: [a.k, n], ...(Object.keys(lawan).length && { adj: lawan }) }); }
        return adj[a.k] ? set(ALATNYA[a.k], n ? `Dipasang di ${n}.` : 'Dimatikan.', { adj }) : (catatan.push(`${ALATNYA[a.k]} sudah di ${n}.`), null); }
      case 'teks': {
        if (a.hapus) return set('Text', 'Tulisannya dihapus.', { teks: { hapus: p.teks } });
        const f = p.frame ?? { x: 0, y: 0, w: 1, h: 1 }, { warna, kali, y, ...lain } = a.x, tadi = p.teks?.at(-1), lama = a.ganti || !a.isi, x = { ...lain, ...(warna && { warna: warna[0] }) }, t = lama ? tadi : A.teks.bikin(p, f, a.isi, x);
        if (kali) x.u = jepit(t.u * kali, 0.012, 0.5); if (y) x.y = f.y + f.h * y; if (a.ganti) x.isi = a.isi;
        return set('Text', huruf(arti(a, p)) + '.', { teks: lama ? { ganti: t.id, x } : { baru: { ...t, ...x } } });
      }
      case 'topeng': { const s = A.kosong(p)[0], [nama, v, x, isi, lain] = TOPENG[a.j]; if (!s) return catatan.push('Mask-nya sudah empat, buang satu dulu di Masking.'), null; const bentuk = { ...A.mula(p, a.j), ...lain }; return set(nama, isi, { part: { [s]: { bentuk, paint: A.cetak(p, bentuk), v, x } } }); }
    }
  }
  function langkahkan(p, a, catatan, senada) { // senada = suasananya sudah dibawa filternya ("moody gelap"), jadi tambahannya separuh saja
    // satu tindakan dari perintah.js jadi satu langkah, atau null kalau tidak bisa
    const k = takar(a) * (senada && !a.kuat ? 0.5 : 1), di = a.di?.slice(1), T = TEMPAT[di], sebut = (isi, awal = '') => huruf([awal, isi, a.kuat === 'dikit' ? 'sedikit' : ''].filter(Boolean).join(' ')) + '.';
    const kali = (o, k) => o && Object.fromEntries(Object.entries(o).map(([n, v]) => [n, /^(lalat|kerut)$/.test(n) ? v : Math.round(v * k)]));
    if (di && !T) return null;
    // Bagian yang dituju: bagian fotonya sendiri, wajah lewat Radial, latar lewat mask yang orangnya dikecualikan
    if (a.topeng && !T && SIFAT[a.apa]?.[1] !== 0 || a.topeng && T) {
      const s = A.kosong(p)[0], S = SIFAT[a.apa], W = a.apa[0] === '#' && WARNA[a.apa.slice(1).replace(/[+-]$/, '')], v = S ? S[1] : W && [0, ...W[1]]; if (!s) return catatan.push('Mask-nya sudah empat, buang satu dulu di Masking.'), null;
      if (S || W) {
        const f = di === 'wajah' && muka(p), { w, h } = p.area, M = Math.max(w, h), kena = { orang: 'subjek', wajah: 'subjek', latar: 'latar', sekitar: 'latar' }[di];
        const bentuk = { ...A.mula(p, a.topeng), ...(a.topeng === 'lingkaran' && f && { x: f.x, y: f.y, rx: jepit(f.rx * w / M * 1.35, 0.03, 0.5), ry: jepit(f.ry * h / M * 1.35, 0.03, 0.5) }), ...(kena && porsi(p, 'subjek') > 0.01 && { kena }), ...(kena === 'latar' && a.topeng === 'lingkaran' && { balik: true }) };
        return { nama: { lingkaran: 'Masking Radial', garis: 'Masking Linear', terang: 'Masking Luminance' }[a.topeng], isi: sebut(S?.[3] ?? `lebih ${a.apa.slice(1).replace(/[+-]$/, '')}`, T?.[1] ?? 'Di dalamnya'), part: { [s]: { bentuk, paint: A.cetak(p, bentuk), v: v?.map(x => x * k) ?? [0, 0, 0, 0], x: kali(S?.[2], k) } } };
      }
    }
    const bagian = (v, x, isi) => {
      const [id, nama] = T, f = di === 'wajah' && muka(p), ada = p.area.list.some(z => z.id === id);
      if (f || di !== 'langit' && id === 'latar' && !ada) {
        const s = A.kosong(p)[0]; if (!s) return catatan.push('Mask-nya sudah empat, buang satu dulu di Masking.'), null;
        const { w, h } = p.area, S = Math.max(w, h), bentuk = f ? { j: 'lingkaran', x: f.x, y: f.y, rx: jepit(f.rx * w / S * 1.35, 0.03, 0.5), ry: jepit(f.ry * h / S * 1.35, 0.03, 0.5), putar: 0, lembut: 0.6, ...(porsi(p, 'subjek') > 0.01 && { kena: 'subjek' }) } : { j: 'terang', dari: 0, sampai: 1, lembut: 0.02, ...(porsi(p, 'subjek') > 0.01 && { kena: 'latar' }) };
        return { nama: f ? 'Masking wajah' : 'Masking latar', isi: sebut(isi, nama), part: { [s]: { bentuk, paint: A.cetak(p, bentuk), v: v ?? [0, 0, 0, 0], x } } };
      }
      if (!ada) return catatan.push(`${nama} tidak ketemu di foto ini.`), null;
      return { nama: nama.replace(/nya$/, ''), isi: sebut(isi, nama), part: { [id]: { v, x } } };
    };
    if (a.apa[0] === '#') {
      const naik = !a.apa.endsWith('-'), n = a.apa.slice(1).replace(/[+-]$/, ''), W = WARNA[n]; if (!W) return null;
      if (a.batas) return { batas: a };
      if (a.jadi) { // satu warna diputar ke warna lain
        const ke = WARNA[a.jadi.slice(1).replace(/[+-]$/, '')], s = ((ke?.[0] ?? 0) - W[0] + 12) % 8 - 4; if (!ke) return null;
        return { nama: 'Color mixer', isi: `${huruf(n)} digeser ke ${a.jadi.slice(1)}${Math.abs(s) > 1 ? ', sejauh yang masih wajar' : ''}.`, campur: mixer([[W[0], jepit(s * 100, -100, 100), 8, 0], ...(Math.abs(s) > 1 ? [[(W[0] + Math.sign(s) + 8) % 8, jepit((s - Math.sign(s)) * 100, -100, 100), 6, 0]] : [])]) };
      }
      if (T) return bagian([0, ...W[1].map(x => x * k * (naik ? 1 : -0.6))], null, naik ? `lebih ${n}` : `${n}nya dikurangi`);
      return { nama: 'Color mixer', isi: sebut(naik ? `${n}nya dikuatkan` : `${n}nya dikurangi`), campur: mixer([[W[0], 0, Math.round((naik ? 34 : -46) * k), 0]]), ...(!naik && /kuning|jingga|biru/.test(n) && { adj: { warmth: Math.round((n === 'biru' ? 12 : -14) * k) } }) };
    }
    if (a.apa === 'grain-' && !a.batas && p.adj.butiran) return { nama: 'Grain', isi: a.kuat === 'dikit' ? 'Dikurangi.' : 'Dimatikan.', adj: { butiran: -Math.round(p.adj.butiran * (a.kuat === 'dikit' ? 0.4 : 1)) } }; // butiran yang dipasang sendiri, bukan bawaan fotonya
    if (a.apa === 'potong') return { nama: 'Hapus latar', isi: 'Latarnya dihapus.', latar: true };
    if (a.apa === 'air') return p.wet ? { nama: 'Jernihkan air', isi: 'Airnya dijernihkan.', adj: { water: 100 } } : (catatan.push('Jernihkan air cuma untuk foto di dalam air.'), null);
    if (/^(cantik|lalat|kerut)$/.test(a.apa) && !muka(p)) catatan.push('Wajahnya tidak kelihatan jelas di foto ini, jadi mungkin tidak banyak yang berubah.');
    const S = SIFAT[a.apa]; if (!S) { if (BUKAN[a.apa]) catatan.push(BUKAN[a.apa]); return null; }
    if (a.batas) return { batas: a };
    if (a.warna) { const n = a.warna.slice(1).replace(/[+-]$/, ''), W = WARNA[n], [r, s, l] = { 'terang+': [0, 0, 36], 'terang-': [0, 0, -40], 'pekat+': [0, 38, 0], 'pekat-': [0, -44, 0] }[a.apa] ?? []; return W && l !== undefined ? { nama: 'Color mixer', isi: sebut(`${n}nya ${S[3].replace('warnanya ', '')}`), campur: mixer([[W[0], r, s * k, l * k].map((v, i) => i ? Math.round(v) : v)]) } : null; }
    if (T && S[1] !== 0) return bagian(S[1]?.map(x => x * k), kali(S[2], k), S[3]);
    return { nama: { 'glow+': 'Glow', 'sinar+': 'Matahari', 'kabut+': 'Kabut', 'buram+': 'Blur latar', 'gerak+': 'Motion blur', 'grain+': 'Grain', 'grain-': 'Hapus grain', cantik: 'Percantik', lalat: 'Percantik', kerut: 'Percantik', 'vignette+': 'Vignette', 'vignette-': 'Vignette' }[a.apa] ?? (/^(hangat|pekat)/.test(a.apa) ? 'Warna' : /^(tajam|halus)/.test(a.apa) ? 'Detail' : 'Cahaya'), isi: sebut(S[3]), adj: berlawanan(p, kali(S[0], k)) };
  }

  const NAMAALAT = /^(pesan|rasio|jelas|wajah|laut|gayaglow|butir|arah|kurva|mixer|grading|geser|topeng|aura|teks)$/;
  const WAJAR = 0.62, BELAH = 0.07; // editor filternya memakai 1 dan 0,1

  /* ---------- mengerjakan ---------- */
  // mau = daftar tindakan dari Perintah.paham, null = dia yang memutuskan semuanya. lewati = filter yang sudah dipakai di versi sebelumnya
  async function kerjakan(p, mau, { lewati = [], lama = [], kabar, giliran = 0 }) {
    const langkah = [], catatan = [], jaga = [], A0 = A.asli(p); let oto = true, disetel = false;
    const tambah = l => { if (!l) return; if (oto) l.oto = true; pasang(p, l, true); langkah.push(l); };
    const cabut = f => { let n = 0; for (const isi of [langkah, lama]) for (const l of isi.filter(f)) { lepas(p, l); isi.splice(isi.indexOf(l), 1); n++; } return n; };
    const tukar = mau?.find(a => a.apa === 'ganti'), mood = [...mau ?? [], ...tukar?.suasana ?? []].filter(a => a.apa.startsWith('s:') && (!a.batas || a.apa === 's:natural')), sebutan = mau?.find(a => a.apa.startsWith('f:')), acuan = mau?.find(a => a.apa === 'acuan'), bebas = !mau || mau.some(a => a.apa === 'bebas'), penuh = !tukar && (bebas || mood.length); // penuh = Color mixer dan mask ikut diatur
    for (const a of mau ?? []) if (a.apa === 'asing') catatan.push(`"${a.kata}" belum saya kenali.`);
    if (mood.length || bebas || sebutan || acuan || tukar) {
      kabar(acuan ? 'Mengikuti foto contohnya' : sebutan ? 'Memasang filternya' : 'Memilih filter yang cocok');
      const ikutGanti = l => tukar ? l.gaya || l.ikut || l.nama === 'Color mixer' && l.oto : l.oto || l.seikat; // Color mixer otomatis dihitung untuk filter yang lama
      const kuatnya = lama.find(l => l.gaya && l.kuat)?.kuat; // "kekuatan 40" tetap berlaku di filter penggantinya, kecuali takarannya disebut lagi
      await teguh(p, lama.filter(l => !ikutGanti(l)), async () => {
      for (const l of lama.filter(ikutGanti).reverse()) lepas(p, l); // yang diminta orangnya sendiri tetap dipakai, kecuali yang sekalimat dengan suasana yang diganti ("senja hangat" lalu "mendung dingin")
      lama = lama.filter(l => !ikutGanti(l));
      const semuanya = [...new Set(mood.map(a => a.apa.slice(2)))], nama = semuanya.includes('bw') ? ['bw'] : semuanya, irisan = nama.map(n => SUASANA[n] ?? []), polos = nama.includes('natural') && nama.length === 1;
      const sama = irisan.length > 1 ? irisan[0].filter(x => irisan.slice(1).some(l => l.includes(x))) : [], boleh = sama.length ? sama : irisan.flat(), gayaTadi = p.gaya;
      // Yang minta golden hour atau senja mau langitnya ikut emas: filter yang langitnya tetap biru (tidak punya patokan langit) sesudah semua yang hangat, sebelum yang sudah dipakai
      const hangat = nama.some(n => n === 'golden' || n === 'senja'), letak = x => !hangat ? 0 : lewati.includes(x.filter) ? 2 : x.area?.langit ? 0 : 1;
      const antre = acuan ? [acuan.r] : sebutan ? A.daftar(p).filter(x => x.filter === sebutan.apa.slice(2)) : polos ? [null] : (await pilih(p, boleh, lewati, !mood.length)).toSorted((a, b) => letak(a) - letak(b)), bebasPilih = !mood.length && !sebutan && !acuan;
      let x = antre[0], l, coba = [];
      const pakai = async (y, strength = (sebutan ?? mood[0])?.kuat ? 0 : kuatnya) => { l = { nama: 'Filter', oto, gayaTadi, gaya: acuan ? A.gayaAcuan(x = y, acuan.mirip, { dikit: 45, banget: 90 }[acuan.kuat] ?? kuatnya) : { ...A.gayaFilter(x = y, sebutan ? sebutan.kuat : mood[0]?.kuat), ...(!sebutan && { effects: false }), ...(strength && { strength, free: false }) }, filter: y?.filter, ...(kuatnya && { kuat: kuatnya }) }; pasang(p, l, true); await A.selesai(p); };
      // Tanpa diminta apa-apa hasilnya harus tipis: kekuatannya turun sampai warnanya tidak berubah jauh, tidak ada yang belah, dan warna bendanya tetap. Tidak bisa juga = filter berikutnya
      for (const y of antre.slice(0, bebasPilih ? 3 : 1)) {
        if (l) lepas(p, l);
        await pakai(y); if (!y || !bebasPilih || kuatnya) break;
        kabar('Mengatur cahaya dan kurva'); const awalnya = p.gaya.strength; let benda = 9;
        for (const s of tukar ? [60, 0] : [60, 48, 36, 0]) { // yang minta ganti filter harus kelihatan bedanya
          const B = A.lihat(p); benda = ubahBenda(A0, B);
          if (!s || benda < 1 && A.paksa(A0, B, p.gaya.ref.own?.redup ?? 0) < WAJAR && A.patah(A0, B) < BELAH) break;
          if (s < p.gaya.strength) A.gaya(p, { strength: s, free: false });
          await A.napas(8);
        }
        if (p.gaya.strength !== awalnya) { A.ulang(p); await A.selesai(p); } // cahaya, kurva, dan efeknya dihitung lagi untuk kekuatan yang ini
        coba.push([benda, y, p.gaya.strength]); if (benda < 1) break;
      }
      if (coba.length > 1 && coba.at(-1)[0] >= 1) { const [, y, k] = coba.sort((a, b) => a[0] - b[0])[0]; if (y !== x) { lepas(p, l); await pakai(y, k); } }
      langkah.push(l);
      if (!p.gaya.free) await A.selesai(p);
      l.gaya = p.gaya;
      l.nama = acuan ? 'Foto contoh' : x ? `Filter ${x.name}` : 'Tanpa filter';
      l.isi = acuan ? `Kekuatan ${p.gaya.strength}, ${acuan.mirip ? 'dibuat sangat mirip' : 'disesuaikan ke fotomu'}.` : x ? `Kekuatan ${p.gaya.strength}${sebutan ? ', sesuai yang kamu sebut' : mood.length ? `, untuk ${gabung(nama.map(n => SEBUT[n] ?? n))}` : ', searah dengan warna aslinya'}.` : 'Cuma cahaya dan warnanya yang dirapikan.';
      // Yang digeser editornya ditulis sebagai langkah sendiri supaya bisa dimatikan
      const g = Object.fromEntries(Object.entries(p.tuned?.geser ?? {}).filter(([n]) => !(n in (p.gaya.patok ?? {})))), { kurva, ...geser } = g, kata = [geser.exposure > 0 ? 'dicerahkan' : geser.exposure < 0 && 'diredupkan', geser.contrast > 0 ? 'kontrasnya naik' : geser.contrast < 0 && 'kontrasnya turun', geser.shadows > 0 ? 'bayangannya dibuka' : geser.shadows < 0 && 'bayangannya dipadatkan', geser.highlights && 'yang terang diatur', kurva && 'kurvanya mengikuti fotonya'].filter(Boolean);
      if (kata.length) langkah.push({ nama: kurva ? 'Cahaya dan kurva' : 'Cahaya', isi: huruf(gabung(kata)) + '.', on: true, oto, ikut: true, ...(Object.keys(geser).length && { adj: geser }), ...(kurva && { kurva }) });
      });
    }
    const awal = periksa(p, A0, A.lihat(p)), mulai = langkah.length;
    if (penuh) {
      kabar('Mengatur Color mixer'); await A.napas(8); if (!mood.some(a => a.apa === 's:bw')) tambah(warnai(p, keluarga(A0, A.lihat(p))));
      kabar('Memasang mask'); await A.napas(8); for (const l of topengi(p)) tambah(l);
      if (mood.some(a => a.apa === 's:mimpi') && !mau.some(a => /^glow/.test(a.apa))) tambah(langkahkan(p, { apa: 'glow+', di: '', kuat: 'dikit' }, catatan)); // cahayanya ditulis sebagai langkah, tidak diselipkan bersama filternya
    }
    oto = false;
    for (const a of mau ?? []) {
      if (a.apa === 'ulangi') { // "kurang", "lagi", "kebanyakan": yang terakhir diminta ditakar lagi, bukan ditumpuk
        const kini = Math.max(...lama.map(l => l.giliran ?? 0)), isi = lama.filter(l => l.giliran === kini && l.on && !l.gaya && !l.ikut && !l.tetap && (l.patok?.[1] || l.adj || l.campur || l.part || l.grading));
        for (const l of isi) { lepas(p, l); takarUlang(l, a.k); l.isi = l.isi.replace(/(?: \(\S+ lagi\))?\.$/, ` (${a.k > 1 ? 'ditambah' : 'dikurangi'} lagi).`); l.giliran = giliran; pasang(p, l, true); }
        if (isi.length) disetel = true; else catatan.push('Yang tadi tidak bisa ditakar lagi. Sebut yang mau diubah, misalnya "kuningnya dikurangi".'); continue;
      }
      if (a.apa === 'balik') { const T = TEMPAT[a.di?.slice(1)]; if (T && p.part[T[0]]) { const { v, x, ...sisa } = p.part[T[0]]; p.part = { ...p.part, [T[0]]: sisa }; langkah.push({ nama: T[1].replace(/n?nya$/, m => m[0] === 'n' ? 'n' : ''), isi: `${T[1]} dikembalikan seperti semula.`, on: true, tetap: true }); } continue; }
      if (a.muka && muka(p)) { tambah(langkahkan(p, { apa: 'cantik', di: '' }, catatan)); continue; } // "bikin makin ganteng"
      if (/^(s:|f:|bebas|asing|acuan|ganti|isi$)/.test(a.apa)) continue;
      if (a.apa === 'kulit') { A.gaya(p, { skin: !a.mati }); langkah.push({ nama: 'Warna kulit', isi: a.mati ? 'Ikut diubah filternya.' : 'Dijaga supaya tetap alami.', on: true, tetap: true }); continue; }
      if (a.apa === 'kekuatan') {
        const f = [...lama, ...langkah].find(l => l.gaya && l.on); if (!p.gaya.ref) { catatan.push('Belum ada filternya. Sebut suasananya dulu, misalnya "senja hangat".'); continue; }
        A.gaya(p, { strength: a.kuat, free: false }); await A.selesai(p);
        if (f) { f.gaya = p.gaya; f.kuat = a.lanjut ? 0 : a.kuat; f.isi = f.isi.replace(/kekuatan \d+/i, `Kekuatan ${a.kuat}`); } else langkah.push({ nama: 'Filter', isi: `Kekuatannya ${a.kuat}.`, on: true, tetap: true });
        disetel = true; continue;
      }
      if (a.apa === 'kurva') for (const l of [...lama, ...langkah]) if (l.kurva) { if (p.adj.kurva === l.kurva) p.adj.kurva = null; delete l.kurva; } // kurva buatan editornya diganti, bukan ditumpuk
      const efeknya = { gayaglow: 'glow', arah: 'gerak', geser: a.arah > 0 && a.k }[a.apa] ?? Object.keys(SIFAT[a.apa]?.[0] ?? {})[0];
      if (!a.batas && p.gaya.patok?.[efeknya] === 0) { cabut(l => l.patok?.[0] === efeknya); await A.selesai(p); } // yang tadinya dilarang sekarang diminta
      if (a.apa === 'topeng' && mau.some(b => b.topeng && (SIFAT[b.apa]?.[1] || b.apa[0] === '#' || b.di))) continue; // sudah dipakai perintah lain di kalimat itu
      if (a.apa === 'tetap') { if (TEMPAT[a.di?.slice(1)]) jaga.push({ ...a, apa: 'tetap' }); continue; }
      const ganti = NAMAALAT.test(a.apa) && !a.arah && !/^(topeng|mixer|teks)$/.test(a.apa) && a.apa + (a.k ?? a.i ?? ''); if (ganti) { cabut(l => l.alat === ganti || a.apa === 'geser' && l.patok?.[0] === a.k); await A.selesai(p); } // yang disebut lagi menggantikan yang sebelumnya
      if (a.sebagian) catatan.push('Kabutnya belum bisa dibatasi ke satu bagian foto, jadi berlaku di seluruh foto.');
      const l = alat(p, a, catatan) ?? (NAMAALAT.test(a.apa) ? null : langkahkan(p, a, catatan, mood.length));
      if (l?.batas) jaga.push(l.batas); else { if (l && ganti) l.alat = ganti; tambah(l); }
    }
    /* Diperiksa lagi: yang memaksa ditipiskan. Cuma tambahannya, dan yang jelas-jelas diminta orangnya tidak dibuang */
    kabar('Memeriksa hasilnya'); await A.napas(8);
    let tipis = 0;
    if (penuh) for (let i = 0; i < 3 && langkah.length > mulai; i++) {
      if (periksa(p, A0, A.lihat(p)) <= awal + 0.35) break;
      tipis++;
      for (const l of langkah.slice(mulai)) if (!l.patok) { lepas(p, l); takarUlang(l, 0.6); pasang(p, l, true); }
      await A.napas(8);
    }
    // Batas yang diminta ("mukanya jangan gelap") dan bagian yang harus tetap: diukur, lalu dikembalikan seperlunya
    for (const a of jaga) {
      const di = a.di?.slice(1), T = TEMPAT[di], f = di === 'wajah' && muka(p), id = T?.[0], efek = SIFAT[a.apa]?.[1] === 0 && Object.keys(SIFAT[a.apa][0])[0];
      if (efek && A.bawaan(p, efek) !== undefined) { // "jangan pakai glow": dipatok nol, bukan cuma dikurangi, supaya bawaan filternya tidak balik lagi
        const ada = p.adj[efek]; cabut(l => l.patok?.[0] === efek || l.on && l.adj?.[efek] > 0 && Object.keys(l.adj).every(n => n === efek || n === LAWAN[efek])); await A.selesai(p);
        tambah({ nama: p.wet && efek === 'sinar' ? 'Cahaya laut' : ALATNYA[efek], isi: `${ada ? 'Dimatikan' : 'Tidak dipakai'}, termasuk yang dari filternya.`, patok: [efek, 0] }); continue;
      }
      if (efek) { if (cabut(l => l.on && l.adj?.[efek] > 0 && Object.keys(l.adj).every(n => n === efek || n === LAWAN[efek]))) { catatan.push(`${ALATNYA[efek]} dihapus.`); disetel = true; if (!p.adj[efek]) continue; } if (p.adj[efek]) tambah({ nama: ALATNYA[efek], isi: 'Dimatikan.', adj: { [efek]: -p.adj[efek] } }); else catatan.push(`${ALATNYA[efek]} memang tidak dipakai.`); continue; } // "jangan pakai glow"
      if (/^#|hangat|pekat/.test(a.apa) || a.apa === 'tetap') {
        if (id === 'subjek' || a.apa[0] === '#') { A.gaya(p, { skin: true }); if (id) langkah.push({ nama: 'Dijaga', isi: `Warna ${T[1].toLowerCase()} dijaga.`, on: true, tetap: true }); }
        else if (a.apa === 'tetap') catatan.push(`${T[1]} tidak diubah sendiri, tapi warna filternya tetap kena.`);
        else { // diredam sedikit di bagian yang disebut, atau di seluruh foto
          const n = /pekat/.test(a.apa) ? 'saturation' : 'warmth', arah = a.apa.endsWith('+') ? -1 : 1, isi = `${T ? T[1] : 'Warnanya'} dijaga supaya tidak ${{ 'pekat+': 'norak', 'pekat-': 'pucat', 'hangat+': 'terlalu hangat', 'hangat-': 'terlalu dingin' }[a.apa] ?? 'berlebihan'}.`, l = T && p.area.list.some(x => x.id === id) && langkahkan(p, { apa: a.apa.slice(0, -1) + (arah < 0 ? '-' : '+'), di: a.di, kuat: 'dikit' }, []);
          tambah(l ? { ...l, nama: 'Dijaga', isi } : { nama: 'Dijaga', isi, adj: { [n]: arah * 10 } });
        }
        if (a.apa !== 'tetap') continue;
      }
      const tadi = terang(p, A0, id, f); if (tadi == null || !/^terang|^tetap/.test(a.apa)) continue;
      for (let i = 0; i < 3; i++) {
        const kini = terang(p, A.lihat(p), id, f), kurang = a.apa === 'terang+' ? Math.min(0, tadi + 0.02 - kini) : a.apa === 'terang-' ? Math.max(0, tadi - 0.02 - kini) : tadi - kini;
        if (Math.abs(kurang) < 0.015) break;
        const ulang = langkah.find(l => l.jaga === a); if (ulang) { lepas(p, ulang); langkah.splice(langkah.indexOf(ulang), 1); }
        const besar = kurang * 1.6 + (ulang?.besar ?? 0), l = id ? langkahkan(p, { apa: 'terang+', di: a.di }, []) : { adj: {} }; if (!l) break;
        if (id) for (const s of Object.values(l.part)) { s.v = [jepit(besar, -0.35, 0.35), 0, 0, 0]; s.x = undefined; } else l.adj = { exposure: Math.round(jepit(besar, -0.4, 0.4) * 100) };
        tambah(Object.assign(l, { nama: 'Dijaga', isi: `${T ? T[1] : 'Fotonya'} ${a.apa === 'terang-' ? 'dijaga supaya tidak jadi gelap' : a.apa === 'terang+' ? 'dijaga supaya tidak terlalu terang' : 'dijaga terangnya'}.`, jaga: a, besar }));
        await A.napas(8);
      }
    }
    for (const l of langkah) { l.giliran = giliran; if (!tukar && l.patok?.[1] !== 0 && (mood.length || sebutan || acuan)) l.seikat = true; }
    return { langkah: [...lama, ...langkah], catatan: [...new Set(catatan)], tipis, baru: langkah.length + disetel };
  }
  const kaliX = (o, k) => Object.fromEntries(Object.entries(o).map(([n, v]) => [n, Math.round(v * k)]));
  function takarUlang(l, k) {
    if (l.patok) { const a = l.dulu.b + l.dulu.lebih, v = jepit(Math.round(a + (l.patok[1] - a) * k), A.paling(l.patok[0]), 100); l.patok = [l.patok[0], v]; l.isi = l.isi.replace(/-?\d+(?=\D*$)/, v); }
    if (l.adj) for (const n in l.adj) if (!/^(lalat|kerut)$/.test(n)) l.adj[n] *= k;
    if (l.campur) l.campur = l.campur.map(v => Math.round(v * k));
    if (l.grading) { const { i, v: [h, s, t] } = l.grading; l.grading = { i, v: [h, jepit(Math.round(s * k), 0, 100), t] }; l.isi = l.isi.replace(/\d+(?=\D*$)/, l.grading.v[1]); }
    for (const s of Object.values(l.part ?? {})) { if (s.v) s.v = s.v.map(v => v * k); if (s.x) s.x = kaliX(s.x, k); }
  }

  /* ---------- yang ditangkap ---------- */
  // Satu tindakan jadi kata biasa, ditampilkan lagi di bawah tulisannya supaya orangnya tahu maksudnya sudah kena atau belum
  function arti(a, p) {
    const T = TEMPAT[a.di?.slice(1)]?.[1] ?? '', polosan = l => l.slice(1).replace(/[+-]$/, ''), S = SIFAT[a.apa], rasa = { dikit: ', sedikit saja', banget: ', yang kuat' }[a.kuat] ?? '', mati = (ya, tidak) => a.mati ? tidak : ya, n = a.apa.slice(2);
    if (a.apa.startsWith('s:')) return (a.batas ? 'jangan ' : a.ragu ? 'mungkin ' : '') + (SEBUT[n] ?? n) + rasa;
    if (a.apa.startsWith('f:')) return `filter ${A.daftar(p).find(x => x.filter === n)?.name ?? ''}${a.kuat ? ` di ${a.kuat}` : ''}`;
    if (a.apa[0] === '#') { const w = polosan(a.apa); return `${T} ${a.jadi ? `${w} jadi ${polosan(a.jadi)}` : a.batas ? `jangan terlalu ${w}` : a.apa.endsWith('-') ? `${w}nya dikurangi` : `lebih ${w}`}${rasa}`; }
    if (S) return `${T} ${a.batas ? 'jangan ' : ''}${a.warna ? polosan(a.warna) + 'nya ' : ''}${a.batas && S[1] === 0 ? 'pakai ' + ALATNYA[Object.keys(S[0])[0]].toLowerCase() : S[3]}${rasa}`;
    switch (a.apa) {
      case 'bebas': return a.muka ? 'dibuat lebih cakep' : 'dibuat lebih bagus';
      case 'kekuatan': return a.lanjut ? `filternya ${a.lanjut > 0 ? 'ditambah' : 'dikurangi'}, jadi ${a.kuat}` : `kekuatan filter ${a.kuat}`;
      case 'ulangi': return `${a.hal}, ${a.k > 1 ? 'ditambah lagi' : 'dikurangi'}`;
      case 'lain': return 'coba versi lain';
      case 'batal': return 'yang barusan dibatalkan';
      case 'tetap': return `${T || 'fotonya'} jangan diubah`;
      case 'balik': return T ? `${T} dikembalikan` : 'balik ke foto asli';
      case 'kulit': return mati('warna kulit dijaga', 'warna kulit boleh berubah');
      case 'potong': return 'latarnya dihapus';
      case 'air': return 'airnya dijernihkan';
      case 'rasio': return `dipotong ${a.r}`;
      case 'pose': return a.halaman ? 'buka Ubah Pose' : a.mau.tegak ? 'kepalanya ditegakkan' : `kepalanya miring ke ${a.mau.kepala < 0 ? 'kiri' : 'kanan'} ${Math.abs(a.mau.kepala)} derajat`;
      case 'jelas': return mati('fotonya diperjelas', 'tanpa perjelas');
      case 'wajah': return mati('wajahnya dipertajam', 'tanpa pertajam wajah');
      case 'laut': return mati('cahaya laut', 'tanpa cahaya laut');
      case 'gayaglow': return `glow gaya ${a.g}`;
      case 'butir': return `grain ${a.g}`;
      case 'aura': return mati(`badannya menyala${a.w ? ' ' + a.w : ''}`, 'tanpa aura');
      case 'arah': return `motion blur ${a.arah === 90 ? 'tegak' : a.arah ? 'miring' : 'mendatar'}`;
      case 'kurva': return a.n ? `kurva ${KURVANYA[a.n].toLowerCase()}` : 'kurvanya diluruskan';
      case 'mixer': return `${a.w}, ${a.s} ${a.n}`;
      case 'grading': return `${ZONANYA[a.i].toLowerCase()} ke ${a.w}`;
      case 'ganti': return 'ganti ke filter lain';
      case 'acuan': return a.mirip ? 'sangat mirip dengan foto contohnya' : `warnanya mengikuti foto contohnya${rasa}`;
      case 'geser': return `${ALATNYA[a.k]} ${a.arah ? `${a.arah > 0 ? 'ditambah' : 'dikurangi'} ${a.n}` : a.n || 'dimatikan'}`;
      case 'topeng': return TOPENG[a.j][0];
      case 'teks': { const { warna, huruf: h, tebal, miring, garis, kali, y } = a.x ?? {}; return a.hapus ? 'tulisannya dihapus' : (a.ganti ? `tulisannya jadi "${a.isi}"` : a.isi ? `tulisan "${a.isi}"` : 'tulisannya') + [warna && ` ${warna[1].toLowerCase()}`, h && ` huruf ${A.teks.HURUF.find(o => o[0] === h)[1]}`, tebal != null && (tebal ? ' tebal' : ' tidak tebal'), miring != null && (miring ? ' miring' : ' tidak miring'), garis != null && (garis ? ' digarisbawahi' : ' tanpa garis bawah'), kali && (kali > 1 ? ' lebih besar' : ' lebih kecil'), y && ` di ${y < 0.4 ? 'atas' : y > 0.6 ? 'bawah' : 'tengah'}`].filter(Boolean).join(','); }
      case 'luar': return 'mengubah isi fotonya';
      case 'warna': return a.s.tanya ? 'ganti warna baju' : `warna ${a.s.bagian.join(' dan ')} jadi ${a.s.nama}`;
      case 'isi': return a.aksi === 'ganti' && larang(a.kata) === 'badan' ? 'orangnya diubah' : a.gerak && a.aksi === 'ganti' ? 'adegan di fotonya diubah' : { hapus: 'bendanya dihapus dari foto', tambah: 'ditambahkan ke foto', ganti: 'bendanya diganti' }[a.aksi] ?? (a.acak ? 'coba versi lain' : 'yang barusan diperbaiki');
      case 'fitur': return 'memotong atau memutar foto';
      case 'pesan': return 'fitur lain di web ini';
    }
  }
  const tangkapan = (mau, p) => [...new Set(mau.map(a => arti(a, p)?.trim()).filter(Boolean).map(huruf))].join(' · ');
  // Lanjutan yang tidak menyebut apa-apa ("kurang", "dikit lagi", "kebanyakan", "ga jadi", "langitnya juga"): yang dimaksud permintaan sebelumnya. tadi = permintaan itu. null = bukan lanjutan
  const PEMANIS = /\b(?:dong|deh|sih|nih|ya|yg|yang|tolong|coba|masih|agak|aja|gitu|gini|itu|ini|lah|ah|tapi|tp|terus|trus|eh|hmm+|makin|lebih|please|pls|still|a|it|min|kak|bang|bro)\b/g, SEDIKIT = /\b(?:dikit|sedikit|dkit|bit|little|slightly)\b/g, BANYAK = /\b(?:banget|bgt|bngt|banyak|jauh|a lot|much)\b/g;
  const LAGI = /^(?:(?:lagi|lg|kurang|krg|(?:tambah|kuat|kenceng|naik)(?:in|kan|i)?|more|again|stronger)(?: (?:berasa|kerasa|kuat|nendang|keliatan|kelihatan|greget|kenceng))? ?)+$/, KELEBIHAN = /^(?:(?:kurang(?:i|in)|turun(?:in|kan)?|kecil(?:in|kan)|tipis(?:in|kan)|kebanyakan|kelebihan|berlebihan|kekencengan|kekuatan|ketebelan|terlalu|lebay|over|less|too|jangan|lagi)(?: (?:kuat|kenceng|tebal|tebel|lebay|berlebihan))? ?)+$/;
  const BATAL = /^(?:batal(?:in|kan)?|(?:ga|gak|nggak|ngga|enggak|tidak) jadi|undo|cancel|(?:balikin|balik) (?:ke )?(?:tadi|sebelumnya))$/, TIDAKSUKA = /^(?:jelek|(?:ga|gak|nggak|ngga|kurang|tidak) (?:suka|cocok|pas|sreg|sesuai)|bukan|salah|ganti(?:in)?|(?:versi|gaya) lain|another|next)$/;
  // Foto contoh yang ditempel: suasananya dari situ, tulisannya cuma menambah ("kayak gini tapi lebih gelap"). Kata yang menunjuk fotonya dibuang dulu supaya tidak dibaca sebagai perintah
  const MIRIP = /\b(?:mirip|miripin|persis|plek|identik|identical|exact|exactly)\b/, TUNJUKNYA = /\b(?:(?:tolong|coba|bikin|buat|jadiin|edit|ubah|warna|warnanya|tone|tonenya|vibe|vibes|vibenya|make|it|look|my|photo)\s+)*(?:(?:sangat |lebih |se)?mirip(?:in)?(?: banget| bgt)?|persis(?: sama)?|plek(?: ketiplek)?|identik|exactly|samain|samakan|sama|ikutin|ikuti|tiru|contek|copy|match|kayak|kaya|kyk|kek|seperti|like|pakai|pake|use)(?:\s+(?:banget|bgt|persis|sama|dengan|kayak|kaya|seperti|like|to|the|warna|warnanya|tone|tonenya|vibe|vibes|vibenya|foto|fotonya|photo|gambar|contoh|contohnya|reference|referensi|ref|ini|itu|gini|gitu|this|that|one|di|yang|dong|ya))*(?![a-z])/gi;
  function mengikuti(r, teks, p) {
    const t = teks.toLowerCase(), sisa = teks.replace(TUNJUKNYA, ' ').replace(/^[\s,.]*(?:(?:tapi|tp|dan|but|and)\b)?[\s,.]*/i, '').trim(), kata = /[a-z]{2}/i.test(sisa) ? paham(sisa, p).filter(a => a.apa !== 'pesan') : [], warna = kata.filter(a => /^(s:|f:)/.test(a.apa)), k = /\b(?:dikit|sedikit|tipis|tipis-tipis|slightly|a bit)\b/.test(t) && !kata.some(a => a.kuat) ? 'dikit' : undefined;
    return { mau: [{ apa: 'acuan', r, mirip: MIRIP.test(t), kuat: k }, ...kata.filter(a => !/^(s:|f:|bebas|lain|batal|balik)/.test(a.apa))], catatan: warna.length ? `Warnanya diambil dari foto contoh, jadi ${gabung(warna.map(a => arti(a, p)))} tidak dipakai.` : '' };
  }
  // "ganti filter": cuma filternya yang diganti, editan lain tetap. Suasana atau nama filter di kalimat yang sama dipakai, kalau tidak ada suasana yang terakhir diminta yang dipertahankan
  function gantian(mau, p) {
    const g = mau.find(a => a.apa === 'ganti'); if (!g) return mau;
    const t = p.pintar, kini = p.gaya.ref?.filter, sisa = mau.filter(a => a.apa !== 'ganti' && a.apa !== 'bebas'); if (sisa.some(a => /^(s:|f:)/.test(a.apa))) return sisa.map(a => a.apa.startsWith('s:') ? { ...a, ganti: true } : a);
    if (g.ragu) return mau.filter(a => a !== g); // "ganti jadi biru": bukan soal filter
    const lalu = g.tadi && (t?.versi ?? []).findLast(f => f !== kini); if (g.tadi) return lalu ? [{ apa: 'f:' + lalu }, ...sisa] : [{ apa: 'batal' }];
    return [{ ...g, suasana: (t?.mau ?? []).filter(a => a.apa.startsWith('s:') && a.apa !== 's:natural' && a.apa !== 's:bw') }, ...sisa.filter(a => a.apa !== 'asing')];
  }
  // Isi fotonya barusan diubah, lalu "kegedean", "geser ke kiri", "jadiin anjing", "warnanya merah", atau "jelek": yang dimaksud benda yang tadi. Dikerjakan ulang dari foto sebelumnya, jadi yang salah tidak menumpuk
  const BENDANYA = /\b(?:kegedean|kekecilan|kebesaran|ketinggian|kejauhan|kedeketan|(?:ke)?kecil(?:in|kan)|gede(?:in|kan)|besar(?:in|kan)|perbesar|perkecil|geser(?:in|kan)?|pindah(?:in|kan)?|naik(?:in|kan)|turun(?:in|kan)|(?:deket|dekat|jauh|miring|balik|puter|putar)(?:in|kan)|(?:meng)?hadap|posisi\w*|ukuran\w*|bentuk\w*|satu lagi|dua lagi|tiga lagi|bigger|smaller|larger|move|rotate|flip|aneh|palsu|(?:kurang|ga|gak|nggak|tidak) (?:nyata|realistis|mirip|pas|rapi|nyatu))\b/, JADINYA = /^(?:warna(?:nya)? |(?:di)?ganti(?:in)? (?:warna(?:nya)? )?(?:jadi |sama |pake |ke )|jadi(?:in|kan)? |bikin jadi |make it )/, BUANGNYA = /^(?:hapus|ilangin|hilangin|buang|remove)(?: (?:aja|lagi|deh|dong|itu|it|that|yang tadi))*$/;
  function lanjutIsi(teks, p) {
    const t = p.pintar?.isi, tadi = p.pintar?.tadi ?? [], cuma = tadi.every(a => a.apa === 'isi'); if (!t || !tadi.some(a => a.apa === 'isi')) return null;
    const kecil = Perintah.rapikan(teks).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(), inti = kecil.replace(PEMANIS, ' ').replace(/\s+/g, ' ').trim(), ulangi = { di: '', apa: 'isi', kata: teks.trim(), dari: t };
    if (cuma && BATAL.test(inti) || t.aksi !== 'hapus' && BUANGNYA.test(kecil)) return [{ apa: 'batal' }];
    if (cuma && TIDAKSUKA.test(inti)) return [{ ...ulangi, kata: 'dibuat versi lain', acak: t.acak + 1 }];
    if (t.aksi !== 'hapus' && /^(?:mana|kemana|where|kok (?:ga|gak|nggak|belum) (?:ada|muncul|keliatan|kelihatan)|(?:ga|gak|nggak|belum) (?:ada|muncul|keliatan|kelihatan))\b/.test(kecil)) return [{ ...ulangi, kata: 'dibuat versi lain', acak: t.acak + 1 }]; // "mana burungnya?"
    if (cuma && (LAGI.test(inti) || KELEBIHAN.test(inti))) return [ulangi];
    const lain = paham(teks, p).filter(a => !/^(asing|luar|ulangi)$/.test(a.apa));
    if (BENDANYA.test(kecil) && lain.every(a => a.apa === 'isi' ? !/^(tambah|hapus)$/.test(a.aksi) || /\b(?:satu|dua|tiga) lagi\b/.test(kecil) : a.apa.startsWith('s:')) || t.aksi !== 'hapus' && JADINYA.test(kecil) && lain.every(a => a.apa[0] === '#' || a.apa === 'isi' || a.apa === 'ganti' && a.ragu)) return [ulangi];
    return null;
  }
  function lanjutan(teks, p) {
    const t = p.pintar, tadi = t?.tadi; if (!tadi?.length) return null;
    const rapat = x => x.replace(/\s+/g, ' ').trim(), kecil = rapat(Perintah.rapikan(teks).toLowerCase().replace(/[^a-z0-9 ]/g, ' ')), dikit = SEDIKIT.test(kecil), banget = BANYAK.test(kecil), inti = rapat(kecil.replace(PEMANIS, ' ').replace(SEDIKIT, ' ').replace(BANYAK, ' ')) || (dikit && /lebih|makin/.test(kecil) ? 'lagi' : ''); SEDIKIT.lastIndex = BANYAK.lastIndex = 0;
    const gaya = tadi.some(a => /^(s:|f:|bebas|kekuatan|acuan|ganti)/.test(a.apa)) && p.gaya.ref, takar = arah => gaya ? [{ apa: 'kekuatan', lanjut: arah, kuat: jepit(p.gaya.strength + arah * (dikit ? 10 : banget ? 35 : 20), 10, 100) }] : [{ apa: 'ulangi', hal: tangkapan(tadi, p), k: arah > 0 ? dikit ? 1.25 : banget ? 2 : 1.5 : dikit ? 0.75 : banget ? 0.25 : 0.5 }];
    const contohnya = t.mau?.find(a => a.apa === 'acuan'); if (contohnya && p.gaya.ref === contohnya.r && MIRIP.test(kecil)) return [{ ...contohnya, mirip: !/\b(?:terlalu|kemiripan|jangan)\b/.test(kecil) }];
    if (BATAL.test(inti)) return [{ apa: 'batal' }];
    if (TIDAKSUKA.test(inti)) return [{ apa: gaya ? 'lain' : 'batal' }];
    if (LAGI.test(inti)) return takar(1);
    if (KELEBIHAN.test(inti)) return takar(-1);
    if (/\b(?:juga|too|as well)\b/.test(kecil)) { const di = Perintah.baca(kecil.split(' ')).find(([l]) => TEMPAT[l.slice(1)] && l[0] === '@')?.[0], mau = di && tadi.filter(a => a.apa[0] === '#' || SIFAT[a.apa]?.[1]); if (mau?.length && !paham(teks, p).some(a => a.apa[0] === '#' || SIFAT[a.apa])) return mau.map(a => ({ ...a, di })); }
    return null;
  }
  // Suasana yang sama disebut lagi ("kurang sinematik", "jangan terlalu moody"): filternya tetap, takarannya yang berubah
  function sesuai(mau, teks, p) {
    const tadi = p.pintar?.mau; if (!mau.length || !p.gaya.ref || !tadi || !mau.every(a => a.apa.startsWith('s:') && tadi.some(b => b.apa === a.apa))) return mau;
    const arah = mau[0].batas || /\b(?:terlalu|kurang(?:i|in)|jangan|kebanyakan|too|less)\b/i.test(teks) ? -1 : /\b(?:kurang|lagi|lebih|makin|tambah\w*|more)\b/i.test(teks) ? 1 : 0;
    return arah ? [{ apa: 'kekuatan', lanjut: arah, kuat: jepit(p.gaya.strength + arah * 20, 10, 100) }] : mau;
  }

  /* ---------- halamannya ---------- */
  const CONTOH = ['Senja hangat', 'Moody gelap', 'Cerah natural'], el = (tag, isi = {}, ...anak) => { const e = Object.assign(document.createElement(tag), isi); e.append(...anak); return e; };
  const ikon = d => { const e = el('span', { className: 'ikon', innerHTML: `<svg aria-hidden="true" viewBox="0 0 24 24">${d}</svg>` }); return e.firstChild; }, KILAU = '<use href="#i-pintar"/>', ULANG = '<path d="M20 11a8 8 0 1 0-.7 4.500M20 5v6h-6"/>';
  // Yang putih selalu cuma satu, yaitu langkah berikutnya: Edit otomatis waktu kotaknya kosong, panah kirim begitu ada tulisannya
  A.kotak.append(el('style', { textContent: `
#pintar{display:flex;flex-direction:column;gap:12px}#pintar>*{flex:none}#pintar[hidden],#pintar [hidden]{display:none}
#maunya{display:flex;align-items:flex-end;gap:8px;padding:4px;border-radius:28px;background:var(--raise);box-shadow:inset 0 0 0 1px #ffffff1f;transition:box-shadow .2s}#maunya:has(#cerita:focus){box-shadow:inset 0 0 0 1.5px var(--on)}
#tambahfoto{flex:none;display:grid;place-items:center;width:44px;height:44px;margin-right:-8px;border-radius:50%;color:var(--dim);cursor:pointer;position:relative}#tambahfoto input{position:absolute;inset:0;opacity:0;cursor:pointer;font-size:0}#tambahfoto svg{width:23px;height:23px;pointer-events:none}#tambahfoto:focus-within{box-shadow:inset 0 0 0 1.5px var(--on)}
#pena{flex:none;display:grid;place-items:center;width:40px;height:44px;min-height:0;padding:0;margin-right:-8px;border-radius:50%;background:none;color:var(--dim)}#pena svg{width:21px;height:21px}#pena[aria-pressed=true]{color:var(--ink);box-shadow:inset 0 0 0 2px var(--ink)}
#coret{position:fixed;z-index:6;touch-action:none;cursor:crosshair;overflow:visible}#coret{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#coret path{fill:none;stroke:#0008;stroke-width:5px;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;pointer-events:none}#coret path+path{stroke:#fff;stroke-width:2.5px}
#tempelan{flex:1 0 100%;display:flex;align-items:center;gap:8px;margin:4px 0 2px;font-size:14px;font-weight:500}#tempelan img,#tempelan i{width:52px;height:56px;border-radius:12px;object-fit:cover;background:#ffffff14}#tempelan[aria-busy=true] i{display:grid;place-items:center}#tempelan i::after{content:"";width:18px;height:18px;border-radius:50%;border:2.5px solid #ffffff40;border-top-color:var(--on);animation:spin .8s linear infinite}#tempelan span{flex:1}#tempelan button{flex:none;width:44px;height:44px;min-height:0;padding:0;border-radius:50%;background:none;color:var(--dim)}#maunya:has(#tempelan:not([hidden])){flex-wrap:wrap;padding-left:8px;row-gap:0}#maunya:has(#tempelan:not([hidden])) #cerita{margin-left:4px}
#tangkap .foto{display:grid;grid-template-columns:44px 1fr;column-gap:8px;align-items:center}#tangkap .foto img{grid-row:1/3;width:44px;height:44px;border-radius:12px;object-fit:cover}#tangkap .foto small{align-self:end}#tangkap .foto b{align-self:start}
#cerita{flex:1;min-width:0;height:44px;max-height:104px;resize:none;padding:12px 0;border:0;outline:0;background:none;color:inherit;font:inherit;font-size:16px;line-height:20px;scrollbar-width:none}#cerita::placeholder{color:var(--dim)}
#kirim{flex:none;width:44px;height:44px;min-height:0;padding:0;border-radius:50%;background:#ffffff1a;color:var(--dim)}#maunya.isi #kirim{background:var(--on);color:var(--off)}
#maunya[aria-busy=true] #kirim svg{display:none}#maunya[aria-busy=true] #kirim::after{content:"";width:18px;height:18px;border-radius:50%;border:2.5px solid #ffffff40;border-top-color:var(--on);animation:spin .8s linear infinite}
#contohmau{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -12px;padding:2px 12px}#contohmau button{flex:none;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;font-size:14px;font-weight:500}#contohmau svg{width:18px;height:18px}#contohmau .main{font-weight:600}
#pesan{margin:0;padding:0;font-size:14px;line-height:1.45;color:var(--dim)}#pesan:empty{display:none}
#tangkap{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}#tangkap small{display:block;font-size:12px;line-height:1.35;color:var(--dim);overflow-wrap:anywhere}#tangkap b{display:block;margin-top:1px;font-size:14px;font-weight:600;line-height:1.35;overflow-wrap:anywhere}#tangkap li+li b{font-size:12px;font-weight:500;color:var(--dim)}
#bukan{margin:8px 0 0;gap:8px;background:#ff9a8a1f;box-shadow:inset 0 0 0 1px #ff9a8a80;font-size:14px}#bukan svg{width:18px;height:18px;color:var(--bad)}#tangkap .foto :is(#bukan,.beres){grid-column:2;justify-self:start}#tangkap .beres{margin-top:8px}
#langkah{list-style:none;margin:0;padding:0 12px;border-radius:16px;background:#ffffff0d}#langkah li+li{border-top:1px solid #ffffff14}#langkah .switch,#belajar,#izinkirim{gap:12px;min-height:56px;padding:8px 0}#langkah b,#belajar b,#izinkirim b{display:block;font-size:14px;font-weight:600;line-height:1.3}#langkah small,#belajar small,#izinkirim small{display:block;margin-top:2px;font-size:12px;line-height:1.35;color:var(--dim)}#langkah input,#belajar input,#izinkirim input{flex:none}
#belajar,#izinkirim{padding:0}#belajar b,#izinkirim b{font-size:14px;font-weight:500}
#hasil{position:absolute;grid-row:2/3;grid-column:1/-1;left:50%;top:50%;z-index:2;display:grid;justify-items:center;gap:12px;min-width:104px;padding:16px 24px;border-radius:12px;background:#141414d9;white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,-50%)}#hasil[hidden]{display:none}#hasil i{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--ok);color:var(--off)}#hasil.gagal i{background:var(--bad)}#hasil svg{width:22px;height:22px;stroke-width:2.75}
@media(min-width:860px){.stage:not([hidden])~#hasil{grid-column:1/2}#cerita{font-size:14px}#contohmau{flex-wrap:wrap;margin:0;padding:0}#contohmau button{min-height:36px;padding:0 12px}#langkah .switch{min-height:48px;padding:8px 0}}
@media(prefers-reduced-motion:reduce){#maunya{transition:none}}` }));
  // Ketikan yang dipelajari. Sakelarnya nyala dari awal dan selalu kelihatan sebelum ada yang terkirim, sekali dimatikan tetap mati. Email, nomor, tautan, dan akun dibuang dulu di sini. Dikirim waktu fotonya disimpan, waktu mengetik lagi,
  // atau waktu halamannya ditutup, supaya setelannya yang benar-benar dipakai. Fotonya tidak pernah ikut. Hasil bacaannya dari tulisan yang sudah dibersihkan juga: nomor telepon bisa terbaca sebagai angka kekuatan
  // Tombol "Bukan ini maksudku" menandai ketikannya salah tangkap (setelan.salah = 1), dan ketikan persis sesudahnya itu kalimat pembetulnya (setelan.ralat = 1). Yang bertanda itu dipelajari duluan
  let antre = null, akhir = null; // akhir = yang terakhir terkirim, masih bisa ditandai
  const izin = () => false; // ketikan tidak dikirim ke mana pun
  const polos = t => t.replace(/\S+@\S+|@\w+|(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|id|net|org|io|me|co|app|my|link|ly)\b\S*|\+?\d(?:[\s().-]?\d){5,}/gi, ' ').replace(/\s+/g, ' ').trim();
  const setelan = p => ({ ...(p.gaya.ref?.filter && { filter: p.gaya.ref.filter, kekuatan: p.gaya.strength }), ...Object.fromEntries(Object.entries(p.adj).filter(([n, v]) => typeof v === 'number' && v !== (A.bawaan[n] ?? 0))) });
  function titip(p, salah) { // p = foto yang baru disimpan
    const a = salah ? antre ?? akhir : antre, f = a?.foto.deref(); if (!a || p && p !== f) return;
    antre = null; akhir = a; if (!izin()) return;
  }
  addEventListener('pagehide', () => titip());
  const cerita = el('textarea', { id: 'cerita', rows: 1, maxLength: 240, placeholder: 'Mau diedit gimana?', enterKeyHint: 'go' }), kirim = el('button', { id: 'kirim', type: 'submit' }, ikon('<path d="M12 19V5M6 11l6-6 6 6"/>')), oto = el('button', { id: 'oto', type: 'button', onclick: () => jalankan('', ulang) });
  cerita.setAttribute('aria-label', 'Ceritakan hasil edit yang kamu mau'); cerita.setAttribute('autocomplete', 'off'); kirim.setAttribute('aria-label', 'Edit sesuai tulisan');
  // Foto contoh. Dibaca begitu dipilih, jadi begitu dikirim tinggal dipakai. Cuma dipakai di perangkat ini: yang dikirim titip() tetap tulisannya saja
  let tempel = null; const berkas = el('input', { type: 'file', accept: 'image/*,.heic,.heif', id: 'fotomau', onchange: () => { const f = berkas.files[0]; berkas.value = ''; if (f) pasangFoto(f); } }), tombolFoto = el('label', { id: 'tambahfoto', title: 'Tempel foto contoh' }, berkas, ikon('<use href="#i-tiru"/>')), tempelan = el('div', { id: 'tempelan', hidden: true });
  berkas.setAttribute('aria-label', 'Tempel foto contoh');
  function pasangFoto(f) {
    const t = tempel = { janji: A.acuan(f) }; tampil(); cerita.focus({ preventScroll: true });
    t.janji.then(r => { t.r = r; }, e => { if (tempel === t) tempel = null; A.toast(e.message, true); }).finally(tampil);
  }
  const lepasFoto = () => { tempel = null; tampil(); }, buang = el('button', { type: 'button', onclick: lepasFoto }, ikon('<path d="m7 7 10 10M17 7 7 17"/>')); buang.setAttribute('aria-label', 'Lepas foto contoh');
  cerita.onpaste = e => { const f = [...e.clipboardData?.files ?? []].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); pasangFoto(f); } };
  /* ---------- pena: menandai tempat di fotonya ---------- */
  // Lingkari atau ketuk tempatnya, lalu tulis maunya. Garisnya disimpan 0..1 dari fotonya, jadi tetap di tempatnya walau layarnya berubah.
  // Lapisannya ditaruh di luar panggung, supaya goresannya tidak ikut menggeser foto atau menyenggol tulisan
  const NS = 'http://www.w3.org/2000/svg', lapis = document.createElementNS(NS, 'svg'), bayang = document.createElementNS(NS, 'path'), jejak = document.createElementNS(NS, 'path');
  let tanda = null, goresan = null, letak = '';
  lapis.id = 'coret'; lapis.setAttribute('viewBox', '0 0 1 1'); lapis.setAttribute('preserveAspectRatio', 'none'); lapis.append(bayang, jejak);
  // Seperti pensil: garisnya mengikuti jari, dihaluskan lewat titik tengah, dan tidak menutup sendiri
  const xy = ([u, v]) => `${u.toFixed(4)} ${v.toFixed(4)}`, goreskan = g => g.length < 3 ? `M${g.map(xy).join('L')}` : `M${xy(g[0])}${g.slice(1, -1).map((a, i) => `Q${xy(a)} ${xy([(a[0] + g[i + 2][0]) / 2, (a[1] + g[i + 2][1]) / 2])}`).join('')}L${xy(g.at(-1))}`;
  const lukisTanda = () => { const d = tanda?.garis.map(goreskan).join('') ?? ''; bayang.setAttribute('d', d); jejak.setAttribute('d', d); };
  const titik = e => { const r = lapis.getBoundingClientRect(); return [jepit((e.clientX - r.left) / r.width, 0, 1), jepit((e.clientY - r.top) / r.height, 0, 1)]; };
  lapis.onpointerdown = e => { if (!e.isPrimary || sibuk) return; e.preventDefault(); lapis.setPointerCapture(e.pointerId); tanda.coba = false; goresan = [titik(e)]; tanda.garis.push(goresan); lukisTanda(); };
  lapis.onpointermove = e => {
    if (!goresan || !e.isPrimary) return;
    const semua = e.getCoalescedEvents?.() ?? [], lama = goresan.length; // jari yang cepat tetap jadi lengkung, bukan patah-patah
    for (const x of semua.length ? semua : [e]) { const [u, v] = titik(x), [a, b] = goresan.at(-1); if (Math.hypot(u - a, v - b) > 0.004) goresan.push([u, v]); }
    if (goresan.length > lama) lukisTanda();
  };
  lapis.onpointerup = lapis.onpointercancel = () => {
    if (!goresan) return;
    // Cuma diketuk: dijadikan lingkaran kecil di situ
    if (goresan.every(([u, v]) => Math.hypot(u - goresan[0][0], v - goresan[0][1]) < 0.015)) { const [u, v] = goresan[0], r = lapis.getBoundingClientRect(), R = Math.max(r.width, r.height) * 0.045; goresan.splice(0, goresan.length, ...Array.from({ length: 17 }, (_, i) => [jepit(u + Math.cos(i / 8 * Math.PI) * R / r.width, 0, 1), jepit(v + Math.sin(i / 8 * Math.PI) * R / r.height, 0, 1)])); }
    goresan = null; lukisTanda(); tampil();
  };
  const kotakTanda = () => { const t = tanda?.garis.flat(); if (!t?.length) return null; const u = t.map(a => a[0]), v = t.map(a => a[1]); return { garis: tanda.garis, kotak: [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)] }; };
  function ikuti() {
    if (!tanda) return;
    if (!form.offsetParent || tanda.foto !== A.foto()) return tutupPena();
    const v = document.getElementById('view').getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(), k = `left:${v.left}px;top:${v.top}px;width:${v.width}px;height:${v.height}px;clip-path:inset(${Math.max(0, s.top - v.top)}px ${Math.max(0, v.right - s.right)}px ${Math.max(0, v.bottom - s.bottom)}px ${Math.max(0, s.left - v.left)}px)`;
    if (k !== letak) lapis.style.cssText = letak = k;
    requestAnimationFrame(ikuti);
  }
  function tutupPena() { if (!tanda) return; tanda = goresan = null; lapis.remove(); letak = ''; pena.setAttribute('aria-pressed', false); tampil(); }
  const pena = el('button', { id: 'pena', type: 'button', title: 'Tandai tempat di foto', onclick: () => {
    if (tanda) return tutupPena();
    cerita.blur(); tanda = { foto: A.foto(), garis: [] }; lukisTanda(); document.body.append(lapis); pena.setAttribute('aria-pressed', true); ikuti(); tampil();
  } }, ikon('<path d="M4 20l1-4L16 5l3 3L8 19zM13.500 7.500l3 3"/>'));
  pena.setAttribute('aria-label', 'Tandai tempat di foto dengan pena');
  const form = el('form', { id: 'maunya', onsubmit: e => { e.preventDefault(); const t = cerita.value.trim(); if (t || tempel) jalankan(t); else cerita.focus(); } }, tombolFoto, pena, tempelan, cerita, kirim);
  const contoh = el('div', { id: 'contohmau' }, oto, ...CONTOH.map(t => el('button', { type: 'button', textContent: t, onclick: () => { cerita.value = t; jalankan(t); } }))), pesan = el('p', { id: 'pesan' }), tangkap = el('ul', { id: 'tangkap' }), daftar = el('ul', { id: 'langkah' });
  const setuju = el('input', { type: 'checkbox', checked: izin(), onchange: () => { izin(setuju.checked); tampil(); } }), belajar = el('label', { id: 'belajar', className: 'switch' }, el('span', {}, el('b', { textContent: 'Bantu RupaMind belajar' }), el('small', { textContent: 'Tulisan dan setelannya dikirim supaya dia makin paham. Fotonya tidak ikut.' })), setuju);
  setuju.setAttribute('role', 'switch'); daftar.setAttribute('aria-label', 'Yang diubah'); tangkap.setAttribute('aria-label', 'Yang ditangkap dari tulisanmu'); tangkap.setAttribute('aria-live', 'polite');
  pesan.setAttribute('role', 'status'); cerita.oninput = () => tampil(); cerita.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  // Izin mengirim foto ke AI baru muncul sesudah pernah diberikan, supaya bisa dicabut
  A.kotak.append(form, contoh, tangkap, pesan, daftar);

  const bisaTandai = t => !sibuk && !!t && izin() && (antre ?? akhir)?.asal === t, bukan = el('button', { id: 'bukan', type: 'button', textContent: 'Bukan ini maksudku', onclick: () => { (antre ?? akhir).salah = true; titip(null, true); tampil(); } });
  bukan.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true"><use href="#i-nope"/></svg>');
  const ubah = Ubah(A, el), hapus = HapusLokal(A);
  let sibuk = false, ulang = false; // ulang = sudah ada hasilnya, jadi tombolnya memberi versi yang lain
  // Yang diganti orangnya sendiri sesudahnya (filter lain, mask dihapus) tidak ditulis lagi
  const masih = (p, l) => l.patok ? !l.on || p.gaya.patok?.[l.patok[0]] === l.patok[1] : l.gaya ? !l.on || p.gaya.ref === l.gaya.ref : l.ikut ? p.pintar.langkah.some(x => x.gaya && x.on && p.gaya.ref === x.gaya.ref) : !Object.entries(l.part ?? {}).some(([id, x]) => x.bentuk && !p.part[id]);
  const nyala = (p, l) => { const m = Object.entries(l.part ?? {}).find(([, x]) => x.bentuk); return m ? !p.part[m[0]]?.off : l.on; };
  function tampil() {
    const p = A.foto(), t = p?.pintar, isi = (t?.langkah ?? []).filter(l => masih(p, l));
    ulang = isi.some(l => l.gaya);
    const ada = !!(cerita.value.trim() || tempel); tempelan.hidden = !tempel; tombolFoto.hidden = !!tempel; berkas.disabled = sibuk; tempelan.setAttribute('aria-busy', !!tempel && !tempel.r);
    if (tempel) tempelan.replaceChildren(tempel.r ? el('img', { src: tempel.r.thumb, alt: '' }) : el('i'), el('span', { textContent: 'Foto contoh' }), buang);
    form.classList.toggle('isi', ada && !sibuk); form.setAttribute('aria-busy', sibuk); cerita.disabled = sibuk;
    cerita.style.height = ''; if (cerita.scrollHeight > 44) cerita.style.height = cerita.scrollHeight + 'px';
    if (oto.dataset.isi !== String(ulang)) { oto.dataset.isi = ulang; oto.replaceChildren(ikon(ulang ? ULANG : KILAU), ulang ? 'Versi lain' : 'Edit otomatis'); }
    oto.className = ada || ulang ? '' : 'main'; for (const b of contoh.children) b.disabled = sibuk;
    const kata = (isi.length || t?.catatan ? t?.kata ?? [] : []).slice(0, t?.catatan ? 1 : 2); tangkap.hidden = !kata.length; // yang terbaru paling atas, persis di bawah kotaknya
    tangkap.replaceChildren(...kata.map(([tulisan, maksud, foto], i) => el('li', { className: foto ? 'foto' : '' }, ...(foto ? [el('img', { src: foto, alt: 'Foto contohmu' })] : []), el('small', { textContent: `Kamu: ${tulisan || 'foto contoh'}` }), el('b', { textContent: maksud ? `Ditangkap: ${maksud}` : 'Belum ketangkap maksudnya' }), ...(!i && maksud && bisaTandai(tulisan) ? [(antre ?? akhir).salah ? el('small', { className: 'beres', textContent: 'Sudah ditandai. Coba tulis lagi maksudmu dengan kata lain.' }) : bukan] : []))));
    pena.disabled = sibuk;
    cerita.placeholder = tangkap.querySelector('.beres') ? 'Maksudnya gimana?' : tempel ? 'Tambah pesan (boleh kosong)' : tanda?.garis.length ? 'Di situ mau diapain?' : isi.length ? 'Kurang apa lagi?' : 'Mau diedit gimana?';
    daftar.hidden = !isi.length; pesan.textContent = tanda && !sibuk && !(tanda.coba && t?.catatan) ? tanda.garis.length ? 'Sudah ditandai. Sekarang tulis maunya.' : 'Coret atau lingkari tempatnya di foto.' : t?.catatan ?? (isi.length ? '' : 'Filter, cahaya, warna, dan masking-nya diatur sesuai foto kamu. Semuanya masih bisa diubah sendiri.');
    daftar.replaceChildren(...isi.map(l => {
      const teks = el('span', {}, el('b', { textContent: l.nama }), el('small', { textContent: l.isi }), ...(l.foto?.length ? [el('small', {}, 'Foto bendanya: ', ...l.foto.flatMap(([o, a], i) => [i ? ', ' : '', el('a', { href: a, target: '_blank', rel: 'noopener', textContent: o })]), ' (CC BY 2.0, dipotong)')] : []));
      if (l.tetap) return el('li', {}, el('div', { className: 'switch' }, teks));
      const s = el('input', { type: 'checkbox', checked: nyala(p, l), disabled: sibuk, onchange: () => ganti(l) }); s.setAttribute('role', 'switch');
      return el('li', {}, el('label', { className: 'switch' }, teks, s));
    }));
  }
  const salin = l => ({ ...l, adj: l.adj && { ...l.adj }, campur: l.campur?.slice(), part: l.part && Object.fromEntries(Object.entries(l.part).map(([id, s]) => [id, { ...s, v: s.v?.slice(), x: s.x && { ...s.x } }])) }); // yang lama masih dipakai Urungkan
  async function kunci(kerja) {
    if (sibuk) return;
    sibuk = true; hasil.hidden = true; A.kunci(true); tampil(); let jadi;
    try { jadi = await kerja(); } catch (e) { jadi = false; console.error(e); A.toast(A.alasan(e), true); }
    finally { sibuk = false; A.kunci(false); A.kabar(''); A.selesaiGambar(); A.ui(); A.paint(); }
    if (typeof jadi === 'boolean') tandai(jadi);
  }
  // Sesudah mengedit: centang hijau kalau fotonya berubah, silang merah kalau tidak jadi (alasannya di #pesan). Di kotak yang sama dengan putaran prosesnya.
  // Yang bergerak cuma opacity dan transform, jadi tetap mulus selagi fotonya digambar
  const hasil = el('div', { id: 'hasil', hidden: true }); hasil.setAttribute('role', 'status'); document.getElementById('work').after(hasil);
  function tandai(ok) {
    hasil.className = ok ? '' : 'gagal'; hasil.hidden = false; hasil.replaceChildren(el('i', {}, ikon(ok ? '<path d="m6 12.500 4 4 8-9"/>' : '<path d="m7 7 10 10M17 7 7 17"/>')), ok ? 'Selesai' : 'Belum berhasil');
    const diam = matchMedia('(prefers-reduced-motion:reduce)').matches, di = (s, x = 0) => `translate(-50%,-50%) translateX(${x}px) scale(${diam ? 1 : s})`, lama = ok ? 1100 : 1600;
    hasil.getAnimations({ subtree: true }).forEach(a => a.cancel());
    const a = hasil.animate([{ opacity: 0, transform: di(.92) }, { opacity: 1, transform: di(1), offset: 180 / lama }, { opacity: 1, transform: di(1), offset: 1 - 220 / lama }, { opacity: 0, transform: di(1) }], { duration: lama, easing: 'ease-out' });
    a.onfinish = () => { hasil.hidden = true; };
    if (!diam) hasil.firstChild.animate(ok ? [{ transform: 'scale(.5)' }, { transform: 'scale(1.12)', offset: .6 }, { transform: 'none' }] : [0, -5, 5, -3, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: ok ? 320 : 360, delay: ok ? 60 : 160, easing: 'ease-out', fill: 'backwards' });
  }
  const ganti = l => kunci(async () => {
    const p = A.foto(), i = p.pintar.langkah.indexOf(l), on = !nyala(p, l); A.commit();
    const semua = p.pintar.langkah.map(salin), x = semua[i], kerja = async () => { pasang(p, x, on); if (l.gaya || l.patok) await A.selesai(p); };
    p.pintar = { ...p.pintar, langkah: semua };
    if (!l.gaya) await kerja();
    else {
      for (const y of semua) if (y.ikut && !y.on) { y.padam = true; pasang(p, y, true); } // hitungan editornya bagian dari filternya, jadi dilepas utuh
      await teguh(p, semua, kerja);
      if (on) for (const y of semua) if (y.padam) { y.padam = false; pasang(p, y, false); }
    }
    A.siapkan(p);
  });
  const sebutAlat = Alat(A), paham = (teks, p) => { const { mau, topeng, sisa } = sebutAlat(Perintah.tutup(teks), p); return Perintah.buka([...mau, ...(sisa ? Perintah.paham(sisa).filter(a => a.apa !== 'asing' || !mau.length).map(a => topeng ? { ...a, topeng } : a) : [])]); };
  const MUKA = /kaca ?mata|kumis|jenggot|brewok|masker|cadar|anting|tindik|make ?up|lipstik|tato|muka|wajah|mata\b|hidung|bibir|gigi|glasses|beard|face/i; // selain yang ini, menambah atau menghapus benda tidak boleh mengganti muka
  const HAPUSINI = /^(?:(?:tolong|coba|please) )?(?:di ?)?(?:hapus(?:in|kan)?|apus(?:in)?|hilang(?:in|kan)|ilang(?:in|kan)|buang|singkirin|remove|delete|erase)(?: (?:ini|itu|yang|ditandai|dilingkari|benda(?:nya)?|this|it|dong|aja|ya|deh))*[.!]*$/;
  // Keluhan dibaca otak kedua (keluh.js), asal tidak ada nama fitur yang disebut
  let keluh = null, muatKeluh = null;
  const siapKeluh = () => muatKeluh ??= A.berkas('keluh.bin', 'RupaMind').then(b => { keluh = Keluh(b); }).catch(e => { muatKeluh = null; console.error(e); });
  const keluhkan = (teks, p) => { const m = paham(teks, p); return keluh && !sebutAlat(teks, p).mau.length ? keluh(teks, m, t => paham(t, p)) : m; };
  const maksud = (teks, p) => { const l = lanjutIsi(teks, p) ?? lanjutan(teks, p), b = l ?? (p.gaya.ref && TIDAKSUKA.test(teks.toLowerCase().trim()) ? [{ apa: 'ganti' }] : keluhkan(teks, p)); return l ?? (b.some(a => a.apa === 'ganti') ? gantian(b, p) : sesuai(b, teks, p)); };
  async function gantiIsi(p, hasil, t, ket, dari) {
    A.commit(); const z = await A.tukar(p, hasil), langkah = (p.pintar?.langkah ?? []).filter(l => !dari || l.isiFoto !== dari).map(salin);
    langkah.push({ nama: 'Isi foto', isi: ket, on: true, tetap: true, isiFoto: t });
    z.pintar = { versi: [], ...p.pintar, langkah, isi: t, baju: undefined }; if (antre) antre.foto = new WeakRef(z);
    return z;
  }
  // Isi fotonya diubah AI. Kembali fotonya yang baru, sudah memakai semua setelan yang lama. Kalau tidak jadi, alasannya di catatan
  async function ubahIsi(p, isi, teks, sendirian, catatan, kabar, tanda) {
    const kini = p.pintar?.isi, dari = isi[0].dari, kalimat = dari ? isi[0].kata : sendirian ? teks : isi.map(a => a.kata).join(' dan '), utuh = dari ? isi[0].acak ? dari.kalimat : `${dari.kalimat}. ${kalimat}`.slice(-240) : kalimat, salah = larang(utuh), badan = salah === 'badan'; // badan, rambut, model baju: tidak dikerjakan di aplikasi
    if (salah && !badan) { catatan.push(ubah.DITOLAK[salah] ?? ubah.DITOLAK.orang); return p; }
    tanda ||= dari?.tanda; // koreksinya tetap di tempat yang tadi ditandai
    // Menghapus yang dilingkari dicoba di sini dulu: kalau hasilnya meyakinkan, fotonya tidak perlu dikirim
    if (!A.berat.max() && tanda && !dari && !badan && isi.every(a => a.aksi === 'hapus')) {
      let h; try { h = await hapus(p, p.blob, tanda, kabar); } catch (e) { console.error(e); }
      if (h) return gantiIsi(p, h.blob, { kalimat: utuh, aksi: 'hapus', blob: p.blob, acak: 0, tanda }, `${huruf(utuh)}. Batalkan lewat Urungkan.`);
    }
    await A.berat.siap; if (!A.berat.max()) { catatan.push('Yang ini cuma bisa di versi Max. Pilih versinya di halaman awal.'); return p; }
    if (badan || A.berat.orangnya(isi.map(a => a.aksi), utuh)) { catatan.push('Badan, rambut, dan baju orang tidak diubah di aplikasi ini. Warna baju tetap bisa diganti kalau bajunya kelihatan jelas.'); return p; }
    const blob = dari?.blob ?? p.blob, acak = isi[0].acak ?? 0; let h;
    try { h = await ubah.kerjakan(blob, isi[0].acak ? utuh : kalimat, { tadi: dari && !isi[0].acak ? dari.kalimat : '', sudah: dari ? '' : kini?.kalimat ?? '', acak, kabar, tanda, jagaMuka: badan || isi.every(a => a.aksi === 'tambah' || a.aksi === 'hapus') && !MUKA.test(utuh), utuh: badan }); }
    catch (e) { if (e.kode === 'jahat') ubah.tolak(); if (!e.kode) console.error(e); catatan.push(e.kode ? e.message : A.alasan(e)); return p; }
    const z = await gantiIsi(p, h.blob, { kalimat: utuh, aksi: dari?.aksi ?? isi.at(-1).aksi, blob, acak, tanda }, `${huruf(utuh)}. Batalkan lewat Urungkan.`, dari);
    return z;
  }
  // Ubah Pose: kepalanya diputar utuh di perangkat ini, badannya diam. Gagal = alasannya di catatan
  async function ubahPose(p, a, catatan, kabar) {
    kabar('Memasang jaring'); let h; try { h = await (await A.pose()).kerjakan(p, a.mau); } catch (e) { if (e.constructor !== Error) console.error(e); catatan.push(A.alasan(e)); return p; }
    A.commit(); const z = await A.tukar(p, h.blob), langkah = (p.pintar?.langkah ?? []).map(salin); z.paku = h.paku;
    langkah.push({ nama: 'Ubah Pose', isi: `${huruf(arti(a, p))}. Batalkan lewat Urungkan.`, on: true, tetap: true });
    z.pintar = { versi: [], ...p.pintar, langkah }; if (antre) antre.foto = new WeakRef(z); return z;
  }
  // Benda ditambahkan di perangkat ini, dari foto benda asli (boneka/): tanpa jatah, fotonya tidak dikirim. Kembali null kalau bukan urusannya, jadi diserahkan ke FLUX
  let benda = null; const ambilBenda = () => benda ??= A.skrip('benda3.js', 'Benda RupaMind').then(() => BendaRupa(A, Perintah)).catch(e => { benda = null; throw e; });
  async function pasangBenda(p, teks, lanjut, catatan, kabar) {
    let h; try { kabar('Menyiapkan bendanya'); const B = await ambilBenda(); if (!(lanjut ? B.lanjut(p, teks, lanjut.bebas) : B.punya(teks))) return null; kabar('Memasang bendanya'); h = await B.kerjakan(p, teks); }
    catch (e) { console.error(e); if (!lanjut) return null; catatan.push(A.alasan(e)); return p; }
    if (!h.blob && !h.kosong) { if (!lanjut) { alasanBenda = h.kata; return null; } catatan.push(h.kata); return p; }
    A.commit(); const z = await A.tukar(p, h.blob ?? h.kosong.blob), langkah = (p.pintar?.langkah ?? []).filter(l => !l.benda).map(salin); z.adegan = h.adegan;
    if (h.blob) langkah.push({ nama: 'Benda', isi: 'Masih bisa diatur: ketik "kecilin", "geser ke kiri", "ganti warnanya", atau "hapus". Batalkan lewat Urungkan.', on: true, tetap: true, benda: true, foto: h.foto });
    z.pintar = { versi: [], ...p.pintar, langkah }; catatan.push(h.kata); if (antre) antre.foto = new WeakRef(z); return z;
  }
  let alasanBenda = '';
  // Warna baju diganti di perangkat ini: tanpa jatah, fotonya tidak dikirim
  async function gantiBaju(p, daftar, tanda, catatan, kabar) {
    let sudah = false;
    for (const { s, kata } of daftar) {
      if (s.tanya) { catatan.push('Sebut warnanya, misalnya "ganti warna baju jadi biru".'); continue; }
      // "jadi biru aja" sesudah "jadi merah": dari baju aslinya lagi, bukan ditimpa di atas merahnya
      const dulu = p.pintar?.baju, ulang = dulu?.hasil === p.blob && `${dulu.bagian}` === `${s.bagian}` && dulu.siapa === s.siapa, asal = ulang ? dulu.asal : p.blob;
      let h; try { h = await ubah.warnai(asal, s, { tanda, kabar }); }
      catch (e) {
        if (e.kode !== 'susah') { if (!e.kode) console.error(e); catatan.push(e.kode ? e.message : A.alasan(e)); continue; }
        // Yang tidak bisa rapi di sini diserahkan ke ubahIsi
        const siapa = typeof s.siapa === 'number' ? `orang ke-${s.siapa + 1} dari kiri` : { kiri: 'orang paling kiri', kanan: 'orang paling kanan', tengah: 'orang yang di tengah', semua: 'semua orang' }[s.siapa] ?? 'orangnya';
        const z = await ubahIsi(p, [{ apa: 'isi', aksi: 'ganti', kata: `ganti ${s.bagian.join(' dan ')} ${siapa} jadi warna ${s.nama}` }], '', false, catatan, kabar, tanda); sudah ||= z !== p; p = z; continue;
      }
      if (!sudah) { sudah = true; A.commit(); }
      const z = await A.tukar(p, h.blob), langkah = (p.pintar?.langkah ?? []).filter(l => !ulang || l.baju !== dulu).map(salin), t = { bagian: s.bagian, siapa: s.siapa, asal, hasil: z.blob };
      langkah.push({ nama: 'Warna baju', isi: `${huruf(kata.trim())}. Batalkan lewat Urungkan.`, on: true, tetap: true, baju: t });
      z.pintar = { versi: [], ...p.pintar, langkah, baju: t }; p = z; if (antre) antre.foto = new WeakRef(z);
    }
    return p;
  }
  const jalankan = (teks, lain) => {
    // Diperiksa sebelum apa pun dikerjakan, dan tulisannya tidak ikut dikirim untuk belajar
    const salah = teks && (larang(teks) || larang(Perintah.rapikan(teks))); // salah ketik juga: "hpus bajunya"
    if (salah === 'jahat' || salah === 'diri') { cerita.value = ''; tampil(); if (salah === 'jahat') ubah.tolak(); else ubah.temani(); return; }
    return kunci(() => jalan(teks, lain));
  };
  // "naga main raket", "sapi di kiri": kalimatnya cuma menyebut barangnya dan tidak ada arti lain yang ketemu, jadi maksudnya minta ditambahin
  const cumaBarang = (teks, mau) => { if (!mau?.every(a => /^(asing|luar)$/.test(a.apa))) return false; const w = teks.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim().split(/ +/); return [3, 2, 1].some(n => w.length >= n && /^(hewan|makhluk|kendaraan)$/.test(Perintah.cari(w.slice(0, n).join(' '))?.k)); };
  const jalan = async (teks, lain) => {
    const lamaFoto = A.foto(), lama = lamaFoto.pintar; let p = lamaFoto; const kabar = t => A.kabar(t, p), acuan = !lain && tempel; if (acuan && !acuan.r) { kabar('Membaca foto contohnya'); if (!await acuan.janji.catch(() => null)) return false; }
    kabar('Membaca fotonya'); await siapKeluh(); await A.selesai(p); // perintahnya dicocokkan dengan isi fotonya, jadi yang mengetik cepat ditunggu dulu
    const tandanya = !lain && kotakTanda(), baju = !lain && !acuan && teks ? ubah.pisahBaju(teks, lama?.baju) : null;
    const ikut = acuan && mengikuti(acuan.r, teks, p); let mau = lain ? lama.mau : ikut ? ikut.mau : baju ? baju.sisa ? maksud(baju.sisa, p) : [] : teks ? maksud(teks, p) : null; if (!lain && mau && larang(teks)) mau = mau.map(a => a.apa === 'luar' ? { ...a, apa: 'isi', kata: teks } : a); cerita.blur();
    // Yang dilingkari lalu cuma "hapus ini": bendanya sudah ditunjuk penanya, jadi tidak perlu disebut
    if (!lain && !baju && tandanya && HAPUSINI.test(teks.toLowerCase().trim())) mau = [{ apa: 'isi', aksi: 'hapus', kata: teks }];
    if (!lain && !baju && !ikut && !tandanya && teks && !larang(teks) && cumaBarang(teks, mau)) { teks = 'tambahin ' + teks; mau = [{ apa: 'isi', aksi: 'tambah', kata: teks }]; }
    // Ditandai pena, atau soal badan dan rambut: yang tidak bisa dikerjakan di sini dikerjakan AI
    if (!lain && !baju && teks && mau && (tandanya || larang(teks) === 'badan') && mau.every(a => /^(isi|luar|asing|bebas)$/.test(a.apa) && !a.dari)) mau = [{ apa: 'isi', aksi: mau.find(a => a.aksi)?.aksi ?? 'ganti', kata: teks }];
    const kata = lain || !teks && !ikut ? lama?.kata : [[teks, tangkapan([...baju?.daftar ?? [], ...mau ?? []], p), acuan?.r?.thumb], ...lama?.kata ?? []].slice(0, 2), giliran = (lama?.giliran ?? 0) + 1, tadi = mau ?? [{ apa: 'bebas' }];
    if (teks && !lain && !CONTOH.includes(teks)) { titip(); const t = polos((mau ?? []).reduce((s, a) => a.apa === 'teks' && a.isi ? s.replace(a.isi, '...') : s, teks)); /* isi tulisannya punya orangnya, tidak ikut dikirim */ antre = izin() && t.length > 1 ? { tulisan: t, dibaca: (ikut ? ikut.mau : maksud(t, p)).map(a => a.apa + (a.di ?? '') + (a.kuat ? '~' + a.kuat : '')).join(';').slice(0, 400), foto: new WeakRef(p), setelan: null, asal: teks, ralat: akhir?.salah } : null; if (!antre) akhir = null; }
    if (mau?.[0]?.apa === 'batal') { A.urung(); p.pintar = { langkah: [], versi: [], ...p.pintar, kata, catatan: '' }; cerita.value = ''; return; }
    if (mau?.[0]?.apa === 'lain') { lain = true; mau = lama.mau; }
    // Benda yang ada di katalog dikerjakan di sini. Yang lain, yang kalimatnya tidak dipahami utuh, atau yang tidak dapat tempat, diserahkan ke AI seperti biasa
    const tambah = !!mau?.length && mau.every(a => a.apa === 'isi' && a.aksi === 'tambah' && !a.dari), catatanIsi = []; alasanBenda = '';
    if (teks && !lain && !baju && !acuan && !tandanya && mau && (p.adegan && !larang(teks) || tambah && !A.berat.max())) {
      const z = p.adegan && !tambah && await pasangBenda(p, teks, { bebas: mau.every(a => /^(isi|luar|asing|pesan|bebas)$/.test(a.apa)) }, catatanIsi, kabar) || tambah && await pasangBenda(p, teks, null, catatanIsi, kabar);
      if (z) { z.pintar = { langkah: [], versi: [], ...z.pintar, kata, giliran, catatan: catatanIsi.join(' ') }; if (z !== p) { tutupPena(); cerita.value = ''; } return z !== p; }
    }
    if (mau && !mau.length && !baju) { A.commit(); p.pintar = { langkah: [], versi: [], ...lama, kata, catatan: `Belum paham maksudnya. Coba sebut suasana atau yang mau diubah, misalnya "${CONTOH[0].toLowerCase()}", "langitnya lebih biru", atau "mukanya terangin dikit".` }; return false; }
    const isi = (!lain && mau?.filter(a => a.apa === 'isi')) || [], pose = (!lain && mau?.filter(a => a.apa === 'pose')) || [];
    if (pose.some(a => a.halaman)) { cerita.value = ''; tampil(); setTimeout(() => A.halamanPose()); return; }
    if (isi.length || baju || pose.length) {
      mau = mau.filter(a => a.apa !== 'isi' && a.apa !== 'pose');
      if (baju) p = await gantiBaju(p, baju.daftar, tandanya, catatanIsi, kabar);
      for (const a of pose) p = await ubahPose(p, a, catatanIsi, kabar);
      if (isi.length) p = await ubahIsi(p, isi, teks, !mau.length && !baju && !pose.length, catatanIsi, kabar, tandanya);
      if (p === lamaFoto && tambah && A.berat.max() && !baju && !acuan && !tandanya) { const c = [], z = await pasangBenda(p, teks, null, c, kabar); if (z && z !== p) { p = z; catatanIsi.splice(0, 9, ...c); } }
      if (p === lamaFoto && alasanBenda) catatanIsi.unshift(alasanBenda);
      if (p !== lamaFoto) tutupPena(); else if (tanda) tanda.coba = true; // gagal: pesannya jangan ketutup petunjuk pena
      if (!mau.length) { p.pintar = { langkah: [], versi: [], ...p.pintar, kata, giliran, ...(p !== lamaFoto && isi.length && { tadi }), catatan: catatanIsi.join(' ') }; if (p !== lamaFoto) cerita.value = ''; return p !== lamaFoto || (false); }
    }
    kabar('Membaca fotonya'); await A.selesai(p); if (p === lamaFoto) A.commit();
    if (mau?.some(a => a.apa === 'balik' && !a.di)) { p = A.semula(p); A.reset(p); if (mau.every(a => a.apa === 'balik')) { p.pintar = { langkah: [], versi: [], kata: kata?.slice(0, 1), catatan: 'Fotonya dikembalikan seperti aslinya.' }; cerita.value = ''; await A.selesai(p); return true; } }
    // "makin cakep" sesudah diedit: versi lain, tapi masih di suasana yang diminta sebelumnya
    const lagi = lain || !ikut && lama?.versi.length && mau?.some(a => a.apa === 'bebas'), contohnya = lain && mau?.find(a => a.apa === 'acuan'); if (contohnya) mau = mau.map(a => a === contohnya ? { ...a, mirip: !p.gaya.mirip, kuat: undefined } : a); // foto contoh cuma punya dua cara: disesuaikan, atau sangat mirip
    const tukar = mau?.some(a => a.apa === 'ganti' || a.ganti), sebut = mau?.some(a => a.apa.startsWith('f:')), kini = p.gaya.ref?.filter, riwayat = lagi || tukar || sebut ? [...lama?.versi ?? [], ...(kini && lama?.versi?.at(-1) !== kini ? [kini] : [])] : [];
    if (lagi && !lain) mau = [...(lama.mau ?? []).filter(a => a.apa.startsWith('s:')), ...mau];
    const h = await kerjakan(p, mau, { lewati: riwayat, lama: (p.pintar?.langkah ?? []).map(salin), kabar, giliran }), f = h.langkah.find(l => l.gaya)?.filter, suasana = !mau || mau.some(a => /^(s:|bebas|acuan)/.test(a.apa));
    p.pintar = { langkah: h.langkah, kata, giliran, tadi: lain || tadi.every(a => /^(ulangi|asing|luar|fitur|pesan)$/.test(a.apa)) ? lama?.tadi ?? lama?.mau : tadi, mau: suasana || tukar && !lama?.mau ? mau : lama?.mau, versi: suasana || tukar || sebut ? [...riwayat, f].filter(Boolean).slice(-60) : lama?.versi ?? [], catatan: [ikut?.catatan, ...catatanIsi, ...h.catatan].filter(Boolean).join(' ') || (h.baru ? '' : 'Tidak ada yang perlu diubah.'), isi: p.pintar?.isi };
    if (teks) cerita.value = '';
    if (ikut) { tempel = null; A.simpanAcuan(acuan.r); }
    if (antre) antre.setelan = setelan(p);
    A.siapkan(p);
    return p !== lamaFoto || h.baru > 0 || (h.catatan.length ? false : undefined); // memang tidak ada yang perlu diubah: tanpa tanda, pesannya sudah bilang
  };
  // Baris pertama berkasnya: daftar label, sesudahnya bobotnya
  { const b = new Uint8Array(A.isi), i = b.indexOf(10); Perintah.pasang(A.isi.slice(i + 1), new TextDecoder().decode(b.subarray(0, i)).trim().split('|')); }
  return { tampil, jalankan, kerjakan, paham, titip };
};

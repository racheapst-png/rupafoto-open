// Membaca perintah edit yang diketik orang (Indonesia, Inggris, kiasan) jadi daftar tindakan. Semuanya di perangkat. Tulisannya cuma dikirim kalau orangnya setuju, itu diurus pintar.js.
// Tiap kata diberi satu label oleh jaringan kecil (perintah.bin, cara melatihnya di uji/perintah/), lalu label-labelnya dirangkai di sini.
const Perintah = (() => {
  const B = 4096, E = 16, H = 56, T = 18, F = 14;
  let otak = null;

  const pasang = (buf, label) => {
    let i = 0; const L = label.length, f = n => { const a = new Float32Array(buf.slice(i, i + n * 4)); i += n * 4; return a; };
    const es = f(E), lapis = [[5 * E, H], [3 * H, H], [H + E, L]].map(([m, n]) => ({ m, n, s: f(n), b: f(n) })), p = new Uint8Array(buf, i, B * E / 2), e = new Float32Array(B * E);
    for (let k = 0; k < p.length; k++) { e[k * 2] = ((p[k] & 15) - 8) * es[k * 2 % E]; e[k * 2 + 1] = ((p[k] >> 4) - 8) * es[(k * 2 + 1) % E]; }
    i += p.length;
    for (const l of lapis) { l.w = new Int8Array(buf, i, l.m * l.n); i += l.m * l.n; }
    otak = { e, lapis, label };
  };

  const hash = s => { let h = 2166136261; for (const c of new TextEncoder().encode(s)) h = Math.imul(h ^ c, 16777619); return (h >>> 0) % B; };
  const ciri = w => { const x = `<${w}>`, f = ['=' + w]; for (let i = 0; i < x.length - 2; i++) f.push(x.slice(i, i + 3)); f.push(x.slice(0, 4) + '^', x.slice(-4) + '$'); return f.slice(0, F).map(hash); };
  const kali = (l, x, relu) => { // x dikali bobot satu lapis
    const y = new Float32Array(l.n);
    for (let j = 0; j < l.m; j++) if (x[j]) for (let k = 0, o = j * l.n; k < l.n; k++) y[k] += x[j] * l.w[o + k];
    return y.map((v, k) => { v = v * l.s[k] + l.b[k]; return relu && v < 0 ? 0 : v; });
  };
  const jendela = (a, i, n, w) => { const x = new Float32Array((2 * n + 1) * w); for (let d = -n; d <= n; d++) if (a[i + d]) x.set(a[i + d], (d + n) * w); return x; };

  // Kata yang artinya selalu sama tidak ditebak jaringannya. Yang tergantung kalimatnya ("gelap", "bersih") tetap urusan jaringan
  const PASTI = new Map(Object.entries({
    '^kurang': 'kurang kurng', '^tetap': 'tetap tetep ttp', '^terlalu': 'terlalu kekencengan ketinggian kegedean kebanyakan', 'grain+': 'grain grainnya', 'grain-': 'noise noisenya denoise burik buriknya', cantik: 'jerawat jerawatnya jerawatku jerawatan komedo komedonya flek fleknya bopeng blemish blemishes acne pimple pimples', potong: 'png transparan transparent', 's:mendung': 'mendung mendungin hujan ujan', 'hangat+': 'hangat anget hangatin angetin', 'hangat-': 'dingin dinginin adem ademin', 's:bw': 'monokrom monochrome', '@air': 'airnya lautnya', bebas: 'keren kerenin bagus bagusin boring ngebosenin', cakep: 'cakep cakepin ganteng gantengin cantik kece', '@semua': 'foto fotonya fto poto potonya warnanya gambarnya hasilnya', 'kontras+': 'kontras kontrasnya', 'pekat+': 'mateng matang hidupin idupin saturasi saturasinya saturation', '~dikit': 'dikit sedikit dikitt dkit slightly', '~banget': 'banget bgt bngt amat',
    '^jangan': 'jangan jgn jngn tanpa without', '^turun': 'less kurangi kurangin turunin turunkan tipisin tipiskan nipisin reduce decrease lower', '^naik': 'naikin naikkan tambahin tambahkan increase', '^hapus': 'hapus apus hilangin hilangkan ilangin remove matiin matikan',
    '@langit': 'langit langitnya langitny sky', '@orang': 'orangnya orangny tangan tangannya lengan lengannya kaki kakinya jari jarinya badan badannya', '@wajah': 'muka mukanya mukany wajah wajahnya wajahku mukaku face', '@latar': 'latar latarnya background backgroundnya bg bgnya belakangnya', '@tanaman': 'rumput rumputnya pohon pohonnya daun daunnya grass trees',
    'terang+': 'terangin terangkan cerahin cerahkan brighten', 'terang-': 'gelapin gelapkan redupin redupkan darken', 'terang-!': 'kegelapan', 'terang+!': 'silau kesilauan', 's:estetik': 'estetik aestetik aesthetic instagramable ig feed', 's:romantis': 'romantis romantic', 's:tropis': 'tropis tropical', tajam: 'burem buram blurry tajam tajem tajamin tajemin tajamkan jelasin', '#biru': 'biruin birukan', '#hijau': 'hijauin ijoin hijaukan', '#kuning': 'kuningin kuningkan', '#merah': 'merahin merahkan', '#jingga': 'orenin oranyein keorenan keoranyean', '#pink': 'pinkin', '#ungu': 'unguin',
    's:moody': 'moody moodier galau sendu', 's:senja': 'senja sunset', 's:jadul': 'jadul vintage retro', 's:sinema': 'sinematik cinematic sinema', 's:neon': 'neon cyberpunk', 's:pastel': 'pastel', 's:natural': 'natural', 's:horor': 'horor horror misterius mysterious',
    '?': 'tes test testing cek ngetes bla blabla blablabla asdf qwerty', O: 'raksasa pake pakai make bikin buat her his their my the a dong deh sih kok nih ya dan the and biar supaya tolong plis please tones vibe vibes look looks masih',
  }).flatMap(([l, k]) => k.split(' ').map(w => [w, l])));

  // Jarak dua kata: huruf yang salah, kurang, lebih, atau tertukar tempatnya dihitung satu
  const jarak = (a, b) => {
    let x = [], y = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const z = [i]; for (let j = 1; j <= b.length; j++) z[j] = Math.min(z[j - 1] + 1, y[j] + 1, y[j - 1] + (a[i - 1] !== b[j - 1]), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? x[j - 2] + 1 : 99); x = y; y = z; }
    return y[b.length];
  };
  const dekat = (w, daftar, batas) => { if (daftar.includes(w)) return w; const d = daftar.map(b => Math.abs(b.length - w.length) > batas ? 9 : jarak(w, b)), m = Math.min(...d); return m <= batas ? daftar[d.indexOf(m)] : null; };
  const satu = w => w.replace(/(.)\1+/g, '$1'), rangka = w => w[0] + w.slice(1).replace(/[aiueo]/g, ''), SATU = new Map([...PASTI].filter(([w]) => w.length > 4 && !/^(boring|kurang|hangat|anget)$/.test(w)).map(([w, l]) => [satu(w), l]));

  /* ---------- bank kata (kata.js) ---------- */
  const POKOK = ['hewan', 'makhluk', 'kendaraan', 'makanan', 'tumbuhan', 'bangunan', 'alam', 'benda', 'hiasan'], isiBank = k => KATA[k].split(/\s+/).filter(Boolean).map(w => [w.replace('*', '').split('_').join(' '), w.endsWith('*')]);
  // Satu kata kerja jadi semua bentuknya: peluk = meluk, memeluk, dipeluk, pelukin, dipelukin, ngepeluk. Yang Inggris dan yang lebih dari satu kata dibiarkan
  const bentuk = w => {
    if (w.includes(' ') || w.length < 4) return [w];
    const c = w[0], s = w.slice(1), luluh = { p: ['m', 'mem'], t: ['n', 'men'], k: ['ng', 'meng'], s: ['ny', 'meny'] }[c], [n, m] = luluh ? luluh.map(x => x + s) : /[aiueo]/.test(c) ? ['ng' + w, 'meng' + w] : /[gh]/.test(c) ? ['ng' + w, 'meng' + w] : /[bf]/.test(c) ? ['m' + w, 'mem' + w] : /[cdj]/.test(c) ? [c === 'c' ? 'ny' + s : 'n' + w, 'men' + w] : [w, 'me' + w];
    return [w, n, m, 'di' + w, 'nge' + w, ...[w, n, m, 'di' + w].flatMap(x => /[aiueo]$/.test(x) ? [x + 'in', x + 'kan', x + 'nin'] : [x + 'in', x + 'kan', x + 'i'])];
  };
  // kata: kata atau nama -> { l: label, k: kelompoknya, ragu: artinya tergantung kalimat }. awal: kata pertama dari nama yang lebih dari satu kata
  const bank = (() => {
    const kata = new Map(), awal = new Map(), baku = new Map(), catat = (w, x) => { if (!kata.has(w)) kata.set(w, x); };
    for (const [l, ks] of [['benda', POKOK], ['^hapus', ['hapus']], ['^naik', ['tambah']], ['^ganti', ['ganti']]]) for (const k of ks) for (const [w, ragu] of isiBank(k)) catat(w, { l, k, ragu });
    for (const [w, ragu] of isiBank('act')) catat(w, { l: 'aksi', k: 'aksi', ragu });
    for (const [w, ragu] of isiBank('aksi')) for (const x of bentuk(w)) catat(x, { l: 'aksi', k: 'aksi', ragu, dasar: w });
    for (const w of kata.keys()) if (w.includes(' ')) { const a = w.split(' '); awal.set(a[0], [...awal.get(a[0]) ?? [], a].sort((x, y) => y.length - x.length)); }
    for (const x of KATA.baku.split(/\s+/)) { const [b, v] = x.split('='); for (const w of v.split(',')) baku.set(w, b.split('_').join(' ')); }
    return { kata, awal, baku, bukan: new Set(KATA.bukan.split(' ')), panjang: [...kata].filter(([w, x]) => w.length > 5 && x.l === 'benda' && !x.ragu && !w.includes(' ')).map(([w]) => w) };
  })();
  const tanpaNya = w => w.length > 4 ? w.replace(/(?:nya|ny|ku|mu)$/, '') : w, cari = w => titipan(w) ? { l: 'benda', k: titipan(w).k } : bank.kata.get(w) ?? bank.kata.get(tanpaNya(w));
  // Singkatan dan salah ketik yang artinya pasti ditulis ulang: "tmbhin kcingnya" jadi "tambahin kucingnya". Tanda bacanya tidak disentuh
  const rapikan = teks => teks.replace(/\baple(?= (?:efek|effect|filter)\b)/gi, 'apply').replace(/[a-z0-9]+/gi, w => { const k = w.toLowerCase(), b = bank.baku.get(k); if (b) return b; const p = tanpaNya(k), d = p !== k && bank.baku.get(p); return d ? d + k.slice(p.length).replace(/^ny$/, 'nya') : w; });

  /* ---------- nama benda per jenis (jenis.js) ---------- */
  // "tambahin kucing persia": namanya diganti dulu dengan satu kata titipan, supaya "persia" tidak ditebak jadi suasana, lalu dikembalikan sesudah dibaca. Salah ketik dan singkatannya ikut dikenali ("kcng prsia")
  const MINTA = /^(?:(?:di|nam|t)?ambah\w*|muncul\w*|masuk\w*|taruh\w*|taroh?|naruh|pasang\w*|kasih\w*|kasi|add|put|place|insert|hapus\w*|hilang\w*|ilang\w*|buang\w*|singkir\w*|remove|delete|erase|rid|ganti\w*|ubah\w*|replace|swap)$/, ANTARA = /^(?:se(?:ekor|buah|kor|tangkai|mangkuk|mangkok|piring|gelas|cangkir|ikat|rumpun)|satu|dua|tiga|empat|lima|banyak|beberapa|gambar|jadi|ke|of|an?|the|some|two|three|many|few|to|with|dan|sama|and|\d)$/, SEBELUM = /^(?:kayak|kaya|kek|kyk|seperti|ala|gaya|vibes?|suasana|nuansa|tone|tema|style|like|mirip|mood|filter|warna|colou?r|the ?look)$/;
  const CONTOH = { hewan: 'jerapah', makhluk: 'godzilla', kendaraan: 'helikopter', makanan: 'bakso', tumbuhan: 'kaktus', bangunan: 'candi', alam: 'candi', benda: 'payung' }; // yang dilihat jaringannya sebagai ganti kata titipannya
  let titip = new Map(), awalan;
  const daftarnya = () => { if (awalan) return awalan; awalan = new Map(); for (const b of ['id', 'en']) for (const { kelompok: k, nama } of katalog(b)) for (const n of nama) { const a = n.replace(/'/g, ' ').split(' '), h = a[0][0]; if (a.length > 1 || !cari(n)?.ragu || !PASTI.has(n)) awalan.set(h, [...awalan.get(h) ?? [], { a, k, n }]); } for (const d of awalan.values()) d.sort((x, y) => y.a.length - x.a.length); return awalan; };
  const jamak = w => w.length > 4 ? [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ies$/, 'y')] : [w], tahu = w => bank.kata.has(w) || bank.bukan.has(w) || bank.baku.has(w) || PASTI.has(w) || MINTA.test(w);
  // m = panjang paling pendeknya: nama satu kata lebih ketat, karena "sinar" cuma beda satu huruf dari "sitar"
  const mirip = (w, n, m) => w[0] === n[0] && !tahu(w) && (n.length >= m && w.length >= (m > 5 ? 6 : 4) && jarak(w, n) < 2 || w.length > m - 3 && w.length < n.length && !/[aiueo]/.test(w.slice(1)) && rangka(n) === w || w.length >= m && w.length < n.length && rangka(n).length > m - 2 && rangka(w) === rangka(n));
  function tutup(teks) {
    titip = new Map(); const bagian = teks.split(/([a-z0-9]+)/i), kata = []; // yang ganjil itu katanya, yang genap spasi dan tanda bacanya
    for (let i = 1; i < bagian.length; i += 2) { const m = bagian[i].toLowerCase().match(/^([a-z]{3,})2(nya)?$/); if (m) kata.push({ w: m[1], i }, { w: m[1] + (m[2] ?? ''), i, sambung: true }); else { const w = bagian[i].toLowerCase(), b = rapikan(w).toLowerCase(); kata.push({ w: b.includes(' ') ? w : b, asli: w, i }); } }
    if (!kata.some(x => MINTA.test(x.w))) return teks;
    const rapat = (x, y) => y.sambung || /^[\s-]+$/.test(bagian[y.i - 1]) && y.i === x.i + 2;
    for (let j = 0, sesudah = false, tukar = false; j < kata.length; j++) {
      if (/^(?:di)?(?:ganti|ubah|replace|swap)/.test(kata[j].w)) tukar = true; else if (tukar && /^(?:jadi|sama|with)$/.test(kata[j].w)) { sesudah = true; continue; } // "ganti mobilnya jadi ..."
      if (MINTA.test(kata[j].w) || sesudah && ANTARA.test(kata[j].w)) { sesudah = true; continue; }
      const cocok = longgar => (daftarnya().get(kata[j].w[0]) ?? []).find(({ a }) => (sesudah || a.length > 1) && a.every((n, k) => { const x = kata[j + k]; if (!x || k && !rapat(kata[j + k - 1], x)) return false; const tulisan = [x.w, x.asli ?? x.w], bentuk = k < a.length - 1 ? tulisan : [...tulisan, ...tulisan.map(tanpaNya)].flatMap(jamak); return bentuk.includes(n) || longgar && !tahu(x.w) && bentuk.some(w => mirip(w, n, a.length > 1 ? 5 : 6)); }));
      const m = !SEBELUM.test(kata[j].w) && !(j && SEBELUM.test(kata[j - 1].w)) && (cocok() ?? cocok(true)); if (!m) { sesudah = false; continue; }
      const z = kata[j + m.a.length - 1], t = 'zq' + String.fromCharCode(97 + titip.size), nya = /(?:nya|ny)$/.test(z.w) && !m.n.endsWith(z.w) ? 'nya' : ''; if (titip.size > 20) break;
      titip.set(t, m); bagian[kata[j].i] = t + nya; for (let i = kata[j].i + 1; i <= z.i; i++) bagian[i] = ''; j += m.a.length - 1; sesudah = false;
    }
    return bagian.join('');
  }
  const buka = mau => mau.map(a => a.kata ? { ...a, kata: a.kata.replace(/zq[a-z](?=nya\b|\b)/g, t => titip.get(t)?.n ?? t) } : a), titipan = w => titip.get(w.slice(0, 3));

  // Yang ada di bank tidak ditebak lagi. Suasana yang jaringannya yakin tetap suasana ("vibes lampu kota"), kecuali di kalimat itu memang ada yang ditambah, dihapus, atau diganti
  const NUANSA = /^(?:kayak|kaya|kek|kyk|seperti|ala|gaya|vibes?|suasana|nuansa|tone|tema|style|like|mirip|berasa|serasa|rasa|kesan|efek|filter|mood|warna)$/;
  const MENYURUH = /^(?:bikin|buat|suruh|make|let|have)$/;
  const TAMBAH = /^(?:(?:di|nam|t)?ambah|muncul|masuk|taruh?|taroh?|naruh|pasang|kasih|add|put|insert)/;
  function kenali(kata, label) {
    const h = label.map((x, i) => { const b = cari(kata[i]); return b && !b.ragu && b.l[0] === '^' && !PASTI.has(kata[i]) ? [b.l, 1] : x; }), suruh = h.some(([l, p]) => /^\^(?:naik|hapus|ganti|jadi)$/.test(l) && p > 0.6) || h.some(([l]) => l === 'aksi'), nuansa = kata.findIndex(w => NUANSA.test(w));
    const boleh = i => !/^(?:s:|glow|sinar|kabut|cantik|potong)/.test(h[i][0]) || (suruh || cari(kata[i])?.l === 'aksi') && (nuansa < 0 || nuansa > i);
    if (kata[0] === 'isi' && kata.some(w => /^(?:sama|pake|pakai|dengan|with)$/.test(w))) h[0] = ['^naik', 1]; // "isi gelasnya sama kopi"
    for (let i = 0; i < kata.length; i++) {
      const nama = bank.awal.get(kata[i])?.find(a => a.every((w, j) => j < a.length - 1 ? kata[i + j] === w : kata[i + j] === w || tanpaNya(kata[i + j] ?? '') === w)), x = nama && bank.kata.get(nama.join(' '));
      if (x && !x.ragu && boleh(i)) { for (let j = 0; j < nama.length; j++) h[i + j] = [x.l, 1]; i += nama.length - 1; continue; }
      const b = cari(kata[i]), dulu = h[i - 1]?.[0] === '^naik' && TAMBAH.test(kata[i - 1]);
      if (dulu && b?.ragu && POKOK.includes(b.k) && (nuansa < 0 || nuansa > i) && !/^(?:vibes?|suasana|nuansa|tone|mood)$/.test(kata[i + 1] ?? '')) { h[i] = ['benda', 1]; continue; } // "tambahin bulan", bukan suasana malam
      // "pocongnya suruh dadah", "robotnya lagi nari": makhluk yang ada kegiatannya bukan suasana. "bikin gw duduk di awan": disuruh, bukan cerita
      const nanti = j => j < kata.length && kata[j] !== 'yang' && (cari(kata[j])?.l === 'aksi' ? !cari(kata[j]).ragu : j < i + 3 && /^(?:lagi|lg|sedang|pada|suruh|disuruh|biar|supaya)$/.test(kata[j]) && nanti(j + 1));
      if (b?.ragu && /^(?:hewan|makhluk)$/.test(b.k) && nuansa < 0 && (nanti(i + 1) || MENYURUH.test(kata[i - 1] ?? '') && cari(kata[i + 1] ?? '')?.l === 'aksi')) { h[i] = ['benda', 1]; continue; }
      if (b?.k === 'aksi' && (!b.ragu && h[i][0] === 'benda' || MENYURUH.test(kata[i - 2] ?? '') && /^(?:@orang|@aku|benda)$/.test(h[i - 1][0]) || /^(?:lagi|lg|sedang)$/.test(kata[i - 1] ?? '') && /^(?:@orang|@aku|benda)$/.test(h[i - 2]?.[0] ?? ''))) { h[i] = ['aksi', 1]; continue; }
      if (PASTI.has(kata[i]) || h[i][0] === 'benda' || h[i][0] === 'aksi' && h[i][1] > 0.9) continue;
      if (b && !b.ragu && (!/^[@#]/.test(h[i][0]) || h[i][0] === '@orang' && !/^(?:hewan|makhluk|kendaraan|makanan|hiasan|aksi)$/.test(b.k)) && boleh(i)) h[i] = [b.l, 1];
      // Salah ketik nama benda ("helikpter", "jerpah"): cuma kalau jaringannya juga tidak tahu itu kata apa
      else if (!b && kata[i].length > 5 && (h[i][0] === '?' || h[i][1] < 0.8 && boleh(i)) && !bank.bukan.has(tanpaNya(kata[i])) && dekat(tanpaNya(kata[i]), bank.panjang, 1)) h[i] = ['benda', 0.95];
    }
    return h;
  }

  // Label tiap kata, dan seberapa yakin
  const baca = kata => kenali(kata, tebak(kata.map(w => titipan(w) ? CONTOH[titipan(w).k] : w)).map((x, i) => titipan(kata[i]) ? ['benda', 1] : x));
  function tebak(kata) {
    const v = kata.map(w => { const y = new Float32Array(E), f = ciri(w); for (const h of f) for (let k = 0; k < E; k++) y[k] += otak.e[h * E + k] / Math.sqrt(f.length); return y; });
    const [a, b, c] = otak.lapis, h = v.map((_, i) => kali(a, jendela(v, i, 2, E), true)), h2 = h.map((x, i) => kali(b, jendela(h, i, 1, H), true).map((y, k) => y + x[k]));
    return h2.map((x, i) => {
      const u = new Float32Array(H + E); u.set(x); u.set(v[i], H); const z = kali(c, u), m = Math.max(...z); let s = 0; for (const y of z) s += Math.exp(y - m);
      let tetap = PASTI.get(kata[i]); const yakin = 1 / s;
      if (!tetap && yakin < 0.92 && kata[i].length > 3) { const w = satu(kata[i]), k = [...SATU.keys()]; tetap = SATU.get(dekat(w, k, w.length > 4 ? 1 : 0) ?? k.find(x => rangka(x).length > 2 && rangka(x) === rangka(w))); } // "mody", "cinematc", "trngin": salah ketik atau huruf hidupnya hilang dari kata yang sudah pasti
      return tetap ? [tetap, 1] : [otak.label[z.indexOf(m)], yakin];
    }).map((x, i, r) => { const acak = j => /^[^aiueoy\d]{4,}$/.test(kata[j]) && !PASTI.has(kata[j]); return acak(i) && x[1] < 1 && r.every(([l], j) => l === 'O' || acak(j)) ? ['?', 1] : x; }); // "sfsdf": bukan kata, jangan ditebak
  }

  const SAMBUNG = /^(tapi|tp|tpi|but|namun|terus|trus|lalu|then)$/; // selalu memisahkan dua maksud, apa pun label jaringannya
  const PUTUS = /^(terus|trus|lalu|then|abis|habis|sama|and|dan|tapi|tp|tpi|but|namun|plus|serta)$/, LANJUT = /^(dan|and|tapi|tp|tpi|but|namun|jangan|jgn|sama|plus|serta)$/;
  // "kurangi kontras dan saturasi": yang kedua ikut dikurangi. Cuma kata bendanya, "kurangi kontras dan terangin" tetap dua maksud
  const HAL = /^(?:contrast|saturation|vibrance|brightness|exposure|sharpness|warmth|temperature|highlights?|shadows?|kontras|saturasi|kecerahan|pencahayaan|ketajaman|kehangatan|kepekatan|sorotan|bayangan)(?:nya)?$/, DIAM = /^(?:the|its|and|dan|sama|serta|also|juga|level|levels|a|of|foto|fotonya|image|photo|picture)$/;
  const BALIK = { '+': '-', '-': '+' }, lawan = l => l.replace(/[+-]$/, c => BALIK[c]), ARAH = /^(terang|kontras|hangat|pekat|kabut|vignette|bayang|grain)[+-]$/;

  // "jam 5 sore", "jam 06.00": waktunya yang dimaksud, bukan angka takaran
  const jamnya = t => t.replace(/\b(?:jam|jm|pukul|pkl)\s*(\d{1,2})(?:[.:]\d{2})?(?:\s*(pagi|siang|sore|malam|malem|subuh|am|pm))?\b/g, (_, j, w) => { let n = +j % 24; if (/sore|malam|malem|pm|siang/.test(w ?? '') && n < 12 && !(/mal/.test(w) && n < 4)) n += 12; if (n === 12 && /mal|am/.test(w ?? '')) n = 0; return n < 4 || n > 18 ? 'malam hari' : n < 10 ? 'pagi hari' : n < 15 ? 'siang cerah' : 'senja'; });
  // "jangan tambahin apa-apa": tidak ada yang diminta di situ
  const APAAPA = /\b(?:jangan|jgn|ga usah|gausah|gak usah|nggak usah|tanpa|don ?t)\s+(?:\w+\s+)?(?:apa[ -]?apa(?:in)?|anything)\b/g;

  // Kalimat jadi tindakan: { apa, di, arah, jadi, batas, kuat }. apa: 'terang+', 's:senja', '#biru+', 'balik', 'luar', 'asing', ...
  function paham(teks) {
    const potong = jamnya(rapikan(teks.replace(/([a-z]+)-(in|an|kan|nya|ku|mu|i)\b/gi, '$1$2').replace(/\b(ke|di|se|nge)-(?=[a-z])/gi, '$1')).toLowerCase()).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/(\d+) ?%/g, '$1').replace(/([a-z])\1{2,}/g, '$1').replace(APAAPA, ' , ').replace(/\b([a-z]{3,})2(in|an|nya)?\b/g, (_, w, a = '') => (bank.kata.has(`${w} ${w}`) ? w + ' ' : '') + w + a).replace(/([a-z]{3,}) nya\b/g, '$1nya').replace(/\b([a-z]{3,}nya|bikin|lebih|makin)([a-z]{4,})\b/g, '$1 $2').replace(/\b(?:hi?te?a?m|ite?a?m) ?pu?tih\b/g, 'monokrom').match(/[a-z0-9]+|[,.;\n!?]+/g) ?? [], semua = [];
    const kalimat = [[]]; for (const w of potong) if (/^[a-z0-9]/.test(w)) kalimat.at(-1).push(w); else kalimat.push([]);
    let di = '', turun = 0, yatim = ''; // turun: 1 = baru ada "kurangi", 2 = sudah ada yang dikurangi. yatim = bendanya sudah disebut, perintahnya menyusul: "tiangnya ganggu, apus"
    for (const kata of kalimat) {
      for (let i = 0; i < kata.length; i += T) {
        const bagian = kata.slice(i, i + T), label = baca(bagian);
        // Kata bersebelahan yang labelnya sama itu satu maksud
        const isi = []; bagian.forEach((w, j) => { let [l, p] = label[j], x = isi.at(-1); if (SAMBUNG.test(w)) l = 'O'; if (/^\d+$/.test(w)) isi.push({ l: '~' + w, w, j }); else if (x && x.l === l && l !== 'O' && x.j === j - 1) { x.w += ' ' + w; x.j = j; x.p = Math.min(x.p, p); } else isi.push({ l, w, p, j }); });
        for (let j = 0; j < isi.length; j++) {
          const { l, w } = isi[j], hal = w.split(' ').some(k => HAL.test(k));
          if (l[0] === '^') turun = +(l === '^turun'); else if (hal && turun === 2 && l !== 'O') { isi.splice(j, 0, { l: '^turun', w: '', p: 1, j: isi[j].j - 1 }); j++; } else if (hal && turun) turun = 2; else if (l[0] !== '~' && l !== '@semua' && !w.split(' ').every(k => DIAM.test(k))) turun = 0;
        }
        const ruas = [[]]; for (const [j, x] of isi.entries()) {
          // "ganti kucingnya sama harimau", "isiin kolamnya sama ikan": sama = dengan, bukan maksud baru
          const sambung = /^(?:sama|with)$/.test(x.w) && isi.slice(j + 1).find(y => !/^[O~]/.test(y.l))?.l === 'benda' && ruas.at(-1).some(y => y.l === '^ganti' || /(?:^| )(?:isi|penuh|hias|ngopi|makan|main|jalan|duduk|foto)/.test(y.w));
          if (x.l === 'O' && PUTUS.test(x.w) && !sambung) ruas.push([]); ruas.at(-1).push(x); }
        for (const r of ruas) {
          if (!LANJUT.test(r[0]?.w ?? '')) di = '';
          const n = semua.length, w = r.map(x => x.w).join(' '), isinya = r.filter(x => !/^[O~]/.test(x.l));
          if (yatim && isinya.length && isinya.every(x => /^\^(?:hapus|ganti)$/.test(x.l)) && isinya[0].l === '^hapus') { semua.push({ di: '', apa: 'isi', aksi: 'hapus', kata: `${yatim}, ${w}` }); yatim = ''; continue; }
          di = rangkai(r, di, semua); yatim = semua.length === n && r.some(x => x.l === 'benda') ? w : '';
        }
      }
      di = '';
    }
    // "mukanya gelap, terangin": yang di depan itu keluhannya. Dua arah yang berlawanan di tempat yang sama, yang dipakai yang terakhir. Yang belakang tidak menyebut tempat = tempatnya masih yang tadi
    const biasa = a => ARAH.test(a.apa) && !a.batas && !a.warna, hasil = [];
    for (const a of semua) {
      const i = hasil.findIndex(b => b.apa === a.apa && !b.batas === !a.batas && b.warna === a.warna && b.jadi === a.jadi && (b.di || '') === (a.di || '') && b.kata === a.kata || biasa(a) && biasa(b) && (b.apa === lawan(a.apa) || b.apa === a.apa) && (!a.di || a.di === (b.di || '')));
      if (i < 0) hasil.push(a); else hasil.splice(i, 1, { ...a, di: a.di || hasil[i].di });
    }
    // Kabut di satu tempat saja belum bisa, dan itu dikatakan (catatannya di pintar.js)
    if (/\b(?:bukan|jangan)(?: di| ke)? (?:langit|awan)|\bdi (?:area |bagian )?(?:tengah|bawah|kiri|kanan|depan|belakang)/.test(potong.join(' '))) for (const a of hasil) if (/^kabut/.test(a.apa) && !a.batas) a.sebagian = true;
    // "orangnya lagi megang payung, terangin": yang pertama cerita, bukan permintaan. Sendirian = memang itu maunya
    if (hasil.some(a => !a.cerita)) hasil.splice(0, 9e9, ...hasil.filter(a => !a.cerita)); else for (const a of hasil) delete a.cerita;
    return hasil.some(a => a.apa === 'tajam') ? hasil.filter(a => a.apa !== 'buram+' || a.di) : hasil; // "fotonya blur, tajamin"
  }

  // Kata benda yang ditambah kata kerja jadi satu alat: [tempat, naik, turun]
  const ALAT = { '@bayang': ['bayang+', 'bayang-'], '@sorot': ['sorot-', 'sorot-'], '@hitam': ['matte', 'bayang-'], '@pinggir': ['vignette-', 'vignette+'] };
  // Yang selalu untuk seluruh foto, jadi tempat yang ikut disebut ("hapus jerawat di muka") tidak dipakai
  const UTUH = /^(kabut|glow|sinar|vignette|buram|gerak|grain|bayang|sorot|matte|cantik|lalat|kerut|potong|air|luar|fitur|isi|bebas|cakep|balik)/;

  // Yang menyuruh, dan yang cuma mengibaratkan ("kayak lagi jalan di Tokyo" itu suasana, bukan orangnya disuruh jalan)
  const SURUH = /^(?:bikin|bikinkan|buat|buatkan|dibikin|dibuat|suruh|make|let|have|get|turn|biar|supaya|pengen|mau|jadi|seolah|seakan|coba|ceritanya|edit)$/, IBARAT = /^(?:kayak|kayaknya|seperti|ala|vibes?|suasana|nuansa|tone|tema|mood|like|berasa|serasa|gaya|kesan|efek)$/;
  const ILANG = /^(?:ilang|hilang|menghilang|ngilang|lenyap|vanish|disappear|gone)$/, TEMPATNYA = { hewan: '@orang', makhluk: '@orang', kendaraan: '@orang', makanan: '@orang', hiasan: '@orang', bangunan: '@latar', tumbuhan: '@tanaman' };
  function rangkai(r, di, semua) {
    const asal = r.map(x => x.w).filter(Boolean).join(' ');
    // "kabutnya jangan nutupin awan": ditipiskan, bukan dilarang
    if (/\b(?:kabut|fog|mist|haze)/.test(asal) && /\b(?:jangan|bukan|ga|gak|nggak|don ?t)\b.*\b(?:nutup|ketutup|menutup|kena|nyampe|sampe|sampai|cover)/.test(asal)) { semua.push({ di: '', apa: 'kabut-', sebagian: true }); return ''; }
    // "kasih kabut kayak tadi": cuma rujukan, bukan minta dibalikin
    if (r.some(x => !/^(?:[O~^@]|balik)/.test(x.l))) r = r.filter(x => x.l !== 'balik' || !/^(?:(?:kayak|kaya|kek|kyk|seperti|yang|yg|like) ?)*(?:tadi|tdi|before)?(?: aja)?$/.test(x.w));
    const depannya = r.map(x => x.w.split(' ')).flat(), pelaku = i => r.slice(0, i).some(x => /^@(?!semua|latar|langit|bayang|sorot|hitam|pinggir)/.test(x.l) || x.l === 'benda' || /^(?:gw|gue|gua|aku|saya|dia|mereka|him|her|them|me|si)$/.test(x.w)), a0 = r.findIndex(x => x.l === 'aksi'), oleh = a0 >= 0 && pelaku(a0);
    // "kudanya make topi", "kucingnya pake topi": yang dipasangi disebut duluan
    r.forEach((x, i) => { if (/(?:^| )(?:make|pake|pakai|memakai|makai|pakein|wearing|wear)$/.test(x.w) && pelaku(i) && r.slice(i + 1).some(y => y.l === 'benda')) x.l = '^naik'; });
    // Suasana atau kata asing yang jaringannya sendiri ragu, padahal ada yang lebih yakin di kalimat yang sama: dianggap salah baca
    const yakin = Math.max(0, ...r.filter(x => /^s:(?!estetik)/.test(x.l)).map(x => x.p)), isinya = r.some(x => !/^[O~^?]/.test(x.l));
    r = r.filter(x => !(x.p < 0.5 && !/^[O~^@]/.test(x.l) && r.some(y => y !== x && y.p > 0.85 && !/^[O~^@]/.test(y.l)) || x.p < 0.65 && (x.l.startsWith('s:') && x.p < yakin || x.l === '?' && isinya)));
    // Bendanya cuma ditebak dan kata kerjanya juga: ketikan ngawur, bukan benda. "tambahin kapibara": kata kerjanya jelas, jadi yang tidak dikenal itu bendanya
    r = r.filter(x => x.l !== 'benda' || x.p > 0.6 || r.some(y => y.l[0] === '^' && y.p > 0.9));
    r.forEach((x, i) => { if (x.l === 'luar' && r[i - 1]?.l === '^naik' && /^(tambah|kasih|taro|taruh|add|put)/.test(r[i - 1].w) && !/musi[kc]|lagu|song|suara|sound|audio|video|animasi|gif|link|caption|hashtag|watermark|logo|bingkai|frame|border/.test(x.w)) x.l = 'benda'; });
    if (r.every(x => /^(O|\^naik)$/.test(x.l))) { const x = r.find((x, i) => i && /^(an?|seekor|sebuah|seorang)$/.test(r[i - 1].w) && x.w.length > 2 && r.some(y => y.l === '^naik')); if (x) x.l = 'benda'; }
    // "gw mau ..." itu yang menyuruh, "terangin gw" itu orang di fotonya
    r = r.filter((x, i) => x.l !== '@aku' || !/^(mau|maunya|pengen|pengin|pingin|ingin|want|d|m|suka|like|love|tau|kira|rasa|punya|need|would)$/.test((r[i + 1]?.w ?? '').split(' ')[0]) && r.some(y => ARAH.test(y.l.replace('!', ''))) && !r.some(y => /^@(?!aku|semua)/.test(y.l)));
    // "too bright" sering terbaca sebagai dua label, kelebihan lalu terang: satu saja
    r = r.filter((x, i) => ![r[i - 1], r[i + 1]].some(y => y && y.l === x.l + '!'));
    // "kurangin cahayanya", "keluarin warnanya": yang ditakar terang dan kepekatannya
    if (r.every(x => /^(?:[O~^@]|benda$)/.test(x.l)) && r.some(x => /^\^(naik|turun|kurang|terlalu)$/.test(x.l))) { const x = r.find(x => x.l === '@semua' && /(?:^| )(?:(?:pen)?cahaya|warna|light|lighting|colou?rs?)(?:nya)?$/.test(x.w)); if (x) x.l = /cahaya|light/.test(x.w) ? 'terang+' : 'pekat+'; }
    // "kayak sore di pinggir sawah": sawahnya bagian dari suasananya, bukan yang diedit. Seluruh foto tidak dihitung tempat kalau ada bagian yang disebut
    const nuansa = r.findIndex(x => x.l.startsWith('s:'));
    r = r.filter((x, i) => !(x.l[0] === '@' && (nuansa >= 0 && i > nuansa && !r.slice(nuansa + 1, i).some(y => y.l[0] !== 'O' && y.l[0] !== 's') || x.l === '@semua' && r.some(y => y.l[0] === '@' && !/^@(semua|aku)/.test(y.l)))));
    r = r.filter((x, i) => !(i && x.l.startsWith('s:') && /(^| )(di|in|at)$/.test(r[i - 1].w) && r.slice(0, i).some(y => y.l.startsWith('s:')))); // "musim gugur di korea": tempatnya cuma keterangan
    // "foto gelap jadi cerah", "cerahkan warna kulit yang gelap": gelapnya keluhan, bukan bayangannya. "kayak film horor": filmnya cuma keterangan
    r = r.filter((x, i) => !(x.l === '@bayang' && /^(yang )?(gelap|dark)$/.test(x.w) && r.some(y => y.l === 'terang+') && r.some(y => y.l === '^jadi' || y.l[0] === '@' && !/^@(bayang|semua)$/.test(y.l)) || x.w === 'film' && r[i + 1]?.l.startsWith('s:')));
    // "langit sorenya dibikin oren": sorenya cuma keterangan langitnya. "gelap tapi estetik": estetik bukan suasana sendiri. Hitam putih tidak dicampur suasana lain
    r = r.filter((x, i) => !(x.l.startsWith('s:') && (r[i - 1]?.l[0] === '@' && r.slice(i + 1).some(y => y.l[0] === '#' || ARAH.test(y.l)) || x.l === 's:estetik' && r.some(y => y !== x && !/^[O~^@]/.test(y.l)) || x.l !== 's:bw' && r.some(y => y.l === 's:bw'))));
    const inti = r.filter(x => !/^[O~^]/.test(x.l)), sasaran = inti.filter(x => x.l[0] === '@').map(x => (x.l === '@aku' && (x.l = '@orang'), x)), hal = inti.filter(x => x.l[0] !== '@'), ke = x => r.indexOf(x), ada = m => r.some(x => x.l === '^' + m);
    const depan = sasaran.length && inti[0].l[0] === '@', tempat = x => { const s = depan ? sasaran.filter(y => ke(y) < ke(x)).at(-1) : sasaran.find(y => ke(y) > ke(x)) ?? sasaran.at(-1); return s ? s.l === '@semua' ? '' : s.l : di; };
    const kuat = x => { const d = r.map(y => [Math.abs(ke(y) - ke(x)), y]).filter(([n, y]) => y.l[0] === '~' && (n < 4 || hal.length === 1) && !hal.some(z => z !== x && Math.abs(ke(z) - ke(y)) < n)).sort((a, b) => a[0] - b[0])[0]; return d?.[1].l.slice(1); };
    // Kata kerja di depannya, atau kalau tidak ada, yang persis di belakangnya: "kurangi kontras", "kontrasnya kurangin"
    const kerja = x => { const i = ke(x), lalu = hal.filter(y => ke(y) < i).at(-1), m = r.slice(lalu ? ke(lalu) + 1 : 0, i).filter(y => y.l[0] === '^').map(y => y.l.slice(1)); if (!m.length) for (let j = i + 1; r[j] && /^[\^~O]/.test(r[j].l); j++) if (r[j].l[0] === '^') m.push(r[j].l.slice(1)); return m; };
    const catat = (x, a) => { const k = !a.batas && kuat(x), t = UTUH.test(a.apa) && a.apa !== 'balik' ? '' : tempat(x); semua.push({ di: t, ...a, ...k && { kuat: k } }); };
    const warna = hal.filter(x => x.l[0] === '#'), sifat = hal.filter(x => x.l[0] !== '#'), ubah = sifat.filter(x => ARAH.test(x.l) || /^(tajam|halus)$/.test(x.l)), di0 = sasaran.at(-1), pulang = () => di0 ? di0.l.replace('@semua', '') : di;

    // Isi fotonya yang diubah: benda dihapus, ditambah, atau diganti. Kalimatnya diteruskan apa adanya ke AI gambar, jadi yang penting cuma tahu bahwa ini soal benda
    const benda = sifat.filter(x => x.l === 'benda'), kata = asal, larangan = ada('jangan'), takAda = larangan && (/\b(?:(?:jangan|jgn|ga usah|gausah|gak usah|nggak usah) (?:sampe |sampai )?ada|tanpa|no|without)\b/.test(asal) || benda.length && r[ke(benda[0]) - 1]?.l === '^jangan') && !r.some(x => /^\^(?!jangan)/.test(x.l) || x.l === 'aksi'), aksi = takAda || ada('hapus') || benda.length && r.some(x => x.w.split(' ').some(w => ILANG.test(w))) ? 'hapus' : ada('ganti') || ada('jadi') ? 'ganti' : ada('naik') ? 'tambah' : '', i0 = r.findIndex(x => x.l === '^naik'), baru = i0 >= 0 && r.slice(i0 + 1).find(x => !/^[O~^]/.test(x.l));
    const tumbuh = aksi === 'tambah' && !benda.length && baru && /^@(tanaman|langit|air|tanah|orang|latar)$/.test(baru.l) && /^(pohon|bunga|rumput|awan|tree|trees|flowers?|clouds?|grass|kucing|anjing|gedung|rumah|gunung|laut|danau|cat|dog|house|building|mountains?)( |$)/.test(baru.w);
    const depan0 = x => r.slice(0, ke(x)).map(y => y.w).join(' ');
    // "pengen ada paus di langit", "bikin gw bareng alien"
    const adain = !aksi && !larangan && benda.length && r.some((x, i) => x.w.split(' ').some(w => /^(?:ada|bareng|bersama|ditemani|ditemenin|penuh|dipenuhi)$/.test(w)) && ke(benda.at(-1)) > i) && (r.some(x => x.w.split(' ').some(w => SURUH.test(w))) || /^ada .*\b(?:dong|donk|deh|ya)\b|\bada .*\bdon[gk]\b|(?:^| )(?:gi?mana|gmn|gmna|andai\w*|misal\w*|what if)(?: |$)/.test(asal))
      || !aksi && !larangan && benda.length && !hal.some(x => !/^(?:benda|aksi)$/.test(x.l)) && !/nya$/.test(benda[0].w) && /(?:^| )(?:bikin|bikinkan|buat|buatkan|create|draw|make)(?: (?:gambar|sebuah|seekor|satu|banyak|beberapa|a|an|some|many|lots|of))*$/.test(depan0(benda[0])); // "bikin robot raksasa di belakang gedung"
    // "langitnya jadi berbintang", "langitnya ganti aurora": isinya yang berubah, bukan warnanya (dan bukan bintik). "lepas jaketnya" juga, bukan minta fotonya dikembalikan
    if (!larangan && (/\b(?:langit|sky)/.test(asal) && /\b(?:ber|penuh |banyak )?bintang(?:nya|an)?\b|\b(?:aurora|galaksi|bima sakti|milky way|meteor|starry|stars|kembang api|fireworks?)\b/.test(asal) && /\b(?:jadi|jd|ganti|ubah|bikin|buat|dibikin|make|turn|change|replace)\w*/.test(asal) && !/\b(?:kayak|kaya|ala|vibes?|like)\b/.test(asal) || /\b(?:lepas|copot|buka)(?:in|kan)?\s+(?:\w+\s+)?(?:baju|jaket|jas|kaos|kemeja|sweater|hoodie|celana|topi|kacamata|masker|helm)/.test(asal))) { semua.push({ di: '', apa: 'isi', aksi: 'ganti', kata }); return pulang(); }
    if (adain && !ubah.length && !depannya.some(w => IBARAT.test(w))) { semua.push({ di: '', apa: 'isi', aksi: 'tambah', kata }); return pulang(); }
    // Orang, hewan, atau bendanya disuruh melakukan sesuatu: itu juga mengubah isi foto. "orang yang lagi duduk terangin" tetap soal cahaya
    const gerak = sifat.filter(x => x.l === 'aksi'), menyuruh = r.some(x => /^\^(naik|ganti|jadi)$/.test(x.l) || x.w.split(' ').some(w => SURUH.test(w)));
    if (gerak.length && !larangan && !ubah.length && !depannya.slice(0, 4).some(w => IBARAT.test(w)) && !/\b(?:foto|gambar|photo) (?:lagi|pas|waktu)\b/.test(asal) && (oleh || menyuruh)) { semua.push({ di: '', apa: 'isi', aksi: aksi === 'hapus' ? 'hapus' : aksi === 'tambah' && benda.length ? 'tambah' : 'ganti', gerak: true, kata, ...!menyuruh && aksi === '' && { cerita: true } }); return pulang(); }
    if (larangan && !takAda && (ada('hapus') || ada('ganti') || gerak.length) && (benda.length || di0 && !/semua/.test(di0.l)) && !ubah.length) { for (const s of sasaran) if (s.l !== '@semua') semua.push({ di: s.l, apa: 'tetap' }); return pulang(); } // "jangan hapus orangnya"
    for (const x of gerak) { sifat.splice(sifat.indexOf(x), 1); hal.splice(hal.indexOf(x), 1); }
    const warnanya = aksi === 'tambah' && ubah.some(x => /(?:cahaya|warna|light|lighting|colou?rs?)(?:nya)?$/.test(x.w) && ke(x) < ke(benda[0] ?? x)); // "keluarin warna bunganya"
    // "bunga mawarnya lebih merah", "tambahin saturasi bunganya", "kasih blur di belakang kucingnya": bendanya sudah ada di foto, yang ditambah sifatnya
    const sifatnya = aksi === 'tambah' && benda.length && !gerak.length && baru && (baru.l[0] === '#' || /^(?:glow|buram|grain|vignette|kabut|tajam|halus|sinar)/.test(baru.l) || ARAH.test(baru.l)) && (benda.every(x => ke(x) < i0) || baru.l[0] !== '#' && benda.every(x => /nya$/.test(x.w) || /(?:^| )(?:di|belakang|in|on|behind|the)$/.test(r[ke(x) - 1]?.w ?? ''))) || aksi === 'tambah' && benda.some(x => /(?:^| )(?:filter|tone|vibes?|nuansa|suasana|mood)(?: |$)/.test(r.slice(i0, ke(x)).map(y => y.w).join(' ')));
    if (benda.length && aksi && !(aksi === 'tambah' && larangan) && !warnanya && !sifatnya || tumbuh || aksi === 'hapus' && !benda.length && !hal.some(x => !/^(luar|\?)$/.test(x.l)) && (hal.some(x => x.l === 'luar') || di0 && !/^@(semua|latar|langit|bayang|sorot|hitam|pinggir|wajah)$/.test(di0.l) || di0 && /^(awan|clouds?)/.test(di0.w))) { semua.push({ di: '', apa: 'isi', aksi, kata }); return pulang(); }
    if (benda.length && !hal.some(x => x.l !== 'benda') && semua.at(-1)?.apa === 'isi') { semua.at(-1).kata += ' dan ' + kata.replace(/^(dan|and|sama|sm|terus) /, ''); return pulang(); } // "tambahin balon udara sama burung"
    // "kelincinya terangin": yang diedit bagian fotonya yang memuat benda itu
    if (benda.length && !sasaran.length && (ubah.length || warna.length)) { const k = benda.map(x => TEMPATNYA[cari(x.w.split(' ')[0])?.k ?? cari(x.w)?.k]).find(Boolean); if (k && !/(?:^| )(?:di|in|on|at|kayak|seperti|ala)$/.test(r[ke(benda[0]) - 1]?.w ?? '')) { benda[0].l = k; sasaran.push(benda[0]); sifat.splice(sifat.indexOf(benda[0]), 1); hal.splice(hal.indexOf(benda[0]), 1); benda.shift(); } }
    for (const x of benda) { sifat.splice(sifat.indexOf(x), 1); hal.splice(hal.indexOf(x), 1); }

    const luar = sifat.filter(x => /^(luar|fitur)$/.test(x.l));
    if (luar.length || ada('ganti') && di0 && !/semua|langit|bayang|sorot|hitam|pinggir/.test(di0.l) && !ada('jangan') && !ada('tetap')) { const x = luar[0] ?? di0; semua.push({ di: '', apa: x.l === 'fitur' ? 'fitur' : 'luar', kata: x.w }); return pulang(); }
    if (ada('tetap') && di0 && !sifat.length && !warna.length || ada('jangan') && ada('ganti') && di0) { for (const s of sasaran) if (!(s.l === '@semua' && sasaran.length > 1)) semua.push({ di: s.l.replace('@semua', ''), apa: 'tetap' }); return pulang(); }
    if (warna.length > 1 && (ada('jadi') || ada('ganti'))) { catat(warna[0], { apa: warna[0].l, jadi: warna[1].l }); return pulang(); }

    // Bayangan, highlight, hitam, dan pinggiran: alatnya sendiri-sendiri
    for (const s of sasaran) {
      const alat = ALAT[s.l]; if (!alat) continue;
      const x = ubah.find(y => /^(terang|pekat|hangat|kontras)/.test(y.l)) ?? sifat.find(y => y.l === 'matte'), m = kerja(s), turun = m.includes('turun') || m.includes('hapus') || x && (/^terang-/.test(x.l) || x.l === 'pekat+' || x.l === 'kontras+') && !m.includes('terlalu');
      if (x) { hal.splice(hal.indexOf(x), 1); sifat.splice(sifat.indexOf(x), 1); }
      if (x || m.length) catat(s, { apa: s.l === '@sorot' && m.includes('naik') && !m.includes('terlalu') && !turun ? 'sorot+' : alat[turun ? 1 : 0] });
      s.l = '@semua';
    }
    const tanah = di0?.l;
    if (!hal.length && di0) {
      if (ada('hapus') && tanah === '@latar' && !sasaran.some(s => s.l === '@orang')) semua.push({ di: '', apa: 'potong' });
      else if (ada('naik') && r.some(y => /k[ea]?l[ie]+h?atan/.test(y.w))) semua.push({ di: tanah.replace('@semua', ''), apa: 'tajam' }); // "awannya biar lebih keliatan"
      else if (ada('hapus') && !/semua/.test(tanah)) semua.push({ di: '', apa: 'luar', kata: di0.w });
    }
    const minta = /^(bikin|bkin|buat|jadi|jd|lebih|lbh|biar|mau|pengen|make|more|dibikin|coba)/, keluhan = sasaran.some(x => x.l === '@semua') && r.some(y => y.l === '~banget') && !r.some(y => minta.test(y.w) || y.l === '^jadi') && !ada('naik') && !ada('jangan') || r.some(y => /^(masih|kok|kenapa|napa|kenape)$/.test(y.w.split(' ')[0])) && !ada('naik') && !ada('jangan')
      || sasaran.length && !ada('naik') && !ada('jangan') && !r.some(y => minta.test(y.w) || /^(?:don[gk]|tone|ala|gaya|vibes?|nuansa|kayak|kaya|efek)/.test(y.w) || y.l === '^jadi') && r.some(y => /^(?:kel?ihatan|kliatan|keliatan|terlihat|looks?|pucat|pucet|kusam|kusem|redup|lepek)/.test(y.w)); // "fotonya masih gelap", "kok pucat", "fotonya gelap banget"
    for (const x of sifat) {
      let l = x.l, m = kerja(x), batas = false; const kurang = m.includes('turun') || m.includes('hapus');
      // "bikin makin cakep": seluruh fotonya diedit otomatis, dan kalau ada orangnya mukanya ikut dirapikan. "mukanya bikin cakep": mukanya saja
      if (l === 'cakep' && tanah === '@wajah') l = 'cantik';
      if (/^(bebas|cakep)$/.test(l)) { if (sifat.every(y => /^(bebas|cakep)$/.test(y.l)) && !ada('tetap')) catat(x, { apa: 'bebas', ...l === 'cakep' && { muka: true } }); continue; }
      if (l === 'balik') { catat(x, { apa: l }); continue; }
      if (l === '?') { semua.push({ di: '', apa: 'asing', kata: x.w }); continue; }
      if (l === 'tajam' && tanah === '@latar' && /^b/.test(x.w)) l = 'buram+'; // "belakangnya burem in"
      if (tanah === '@air' && (l === 'tajam' || l === 'kabut-')) l = 'air';
      if (l === 'terang-' && /^(gelap|item|hitam|redup)$/.test(x.w) && !m.length && !r.some(y => /^(lebih|bikin|agak|buat|biar)$/.test(y.w)) && r.some(y => /^(tangan|lengan|kaki|jari|badan)/.test(y.w))) l = 'terang+'; // "tangan gw gelap"
      if (tanah === '@wajah') { if (l === 'halus') l = 'cantik'; if (l === 's:bersih' || l === 'terang-' && !m.length && !r.some(y => /^(lebih|bikin|agak|buat)$/.test(y.w))) l = 'terang+'; } // "muka aku gelap" itu keluhan
      if (tanah === '@langit' && l === 's:bw') { catat(x, { apa: m.includes('jangan') ? 'terang+' : 'sorot-', ...m.includes('jangan') && { batas: true } }); continue; } // "awannya jangan putih semua"
      if (keluhan && /^(terang|kontras|pekat|hangat)-$/.test(l)) { catat(x, { apa: lawan(l) }); continue; }
      if (l.endsWith('!')) { l = l.slice(0, -1); if (m.includes('jangan')) batas = true; else if (!m.includes('naik') || !/^ke.*an(nya)?$/.test(x.w)) l = lawan(l); }
      else if (m.includes('jangan')) batas = l !== 's:natural'; // "natural aja, jangan lebay"
      else if (m.includes('terlalu') || kurang && ARAH.test(l) && !/^(kabut|grain|vignette)-$/.test(l) && !(l.endsWith('-') && HAL.test(x.w))) l = lawan(l); // "less contrast" sudah berarti turun
      else if (l === 'terang-' && m.includes('naik') && ke(x) > 0 && r[ke(x) - 1].w.endsWith('yang')) l = 'bayang+';
      if (l === 'tajam' && m.includes('turun') && /^(tajam|ketajaman|sharp)/.test(x.w.replace(/^the /, ''))) l = 'halus'; // "kurangi ketajamannya". "kurangi buremnya" tetap menajamkan
      if ((kurang || m.includes('terlalu')) && /^(glow|sinar|buram|gerak)/.test(l)) batas = true;
      if (warna.length && !sasaran.length && ubah.includes(x)) catat(x, { apa: l, warna: warna[0].l, ...batas && { batas } });
      else catat(x, { apa: l, ...batas && { batas }, ...l.startsWith('s:') && x.p < 0.65 && { ragu: true } }); // ragu = ditulis "mungkin" di layar
    }
    if (warna.length && (sasaran.length || !ubah.length)) for (const x of warna) {
      const m = kerja(x);
      if (m.includes('jangan')) catat(x, { apa: x.l + '+', batas: true });
      else catat(x, { apa: x.l + (m.includes('terlalu') || m.includes('turun') || m.includes('hapus') || /^(ke.*an|.*ish)$/.test(x.w) ? '-' : '+') });
    }
    return pulang();
  }

  const tulis = a => (a.di && a.apa !== 'balik' ? a.di + ':' : '') + (a.batas ? 'batas:' : '') + (a.warna ? a.warna + ':' : '') + (a.apa === 'asing' ? '?' : a.apa) + (a.jadi ? '>' + a.jadi : '') + (a.apa === 'balik' ? a.di : '') + (a.kuat ? '~' + a.kuat : '');
  return { pasang, paham, baca, tulis, dekat, rapikan, cari, bank, katalog, tutup, buka };
})();

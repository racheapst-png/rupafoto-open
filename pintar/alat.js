// Fitur yang disebut namanya ("glow streak", "motion blur ke atas", "kontras 20", "filter Sunset Jingga", "potong 4:5"). Istilahnya sudah pasti, jadi dicocokkan langsung,
// tidak ditebak jaringannya. Yang sudah ketemu dibuang dari tulisannya, sisanya baru dibaca Perintah. A = yang dikirim webnya
const Alat = A => {
  const PAKAI = '(?:(?:tolong|coba|pakai|pake|pakein|kasih|kasi|tambah(?:kan|in)?|nyala(?:kan|in)|aktif(?:kan|in)|bikin|buat|use|add|apply|give it|with|turn on|an|a|efek)\\s+)*', TOLAK = /(?:^|\s)(?:jangan|jgn|tanpa|ga usah|gausah|gak usah|nggak usah|ngga usah|no|without|matikan|matiin|hapus|hilangkan|hilangin|buang|lepas|remove|turn off)\s+(?:pakai\s+|pake\s+|ada\s+)?$/;
  const NYA = '(?:nya)?', NAIK = /\b(?:naik\w*|tambah\w*|lebih|besar\w*|increase|raise|up|more|boost)\b/, TURUN = /\b(?:turun\w*|kurang\w*|kecil\w*|rendah\w*|decrease|lower|reduce|less|down)\b/;
  const GESER = { exposure: 'eksposur|exposure', brilliance: 'brilliance', highlights: 'highlights?|sorotan', shadows: 'shadows?|bayangan', contrast: 'kontras|contrast', brightness: 'kecerahan|brightness', black: 'titik hitam|blacks?', white: 'titik putih|whites?', saturation: 'saturasi|saturation', vibrance: 'vibrance', warmth: 'kehangatan|warmth|temperatur|temperature|suhu', tint: 'tint', texture: 'tekstur|texture', definition: 'definisi|definition|clarity', dehaze: 'usir kabut|dehaze', vignette: 'vignette|vinyet', gradasi: 'gradasi|gradient', glow: 'glow', gerak: 'motion blur|blur gerak|panning', buram: 'blur latar|background blur|bokeh|blur(?! gerak)', aura: 'aura', sinar: 'cahaya matahari|matahari|sinar|sunlight', kabut: 'kabut|haze|fog', noise: 'hapus grain|denoise', butiran: 'film grain|grain film|grain', noda: 'percantik' };
  const RASIO = '1:1|4:5|3:4|2:3|9:16|4:3|3:2|16:9', UNTUK = [[/kotak|persegi|square|foto profil|profile/, '1:1'], [/stor(?:y|ies)|reels?|tik ?tok|wallpaper hp|status/, '9:16'], [/feed|instagram|ig\b/, '4:5'], [/youtube|thumbnail|laptop|desktop|landscape/, '16:9']];
  const WARNA = { merah: 0, red: 0, jingga: 1, oranye: 1, orange: 1, kuning: 2, yellow: 2, hijau: 3, green: 3, toska: 4, aqua: 4, cyan: 4, biru: 5, blue: 5, ungu: 6, purple: 6, pink: 7, magenta: 7, teal: 4, emas: 2, gold: 2 }, SISI = [/rona|hue/, /saturasi|saturation|kepekatan/, /terang|luminance|lightness/];
  const KURVA = [[/lurus|reset|hapus/, null], [/lembut|soft/, 2], [/pudar|matte|fade/, 3], [/sinema|cinema/, 4], [/./, 1]];
  // Color Grading: "bayangan toska, highlight jingga", "teal shadows and orange highlights". Hangat dan dingin juga dihitung warna. Sudutnya sama dengan WARNA8 di app.js
  const ZONA = { bayangan: 0, shadow: 0, shadows: 0, midtone: 1, midtones: 1, highlight: 2, highlights: 2, sorotan: 2 }, RONA = [25, 56, 102, 140, 195, 258, 298, 341], SUHU = { hangat: 62, warm: 62, dingin: 250, cool: 250, cold: 250 };
  // Yang butuh berkas atau tombolnya sendiri: ditunjukkan jalannya
  const TUNJUK = [[/\b(?:tiru foto|tiru warna|tiru tone|copy tone|(?:samain|samakan|kayak) (?:sama |dengan )?foto (?:contoh|ini|lain))\b/, 'Meniru foto lain butuh foto contohnya. Tempel fotonya lewat tombol foto di kotak ini.'], [/\b(?:lut|cube)\b/, 'LUT butuh berkasnya. Pilih berkasnya di Filter, bagian LUT.'], [/\b(?:gabung(?:kan|in)? foto|(?:ganti(?:in)?|ubah|change|replace) (?:the )?(?:latar|background|bg)(?:nya)?)\b/, 'Mengganti latar butuh foto latarnya. Pakai Gabung foto di halaman awal.'], [/\bzoom tajam\b/, 'Zoom tajam ada di halaman Potong, dipakai sesudah bagiannya dipilih.'], [/\b(?:before after|bandingkan|bandingin)\b/, 'Untuk membandingkan, pakai tombol Before After di atas.'], [/\b(?:simpan|simpen|save|download|unduh)(?:in|kan)?(?: fotonya)?\b/, 'Kalau sudah cocok, pakai tombol Simpan di atas.']];

  // Istilah yang salah ketik dibetulkan dulu ("kontrs", "sturasi", "filter sunset jinga"). Kata biasa tidak disentuh: itu sudah dipahami jaringannya
  const BAKU = 'kontras contrast saturasi saturation highlight highlights eksposur exposure brightness kecerahan kehangatan warmth vignette vibrance brilliance tekstur texture definisi definition dehaze gradasi shadow shadows motion streak analog radial linear luminance masking kurva filter filternya perjelas pertajam percantik blur glow'.split(' ');
  function eja(teks, p) {
    teks = Perintah.rapikan(teks);
    const nama = A.daftar(p).map(x => x.name.toLowerCase()), kata = new Set([...nama.flatMap(n => n.split(' ')), 'hutan', 'pantai', 'laut', 'siang', 'malam', 'santai']), w = teks.split(/([^a-z0-9]+)/).map(x => x.length < 5 || kata.has(x) ? x : Perintah.dekat(x, BAKU, x.length < 8 ? 1 : 2) ?? x);
    for (let i = 0; i < w.length; i += 2) for (const n of [3, 2, 1]) { // nama filter: beberapa kata sekaligus, atau satu kata sesudah "filter"
      const x = w.slice(i, i + n * 2 - 1), y = x.join(''); if (x.length < n * 2 - 1 || /[^a-z0-9 ]/.test(y) || y.length < 6 || n < 2 && !/^filter/.test(w[i - 2] ?? '') || x.every((k, j) => j % 2 || kata.has(k))) continue;
      const b = Perintah.dekat(y, nama.filter(z => z.split(' ').length === n), y.length < 10 ? 1 : 2); if (b) { w.splice(i, x.length, ...b.split(/( )/)); break; }
    }
    return w.join('');
  }

  // Halaman Text: "tambah teks Liburan warna kuning di bawah", 'tulis "Bali 2026" pakai font caveat', "tulisannya gedein", "hapus teksnya".
  // Dibaca paling dulu dari ketikan aslinya: isinya boleh kata apa saja, jadi tidak boleh sampai ke pembaca yang lain
  const CAT = { putih: 0, white: 0, hitam: 1, black: 1, krem: 2, cream: 2, kuning: 3, yellow: 3, emas: 3, gold: 3, jingga: 4, oranye: 4, orange: 4, merah: 5, red: 5, pink: 6, ungu: 7, purple: 7, biru: 8, blue: 8, hijau: 9, green: 9 };
  const JENIS = { ...Object.fromEntries(A.teks.HURUF.flatMap(([k, n]) => [n.toLowerCase(), n.toLowerCase().split(' ')[0], k].map(x => [x, k]))), 'tulisan tangan': 'caveat', handwriting: 'caveat', latin: 'vibes', sambung: 'vibes', 'mesin ketik': 'ketik', typewriter: 'ketik', pixel: 'piksel', elegan: 'cormorant', marker: 'spidol' };
  const pilihan = o => Object.keys(o).sort((a, b) => b.length - a.length).join('|'), SAMBUNG = '(?:(?:dan|sama|yang|yg|terus|jadi|ke|and|with|in|pakai|pake|dengan|di)\\s+)*';
  // Dari belakang, satu-satu. baru = tulisan baru: warnanya harus didahului "warna", supaya "tulis Langit Biru" tetap utuh
  const CIRI = baru => { const w = baru ? '' : '?', akhir = [
    [`(?:(?:warna(?:nya)?|colou?r|in)\\s+(?:jadi |ke )?)${w}(${pilihan(CAT)})`, k => ({ warna: A.teks.WARNA[CAT[k]] })],
    [`(?:(?:font|huruf)(?:nya)?\\s+(?:jadi |ke )?)${w}(${pilihan(JENIS)})(?: font)?`, k => ({ huruf: JENIS[k] })],
    [`(jangan |ga |gak |nggak |not |no )?(?:di)?(?:tebal|tebel|bold)(?:in|kan)?`, k => ({ tebal: !k })], [`(jangan |ga |gak |nggak |not |no )?(?:di)?(?:miring|italic)(?:in|kan)?`, k => ({ miring: !k })],
    [`(jangan |ga |gak |nggak |tanpa |not |no )?(?:di ?)?(?:garis ?bawah|underlined?)(?:in|i)?`, k => ({ garis: !k })],
    [baru ? '(?:yang |yg |ukuran(?:nya)? )(?:gede|besar|big|large)' : '(?:(?:lebih|kurang|agak|more) )?(?:di)?(?:gede|besar|big|large|kekecilan)(?:in|kan|r|ger)?', () => ({ kali: 1.5 })],
    [baru ? '(?:yang |yg |ukuran(?:nya)? )(?:kecil|small)' : '(?:(?:lebih|kurang|agak|ke|more) ?)?(?:di)?(?:kecil|small|kegedean|kebesaran)(?:in|kan|er)?', () => ({ kali: 0.65 })],
    ['(?:(?:taruh|taro|letaknya|pindah(?:in|kan)?|geser(?:in)?|move|put) )*(?:di|ke|at|on|in|to) ?(?:the )?(?:paling |bagian )?(atas|bawah|tengah|top|bottom|middle|center)(?: foto(?:nya)?| of the photo)?', k => ({ y: /atas|top/.test(k) ? 0.14 : /bawah|bottom/.test(k) ? 0.86 : 0.5 })],
    ['(?:(?:di|ke|to|on|in) )?(?:the )?(?:foto(?:nya)?|photo|gambar(?:nya)?)|dong|deh|ya|aja|please|pls', () => ({})],
  ].map(([r, f]) => [new RegExp(`(?:^|[\\s,]+)${SAMBUNG}(?:${r})[\\s,.!]*$`, 'i'), f]);
    return s => { let x = {}; for (let m, i = 0; i < 9; i++) { const c = akhir.find(([r]) => m = s.match(r)); if (!c) break; x = { ...c[1](m[1]?.toLowerCase()), ...x }; s = s.slice(0, m.index); } return [s.trim(), x]; }; };
  const cirinya = CIRI(false), ciriBaru = CIRI(true), BARU = /(?:(?:tolong|coba|please|pls)\s+)*(?:(?:tambah(?:in|kan)?|kasih|kasi|pasang(?:in)?|buat(?:in|kan)?|bikin(?:in)?|taruh|taro|add|put|insert)\s+(?:(?:a|some|the)\s+)?(?:teks|text|tulisan|caption)|tulis(?:in|kan)?|write)(?:nya)?(?![a-z])\s*(?:(?:yang )?(?:isinya|bacaannya|bertuliskan|saying|that says)|[:=])?\s*/i;
  const BENDA = /(?:^|\s)(?:teks|text|tulisan|font|huruf)(?:nya)?(?=\s|$)/i, KERJA = /(?:^|\s)(?:tolong|coba|bikin|buat|jadi(?:in|kan)?|ganti(?:in)?|ubah|taruh|taro|pindah(?:in|kan)?|geser(?:in)?|warna(?:nya)?|ukuran(?:nya)?|isi(?:nya)?|make|change|move|the|colou?r|size|to|ke)(?=\s|$)/gi;
  function tulisan(teks, p) {
    const mau = [], sisa = [], kutip = []; let t = teks.replace(/["“”]([^"“”]+)["“”]|(?<![a-z])['‘]([^'’]+)['’](?![a-z])/gi, (_, a, b) => `\u0001${kutip.push(a ?? b) - 1}\u0001`);
    const petik = s => { const m = s.match(/\u0001(\d+)\u0001/); return m && [kutip[m[1]], s.slice(0, m.index), s.slice(m.index + m[0].length)]; };
    const satu = s => { // satu potong kalimat: mengubah atau menghapus tulisan yang sudah ada, atau bukan soal tulisan
      if (!BENDA.test(s)) return sisa.push(s);
      if (/^\s*(?:hapus|buang|hilangin|hilangkan|remove|delete|lepas)\s+(?:semua |all |the )*(?:teks|text|tulisan)(?:nya)?(?: semua(?:nya)?| tadi| itu| dong)*\s*$/i.test(s)) return p.teks ? mau.push({ apa: 'teks', hapus: true }) : sisa.push(s);
      const q = petik(s), [r, x] = cirinya((q ? q[1] : s).replace(BENDA, ' ').trim()); if (r.replace(KERJA, ' ').trim() || !q && !Object.keys(x).length) return sisa.push(s);
      mau.push(p.teks ? { apa: 'teks', x, ...(q && { isi: q[0], ganti: true }) } : { apa: 'pesan', isi: 'Belum ada tulisan di foto ini. Coba "tambah teks Liburan".' });
    };
    for (const s of t.split(/\s*,?\s+(?:terus|trus|lalu|abis itu|habis itu|then)\s+/i)) {
      const m = s.match(BARU); if (!m) { s.split(/\s*,\s*/).forEach(satu); continue; }
      const depan = s.slice(0, m.index).replace(/[\s,]*(?:dan|sama|and)?[\s,]*$/i, ''), ekor = s.slice(m.index + m[0].length), q = petik(ekor); if (depan) depan.split(/\s*,\s*/).forEach(satu);
      let isi, x; if (q) { isi = q[0]; const [a, ...lain] = q[2].split(/\s*,\s*/), c = cirinya(a); x = { ...ciriBaru(q[1])[1], ...c[1] }; for (const s of [c[0], ...lain]) { const d = cirinya(s); if (d[0]) sisa.push(d[0].replace(/^(?:dan|sama|and)\s+/i, '')); else x = { ...x, ...d[1] }; } } else [isi, x] = ciriBaru(ekor);
      mau.push(isi ? { apa: 'teks', isi: isi.slice(0, 300), x } : { apa: 'pesan', isi: 'Sebut tulisannya, misalnya "tambah teks Liburan". Bisa juga ditulis sendiri di Text.' });
    }
    return { mau, sisa: mau.length ? sisa.filter(Boolean).join(', ') : teks };
  }

  // Keluhan orang biasa (tidak menyebut nama fiturnya) diterjemahkan ke perintah baku atau dijawab terus terang. Cuma potongan kalimat yang cocok utuh
  const AKU = '(?: (?:gw|gue|gua|aku|saya|ku))?', KELUHAN = [
    [`kulit(?:nya|ku)?${AKU} (?:jadi )?belang.*`, 'Kulit belang belum bisa diratakan. Percantik cuma untuk jerawat dan bintik.'],
    [`mata(?:nya|ku)?${AKU} (?:jadi )?merah.*`, 'Mata merah karena flash belum bisa dibetulkan.'],
    [`gigi(?:nya|ku)?${AKU} (?:agak )?kuning.*`, 'Memutihkan gigi belum ada.'],
    [`(?:foto|gambar)(?:nya|ku)?${AKU} (?:agak )?miring(?: banget)?|lurus(?:in|kan) foto(?:nya)?`, 'Meluruskan foto belum ada. Kalau kepalanya yang miring, ketik "tegakin kepalanya".'],
    [`kepala(?:nya|ku)?${AKU} miring(?: banget| parah)?`, '=tegakin kepalanya'],
    [`(?:ada )?orang (?:lain |lewat )*(?:di )?belakang(?:ku|nya)?${AKU}(?: (?:ganggu|mengganggu|ngerusak|bikin jelek))?(?: banget)?`, '=hapus orang di belakang'],
    [`(?:latar|background|bg)(?:nya)? (?:berantakan|rame|ramai|semrawut)(?: banget)?`, '=blur latar'],
    [`(?:buat|untuk|jadiin) (?:foto )?(?:profil|profile|cv|lamaran|linkedin)(?: kerja)?`, '=potong 1:1, terangin wajah, blur latar'],
    [`(?:buat|untuk) (?:foto )?(?:jualan|dagangan|produk|katalog)(?: di \\w+)?`, '=potong 1:1, terangin, perjelas'],
    [`(?:(?:gw|gue|gua|aku|saya) )?(?:jadi )?(?:kegelapan|gelap)(?: banget)? (?:gara ?gara|karena|kena) ?backlight|(?:kena )?backlight`, '=terangin orangnya'],
    [`(?:pegang(?:in|kan)|kasih pegang)${AKU} (.+)`, '=tambahin $1'],
    [`(?:angkat|turunin|turunkan|gerakin|gerakkan|tekuk) (?:tangan|lengan|kaki)(?:ku|nya)?(?: (?:gw|gue|gua|aku|saya))?(?: (?:kiri|kanan)(?:ku|nya)?)?(?: sedikit| dikit)?`, '!pose'],
    [`(?:biar |bikin )?(?:mirip|kayak|seperti) (?:kayak )?foto (?:ini|contoh|itu)`, 'Meniru foto lain butuh foto contohnya. Tempel fotonya lewat tombol foto di kotak ini.'],
    [`(?:gabung(?:in|kan)?) (?:sama|dengan|ke) (?:foto )?.+`, 'Menggabung butuh foto keduanya. Pakai Gabung foto di halaman awal.'],
    [`(?:kasih|kasi|tulis(?:in)?|pasang) nama${AKU}(?: (?:di )?(?:atas|bawah|tengah))?`, 'Namanya apa? Ketik misalnya: tambah teks Dina di bawah.'],
  ].map(([r, j]) => [new RegExp(`^(?:${r})$`), j]);
  function keluhan(asli) {
    if (/["“”'‘’]/.test(asli)) return { teks: asli, mau: [] }; // ada kutipan: itu isi tulisan, jangan disentuh
    const mau = []; let kena = false;
    const potong = asli.split(/\s*(?:[,;]|\s(?:terus|trus|lalu)\s)\s*/).map(s => {
      const k = s.toLowerCase().replace(/\b(?:tolong|coba|dong|deh|ya|aja|nih|please|pls)\b|[.!?]/g, ' ').replace(/\s+/g, ' ').trim();
      for (const [re, j] of KELUHAN) { const m = k.match(re); if (!m) continue; kena = true; if (j[0] === '=') return j.slice(1).replace('$1', m[1] ?? ''); if (j === '!pose') mau.push({ apa: 'pose', halaman: true }, { apa: 'pesan', isi: 'Tarik titik sendinya di Ubah Pose.' }); else mau.push({ apa: 'pesan', isi: j }); return ''; }
      return s;
    });
    return kena ? { teks: potong.filter(Boolean).join(', '), mau } : { teks: asli, mau };
  }

  return function sebut(asli, p) {
    const jujur = keluhan(asli), { mau: tulis, sisa: teks } = tulisan(jujur.teks, p);
    tulis.unshift(...jujur.mau);
    let t = ' ' + eja(teks.toLowerCase(), p).replace(/\s+/g, ' ').replace(/ ?: ?(?=\d)/g, ':') + ' '; const mau = tulis;
    const ambil = (re, buat) => { t = t.replace(new RegExp(`(?<![a-z0-9])${PAKAI}(?:${re})(?![a-z0-9])`, 'g'), (m, ...x) => { const letak = x.findIndex(v => typeof v === 'number'), g = x.slice(0, letak), mati = TOLAK.test(t.slice(0, x[letak])), a = buat(g, mati, m, x[letak]); if (!a) return m; mau.push(a); return ' , '; }); };
    for (const [re, isi] of TUNJUK) if (re.test(t)) { mau.push({ apa: 'pesan', isi }); t = t.replace(new RegExp(re.source + '(?:(?! (?:terus|trus|tapi|tp|dan|sama|and|then) )[^,.;])*'), ' , '); }

    // Ubah Pose: kepala yang miring ditegakkan atau dimiringkan. Bagian badan lain ditarik sendiri di halamannya
    const KEPALA = `(?:the |my |her |his )?(?:kepala|head)${NYA}(?: (?:gw|gue|gua|aku|saya|ku|dia|orangnya))?`, TEGAK = '(?:di)?(?:tegak|lurus)(?:in|kan)?';
    // Halamannya dibuka. "pose" sendirian juga. Nama lamanya masih dikenali
    ambil('puppet ?(?:warp|wrap)|(?:fitur|halaman|menu|buka|open) (?:ubah )?pose|ubah pose(?:nya)?', (g, mati) => mati ? null : { apa: 'pose', halaman: true });
    if (t.trim() === 'pose') { t = ' '; mau.push({ apa: 'pose', halaman: true }); }
    ambil(`${TEGAK} ${KEPALA}|(?:straighten|unti?lt) ${KEPALA}|${KEPALA} (?:(?:yang |yg )?miring(?: banget)?[ ,]*)?(?:tolong |bikin |biar |jadi |jd )*${TEGAK}(?: lagi)?|${KEPALA} (?:jangan |jgn |ga usah |gak usah )miring`, (g, mati) => mati ? { apa: 'pesan', isi: 'Oke, kepalanya dibiarkan.' } : { apa: 'pose', mau: { tegak: true } });
    ambil(`(?:(?:di)?miring(?:in|kan)|tilt) ${KEPALA}(?: (?:agak|dikit|sedikit|a bit))?(?: (?:ke|to the|to))?(?: (kiri|kanan|left|right))?(?: (\\d{1,2})(?: ?(?:derajat|deg\\w*))?)?|${KEPALA} (?:agak |bikin |di)*miring(?:in|kan)?(?: (?:ke|to the|to))? (kiri|kanan|left|right)(?: (\\d{1,2})(?: ?(?:derajat|deg\\w*))?)?`, ([a, m, b, n], mati) => mati ? { apa: 'pesan', isi: 'Oke, kepalanya dibiarkan.' } : ({ apa: 'pose', mau: { kepala: (/^(?:kiri|left)$/.test(a ?? b) ? -1 : 1) * Math.min(40, +(m ?? n ?? 12)) } }));

    // Sebutan lain untuk menegakkan kepala, dan "kepalanya miring" saja
    ambil('(?:di ?)?(?:tegap(?:in|kan)?|luruskan(?:lah)?) (?:kepala|pala|head)(?:nya|ku)?|(?:tegak|tegap|lurus)(?:in|kan)? (?:kpala|pala)(?:nya|ku)?|(?:kepala|kpala|pala)(?:nya|ku)?(?: (?:gw|gue|aku|saya))? miring(?: (?:banget|bgt|dikit|nih))?(?:,? (?:(?:tolong|coba) )?(?:(?:di)?(?:tegak|tegap|lurus)(?:in|kan)?|luruskan))?|(?:kpala|pala)(?:nya|ku)? (?:di)?(?:tegak|tegap|lurus)(?:in|kan)', (g, mati) => mati ? { apa: 'pesan', isi: 'Oke, kepalanya dibiarkan.' } : { apa: 'pose', mau: { tegak: true } });
    // Tangan, kaki, atau badan ditarik sendiri di halaman Ubah Pose: jangan dikira suasana
    ambil('(?:angkat(?:in|kan)?|turun(?:in|kan)|tekuk(?:in|kan)?|gerak(?:in|kan)|naik(?:in|kan)|lurus(?:in|kan)|tegak(?:in|kan)|luruskan|raise|lift|lower|bend|move) (?:(?:the|my|his|her|kedua|dua) )?(?:(?:left|right) )?(?:tangan|lengan|siku|kaki|lutut|badan|tubuh|arm|hand|elbow|leg|knee)(?:nya|ku)?(?: (?:kiri|kanan)(?:nya)?)?(?: (?:dikit|sedikit|ke atas|ke bawah))?|geser posisi badan(?:nya)?|ganti (?:pose|posisi badan)(?:nya)?', (g, mati) => mati ? null : { apa: 'pesan', isi: 'Tangan, kaki, atau badan digerakkan lewat halaman Ubah Pose: tandai titiknya, lalu tarik.' });
    // Yang dilarang "blur" atau "efek buram" itu dua-duanya: blur latar dan motion blur
    ambil('(?:jangan|jgn|tanpa|ga usah|gausah|gak usah|nggak usah|tidak usah|ga perlu|gak perlu|tidak perlu)(?: (?:di)?(?:pakai|pake|pakein|kasih|kasi|tambah(?:in|kan)?|ada))*(?: efek)? (?:nge)?(?:blur|buram|burem)(?:in|kan)?(?:nya)?(?! (?:latar|background|muka|wajah))', () => { mau.push({ apa: 'gerak+', batas: true, di: '' }); return { apa: 'buram+', batas: true, di: '' }; });
    ambil('(?:kasih |tambah(?:in|kan)? )?efek (?:cahaya|sinar)(?:nya)?(?! (?:lampu|neon|bulan))', (g, mati) => mati ? null : { apa: 'sinar+', di: '' });
    ambil('(?:ada )?(?:cahaya|sinar)(?:nya)? (?:dri|dari) (?:arah |pojok |sudut |samping |sebelah )?(?:kanan|kiri|atas)(?: (?:atas|bawah|kanan|kiri))?', (g, mati) => mati ? null : { apa: 'sinar+', di: '' });
    ambil('(?:kok |loh |lho )?mana (?!yang |yg )(?:si )?[a-z]+(?:nya)?(?: kok)? (?:ga|gak|nggak|belum|blm|tidak) (?:ada|muncul|keluar|kelihatan|keliatan)|kok [a-z]+nya (?:ga|gak|nggak|belum|blm|tidak) (?:ada|muncul|keluar)', () => ({ apa: 'pesan', isi: 'Kalau bendanya belum muncul, ketik lagi lengkap, misalnya "tambahin burung di langit".' }));

    ambil('(?:(?:balik(?:in|kan)?|pakai|pake|back|kembali(?:kan)?) )?(?:(?:ke|to|the|yang) )*(?:filter(?:nya)? (?:yang )?(?:tadi|sebelumnya|sebelum ini)|previous filter|last filter)', (g, mati) => mati ? null : { apa: 'ganti', tadi: true });
    ambil(`(?:(?:crop|potong|rasio|ukuran|format)(?:in|kan)?${NYA} )?(?:foto${NYA} )?(?:ke |jadi |rasio |ukuran )*(${RASIO})`, ([r]) => ({ apa: 'rasio', r }));
    ambil('(?:crop|potong|ukuran|rasio|pas(?:kan|in)?|size|fit)(?:in|kan)?(?:nya)? (?:foto(?:nya)? )?(?:jadi |ke |buat |untuk |for |to )*([a-z]+(?: [a-z]+)?)', ([k]) => { const r = UNTUK.find(([re]) => re.test(k)); return r && { apa: 'rasio', r: r[1] }; });

    // Nama filter. Yang cuma satu kata harus didahului kata "filter", supaya tidak tertukar dengan kata biasa
    const nama = A.daftar(p).map(x => [x.name.toLowerCase(), x.filter]).sort((a, b) => b[0].length - a[0].length);
    for (const [n, kode] of nama) if (t.includes(n)) ambil(`${n.includes(' ') ? '(?:filter(?:nya)? )?' : 'filter(?:nya)? '}${n}(?: (\\d{1,3}) ?%?)?`, ([k], mati) => mati ? null : { apa: 'f:' + kode, kuat: k });
    // "filter piknik": cukup kata belakangnya, asal cuma satu filter yang punya
    ambil(`filter(?:nya)? (?:(?:yang|ke|jadi|to) )*([a-z]+)(?: (\\d{1,3}) ?%?)?`, ([w, k], mati) => { const x = w.length > 3 ? nama.filter(([n]) => n.split(' ').length > 1 && n.split(' ').at(-1) === w) : []; return x.length === 1 && !mati ? { apa: 'f:' + x[0][1], kuat: k } : null; });
    if (mau.some(a => a.apa.startsWith('f:'))) t = t.replace(/(?<![a-z])(?:gonta[ -]?ganti|ganti(?:in)?|tukar|tuker|ubah|change|switch|try|coba)(?: (?:ke|jadi|to|pakai|pake|the|dong|yang|yg))*(?= ,)/g, ' ');
    // "ganti filter": yang lain dari yang sekarang. Suasana di belakangnya ("ganti filter vintage") dibaca seperti biasa
    ambil(`(?:gonta[ -]?ganti|gant[iu]|gantiin|gantikan|tukar|tuker|ubah|acak|random|change|switch|swap|try|coba|cari|pilih|pilihin|next|another|other|different)(?:in|kan)?(?: (?:the|a|ke|pakai|pake|dong|coba|another|other|different|new|aja))*(?: filter(?:nya|s)?)(?: (?:yang|yg|lain|lainnya|laen|beda|baru|berikutnya|selanjutnya|dong|lagi|ya|aja|ke|jadi|to|pakai|pake))*|filter(?:nya)? (?:yang |yg )?(?:lain|lainnya|laen|beda|baru|berikutnya|selanjutnya)`, (g, mati) => mati ? null : { apa: 'ganti' });
    ambil('(?:ganti|ubah|change|switch)(?:in)? (?:ke|jadi|to)', (g, mati, m, letak) => Perintah.cari?.(t.slice(0, letak).trim().split(' ').at(-1))?.l === 'benda' ? null : { apa: 'ganti', ragu: true }); // "kopinya ganti jadi es teh": bendanya, bukan filternya
    ambil(`(?:tanpa|jangan pakai|jangan pake|hapus|lepas|no) filter${NYA}`, () => ({ apa: 's:natural' }));
    ambil(`(?:kekuatan(?: filter)?|filter)${NYA} (?:jadi |ke |di )?(\\d{1,3}) ?%?`, ([k]) => ({ apa: 'kekuatan', kuat: Math.min(100, +k) }));

    // Perjelas dan Pertajam wajah
    ambil(`(?:(?:per)?(?:tajam|jelas)(?:in|kan)?|jernihkan|jernihin|benerin|restore|fix|unblur|sharpen|enhance) (?:the |my )?(?:wajah|muka|face)${NYA}|(?:wajah|muka|face)${NYA} (?:burem|blur|buram|pecah|ga jelas|gak jelas|blurry)`, (g, mati) => ({ apa: 'wajah', mati }));
    ambil(`perjelas(?:in)?(?: (?:foto|gambar)${NYA})?(?! ?(?:langit|baju|detail|warna|latar|air|tanaman))|(?:di)?(?:jadi(?:in|kan)? )?(?:hd|4k|8k|ultra hd)(?:in|kan)?|upscale|enhance(?: the)?(?: photo| quality)?|(?:foto|gambar|photo)${NYA} (?:burem|blur|buram|pecah|kabur|ga jelas|gak jelas|kurang jelas|blurry|pixelated)(?:,? (?:tolong )?(?:per)?(?:jelas|tajam|bener|bagus)(?:in|kan)?)?`, (g, mati) => ({ apa: 'jelas', mati }));
    ambil(`(jangan )?jaga (?:warna )?kulit${NYA}`, ([x], mati) => ({ apa: 'kulit', mati: mati || !!x }));
    ambil(`cahaya laut`, (g, mati) => ({ apa: 'laut', mati }));

    // Gaya glow, arah motion blur, kurva
    ambil(`glow${NYA} (?:gaya |style )?(bloom|streak|analog)|(bloom|streak|analog) glow|gaya (streak|analog|bloom)`, (g, mati) => mati ? null : { apa: 'gayaglow', g: g.find(Boolean) });
    ambil(`(?:film )?grain${NYA} (?:film |yang |ukuran |lebih |agak )*(?:(halus|kecil|fine)|(sedang|medium)|(kasar|besar|gede|coarse))|(?:(fine)|(medium)|(coarse|rough)) (?:film )?grain`, ([a, b, c, d, e, f], mati) => mati ? null : { apa: 'butir', g: a || d ? 'halus' : b || e ? 'sedang' : 'kasar' });
    ambil(`(?:motion blur|blur gerak|panning)${NYA}(?: ke| arah(?:nya)?| secara)* (?:(horizontal|mendatar|samping|kiri|kanan)|(vertikal|vertical|tegak|atas|bawah)|(diagonal|miring|serong)|(-?\\d{1,2}) derajat)`, ([, tegak, miring, n], mati) => mati ? null : { apa: 'arah', arah: n ? +n : tegak ? 90 : miring ? 45 : 0 });
    ambil(`(?:kurva${NYA}|curves?|s[- ]curve)(?: (?:s|huruf s|jadi|ke|yang|gaya))*(?: (lurus|reset|lembut|soft|pudar|matte|fade|sinema|cinema\\w*|kontras|contrast))?`, ([k], mati) => ({ apa: 'kurva', n: mati ? null : KURVA.find(([re]) => re.test(k ?? 'x'))[1] }));

    // Color mixer dengan angka: "hijau saturasi -30"
    ambil(`(?:color mixer |mixer )?(${Object.keys(WARNA).join('|')})${NYA} (rona|hue|saturasi|saturation|kepekatan|terang|luminance|lightness)${NYA} ?(?:jadi |ke )?([+-]?\\d{1,3})`, ([w, s, n]) => ({ apa: 'mixer', i: WARNA[w], j: SISI.findIndex(re => re.test(s)), n: +n, w, s }));

    // Color Grading. Yang disebut duluan menentukan pasangannya: tempatnya dulu ("bayangan biru") atau warnanya dulu ("teal shadows", "biru di bayangan")
    const Z = Object.keys(ZONA).join('|'), C = [...Object.keys(WARNA), ...Object.keys(SUHU)].join('|'), N = '(?: (?:di )?(\\d{1,3})(?![\\d:]) ?%?)?', dulu = t.match(new RegExp(`(?<![a-z])(?:(${Z})|(${C}))(?![a-z])`));
    if (dulu) ambil(`(?:(?:color|colour|split)? ?(?:grading|toning) )?` + (dulu[1] ? `(${Z})${NYA} (?:(?:di)?(?:kasih|kasi|bikin|jadi|jadiin|ke|agak|lebih|warna|to|more|slightly) )*(${C})${N}` : `(${C}) (?:(?:di|ke|buat|untuk|in|on|to|the|bagian) )*(${Z})${NYA}${N}`), (g, mati) => {
      const [z, w] = dulu[1] ? g : [g[1], g[0]]; return mati ? null : { apa: 'grading', i: ZONA[z], w, h: SUHU[w] ?? RONA[WARNA[w]], s: g[2] ? Math.min(100, +g[2]) : 30 };
    });

    // Geseran dengan angkanya: "kontras 20" berarti tepat 20, "naikin kontras 20" berarti ditambah 20
    for (const [k, n] of Object.entries(GESER)) {
      ambil(`((?:naik|turun|tambah|kurang)\\w* )?(?:${n})${NYA} ?(naik\\w* |turun\\w* |tambah\\w* |kurang\\w* )?(?:jadi |ke |di |to |sebesar |= ?)?([+-]?\\d{1,3}) ?%?`, ([a, b, v]) => ({ apa: 'geser', k, n: +v, arah: TURUN.test(a ?? b ?? '') ? -1 : a || b ? 1 : 0 }));
      if (/^(brilliance|gradasi|black|white|definition)$/.test(k)) ambil(`((?:naik|turun|tambah|kurang)\\w* )?(?:${n})${NYA}( (?:di)?(?:naik|turun|tambah|kurang)\\w*)?`, ([a, b], mati) => ({ apa: 'geser', k, n: mati ? 0 : 30, arah: mati ? 0 : TURUN.test(`${a ?? ''} ${b ?? ''}`) ? -1 : 1 }));
    }

    // "glownya kurangin", "kabutnya kebanyakan", "less glow": efek yang sedang dipakai ditipiskan, bukan dimatikan. Yang tidak dipakai dibaca Perintah (kabut asli fotonya, foto yang burem)
    for (const k of ['glow', 'gerak', 'buram', 'sinar', 'kabut', 'vignette', 'aura']) if (p.adj[k] > 0) { const n = GESER[k], D = '( dikit| sedikit| banget| a (?:bit|little|lot)| slightly)?', T = '(?:di)?(?:kurang(?:in|i|kan)|turun(?:in|kan)|kecil(?:in|kan)|tipis(?:in|kan))';
      ambil(`(?:${T}|(?:reduce|lower|decrease|less|tone down|too much))${D} (?:the |efek |cahaya )*(?:${n})(?: effect)?${NYA}${D}|(?:efek )?(?:${n})${NYA} (?:(?:nya |agak |masih |is |tolong )*)(?:${T}|(?:ke|ter)lalu (?:kuat|tebal|tebel|terang|banyak|berasa|lebay|gelap|kenceng|kencang|keras)|kebanyakan|ketebelan|kekuatan|kekencengan|berlebihan|lebay|too (?:much|strong|bright|heavy|thick))${D}`, g => { const d = g.find(Boolean) ?? ''; return { apa: 'geser', k, arah: 0, n: Math.round(p.adj[k] * (/banget|lot/.test(d) ? 0.25 : d ? 0.7 : 0.5)) }; }); }

    // Aura: badannya yang jadi cahaya. "Glowing" saja bukan ini (itu efek glow, atau mukanya dicerahkan), kecuali badannya yang disebut
    const AURA = { putih: 'putih', white: 'putih', emas: 'emas', gold: 'emas', kuning: 'emas', pink: 'pink', biru: 'biru', blue: 'biru', hijau: 'hijau', green: 'hijau' };
    ambil(`(?:aura(?:nya)?(?!\\w| ?(?:ma?gh?rib|mahal|mewah|positif|bintang|keluar))|(?:(?:seluruh |se)?(?:badan|tubuh)(?:nya)?|orang(?:nya)?|org(?:nya)?|subjek(?:nya)?)(?: (?:gw|gue|gua|aku|saya|ku))?(?: (?:jadi|jd|bikin|dibikin|dibuat))? (?:(?:me)?nyala|bercahaya|jadi cahaya)|(?:badan|tubuh)(?:nya)?(?: (?:gw|gue|gua|aku|saya|ku))? (?:jadi )?glow(?:ing)?|glow(?:ing)? se(?:luruh )?badan(?:[- ]badan)?|(?:make )?(?:the )?(?:person|body) glow(?:ing)?)(?: (?:warna )?(${Object.keys(AURA).join('|')}))?`, ([w], mati, m, di) => /(?:kurang|turun|kecil)\w*\s*$|(?:less|reduce)\s*$/.test(t.slice(0, di)) ? null : { apa: 'aura', w: AURA[w], mati });

    // Jenis mask: dipakai untuk perintah di kalimat yang sama, atau dengan setelan bawaannya kalau tidak ada
    let topeng = null; ambil('(?:mask(?:ing)? )?(radial|linear|luminance|luminosity)(?: (?:filter|gradient|mask(?:ing)?))?(?: (?:di|ke|pada|on|to|buat|untuk))?', ([j], mati) => mati ? null : (topeng = { radial: 'lingkaran', linear: 'garis' }[j] ?? 'terang', { apa: 'topeng', j: topeng }));
    return { mau, topeng, sisa: t.replace(/[\s,]+/g, m => m.includes(',') ? ', ' : ' ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/^(?:dan|sama|terus|trus|and|then|plus|lalu|tapi|tp)$/, '') };
  };
};

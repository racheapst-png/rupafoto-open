// Benda yang ditaruh di foto dan bisa diubah terus: dikecilkan, ditekuk, dipanjangkan, dibalik. Semuanya di perangkat, tanpa server.
// Hitungannya di boneka.wasm (rust/boneka), sendinya ditemukan sendiri dari bentuk gambarnya. Di sini cuma nama bagiannya, perintahnya, dan letaknya di foto
const Boneka = (() => {
  const RAPAT = 52; // banyaknya kotak jaring di sisi terpanjang
  let modul;
  const siapkan = async bait => { modul = await WebAssembly.compile(bait); };
  // gambar: { data, width, height } RGBA. Nama bagiannya diisi sesudahnya di b.ujung
  async function buat(gambar) {
    const w = (await WebAssembly.instantiate(modul)).exports, { width: W, height: H, data } = gambar;
    const p = w.ambil(data.length); new Uint8Array(w.memory.buffer, p, data.length).set(data); let n = w.pasang(p, W, H, RAPAT); w.lepas(p, data.length);
    if (!n) throw Error('Gambarnya kosong');
    const mat = w.ambil(24), induk = [], asal = [], tebal = [], cabang = [], daftar = () => { induk.length = n; for (let i = 0; i < n; i++) { induk[i] = w.sendi(i, 2); asal[i] = [w.sendi(i, 3), w.sendi(i, 4)]; tebal[i] = w.sendi(i, 5); } asal.length = tebal.length = cabang.length = n; for (let i = 0; i < n; i++) cabang[i] = induk.filter(p => p === i).length; }; daftar();
    const ujung = {};
    // Dari pangkal ke ujung, berhenti di percabangan. Yang masih setebal badan bukan bagian dari ekor atau kakinya
    const ruas = u => { const r = []; for (let i = u; i >= 0 && induk[i] >= 0; i = induk[i]) { r.unshift(i); if (cabang[induk[i]] > 1) break; } while (r.length > 1 && tebal[r[0]] > tebal[0] * 0.6) r.shift(); return r; };
    const baca = () => asal.map((_, i) => [w.sendi(i, 0), w.sendi(i, 1)]);
    let kini = baca(), hasil = null; const isi = k => new Float32Array(w.memory.buffer, w.titik(k), w.banyak() * 2);
    const asalnya = isi(0).slice(); const susun = (target, kali = 14) => { w.bebaskan(); target.forEach((t, i) => t && w.tahan(i, t[0], t[1])); w.tekuk(kali); };
    // Tiap sendi diputar sebanyak sudut[i], yang sesudahnya ikut terbawa
    const putar = sudut => { const lama = kini, baru = [lama[0]], total = [0]; for (let i = 1; i < n; i++) { const p = induk[i], a = total[p] + (sudut[i] ?? 0), v = [lama[i][0] - lama[p][0], lama[i][1] - lama[p][1]], c = Math.cos(a), s = Math.sin(a); total[i] = a; baru[i] = [baru[p][0] + v[0] * c - v[1] * s, baru[p][1] + v[0] * s + v[1] * c]; } kini = baru; susun(kini, 20); };
    const b = {
      W, H, induk, ujung, ruas, sendi: () => kini,
      // bagian yang letaknya sudah ditandai (naga dan makhluk lain), 0..1 dari gambarnya
      tandai(bagian) { const dipakai = new Set(); for (const [k, titik] of Object.entries(bagian).filter(([, t]) => Array.isArray(t))) this.ujung[k] = titik.map(([x, y]) => { const i = asal.map(([a, b], i) => [cabang[i] || !i || dipakai.has(i) ? 1e9 : Math.hypot(a - x * W, b - y * H), i]).sort((a, b) => a[0] - b[0])[0][1]; dipakai.add(i); return i; }); },
      // Rangka yang sudah ditandai menggantikan yang ditemukan sendiri: [[x, y, induk], ...], yang pertama pusatnya
      rangka(s) { const q = w.ambil(s.length * 12); new Float32Array(w.memory.buffer, q, s.length * 3).set(s.flat()); w.rangka(q, s.length); w.lepas(q, s.length * 12); n = s.length; daftar(); kini = baca(); },
      asal: i => asal[i],
      // Beberapa titik gambarnya dipindah sekaligus: [[dari, ke], ...]. Sisanya ikut sekaku mungkin
      pegang(t, kali = 24) { w.bebaskan(); for (const [a, k] of t) w.pegang(...a, ...k); w.tekuk(kali); kini = baca(); },
      regang: () => w.regang(),
      jarak: Math.max(W, H) / RAPAT, gerak: () => [asalnya, isi(0).slice()], // letak semua titik jaringnya: semula dan sekarang
      batas: () => [0, 1, 2, 3].map(k => w.batas(k)),
      ukur(daftar, f) { for (const i of daftar) if (induk[i] >= 0) w.ukur(i, f); kini = baca(); },
      tekuk(u, derajat) { const r = ruas(u), s = {}; for (const i of r) s[i] = derajat * Math.PI / 180 / r.length; putar(s); },
      // naik = ujungnya jadi lebih tinggi, ke arah mana pun bendanya menghadap
      angkat(u, derajat) { const r = ruas(u), a = kini[induk[r[0]]] ?? kini[r[0]], t = kini[u]; this.tekuk(u, derajat * (t[0] < a[0] ? 1 : -1)); },
      // Ditarik jari: anggota badan yang sama ikut lentur, sisanya diam
      tarik(i, x, y) { const bebas = new Set(ruas(i)); let k = i; while (cabang[k] === 1) { k = induk.indexOf(k); bebas.add(k); } bebas.delete(ruas(i)[0] === i ? -1 : ruas(i)[0]); susun(kini.map((t, j) => j === i ? [x, y] : bebas.has(j) ? null : t), 8); },
      lepas() { kini = baca(); },
      simpan: () => [isi(0).slice(), isi(1).slice()],
      pulang(s) { w.semula(); s?.forEach((v, k) => isi(k).set(v)); kini = baca(); },
      // Melengkung mulus dari dari[x, y] ke ke[x, y], derajat positif = searah jarum jam
      lengkung(dari, ke, derajat) { w.lengkung(...dari, ...ke, derajat * Math.PI / 180); kini = baca(); },
      lukis(lebar, tinggi, m) {
        const n = lebar * tinggi * 4; if (!hasil || hasil[1] < n) { if (hasil) w.lepas(...hasil); hasil = [w.ambil(n), n]; }
        new Float32Array(w.memory.buffer, mat, 6).set(m); w.lukis(hasil[0], lebar, tinggi, mat);
        return new ImageData(new Uint8ClampedArray(w.memory.buffer, hasil[0], n).slice(), lebar, tinggi);
      },
    };
    return b;
  }

  /* ---------- perintah dari ketikan ---------- */
  // Kembali daftar tindakan: { apa, ... }. nama = nama benda yang dikenali Perintah.tutup, urut sesuai kalimatnya. punya = nama bagian yang ada di bendanya, punya.nama = pola nama bendanya sendiri
  const takar = t => { const x = t.match(/(\d+(?:[.,]\d+)?) ?(?:x|kali)\b/); if (x) return +x[1].replace(',', '.'); const p = t.match(/(\d+) ?(?:%|persen|percent)/); if (p) return 1 + p[1] / 100; return /\b(dikit|sedikit|dkt|sdikit|agak|slightly|a bit|little)\b/.test(t) ? 1.18 : /\b(banget|bgt|bgtt*|jauh|super|sangat|much|a lot|way)\b/.test(t) ? 2 : 1.45; };
  const BAGIAN = [['kaki depan', /\bkaki\w* (?:yang )?(?:di )?depan|front leg|\btangan\w*|\barms?\b/], ['kaki belakang', /\bkaki\w* (?:yang )?(?:di )?belakang|(?:back|hind) leg/], ['kaki', /\b(?:kaki|kakin?ya?|leg|legs|feet)\w*\b/], ['ekor', /\b(?:ekor|buntut|tail|ekr)\w*\b/], ['kepala', /\b(?:kepala|kpala|kpla|pala|leher|mulut|moncong|head|neck)\w*\b/], ['sayap', /\b(?:sayap|sayp|wing)\w*\b/], ['hidung', /\b(?:hidung|cockpit|kokpit|nose)\w*\b/], ['sirip', /\b(?:sirip|fin|fins)\w*\b/], ['pinggiran', /\b(?:pinggir|tepi|brim)\w*\b/], ['puncak', /\b(?:puncak|pucuk)\w*\b/], ['lampu', /\b(?:lampu|lmpu|lamp)\w*\b/]];
  const KECIL = /kecil|kcil|kcl|smaller|shrink|mungil|mini(?:in)?\b/, GEDE = /ge?de|besar|bsar|bigger|larger|enlarge|raksasa/, PENDEK = /pendek|pndek|pndk|shorten|shorter|cebol/, PANJANG = /panjang|pnjang|pnjng|lengthen|longer|tinggiin/;
  const NAIK = /angkat|naik|ke ?atas|keatas|dongak|\bup\b|raise|lift/, TURUN = /turun|nunduk|tunduk|ke ?bawah|kebawah|\bdown\b|lower/, KIRI = /\bkiri|kri\b|\bleft/, KANAN = /\bkanan|knan\b|\bright/;
  const WARNA = [[/\bmerah(?! ?muda)|\bred\b/, 'merah'], [/pink|merah ?muda/, 'pink'], [/oren|orange|jingga/, 'oren'], [/kuning|yellow/, 'kuning'], [/hijau|ijo|green/, 'hijau'], [/toska|tosca|cyan/, 'toska'], [/biru|blue/, 'biru'], [/ungu|purple/, 'ungu'], [/cok[le]+[ae]?t|brown/, 'coklat'], [/hitam|item\b|black/, 'hitam'], [/putih|white/, 'putih'], [/emas|gold/, 'emas'], [/abu|gr[ae]y|silver|perak/, 'abu']];
  // Pose yang fotonya memang disiapkan. '' = pose awalnya
  const POSE = { lari: /\blari|berlari|\bngebut|\brun|gallop/, makan: /\bmakan|merumput|\beat|graz/, tidur: /\btidur|rebahan|tiduran|\bsleep|lying/, duduk: /\bduduk|\bsit/, samping: /(?:dari|tampak) ?samping|from the side/, menjauh: /menjauh|terbang pergi|fly away/, melintas: /melintas|lewat|terbang (?:ke )?samping/, terbang: /\bterbang|\btrbang|\bfly/, nengok: /(?:nengok|noleh|menoleh|liat|lihat) ?(?:in)? ?(?:ke )?(?:kamera|gw|gue|aku|sini)|look at/, belakang: /(?:dari|tampak|hadap|madep) ?belakang|membelakangi|from behind/, depan: /(?:dari|tampak|hadap|madep) ?(?:ke )?depan|from (?:the )?front/, galak: /galak|marah|ngamuk|menggeram|ngaum|mengaum|roar|angry/, intip: /ngintip|mengintip|nunduk|merunduk|\bcrouch/ };
  const pilihPose = (t, ada) => (c => c.length ? c[t.length % c.length] : null)(ada.filter(k => POSE[k.replace(/\d+$/, '')]?.test(t))) ?? (ada.length && /mendarat|napak|\bjalan|\bbiasa|\bland\b|\bnormal/.test(t) ? '' : null);
  // Keluhan itu permintaan kebalikannya: "kegedean" artinya minta dikecilin, bukan digedein
  const KELUH = [[/\bke(?:ge?de|besar|bsar)an\b|\b(?:terlalu|kelewat|too) (?:ge?de|besar|big|large)\b/g, 'kecilin'], [/\bkekecil(?:an)?\b|\b(?:terlalu|kelewat|too) (?:kecil|small)\b/g, 'gedein'], [/\bkelebaran\b|\b(?:terlalu|kelewat|too) (?:lebar|wide)\b/g, 'sempitin'], [/\bkesempitan\b|\b(?:terlalu|kelewat|too) (?:sempit|narrow)\b/g, 'lebarin'], [/\b(?:kepanjangan|ketinggian)\b|\b(?:terlalu|kelewat|too) (?:panjang|tinggi|long|tall)\b/g, 'pendekin'], [/\bkependekan\b|\b(?:terlalu|kelewat|too) (?:pendek|short)\b/g, 'panjangin']];
  const LEBAR = /lebar|widen|wider|broader/, SEMPIT = /sempit|ramping|\bkurus|narrow|slimmer|thinner/;
  function paham(teks, nama = [], punya = []) {
    const t = KELUH.reduce((a, [r, g]) => a.replace(r, g), nama.reduce((a, n) => a.replace(n.toLowerCase(), ' '), teks.toLowerCase())), f = takar(t), kena = BAGIAN.find(([, r]) => r.test(t))?.[0] ?? (/nunduk|tunduk|dongak/.test(t) && punya.includes('kepala') ? 'kepala' : undefined), bagian = kena && Object.keys({ [kena]: 1 }).concat(kena === 'kaki' ? ['kaki depan', 'kaki belakang'] : []).filter(k => punya.includes(k)), ke = KIRI.test(t) ? -1 : KANAN.test(t) ? 1 : 0;
    if (/\b(ga ?jadi|gajadi|undo|batalin|balikin lagi|urungkan)\b/.test(t)) return [{ apa: 'urung' }];
    if (/semula|reset|pose awal|kaya tadi/.test(t)) return [{ apa: 'semula' }];
    const warna = WARNA.find(([r]) => r.test(t))?.[1]; if (warna && !/tambah|tmbah|tmbh|\badd\b/.test(t) && !nama.some(n => !punya.milik?.(n))) return [{ apa: 'warna', ke: warna }];
    if (/lengkung|lngkung|bengkok|bngkok|\bbend|curv|\bmelar ke|pisang/.test(t)) { const d = f < 1.3 ? 25 : f > 1.9 ? 95 : 55, set = /setengah|stengah|separo|separuh|half/.test(t); return [{ apa: 'lengkung', d: TURUN.test(t) ? -d : d, sisi: /belakang|ekor|buntut|\bback|tail/.test(t) ? 'belakang' : set || /depan|hidung|kepala|front|nose/.test(t) ? 'depan' : 'semua', ke }]; }
    if (/\b(ganti|gnti|ubah|replace|swap|jadiin)\w*/.test(t) && nama.length) return [{ apa: 'ganti', nama: nama.at(-1) }];
    if (/\b(hapus|apus|hps|ilang|hilang|buang|remove|delete)\w*/.test(t)) return kena ? [{ apa: 'tidak', kata: 'Menghapus sebagian badan belum bisa.' }] : [{ apa: 'hapus', nama: nama[0] }];
    if (/tambah|tmbah|tmbh|\bkasih?\b|\badd\b|\bput\b|taruh|taro|munculin|pasang|pakein|pakaikan|pakekan|\bwear/.test(t)) return nama.length ? nama.map((n, i) => ({ apa: 'tambah', nama: n, di: ke || (nama.length > 1 ? (i / (nama.length - 1) - 0.5) * 1.6 : 0), atas: /\batas|langit|sky/.test(t) })) : kena ? [{ apa: 'tidak', kata: 'Nambah anggota badan baru belum bisa. Yang sudah ada bisa dipanjangin, dipendekin, dan ditekuk.' }] : [];
    if (kena) {
      if (!bagian.length) return [{ apa: 'tidak', kata: `Benda ini tidak punya ${kena}.` }];
      const o = []; if (PENDEK.test(t) || KECIL.test(t) || SEMPIT.test(t)) o.push({ apa: 'ukur', bagian, f: 1 / f }); if (PANJANG.test(t) || GEDE.test(t) || LEBAR.test(t)) o.push({ apa: 'ukur', bagian, f });
      const d = f < 1.3 ? 14 : f > 1.9 ? 60 : 32; if (NAIK.test(t)) o.push({ apa: 'angkat', bagian, d }); else if (TURUN.test(t)) o.push({ apa: 'angkat', bagian, d: -d }); else if (/tekuk|bengkok|bend|lipat|goyang/.test(t)) o.push({ apa: 'tekuk', bagian, d });
      else if (ke && !o.length) o.push({ apa: 'ayun', bagian, d: d * ke });
      return o;
    }
    const arah = Arah.baca(t); if (arah) return [{ apa: 'arah', mau: arah }];
    const pose = pilihPose(t, punya.pose ?? []); if (pose != null) return [{ apa: 'pose', ke: pose }];
    if (/lari|lompat|loncat|\brun|jump/.test(t)) return [{ apa: 'lari' }];
    if (/\bbalik|\bflip|mirror/.test(t)) return [{ apa: 'balik' }];
    const o = [];
    // Lebarnya saja: "lebarin", "kecilin lebarnya", "rampingin"
    const lf = f < 1.3 ? 1.08 : f > 1.9 ? 1.35 : 1.18, sempit = SEMPIT.test(t) || /lebarnya/.test(t) && KECIL.test(t), lebar = sempit || LEBAR.test(t);
    if (lebar) o.push({ apa: 'lebar', f: sempit ? 1 / lf : lf });
    else if (KECIL.test(t)) o.push({ apa: 'besar', f: 1 / f }); else if (GEDE.test(t)) o.push({ apa: 'besar', f });
    if (PENDEK.test(t)) o.push({ apa: 'badan', f: 1 / f }); else if (PANJANG.test(t)) o.push({ apa: 'badan', f });
    if (/puter|putar|miring|rotate|tilt/.test(t)) o.push({ apa: 'putar', d: +(t.match(/(\d+) ?(?:derajat|deg|°)/)?.[1] ?? 20) * (KIRI.test(t) ? -1 : 1) });
    else { const j = f < 1.3 ? 0.06 : f > 1.9 ? 0.3 : 0.15, x = ke * j, y = NAIK.test(t) ? -j : TURUN.test(t) ? j : 0; if (/tengah|center|middle/.test(t)) o.push({ apa: 'letak', x: 0.5 }); else if (x || y) o.push({ apa: 'geser', x, y }); }
    return o;
  }
  return { siapkan, buat, paham, pose: pilihPose, warna: t => WARNA.find(([r]) => r.test(t))?.[1] ?? null };
})();

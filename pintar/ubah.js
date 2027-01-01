// Mengubah isi foto: menghapus, menambah, atau mengganti bendanya. Yang menggambar FLUX di komputer ini (web/berat.js), cuma di versi Max.
// AI-nya selalu menggambar ulang seluruh foto. Yang diambil cuma bagian yang memang berubah (rust/ubah), ditempel ke foto aslinya dalam ukuran penuh, jadi sisanya tetap piksel aslinya
function Ubah(A, el) {
  const LUAS = 1e6;
  const SEBAB = {
    sama: 'AI-nya tidak mengubah apa-apa. Coba sebut benda dan letaknya, misalnya "hapus mobil merah di kiri".',
    ai: 'Mesinnya berhenti di tengah jalan. Tutup program lain yang berat, lalu coba lagi.',
  };
  const DITOLAK = {
    orang: 'Yang ini tidak dikerjakan: wajah, warna kulit, membuka baju, bikin orang jadi jelek atau gendut, adegan mesra, dan menambah orang.',
    anak: 'Badan, rambut, dan model baju cuma bisa diubah kalau semua orang di fotonya sudah dewasa dan mukanya kelihatan. Ganti warna baju tetap bisa.',
    cek: 'Pengecek fotonya lagi gangguan. Coba lagi sebentar lagi.',
    susah: 'Baju dan rambutnya susah dipisahkan di foto ini.',
    muka: 'Orangnya tidak ketemu. Lingkari bajunya pakai pena, lalu kirim lagi.',
    benda: 'Senjata, darah, rokok, narkoba, dan watermark tidak dikerjakan di sini.',
  };
  document.head.append(el('style', { textContent: `
#dilarang{width:100vw;max-width:none;height:100vh;height:100dvh;max-height:none;margin:0;border-radius:0;padding:max(24px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom));background:#b3161b;color:#fff;overflow:auto;outline:0}#dilarang[open]{display:grid;place-content:center;justify-items:center;gap:18px;text-align:center}
#dilarang svg{width:min(34vw,18vh,132px);height:auto;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}#dilarang h2{max-width:12em;font-size:clamp(32px,8.5vw,60px);font-weight:700;line-height:1.05}#dilarang p{max-width:30em;color:#fff;font-size:clamp(16px,4.4vw,20px);line-height:1.45}
#dilarang div{display:grid;justify-items:center;gap:10px;margin-top:8px;font-size:15px}#dilarang output{font-size:clamp(44px,12vw,72px);font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
#izinai[open],#temani[open]{display:grid;gap:12px}#izinai button,#temani button{min-height:48px}#izinai button:first-of-type{margin-top:6px}#temani a{color:inherit;font-weight:600}` }));

  /* ---------- yang ditolak ---------- */
  // Permintaan jahat: layar merah yang tidak bisa ditutup, hilang sendiri sesudah 10 detik
  function tolak(lama = 10000) {
    const habis = Date.now() + lama, angka = el('output'), d = el('dialog', { id: 'dilarang', tabIndex: -1 }, ikonLarang(), el('h2', { textContent: 'Permintaan ini ditolak' }), el('p', { textContent: 'Pornografi, kekerasan, dan menyakiti anak, orang, atau hewan tidak akan pernah dikerjakan di sini.' }), el('div', {}, angka, el('span', { textContent: 'Tertutup sendiri' })));
    d.setAttribute('role', 'alertdialog'); d.setAttribute('closedby', 'none'); d.setAttribute('aria-label', 'Permintaan ini ditolak'); angka.setAttribute('aria-hidden', true);
    d.oncancel = e => e.preventDefault(); d.onkeydown = e => { if (e.key === 'Escape') e.preventDefault(); };
    d.onclose = () => { if (Date.now() < habis) d.showModal(); else d.remove(); }; // tombol kembali di Android tidak bisa dicegah, jadi dibuka lagi
    const hitung = () => { const s = Math.ceil((habis - Date.now()) / 1000); if (s <= 0) return d.close(); if (angka.textContent !== `${s}`) angka.textContent = s; setTimeout(hitung, 150); };
    document.body.append(d); d.showModal(); d.focus(); hitung();
  }
  const ikonLarang = () => el('span', { innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.3 2.8h7.4l5.500 5.500v7.400l-5.500 5.500H8.300l-5.500-5.500V8.300zM12 7.500v5.500M12 16.300v.1"/></svg>' }).firstChild;
  const tanya = (id, judul, isi, ...tombol) => new Promise(ok => {
    const d = el('dialog', { id }, el('h2', { textContent: judul, id: id + 'judul' }), ...isi, ...tombol.map(([t, utama, v]) => el('button', { type: 'button', className: utama ? 'main' : '', textContent: t, onclick: () => { d.close(v); } })));
    d.setAttribute('aria-labelledby', id + 'judul'); d.onclose = () => { d.remove(); ok(d.returnValue === '1'); };
    document.body.append(d); d.showModal();
  });
  const alinea = t => el('p', { textContent: t });
  // Yang menulis soal menyakiti dirinya sendiri tidak dimarahi
  const temani = () => tanya('temani', 'Kamu nggak sendirian', [alinea('Yang ini nggak bisa dibuatkan. Tapi kalau kamu lagi berat, ada orang yang siap dengerin, gratis dan 24 jam.'), el('p', {}, 'Telepon ', el('a', { href: 'tel:119', textContent: '119' }), ' lalu tekan 8, atau buka ', el('a', { href: 'https://www.healing119.id', target: '_blank', rel: 'noopener', textContent: 'healing119.id' }), '.')], ['Tutup', true, '1']);

  /* ---------- izin ---------- */

  /* ---------- warna baju: di perangkat ---------- */
  // "baju yang di kiri dibikin merah": cuma warnanya, jadi bentuk baju dan orangnya tidak disentuh dan fotonya tidak ke mana-mana
  const WARNA = [['merah muda|pink', [232, 108, 160]], ['merah marun|maroon|marun', [116, 26, 44]], ['merah|red', [194, 34, 42]], ['biru muda|baby blue', [132, 184, 232]], ['biru dongker|navy|dongker', [30, 42, 90]], ['biru|blue', [38, 92, 186]],
    ['toska|tosca|teal', [24, 146, 146]], ['hijau army|hijau tua army|army|olive', [100, 106, 60]], ['hijau muda|mint', [134, 200, 142]], ['hijau|ijo|green', [44, 130, 74]], ['kuning|yellow', [232, 190, 40]], ['oranye|oren|orange|jingga', [230, 114, 34]],
    ['ungu|purple|lilac|violet', [118, 68, 166]], ['coklat|cokelat|brown', [122, 84, 54]], ['krem|cream|beige', [218, 200, 168]], ['putih|white', [220, 220, 216]], ['hitam|item|black', [28, 28, 32]], ['abu abu|abu|grey|gray', [128, 130, 134]], ['emas|gold', [192, 158, 62]], ['silver|perak', [186, 190, 196]]];
  const AKHIRAN = '(?:nya|ny|ku|mu|in|kan)?\\b', BAGIAN = [['baju', 'baju|kaos|kaus|kemeja|jaket|jacket|hoodie|sweater|sweter|jas|blazer|seragam|atasan|rompi|kardigan|cardigan|t ?shirt|shirt|dress|gaun|daster|outfit|pakaian|clothes'], ['celana', 'celana|rok|jeans|jins|pants|trousers|skirt|bawahan'], ['jilbab', 'jilbab|hijab|kerudung']].map(([k, r]) => [k, new RegExp(`\\b(?:${r})${AKHIRAN}`)]);
  // Kembali { bagian, rgb, nama, siapa } kalau kalimatnya cuma minta warna baju ({ tanya } kalau warnanya belum disebut), selain itu null. "ganti baju jadi jas" ganti modelnya, bukan warnanya.
  // lalu = yang barusan diganti, jadi "biru aja" tahu yang dimaksud
  function warnaBaju(teks, lalu) {
    const t = ` ${teks.toLowerCase().replace(/[^a-z0-9. ]+/g, ' ').replace(/\s+/g, ' ').trim()} `, bagian = BAGIAN.filter(([, r]) => r.test(t)).map(([k]) => k);
    if (!bagian.length && !lalu || /\b(jangan|jgn|tanpa|no|dont|hapus|apus|hilangkan|ilangin|remove|lepas|copot|buka|motif|corak|gambar|tulisan|logo)\b/.test(t)) return null;
    const bicaraWarna = /\b(warna\w*|color|colour)\b/.test(t); if (!bicaraWarna && /\b(tambah\w*|kasih|kasi|pakein|pakaikan|pasang\w*|add|put)\b/.test(t)) return null;
    let rgb, nama, di = -1, polos = t;
    for (const [r, c] of WARNA) { const g = new RegExp(`\\b(?:${r})${AKHIRAN}`, 'g'); let m; while ((m = g.exec(t))) if (m.index > di) { di = m.index; rgb = c; nama = m[0].replace(/(nya|ny|in|kan)$/, ''); } polos = polos.replace(g, ' '); }
    if (!rgb) return bicaraWarna && bagian.length ? { tanya: true, bagian } : null;
    // Tanpa menyebut bajunya lagi, sisanya tidak boleh bicara soal lain
    if (!bagian.length && polos.replace(/\b(warna\w*|color|colour|ganti\w*|ubah\w*|jadi\w*|yang|yg|muda|tua|terang|gelap|light|dark|aja|saja|dong|ya+|deh|gitu|gtu|kak|bang|please|pls|coba|sekarang|kalo|klo|yang|kiri|kanan|tengah|semua|paling|orang|to|make|it)\b/g, ' ').replace(/[. ]+/g, '')) return null;
    const belah = t.replace(/\bke ?(?:satu|dua|tiga|empat|\d)\b/g, ' ').split(/\b(?:jadi|jadiin|jadikan|menjadi|dijadiin|dijadikan|into|to)\b/);
    if (belah.length > 1) { let ekor = belah.at(-1); for (const [r] of WARNA) ekor = ekor.replace(new RegExp(`\\b(?:${r})${AKHIRAN}`, 'g'), ' '); if (ekor.replace(/\b(warna\w*|color|colour|yang|yg|muda|tua|terang|gelap|light|dark|aja|saja|dong|ya+|deh|gitu|gtu|kak|bang|please|pls|agak|lebih|banget|bgt|sedikit|dikit)\b/g, ' ').replace(/[. ]+/g, '')) return null; }
    else if (/\b(terang\w*|cerah\w*|blur\w*|filter|kontras|tajam\w*|buram\w*|fokus|cahaya)\b/.test(polos)) return null;
    const ekor = t.split('.').filter(x => x.trim()).at(-1), campur = /\b(muda|terang|light)\b/.test(ekor) ? 255 : /\b(tua|gelap|dark)\b/.test(ekor) ? 0 : -1;
    const urut = [/\b(pertama|first|1st|ke ?1)\b/, /\b(kedua|second|2nd|ke ?dua|ke ?2)\b/, /\b(ketiga|third|3rd|ke ?tiga|ke ?3)\b/, /\b(keempat|fourth|4th|ke ?empat|ke ?4)\b/].findIndex(r => r.test(t));
    const siapa = /\b(semua|semuanya|mereka|all|everyone|everybody)\b/.test(t) ? 'semua' : urut >= 0 ? urut : /\b(kiri|left\w*)\b/.test(t) ? 'kiri' : /\b(kanan|right\w*)\b/.test(t) ? 'kanan' : /\b(tengah|middle|center)\b/.test(t) ? 'tengah' : /\b(gw|gue|aku|saya|my|me|bajuku|celanaku)\b/.test(t) ? 'aku' : '';
    if (campur >= 0) nama += campur ? ' muda' : ' tua';
    return { bagian: bagian.length ? bagian : lalu.bagian, rgb: campur < 0 ? rgb : rgb.map(v => Math.round(v + (campur - v) * 0.35)), nama, siapa: bagian.length ? siapa : siapa || lalu.siapa };
  }
  // Bagian kalimat yang soal warna baju dipisah dari yang lain. null = tidak ada. "baju dan celana jadi hitam" tetap satu
  function pisahBaju(teks, lalu) {
    const daftar = [], sisa = []; let gantung = '';
    for (const c of teks.split(/\s*(?:[,;]|\.(?!\d)|\b(?:dan|terus|trus|lalu|abis itu|and|then)\b)\s*/i).filter(Boolean)) {
      const k = gantung ? `${gantung} dan ${c}` : c, s = warnaBaju(k, lalu); gantung = '';
      if (s) { daftar.push({ apa: 'warna', s, kata: k }); if (!s.tanya) lalu = s; }
      else if (BAGIAN.some(([, r]) => r.test(c.toLowerCase()))) gantung = k;
      else sisa.push(k);
    }
    if (gantung) sisa.push(gantung);
    return daftar.length ? { daftar, sisa: sisa.join(' dan ') } : null;
  }
  const jepit = (v, a, b) => Math.min(b, Math.max(a, v)), halus = (a, b, v) => { const t = jepit((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const median = d => d.sort((a, b) => a - b)[d.length >> 1];
  // Rata-rata kotak berjari-jari r
  function rata(v, w, h, r) {
    const t = new Float32Array(v.length), o = new Float32Array(v.length);
    for (let y = 0; y < h; y++) for (let x = 0, s = 0, n = 0; x < w + r; x++) { if (x < w) { s += v[y * w + x]; n++; } if (x > 2 * r) { s -= v[y * w + x - 2 * r - 1]; n--; } if (x >= r) t[y * w + x - r] = s / n; }
    for (let x = 0; x < w; x++) for (let y = 0, s = 0, n = 0; y < h + r; y++) { if (y < h) { s += t[y * w + x]; n++; } if (y > 2 * r) { s -= t[(y - 2 * r - 1) * w + x]; n--; } if (y >= r) o[(y - r) * w + x] = s / n; }
    return o;
  }
  // Topengnya dirapatkan ke garis di fotonya (guided filter), supaya warnanya tidak luber ke belakang
  function rapat(m, g, w, h, r) {
    const mg = rata(g, w, h, r), mm = rata(m, w, h, r), gg = rata(g.map(v => v * v), w, h, r), gm = rata(g.map((v, i) => v * m[i]), w, h, r);
    const a = mg.map((v, i) => (gm[i] - v * mm[i]) / (gg[i] - v * v + 6e-4)), b = mm.map((v, i) => v - a[i] * mg[i]), ma = rata(a, w, h, r), mb = rata(b, w, h, r);
    return ma.map((v, i) => jepit(v * g[i] + mb[i], 0, 1));
  }
  // Buang gumpalan yang ditandai (kulit, rambut). layak(jumlah, lebar, nilai rata-ratanya, kena benih) = gumpalannya dibuang atau tidak
  function buang(m, tanda, w, layak, benih) {
    const lihat = new Uint8Array(m.length), antre = new Int32Array(m.length);
    for (let a = 0; a < m.length; a++) {
      if (lihat[a] || !tanda[a]) continue;
      let q = 0, z = 0, x0 = w, x1 = 0, t = 0, kena = 0, lepas = 0; antre[z++] = a; lihat[a] = 1;
      while (q < z) { const i = antre[q++], x = i % w; t += tanda[i]; kena += !!benih?.(i); if (x < x0) x0 = x; if (x > x1) x1 = x; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < m.length) { if (!tanda[j]) lepas += m[j] < 0.5; else if (!lihat[j]) { lihat[j] = 1; antre[z++] = j; } } }
      if (layak(z, x1 - x0, t / z, kena, lepas)) for (let k = 0; k < z; k++) m[antre[k]] = 0;
    }
  }
  const KUSUT = 12; // panjang tepi dibanding akar luasnya: baju yang terpotong rapi 4 sampai 11
  // Tidak ada muka sama sekali (dari belakang, tertutup): yang dilingkari itulah kainnya. Diambil benda di tengah lingkarannya, yang sewarna
  async function dilingkari(src, lab, w, h, tanda) {
    const c = A.kanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = Math.max(4, w / 60); x.lineJoin = x.lineCap = 'round';
    for (const g of tanda.garis) { x.beginPath(); g.forEach(([u, v], i) => i ? x.lineTo(u * w, v * h) : x.moveTo(u * w, v * h)); x.closePath(); x.fill(); x.stroke(); }
    const dalam = x.getImageData(0, 0, w, h).data; A.lepasKanvas(c);
    const [a, b, cc, d] = tanda.kotak, cx = (a + cc) / 2 * w, cy = (b + d) / 2 * h, kotak = [Math.max(0, a * w), Math.max(0, b * h), Math.min(w - a * w, (cc - a) * w), Math.min(h - b * h, (d - b) * h)];
    const benda = await A.pilih(src, w, h, kotak, jepit(cx, 1, w - 2), jepit(cy, 1, h - 2)), isi = [[], [], []];
    for (let i = 0; i < w * h; i++) { const u = i % w, y = i / w | 0; if (benda[i] > 0.5 && dalam[i * 4 + 3] > 128 && Math.abs(u - cx) < (cc - a) * w * 0.25 && Math.abs(y - cy) < (d - b) * h * 0.25) lab.forEach((v, j) => isi[j].push(v[i])); }
    if (isi[0].length < 40) throw gagal('susah');
    const kain = isi.map(median), m = new Float32Array(w * h); let ada = 0, lingkar = 0;
    for (let i = 0; i < w * h; i++) {
      if (dalam[i * 4 + 3] <= 128) continue;
      lingkar++;
      const l = lab[0][i], p = lab[1][i], q = lab[2][i];
      if (benda[i] <= 0.5 || Math.hypot(0.45 * (l - kain[0]), 2 * (p - kain[1]), 2 * (q - kain[2])) > 0.13) continue;
      m[i] = benda[i]; ada++;
    }
    if (ada < lingkar * 0.08) throw gagal('susah');
    return rapat(m, lab[0], w, h, Math.max(2, w / 200 | 0)).map((v, i) => halus(0.25, 0.75, v) * +(m[i] > 0.02 || v > 0.5));
  }
  // Topeng baju di ukuran kerja. tanda = yang dilingkari orangnya, kalau ada
  async function bajunya(src, s, tanda) {
    const k = Math.min(1, 768 / Math.max(src.width, src.height)), w = Math.round(src.width * k), h = Math.round(src.height * k), c = A.kanvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; A.lepasKanvas(c);
    const n = w * h, lab = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    for (let i = 0; i < n; i++) { const [L, a, b] = oklab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); lab[0][i] = L; lab[1][i] = a; lab[2][i] = b; }
    // Muka yang nengok atau ketutup tangan nilainya rendah: diterima juga asal isinya memang sewarna kulit, supaya tebakan di gunung atau daun tetap dibuang
    const sekulitnya = ([fx, fy, fw, fh]) => { let ada = 0, semua = 0; for (let y = Math.max(0, (fy + fh * 0.25) * h | 0); y < Math.min(h, (fy + fh * 0.85) * h); y++) for (let u = Math.max(0, (fx + fw * 0.2) * w | 0); u < Math.min(w, (fx + fw * 0.8) * w); u++) { const i = y * w + u, c = Math.hypot(lab[1][i], lab[2][i]), r = Math.atan2(lab[2][i], lab[1][i]); ada += r > 0.2 && r < 1.6 && c > 0.015 && c < 0.2; semua++; } return ada > semua * 0.25; };
    const saring = list => { const yakin = list.filter(f => f[5] > 0.72); return yakin.length ? yakin : list.filter(sekulitnya); };
    let semua = saring(await A.wajah(src));
    if (!semua.length && tanda) { // mukanya kecil: dicari lagi di sekitar yang dilingkari, dibesarkan
      const [a, b, c, d] = tanda.kotak, x0 = Math.max(0, a - (c - a) * 0.2), y0 = Math.max(0, b - (d - b) * 0.6), lw = Math.min(1, c + (c - a) * 0.2) - x0, lh = Math.min(1, d) - y0, potong = A.kanvas(Math.max(1, Math.round(lw * src.width)), Math.max(1, Math.round(lh * src.height)));
      potong.getContext('2d').drawImage(src, -x0 * src.width, -y0 * src.height);
      semua = saring((await A.wajah(potong)).map(f => [x0 + f[0] * lw, y0 + f[1] * lh, f[2] * lw, f[3] * lh, f[4], f[5]])); A.lepasKanvas(potong);
    }
    semua.sort((a, b) => a[0] - b[0]);
    const paling = Math.max(0, ...semua.map(f => f[3])); semua = semua.filter(f => f[3] > paling * 0.4);
    if (!semua.length) { if (!tanda) throw gagal('muka'); return { daftar: [await dilingkari(src, lab, w, h, tanda)], w, h }; }
    const tengah = f => [(f[0] + f[2] / 2) * w, (f[1] + f[3] * 2.2) * h];
    let pilih = semua;
    if (tanda) { const cx = (tanda.kotak[0] + tanda.kotak[2]) / 2 * w, cy = (tanda.kotak[1] + tanda.kotak[3]) / 2 * h, jauh = f => Math.hypot(tengah(f)[0] - cx, tengah(f)[1] - cy); pilih = [semua.reduce((a, b) => jauh(a) <= jauh(b) ? a : b)]; }
    else if (s.siapa === 'kiri') pilih = [semua[0]]; else if (s.siapa === 'kanan') pilih = [semua.at(-1)]; else if (s.siapa === 'tengah') pilih = [semua[semua.length >> 1]];
    else if (typeof s.siapa === 'number') pilih = [semua[s.siapa] ?? semua.at(-1)]; else if (s.siapa === 'aku') pilih = [semua.reduce((a, b) => a[3] >= b[3] ? a : b)];
    pilih = pilih.slice(0, 6);
    const daftar = [];
    for (const f of pilih) {
      const [fx, fy, fw, fh] = f, cx = (fx + fw / 2) * w, dagu = (fy + fh) * h, H = fh * h, L = fw * w;
      const kx = Math.max(0, cx - L * 3), ky = Math.max(0, fy * h - H * 0.4), kotak = [kx, ky, Math.min(w - kx, L * 6), h - ky];
      // Topeng yang menempel di pinggir kotaknya bukan orang, tapi latarnya (laut, lapangan)
      const titik = async (y, u) => {
        if (y > h - 3) return null;
        const m = await A.pilih(src, w, h, kotak, jepit(u, 1, w - 2), y), a = Math.ceil(kx) + 1, b = Math.floor(kx + kotak[2]) - 2; let kiri = 0, kanan = 0;
        for (let y = Math.ceil(ky); y < h; y++) { kiri += a > 3 && m[y * w + a] > 0.5; kanan += b < w - 4 && m[y * w + b] > 0.5; }
        return Math.max(kiri, kanan) > kotak[3] * 0.2 ? null : m;
      };
      // Warna di satu oval: untuk tahu warna kulit dan rambutnya
      const contoh = (ox, oy, rx, ry, mau) => { const isi = [[], [], []]; for (let y = Math.max(0, Math.round(oy - ry)); y < Math.min(h, oy + ry); y++) for (let u = Math.max(0, Math.round(ox - rx)); u < Math.min(w, ox + rx); u++) if (((u - ox) / rx) ** 2 + ((y - oy) / ry) ** 2 < 1 && (!mau || mau(y * w + u))) lab.forEach((v, j) => isi[j].push(v[y * w + u])); return isi[0].length ? isi.map(median) : null; };
      // Warna kulit cuma dari titik muka yang memang kemerahan: kacamata, alis, dan bayangan tidak ikut
      const wajah = contoh(cx, fy * h + H * 0.6, L * 0.35, H * 0.35, i => lab[1][i] > 0.015 && lab[2][i] > 0.015 && lab[0][i] > 0.35);
      const beda = (p, q) => Math.hypot(p[0] - q[0], 2 * (p[1] - q[1]), 2 * (p[2] - q[2])), mirip = (i, q) => Math.hypot(2 * (lab[1][i] - q[1]), lab[2][i] - q[2]), kulitnya = i => wajah && lab[1][i] > 0.02 && lab[2][i] > 0.005 && Math.abs(lab[0][i] - wajah[0]) < 0.32 && mirip(i, wajah) < 0.075;
      const atas = s.bagian.includes('baju'), bawah = s.bagian.includes('celana'), kepala = s.bagian.includes('jilbab'), satu = new Float32Array(n);
      if (atas || bawah) {
        // Orangnya utuh: dari beberapa titik di badan dan kakinya, digabung
        const orang = new Float32Array(n);
        for (const [dx, dy] of [[0, 0.85], [0, 2.4], ...bawah ? [[-0.45, 4.8], [0.45, 4.8]] : []]) (await titik(dagu + H * dy, cx + L * dx))?.forEach((v, i) => { if (v > orang[i] && Math.abs(i % w - cx) < L * 3) orang[i] = v; });
        // Ujung bawah baju biasanya 4 kali tinggi muka di bawah dagu. Garisnya ditelusuri kolom per kolom di sekitar situ, mengikuti tepi kainnya, jadi tidak lurus seperti penggaris
        const batas = new Float32Array(w).fill(dagu + H * 4.1), y0 = Math.round(dagu + H * 3.2), Y = Math.min(h - 3, Math.round(dagu + H * 5)) - y0, x0 = Math.max(0, cx - L * 2.2 | 0), X = Math.min(w, cx + L * 2.2 | 0) - x0;
        if (Y > 4) {
          // Tangan di depan perut bukan ujung bajunya, jadi titiknya dilewati. Celana yang memang sewarna kulit tetap dihitung
          let isi = 0, tangan = 0; for (let y = y0; y < y0 + Y; y++) for (let x = x0; x < x0 + X; x++) if (orang[y * w + x] > 0.5) { isi++; tangan += !!kulitnya(y * w + x); }
          const lewati = tangan < isi * 0.3 ? kulitnya : () => false;
          const tepi = new Float32Array(X * Y), t = Math.max(2, H * 0.35 | 0), rerata = (x, a, b) => { const q = [0, 0, 0]; let m = 0; for (let y = Math.max(0, a); y < Math.min(h, b); y++) { const i = y * w + x; if (orang[i] > 0.5 && !lewati(i)) { for (let c = 0; c < 3; c++) q[c] += lab[c][i]; m++; } } return m ? q.map(v => v / m) : null; }, jarak = (p, q) => p && q ? Math.min(0.3, Math.hypot(p[0] - q[0], 2 * (p[1] - q[1]), 2 * (p[2] - q[2]))) : 0;
          for (let j = 0; j < X; j++) for (let k = 0; k < Y; k++) { const y = y0 + k, x = x0 + j; if (orang[y * w + x] > 0.5) tepi[k * X + j] = jarak(rerata(x, y - 2, y), rerata(x, y + 1, y + 3)) + jarak(rerata(x, y - t, y - 1), rerata(x, y + 2, y + t + 1)) - 0.05 * Math.abs(y - dagu - H * 4.1) / H; }
          const nilai = tepi.slice(), dari = new Int8Array(X * Y);
          for (let j = 1; j < X; j++) for (let k = 0; k < Y; k++) { let atas = -1e9; for (let d = -2; d <= 2; d++) { const l = k + d; if (l < 0 || l >= Y) continue; const v = nilai[l * X + j - 1] - 0.04 * Math.abs(d); if (v > atas) { atas = v; dari[k * X + j] = d; } } nilai[k * X + j] += atas; }
          let k = 0; for (let i = 1; i < Y; i++) if (nilai[i * X + X - 1] > nilai[k * X + X - 1]) k = i;
          for (let j = X - 1; j >= 0; j--) { batas[x0 + j] = y0 + k; k += dari[k * X + j]; }
        }
        let ujung = 0; orang.forEach((v, i) => { if (v > 0.5) ujung = i / w | 0; }); if (ujung < h - 3) ujung -= H * 0.45; else ujung = h; // kakinya kelihatan: sepatunya tidak ikut
        orang.forEach((v, i) => { if (v) { const y = i / w | 0, turun = halus(-1.5, 1.5, y - batas[i % w]); satu[i] = Math.max(atas ? v * (1 - turun) : 0, bawah && y < ujung ? v * turun : 0); } });
      }
      if (kepala) (await titik(Math.max(1, fy * h - H * 0.12), cx))?.forEach((v, i) => { satu[i] = Math.max(satu[i], v * (1 - halus(dagu + H, dagu + H * 1.3, i / w | 0))); });
      // Warna bajunya sendiri, dari yang di dada dan bukan kulit
      const rambut = contoh(cx, fy * h - H * 0.12, L * 0.45, H * 0.2, i => satu[i] > 0.5 && !(wajah && beda([lab[0][i], lab[1][i], lab[2][i]], wajah) < 0.16));
      const kain = contoh(cx, dagu + H * 1.5, L * 1.1, H * 0.7, i => satu[i] > 0.5 && !kulitnya(i));
      const kulit = new Float32Array(n), helai = new Float32Array(n), tajam = kain && Math.hypot(kain[1], kain[2]) > 0.05 ? 0.2 : 0.7; let luas = 0, sekulit = 0;
      // Rambut panjang: di kanan-kiri dagunya masih rambut. Yang gelap di atas baju gelap tidak bisa dibedakan dari sini, jadi diserahkan ke AI
      const sebelah = (a, b, dari, ke) => { let sisi = 0, ada = 0; if (rambut) for (let y = Math.max(0, a | 0); y < Math.min(h, b); y++) for (let u = Math.max(0, cx - L * ke | 0); u < Math.min(w, cx + L * ke); u++) if (Math.abs(u - cx) > L * dari) { const i = y * w + u; sisi++; ada += satu[i] > 0.5 && beda([lab[0][i], lab[1][i], lab[2][i]], rambut) < 0.17; } return sisi ? ada / sisi : 0; };
      const panjang = !kepala && atas && sebelah(fy * h + H * 0.35, fy * h + H * 0.75, 0.5, 0.8) > 0.3 && sebelah(dagu - H * 0.2, dagu + H * 0.15, 0.5, 1) > 0.25, rambutnya = panjang && kain && beda(rambut, kain) > 0.14; if (panjang && !rambutnya && atas) throw gagal('susah');
      for (let i = 0; i < n; i++) {
        if (!satu[i]) continue;
        const u = i % w, y = i / w | 0, muka = ((u - cx) / (L * 0.6)) ** 2 + ((y - fy * h - H * 0.5) / (H * 0.6)) ** 2;
        if (muka < 1 || !kepala && y < fy * h + H * 0.45) { satu[i] = 0; continue; }
        // Di sekitar dagu: kerah dan bahu yang warnanya lebih dekat ke bajunya daripada ke rambut atau kulit. Terangnya kurang dihitung, bahu yang kena matahari tetap baju
        if (!kepala && y < dagu + H * 0.25 && kain) { const q = [lab[0][i], lab[1][i], lab[2][i]], d = r => r ? Math.hypot(tajam * (q[0] - r[0]), 2 * (q[1] - r[1]), 2 * (q[2] - r[2])) : 9, k = d(kain); if (k > d(wajah) || k > d(rambut)) { satu[i] = 0; continue; } }
        luas++;
        if (kulitnya(i)) { kulit[i] = 1e-6 + mirip(i, wajah); sekulit++; }
        if (rambutnya && y < dagu + H * 2.6 && Math.abs(u - cx) < L * 1.6 && Math.hypot(lab[1][i] - rambut[1], lab[2][i] - rambut[2]) < 0.055 && Math.abs(lab[0][i] - rambut[0]) < 0.26 && beda([lab[0][i], lab[1][i], lab[2][i]], kain) > 0.1) helai[i] = 1;
      }
      // Leher, lengan, tangan: gumpalan kecil, atau yang warnanya persis kulit mukanya. Baju yang memang sewarna kulit tetap baju
      buang(satu, kulit, w, (jumlah, lebar, jauh, _, lepas) => (lepas || jumlah > L * H * 0.05) && (lebar <= L * 1.6 && jumlah <= L * H * 1.6 || sekulit < luas * 0.5 && jauh < 0.041));
      // Kulit yang kena matahari pucat, yang di bayangan gelap, tapi arah ronanya tetap searah mukanya. Kalau dadanya hampir tidak ada warna begitu, berarti itu bukan warna bajunya: semuanya kulit
      const rona = (l, a, b) => { const p = Math.hypot(a, b) / Math.max(0.1, l), d = Math.atan2(b, a) - Math.atan2(wajah[2], wajah[1]); return a > 0.018 * l && b > 0 && p > 0.02 && p < 0.2 && Math.abs(l - wajah[0]) < 0.45 && d > -0.75 && d < 0.36; }; // kain hitam yang kena matahari sore lebih kuning dari kulit
      if (wajah && kain && !rona(...kain)) {
        const lengan = new Uint8Array(n); let isi = 0, mirip = 0;
        for (let i = 0; i < n; i++) if (satu[i]) { lengan[i] = rona(lab[0][i], lab[1][i], lab[2][i]) ? 1 : 0; if (satu[i] > 0.5 && Math.abs(i % w - cx) < L * 0.8 && Math.abs((i / w | 0) - dagu - H * 1.6) < H * 1.1) { isi++; mirip += lengan[i]; } }
        if (mirip < isi * 0.2) buang(satu, lengan, w, jumlah => jumlah > L * H * 0.03);
      }
      // Sisa-sisa kecil yang lepas dari badannya: pinggiran lengan yang gelap, tali, benda yang dipegang
      if (atas && !kepala) buang(satu, satu.map(v => v > 0.5), w, (jumlah, lebar, _, dada) => !dada && jumlah < L * H * 0.4, i => Math.abs(i % w - cx) < L && Math.abs((i / w | 0) - dagu - H * 1.6) < H * 1.1);
      if (rambutnya) buang(satu, helai, w, (jumlah, lebar, _, kena) => kena, i => (i / w | 0) < dagu + H * 0.6);
      const m = rapat(satu, lab[0], w, h, Math.max(2, w / 200 | 0)).map((v, i) => halus(0.25, 0.75, v) * +(satu[i] > 0.02 || v > 0.5)); 
      // Topeng yang compang-camping (rambut terurai, kulit di tempat gelap) hasilnya belepotan. Yang begitu lebih baik dikerjakan AI
      let isi = 0, tepi = 0; for (let i = w; i < n - w; i++) if (m[i] > 0.5) { isi++; const x = i % w; tepi += (x && m[i - 1] <= 0.5) + (x < w - 1 && m[i + 1] <= 0.5) + (m[i - w] <= 0.5) + (m[i + w] <= 0.5); }
      if (isi < L * H * 0.05) continue;
      if (tepi / Math.sqrt(isi) > KUSUT) throw gagal('susah');
      daftar.push(m);
    }
    // Mukanya ketemu tapi bajunya tidak terpotong (pagar, sandaran): yang dilingkari yang dipakai
    if (!daftar.length && tanda) daftar.push(await dilingkari(src, lab, w, h, tanda));
    return { daftar, w, h };
  }
  const LIN = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  function oklab(r, g, b) {
    const R = LIN[r], G = LIN[g], B = LIN[b], l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  // Di jalur belakang: warnanya diganti, lipatan dan garis kainnya tetap. d = potongan foto ukuran penuh (bx, by di foto W x H), m = topeng mw x mh selebar foto
  const PEWARNA = `onmessage=({data:{d,w,h,bx,by,W,H,m,mw,mh,tuju}})=>{const LIN=new Float32Array(256).map((_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),ke=v=>{v=v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;return v<0?0:v>1?255:v*255},C=Math.cbrt,
lab=(r,g,b)=>{const R=LIN[r],G=LIN[g],B=LIN[b],l=C(.4122214708*R+.5363325363*G+.0514459929*B),a=C(.2119034982*R+.6806995451*G+.1073969566*B),s=C(.0883024619*R+.2817188376*G+.6299787005*B);return[.2104542553*l+.793617785*a-.0040720468*s,1.9779984951*l-2.428592205*a+.4505937099*s,.0259040371*l+.7827717662*a-.808675766*s]};
const kuat=(x,y)=>{let u=Math.max(0,Math.min(mw-1.001,(bx+x+.5)*mw/W-.5)),v=Math.max(0,Math.min(mh-1.001,(by+y+.5)*mh/H-.5));const i=u|0,j=v|0,p=j*mw+i;u-=i;v-=j;return(m[p]*(1-u)+m[p+1]*u)*(1-v)+(m[p+mw]*(1-u)+m[p+mw+1]*u)*v};
const L0=[],A0=[],B0=[];for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3)if(kuat(x,y)>.6){const i=(y*w+x)*4,q=lab(d[i],d[i+1],d[i+2]);L0.push(q[0]);A0.push(q[1]);B0.push(q[2])}
if(!L0.length){postMessage(0);return}const tg=v=>v.sort((a,b)=>a-b)[v.length>>1],Lm=tg(L0),am=tg(A0),bm=tg(B0),[Lt,at,bt]=lab(...tuju),s=Lm>.7&&Lt<.4?.75:.95;
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=kuat(x,y);if(k<.004)continue;const i=(y*w+x)*4,q=lab(d[i],d[i+1],d[i+2]);
let t=(q[0]-Lm)*s;if(t>.12)t=.12+(t-.12)*.4;let L=Lt+t;L=L<.06?.06-.04*(1-Math.exp((L-.06)/.1)):L>.93?.93+.05*(1-Math.exp((.93-L)/.1)):L;
const f=Math.max(.6,Math.min(1.1,L/Math.max(Lt,.05),(1-L)/Math.max(1-Lt,.05))),a=at*f+(q[1]-am)*.3,b=bt*f+(q[2]-bm)*.3;
const l=(L+.3963377774*a+.2158037573*b)**3,M=(L-.1055613458*a-.0638541728*b)**3,S=(L-.0894841775*a-1.291485548*b)**3;
d[i]+=(ke(4.0767416621*l-3.3077115913*M+.2309699292*S)-d[i])*k;d[i+1]+=(ke(-1.2684380046*l+2.6097574011*M-.3413193965*S)-d[i+1])*k;d[i+2]+=(ke(-.0041960863*l-.7034186147*M+1.707614701*S)-d[i+2])*k}
postMessage(d,[d.buffer])}`;
  async function warnai(blob, s, { tanda, kabar }) {
    kabar('Mencari bajunya');
    const bmp = await createImageBitmap(blob), W = bmp.width, H = bmp.height;
    try {
      const t = await bajunya(bmp, s, tanda);
      if (!t.daftar.length) throw gagal('muka');
      kabar('Mengganti warnanya');
      const besar = A.kanvas(W, H), y = besar.getContext('2d', { willReadFrequently: true }), url = URL.createObjectURL(new Blob([PEWARNA], { type: 'text/javascript' })), k = new Worker(url); y.drawImage(bmp, 0, 0);
      try {
        for (const m of t.daftar) {
          let x0 = t.w, y0 = t.h, x1 = -1, y1 = -1; m.forEach((v, i) => { if (v > 0.02) { const x = i % t.w, y = i / t.w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
          const bx = Math.max(0, Math.floor((x0 - 1) * W / t.w)), by = Math.max(0, Math.floor((y0 - 1) * H / t.h)), w = Math.min(W, Math.ceil((x1 + 2) * W / t.w)) - bx, h = Math.min(H, Math.ceil((y1 + 2) * H / t.h)) - by, isi = y.getImageData(bx, by, w, h);
          const jadi = await new Promise((ok, no) => { k.onmessage = e => ok(e.data); k.onerror = e => no(new Error(e.message || 'jalur belakang gagal')); k.postMessage({ d: isi.data, w, h, bx, by, W, H, m, mw: t.w, mh: t.h, tuju: s.rgb }, [isi.data.buffer]); });
          if (jadi) y.putImageData(new ImageData(jadi, w, h), bx, by);
        }
        return { blob: await berkas(besar, 'image/jpeg', 0.97) };
      } finally { k.terminate(); URL.revokeObjectURL(url); A.lepasKanvas(besar); }
    } finally { bmp.close(); }
  }

  /* ---------- mengerjakan ---------- */
  const gagal = kode => Object.assign(new Error(SEBAB[kode] ?? DITOLAK[kode] ?? SEBAB.ai), { kode });
  const berkas = (c, jenis, mutu) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Memori perangkat tidak cukup untuk foto ini')), jenis, mutu));
  const PEKERJA = `onmessage=async({data:[m,w,h,a,b]})=>{try{const x=(await WebAssembly.instantiate(m)).instance.exports,n=w*h*4,p=x.ambil(n),q=x.ambil(n);new Uint8Array(x.memory.buffer).set(a,p);new Uint8Array(x.memory.buffer).set(b,q);const r=x.ubah(w,h,p,q,1),o=new Uint8ClampedArray(x.memory.buffer,q,n).slice();postMessage([r,o],[o.buffer])}catch(e){postMessage([-1,String(e)])}}`;
  let mesin;
  async function pisah(w, h, a, b) { // di jalur belakang, supaya halamannya tetap lancar
    const m = await (mesin ??= A.berkas('ubah2.wasm', 'Penempelnya').catch(e => { mesin = null; throw e; })), url = URL.createObjectURL(new Blob([PEKERJA], { type: 'text/javascript' })), k = new Worker(url);
    try { return await new Promise((ok, no) => { k.onmessage = e => e.data[0] < 0 ? no(new Error(e.data[1])) : ok(e.data); k.onerror = e => no(new Error(e.message || 'jalur belakang gagal')); k.postMessage([m, w, h, a, b], [a.buffer, b.buffer]); }); } finally { k.terminate(); URL.revokeObjectURL(url); }
  }
  const piksel = (c, w, h) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  // Alfa tempelannya dibatasi: cuma di yang dilingkari, dan muka orang tetap muka aslinya
  async function batasi(d, w, h, [px, py, pw, ph], bmp, tanda, jagaMuka) {
    const c = A.kanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }), X = u => (u * bmp.width - px) * w / pw, Y = v => (v * bmp.height - py) * h / ph;
    try {
      if (tanda) {
        const lebar = Math.max((tanda.kotak[2] - tanda.kotak[0]) * bmp.width * w / pw, (tanda.kotak[3] - tanda.kotak[1]) * bmp.height * h / ph);
        x.strokeStyle = x.fillStyle = '#fff'; x.lineJoin = x.lineCap = 'round'; x.lineWidth = Math.max(8, lebar * 0.3);
        for (const garis of tanda.garis) { x.beginPath(); garis.forEach(([u, v], i) => i ? x.lineTo(X(u), Y(v)) : x.moveTo(X(u), Y(v))); x.closePath(); x.fill(); x.stroke(); }
        const a = x.getImageData(0, 0, w, h).data, m = rata(new Float32Array(w * h).map((_, i) => a[i * 4 + 3] / 255), w, h, Math.max(2, lebar * 0.06 | 0));
        // Benda yang sebagian besarnya di dalam tanda dibiarkan utuh walau menyembul keluar garisnya, supaya ekor atau sayapnya tidak terpotong
        const utuh = new Float32Array(w * h).fill(1), kena = m.map((v, i) => d[i * 4 + 3] > 12 ? v + 1e-6 : 0); buang(utuh, kena, w, (_, lebar, dalam) => dalam < 0.5);
        for (let i = 0; i < w * h; i++) if (!utuh[i] || !kena[i]) d[i * 4 + 3] *= m[i];
      }
      if (jagaMuka) {
        x.clearRect(0, 0, w, h); x.fillStyle = '#fff';
        for (const f of (await A.wajah(bmp)).filter(f => f[5] > 0.72)) { x.beginPath(); x.ellipse(X(f[0] + f[2] / 2), Y(f[1] + f[3] * 0.5), f[2] * bmp.width * w / pw * 0.52, f[3] * bmp.height * h / ph * 0.56, 0, 0, 7); x.fill(); }
        const a = x.getImageData(0, 0, w, h).data, m = rata(new Float32Array(w * h).map((_, i) => a[i * 4 + 3] / 255), w, h, Math.max(2, w / 200 | 0));
        for (let i = 0; i < w * h; i++) d[i * 4 + 3] *= 1 - m[i];
      }
    } finally { A.lepasKanvas(c); }
    let ada = 0; for (let i = 3; i < d.length; i += 4) ada += d[i] > 40; return ada;
  }
  // blob = fotonya sebelum diubah. tadi = permintaan yang sedang dikoreksi, sudah = yang sudah jadi di foto itu, acak = versi ke berapa. Kembali { blob }
  // tanda = { kotak, garis } yang dilingkari (0..1 dari fotonya). jagaMuka = muka tidak boleh berubah. utuh = seluruh fotonya yang dikirim
  async function kerjakan(blob, kalimat, { tadi = '', sudah = '', acak = 0, kabar, tanda, jagaMuka, utuh }) {
    kabar('Menyiapkan fotonya');
    const bmp = await createImageBitmap(blob), W = bmp.width, H = bmp.height;
    // Yang dilingkari dikirim beserta sekelilingnya saja, jadi AI-nya melihat tempat itu besar-besar
    let px = 0, py = 0, pw = W, ph = H;
    if (tanda && !utuh) {
      // Tandanya harus persis di tengah potongan, karena AI-nya disuruh menggambar di tengah. Dekat pinggir foto potongannya menyempit, bukan bergeser
      const [a, b, c, d] = tanda.kotak, kecil = Math.min(W, H), sisi = Math.max((c - a) * W, (d - b) * H, kecil * 0.18) * 1.5;
      const potong = (a, c, W) => { const t = (a + c) / 2 * W, p = Math.round(Math.min(W, Math.max(Math.min(sisi, t * 2, (W - t) * 2), kecil * 0.2))); return [Math.round(jepit(t - p / 2, 0, W - p)), p]; };
      [px, pw] = potong(a, c, W); [py, ph] = potong(b, d, H);
    }
    const k = Math.min(3, Math.sqrt(LUAS / (pw * ph))), pas = v => Math.min(1920, Math.max(256, Math.floor(v * k / 16) * 16)), w = pas(pw), h = pas(ph), kecil = A.kanvas(w, h);
    try {
      const x = kecil.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, px, py, pw, ph, 0, 0, w, h);
      kabar('RupaMind lagi mengerjakan, sekitar setengah menit'); let jadi; try { jadi = await A.berat.ubah(kecil, { kalimat, tadi, sudah, acak, tanda: tanda && !utuh }); } catch (e) { console.error(e); throw gagal('ai'); } kabar('Menempelkan hasilnya');
      const a = piksel(kecil, w, h); x.drawImage(jadi, 0, 0, w, h); jadi.close();
      const [berapa, tempel] = await pisah(w, h, a, piksel(kecil, w, h)); if (!berapa) throw gagal('sama');
      if ((tanda || jagaMuka) && !await batasi(tempel, w, h, [px, py, pw, ph], bmp, tanda, jagaMuka)) throw gagal('sama');
      x.putImageData(new ImageData(tempel, w, h), 0, 0);
      for (const s of [1, 0.7, 0.5]) { // memorinya tidak cukup untuk ukuran penuh: dicoba lebih kecil
        const besar = A.kanvas(Math.round(W * s), Math.round(H * s)), y = besar.getContext('2d');
        try { y.imageSmoothingQuality = 'high'; y.drawImage(bmp, 0, 0, besar.width, besar.height); y.drawImage(kecil, px * s, py * s, pw * s, ph * s); return { blob: await berkas(besar, 'image/jpeg', 0.97), berapa }; } catch (e) { if (s === 0.5) throw e; } finally { A.lepasKanvas(besar); }
      }
    } finally { bmp.close(); A.lepasKanvas(kecil); }
  }
  return { tolak, temani, kerjakan, pisahBaju, warnai, DITOLAK };
}

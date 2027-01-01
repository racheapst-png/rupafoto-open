// Ringan, Menengah, atau Max. Cuma ada di aplikasi, tidak di web. Ringan = semuanya dikerjakan mesin bawaannya. Menengah = Perjelas lewat Kandinsky. Max = ditambah FLUX untuk mengubah isi foto dan Generate di Ubah Pose.
// Yang menjalankan modelnya aplikasi/src/berat.rs. Mesin beratnya gagal = balik ke cara Ringan, bukan galat
const Berat = (() => {
  const INGAT = 'rupafoto-versi', URUT = ['ringan', 'menengah', 'max'], panggil = (...a) => window.__TAURI__.core.invoke(...a);
  let pilih = 'ringan', alat = null, antre = Promise.resolve(); // pilih = yang sedang dipakai, selalu sudah terpasang
  try { pilih = URUT.includes(localStorage.getItem(INGAT)) ? localStorage.getItem(INGAT) : pilih; } catch { /* penyimpanannya dimatikan */ }
  const simpan = v => { pilih = v; try { localStorage.setItem(INGAT, v); } catch { /* dipakai selama aplikasinya terbuka */ } tombol(); };
  const periksa = async () => { alat = await panggil('perangkat').catch(() => null); if (pilih !== 'ringan' && !alat?.[pilih].terpasang) simpan('ringan'); return alat; };
  const siap = periksa(), pakai = async v => { await siap; return URUT.indexOf(pilih) >= URUT.indexOf(v); }, max = () => pilih === 'max';
  // Satu per satu: dua model sekaligus tidak muat di kartunya
  const giliran = f => { const h = antre.then(f); antre = h.catch(() => {}); return h; };
  const png = async c => new Uint8Array(await new Promise((ok, no) => c.toBlob(b => b ? b.arrayBuffer().then(ok, no) : no(new Error('Fotonya gagal dibaca')), 'image/png')));
  const kirim = (apa, c, headers) => giliran(async () => { const isi = await png(c); Saraf.free(); return createImageBitmap(new Blob([await panggil(apa, isi, { headers })], { type: 'image/png' })); });
  const kanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  // Kembali undefined = kerjakan dengan mesin bawaan, null = dihentikan orangnya. mirip = pemeriksa di jelas.js: hasilnya masih orang dan benda yang sama atau tidak
  const PANJANG = 4096, WAJAH = 40;
  async function perjelas(src, faces, step, least, isi, mirip) {
    if (!await pakai('menengah')) return;
    const lama = Math.max(src.width, src.height); if (lama > PANJANG && isi > 0.6) return; // lebih besar dari yang sanggup dihasilkan modelnya
    // Yang burem dikecilkan dulu sampai sebesar isinya, supaya modelnya tidak mengira buremnya itu bentuk aslinya
    const k = Math.min(1, isi < 0.6 ? isi : 1, PANJANG / lama), w = Math.max(64, Math.round(src.width * k)), h = Math.max(64, Math.round(src.height * k)), skala = [4, 2, 1].find(s => Math.max(w, h) * s <= PANJANG) ?? 1;
    const c = Gpu.resized(src, w, h), luas = w * h * skala * skala / 1e6; let henti = false, out;
    let cepat = 11; try { cepat = +localStorage.getItem('rupafoto-laju') || cepat; } catch { /* pakai perkiraan */ }
    const mulai = Date.now(), jam = setInterval(async () => { if (!henti && await step(Math.min(0.97, 1 - Math.exp(-1.6 * (Date.now() - mulai) / 1000 / (8 + luas * cepat)))) === false && !henti) { henti = true; panggil('batal'); } }, 400);
    try {
      const b = await kirim('perjelas', c, { skala: String(skala), kreatif: '0' });
      try { localStorage.setItem('rupafoto-laju', ((Date.now() - mulai) / 1000 / luas).toFixed(1)); } catch { /* lain kali diperkirakan lagi */ }
      // Hasilnya tidak pernah lebih kecil dari fotonya
      const z = Math.max(1, src.width * least / b.width); out = kanvas(Math.round(b.width * z), Math.round(src.height / src.width * b.width * z)); const x = out.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, out.width, out.height); b.close();
      // Wajah yang isinya cuma belasan piksel pasti karangan modelnya: di situ foto aslinya yang dipakai, dibesarkan halus
      for (const [fx, fy, fw, fh] of faces.filter(f => f[2] * src.width * Math.min(1, isi) < WAJAH)) {
        const a = Math.ceil(fw * out.width * 1.5), t = Math.ceil(fh * out.height * 1.5), g = kanvas(a, t), y = g.getContext('2d'), kiri = (fx + fw / 2) * out.width - a / 2, atas = (fy + fh / 2) * out.height - t / 2, r = src.width / out.width;
        y.imageSmoothingQuality = 'high'; y.setTransform(1 / r, 0, 0, 1 / r, -kiri, -atas); y.drawImage(src, 0, 0); y.setTransform(a / 2, 0, 0, t / 2, a / 2, t / 2);
        const s = y.createRadialGradient(0, 0, 0.55, 0, 0, 1); s.addColorStop(0, '#000'); s.addColorStop(1, 'transparent'); y.globalCompositeOperation = 'destination-in'; y.fillStyle = s; y.fillRect(-1, -1, 2, 2); x.drawImage(g, kiri, atas); g.width = 0;
      }
      if (henti) { out.width = 0; return null; }
      if (mirip(src, out, faces) <= 1) { console.warn('Hasil Kandinsky tidak mirip aslinya'); out.width = 0; return; }
      return { out, plain: false, real: isi > 0.25 ? null : [Math.round(src.width * isi), Math.round(src.height * isi)] };
    } catch (e) { out && (out.width = 0); if (henti) return null; console.error(e); return; } finally { henti = true; clearInterval(jam); Gpu.drop(c); }
  }

  // Badan, rambut, dan baju orang tidak diubah di aplikasi: tidak ada yang bisa memeriksa umur orangnya di sini. Menambah topi atau menghapus orang yang lewat boleh
  const ORANG = /\b(?:gw|gue|aku|saya|dia|badan|tubuh|perut|rambut|orang|cewe[k]?|cowo[k]?|anak|bayi|ibu|bapak|teman|temen|pacar|baju|kaos|kaus|kemeja|jaket|jas|sweater|hoodie|celana|rok|gaun|dress|jilbab|hijab|kerudung|lengan|kancing|me|him|her|his|she|he|body|hair|person|man|woman|girl|boy|child|shirt|jacket|coat|pants|jeans|skirt|sleeves?|clothes|outfit)(?:nya|ku|mu)?\b/i;
  const KAIN = /\b(?:baju|kaos|kaus|kemeja|jaket|jas|sweater|hoodie|celana|rok|gaun|dress|jilbab|hijab|kerudung|lengan|kancing|shirt|jacket|coat|pants|jeans|skirt|sleeves?|clothes|outfit)(?:nya|ku|mu)?\b/i;
  const orangnya = (aksi, kata) => aksi.some(a => a !== 'tambah') && (aksi.every(a => a === 'hapus') ? KAIN : ORANG).test(kata);
  const perintah = ({ kalimat, tadi, sudah, tanda }) => `Edit this photo exactly as asked (the request may be in casual Indonesian). Keep everything else exactly the same: framing, colors, background, and every person's face, body, pose, and clothing. Everyone stays fully and modestly dressed. Never add a person. Match the photo's existing light, shadows, perspective, and grain. ${sudah ? `Already done in this photo, do not repeat it: "${sudah}". ` : ''}${tadi ? `First request: "${tadi}". Correction after seeing a draft: "${kalimat}". Make one edit that follows the first request with the correction applied.` : `Request: "${kalimat}".`}${tanda ? ' The change goes in the middle of this image. Anything new must be big and clearly visible, filling about two thirds of this image, whole, never cut off by the edge.' : ''}`;
  const lukis = (c, kata, benih = 7) => kirim('lukis', c, { kata: encodeURIComponent(kata.replace(/\s+/g, ' ')), lebar: String(c.width), tinggi: String(c.height), benih: String(benih) });
  const ubah = (c, isi) => { const rapi = s => String(s ?? '').replace(/["\\\n\r]+/g, ' ').trim().slice(0, 240); return lukis(c, perintah({ kalimat: rapi(isi.kalimat), tadi: rapi(isi.tadi), sudah: rapi(isi.sudah), tanda: isi.tanda }), 7 + isi.acak * 13); };

  // Generate di Ubah Pose: L = tambalan dari mesin bawaan. Lubangnya diisi magenta, FLUX mengisi latarnya, lalu cuma isi lubangnya yang dipakai. Gagal = tambalan bawaannya yang dipakai
  const LUBANG = 'Replace the solid magenta area with the natural background that continues its surroundings. Do not add any person or object. Keep everything else exactly the same.';
  async function tambal(src, L) {
    if (!await pakai('max')) return L;
    const { w, h, kotak: [l, o, lebar, tinggi] } = L, k = Math.sqrt(1e6 / (lebar * src.width * tinggi * src.height)), pas = v => Math.min(1920, Math.max(256, Math.round(v * k / 16) * 16)), c = kanvas(pas(lebar * src.width), pas(tinggi * src.height)), x = c.getContext('2d', { willReadFrequently: true }), t = kanvas(w, h), y = t.getContext('2d', { willReadFrequently: true });
    try {
      const gambar = (x, w, h) => { x.imageSmoothingQuality = 'high'; x.drawImage(src, Math.floor(l * src.width), Math.floor(o * src.height), Math.min(src.width - Math.floor(l * src.width), Math.round(lebar * src.width)), Math.min(src.height - Math.floor(o * src.height), Math.round(tinggi * src.height)), 0, 0, w, h); };
      gambar(y, w, h); const asli = y.getImageData(0, 0, w, h).data, topeng = new ImageData(w, h); for (let i = 0; i < w * h; i++) if (L.lubang[i]) topeng.data.set([255, 0, 255, 255], i * 4);
      y.putImageData(topeng, 0, 0); gambar(x, c.width, c.height); x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, c.width, c.height);
      const b = await lukis(c, LUBANG); y.clearRect(0, 0, w, h); y.drawImage(b, 0, 0, w, h); b.close(); const d = y.getImageData(0, 0, w, h).data;
      // Warna seluruh gambarnya kadang bergeser sedikit: disamakan dari yang di luar lubang. Yang di luar lubang ikut digambar ulang jauh = hasilnya tidak bisa dipercaya
      const geser = [0, 0, 0]; let n = 0, beda = 0, ungu = 0, isi = 0; for (let i = 0; i < w * h; i++) if (!L.lubang[i]) { n++; for (let q = 0; q < 3; q++) geser[q] += asli[i * 4 + q] - d[i * 4 + q]; } else { isi++; ungu += d[i * 4] > 200 && d[i * 4 + 1] < 70 && d[i * 4 + 2] > 200; }
      if (!n || !isi) return L; for (let q = 0; q < 3; q++) geser[q] /= n; for (let i = 0; i < w * h; i++) if (!L.lubang[i]) for (let q = 0; q < 3; q++) beda += Math.abs(asli[i * 4 + q] - d[i * 4 + q] - geser[q]);
      if (beda / n / 3 > 24 || ungu > isi * 0.02) { console.warn('Tambalan FLUX tidak dipakai', beda / n / 3, ungu / isi); return L; }
      for (let i = 0; i < w * h; i++) if (L.lubang[i]) { L.tunjuk[i * 4 + 2] = 2; for (let q = 0; q < 3; q++) L.beda[i * 4 + q] = Math.max(0, Math.min(255, d[i * 4 + q] + geser[q])); }
    } catch (e) { console.error(e); } finally { c.width = t.width = 0; }
    return L;
  }

  // Halaman pilih versi
  const el = (t, p = {}, ...isi) => { const e = Object.assign(document.createElement(t), p); e.append(...isi); return e; };
  // Ikon garis, segaya dengan ikon lain di halaman. Cuma tulisan tetap dari sini, tidak pernah dari luar
  const ikon = d => { const e = el('span', { className: 'ik' }); e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return e; };
  const GAMBAR = {
    ringan: '<path d="M12.5 3 5 13.5h6L10.5 21 19 10h-6z"/>',
    menengah: '<path d="M11 3.5 12.9 9l5.6 2-5.6 2L11 18.5 9.1 13l-5.6-2L9.1 9zM18.5 15v5M16 17.5h5"/>',
    max: '<path d="M4 20 15 9M13.5 7.5l3 3M19 3v4M17 5h4M8 4v3M6.5 5.5h3M19.5 13v3M18 14.5h3"/>',
  };
  const NAMA = { ringan: 'Ringan', menengah: 'Menengah', max: 'Max' }, ISI = {
    ringan: ['Semua fitur. Jalan di laptop mana saja.', []],
    menengah: ['Perjelas foto jauh lebih tajam.', ['Kartu grafis 4 GB', 'RAM 8 GB']],
    max: ['Ditambah: RupaMind bisa mengubah isi foto apa saja.', ['Kartu grafis 4 GB', 'RAM 16 GB']],
  };
  document.head.append(el('style', { textContent: `#versi{background:none;box-shadow:inset 0 0 0 1px var(--line);padding:0 12px;margin-right:4px;gap:8px;white-space:nowrap}#versi:hover{background:var(--raise)}#versi .ik{display:flex}#versi svg{width:20px;height:20px}.mixing #versi,#versi:has(~#tools:not([hidden])){display:none}
@media(max-width:600px){#versi span:not(.ik){display:none}#versi{width:44px;padding:0;box-shadow:none}}
#kotakversi{width:min(100vw - 32px,480px);max-height:calc(100dvh - 32px);overflow:auto}#kotakversi[open]{display:grid;gap:8px;height:max-content;align-content:start}#kotakversi h2{margin:0}#kotakversi>p.sub{margin:0 0 8px;color:var(--dim)}
#kotakversi .v{display:grid;grid-template-columns:40px minmax(0,1fr) 24px;gap:12px;align-items:start;justify-content:stretch;min-height:72px;padding:12px;text-align:left;border-radius:16px;white-space:normal;background:var(--raise);box-shadow:inset 0 0 0 1px transparent}
#kotakversi .v:hover{box-shadow:inset 0 0 0 1px var(--line)}#kotakversi .v[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--on)}#kotakversi .v:disabled{opacity:1;background:none;box-shadow:inset 0 0 0 1px var(--line);color:var(--dim)}
#kotakversi .v>.ik{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:#ffffff14}#kotakversi .v .isi{display:grid;gap:4px;justify-items:start}#kotakversi .v .nama{display:flex;flex-wrap:wrap;align-items:center;gap:8px}#kotakversi .v em{font-style:normal;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:#ff8a3d26;color:#ffab70}#kotakversi .v b{font-size:16px;font-weight:600}#kotakversi .v .ket{font-size:14px;font-weight:400}
#kotakversi .cips{display:flex;flex-wrap:wrap;gap:4px}#kotakversi .cips i{font-style:normal;font-size:12px;font-weight:500;color:var(--dim);padding:2px 8px;border-radius:999px;box-shadow:inset 0 0 0 1px var(--line)}#kotakversi .cips i.pas{color:var(--ok);box-shadow:inset 0 0 0 1px currentColor}
#kotakversi .v small{font-size:12px;font-weight:400;color:var(--dim)}#kotakversi .v .tanda{width:24px;height:24px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--line);display:grid;place-items:center}#kotakversi .v[aria-pressed=true] .tanda{background:var(--on);box-shadow:none}#kotakversi .v[aria-pressed=true] .tanda::after{content:"";width:6px;height:11px;border:solid var(--off);border-width:0 2px 2px 0;transform:rotate(45deg) translate(-1px,-1px)}#kotakversi .v:disabled .tanda{visibility:hidden}
#kotakversi progress{width:100%;height:8px;accent-color:var(--on)}#kotakversi p{font-size:12px;color:var(--dim);min-height:16px;margin:4px 0 0}#kotakversi .bawah{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;margin-top:8px}#kotakversi .bawah .hapus{margin-right:auto;background:none;padding:0;text-decoration:underline;font-weight:400;color:var(--dim)}` }));
  const buka = el('button', { id: 'versi', onclick: () => tampil() }), tombol = () => { buka.replaceChildren(ikon(GAMBAR[pilih]), el('span', { textContent: NAMA[pilih] })); buka.setAttribute('aria-label', `Versi ${NAMA[pilih]}. Ganti versi`); buka.title = 'Ganti versi'; }; buka.setAttribute('aria-haspopup', 'dialog');
  const kotak = el('dialog', { id: 'kotakversi' }), daftar = el('div', { style: 'display:grid;gap:8px' }), pesan = el('p'), bar = el('progress', { max: 1, hidden: true }), hapus = el('button', { className: 'hapus', textContent: 'Hapus yang terpasang' }), tutup = el('button', { textContent: 'Tutup' }); let memasang = false;
  pesan.setAttribute('role', 'status'); bar.setAttribute('aria-label', 'Unduhan'); kotak.setAttribute('aria-labelledby', 'judulversi');
  kotak.append(el('h2', { id: 'judulversi', textContent: 'Pilih versi' }), el('p', { className: 'sub', textContent: 'Yang kuat di laptopmu bisa dipilih. Bisa diganti kapan saja.' }), daftar, bar, pesan, el('div', { className: 'bawah' }, hapus, tutup));
  const ukur = gb => gb < 0.95 ? `${Math.round(gb * 1000)} MB` : `${gb.toFixed(1).replace('.', ',')} GB`;
  function isiKotak() {
    daftar.replaceChildren(...URUT.map(v => {
      const a = v === 'ringan' ? { boleh: true, terpasang: true } : alat?.[v] ?? { boleh: false, sebab: 'Belum ada untuk perangkat ini' }, boleh = a.boleh || a.terpasang;
      const cip = ISI[v][1].map(t => el('i', { textContent: t, className: boleh && alat ? 'pas' : '' }));
      const b = el('button', { className: 'v', disabled: memasang || !boleh, onclick: () => pilihkan(v, a) }, ikon(GAMBAR[v]), el('span', { className: 'isi' }, el('span', { className: 'nama' }, el('b', { textContent: NAMA[v] }), ...v === 'ringan' ? [] : [el('em', { textContent: 'Masih percobaan' })]), el('span', { className: 'ket', textContent: ISI[v][0] }), ...cip.length ? [el('span', { className: 'cips' }, ...cip)] : [], el('small', { textContent: !boleh ? a.sebab : a.terpasang ? v === 'ringan' ? 'Tanpa unduhan tambahan' : 'Sudah terpasang' : `Unduh ${ukur(a.unduh)} sekali` })), el('span', { className: 'tanda' }));
      b.dataset.v = v; b.setAttribute('aria-pressed', pilih === v); return b;
    }));
    hapus.hidden = memasang || !alat || !['menengah', 'max'].some(v => alat[v].terpasang); tutup.textContent = memasang ? 'Batalkan' : 'Tutup';
  }
  async function pilihkan(v, a) {
    if (!a.terpasang) {
      memasang = true; bar.hidden = false; bar.value = 0; pesan.textContent = 'Menyiapkan unduhan'; isiKotak(); const kanal = new window.__TAURI__.core.Channel(); kanal.onmessage = t => { bar.value = t; pesan.textContent = t < 1 ? `Mengunduh ${NAMA[v]}, ${Math.floor(t * 100)}%. Aplikasinya jangan ditutup.` : 'Menyiapkan'; };
      try { await giliran(() => panggil('pasang', { pilihan: v, kanal })); } catch (e) { memasang = false; bar.hidden = true; await periksa(); isiKotak(); pesan.textContent = e === 'dibatalkan' ? 'Dibatalkan. Yang sudah terunduh disimpan, jadi nanti tinggal lanjut.' : `${e.message ?? e}.`; return; }
      memasang = false; bar.hidden = true; await periksa();
    }
    simpan(v); isiKotak(); pesan.textContent = `${NAMA[v]} dipakai mulai sekarang.`;
  }
  async function tampil() { if (!kotak.isConnected) document.body.append(kotak); pesan.textContent = 'Memeriksa perangkat'; isiKotak(); kotak.showModal(); await periksa(); isiKotak(); if (!memasang) pesan.textContent = alat ? `Perangkat ini: ${alat.kartu || 'tanpa kartu grafis sendiri'}, RAM ${Math.ceil(alat.ram_gb)} GB.` : ''; }
  tutup.onclick = () => memasang ? panggil('batal') : kotak.close(); kotak.addEventListener('cancel', e => { if (memasang) e.preventDefault(); });
  hapus.onclick = async () => { hapus.disabled = true; try { await giliran(() => panggil('lepas')); simpan('ringan'); pesan.textContent = 'Sudah dihapus. Kembali ke Ringan.'; } catch (e) { pesan.textContent = `${e}.`; } hapus.disabled = false; const t = pesan.textContent; await periksa(); isiKotak(); pesan.textContent = t; };
  document.getElementById('tur').before(buka); tombol();
  return { siap, max, perjelas, ubah, orangnya, tambal };
})();

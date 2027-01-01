// Tulisan di atas foto (halaman Text). Yang di layar dan yang disimpan digambar fungsi yang sama (lukis), jadi letak dan besarnya persis sama.
// Tiap tulisan { id, isi, huruf, tebal, miring, garis, warna, u, x, y, putar }: u = besar hurufnya dibanding sisi terpanjang foto utuh, x dan y = letak tengahnya (0..1).
// p.teks selalu diganti deretan baru, tidak pernah diubah di tempat, jadi urungkan cukup menyimpan deretannya
const Teks = (() => {
  // [kode, nama, bentuk]. Semuanya gratis dipakai siapa saja (OFL atau Apache 2.0), diunduh dari gudang cuma waktu dipilih.
  // bentuk: 4 = tebal dan miringnya berkas sendiri, 2 = miringnya berkas sendiri, 1 = tebalnya sudah di berkas yang sama, 0 = tebal dan miringnya dibuat browser
  const HURUF = [['poppins', 'Poppins', 4], ['playfair', 'Playfair Display', 2], ['bebas', 'Bebas Neue', 0], ['caveat', 'Caveat', 1], ['abril', 'Abril Fatface', 0], ['pacifico', 'Pacifico', 0], ['cormorant', 'Cormorant Garamond', 2], ['anton', 'Anton', 0], ['vibes', 'Great Vibes', 0], ['spidol', 'Permanent Marker', 0], ['ketik', 'Special Elite', 0], ['piksel', 'Press Start 2P', 0]];
  const WARNA = [['#ffffff', 'Putih'], ['#111111', 'Hitam'], ['#f6e7cb', 'Krem'], ['#ffd23f', 'Kuning'], ['#ff8a3d', 'Jingga'], ['#e63946', 'Merah'], ['#ff8fb1', 'Pink'], ['#9d6bff', 'Ungu'], ['#3d8bfd', 'Biru'], ['#2fbf71', 'Hijau']];
  // Deretan bulatan warna, dipakai juga di Gabung foto. lain = tombol warna bebasnya. Yang dikembalikan menandai warna yang sedang dipakai
  function palet(el, lain, beri) {
    el.replaceChildren(...WARNA.map(([w, nama]) => { const b = document.createElement('button'); b.dataset.w = w; b.setAttribute('aria-label', nama); b.title = nama; b.innerHTML = `<i style="background:${w}"></i>`; b.onclick = () => beri(w); return b; }));
    return w => {
      let sendiri = true; for (const b of el.children) { const ya = b.dataset.w === w; if (ya) sendiri = false; b.setAttribute('aria-pressed', ya); }
      lain.classList.toggle('on', sendiri); lain.style.setProperty('--w', sendiri ? w : '#0000'); lain.lastElementChild.value = w;
    };
  }
  const KECIL = 0.012, BESAR = 0.5;
  const keU = v => KECIL * (BESAR / KECIL) ** ((v - 1) / 99), keAngka = u => Math.round(1 + 99 * Math.log(u / KECIL) / Math.log(BESAR / KECIL)); // geseran 1..100, kecil dan besar sama-sama gampang diatur

  const dimuat = new Map(); // berkas huruf -> janji selesainya
  function siap(t) {
    const [k, , b] = HURUF.find(h => h[0] === t.huruf), nama = k + (b === 4 ? (t.tebal ? '-7' : '-4') + (t.miring ? 'i' : '') : b === 2 && t.miring ? '-i' : '');
    if (!dimuat.has(nama)) dimuat.set(nama, Gudang.angka(`huruf/${nama}.woff2`, 'Hurufnya').then(isi => new FontFace('Rupa ' + k, isi, { weight: b === 4 ? t.tebal ? '700' : '400' : b ? '400 700' : '400', style: t.miring && b > 1 ? 'italic' : 'normal' }).load()).then(f => { document.fonts.add(f); }).catch(e => { dimuat.delete(nama); throw e; }));
    return dimuat.get(nama);
  }

  // Digambar dengan tengahnya di titik nol. px = besar hurufnya
  function ukur(x, t, px) {
    x.font = `${t.miring ? 'italic ' : ''}${t.tebal ? 700 : 400} ${px}px "Rupa ${t.huruf}",Inter,sans-serif`;
    if ('textRendering' in x) x.textRendering = 'geometricPrecision'; // lebar hurufnya sebanding di semua ukuran
    const baris = t.isi.split('\n'), lebar = baris.map(b => x.measureText(b).width);
    return { baris, lebar, w: Math.max(px * 0.4, ...lebar), h: px * 1.25 * baris.length };
  }
  function lukis(x, t, px) {
    const { baris, lebar } = ukur(x, t, px);
    x.fillStyle = t.warna;
    baris.forEach((b, i) => {
      const kiri = -lebar[i] / 2, dasar = (i - (baris.length - 1) / 2) * px * 1.25 + px * 0.34;
      x.fillText(b, kiri, dasar);
      if (t.garis) x.fillRect(kiri, dasar + px * 0.1, lebar[i], px * 0.06);
    });
  }
  // Ke hasil simpan. geser = letak foto utuhnya di kanvas itu, W dan H ukuran foto utuhnya
  async function pasang(x, isi, gx, gy, W, H) {
    for (const t of isi) {
      await siap(t).catch(() => {}); // hurufnya tidak terunduh: disimpan persis seperti yang kelihatan di layar
      x.save(); x.translate(gx + t.x * W, gy + t.y * H); x.rotate(t.putar); lukis(x, t, t.u * Math.max(W, H)); x.restore();
    }
  }
  // Tulisan baru di tengah bagian foto yang kelihatan (f). Yang panjang dikecilkan supaya tidak keluar foto
  const pena = document.createElement('canvas').getContext('2d');
  let nomor = 0;
  function bikin(p, f, isi, gaya) {
    const t = { huruf: 'poppins', tebal: true, miring: false, garis: false, warna: '#ffffff', u: 0.07, ...gaya, id: `t${Date.now().toString(36)}${nomor++}`, isi, x: f.x + f.w / 2, y: f.y + f.h / 2, putar: 0 };
    if (isi.length > 3) t.u = Math.max(KECIL, Math.min(t.u, f.w * p.w * 90 / Math.max(p.w, p.h) / ukur(pena, t, 100).w));
    // Yang di tengah sudah ada tulisannya: dicari tempat yang masih kosong, atas dulu
    const S = Math.max(p.w, p.h) / p.h, tinggi = o => o.u * S * 1.25 * o.isi.split('\n').length / 2, jarak = y => Math.min(...(p.teks ?? []).map(o => Math.abs(o.y - y) - tinggi(o) - tinggi(t)));
    const ys = [0.5, 0.25, 0.75, 0.12, 0.88].map(k => f.y + k * f.h);
    t.y = ys.find(y => jarak(y) > 0) ?? ys.sort((a, b) => jarak(b) - jarak(a))[0];
    return t;
  }
  // Zoom tajam: letaknya dipindah ke letaknya di dalam potongan
  const potong = (isi, f, { w, h }) => isi?.map(t => ({ ...t, x: (t.x - f.x) / f.w, y: (t.y - f.y) / f.h, u: t.u * Math.max(w, h) / Math.max(f.w * w, f.h * h) }));

  /* ---------- halaman dan yang di layar ---------- */
  function Ui({ $, foto, commit, ui, letak, bingkai, rapat, garis, buka, slide, tulis, toast, alasan, hasil }) {
    const lapis = $('tulisan'), kotak = $('tekskotak'), alat = new Map();
    let dipilih = null, seret = null, mengetik = false, gaya = { huruf: 'poppins', tebal: true, miring: false, garis: false, warna: '#ffffff', u: 0.07 }; // gaya = yang dipakai tulisan berikutnya, ikut yang terakhir
    const isi = () => foto()?.teks ?? [], ini = () => isi().find(t => t.id === dipilih), terbuka = () => !$('teks').hidden;
    const ganti = (id, x) => { foto().teks = isi().map(t => t.id === id ? { ...t, ...x } : t); };
    const cabut = id => { const sisa = isi().filter(t => t.id !== id); foto().teks = sisa.length ? sisa : undefined; if (dipilih === id) dipilih = null; };

    function pilih(id) { dipilih = id; const t = ini(); if (t) { const { huruf, tebal, miring, garis, warna, u } = t; gaya = { huruf, tebal, miring, garis, warna, u }; } mengetik = false; tampil(); susun(); }
    // Setelan yang dipencet: untuk tulisan yang dipilih, atau untuk tulisan berikutnya kalau belum ada
    function setel(x) {
      gaya = { ...gaya, ...x };
      if (ini()) { commit(); ganti(dipilih, x); }
      muat(ini() ?? gaya); ui();
    }
    const muat = t => siap(t).then(susun, e => { toast(alasan(e), true); });
    function baru(teks) { const p = foto(), t = bikin(p, bingkai(), teks, gaya); p.teks = [...isi(), t]; dipilih = t.id; muat(t); }
    const buang = id => { commit(); cabut(id); ui(); };

    /* yang di layar: tiap tulisan satu kanvas kecil, digeser dan diputar lewat transform, jadi fotonya tidak digambar ulang */
    function susun() {
      const p = foto(), ada = !!p && (isi().length > 0);
      lapis.hidden = !ada;
      const v = $('view'), W = v.offsetWidth, H = v.offsetHeight;
      for (const [id, a] of alat) if (!ada || !isi().some(t => t.id === id)) { a.el.width = 0; a.el.remove(); alat.delete(id); }
      if (ada && W) {
        lapis.style.width = W + 'px'; lapis.style.height = H + 'px'; lapis.style.transform = v.style.transform; garis();
        const q = clamp(rapat() / W, 1, 6);
        for (const t of isi()) {
          let a = alat.get(t.id);
          if (!a) { const el = document.createElement('canvas'); el.dataset.id = t.id; lapis.append(el); alat.set(t.id, a = { el }); }
          const px = t.u * Math.max(W, H), kunci = [t.isi, t.huruf, t.tebal, t.miring, t.garis, t.warna, document.fonts.size].join('|');
          // Isinya berubah = langsung digambar lagi. Cuma besarnya yang berubah = diregangkan dulu, digambar tajam begitu berhenti
          if (a.kunci !== kunci) { a.kunci = kunci; cetak(a, t, px, q); }
          else if (Math.abs(Math.log(px * q / a.tajam)) > 0.1) { clearTimeout(a.nanti); a.nanti = setTimeout(() => { a.kunci = null; susun(); }, 150); }
          a.el.style.transform = `translate(${t.x * W}px,${t.y * H}px) translate(-50%,-50%) rotate(${t.putar}rad) scale(${px / a.px})`;
        }
        isi().forEach((t, i) => { const { el } = alat.get(t.id); if (lapis.children[i] !== el) lapis.insertBefore(el, lapis.children[i] ?? null); }); // yang belakangan di atas
      }
      bingkaikan();
    }
    function cetak(a, t, px, rapat) {
      const { w, h } = ukur(pena, t, px), tepi = px * 0.7, W = w + tepi * 2, H = h + tepi, q = Math.min(rapat, 2400 / Math.max(W, H)), c = a.el, x = c.getContext('2d');
      c.width = Math.ceil(W * q); c.height = Math.ceil(H * q); c.style.width = c.width / q + 'px'; c.style.height = c.height / q + 'px';
      x.translate(c.width / 2, c.height / 2); lukis(x, t, px * q); a.px = px; a.tajam = px * rapat;
    }
    // Kotak di sekeliling tulisan yang dipilih: silang di pojok kiri atas, pegangan besar dan putaran di pojok kanan bawah
    function bingkaikan() {
      const t = terbuka() && !ambil && ini();
      kotak.hidden = !t; if (!t) return;
      const v = letak(), px = t.u * Math.max(v.w, v.h), { w, h } = ukur(pena, t, px);
      const X = v.x + t.x * v.w, Y = v.y + t.y * v.h, L = w + 16, T = h + 8;
      Object.assign(kotak.style, { width: L + 'px', height: T + 'px', transform: `translate(${X}px,${Y}px) translate(-50%,-50%) rotate(${t.putar}rad)` });
      if (seret?.cara === 'pegang') return;
      // Pojok yang keluar layar tidak bisa dipegang: tombolnya pindah ke pojok yang masih kelihatan
      const { clientWidth: SW, clientHeight: SH } = kotak.parentNode, c = Math.cos(t.putar), s = Math.sin(t.putar);
      const muncul = ([i, j]) => { const a = (i - 0.5) * L, b = (j - 0.5) * T, x = X + a * c - b * s, y = Y + a * s + b * c; return x > 10 && y > 10 && x < SW - 10 && y < SH - 10; };
      const P = [[1, 1], [1, 0], [0, 1], [0, 0]], pegang = P.find(muncul) ?? P[0], silang = P.toReversed().find(k => k !== pegang && muncul(k)) ?? P.find(k => k !== pegang);
      for (const [el, [i, j]] of [[$('tekspegang'), pegang], [$('teksbuang'), silang]]) { el.style.left = i * 100 + '%'; el.style.top = j * 100 + '%'; }
      $('tekspegang').style.cursor = pegang[0] === pegang[1] ? 'nwse-resize' : 'nesw-resize'; $('tekspegang').firstChild.style.transform = pegang[0] === pegang[1] ? '' : 'scaleX(-1)';
    }

    /* pipet: warnanya diambil dari foto (hasil editannya, tanpa tulisannya), persis di titik kecilnya. Tetesannya menunjuk ke titik itu dan berisi warnanya.
       Diketuk = warna di tempat ketukannya. Digeser = tulisannya langsung ikut, dan titiknya naik ke atas jari supaya tidak tertutup */
    const tetes = document.createElement('div'); tetes.id = 'tetes'; tetes.hidden = true; tetes.innerHTML = '<svg viewBox="0 0 60 72"><path d="M30 70C21 56 2 47 2 30a28 28 0 0 1 56 0c0 17-19 26-28 40z"/></svg>'; $('stage').append(tetes);
    let ambil = false, potret, awal, naik; // potret = salinan kecil hasilnya, dibuat waktu pipetnya nyala dan waktu jarinya turun. awal = tempat jarinya turun
    function pipet(on) {
      if (on === ambil) return;
      ambil = on; awal = null; tetes.hidden = !on; $('stage').classList.toggle('tunjuk', on); $('tekspipet').setAttribute('aria-pressed', on); bingkaikan();
      if (on) { const v = letak(), s = $('stage').getBoundingClientRect(); cedok({ clientX: s.left + v.x + v.w / 2, clientY: s.top + v.y + v.h / 2 }, hasil()); }
    }
    function cedok(e, dari) {
      const v = $('view').getBoundingClientRect(), s = $('stage').getBoundingClientRect(), f = bingkai();
      if (dari) {
        const c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(dari.width, dari.height)); c.width = dari.width * k; c.height = dari.height * k;
        potret = c.getContext('2d', { willReadFrequently: true }); potret.drawImage(dari, 0, 0, c.width, c.height); naik = 0;
      }
      if (e.pointerType === 'touch') naik = Math.min(44, Math.max(naik, hypot(e.clientX - awal.clientX, e.clientY - awal.clientY)));
      const { width, height } = potret.canvas, u = clamp((e.clientX - v.left) / v.width, f.x, f.x + f.w), t = clamp((e.clientY - naik - v.top) / v.height, f.y, f.y + f.h), di = (p, n) => Math.round(clamp(p * n - 1.5, 0, n - 3));
      const d = potret.getImageData(di(u, width), di(t, height), 3, 3).data; // rata-rata 3x3: tidak kena bintik
      const warna = '#' + [0, 1, 2].map(k => { let n = 0; for (let i = k; i < 36; i += 4) n += d[i]; return Math.round(n / 9).toString(16).padStart(2, '0'); }).join('');
      if (awal) { gaya.warna = warna; if (ini()) { ganti(dipilih, { warna }); susun(); } }
      const x = v.left - s.left + u * v.width, y = v.top - s.top + t * v.height;
      Object.assign(tetes.style, { left: x + 'px', top: y + 'px', color: warna, transform: `rotate(${(x > s.width / 2 ? -1 : 1) * Math.acos(clamp((y - 32) / 66, -1, 1))}rad)` }); // dekat tepi atas tetesannya rebah ke sisi yang lapang, secukupnya sampai tidak kepotong
    }
    $('tekspipet').onclick = () => pipet(!ambil);
    $('stage').addEventListener('pointermove', e => { if (awal && e.isPrimary) cedok(e); });
    for (const x of ['pointerup', 'pointercancel']) $('stage').addEventListener(x, e => { if (awal && ambil && e.isPrimary) { pipet(false); ui(); } });

    /* geser, besarkan, putar */
    const mulai = () => { if (!seret.jalan) { seret.jalan = true; commit(); $('undo').disabled = false; $('redo').disabled = true; } };
    // Tulisan paling atas yang kena jari. Dihitung dari kotaknya, bukan dari kanvasnya: kanvasnya lebih lebar dari tulisannya
    function sentuh(e) {
      if (!e.isPrimary || $('app').classList.contains('buka') && !terbuka()) return false;
      if (ambil) { toast(''); awal = e; $('stage').setPointerCapture(e.pointerId); if (ini()) commit(); cedok(e, hasil()); return true; } // pesan yang masih ada bisa menutupi warna yang dicari
      const v = $('view').getBoundingClientRect(), px = Math.max(v.width, v.height), t = isi().findLast(t => {
        const { w, h } = ukur(pena, t, t.u * px), dx = e.clientX - v.left - t.x * v.width, dy = e.clientY - v.top - t.y * v.height, c = Math.cos(t.putar), s = Math.sin(t.putar);
        return Math.abs(dx * c + dy * s) < Math.max(22, w / 2 + 6) && Math.abs(dy * c - dx * s) < Math.max(22, h / 2);
      });
      if (t) angkat(e, t.id, 'geser', lapis);
      return !!t;
    }
    function angkat(e, id, cara, el) {
      if (!e.isPrimary) return;
      if (!terbuka()) { dipilih = id; return buka(); } // halaman lain: ketukannya cuma membuka halaman ini
      if (id !== dipilih) pilih(id);
      const t = ini(), v = letak(), s = $('stage').getBoundingClientRect(), cx = s.left + v.x + t.x * v.w, cy = s.top + v.y + t.y * v.h;
      seret = { id, cara, x: e.clientX, y: e.clientY, t, v, cx, cy, d: hypot(e.clientX - cx, e.clientY - cy) || 1, a: Math.atan2(e.clientY - cy, e.clientX - cx) };
      el.setPointerCapture(e.pointerId); e.preventDefault();
    }
    const lurus = r => { const n = Math.round(r / (Math.PI / 2)) * Math.PI / 2; return Math.abs(r - n) < 0.06 ? n : r; }; // hampir tegak atau datar: diluruskan
    function gerak(e) {
      if (!seret || seret.cubit || !e.isPrimary) return;
      const { t, v, cx, cy } = seret, dx = e.clientX - seret.x, dy = e.clientY - seret.y;
      if (!seret.jalan && hypot(dx, dy) < 4) return;
      mulai();
      if (seret.cara === 'pegang') ganti(t.id, { u: clamp(t.u * hypot(e.clientX - cx, e.clientY - cy) / seret.d, KECIL, BESAR), putar: lurus(t.putar + Math.atan2(e.clientY - cy, e.clientX - cx) - seret.a) });
      else {
        const f = bingkai(), tx = f.x + f.w / 2, ty = f.y + f.h / 2; let x = clamp(t.x + dx / v.w, f.x, f.x + f.w), y = clamp(t.y + dy / v.h, f.y, f.y + f.h);
        const px = Math.abs(x - tx) * v.w < 6, py = Math.abs(y - ty) * v.h < 6; if (px) x = tx; if (py) y = ty; // menempel di tengah foto, garisnya kelihatan
        ganti(t.id, { x, y });
        lapis.classList.toggle('px', px); lapis.classList.toggle('py', py); lapis.style.setProperty('--tx', tx * 100 + '%'); lapis.style.setProperty('--ty', ty * 100 + '%');
      }
      susun(); if (seret.cara === 'pegang') angka();
    }
    function lepas() { if (!seret) return; const { jalan } = seret; seret = null; lapis.classList.remove('px', 'py'); if (jalan) { const t = ini(); if (t) gaya.u = t.u; ui(); } }
    // Dua jari, yang pertama di tulisannya: besarnya dan putarannya ikut jarinya. true = cubitannya dipakai di sini, bukan buat zoom foto
    function cubit(n, mula) {
      potret = null;
      if (!seret) return false;
      if (mula) { seret.cubit = n; seret.t = ini(); return true; }
      if (!seret.cubit) return false;
      const { t, v, cubit: c } = seret; mulai();
      ganti(t.id, { u: clamp(t.u * n.d / c.d, KECIL, BESAR), putar: lurus(t.putar + n.a - c.a), x: clamp(t.x + (n.x - c.x) / v.w, 0, 1), y: clamp(t.y + (n.y - c.y) / v.h, 0, 1) });
      susun(); angka(); return true;
    }
    kotak.addEventListener('pointerdown', e => { if (dipilih && !e.target.closest('#teksbuang')) angkat(e, dipilih, e.target.closest('#tekspegang') ? 'pegang' : 'geser', kotak); });
    for (const el of [lapis, kotak]) {
      el.addEventListener('pointermove', gerak);
      for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, lepas);
    }
    kotak.addEventListener('keydown', e => {
      const t = ini(), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = { '+': 1.06, '=': 1.06, '-': 1 / 1.06 }[e.key]; if (!t || e.metaKey || e.ctrlKey) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return buang(t.id); }
      if (!d && !k) return;
      e.preventDefault(); if (!e.repeat) commit();
      ganti(t.id, d ? { x: clamp(t.x + d[0] * 0.01, 0, 1), y: clamp(t.y + d[1] * 0.01, 0, 1) } : { u: clamp(t.u * k, KECIL, BESAR) }); ui();
    });
    $('teksbuang').onclick = () => buang(dipilih);

    /* panelnya */
    const kolom = $('teksisi');
    kolom.oninput = () => {
      const v = kolom.value;
      setinggi();
      if (!ini() && !v.trim()) return;
      if (!mengetik) { commit(); mengetik = true; $('undo').disabled = false; $('redo').disabled = true; }
      if (ini()) ganti(dipilih, { isi: v }); else baru(v);
      susun(); $('teksbaru').disabled = false;
    };
    kolom.onchange = () => { mengetik = false; const t = ini(); if (t && !t.isi.trim()) cabut(t.id); ui(); };
    const setinggi = () => { kolom.style.height = 'auto'; kolom.style.height = Math.min(104, kolom.scrollHeight + 2) + 'px'; };
    $('teksbaru').onclick = () => { pilih(null); kolom.focus(); };
    $('hurufnya').replaceChildren(...HURUF.map(([k, nama], i) => { const b = document.createElement('button'); b.dataset.h = k; b.setAttribute('aria-label', nama); b.title = nama; b.innerHTML = `<i style="--i:${i}"></i>`; b.onclick = () => setel({ huruf: k }); return b; }));
    const tandai = palet($('tekswarna'), $('warnalain'), warna => setel({ warna }));
    $('warnasendiri').oninput = e => { const w = e.target.value; if (ini()) { if (!mengetik) { commit(); mengetik = true; } ganti(dipilih, { warna: w }); } gaya.warna = w; susun(); };
    $('warnasendiri').onchange = () => { mengetik = false; ui(); };
    for (const k of ['tebal', 'miring', 'garis']) $('teks' + k).onclick = () => setel({ [k]: !(ini() ?? gaya)[k] });
    slide($('r-teks'), v => { gaya.u = keU(v); if (ini()) ganti(dipilih, { u: gaya.u }); }, susun);
    const angka = () => { const v = keAngka((ini() ?? gaya).u); $('r-teks').value = v; tulis('o-teks', v); };
    let contoh = null;
    function tampil() {
      if (!terbuka()) return;
      if (dipilih && !ini()) dipilih = null;
      const t = ini() ?? gaya;
      if (kolom.value !== (ini()?.isi ?? '') ) kolom.value = ini()?.isi ?? '';
      setinggi(); angka(); $('teksbaru').disabled = !ini();
      for (const b of $('hurufnya').children) {
        const ya = b.dataset.h === t.huruf, l = b.offsetLeft - b.parentNode.offsetLeft, r = b.parentNode;
        if (ya && b.ariaPressed !== 'true') r.scrollLeft = clamp(r.scrollLeft, l + b.offsetWidth + 60 - r.clientWidth, Math.max(0, l - 60)); // di HP deretannya digeser: yang dipakai selalu kelihatan
        b.setAttribute('aria-pressed', ya);
      }
      tandai(t.warna);
      for (const k of ['tebal', 'miring', 'garis']) $('teks' + k).setAttribute('aria-pressed', !!t[k]);
      // Nama tiap hurufnya sudah jadi satu gambar kecil, supaya melihat pilihannya tidak perlu mengunduh semua hurufnya
      contoh ??= Gudang.ambil('huruf/contoh.webp', r => r.blob()).then(b => $('hurufnya').style.setProperty('--contoh', `url(${URL.createObjectURL(b)})`)).catch(() => { contoh = null; $('hurufnya').classList.add('polos'); for (const b of $('hurufnya').children) b.firstChild.textContent = b.title; });
    }
    let yangIni = null;
    return {
      susun, cubit, sentuh, lepas: () => pilih(null),
      tampil() { if (foto() !== yangIni) { yangIni = foto(); dipilih = null; pipet(false); } mengetik = false; for (const t of isi()) siap(t).then(susun, () => {}); tampil(); susun(); },
      buka() { if (!ini()) dipilih = isi().at(-1)?.id ?? null; }, tutup() { pipet(false); dipilih = null; },
    };
  }
  return { HURUF, WARNA, palet, bikin, pasang, potong, Ui };
})();

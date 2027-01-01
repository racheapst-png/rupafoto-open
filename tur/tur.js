// Panduan singkat untuk orang baru. Diambil dari gudang cuma di browser yang belum pernah ditawari, atau waktu tombol Panduan di atas diketuk.
// Layarnya diredupkan kecuali fitur yang sedang dijelaskan. Yang terang tetap bisa dicoba, karena lapisan gelapnya benar-benar dilubangi di situ.
// Semuanya lewat tombol yang sudah ada di halaman, jadi di sini tidak ada fitur yang ditulis dua kali.
// Tidak ada yang ditunggu: fotonya selalu sama, jadi semua bacaannya sudah dihitung panduan.mjs dan tinggal dipakai. Diunduh selagi tawarannya dibaca. Kalau gagal diunduh, dihitung di HP seperti foto biasa.
// foto(nama) mengambil foto contohnya, buka, tiru, dan gabung memasangnya, tutup() membuang semuanya lagi dan mengembalikan foto orangnya (boleh dipanggil dua kali).
// Semua yang dipakai dari webnya harus lewat sini: di hasil rakitan nama seperti Gudang sudah diganti, jadi tidak bisa dipanggil langsung
window.Tur = ({ foto, lab, pintar, pose, buka, tiru, gabung, tutup }, diminta) => {
  const $ = s => document.querySelector(s), tidur = t => new Promise(ok => setTimeout(ok, t)), ada = s => $(s)?.offsetParent, HP = () => innerWidth < 860;
  if (!diminta && (!$('#tools').hidden || !$('#work').hidden || $('dialog[open]'))) return; // orangnya sudah mulai duluan, ditawari lain kali
  const ingat = () => { try { localStorage.setItem('rupafoto-tur', 1); } catch {} };

  document.head.append(Object.assign(document.createElement('style'), { textContent: `
#ajak{text-align:center;outline:0;overflow:hidden auto}#ajak[open]{display:flex;flex-direction:column;gap:8px;height:max-content}
#ajak ul{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:4px 0 8px;padding:0;list-style:none}#ajak li{display:flex;align-items:center;gap:8px;padding:8px 12px 8px 8px;border-radius:999px;background:var(--raise);font-size:14px;line-height:1.3}#ajak li svg{width:16px;height:16px}#ajak li:last-child{padding:8px 12px;color:var(--dim)}
#ajak button{min-height:56px;border-radius:12px;font-size:16px;font-weight:600}#ajak small{font-size:12px;color:var(--dim)}
#tur1{position:fixed;inset:0;z-index:7;pointer-events:none}#tur1 :is(.redup,.kunci,.kartu){pointer-events:auto}#tur1 [hidden]{display:none}
#tur1 :is(.sorot,.redup,.kunci,.garis){position:absolute;inset:0}#tur1 .redup{background:#000000bf}#tur1 .usai{pointer-events:none!important}
#tur1 .garis{box-sizing:border-box;border:2.5px solid #fff;border-radius:16px}#tur1 .sini .garis::after{content:"";position:absolute;inset:-2.5px;border:2px solid #fff;border-radius:16px;animation:sini .7s ease-out infinite}@keyframes sini{from{opacity:.8}to{opacity:0;transform:scale(1.22)}}
#tur1 .kartu{position:absolute;width:min(100vw - 28px,350px);box-sizing:border-box;padding:16px 16px 12px;border-radius:16px;background:var(--on);color:var(--off);box-shadow:0 12px 40px #0008;transition:opacity .2s,transform .26s cubic-bezier(.2,.8,.2,1)}#tur1 .kartu[hidden]{display:block;visibility:hidden;opacity:0;transform:translateY(12px);transition:opacity .15s,transform .15s,visibility 0s .15s}
#tur1 .kartu::before{position:absolute;left:var(--x);width:16px;height:16px;margin-left:-8px;background:inherit;border-radius:3px;transform:rotate(45deg)}
#tur1 .atas::before,#tur1 .bawah::before,#tur1 .kiri::before{content:""}#tur1 .atas::before{bottom:-7px}#tur1 .bawah::before{top:-7px}#tur1 .kiri::before{left:auto;right:-7px;top:calc(50% - 8px)}
#tur1 .maju{display:block;height:4px;margin:0 0 12px;border-radius:8px;background:#e2e2e2;overflow:hidden}#tur1 .maju i{display:block;height:100%;background:var(--off);transform-origin:0;transition:transform .4s cubic-bezier(.2,.8,.2,1)}
#tur1 .judul{display:flex;align-items:center;gap:8px}#tur1 .judul svg{width:36px;height:36px;padding:8px;border-radius:12px;background:var(--off);color:var(--on)}#tur1 .judul span{margin-left:auto;font-size:12px;color:#5c5c5c;font-variant-numeric:tabular-nums}
#tur1 h3{margin:0;font-size:16px;font-weight:600;line-height:1.25;letter-spacing:-.01em}#tur1 p{margin:8px 0 12px;font-size:14px;line-height:1.42;color:#444}
#tur1 ul:not([hidden]){display:grid;grid-template-columns:1fr 1fr;gap:12px 8px;margin:0 0 12px;padding:0;list-style:none;font-size:14px;line-height:1.25}#tur1 li{display:flex;align-items:center;gap:8px}#tur1 li svg{width:20px;height:20px;flex:none}
#tur1 .kaki{display:flex;align-items:center;justify-content:space-between;gap:8px}
#tur1 button{gap:4px;min-height:44px;margin-left:-8px;padding:0 8px;background:none;color:#444;font-size:14px;white-space:nowrap}#tur1 .next{margin-left:auto;padding:0 24px;border-radius:12px;background:var(--off);color:var(--on);font-size:14px;font-weight:600}
#tur1 .kecil{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 16px;border-radius:12px}#tur1 .kecil .judul{flex:1;min-width:0;gap:8px}#tur1 .kecil h3{min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#tur1 .kecil :is(p,.maju,.judul svg,.kaki span){display:none}#tur1 .kecil .kaki{gap:2px}#tur1 .kecil .kaki button{margin:0}#tur1 .kecil .next{padding:0 16px}
#tur1 .kecil.isi{flex-wrap:wrap;padding-bottom:12px}#tur1 .kecil.isi p{display:block;order:3;width:100%;margin:0 8px 0 0;font-size:14px}` }));

  const ajak = document.createElement('dialog'); ajak.id = 'ajak'; ajak.tabIndex = -1; ajak.setAttribute('aria-labelledby', 'ajakjudul');
  const ikon = i => `<svg aria-hidden="true"><use href="#${i}"/></svg>`;
  ajak.innerHTML = `<h2 id="ajakjudul">${diminta ? 'Panduan singkat' : 'Baru pertama di sini?'}</h2>` + '<p>Yuk lihat fitur-fiturnya sebentar. Fotonya sudah kami siapkan, dan boleh langsung dicoba.</p>' + `<ul>${[['i-look', 'Filter'], ['i-pintar', 'RupaMind'], ['i-tiru', 'Tiru foto'], ['i-latar', 'Hapus latar'], ['i-pose', 'Ubah Pose'], ['i-gunung', 'Gabung foto'], ['i-campur', 'Double exposure']].map(([i, n]) => `<li>${ikon(i)}${n}</li>`).join('')}<li>dan lainnya</li></ul>` + '<button class="main">Gas, trip singkat</button><button>Saya sudah paham</button><small>Foto contoh: Patrick Bush, Junpei Abe, Eder Fortunato, Lars Larsson, CC BY 2.0</small>';
  const [gas, paham] = ajak.querySelectorAll('button');
  // Kedua fotonya, dibekali semua bacaannya: bagian foto, potongan orangnya, jauh-dekatnya, dan setelan tiap filter
  async function ambil() {
    const nama = ['pendaki', 'torii', 'siluet', 'senja'], [isi, peta, ...b] = await Promise.all([...['siap2.json', 'siap2.webp'].map(n => foto(n).catch(() => null)), ...nama.map(n => foto(n + '.webp'))]), f = b.map((v, i) => new File([v], nama[i] + '.webp', { type: 'image/webp' }));
    f[2].siap = f[3].siap = true; // siluetnya sudah di alas putih, jadi tidak ada yang perlu dipotong model
    if (isi && peta) try { bekali(f, JSON.parse(new TextDecoder().decode(isi)), await createImageBitmap(new Blob([peta], { type: 'image/webp' }))); } catch (e) { console.warn('Bekal panduan', e); }
    return f;
  }
  function bekali([orang, contoh], { letak, foto: { kotak, jauh, ada, laju, isi, ...lain }, contoh: bacaan, nol, tetap, hasil, got }, peta) {
    const kanvas = (gambar, w, h) => { const x = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(gambar, 0, 0, w, h); return x; };
    const x = kanvas(peta, peta.width, peta.height), lembar = n => { const [l, t, w, h] = letak[n], d = x.getImageData(l, t, w, h).data; return Uint8Array.from({ length: w * h }, (_, i) => d[i * 4]); };
    const pecahan = (n, k = 1) => ({ w: letak[n][2], h: letak[n][3], m: Float32Array.from(lembar(n), v => v * k / 255) }), [, , w, h] = letak['area langit'];
    const list = Object.keys(letak).filter(n => n.startsWith('area ')).map(n => ({ id: n.slice(5), mask: lembar(n) })), { m: d, ...J } = pecahan('jauh', jauh), cut = { box: kotak, ...pecahan('cut') }, dasar = { ...pecahan('dasar'), ada };
    orang.peta = pecahan('orang'); x.canvas.width = 0; peta.close();
    orang.siap = p => {
      const { L, A, B } = lab(kanvas(p.src, w, h).getImageData(0, 0, w, h).data), jarak = { ...J, d };
      Object.assign(p, lain, { scanned: true, area: { w, h, L, laju, isi, ch: [L, A, B], list }, cut, dasar, jauh: jarak, far: Promise.resolve(jarak), siap: Object.assign(kini => {
        const { ref, cube, rapi } = p.gaya, s = !cube && !rapi && hasil[ref ? ref.filter ?? (ref.area === bacaan.area && '@contoh') : ''];
        // Yang sudah digeser sendiri dihitung sungguhan. Dua isi terakhirnya ingatan selera orangnya, tidak dilihat di sini
        return s && s.awal === kini.awal && tetap[s.tetap] === JSON.stringify(JSON.parse(kini.tetap).slice(0, 11)) ? { ...s, look: kini.look, t: { ...s.t, adj: { ...nol, ...s.t.adj } } } : undefined;
      }, { got }) });
    };
    contoh.siap = r => Object.assign(r, bacaan);
  }
  let bekal; const siapkan = () => bekal ??= ambil().catch(e => { bekal = null; throw e; });
  paham.onclick = () => ajak.close();
  ajak.onclose = () => { ingat(); ajak.remove(); };
  document.body.append(ajak); ajak.showModal(); ajak.focus();
  if (!navigator.connection?.saveData) siapkan().catch(() => {});
  document.addEventListener('change', () => { ajak.onclose = null; ajak.remove(); }, { capture: true, once: true }); // fotonya keburu dipilih: tawarannya mengalah

  // Contoh Ubah Pose: boneka manekin kayu, digambar di sini. Potongannya pasti pas, jadi tidak ada model yang perlu diunduh atau dihitung
  async function boneka() {
    const W = 720, H = 900, kanvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H }), b = kanvas(), o = b.getContext('2d'), c = kanvas(), x = c.getContext('2d', { willReadFrequently: true });
    const gradasi = (g, x0, y0, x1, y1, ...w) => { const l = g.createLinearGradient(x0, y0, x1, y1); w.forEach((v, i) => l.addColorStop(i / (w.length - 1), v)); return l; }, KAYU = ['#8d5a2f', '#e2ac6c', '#f0c78b', '#a46b39'];
    const ruas = (x0, y0, x1, y1, r0, r1) => { const d = Math.hypot(x1 - x0, y1 - y0), u = (y0 - y1) / d, v = (x1 - x0) / d, a = Math.atan2(v, u); o.fillStyle = gradasi(o, x0 + u * r0, y0 + v * r0, x0 - u * r0, y0 - v * r0, ...KAYU); o.beginPath(); o.arc(x0, y0, r0, a, a + Math.PI); o.arc(x1, y1, r1, a + Math.PI, a); o.fill(); };
    const sendi = (cx, cy, r) => { const l = o.createRadialGradient(cx - r / 3, cy - r / 3, r / 8, cx, cy, r); l.addColorStop(0, '#f6d7a4'); l.addColorStop(1, '#8a5428'); o.fillStyle = l; o.beginPath(); o.arc(cx, cy, r, 0, 7); o.fill(); };
    for (const s of [-1, 1]) { ruas(360 + s * 38, 500, 360 + s * 56, 640, 30, 22); ruas(360 + s * 58, 652, 360 + s * 66, 790, 23, 15); sendi(360 + s * 57, 646, 24); ruas(360 + s * 66, 796, 360 + s * 92, 812, 17, 13); }
    ruas(360, 430, 360, 505, 52, 62); ruas(360, 285, 360, 395, 82, 46); sendi(360, 420, 36); ruas(360, 215, 360, 250, 20, 20);
    o.fillStyle = gradasi(o, 312, 0, 408, 0, ...KAYU); o.beginPath(); o.ellipse(360, 160, 48, 64, 0, 0, 7); o.fill();
    for (const s of [-1, 1]) { ruas(360 + s * 92, 292, 360 + s * 168, 372, 27, 20); ruas(360 + s * 176, 381, 360 + s * 248, 450, 21, 14); sendi(360 + s * 92, 292, 29); sendi(360 + s * 172, 377, 22); ruas(360 + s * 252, 454, 360 + s * 274, 476, 17, 11); }
    x.fillStyle = gradasi(x, 0, 0, 0, 720, '#dfd8cd', '#ece6dc'); x.fillRect(0, 0, W, H); x.fillStyle = gradasi(x, 0, 720, 0, H, '#b9ab97', '#cdc1ae'); x.fillRect(0, 720, W, H - 720);
    x.save(); x.translate(360, 818); x.scale(1, 0.16); const t = x.createRadialGradient(0, 0, 0, 0, 0, 170); t.addColorStop(0, '#0006'); t.addColorStop(1, '#0000'); x.fillStyle = t; x.fillRect(-170, -170, 340, 340); x.restore(); x.drawImage(b, 0, 0);
    const f = new File([await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.95))], 'boneka.jpg', { type: 'image/jpeg' });
    const kecil = (w, h) => { const k = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); k.drawImage(b, 0, 0, w, h); return k.getImageData(0, 0, w, h).data; };
    f.siap = p => {
      const w = 410, h = 512, d = kecil(w, h), badan = Uint8Array.from({ length: w * h }, (_, i) => d[i * 4 + 3]), m = Float32Array.from(badan, v => v / 255), nol = new Uint8Array(w * h);
      const k = x.canvas, q = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); q.drawImage(k, 0, 0, w, h); const { L, A: a, B: bb } = lab(q.getImageData(0, 0, w, h).data), jarak = { w, h, d: m };
      const list = ['langit', 'subjek', 'tanaman', 'air', 'tanah', 'latar', 'pinggir'].map(id => ({ id, mask: id === 'subjek' ? badan : id === 'latar' ? badan.map(v => 255 - v) : nol })), peta = { w, h, m, ada: true };
      Object.assign(p, { scanned: true, mukanya: [], glare: null, area: { w, h, L, laju: 0, isi: Array(11).fill(0), ch: [L, a, bb], list }, cut: { box: [0, 0, w, h], w, h, m }, dasar: peta, jauh: jarak, far: Promise.resolve(jarak), siap: Object.assign(() => undefined, { got: {} }) });
    };
    return f;
  }
  let pendaki, torii, siluet, senja, akar, kartu, lapis, sasaran = [], n = -1, coba = false, jalan = 0;
  const lepasPose = () => { if (ada('#pose')) $('#batal').click(); }; // tarikan contohnya tidak disimpan
  const klik = s => $(s).click(), rapat = () => { if (ada('#oke') && $('#app').classList.contains('buka')) klik('#oke'); };
  const siap = async () => { do await tidur(80); while (akar && !$('#work').hidden); };
  // Yang disorot diganti: yang baru memudar masuk selagi yang lama memudar keluar. Cuma opacity dan transform, jadi tetap mulus walau webnya sedang menghitung. Kosong = redup semua
  const pelan = matchMedia('(prefers-reduced-motion:reduce)'), MULUS = 'cubic-bezier(.2,.8,.2,1)', gerak = (e, dari, duration, lain) => pelan.matches ? null : e.animate([dari, {}], { duration, easing: MULUS, ...lain });
  function sorot(s, sini) {
    const lama = lapis; sasaran = s;
    lapis = Object.assign(document.createElement('div'), { className: sini ? 'sorot sini' : 'sorot', innerHTML: '<div class="redup"></div>' + '<div class="garis" hidden></div>'.repeat(3) });
    akar.prepend(lapis); ikuti.dulu = ''; ikuti(true);
    gerak(lapis, { opacity: 0 }, 260, { easing: 'ease-out' }); for (const g of lapis.querySelectorAll('.garis')) gerak(g, { transform: 'scale(1.06)' }, 320);
    if (!lama) return;
    lama.classList.add('usai'); const x = pelan.matches ? null : lama.animate([{}, { opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    if (x) x.onfinish = () => lama.remove(); else lama.remove();
  }
  // Di HP tombol menunya disorot sebentar sebelum halamannya dibuka, supaya orangnya tahu letaknya
  async function lihat(s) {
    rapat(); $(s).scrollIntoView({ inline: 'center', block: 'nearest' });
    await diam([s]); if (!akar) return;
    sorot([s], true); await tidur(850); if (akar) sorot([]);
    await tidur(60); // geraknya dimulai dulu, baru halamannya dibuka
  }
  // Menunggu sampai panelnya selesai bergerak, supaya sorotannya langsung pas
  async function diam(s) { for (let i = 0, dulu; i < 24 && akar; i++) { const kini = s.map(kotak).join('|'); if (kini && kini === dulu) return; dulu = kini; await tidur(50); } }
  const ke = (tab, lagi) => async () => { await lihat(tab); if (akar) { klik(tab); await lagi?.(); } };
  // [ikon, judul, isi, siapkan, yang terang, dikunci]. Yang dikunci cuma ditunjukkan, tidak bisa dicoba
  const LANGKAH = [
    ['i-look', 'Filter', 'Ketuk salah satu. Warnanya disesuaikan dengan foto kamu, efek yang cocok ikut menyala.', ke('#tab-look', async () => {
      for (let i = 0; i < 80 && akar && document.querySelectorAll('#filters img').length < 3; i++) await tidur(100);
      if (akar) { document.querySelectorAll('#filters button')[2]?.click(); await siap(); }
    }), ['#filters']],
    ['i-pintar', 'RupaMind', 'Tinggal cerita maunya gimana, tempel foto contoh, atau ketuk Edit otomatis. Tiap langkahnya ditulis dan bisa dimatikan.', ke('#tab-pintar', async () => { for (let i = 0; i < 100 && akar && !ada('#maunya'); i++) await tidur(150); }), ['#maunya', '#contohmau']],
    ['i-compare', 'Before After', 'Geser garisnya untuk melihat foto sebelum dan sesudah diedit.', async () => { await lihat('#compare'); if (akar) klik('#compare'); }, ['#compare', '#view']],
    ['i-tiru', 'Tiru foto', 'Warna senja di foto contoh langsung ditiru. Coba juga dengan foto pilihan kamu.', ke('#alat-tiru', async () => { await tiru(torii); await siap(); }), ['#refpick', '#view']],
    ['i-latar', 'Hapus latar', 'Nyalakan, latarnya langsung hilang.', ke('#tab-latar'), ['#latar .switch', '#view']],
    ['i-atur', 'Fitur-fitur lainnya', 'Semuanya ada di deretan tombol ini, sebagian di dalam Atur.', async () => { rapat(); $('#tabs').scrollTo({ left: 0, behavior: 'smooth' }); }, ['#tabs'], true],
    ['i-oke', 'Simpan', 'Kalau sudah pas, simpan sebagai JPG atau PNG.', async () => rapat(), ['#save'], true],
    ['i-pose', 'Ubah Pose', 'Titiknya sudah dipasang dan tangannya diayun. Coba tarik yang lain, lalu ketuk Generate.', async () => {
      sorot([]); await siap(); if (!akar) return; await tutup(); if (!akar) return;
      await buka([await boneka()]); await siap(); if (!akar) return;
      const w = await pose().catch(() => null); if (!akar) return; await lihat('#tab-pose'); if (!akar) return; klik('#tab-pose');
      // Titik di badan, pinggul, kaki, dan tangan kiri diam. Siku dan tangan kanan diayun ke atas mengelilingi bahunya
      const u = (x, y) => [x / 720, y / 900];
      w?.contoh({ diam: [u(360, 300), u(360, 480), u(268, 292), u(112, 450), u(294, 786), u(426, 786), u(360, 165)], ayun: [u(532, 377), u(634, 476)], poros: u(452, 292), derajat: -88 });
    }, ['#view', '#posejadi']],
    ['i-gunung', 'Gabung foto', 'Orang dari foto pertama dipotong otomatis, lalu dipasang di foto kedua. Coba geser orangnya.', async () => {
      lepasPose(); sorot([]); await siap(); if (!akar) return;
      await tutup(); if (!akar) return; // letaknya di halaman awal, jadi foto contohnya ditutup dulu
      gabung(pendaki, torii); await lihat('#mixopen'); if (akar) klik('#mixopen'); // digabung selagi tombolnya disorot
    }, ['#mix .slots', '#mixstage', ...HP() ? [] : ['#mixrows']]],
    ['i-campur', 'Double exposure', 'Foto kedua mengisi bagian gelap foto pertama, seperti di kamera. Coba geser isinya.', async () => {
      sorot([]); await siap(); if (akar) await lihat('#mixmode [data-m=dobel]'); if (akar) gabung(siluet, senja, 'dobel');
    }, ['#mixstage', '#mixmode [data-m=dobel]']],
  ];
  const LAINNYA = [['jelas', 'Perjelas foto'], ['noda', 'Percantik'], ['water', 'Jernihkan air'], ['noise', 'Hapus grain'], ['gerak', 'Motion blur'], ['kurva', 'Kurva'], ['kuas', 'Select object'], ['mask', 'Masking'], ['campur', 'Color mixer'], ['grading', 'Color Grading'], ['butiran', 'Grain'], ['crop', 'Potong']];

  // Letak yang terang dibaca terus, karena panelnya ikut berubah waktu orangnya mencoba
  function kotak(s) {
    if (!ada(s)) return null;
    let { left, top, right, bottom } = $(s).getBoundingClientRect(); const p = s === '#view' ? 0 : 5, l = $(s === '#view' ? '#stage' : '#app').getBoundingClientRect();
    if (s === '#view' && ada('#contoh')) { const c = $('#contoh').getBoundingClientRect(); left = Math.min(left, c.left); top = Math.min(top, c.top); right = Math.max(right, c.right); bottom = Math.max(bottom, c.bottom); } // foto contohnya ikut terang
    left = Math.max(left - p, l.left + 3); top = Math.max(top - p, l.top + 3); right = Math.min(right + p, l.right - 3); bottom = Math.min(bottom + p, l.bottom - 3);
    return right > left && bottom > top ? [left, top, right - left, bottom - top] : null;
  }
  function ikuti(sekali) {
    if (!akar) return;
    const k = sasaran.map(kotak).filter(Boolean), W = innerWidth, H = innerHeight, kini = [k, coba, W, H, kartu.hidden].join('|');
    if (kini !== ikuti.dulu) {
      ikuti.dulu = kini;
      const b = coba && !sasaran.includes('#view') ? [...k, kotak('#view')].filter(Boolean) : k, [redup, ...garis] = lapis.children;
      const jalur = ([x, y, w, h]) => { const r = Math.min(16, w / 2, h / 2), a = (p, q) => `a${r} ${r} 0 0 1 ${p} ${q}`; return `M${x + r} ${y}h${w - 2 * r}${a(r, r)}v${h - 2 * r}${a(-r, r)}h${2 * r - w}${a(-r, -r)}v${2 * r - h}${a(r, -r)}z`; };
      redup.style.clipPath = `path(evenodd,"M0 0h${W}v${H}h${-W}z${b.map(jalur).join('')}")`;
      garis.forEach((g, i) => { const k = b[i]; g.hidden = !k; if (k) Object.assign(g.style, { inset: 'auto', left: k[0] + 'px', top: k[1] + 'px', width: k[2] + 'px', height: k[3] + 'px' }); });
      if (!kartu.hidden && k.length) letak(k);
    }
    if (sekali !== true) requestAnimationFrame(ikuti);
  }
  function letak(u) { // hasil = contohnya sudah jadi, jadi kartunya tidak boleh menutupi fotonya. Yang ditunjuk selalu tombolnya, bukan fotonya
    const foto = sasaran.includes('#view'), gabungan = !!ada('#mixback'), hasil = gabungan || foto && sasaran[0] !== '#compare', kecil = HP() && (coba || hasil);
    if (foto) u = u.slice(0, 1); else if (gabungan) u = u.slice(-1);
    const W = innerWidth, H = innerHeight, x0 = Math.min(...u.map(k => k[0])), y0 = Math.min(...u.map(k => k[1])), y1 = Math.max(...u.map(k => k[1] + k[3])), tengah = u[0][0] + u[0][2] / 2;
    kartu.classList.toggle('kecil', kecil); kartu.classList.toggle('isi', kecil && !coba);
    const w = kartu.offsetWidth, h = kartu.offsetHeight; let x = Math.min(W - w - 14, Math.max(14, tengah - w / 2)), y, arah = '';
    const jadi = sasaran.includes('#posejadi') && kotak('#posejadi'); // Ubah Pose: foto dan tombol Generate dua-duanya harus kelihatan
    if (jadi) { x = Math.min(W - w - 14, Math.max(14, jadi[0] + jadi[2] / 2 - w / 2)); y = HP() ? jadi[1] - h - 14 : Math.min(H - h - 14, jadi[1] + jadi[3] + 16); arah = HP() ? 'atas' : 'bawah'; }
    else if (kecil) y = !coba || y0 < 120 && !gabungan ? H - h - 14 : 10; // penjelasannya minggir supaya hasilnya kelihatan
    else if (hasil && y1 + h + 16 < H) { y = y1 + 16; arah = 'bawah'; }
    else if (foto && !hasil) { x = HP() ? x : (W - w) / 2; y = H - h - 16; }
    else if (!HP() && x0 > w + 40) { x = x0 - w - 18; y = Math.min(H - h - 14, Math.max(14, y0 + (Math.min(y1 - y0, h) - h) / 2)); arah = 'kiri'; }
    else if (y0 - h - 16 > 8) { y = y0 - h - 16; arah = 'atas'; }
    else if (y1 + h + 16 < H) { y = y1 + 16; arah = 'bawah'; }
    else y = 10;
    for (const a of ['kiri', 'atas', 'bawah']) kartu.classList.toggle(a, a === arah);
    if (Math.abs(y - parseFloat(kartu.style.top)) > 24 && !kartu.hidden) gerak(kartu, { opacity: 0, transform: `translateY(${y > parseFloat(kartu.style.top) ? -12 : 12}px)` }, 240); // pindah tempat: memudar di letak barunya, tidak meloncat
    kartu.style.left = x + 'px'; kartu.style.top = y + 'px'; kartu.style.setProperty('--x', Math.min(w - 26, Math.max(26, (jadi ? jadi[0] + jadi[2] / 2 : tengah) - x)) + 'px');
  }
  async function langkah(i) {
    const ini = ++jalan, [gambar, judul, isi, siapkan, sel, dikunci] = LANGKAH[n = i];
    kartu.hidden = true; coba = false; kunci.hidden = false; await tidur(pelan.matches ? 0 : 120);
    if ($('#compare').ariaPressed === 'true') klik('#compare');
    await siapkan();
    if (!akar || ini !== jalan) return;
    await diam(sel);
    if (!akar || ini !== jalan) return;
    const akhir = i === LANGKAH.length - 1;
    kunci.hidden = !dikunci; kartu.querySelector('ul').hidden = sel[0] !== '#tabs';
    kartu.querySelector('h3').textContent = judul; kartu.querySelector('p').textContent = isi; kartu.querySelector('span').textContent = `${i + 1}/${LANGKAH.length}`; kartu.querySelector('use').setAttribute('href', '#' + gambar); kartu.querySelector('.maju i').style.transform = `scaleX(${(i + 1) / LANGKAH.length})`;
    next.textContent = akhir ? 'Selesai' : 'Next'; henti.hidden = akhir;
    kartu.style.top = ''; kartu.hidden = false; sorot(sel); next.focus({ preventScroll: true });
    if (!i) pintar().catch(() => {}); // halaman berikutnya diunduh selagi yang ini dibaca
  }
  let kunci, next, henti;
  const mencoba = e => { if (kunci.hidden && !akar.contains(e.target)) coba = true; };
  const tombol = e => { if (e.key === 'Escape' && !$('dialog[open]')) selesai(); };
  const fokus = e => { if (!kartu.hidden && !akar.contains(e.target) && !e.target.closest('dialog') && !sasaran.some(s => $(s)?.contains(e.target))) next.focus({ preventScroll: true }); }; // yang gelap tidak bisa dicapai lewat keyboard
  function selesai() {
    if (!akar) return;
    akar.remove(); akar = null;
    lepasPose();
    removeEventListener('pointerdown', mencoba, true); removeEventListener('keydown', tombol); removeEventListener('focusin', fokus);
    if ($('#compare').ariaPressed === 'true') klik('#compare');
    tutup(); // yang sudah menggabung fotonya sendiri dibiarkan di situ
  }
  gas.onclick = async () => {
    gas.disabled = true; gas.textContent = 'Sebentar';
    try {
      [pendaki, torii, siluet, senja] = await siapkan();
      ajak.close(); try { localStorage.setItem('rupafoto-tahu-efek', 1); } catch {} // letak efeknya sudah ditunjukkan di sini
      akar = document.createElement('div'); akar.id = 'tur1';
      akar.innerHTML = `<div class="kunci"></div><div class="kartu" role="dialog" aria-label="Panduan" aria-live="polite" hidden><i class="maju"><i></i></i><div class="judul"><svg aria-hidden="true"><use/></svg><h3></h3><span></span></div><p></p><ul hidden>${LAINNYA.map(([i, n]) => `<li>${ikon("i-" + i)}${n}</li>`).join("")}</ul><div class="kaki"><button>Akhiri<span> panduan</span></button><button class="next">Next</button></div></div>`;
      document.body.append(akar);
      kunci = akar.querySelector('.kunci'); kartu = akar.querySelector('.kartu'); [henti, next] = kartu.querySelectorAll('button');
      henti.onclick = selesai; next.onclick = () => n + 1 < LANGKAH.length ? langkah(n + 1) : selesai();
      addEventListener('pointerdown', mencoba, true); addEventListener('keydown', tombol); addEventListener('focusin', fokus);
      sorot([]); await buka([pendaki]); await siap();
      if (!akar) return;
      if (!ada('#view')) return selesai();
      ikuti(); langkah(0);
    // Yang belum mulai berarti fotonya gagal diambil karena koneksi, bukan kerusakan, jadi tidak dilaporkan
    } catch (e) { if (akar) { console.warn('Panduan', e); selesai(); } else { gas.disabled = false; gas.textContent = 'Coba lagi'; } }
  };
};

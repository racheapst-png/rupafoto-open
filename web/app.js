{
const $ = id => document.getElementById(id);
const ADJ = [
  ['auto', 'Otomatis', 0, 100], ['water', 'Jernihkan air', 0, 100], ['noise', 'Hapus grain', 0, 100], ['jelas', 'Perjelas foto', 0, 100], ['noda', 'Percantik', 0, 100], ['gerak', 'Motion blur', 0, 100], ['sinar', 'Matahari', 0, 100], ['kabut', 'Kabut', 0, 100], ['glow', 'Glow', 0, 100], ['exposure', 'Eksposur'], ['brilliance', 'Brilliance'], ['highlights', 'Highlight'],
  ['shadows', 'Bayangan'], ['contrast', 'Kontras'], ['brightness', 'Kecerahan'], ['black', 'Titik hitam'], ['white', 'Titik putih'],
  ['saturation', 'Saturasi'], ['vibrance', 'Vibrance'], ['warmth', 'Kehangatan'], ['tint', 'Tint'],
  ['texture', 'Tekstur'], ['definition', 'Definisi', 0, 100], ['dehaze', 'Usir kabut'], ['vignette', 'Vignette'], ['gradasi', 'Gradasi', 0, 100], ['butiran', 'Grain', 0, 100], ['buram', 'Blur latar', 0, 100], ['aura', 'Aura', 0, 100],
];
const DEF = Object.fromEntries(ADJ.map(a => [a[0], 0]));
DEF.glowstyle = 'bloom'; DEF.butir = 'sedang'; DEF.auraw = 'putih';
DEF.spot = 1; // setelan per bagian dipakai. Yang otomatisnya cuma kalau dirapikan (rapih)
DEF.kurva = null; // lihat kurva.js
DEF.campur = null; // Color mixer: 8 x [rona, kepekatan, terang], -100..100
DEF.grading = null; // Color Grading: bayangan, midtone, highlight x [hue 0..360, saturasi 0..100, luminance -100..100]
DEF.arah = 0; // arah motion blur, dalam derajat
DEF.wajah = 0; // tebakan AI, cuma kalau diminta
DEF.lalat = DEF.kerut = 0; // Percantik ikut menghapus tahi lalat dan menyamarkan keriput, cuma kalau diminta
const BERAT = ['water', 'noise', 'jelas', 'noda', 'sinar', 'kabut', 'buram', 'gerak', 'aura']; // hasilnya disiapkan dulu (dihitung atau diunduh) begitu geserannya dilepas. 0 = mati
const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;

// iPhone cuma bisa menyimpan ke galeri lewat menu bagikan. Menu bagikan Android tidak punya pilihan itu, jadi di Android fotonya diunduh: masuk galeri, album Download
const beres = b => { b.classList.add('sudah'); setTimeout(() => b.classList.remove('sudah'), 1800); }; // tombol Simpan jadi centang hijau sebentar
const letak = 'Tersimpan di folder Gambar, Rupafoto';

let photos = [], cur = null, active = 'auto';
// Gaya = filter, foto contoh (ref), atau LUT (cube) yang dipakai sebuah foto, dan kekuatannya. Tiap foto punya sendiri di p.gaya, diganti utuh supaya bisa diurungkan.
// free = kekuatannya masih boleh dipilih web. awal = gaya untuk foto yang baru dibuka: polos, atau memakai foto contoh yang dipilih di halaman awal
const POLOS = { ref: null, cube: null, strength: 100, free: true, skin: true, effects: 'auto', mirip: false, rapi: false, patok: null };
try { if (localStorage.getItem('rupafoto-efek') === '0') POLOS.effects = false; } catch {} // dimatikan di kartu halaman awal
let awal = POLOS;
const gaya = () => cur?.gaya ?? awal;
// Slider 100 = suasananya penuh seperti contohnya (PENUH di engine.js). LUT, Mirip banget, dan hitam putih dipakai apa adanya.
// Mendekati penuh fotonya makin sedikit berubah, jadi di atas langkahnya dibesarkan supaya tiap geseran sama terasanya
const skala = g => g.ref && !g.mirip && !g.ref.look.mood.bw ? Engine.PENUH : 1;
const kuat = p => { const s = p.gaya.strength / 100, n = skala(p.gaya); return n > 1 ? n * s * (1 + 2 * s) / 3 : s; }; // 75 = takaran yang aman untuk foto apa pun
const jadiPersen = (g, k) => { const n = skala(g); return Math.round(100 * (n > 1 ? (Math.sqrt(1 + 24 * k / n) - 1) / 4 : k)); };
// Gaya yang baru dipilih mulai dari yang aman itu, sisanya diputuskan editornya
const baru = g => ({ rapi: false, ...g, free: true, strength: jadiPersen({ ...gaya(), ...g }, 1) });
function restyle(change, p = cur) { if (!p) { awal = { ...awal, ...change }; return; } const was = takar(p); p.gaya = { ...p.gaya, ...change }; ikutkan(p, was); }
// Foto dibuka persis aslinya. Perapian otomatis (cahaya, tiap bagian, air) baru ikut kalau ada filter, foto contoh, LUT, atau dirapikan RupaMind (gaya.rapi)
const berwarna = p => !!(p.gaya.ref || p.gaya.cube || p.gaya.rapi), rapih = p => berwarna(p) || p.adj.auto > 0;
// Kekuatan perapian yang dipilih web untuk gaya yang sedang dipakai. Yang sudah digeser sendiri tidak ditimpa
const takar = (p, on = berwarna(p)) => p.wet ? { auto: on && p.pick ? 100 : 0, water: on && p.pick?.water || 0, sinar: on && (p.gaya.patok?.sinar ?? p.pick?.sinar) || 0 } : { auto: on && p.pick?.auto || 0 };
const ikutkan = (p, was) => { const now = takar(p); for (const n in now) if (p.adj[n] === (was[n] ?? 0)) p.adj[n] = now[n]; };
// Contoh filter digambar dengan perapiannya, karena begitu dipilih perapiannya ikut
function kelak(p) {
  if (berwarna(p)) { p.calon = null; return p; }
  const was = takar(p, false), now = takar(p, true);
  return Object.assign(p.calon ??= Object.create(p, { neat: { writable: true }, kecil: { writable: true } }), { adj: { ...p.adj, ...Object.fromEntries(Object.keys(now).filter(n => p.adj[n] === was[n]).map(n => [n, now[n]])) } });
}
// effects = pilihan di baris Efek: 'auto' (diatur editornya), false (tanpa), 'haze' 'blur' 'glow' 'gerak' (satu efek pilihan sendiri), true (disalin dari foto contohnya)
// Contoh yang dipakai mesin warna. Efeknya cuma ikut di Otomatis dan Contoh: dari foto contoh dibaca suasana.js (air), dari filter ditulis di filter.js (efek).
// Otomatis pada foto contoh meniru efeknya lebih tipis (TIPIS), dan cuma yang pantas di fotonya
const tipisAir = a => a && { ...a, ...Object.fromEntries(['kabut', 'sinar', 'glow', 'vignette'].map(n => [n, Math.round(a[n] * RupaMind.TIPIS)])) };
// Mirip banget: contohnya dibungkus sekali lagi dengan tanda mirip, dibaca buildLUT
const miripkan = r => Object.hasOwn(r, 'tiru') ? r.tiru : r.tiru = Object.create(r, { mirip: { value: true } });
const refOf = ({ gaya: { ref, effects, mirip } }) => mirip && ref && !ref.filter ? miripkan(contohnya(ref, effects)) : contohnya(ref, effects);
function contohnya(ref, effects) {
  if (!ref || effects !== 'auto' && effects !== true) return ref;
  const [simpan, own] = ref.filter ? ['full', () => ({ ...ref.own, ...(ref.efek?.glow > (ref.own?.glow ?? 0) ? { glow: ref.efek.glow, glowstyle: ref.efek.glowstyle, asli: ref.own?.glow ?? 0 } : {}) })]
    : effects === true ? ['full', () => ref.air] : ['half', () => tipisAir(ref.air)];
  return Object.hasOwn(ref, simpan) ? ref[simpan] : ref[simpan] = Object.create(ref, { own: { get: own } });
}
const lookOf = p => p.gaya.ref?.look ?? p.gaya.cube ?? (p.gaya.rapi ? null : false); // null = dirapikan tanpa filter, false = foto asli. Harus beda, kalau sama editornya tidak dihitung ulang
let past = [], future = [], belah = null, view = null, drawn = null, busy = false;

/* ---------- pesan ---------- */
let toastTimer;
// Galat dari browser berbahasa Inggris dan tidak menolong siapa-siapa, jadi yang ditampilkan kalimat gantinya
const alasan = (e, ganti = 'Ada yang gagal. Coba sekali lagi') => e?.constructor === Error && e.message && !/\b(the|not|failed|could|cannot|is|of|undefined|null|error)\b/i.test(e.message) ? e.message : ganti;
const gagalBuka = e => alasan(e, 'Fotonya gagal dibuka. Coba pilih lagi');
// hold = berapa lama (milidetik), true = sampai diganti
function toast(text, bad, hold) {
  clearTimeout(toastTimer);
  $('toast').textContent = text;
  $('toast').className = bad ? 'bad' : '';
  $('toast').hidden = !text;
  if (text && (bad || hold)) { // yang lama nongol bisa ditutup sendiri
    const x = document.createElement('button');
    x.className = 'ico'; x.ariaLabel = 'Tutup pesan'; x.innerHTML = '<svg aria-hidden="true"><use href="#i-close"/></svg>'; x.onclick = () => toast('');
    $('toast').append(x);
  }
  if (text && hold !== true) toastTimer = setTimeout(() => { $('toast').hidden = true; }, hold || (bad ? 6000 : 2800));
}

// Notif kuning, 10 detik atau sampai disilang. face = waktu Perjelas dinyalakan, grain = sesudah Perjelas selesai dan fotonya masih berbintik
const TIPS = { face: 'gunakan Pertajam wajah untuk hasil lebih maksimal', grain: 'masih berbintik? Hapus grain membuatnya lebih bersih' };
let tipTimer, tips = '';
function tip(k) {
  clearTimeout(tipTimer);
  tips = k; $('tip').classList.toggle('on', !!k);
  if (k) { $('tipteks').textContent = TIPS[k]; tipTimer = setTimeout(tip, 10000, ''); }
}
$('tipclose').onclick = () => tip('');
$('tipon').onclick = () => { if (tips === 'face') $('face').checked || $('face').click(); else { commit(); atur('noise', takaran('noise')); ui(); paint(); prepare(cur); } tip(''); };

/* ---------- loading ---------- */
// Lingkaran berputar di tengah. Tiap proses punya kuncinya sendiri, jadi yang selesai duluan tidak menutup yang lain.
// p = foto yang dikerjakan. Kalau bukan foto yang lagi dibuka, loadingnya cukup di foto kecilnya, tidak menutupi yang sudah jadi
const jobs = new Map();
function working(key, text, p) {
  text ? jobs.set(key, { text, p }) : jobs.delete(key);
  const mine = [...jobs].filter(([, j]) => !j.p || j.p === cur), now = mine.at(-1)?.[1].text ?? '';
  $('work').textContent = now;
  $('work').hidden = !now;
  // Garis yang menyapu foto selama foto itu dipindai
  const on = !!cur && (!cur.area && jobs.has('area') || mine.some(([k]) => k === 'water'));
  $('scan').hidden = !on;
  photos.forEach((p, i) => $('strip').children[i]?.setAttribute('aria-busy', finding && p !== cur && (!p.area || stale(p))));
  if (on) requestAnimationFrame(() => put($('scan'), inView()));
}
const breathe = (ms = 60) => new Promise(ok => setTimeout(ok, ms)); // biar layar sempat digambar sebelum kerja berat

/* ---------- buka file ---------- */
let heicLib;
const loadHeic = () => heicLib ??= Gudang.skrip('heic-to.js', 'Pembaca HEIC').then(() => self.HeicTo).catch(e => { heicLib = null; throw e; });
async function looksHeic(blob) {
  const b = new Uint8Array(await blob.slice(4, 12).arrayBuffer());
  return /^ftyp(hei|hev|mif1|msf1|heif)/.test(String.fromCharCode(...b));
}
// Isi fotonya disalin ke memori. File yang dipilih di Android cuma pinjaman: begitu galerinya menyentuh atau memindahkan foto itu, isinya tidak bisa dibaca lagi dan menyimpan jadi gagal
// Foto yang masih di Google Foto baru diunduh HP-nya waktu dibaca, dan yang pertama bisa gagal, jadi dicoba lagi. NotReadableError = bukan kerusakan, tidak dilaporkan lapor.js
async function salin(file, dulu) {
  await dulu?.catch(() => {});
  for (const jeda of [400, 1500, 0]) {
    try { return new Blob([await file.arrayBuffer()], { type: file.type }); } catch { await breathe(jeda); }
  }
  throw Object.assign(new Error('Fotonya tidak bisa dibaca. Kalau masih di Google Foto atau iCloud, unduh dulu ke HP, lalu pilih lagi'), { name: 'NotReadableError' });
}
async function decode(file, isi = salin(file)) {
  const blob = await isi;
  await Mesin.ready;
  try { return { blob, bmp: await createImageBitmap(blob) }; } catch {}
  if (!await looksHeic(blob)) throw new Error('Format file tidak dikenali');
  const heic = await loadHeic();
  const jpg = await (heic.heicTo || heic)({ blob, type: 'image/jpeg', quality: 0.96 });
  return { blob: jpg, bmp: await createImageBitmap(jpg) };
}
// PNG transparan ditaruh di atas putih: tanpa alas, yang tembus pandang jadi hitam dan menelan rambut gelap
function flat(c) {
  const x = c.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over';
  return c;
}
async function solid(o) {
  const s = Engine.fit(o.bmp, 64), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data;
  if (!d.some((v, i) => i % 4 === 3 && v < 250)) return o;
  const c = flat(Engine.fit(o.bmp, 1e5)), blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.97));
  return { blob, bmp: await createImageBitmap(blob) };
}
async function read(file, isRef, isi) {
  const { blob, bmp } = await solid(await decode(file, isi));
  const w = bmp.width, h = bmp.height;
  const full = Engine.fit(bmp, 1600), photo = Engine.trim(full), src = isRef ? photo : full;
  bmp.close();
  const thumb = Engine.fit(src, 480).toDataURL('image/jpeg', 0.8);
  const stats = Engine.analyse(photo, isRef);
  const look = { ...Engine.look(stats), mood: Scan.mood(stats), ...(isRef && { sebar: Mirip.sebar(stats) }) };
  return { look, name: file.name.replace(/\.[^.]+$/, '') || 'foto', blob, w, h, src, thumb, stats };
}

// Foto yang dipilih selagi foto lain masih dibuka menunggu gilirannya, tidak dibuang
const idle = async () => { while (busy) await new Promise(ok => setTimeout(ok, 100)); };
Saraf.ramai = () => opening > 0 || photos.filter(p => !p.area).length > 1;
let opening = 0; // yang belum kebuka, tempatnya di deretan foto sudah disiapkan
async function addPhotos(files) {
  if (!files.length) return;
  opening += files.length;
  // Semuanya disalin dari sekarang, satu per satu, tidak menunggu foto sebelumnya selesai diolah: pinjamannya bisa keburu habis
  const isi = [];
  for (const f of files) isi.push(salin(f, isi.at(-1)));
  isi.at(-1).catch(() => {});
  ui();
  await idle();
  busy = true;
  let first = null, failed = 0, why = '';
  const lepas = tanda('membuka foto');
  for (let i = 0; i < files.length; i++) {
    const { siap } = files[i]; // foto panduan: semua bacaannya sudah jadi (tur/tur.js), jadi tidak ada yang ditunggu
    siap || working('open', files.length > 1 ? `Membuka foto ${i + 1} dari ${files.length}` : 'Membuka foto');
    await breathe();
    try {
      const p = await read(files[i], false, isi[i]);
      p.light = Engine.autoLight(p.stats);
      p.map = Engine.lightMap(p.src);
      p.adj = { ...DEF };
      p.part = {};
      p.gaya = awal;
      p.frame = null; // bingkai potongnya, null = foto penuh
      siap?.(p);
      photos.push(p);
      if (!first) {
        kept = null; select(first = p); // yang pertama langsung kelihatan, sisanya menyusul
        // contohnya dipilih di halaman awal, atau datang dari halaman fitur (/#tab-latar dan sejenisnya, halaman.mjs): langsung ke alatnya
        const mau = awal.ref ? 'alat-tiru' : /^#(tab-look|tab-pintar|alat-tiru|tab-latar)$/.exec(location.hash)?.[1];
        if (photos.length === 1 && mau && !alat) { $(mau).click(); if (mau === 'tab-look') openKind('Golden Hour'); }
      }
    } catch (e) { failed++; why = gagalBuka(e); console.error(e); }
    opening--;
    ui();
  }
  busy = false;
  lepas();
  if (first) { facing = Promise.all([facing, findFaces()]); findSpots(); }
  working('open', '');
  if (failed) toast(files.length > 1 ? `${failed} foto gagal dibuka. ${why}` : why, true);
  else if (first && Pulih.few(first.w, first.h)) toast(`Fotonya kecil, ${first.w} × ${first.h}. Geser Perjelas foto di Atur supaya tajam`);
}
// Jalan di belakang: foto langsung bisa diedit, terangnya disempurnakan begitu wajah ketemu.
let facing;
async function findFaces() {
  for (const p of photos) {
    if (p.scanned) continue;
    p.scanned = true;
    try {
      const f = await Scan.face(p.src);
      if (f == null) continue;
      p.light = Engine.autoLight(p.stats, f); // digambar sekalian sesudah fotonya selesai disesuaikan
    } catch (e) { console.warn('Deteksi wajah tidak tersedia', e); return; }
  }
}
const bacaContoh = async file => { const r = await read(file, true); r.tones = tones(r); return r; };
async function setRef(file, titip) {
  if (!file) return;
  await idle();
  const p = cur;
  busy = true;
  file.siap || working('open', 'Membaca nuansa foto contoh');
  await breathe();
  let r;
  try {
    r = await bacaContoh(file); file.siap?.(r);
    if (photos.length) commit();
    restyle(baru({ ref: r, cube: null }), p);
  } catch (e) { toast(gagalBuka(e), true); console.error(e); }
  busy = false;
  ui(); paint();
  working('open', '');
  if (r?.tones) { if (!titip) saveLook(r); findSpots(); } // titip = contoh dari panduan, tidak ikut disimpan
}

/* ---------- riwayat ---------- */
let editing = null; // satu geseran = satu langkah urungkan
const snap = () => photos.map(p => [p, { ...p.adj }, p.part, p.tuned, p.sun, p.gaya, p.frame, p.pintar, p.teks]);
function commit() { past.push(snap()); if (past.length > 80) past.shift(); future = []; }
function restore(s) {
  // Foto hasil Zoom tajam ikut diurungkan dan diulangi bersama langkahnya. Yang dicabut berhenti dihitung
  const dulu = s.map(([p]) => p), cabut = photos.filter(p => !dulu.includes(p) && (p.induk || p.asal || dulu.some(z => z.asal === p)));
  for (const p of cabut) p.adj = { ...p.adj, jelas: 0, noise: 0, wajah: 0 };
  while (cabut.includes(cur)) cur = dulu.find(z => z.asal === cur) ?? cur.asal ?? cur.induk;
  photos = [...dulu, ...photos.filter(p => !dulu.includes(p) && !cabut.includes(p))];
  if (!photos.includes(cur)) cur = photos[0];
  for (const [p, a, t, u, m, g, f, q, x] of s) { p.teks = x; p.adj = { ...a }; p.part = t; p.tuned = u; p.gaya = g; p.frame = f; p.pintar = q; if (m) p.sun = m; }
  if (cur && spot !== 'semua' && !has(cur, spot)) { spot = 'semua'; brush = 0; }
  ui(); paint(); if (cur) prepare(cur); findSpots();
}
function undo() { if (past.length) { future.push(snap()); restore(past.pop()); } }
function redo() { if (future.length) { past.push(snap()); restore(future.pop()); } }

/* ---------- gambar ---------- */
// Warna yang sama di foto kamu, di hasilnya, dan di contohnya, berdampingan
const report = document.createElement('div');
report.id = 'report';
$('refrow').append(report);
function tell(rows) {
  report.hidden = !rows;
  if (!rows) return;
  const el = (tag, text, bg) => { const e = document.createElement(tag); e.textContent = text; if (bg) e.style.background = bg; return e; };
  if (!rows.length) return report.replaceChildren(el('p', 'Warna utama contoh ini tidak ada di foto kamu, jadi yang diambil suasana cahayanya.'));
  report.replaceChildren(...['', 'Foto kamu', 'Hasil', 'Contoh'].map(t => el('span', t)),
    ...rows.flatMap(r => [el('span', r.name), ...r.lab.map(c => el('i', '', `oklab(${c.map(x => x.toFixed(3)).join(' ')})`))]));
}
const guardSkin = (p, on = p.gaya.skin) => on && !p.gaya.ref?.look.mood.bw;
// Air yang sudah dijernihkan sudah memakai biru dari contoh, jadi sisa nuansanya cukup tipis saja
const setting = (p, skin) => ({ auto: p.adj.auto / 100, strength: kuat(p) * Selera.dose(used(p).deep, refOf(p)), skin: guardSkin(p, skin), cube: p.gaya.cube, cubek: p.gaya.strength / 100 });
const lutOf = p => Engine.buildLUT(used(p), refOf(p), setting(p));
// Tanpa GPU, menggambar foto 1600 piksel makan setengah detik lebih. Di perangkat itu cukup digambar sebesar yang kelihatan di layar. Hasil simpannya tetap ukuran penuh
const kaca = { z: 1, x: 0, y: 0, foto: null }; // zoom lihat-lihat di foto yang sedang dibuka
function sisiLayar(src) {
  if (!Gpu.soft() || !Potong.penuh(cur.frame)) return 0;
  const c = getComputedStyle($('stage')), W = $('stage').clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), H = $('stage').clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom);
  return W > 0 && H > 0 ? Math.ceil(Math.min(W / src.width, H / src.height) * Math.max(1, devicePixelRatio) * kaca.z * Math.max(src.width, src.height)) : 0;
}
let queued = false, gagal = '', tampil = null; // tampil = semua yang menentukan gambar yang sedang di layar. Kalau tidak ada yang berubah, tidak digambar lagi
// Selagi digeser (geseran, kurva, mask, kuas): fotonya digambar seukuran yang kelihatan di layar saja, dan frame baru menunggu yang lama selesai supaya tidak menumpuk.
// Perangkat yang tidak kuat gambarnya dikecilkan lagi (laju). Berhenti sebentar atau dilepas = digambar penuh, jadi hasil akhirnya tidak pernah berubah
let hidup = false, kilat = false, laju = 0, tersendat = 0, menunggu = 0, lancar = 0, perlu = 40, tenang, lama = 0; // lama = waktu untuk sekali gambar penuh
function paint(cepat) {
  if (!cur) return;
  clearTimeout(tenang);
  if (hidup = cepat === true) tenang = setTimeout(berhenti, jedanya());
  if (queued) return;
  queued = true;
  requestAnimationFrame(gambar);
}
// Jarinya diam tapi belum dilepas: digambar penuh juga. Di perangkat yang lambat jedanya lebih panjang, supaya gambar penuhnya tidak menyela gerakan berikutnya
const jedanya = () => Math.min(1200, Math.max(200, lama * 2));
const berhenti = () => { if (view?.sibuk) tenang = setTimeout(berhenti, 60); else paint(); };
// Seberapa besar gambarnya selagi digeser, dari lamanya gambar yang barusan. Tanpa GPU mulai dari separuh
function seberapa(ms) {
  laju ||= Gpu.soft() ? 0.4 : 1;
  tersendat = ms > 30 ? tersendat + 1 : 0; // sekali saja bukan tanda perangkatnya lambat
  if (tersendat > 1) { laju = Math.max(0.3, laju * Math.sqrt(20 / ms)); lancar = 0; perlu = Math.min(600, perlu * 2); }
  else if (laju < 1 && ++lancar > perlu) { laju = Math.min(1, laju + 0.1); lancar = 0; }
}
function gambar() {
  if (hidup && cur && view?.sibuk) { menunggu ||= performance.now(); return requestAnimationFrame(gambar); }
  queued = false;
  if (!cur) return;
  const cepat = hidup && !!view && !!drawn;
  if (cepat) seberapa(menunggu ? performance.now() - view.kapan : 0);
  menunggu = 0; kilat = cepat;
  const mulai = performance.now();
  try {
    view ??= new Engine.Renderer($('view'));
    const p = used(cur), now = p === cur ? source(cur) : p.src;
    const sisi = cepat ? drawn.sisi : sisiLayar(now);
    if (drawn?.now !== now || drawn.sisi !== sisi) { view.setImage(now, p.map, sisi); drawn = { now, sisi }; tampil = null; }
    const lut = lutOf(cur);
    const sp = spotsOf(cur, true);
    if (sp) putSpots(view, cur);
    view.setSun(sunMap(cur));
    view.body = cur.body;
    view.frame = cur.frame;
    if (cepat) {
      view.draw(lut, cur.adj, guardSkin(cur), false, p.light.fill, sp, Math.ceil(Math.min(1, (kaca.layar || 1e4) / view.canvas.width) * laju * 20) / 20);
      view.tandai(); tampil = null;
      clearTimeout(tenang); tenang = setTimeout(berhenti, jedanya());
      return;
    }
    tell(sp?.report ?? lut.report);
    asli();
    place();
    const isi = [view.spots?.l, view.spots?.stamp, view.sun, view.body, view.body?.soft, view.body?.pijar, lut.cube, JSON.stringify([cur.adj, guardSkin(cur), p.light.fill, cur.frame, lut.faces, lut.sky, lut.cubek, lut.jaga, lut.dust, sp && [[...sp.v], sp.ada && [...sp.x], sp.kurva, [...sp.show], [...sp.tone], sp.body]]), lut];
    if (tampil?.every((x, i) => x === isi[i] || i === 8 && x.every((v, j) => v === lut[j]))) return;
    view.draw(lut, cur.adj, guardSkin(cur), false, p.light.fill, sp);
    view.tandai(); lama = performance.now() - mulai;
    tampil = isi;
    if (gagal && $('toast').textContent === gagal) toast(''); // sudah berhasil digambar lagi, pesannya tidak perlu ditinggal
    gagal = '';
  } catch (e) {
    tampil = null; console.error(e);
    gagal = view ? 'Fotonya gagal digambar. Muat ulang halamannya, lalu coba lagi' : 'Browser ini tidak mendukung WebGL2, coba Safari atau Chrome terbaru';
    toast(gagal, true, true);
  } finally { kilat = false; }
}
$('view').addEventListener('webglcontextlost', e => e.preventDefault());
$('view').addEventListener('webglcontextrestored', () => { view = drawn = tampil = null; paint(); });

// Kembali ke halaman awal. Editannya ditahan dulu supaya bisa dilanjutkan, baru dilepas begitu foto lain dibuka.
let kept = null;
$('back').onclick = () => {
  if (busy) return;
  brush = 0; look(null); banding(null); trace();
  tab(null);
  kept = { photos, cur, past, future };
  photos = []; cur = null; past = []; future = [];
  ui();
};
$('unref').onclick = () => wear(null);
$('resume').onclick = () => { const k = kept; kept = null; ({ photos, past, future } = k); select(k.cur); findSpots(); };

// Satu foto dikeluarkan dari deretan. Enam detik masih bisa dikembalikan, sesudah itu dilepas dari riwayat dan memori
let keluar = null, tungguKeluar;
function keluarkan(p) {
  if (busy && !opening) return;
  singkirkan();
  const i = photos.indexOf(p), { adj } = p, buka = p === cur;
  photos = photos.filter(x => x !== p); p.adj = { ...adj, jelas: 0, noise: 0, wajah: 0 }; keluar = p; // yang sedang dihitung untuk foto itu berhenti
  if (buka) select(photos[i] ?? photos[i - 1]); else ui();
  toast('Foto dikeluarkan', false, 6000); tungguKeluar = setTimeout(singkirkan, 6000);
  $('toast').lastChild.replaceWith(Object.assign(document.createElement('button'), { textContent: 'Kembalikan', onclick: () => {
    toast(''); if (keluar !== p) return;
    clearTimeout(tungguKeluar); keluar = null; p.adj = adj; if (photos.includes(p)) return;
    photos.splice(i, 0, p); if (buka) select(p); else ui();
    findSpots();
  } }));
}
function singkirkan() {
  clearTimeout(tungguKeluar); const p = keluar; keluar = null;
  if (!p || photos.includes(p)) return;
  const sisa = l => l.map(s => s.filter(([x]) => paling(x) !== paling(p))).filter(s => s.length);
  past = sisa(past); future = sisa(future); ui();
  if (digarap !== p && ![...jobs.values()].some(j => j.p === p)) Gpu.drop(p.src, p.clean?.src, p.sharp?.src, p.sharp?.before); // Safari baru melepasnya kalau dinolkan
}
function select(p) { cur = p; tampil = null; brush = 0; if (spot === 'latar' || spot !== 'semua' && !has(p, spot)) spot = 'semua'; ui(); paint(); prepare(p); }

/* ---------- per bagian (di layar: Select object) ---------- */
// p.area = area yang dikenali otomatis. p.part = ubahan dari pengguna: { langit: { v, off, paint } }, selalu diganti utuh supaya bisa diurungkan.
const MAGIC = 2; // alat yang dipegang: 0 tidak ada, 1 kuas, -1 penghapus, MAGIC pilih benda
let spot = 'semua', brush = 0, seen = null, seenTimer, spotFail = '', finding = false, resting = false;
const has = (p, id) => !!p.part[id] || !!p.area?.list.some(x => x.id === id);
let auto0 = null; // hitungan terakhir. Menghitungnya menggambar dan membaca balik, jadi selagi digeser (kilat) yang ini dipakai dulu
const auto = p => {
  if (!p.area) return p.area;
  if (kilat && auto0?.p === p && auto0.area === p.area && auto0.ref === p.gaya.ref) return auto0.a;
  const a = rapih(p) ? Engine.autoSpots(used(p), refOf(p), setting(p)) : { v: {}, report: null };
  auto0 = { p, area: p.area, ref: p.gaya.ref, a };
  return a;
};
const sendiri = (p, id) => (p.area && Selera.parts(auto(p).v, p.tuned)[id]) ?? [0, 0, 0, 0], valueOf = (p, id) => p.part[id]?.v ?? sendiri(p, id); // sendiri = yang dipilih web
// Geseran Atur dipakai juga untuk satu bagian: selama halaman Per bagian membuka satu bagian, yang dibaca dan diubah setelan bagian itu.
// SV = yang juga diisi otomatis, di part.v. Sisanya di part.x
const SV = ['exposure', 'warmth', 'tint', 'saturation'], BISA = [...SV, ...Engine.LEBIH, 'kurva'];
const sebagian = () => spot !== 'semua' && !$('spots').hidden;
const nilai = k => { if (!sebagian() || !BISA.includes(k)) return cur.adj[k]; const i = SV.indexOf(k); return i < 0 ? cur.part[spot]?.x?.[k] ?? DEF[k] : Math.round(valueOf(cur, spot)[i] * 100); };
// Yang baru digeser dari 0: matahari ditebak lagi, motion blur dan blur latar saling mematikan, dan Perjelas menyarankan Pertajam wajah
function mulaiDariNol(k) {
  if (k === 'sinar' && cur.sun?.side) cur.sun = cur.dose = null;
  if (k === 'buram') cur.adj.gerak = 0;
  if (k === 'gerak') cur.adj.buram = 0;
  if (k === 'jelas' && !cur.adj.wajah) tip('face');
}
function atur(k, n) {
  if (n && RINCI.includes(k)) dibuka = k;
  if (!sebagian()) { if (n && !cur.adj[k]) mulaiDariNol(k); else if (!n && k === 'jelas') tip(''); cur.adj[k] = n; return; }
  const i = SV.indexOf(k), v = [...valueOf(cur, spot)];
  if (i < 0) setPart(spot, { x: { ...cur.part[spot]?.x, [k]: n }, off: false }); else { v[i] = n / 100; setPart(spot, { v, off: false }); }
  cur.adj.spot = 1; seen = null; // tandanya disembunyikan supaya hasilnya kelihatan
}
function spotsOf(p, marks) {
  if (!p.area) return;
  const v = new Float32Array(48), x = new Float32Array(144), kurva = [], show = new Float32Array(12), tone = new Float32Array(36), a = auto(p);
  let ada = 0, halus = 0;
  Spots.IDS.forEach((id, i) => {
    if (!has(p, id)) return;
    const { x: own, v: punya, bentuk } = p.part[id] ?? {};
    if (bentuk) halus |= 1 << i; // peralihannya memang lembut, jangan dipertegas
    if (p.adj.spot && !p.part[id]?.off) {
      v.set(valueOf(p, id), i * 4);
      if (Object.values(own ?? {}).some(Boolean) || punya && sendiri(p, id).some((n, j) => Math.abs(n - punya[j]) > .006)) ada |= 1 << i; // yang sudah direset sama dengan tidak diatur
      if (own) { x.set(Engine.LEBIH.map(k => (own[k] ?? 0) / 100), i * 12); kurva[i] = own.kurva; }
    }
    if (marks && (seen === 'semua' || seen === id)) show[i] = 1;
    tone.set([1, 3, 5].map(k => parseInt(Spots.KIND[id][1].slice(k, k + 2), 16) / 255), i * 3);
  });
  return { v, x, ada, halus, kurva, show, tone, body: has(p, 'subjek'), report: p.adj.spot ? a.report : null };
}
function putSpots(r, p, fresh) {
  const l = Spots.layers(used(p).area, p.part, fresh), now = r.spots;
  if (now?.l === l && now.stamp === l.stamp) return;
  r.setSpots(l.px, p.area.w, p.area.h, now?.l === l && now.stamp === l.stamp - 1 && l.touched != null ? l.touched : undefined);
  r.spots = { l, stamp: l.stamp };
}
// Jalan di belakang, satu per satu: foto yang dibuka dulu, lalu foto contoh, lalu contoh filter di foto yang dibuka, baru sisanya
const todo = p => !p ? null : !p.area ? p : p.gaya.ref && !p.gaya.ref.area ? p.gaya.ref : stale(p) ? p : null; // yang harus dikerjakan berikutnya untuk foto ini: fotonya sendiri, atau contohnya dulu
async function findSpots() {
  if (finding) return;
  finding = true;
  spotFail = '';
  ui();
  try {
    for (;;) {
      const p = todo(cur) ?? photos.map(todo).find(Boolean) ?? (awal.ref && !awal.ref.area ? awal.ref : null);
      if (!p) break;
      resting = filling && !todo(cur);
      if (resting) { await breathe(); continue; }
      const isRef = !photos.includes(p);
      if (!isRef && p.area) { await adapt(p); continue; }
      await breathe();
      let src = p.src;
      if (!src) { src = new Image(); src.src = p.thumb; await src.decode(); }
      if (!isRef && Water.maybe(src)) distance(p).catch(() => {}); // hampir pasti perlu jaraknya, jadi diukur barengan
      const area = await Spots.read(src, (await Scan.face(src).catch(() => null))?.list);
      if (!isRef && Water.under(area, src)) { p.wet = true; p.adj.kabut = 0; }
      if (isRef) p.air = Suasana.read(src, area);
      // Orangnya dipotong sekarang, di belakang, selagi jalur pemotongnya masih hidup dari pengenal bagian. Kalau baru waktu efek blur dipilih, jalurnya dibuka lagi dan puncak memorinya naik
      else if (!p.wet) RupaMind.orang(p).catch(() => {}); // gagal = dicoba lagi waktu efeknya dipakai
      p.area = isRef ? Engine.areaLook(area, src) : area;
      if (!isRef) { await clearWater(p); if (!p.wet) p.glare = Silau.read(p.src, area); await RupaMind.kekuatan(p); }
      ui(); if (cur && !stale(cur)) paint(); // yang masih mau disesuaikan digambar di adapt()
    }
  } catch (e) { console.error(e); spotFail = alasan(e); paint(); }
  finding = resting = false;
  ui();
}

/* ---------- sinar matahari dan kabut ---------- */
// Pilihan, bawaannya mati, kecuali di foto bawah air: di sana namanya Cahaya laut dan langsung nyala. Begitu dinyalakan: jauh-dekatnya diukur, letak mataharinya dicari, kekuatannya ditakar.
// p.sun = letak matahari, p.jauh = jauh-dekatnya
const BEAM = 45, hazy = p => p.adj.sinar > 0 || p.adj.kabut > 0;
let lighting = Promise.resolve();
function sunMap(p) {
  if (!p.sun || !p.jauh || !hazy(p)) return null; // filter Otomatis menebak letak mataharinya tanpa mengukur jauh-dekatnya
  if (p.beam?.sun !== p.sun) p.beam = { sun: p.sun, map: Sinar.map(p.area, p.jauh, p.sun, !!p.wet) };
  return p.beam.map;
}
// Pengukur jauh-dekat (14 MB) sudah pernah diunduh perangkat ini atau belum
let terpasang = false;
const punya = catat => { try { if (catat) localStorage.setItem('alat-jarak', 1); terpasang ||= !!localStorage.getItem('alat-jarak'); } catch {} return terpasang ||= !!catat; };
const bisa = p => !!p.siap || punya(); // foto panduan membawa jauh-dekatnya sendiri
// Editornya butuh alat itu tapi belum ada: diunduh sendiri sekali, dengan tulisan loadingnya. Kecuali perangkatnya lagi hemat data atau sinyalnya 2G,
// atau unduhannya barusan gagal: di situ cuma ditawarkan lewat tombol di #copynote
let memasang = false, gagalPasang = false;
const hemat = () => { const c = navigator.connection; return !!c && (c.saveData || /2g/.test(c.effectiveType)); };
function pasang(p) {
  if (memasang) return;
  memasang = true; working('pasang', 'Menyiapkan efeknya, sekali saja'); ui();
  distance(p).then(() => { gagalPasang = false; for (const x of photos) if (x.saran?.length) x.tuned &&= { ...x.tuned, look: undefined }; findSpots(); }, e => { gagalPasang = true; toast(alasan(e), true); })
    .finally(() => { memasang = false; working('pasang', ''); if (cur) ui(); });
}
// Dihitung sekali, dipakai Jernihkan air dan Matahari. Kalau modelnya masih diunduh, persennya ditulis di loading yang lagi menunggunya
const distance = p => p.far ??= Dalam.read(p.src, part => working('unduh', part < 1 && (jobs.has('water') || jobs.has('sun') || memasang || PAKET[p.gaya.effects]) ? `Mengunduh alatnya, sekali saja ${Math.round(part * 100)}%` : '', p))
  .then(d => { punya(true); return p.jauh = d; }, e => { p.far = null; throw e; }).finally(() => working('unduh', ''));
const sunlight = p => lighting = lighting.then(async () => {
  while (!p.area && !spotFail) { findSpots(); await new Promise(ok => setTimeout(ok, 200)); }
  if (!hazy(p) || p.sun && p.jauh || !p.area) return;
  try {
    working('sun', p.wet ? 'Memisahkan objek dari air' : p.adj.sinar ? 'Mencari arah matahari' : 'Mengukur jauh dekatnya', p);
    await breathe();
    const d = await distance(p);
    p.sun = Sinar.find(p.area, !!p.wet);
    p.dose = Sinar.dose(d, p.sun, !!p.wet) || BEAM; if (p.adj.sinar === BEAM) p.adj.sinar = p.dose;
    if (p.adj.sinar && !p.sun.sure) toast('Matahari tidak kelihatan. Geser bulatan kuning ke arah cahaya.', false);
  } catch (e) { console.error(e); p.adj.sinar = p.adj.kabut = 0; toast(alasan(e), true); }
  finally { working('sun', ''); }
  if (p === cur) { ui(); paint(); }
});

/* ---------- latar kabur ---------- */
// Yang tetap tajam (p.body) = orang atau benda utamanya (p.cut, dicari sekali per foto), ditambah pilihan pengguna: kuas di bagian Orang dan bagian bertanda keep.
// Latarnya disapu di gerak.js
let figuring = Promise.resolve();
const pilihan = p => ({ subjek: p.part.subjek?.paint, pilih: Object.values(p.part).filter(x => x.keep && x.paint).map(x => x.paint) }), kuncinya = p => { const own = pilihan(p); return [own.subjek, ...own.pilih]; };
const figure = p => figuring = figuring.then(async () => {
  const { gerak, buram, aura } = p.adj; if (!gerak && !buram && !aura) return;
  const own = pilihan(p), key = kuncinya(p);
  if (p.bodykey?.length === key.length && key.every((x, i) => x === p.bodykey[i]) && (!p.body || (!buram || p.body.soft) && (!aura || p.body.pijar))) return;
  while (!p.area && !spotFail) { findSpots(); await new Promise(ok => setTimeout(ok, 200)); }
  try {
    working('body', 'Memisahkan orang dari latar', p);
    await breathe();
    await RupaMind.sendiri(p);
    if (aura && p.cut && !p.utuh) { p.cut = await Gerak.utuh(p.src, p.cut).catch(e => (console.error(e), p.cut)); p.utuh = true; Saraf.free(); } // kepalanya ikut menyala
    p.body = Gerak.body(p.src, p.cut, p.area ?? { list: [], w: 1, h: 1 }, own);
    p.bodykey = key;
    if (aura && p.body) p.body.pijar = Gerak.pijar(p.src, p.body);
    if (buram && p.body) p.body.soft = Gerak.depth(p.src, p.body, await distance(p));
    if (!p.body) toast('Orang atau bendanya belum ketemu. Pilih sendiri dulu.', false, true);
  } catch (e) { console.error(e); p.adj.gerak = p.adj.buram = p.adj.aura = 0; toast(alasan(e), true); }
  finally { working('body', ''); }
  if (p === cur) { ui(); paint(); }
});

/* ---------- hapus latar ---------- */
// Begitu dinyalakan, subjeknya langsung dipilih sendiri dan sisanya dihapus. p.part.latar = { warna, balik, paint, mati }: pilihan pengguna, paint = koreksinya.
// p.dasar = peta otomatisnya, dicari sekali per foto. p.tutup = penutup yang sudah jadi. Hitungannya di latar.js
const WARNA = { putih: '#fff', hitam: '#000' }, tanpa = p => !!p.part?.latar && !p.part.latar.mati, terkupas = p => tanpa(p) && p.tutup?.c ? p.tutup : null;
let mengupas = Promise.resolve(), kupasan = 0;
const kupas = p => mengupas = mengupas.then(async () => {
  const mau = p.part.latar;
  if (tanpa(p) && p.tutup?.mau !== mau) try {
    while (!p.area && !spotFail) { findSpots(); await new Promise(ok => setTimeout(ok, 200)); }
    if (!p.area) throw new Error(spotFail);
    if (!p.dasar) {
      working('kupas', 'Memisahkan latarnya', p);
      await breathe(); await used(p).face;
      p.dasar = await RupaMind.subjek(p);
      Saraf.free();
    }
    const baru = await Latar.susun(p.src, p.dasar, mau, p.area.w, p.area.h);
    Latar.lepas(p.tutup);
    p.tutup = { mau, id: kupasan++, ...baru };
  } catch (e) { console.error(e); if (p.part.latar === mau) p.part = { ...p.part, latar: { ...mau, mati: true } }; toast(alasan(e), true); }
  finally { working('kupas', ''); }
  if (p === cur) { tutupi(); latarUi(); show(p); }
});
// Penutup di layar. m = pilihan yang sedang dikuas (0..1, seukuran area), supaya langsung kelihatan
function tutupi(m) {
  const c = $('alas'), on = !!cur && tanpa(cur), t = m ? Latar.tutup(m, cur.area.w, cur.area.h) : on && cur.tutup?.mau === cur.part.latar ? cur.tutup.c : null;
  if (on && !t && cur.tutup?.mau !== cur.part.latar && !c.hidden && c.foto === cur) return; // yang baru masih dihitung, yang lama biarkan dulu
  c.hidden = !on || !t;
  if (c.hidden) { Gpu.drop(c); return; }
  const k = Math.min(1, 1440 / Math.max(cur.src.width, cur.src.height)), w = Math.round(cur.src.width * k), h = Math.round(cur.src.height * k);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  c.foto = cur;
  Latar.isi(c.getContext('2d'), t, WARNA[cur.part.latar.warna], w, h);
  if (m) Gpu.drop(t);
  place();
}
function latarUi() {
  const { warna, balik, paint } = cur.part.latar ?? {}, on = tanpa(cur), siap = on && cur.tutup?.mau === cur.part.latar, alat = spot === 'latar' ? brush : 0;
  $('kupas').checked = on; $('latarisi').hidden = !on;
  for (const b of $('latarwarna').children) b.setAttribute('aria-pressed', b.dataset.w === (warna ?? 'bening'));
  for (const b of $('latarpilih').children) if (b.dataset.w) b.setAttribute('aria-pressed', +b.dataset.w === alat);
  $('latarulang').hidden = !paint && !balik;
  $('latarbalik').setAttribute('aria-pressed', !!balik);
  const usap = !!alat && alat !== MAGIC; // geseran ukuran kuasnya gantian tempat dengan pilihan warna latar, supaya tombol di bawahnya tidak loncat
  if (!sebagian()) { $('latarwarna').after($('brushsize')); $('brushsize').hidden = !usap; }
  $('latarwarna').hidden = usap; $('latarbaru').textContent = usap ? 'Ukuran kuas' : 'Latar baru';
  $('latarnote').textContent = !on ? 'Subjeknya dipilih otomatis' : !siap ? 'Memilih subjeknya' : alat === MAGIC ? 'Ketuk benda yang mau dipilih' : alat === 1 ? 'Usap yang mau ditampilkan lagi' : alat === -1 ? 'Usap yang mau dihapus'
    : !cur.tutup.c ? 'Belum ketemu. Pilih lewat Smart select' : balik ? 'Dibalik: subjeknya dihapus, latarnya tetap' : paint ? 'Dipilih otomatis dan sudah kamu betulkan' : 'Subjeknya sudah dipilih otomatis';
}
const latarnya = ganti => { commit(); setPart('latar', ganti); ui(); kupas(cur); };
$('kupas').onchange = e => { const mati = !e.target.checked; wield(0); spot = 'semua'; latarnya({ mati }); };
$('latarwarna').onclick = e => { const w = e.target.closest('button')?.dataset.w; if (w) latarnya({ warna: w === 'bening' ? undefined : w }); };
$('latarbalik').onclick = () => latarnya({ balik: !cur.part.latar.balik });
$('latarulang').onclick = () => { wield(0); latarnya({ paint: undefined, balik: false }); };
$('latarpilih').onclick = e => {
  const w = +e.target.closest('button')?.dataset.w, lepas = spot === 'latar' && brush === w;
  if (!w) return;
  if (!cur.dasar?.kecil) return toast('Latarnya masih dipisahkan, sebentar');
  spot = lepas ? 'semua' : 'latar'; wield(lepas ? 0 : w);
};

/* ---------- memutuskan ---------- */
const chose = p => ({ ...takar(p), ...p.tuned?.vibe }), pushed = p => { const own = chose(p); return Object.fromEntries(Selera.HEAVY.filter(k => k in own && p.adj[k] !== own[k]).map(k => [k, p.adj[k] - own[k]])); };

/* ---------- menyesuaikan diri ---------- */
// p.tuned = setelan yang diusulkan selera.js untuk foto ini dengan contoh ini. Ubahan dari pengguna selalu ditumpangkan di atasnya.
const baseOf = (p, x = refOf(p), k = kuat(p)) => ({ ...bare(), definition: p.wet && berwarna(p) ? 10 : 0, ...Filter.effect(x, used(p), k * Selera.dose(used(p).deep, x)), ...(p.gaya.effects === 'glow' && !p.wet && { glow: RupaMind.pendar(p), glowstyle: 'bloom' }) });
// gaya.patok = angka yang disebut orangnya lewat RupaMind ("kontras 30", "jangan pakai glow" = 0). Dipasang di atas hasil editornya, jadi tetap segitu walau filternya diganti, dimatikan, atau dinyalakan lagi.
// Tidak ikut dihitung editornya: kalau ikut, cahayanya digeser lagi buat mengimbangi waktu filternya dinyalakan ulang
const patokan = (p, kunci) => Object.fromEntries(Object.entries(p.gaya.patok ?? {}).filter(([n]) => kunci.includes(n)));
const bare = () => Object.fromEntries(Selera.KEYS.map(k => [k, 0])); // foto yang belum disesuaikan sama sekali
const stale = p => !p.tuned || p.tuned.look !== lookOf(p);
const sceneOf = p => p.scene ??= Selera.scene(p.stats, p.area, p.wet);
// Hasil penyesuaian yang sudah pernah dihitung untuk foto ini, supaya balik ke filter yang tadi langsung tampil. Hilang bersama fotonya.
// Jaga warna kulit tidak ikut menentukan: usulannya selalu dihitung dengan kulit dijaga, jadi saklarnya langsung kelihatan dan hasilnya tidak tergantung kapan dipencet.
// Dipakai lagi cuma kalau semua yang ikut menentukan hasilnya masih sama: setelan pengguna, foto yang dipakai mesin warna, alat yang sudah ada, dan ingatan seleranya
const ALAMI = ['kabut', 'sinar', 'buram', 'gerak'], segar = p => !!p.tuned && p.tuned.look !== undefined; // segar = contohnya baru diganti
const SENDIRI = ['glowstyle', 'white', 'texture', 'dehaze', 'kurva', 'campur', 'grading', 'butiran', 'butir', 'aura', 'auraw']; // tidak ikut menentukan hasil penyesuaiannya
const diatur = (p, n, was, fresh) => !(fresh && was[n]) && p.adj[n] !== (was[n] ?? 0); // efek yang sudah diatur sendiri tidak ditimpa
function keadaan(p) {
  const { ref, cube, effects, mirip, free, strength } = p.gaya, u = used(p), { k, fill, dark } = u.light, f = sceneOf(p), was = p.tuned?.vibe ?? {}, old = p.tuned?.adj ?? bare();
  const lain = Object.entries(p.adj).filter(([n]) => !SENDIRI.includes(n) && !Selera.KEYS.includes(n) && !ALAMI.includes(n));
  return {
    look: lookOf(p), tetap: JSON.stringify([effects, patokan(p, ALAMI), !!mirip, free, u.key, k, fill, dark, lain, Selera.KEYS.map(n => p.adj[n] - old[n]), p.sun?.geser && [p.sun.x, p.sun.y], Selera.recall(f, Selera.nuance(ref)), Selera.recall(f, null)]),
    awal: JSON.stringify([!ref && !cube || free && ref && !p.wet && !ref.look.mood.bw || strength, // kekuatannya dipilih editor, atau tidak ada yang dikuatkan
      ALAMI.map(n => diatur(p, n, was, segar(p))), bisa(p)]),
  };
}
const setel = (p, t, old) => {
  const sisa = p.tuned?.sisa ?? {}; t.sisa = {}; t.asli = { ...t.adj }; Object.assign(t.adj, patokan(p, Selera.KEYS));
  for (const n of Selera.KEYS) { // yang mentok di ujung geserannya diingat lebihnya. Tanpa itu maunya orang hilang begitu filternya dimatikan lalu dinyalakan lagi
    const mau = t.adj[n] + p.adj[n] - old[n] + (sisa[n]?.[0] === p.adj[n] ? sisa[n][1] : 0), jadi = Math.min(100, Math.max(Selera.least(n), mau));
    p.adj[n] = jadi; if (jadi !== mau) t.sisa[n] = [jadi, mau - jadi];
  }
  if (p.adj.kurva === (old.kurva ?? null)) p.adj.kurva = t.adj.kurva ?? null; // yang sudah digambar pengguna tidak ditimpa
  if (p.adj.glow === t.adj.glow) p.adj.glowstyle = t.adj.glowstyle; // belum diubah pengguna
};
// Setelan yang sudah jadi disimpan bersama keadaannya, supaya balik ke keadaan itu hasilnya persis sama
const cocok = (h, kini) => h.look === kini.look && h.tetap === kini.tetap && h.awal === kini.awal;
const rekam = (p, kini, sun) => { const t = p.tuned; p.hasil = [...(p.hasil ?? []).filter(h => !cocok(h, kini)), { ...kini, strength: p.gaya.strength, t: { ...t, adj: Object.fromEntries([...Selera.KEYS, 'glowstyle', 'kurva'].map(n => [n, t.asli[n]])) }, vibe: t.vibe, saran: p.saran, sun, dose: p.dose }]; };
function ingat(p) {
  if (!p.area || !p.hasil && !p.siap || p.gaya.ref && !p.gaya.ref.area) return false;
  const kini = keadaan(p), h = p.hasil?.find(h => cocok(h, kini)) ?? p.siap?.(kini); // siap = yang sudah dihitung dari awal untuk foto panduan
  if (!h) return false;
  const was = p.tuned?.vibe ?? {}, milik = ALAMI.filter(n => diatur(p, n, was, segar(p))), t = { ...h.t, adj: { ...p.adj, ...h.t.adj } };
  if (p.gaya.free && h.look) restyle({ strength: h.strength }, p);
  setel(p, t, p.tuned?.adj ?? bare());
  if (!p.wet) for (const n of ALAMI) if (!milik.includes(n)) p.adj[n] = h.vibe[n] ?? 0;
  if (h.sun) { p.sun = h.sun; p.dose = h.dose; }
  p.saran = h.saran;
  p.tuned = { ...t, look: h.look, vibe: h.vibe };
  return true;
}
let digarap = null; // foto yang sedang disesuaikan
async function adapt(p) {
  if (p.siap && ingat(p)) { ui(); return paint(); }
  digarap = p;
  p.siap || working('tune', 'Menyesuaikan ke foto kamu', p); // foto panduan tidak pakai tulisan menunggu
  let g = p.gaya, dulu = p.tuned;
  const utuh = () => p.gaya === g && p.tuned === dulu; // tidak ada yang diganti atau diurungkan sementara menghitung. Kalau ada, hasilnya dibuang dan findSpots mengulang
  await facing;
  await clearWater(p);
  await used(p).face;
  await breathe();
  const ref = refOf(p), look = lookOf(p), old = p.tuned?.adj ?? bare(), rehat = () => breathe(8);
  try {
    if (!utuh() || ref && !ref.area) return;
    if (ingat(p)) return;
    const kini = keadaan(p), sun = p.sun;
    const { cube, free } = p.gaya, k = free && ref && !ref.mirip && Selera.power(sceneOf(p), Selera.nuance(ref));
    if (k) restyle({ strength: jadiPersen(p.gaya, k / 100) }, p);
    if (cube && free) restyle({ strength: 100 * Selera.gentle({ orig: p.src, photo: used(p), set: setting(p, true), base: { ...p.adj, ...baseOf(p) } }) }, p);
    g = p.gaya;
    const meja = { orig: p.src, photo: used(p), ref: p.gaya.strength ? ref : null, set: setting(p, true), spot: !!p.adj.spot, f: sceneOf(p) }, dasar = k => ({ ...p.adj, ...baseOf(p, ref, k), kurva: null });
    // Filter atau foto contoh yang dipilih diatur editornya (juri.js): kekuatannya kalau pengguna belum memilih sendiri, lalu terang dan kontrasnya
    const t = await RupaMind.gaya(p, meja, { ref, look, kuat: (k || !free) && kuat(p) }, dasar, rehat);
    if (!utuh()) return;
    if (t.kuat && p.gaya.free) restyle({ strength: jadiPersen(p.gaya, t.kuat) }, p);
    setel(p, t, old);
    const was = p.tuned?.vibe ?? {}, fresh = segar(p);
    g = p.gaya; p.tuned = dulu = { ...t, look, vibe: was };
    if (p === cur) { ui(); paint(); } // warnanya dulu, efeknya menyusul
    const now = await RupaMind.suasana(p, was, fresh);
    if (!now) return;
    p.tuned = { ...p.tuned, vibe: now };
    // Yang diubah pengguna di tengah hitungan bikin hasilnya campuran, jadi tidak disimpan
    if (keadaan(p).tetap === kini.tetap) rekam(p, kini, p.sun !== sun && p.sun);
  } catch (e) { console.error(e); if (utuh()) p.tuned = { adj: old, look, ids: [], bad: {}, vibe: p.tuned?.vibe }; }
  finally { digarap = null; working('tune', ''); if (p === cur) { ui(); paint(); } }
}
// Efek yang bisa dipilih sendiri, dengan patokan paling kuatnya. Takarannya tetap diukur di fotonya, tapi tidak pernah kurang dari 0,6 kali patokannya, karena memang diminta. Glow lewat baseOf
const PAKET = { haze: { sinar: 48, kabut: 16 }, blur: { buram: 46 }, glow: {}, gerak: { gerak: 46 } }, PILIHAN = Object.keys(PAKET);
for (const [id, ubah] of [['coloredit', { effects: 'auto' }], ['coloronly', { effects: false }], ['coloreffect', { effects: true }], ...PILIHAN.map(n => ['ef' + n, { effects: n }]), ['sesuai', { mirip: false }], ['mirip', { mirip: true }]]) $(id).onclick = () => {
  const [n] = Object.keys(ubah);
  if (cur.gaya[n] === ubah[n]) return;
  commit(); restyle('mirip' in ubah ? baru(ubah) : { ...ubah, patok: Object.fromEntries(Object.entries(cur.gaya.patok ?? {}).filter(([n]) => n !== 'glow' && !ALAMI.includes(n))) }); // memilih efek sendiri = patokan efeknya selesai
  cur.tuned &&= { ...cur.tuned, look: 0 }; // dihitung ulang dari awal
  if (ingat(cur)) paint();
  ui(); findSpots();
};
const readapt = (list = photos) => { for (const p of list) p.tuned &&= { ...p.tuned, look: undefined }; findSpots(); };
const touched = p => Object.keys(pushed(p)).length > 0 || Selera.KEYS.some(k => p.adj[k] !== p.tuned.adj[k]) || p.adj.glow && p.adj.glowstyle !== p.tuned.adj.glowstyle || Object.values(p.part).some(x => x.v || x.x) || !!p.gaya.ref && !p.gaya.free;
// Dipanggil setelah fotonya disimpan atau diberi jempol
function learn(p) {
  if (!p.tuned || stale(p) || p.gaya.cube) return; // hasil LUT bukan pelajaran buat foto tanpa LUT
  if (!touched(p) && p.tuned.ids.length) return Selera.trust(p.tuned.ids, 1.15);
  const values = Object.fromEntries((p.area?.list ?? []).filter(x => !p.part[x.id]?.off).map(x => [x.id, valueOf(p, x.id)]));
  try {
    Selera.remember(p.memo ??= crypto.randomUUID(), Selera.lesson({
      photo: used(p), ref: refOf(p), set: setting(p), base: { ...p.adj, ...baseOf(p) }, adj: p.adj, values, spot: !!p.adj.spot, own: Object.keys(p.part).filter(id => p.part[id].v && !p.part[id].off), strength: Math.round(100 * kuat(p)), heavy: pushed(p), f: sceneOf(p) }));
  } catch (e) { console.error(e); }
  tasteUi();
}
function tasteUi() {
  const n = Selera.count, u = cur?.tuned?.ids.length, { cube } = gaya();
  $('taste').checked = Selera.on;
  $('good').hidden = $('nope').hidden = !!cube;
  $('tastenote').textContent = cube ? 'Selama LUT kamu dipakai, editannya tidak diingat.' : !Selera.on ? 'Dimatikan. Editan kamu tetap diingat, tapi belum dipakai.'
    : u ? `Foto ini disesuaikan dari ${u} foto mirip yang pernah kamu simpan.`
    : n ? `Ingat ${n} foto. Dipakai begitu ada 3 yang mirip foto ini.` : 'Tiap foto yang kamu simpan jadi pelajaran. Yang diingat cuma angka, bukan fotonya.';
  $('forget').hidden = !n;
  if (!n || document.activeElement !== $('forget')) $('forget').textContent = 'Lupakan';
}
$('taste').onchange = e => { commit(); Selera.on = e.target.checked; readapt(); ui(); };
$('good').onclick = () => { if (!cur.tuned) return; learn(cur); toast('Diingat untuk foto yang mirip'); };
$('nope').onclick = () => {
  if (!cur.tuned?.ids.length) return toast('Geser yang kurang pas, nanti diingat waktu disimpan');
  commit();
  Selera.trust(cur.tuned.ids, 0.4);
  cur.tuned = { ...cur.tuned, look: undefined };
  findSpots();
  toast('Kebiasaan itu dikurangi. Geser yang kurang pas, nanti diingat waktu disimpan');
};
$('forget').onclick = () => {
  if ($('forget').textContent === 'Lupakan') { $('forget').textContent = 'Yakin, hapus semua'; return; }
  $('forget').blur();
  RupaMind.lupa(); toast('Semua ingatan dihapus'); readapt();
  ui();
};

function setPart(id, change) { cur.part = { ...cur.part, [id]: { ...cur.part[id], ...change } }; }
function look(id, ms = 1400) { // tandai areanya sebentar di foto
  clearTimeout(seenTimer);
  seen = id === 'latar' ? null : id; // yang ini kelihatan dari penutupnya
  if (id && !brush) seenTimer = setTimeout(() => { seen = null; paint(); }, ms);
  paint();
}
function reveal(box) { // yang terpilih digeser sampai kelihatan
  const on = box.querySelector('[aria-pressed=true]') ?? box.firstElementChild, x = on.offsetLeft - box.offsetLeft, left = box.scrollLeft;
  if (x < left || x + on.offsetWidth > left + box.clientWidth) box.scrollLeft = x - (box.clientWidth - on.offsetWidth) / 2;
}
const berbentuk = id => !!cur.part[id]?.bentuk, kosong = () => Spots.IDS.find(id => id.startsWith('kuas') && !has(cur, id)), namanya = id => Spots.BENTUK[cur.part[id]?.bentuk?.j] ?? Spots.KIND[id][0];
function pick(id) { brush = 0; tambah = false; spot = id; ui(); look(id); }
const told = v => [v[0] > 0.02 ? 'dicerahkan' : v[0] < -0.02 ? 'digelapkan' : '', v[1] > 0.1 ? 'dihangatkan' : v[1] < -0.1 ? 'didinginkan' : '', v[3] > 0.03 ? 'warnanya dikuatkan' : v[3] < -0.03 ? 'warnanya dikalemkan' : ''].filter(Boolean).join(', ');
function spotUi() {
  $('app').classList.toggle('paint', !!brush && !!cur.area);
  $('app').classList.toggle('pick', brush === MAGIC);
  $('app').classList.toggle('one', spot !== 'semua' && !$('spots').hidden);
  if ($('spots').hidden) return; // halamannya tertutup: setelan tiap bagian tidak perlu dihitung cuma untuk ditulis
  const ids = Spots.IDS.filter(id => has(cur, id)), all = spot === 'semua' || spot === 'latar', mask = !all && !!cur.part[spot]?.bentuk;
  const chip = (id, name, color) => {
    const b = btn(name, () => pick(id)), i = document.createElement('i');
    if (color) { i.style.background = color; b.prepend(i); }
    b.setAttribute('aria-pressed', id === spot && !tambah);
    b.classList.toggle('off', !!cur.part[id]?.off || !cur.adj.spot && !all);
    return b;
  };
  // Halaman Masking cuma berisi mask, halaman Select object cuma bagian fotonya
  const M = alat === 'mask', free = cur.area && kosong(), row = [...M ? [] : [chip('semua', 'Semua')], ...ids.filter(id => berbentuk(id) === M).map(id => chip(id, namanya(id), Spots.KIND[id][1]))];
  if (M) tambah = !mask || tambah && !!free;
  if (free && (!M || row.length)) { const b = btn(M ? '+ Tambah' : '+ Pilih benda', () => { if (M) { tambah = true; look(null); return ui(); } commit(); setPart(free, { v: [0, 0, 0, 0] }); cur.adj.spot = 1; spot = free; wield(MAGIC); }); if (M) b.setAttribute('aria-pressed', tambah); row.splice(M ? row.length : 1, 0, b); }
  const box = $('spotchips'), left = box.scrollLeft;
  box.replaceChildren(...row);
  box.scrollLeft = left;
  box.hidden = !row.length; if (row.length) reveal(box);
  $('jenismask').hidden = !M || !tambah;
  $('spotall').hidden = !all || M;
  $('spotone').hidden = all || M && tambah;
  $('spotauto').checked = !!cur.adj.spot;
  $('spotretry').hidden = !spotFail;
  if (all) {
    const say = cur.area && cur.adj.spot ? ids.filter(id => !cur.part[id]?.off).map(id => [Spots.KIND[id][0], told(valueOf(cur, id))]).filter(x => x[1]).map(x => x.join(' ')) : [];
    $('spotnote').textContent = spotFail || (!cur.area ? 'Mengenali bagian foto dulu, sebentar.' : !cur.adj.spot ? 'Dimatikan. Semua bagian diedit rata.' : say.length ? say.join('. ') + '.' : 'Semua bagian foto ini sudah pas.');
    return;
  }
  const mine = cur.part[spot] ?? {}, own = spot.startsWith('kuas');
  $('spotname').textContent = namanya(spot);
  $('brush').hidden = mask; $('masknya').hidden = !mask; $('app').classList.toggle('lembut', mask && mine.bentuk.j !== 'garis');
  if (mask) {
    const b = mine.bentuk;
    $('rentang').hidden = b.j !== 'terang'; $('lembut').value = b.lembut * (b.j === 'terang' ? 250 : 100); tulis('o-lembut', Math.round($('lembut').value));
    [...$('rentang').children].forEach((x, i) => x.setAttribute('aria-pressed', b.dari === RENTANG[i][1]));
    $('kena').querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', (b.kena ?? '') === KENA[i][1]));
    $('kena').hidden = !ids.includes('subjek'); $('balikmask').setAttribute('aria-pressed', !!b.balik);
  }
  $('spoton').checked = !mine.off && !!cur.adj.spot;
  $('brushmagic').setAttribute('aria-pressed', brush === MAGIC);
  $('brushadd').setAttribute('aria-pressed', brush === 1);
  $('brushcut').setAttribute('aria-pressed', brush === -1);
  $('brushsize').hidden = !brush || brush === MAGIC;
  $('magic').hidden = brush !== MAGIC;
  $('spotflip').hidden = !own || !mine.paint;
  $('magicnote').textContent = own && mine.paint ? 'Ketuk benda lain untuk menambah, ketuk lagi untuk mengeluarkan.' : 'Ketuk atau coret bendanya. Lingkari kalau cuma mau sebagian.';
  $('brushdone').hidden = !brush;
  $('spotreset').hidden = !!brush || !own && !mine.v && !mine.x && !mine.paint;
  $('spotreset').textContent = own ? 'Buang' : 'Kembali ke otomatis';
}

/* ---------- jernihkan air ---------- */
// p.plan = tebal kabut menurut jaraknya, letak bintiknya, dan warna airnya, dihitung sekali
async function clearWater(p) {
  if (!p.adj.water && !p.wet || !p.area || p.plan) return;
  working('water', 'Menjernihkan air', p);
  await breathe();
  try { p.plan = Water.read(p.src, p.area, await distance(p)); used(p); }
  catch (e) { console.error(e); p.adj.water = 0; toast(alasan(e), true); }
  working('water', '');
  if (p === cur) { ui(); paint(); }
}
// p.glare = silaunya foto keterangan (silau.js), null kalau tidak silau. Ikut slider Otomatis.
const wetNow = p => p.adj.water > 0 && !!p.plan, glareNow = p => !wetNow(p) && !!p.glare && p.adj.auto > 0;
const neat = (p, src, look) => wetNow(p) ? Water.clear(src, p.plan, p.adj.water / 100, look) : glareNow(p) ? Silau.fix(src, p.glare, p.adj.auto / 100) : src;
// Foto yang dipakai mesin warna: aslinya, atau yang airnya sudah dijernihkan atau silaunya sudah diredupkan (p.neat)
function used(p) {
  const deep = wetNow(p), calmed = glareNow(p);
  if (p.dari) p.patok = used(Object.assign(p.dari, { adj: p.adj, gaya: p.gaya })); // hasil Zoom tajam: yang diukur foto asalnya, dengan setelan foto ini
  if (!deep && !calmed) return p;
  const key = [deep ? p.adj.water : -p.adj.auto, calm(p), p.sharp ? [p.adj.jelas, p.sharp.key, crisp(p) === p.sharp] : 0, mulus(p), mulus(p) && [p.adj.lalat, p.adj.kerut], deep && p.gaya.ref?.look.h?.[4]].join();
  if (p.neat && (p.neat.key === key || editing)) return p.neat; // selagi digeser pakai yang lama, dihitung ulang begitu dilepas
  const src = neat(p, source(p), p.gaya.ref?.look), { patok, potong } = p, stats = patok?.stats ?? Engine.analyse(src), light = f => patok ? Potong.cahaya(potong, patok.light) : deep ? Water.light(stats, f) : Engine.autoLight(stats, f);
  const now = p.neat = { key, deep, calm: calmed, src, stats, light: light(), map: Engine.lightMap(src), area: { ...p.area, L: Spots.light(src, p.area.w, p.area.h) }, patok, potong };
  now.face = (patok ? Promise.resolve(patok.face).then(() => patok) : Scan.face(src)).then(f => { if (f) { now.light = light(f); if (p === cur && p.neat === now) { ui(); paint(); } } }).catch(() => {});
  return now;
}

/* ---------- hapus grain, perjelas & perbesar ---------- */
// Dikerjakan sekali per foto di ukuran penuh, hasilnya disimpan. Slider tinggal mencampur yang asli dengan hasilnya.
const mixed = (a, b, k, w = a.width, h = a.height) => {
  const c = Gpu.resized(a, w, h), x = c.getContext('2d');
  x.globalAlpha = k; x.drawImage(b, 0, 0, w, h);
  return c;
};
const BINTIK = 0.008; // di atas ini bintiknya kelihatan, jadi Hapus grain disarankan sesudah Perjelas
const calm = p => p.clean ? p.adj.noise : 0; // sekuat apa grain-nya sudah dihapus
const crisp = p => p.adj.wajah && p.sharp?.face?.src ? p.sharp.face : p.sharp; // foto yang sudah diperjelas, dengan atau tanpa wajah tebakan
async function quiet(p, bmp, n = calm(p)) { // foto ukuran penuh yang grain-nya sudah dihapus. null = grain-nya memang tidak dihapus
  if (!n) return null;
  const clean = await createImageBitmap(p.clean.blob), c = mixed(bmp, clean, n / 100, clean.width, clean.height);
  clean.close();
  return c;
}
// Tambalan Percantik dipasang paling akhir, di atas hasil hapus grain dan Perjelas, jadi dua itu tidak perlu diulang
const mulus = p => p.noda && (Noda.jumlah(p.noda, p.adj) || p.adj.kerut && Noda.keriput(p.noda)) ? p.adj.noda : 0;
// Gambar yang dipakai sekarang: asli, atau campuran sesuai slider
function source(p) {
  const n = calm(p), fine = crisp(p), j = fine ? p.adj.jelas : 0, m = mulus(p), t = terkupas(p), key = [n, j, p.sharp?.key, fine !== p.sharp, m, m && [p.adj.lalat, p.adj.kerut], t?.id].join();
  if (!n && !j && !m && !t) return p.src;
  if (p.mix?.key !== key) {
    let c = n ? mixed(p.src, p.clean.src, n / 100) : p.src;
    if (j) c = mixed(c, fine.src, j / 100, fine.src.width, fine.src.height);
    if (c === p.src && (m || t)) c = Gpu.resized(c, c.width, c.height);
    if (m) Noda.pasang(c, p.noda, p.adj);
    if (t) Latar.bersih(c, t);
    p.mix = { key, c };
  }
  return p.mix.c;
}
const fullSize = (w, h) => Math.min(1, Math.sqrt(16.7e6 / (w * h))); // 16,7 MP: batas kanvas yang aman di iPhone
let turn = Promise.resolve();
// Ditulis selagi kerja berat jalan dan dihapus begitu selesai atau halamannya ditutup sendiri. Kalau masih ada waktu dibuka lagi, berarti perangkatnya yang menutup, dan orangnya diberi tahu
// Bisa lebih dari satu sekaligus (menyimpan sambil memperjelas), jadi tiap tanda dicabut sendiri-sendiri lewat fungsi yang dikembalikan
const sedang = [], catat = () => { try { sedang.length ? sessionStorage.setItem('kerja', sedang.at(-1)) : sessionStorage.removeItem('kerja'); } catch {} };
const tanda = t => { sedang.push(t); catat(); return () => { sedang.splice(sedang.lastIndexOf(t), 1); catat(); }; };
addEventListener('pagehide', () => { try { sessionStorage.removeItem('kerja'); } catch {} });
addEventListener('pageshow', catat);
// Halamannya tidak ikut membesar waktu dicubit atau diketuk dua kali, cuma fotonya. Yang utama touch-action di index.html, ini untuk Safari yang tidak menurutinya
addEventListener('gesturestart', e => e.preventDefault());
// Antre satu-satu. run(step) mengembalikan { before, out }; berhenti sendiri kalau dimatikan di tengah jalan.
function heavy(p, k, text, run) {
  p.jobs ??= {};
  return p.jobs[k] ??= turn = turn.catch(() => {}).then(async () => {
    let bmp, lepas;
    try {
      working(k, `${text} 0%`); lepas = tanda(text);
      bmp = await createImageBitmap(p.blob);
      const got = await run(bmp, done => { working(k, `${text} ${Math.round(done * 100)}%`); return p.adj[k] > 0; });
      if (!got) return;
      const { out } = got, blob = await new Promise(ok => out.toBlob(ok, 'image/jpeg', 0.97));
      if (!blob) throw sesak();
      const done = { blob, w: out.width, h: out.height, real: got.real, peek: peekAt(p, got.before ?? bmp, out) };
      Gpu.drop(out, got.before);
      return await buka(done); // yang tampil dibuka dari berkasnya, supaya sama persis dengan waktu dibuka lagi dari ingatan
    } finally { bmp?.close(); working(k, ''); lepas?.(); delete p.jobs[k]; }
  });
}
const show = p => { if (p === cur) { ui(); paint(); } };
async function grain(p) {
  if (!p.adj.noise || p.clean) return;
  const k = fullSize(p.w, p.h);
  const done = await heavy(p, 'noise', 'Menghapus grain', async (bmp, step) => {
    const got = await Denoise.clean(bmp, Math.floor(p.w * k), Math.floor(p.h * k), step);
    if (got?.level < 0.006) toast('Foto ini hampir tidak ada grain-nya, jadi bedanya tipis');
    return got;
  });
  if (done) { p.clean = done; show(p); }
}
// Hasil Perjelas sebelumnya diingat satu, cuma berkas JPEG-nya (gambarnya dibuka lagi waktu dipakai, memorinya hampir tidak nambah). Jadi mematikan hapus grain lagi langsung tampil
const ringkas = d => d && { ...d, src: null, before: null, face: d.face && { ...d.face, src: null } };
async function buka(d) {
  if (!d?.blob) return d;
  const bmp = await createImageBitmap(d.blob), src = Engine.fit(bmp, 1600);
  bmp.close();
  return { ...d, src };
}
function ganti(p, baru) {
  const lama = p.sharp;
  p.lama = ringkas(lama); p.sharp = { ...baru, before: Gpu.resized(p.src, baru.src.width, baru.src.height) };
  show(p);
  Gpu.drop(lama?.src, lama?.before, lama?.face?.src);
}
// Dikerjakan dari foto yang grain-nya sudah dihapus, jadi diulang kalau jumlah hapus grain-nya berubah
async function sharpen(p) {
  while (p.adj.jelas && p.sharp?.key !== calm(p)) {
    if (p.adj.noise && !p.clean) await grain(p); // dinyalakan selagi Perjelas jalan: grain-nya dulu, jangan memperjelas dua kali
    const n = calm(p), ingat = p.lama;
    if (ingat?.key === n) {
      const got = await buka(ingat);
      got.face = await buka(ingat.face);
      if (calm(p) === n && p.lama === ingat) ganti(p, got);
      continue;
    }
    const done = await heavy(p, 'jelas', 'Memperjelas foto', async (bmp, step) => {
      const faces = (await Scan.face(p.src).catch(() => null))?.all ?? [], before = await quiet(p, bmp, n);
      p.bintik ??= Denoise.bintik(bmp);
      const got = await Jelas.sharpen(before ?? bmp, faces, t => step(t) && calm(p) === n && (!p.adj.noise || !!p.clean), p.induk ? 2 : 1);
      if (got?.logo) toast('Ini logo atau tulisan, jadi tepinya yang ditajamkan');
      else if (got?.same) toast('Detailnya terlalu sedikit untuk dipulihkan tanpa mengubah bentuknya, jadi fotonya cuma dibesarkan halus');
      else if (got?.lite) toast('Pemulih yang paling teliti kelamaan di perangkat ini, jadi dipakai yang ringan');
      else if (got?.plain) toast('Foto ini sudah tajam dan besar, jadi bedanya tipis');
      else if (got && p.induk) toast(`Zoom selesai, jadi ${got.out.width} × ${got.out.height} piksel`);
      return got && { ...got, before };
    });
    // Dinyalakan lagi (atau Pertajam wajah) selagi masih jalan: dua penunggu dapat hasil yang sama. Yang kedua jangan memasangnya lagi, nanti gambar yang baru dipasang ikut dibuang
    if (done && p.sharp?.blob !== done.blob) {
      ganti(p, { ...done, key: n });
      if (p === cur && !p.adj.noise && p.bintik > BINTIK) tip('grain');
    }
  }
}
// Terpisah dari Perjelas, supaya menyalakan dan mematikannya tidak mengulang semuanya. Wajahnya ditebak dari foto asli, bukan dari hasil Perjelas, karena itu yang paling mirip orangnya
async function faces(p) {
  while (p.adj.wajah && p.adj.jelas && p.sharp && !p.sharp.face) {
    const base = p.sharp;
    let told;
    const done = await heavy(p, 'wajah', 'Mempertajam wajah', async (bmp, step) => {
      const before = await quiet(p, bmp);
      try { told = await Wajah.fix(before ?? bmp, () => createImageBitmap(base.blob), t => step(t) && p.adj.jelas > 0 && p.sharp === base, p.tebakan); } finally { if (!told?.sharp) Gpu.drop(before); }
      return told?.sharp ? { out: told.out, before } : null;
    });
    if (told) { const { out, tebakan, ...note } = told; p.tebakan = tebakan; base.face = { ...done, ...note }; show(p); }
  }
}
async function cantik(p) {
  const n = Math.round(calm(p) / 34); // foto yang grain-nya sudah dihapus punya tambalan sendiri, supaya grain-nya tidak balik lewat tambalan
  if (!p.adj.noda || p.noda?.n === n) return;
  working('noda', 'Mencari jerawat dan bintik', p);
  try { await breathe(); p.noda = { ...await Noda.cari(n ? mixed(p.src, p.clean.src, calm(p) / 100) : p.src), n }; } finally { working('noda', '', p); }
  show(p);
}
function nodaNote(p) {
  if (!p.adj.noda || !p.noda) return '';
  if (!p.noda.wajah) return 'Tidak ada wajah yang cukup besar di foto ini.';
  const n = Noda.jumlah(p.noda, p.adj), { lalat, kerut } = p.adj;
  return (n ? `${n} ${lalat ? 'jerawat, bintik, dan tahi lalat dihapus.' : 'jerawat dan bintik dihapus. Tahi lalat tetap ada.'}` : 'Kulitnya sudah bersih, jadi tidak ada yang dihapus.') + (!kerut ? '' : Noda.keriput(p.noda) ? ' Keriputnya disamarkan.' : ' Tidak ada keriput yang kelihatan jelas.');
}
async function prepare(p) {
  await clearWater(p);
  if (hazy(p)) await sunlight(p);
  await figure(p);
  await kupas(p);
  for (const [k, job] of [['noise', grain], ['noda', cantik], ['jelas', sharpen], ['wajah', faces]]) {
    try { await job(p); } catch (e) { console.error(e); p.adj[k] = 0; toast(alasan(e), true); ui(); paint(); }
  }
}
// Potongan ukuran asli sebelum dan sesudah, karena bedanya tidak kelihatan di foto yang dikecilkan. Wajah dulu, kalau tidak ada bagian tengah.
function peekAt(p, before, after) {
  const W = after.width, H = after.height, w = Math.min(360, W), h = Math.min(240, H), f = p.light.face?.list[0];
  const at = (mid, len, cut) => -Math.round(Math.min(len - cut, Math.max(0, mid * len - cut / 2)));
  return [before, after].map(s => { const c = Gpu.canvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, at(f?.x ?? 0.5, W, w), at(f?.y ?? 0.5, H, h), W, H); return c; });
}
function showPeek() {
  const size = (w, h) => `${w} × ${h}`;
  for (const [k, got] of [['noise', cur.clean], ['jelas', crisp(cur)]]) {
    const v = got && cur.adj[k], box = $('peek-' + k);
    box.hidden = !v;
    if (v) box.replaceChildren(...[['Sebelum', got.peek[0], cur], ['Sesudah', mixed(...got.peek, v / 100), cur.sharp]].map(([t, c, o]) => { const f = document.createElement('figure'), s = document.createElement('figcaption'); s.textContent = t; if (k === 'jelas') s.append(Object.assign(document.createElement('span'), { textContent: size(o.w, o.h) })); f.append(c, s); return f; }));
  }
  const s = cur.adj.jelas && cur.sharp;
  $('grown').textContent = !s?.real ? '' : `Isi fotonya cuma setara ${size(...s.real)}, jadi wajah dan detail kecilnya tidak bisa kembali sejernih aslinya. Kalau ada file aslinya, pakai yang itu.`;
  $('nodanote').textContent = nodaNote(cur);
  for (const k of ['lalat', 'kerut']) { $(k + 'row').hidden = !cur.adj.noda; $(k).checked = !!cur.adj[k]; }
  $('facerow').hidden = $('facenote').hidden = !cur.adj.jelas;
  $('face').checked = !!cur.adj.wajah;
  $('facenote').textContent = faceNote(cur.adj.wajah, cur.sharp?.face);
}
function faceNote(on, f) {
  if (!on) return 'AI menebak detail wajah yang hilang, lalu warnanya dikunci ke foto kamu. Pertama kali dipakai, unduh 68 MB dulu.';
  if (!f) return '';
  if (!f.found) return 'Tidak ada wajah yang ketemu di foto ini.';
  const small = f.small ? `${f.small} wajah dilewati karena terlalu kecil, nanti malah jadi orang lain.` : '';
  if (!f.sharp) return small || 'Wajahnya sudah jelas, jadi tidak diubah.';
  return `${f.sharp} wajah ditajamkan. ${small}${f.guess ? ' Di file ini wajahnya kecil sekali, jadi sebagian besar tebakan dan bisa tidak persis mirip.' : ''}`;
}

/* ---------- tampilan ---------- */
// Empat kelompok saja, di HP dan laptop. Kurva, Color mixer, dan Color Grading punya halaman sendiri di dalamnya, supaya yang biasa dipakai tidak berdesakan
const GROUPS = { Cahaya: ['lembut', 'auto', 'exposure', 'brilliance', 'highlights', 'shadows', 'contrast', 'brightness', 'black', 'white', 'kurva'], Warna: ['saturation', 'vibrance', 'warmth', 'tint', 'pipet', 'campur', 'grading'], Detail: ['jelas', 'noise', 'noda', 'texture', 'definition', 'dehaze'], Efek: ['sinar', 'kabut', 'glow', 'aura', 'butiran', 'buram', 'gerak', 'vignette', 'gradasi', 'water'] };
const DALAM = { kurva: 'Kurva', campur: 'Color mixer', grading: 'Color Grading' }, SEMUA = Object.values(GROUPS).flat(), NAMANYA = { lembut: 'Feather', ...DALAM, ...Object.fromEntries(ADJ) };
let kelompok = 'Cahaya'; const terakhir = {}; // geseran yang terakhir dibuka di tiap kelompok (HP)
$('chips').innerHTML = SEMUA.filter(k => k !== 'pipet').map(k => `<button data-k="${k}" id="c-${k}">${icon(k)}${NAMANYA[k]}</button>`).join('');
// Di laptop semua geseran satu kelompok tampil sekaligus, di HP satu per satu lewat ikonnya
function group(name) {
  if (menunjuk) pipet(false);
  if (kelompok !== name || DALAM[active]) active = [terakhir[name], { Cahaya: 'exposure', Efek: cur?.wet && 'water' }[name], ...GROUPS[name]].find(k => k && (!sebagian() || BISA.includes(k)));
  kelompok = name;
  if (cur) { ui(); $('chips').scrollLeft = 0; reveal($('chips')); }
}
function kelompokUi(buka) { // buka = geseran yang tampil di HP
  for (const g in GROUPS) if (GROUPS[g].includes(buka)) kelompok = g;
  const dalam = DALAM[buka]; if (!dalam) terakhir[kelompok] = buka;
  for (const b of $('groups').children) b.setAttribute('aria-pressed', b.textContent === kelompok);
  for (const r of [...$('chips').children, ...$('rows').children]) r.classList.toggle('here', GROUPS[kelompok].includes(r.dataset.k));
  $('app').classList.toggle('dalam', !!dalam && ['adjust', 'spots', 'mask'].includes(alat)); $('namaalat').textContent = dalam ?? NAMA[alat] ?? ''; $('dalambalik').setAttribute('aria-label', `Kembali ke ${kelompok}`);
}
$('dalambalik').onclick = () => { active = terakhir[kelompok] ?? GROUPS[kelompok][1]; ui(); reveal($('chips')); };
// Kotak angka di sebelah geseran. Isinya masuk lewat geserannya, jadi batasnya, urungkan, dan hitungannya ikut yang sudah ada.
// Yang bisa minus tidak pakai papan angka saja: di iPhone papan itu tidak punya tanda minus
const kotak = (id, r, nama, lo = 0, hi = 100) => `<input type="number" class="ketik" id="${id}" data-r="${r}" min="${lo}" max="${hi}"${lo < 0 ? '' : ' inputmode="numeric"'} aria-label="Angka ${nama}">`;
const tulis = (id, v) => { if ($(id) !== document.activeElement) $(id).value = v; }; // yang sedang diketik tidak ditimpa
const GLOWS = [['bloom', 'Bloom'], ['streak', 'Streak'], ['analog', 'Analog']], BUTIR = [['halus', 'Halus'], ['sedang', 'Sedang'], ['kasar', 'Kasar']], AURA = [['putih', 'Putih'], ['emas', 'Emas'], ['pink', 'Pink'], ['biru', 'Biru'], ['hijau', 'Hijau']];
const BEDANYA = { jelas: 'Untuk foto yang buram atau kecil', noise: 'Untuk foto yang berbintik, detailnya tetap', buram: 'Latarnya tidak fokus, seperti mode potret', gerak: 'Latarnya tersapu ke satu arah, seperti bergerak', aura: 'Seluruh badannya menyala jadi cahaya' }; // yang gampang tertukar ditulis bedanya
const tombolKeep = t => `<button class="keep">Pilih yang ${t}</button>`, deretTombol = (id, label, isi) => `<div id="${id}" role="group" aria-label="${label}">${isi.map(([g, t]) => `<button data-g="${g}">${t}</button>`).join('')}</div>`, blokRinci = (k, isi) => `<div class="amount" id="a-${k}">${isi}</div>`, barisSakelar = (id, nama, baris = id + 'row') => `<label class="switch" id="${baris}"><span>${nama}</span><input type="checkbox" role="switch" id="${id}"></label>`;
const RINCIAN = { // yang menempel di bawah geserannya. Yang di dalam blokRinci() baru muncul begitu nilainya lewat 0
  glow: deretTombol('glows', 'Gaya glow', GLOWS), butiran: deretTombol('butirs', 'Ukuran butiran', BUTIR),
  gerak: blokRinci('gerak', `<label for="r-arah">Arah (°)</label>${kotak('o-arah', 'r-arah', 'Arah', -90, 90)}<input type="range" id="r-arah" min="-90" max="90">${tombolKeep('tetap tajam')}`),
  buram: blokRinci('buram', tombolKeep('tetap tajam')), aura: blokRinci('aura', deretTombol('auras', 'Warna cahaya', AURA) + tombolKeep('menyala')),
  noise: '<div class="peek" id="peek-noise"></div>',
  jelas: `<div class="peek" id="peek-jelas"></div><p id="grown"></p>${barisSakelar('face', 'Pertajam wajah (tebakan AI)', 'facerow')}<p id="facenote"></p>`,
  noda: `${barisSakelar('lalat', 'Hapus tahi lalat')}${barisSakelar('kerut', 'Samarkan keriput')}<p id="nodanote" role="status"></p>`,
};
const RINCI = ['glow', 'aura', 'butiran', 'buram', 'gerak']; let dibuka; // di laptop pendek cuma rincian efek yang terakhir digeser yang kelihatan, supaya halamannya tidak perlu digeser
$('rows').innerHTML = ADJ.map(([k, n, lo = -100, hi = 100]) => `<div class="row" data-k="${k}"><label for="r-${k}"${BEDANYA[k] ? ` title="${BEDANYA[k]}"` : ''}>${n}</label><div class="val">${kotak(`o-${k}`, `r-${k}`, n, lo, hi)}<button id="x-${k}" data-x="${k}" aria-label="Reset ${n}">${icon('reset')}</button></div><input type="range" id="r-${k}" min="${lo}" max="${hi}" style="--zero:${k === 'auto' ? 1 : lo ? 0.5 : 0}">${BEDANYA[k] ? `<small class="bedanya">${BEDANYA[k]}</small>` : ''}${RINCIAN[k] ?? ''}</div>`).join('');

$('rows').append(...SEMUA.map(k => $(k + 'row') ?? $('r-' + k).closest('.row')), ...Object.keys(DALAM).map(k => { const b = btn('', () => { active = k; ui(); }, 'masuk'); b.id = 'm-' + k; b.dataset.k = k; b.innerHTML = `${icon(k)}<span>${DALAM[k]}</span><i></i>`; return b; })); // Feather cuma ada untuk mask berbentuk (kelas .lembut)
for (const e of [...$('chips').children, ...$('rows').children]) e.classList.toggle('luar', e.dataset.k !== 'lembut' && !BISA.includes(e.dataset.k)); // tidak ada di Per bagian

const home = k => sebagian() && BISA.includes(k) ? SV.includes(k) && cur.area ? Math.round(sendiri(cur, spot)[SV.indexOf(k)] * 100) : DEF[k] : cur.tuned?.adj[k] ?? chose(cur)[k] ?? DEF[k]; // tempat balik tiap slider: usulan web untuk foto ini
function values() {
  if (!cur) return;
  for (const [k] of ADJ) {
    const v = nilai(k), r = $('r-' + k);
    r.value = v;
    tulis('o-' + k, v);
    $('x-' + k).style.visibility = v === home(k) ? 'hidden' : '';
    const rincian = $('a-' + k); if (rincian) rincian.hidden = !v;
    $('c-' + k).classList.toggle('set', v !== home(k));
  }
  for (const [k, v] of [['kurva', nilai('kurva') !== asal()], ['campur', cur.adj.campur], ['grading', cur.adj.grading]]) for (const b of [$('c-' + k), $('m-' + k)]) b.classList.toggle('set', !!v);
  kurvaUi();
  campurUi();
  gradingUi();
  $('r-arah').value = cur.adj.arah; tulis('o-arah', cur.adj.arah);
  if (!cur.adj[dibuka]) dibuka = RINCI.find(k => cur.adj[k]);
  for (const k of RINCI) $('r-' + k).closest('.row').classList.toggle('buka', k === dibuka);
  $('glows').classList.toggle('off', !cur.adj.glow); // di laptop gayanya baru muncul kalau glow-nya dipakai
  $('butirs').classList.toggle('off', !cur.adj.butiran);
  for (const [id, k] of [['glows', 'glowstyle'], ['butirs', 'butir'], ['auras', 'auraw']]) for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.g === cur.adj[k]);
  spotUi();
  latarUi();
  tasteUi();
  showPeek();
  sunSpot();
  $('strength').value = cur.gaya.strength; tulis('o-strength', cur.gaya.strength);
  $('skin').checked = cur.gaya.skin;
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
}
// Versi yang dicoba juri sebelum memilih. Disembunyikan di laptop yang layarnya pendek
const tried = p => p.pick ? ` Dicoba ${p.pick.tried} versi dulu, yang paling pas ${p.wet ? `airnya ${p.pick.water}` : `otomatisnya ${p.pick.auto}`}.` : '';
const SEBUT = { sinar: 'haze', kabut: 'kabut', buram: 'blur latar', gerak: 'gerak', glow: 'glow' };
// Yang diputuskan editornya untuk foto ini, dalam satu kalimat
function editNote(p) {
  const { ref, effects, strength, free, mirip } = p.gaya, t = p.tuned, efek = effects ? effectNote(p) : '';
  if (mirip && ref && !ref.filter) return [efek ? 'Kebanyakan? Turunkan Kekuatan.' : 'Disamakan dengan contohnya. Kebanyakan? Turunkan Kekuatan.', efek].filter(Boolean).join(' ');
  if (!ref || finding || stale(p) || !t.geser) return efek;
  const kata = (n, naik, turun, d = t.adj[n]) => d >= 4 ? naik : d <= -4 ? turun : '', isi = [free && kuat(p) < 0.99 && `kekuatan ${strength}`, kata('exposure', 'dicerahkan', 'diredupkan'), kata('contrast', 'kontrasnya naik', 'kontrasnya turun'), kata('shadows', 'bayangan dibuka', 'bayangan dipadatkan'), kata('highlights', '', 'yang silau diredam'), t.adj.kurva && cur.adj.kurva === t.adj.kurva && 'kurvanya disesuaikan'].filter(Boolean).slice(0, 4);
  return [ref.filter && efek, isi.length ? `Diatur otomatis: ${isi.join(', ')}.` : ref.filter ? 'Filternya sudah pas di foto ini.' : 'Terang dan warnanya sudah pas di foto ini.', !ref.filter && efek, effects === 'auto' && p.saran?.length ? `Cocok juga: ${p.saran.map(n => SEBUT[n]).join(' dan ')}.` : ''].filter(Boolean).join(' ');
}
// Efek yang sedang terpasang dan kekuatannya, ditulis di bawah barisnya
function effectNote(p) {
  const { ref, effects } = p.gaya, own = p.tuned?.vibe ?? {}, on = p.adj;
  if (finding || stale(p)) return '';
  const ada = n => own[n] && on[n], asal = !p.sun ? '' : p.area && RupaMind.celah(p) ? 'jendela atau celah terang' : p.sun.sure > 0.3 || p.sun.geser ? 'arah matahari' : 'pinggir foto';
  if (effects === 'haze') return ada('sinar') ? `Haze ${on.sinar}: cahaya berkabut dari ${asal}.` : '';
  if (effects === 'blur') return ada('buram') ? `Blur ${on.buram}: latarnya kabur, yang utama tetap tajam.` : '';
  if (effects === 'glow') return on.glow ? `Glow ${on.glow}: bagian yang terang berpendar.` : '';
  if (effects === 'gerak') return ada('gerak') ? `Gerak ${on.gerak}: latarnya tersapu, yang utama tetap tajam.` : '';
  if (!ref) return '';
  if (ref.filter) {
    if (!effects) return 'Efek dimatikan.';
    const isi = ['sinar', 'kabut', 'buram', 'glow'].filter(n => n === 'glow' ? ref.efek?.glow && on.glow : ada(n)).map(n => `${SEBUT[n]} ${on[n]}${n === 'sinar' ? ` dari ${asal}` : ''}`);
    return isi.length ? `Efek otomatis sudah termasuk: ${isi.join(', ')}.` : 'Tidak ada efek yang pas di foto ini.';
  }
  const { air } = ref;
  if (!air || effects === 'auto' && !Object.values(own).some(Boolean)) return '';
  const same = [own.kabut && on.kabut && (air.gumpal > 0.5 ? 'debu' : 'kabut'), own.sinar && on.sinar && 'cahaya matahari', air.glow && on.glow && 'glow', air.vignette && on.vignette > 0 && 'pinggir gelap', air.nada > 0.5 && 'satu nada warna'].filter(Boolean);
  return same.length ? `Ikut ditiru: ${same.join(', ')}. Bisa diatur di Atur.` : 'Contoh ini tidak punya efek yang menonjol, jadi warnanya saja.';
}
function facts(p) {
  if (used(p).deep) return p.plan.dirt > 0.5 ? 'Foto di dalam air, kabut dan bintiknya sudah dibersihkan.' : 'Foto di dalam air, airnya dibirukan dan warna aslinya dikembalikan.';
  const k = p.light.k;
  if (used(p).calm) return `Ada bagian yang keterangan, sudah diredupkan${p.glare.burn > 0.3 ? ' dan warna kulitnya dikembalikan' : ''}. Yang sudah putih total detailnya tidak bisa kembali.`;
  if (k > 1.5) return p.light.face ? 'Wajah di foto ini kegelapan, sudah dicerahkan.' : 'Foto ini kegelapan, sudah dicerahkan.';
  return 'Cahaya foto ini sudah pas, terangnya dijaga.';
}
function ui() {
  const on = !!cur, { ref, cube, strength, free, effects } = gaya();
  if (tips && (!on || !cur.adj.jelas || cur.adj[tips === 'face' ? 'wajah' : 'noise'])) tip(''); // sudah diikuti, atau Perjelasnya dimatikan
  $('start').hidden = on;
  $('resume').hidden = !kept;
  for (const id of ['stage', 'panel', 'tools', 'back', 'reel']) $(id).hidden = !on;
  if (!on) tahu(false);
  if (kaca.z > 1 && kaca.foto !== cur) place(); // ganti foto: zoomnya balik semula
  welcome();
  savedRow();
  working('area', !finding || !on ? '' : !cur.area ? 'Mengenali bagian foto' : ref && !ref.area ? 'Mengenali bagian foto contoh' : '');
  if (!on) return;
  if (!$('spots').hidden && berbentuk(spot) !== (alat === 'mask')) spot = alat === 'mask' && Spots.IDS.find(berbentuk) || 'semua';
  $('strip').replaceChildren(...photos.map((p, i) => {
    const b = document.createElement('button'), m = new Image();
    b.setAttribute('aria-label', `Foto ${i + 1}`);
    b.setAttribute('aria-current', p === cur);
    m.src = p.thumb; m.alt = '';
    b.append(m); b.onclick = () => select(p);
    const f = document.createElement('div'); f.className = 'foto'; f.append(b);
    if (photos.length > 1) f.append(Object.assign(document.createElement('button'), { className: 'silang', innerHTML: icon('close'), ariaLabel: `Keluarkan foto ${i + 1}`, onclick: () => keluarkan(p) }));
    return f;
  }), ...Array.from({ length: opening }, () => { const b = document.createElement('span'); b.setAttribute('aria-busy', true); return b; }), Object.assign(document.createElement('button'), { innerHTML: icon('plus'), ariaLabel: 'Tambah foto', onclick: () => $('filepic').click() }));
  working(); // foto yang masih menunggu giliran ditandai
  $('saveall').hidden = photos.length < 2;
  $('all').hidden = photos.length < 2 || $('look').hidden && $('adjust').hidden && $('crop').hidden && $('latar').hidden && ($('teks').hidden || !cur.teks); // yang disalin cuma filter, setelan Manual, rasio potongannya, atau tulisannya
  $('refimg').hidden = !ref?.thumb;
  $('tones').hidden = !ref?.tones;
  $('strengthrow').hidden = !ref && !cube; $('skinrow').hidden = !ref;
  $('bintang').hidden = !ref?.filter; $('bintang').setAttribute('aria-pressed', favorit.has(ref?.filter));
  $('ubah').hidden = !!cur.wet && !ref; // di bawah air isinya cuma Jaga warna kulit
  if ($('ubah').hidden) laci(false);
  $('efek').hidden = !!cur.wet; // di bawah air cahayanya diatur Cahaya laut
  const auto = !!ref, contoh = !!ref && !ref.filter;
  $('cara').hidden = !contoh; $('sesuai').setAttribute('aria-pressed', !gaya().mirip); $('mirip').setAttribute('aria-pressed', !!gaya().mirip);
  $('coloreffect').hidden = !contoh;
  $('copynote').textContent = editNote(cur);
  if (effects === 'auto' && cur.saran?.length && !stale(cur) && !punya() && !memasang) $('copynote').append(' ', Object.assign(document.createElement('button'), { id: 'pasang', textContent: 'Pasang efeknya (unduh 14 MB sekali)', onclick: () => pasang(cur) }));
  for (const [id, on] of [['coloredit', effects === 'auto'], ['coloronly', !effects], ['coloreffect', effects === true], ...PILIHAN.map(n => ['ef' + n, effects === n])]) $(id).setAttribute('aria-pressed', on);
  const tiru = !!ref && !ref.filter; $('refpick').classList.toggle('on', tiru); if (tiru !== !!$('reflabel').firstElementChild) { $('reflabel').textContent = tiru ? 'Ganti' : 'Pakai foto contoh'; if (tiru) $('reflabel').append(Object.assign(document.createElement('span'), { textContent: ' contoh' })); }
  if (ref?.thumb) $('refimg').src = $('contohimg').src = ref.thumb;
  $('contoh').hidden = !tiru || !ref.thumb;
  if (ref?.tones) $('tones').replaceChildren(...swatch(ref.tones));
  const md = ref?.look.mood, b = document.createElement('b'), more = Object.assign(document.createElement('span'), { className: 'more', textContent: cur.adj.auto > 20 ? tried(cur) : '' });
  if (md) { b.textContent = (ref.filter ? ref.name : md.n) + '. '; b.style.color = 'var(--ink)'; b.title = md.d; }
  if (cube) { b.textContent = cube.name + '. '; b.style.color = 'var(--ink)'; }
  // Filter yang diatur editornya sudah dijelaskan di #copynote, jadi di sini cukup namanya
  if (auto && !cur.wet && !ref.look.mood.bw) { b.textContent = b.textContent.slice(0, -2); $('note').replaceChildren(b); }
  else $('note').replaceChildren(b, (cube && free && strength < 100 && !stale(cur) ? `Kalau penuh, LUT ini merusak foto kamu, jadi dimulai dari ${strength}. ` : '') + (!rapih(cur) ? 'Foto kamu masih asli.' : cur.adj.auto > 20 || cur.wet ? facts(cur) : cur.pick?.auto === cur.adj.auto ? 'Cahaya foto ini sudah pas, jadi tidak diubah.' : 'Koreksi cahaya otomatis dimatikan.'), more, (ref || cube ? '' : ' Pilih filter, efek yang pas ikut otomatis.'));
  $('c-sinar').lastChild.textContent = document.querySelector('[for=r-sinar]').textContent = cur.wet ? 'Cahaya laut' : 'Matahari';
  $('c-kabut').hidden = $('r-kabut').closest('.row').hidden = !!cur.wet;
  const rumah = $(sebagian() ? 'dials' : 'adjust'), pindah = $('rows').parentNode !== rumah, buka = active === 'lembut' ? sebagian() && $('app').classList.contains('lembut') ? active : 'exposure' : sebagian() && !BISA.includes(active) ? 'exposure' : active;
  if (pindah) { rumah.append($('groups'), $('chips'), $('rows')); }
  for (const k of ['kurva', 'campur', 'grading', 'lembut']) $('c-' + k).setAttribute('aria-pressed', buka === k);
  $('lembutrow').classList.toggle('on', buka === 'lembut');
  for (const k of ['campur', 'grading']) $(k + 'row').classList.toggle('on', buka === k); $('kurvarow').classList.toggle('on', buka === 'kurva'); $('pipetrow').classList.toggle('on', buka === 'warmth' || buka === 'tint');
  for (const [k] of ADJ) {
    $('c-' + k).setAttribute('aria-pressed', k === buka);
    $('r-' + k).closest('.row').classList.toggle('on', k === buka);
  }
  kelompokUi(buka);
  if (pindah) reveal($('chips'));
  filterRow();
  values();
  cropUi();
  if (!$('pintar').hidden) halamanPintar?.tampil();
  tulisan.tampil();
}
// Bulatan matahari di atas foto, bisa digeser. Kalau mataharinya di luar foto, bulatannya di tepi.
function sunSpot() {
  topeng();
  const on = !!cur && !!cur.sun && cur.adj.sinar > 0 && belah === null && !brush && !!($('r-sinar').offsetParent || !$('pintar').hidden && cur.pintar?.langkah.some(l => l.on && l.adj?.sinar)); // hanya selama pengaturan cahayanya terlihat, supaya tidak menutupi foto
  $('sun').hidden = !on;
  if (!on) return;
  requestAnimationFrame(() => { if (!cur?.sun) return; const v = lay(), f = inView(), at = (x, a, n, lo, size) => a + Math.min(lo + size, Math.max(lo, x)) * n + 'px'; Object.assign($('sun').style, { left: at(cur.sun.x, v.x, v.w, f.x, f.w), top: at(cur.sun.y, v.y, v.h, f.y, f.h) }); });
}
function moveSun(x, y) { cur.sun = { x, y, sure: 1, side: cur.sun?.side, geser: true }; sunSpot(); paint(true); }
const swatch = t => t.map(c => { const i = document.createElement('i'); i.style.background = c; return i; });
// Lima warna rata-rata foto contoh, dari gelap ke terang.
function tones(p) {
  const c = Engine.fit(p.src, 64), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, px = [];
  for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
  px.sort((a, b) => a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11 - b[0] * 0.3 - b[1] * 0.59 - b[2] * 0.11);
  return Array.from({ length: 5 }, (_, i) => {
    const s = px.slice(px.length * i / 5 | 0, px.length * (i + 1) / 5 | 0), m = [0, 1, 2].map(j => Math.round(s.reduce((t, x) => t + x[j], 0) / Math.max(1, s.length)));
    return `rgb(${m})`;
  });
}

// Gambar kotak "Tanpa filter": lingkaran dicoret, abu-abu supaya tidak berebut perhatian dengan fotonya
const LARANG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="#c9c9c9" stroke-width="3.5"><circle cx="32" cy="32" r="14"/><path d="M22.100 22.100l19.800 19.800"/></svg>');
function btn(text, fn, cls = '') { return Object.assign(document.createElement('button'), { textContent: text, onclick: fn, className: cls }); }

/* ---------- campur warna ---------- */
// Delapan warna, urutannya sama dengan `T` di engine.js. Angka terakhir = sudut tengahnya
const WARNA8 = [['Merah', '#e5484d', 0.44], ['Jingga', '#f2883a', 0.98], ['Kuning', '#f0cf3c', 1.78], ['Hijau', '#4caf50', 2.45], ['Toska', '#2bbfb3', 3.4], ['Biru', '#3f83f0', 4.5], ['Ungu', '#8a63e8', 5.2], ['Pink', '#e05fb0', 5.95]];
let warna = null; // yang sedang diatur. null = ikut warna yang paling banyak di fotonya
const terdekat = (a, b) => { const s = Math.atan2(b, a), k = WARNA8.map(x => Math.cos(s - x[2])); return k.indexOf(Math.max(...k)); };
// Seberapa banyak tiap warna di foto ini. Yang tidak ada redup, supaya orangnya tidak menggeser sesuatu yang tidak berubah
function isiWarna(p) {
  if (!p.area) return null;
  if (p.warnanya?.area === p.area) return p.warnanya.n;
  const [, A, B] = p.area.ch, n = new Float32Array(8);
  for (let i = 0; i < A.length; i++) if (hypot(A[i], B[i]) > 0.025) n[terdekat(A[i], B[i])] += 1 / A.length;
  p.warnanya = { area: p.area, n };
  return n;
}
function campurUi() {
  if (!cur || active !== 'campur') return; // menghitung isi warnanya 0,1 detik, jadi cuma kalau halamannya dibuka
  const c = cur.adj.campur, n = isiWarna(cur), i = warna ?? (n ? n.indexOf(Math.max(...n)) : 0);
  [...$('warna8').children].forEach((b, k) => { b.setAttribute('aria-pressed', k === i); b.classList.toggle('set', !!c?.slice(k * 3, k * 3 + 3).some(Boolean)); b.classList.toggle('jarang', !!n && n[k] < 0.004); });
  $('namawarna').textContent = WARNA8[i][0] + (n && n[i] < 0.004 ? ', hampir tidak ada di foto ini' : '');
  $('campurbalik').hidden = !c;
  ['rona', 'pekat', 'cerah'].forEach((k, j) => { const r = $('r-' + k), kiri = WARNA8[(i + 7) % 8][1], kanan = WARNA8[(i + 1) % 8][1], ini = WARNA8[i][1]; r.value = c?.[i * 3 + j] ?? 0; tulis('o-' + k, +r.value); r.style.setProperty('--jalur', j === 0 ? `linear-gradient(90deg,${kiri},${ini},${kanan})` : j === 1 ? `linear-gradient(90deg,#8a8a8a,${ini})` : `linear-gradient(90deg,#141414,${ini},#fff)`); });
}
$('warna8').replaceChildren(...WARNA8.map(([n, h], i) => { const b = btn('', () => { warna = i; campurUi(); }); b.style.setProperty('--w', h); b.setAttribute('aria-label', n); return b; }));
['rona', 'pekat', 'cerah'].forEach((k, j) => slide($('r-' + k), v => {
  const n = isiWarna(cur), i = warna ??= n ? n.indexOf(Math.max(...n)) : 0, c = cur.adj.campur?.slice() ?? Array(24).fill(0);
  c[i * 3 + j] = v; cur.adj.campur = c.some(Boolean) ? c : null;
}));
for (const k of ['campur', 'grading']) $(k + 'balik').onclick = () => { commit(); cur.adj[k] = null; ui(); paint(); };

/* ---------- Color Grading ---------- */
// Hue-nya sudut yang sama dengan WARNA8, jadi warna di roda dan di fotonya cocok. Merah di kanan, berputar ke kiri seperti di Lightroom
let zona = 0;
const gradingnya = () => cur.adj.grading?.slice() ?? Array(9).fill(0), RODA = ['hue', 'sat', 'lum'];
function gradingUi() {
  const c = gradingnya(), isi = c.slice(zona * 3);
  $('gradingbalik').hidden = !cur.adj.grading || active !== 'grading';
  [...$('zona').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === zona); b.firstChild.style.background = `oklch(.7 ${c[i * 3 + 1] * 0.0016} ${c[i * 3]})`; });
  [...$('roda').children].forEach((t, i) => { const a = c[i * 3] * Math.PI / 180, s = c[i * 3 + 1] / 2; t.className = i === zona ? 'ini' : ''; t.hidden = i !== zona && !s; Object.assign(t.style, { left: `${50 + Math.cos(a) * s}%`, top: `${50 - Math.sin(a) * s}%` }); }); // tiga bagiannya kelihatan sekaligus, yang sedang diatur paling besar
  RODA.forEach((k, i) => { $('r-' + k).value = isi[i]; tulis('o-' + k, isi[i]); });
}
const gradingkan = isi => { const c = gradingnya(); for (const i in isi) c[zona * 3 + +i] = isi[i]; cur.adj.grading = c.some(Boolean) ? c : null; gradingUi(); };
$('zona').replaceChildren(...['Bayangan', 'Midtone', 'Highlight'].map((n, i) => { const b = btn(n, () => { zona = i; gradingUi(); }); b.prepend(document.createElement('i')); return b; }));
$('roda').style.background = `radial-gradient(closest-side,#5c5c5c,#5c5c5c00 92%),conic-gradient(from 90deg,${[...WARNA8, ['', WARNA8[0][1], 0.44 + 2 * Math.PI], ['', WARNA8[7][1], 5.95 - 2 * Math.PI]].map(([, h, s]) => [360 - s * 180 / Math.PI, h]).sort((a, b) => a[0] - b[0]).map(([s, h]) => `${h} ${s}deg`)})`;
RODA.forEach((k, i) => slide($('r-' + k), v => gradingkan({ [i]: v })));
const putar = e => {
  const r = $('roda').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, s = Math.min(100, Math.round(hypot(x, y) * 100));
  gradingkan([Math.round(Math.atan2(y, x) * 180 / Math.PI + 360) % 360, s < 5 ? 0 : s]); paint(true); // di tengah persis = tanpa warna
};
$('roda').onpointerdown = e => { if (!e.isPrimary || e.button) return; commit(); $('roda').setPointerCapture(e.pointerId); putar(e); };
$('roda').onpointermove = e => { if ($('roda').hasPointerCapture(e.pointerId)) putar(e); };
$('roda').onlostpointercapture = () => { paint(); ui(); };

/* ---------- mask berbentuk ---------- */
const bentuknya = () => sebagian() ? cur?.part[spot]?.bentuk : null;
let tambah = false, diseret = null; // tambah = lagi memilih jenis mask yang baru
// Lingkaran baru jatuh di subjeknya kalau ada, garis dari atas foto: paling sering dipakai untuk langit
function mula(j, p = cur) {
  const m = p.area.list.find(x => x.id === 'subjek')?.mask, { w, h } = p.area, k = [w, 0, h, 0];
  if (j === 'terang') return { j, dari: 0.72, sampai: 1, lembut: 0.12 };
  if (j === 'garis') return { j, x: 0.5, y: 0.35, rx: 0.16, putar: Math.PI / 2 };
  m?.forEach((v, i) => { if (v > 150) { const x = i % w, y = i / w | 0; k[0] = Math.min(k[0], x); k[1] = Math.max(k[1], x); k[2] = Math.min(k[2], y); k[3] = Math.max(k[3], y); } });
  const S = Math.max(w, h), ada = k[1] > k[0] && k[3] > k[2], batas = v => Math.min(0.42, Math.max(0.12, v));
  return { j, x: ada ? (k[0] + k[1]) / 2 / w : 0.5, y: ada ? (k[2] + k[3]) / 2 / h : 0.5, rx: ada ? batas((k[1] - k[0]) * 0.62 / S) : 0.25, ry: ada ? batas((k[3] - k[2]) * 0.62 / S) : 0.25, putar: 0, lembut: 0.6 };
}
function bentukkan(ganti) {
  const bentuk = { ...cur.part[spot]?.bentuk, ...ganti };
  setPart(spot, { bentuk, paint: Spots.cetak(cur.area, bentuk) });
  cur.adj.spot = 1; topeng();
}
// Pegangannya: tengah = pindah, samping = besar dan putaran, bawah = gepengnya
function topeng() {
  const b = bentuknya(), on = !!b && b.j !== 'terang' && belah === null && !brush && !cropping();
  $('topeng').hidden = !on;
  if (on) requestAnimationFrame(() => {
    const b = bentuknya(); if (!b || b.j === 'terang') return;
    const v = lay(), S = Math.max(v.w, v.h), X = v.x + b.x * v.w, Y = v.y + b.y * v.h, c = Math.cos(b.putar), s = Math.sin(b.putar), R = b.rx * S, r = (b.ry ?? 0) * S;
    $('topeng').firstElementChild.firstElementChild.setAttribute('transform', `translate(${X} ${Y}) rotate(${b.putar * 180 / Math.PI})`);
    $('bulat').setAttribute('rx', b.ry ? R : 0); $('bulat').setAttribute('ry', r);
    $('lurus').setAttribute('d', b.ry ? '' : `M${-R} -4000V4000M${R} -4000V4000`);
    const taruh = (id, x, y) => Object.assign($(id).style, { left: x + 'px', top: y + 'px' });
    taruh('tengah', X, Y); taruh('samping', X + c * R, Y + s * R); taruh('bawah', X - s * r, Y + c * r); $('bawah').hidden = !b.ry;
  });
}
const angkat = (e, t) => { diseret = { t, p: point(e), b: bentuknya(), geser: false }; };
function seretMask(e) {
  if (!diseret) return;
  const p = point(e), { t, b } = diseret, { w, h } = cur.area, S = Math.max(w, h), dx = p.x - (t === 'tengah' ? diseret.p.x : b.x * w), dy = p.y - (t === 'tengah' ? diseret.p.y : b.y * h), d = Math.min(1.2, Math.max(0.03, hypot(dx, dy) / S)), dalam = v => Math.min(1.1, Math.max(-0.1, v));
  if (!diseret.geser) { if (hypot(p.x - diseret.p.x, p.y - diseret.p.y) * p.k < 4) return; diseret.geser = true; ketuk = false; commit(); $('undo').disabled = false; }
  seen = spot;
  bentukkan(t === 'tengah' ? { x: dalam(b.x + dx / w), y: dalam(b.y + dy / h) } : t === 'samping' ? { rx: d, putar: Math.atan2(dy, dx), ...(b.ry && { ry: Math.min(1.2, Math.max(0.03, b.ry * d / b.rx)) }) } : { ry: d, putar: Math.atan2(dy, dx) - Math.PI / 2 });
  paint(true);
}
const lepasMask = () => { if (diseret?.geser) { look(spot, 700); ui(); } diseret = null; };
for (const t of ['tengah', 'samping', 'bawah']) {
  $(t).addEventListener('pointerdown', e => { $(t).setPointerCapture(e.pointerId); angkat(e, t); });
  $(t).addEventListener('pointermove', seretMask);
  for (const x of ['pointerup', 'pointercancel']) $(t).addEventListener(x, lepasMask);
  $(t).addEventListener('keydown', e => {
    const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key], b = bentuknya();
    if (!d) return;
    e.preventDefault(); if (!e.repeat) commit();
    bentukkan(t === 'tengah' ? { x: b.x + d[0], y: b.y + d[1] } : t === 'samping' ? { rx: Math.max(0.03, b.rx + d[0]), putar: b.putar + d[1] * 4 } : { ry: Math.max(0.03, b.ry + d[0] + d[1]) }); paint();
  });
}
const RENTANG = [['Gelap', 0, 0.38], ['Tengah', 0.42, 0.68], ['Terang', 0.72, 1]], KENA = [['Semua', ''], ['Subjek', 'subjek'], ['Latar', 'latar']];
$('rentang').replaceChildren(...RENTANG.map(([n, dari, sampai]) => btn(n, () => { commit(); bentukkan({ dari, sampai }); ui(); look(spot); })));
$('kena').append(...KENA.map(([n, kena]) => btn(n, () => { commit(); bentukkan({ kena }); ui(); look(spot); })));
$('balikmask').onclick = () => { commit(); bentukkan({ balik: !bentuknya().balik }); ui(); look(spot); };
slide($('lembut'), v => { seen = spot; bentukkan({ lembut: Math.max(0.02, v / 100) * (bentuknya().j === 'terang' ? 0.4 : 1) }); });
$('lembut').addEventListener('change', () => look(spot, 700));
$('jenismask').replaceChildren(...[['lingkaran', 'Radial', 'Satu tempat, bentuknya bulat'], ['garis', 'Linear', 'Dari satu sisi, misalnya langit'], ['terang', 'Luminance', 'Yang terang atau yang gelap saja']].map(([j, n, k]) => {
  const b = btn('', () => {
    const id = cur.area && kosong(); if (!id) return toast(cur.area ? 'Paling banyak empat. Buang satu dulu.' : spotFail || 'Mengenali bagian foto dulu, sebentar.');
    commit(); setPart(id, { v: [0, 0, 0, 0] }); cur.adj.spot = 1; spot = id; tambah = false;
    bentukkan(mula(j)); ui(); look(id, 2200);
  });
  b.innerHTML = `${icon('m-' + j)}<b>${n}</b><small>${k}</small>`; return b;
}));

/* ---------- kurva ---------- */
let jenis = 'terang', pegang = -1; // titik yang sedang dipilih
const asal = () => sebagian() ? null : cur.tuned?.adj.kurva ?? null; // buatan editornya untuk filter ini, tempat balik tombol Auto
const jalur = f => 'M' + Array.from({ length: 101 }, (_, i) => `${i} ${(100 - f(i / 100) * 100).toFixed(2)}`).join('L');
const ARAH = { terang: ['terang', 'gelap'], rgb: ['terang', 'gelap'], merah: ['merah', 'toska'], hijau: ['hijau', 'magenta'], biru: ['biru', 'kuning'] };
function kurvaUi() {
  if (!cur || !$('kurvarow').offsetParent) return;
  const t = Kurva.titik(nilai('kurva'), jenis), f = Kurva.garis(t), u = used(cur), sisa = cur.sebaran?.src === u.src ? cur.sebaran : cur.sebaran = { src: u.src }, h = sisa[jenis] ??= Kurva.sebar(u, jenis);
  if (pegang >= t.length) pegang = -1;
  for (const b of $('jenis').children) { b.setAttribute('aria-pressed', b.dataset.j === jenis); b.classList.toggle('set', !!nilai('kurva')?.[b.dataset.j]); }
  $('bidang').dataset.j = jenis;
  $('sebaran').setAttribute('d', 'M0 100' + Array.from(h, (v, i) => `L${(i / 63 * 100).toFixed(1)} ${(100 - v * 80).toFixed(1)}`).join('') + 'L100 100Z');
  $('garis').setAttribute('d', jalur(f));
  const auto = asal(), semula = Kurva.titik(auto, jenis), p = t[pegang];
  $('semula').setAttribute('d', semula === t || Kurva.lurus(semula) ? '' : jalur(Kurva.garis(semula)));
  $('bantu').setAttribute('d', p ? `M${p[0] * 100} 100V${100 - p[1] * 100}H0` : '');
  [$('naik').textContent, $('turun').textContent] = ARAH[jenis].map(x => 'Lebih ' + x);
  const lama = $('titik').children;
  if (lama.length !== t.length) $('titik').replaceChildren(...t.map(() => document.createElement('i')));
  t.forEach(([x, y], i) => { lama[i].style.cssText = `left:${x * 100}%;top:${100 - y * 100}%`; lama[i].classList.toggle('on', i === pegang); });
  $('hapustitik').style.visibility = pegang <= 0 || pegang >= t.length - 1 ? 'hidden' : '';
  $('angka').textContent = p ? `${Math.round(p[0] * 255)} → ${Math.round(p[1] * 255)}` : auto && nilai('kurva') === auto ? 'Disetel otomatis untuk foto ini' : 'Ketuk garisnya, lalu geser';
  $('bentuk').firstChild.querySelector('path').setAttribute('d', jalur(Kurva.garis(Kurva.titik(auto, 'terang'))));
  for (const b of $('bentuk').children) b.setAttribute('aria-pressed', b.k === undefined ? nilai('kurva') === auto : nilai('kurva') === b.k && (b.k !== auto || sebagian()));
}
$('jenis').replaceChildren(...Kurva.JENIS.map(([j, n]) => { const b = btn(n, () => { jenis = j; pegang = -1; kurvaUi(); }); b.dataset.j = j; b.prepend(document.createElement('i')); return b; }));
$('bentuk').replaceChildren(...Kurva.JADI.map(([n, k]) => {
  const b = btn('', () => { const v = k === undefined ? asal() : k; commit(); atur('kurva', v); if (v) jenis = Object.keys(v)[0]; pegang = -1; ui(); paint(); });
  b.innerHTML = `<svg viewBox="-6 -6 112 112" aria-hidden="true">${(k ? Object.keys(k) : ['terang']).map(j => `<path data-j="${j}" d="${jalur(Kurva.garis(Kurva.titik(k, j)))}"/>`).join('')}</svg>${n}`;
  b.k = k;
  return b;
}));
const lengkungkan = (t, cepat) => { atur('kurva', Kurva.ganti(nilai('kurva'), jenis, t)); cepat ? kurvaUi() : values(); paint(cepat); };
new ResizeObserver(kurvaUi).observe($('bidang')); // selama tersembunyi tidak digambar, jadi digambar begitu bidangnya kelihatan, dari halaman mana pun datangnya
const dibidang = e => { const r = $('bidang').getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), 1 - (e.clientY - r.top) / r.height, r]; };
$('bidang').addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button) return;
  e.preventDefault(); $('bidang').focus({ preventScroll: true });
  const t = Kurva.titik(nilai('kurva'), jenis), [x, y, r] = dibidang(e), jauh = t.map(p => hypot((p[0] - x) * r.width, (p[1] - y) * r.height)), i = jauh.indexOf(Math.min(...jauh));
  const got = jauh[i] < 24 ? [t, i] : Kurva.tambah(t, x);
  if (!got) return toast('Titiknya sudah penuh, hapus salah satu dulu');
  commit(); $('bidang').setPointerCapture(e.pointerId);
  pegang = got[1]; bawa = [got[0][pegang][0] - x, got[0][pegang][1] - y];
  if (got[0] !== t) { bawa = [0, 0]; lengkungkan(Kurva.geser(got[0], pegang, x, Math.abs(got[0][pegang][1] - y) < 0.06 ? got[0][pegang][1] : y)); } else values();
});
let bawa = null; // selisih jari dengan titiknya, supaya titiknya tidak loncat waktu dipegang
$('bidang').addEventListener('pointermove', e => {
  if (!$('bidang').hasPointerCapture(e.pointerId) || pegang < 0) return;
  const [x, y] = dibidang(e);
  lengkungkan(Kurva.geser(Kurva.titik(nilai('kurva'), jenis), pegang, x + bawa[0], y + bawa[1]), true);
});
$('bidang').addEventListener('pointerup', () => { paint(); ui(); });
const lepas = () => { if (pegang < 0) return; commit(); const t = Kurva.titik(nilai('kurva'), jenis); lengkungkan(Kurva.buang(t, pegang)); pegang = -1; ui(); };
$('bidang').addEventListener('dblclick', lepas);
$('hapustitik').onclick = lepas;
$('bidang').addEventListener('keydown', e => {
  const t = Kurva.titik(nilai('kurva'), jenis), d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, 0.01], ArrowDown: [0, -0.01] }[e.key];
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); lepas(); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pegang = (pegang + 1) % t.length; kurvaUi(); }
  else if (d) { e.preventDefault(); if (pegang < 0) pegang = 0; if (!e.repeat) commit(); lengkungkan(Kurva.geser(t, pegang, t[pegang][0] + d[0], t[pegang][1] + d[1])); }
});
/* ---------- pipet warna putih ---------- */
let menunjuk = false;
const pipet = on => { menunjuk = on; $('stage').classList.toggle('tunjuk', on); $('pipet').setAttribute('aria-pressed', on); if (on) toast('Ketuk benda yang aslinya putih atau abu-abu', false, true); };
$('pipet').onclick = () => pipet(!menunjuk);
// Kehangatan dan Tint dicari sampai yang diketuk jadi netral. Dilihat dari hasil jadinya, jadi filter dan LUT-nya ikut terhitung
function netralkan(e) {
  const { x, y } = point(e), { w, h } = bidangnya(cur), W = view.canvas.width, H = view.canvas.height, r = Math.max(2, Math.round(W / 160)), px = new Uint8Array((2 * r + 1) ** 2 * 4), { gl } = view, p = used(cur), a = { ...cur.adj, glow: 0, sinar: 0, kabut: 0, kurva: null };
  const X = Math.min(W - 2 * r - 1, Math.max(0, Math.round(x / w * W) - r)), Y = Math.min(H - 2 * r - 1, Math.max(0, H - 1 - Math.round(y / h * H) - r)), lut = lutOf(cur), sp = spotsOf(cur);
  let sisa = 1; tampil = null;
  for (let i = 0; i < 6 && sisa > 0.0025; i++) {
    view.draw(lut, a, guardSkin(cur), false, p.light.fill, sp);
    gl.readPixels(X, Y, 2 * r + 1, 2 * r + 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const m = [0, 0, 0]; for (let j = 0; j < px.length; j++) if (j % 4 < 3) m[j % 4] += px[j] * 4 / px.length;
    if (!i && (Math.max(...m) < 40 || Math.min(...m) > 250)) { paint(); return toast(m[0] < 60 ? 'Terlalu gelap, pilih bagian yang lebih terang' : 'Itu sudah putih penuh, pilih yang sedikit lebih gelap', true); }
    const [, A, B] = Engine.oklab(...m.map(Math.round));
    sisa = hypot(A, B);
    if (!i && sisa > 0.13) { paint(); return toast('Itu benda berwarna. Pilih yang aslinya putih atau abu-abu', true); }
    a.warmth = Math.min(100, Math.max(-100, a.warmth - 95 * (0.018 * A + 0.07 * B) / 0.005224)); a.tint = Math.min(100, Math.max(-100, a.tint - 95 * (0.06 * A - 0.018 * B) / 0.003924));
  }
  commit(); cur.adj.warmth = Math.round(a.warmth); cur.adj.tint = Math.round(a.tint);
  pipet(false); ui(); paint(); toast('Warna putihnya sudah dibetulkan');
}

/* ---------- filter ---------- */
// Tiap filter dicontohkan langsung di foto yang sedang dibuka. Digambar satu per satu di belakang.
const COCOK = 'Cocok', FAVORIT = 'Favorit', LUTKU = 'LUT', CONTOH = 'Contoh', MOST = 8;
// kind = daftar yang sedang dibuka, gaya = yang terakhir di bagian Filter, jadi balik dari Foto contoh atau LUT tidak mulai dari awal
let kind = COCOK, gayaTadi = COCOK, cari = '', filling = false, shown = '', deret, ditiru = null, favorit = new Set();
try { favorit = new Set(JSON.parse(localStorage.getItem('rupafoto-favorit') || '[]')); } catch {}
function sukai(id) {
  if (!favorit.delete(id)) favorit.add(id);
  try { localStorage.setItem('rupafoto-favorit', JSON.stringify([...favorit])); } catch (e) { console.warn('favorit tidak tersimpan', e); }
  ui();
}
// Panel cuma ada selagi satu alat dibuka. alat = yang sedang dibuka, sebelum = riwayat waktu dibuka, dipakai tombol Batal
let alat = null, sebelum;
const NAMA = { pintar: 'RupaMind', look: 'Filter', adjust: 'Atur', efek: 'Efek', spots: 'Select object', mask: 'Masking', teks: 'Text', pose: 'Ubah Pose', crop: 'Potong', latar: 'Hapus latar', tiru: 'Tiru foto', mine: 'Selera' };
const laci = buka => { $('laci').hidden = !buka; $('ubah').setAttribute('aria-expanded', buka); $('look').classList.toggle('efek', buka); $('ubah').textContent = buka ? 'Lihat filter' : 'Ubah efek'; if (buka) tahu(false); if (alat === 'look' || alat === 'efek' || alat === 'tiru') pakai(buka ? 'efek' : alat === 'efek' ? 'look' : alat); };
$('kinds').replaceChildren(...Filter.groups.map(k => btn(k, () => openKind(k))));
function openKind(k) {
  kind = k; if (k !== LUTKU && k !== CONTOH) gayaTadi = k;
  cari = $('q').value = ''; laci(false); $('filters').scrollLeft = 0; filterRow(); $('look').scrollTop = 0;
  if (k === LUTKU && !luts) loadLuts();
}
for (const [id, k] of [['cocok', COCOK], ['favorit', FAVORIT], ['lutopen', LUTKU], ['dari-contoh', CONTOH]]) $(id).onclick = () => openKind(k);
$('dari-filter').onclick = () => openKind(gayaTadi);
$('q').oninput = () => { cari = $('q').value.trim().toLowerCase(); $('filters').scrollLeft = 0; laci(false); filterRow(); };
$('ubah').onclick = () => laci($('laci').hidden);
$('bintang').onclick = () => { if (gaya().ref?.filter) sukai(gaya().ref.filter); };
// Matahari dan kabut yang ditambah pengguna sendiri. Yang dari filternya tidak ikut, karena di contoh filter lain tidak ada
const tambahan = p => { const v = Object.fromEntries(['sinar', 'kabut'].map(k => [k, Math.max(0, p.adj[k] - (p.tuned?.vibe?.[k] ?? 0))])); return { ...v, sun: v.sinar || v.kabut ? sunMap(p) : null }; };
// Contoh yang sudah digambar, dibuang kalau cahaya, airnya, atau setelan yang ikut menentukan gambarnya berubah
function shots(asal) {
  const p = kelak(asal), { sinar, kabut, sun } = tambahan(p), key = [p.light.k, p.light.fill, p.adj.auto, p.gaya.skin, p.adj.water, sceneOf(p), sun && [p.sun.x, p.sun.y, sinar, kabut]].join();
  return asal.shots?.key === key ? asal.shots : asal.shots = { key, got: { ...asal.siap?.got }, deep: !!used(p).deep, rank: Filter.rank(sceneOf(p), !!used(p).deep) };
}
// Yang disarankan: cocok, tidak cacat, dan hasilnya di foto ini beda jelas dari saran lain. Yang mirip cuma bikin bingung.
// Tiap saran ketiga diambil dari filter gelap. Foto latihannya kebanyakan terang, jadi tanpa itu yang gelap hampir tidak pernah muncul
const TWIN = 5, dark = x => x.own?.redup >= 0.6, dingin = x => !x.area?.langit && /^(Go|Su)/.test(x.group);
function showable(s) {
  if (kind === LUTKU) return (luts ?? []).map(x => ({ filter: x.id, name: x.name, cube: x }));
  if (cari) { const kata = cari.split(/\s+/); return s.rank.filter(x => kata.every(k => `${x.name} ${x.group}`.toLowerCase().includes(k))); }
  if (kind === FAVORIT) return s.rank.filter(x => favorit.has(x.filter));
  // Golden dan Sunset yang langitnya memang tetap biru (tidak punya patokan langit) di belakang: yang memilih kelompok ini biasanya mau langitnya ikut hangat
  if (kind !== COCOK) return s.rank.filter(x => x.group === kind).sort((a, b) => dingin(a) - dingin(b));
  const out = [], face = [], wait = [s.rank.filter(x => s.deep || !dark(x)), s.rank.filter(x => !s.deep && dark(x))];
  while (out.length < MOST) {
    const x = (out.length % 3 === 1 ? wait[1].shift() : null) ?? wait[0].shift() ?? wait[1].shift();
    if (!x) break;
    const g = s.got[x.filter];
    if (g && (g.bad > 0.5 || g.rupa && face.some(r => Selera.unlike(r, g.rupa) < TWIN))) continue;
    out.push(x); if (g?.rupa) face.push(g.rupa);
  }
  // Foto yang susah: hampir semua filter ada cacatnya. Daripada kosong, ditambah yang cacatnya paling kecil
  if (out.length < 4) for (const x of s.rank.filter(x => !out.includes(x)).sort((a, b) => s.got[a.filter].bad - s.got[b.filter].bad)) {
    const r = s.got[x.filter].rupa;
    if (out.length === 4) break;
    if (r && face.some(q => Selera.unlike(q, r) < TWIN)) continue;
    out.push(x); if (r) face.push(r);
  }
  return out;
}
// Isi satu kelompok boleh berapa saja, jadi contoh gambarnya cuma dibuat untuk yang kelihatan. Yang belum kelihatan menyusul waktu digeser ke sana. Cocok dibuat semuanya, karena hasilnya ikut menentukan yang mana yang disarankan
const terlihat = new Set(), digambar = x => kind === COCOK && !cari || terlihat.has(x.filter), mata = new IntersectionObserver(l => {
  for (const { target: b, isIntersecting: k } of l) if (b.x) terlihat[k ? 'add' : 'delete'](b.x.filter);
  if (cur) filterRow();
});
function filterRow() {
  const { ref, cube } = gaya(), tiru = ref && !ref.filter ? ref : null;
  // Foto contoh yang baru dipasang membuka bagiannya sendiri, dan balik ke Filter begitu filter yang dipakai
  if (tiru && tiru !== ditiru) kind = CONTOH, cari = $('q').value = ''; else if (ditiru && !tiru && ref?.filter && kind === CONTOH) kind = gayaTadi;
  ditiru = tiru;
  const jelajah = kind !== LUTKU && kind !== CONTOH;
  for (const b of $('kinds').children) b.setAttribute('aria-pressed', !cari && b.textContent === kind);
  // Di HP deretannya digeser: kelompok yang lagi dibuka jangan sampai kepotong di pinggir
  const on = !cari && [...$('jelajah').querySelectorAll('#kinds button, #cocok, #favorit')].find(b => b.textContent === kind), k = $('jelajah');
  if (on) k.scrollLeft = Math.min(Math.max(k.scrollLeft, on.offsetLeft + on.offsetWidth + 12 - k.offsetLeft - k.clientWidth), on.offsetLeft - 12 - k.offsetLeft);
  for (const [id, on] of [['dari-filter', jelajah], ['dari-contoh', kind === CONTOH], ['lutopen', kind === LUTKU], ['cocok', !cari && kind === COCOK], ['favorit', !cari && kind === FAVORIT]]) $(id).setAttribute('aria-pressed', on);
  $('jelajah').hidden = !jelajah; $('kinds').hidden = !!cari; $('refrow').hidden = kind !== CONTOH; $('filters').hidden = kind === CONTOH;
  $('ownrow').hidden = kind !== LUTKU; $('owndrop').hidden = !luts?.includes(cube);
  const p = cur, s = p.area && p.tuned && shots(p), semua = s ? showable(s) : [];
  // Cocok baru ketahuan sesudah hasilnya dilihat. Yang ditampilkan cuma yang sudah pasti, sisanya berputar di tempatnya, jadi urutannya tidak pernah berganti di depan mata
  const n = kind === COCOK && !cari ? semua.findIndex(x => !s.got[x.filter]) : -1, list = n < 0 ? semua : semua.slice(0, n), tunggu = !s || n >= 0 ? MOST - list.length : 0, key = [photos.indexOf(p), kind, cari, tunggu, ...list.map(x => x.filter)].join();
  $('look').classList.toggle('polos', !rapih(cur) && (kind === CONTOH || kind === LUTKU));
  $('ketemu').textContent = kind === CONTOH ? (tiru ? '' : 'Warna foto yang kamu pilih ditiru ke foto ini.') : !s || !jelajah ? ''
    : cari ? (list.length ? `${list.length} filter ketemu.` : 'Tidak ada yang cocok. Coba: vintage, golden, film, atau moody.')
    : kind === FAVORIT && !list.length ? 'Belum ada favorit. Pilih filter, lalu ketuk bintangnya.' : '';
  const item = (x, name) => {
    const b = btn('', e => x?.cube ? gaya().cube !== x.cube && wear(null, x.cube) : x && e.target.closest('.fv') && b.getAttribute('aria-pressed') === 'true' ? sukai(x.filter) : pickFilter(x)), m = document.createElement('span');
    b.title = name; m.textContent = x ? name : 'Polos'; if (!x) b.ariaLabel = name; b.append(new Image(), m); b.x = x; b.classList.toggle('polos', !x);
    if (x && !x.cube) b.insertAdjacentHTML('beforeend', `<i class="fv">${icon('bintang')}</i>`);
    return b;
  };
  if (shown !== key || deret !== s) {
    // Yang sudah ada dipakai lagi, tidak dibuat ulang: gambarnya tidak dimuat dua kali dan deretannya tidak berkedip
    const wadah = $('filters'), ada = [...wadah.children], lama = ada.filter(b => b.type && !b.matches('.add') && (deret === s || !b.x)), putar = ada.filter(b => !b.type);
    shown = key; deret = s;
    const isi = [...cari || kind === FAVORIT ? [] : [null], ...list].map(x => lama.find(b => b.x === x) ?? item(x, x ? x.name : 'Tanpa filter'));
    if (kind === LUTKU) isi.splice(1, 0, Object.assign(btn('', () => $('filelut').click(), 'add'), { innerHTML: icon('plus') + '<span>Upload LUT</span>' }));
    for (let i = 0; i < tunggu; i++) isi.push(putar[i] ?? Object.assign(document.createElement('div'), { className: 'wait', ariaBusy: 'true' }));
    isi.forEach((b, i) => { if (wadah.children[i] !== b) wadah.insertBefore(b, wadah.children[i] ?? null); });
    while (wadah.children.length > isi.length) wadah.lastChild.remove();
    mata.disconnect(); terlihat.clear(); for (const b of isi) mata.observe(b);
  }
  for (const b of $('filters').querySelectorAll('button:not(.add)')) {
    b.setAttribute('aria-pressed', b.x ? (cube?.id ?? ref?.filter) === b.x.filter : !ref && !cube);
    b.classList.toggle('suka', favorit.has(b.x?.filter));
    const m = b.firstChild, url = b.x ? s.got[b.x.filter]?.url : LARANG;
    m.alt = ''; b.setAttribute('aria-busy', !url && digambar(b.x));
    // Memudar masuk sekali saja, waktu gambarnya baru jadi. Lewat CSS dia berulang tiap panelnya dibuka
    if (url && m.src !== url) { m.src = url; if (b.x && !DIAM.matches) m.animate([{ opacity: 0 }, {}], LUWES); }
  }
  if (s && !filling && kind !== CONTOH && semua.some(x => !s.got[x.filter] && digambar(x))) fill();
}
function pickFilter(x) {
  const { ref, cube } = gaya();
  if (!busy && (cube ? 'lut' : ref?.filter ?? (ref && 'contoh')) !== x?.filter) wear(x);
}
// Filter, foto contoh, dan LUT dipakai bergantian, cuma di foto yang sedang dibuka
function wear(r, c = null) {
  if (busy) return;
  if (cur) commit();
  restyle({ ...baru({ ref: r, cube: c }), ...(gaya().effects === true && { effects: 'auto' }) }); // Contoh cuma ada di foto contoh
  if (cur) ingat(cur);
  laci(false);
  if (cur && r?.filter && gaya().effects === 'auto') tahu(true);
  ui(); paint(); findSpots();
}
async function fill() {
  filling = true;
  for (;;) {
    await breathe();
    if (!cur || finding && !resting || editing || stroke || performance.now() < anteng || $('look').hidden) { if (!cur || $('look').hidden) break; continue; } // jangan mengganggu yang sedang dikerjakan
    const p = cur, s = p.area && p.tuned && shots(p), x = s && showable(s).find(x => !s.got[x.filter] && digambar(x));
    if (!x) break;
    try { s.got[x.filter] = sampleOf(p, x); } catch (e) { console.error(e); s.got[x.filter] = { url: p.thumb, bad: 0 }; }
    if (p === cur) filterRow();
  }
  filling = false;
}
// Foto kecil untuk contoh filter, satu untuk semua filter supaya yang sama tidak dihitung ulang. Di bawah air warnanya ikut filternya, jadi dibuat satu-satu.
// Setelannya dicari di ukuran 128: hampir dua kali lebih cepat, bedanya tidak kelihatan di gambar sekecil itu
function kecil(p, x) {
  const u = used(p), asal = source(p), lama = p.kecil;
  if (!u.deep && lama?.asal === asal && lama.u === u && lama.photo.light === u.light) return lama.photo;
  const photo = { deep: u.deep, calm: u.calm, src: neat(p, Engine.fit(asal, 420), x.look), stats: u.stats, light: u.light, map: u.map, area: u.area, patok: u.patok, potong: u.potong, size: 128 };
  p.kecil = u.deep ? null : { asal, u, photo };
  return photo;
}
function sampleOf(p, x) {
  p = kelak(p);
  const own = x.cube, photo = kecil(p, x), { sun, ...on } = tambahan(p);
  return Selera.sample(p.src, photo, own ? null : x, { auto: p.adj.auto / 100, strength: Selera.dose(photo.deep, x), skin: p.gaya.skin && !x.look?.mood.bw, cube: own, cubek: 1 }, { ...DEF, ...baseOf(p, own ? null : x, 1) }, true, sun, on);
}

/* ---------- RupaMind ---------- */
// Halamannya, pembaca ketikannya, dan cara memutuskannya di pintar/, diunduh waktu halamannya pertama dibuka. Dia cuma memakai yang dikirim di sini, dan hasilnya cuma setelan biasa
let halamanPintar = null, memuat = null, meja = null;
// Foto yang isinya diubah AI menggantikan yang lama di tempatnya, asal = yang lama. Semua setelan dan yang menentukan warnanya ikut, yang dibaca dari isinya (bagian, efek) dihitung lagi
async function tukar(p, blob) {
  const z = await read(new File([blob], p.name + '.jpg', { type: blob.type })), { stats, look, light, scanned, induk, dari, potong, wet } = p;
  return gantian(p, Object.assign(z, { stats, look, light, scanned, induk, dari, potong, wet, map: Engine.lightMap(z.src), asal: p }));
}
function gantian(p, z) {
  const { adj, part, gaya, tuned, teks, frame, pick, saran, dose, sun } = p;
  photos[photos.indexOf(p)] = Object.assign(z, { adj: { ...adj }, part, gaya, tuned, teks, frame, pick, saran, dose, sun }); select(z); findSpots();
  return z;
}
// Ubah Pose (tarik/tarik.js): halaman dan mesinnya diunduh waktu pertama dipakai, dari halamannya sendiri atau dari RupaMind
let muatPose = null, posenya = null;
const ambilPose = () => muatPose ??= Promise.all([Gudang.skrip('pose2.js', 'Ubah Pose'), Gudang.angka('pose2.wasm', 'Ubah Pose').then(b => WebAssembly.compile(b))]).then(([, modul]) => posenya = UbahPose({ berat: Berat,
  $, modul, foto: () => cur, commit, tukar, ui, toast, alasan, working, letak: lay, hasil, siap: areaReady, wajah: Scan.every, subjek: RupaMind.subjek,
  berkas: Gudang.angka, pilih: Pilih.find,
  mundur: p => { commit(); gantian(p, p.asal); }, maju: () => restore(past.pop()),
})).catch(e => { muatPose = null; throw e; });
const paling = p => { while (p.asal) p = p.asal; return p; };
const cerdas = () => memuat ??= Promise.all([Gudang.skrip('pintar18.js', 'RupaMind'), Gudang.angka('pintar3.bin', 'RupaMind')]).then(([, isi]) => halamanPintar = Pintar({ berat: Berat,
  isi, kotak: $('pintar'), versi: $('ver').textContent, foto: () => cur, commit, urung: undo, ui, paint, toast, alasan, napas: breathe, wajah: Scan.every, pilih: Pilih.touch, siapkan: prepare, o: Orang.kira, f: Pilih.find, u: used, /* buat hapus.js; namanya pendek karena batas berat kode */ kabar: (t, p) => working('pintar', t, p),
  kunci: on => { for (const id of ['tools', 'reel', 'tabs', 'kepalaalat', 'back']) $(id).inert = on; }, // selagi dikerjakan yang lain tidak bisa diubah, supaya hasilnya tidak campuran
  gaya: (p, g) => { if (p.tuned?.asli && !stale(p)) rekam(p, keadaan(p), p.sun); restyle(g, p); }, nilai: valueOf, sendiri, latar: mati => setPart('latar', { mati }), paling: k => Selera.KEYS.includes(k) ? Selera.least(k) : ['white', 'texture', 'dehaze'].includes(k) ? -100 : 0,
  gayaFilter: (x, k) => ({ ...baru({ ref: x ?? null, cube: null, mirip: false }), rapi: !x, ...(gaya().effects === true && { effects: 'auto' }), ...(k && x && { free: false, strength: { dikit: 45, banget: 90 }[k] ?? Math.min(100, +k) }) }),
  acuan: async f => { await idle(); busy = true; try { return await bacaContoh(f); } catch (e) { console.error(e); throw new Error(gagalBuka(e)); } finally { busy = false; } }, simpanAcuan: saveLook,
  gayaAcuan: (r, mirip, k) => ({ ...baru({ ref: r, cube: null, mirip, effects: false }), ...(k && { free: false, strength: k }) }),
  daftar: p => shots(p).rank, contoh: (p, x) => shots(p).got[x.filter] ??= sampleOf(p, x), warna: isiWarna, mula: (p, j) => mula(j, p), cetak: (p, b) => Spots.cetak(p.area, b),
  kosong: p => Spots.IDS.filter(id => id.startsWith('kuas') && !has(p, id)), beda: Selera.unlike, cacat: Cek.nilai, paksa: Juri.paksa, patah: Juri.patah, asli: p => Selera.pixels(p.src, 420, used(p).src), rupa: p => Selera.grid(Selera.pixels(p.src, 420, used(p).src)),
  reset: p => { restyle({ ...POLOS, effects: p.gaya.effects }, p); p.adj = { ...DEF }; p.part = p.part.latar ? { latar: p.part.latar } : {}; p.tuned = p.teks = undefined; p.pintar = null; },
  tukar, skrip: Gudang.skrip, saraf: Saraf.run, jarak: distance, pose: ambilPose, halamanPose: () => $('tab-pose').click(), semula: p => { const a = paling(p); if (a !== p) { photos[photos.indexOf(p)] = a; select(a); } return a; }, berkas: Gudang.angka, kanvas: Gpu.canvas, lepasKanvas: Gpu.drop,
  ulang: p => { p.tuned &&= { ...p.tuned, look: undefined }; },
  // Bawaan satu geseran dari filternya. undefined = geseran itu tidak pernah diisi filter
  bawaan: (p, n) => ALAMI.includes(n) ? (p.wet ? takar(p) : p.tuned?.vibe)?.[n] ?? 0 : Selera.KEYS.includes(n) ? p.tuned?.adj[n] ?? 0 : undefined,
  // v = angka yang dipatok, null = dilepas dan bawaannya balik ke dasar (tidak diketahui = dihitung ulang)
  patok: (p, n, v, dasar) => {
    const { [n]: _, ...lain } = p.gaya.patok ?? {}, t = p.tuned ?? { adj: bare(), ids: [], bad: {}, vibe: {} }, isi = ALAMI.includes(n) ? 'vibe' : 'adj', b = v ?? dasar;
    restyle({ patok: v == null ? lain : { ...lain, [n]: v } }, p);
    p.tuned = b == null ? { ...t, look: undefined } : { ...t, [isi]: { ...t[isi], [n]: b } };
  },
  selesai: async p => { findSpots(); await areaReady(p); if (spotFail) throw new Error(spotFail); },
  takaran: k => takaran(k), teks: Teks, kurva: n => structuredClone(Kurva.JADI.find(x => x[0] === n)[1]), potong: (p, r) => Potong.muat(r, p, aim(p)), matahari: p => { if (p.sun?.side) p.sun = p.dose = null; },
  lihat, selesaiGambar: () => { meja?.free(); meja = null; },
})).catch(e => { memuat = null; throw e; });
// Hasil setelan yang sekarang dalam ukuran kecil, digambar mesin yang sama dengan yang di layar
function lihat(p) {
  const u = used(p), src = Engine.fit(u === p ? source(p) : u.src, 420), { width: w, height: h } = src, px = new Uint8Array(w * h * 4), up = new Uint8Array(px.length), r = meja ??= new Engine.Renderer(document.createElement('canvas')), sp = spotsOf(p);
  r.setImage(src, u.map); putSpots(r, p); r.setSun(sunMap(p)); r.body = p.body; r.frame = p.frame;
  r.draw(lutOf(p), p.adj, guardSkin(p), false, u.light.fill, sp);
  r.gl.readPixels(0, 0, w, h, r.gl.RGBA, r.gl.UNSIGNED_BYTE, px);
  for (let y = 0; y < h; y++) up.set(px.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4); // WebGL membaca dari bawah
  return Cek.lab(up, w, h);
}

/* ---------- LUT punya pengguna ---------- */
// null = belum dibaca dari penyimpanan. Dibaca waktu daftarnya dibuka, jadi yang tidak pakai LUT tidak ikut menunggu
let luts = null;
async function loadLuts() {
  let l = [];
  try { l = await Simpan.lut.list(); } catch (e) { console.warn('LUT tersimpan belum bisa dimuat', e); }
  luts ??= l;
  if (cur) filterRow();
}
async function addLuts(files) {
  if (!files.length) return;
  await loadLuts();
  let first, kept = 0, why = '';
  working('lut', 'Membaca LUT');
  for (const f of files) {
    await breathe();
    let x;
    try { x = await Lut.read(f); } catch (e) { console.error(e); why = alasan(e, 'File LUT ini tidak bisa dibaca'); continue; }
    const old = luts.find(l => Lut.same(l, x));
    if (!old) {
      try { x = await Simpan.lut.save(x); kept++; } catch (e) { console.error(e); x.id = crypto.randomUUID(); why = 'LUT bisa dipakai, tapi tidak bisa disimpan di browser ini'; }
      luts.unshift(x);
    }
    first ??= old ?? x;
  }
  working('lut', '');
  if (first && cur) { openKind(LUTKU); if (cur.gaya.cube !== first) wear(null, first); }
  if (why) toast(why, true); else toast(!kept ? 'LUT ini sudah ada' : `${kept > 1 ? kept + ' LUT' : 'LUT'} tersimpan di perangkat ini${cur ? '' : '. Buka foto, lalu pilih LUT'}`);
}
$('filelut').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addLuts(f); };
$('owndrop').onclick = async () => {
  const x = cur.gaya.cube;
  if (busy) return;
  try { await Simpan.lut.remove(x.id); } catch (e) { console.error(e); return toast('LUT-nya gagal dihapus, coba lagi', true); }
  luts = luts.filter(l => l !== x);
  wear(null); toast('LUT dihapus');
};

/* ---------- contoh tersimpan ---------- */
// Halaman awal. Foto contoh itu pilihan: kalau sudah dipasang, kelihatan sedang meniru foto yang mana dan bisa dibatalkan
function welcome() {
  const { ref } = awal, way = $('slotref'), img = way.querySelector('img');
  way.classList.toggle('has', !!ref);
  if (!ref) img?.remove(); else if (img?.src !== ref.thumb) { img?.remove(); way.querySelector('label').prepend(Object.assign(new Image(), { src: ref.thumb, alt: '' })); }
  way.setAttribute('aria-busy', finding && !!ref && !ref.area); // berputar di gambarnya saja, tombol utamanya jangan ketutup
  $('unref').hidden = !ref;
}

let saved = [];
const same = (a, b) => !!a && !!b && a.look.q.join() === b.look.q.join() && a.look.z.join() === b.look.z.join();
// Di layar awal
function savedRow() {
  const mine = saved.find(s => same(s, awal.ref));
  const row = saved.map((s, i) => {
    const b = btn('', () => wear(s === mine ? null : s), 'nu');
    if (s.thumb) { const m = new Image(); m.src = s.thumb; m.alt = ''; b.append(m); } else b.append(...swatch(s.tones));
    b.setAttribute('aria-label', `Contoh tersimpan ${i + 1}: ${s.name}`);
    b.title = s.name;
    b.setAttribute('aria-pressed', s === mine);
    return b;
  });
  if (mine) row.push(btn('Hapus', () => dropLook(mine)));
  $('saved').replaceChildren(...row);
  $('savedbox').hidden = !row.length;
}
// Tiap foto contoh baru langsung disimpan, kecuali yang sama persis sudah ada.
async function saveLook(r) {
  if (saved.some(s => same(s, r))) return;
  try {
    const thumb = Engine.fit(r.src, 320).toDataURL('image/jpeg', 0.72), name = r.look.mood.n;
    saved.unshift(await Simpan.contoh.save({ name, look: r.look, tones: r.tones, thumb }));
    toast('Foto contoh tersimpan');
  } catch (err) {
    console.error(err);
    toast('Contoh bisa dipakai, tapi tidak bisa disimpan di browser ini', true);
  }
  ui();
}
async function dropLook(s) {
  try { await Simpan.contoh.remove(s.id); saved = saved.filter(x => x !== s); toast('Contoh dihapus'); }
  catch (err) { console.error(err); toast('Contohnya gagal dihapus, coba lagi', true); }
  ui();
}
// Contoh yang disimpan versi lama dibaca ulang dari gambar kecilnya
async function refresh(s) {
  if (s.look.v === 3 && s.look.sebar) return s;
  try {
    await Mesin.ready;
    const m = new Image(); m.src = s.thumb; await m.decode();
    const src = Engine.trim(Engine.fit(m, 320)), st = Engine.analyse(src, true), mood = Scan.mood(st), sebar = Mirip.sebar(st);
    if (s.look.v === 3) return { ...s, look: { ...s.look, sebar } };
    return { ...s, name: mood.n, look: { ...Engine.look(st), mood, sebar }, tones: tones({ src }), thumb: Engine.fit(src, 320).toDataURL('image/jpeg', 0.8) };
  } catch (e) { console.warn('Contoh lama tidak terbaca', s.id, e); return null; }
}
async function loadLooks() {
  const l = (await Promise.all((await Simpan.contoh.list()).map(refresh))).filter(Boolean);
  saved = [...saved.filter(s => !l.some(x => x.id === s.id)), ...l];
  ui();
}
loadLooks().catch(e => console.warn('Contoh tersimpan belum bisa dimuat', e));

/* ---------- kontrol ---------- */
// Selagi digeser cuma angkanya sendiri yang disegarkan. Panel yang lain menyusul begitu dilepas
function angkanya(el) {
  kilat = true;
  const k = el.id.slice(2), c = $('c-' + k), v = +el.value;
  const o = document.querySelector(`.ketik[data-r=${el.id}]`); if (o) tulis(o.id, v);
  if (c && k in cur.adj) { c.classList.toggle('set', v !== home(k)); $('x-' + k).style.visibility = v === home(k) ? 'hidden' : ''; }
  kilat = false;
}
function slide(el, apply, gambar = paint) { // gambar = yang digambar ulang selagi digeser
  el.addEventListener('input', () => {
    if (editing !== el) { commit(); editing = el; $('undo').disabled = false; $('redo').disabled = true; }
    apply(+el.value); angkanya(el); gambar(true);
  });
  el.addEventListener('change', () => { editing = null; gambar(); ui(); });
}
for (const [t, f] of Object.entries({
  change(o, r) { if (o.value !== '' && +o.value !== +r.value) { r.value = o.value; for (const t of ['input', 'change']) r.dispatchEvent(new Event(t)); } }, // geserannya sendiri yang menahan angka kelewatan
  focusin: o => requestAnimationFrame(() => o.select()),
  focusout(o, r) { o.value = r.value; },
  keydown(o, r, e) { if (e.key === 'Escape') o.value = r.value; if (e.key === 'Escape' || e.key === 'Enter') o.blur(); },
})) document.addEventListener(t, e => { const o = e.target; if (o.classList?.contains('ketik')) f(o, $(o.dataset.r), e); });
for (const [k] of [...ADJ, ['arah']]) slide($('r-' + k), v => atur(k, v));
for (const k of BERAT) $('r-' + k).addEventListener('change', () => prepare(cur));
// Fotonya kecil, atau besar tapi isinya cuma sedikit piksel
const tiny = p => { const k = Jelas.sharpness(p.src); return Pulih.few(p.src.width * k, p.src.height * k); };
const takaran = k => k === 'sinar' ? cur.dose ?? BEAM : k === 'buram' ? 30 : k === 'aura' ? 85 : k === 'kabut' || k === 'gerak' ? 45 : k === 'jelas' && !tiny(cur) ? 80 : 100; // waktu baru dinyalakan
for (const k of ['lalat', 'kerut']) $(k).onchange = e => { commit(); cur.adj[k] = +e.target.checked; ui(); paint(); };
$('face').onchange = e => { commit(); cur.adj.wajah = +e.target.checked; ui(); paint(); prepare(cur); };
slide($('strength'), strength => restyle({ strength, free: false }));
$('strength').addEventListener('change', () => readapt([cur])); // usulannya dihitung ulang untuk kekuatan yang baru
$('skin').onchange = e => { commit(); restyle({ skin: e.target.checked }); ui(); paint(); };
for (const [id, k, n, mula] of [['glows', 'glowstyle', 'glow', 40], ['butirs', 'butir', 'butiran', 30], ['auras', 'auraw', 'aura', 85]]) $(id).onclick = e => { // pilih gaya langsung kelihatan, walau jumlahnya masih 0
  const g = e.target.closest('button')?.dataset.g;
  if (g) { commit(); cur.adj[k] = g; cur.adj[n] ||= mula; dibuka = n; ui(); paint(); }
};
$('rows').onclick = e => {
  const k = e.target.closest('[data-x]')?.dataset.x;
  if (k) { commit(); atur(k, home(k)); ui(); paint(); if (BERAT.includes(k)) prepare(cur); }
};
$('spotauto').onchange = e => { commit(); cur.adj.spot = e.target.checked ? 1 : 0; ui(); paint(); };
$('spoton').onchange = e => { commit(); if (e.target.checked) cur.adj.spot = 1; setPart(spot, { off: !e.target.checked }); ui(); paint(); };
$('spotretry').onclick = () => { findSpots(); ui(); };
$('spotreset').onclick = () => { commit(); const { [spot]: _, ...rest } = cur.part; cur.part = rest; if (!has(cur, spot)) spot = 'semua'; brush = 0; look(null); ui(); paint(); figure(cur); };
function wield(way) { if (way && belah !== null) banding(null); brush = way; if (way === MAGIC) Saraf.warm('benda'); ui(); look(way ? spot : null); }
for (const [id, way] of [['brushmagic', MAGIC], ['brushadd', 1], ['brushcut', -1]]) $(id).onclick = () => wield(brush === way ? 0 : way);
$('brushdone').onclick = () => {
  const { keep, paint } = cur.part[spot] ?? {};
  if (spot.startsWith('kuas') && !paint) $('spotreset').onclick(); // belum memilih apa-apa
  else { wield(0); figure(cur); }
  if (keep) tab('adjust'); // datangnya dari Blur latar atau Motion blur
};
for (const b of document.querySelectorAll('.keep')) b.onclick = () => {
  const ids = Spots.IDS.filter(id => id.startsWith('kuas')), id = ids.find(id => cur.part[id]?.keep) ?? ids.find(id => !has(cur, id));
  if (!cur.area) return toast(spotFail || 'Mengenali bagian foto dulu, sebentar.');
  if (!id) return toast('Pilihan bendanya sudah penuh. Hapus satu dulu di Select object.', true);
  if (!cur.part[id]) { commit(); setPart(id, { keep: true }); }
  tab('spots'); spot = id; wield(MAGIC);
};
// Area yang terpilih sekarang (0..1) = area otomatis ditambah lukisan. Yang disimpan cuma selisihnya.
const autoMask = () => spot === 'latar' ? cur.dasar?.kecil : cur.area.list.find(x => x.id === spot)?.mask, balik = () => !!cur.part[spot]?.balik;
const chosen = () => { const own = autoMask(), paint = cur.part[spot]?.paint, b = balik(); return Float32Array.from({ length: cur.area.w * cur.area.h }, (_, i) => { const v = Math.min(1, Math.max(0, (own?.[i] ?? 0) / 255 + (paint?.[i] ?? 0) / 127)); return b ? 1 - v : v; }); };
function choose(m) { const own = autoMask(), b = balik(); commit(); setPart(spot, { paint: Int8Array.from(m, (v, i) => Math.round(((b ? 1 - v : v) - (own?.[i] ?? 0) / 255) * 127)) }); ui(); look(spot); if (spot === 'latar') kupas(cur); }
$('spotflip').onclick = () => choose(chosen().map(v => 1 - v));
let picking = false;
async function magic(path) {
  const p = cur, id = spot;
  picking = true;
  working('pick', 'Memilih benda');
  await breathe();
  try {
    const m = await Pilih.find(used(p).src, p.area, path, chosen());
    if (p !== cur || id !== spot) return;
    m ? choose(m) : toast('Bendanya belum ketemu, coba coret atau lingkari');
  } catch (e) { console.error(e); toast(alasan(e), true); }
  finally { picking = false; working('pick', ''); trace(); }
}
function trace(path = []) { // jejak jari di atas foto
  const s = $('stage').getBoundingClientRect();
  $('trace').firstElementChild.setAttribute('points', path.map(q => `${q.sx - s.left},${q.sy - s.top}`).join(' '));
}
$('groups').replaceChildren(...Object.keys(GROUPS).map(n => btn(n, () => group(n))));
$('chips').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  active = b.dataset.k; ui();
  const c = $('chips');
  c.scrollTo({ left: b.offsetLeft - c.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
};
// Satu-satunya jalan setelan sebuah foto dipakai di foto lain
$('all').onclick = () => { if (!$('crop').hidden) return cropAll(); commit(); if (!$('teks').hidden) { for (const p of photos) p.teks = cur.teks; ui(); return toast('Tulisannya dipasang di semua foto'); } const from = cur.tuned?.adj ?? bare(), own = { ...DEF, ...chose(cur) };
  for (const p of photos) if (p !== cur) {
    const to = p.tuned?.adj ?? bare(), sama = lookOf(p) === lookOf(cur), efeknya = p.gaya.effects === cur.gaya.effects;
    p.gaya = cur.gaya;
    const its = { ...DEF, ...chose(p) }; // yang disalin perubahannya, jadi tiap foto tetap punya angkanya sendiri
    p.adj = { ...cur.adj, ...(cur.adj.kurva === (from.kurva ?? null) && { kurva: p.adj.kurva }), ...Object.fromEntries(Selera.HEAVY.map(k => [k, !p.wet !== !cur.wet ? p.adj[k] : Math.min(100, Math.max(0, its[k] + cur.adj[k] - own[k]))])), jelas: p.adj.jelas, wajah: p.adj.wajah, ...Object.fromEntries(Selera.KEYS.map(k => [k, Math.min(100, Math.max(Selera.least(k), to[k] + cur.adj[k] - from[k]))])) };
    if (p.tuned && sama) p.tuned = { ...p.tuned, look: efeknya ? undefined : 0 }; // filternya sama, tapi kekuatan atau efeknya bisa beda
    if (tanpa(cur) || tanpa(p)) p.part = { ...p.part, latar: { ...p.part.latar, mati: !tanpa(cur), warna: cur.part.latar.warna, balik: cur.part.latar.balik } }; // pilihannya tetap dicari sendiri di tiap foto
  }
  ui(); findSpots(); toast('Dipakai di semua foto, disesuaikan lagi satu-satu'); };
function pakai(nama) { // alat yang ditandai dan judulnya
  if (DALAM[active] && nama !== alat) active = 'exposure'; // dibuka lagi: mulai dari daftarnya
  $('app').classList.remove('dalam');
  alat = nama; $('namaalat').textContent = NAMA[nama] ?? '';
  for (const n in NAMA) { const b = $('tab-' + n) ?? $('alat-' + n); b.setAttribute($('tab-' + n) ? 'aria-selected' : 'aria-pressed', n === nama); }
}
// Buka-tutup panel: tata letaknya dihitung sekali saja, lalu foto dan panelnya digerakkan dari letak lamanya lewat transform, jadi tetap mulus di perangkat yang lambat
const DIAM = matchMedia('(prefers-reduced-motion:reduce)'), LUWES = { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' };
let dari = null, loncat = null, anteng = 0; // dari = letak fotonya sebelum panelnya berubah. anteng = sampai kapan kerja berat (contoh filter) menunggu, supaya gerakannya tidak tersendat
for (const t of ['pointerdown', 'pointermove']) addEventListener(t, e => { if (e.buttons) anteng = performance.now() + 400; }, { passive: true, capture: true });
function luwes(ubah) {
  const p = $('panel'), jalan = !!cur && !DIAM.matches && !!p.animate, foto = jalan && $('view').getBoundingClientRect(), t = p.offsetHeight, l = p.offsetWidth;
  ubah();
  if (!jalan) return;
  anteng = performance.now() + 350;
  dari = foto; requestAnimationFrame(() => requestAnimationFrame(() => { dari = null; })); // panelnya ternyata sama besar: fotonya tidak bergerak
  const naik = p.offsetHeight - t, samping = p.offsetWidth - l;
  if (naik > 0 && !samping) p.animate([{ transform: `translateY(${naik}px)` }, { transform: 'none' }], LUWES);
  else if (samping > 0) { for (const x of p.children) if (x.id !== 'tabs') x.animate([{ transform: 'translateX(28px)', opacity: 0 }, { transform: 'none', opacity: 1 }], LUWES); } // laptop: deretan alatnya diam, yang masuk isinya
  else if (naik && !samping) p.animate([{ transform: 'translateY(12px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], LUWES);
}
function terbang() {
  const v = $('view'), a = dari, b = v.getBoundingClientRect(), s = $('stage').getBoundingClientRect(), k = a.width / b.width, tuju = v.style.transform;
  dari = null;
  if (!a.width || !b.width) return;
  const x = s.left + v.offsetLeft + v.offsetWidth / 2, y = s.top + v.offsetTop + v.offsetHeight / 2, dx = a.left + a.width / 2 - x - k * (b.left + b.width / 2 - x), dy = a.top + a.height / 2 - y - k * (b.top + b.height / 2 - y);
  const g = [{ transform: `translate(${dx}px,${dy}px) scale(${k}) ${tuju}` }, { transform: `translate(0px,0px) scale(1) ${tuju}` }];
  loncat = v.animate(g, LUWES); loncat.onfinish = () => { loncat = null; place(); sunSpot(); };
  for (const id of ['asli', 'tulisan']) $(id).animate(g, LUWES);
  for (const id of ['alas', 'sun', 'belah', 'topeng', 'tekskotak']) $(id).animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, {}], LUWES);
}
// Ganti tab di dalam panel: isi di bawahnya masuk pelan, tab-nya sendiri diam
addEventListener('click', e => { if (!DIAM.matches) for (let x = e.target.closest?.('#sumber,#groups,#zona,#mixmode'); x = x?.nextElementSibling;) x.animate?.([{ opacity: 0, transform: 'translateY(8px)' }, {}], LUWES); });
const tab = (name, sebagai) => luwes(() => bukaTab(name, sebagai));
function bukaTab(name, sebagai = name) {
  brush = 0; look(null); if (spot === 'latar') spot = 'semua'; if (menunjuk) pipet(false);
  if (name && !alat) sebelum = past.at(-1);
  if (!name) { $('app').classList.remove('tinggi', 'geser'); tahu(false); }
  alat = null; laci(false);
  posenya?.tutup();
  for (const t of ['pintar', 'look', 'spots', 'adjust', 'crop', 'latar', 'teks', 'pose', 'mine']) $(t).hidden = t !== name;
  name === 'teks' ? tulisan.buka() : tulisan.tutup();
  pakai(sebagai); $('app').classList.toggle('buka', !!name);
  if (cur) ui();
}
// Di laptop menu tetap kelihatan, jadi alat yang sama dipencet lagi = ditutup
const alih = (nama, isi) => () => { if (alat === nama) return tab(null); isi(); };
$('oke').onclick = () => tab(null);
$('batal').onclick = () => { while (past.length && past.at(-1) !== sebelum) undo(); tab(null); };
$('alat-efek').onclick = alih('efek', () => { tab('look'); if (cur) filterRow(); laci(true); });
$('alat-tiru').onclick = alih('tiru', () => { tab('look', 'tiru'); if (cur) openKind(CONTOH); });
// Garis di atas panel (HP): ditahan lalu digeser, tinggi panelnya ikut jari dan berhenti di mana saja dilepas. Fotonya mengisi sisanya, jadi selalu utuh.
// Didorong sampai hampir habis = ditutup. Diketuk saja = besar atau kembali semula. Filternya jadi berbaris-baris begitu tempatnya lebih dari satu baris
let tarik = null;
const isiPanel = () => [...document.querySelectorAll('#panel .pane')].find(x => x.offsetParent), kelas = $('app').classList;
const biasa = p => { const ada = ['tinggi', 'geser'].filter(x => kelas.contains(x)); kelas.remove(...ada); const h = p.scrollHeight; kelas.add(...ada); return h; }; // tinggi isinya waktu belum digeser, filternya sebaris
function tinggikan(mau) {
  const p = isiPanel(); if (!p) return;
  const baris = tarik?.baris ?? biasa(p);
  if (!$('look').hidden) kelas.toggle('tinggi', mau > baris + 16);
  kelas.add('geser');
  const paling = $('app').clientHeight - $('stage').offsetTop - $('kepalaalat').offsetHeight - 150; // fotonya paling pendek 150
  const isi = Math.max(...[...p.children].map(x => x.getBoundingClientRect().bottom)) - p.getBoundingClientRect().top + p.scrollTop + 12; // lebih tinggi dari isinya cuma jadi ruang kosong
  const h = Math.max(0, Math.min(mau, paling, Math.max(baris, isi)));
  for (const x of document.querySelectorAll('#panel .pane')) x.style.setProperty('--tp', h + 'px'); // di panelnya saja: kalau di #app, gaya seluruh halaman dihitung ulang tiap geser
  return h;
}
const gagang = $('pegang');
gagang.onpointerdown = e => {
  const p = isiPanel(); if (!p) return;
  tarik = { y: e.clientY, h: p.offsetHeight, kini: p.offsetHeight, baris: biasa(p), jauh: 0 }; gagang.setPointerCapture(e.pointerId); kelas.add('ditarik');
};
gagang.onpointermove = e => {
  if (!tarik) return;
  const d = tarik.y - e.clientY; tarik.jauh = Math.max(tarik.jauh, Math.abs(d));
  tarik.mau = tarik.h + d; tarik.frame ??= requestAnimationFrame(ikutJari);
};
const ikutJari = () => { if (!tarik) return; tarik.frame = null; if (tarik.jauh > 6) tarik.kini = tinggikan(tarik.mau); }; // gerakan jari datang beberapa kali tiap frame
gagang.onpointerup = gagang.onpointercancel = e => {
  if (!tarik) return;
  if (tarik.frame) { cancelAnimationFrame(tarik.frame); ikutJari(); }
  const { jauh, kini } = tarik; kelas.remove('ditarik'); tarik = null;
  if (jauh > 6) { if (kini < 64) tab(null); } else if (e.type === 'pointerup') ketukGagang();
};
const ketukGagang = () => luwes(() => { if (kelas.contains('geser')) kelas.remove('geser', 'tinggi'); else tinggikan(1e4); });
gagang.onclick = e => { if (!e.detail) ketukGagang(); }; // lewat keyboard atau pembaca layar
gagang.onkeydown = e => { const d = { ArrowUp: 40, ArrowDown: -40 }[e.key], p = d && isiPanel(); if (p) { e.preventDefault(); if (p.offsetHeight + d < 64) tab(null); else tinggikan(p.offsetHeight + d); } };
// Sekali saja: sesudah filter pertama dipilih, ditunjukkan cara mematikan efek otomatisnya
function tahu(on) {
  if (on) try { if (localStorage.getItem('rupafoto-tahu-efek')) return; } catch {}
  if (!on && !$('tahu').hidden) try { localStorage.setItem('rupafoto-tahu-efek', 1); } catch {}
  $('tahu').hidden = !on;
  clearTimeout(tahu.nanti); if (on) tahu.nanti = setTimeout(() => tahu(false), 10000);
}
$('tahuoke').onclick = () => tahu(false);
$('efekauto').checked = !!POLOS.effects;
$('efekauto').onchange = e => {
  POLOS.effects = e.target.checked ? 'auto' : false; awal = { ...awal, effects: POLOS.effects };
  try { localStorage.setItem('rupafoto-efek', +e.target.checked); } catch {}
};
$('tab-pintar').onclick = alih('pintar', () => { tab('pintar'); cerdas().then(ui, e => toast(alasan(e), true)); });
$('tab-look').onclick = alih('look', () => { tab('look'); if (cur) filterRow(); });
$('tab-spots').onclick = alih('spots', () => { tab('spots'); look(spot, 2000); });
$('alat-mask').onclick = alih('mask', () => { tambah = false; tab('spots', 'mask'); look(berbentuk(spot) ? spot : null, 2000); });
$('tab-adjust').onclick = alih('adjust', () => tab('adjust'));
$('tab-teks').onclick = alih('teks', () => tab('teks'));
$('tab-crop').onclick = alih('crop', () => tab('crop'));
$('tab-pose').onclick = alih('pose', () => { tab('pose'); ambilPose().then(w => w.buka(), e => toast(alasan(e), true)); });
$('tab-latar').onclick = alih('latar', () => tab('latar'));
$('tab-mine').onclick = alih('mine', () => tab('mine'));
$('undo').onclick = undo;
$('redo').onclick = redo;

// Before/after: foto aslinya ditaruh persis di atas hasilnya, lalu dipotong di garis yang bisa digeser
let gambarAsli = null;
function asli() {
  if (belah === null) return;
  const c = $('asli'), v = $('view'), o = cur.asal ? paling(cur).src : cur.adj.jelas && cur.sharp?.before || cur.src;
  if (gambarAsli === o && c.width === v.width && c.height === v.height) return;
  c.width = v.width; c.height = v.height; gambarAsli = o;
  c.getContext('2d').drawImage(o, 0, 0, c.width, c.height);
}
function banding(x) {
  belah = x; $('compare').setAttribute('aria-pressed', x !== null);
  $('compare').lastChild.textContent = x === null ? 'Before After' : 'Tutup';
  $('asli').hidden = $('belah').hidden = x === null;
  if (x === null) { $('asli').width = 0; gambarAsli = null; }
  if (cur) { paint(); sunSpot(); }
}
// Garisnya diukur dari bagian foto yang kelihatan di layar, jadi tetap di dalamnya waktu diperbesar atau dipotong
function tampak() { const v = lay(), f = inView(); return { v, f, kiri: Math.max(0, v.x + f.x * v.w), kanan: Math.min($('stage').clientWidth, v.x + (f.x + f.w) * v.w), atas: Math.max(0, v.y + f.y * v.h), bawah: Math.min($('stage').clientHeight, v.y + (f.y + f.h) * v.h) }; }
function garis() {
  $('tulisan').style.clipPath = $('view').style.clipPath || 'inset(0)';
  if (belah === null) return;
  const { v, f, kiri, kanan, atas, bawah } = tampak(), x = kiri + belah * (kanan - kiri), potong = Math.min(1, Math.max(0, (x - v.x) / v.w));
  Object.assign($('asli').style, { transform: $('view').style.transform, clipPath: `inset(${f.y * 100}% ${(1 - potong) * 100}% ${(1 - f.y - f.h) * 100}% ${f.x * 100}%)` });
  $('tulisan').style.clipPath = `inset(${f.y * 100}% ${(1 - f.x - f.w) * 100}% ${(1 - f.y - f.h) * 100}% ${Math.max(f.x, potong) * 100}%)`; // foto aslinya belum ada tulisannya
  Object.assign($('belah').style, { left: x + 'px', top: atas + 'px', height: bawah - atas + 'px' });
  $('belah').setAttribute('aria-valuenow', Math.round(belah * 100));
}
function seretGaris(e) { const { kiri, kanan } = tampak(); belah = Math.min(1, Math.max(0, (e.clientX - $('stage').getBoundingClientRect().left - kiri) / (kanan - kiri))); garis(); }
for (const el of [$('view'), $('belah')]) {
  el.addEventListener('pointerdown', e => { if (belah === null || !e.isPrimary || el === $('view') && (kaca.z > 1 || brush || menunjuk)) return; el.setPointerCapture(e.pointerId); seretGaris(e); });
  el.addEventListener('pointermove', e => { if (belah !== null && el.hasPointerCapture(e.pointerId) && !brush) seretGaris(e); });
}
$('compare').onclick = () => { if (belah === null) wield(0); banding(belah === null ? 0.5 : null); };
$('belah').addEventListener('keydown', e => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (d) { e.preventDefault(); belah = Math.min(1, Math.max(0, belah + d)); garis(); } });
$('view').addEventListener('contextmenu', e => e.preventDefault());
// Di foto: ketuk = pilih bagian itu, kuas menyala = melukis, Magic menyala = menunjuk benda
const bidangnya = p => p.area ?? { w: 1, h: 1 }; // sebelum bagian fotonya dikenali, letaknya dihitung 0..1
$('stage').onscroll = e => e.target.scrollTo(0, 0); // yang dapat fokus di tepi foto tidak boleh menggulung fotonya
$('stage').addEventListener('wheel', e => {
  if (!cur || cropping()) return;
  e.preventDefault();
  const jalan = !!tuju; tuju = { z: Math.min(5, Math.max(1, (tuju?.z ?? kaca.z) * Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 0.01 : 0.0018)))), x: e.clientX, y: e.clientY, foto: cur };
  if (!jalan) requestAnimationFrame(t => kejar(t, t - 16));
}, { passive: false });
// Roda tetikus datangnya loncat-loncat, jadi zoomnya mengejar pelan-pelan tiap frame
let tuju = null;
function kejar(t, lalu) {
  if (!tuju || tuju.foto !== cur || cropping()) { tuju = null; return; }
  const sisa = tuju.z - kaca.z, habis = Math.abs(sisa) < 0.004 * tuju.z;
  perbesar(habis ? tuju.z : kaca.z + sisa * (1 - Math.exp(-Math.min(64, t - lalu) / 55)), tuju.x, tuju.y);
  if (habis) tuju = null; else requestAnimationFrame(n => kejar(n, t));
}
// Dua jari: cubit. Satu jari atau tetikus sesudah diperbesar: geser (kalau kuas lagi dipegang, satu jari tetap mengecat)
const jari = new Map();
let cubit = null, seret = null;
const dua = () => { const [a, b] = [...jari.values()]; return { d: hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
const lupakan = () => { ketuk = false; diseret = null; };
$('stage').addEventListener('pointerdown', e => {
  loncat?.finish(); tuju = null;
  if (!cur || cropping() || e.target === $('sun') || $('belah').contains(e.target)) return;
  if (e.isPrimary) jari.clear();
  jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (belah === null && !menunjuk && !$('tekskotak').contains(e.target) && tulisan.sentuh(e)) return e.stopPropagation();
  if (jari.size === 2) {
    lupakan(); seret = null; cubit = dua(); cubit.teks = tulisan.cubit(cubit, true);
    if (stroke) { const cat = !stroke.path; stroke = null; cat ? undo() : trace(); } // jari pertama terlanjur mengecat
  } else if (jari.size === 1 && kaca.z > 1 && !brush && !menunjuk && !e.target.closest('#tekskotak,#lapispose')) seret = { x: e.clientX, y: e.clientY, jalan: false };
}, true);
$('stage').addEventListener('pointermove', e => {
  const j = jari.get(e.pointerId);
  if (!j) return;
  j.x = e.clientX; j.y = e.clientY;
  if (cubit && jari.size > 1) {
    const n = dua(); if (cubit.teks) return tulisan.cubit(n);
    perbesar(kaca.z * n.d / cubit.d, n.x, n.y); geser(n.x - cubit.x, n.y - cubit.y); cubit = n;
  } else if (seret && (seret.jalan || hypot(e.clientX - seret.x, e.clientY - seret.y) > 6)) {
    if (!seret.jalan) { seret.jalan = true; lupakan(); }
    geser(e.clientX - seret.x, e.clientY - seret.y); seret.x = e.clientX; seret.y = e.clientY;
  }
}, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => {
  if (!jari.delete(e.pointerId)) return;
  if (cubit || seret?.jalan) ketuk = false; // habis mencubit atau menggeser bukan berarti memilih benda
  if (!jari.size) cubit = null;
  seret = null;
}, true);
const point = e => { // posisi jari dalam titik area
  const c = $('view'), r = c.getBoundingClientRect(), k = Math.min(r.width / c.width, r.height / c.height), { w, h } = bidangnya(cur), W = c.width * k, H = c.height * k;
  return { x: (e.clientX - r.left - (r.width - W) / 2) / W * w, y: (e.clientY - r.top - (r.height - H) / 2) / H * h, k: W / w, sx: e.clientX, sy: e.clientY };
};
const radius = () => (0.01 + ($('size').value / 100) ** 2 * 0.17) * Math.max(cur.area.w, cur.area.h);
function ring(e) {
  const on = e && brush && brush !== MAGIC && cur?.area && !(e.type === 'pointerup' && e.pointerType !== 'mouse');
  $('ring').hidden = !on;
  if (!on) return;
  const d = 2 * radius() * point(e).k, s = $('stage').getBoundingClientRect();
  Object.assign($('ring').style, { width: d + 'px', height: d + 'px', left: e.clientX - s.left + 'px', top: e.clientY - s.top + 'px' });
}
let ketuk = false, stroke = null;
$('view').addEventListener('pointerdown', e => {
  if (!e.isPrimary) return;
  if (menunjuk) return netralkan(e);
  if (!brush || !cur.area) { ketuk = belah === null; if (bentuknya() && bentuknya().j !== 'terang' && belah === null && kaca.z === 1) { $('view').setPointerCapture(e.pointerId); angkat(e, 'tengah'); } return; }
  if (picking) return;
  $('view').setPointerCapture(e.pointerId);
  if (brush === MAGIC) { stroke = { path: [] }; return drag(e); }
  seen = spot === 'latar' ? null : spot;
  commit();
  const old = cur.part[spot]?.paint, paint = old ? old.slice() : new Int8Array(cur.area.w * cur.area.h);
  setPart(spot, { paint });
  stroke = { paint, last: null, cara: balik() ? -brush : brush };
  drag(e);
});
function drag(e) {
  ring(e);
  if (diseret) return seretMask(e);
  if (!stroke) return;
  if (stroke.path) { stroke.path.push(point(e)); return trace(stroke.path); }
  const p = point(e), a = stroke.last ?? p, r = radius(), n = Math.max(1, Math.ceil(hypot(p.x - a.x, p.y - a.y) / (r * 0.35)));
  for (let i = 1; i <= n; i++) Spots.dab(stroke.paint, cur.area.w, cur.area.h, a.x + (p.x - a.x) * i / n, a.y + (p.y - a.y) * i / n, r, stroke.cara);
  stroke.last = p;
  stroke.wet ??= requestAnimationFrame(() => { if (!stroke) return; stroke.wet = null; if (spot === 'latar') return tutupi(chosen()); if (view) putSpots(view, cur, spot); paint(true); });
}
$('sun').addEventListener('pointerdown', e => { $('sun').setPointerCapture(e.pointerId); commit(); $('undo').disabled = false; });
$('sun').addEventListener('pointermove', e => {
  if (!$('sun').hasPointerCapture(e.pointerId)) return;
  const { x, y } = point(e), { w, h } = cur.area, out = v => Math.min(1.15, Math.max(-0.15, v));
  moveSun(out(x / w), out(y / h));
});
$('sun').addEventListener('keydown', e => {
  const d = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
  if (d) { e.preventDefault(); if (!e.repeat) commit(); moveSun(cur.sun.x + d[0], cur.sun.y + d[1]); }
});
const segera = ms => { clearTimeout(kaca.nanti); if (Gpu.soft()) kaca.nanti = setTimeout(() => { if (cur && drawn && sisiLayar(drawn.now) !== drawn.sisi) paint(); }, ms); }; // tanpa GPU kanvasnya seukuran layar, jadi digambar ulang begitu ukurannya tidak berubah lagi
new ResizeObserver(() => { loncat?.cancel(); loncat = null; place(); sunSpot(); if (dari) terbang(); segera(250); }).observe($('stage'));

/* ---------- potong ---------- */
// Hitungannya di potong.js. Di halaman Potong fotonya utuh dengan bingkai di atasnya, di halaman lain yang kelihatan cuma isi bingkainya
const PENUH = { x: 0, y: 0, w: 1, h: 1 }, cropping = () => !$('crop').hidden;
const inView = () => cropping() ? PENUH : cur?.frame ?? PENUH; // bagian foto yang sedang kelihatan
// Zoom buat lihat-lihat (scroll atau cubit). Cuma tampilannya: fotonya tidak berubah. Semua yang ditaruh di atas foto ikut lewat lay()
function geser(dx, dy) {
  const v = $('view'), batas = (n, b) => Math.min(b, Math.max(-b, n));
  kaca.x = batas(kaca.x + dx, v.offsetWidth * (kaca.z - 1) / 2); kaca.y = batas(kaca.y + dy, v.offsetHeight * (kaca.z - 1) / 2);
  kaca.foto = cur; place(); sunSpot(); ring();
  segera(250);
}
function perbesar(z, px, py) { // titik di bawah kursor atau jari tetap di tempatnya
  const v = $('view'), s = $('stage').getBoundingClientRect(), x = px - s.left - v.offsetLeft - v.offsetWidth / 2, y = py - s.top - v.offsetTop - v.offsetHeight / 2;
  z = Math.min(5, Math.max(1, z));
  const r = z / kaca.z;
  kaca.x = x - r * (x - kaca.x); kaca.y = y - r * (y - kaca.y); kaca.z = z;
  geser(0, 0);
}
// Letak foto utuhnya di dalam panggung
function lay() {
  const kini = loncat?.currentTime; if (loncat) loncat.currentTime = LUWES.duration; // yang diukur letak akhirnya, bukan yang sedang bergerak
  const v = $('view').getBoundingClientRect(), s = $('stage').getBoundingClientRect();
  if (loncat) loncat.currentTime = kini;
  return { x: v.left - s.left, y: v.top - s.top, w: v.width, h: v.height };
}
function put(el, f) { const v = lay(); Object.assign(el.style, { left: v.x + f.x * v.w + 'px', top: v.y + f.y * v.h + 'px', width: f.w * v.w + 'px', height: f.h * v.h + 'px' }); }
function place() {
  const v = $('view'), f = inView(), w = v.offsetWidth, h = v.offsetHeight;
  if (kaca.foto !== cur || cropping()) Object.assign(kaca, { z: 1, x: 0, y: 0, foto: cur });
  let perbesaran = kaca.z;
  const besar = kaca.z > 1 ? `translate(${kaca.x}px,${kaca.y}px) scale(${kaca.z}) ` : '';
  $('stage').classList.toggle('besar', !!besar);
  if (Potong.penuh(f) || !w) { v.style.transform = besar; v.style.clipPath = ''; }
  else {
    const c = getComputedStyle($('stage')), W = $('stage').clientWidth - parseFloat(c.paddingLeft) * 2, H = $('stage').clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom);
    const k = Math.min(W / (w * f.w), H / (h * f.h), Math.max(1, v.width / w) * 1.5); // potongan kecil tidak dibesarkan sampai kelihatan burem
    perbesaran *= k;
    v.style.transform = besar + `translate(${(0.5 - f.x - f.w / 2) * w * k}px,${(0.5 - f.y - f.h / 2) * h * k}px) scale(${k})`;
    v.style.clipPath = `inset(${f.y * 100}% ${(1 - f.x - f.w) * 100}% ${(1 - f.y - f.h) * 100}% ${f.x * 100}%)`;
  }
  kaca.layar = w * perbesaran * devicePixelRatio; // selebar ini fotonya di layar, dalam piksel sungguhan
  tulisan.susun(); posenya?.susun();
  if (!$('alas').hidden) { put($('alas'), PENUH); $('alas').style.clipPath = v.style.clipPath; }
  if (cropping()) put($('cropbox'), cur?.frame ?? PENUH);
  garis();
}
// Yang dituju waktu rasionya dipilih: wajahnya sedikit di atas tengah, kalau tidak ada ya orang atau bendanya, kalau tidak ada juga ya tengah foto
function aim(p) {
  const face = p.light.face?.list, who = p.area?.list.find(m => m.id === 'subjek')?.mask, mid = k => face.reduce((t, f) => t + f[k], 0) / face.length;
  if (face?.length) return { x: mid('x'), y: h => mid('y') + h * 0.12 };
  let n = 0, x = 0, y = 0;
  if (who) for (let i = 0; i < who.length; i++) if (who[i] > 128) { n++; x += i % p.area.w; y += Math.floor(i / p.area.w); }
  if (!n || n < who.length * 0.004) return { x: 0.5, y: () => 0.5 };
  return { x: x / n / p.area.w, y: () => y / n / p.area.h };
}
const HINT = { '1:1': 'Pas untuk foto profil', '4:5': 'Pas untuk feed Instagram', '9:16': 'Pas untuk Story, Reels, TikTok', '16:9': 'Pas untuk YouTube, layar laptop' };
function cropUi() {
  const on = cropping(), f = cur.frame;
  $('app').classList.toggle('cut', on);
  $('cropbox').hidden = !on;
  $('compare').disabled = on;
  if (on && belah !== null) banding(null); // di halaman Potong dan waktu pakai kuas, garisnya ditutup
  requestAnimationFrame(() => { place(); if (jobs.size) working(); });
  if (!on) return;
  for (const b of $('ratios').children) b.setAttribute('aria-pressed', b.dataset.r === (f?.r ?? ''));
  reveal($('ratios'));
  cropSize();
}
function cropSize() {
  const { w, h } = cur.adj.jelas && crisp(cur) || cur, k = fullSize(w, h), out = Potong.piksel(cur.frame, Math.floor(w * k), Math.floor(h * k));
  $('zoom').hidden = !zoomable(cur);
  $('cropnote').replaceChildren(`${out.w} × ${out.h} piksel`, Object.assign(document.createElement('span'), { textContent: HINT[cur.frame?.r] ?? '' }));
}
$('ratios').replaceChildren(...['', Potong.BEBAS, ...Potong.RASIO].map(r => {
  const k = Potong.lebar(r) || 1.25, high = 20 / Math.max(1, k), b = btn('', () => {
    if ((cur.frame?.r ?? '') === r && !Potong.lebar(r)) return; // rasio yang sama dipencet lagi = balik ke ukuran terbesarnya
    commit();
    cur.frame = !r ? null : r === Potong.BEBAS ? { ...(cur.frame ?? PENUH), r } : Potong.muat(r, cur, aim(cur));
    ui(); paint();
  }), i = document.createElement('i');
  b.dataset.r = r; Object.assign(i.style, { width: 20 * Math.min(1, k) + 'px', height: high + 'px', marginBlock: (20 - high) / 2 + 'px' }); // tulisannya sejajar semua
  b.append(i, r ? r === Potong.BEBAS ? 'Bebas' : r : 'Penuh');
  return b;
}));
// Zoom tajam: potongan yang kecil dibesarkan dari piksel foto aslinya, jadi foto baru di sebelahnya. Perjelas di foto utuh tidak menolong, karena foto besar tidak dibesarkan lagi.
// Yang menentukan warnanya disalin dari foto asalnya, bukan dihitung dari potongannya, supaya warnanya tetap seperti yang tadi kelihatan
const zoomable = p => !Potong.penuh(p.frame) && Math.max(p.frame.w * p.w, p.frame.h * p.h) <= 2000; // lebih besar dari itu hasilnya hampir tidak bertambah
$('zoom').onclick = async () => {
  if (busy) return;
  const p = cur, f = p.frame;
  busy = true;
  working('open', 'Memotong foto');
  try {
    await areaReady(p);
    const bmp = await createImageBitmap(p.blob), c = Potong.piksel(f, bmp.width, bmp.height), out = Gpu.canvas(c.w, c.h);
    out.getContext('2d').drawImage(bmp, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h); bmp.close();
    const blob = await new Promise(ok => out.toBlob(ok, 'image/png')); Gpu.drop(out);
    if (!blob) throw sesak();
    const z = await read(new File([blob], p.name.replace(/_zoom$/, '') + '_zoom.png', { type: 'image/png' })), area = Spots.potong(p.area, z.src, f);
    // Letak wajah, matahari, dan silau dipindah ke letaknya di dalam potongan
    const x = v => (v - f.x) / f.w, y = v => (v - f.y) / f.h, { src, stats, light, map, area: luas, plan, clean, glare, wet, scene, dari, potong: q } = p;
    Object.assign(z, {
      induk: p, dari: dari ? { ...dari, neat: null } : { src, stats, light, map, area: luas, plan, clean, glare, wet, scene }, potong: q ? { x: q.x + f.x * q.w, y: q.y + f.y * q.h, w: f.w * q.w, h: f.h * q.h } : f,
      area, scanned: true, look: p.look, stats, light: Potong.cahaya(f, light), map: Engine.lightMap(z.src), frame: null,
      adj: { ...p.adj, wajah: 0 }, teks: Teks.potong(p.teks, f, p), part: bagiannya(p, area, f), gaya: p.gaya, tuned: p.tuned, pick: p.pick, scene, saran: p.saran, dose: p.dose, wet,
      sun: p.sun && { ...p.sun, x: x(p.sun.x), y: y(p.sun.y) }, plan: plan && airnya(plan, f),
    });
    if (glare) { const [map, w, h] = petik(glare.map, glare.w, glare.h, f); z.glare = { ...glare, map, w, h }; }
    if (p.jauh) { const [d, w, h] = petik(p.jauh.d, p.jauh.w, p.jauh.h, f, 1); z.far = Promise.resolve(z.jauh = { w, h, d }); }
    const cahaya = sunMap(p);
    if (cahaya) { const [px, w, h] = petik(cahaya.px, cahaya.w, cahaya.h, f); z.beam = { sun: z.sun, map: { ...cahaya, px, w, h, x: z.sun.x, y: z.sun.y, jarak: area.jarak } }; }
    if (p.body) { // yang tetap tajam waktu latarnya dikaburkan
      z.body = { ...p.body, x: x(p.body.x), y: y(p.body.y), w: p.body.w / f.w, h: p.body.h / f.h }; z.bodykey = kuncinya(z);
      if (p.body.soft?.px.length > 1) { const [px, w, h] = petik(p.body.soft.px, p.body.soft.w, p.body.soft.h, f, 1); z.body.soft = { w, h, px }; }
      if (p.body.pijar) { const [px, w, h] = petik(p.body.pijar.px, p.body.pijar.w, p.body.pijar.h, f); z.body.pijar = { ...p.body.pijar, w, h, px }; }
    }
    if (p.dasar) { const [m, w, h] = petik(p.dasar.m, p.dasar.w, p.dasar.h, f, 1); z.dasar = { w, h, m, ada: p.dasar.ada }; }
    if (p.noda) z.noda = { ...p.noda, n: 0, daerah: p.noda.daerah.map(d => ({ ...d, x: x(d.x), y: y(d.y), w: d.w / f.w, h: d.h / f.h })) };
    z.adj.jelas = tiny(z) ? 100 : 80;
    commit();
    photos.splice(photos.indexOf(p) + 1, 0, z);
    tab(null);
    select(z);
    if (z.light.face?.list.length) tip('face');
    findSpots();
  } catch (e) { toast(alasan(e, 'Potongannya gagal dibesarkan. Coba sekali lagi'), true); console.error(e); }
  busy = false;
  working('open', '');
};
// Isi satu peta di bagian yang dipotong saja. n = banyaknya angka per titik
function petik(map, w, h, f, n = 4) {
  const c = Potong.piksel(f, w, h), out = new map.constructor(c.w * c.h * n);
  for (let j = 0; j < c.h; j++) out.set(map.subarray(((c.y + j) * w + c.x) * n, ((c.y + j) * w + c.x + c.w) * n), j * c.w * n);
  return [out, c.w, c.h];
}
// Setelan per bagian yang masih ada di potongannya. Sapuan kuasnya ikut, ukurannya menyesuaikan area yang baru
function bagiannya(p, area, f) {
  const isi = {}, { w, h } = p.area;
  for (const [id, m] of Object.entries(p.part)) {
    const paint = m.paint && Spots.petik(m.paint, w, h, f, area.w, area.h);
    const { bentuk: b } = m, k = Math.max(w, h) / Math.max(f.w * w, f.h * h); // bentuknya ikut pindah ke letaknya di potongan
    if (id === 'latar' || area.list.some(a => a.id === id) || paint?.some(Boolean)) isi[id] = { ...m, paint, ...(b && { bentuk: b.j === 'terang' ? b : { ...b, x: (b.x - f.x) / f.w, y: (b.y - f.y) / f.h, rx: b.rx * k, ...(b.ry && { ry: b.ry * k }) } }) };
  }
  return isi;
}
// Air yang sudah dikenali di foto utuhnya: dari potongannya saja kabutnya salah kira, dan butiran di badan tidak ketahuan
function airnya(plan, f) {
  const [speck, w, h] = petik(plan.speck, plan.w, plan.h, f), besar = ['map', 'tone', 'dekat', 'gate'].map(n => [n, petik(plan[n], plan.W, plan.H, f)]), [, [, W, H]] = besar[0];
  return { ...plan, speck, w, h, W, H, ...Object.fromEntries(besar.map(([n, [map]]) => [n, map])), skala: (plan.skala ?? 1) * Math.max(plan.w, plan.h) / Math.max(w, h) };
}
function cropAll() {
  commit();
  const r = cur.frame && cur.frame.r, k = r && (Potong.lebar(r) || cur.frame.w * cur.w / (cur.frame.h * cur.h));
  for (const p of photos) if (p !== cur) p.frame = r ? Potong.muat(r, p, aim(p), k) : null;
  ui(); toast(r ? 'Semua foto dipotong dengan rasio ini, letaknya menyesuaikan' : 'Semua foto kembali penuh');
}
let grab = null; // bingkai yang sedang digeser
function moveFrame(f) { cur.frame = f; place(); cropSize(); if (cur.adj.vignette || cur.adj.gradasi || cur.adj.butiran) paint(true); }
$('cropbox').addEventListener('pointerdown', e => {
  if (!e.isPrimary) return;
  e.preventDefault(); $('cropbox').focus({ preventScroll: true }); $('cropbox').setPointerCapture(e.pointerId);
  const [hx, hy] = (e.target.dataset.h ?? '0,0').split(',').map(Number);
  grab = { hx, hy, x: e.clientX, y: e.clientY, from: cur.frame, moved: false };
});
$('cropbox').addEventListener('pointermove', e => {
  if (!grab || !$('cropbox').hasPointerCapture(e.pointerId)) return;
  const { hx, hy, from } = grab, v = lay(), k = cur.w / v.w, dx = (e.clientX - grab.x) * k, dy = (e.clientY - grab.y) * k;
  if (!grab.moved) {
    if (hypot(e.clientX - grab.x, e.clientY - grab.y) < 3 || !hx && !hy && !from) return;
    grab.moved = true; commit(); $('undo').disabled = false; $('redo').disabled = true; $('cropbox').classList.add('on');
  }
  moveFrame(Potong.geser(from ?? { ...PENUH, r: Potong.BEBAS }, hx, hy, dx, dy, cur, 64 * k));
});
for (const t of ['pointerup', 'pointercancel']) $('cropbox').addEventListener(t, () => { const m = grab?.moved; grab = null; $('cropbox').classList.remove('on'); if (m) { ui(); paint(); } });
// Papan ketik: panah menggeser, + dan - mengubah ukurannya
$('cropbox').addEventListener('keydown', e => {
  const d = { ArrowLeft: [0, 0, -1, 0], ArrowRight: [0, 0, 1, 0], ArrowUp: [0, 0, 0, -1], ArrowDown: [0, 0, 0, 1], '+': [1, 1, 1, 1], '=': [1, 1, 1, 1], '-': [1, 1, -1, -1] }[e.key];
  if (!d || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); if (!e.repeat) commit();
  const s = Math.max(cur.w, cur.h) * 0.01;
  moveFrame(Potong.geser(cur.frame ?? { ...PENUH, r: Potong.BEBAS }, d[0], d[1], d[2] * s, d[3] * s, cur, s * 8));
  ui(); paint();
});
$('view').addEventListener('pointermove', drag);
for (const t of ['pointerup', 'pointercancel']) $('view').addEventListener(t, lepasMask);
$('view').addEventListener('pointerleave', () => ring());
$('view').addEventListener('pointerup', e => {
  if (stroke?.path) { const { path } = stroke, { x, y } = path[0]; stroke = null; return x < 0 || y < 0 || x >= cur.area.w || y >= cur.area.h ? trace() : magic(path); }
  if (stroke) { stroke = null; if (spot === 'latar') kupas(cur); else if (view) putSpots(view, cur, spot); ui(); paint(); return ring(e); }
  if (ketuk && !$('teks').hidden) return tulisan.lepas(); // mengetuk fotonya = selesai dengan tulisan itu
  if (!ketuk || !cur.area || $('latar').offsetParent && tanpa(cur)) return;
  const { x, y } = point(e), { w, h, list } = cur.area, i = Math.floor(y) * w + Math.floor(x);
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const at = Object.fromEntries(list.filter(m => m.id !== 'cahaya' && m.id !== 'pinggir').map(m => [m.id, m.mask[i] / 255]));
  for (const id in cur.part) if (id !== 'latar') at[id] = (at[id] ?? 0) + (cur.part[id].paint?.[i] ?? 0) / 127 + (id.startsWith('kuas') ? 0.01 : 0);
  const best = Object.keys(at).filter(id => berbentuk(id) === (alat === 'mask')).sort((a, b) => at[b] - at[a])[0]; // yang bisa diketuk cuma isi halamannya
  if (at[best] > 0.3) { if ($('spots').hidden) tab('spots'); pick(best); }
});
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { ketuk = false; if (stroke?.path) trace(); stroke = null; });
addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.target.closest?.('dialog, #q, .ketik, #teksisi')) { e.preventDefault(); e.shiftKey ? redo() : undo(); }
});

const PICK = { fileref: f => setRef(f[0]), fileref2: f => setRef(f[0]), filepic: addPhotos };
for (const id in PICK) $(id).onchange = () => { const f = [...$(id).files]; $(id).value = ''; PICK[id](f); };
addEventListener('dragover', e => {
  e.preventDefault();
  for (const s of [$('slotref'), $('slotpic')]) s.classList.toggle('over', s.contains(e.target));
});
addEventListener('drop', e => {
  e.preventDefault();
  for (const s of [$('slotref'), $('slotpic')]) s.classList.remove('over');
  const f = [...e.dataTransfer.files];
  if (f.length && f.every(x => Lut.is(x.name))) return addLuts(f);
  $('slotref').contains(e.target) || $('look').contains(e.target) ? setRef(f[0]) : addPhotos(f);
});

/* ---------- simpan ---------- */

// Tunggu pengenalan bagian selesai supaya hasil simpan sama dengan layar
async function areaReady(p) { while ((todo(p) || digarap === p) && !spotFail) { findSpots(); await new Promise(ok => setTimeout(ok, 200)); } }
async function exportJpg(p, png) {
  await grain(p);
  await cantik(p);
  await sharpen(p);
  await faces(p);
  await areaReady(p);
  await clearWater(p);
  if (hazy(p)) await sunlight(p);
  await figure(p);
  await kupas(p);
  await used(p).face;
  const open = b => b ? createImageBitmap(b) : null, sharp = p.adj.jelas ? crisp(p) : null;
  // Memorinya tidak cukup untuk ukuran penuh: dibuka lebih kecil, daripada tidak tersimpan sama sekali. Ukurannya ditulis di pesannya
  const besar = async () => { for (const k of [1, 0.7, 0.5]) try { return await createImageBitmap(p.blob, k < 1 ? { resizeWidth: Math.round(p.w * k), resizeQuality: 'high' } : undefined); } catch (e) { if (k === 0.5) throw e; } };
  const bmp = await besar(), clean = await open(p.adj.noise && p.clean?.blob), fine = await open(sharp?.blob), { w, h } = sharp ?? { w: bmp.width, h: bmp.height };
  const r = new Engine.Renderer(document.createElement('canvas'));
  try {
    let k = Math.min(fullSize(w, h), r.maxSide / Math.max(w, h));
    for (let i = 0; i < 4; i++, k *= 0.75) {
      const W = Math.floor(w * k), H = Math.floor(h * k);
      let src = clean ? mixed(bmp, clean, p.adj.noise / 100, W, H) : bmp;
      if (fine) src = mixed(src, fine, p.adj.jelas / 100, W, H); else if (k < 1 && !clean) src = Engine.fit(bmp, Math.max(W, H));
      const buang = terkupas(p);
      if (src === bmp && (mulus(p) || buang)) src = Gpu.resized(bmp, W, H);
      if (mulus(p)) Noda.pasang(src, p.noda, p.adj);
      const potong = buang && await Latar.tajam(src, buang);
      const u = used(p);
      try { src = neat(p, src, p.gaya.ref?.look); } catch { continue; } // coba lagi lebih kecil
      r.setImage(src, u.map);
      if (r.gl.drawingBufferWidth !== src.width || r.gl.drawingBufferHeight !== src.height) continue;
      const sp = spotsOf(p);
      if (sp) putSpots(r, p);
      r.setSun(sunMap(p));
      r.body = p.body;
      r.frame = p.frame;
      r.draw(lutOf(p), p.adj, guardSkin(p), false, u.light.fill, sp);
      const err = r.gl.getError();
      const c = Potong.piksel(p.frame, src.width, src.height), whole = Potong.penuh(p.frame) && !buang && !p.teks, out = whole ? r.canvas : Gpu.canvas(c.w, c.h), x = whole || out.getContext('2d');
      if (!whole) x?.drawImage(r.canvas, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
      if (buang && x) Latar.pasang(x, potong, WARNA[p.part.latar.warna] ?? (png ? null : '#fff'), -c.x, -c.y, src.width, src.height);
      if (p.teks && x) await Teks.pasang(x, p.teks, -c.x, -c.y, src.width, src.height);
      const blob = err || !x ? null : await new Promise(ok => out.toBlob(ok, png ? 'image/png' : 'image/jpeg', 0.95));
      if (blob) return { blob, w: out.width, h: out.height };
    }
    throw sesak('menyimpan ');
  } finally { bmp.close(); clean?.close(); fine?.close(); r.free(); }
}
// Nama unduhan: Rupafoto_<nama foto asal>.jpg, atau .png. Awalan lama dibuang dulu, supaya hasil yang diedit lagi tidak jadi dobel
const namaBerkas = (asal, blob) => `Rupafoto_${asal.replace(/^(Rupafoto_)+/, '').slice(0, 60)}.${blob?.type === 'image/png' ? 'png' : 'jpg'}`;
const deliver = async (blob, filename) => window.__TAURI__.core.invoke('simpan', new Uint8Array(await blob.arrayBuffer()), { headers: { nama: encodeURIComponent(filename) } });
const GAGAL = 'Fotonya gagal disimpan, kemungkinan memorinya penuh. Tutup tab lain, lalu coba lagi';
async function save(list, png) {
  if (busy) return;
  busy = true;
  $('save').disabled = $('saveall').disabled = true;
  const lepas = tanda('menyimpan foto');
  try {
    let last;
    for (let i = 0; i < list.length; i++) {
      toast(list.length > 1 ? `Menyimpan foto ${i + 1} dari ${list.length}` : 'Menyimpan foto', false, true);
      last = await exportJpg(list[i], png);
      await deliver(last.blob, namaBerkas(list[i].name, last.blob));
      if (!list[i].pintar?.langkah.some(l => l.on)) learn(list[i]); // yang dipilih RupaMind bukan selera orangnya
      halamanPintar?.titip(list[i]);
    }
    beres($('save')); toast(list.length > 1 ? `${list.length} foto ${letak.toLowerCase().replace('download', 'Download')}` : `${letak}, ${last.w} × ${last.h} piksel`);
  } catch (e) {
    console.error(e);
    toast(e.code === 'declined' ? 'Penyimpanan dibatalkan' : alasan(e, GAGAL), e.code !== 'declined');
  }
  lepas();
  busy = false;
  $('save').disabled = $('saveall').disabled = false;
}
// Simpan menanyakan formatnya dulu. Yang latarnya tembus pandang disarankan PNG, karena JPG tidak mengenal tembus pandang. Gabung foto memakai kotak yang sama
let sesudahFormat;
function tanyaFormat(pakai, bening, n = 1) {
  sesudahFormat = pakai;
  $('judulformat').textContent = n > 1 ? `Simpan ${n} foto sebagai` : 'Simpan sebagai';
  $('ketjpg').textContent = bening ? 'Latarnya jadi putih' : 'Ringan, bisa dibuka di mana saja';
  $('ketpng').textContent = bening ? 'Latarnya tetap transparan' : 'Kualitas penuh, ukurannya lebih besar';
  $('jpg').classList.toggle('main', !bening); $('png').classList.toggle('main', bening);
  $('format').showModal();
  $(bening ? 'png' : 'jpg').focus();
}
function format(list) {
  if (!busy) tanyaFormat(png => save(list, png), list.some(p => tanpa(p) && !p.part.latar.warna), list.length);
}
$('save').onclick = () => format([cur]);
$('saveall').onclick = () => format(photos);
for (const id of ['jpg', 'png']) $(id).onclick = () => { $('format').close(); sesudahFormat(id === 'png'); };
$('format').onclick = e => { const k = $('format').getBoundingClientRect(); if (e.clientY && (e.clientX < k.left || e.clientX > k.right || e.clientY < k.top || e.clientY > k.bottom)) $('format').close(); }; // ketukan di luar kotaknya
const hasil = () => { hidup = false; tampil = null; gambar(); return $('view'); };
const tulisan = Teks.Ui({ $, foto: () => cur, commit, ui, letak: lay, bingkai: inView, rapat: () => kaca.layar ?? 0, garis, buka: () => tab('teks'), slide, tulis, toast, alasan, hasil });

// Panduan (tur/tur.js) ditawarkan sekali di tiap browser. Foto contohnya tidak pernah tercampur dengan foto orangnya
const tur = diminta => {
  const k = kept, cocok = () => { kind = gayaTadi = COCOK; cari = $('q').value = ''; }; // sebelum dan sesudah panduan, halaman Filter mulai dari Cocok
  return Gudang.skrip('tur9.js').then(() => Tur({ foto: Gudang.angka, lab: Mesin.lab, pintar: cerdas, pose: ambilPose, buka: f => { cocok(); return addPhotos(f); }, tiru: f => setRef(f, true), gabung: gabung.contoh, tutup: async () => {
    if (busy && !k) return location.reload(); // tidak perlu menunggu foto contohnya selesai dihitung
    await idle(); if (cur) $('back').onclick(); kept = k; cocok(); gabung.pulang(); ui();
  } }, diminta));
};
$('tur').onclick = () => tur(true).catch(e => toast(e.message, true));
// Sesudah halamannya selesai dimuat. Sebelum itu, turnya yang gagal diambil dikira halamannya yang rusak
addEventListener('load', () => { try { if (!location.hash && !localStorage.getItem('rupafoto-tur')) tur().catch(() => {}); } catch {} });
const RupaMind = OtakRupa({ ALAMI, BEAM, PAKET, berwarna, bisa, breathe, diatur, distance, hemat, ikutkan, kuat, pasang, patokan, refOf, sceneOf, setting, takar, used, working, get cur() { return cur; }, get gagal() { return gagalPasang; } });
const gabung = GabungUi({ otak: RupaMind, palet: Teks.palet, kotak, tulis, decode, flat, toast, working, breathe, deliver, namaBerkas, tanyaFormat, letak, beres, alasan, gagalBuka, GAGAL, edit: f => { photos = []; cur = null; past = []; future = []; return addPhotos([f]); } });

// Nomor versinya ada di index.html dan naik tiap deploy. Halaman lama yang masih terbuka di HP diberi tahu kalau sudah ada yang baru
const ver = $('ver').textContent, newest = async () => {
  if (document.hidden) return;
  const now = (await fetch('./', { cache: 'no-store' }).then(r => r.text()).catch(() => '')).match(/id="ver">(v[\d.]+)/)?.[1];
  if (now && now !== ver) $('ver').textContent = `${ver}, sudah ada ${now}. Muat ulang halamannya`;
};
document.addEventListener('visibilitychange', newest); newest();

ui();
{
  let tadi; try { tadi = sessionStorage.getItem('kerja'); } catch {}
  if (tadi) {
    toast(`Tadi halamannya ditutup perangkat selagi ${tadi.toLowerCase()}, biasanya karena memorinya penuh. Tutup aplikasi lain, lalu coba lagi`, true, 15000);
    
  }
  catat();
}
// Hitungan "webnya dibuka" buat jatah bulanan server. Isinya kosong, dan tidak ditunggu
// Hurufnya menyusul, supaya halamannya tidak pernah menunggu. Kalau gagal dipakai huruf bawaan perangkat
Gudang.angka('inter.woff2').then(b => new FontFace('Inter', b, { weight: '400 600' }).load()).then(f => document.fonts.add(f)).catch(e => console.warn('Huruf', e));
// Yang berat disiapkan duluan: rumus warna begitu halamannya terbuka, model pengenal foto begitu orangnya mulai memilih foto
setTimeout(() => { try { view ??= new Engine.Renderer($('view')); if (!cur) Engine.warm(view); Engine.warm(Engine.tester()); } catch (e) { if (e.message !== 'webgl') console.warn('Belum bisa disiapkan', e); } }, 300); // tanpa GPU baru jadi masalah waktu fotonya dibuka, dan dilaporkan di sana (paint)
// Foto di halaman awal: sebelum dan sesudahnya hasil web ini sendiri (filter Golden Haze)
Promise.all(['pendaki', 'emas2'].map(n => Gudang.angka(n + '.webp'))).then(async l => {
  const g = [...$('pamer').querySelectorAll('img')]; await Promise.all(g.map((x, i) => { x.src = URL.createObjectURL(new Blob([l[i]], { type: 'image/webp' })); return x.decode(); })); $('pamer').className = 'ada';
}).catch(() => {});
$('pamer').onpointermove = e => { const k = $('pamer').getBoundingClientRect(); $('pamer').style.setProperty('--x', Math.min(96, Math.max(4, (e.clientX - k.left) / k.width * 100)) + '%'); };
for (const id of ['fileref', 'filepic']) $(id).addEventListener('click', () => Saraf.warm('peta', 'muka', 'orang'), { once: true });
for (const id in PICK) if ($(id).files.length) $(id).onchange(); // dipilih sebelum webnya selesai dimuat
if (/^#(mixopen|dobel)$/.test(location.hash)) { $('mixopen').click(); if (location.hash === '#dobel') $('mixmode').children[1].click(); }
}

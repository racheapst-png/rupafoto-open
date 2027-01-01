// Layar Gabung foto. Tiga cara: "tempel" (bawaan: orangnya dipotong lalu ditaruh di latar lain, racikannya di tempel.js),
// "dobel" (Double exposure: foto kedua mengisi bagian gelap foto pertama seperti di kamera, racikannya di dobel.js), dan
// "ai" (tombol Dreamscape: badannya diisi pemandangan, racikannya di gabung.js). app = alat bersama dari app.js: { kotak, tulis, decode, toast, working, breathe, deliver, edit }
const GabungUi = app => {
  const nama = blob => { const s = new Date().toLocaleString('sv').replace(/\D/g, ''); return app.namaBerkas(`Gabung_${s.slice(0, 8)}-${s.slice(8)}`, blob); };
  const $ = id => document.getElementById(id);
  const IDS = ['orang', 'badan', 'latar'], DIAL = [['gunung', 'Isi badan'], ['kabut', 'Kabut'], ['cahaya', 'Cahaya'], ['warna', 'Warna'], ['isi', 'Terang foto 2'], ['asli', 'Warna foto 1'], ['gelap', 'Pekat foto 1'], ['alas', 'Warna latar'], ['ukuran', 'Ukuran']];
  const MILIK = { tempel: ['ukuran'], dobel: ['isi', 'asli', 'gelap', 'alas', 'ukuran'], ai: ['gunung', 'kabut', 'cahaya', 'warna', 'ukuran'] }; // geseran tiap cara, yang pertama terbuka duluan di HP
  const KEY = { orang: 'o', badan: 'a', latar: 'b' }, WHO = { orang: 'orang', badan: 'isi badan', latar: 'latar' }, FOTO = { orang: 'foto 1', latar: 'foto 2' }; // tiap foto punya geseran dan ukuran sendiri: ox, oy, os, dst.
  const NAMA = { orang: 'Memotong orangnya', badan: 'Membaca pemandangannya', latar: 'Menyiapkan latarnya' }, DOBEL = { ox: 0, oy: 0, os: 50, bx: 0, by: 0, bs: 0, isi: 50, asli: 0, gelap: 30, alas: '#ffffff' }, TEMPEL = { ox: 0, oy: 0, os: 50, bx: 0, by: 0, bs: 50 };
  // pic = foto yang sudah jadi, calon = yang baru dipilih dan masih dibaca (gambar kecilnya sudah ditampilkan). mode = cara yang tampil, mau = cara yang diminta
  let pic = {}, calon = {}, mode = 'tempel', mau = 'tempel', kT = { ...TEMPEL }, kD = { ...DOBEL }, k = { ...Gabung.DEF }, pas = { ...Gabung.DEF }, ahli = pas, on = false, active = 'gunung', chosen = 'orang', view = null, last = null, wet = 0, saving = false, diatur = [], tertulis = '', antre = Promise.resolve(), sibuk = 0;
  let sentuh = new Set(); const told = {}; // sentuh = geseran yang sudah diatur sendiri, editornya tidak menimpa
  const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`, geser = () => ({ ai: k, dobel: kD, tempel: kT })[mode], ahliD = () => ({ ...DOBEL, asli: pic.orang?.d?.cara === 'potong' ? 50 : 0 }), awalD = () => app.otak.biasa('dobel', ahliD()), layar = () => $(mode === 'ai' ? 'mixview' : 'mixtempel');
  const ready = () => mode === 'dobel' ? !!(pic.orang?.d && pic.latar?.dua) : mode === 'ai' ? !!(pic.orang?.ai && pic.latar?.scene && (!pic.badan || pic.badan.scene)) : !!(pic.orang?.cut && pic.latar?.L && pic.latar.untuk === pic.orang.cut);
  // Takaran Double exposure dari gesernya. Ukuran foto kedua 0 = pas memenuhi, 100 = empat kali lebih besar. Ukuran foto pertama 50 = seperti aslinya
  const dosis = () => ({ x: kD.bx, y: kD.by, z: 2 ** (kD.bs / 50), ax: kD.ox, ay: kD.oy, az: 2 ** ((kD.os - 50) / 30), latar: kD.alas, isi: (kD.isi - 50) / 25 + pic.latar.stop, warna: kD.asli / 100, gelap: (kD.gelap - 30) / 100 });
  const parts = () => ({ P: pic.orang.ai, A: (pic.badan ?? pic.latar).scene, B: pic.latar.scene });

  $('mixchips').innerHTML = DIAL.map(([id, n]) => `<button data-k="${id}">${icon({ gunung: 'gunung', kabut: 'kabut', cahaya: 'sinar', warna: 'saturation', isi: 'exposure', asli: 'saturation', gelap: 'black', alas: 'latar', ukuran: 'jelas' }[id])}${n}</button>`).join('');
  $('mixrows').innerHTML = DIAL.map(([id, n]) => `<div class="row" data-k="${id}"><label for="m-${id}">${n}</label>${id === 'alas' ? '<div class="palet" id="mixwarna" role="group" aria-label="Warna latar"></div><label class="btn lain" id="mixlain"><i></i><input type="color" id="m-alas" aria-label="Pilih warna lain"></label>' : `${app.kotak(`mo-${id}`, `m-${id}`, n)}<input type="range" id="m-${id}" min="0" max="100">`}</div>`).join('');
  const warnai = app.palet($('mixwarna'), $('mixlain'), w => { kD.alas = w; ui(); });

  // Editor otomatis (cara AI): takaran yang pas untuk foto-foto ini jadi titik awal, juga tujuan tombol Balikin
  function takar() {
    try { pas = app.otak.biasa('ai', ahli = { ...Gabung.DEF, ...Gabung.atur(view ??= new Gabung.Renderer($('mixview')), parts(), Gabung.DEF) }); } catch (e) { console.warn('Tidak bisa diatur otomatis', e); return; }
    for (const x of ['gunung', 'kabut', 'cahaya', 'warna', 'terang']) if (!sentuh.has(x)) k[x] = pas[x];
  }
  function paint() {
    wet ||= requestAnimationFrame(() => {
      wet = 0;
      if (!on || !ready()) return;
      try {
        const side = Math.min(1500, Math.max(700, $('mixstage').clientHeight * Math.min(2, devicePixelRatio)));
        if (mode === 'ai') { view ??= new Gabung.Renderer($('mixview')); last = view.draw(parts(), k, side); k.bx = last.slide; }
        else if (mode === 'dobel') { const c = Dobel.gambar(pic.orang.d.kecil, pic.latar.dua, pic.orang.d, dosis()), v = $('mixtempel'); v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); last = { asp: c.width / c.height }; Gpu.drop(c); }
        else { last = Tempel.gambar($('mixtempel'), pic.orang.cut, pic.latar.L, kT, side); Object.assign(kT, last.geser); }
        frame();
      } catch (e) { console.error(e); app.toast(app.alasan(e), true); }
    });
  }
  // Bingkai foto yang sedang dipilih, dipotong ke tepi gambarnya. Meredup kalau didiamkan supaya hasilnya kelihatan bersih
  let rest;
  function frame() {
    if (!last.box) return; // Double exposure tidak memakai bingkai: yang digeser foto yang dipilih di panelnya
    $('mixbox').classList.add('on'); clearTimeout(rest); rest = setTimeout(() => $('mixbox').classList.remove('on'), 2500);
    const [x, y, w, h] = last.box[chosen], c = layar().getBoundingClientRect(), s = $('mixstage').getBoundingClientRect(), a = v => Math.min(last.asp - 0.012, Math.max(0.012, v)), b = v => Math.min(0.988, Math.max(0.012, v)), l = a(x), t = b(y), H = c.height;
    Object.assign($('mixbox').style, { left: c.left - s.left + l * H + 'px', top: c.top - s.top + t * H + 'px', width: Math.max(24, (a(x + w) - l) * H) + 'px', height: Math.max(24, (b(y + h) - t) * H) + 'px' });
  }
  const choose = id => { chosen = id; ui(); };
  function ui() {
    const live = on && ready(), ai = mode === 'ai', dua = mau === 'dobel', milik = MILIK[mode], siapa = mode === 'dobel' ? FOTO : WHO;
    if (!ai && chosen === 'badan') chosen = 'latar';
    $('app').classList.toggle('mixing', on);
    $('mix').hidden = !on || live; $('mixstage').hidden = $('mixpanel').hidden = $('mixsave').hidden = !live; $('mixback').hidden = !on;
    $('mixview').hidden = !ai; $('mixtempel').hidden = ai; $('mixbox').hidden = mode === 'dobel';
    // Caranya bisa dipilih sebelum fotonya, jadi pilihannya pindah ke layar yang sedang tampil, dan sebutan fotonya ikut caranya
    if (tertulis !== (tertulis = live + mau + mode)) {
      (live ? $('mixminis') : $('mixpilih')).before($('mixmode'));
      $('mixjudul').textContent = dua ? 'Double exposure' : mode === 'ai' ? 'Dreamscape' : 'Ganti latar foto kamu';
      for (const [id, n, isi] of dua ? [['orang', 'Foto 1, bentuknya', 'Orang, atau benda di alas putih'], ['latar', 'Foto 2, isinya', 'Muncul di bagian gelap foto 1']] : [['orang', 'Foto orang', 'Yang orangnya kelihatan jelas'], mode === 'ai' ? ['latar', 'Pemandangan', 'Mengisi badan dan latarnya'] : ['latar', 'Latar baru', 'Dipasang di belakang orangnya']]) {
        const [, judul, ket] = $('mix-' + id).children; judul.textContent = n; ket.textContent = isi;
        $('mini-' + id).children[1].textContent = mode === 'dobel' ? n.slice(0, 6) : id === 'orang' ? 'Orang' : 'Latar';
      }
    }
    for (const b of $('mixmode').children) b.setAttribute('aria-pressed', b.dataset.m === mau);
    for (const id of IDS) for (const el of [$('mix-' + id), $('mini-' + id)]) {
      if (!el) continue;
      const mini = el.id === 'mini-' + id, f = calon[id] ?? pic[id] ?? (mini && id === 'badan' ? calon.latar ?? pic.latar : null), url = f?.thumb; // isi badan yang kosong memakai latarnya
      el.classList.toggle('has', !!url);
      if (mini) el.setAttribute('aria-pressed', id === chosen);
      let img = el.querySelector('img');
      if (!url) img?.remove(); else { if (!img) { img = new Image(); img.alt = ''; el.append(img); } img.src = url; }
    }
    $('mini-badan').hidden = !ai; $('mixchips').hidden = milik.length < 2;
    if (!milik.includes(active)) active = milik[0];
    for (const el of [...$('mixchips').children, ...$('mixrows').children]) {
      const at = el.dataset.k === active; el.hidden = !milik.includes(el.dataset.k);
      if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', at); else el.classList.toggle('on', at);
    }
    const g = geser();
    const mula = ai ? pas : mode === 'dobel' ? awalD() : TEMPEL, ukur = KEY[chosen] + 's'; warnai(kD.alas);
    for (const id of milik) if (id !== 'alas') { const v = g[id === 'ukuran' ? ukur : id], m = $('m-' + id); m.value = v; m.style.setProperty('--zero', (mula[id === 'ukuran' ? ukur : id] ?? 50) / 100); app.tulis('mo-' + id, Math.round(v)); }
    $('mixrows').lastChild.firstChild.textContent = 'Ukuran ' + siapa[chosen];
    $('mixswap').textContent = 'Ganti ' + (chosen === 'badan' ? 'isinya' : siapa[chosen]);
    $('mixreset').disabled = Object.entries(g).every(([x, v]) => v === mula[x] || Math.abs(v - mula[x]) < 1e-6);
    if (live) paint();
  }

  /* ---------- membaca foto ---------- */
  // Fotonya dibuka ulang kalau dibutuhkan lagi, supaya memori HP tidak ditahan dua salinan ukuran penuh
  async function sumber(p) {
    if (!p.src) { const { bmp } = await app.decode(p.file); p.src = Engine.fit(bmp, 4096); bmp.close(); }
    return p.src;
  }
  // Yang belum dihitung supaya cara m bisa digambar. Hasilnya disimpan di fotonya, jadi pindah cara tidak menghitung ulang
  const perlu = (id, p, m, orang) => m === 'dobel' ? (id === 'orang' ? !p.d : id === 'latar' && !p.dua) : m === 'ai' ? (id === 'orang' ? !p.ai : !p.scene) : id === 'orang' ? !p.cut : id === 'latar' && !!orang?.cut && p.untuk !== orang.cut;
  async function olah(id, p, m, orang) {
    const src = await sumber(p);
    if (m === 'dobel') {
      const c = Engine.fit(app.flat(src), 1200);
      if (id === 'orang') p.d = { ...await Dobel.siap(c, async s => { const r = await Latar.cari(s, await Orang.read(s), true, 64, 64); return r.ada && r; }), kecil: c };
      else { p.dua = c; p.stop = Dobel.stop(c); }
    } else if (m !== 'ai') { if (id === 'orang') p.cut = await Tempel.potong(src, p.file.peta); else { p.L = Tempel.latar(orang.cut, src); p.untuk = orang.cut; } }
    else if (id === 'orang') p.ai = await Gabung.person(src, t => app.working('gabung', `Fotonya kecil, ditajamkan dulu ${Math.round(t * 100)}%`));
    else p.scene = await Gabung.scene(src);
  }
  // Dikerjakan satu per satu. Foto lama tetap tampil sampai yang baru jadi, jadi ganti latar tidak melompat ke layar pilih foto
  function kerja(id, p) {
    const kali = giliran;
    sibuk++;
    antre = antre.then(async () => {
      if (kali !== giliran) { sibuk--; return; }
      const m = mau;
      try {
        const baru = p ? { ...pic, [id]: p } : pic;
        for (const x of IDS) if (kali === giliran && baru[x] && perlu(x, baru[x], m, baru.orang)) { (baru.orang ?? baru[x]).file.siap || app.working('gabung', NAMA[x]); await app.breathe(); await olah(x, baru[x], m, baru.orang); }
        if (kali !== giliran) return;
        pic = baru; mode = m;
        if (p && !pinjam) for (const [g, d] of [[kT, TEMPEL], [k, Gabung.DEF], [kD, DOBEL]]) for (const c of 'xys') if (KEY[id] + c in g) g[KEY[id] + c] = d[KEY[id] + c];
        if (m === 'dobel') for (const x of ['isi', 'asli', 'gelap']) if (!sentuh.has(x)) kD[x] = awalD()[x];
        const tanda = mode === 'ai' && ready() ? [pic.orang.ai, (pic.badan ?? pic.latar).scene, pic.latar.scene] : null;
        if (tanda?.some((v, i) => v !== diatur[i])) { diatur = tanda; takar(); }
        if (ready() && !told[mode]) { told[mode] = true; app.toast(mode === 'dobel' ? 'Pilih Foto 1 atau 2, lalu geser atau cubit' : mode === 'ai' ? 'Sudah diatur otomatis. Ketuk foto yang mau dipindah, lalu geser atau cubit' : 'Geser orangnya atau latarnya, cubit untuk mengubah ukurannya'); }
      } catch (e) {
        console.error(e);
        if (mau === m) mau = mode;
        app.toast(app.gagalBuka(e), true);
      } finally {
        if (calon[id] === p) delete calon[id];
        if (!--sibuk) { app.working('gabung', ''); for (const x of Object.values(pic)) delete x.src; }
        ui();
      }
    });
  }
  // terbaru = foto yang terakhir dipilih untuk tiap tempat, walau yang sebelumnya lebih lama dibukanya
  let terbaru = {};
  async function load(id, file, titip) {
    if (!file) return;
    if (!titip) pinjam = null;
    const p = terbaru[id] = { file };
    file.siap || app.working('mix-' + id, 'Membuka fotonya'); /* siap = foto panduan, bacaannya sudah jadi */ await app.breathe();
    try {
      const src = await sumber(p);
      if (terbaru[id] !== p) return;
      p.thumb = app.flat(Engine.fit(src, 480)).toDataURL('image/jpeg', 0.8);
      calon[id] = p; ui();
      kerja(id, p);
    } catch (e) { console.error(e); app.toast(app.gagalBuka(e), true); }
    finally { if (terbaru[id] === p) app.working('mix-' + id, ''); }
  }
  for (const id of IDS) {
    $('file-' + id).onchange = e => { const f = e.target.files[0]; e.target.value = ''; load(id, f); };
    for (const el of [$('mix-' + id), $('mini-' + id)]) {
      if (!el) continue;
      el.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('over'); });
      el.addEventListener('dragleave', () => el.classList.remove('over'));
      el.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('over'); load(id, e.dataTransfer.files[0]); });
    }
  }
  for (const id of ['mix', 'mixstage', 'mixpanel']) for (const n of ['dragover', 'drop']) $(id).addEventListener(n, e => { e.preventDefault(); e.stopPropagation(); }); // jatuh di luar kotak: jangan membuka editor biasa
  $('mixmode').onclick = e => {
    const m = e.target.closest('button')?.dataset.m;
    if (!m || m === mau) return;
    mau = m; active = MILIK[m][0]; chosen = m === 'dobel' ? 'latar' : 'orang';
    kerja(); ui();
  };
  $('mixchips').onclick = e => { const b = e.target.closest('button'); if (b) { active = b.dataset.k; ui(); } };
  for (const [id] of DIAL) $('m-' + id).oninput = e => { if (id === 'ukuran') geser()[KEY[chosen] + 's'] = +e.target.value; else if (id === 'alas') kD.alas = e.target.value; else { sentuh.add(id); geser()[id] = +e.target.value; } ui(); };
  for (const id of IDS) $('mini-' + id).onclick = () => { if (id === chosen || !(pic[id] || id === 'badan')) $('file-' + id).click(); choose(id); }; // yang sudah terpilih atau masih kosong: ganti fotonya
  $('mixswap').onclick = () => $('file-' + chosen).click();
  $('mixreset').onclick = () => { if (mode === 'ai') { k = { ...pas }; sentuh.clear(); } else if (mode === 'dobel') { for (const x of ['isi', 'asli', 'gelap']) sentuh.delete(x); kD = awalD(); } else kT = { ...TEMPEL }; ui(); };

  /* ---------- geser dan cubit di foto ---------- */
  // Ketuk = memilih foto yang ada di situ. Geser, cubit, atau tarik sudut bingkai = memindah dan mengubah ukuran foto yang terpilih
  const hands = new Map(), area = $('mixstage');
  let gap = 0, start = null, corner = null;
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), apart = () => { const [a, b] = [...hands.values()]; return hypot(a.x - b.x, a.y - b.y); };
  const size = d => { const g = geser(), c = KEY[chosen] + 's'; g[c] = lim(g[c] + d, 0, 100); }, shift = (dx, dy) => {
    if (mode === 'dobel' && chosen === 'latar') { [kD.bx, kD.by] = Dobel.geser(pic.orang.d.kecil, pic.latar.dua, dosis(), dx, dy); return; }
    const g = geser(), c = KEY[chosen]; g[c + 'x'] = lim(g[c + 'x'] + dx, -1, 1); g[c + 'y'] = lim(g[c + 'y'] + dy, -1, 1); };
  const middle = () => { const r = $('mixbox').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  area.addEventListener('pointerdown', e => {
    if (!last || e.target === area) return;
    e.preventDefault(); layar().focus({ preventScroll: true });
    area.setPointerCapture(e.pointerId); hands.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (hands.size === 2) { gap = apart(); start = corner = null; return; }
    start = { x: e.clientX, y: e.clientY };
    if (e.target.tagName === 'I') { const [x, y] = middle(); corner = { x, y, gap: Math.max(12, hypot(e.clientX - x, e.clientY - y)), was: geser()[KEY[chosen] + 's'] }; }
  });
  area.addEventListener('pointermove', e => {
    const h = hands.get(e.pointerId);
    if (!h) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y, H = layar().getBoundingClientRect().height;
    if (start && hypot(e.clientX - start.x, e.clientY - start.y) < 6) return; // masih ketukan
    start = null; h.x = e.clientX; h.y = e.clientY;
    if (hands.size === 2) { const g = apart(); size(Math.log2(g / gap) * 30); gap = g; }
    else if (corner) { geser()[KEY[chosen] + 's'] = lim(corner.was + Math.log2(Math.max(6, hypot(h.x - corner.x, h.y - corner.y)) / corner.gap) * 30, 0, 100); }
    else shift(dx / H, dy / H);
    ui();
  });
  for (const t of ['pointerup', 'pointercancel']) area.addEventListener(t, e => {
    if (!hands.delete(e.pointerId)) return;
    if (start && t === 'pointerup' && !corner && last.box) { const r = layar().getBoundingClientRect(), x = (start.x - r.left) / r.height, y = (start.y - r.top) / r.height; choose(mode === 'ai' ? Gabung.pick(pic.orang.ai, parts().A, last, x, y) : Tempel.kena(pic.orang.cut, last, x, y)); }
    start = corner = null;
  });
  area.addEventListener('wheel', e => { e.preventDefault(); size(-e.deltaY * 0.05); ui(); }, { passive: false });
  for (const id of ['mixview', 'mixtempel']) $(id).addEventListener('keydown', e => {
    const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key], z = { '+': 3, '=': 3, '-': -3 }[e.key];
    if (d || z) { e.preventDefault(); d ? shift(...d) : size(z); ui(); }
  });
  $('mixview').addEventListener('webglcontextlost', e => { e.preventDefault(); view = null; });
  $('mixview').addEventListener('webglcontextrestored', paint);
  addEventListener('resize', () => { if (on) paint(); });

  /* ---------- foto contoh dari panduan ---------- */
  // Punya orangnya disimpan dulu, lalu dikembalikan begitu panduannya selesai. Kalau orangnya sudah memilih fotonya sendiri, gabungannya dibiarkan
  let pinjam = null, giliran = 0;
  const batal = () => { giliran++; terbaru = {}; calon = {}; for (const x of ['gabung', 'mix-orang', 'mix-latar']) app.working(x, ''); }; // yang masih dihitung dibuang hasilnya
  function contoh(orang, latar, cara = 'tempel') {
    batal(); pinjam ??= { pic, kT, kD, mode, mau, on, sentuh };
    pic = {}; sentuh = new Set(); kT = { ...TEMPEL }; kD = { ...DOBEL, bs: 20 }; mode = mau = cara; chosen = cara === 'dobel' ? 'latar' : 'orang'; told[cara] = true; // cara menggesernya sudah ditulis di panduannya
    load('orang', orang, true); load('latar', latar, true);
  }
  function pulang() {
    if (!pinjam) return;
    ({ pic, kT, kD, mode, mau, on, sentuh } = pinjam); pinjam = null; delete told.tempel; delete told.dobel;
    batal(); ui();
  }

  /* ---------- keluar ---------- */
  // Digambar ulang seukuran foto orangnya. Kalau memori HP tidak cukup, dicoba lebih kecil
  const berkas = (c, png) => new Promise(ok => c.toBlob(ok, png ? 'image/png' : 'image/jpeg', 0.95));
  async function tempelan(png) {
    const cut = pic.orang.cut, L = pic.latar.L;
    for (let side = Tempel.ukuran(cut, L), i = 0; i < 4; i++, side *= 0.75) {
      const c = document.createElement('canvas');
      Tempel.gambar(c, cut, { ...L, rembes: null }, kT, side);
      const w = c.width, h = c.height, blob = await berkas(c, png);
      c.width = c.height = 1;
      if (blob) return { blob, w, h };
    }
    throw sesak('menyimpan ');
  }
  // Double exposure disimpan seukuran foto pertamanya, dua-duanya dibuka lagi dari berkas aslinya
  async function dobelan(png) {
    try {
      for (let side = 4096, i = 0; i < 4; i++, side *= 0.75) {
        const a = Engine.fit(app.flat(await sumber(pic.orang)), side), b = Engine.fit(app.flat(await sumber(pic.latar)), side);
        let c; try { c = Dobel.gambar(a, b, pic.orang.d, dosis()); } catch (e) { console.warn('Dicoba lebih kecil', e); continue; }
        const { width: w, height: h } = c, blob = await berkas(c, png);
        Gpu.drop(c); if (blob) return { blob, w, h };
      }
    } finally { delete pic.orang.src; delete pic.latar.src; }
    throw sesak('menyimpan ');
  }
  async function result(png) {
    if (mode === 'dobel') return dobelan(png);
    if (mode === 'tempel') return tempelan(png);
    const P = pic.orang.ai, r = new Gabung.Renderer(document.createElement('canvas'));
    try {
      for (let side = Math.min(3600, Math.max(2000, P.tex.height / last.s)), i = 0; i < 4; i++, side *= 0.75) {
        r.draw(parts(), k, side);
        const { gl } = r, err = gl.getError() || gl.drawingBufferHeight !== gl.canvas.height, blob = err ? null : await berkas(gl.canvas, png);
        if (blob) return { blob, w: gl.canvas.width, h: gl.canvas.height };
      }
      throw sesak('menyimpan ');
    } finally { r.free(); }
  }
  async function finish(use, png) {
    if (saving || !ready()) return;
    saving = true; $('mixsave').disabled = $('mixedit').disabled = true;
    try { await use(await result(png)); if (mode !== 'tempel') app.otak.catat(mode, geser(), mode === 'ai' ? ahli : ahliD()); } catch (e) { if (e.code !== 'declined') console.error(e); app.toast(e.code === 'declined' ? 'Penyimpanan dibatalkan' : app.alasan(e, app.GAGAL), e.code !== 'declined'); }
    saving = false; $('mixsave').disabled = $('mixedit').disabled = false;
  }
  $('mixsave').onclick = () => app.tanyaFormat(png => finish(async o => { app.toast('Menyimpan foto', false, true); await app.deliver(o.blob, nama(o.blob)); app.beres($('mixsave')); app.toast(`${app.letak}, ${o.w} × ${o.h} piksel`); }, png));
  $('mixedit').onclick = () => finish(async o => { on = false; ui(); await app.edit(new File([o.blob], nama(), { type: 'image/jpeg' })); });
  $('mixopen').onclick = () => { on = true; ui(); };
  $('mixback').onclick = () => { if (saving) return; on = false; ui(); };
  ui();
  return { contoh, pulang };
};

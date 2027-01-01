// Ubah Pose: orang atau bendanya dipasangi jaring, dipaku, lalu ditarik. Halamannya dan mesinnya (pose.wasm, rust/pose) baru diunduh waktu pertama dibuka. Semuanya di perangkat.
// Dipakai dari dua pintu: jari (buka) dan RupaMind (kepala, geser). Dua-duanya lewat mesin dan gambar yang sama, dan hasilnya foto baru di tempat yang lama (tukar di app.js): bisa diurungkan, dan titiknya masih ada kalau halamannya dibuka lagi (p.paku).
// A = yang dikirim app.js. Di hasil rakitan nama lain dari halamannya tidak ada
const UbahPose = A => {
  const { $, foto } = A, RAD = Math.PI / 180, JARING = 256, ISI = 288, RINCI = 384, jepit = (v, a, b) => Math.min(b, Math.max(a, v)), jarak = (a, b) => Math.sqrt(a * a + b * b);
  const halus = (a, b, v) => { v = jepit((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  const ketuk = (p, x, y) => A.pilih(p.src, p.area, [{ x: x * p.area.w, y: y * p.area.h }], new Float32Array(p.area.w * p.area.h));

  /* ---------- mesin ---------- */
  async function mesin() {
    const { memory, ambil, lepas, ...m } = (await WebAssembly.instantiate(A.modul)).exports;
    m.pakai = (v, f) => { const n = Math.max(4, v.byteLength), p = ambil(n); new Uint8Array(memory.buffer).set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), p); try { return f(p); } finally { lepas(p, n); } };
    m.angka = (p, n) => new Float32Array(memory.buffer, p, n);
    m.bulat = (p, n) => new Uint32Array(memory.buffer, p, n).slice(); m.bita = (p, n) => new Uint8Array(memory.buffer, p, n).slice();
    return m;
  }
  // Penambal latarnya di jalur sendiri: layarnya tidak ikut berhenti
  const PEKERJA = `onmessage = async ({ data: { modul, px, m, w, h } }) => {
    const { memory: M, ambil, isi } = (await WebAssembly.instantiate(modul)).exports, p = ambil(px.length), q = ambil(m.length), o = ambil(w * h * 8);
    new Uint8Array(M.buffer).set(px, p); new Uint8Array(M.buffer).set(m, q); const jadi = isi(p, q, w, h, o);
    postMessage({ jadi, px: new Uint8Array(M.buffer, p, px.length).slice(), o: new Int32Array(M.buffer, o, w * h * 2).slice() });
  };`;
  function tambal(px, m, w, h) {
    const url = URL.createObjectURL(new Blob([PEKERJA], { type: 'text/javascript' })), k = new Worker(url);
    return new Promise((ok, no) => { k.onmessage = e => ok(e.data); k.onerror = e => no(new Error(e.message || 'Penambal latar berhenti')); k.postMessage({ modul: A.modul, px, m, w, h }); }).finally(() => { k.terminate(); URL.revokeObjectURL(url); });
  }
  const muat = (sisi, { width: w, height: h }) => { const k = Math.min(1, sisi / Math.max(w, h)); return [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))]; };
  function kanvas(w, h, src) { const c = document.createElement('canvas'); c.width = w; c.height = h; if (src) { const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); } return c; }
  // Peta W x H dikecilkan jadi w x h, tiap petaknya diambil yang paling besar (besar) atau rata-ratanya
  function kecil(m, W, H, w, h, besar) {
    const o = new Float32Array(w * h), n = new Float32Array(w * h);
    for (let y = 0; y < H; y++) { const b = Math.min(h - 1, y * h / H | 0) * w; for (let x = 0; x < W; x++) { const i = b + Math.min(w - 1, x * w / W | 0), v = m[y * W + x]; if (besar) { if (v > o[i]) o[i] = v; } else { o[i] += v; n[i]++; } } }
    if (!besar) for (let i = 0; i < o.length; i++) o[i] /= n[i] || 1;
    return o;
  }

  // Peta yang digerakkan. Pemotongnya kadang cuma menemukan kepalanya, dan kepala tanpa leher lepas waktu ditarik. Jadi ditambah yang dikenali orang atau hewan oleh pengenal bagian,
  // dan yang diketuk sendiri (tambah = [[x, y], ...]). Tambahannya kasar, pinggirnya dirapikan mesin Hapus latar (rust/latar)
  async function petanya(p, tambah) {
    const d = p.dasar ??= await A.subjek(p), { w: aw, h: ah, list } = p.area, sub = list.find(x => x.id === 'subjek')?.mask, isi = [];
    if (sub && d.ada) isi.push(Float32Array.from(sub, v => v / 255));
    for (const [x, y] of tambah) { const m = await ketuk(p, x, y); if (m) isi.push(m); }
    let luas = 0; for (let i = 0; i < d.m.length; i += 7) luas += d.m[i]; const kasar = d.ada ? kecil(d.m, d.w, d.h, aw, ah) : new Float32Array(aw * ah);
    const lebih = new Float32Array(aw * ah); let n = 0, k = 0; for (const m of isi) for (let i = 0; i < m.length; i++) if (m[i] > lebih[i]) lebih[i] = m[i];
    for (let i = 0; i < lebih.length; i++) { k += kasar[i]; if (lebih[i] > 0.5 && kasar[i] < 0.3) n++; }
    if (n < k * 0.03 + 4 && d.ada && !tambah.length) return d;
    const { memory, ambil, rapat, bentang } = (await WebAssembly.instantiate(A.latar ??= await WebAssembly.compile(await A.berkas('latar.wasm')))).exports, { w, h } = d, N = w * h, c = kanvas(w, h, p.src);
    const foto = ambil(N * 4), q = ambil(aw * ah * 4), o = ambil(N * 4); new Uint8Array(memory.buffer, foto, N * 4).set(c.getContext('2d').getImageData(0, 0, w, h).data); c.width = 0;
    new Float32Array(memory.buffer, q, aw * ah).set(lebih); bentang(q, aw, ah, 0, 0, w, h, o, w, h); rapat(foto, o, w, h, Math.round(Math.max(w, h) / 220), 0.25, 0.75);
    const m = new Float32Array(memory.buffer, o, N).slice(); if (d.ada) for (let i = 0; i < N; i++) if (d.m[i] > m[i]) m[i] = d.m[i];
    return { w, h, m, ada: true };
  }
  // Yang tidak berubah waktu jaringnya digunting: petanya dan tambalan latarnya. semua = seluruh fotonya yang dilenturkan
  async function dasarnya(p, semua, tambah) {
    const [w, h] = muat(JARING, p.src); if (semua) return { w, h, peta: null, isi: null, dekat: new Uint8Array(w * h).fill(255) };
    const peta = await petanya(p, tambah); if (!peta.ada) return null;
    const dekat = Uint8Array.from(kecil(peta.m, peta.w, peta.h, w, h), v => v * 255);
    return { w, h, peta, dekat, isi: await tambalan(p, peta, [0, 0, 1, 1], ISI) };
  }
  // Latar di balik badannya, dicari di satu kotak foto [x, y, lebar, tinggi] (0..1) yang dikecilkan sampai sisinya paling besar sekian. Makin sempit kotaknya makin rinci
  async function tambalan(p, peta, kotak, sisi) {
    const { width: W, height: H } = p.src, X = Math.floor(kotak[0] * peta.w), Y = Math.floor(kotak[1] * peta.h), lw = Math.min(peta.w - X, Math.ceil(kotak[2] * peta.w)), lh = Math.min(peta.h - Y, Math.ceil(kotak[3] * peta.h)); kotak = [X / peta.w, Y / peta.h, lw / peta.w, lh / peta.h];
    const m = new Float32Array(lw * lh); for (let y = 0; y < lh; y++) m.set(peta.m.subarray((Y + y) * peta.w + X, (Y + y) * peta.w + X + lw), y * lw);
    const [a, b] = muat(sisi, { width: Math.round(kotak[2] * W), height: Math.round(kotak[3] * H) }), dalam = kecil(m, lw, lh, a, b, true), lubang = new Uint8Array(a * b), rinci = Math.max(1, Math.max(a, b) / ISI / Math.max(kotak[2], kotak[3])), r = Math.round(4 * Math.min(2, rinci)), kena = i => dalam[i] > 0.04;
    // Celah sempit di antara tangan dan badannya itu latar sungguhan: dibiarkan kelihatan, supaya tambalannya punya pegangan (garis cakrawala, pagar)
    const jauh = 14 * rinci, celah = (x, y) => [[1, 0], [0, 1]].some(([p, q]) => [1, -1].every(s => { for (let n = 1; n < jauh; n++) { const u = x + p * n * s, v = y + q * n * s; if (u < 0 || v < 0 || u >= a || v >= b) return false; if (kena(v * a + u)) return true; } return false; }));
    for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) if (kena(y * a + x)) lubang[y * a + x] = 1; else {
      let d = 1e9; for (let v = Math.max(0, y - r); v <= Math.min(b - 1, y + r); v++) for (let u = Math.max(0, x - r); u <= Math.min(a - 1, x + r); u++) if (kena(v * a + u)) d = Math.min(d, (u - x) ** 2 + (v - y) ** 2);
      if (d < 3 * rinci || d <= r * r + 1 && !celah(x, y)) lubang[y * a + x] = 1;
    }
    // Safari tidak menggambar apa pun kalau potongannya lewat pinggir, biar cuma sepersekian titik: kotaknya dibulatkan ke dalam
    const c = kanvas(a, b), z = c.getContext('2d', { willReadFrequently: true }); z.imageSmoothingQuality = 'high'; const sx = Math.floor(kotak[0] * W), sy = Math.floor(kotak[1] * H); z.drawImage(p.src, sx, sy, Math.min(W - sx, Math.round(kotak[2] * W)), Math.min(H - sy, Math.round(kotak[3] * H)), 0, 0, a, b); const asli = new Uint8Array(z.getImageData(0, 0, a, b).data.buffer); c.width = 0;
    const { jadi, px, o } = await tambal(asli.slice(), lubang, a, b), tunjuk = new Float32Array(a * b * 4), beda = new Uint8Array(a * b * 4), lembut = new Uint8Array(a * b);
    for (let i = 0; i < a * b; i++) {
      const j = i + o[i * 2] + o[i * 2 + 1] * a; tunjuk[i * 4] = o[i * 2] / a * kotak[2]; tunjuk[i * 4 + 1] = o[i * 2 + 1] / b * kotak[3]; tunjuk[i * 4 + 2] = lubang[i] ? jadi ? 1 : 2 : 0;
      for (let k = 0; k < 3; k++) beda[i * 4 + k] = tunjuk[i * 4 + 2] === 1 ? jepit(px[i * 4 + k] - asli[j * 4 + k], -40, 40) + 128 : px[i * 4 + k];
      // Pinggir lubangnya memudar satu dua titik, supaya sambungannya ke foto asli tidak bergaris
      let s = 0, n = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const x = i % a + u, y = (i / a | 0) + v; if (x >= 0 && y >= 0 && x < a && y < b) { s += lubang[y * a + x]; n++; } } lembut[i] = s / n * 255;
    }
    return { w: a, h: b, tunjuk, beda, lubang: lembut, kotak };
  }
  // Tombol Generate: bekas yang beneran terbuka saja, dengan latar di sekelilingnya sebagai contoh. Otak RupaMind yang dilatih menambal nanti masuk di sini
  function bekas(I) {
    if (!I.peta) return; const { asal, n, w, h } = I, a = I.kini(); let l = 1, o = 1, r = 0, b = 0;
    for (let i = 0; i < n; i++) if (jarak(a[i * 2] - asal[i * 2], a[i * 2 + 1] - asal[i * 2 + 1]) > Math.max(w, h) * 0.0005) { l = Math.min(l, asal[i * 2] / w); r = Math.max(r, asal[i * 2] / w); o = Math.min(o, asal[i * 2 + 1] / h); b = Math.max(b, asal[i * 2 + 1] / h); }
    if (r <= l) return; const t = Math.max((r - l) * w, (b - o) * h) * 0.35 + 24; l = Math.max(0, l - t / w); r = Math.min(1, r + t / w); o = Math.max(0, o - t / h); b = Math.min(1, b + t / h);
    return [l, o, r - l, b - o];
  }
  async function rapikan(I) { const k = bekas(I); if (k) I.rapi = await A.berat.tambal(I.p.src, await tambalan(I.p, I.peta, k, RINCI)); }
  // Jaring satu foto dari dasarnya. gunting = [[[x, y], ...], ...]: garis tempat jaringnya diputus, misalnya di antara tangan yang nempel dan badannya
  const PETAK = 4;
  async function siapkan(p, semua, d, gunting = []) {
    const { width: W, height: H } = p.src, { w, h, dekat } = d, M = await mesin(), putus = new Uint8Array(w * h);
    for (const g of gunting) for (let i = 1; i < g.length; i++) { const [a, b] = [g[i - 1], g[i]], m = Math.ceil(jarak((b[0] - a[0]) * w, (b[1] - a[1]) * h) * 2) + 1; for (let k = 0; k <= m; k++) { const x = (a[0] + (b[0] - a[0]) * k / m) * w | 0, y = (a[1] + (b[1] - a[1]) * k / m) * h | 0; for (const [u, v] of [[x, y], [x + 1, y]]) if (u >= 0 && v >= 0 && u < w && v < h) putus[v * w + u] = 1; } }
    const n = M.pakai(dekat, q => M.pakai(putus, g => M.pasang(q, g, w, h, PETAK))); if (!n) return null;
    const asal = M.angka(M.asal(), n * 2).slice(), petak = M.banyak(), sudut = M.bulat(M.sudut(), petak * 4), bagian = new Int32Array(M.bulat(M.bagian(), petak).buffer), label = M.bita(M.label(), w * h);
    const ada = (x, y) => dekat[jepit(y | 0, 0, h - 1) * w + jepit(x | 0, 0, w - 1)] > 100, tetangga = Array.from({ length: n }, () => new Set()), nx = Math.ceil(w / PETAK), tempat = new Map(); // tempat = potongan di tiap petak
    for (let i = 0; i < petak; i++) if (bagian[i] !== -2) { const [a, b, c, e] = sudut.subarray(i * 4, i * 4 + 4), k = asal[a * 2 + 1] / PETAK * nx + asal[a * 2] / PETAK; tempat.has(k) ? tempat.get(k).push(i) : tempat.set(k, [i]); for (const [x, y] of [[a, b], [a, c], [b, e], [c, e]]) { tetangga[x].add(y); tetangga[y].add(x); } }
    // Potongan yang memuat satu letak (dalam titik peta). -1 = tidak ada jaringnya di situ
    const petaknya = (x, y) => { x = jepit(x | 0, 0, w - 1); y = jepit(y | 0, 0, h - 1); const l = tempat.get((y / PETAK | 0) * nx + (x / PETAK | 0)); return l ? l.find(i => bagian[i] < 0 || bagian[i] === label[y * w + x]) ?? l[0] : -1; };
    // Badan yang kepotong pinggir foto ditahan di pinggirnya. Tanpa ini ujung yang terpotong ikut keangkat dan kelihatan
    const pinggir = []; for (let i = 0; i < n; i++) { const x = asal[i * 2], y = asal[i * 2 + 1]; if ((x < 1 || y < 1 || x >= w - 1 || y >= h - 1) && tetangga[i].size && (semua || ada(x, y))) pinggir.push(i); }
    return { p, semua, w, h, W, H, M, n, asal, sudut, bagian, label, petak, petaknya, tetangga, pinggir, ada, peta: d.peta, isi: d.isi, kini: () => M.angka(M.kini(), n * 2) };
  }

  /* ---------- paku ---------- */
  // Titik jaring di sekitar satu letak, cuma yang tersambung ke situ: paku di tangan tidak ikut memegang pinggul di sebelahnya
  function sekitar(I, x, y, r = 9) {
    const c = I.petaknya(x, y); if (c < 0) return [];
    const o = new Set(I.sudut.subarray(c * 4, c * 4 + 4)); for (const i of o) for (const k of I.tetangga[i]) if (jarak(I.asal[k * 2] - x, I.asal[k * 2 + 1] - y) < r) o.add(k);
    return [...o];
  }
  // Muka f = { x, y, w, h, miring } (0..1): kepalanya diputar utuh di pangkal lehernya, badannya ditahan, cuma leher yang lentur. Jadi mukanya tidak pernah melar
  function kepalanya(I, f, derajat, sendiri) {
    const { w, h, asal } = I, T = f.h * h, m = f.miring * RAD, u = [Math.sin(m), -Math.cos(m)], c = [f.x * w, f.y * h], poros = [c[0] - u[0] * T * 0.86, c[1] - u[1] * T * 0.86], ikut = [], diam = [];
    for (let i = 0; i < I.n; i++) {
      const a = [asal[i * 2] - poros[0], asal[i * 2 + 1] - poros[1]], t = (a[0] * u[0] + a[1] * u[1]) / T, l = Math.abs(a[0] * u[1] - a[1] * u[0]) / T;
      if (t > 0.42 && l < 0.45 + 0.5 * halus(0.42, 0.9, t) && t < 2.4) ikut.push(i);
      else if ((t < -0.12 || l > 1 && t < 0.35) && (!sendiri || jarak(...a) < T * 1.7)) diam.push(i);
    }
    return { poros, ikut, diam, kepotong: ikut.some(i => I.pinggir.includes(i)) };
  }
  // s = { paku: [{ x, y, kx, ky, putar }], kepala, muka }: x, y tempatnya di foto, kx, ky tujuannya (0..1), putar = derajat atau null (bebas)
  function tahan(I, s) {
    const d = [], { w, h } = I, taruh = (v, x, y, kx, ky, a) => d.push(v.length, x, y, kx, ky, a, ...v); let kosong = true;
    const pakai = new Set();
    for (const k of s.paku) { const v = sekitar(I, k.x * w, k.y * h).filter(i => !pakai.has(i)); v.forEach(i => pakai.add(i)); if (v.length) taruh(v, k.x * w, k.y * h, k.kx * w, k.ky * h, k.putar == null ? NaN : k.putar * RAD); kosong = false; }
    if (s.kepala && s.muka) {
      const { poros, ikut, diam } = kepalanya(I, s.muka, s.kepala, s.paku.length), bebas = v => v.filter(i => !pakai.has(i)), a = bebas(ikut), b = bebas(diam); a.forEach(i => pakai.add(i)); b.forEach(i => pakai.add(i));
      if (a.length) taruh(a, ...poros, ...poros, s.kepala * RAD); if (b.length) taruh(b, 0, 0, 0, 0, 0); kosong = false;
    }
    const p = I.pinggir.filter(i => !pakai.has(i)); if (p.length) taruh(p, 0, 0, 0, 0, 0);
    I.M.lokal(!I.semua && !s.kepala ? 1 : 0); I.M.pakai(new Float32Array(d), q => I.M.paku(q, d.length));
    if (kosong) I.M.semula();
    return kosong;
  }
  const mantap = I => { for (let i = 0; i < 40 && I.M.tarik(12) > 0.004; i++); };

  /* ---------- gambar ---------- */
  const ATAS = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';
  const LETAK = ATAS + `in vec2 asal, kini; in float gerak, bagian; uniform vec4 bingkai; uniform float lama; out vec2 uv; out float g; flat out float milik;
void main(){ uv=asal; g=gerak; milik=bagian; vec2 p=(mix(kini,asal,lama)-bingkai.xy)/bingkai.zw; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`;
  // Latar di bekas badannya disalin dari tempat lain di foto itu (tunjuk), jadi tekstur dan ketajamannya asli. Tempat yang jaringnya tidak bergerak (g = 0) selalu persis foto aslinya
  const WARNA = ATAS + `in vec2 uv; in float g; flat in float milik; out vec4 o; uniform sampler2D gambar, peta, tunjuk, beda, lubang, label; uniform sampler2D tunjuk2, beda2; uniform vec4 kotak, sapu; uniform vec2 pusat; uniform float cara, ada, campur, kilau, jam, terbuka;
vec3 salin(sampler2D tunjuk, sampler2D beda, vec2 k, vec2 u){
  vec2 s=vec2(textureSize(tunjuk,0)), q=k*s-.5, f=smoothstep(.15,.85,fract(q)); ivec2 i=ivec2(floor(q)), akhir=ivec2(s)-1; vec3 c=vec3(0);
  for(int k=0;k<4;k++){ ivec2 d=ivec2(k&1,k>>1), t=clamp(i+d,ivec2(0),akhir); vec4 a=texelFetch(tunjuk,t,0); vec3 b=texelFetch(beda,t,0).rgb;
    c+=(d.x>0?f.x:1.-f.x)*(d.y>0?f.y:1.-f.y)*(a.z<.5 ? texture(gambar,u).rgb : a.z<1.5 ? texture(gambar,u+a.xy).rgb+b-128./255. : b); }
  return clamp(c,0.,1.); }
vec3 latar(vec2 u){ vec2 k=(u-kotak.xy)/max(kotak.zw,vec2(1e-5)); if(kotak.z<=0.||k!=clamp(k,0.,1.)) return salin(tunjuk,beda,u,u); vec3 c=salin(tunjuk2,beda2,k,u); return campur<1.?mix(salin(tunjuk,beda,u,u),c,campur):c; }
void main(){
  if(milik>-.5&&cara<1.5){ ivec2 s=textureSize(label,0); if(abs(texelFetch(label,clamp(ivec2(uv*vec2(s)),ivec2(0),s-1),0).r*255.-milik)>.5) discard; } // dua bagian di petak yang sama: tiap jaring cuma menggambar miliknya
  vec3 c=texture(gambar,uv).rgb;
  if(cara<-.5) o=vec4(c,1);
  else if(cara<.5){ o=vec4(latar(uv),texture(lubang,uv).r*g); if(kilau>0.){ float d=dot((uv-sapu.xy)/sapu.zw,vec2(.7,.3))-jam; o.rgb=mix(o.rgb,vec3(1),kilau*(.1+.6*exp(-d*d*60.))); } } // Generate: cahaya menyapu cuma di bekas yang ditambal
  else if(cara<1.5){ if(ada<.5){ o=vec4(c,1); return; } float a=texture(peta,uv).r; if(a<.02||milik<-1.5) discard;
    if(a<.98&&g>0.) c=mix(c,clamp((c-(1.-a)*latar(uv))/max(a,.2),0.,1.),g); // sisa latar lama di pinggirnya dibuang
    o=vec4(c,smoothstep(mix(.03,.3,g),.95,a)); }
  else { float d=distance(uv,pusat); o=vec4(1,1,1,(.2+.4*g)*(1.-smoothstep(terbuka-.12,terbuka,d))+.5*exp(-pow((d-terbuka)*14.,2.))*step(terbuka,1.4)); } }`; // jaringnya samar, yang bergerak lebih terang
  function pelukis(c) {
    const gl = c.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('Perangkat ini tidak mendukung WebGL2');
    const pr = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, LETAK], [gl.FRAGMENT_SHADER, WARNA]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(pr, h); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('Ubah Pose gagal disiapkan: ' + gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    const u = n => gl.getUniformLocation(pr, n), U = Object.fromEntries(['bingkai', 'lama', 'cara', 'ada', 'kotak', 'sapu', 'pusat', 'campur', 'kilau', 'jam', 'terbuka'].map(n => [n, u(n)])), buf = {}, NAMA = ['gambar', 'peta', 'tunjuk', 'beda', 'lubang', 'label', 'tunjuk2', 'beda2'];
    NAMA.forEach((n, i) => gl.uniform1i(u(n), i)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const [n, s] of [['asal', 2], ['kini', 2], ['gerak', 1], ['bagian', 1]]) { buf[n] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf[n]); const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 0, 0); }
    const tek = {}; let I = null, garis = 0, X, G, D, urut, susunan;
    function pasang(n, isi, dekat) { gl.activeTexture(gl.TEXTURE0 + NAMA.indexOf(n)); tek[n] ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tek[n]); isi(); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, dekat ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, dekat ? gl.NEAREST : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
    const data = (n, dalam, w, h, bentuk, jenis, v, dekat) => pasang(n, () => gl.texImage2D(gl.TEXTURE_2D, 0, dalam, w, h, 0, bentuk, jenis, v), dekat);
    const satu = new Uint8Array(4), dariMana = (n, L) => { data('tunjuk' + n, gl.RGBA32F, L.w, L.h, gl.RGBA, gl.FLOAT, L.tunjuk, true); data('beda' + n, gl.RGBA, L.w, L.h, gl.RGBA, gl.UNSIGNED_BYTE, L.beda, true); };
    return {
      rapi() { const L = I.rapi; if (L) dariMana('2', L); else for (const n of ['tunjuk2', 'beda2']) data(n, gl.RGBA, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, satu, true); gl.uniform4f(U.kotak, ...L?.kotak ?? [0, 0, 0, 0]); },
      atur(o) { for (const k in o) typeof o[k] === 'number' ? gl.uniform1f(U[k], o[k]) : gl[`uniform${o[k].length}f`](U[k], ...o[k]); },
      gl, paling: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      gambar: src => pasang('gambar', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)),
      // Empat titik tiap potongan petak. Empat yang terakhir = segi empat seluruh foto
      jaring(i) {
        I = i; const { petak: n, asal, sudut: s, bagian, w, h, peta: m, isi: L } = I, a = new Float32Array(n * 8 + 8), b = new Float32Array(n * 4 + 4).fill(-1), tepi = new Set(), g = []; X = new Float32Array(n * 8 + 8); G = new Float32Array(n * 4 + 4); D = new Float32Array(n); urut = Uint32Array.from(D, (_, i) => i); susunan = new Uint32Array(n * 6);
        for (let k = 0; k < n * 4; k++) { a[k * 2] = asal[s[k] * 2] / w; a[k * 2 + 1] = asal[s[k] * 2 + 1] / h; b[k] = bagian[k >> 2]; } const kotak = [0, 0, 1, 0, 0, 1, 1, 1]; a.set(kotak, n * 8); X.set(kotak, n * 8);
        for (let k = 0; k < n; k++) if (bagian[k] !== -2) for (const [p, q] of [[0, 1], [0, 2], [1, 3], [2, 3], [0, 3]]) { const x = s[k * 4 + p], y = s[k * 4 + q], z = Math.min(x, y) * 65536 + Math.max(x, y); if (!tepi.has(z)) { tepi.add(z); g.push(k * 4 + p, k * 4 + q); } } garis = g.length; const e = n * 4;
        for (const [t, v] of [['asal', a], ['bagian', b]]) { gl.bindBuffer(gl.ARRAY_BUFFER, buf[t]); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.isi ??= gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array([...susunan, ...g, e, e + 1, e + 2, e + 1, e + 3, e + 2]), gl.DYNAMIC_DRAW);
        this.atur({ ada: L ? 1 : 0, campur: 1, terbuka: 9 }); data('label', gl.R8, w, h, gl.RED, gl.UNSIGNED_BYTE, I.label, true); this.rapi();
        if (L) { data('peta', gl.R8, m.w, m.h, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(m.m, v => v * 255 + 0.5)); dariMana('', L); data('lubang', gl.R8, L.w, L.h, gl.RED, gl.UNSIGNED_BYTE, L.lubang); }
        else for (const n of ['peta', 'tunjuk', 'beda', 'lubang']) data(n, gl.RGBA, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, satu, true);
      },
      lukis(jala, b = [0, 0, 1, 1]) {
        const { petak: n, w, h, asal, sudut: s } = I, k = I.kini(), S = Math.max(w, h);
        // Yang ditarik paling jauh digambar paling akhir, jadi tangan yang diangkat melewati badan tampil di depannya
        for (let i = 0; i < n; i++) { D[i] = 0; for (let j = i * 4; j < i * 4 + 4; j++) { const v = s[j] * 2, x = k[v], y = k[v + 1], d = jarak(x - asal[v], y - asal[v + 1]); X[j * 2] = x / w; X[j * 2 + 1] = y / h; G[j] = halus(0.0003, 0.0025, d / S); D[i] += d; } } urut.sort((a, b) => D[a] - D[b]);
        for (let i = 0; i < n; i++) { const e = urut[i] * 4; susunan.set([e, e + 1, e + 3, e, e + 3, e + 2], i * 6); } gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, susunan);
        for (const [t, v] of [['kini', X], ['gerak', G]]) { gl.bindBuffer(gl.ARRAY_BUFFER, buf[t]); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); }
        gl.viewport(0, 0, c.width, c.height); gl.uniform4f(U.bingkai, ...b); const gores = (cara, lama, bentuk, m, dari) => { gl.uniform1f(U.cara, cara); gl.uniform1f(U.lama, lama); gl.drawElements(bentuk, m, gl.UNSIGNED_INT, dari * 4); };
        gl.disable(gl.BLEND); gores(-1, 1, gl.TRIANGLES, 6, n * 6 + garis); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
        if (I.isi) gores(0, 1, gl.TRIANGLES, n * 6, 0); gores(1, 0, gl.TRIANGLES, n * 6, 0); if (jala) gores(2, 0, gl.LINES, garis, n * 6);
      },
      buang() { gl.getExtension('WEBGL_lose_context')?.loseContext(); c.width = c.height = 0; },
    };
  }
  // Hasilnya di ukuran penuh, sepetak demi sepetak dari berkas aslinya. Foto yang lebih besar dari yang muat di GPU dibaca dari yang dikecilkan, tapi cuma di tempat yang bergerak
  async function panggang(I) {
    const bmp = await createImageBitmap(I.p.blob), W = bmp.width, H = bmp.height, c = kanvas(1024, 1024), P = pelukis(c), out = kanvas(W, H), x = out.getContext('2d');
    try {
      x.drawImage(bmp, 0, 0); const k = Math.min(1, P.paling / Math.max(W, H)), t = k < 1 && kanvas(Math.floor(W * k), Math.floor(H * k), bmp); P.jaring(I); P.gambar(t || bmp); if (t) t.width = 0;
      // Kotak yang kena geseran saja
      const { asal, n, w, h } = I, a = I.kini(); let l = 1, o = 1, r = 0, b = 0; const tepi = 9;
      for (let i = 0; i < n; i++) if (jarak(a[i * 2] - asal[i * 2], a[i * 2 + 1] - asal[i * 2 + 1]) > Math.max(w, h) * 0.0002) for (const [X, Y] of [[a[i * 2], a[i * 2 + 1]], [asal[i * 2], asal[i * 2 + 1]]]) { l = Math.min(l, (X - tepi) / w); r = Math.max(r, (X + tepi) / w); o = Math.min(o, (Y - tepi) / h); b = Math.max(b, (Y + tepi) / h); }
      l = Math.max(0, Math.floor(l * W)); o = Math.max(0, Math.floor(o * H)); r = Math.min(W, Math.ceil(r * W)); b = Math.min(H, Math.ceil(b * H));
      for (let Y = o; Y < b; Y += 1024) for (let X = l; X < r; X += 1024) { P.lukis(false, [X / W, Y / H, 1024 / W, 1024 / H]); const e = Math.min(1024, r - X), f = Math.min(1024, b - Y); x.drawImage(c, 0, 0, e, f, X, Y, e, f); await new Promise(ok => setTimeout(ok)); }
      const blob = await new Promise(ok => out.toBlob(ok, 'image/jpeg', 0.97)); if (!blob) throw new Error('Memori perangkat tidak cukup untuk foto ini');
      return blob;
    } finally { bmp.close(); P.buang(); out.width = 0; }
  }

  /* ---------- muka ---------- */
  // Muka-muka di foto, yang besar duluan. Yang menyamping dilewati: miringnya tidak bisa dibaca dari dua matanya
  async function wajah(p) {
    if (p.mukanya) return p.mukanya;
    const { width: W, height: H } = p.src, all = await A.wajah(p.src).catch(() => []);
    return p.mukanya = all.filter(f => f[5] > 0.7).map(([x, y, w, h, [a, b, , m]]) => {
      const [k, l] = a[0] < b[0] ? [a, b] : [b, a], d = [(l[0] - k[0]) * W, (l[1] - k[1]) * H], e = [((k[0] + l[0]) / 2 - m[0]) * W, ((k[1] + l[1]) / 2 - m[1]) * H];
      return jarak(...d) < w * W * 0.25 ? null : { x: x + w / 2, y: y + h / 2, w, h, miring: Math.atan2(d[1], d[0]) / RAD * 0.6 + Math.atan2(e[0], -e[1]) / RAD * 0.4 };
    }).filter(f => f && Math.abs(f.miring) < 60).sort((a, b) => b.w * b.h - a.w * a.h);
  }

  /* ---------- pintu RupaMind ---------- */
  // Kembali { blob, paku } untuk tukar(), atau melempar Error yang kalimatnya bisa langsung dibaca orangnya.
  // mau: { tegak: true } atau { kepala: derajat, minus = ke kiri }, atau bagian badan mana pun: { paku: [{ x, y, kx, ky, putar }], gunting, tambah } seperti di tahan(), siapkan(), dan petanya()
  async function kerjakan(p, mau) {
    const s = { semua: false, paku: mau.paku ?? [], tambah: mau.tambah ?? [], gunting: mau.gunting ?? [], kepala: 0, muka: null };
    if (!mau.paku) {
      const f = s.muka = (await wajah(p))[0]; if (!f) throw new Error('Mukanya tidak ketemu, atau menghadap ke samping. Coba dari halaman Ubah Pose.');
      s.kepala = Math.round(mau.tegak ? -f.miring : mau.kepala); if (Math.abs(s.kepala) < 2) throw new Error('Kepalanya sudah tegak.');
      s.kepala = jepit(s.kepala, -40, 40);
    }
    const d = await dasarnya(p, false, s.tambah), I = d && await siapkan(p, false, d, s.gunting); if (!I) throw new Error('Orang atau bendanya tidak ketemu di foto ini.');
    if (s.muka && kepalanya(I, s.muka, s.kepala).kepotong) throw new Error('Kepalanya kepotong pinggir foto, jadi tidak bisa diputar.');
    tahan(I, s); mantap(I); if (I.M.melar() > 0.9) throw new Error('Badannya bakal melar kalau ditarik sejauh itu.');
    await rapikan(I); return { blob: await panggang(I), paku: s };
  }

  /* ---------- halaman ---------- */
  const PETUNJUK = 'Ketuk yang mau diam, lalu tarik yang mau digerakkan.';
  let S = null, el = null, rapuh = 0; // S = yang sedang dibuka. rapuh = nomor pembukaan, yang lama berhenti sendiri
  function halaman() {
    if (el) return el;
    const gaya = document.createElement('style'); gaya.textContent = `
#lapispose{position:absolute;inset:0;touch-action:none;cursor:crosshair;overflow:hidden}#lapispose canvas{position:absolute;pointer-events:none}
#lapispose svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;fill:none;stroke:#fff;stroke-width:2;stroke-dasharray:6 5;filter:drop-shadow(0 0 1px #000)}#lapispose button{all:unset;touch-action:none;position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;display:grid;place-items:center;cursor:grab}#lapispose button:active{cursor:grabbing}
#lapispose button::before{content:"";box-sizing:border-box;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 0 0 1.5px #0009;transition:scale .16s cubic-bezier(.2,.8,.2,1),background .16s}#lapispose .diam::before{background:#141414;border:3px solid #fff}
#lapispose [aria-pressed=true]::before{scale:1.4;box-shadow:0 0 0 2px #0009,0 0 0 3.5px #fff}#lapispose button:focus-visible::before{outline:2px solid #fff;outline-offset:4px}
#lapispose .putar{display:grid}#lapispose .putar[hidden]{display:none}#lapispose .putar::before{content:none}#lapispose .putar svg{position:static;width:24px;height:24px;padding:4px;box-sizing:border-box;border-radius:50%;background:#fff;stroke:#141414;stroke-dasharray:none;filter:none;box-shadow:0 0 0 1.5px #0009}#lapispose .putar i{position:absolute;left:22px;top:22px;width:24px;height:1.5px;background:#fff;transform-origin:0 50%;z-index:-1}
@media(prefers-reduced-motion:no-preference){#lapispose .titik::before{animation:muncul .22s cubic-bezier(.2,1.4,.4,1)}}
@media(max-width:859px){#pose{max-height:56vh!important}}#pose{display:grid;gap:12px;align-content:start}#pose[hidden],#pose [hidden]{display:none}#posenote{color:var(--dim);margin:0;min-height:20px}#pose .geser{display:grid;grid-template-columns:96px minmax(0,1fr) 40px;align-items:center;gap:8px}#pose input[type=range]{--bar:30px;grid-column:auto;margin:0;width:100%;height:44px}#pose output{text-align:right;font-variant-numeric:tabular-nums}
#pose .alat{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}#pose .alat button{flex-direction:column;gap:4px;min-height:56px;padding:4px;font-size:12px;line-height:16px;white-space:nowrap}#pose .alat [aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--ink)}#posejadi{min-height:48px;font-size:16px;font-weight:600}#posejadi[aria-busy=true]{opacity:1;background:var(--raise);color:var(--ink)}`;
    document.head.append(gaya);
    $('pose').innerHTML = `<p id="posenote" role="status">${PETUNJUK}</p>
<div class="pilah" id="poseapa" role="group" aria-label="Yang digerakkan"><button data-w="">Subjek</button><button data-w="1">Seluruh foto</button></div>
<div class="geser" id="posekepala"><label for="posek">Miring kepala</label><input type="range" id="posek" min="-40" max="40" value="0"><output id="poseko">0</output></div>
<div class="alat">${[['tegak', 'Tegakkan', '<circle cx="12" cy="7.500" r="4"/><path d="M12 11.500V20M7 20h10"/>'], ['jala', 'Jaring', '<path d="M4.500 4.500h15v15h-15zM4.500 9.500h15M4.500 14.500h15M9.500 4.500v15M14.500 4.500v15"/>'], ['gunting', 'Gunting', '<circle cx="6" cy="6.500" r="2.500"/><circle cx="6" cy="17.500" r="2.500"/><path d="M8 8l12 9.500M8 16L20 6.500"/>'], ['buang', 'Hapus titik', '<circle cx="12" cy="12" r="8"/><path d="M9 12h6"/>'], ['ulang', 'Ulangi', '<path d="M4.500 12a7.500 7.500 0 1 0 2.200-5.300L4.500 9M4.500 4.500V9H9"/>']].map(([k, n, g]) => `<button id="pose${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${g}</svg>${n}</button>`).join('')}</div>
<button class="main" id="posejadi"><svg aria-hidden="true"><use href="#i-pintar"/></svg><span>Generate</span></button>`;
    const lapis = document.createElement('div'), c = document.createElement('canvas'); lapis.id = 'lapispose'; lapis.append(c); lapis.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><polyline/></svg>'); $('alas').after(lapis);
    const putar = document.createElement('button'); putar.type = 'button'; putar.className = 'putar'; putar.hidden = true; putar.innerHTML = '<i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.100-5L5 9M5 4.500V9h4.500" stroke-width="2.500"/></svg>'; putar.setAttribute('role', 'slider'); putar.setAttribute('aria-label', 'Putar titik'); putar.setAttribute('aria-valuemin', -180); putar.setAttribute('aria-valuemax', 180); lapis.append(putar);
    el = { lapis, c, coret: lapis.querySelector('svg'), putar }; pasangTombol(); return el;
  }
  const catat = (tunggal) => { const s = JSON.stringify(ringkas()); if (tunggal && S.tadi === tunggal) return; S.tadi = tunggal; S.lalu.push(s); if (S.lalu.length > 60) S.lalu.shift(); S.nanti = []; };
  const ringkas = () => ({ semua: S.semua, paku: S.paku.map(k => ({ ...k })), tambah: S.tambah, gunting: S.gunting, kepala: S.kepala, muka: S.muka });
  const bentuk = () => JSON.stringify([S.paku.map(k => [k.x, k.y, k.kx, k.ky, k.putar]), S.kepala, S.tambah, S.gunting]);
  const berubah = () => !!S && !S.menunggu && (S.kepala !== 0 && !!S.muka || S.paku.some(k => k.putar || jarak(k.kx - k.x, k.ky - k.y) > 0.0008)), beda = () => !!S && !S.menunggu && JSON.stringify(ringkas()) !== S.mula;

  async function buka() {
    const p = foto(), ke = ++rapuh; if (!p) return;
    const { lapis } = halaman(); bersih(false);
    S = { p, asal: p, semua: false, paku: [], tambah: [], gunting: [], kepala: 0, muka: null, wajah: [], pilih: null, jala: true, lalu: [], nanti: [], menunggu: true };
    // Pernah ditarik sebelumnya: dimulai lagi dari foto sebelum ditarik, titik-titiknya masih ada
    if (p.paku && p.asal) { const s = p.paku; A.mundur(p); Object.assign(S, { p: p.asal, balik: true, semua: s.semua, paku: s.paku.map(k => ({ ...k })), tambah: s.tambah, gunting: s.gunting, kepala: s.kepala, muka: s.muka }); }
    lapis.hidden = true; tampil(); note('');
    try {
      S.p.siap || A.working('pose', 'Memasang jaring'); await A.siap(S.p); if (ke !== rapuh) return;
      S.wajah = await wajah(S.p); S.muka ??= S.wajah[0] ?? null; if (ke !== rapuh) return;
      await pasang(ke);
    } catch (e) { if (ke === rapuh) { console.error(e); A.toast(A.alasan(e, 'Ubah Pose gagal dibuka. Coba sekali lagi'), true); } }
    finally { if (ke === rapuh) A.working('pose', ''); }
  }
  // Jaringnya untuk Subjek atau Seluruh foto. Yang sudah pernah dihitung untuk foto itu dipakai lagi
  async function pasang(ke) {
    S.menunggu = true; tampil(); const sudah = S.jaring ??= {}, n = S.semua || JSON.stringify(S.tambah);
    let d = sudah[n]; if (!d) { S.p.siap || A.working('pose', 'Memasang jaring'); d = sudah[n] = await dasarnya(S.p, S.semua, S.tambah); if (ke !== rapuh) return; A.working('pose', ''); }
    const I = d && await siapkan(S.p, S.semua, d, S.gunting); if (ke !== rapuh) return;
    if (!I) { if (!S.semua) { S.semua = true; note('Subjeknya tidak ketemu, jadi seluruh fotonya yang dilenturkan.'); return pasang(ke); } throw new Error('Foto ini terlalu kecil'); }
    S.I = I; S.L ??= pelukis(el.c); S.L.jaring(I); segarkan(); S.menunggu = false; el.lapis.hidden = false; S.mula ??= JSON.stringify(ringkas());
    susun(); I.M.semula(); tahan(I, S); mantap(I); titik(); gambar(); tampil(); if (S.jala && !S.tersebar) { S.tersebar = true; sebar(); }
  }
  // Warnanya dari hasil edit yang sedang tampil, jadi filternya ikut kelihatan
  function segarkan() { const v = A.hasil(), k = Math.max(v.width, v.height); el.c.width = v.width; el.c.height = v.height; S.penuh = [v.width, v.height, k]; S.kecil = 1; S.L.gambar(v); }
  function susun() {
    if (!S || !el || el.lapis.hidden) return; if (foto() !== S.p) return tutup();
    const v = A.letak(); Object.assign(el.c.style, { left: v.x + 'px', top: v.y + 'px', width: v.w + 'px', height: v.h + 'px', clipPath: $('view').style.clipPath }); S.v = v; titik();
  }
  /* Tiap frame: jaringnya dikejar beberapa putaran, sebanyak yang muat, lalu digambar */
  let jalan = 0;
  const kejar = () => { jalan ||= requestAnimationFrame(frame); };
  function frame(t) {
    jalan = 0; if (!S || S.menunggu) return;
    const mulai = performance.now(); let g; do g = S.I.M.tarik(6); while (g > 0.01 && performance.now() - mulai < 5);
    gambar(); titik();
    // Perangkat yang tidak kuat gambarnya dikecilkan selagi digeser, dan balik penuh begitu diam
    if (S.pegang || S.meluncur) { const d = t - (S.jam ?? t); S.jam = t; if (d > 30 && d < 400) S.berat = (S.berat ?? 0) + 1; else if (S.berat) S.berat -= 0.5; if (S.berat > 4 && S.kecil > 0.4) { S.kecil *= 0.72; S.berat = 0; el.c.width = S.penuh[0] * S.kecil; el.c.height = S.penuh[1] * S.kecil; gambar(); } }
    if (g > 0.01) kejar(); else if (!S.pegang && !S.meluncur) diam();
  }
  function diam() { S.jam = null; if (S.kecil < 1) { S.kecil = 1; [el.c.width, el.c.height] = S.penuh; } mantap(S.I); gambar(); titik(); }
  const gambar = () => S.L.lukis(S.jala);
  // Gerakan yang digambar di GPU: tiap frame cuma mengganti angka. f(0..1), berhenti sendiri kalau fotonya diganti
  const tenang = matchMedia('(prefers-reduced-motion:reduce)');
  const gerakkan = (lama, f) => new Promise(ok => {
    const s = S, awal = performance.now(); if (tenang.matches) { f(1); gambar(); return ok(); }
    const satu = t => { if (s !== S || s.menutup) return ok(); const k = jepit((t - awal) / lama, 0, 1); f(k); gambar(); k < 1 ? requestAnimationFrame(satu) : ok(); }; requestAnimationFrame(satu);
  });
  // Waktu dibuka jaringnya menyebar dari tengah badannya
  function sebar() {
    const { I, L } = S; let x = 0, y = 0; for (let i = 0; i < I.n; i++) { x += I.asal[i * 2]; y += I.asal[i * 2 + 1]; } L.atur({ pusat: [x / I.n / I.w, y / I.n / I.h], terbuka: 0 });
    return gerakkan(650, k => L.atur({ terbuka: k < 1 ? 1.1 * (1 - (1 - k) ** 2) : 9 }));
  }
  // Tombol bulat di tiap titiknya
  function titik() {
    const v = S?.v; if (!v || !S.I) return; const { lapis } = el, b = [...lapis.querySelectorAll('.titik')];
    S.paku.forEach((k, i) => {
      const t = b[i] ?? lapis.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'titik' })); t.classList.toggle('diam', !k.putar && jarak(k.kx - k.x, k.ky - k.y) < 0.0008);
      t.style.transform = `translate(${v.x + k.kx * v.w}px,${v.y + k.ky * v.h}px)`; if (t.k !== k || t.nyala !== (S.pilih === k)) { t.k = k; t.nyala = S.pilih === k; t.setAttribute('aria-pressed', t.nyala); t.setAttribute('aria-label', `Titik ${i + 1}. Panah untuk menggeser, Delete untuk menghapus`); }
    });
    b.slice(S.paku.length).forEach(x => x.remove());
    // Gagang putarnya di dekat titik yang dipilih: di atasnya, atau di bawahnya kalau mepet atas
    const k = S.pilih, g = el.putar; g.hidden = !k || S.menggunting; if (k) { const x = v.x + k.kx * v.w, y = v.y + k.ky * v.h; if (!S.memutar) g.dasar = y < 76 ? 90 : -90; const a = g.dasar + (k.putar ?? 0); g.style.transform = `translate(${x + Math.cos(a * RAD) * 48}px,${y + Math.sin(a * RAD) * 48}px)`; g.firstChild.style.transform = `rotate(${a + 180}deg)`; g.setAttribute('aria-valuenow', k.putar ?? 0); }
  }
  function ubah(diamkan) { if (tahan(S.I, S)) { gambar(); titik(); } else kejar(); if (!diamkan) tampil(); }
  const note = t => { $('posenote').textContent = t || (S?.paku.length ? S.paku.length === 1 ? 'Sekarang tarik bagian yang mau digerakkan.' : 'Tarik titiknya. Yang lain tetap di tempat.' : PETUNJUK); };
  function tampil() {
    if (!S) return; const siap = !S.menunggu;
    for (const b of $('poseapa').children) { b.setAttribute('aria-pressed', !!b.dataset.w === S.semua); b.disabled = !siap; }
    const muka = !!S.muka && !S.semua; $('posekepala').hidden = $('posetegak').hidden = !muka; $('posek').disabled = !siap; $('posek').value = S.kepala; $('poseko').textContent = S.kepala; $('posetegak').disabled = !siap || !muka || Math.abs(S.muka.miring + S.kepala) < 2;
    $('posejala').setAttribute('aria-pressed', S.jala); $('posegunting').setAttribute('aria-pressed', !!S.menggunting); $('posegunting').disabled = !siap; $('posebuang').disabled = !S.pilih; $('poseulang').disabled = !siap || !S.paku.length && !S.kepala && !S.gunting.length;
    $('posejadi').hidden = S.semua; $('posejadi').disabled = !siap || !berubah() || S.dirapikan === bentuk();
    $('undo').disabled = !S.lalu.length; $('redo').disabled = !S.nanti.length;
  }
  function kembali(dari, ke) {
    if (!S || S.menunggu || !dari.length) return; ke.push(JSON.stringify(ringkas())); const s = JSON.parse(dari.pop()), kunci = x => JSON.stringify([x.semua, x.tambah, x.gunting]), ganti = kunci(s) !== kunci(S); Object.assign(S, s, { pilih: null, tadi: null }); note('');
    if (ganti) pasang(rapuh).catch(gagal); else { S.I.M.semula(); tahan(S.I, S); mantap(S.I); gambar(); titik(); tampil(); }
  }
  const gagal = e => { console.error(e); A.working('pose', ''); A.toast(A.alasan(e, 'Ubah Pose gagal. Coba sekali lagi'), true); };

  // Letak jari di foto (0..1), lalu di jaring yang sudah lentur dicari asalnya. null = di luar badannya
  const letak = e => { const s = $('stage').getBoundingClientRect(), v = S.v; return [(e.clientX - s.left - v.x) / v.w, (e.clientY - s.top - v.y) / v.h]; };
  function asalnya([x, y]) {
    const { I } = S, k = I.kini(), a = I.asal, s = I.sudut; x *= I.w; y *= I.h; let jadi = null, paling = -1;
    for (let i = 0; i < I.petak; i++) if (I.bagian[i] !== -2) for (const [e, f, g] of [[0, 1, 3], [0, 3, 2]]) {
      const [p, q, r] = [s[i * 4 + e] * 2, s[i * 4 + f] * 2, s[i * 4 + g] * 2], d = (k[q + 1] - k[r + 1]) * (k[p] - k[r]) + (k[r] - k[q]) * (k[p + 1] - k[r + 1]); if (!d) continue;
      const u = ((k[q + 1] - k[r + 1]) * (x - k[r]) + (k[r] - k[q]) * (y - k[r + 1])) / d, v = ((k[r + 1] - k[p + 1]) * (x - k[r]) + (k[p] - k[r]) * (y - k[r + 1])) / d, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue; const X = u * a[p] + v * a[q] + w * a[r], Y = u * a[p + 1] + v * a[q + 1] + w * a[r + 1], geser = jarak(k[p] - a[p], k[p + 1] - a[p + 1]);
      if (geser > paling && (I.semua || I.ada(X, Y)) && I.petaknya(X, Y) === i) { paling = geser; jadi = [X / I.w, Y / I.h]; } // yang bertumpuk: yang tampil paling depan
    }
    return jadi;
  }
  function pasangTombol() {
    const { lapis } = el, jari = new Set();
    lapis.addEventListener('pointerdown', e => {
      jari.add(e.pointerId); if (!S || S.menunggu || e.button > 0) return;
      if (jari.size > 1) { S.luar = S.garis = null; coret(); if (S.pegang) lepaskan(true); return; } // dua jari: cubit untuk membesarkan, tarikan yang terlanjur dibatalkan
      const di = letak(e); let k = e.target.k;
      if (S.menggunting) { e.preventDefault(); lapis.setPointerCapture(e.pointerId); S.garis = [di]; return; }
      if (!k) { const dekat = e.pointerType === 'mouse' ? 12 : 24; k = S.paku.map(o => [o, jarak((o.kx - di[0]) * S.v.w, (o.ky - di[1]) * S.v.h)]).filter(o => o[1] < dekat).sort((a, b) => a[1] - b[1])[0]?.[0]; }
      const a = k ? null : asalnya(di); if (!k && !a) { if (S.pilih) { S.pilih = null; titik(); tampil(); } if (di[0] > 0 && di[1] > 0 && di[0] < 1 && di[1] < 1) S.luar = { di, x: e.clientX, y: e.clientY }; return; }
      e.preventDefault(); lapis.setPointerCapture(e.pointerId); const baru = !k, dulu = JSON.stringify(ringkas());
      if (baru) { if (S.paku.length > 23) return note('Titiknya sudah penuh. Hapus salah satu dulu.'); k = { x: a[0], y: a[1], kx: di[0], ky: di[1], putar: null }; }
      S.pegang = { k, baru, dulu, dari: di, geser: [k.kx - di[0], k.ky - di[1]], sx: e.clientX, sy: e.clientY, jalan: false };
    });
    lapis.addEventListener('pointermove', e => {
      if (S?.garis) { const d = letak(e), z = S.garis.at(-1); if (jarak((d[0] - z[0]) * S.v.w, (d[1] - z[1]) * S.v.h) > 3) { S.garis.push(d); coret(); } return; }
      const g = S?.pegang; if (!g || jari.size > 1) return;
      if (!g.jalan) { if (jarak(e.clientX - g.sx, e.clientY - g.sy) < (e.pointerType === 'mouse' ? 3 : 6)) return; g.jalan = true; masuk(g); }
      const di = letak(e); g.k.kx = jepit(di[0] + g.geser[0], -0.1, 1.1); g.k.ky = jepit(di[1] + g.geser[1], -0.1, 1.1); ubah(true);
    });
    const masuk = g => { S.lalu.push(g.dulu); if (S.lalu.length > 60) S.lalu.shift(); S.nanti = []; S.tadi = null; g.tercatat = true; if (g.baru) { S.paku.push(g.k); navigator.vibrate?.(8); } S.pilih = g.k; note(''); tampil(); };
    function lepaskan(batal) {
      const g = S?.pegang; if (!g) return; S.pegang = null;
      if (batal) { if (g.tercatat) { Object.assign(S, JSON.parse(S.lalu.pop()), { pilih: null }); ubah(); } return; }
      if (!g.jalan) { if (g.baru) masuk(g); else S.pilih = S.pilih === g.k ? null : g.k; } ubah(); titik();
    }
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!jari.delete(e.pointerId)) return; lepaskan(t === 'pointercancel'); if (S?.garis) digunting(t === 'pointercancel' || jari.size > 0); if (S?.luar) diLuar(e, t); }, true);
    // Di luar jaring: diketuk sekali dikasih tahu, diketuk lagi di situ = bagiannya ditambahkan lalu dipaku. Digeser atau dicubit = cuma melihat-lihat
    function diLuar(e, t) {
      const { di, x, y } = S.luar, tadi = S.ditanya; S.luar = S.ditanya = null; if (t === 'pointercancel' || jari.size || S.menunggu || S.semua || jarak(e.clientX - x, e.clientY - y) > 8) return;
      if (tadi && jarak((tadi[0] - di[0]) * S.v.w, (tadi[1] - di[1]) * S.v.h) < 48) return tambahkan(di); S.ditanya = di; note('Belum ikut jaring. Ketuk lagi di situ untuk menambahnya.');
    }
    lapis.addEventListener('keydown', e => {
      const k = e.target.k, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || S.menunggu) return;
      if (d) { e.preventDefault(); if (!e.repeat) catat(); k.kx += d[0] * 0.005; k.ky += d[1] * 0.005; S.pilih = k; ubah(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); S.pilih = k; hapus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); S.pilih = S.pilih === k ? null : k; titik(); tampil(); }
    });
    // Gagang putar: ditarik melingkar, atau panah di papan ketik
    const { putar } = el, putarkan = d => { S.pilih.putar = Math.abs(d) < 3 ? null : d; note(d ? `Diputar ${Math.abs(S.pilih.putar ?? 0)} derajat` : ''); ubah(true); titik(); };
    putar.addEventListener('pointerdown', e => { e.stopPropagation(); if (!S?.pilih || S.menunggu || e.button > 0) return; e.preventDefault(); putar.setPointerCapture(e.pointerId); catat(); S.memutar = S.meluncur = true; });
    putar.addEventListener('pointermove', e => { if (!S?.memutar) return; const [x, y] = letak(e), k = S.pilih, a = Math.atan2((y - k.ky) * S.v.h, (x - k.kx) * S.v.w) / RAD - putar.dasar; putarkan(Math.round(((a + 540) % 360 + 360) % 360 - 180)); });
    for (const n of ['pointerup', 'pointercancel']) putar.addEventListener(n, () => { if (!S?.memutar) return; S.memutar = S.meluncur = false; ubah(); titik(); });
    putar.addEventListener('keydown', e => { const d = { ArrowLeft: -3, ArrowDown: -3, ArrowRight: 3, ArrowUp: 3 }[e.key]; if (!d || !S?.pilih || S.menunggu) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) catat(); const n = (S.pilih.putar ?? 0) + d; S.pilih.putar = jepit(n, -180, 180) || null; ubah(); titik(); });
    // Gunting: jaringnya diputus di sepanjang goresannya, supaya tangan yang nempel bisa ditarik tanpa badannya ikut
    const coret = () => { const g = S?.garis; el.coret.firstChild.setAttribute('points', g ? g.map(([x, y]) => `${S.v.x + x * S.v.w},${S.v.y + y * S.v.h}`).join(' ') : ''); };
    function digunting(batal) {
      const g = S.garis; S.garis = null; coret(); let l = 0; for (let i = 1; i < g.length; i++) l += jarak((g[i][0] - g[i - 1][0]) * S.v.w, (g[i][1] - g[i - 1][1]) * S.v.h); if (batal || l < 12) return;
      const bulat = v => Math.round(v * 1e4) / 1e4, asli = g.map(q => (asalnya(q) ?? q).map(bulat)); catat(); S.menggunting = false; S.gunting = [...S.gunting, asli]; pasang(rapuh).then(() => note('Sudah terpisah. Sekarang tarik bagiannya.'), gagal);
    }
    $('posegunting').onclick = () => { S.menggunting = !S.menggunting; S.pilih = null; titik(); note(S.menggunting ? 'Gores di antara dua bagian yang mau dipisah.' : ''); tampil(); };
    // Yang diketuk dicari bendanya, lalu jaringnya dipasang ulang. Titik yang sudah ada tetap di tempatnya
    async function tambahkan(di) {
      const dulu = S.tambah, s = S; S.menunggu = true; A.working('pose', 'Menambah bagian itu');
      try {
        const m = await ketuk(S.p, ...di); if (s !== S) return; let n = 0; if (m) for (const v of m) n += v > 0.5;
        if (!m || n > m.length * 0.7) { S.menunggu = false; A.working('pose', ''); return note('Bagian itu tidak terbaca sebagai satu benda. Coba ketuk tempat lain.'); }
        S.menunggu = false; catat(); S.tambah = [...dulu, di.map(v => Math.round(v * 1e4) / 1e4)]; await pasang(rapuh); if (s !== S) return; if (asalnya(di)) { S.paku.push(S.pilih = { x: di[0], y: di[1], kx: di[0], ky: di[1], putar: null }); ubah(); titik(); } note('');
      } catch (e) { if (s === S) { S.menunggu = false; gagal(e); } }
    }
    const hapus = () => { if (!S.pilih) return; catat(); S.paku = S.paku.filter(k => k !== S.pilih); S.pilih = null; note(''); ubah(); titik(); };
    $('posebuang').onclick = hapus;
    $('poseulang').onclick = () => { catat(); const g = S.gunting.length; Object.assign(S, { paku: [], gunting: [], kepala: 0, pilih: null }); note(''); g ? pasang(rapuh).catch(gagal) : ubah(); titik(); };
    $('posejadi').onclick = async () => {
      const s = S, b = $('posejadi'), tulis = b.lastChild, L = s.L; s.menunggu = true; s.pilih = null; titik(); tampil(); b.setAttribute('aria-busy', true); tulis.textContent = 'Menambal'; note('RupaMind menambal bekasnya.');
      try {
        mantap(s.I); const k = bekas(s.I), pernah = !!s.I.rapi; s.jala = false; let selesai = !k, salah;
        if (k) { L.atur({ sapu: k }); rapikan(s.I).catch(e => { salah = e; }).finally(() => { selesai = true; }); do await gerakkan(800, t => L.atur({ jam: t * 1.5 - 0.25, kilau: 1 })); while (!selesai && s === S && (!tenang.matches || await new Promise(ok => setTimeout(() => ok(true), 60)))); }
        if (s !== S) return; L.atur({ kilau: 0 }); if (salah) throw salah;
        L.atur({ campur: pernah ? 1 : 0 }); L.rapi(); await gerakkan(320, t => L.atur({ campur: pernah ? 1 : t })); if (s !== S) return;
        s.menunggu = false; s.dirapikan = bentuk(); note('Bekasnya sudah ditambal. Masih bisa ditarik lagi.');
      } catch (e) { if (s === S) { s.menunggu = false; gambar(); note(''); gagal(e); } }
      finally { b.removeAttribute('aria-busy'); tulis.textContent = 'Generate'; if (s === S) tampil(); }
    };
    $('posejala').onclick = () => { S.jala = !S.jala; if (!S.menunggu) gambar(); tampil(); };
    $('posetegak').onclick = () => { catat(); S.kepala = jepit(Math.round(-S.muka.miring), -40, 40); cekKepala(); ubah(); };
    for (const b of $('poseapa').children) b.onclick = () => { const semua = !!b.dataset.w; if (S.menunggu || semua === S.semua) return; catat(); Object.assign(S, { semua, paku: [], gunting: [], kepala: 0, pilih: null }); note(''); pasang(rapuh).catch(gagal); };
    const cekKepala = () => { if (S.kepala && kepalanya(S.I, S.muka, S.kepala).kepotong) { S.kepala = 0; note('Kepalanya kepotong pinggir foto, jadi tidak bisa diputar.'); } };
    for (const [id, f] of [['posek', v => { S.kepala = v; cekKepala(); }]]) {
      $(id).addEventListener('input', () => { if (S.menunggu) return; catat(id); S.meluncur = true; f(+$(id).value); $(id + 'o').textContent = $(id).value; ubah(true); });
      $(id).addEventListener('change', () => { if (!S) return; S.tadi = null; S.meluncur = false; ubah(); });
    }
    // Pindah alat, simpan, atau ganti foto: tarikannya dijadikan dulu, baru yang dipencet dijalankan. Silang = dibatalkan
    addEventListener('click', e => {
      if (!S || $('pose').hidden) return; const t = e.target.closest?.('button,[role=tab]'); if (!t) return;
      if (t.id === 'batal') { S.buang = true; return tutup(); }
      if (t.id === 'undo' || t.id === 'redo') { e.stopImmediatePropagation(); e.preventDefault(); return t.id === 'undo' ? kembali(S.lalu, S.nanti) : kembali(S.nanti, S.lalu); }
      if (!t.closest('#oke,#tabs,#save,#strip,#back,#compare')) return; if (S.sibuk) { e.stopImmediatePropagation(); return e.preventDefault(); }
      if (!beda()) return; e.stopImmediatePropagation(); e.preventDefault(); const lanjut = () => { t.isConnected ? t.click() : $('oke').click(); }; jadikan().then(ok => ok && lanjut());
    }, true);
    addEventListener('keydown', e => { if (S && !$('pose').hidden && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.stopImmediatePropagation(); e.preventDefault(); e.shiftKey ? kembali(S.nanti, S.lalu) : kembali(S.lalu, S.nanti); } }, true);
  }
  async function jadikan() {
    if (S.pegang) return false; const s = S; s.sibuk = true;
    try {
      if (!berubah()) { tutup(); return true; } // semua titiknya sudah balik ke tempatnya: fotonya tetap foto sebelum ditarik
      A.working('pose', 'Menyimpan bentuknya'); mantap(s.I); if (s.dirapikan !== bentuk()) await rapikan(s.I); const blob = await panggang(s.I), paku = ringkas(); if (!s.balik) A.commit(); s.jadi = true; s.balik = false;
      const z = await A.tukar(s.p, blob); z.paku = paku; tutup(); return true;
    } catch (e) { gagal(e); return false; } finally { s.sibuk = false; A.working('pose', ''); }
  }
  // Ditutup tanpa perubahan atau lewat silang: balik ke foto yang sebelum halamannya dibuka
  function bersih() { if (!S) return; const s = S; S = null; if (jalan) cancelAnimationFrame(jalan); jalan = 0; s.L?.buang(); if (el) { el.lapis.hidden = true; el.lapis.querySelectorAll('.titik').forEach(b => b.remove()); el.putar.hidden = true; const c = document.createElement('canvas'); el.c.replaceWith(c); el.c = c; } return s; }
  function tutup() { if (!S) return; rapuh++; const semula = S.mula && JSON.stringify(ringkas()) === S.mula, s = bersih(); A.working('pose', ''); if (s.balik && (s.buang || semula || s.menunggu)) A.maju(); A.ui(); }
  // Contoh di Panduan: titiknya dipasang sendiri, lalu satu anggota badan diayun mengelilingi porosnya, supaya langsung kelihatan gunanya.
  // diam = [[x, y], ...], ayun = [[x, y], ...], semuanya 0..1. Orangnya sudah menyentuh duluan = dibiarkan
  async function contoh({ diam, ayun, poros, derajat }) {
    for (let i = 0; i < 200 && (!S || S.menunggu); i++) await new Promise(ok => setTimeout(ok, 60));
    if (!S || S.menunggu || S.paku.length) return;
    const { w, h } = S.I, paku = ([x, y]) => ({ x, y, kx: x, ky: y, putar: null }), gerak = ayun.map(paku);
    catat(); S.paku = [...diam.map(paku), ...gerak]; note(''); ubah(); titik();
    const s = S; await new Promise(ok => setTimeout(ok, 450));
    if (s !== S || S.pegang) return;
    await gerakkan(1100, k => {
      const a = derajat * RAD * halus(0, 1, k), c = Math.cos(a), n = Math.sin(a);
      for (const q of gerak) { const x = (q.x - poros[0]) * w, y = (q.y - poros[1]) * h; q.kx = poros[0] + (x * c - y * n) / w; q.ky = poros[1] + (x * n + y * c) / h; }
      tahan(S.I, S); S.I.M.tarik(10); titik();
    });
    if (s === S) { ubah(); titik(); }
  }
  return { buka, tutup, susun, kerjakan, wajah, contoh };
};

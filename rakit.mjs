// Merakit web/ jadi jadi/: semua skrip halaman digabung jadi satu, tiap jalur belakang jadi satu file, lalu dikecilkan. Yang dibuka pengunjung isi jadi/.
//   node rakit.mjs            untuk pengunjung
import { readFileSync as read, writeFileSync as write, mkdirSync, rmSync, readdirSync, cpSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transformSync } from 'esbuild';
import { parse } from 'acorn';

if (!existsSync('web/vendor')) throw new Error('jalankan npm run build dulu');
const polos = !!process.env.POLOS, ke = polos ? 'jadi.uji/' : 'jadi/', sidik = b => createHash('sha256').update(b).digest('hex'), kunci = (b, cara) => `${cara}-${createHash(cara).update(b).digest('base64')}`;
const ganti = (s, a, b) => { if (!s.includes(a)) throw new Error('tidak ketemu: ' + a); return s.replaceAll(a, b); };
const isi = f => read('web/' + f, 'utf8');

// Rumus gambar (GLSL) ditulis di dalam teks, jadi esbuild membiarkan catatan dan jaraknya. Di sini dibuang. Baris # harus tetap sendirian
function rumus(kode) {
  const potong = [], cari = n => {
    if (Array.isArray(n)) return n.forEach(cari);
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'TemplateLiteral' && n.quasis.some(q => q.value.raw.includes('\n'))) potong.push(n.quasis);
    for (const k in n) if (k !== 'type') cari(n[k]);
  };
  cari(parse(kode, { ecmaVersion: 'latest' }));
  const baru = [];
  for (const quasis of potong) {
    let pagar = false; // potongan sebelumnya berhenti di tengah baris #
    quasis.forEach((q, i) => {
      const baris = q.value.raw.split('\n').map(b => b.replace(/(^|[^:])\/\/.*$/, '$1'));
      if (i < quasis.length - 1 && baris.at(-1).length < q.value.raw.split('\n').at(-1).length) throw new Error('catatan GLSL tidak boleh memuat ${}: ' + q.value.raw.slice(-80));
      let hasil = '';
      baris.forEach((b, j) => {
        const awal = j === 0 && i > 0, akhir = j === baris.length - 1 && i < quasis.length - 1, kres = awal ? pagar : /^\s*#/.test(b);
        let t = b.replace(/\s+/g, ' ');
        if (!kres) t = t.replace(/ ?([{}();,=*<>?:|&]) ?/g, '$1');
        if (!awal) t = t.trimStart();
        if (!akhir) t = t.trimEnd();
        if (j && (kres || pagar)) hasil = hasil.replace(/\n?$/, '\n'); else if (j && /[\w.)+\-/]$/.test(hasil) && /^[\w.(+\-/]/.test(t)) hasil += ' ';
        if (t || awal) { hasil += t; pagar = kres; }
        else if (kres) pagar = false;
      });
      baru.push([q.start, q.end, hasil]);
    });
    // Nama yang ditulis puluhan kali di satu rumus disingkat lewat #define: rumusnya sama persis, cuma tulisannya lebih pendek
    const satu = baru.slice(-quasis.length);
    if (satu[0][2].startsWith('#version 300 es\n') && satu.map(x => x[2]).join('').split('smoothstep').length > 5) {
      if (satu.some(x => /\bSS\b/.test(x[2]))) throw new Error('nama SS sudah dipakai di rumus');
      satu.forEach(x => { x[2] = x[2].replace(/\bsmoothstep\b/g, 'SS'); }); satu[0][2] = satu[0][2].replace('\n', '\n#define SS smoothstep\n');
    }
  }
  for (const [a, b, t] of baru.sort((x, y) => y[0] - x[0])) kode = kode.slice(0, a) + t + kode.slice(b);
  return kode;
}
const kecil = kode => transformSync(rumus(kode), { minify: true, format: polos ? undefined : 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none' }).code;

rmSync(ke, { recursive: true, force: true }); mkdirSync(ke);
const alamat = new Map(), taruh = (asal, nama, b) => { write(ke + nama, b); alamat.set(`'${asal}'`, `'${nama}'`); };
const sambung = s => { for (const [a, b] of alamat) s = s.replaceAll(a, b); return s; };
for (const f of ['mesin.cepat.wasm', 'mesin.wasm', 'mesin.lama.wasm']) taruh(f, f, read('web/' + f));
const mesin = isi('gudang.js') + '\n' + isi('mesin.js') + '\n';
for (const [asal, nama] of [['saraf.kerja.js', 'saraf.js'], ['dalam.kerja.js', 'jarak.js']]) taruh(asal, nama, kecil(sambung(mesin + ganti(isi(asal), "importScripts('gudang.js', 'mesin.js');", ''))));
for (const [asal, nama] of [['pulih.js', 'jernih.js'], ['wajah.js', 'wajah.js']]) taruh(asal, nama, kecil(isi(asal)));

for (const f of ['ikon.svg']) write(ke + f, read('web/' + f));
let html = isi('index.html');
const skrip = /<script src="([\w.]+)"><\/script>\s*/g, daftar = [...html.matchAll(skrip)].map(x => x[1]);
// Yang panjang dan diulang puluhan sampai ratusan kali diberi nama pendek: 6 KB. Cuma yang mesin browsernya memang tidak meringkasnya sendiri (Math.min dan sejenisnya jangan, itu dipakai per piksel).
// console.error juga jangan: lapor.js menggantinya di tengah jalan
const PANJANG = [['buatElemen', 'x => document.createElement(x)', /\bdocument\.createElement(?=\()/g], ['jarakTitik', 'Math.hypot', /\bMath\.hypot(?=\()/g], ['dariPasangan', 'Object.fromEntries', /\bObject\.fromEntries(?=\()/g], ['isiPasangan', 'Object.entries', /\bObject\.entries(?=\()/g], ['namaKunci', 'Object.keys', /\bObject\.keys(?=\()/g], ['isiNilai', 'Object.values', /\bObject\.values(?=\()/g], ['gabungkan', 'Object.assign', /\bObject\.assign(?=\()/g],
  ['jadiDeret', 'Array.from', /(?<![\w.])Array\.from(?=\()/g], ['Pecahan32', 'Float32Array', /\bFloat32Array\b/g], ['Bita', 'Uint8Array', /(?<![\w.])Uint8Array\b/g], ['frameLagi', 'requestAnimationFrame', /(?<![\w.])requestAnimationFrame(?=\()/g], ['nanti0', 'setTimeout', /(?<![\w.])setTimeout(?=\()/g], ['seringDibaca', '{ willReadFrequently: true }', /\{ willReadFrequently: true \}/g]];
// Data filter (web/latihan.js) isinya ribuan angka berkoma tiga. Tiap angka jadi dua huruf, tanpa koma dan kurung: satu filter 0,6 jadi 0,3 KB. Hasil bacanya dicocokkan dengan aslinya di sini, angka demi angka
function padat(kode) {
  const { LATIHAN, FILTER } = new Function(kode + ';return { LATIHAN, FILTER }')(), KODE = Array.from({ length: 92 }, (_, i) => String.fromCharCode(i + 35)).filter(h => h !== '\\' && h !== '`').join(''), n = KODE.length;
  const dua = v => { const x = Math.round(v * 1000) + n * n / 2; if (x < 0 || x >= n * n || (x - n * n / 2) / 1000 !== v) throw new Error('angka filter tidak muat: ' + v); return KODE[Math.floor(x / n)] + KODE[x % n]; }, deret = a => a.map(dua).join('');
  const AREA = [...new Set(FILTER.flatMap(f => Object.keys(f[4])))], JENIS = [...new Set(FILTER.map(f => f[2]))];
  const isi = FILTER.map(([id, nama, jenis, { v, q, z, c, h, mood, ...lain }, area, ...efek]) => [id, nama, JENIS.indexOf(jenis), deret([...q, ...z.flat(), c, ...h.flat(), ...mood.p]), +!!mood.dark + 2 * !!mood.bw, Object.entries(area).map(([k, a]) => AREA.indexOf(k) + deret(a)).join(''), lain, ...efek]);
  const baru = `const [LATIHAN, FILTER] = (() => {
    const K = ${JSON.stringify(KODE)}, angka = s => Array.from({ length: s.length / 2 }, (_, i) => (K.indexOf(s[i * 2]) * ${n} + K.indexOf(s[i * 2 + 1]) - ${n * n / 2}) / 1000), per = (a, n) => Array.from({ length: a.length / n }, (_, i) => a.slice(i * n, i * n + n)), A = ${JSON.stringify(AREA)}, J = ${JSON.stringify(JENIS)};
    return [per(angka(${JSON.stringify(deret(LATIHAN.flatMap(r => [...r.slice(0, 11), r[11] / 1000])))}), 12).map(r => { r[11] = Math.round(r[11] * 1000); return r; }),
      ${JSON.stringify(isi).replace(/"([A-Za-z_]\w*)":/g, '$1:')}.map(([id, nama, j, s, m, a, lain, ...efek]) => { const v = angka(s); return [id, nama, J[j], { v: 3, q: v.slice(0, 5), z: per(v.slice(5, 15), 2), c: v[15], h: per(v.slice(16, 40), 4), mood: { p: v.slice(40), ...(m & 1 && { dark: true }), ...(m & 2 && { bw: true }) }, ...lain }, dariPasangan(per(a, 21).map(x => [A[x[0]], angka(x.slice(1))])), ...efek]; })];
  })();`;
  const baca = new Function('dariPasangan', baru + ';return { LATIHAN, FILTER }')(Object.fromEntries);
  if (JSON.stringify(baca) !== JSON.stringify({ LATIHAN, FILTER })) throw new Error('data filter yang dipadatkan tidak sama dengan aslinya');
  return baru;
}
// Nama metode yang dipanggil puluhan kali ditulis sekali, dipanggil lewat kurung siku: 2 KB. Jangan yang dipakai per piksel
const METODE = [['dengar', 'addEventListener'], ['atribut', 'setAttribute'], ['kanvas2', 'getContext'], ['ukurKotak', 'getBoundingClientRect'], ['isiAnak', 'replaceChildren'], ['cegah', 'preventDefault'], ['ambilPiksel', 'getImageData'], ['taruhPiksel', 'putImageData'], ['gambarKe', 'drawImage'], ['glAktif', 'activeTexture'], ['glBingkai', 'bindFramebuffer'], ['glAtur', 'texParameteri'], ['glSatuI', 'uniform1i'], ['glGambar', 'texImage2D'], ['glSatuF', 'uniform1f'], ['tangkapJari', 'setPointerCapture'], ['glPasang', 'bindTexture'], ['glBaru', 'createTexture'], ['warnaHenti', 'addColorStop'], ['glLetak', 'getUniformLocation'], ['piksel0', 'createImageData'], ['cariSatu', 'querySelector'], ['tiapSatu', 'forEach'], ['berisi', 'includes'], ['rangkum', 'reduce'], ['alihkan', 'toggle'], ['desimal', 'toFixed'], ['glWadah', 'createFramebuffer'], ['letakIsi', 'indexOf'], ['potongan', 'subarray']];
// Sama, untuk yang dibaca atau diisi, bukan dipanggil: 3 KB
const SIFAT = [['sembunyi', 'hidden'], ['kanvasnya', 'canvas'], ['sasaran', 'target'], ['titipan', 'dataset'], ['glTumpukan', 'TEXTURE_2D_ARRAY'], ['kiriLayar', 'offsetLeft'], ['gulungKiri', 'scrollLeft'], ['waktuGanti', 'onchange'], ['dicentang', 'checked'], ['diKlik', 'onclick'], ['jariKe', 'pointerId'], ['anakAnak', 'children'], ['jariX', 'clientX'], ['jariY', 'clientY'], ['dimatikan', 'disabled'], ['tinggiLayar', 'offsetHeight'], ['lebarLayar', 'offsetWidth'], ['glLampiran', 'COLOR_ATTACHMENT0'], ['glKecil', 'TEXTURE_MIN_FILTER'], ['glBesar', 'TEXTURE_MAG_FILTER'], ['glJepit', 'CLAMP_TO_EDGE'], ['glMendatar', 'TEXTURE_WRAP_S'], ['glTegak', 'TEXTURE_WRAP_T'], ['mutuHalus', 'imageSmoothingQuality'], ['caraTumpuk', 'globalCompositeOperation'], ['isiTulisan', 'textContent'], ['daftarKelas', 'classList'], ['glDatar', 'TEXTURE_2D'], ['glBita', 'UNSIGNED_BYTE'], ['glTarget', 'FRAMEBUFFER']];
const singkat = kode => `const ${[...PANJANG, ...[...METODE, ...SIFAT].map(([n, x]) => [n, `'${x}'`])].map(([n, x]) => `${n} = ${x}`).join(', ')};\n${SIFAT.reduce((k, [n, x]) => k.replace(new RegExp(`(\\?)?\\.${x}\\b(?!\\()`, 'g'), (m, q) => q ? `?.[${n}]` : `[${n}]`), METODE.reduce((k, [n, x]) => k.replace(new RegExp(`(\\?)?\\.${x}(?=\\??\\.?\\()`, 'g'), (m, q) => q ? `?.[${n}]` : `[${n}]`), PANJANG.reduce((k, [n, , pola]) => k.replace(pola, n), kode)))}`;
taruh('halaman', 'rupafoto.js', kecil(singkat(sambung(daftar.map(f => f === 'latihan.js' ? padat(isi(f)) : isi(f)).join('\n')))));
let pertama = true;
html = html.replace(skrip, () => pertama ? (pertama = false, `<script src=${alamat.get("'halaman'").replaceAll("'", '"')}></script>`) : '');
html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/(<style>)([\s\S]*?)(<\/style>)|(<script>)([\s\S]*?)(<\/script>)|\s+/g, (x, a, css, b, c, js, d) =>
  a ? a + transformSync(css, { loader: 'css', minify: true, charset: 'utf8' }).code.trim() + b : c ? c + kecil(js).trim() + d : ' ');
// Pagar: halaman ini cuma boleh menjalankan skripnya sendiri dan cuma boleh menghubungi web ini dan gudangnya.
const pagar = Object.entries({
  'default-src': "'none'", 'script-src': "'self' 'wasm-unsafe-eval'", 'style-src': "'self' 'unsafe-inline'",
  'img-src': "'self' data: blob:", 'connect-src': `'self' data: blob: ipc: http://ipc.localhost`, 'worker-src': "'self' blob:", 'base-uri': "'none'", 'form-action': "'none'",
}).map(x => x.join(' ')).join(';');
html = ganti(html, '<meta charset="utf-8">', `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${pagar}">`);
// Tanda kutip di isi yang cuma satu kata tidak wajib: 1,3 KB. Yang menempel ke "/>" dibiarkan, garis miringnya nanti ikut terbaca
html = html.replace(/<(style|script)>[\s\S]*?<\/\1>|="([\w-]+)"(?=[ >])/g, (x, a, isi) => a ? x : '=' + isi);
write(ke + 'index.html', html.replace(/> (?=<(?:meta|link|title|style|script|\/?head|body|\/?html))/g, '>').trim() + '\n');

cpSync('web/vendor', ke + 'vendor', { recursive: true });
console.log(daftar.length, 'skrip halaman digabung');

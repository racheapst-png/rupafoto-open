// Otak kecil kedua (uji/perintah/keluh.py): mengenali keluhan ("kok ga fokus sih"). Menyerobot otak utama cuma kalau yakin, sisanya dibiarkan
function Keluh(isi) {
  const b = new Uint8Array(isi), n = b.indexOf(10), L = new TextDecoder().decode(b.subarray(0, n)).split('|'), skala = +L.pop(), W = new Int8Array(b.buffer, b.byteOffset + n + 1), N = 4096, K = L.length, sandi = new TextEncoder();
  const hash = s => { let h = 2166136261; for (const c of sandi.encode(s)) h = Math.imul(h ^ c, 16777619); return (h >>> 0) % N; };
  // Tiap keluhan jadi perintah baku yang sudah dimengerti, jadi takarannya tetap diurus yang lama
  const BAKU = { 'terang+': 'gelapin dikit', 'terang-': 'cerahin', /* labelnya menurut keluhannya: terang+ = kesilauan */ tajam: 'perjelas fotonya', 'grain-': 'hapus grain', cantik: 'percantik', 'pekat+': 'bikin warnanya lebih hidup', 'pekat-': 'kurangi saturasi', 'buram+': 'kaburin latarnya' };
  // utama = bacaan otak utama, paham = pembacanya. Dikembalikan utama kalau dia sudah menangkap maksud yang sama (takarannya lebih lengkap) atau memang diminta mengaburkan latar
  return (teks, utama, paham) => {
    const w = teks.toLowerCase().replace(/(.)\1{2,}/g, '$1').replace(/[^a-z]+/g, ' ').trim().split(' '), f = [...w, ...w.slice(1).map((x, i) => w[i] + '_' + x)];
    for (const x of w) { const y = `<${x}>`; for (const p of [3, 4]) for (let i = 0; i + p <= y.length; i++) f.push(y.slice(i, i + p)); }
    const v = new Map(); for (const x of f) { const h = hash(x); v.set(h, (v.get(h) ?? 0) + 1); }
    const panjang = Math.hypot(...v.values()) + 1e-6, z = L.map((_, k) => { let s = W[N * K + k]; for (const [h, x] of v) s += W[h * K + k] * x / panjang; return s * skala; });
    const puncak = Math.max(...z), i = z.indexOf(puncak), yakin = 1 / z.reduce((s, x) => s + Math.exp(x - puncak), 0), l = L[i];
    if (l === 'bukan' || yakin < 0.7 || utama.some(a => a.apa === 'buram+')) return utama;
    const mau = l === '^hapus' ? [{ apa: 'isi', aksi: 'hapus', kata: teks }] : l === 'luar' ? [{ apa: 'luar', di: '', kata: teks }] : paham(BAKU[l]);
    return utama.some(a => mau.some(b => a.apa === b.apa && (b.apa !== 'isi' || a.aksi === b.aksi))) ? utama : mau;
  };
}

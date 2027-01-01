// Double exposure: dua foto dijadikan satu, meniru cara kamera. Di kamera cahaya kedua jepretan dijumlah di sensor yang sama:
// alas yang putihnya sudah mentok tidak bisa tambah terang, jadi foto kedua cuma muncul di tempat yang gelap di foto pertama.
// Fotonya sudah jadi, jadi jepretan pertamanya disiapkan dulu: alasnya dibuat putih mentok dan bendanya digelapkan. Yang alasnya tidak putih dipotong dulu latarnya.
const Dobel = (() => {
  const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D src, dua, alas; uniform vec4 letak, nada; uniform vec3 atur, satu, kertas;
vec3 lin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045,c)); }
vec3 mata(vec3 c){ return mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-.055, step(.0031308,c)); }
void main(){
  // satu = letak dan besar foto pertama. Pinggir foto yang kelihatan di dalam gambar dipudarkan, supaya badan yang terpotong tidak berupa garis lurus
  vec2 q=(uv-.5-satu.xy)/satu.z+.5, e=clamp(q/clamp(1.+2.*satu.xy-satu.z,1e-4,.14),0.,1.)*clamp((1.-q)/clamp(1.-2.*satu.xy-satu.z,1e-4,.14),0.,1.);
  vec4 a=texture(alas,q); a.y*=e.x*e.y; vec3 c=texture(src,q).rgb/a.x, w=lin(kertas); float y=dot(c,vec3(.299,.587,.114));
  float t=clamp((y-nada.x)/(nada.y-nada.x),0.,1.); t=mix(t,t*t*(3.-2.*t),nada.w); t=mix(t,max(t,y*.7),atur.y); // warnanya diminta kelihatan: yang gelap ikut dibuka
  vec3 s=min(lin(clamp(mix(vec3(t),c*t/max(y,.02),atur.y),0.,1.))*nada.z,1.);
  vec3 isi=lin(texture(dua,uv*letak.xy+letak.zw).rgb)*atur.x;
  // Alasnya kertas yang warnanya bisa dipilih. Yang difoto di alas terang (atur.z) seluruhnya tercetak di kertas itu, yang dipotong cuma latarnya
  o=vec4(mata(mix(w,s*mix(vec3(1),w,atur.z),a.y)+min(isi,1.)*a.y*(1.-s)),1);
}`;
  const abu = (d, i) => (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255, bagian = (v, q) => v[Math.min(v.length - 1, v.length * q | 0)];
  const baca = (c, w, h) => { const o = Gpu.resized(c, w, h), d = o.getContext('2d').getImageData(0, 0, w, h).data; Gpu.drop(o); return d; };

  // Jepretan pertama. Alasnya terang = tinggal diratakan (difoto pakai HP pasti ada bayangannya). Kalau tidak, potong(src) yang memisahkan bendanya
  async function siap(src, potong) {
    const s = 96 / Math.max(src.width, src.height), w = Math.max(16, Math.round(src.width * s)), h = Math.max(16, Math.round(src.height * s)), n = w * h, d = baca(Engine.fit(src, 768), w, h);
    const L = Float32Array.from({ length: n }, (_, i) => abu(d, i * 4)), pudar = i => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) < 46, tepi = [...L.keys()].filter(i => i % w < 3 || i % w > w - 4 || i < w * 3 || i >= n - w * 3);
    const terang = bagian(Float32Array.from(tepi, i => L[i]).sort(), 0.7), putih = i => L[i] > terang * 0.72 && pudar(i), luas = v => v.filter(putih).length / v.length;
    if (terang > 0.42 && luas(tepi) > 0.72 && bagian(Float32Array.from(L).sort(), 0.06) < terang * 0.62) {
      // Terang alas di tiap tempat: yang bukan alas diisi dari alas di sekitarnya
      let a = Float32Array.from(L, (v, i) => putih(i) ? v : 0), b = Float32Array.from(a, v => +(v > 0)); const r = Math.round(w / 7);
      for (let i = 0; i < 3; i++) { a = Spots.box(a, w, h, r); b = Spots.box(b, w, h, r); }
      const map = new Float32Array(n * 4); for (let i = 0; i < n; i++) { map[i * 4] = Math.max(0.2, b[i] > 0.02 ? a[i] / b[i] : terang); map[i * 4 + 1] = 1; }
      const V = Float32Array.from(L, (v, i) => v / map[i * 4]).sort();
      return { cara: 'alas', alas: [map, w, h], nada: [Math.min(0.55, bagian(V, 0.04) * 1.25 + 0.04), 0.86, 1.25, 1] };
    }
    const p = await potong(src); if (!p) throw new Error('Bendanya tidak ketemu. Pakai foto yang bendanya jelas, atau foto benda gelap di alas putih');
    const map = new Float32Array(p.w * p.h * 4), k = baca(src, p.w, p.h), v = [];
    for (let i = 0; i < p.m.length; i++) { map[i * 4] = 1; map[i * 4 + 1] = p.m[i]; if (p.m[i] > 0.9 && i % 7 === 0) v.push(abu(k, i * 4)); }
    v.sort((a, b) => a - b);
    return { cara: 'potong', alas: [map, p.w, p.h], nada: [bagian(v, 0.1), Math.max(bagian(v, 0.97), bagian(v, 0.1) + 0.3), 0.62, 0.55] };
  }
  const muat = (src, dua, z) => { const A = src.width / src.height, B = dua.width / dua.height; return [Math.min(1, A / B) / z, Math.min(1, B / A) / z]; };
  // k = { x, y: geser foto kedua (-1..1), z: besarnya (1..3), ax, ay, az: letak dan besar foto pertama, latar: warna alasnya (#rrggbb), isi: terang foto kedua (stop), warna: warna foto pertama yang disisakan, gelap: sekuat apa bendanya digelapkan }
  function gambar(src, dua, d, { x = 0, y = 0, z = 1, ax = 0, ay = 0, az = 1, latar = '#ffffff', isi = 0, warna = 0, gelap = 0 } = {}) {
    const [sx, sy] = muat(src, dua, z), [a, b, c, e] = d.nada;
    return Gpu.redraw(src, FRAG, { dua, alas: d.alas }, { letak: [sx, sy, (1 - sx) * (0.5 + x / 2), (1 - sy) * (0.5 + y / 2)], nada: [clamp(a + gelap * 0.3), b, c, e], atur: [2 ** isi, warna, +(d.cara === 'alas')], satu: [ax * src.height / src.width, ay, az], kertas: [1, 3, 5].map(i => parseInt(latar.slice(i, i + 2), 16) / 255) }, 'menggabung');
  }
  // Foto kedua yang gelap dibuka dulu, yang keterangan diredam: isinya harus kebaca, tapi putihnya jangan hilang di alas yang putih
  function stop(c) {
    const d = baca(c, 64, 64), v = []; for (let i = 0; i < d.length; i += 4) v.push(abu(d, i));
    return clamp(Math.log2(0.32 / Math.max(0.05, bagian(v.sort((a, b) => a - b), 0.6))) * 1.2, -0.25, 1.4);
  }
  // Geseran jari (bagian dari tinggi hasilnya) jadi letak foto kedua yang baru
  function geser(src, dua, { x, y, z }, dx, dy) {
    const [sx, sy] = muat(src, dua, z), baru = (v, d, s) => s > 0.999 ? v : clamp(v - d * s * 2 / (1 - s), -1, 1);
    return [baru(x, dx * src.height / src.width, sx), baru(y, dy, sy)];
  }
  return { siap, gambar, stop, geser };
})();

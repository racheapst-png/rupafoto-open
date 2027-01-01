// Perjelas foto: Real-ESRGAN general x4v3 (Xintao Wang, lisensi BSD-3) dijalankan langsung di GPU perangkat.
// Model ini cuma menajamkan yang ada di foto, tidak menggambar wajah baru. Supaya tetap jujur, hasilnya dikunci ke foto aslinya:
// tiap tempat dicari buremnya seberapa, lalu hasil yang diburemin segitu harus sama dengan foto asli. Selisihnya dikembalikan.
const Jelas = (() => {
  const { conv, canvas, resized, cut, drop, petak } = Gpu;
  const TILE = 320, EDGE = 24;            // ukuran kotak dan pinggiran yang dibuang, dalam piksel masukan jaringan
  const WORK = 3.2e6;                     // piksel masukan jaringan paling banyak, supaya HP tidak kelamaan
  const LONG = 4000, AREA = 16.7e6, GROW = 3; // sisi terpanjang, luas kanvas yang aman di iPhone, dan paling banyak diperbesar 3x
  const SHARP = [1 / 4, 1 / 3, 1 / 2, 2 / 3]; // pengecilan yang diuji waktu mengukur ketajaman aslinya
  const BLUR = [0.6, 0.9, 1.3, 1.8, 2.5, 3.4, 4.6], KEEP = 0.25; // burem yang dicoba; KEEP = selisih yang selalu dikembalikan walau mirip bintik
  const FAIL = 'Perangkat ini belum bisa memperjelas foto';

  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
`, LUMA = 'const vec3 Y=vec3(.299,.587,.114);';
  // Ubah ukuran satu arah. place = awal kotak, foto asli per piksel hasil, awal potongan foto, panjang foto
  const RESIZE = `${HEAD}uniform sampler2D t; uniform vec4 place; uniform bool down,vertical; out vec4 o;
float sinc(float x){ x*=3.14159265; return abs(x)<1e-4?1.:sin(x)/x; }
float kernel(float x){ x=abs(x);
  if(down) return x<3.?sinc(x)*sinc(x/3.):0.;
  return x<1.?(1.5*x-2.5)*x*x+1.:x<2.?((-.5*x+2.5)*x-4.)*x+2.:0.; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float s=max(1.,place.y), c=((vertical?gl_FragCoord.y:gl_FragCoord.x)+place.x)*place.y-.5, r=(down?3.:2.)*s, w=0.; vec3 a=vec3(0);
  for(float i=ceil(c-r);i<=c+r;i++){ float k=kernel((i-c)/s); int j=int(clamp(i,0.,place.w-1.)-place.z); a+=k*texelFetch(t,vertical?ivec2(p.x,j):ivec2(j,p.y),0).rgb; w+=k; }
  o=vec4(clamp(a/w,0.,1.),1); }`;
  // Keluaran jaringan (4x) dirata-rata ke ukuran hasil, ditemani foto aslinya di ukuran yang sama
  const JOIN = `${HEAD}uniform sampler2DArray t; uniform sampler2D low,real; uniform int q; layout(location=0) out vec4 s; layout(location=1) out vec4 y;
${LUMA}
void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*q; vec3 a=vec3(0);
  for(int i=0;i<q*q;i++){ ivec2 h=p+ivec2(i%q,i/q), l=h>>2, m=h&3; int k=m.y*4+m.x; vec3 d;
    for(int c=0;c<3;c++) d[c]=texelFetch(t,ivec3(l,c*4+(k>>2)),0)[k&3];
    a+=clamp(texelFetch(low,l,0).rgb+d,0.,1.); }
  a/=float(q*q); vec3 r=texelFetch(real,ivec2(gl_FragCoord.xy),0).rgb; s=vec4(a,dot(a,Y)); y=vec4(r,dot(r,Y)); }`;
  // Terang hasil jaringan diburemin 7 macam sekaligus
  const BLURS = `${HEAD}uniform sampler2D a,b; uniform float w[105]; uniform bool vertical; layout(location=0) out vec4 o; layout(location=1) out vec4 u;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(a,0)-1; o=u=vec4(0);
  for(int i=0;i<15;i++) for(int s=i==0?1:-1;s<2;s+=2){ ivec2 q=clamp(p+(vertical?ivec2(0,i*s):ivec2(i*s,0)),ivec2(0),m);
    vec4 x=texelFetch(a,q,0), z=vertical?texelFetch(b,q,0):x.aaaa; if(!vertical) x=z;
    o+=x*vec4(w[i*7],w[i*7+1],w[i*7+2],w[i*7+3]); u+=z*vec4(w[i*7+4],w[i*7+5],w[i*7+6],0); } }`;
  const MISS = `${HEAD}uniform sampler2D s,y,a,b; layout(location=0) out vec4 o; layout(location=1) out vec4 u;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float l=texelFetch(y,p,0).a; vec4 x=texelFetch(a,p,0), z=texelFetch(b,p,0); z.w=texelFetch(s,p,0).a; x=(x-l)*100.; z=(z-l)*100.; o=x*x; u=z*z; }`;
  const BOX = `${HEAD}uniform sampler2D a,b; uniform int r; uniform bool vertical; layout(location=0) out vec4 o; layout(location=1) out vec4 u;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(a,0)-1; o=u=vec4(0);
  for(int i=-r;i<=r;i++){ ivec2 q=clamp(p+(vertical?ivec2(0,i):ivec2(i,0)),ivec2(0),m); o+=texelFetch(a,q,0); u+=texelFetch(b,q,0); }
  o/=float(2*r+1); u/=float(2*r+1); }`;
  // Pilih burem yang paling cocok, lalu selisih foto asli dengan hasil yang sudah diburemin segitu
  const DIFF = `${HEAD}uniform sampler2D s,y,a,b,ea,eb; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 S=texelFetch(s,p,0), R=texelFetch(y,p,0), x=texelFetch(a,p,0), z=texelFetch(b,p,0), e=texelFetch(ea,p,0), f=texelFetch(eb,p,0); z.w=S.a;
  vec4 m=min(e,f); float n=min(min(m.x,m.y),min(m.z,m.w)), k=1./(n*.12+1e-3); vec4 g=exp((n-e)*k), h=exp((n-f)*k);
  o=vec4(R.rgb-S.rgb,R.a-(dot(g,x)+dot(h,z))/(dot(g,vec4(1))+dot(h,vec4(1)))); }`;
  const SOFT = `${HEAD}uniform sampler2D a; uniform float sigma; uniform bool vertical; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(a,0)-1; int r=int(3.*sigma+1.); float w=0.; o=vec4(0);
  for(int i=-r;i<=r;i++){ float k=exp(-float(i*i)/(2.*sigma*sigma)); o+=k*texelFetch(a,clamp(p+(vertical?ivec2(0,i):ivec2(i,0)),ivec2(0),m),0); w+=k; } o/=w; }`;
  const FINE = `${HEAD}uniform sampler2D d,low; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float r=(texelFetch(d,p,0).a-texelFetch(low,p,0).a)*100.; o=vec4(r*r,r,0,0); }`;
  const LOCK = `${HEAD}uniform sampler2D s,low,fine,v; uniform float noise; uniform int high; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.x,high-1-int(gl_FragCoord.y));
  float g=mix(${KEEP},1.,clamp(1.-4.*noise*noise/(texelFetch(v,p,0).x+1e-5),0.,1.));
  o=vec4(texelFetch(s,p,0).rgb+texelFetch(low,p,0).rgb+texelFetch(fine,p,0).y*.01*g,1); }`;

  let weights;
  const load = () => weights ??= Gudang.angka('jelas.bin', 'Alat perjelas').then(Gpu.penuh).catch(e => { weights = null; throw e; });

  class Net extends Gpu.Net {
    constructor(w) {
      super(FAIL);
      const first = this.program(conv(1, 4, 'slope')), mid = this.program(conv(16, 4, 'slope'));
      this.list = [...Array(34).keys()].map(l => l ? [mid, l === 33 ? 12 : 16] : [first, 16]);
      this.list.forEach(([, out], l) => { for (let o = 0; o < out; o++) { const n = (l ? 16 : 1) * 144 + 8, at = this.at ?? 0; this.weights(w.subarray(at, this.at = at + n)); } });
      this.step = Object.fromEntries(Object.entries({ RESIZE, JOIN, BLURS, MISS, BOX, DIFF, SOFT, FINE, LOCK }).map(([n, c]) => [n, this.program(c)]));
      this.photo = this.texture(this.gl.TEXTURE_2D, this.gl.NEAREST);
      this.pool = {};
    }
    // Tekstur kerja bernama, dibuat sekali lalu dipakai ulang tiap kotak
    room(name, w, h) {
      const gl = this.gl, old = this.pool[name];
      if (old?.w === w && old.h === h) return old.tex;
      if (old) gl.deleteTexture(old.tex);
      gl.activeTexture(gl.TEXTURE0);
      const tex = this.texture(gl.TEXTURE_2D, gl.NEAREST);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      this.pool[name] = { tex, w, h };
      return tex;
    }
    // Satu gambar: program, tekstur masuk { nama: tekstur }, angka { nama: nilai }, lalu nama tekstur keluarnya
    draw(name, inputs, values, w, h, ...outs) {
      const gl = this.gl, p = this.step[name], at = n => gl.getUniformLocation(p, n);
      const own = typeof outs[0] !== 'string' && outs[0], to = own ? [] : outs.map(n => this.room(n, w, h)); // own = langsung ke lapis masuk jaringan
      gl.useProgram(p);
      Object.entries(inputs).forEach(([n, t], i) => {
        const tex = typeof t === 'string' ? this.pool[t].tex : t;
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(n === 't' && name === 'JOIN' ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex); gl.uniform1i(at(n), i);
      });
      for (const [n, v] of Object.entries(values)) {
        if (n === 'w') gl.uniform1fv(at(n), v); else if (Array.isArray(v)) gl.uniform4fv(at(n), v);
        else if (typeof v === 'boolean' || ['r', 'q', 'high'].includes(n)) gl.uniform1i(at(n), +v); else gl.uniform1f(at(n), v);
      }
      if (own) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, own); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE, gl.NONE]);
      } else if (to.length) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame ??= gl.createFramebuffer());
        for (let i = 0; i < 2; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, to[i] ?? null, 0);
        gl.drawBuffers(to.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (own) gl.drawBuffers([0, 1, 2, 3].map(k => gl.COLOR_ATTACHMENT0 + k));
    }
    // cut = potongan foto asli mulai di ox,oy. lx,ly = kotak di masukan jaringan, tx,ty = kotak yang sama di hasil
    run(cut, { ox, oy, lx, ly, lw, lh, tx, ty, tw, th }, plan, noise) {
      const gl = this.gl, { q, f, W, H, w, h } = plan, kx = w / W, ky = h / H, zx = kx * 4 / q, zy = ky * 4 / q;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.photo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cut);
      const size = (ow, oh, sx, sy, x, y, out) => {
        this.draw('RESIZE', { t: this.photo }, { place: [x, sx, ox, w], down: sx > 1, vertical: false }, ow, cut.height, out + 'h');
        this.draw('RESIZE', { t: out + 'h' }, { place: [y, sy, oy, h], down: sy > 1, vertical: true }, ow, oh, out);
      };
      size(lw, lh, zx, zy, lx, ly, 'low');
      size(tw, th, kx, ky, tx, ty, 'real');
      this.size(lw, lh, 16);
      this.draw('RESIZE', { t: 'lowh' }, { place: [ly, zy, oy, h], down: zy > 1, vertical: true }, lw, lh, this.sides[0].fbo[0]);
      const net = this.layers(this.list), go = (n, i, v, ...o) => this.draw(n, i, v, tw, th, ...o), R = Math.max(4, Math.round(6 * f)), r = Math.max(2, Math.round(1.5 * f));
      go('JOIN', { t: net, low: 'low', real: 'real' }, { q }, 's', 'y');
      go('BLURS', { a: 's', b: 's' }, { w: TAPS, vertical: false }, 'c', 'd'); go('BLURS', { a: 'c', b: 'd' }, { w: TAPS, vertical: true }, 'a', 'b');
      go('MISS', { s: 's', y: 'y', a: 'a', b: 'b' }, {}, 'c', 'd');
      go('BOX', { a: 'c', b: 'd' }, { r: R, vertical: false }, 'e', 'f'); go('BOX', { a: 'e', b: 'f' }, { r: R, vertical: true }, 'c', 'd');
      go('DIFF', { s: 's', y: 'y', a: 'a', b: 'b', ea: 'c', eb: 'd' }, {}, 'e');
      go('SOFT', { a: 'e' }, { sigma: 3 * f, vertical: false }, 'f'); go('SOFT', { a: 'f' }, { sigma: 3 * f, vertical: true }, 'a');
      go('FINE', { d: 'e', low: 'a' }, {}, 'b');
      go('BOX', { a: 'b', b: 'b' }, { r, vertical: false }, 'c', 'd'); go('BOX', { a: 'c', b: 'd' }, { r, vertical: true }, 'e', 'f');
      gl.canvas.width = tw; gl.canvas.height = th;
      go('LOCK', { s: 's', low: 'a', fine: 'b', v: 'e' }, { noise: noise * 100, high: th });
    }
  }
  // Bobot burem 7 macam, i = jarak dari tengah
  const TAPS = (() => {
    const k = BLUR.map(s => [...Array(15).keys()].map(i => Math.exp(-i * i / 2 / s / s))), sum = k.map(t => t.reduce((a, v, i) => a + (i ? 2 : 1) * v, 0));
    return Float32Array.from({ length: 105 }, (_, i) => k[i % 7][i / 7 | 0] / sum[i % 7]);
  })();

  /* ---------- ukur foto ---------- */
  const pct = (list, p) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };
  const luma = (d, i) => (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
  // Seberapa tajam foto ini sebenarnya: 1 = setajam ukurannya, 1/8 = isinya cuma seperdelapan ukurannya (foto kecil yang dibesarkan, atau burem).
  // Diukur di empat ukuran: selama dikecilkan separuh lagi tidak ada yang hilang, berarti isinya memang lebih kecil dari itu
  function sharpness(src) {
    const list = [];
    for (let z = 1; z <= 8 && (z === 1 || Math.min(src.width, src.height) / z >= 100); z *= 2) {
      const s = z > 1 ? resized(src, Math.round(src.width / z), Math.round(src.height / z)) : src;
      list.push(lost(s)); if (z > 1) drop(s);
    }
    let k = 1;
    for (let i = 0; ; i++, k /= 2) {
      const [quarter, third, half, most, all] = list[i], wide = Math.max(...list.slice(i, i + 3).map(l => l[4])), tiny = Math.max(0.02 * all, 0.008 * wide, 0.004); // 0.004 = selisih yang sudah tidak kelihatan mata
      if (i < list.length - 1 && half < Math.max(0.1 * quarter, tiny)) continue;
      return most < Math.max(0.06 * third, 0.4 * tiny) ? k * 2 / 3 : k;
    }
  }
  // Detail yang hilang kalau fotonya dikecilkan sebanyak SHARP lalu dibesarkan lagi, dan detail seluruhnya.
  // Yang diperiksa 12 kotak paling berisi, supaya foto dengan latar burem tetap dinilai dari objeknya.
  const N = 192, back = SHARP.map(k => {
    const n = N * k, sinc = x => Math.abs(x) < 1e-6 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const make = (from, to, r, f) => Array.from({ length: to }, (_, i) => {
      const z = from / to, s = Math.max(1, z), c = (i + 0.5) * z, row = new Float32Array(from); let t = 0;
      for (let j = 0; j < from; j++) { const x = Math.abs(j + 0.5 - c) / s; if (x < r) t += row[j] = f(x); }
      return row.map(v => v / t);
    });
    const D = make(N, n, 3, x => sinc(x) * sinc(x / 3)), U = make(n, N, 2, x => x < 1 ? (1.5 * x - 2.5) * x * x + 1 : ((-0.5 * x + 2.5) * x - 4) * x + 2);
    return U.map(u => { const row = new Float32Array(N); u.forEach((v, j) => { if (v) for (let i = 0; i < N; i++) row[i] += v * D[j][i]; }); const on = []; row.forEach((v, i) => { if (Math.abs(v) > 1e-4) on.push(i, v); }); return on; });
  });
  function lost(src) {
    const w = src.width, h = src.height, k = Math.min(1, 1200 / Math.max(w, h)), s = resized(src, Math.max(8, Math.round(w * k)), Math.max(8, Math.round(h * k)));
    const d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, step = Math.max(4, Math.round(N * k)), spots = [];
    for (let y = 0; y + step <= s.height || !y; y += step) for (let x = 0; x + step <= s.width || !x; x += step) {
      let e = 0;
      for (let j = y + 1; j < Math.min(s.height, y + step); j += 2) for (let i = x + 1; i < Math.min(s.width, x + step); i += 2) {
        const p = (j * s.width + i) * 4, a = luma(d, p); e += (a - luma(d, p - 4)) ** 2 + (a - luma(d, p - s.width * 4)) ** 2;
      }
      spots.push([e, Math.max(0, Math.min(w - N, Math.round(x / k))), Math.max(0, Math.min(h - N, Math.round(y / k)))]);
    }
    const c = canvas(N, N), x = c.getContext('2d', { willReadFrequently: true }), all = [[], [], [], [], []];
    for (const [, sx, sy] of spots.sort((a, b) => b[0] - a[0]).slice(0, 12)) {
      x.fillRect(0, 0, N, N); cut(x, src, sx, sy, N, N, 0, 0, N, N);
      const p = x.getImageData(0, 0, N, N).data, y = Float32Array.from({ length: N * N }, (_, i) => luma(p, i * 4));
      const cells = f => { for (let j = 8; j + 16 <= N - 8; j += 8) for (let i = 8; i + 16 <= N - 8; i += 8) { let e = 0; for (let v = 0; v < 16; v++) for (let u = 0; u < 16; u++) e += f((j + v) * N + i + u) ** 2; if (sx + i + 28 <= w && sy + j + 28 <= h) f.list.push(e); } };
      const against = (R, list) => {
        const t = new Float32Array(N * N), z = new Float32Array(N * N);
        for (let j = 0; j < N; j++) R.forEach((on, i) => { let a = 0; for (let n = 0; n < on.length; n += 2) a += on[n + 1] * y[j * N + on[n]]; t[j * N + i] = a; });
        R.forEach((on, j) => { for (let n = 0; n < on.length; n += 2) for (let i = 0; i < N; i++) z[j * N + i] += on[n + 1] * t[on[n] * N + i]; });
        cells(Object.assign(i => y[i] - z[i], { list }));
      };
      back.forEach((R, i) => against(R, all[i]));
      against(WIDE, all[4]);
    }
    return all.map((v, i) => pct(v, 0.95) - (i < 4 ? pct(v, 0.1) : 0)); // yang ada di mana-mana itu bintik, bukan detail
  }
  const WIDE = Array.from({ length: N }, (_, i) => { const on = []; let t = 0; for (let j = Math.max(0, i - 10); j <= Math.min(N - 1, i + 10); j++) { const v = Math.exp(-((j - i) ** 2) / 18); on.push(j, v); t += v; } return on.map((v, n) => n & 1 ? v / t : v); });
  // Bintik di foto, supaya bintik tidak ikut dikembalikan. Diukur di ukuran hasil.
  function noise(src, W, H) {
    const nx = Math.min(12, Math.max(1, W >> 6)), ny = Math.min(12, Math.max(1, H >> 6)), c = canvas(nx * 64, ny * 64), x = c.getContext('2d', { willReadFrequently: true }), list = [];
    const kx = src.width / W, ky = src.height / H;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cut(x, src, (nx > 1 ? i / (nx - 1) : 0) * Math.max(0, src.width - 64 * kx), (ny > 1 ? j / (ny - 1) : 0) * Math.max(0, src.height - 64 * ky), 64 * kx, 64 * ky, i * 64, j * 64, 64, 64);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y += 8) for (let u = 0; u < c.width; u += 8) list.push(Gpu.rough((i, j) => luma(d, ((y + j) * c.width + u + i) * 4))[0]);
    return Math.sqrt(pct(list, 0.05));
  }

  /* ---------- satu foto ---------- */
  // Foto burem dikecilkan dulu sampai ketajamannya pas dengan ukurannya, baru dibesarkan 4x lalu dirapatkan ke ukuran hasil (q)
  function plan(w, h, k, grow) {
    const f = grow ?? Math.max(1, Math.min(GROW, 4 * k, LONG / Math.max(w, h), Math.sqrt(AREA / (w * h)))), s = Math.min(1, Math.sqrt(AREA / (w * h)));
    const W = Math.max(4, Math.floor(w * f * s / 4) * 4), H = Math.max(4, Math.floor(h * f * s / 4) * 4);
    let q = Math.min(4, Math.max(1, Math.ceil(4 * k / (f * s) - 0.2)));
    while (q > 1 && W * H * q * q / 16 > WORK) q--;
    return { w, h, W, H, q, f };
  }
  // Wajah kecil yang isinya cuma sedikit piksel paling gampang jadi aneh, jadi makin kecil wajahnya makin banyak foto aslinya yang dipakai
  function calm(x, src, faces, p) {
    for (const [fx, fy, fw, fh] of faces) {
      const wide = fw * p.W * p.q / 4, keep = 0.6 * (1 - Math.min(1, Math.max(0, (wide - 20) / 40)));
      if (!keep) continue;
      Gpu.oval(x, (fx + fw / 2) * p.W, (fy + fh / 2) * p.H, Math.max(fw * p.W, fh * p.H) * 0.8, keep, src, 0, 0, p.W, p.H);
    }
  }
  // Logo dan tulisan dua warna: model AI-nya tidak dipakai, tepinya ditarik tajam mesin kecil logo.wasm (rust/logo), jauh lebih ringan. null = bukan gambar seperti itu
  let penajam;
  async function dwiwarna(src) {
    const { width: w, height: h } = src, k = Math.min(4, 2400 / Math.max(w, h) | 0);
    if (k < 2) return null;
    const modul = await (penajam ??= Gudang.angka('logo.wasm').then(b => WebAssembly.compile(b)).catch(e => { penajam = null; throw e; }));
    const { memory, ambil, kenali, besarkan } = (await WebAssembly.instantiate(modul)).exports; // baru tiap kali, supaya memorinya tidak mengendap
    const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
    const px = x.getImageData(0, 0, w, h).data, p = ambil(px.length); new Uint8Array(memory.buffer).set(px, p); drop(c);
    if (!kenali(p, w, h)) return null;
    const o = besarkan(p, w, h, k), out = canvas(w * k, h * k);
    out.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(memory.buffer, o, w * h * k * k * 4), w * k, h * k), 0, 0);
    return out;
  }
  // src = foto ukuran penuh, faces = [x, y, lebar, tinggi] 0-1. step(0-1) dipanggil tiap kotak; kalau mengembalikan false, berhenti dan hasilnya null.
  // Kalau isi aslinya cuma sedikit piksel (foto kecil, atau besar tapi burem), dikerjakan pemulih yang jauh lebih teliti dulu, baru dibesarkan lagi
  // least = paling sedikit jadi berapa kali ukuran fotonya. Zoom tajam memintanya 2, supaya potongan yang burem pun tetap jadi lebih besar
  async function sharpen(src, faces = [], step = () => true, least = 1) {
    const logo = !faces.length && await dwiwarna(src).catch(e => (console.warn('Penajam logo tidak jalan', e), null));
    if (logo) return { out: logo, plain: false, logo: true };
    least = Math.max(1, Math.min(least, LONG / Math.max(src.width, src.height)));
    const k = sharpness(src), berat = await Berat.perjelas(src, faces, step, least, k, same); if (berat !== undefined) return berat;
    const real = k > 0.25 ? null : [Math.round(src.width * k), Math.round(src.height * k)]; let best = null; // real = ukuran isi yang sebenarnya, kalau jauh lebih kecil dari fotonya
    for (const z of k < 1 ? [k, 1] : [1]) {
      const got = await attempt(src, faces, step, z, least);
      if (!got) { drop(best?.out); return null; }
      got.like = same(src, got.out, faces);
      if (got.like > 1) { drop(best?.out); return { ...got, real }; }
      console.warn('Hasil perjelas tidak mirip aslinya', z, got.like);
      if (best && best.like > got.like) drop(got.out); else { drop(best?.out); best = got; }
    }
    // Semua percobaan mengubah bentuknya: lebih baik foto aslinya yang dibesarkan halus daripada wajah karangan
    const out = resized(src, best.out.width, best.out.height); drop(best.out);
    return { out, plain: false, same: true, real };
  }
  // Hasilnya masih orang dan benda yang sama atau tidak: hasil dikecilkan ke ukuran asli, lalu detailnya dicocokkan, di seluruh foto dan di tiap wajah.
  // Di atas 1 = masih sama. Cukup lolos di salah satu: detail halusnya cocok, atau (foto berbintik, bintiknya memang hilang) detail sedangnya cocok sekali
  function same(src, out, faces) {
    const z = Math.min(1, 900 / Math.max(src.width, src.height)), w = Math.max(8, Math.round(src.width * z)), h = Math.max(8, Math.round(src.height * z));
    const gray = s => { const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; drop(c); return Float32Array.from({ length: w * h }, (_, i) => luma(d, i * 4)); };
    const soft = (v, r) => r ? Spots.box(Spots.box(v, w, h, r), w, h, r) : v, detail = (v, r) => { const m = soft(v, r); return v.map((x, i) => x - m[i]); }, a = gray(src), b = gray(out);
    const areas = [[0, 0, 1, 1], ...faces.filter(f => f[2] * w > 10)].map(([x, y, fw, fh]) => [Math.max(0, x * w | 0), Math.max(0, y * h | 0), Math.min(w, Math.ceil((x + fw) * w)), Math.min(h, Math.ceil((y + fh) * h))]);
    // Foto asli yang burem dibandingkan dengan hasil yang diburemkan segitu juga (r)
    const match = (blur, need) => { const A = detail(soft(a, blur), 3 + blur), tries = [0, 1, 2, 3].map(r => detail(soft(b, r), 3 + blur)); return Math.min(...areas.map(([l, t, R, e]) => Math.max(...tries.map(B => { let p = 0, x = 1e-6, y = 1e-6; for (let j = t; j < e; j++) for (let i = l; i < R; i++) { const n = j * w + i; p += A[n] * B[n]; x += A[n] ** 2; y += B[n] ** 2; } return p / Math.sqrt(x * y); })))) / need; };
    return Math.max(match(0, 0.86), match(1, 0.985));
  }
  async function attempt(src, faces, step, k, least) {
    const w = Math.round(src.width * k), h = Math.round(src.height * k);
    // Hasilnya tidak pernah lebih kecil dari yang diminta
    const lebar = Math.round(src.width * least), full = got => { if (!got || got.out.width >= (least > 1 ? lebar - 4 : lebar)) return got; const out = resized(got.out, lebar, Math.round(src.height * least)); drop(got.out); return { ...got, out }; }; // 4 = hasilnya selalu kelipatan 4
    // Model ringan membesarkan 4x, jadi foto yang isinya lebih kecil dari seperempatnya dikecilkan dulu
    const plain = async () => { if (k >= 0.25) { const got = await light(src, faces, step, k); return least > 1 ? full(got) : got; } const s = resized(src, w * 4, h * 4), got = await light(s, faces, step, 0.25); drop(s); return full(got); };
    if (!Pulih.few(w, h)) return plain();
    let on = true;
    const small = resized(src, w, h), got = await Pulih.restore(small, src, async t => on = await step(t * 0.85)).catch(e => { console.warn('Pemulih tidak jalan', e); return null; });
    drop(small);
    if (!on) return null;
    if (!got) { const less = await plain(); return less && { ...less, lite: true }; } // terlalu lambat atau memorinya tidak cukup
    const grow = Gpu.soft() ? 1 : Math.min(2, 2200 / Math.max(got.width, got.height));
    if (grow < 1.15) return full({ out: got, plain: false });
    const big = await light(got, [], t => step(0.85 + t * 0.15), sharpness(got), grow);
    drop(got);
    return full(big);
  }
  async function light(src, faces, step, k, grow) {
    const w = await load(), p = plan(src.width, src.height, k, grow), n = noise(src, p.W, p.H), net = new Net(w);
    try {
      // Kotak dihitung per 4 piksel hasil = q piksel masukan jaringan
      const uw = p.W / 4, uh = p.H / 4, edge = Math.max(12, Math.ceil(EDGE / p.q)), most = Math.floor(TILE / p.q);
      const tu = Math.min(most, uw + 2 * edge), tv = Math.min(most, uh + 2 * edge), cu = tu - 2 * edge, cv = tv - 2 * edge;
      const out = canvas(p.W, p.H), x = out.getContext('2d'), kx = p.w / p.W, ky = p.h / p.H, mx = Math.ceil(12 * Math.max(1, kx / p.q)) + 3, my = Math.ceil(12 * Math.max(1, ky / p.q)) + 3;
      const cut = canvas(Math.min(p.w, Math.ceil(tu * 4 * kx) + 2 * mx), Math.min(p.h, Math.ceil(tv * 4 * ky) + 2 * my)), cx = cut.getContext('2d');
      const all = Math.ceil(uw / cu) * Math.ceil(uh / cv); let i = 0;
      for (let v = 0; v < uh; v += cv) for (let u = 0; u < uw; u += cu) {
        await new Promise(ok => setTimeout(ok));
        if (!await step(i++ / all)) { drop(out, cut); return null; }
        const a = u - edge, b = v - edge, ox = Math.max(0, Math.min(p.w - cut.width, Math.floor(a * 4 * kx) - mx)), oy = Math.max(0, Math.min(p.h - cut.height, Math.floor(b * 4 * ky) - my));
        const pw = Math.min(cu * 4, p.W - u * 4), ph = Math.min(cv * 4, p.H - v * 4);
        petak(() => {
          cx.clearRect(0, 0, cut.width, cut.height); cx.drawImage(src, -ox, -oy);
          net.run(cut, { ox, oy, lx: a * p.q, ly: b * p.q, lw: tu * p.q, lh: tv * p.q, tx: a * 4, ty: b * 4, tw: tu * 4, th: tv * 4 }, p, n);
          if (net.gl.isContextLost()) throw new Error('Foto gagal diperjelas, memori perangkat tidak cukup. Tutup aplikasi lain lalu coba lagi');
          x.drawImage(net.gl.canvas, edge * 4, edge * 4, pw, ph, u * 4, v * 4, pw, ph);
        }, x, [u * 4, v * 4, pw, ph], src, [u * 4 * kx, v * 4 * ky, pw * kx, ph * ky]);
      }
      drop(cut);
      calm(x, src, faces, p);
      return { out, plain: k === 1 && p.W <= p.w * 1.05 };
    } finally { net.free(); }
  }
  return { sharpen, sharpness };
})();

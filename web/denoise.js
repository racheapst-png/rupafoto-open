// Hapus grain: jaringan saraf kecil FFDNet (Kai Zhang, lisensi MIT) dijalankan langsung di GPU perangkat.
// Kadar grain diukur dulu dari fotonya, per tingkat terang. Dibersihkan dua kali: butir kasar di ukuran setengah, lalu butir halus di ukuran penuh.
// Detailnya harus tetap seperti semula: jaringannya ditahan di tempat yang bertekstur, dan tekstur yang ikut terbuang dikembalikan (TEKSTUR, UNPACK). Yang dikembalikan cuma terangnya, jadi bintik warnanya tetap hilang.
const Denoise = (() => {
  const TILE = 256, EDGE = 16;   // dalam piksel setengah ukuran; EDGE = jangkauan jaringan dan pengukur teksturnya, dibuang dari tiap kotak

  const { conv, canvas, resized, drop, petak } = Gpu;

  // Terang satu titik, dan angka untuk tingkat terang itu
  const UMUM = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
const vec3 L=vec3(.299,.587,.114);
float di(float a[9],float y){ y=clamp(y,0.,1.)*8.; int i=int(min(y,7.)); return mix(a[i],a[i+1],y-float(i)); }
`;
  // Foto -> 3x4 piksel (2x2 jadi satu) + kadar grain di tempat itu
  const PACK = UMUM + `layout(location=0) out vec4 r; layout(location=1) out vec4 g; layout(location=2) out vec4 b; layout(location=3) out vec4 s;
uniform sampler2D src,low,lowClean,tone,peta; uniform vec4 place; uniform float level[9],halus;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(src,0)-1;
  vec3 c[4]; float jaga=1.;
  for(int i=0;i<4;i++){
    ivec2 q=min(p*2+ivec2(i&1,i>>1),m);
    c[i]=texelFetch(src,q,0).rgb;
    if(halus>.5){ vec2 u=(vec2(q)+.5)*.5/vec2(textureSize(low,0)); c[i]=clamp(c[i]+texture(lowClean,u).rgb-texture(low,u).rgb,0.,1.); }
  }
  r=vec4(c[0].r,c[1].r,c[2].r,c[3].r); g=vec4(c[0].g,c[1].g,c[2].g,c[3].g); b=vec4(c[0].b,c[1].b,c[2].b,c[3].b);
  float y=dot(texture(tone,place.xy+gl_FragCoord.xy*place.zw).rgb,L);
  if(halus>.5){ y=dot(texelFetch(lowClean,p,0).rgb,L); jaga=1.-.5*smoothstep(1.6,4.,texelFetch(peta,p,0).r); }
  s=vec4(di(level,y)*jaga,0,0,0);
}`;
  // Seberapa ramai detail halusnya dibanding grain-nya saja (1 = cuma grain). x: fotonya, y: yang dibuang jaringannya. Dihitung per 2x2 titik, RATA meratakannya
  const TEKSTUR = UMUM + `uniform sampler2D src,lowClean,peta; uniform sampler2DArray t; uniform float sebar[9],buang; out vec4 o;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(src,0)-1; float v[36], a[5]=float[5](1.,4.,6.,4.,1.), y=0., e=0.;
  for(int i=0;i<36;i++){
    ivec2 q=clamp(p*2+ivec2(i%6,i/6)-2,ivec2(0),m); v[i]=dot(texelFetch(src,q,0).rgb,L);
    if(buang>.5){ int k=(q.y&1)*2+(q.x&1); vec3 c; for(int j=0;j<3;j++) c[j]=texelFetch(t,ivec3(q>>1,j),0)[k]; float z=dot(c,L); v[i]-=z; y+=z/36.; }
  }
  if(buang<.5) y=dot(texelFetch(lowClean,p,0).rgb,L);
  float n=max(di(sebar,y),1e-4);
  for(int k=0;k<4;k++){ int z=(k>>1)*6+(k&1); float h=v[z+14]; for(int i=0;i<25;i++) h-=v[z+(i/5)*6+i%5]*a[i%5]*a[i/5]/256.; h/=n; e+=min(h*h,buang>.5?6.:16.)/4.; }
  o=buang>.5?vec4(texelFetch(peta,p,0).r,e,0,1):vec4(e,0,0,1);
}`;
  const RATA = UMUM + `uniform sampler2D peta; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(peta,0)-1; float a[5]=float[5](1.,4.,6.,4.,1.); o=vec4(0);
  for(int i=0;i<25;i++) o+=texelFetch(peta,clamp(p+ivec2(i%5,i/5)-2,ivec2(0),m),0)*a[i%5]*a[i/5]/256.; }`;

  // Tekstur dikembalikan penuh kalau yang dibuang jaringannya lebih ramai dari grain, atau kalau grain-nya sendiri tipis: di tekstur tidak kelihatan. Di tempat rata disisakan sebanyak yang tidak kelihatan, supaya tidak licin
  const UNPACK = UMUM + `uniform sampler2D src,peta; uniform sampler2DArray t; uniform float sebar[9],kasar[9],halus; uniform int high; uniform vec3 hitam; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.x,high-1-int(gl_FragCoord.y)); int k=(p.y&1)*2+(p.x&1); ivec2 q=p>>1;
  o=vec4(texelFetch(t,ivec3(q,0),0)[k],texelFetch(t,ivec3(q,1),0)[k],texelFetch(t,ivec3(q,2),0)[k],1);
  if(halus>.5){
    float y=dot(o.rgb,L), n=max(di(sebar,y),1e-4); vec2 a=texture(peta,(vec2(p)+.5)*.5/vec2(textureSize(peta,0))).rg;
    vec3 e=1.-clamp((o.rgb-hitam)/(1.2*hitam+1e-5),0.,1.); o.rgb-=hitam*e*e;
    o.rgb+=clamp(dot(texelFetch(src,p,0).rgb,L)-y,-2.5*n,2.5*n)*mix(clamp(.0035/max(n,1.5*di(kasar,y)),.08,.6),1.,max(smoothstep(1.15,1.9,a.g),smoothstep(1.35,2.4,a.r)*(1.-smoothstep(.012,.035,n))));
  } }`;

  /* ---------- ukur grain ---------- */
  // Untuk 9 tingkat terang: sebaran grain di ukuran penuh, di setengah ukuran, dan di detail halusnya saja (dipakai TEKSTUR). Dari kotak 8x8 yang paling rata.
  // Tekstur (daun, kain, atap kota) gampang dikira grain. Bedanya: grain hampir hilang kalau 2x2 titik dirata-rata, tekstur tidak. Kadar satu tingkat terang juga tidak boleh jauh lebih besar dari tingkat lain
  // hitam: bintik di tempat gelap mentok di nol, tidak bisa minus, jadi rata-ratanya terangkat dan hitamnya jadi abu-abu ungu. Diukur dari kotak yang separuh titiknya nol, lalu diturunkan lagi (UNPACK)
  function measure(c) {
    const N = 64, nx = Math.min(16, c.width >> 6), ny = Math.min(16, c.height >> 6), T = [0.299, 0.587, 0.114], B = [1, 4, 6, 4, 1];
    const list = [], naik = [[], [], []], nol = () => Array(9).fill(0), tengah = a => a.sort((x, y) => x - y)[a.length >> 1];
    if (nx && ny) {
      const s = document.createElement('canvas');
      s.width = nx * N; s.height = ny * N;
      const x = s.getContext('2d', { willReadFrequently: true });
      const at = (i, n, len) => n < 2 ? 0 : Math.floor(i * (len - N) / (n - 1) / 8) * 8;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) Gpu.cut(x, c, at(i, nx, c.width), at(j, ny, c.height), N, N, i * N, j * N, N, N);
      const d = x.getImageData(0, 0, s.width, s.height).data, z = new Float32Array(64), w = new Float32Array(64);
      for (let by = 0; by < s.height; by += 8) for (let bx = 0; bx < s.width; bx += 8) {
        let v = 0, u = 0, h = 0, y = 0;
        w.fill(0);
        for (let ch = 0; ch < 3; ch++) {
          let kosong = 0;
          for (let j = 0; j < 64; j++) { const q = d[((by + (j >> 3)) * s.width + bx + (j & 7)) * 4 + ch]; z[j] = q / 255; w[j] += z[j] * T[ch]; kosong += q < 2; }
          const [r, mean] = Gpu.rough((i, j) => z[j * 8 + i]);
          v += r / 3; y += mean * T[ch];
          u += Gpu.rough((i, j) => (z[j * 16 + i * 2] + z[j * 16 + i * 2 + 1] + z[j * 16 + i * 2 + 8] + z[j * 16 + i * 2 + 9]) / 4, 4)[0] / 3;
          if (kosong > 25 && kosong < 58) naik[ch].push(mean);
        }
        for (let j = 18; j < 48; j++) if ((j & 7) > 1 && (j & 7) < 6) {
          let e = w[j];
          for (let i = 0; i < 25; i++) e -= w[j + ((i / 5 | 0) - 2) * 8 + i % 5 - 2] * B[i % 5] * B[i / 5 | 0] / 256;
          h += e * e / 16;
        }
        list.push([y, v, u, h]);
      }
    }
    // Kelihatan berbintik atau tidak, untuk saran Hapus grain: bintik di tempat yang benar-benar polos saja, dan tempat seperti itu harus cukup banyak
    const tengahan = list.filter(b => b[0] > 0.03 && b[0] < 0.97), polos = tengahan.filter(b => b[2] < 0.45 * b[1]).map(b => Math.sqrt(b[1])).sort((a, b) => a - b), bintik = polos.length > tengahan.length / 10 ? polos[polos.length / 5 | 0] : 0;
    const hitam = naik.map(a => a.length > Math.max(20, list.length * 0.004) ? tengah(a) : 0), out = [];
    for (let k = 0; k < 9; k++) {
      const near = list.filter(b => Math.abs(b[0] - k / 8) < (k < 3 ? 0.05 : 0.09)), rata = near.filter(b => b[2] < 0.7 * b[1]).sort((a, b) => a[1] - b[1]);
      if (rata.length > Math.max(12, near.length * 0.03)) { // makin sedikit tempat yang rata, makin sedikit yang dipercaya
        const n = rata.length * (k < 3 ? 0.8 : 0.48) * Math.min(1, 1.5 * rata.length / near.length);
        const b = [1, 2, 3].map(i => Math.sqrt(tengah(rata.slice(0, Math.max(8, n)).map(b => b[i]))));
        const dasar = Math.sqrt(tengah(near.map(b => b[1]).filter(v => v > 5e-6).sort((a, b) => a - b).slice(0, Math.max(8, near.length / 5))) || 0); // grain ada di mana-mana, jadi tempat paling sepi pun punya. Kadarnya tidak mungkin jauh di atas itu
        out.push([k, ...b.map(v => v * Math.min(1, 1.15 * dasar / (b[0] + 1e-9)))]);
      }
    }
    if (!out.length) return { level: nol(), kasar: nol(), sebar: nol(), hitam, bintik };
    const sah = out.filter(b => b[0] > 0 && b[0] < 8), asli = sah.map(b => b[1]);
    for (const b of out) { const k = Math.min(1, ...sah.map((q, i) => asli[i] * (q[0] < b[0] ? 1.3 : Math.min(2.6, 1.1 * 1.22 ** (q[0] - b[0]))) / (b[1] + 1e-9))); for (let i = 1; i < 4; i++) b[i] *= k; }
    // Bintik kamera HP nyambung antar titik, jadi di setengah ukuran masih banyak dan yang terukur di sini cuma separuhnya. Ketahuannya dari tempat yang paling sepi
    const sepi = list.filter(b => b[0] > 0.04 && b[0] < 0.96 && b[1] > 1e-7).sort((a, b) => a[1] - b[1]), nyambung = sepi.length ? 2 * Math.sqrt(tengah(sepi.slice(0, Math.max(8, sepi.length / 5)).map(b => b[2] / b[1]))) : 0;
    const t = Math.min(1, Math.max(0, (nyambung - 1.57) / 0.13)), hp = (1 + t * t * (3 - 2 * t)) ** 0.9;
    for (const b of out) { b[1] *= hp; b[2] *= hp; b[3] *= Math.sqrt(hp); }
    const [level, kasar, sebar] = [1, 2, 3].map(n => {
      const a = nol().map((_, i) => { const l = out.findLast(b => b[0] <= i) ?? out[0], r = out.find(b => b[0] >= i) ?? l, t = r[0] > l[0] ? (i - l[0]) / (r[0] - l[0]) : 0; return l[n] + (r[n] - l[n]) * t; });
      a[0] = Math.max(a[0], a[1]); // yang nyaris hitam mentok di nol, jadi terukur terlalu kecil
      return a;
    });
    return { level, kasar, sebar, hitam, bintik };
  }

  /* ---------- jaringan ---------- */
  let weights;
  const load = () => weights ??= Gudang.angka('grain2.bin', 'Penghapus grain').then(Gpu.penuh).catch(e => { weights = null; throw e; });

  class Net extends Gpu.Net {
    constructor(w) {
      super('Perangkat ini belum bisa menjalankan penghapus grain');
      const gl = this.gl, first = this.program(conv(4, 4, 'relu')), mid = this.program(conv(24, 4, 'relu')), last = this.program(conv(24, 3));
      this.list = [...Array(12).keys()].map(l => l === 0 ? [first, 24] : l === 11 ? [last, 3] : [mid, 24]);
      [this.pack, this.tekstur, this.rata, this.unpack] = [PACK, TEKSTUR, RATA, UNPACK].map(s => this.program(s));
      // Bobot tersimpan urut: tiap lapis, tiap 4 kanal keluar, 9 x IN matriks lalu bias
      let at = 0;
      for (let l = 0; l < 12; l++) for (let o = 0; o < (l === 11 ? 3 : 24); o++) {
        const n = (l ? 24 : 4) * 9 * 16 + 4;
        this.weights(w.subarray(at, at += n));
      }
      // Slot 0 sampai 3 fotonya, 4 peta tekstur, 5 keluaran jaringannya
      for (const p of [this.pack, this.tekstur, this.rata, this.unpack]) { gl.useProgram(p); ['src', 'low', 'lowClean', 'tone', 'peta', 't'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(p, n), i)); }
      this.photo = [0, 1, 2, 3].map(() => this.texture(gl.TEXTURE_2D, gl.LINEAR));
    }
    size(w, h, layers) {
      if (this.w === w && this.h === h) return;
      super.size(w, h, layers);
      const gl = this.gl;
      for (const s of this.meja || []) { gl.deleteTexture(s.tex); gl.deleteFramebuffer(s.fbo); }
      this.meja = [0, 1].map(() => {
        const tex = this.texture(gl.TEXTURE_2D, gl.LINEAR), fbo = gl.createFramebuffer();
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, fbo };
      });
    }
    upload(i, c) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.photo[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    // Satu langkah ke fbo (null = ke kanvasnya). isi = angka atau deretnya, baca = peta tekstur yang dibaca
    langkah(p, fbo, isi, baca) {
      const gl = this.gl;
      gl.useProgram(p);
      for (const [k, v] of Object.entries(isi)) { const at = gl.getUniformLocation(p, k); if (v.length === 9) gl.uniform1fv(at, v); else if (v.length) gl[`uniform${v.length}fv`](at, v); else k === 'high' ? gl.uniform1i(at, v) : gl.uniform1f(at, v); }
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, baca || null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // place: letak kotak di foto (0-1), level: kadar grain per tingkat terang. sebar cuma ada di ukuran penuh, di situ teksturnya dijaga
    run(place, level, sebar, hitam, kasar) {
      const gl = this.gl, [a, b] = this.meja, halus = sebar ? 1 : 0, keluaran = tex => { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); };
      gl.viewport(0, 0, this.w, this.h);
      keluaran(null);
      if (halus) { this.langkah(this.tekstur, a.fbo, { sebar, buang: 0 }); this.langkah(this.rata, b.fbo, {}, a.tex); }
      this.langkah(this.pack, this.sides[0].fbo[0], { place, level, halus }, halus && b.tex);
      const done = this.layers(this.list);
      keluaran(done);
      if (halus) { this.langkah(this.tekstur, a.fbo, { sebar, buang: 1 }, b.tex); this.langkah(this.rata, b.fbo, {}, a.tex); }
      gl.viewport(0, 0, this.w * 2, this.h * 2);
      this.langkah(this.unpack, null, { halus, high: this.h * 2, hitam, ...(halus && { sebar, kasar }) }, halus && b.tex);
    }
  }

  /* ---------- satu foto ---------- */
  function starts(len, tile) {
    const out = [0];
    while (out.at(-1) + tile < len) out.push(Math.min(out.at(-1) + tile - 2 * EDGE, len - tile));
    return out;
  }
  // Bersihkan c (kanvas berukuran genap) menurut kadar grain-nya. low = [setengah ukuran, versi bersihnya]
  async function pass(net, c, { level, sebar, hitam, kasar }, low, tick) {
    const W = c.width / 2, H = c.height / 2, tw = Math.min(TILE, W), th = Math.min(TILE, H);
    const out = canvas(c.width, c.height), x = out.getContext('2d');
    const big = canvas(tw * 2, th * 2), small = canvas(tw, th), cut = (o, s, sx, sy) => { const g = o.getContext('2d'); g.clearRect(0, 0, o.width, o.height); g.drawImage(s, -sx, -sy); return o; };
    level = level.map(v => Math.min(0.29, v));
    net.size(tw, th, 24);
    net.gl.canvas.width = tw * 2; net.gl.canvas.height = th * 2;
    net.upload(3, resized(c, Math.max(1, W >> 2), Math.max(1, H >> 2)));
    for (const y of starts(H, th)) for (const px of starts(W, tw)) {
      if (!await tick()) return null;
      const l = px ? EDGE * 2 : 0, t = y ? EDGE * 2 : 0, bagian = [px * 2 + l, y * 2 + t, tw * 2 - l, th * 2 - t];
      petak(() => {
        net.upload(0, cut(big, c, px * 2, y * 2));
        if (low) low.forEach((l, i) => net.upload(1 + i, cut(small, l, px, y)));
        net.run([px / W, y / H, 1 / W, 1 / H], level, low && sebar, hitam, kasar);
        if (net.gl.isContextLost()) throw new Error('Grain gagal dihapus, memori perangkat tidak cukup. Tutup aplikasi lain lalu coba lagi');
        x.drawImage(net.gl.canvas, l, t, tw * 2 - l, th * 2 - t, ...bagian);
      }, x, bagian, c, bagian, 8 + 255 * Math.max(...hitam)); // hitam yang diturunkan memang beda dari asalnya
    }
    return out;
  }
  // Hasil: kanvas W x H. step(0-1) dipanggil tiap kotak; kalau mengembalikan false, berhenti dan hasilnya null.
  async function clean(src, W, H, step = () => true) {
    const net = new Net(await load());
    try {
      const w = Math.ceil(W / 4) * 4, h = Math.ceil(H / 4) * 4;
      const c = canvas(w, h), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, w, h); x.drawImage(src, 0, 0, W, H);
      const count = (a, b) => starts(a, Math.min(TILE, a)).length * starts(b, Math.min(TILE, b)).length;
      const all = count(w / 4, h / 4) + count(w / 2, h / 2);
      let n = 0;
      const tick = async () => { await new Promise(ok => setTimeout(ok)); return step(n++ / all); };
      const kadar = measure(c), half = resized(c, w / 2, h / 2), rough = await pass(net, half, { level: kadar.kasar, hitam: [0, 0, 0] }, null, tick);
      const fine = rough && await pass(net, c, kadar, [half, rough], tick);
      drop(c, half, rough);
      if (!fine) return null;
      let out = fine;
      if (w !== W || h !== H) { out = canvas(W, H); out.getContext('2d').drawImage(fine, 0, 0); drop(fine); }
      return { out, level: Math.max(...kadar.level) };
    } finally { net.free(); }
  }
  return { clean, bintik: c => measure(c).bintik };
})();

// Latar kabur, orangnya tetap tajam. Motion blur (panning): tersapu ke satu arah seperti difoto sambil kameranya ikut bergerak.
// Blur latar: kabur seperti lensa bukaan besar, makin jauh dari orangnya makin kabur, jadi tanah di dekat kakinya tetap tajam.
// Aura: badannya sendiri yang jadi cahaya, sinarnya menyebar dan ikut menerangi sekitarnya. Bisa dipakai bareng salah satu dari dua yang di atas.
// Dikerjakan sesudah pewarnaan. Kalau sebelumnya, bentuk pohon yang masih tajam di peta terang ikut terbayang di latar yang sudah kabur.
const Gerak = (() => {
  const LONG = 0.11; // panjang sapuan di angka 100, dalam pecahan sisi panjang foto, jadi layar dan hasil simpan sama
  const WIDE = 0.022; // jari-jari kabur lensa di angka 100, dalam pecahan sisi panjang foto
  const VERT = `#version 300 es
out vec2 uv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
  // Dua putaran, masing-masing 16 titik, sama halusnya dengan 256 titik sekali jalan. Titik yang kena orang tidak ikut dihitung (a = sisa bobotnya),
  // jadi warna bajunya tidak luber ke latar. Dihitung dari terang sebenarnya (kuadrat), supaya lampu dan celah langit meninggalkan garis cahaya.
  const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D img,sharp,body,soft,pijar; uniform vec2 hop; uniform vec4 box,nyala; uniform float redup; uniform bool last,lens,diam; ${Engine.FILM}
float who(vec2 p){ vec2 q=(vec2(p.x,1.-p.y)-box.xy)/box.zw; return any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1)))?0.:texture(body,q).r; }
// nyala = warna dan kuatnya, pijar = akar sinar dekat, sedang, dan jauh. Putihnya penuh, warnanya baru kelihatan di sinarnya, seperti lampu yang difoto
vec3 aura(vec3 c){
  float a=nyala.a; if(a<=0.) return c;
  vec3 w=nyala.rgb, h=texture(pijar,vec2(uv.x,1.-uv.y)).rgb; h*=h;
  vec3 l=min(c*c*mix(1.,redup,a)*(1.+a*4.*h.b*w),1.), s=min(w*a*(h.r+.62*h.g+.28*h.b),1.);
  return sqrt(mix(1.-(1.-l)*(1.-s),mix(w,vec3(1),.85),min(1.,a*1.2)*smoothstep(.1,.8,who(uv))));
}
// Lensa: titiknya tersebar di lingkaran, jadi lampu di latar ikut jadi bulatan. Titik yang lebih tajam dari tempatnya tidak ikut, supaya tidak luber
void bokeh(){
  vec4 c=texture(sharp,uv); float here=texture(soft,vec2(uv.x,1.-uv.y)).r, n=0.; vec3 sum=vec3(0);
  if(here<.01){ o=vec4(last?berbutir(aura(c.rgb)):c.rgb,1); return; }
  for(int i=0;i<(last?20:56);i++){
    float r=sqrt((float(i)+.5)/(last?20.:56.)), a=float(i)*2.39996+(last?1.3:0.); vec2 p=uv+hop*here*r*vec2(cos(a),sin(a));
    if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)))) continue;
    vec3 t=texture(img,p).rgb; float w=(1.-smoothstep(.02,.3,who(p)))*clamp(texture(soft,vec2(p.x,1.-p.y)).r/here*1.6-.3,0.,1.);
    t*=t; sum+=t*t*w; n+=w;
  }
  vec3 far=sqrt(sqrt(sum/max(n,1e-4))); float grit=${ACAK};
  o=vec4(last?berbutir(aura(mix(far+grit*.008,c.rgb,max(who(uv),1.-min(smoothstep(0.,.3,n),smoothstep(.01,.12,here)))))):far,1);
}
void main(){
  float grit=${ACAK};
  if(diam){ o=vec4(berbutir(aura(texture(sharp,uv).rgb)+grit*.006),1); return; }
  if(lens){ bokeh(); return; }
  vec3 sum=vec3(0); float n=0.;
  for(int i=0;i<16;i++){
    vec2 p=uv+hop*(float(i)-7.5); if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)))) continue;
    vec4 c=texture(img,p); float e=min(float(i)+1.,16.-float(i)), w=last?c.a*min(e/4.,1.):1.-smoothstep(.02,.3,who(p));
    sum+=c.rgb*c.rgb*w; n+=w;
  }
  vec3 soft=sqrt(sum/max(n,1e-4));
  if(!last){ o=vec4(soft,n/16.); return; }
  vec3 own=texture(sharp,uv).rgb;
  o=vec4(berbutir(aura(mix(soft+grit*.008,own,max(who(uv),1.-smoothstep(0.,.3,n))))),1);
}`;
  // Peta n x t yang menutupi kotak at = [x, y, w, h] (pecahan foto), dibaca untuk kotak box di ukuran w x h. Di luar kotaknya 0
  function lay(px, n, t, at, box, w, h) {
    const s = Gpu.canvas(n, t), y = s.getContext('2d'), d = y.createImageData(n, t), x = Gpu.canvas(w, h).getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < px.length; i++) { d.data[i * 4] = px[i] * 255 + 0.5; d.data[i * 4 + 3] = 255; }
    y.putImageData(d, 0, 0);
    x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high';
    x.drawImage(s, (at[0] - box[0]) / box[2] * w, (at[1] - box[1]) / box[3] * h, at[2] / box[2] * w, at[3] / box[3] * h);
    const o = x.getImageData(0, 0, w, h).data;
    return Float32Array.from({ length: w * h }, (_, i) => o[i * 4] / 255);
  }
  // Pemotong orang sering meninggalkan kepala yang rambutnya gelap di latar gelap. Buat Aura ditanyakan sekali lagi ke pemilih benda, ditunjuk di pundaknya.
  // Jawabannya cuma dipakai kalau isinya memang badan yang sama: kalau yang kepilih latarnya, atau tambahannya kebanyakan, petanya dibiarkan
  async function utuh(src, cut) {
    const s = 1024 / Math.max(src.width, src.height), W = Math.round(src.width * s), H = Math.round(src.height * s), pecahan = ([x, y, w, h]) => [x / src.width, y / src.height, w / src.width, h / src.height];
    const badan = lay(cut.m, cut.w, cut.h, pecahan(cut.box), [0, 0, 1, 1], W, H), kotak = m => { let a = W, b = H, c = -1, d = -1; m.forEach((v, i) => { if (v > 0.5) { const x = i % W, y = i / W | 0; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } }); return [a, b, c + 1, d + 1]; };
    const [x0, y0, x1, y1] = kotak(badan); if (x1 <= x0) return cut;
    const y = Math.round(y0 + (y1 - y0) * 0.12); let x = -1, panjang = 0; // tengah deretan terpanjang di baris pundak
    for (let i = 0, dari = 0; i <= W; i++) if (i === W || badan[y * W + i] <= 0.5) { if (i - dari > panjang) { panjang = i - dari; x = (dari + i) >> 1; } dari = i + 1; }
    if (x < 0) return cut;
    const l = Math.max(0, x0 - (x1 - x0) * 0.15), t = Math.max(0, y0 - (y1 - y0) * 0.3), m = await Pilih.touch(src, W, H, [l, t, Math.min(W, x1 + (x1 - x0) * 0.15) - l, Math.min(H, y1 + (y1 - y0) * 0.1) - t], x, y);
    let sama = 0, baru = 0, lama = 0;
    m.forEach((v, i) => { const a = v > 0.5, b = badan[i] > 0.5; if (b) lama++; if (a) b ? sama++ : baru++; });
    if (sama < (sama + baru) * 0.72 || baru > lama * 0.3 || baru < lama * 0.004) return cut;
    const [a, b, c, d] = kotak(m), box = [Math.min(cut.box[0], a / s), Math.min(cut.box[1], b / s)];
    box.push(Math.max(cut.box[0] + cut.box[2], c / s) - box[0], Math.max(cut.box[1] + cut.box[3], d / s) - box[1]);
    const k = Math.min(cut.w / cut.box[2], 960 / Math.max(box[2], box[3])), w = Math.round(box[2] * k), h = Math.round(box[3] * k), at = pecahan(box);
    const tambah = lay(m.map(v => smooth(0.35, 0.65, v)), W, H, [0, 0, 1, 1], at, w, h), n = lay(cut.m, cut.w, cut.h, pecahan(cut.box), at, w, h);
    return { box, w, h, m: n.map((v, i) => Math.max(v, tambah[i])) };
  }
  // Peta yang tetap tajam: { x, y, w, h } dalam pecahan foto, px = peta 0..255. null = tidak ada yang jelas.
  // cut = hasil Orang.read. own = koreksi pengguna di ukuran area, -127..127: { subjek, pilih } (kuas di Orang, dan benda yang dipilih sendiri)
  function body(src, cut, area, own) {
    const W = src.width, H = src.height;
    if (cut) cut.at = [cut.box[0] / W, cut.box[1] / H, cut.box[2] / W, cut.box[3] / H];
    const all = [0, 0, 1, 1], paint = [...own.pilih, own.subjek].filter(Boolean), rough = cut ? null : area.list.find(x => x.id === 'subjek')?.mask; // area kasar cuma dipakai kalau pemotongnya tidak menemukan apa-apa
    if (!cut && !rough && !paint.length) return null;
    const box = cut && !paint.length ? cut.at : all, k = 960 / Math.max(box[2] * W, box[3] * H), w = Math.round(box[2] * W * k), h = Math.round(box[3] * H * k);
    const m = cut ? lay(cut.m, cut.w, cut.h, cut.at, box, w, h) : rough ? lay(Float32Array.from(rough, v => v / 255), area.w, area.h, all, box, w, h) : new Float32Array(w * h);
    // Yang dilukis sendiri selalu ikut, di mana pun letaknya, dan yang dihapus selalu hilang
    for (const v of paint) lay(Float32Array.from(v, t => Math.max(0, t / 127)), area.w, area.h, all, box, w, h).forEach((v, i) => { m[i] = Math.max(m[i], v); });
    if (own.subjek) lay(Float32Array.from(own.subjek, t => Math.max(0, -t / 127)), area.w, area.h, all, box, w, h).forEach((v, i) => { m[i] *= 1 - v; });
    // Tepinya dirapatkan ke tepi yang ada di fotonya
    const c = Gpu.canvas(w, h).getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(src, box[0] * W, box[1] * H, box[2] * W, box[3] * H, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data, L = Float32Array.from({ length: w * h }, (_, i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255);
    const [p, q] = Spots.snap(Spots.guide(L, w, h, Math.max(2, Math.round(Math.max(w, h) / 160))), Spots.box(m, w, h, 1));
    return { x: box[0], y: box[1], w: box[2], h: box[3], pw: w, ph: h, px: Uint8Array.from(m, (_, i) => 255 * smooth(0.22, 0.8, p[i] * L[i] + q[i]) + 0.5) };
  }
  // Seberapa kabur tiap tempat kalau difoto dengan bukaan besar: 0 = sejauh orangnya, 1 = jauh di belakangnya. deep = hasil Dalam.read
  function depth(src, m, deep) {
    const k = 480 / Math.max(src.width, src.height), w = Math.round(src.width * k), h = Math.round(src.height * k), top = Float32Array.from(deep.d).sort()[Math.floor(deep.d.length * 0.97)] || 1, near = lay(Float32Array.from(deep.d, v => Math.min(1, v / top)), deep.w, deep.h, [0, 0, 1, 1], [0, 0, 1, 1], w, h);
    const on = []; // jarak orangnya
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.floor(((x + 0.5) / w - m.x) / m.w * m.pw), v = Math.floor(((y + 0.5) / h - m.y) / m.h * m.ph); if (u >= 0 && v >= 0 && u < m.pw && v < m.ph && m.px[v * m.pw + u] > 200) on.push(near[y * w + x]); }
    if (on.length < 20) return { w: 1, h: 1, px: new Uint8Array([255]) };
    on.sort((a, b) => a - b);
    const lo = on[Math.floor(on.length * 0.25)], hi = on[Math.floor(on.length * 0.9)], c = Gpu.canvas(w, h).getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data, L = Float32Array.from({ length: w * h }, (_, i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255);
    const [p, q] = Spots.snap(Spots.guide(L, w, h, Math.max(2, Math.round(Math.max(w, h) / 120))), near.map(v => Math.max(smooth(0.06, 0.6, 1 - v / lo), 0.6 * smooth(0.15, 1, v / hi - 1)))); // yang lebih dekat dari orangnya kabur juga, lebih sedikit
    return { w, h, px: Uint8Array.from(p, (v, i) => 255 * Math.min(1, Math.max(0, v * L[i] + q[i])) + 0.5) };
  }
  // Sinar di sekitar badan yang menyala: tiga lebar, ikut besar badannya. Orang yang memenuhi foto sinarnya diredam, supaya fotonya tidak tenggelam. redup = foto siang digelapkan dulu, karena cahaya baru kelihatan menyala di tempat yang lebih gelap
  function pijar(src, m) {
    const k = 480 / Math.max(src.width, src.height), w = Math.round(src.width * k), h = Math.round(src.height * k), n = w * h, on = lay(Float32Array.from(m.px, v => v / 255), m.pw, m.ph, [m.x, m.y, m.w, m.h], [0, 0, 1, 1], w, h);
    const isi = on.reduce((a, v) => a + v, 0), besar = Math.min(140, Math.sqrt(isi)), redam = Math.min(1, 0.25 + 0.75 * Math.sqrt(0.04 * n / Math.max(isi, 0.04 * n))), px = new Uint8Array(n * 4), c = Gpu.canvas(w, h).getContext('2d', { willReadFrequently: true });
    [0.03, 0.13, 0.42].forEach((r, i) => { let o = on; for (let j = 0; j < 3; j++) o = Spots.box(o, w, h, Math.max(1, Math.round(besar * r))); o.forEach((v, j) => { px[j * 4 + i] = 255 * Math.sqrt(v * redam) + 0.5; }); });
    c.drawImage(src, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h).data; let a = 0, b = 1e-3;
    for (let i = 0; i < n; i++) { const l = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; a += l * l * (1 - on[i]); b += 1 - on[i]; }
    return { w, h, px, redup: Math.min(1, Math.max(0.3, 0.12 * b / a)) };
  }
  const WARNA = { putih: [1, 1, 1], emas: [1, 0.62, 0.2], pink: [1, 0.36, 0.62], biru: [0.3, 0.62, 1], hijau: [0.36, 1, 0.5] };
  // Menumpang di WebGL milik Renderer: begin() memberi tempat gambar yang sudah diwarnai, end() menyapunya ke layar
  class Sweep {
    constructor(gl) {
      this.gl = gl;
      const p = this.p = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, code); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const letak = {}; this.u = n => letak[n] === undefined ? letak[n] = gl.getUniformLocation(p, n) : letak[n];
      this.tex = [9, 10, 11, 12, 14].map(i => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
        for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
        for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE);
        return t;
      });
      this.fbo = [0, 1].map(() => gl.createFramebuffer());
    }
    begin(w, h) {
      const gl = this.gl;
      if (this.w !== w || this.h !== h) {
        this.w = w; this.h = h;
        this.fbo.forEach((f, i) => {
          gl.activeTexture(gl.TEXTURE9 + i);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex[i], 0);
        });
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[0]);
    }
    end(body, film, adj) {
      const { gl, w, h } = this, gerak = adj.gerak > 0, lens = !gerak && adj.buram > 0 && !!body.soft, diam = !gerak && !lens, much = (gerak ? adj.gerak : adj.buram) / 100, turn = adj.arah, far = LONG * much * Math.max(w, h) / 256, dx = Math.cos(turn * Math.PI / 180) * far / w, dy = -Math.sin(turn * Math.PI / 180) * far / h, wide = WIDE * much * Math.max(w, h);
      gl.useProgram(this.p);
      if (this.body !== body) {
        this.body = body;
        gl.activeTexture(gl.TEXTURE11);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, body.pw, body.ph, 0, gl.RED, gl.UNSIGNED_BYTE, body.px);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.uniform4f(this.u('box'), body.x, body.y, body.w, body.h);
      }
      if (lens && this.soft !== body.soft) {
        this.soft = body.soft;
        gl.activeTexture(gl.TEXTURE12);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, this.soft.w, this.soft.h, 0, gl.RED, gl.UNSIGNED_BYTE, this.soft.px);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      }
      const aura = body.pijar ? adj.aura / 100 : 0;
      if (aura > 0 && this.pijar !== body.pijar) { const t = this.pijar = body.pijar; gl.activeTexture(gl.TEXTURE14); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.px); }
      gl.uniform1i(this.u('pijar'), 14); gl.uniform1i(this.u('diam'), diam); gl.uniform1f(this.u('redup'), body.pijar?.redup ?? 1); gl.uniform4f(this.u('nyala'), ...WARNA[adj.auraw] ?? WARNA.putih, aura);
      gl.uniform1i(this.u('sharp'), 9); gl.uniform1i(this.u('body'), 11); gl.uniform1i(this.u('soft'), 12); gl.uniform1i(this.u('lens'), lens); gl.uniform2f(this.u('film'), ...film);
      for (const [to, from, last, k] of diam ? [[null, 10, 1, 0]] : [[this.fbo[1], 9, 0, 1], [null, 10, 1, lens ? 0.18 : 16]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to);
        gl.uniform1i(this.u('img'), from); gl.uniform1i(this.u('last'), last); gl.uniform2f(this.u('hop'), (lens ? wide / w : dx) * k, (lens ? wide / h : dy) * k);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
  }
  return { utuh, body, depth, pijar, WARNA, Sweep };
})();

// Alat bersama yang jalan langsung di GPU perangkat: jaringan saraf untuk Hapus grain (denoise.js) dan Perjelas (jelas.js),
// dan menggambar ulang foto untuk Jernihkan air (water.js) dan foto keterangan (silau.js).
const Gpu = (() => {
  const VERT = `#version 300 es
void main(){ gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0,1); }`;
  // Satu lapis konvolusi 3x3: IN x 4 kanal masuk, OUT x 4 kanal keluar sekali gambar. slope = PReLU, kemiringannya ikut di bobot
  const conv = (IN, OUT, kind) => {
    const j = [...Array(OUT).keys()], end = { relu: n => `max(s${n},0.)`, slope: n => `max(s${n},0.)+a${n}*min(s${n},0.)` }[kind] ?? (n => `s${n}`);
    return `#version 300 es
precision mediump float; precision mediump sampler2DArray;
uniform sampler2DArray t;
${j.map(n => `layout(std140) uniform W${n}{ mat4 m${n}[${IN * 9}]; vec4 b${n};${kind === 'slope' ? ` vec4 a${n};` : ''} }; layout(location=${n}) out vec4 o${n};`).join('\n')}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); int n=0;
  ${j.map(n => `vec4 s${n}=b${n};`).join(' ')}
  for(int k=0;k<9;k++){ ivec2 q=p+ivec2(k%3-1,k/3-1);
    for(int i=0;i<${IN};i++){ vec4 x=texelFetch(t,ivec3(q,i),0); ${j.map(n => `s${n}+=m${n}[n]*x;`).join(' ')} n++; } }
  ${j.map(n => `o${n}=${end(n)};`).join(' ')}
}`;
  };

  class Net {
    constructor(fail) {
      this.fail = fail;
      const gl = this.gl = document.createElement('canvas').getContext('webgl2', { antialias: false, alpha: false, depth: false });
      if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error(fail);
      gl.bindVertexArray(gl.createVertexArray());
      this.vs = this.shader(gl.VERTEX_SHADER, VERT);
      this.buffers = [];
    }
    shader(type, code) {
      const gl = this.gl, s = gl.createShader(type);
      gl.shaderSource(s, code); gl.compileShader(s);
      return s;
    }
    program(code) {
      const gl = this.gl, p = gl.createProgram(), fs = this.shader(gl.FRAGMENT_SHADER, code);
      gl.attachShader(p, this.vs); gl.attachShader(p, fs); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${this.fail} ${gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(p) || ''}`);
      for (let i = 0; i < 4; i++) { const b = gl.getUniformBlockIndex(p, 'W' + i); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, i); }
      return p;
    }
    weights(data) {
      const gl = this.gl, b = gl.createBuffer();
      gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, data, gl.STATIC_DRAW);
      this.buffers.push(b);
    }
    texture(kind, filter) {
      const gl = this.gl, t = gl.createTexture();
      gl.bindTexture(kind, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, k, v);
      return t;
    }
    // Dua sisi yang dipakai bergantian: lapis masuk dan lapis keluar, masing-masing layers x 4 kanal
    size(w, h, layers) {
      if (this.w === w && this.h === h) return;
      const gl = this.gl;
      this.w = w; this.h = h;
      for (const s of this.sides || []) { gl.deleteTexture(s.tex); s.fbo.forEach(f => gl.deleteFramebuffer(f)); }
      gl.activeTexture(gl.TEXTURE0);
      this.sides = [0, 1].map(() => {
        const tex = this.texture(gl.TEXTURE_2D_ARRAY, gl.NEAREST);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, w, h, layers);
        const fbo = Array.from({ length: layers / 4 }, (_, i) => {
          const f = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          for (let k = 0; k < 4; k++) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, tex, 0, i * 4 + k);
          gl.drawBuffers([0, 1, 2, 3].map(k => gl.COLOR_ATTACHMENT0 + k));
          return f;
        });
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error(this.fail);
        return { tex, fbo };
      });
    }
    // Semua lapis konvolusi berurutan. list = [program, berapa x 4 kanal keluarnya]. Kembali: tekstur hasil lapis terakhir
    layers(list) {
      const gl = this.gl;
      let [from, to] = this.sides, at = 0;
      gl.viewport(0, 0, this.w, this.h);
      gl.activeTexture(gl.TEXTURE0);
      for (const [program, out] of list) {
        gl.useProgram(program);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, from.tex);
        for (let g = 0; g < out; g += 4) {
          const n = Math.min(4, out - g), use = c => gl.drawBuffers([0, 1, 2, 3].map(k => k < c ? gl.COLOR_ATTACHMENT0 + k : gl.NONE));
          for (let i = 0; i < n; i++) gl.bindBufferBase(gl.UNIFORM_BUFFER, i, this.buffers[at++]);
          gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo[g / 4]);
          if (n < 4) use(n);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (n < 4) use(4);
        }
        [from, to] = [to, from];
      }
      return from.tex;
    }
    free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.gl.canvas.width = this.gl.canvas.height = 1; }
  }

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const resized = (c, w, h) => { const o = canvas(w, h), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); return o; };
  // Memotong gambar. Safari tidak menggambar apa-apa kalau potongannya lewat sedikit saja dari pinggir gambar, jadi selalu dipaskan dulu ke gambarnya
  const cut = (x, s, sx, sy, sw, sh, dx, dy, dw, dh) => {
    const l = Math.max(0, sx), t = Math.max(0, sy), w = Math.min(s.width, sx + sw) - l, h = Math.min(s.height, sy + sh) - t, kx = dw / sw, ky = dh / sh, less = 1 - 1e-6;
    if (w > 0 && h > 0) x.drawImage(s, l, t, w * less, h * less, dx + (l - sx) * kx, dy + (t - sy) * ky, w * kx, h * ky);
  };
  const drop = (...list) => list.forEach(c => { if (c) c.width = c.height = 0; }); // Safari baru melepas memori kanvas kalau ukurannya dinolkan
  // Satu foto digambar ulang lewat satu shader. Hasilnya kanvas baru seukuran src. Dipakai water.js dan silau.js.
  // maps = { nama: [angka, lebar, tinggi] }, values = { nama: angka atau deretnya }, job = kerjaannya, untuk pesan galat
  const VIEW = `#version 300 es
out vec2 uv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`;
  let desk;
  function redraw(src, frag, maps, values, job) {
    if (!desk || desk.gl.isContextLost()) {
      const gl = document.createElement('canvas').getContext('webgl2', { antialias: false, alpha: false });
      if (!gl) throw new Error(`Perangkat ini belum bisa ${job}`);
      gl.bindVertexArray(gl.createVertexArray());
      desk = { gl, made: new Map(), slots: [] };
    }
    const { gl, made, slots } = desk, w = src.width, h = src.height;
    if (!made.has(frag)) {
      const p = gl.createProgram(), at = {};
      for (const [type, code] of [[gl.VERTEX_SHADER, VIEW], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Perangkat ini belum bisa ${job}`);
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name, type } = gl.getActiveUniform(p, i); at[name] = [gl.getUniformLocation(p, name), type]; }
      made.set(frag, { p, at });
    }
    const { p, at } = made.get(frag), put = { [gl.FLOAT]: (l, v) => gl.uniform1f(l, v), [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v), [gl.FLOAT_MAT2]: (l, v) => gl.uniformMatrix2fv(l, false, v) };
    gl.useProgram(p);
    gl.canvas.width = w; gl.canvas.height = h;
    gl.viewport(0, 0, w, h);
    Object.entries({ src: null, ...maps }).forEach(([name, map], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      if (!slots[i]) {
        gl.bindTexture(gl.TEXTURE_2D, slots[i] = gl.createTexture());
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      }
      if (!map) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
      else if (map.width) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, map); // gambar lain
      else if (map[0] instanceof Float32Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, map[1], map[2], 0, gl.RGBA, gl.FLOAT, map[0]);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, map[1], map[2], 0, gl.RGBA, gl.UNSIGNED_BYTE, map[0]);
      if (at[name]) gl.uniform1i(at[name][0], i); // yang tidak kepakai dibuang sendiri oleh drivernya
    });
    for (const name in values) if (at[name]) put[at[name][1]](at[name][0], values[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (gl.getError() || gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) throw sesak(job + ' ');
    const out = canvas(w, h);
    out.getContext('2d').drawImage(gl.canvas, 0, 0);
    gl.canvas.width = gl.canvas.height = 1; // lepas memori besar
    return out;
  }
  // Sebaran di kotak n x n tanpa ikut menghitung lereng terangnya. at(i, j) = nilai piksel 0-1
  function rough(at, n = 8) {
    let a = 0, q = 0, gx = 0, gy = 0;
    const m = (n - 1) / 2, N = n * n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const z = at(i, j); a += z; q += z * z; gx += z * (i - m); gy += z * (j - m); }
    return [Math.max(0, q - a * a / N - (gx * gx + gy * gy) / (N * (N - 1) / 12)) / (N - 3), a / N];
  }
  // Laptop tanpa GPU: gambarnya dihitung prosesor, jadi langkah berat perlu jalan lain
  let slow;
  const soft = () => slow ??= (() => {
    const gl = document.createElement('canvas').getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !gl || /swiftshader|llvmpipe|software|basic render/i.test(name);
  })();
  // Gambar img (diletakkan di l,t sebesar w x h) ditempel ke x cuma di dalam bulatan yang pinggirnya memudar
  const oval = (x, cx, cy, r, alpha, img, l, t, w, h) => {
    const n = Math.ceil(r * 2), c = canvas(n, n), g = c.getContext('2d'), soft = g.createRadialGradient(r, r, r * 0.6, r, r, r);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, l + r - cx, t + r - cy, w, h);
    soft.addColorStop(0, '#000'); soft.addColorStop(1, '#0000');
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = soft; g.fillRect(0, 0, n, n);
    x.globalAlpha = alpha; x.drawImage(c, cx - r, cy - r); x.globalAlpha = 1;
    drop(c);
  };
  // Satu petak hasil model dibandingkan warnanya dengan bagian foto asalnya, dua-duanya diringkas jadi 8 x 8 titik. Kembali: rata-rata selisihnya (0-255).
  // Di HP pernah ada satu petak yang berisi salinan petak sebelahnya, tanpa galat apa pun
  let lensa;
  function beda(a, ax, ay, aw, ah, b, bx, by, bw, bh) {
    lensa ??= canvas(32, 32).getContext('2d', { willReadFrequently: true });
    const ringkas = (s, x, y, w, h) => {
      lensa.clearRect(0, 0, 32, 32); lensa.imageSmoothingQuality = 'high'; cut(lensa, s, x, y, w, h, 0, 0, 32, 32);
      const d = lensa.getImageData(0, 0, 32, 32).data, out = new Float32Array(192);
      for (let i = 0; i < 1024; i++) for (let k = 0; k < 3; k++) out[((i >> 7) * 8 + (i >> 2 & 7)) * 3 + k] += d[i * 4 + k] / 16;
      return out;
    };
    const p = ringkas(a, ax, ay, aw, ah), q = ringkas(b, bx, by, bw, bh);
    return p.reduce((n, v, i) => n + Math.abs(v - q[i]), 0) / 192;
  }
  // Petak yang melenceng dihitung lagi dua kali. Kalau tetap melenceng, bagian itu diisi foto asalnya: kurang tajam, tapi isinya benar
  function petak(hitung, x, [ax, ay, aw, ah], src, [bx, by, bw, bh], batas = 8) {
    for (let coba = 0; coba < 3; coba++) {
      hitung();
      const n = beda(x.canvas, ax, ay, aw, ah, src, bx, by, bw, bh);
      if (n <= batas) return; // petak sehat paling melenceng 1, petak yang macet puluhan
      console.warn(new Error(`Petak hasil model melenceng ${Math.round(n)}, percobaan ${coba + 1}`));
    }
    cut(x, src, bx, by, bw, bh, ax, ay, aw, ah);
  }
  // Bobot tersimpan 16 bit, dihitung 32 bit
  const penuh = b => Float32Array.from(new Uint16Array(b), h => {
    const e = h >> 10 & 31, m = h & 1023;
    return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24);
  });
  return { penuh, Net, conv, canvas, resized, cut, oval, drop, redraw, rough, soft, petak };
})();

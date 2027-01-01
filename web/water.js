// Jernihkan air untuk foto di bawah air. Satu cara untuk semua keadaan: hijau, pucat, keruh, atau sudah bening.
// Foto = benda + kabut air, dan kabutnya makin tebal makin jauh. Jaraknya dari dalam.js, tebalnya diukur dari titik paling gelap di tiap jarak
// (cara Sea-thru, Akkaynak & Treibitz 2019). Kabutnya diangkat, warna bendanya dibalikin menurut jaraknya, lalu yang jauh tenggelam ke biru yang bening.
const Water = (() => {
  const mix = (a, b, t) => a + (b - a) * t, Y = [0.2126, 0.7152, 0.0722];
  const { edge } = Mesin, quant = (list, p) => list.length ? Mesin.nth(list, Math.min(list.length - 1, Math.floor(p * list.length))) : 0;
  // Kurva 64 titik dari beberapa contoh (x naik), dihaluskan supaya tidak ada undakan
  const curve = (xs, ys, r) => {
    const o = Float32Array.from({ length: 64 }, (_, i) => { const x = i / 63; let k = xs.findIndex(v => v >= x); if (k < 0) return ys[ys.length - 1]; return k ? mix(ys[k - 1], ys[k], (x - xs[k - 1]) / Math.max(xs[k] - xs[k - 1], 1e-6)) : ys[0]; });
    return o.map((_, i) => { let t = 0; for (let j = -r; j <= r; j++) t += o[clamp(i + j, 0, 63)]; return t / (2 * r + 1); });
  };
  const along = (c, x) => { const t = clamp(x, 0, 1) * 63, i = Math.min(62, t | 0); return mix(c[i], c[i + 1], t - i); };

  // Kameranya di dalam air: sebagian besar terbaca air tanpa langit dan merahnya hilang, atau seluruh foto kehilangan merah dan condong ke toska.
  // Langit dan laut biru di darat tidak pernah setoska itu.
  // tint = dari warnanya saja: [seluas laut, serba toska]. Laut dari darat bisa ikut kena, tapi cukup untuk mulai mengukur jaraknya duluan
  function tint(src) {
    const c = Engine.fit(src, 96), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = d.length / 4;
    let teal = 0, cold = 0, warm = 0, gone = 0, white = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]], m = Math.max(r, g, b) + 1, lost = (Math.min(g, b) - r) / m;
      if (r < 0.6 * m) gone++;
      if (Engine.oklab(r, g, b)[0] > 0.87) white++;
      if (lost > 0.05) cold++;
      if (lost > 0.08 && g >= 0.97 * b) teal++;
      if ((r - b) / m > 0.05 && r > 0.98 * g) warm++;
    }
    if (white > 0.5 * n) return [false, false]; // cahaya di dalam air tidak pernah seterang itu, ini langit putih
    return [teal > 0.2 * n || gone > 0.5 * n && warm < 0.1 * n, teal > 0.18 * n && cold > 0.55 * n && warm < 0.05 * n];
  }
  const maybe = src => tint(src).some(Boolean);
  function under(area, src) {
    const share = id => { const m = area.list.find(x => x.id === id)?.mask; return m ? m.reduce((s, x) => s + x, 0) / 255 / m.length : 0; }, [sea, teal] = tint(src);
    // Danau, kolam, atau laut yang difoto dari atas masih punya warna merah dan hangat
    if (sea && share('air') > 0.45 && share('langit') < 0.05) return true;
    // Jalan hujan, kota, dan perahu di permukaan juga bisa kebiruan semua: airnya tidak ada, atau langitnya jelas kelihatan
    return teal && share('tanaman') < 0.4 && share('air') > 0.1 && share('langit') < share('air') / 2;
  }

  // Rencana untuk satu foto: letak bintik putih, tebal kabut, warna air, dan pembalik warna bendanya. deep = jauh-dekatnya dari Dalam.read
  function read(src, area, deep) {
    const w = src.width, h = src.height, W = area.w, H = area.h, N = W * H, R = Math.max(W, H), box = (s, r) => Spots.box(s, W, H, Math.max(1, Math.round(r)));
    const small = document.createElement('canvas'), x = small.getContext('2d', { willReadFrequently: true });
    small.width = W; small.height = H; x.imageSmoothingQuality = 'high';
    const who = Float32Array.from(area.list.find(m => m.id === 'subjek')?.mask ?? new Uint8Array(N), v => v / 255);
    const near = quant(deep.d, 0.97) || 1, raw = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
      const u = clamp((i + 0.5) / W * deep.w - 0.5, 0, deep.w - 1.001), v = clamp((y + 0.5) / H * deep.h - 0.5, 0, deep.h - 1.001), at = (v | 0) * deep.w + (u | 0), a = u % 1, b = v % 1;
      raw[y * W + i] = clamp(mix(mix(deep.d[at], deep.d[at + 1], a), mix(deep.d[at + deep.w], deep.d[at + deep.w + 1], a), b) / near, 0, 1);
    }

    // Kabut dari satu gambar kecil. body = badan orang, core = isi benda yang pasti bukan air
    function haze(img) {
      x.drawImage(img, 0, 0, W, H);
      const p = x.getImageData(0, 0, W, H).data, lab = Object.values(Mesin.lab(p)), ch = [0, 1, 2].map(c => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = Mesin.LIN[p[i * 4 + c]]; return o; });
      const guide = Spots.guide(lab[0], W, H, Math.max(2, Math.round(R / 90))), [a, b] = Spots.snap(guide, raw), d = raw.map((_, i) => clamp(a[i] * lab[0][i] + b[i], 0, 1)), soft = ch.map(s => box(s, R / 100));
      // Warna air: di bagian yang jauh, yang merahnya paling hilang
      const back = quant(d, 0.35), cold = [...d.keys()].filter(i => d[i] <= back && who[i] < 0.2), miss = i => Math.min(soft[1][i], soft[2][i]) - soft[0][i], cut = quant(cold.map(miss), 0.6), own = cold.filter(i => miss(i) >= cut);
      const veil = soft.map(s => clamp(own.length ? quant(own.map(i => s[i]), 0.5) : quant(s, 0.5), 0.01, 0.95));
      const seen = [0, 1, 2].filter(c => veil[c] > 0.03); // merah yang sudah habis ditelan air tidak bisa dipakai mengukur kabut
      const STEP = 12, ends = Array.from({ length: STEP + 1 }, (_, k) => quant(d, k / STEP)), xs = [], ys = [];
      for (let k = 0; k < STEP; k++) {
        const at = [...d.keys()].filter(i => d[i] >= ends[k] && d[i] <= ends[k + 1]);
        if (at.length < 200) continue;
        xs.push(at.reduce((s, i) => s + d[i], 0) / at.length);
        ys.push(Math.min(ys[ys.length - 1] ?? 1, clamp(Math.min(...seen.map(c => quant(at.map(i => soft[c][i]), 0.03) / veil[c])), 0, 0.97))); // makin dekat tidak pernah makin tebal
      }
      const thick = curve(xs, ys, 8), fog = d.map(v => along(thick, v) * 0.92);
      // Di air keruh pengenal orang sering cuma menangkap muka dan tangan. Sisa badannya dari jaraknya: jauh lebih dekat dari yang sebaris dengannya
      const far = Math.max(0.25, quant(fog, 0.9)), row = box(edge(fog, W, H, Math.round(R / 3), 0, -1), R / 12), rise = fog.map((v, i) => (row[i] - v) / far), pop = rise.map(v => smooth(0.25, 0.45, v)), by = box(box(who, R / 12), R / 12);
      const body = pop.map((v, i) => Math.max(who[i], v * smooth(0.02, 0.1, by[i]))), tight = Math.max(1, Math.round(R / 170)), core = box(edge(pop.map((v, i) => Math.max(v, who[i])), W, H, tight, tight, 1), R / 300).map(v => smooth(0.55, 0.95, v));
      // Kabut di depan badan diukur dari bagian badannya yang paling gelap (rambut, celana)
      const all = [...body.keys()].filter(i => body[i] > 0.85);
      if (all.length > 0.01 * N) {
        const tiny = ch.map(s => box(s, R / 300)), mine = clamp(Math.min(...seen.map(c => quant(all.map(i => tiny[c][i]), 0.07) / veil[c])), 0, 0.75) * 0.94;
        for (let i = 0; i < N; i++) fog[i] = mix(fog[i], mine, smooth(0.3, 0.8, body[i]));
      }
      return { fog, d, veil, ch, lab, guide, far, body, core, rise };
    }

    // Bintik putih kecil: hilang kalau foto dikikis lalu dikembangkan lagi. Bekasnya diisi warna di sekitarnya. Di badan orang hanya bintik yang jelas.
    x.imageSmoothingEnabled = true;
    const { fog: first, body: had, rise } = haze(src), r = Math.max(1, Math.round(Math.max(w, h) / 450)), img = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h), px = img.data;
    // form = badan dan benda yang menonjol, sedikit lewat dari pinggirnya. Dipakai kalau airnya penuh butiran, supaya goresan di badannya ikut bersih
    const form = box(edge(rise.map((v, i) => Math.max(had[i], smooth(0.08, 0.2, v))), W, H, 2, 2, -1), 1), speck = Mesin.speck(px, w, h, r, [had, form, first], W, H, under(area, src));
    const clean = document.createElement('canvas');
    clean.width = w; clean.height = h;
    clean.getContext('2d').putImageData(img, 0, 0);

    const { fog, d, veil, ch, lab, guide, far, body, core } = haze(clean), sea = Engine.oklab(...veil.map(v => Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255)));
    const lift = i => ch.map((s, c) => Math.max(0, s[i] - veil[c] * fog[i]) / Math.max(1 - fog[i], 0.3)), lum = v => v[0] * Y[0] + v[1] * Y[1] + v[2] * Y[2];
    // Dasar laut sering sehijau airnya, jadi warna saja tidak cukup: air terbuka itu juga yang paling jauh
    const reach = Math.max(2, Math.round(R / 40)), gate = box(edge(d, W, H, reach, reach, 1), R / 80).map(v => 1 - smooth(0.12, 0.32, v));
    const like = Float32Array.from({ length: N }, (_, i) => alike(sea, lab[0][i], lab[1][i], lab[2][i]) * (1 - core[i]) * gate[i]), J = [...d.keys()].map(lift);
    // Warna benda dinetralkan menurut jaraknya, karena makin jauh makin banyak merah yang hilang
    const STEP = 8, ends = Array.from({ length: STEP + 1 }, (_, k) => quant(d, k / STEP)), xs = [], avg = [[], [], []];
    for (let k = 0; k < STEP; k++) {
      let t = 1e-6, m = 0, q = 0; const s = [1e-6, 1e-6, 1e-6];
      for (let i = 0; i < N; i++) if (d[i] >= ends[k] && d[i] <= ends[k + 1]) { m += d[i]; q++; if (Math.max(...J[i]) < 0.9) { const g = (1 - like[i]) * (1 - body[i]) + 1e-6; t += g; J[i].forEach((v, c) => { s[c] += v * g; }); } }
      xs.push(m / q); avg.forEach((a, c) => a.push(s[c] / t));
    }
    const mean = avg.map(a => curve(xs, a, 10)), gain = mean.map(() => new Float32Array(64));
    for (let i = 0; i < 64; i++) {
      const y = lum(mean.map(m => m[i])), g = mean.map((m, c) => clamp(y * [1.06, 1, 0.8][c] / Math.max(m[i], 1e-4), 0.6, 3.2) ** 0.78), k = lum(mean.map((m, c) => m[i] * g[c])) / Math.max(y, 1e-4);
      g.forEach((v, c) => { gain[c][i] = v / k; });
    }
    const skin = box(body, R / 100), wide = s => box(box(s, R / 18), R / 18), edgeFog = quant(fog, 0.7), pure = like.map((v, i) => v * (1 - body[i]) * smooth(0.3, 0.8, fog[i] / edgeFog) + 1e-4), some = wide(pure);
    // Terang airnya dihitung dari titik air saja, supaya rambut dan badan tidak meninggalkan bercak gelap di sekitarnya
    const low = wide(pure.map((v, i) => v * lum(ch.map(s => s[i])))).map((v, i) => v / some[i]), mid = quant([...low.keys()].filter(i => fog[i] >= edgeFog).map(i => low[i]), 0.5);
    // Warna air di sekitar tiap titik. Yang beda dari situ berarti benda, walau jauh dan sewarna air (penyelam di kejauhan, baju toska)
    const around = lab.map(s => { const q = wide(pure.map((v, i) => v * s[i])); return q.map((v, i) => v / some[i]); });
    // Badan orang tidak ikut dinetralkan: kulit memang hangat. Kecuali bagian paling merahnya pun masih kalah sama hijaunya, berarti airnya mewarnai badannya juga
    const red = [...body.keys()].filter(i => body[i] > 0.8 && Math.max(...J[i]) < 0.9 && lum(J[i]) > 0.02), least = quant(red.map(i => J[i][0] / Math.max(J[i][1], 1e-3)), 0.7), flesh = red.filter(i => J[i][0] >= least * J[i][1]);
    const own = [0, 1, 2].map(c => flesh.reduce((t, i) => t + J[i][c], 1e-6)), cast = flesh.length > 0.002 * N ? [clamp(own[1] / own[0] * 1.08, 1, 3) ** 0.9, clamp(own[1] / own[2] * 0.76, 0.86, 1.8) ** 0.9] : [1, 0.88];
    // Peta jarak selalu sedikit melebar dari bendanya. Kabutnya dimajukan sedikit ke arah benda, supaya tidak ada pinggiran terang
    const push = Math.max(1, Math.round(R / 250)), tone = new Float32Array(N * 4), map = new Float32Array(N * 4), [a, b] = Spots.snap(guide, box(edge(fog, W, H, push, push, -1), 1)), rim = box(edge(fog, W, H, reach, reach, -1), R / 80);
    for (let i = 0; i < N; i++) {
      const g = gain.map(c => along(c, d[i])), keep = [Math.max(cast[0], clamp(g[0] / g[1], 0.95, 1.12)), 1, Math.max(cast[1], clamp(g[2] / g[1], 0.88, 1))]; // hijaunya dibiarkan, kalau ikut turun kulitnya jadi merah muda
      tone.set([...g.map((v, c) => mix(v, keep[c], 0.9 * skin[i])), clamp(low[i] / Math.max(mid, 1e-3), 0.35, 2)], i * 4);
      map.set([a[i], b[i], core[i], rim[i]], i * 4);
    }
    // Baju yang hampir sewarna airnya: di foto kecil butirannya sudah rata, jadi beda tipis pun kelihatan
    const even = lab.map(s => box(s, R / 300)), cloth = box(body.map((v, i) => smooth(0.45, 0.8, v) * smooth(0.016, 0.036, Math.hypot(...even.map((s, c) => s[i] - around[c][i])))), 1);
    // Air yang kena pantulan badan: nempel di badan yang besar (bukan ikan kecil, nanti ekornya yang samar ikut hilang), mulus, dan cuma sedikit lebih terang dari air sekitarnya (sampai 0,08). Itu tetap air.
    // Gelembung, busa, dan ikan lebih terang dari itu, atau permukaannya kasar
    const thin = Math.round(R / 50), grown = (s, r) => edge(edge(s, W, H, thin, thin, 1), W, H, r + thin, r + thin, -1), fine = box(lab[0], 1), rough = box(lab[0].map((v, i) => Math.abs(v - fine[i])), 1), mepet = box(grown(body, Math.round(R / 28)), R / 60);
    const glow = box(even[0].map((v, i) => {
      const x = around[1][i], y = around[2][i], r = hypot(x, y) + 1e-5, da = even[1][i] - x, db = even[2][i] - y, up = v - around[0][i], hug = mepet[i] * (1 - smooth(0.005, 0.009, rough[i]));
      return mepet[i] * (1 - Math.max(cloth[i], core[i])) * smooth(0, 0.008, up) * (1 - smooth(0.032 + 0.05 * hug, 0.045 + 0.06 * hug, up)) * (1 - smooth(0.012, 0.03, Math.abs(da * y - db * x) / r)) * smooth(-0.035 - 0.02 * hug, -0.015 - 0.015 * hug, (da * x + db * y) / r);
    }), 1);
    for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) around[c][i] += (even[c][i] - around[c][i]) * glow[i];
    // dekat = baju, lalu seberapa dekat ke benda besar. Pinggir ikan kecil tidak dipisah dari airnya: ekornya yang samar bisa ikut terbuang
    const large = box(grown(body.map((v, i) => Math.max(v, core[i])), Math.round(R / 40)), R / 100), dekat = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) dekat.set([cloth[i], large[i], 0, 1], i * 4);
    // Setelah kabutnya hilang, benda di dekat kamera dijaga tidak lebih gelap dari aslinya
    const half = quant(fog, 0.5), close = [...fog.keys()].filter(i => fog[i] < half && like[i] < 0.5), before = quant(close.map(i => lum(ch.map(s => s[i]))), 0.5), after = quant(close.map(i => lum(J[i].map((v, c) => v * tone[i * 4 + c]))), 0.5);
    return { w, h, speck, W, H, map, tone, dekat, gate: Float32Array.from({ length: N * 4 }, (_, i) => i % 4 ? around[i % 4 - 1][i >> 2] : gate[i >> 2]), veil, sea, far, open: clamp(before / Math.max(after, 1e-3) * 0.8, 1, 1.7), dirt: smooth(0.4, 0.6, far) };
  }
  // 1 = sewarna airnya, 0 = benda. Di shader rumusnya sama, tapi terangnya dibandingkan dengan air di sekitarnya
  const alike = (sea, l, a, b) => {
    const off = Math.abs((Math.atan2(b, a) - Math.atan2(sea[2], sea[1]) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
    return (1 - smooth(0.31, 0.87, off)) * smooth(0.3, 0.8, hypot(a, b) / Math.max(hypot(sea[1], sea[2]), 0.02)) * smooth(-0.22, -0.08, l - sea[0]);
  };

  const FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o;
uniform sampler2D src,speck,map,tone,gate,dekat; uniform vec3 veil,sea; uniform vec2 blue; uniform float amount,open,deep,far,skala;
const vec3 Y=vec3(.2126,.7152,.0722);
${Engine.GLSL}
vec3 tidy(vec2 p){ vec4 s=texture(speck,p); return mix(texture(src,p).rgb,s.rgb,s.a); }
// Bintik sekecil piksel diratakan tanpa menyentuh tepi benda. Kalau tidak, ikut dikali waktu kabutnya diangkat
vec3 calm(vec2 p){
  vec2 r=skala*max(vec2(textureSize(speck,0)).x,float(textureSize(speck,0).y))/450./vec2(textureSize(speck,0)); vec3 a=tidy(p),s=a; float t=1.;
  for(int i=0;i<16;i++){ float z=float(i)*2.4; vec3 b=tidy(p+r*sqrt((float(i)+.5)/16.)*1.6*vec2(cos(z),sin(z))),d=b-a; float w=exp(-dot(d,d)*110.); s+=b*w; t+=w; }
  return s/t;
}
// Satu warna di titik ini diolah sampai jadi. c = warnanya, k = warna itu di Oklab, butir = butiran foto yang dikembalikan apa adanya
vec3 olah(vec3 c,vec3 k,vec3 butir){
  vec4 m=texture(map,uv), g=texture(tone,uv), G=texture(gate,uv); float kain=texture(dekat,uv).r, inti=m.z, fog=clamp(m.x*lab(lin(c)).x+m.y,0.,.93), beda=length(k-G.gba);
  vec3 near=sea*pow(g.w,.333); // air di sekitar titik ini
  float off=abs(mod(arah(k.z,k.y)-arah(sea.z,sea.y)+9.42477796,6.2831853)-3.14159265);
  // Lebih gelap dari air di sekitarnya = benda. Di dalam badan hanya yang benar-benar sama dengan airnya (sela lengan, sela selang)
  float like=(1.-smoothstep(.31,.87,off))*smoothstep(.3,.8,length(k.yz)/max(length(sea.yz),.02))*smoothstep(-.15,-.05,k.x-near.x)*(1.-inti*smoothstep(.015,.04,length(k-near)))*G.r;
  float solid=max(smoothstep(.035,.075,beda)*max(G.r,inti),kain*smoothstep(.012,.028,beda)); like*=1.-solid;
  // Di pinggir benda, titik yang sewarna air dihitung sejauh air di sebelahnya. Kalau tidak, muncul garis terang di sekeliling badan
  float haze=max(fog,m.w*like);
  vec3 w=lin(c), j=w-veil*fog; j=.5*(j+sqrt(j*j+3e-5))/max(1.-fog,.3); // hitamnya mendarat pelan, tidak mentok
  j=max(j+butir*1.2,0.);
  // Merah yang hampir habis tidak bisa dikali terus (jadi bintik), kekurangannya dipinjam dari hijaunya. Yang di foto aslinya tidak merah tidak boleh mendadak merah
  float need=g.r; j.r=j.r*min(need,2.)+j.g*max(need-2.,0.)*1.06/pow(max(need,1.),1.3); j.gb*=g.gb;
  j.r=mix(min(j.r,1.5*j.g),j.r,smoothstep(.9,1.2,w.r/max(w.g,1e-3)));
  // Yang gelap gampang jadi ungu: birunya ikut turun kalau hijaunya lebih kecil dari merah dan birunya
  j.b=min(j.b,max(j.g*1.25,mix(j.b,j.g,.75*smoothstep(.6,1.,j.r/max(j.g,1e-4)))));
  // Pantulan di permukaan ikut membiru bersama airnya
  vec3 q=lab(max(j,0.)); float hue=arah(q.z,q.y), turn=(1.-smoothstep(.3,.8,abs(mod(hue-arah(sea.z,sea.y)+9.42477796,6.2831853)-3.14159265)))*smoothstep(.02,.06,length(q.yz))*(1.-inti)*.75;
  turn*=clamp(mod(blue.x-hue+9.42477796,6.2831853)-3.14159265,-1.2,1.2); j=max(rgb(vec3(q.x,mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q.yz)),0.);
  float y=dot(j,Y); j=mix(vec3(y),j,.3+.7*smoothstep(0.,.03,y)); j*=open/(1.+(open-1.)*clamp(y,0.,1.));
  // Air bening: birunya makin gelap ke bawah, mengikuti terang aslinya
  float L=clamp(deep*pow(g.w,.6),.16,.72), C=blue.y*(1.-.45*smoothstep(.5,.85,L))*smoothstep(.05,.3,L), h=blue.x-.17*smoothstep(.45,.75,L);
  float thin=max(pow(haze,1.7)*.95*(1.-.6*solid),like*smoothstep(.45*far,.9*far,haze)*.95);
  return mix(j,max(rgb(vec3(L,C*cos(h),C*sin(h))),0.),thin);
}
void main(){
  vec2 size=vec2(textureSize(speck,0)), px=1.5/size; vec3 raw=texture(src,uv).rgb, c=calm(uv), butir=lin(tidy(uv))-lin(c); vec4 G=texture(gate,uv);
  // Sewarna airnya atau tidak, dilihat dari rata-rata kecil supaya butir foto tidak ikut dihitung
  vec3 k=lab(lin((2.*c+tidy(uv+vec2(px.x,0))+tidy(uv-vec2(px.x,0))+tidy(uv+vec2(0,px.y))+tidy(uv-vec2(0,px.y)))/6.)), r=olah(c,k,butir);
  // Pinggir benda itu campuran benda dan air. Kalau diolah sebagai benda, sisa airnya jadi garis terang. Jadi dipisah dulu: warna paling 'benda' dan paling 'air' di dekatnya
  // diolah sendiri-sendiri, lalu dicampur lagi sebanyak bagiannya. Titik campuran warnanya selalu di antara keduanya, yang keluar dari garis itu (sisi teduh, baju toska) benda sungguhan
  float terbuka=G.r*(1.-texture(map,uv).z)*texture(dekat,uv).g;
  if(terbuka>.02){
    vec3 f=vec3(0.), n=vec3(0.); float tf=0., tn=0.;
    for(int i=0;i<20;i++){ float z=float(i)*2.4; vec3 v=tidy(uv+skala*max(size.x,size.y)/150./size*sqrt((float(i)+.5)/20.)*vec2(cos(z),sin(z))); float d=min(length(lab(lin(v))-G.gba),.4)*45., a=exp(d), b=exp(-2.*d); f+=v*a; tf+=a; n+=v*b; tn+=b; }
    f/=tf; n/=tn; vec3 kn=lab(lin(n)), kf=lab(lin(f)); float lepas=length(kn-G.gba);
    kn=mix(kn,G.gba,smoothstep(.02,.05,lepas)); n=gam(clamp(rgb(kn),0.,1.)); vec3 e=kf-kn; // air di dekatnya sudah tercampur benda juga: pakai air di sekitar yang lebih lebar
    float jarak=dot(e,e), ada=terbuka*smoothstep(.05,.10,sqrt(jarak))*(1.-smoothstep(.06,.12,lepas));
    if(ada>.004){ float a=clamp(dot(k-kn,e)/max(jarak,1e-5),0.,1.); a=max(a,smoothstep(.016,.040,length(k-kn-a*e))); float t=smoothstep(.3,.9,a);
      r=mix(r,mix(olah(n,kn,butir),olah(mix(f,c,t),mix(kf,k,t),butir),smoothstep(.12,.80,a)),ada); }
  }
  float top=max(r.r,max(r.g,r.b)); if(top>.7) r*=(.7+.3*(1.-exp((.7-top)/.3)))/top;
  float grit=${ACAK}; // langkah warnanya merenggang, jadi disamarkan
  o=vec4(mix(raw,gam(clamp(r,0.,1.))+grit/255.,amount),1);
}`;

  // Kembali kanvas baru seukuran src. look = foto contoh: kalau ada birunya, air ini condong ke sana, tapi tidak sampai jadi hijau atau ungu
  function clear(src, plan, amount, look) {
    const [share, h, c] = look?.h?.[4] ?? [0], own = share > 0.04 && c > 0.05, hue = own ? mix(4.36, clamp((h + 2 * Math.PI) % (2 * Math.PI), 4.1, 4.5), 0.5) : 4.36;
    return Gpu.redraw(src, FRAG, { speck: [plan.speck, plan.w, plan.h], map: [plan.map, plan.W, plan.H], tone: [plan.tone, plan.W, plan.H], gate: [plan.gate, plan.W, plan.H], dekat: [plan.dekat, plan.W, plan.H] },
      { veil: plan.veil, sea: plan.sea, amount, open: plan.open, far: plan.far, skala: plan.skala ?? 1, deep: clamp(plan.sea[0] * 0.68, 0.34, 0.52), blue: [hue, own ? clamp(c, 0.11, 0.14) : 0.125] }, 'menjernihkan air');
  }
  // Air memang lebih gelap dari darat, jadi fotonya tidak dicerahkan berlebihan
  function light(stats, face) { const l = Engine.autoLight(stats, face); l.k = Math.min(l.k, 1.12); return l; }
  return { maybe, under, read, clear, light };
})();

// Foto keterangan. Meredupkan seluruh foto cuma menggelapkan bayangan, putihnya tetap menyilaukan. Jadi yang direnggangkan ke bawah
// hanya yang mepet putih, dan kulit yang gosong dibalikin ke warna kulit orang itu sendiri di bagian yang tidak kena silau.
// Kulit gosong jadi kuning karena merahnya sudah mentok sementara hijaunya masih naik. Yang sudah putih total tidak dikarang isinya.
const Silau = (() => {
  const mix = (a, b, t) => a + (b - a) * t;
  const mid = v => v.length ? Float32Array.from(v).sort()[v.length >> 1] : null;
  const WHITE = 0.965; // putih paling terang sesudah dibetulkan, supaya masih ada sisa di atasnya

  // Peta orang suka bolong justru di kulit yang silau. Titik yang sekelilingnya kebanyakan orang ikut dihitung.
  function body(m, w, h) {
    const v = Float32Array.from({ length: w * h }, (_, i) => (m?.[i] ?? 0) / 255), r = Math.round(Math.max(w, h) / 18), near = Spots.box(Spots.box(v, w, h, r), w, h, r);
    return v.map((x, i) => Math.max(x, smooth(0.3, 0.5, near[i])));
  }
  // Kembali null kalau fotonya tidak silau
  function read(src, area) {
    const { w, h, list } = area, n = w * h, d = Engine.fit(src, 512).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const mask = id => list.find(x => x.id === id)?.mask, sky = mask('langit'), sun = mask('cahaya'), who = body(mask('subjek'), w, h);
    const L = new Float32Array(n), ground = [], rest = [], hue = [], pale = [];
    let white = 0, skin = 0, burnt = 0;
    for (let i = 0; i < n; i++) {
      const [l, a, b] = Engine.oklab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), top = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255;
      L[i] = l;
      // Langit putih itu biasa, yang dinilai yang di bawahnya
      if (Math.max(sky?.[i] ?? 0, sun?.[i] ?? 0) < 100) { ground.push(l); if (l > 0.955 || top > 0.975 && l > 0.86) white++; else rest.push(l); }
      const c = hypot(a, b), t = Math.atan2(b, a);
      if (who[i] < 0.6 || t < 0.39 || t > 1.85 || c < 0.021 || c > 0.145) continue; // lebih pekat dari itu kelopak bunga atau baju, bukan kulit
      skin++;
      if (top > 0.955 && l > 0.74) burnt++;
      if (top < 0.9 && l > 0.35 && l < 0.8 && c > 0.04 && t < 1.2) { hue.push(t); pale.push(c); }
    }
    if (ground.length < 0.15 * n || rest.length < 0.02 * n) return null;
    // sure = memang ada yang silau, burn = kulitnya sampai gosong (bukti paling kuat), wide = seluruh fotonya keterangan, bukan cuma sebagian
    const r = mid(rest), all = mid(ground), sure = smooth(0.04, 0.16, white / ground.length), burn = smooth(0.03, 0.2, burnt / Math.max(skin, 1)) * smooth(0.004, 0.02, skin / n) * smooth(0.68, 0.82, all);
    const wide = sure * Math.max(smooth(0.64, 0.76, r) * (0.45 + 0.55 * burn), burn * smooth(0.6, 0.7, r)), some = 0.6 * sure;
    if (some < 0.06) return null;
    // Sebanyak apa ditarik supaya terang tengahnya sampai ke tujuan. from = yang lebih gelap dari ini tidak disentuh
    const from = mix(0.6, 0.3, wide), white1 = mix(1, WHITE, Math.max(wide, some)), at = x => clamp((x - from) / (WHITE - from), 0.05, 0.95);
    const need = (now, to) => { const t = at(now); return (t - at(to)) / (t * t * (1 - t)); };
    const pull = clamp(Math.max(need(r, mix(r, 0.64, wide)), need(all, mix(all, Math.min(all, 0.735), wide * burn)), 0.9 * some), 0, mix(0.8, 1.8, burn)); // pasir dan salju memang putih, tanpa kulit gosong tariknya dibatasi
    const [a, b] = Spots.snap(Spots.guide(L, w, h), L), map = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) map.set([a[i], b[i], who[i], 0], i * 4);
    return { w, h, map, from, to: white1, pull, burn, skin: hue.length > 0.002 * n ? [mid(hue), Math.min(0.105, mid(pale))] : [1.01, 0.08] };
  }

  const FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o;
uniform sampler2D src,map; uniform vec2 ends,skin; uniform float pull,burn,amount;
${Engine.GLSL}
float bend(float x){ float t=max(0.,(x-ends.x)/(1.-ends.x)); return min(x,ends.x)+(ends.y-ends.x)*(t-pull*t*t*(1.-t)); }
void main(){
  vec3 c=texture(src,uv).rgb, k=lab(lin(c)); vec4 m=texture(map,uv);
  // Yang ditarik terang daerahnya, detailnya tetap utuh malah sedikit ditegaskan
  float b=clamp(m.x*k.x+m.y,0.,1.), L=clamp(bend(b)+(k.x-b)*clamp((bend(b+.02)-bend(b-.02))/.04,1.,1.6),0.,1.);
  float C=length(k.yz), h=arah(k.z,k.y);
  float w=burn*smoothstep(.3,.7,m.z)*smoothstep(.26,.52,h)*(1.-smoothstep(1.7,2.,h))*smoothstep(.012,.03,C)*(1.-smoothstep(.13,.155,C)), hot=w*smoothstep(.72,.96,max(c.r,max(c.g,c.b)));
  // Kulit yang kena cahaya memang sedikit lebih kuning dan lebih pucat dari yang teduh. Sekitarnya yang terlalu pekat ikut diturunkan, supaya tidak belang
  h+=(skin.x+.1*smoothstep(.55,.85,L)-h)*.85*hot; C=mix(C-.65*w*max(0.,C-1.1*skin.y),skin.y*(1.-.45*smoothstep(.72,.95,L)),.8*hot);
  k=mix(k,vec3(L,C*cos(h),C*sin(h)),amount);
  float grit=${ACAK}; // langkah warnanya merenggang, jadi disamarkan
  o=vec4(gam(clamp(paint(k.x,k.yz),0.,1.))+grit/255.,1);
}`;
  const fix = (src, p, amount) => Gpu.redraw(src, FRAG, { map: [p.map, p.w, p.h] }, { ends: [p.from, p.to], skin: p.skin, pull: p.pull, burn: p.burn, amount }, 'meredupkan silau');
  return { read, fix };
})();

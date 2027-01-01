// Membaca suasana foto contoh dari cahayanya, dan mencari wajah di foto kamu.
// Semuanya jalan di perangkat, tanpa layanan AI dari luar.
const Scan = (() => {
  // Hasil p = [warna cahaya a, b, seberapa kuat ditarik ke sana, bobot warna zona]
  function mood(st) {
    const { L, A, B, n, q } = st;
    const [q01, q10, mid, q75, q90, q99] = [0.01, 0.1, 0.5, 0.75, 0.9, 0.99].map(q);
    const share = { warm: 0, green: 0, blue: 0 };
    let total = 0, la = 0, lb = 0, lw = 0, da = 0, db = 0, dw = 0;
    for (let i = 0; i < n; i++) {
      const c = hypot(A[i], B[i]), h = (Math.atan2(B[i], A[i]) * 180 / Math.PI + 360) % 360;
      total += c;
      if (h < 95 || h > 345) share.warm += c;
      else if (h < 170) share.green += c;
      else if (h > 200 && h < 310) share.blue += c;
      if (L[i] >= q75) { const w = 0.02 + c; la += w * A[i]; lb += w * B[i]; lw += w; }
      if (L[i] <= q10 + 0.08) { da += A[i]; db += B[i]; dw++; }
    }
    for (const k in share) share[k] /= total || 1;
    la /= lw; lb /= lw; da /= dw; db /= dw;
    const chroma = st.chroma, contrast = q90 - q10, warmLight = lb > 0.025, coldLight = lb < -0.02;
    const lightHue = Math.atan2(lb, la) * 180 / Math.PI;

    let name, pull = 0, gain = 1, dark = false;
    if (chroma < 0.012) name = 'Hitam putih';
    else if (mid < 0.36 && q99 > 0.55) {
      dark = true;
      name = warmLight ? 'Malam hangat' : coldLight ? 'Malam dingin' : 'Malam gelap';
      pull = warmLight || coldLight ? 0.25 : 0;
    } else if (mid < 0.4) { name = 'Gelap dan moody'; dark = true; }
    else if (share.warm > 0.6 && chroma > 0.07) { name = lightHue > 66 ? 'Cahaya emas sore' : 'Oranye hangat'; pull = 0.5; }
    // Hijau daun dan biru langit itu isi foto, bukan cahayanya, jadi ditiru tipis saja
    else if (share.green > 0.5) { name = 'Hijau alami'; gain = 0.45; }
    else if (share.blue > 0.5) { name = mid > 0.5 ? 'Biru cerah' : 'Biru dingin'; gain = 0.65; }
    else if (q01 > 0.2 && chroma < 0.07) name = 'Film pudar';
    else if (mid > 0.7) name = 'Terang dan lembut';
    else if (warmLight) { name = 'Hangat lembut'; pull = 0.2; }
    else name = 'Natural';

    const light = name === 'Hitam putih' ? 'tanpa warna' : warmLight ? 'cahaya hangat' : coldLight ? 'cahaya dingin' : 'cahaya netral';
    const con = contrast < 0.35 ? 'kontras lembut' : contrast < 0.58 ? 'kontras sedang' : 'kontras kuat';
    const shade = q01 > 0.2 ? 'bayangan pudar' : db < -0.015 ? 'bayangan kebiruan' : da > 0.025 ? 'bayangan kemerahan' : 'bayangan pekat';
    return { n: name, d: `${light}, ${con}, ${shade}`, p: [la, lb, pull, gain], dark, bw: name === 'Hitam putih' };
  }

  // Potongan foto dikecilkan jadi 128 x 128, sisanya hitam. Titiknya diambil pojok ke pojok seperti waktu modelnya dilatih: cara lain bikin wajah kecil hilang
  function shrink(c, x) {
    const { width: w, height: h } = c, L = Math.max(w, h), l = (L - w) / 2, t = (L - h) / 2, d = x.getImageData(0, 0, w, h).data, o = new Uint8ClampedArray(SIDE * SIDE * 4), get = (x, y, k) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + k];
    for (let j = 0, at = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, at += 4) {
      const u = i * L / SIDE - l, v = j * L / SIDE - t, x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
      for (let k = 0; k < 3; k++) o[at + k] = (get(x0, y0, k) * (1 - fx) + get(x0 + 1, y0, k) * fx) * (1 - fy) + (get(x0, y0 + 1, k) * (1 - fx) + get(x0 + 1, y0 + 1, k) * fx) * fy;
    }
    return o;
  }
  const join = list => { const o = new Uint8ClampedArray(list.length * SIDE * SIDE * 4); list.forEach((px, i) => o.set(px, i * SIDE * SIDE * 4)); return o; };
  // Titik jangkar BlazeFace: kisi 16 x 16 dengan 2 kotak dan 8 x 8 dengan 6 kotak tiap petaknya
  const ANCHOR = [[16, 2], [8, 6]], SIDE = 128;
  // Wajah di beberapa gambar persegi 128 x 128. Hasil tiap gambar: [{ score, x, y, w, h, dots: [[x, y] x 6] }], dalam 0-1
  async function detect(px) {
    const { list } = await Saraf.run('muka', px, SIDE, SIDE);
    return list.map(out => {
      const all = [], found = [];
      ANCHOR.forEach(([n, k], g) => out[g + 2].forEach((raw, i) => {
        const score = 1 / (1 + Math.exp(-raw)), at = Math.floor(i / k);
        if (score > 0.5) all.push({ score, v: Array.from(out[g].subarray(i * 16, i * 16 + 16), (v, j) => v / SIDE + (j === 2 || j === 3 ? 0 : ((j % 2 ? Math.floor(at / n) : at % n) + 0.5) / n)) });
      }));
      // Kotak yang bertumpuk dirata-rata menurut yakinnya
      const over = ([ax, ay, aw, ah], [bx, by, bw, bh]) => { const w = Math.min(ax + aw / 2, bx + bw / 2) - Math.max(ax - aw / 2, bx - bw / 2), h = Math.min(ay + ah / 2, by + bh / 2) - Math.max(ay - ah / 2, by - bh / 2), s = Math.max(0, w) * Math.max(0, h); return s / (aw * ah + bw * bh - s); };
      for (let rest = all.sort((a, b) => b.score - a.score); rest.length;) {
        const top = rest[0], near = rest.filter(d => d === top || over(top.v, d.v) > 0.3), sum = near.reduce((t, d) => t + d.score, 0), v = top.v.map((_, j) => near.reduce((t, d) => t + d.score * d.v[j], 0) / sum);
        found.push({ score: top.score, x: v[0] - v[2] / 2, y: v[1] - v[3] / 2, w: v[2], h: v[3], dots: [0, 1, 2, 3, 4, 5].map(j => [v[4 + j * 2], v[5 + j * 2]]) });
        rest = rest.filter(d => !near.includes(d));
      }
      return found;
    });
  }

  // Kembali { l, w }: l = terang wajah, w = seberapa besar wajahnya di foto.
  // Terang wajah (median kulit di tengah kotak wajah), atau null bila tak ada wajah.
  // Foto juga dibaca per potongan supaya wajah kecil di foto ramai tetap ketemu.
  // Kanvas yang sama tidak dicari dua kali
  const known = new WeakMap(), face = src => { if (!known.has(src)) known.set(src, look(src).catch(e => { known.delete(src); throw e; })); return known.get(src); };
  async function look(src) {
    const w = src.width, h = src.height, s = Math.min(w, h), boxes = [], tiles = [[0, 0, w, h]];
    for (const t of [0, 0.5, 1]) tiles.push(w > h ? [(w - s) * t, 0, s, s] : [0, (h - s) * t, s, s]);
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    const px = tiles.map(([tx, ty, tw, th]) => {
      const k = Math.min(1, 640 / Math.max(tw, th));
      c.width = Math.round(tw * k); c.height = Math.round(th * k);
      Gpu.cut(x, src, tx, ty, tw, th, 0, 0, c.width, c.height);
      return shrink(c, x);
    });
    (await detect(join(px))).forEach((found, i) => {
      const [tx, ty, tw, th] = tiles[i], L = Math.max(tw, th), l = tx - (L - tw) / 2, t = ty - (L - th) / 2;
      for (const f of found) if (f.score >= 0.6) boxes.push([l + f.x * L, t + f.y * L, f.w * L, f.h * L]);
    });
    if (!boxes.length) return null;
    const big = Math.max(...boxes.map(b => b[2])), all = [], list = [];
    let size = 0;
    for (const [bx, by, bw, bh] of boxes) {
      if (bw < big * 0.5) continue; // yang utama saja, bukan orang jauh di belakang
      c.width = c.height = 32;
      Gpu.cut(x, src, bx + bw * 0.22, by + bh * 0.25, bw * 0.56, bh * 0.6, 0, 0, 32, 32);
      const p = x.getImageData(0, 0, 32, 32).data;
      // Hanya piksel sewarna kulit; kotak yang isinya bukan kulit berarti salah deteksi
      const own = [];
      for (let i = 0; i < p.length; i += 4) {
        const [l, a, b] = Engine.oklab(p[i], p[i + 1], p[i + 2]), h = Math.atan2(b, a), ch = hypot(a, b);
        if (h > 0.2 && h < 1.6 && ch > 0.015 && ch < 0.2) own.push(l);
      }
      if (own.length < 1024 * 0.35) continue;
      all.push(...own); size = Math.max(size, bw / s);
      own.sort((a, b) => a - b);
      const f = { x: (bx + bw / 2) / w, y: (by + bh / 2) / h, rx: bw * 0.6 / w, ry: bh * 0.75 / h, l: own[own.length >> 1] };
      // Wajah yang sama bisa ketemu di beberapa potongan
      if (!list.some(o => Math.abs(o.x - f.x) < o.rx && Math.abs(o.y - f.y) < o.ry)) list.push(f);
    }
    if (!all.length) return null;
    all.sort((a, b) => a - b);
    return { list, all: boxes.map(([bx, by, bw, bh]) => [bx / w, by / h, bw / w, bh / h]), l: all[all.length >> 1], w: Math.min(1, Math.max(0, (size - 0.03) / 0.12)) };
  }
  // Semua wajah, juga yang kecil sekali di belakang: fotonya dibaca per potongan yang makin kecil. Kembali [x, y, lebar, tinggi, [mata, mata, hidung, mulut], yakinnya] 0-1
  async function every(src) {
    const w = src.width, h = src.height, m = Math.min(w, h), found = [], at = [], px = [], c = Gpu.canvas(256, 256), x = c.getContext('2d', { willReadFrequently: true });
    for (const s of [m, m / 2, m / 3]) {
      const nx = Math.ceil((w - s) / (s / 2)) + 1, ny = Math.ceil((h - s) / (s / 2)) + 1;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const l = nx > 1 ? (w - s) * i / (nx - 1) : 0, t = ny > 1 ? (h - s) * j / (ny - 1) : 0;
        Gpu.cut(x, src, l, t, s, s, 0, 0, 256, 256);
        at.push([l, t, s]); px.push(shrink(c, x));
      }
    }
    (await detect(join(px))).forEach((list, i) => {
      const [l, t, s] = at[i];
      for (const f of list) if (f.score > 0.65) found.push([f.score, (l + f.x * s) / w, (t + f.y * s) / h, f.w * s / w, f.h * s / h, f.dots.slice(0, 4).map(([x, y]) => [(l + x * s) / w, (t + y * s) / h]), f.score]);
    });
    Gpu.drop(c);
    const list = [];
    for (const [, ...f] of found.sort((a, b) => b[0] - a[0])) if (!list.some(o => Math.abs(o[0] + o[2] / 2 - f[0] - f[2] / 2) < (o[2] + f[2]) / 3 && Math.abs(o[1] + o[3] / 2 - f[1] - f[3] / 2) < (o[3] + f[3]) / 3)) list.push(f);
    return list;
  }
  return { mood, face, every };
})();

// Percantik: jerawat, bekasnya, dan bintik kecil dihapus. Tahi lalat dibiarkan kecuali diminta, dan keriput bisa disamarkan.
// Jaringannya (noda.bin, 112 KB) menandai tiap titik: kulit, jerawat, tahi lalat, atau bukan kulit. Lalu mesin kecil noda.wasm (rust/noda) mengganti yang ditandai dengan kulit bersih di sekitarnya.
// Dua-duanya di jalur belakang (saraf.kerja.js) dan baru diunduh waktu pertama dipakai. Yang disimpan cuma selisihnya, jadi berlaku di ukuran foto berapa pun.
const Noda = (() => {
  const LEBAR = 512, DEKAT = 720; // lebar wajah waktu diperiksa, dan sisi terpanjang foto yang isinya kulit saja
  // Pinggir daerahnya memudar (hitam = tidak ada yang diubah), kecuali yang di pinggir foto. Kalau tidak, wajah di sebelahnya kepotong garis lurus. sisi = [kiri, atas, kanan, bawah]
  const lapis = (px, w, h, sisi) => {
    if (!px) return null;
    const c = Gpu.canvas(w, h), x = c.getContext('2d'), r = Math.min(w, h) * 0.14;
    x.putImageData(new ImageData(px, w, h), 0, 0);
    [[0, 0, r, 0], [0, 0, 0, r], [w, 0, w - r, 0], [0, h, 0, h - r]].forEach((l, i) => { if (!sisi[i]) return; const g = x.createLinearGradient(...l); g.addColorStop(0.15, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    return c;
  };
  // Kembali { wajah, daerah: [{ x, y, w, h (0 sampai 1), hapus: [jumlah, jumlah dengan tahi lalat], tambal: [[tambah, kurang], [tambah, kurang]], kerut }] }
  async function cari(src) {
    const W = src.width, H = src.height, muka = (await Scan.every(src)).filter(f => f[2] * W >= 90), daerah = [];
    let list = muka.map(([x, y, w, h, dots]) => {
      const u = w * W, k = Math.min(2.5, LEBAR / u), l = Math.max(0, x * W - u * 0.3), t = Math.max(0, y * H - u * 0.6);
      return { l, t, w: Math.min(W, (x + w) * W + u * 0.3) - l, h: Math.min(H, (y + h) * H + u * 0.3) - t, k, z: u * k / LEBAR, kulit: 0,
        // Mata, hidung, dan mulut dijaga bentuknya: letak naiknya, lebar, dan tingginya terhadap lebar wajah
        jaga: [[-0.05, 0.17, 0.1], [-0.05, 0.17, 0.1], [0.02, 0.145, 0.11], [0, 0.215, 0.1]].flatMap(([n, a, b], i) => [(dots[i][0] * W - l) * k, (dots[i][1] * H - t + n * u) * k, u * k * a, u * k * b]) };
    });
    // Foto yang isinya pipi atau dagu saja: wajahnya tidak ketemu, atau letaknya ditebak asal. Seluruh fotonya diperiksa, asalkan kebanyakan memang kulit
    if (!muka.length || muka.some(f => f[5] < 0.8 && f[2] > 0.35)) list = [{ l: 0, t: 0, w: W, h: H, k: Math.min(1, DEKAT / Math.max(W, H)), z: 1, kulit: muka.length ? 0.25 : 0.5, jaga: [] }];
    const kini = Gpu.resized(src, W, H); // yang sudah ditambal ikut terpasang, supaya dua wajah yang berdempetan tidak ditambal dua kali
    for (const d of list) {
      const w = Math.round(d.w * d.k), h = Math.round(d.h * d.k), c = Gpu.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingQuality = 'high'; Gpu.cut(x, kini, d.l, d.t, d.w, d.h, 0, 0, w, h);
      const got = await Saraf.run('noda', x.getImageData(0, 0, w, h).data, w, h, { z: d.z, jaga: d.jaga });
      Gpu.drop(c);
      if (got.kulit < d.kulit) continue;
      const [a, b, e, f, g] = got.isi.map(px => lapis(px, w, h, [d.l > 0, d.t > 0, d.l + d.w < W, d.t + d.h < H]));
      daerah.push({ x: d.l / W, y: d.t / H, w: d.w / W, h: d.h / H, hapus: got.hapus, tambal: [[a, b], e ? [e, f] : [a, b]], kerut: g });
      if (list.length > 1) pasang(kini, { daerah: daerah.slice(-1) }, { noda: 100 });
    }
    Gpu.drop(kini);
    return { wajah: daerah.length, daerah };
  }
  const jumlah = (n, { lalat }) => n.daerah.reduce((t, d) => t + d.hapus[lalat ? 1 : 0], 0), keriput = n => n.daerah.some(d => d.kerut);
  // Menambal di kanvasnya langsung. adj = { noda: 0 sampai 100, lalat, kerut }
  function pasang(c, { daerah }, { noda, lalat, kerut }) {
    const x = c.getContext('2d');
    x.save(); x.globalAlpha = noda / 100; x.imageSmoothingQuality = 'high';
    for (const d of daerah) {
      const [tambah, kurang] = d.tambal[lalat ? 1 : 0];
      for (const [g, cara] of [[tambah, 'lighter'], [kurang, 'difference'], [kerut && d.kerut, 'lighter']]) if (g) { x.globalCompositeOperation = cara; x.drawImage(g, d.x * c.width, d.y * c.height, d.w * c.width, d.h * c.height); }
    }
    x.restore();
    return c;
  }
  return { cari, pasang, jumlah, keriput };
})();

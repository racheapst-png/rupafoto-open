// Filter siap pakai, diracik di uji/resep.js (FILTER di latihan.js). Isinya sama seperti foto contoh,
// jadi lewat mesin yang sama dan warnanya dicari ulang untuk tiap foto.
const Filter = (() => {
  // Efek khas tiap filter, dipakai editornya di pilihan efek Otomatis. Ini paling kuatnya: di tiap foto ditakar lagi, dan yang tidak pantas di foto itu dilewati (vibe di app.js). Semua filter harus punya, kecuali yang khusus bawah air.
  // sinar = cahaya dari matahari atau dari ujung foto, kabut, buram = latar kabur seperti lensa, gerak = panning, glow
  const EFEK = {
    ilalang: { sinar: 26 }, lentera: { glow: 14, buram: 24 }, piknik: { sinar: 28, buram: 24, glow: 14, glowstyle: 'analog' }, fajar: { kabut: 22 }, sepeda: { glow: 16, buram: 24 }, cemara: { kabut: 14 }, samudra: { sinar: 18 }, antara: { sinar: 34, buram: 22 },
    siang: { sinar: 30 }, natal: { sinar: 42, kabut: 22, glow: 22 },
    merbabu: { kabut: 22 }, embun: { sinar: 34, kabut: 16 }, krem: { kabut: 30 }, puncak: { kabut: 22 }, karat: { sinar: 30, buram: 22 }, fjord: { kabut: 28 }, putih: { kabut: 26 }, bukit: { sinar: 30 }, mimpi: { sinar: 26, kabut: 14 },
    rimba: { kabut: 20, buram: 22 }, lumut: { kabut: 16, buram: 20 }, pulang: { sinar: 32 }, sandya: { sinar: 40 }, lorong: { sinar: 44 }, rel: { kabut: 26 }, peri: { sinar: 30 }, gugur: { sinar: 34, buram: 26 }, hijaukabut: { kabut: 40 }, misty: { kabut: 38 }, sawah: { sinar: 34 }, lembah: { kabut: 28, sinar: 24 }, celah: { sinar: 42, glow: 10 }, belantara: { buram: 28, kabut: 14 }, cermin: { sinar: 34, glow: 10 }, daunemas: { sinar: 34, buram: 28 }, rindang: { sinar: 42, glow: 26 }, taman: { sinar: 40, glow: 14 }, debu: { sinar: 36, kabut: 24 }, dongeng: { sinar: 38, kabut: 12, glow: 24 },
    toska: { sinar: 26 }, sepia: { kabut: 20, glow: 10 }, teduh: { kabut: 22 }, lautemas: { sinar: 40, kabut: 14 }, pesisir: { sinar: 28 },
    emas: { sinar: 40, glow: 12 }, jingga: { sinar: 40, glow: 10 }, merahmuda: { kabut: 18, glow: 14 }, dermaga: { sinar: 30 }, senjakota: { sinar: 30, buram: 30, glow: 10 },
    sinema: { gerak: 24, buram: 26 }, neon: { gerak: 28, glow: 16 }, kalem: { buram: 26 }, bara: { buram: 30, glow: 10 }, lampu: { buram: 34, glow: 14 }, london: { sinar: 30, buram: 26 }, bogor: { buram: 24 }, melaka: { sinar: 34, buram: 24 }, hijaupagi: { kabut: 22, buram: 22 },
    malamtoska: { gerak: 26, glow: 16 }, malambiru: { kabut: 16, glow: 14 }, hujan: { kabut: 22, glow: 18 }, pasar: { buram: 32, glow: 14 }, neonmerah: { buram: 28, glow: 14 }, gang: { kabut: 24, glow: 16 }, neonbiru: { gerak: 26, glow: 14 }, kedai: { buram: 28, glow: 16 }, karnaval: { gerak: 24, glow: 30 },
    vfilm: { glow: 14, glowstyle: 'analog', sinar: 20 }, kabutemas: { sinar: 24, kabut: 12 }, lerengemas: { sinar: 20 }, awanbiru: { sinar: 18 },
    kenangan: { sinar: 28, glow: 10 }, kelapa: { sinar: 36 }, ombak: { sinar: 34 }, zamrud: { sinar: 22 }, nelayan: { sinar: 26, kabut: 14 }, sungai: { kabut: 18 }, persik: { kabut: 16, glow: 10 }, kabutzamrud: { kabut: 26 }, pesisirkabut: { kabut: 26 }, bromo: { kabut: 26, sinar: 22 }, gerimis: { kabut: 18, buram: 22 }, torii: { sinar: 28, buram: 20 }, lawas: { glow: 12, glowstyle: 'analog', sinar: 18 },
    lembut: { buram: 30, glow: 10 }, glow: { buram: 26 }, tanah: { buram: 28, sinar: 24 }, kafe: { buram: 28, sinar: 24 },
    pudar: { glow: 14, glowstyle: 'analog' }, vintage: { glow: 16, glowstyle: 'analog', sinar: 24 }, batu: { kabut: 22 }, mono: { buram: 26 }, zaitun: { glow: 14, glowstyle: 'analog', kabut: 16 }, memori: { glow: 34, glowstyle: 'streak' }, pekat: { sinar: 36, kabut: 18 }, madu: { sinar: 32, glow: 10 }, filmbiru: { glow: 14, glowstyle: 'analog', kabut: 14 }, giok: { glow: 14, glowstyle: 'analog', buram: 22 },
  };
  const all = FILTER.map(([filter, name, group, look, area, sea, own]) => ({ filter, name, group, look: { ...look, mood: { n: name, d: '', ...look.mood } }, area, sea: !!sea, own, efek: EFEK[filter] }));
  // Urutan kelompoknya di layar
  const groups = ['Golden Hour', 'Sunset', 'Vintage', 'Film', 'Sinematik', 'Moody', 'Segar', 'Dreamy', 'B&W'], size = all.map((_, i) => LATIHAN.filter(x => x[11] === i).length);
  // Yang cocok untuk sebuah foto: foto bagus yang isi dan cahayanya mirip biasanya bernuansa apa.
  // Filter yang pernah dipakai dan disimpan pengguna di foto yang mirip ikut naik.
  // Filter khusus bawah air cuma ditawarkan di foto bawah air.
  function rank(f, sea) {
    const vote = all.map(() => 0), pick = Selera.picks(f);
    for (const g of LATIHAN) vote[g[11]] += Math.exp(-Selera.far(f, g, 0.25) / 1.5) / Math.sqrt(size[g[11]]);
    const top = Math.max(...vote, 1e-9);
    return all.map((x, i) => [x, vote[i] / top + (pick[x.filter] ?? 0)]).filter(([x]) => sea || !x.sea).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  // Efek khas filter atau foto contoh (suasana.js) jadi angka slider untuk foto ini, k = kekuatan filternya. Vignette dikurangi kalau pinggir fotonya memang
  // sudah gelap atau kalau ada wajah di pinggir. Gradasi dikurangi kalau bagian bawahnya terang (pasir, salju), karena yang terang jadi kusam kalau digelapkan.
  // Di foto malam semuanya dikurangi, supaya tidak makin gelap dan lampunya tidak meluber.
  // asli = glow filternya sendiri, sisanya tambahan dari EFEK: tambahannya cuma kalau di fotonya ada lampu atau kilau kecil yang jauh lebih terang dari sekitarnya, dan tidak kalau ada orangnya, supaya wajahnya tidak berkabut
  function effect(ref, { stats: { L, w, q }, light, area }, k) {
    k = Math.min(1.25, k); // suasana penuh tidak berarti pinggirnya ikut gelap terus
    const { vignette = 0, gradasi = 0, angkat = 0, nyala = 0, cerah = 0, glow = 0, glowstyle = 'bloom', asli = glow } = ref?.own ?? {}, part = [[0, 0], [0, 0]], h = L.length / w, step = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
    if (vignette) L.forEach((l, i) => { const r = hypot((i % w + 0.5) / w * 2 - 1, ((i / w | 0) + 0.5) / h * 2 - 1), p = part[r > 1 ? 1 : 0]; if (r > 1 || r < 0.7) { p[0] += l; p[1]++; } });
    const low = L.slice(Math.floor(h * 0.6) * w), floor = low.reduce((t, l) => t + l, 0) / low.length;
    const [mid, rim] = part.map(([t, n]) => t / (n || 1)), edge = Math.max(0, ...(light.face?.list ?? []).map(f => step(hypot(f.x * 2 - 1, f.y * 2 - 1), 0.5, 1))), dim = 0.3 + 0.7 * step(q(0.5), 0.25, 0.5);
    // Garis cahaya itu ciri khas filternya, jadi tetap dipakai walau ada orangnya, cuma ditipiskan. Kecuali mukanya dekat: garisnya keluar dari kulit
    const garis = glowstyle === 'streak';
    let extra = 1;
    if (glow > asli) {
      const who = area?.list.find(x => x.id === 'subjek')?.mask, spark = L.reduce((t, l) => t + (l > 0.9), 0) / L.length;
      const muka = Math.max(0, ...(light.face?.list ?? []).map(f => f.rx)), sepi = (1 - step(muka, 0.01, 0.04)) * (1 - (who ? step(who.reduce((t, v) => t + v, 0) / 255 / who.length, 0.01, 0.05) : 0)), redup = 1 - step(q(0.5), 0.45, 0.65);
      extra = step(spark, 0.0005, 0.003) * (garis ? (1 - step(muka, 0.04, 0.09)) * (0.65 + 0.35 * sepi) * (0.4 + 0.6 * Math.min(redup, 1 - step(spark, 0.01, 0.06))) / (0.4 + 0.6 * dim) : sepi * redup * (1 - step(spark, 0.05, 0.12)));
      if ((glow - asli) * k * dim * extra < 6) extra = 0;
    }
    // angkat = bayangan dibuka kalau yang dekat membelakangi cahaya: sebagian gelap, sisanya terang sekali. Siluet tetap siluet
    const lawan = angkat && step(q(0.85) - q(0.3), 0.3, 0.55) * (1 - step(q(0.3), 0.4, 0.55)) * (1 - 0.6 * light.dark);
    // nyala = yang terang dibikin menyala kalau foto siangnya kusam. Foto malam dan yang sudah terang tidak
    const kusam = nyala && step(0.93 - q(0.95), 0, 0.14) * step(q(0.5), 0.35, 0.5);
    // cerah = terang fotonya dinaikkan kalau memang mendung. Yang malam dan yang sudah terang tidak disentuh
    const mendung = cerah && step(0.75 - q(0.5), 0, 0.2) * step(q(0.5), 0.2, 0.4);
    return { ...(cerah && { exposure: Math.round(cerah * k * mendung) }), ...(nyala && { highlights: Math.round(nyala * k * kusam) }), ...(angkat && { shadows: Math.round(angkat * k * lawan) }), vignette: Math.round(vignette * (ref?.look?.mood.bw && ref.filter ? 1 - step(rim, 0.82, 0.93) : 1) * k * (1 - 0.7 * step(mid - rim, 0, 0.25)) * dim * (1 - 0.6 * edge)), gradasi: Math.round(gradasi * k * dim * (1 - 0.7 * step(floor, 0.55, 0.8))), glow: Math.round((asli + (glow - asli) * extra) * k * dim), glowstyle };
  }
  return { all, groups, rank, effect };
})();

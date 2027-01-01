// Otak kiri dan kanan: tangan dan kaki mana ini, sisi mananya yang kelihatan, dan bentuk seperti apa yang wajar di situ. Semuanya dari letak sendinya, tanpa jaringan tambahan.
// Kiri dan kanan selalu punya orangnya, bukan di gambar. Orang yang menghadap kamera: tangan kirinya ada di kanan foto.
const Sisi = (() => {
  // Genggaman biasa, jempol di atas (cangkir, es krim, payung, mik): tangan kanan yang jarinya mengarah ke kanan foto kelihatan punggungnya, ke kiri kelihatan telapaknya. Tangan kiri kebalikannya.
  // Berlaku dari depan maupun dari belakang, karena telapak dan jempol letaknya tetap di tangan yang sama.
  const tampak = (tangan, kanan) => (tangan === 'kanan') === kanan ? 'punggung' : 'telapak';
  // Foto tangan mana yang boleh dipakai. foto: { tangan, arah: dari tangan ke siku }. ke: dari pergelangan ke siku orangnya. Kembali 1 = apa adanya, -1 = dicerminkan, 0 = tidak boleh (jempolnya bakal di sisi yang salah).
  // Mencerminkan mengubah tangan kiri jadi kanan, jadi cerminnya ditentukan tangannya, lalu arah lengannya harus ikut cocok. Lengan yang hampir tegak lurus arahnya tidak menentukan
  function cermin(foto, tangan, ke) { if (!tangan) return 0; /* kiri-kanannya sendiri belum yakin */ const c = foto.tangan === tangan ? 1 : -1, miring = Math.abs(ke[0]) / Math.hypot(...ke); return miring < .12 || foto.arah[0] * c * ke[0] > 0 ? c : 0; }
  // Badannya menghadap ke mana, dan yakinkah kiri-kanannya. muka: mukanya kelihatan
  function badan(B, muka) {
    const P = i => B.titik[i], lebar = Math.abs(P(11)[0] - P(12)[0]), tinggi = Math.abs((P(23)[1] + P(24)[1] - P(11)[1] - P(12)[1]) / 2), samping = B.tinggi ? Math.abs(B.bahu[0][0] - B.bahu[1][0]) < B.tinggi * .3 : lebar < tinggi * .3, depan = P(11)[0] > P(12)[0];
    return { hadap: samping ? 'samping' : depan ? 'depan' : 'belakang', yakin: samping || !muka || depan /* mukanya kelihatan tapi bahunya terbalik = kiri-kanannya ketukar */ };
  }
  // Semua anggota: { 'tangan kiri': { lihat, layar: di sisi kiri atau kanan foto, tampak }, 'kaki kanan': { ..., ujung: jari kakinya ke kiri (-1), kanan (1), atau ke kamera (0) } }
  function semua(B, muka) {
    const b = badan(B, muka), P = i => B.titik[i], t = (P(11)[0] + P(12)[0]) / 2, h = {}, kecil = B.tinggi || 1;
    ['kiri', 'kanan'].forEach((s, n) => {
      const per = B.tangan[n].per, siku = B.tangan[n].siku; h['tangan ' + s] = { sisi: s, lihat: B.tangan[n].lihat, layar: per[0] < t ? 'kiri' : 'kanan', tampak: tampak(s, per[0] > siku[0]) };
      const mata = P(27 + n), jari = P(31 + n), dx = jari[0] - mata[0]; h['kaki ' + s] = { sisi: s, lihat: Math.min(mata[2], jari[2]), layar: mata[0] < t ? 'kiri' : 'kanan', ujung: Math.abs(dx) < Math.abs(jari[1] - mata[1]) * .7 ? 0 : Math.sign(dx) };
    }); return { ...b, anggota: h };
  }
  // Lutut cuma menekuk ke belakang: dari samping, tumitnya lari ke arah yang berlawanan dengan jari kakinya. derajat positif = searah jarum jam di layar. Kembali '' kalau wajar
  function lutut(B, n, derajat, W, H) {
    const Q = i => [B.titik[i][0] * W, B.titik[i][1] * H], [p, l, m, j] = [23, 25, 27, 31].map(i => Q(i + n)), hadap = j[0] - m[0], kaki = Math.hypot(m[0] - l[0], m[1] - l[1]); if (Math.min(...[25, 27, 31].map(i => B.titik[i + n][2])) < .5) return '';
    if (Math.abs(hadap) < kaki * .22) return Math.abs(derajat) > 25 ? 'lututnya tidak bisa menekuk ke samping' : ''; // jari kakinya ke kamera
    const a = derajat * Math.PI / 180, u = [m[0] - l[0], m[1] - l[1]], v = [u[0] * Math.cos(a) - u[1] * Math.sin(a), u[0] * Math.sin(a) + u[1] * Math.cos(a)], d = [l[0] - p[0], l[1] - p[1]], belok = (d[0] * v[1] - d[1] * v[0]) / (Math.hypot(...d) * kaki) * Math.sign(hadap); // positif = betisnya ke belakang
    return belok < -.2 ? 'lututnya bakal menekuk ke depan' : '';
  }
  return { tampak, cermin, badan, semua, lutut };
})();
if (typeof module !== 'undefined') module.exports = Sisi;

// Sutradaranya: sebelum bendanya muncul, foto posenya dipilih dulu menurut fotonya. Sendinya digerakkan otak.js. Foto yang sama selalu dapat pose yang sama, foto lain atau benda berikutnya dapat pose lain.
// Dulu bendanya ditempel apa adanya: kepalanya lurus ke mana pun orangnya berdiri, ekornya selalu sama, kakinya berjajar rapi. Itu yang bikin kelihatan kaku.
const Gaya = (() => {
  // Acak yang bisa diulang
  const acak = bibit => { let a = bibit >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const bibit = px => { let h = 2166136261; for (let i = 0; i < px.length; i += 37) h = Math.imul(h ^ px[i], 16777619); return h >>> 0; };
  // Pose mana yang pantas. ada: pose yang disiapkan, f: { langit: porsi langit, gelap 0..1, sempit: ruang kosong di samping orangnya, hadap: 1 orangnya menghadap kamera, -1 membelakangi, 0 tidak ada orang }, dipakai: pose yang sudah ada di foto itu, biaya(k): sejelek apa tempat terbaiknya di foto itu (dari Tempat.pilih), jadi yang kepalanya pasti ketutup orang tidak dipilih
  // Satu pose bisa punya beberapa foto: lari, lari2, lari3
  const dasar = k => k.replace(/\d+$/, ''), mirip = (ada, k) => Object.keys(ada ?? {}).filter(q => dasar(q) === k);
  function pose(ada, f, r, dipakai = [], biaya = () => 0) {
    const muat = Math.max(0, .45 - f.sempit) * 1.6, n = { // ruangnya sempit: yang dari depan, karena badannya tidak selebar yang dari samping
      '': .5 - muat, nengok: .6 - muat + (f.hadap > 0 ? .15 : 0), galak: .5 + f.gelap * .3 - muat * .5, intip: .5, samping: .5 - muat, serong: .6 - muat * .3, serong_belakang: f.hadap < 0 ? .6 : 0, lari: .45 - muat - (f.sempit < .3 ? .3 : 0), makan: .35 - muat, tidur: .2, duduk: .5, depan: .4 + muat + (f.hadap > 0 ? .1 : -.2), belakang: f.hadap < 0 ? .95 : .1 };
    return ['', ...Object.keys(ada)].map(k => [(ada[k]?.udara ? f.langit > .2 ? .25 + f.langit : -3 : (n[dasar(k)] ?? .3) - Math.min(4, biaya(k) * .22)) + r() * .35 - dipakai.filter(d => d === k).length * .7, k]).sort((a, b) => b[0] - a[0])[0][1];
  }
  return { dasar, mirip, acak, bibit, pose };
})();

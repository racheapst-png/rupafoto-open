// Jauh-dekat tiap titik foto, dari satu foto saja. Modelnya Depth Anything V2 Small yang dikempeskan (lihat dalam.mjs), dihitung dalam.kerja.js.
const Dalam = (() => {
  const SIDE = 392;
  // Hasil { w, h, d }: d makin besar makin dekat, 0 = paling jauh. Jalurnya ditutup begitu selesai, supaya memorinya kembali
  // step(0 sampai 1) dipanggil selama modelnya diunduh, cuma pertama kali di tiap perangkat
  function read(src, step = () => {}) {
    const k = SIDE / Math.max(src.width, src.height), W = Math.max(8, Math.round(src.width * k / 14)) * 14, H = Math.max(8, Math.round(src.height * k / 14)) * 14, x = Gpu.canvas(W, H).getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(Engine.fit(src, 1024), 0, 0, W, H);
    const { data: px } = x.getImageData(0, 0, W, H), kerja = new Worker('dalam.kerja.js');
    return new Promise((ok, no) => { kerja.onmessage = ({ data }) => data.got ? step(Math.min(1, data.got)) : data.fail ? no(data.fail) : ok({ w: W, h: H, d: data.d }); kerja.onerror = e => no(e.message); kerja.postMessage({ px, W, H }, [px.buffer]); })
      .catch(e => { console.error(e); throw new Error('Pengukur jarak gagal dimuat, cek koneksi lalu coba lagi'); }).finally(() => kerja.terminate());
  }
  return { read };
})();

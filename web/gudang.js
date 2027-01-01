// Model dan alatnya ada di dalam aplikasi, di folder vendor/. Dipakai di halaman dan di jalur belakang
const Gudang = (() => {
  const putus = apa => new Error(`${apa ? apa + ' g' : 'G'}agal dimuat, pasang ulang aplikasinya`); // apa = nama alatnya, supaya orangnya tahu yang mana
  async function ambil(name, baca, apa) {
    try {
      const r = await fetch(new URL('vendor/' + name, location.href));
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return await baca(r);
    } catch (e) { console.warn(e); throw putus(apa); }
  }
  const angka = (name, apa) => ambil(name, r => r.arrayBuffer(), apa), daftar = name => ambil(name, r => r.json());
  // Isi berkasnya ditulis sepotong-sepotong ke wadah yang besarnya pas, supaya tidak pernah ada dua salinan di memori
  // step(byte yang sudah masuk) dipanggil tiap potong. Kembali true, atau false kalau step menghentikannya
  async function baca(r, wadah, step) {
    let read, muat = null;
    try { read = r.body.getReader({ mode: 'byob' }); muat = new ArrayBuffer(1 << 18); } catch { read = r.body.getReader(); }
    for (let got = 0; ;) {
      const { done, value } = await (muat ? read.read(new Uint8Array(muat)) : read.read());
      if (done) { if (got !== wadah.length) throw new Error(`Terpotong: ${got} dari ${wadah.length}`); return true; }
      wadah.set(value, got);
      if (muat) muat = value.buffer;
      if (await step(got += value.length) === false) { read.cancel(); return false; }
    }
  }
  async function skrip(name, apa) {
    const s = document.createElement('script'); s.src = 'vendor/' + name;
    if (!await new Promise(ok => { s.onload = () => ok(true); s.onerror = () => ok(false); document.head.append(s); })) { s.remove(); throw putus(apa); }
  }
  return { ambil, angka, daftar, baca, skrip };
})();

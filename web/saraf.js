// Jaringan saraf kecil yang dihitung di jalur sendiri supaya layarnya tidak macet: pencari wajah (scan.js), pengenal bagian foto (spots.js), dan pemotong orang (orang.js).
// Lewat prosesor, bukan GPU: hasilnya sama di semua perangkat, dan laptop tanpa GPU tetap cepat. Hitungannya di saraf.kerja.js.
const Saraf = (() => {
  const DIAM = 8000, SELESAI = 200; // milidetik. SELESAI: sesudah bagian fotonya dikenali jalur itu tidak ditanya lagi, dan di tahap berikutnya memorinya paling tinggi. Masih ada foto lain yang antre = tetap hidup
  let id = 0;
  // Pemotong orang punya jalur sendiri supaya jalan bareng pengenal bagian. Di prosesor yang intinya cuma dua, semuanya antre di satu jalur
  const DUA = (navigator.hardwareConcurrency || 2) > 2, jalur = [];
  function open(name) {
    const k = DUA && (name === 'orang' || name === 'potret') ? 1 : 0;
    if (jalur[k]) return jalur[k];
    const kerja = jalur[k] = new Worker('saraf.kerja.js'), waits = kerja.waits = new Map();
    kerja.onmessage = ({ data }) => { const [ok, no, apa] = waits.get(data.id); waits.delete(data.id); clearTimeout(kerja.nanti); kerja.nanti = setTimeout(free, apa === 'peta' && !alat.ramai() ? SELESAI : DIAM, k); data.fail ? no(new Error(data.fail)) : ok(data); };
    kerja.onerror = e => { for (const [, no] of waits.values()) no(new Error(e.message || 'gagal dimuat')); waits.clear(); kerja.terminate(); jalur[k] = null; };
    return kerja;
  }
  // Nama model, piksel RGBA (boleh beberapa gambar seukuran berurutan), lebar, tinggi, dan keterangan tambahan modelnya. Kembali { w, h, c, list }
  const run = (name, px, w, h, opsi) => new Promise((ok, no) => { const kerja = open(name); clearTimeout(kerja.nanti); kerja.waits.set(++id, [ok, no, name]); kerja.postMessage({ id, name, px, w, h, opsi }, [px.buffer]); });
  // Modelnya diunduh duluan, dipanggil begitu tombol pilih foto dipencet
  const warm = (...names) => names.forEach(name => open(name).postMessage({ name }));
  // Jalur yang menganggur ditutup supaya memorinya kembali (dua-duanya lebih dari 200 MB): sendiri sesudah DIAM, atau langsung semuanya sebelum pekerjaan yang butuh banyak memori (Pertajam wajah).
  // Dibuka lagi sendiri waktu diperlukan. Yang baru disiapkan warm() dan belum pernah dipakai tidak dihitung menganggur
  const free = k => jalur.forEach((kerja, i) => { if (kerja && !kerja.waits.size && (k === undefined || k === i)) { clearTimeout(kerja.nanti); kerja.terminate(); jalur[i] = null; } });
  const alat = { run, warm, free, DUA, ramai: () => false }; // ramai diisi app.js
  return alat;
})();

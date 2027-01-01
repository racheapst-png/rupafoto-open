// Lengan orang di fotonya ditekuk supaya pegangannya tidak kaku: mesinnya rust/lengan, dihitung di jalur belakang. Cuma lengan lurus yang menggantung bebas, sisanya dibiarkan
const Lengan = (() => {
  let kerja, nomor = 0; const tunggu = new Map(), RAD = Math.PI / 180;
  const isi = bait => { let M; const siap = WebAssembly.instantiate(bait).then(r => { M = r.instance.exports; }); self.onmessage = async ({ data: { id, foto, orang, larang, tambal, w, h, angka } }) => { try { await siap; const taruh = u => { const p = M.ambil(u.length); new Uint8Array(M.memory.buffer).set(u, p); return p; }, A = tambal ? larang : new Uint8Array(new Float32Array(angka).buffer), f = taruh(foto), o = taruh(orang), a = taruh(A), jadi = tambal ? M.tambal(f, o, a, w, h) : M.kerjakan(f, o, w, h, a), u = new Uint8Array(M.memory.buffer), hasil = jadi ? { foto: u.slice(f, f + foto.length), orang: u.slice(o, o + orang.length) } : {}; M.lepas(f, foto.length); M.lepas(o, orang.length); M.lepas(a, A.length); self.postMessage({ id, jadi, ...hasil }); } catch (e) { self.postMessage({ id, jadi: 0, galat: String(e) }); } }; };
  const siapkan = bait => { kerja = new Worker(URL.createObjectURL(new Blob([`(${isi})(new Uint8Array([${bait}]))`]))); kerja.onmessage = ({ data }) => { tunggu.get(data.id)?.(data); tunggu.delete(data.id); }; };
  const jalankan = d => new Promise(ok => { const id = ++nomor; tunggu.set(id, ok); setTimeout(() => { if (tunggu.delete(id)) ok({ jadi: 0 }); }, 12000); kerja.postMessage({ id, ...d }); });
  const beda = a => Math.atan2(Math.sin(a), Math.cos(a));
  // Putaran yang pantas untuk tangan ke-i (0 kiri, 1 kanan), radian. null = lengannya jangan disentuh. B dari Badan, W dan H ukuran fotonya
  function sudut(B, i, W, H) {
    const P = n => [B.titik[n + i][0] * W, B.titik[n + i][1] * H], [b, s, p] = [11, 13, 15].map(P); if (Math.min(...[11, 13, 15, 19].map(n => B.titik[n + i][2])) < .7) return null; const atas = Math.atan2(s[1] - b[1], s[0] - b[0]), bawah = Math.atan2(p[1] - s[1], p[0] - s[0]);
    if (Math.abs(beda(bawah - Math.PI / 2)) > 38 * RAD || Math.abs(beda(atas - Math.PI / 2)) > 45 * RAD || Math.abs(beda(bawah - atas)) > 38 * RAD) return null;
    const tengah = (B.bahu[0][0] + B.bahu[1][0]) / 2, ke = tengah > s[0] ? -8 * RAD : Math.PI + 8 * RAD, v = beda(ke - bawah); return Math.sign(v) * Math.min(80 * RAD, Math.abs(v)); // mendatar ke depan perut, sedikit naik
  }
  return { siapkan, jalankan, sudut };
})();

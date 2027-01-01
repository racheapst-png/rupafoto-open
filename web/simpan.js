// Disimpan di browser ini saja (IndexedDB), tidak ada yang dikirim: foto contoh (versi kecil dan angka warnanya) dan LUT punya pengguna.
const Simpan = (() => {
  function shelf(file, name) {
    let db;
    const open = () => db ??= new Promise((yes, no) => {
      const r = indexedDB.open(file, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(name, { keyPath: 'id' });
      r.onsuccess = () => { r.result.onclose = () => { db = null; }; yes(r.result); }; // iPhone kadang memutusnya sesudah aplikasinya lama di belakang
      r.onerror = () => no(r.error);
    }).catch(e => { db = null; throw e; });
    async function run(mode, job) {
      const t = (await open()).transaction(name, mode), r = job(t.objectStore(name));
      return new Promise((yes, no) => { t.oncomplete = () => yes(r.result); t.onabort = t.onerror = () => no(t.error); });
    }
    return {
      list: async () => (await run('readonly', s => s.getAll())).sort((a, b) => b.at - a.at),
      async save(x) {
        const one = { id: crypto.randomUUID(), at: Date.now(), ...x };
        await run('readwrite', s => s.put(one));
        navigator.storage?.persist?.().catch(() => {}); // minta browser tidak membuangnya sendiri
        return one;
      },
      remove: id => run('readwrite', s => s.delete(id)),
    };
  }
  const contoh = shelf('rupafoto', 'contoh'), lut = shelf('rupafoto-lut', 'lut');
  return { contoh, lut };
})();

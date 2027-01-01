// Dijalankan di mesin perakit Windows: aplikasinya dipasang diam-diam, dibuka, diberi foto, diketik perintah, disimpan, lalu dilihat berkasnya ada atau tidak.
// node uji/buka.mjs <rupafoto.exe> <foto>   Hasilnya ditulis sebagai catatan (::notice::) di halaman Actions
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const [, , exe, foto] = process.argv, tidur = ms => new Promise(ok => setTimeout(ok, ms)), catat = s => console.log(`::notice::${s}`);
const app = spawn(exe, { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222' }, stdio: 'inherit' }), mulai = Date.now();
const gagal = s => { console.log(`::error::${s}`); app.kill(); process.exit(1); };
app.on('exit', k => gagal(`aplikasinya tertutup sendiri, kode ${k}`));
let hal; for (let i = 0; i < 120 && !hal; i++) { await tidur(500); hal = (await fetch('http://127.0.0.1:9222/json').then(r => r.json()).catch(() => [])).find(h => h.type === 'page' && /tauri\.localhost/.test(h.url)); }
// Tidak ketemu: layar, proses, dan pintunya ditulis ke log supaya kelihatan sebabnya
if (!hal) {
  const ps = s => { const r = spawnSync('powershell', ['-NoProfile', '-Command', s], { encoding: 'utf8', maxBuffer: 1e8 }); return r.stdout + r.stderr; };
  console.log(ps(`Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'rupafoto|msedgewebview2' } | ForEach-Object { $_.Name + ' ' + $_.CommandLine }; Get-Process rupafoto | Select-Object MainWindowTitle, Responding, CPU | Format-List; Get-NetTCPConnection -State Listen | Where-Object LocalPort -eq 9222 | Format-List LocalAddress, OwningProcess`));
  console.log(await fetch('http://127.0.0.1:9222/json').then(r => r.text()).catch(e => String(e.cause ?? e)));
  console.log(ps(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $g = New-Object System.Drawing.Bitmap $b.Width, $b.Height; [System.Drawing.Graphics]::FromImage($g).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size); $m = New-Object System.IO.MemoryStream; $g.Save($m, [System.Drawing.Imaging.ImageFormat]::Jpeg); $t = [Convert]::ToBase64String($m.ToArray()); for ($i = 0; $i -lt $t.Length; $i += 3000) { 'FOTO ' + $t.Substring($i, [Math]::Min(3000, $t.Length - $i)) }`));
  gagal('jendelanya tidak pernah terbuka');
}
const ws = new WebSocket(hal.webSocketDebuggerUrl), tunggu = new Map(); let nomor = 0; ws.onmessage = e => { const m = JSON.parse(e.data); tunggu.get(m.id)?.(m.result); };
await new Promise(ok => { ws.onopen = ok; });
const minta = (method, params = {}) => new Promise(ok => { tunggu.set(++nomor, ok); ws.send(JSON.stringify({ id: nomor, method, params })); });
const jalan = async s => { const r = await minta('Runtime.evaluate', { expression: s, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) gagal(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const sampai = async (s, apa, detik = 180) => { for (let i = 0; i < detik * 2; i++) { if (await jalan(s)) return; await tidur(500); } gagal(`kelamaan: ${apa}`); };
await sampai(`!!document.querySelector('#filepic')`, 'halaman awal'); catat(`terbuka ${Date.now() - mulai} ms, ${await jalan(`document.querySelector('#ver').textContent`)}`);
await jalan(`window.galat = []; addEventListener('error', e => galat.push(e.message)); addEventListener('unhandledrejection', e => galat.push(String(e.reason))); addEventListener('securitypolicyviolation', e => galat.push('CSP ' + e.blockedURI)); localStorage.setItem('rupafoto-tur', 1); document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelector('#versi')?.click()`);
await tidur(4000); catat(`versi: ${(await jalan(`document.querySelector('#kotakversi')?.innerText ?? 'belum ada tombolnya'`)).replace(/\s+/g, ' ')}`); await jalan(`document.querySelectorAll('dialog[open]').forEach(d => d.close())`);
const isi = readFileSync(foto).toString('base64');
await jalan(`{ const t = new DataTransfer(); t.items.add(new File([Uint8Array.from(atob('${isi}'), c => c.charCodeAt(0))], 'liburan.webp', { type: 'image/webp' })); const i = document.querySelector('#filepic'); i.files = t.files; i.dispatchEvent(new Event('change')); }`);
const diam = `document.querySelector('#work').hidden && document.querySelector('#maunya')?.getAttribute('aria-busy') !== 'true'`;
await tidur(4000); await sampai(`!document.querySelector('#stage').hidden && ${diam}`, 'foto terbuka'); await jalan(`document.querySelector('#tab-pintar').click()`); await sampai(`!!document.querySelector('#cerita')`, 'RupaMind');
await jalan(`{ const c = document.querySelector('#cerita'); c.value = 'senja hangat'; c.dispatchEvent(new Event('input')); document.querySelector('#kirim').click(); }`); await tidur(3000); await sampai(diam, 'senja hangat');
catat(`RupaMind: ${await jalan(`[...document.querySelectorAll('#langkah b')].map(x => x.textContent).join(', ')`)}`);
const layar = await minta('Page.captureScreenshot', { format: 'jpeg', quality: 35 }); for (let n = 0; n < layar.data.length; n += 3000) console.log('FOTO', layar.data.slice(n, n + 3000)); // dibaca dari log, catatan dipotong GitHub di 4096 huruf
await jalan(`document.querySelector('#save').click()`); await tidur(1500); await jalan(`document.querySelector('#jpg')?.click()`);
const folder = join(homedir(), 'Pictures', 'Rupafoto'); for (let i = 0; i < 120 && !(existsSync(folder) && readdirSync(folder).length); i++) await tidur(500);
if (!existsSync(folder) || !readdirSync(folder).length) gagal(`fotonya tidak tersimpan. Pesannya: ${await jalan(`document.querySelector('#toast').textContent`)}`);
const galat = await jalan('galat'); if (galat.length) gagal(`galat di halaman: ${galat.join(' | ')}`); catat(`tersimpan: ${readdirSync(folder).join(', ')}, tanpa galat`); app.removeAllListeners('exit'); app.kill(); process.exit(0);

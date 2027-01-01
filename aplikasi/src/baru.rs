// Tombol Cek update. Internet cuma dipakai waktu tombolnya dipencet, dan cuma ke halaman unduhan aplikasi ini sendiri.
// Windows: pemasang versi barunya diunduh, sidiknya dicocokkan dengan SHA256.txt rilis itu, lalu dijalankan. Mac dan Linux: halaman unduhannya dibuka di browser
use sha2::{Digest, Sha256};
use std::{fs, io::{Read, Write}, path::Path, time::Duration};
use tauri::{AppHandle, ipc::Channel};

const RILIS: &str = "https://github.com/racheapst-png/rupafoto-open/releases";
const PUTUS: &str = "Belum bisa menghubungi halaman unduhan. Cek internet, lalu coba lagi";

// "2.11.0" jadi (2, 11, 0). Yang bukan begitu ditolak, jadi isinya tidak pernah ikut membentuk alamat
fn angka(v: &str) -> Option<(u32, u32, u32)> {
    let mut b = v.trim().split('.').map(|x| (!x.is_empty() && x.len() < 5 && x.bytes().all(|c| c.is_ascii_digit())).then(|| x.parse().ok()).flatten());
    let hasil = (b.next()??, b.next()??, b.next()??); b.next().is_none().then_some(hasil)
}
fn agen() -> ureq::Agent { ureq::Agent::config_builder().https_only(true).timeout_connect(Some(Duration::from_secs(15))).timeout_recv_response(Some(Duration::from_secs(30))).build().into() }
fn teks(alamat: &str) -> Result<String, String> { agen().get(alamat).call().ok().and_then(|mut r| r.body_mut().with_config().limit(20_000).read_to_string().ok()).ok_or(PUTUS.into()) }
fn terbaru() -> Result<String, String> { let v = teks(&format!("{RILIS}/latest/download/VERSI.txt"))?.trim().to_string(); angka(&v).map(|_| v).ok_or(PUTUS.into()) }
// Baris "sidik  nama" atau "sidik *nama"
fn sidiknya<'a>(daftar: &'a str, nama: &str) -> Option<&'a str> { daftar.lines().find_map(|l| { let (s, n) = l.split_once(' ')?; (n.trim_start_matches([' ', '*']).trim_end() == nama && s.len() == 64).then_some(s) }) }
fn unduh(alamat: &str, sidik: &str, ke: &Path, kabar: &mut dyn FnMut(f64)) -> Result<(), String> {
    let mut r = agen().get(alamat).call().map_err(|_| PUTUS)?; let total = r.body().content_length().unwrap_or(0);
    let mut isi = r.body_mut().with_config().limit(1 << 30).reader(); let mut f = fs::File::create(ke).map_err(|e| e.to_string())?;
    let (mut h, mut n, mut persen, mut wadah) = (Sha256::new(), 0u64, 0, vec![0u8; 1 << 18]);
    loop {
        let g = isi.read(&mut wadah).map_err(|_| PUTUS)?; if g == 0 { break }
        f.write_all(&wadah[..g]).map_err(|e| e.to_string())?; h.update(&wadah[..g]); n += g as u64;
        if total > 0 && n * 100 / total > persen { persen = n * 100 / total; kabar(persen as f64 / 100.0); }
    }
    f.sync_all().map_err(|e| e.to_string())?; drop(f);
    if h.finalize().iter().map(|v| format!("{v:02x}")).collect::<String>() != sidik { fs::remove_file(ke).ok(); return Err("Unduhannya tidak utuh, jadi dibuang. Coba lagi".into()) }
    Ok(())
}

// Kembali nomor versi barunya, atau null kalau yang ini sudah paling baru
#[tauri::command(async)]
pub fn cek_versi(app: AppHandle) -> Result<Option<String>, String> {
    let v = terbaru()?; let kini = app.package_info().version.clone();
    Ok((angka(&v) > Some((kini.major as u32, kini.minor as u32, kini.patch as u32))).then_some(v))
}
#[tauri::command(async)]
pub fn perbarui(app: AppHandle, kanal: Channel<f64>) -> Result<(), String> {
    let v = cek_versi(app.clone())?.ok_or("Sudah versi terbaru")?;
    #[cfg(windows)] {
        use std::os::windows::process::CommandExt; use tauri::Manager;
        let nama = "Rupafoto-Windows.exe"; let sidik = teks(&format!("{RILIS}/download/v{v}/SHA256.txt"))?; let sidik = sidiknya(&sidik, nama).ok_or("Daftar sidiknya tidak lengkap. Unduh manual dari halaman depan")?;
        let d = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("pembaruan"); let _ = fs::remove_dir_all(&d); fs::create_dir_all(&d).map_err(|e| e.to_string())?; let exe = d.join(nama);
        unduh(&format!("{RILIS}/download/v{v}/{nama}"), sidik, &exe, &mut |t| { kanal.send(t).ok(); })?;
        // Pemasangnya cuma menampilkan garis kemajuan, memasang di atas yang lama, lalu membuka aplikasinya lagi
        std::process::Command::new(exe).args(["/P", "/R", "/UPDATE"]).creation_flags(0x00000008).spawn().map_err(|e| e.to_string())?;
        app.exit(0);
    }
    #[cfg(not(windows))] { let _ = (kanal, v); tauri_plugin_opener::open_url(format!("{RILIS}/latest"), None::<&str>).map_err(|e| e.to_string())?; }
    Ok(())
}

#[cfg(test)]
mod uji {
    use super::*;
    #[test] fn nomor_versi() {
        assert!(angka("2.11.0") > angka("2.10.9")); assert!(angka(" 3.0.0\n") > angka("2.99.99")); for j in ["", "2.11", "v2.11.0", "2.11.0.1", "2.11.0/../x", "2.+1.0", "<html>"] { assert!(angka(j).is_none(), "{j}") }
    }
    #[test] fn sidik_dari_daftar() {
        let s = "a".repeat(64); let d = format!("{s}  Rupafoto-Windows.exe\r\n{} *Rupafoto-Mac.dmg\n", "b".repeat(64)); assert_eq!(sidiknya(&d, "Rupafoto-Windows.exe"), Some(s.as_str())); assert!(sidiknya(&d, "Rupafoto-Mac.dmg").is_some()); assert!(sidiknya(&d, "lain.exe").is_none()); assert!(sidiknya("pendek  Rupafoto-Windows.exe", "Rupafoto-Windows.exe").is_none());
    }
    // Jalur tombol Update yang sesungguhnya, terhadap rilis yang sedang terpasang: cargo test --lib unduh_sungguhan -- --ignored --nocapture
    #[test] #[ignore] fn unduh_sungguhan_rilis() {
        let v = terbaru().unwrap(); let d = teks(&format!("{RILIS}/download/v{v}/SHA256.txt")).unwrap(); let s = sidiknya(&d, "Rupafoto-Windows.exe").unwrap();
        let p = std::env::temp_dir().join(format!("rupafoto-rilis-{}.exe", std::process::id())); let (mut n, mulai) = (0, std::time::Instant::now());
        let h = unduh(&format!("{RILIS}/download/v{v}/Rupafoto-Windows.exe"), s, &p, &mut |_| n += 1); println!("v{v} {h:?} {n} kabar {:.0} detik", mulai.elapsed().as_secs_f64()); h.unwrap(); fs::remove_file(p).ok(); assert!(n > 50);
    }
    // Unduhan sungguhan (24 MB dari rilis orang lain yang sidiknya tetap): cargo test --lib unduh_sungguhan -- --ignored
    #[cfg(any(windows, target_os = "linux"))] // daftar mesinnya cuma ada di sini
    #[test] #[ignore] fn unduh_sungguhan() {
        let b = &crate::daftar::MESIN; let p = std::env::temp_dir().join(format!("rupafoto-baru-{}", std::process::id())); let mut akhir = 0.0;
        unduh(b.alamat, b.sidik, &p, &mut |t| akhir = t).unwrap(); assert_eq!(fs::metadata(&p).unwrap().len(), b.byte); assert_eq!(akhir, 1.0);
        assert!(unduh(b.alamat, &"0".repeat(64), &p, &mut |_| ()).is_err()); assert!(!p.exists());
    }
}

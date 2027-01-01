// Aplikasi Rupafoto: tampilannya dari jadi/, digambar komponen bawaan sistemnya. Di sini cuma yang tidak bisa dikerjakan halamannya: menyimpan langsung ke folder gambar.
// Halamannya tidak bisa ke internet (dipagari CSP). Satu-satunya yang mengunduh itu berat.rs, waktu orangnya memasang Menengah atau Max
#[cfg(any(windows, target_os = "linux"))] mod berat;
#[cfg(any(windows, target_os = "linux"))] mod daftar;
#[cfg(desktop)] mod baru;
use std::{fs, io::Write, path::{Path, PathBuf}};
use tauri::{AppHandle, Manager, ipc::{InvokeBody, Request}};

// Nama dari halaman tidak dipercaya: cuma huruf, angka, dan beberapa tanda, tanpa folder, dan cuma foto
fn rapikan(nama: &str) -> Option<(String, &'static str)> {
    let (awal, akhir) = nama.rsplit_once('.')?;
    let akhir = match akhir { "jpg" => "jpg", "png" => "png", _ => return None };
    let awal: String = awal.chars().filter(|c| c.is_alphanumeric() || matches!(c, '_' | '-' | ' ' | '(' | ')')).take(80).collect();
    let awal = awal.trim(); (!awal.is_empty()).then(|| (awal.to_string(), akhir))
}
// Namanya dikirim dengan encodeURIComponent, karena kepala permintaan cuma boleh berisi ASCII
fn urai(s: &str) -> String {
    let (b, mut o, mut i) = (s.as_bytes(), Vec::new(), 0);
    while i < b.len() { match (b[i], b.get(i + 1..i + 3).and_then(|h| std::str::from_utf8(h).ok()).and_then(|h| u8::from_str_radix(h, 16).ok())) { (b'%', Some(v)) => { o.push(v); i += 3 } (v, _) => { o.push(v); i += 1 } } }
    String::from_utf8_lossy(&o).into_owned()
}
// Foto lama tidak pernah ditimpa: namanya diberi nomor
fn tulis(folder: &Path, nama: &str, isi: &[u8]) -> Result<PathBuf, String> {
    let (awal, akhir) = rapikan(nama).ok_or("nama fotonya tidak dikenal")?;
    if !(isi.starts_with(&[0xff, 0xd8, 0xff]) || isi.starts_with(b"\x89PNG")) { return Err("isinya bukan foto".into()) }
    fs::create_dir_all(folder).map_err(|e| e.to_string())?;
    for n in 1..1000 {
        let p = folder.join(if n == 1 { format!("{awal}.{akhir}") } else { format!("{awal} ({n}).{akhir}") });
        match fs::OpenOptions::new().write(true).create_new(true).open(&p) {
            Ok(mut f) => return f.write_all(isi).and_then(|_| f.sync_all()).map(|_| p.clone()).map_err(|e| { let _ = fs::remove_file(&p); e.to_string() }),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("terlalu banyak foto bernama sama".into())
}
#[tauri::command(async)]
fn simpan(app: AppHandle, request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(isi) = request.body() else { return Err("isinya bukan foto".into()) };
    let nama = urai(request.headers().get("nama").and_then(|v| v.to_str().ok()).unwrap_or(""));
    #[cfg(target_os = "android")] let gambar = { let _ = &app; PathBuf::from("/storage/emulated/0/Pictures") };
    #[cfg(not(target_os = "android"))] let gambar = app.path().picture_dir().map_err(|e| e.to_string())?;
    tulis(&gambar.join("Rupafoto"), &nama, isi)?; Ok("Pictures/Rupafoto".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Jendelanya tidak pernah pindah ke halaman lain. Tautan nama pemotret (Flickr) dibuka di browser orangnya lewat opener, yang izinnya cuma untuk alamat itu
    let rumah = |u: &tauri::Url| u.scheme() == "tauri" || matches!(u.host_str(), Some("tauri.localhost"));
    let b = tauri::Builder::default().plugin(tauri_plugin_opener::init());
    #[cfg(any(windows, target_os = "linux"))] let b = b.manage(berat::Kerja::default()).invoke_handler(tauri::generate_handler![simpan, baru::cek_versi, baru::perbarui, berat::perangkat, berat::pasang, berat::lepas, berat::batal, berat::perjelas, berat::lukis]);
    #[cfg(target_os = "macos")] let b = b.invoke_handler(tauri::generate_handler![simpan, baru::cek_versi, baru::perbarui]);
    #[cfg(mobile)] let b = b.invoke_handler(tauri::generate_handler![simpan]);
    b.setup(move |app| {
        let isi = app.config().app.windows[0].clone();
        let w = tauri::WebviewWindowBuilder::from_config(app.handle(), &isi)?.on_navigation(rumah).build()?;
        // Layar laptop kecil (1366 x 768, atau yang skalanya 125%): jendelanya dipenuhkan, supaya bawahnya tidak keluar dari layar
        #[cfg(desktop)] if let Ok(Some(m)) = w.current_monitor() { let l = m.size().to_logical::<f64>(m.scale_factor()); if l.width < isi.width + 120.0 || l.height < isi.height + 120.0 { w.maximize().ok(); } }
        #[cfg(not(desktop))] let _ = w;
        Ok(())
    }).run(tauri::generate_context!()).expect("aplikasinya gagal dibuka");
}

#[cfg(test)]
mod uji {
    use super::*;
    #[test] fn nama_jahat() {
        for n in ["../../x.exe", "x.exe", "", ".jpg", "a", "x.jpg.exe"] { assert!(rapikan(n).is_none(), "{n}") }
        assert_eq!(rapikan("../../etc/pass.jpg").unwrap().0, "etcpass"); assert_eq!(rapikan("C:\\Win\\a.png").unwrap().0, "CWina"); assert_eq!(rapikan("Rupafoto_liburan 2.jpg").unwrap(), ("Rupafoto_liburan 2".into(), "jpg"));
    }
    #[test] fn nama_bukan_ascii() { assert_eq!(rapikan(&urai("Foto%20s%C3%A9%2F..%2Fa%.jpg")).unwrap().0, "Foto séa") }
    #[test] fn tidak_menimpa() {
        let d = std::env::temp_dir().join(format!("rupafoto-uji-{}", std::process::id())); let f = [0xff, 0xd8, 0xff, 1];
        let a = tulis(&d, "a.jpg", &f).unwrap(); let b = tulis(&d, "a.jpg", &f).unwrap(); assert_ne!(a, b); assert!(b.ends_with("a (2).jpg")); assert!(tulis(&d, "a.jpg", b"MZ").is_err()); fs::remove_dir_all(d).unwrap();
    }
}

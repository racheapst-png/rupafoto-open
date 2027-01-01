// Mesin berat, cuma di komputer: Kandinsky ImageSR 2.0 Flash untuk Perjelas (Menengah) dan FLUX.2 klein 4B untuk mengubah isi foto (Max), dua-duanya lewat sd-cli dari stable-diffusion.cpp.
// Internet cuma dipakai waktu orangnya memasang Menengah atau Max, dan cuma untuk berkas di DAFTAR. Yang sidiknya beda dibuang. Fotonya tidak pernah keluar dari komputer.
use crate::{daftar::{Berkas, MESIN, MENENGAH, MAX}, urai};
use sha2::{Digest, Sha256};
use std::{fs, io::{Read, Write}, path::{Path, PathBuf}, process::{Child, Command, Stdio}, sync::{Mutex, atomic::{AtomicBool, Ordering::SeqCst}}, time::{Duration, Instant}};
use tauri::{AppHandle, Manager, State, ipc::{Channel, InvokeBody, Request, Response}};

const GB: f64 = 1073741824.0;
// Diukur di kartu yang dibatasi 3,6 GB (Kandinsky 2,8 GB dan RAM 1,6 GB, FLUX 3,2 GB dan RAM 4,6 GB), ditambah ruang untuk sistem dan halamannya
const KARTU: f64 = 3.8; // kartu "4 GB" dibaca sedikit di bawah 4
const RAM_MENENGAH: f64 = 7.5; // laptop 8 GB terbaca sekitar 7,7
const RAM_MAX: f64 = 15.0;

#[derive(Default)]
pub struct Kerja { batal: AtomicBool, sibuk: Mutex<()>, anak: Mutex<Option<Child>> }

#[derive(serde::Serialize)]
pub struct Pilihan { boleh: bool, sebab: String, terpasang: bool, unduh: f64 }
#[derive(serde::Serialize)]
pub struct Perangkat { kartu: String, kartu_gb: f64, ram_gb: f64, sisa_gb: f64, menengah: Pilihan, max: Pilihan }

fn folder(app: &AppHandle) -> Result<PathBuf, String> { Ok(app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("mesin")) }
fn berkasnya(max: bool) -> impl Iterator<Item = &'static Berkas> { [&MESIN].into_iter().chain(MENENGAH).chain(MAX.iter().filter(move |_| max)) }
// Ukurannya dicocokkan tiap dibuka, sidiknya sudah dicocokkan waktu dipasang
fn ada(d: &Path, b: &Berkas) -> bool { fs::metadata(d.join(b.nama)).is_ok_and(|m| m.len() == b.byte) }
fn terpasang(d: &Path, max: bool) -> bool { berkasnya(max).all(|b| ada(d, b)) && sd(d).is_some() }
fn sd(d: &Path) -> Option<PathBuf> { let p = d.join("sd").join(if cfg!(windows) { "sd-cli.exe" } else { "sd-cli" }); p.is_file().then_some(p) }

// Kartu grafis sungguhan dengan memori terbesar. Yang menumpang RAM (Intel dan AMD bawaan laptop) tidak dihitung: pernah dicoba orang, lambatnya bermenit-menit
fn kartu() -> Option<(String, f64)> {
    use ash::vk;
    unsafe {
        let masuk = ash::Entry::load().ok()?; let app = vk::ApplicationInfo::default().api_version(vk::API_VERSION_1_1);
        let i = masuk.create_instance(&vk::InstanceCreateInfo::default().application_info(&app), None).ok()?;
        let hasil = i.enumerate_physical_devices().unwrap_or_default().into_iter().filter_map(|k| {
            let p = i.get_physical_device_properties(k); if p.device_type != vk::PhysicalDeviceType::DISCRETE_GPU { return None }
            let m = i.get_physical_device_memory_properties(k);
            let besar = m.memory_heaps[..m.memory_heap_count as usize].iter().filter(|h| h.flags.contains(vk::MemoryHeapFlags::DEVICE_LOCAL)).map(|h| h.size).max().unwrap_or(0);
            Some((p.device_name_as_c_str().ok()?.to_string_lossy().into_owned(), besar as f64 / GB))
        }).max_by(|a, b| a.1.total_cmp(&b.1));
        i.destroy_instance(None); hasil
    }
}
fn sisa(d: &Path) -> f64 { let mut p = d; while !p.exists() { match p.parent() { Some(x) => p = x, None => return 0.0 } } fs4::available_space(p).unwrap_or(0) as f64 / GB }

// Boleh atau tidaknya dari angka saja, supaya bisa diuji tanpa kartu
fn nilai(kartu: f64, ram: f64, perlu_ram: f64, sisa: f64, unduh: f64) -> Result<(), String> {
    if kartu < KARTU { return Err(if kartu > 0.0 { format!("Kartu grafisnya {kartu:.0} GB, perlu minimal 4 GB") } else { "Perlu kartu grafis sendiri, minimal 4 GB".into() }) }
    if ram < perlu_ram { return Err(format!("RAM-nya {:.0} GB, perlu minimal {:.0} GB", ram.ceil(), (perlu_ram * 1.04).ceil())) }
    // Zip mesinnya dibuka di samping berkasnya, jadi dilebihkan
    if unduh > 0.0 && sisa < unduh + 1.5 { return Err(format!("Sisa penyimpanannya {sisa:.0} GB, perlu {:.0} GB", (unduh + 1.5).ceil())) }
    Ok(())
}

#[tauri::command(async)]
pub fn perangkat(app: AppHandle) -> Result<Perangkat, String> {
    let d = folder(&app)?; let (nama, kg) = kartu().unwrap_or_default(); let mut s = sysinfo::System::new(); s.refresh_memory(); let (ram, sisa) = (s.total_memory() as f64 / GB, sisa(&d));
    let pilih = |max: bool, perlu: f64| { let unduh = berkasnya(max).filter(|b| !ada(&d, b)).map(|b| b.byte as f64).sum::<f64>() / GB; let n = nilai(kg, ram, perlu, sisa, unduh); Pilihan { boleh: n.is_ok(), sebab: n.err().unwrap_or_default(), terpasang: terpasang(&d, max), unduh } };
    Ok(Perangkat { menengah: pilih(false, RAM_MENENGAH), max: pilih(true, RAM_MAX), kartu: nama, kartu_gb: kg, ram_gb: ram, sisa_gb: sisa })
}

const HENTI: &str = "dibatalkan";
// Diunduh ke nama sementara dan bisa dilanjutkan. Baru diberi nama aslinya sesudah ukuran dan sidiknya cocok
fn ambil(d: &Path, b: &Berkas, k: &Kerja, lapor: &mut dyn FnMut(u64)) -> Result<(), String> {
    let (jadi, tunda) = (d.join(b.nama), d.join(format!("{}.unduh", b.nama))); let mut h = Sha256::new(); let mut n = 0u64; let mut wadah = vec![0u8; 1 << 20];
    if let Ok(mut f) = fs::File::open(&tunda) { loop { let g = f.read(&mut wadah).map_err(|e| e.to_string())?; if g == 0 { break } h.update(&wadah[..g]); n += g as u64 } }
    if n > b.byte { fs::remove_file(&tunda).ok(); (h, n) = (Sha256::new(), 0) }
    if n < b.byte {
        let agen: ureq::Agent = ureq::Agent::config_builder().https_only(true).timeout_connect(Some(Duration::from_secs(20))).timeout_recv_response(Some(Duration::from_secs(40))).build().into();
        let mut r = agen.get(b.alamat).header("Range", format!("bytes={n}-")).call().map_err(|_| "Unduhannya terputus. Cek internet, lalu coba lagi. Yang sudah masuk tidak hilang".to_string())?;
        if r.status() != 206 { (h, n) = (Sha256::new(), 0) } // servernya mengirim dari awal
        let mut f = fs::OpenOptions::new().create(true).write(true).append(n > 0).truncate(n == 0).open(&tunda).map_err(|e| e.to_string())?;
        let mut isi = r.body_mut().with_config().limit(b.byte + 1).reader();
        loop {
            if k.batal.load(SeqCst) { return Err(HENTI.into()) }
            let g = isi.read(&mut wadah).map_err(|_| "Unduhannya terputus. Cek internet, lalu coba lagi. Yang sudah masuk tidak hilang".to_string())?; if g == 0 { break }
            n += g as u64; if n > b.byte { break } f.write_all(&wadah[..g]).map_err(|e| e.to_string())?; h.update(&wadah[..g]); lapor(n);
        }
        f.sync_all().map_err(|e| e.to_string())?;
    }
    if n < b.byte { return Err("Unduhannya terputus. Cek internet, lalu coba lagi. Yang sudah masuk tidak hilang".into()) }
    if h.finalize().iter().map(|v| format!("{v:02x}")).collect::<String>() != b.sidik { fs::remove_file(&tunda).ok(); return Err("Berkasnya tidak sama dengan yang seharusnya, jadi dibuang. Coba pasang lagi".into()) }
    fs::rename(tunda, jadi).map_err(|e| e.to_string())
}
// Cuma berkas di dalam zipnya yang dibuka, tanpa folder: nama seperti ../../x tidak pernah keluar dari folder sd
fn buka_zip(z: &Path, ke: &Path) -> Result<(), String> {
    let _ = fs::remove_dir_all(ke); fs::create_dir_all(ke).map_err(|e| e.to_string())?; let mut a = zip::ZipArchive::new(fs::File::open(z).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    for i in 0..a.len() {
        let mut f = a.by_index(i).map_err(|e| e.to_string())?; if f.is_dir() { continue } let Some(nama) = f.enclosed_name().and_then(|n| n.file_name().map(|n| n.to_owned())) else { continue }; let p = ke.join(&nama);
        #[cfg(unix)] if f.is_symlink() { let mut s = String::new(); (&mut f).take(200).read_to_string(&mut s).map_err(|e| e.to_string())?; if !s.contains('/') { std::os::unix::fs::symlink(s, &p).ok(); } continue }
        let mut o = fs::File::create(&p).map_err(|e| e.to_string())?; std::io::copy(&mut f, &mut o).map_err(|e| e.to_string())?;
        #[cfg(unix)] { use std::os::unix::fs::PermissionsExt; fs::set_permissions(&p, fs::Permissions::from_mode(0o755)).ok(); }
    }
    Ok(())
}
#[tauri::command(async)]
pub fn pasang(app: AppHandle, kerja: State<'_, Kerja>, pilihan: String, kanal: Channel<f64>) -> Result<(), String> {
    let max = match pilihan.as_str() { "menengah" => false, "max" => true, _ => return Err("pilihannya tidak dikenal".into()) };
    let p = perangkat(app.clone())?; let p = if max { p.max } else { p.menengah }; if !p.boleh { return Err(p.sebab) }
    unduh(&folder(&app)?, &kerja, max, &mut |t| { kanal.send(t).ok(); })
}
fn unduh(d: &Path, kerja: &Kerja, max: bool, kabar: &mut dyn FnMut(f64)) -> Result<(), String> {
    let _sibuk = kerja.sibuk.try_lock().map_err(|_| "Masih ada yang dikerjakan")?; kerja.batal.store(false, SeqCst); fs::create_dir_all(d).map_err(|e| e.to_string())?;
    let total: u64 = berkasnya(max).map(|b| b.byte).sum(); let (mut lewat, mut tadi) = (0u64, Instant::now());
    for b in berkasnya(max) {
        if !ada(d, b) { ambil(d, b, kerja, &mut |n| if tadi.elapsed().as_millis() > 200 { tadi = Instant::now(); kabar((lewat + n) as f64 / total as f64); })?; }
        lewat += b.byte;
    }
    if sd(d).is_none() { buka_zip(&d.join(MESIN.nama), &d.join("sd"))? }
    fs::write(d.join("perjelas.dgl"), include_str!("../perjelas.dgl")).map_err(|e| e.to_string())?; kabar(1.0); Ok(())
}
#[tauri::command(async)]
pub fn lepas(app: AppHandle, kerja: State<'_, Kerja>) -> Result<(), String> { let _sibuk = kerja.sibuk.try_lock().map_err(|_| "Masih ada yang dikerjakan")?; let d = folder(&app)?; if d.exists() { fs::remove_dir_all(d).map_err(|e| e.to_string())? } Ok(()) }
#[tauri::command]
pub fn batal(kerja: State<'_, Kerja>) { kerja.batal.store(true, SeqCst); if let Some(a) = kerja.anak.lock().unwrap().as_mut() { a.kill().ok(); } }

// Fotonya ditaruh di folder sementara sendiri, yang selalu dihapus sesudahnya, berhasil atau tidak
struct Sementara(PathBuf);
impl Drop for Sementara { fn drop(&mut self) { fs::remove_dir_all(&self.0).ok(); } }
fn jalankan(d: &Path, kerja: &Kerja, foto: &[u8], max: bool, susun: impl FnOnce(&Path, &Path, &Path) -> Vec<String>) -> Result<Vec<u8>, String> {
    if !foto.starts_with(b"\x89PNG") { return Err("isinya bukan foto".into()) }
    let _sibuk = kerja.sibuk.try_lock().map_err(|_| "Masih ada yang dikerjakan")?; kerja.batal.store(false, SeqCst); if !terpasang(d, max) { return Err("Mesinnya belum dipasang".into()) }
    let s = Sementara(d.join("sementara")); let _ = fs::remove_dir_all(&s.0); fs::create_dir_all(&s.0).map_err(|e| e.to_string())?; let (masuk, keluar, log) = (s.0.join("masuk.png"), s.0.join("keluar.png"), s.0.join("log.txt")); fs::write(&masuk, foto).map_err(|e| e.to_string())?;
    let vram = kartu().map_or(4.0, |k| k.1); let f = fs::File::create(&log).map_err(|e| e.to_string())?; let mut c = Command::new(sd(d).ok_or("Mesinnya belum dipasang")?);
    c.current_dir(&s.0).args(susun(d, &masuk, &keluar)).args(["--offload-to-cpu", "--max-vram", &format!("{:.1}", (vram - 0.9).max(2.5))]).stdin(Stdio::null()).stdout(f.try_clone().map_err(|e| e.to_string())?).stderr(f);
    #[cfg(target_os = "linux")] c.env("LD_LIBRARY_PATH", d.join("sd"));
    #[cfg(windows)] { use std::os::windows::process::CommandExt; c.creation_flags(0x08000000 | 0x00004000); } // tanpa jendela hitam, dan mengalah ke program lain
    *kerja.anak.lock().unwrap() = Some(c.spawn().map_err(|e| e.to_string())?); let mulai = Instant::now();
    let baik = loop {
        std::thread::sleep(Duration::from_millis(120)); let mut a = kerja.anak.lock().unwrap(); let anak = a.as_mut().unwrap();
        if let Some(x) = anak.try_wait().map_err(|e| e.to_string())? { *a = None; break x.success() }
        if mulai.elapsed() > Duration::from_secs(1800) { anak.kill().ok(); anak.wait().ok(); *a = None; break false }
    };
    if kerja.batal.load(SeqCst) { return Err(HENTI.into()) }
    if !baik { eprintln!("{}", fs::read_to_string(&log).unwrap_or_default()); return Err("Mesinnya berhenti di tengah jalan. Tutup program lain yang berat, lalu coba lagi".into()) }
    fs::read(&keluar).map_err(|_| "Mesinnya tidak menghasilkan foto".into())
}
fn kepala(r: &Request<'_>, n: &str) -> String { urai(r.headers().get(n).and_then(|v| v.to_str().ok()).unwrap_or("")) }
fn angka(r: &Request<'_>, n: &str, a: u32, b: u32) -> Result<u32, String> { kepala(r, n).parse().ok().filter(|v| (a..=b).contains(v)).ok_or_else(|| format!("{n} tidak dikenal")) }
fn isinya<'a>(r: &'a Request<'_>) -> Result<&'a [u8], String> { match r.body() { InvokeBody::Raw(v) => Ok(v), _ => Err("isinya bukan foto".into()) } }

// skala 1, 2, atau 4. kreatif 0 (paling setia) sampai 8
#[tauri::command(async)]
pub fn perjelas(app: AppHandle, kerja: State<'_, Kerja>, request: Request<'_>) -> Result<Response, String> {
    let (skala, kreatif) = (angka(&request, "skala", 1, 4)?, angka(&request, "kreatif", 0, 8)?); if skala == 3 { return Err("skala tidak dikenal".into()) }
    jalankan(&folder(&app)?, &kerja, isinya(&request)?, false, susun_perjelas(skala, kreatif)).map(Response::new)
}
fn susun_perjelas(skala: u32, kreatif: u32) -> impl FnOnce(&Path, &Path, &Path) -> Vec<String> {
    move |d, masuk, keluar| {
        let mut a: Vec<String> = ["-M", "dgl", "--script"].map(String::from).into(); a.push(d.join("perjelas.dgl").display().to_string());
        for (k, v) in [("dit_path", d.join(MENENGAH[0].nama).display().to_string()), ("vae_path", d.join(MENENGAH[1].nama).display().to_string()), ("input_path", masuk.display().to_string()), ("output_path", keluar.display().to_string()), ("upscale_factor", skala.to_string()), ("creativity", kreatif.to_string())] { a.push("--dgl-arg".into()); a.push(format!("{k}={v}")) }
        a
    }
}
// kata: perintahnya dalam bahasa Inggris atau Indonesia. Dikirim sebagai satu argumen, tidak lewat shell
#[tauri::command(async)]
pub fn lukis(app: AppHandle, kerja: State<'_, Kerja>, request: Request<'_>) -> Result<Response, String> {
    let (w, h, benih) = (angka(&request, "lebar", 256, 1920)?, angka(&request, "tinggi", 256, 1920)?, angka(&request, "benih", 0, 1 << 30)?); let kata: String = kepala(&request, "kata").chars().filter(|c| !c.is_control()).take(1500).collect();
    if w % 16 != 0 || h % 16 != 0 || w * h > 1_100_000 || kata.trim().len() < 3 { return Err("permintaannya tidak dikenal".into()) }
    jalankan(&folder(&app)?, &kerja, isinya(&request)?, true, susun_lukis(kata, w, h, benih)).map(Response::new)
}
fn susun_lukis(kata: String, w: u32, h: u32, benih: u32) -> impl FnOnce(&Path, &Path, &Path) -> Vec<String> {
    move |d, masuk, keluar| {
        let j = |n: usize| d.join(MAX[n].nama).display().to_string();
        ["--diffusion-model", &j(0), "--llm", &j(1), "--vae", &j(2), "-r", &masuk.display().to_string(), "-p", &kata, "--cfg-scale", "1.0", "--sampling-method", "euler", "--steps", "4", "-W", &w.to_string(), "-H", &h.to_string(), "--diffusion-fa", "--vae-tiling", "-s", &benih.to_string(), "-o", &keluar.display().to_string()].map(String::from).into()
    }
}

#[cfg(test)]
mod uji {
    use super::*;
    #[test] fn pilihan_sesuai_perangkat() {
        assert!(nilai(0.0, 32.0, RAM_MENENGAH, 99.0, 2.3).unwrap_err().contains("kartu grafis sendiri")); assert!(nilai(2.0, 32.0, RAM_MENENGAH, 99.0, 2.3).unwrap_err().contains("2 GB"));
        assert!(nilai(3.99, 7.7, RAM_MENENGAH, 99.0, 2.3).is_ok()); assert!(nilai(8.0, 7.7, RAM_MAX, 99.0, 7.0).unwrap_err().contains("RAM-nya 8 GB, perlu minimal 16 GB"));
        assert!(nilai(8.0, 31.8, RAM_MAX, 5.0, 7.0).unwrap_err().contains("Sisa")); assert!(nilai(8.0, 31.8, RAM_MAX, 0.2, 0.0).is_ok()); // sudah terpasang: sisa penyimpanan tidak masalah
    }
    #[test] fn daftarnya_utuh() { for b in berkasnya(true) { assert!(b.alamat.starts_with("https://")); assert_eq!(b.sidik.len(), 64, "{}", b.nama); assert!(b.byte > 1000); assert!(!b.nama.contains(['/', '\\'])); assert!(!b.alamat.contains("/main/") && !b.alamat.contains("latest"), "{} harus menunjuk versi tetap", b.nama) } }
    // Mesin aslinya: diunduh, dicocokkan sidiknya, lalu dijalankan dengan perintah yang sama persis. Gigaan byte, jadi cuma dijalankan kalau diminta (alur/mesin.yml)
    // MESIN=<folder> FOTO=<png> UKURAN=<lebar>x<tinggi> VERSI=menengah|max cargo test --lib mesin_asli -- --ignored --nocapture
    #[test] #[ignore] fn mesin_asli() {
        let p = |n: &str| std::env::var(n).unwrap(); let (d, max, k) = (PathBuf::from(p("MESIN")), p("VERSI") == "max", Kerja::default()); let foto = fs::read(p("FOTO")).unwrap(); let (w, h) = p("UKURAN").split_once('x').map(|(a, b)| (a.parse().unwrap(), b.parse().unwrap())).unwrap();
        unduh(&d, &k, max, &mut |_| ()).unwrap(); assert!(terpasang(&d, max)); let mulai = Instant::now();
        let hasil = if max { jalankan(&d, &k, &foto, true, susun_lukis("Add a small red balloon tied to the ground on the left. Keep everything else exactly the same.".into(), w, h, 7)) } else { jalankan(&d, &k, &foto, false, susun_perjelas(2, 0)) }.unwrap();
        println!("jadi {} byte, {:.0} detik", hasil.len(), mulai.elapsed().as_secs_f64()); assert!(hasil.starts_with(b"\x89PNG")); fs::write(p("FOTO") + ".hasil.png", hasil).unwrap(); assert!(!d.join("sementara").exists());
    }
    // Zip mesinnya yang asli dibuka: ZIP=<berkas> cargo test --lib zip_asli -- --ignored --nocapture
    #[test] #[ignore] fn zip_asli() {
        let d = std::env::temp_dir().join(format!("rupafoto-asli-{}", std::process::id())); buka_zip(Path::new(&std::env::var("ZIP").unwrap()), &d.join("sd")).unwrap(); let p = sd(&d).unwrap();
        #[cfg(target_os = "linux")] { let h = Command::new(&p).arg("--help").env("LD_LIBRARY_PATH", d.join("sd")).output().unwrap(); println!("{}", String::from_utf8_lossy(&h.stderr)); assert!(h.stdout.len() + h.stderr.len() > 500); }
        assert!(p.exists()); fs::remove_dir_all(d).unwrap();
    }
    #[test] fn zip_nakal_tidak_keluar() {
        let d = std::env::temp_dir().join(format!("rupafoto-zip-{}", std::process::id())); fs::create_dir_all(&d).unwrap(); let z = d.join("a.zip");
        { let mut w = zip::ZipWriter::new(fs::File::create(&z).unwrap()); let o = zip::write::SimpleFileOptions::default(); w.start_file("../../nakal.txt", o).unwrap(); w.write_all(b"x").unwrap(); w.start_file("bin/sd-cli", o).unwrap(); w.write_all(b"x").unwrap(); w.finish().unwrap(); }
        buka_zip(&z, &d.join("sd")).unwrap(); assert!(d.join("sd/sd-cli").exists()); assert!(!d.join("nakal.txt").exists() && !d.parent().unwrap().join("nakal.txt").exists()); fs::remove_dir_all(d).unwrap();
    }
}

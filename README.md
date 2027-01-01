<div align="center">

<h1><picture><source media="(prefers-color-scheme: dark)" srcset="aplikasi/tombol/nama-gelap.png"><img src="aplikasi/tombol/nama-terang.png" width="360" alt="Rupafoto"></picture></h1>

**Aplikasi editor foto gratis.** Tanpa internet, tanpa daftar, tanpa watermark.<br>Fotonya diolah di perangkatmu sendiri.

<a href="https://github.com/racheapst-png/rupafoto-open/releases/latest/download/Rupafoto-Windows.exe"><img src="aplikasi/tombol/windows.svg" width="260" alt="Unduh untuk Windows"></a>
<a href="https://github.com/racheapst-png/rupafoto-open/releases/latest/download/Rupafoto-Mac.dmg"><img src="aplikasi/tombol/mac.svg" width="260" alt="Unduh untuk Mac"></a>
<a href="https://github.com/racheapst-png/rupafoto-open/releases/latest/download/Rupafoto-Linux.deb"><img src="aplikasi/tombol/linux.svg" width="260" alt="Unduh untuk Linux"></a>

Pakai HP? Langsung buka **[rupafoto.web.id](https://rupafoto.web.id)**, tidak perlu pasang apa-apa.

### Muncul layar biru di Windows?

Wajar, karena aplikasinya belum didaftarkan ke Microsoft. Cukup dua klik, dan cuma sekali:<br>
**More info**, lalu **Run anyway**.

<img src="aplikasi/tombol/layar-biru-1.png" width="360" alt="Langkah 1: klik More info"> <img src="aplikasi/tombol/layar-biru-2.png" width="360" alt="Langkah 2: klik Run anyway"><br>
<sub>Lanjutkan cuma kalau berkasnya kamu unduh dari halaman ini. Antivirus tidak perlu dimatikan. Gambar kedua ilustrasi.</sub>

<img src="aplikasi/tombol/tampilan.webp" alt="Tampilan Rupafoto: foto pendaki diedit lewat RupaMind"><br>
<sub>Ketik maunya, RupaMind yang mengerjakan. Foto: Patrick Bush, CC BY 2.0</sub>

</div>

## Cara pasang

Pencet tombol di atas, lalu buka berkas yang terunduh. Kalau muncul peringatan "penerbit tidak dikenal", itu wajar: aplikasinya belum didaftarkan ke Microsoft dan Apple (berbayar). Pilih perangkatmu di bawah untuk langkahnya. Jangan matikan antivirus atau pengaman laptopmu untuk memasang aplikasi apa pun, termasuk yang ini.

<details>
<summary><b>Windows</b> 10 atau 11</summary>

1. Klik dua kali `Rupafoto-Windows.exe`.
2. Kalau muncul layar biru **Windows protected your PC**, klik **More info**, lalu **Run anyway**.
3. Ikuti pemasangannya sampai selesai. Rupafoto ada di menu Start.

Tombol **Run anyway** tidak ada? Klik kanan berkasnya, **Properties**, centang **Unblock** di bawah, **OK**, lalu klik dua kali lagi.

Ditahan **Smart App Control** (Windows 11)? Pengaman itu menolak semua aplikasi yang belum terdaftar dan tidak punya pengecualian. Biarkan menyala dan pakai [versi web](https://rupafoto.web.id).
</details>

<details>
<summary><b>Mac</b> (macOS 13 ke atas, Intel dan Apple Silicon)</summary>

1. Buka `Rupafoto-Mac.dmg`, lalu geser Rupafoto ke folder **Applications**.
2. Buka Rupafoto. Kalau muncul pesan tidak bisa diperiksa, klik **Done** (jangan **Move to Trash**).
3. Buka **System Settings**, **Privacy & Security**, geser ke bawah sampai bagian **Security**.
4. Di sebelah tulisan Rupafoto, klik **Open Anyway**, masukkan kata sandi Mac-mu, lalu **Open Anyway** sekali lagi.

Tombolnya cuma muncul sekitar satu jam sesudah langkah 2. Kalau sudah hilang, ulangi langkah 2.
</details>

<details>
<summary><b>Linux</b> (64 bit)</summary>

**Ubuntu, Debian, Mint:** buka Terminal di folder unduhannya:

```
sudo apt install ./Rupafoto-Linux.deb
```

**Lainnya:** unduh [Rupafoto-Linux.AppImage](https://github.com/racheapst-png/rupafoto-open/releases/latest/download/Rupafoto-Linux.AppImage). Klik kanan, **Properties**, nyalakan **Executable as Program**, lalu klik dua kali. Atau lewat Terminal:

```
chmod +x Rupafoto-Linux.AppImage
./Rupafoto-Linux.AppImage
```

Muncul galat soal FUSE? Jalankan dengan `./Rupafoto-Linux.AppImage --appimage-extract-and-run`.

Menengah dan Max di Linux butuh sistem seumur Ubuntu 24.04 atau lebih baru.
</details>

<details>
<summary><b>Android</b></summary>

Aplikasi Android-nya masih dibuat. Sementara ini buka [rupafoto.web.id](https://rupafoto.web.id) di Chrome, fiturnya sama dengan versi Ringan.
</details>

## Ringan, Menengah, atau Max

Dipilih di dalam aplikasinya, lewat tombol di pojok atas halaman awal. Yang tidak kuat di perangkatmu tidak bisa dipilih, dan sebabnya ditulis.

| Versi | Tambahannya | Syarat | Unduhan tambahan |
| --- | --- | --- | --- |
| **Ringan** | Semua fitur di bawah | Laptop mana saja | Tidak ada |
| **Menengah** (masih percobaan) | Perjelas foto jauh lebih tajam | Kartu grafis sendiri 4 GB, RAM 8 GB | 2,3 GB |
| **Max** (masih percobaan) | Ditambah: RupaMind mengubah isi foto apa saja | Kartu grafis sendiri 4 GB, RAM 16 GB | sekitar 7 GB |

**Menengah dan Max masih percobaan:** belum dicoba di kartu grafis laptop sungguhan. Kalau gagal, versi Ringan tetap jalan seperti biasa. Berhasil atau tidak di laptopmu, kabari lewat tab **Issues**.

Unduhan tambahannya cuma sekali, sesudah itu tanpa internet. Menengah dan Max baru ada di Windows dan Linux.

## Yang bisa dilakukan

*Free offline photo editor. Filters, color matching, background removal, upscaling, and typed edits, all on-device.*

- **Filter** yang disesuaikan ulang di tiap foto, bukan angka yang ditempel
- **Tiru warna** dari foto lain, dan LUT (`.cube`, `.3dl`)
- **RupaMind**: ketik maunya ("senja hangat", "langitnya lebih biru", "tambahin kopi"), dikerjakan di perangkat
- Hapus latar, gabung foto, mask, kurva, color mixer, teks
- Perjelas foto, hapus bintik, jernihkan foto bawah air

## Merakit sendiri

Butuh Node 22 ke atas, Python 3, Rust, dan [syarat Tauri](https://v2.tauri.app/start/prerequisites/). Modelnya diunduh waktu merakit, ratusan MB. Aplikasi yang sudah jadi tidak butuh internet.

```
npm ci
npm run build
cd aplikasi && npx @tauri-apps/cli@2 build
```

## Bedanya dengan rupafoto.web.id

Aplikasinya tidak mengirim apa pun: tidak ada AI di server, kotak saran, atau pengumpulan data. Internet cuma dipakai kalau kamu memencet **Cek update**, atau memasang Menengah atau Max (mesinnya diunduh dari GitHub dan Hugging Face). Alamat dan sidik tiap berkasnya ada di `aplikasi/src/daftar.rs`.

## Isi folder

| Folder | Isi |
| --- | --- |
| `web/` | Halaman dan mesin warnanya (WebGL2) |
| `pintar/` | RupaMind: pembaca ketikan dan editornya |
| `boneka/` | Benda yang bisa ditambahkan ke foto |
| `rust/` | Mesin hitung (WebAssembly) |
| `aplikasi/` | Aplikasinya (Tauri, Rust) |
| `*.mjs`, `build.sh` | Pengubah model dan perakit |

## Lisensi

Kode: [AGPL-3.0](LICENSE). Boleh dipakai, diubah, dan disebarkan, asal versi ubahannya juga dibuka, termasuk kalau dipasang sebagai web. Foto dan model punya lisensinya sendiri, lihat [KREDIT.md](KREDIT.md). Nama dan logo Rupafoto tidak ikut dilisensikan.

// Semua yang boleh diunduh aplikasinya, satu-satunya tempat alamat internet ditulis. Alamatnya menunjuk versi tetap, dan isinya dicocokkan dengan sidiknya (SHA-256).
// Mengganti versi = ganti alamat, ukuran, dan sidiknya bersamaan
pub struct Berkas { pub nama: &'static str, pub alamat: &'static str, pub byte: u64, pub sidik: &'static str }

// stable-diffusion.cpp (MIT), rakitan Vulkan: satu berkas untuk kartu NVIDIA, AMD, dan Intel
#[cfg(windows)]
pub const MESIN: Berkas = Berkas { nama: "mesin-1352.zip", alamat: "https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1352-400a530/sd-master-400a530-bin-win-vulkan-x64.zip", byte: 23999917, sidik: "8deed846e8ca3d3aff009f64bbde37b23719b9484e8fd091382640bfecce694a" };
#[cfg(target_os = "linux")]
pub const MESIN: Berkas = Berkas { nama: "mesin-1352.zip", alamat: "https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1352-400a530/sd-master-400a530-bin-Linux-Ubuntu-24.04-x86_64-vulkan.zip", byte: 40653433, sidik: "62a5d3f3913ec80cda499c2d2bd52e6d2e49eff6aa021dfbb2a5aa2bb8193d61" };
// Kandinsky ImageSR 2.0 Flash (MIT) dan VAE FLUX.1 schnell (Apache 2.0)
pub const MENENGAH: &[Berkas] = &[
    Berkas { nama: "kandinsky-flash-int8.safetensors", alamat: "https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0-Flash-INT8-ConvRot/resolve/b20680de1a5f756a0fa0c4f25683c656460263e2/Kandinsky-ImageSR-2.0-Flash-INT8-ConvRot.safetensors", byte: 2077009336, sidik: "8f40eb1821cf3391f54a688fa955c701d06cd577b27ac5b191636b6bd85f38d9" },
    Berkas { nama: "vae-flux1.safetensors", alamat: "https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/6fc90a3b1b653e935a0d175e260736de25b84df5/split_files/vae/ae.safetensors", byte: 335304388, sidik: "afc8e28272cd15db3919bacdb6918ce9c1ed22e96cb12c4d5ed0fba823529e38" },
];
// FLUX.2 klein 4B, pembaca teksnya Qwen3 4B, dan VAE-nya (semuanya Apache 2.0)
pub const MAX: &[Berkas] = &[
    Berkas { nama: "flux2-klein-4b-q4.gguf", alamat: "https://huggingface.co/leejet/FLUX.2-klein-4B-GGUF/resolve/3b1f5a9dc3abb32238b053aeb3d823c30afdacbd/flux-2-klein-4b-Q4_0.gguf", byte: 2460378560, sidik: "d1023499ef3f2f82ff7c50e6778495195c1b6cc34835741778868428111f9ff4" },
    Berkas { nama: "qwen3-4b-q4.gguf", alamat: "https://huggingface.co/unsloth/Qwen3-4B-GGUF/resolve/22c9fc8a8c7700b76a1789366280a6a5a1ad1120/Qwen3-4B-Q4_K_M.gguf", byte: 2497281312, sidik: "f6f851777709861056efcdad3af01da38b31223a3ba26e61a4f8bf3a2195813a" },
    Berkas { nama: "vae-flux2.safetensors", alamat: "https://huggingface.co/Comfy-Org/flux2-klein-4B/resolve/5b3abca5c0dc1ecd4eaf3340868d09063fc1c965/split_files/vae/flux2-vae.safetensors", byte: 336211292, sidik: "868fe7b343cc8f3a19dbcfcafbc3d5f888802be3f89bd81b65b3621a066ce8f3" },
];

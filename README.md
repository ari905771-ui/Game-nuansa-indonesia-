# Desa Life to City 3D — Arsip Game Siap Update GitHub

[![Android APK Build](https://github.com/ari905771-ui/Game-nuansa-indonesia-/actions/workflows/android-apk.yml/badge.svg?branch=main&event=push)](https://github.com/ari905771-ui/Game-nuansa-indonesia-/actions/workflows/android-apk.yml)

Game open-world Indonesia 3D (Desa Sukamaju, Masjid Al-Ikhlas, Jembatan Desa, Kota Jakarta, Pantai & Laut 3D) berbasis **Three.js + Vite** yang dirancang agar **mudah di-update lewat GitHub** tanpa harus mengedit kode JavaScript.

## Struktur Folder Arsip

```text
public/
├── manifest.json            # Pengaturan pusat (karakter, map, kendaraan, NPC, kota, texture, audio, azan)
├── models/
│   ├── character/           # carter.glb atau carter.fbx
│   ├── maps/                # map.glb, map.fbx, atau map tambahan lain
│   ├── vehicles/            # truck/motor/mobil/polisi/perahu/helikopter (.glb/.fbx)
│   └── npc/                 # warga_desa/warga_kota/polisi/tentara (.glb/.fbx)
├── textures/                # Texture custom (.png/.jpg): jalan, tanah, air
└── audio/                   # Suara custom (.mp3/.wav/.ogg): azan, musik_loading, SFX
```

## Cara Update Aset di GitHub

1. **Ganti Karakter (`carter.glb` / `carter.fbx`)**
   - Upload ke `public/models/character/carter.glb` atau `carter.fbx` (format `.glb`, `.gltf`, `.fbx` semua didukung).
   - Game otomatis mendeteksi dan memuatnya, atau atur path di `public/manifest.json` bagian `"character"`.

2. **Tambah atau Ganti Map (`.glb` / `.fbx`)**
   - Upload file map ke `public/models/maps/` (misalnya `map.glb`, `map.fbx`, atau `jakarta_baru.glb`).
   - Daftarkan di array `"maps"` pada `public/manifest.json` (atur `"name"`, `"model"`, `"scale"`, `"spawn"`).
   - Pemain bisa langsung memilih/ganti map lewat dropdown **Ganti Map** di menu **Pause** atau **Muat Simpanan**.

3. **Akses & Model Kendaraan (Truk, Motor, Mobil, Taksi, Polisi, Perahu, Helikopter)**
   - Edit bagian `"vehicles"` di `public/manifest.json`:
     - `"enabled": true/false` untuk mengaktifkan/menyembunyikan kendaraan.
     - `"owned": true/false` untuk menentukan kendaraan milik sendiri atau kendaraan curian.
     - `"model": "./models/vehicles/motor.glb"` untuk mengganti model dengan `.glb`/`.fbx` custom.
     - `"x"`, `"z"`, `"rotY"` untuk memindahkan posisi spawn kendaraan.

4. **Akses Kota & Zona**
   - Edit bagian `"zones"` di `public/manifest.json` untuk mengubah nama zona atau koordinat **Masjid Al-Ikhlas** (sumber suara Azan).

5. **Akses & Model NPC (Warga Desa, Warga Kota, POLRI, TNI)**
   - Edit bagian `"npcs"` di `public/manifest.json`:
     - `"allowPolice": true/false` dan `"allowMilitary": true/false`.
     - `"models"` untuk mengganti model NPC dengan `.glb`/`.fbx`.
     - `"spawns"` untuk mengatur posisi awal NPC.

6. **Texture Custom**
   - Upload gambar `.png`/`.jpg` ke `public/textures/` lalu isi `"textures"` (`road`, `ground`, `water`) di `public/manifest.json`.

7. **Suara Custom & Azan Otomatis**
   - Jam game berjalan 24 jam (WIB) di HUD kiri atas dan **Azan otomatis berkumandang** pada jam:
     - **12:00** (Dzuhur)
     - **15:00** (Ashar)
     - **18:00** (Maghrib — langit otomatis berubah ke Senja)
     - **19:00** (Isya — langit otomatis berubah ke Malam)
   - Juga mengikuti jam perangkat asli & bisa dites langsung lewat tombol **Tes Suara Azan** di menu **Pause**.
   - Untuk memakai rekaman suara asli, upload `azan.mp3` atau `musik_loading.mp3` ke `public/audio/` dan isi bagian `"audio"` di `public/manifest.json`.

## Jalankan Secara Lokal

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
```

Semua file custom bersifat **opsional** — jika folder masih kosong, game tetap berjalan normal memakai dunia, kendaraan, NPC, texture, dan audio prosedural bawaan.


## Build APK Android

Repository ini menggunakan Capacitor untuk membungkus build Vite menjadi aplikasi Android.

### Build otomatis di GitHub Actions

1. Buka tab **Actions** dan jalankan workflow **Android APK Build** (atau push perubahan ke branch `main` / `build/**`).
2. Tunggu semua langkah selesai dengan status hijau.
3. Unduh `app-debug.apk` dari bagian **Artifacts** pada run workflow.
4. Untuk membuat GitHub Release otomatis, buat dan push tag versi dengan format `v*` (contoh `v1.0.0`). APK debug akan dilampirkan ke Release.

### Build lokal

Pastikan Node.js 22, Java 21, Android SDK, dan Android platform tools tersedia.

```bash
npm install
npm run build
npx cap add android   # hanya pertama kali
npx cap sync android
cd android
./gradlew assembleDebug
```

APK debug berada di `android/app/build/outputs/apk/debug/app-debug.apk`. Build otomatis memeriksa keberadaan `dist/index.html` dan file APK sebelum mengunggah artifact. APK debug bukan APK release bertanda tangan untuk distribusi Play Store.

# Desa Life to City 3D — Arsip Game Siap Update GitHub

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

## Update Desa & NPC (Anime 3D)

Update branch ini menambahkan:
- Tiga tipe rumah 3D desa: rumah Joglo, rumah panggung, dan rumah beton.
- Tiga blok sawah 3D dengan petak berundak, pematang, saluran irigasi, dan rumpun padi instanced.
- Jalan kampung, lampu jalan, dan kanal kecil.
- Distrik luar Jakarta 3D tambahan dengan boulevard, trotoar, gedung apartemen/kantor, dan deretan ruko.
- NPC procedural dengan rig tulang sederhana dan animasi idle/jalan/kejar yang berbeda; warga, petani, polisi, dan tentara memiliki pakaian serta aksesori berbeda.
- Collision footprint untuk rumah desa, bangunan toko, dan beberapa bangunan kota agar Carter/NPC tidak menembus objek tersebut.

### Model Carter milik pemain
Model Carter yang memiliki rig humanoid dapat dipasang sebagai:
`public/models/character/carter.glb`

Nama tulang humanoid seperti Hips, Spine, Head, LeftArm/RightArm, dan kaki dapat digunakan oleh procedural animation rig. Jika model belum ada di folder tersebut, game tetap memakai karakter fallback. File model yang diunggah di percakapan belum disalin ke repository; upload file GLB ke lokasi di atas agar ikut terbawa saat deploy.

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

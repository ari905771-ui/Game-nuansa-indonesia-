# Folder Audio & Suara (`public/audio/`)

Taruh file audio (`.mp3`, `.wav`, `.ogg`) di folder ini, misalnya:
- `azan.mp3` (suara azan asli — otomatis diputar jam 12, 15, 18, 19)
- `musik_loading.mp3` (lagu layar loading & menu utama)
- `tembak.mp3` (efek tembakan)
- `slash.mp3` (efek pisau)
- `pintu_mobil.mp3` (efek buka/tutup pintu kendaraan)

Lalu isi bagian `"audio"` di `public/manifest.json`:
```json
"audio": {
  "azan": "./audio/azan.mp3",
  "loadingMusic": "./audio/musik_loading.mp3",
  "gunshot": "./audio/tembak.mp3",
  "slash": "./audio/slash.mp3",
  "vehicleDoor": "./audio/pintu_mobil.mp3"
}
```
Jika dikosongkan (`""`), game otomatis memakai synthesizer Web Audio bawaan.

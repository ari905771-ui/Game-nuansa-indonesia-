# Folder Map (`public/models/maps/`)

Taruh file map (`.glb`, `.gltf`, atau `.fbx`) di folder ini, misalnya:
- `map.glb` atau `map.fbx` (otomatis terdeteksi)
- `kota_baru.glb` atau `desa_baru.fbx` (tambahkan ke array `"maps"` di `public/manifest.json`)

Contoh menambah map baru di `public/manifest.json`:
```json
{
  "id": "kota_baru",
  "name": "Kota Baru (GLB)",
  "type": "file",
  "model": "./models/maps/kota_baru.glb",
  "targetSize": 420,
  "scale": 1.0,
  "spawn": { "x": 0, "z": 0, "rotY": 3.14 }
}
```
Pemain bisa langsung mengganti map dari menu **Pause** atau **Muat Simpanan**.

# Folder Kendaraan (`public/models/vehicles/`)

Taruh file kendaraan custom (`.glb`, `.gltf`, atau `.fbx`) di folder ini:
- `truck.glb` / `truck.fbx`
- `motor.glb` / `motor.fbx`
- `mobil.glb` / `mobil.fbx`
- `polisi.glb` / `polisi.fbx`
- `perahu.glb` / `perahu.fbx`
- `helikopter.glb` / `helikopter.fbx`

Lalu isi field `"model"` pada kendaraan yang diinginkan di `public/manifest.json`, contoh:
```json
"model": "./models/vehicles/motor.glb"
```
Anda juga bisa mengubah `"enabled": false`, `"owned": true/false`, `"x"`, `"z"`, dan `"rotY"` untuk mengatur akses kendaraan.

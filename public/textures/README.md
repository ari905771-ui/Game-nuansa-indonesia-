# Folder Texture (`public/textures/`)

Taruh file texture (`.png`, `.jpg`, `.jpeg`, `.webp`) di folder ini, misalnya:
- `jalan.jpg` / `jalan.png`
- `tanah.jpg` / `tanah.png`
- `air.png` / `air.jpg`

Lalu isi bagian `"textures"` di `public/manifest.json`:
```json
"textures": {
  "road": "./textures/jalan.jpg",
  "ground": "./textures/tanah.jpg",
  "water": "./textures/air.png"
}
```
Jika dikosongkan (`""`), game memakai texture prosedural bawaan tanpa error.

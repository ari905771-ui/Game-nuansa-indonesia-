# Folder NPC (`public/models/npc/`)

Taruh model NPC custom (`.glb`, `.gltf`, atau `.fbx`) di folder ini:
- `warga_desa.glb` / `.fbx`
- `warga_kota.glb` / `.fbx`
- `polisi.glb` / `.fbx`
- `tentara.glb` / `.fbx`

Lalu isi bagian `"npcs.models"` di `public/manifest.json`, contoh:
```json
"models": {
  "villager": "./models/npc/warga_desa.glb",
  "citizen": "./models/npc/warga_kota.glb",
  "police": "./models/npc/polisi.glb",
  "military": "./models/npc/tentara.glb"
}
```
Atur juga `"allowPolice"`, `"allowMilitary"`, `"peacefulStart"`, dan titik spawn NPC di bagian `"npcs"`.

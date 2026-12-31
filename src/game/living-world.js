// Living-world gameplay layer: civilian schedules, local economy, factions, garage and radio.
export function createLivingWorldSystems({
  player, npcs, vehicles, audio, toast,
  getMoney, setMoney, getHealth, setHealth, updateHud,
  getWeatherIndex, setWeatherIndex, applyWeather,
}) {
  let weatherTimer = 0;
  let wageTimer = 0;
  let routineTimer = 0;
  let radioOn = false;
  let station = 0;
  let factionRep = { warga: 0, polri: 0 };
  let garageNotice = 0;
  const stations = ["Radio Nusantara", "Radio Kota", "Radio Desa"];

  const panel = document.createElement("div");
  panel.id = "living-world-panel";
  panel.style.cssText = "position:fixed;right:12px;top:145px;z-index:18;display:flex;flex-direction:column;gap:7px;pointer-events:auto;max-width:155px";
  const makeButton = (label, handler, color) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.style.cssText = "padding:9px 11px;border:1px solid rgba(255,255,255,.35);border-radius:8px;background:rgba(8,16,27,.82);color:#fff;font:800 11px system-ui;box-shadow:0 3px 12px #0008;text-align:left";
    if (color) b.style.borderLeft = "3px solid " + color;
    b.addEventListener("click", handler);
    panel.appendChild(b);
    return b;
  };

  const radioButton = makeButton("♫ Radio: OFF", () => {
    radioOn = !radioOn;
    if (radioOn) audio.startLoadingMusic();
    else audio.stopLoadingMusic(0.25);
    radioButton.textContent = radioOn ? "♫ " + stations[station] : "♫ Radio: OFF";
    toast(radioOn ? stations[station] + " menyala" : "Radio dimatikan");
  }, "#38bdf8");
  makeButton("Ganti stasiun", () => {
    station = (station + 1) % stations.length;
    if (radioOn) audio.startLoadingMusic();
    radioButton.textContent = radioOn ? "♫ " + stations[station] : "♫ " + stations[station] + " (OFF)";
    toast("Stasiun: " + stations[station]);
  }, "#38bdf8");

  const garageButton = makeButton("GARASI: cari kendaraan", () => {
    const nearby = vehicles
      .filter(v => v && v.group && v.type !== "boat" && v.type !== "helicopter")
      .map(v => ({ v, d: v.group.position.distanceTo(player.position) }))
      .filter(x => x.d < 18)
      .sort((a, b) => a.d - b.d)[0];
    if (!nearby) {
      toast("Dekati mobil atau motor untuk membuka garasi");
      return;
    }
    const cost = 150;
    if (getMoney() < cost) {
      toast("Uang kurang. Modifikasi membutuhkan $" + cost);
      return;
    }
    setMoney(getMoney() - cost);
    const root = nearby.v.group;
    root.scale.multiplyScalar(1.035);
    root.traverse(obj => {
      if (!obj.isMesh || !obj.material || !obj.material.color) return;
      obj.material = obj.material.clone();
      obj.material.color.lerp({ r: 0.08, g: 0.68, b: 0.92 }, 0.16);
      if (obj.material.emissive) obj.material.emissive.setRGB(0.015, 0.06, 0.09);
    });
    factionRep.warga += 1;
    updateHud();
    toast("Modifikasi selesai: body kit + cat biru • -$150");
  }, "#f59e0b");

  makeButton("Warung: beli makan $25", () => {
    if (getMoney() < 25) return toast("Uang tidak cukup untuk makan");
    setMoney(getMoney() - 25);
    setHealth(Math.min(100, getHealth() + 20));
    updateHud();
    toast("Makan di warung: HP +20 • -$25");
  }, "#22c55e");

  makeButton("Interaksi warga", () => {
    const nearby = npcs.find(n => n.visible && n.userData && ["villager", "citizen"].includes(n.userData.role) && n.position.distanceTo(player.position) < 9);
    if (!nearby) return toast("Dekati warga untuk berbicara");
    factionRep.warga += 1;
    setMoney(getMoney() + 10);
    updateHud();
    toast("Warga memberi pekerjaan kecil: +$10 • Reputasi warga naik");
  }, "#a78bfa");

  document.body.appendChild(panel);

  function tick(dt, gameMinutes, wanted) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    weatherTimer += dt;
    wageTimer += dt;
    routineTimer += dt;

    // Slowly cycle weather presets while retaining the existing day/night clock.
    if (weatherTimer >= 210) {
      weatherTimer = 0;
      const next = (getWeatherIndex() + 1) % 3;
      setWeatherIndex(next);
      applyWeather(next);
      toast("Cuaca berubah secara dinamis");
    }

    // Civilian schedules: morning commute, daytime activity, evening return home.
    if (routineTimer >= 1.2) {
      routineTimer = 0;
      const hour = Math.floor(gameMinutes / 60) % 24;
      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        if (!npc.visible || !npc.userData || !["villager", "citizen"].includes(npc.userData.role)) continue;
        const home = npc.userData.home;
        const phase = npc.userData.phase || i;
        const busy = hour >= 7 && hour < 17;
        const radius = busy ? 5.5 : 1.6;
        const targetX = home.x + Math.sin(phase + gameMinutes * 0.004) * radius;
        const targetZ = home.z + Math.cos(phase * 1.7 + gameMinutes * 0.003) * radius;
        npc.position.x += (targetX - npc.position.x) * 0.035;
        npc.position.z += (targetZ - npc.position.z) * 0.035;
      }
    }

    // Small local work income, paid every two minutes of real play.
    if (wageTimer >= 120) {
      wageTimer = 0;
      if (wanted === 0) {
        setMoney(getMoney() + 20);
        updateHud();
        toast("Hasil kegiatan warga: +$20");
      }
    }

    garageNotice = Math.max(0, garageNotice - dt);
  }

  function dispose() {
    if (radioOn) audio.stopLoadingMusic(0.2);
    panel.remove();
  }

  return { tick, dispose, getFactionReputation: () => ({ ...factionRep }) };
}

// Procedural Web Audio sound engine (zero external audio files, zero 404s)
export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let enabled = true;
  let initialized = false;

  // Looping ambient/engine nodes
  let windGain = null;
  let cityGain = null;
  let oceanGain = null;
  let engineOsc = null;
  let engineGain = null;
  let heliGain = null;
  let heliLfo = null;
  let sirenOsc = null;
  let sirenGain = null;

  let birdTimer = 0;
  let hornTimer = 0;

  // Optional custom audio files from GitHub archive (public/audio/ via manifest.json)
  const customUrls = { azan: "", loadingMusic: "", gunshot: "", slash: "", vehicleDoor: "" };
  const customEls = { azan: null, loadingMusic: null };
  const customSfxPools = { gunshot: null, slash: null, vehicleDoor: null };

  function loadCustomAudioOverrides(cfg = {}) {
    if (!cfg || typeof cfg !== "object") return;
    for (const key of Object.keys(customUrls)) {
      const url = typeof cfg[key] === "string" ? cfg[key].trim() : "";
      customUrls[key] = url;
      if (!url) continue;
      if (key === "azan" || key === "loadingMusic") {
        const el = new Audio(url);
        el.preload = "auto";
        el.loop = key === "loadingMusic";
        el.volume = key === "loadingMusic" ? 0.45 : 0.85;
        el.addEventListener("ended", () => {
          if (key === "azan") azanPlaying = false;
        });
        el.addEventListener("error", () => {
          customEls[key] = null;
          customUrls[key] = "";
        });
        customEls[key] = el;
      } else {
        const sfx = new Audio(url);
        sfx.preload = "auto";
        sfx.addEventListener("error", () => {
          customSfxPools[key] = null;
          customUrls[key] = "";
        });
        customSfxPools[key] = sfx;
      }
    }
  }

  function playCustomSfx(key, volume = 0.7) {
    const base = customSfxPools[key];
    if (!base || !enabled) return false;
    try {
      const clone = base.cloneNode();
      clone.volume = Math.max(0, Math.min(1, volume));
      clone.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  function makeNoiseBuffer(ac) {
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function init() {
    if (initialized) {
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.55 : 0;
    master.connect(ctx.destination);
    noiseBuffer = makeNoiseBuffer(ctx);

    // 1. Rural breeze / wind loop
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.7;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    windSrc.connect(windFilter).connect(windGain).connect(master);
    windSrc.start();

    // 2. Jakarta city hum / distant traffic
    const citySrc = ctx.createBufferSource();
    citySrc.buffer = noiseBuffer;
    citySrc.loop = true;
    const cityFilter = ctx.createBiquadFilter();
    cityFilter.type = "lowpass";
    cityFilter.frequency.value = 210;
    cityGain = ctx.createGain();
    cityGain.gain.value = 0.0;
    citySrc.connect(cityFilter).connect(cityGain).connect(master);
    citySrc.start();

    // 3. Ocean surf / waves loop
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = noiseBuffer;
    oceanSrc.loop = true;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = "lowpass";
    oceanFilter.frequency.value = 480;
    oceanGain = ctx.createGain();
    oceanGain.gain.value = 0.0;
    const waveLfo = ctx.createOscillator();
    waveLfo.frequency.value = 0.16;
    const waveMod = ctx.createGain();
    waveMod.gain.value = 180;
    waveLfo.connect(waveMod).connect(oceanFilter.frequency);
    waveLfo.start();
    oceanSrc.connect(oceanFilter).connect(oceanGain).connect(master);
    oceanSrc.start();

    // 4. Vehicle engine hum (pitch scales dynamically with speed)
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 60;
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = "lowpass";
    engFilter.frequency.value = 220;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engFilter).connect(engineGain).connect(master);
    engineOsc.start();

    // 5. Helicopter rotor chop
    const heliSrc = ctx.createBufferSource();
    heliSrc.buffer = noiseBuffer;
    heliSrc.loop = true;
    const heliFilter = ctx.createBiquadFilter();
    heliFilter.type = "lowpass";
    heliFilter.frequency.value = 180;
    heliGain = ctx.createGain();
    heliGain.gain.value = 0;
    const heliChop = ctx.createGain();
    heliChop.gain.value = 0.6;
    heliLfo = ctx.createOscillator();
    heliLfo.frequency.value = 13.5;
    const heliDepth = ctx.createGain();
    heliDepth.gain.value = 0.45;
    heliLfo.connect(heliDepth).connect(heliChop.gain);
    heliLfo.start();
    heliSrc.connect(heliFilter).connect(heliChop).connect(heliGain).connect(master);
    heliSrc.start();

    // 6. Police siren (active only when wanted > 0)
    sirenOsc = ctx.createOscillator();
    sirenOsc.type = "triangle";
    sirenOsc.frequency.value = 650;
    sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    sirenOsc.connect(sirenGain).connect(master);
    sirenOsc.start();

    initialized = true;
  }

  // Procedural classic open-world loading theme (slow west-coast groove, zero external files)
  let musicTimer = null;
  let musicBus = null;
  let musicPlaying = false;
  let musicStep = 0;

  function ensureMusicBus() {
    if (!ctx || !master) return null;
    if (!musicBus) {
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.0;
      musicBus.connect(master);
    }
    return musicBus;
  }

  function triggerMusicStep() {
    if (!ctx || !musicPlaying || !enabled) return;
    const bus = ensureMusicBus();
    if (!bus) return;
    const now = ctx.currentTime;
    const step = musicStep % 16;
    const bar = Math.floor(musicStep / 16) % 4;
    musicStep++;

    // Warm deep funky bassline (E minor / C / D / B minor feel)
    const bassRoots = [82.41, 65.41, 73.42, 61.74]; // E2, C2, D2, B1
    const root = bassRoots[bar];
    if (step === 0 || step === 6 || step === 10 || step === 14) {
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = "sawtooth";
      const freq = step === 10 ? root * 1.5 : step === 14 ? root * 1.189 : root;
      o.frequency.setValueAtTime(freq, now);
      f.type = "lowpass";
      f.frequency.setValueAtTime(420, now);
      f.frequency.exponentialRampToValueAtTime(160, now + 0.34);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      o.connect(f).connect(g).connect(bus);
      o.start(now);
      o.stop(now + 0.44);
    }

    // Lush atmospheric electric piano chord swell on downbeat
    if (step === 0) {
      const chordMap = [
        [329.63, 392.0, 493.88],
        [261.63, 329.63, 392.0],
        [293.66, 369.99, 440.0],
        [246.94, 293.66, 369.99],
      ];
      chordMap[bar].forEach((freq) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "triangle";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.055, now + 0.16);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
        o.connect(g).connect(bus);
        o.start(now);
        o.stop(now + 1.9);
      });
    }

    // High melodic whistling lead
    const leadPattern = [
      { 0: 659.25, 4: 783.99, 8: 659.25, 12: 587.33 },
      { 0: 523.25, 6: 659.25, 10: 783.99 },
      { 0: 587.33, 4: 659.25, 8: 739.99, 12: 659.25 },
      { 0: 493.88, 6: 587.33, 12: 659.25 },
    ];
    const leadHz = leadPattern[bar][step];
    if (leadHz) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(leadHz, now);
      o.frequency.linearRampToValueAtTime(leadHz * 1.008, now + 0.18);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.058, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      o.connect(g).connect(bus);
      o.start(now);
      o.stop(now + 0.5);
    }

    // Soft punchy kick drum
    if (step === 0 || step === 8 || (bar % 2 === 1 && step === 10)) {
      const k = ctx.createOscillator();
      const kg = ctx.createGain();
      k.type = "sine";
      k.frequency.setValueAtTime(125, now);
      k.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      kg.gain.setValueAtTime(0.32, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      k.connect(kg).connect(bus);
      k.start(now);
      k.stop(now + 0.18);
    }

    // Crisp hi-hat & clap snare on 4 / 12
    if (noiseBuffer && (step % 2 === 0)) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const isSnare = step === 4 || step === 12;
      f.type = isSnare ? "bandpass" : "highpass";
      f.frequency.value = isSnare ? 1450 : 6800;
      g.gain.setValueAtTime(isSnare ? 0.095 : 0.028, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isSnare ? 0.13 : 0.045));
      src.connect(f).connect(g).connect(bus);
      src.start(now);
      src.stop(now + (isSnare ? 0.15 : 0.06));
    }
  }

  function startLoadingMusic() {
    init();
    if (customEls.loadingMusic) {
      musicPlaying = true;
      customEls.loadingMusic.volume = enabled ? 0.45 : 0;
      customEls.loadingMusic.play().catch(() => {});
      return;
    }
    if (!ctx || musicPlaying) return;
    const bus = ensureMusicBus();
    if (!bus) return;
    musicPlaying = true;
    musicStep = 0;
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(enabled ? 0.62 : 0, ctx.currentTime, 0.25);
    triggerMusicStep();
    musicTimer = window.setInterval(triggerMusicStep, 162); // ~92 BPM relaxed classic groove
  }

  function stopLoadingMusic(fadeSeconds = 0.6) {
    musicPlaying = false;
    if (customEls.loadingMusic) {
      customEls.loadingMusic.pause();
      customEls.loadingMusic.currentTime = 0;
    }
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
    if (musicBus && ctx) {
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setTargetAtTime(0.0, ctx.currentTime, Math.max(0.08, fadeSeconds / 3));
    }
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (master && ctx) {
      master.gain.setTargetAtTime(enabled ? 0.55 : 0, ctx.currentTime, 0.06);
    }
    if (musicBus && ctx && musicPlaying) {
      musicBus.gain.setTargetAtTime(enabled ? 0.62 : 0, ctx.currentTime, 0.08);
    }
    if (customEls.loadingMusic) {
      customEls.loadingMusic.volume = enabled ? 0.45 : 0;
    }
    if (customEls.azan) {
      customEls.azan.volume = enabled ? customEls.azan.volume || 0.8 : 0;
      if (!enabled) customEls.azan.pause();
    }
  }

  function playBirdChirp() {
    if (!ctx || !enabled || !master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const base = 1800 + Math.random() * 1100;
    osc.type = "sine";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.2), now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.19);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function playDistantHorn() {
    if (!ctx || !enabled || !master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = Math.random() > 0.5 ? 360 : 420;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 720;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.02, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(f).connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  function playGunshot(type = "rifle") {
    if (playCustomSfx("gunshot", type === "pistol" ? 0.65 : 0.8)) return;
    if (!ctx || !enabled || !master || !noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = type === "pistol" ? 1350 : 920;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(type === "pistol" ? 0.28 : 0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (type === "pistol" ? 0.14 : 0.18));
    src.connect(filter).connect(g).connect(master);
    src.start(now);
    src.stop(now + 0.2);

    // Punchy low thump
    const kick = ctx.createOscillator();
    const kg = ctx.createGain();
    kick.type = "sine";
    kick.frequency.setValueAtTime(160, now);
    kick.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    kg.gain.setValueAtTime(0.32, now);
    kg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    kick.connect(kg).connect(master);
    kick.start(now);
    kick.stop(now + 0.1);
  }

  function playSlash() {
    if (playCustomSfx("slash", 0.65)) return;
    if (!ctx || !enabled || !master || !noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(2400, now + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(f).connect(g).connect(master);
    src.start(now);
    src.stop(now + 0.16);
  }

  function playVehicleDoor() {
    if (playCustomSfx("vehicleDoor", 0.7)) return;
    if (!ctx || !enabled || !master) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(140, now);
    o.frequency.exponentialRampToValueAtTime(55, now + 0.12);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    o.connect(g).connect(master);
    o.start(now);
    o.stop(now + 0.16);
  }

  function update({ dt, zone, vehicleType, vehicleSpeed, wanted, time }) {
    if (!initialized || !ctx || !enabled) return;
    const now = ctx.currentTime;

    const isDesa = zone === "desa" || zone === "jembatan";
    const isKota = zone === "kota";
    const isPantai = zone === "pantai" || zone === "laut";

    // Ambient soundscapes crossfade seamlessly as Carter crosses the bridge!
    windGain.gain.setTargetAtTime(isDesa ? 0.085 : 0.02, now, 0.35);
    cityGain.gain.setTargetAtTime(isKota ? 0.11 : 0.015, now, 0.35);
    oceanGain.gain.setTargetAtTime(isPantai ? 0.18 : 0.01, now, 0.35);

    if (isDesa) {
      birdTimer -= dt;
      if (birdTimer <= 0) {
        playBirdChirp();
        if (Math.random() > 0.5) setTimeout(playBirdChirp, 210);
        birdTimer = 2.6 + Math.random() * 4.4;
      }
    }
    if (isKota) {
      hornTimer -= dt;
      if (hornTimer <= 0) {
        playDistantHorn();
        hornTimer = 6.0 + Math.random() * 9.0;
      }
    }

    // Engine / Boat / Helicopter sound
    const absSpd = Math.abs(vehicleSpeed || 0);
    if (vehicleType === "helicopter") {
      engineGain.gain.setTargetAtTime(0.0, now, 0.12);
      heliGain.gain.setTargetAtTime(0.26, now, 0.15);
      heliLfo.frequency.setTargetAtTime(11.5 + Math.min(5, absSpd * 0.25), now, 0.1);
    } else if (vehicleType) {
      heliGain.gain.setTargetAtTime(0.0, now, 0.15);
      const baseHz =
        vehicleType === "motorcycle" ? 95 : vehicleType === "boat" ? 72 : vehicleType === "truck" ? 48 : 60;
      const targetFreq = baseHz + absSpd * (vehicleType === "motorcycle" ? 6.5 : 3.8);
      engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      engineGain.gain.setTargetAtTime(0.075 + Math.min(0.11, absSpd * 0.005), now, 0.1);
    } else {
      engineGain.gain.setTargetAtTime(0.0, now, 0.12);
      heliGain.gain.setTargetAtTime(0.0, now, 0.15);
    }

    // Police siren when wanted >= 1
    if (wanted > 0) {
      const wail = 640 + Math.sin(time * 5.2) * 230;
      sirenOsc.frequency.setTargetAtTime(wail, now, 0.05);
      sirenGain.gain.setTargetAtTime(0.032 + Math.min(0.04, wanted * 0.007), now, 0.2);
    } else {
      sirenGain.gain.setTargetAtTime(0, now, 0.25);
    }
  }

  // Reverent procedural Azan echo from Masjid Al-Ikhlas (Maqam Hijaz formant + loudspeaker reverb)
  let azanBus = null;
  let azanTimers = [];
  let azanPlaying = false;

  function ensureAzanBus() {
    if (!ctx || !master) return null;
    if (!azanBus) {
      azanBus = ctx.createGain();
      azanBus.gain.value = 0.0;

      // Gentle outdoor mosque loudspeaker echo / slapback delay
      const dry = ctx.createGain();
      dry.gain.value = 0.85;
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.34;
      const fb = ctx.createGain();
      fb.gain.value = 0.36;
      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = "lowpass";
      wetFilter.frequency.value = 1400;
      const wet = ctx.createGain();
      wet.gain.value = 0.42;

      azanBus.connect(dry).connect(master);
      azanBus.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(fb).connect(delay);
      wetFilter.connect(wet).connect(master);
    }
    return azanBus;
  }

  function scheduleAzanNote(startOffset, freq, dur, vowel = "a", vol = 0.14) {
    const id = window.setTimeout(() => {
      if (!ctx || !enabled || !azanPlaying) return;
      const bus = ensureAzanBus();
      if (!bus) return;
      const now = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const f1 = ctx.createBiquadFilter();
      const f2 = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.003, now);

      // Gentle expressive melisma slide on sustained notes
      if (dur > 0.9) {
        osc1.frequency.exponentialRampToValueAtTime(freq * 1.018, now + dur * 0.45);
        osc1.frequency.exponentialRampToValueAtTime(freq, now + dur * 0.85);
      }

      // Soft vocal vibrato
      vib.frequency.value = 5.2;
      vibGain.gain.value = freq * 0.011;
      vib.connect(vibGain);
      vibGain.connect(osc1.frequency);
      vibGain.connect(osc2.frequency);

      // Warm vocal formant filters ("ah" / "oh")
      f1.type = "bandpass";
      f1.frequency.value = vowel === "o" ? 520 : vowel === "u" ? 380 : 720;
      f1.Q.value = 3.2;

      f2.type = "bandpass";
      f2.frequency.value = vowel === "o" ? 980 : vowel === "u" ? 760 : 1240;
      f2.Q.value = 4.0;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + Math.min(0.18, dur * 0.25));
      g.gain.setValueAtTime(vol * 0.92, now + Math.max(0.2, dur - 0.28));
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.12);

      const mix = ctx.createGain();
      mix.gain.value = 0.5;
      osc1.connect(mix);
      osc2.connect(mix);
      mix.connect(f1).connect(g);
      mix.connect(f2).connect(g);
      g.connect(bus);

      osc1.start(now);
      osc2.start(now);
      vib.start(now);
      const stopT = now + dur + 0.18;
      osc1.stop(stopT);
      osc2.stop(stopT);
      vib.stop(stopT);
    }, Math.round(startOffset * 1000));
    azanTimers.push(id);
  }

  function stopAzan() {
    azanPlaying = false;
    if (customEls.azan) {
      customEls.azan.pause();
      customEls.azan.currentTime = 0;
    }
    for (const id of azanTimers) clearTimeout(id);
    azanTimers = [];
    if (azanBus && ctx) {
      azanBus.gain.cancelScheduledValues(ctx.currentTime);
      azanBus.gain.setTargetAtTime(0.0, ctx.currentTime, 0.25);
    }
  }

  function playAzan(volume = 0.9) {
    init();
    if (!enabled) return;
    stopAzan();
    if (customEls.azan) {
      azanPlaying = true;
      customEls.azan.volume = Math.max(0.15, Math.min(1.0, volume));
      customEls.azan.currentTime = 0;
      customEls.azan.play().catch(() => {
        azanPlaying = false;
      });
      return;
    }
    if (!ctx) return;
    const bus = ensureAzanBus();
    if (!bus) return;
    azanPlaying = true;
    bus.gain.setTargetAtTime(Math.max(0.12, Math.min(1.0, volume)), ctx.currentTime, 0.18);

    // Classic Maqam Hijaz contour (D4, Eb4, F#4, G4, A4, Bb4) — calm, echoing cadence
    const D4 = 293.66, Eb4 = 311.13, Fs4 = 369.99, G4 = 392.0, A4 = 440.0, Bb4 = 466.16, C4 = 261.63;
    const phrases = [
      // Allahu Akbar, Allahu Akbar (phrase 1)
      [0.0, G4, 0.55, "a"], [0.58, G4, 0.45, "a"], [1.05, A4, 0.85, "o"], [1.95, G4, 1.35, "a"],
      [3.65, Fs4, 0.5, "a"], [4.18, G4, 0.48, "a"], [4.68, A4, 0.95, "o"], [5.68, Fs4, 0.55, "a"], [6.28, D4, 1.45, "a"],
      // Ashhadu alla ilaha illallah
      [8.35, G4, 0.55, "a"], [8.92, A4, 0.55, "a"], [9.52, Bb4, 0.95, "a"], [10.52, A4, 0.72, "a"],
      [11.3, G4, 0.65, "a"], [12.0, Fs4, 0.7, "a"], [12.75, Eb4, 0.55, "a"], [13.35, D4, 1.5, "a"],
      // Hayya 'alas-salah
      [15.4, D4, 0.5, "a"], [15.95, Fs4, 0.55, "a"], [16.55, G4, 0.8, "a"], [17.42, A4, 1.05, "a"],
      [18.55, G4, 0.6, "a"], [19.2, Fs4, 1.35, "a"],
      // Closing cadence: La ilaha illallah
      [21.1, G4, 0.6, "a"], [21.75, Fs4, 0.65, "a"], [22.45, Eb4, 0.7, "a"], [23.22, D4, 0.85, "a"],
      [24.15, C4, 0.65, "o"], [24.85, D4, 2.2, "a"],
    ];

    for (const [t, f, d, v] of phrases) {
      scheduleAzanNote(t, f, d, v, 0.14);
    }
    const endId = window.setTimeout(() => stopAzan(), 28500);
    azanTimers.push(endId);
  }

  function setAzanDistanceGain(distToMosque) {
    if (!azanPlaying || !enabled) return;
    // Loudest near Masjid Al-Ikhlas, serene distant echo in Jakarta / Pantai
    const g = Math.max(0.28, Math.min(1.0, 1.0 - Math.max(0, distToMosque - 35) / 280));
    if (customEls.azan) {
      customEls.azan.volume = g;
      return;
    }
    if (!azanBus || !ctx) return;
    azanBus.gain.setTargetAtTime(g, ctx.currentTime, 0.25);
  }

  return {
    init,
    loadCustomAudioOverrides,
    setEnabled,
    isEnabled: () => enabled,
    startLoadingMusic,
    stopLoadingMusic,
    playAzan,
    stopAzan,
    setAzanDistanceGain,
    isAzanPlaying: () => azanPlaying,
    playGunshot,
    playSlash,
    playVehicleDoor,
    update,
  };
}

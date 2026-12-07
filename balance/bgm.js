// 진행자 화면 배경음악: 브라우저에서 직접 만드는 발랄한 루프 (외부 음원 없음)
window.BGM = (() => {
  let ctx = null, master = null, timer = null, playing = false;
  let step = 0, nextTime = 0;
  const BPM = 128, STEP = 60 / BPM / 4; // 16분음표 길이

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  // 코드 진행 C - G - Am - F (한 마디씩)
  const BASS = [36, 43, 45, 41];
  const ARP = [[60, 64, 67, 72], [59, 62, 67, 71], [57, 60, 64, 69], [57, 60, 65, 69]];
  const _ = null;
  const MEL = [
    [76, _, 79, _, 84, _, 79, _, 81, 79, 76, _, 74, _, 76, _],
    [74, _, 79, _, 83, _, 79, _, 81, _, 79, _, 74, _, 71, _],
    [72, _, 76, _, 81, _, 76, _, 79, 77, 76, _, 74, _, 72, _],
    [72, _, 77, _, 81, _, 84, _, 83, _, 81, _, 79, _, _, _],
  ];
  const MEL2 = [
    [84, _, 83, 84, _, 79, _, 76, 79, _, 81, _, 79, _, 76, _],
    [74, _, 76, 79, _, 74, _, 71, 74, _, 76, _, 74, _, _, _],
    [76, _, 77, 79, _, 76, _, 72, 76, _, 79, _, 81, _, 79, _],
    [77, _, 76, 74, _, 72, _, 74, 76, _, 74, _, 72, _, _, _],
  ];

  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; return s;
  }

  function tone(freq, t, dur, type, vol, attack = 0.005) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
  }
  function hat(t, vol = 0.12) {
    const s = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 0.05);
  }
  function clap(t) {
    const s = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8;
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 0.16);
  }

  function schedule(i, t) {
    const bar = Math.floor(i / 16) % 4, s = i % 16, phrase = Math.floor(i / 64) % 2;
    if (s % 4 === 0) kick(t);
    if (s === 4 || s === 12) clap(t);
    if (s % 2 === 1) hat(t); else hat(t, 0.05);
    if (s % 2 === 0) tone(midi(BASS[bar] + (s % 4 === 2 ? 12 : 0)), t, STEP * 1.8, 'triangle', 0.32);
    const arp = ARP[bar], idx = [0, 1, 2, 3, 2, 1][s % 6];
    tone(midi(arp[idx] + 12), t, STEP * 0.9, 'square', 0.035);
    const n = (phrase ? MEL2 : MEL)[bar][s];
    if (n) tone(midi(n), t, STEP * 1.9, 'square', 0.07, 0.01);
  }

  function tick() {
    while (nextTime < ctx.currentTime + 0.15) {
      schedule(step, nextTime);
      step++; nextTime += STEP;
    }
  }

  function ensure() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); master.gain.value = 0.5;
    master.connect(comp); comp.connect(ctx.destination);
  }

  return {
    get playing() { return playing; },
    start() {
      ensure(); ctx.resume();
      if (playing) return;
      playing = true; step = 0; nextTime = ctx.currentTime + 0.05;
      timer = setInterval(tick, 25);
    },
    stop() {
      playing = false; clearInterval(timer); timer = null;
    },
    // 결과 공개할 때 짧은 팡파레
    fanfare() {
      ensure(); ctx.resume();
      const t = ctx.currentTime + 0.02;
      [72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.09, 0.35, 'square', 0.12));
      tone(midi(88), t + 0.36, 0.7, 'square', 0.12);
    },
  };
})();

// audio.js — every sound in Sunset Street Cup, synthesized live with WebAudio.
// One clear job: small synthesized effects (kick, pass, whistle, crowd cheer).
// No audio files, no network: the game ships silent files and makes its own noise.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch (err) {
      return false;
    }
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }
  function kickSound(power) {
    tone(160, 0.12, 'sine', 0.5 * (power || 1), 55);
    noiseBurst(0.05, 0.15, 900);
  }
  function passSound() {
    tone(320, 0.07, 'triangle', 0.18, 520);
  }
  function whistleSound(times) {
    const count = times || 1;
    for (let i = 0; i < count; i++) {
      setTimeout(() => tone(2350, 0.28, 'square', 0.12), i * 340);
    }
  }
  function cheerSound() {
    noiseBurst(1.6, 0.5, 1400);
    noiseBurst(1.2, 0.35, 900);
    tone(523, 0.5, 'triangle', 0.08, 784);
  }
  function toggleMute() {
    muted = !muted;
    return muted;
  }
  function isMuted() {
    return muted;
  }
  return { ensure, kickSound, passSound, whistleSound, cheerSound, toggleMute, isMuted };
}

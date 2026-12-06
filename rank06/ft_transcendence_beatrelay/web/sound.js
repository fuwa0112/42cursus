// Original short percussion sounds. Audio starts after a user gesture.
let context;
export function unlock() {
  if (!context) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) context = new Audio();
  }
  if (context?.state === 'suspended') context.resume().catch(() => {});
}
export function tone(frequency, duration = 0.07, delay = 0, shape = 'triangle', gain = 0.09) {
  if (context?.state !== 'running') return;
  const at = context.currentTime + Math.max(0, delay);
  const osc = context.createOscillator(),
    amp = context.createGain();
  osc.type = shape;
  osc.frequency.setValueAtTime(frequency, at);
  osc.frequency.exponentialRampToValueAtTime(frequency * 0.7, at + duration);
  amp.gain.setValueAtTime(0.001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.001, at + duration);
  osc.connect(amp).connect(context.destination);
  osc.start(at);
  osc.stop(at + duration + 0.01);
}
export function beatSound(beat, delay) {
  tone(beat === 0 ? 155 : 650, beat === 0 ? 0.12 : 0.055, delay, beat === 0 ? 'sine' : 'triangle');
}

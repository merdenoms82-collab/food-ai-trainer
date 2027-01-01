const FREQUENCY = 880;
const LOUD = 0.5;
const SILENT = 0.0001;
const BEEPS = [0, 0.28, 0.56];
const BEEP_LENGTH = 0.22;

/** @type {AudioContext | undefined} */
let audio;

/** Browsers only allow sound after a tap, so call this from one. */
export function prepareSound() {
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch {
    // Without sound, the timer still shows on screen.
  }
}

function beep(start) {
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.frequency.value = FREQUENCY;
  volume.gain.setValueAtTime(SILENT, start);
  volume.gain.exponentialRampToValueAtTime(LOUD, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(SILENT, start + BEEP_LENGTH);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + BEEP_LENGTH + 0.02);
}

export function ring() {
  navigator.vibrate?.([300, 150, 300]);
  if (!audio) return;
  if (audio.state !== 'running') audio.resume();
  for (const delay of BEEPS) beep(audio.currentTime + delay);
}

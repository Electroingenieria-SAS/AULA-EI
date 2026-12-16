/* PACO: independent outdoor soundtrack. Load after game.js. */
(() => {
  'use strict';
  const TRACK = './assets/audio/campus-theme.mp3';
  const NORMAL = 0.35, DUCK = 0.10, FADE_MS = 650;
  let media, context, gain, unlocked = false, failed = false, pending = false;
  let hidden = false, volume = 0, last = performance.now();
  function setVolume(value) {
    volume = Math.max(0, Math.min(NORMAL, value));
    if (gain) gain.gain.value = volume;
    else if (media) media.volume = volume;
  }
  function init() {
    if (media) return;
    media = new Audio(TRACK);
    media.loop = true;
    media.preload = 'none';
    media.volume = 0;
    media.addEventListener('error', () => { failed = true; media.pause(); });
    // Gain also works on browsers where HTMLMediaElement.volume is read-only.
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        context = new AC();
        gain = context.createGain();
        gain.gain.value = 0;
        context.createMediaElementSource(media).connect(gain);
        gain.connect(context.destination);
        media.volume = 1;
      }
    } catch { gain = null; context = null; media.volume = 0; }
  }
  function target() {
    if (hidden || document.hidden || !ready || !soundOn || scene !== 'campus' || pauseDialog.open || transition) return 0;
    return dlg.open ? DUCK : NORMAL;
  }
  function play() {
    if (!unlocked || failed || pending || !media.paused) return;
    pending = true;
    Promise.resolve(media.play()).then(() => {
      pending = false;
      if (!target()) media.pause();
    }).catch(() => { pending = false; unlocked = false; });
  }
  function stopNow() {
    if (!media) return;
    setVolume(0);
    media.pause();
  }
  function gesture(event) {
    if (!event.isTrusted || failed) return;
    if (!media && !target()) return;
    init();
    unlocked = true;
    if (context && context.state !== 'running') context.resume().catch(() => {});
    if (target()) play();
  }
  function frame(now) {
    const elapsed = Math.min(100, Math.max(0, now - last));
    last = now;
    if (media && !failed) {
      const desired = target();
      if (!soundOn || hidden || document.hidden) stopNow();
      else {
        if (desired > 0) play();
        const step = NORMAL * elapsed / FADE_MS;
        setVolume(volume + Math.sign(desired - volume) * Math.min(Math.abs(desired - volume), step));
        if (desired === 0 && volume === 0 && !media.paused) media.pause();
      }
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('pointerdown', gesture, true);
  document.addEventListener('keydown', gesture, true);
  document.addEventListener('click', gesture, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopNow(); });
  window.addEventListener('pagehide', () => { hidden = true; stopNow(); });
  window.addEventListener('pageshow', () => { hidden = false; });
  requestAnimationFrame(frame);
})();

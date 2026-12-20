/**
 * Simulated Paytm Soundbox audio chime + voice announcement for Flash Offers.
 * Uses browser Web Audio API + SpeechSynthesis with safe fallbacks.
 */
export function playSoundboxAnnouncement(message: string): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const freqs = [587.33, 880.0]; // pleasant D5 -> A5 chime
      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        gain.gain.setValueAtTime(0.0001, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.38);
      });
    }
  } catch {
    // Ignore audio context restrictions silently
  }

  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(message);
      utter.lang = "en-IN";
      utter.rate = 1.02;
      utter.pitch = 1.05;
      setTimeout(() => {
        try {
          window.speechSynthesis.speak(utter);
        } catch {
          // Ignore speech restrictions silently
        }
      }, 280);
    }
  } catch {
    // Ignore speech synthesis errors silently
  }
}

// NES-style Audio Synthesizer using Web Audio API
export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmBuffer: AudioBuffer | null = null;
  private enabled: boolean = false;
  private isMusicPlaying: boolean = false;

  constructor() {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.15; // Global volume
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.4; // Music volume relative to master
      this.bgmGain.connect(this.masterGain);

    } catch (e) {
      console.warn("Web Audio API not supported");
    }
  }

  // Must be called after a user gesture
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = true;
  }

  // Generate a simple 8-bit loop buffer
  private async createBGMBuffer(): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    
    // 1.8 seconds loop (approx 133 BPM)
    const duration = 1.8; 
    const sampleRate = this.ctx.sampleRate;
    const offlineCtx = new OfflineAudioContext(1, sampleRate * duration, sampleRate);
    
    // Bass line sequence (C minor pentatonicish)
    // Notes: C2, C2, Eb2, F2, G2, F2, Eb2, Bb1
    const noteLen = duration / 8;
    const notes = [65.41, 65.41, 77.78, 87.31, 98.00, 87.31, 77.78, 58.27];
    
    notes.forEach((freq, i) => {
        const osc = offlineCtx.createOscillator();
        const gain = offlineCtx.createGain();
        
        osc.type = 'square'; // Classic NES bass
        osc.frequency.value = freq;
        
        // Envelope: Short pluck
        const t = i * noteLen;
        gain.gain.setValueAtTime(0.5, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + noteLen * 0.9);
        
        osc.connect(gain);
        gain.connect(offlineCtx.destination);
        osc.start(t);
        osc.stop(t + noteLen);
    });

    // Hi-hat / Percussion (Noise)
    for (let i = 0; i < 16; i++) {
        const t = i * (duration / 16);
        // Skip some beats for rhythm
        if (i % 4 === 2) continue; 

        const osc = offlineCtx.createOscillator();
        const gain = offlineCtx.createGain();
        
        // Use high frequency square as "noise" substitute or just noise buffer if we had one
        // Here we simulate noise with non-harmonic tones
        osc.type = 'sawtooth';
        osc.frequency.value = 8000; 

        gain.gain.setValueAtTime(0.05, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

        osc.connect(gain);
        gain.connect(offlineCtx.destination);
        osc.start(t);
        osc.stop(t + 0.05);
    }
    
    return await offlineCtx.startRendering();
  }

  async startMusic() {
    if (!this.enabled || !this.ctx || !this.bgmGain) return;
    
    if (this.isMusicPlaying) return;

    if (!this.bgmBuffer) {
        this.bgmBuffer = await this.createBGMBuffer();
    }

    if (this.bgmBuffer) {
        this.bgmSource = this.ctx.createBufferSource();
        this.bgmSource.buffer = this.bgmBuffer;
        this.bgmSource.loop = true;
        this.bgmSource.connect(this.bgmGain);
        this.bgmSource.start(0);
        this.isMusicPlaying = true;
    }
  }

  stopMusic() {
    if (this.bgmSource) {
        try {
            this.bgmSource.stop();
        } catch (e) {
            // ignore if already stopped
        }
        this.bgmSource = null;
    }
    this.isMusicPlaying = false;
  }
  
  pauseMusic() {
      if (this.bgmGain) {
          // Quick fade out
          const t = this.ctx!.currentTime;
          this.bgmGain.gain.setTargetAtTime(0, t, 0.1);
      }
  }

  resumeMusic() {
      if (this.bgmGain) {
          // Quick fade in
          const t = this.ctx!.currentTime;
          this.bgmGain.gain.setTargetAtTime(0.4, t, 0.1);
      }
  }

  playShoot() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.1);
    
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playBrickHit() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(100, t);
    osc.frequency.linearRampToValueAtTime(50, t + 0.05);

    gain.gain.setValueAtTime(0.5, t);
    gain.gain.linearRampToValueAtTime(0.01, t + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playSteelHit() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(800, t);
    
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playExplosion() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    
    const bufferSize = this.ctx.sampleRate * 0.3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1000;

    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(1, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
  }

  playStart() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63]; 
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const gain = this.ctx.createGain();
    
    notes.forEach((freq, i) => {
        osc.frequency.setValueAtTime(freq, t + i * 0.1);
    });
    
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.7);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.8);
  }

  playGameOver() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const gain = this.ctx.createGain();

    osc.frequency.setValueAtTime(300, t);
    osc.frequency.linearRampToValueAtTime(50, t + 1.5);

    gain.gain.setValueAtTime(0.5, t);
    gain.gain.linearRampToValueAtTime(0, t + 1.5);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.5);
  }
}

export const soundManager = new SoundManager();
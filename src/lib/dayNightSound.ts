"use client";

/**
 * Motor bioacústico ligero para la transición Día ↔ Noche de Pazionart.
 * Sintetiza con Web Audio API:
 * - Día: canto breve de pajaritos de montaña (trinos FM suaves + aire de bosque)
 * - Noche: ulular corto y cálido de búho nocturno (tono hueco con capa de aliento + eco de pinos)
 */

let sharedCtx: AudioContext | null = null;
let sharedReverb: ConvolverNode | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      sharedCtx = new Ctx();
    }
    if (sharedCtx.state === "suspended") {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function getForestReverb(ctx: AudioContext): ConvolverNode {
  if (sharedReverb && sharedReverb.context === ctx) return sharedReverb;
  const duration = 0.75;
  const length = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Decaimiento exponencial suave tipo bosque abierto
      const decay = Math.pow(1 - t, 3.2);
      data[i] = (Math.random() * 2 - 1) * decay * 0.45;
    }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  sharedReverb = convolver;
  return convolver;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

/**
 * Canto breve y dulce de pajaritos al amanecer (~1.1s)
 */
export function playMorningBirds(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + 0.02;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.17, now);
    master.connect(ctx.destination);

    // Reverb sutil de bosque
    const reverb = getForestReverb(ctx);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.28, now);
    reverb.connect(wetGain);
    wetGain.connect(master);

    const scheduleChirp = (
      startOffset: number,
      duration: number,
      points: Array<[number, number]>, // [ratio 0..1, freqHz]
      peakGain: number,
      panVal: number,
      vibratoHz = 28,
      vibratoDepth = 45
    ) => {
      const t0 = now + startOffset;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const env = ctx.createGain();
      const harmGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = "sine";
      harmonic.type = "sine";
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(3400, t0);
      filter.Q.setValueAtTime(0.9, t0);

      // Curva de frecuencia orgánica del trino
      osc.frequency.setValueAtTime(points[0][1], t0);
      harmonic.frequency.setValueAtTime(points[0][1] * 2, t0);
      for (let i = 1; i < points.length; i++) {
        const [ratio, freq] = points[i];
        osc.frequency.exponentialRampToValueAtTime(freq, t0 + duration * ratio);
        harmonic.frequency.exponentialRampToValueAtTime(
          freq * 2,
          t0 + duration * ratio
        );
      }

      // Vibrato sutil de ave
      lfo.frequency.setValueAtTime(vibratoHz, t0);
      lfoGain.gain.setValueAtTime(vibratoDepth, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      // Envolvente rápida y delicada
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.018, duration * 0.18));
      env.gain.exponentialRampToValueAtTime(peakGain * 0.65, t0 + duration * 0.62);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      harmGain.gain.setValueAtTime(0.12, t0);

      osc.connect(filter);
      harmonic.connect(harmGain);
      harmGain.connect(filter);
      filter.connect(env);

      if (typeof ctx.createStereoPanner === "function") {
        const pan = ctx.createStereoPanner();
        pan.pan.setValueAtTime(panVal, t0);
        env.connect(pan);
        pan.connect(master);
        pan.connect(reverb);
      } else {
        env.connect(master);
        env.connect(reverb);
      }

      osc.start(t0);
      harmonic.start(t0);
      lfo.start(t0);
      osc.stop(t0 + duration + 0.03);
      harmonic.stop(t0 + duration + 0.03);
      lfo.stop(t0 + duration + 0.03);
    };

    // Ave principal: "chui-chuiii" alegre de montaña
    scheduleChirp(
      0.03,
      0.13,
      [
        [0, 2750],
        [0.45, 3750],
        [1, 3150],
      ],
      0.55,
      -0.28,
      30,
      50
    );
    scheduleChirp(
      0.19,
      0.19,
      [
        [0, 3100],
        [0.32, 4250],
        [0.65, 3450],
        [0.88, 3980],
        [1, 3300],
      ],
      0.65,
      -0.2,
      34,
      65
    );
    // Ave lejana respondiendo con ternura al otro lado del bosque
    scheduleChirp(
      0.46,
      0.17,
      [
        [0, 2350],
        [0.42, 3100],
        [1, 2550],
      ],
      0.34,
      0.35,
      24,
      35
    );
    scheduleChirp(
      0.66,
      0.11,
      [
        [0, 2850],
        [0.5, 3450],
        [1, 2950],
      ],
      0.26,
      0.38,
      26,
      30
    );
  } catch {
    // Ignorar silenciosamente si el navegador restringe audio
  }
}

/**
 * Ulular breve y aterciopelado de búho al anochecer (~1.2s)
 */
export function playNightOwl(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + 0.02;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.24, now);
    master.connect(ctx.destination);

    // Reverb nocturno más envolvente
    const reverb = getForestReverb(ctx);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.42, now);
    reverb.connect(wetGain);
    wetGain.connect(master);

    const noiseBuf = createNoiseBuffer(ctx, 1.0);

    const scheduleHoot = (
      startOffset: number,
      duration: number,
      startHz: number,
      peakHz: number,
      endHz: number,
      peakGain: number
    ) => {
      const t0 = now + startOffset;

      // Oscilador principal tipo flauta hueca (siringe de búho)
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const toneFilter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      const subGain = ctx.createGain();

      osc.type = "sine";
      sub.type = "triangle";

      osc.frequency.setValueAtTime(startHz, t0);
      osc.frequency.exponentialRampToValueAtTime(peakHz, t0 + duration * 0.28);
      osc.frequency.exponentialRampToValueAtTime(endHz, t0 + duration);

      sub.frequency.setValueAtTime(startHz * 2, t0);
      sub.frequency.exponentialRampToValueAtTime(peakHz * 2, t0 + duration * 0.28);
      sub.frequency.exponentialRampToValueAtTime(endHz * 2, t0 + duration);

      // Vibrato suave y cálido
      lfo.frequency.setValueAtTime(5.5, t0);
      lfoGain.gain.setValueAtTime(4.5, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      // Filtro pasa-bajos para calidez nocturna
      toneFilter.type = "lowpass";
      toneFilter.frequency.setValueAtTime(820, t0);
      toneFilter.Q.setValueAtTime(1.1, t0);

      // Envolvente suave sin clics
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.065, duration * 0.25));
      env.gain.setValueAtTime(peakGain * 0.92, t0 + duration * 0.58);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      subGain.gain.setValueAtTime(0.08, t0);

      osc.connect(toneFilter);
      sub.connect(subGain);
      subGain.connect(toneFilter);
      toneFilter.connect(env);

      // Capa sutil de aire/aliento resonante alrededor de la misma frecuencia
      const breath = ctx.createBufferSource();
      breath.buffer = noiseBuf;
      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = "bandpass";
      breathFilter.frequency.setValueAtTime(peakHz, t0);
      breathFilter.Q.setValueAtTime(7.5, t0);
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.0001, t0);
      breathGain.gain.linearRampToValueAtTime(peakGain * 0.16, t0 + 0.06);
      breathGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      breath.connect(breathFilter);
      breathFilter.connect(breathGain);

      if (typeof ctx.createStereoPanner === "function") {
        const pan = ctx.createStereoPanner();
        pan.pan.setValueAtTime(0.18, t0);
        env.connect(pan);
        breathGain.connect(pan);
        pan.connect(master);
        pan.connect(reverb);
      } else {
        env.connect(master);
        breathGain.connect(master);
        env.connect(reverb);
        breathGain.connect(reverb);
      }

      osc.start(t0);
      sub.start(t0);
      lfo.start(t0);
      breath.start(t0);
      osc.stop(t0 + duration + 0.04);
      sub.stop(t0 + duration + 0.04);
      lfo.stop(t0 + duration + 0.04);
      breath.stop(t0 + duration + 0.04);
    };

    // Clásico "hu... huuuu" sereno de bosque de pinos
    scheduleHoot(0.04, 0.21, 395, 445, 415, 0.52);
    scheduleHoot(0.35, 0.56, 440, 465, 368, 0.68);
  } catch {
    // Ignorar silenciosamente si el navegador restringe audio
  }
}

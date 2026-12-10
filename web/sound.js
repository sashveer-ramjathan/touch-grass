// @ts-check
// Sound, off until it is asked for. Nothing is downloaded: the wind and the rain are filtered
// noise, the rustle of brushed grass is more of it, and the rest are a few short tones.

/** How loud the wind is in each kind of weather, before gusts. */
const WIND = { clear: 0.035, breeze: 0.09, rain: 0.07, storm: 0.22, snow: 0.05 };
/** How loud the rain is. Snow falls silently. */
const RAIN = { rain: 0.07, storm: 0.12 };
/** The bed of wind and rain is adjusted this often, not every frame. */
const AIR_EVERY_SECS = 0.2;
/** The shortest gaps between two of the same short sound, in seconds. */
const SNIP_GAP = 0.09;
const DRIP_GAP = 0.12;
const PURR_GAP = 0.5;

export class Sound {
  constructor() {
    /** Whether the player wants sound. */
    this.on = false;
    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {GainNode | null} */
    this.out = null;
    /** @type {GainNode | null} */
    this.wind = null;
    /** @type {BiquadFilterNode | null} */
    this.windTone = null;
    /** @type {GainNode | null} */
    this.rain = null;
    /** @type {GainNode | null} */
    this.rustle = null;
    this.airAt = 0;
    /** @type {Record<string, number>} */
    this.last = {};
    // A meadow nobody is looking at stops drawing; it should stop sounding too.
    document.addEventListener('visibilitychange', () => this.wake());
  }

  /**
   * Turns sound on or off. A browser only lets a page start making sound from a click or a key
   * press, so the first call that turns it on has to come from one.
   * @param {boolean} on
   */
  set(on) {
    this.on = on;
    this.wake();
  }

  /** Starts, resumes or pauses the sound to match what the player asked for. Safe to call often. */
  wake() {
    if (this.on && !this.ctx) this.build();
    if (!this.ctx) return;
    const wanted = this.on && !document.hidden;
    if (wanted && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    else if (!wanted && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
  }

  build() {
    const Context = window.AudioContext ?? /** @type {any} */ (window).webkitAudioContext;
    if (!Context) return;
    /** @type {AudioContext} */
    const ctx = new Context();
    const out = ctx.createGain();
    out.gain.value = 0.6;
    out.connect(ctx.destination);

    // Two seconds of noise, looped, is the raw material for the wind, the rain and the rustle.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 22_222;
    for (let i = 0; i < samples.length; i++) {
      seed = (seed * 16_807) % 2_147_483_647;
      samples[i] = (seed / 2_147_483_647) * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    /** @param {BiquadFilterType} type @param {number} frequency @param {number} q */
    const through = (type, frequency, q) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      noise.connect(filter).connect(gain).connect(out);
      return { filter, gain };
    };
    const wind = through('lowpass', 320, 0.6);
    const rain = through('highpass', 2600, 0.4);
    const rustle = through('bandpass', 3400, 0.7);
    noise.start();

    Object.assign(this, { ctx, out, wind: wind.gain, windTone: wind.filter, rain: rain.gain, rustle: rustle.gain });
  }

  /**
   * The weather now and how hard the wind is blowing (about -1 to 1). Call it every frame.
   * @param {string} weather @param {number} wind
   */
  air(weather, wind) {
    const { ctx } = this;
    if (!this.on || !ctx || !this.wind || !this.rain || !this.windTone) return;
    if (ctx.currentTime - this.airAt < AIR_EVERY_SECS) return;
    this.airAt = ctx.currentTime;
    const gust = Math.min(1, Math.abs(wind));
    const level = /** @type {Record<string, number>} */ (WIND)[weather] ?? WIND.breeze;
    this.wind.gain.setTargetAtTime(level * (0.55 + 0.9 * gust), ctx.currentTime, 0.35);
    this.windTone.frequency.setTargetAtTime(240 + 520 * gust, ctx.currentTime, 0.5);
    this.rain.gain.setTargetAtTime(/** @type {Record<string, number>} */ (RAIN)[weather] ?? 0, ctx.currentTime, 0.6);
  }

  /**
   * Blades brushed this frame: the rustle swells with them and dies away when the hand stops.
   * @param {number} count
   */
  brush(count) {
    const { ctx } = this;
    if (!this.on || !ctx || !this.rustle) return;
    if (count > 0) this.rustle.gain.setTargetAtTime(Math.min(0.3, 0.05 + count * 0.02), ctx.currentTime, 0.02);
    else this.rustle.gain.setTargetAtTime(0, ctx.currentTime, 0.09);
  }

  /**
   * One short tone that fades out.
   * @param {OscillatorType} shape @param {number} from @param {number} to  Hertz at the start and the end.
   * @param {number} length  Seconds. @param {number} peak @param {number} [delay]
   */
  tone(shape, from, to, length, peak, delay = 0) {
    const { ctx, out } = this;
    if (!this.on || !ctx || !out || ctx.state !== 'running') return;
    const start = ctx.currentTime + delay;
    const voice = ctx.createOscillator();
    voice.type = shape;
    voice.frequency.setValueAtTime(from, start);
    voice.frequency.exponentialRampToValueAtTime(to, start + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + Math.min(0.015, length / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    voice.connect(gain).connect(out);
    voice.start(start);
    voice.stop(start + length + 0.02);
  }

  /**
   * True if a sound of this name may play now: the same one is not repeated faster than `gap`.
   * @param {string} name @param {number} gap
   */
  due(name, gap) {
    const now = this.ctx?.currentTime ?? 0;
    if (now - (this.last[name] ?? -1) < gap) return false;
    this.last[name] = now;
    return true;
  }

  /** The shears closing. */
  snip() {
    if (this.due('snip', SNIP_GAP)) this.tone('square', 2400, 1500, 0.035, 0.05);
  }

  /** A drop from the watering can. */
  drip() {
    if (this.due('drip', DRIP_GAP)) this.tone('sine', 980, 520, 0.09, 0.09);
  }

  /** The animal being stroked. */
  purr() {
    if (!this.due('purr', PURR_GAP)) return;
    this.tone('triangle', 150, 130, 0.22, 0.1);
    this.tone('triangle', 165, 140, 0.22, 0.08, 0.16);
  }

  /** Something earned: two soft rising notes. */
  chime() {
    if (!this.due('chime', 1)) return;
    this.tone('sine', 659, 659, 0.5, 0.09);
    this.tone('sine', 880, 880, 0.7, 0.08, 0.16);
  }
}

// Sound, all synthesised: the engine, tyres, wind, sirens, impacts and a score that tightens as they close in.
export class Sound {
	constructor() { this.ctx = null; this.muted = false; this.step = 0; this.nextNote = 0; this.heat = 0; }
	init() {
		if (this.ctx) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
		const c = (this.ctx = new C()); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
		const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; this.master.connect(comp); comp.connect(c.destination);
		// a short slapback that opens up inside the tunnel
		this.echo = c.createDelay(0.5); this.echo.delayTime.value = 0.11; this.echoGain = c.createGain(); this.echoGain.gain.value = 0; const fb = c.createGain(); fb.gain.value = 0.45; this.echo.connect(fb); fb.connect(this.echo); this.echo.connect(this.echoGain); this.echoGain.connect(this.master);
		this.fx = c.createGain(); this.fx.connect(this.master); this.fx.connect(this.echo);
		this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
		const loopNoise = (type, f, q) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.fx); s.start(); return { f: fl, g }; };
		// engine: two saws an octave apart and a sub, through a filter that opens with the throttle
		this.eng = { o: [], g: c.createGain(), f: c.createBiquadFilter() }; this.eng.f.type = "lowpass"; this.eng.f.frequency.value = 400; this.eng.f.Q.value = 2.5; this.eng.g.gain.value = 0; this.eng.f.connect(this.eng.g); this.eng.g.connect(this.fx);
		for (const [type, mul, lvl] of [["sawtooth", 1, 0.5], ["sawtooth", 2.01, 0.28], ["square", 0.5, 0.4], ["sawtooth", 3.02, 0.1]]) { const o = c.createOscillator(); o.type = type; const g = c.createGain(); g.gain.value = lvl; o.connect(g); g.connect(this.eng.f); o.start(); this.eng.o.push([o, mul]); }
		this.tyre = loopNoise("bandpass", 1500, 5); this.wind = loopNoise("bandpass", 500, 0.6); this.boost = loopNoise("bandpass", 2400, 1.4); this.scrape = loopNoise("highpass", 3000, 1);
		// siren: a wail whose pitch and loudness follow the nearest unit
		this.siren = { o: c.createOscillator(), g: c.createGain(), p: c.createStereoPanner ? c.createStereoPanner() : null, lfo: 0 }; this.siren.o.type = "square"; const sf = c.createBiquadFilter(); sf.type = "bandpass"; sf.frequency.value = 1100; sf.Q.value = 0.8; this.siren.g.gain.value = 0; this.siren.o.connect(sf); sf.connect(this.siren.g); if (this.siren.p) { this.siren.g.connect(this.siren.p); this.siren.p.connect(this.fx); } else this.siren.g.connect(this.fx); this.siren.o.start();
		this.music = c.createGain(); this.music.gain.value = 0.0; this.music.connect(this.master);
		this.nextNote = c.currentTime + 0.1;
	}
	resume() { if (this.ctx && this.ctx.state !== "running") this.ctx.resume(); }
	setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05); }
	tone(type, f, at, dur, gain, o = {}) { const c = this.ctx, osc = c.createOscillator(), g = c.createGain(); osc.type = type; osc.frequency.setValueAtTime(f, at); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + dur); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + (o.attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); let n = osc; if (o.cut) { const fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.setValueAtTime(o.cut, at); if (o.cutTo) fl.frequency.exponentialRampToValueAtTime(o.cutTo, at + dur); fl.Q.value = o.q || 1; osc.connect(fl); n = fl; } n.connect(g); g.connect(o.bus || this.fx); osc.start(at); osc.stop(at + dur + 0.05); }
	hit(at, dur, gain, f = 1200, type = "lowpass", bus) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.6 + Math.random() * 0.8; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); s.connect(fl); fl.connect(g); g.connect(bus || this.fx); s.start(at, Math.random()); s.stop(at + dur + 0.05); }
	crash(power = 1) { if (!this.ctx) return; const t = this.ctx.currentTime, p = Math.min(1.5, power); this.hit(t, 0.5 * p + 0.15, 0.7 * p, 900 + 1400 * p); this.hit(t, 0.25, 0.4 * p, 5000, "highpass"); this.tone("sine", 110, t, 0.35, 0.8 * p, { to: 38 }); }
	whoosh() { if (!this.ctx) return; const t = this.ctx.currentTime; this.hit(t, 0.32, 0.22, 1800, "bandpass"); }
	blip(f = 880, g = 0.12) { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone("triangle", f, t, 0.12, g); this.tone("triangle", f * 1.5, t + 0.07, 0.16, g * 0.8); }
	boom() { if (!this.ctx) return; const t = this.ctx.currentTime; this.hit(t, 1.4, 1.0, 500); this.tone("sine", 80, t, 1.0, 1.0, { to: 28 }); this.hit(t + 0.02, 0.4, 0.5, 6000, "highpass"); }
	shift() { if (!this.ctx) return; const t = this.ctx.currentTime; this.hit(t, 0.07, 0.12, 2600, "bandpass"); }
	firework() { if (!this.ctx) return; const t = this.ctx.currentTime; this.hit(t, 0.9, 0.35, 700); this.hit(t + 0.05, 0.6, 0.2, 5000, "highpass"); }
	// o: { rpm 0..1, throttle 0..1, speed m/s, slip 0..1, nitro 0..1, scrape 0..1, tunnel, air, running, siren: { dist, side, closing, on }, heat 0..1 }
	update(o) {
		const c = this.ctx; if (!c) return; const t = c.currentTime, on = o.running ? 1 : 0;
		const f = 46 + o.rpm * 150 + o.nitro * 22; for (const [osc, mul] of this.eng.o) osc.frequency.setTargetAtTime(f * mul, t, 0.03);
		this.eng.f.frequency.setTargetAtTime(260 + o.rpm * 1500 + o.throttle * 1700 + o.nitro * 1200, t, 0.05); this.eng.g.gain.setTargetAtTime(on * (0.1 + o.throttle * 0.13 + o.rpm * 0.06), t, 0.06);
		this.tyre.g.gain.setTargetAtTime(on * Math.min(0.3, o.slip * 0.34) * (o.air ? 0 : 1), t, 0.05); this.tyre.f.frequency.setTargetAtTime(1100 + o.speed * 14, t, 0.1);
		this.wind.g.gain.setTargetAtTime(on * Math.min(0.42, (o.speed / 90) ** 2 * 0.42), t, 0.1); this.wind.f.frequency.setTargetAtTime(300 + o.speed * 9, t, 0.1);
		this.boost.g.gain.setTargetAtTime(on * o.nitro * 0.26, t, 0.05); this.scrape.g.gain.setTargetAtTime(on * o.scrape * 0.3, t, 0.03);
		this.echoGain.gain.setTargetAtTime(o.tunnel ? 0.6 : 0.06, t, 0.3);
		const s = o.siren, sg = s && s.on ? Math.min(0.2, 2.6 / (8 + s.dist)) : 0; this.siren.lfo += 0.016 * (s && s.dist < 22 ? 9 : 2.2); const wail = 0.5 + 0.5 * Math.sin(this.siren.lfo);
		this.siren.o.frequency.setTargetAtTime((640 + 620 * wail) * (1 + (s ? s.closing : 0) * 0.0018), t, 0.03); this.siren.g.gain.setTargetAtTime(on * sg, t, 0.08); if (this.siren.p && s) this.siren.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, s.side)), t, 0.1);
		this.heat += (o.heat - this.heat) * 0.02; this.music.gain.setTargetAtTime(o.music ? 0.5 : 0, t, 0.6);
		// the score: sixteenth notes at 128 bpm, scheduled a little ahead
		const spb = 60 / 128 / 4; while (this.nextNote < t + 0.12) { if (o.music) this.note(this.step, this.nextNote, o); this.step = (this.step + 1) % 128; this.nextNote += spb; }
	}
	note(n, at, o) {
		const bar = Math.floor(n / 16) % 8, q = n % 16, roots = [55, 55, 43.65, 43.65, 49, 49, 65.41, 61.74], root = roots[bar], h = this.heat, bus = this.music;
		if (q % 2 === 0 || h > 0.5) this.tone("sawtooth", root * (q % 8 === 6 ? 2 : 1), at, 0.16, 0.2, { cut: 300 + h * 1400 + (q % 4 === 0 ? 500 : 0), cutTo: 120, q: 6, bus });
		if (q % 4 === 0) { this.tone("sine", 140, at, 0.2, 0.55, { to: 42, bus }); }
		if (h > 0.25 && (q === 4 || q === 12)) { this.hit(at, 0.16, 0.24, 2400, "bandpass", bus); this.tone("triangle", 190, at, 0.1, 0.18, { to: 130, bus }); }
		if (h > 0.1 && q % 2 === 1) this.hit(at, 0.035, 0.06 + (q % 4 === 3 ? 0.04 : 0), 8000, "highpass", bus);
		const arp = [1, 1.5, 2, 2.4, 3, 2.4, 2, 1.5]; if (h > 0.45) this.tone("square", root * 4 * arp[(n + bar) % 8], at, 0.1, 0.035 + h * 0.03, { cut: 2600, bus });
		if (q === 0 && bar % 2 === 0) for (const m of [2, 3, 4.76]) this.tone("sawtooth", root * 2 * m, at, 60 / 128 * 7.5, 0.04, { attack: 0.4, cut: 700 + h * 900, bus });
	}
}

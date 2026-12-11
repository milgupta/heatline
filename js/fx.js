// Picture: reflections, bloom, the lens, rain and sparks.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// What the paint reflects: a dark city with strips of warm, cyan and magenta light overhead and at the horizon.
export function makeEnvironment(renderer) {
	const s = new THREE.Scene(), add = (w, h, color, k, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m); };
	s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }", fragmentShader: "varying vec3 vD; void main(){ float y = vD.y; vec3 c = mix(vec3(0.09,0.045,0.1), vec3(0.008,0.012,0.03), smoothstep(-0.05,0.55,y)); c += vec3(1.0,0.4,0.15)*0.35*exp(-abs(y)*9.0); c = mix(c, vec3(0.012,0.012,0.016), smoothstep(0.0,-0.25,y)); gl_FragColor = vec4(c,1.0); }" })));
	for (let i = 0; i < 9; i++) { const z = -44 + i * 11; add(2.4, 9, 0xffe2b0, 9, i % 2 ? -7 : 7, 13, z, 0, Math.PI / 2); }       // street lamps passing overhead
	add(26, 5, 0xff3d9a, 5, -30, 7, -12, Math.PI / 2); add(18, 4, 0x22e6ff, 6, 30, 9, 10, -Math.PI / 2); add(30, 6, 0xffb040, 3.5, 32, 6, -26, -Math.PI / 2); add(14, 3, 0x8cff5a, 4, -32, 5, 24, Math.PI / 2); add(40, 3, 0xbfd8ff, 1.6, 0, 22, -40, 0);
	for (let i = 0; i < 16; i++) add(3 + (i % 3) * 2, 8 + (i % 4) * 5, i % 3 ? 0xffd9a0 : 0x9fd0ff, 0.9, Math.cos(i * 0.39) * 50, 8, Math.sin(i * 0.39) * 50, -i * 0.39 + Math.PI / 2);
	const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.035); pm.dispose(); return rt.texture;
}

const LensShader = {
	uniforms: { tDiffuse: { value: null }, uSpeed: { value: 0 }, uTime: { value: 0 }, uHit: { value: 0 }, uNitro: { value: 0 }, uAspect: { value: 1.6 } },
	vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
	fragmentShader: `uniform sampler2D tDiffuse; uniform float uSpeed, uTime, uHit, uNitro, uAspect; varying vec2 vUv;
		float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
		void main(){
			vec2 c = vUv - vec2(0.5, 0.46), dir = c; float r = length(c * vec2(uAspect, 1.0));
			float amt = (uSpeed * 0.055 + uNitro * 0.028) * smoothstep(0.12, 0.75, r);
			vec3 col = vec3(0.0); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
			for (int i = 0; i < 12; i++) { float t = (float(i) + j) / 12.0; vec2 uv = vUv - dir * amt * t;
				float ca = (0.0025 + uHit * 0.012 + uNitro * 0.004) * r;
				col += vec3(texture2D(tDiffuse, uv + dir * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir * ca).b); }
			col /= 12.0;
			col *= mix(1.0, 0.22, smoothstep(0.42, 1.08, r));                                  // vignette
			float l = dot(col, vec3(0.299, 0.587, 0.114));
			col = mix(col, col * vec3(0.92, 1.0, 1.1), smoothstep(0.25, 0.0, l));               // cool shadows
			col = mix(col, col * vec3(1.08, 1.0, 0.92), smoothstep(0.3, 1.2, l));               // warm highlights
			col += uNitro * vec3(0.02, 0.05, 0.11) * smoothstep(0.2, 0.9, r);
			col += uHit * vec3(0.3, 0.02, 0.0) * smoothstep(0.3, 1.0, r);
			col += (hash(vUv * 900.0 + uTime * 7.0) - 0.5) * 0.022;
			gl_FragColor = vec4(max(col, 0.0), 1.0); }`,
};
export function makeComposer(renderer, scene, camera, hi) {
	const pr = renderer.getPixelRatio(), rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: hi ? 4 : 0 });
	const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
	const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), hi ? 0.42 : 0.36, 0.6, 0.92); composer.addPass(bloom);
	const lens = new ShaderPass(LensShader); composer.addPass(lens); composer.addPass(new OutputPass());
	return { composer, bloom, lens };
}

// One particle system for sparks, smoke, spray, debris and fireworks.
export class Particles {
	constructor(scene, n = 1400) {
		this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.z = new Float32Array(n); this.life = new Float32Array(n); this.max = new Float32Array(n); this.kind = new Uint8Array(n); this.grow = new Float32Array(n);
		const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(this.p, 3)); g.setAttribute("aC", new THREE.BufferAttribute(this.c, 4)); g.setAttribute("aS", new THREE.BufferAttribute(this.z, 1));
		const tex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
		const mk = (blend) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, uniforms: { uMap: { value: tex }, uPx: { value: innerHeight }, uAdd: { value: blend === THREE.AdditiveBlending ? 1 : 0 } },
			vertexShader: "attribute vec4 aC; attribute float aS; varying vec4 vC; uniform float uPx, uAdd; void main(){ vC = aC; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; float want = aC.a < 0.0 ? 0.0 : 1.0; gl_PointSize = (abs(aS) > 0.0 && ((aS > 0.0) == (uAdd > 0.5)) ? abs(aS) : 0.0) * uPx / max(0.1, -mv.z); }",
			fragmentShader: "uniform sampler2D uMap; varying vec4 vC; void main(){ float a = texture2D(uMap, gl_PointCoord).a * vC.a; if (a < 0.003) discard; gl_FragColor = vec4(vC.rgb, a); }" });
		// positive size = glowing (additive), negative size = smoke (normal blending); both share the buffers
		this.add = new THREE.Points(g, mk(THREE.AdditiveBlending)); this.sm = new THREE.Points(g, mk(THREE.NormalBlending)); for (const m of [this.sm, this.add]) { m.frustumCulled = false; m.renderOrder = 6; scene.add(m); }
	}
	emit(x, y, z, vx, vy, vz, r, g, b, size, life, kind = 0, grow = 0) { const i = this.i; this.i = (i + 1) % this.n; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; this.c[i * 4] = r; this.c[i * 4 + 1] = g; this.c[i * 4 + 2] = b; this.c[i * 4 + 3] = 1; this.z[i] = kind === 1 ? -size : size; this.life[i] = this.max[i] = life; this.kind[i] = kind; this.grow[i] = grow; }
	sparks(x, y, z, vx, vz, n = 12, hot = 1) { for (let k = 0; k < n; k++) this.emit(x, y, z, vx * (0.4 + Math.random() * 0.7) + (Math.random() - 0.5) * 9, 1 + Math.random() * 6, vz * (0.4 + Math.random() * 0.7) + (Math.random() - 0.5) * 9, 3.2 * hot, (1.2 + Math.random()) * hot, 0.3 * hot, 0.09 + Math.random() * 0.1, 0.35 + Math.random() * 0.5, 0); }
	smoke(x, y, z, vx, vz, shade = 0.5, size = 0.9, life = 1.1) { this.emit(x, y, z, vx + (Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 1.2, vz + (Math.random() - 0.5) * 1.5, shade, shade, shade * 1.05, size, life, 1, 2.4); }
	burst(x, y, z, n, r, g, b, speed = 22, life = 1.6, size = 0.3) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), sp = speed * (0.55 + Math.random() * 0.5); this.emit(x, y, z, Math.cos(a) * q * sp, u * sp, Math.sin(a) * q * sp, r, g, b, size, life * (0.6 + Math.random() * 0.6), 2); } }
	update(dt) { const { p, v, c, life, max, kind, z, grow } = this;
		for (let i = 0; i < this.n; i++) { if (life[i] <= 0) continue; life[i] -= dt; if (life[i] <= 0) { z[i] = 0; c[i * 4 + 3] = 0; continue; }
			const k = kind[i]; v[i * 3 + 1] -= (k === 1 ? -0.6 : k === 2 ? 5 : 16) * dt; if (k === 2) { v[i * 3] *= 1 - dt * 1.2; v[i * 3 + 2] *= 1 - dt * 1.2; v[i * 3 + 1] *= 1 - dt * 1.2; }
			p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
			const t = life[i] / max[i]; c[i * 4 + 3] = k === 1 ? t * 0.42 : Math.min(1, t * 2.2); if (k === 1) z[i] -= grow[i] * dt; }
		const g = this.add.geometry; g.attributes.position.needsUpdate = true; g.attributes.aC.needsUpdate = true; g.attributes.aS.needsUpdate = true; }
	resize() { this.add.material.uniforms.uPx.value = this.sm.material.uniforms.uPx.value = innerHeight; }
}

// Rain as streaks in a box that travels with the camera; the streaks lean with your speed.
export function makeRain(scene, n = 1500) {
	const base = new Float32Array(n * 2 * 3), end = new Float32Array(n * 2);
	for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (let k = 0; k < 2; k++) { base[(i * 2 + k) * 3] = x; base[(i * 2 + k) * 3 + 1] = y; base[(i * 2 + k) * 3 + 2] = z; end[i * 2 + k] = k; } }
	const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(base, 3)); g.setAttribute("aE", new THREE.BufferAttribute(end, 1));
	const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector3() }, uA: { value: 0.3 } },
		vertexShader: "attribute float aE; uniform float uT; uniform vec3 uCam, uVel, uOff; varying float vA; void main(){ vec3 box = vec3(44.0, 22.0, 44.0); vec3 q = fract(position + uOff) - 0.5; vec3 p = uCam + q * box; vec3 fall = vec3(0.0, -19.0, 0.0) - uVel; p += normalize(fall) * aE * (0.25 + length(fall) * 0.012); vA = (1.0 - aE * 0.7) * smoothstep(0.5, 0.3, length(q.xz)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }",
		fragmentShader: "uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(0.72, 0.8, 0.95, vA * uA); }" });
	const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 7; scene.add(l);
	const off = new THREE.Vector3();
	return { mesh: l, update(dt, cam, vel, on) { off.x -= vel.x * dt / 44; off.z -= vel.z * dt / 44; off.y -= (-19 - vel.y) * dt / 22 * -1; off.y = off.y % 1; off.x = off.x % 1; off.z = off.z % 1; m.uniforms.uOff.value.copy(off); m.uniforms.uCam.value.copy(cam.position); m.uniforms.uVel.value.copy(vel); m.uniforms.uA.value += ((on ? 0.3 : 0) - m.uniforms.uA.value) * Math.min(1, dt * 3); l.visible = m.uniforms.uA.value > 0.01; } };
}

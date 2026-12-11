// The road. One nine-kilometre run through five districts, described as a centre line that everything else hangs off.
// Cars live in road coordinates: s metres along the run, d metres right of the centre line.
import * as THREE from "three";

export const LANE = 3.6, LANES = 4, ROADW = 8.1, STEP = 2, LENGTH = 9100, FINISH = 8800;
export const DISTRICTS = [
	{ id: "downtown", name: "Downtown", sub: "Lose them in the grid", from: 0 },
	{ id: "express", name: "The Expressway", sub: "Flat out through traffic", from: 1900 },
	{ id: "tunnel", name: "Harbor Tunnel", sub: "Nowhere to hide", from: 4000 },
	{ id: "docks", name: "Dockyards", sub: "Roadworks. Take the ramp", from: 5300 },
	{ id: "bridge", name: "Meridian Bridge", sub: "They are raising the bridge", from: 7100 },
];
export const districtAt = (s) => { let i = 0; for (let k = 0; k < DISTRICTS.length; k++) if (s >= DISTRICTS[k].from) i = k; return i; };
export const laneD = (i) => (i - (LANES - 1) / 2) * LANE;
export const TUNNEL = [4050, 5250], BASCULE = [7960, 8000, 8030, 8070], KICKER = [6150, 6172];
// Things that lift a car off the base road: a kicker ramp at the docks and the two raised leaves of the bridge with nothing between them.
export function ground(s, d) {
	if (s > KICKER[0] && s < KICKER[1] && d > 0.3) return 2.7 * (s - KICKER[0]) / (KICKER[1] - KICKER[0]);
	if (s > BASCULE[0] && s <= BASCULE[1]) return 8.5 * (s - BASCULE[0]) / 40;
	if (s > BASCULE[1] && s < BASCULE[2]) return -80;
	if (s >= BASCULE[2] && s < BASCULE[3]) return 8.5 * (1 - (s - BASCULE[2]) / 40);
	return 0;
}
export function slope(s, d) {
	if (s > KICKER[0] && s < KICKER[1] && d > 0.3) return 2.7 / (KICKER[1] - KICKER[0]);
	if (s > BASCULE[0] && s <= BASCULE[1]) return 8.5 / 40;
	if (s >= BASCULE[2] && s < BASCULE[3]) return -8.5 / 40;
	return 0;
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// Corners: [where, how far it turns (radians, + is left), over how many metres]
const KINKS = [[520, 0.85, 255], [880, -0.9, 270], [1260, 0.8, 240], [1610, -0.75, 225], [5620, 0.7, 210], [5830, -0.8, 240], [6480, 0.65, 195], [6700, -0.7, 210], [6920, 0.3, 120]];
function heading(s) {
	let m = 0.3; m = mix(m, 0.3, ss(1750, 2050, s)); m = mix(m, 0.24, ss(3900, 4100, s)); m = mix(m, 0.25, ss(5250, 5450, s)); m = mix(m, 0.02, ss(6980, 7250, s));
	let h = m * (0.55 * Math.sin(s / 330) + 0.33 * Math.sin(s / 141 + 1.3) + 0.16 * Math.sin(s / 67 + 0.5));
	for (const [c, a, l] of KINKS) h += a * ss(c - l / 2, c + l / 2, s);
	return h;
}
function elevation(s) {
	let y = 1.5 + 2.2 * Math.sin(s / 260) * ss(0, 300, s) * (1 - ss(1700, 1900, s));
	y += ss(1800, 2150, s) * (1 - ss(3800, 4050, s)) * (10 + 3 * Math.sin(s / 380));
	y -= 6 * ss(4020, 4380, s) * (1 - ss(4900, 5260, s));
	y += 17 * (1 - Math.cos(Math.PI * 2 * clamp((s - 7150) / 1700, 0, 1)));
	return y;
}

const N = Math.ceil(LENGTH / STEP) + 80;
const PX = new Float32Array(N), PY = new Float32Array(N), PZ = new Float32Array(N), PH = new Float32Array(N), PK = new Float32Array(N);
{
	let x = 0, z = 0;
	for (let i = 0; i < N; i++) { const s = i * STEP, h = heading(s); PX[i] = x; PZ[i] = z; PY[i] = elevation(s); PH[i] = h; PK[i] = (heading(s + 1) - heading(s - 1)) / 2; x += Math.sin(h) * STEP; z += Math.cos(h) * STEP; }
}
// Where a road coordinate is in the world. out: { x, y, z, h: heading, k: curvature (+ left), pitch }
export function frame(s, d, out) {
	const f = clamp(s, 0, (N - 2) * STEP) / STEP, i = Math.floor(f), t = f - i, h = PH[i] + (PH[i + 1] - PH[i]) * t, k = PK[i] + (PK[i + 1] - PK[i]) * t;
	out.x = PX[i] + (PX[i + 1] - PX[i]) * t - Math.cos(h) * d; out.z = PZ[i] + (PZ[i + 1] - PZ[i]) * t + Math.sin(h) * d;
	out.y = PY[i] + (PY[i + 1] - PY[i]) * t + d * clamp(k * 9, -0.1, 0.1);
	out.h = h; out.k = k; out.pitch = Math.atan2(PY[i + 1] - PY[i], STEP); out.roll = clamp(k * 9, -0.1, 0.1);
	return out;
}
export const curvature = (s) => { const f = clamp(s, 0, (N - 2) * STEP) / STEP, i = Math.floor(f); return PK[i] + (PK[i + 1] - PK[i]) * (f - i); };

const F = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
// A matrix that sits something on the road at (s, d), facing along it.
function at(s, d, y = 0, yaw = 0, sx = 1, sy = 1, sz = 1, flat = false) {
	frame(s, d, F); E.set(flat ? -F.pitch : 0, F.h + yaw, 0, "YXZ"); Q.setFromEuler(E);
	return new THREE.Matrix4().compose(V.set(F.x, F.y + y, F.z), Q, S3.set(sx, sy, sz));
}
function inst(geo, mat, mats, opt = {}) {
	const m = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; m.frustumCulled = false;
	if (opt.colors) { const c = new THREE.Color(); opt.colors.forEach((h, i) => m.setColorAt(i, c.set(h))); }
	if (opt.shadow) m.castShadow = true; return m;
}
// A strip of surface that follows the road between s0 and s1. section(s) gives the cross-section left to right as [d, y, u].
function ribbon(s0, s1, section, vLen = 12, step = STEP) {
	const pos = [], uv = [], idx = []; let rows = 0, cols = 0;
	for (let s = s0; s <= s1 + 0.01; s += step) {
		const sec = section(s); cols = sec.length;
		for (const [d, y, u] of sec) { frame(s, d, F); pos.push(F.x, F.y + y, F.z); uv.push(u, s / vLen); }
		rows++;
	}
	for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, c = a + cols, e = c + 1; idx.push(a, b, c, b, e, c); }
	const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function canvasTex(w, h, draw, opt = {}) {
	const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (opt.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTex() { return canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }); }
function signTex(text, fg, bg, w = 512, h = 160, font = 92) {
	return canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = "800 " + font + "px 'DM Sans', system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = fg; x.shadowBlur = 18; x.fillText(text, w / 2, h / 2 + 4); });
}

// Buildings draw their own lit windows, so a thousand of them cost one draw call and no texture.
function buildingMaterial() {
	return new THREE.ShaderMaterial({
		fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 } }]),
		vertexShader: `attribute vec3 aP; varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vS; varying float vH;
			#include <fog_pars_vertex>
			void main() { vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
				vS = sc; vP = aP; vN = normal; vUv = uv; vH = (position.y + 0.5) * sc.y;
				vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
				#include <fog_vertex>
			}`,
		fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vS; varying float vH; uniform float uT;
			#include <fog_pars_fragment>
			float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
			void main() {
				float seed = floor(vP.x * 4096.0 + 0.5);
				vec3 base = mix(vec3(0.010, 0.012, 0.02), vec3(0.028, 0.03, 0.042), hash(vec2(seed, 3.0)));
				vec3 col = base * (0.6 + 0.5 * abs(vN.x) + 0.25 * abs(vN.z));
				if (abs(vN.y) < 0.5) {
					float w = abs(vN.x) > 0.5 ? vS.z : vS.x; vec2 g = vec2(vUv.x * w / 2.6, vH / 3.3), cell = floor(g), f = fract(g);
					float h1 = hash(cell + seed * 0.37), h2 = hash(vec2(cell.y, seed)), h3 = hash(cell * 1.7 + seed * 0.11);
					float win = smoothstep(0.07, 0.11, f.x) * smoothstep(0.93, 0.89, f.x) * smoothstep(0.2, 0.24, f.y) * smoothstep(0.86, 0.82, f.y);
					float rowOn = step(0.62, h2), lit = step(1.0 - vP.y * (0.5 + 1.1 * rowOn), h1);
					vec3 tint = mix(vec3(1.0, 0.72, 0.42), vec3(0.62, 0.8, 1.0), step(0.7, h3)); tint = mix(tint, vec3(1.0, 0.3, 0.62), step(0.975, h3));
					float blind = 0.45 + 0.55 * step(f.y, 0.34 + 0.5 * h3);
					float fw = max(fwidth(g.x), fwidth(g.y)), near = 1.0 - smoothstep(0.3, 0.9, fw);
					col += mix(vec3(1.0, 0.76, 0.5) * 0.16 * vP.y, tint * win * lit * blind * (0.22 + 0.7 * h1 * h1), near) * vP.z; win *= near;
					col += vec3(0.022, 0.034, 0.06) * win * (1.0 - lit) * (0.35 + 0.65 * smoothstep(0.0, 110.0, vH));
					col += vec3(1.0, 0.6, 0.28) * 0.55 * win * step(vH, 3.3) * step(0.35, hash(vec2(cell.x, seed))) * step(vS.y, 200.0);
					col += vec3(1.0, 0.45, 0.2) * 0.035 * exp(-vH * 0.1);
				} else { col += vec3(1.0, 0.1, 0.05) * step(0.985, hash(floor(vUv * vS.xz / 2.0) + seed)) * (0.5 + 0.5 * sin(uT * 3.0 + seed)) * 2.0; }
				gl_FragColor = vec4(col, 1.0);
				#include <fog_fragment>
			}`,
	});
}

export function buildWorld(scene, quality) {
	const hi = quality !== "low", world = { lamps: [], update: null, cams: [], signs: [], flares: [] };
	const glow = glowTex();

	// ---- sky ----
	const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uGlow: { value: new THREE.Color(0xff5a2a) } },
		vertexShader: "varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
		fragmentShader: `varying vec3 vD; uniform float uT; uniform vec3 uGlow;
			float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
			float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
			float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
			void main() { vec3 d = normalize(vD); float y = max(d.y, 0.0);
				vec3 col = mix(vec3(0.045, 0.03, 0.07), vec3(0.004, 0.006, 0.02), pow(y, 0.45));
				col += uGlow * 0.16 * exp(-y * 7.0) + vec3(0.25, 0.08, 0.3) * 0.12 * exp(-y * 3.0);
				vec2 cp = d.xz / (y + 0.18); float c = fbm(cp * 1.6 + vec2(uT * 0.01, 0.0));
				col = mix(col, vec3(0.09, 0.06, 0.1) + uGlow * 0.07, smoothstep(0.45, 0.85, c) * 0.75 * smoothstep(0.0, 0.25, y));
				vec3 md = normalize(vec3(-0.45, 0.42, 0.78)); float m = dot(d, md);
				col += vec3(0.9, 0.93, 1.0) * (smoothstep(0.9993, 0.9996, m) * 1.6 + pow(max(m, 0.0), 220.0) * 0.5 + pow(max(m, 0.0), 24.0) * 0.07) * (1.0 - smoothstep(0.5, 0.8, c) * 0.8);
				vec2 sp = floor(d.xz / (y + 0.4) * 240.0); col += vec3(0.9) * step(0.9975, hash(sp)) * smoothstep(0.15, 0.5, y) * (1.0 - smoothstep(0.4, 0.7, c));
				gl_FragColor = vec4(col, 1.0); }` }));
	sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

	// ---- road ----
	const asphalt = canvasTex(1024, 512, (x, w, h) => {
		x.fillStyle = "#1b1c20"; x.fillRect(0, 0, w, h);
		for (let i = 0; i < 9000; i++) { const g = 20 + Math.random() * 34; x.fillStyle = "rgba(" + g + "," + g + "," + (g + 3) + ",.5)"; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
		for (let i = 0; i < 26; i++) { x.strokeStyle = "rgba(8,8,10,.35)"; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); const px = Math.random() * w; x.moveTo(px, 0); x.bezierCurveTo(px + 20, h * 0.3, px - 20, h * 0.6, px + 6, h); x.stroke(); }
		const U = (d) => ((d + ROADW) / (ROADW * 2)) * w;
		x.fillStyle = "#e9e4d2"; for (const d of [-LANE, 0, LANE]) x.fillRect(U(d) - 4, 0, 8, h * 0.28);
		x.fillStyle = "#f0c53a"; x.fillRect(U(-LANE * 2) - 5, 0, 10, h); x.fillStyle = "#ece8da"; x.fillRect(U(LANE * 2) - 5, 0, 10, h);
	});
	const wet = canvasTex(512, 512, (x, w, h) => {
		x.fillStyle = "rgb(120,120,120)"; x.fillRect(0, 0, w, h);
		for (let i = 0; i < 46; i++) { const px = Math.random() * w, py = Math.random() * h, r = 20 + Math.random() * 80, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(52,52,52,.95)"); g.addColorStop(0.6, "rgba(56,56,56,.7)"); g.addColorStop(1, "rgba(56,56,56,0)"); x.fillStyle = g; x.beginPath(); x.ellipse(px, py, r, r * (0.4 + Math.random() * 0.5), Math.random() * 3, 0, 7); x.fill(); }
		for (let i = 0; i < 3000; i++) { const g = 70 + Math.random() * 90; x.fillStyle = "rgba(" + g + "," + g + "," + g + ",.25)"; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
	}, { srgb: false });
	wet.repeat.set(1.7, 0.23);
	const roadMat = new THREE.MeshStandardMaterial({ map: asphalt, roughnessMap: wet, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.34, color: 0xb8b8c0 });
	const dryMat = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.5, color: 0x9a938c });
	const roadSection = (s) => { const out = [], n = 8; for (let j = 0; j <= n; j++) { const d = -ROADW + (j / n) * ROADW * 2; out.push([d, Math.max(0, ground(s, -1)), j / n]); } return out; };
	const roads = [[0, TUNNEL[0], roadMat], [TUNNEL[0], TUNNEL[1], dryMat], [TUNNEL[1], BASCULE[1], roadMat], [BASCULE[2], LENGTH, roadMat]];
	for (const [a, b, m] of roads) { const r = new THREE.Mesh(ribbon(a, b, roadSection), m); r.receiveShadow = true; scene.add(r); }
	// the two raised leaves end in open air: give them thickness so the edge reads
	const steel = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.55, metalness: 0.7 });
	for (const [s, dir] of [[BASCULE[1], 1], [BASCULE[2], -1]]) { const lip = new THREE.Mesh(new THREE.BoxGeometry(ROADW * 2 + 1.4, 1.5, 0.6), steel); lip.applyMatrix4(at(s - dir * 0.3, 0, 8.5 - 0.78, 0)); scene.add(lip); }
	const skirt = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.55, metalness: 0.7, side: THREE.DoubleSide });
	for (const sd of [-1, 1]) for (const [a, b] of [[BASCULE[0], BASCULE[1]], [BASCULE[2], BASCULE[3]]]) scene.add(new THREE.Mesh(ribbon(a, b, (s) => [[sd * (ROADW + 0.3), Math.max(0, ground(s, 0)), 0], [sd * (ROADW + 0.3), -1.4, 1]], 12), skirt));
	for (const [a, b] of [[BASCULE[0], BASCULE[1]], [BASCULE[2], BASCULE[3]]]) scene.add(new THREE.Mesh(ribbon(a, b, (s) => [[-(ROADW + 0.3), Math.max(0, ground(s, 0)) - 0.5, 0], [ROADW + 0.3, Math.max(0, ground(s, 0)) - 0.5, 1]], 12), skirt));

	// ---- barriers, with a thin light line along the top that shows you the next bend ----
	const concrete = new THREE.MeshStandardMaterial({ color: 0x34363c, roughness: 0.8, envMapIntensity: 0.45 });
	const lineMats = [0x22e6ff, 0xffb347, 0xff8a2a, 0xffc21a, 0x7fe8ff].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.7), toneMapped: false }));
	const barrier = (a, b, mat, lm) => { for (const side of [-1, 1]) {
		const w = ROADW + 0.25, sec = (s) => { const g = Math.max(0, ground(s, 0)); const p = [[side * w, g, 0], [side * (w + 0.2), g + 0.35, 0.3], [side * (w + 0.3), g + 0.95, 0.6], [side * (w + 0.62), g + 0.95, 0.8], [side * (w + 0.7), g - 0.3, 1]]; return side > 0 ? p : p.reverse(); };
		const m = new THREE.Mesh(ribbon(a, b, sec, 6), mat); m.castShadow = false; scene.add(m);
		scene.add(new THREE.Mesh(ribbon(a, b, (s) => { const g = Math.max(0, ground(s, 0)); const p = [[side * (w + 0.36), g + 0.97, 0], [side * (w + 0.52), g + 0.97, 1]]; return side > 0 ? p : p.reverse(); }, 6), lm));
	} };
	[[0, 1900], [1900, 4000], [4000, 5300], [5300, 7100], [7100, BASCULE[1]]].forEach(([a, b], i) => barrier(a, i === 4 ? BASCULE[1] : b, concrete, lineMats[i]));
	barrier(BASCULE[2], LENGTH, concrete, lineMats[4]);

	// ---- cat's eyes on the lane lines ----
	{ const p = []; for (let s = 6; s < LENGTH; s += 12) { if (s > BASCULE[1] - 2 && s < BASCULE[2] + 2) continue; for (const d of [-LANE, 0, LANE]) { frame(s, d, F); p.push(F.x, F.y + Math.max(0, ground(s, 0)) + 0.05, F.z); } }
		const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
		const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, color: 0xfff2c8, size: 0.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 })); pts.frustumCulled = false; scene.add(pts); }

	// ---- ground under and beside the road ----
	const groundMat = new THREE.MeshStandardMaterial({ color: 0x0c0d11, roughness: 0.6, roughnessMap: wet, envMapIntensity: 0.3 });
	const side = (a, b, drop) => scene.add(Object.assign(new THREE.Mesh(ribbon(a, b, () => [[-170, drop, 0], [-(ROADW + 0.9), drop, 0.45], [ROADW + 0.9, drop, 0.55], [170, drop, 1]], 40, 8), groundMat), { receiveShadow: true }));
	side(0, 1840, -0.25); side(1840, 4060, -11.5); side(5240, 7180, -0.25);
	// pillars under the flyover
	{ const m = []; for (let s = 1900; s < 4020; s += 44) m.push(at(s, 0, -6.2, 0, 5.5, 10.6, 2.4)); scene.add(inst(new THREE.BoxGeometry(1, 1, 1), concrete, m)); const m2 = []; for (let s = 1860; s < 4040; s += 4) m2.push(at(s, 0, -0.75, 0, ROADW * 2 + 1.6, 1.2, 4.05)); scene.add(inst(new THREE.BoxGeometry(1, 1, 1), concrete, m2)); }

	// ---- water ----
	const waterN = canvasTex(256, 256, (x, w, h) => { const im = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = Math.sin(i * 0.11 + j * 0.05) + Math.sin(i * 0.05 - j * 0.14) * 0.8 + Math.sin((i + j) * 0.21) * 0.4, b = Math.cos(i * 0.09 - j * 0.07) + Math.cos(i * 0.17 + j * 0.11) * 0.6; const k = (j * w + i) * 4; im.data[k] = 128 + a * 28; im.data[k + 1] = 128 + b * 28; im.data[k + 2] = 255; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); }, { srgb: false });
	waterN.repeat.set(46, 70);
	const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 14000), new THREE.MeshStandardMaterial({ color: 0x04070d, roughness: 0.3, metalness: 0.6, normalMap: waterN, normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: 0.55 }));
	water.rotation.x = -Math.PI / 2; water.position.set(0, -7, 4500); scene.add(water);

	// ---- buildings ----
	const bGeo = new THREE.BoxGeometry(1, 1, 1), bMat = buildingMaterial(), bm = [], bp = [];
	const tower = (s, d, w, dep, h, base, lit, bright = 1) => { frame(s, d, F); bm.push(new THREE.Matrix4().compose(V.set(F.x, base + h / 2, F.z), Q.setFromEuler(E.set(0, F.h, 0)), S3.set(dep, h, w))); bp.push(Math.floor(rnd(bm.length * 3.1 + s) * 4096) / 4096, lit, bright); };
	let seed = 1; const R = () => rnd(seed++);
	for (let s = 10; s < 1880; s += 20 + R() * 16) for (const sd of [-1, 1]) { const dep = 18 + R() * 16, h = 26 + R() * R() * 150; tower(s, sd * (ROADW + 11 + dep / 2 + R() * 7), 17 + R() * 12, dep, h, PY[Math.floor(s / STEP)] - 1, 0.25 + R() * 0.4); if (R() < 0.55) tower(s + R() * 10, sd * (ROADW + 46 + R() * 60), 24 + R() * 20, 24 + R() * 20, 70 + R() * 190, -2, 0.3 + R() * 0.4, 0.8); }
	for (let s = 1900; s < 4040; s += 26 + R() * 30) for (const sd of [-1, 1]) { const dep = 26 + R() * 30; tower(s, sd * (ROADW + 26 + dep / 2 + R() * 90), 22 + R() * 26, dep, 40 + R() * R() * 230, -4, 0.3 + R() * 0.45, 0.9); }
	for (let s = 5320; s < 7150; s += 60 + R() * 50) for (const sd of [-1, 1]) tower(s, sd * (ROADW + 60 + R() * 60), 60 + R() * 50, 36 + R() * 20, 12 + R() * 10, 0, 0.06, 0.7);
	// the skyline on both shores, far away
	for (let i = 0; i < 520; i++) { const s = R() * LENGTH, sd = R() < 0.5 ? -1 : 1, far = 240 + R() * 620; tower(s, sd * far, 30 + R() * 50, 30 + R() * 50, 50 + R() * R() * 330, -6, 0.25 + R() * 0.4, 0.75); }
	const bMesh = new THREE.InstancedMesh(bGeo, bMat, bm.length); bm.forEach((m, i) => bMesh.setMatrixAt(i, m)); bGeo.setAttribute("aP", new THREE.InstancedBufferAttribute(new Float32Array(bp), 3)); bMesh.frustumCulled = false; scene.add(bMesh);

	// ---- neon ----
	const NEON = [["ORBIT", "#ff3d9a"], ["HALO BAR", "#22e6ff"], ["24H", "#ffd23a"], ["VOLT", "#8cff5a"], ["ECHO HOTEL", "#ff6a2a"], ["NOODLES", "#ff3d5a"], ["KARAOKE", "#b07bff"], ["MERIDIAN", "#5dffb0"], ["ARCADE", "#22a6ff"], ["OPEN LATE", "#ff4df0"]];
	const neonMats = NEON.map(([t, c]) => new THREE.MeshBasicMaterial({ map: signTex(t, c, "rgba(4,4,8,0.92)"), toneMapped: false, color: new THREE.Color(1.9, 1.9, 1.9) }));
	const plane = new THREE.PlaneGeometry(1, 1), neonLists = NEON.map(() => []), streak = [], streakCol = [];
	for (let s = 30; s < 1860; s += 34 + R() * 30) for (const sd of [-1, 1]) { if (R() < 0.3) continue; const k = Math.floor(R() * NEON.length), y = 5 + R() * 11, w = 7 + R() * 6; neonLists[k].push(at(s, sd * (ROADW + 9.5), y, sd > 0 ? 2.25 : -2.25, w, w * 0.31, 1)); streak.push(at(s, sd * (ROADW - 2.2), 0.04, 0, 9, 1, 3.5, true)); streakCol.push(NEON[k][1]); }
	for (let s = 1960; s < 4000; s += 190 + R() * 120) { const k = Math.floor(R() * NEON.length), sd = R() < 0.5 ? -1 : 1; neonLists[k].push(at(s, sd * (ROADW + 9), 11, sd > 0 ? Math.PI * 0.62 : -Math.PI * 0.62, 20, 6.2, 1)); }
	neonLists.forEach((l, k) => l.length && scene.add(inst(plane, Object.assign(neonMats[k], { side: THREE.DoubleSide }), l)));

	// ---- street lamps: a real pool of light on the road and a few real lights that follow you ----
	const lampGeo = new THREE.CylinderGeometry(0.09, 0.14, 1, 8), headGeo = new THREE.BoxGeometry(0.5, 0.14, 1.5), poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.6, metalness: 0.6 });
	const poles = [], arms = [], heads = [[], [], []], pools = [[], [], []], flare = [[], [], []];
	const LAMPCOL = [0xfff0d8, 0xffa040, 0xbfe6ff];
	const lamp = (s, sd, kind, h = 9.5) => { poles.push(at(s, sd * (ROADW + 1.3), h / 2 - 0.3, 0, 1, h, 1)); arms.push(at(s, sd * (ROADW - 0.3), h - 0.2, 0, 3.4, 0.1, 0.1)); heads[kind].push(at(s, sd * (ROADW - 2.1), h - 0.28, Math.PI / 2)); pools[kind].push(at(s, sd * (ROADW - 3.6), 0.035, 0, 12, 1, 17, true)); frame(s, sd * (ROADW - 2.1), F); flare[kind].push(F.x, F.y + h - 0.4, F.z); world.lamps.push({ s, x: F.x, y: F.y + h - 0.6, z: F.z, kind }); };
	for (let s = 20; s < 1900; s += 38) lamp(s, (s / 38) % 2 < 1 ? -1 : 1, 0);
	for (let s = 1920; s < 4030; s += 46) { lamp(s, -1, 1, 11); lamp(s + 23, 1, 1, 11); }
	for (let s = 5290; s < 7120; s += 52) lamp(s, (s / 52) % 2 < 1 ? 1 : -1, 1, 12);
	for (let s = 7130; s < LENGTH; s += 40) { if (s > BASCULE[0] - 30 && s < BASCULE[3] + 30) continue; lamp(s, -1, 2, 10); lamp(s, 1, 2, 10); }
	scene.add(inst(lampGeo, poleMat, poles)); scene.add(inst(new THREE.BoxGeometry(1, 1, 1), poleMat, arms));
	const poolTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.5, "rgba(255,255,255,.16)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
	const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
	LAMPCOL.forEach((c, k) => { if (!heads[k].length) return;
		scene.add(inst(headGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.6), toneMapped: false }), heads[k]));
		const pm = inst(flat, new THREE.MeshBasicMaterial({ map: poolTex, color: new THREE.Color(c).multiplyScalar(0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), pools[k]); pm.renderOrder = 2; scene.add(pm);
		const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(flare[k], 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, color: c, size: k === 2 ? 2.1 : 2.8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 })); p.frustumCulled = false; scene.add(p); world.flares.push(p); });
	// neon bleeding onto the wet road
	{ const m = inst(flat, new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, opacity: 0.55 }), streak, { colors: streakCol }); m.renderOrder = 2; scene.add(m); }

	// ---- overhead signs ----
	const gantry = (s, text, col = "#f4f4f4", bg = "#0b5a36") => { const g = new THREE.Group(), legs = new THREE.BoxGeometry(0.4, 8, 0.4); for (const sd of [-1, 1]) { const l = new THREE.Mesh(legs, poleMat); l.position.set(sd * (ROADW + 1.4), 4, 0); g.add(l); } const beam = new THREE.Mesh(new THREE.BoxGeometry(ROADW * 2 + 3.2, 0.5, 0.5), poleMat); beam.position.y = 8; g.add(beam);
		const sign = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.1), new THREE.MeshBasicMaterial({ map: signTex(text, col, bg, 1024, 244, 120), toneMapped: false, color: new THREE.Color(0.75, 0.75, 0.75) })); sign.position.set(0, 6.6, -0.3); sign.rotation.y = Math.PI; g.add(sign); g.applyMatrix4(at(s, 0, Math.max(0, ground(s, 0)))); scene.add(g); return g; };
	gantry(1780, "EXPRESSWAY  ↑"); gantry(2900, "HARBOR TUNNEL  1 km"); gantry(3880, "HARBOR TUNNEL  ↑"); gantry(5330, "DOCKYARDS"); gantry(6060, "ROADWORKS  → RAMP", "#101010", "#ffb21a"); gantry(7080, "MERIDIAN BRIDGE"); gantry(7700, "BRIDGE CLOSED", "#fff", "#b3121e"); gantry(7900, "BRIDGE OPENING", "#fff", "#b3121e");
	const finish = gantry(FINISH, "CITY LIMIT", "#0a0a0a", "#5dffb0");
	{ const chk = canvasTex(256, 32, (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? "#fff" : "#111"; x.fillRect(i * 16, j * 16, 16, 16); } }); const m = new THREE.Mesh(new THREE.PlaneGeometry(ROADW * 2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: chk, polygonOffset: true, polygonOffsetFactor: -3 })); m.applyMatrix4(at(FINISH, 0, 0.03, 0, 1, 1, 1, true)); scene.add(m); }

	// ---- the tunnel ----
	{ const tile = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.32, metalness: 0.1, side: THREE.BackSide, envMapIntensity: 0.25 });
		const sec = () => { const o = [], w = ROADW + 0.95, n = 14; for (let j = 0; j <= n; j++) { const a = Math.PI * (j / n); o.push([-Math.cos(a) * w * (1 + 0.04 * Math.sin(a)), 0.2 + Math.sin(a) * 6.6 + (j === 0 || j === n ? -1 : 0), j / n * 6]); } return o; };
		scene.add(new THREE.Mesh(ribbon(TUNNEL[0], TUNNEL[1], sec, 3), tile));
		const strips = [], cols = []; for (let s = TUNNEL[0] + 6; s < TUNNEL[1]; s += 9) for (const sd of [-1, 1]) { strips.push(at(s, sd * 4.6, 6.0, 0, 0.5, 0.08, 4.6)); }
		scene.add(inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(2.4), toneMapped: false }), strips));
		for (let s = TUNNEL[0] + 10; s < TUNNEL[1]; s += 18) { frame(s, 0, F); world.lamps.push({ s, x: F.x, y: F.y + 5.6, z: F.z, kind: 1, tunnel: true }); }
		const st = [], sc = []; for (let s = TUNNEL[0] + 6; s < TUNNEL[1]; s += 9) { st.push(at(s, 0, 0.035, 0, 13, 1, 8, true)); }
		const pm = inst(flat, new THREE.MeshBasicMaterial({ map: poolTex, color: new THREE.Color(0xffa040).multiplyScalar(0.42), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), st); pm.renderOrder = 2; scene.add(pm);
		// portals
		for (const [s, yaw] of [[TUNNEL[0], 0], [TUNNEL[1], 0]]) { const g = new THREE.Group(), face = new THREE.Shape(); face.moveTo(-26, -6); face.lineTo(26, -6); face.lineTo(26, 20); face.lineTo(-26, 20); face.lineTo(-26, -6); const hole = new THREE.Path(), w = ROADW + 0.95; hole.moveTo(-w, -6); for (let j = 0; j <= 16; j++) { const a = Math.PI * (j / 16); hole.lineTo(-Math.cos(a) * w, 0.2 + Math.sin(a) * 6.6); } hole.lineTo(w, -6); hole.lineTo(-w, -6); face.holes.push(hole);
			const wall = new THREE.Mesh(new THREE.ShapeGeometry(face), new THREE.MeshStandardMaterial({ color: 0x4a4c52, roughness: 0.8, side: THREE.DoubleSide })); g.add(wall);
			const trim = new THREE.Mesh(new THREE.TorusGeometry(ROADW + 1.4, 0.22, 6, 24, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(2.2), toneMapped: false })); trim.scale.y = 6.9 / (ROADW + 1.4); trim.position.y = 0.2; g.add(trim);
			g.applyMatrix4(at(s, 0, 0)); scene.add(g); }
	}

	// ---- the docks ----
	{ const cGeo = new THREE.BoxGeometry(2.5, 2.7, 12.2), cm = [], cc = [], PAL = [0x8a2a1e, 0x1e4a7a, 0x2c6e4a, 0xb5782a, 0x7a7d82, 0x5a2a5a, 0x1f6f78];
		const cMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.35, envMapIntensity: 0.7 });
		for (let s = 5340; s < 7120; s += 15) for (const sd of [-1, 1]) { if (R() < 0.3) continue; const rows = 1 + Math.floor(R() * 3), d0 = ROADW + 5 + R() * 4; for (let r = 0; r < rows; r++) { const hgt = 1 + Math.floor(R() * 4); for (let k = 0; k < hgt; k++) { cm.push(at(s, sd * (d0 + r * 2.9), 1.35 + k * 2.72 - 0.25, R() < 0.06 ? 0.03 : 0)); cc.push(PAL[Math.floor(R() * PAL.length)]); } } }
		scene.add(inst(cGeo, cMat, cm, { colors: cc, shadow: true }));
		// gantry cranes
		const crane = (s, sd) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xc8a020, roughness: 0.5, metalness: 0.5 }); const box = (w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
			for (const x of [-9, 9]) for (const z of [-7, 7]) box(1.1, 38, 1.1, x, 19, z); box(20, 1.6, 1.6, 0, 38, -7); box(20, 1.6, 1.6, 0, 38, 7); box(2, 2, 62, 0, 40, 8); box(1, 14, 1, 0, 47, 0); box(4, 3, 6, 0, 36, 20);
			const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.1), toneMapped: false })); beacon.position.set(0, 54.5, 0); g.add(beacon); world.signs.push(beacon);
			g.applyMatrix4(at(s, sd * (ROADW + 34), -0.25, sd > 0 ? Math.PI / 2 : -Math.PI / 2)); scene.add(g); };
		crane(5500, 1); crane(5900, -1); crane(6300, 1); crane(6650, -1); crane(6950, 1);
		// the kicker ramp, the roadworks it clears, and cones funnelling you to it
		const ramp = new THREE.Shape(); ramp.moveTo(0, 0); ramp.lineTo(KICKER[1] - KICKER[0], 0); ramp.lineTo(KICKER[1] - KICKER[0], 2.7); ramp.lineTo(0, 0);
		const rg = new THREE.ExtrudeGeometry(ramp, { depth: ROADW - 0.4, bevelEnabled: false }); rg.rotateY(-Math.PI / 2); rg.translate(-0.3, 0, 0);
		const rampMesh = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0xffb21a, roughness: 0.5, metalness: 0.3 })); rampMesh.applyMatrix4(at(KICKER[0], 0, 0.01)); rampMesh.castShadow = true; scene.add(rampMesh);
		const jb = [], jc = []; for (let s = KICKER[1] + 4; s < KICKER[1] + 34; s += 2.4) for (const d of [1.2, 3.6, 6.2]) { if (R() < 0.35) continue; jb.push(at(s, d + R() * 0.8, 0.5, R() * 0.6, 1, 1, 1)); jc.push(R() < 0.5 ? 0xff7a1a : 0xe8e8e8); }
		scene.add(inst(new THREE.BoxGeometry(0.6, 1, 2.2), new THREE.MeshStandardMaterial({ roughness: 0.6 }), jb, { colors: jc, shadow: true }));
		for (const [s, d, yaw, col] of [[KICKER[1] + 12, 4.4, 0.5, 0xe0a81a], [KICKER[1] + 25, 2.6, -0.3, 0xe0a81a]]) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.4 }); const b = (w, h, dd, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); }; b(2.6, 1.3, 5.6, 0, 1.2, 0); b(2.2, 1.5, 2, 0, 2.5, -1.2); b(0.5, 0.5, 5, 0, 3, 2.6); g.applyMatrix4(at(s, d, 0, yaw)); scene.add(g); }
		const cones = []; for (let s = KICKER[0] - 130; s < KICKER[0] - 4; s += 5) { const t = (s - (KICKER[0] - 130)) / 126; cones.push(at(s, 0.1, 0.36, 0)); if (t < 0.5) cones.push(at(s, -ROADW + 0.6 + t * 2, 0.36, 0)); }
		for (let s = KICKER[1]; s < KICKER[1] + 60; s += 4) cones.push(at(s, 0.1, 0.36, 0));
		scene.add(inst(new THREE.ConeGeometry(0.24, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0xff5a14, roughness: 0.5, emissive: 0x401000 }), cones));
		// floodlight masts
		const fp = []; for (let s = 5400; s < 7100; s += 170) for (const sd of [-1, 1]) { frame(s, sd * (ROADW + 22), F); fp.push(F.x, F.y + 30, F.z); }
		const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, color: 0xfff1d0, size: 15, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 })); p.frustumCulled = false; scene.add(p);
	}

	// ---- the bridge ----
	{ const red = new THREE.MeshStandardMaterial({ color: 0x9a2418, roughness: 0.45, metalness: 0.5, envMapIntensity: 0.9 });
		const towerS = [7500, 8530], topY = 78, deckAt = (s) => { frame(s, 0, F); return F.y; };
		for (const s of towerS) { const g = new THREE.Group(); for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(3.2, topY + 30, 4.4), red); leg.position.set(sd * (ROADW + 3.4), (topY + 30) / 2 - 30, 0); g.add(leg); } for (const y of [16, 44, topY - 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(ROADW * 2 + 8, y > 60 ? 5 : 3, 3.6), red); b.position.y = y; g.add(b); }
			for (const sd of [-1, 1]) { const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.1), toneMapped: false })); beacon.position.set(sd * (ROADW + 3.4), topY + 1, 0); g.add(beacon); world.signs.push(beacon); }
			g.applyMatrix4(at(s, 0, 0)); scene.add(g); }
		// main cables and hangers
		const cableY = (s) => { const [a, b] = towerS, base = deckAt(s); if (s < a) { const t = (s - 7130) / (a - 7130); return base + 3 + (topY - 3) * t * t; } if (s > b) { const t = (LENGTH - 60 - s) / (LENGTH - 60 - b); return base + 3 + (topY - 3) * t * t; } const t = (s - a) / (b - a) * 2 - 1; return base + 5 + (topY - 5) * t * t; };
		const hang = []; for (const sd of [-1, 1]) { const pts = []; for (let s = 7130; s <= LENGTH - 60; s += 10) { frame(s, sd * (ROADW + 3.4), F); pts.push(new THREE.Vector3(F.x, cableY(s) + (F.y - deckAt(s)), F.z)); if (s % 20 === 0 && !(s > BASCULE[0] - 20 && s < BASCULE[3] + 20)) { const cy = cableY(s) - deckAt(s); if (cy > 2) hang.push(at(s, sd * (ROADW + 3.4), cy / 2 + 0.5, 0, 1, cy, 1)); } }
			scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.42, 6), red)); }
		scene.add(inst(new THREE.CylinderGeometry(0.07, 0.07, 1, 5), new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.4, metalness: 0.8 }), hang));
		const lights = []; for (let s = 7140; s < LENGTH - 60; s += 20) for (const sd of [-1, 1]) { frame(s, sd * (ROADW + 3.4), F); lights.push(F.x, cableY(s) + 0.6, F.z); }
		const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lights, 3)); const lp = new THREE.Points(lg, new THREE.PointsMaterial({ map: glow, color: 0xfff0d0, size: 2.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); lp.frustumCulled = false; scene.add(lp);
		// deck edge girders and railing
		for (const sd of [-1, 1]) for (const [a, b] of [[7130, BASCULE[0]], [BASCULE[3], LENGTH]]) scene.add(new THREE.Mesh(ribbon(a, b, () => { const p = [[sd * (ROADW + 0.9), 0.9, 0], [sd * (ROADW + 5.2), 0.9, 0.5], [sd * (ROADW + 5.2), -2.6, 1], [sd * (ROADW - 1), -2.6, 1.5]]; return sd > 0 ? p : p.reverse(); }, 12, 6), red));
		// warning lights at the opening
		const wl = []; for (const s of [BASCULE[0] - 60, BASCULE[0] - 30, BASCULE[0] - 4]) for (const sd of [-1, 1]) { frame(s, sd * (ROADW + 0.6), F); const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.25, 0.1), toneMapped: false })); b.position.set(F.x, F.y + Math.max(0, ground(s, 0)) + 1.5, F.z); scene.add(b); world.signs.push(b); }
	}

	// ---- trackside cameras for the cinematic view ----
	for (let s = 60; s < LENGTH; s += 170) { const sd = (s / 170) % 2 < 1 ? 1 : -1, tun = s > TUNNEL[0] && s < TUNNEL[1]; frame(s, sd * (tun ? ROADW - 0.6 : ROADW + 5.5), F); world.cams.push({ s, x: F.x, y: F.y + Math.max(0, ground(s, 0)) + (tun ? 1.2 : 2.2 + rnd(s) * 7), z: F.z }); }

	world.update = (t, cam) => { sky.position.copy(cam.position); sky.material.uniforms.uT.value = t; bMat.uniforms.uT.value = t; waterN.offset.set(t * 0.004, t * 0.007); const on = Math.sin(t * 5) > 0; for (const b of world.signs) b.visible = on; };
	world.finish = finish; world.lamps.sort((a, b) => a.s - b.s);
	return world;
}

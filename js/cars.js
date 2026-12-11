// Cars. Bodies are lofted from cross-sections so they have real curvature for the paint to reflect on.
import * as THREE from "three";

// Skin a body through stations [z, halfWidth, bottom, top], rear to front. Each cross-section is a rounded box.
function loft(st, n = 30, pw = 3.2) {
	const pos = [], uv = [], idx = [], m = st.length, e = 2 / pw;
	for (let i = 0; i < m; i++) { const [z, hw, yb, yt] = st[i], yc = (yb + yt) / 2, hh = (yt - yb) / 2;
		for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(hw * Math.sign(c) * Math.abs(c) ** e, yc + hh * Math.sign(s) * Math.abs(s) ** e, z); uv.push(j / n, i / (m - 1)); } }
	for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
	const cap = (i, front) => { const [z, , yb, yt] = st[i], k = pos.length / 3; pos.push(0, (yb + yt) / 2, z); uv.push(0.5, front ? 1 : 0); for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; if (front) idx.push(k, a, a + 1); else idx.push(k, a + 1, a); } };
	cap(0, false); cap(m - 1, true);
	const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

const SHAPES = {
	// a low fastback coupe: the car you drive
	coupe: { len: 4.56, wid: 1.96, wheelZ: 1.36, wheelX: 0.86, wheelR: 0.345,
		body: [[-2.28, 0.72, 0.44, 0.66], [-2.2, 0.78, 0.32, 0.78], [-1.95, 0.93, 0.25, 0.87], [-1.35, 0.975, 0.2, 0.9], [-0.6, 0.965, 0.2, 0.86], [0.2, 0.955, 0.2, 0.82], [0.9, 0.955, 0.2, 0.76], [1.5, 0.945, 0.22, 0.7], [1.95, 0.87, 0.26, 0.64], [2.2, 0.7, 0.32, 0.56], [2.28, 0.42, 0.4, 0.5]],
		cabin: [[-1.72, 0.46, 0.8, 0.9], [-1.3, 0.66, 0.78, 1.04], [-0.7, 0.74, 0.76, 1.19], [-0.1, 0.745, 0.74, 1.22], [0.4, 0.72, 0.72, 1.12], [0.98, 0.64, 0.7, 0.8]] },
	// a heavier four-door: the cars that chase you
	sedan: { len: 4.9, wid: 1.98, wheelZ: 1.46, wheelX: 0.87, wheelR: 0.36,
		body: [[-2.45, 0.8, 0.46, 0.76], [-2.36, 0.86, 0.34, 0.88], [-2.0, 0.965, 0.27, 0.95], [-1.3, 0.985, 0.24, 0.96], [-0.4, 0.985, 0.24, 0.94], [0.5, 0.98, 0.24, 0.92], [1.2, 0.975, 0.24, 0.88], [1.8, 0.95, 0.27, 0.84], [2.2, 0.86, 0.32, 0.78], [2.4, 0.7, 0.38, 0.7], [2.46, 0.5, 0.44, 0.62]],
		cabin: [[-1.6, 0.6, 0.88, 1.0], [-1.25, 0.74, 0.86, 1.3], [-0.6, 0.78, 0.84, 1.42], [0.1, 0.78, 0.84, 1.42], [0.55, 0.75, 0.82, 1.3], [1.15, 0.68, 0.8, 0.92]] },
	hatch: { len: 4.1, wid: 1.84, wheelZ: 1.24, wheelX: 0.8, wheelR: 0.33,
		body: [[-2.05, 0.78, 0.44, 0.86], [-1.96, 0.84, 0.32, 0.95], [-1.6, 0.9, 0.26, 0.98], [-0.8, 0.915, 0.24, 0.97], [0.2, 0.915, 0.24, 0.93], [0.95, 0.91, 0.24, 0.88], [1.5, 0.88, 0.27, 0.82], [1.85, 0.78, 0.32, 0.74], [2.02, 0.6, 0.38, 0.66], [2.06, 0.42, 0.44, 0.58]],
		cabin: [[-1.92, 0.7, 0.9, 1.1], [-1.6, 0.76, 0.88, 1.4], [-0.8, 0.78, 0.86, 1.46], [0.0, 0.77, 0.86, 1.45], [0.45, 0.74, 0.84, 1.32], [1.0, 0.66, 0.82, 0.9]] },
	suv: { len: 4.95, wid: 2.06, wheelZ: 1.5, wheelX: 0.9, wheelR: 0.42,
		body: [[-2.47, 0.86, 0.6, 1.02], [-2.38, 0.94, 0.46, 1.12], [-1.9, 1.01, 0.4, 1.14], [-1.0, 1.02, 0.38, 1.12], [0.1, 1.02, 0.38, 1.1], [1.0, 1.015, 0.38, 1.06], [1.7, 0.99, 0.4, 1.02], [2.15, 0.92, 0.44, 0.96], [2.4, 0.78, 0.5, 0.88], [2.48, 0.56, 0.58, 0.8]],
		cabin: [[-2.3, 0.8, 1.06, 1.3], [-1.9, 0.86, 1.04, 1.7], [-0.9, 0.88, 1.02, 1.76], [0.0, 0.87, 1.02, 1.75], [0.5, 0.84, 1.0, 1.6], [1.15, 0.76, 0.98, 1.08]] },
	van: { len: 5.3, wid: 2.1, wheelZ: 1.65, wheelX: 0.92, wheelR: 0.38,
		body: [[-2.65, 0.9, 0.5, 2.0], [-2.58, 1.02, 0.42, 2.12], [-1.6, 1.04, 0.4, 2.14], [0.6, 1.04, 0.4, 2.14], [1.3, 1.03, 0.4, 2.05], [1.9, 1.0, 0.42, 1.5], [2.35, 0.94, 0.46, 1.1], [2.6, 0.8, 0.5, 0.96], [2.66, 0.6, 0.56, 0.86]],
		cabin: [[1.2, 0.9, 1.3, 1.96], [1.7, 0.92, 1.2, 1.9], [2.05, 0.9, 1.12, 1.42], [2.3, 0.84, 1.06, 1.14]] },
};
const geoCache = new Map(), geo = (k, f) => { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k); };
const matCache = new Map();
export function paint(color, o = {}) {
	const k = color + JSON.stringify(o); if (!matCache.has(k)) matCache.set(k, new THREE.MeshPhysicalMaterial({ color, metalness: o.metal === undefined ? 0.55 : o.metal, roughness: o.rough === undefined ? 0.34 : o.rough, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 }));
	return matCache.get(k);
}
const M = {
	glass: new THREE.MeshPhysicalMaterial({ color: 0x06090d, metalness: 0.2, roughness: 0.04, envMapIntensity: 2.2, clearcoat: 1 }),
	trim: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.55, metalness: 0.4 }),
	tire: new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.92 }),
	rim: new THREE.MeshStandardMaterial({ color: 0xb9bec8, roughness: 0.22, metalness: 1, envMapIntensity: 1.6 }),
	rimDark: new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.3, metalness: 1, envMapIntensity: 1.4 }),
	chrome: new THREE.MeshStandardMaterial({ color: 0xdfe3ea, roughness: 0.12, metalness: 1, envMapIntensity: 2 }),
	disc: new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.4, metalness: 0.9 }),
	shadow: null, glow: null,
};
function softTex(inner, outer) { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(0.55, inner.replace(/[\d.]+\)$/, "0.5)")); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const shadowTex = () => (M.shadow || (M.shadow = softTex("rgba(0,0,0,0.85)", "rgba(0,0,0,0)")));
const glowTex = () => (M.glow || (M.glow = softTex("rgba(255,255,255,1)", "rgba(255,255,255,0)")));

function wheel(r, dark) {
	const g = new THREE.Group(), w = 0.27;
	const tire = new THREE.Mesh(geo("tire", () => new THREE.CylinderGeometry(1, 1, 1, 28).rotateZ(Math.PI / 2)), M.tire); tire.scale.set(w, r, r); g.add(tire);
	const rim = new THREE.Mesh(geo("rim", () => new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).rotateZ(Math.PI / 2)), dark ? M.rimDark : M.rim); rim.scale.set(w + 0.012, r * 0.7, r * 0.7); g.add(rim);
	const hub = new THREE.Mesh(geo("hub", () => new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2)), dark ? M.rimDark : M.rim); hub.scale.set(w + 0.02, r * 0.17, r * 0.17); g.add(hub);
	for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(geo("spoke", () => new THREE.BoxGeometry(1, 1, 1)), dark ? M.rimDark : M.rim); sp.scale.set(w + 0.016, r * 0.64, r * 0.11); sp.rotation.x = (i / 5) * Math.PI * 2; sp.position.set(0, Math.cos(sp.rotation.x) * r * 0.36, Math.sin(sp.rotation.x) * r * 0.36); g.add(sp); }
	const disc = new THREE.Mesh(geo("hub"), M.disc); disc.scale.set(0.04, r * 0.52, r * 0.52); g.add(disc);
	g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
	return g;
}
const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo("box", () => new THREE.BoxGeometry(1, 1, 1)), mat); m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m; };
const lightMat = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });

// kind: coupe | sedan | hatch | suv | van | truck.  o: { color, police, hero, underglow }
export function makeCar(kind, o = {}) {
	const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
	const out = { g: car, body, wheels: [], front: [], kind, len: 4.6, wid: 1.96 };
	if (kind === "truck") {
		out.len = 9.4; out.wid = 2.5;
		const cabM = paint(o.color || 0x9a2a1e), boxM = new THREE.MeshStandardMaterial({ color: o.box || 0xd8d8d2, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.8 });
		box(2.4, 2.3, 2.2, cabM, 0, 1.75, 3.5, body).castShadow = true; box(2.3, 1.0, 0.1, M.glass, 0, 2.3, 4.61, body); box(2.5, 3.0, 6.8, boxM, 0, 2.2, -1.2, body).castShadow = true; box(2.3, 0.5, 9.0, M.trim, 0, 0.75, 0, body);
		for (const x of [-0.85, 0.85]) { box(0.36, 0.2, 0.06, lightMat(3, 2.8, 2.3), x, 0.95, 4.62, body); out.tail = out.tail || []; out.tail.push(box(0.3, 0.3, 0.06, lightMat(1.6, 0.05, 0.03), x, 1.0, -4.62, body)); }
		for (const z of [3.4, -2.6, -3.7]) for (const sx of [-1, 1]) { const w = wheel(0.5, true); w.position.set(sx * 1.05, 0.5, z); car.add(w); out.wheels.push(w); if (z > 0) out.front.push(w); }
	} else {
		const S = SHAPES[kind], col = o.color === undefined ? 0xc8102e : o.color, pm = o.matte ? paint(col, { metal: 0.3, rough: 0.5 }) : paint(col);
		out.len = S.len; out.wid = S.wid; out.paint = pm;
		const b = new THREE.Mesh(geo("body" + kind, () => loft(S.body)), pm); b.castShadow = true; body.add(b);
		const cab = new THREE.Mesh(geo("cab" + kind, () => loft(S.cabin, 26, 2.7)), M.glass); cab.castShadow = true; body.add(cab); out.cabin = cab;
		const zf = S.len / 2, zr = -S.len / 2, hw = S.wid / 2, top = S.body[Math.floor(S.body.length / 2)][3];
		// wheel arches read as dark openings
		for (const sx of [-1, 1]) for (const z of [S.wheelZ, -S.wheelZ]) { const a = new THREE.Mesh(geo("arch", () => new THREE.CircleGeometry(1, 20)), M.trim); a.scale.setScalar(S.wheelR + 0.075); a.position.set(sx * (hw * 0.985), S.wheelR + 0.01, z); a.rotation.y = sx * Math.PI / 2; body.add(a); }
		box(hw * 1.9, 0.07, 0.3, M.trim, 0, 0.23, zf - 0.16, body); box(hw * 1.86, 0.16, 0.34, M.trim, 0, 0.3, zr + 0.14, body);                       // splitter, diffuser
		for (const sx of [-1, 1]) { box(0.06, 0.1, S.wheelZ * 2 - S.wheelR * 2 - 0.16, M.trim, sx * hw * 0.99, 0.24, 0, body); const mi = box(0.15, 0.085, 0.1, M.trim, sx * (hw + 0.04), top + 0.08, S.cabin[S.cabin.length - 2][0] + 0.2, body); mi.castShadow = true; }
		{ const n = S.body[S.body.length - 1]; box(n[1] * 1.5, (n[3] - n[2]) * 0.55, 0.04, M.trim, 0, (n[2] + n[3]) / 2, zf, body); }                                                                                // grille
		// lights
		out.head = []; out.tail = [];
		{ const n = S.body[S.body.length - 2]; for (const sx of [-1, 1]) { const h = box(0.3, 0.07, 0.1, lightMat(3.2, 3.0, 2.6), sx * n[1] * 0.74, (n[2] + n[3]) / 2 + 0.035, n[0] + 0.035, body); h.rotation.y = sx * 0.7; out.head.push(h); } }
		const r0 = S.body[0], bar = box(r0[1] * 1.84, 0.045, 0.06, lightMat(1.6, 0.05, 0.03), 0, r0[3] - 0.055, zr + 0.012, body); out.tail.push(bar); out.tailMat = bar.material;
		box(0.36, 0.1, 0.02, new THREE.MeshStandardMaterial({ color: 0x6f6a4a, roughness: 0.7 }), 0, (S.body[0][2] + S.body[0][3]) / 2 - 0.03, zr - 0.004, body);
		for (const sx of [-1, 1]) { const ex = new THREE.Mesh(geo("exh", () => new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2)), M.chrome); ex.scale.set(0.055, 0.055, 0.2); ex.position.set(sx * 0.46, 0.3, zr + 0.02); body.add(ex); }
		for (const sx of [-1, 1]) for (const z of [S.wheelZ, -S.wheelZ]) { const piv = new THREE.Group(), w = wheel(S.wheelR, !!o.police || kind === "coupe"); piv.position.set(sx * S.wheelX, S.wheelR, z); piv.add(w); car.add(piv); out.wheels.push(w); if (z > 0) out.front.push(piv); }
		if (o.hero) {
			// wing, intake and the afterburners
			box(1.62, 0.035, 0.3, pm, 0, 1.03, zr + 0.34, body).castShadow = true; for (const sx of [-1, 1]) { box(0.035, 0.2, 0.22, M.trim, sx * 0.62, 0.93, zr + 0.36, body); box(0.03, 0.13, 0.34, pm, sx * 0.81, 1.0, zr + 0.34, body); }
			box(0.34, 0.02, 0.26, M.trim, 0, 0.752, 1.3, body);
			out.flames = []; for (const sx of [-1, 1]) { const f = new THREE.Mesh(geo("flame", () => new THREE.ConeGeometry(1, 1, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.4, 4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); f.scale.set(0.07, 0.07, 0.01); f.position.set(sx * 0.46, 0.3, zr - 0.08); body.add(f); out.flames.push(f); }
			// cockpit, only shown from the driver's seat
			const cp = new THREE.Group(); cp.visible = false; body.add(cp); out.cockpit = cp;
			const dashM = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9, envMapIntensity: 0.15 }), softM = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.6, envMapIntensity: 0.4 });
			box(1.56, 0.06, 2.1, new THREE.MeshBasicMaterial({ color: 0x020203 }), 0, 0.885, -0.5, cp);                                                   // cabin floor and sills
			for (const sx of [-1, 1]) box(0.06, 0.2, 2.0, dashM, sx * 0.77, 0.95, -0.4, cp);
			box(1.56, 0.2, 0.52, softM, 0, 0.79, 0.82, cp); box(0.38, 0.08, 0.2, softM, 0.36, 0.92, 0.68, cp);  // dash and binnacle
			const cluster = box(0.2, 0.04, 0.01, lightMat(0.04, 0.3, 0.26), 0.36, 0.925, 0.575, cp); out.cluster = cluster;
			box(0.18, 0.11, 0.01, lightMat(0.02, 0.07, 0.11), -0.02, 0.86, 0.555, cp);                              // centre screen
			const sw = new THREE.Group(); sw.position.set(0.36, 0.83, 0.47); sw.rotation.x = -0.42; cp.add(sw); out.steering = sw;
			sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 8, 28), softM)); box(0.3, 0.035, 0.02, softM, 0, 0, 0, sw); box(0.035, 0.16, 0.02, softM, 0, -0.08, 0, sw);
			for (const sx of [-1, 1]) { const pl = box(0.06, 0.6, 0.06, dashM, sx * 0.71, 1.0, 0.7, cp); pl.rotation.x = -0.92; pl.rotation.z = sx * 0.18; }
			box(1.42, 0.05, 0.07, dashM, 0, 1.2, 0.3, cp);                                                  // roof lining
		}
		if (o.police) {
			// light bar, push bar, livery
			const lb = box(1.1, 0.09, 0.28, M.trim, 0, S.cabin[2][3] + 0.03, -0.3, body); out.strobeR = box(0.5, 0.1, 0.24, lightMat(3, 0.1, 0.1), -0.28, S.cabin[2][3] + 0.09, -0.3, body); out.strobeB = box(0.5, 0.1, 0.24, lightMat(0.1, 0.3, 3.2), 0.28, S.cabin[2][3] + 0.09, -0.3, body);
			box(1.3, 0.5, 0.07, M.trim, 0, 0.56, zf + 0.06, body); for (const sx of [-1, 1]) box(0.07, 0.62, 0.07, M.trim, sx * 0.42, 0.6, zf + 0.1, body);
			for (const sx of [-1, 1]) box(0.02, 0.34, 1.6, new THREE.MeshStandardMaterial({ color: 0xe9e9e9, roughness: 0.4, metalness: 0.3 }), sx * (hw * 0.995), 0.6, -0.1, body);
		}
	}
	// soft contact shadow, and light spilling from the lamps onto the road
	const sh = new THREE.Mesh(geo("flat", () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -3 })); sh.scale.set(out.wid * 1.5, 1, out.len * 1.35); sh.position.y = 0.03; sh.renderOrder = 3; car.add(sh); out.shadow = sh;
	const spill = (r, g, b, z, sz, op) => { const m = new THREE.Mesh(geo("flat"), new THREE.MeshBasicMaterial({ map: glowTex(), color: new THREE.Color(r, g, b), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, polygonOffset: true, polygonOffsetFactor: -4 })); m.scale.set(sz * 0.8, 1, sz); m.position.set(0, 0.04, z); m.renderOrder = 4; car.add(m); return m; };
	out.tailSpill = spill(1, 0.05, 0.03, -out.len / 2 - 1.2, 3.4, 0.22); out.headSpill = spill(1, 0.95, 0.8, out.len / 2 + 5, 12, 0.24);
	if (o.underglow) { out.under = spill(0.1, 0.9, 1, 0, 5.6, 0.5); out.under.scale.set(2.9, 1, 5.6); }
	return out;
}
export const CAR_KINDS = ["sedan", "hatch", "suv", "van", "sedan", "hatch"];
export const TRAFFIC_COLORS = [0x8f9296, 0x1d2a44, 0x6a1a1c, 0xd6d6d2, 0x101114, 0x2c4a3a, 0x9a8a5a, 0x3a5a8a, 0xb8b9bd, 0x4a2a5a];

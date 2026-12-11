// HEATLINE: the run itself. Handling, traffic, the units that hunt you, cameras, and everything on screen.
import * as THREE from "three";
import { LANE, LANES, ROADW, LENGTH, FINISH, DISTRICTS, TUNNEL, BASCULE, KICKER, districtAt, laneD, frame, curvature, ground, slope, buildWorld } from "./track.js";
import { makeCar, CAR_KINDS, TRAFFIC_COLORS } from "./cars.js";
import { makeEnvironment, makeComposer, Particles, makeRain } from "./fx.js";
import { Sound } from "./audio.js";

const QS = new URLSearchParams(location.search), quality = QS.get("q") === "low" ? "low" : "high", hi = quality === "high", WARP = Math.max(1, +(QS.get("warp") || 1)), AUTO = QS.has("auto");
const $ = (id) => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, rand = (a, b) => a + Math.random() * (b - a);

// ---------- renderer ----------
const canvas = $("view"), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, hi ? 1.5 : 1.1)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.shadowMap.enabled = hi; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0b0a14, 0.0026);
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.12, 2600);
scene.environment = makeEnvironment(renderer); scene.environmentIntensity = 0.9;
scene.add(new THREE.HemisphereLight(0x7088c8, 0x0a0a12, 0.5));
const moon = new THREE.DirectionalLight(0xa9c2ff, 1.1); moon.castShadow = hi; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 }); scene.add(moon, moon.target);
const head = new THREE.SpotLight(0xfff1dc, 300, 150, 0.5, 0.7, 1.5); scene.add(head, head.target);
const lampLights = []; for (let i = 0; i < (hi ? 3 : 1); i++) { const l = new THREE.PointLight(0xffe0b0, 0, 46, 1.6); scene.add(l); lampLights.push(l); }
const strobeR = new THREE.PointLight(0xff2020, 0, 46, 1.5), strobeB = new THREE.PointLight(0x2050ff, 0, 46, 1.5), fire = new THREE.PointLight(0xff7a20, 0, 70, 1.4); scene.add(strobeR, strobeB, fire);
const world = buildWorld(scene, quality); world.lamps.sort((a, b) => a.s - b.s);
const { composer, lens } = makeComposer(renderer, scene, camera, hi);
const fx = new Particles(scene), rain = makeRain(scene, hi ? 1700 : 700), sound = new Sound(); sound.muted = QS.has("mute");

// rear-view mirror: the road behind, drawn into a strip at the top of the screen
const mirrorRT = hi ? new THREE.WebGLRenderTarget(640, 150, { type: THREE.HalfFloatType }) : null, mirrorCam = new THREE.PerspectiveCamera(34, 640 / 150, 0.5, 900);
const overlay = new THREE.Scene(), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mirror = new THREE.Group(); overlay.add(mirror);
ortho.position.z = 0.5;
if (hi) { const fr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x050608, depthTest: false })); fr.scale.set(1.03, 1.12, 1); fr.renderOrder = 1; mirror.add(fr); const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: mirrorRT.texture, depthTest: false, side: THREE.DoubleSide })); q.scale.x = -1; q.renderOrder = 2; mirror.add(q); }

// ---------- cars ----------
const PAINTS = [0xc8102e, 0x0f52ba, 0xf2a900, 0x16a34a, 0xe8e9ec, 0x0c0d10, 0x7c3aed];
let paintIdx = 0; try { paintIdx = +(localStorage.getItem("heatline-paint") || 0) % PAINTS.length; } catch (e) {}
const hero = makeCar("coupe", { hero: true, color: PAINTS[paintIdx], underglow: true }); scene.add(hero.g);
const P = { car: hero, delta: 0, shiftT: 0, slide: 0, latG: 0, s: 14, d: laneD(1), V: 0, psi: 0, th: 0, vd: 0, y: 0, vy: 0, air: false, hp: 100, nitro: 0.6, steer: 0, mass: 1.3, len: hero.len, wid: hero.wid, drift: false, driftT: 0, airT: 0, overPit: false, gear: 1, rpm: 0, boost: 0, scrape: 0 };
const F = {}, F2 = {}, v3 = new THREE.Vector3(), v3b = new THREE.Vector3();
const trafficPool = []; for (let i = 0; i < (hi ? 34 : 22); i++) { const kind = i % 9 === 0 ? "truck" : i % 9 === 4 ? "van" : CAR_KINDS[i % CAR_KINDS.length]; const car = makeCar(kind, { color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length], box: i % 2 ? 0xd8d8d2 : 0x2a4a6a }); car.g.visible = false; scene.add(car.g); trafficPool.push({ car, active: false, kind, len: car.len, wid: car.wid, mass: kind === "truck" ? 4.5 : kind === "van" ? 2 : kind === "suv" ? 1.7 : 1.2 }); }
const unitPool = []; for (let i = 0; i < 7; i++) { const suv = i === 3, car = makeCar(suv ? "suv" : "sedan", { color: 0x08090b, police: true }); car.g.visible = false; scene.add(car.g); unitPool.push({ car, active: false, len: car.len, wid: car.wid, suv, block: i > 3 }); }
const NAMES = ["Unit 7", "Unit 12", "Unit 31", "Bruiser 4", "Unit 19", "Unit 22", "Unit 40"];
let traffic = [], units = [], blocks = [];

// ---------- run state ----------
let mode = "title", view = 0, lookBack = false, runT = 0, score = 0, combo = 0, comboT = 0, nearMisses = 0, takedowns = 0, topSpeed = 0, checkpoint = 0, district = 0, pursuit = false, spawnT = 4, bustT = 0, shake = 0, hitFlash = 0, slowmo = 0, timeScale = 1, jumped = false, won = false, failCount = 0, fireT = 0, fwT = 0, camYaw = 0, camY = 0, cine = null, events = [], lastGear = 1;
const VIEWS = ["Chase camera", "Low chase", "Bonnet", "Cockpit", "Trackside cinema"];
try { view = +(localStorage.getItem("heatline-view") || 0) % VIEWS.length; } catch (e) {}
const keys = {}, inp = { gas: 0, brake: 0, steer: 0, hand: false, nitro: false };

function resetRun(from = 0) {
	for (const t of traffic) { t.active = false; t.car.g.visible = false; } for (const u of [...units, ...blocks]) { u.active = false; u.car.g.visible = false; } traffic = []; units = []; blocks = [];
	Object.assign(P, { s: from === 0 ? 14 : DISTRICTS[from].from + 12, d: laneD(1), V: from === 0 ? 0 : 34, psi: 0, th: 0, vd: 0, delta: 0, gear: 1, y: 0, vy: 0, air: false, hp: 100, nitro: from === 0 ? 0.6 : 0.5, steer: 0, drift: false, overPit: false });
	lastHurt = 0; hpSeen = 100; checkpoint = from; district = from; pursuit = from > 0; spawnT = from === 0 ? 5 : 3; bustT = 0; combo = 0; slowmo = 0; timeScale = 1; jumped = false; won = false; fire.intensity = 0;
	if (from === 0) { runT = 0; score = 0; nearMisses = 0; takedowns = 0; topSpeed = 0; failCount = 0; }
	// roadblocks: three cars across the road with one lane left open
	for (const [s, open] of [[3620, 1], [7620, 2]]) if (s > P.s + 60) { let k = 0; for (let lane = 0; lane < LANES; lane++) { if (lane === open) continue; const u = unitPool.filter((x) => x.block)[k++ % 3 + (s > 5000 ? 0 : 0)]; const b = { ...u, car: u.car, active: true, s: s + (lane % 2) * 2.5, d: laneD(lane), V: 0, vd: 0, len: 2.6, wid: 3.9, mass: 3, yaw: lane % 2 ? 1.25 : -1.25, crashed: false, spinV: 0, spin: 0, blockS: s }; blocks.push(b); } }
	events = buildEvents().filter((e) => e.s >= P.s - 1);
	camYaw = 0; cine = null; frame(P.s, P.d, F); camY = F.y;
	showCard(from); updateBlocks();
}
// each roadblock needs its own three car meshes, so the pool is assigned as you approach
function updateBlocks() { const near = blocks.filter((b) => Math.abs(b.blockS - P.s) < 900); const meshes = unitPool.filter((x) => x.block); for (const m of meshes) m.car.g.visible = false; near.slice(0, 3).forEach((b, i) => { b.car = meshes[i].car; b.car.g.visible = true; }); for (const b of blocks) b.shown = near.indexOf(b) > -1 && near.indexOf(b) < 3; }

// ---------- messages ----------
const radioEl = $("radio"); let radioT = 0, voices = [];
try { const load = () => { voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang) && v.localService && /daniel|alex|aaron|reed|eddy|rishi|david|mark|google uk english male|samantha/i.test(v.name)); }; load(); speechSynthesis.addEventListener("voiceschanged", load); } catch (e) {}
function radio(text, who = "Dispatch") { radioEl.firstElementChild.textContent = who; radioEl.lastElementChild.textContent = text; radioEl.style.opacity = 1; radioT = 2.2 + text.length * 0.05;
	if (sound.ctx) { const t = sound.ctx.currentTime; sound.hit(t, 0.06, 0.1, 3000, "bandpass"); sound.hit(t + radioT - 0.3, 0.05, 0.07, 3000, "bandpass"); }
	try { if (!sound.muted && voices.length && WARP === 1) { const u = new SpeechSynthesisUtterance(text); u.voice = voices[who === "Dispatch" ? 0 : Math.min(1, voices.length - 1)]; u.rate = 1.18; u.pitch = who === "Dispatch" ? 0.85 : 1.05; u.volume = 0.6; speechSynthesis.cancel(); speechSynthesis.speak(u); } } catch (e) {} }
function pop(text, small, big) { const d = document.createElement("div"); d.className = "pop" + (big ? " big" : ""); d.textContent = text; if (small) { const s = document.createElement("small"); s.textContent = small; d.appendChild(s); } const box = $("pops"); box.appendChild(d); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => d.remove(), 1300); }
function warn(text, small, secs = 2.5) { const w = $("warn"); w.innerHTML = ""; w.textContent = text; if (small) { const s = document.createElement("small"); s.textContent = small; w.appendChild(s); } w.style.opacity = 1; clearTimeout(warn.t); warn.t = setTimeout(() => (w.style.opacity = 0), secs * 1000); }
function showCard(i) { const c = $("card"); c.querySelector(".eyebrow").textContent = "District " + (i + 1) + " of 5"; c.querySelector("h2").textContent = DISTRICTS[i].name; c.querySelector("p:last-child").textContent = DISTRICTS[i].sub; c.style.opacity = 1; clearTimeout(showCard.t); showCard.t = setTimeout(() => (c.style.opacity = 0), 3600); }
function buildEvents() { return [
	{ s: 20, f: () => radio("All units. Stolen prototype heading north on Fifth. It does not leave the city.") },
	{ s: 330, f: () => warn("BRAKE FOR THE CORNERS", "S to brake  \u00b7  hold Space to drift", 4) },
	{ s: 1900, f: () => radio("Suspect is on the expressway. Unit Twelve, get in front of him.") },
	{ s: 3200, f: () => { radio("Roadblock is set at the interchange."); warn("ROADBLOCK AHEAD", "Find the open lane", 3.5); } },
	{ s: 4000, f: () => radio("He's in the harbor tunnel. Close it at both ends.") },
	{ s: 5300, f: () => radio("He's out. Suspect is in the dockyards, all units.") },
	{ s: 5980, f: () => warn("ROADWORKS", "Right lanes: take the ramp at speed", 3.5) },
	{ s: 7100, f: () => radio("Control, raise the Meridian Bridge. Raise it now.") },
	{ s: 7300, f: () => warn("ROADBLOCK AHEAD", "Find the open lane", 3.5) },
	{ s: 7740, f: () => warn("THE BRIDGE IS OPENING", "Hit the ramp above 160 km/h", 5) },
]; }

// ---------- traffic ----------
const TARGET = [9, 20, 15, 9, 6];
const noTraffic = (s) => (s > 2900 && s < 3700) || s > 7000 || s < 60;
function spawnTraffic() {
	traffic = traffic.filter((t) => { if (t.s < P.s - 150 || t.s > P.s + 900 || t.s > LENGTH - 50) { t.active = false; t.car.g.visible = false; return false; } return true; });
	if (traffic.length >= Math.min(TARGET[district], trafficPool.length)) return;
	const s = P.s + rand(380, 640); if (noTraffic(s)) return;
	let lane = Math.floor(Math.random() * LANES); if (s > KICKER[0] - 160 && s < KICKER[1] + 90) lane = Math.floor(Math.random() * 2);
	if (traffic.some((t) => Math.abs(t.s - s) < 34 && t.lane === lane)) return;
	const want = district === 1 && Math.random() < 0.3 ? "truck" : null, t = trafficPool.find((x) => !x.active && (!want || x.kind === want)) || trafficPool.find((x) => !x.active); if (!t) return;
	Object.assign(t, { active: true, s, lane, d: laneD(lane), V: t.kind === "truck" ? rand(20, 24) : rand(23, 32) - lane * 1.2, vd: 0, crashed: false, spin: 0, spinV: 0, ahead: true, changeT: rand(3, 9), y: 0 }); t.V0 = t.V; t.car.g.visible = true; traffic.push(t);
}
function stepTraffic(dt) { for (const t of traffic) {
	if (t.crashed) { t.V = Math.max(0, t.V - 11 * dt); t.vd *= 1 - 2.2 * dt; t.spin += t.spinV * dt; t.spinV *= 1 - 1.3 * dt; t.d += t.vd * dt; if (Math.abs(t.d) > ROADW - t.wid / 2) { t.d = clamp(t.d, -ROADW + t.wid / 2, ROADW - t.wid / 2); t.vd *= -0.3; } }
	else { let v = t.V0; for (const o of traffic) if (o !== t && Math.abs(o.d - t.d) < 2 && o.s > t.s && o.s - t.s < 22 + t.V) v = Math.min(v, o.V - 1); for (const b of blocks) if (b.s > t.s && b.s - t.s < 120) v = Math.min(v, (b.s - t.s - 14) * 0.4);
		t.V += clamp(Math.max(0, v) - t.V, -14 * dt, 5 * dt); t.changeT -= dt;
		if (t.changeT < 0 && t.kind !== "truck") { t.changeT = rand(5, 12); const nl = clamp(t.lane + (Math.random() < 0.5 ? -1 : 1), 0, LANES - 1), ramp = t.s > KICKER[0] - 200 && t.s < KICKER[1] + 90; if (!(ramp && nl > 1) && !traffic.some((o) => o !== t && o.lane === nl && Math.abs(o.s - t.s) < 26) && !(Math.abs(P.s - t.s) < 30)) t.lane = nl; }
		const dd = laneD(t.lane) - t.d; t.vd = clamp(dd * 1.2, -2.2, 2.2); t.d += t.vd * dt; }
	t.s += t.V * dt / (1 + curvature(t.s) * t.d);
} }

// ---------- the units ----------
const maxUnits = () => (P.s > 7850 ? 0 : [1, 2, 2, 2, 3][district]);
function spawnUnit() { const suvOk = district >= 3 && !units.some((u) => u.suv), m = unitPool.find((x) => !x.active && !x.block && (suvOk ? true : !x.suv)); if (!m) return;
	const lane = Math.floor(Math.random() * LANES), u = Object.assign(m, { active: true, s: Math.max(2, P.s - 115), d: laneD(lane), V: Math.max(30, P.V + 12), vd: 0, hp: m.suv ? 170 : 100, hp0: m.suv ? 170 : 100, mass: m.suv ? 2.4 : 1.5, top: m.suv ? 80 : 86, state: "chase", cool: rand(1, 2), knock: 0, side: Math.random() < 0.5 ? -1 : 1, react: rand(0.7, 1.0), spin: 0, spinV: 0, y: 0, vy: 0, roll: 0, rollV: 0, name: NAMES[unitPool.indexOf(m)], backT: 0, commit: false, gone: false, ramming: false, wt: 0 });
	u.car.g.visible = true; units.push(u); radio(u.name + (units.length > 1 ? " joining pursuit." : " in pursuit. I have eyes on him."), u.name); pursuit = true; }
const obstaclesFor = (u) => [...traffic, ...blocks, ...units.filter((o) => o !== u && o.state !== "wreck")];
function laneClear(u, c, obs) { let near = 1e9; for (const o of obs) { const ds = o.s - u.s; if (ds < -5 || Math.abs(o.d - c) > (o.wid + u.wid) / 2 + 0.45) continue; const look = 9 + Math.max(0, u.V - o.V) * u.react; if (ds < look) near = Math.min(near, ds); } return near; }
function stepUnit(u, dt) {
	const k = curvature(u.s), lim = ROADW - u.wid / 2 - 0.05;
	if (u.state === "wreck" || u.state === "stop" || u.state === "fall") {
		if (u.state === "fall") { u.vy -= 24 * dt; u.y += u.vy * dt; u.roll += dt * 2.4; if (u.y < -26 && !u.gone) { u.gone = true; boom(u, "fell short"); } }
		else { u.V = Math.max(0, u.V - (u.state === "stop" ? 26 : 13) * dt); u.vd *= 1 - 2 * dt; u.spin += u.spinV * dt; u.spinV *= 1 - 1.1 * dt; if (u.state === "wreck") { u.wt += dt; u.y = Math.max(0, 1.6 * Math.sin(Math.min(Math.PI, u.wt * 3))); u.roll += u.rollV * dt; u.rollV *= 1 - 0.8 * dt; if (u.V > 3 && Math.random() < 0.6) { frame(u.s, u.d, F2); fx.smoke(F2.x, F2.y + 1, F2.z, 0, 0, 0.12, 1.5, 1.8); } } }
		u.d = clamp(u.d + u.vd * dt, -lim, lim); u.s += u.V * dt; return; }
	const gap = P.s - u.s, dd = P.d - u.d, obs = obstaclesFor(u); let want, dT, top = u.top + (gap > 70 ? 16 : 0) + (gap > 170 ? 22 : 0);
	// the bridge: everyone brakes for the opening except whoever is right on your tail
	if (u.s > BASCULE[0] - 150 && !u.commit) { if (gap < 46 && P.V > 30) u.commit = true; else { u.state = "stop"; u.spinV = rand(-1, 1); return; } }
	if (u.commit) { want = Math.max(u.V, 40); dT = u.d; }
	else if (gap > 16) { want = P.V + Math.min(24, (gap - 9) * 0.5); dT = P.d + clamp(-dd, -1, 1) * 0; }
	else if (gap > -5) { u.cool -= dt; if (Math.abs(P.d + u.side * 2.9) > lim) u.side = -u.side; want = P.V + (gap - 0.4) * 1.7 + 0.8;
		if (u.backT > 0) { u.backT -= dt; dT = P.d + u.side * 4.4; } else if (Math.abs(gap) < 3.6 && u.cool <= 0) { dT = P.d - u.side * 0.5; u.ramming = true; } else dT = P.d + u.side * 2.75; }
	else { want = Math.max(16, P.V - (gap < -34 ? 16 : 7)); dT = P.d; }
	// keep out of the back of traffic
	if (!u.ramming || Math.abs(gap) > 4) { const works = u.s > KICKER[0] - 170 && u.s < KICKER[1] + 40; let best = dT, bestCost = 1e9;
		for (const c of [dT, laneD(0), laneD(1), laneD(2), laneD(3)]) { const cc = clamp(c, -lim, lim), n = laneClear(u, cc, obs), cost = Math.abs(cc - dT) + Math.abs(cc - u.d) * 0.3 + (n < 1e8 ? 60 - n * 0.3 : 0) + (works && cc > -0.5 ? 200 : 0); if (cost < bestCost) { bestCost = cost; best = cc; } }
		dT = best; if (laneClear(u, dT, obs) < 1e8) want = Math.min(want, u.V - 18); }
	u.ramming = false;
	u.V += clamp(clamp(want, 0, top) - u.V, -30 * dt, 17 * dt);
	const maxL = 5 + u.V * 0.07, vdT = clamp((clamp(dT, -lim, lim) - u.d) * 2.5, -maxL, maxL); u.knock = Math.max(0, u.knock - dt); u.vd += (vdT - u.vd) * Math.min(1, dt * (u.knock > 0 ? 0.9 : 6.5));
	u.d += u.vd * dt; u.s += u.V * dt / (1 + k * u.d);
	if (Math.abs(u.d) > lim) { const impact = Math.abs(u.vd); u.d = clamp(u.d, -lim, lim); if (impact > 3.5) { hurtUnit(u, (impact - 3) * 5, "into the wall"); frame(u.s, u.d, F2); fx.sparks(F2.x, F2.y + 0.5, F2.z, Math.sin(F2.h) * u.V * 0.5, Math.cos(F2.h) * u.V * 0.5, 16); if (Math.abs(P.s - u.s) < 60) sound.crash(0.5); } u.vd *= -0.3; }
	if (u.commit && u.s > BASCULE[1]) { u.state = "fall"; u.y = 8.5; u.vy = u.V * 0.2125 * 0.45; u.rollV = 2; }
	if (gap > 330) { u.s = P.s - 120; u.V = P.V + 10; }
	const gy = ground(u.s, u.d); u.y = gy > -1 ? gy : u.y;
}
function hurtUnit(u, dmg, how) { if (u.state !== "chase") return; u.hp -= dmg; if (u.hp <= 0) wreck(u, how); }
function wreck(u, how) { u.state = "wreck"; u.wt = 0; u.spinV = rand(-5, 5); u.rollV = rand(4, 9) * (Math.random() < 0.5 ? -1 : 1); u.roll = 0; boom(u, how); }
function boom(u, how) { frame(u.s, u.d, F2); const y = F2.y + Math.max(0, u.y) + 0.8; fx.burst(F2.x, y, F2.z, 70, 3, 1.3, 0.3, 26, 1.1, 0.34); fx.sparks(F2.x, y, F2.z, 0, 0, 40, 1.4); for (let i = 0; i < 14; i++) fx.smoke(F2.x + rand(-1, 1), y + rand(0, 1), F2.z + rand(-1, 1), rand(-2, 2), rand(-2, 2), 0.1, 2.4, 2.6);
	fire.position.set(F2.x, y + 1, F2.z); fireT = 1; sound.boom(); shake = Math.max(shake, 0.6); takedowns++; score += 2500; P.nitro = Math.min(1, P.nitro + 0.5); slowmo = 1.25; pop("TAKEDOWN", u.name + " " + how + "  +2500", true); spawnT = Math.max(spawnT, rand(5, 8));
	setTimeout(() => radio(["Unit down! Unit down!", "We lost a car. Repeat, we lost a car.", "He put " + u.name + " in the wall."][takedowns % 3], "Pursuit"), 900); }

// ---------- collisions ----------
function overlap(a, b) { const ds = b.s - a.s, dd = b.d - a.d, ps = (a.len + b.len) / 2 - Math.abs(ds), pd = (a.wid + b.wid) / 2 - Math.abs(dd); return ps > 0 && pd > 0 ? { ds, dd, ps, pd } : null; }
function resolve(a, b, h) { const M = a.mass + b.mass;
	if (h.pd < h.ps * 0.55) { const dir = Math.sign(h.dd) || 1, closing = (a.vd - b.vd) * dir; a.d -= dir * h.pd * b.mass / M; b.d += dir * h.pd * a.mass / M; if (closing > 0) { const j = closing * 1.35; a.vd -= dir * j * b.mass / M; b.vd += dir * j * a.mass / M; } return { side: true, sev: Math.max(0, closing), dir }; }
	const dir = Math.sign(h.ds) || 1, closing = (a.V - b.V) * dir; a.s -= dir * h.ps * b.mass / M; b.s += dir * h.ps * a.mass / M; if (closing > 0) { const j = closing * 1.2; a.V -= dir * j * b.mass / M; b.V += dir * j * a.mass / M; } return { side: false, sev: Math.max(0, closing), dir }; }
function crashTraffic(t, sev) { if (t.crashed || sev < 4) return; t.crashed = true; t.spinV = rand(-1, 1) * Math.min(7, sev * 0.3); }
function impactFx(a, b, sev) { frame((a.s + b.s) / 2, (a.d + b.d) / 2, F2); fx.sparks(F2.x, F2.y + 0.6, F2.z, Math.sin(F2.h) * P.V * 0.4, Math.cos(F2.h) * P.V * 0.4, Math.min(40, 6 + sev * 1.5)); if (sev > 9) for (let i = 0; i < 5; i++) fx.smoke(F2.x, F2.y + 0.6, F2.z, rand(-3, 3), rand(-3, 3), 0.35, 1.2, 1.2); }
function collisions() {
	if (P.y - Math.max(0, ground(P.s, P.d)) < 1.3) {
		const pv0 = Math.abs(P.vd);
		for (const o of [...traffic, ...blocks]) { const h = overlap(P, o); if (!h) continue; const r = resolve(P, o, h); if (r.sev < 1.5) continue; P.hp -= Math.max(0, r.sev - (r.side ? 3 : 6)) * (r.side ? 0.5 : 0.4) * (o.mass > 3 ? 1.3 : 1); crashTraffic(o, r.sev * (r.side ? 1.6 : 1)); if (o.blockS) { o.crashed = true; o.spinV = rand(-3, 3); }
			impactFx(P, o, r.sev); sound.crash(r.sev / 30); shake = Math.max(shake, Math.min(1, r.sev / 28)); hitFlash = Math.min(1, r.sev / 25); combo = 0; }
		for (const u of units) { if (u.state === "fall") continue; const h = overlap(P, u); if (!h) continue; const uv0 = Math.abs(u.vd), r = resolve(P, u, h); if (r.sev < 1.2) continue; const mine = pv0 > uv0 + 0.4;
			if (u.state !== "chase") { P.hp -= Math.max(0, r.sev - 5) * 0.5; }
			else if (r.side) { P.hp -= r.sev * (mine ? 0.2 : 0.62); hurtUnit(u, r.sev * (mine ? 4 : 0.5), "got shunted"); if (mine && r.sev > 2) { u.knock = 0.8; score += 150; pop("SHUNT", "+150"); } else { u.cool = rand(3, 4.6); u.backT = 1.0; } lastHurt = runT; }
			else { P.hp -= r.sev * 0.3; hurtUnit(u, r.sev * (r.dir > 0 ? 0.8 : 0.7), r.dir > 0 ? "got rear-ended" : "ate your bumper"); }
			impactFx(P, u, r.sev); sound.crash(r.sev / 22); shake = Math.max(shake, Math.min(1, r.sev / 16)); hitFlash = Math.min(1, r.sev / 16); }
	}
	for (const u of units) { if (u.state === "fall") continue; for (const o of [...traffic, ...blocks]) { const h = overlap(u, o); if (!h) continue; const r = resolve(u, o, h); if (r.sev < 2) continue; crashTraffic(o, r.sev * 1.5); if (o.blockS) o.crashed = true; hurtUnit(u, r.sev * (r.side ? 2 : 2.6), o.kind === "truck" ? "met a truck" : "hit traffic"); impactFx(u, o, r.sev); if (Math.abs(P.s - u.s) < 80) sound.crash(r.sev / 40); }
		for (const o of units) if (o !== u && o.state !== "fall") { const h = overlap(u, o); if (h) resolve(u, o, h); } }
	for (let i = 0; i < traffic.length; i++) for (let j = i + 1; j < traffic.length; j++) { const a = traffic[i], b = traffic[j]; if (!a.crashed && !b.crashed) continue; const h = overlap(a, b); if (h) { const r = resolve(a, b, h); crashTraffic(a, r.sev); crashTraffic(b, r.sev); } }
}

// ---------- the car you drive ----------
function cornerAhead() { let worst = null; for (let ds = 20; ds < 330; ds += 12) { const kk = curvature(P.s + ds), ak = Math.abs(kk); if (ak < 0.0035) continue; const vmax = Math.sqrt(GRIP * 0.82 / ak); if (P.V > vmax + 3 && ds < (P.V * P.V - vmax * vmax) / (2 * 14) + P.V * 0.9 + 15) { worst = { brake: ds < (P.V * P.V - vmax * vmax) / (2 * 15) + 12, left: kk > 0, kmh: Math.round(vmax * 3.6 / 10) * 10 }; break; } } return worst || { brake: false }; }
function readInput() {
	let gas = keys.KeyW || keys.ArrowUp ? 1 : 0, brake = keys.KeyS || keys.ArrowDown ? 1 : 0, steer = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), hand = !!keys.Space, nitro = !!(keys.ShiftLeft || keys.ShiftRight);
	const pads = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of pads) { if (!g) continue; const ax = Math.abs(g.axes[0]) > 0.12 ? g.axes[0] : 0; if (ax) steer = ax; const b = (i) => (g.buttons[i] ? g.buttons[i].value : 0); gas = Math.max(gas, b(7)); brake = Math.max(brake, b(6)); hand = hand || b(1) > 0.5 || b(2) > 0.5; nitro = nitro || b(0) > 0.5 || b(5) > 0.5; break; }
	if (AUTO) { // a simple driver, for attract mode and for testing the whole run
		const look = 30 + P.V * 1.3; let best = P.d, cost = 1e9; for (let l = 0; l < LANES; l++) { const c = laneD(l); let block = 0; for (const o of [...traffic, ...blocks]) { const ds = o.s - P.s; if (ds > -4 && ds < look && Math.abs(o.d - c) < 2.7) block = Math.max(block, 1 - ds / look); } const ramp = P.s > KICKER[0] - 200 && P.s < KICKER[1] ? (l === 3 ? -2 : 0) : 0; const k = block * 30 + Math.abs(c - P.d) * 0.25 + ramp; if (k < cost) { cost = k; best = c; } }
		const kk = curvature(P.s + P.V * 0.35), wantPsi = clamp((best - P.d) * 0.03, -0.1, 0.1), wantYaw = (wantPsi - P.psi) * 3.2 - kk * P.V, lockNow = Math.min(0.55, (GRIP * WB / Math.max(P.V * P.V, 30)) * LOCK);
		steer = clamp((wantYaw * WB / Math.max(P.V, 4)) / lockNow, -1, 1); gas = 1; brake = cornerAhead().brake ? 1 : 0; if (brake) gas = 0; nitro = (P.nitro > 0.6 && Math.abs(kk) < 0.001 && !brake) || (P.s > BASCULE[0] - 500 && P.s < BASCULE[1]); hand = false; }
	inp.gas = gas; inp.brake = brake; inp.steer = steer; inp.hand = hand; inp.nitro = nitro;
}
// Handling. The car has a heading and, separately, a direction of travel. The front wheels turn the heading; the tyres then pull
// the direction of travel round to match, but only as hard as grip allows. Ask for more than that and the car slides.
const WB = 2.7, GRIP = 32, LOCK = 1.12, POWER = 420, DRAG = 0.000709, GEARS = [0, 19, 31, 43, 55, 67, 79, 92];
function stepPlayer(dt) {
	const k = curvature(P.s), sp = Math.abs(P.V), boosting = inp.nitro && P.nitro > 0.02 && inp.gas > 0 && !P.air;
	if (boosting) P.nitro = Math.max(0, P.nitro - 0.24 * dt); P.boost += ((boosting ? 1 : 0) - P.boost) * Math.min(1, dt * 7); P.shiftT = Math.max(0, (P.shiftT || 0) - dt);
	// engine, gearbox, brakes: full traction off the line, then power-limited, with drag setting the top speed (about 300 km/h, 340 on nitro)
	if (!P.air) {
		if (inp.gas > 0 && P.V > -0.5) P.V += (P.shiftT > 0 ? 0.12 : 1) * inp.gas * Math.min(11.5 + P.boost * 3, POWER * (1 + 0.5 * P.boost) / Math.max(sp, 6)) * dt;
		if (inp.brake > 0) { if (P.V > 0.5) P.V = Math.max(0, P.V - 17 * inp.brake * dt); else if (!inp.gas) P.V = Math.max(-12, P.V - 4.5 * dt); }
		if (inp.hand && sp > 1) P.V -= Math.sign(P.V) * 6 * dt;
		const resist = (DRAG * (P.draft ? 0.72 : 1) * P.V * P.V + (inp.gas > 0 ? 0.25 : 1.5)) * dt; P.V = P.V > 0 ? Math.max(0, P.V - resist) : Math.min(0, P.V + resist);
	}
	let g = P.gear || 1; if (sp > GEARS[g] && g < 7) { g++; P.shiftT = 0.13; sound.shift(); } else if (g > 1 && sp < GEARS[g - 1] * 0.88) g--; P.gear = g;
	P.rpm = clamp(sp / GEARS[g], 0.12, 1) * (0.7 + 0.3 * inp.gas) + P.boost * 0.06;
	// steering: lock shrinks with speed so that full lock asks for a little more than the tyres can give
	const lock = Math.min(0.55, (GRIP * WB / Math.max(sp * sp, 30)) * (inp.hand ? 2.4 : LOCK)), target = inp.steer * lock, unwind = Math.abs(target) < Math.abs(P.delta) || target * P.delta < 0;
	P.delta = (P.delta || 0) + (target - (P.delta || 0)) * Math.min(1, dt * (unwind ? 10 : 3.4)); P.steer = clamp(P.delta / Math.max(lock, 1e-4), -1, 1);
	const beta = P.psi - P.th, sdot = P.V * Math.cos(P.th) / (1 + k * P.d), sdot0 = sdot;
	let yaw = (P.V / WB) * P.delta * (P.air ? 0.15 : 1) - beta * (inp.hand ? 0.5 : 1.7) * Math.min(1, sp / 8);       // wheels turn it; it also wants to straighten along its travel
	if (Math.abs(inp.steer) < 0.05 && !P.air) yaw -= P.psi * 0.3 + k * sdot0 * 0.5;                                       // hands off, it holds its lane through gentle bends; real corners still need you
	P.psi += (yaw + k * sdot) * dt; P.th += k * sdot * dt;
	const grip = P.air ? 1.5 : inp.hand ? GRIP * 0.45 : GRIP, maxTurn = grip / Math.max(sp, 5), want = beta * 9, turn = clamp(want, -maxTurn, maxTurn); P.th += turn * dt;
	P.slide = P.air ? 0 : clamp((Math.abs(want) - maxTurn) / maxTurn, 0, 1) * Math.min(1, sp / 15); P.latG = turn * sp / GRIP;
	if (!P.drift && Math.abs(beta) > 0.12 && sp > 14 && !P.air) P.drift = true;
	if (P.drift && (Math.abs(beta) < 0.05 || sp < 8)) { if (P.driftT > 0.7) { const pts = Math.round(P.driftT * 240); score += pts; pop("DRIFT", "+" + pts); } P.drift = false; P.driftT = 0; }
	if (P.drift) { P.driftT += dt; P.nitro = Math.min(1, P.nitro + 0.06 * dt); }
	if (!P.air) P.V -= Math.sign(P.V) * Math.min(sp, (GRIP * Math.min(1, Math.abs(Math.sin(beta)) * 2.2) * 0.3 + (sp > 22 ? P.steer * P.steer * 2.4 : 0)) * dt);   // sliding sideways, or leaning on the front tyres, scrubs speed
	P.psi = clamp(P.psi, -1.35, 1.35); P.th = clamp(P.th, -1.25, 1.25);
	P.s = Math.max(1, P.s + sdot * dt); P.d += P.V * Math.sin(P.th) * dt; P.vd = P.V * Math.sin(P.th);
	// walls
	const lim = ROADW - P.wid / 2 - 0.05; P.scrape = Math.max(0, P.scrape - dt * 4);
	if (Math.abs(P.d) > lim) { const side = Math.sign(P.d), vl = P.V * Math.sin(P.th) * side; P.d = side * lim;
		if (vl > 2.5) { if (vl > 4) { P.hp -= Math.max(0, vl - 8) * 0.3; sound.crash(vl / 22); shake = Math.max(shake, Math.min(0.8, vl / 20)); hitFlash = Math.max(hitFlash, Math.min(1, vl / 26)); combo = 0; } P.V *= 1 - Math.min(0.25, (vl - 2.5) * 0.012); }
		// the barrier turns you along it instead of holding you: you keep most of your speed and can drive off it
		if (vl > 0) { P.th = 0; if (P.psi * side > 0) P.psi = 0; if (P.delta * side > 0) P.delta *= 0.9; }
		if (sp > 8) { P.scrape = 1; P.V -= P.V * 0.14 * dt; frame(P.s, P.d + side * 0.9, F2); fx.sparks(F2.x, F2.y + P.y + 0.5, F2.z, Math.sin(F2.h) * P.V * 0.7, Math.cos(F2.h) * P.V * 0.7, 2); } }
	P.vd = P.V * Math.sin(P.th);
	// ramps, the gap, and flight
	const g0 = ground(P.s, P.d);
	if (P.air) { P.vy -= 24 * dt; P.y += P.vy * dt; P.airT += dt;
		if (g0 > -1 && P.overPit && P.y < g0 - 1.0) return fail("SHORT", "You hit the far leaf of the bridge. You need more than 160 km/h on the ramp.");
		if (g0 > -1) P.overPit = false; else P.overPit = true;
		if (g0 > -1 && P.y <= g0) { const hard = -P.vy; P.y = g0; P.air = false; P.vy = 0; shake = Math.max(shake, Math.min(1, hard / 14)); sound.crash(Math.min(0.8, hard / 16)); frame(P.s, P.d, F2); fx.sparks(F2.x, F2.y + g0 + 0.2, F2.z, Math.sin(F2.h) * P.V * 0.8, Math.cos(F2.h) * P.V * 0.8, 24);
			if (P.airT > 0.45) { const pts = Math.round(P.airT * 600); score += pts; P.nitro = Math.min(1, P.nitro + 0.25); pop(P.s > BASCULE[1] ? "CLEARED IT" : "AIR", P.airT.toFixed(1) + " s  +" + pts, P.s > BASCULE[1]); }
			if (P.s > BASCULE[1] && !jumped) { jumped = true; pursuit = false; setTimeout(() => radio("He jumped it. He actually jumped it.", "Pursuit"), 700); score += 5000; }
			if (P.s > KICKER[1] && P.s < KICKER[1] + 34 && P.d > 0.4) { P.hp -= 28; P.V *= 0.45; sound.crash(1); shake = 1; hitFlash = 1; warn("CAME UP SHORT", "Hit the ramp faster"); } }
		if (P.y < -34) return fail("FELL", "You went into the harbor. You need more than 160 km/h on the ramp."); }
	else if (g0 < -1) { P.air = true; P.airT = 0; P.overPit = true; }
	else if (P.y - g0 > 0.3) { P.air = true; P.airT = 0; }
	else { P.y = g0; P.vy = sdot * slope(P.s, P.d); }
	topSpeed = Math.max(topSpeed, sp);
}
function scoring(dt) {
	P.draft = false; comboT -= dt; if (comboT < 0) combo = 0;
	for (const t of traffic) { const ds = t.s - P.s, dd = Math.abs(t.d - P.d);
		if (!t.crashed && ds > 5 && ds < 26 && dd < 1.3 && P.V > t.V + 4) { P.draft = true; P.nitro = Math.min(1, P.nitro + 0.05 * dt); }
		if (t.ahead && ds < 0) { t.ahead = false; if (!t.crashed && dd < 2.85 && dd > 1.5 && P.V - t.V > 12 && !P.air) { combo++; comboT = 3.2; nearMisses++; const pts = 150 * combo; score += pts; P.nitro = Math.min(1, P.nitro + 0.09); pop("NEAR MISS" + (combo > 1 ? "  ×" + combo : ""), "+" + pts); sound.whoosh(); } }
		if (ds > 0) t.ahead = true; }
	score += Math.max(0, P.V) * dt * 0.6;
}

// ---------- failing, winning ----------
function fail(kind, why) { if (mode !== "run") return; mode = "over"; failCount++; sound.crash(1.2); timeScale = 0.2;
	const names = { BUSTED: "Busted", WRECKED: "Wrecked", SHORT: "Came up short", FELL: "In the harbor" };
	$("over-k").textContent = "The run ends in " + DISTRICTS[district].name; $("over-h").textContent = names[kind]; $("over-p").textContent = why; $("rank").hidden = true; $("stats").innerHTML = ""; $("retry").textContent = "Retry from " + DISTRICTS[checkpoint].name; $("retry").hidden = false; $("restart").textContent = "Start over";
	setTimeout(() => { $("over").hidden = false; document.exitPointerLock && document.exitPointerLock(); }, 900); }
function win() { if (won) return; won = true; mode = "won"; const dmg = Math.round(100 - P.hp), total = Math.max(0, Math.round(score + Math.max(0, 200 - runT) * 60 + P.hp * 40 - failCount * 5000));
	let best = 0; try { best = +(localStorage.getItem("heatline-best") || 0); if (total > best) localStorage.setItem("heatline-best", total); } catch (e) {}
	const rank = total > 52000 ? "S" : total > 40000 ? "A" : total > 30000 ? "B" : "C";
	radio("We lost him. All units stand down."); pop("ESCAPED", "City limit", true);
	setTimeout(() => { $("over-k").textContent = "You got out"; $("over-h").textContent = "Escaped"; $("over-p").textContent = failCount ? "Out of the city, after " + failCount + (failCount > 1 ? " retries." : " retry.") : "Out of the city in one clean run."; $("rank").hidden = false; $("rank").textContent = rank;
		const st = [[fmt(runT), "Time"], [takedowns, "Takedowns"], [nearMisses, "Near misses"], [Math.round(topSpeed * 3.6) + " km/h", "Top speed"], [total.toLocaleString(), total > best && best ? "New best" : "Score"]]; $("stats").innerHTML = st.map(([a, b]) => "<div><b>" + a + "</b><span>" + b + "</span></div>").join(""); $("retry").hidden = true; $("restart").textContent = "Run it again"; $("over").hidden = false; }, 5200); }
const fmt = (t) => Math.floor(t / 60) + ":" + (t % 60 < 10 ? "0" : "") + (t % 60).toFixed(1);

// ---------- one step of the world ----------
function step(dt) {
	readInput(); stepPlayer(dt); if (mode !== "run") return;
	stepTraffic(dt); for (const u of units) stepUnit(u, dt); for (const b of blocks) if (b.crashed) { b.V = Math.max(0, b.V - 12 * dt); b.s += b.V * dt; b.vd *= 1 - 2 * dt; b.d = clamp(b.d + b.vd * dt, -ROADW, ROADW); b.spin = (b.spin || 0) + (b.spinV || 0) * dt; b.spinV *= 1 - 1.5 * dt; }
	const vd0 = P.vd; collisions(); if (mode !== "run") return; scoring(dt); runT += dt;
	if (Math.abs(P.vd - vd0) > 1e-4) { const th0 = P.th; P.th = Math.asin(clamp(P.vd / Math.max(9, Math.abs(P.V)), -0.9, 0.9)) * (P.V < 0 ? -1 : 1); P.psi += (P.th - th0) * 0.55; }   // only a hit from another car knocks you off line
	units = units.filter((u) => { if ((u.state !== "chase" && u.s < P.s - 170) || u.gone) { u.active = false; u.car.g.visible = false; u.commit = false; u.gone = false; return false; } return true; });
	const chasing = units.filter((u) => u.state === "chase").length; spawnT -= dt; if (spawnT <= 0 && chasing < maxUnits() && !jumped) { spawnUnit(); spawnT = rand(6, 10); }
	if (Math.random() < 0.5) spawnTraffic(); if (Math.random() < 0.03) updateBlocks();
	while (events.length && P.s >= events[0].s) events.shift().f();
	const di = districtAt(P.s); if (di !== district) { district = di; checkpoint = di; showCard(di); P.hp = Math.min(100, P.hp + 25); updateBlocks(); }
	// boxed in
	const pinned = P.V < 7 && units.some((u) => u.state === "chase" && Math.abs(u.s - P.s) < 10 && Math.abs(u.d - P.d) < 5.5); bustT = pinned ? bustT + dt : Math.max(0, bustT - dt * 0.7);
	if (bustT > 2.4) return fail("BUSTED", "They boxed you in. Keep moving: a unit can only stop you when you are slow.");
	if (P.hp < hpSeen - 0.01) lastHurt = runT; if (runT - lastHurt > 3.5 && P.hp < 80) P.hp = Math.min(80, P.hp + 4 * dt); hpSeen = P.hp;
	if (P.hp <= 0) return fail("WRECKED", "The car is finished. Traffic and walls cost you more than the units did.");
	if (P.s >= FINISH) win();
}

// ---------- drawing the cars ----------
function placeCar(e, yaw, pitch, roll, yOff) { frame(e.s, e.d, F); const g = e.car.g; g.position.set(F.x, F.y + yOff, F.z); g.rotation.set(-(F.pitch) + pitch, F.h - yaw, -F.roll + roll, "YXZ"); return F; }
function drawCars(dt, t) {
	// you
	const sl = P.air ? Math.atan2(P.vy, Math.max(20, P.V)) * 0.7 : Math.atan(slope(P.s, P.d));
	placeCar(P, P.psi, -sl, 0, P.y); const latG = clamp(P.latG * 0.9 + (P.psi - P.th) * 1.5, -1, 1);
	hero.body.rotation.z += (-latG * 0.055 - hero.body.rotation.z) * Math.min(1, dt * 8); hero.body.rotation.x += ((inp.brake && P.V > 3 ? 0.028 : -inp.gas * 0.014 - P.boost * 0.02) - hero.body.rotation.x) * Math.min(1, dt * 6); hero.body.position.y = Math.sin(t * 31) * 0.004 * Math.min(1, P.V / 30);
	for (const w of hero.wheels) w.rotation.x += P.V * dt / 0.345; for (const f of hero.front) f.rotation.y = -clamp(P.delta * 2.2 + P.steer * 0.12, -0.5, 0.5);
	hero.tailMat.color.setRGB(inp.brake ? 4.5 : 1.5, inp.brake ? 0.12 : 0.04, 0.03); hero.tailSpill.material.opacity = inp.brake ? 0.42 : 0.13; hero.shadow.visible = hero.tailSpill.visible = hero.headSpill.visible = hero.under.visible = !P.air || P.y - Math.max(0, ground(P.s, P.d)) < 0.6;
	for (const f of hero.flames) { const L = P.boost * (0.9 + Math.random() * 0.5); f.scale.set(0.075, 0.075, Math.max(0.01, L)); f.visible = P.boost > 0.05; }
	if (hero.steering) hero.steering.rotation.z = clamp(P.delta * 9 + P.steer * 0.5, -2.2, 2.2);
	// traffic and units
	for (const tr of traffic) { placeCar(tr, Math.atan2(tr.vd, Math.max(6, tr.V)) + tr.spin, 0, 0, 0); for (const w of tr.car.wheels) w.rotation.x += tr.V * dt / 0.36; }
	const flash = Math.floor(t * 9) % 2;
	for (const u of units) { const sm = u.state; placeCar(u, Math.atan2(u.vd, Math.max(8, u.V)) + u.spin, sm === "fall" ? -0.5 - u.roll * 0.2 : 0, sm === "wreck" || sm === "fall" ? u.roll : -u.vd * 0.012, Math.max(sm === "fall" ? -60 : 0, u.y)); for (const w of u.car.wheels) w.rotation.x += u.V * dt / 0.36;
		const live = sm === "chase" || sm === "stop"; u.car.strobeR.visible = live && flash === 0; u.car.strobeB.visible = live && flash === 1; u.car.shadow.visible = sm !== "fall"; u.car.headSpill.visible = u.car.tailSpill.visible = live; }
	for (const b of blocks) { if (!b.shown) continue; placeCar(b, b.yaw + (b.spin || 0), 0, 0, 0); b.car.strobeR.visible = flash === 0; b.car.strobeB.visible = flash === 1; b.car.headSpill.visible = false; }
}

// ---------- cameras ----------
function updateCamera(dt, t) {
	frame(P.s, P.d, F); const yawCar = F.h - P.psi, yawVel = F.h - P.th, px = F.x, py = F.y + P.y, pz = F.z, sp = Math.abs(P.V);
	camY += (py - camY) * Math.min(1, dt * (P.air ? 3.5 : 9));
	let dy = lerp(yawVel, yawCar, 0.4) - camYaw; camYaw += dy * Math.min(1, dt * 5.5);
	const rumble = shake * 0.5 + Math.min(0.05, sp * 0.0004) + P.boost * 0.03, jx = (Math.random() - 0.5) * rumble, jy = (Math.random() - 0.5) * rumble;
	let fov = 60 + 22 * (sp / 94) ** 1.25 + P.boost * 9; const back = lookBack ? Math.PI : 0; mirror.visible = hi && mode === "run";
	const v = mode === "title" ? -1 : view;
	if (v === -1) { const a = t * 0.16 + 0.6, r = 7.2 + Math.sin(t * 0.21) * 1.2; camera.position.set(px + Math.sin(F.h + a) * r, py + 1.5 + Math.sin(t * 0.13) * 0.4, pz + Math.cos(F.h + a) * r); camera.lookAt(px, py - 0.55, pz); fov = 38; mirror.visible = false; }
	else if (v === 0 || v === 1) { const dist = (v === 0 ? 6.3 : 4.1) + sp * 0.012 - P.boost * 0.5, h = v === 0 ? 2.05 : 1.02, yaw = camYaw + back; camera.position.set(px - Math.sin(yaw) * dist + jx, camY + h + jy, pz - Math.cos(yaw) * dist); camera.lookAt(px + Math.sin(yaw) * 9, camY + (v === 0 ? 1.0 : 0.75), pz + Math.cos(yaw) * 9); }
	else if (v === 2 || v === 3) { hero.g.updateMatrixWorld(); const local = v === 2 ? v3.set(0, 1.06, 0.55) : v3.set(0.36, 1.115, -0.12); camera.position.copy(local).applyMatrix4(hero.g.matrixWorld); camera.position.x += jx; camera.position.y += jy;
		const look = v3b.set(lookBack ? 0 : (v === 3 ? 0.36 : 0) - P.steer * 1.6, v === 3 ? 1.1 : 0.95, lookBack ? -30 : 30).applyMatrix4(hero.g.matrixWorld); camera.up.set(0, 1, 0); camera.lookAt(look); fov = (v === 3 ? 56 : 64) + 12 * (sp / 94) + P.boost * 6; }
	else { if (!cine || P.s > cine.s + 70 || cine.s - P.s > 260) { cine = world.cams.find((c) => c.s > P.s + 50 + sp) || world.cams[world.cams.length - 1]; } camera.position.set(cine.x, cine.y, cine.z); camera.lookAt(px, py + 0.7, pz); const dist = camera.position.distanceTo(v3.set(px, py, pz)); fov = clamp(2 * Math.atan(7.5 / dist) * 57.3, 9, 56); camera.fov = fov; camera.updateProjectionMatrix(); mirror.visible = false; }
	hero.cockpit.visible = v === 3; hero.cabin.visible = v !== 3; for (const f of world.flares) f.visible = v !== 4; if (v === 4) hero.headSpill.visible = false;
	if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
	// lights that travel with you
	const fx_ = Math.sin(yawCar), fz = Math.cos(yawCar); head.position.set(px + fx_ * 1.6, py + 0.75, pz + fz * 1.6); head.target.position.set(px + fx_ * 40, py - 0.5, pz + fz * 40); head.intensity = v === 4 ? 70 : 300;
	moon.position.set(px - 28, py + 52, pz + 34); moon.target.position.set(px, py, pz);
	let li = 0; for (const l of world.lamps) { if (l.s < P.s - 14) continue; if (li >= lampLights.length || l.s > P.s + 150) break; const L = lampLights[li++]; L.position.set(l.x, l.y, l.z); L.color.setHex(l.kind === 0 ? 0xfff0d8 : l.kind === 1 ? 0xffa040 : 0xbfe6ff); L.intensity = l.tunnel ? 90 : 120; } for (; li < lampLights.length; li++) lampLights[li].intensity = 0;
	let near = null; for (const u of [...units, ...blocks.filter((b) => b.shown)]) if ((u.state === "chase" || u.state === "stop" || u.blockS) && (!near || Math.abs(u.s - P.s) < Math.abs(near.s - P.s))) near = u;
	if (near && Math.abs(near.s - P.s) < 130) { frame(near.s, near.d, F2); const on = Math.floor(t * 9) % 2; strobeR.position.set(F2.x, F2.y + 2.2, F2.z); strobeB.position.copy(strobeR.position); strobeR.intensity = on ? 0 : 130; strobeB.intensity = on ? 150 : 0; } else strobeR.intensity = strobeB.intensity = 0;
	fireT = Math.max(0, fireT - dt * 0.5); fire.intensity = fireT * 900 * (0.7 + Math.random() * 0.3);
}

// ---------- HUD ----------
const hud = { rev: $("rev").firstElementChild, corner: $("corner"), kmh: $("kmh").firstChild, gear: $("gear"), nitro: $("nitro").firstElementChild, hp: $("hp").firstElementChild, time: $("time"), score: $("score"), heat: $("heat"), heatT: $("heat-t"), unit: $("unitbar").firstElementChild, prog: $("prog"), view: $("view-name"), bust: $("bust") };
{ const P0 = hud.prog; DISTRICTS.forEach((d, i) => { if (i) { const m = document.createElement("i"); m.style.left = (d.from / FINISH) * 100 + "%"; P0.appendChild(m); } const s = document.createElement("span"); s.textContent = d.name.replace("The ", ""); $("dist").appendChild(s); }); const gap = document.createElement("div"); gap.className = "gap"; gap.style.left = (BASCULE[1] / FINISH) * 100 + "%"; P0.appendChild(gap); for (let i = 0; i < 3; i++) P0.appendChild(document.createElement("em")); P0.appendChild(document.createElement("b")); }
function drawHud() {
	const on = mode === "run" || mode === "won" || mode === "over"; for (const id of ["top", "left", "speed"]) $(id).style.opacity = on ? 1 : 0;
	hud.kmh.nodeValue = Math.round(Math.abs(P.V) * 3.6); hud.rev.style.width = clamp(P.rpm, 0, 1) * 100 + "%"; hud.rev.style.background = P.rpm > 0.93 ? "#ff3b4e" : ""; hud.gear.textContent = (P.V < -0.5 ? "REVERSE" : "GEAR " + P.gear) + (P.draft ? "  ·  SLIPSTREAM" : ""); hud.nitro.style.width = P.nitro * 100 + "%"; hud.hp.style.width = clamp(P.hp, 0, 100) + "%"; hud.hp.style.background = P.hp < 30 ? "#ff3b4e" : "";
	hud.time.textContent = fmt(runT); hud.score.textContent = Math.round(score).toLocaleString() + " PTS";
	const live = units.filter((u) => u.state === "chase"), nearest = live.reduce((a, u) => (!a || Math.abs(u.s - P.s) < Math.abs(a.s - P.s) ? u : a), null);
	hud.heat.className = live.length ? "" : "clear"; hud.heatT.textContent = live.length ? live.length + (live.length > 1 ? " units" : " unit") + "  ·  " + (nearest.s > P.s ? "ahead " : "") + Math.round(Math.abs(P.s - nearest.s)) + " m" : jumped ? "You lost them" : "No pursuit"; hud.unit.style.width = nearest ? clamp(nearest.hp / nearest.hp0, 0, 1) * 100 + "%" : "0%";
	hud.prog.lastElementChild.style.left = clamp(P.s / FINISH, 0, 1) * 100 + "%"; const marks = hud.prog.querySelectorAll("em"); marks.forEach((m, i) => { const u = live[i]; m.style.display = u ? "" : "none"; if (u) m.style.left = clamp(u.s / FINISH, 0, 1) * 100 + "%"; });
	document.querySelectorAll("#dist span").forEach((s, i) => s.classList.toggle("on", i === district));
	const ca = mode === "run" && !P.air ? cornerAhead() : {}; hud.corner.style.opacity = ca.kmh ? 1 : 0; if (ca.kmh) { hud.corner.firstElementChild.textContent = ca.left ? "\u2039\u2039\u2039  SHARP LEFT" : "SHARP RIGHT  \u203a\u203a\u203a"; hud.corner.lastElementChild.textContent = "Brake to " + ca.kmh + " km/h"; hud.corner.classList.toggle("now", !!ca.brake); }
	hud.view.textContent = VIEWS[view] + (lookBack ? "  ·  looking back" : ""); hud.bust.style.opacity = bustT > 0.2 ? 1 : 0; hud.bust.firstElementChild.style.width = clamp(bustT / 2.4, 0, 1) * 100 + "%";
}

// ---------- frame ----------
let lastHurt = 0, hpSeen = 100;
let last = performance.now(), frames = 0, slow = 0, rv = new THREE.Vector3(), lastCam = new THREE.Vector3();
function tick(now) {
	requestAnimationFrame(tick); const real = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
	if (slowmo > 0) { slowmo -= real; timeScale = slowmo > 0 ? 0.32 : 1; } if (mode === "over") timeScale += (0.05 - timeScale) * 0.05;
	const dt = real * timeScale;
	if (mode === "run" || mode === "won" || mode === "over") { const n = Math.max(1, Math.ceil(dt / (1 / 100))) * WARP, h = (dt / Math.max(1, Math.ceil(dt / (1 / 100)))); for (let i = 0; i < n; i++) { if (mode === "run") step(h); else { inp.gas = 0; inp.brake = P.V > 1 ? (mode === "won" ? 0.4 : 1) : 0; inp.steer = 0; inp.nitro = false; inp.hand = false; if (P.V < 1) P.V = Math.max(0, P.V); stepPlayer(h); stepTraffic(h); for (const u of units) stepUnit(u, h); } } }
	if (mode !== "pause") {
		drawCars(dt, t); updateCamera(real, t);
		// tyre smoke, spray and nitro
		if ((mode === "run") && !P.air) { frame(P.s, P.d, F2); const bx = F2.x - Math.sin(F2.h - P.psi) * 1.5, bz = F2.z - Math.cos(F2.h - P.psi) * 1.5; if ((P.drift || P.slide > 0.5) && Math.random() < 0.9) fx.smoke(bx + rand(-0.8, 0.8), F2.y + P.y + 0.25, bz + rand(-0.8, 0.8), 0, 0, 0.62, 1.1, 1.3); else if (P.V > 30 && !(P.s > TUNNEL[0] && P.s < TUNNEL[1]) && Math.random() < 0.5) fx.smoke(bx + rand(-0.8, 0.8), F2.y + P.y + 0.15, bz + rand(-0.8, 0.8), 0, 0, 0.32, 0.7, 0.6); }
		if (mode === "won") { fwT -= real; if (fwT < 0) { fwT = rand(0.25, 0.7); frame(P.s + rand(60, 220), rand(-40, 40), F2); const c = [[3, 0.6, 0.3], [0.4, 2.6, 1.6], [0.5, 1.2, 3.4], [3, 2.4, 0.5], [2.6, 0.5, 2.6]][Math.floor(Math.random() * 5)]; fx.burst(F2.x, F2.y + rand(28, 60), F2.z, 90, c[0], c[1], c[2], 20, 2.0, 0.5); sound.firework(); } }
		fx.update(dt); rv.copy(camera.position).sub(lastCam).divideScalar(Math.max(0.001, real)); if (rv.length() > 200) rv.set(0, 0, 0); lastCam.copy(camera.position);
		const inTunnel = P.s > TUNNEL[0] - 10 && P.s < TUNNEL[1] + 10; rain.update(real, camera, rv, !inTunnel && view !== 3 || mode === "title");
		world.update(t, camera); scene.environmentRotation.y = P.s * 0.012; scene.fog.density += ((inTunnel ? 0.0012 : 0.0026) - scene.fog.density) * 0.05; scene.fog.color.setHex(inTunnel ? 0x0a0705 : 0x0b0a14);
		shake = Math.max(0, shake - real * 2.2); hitFlash = Math.max(0, hitFlash - real * 2.5); if (radioT > 0) { radioT -= real; if (radioT <= 0) radioEl.style.opacity = 0; }
		lens.uniforms.uSpeed.value = mode === "title" ? 0 : clamp((Math.abs(P.V) - 34) / 60, 0, 1) * 0.6 * (view === 4 ? 0.25 : 1); lens.uniforms.uTime.value = t; lens.uniforms.uHit.value = hitFlash; lens.uniforms.uNitro.value = P.boost; lens.uniforms.uAspect.value = innerWidth / innerHeight;
		const live = units.filter((u) => u.state === "chase"), nu = live.reduce((a, u) => (!a || Math.abs(u.s - P.s) < Math.abs(a.s - P.s) ? u : a), null);
		sound.update({ running: mode === "run" || mode === "won", rpm: P.rpm, throttle: inp.gas, speed: Math.abs(P.V), slip: Math.max(P.slide * 0.8, P.drift ? clamp(Math.abs(P.psi - P.th) * 3, 0.3, 1) : 0, inp.brake && P.V > 25 ? 0.18 : 0, inp.gas && P.V < 9 && P.V > 0.5 ? 0.5 : 0), nitro: P.boost, scrape: P.scrape, tunnel: inTunnel, air: P.air, music: mode === "run" || mode === "won", heat: mode === "won" ? 1 : clamp(live.length * 0.3 + (nu ? clamp(1 - Math.abs(nu.s - P.s) / 80, 0, 1) * 0.5 : 0) + (pursuit ? 0.15 : 0), 0, 1), siren: nu ? { on: true, dist: Math.abs(nu.s - P.s), side: clamp((P.d - nu.d) / 6, -1, 1) * -1, closing: nu.V - P.V } : null });
		drawHud();
	}
	if (mirror.visible) { hero.g.visible = false; frame(P.s, P.d, F2); const yaw = F2.h - P.psi; mirrorCam.position.set(F2.x, F2.y + P.y + 1.25, F2.z); mirrorCam.lookAt(F2.x - Math.sin(yaw) * 30, F2.y + P.y + 0.6, F2.z - Math.cos(yaw) * 30); const fogD = scene.fog.density; renderer.setRenderTarget(mirrorRT); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null); hero.g.visible = true; scene.fog.density = fogD; }
	composer.render();
	if (mirror.visible) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(overlay, ortho); renderer.autoClear = true; }
	// drop to the lighter path if this machine cannot keep up
	frames++; if (real > 0.04) slow++; if (frames === 240 && hi && slow > 150 && !QS.has("q") && WARP === 1) location.search = "?q=low";
}
function layout() { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); fx.resize(); const a = innerWidth / innerHeight, w = 0.56, h = w * (150 / 640) * a; mirror.scale.set(w, h, 1); mirror.position.set(0, 1 - h / 2 - 0.15, 0); }
addEventListener("resize", layout); layout();

// ---------- controls and screens ----------
addEventListener("keydown", (e) => { if (e.repeat) return; keys[e.code] = true;
	if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
	if (e.code === "KeyV" || e.code === "KeyC") { view = (view + 1) % VIEWS.length; try { localStorage.setItem("heatline-view", view); } catch (er) {} sound.blip(700, 0.06); }
	if (e.code === "KeyB") lookBack = true; if (e.code === "KeyM") sound.setMuted(!sound.muted);
	if ((e.code === "KeyP" || e.code === "Escape") && (mode === "run" || mode === "pause")) pause(mode === "run");
	if (e.code === "Enter" && mode === "title") start(); if (e.code === "KeyR" && mode === "run" && P.V < 3) { P.d = clamp(P.d, -LANE, LANE); P.psi = P.th = 0; } });
addEventListener("keyup", (e) => { keys[e.code] = false; if (e.code === "KeyB") lookBack = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; if (mode === "run" && WARP === 1 && !AUTO) pause(true); });
function pause(on) { mode = on ? "pause" : "run"; $("pause").hidden = !on; if (sound.ctx) on ? sound.ctx.suspend() : sound.ctx.resume(); try { speechSynthesis.cancel(); } catch (e) {} last = performance.now(); }
function start(from = 0) { sound.init(); sound.resume(); $("title").hidden = true; $("over").hidden = true; $("pause").hidden = true; resetRun(from); mode = "run"; timeScale = 1; if (from > 0) runT += 8; last = performance.now(); }
$("start").onclick = () => start(0); $("retry").onclick = () => start(checkpoint); $("restart").onclick = () => start(0); $("resume").onclick = () => pause(false);
$("quit").onclick = () => { $("pause").hidden = true; if (sound.ctx) sound.ctx.resume(); mode = "title"; $("title").hidden = false; resetRun(0); };
PAINTS.forEach((c, i) => { const b = document.createElement("button"); b.style.background = "#" + c.toString(16).padStart(6, "0"); b.className = i === paintIdx ? "on" : ""; b.title = "Paint"; b.onclick = () => { paintIdx = i; hero.paint.color.setHex(c); document.querySelectorAll("#paints button").forEach((x, k) => x.classList.toggle("on", k === i)); try { localStorage.setItem("heatline-paint", i); } catch (e) {} sound.init(); sound.blip(520 + i * 60, 0.07); }; $("paints").appendChild(b); });

resetRun(0); mode = "title"; $("card").style.opacity = 0;
if (AUTO) setTimeout(() => start(+(QS.get("from") || 0)), 400);
window.__heat = { P, get mode() { return mode; }, get units() { return units; }, get traffic() { return traffic; }, get blocks() { return blocks; }, get score() { return score; }, get takedowns() { return takedowns; }, get district() { return district; }, get jumped() { return jumped; }, start, setView(v) { view = v; }, look(b) { lookBack = b; }, warpTo(s, v = 50) { P.s = s; P.V = v; P.d = laneD(1); P.psi = P.th = 0; P.y = Math.max(0, ground(s, P.d)); P.air = false; district = districtAt(s); events = buildEvents().filter((e) => e.s >= s); updateBlocks(); }, spawnUnit, hurt(i, n) { hurtUnit(units[i], n, "test"); }, renderer, fx };
requestAnimationFrame(tick);

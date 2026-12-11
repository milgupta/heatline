# HEATLINE

A night pursuit driving game that runs in the browser.

**Play it: https://milgupta.github.io/heatline/**

You are driving a stolen prototype out of the city. Interceptors are hunting you. Get through five districts (Downtown, the Expressway, the Harbor Tunnel, the Dockyards and the Meridian Bridge) and jump the bridge before it finishes opening.

| Key | |
|---|---|
| W / S | gas, brake and reverse |
| A / D | steer |
| Space | handbrake: hold it through a corner to drift |
| Shift | nitro |
| V | change view: chase, low chase, bonnet, cockpit, trackside cinema |
| B | look back |
| P | pause |
| M | mute |

Arrow keys and gamepads work too. To run it locally, open `index.html` through any static server.

## How it plays

- **The units fight back.** Each one closes up, sits alongside and rams you. You can outrun them only on nitro, so the way out is to wreck them: shunt them into a wall, squeeze them into traffic, or make them follow you somewhere they cannot go.
- **Nitro is earned.** Near misses with traffic, drifting, slipstreaming and air time all refill it. So does a takedown.
- **Each district changes the problem.** Tight corners downtown, dense traffic and a roadblock on the expressway, no room in the tunnel, a ramp over the roadworks at the docks, and an opening bridge you have to clear at speed.
- **You can always see what is behind you.** A rear-view mirror is drawn live at the top of the screen, and B looks back from any camera.
- **Fail forward.** Getting boxed in or wrecked restarts you at the start of the district, not the start of the run.

## Under the hood

- **Road coordinates.** The route is one nine-kilometre centre line. Every car lives at (distance along the road, offset from the centre), which makes traffic, pursuit AI and collisions simple and stable; the 3D position is derived from that each frame.
- **Handling.** The car has a heading and a separate direction of travel. The front wheels turn the heading; the tyres pull the direction of travel round to match, but only up to the grip limit, so too much speed into a corner slides you wide. Steering lock shrinks with speed. Launch is traction-limited, then power-limited, with drag setting the top speed near 300 km/h (0-100 in about 2.7 s, 0-200 in about 6.6 s). Pull the handbrake and rear grip drops: that is the drift.
- **Pursuit AI.** Units pick lanes by looking ahead through traffic, rubber-band to stay in the fight, flank you on the side with room, ram, back off and come again. They take damage from walls, traffic and you.
- **Lofted bodies.** Cars are skinned through cross-sections instead of being built from boxes, so the paint has real curvature to reflect on.
- **Rendering.** Three.js with physically based clearcoat paint, a generated environment map that slides over the car as you move, wet asphalt with puddles in the roughness map, a custom window shader that lights a thousand buildings in one draw call, bloom, a lens pass (speed blur, chromatic aberration, vignette, grade, grain), rain, sparks, smoke and a live mirror.
- **Sound.** Everything is synthesised with the Web Audio API: engine, tyres, wind, sirens that pan and swell with the nearest unit, impacts, and a score that adds layers as they close in. There are no audio files.

## Layout

```
index.html     HUD and screens
js/track.js    the road, the five districts and their scenery
js/cars.js     car bodies, wheels, lights, the cockpit
js/main.js     handling, traffic, pursuit AI, collisions, cameras, HUD
js/fx.js       reflections, post-processing, particles, rain
js/audio.js    the synthesised sound
vendor/        three.js r170 (MIT, licence included)
fonts/         DM Sans (SIL Open Font License, licence included)
```

## Honest notes

- The art is procedural: no downloaded models or textures.
- Keyboard and mouse or gamepad. No touch controls.
- Developed with scripted runs in a software-rendered browser (a simple test driver completes the whole route, including the bridge jump), then checked on a real GPU.
- `?q=low` forces the lighter rendering path; `?auto` lets the test driver take the wheel.

The game's own code is MIT licensed (see `LICENSE`). Built by Milan Gupta.

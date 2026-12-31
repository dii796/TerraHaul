# TerraHaul progress

## 2026-12-30: excavator bucket pressing
Fixed: a bucket curled to tilt 0.56 or more, lowered onto soil, passed through it
(neither pressing nor cutting ran). Pressing contact now covers those angles (fleet.js).
Regression added to press-test.js: fails on the old code, passes now.
Passed: validate.sh, press.sh, checks.sh, extra.sh.
Not run: browser tests, Android device test, APK rebuild.

## 2026-12-30: tipped bucket penetration
Manual boom-down now stops when the bucket is more than 0.15 m deep (fleet.js).
From a raised start, worst depth fell from about 1.5 m to 0.18 m in probe runs.
Arm, curl and automatic modes are not limited by this.

## Open
- Roller extrusion, vehicle sinking/steering, clipping, black flashes, textures,
  world connectivity: not examined this session.

## Roadmap (after soil physics)
[ ] A terrain and biomes  [ ] B rivers, lakes, water  [ ] C rock deposits
[ ] D crusher  [ ] E screener, conveyors  [ ] F contracts, economy
Keep existing prices and saves; conserve mass; test and log each stage.

## 2026-12-31: Stage 2, menu scrolling (partial verification)
Cause: `* {touch-action:none}` stopped swipes that began on many menu items (buttons, sliders,
headings) from scrolling. The block is now limited to canvas and #ui.
Opening a menu releases held controls. Headless Chromium touch test: Controls panel scrolls at
640x360 and 844x390; home, garage, pause fit at all four sizes.
Unverified: Settings, Fleet list, quick menu, swipe-without-activating, real phone.
Stage 1 (control rebuild): NOT started.

## 2026-12-31: vehicle collision (collision.js)
Compound boxes on the ground plane; push depends on mass, traction and momentum. Parked
vehicles move only on contact. collision-test.js passes: dozer pushes pickup, pickup cannot
move dozer, excavator tracks and bucket swing push pickup.
special.js: dump truck moved aside, as the skid steer digging run now stops against it.
Limits: no vertical stacking/tipping; raised dump bed and attachments have no own shapes;
contact not tested in a browser or on a phone.
Next: soil resistance (not started), flattening, tyre prints, designs, audio.
Controls rebuild still not started.

## 2026-12-31: dump truck front-wheel steering
Centre articulation removed. Ackermann front steering (35° inner, 26° outer), less lock at
speed, rigid chassis. Narrow front frame and cab raised 0.28 m for tyre clearance.
truck-test.js and validate/press/checks/extra pass. NOT verified visually (garage view was
blocked) or on a phone: check tyre clearance over bumps and the cab camera.

## 2026-12-31: V11.0 ground graphics, first pass
ground.py: new procedural 1K dirt/gravel colour, normal and AO/roughness maps. scatter.js: four
fragment shapes, distance thinning, fewer on packed ground, darker when dug. Stronger normals, 8x anisotropy.
Visible change at default camera is SUBTLE. Not done: separate mud/clay/sand/rock/grass sets,
triplanar, height blending, 2K, quality-tier textures, dynamic fragments, glitch audit,
close-up comparisons, device performance.

## 2026-12-31: V11.1 checkpoint, excavator only (rig.js)
New: swept-tail counterweight, sloped-front glazed cab with frame, seat, levers, mirror, wiper,
rotating beacon. Kept: existing boom, stick, bucket, tracks and material library (metal.js).
Not verified: cab camera, close-ups, triangle/draw-call counts, phone performance.
Pending: rest of excavator list, new textures/wear, LODs, then loader, bulldozer, dump truck,
roller, grader, pickup, skid steer.

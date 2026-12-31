# TerraHaul 8.1 • Environment test build

This build continues the existing TerraHaul 8.0 game and its Pine Cut save format. The scope is environmental interaction. The next roller and graphics passes are on hold. The original vehicles, maps and jobs remain. Android package in.terrahaul.pinecut4, build 81, minimum Android 8 with WebGL 2. Use the Android ZIP if direct APK downloads fail. Extract the APK and open it to update the installed test build. Keep existing app data. Browser storage is separate.

## Play the changes

- Pick the bulldozer under Fleet. Switch on Float and drive straight ahead from its original parking spot. A loose rock and a small pine are in that lane. Maintain pressure to fell the tree. Back away and engage the stump again with the low blade to dig it out.
- On the excavator choose More → Site tools, then Breaker, Grapple, Saw or Bucket. Stop, release any chain and empty the tool before changing it. Work mode uses the left pad for reach and swing. Use the right pad for height. A boulder is between the excavator's reach area and the truck lane, near world X 7.8, Z 4.15.
- Select Run and lower the red breaker until its tip contacts rock. Hold position for repeated impacts. Stop the tool before repositioning. Gravel-sized pieces below 0.20 m radius cannot be fractured further. The second reference video informed the hanging red housing, short chisel stroke and impact timing.
- Lower the grapple over a loose rock or trunk, tap Grip, then Raise. Swing above the truck bed and tap Open. Use the saw on a fallen trunk to halve it. Cut long trunks to 5.5 m or less for the bed.
- Drive the lowered loader bucket into loose stones, lift and curl, then use Dump above the lowered bed. The HUD includes solid volume and weight. Each carried object has one owner.
- More → Site tools attaches a chain to a nearby eligible log or rock. Drive away to tension it. Stop the loaded truck within 10 m of the yard depot at X −14, Z 4, then choose Sell timber. Timber credits appear in Site tools.
- Pause to save. Use the same app installation or browser file for reload tests.

## Fixes

Static obstacle proxies were replaced by persistent rock and tree records. Nearby bodies use 12 m spatial bins, a 19 m activation window, gravity, friction, resistance and ground checks. The game draws instanced bodies and recycles debris. Removed objects keep their IDs across terrain shifts. Terrain edits preserve excavated bed height. Grass bends and recovers on traffic, with clearing and gravel masks for disturbed ground.

Tool contacts now handle hard material, progressive felling, root disturbance and breakage. The stump waits for a fresh contact after felling. Rock splitting conserves total rock mass, with the parent retired. Bucket and truck dumps account for solids even with zero loose soil. Payload affects motion and hydraulics. The breaker, saw and grapple have separate controls and geometry.

## Test record

All ten scripted checks passed in environment-test.js. These use the same simulation code as the game. Controlled placements isolate tool contact, support and delivery. See env.log for measurements.

| Check | Result and scope |
| --- | --- |
| 1 • Push | The simulated dozer moved a medium rock forward 3.24 m. |
| 2 • Undercut | Removing supporting soil with the terrain transfer function dropped the boulder 0.50 m. |
| 3 • Load truck | The moving loader collected a 0.264 t rock and transferred it once after positioning the raised bucket over the truck. |
| 4 • Fell | Sustained blade contact made a trunk and stump. A separate nine-second drive through the initial yard lane also pushed the stone and felled the pine. |
| 5 • Stump | Re-engaging removed the stump. The sampled surface dropped about 0.30 m and rose after a measured pour. |
| 6 • Grapple | Scripted jaw closure picked up the fallen log and raised it above 4 m. |
| 7 • Fracture | Off-target operation produced zero damage. Repeated contact made eight fragments, with mass error below 0.000000001 t. |
| 8 • Route | Six brush contacts and gravel pours cleared the sampled strip and set its gravel surface. Felling and stump work were exercised separately. A continuous manual forest-to-road run remains unverified. |
| 9 • Return | Shifted the origin 144 m, unloaded distant seeds and returned. The displaced rock appeared once and road edits remained. |
| 10 • Restart | A serialized save survived simulation reset and restore. Chromium also recovered the selected breaker, retired rock and eight live fragments from IndexedDB after removing the fallback save and reloading. |

Additional passing checks covered sawing, log transfer and sale, chain pull, insufficient vehicle force, burial and exposure, lost root support and reverse transport of 3.60 m³ over 50.02 m without loss. The existing conservation test passed ten cycles without compaction. Earlier regression runs covered blade resistance, truck discharge, wheel support, stream shifts and compaction. Logs in this project include runs during development.

Chromium touch emulation passed simultaneous steering, drive and hydraulics, pinch, work/travel and parking. Layout checks passed at 1280×720, 1600×720, 1920×1080, 2400×1080, 844×390 and 640×360. These tests suppress GPU draws. Breaker.png is a separate 1280×720 WebGL capture. The Android build passed signature verification, matched the V8.0 signing certificate and matched the standalone HTML byte for byte inside the APK.

## Remaining limitations

No physical Android installation, phone FPS, thermal load, device-specific touch ergonomics or download on the original phone was verified. The simulation uses simplified sphere and capsule contacts, a tension line, discrete payload slots, equal saw halves and instanced foliage. Branches follow the tree and wind. Individual branches and chain links have no independent rigid bodies. Dense piles, abrupt tool movements and steep ground can still show overlaps. Active simulation pauses outside the local window. Ground support is sampled rather than a full soil stress calculation. Gravel and grass are surface representations. Long-lived changes increase save size. This is a test build.

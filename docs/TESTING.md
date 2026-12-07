# Testing and Validation Results: Cessna 150M

Method: automated run in headless Chromium. Expected values are calculated separately: weight = 1,125 + loads; moment = 36,600 + sum(load x arm); CG = moment / weight.
Loads: Pilot / Passenger / Baggage 1 / Baggage 2 / Fuel (lbs).

| Test | Loads | Expected | Actual | Baggage status | Result |
|---|---|---|---|---|---|
| 1 | 170 / 170 / 0 / 0 / 135 | 1,600 lbs; 55,530 lb·in; 34.71 in; WITHIN ALLOWABLE WEIGHT; WITHIN CG LIMITS | 1,600 lbs; 55,530 lb·in; 34.71 in; WITHIN ALLOWABLE WEIGHT; WITHIN CG LIMITS | WITHIN LOAD LIMITS | PASS |
| 2 | 120 / 0 / 0 / 150 / 30 | 1,425 lbs; 55,140 lb·in; 38.69 in; WITHIN ALLOWABLE WEIGHT; AFT CG LIMIT EXCEEDED | 1,425 lbs; 55,140 lb·in; 38.69 in; WITHIN ALLOWABLE WEIGHT; AFT CG LIMIT EXCEEDED | LOAD LIMIT EXCEEDED: AREA 2, COMBINED | PASS |
| 3 | 200 / 200 / 80 / 40 / 135 | 1,780 lbs; 66,350 lb·in; 37.28 in; EXCEEDS MTOW; WITHIN CG LIMITS | 1,780 lbs; 66,350 lb·in; 37.28 in; EXCEEDS MTOW; WITHIN CG LIMITS | WITHIN LOAD LIMITS | PASS |
| 4 (hypothetical empty weight 1,150 lbs at 30.00 in) | 170 / 0 / 0 / 0 / 0 | 1,320 lbs; 41,130 lb·in; 31.16 in; limit 31.68 in; WITHIN ALLOWABLE WEIGHT; FORWARD CG LIMIT EXCEEDED | 1,320 lbs; 41,130 lb·in; 31.16 in; WITHIN ALLOWABLE WEIGHT; FORWARD CG LIMIT EXCEEDED; pitch -3.5 deg nose down; CAUTION: NOSE GEAR OVERLOAD RISK | WITHIN LOAD LIMITS | PASS |

- Test 1 is the POH sample loading. The app gives 55,530 lb-in (CG 34.71 in). The POH gives 55,600 (34.75 in) because it reads moments rounded to 0.1 thousand.
- Forward limit: 31.50 in at 1,280 lbs, 32.20 at 1,440, 32.90 at 1,600. It cannot be crossed with the handbook empty CG, so Test 4 uses a hypothetical empty weight and CG (not Cessna 150M data) to show the warning.
- Tests 1 to 4 were re-run on 2026-12-07 in the full page (index.html with all scripts, Three.js r147, headless Chromium, 1400 x 900). The telemetry and status banners matched the table above for all four, with no script errors.
- Not tested: physical iOS or Android devices, Safari, Firefox.

## Checks after removing entry caps
- Aft Cargo set to 2,000 lbs: CG 65.47 in (expected (36,600 + 2,000 x 84) / 3,125 = 65.47). Status: AFT CG LIMIT EXCEEDED, EXCEEDS MTOW, LOAD LIMIT EXCEEDED (AREA 2, COMBINED), TAIL STRIKE: CG AFT OF MAIN GEAR, pitch +13.1 deg nose up. PASS.
- Fuel typed as 300 lbs: accepted, LOAD LIMIT EXCEEDED: FUEL CAPACITY shown. PASS.
- Crew typed as 5,000 lbs: accepted, EXCEEDS MTOW shown. PASS.
- Zone regions do not overlap each other; in phone emulation each is at least 58 px wide and 56 px tall.

## Forward CG limit, main gear station
- Main wheel station 47.1 in and nose wheel -10.8 in are from the POH Section 6 equipment list (wheelbase 57.9 in against the published 58 in).

## Block loading
- Block weight box empty: dropping that block shows a message asking for a weight. PASS.
- Crew block 75, Cargo block 40, Fuel block 30 (each in its own box): Crew block dropped on Crew gives 75 lbs, Cargo block on Forward Cargo gives 40, Fuel block on Fuel gives 30; a Fuel block cannot be dropped on a payload zone. Changing one block's weight does not change the others. PASS.

## Zone transfers
- Dragging Forward Cargo (100 lbs) onto Aft Cargo moves all 100 lbs. PASS.
- Move payload, Forward Cargo to Aft Cargo, 50 lbs, on 100 lbs: leaves 50 forward and 50 aft. PASS.
- Test 4 (hypothetical, not real 150M data): basic empty 1,150 lbs at 30.00 in, pilot 170 lbs. Expected: weight 1,320 lbs, moment 41,130 lb-in, CG 31.16 in, forward limit 31.68 in at 1,320 lbs, so FORWARD CG LIMIT EXCEEDED, weight within MTOW, nose-down pitch. Actual: see results below.
- After Test 4, Reset to Zero Payload and Tests 1 to 3 restore 1,125 lbs at 32.53 in, and the telemetry label returns to Basic Empty Weight (BEW).
- Test 4 actual: 1,320 lbs; 41,130 lb-in; CG 31.16 in; limit 31.68 in; WITHIN ALLOWABLE WEIGHT; FORWARD CG LIMIT EXCEEDED; pitch -3.5 deg nose down; telemetry labelled HYPOTHETICAL. PASS.

## 3D Inspection view (js/view3d.js)
Checked by script in headless Chromium with software rendering, on Three.js r147 (the version the page loads) and r160, using a test page that stubs the app. Not run in the full page on a real device.
- The 3D tab shows the aircraft pitched about the main gear, with CG, weight and pitch readouts matching the 2D view. PASS.
- Station ruler labels follow the camera in all four angle presets (previously they lagged one move behind). PASS.
- Dropping a block from the tray onto a zone's weight card adds that block's weight to that zone (tested on the PAX card: 170 + 1,000 = 1,170 lbs). PASS.
- Tapping a card with a block armed adds the block's weight to that card's zone (PAX, Aft Cargo, Fuel, Crew each tested). PASS.
- With "Hide payload boxes" on, tapping the aircraft adds nothing; the people, baggage and fuel stay visible but see-through. PASS.
- Baggage items appear as the load nears the placard and turn red over it; the fuel level rises with the fuel load. Checked in screenshots. PASS.
- Not tested: touch gestures (pinch zoom, tap to load) on a physical phone or tablet, Safari, Firefox, and the page with Three.js blocked (the 2D view is expected to keep working).
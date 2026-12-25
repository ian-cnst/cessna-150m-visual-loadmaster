# Testing and validation

This is a static browser application with no automated test runner. Cessna preset weights, moments, and CG values below were independently recalculated against the current source model; selected cases were also checked in Chromium. Takeoff outcomes and fleet preset values are reference outputs calculated from the current model code, not real aircraft performance data.

## Cessna 150M validation presets

Default takeoff conditions are 30°C, 21 ft airport elevation, and NAIA 06/24 (3,737 m). Loads are listed as Crew / Passenger / Baggage 1 / Baggage 2 / Fuel in pounds. Moment is calculated as empty moment plus the sum of each load multiplied by its arm; CG is total moment divided by total weight.

| Test | Loads (lb) | Weight; moment; CG | Expected limit and takeoff result | Result |
|---|---|---|---|---|
| 1 — Standard Dual + Full Fuel | 170 / 170 / 0 / 0 / 135 | 1,600 lb; 55,530 lb·in; 34.71 in | Within weight, CG, and load limits; simulated takeoff reaches 50 ft at 472 m | PASS |
| 2 — Pilot + Partial Fuel | 170 / 0 / 0 / 0 / 60 | 1,355 lb; 45,750 lb·in; 33.76 in | Within weight, CG, and load limits; simulated takeoff reaches 50 ft at 334.1 m | PASS |
| 3 — Aft CG & Baggage Exceedance | 120 / 0 / 0 / 150 / 30 | 1,425 lb; 55,140 lb·in; 38.69 in | Aft CG and area 2/combined baggage limits exceeded; takeoff simulation reports a tail strike | PASS |
| 4 — Hypothetical BEW Shift | 170 / 0 / 0 / 0 / 0 | 1,320 lb; 41,130 lb·in; 31.16 in | Hypothetical BEW 1,150 lb at 30.00 in; forward limit 31.68 in; no-fuel caution and takeoff blocked | PASS |
| 5 — Overweight & Placard Stress Test | 200 / 200 / 130 / 50 / 135 | 1,840 lb; 70,390 lb·in; 38.26 in | MTOW, aft CG, and baggage limits exceeded; takeoff simulation reports a climb failure | PASS |

- Test 1 is based on the POH sample loading. The application calculates 55,530 lb·in (CG 34.71 in); the POH reports 55,600 lb·in (34.75 in) using moments rounded to 0.1 thousand.
- The forward limit is 31.50 in at 1,280 lb, 32.20 in at 1,440 lb, and 32.90 in at 1,600 lb. The forward limit cannot be crossed using the handbook empty CG and the modeled loading arms. Test 4 is intentionally hypothetical and is not Cessna 150M data.
- Tests 1–3 and 5 restore handbook empty-weight data. Test 4 applies the hypothetical empty weight until another preset or **Clear All Loads** is selected. Clear All Loads removes payload and fuel.
- The takeoff simulation blocks a takeoff when there is no payload or no fuel. Test 4's no-fuel case therefore verifies the warning/guard, not an actual takeoff run.

## Cessna loading and limits checks

These cases verify that typed loads are accepted and limit exceedances are reported rather than silently capped:

- Aft Cargo at 2,000 lb: weight 3,125 lb, moment 204,600 lb·in, CG 65.47 in. Expected: aft CG/MTOW/load-limit warnings and CG behind the main gear.
- Fuel at 300 lb: accepted; fuel-capacity exceedance is shown.
- Crew at 5,000 lb: accepted; MTOW exceedance is shown.
- Crew, PAX, Cargo, and Fuel blocks use independent amount fields. Empty block amounts prompt for an amount; incompatible block/zone types are rejected.
- A 100 lb payload moved from Forward Cargo to Aft Cargo transfers all 100 lb when dragging one loaded zone to another. The Move payload form transfers only the requested amount; moving 50 lb leaves 50 lb in each zone.
- On mobile-width emulation, loading zones remain individually targetable and the 2D profile can be zoomed and panned.

## Fleet preset reference outputs

Calculated from each aircraft's **Typical Load** preset at the default conditions above and on NAIA 06/24. Fleet weights are in kg; CG is % MAC. Distances are simulated distances to the model's 35 ft obstacle height. These values are for regression comparisons only.

| Aircraft | Preset passengers | Takeoff weight | CG | Model status / result | Distance to 35 ft |
|---|---:|---:|---:|---|---:|
| Boeing 777-300ER | 358 | 293,682 kg | 28.50% MAC | SAFE / normal | 2,232.2 m |
| Airbus A380-800 | 412 | 466,518 kg | 32.04% MAC | SAFE / normal | 2,132.0 m |
| Airbus A320-200 | 145 | 66,984 kg | 31.31% MAC | SAFE / normal | 1,876.7 m |
| ATR 72-600 | 63 | 21,552 kg | 29.56% MAC | SAFE / normal | 1,243.9 m |

A prior browser smoke check confirmed the Boeing 777 Typical Load receipt showed 293,682 kg. Changing units to imperial displayed pounds while preserving the underlying metric load; switching back restored the metric display.

## Manual regression checklist

Run these checks when changing the app. They describe expected behavior and are not a claim that every browser/device combination has been tested.

- **Aircraft selection:** switch among Cessna 150M, 777-300ER, A380-800, A320-200, and ATR 72-600; confirm the selected aircraft name, profile, manifest, telemetry, and active load presets update together.
- **Presets and reset:** check the five Cessna tests and each fleet load preset. Confirm **Clear All Loads** clears payload/fuel; confirm the takeoff **Reset** button resets only the takeoff display and preserves loads.
- **Loading:** type a value or use sliders where available; load a block by drag-and-drop and by tap-to-arm then tap a compatible zone. Check that invalid block/zone combinations are rejected and capacity/placard exceedances are visible.
- **Units:** switch between kg · m and lbs · ft with nonzero block and manifest values. Confirm values convert for display/input without changing the model's load or result.
- **Takeoff conditions:** select each runway, vary temperature and elevation, and choose Day/Afternoon/Night. Confirm runway, temperature, and elevation update the result; time of day changes scenery only. Verify temperature and elevation are clamped to their control ranges.
- **Takeoff controls:** try Start takeoff with no payload and with no fuel; then run a valid and an unsafe preset. Confirm the simulation/result updates and Reset returns it to ready without changing the manifest.
- **Visualization and responsive layout:** test 2D/3D tabs, 2D zoom/fit/pan, 3D angle/zoom/orbit controls, mobile horizontal aircraft-name scrolling, and the collapsible status banners at phone width.
- **Receipt and theme:** open the load sheet receipt in both modes and check that light/dark theme switching remains usable.

## 3D inspection checks

The Cessna 3D inspection view was checked in headless Chromium using Three.js r147 and r160. The checks used a test page that stubs the application; they were not full-page tests on a physical device.

- CG, weight, pitch, and loaded zones track the 2D state.
- Station ruler labels remain aligned across the four camera presets.
- Dragging or arming a block and tapping a compatible 3D load card adds the load to that zone.
- With **Hide payload boxes** enabled, tapping the aircraft does not add a load; displayed people, baggage, and fuel remain visible.
- Baggage visualization responds to the placard threshold and fuel visualization responds to fuel load.

## Model boundaries and untested environments

- Main wheel station 47.1 in and nose wheel station −10.8 in are from the POH Section 6 equipment list; the resulting wheelbase is 57.9 in versus the published 58 in.
- Zero-fuel, landing, and ramp limits are not modelled for the Cessna. Airliner CG limits, arms, and some empty-weight assumptions are training estimates.
- Takeoff performance is a simplified simulation, not certified data. It does not model wind, runway slope, or runway-surface effects.
- Physical iOS/Android devices, Safari, Firefox, and WebGL/CDN failure behavior have not been fully tested. The 2D profile is the fallback when 3D is unavailable.

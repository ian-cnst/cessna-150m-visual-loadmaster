# Interactive Visual Loadmaster

> **Training use only.** This application is not approved for flight planning, dispatch, or operational weight-and-balance decisions.

An interactive, browser-based weight-and-balance and takeoff-training application. It includes a handbook-based Cessna 150M model and four simplified airliner models. Loads, center of gravity (CG), limit checks, and takeoff results update as you work.

## Run the application

Open `index.html` in a modern browser. There is no build step. To deploy it, upload the project folder to a static web host.

The 3D views load Three.js r147 from unpkg and therefore need network access and WebGL support. If 3D is unavailable, switch to **2D Profile**.

## Use the application

1. Choose an aircraft from the tabs below the header: Cessna 150M, Boeing 777-300ER, Airbus A380-800, Airbus A320-200, or ATR 72-600.
2. Add loads using the blocks above the profile: enter an amount, then drag a block to a compatible zone, or tap the block and then a zone. You can also edit the Load Manifest directly; its sliders are available for fleet loads. Passenger amounts are seat counts in the airliner models; cargo and fuel amounts are weights.
3. Review the status banners, manifest, live telemetry, and CG envelope. The 2D profile shows station loads and pitch; **3D Inspection** shows the aircraft, load zones, CG, and envelope in a rotatable model.
4. Use **Runway**, **Temp**, and **Elevation** to set the takeoff scenario. Select **Day**, **Afternoon**, or **Night** to change the scene lighting. Temperature and elevation affect the simplified takeoff model; time of day changes the scene appearance only.
5. Use **Start takeoff** to run the animation and review the result. **Reset** returns the takeoff display to its ready state without clearing the loads. Use **Clear All Loads** to clear the payload and fuel.
6. Choose **kg · m** or **lbs · ft** in the controls. Switching units changes the displayed/input units, not the underlying load. Both unit systems are shown where space allows.
7. On mobile, status banners can be collapsed. The 2D profile fits by default; zoom in to pan horizontally. The 3D view supports camera presets, orbit, and zoom controls.

The header theme button switches between light and dark themes. The hero illustration cycles through the aircraft in the fleet.

### Presets

The Cessna page has five validation tests plus **Clear All Loads**. Test 4 temporarily uses a hypothetical empty weight to demonstrate a forward-CG exceedance; it is not real Cessna data. Test 5 deliberately exceeds weight and baggage limits.

Each airliner has four load presets: **Typical Load**, **Overweight**, **Aft-Heavy (Tail Down)**, and **Forward-Heavy**. The fleet's **Clear All Loads** button restores that selected aircraft's empty load.

## Aircraft models and assumptions

### Cessna 150M (1977, standard tanks)

| Item | Model value |
|---|---|
| Datum | Front face of firewall |
| Basic empty weight and moment | 1,125 lb; 36,600 lb·in |
| Maximum takeoff weight | 1,600 lb |
| Forward CG limit | 31.5 in through 1,280 lb, then linear to 32.9 in at 1,600 lb; held at 32.9 in above that |
| Aft CG limit | 37.5 in |
| Arms | Seats 39 in; fuel 42 in; baggage area 1 at 64 in; area 2 at 84 in |
| Baggage placards | Area 1: 120 lb; area 2: 40 lb; combined: 120 lb |
| Usable fuel | 22.5 US gal (135 lb at 6 lb/gal) |
| Main and nose wheel stations | 47.1 in and −10.8 in |

The Cessna accepts typed and block-loaded weights without entry caps and flags limit exceedances. Baggage placards and fuel capacity are warnings, not enforced loading limits. Its displayed pitch is an exaggerated visual cue, not a physical attitude calculation. Zone arms are single points; zero-fuel, landing, and ramp-weight limits are not modelled.

### Airliner training models

| Aircraft | Airline livery | Seats | MTOW | MZFW | MLW | Fuel capacity |
|---|---|---:|---:|---:|---:|---:|
| Boeing 777-300ER | Emirates | 421 | 351,534 kg | 237,682 kg | 251,290 kg | 145,570 kg |
| Airbus A380-800 | Etihad | 484 | 560,000 kg | 361,000 kg | 386,000 kg | 253,983 kg |
| Airbus A320-200 | Lufthansa | 170 | 77,000 kg | 62,500 kg | 66,000 kg | 19,004 kg |
| ATR 72-600 | Cebu Pacific | 78 | 23,000 kg | 21,000 kg | 22,350 kg | 5,000 kg |

Airliner limits and capacities are sourced from the manufacturer or type-certificate documents listed below, but these are **not complete operational aircraft models**. The 777 and A380 operating empty weights are typical estimates, not ACAP figures; the ATR empty weight is derived from its maximum zero-fuel weight and payload; the A320 empty weight is an ACAP figure. Airliner CG limits, zone arms, and some loading assumptions are simplified training estimates. Passenger mass is modelled as 84 kg per person; cargo-hold capacity uses 160 kg/m³; fuel uses 0.785 kg/L.

### Takeoff and visualization assumptions

- The takeoff model is a simplified one-dimensional training simulation calibrated to reference takeoff field lengths. It is not certified performance data.
- Runway choices are NAIA 06/24 (3,737 m), NAIA 13/31 (2,258 m), and a short grass strip (450 m). The model uses runway length; it does not model wind, slope, or runway-surface effects.
- Airport elevation and outside-air temperature affect modeled air density. Time-of-day selection changes the visual environment, not takeoff performance.
- 3D aircraft drawings and the hero illustrations are visualizations, not engineering drawings.

## Project files

- `index.html` — page structure and script loading.
- `css/styles.css`, `css/fleet.css` — shared and fleet layouts.
- `js/data.js`, `js/physics.js`, `js/app.js` — Cessna configuration, calculations, and interaction.
- `js/fleet-data.js`, `js/fleet.js`, `js/sim.js` — airliner configurations, loading, and takeoff simulation.
- `js/view.js`, `js/view3d.js`, `js/view3d-fleet.js` — 2D and 3D aircraft views.
- `js/loadsheet.js` — load sheet receipt.

See [docs/TESTING.md](docs/TESTING.md) for validation cases, model reference outputs, and a manual regression checklist.

## References

- Cessna Model 150M Pilot's Operating Handbook (1977), Section 6: loading arrangement, baggage limits, sample loading problem, and CG limits.
- Cessna Model 150M Pilot's Operating Handbook (1977), Section 1, Figure 1-1: three-view dimensions and wheelbase.
- FAA Type Certificate Data Sheet 3A19, Revision 50, Model 150M.
- Cessna 150 Series 1977 Service Manual, D2011-1-13, Figure 1-1.
- FAA Aircraft Weight and Balance Handbook (2016).
- Boeing 777 ACAP (D6-58329-2 Rev G) and EASA TCDS IM.A.003.
- Airbus A380 Aircraft Characteristics and EASA TCDS EASA.A.110.
- Airbus A320 Aircraft Characteristics and EASA TCDS EASA.A.064.
- ATR 72-600 Fact Sheet.

The aircraft drawing is original; reference photos were used only as visual guidance. The Archivo variable font is bundled locally and falls back to system fonts if unavailable.

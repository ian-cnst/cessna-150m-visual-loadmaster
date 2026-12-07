# Weight and Balance Calculator: Interactive Visual Loadmaster

Training use only. Not for flight planning or dispatch.

## Run and deploy
Open `index.html` in a browser. No build step. To deploy, upload the folder to any static host (GitHub Pages, Netlify, and so on).
Fonts load from Google Fonts; offline, the page falls back to system fonts.

## User guide
1. The aircraft is the 1977 Cessna 150M, shown in the header.
2. Type a weight in the box beside a Crew, PAX, Cargo or Fuel block, then drag that block onto a zone, or tap a block and then a zone (Esc or a second tap deselects). Each block has its own weight box and there are no preset sizes.
3. Or type weights in the Load Manifest, use - / + / 0, or use the fuel slider.
4. Transfer weight by dragging a loaded zone onto another (all of its weight moves), or use "Move payload" for a partial amount.
5. Read the annunciators, telemetry, pitch readout and CG envelope. Red means a limit is exceeded.
6. The validation buttons load the test cases (Test 4 uses a hypothetical empty weight). "Reset to Zero Payload" clears all loads.

## Files
`index.html`, `css/styles.css`, `js/data.js` (presets), `js/physics.js` (calculations), `js/aircraft.js` (side-view drawing), `js/view.js` (rendering), `js/interaction.js` (drag, tap, keyboard), `js/app.js` (state).

## Cessna 150M (1977, standard tanks)
| Item | Value |
|---|---|
| Datum | Front face of firewall |
| BEW and moment (POH sample problem) | 1,125 lbs, 36,600 lb-in |
| MTOW | 1,600 lbs |
| Forward CG limit | 31.5 in up to 1,280 lbs, linear to 32.9 in at 1,600 lbs (held at 32.9 above) |
| Aft CG limit | 37.5 in |
| Arms | Seats 39, fuel 42, baggage area 1 64, area 2 84 in |
| Baggage placards | Area 1 120, area 2 40, combined 120 lbs (flagged, not enforced) |
| Usable fuel | 22.5 US gal (135 lbs) |
| Main wheel, nose wheel stations | 47.1 in, -10.8 in (POH Section 6 equipment list; wheelbase 57.9 vs published 58 in) |

There are no entry caps: any weight can be typed or dragged in, and exceedances are flagged in red (baggage placards, fuel capacity of 135 lbs, maximum weight, CG limits). Test 2 deliberately loads 150 lbs in baggage area 2, above its placard. With the handbook sample empty weight the forward limit cannot be crossed, because every loading arm is aft of the empty CG. Test 4 demonstrates it by using a hypothetical basic empty weight of 1,150 lbs at 30.00 in (not real Cessna 150M data); Reset to Zero Payload and Tests 1 to 3 restore the handbook values.

## Model notes and assumptions
- Zone arms are single points. Zero fuel, landing and ramp weight limits are not modelled.
- Pitch angle is an exaggerated visual cue, not a physical simulation. Neutral is the middle of the CG envelope.
- The full tail-strike state triggers only if CG reaches the main gear station (station 47.1 in). Try 2,000 lbs in Aft Cargo to see it; an aft-limit exceedance still raises the nose and lowers the tail.
- Fuel uses 6 lbs/gal.

## References
- Cessna Model 150M Pilot's Operating Handbook (1977), Section 6: page 6-7 (loading arrangement and baggage limits), page 6-9 (sample loading problem), page 6-12 (CG limits).
- Same handbook, Section 1, Figure 1-1, page 1-2 (three view: 58 in wheelbase, 12 in propeller clearance); propeller diameter 69 in.
- FAA Type Certificate Data Sheet 3A19, Revision 50, Model 150M, pages 9-10 (datum, CG range, maximum weight, seat and fuel arms).
- Cessna 150 Series 1977 Service Manual, D2011-1-13, Figure 1-1 (length 23 ft 11.5 in, height 8 ft 6 in).
- FAA Aircraft Weight and Balance Handbook (2016) (method and terminology).
- Reference photos were used only as a visual guide; the drawing is original.
- IBM Plex Sans font, Google Fonts. Numbers use tabular figures so they keep a fixed width.

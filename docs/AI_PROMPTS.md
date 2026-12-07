# AI Prompt Documentation

Tool: Claude (Anthropic) & Gemini (Google). Claude generated the initial code, interface, drawings, calculations, drag and drop, and tests from Prompt 1, and Gemini assisted with later 3D overlay refinements.
Add any later prompts, and note what the group reviewed, tested or changed.

## Prompt 1 (initial build)

````text
Act as a Senior Frontend Engineer and Aviation Systems UI Designer. Build a complete, responsive, single-page web application titled **"Weight and Balance Calculator: Interactive Visual Loadmaster"** using clean, modular HTML5, CSS3, and Vanilla JavaScript (zero external build tools required so it runs directly in any browser and deploys cleanly).

### 1. Visual Identity & Design Constraints
Design the interface to look like a real-world **Electronic Flight Bag (EFB) and aviation dispatch engineering tool** (inspired by ForeFlight, Jeppesen charts, and Boeing/Garmin avionics manuals).
- **Strict Visual Guardrails (DO NOT USE):**
  - NO purple, indigo, or neon gradients.
  - NO dark-mode glassmorphism cards, glowing borders, or floating blobs.
  - NO emojis anywhere in the UI, buttons, or loading zones.
  - NO generic marketing headers or oversized pill badges.
- **Color System (High-Contrast Aviation Dispatch Daylight Palette):**
  - Primary Canvas: `#F3F4F6` (Technical Paper Gray)
  - Instrument Panels / Cards: `#FFFFFF` with crisp `1px solid #D1D5DB` structural hairline borders and `4px` border radius.
  - Typography Ink: `#111827` (Primary), `#4B5563` (Secondary labels).
  - Reference / Datum Accent: `#0F4C81` (Avionics Navy).
  - Semantic Status Colors ONLY: Nominal/Safe `#15803D` (bg `#DCFCE7`), Caution `#B45309` (bg `#FEF3C7`), Exceedance/Warning `#B91C1C` (bg `#FEE2E2`).
- **Typography:**
  - Use `'IBM Plex Sans', 'Inter', system-ui, sans-serif` for labels and headings.
  - Use `'IBM Plex Mono', 'JetBrains Mono', monospace` with `font-variant-numeric: tabular-nums` on **every** weight, arm, moment, and CG readout so numbers never shift width during live updates.

---

### 2. Interactive 2D Aircraft Side-Profile Visualization (Custom SVG)
- Render a crisp, CAD/blueprint-style 2D side-profile SVG for each aircraft showing fuselage contours, wing cross-section, empennage, nose gear, and main landing gear.
- **Engineering Overlays:**
  - Vertical dashed **Datum Line (STA 0.0)** at the nose/reference point.
  - Horizontal **Station Ruler** along the bottom showing inch markings.
  - Triangular **Main Landing Gear Pivot Fulcrum** marker beneath the main wheel.
  - Live **Center of Gravity (CG) Pointer** along the fuselage axis that moves horizontally in real time as weight distribution changes, changing color if it crosses the forward or aft CG limits.
- **Loading Zones on Aircraft:**
  - Render all 5 required zones (**Crew**, **Passenger (PAX)**, **Forward Cargo**, **Aft Cargo**, **Fuel**) as distinct, clickable/droppable bounding regions positioned accurately along the fuselage/wing profile. Each zone displays its name, station arm (`in`), and current loaded weight (`lbs`).

---

### 3. Dual-Mode Interactive Loading (Drag-and-Drop + Mobile/Numeric Controls)
Support both desktop drag-and-drop and touch/mobile precision input without relying solely on drag-and-drop:
1. **Drag-and-Drop Dispatch Tray & Zone Transfers:**
  - Provide draggable standard load blocks (e.g., `Crew +170 lbs`, `PAX +170 lbs`, `Cargo +50 lbs`, `Heavy Cargo +200 lbs`, `Fuel +60 lbs`) that users can drag into any aircraft zone.
  - Allow users to **drag an active load directly from one zone to another** (e.g., shifting weight from Forward Cargo to Aft Cargo) to immediately observe moment and pitch changes.
2. **Mobile & Precision Load Manifest Table (Alternative Input):**
  - Below or beside the aircraft diagram, provide a structured **Load Manifest Table** listing each zone (`Crew`, `PAX`, `Forward Cargo`, `Aft Cargo`, `Fuel`), its Arm (`in`), a direct numeric `<input type="number">`, `-` / `+` increment buttons, a quick-clear (`0`) button, and calculated Moment (`lb·in`).
  - Include a dedicated Fuel slider + numeric input synced to the Fuel zone.

---

### 4. Real-Time Physics Pitch & Tilt Animation
- Anchor the aircraft SVG's CSS `transform-origin` precisely at the **Main Landing Gear ground contact point**.
- Whenever weight is added, edited, removed, or moved between zones, compute the CG offset relative to the neutral balance point and smoothly animate (`transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)`) the aircraft's pitch angle:
  - **Forward-heavy CG:** Nose pitches downward (compressing nose gear).
  - **Aft-heavy CG:** Nose pitches upward; if CG exceeds the aft limit past the main gear pivot, visibly tip the tail downward to warn of a tail-strike / aft-CG instability.
- Include a subtle horizon/ground reference line and a live **Pitch Attitude Readout (deg)** so the tilting effect is unmistakable.

---

### 5. Weight & Balance Telemetry, CG Envelope Graph & Status Annunciators
- **Live Telemetry Readouts (always visible, updating in real time):**
  - Basic Empty Weight (BEW) & Basic Empty CG
  - Maximum Take-Off Weight (MTOW)
  - Current Total Aircraft Weight
  - Remaining / Available Useful Load (`MTOW - Current Weight`, highlighted in red if negative)
  - Total Moment (`lb·in`)
  - Current Center of Gravity (`in`)
  - Allowable CG Limits (`Forward Limit` to `Aft Limit`)
- **2D CG Envelope Chart:**
  - Render an interactive SVG or HTML5 Canvas scatter plot with **CG Position (inches)** on the X-axis and **Total Weight (lbs)** on the Y-axis, showing the shaded safe operating envelope box/polygon and a live crosshair plotting the aircraft's current `(CG, Weight)` coordinate.
- **Status Indicators:**
  - Clear annunciator badges displaying:
    - **Weight Status:** `WITHIN ALLOWABLE WEIGHT` (Green) vs. `EXCEEDS MTOW` (Red)
    - **CG Envelope Status:** `WITHIN CG LIMITS` (Green) vs. `FORWARD CG LIMIT EXCEEDED` / `AFT CG LIMIT EXCEEDED` (Red)

---

### 6. Built-In Validation Test Scenarios & Responsive Layout
- **Validation Toolbar:** Include 3 one-click test scenario buttons plus a `Reset to Zero Payload` button so users can immediately verify required test conditions:
  - *Test 1: Nominal Dispatch (Safe Weight & CG)*
  - *Test 2: Aft CG Exceedance (Tail-Heavy)*
  - *Test 3: Over-MTOW Exceedance (Overweight)*
- **Device Compatibility:** Use responsive CSS Grid and Flexbox (`@media` breakpoints for desktop, tablet, and `375px` mobile viewports) with minimum `44px` touch targets on mobile devices.
````

## Follow-up prompts
- "we picked cessna 150 what do i need to still research?" (AI searched the data sheet and POH)
- "apply the changes" (AI added the Cessna 150M preset, sloping forward limit, baggage placards, and reran tests)
- "remove the other three just the cessna and make the color scheme of the website like this logo" (AI removed other presets and recolored from the DPR Aviation College logo)
- "bring back the previous color i dont like the new one" (AI restored the original palette)
- "i want it like this realistic- like" with a reference screenshot (AI drew an original shaded Cessna 150 side view in a similar style)
- Attached POH, service manual, data sheet, FAA handbook and photos; "is this all?", "continue" (AI checked figures against them, updated drawing and references)
- "remove all caps and move the zones on the airplane" (AI removed entry caps, kept flags for limits, drew zones as regions on the airplane)
- "how can i accomplish that" (AI found main gear station 47.1 in the equipment list and added editable basic empty weight and CG so the forward limit can be demonstrated)
- "follow this: ... It names no block sizes" (AI replaced the fixed-size blocks with a typed block weight)
- "each block should have its own block weight option not for all" (AI gave each block its own weight box)
- "remove it" (AI removed the Transfer amount menu; dragging a zone moves all its weight, Move payload does partial moves)
- "use icons (not emojis) for the crew pax cargo fuel ... replace current active aircraft with Chosen aircraft" (AI added line icons and renamed the header label)
- "can you just add the forward cg warning in the test cases" / "should it be within test case 4?" (AI added Test 4 with a hypothetical empty weight and removed the empty weight boxes)
- "can you make the ui look better? look aesthetically pleasing?" (AI refined spacing, headers, status lights, key readouts, button grouping and layout within the same palette)
- "revert to the old appearance" (AI removed the interface refinements and restored the previous layout and styling)
- "why is the alignment like this" (AI shortened the Test 4 label and made the test button bar an even grid)
- "the weight gets cut when the number is big fix it" (AI made number boxes grow to fit their value and restored the block label listener)
- "yes, then also apply the cut off numbers changes" (AI switched numbers from IBM Plex Mono to IBM Plex Sans with tabular figures to remove the dotted zero)
- "improve my 3d model view" with the 3D view file attached (AI rebuilt the 3D scene in real inches: shaped wing, tail, propeller and gear, painted fuselage, fixed station labels lagging one camera move, version-aware lighting)
- "what is the blue line, the plane is all blue. also can you add option in 3d to not show the payload boxes" (AI explained the pin stripe and zone boxes, removed the navy pin stripe, added a Hide payload boxes button)
- "i want to turn off the dropping of payload when they are hidden ... drop it in the zone boxes with the weight cards" (AI made weight cards the drop target and turned loading off while boxes are hidden)
- Screen recording of tray drops failing in 3D (AI made the 3D view follow a tray drag and load the zone under the pointer)
- "make the 3d models of cargo, fuel, crew, and pax distinct and realistic" (AI added a seated pilot and passenger, baggage items per area, and wing tanks with a fuel level)
- "the people's foot is outside the plane ... still show the models but a bit see through" (AI moved the feet onto the floor and made hidden-box mode see-through)
- "is the wing really sit on top of the roof with space?" (AI lowered the wing onto the cabin roof)
- "is the cg really outside the plane?" (AI added a CG marker inside the cabin and explained the rails are only the measuring scale)
- "bring back the ui prompt" (AI restored the Visual Identity section of Prompt 1 in this file)
- Screenshot of overlapping 3D zone cards when zoomed out; "send whole updated codes." (AI fanned the 3D zone cards around the fuselage perimeter with SVG leader lines, added bidirectional 2D collision avoidance with lower-bound clamping above the runway ruler, and added a zoom-responsive `.compact` card style in `styles.css`)
- Attached Performance Task 8 PDF; "based on this" (AI audited the application against all 10 technical requirements and the 5-criteria rubric, confirming full compliance and listing the 8 final submission deliverables)
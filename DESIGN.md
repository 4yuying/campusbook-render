---
name: CampusBook
description: A school explored through an illustrative spatial scene.
colors:
  ink: "#1c2637"
  muted: "#536379"
  paper: "#f6f7fa"
  line: "#d4dce5"
  scene-ground: "#a3b5c4"
  primary: "#1d293e"
  hud: "#293a4b91"
  hud-text: "#f8fafc"
  field: "#eef2f6"
  selection: "#2d4564"
typography:
  body:
    fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'
    fontSize: "16px"
  title:
    fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'
    fontSize: "18px"
    fontWeight: 590
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  action:
    fontSize: "22px"
    fontWeight: 570
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  label:
    fontSize: "12px"
    fontWeight: 600
rounded:
  field: "14px"
  control: "24px"
  sheet: "32px"
spacing:
  tight: "8px"
  compact: "12px"
  standard: "16px"
  roomy: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "10px 16px"
    height: "48px"
  field:
    backgroundColor: "{colors.field}"
    textColor: "#24334a"
    rounded: "{rounded.field}"
    padding: "11px"
  hud-control:
    backgroundColor: "{colors.hud}"
    textColor: "{colors.hud-text}"
    width: "46px"
    height: "46px"
---

# Design System: CampusBook

## Overview

**Creative North Star: "The scene is the app"**

The user-pinned Jaimin train-app video establishes the visual authority: a navigable object world, daylight, navy and cream materials, and small smoked-glass controls. CampusBook applies that language to its school model and room requests. The full-campus overview preserves the supplied school topology even though the reference frames its train more tightly.

The architecture and furniture are dimensional Blender exports. Their finishes, dimensions and furnishings remain illustrative; this system makes no photorealism or verified-room-fidelity claim. Three.js supplies rendering, lighting, cameras and interaction. The vector map keeps room links available when 3D cannot load.

**Key Characteristics:**
- Full-screen school and room scenes.
- Restrained floating controls with legible glass surfaces.
- Contextual request sheets and explicit prototype status.

## Colors

Cool blue surrounds warm cream architecture and navy furniture. The frontmatter records the shared interface palette; model material values remain in the Blender assets.

### Primary
- **Deep Navy:** primary request actions and strong selected states.
- **Smoked Navy Glass:** translucent HUD controls with light text.

### Neutral
- **Cool Ink and Muted Slate:** reading and supporting interface text.
- **Cool Paper and Pale Field:** sheets, forms and separating surfaces.
- **Blue Scene Ground:** the outer spatial field, with a lighter upper-left daylight gradient.

**The Scene Contrast Rule.** Place floating disclosures on a contrasting backing so their meaning survives light floors and dark furniture.

## Typography

The inherited native system sans stack is a confirmed convention of the pinned app reference. It serves compact application UI; the build has no editorial display face or hero typography.

### Hierarchy
- **Screen heading:** requests heading (28px, 590 weight, -0.03em tracking).
- **Primary sheet action:** frontmatter action role; the smallest breakpoint reduces it to 21px.
- **Room title:** frontmatter title role, followed by room identity, floor and use in a compact inline summary (10px).
- **Fields:** readable input text (16px), with compact labels (12px).
- **Supporting copy:** notes and request details (12–14px).
- **Scene labels:** room labels use system sans at 20 SVG units, scaled with the map; their apparent size changes with zoom.

**The Direct Heading Rule.** Put floor identity in the room summary. Do not reintroduce the removed uppercase eyebrow above the title.

## Layout

The scene occupies the dynamic viewport. Desktop keeps a full-campus overview surrounded by breathing room; mobile uses nearly the available width. The map and Blender canvas share the same transform, preserving label alignment through pan and zoom. Initial scale is 1.08; Fit campus returns scale to 1. Zoom is bounded from 1 to 2.8.

Controls respect safe-area insets. Top controls are approximately 46px square; the Fit campus control is 44px. The mobile booking sheet sits 12px from the viewport edges. At 900px and wider it becomes a 390px panel at the lower right, leaving the room visible. A separate compact adjustment applies at 360px and below. Forms use a two-column field grid and a scrollable sheet body. The requests surface has a 600px maximum width.

**The Continuous Scene Rule.** Panning and zooming never change floors. Only the mapped stair controls change the active floor.

## Elevation & Depth

Depth combines actual model geometry and directional daylight shadows with softly lifted HUD surfaces. Glass has a functional role: it separates controls from the scene while preserving context. The main HUD uses a light edge, a subtle inset highlight, a diffuse offset shadow and backdrop blur (22px). The booking sheet uses stronger lift and blur (30px). Shadows and filters are recorded in the sidecar rather than as frontmatter component tokens.

The scene-to-room transition approaches the selected origin with scale, blur and opacity; the room camera then settles. The CSS approach lasts 650–680ms, and the interior camera arrival lasts 600ms. Reduced-motion settings remove CSS motion and settle the camera immediately.

## Shapes

Small controls are round or pill shaped. Sheets have broad rounded corners using the sheet radius; fields use the smaller field radius. Room labels are compact rounded rectangles. Borders are pale, thin and translucent where they outline glass. These interfaces frame the school scene rather than becoming an additional card-grid composition.

## Components

### Buttons and navigation

Primary actions use deep navy with white text, a soft shadow and a minimum height of 48px. Pressed buttons scale slightly; disabled buttons reduce opacity and stop advertising a pointer interaction. Floating navigation uses smoked glass and consistent inline SVG strokes where authored. Hover darkens glass. Keyboard focus remains visible; the inherited global outline is an amber three-pixel ring with a three-pixel offset.

### Room and floor labels

Room labels remain available as accessible vector links over the model. Hover, keyboard focus and selection use navy fill and white lettering. The floor indicator pairs a circular floor number with its name and is informational; it is not a floor-switching shortcut.

### Booking sheet

A pale translucent sheet has a visible grip, a direct request heading and a short prompt. Expanding it reveals real fields and supporting prototype disclosures. It retains the room context. Review-before-send is a protected confirmation step, with Pending and Approved kept distinct.

### Inputs and request rows

Fields have pale blue fill, thin cool borders and a softly rounded outline. Focus changes the border and adds a restrained blue ring. Request rows use white surfaces, thin borders and rounded corners (18px). Pending, Approved, Declined and Cancelled retain distinct textual badges; color supplements the words.

### Scene interaction and fallback

The campus supports pointer pan, pinch and wheel zoom, plus Fit campus. Dragging suppresses accidental room activation; a fresh pointer gesture clears the previous suppression. Room interiors support pointer orbit, arrow-key viewing and reset. Loading is disclosed. A failed model load retains vector content, and reduced motion preserves navigation without animated travel.

### Illustrative disclosure

The room disclosure uses a dark rounded backing and light text (10px), positioned above the mobile sheet or near the desktop lower-left controls. Keep it visible as the camera view changes.

## Do's and Don'ts

### Do:
- Do author and export every visible 3D model in Blender, retaining editable sources and provenance.
- Do preserve accessible room labels and vector fallback alongside the spatial scene.
- Do keep room materials and furnishings explicitly illustrative until verified evidence exists.
- Do retain reduced-motion behavior and clear focus states.

### Don't:
- Don't replace the immersive scene with a hero, content-card grid or website navigation bar.
- Don't let gestures or the floor badge bypass stairs-only floor changes.
- Don't use browser-built architectural or furniture primitives as the default visual world.
- Don't describe Pending as a reservation or prototype approval as school access permission.

Not canonized: legacy hidden eyebrow styles, residual glyph-based controls and older green theme overrides are implementation leftovers, not patterns for new surfaces. The native system font is retained as the explicitly pinned app convention.

## November 17 interface refinement

The latest user-approved reference for task screens is the Kano Shelf pastel window entry. This supersedes the older smoked controls for directory, request management, simple booking and map HUD surfaces. School map geometry and Blender assets remain the spatial authority. Both home states keep their approved window composition.

The task interface uses cool ink #304d66, supporting slate #60758a, blue fill #eaf3fc, pink fill #fbf0f6, line #d6e4f0 and action blue #446b8d. Cascadia Code is retained for the approved window headings; system sans handles forms and descriptions. Controls are at least 40–48px high, fields retain 16px input text and explicit focus rings. Mobile lists use one column, desktop lists two. Status words accompany distinct warm pending, green approved, pink declined and slate cancelled fills. Reduced motion disables decorative transitions. public/refined.css owns task-screen refinement; public/reading.css styles supporting pages. No topology, eligibility, approval or booking behavior changes are implied.

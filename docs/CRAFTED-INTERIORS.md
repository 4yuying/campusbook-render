# Crafted Blender interiors — November 17, 2026

The editable Blender sources and all web exports were regenerated with the approved pale blue/pink palette. Interior changes: round metal furniture legs, a subtle stitched seat lip, weighted manufactured-surface normals, physically scaled UVs, packed wood/fabric normal maps, lower-gloss timber surfaces, and staggered floorboard joints. The room layout, room uses, window policies and upper-floor elevations remain unchanged. Normal maps add surface relief without heavy displacement geometry. Wood colors remain the approved constant palette to avoid overbright texture/clearcoat output.

The renderer retains antialiasing and soft PCF shadows, lowers the direct-light intensity and keeps enough shadow bias to avoid surface striping. The map uses lightweight surfaces rather than the interior texture pass. No booking, authentication, reservation or staircase routing logic changed.

Validation: crafted-assets.mjs checks 118 Blender exports, packed surface maps in all 116 interiors, unchanged overall interior extents and window metadata, and the existing 2MiB/interior and 6MiB/floor limits. The largest interior remains below 2MiB; the largest floor is 4.9MiB. All exports total 62.8MiB raw / about 12.1MiB Brotli; the app fetches individual models on demand, not all interiors on entry.

Scene tests at 320/390/1280px passed for floor loading, stair-only switching, room activation, room models, C120 right-side window, keyboard view and error/overflow checks. Room-button tests passed at 390/768/1440px. Authenticated UI request creation, shared conflict rejection and cancellation tests passed. Furniture, finishes and dimensions remain illustrative until photos are supplied.

Editable sources remain in model/PAS-CampusBook-Spatial-Interiors.blend and model/PAS-CampusBook-Spatial-Floor-{1,2}.blend. Web meshes, stitched details, normals and material maps were authored/exported in Blender 4.5.3 LTS. Three.js supplies lighting and interaction.

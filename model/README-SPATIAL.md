# Blender scene sources

The active website loads 116 room GLBs and two campus-floor GLBs. Every visible 3D architectural, furnishing, stair and scenery mesh is authored in Blender by `build_spatial.py`. Three.js renders the exported files and controls lighting/cameras; it does not create the visible model geometry. The vector floor plan remains a non-3D fallback and accessible selection surface.

Editable sources:

- `PAS-CampusBook-Spatial-Interiors.blend`: 116 individually named room scenes.
- `PAS-CampusBook-Spatial-Floor-1.blend`: floor-one scene with enclosing architecture, furnishings and stairs.
- `PAS-CampusBook-Spatial-Floor-2.blend`: floor-two scene with open courtyards, bridges and stair openings.

`scene-manifest.mjs` reads the authoritative room uses, window policies and floor traces and writes semantic primitive/transform specifications. Blender creates the meshes, applies rounded manufactured edges and PBR materials, merges by material, writes editable scenes, and exports glTF. It imports the previously Blender-authored building envelopes for the floor architecture. `version-assets.mjs` names exports by their actual content hash; `src/blender-assets.json` maps every stable room ID to its file and source policy.

Regenerate the generated assets in this order:

```sh
node model/scene-manifest.mjs
/path/to/Blender --background --python model/build_spatial.py
node model/version-assets.mjs
npm run build
```

These commands replace generated sources and exports. Save manual Blender edits under a separate source name before regenerating.

The room proportions, furnishings and finishes are illustrative. Owner-confirmed room uses, the C120/C101 window examples and distinct upper-floor ground elevations are retained; the models do not establish exact physical dimensions, room capacities or booking permission. Real classroom photographs have not been supplied.

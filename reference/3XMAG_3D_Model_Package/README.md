# 3XMAG — Field Intelligence / revision 06

## Open the model

**Open 3XMAG_Studio.blend directly in Blender 4.5 or newer.** Textures are packed, and the studio cameras, lighting and materials are included. The Hero camera is active. Numpad 0 enters the camera view; F12 renders it. Other named cameras cover the scanned surface and UAV payload.

For website integration or another glTF application, use **3XMAG_Magnetic_Survey.glb**. It contains the model and embedded textures. Studio-only floor, lights and cameras are excluded from this web asset.

## Visual changes

- Existing scan detail increased: Boulder 01 uses a 12,000-triangle derivative; the foreground Rock Face 01 retains its original 20,174 triangles.
- Five placed scanned outcrops build up the terrain composition. Three smaller Rock Face 01 derivatives use 3,999 triangles each.
- Graphite scanned materials, restrained lime acquisition paths, pale contours and amber interpretation accents establish the visual hierarchy.
- Smooth, subtly irregular, textured source envelopes replace the dense computational lattice in the presentation model.
- Surface grid clutter and floating rear labels were removed; the underlying contour geometry and calculated anomaly map remain.
- Blender studio lighting, cast shadows and AgX tone mapping give the model depth and material separation. The native scene includes edge-refinement modifiers on the presentation base and UAV enclosures.
- A separate scientific model retains the exact 2 m source cells and their original quantitative overview.

## Files

| File | Purpose |
|---|---|
| 3XMAG_Studio.blend | Editable Blender scene with packed textures, cameras and lights |
| 3XMAG_Magnetic_Survey.glb | Refined web model |
| 3XMAG_Survey_Preview.png | Branded hero preview |
| 3XMAG_Hero_Render.png | Clean Cycles hero render |
| 3XMAG_Surface_Detail.png | Existing photogrammetry geometry and terrain materials |
| 3XMAG_Payload_Detail.png | Schematic UAV and suspended sensor close-up |
| 3XMAG_Analysis_Model.glb | Exact computational-cell display retained from revision 05 |
| 3XMAG_Scientific_Overview.png | Quantitative anomaly map and vector-component profile |
| 3XMAG_Source_Model.png | Exact susceptibility cell model close-up |
| SCIENTIFIC_MODEL.md | Assumptions, equations and numerical checks |
| synthetic_survey.csv / susceptibility_cells.csv | Calculated data and source cells |
| scientific_model.json / scientific_validation.json | Parameters and numerical verification |
| scene_config.json | Camera/hotspot configuration for website integration |
| assets/ | Reusable scans and material maps |
| Source scripts and reports | Rebuild pipeline, provenance and validation |

## Scientific meaning

The presentation surface is a visual envelope around the assumed sources, with small surface irregularities for material readability. It is not an exact computational-cell boundary or a measured mineral deposit. The physical calculation continues to use the unchanged 911-cell model in susceptibility_cells.csv. Its exact geometry is retained in 3XMAG_Analysis_Model.glb.

The anomaly map is calculated from those cells with Geoana's analytic magnetic-prism solver. Observations are at 15 m above the procedural base terrain. The map is draped lower for display. Background field, susceptibilities, geometry and site are assumed; there are no field measurements, inversion results or mineral-identification claims. The surface scans are contextual rocks, not identified ore specimens. Full assumptions and checks are in SCIENTIFIC_MODEL.md.

## Verified web specifications

| Item | Result |
|---|---|
| GLB size | 6.93 MB |
| Triangles | 93,843 |
| Meshes | 57 |
| Embedded images | 21, maximum 1024 pixels |
| Units / orientation | Metres / +Y up / right-handed |
| Origin | Terrain footprint centre at elevation datum zero |
| Terrain footprint | 100 × 84 m |
| glTF validator | Zero errors or warnings |
| Decoder extensions / external image resources | None |

The web model remains within the supplied requirements. Native Blender lighting is stored in the .blend rather than the GLB. Website appearance depends on lighting, tone mapping and transparency handling; the hero PNG is provided as the static fallback. Mobile frame rate has not been benchmarked.

## Existing assets and ownership

The visual assets are CC0 scans/materials from Poly Haven: Boulder 01 by Rico Cilliers; Rock Face 01 by Dario Barresi; Aerial Grass Rock by Rob Tuytel; Rock Boulder Cracked by Dario Barresi and Dimitrios Savva. Adaptations and source links are documented in ASSET_CREDITS.md. The terrain is a fictional composite, not a Google Maps extraction or a georeferenced site model.

UAV hardware is a generic schematic model, not proprietary 3XMAG CAD. The logo is typeset text.

## Rebuild

The Blender engine was installed through commands in an isolated Python 3.11 environment using the official bpy 4.5.3 package. This is a headless Blender engine installation in the working environment, not installation on a user's Windows computer. It supports modeling, GLB export, .blend saving and Cycles rendering.

1. Run build_3xmag_model.py with the scientific/modeling dependencies to rebuild the intermediate GLB.
2. Run blender_studio.py with Blender 4.5 or the official bpy module to build the packed scene, refine/export the GLB and render the studio views.
3. Re-run the Khronos glTF validator after changing the export.

Use BLENDER_DRAFT=1 for a lower-resolution lighting test; this avoids replacing the native file or refined export. The intermediate generator also contains the earlier report-render path; Blender is the final visual pipeline for this revision.

Python geometry dependencies are listed in build_environment.json. Blender runtime dependencies are listed separately in blender_environment.json. Blender's desktop Python console already supplies bpy. Font paths reference DejaVu under /usr/share/fonts/truetype/dejavu and may need adjustment elsewhere.

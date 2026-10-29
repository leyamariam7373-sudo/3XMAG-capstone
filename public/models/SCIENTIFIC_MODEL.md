# Scientific model and numerical checks

These notes describe the exact cell model retained as 3XMAG_Analysis_Model.glb. The presentation model uses textured display envelopes.

## Magnetic model

| Parameter | Assumed value |
|---|---|
| Coordinate frame | Local East, North, Up; metres |
| Background field magnitude | 50,000 nT |
| Inclination / declination | +65° downward / 0° east of north |
| Observation height | 15 m above the procedural base terrain |
| Survey-line spacing | 10 m |
| Model-cell size | 2 × 2 × 2 m |
| Source-cell count | 911 |
| T01 susceptibility contrast | 0.025 SI |
| T02 susceptibility contrast | 0.050 SI |
| T01 / T02 discrete volume | 6,744 / 544 m³ |
| Map evaluation spacing | 2 m, interpolated for display |
| P01 location | Northing −14 m, easting −44 to +44 m |

T01 is an extended sheared ellipsoidal source; T02 is a smaller compact source. The cell centres inside these assumed forms define the actual model. Rendered source boundaries and edge lattices are taken from the same cells. Thin sectional curves show the underlying parametric T01 guide, not a recovered boundary or a statistical confidence interval.

Geoana's analytic **MagneticPrism** solution computes the flux-density contribution of every uniformly magnetized rectangular cell. For each cell, M = χ B0 / μ0. Contributions are summed vectorially. Total-field anomaly is calculated as ΔT = |B0 + Bsecondary| − |B0|, then converted to nT. Bx, By and Bz are the secondary field in East, North and Up coordinates, respectively.

Assumptions: purely induced magnetization; zero remanence; no self-demagnetization or inter-body interaction; zero susceptibility contrast in contextual geology and surface rocks; no instrument errors, noise or drift. The display map is draped near the terrain, but its values are evaluated at sensor height, not ground level. Only a sector is draped in the 3D scene to preserve terrain visibility; the report panel shows the entire site.

The scientific source code is magnetic_model.py. Parameters and assumptions are also saved in scientific_model.json. synthetic_survey.csv contains easting, northing, sensor elevation, Bx, By, Bz-up and ΔT. susceptibility_cells.csv contains the source centres, susceptibilities and target IDs. synthetic_field.npz contains the cached grid used for rendering.

## Verification and limitations

- Khronos glTF Validator: zero errors, warnings, infos or hints.
- Both exported susceptibility surfaces are watertight after welding and have volumes exactly matching their forward-model cells.
- Independent far-field prism versus analytic dipole check: relative difference approximately 8.3 × 10⁻¹⁰.
- Doubling susceptibility doubles the secondary field within numerical precision.
- Refining the source grid from 2 m to 1 m changed ΔT by up to 1.01 nT at three selected probes. This is a limited discretization check, not a full convergence study or accuracy guarantee across the site.
- All plotted values are finite; every embedded image and deliverable PNG was decoded and checked.

Numerical checks are recorded in scientific_validation.json. This model has not been compared with field observations. The selected parameters are illustrative, not site estimates or operational recommendations. Magnetic source interpretation is non-unique; the shown cells are inputs, not recovered geology.


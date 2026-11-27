# 3XMAG Website Content Reference & Data Input Guide

This document defines the exact, approved copy and data to input across all sections of the 3XMAG website and Content Management System (`/admin` -> Website Content).

---

## 1. Global Positioning & Brand Identity

| CMS Key / Property | Input Value |
| :--- | :--- |
| **Brand Structure** | `Mining & Energy \| Defence \| Environmental Monitoring` |
| **Official Company Name** | `3XMAG Technologies Inc.` |
| **Location** | `Ottawa, Canada` |
| **Primary Contact Email** | `pablo@3xmag.ca` |
| **Primary Phone** | `+1 (800) 555-3XMAG` |
| **Positioning Definition** | `3XMAG Technologies Inc. is an Ottawa-based geophysics and subsurface-intelligence company. We combine UAV-enabled surveying, geophysical processing and technical interpretation to support mining and energy, defence, and environmental decisions.` |

> [!IMPORTANT]
> **Positioning Rule:** Never describe 3XMAG as a "drone services" or "drone photography" company. The core identity is a **geophysics and subsurface-intelligence** company.

---

## 2. Header & Navigation

| Field / Key | Input Value |
| :--- | :--- |
| `header.brand_name` | `3XMAG TECHNOLOGIES` |
| `header.nav_solutions` | `SOLUTIONS` (Mining & Energy · Defence · Environmental Monitoring) |
| `header.nav_methods` | `METHODS` |
| `header.nav_cases` | `CASE STUDIES` |
| `header.nav_about` | `ABOUT` |
| `header.cta_consultation` | `DISCUSS A PROJECT` |
| `header.brand_logo_light` | `/3xmag-logo.png` (Transparent background) |
| `header.brand_logo_dark` | `/3xmag-logo-white.png` (White transparent for dark navbar) |

---

## 3. Home / Hero Section

| Field / Key | Input Value |
| :--- | :--- |
| `home.hero.title` | `Geophysical intelligence for informed subsurface decisions.` |
| `home.hero.subhead` | `3XMAG combines aerial magnetometry, field deployment and geophysical interpretation to help you understand what lies beneath the surface. We support mining and energy exploration, defence applications and environmental assessment—from survey planning to mapped results and technical reporting.` |
| `home.hero.badge_autonomy`| `AUTONOMOUS UAV GEOPHYSICS` |
| `home.hero.badge_est` | `EST. 2018` |
| `home.hero.location` | `OTTAWA, CANADA` |
| `home.hero.cta_discuss` | `Discuss a project` |
| `home.hero.cta_explore` | `Explore our work` |
| `home.hero.bg_image` | `/3xmag-banner-clean.jpg` (or `/hero-bg.png`) |

---

## 4. Home / Problem Statement

| Field / Key | Input Value |
| :--- | :--- |
| `home.problem.headline` | `Know more before committing resources.` |
| `home.problem.narrative` | `Incomplete subsurface information makes exploration and site planning harder. Terrain, access and survey constraints can leave important gaps. We design geophysical investigations around the decision you need to make, helping identify where further investigation is warranted.` |

---

## 5. Home / End-to-End Service (4-Step Sequence)

| Step # | Step Title | Description |
| :---: | :--- | :--- |
| **01** | `Survey design and feasibility` | `Define the objective, area of interest, operating constraints, sensor configuration and resolution.` |
| **02** | `Field acquisition` | `Deploy calibrated UAV and geophysical systems using documented flight, safety and quality-control procedures.` |
| **03** | `Processing and interpretation` | `Correct, filter and integrate field measurements to distinguish regional trends from localized anomalies.` |
| **04** | `Decision-ready delivery` | `Provide mapped outputs, technical interpretation and GIS-compatible files for the client’s next engineering, exploration or validation step.` |

---

## 6. Commercial Verticals / Industries (3 Sectors)

### Sector 1: Mining & Energy
| Field / Key | Input Value |
| :--- | :--- |
| **Sector Name** | `Mining & Energy` |
| `industries.mining.card_hook` | `Map geological structures and magnetic anomalies to focus exploration and guide follow-up.` |
| `industries.mining.title` | `Geophysical insight for focused exploration.` |
| `industries.mining.desc` | `3XMAG supports mining and energy projects with regional and focused magnetic surveys, processing and interpretation. We help teams investigate geological structures and prioritise areas for complementary surveys and follow-up work.` |
| `industries.mining.bullets` | • `Map magnetic contrasts associated with contacts, faults and intrusive bodies.`<br>• `Support mineral characterisation studies by relating geophysical responses to geological evidence.`<br>• `Investigate structural controls relevant to mineral and geothermal exploration.` |
| `industries.mining.boundary`| `The agreed scope may include magnetic maps, interpreted anomaly zones, GIS-compatible datasets and technical reporting. Magnetic interpretation does not replace sampling, drilling or resource evaluation.` |
| `industries.mining.cta` | `Discuss an exploration project` |

### Sector 2: Defence
| Field / Key | Input Value |
| :--- | :--- |
| **Sector Name** | `Defence` |
| `industries.defense.card_hook` | `Evaluate UAV magnetic surveying for UXO-related anomaly assessment and specialised validation work.` |
| `industries.defense.title` | `Subsurface anomaly mapping for defence validation.` |
| `industries.defense.desc` | `3XMAG applies UAV-enabled magnetometry to the investigation of potential buried ferrous targets. Our defence work centres on field pilots, technical assessment and collaboration to evaluate performance in challenging environments.` |
| `industries.defense.bullets`| • `Magnetic surveying can help locate anomalies consistent with buried ferrous objects, including potential UXO-related sources.`<br>• `Interpretation considers site history, geology and other possible causes. An anomaly alone does not confirm an explosive item or establish that a site is safe.`<br>• `We are seeking partners for controlled trials, reference datasets and field-validation opportunities.` |
| `industries.defense.cta` | `Discuss a validation project` |

### Sector 3: Environmental Monitoring
| Field / Key | Input Value |
| :--- | :--- |
| **Sector Name** | `Environmental Monitoring` |
| `industries.env.card_hook` | `Use geophysical interpretation to support hydrological assessment and sensitive-site planning.` |
| `industries.env.title` | `Geophysical evidence for environmental decisions.` |
| `industries.env.desc` | `3XMAG supports hydrological investigations and sensitive-site assessment through UAV geophysics and spatial interpretation. We help teams investigate subsurface conditions and identify where further field verification is needed.` |
| `industries.env.bullets` | • `Where suitable contrasts exist, geophysical interpretation can contribute to assessments of bedrock, sediment distribution and structural variation.`<br>• `Combined with site information and field verification, it can support hydrological planning and follow-up investigation.`<br>• `UAV acquisition can reduce the need to traverse sensitive terrain. It does not eliminate environmental or operational constraints.` |
| `industries.env.cta` | `Discuss an environmental project` |

---

## 7. Survey Methods & Capabilities

### Flagship Capability: UAV Magnetometry
| Field / Key | Input Value |
| :--- | :--- |
| `methods.uav_mag.title` | `UAV Magnetometry` |
| `methods.uav_mag.desc` | `UAV magnetometry measures variations in the Earth’s magnetic field using a sensor carried by an unmanned aircraft. Flying controlled survey lines at project-specific spacing and altitude allows 3XMAG to collect dense magnetic observations over areas that may be slow, hazardous or disruptive to traverse on foot. The measurements are corrected, processed and interpreted to map magnetic patterns and prioritize anomalies for further investigation.` |

### Supporting Capabilities
| Capability Title | Description |
| :--- | :--- |
| `Survey planning and field deployment` | `Method selection, operational planning and acquisition organised around the project objective.` |
| `Geophysical processing and GIS` | `Data review, processing, mapping and integration with available reference information.` |
| `Technical interpretation` | `Assessment of geophysical responses in context, with limitations and follow-up recommendations.` |
| `Complementary methods` | `Project scoping may include ground magnetometry, gravity surveying or audio-magnetotellurics (AMT), with delivery responsibilities and specialist support defined in the proposal.` |
| `Research and development` | `Sensor integration and more automated processing are ongoing development priorities. AI-assisted interpretation and improved field feedback are development directions, not a released autonomous analytics product.` |

---

## 8. Verified Case Studies & Map Projects (Initial Records)

### Project 1: Veracruz Basin — Mining & Energy
| Field | Value |
| :--- | :--- |
| **Title** | `Veracruz Basin: aeromagnetic investigation` |
| **Sector / Vertical** | `Mining & Energy` |
| **General Region** | `Veracruz Basin, Mexico` (Approx coordinates: `19.1738, -96.1342`) |
| **Map Card Text** | `Veracruz Basin, Mexico — Aeromagnetic mapping to support geological interpretation.` |
| **Question** | `What magnetic patterns could inform geological interpretation and further exploration?` |
| **Approach** | `A UAV aeromagnetic survey collected triaxial measurements, which were processed into mapped magnetic products.` |
| **Findings** | `The interpretation identified elongated and localised responses, with features consistent with possible structural boundaries and intrusive source geometries.` |
| **Value** | `The study provided a basis for targeted follow-up and integration with geological information. Magnetic results alone did not establish the presence or economic value of a resource.` |
| **Client Status** | `Confidential Mining Client (Keep Anonymous)` |

### Project 2: Mer Bleue — Defence
| Field | Value |
| :--- | :--- |
| **Title** | `Mer Bleue: UAV magnetic anomaly pilot` |
| **Sector / Vertical** | `Defence` |
| **General Region** | `Mer Bleue, Ottawa, Canada` (Approx coordinates: `45.3900, -75.4900`) |
| **Map Card Text** | `Mer Bleue, Ottawa — UAV magnetic surveying to investigate potential UXO-related anomalies.` |
| **Question** | `Could UAV magnetometry help investigate potential UXO-related anomalies in sensitive wetland terrain?` |
| **Approach** | `A UAV-mounted triaxial magnetometer collected field measurements for regional and more detailed magnetic mapping.` |
| **Findings** | `The pilot identified localised responses considered relevant for further investigation in the context of historical range activity.` |
| **Value** | `Results supported priorities for specialist follow-up and further validation. They did not confirm every source as UXO, certify the site safe or replace ground-truthing.` |
| **Client Status** | `Field Validation Pilot` |

### Project 3: Querétaro — Environmental Monitoring
| Field | Value |
| :--- | :--- |
| **Title** | `Querétaro: hydrological-resource assessment` |
| **Sector / Vertical** | `Environmental Monitoring` |
| **General Region** | `Querétaro, Mexico` (Approx coordinates: `20.5888, -100.3899`) |
| **Map Card Text** | `Querétaro, Mexico — Geophysical interpretation supporting hydrological assessment.` |
| **Question** | `Could subsurface interpretation help assess locations for further recharge-site investigation?` |
| **Approach** | `UAV aeromagnetic observations were interpreted to assess geological and sediment-related contrasts along a stream corridor.` |
| **Findings** | `The study interpreted areas with contrasting subsurface conditions and identified priorities for additional investigation.` |
| **Value** | `The findings supported follow-up planning before engineering design. Magnetic data did not directly measure water availability, porosity or recharge performance.` |
| **Client Status** | `Confidential Environmental Client (Keep Anonymous)` |

---

## 9. About Us & Leadership

| Field / Key | Input Value |
| :--- | :--- |
| `about.title` | `Pioneering High-Resolution Aerial Diagnostics` |
| `about.narrative` | `3XMAG Technologies Inc. is an Ottawa-based geophysics company combining field-survey experience with product development and applied research. Our focus is practical subsurface information for mining and energy, defence and environmental applications.` |
| `about.field_experience` | `3XMAG grew from a background in geophysical exploration and the practical challenge of collecting useful data in demanding environments. That experience continues through survey delivery, sensor integration and collaborative field validation.` |
| **Founder Name** | `Pablo Arzate` |
| **Founder Role** | `Founder` |
| **Founder Bio** | `Pablo is a product developer with more than a decade of experience in industrial design, prototyping and advanced manufacturing. At 3XMAG, his work connects applied R&D, UAV sensing and the development of tools for geophysical investigation.` |

---

## 10. Consultation & Intake Messages

| Field / Key | Input Value |
| :--- | :--- |
| `contact.headline` | `What do you need to understand about your site?` |
| `contact.narrative` | `Tell us the objective, general location and intended timeline. We will assess method fit and the information needed to scope the work. You do not need to select a sensor or survey method—we will review the options with you.` |
| `contact.privacy_notice` | `For an initial enquiry, do not include sensitive site coordinates, restricted information or confidential technical files.` |
| `contact.success_msg` | `Your enquiry has been received. Our team will review the details and contact you to discuss next steps.` |
| `contact.failure_msg` | `We could not confirm receipt of your enquiry. Please try again or email pablo@3xmag.ca.` |

---

## 11. Resources & Media References

| Item | Input Value |
| :--- | :--- |
| **Resources Intro** | `Explore selected case studies and explanations of our survey approach, interpretation process and application limits.` |
| **Carleton News Pilot** | **Headline:** `3XMAG’s Mer Bleue pilot featured by Carleton News.`<br>**Summary:** `Read about the field investigation and the development of UAV-enabled geophysics.`<br>**Link:** [Carleton News Feature](https://carleton.ca/news/story/3xmag-drones-mer-bleue-bog/) |

---

## 12. SEO Page Titles & Metadata

| Page Route | SEO `<title>` Tag |
| :--- | :--- |
| `/` (Home) | `3XMAG \| UAV Geophysics & Aerial Magnetometry` |
| `/solutions/mining` | `Mining & Energy Geophysics \| 3XMAG` |
| `/solutions/defense` | `Defence Geophysics & Field Validation \| 3XMAG` |
| `/solutions/environmental` | `Environmental Geophysics \| 3XMAG` |
| `/case-studies` | `Geophysical Case Studies & Field Pilots \| 3XMAG` |
| `/about` | `About Us \| 3XMAG Technologies Inc.` |

---

## 13. Global Footer

```text
3XMAG Technologies Inc.
Geophysics and subsurface intelligence.
Ottawa, Canada
Contact: pablo@3xmag.ca

Solutions: Mining & Energy · Defence · Environmental Monitoring
Legal: Privacy · Contact
```

---

## 14. Language Guardrails Checklist

When entering or reviewing text in the CMS, verify against these rules:

| Category | Allowed & Preferred | Prohibited & Disallowed |
| :--- | :--- | :--- |
| **Verbs & Actions** | *Supports, maps, characterizes, prioritizes, informs, investigates* | *Guarantees, proves, discovers deposits, clears UXO* |
| **Evidence Level** | *Field-validated, decision-ready, consistent with stated interpretation* | *Revolutionary, 100% proven, certified detection* |
| **Resource Claims**| *Identifies magnetic contrast, indicates possible structure* | *Directly detects gold/lithium/oil/water, drill-ready targets* |
| **Technical Claims**| *Project-specific line spacing, documented QC procedures* | *Sub-nanotesla claims without test methods, fixed cost savings* |
| **Entities** | *Verified pilot sites (Mer Bleue, Veracruz, Querétaro)* | *Fictional clients, unapproved government contract badges* |

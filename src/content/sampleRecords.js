/**
 * The three project records (map pin + case study) the website starts with.
 *
 * Shown only while no database is connected. The same projects are loaded into a database by supabase/sql/2_starter_content.sql;
 * after that the database is the only source: edit them in the admin.
 * Text from the website copy review. 3XMAG should confirm attribution, image rights and map positions before launch.
 */

export const SAMPLE_PROJECTS = [
  {"id":"p1","category_id":"cat_mining","title":"Veracruz Basin: aeromagnetic investigation","location":"Veracruz Basin, Mexico","method":"UAV magnetometry","lat":19.1738,"lng":-96.1342,"public_summary":"Veracruz Basin, Mexico — Aeromagnetic mapping to support geological interpretation.","show_on_map":true},
  {"id":"p2","category_id":"cat_defense","title":"Mer Bleue: UAV magnetic anomaly pilot","location":"Mer Bleue, Ottawa, Canada","method":"UAV magnetometry","lat":45.39,"lng":-75.49,"public_summary":"Mer Bleue, Ottawa — UAV magnetic surveying to investigate potential UXO-related anomalies.","show_on_map":true},
  {"id":"p3","category_id":"cat_environmental","title":"Querétaro: hydrological-resource assessment","location":"Querétaro, Mexico","method":"UAV magnetometry","lat":20.5888,"lng":-100.3899,"public_summary":"Querétaro, Mexico — Geophysical interpretation supporting hydrological assessment.","show_on_map":true},
];

export const SAMPLE_CASE_STUDIES = [
  {"id":"cs1","slug":"veracruz-basin-aeromagnetic-investigation","mode":"article","title":"Veracruz Basin: aeromagnetic investigation","tag":"Mining & Energy","sector":"cat_mining","method":"UAV magnetometry","location":"Veracruz Basin, Mexico","summary":"Veracruz Basin, Mexico — Aeromagnetic mapping to support geological interpretation.","challenge":"What magnetic patterns could inform geological interpretation and further exploration?","methodology":"A UAV aeromagnetic survey collected triaxial measurements, which were processed into mapped magnetic products.","results":"The interpretation identified elongated and localised responses, with features consistent with possible structural boundaries and intrusive source geometries.\n\nValue: The study provided a basis for targeted follow-up and integration with geological information. Magnetic results alone did not establish the presence or economic value of a resource.","cover_image":"/sector-mining.png","cover_alt":"Illustrative image for Veracruz Basin: aeromagnetic investigation","project_id":"p1","featured":true},
  {"id":"cs2","slug":"mer-bleue-uav-magnetic-anomaly-pilot","mode":"article","title":"Mer Bleue: UAV magnetic anomaly pilot","tag":"Defence","sector":"cat_defense","method":"UAV magnetometry","location":"Mer Bleue, Ottawa, Canada","summary":"Mer Bleue, Ottawa — UAV magnetic surveying to investigate potential UXO-related anomalies.","challenge":"Could UAV magnetometry help investigate potential UXO-related anomalies in sensitive wetland terrain?","methodology":"A UAV-mounted triaxial magnetometer collected field measurements for regional and more detailed magnetic mapping.","results":"The pilot identified localised responses considered relevant for further investigation in the context of historical range activity.\n\nValue: Results supported priorities for specialist follow-up and further validation. They did not confirm every source as UXO, certify the site safe or replace ground-truthing.","cover_image":"/sector-defense.png","cover_alt":"Illustrative image for Mer Bleue: UAV magnetic anomaly pilot","project_id":"p2","featured":true},
  {"id":"cs3","slug":"queretaro-hydrological-resource-assessment","mode":"article","title":"Querétaro: hydrological-resource assessment","tag":"Environmental Monitoring","sector":"cat_environmental","method":"UAV magnetometry","location":"Querétaro, Mexico","summary":"Querétaro, Mexico — Geophysical interpretation supporting hydrological assessment.","challenge":"Could subsurface interpretation help assess locations for further recharge-site investigation?","methodology":"UAV aeromagnetic observations were interpreted to assess geological and sediment-related contrasts along a stream corridor.","results":"The study interpreted areas with contrasting subsurface conditions and identified priorities for additional investigation.\n\nValue: The findings supported follow-up planning before engineering design. Magnetic data did not directly measure water availability, porosity or recharge performance.","cover_image":"/sector-env.png","cover_alt":"Illustrative image for Querétaro: hydrological-resource assessment","project_id":"p3","featured":true},
];

const blankCase = {
  organization: '', survey_date: '', flight_altitude: '', sensor_array: '', external_url: '', heatmap_image: '', heatmap_alt: '',
};

/** What visitors see from the samples: the same items the migration publishes. */
export const SAMPLE_PUBLIC_CASE_STUDIES = SAMPLE_CASE_STUDIES.filter((c) => c.featured).map((c) => ({ ...blankCase, ...c }));

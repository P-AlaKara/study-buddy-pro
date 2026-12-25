import type { ExamComponent, ExamSystem, ExamSystemId } from "./types.js";

export const EXAM_SYSTEMS: readonly ExamSystem[] = [
  { id: "general", label: "General", fullMinutes: 3 },
  { id: "cardiovascular", label: "Cardiovascular", fullMinutes: 4 },
  { id: "respiratory", label: "Respiratory", fullMinutes: 3 },
  { id: "abdominal", label: "Abdominal", fullMinutes: 3 },
  { id: "neurological", label: "Neurological", fullMinutes: 5 },
  { id: "musculoskeletal", label: "Musculoskeletal", fullMinutes: 3 },
  { id: "vascular", label: "Limbs and vascular", fullMinutes: 3 },
  { id: "head_neck", label: "Head and neck", fullMinutes: 4 },
  { id: "pelvic", label: "Pelvic", fullMinutes: 4 },
  { id: "obstetric", label: "Obstetric", fullMinutes: 3 },
  { id: "genitourinary", label: "Genitourinary", fullMinutes: 3 },
  { id: "mental_state", label: "Mental state", fullMinutes: 3 },
  { id: "child", label: "Infant and child", fullMinutes: 3 },
];

type ComponentInput = Omit<ExamComponent, "kind" | "minutes" | "cost" | "system"> & {
  minutes?: number;
};

const inSystem = (system: ExamSystemId, components: ComponentInput[]): ExamComponent[] =>
  components.map((component) => ({
    kind: "examination",
    system,
    minutes: 1,
    cost: 0,
    ...component,
  }));

const WOMEN = { sex: "female" } as const;
const MEN = { sex: "male" } as const;

export const EXAM_COMPONENTS: readonly ExamComponent[] = [
  ...inSystem("general", [
    {
      id: "ex.general.vitals",
      label: "Vital signs",
      detail: "Pulse, pressure, breathing, SpO₂, temperature",
      normal: "HR {hr}, BP {bp}, RR {rr}, SpO₂ {spo2}%, temperature {temp}°C.",
    },
    {
      id: "ex.general.appearance",
      label: "General appearance",
      detail: "Look, posture, colour, distress",
      normal: "Alert and interactive. No jaundice or cyanosis.",
    },
    {
      id: "ex.general.hydration",
      label: "Hydration status",
      detail: "Mouth, skin turgor, eyes",
      normal: "Moist mucous membranes, normal skin turgor and eyes that are not sunken.",
    },
    {
      id: "ex.general.hands",
      label: "Hands and perfusion",
      detail: "Warmth, capillary refill, nails",
      normal: "Warm, well-perfused hands. Capillary refill under 2 seconds. No clubbing or tremor.",
    },
    {
      id: "ex.general.skin",
      label: "Skin",
      detail: "Rash, bruising, pallor, wounds",
      normal: "No rash, bruising, petechiae or wounds.",
    },
    {
      id: "ex.general.lymph_nodes",
      label: "Lymph nodes",
      detail: "Neck, axillae, groins",
      normal: "No enlarged or tender lymph nodes in the neck, axillae or groins.",
    },
  ]),
  ...inSystem("cardiovascular", [
    {
      id: "ex.cardiovascular.pulse",
      label: "Pulse",
      detail: "Rate, rhythm, volume, character",
      normal: "Regular pulse at {hr} bpm with normal volume and character.",
    },
    {
      id: "ex.cardiovascular.both_arm_bp",
      label: "Blood pressure in both arms",
      detail: "Compare right with left",
      minutes: 2,
      normal: "Right arm {bp} mmHg, left arm {sbp-4}/{dbp-2} mmHg. No significant difference.",
    },
    {
      id: "ex.cardiovascular.postural_bp",
      label: "Postural blood pressure",
      detail: "Lying, then sitting or standing",
      minutes: 2,
      normal: "Lying {bp} mmHg, sitting {sbp-6}/{dbp-2} mmHg. No significant postural drop.",
    },
    {
      id: "ex.cardiovascular.jvp",
      label: "Jugular venous pressure",
      detail: "Height and waveform at 45°",
      normal: "The JVP is not raised.",
    },
    {
      id: "ex.cardiovascular.palpation",
      label: "Precordial palpation",
      detail: "Apex beat, heaves, thrills",
      normal: "The apex beat is undisplaced in the fifth intercostal space. No heaves or thrills.",
    },
    {
      id: "ex.cardiovascular.auscultation",
      label: "Heart sounds",
      detail: "All four areas, plus manoeuvres",
      normal: "Heart sounds one and two are heard at {hr} bpm with no added sounds or murmurs.",
    },
    {
      id: "ex.cardiovascular.oedema",
      label: "Peripheral oedema",
      detail: "Ankles, shins, sacrum",
      normal: "No ankle or sacral oedema.",
    },
  ]),
  ...inSystem("respiratory", [
    {
      id: "ex.respiratory.inspection",
      label: "Inspection",
      detail: "Rate, effort, pattern, chest shape",
      normal: "Respiratory rate {rr}/min. The chest is symmetrical and expands normally.",
    },
    {
      id: "ex.respiratory.palpation",
      label: "Palpation",
      detail: "Trachea, expansion, tenderness",
      normal: "The trachea is central, expansion is equal and the chest wall is not tender.",
    },
    {
      id: "ex.respiratory.percussion",
      label: "Percussion",
      detail: "Front, sides and back",
      normal: "Resonant throughout, with normal cardiac and liver dullness.",
    },
    {
      id: "ex.respiratory.auscultation",
      label: "Auscultation",
      detail: "Air entry, breath and added sounds",
      normal: "Vesicular breath sounds with equal air entry. No wheeze, crackles or rub.",
    },
  ]),
  ...inSystem("abdominal", [
    {
      id: "ex.abdominal.inspection",
      label: "Inspection",
      detail: "Shape, scars, movement",
      normal: "The abdomen is flat and moves with breathing. No scars, bruising or visible masses.",
    },
    {
      id: "ex.abdominal.auscultation",
      label: "Auscultation",
      detail: "Bowel sounds and bruits",
      normal: "Normal bowel sounds. No bruits.",
    },
    {
      id: "ex.abdominal.palpation",
      label: "Palpation",
      detail: "Tenderness, guarding, masses, organs",
      minutes: 2,
      normal: "Soft and non-tender with no guarding, masses or enlarged organs.",
    },
    {
      id: "ex.abdominal.percussion",
      label: "Percussion",
      detail: "Shifting dullness, liver span",
      normal: "Resonant, with a normal liver span and no shifting dullness.",
    },
    {
      id: "ex.abdominal.hernial_orifices",
      label: "Hernial orifices",
      detail: "Groins, with a cough",
      normal: "No herniae and no cough impulse.",
    },
    {
      id: "ex.abdominal.rectal",
      label: "Rectal examination",
      detail: "Chaperone and consent needed",
      minutes: 2,
      normal: "Normal tone with soft brown stool. No blood, melaena or masses.",
    },
  ]),
  ...inSystem("neurological", [
    {
      id: "ex.neurological.consciousness",
      label: "Conscious level",
      detail: "Glasgow Coma Scale, orientation",
      normal: "GCS 15. Orientated to time, place and person.",
    },
    {
      id: "ex.neurological.pupils",
      label: "Pupils",
      detail: "Size, symmetry, light response",
      normal: "Pupils are equal at 3 mm and react briskly to light.",
    },
    {
      id: "ex.neurological.cranial_nerves",
      label: "Cranial nerves",
      detail: "Eyes, face, speech, swallow",
      minutes: 2,
      normal: "Cranial nerves II to XII are intact. Speech is clear.",
    },
    {
      id: "ex.neurological.motor",
      label: "Motor and sensory",
      detail: "Tone, power and sensation in the limbs",
      minutes: 2,
      normal: "Normal tone, power 5/5 and intact light touch in all four limbs.",
    },
    {
      id: "ex.neurological.reflexes",
      label: "Reflexes",
      detail: "Tendon reflexes and plantars",
      normal: "Tendon reflexes are present and symmetrical. Plantars are flexor.",
    },
    {
      id: "ex.neurological.coordination",
      label: "Coordination and gait",
      detail: "Finger-nose, heel-shin, walking",
      normal: "No limb ataxia. Gait was not assessed while acutely unwell.",
    },
    {
      id: "ex.neurological.meningism",
      label: "Signs of meningism",
      detail: "Neck stiffness, Kernig's sign",
      normal: "No neck stiffness. Kernig's sign is negative.",
    },
  ]),
  ...inSystem("musculoskeletal", [
    {
      id: "ex.musculoskeletal.joints",
      label: "Joints",
      detail: "Swelling, heat, range of movement",
      minutes: 2,
      normal: "No hot, swollen or tender joints. Full range of movement.",
    },
    {
      id: "ex.musculoskeletal.spine",
      label: "Spine",
      detail: "Tenderness, deformity, movement",
      normal: "No spinal tenderness or deformity.",
    },
    {
      id: "ex.musculoskeletal.injury",
      label: "Injury survey",
      detail: "Deformity, bruising, bony tenderness",
      minutes: 2,
      normal: "No deformity, bruising or bony tenderness.",
    },
  ]),
  ...inSystem("vascular", [
    {
      id: "ex.vascular.calves",
      label: "Legs and calves",
      detail: "Swelling, tenderness, colour",
      minutes: 2,
      normal: "Both calves are soft, equal in size and non-tender. No redness.",
    },
    {
      id: "ex.vascular.pulses",
      label: "Peripheral pulses",
      detail: "Radial, femoral and foot pulses",
      minutes: 2,
      normal: "Radial, femoral and foot pulses are present and equal on both sides.",
    },
    {
      id: "ex.vascular.bruits",
      label: "Vascular bruits",
      detail: "Carotid, aortic, femoral",
      normal: "No carotid, abdominal aortic or femoral bruits.",
    },
  ]),
  ...inSystem("head_neck", [
    {
      id: "ex.head_neck.eyes",
      label: "Eyes and fundi",
      detail: "Conjunctivae, sclerae, optic discs",
      minutes: 2,
      normal: "Clear conjunctivae and white sclerae. Optic discs are sharp on fundoscopy.",
    },
    {
      id: "ex.head_neck.ears",
      label: "Ears",
      detail: "Canals and eardrums",
      normal: "Clear canals and normal eardrums.",
    },
    {
      id: "ex.head_neck.throat",
      label: "Mouth and throat",
      detail: "Tonsils, teeth, tongue",
      normal: "No tonsillar swelling, exudate or ulcers.",
    },
    {
      id: "ex.head_neck.thyroid",
      label: "Thyroid and neck",
      detail: "Size, nodules, tenderness",
      normal: "No goitre, nodules or neck masses.",
    },
  ]),
  ...inSystem("pelvic", [
    {
      id: "ex.pelvic.speculum",
      label: "Speculum examination",
      detail: "Chaperone and consent needed",
      minutes: 3,
      appliesTo: WOMEN,
      normal: "Healthy cervix with the os closed. No bleeding or abnormal discharge.",
    },
    {
      id: "ex.pelvic.bimanual",
      label: "Bimanual examination",
      detail: "Chaperone and consent needed",
      minutes: 3,
      appliesTo: WOMEN,
      normal: "Normal-sized, mobile uterus. No adnexal masses or cervical motion tenderness.",
    },
    {
      id: "ex.pelvic.breast",
      label: "Breast examination",
      detail: "Chaperone and consent needed",
      minutes: 2,
      appliesTo: WOMEN,
      normal: "No lumps, skin changes or nipple discharge. Axillae are clear.",
    },
  ]),
  ...inSystem("obstetric", [
    {
      id: "ex.obstetric.fundus",
      label: "Fundal height and lie",
      detail: "Size, lie and presentation",
      minutes: 2,
      appliesTo: WOMEN,
      normal: "The uterus cannot be felt above the pubic symphysis.",
    },
    {
      id: "ex.obstetric.fetal_heart",
      label: "Fetal heart",
      detail: "Handheld Doppler",
      appliesTo: WOMEN,
      normal: "No fetal heart is heard with a handheld Doppler.",
    },
  ]),
  ...inSystem("genitourinary", [
    {
      id: "ex.genitourinary.renal_angles",
      label: "Renal angles and bladder",
      detail: "Loin tenderness, palpable bladder",
      normal: "No loin tenderness. The bladder is not palpable.",
    },
    {
      id: "ex.genitourinary.male_genital",
      label: "Testes and scrotum",
      detail: "Chaperone and consent needed",
      minutes: 2,
      appliesTo: MEN,
      normal:
        "Both testes are normal in size and position and are not tender. No scrotal swelling.",
    },
  ]),
  ...inSystem("mental_state", [
    {
      id: "ex.mental_state.mood",
      label: "Mood and behaviour",
      detail: "Appearance, speech, affect",
      normal: "Appropriate behaviour, normal speech and a reactive affect.",
    },
    {
      id: "ex.mental_state.thought",
      label: "Thought and perception",
      detail: "Content, delusions, hallucinations",
      normal: "No delusions, hallucinations or thoughts of self-harm.",
    },
    {
      id: "ex.mental_state.cognition",
      label: "Cognition",
      detail: "Attention, memory, orientation",
      normal: "Attention, recall and orientation are normal on brief testing.",
    },
  ]),
  ...inSystem("child", [
    {
      id: "ex.child.growth",
      label: "Growth",
      detail: "Weight, height, head circumference",
      appliesTo: { maxAge: 17 },
      normal: "Weight and height are on the expected centiles.",
    },
    {
      id: "ex.child.fontanelle",
      label: "Fontanelle and tone",
      detail: "Infants only",
      appliesTo: { maxAge: 1 },
      normal: "The anterior fontanelle is soft and flat. Tone is normal.",
    },
    {
      id: "ex.child.activity",
      label: "Activity and interaction",
      detail: "Alertness, cry, consolability",
      appliesTo: { maxAge: 12 },
      normal: "Alert, interactive and easily consoled.",
    },
  ]),
];

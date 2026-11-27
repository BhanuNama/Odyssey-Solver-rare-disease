const rawApiBase = import.meta.env.VITE_API_BASE;
const API_BASE = (rawApiBase && rawApiBase.trim())
  ? rawApiBase.trim().replace(/\/+$/, '')
  : (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1')
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : 'http://localhost:8000';

export const PIPELINE_STAGES = [
  { key: 'extract',    label: 'Extract',      iconName: 'FileText' },
  { key: 'retrieve',   label: 'MICA + Bayes', iconName: 'Database' },
  { key: 'specialist', label: '6 Specialists', iconName: 'Users' },
  { key: 'reviewer',   label: 'Critic + Verify', iconName: 'Scale' },
  { key: 'cmo',        label: 'Calibrate',    iconName: 'Trophy' },
  { key: 'plan_next',  label: 'Roadmap',      iconName: 'Compass' },
];

export const ONSET_OPTIONS = [
  { value: '', label: 'All Ages (No Filter)' },
  { value: 'congenital', label: 'Congenital / Neonatal' },
  { value: 'infancy', label: 'Infancy (< 2 yrs)' },
  { value: 'childhood', label: 'Childhood (2–15 yrs)' },
  { value: 'adolescent', label: 'Adolescent (15–18 yrs)' },
  { value: 'adult', label: 'Adult (18+ yrs)' },
];

export const SYSTEM_ICONS = {
  neurology:       'Brain',
  metabolic:       'Dna',
  genetics:        'Microscope',
  cardiology:      'Heart',
  musculoskeletal: 'Activity',
  sensory:         'Eye',
  other:           'Layers',
  reviewer:        'Scale',
};

export const SYSTEM_ABBREVIATIONS = {
  neurology:       'NEU',
  metabolic:       'MET',
  genetics:        'GEN',
  cardiology:      'CAR',
  musculoskeletal: 'MSK',
  sensory:         'SEN',
  other:           'OTH',
  reviewer:        'REV',
};

export const FALLBACK_VIGNETTES = [
  {
    id: 'vignette-dmd',
    title: '6yo Boy · Proximal Weakness & High CK',
    subtitle: 'Neuromuscular · Childhood',
    onset_bucket: 'childhood',
    notes: '6-year-old boy. Progressive proximal muscle weakness since age 3, markedly elevated serum creatine kinase (CK 14,500 U/L), calf pseudohypertrophy, Gowers sign, delayed speech and language development, and bilateral sensorineural hearing loss. No seizures. Normal cardiac echocardiogram at this time. Family history: maternal uncle had similar symptoms and became wheelchair-bound by age 12.',
    phenotypes: [
      { hpo_id: 'HP:0003701', hpo_label: 'Proximal muscle weakness', negated: false, onset: 'age 3', onset_bucket: 'childhood', system: 'musculoskeletal' },
      { hpo_id: 'HP:0003236', hpo_label: 'Elevated circulating creatine kinase concentration', negated: false, onset: 'age 6', onset_bucket: 'childhood', system: 'metabolic' },
      { hpo_id: 'HP:0003707', hpo_label: 'Calf muscle pseudohypertrophy', negated: false, onset: 'age 5', onset_bucket: 'childhood', system: 'musculoskeletal' },
      { hpo_id: 'HP:0003391', hpo_label: 'Gowers sign', negated: false, onset: 'age 5', onset_bucket: 'childhood', system: 'musculoskeletal' },
      { hpo_id: 'HP:0000750', hpo_label: 'Delayed speech and language development', negated: false, onset: 'age 3', onset_bucket: 'childhood', system: 'neurology' },
      { hpo_id: 'HP:0001250', hpo_label: 'Seizure', negated: true, onset: '', onset_bucket: 'childhood', system: 'neurology' },
    ],
  },
  {
    id: 'vignette-marfan',
    title: '14yo · Tall Stature, Ectopia Lentis & Aortic Root',
    subtitle: 'Connective Tissue · Adolescent',
    onset_bucket: 'adolescent',
    notes: '14-year-old adolescent presenting with tall stature, arachnodactyly, pectus excavatum, joint hypermobility, bilateral ectopia lentis (lens subluxation), and progressive aortic root dilatation on echocardiography. No intellectual disability.',
    phenotypes: [
      { hpo_id: 'HP:0000098', hpo_label: 'Tall stature', negated: false, onset: 'childhood', onset_bucket: 'adolescent', system: 'musculoskeletal' },
      { hpo_id: 'HP:0001166', hpo_label: 'Arachnodactyly', negated: false, onset: 'childhood', onset_bucket: 'adolescent', system: 'musculoskeletal' },
      { hpo_id: 'HP:0000767', hpo_label: 'Pectus excavatum', negated: false, onset: 'childhood', onset_bucket: 'adolescent', system: 'musculoskeletal' },
      { hpo_id: 'HP:0001382', hpo_label: 'Joint hypermobility', negated: false, onset: 'childhood', onset_bucket: 'adolescent', system: 'musculoskeletal' },
      { hpo_id: 'HP:0001083', hpo_label: 'Ectopia lentis', negated: false, onset: 'age 12', onset_bucket: 'adolescent', system: 'sensory' },
      { hpo_id: 'HP:0002616', hpo_label: 'Aortic root aneurysm', negated: false, onset: 'age 14', onset_bucket: 'adolescent', system: 'cardiology' },
      { hpo_id: 'HP:0001249', hpo_label: 'Intellectual disability', negated: true, onset: '', onset_bucket: 'adolescent', system: 'neurology' },
    ],
  },
  {
    id: 'vignette-pompe',
    title: '4mo Infant · Hypotonia & Cardiomegaly',
    subtitle: 'Metabolic · Infancy',
    onset_bucket: 'infancy',
    notes: '4-month-old infant with severe generalized hypotonia, feeding difficulties, hepatomegaly, macroglossia, and marked hypertrophic cardiomyopathy with cardiomegaly on chest X-ray. Elevated serum creatine kinase. No seizures.',
    phenotypes: [
      { hpo_id: 'HP:0001252', hpo_label: 'Hypotonia', negated: false, onset: 'age 2 months', onset_bucket: 'infancy', system: 'neurology' },
      { hpo_id: 'HP:0001640', hpo_label: 'Cardiomegaly', negated: false, onset: 'age 3 months', onset_bucket: 'infancy', system: 'cardiology' },
      { hpo_id: 'HP:0001639', hpo_label: 'Hypertrophic cardiomyopathy', negated: false, onset: 'age 3 months', onset_bucket: 'infancy', system: 'cardiology' },
      { hpo_id: 'HP:0002240', hpo_label: 'Hepatomegaly', negated: false, onset: 'age 4 months', onset_bucket: 'infancy', system: 'metabolic' },
      { hpo_id: 'HP:0000158', hpo_label: 'Macroglossia', negated: false, onset: 'age 3 months', onset_bucket: 'infancy', system: 'musculoskeletal' },
      { hpo_id: 'HP:0011968', hpo_label: 'Feeding difficulties', negated: false, onset: 'age 2 months', onset_bucket: 'infancy', system: 'metabolic' },
      { hpo_id: 'HP:0001250', hpo_label: 'Seizure', negated: true, onset: '', onset_bucket: 'infancy', system: 'neurology' },
    ],
  },
  {
    id: 'vignette-rett',
    title: '3yo Girl · Regression & Hand Stereotypies',
    subtitle: 'Neurodevelopmental · Infancy',
    onset_bucket: 'infancy',
    notes: '3-year-old girl who met early milestones until 12 months, followed by rapid developmental regression, loss of purposeful hand skills, repetitive midline hand-wringing stereotypies, acquired microcephaly, gait ataxia, and episodic hyperventilation. No hepatomegaly.',
    phenotypes: [
      { hpo_id: 'HP:0002376', hpo_label: 'Developmental regression', negated: false, onset: '14 months', onset_bucket: 'infancy', system: 'neurology' },
      { hpo_id: 'HP:0000733', hpo_label: 'Stereotypy', negated: false, onset: '18 months', onset_bucket: 'infancy', system: 'neurology' },
      { hpo_id: 'HP:0005484', hpo_label: 'Secondary microcephaly', negated: false, onset: '20 months', onset_bucket: 'infancy', system: 'neurology' },
      { hpo_id: 'HP:0002066', hpo_label: 'Gait ataxia', negated: false, onset: '2 years', onset_bucket: 'infancy', system: 'neurology' },
      { hpo_id: 'HP:0002883', hpo_label: 'Hyperventilation', negated: false, onset: '2.5 years', onset_bucket: 'infancy', system: 'neurology' },
      { hpo_id: 'HP:0002240', hpo_label: 'Hepatomegaly', negated: true, onset: '', onset_bucket: 'infancy', system: 'metabolic' },
    ],
  },
];

export const EXAMPLE_CASE = FALLBACK_VIGNETTES[0].notes;

export default API_BASE;

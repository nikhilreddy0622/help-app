/**
 * Professional registration options and rules (owner PDF, 2026-12-16).
 * Values match the enums in @help/validation; labels are what the app shows.
 */
export const GENDERS = [
  { key: 'MALE', label: 'Male' },
  { key: 'FEMALE', label: 'Female' },
  { key: 'OTHER', label: 'Other' },
] as const;

/** Experience buckets from the PDF; `years` is what we store. */
export const EXPERIENCE_BUCKETS = [
  { label: '0–1 yr', years: 0 },
  { label: '2–5 yrs', years: 3 },
  { label: '5–10 yrs', years: 7 },
  { label: '10+ yrs', years: 12 },
] as const;
export function experienceBucket(years: number): number {
  if (years >= 10) return 12;
  if (years >= 5) return 7;
  if (years >= 2) return 3;
  return 0;
}

export const QUALIFICATIONS = [
  { key: 'EXPERIENCE', label: 'Experience-based / no formal degree' },
  { key: 'SCHOOL', label: '10th / 12th' },
  { key: 'ITI_DIPLOMA', label: 'ITI / trade diploma' },
  { key: 'GRADUATE', label: 'Graduate' },
  { key: 'POSTGRADUATE', label: 'Postgraduate' },
  { key: 'MEDICAL_NURSING', label: 'Medical / nursing degree' },
  { key: 'OTHER', label: 'Other' },
] as const;

export const LICENCE_OPTIONS = [
  { key: 'YES', label: 'Yes' },
  { key: 'NO', label: 'No' },
  { key: 'APPLIED', label: 'Applied' },
  { key: 'NOT_APPLICABLE', label: 'Not applicable' },
] as const;

export const WORK_SETUPS = [
  { key: 'CLINIC_HOSPITAL', label: 'Clinic / hospital' },
  { key: 'SHOP_WORKSHOP', label: 'Shop / workshop owner' },
  { key: 'COMPANY_EMPLOYEE', label: 'Company employee' },
  { key: 'INDEPENDENT', label: 'Independent / self-employed' },
] as const;

export const SERVICE_DELIVERY = [
  { key: 'CUSTOMER_LOCATION', label: "At the customer's place" },
  { key: 'WORKPLACE', label: 'At my workplace' },
  { key: 'ONLINE', label: 'Online' },
  { key: 'BOTH', label: 'Both: my place and theirs' },
] as const;
export type ServiceDeliveryKey = (typeof SERVICE_DELIVERY)[number]['key'];
/** Online-only professionals skip the physical address. */
export const needsAddress = (d: ServiceDeliveryKey) => d !== 'ONLINE';
/** Only people who visit customers set a travel radius. */
export const needsRadius = (d: ServiceDeliveryKey) => d === 'CUSTOMER_LOCATION' || d === 'BOTH';

export const REG_LANGUAGES = ['English', 'Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Marathi', 'Bengali', 'Gujarati', 'Punjabi', 'Odia', 'Urdu'] as const;
export const ABOUT_LIMIT = 300;

/**
 * Work that needs a licence or government registration in India (doctors, nurses, pharmacists, lawyers,
 * CAs, commercial drivers and similar). For these the app asks for licence details and never offers
 * "Not applicable". We never pre-select "Yes".
 */
const REGULATED = /\b(doctor|physician|surgeon|dentist|dental|nurse|nursing|midwife|pharmac|physio|ayurved|homeopath|unani|siddha|psychiatr|psycholog|dietitian|radiolog|lab technician|optometr|veterinar|advocate|lawyer|legal|notary|chartered accountant|\bca\b|company secretary|cost accountant|commercial driver|truck driver|bus driver|ambulance|architect|electrical contractor|gas fitter)/i;
export function isRegulated(work: string | null | undefined, keywords: readonly string[] = []): boolean {
  if (!work) return false;
  return REGULATED.test(work) || keywords.some((k) => REGULATED.test(k));
}

/** Common tasks per kind of work, offered as one-tap choices in registration. People can add their own. */
const TASKS: Record<string, string[]> = {
  plumber: ['Tap leak repair', 'Pipe fitting', 'Motor install', 'Tank cleaning', 'Bathroom fitting', 'Drain blockage', 'Water heater install'],
  electrician: ['Wiring', 'Fan install', 'Switchboard repair', 'Inverter install', 'Light fitting', 'MCB / fuse repair', 'Earthing'],
  carpenter: ['Furniture repair', 'Door and window fitting', 'Modular kitchen', 'Bed and wardrobe making', 'Polish'],
  painter: ['Interior painting', 'Exterior painting', 'Texture painting', 'Waterproofing', 'Wood polish'],
  nurse: ['IV drip', 'Injections', 'Wound dressing', 'Elderly care', 'Post-surgery care', 'Catheter care', 'BP and sugar checks'],
  doctor: ['General consultation', 'Home visit', 'Online consultation', 'Health check-up', 'Prescription renewal'],
  physiotherapist: ['Back and neck pain', 'Post-surgery rehab', 'Sports injury', 'Stroke rehab', 'Home sessions'],
  tutor: ['Maths', 'Science', 'English', 'Exam preparation', 'Homework help', 'Spoken English'],
  driver: ['Local trips', 'Outstation trips', 'Airport drop', 'Daily office drive', 'Night driving'],
  'ac repair': ['AC service', 'Gas refill', 'AC install', 'AC uninstall', 'Cooling issue repair'],
  mechanic: ['General service', 'Breakdown repair', 'Battery replacement', 'Brake repair', 'Oil change'],
  beautician: ['Facial', 'Waxing', 'Threading', 'Bridal makeup', 'Hair spa', 'Manicure and pedicure'],
  'makeup artist': ['Bridal makeup', 'Party makeup', 'HD makeup', 'Hairstyling', 'Saree draping'],
  cook: ['Daily meals', 'Party cooking', 'North Indian', 'South Indian', 'Tiffin service'],
  cleaner: ['Home deep cleaning', 'Bathroom cleaning', 'Kitchen cleaning', 'Sofa cleaning', 'Move-in cleaning'],
  photographer: ['Wedding', 'Events', 'Portraits', 'Product shoots', 'Baby shoots'],
  'yoga trainer': ['Beginner yoga', 'Prenatal yoga', 'Weight loss', 'Meditation', 'Home sessions'],
  'fitness trainer': ['Weight loss', 'Strength training', 'Home training', 'Diet plan'],
  tailor: ['Blouse stitching', 'Alterations', 'Kurta stitching', 'Shirt and trousers', 'Bridal wear'],
  lawyer: ['Property matters', 'Family matters', 'Legal notice', 'Agreements', 'Consumer cases'],
  'chartered accountant': ['Income tax filing', 'GST filing', 'Company registration', 'Audit', 'Bookkeeping'],
};
/** Task suggestions for the chosen services, matched loosely by name (e.g. "Plumber" or "Plumbing"). */
export function tasksFor(services: readonly string[]): string[] {
  const out: string[] = [];
  for (const s of services) {
    const n = s.trim().toLowerCase();
    if (n.length < 3) continue;
    for (const [k, v] of Object.entries(TASKS)) {
      if (n.includes(k) || (n.length >= 4 && k.includes(n)) || (k.length > 5 && n.startsWith(k.slice(0, 5)))) out.push(...v);
    }
  }
  return [...new Set(out)];
}

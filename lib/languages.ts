export const LANGUAGES = [
  ["en-IN", "English", "English"], ["ml-IN", "മലയാളം", "Malayalam"], ["hi-IN", "हिन्दी", "Hindi"],
  ["ta-IN", "தமிழ்", "Tamil"], ["te-IN", "తెలుగు", "Telugu"], ["kn-IN", "ಕನ್ನಡ", "Kannada"],
  ["bn-IN", "বাংলা", "Bengali"], ["mr-IN", "मराठी", "Marathi"], ["gu-IN", "ગુજરાતી", "Gujarati"],
  ["pa-IN", "ਪੰਜਾਬੀ", "Punjabi"], ["od-IN", "ଓଡ଼ିଆ", "Odia"],
  // Typed, spoken to and translated. Bulbul has no voice for these yet.
  ["as-IN", "অসমীয়া", "Assamese"], ["ur-IN", "اردو", "Urdu"], ["ne-IN", "नेपाली", "Nepali"], ["kok-IN", "कोंकणी", "Konkani"],
  ["mai-IN", "मैथिली", "Maithili"], ["doi-IN", "डोगरी", "Dogri"], ["brx-IN", "बर'", "Bodo"], ["sa-IN", "संस्कृतम्", "Sanskrit"],
  ["sd-IN", "सिन्धी", "Sindhi"], ["ks-IN", "کٲشُر", "Kashmiri"], ["sat-IN", "ᱥᱟᱱᱛᱟᱲᱤ", "Santali"], ["mni-IN", "ꯃꯩꯇꯩꯂꯣꯟ", "Manipuri"],
] as const;
/** The languages Bulbul can read aloud, and the ones it cannot yet. */
export const VOICED = LANGUAGES.slice(0, 11);
export const UNVOICED = LANGUAGES.slice(11);
export const hasVoice = (code: string) => VOICED.some(([c]) => c === code);
/** Content Studio can dub into these. */
export const DUBBED = LANGUAGES.slice(0, 12);
export const nameOf = (code: string) => LANGUAGES.find(([c]) => c === code);

export const PROFESSIONS = [
  "Student", "Freelancer", "Shopkeeper", "Teacher", "Farmer", "Sales", "Office employee", "Entrepreneur", "Other",
];

/** The first letter, "a", for each language with a voice. Hindi and Marathi share a script. */
export const LETTERS = ["A", "അ", "अ", "அ", "అ", "ಅ", "অ", "अ", "અ", "ਅ", "ଅ"];
/** The number twenty as each script writes it. */
export const TWENTY = ["20", "൨൦", "२०", "௨௦", "౨౦", "೨೦", "২০", "२०", "૨૦", "੨੦", "୨୦"];
export const langTag = (code: string) => (code === "od-IN" ? "or" : code.split("-")[0]);

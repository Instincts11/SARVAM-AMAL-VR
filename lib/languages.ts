export const LANGUAGES = [
  ["en-IN", "English", "English"], ["ml-IN", "മലയാളം", "Malayalam"], ["hi-IN", "हिन्दी", "Hindi"],
  ["ta-IN", "தமிழ்", "Tamil"], ["te-IN", "తెలుగు", "Telugu"], ["kn-IN", "ಕನ್ನಡ", "Kannada"],
  ["bn-IN", "বাংলা", "Bengali"], ["mr-IN", "मराठी", "Marathi"], ["gu-IN", "ગુજરાતી", "Gujarati"],
  ["pa-IN", "ਪੰਜਾਬੀ", "Punjabi"], ["od-IN", "ଓଡ଼ିଆ", "Odia"],
] as const;

export const PROFESSIONS = [
  "Student", "Freelancer", "Shopkeeper", "Teacher", "Farmer", "Sales", "Office employee", "Entrepreneur", "Other",
];

/** The first letter, "a", for each language above. Hindi and Marathi share a script. */
export const LETTERS = ["A", "അ", "अ", "அ", "అ", "ಅ", "অ", "अ", "અ", "ਅ", "ଅ"];
/** The number twenty as each script writes it. */
export const TWENTY = ["20", "൨൦", "२०", "௨௦", "౨౦", "೨೦", "২০", "२०", "૨૦", "੨੦", "୨୦"];
export const langTag = (code: string) => (code === "od-IN" ? "or" : code.slice(0, 2));

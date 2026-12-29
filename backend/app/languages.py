"""Language coverage as published by Sarvam (docs.sarvam.ai, supported-languages)."""

# code: (English name, native name, Bulbul v4-flash voice or None when Bulbul has no voice)
LANGUAGES: dict[str, tuple[str, str, str | None]] = {
    "en-IN": ("English", "English", "simran_en_conversation"),
    "ml-IN": ("Malayalam", "മലയാളം", "anagha_ml_companion"),
    "hi-IN": ("Hindi", "हिन्दी", "simran_hi_assistant"),
    "ta-IN": ("Tamil", "தமிழ்", "nila_ta_customer"),
    "te-IN": ("Telugu", "తెలుగు", "sravani_te_companion"),
    "kn-IN": ("Kannada", "ಕನ್ನಡ", "chaitra_kn_conversation"),
    "bn-IN": ("Bengali", "বাংলা", "roopa_bn_conversational"),
    "mr-IN": ("Marathi", "मराठी", "ishita_mr_conversational"),
    "gu-IN": ("Gujarati", "ગુજરાતી", "pooja_gu_conversational"),
    "pa-IN": ("Punjabi", "ਪੰਜਾਬੀ", "anand_pa_conversation"),
    "od-IN": ("Odia", "ଓଡ଼ିଆ", "rashmita_or_companion"),
    # Saaras, Dictate, Sarvam Translate and Document AI cover these too. Bulbul and Mayura do not yet.
    "as-IN": ("Assamese", "অসমীয়া", None),
    "ur-IN": ("Urdu", "اردو", None),
    "ne-IN": ("Nepali", "नेपाली", None),
    "kok-IN": ("Konkani", "कोंकणी", None),
    "mai-IN": ("Maithili", "मैथिली", None),
    "doi-IN": ("Dogri", "डोगरी", None),
    "brx-IN": ("Bodo", "बर'", None),
    "sa-IN": ("Sanskrit", "संस्कृतम्", None),
    "sd-IN": ("Sindhi", "सिन्धी", None),
    "ks-IN": ("Kashmiri", "کٲشُر", None),
    "sat-IN": ("Santali", "ᱥᱟᱱᱛᱟᱲᱤ", None),
    "mni-IN": ("Manipuri", "ꯃꯩꯇꯩꯂꯣꯟ", None),
}
# Mayura and Bulbul cover the same eleven.
VOICED = frozenset(code for code, (_, _, voice) in LANGUAGES.items() if voice)
# Languages the Dubbing API can speak, in a copy of the speaker's own voice.
DUBBED = VOICED | {"as-IN"}
# Dictate and Dubbing name Odia differently from the other APIs.
DICTATE_CODES = {"od-IN": "or-IN"}


def language_name(code: str) -> str:
    return LANGUAGES.get(code, LANGUAGES["en-IN"])[0]

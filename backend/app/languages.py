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
}
# Dictate names Odia differently from the other APIs.
DICTATE_CODES = {"od-IN": "or-IN"}


def language_name(code: str) -> str:
    return LANGUAGES.get(code, LANGUAGES["en-IN"])[0]

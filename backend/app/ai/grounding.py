"""Evidence locking: the rule that SAKSHAM never makes up a fact.

A language model proposes facts together with the words it took them from. This module,
which contains no AI at all, checks those words really occur in what the user supplied.
Anything unproven is dropped, and a dropped required fact becomes a question.
"""

import re
import unicodedata
from decimal import Decimal, InvalidOperation

_NUMBER = re.compile(r"\d+(?:,\d+)*(?:\.\d+)?")
_WORDS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8,
    "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15,
    "sixteen": 16, "seventeen": 17, "eighteen": 18, "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40,
    "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90, "a dozen": 12, "dozen": 12,
}
_SCALES = {"hundred": 100, "thousand": 1000, "lakh": 100_000, "lakhs": 100_000, "crore": 10_000_000}


def ascii_digits(text: str) -> str:
    """१२, ౧౨ and 12 are the same number."""
    return "".join(str(unicodedata.digit(c)) if c.isdigit() and not c.isascii() else c for c in text)


def normalise(text: str) -> str:
    text = ascii_digits(unicodedata.normalize("NFC", text)).casefold()
    # Keep combining marks: dropping them would corrupt Indic words.
    text = "".join(c if c.isalnum() or unicodedata.category(c).startswith("M") or c in ".%" else " " for c in
                   re.sub(r"(?<=\d),(?=\d)", "", text))
    return " ".join(text.replace(". ", " ").strip(" .").split())


def canonical(number: str) -> str:
    try:
        value = Decimal(number.replace(",", ""))
    except InvalidOperation:
        return number
    return format(value.normalize(), "f")


def numbers_in(text: str) -> list[str]:
    return sorted(canonical(n) for n in _NUMBER.findall(ascii_digits(text)))


def spoken_numbers(text: str) -> set[str]:
    """English number words and Indian scales, so 'twenty chairs' proves 20 and '2 lakh' proves 200000."""
    found: set[str] = set()
    current: Decimal | None = None
    for token in re.findall(r"[a-z]+|\d+(?:\.\d+)?", normalise(text)):
        if re.match(r"\d", token):
            current = Decimal(token)
        elif token in _WORDS:
            value = Decimal(_WORDS[token])
            joins = current is not None and current % 10 == 0 and current != 0 and value < 10
            joins = joins or (current is not None and current % 100 == 0 and current != 0 and value < 100)
            current = current + value if joins else value
        elif token in _SCALES and current is not None:
            current *= _SCALES[token]
        elif token != "and":
            current = None
        if current is not None:
            found.add(canonical(str(current)))
    return found


def evidence_found(evidence: str, source: str) -> bool:
    needle = normalise(evidence)
    return bool(needle) and f" {needle} " in f" {normalise(source)} " or (
        # Agglutinative languages attach suffixes, so allow a match inside a longer word
        # once the quote is long enough not to match by accident.
        len(needle) >= 4 and needle in normalise(source)
    )


def number_proven(value: Decimal | int | float, evidence: str) -> bool:
    wanted = canonical(str(value))
    return wanted in numbers_in(evidence) or wanted in spoken_numbers(evidence)


def unsupported_numbers(text: str, allowed: set[str]) -> list[str]:
    """Figures in a draft that nobody supplied. List numbering at the start of a line is ignored."""
    body = re.sub(r"(?m)^\s*\d{1,2}[.)]\s", "", ascii_digits(text))
    seen: list[str] = []
    for raw in _NUMBER.findall(body):
        if canonical(raw) not in allowed and raw not in seen:
            seen.append(raw)
    return seen


def redact_numbers(text: str, unsupported: list[str]) -> str:
    for raw in sorted(unsupported, key=len, reverse=True):
        text = re.sub(rf"(?<![\d.,]){re.escape(raw)}(?![\d]|[.,]\d)", "[to confirm]", ascii_digits(text))
    return text

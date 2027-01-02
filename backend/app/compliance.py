"""Privacy and compliance checks. Ordinary code, no AI: the same facts always give the same answer.

They point out common problems before a person approves. They are not legal or tax advice.
"""

import re
from datetime import date, datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import select

from .ai.grounding import ascii_digits

# Change this whenever the privacy notice changes what is collected, why, or who receives it. Everyone is asked again.
NOTICE_VERSION = "2027-01-01"

# ---- text -------------------------------------------------------------------------------------------

_UNSAFE = re.compile("[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff\ufffe\uffff]")


def tidy(text: str) -> str:
    """Invisible control characters arrive with pasted text. Word, Excel and Postgres refuse them."""
    return _UNSAFE.sub("", text)


def tidy_all(value):
    if isinstance(value, str):
        return tidy(value)
    if isinstance(value, list):
        return [tidy_all(v) for v in value]
    if isinstance(value, dict):
        return {k: tidy_all(v) for k, v in value.items()}
    return value


# ---- identity and card numbers ------------------------------------------------------------------------

_D = ((0, 1, 2, 3, 4, 5, 6, 7, 8, 9), (1, 2, 3, 4, 0, 6, 7, 8, 9, 5), (2, 3, 4, 0, 1, 7, 8, 9, 5, 6),
      (3, 4, 0, 1, 2, 8, 9, 5, 6, 7), (4, 0, 1, 2, 3, 9, 5, 6, 7, 8), (5, 9, 8, 7, 6, 0, 4, 3, 2, 1),
      (6, 5, 9, 8, 7, 1, 0, 4, 3, 2), (7, 6, 5, 9, 8, 2, 1, 0, 4, 3), (8, 7, 6, 5, 9, 3, 2, 1, 0, 4),
      (9, 8, 7, 6, 5, 4, 3, 2, 1, 0))
_P = ((0, 1, 2, 3, 4, 5, 6, 7, 8, 9), (1, 5, 7, 6, 2, 8, 3, 0, 9, 4), (5, 8, 0, 3, 7, 9, 6, 1, 4, 2),
      (8, 9, 1, 6, 0, 4, 3, 5, 2, 7), (9, 4, 5, 3, 1, 2, 6, 8, 7, 0), (4, 2, 8, 6, 5, 7, 3, 9, 0, 1),
      (2, 7, 9, 3, 8, 0, 6, 4, 1, 5), (7, 0, 4, 6, 9, 1, 3, 2, 5, 8))


def _aadhaar(found: str) -> bool:
    """The Verhoeff check digit, so that an order number of twelve digits is rarely mistaken for one."""
    c = 0
    for i, d in enumerate(reversed(re.sub(r"\D", "", found))):
        c = _D[c][_P[i % 8][int(d)]]
    return c == 0


def _card(found: str) -> bool:
    digits = [int(d) for d in re.sub(r"\D", "", found)]
    if not 13 <= len(digits) <= 19 or len(set(digits)) == 1:
        return False
    return sum(d if i % 2 == 0 else sum(divmod(d * 2, 10)) for i, d in enumerate(reversed(digits))) % 10 == 0


_NUMBERS = (
    ("Aadhaar number", re.compile(r"(?<![\w.,])[2-9]\d{3}([ -]?)\d{4}\1\d{4}(?![\w])(?![.,]\d)"), _aadhaar),
    ("card number", re.compile(r"(?<![\w.,])[3-6]\d{3}(?:[ -]?\d){9,15}(?![\w])(?![.,]\d)"), _card),
    ("PAN", re.compile(r"(?<!\w)[A-Za-z]{3}[PCHFATBLJGpchfatbljg][A-Za-z]\d{4}[A-Za-z](?!\w)"), lambda _: True),
)
_CONTACT = (
    ("phone number", re.compile(r"(?<![\w-])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\w-])")),
    ("email address", re.compile(r"[\w.+%-]+@[\w-]+(?:\.[\w-]+)+")),
)


def _spans(text: str) -> list[tuple[str, int, int]]:
    plain, out = ascii_digits(text), []  # one character for one, so positions still match
    for label, pattern, real in _NUMBERS:
        for m in pattern.finditer(plain):
            if real(m.group()) and not any(a < m.end() and m.start() < b for _, a, b in out):
                out.append((label, m.start(), m.end()))
    return out


def private_numbers(text: str) -> list[str]:
    """Kinds of number that can be used to harm a person. The numbers themselves are never returned."""
    return list(dict.fromkeys(label for label, _, _ in _spans(text)))


def hide_numbers(text: str) -> str:
    """Keep the last four characters, as is usual for a masked Aadhaar."""
    chars = list(text)
    for _, a, b in _spans(text):
        for i in range(a, b - 4):
            if chars[i].isalnum():
                chars[i] = "X"
    return "".join(chars)


# ---- GST ---------------------------------------------------------------------------------------------------

STATES = {
    "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
    "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
    "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya",
    "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh",
    "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra",
    "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
    "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
    "97": "Other Territory",
}
_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def gstin(raw: str) -> str:
    """The tidy GSTIN, or ValueError. The last character is a check digit, so one wrong key is caught."""
    text = re.sub(r"[\s-]", "", ascii_digits(raw)).upper()
    if not re.fullmatch(r"\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z][A-Z][0-9A-Z]", text) or text[:2] not in STATES:
        raise ValueError("A GSTIN has 15 characters and starts with the state code, such as 32.")
    total = 0
    for i, c in enumerate(text[:14]):
        total += sum(divmod(_ALPHABET.index(c) * (1 + i % 2), 36))
    if _ALPHABET[-total % 36] != text[14]:
        raise ValueError("This GSTIN has a typing mistake. Check each character.")
    return text


def seller_of(ex, user) -> dict:
    """Who the invoice is from. Fixed at approval, so a later change in Settings cannot alter approved work."""
    return ex.understanding.get("seller") or {
        "name": user.organisation or ("" if user.name == "Guest" else user.name),
        "gstin": user.gstin, "address": user.address}


def place_of(facts: dict) -> str:
    return facts.get("place_of_supply") or (facts.get("customer_gstin") or "")[:2]


def tax_split(workflow: str, facts: dict, seller: dict) -> str:
    """CGST and SGST inside one state, IGST between states. Without both states there is one GST line."""
    place = place_of(facts)
    if workflow != "invoice" or not seller["gstin"] or not place:
        return ""
    return "intra" if seller["gstin"][:2] == place else "inter"


def _year(day: date) -> int:
    return day.year if day.month >= 4 else day.year - 1  # India's financial year


# ---- the review shown before approval --------------------------------------------------------------------------

PROMOTION = re.compile(r"\b(offer|discount|sale|promo\w*|coupon|% off|cashback)\b", re.I)


def finding(key: str, level: str, title: str, text: str = "", link: str = "") -> dict:
    """`must` has to be accepted by name before work starts. `check` is advice. `ok` passed."""
    return {"key": key, "level": level, "title": title, "text": text, "link": link}


def review(db, ex, user) -> list[dict]:
    from .execution.calc import price
    from .execution.workflows import WORKFLOWS, missing_fields, values

    f, seller, out = values(ex.ledger), seller_of(ex, user), []
    text = "\n".join(str(v) for k, v in f.items() if k != "customer_gstin")
    if kinds := private_numbers(text):
        out.append(finding("private", "must", f"This work contains what looks like a {' and a '.join(kinds)}",
                           "It would be written into your files and sent to Sarvam. Remove it, or show only the last four digits."))
    else:
        out.append(finding("private", "ok", "No Aadhaar, PAN or card number found"))
    if kinds := [label for label, pattern in _CONTACT if pattern.search(text)]:
        out.append(finding("contact", "check", f"This work contains a {' and an '.join(kinds)}",
                           "If it belongs to someone else, share the file only with people who need it."))
    if ex.understanding.get("document_cut"):
        out.append(finding("cut", "check", "Your document is long, so only the first part is used",
                           "Attach the part you need, or check that nothing important is missing."))
    if ex.workflow == "meeting_summary":
        out.append(finding("people", "check", "Minutes say what people said and agreed",
                           "Let the people named see them, and share them only with those who need them."))
    if ex.workflow == "message_draft" and PROMOTION.search(f"{f.get('purpose', '')} {ex.instruction}"):
        out.append(finding("promotion", "check", "This reads like a promotion",
                           "Send offers only to people who agreed to get them. Bulk SMS and calls also need registration with a telecom operator."))
    if ex.workflow in ("quotation", "invoice") and not missing_fields(WORKFLOWS[ex.workflow], ex.ledger):
        out += _priced(db, ex, user, f, seller, price)
    return sorted(out, key=lambda x: ("must", "check", "ok").index(x["level"]))


def _priced(db, ex, user, f: dict, seller: dict, price) -> list[dict]:
    out, charging, registered = [], Decimal(f["gst_rate"]) > 0, bool(seller["gstin"])
    fee = Decimal(f.get("delivery_charge", "0"))
    if charging and fee and f.get("delivery_gst", "no") == "no":
        out.append(finding("delivery", "check", "GST is not charged on delivery",
                           "Delivery that you charge for together with the goods is normally taxed with them."))
    if charging:
        out.append(finding("one_rate", "check", "One GST rate is used for every item",
                           "If your items have different rates, make a separate document for each rate."))
    if ex.workflow == "quotation":
        if charging and not registered:
            out.append(finding("gstin", "check", "You have not added a GSTIN",
                               "Only a registered business can collect GST. You will need the number for the invoice.",
                               "/settings#business"))
        return out
    if charging and not registered:
        out.append(finding("gstin", "must", "This invoice charges GST but has no GSTIN",
                           "Only a registered business may collect GST. Add your GSTIN in Settings, or choose “No GST”.",
                           "/settings#business"))
    number = f["invoice_number"]
    if _used_before(db, ex, user, number):
        out.append(finding("number_used", "must", f"Invoice number {number} was already used this year",
                           "Each invoice needs its own number within a financial year."))
    else:
        out.append(finding("number_used", "ok", "This invoice number is new in SAKSHAM this financial year"))
    if not registered:
        return out
    if not re.fullmatch(r"[A-Za-z0-9/-]{1,16}", number):
        out.append(finding("number_form", "must", "This invoice number is not in the form GST rules allow",
                           "Use up to 16 letters, digits, dashes and slashes, such as 2026-27/014."))
    total = Decimal(price(f["items"], f["gst_rate"], f.get("delivery_charge", "0"), f.get("delivery_gst") == "yes")["taxable"])
    missing = [name for name, there in (
        ("your business name", seller["name"]), ("your address", seller["address"]),
        ("the customer’s address", f.get("customer_address") or not (f.get("customer_gstin") or total >= 50_000)),
        ("the place of supply", place_of(f)), ("the HSN or SAC code of each item", all(i.get("hsn") for i in f["items"])),
    ) if not there]
    if missing:
        out.append(finding("particulars", "check", "A tax invoice normally shows more than this one does",
                           f"Not given: {', '.join(missing)}.", "/settings#business"))
    else:
        out.append(finding("particulars", "ok", "The main details of a GST invoice are present"))
    out.append(finding("einvoice", "check", "This is not registered on the e-invoice portal, and it is not signed",
                       "Sign it before you send it. Larger businesses must also get a reference number (IRN) from the portal."))
    return out


def _used_before(db, ex, user, number: str) -> bool:
    from .models import Execution

    zone = ZoneInfo(user.timezone)
    year = _year(datetime.now(zone).date())
    rows = db.execute(select(Execution.ledger, Execution.started_at).where(
        Execution.user_id == user.id, Execution.workflow == "invoice", Execution.id != ex.id,
        Execution.status.in_(("executing", "verifying", "completed")), Execution.started_at.is_not(None)))
    return any(_year(at.astimezone(zone).date()) == year and
               str(ledger.get("invoice_number", {}).get("value", "")).casefold() == number.casefold() for ledger, at in rows)

"""Deterministic arithmetic and scheduling. No model output is ever used as a calculation."""

from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

PAISE = Decimal("0.01")


def money(value: Decimal) -> Decimal:
    return value.quantize(PAISE, ROUND_HALF_UP)


def rupees(value: Decimal | str) -> str:
    """Indian digit grouping: 106200 → ₹1,06,200.00"""
    whole, _, paise = f"{money(Decimal(value)):.2f}".partition(".")
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while head:
        groups.insert(0, head[-2:])
        head = head[:-2]
    return "₹" + ",".join([*groups, tail]) + "." + paise


def price(items: list[dict], gst_rate: str, delivery: str, tax_delivery: bool = False, split: str = "") -> dict:
    """`split` is "intra" for CGST and SGST in equal halves, "inter" for IGST, or "" for one GST line."""
    lines = [{**i, "amount": str(money(Decimal(i["quantity"]) * Decimal(i["unit_price"])))} for i in items]
    subtotal = sum((Decimal(x["amount"]) for x in lines), Decimal(0))
    fee = money(Decimal(delivery or "0"))
    taxable = subtotal + (fee if tax_delivery else 0)
    gst = 2 * money(taxable * Decimal(gst_rate) / 200) if split == "intra" else money(taxable * Decimal(gst_rate) / 100)
    return {"lines": lines, "subtotal": str(money(subtotal)), "gst_rate": gst_rate, "gst": str(gst),
            "delivery": str(fee), "total": str(money(subtotal + gst + fee)), "taxable": str(money(taxable)),
            "tax_delivery": tax_delivery, "split": split}


def tax_lines(totals: dict) -> list[tuple[str, str, str]]:
    """Name, rate and amount of each tax shown on the document."""
    rate, gst = Decimal(totals["gst_rate"]), totals["gst"]
    if not rate or not totals.get("split"):
        return [("GST", totals["gst_rate"], gst)]
    if totals["split"] == "inter":
        return [("IGST", totals["gst_rate"], gst)]
    half = format((rate / 2).normalize(), "f")
    return [(name, half, str(money(Decimal(gst) / 2))) for name in ("CGST", "SGST/UTGST")]


def _open(day: date, days_off: str) -> bool:
    return not (days_off == "sunday" and day.weekday() == 6 or days_off == "weekend" and day.weekday() >= 5)


def study_schedule(subjects: list[str], start: date, end: date, hours: str, days_off: str) -> dict:
    """Earlier subjects get more time; the last tenth of the days is revision."""
    days = [d for n in range((end - start).days + 1) if _open(d := start + timedelta(days=n), days_off)]
    if not days:
        raise ValueError("There are no free days before your target date.")
    revision = len(days) // 10 if len(days) >= 7 else 0
    revision = max(revision, 1) if len(days) >= 7 else 0
    per_day = Decimal(hours)
    count = len(subjects)
    weight = {s: Decimal(1) + Decimal(count - i - 1) * Decimal("0.35") for i, s in enumerate(subjects)}
    total_weight = sum(weight.values())
    given = {s: Decimal(0) for s in subjects}
    rows = []
    for n, day in enumerate(days):
        revising = n >= len(days) - revision
        slots = min(count, 3 if per_day >= 5 else 2 if per_day >= 1 else 1)
        done = per_day * n
        # Whoever is furthest behind their fair share goes next.
        chosen = sorted(subjects, key=lambda s: given[s] - (done + per_day) * weight[s] / total_weight)[:slots]
        share = (per_day / slots).quantize(PAISE)
        sessions = []
        for i, s in enumerate(chosen):
            h = per_day - share * (slots - 1) if i == 0 else share
            given[s] += h
            sessions.append({"subject": s, "hours": format(h.normalize(), "f"), "revision": revising})
        rows.append({"date": day.isoformat(), "sessions": sessions})
    return {"kind": "study", "days": rows, "total_hours": format((per_day * len(days)).normalize(), "f"),
            "by_subject": {s: format(h.normalize(), "f") for s, h in given.items()}}


def activity_schedule(activities: list[str], start: date, end: date) -> dict:
    if end < start:
        raise ValueError("The finish date is before the start date.")
    span = (end - start).days + 1
    rows = []
    for i, name in enumerate(activities):
        first = start + timedelta(days=i * span // len(activities))
        last = start + timedelta(days=max((i + 1) * span // len(activities) - 1, i * span // len(activities)))
        rows.append({"activity": name, "start": first.isoformat(), "end": last.isoformat()})
    return {"kind": "activities", "activities": rows}

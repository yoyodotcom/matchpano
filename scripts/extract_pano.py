from __future__ import annotations

import json
import math
from pathlib import Path

from openpyxl import load_workbook


ROOT = Path("/Users/johann/Desktop/matchpano")
SOURCE = ROOT / "pano.xlsx"
OUTPUT = ROOT / "data" / "galleries-data.js"


LEVEL_NORMALIZATION = {
    "mid-level inti": "mid-level intl",
}

LEVEL_BASE_SCORE = {
    "emerging": 8,
    "small": 14,
    "mid-level": 20,
    "top": 27,
    "mega": 32,
    "outlier": 35,
    "group": 16,
}

REGIONAL_NICHES = {
    "africa",
    "asia",
    "australia",
    "china",
    "denmark",
    "estonia",
    "greece",
    "inuit",
    "iran",
    "italy",
    "japan",
    "middle east",
    "north africa",
    "poland",
    "portugal",
    "romania",
    "russia",
    "singapore",
    "south africa",
    "south korea",
    "spain",
    "vietnam",
    "aboriginal",
}


def clean_text(value: object) -> str:
    if value is None:
        return ""
    text = str(value).strip()
    if text in {"-", "0", "None"}:
        return ""
    return text


def parse_followers(value: object) -> int:
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value)
    text = clean_text(value).replace(",", "")
    if not text or text == "#N/A":
        return 0
    try:
        return int(float(text))
    except ValueError:
        return 0


def parse_since(value: object) -> int:
    if isinstance(value, int):
        return value if value > 1900 else 0
    text = clean_text(value)
    if not text:
        return 0
    try:
        year = int(float(text))
        return year if year > 1900 else 0
    except ValueError:
        return 0


def normalize_level(level: str) -> tuple[str, bool]:
    raw = clean_text(level).lower()
    raw = LEVEL_NORMALIZATION.get(raw, raw)
    is_international = "intl" in raw
    base = raw.replace(" intl", "").strip()
    return base, is_international


def normalize_space(space: str) -> str:
    raw = clean_text(space).lower()
    if not raw:
        return "unknown"
    if "b&m" in raw:
        return "brick-and-mortar"
    if "showroom" in raw:
        return "showroom"
    if "online" in raw or "marketplace" in raw or "app" in raw:
        return "online"
    if "flat" in raw:
        return "flat"
    if "office" in raw:
        return "office"
    if "moving" in raw:
        return "moving"
    return raw


def level_cluster(level_base: str) -> str:
    if level_base in {"emerging", "small"}:
        return "discovery"
    if level_base in {"mid-level", "group"}:
        return "established"
    if level_base in {"top", "mega", "outlier"}:
        return "blue-chip"
    return "discovery"


def niche_cluster(niche: str) -> str:
    raw = niche.strip().lower()
    if raw in {"standard", "traditional", "commercial", "ca"}:
        return "contemporary"
    if raw in {"ua", "ca - ua", "alternative", "outsider", "group", "dealer d & da", "standard - d & da", "ca - ua - d&da"}:
        return "alternative"
    if raw in {"photo", "print", "poster"}:
        return "photo-print"
    if raw in {"comics & illustrations", "illustration"}:
        return "illustration"
    if raw in {"ceramic", "sculpture", "craft", "standard - d & da & craft"}:
        return "material"
    if raw in {"digital", "kinetic", "platform", "theme"}:
        return "experimental"
    if raw in REGIONAL_NICHES:
        return "regional"
    return "contemporary"


def space_cluster(space: str) -> str:
    if space in {"brick-and-mortar", "showroom"}:
        return "physical"
    if space in {"flat", "office", "unknown", "representative", "representatives"}:
        return "appointment"
    if space in {"moving", "distance", "stand", "nomade", "moving tbc", "moving - fairs", "fairs tbc", "office - fairs", "online - fairs", "tbc"}:
        return "nomadic"
    if space in {"online", "marketplace"}:
        return "digital"
    return "appointment"


def impact_score(level_base: str, followers: int, since: int, space: str, has_email: bool) -> int:
    visibility = min(40, round(math.log10(max(followers, 1)) * 10))
    age_years = max(0, 2026 - since) if since else 0
    longevity = min(20, round(age_years / 2.5))
    level = LEVEL_BASE_SCORE.get(level_base, 10)
    space_bonus = 8 if space == "brick-and-mortar" else 5 if space in {"showroom", "flat", "office"} else 2
    contact_bonus = 5 if has_email else 0
    return min(100, visibility + longevity + level + space_bonus + contact_bonus)


def impact_band(score: int) -> str:
    if score >= 78:
        return "high impact"
    if score >= 58:
        return "solid reach"
    if score >= 38:
        return "targeted visibility"
    return "emerging exposure"


def main() -> None:
    workbook = load_workbook(SOURCE, data_only=True)
    sheet = workbook[workbook.sheetnames[0]]
    rows = list(sheet.iter_rows(values_only=True))
    headers = rows[0]

    records = []
    niches = set()
    levels = set()
    spaces = set()

    for row in rows[1:]:
        item = dict(zip(headers, row))
        category = clean_text(item.get("category", "")).lower()
        if not any(token in category for token in ("gallery", "dealer", "project space", "platform")):
            continue

        niche = clean_text(item.get("standard/niche", "")) or "standard"
        gallery = clean_text(item.get("gallery", ""))
        website = clean_text(item.get("website", ""))
        instagram = clean_text(item.get("instagram", ""))
        followers = parse_followers(item.get("followers"))
        since = parse_since(item.get("since"))
        email = clean_text(item.get("email", ""))
        address = clean_text(item.get("address", ""))
        level_base, is_international = normalize_level(clean_text(item.get("level/hybrid", "")))
        level_label = clean_text(item.get("level/hybrid", "")) or "unclassified"
        space = normalize_space(clean_text(item.get("space", "")))
        level_group = level_cluster(level_base or "discovery")
        niche_group = niche_cluster(niche)
        space_group = space_cluster(space)
        score = impact_score(level_base, followers, since, space, bool(email))

        records.append(
            {
                "gallery": gallery,
                "category": clean_text(item.get("category", "")),
                "niche": niche,
                "level": level_label,
                "levelBase": level_base or "unclassified",
                "levelCluster": level_group,
                "international": is_international,
                "website": "" if website == "-" else website,
                "instagram": "" if instagram == "-" else instagram,
                "followers": followers,
                "since": since,
                "email": email,
                "space": space,
                "address": address,
                "spaceCluster": space_group,
                "nicheCluster": niche_group,
                "impactScore": score,
                "impactBand": impact_band(score),
            }
        )

        niches.add(niche_group)
        levels.add(level_group)
        spaces.add(space_group)

    records.sort(key=lambda entry: (-entry["impactScore"], entry["gallery"].lower()))

    metadata = {
        "count": len(records),
        "niches": sorted(niches, key=str.casefold),
        "levels": sorted(levels, key=str.casefold),
        "spaces": sorted(spaces, key=str.casefold),
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        "window.MATCH_PANO_DATA = "
        + json.dumps({"galleries": records, "galleryMetadata": metadata}, ensure_ascii=True, indent=2)
        + ";\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()

# Builds in-game collections for games whose lists come from their wiki rather than the game's own files:
#   src/collections/my-time-at-portia.json  from mytimeatportia.fandom.com (the Portia Museum page)
#   src/collections/ark.json                from ark.wiki.gg (creature infoboxes, the Artifacts table, Boss Arenas)
# Run: python3 scripts/wiki-collections.py [portia|ark]   (both when left out). It asks the wikis' public API, a
# handful of requests per game. Wiki text is CC BY-SA; only names and short facts (size, points, diet) are kept, and
# each game's lists say where they came from.

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

folder = Path(__file__).resolve().parent.parent / "src" / "collections"


def ask(wiki, **params):
    query = urllib.parse.urlencode({**params, "format": "json", "formatversion": "2"})
    request = urllib.request.Request(f"https://{wiki}/api.php?{query}", headers={"User-Agent": "Playdex collections builder"})
    with urllib.request.urlopen(request, timeout=30) as response:
        time.sleep(0.5)
        return json.load(response)


def page_text(wiki, title):
    return ask(wiki, action="parse", page=title, prop="wikitext")["parse"]["wikitext"]


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def item(name, note="", **extra):
    return {"id": slug(name), "name": name, "note": note, **extra}


def save(file_name, catalog):
    (folder / file_name).write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n")
    for collection in catalog["lists"]:
        total = sum(len(group["items"]) for group in collection["groups"])
        print(file_name, "-", collection["name"], total, "-", ", ".join(f"{g['name']} {len(g['items'])}" for g in collection["groups"])[:150])


# My Time at Portia: the museum's three kinds of donation, each item with its display size and reputation points,
# and the aquarium's 13 fish at each quality
def portia():
    wiki = "mytimeatportia.fandom.com"
    text = page_text(wiki, "Portia Museum")

    def section(heading):
        start = text.index(heading)
        end = text.index("|}", start)
        return text[start:end]

    def museum_rows(heading):
        rows = []
        for row in section(heading).split("|-")[1:]:
            name = re.search(r"\{\{i2\|([^|}]+)", row)
            size = re.search(r'data-sort-value="\d+"\s*\|\s*(?:<s>)?([A-Za-z ]+?)(?:</s>)?\s*\n', row)
            points = re.search(r"\n\|\s*(?:<s>)?(\d+)", row)
            # Struck-through rows can't be got any more without mods (Ship in a Bottle, Vending Machine, Water Cooler)
            if not name or "<s>" in row:
                continue
            rows.append((name.group(1).strip(), size.group(1).strip() if size else "", int(points.group(1)) if points else 0))
        return rows

    def by_size(rows, order):
        groups = []
        for size in order:
            items = [item(name, f"{points} reputation", points=points) for name, row_size, points in rows if row_size == size]
            if items:
                groups.append({"name": size, "items": items})
        return groups

    assembled = museum_rows("=== Assembled items ===")
    relics = museum_rows("=== Relics ===")
    artwork = museum_rows("=== Artwork ===")
    fish = re.findall(r"\{\{Material\|([^|}]+)", text[text.index("==Aquarium=="):])

    save("my-time-at-portia.json", {
        "game": "My Time at Portia",
        "source": "https://mytimeatportia.fandom.com/wiki/Portia_Museum",
        "lists": [
            {
                "id": "assembled",
                "name": "Assembled items",
                "about": "Build at the Assembly Station and donate to the museum",
                "found": True,
                "foundLabel": "Built",
                "groups": by_size(assembled, ["Small", "Medium", "Large", "Ultra Large"]),
            },
            {
                "id": "relics",
                "name": "Relics",
                "about": "Restore from relic pieces at the Recovery Machine and donate",
                "found": True,
                "foundLabel": "Restored",
                "groups": by_size(relics, ["Small Item", "Small", "Medium", "Large", "Special"]),
            },
            {
                "id": "artwork",
                "name": "Artwork",
                "about": "Donate to the museum",
                "found": True,
                "foundLabel": "Have it",
                "groups": by_size(artwork, ["Small Item", "Small", "Medium", "Large"]),
            },
            {
                "id": "aquarium",
                "name": "Aquarium",
                "about": "Donate each fish to the museum aquarium. A rarer one counts for the commoner tiers too",
                "groups": [
                    {"name": tier, "items": [{"id": slug(name) + "-" + slug(tier), "name": name, "note": reward} for name in fish]}
                    for tier, reward in [
                        ("Common", "All 13: Salted Fish Sword"),
                        ("Emperor", "All 13: Master Fishing Rod"),
                        ("King", "All 13: Crystal Fish Tank"),
                    ]
                ],
            },
        ],
    })


# ARK: creatures you can tame (base kinds, not their Aberrant / R- / X- variants), each map's artifacts, and the story
# bosses at each difficulty. Works for Survival Evolved and Ascended, which share the maps
def ark():
    wiki = "ark.wiki.gg"

    members = ask(wiki, action="query", list="categorymembers", cmtitle="Category:Tameable creatures", cmlimit=500,
                  cmnamespace=0)["query"]["categorymembers"]
    variant = re.compile(r"^(Aberrant|Abyssal|Corrupted|Enraged|Rare|Tek|Alpha|Elite|Brute|Polar|Ghost|Bone|Zomdodo) |^[RX]-|[/(]")
    names = sorted({member["title"] for member in members if not variant.search(member["title"])})

    kinds = ["Dinosaurs", "Mammals", "Reptiles", "Birds", "Fish", "Invertebrates", "Amphibians", "Synapsids"]
    creatures = {}
    for start in range(0, len(names), 50):
        batch = names[start:start + 50]
        pages = ask(wiki, action="query", prop="revisions", rvprop="content", rvslots="main",
                    titles="|".join(batch))["query"]["pages"]
        for page in pages:
            content = page.get("revisions", [{}])[0].get("slots", {}).get("main", {}).get("content", "")
            def field(key):
                found = re.search(r"\|\s*" + key + r"\s*=\s*([^\n|]*)", content)
                return re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", found.group(1)).strip() if found else ""
            # The wiki's group mixes where it lives and what it is ("Aerial, Reptiles"): group by what it is, and
            # say where it lives in the note. Event, spirit and zombie kinds, titans, bosses and Meks aren't counted
            tags = [tag.strip() for tag in field("group").split(",")]
            if any(tag in ("Event Creatures", "Ghost Creatures", "Zombie Creatures", "Titans", "Bosses", "Vehicles") for tag in tags):
                continue
            kind = next((tag for tag in tags if tag in kinds), "Other")
            lives = {"Aerial": "Flyer", "Aquatic": "Water", "Amphibious": "Amphibious"}.get(tags[0], "")
            note = " · ".join(filter(None, [lives, field("diet"), field("temperament")]))
            # "dlc" lists the extra maps (and paid mods) it lives on; left empty, it's in the base game. A creature
            # that only has Ascended release dates isn't in Survival Evolved
            maps = [name.strip(" }") for name in field("dlc").split(",") if name.strip(" }")]
            extra = {"maps": maps} if maps else {}
            if field("asa_release_version") and not field("release_version"):
                extra["ascendedOnly"] = True
            creatures.setdefault(kind, []).append(item(page["title"], note, **extra))

    # Artifacts: the wiki's table has a column per map, ticked where that map has the artifact
    table = page_text(wiki, "Artifacts")
    table = table[table.index("== Table of Artifacts =="):]
    header = table[table.index("! !!"):table.index("\n", table.index("! !!"))]
    maps = re.findall(r"\[\[([^\]|]+)", header)
    by_map = {name: [] for name in maps}
    for row in table.split("|- style")[1:]:
        artifact = re.search(r"\{\{ItemLink\|([^|}]+)", row)
        if not artifact:
            continue
        cells = row.split("||")[1:]
        for map_name, cell in zip(maps, cells):
            if "✓" in cell:
                by_map[map_name].append(artifact.group(1))

    # The story bosses, from the wiki's Boss Arenas page. Gamma, Beta and Alpha are the three difficulties; the three
    # Extinction titans have only one
    difficulties = ["Gamma", "Beta", "Alpha"]
    bosses = {
        "The Island": ["Broodmother Lysrix", "Megapithecus", "Dragon", "Overseer"],
        "Scorched Earth": ["Manticore"],
        "Aberration": ["Rockwell"],
        "Extinction": ["Forest Titan", "Desert Titan", "Ice Titan", "King Titan"],
        "Genesis: Part 1": ["Moeder, Master of the Ocean", "Corrupted Master Controller"],
        "Genesis: Part 2": ["Rockwell Prime"],
    }
    one_difficulty = {"Forest Titan", "Desert Titan", "Ice Titan"}

    # In release order. The last few came out for Survival Ascended only (Fantastic Tames is its paid creature pack)
    map_order = ["The Island", "The Center", "Scorched Earth", "Ragnarok", "Aberration", "Extinction", "Valguero",
                 "Genesis: Part 1", "Crystal Isles", "Genesis: Part 2", "Lost Island", "Fjordur", "Aquatica", "Astraeos",
                 "Lost Colony", "Dragontopia", "Fantastic Tames"]
    ascended_maps = {"Aquatica", "Astraeos", "Lost Colony", "Dragontopia", "Fantastic Tames"}
    used = {name for kind in creatures.values() for entry in kind for name in entry.get("maps", [])} | set(by_map) | set(bosses)
    missing = used - set(map_order)
    if missing:
        sys.exit("New ARK maps to put in map_order: " + ", ".join(sorted(missing)))

    def boss_items(map_name, names):
        items = []
        for name in names:
            for level in [""] if name in one_difficulty else difficulties:
                items.append({"id": slug(map_name + " " + name + " " + level), "name": name, "note": level})
        return items

    save("ark.json", {
        "game": "ARK",
        "source": "https://ark.wiki.gg",
        # Players pick the maps they play; The Island is the base game, so it's always in. A creature, artifact group or
        # boss group with "maps" shows once one of them is picked (left out: it's on The Island)
        "maps": {
            "base": "The Island",
            "choices": [{"name": name, **({"ascendedOnly": True} if name in ascended_maps else {})} for name in map_order],
        },
        "lists": [
            {
                "id": "tamed",
                "name": "Creatures tamed",
                "about": "Tame one of each kind",
                "groups": [{"name": kind, "items": sorted(creatures[kind], key=lambda entry: entry["name"])}
                           for kind in kinds + ["Other"] if kind in creatures],
            },
            {
                "id": "artifacts",
                "name": "Artifacts",
                "about": "Collect each map's artifacts from its caves (used to summon the bosses)",
                "groups": [{"name": map_name, "maps": [map_name], "items": [{"id": slug(map_name + " " + name), "name": name, "note": ""} for name in names]}
                           for map_name, names in by_map.items() if names],
            },
            {
                "id": "bosses",
                "name": "Bosses beaten",
                "about": "The story bosses on each map, at each difficulty",
                "groups": [{"name": map_name, "maps": [map_name], "items": boss_items(map_name, names)} for map_name, names in bosses.items()],
            },
        ],
    })


wanted = sys.argv[1:] or ["portia", "ark"]
if "portia" in wanted:
    portia()
if "ark" in wanted:
    ark()

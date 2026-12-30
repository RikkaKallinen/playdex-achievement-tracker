# Builds in-game collections for games whose lists come from their wiki rather than the game's own files:
#   src/collections/my-time-at-portia.json  from mytimeatportia.fandom.com (the Portia Museum page)
#   src/collections/ark.json                from ark.wiki.gg (creature infoboxes, the Artifacts table, Boss Arenas)
#   src/collections/hollow-knight.json      from hollowknight.fandom.com (charms, shards, fragments, grubs, stags, journal)
#   src/collections/coral-island.json       from coralisland.fandom.com (the museum's six collections)
#   src/collections/hades.json              from hades.fandom.com (weapons, aspects, keepsakes, companions)
#   src/collections/palworld.json           from palworld.wiki.gg (the Paldeck)
#   src/collections/disney-dreamlight-valley.json  from disneydreamlightvalley.fandom.com (the Collection menu)
#   src/collections/animal-crossing-new-horizons.json  from nookipedia.com (the museum's fish, bugs, sea creatures, fossils, art)
#   src/collections/fields-of-mistria.json  from fieldsofmistria.wiki.gg (the museum's four wings and their sets)
#   src/collections/slime-rancher.json      from slimerancher.fandom.com (the Slimepedia's slimes, food and resources)
#   src/collections/subnautica.json         from subnautica.fandom.com (the PDA databank)
#   src/collections/dave-the-diver.json     from dave-the-diver.fandom.com (fish by zone)
#   src/collections/planet-zoo.json and planet-zoo-2.json  from planetzoo.fandom.com (every animal, by DLC pack)
#   src/collections/dinkum.json             from dinkum.fandom.com (the Pedia's fish, bugs and critters)
#   src/collections/dredge.json             from dredge.wiki.gg (every fish and aberration, by DLC)
#   src/collections/terraria.json           from terraria.wiki.gg (the Bestiary)
#   src/collections/subnautica-below-zero.json  from subnautica.fandom.com (the Below Zero databank)
#   src/collections/slime-rancher-2.json    from slimerancher.fandom.com (the Slimepedia's slimes, food, resources)
#   src/collections/stardew-valley.json     its Golden Walnuts and Secret Notes from stardewvalleywiki.com (the rest
#                                           comes from the game's files, through stardew-collections.py)
# Run: python3 scripts/wiki-collections.py [portia|ark|hollow-knight|coral-island|hades|palworld|dreamlight-valley|
#   animal-crossing|fields-of-mistria|slime-rancher|subnautica|dave-the-diver|stardew|planet-zoo|
#   dinkum|dredge|terraria|below-zero|slime-rancher-2]
# (all of them when left out), then scripts/collection-images.py for the items' pictures. It asks the wikis' public API, a handful of requests per game. Wiki text is CC BY-SA;
# only names and short facts (size, points, diet) are kept, and each game's lists say where they came from.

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
    return ask(wiki, action="parse", page=title, prop="wikitext", redirects=1)["parse"]["wikitext"]


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def item(name, note="", **extra):
    return {"id": slug(name), "name": name, "note": note, **extra}


# A wiki table's text without its markup: links become their words, files and footnotes go, {{G|150}} becomes "150 Geo"
def plain(text):
    text = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", text, flags=re.S)
    text = re.sub(r"\[\[(?:File|Image):[^\]]*\]\]", "", text, flags=re.I)
    text = re.sub(r"\{\{[Gg]\|([\d,]+)\}\}", r"\1 Geo", text)
    for _ in range(3):
        text = re.sub(r"\{\{(?:[^{}|]*\|)*([^{}|]*)\}\}", r"\1", text)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", text)
    text = re.sub(r"<br\s*/?>", ", ", text)
    text = re.sub(r"<[^>]+>|'{2,3}", "", text)
    return re.sub(r"\s+", " ", text).strip(" ,*")


# Every {| table |} in a page's wikitext, as rows of cell texts (still with markup, for plain() or a closer look)
def tables(text):
    found = []
    for raw in re.findall(r"\{\|.*?\n\|\}", text, flags=re.S):
        rows = []
        for chunk in re.split(r"\n\|-[^\n]*", raw)[1:]:
            cells = []
            for line in chunk.strip("\n").split("\n"):
                if line.startswith(("|", "!")) and not line.startswith("|}"):
                    for cell in re.split(r"\|\||!!", line[1:]):
                        # Drop cell styling like style="width: 5%" | or data-row-id="1" |
                        cells.append(re.sub(r'^\s*(?:[a-z-]+="[^"]*";?\s*)+\|(?!\|)', "", cell))
                elif cells:
                    cells[-1] += "\n" + line
            if cells:
                rows.append(cells)
        found.append(rows)
    return found


# The wikitext of many pages at once (50 a request), as {title asked for: text}. A title that redirects (Unbreakable
# Greed to Fragile Greed) gets the page it lands on
def page_texts(wiki, titles):
    texts = {}
    for start in range(0, len(titles), 50):
        batch = titles[start:start + 50]
        answer = ask(wiki, action="query", prop="revisions", rvprop="content", rvslots="main", redirects=1,
                     titles="|".join(batch))["query"]
        landed = {found["title"]: found.get("revisions", [{}])[0].get("slots", {}).get("main", {}).get("content", "")
                  for found in answer["pages"]}
        moves = {move["from"]: move["to"] for move in answer.get("normalized", []) + answer.get("redirects", [])}
        for title in batch:
            target = title
            while target in moves:
                target = moves[target]
            texts[title] = landed.get(target, "")
    return texts


def category(wiki, name):
    return [member["title"] for member in ask(wiki, action="query", list="categorymembers", cmtitle="Category:" + name,
                                              cmlimit=500, cmnamespace=0)["query"]["categorymembers"]]


# One infobox value, e.g. infobox_field(text, "season") gives "Fall • Winter". Several fields can share a line
# (|spring=✓|summer=✓), so the value stops at the next | that isn't inside a [[link]] or {{template}}
def infobox_field(text, key):
    found = re.search(r"\|\s*" + key + r"\s*=([^\n]*)", text)
    if not found:
        return ""
    value, depth = "", 0
    for index, char in enumerate(found.group(1)):
        pair = found.group(1)[index:index + 2]
        if pair in ("[[", "{{"):
            depth += 1
        elif pair in ("]]", "}}"):
            depth = max(0, depth - 1)
        elif char == "|" and depth == 0:
            break
        value += char
    return plain(value)


def save(file_name, catalog):
    # An item listed twice (the wiki shows a recipe in two tables) would tick and untick together, so only the first stays
    for collection in catalog["lists"]:
        seen = set()
        for group in collection["groups"]:
            for repeat in [entry["name"] for entry in group["items"] if entry["id"] in seen]:
                print(file_name, "-", collection["name"], "lists", repeat, "twice; keeping the first")
            group["items"] = [entry for entry in group["items"] if not (entry["id"] in seen or seen.add(entry["id"]))]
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
            "showing": "Showing what's on",
            "hint": "Play other maps or DLC? Add them and their creatures, artifacts and bosses join the lists.",
            "button": "Choose maps",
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


# Hollow Knight: charms, the mask shards and vessel fragments (each from its own place), the grubs by area, stag stations
# and the Hunter's Journal in the game's own order. Only lists whose achievement plainly means "all of these" name it
def hollow_knight():
    wiki = "hollowknight.fandom.com"

    charm_pages = page_texts(wiki, [name for name in category(wiki, "Charms") if name != "Charm Synergies"])
    # The five charms that later take another's place (Kingsoul becomes Void Heart, ...)
    replaces = {"Void Heart": "Kingsoul", "Unbreakable Greed": "Fragile Greed", "Unbreakable Heart": "Fragile Heart",
                "Unbreakable Strength": "Fragile Strength", "Carefree Melody": "Grimmchild"}
    charms = []
    for name in sorted(charm_pages):
        notches = infobox_field(charm_pages[name], "notch_cost1")
        notes = [notches + (" notch" if notches == "1" else " notches") if notches.isdigit() else ""]
        if name in replaces:
            notes.append("replaces " + replaces[name])
        charms.append(item(name, " · ".join(filter(None, notes))))

    # Mask shards and vessel fragments: "1. Bought from Sly in Dirtmouth for 150 Geo * Shop description..." per row
    def numbered_sources(title, label):
        found = []
        for row in tables(page_text(wiki, title))[0][1:]:
            source = next((plain(cell) for cell in row if re.match(r"\d+\.", plain(cell))), None)
            if source:
                number, text = source.split(".", 1)
                found.append({"id": number, "name": f"{label} {number}", "note": text.split(" * ")[0].strip()})
        return found

    # Grubs: number, area (linked the first time it comes up), map, what it takes, reward
    grubs = {}
    for row in next(table for table in tables(page_text(wiki, "Grubs")) if len(table) > 40):
        cells = [plain(cell) for cell in row]
        if len(cells) >= 4 and cells[0].isdigit():
            needs = "" if cells[3] in ("-", "") else cells[3]
            grubs.setdefault(cells[1], []).append({"id": cells[0], "name": f"Grub {cells[0]}", "note": needs})

    stations = [plain(row[0]) for row in tables(page_text(wiki, "Stag Station"))[0][1:]]
    stations = [re.sub(r"^Hidden Dreams ", "", name) for name in stations if name and not name.startswith("|")]

    journal = []
    for row in next(table for table in tables(page_text(wiki, "Hunter's Journal")) if len(table) > 100)[2:]:
        name, kills = plain(row[0]).lstrip("| "), plain(row[1]) if len(row) > 1 else ""
        if name:
            journal.append(item(name, f"Defeat {kills} for the full entry" if kills.isdigit() and kills != "0" else ""))

    save("hollow-knight.json", {
        "game": "Hollow Knight",
        "source": "https://hollowknight.fandom.com",
        "lists": [
            {"id": "charms", "name": "Charms", "about": "Find or buy every charm", "groups": [{"name": "Charms", "items": charms}]},
            {"id": "masks", "name": "Mask Shards", "about": "Four make a new mask", "achievement": "Masked",
             "groups": [{"name": "Mask Shards", "items": numbered_sources("Mask Shard", "Mask Shard")}]},
            {"id": "vessels", "name": "Vessel Fragments", "about": "Three make a new soul vessel", "achievement": "Worldsoul",
             "groups": [{"name": "Vessel Fragments", "items": numbered_sources("Vessel Fragment", "Vessel Fragment")}]},
            {"id": "grubs", "name": "Grubs", "about": "Free every grub from its jar", "achievement": "Metamorphosis",
             "groups": [{"name": area, "items": items} for area, items in grubs.items()]},
            {"id": "stags", "name": "Stag Stations", "about": "Open every station and find the Stag Nest",
             "groups": [{"name": "Stations", "items": [item(name) for name in stations]}]},
            {"id": "journal", "name": "Hunter's Journal", "about": "Record every creature, in the journal's own order",
             "groups": [{"name": "Entries", "items": journal}]},
        ],
    })


# Coral Island: the museum's six collections, each finished by its own achievement. Every piece the museum takes has a
# journal number on the wiki, which is also its order in the game's journal; pages without one (variants, groups) are skipped
def coral_island():
    wiki = "coralisland.fandom.com"

    def entries(category_name):
        found = []
        for name, text in page_texts(wiki, category(wiki, category_name)).items():
            number = infobox_field(text, "journalid")
            if number.isdigit() and "/" not in name and "(group)" not in name:
                found.append((int(number), name, text))
        return sorted(found)

    def when_and_where(text):
        season = infobox_field(text, "season").replace(" • ", ", ")
        time_of_day = infobox_field(text, "time").replace(" • ", ", ")
        place = re.sub(r":,\s*", ": ", re.sub(r"\s*•\s*", ", ", infobox_field(text, "location")))
        return " · ".join(part for part in [place, "" if season == "Any" else season, time_of_day] if part)

    def grouped(rows, group_of, note_of=lambda text: ""):
        groups = {}
        for number, name, text in rows:
            groups.setdefault(group_of(name, text), []).append(item(name.capitalize() if name.islower() else name, note_of(text)))
        return [{"name": group, "items": items} for group, items in groups.items()]

    def rarity(name, text):
        return infobox_field(text, "category").split(";")[0].replace(" artifact", "").replace(" fossil", "").replace(" gem", "").capitalize()

    def geode(name, text):
        kinds = [part.strip() for part in infobox_field(text, "category").split(";") if "(group)" in part]
        return kinds[0].replace(" (group)", "").replace(" gem", " gems").capitalize() if kinds else "Other gems"

    def by_geode(rows):
        order = ["Earth gems", "Water gems", "Wind gems", "Fire gems", "Other gems"]
        return sorted(grouped(rows, geode, lambda text: rarity("", text)), key=lambda group: order.index(group["name"]) if group["name"] in order else 9)

    lists = [
        ("artifacts", "Artifacts", "Dig them up and donate to the museum", "Memento of the Past", "Artifacts",
         lambda rows: grouped(sorted(rows, key=lambda row: ["Common", "Uncommon", "Rare", "Super rare"].index(rarity(row[1], row[2]))
                                     if rarity(row[1], row[2]) in ["Common", "Uncommon", "Rare", "Super rare"] else 9),
                              rarity)),
        ("fossils", "Fossils", "Every bone of every skeleton", "Paleontologist", "Fossils",
         lambda rows: grouped(sorted(rows, key=lambda row: row[1]), lambda name, text: name.split(" ")[0].capitalize(),
                              lambda text: rarity("", text))),
        ("gems", "Gems", "Crack geodes and mine for them", "Bejeweled", "Gems", by_geode),
        ("insects", "Insects", "Catch one of each", "Bug Fancier", "Insects",
         lambda rows: [{"name": "Insects", "items": grouped(rows, lambda name, text: "", when_and_where)[0]["items"]}]),
        ("fish", "Fish", "Catch one of each", "Fishing Mania", "Fish",
         lambda rows: [{"name": "Fish", "items": grouped(rows, lambda name, text: "", when_and_where)[0]["items"]}]),
        ("critters", "Sea Critters", "Dive for them in the ocean", "Marine Observer", "Critters",
         lambda rows: [{"name": "Sea critters", "items": grouped(rows, lambda name, text: "", when_and_where)[0]["items"]}]),
    ]

    save("coral-island.json", {
        "game": "Coral Island",
        "source": "https://coralisland.fandom.com/wiki/Museum",
        "lists": [
            {"id": list_id, "name": name, "about": about, "achievement": achievement, "groups": build(entries(category_name))}
            for list_id, name, about, achievement, category_name, build in lists
        ],
    })


# Hades: the six Infernal Arms and their aspects (the fourth of each is hidden until a character reveals it), every
# keepsake (from whom), and the Chthonic Companions
def hades():
    wiki = "hades.fandom.com"
    arms_page = tables(page_text(wiki, "Infernal Arms"))

    weapons = []
    for row in arms_page[0]:
        cells = [plain(cell) for cell in row]
        named = re.match(r'"(\w+)" / (.+)', cells[1])
        if named:
            unlock = re.sub(r"(\d+) Chthonic Key\b", lambda key: key.group(0) + ("" if key.group(1) == "1" else "s"), cells[2])
            weapons.append({"id": slug(named.group(2)), "name": named.group(2), "note": named.group(1) + " · " + unlock})

    # Who reveals each hidden aspect ("Aspect of Arthur": "Nyx")
    revealed_by = {plain(row[1]): plain(row[2]) for row in arms_page[1] if len(row) > 2}
    weapon_pages = {"Stygian Blade": "Stygian Blade", "Eternal Spear": "Eternal Spear", "Shield of Chaos": "Shield of Chaos",
                    "Heart-Seeking Bow": "Heart-Seeking Bow", "Twin Fists of Malphon": "Twin Fists", "Adamant Rail": "Adamant Rail"}
    aspects = []
    for weapon in weapons:
        sentence = re.search(r"ha(?:s|ve) 4 Aspects: (.+?)\.\s", page_text(wiki, weapon_pages[weapon["name"]]))
        names = re.findall(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", sentence.group(1))
        items = []
        for name in names:
            aspect = "Aspect of " + name
            note = "Hidden · revealed by " + revealed_by[aspect] if aspect in revealed_by else ""
            items.append({"id": slug(weapon["name"] + " " + name), "name": aspect, "note": note})
        aspects.append({"name": weapon["name"], "items": items})

    keepsakes = {"From the Underworld": [], "From the Olympians": []}
    for row in tables(page_text(wiki, "Keepsakes"))[0]:
        cells = [plain(cell) for cell in row]
        giver = re.match(r"From ([^;]+);", cells[2])
        olympian = "Olympians" in cells[1] or giver and giver.group(1) == "Hermes"
        keepsakes["From the Olympians" if olympian else "From the Underworld"].append(
            item(cells[0], "From " + giver.group(1) if giver else ""))

    companions = [item(plain(row[0]).replace("Companion ", ""), "From " + plain(row[1]))
                  for row in tables(page_text(wiki, "Companions"))[0]]

    save("hades.json", {
        "game": "Hades",
        "source": "https://hades.fandom.com",
        "lists": [
            {"id": "weapons", "name": "Infernal Arms", "about": "Unlock each weapon with Chthonic Keys", "achievement": "Arms Collector",
             "groups": [{"name": "Weapons", "items": weapons}]},
            {"id": "aspects", "name": "Weapon Aspects", "about": "Unlock every aspect with Titan Blood, hidden ones too",
             "achievement": "Infernal Arms", "groups": aspects},
            {"id": "keepsakes", "name": "Keepsakes", "about": "Get each one by gifting Nectar", "achievement": "Something From Everyone",
             "groups": [{"name": name, "items": items} for name, items in keepsakes.items()]},
            {"id": "companions", "name": "Companions", "about": "Get each one by gifting Ambrosia", "achievement": "Complete Set",
             "groups": [{"name": "Chthonic Companions", "items": companions}]},
        ],
    })


# Palworld: the Paldeck in its own order (variants like Chillet Ignis, No. 103B, sit after their base Pal), in groups of 50
def palworld():
    wiki = "palworld.wiki.gg"
    pals = []
    for name, text in page_texts(wiki, category(wiki, "Pals")).items():
        number = re.fullmatch(r"(\d+)(B?)", infobox_field(text, "no"))
        if "{{Pal\n" in text and number:
            elements = [infobox_field(text, key) for key in ("ele1", "ele2")]
            pals.append((int(number.group(1)), number.group(2), name, " · ".join(filter(None, elements))))

    groups = {}
    for number, variant, name, elements in sorted(pals):
        start = (number - 1) // 50 * 50 + 1
        groups.setdefault(f"No. {start}–{start + 49}", []).append(
            {"id": f"{number}{variant}", "name": name, "note": " · ".join(filter(None, [f"No. {number}{variant}", elements]))})

    save("palworld.json", {
        "game": "Palworld",
        "source": "https://palworld.wiki.gg/wiki/Palpedia",
        "lists": [
            {"id": "paldeck", "name": "Paldeck", "about": "Catch one of each Pal",
             "groups": [{"name": name, "items": items} for name, items in groups.items()]},
        ],
    })


# Disney Dreamlight Valley: the game's Collection menu (characters by island, critters, fish, foraging, ingredients,
# meals, gems and crafting), leaving out furniture and clothing, which run to thousands of items
def dreamlight_valley():
    wiki = "disneydreamlightvalley.fandom.com"

    # Each {| table |} on a page, named by the heading above it: [("Appetizers", rows), ("Entrees", rows), ...]
    def headed_tables(title):
        text = page_text(wiki, title)
        found, heading = [], title
        for part in re.split(r"(\n={2,4}[^=\n]+={2,4}[^\n]*)", text):
            if re.match(r"\n={2,4}", part):
                heading = plain(part.strip("\n= "))
            else:
                found += [(heading, rows) for rows in tables(part)]
        return found

    def data_rows(rows):
        return [[plain(cell) for cell in row] for row in rows if len(row) >= 2 and plain(row[0]) not in ("", "Name", "Item", "Fish")]

    def grouped_from(title, note_of, skip=()):
        groups = []
        for heading, rows in headed_tables(title):
            if heading in skip:
                continue
            items = [item(cells[0], note_of(cells)) for cells in data_rows(rows)]
            groups.append({"name": heading.replace(" Collection", ""), "items": items})
        return [group for group in groups if group["items"]]

    def cells_note(*indexes):
        return lambda cells: " · ".join(cells[index] for index in indexes if index < len(cells) and cells[index]
                                        and not cells[index].lower().startswith(("starcoin", "energy", "there are no")))

    characters = {}
    for island in ["Dreamlight Valley", "Eternity Isle", "Storybook Vale", "Wishblossom Mountains", "Honeyglow Woods", "Keepsake Sea"]:
        film = ""
        for line in page_text(wiki, "Characters/" + island).split("\n"):
            if line.startswith("==="):
                film = plain(line.strip("= "))
            elif line.startswith("File:") and "|link=" in line:
                caption = line.split("|", 2)[-1]
                name = plain(re.search(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", caption).group(1))
                characters.setdefault(island, []).append(item(name, film + (" · Realm" if "Realm Icon" in caption else "")))

    critters = []
    for species in ["Crocodiles", "Foxes", "Rabbits", "Raccoons", "Ravens", "SeaTurtles", "Squirrels", "Sunbirds",
                    "BabyDragons", "Owls", "Pegasi", "Capybaras", "Cobras", "Monkeys"]:
        days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        items = []
        for row in tables("{|\n" + page_text(wiki, "Template:CrittersList" + species) + "\n|}")[0]:
            cells = [plain(cell) for cell in row]
            if len(cells) >= 9 and cells[0]:
                seen = [day for day, cell in zip(days, cells[2:9]) if cell]
                items.append(item(cells[0], " · ".join(filter(None, [cells[1], ", ".join(seen) if len(seen) < 7 else "Every day"]))))
        critters.append({"name": re.sub(r"(?<=[a-z])(?=[A-Z])", " ", species), "items": items})

    # The expansions: each island's page names the paid expansion that opens it ("version=''[[A Rift in Time]]''")
    islands = ["Eternity Isle", "Storybook Vale", "Wishblossom Mountains", "Honeyglow Woods", "Keepsake Sea"]
    island_pages = page_texts(wiki, islands)
    expansion_of = {island: plain(re.search(r"version=''(.*?)''", island_pages[island]).group(1)) for island in islands}

    # What each island adds to a list, from the wiki's per-island pages (Fish/Eternity Isle, ...) and the galleries on the
    # island's own page (Honeyglow Woods lists its meals there). Base-game items are read too, so an item found in both stays
    # in the base game
    def names_on(text):
        names = [cells[0] for rows in tables(text) for cells in data_rows(rows)]
        names += re.findall(r"\{\{il\|([^|}]+)", text) + re.findall(r"\|link=([^|\n]+)\|", text)
        return {slug(name): name.strip() for name in names}

    pages_for = {"critters": "Critters", "fish": "Fish", "foraging": "Foraging", "ingredients": "Ingredients",
                 "meals": "Meals", "gems": "Gems"}
    by_island = page_texts(wiki, [kind + "/" + island for kind in pages_for.values() for island in ["Dreamlight Valley", *islands]])
    added_by = {}
    for list_id, kind in pages_for.items():
        added_by[list_id] = {island: names_on(by_island.get(kind + "/" + island, "")) for island in ["Dreamlight Valley", *islands]}
        for island in islands:
            for section in re.split(r"\n===", island_pages[island]):
                if re.match(r"\s*\[\[" + kind + "/", section):
                    added_by[list_id][island].update(names_on(section))

    def tag_expansions(list_id, groups):
        found = added_by[list_id]
        # The main pages lag behind the newest expansions: what only an island's page lists joins as that island's group.
        # Critters are left out, since their island pages also name foods and species
        listed = {entry["id"] for group in groups for entry in group["items"]}
        for island in islands if list_id != "critters" else []:
            missing = sorted(set(found[island]) - listed - set(found["Dreamlight Valley"]))
            if missing:
                groups.append({"name": island, "items": [item(found[island][key]) for key in missing]})
                listed |= set(missing)
        for group in groups:
            for entry in group["items"]:
                expansions = [expansion_of[island] for island in islands if entry["id"] in found[island]]
                if expansions and entry["id"] not in found["Dreamlight Valley"]:
                    entry["maps"] = expansions
        return groups

    gems = []
    for cells in data_rows(tables(page_text(wiki, "Gems"))[0]):
        gems.append(item(cells[0], "" if cells[0].startswith("Shiny") else cells_note(1)(cells)))

    save("disney-dreamlight-valley.json", {
        "game": "Disney Dreamlight Valley",
        "source": "https://disneydreamlightvalley.fandom.com/wiki/Collection",
        # Players pick the expansions they own; an item or island with "maps" shows once its expansion is picked
        "maps": {
            "base": "Dreamlight Valley",
            "choices": [{"name": name} for name in ["Dreamlight Valley", *dict.fromkeys(expansion_of.values())]],
            "showing": "Showing what's in",
            "hint": "Own an expansion? Add it and its characters, critters, fish and recipes join the lists.",
            "button": "Choose DLC",
        },
        "lists": [
            {"id": "characters", "name": "Characters", "about": "Bring every character to the Valley",
             "groups": [{"name": island, "items": items, **({"maps": [expansion_of[island]]} if island in expansion_of else {})}
                        for island, items in characters.items()]},
            {"id": "critters", "name": "Critters", "about": "Befriend every critter, in every colour", "groups": tag_expansions("critters", critters)},
            {"id": "fish", "name": "Fish", "about": "Catch one of each",
             "groups": tag_expansions("fish", grouped_from("Fish", cells_note(1, 2)))},
            {"id": "foraging", "name": "Foraging", "about": "Gather one of each",
             "groups": tag_expansions("foraging", grouped_from("Foraging (collection)", cells_note(1, 2)))},
            {"id": "ingredients", "name": "Ingredients", "about": "Grow, forage or buy one of each",
             "groups": tag_expansions("ingredients", grouped_from("Ingredients", cells_note(1)))},
            {"id": "meals", "name": "Meals", "about": "Cook every recipe",
             "groups": tag_expansions("meals", grouped_from("Meals", lambda cells: ", ".join(cell for cell in cells[1:6] if cell and cell != "IDe")))},
            {"id": "gems", "name": "Gems", "about": "Mine every gem, and its Shiny version",
             "groups": tag_expansions("gems", [{"name": "Gems", "items": gems}])},
            {"id": "crafting", "name": "Crafting", "about": "Craft one of each", "groups": grouped_from("Crafting (collection)", cells_note(1), skip=("Furniture Collection",))},
        ],
    })


# A wiki's Cargo table (Nookipedia keeps its lists in them), as a list of rows of named fields
def cargo(wiki, table, fields, **extra):
    rows = ask(wiki, action="cargoquery", tables=table, fields=fields, limit=500, **extra)["cargoquery"]
    return [row["title"] for row in rows]


# Wikitext with its templates and list queries run, for pages whose tables are filled in by the wiki itself. Sent as a
# POST, since the page text is too long for an address
def expanded(wiki, text, title):
    body = urllib.parse.urlencode({"action": "expandtemplates", "text": text, "title": title, "prop": "wikitext",
                                   "format": "json", "formatversion": "2"}).encode()
    request = urllib.request.Request(f"https://{wiki}/api.php", data=body, headers={"User-Agent": "Playdex collections builder"})
    with urllib.request.urlopen(request, timeout=60) as response:
        time.sleep(0.5)
        return json.load(response)["expandtemplates"]["wikitext"]


# Animal Crossing: New Horizons: the museum's five halls (fish, bugs, sea creatures, fossils, art), from Nookipedia's
# tables. Each one tracks caught or found as well as donated, like the Critterpedia does
def animal_crossing():
    wiki = "nookipedia.com/w"
    capital = lambda name: name[:1].upper() + name[1:]

    def critters(table, fields, note_of):
        rows = sorted(cargo(wiki, table, fields, group_by="name"), key=lambda row: int(row["number"]))
        return [item(capital(row["name"]), note_of(row)) for row in rows]

    fish = critters("nh_fish", "number,name,location,shadow_size",
                    lambda row: f"{row['location']} · {row['shadow size']} shadow")
    bugs = critters("nh_bug", "number,name,location,weather",
                    lambda row: " · ".join(filter(None, [row["location"], row["weather"]])))
    sea = critters("nh_sea_creature", "number,name,shadow_size,shadow_movement",
                   lambda row: f"{row['shadow size']} shadow · {row['shadow movement']}")

    fossils = {"Standalone fossils": [], "Fossil sets": []}
    for row in sorted(cargo(wiki, "nh_fossil", "name,fossil_group", group_by="name"), key=lambda row: row["name"]):
        group = "Fossil sets" if row["fossil group"] else "Standalone fossils"
        fossils[group].append(item(capital(row["name"]), row["fossil group"]))

    art = {}
    for row in sorted(cargo(wiki, "nh_art", "name,art_name,author,art_type,has_fake", group_by="name"), key=lambda row: row["name"]):
        kind = capital(row["art type"] or "Art") + "s"
        note = " · ".join(filter(None, [row["art name"], row["author"], "has a forgery" if row["has fake"] == "1" else ""]))
        art.setdefault(kind, []).append(item(capital(row["name"]), note))

    save("animal-crossing-new-horizons.json", {
        "game": "Animal Crossing: New Horizons",
        "source": "https://nookipedia.com/wiki/Museum",
        "lists": [
            {"id": "fish", "name": "Fish", "about": "Catch and donate every fish", "found": True, "foundLabel": "Caught",
             "groups": [{"name": "Fish", "items": fish}]},
            {"id": "bugs", "name": "Bugs", "about": "Catch and donate every bug", "found": True, "foundLabel": "Caught",
             "groups": [{"name": "Bugs", "items": bugs}]},
            {"id": "sea-creatures", "name": "Sea creatures", "about": "Dive for and donate every sea creature", "found": True,
             "foundLabel": "Caught", "groups": [{"name": "Sea creatures", "items": sea}]},
            {"id": "fossils", "name": "Fossils", "about": "Dig up, assess and donate every fossil", "found": True,
             "groups": [{"name": name, "items": items} for name, items in fossils.items()]},
            {"id": "art", "name": "Art", "about": "Buy every genuine piece from Redd and donate it", "found": True,
             "groups": [{"name": name, "items": items} for name, items in art.items()]},
        ],
    })


# Fields of Mistria: the museum's four wings, each made of sets (mostly 5 items), shown as cards like Stardew's bundles.
# The archaeology sets are filled in by a template on the wiki, so they're read expanded
def fields_of_mistria():
    wiki = "fieldsofmistria.wiki.gg"

    def wing_sets(text):
        sets = []
        for heading, body in re.findall(r"\n===\s*([^=\n]+?)\s*===\s*\n(.*?)(?=\n==|\Z)", text, flags=re.S):
            names = []
            for row in re.split(r"\n\|-", body)[1:]:
                link = re.search(r"\n?\|\|?\s*\[\[([^\]|:]+)(?:\|([^\]]*))?\]\]", row)
                if link:
                    names.append((link.group(2) or link.group(1)).strip())
            if names:
                set_name = re.sub(r"\s+Set$", "", plain(heading))
                sets.append({"name": set_name, "needed": len(names), "items": [item(name) for name in names]})
        return sets

    archaeology = page_text(wiki, "Archaeology Wing")
    archaeology = expanded(wiki, archaeology, "Archaeology Wing")
    wings = [("archaeology", "Archaeology", archaeology)] + [
        (wing.lower(), wing, page_text(wiki, wing + " Wing")) for wing in ["Flora", "Insects", "Fish"]]

    save("fields-of-mistria.json", {
        "game": "Fields of Mistria",
        "source": "https://fieldsofmistria.wiki.gg/wiki/Museum",
        "lists": [{"id": list_id, "name": name + " Wing", "about": "Donate every set to the museum", "kind": "bundles",
                   "groupWord": "sets", "achievement": "Celebrated Curator", "groups": wing_sets(text)} for list_id, name, text in wings],
    })


# Slime Rancher (the first game): the Slimepedia's slimes, food and Slime Science resources. Pro Style is for
# completing the Slimepedia, so it finishes each of these
def slime_rancher():
    wiki = "slimerancher.fandom.com"

    def headed_names(text):
        groups = []
        for heading, body in re.findall(r"\n===\s*'*([^=\n']+?)'*\s*===\s*\n(.*?)(?=\n==|\Z)", text, flags=re.S):
            names = [found.group(2) or found.group(1) for found in re.finditer(r"\|\s*\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$", body, flags=re.M)]
            if names:
                groups.append({"name": heading, "items": [item(name) for name in names]})
        return groups

    slimepedia = page_text(wiki, "Slimepedia")
    slimes_part = re.search(r"\n==Slimes==(.*?)\n==[^=]", slimepedia, flags=re.S).group(1)
    slimes = [item(page.group(2) or page.group(1)) for page in re.finditer(r"'''\[\[([^\]|]+)(?:\|([^\]]*))?\]\]'''", slimes_part)]
    first_game = lambda text: re.search(r"\n==\s*Slime Rancher\s*==(.*?)(?:\n==\s*Slime Rancher 2\s*==|\Z)", text, flags=re.S).group(1)
    # The food page also lists the Slimeulation's charges and odds and ends (water, ash), which the Slimepedia doesn't
    # count as food. Chickadoos are "Future Meat" there
    food = [{**group, "name": "Chickadoos" if group["name"] == "Future Meat" else group["name"]}
            for group in headed_names(first_game(page_text(wiki, "Food"))) if group["name"] in ("Veggie", "Fruit", "Meat", "Future Meat")]
    resources_page = page_text(wiki, "Slime Science Resources")
    resources = headed_names(re.search(r"\n==Resources==(.*?)(?:\n==[^=]|\Z)", resources_page, flags=re.S).group(1))

    save("slime-rancher.json", {
        "game": "Slime Rancher",
        "source": "https://slimerancher.fandom.com/wiki/Slimepedia",
        "lists": [
            {"id": "slimes", "name": "Slimes", "about": "Discover every Slimepedia slime", "achievement": "Pro Style",
             "groups": [{"name": "Slimes", "items": slimes}]},
            {"id": "food", "name": "Food", "about": "Vac one of each food", "achievement": "Pro Style", "groups": food},
            {"id": "resources", "name": "Resources", "about": "Collect every Slime Science resource", "achievement": "Pro Style",
             "groups": resources},
        ],
    })


# Subnautica (the first game): the PDA databank's lifeforms, blueprints and data downloads, with how each entry
# unlocks. Entries only reachable with console commands are left out
def subnautica():
    wiki = "subnautica.fandom.com"
    text = page_text(wiki, "Databank (Subnautica)")
    wanted = {"Indigenous Lifeforms": "lifeforms", "Blueprints": "blueprints", "Data Downloads": "data"}
    found, top, middle, sub = {}, None, None, None
    for entry in re.split(r"\n(?=={2,4}[^=])|\{\{Databank", text):
        heading = re.match(r"(={2,4})\s*(.*?)\s*\1", entry)
        if heading:
            level = len(heading.group(1))
            if level == 2:
                top, middle, sub = heading.group(2), None, None
            elif level == 3:
                middle = sub = heading.group(2)
            else:
                # Flora's Land and Sea say which flora they are
                sub = (middle + ": " + heading.group(2)) if middle == "Flora" else heading.group(2)
            continue
        name = re.search(r"\|\s*name\s*=\s*(.*)", entry)
        if top in wanted and name:
            source = re.search(r"\|\s*source\s*=\s*(.*)", entry)
            note = plain(source.group(1)) if source else ""
            entry_name = plain(name.group(1))
            if note == "Scan " + entry_name:
                note = ""
            found.setdefault(top, {}).setdefault(sub or top, []).append(item(entry_name, note[:90]))

    about = {"lifeforms": "Scan every creature and plant", "blueprints": "Unlock every blueprint", "data": "Find every log and data download"}
    names = {"lifeforms": "Lifeforms", "blueprints": "Blueprints", "data": "Data downloads"}
    save("subnautica.json", {
        "game": "Subnautica",
        "source": "https://subnautica.fandom.com/wiki/Databank_(Subnautica)",
        "lists": [{"id": list_id, "name": names[list_id], "about": about[list_id],
                   "groups": [{"name": name, "items": items} for name, items in found[top].items()]}
                  for top, list_id in wanted.items()],
    })


# Dave the Diver: the fish, by the zone they're caught in, from the wiki's Fish page (its tables are built by a list
# query, so the page is read expanded)
def dave_the_diver():
    wiki = "dave-the-diver.fandom.com"
    text = page_text(wiki, "Fish").split("==Fish farm columns==")[0]
    text = expanded(wiki, text, "Fish")
    zones = []
    for heading, body in re.findall(r"\n==([^=\n]+)==\s*\n(.*?)(?=\n==[^=]|\Z)", text, flags=re.S):
        names = re.findall(r'text-align:left"; \| \[\[[^\]|]+\|([^\]]+)\]\]', body)
        if names:
            zones.append({"name": plain(heading).strip(), "items": [item(name.strip()) for name in names]})

    save("dave-the-diver.json", {
        "game": "Dave the Diver",
        "source": "https://dave-the-diver.fandom.com/wiki/Fish",
        "lists": [{"id": "fish", "name": "Fish", "about": "Catch one of each", "groups": zones}],
    })


# Stardew Valley: the lists its game files don't hold, added to the stardew-valley.json that stardew-collections.py builds.
# Golden Walnuts: one tick per find, each worth 1 to 5 walnuts (130 in all), grouped by area of Ginger Island. Secret
# Notes and the island's Journal Scraps: one tick each. Only the walnut finds' instructions are kept, not the notes' text
# The wiki's instructions sometimes point at its own photos, which Playdex doesn't show
def wiki_picture_words(text):
    text = re.sub(r"\s*Image shows[^.]*\.", "", text)
    return text.replace(" as depicted in the image", "")


def stardew():
    wiki = "stardewvalleywiki.com/mediawiki"
    walnuts = []
    for table in tables(page_text(wiki, "Golden Walnut")):
        # An area's table starts with its name (Island East), then the Quantity / Type / How to Find header
        if len(table) < 3 or plain(table[1][0]) != "Quantity":
            continue
        name = plain(table[0][0].replace("&nbsp;", "")).replace(" (All)", "")
        finds = []
        for row in table[2:]:
            if len(row) < 3 or not plain(row[0]).isdigit():
                continue
            count, kind = int(plain(row[0])), plain(row[1])
            finds.append({"id": slug(name + " " + str(len(finds) + 1)), "name": kind + (f" · {count} walnuts" if count > 1 else ""),
                          "note": wiki_picture_words(plain(row[2])), "points": count})
        walnuts.append({"name": "Anywhere on the island" if name == "General" else name, "items": finds})
    total = sum(find["points"] for group in walnuts for find in group["items"])
    if total != 130:
        print("Golden Walnut: the tables add up to", total, "walnuts, not 130")

    def numbered(title, word):
        return [item(f"{word} #{number}") for number in sorted(int(found) for found in re.findall(r"^===" + word + r" #(\d+)===", page_text(wiki, title), flags=re.M))]

    path = folder / "stardew-valley.json"
    catalog = json.loads(path.read_text())
    catalog["lists"] = [collection for collection in catalog["lists"] if collection["id"] not in ("walnuts", "secret-notes")]
    catalog["lists"] += [
        {"id": "walnuts", "name": "Golden Walnuts", "about": "Find every Golden Walnut on Ginger Island", "pointsWord": "walnuts",
         "pictures": False, "source": "https://stardewvalleywiki.com/Golden_Walnut", "groups": walnuts},
        {"id": "secret-notes", "name": "Secret Notes", "about": "Read every Secret Note and Journal Scrap", "pictures": False,
         "source": "https://stardewvalleywiki.com/Secret_Notes",
         "groups": [{"name": "Secret Notes", "items": numbered("Secret Notes", "Secret Note")},
                    {"name": "Journal Scraps (Ginger Island)", "items": numbered("Journal Scraps", "Journal Scrap")}]},
    ]
    save("stardew-valley.json", catalog)


# Planet Zoo and Planet Zoo 2: every animal, from its page's infobox (one page can hold both games' infoboxes). Animals
# from a DLC pack say so ("maps"), and the player picks the packs they own, like ARK's maps. Grouped by how they're kept
# (habitat, exhibit, aquarium), with where they're from in the note
def planet_zoo():
    wiki = "planetzoo.fandom.com"

    def continent(text):
        first = re.split(r",|/| and |\(", text.replace("now distributed worldwide", ""))[0].strip()
        return {"North": "North America", "Central": "Central America", "South": "South America"}.get(first, first)

    def build(file_name, game, category_name, infobox, edition_field, base, packs_named):
        names = [name for name in category(wiki, category_name) if not name.endswith("Animals")]
        texts = page_texts(wiki, names)
        groups, packs = {}, []
        for name in sorted(names):
            found = re.search(infobox, texts[name])
            if not found:
                print(game, "-", name, "has no infobox")
                continue
            box = texts[name][found.start():]
            edition = infobox_field(box, edition_field).split("/")[0].strip()
            pack = packs_named.get(edition, edition) if edition and edition != "Standard" else None
            if game == "Planet Zoo":
                kind = "Exhibit animals" if infobox_field(box, "exhibit") else "Habitat animals"
            else:
                # "Habitat - Terrestrial", "Habitat - Flying", "Aquarium / Exhibit", "Exhibit"
                kind = infobox_field(box, "interactivity").split("/")[0].strip()
                kind = "Flying animals" if "Flying" in kind else "Habitat animals" if kind.startswith("Habitat") or not kind else kind + " animals"
            note = " · ".join(part for part in [continent(infobox_field(box, "continent")), pack] if part)
            entry = item(re.sub(r"\s*\(Planet Zoo 2\)$", "", name), note)
            if pack:
                entry["maps"] = [pack]
                packs.append(pack) if pack not in packs else None
            groups.setdefault(kind, []).append(entry)
        order = ["Habitat animals", "Flying animals", "Aquarium animals", "Exhibit animals"]
        save(file_name, {
            "game": game,
            "source": f"https://{wiki}/wiki/" + ("List_of_Animals" if game == "Planet Zoo" else "List_of_Animals_in_Planet_Zoo_2"),
            "maps": {"base": base, "choices": [{"name": base}] + [{"name": pack} for pack in sorted(packs)],
                     "showing": "Showing animals from", "button": "Choose DLC",
                     "hint": "Own an animal pack? Add it and its animals join the list."},
            "lists": [{"id": "animals", "name": "Animals", "about": "Adopt one of every species",
                       "groups": [{"name": kind, "items": groups[kind]} for kind in sorted(groups, key=lambda kind: (order.index(kind) if kind in order else 9, kind))]}],
        })

    build("planet-zoo.json", "Planet Zoo", "Animals", r"\{\{Infobox[ _]Animal(?![ _]2)", "edition", "Planet Zoo",
          {"Deluxe Upgrade": "Deluxe Edition"})
    build("planet-zoo-2.json", "Planet Zoo 2", "Planet Zoo 2 Animals", r"\{\{Infobox[ _]Animal[ _]2", "edition2", "Planet Zoo 2",
          {"Deluxe": "Deluxe Upgrade Pack"})


# Dinkum: the Pedia's fish, bugs and critters, each with where, when and how rare, donated to the museum
def dinkum():
    wiki = "dinkum.fandom.com"

    def critters(title):
        rows = next(table for table in tables(page_text(wiki, title)) if len(table) > 10)
        groups = {}
        for row in rows[1:]:
            name = re.search(r"\{\{Link\|([^|}]+)", row[0])
            if not name or len(row) < 5:
                continue
            cells = [plain(re.sub(r"<!--.*?-->", "", cell).replace("<br>", ", ")) for cell in row[1:5]]
            biome, time, season, rarity = cells
            note = " · ".join(part for part in [biome, "" if time == "All" else time, "" if season == "All" else season] if part)
            groups.setdefault(rarity or "Other", []).append(item(name.group(1).strip(), note))
        order = ["Common", "Uncommon", "Rare", "Very Rare", "Super Rare"]
        return [{"name": rarity, "items": groups[rarity]} for rarity in sorted(groups, key=lambda rarity: order.index(rarity) if rarity in order else 9)]

    lists = []
    for list_id, title, about, label in [("fish", "Fish", "Catch and donate every fish", "Caught"),
                                         ("bugs", "Bugs", "Catch and donate every bug", "Caught"),
                                         ("critters", "Critters", "Catch and donate every critter", "Caught")]:
        lists.append({"id": list_id, "name": title, "about": about, "achievement": "Pedia Completer", "found": True,
                      "foundLabel": label, "groups": critters(title)})
    save("dinkum.json", {"game": "Dinkum", "source": "https://dinkum.fandom.com/wiki/Museum", "lists": lists})


# DREDGE: every fish and aberration in the encyclopedia's order, by zone. The Pale Reach's fish (found there) and The
# Iron Rig's (the advanced "Coastal^" types) are DLC the player picks. Each game's six "catch them all" achievements
# finish one list each
def dredge():
    wiki = "dredge.wiki.gg"
    names = [name for name in category(wiki, "Fish") if name not in ("Aberrations", "Crabs", "Deep Form", "Exotic Fish", "Fish")]
    texts = page_texts(wiki, names)
    exotic = set(category(wiki, "Exotic Fish"))
    found = []
    for name in names:
        text = texts[name]
        if "{{Infobox Fish" not in text:
            continue
        box = text[text.index("{{Infobox Fish"):]
        kind, zone = infobox_field(box, "type"), infobox_field(box, "location")
        # The Iron Rig also brought aberrations of the four exotic fish (Archon's Burden for the Oarfish, ...)
        aberration_of = infobox_field(box, "aberration of")
        dlc = ("The Pale Reach" if zone == "The Pale Reach"
               else "The Iron Rig" if kind.endswith("^") or aberration_of in exotic else None)
        number = infobox_field(box, "number")
        found.append((int(number) if number.isdigit() else 999, name, kind.rstrip("^"), zone, infobox_field(box, "time"),
                      dlc, bool(aberration_of)))
    found.sort()
    lists = []
    for dlc, prefix in [(None, ""), ("The Pale Reach", "Pale Reach "), ("The Iron Rig", "Iron Rig ")]:
        for aberration, word in [(False, "fish"), (True, "aberrations")]:
            zones = {}
            for _, name, kind, zone, time, fish_dlc, is_aberration in found:
                if fish_dlc == dlc and is_aberration == aberration:
                    note = " · ".join(part for part in [kind if kind != "None" else "", time] if part)
                    zones.setdefault(zone, []).append(item(name, note))
            achievement = {(None, False): "Master Angler", (None, True): "Aberration Attractor",
                           ("The Pale Reach", False): "Polar Angler", ("The Pale Reach", True): "Cold Corruptions",
                           ("The Iron Rig", False): "Ancient Angler", ("The Iron Rig", True): "Primordial Deviations"}[(dlc, aberration)]
            groups = [{"name": zone, "items": items, **({"maps": [dlc]} if dlc else {})} for zone, items in zones.items()]
            lists.append({"id": slug(prefix + word), "name": (prefix + word).capitalize() if not prefix else prefix + word,
                          "about": "Catch every " + ("aberration" if aberration else "fish") + (" in " + dlc if dlc else ""),
                          "achievement": achievement, "groups": groups})
    counts = {dlc: sum(1 for entry in found if entry[5] == dlc) for dlc in (None, "The Pale Reach", "The Iron Rig")}
    print("DREDGE fish by DLC:", counts, "(the wiki says 151, 23 and 50)")
    save("dredge.json", {
        "game": "DREDGE",
        "source": "https://dredge.wiki.gg/wiki/Fish",
        "maps": {"base": "DREDGE", "choices": [{"name": "DREDGE"}, {"name": "The Pale Reach"}, {"name": "The Iron Rig"}],
                 "showing": "Showing fish from", "button": "Choose DLC",
                 "hint": "Own The Pale Reach or The Iron Rig? Add it and its fish and aberrations get their own lists."},
        "lists": lists,
    })


# Terraria: the Bestiary's entries in its own order, grouped by where they're found (the first biome or event it
# lists), with their stars and whether they're rare. Book Worm is for cataloguing every one
def terraria():
    wiki = "terraria.wiki.gg"
    text = page_text(wiki, "Bestiary/List")

    def words(key):
        word = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", key.split(".")[-1]).replace("Day Time", "Day").replace("Night Time", "Night")
        return word.replace("The ", "", 1) if word.startswith("The ") and key.startswith("Bestiary_Times") else word

    # Variants share a name ("Zombie") and say which they are in a note, {{note|{{l10n|bl|female}}|paren=y}}, whose
    # word comes from the page's own English list (female = Female)
    english = text.split("{{l10n/register|bl|en", 1)[1].split("}}", 1)[0]
    variant_words = dict(re.findall(r"(\w+)\s*=\s*([^|\n<]+?)\s*(?=\||\n|<)", english))
    groups = {}
    for row in re.split(r"\n\|-", text):
        name = re.search(r"\[\[\{\{tr\|([^|}]+)", row)
        cells = [line[1:].strip() for line in row.strip("\n").split("\n") if line.startswith("|")]
        if not name or len(cells) < 4:
            continue
        variant = re.search(r"\{\{note\|\{\{l10n\|bl\|(\w+)\}\}", cells[1])
        full_name = name.group(1).strip() + (f" ({variant_words.get(variant.group(1), variant.group(1))})" if variant else "")
        tags = re.findall(r"\{\{gameText\|(Bestiary_(?:Biomes|Events|Invasions|Times)\.[^}]+|BestiaryInfo\.IsRare)\}\}", cells[3])
        places = [words(tag) for tag in tags if tag.startswith(("Bestiary_Biomes", "Bestiary_Events", "Bestiary_Invasions"))]
        stars = cells[2] if cells[2].isdigit() else ""
        note = " · ".join(part for part in [("★" * int(stars)) if stars else "", "Rare" if "BestiaryInfo.IsRare" in tags else "",
                                            ", ".join(places[1:3])] if part)
        groups.setdefault(places[0] if places else "Town and other", []).append(item(full_name, note))
    save("terraria.json", {
        "game": "Terraria",
        "source": "https://terraria.wiki.gg/wiki/Bestiary",
        "lists": [{"id": "bestiary", "name": "Bestiary", "about": "Catalogue every creature", "achievement": "Book Worm",
                   "groups": [{"name": name, "items": items} for name, items in groups.items()]}],
    })


# Subnautica: Below Zero: the PDA databank's lifeforms, tech and logs, grouped by the databank's own headings.
# Entries the wiki lists as cut or unobtainable are left out
def below_zero():
    wiki = "subnautica.fandom.com"
    text = page_text(wiki, "Databank (Below Zero)")
    text = text.split("== Cut or Currently Unobtainable")[0]
    headings, found = {}, {}
    for line in text.split("\n"):
        heading = re.match(r"(={2,6})\s*(.*?)\s*\1\s*$", line)
        if heading:
            level = len(heading.group(1))
            headings = {depth: name for depth, name in headings.items() if depth < level}
            headings[level] = heading.group(2)
            continue
        entry = re.match(r"\{\{Databank2 \(BZ\)\|([^}]+)\}\}", line.strip())
        if not entry:
            continue
        path = [headings[depth] for depth in sorted(headings)]
        if "Indigenous Lifeforms" in path:
            list_id = "lifeforms"
            rest = path[path.index("Indigenous Lifeforms") + 1:]
            # Fauna's Carnivores, Flora's Land: the deepest heading names the group, Frozen Creature stays a Leviathan
            group = ("Flora: " + rest[1]) if rest[:1] == ["Flora"] and len(rest) > 1 else (rest[1] if len(rest) > 1 else rest[0] if rest else "Other")
        elif path[:1] == ["Tech"]:
            list_id, group = "tech", path[1] if len(path) > 1 else "Tech"
        else:
            list_id, group = "logs", path[-1]
        found.setdefault(list_id, {}).setdefault(group, []).append(item(plain(entry.group(1))))
    names = {"lifeforms": ("Lifeforms", "Scan every creature and plant"), "tech": ("Tech", "Unlock every blueprint"),
             "logs": ("Logs and data", "Find every log, message and research entry")}
    save("subnautica-below-zero.json", {
        "game": "Subnautica: Below Zero",
        "source": "https://subnautica.fandom.com/wiki/Databank_(Below_Zero)",
        "lists": [{"id": list_id, "name": names[list_id][0], "about": names[list_id][1],
                   "groups": [{"name": name, "items": items} for name, items in found[list_id].items()]}
                  for list_id in ("lifeforms", "tech", "logs")],
    })


# Slime Rancher 2: the Slimepedia's slimes (from the Slimes page's table), food and resources. Rainbow Researcher is
# for completing the Slimepedia
def slime_rancher_2():
    wiki = "slimerancher.fandom.com"
    sr2 = " (Slime Rancher 2)"
    slimes_text = page_text(wiki, "Slimes" + sr2)
    # Each row of the table starts with the slime's link; the newer slimes' pages have no "(Slime Rancher 2)"
    table = slimes_text.split("== Special Slimes")[0]
    slimes = [item(found.group(2) or found.group(1))
              for found in re.finditer(r"^\|\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\s*$", table, flags=re.M)
              if not found.group(1).startswith("File:")]
    food_text = page_text(wiki, "Food")
    second = re.search(r"\n==\s*Slime Rancher 2\s*==(.*?)(?:\n==[^=]|\Z)", food_text, flags=re.S)
    food = []
    for heading, body in re.findall(r"\n===\s*'*([^=\n']+?)'*\s*===\s*\n(.*?)(?=\n===|\Z)", second.group(1) if second else "", flags=re.S):
        names = [found.group(2) or found.group(1) for found in re.finditer(r"\[\[([^\]|]+)(?:\|([^\]]*))?\]\]", body)
                 if not found.group(1).startswith(("File:", "Category:"))]
        names = [re.sub(r"\s*\(Slime Rancher 2\)$", "", name) for name in names]
        # "Other" is water and odds and ends the Slimepedia doesn't count as food. Future Meat is the Chickadoos
        if names and heading != "Other":
            food.append({"name": "Chickadoos" if heading == "Future Meat" else heading, "items": [item(name) for name in dict.fromkeys(names)]})
    resources_text = page_text(wiki, "Slime Science" + sr2 + "/Resources")
    # The resource list's rows: the name in bold, then where it's found
    resources = [item(found.group(2) or found.group(1), plain(found.group(3)))
                 for found in re.finditer(r"^\|'''\[\[([^\]|]+)(?:\|([^\]]+))?\]\]'*\s*\n\|([^\n]*)", resources_text, flags=re.M)]
    save("slime-rancher-2.json", {
        "game": "Slime Rancher 2",
        "source": "https://slimerancher.fandom.com/wiki/Slimes_(Slime_Rancher_2)",
        "lists": [
            {"id": "slimes", "name": "Slimes", "about": "Discover every Slimepedia slime", "achievement": "Rainbow Researcher",
             "groups": [{"name": "Slimes", "items": slimes}]},
            {"id": "food", "name": "Food", "about": "Vac one of each food", "achievement": "Rainbow Researcher", "groups": food},
            {"id": "resources", "name": "Resources", "about": "Collect every Slime Science resource", "achievement": "Rainbow Researcher",
             "groups": [{"name": "Resources", "items": resources}]},
        ],
    })


builders = {"portia": portia, "ark": ark, "hollow-knight": hollow_knight, "coral-island": coral_island, "hades": hades,
            "palworld": palworld, "dreamlight-valley": dreamlight_valley, "animal-crossing": animal_crossing,
            "fields-of-mistria": fields_of_mistria, "slime-rancher": slime_rancher, "subnautica": subnautica,
            "dave-the-diver": dave_the_diver, "stardew": stardew,
            "planet-zoo": planet_zoo, "dinkum": dinkum, "dredge": dredge, "terraria": terraria,
            "below-zero": below_zero, "slime-rancher-2": slime_rancher_2}
for name in sys.argv[1:] or builders:
    builders[name]()

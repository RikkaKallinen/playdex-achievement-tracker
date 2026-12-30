# Adds a small picture to each item in src/collections/*.json: the address of the item's icon on the game's wiki, which
# the browser loads from the wiki itself (nothing is downloaded into Playdex). Run it after stardew-collections.py or
# wiki-collections.py, which build the lists without pictures:
#   python3 -I scripts/collection-images.py [file names without .json]   (all of them when left out)
# For each item it tries the wiki's usual icon file names ("Bass icon.png", "Bass.png", ...), then the picture at the
# top of the item's own page. Items with neither keep showing as text, as before. A picture that several different items
# share (Hades' aspects all landing on one small icon) says nothing about any of them, so it's dropped, and a list where
# fewer than half the items found one stays all text, so it doesn't look patchy.

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

folder = Path(__file__).resolve().parent.parent / "src" / "collections"
size = 64

# Each game's wiki and the icon file names it uses, most likely first. {name} is the item's name as listed,
# {sentence} the same with only its first letter capitalised (Fields of Mistria's "Alligator gar.png"), {title} with
# every word capitalised (Nookipedia's "T. Rex Skull NH Icon.png") and {joined} without spaces (Dave the Diver's "Bluetang")
wikis = {
    "stardew-valley": ("stardewvalleywiki.com/mediawiki", ["{name}.png"]),
    "animal-crossing-new-horizons": ("nookipedia.com/w", ["{name} NH Icon.png", "{title} NH Icon.png", "{name} NH.png"]),
    "ark": ("ark.wiki.gg", ["{name}.png", "{name} icon.png"]),
    "coral-island": ("coralisland.fandom.com", ["{name}.png", "{name} icon.png"]),
    "dave-the-diver": ("dave-the-diver.fandom.com", ["{joined} Thumbnail.png", "{name} Thumbnail.png", "{name}.png"]),
    "disney-dreamlight-valley": ("disneydreamlightvalley.fandom.com", ["{name}.png"]),
    "fields-of-mistria": ("fieldsofmistria.wiki.gg", ["{sentence}.png", "{name}.png", "{sentence} icon.png"]),
    "hades": ("hades.fandom.com", ["{name}.png", "{name} icon.png"]),
    # The Hunter's Journal art is "B Crawlid.png"; the pictures at the top of its pages are often game screenshots
    "hollow-knight": ("hollowknight.fandom.com", ["B {name}.png", "{name}.png"], False),
    "my-time-at-portia": ("mytimeatportia.fandom.com", ["{name}.png"]),
    "palworld": ("palworld.wiki.gg", ["{name} icon.png", "{name}.png"]),
    "slime-rancher": ("slimerancher.fandom.com", ["{name}.png", "{name} SP.png"]),
    "subnautica": ("subnautica.fandom.com", ["{name}.png"]),
    "dinkum": ("dinkum.fandom.com", ["Inv {name}.png", "{name}.png"]),
    "dredge": ("dredge.wiki.gg", ["{name}.png"]),
    "terraria": ("terraria.wiki.gg", ["{name}.png", "{name}.gif"]),
    "subnautica-below-zero": ("subnautica.fandom.com", ["{name} (Below Zero).png", "{name}.png"]),
    "slime-rancher-2": ("slimerancher.fandom.com", ["{name} SR2.png", "{name}SR2.png", "Icon{joined}SR2.png", "{name}.png"]),
    "planet-zoo": ("planetzoo.fandom.com", ["{name}.png"]),
    "planet-zoo-2": ("planetzoo.fandom.com", ["PZ2{joined} Zoopedia.webp", "{name}.png"]),
    "grounded": ("grounded.wiki.gg", ["creaturecard {name}.png", "creaturecardgold {name}.png", "{name}.png"]),
    "spiritfarer": ("spiritfarer.fandom.com", ["{name}.png"]),
    "cult-of-the-lamb": ("cult-of-the-lamb.fandom.com", ["{name} form.png", "{name}.png"]),
    "graveyard-keeper": ("graveyardkeeper.fandom.com", ["{name} item.png", "{name}.png"]),
    "potion-permit": ("potion-permit.fandom.com", ["{name}.png"]),
    "oxygen-not-included": ("oxygennotincluded.wiki.gg", ["{name}.png"]),
}


def ask(wiki, **params):
    body = urllib.parse.urlencode({**params, "format": "json", "formatversion": "2"}).encode()
    request = urllib.request.Request(f"https://{wiki}/api.php", data=body, headers={"User-Agent": "Playdex collections builder"})
    with urllib.request.urlopen(request, timeout=60) as response:
        time.sleep(0.5)
        return json.load(response)


# Asks about up to 50 titles at a time and gives back {title asked for: the page or file the wiki found}
def lookup(wiki, titles, **params):
    found = {}
    for start in range(0, len(titles), 50):
        batch = titles[start:start + 50]
        answer = ask(wiki, action="query", titles="|".join(batch), redirects=1, **params)["query"]
        pages = {page["title"]: page for page in answer.get("pages", []) if not page.get("missing")}
        moves = {move["from"]: move["to"] for move in answer.get("normalized", []) + answer.get("redirects", [])}
        for title in batch:
            target = title
            while target in moves and target != moves[target]:
                target = moves[target]
            if target in pages:
                found[title] = pages[target]
    return found


# A file name can't hold some characters (#, <, [, |, ...), and "Ruby (Gem)" style names keep their words only
def file_names(name, patterns):
    clean = re.sub(r"[#<>\[\]|{}:/]", "", name).strip()
    words = {"name": clean, "sentence": clean[:1].upper() + clean[1:].lower(), "joined": clean.replace(" ", ""),
             "title": " ".join(word[:1].upper() + word[1:] for word in clean.split(" "))}
    return ["File:" + pattern.format(**words) for pattern in patterns]


def pictures(wiki, patterns, names, use_pages=True):
    picture = {}
    # The wiki's icon files, tried in order: each round only asks about the names still without one
    for index in range(len(patterns)):
        wanted = {file_names(name, patterns)[index]: name for name in names if name not in picture}
        for title, page in lookup(wiki, list(wanted), prop="imageinfo", iiprop="url", iiurlwidth=size).items():
            info = (page.get("imageinfo") or [{}])[0]
            if info.get("thumburl") or info.get("url"):
                picture[wanted[title]] = info.get("thumburl") or info["url"]
    # Then the picture at the top of the item's own page, on wikis that keep track of one. A page that lists several
    # things (a disambiguation page) has no single picture, so it's skipped
    left = [name for name in names if name not in picture] if use_pages else []
    try:
        pages = lookup(wiki, left, prop="pageimages|pageprops", piprop="thumbnail", pithumbsize=size, ppprop="disambiguation")
    except Exception as problem:
        print("  ", wiki, "has no page pictures:", problem)
        pages = {}
    for name, page in pages.items():
        if "thumbnail" in page and "disambiguation" not in page.get("pageprops", {}):
            picture[name] = page["thumbnail"]["source"]
    if pages:
        print("  ", sum(name in picture for name in pages), "pictures from the top of item pages:", ", ".join(sorted(name for name in pages if name in picture))[:300])
    return picture


def add_pictures(file_stem):
    wiki, patterns, *use_pages = wikis[file_stem]
    path = folder / (file_stem + ".json")
    catalog = json.loads(path.read_text())
    items = [entry for collection in catalog["lists"] for group in collection["groups"] for entry in group["items"]]
    picture = pictures(wiki, patterns, sorted({entry["name"] for entry in items}), *use_pages)
    shared = [address for address in set(picture.values()) if list(picture.values()).count(address) > 1]
    # A list can say it has no pictures (Stardew's walnut finds, named "Exploration" or "Puzzle", aren't things)
    for collection in catalog["lists"]:
        for entry in [entry for group in collection["groups"] for entry in group["items"]]:
            entry.pop("image", None)
            if collection.get("pictures", True) and entry["name"] in picture and picture[entry["name"]] not in shared:
                entry["image"] = picture[entry["name"]]
    for collection in catalog["lists"]:
        listed = [entry for group in collection["groups"] for entry in group["items"]]
        if sum("image" in entry for entry in listed) < len(listed) / 2:
            for entry in listed:
                entry.pop("image", None)
    path.write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n")
    for collection in catalog["lists"]:
        listed = [entry for group in collection["groups"] for entry in group["items"]]
        print(file_stem, "-", collection["name"], sum("image" in entry for entry in listed), "of", len(listed), "with pictures")


for stem in sys.argv[1:] or list(wikis):
    add_pictures(stem)

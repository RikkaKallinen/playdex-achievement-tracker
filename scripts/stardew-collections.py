# Builds src/collections/stardew-valley.json: Stardew Valley's in-game collections (items shipped, fish, artifacts,
# minerals, cooking, crafting) from the game's own 1.6 data files.
#
# The data files come unpacked from https://github.com/kronosta/stardew-data. Download these into one folder, named
# with the folder swapped for an underscore (Data/Objects.json -> Data_Objects.json):
#   Data/Objects.json, Data/Fish.json, Data/Crops.json, Data/FruitTrees.json, Data/CookingRecipes.json,
#   Data/CraftingRecipes.json, Data/BigCraftables.json, Data/Bundles.json, Strings/Objects.json, Strings/1_6_Strings.json,
#   Strings/BigCraftables.json
# then run: python3 scripts/stardew-collections.py <that folder>
# and then python3 -I scripts/collection-images.py stardew-valley to add the items' pictures
#
# Which items count for "Items shipped" follows the game's Object.isPotentialBasicShipped, as copied by stardew.app
# (scripts/helpers/utils.py, MIT licence)

import json
import re
import sys
from pathlib import Path

source = Path(sys.argv[1])
output = Path(__file__).resolve().parent.parent / "src" / "collections" / "stardew-valley.json"


def load(name):
    return json.loads((source / (name + ".json")).read_text())


objects = load("Data_Objects")
big_craftables = load("Data_BigCraftables")
strings = {
    "Objects": load("Strings_Objects"),
    "1_6_Strings": load("Strings_1_6_Strings"),
    "BigCraftables": load("Strings_BigCraftables"),
}


def text(value, fallback):
    match = re.match(r"\[LocalizedText Strings\\\\?([^:]+):([^\]]+)\]", value or "")
    if match:
        return strings.get(match.group(1), {}).get(match.group(2), fallback)
    return value or fallback


def object_name(item_id):
    item = objects[item_id]
    return text(item["DisplayName"], item["Name"])


# Names the game builds from a template, and eggs that share a name (white and brown)
renamed = {
    "176": "Egg (white)", "174": "Large Egg (white)", "180": "Egg (brown)", "182": "Large Egg (brown)",
    "DriedFruit": "Dried Fruit", "DriedMushrooms": "Dried Mushrooms", "SmokedFish": "Smoked Fish",
}


def item(item_id, note=""):
    return {"id": item_id, "name": renamed.get(item_id) or object_name(item_id), "note": note}


def clock(time):
    hour = time // 100 % 24
    return f"{hour % 12 or 12}{'am' if hour < 12 else 'pm'}"


def seasons_text(seasons):
    seasons = [season.capitalize() for season in seasons]
    return "Any season" if len(seasons) == 4 else ", ".join(seasons)


# Seasons each crop and fruit tree grows in, by the item it gives
grown_in = {}
for crop in load("Data_Crops").values():
    grown_in.setdefault(crop["HarvestItemId"], seasons_text(crop["Seasons"]))
for tree in load("Data_FruitTrees").values():
    for fruit in tree["Fruit"]:
        grown_in.setdefault(fruit["ItemId"].replace("(O)", ""), seasons_text(tree["Seasons"]) + " (fruit tree)")

# Items shipped
not_shipped_categories = {-999, -103, -102, -96, -74, -29, -24, -22, -21, -20, -19, -14, -12, -8, -7, -2, 0}
shipped_groups = [
    ("Vegetables", {-75}),
    ("Fruit", {-79}),
    ("Flowers", {-80}),
    ("Forage", {-81, -23}),
    ("Animal products", {-5, -6, -18, -17}),
    ("Artisan goods", {-26, -27}),
    ("Monster loot", {-28}),
    ("Resources", {-15, -16}),
]


def is_shipped(item_id, data):
    if item_id == "433":
        return True
    if data["Type"] in ("Arch", "Fish", "Minerals", "Cooking"):
        return False
    return data["Category"] not in not_shipped_categories and not data["ExcludeFromShippingCollection"]


shipped = {name: [] for name, _ in shipped_groups}
for item_id, data in objects.items():
    if not is_shipped(item_id, data):
        continue
    # Coffee Bean is a seed by category, but it's a crop you ship
    category = -75 if item_id == "433" else data["Category"]
    group = next(name for name, categories in shipped_groups if category in categories)
    shipped[group].append(item(item_id, grown_in.get(item_id, "")))

# Fish: rod fish with when they bite, crab pot catches with where to set the pot
legendary = {"159", "160", "163", "682", "775"}
fish_groups = {"Fishing rod": [], "Crab pot": [], "Legendary": []}
fish_data = load("Data_Fish")
for item_id, data in objects.items():
    if data["Type"] != "Fish" or data["ExcludeFromFishingCollection"]:
        continue
    parts = fish_data.get(item_id, "").split("/")
    if len(parts) > 1 and parts[1] == "trap":
        fish_groups["Crab pot"].append(item(item_id, "Crab pot, " + ("ocean" if parts[4] == "ocean" else "fresh water")))
        continue
    note = ""
    if len(parts) > 7:
        times = parts[5].split()
        hours = ", ".join(clock(int(times[i])) + "-" + clock(int(times[i + 1])) for i in range(0, len(times) - 1, 2))
        weather = {"sunny": "Sun", "rainy": "Rain", "both": ""}[parts[7]]
        any_time = parts[5] == "600 2600"
        note = " · ".join(filter(None, [seasons_text(parts[6].split()), weather, "" if any_time else hours]))
    fish_groups["Legendary" if item_id in legendary else "Fishing rod"].append(item(item_id, note))

# Museum
artifacts = [item(item_id) for item_id, data in objects.items() if data["Type"] == "Arch"]
minerals = [item(item_id) for item_id, data in objects.items() if data["Type"] == "Minerals"]
# Two dolls share a name in the game; their colour tells them apart
for artifact in artifacts:
    if artifact["id"] == "126":
        artifact["name"] = "Strange Doll (green)"
    if artifact["id"] == "127":
        artifact["name"] = "Strange Doll (yellow)"
gems = {"60", "62", "64", "66", "68", "70", "72", "74", "80", "82", "84", "86"}


def ingredients(recipe):
    pieces = recipe.split()
    any_of = {"-4": "Any fish", "-5": "Any egg", "-6": "Any milk", "-777": "Wild seeds"}
    names = []
    for i in range(0, len(pieces) - 1, 2):
        name = any_of.get(pieces[i]) or (object_name(pieces[i]) if pieces[i] in objects else pieces[i])
        names.append(name + (" ×" + pieces[i + 1] if pieces[i + 1] != "1" else ""))
    return ", ".join(names)


cooking = []
for recipe in load("Data_CookingRecipes").values():
    fields = recipe.split("/")
    cooking.append(item(fields[2].split()[0], ingredients(fields[0])))

crafting = []
for key, recipe in load("Data_CraftingRecipes").items():
    # Multiplayer only, and Craft Master doesn't count it
    if key == "Wedding Ring":
        continue
    fields = recipe.split("/")
    output_id = fields[2].split()[0]
    if fields[3] == "true" and output_id in big_craftables:
        name = text(big_craftables[output_id]["DisplayName"], key)
    elif output_id in objects:
        name = object_name(output_id)
    else:
        name = key
    crafting.append({"id": key, "name": name, "note": ingredients(fields[0])})


def group(name, items):
    return {"name": name, "items": items}


# Community Center bundles (the standard set, not the remixed one), grouped by room. Each bundle is a group; it's done
# once "needed" of its items are in (Crab Pot takes any 5 of its 10). Item ids are the bundle's key plus the slot, since
# a bundle can ask for the same thing twice (Construction: two lots of 99 Wood)
qualities = {"1": "Silver", "2": "Gold", "3": "Iridium"}
bundles = []
for key, bundle in load("Data_Bundles").items():
    fields = bundle.split("/")
    room = key.split("/")[0]
    pieces = fields[2].split()
    items = []
    for slot in range(0, len(pieces), 3):
        item_id, amount, quality = pieces[slot:slot + 3]
        if item_id == "-1":
            items.append({"id": key + ":" + str(slot // 3), "name": f"{int(amount):,}g", "note": ""})
            continue
        note = " · ".join(filter(None, ["×" + amount if amount != "1" else "", qualities.get(quality, "")]))
        items.append({"id": key + ":" + str(slot // 3), "name": renamed.get(item_id) or object_name(item_id), "note": note})
    bundles.append({
        "name": fields[6] + " Bundle",
        "section": room,
        "needed": int(fields[4]) if fields[4] else len(items),
        "items": items,
    })


# Each list names the achievement for finishing it: once Steam says it's earned, Playdex counts the whole list as done
catalog = {
    "game": "Stardew Valley",
    "version": "1.6",
    "lists": [
        {
            "id": "shipped",
            "achievement": "Full Shipment",
            "name": "Items shipped",
            "about": "Ship one of each",
            "groups": [group(name, items) for name, items in shipped.items() if items],
        },
        {
            "id": "bundles",
            "achievement": "Local Legend",
            "name": "Bundles",
            "about": "Fix up the Community Center (standard bundles, not remixed)",
            "kind": "bundles",
            "groups": bundles,
        },
        {
            "id": "fish",
            "achievement": "Master Angler",
            "name": "Fish",
            "about": "Catch one of each",
            "groups": [group(name, items) for name, items in fish_groups.items()],
        },
        {
            "id": "artifacts",
            "achievement": "A Complete Collection",
            "name": "Artifacts",
            "about": "Donate to the museum",
            "found": True,
            "groups": [group("Artifacts", artifacts)],
        },
        {
            "id": "minerals",
            "achievement": "A Complete Collection",
            "name": "Minerals",
            "about": "Donate to the museum",
            "found": True,
            "groups": [
                group("Gems", [mineral for mineral in minerals if mineral["id"] in gems]),
                group("Geode minerals", [mineral for mineral in minerals if mineral["id"] not in gems]),
            ],
        },
        {
            "id": "cooking",
            "achievement": "Gourmet Chef",
            "name": "Cooking",
            "about": "Cook every recipe",
            "groups": [group("Recipes", cooking)],
        },
        {
            "id": "crafting",
            "achievement": "Craft Master",
            "name": "Crafting",
            "about": "Craft every recipe",
            "groups": [group("Recipes", crafting)],
        },
    ],
}

# Golden Walnuts and Secret Notes come from the wiki (wiki-collections.py stardew), so they're kept as they are
if output.exists():
    built = {collection["id"] for collection in catalog["lists"]}
    catalog["lists"] += [collection for collection in json.loads(output.read_text())["lists"] if collection["id"] not in built]

output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n")
for collection in catalog["lists"]:
    counts = ", ".join(f"{g['name']} {len(g['items'])}" for g in collection["groups"][:8])
    print(collection["name"], sum(len(g["items"]) for g in collection["groups"]), "-", counts)

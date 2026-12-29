// Collections: a game's own checklists of in-game collectibles, like Stardew Valley's museum. Saved on the game:
// game.collections = [{ id, name, items: [{ name, note, done }] }]. Item names are unique within a collection, since
// saving from two devices tells items apart by name

// One collectible per line. A line copied from a wiki table has its cells split by tabs; "Name | note" works too.
// The first cell is the name and the second becomes the note. Bullets and numbers at the start are dropped, and names
// already in the list (or twice in the paste) are skipped
export function parseItems(text, existingItems = []) {
    const seen = new Set(existingItems.map((item) => item.name.toLowerCase()));
    const items = [];

    for (const line of text.split(/\r?\n/)) {
        const cells = line.split(/\t|\s\|\s/).map((cell) => cell.trim()).filter(Boolean);
        const name = (cells[0] || "").replace(/^([-•*]|\d+[.)])\s+/, "").trim();
        if (!name || seen.has(name.toLowerCase())) {
            continue;
        }

        seen.add(name.toLowerCase());
        items.push({ name, note: cells[1] || "", done: false });
    }

    return items;
}

export function makeCollection(name, items) {
    return { id: crypto.randomUUID(), name: name.trim(), items };
}

export function countCollected(collection) {
    return collection.items.filter((item) => item.done).length;
}

// Ready-made lists, offered when making a collection for a game whose title matches. Names only
const stardewArtifacts = [
    "Dwarf Scroll I", "Dwarf Scroll II", "Dwarf Scroll III", "Dwarf Scroll IV", "Chipped Amphora", "Arrowhead",
    "Ancient Doll", "Elvish Jewelry", "Chewing Stick", "Ornamental Fan", "Dinosaur Egg", "Rare Disc", "Ancient Sword",
    "Rusty Spoon", "Rusty Spur", "Rusty Cog", "Chicken Statue", "Ancient Seed", "Prehistoric Tool", "Dried Starfish",
    "Anchor", "Glass Shards", "Bone Flute", "Prehistoric Handaxe", "Dwarvish Helm", "Dwarf Gadget", "Ancient Drum",
    "Golden Mask", "Golden Relic", "Strange Doll (green)", "Strange Doll (yellow)", "Prehistoric Scapula",
    "Prehistoric Tibia", "Prehistoric Skull", "Skeletal Hand", "Prehistoric Rib", "Prehistoric Vertebra",
    "Skeletal Tail", "Nautilus Fossil", "Amphibian Fossil", "Palm Fossil", "Trilobite"
];

const stardewMinerals = [
    "Quartz", "Earth Crystal", "Frozen Tear", "Fire Quartz", "Emerald", "Aquamarine", "Ruby", "Amethyst", "Topaz",
    "Jade", "Diamond", "Prismatic Shard", "Alamite", "Bixite", "Baryte", "Aerinite", "Calcite", "Dolomite", "Esperite",
    "Fluorapatite", "Geminite", "Helvite", "Jamborite", "Jagoite", "Kyanite", "Lunarite", "Malachite", "Neptunite",
    "Lemon Stone", "Nekoite", "Orpiment", "Petrified Slime", "Thunder Egg", "Pyrite", "Ocean Stone", "Ghost Crystal",
    "Tigerseye", "Jasper", "Opal", "Fire Opal", "Celestine", "Marble", "Sandstone", "Granite", "Basalt", "Limestone",
    "Soapstone", "Hematite", "Mudstone", "Obsidian", "Slate", "Fairy Stone", "Star Shards"
];

const readyMadeLists = [
    {
        title: /stardew valley/i,
        name: "Museum donations",
        items: [
            ...stardewArtifacts.map((name) => ({ name, note: "Artifact" })),
            ...stardewMinerals.map((name) => ({ name, note: "Mineral" }))
        ]
    }
];

export function findReadyMadeLists(game) {
    return readyMadeLists
        .filter((list) => list.title.test(game.title))
        .map((list) => ({ name: list.name, items: list.items.map((item) => ({ ...item, done: false })) }));
}

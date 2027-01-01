// What changed in each Playdex update, newest first. The "What's new" pop-up shows these after an update.
// Every update that ships gets a new entry at the top; an entry that's already shipped is never edited.
// Notes are written for players: one short sentence per change.
export const changelog = [
    {
        version: "1.10",
        date: "2027-01-01",
        notes: [
            "Game cards and the session card no longer flicker when your mouse sits near their bottom edge or corner."
        ]
    },
    {
        version: "1.9",
        date: "2026-12-29",
        notes: [
            "Grounded has its creature cards, gold cards, Milk Molars (with where each one is) and data logs.",
            "Cult of the Lamb has its follower forms, tarot cards, relics, fleeces and fish, with Woolhaven and the follower packs you own.",
            "Oxygen Not Included has every critter morph, geyser and food, with Spaced Out! and the planet packs you own.",
            "Spiritfarer, Graveyard Keeper and Potion Permit have their collections too."
        ]
    },
    {
        version: "1.8",
        date: "2026-12-29",
        notes: [
            "Planet Zoo and Planet Zoo 2 have animal lists, with the DLC packs you own.",
            "DREDGE has its fish and aberrations, including The Pale Reach and The Iron Rig.",
            "Dinkum, Terraria, Slime Rancher 2 and Subnautica: Below Zero have their collections too."
        ]
    },
    {
        version: "1.7",
        date: "2026-12-29",
        notes: [
            "The IGN link goes straight to the game's IGN page, with its guides, reviews and news."
        ]
    },
    {
        version: "1.6",
        date: "2026-12-29",
        notes: [
            "A game's Wiki link goes to its real wiki on wiki.gg or Fandom when it has one, like Planet Zoo's, instead of a search's first result.",
            "The IGN guide link opens IGN's search for the game, so it can't land on another game's guide.",
            "ARK: Survival of the Fittest no longer shows ARK's creature lists."
        ]
    },
    {
        version: "1.5",
        date: "2026-12-29",
        notes: [
            "PlayStation games call their achievements trophies, on the cards, the game page, sessions and recaps.",
            "Summary says \"1 hour\" instead of \"1 hours\"."
        ]
    },
    {
        version: "1.4",
        date: "2026-12-29",
        notes: [
            "Stardew Valley has two new collections: Golden Walnuts, with where to find each one and how many of the 130 you have, and Secret Notes, with Ginger Island's Journal Scraps."
        ]
    },
    {
        version: "1.3",
        date: "2026-12-29",
        notes: [
            "Collection items show their picture from the game's wiki, so lists are quicker to scan.",
            "Long item names wrap onto a second line instead of being cut off.",
            "Hollow Knight's journal shows Husk Hornhead's name properly."
        ]
    },
    {
        version: "1.2",
        date: "2026-12-29",
        notes: [
            "Five more games have collections: Animal Crossing: New Horizons, Fields of Mistria, Slime Rancher, Subnautica and Dave the Diver.",
            "Animal Crossing's museum tracks what you've caught or found as well as what you've donated, for fish, bugs, sea creatures, fossils and art.",
            "Fields of Mistria's museum shows each wing's sets as cards, like Stardew's bundles.",
            "Slime Rancher's Slimepedia, Subnautica's databank and Dave the Diver's fish are ready to tick off too."
        ]
    },
    {
        version: "1.1",
        date: "2026-12-29",
        notes: [
            "Disney Dreamlight Valley lets you choose the expansions you own, so its lists only show what you can get.",
            "Dreamlight Valley's lists now include the newest Wishblossom Ranch foraging and gems, and the Honeyglow Woods meals."
        ]
    },
    {
        version: "1.0",
        date: "2026-12-29",
        notes: [
            "Games now have their own in-game collections to tick off: Stardew Valley, ARK, My Time at Portia, Disney Dreamlight Valley, Hollow Knight, Palworld, Coral Island and Hades.",
            "Stardew's Community Center bundles show as cards by room, and the museum tracks what you've found as well as what you've donated.",
            "A collection counts as done once you earn its achievement, like Full Shipment or Master Angler.",
            "New playthrough, at the top of a game's collections, starts its lists over for a fresh save.",
            "ARK lets you choose the maps and DLC you play, so its lists only show what's on them.",
            "Game pages link to the game's Wikipedia page, its wiki and an IGN guide, and you can add your own links.",
            "Game search finds games from the first letters of any word, and your recent games come first.",
            "The Session page shows a game's achievements with their descriptions, ready to add as goals.",
            "Nintendo is its own platform, with a checklist and hours from your sessions.",
            "Recaps come monthly and yearly, with more cards to look back on.",
            "This pop-up now tells you what's new after each update."
        ]
    }
];

export const APP_VERSION = changelog[0].version;

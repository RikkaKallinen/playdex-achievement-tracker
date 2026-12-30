import { useEffect, useState } from "react";
import { demoCollections } from "./demo";

// A game's in-game collections, like Stardew Valley's items shipped, fish and museum. Each game's lists live in a file
// here; what you've ticked is saved on the game as game.collected = { fish: ["128", "131"], ... } (item ids per list).
//
// A game's file: { game, source (where the lists came from, credited under them), maps (ARK maps, Dreamlight Valley expansions: see shownLists), lists }
// A list: { id, name, about, achievement (the one for finishing it), found (also track found before donating), foundLabel,
//   kind ("bundles"), groupWord (what a card is called when it isn't a bundle: Fields of Mistria's "sets"), pointsWord
//   (what items' points add up to: Stardew's "walnuts"; Portia's reputation when left out), source (the list's own wiki
//   page, when it isn't the file's), groups: [{ name, section, needed, maps, items: [{ id, name, note, image (its
//   picture on the wiki, from scripts/collection-images.py), points, maps, ascendedOnly }] }] }
const matchesGame = (appIds, title) => (game) => appIds.includes(Number(game.steamAppId)) || title.test(game.title);

const catalogs = [
    {
        matches: matchesGame([413150], /stardew valley/i),
        wiki: "https://stardewvalleywiki.com",
        load: () => import("./stardew-valley.json").then((file) => file.default)
    },
    {
        matches: matchesGame([666140], /my time at portia/i),
        wiki: "https://mytimeatportia.fandom.com",
        load: () => import("./my-time-at-portia.json").then((file) => file.default)
    },
    {
        // Survival Evolved and Survival Ascended share the maps. Not Survival of the Fittest, ARK's battle royale
        matches: matchesGame([346110, 2399830], /^ark\b(?!.*fittest).*(survival|ascended)/i),
        wiki: "https://ark.wiki.gg",
        load: () => import("./ark.json").then((file) => file.default)
    },
    {
        matches: matchesGame([1401590], /disney dreamlight valley/i),
        wiki: "https://disneydreamlightvalley.fandom.com",
        load: () => import("./disney-dreamlight-valley.json").then((file) => file.default)
    },
    {
        // Only the first game: Silksong has its own collectibles
        matches: matchesGame([367520], /^hollow knight$/i),
        wiki: "https://hollowknight.fandom.com",
        load: () => import("./hollow-knight.json").then((file) => file.default)
    },
    {
        matches: matchesGame([1623730], /^palworld/i),
        wiki: "https://palworld.wiki.gg",
        load: () => import("./palworld.json").then((file) => file.default)
    },
    {
        matches: matchesGame([1158160], /^coral island/i),
        wiki: "https://coralisland.fandom.com",
        load: () => import("./coral-island.json").then((file) => file.default)
    },
    {
        // Not Hades II, which has its own keepsakes and weapons
        matches: matchesGame([1145360], /^hades$/i),
        wiki: "https://hades.fandom.com",
        load: () => import("./hades.json").then((file) => file.default)
    },
    {
        // Not on Steam: it matches a Nintendo game by its title
        matches: matchesGame([], /animal crossing:? new horizons/i),
        wiki: "https://nookipedia.com",
        load: () => import("./animal-crossing-new-horizons.json").then((file) => file.default)
    },
    {
        matches: matchesGame([2142790], /^fields of mistria/i),
        wiki: "https://fieldsofmistria.wiki.gg",
        load: () => import("./fields-of-mistria.json").then((file) => file.default)
    },
    {
        // Not Slime Rancher 2, which has its own Slimepedia
        matches: matchesGame([433340], /^slime rancher$/i),
        wiki: "https://slimerancher.fandom.com",
        load: () => import("./slime-rancher.json").then((file) => file.default)
    },
    {
        // Not Below Zero, which has its own databank
        matches: matchesGame([264710], /^subnautica$/i),
        wiki: "https://subnautica.fandom.com",
        load: () => import("./subnautica.json").then((file) => file.default)
    },
    {
        matches: matchesGame([1868140], /^dave the diver/i),
        wiki: "https://dave-the-diver.fandom.com",
        load: () => import("./dave-the-diver.json").then((file) => file.default)
    },
    {
        // Each game's animal packs are picked like ARK's maps
        matches: matchesGame([703080], /^planet zoo$/i),
        wiki: "https://planetzoo.fandom.com",
        load: () => import("./planet-zoo.json").then((file) => file.default)
    },
    {
        matches: matchesGame([3219030], /^planet zoo 2/i),
        wiki: "https://planetzoo.fandom.com",
        load: () => import("./planet-zoo-2.json").then((file) => file.default)
    },
    {
        // Its Pedia's fish, bugs and critters, donated to the museum
        matches: matchesGame([1062520], /^dinkum$/i),
        wiki: "https://dinkum.fandom.com",
        load: () => import("./dinkum.json").then((file) => file.default)
    },
    {
        // The Pale Reach and The Iron Rig are picked like ARK's maps, and their fish get lists of their own
        matches: matchesGame([1562430], /^dredge/i),
        wiki: "https://dredge.wiki.gg",
        load: () => import("./dredge.json").then((file) => file.default)
    },
    {
        matches: matchesGame([105600], /^terraria$/i),
        wiki: "https://terraria.wiki.gg",
        load: () => import("./terraria.json").then((file) => file.default)
    },
    {
        matches: matchesGame([848450], /^subnautica:? below zero/i),
        wiki: "https://subnautica.fandom.com",
        load: () => import("./subnautica-below-zero.json").then((file) => file.default)
    },
    {
        matches: matchesGame([1657630], /^slime rancher 2/i),
        wiki: "https://slimerancher.fandom.com",
        load: () => import("./slime-rancher-2.json").then((file) => file.default)
    },
    {
        // The first game only: Grounded 2's creatures and molars are different
        matches: matchesGame([962130], /^grounded$/i),
        wiki: "https://grounded.wiki.gg",
        load: () => import("./grounded.json").then((file) => file.default)
    },
    {
        matches: matchesGame([972660], /^spiritfarer/i),
        wiki: "https://spiritfarer.fandom.com",
        load: () => import("./spiritfarer.json").then((file) => file.default)
    },
    {
        // Woolhaven and the four follower packs are picked like ARK's maps
        matches: matchesGame([1313140], /^cult of the lamb/i),
        wiki: "https://cult-of-the-lamb.fandom.com",
        load: () => import("./cult-of-the-lamb.json").then((file) => file.default)
    },
    {
        matches: matchesGame([599140], /^graveyard keeper/i),
        wiki: "https://graveyardkeeper.fandom.com",
        load: () => import("./graveyard-keeper.json").then((file) => file.default)
    },
    {
        matches: matchesGame([1337760], /^potion permit/i),
        wiki: "https://potion-permit.fandom.com",
        load: () => import("./potion-permit.json").then((file) => file.default)
    },
    {
        // Spaced Out! and the planet packs are picked like ARK's maps
        matches: matchesGame([457140], /^oxygen not included/i),
        wiki: "https://oxygennotincluded.wiki.gg",
        load: () => import("./oxygen-not-included.json").then((file) => file.default)
    },
    // The demo's made-up games
    ...Object.entries(demoCollections).map(([gameId, catalog]) => ({
        matches: (game) => game.id === gameId,
        load: () => Promise.resolve(catalog)
    }))
];

// The wiki a game's lists come from, for its Wiki link (null when Playdex has no lists for it)
export function collectionWiki(game) {
    return catalogs.find((catalog) => catalog.matches(game))?.wiki || null;
}

export function hasCollections(game) {
    return catalogs.some((catalog) => catalog.matches(game));
}

// The game's file ({ source, lists }), or null while it loads (they're only fetched once a page needs them) or when it has none
export function useCollections(game) {
    const catalog = catalogs.find((candidate) => candidate.matches(game));
    const [loaded, setLoaded] = useState(null);

    useEffect(() => {
        if (!catalog) {
            return;
        }

        let isCurrent = true;
        catalog.load().then((file) => {
            if (isCurrent) {
                setLoaded({ catalog, file });
            }
        });
        return () => {
            isCurrent = false;
        };
    }, [catalog]);

    return loaded && loaded.catalog === catalog ? loaded.file : null;
}

// ARK's lists cover every map and Dreamlight Valley's every expansion, so they're cut down to the ones the player picked
// (saved as game.collectionMaps; the base game is always in). The file's maps also give the bar its words (showing, hint,
// button). ARK: Survival Evolved also drops what only Survival Ascended has
export function isAscended(game) {
    return Number(game.steamAppId) === 2399830 || /ascended/i.test(game.title);
}

export function pickedMaps(file, game) {
    return [file.maps.base, ...(game.collectionMaps || [])];
}

export function shownLists(file, game) {
    if (!file.maps) {
        return file.lists;
    }

    const picked = new Set(pickedMaps(file, game));
    const ascended = isAscended(game);
    const isIn = (entry) => (!entry.maps || entry.maps.some((map) => picked.has(map))) && (ascended || !entry.ascendedOnly);
    // A list that's all DLC the player hasn't picked (DREDGE's Pale Reach fish) isn't shown at all
    return file.lists
        .map((list) => ({
            ...list,
            groups: list.groups
                .filter(isIn)
                .map((group) => ({ ...group, items: group.items.filter(isIn) }))
                .filter((group) => group.items.length > 0)
        }))
        .filter((list) => list.groups.length > 0);
}

// The list's achievement, once the player has earned it (Stardew's Full Shipment for items shipped, ...). After a new
// playthrough (game.playthroughStarted, a day like "2026-12-28") only achievements earned since then count, since
// Steam keeps the old ones forever
export function earnedAchievement(list, game) {
    if (!list.achievement) {
        return undefined;
    }

    return game.achievements?.find((achievement) => achievement.earned
        // Trimmed, since a few of Steam's names end in a space (Fields of Mistria's "Celebrated Curator ")
        && achievement.name?.trim() === list.achievement
        && (!game.playthroughStarted || (achievement.earnedDate && achievement.earnedDate > game.playthroughStarted)));
}

// What's ticked in a list: everything once its achievement is earned, so a finished list shows done without ticking it all
export function tickedIds(list, game) {
    return earnedAchievement(list, game) ? new Set(listItems(list).map((item) => item.id)) : new Set(game.collected?.[list.id] || []);
}

export function listItems(list) {
    return list.groups.flatMap((group) => group.items);
}

// A group is done once "needed" of its items are ticked (a bundle that takes any 5 of 10); most groups don't say,
// and only bundles count by group
export function groupNeeds(group) {
    return group.needed ?? group.items.length;
}

// { count, total, found, points, totalPoints } for a list's tile: ticked items (or finished bundles) out of all of them, and for the museum
// how many are found but not donated yet. Ids no longer in the list (a game update renamed one) don't count
export function listProgress(list, game) {
    const ticked = tickedIds(list, game);
    const found = new Set(game.found?.[list.id] || []);
    if (list.kind === "bundles") {
        const done = list.groups.filter((group) => group.items.filter((item) => ticked.has(item.id)).length >= groupNeeds(group));
        return { count: done.length, total: list.groups.length, found: 0, points: 0, totalPoints: 0 };
    }

    const items = listItems(list);
    const sumPoints = (some) => some.reduce((sum, item) => sum + (item.points || 0), 0);
    return {
        count: items.filter((item) => ticked.has(item.id)).length,
        total: items.length,
        found: items.filter((item) => found.has(item.id) && !ticked.has(item.id)).length,
        // Portia's museum gives reputation points per donation
        points: sumPoints(items.filter((item) => ticked.has(item.id))),
        totalPoints: sumPoints(items)
    };
}

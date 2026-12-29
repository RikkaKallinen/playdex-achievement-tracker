import { useEffect, useState } from "react";
import { demoCollections } from "./demo";

// A game's in-game collections, like Stardew Valley's items shipped, fish and museum. Each game's lists live in a file
// here; what you've ticked is saved on the game as game.collected = { fish: ["128", "131"], ... } (item ids per list).
//
// A game's file: { game, source (where the lists came from, credited under them), lists }
// A list: { id, name, about, found (also track found before donating), foundLabel, kind ("bundles"),
//   groups: [{ name, section, needed, items: [{ id, name, note, points }] }] }
const matchesGame = (appIds, title) => (game) => appIds.includes(Number(game.steamAppId)) || title.test(game.title);

const catalogs = [
    {
        matches: matchesGame([413150], /stardew valley/i),
        load: () => import("./stardew-valley.json").then((file) => file.default)
    },
    {
        matches: matchesGame([666140], /my time at portia/i),
        load: () => import("./my-time-at-portia.json").then((file) => file.default)
    },
    {
        // Survival Evolved and Survival Ascended share the maps
        matches: matchesGame([346110, 2399830], /^ark\b.*(survival|ascended)/i),
        load: () => import("./ark.json").then((file) => file.default)
    },
    // The demo's made-up games
    ...Object.entries(demoCollections).map(([gameId, catalog]) => ({
        matches: (game) => game.id === gameId,
        load: () => Promise.resolve(catalog)
    }))
];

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
    const ticked = new Set(game.collected?.[list.id] || []);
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

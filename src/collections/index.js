import { useEffect, useState } from "react";
import { demoCollections } from "./demo";

// A game's in-game collections, like Stardew Valley's items shipped, fish and museum. Each game's lists live in a file
// here; what you've ticked is saved on the game as game.collected = { fish: ["128", "131"], ... } (item ids per list).
//
// A list: { id, name, about, groups: [{ name, items: [{ id, name, note }] }] }
const catalogs = [
    {
        matches: (game) => Number(game.steamAppId) === 413150 || /stardew valley/i.test(game.title),
        load: () => import("./stardew-valley.json").then((file) => file.default.lists)
    },
    // The demo's made-up games
    ...Object.entries(demoCollections).map(([gameId, catalog]) => ({
        matches: (game) => game.id === gameId,
        load: () => Promise.resolve(catalog.lists)
    }))
];

export function hasCollections(game) {
    return catalogs.some((catalog) => catalog.matches(game));
}

// The game's lists, or null while they load (they're only fetched once a page needs them) or when it has none
export function useCollections(game) {
    const catalog = catalogs.find((candidate) => candidate.matches(game));
    const [loaded, setLoaded] = useState(null);

    useEffect(() => {
        if (!catalog) {
            return;
        }

        let isCurrent = true;
        catalog.load().then((lists) => {
            if (isCurrent) {
                setLoaded({ catalog, lists });
            }
        });
        return () => {
            isCurrent = false;
        };
    }, [catalog]);

    return loaded && loaded.catalog === catalog ? loaded.lists : null;
}

export function listItems(list) {
    return list.groups.flatMap((group) => group.items);
}

// How many of a list's items are ticked. Ids no longer in the list (a game update renamed one) don't count
export function countCollected(list, collected) {
    const ticked = new Set(collected[list.id] || []);
    return listItems(list).filter((item) => ticked.has(item.id)).length;
}

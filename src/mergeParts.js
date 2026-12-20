// Combining two devices' changes to the same part of your Playdex.
//
// base:   the copy both devices started from (what the account had when this device last loaded or saved)
// local:  this device's copy now
// remote: the account's newer copy, saved by another device
//
// Each game, goal, session, journal entry, achievement and setting is compared on its own:
// - changed on only one side: that side's version wins, so a goal ticked on your phone and a journal entry written on
//   your laptop both survive
// - changed on both sides: this device's version wins, since it's the change you just made. The one exception is
//   something deleted on one side but edited on the other: the edited copy is kept, so nothing written is lost

// JSON with every object's keys in the same order. The database stores keys in its own order, so plain
// JSON.stringify would call two identical copies different
export function stableJson(value) {
    return JSON.stringify(value, (key, item) => {
        if (item && typeof item === "object" && !Array.isArray(item)) {
            return Object.fromEntries(Object.keys(item).sort().map((itemKey) => [itemKey, item[itemKey]]));
        }
        return item;
    });
}

function same(a, b) {
    return stableJson(a) === stableJson(b);
}

function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Games, goals, sessions and journal entries have an id; achievements are told apart by name
function itemKey(item) {
    if (!isPlainObject(item)) {
        return undefined;
    }
    return item.id !== undefined ? item.id : item.name;
}

function isKeyedList(list) {
    return Array.isArray(list) && list.every((item) => itemKey(item) !== undefined);
}

function mergeLists(base, local, remote) {
    const baseItems = new Map(base.map((item) => [itemKey(item), item]));
    const localItems = new Map(local.map((item) => [itemKey(item), item]));
    const remoteItems = new Map(remote.map((item) => [itemKey(item), item]));

    const merged = [];
    // The account's order first, then anything new on this device in the order it was added
    const keys = [...remoteItems.keys(), ...[...localItems.keys()].filter((key) => !remoteItems.has(key))];
    for (const key of keys) {
        const item = mergeValues(baseItems.get(key), localItems.get(key), remoteItems.get(key));
        if (item !== undefined) {
            merged.push(item);
        }
    }
    return merged;
}

function mergeObjects(base, local, remote) {
    const merged = {};
    for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
        const value = mergeValues(base[key], local[key], remote[key]);
        if (value !== undefined) {
            merged[key] = value;
        }
    }
    return merged;
}

export function mergeValues(base, local, remote) {
    if (same(local, base)) {
        return remote;
    }
    if (same(remote, base) || same(local, remote)) {
        return local;
    }

    // Both sides changed it. Deleted on one side, edited on the other: keep the edited copy
    if (local === undefined || remote === undefined) {
        return local === undefined ? remote : local;
    }

    // Both edited the same game, goal or setting: look one level deeper, so different changes inside it both survive
    if (isKeyedList(local) && isKeyedList(remote) && (base === undefined || isKeyedList(base))) {
        return mergeLists(base || [], local, remote);
    }
    if (isPlainObject(local) && isPlainObject(remote) && (base === undefined || isPlainObject(base))) {
        return mergeObjects(base || {}, local, remote);
    }

    return local;
}

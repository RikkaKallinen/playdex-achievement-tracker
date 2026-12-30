// Which changelog entries the "What's new" pop-up shows when Playdex opens. Kept apart from the pop-up itself so the
// rules can be tested without a browser (npm test)

// This device's last-opened version lives under its own key, separate from the saved games, goals and sessions
export const SEEN_VERSION_KEY = "playdex-seen-version";

// Compares versions part by part as numbers, so "1.10" is newer than "1.9". Below zero: a is older; above: newer
export function compareVersions(a, b) {
    const aParts = a.split(".").map(Number);
    const bParts = b.split(".").map(Number);
    for (let index = 0; index < Math.max(aParts.length, bParts.length); index++) {
        const difference = (aParts[index] || 0) - (bParts[index] || 0);
        if (difference !== 0) {
            return difference;
        }
    }
    return 0;
}

// The entries to show (at most 3, newest first):
// - seen a version before: everything newer than it
// - never seen one and nothing saved on this device: a brand-new player, so nothing
// - never seen one but there's saved data: they used Playdex before this pop-up existed, so just the latest entry
export function entriesToShow(changelog, seenVersion, hasSavedData) {
    if (seenVersion) {
        return changelog.filter((entry) => compareVersions(entry.version, seenVersion) > 0).slice(0, 3);
    }
    return hasSavedData ? changelog.slice(0, 1) : [];
}

// Read once when Playdex starts, before the app saves anything, so a first visit can be told apart from a returning
// player. Saved data means any of Playdex's own keys in this browser other than the seen version
export function readStartup(storage) {
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    return {
        seenVersion: storage.getItem(SEEN_VERSION_KEY),
        hasSavedData: keys.some((key) => key && key.startsWith("playdex-") && key !== SEEN_VERSION_KEY)
    };
}

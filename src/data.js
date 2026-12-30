export const platformNames = {
    steam: "Steam",
    xbox: "Xbox",
    playstation: "PlayStation",
    nintendo: "Nintendo"
};

// Nintendo games have no achievements, so their list is a checklist you write yourself ("Beat the final boss").
// PlayStation calls its achievements trophies
export function listWords(platform) {
    if (platform === "nintendo") {
        return { item: "checklist item", items: "checklist items", section: "Checklist", add: "Add item", empty: "No checklist yet" };
    }
    if (platform === "playstation") {
        return { item: "trophy", items: "trophies", section: "Trophies", add: "Add trophy", empty: "No trophies yet" };
    }
    return { item: "achievement", items: "achievements", section: "Achievements", add: "Add achievement", empty: "No achievements yet" };
}

// Games and gamertags added as "Other - Switch" (or Nintendo, Wii, 3DS...) before Nintendo had its own platform.
// Gives back the same list when there's nothing to change, so nothing re-saves
const oldNintendoNames = /nintendo|switch|wii|3ds|\bds\b|gamecube|n64/i;

export function upgradeNintendo(things) {
    const isOldNintendo = (thing) => thing.platform === "other" && oldNintendoNames.test(thing.otherPlatform || "");
    if (!things.some(isOldNintendo)) {
        return things;
    }
    return things.map((thing) => (isOldNintendo(thing) ? { ...thing, platform: "nintendo", otherPlatform: "" } : thing));
}

export function getPlatformText(game) {
    return game.platform === "other"
    ? "Other - " + game.otherPlatform
    : platformNames[game.platform];
}

export const trophyTiers = {
    platinum: "Platinum",
    gold: "Gold",
    silver: "Silver",
    bronze: "Bronze"
};

export const accentColors = {
    purple: "Purple",
    teal: "Teal",
    green: "Green",
    orange: "Orange",
    pink: "Pink",
    red: "Red"
};

export const starterGames = [
    {
        id: "peak",
        title: "Peak",
        platform: "steam",
        achievements: [
            {
                name: "Beachcomber Badge",
                description: "Climb past the SHORE",
                source: "manual",
                earned: true,
                earnedDate: "2025-06-23"
            },
            {
                name: "Trailblazer",
                description: "Climb past the TROPICS",
                source: "manual",
                earned: true,
                earnedDate: "2025-06-23"
            },
            {
                name: "Alpinist Badge",
                description: "Climb past the ALPINE",
                source: "manual",
                earned: true,
                earnedDate: "2025-06-23"
            }
        ]
    },
    {
        id: "stardew-valley",
        title: "Stardew Valley",
        platform: "steam",
        achievements: [
            {
                name: "Two Thumbs Up",
                description: "See a movie",
                source: "manual",
                earned: true,
                earnedDate: "2025-01-12"
            },
            {
                name: "Living Large",
                description: "Upgrade your house to the maximum size",
                source: "manual",
                earned: true,
                earnedDate: "2025-01-05"
            }
        ]
    }
];

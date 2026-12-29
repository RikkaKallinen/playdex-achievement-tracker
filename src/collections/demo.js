// In-game collections for the demo's made-up games, so the Collections tab has something to show. Made-up items too
function list(id, name, about, groups, extra = {}) {
    return {
        id,
        name,
        about,
        ...extra,
        groups: Object.entries(groups).map(([groupName, items]) => ({
            name: groupName,
            items: items.map(([itemName, note = ""]) => ({ id: itemName.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: itemName, note }))
        }))
    };
}

export const demoCollections = {
    "turnip-for-what": {
        lists: [
            list("shipped", "Items shipped", "Ship one of each", {
                Crops: [["Turnip", "Spring"], ["Sun Pepper", "Summer"], ["Moon Melon", "Summer"], ["Copper Squash", "Fall"], ["Frost Leek", "Winter"], ["Sweet Clover", "Spring"]],
                Forage: [["Wild Garlic", "Spring"], ["Cloudberry", "Summer"], ["Acorn Cap", "Fall"], ["Snowdrop", "Winter"]]
            }),
            // Done by its achievement: Full Harvest is earned, so every crop shows grown
            list("crops", "Crops grown", "Grow every crop once", {
                Spring: [["Turnip"], ["Sweet Clover"], ["Pea Pod"]],
                Summer: [["Sun Pepper"], ["Moon Melon"]],
                Fall: [["Copper Squash"], ["Barley"]],
                Winter: [["Frost Leek"]]
            }, { achievement: "Full Harvest" }),
            list("fish", "Fish", "Catch one of each", {
                River: [["Silver Minnow", "Any season"], ["Mud Carp", "Spring, Fall · Rain"], ["Ghost Trout", "Winter · 6pm-2am"]],
                Lake: [["Lily Bass", "Summer"], ["Old Whiskers", "Any season · Rain"]]
            }),
            list("museum", "Museum", "Donate to the town museum", {
                Artifacts: [["Clay Pot Shard"], ["Old Horseshoe"], ["Fossil Fern"], ["Copper Bell"], ["Founder's Coin"]],
                Minerals: [["Glass Marble"], ["Moon Pearl"], ["Rose Quartz"]]
            }, { found: true })
        ]
    },
    "reel-bad-idea": {
        lists: [
            list("fish", "Fish journal", "Catch one of each", {
                "The bay": [["Harbor Perch", "Docks, daytime"], ["Gloomfin", "Open bay, fog"], ["Pale Herring", "Open bay, dawn"], ["Saltbone Ray", "Sandbar, low tide"]],
                "After dark": [["Lantern Eel", "Lighthouse rocks, night"], ["Widow's Cod", "Deep water, night"], ["Hollow-Eyed Grouper", "Shipwreck, night"]],
                "The trench": [["Thousand-Tooth", "After the third chapter"], ["The Whisperer", "During a storm"]]
            })
        ]
    }
};

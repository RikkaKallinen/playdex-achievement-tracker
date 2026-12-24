// Sample data for the demo. Every game, person and story here is made up.
// Dates are counted back from today, so the demo always looks recently played

function dayBefore(daysAgo, hour = 0) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour);
}

function dateString(daysAgo) {
    return dayBefore(daysAgo).toLocaleDateString("en-CA");
}

// earnedDaysAgo: 0 is today, null is still locked. extra holds anything only some achievements have
function achievement(name, description, earnedDaysAgo, extra = {}) {
    return {
        name: name,
        description: description,
        source: "manual",
        gamerscore: null,
        trophyTier: null,
        iconUrl: "",
        earned: earnedDaysAgo !== null,
        earnedDate: earnedDaysAgo !== null ? dateString(earnedDaysAgo) : null,
        ...extra
    };
}

// Synced from Steam: can't be ticked by hand, and knows how rare it is. progress is [now, needed] for ones that count up
function steamAchievement(name, description, earnedDaysAgo, rarity, progress = null) {
    return achievement(name, description, earnedDaysAgo, {
        source: "steam",
        rarity: rarity,
        progressStat: progress ? name : null,
        progressValue: progress ? progress[0] : null,
        progressTarget: progress ? progress[1] : null
    });
}

function xboxAchievement(name, description, earnedDaysAgo, gamerscore) {
    return achievement(name, description, earnedDaysAgo, { gamerscore: gamerscore });
}

function trophy(name, description, earnedDaysAgo, trophyTier) {
    return achievement(name, description, earnedDaysAgo, { trophyTier: trophyTier });
}

function openGoal(id, text, gameId, tags, { target = null, progress = 0, completedDaysAgo = null } = {}) {
    return {
        id: id,
        type: "open",
        text: text,
        gameId: gameId,
        target: target,
        progress: progress,
        completed: completedDaysAgo !== null,
        completedDate: completedDaysAgo !== null ? dateString(completedDaysAgo) : null,
        tags: tags
    };
}

function achievementGoal(id, achievementName, gameId, tags) {
    return {
        id: id,
        type: "achievement",
        text: achievementName,
        gameId: gameId,
        achievementName: achievementName,
        target: null,
        progress: 0,
        completed: false,
        completedDate: null,
        tags: tags
    };
}

// An evening session, starting at 7 pm
function session(id, daysAgo, minutes, gameIds, goalIds, summaries = [], keptGoalIds = [], screenshots = []) {
    const startedAt = dayBefore(daysAgo, 19).getTime();
    return {
        id: id,
        startedDate: dateString(daysAgo),
        startedAt: startedAt,
        goalIds: goalIds,
        gameIds: gameIds,
        ended: true,
        endedDate: dateString(daysAgo),
        endedAt: startedAt + minutes * 60000,
        pausedMs: 0,
        pausedAt: null,
        keptGoalIds: keptGoalIds,
        summaries: summaries,
        ...(screenshots.length > 0 ? { screenshots: screenshots } : {})
    };
}

// One of the demo's sample screenshots: a made-up game capture in public/demo/shots, e.g. demoShot("cinderwatch-wave-30")
function demoShot(name) {
    return { id: name, width: 1600, height: 900 };
}

function journalEntry(id, daysAgo, gameId, text) {
    return { id: id, date: dateString(daysAgo), gameId: gameId, text: text };
}

// Built fresh each time the demo opens. Same shape as the data that comes back from a real account
export function createDemoData() {
    const games = [
        {
            id: "skyward-arena",
            title: "Skyward Arena",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/skyward-arena.svg",
            genres: ["Action"],
            playtimeMinutes: 8520,
            lastPlayed: dateString(0),
            achievements: [
                steamAchievement("Cloudbreaker", "Win a match without touching the ground.", 0, 4.1),
                steamAchievement("Team Player", "Assist teammates 100 times.", 2, 38.5),
                steamAchievement("Photo Finish", "Win a round in the last second.", 9, 12.7),
                steamAchievement("Ranked Up", "Reach Silver rank.", 41, 44.2),
                steamAchievement("Warm Welcome", "Win your first match.", 204, 88.9),
                steamAchievement("First Flight", "Finish the training course.", 204, 96.3),
                steamAchievement("Century Club", "Win 100 matches.", null, 9.8, [73, 100]),
                steamAchievement("Untouchable", "Win 5 matches in a row.", null, 6.2),
                steamAchievement("Golden Wings", "Reach Gold rank.", null, 11.4)
            ]
        },
        {
            id: "hollow-pines",
            title: "Hollow Pines",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/hollow-pines.svg",
            genres: ["Adventure"],
            playtimeMinutes: 2310,
            lastPlayed: dateString(1),
            achievements: [
                steamAchievement("Night Owl", "Survive until sunrise.", 1, 21.6),
                steamAchievement("Old Friends", "Finish the ranger's story.", 4, 17.3),
                steamAchievement("Cartographer", "Uncover the whole map.", 12, 14.9),
                steamAchievement("Campfire Stories", "Rest at 10 campfires.", 34, 52.4),
                steamAchievement("Lost and Found", "Find your first relic.", 34, 79.1),
                steamAchievement("Into the Woods", "Leave the village.", 34, 94.7),
                steamAchievement("Relic Hunter", "Find 20 hidden relics.", null, 8.4, [17, 20]),
                // Hidden on Steam: shows as "Hidden achievement. Show description" until it's unlocked
                { ...steamAchievement("What the Trees Know", "See the true ending.", null, 5.5), hidden: true }
            ]
        },
        {
            id: "tidewater-acres",
            title: "Tidewater Acres",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/tidewater-acres.svg",
            genres: ["Simulation", "Casual"],
            playtimeMinutes: 11940,
            lastPlayed: dateString(16),
            achievements: [
                steamAchievement("Full Harvest", "Grow every crop at least once.", 16, 7.6),
                steamAchievement("Pillar of the Community", "Befriend everyone in town.", 57, 10.2),
                steamAchievement("Gone Fishing", "Catch 50 fish.", 118, 41.8),
                steamAchievement("Barn Raising", "Build your first barn.", 236, 63.5),
                steamAchievement("Salt of the Earth", "Finish your first year.", 301, 35.9),
                steamAchievement("Green Thumb", "Harvest your first crop.", 412, 91.2)
            ]
        },
        {
            id: "cinderwatch-keep",
            title: "Cinderwatch Keep",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/cinderwatch-keep.svg",
            genres: ["Strategy"],
            playtimeMinutes: 5280,
            lastPlayed: dateString(5),
            achievements: [
                steamAchievement("Hold the Line", "Survive a siege with one wall standing.", 5, 3.2),
                steamAchievement("Master Builder", "Fully upgrade the keep.", 71, 18.8),
                steamAchievement("Peace Treaty", "Win a campaign without attacking first.", 152, 6.9),
                steamAchievement("First Watch", "Survive your first night.", 498, 90.4),
                steamAchievement("Stone by Stone", "Build 500 walls.", null, 15.3, [340, 500]),
                steamAchievement("Long Winter", "Finish a campaign on Hard.", null, 4.7),
                steamAchievement("No One Left Behind", "Win a campaign without losing a villager.", null, 2.1)
            ]
        },
        {
            id: "starfall-covenant",
            title: "Starfall Covenant",
            platform: "playstation",
            otherPlatform: "",
            coverUrl: "/demo/starfall-covenant.svg",
            genres: ["RPG"],
            achievements: [
                trophy("The Covenant Kept", "Finish the main story.", 8, "gold"),
                trophy("Starsmith", "Forge a legendary weapon.", 19, "silver"),
                trophy("Bonds of Light", "Recruit every companion.", 27, "silver"),
                trophy("Comet Chaser", "Complete 10 side quests.", 88, "bronze"),
                trophy("A New Dawn", "Finish the prologue.", 97, "bronze"),
                trophy("The Last Constellation", "Defeat the hidden boss.", null, "gold"),
                trophy("Stargazer", "Read every page of the star atlas.", null, "bronze"),
                trophy("Covenant Complete", "Earn every other trophy.", null, "platinum")
            ]
        },
        {
            id: "neon-switchback",
            title: "Neon Switchback",
            platform: "xbox",
            otherPlatform: "",
            coverUrl: "/demo/neon-switchback.svg",
            genres: ["Racing"],
            achievements: [
                xboxAchievement("Perfect Line", "Finish a race without hitting a wall.", 3, 50),
                xboxAchievement("Night Shift", "Win 10 night races.", 44, 25),
                xboxAchievement("Tuned In", "Fully upgrade a car.", 176, 25),
                xboxAchievement("Green Light", "Finish your first race.", 623, 10),
                xboxAchievement("King of the Hill", "Win every mountain race.", null, 75),
                xboxAchievement("Ghost Rider", "Beat a developer's ghost time.", null, 100)
            ]
        },
        {
            id: "moonlit-noodles",
            title: "Moonlit Noodles",
            platform: "other",
            otherPlatform: "Switch",
            coverUrl: "/demo/moonlit-noodles.svg",
            genres: ["Casual"],
            achievements: [
                achievement("Five-Star Broth", "Earn a perfect review.", 23, { notes: "Extra ginger. It was always the ginger." }),
                achievement("Regulars", "Serve the same customer 10 times.", 133),
                achievement("Opening Night", "Serve your first bowl.", 760),
                achievement("Secret Menu", "Discover every hidden recipe.", null)
            ]
        },
        {
            id: "iron-caravan",
            title: "Iron Caravan",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/iron-caravan.svg",
            genres: ["Strategy", "Simulation"],
            playtimeMinutes: 0,
            lastPlayed: null,
            achievements: [
                steamAchievement("Departure", "Leave the first station.", null, 82.6),
                steamAchievement("Full Steam", "Reach top speed.", null, 47.1),
                steamAchievement("End of the Line", "Cross the whole desert.", null, 13.8)
            ]
        }
    ];

    const goals = [
        openGoal("goal-ranked", "Win 50 ranked matches", "skyward-arena", ["Challenge"], { target: 50, progress: 38 }),
        achievementGoal("goal-relics", "Relic Hunter", "hollow-pines", ["Exploration"]),
        openGoal("goal-ending", "See every ending", "hollow-pines", ["Story"], { target: 4, progress: 2 }),
        achievementGoal("goal-mountain", "King of the Hill", "neon-switchback", ["Challenge"]),
        openGoal("goal-hard", "Finish a campaign on Hard", "cinderwatch-keep", ["Challenge"]),
        openGoal("goal-backlog", "Start one game from the backlog", "", ["Backlog"]),
        openGoal("goal-weapon", "Forge a legendary weapon", "starfall-covenant", ["Story"], { completedDaysAgo: 19 }),
        openGoal("goal-walls", "Reach wave 30", "cinderwatch-keep", ["Challenge"], { target: 30, progress: 30, completedDaysAgo: 5 }),
        openGoal("goal-orchard", "Plant a full orchard", "tidewater-acres", ["Cozy"], { target: 24, progress: 24, completedDaysAgo: 18 })
    ];

    const sessions = [
        session("session-8", 1, 125, ["hollow-pines"], ["goal-relics", "goal-ending"], [
            { gameId: "hollow-pines", text: "Made it to sunrise with one match left. Three relics to go, and I think one is behind the waterfall." }
        ], ["goal-relics", "goal-ending"], [demoShot("hollow-pines-sunrise"), demoShot("hollow-pines-waterfall")]),
        session("session-7", 3, 55, ["neon-switchback"], ["goal-mountain"], [
            { gameId: "neon-switchback", text: "Finally a clean run. Braking earlier on the second hairpin made all the difference." }
        ]),
        session("session-6", 5, 160, ["cinderwatch-keep"], ["goal-walls"], [
            { gameId: "cinderwatch-keep", text: "Wave 30 with a single wall standing. My hands were shaking." }
        ], [], [demoShot("cinderwatch-wave-30")]),
        session("session-5", 8, 190, ["starfall-covenant"], [], [
            { gameId: "starfall-covenant", text: "Finished the story. I'm not ready to talk about the ending." }
        ]),
        session("session-4", 12, 95, ["hollow-pines", "skyward-arena"], ["goal-ranked"]),
        session("session-3", 19, 140, ["starfall-covenant"], ["goal-weapon"], [
            { gameId: "starfall-covenant", text: "Spent the whole evening hunting star iron. Worth it." }
        ]),
        session("session-2", 41, 110, ["skyward-arena"], ["goal-ranked"]),
        session("session-1", 71, 150, ["cinderwatch-keep"], [])
    ];

    const journalEntries = [
        { ...journalEntry("entry-6", 0, "skyward-arena", "Won a whole match from the air. Nobody is going to believe me."), screenshots: [demoShot("skyward-arena-air-win")] },
        journalEntry("entry-5", 6, "hollow-pines", "The ranger has been leaving the lanterns on for me this whole time. I only just noticed."),
        journalEntry("entry-4", 14, "tidewater-acres", "Rainy day in town, so I reorganised every single chest. Very satisfying."),
        journalEntry("entry-3", 23, "moonlit-noodles", "A perfect review from the grumpiest customer in the game."),
        journalEntry("entry-2", 48, "neon-switchback", "Repainted the car teal. It's faster now. That's just science."),
        journalEntry("entry-1", 97, "starfall-covenant", "Started this one on a whim. The music in the first town is lovely.")
    ];

    return {
        games: games,
        goals: goals,
        sessions: sessions,
        journalEntries: journalEntries,
        settings: {
            hiddenPlatforms: [],
            accentColor: "green",
            profile: {
                name: "Demo Player",
                avatarUrl: "",
                gamertags: [{ id: "demo-tag", platform: "xbox", otherPlatform: "", tag: "PixelWanderer", shown: true }],
                steamId: ""
            }
        }
    };
}

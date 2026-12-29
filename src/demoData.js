// Sample data for the demo. Every game, person and story here is made up.
// Dates are counted back from today, so the demo always looks recently played

import { toDateString } from "./formatDate";

function dayBefore(daysAgo, hour = 0) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour);
}

function dateString(daysAgo) {
    return toDateString(dayBefore(daysAgo));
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

// One of the demo's sample screenshots: a made-up game capture in public/demo/shots, e.g. demoShot("square-one-night-30")
function demoShot(name) {
    return { id: name, width: 762, height: 506 };
}

function journalEntry(id, daysAgo, gameId, text) {
    return { id: id, date: dateString(daysAgo), gameId: gameId, text: text };
}

// Built fresh each time the demo opens. Same shape as the data that comes back from a real account
export function createDemoData() {
    const games = [
        {
            id: "lawn-order",
            title: "Lawn Order",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/lawn-order.webp",
            heroUrl: "/demo/heroes/lawn-order.webp",
            genres: ["Survival", "Adventure"],
            playtimeMinutes: 8520,
            lastPlayed: dateString(0),
            achievements: [
                steamAchievement("Eight Legs, Zero Chill", "Defeat the garden spider without taking a hit.", 0, 4.1),
                steamAchievement("Juice Box Hero", "Drink from 100 dew drops.", 2, 38.5),
                steamAchievement("Mow Problems", "Survive the lawnmower passing overhead.", 9, 12.7),
                steamAchievement("Table for One", "Build a base on the picnic table.", 41, 44.2),
                steamAchievement("Ant Venture", "Befriend your first ant.", 204, 88.9),
                steamAchievement("Tiny Beginnings", "Wake up shrunk in the grass.", 204, 96.3),
                steamAchievement("Pebble Hoarder", "Collect 100 pebbles.", null, 9.8, [73, 100]),
                steamAchievement("Sting Operation", "Clear out a wasp nest.", null, 6.2),
                steamAchievement("Yard Sale", "Explore every corner of the backyard.", null, 11.4)
            ]
        },
        {
            id: "reel-bad-idea",
            title: "Reel Bad Idea",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/reel-bad-idea.webp",
            heroUrl: "/demo/heroes/reel-bad-idea.webp",
            genres: ["Horror", "Adventure"],
            playtimeMinutes: 2310,
            lastPlayed: dateString(1),
            collections: [
                {
                    id: "demo-fish-journal",
                    name: "Fish journal",
                    items: [
                        ["Harbor Perch", "Docks, daytime", true],
                        ["Lantern Eel", "Lighthouse rocks, night", true],
                        ["Gloomfin", "Open bay, fog", true],
                        ["Rust Crab", "Shipwreck, any time", true],
                        ["Widow's Cod", "Deep water, night", true],
                        ["Bristle Pike", "River mouth, rain", false],
                        ["Saltbone Ray", "Sandbar, low tide", true],
                        ["Hollow-Eyed Grouper", "Shipwreck, night", false],
                        ["Mirror Carp", "Pond behind the chapel", true],
                        ["Thousand-Tooth", "Trench, after the third chapter", false],
                        ["Pale Herring", "Open bay, dawn", true],
                        ["The Whisperer", "Trench, during a storm", false]
                    ].map(([name, note, done]) => ({ name, note, done }))
                }
            ],
            achievements: [
                steamAchievement("Dawn Patrol", "Survive a whole night out on the water.", 1, 21.6),
                steamAchievement("Keeper of the Light", "Finish the lighthouse keeper's story.", 4, 17.3),
                steamAchievement("Uncharted Waters", "Chart the whole bay.", 12, 14.9),
                steamAchievement("Running on Fumes", "Refill your lantern 10 times.", 34, 52.4),
                steamAchievement("That's Not a Fish", "Reel in your first cursed catch.", 34, 79.1),
                steamAchievement("Cast Off", "Leave the harbor.", 34, 94.7),
                steamAchievement("Strange Catches", "Reel in 20 cursed catches.", null, 8.4, [17, 20]),
                // Hidden on Steam: shows as "Hidden achievement. Show description" until it's unlocked
                { ...steamAchievement("What Lies Beneath", "See the true ending.", null, 5.5), hidden: true }
            ]
        },
        {
            id: "turnip-for-what",
            title: "Turnip for What",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/turnip-for-what.webp",
            heroUrl: "/demo/heroes/turnip-for-what.webp",
            genres: ["Simulation", "Casual"],
            playtimeMinutes: 11940,
            lastPlayed: dateString(16),
            collections: [
                {
                    id: "demo-town-museum",
                    name: "Town museum",
                    items: ["Clay Pot Shard", "Old Horseshoe", "Fossil Fern", "Copper Bell", "Lucky Acorn", "Glass Marble", "Founder's Coin", "Moon Pearl"]
                        .map((name, index) => ({ name, note: index < 5 ? "Artifact" : "Mineral", done: index % 3 !== 2 }))
                }
            ],
            achievements: [
                steamAchievement("Full Harvest", "Grow every crop at least once.", 16, 7.6),
                steamAchievement("Pillar of the Community", "Befriend everyone in town.", 57, 10.2),
                steamAchievement("Fishing for Compliments", "Catch 50 fish.", 118, 41.8),
                steamAchievement("Barn to Be Wild", "Build your first barn.", 236, 63.5),
                steamAchievement("Salt of the Earth", "Finish your first year.", 301, 35.9),
                steamAchievement("Green Thumb", "Harvest your first crop.", 412, 91.2)
            ]
        },
        {
            id: "square-one",
            title: "Square One",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/square-one.webp",
            heroUrl: "/demo/heroes/square-one.webp",
            genres: ["Sandbox", "Survival"],
            playtimeMinutes: 5280,
            lastPlayed: dateString(5),
            achievements: [
                steamAchievement("Thirty Nights", "Survive 30 nights in a row.", 5, 3.2),
                steamAchievement("Head in the Clouds", "Build higher than the clouds.", 71, 18.8),
                steamAchievement("Pacifist Mode", "Survive a night without hitting anything.", 152, 6.9),
                steamAchievement("Back to Square One", "Craft your first tool.", 498, 90.4),
                steamAchievement("Block Party", "Place 500 blocks.", null, 15.3, [340, 500]),
                steamAchievement("Rock Bottom", "Dig to the bottom of the world.", null, 4.7),
                steamAchievement("Petting Zoo", "Tame one of every animal.", null, 2.1)
            ]
        },
        {
            id: "starfall-covenant",
            title: "Starfall Covenant",
            platform: "playstation",
            otherPlatform: "",
            coverUrl: "/demo/starfall-covenant.webp",
            heroUrl: "/demo/heroes/starfall-covenant.webp",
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
            id: "partly-smitten",
            title: "Partly Smitten",
            platform: "xbox",
            otherPlatform: "",
            coverUrl: "/demo/partly-smitten.webp",
            heroUrl: "/demo/heroes/partly-smitten.webp",
            genres: ["Simulation"],
            achievements: [
                xboxAchievement("Smooth Talker", "Finish a date without one awkward answer.", 3, 50),
                xboxAchievement("Mist Opportunities", "Go on 10 dates with Fog.", 44, 25),
                xboxAchievement("Heat Wave", "Max out your bond with Summer.", 176, 25),
                xboxAchievement("First Forecast", "Say hello to your first weather.", 623, 10),
                xboxAchievement("Four Seasons", "Go on a date with every season.", null, 75),
                xboxAchievement("Eye of the Storm", "Get the happy ending with Hurricane.", null, 100)
            ]
        },
        {
            id: "loan-shark-island",
            title: "Loan Shark Island",
            platform: "nintendo",
            otherPlatform: "",
            coverUrl: "/demo/loan-shark-island.webp",
            heroUrl: "/demo/heroes/loan-shark-island.webp",
            genres: ["Casual"],
            achievements: [
                achievement("Five-Star Island", "Earn a perfect island rating.", 23, { notes: "It was the flowers. It was always the flowers." }),
                achievement("Good Neighbors", "Have the same neighbor visit 10 times.", 133),
                achievement("Moving Day", "Move into your tent.", 760),
                achievement("Debt Free", "Pay back every single loan.", null)
            ]
        },
        {
            id: "iron-caravan",
            title: "Iron Caravan",
            platform: "steam",
            otherPlatform: "",
            coverUrl: "/demo/iron-caravan.webp",
            heroUrl: "/demo/heroes/iron-caravan.webp",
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
        openGoal("goal-bugs", "Catalog 50 bugs", "lawn-order", ["Collection"], { target: 50, progress: 38 }),
        achievementGoal("goal-catches", "Strange Catches", "reel-bad-idea", ["Exploration"]),
        openGoal("goal-ending", "See every ending", "reel-bad-idea", ["Story"], { target: 4, progress: 2 }),
        achievementGoal("goal-seasons", "Four Seasons", "partly-smitten", ["Story"]),
        openGoal("goal-hard", "Survive a night on Hard", "square-one", ["Challenge"]),
        openGoal("goal-backlog", "Start one game from the backlog", "", ["Backlog"]),
        openGoal("goal-weapon", "Forge a legendary weapon", "starfall-covenant", ["Story"], { completedDaysAgo: 19 }),
        openGoal("goal-nights", "Survive 30 nights", "square-one", ["Challenge"], { target: 30, progress: 30, completedDaysAgo: 5 }),
        openGoal("goal-orchard", "Plant a full orchard", "turnip-for-what", ["Cozy"], { target: 24, progress: 24, completedDaysAgo: 18 })
    ];

    const sessions = [
        session("session-8", 1, 125, ["reel-bad-idea"], ["goal-catches", "goal-ending"], [
            { gameId: "reel-bad-idea", text: "Made it to dawn on the last drop of lantern oil. Three cursed catches to go, and I swear something followed the boat home." }
        ], ["goal-catches", "goal-ending"], [demoShot("reel-bad-idea-dawn"), demoShot("reel-bad-idea-circling")]),
        session("session-7", 3, 55, ["partly-smitten"], ["goal-seasons"], [
            { gameId: "partly-smitten", text: "Fog finally opened up about why it's always so distant. I didn't pick the joke answer. Growth." }
        ]),
        session("session-6", 5, 160, ["square-one"], ["goal-nights"], [
            { gameId: "square-one", text: "Night 30. The house is mostly holes now, but it's my holes." }
        ], [], [demoShot("square-one-night-30")]),
        session("session-5", 8, 190, ["starfall-covenant"], [], [
            { gameId: "starfall-covenant", text: "Finished the story. I'm not ready to talk about the ending." }
        ]),
        session("session-4", 12, 95, ["reel-bad-idea", "lawn-order"], ["goal-bugs"]),
        session("session-3", 19, 140, ["starfall-covenant"], ["goal-weapon"], [
            { gameId: "starfall-covenant", text: "Spent the whole evening hunting star iron. Worth it." }
        ]),
        session("session-9", 26, 85, ["loan-shark-island"], [], [
            { gameId: "loan-shark-island", text: "Paid off the boat loan and immediately took out a bigger one for a bridge. This is how they get you." }
        ]),
        session("session-2", 41, 110, ["lawn-order"], ["goal-bugs"]),
        session("session-1", 71, 150, ["square-one"], [])
    ];

    const journalEntries = [
        { ...journalEntry("entry-6", 0, "lawn-order", "Beat the garden spider without getting hit once. Screamed the entire time."), screenshots: [demoShot("lawn-order-spider-win")] },
        journalEntry("entry-5", 6, "reel-bad-idea", "The lighthouse keeper has been leaving the light on for me this whole time. I only just noticed."),
        journalEntry("entry-4", 14, "turnip-for-what", "Rainy day in town, so I reorganised every single chest. Very satisfying."),
        journalEntry("entry-3", 23, "loan-shark-island", "Perfect island rating. Even the grumpy frog next door said it was \"fine\"."),
        journalEntry("entry-2", 48, "partly-smitten", "Told Drizzle I liked its new look. It's the same rain. That's just love."),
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

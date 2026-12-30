import express from "express";
import { findProgressStat, findTargetInDescription } from "../src/progressMatch.js";
import { addAuthRoutes } from "./auth.js";
import { addDataRoutes } from "./data.js";
import { addScreenshotRoutes } from "./screenshots.js";

const app = express();
// Hosting services pick the port themselves through PORT; on this computer it stays 3001
const port = process.env.PORT || 3001;

addAuthRoutes(app);
addDataRoutes(app);
addScreenshotRoutes(app);

async function findCoverUrl(appId) {
    const simpleUrl = "https://cdn.cloudflare.steamstatic.com/steam/apps/" + appId + "/header.jpg";

    try {
        const simpleResponse = await fetch(simpleUrl, { method: "HEAD" });
        if (simpleResponse.ok) {
            return simpleUrl;
        }

        const storeResponse = await fetch("https://store.steampowered.com/api/appdetails?filters=basic&appids=" + appId);
        if (!storeResponse.ok) {
            return "";
        }

        const storeData = await storeResponse.json();
        return storeData?.[appId]?.data?.header_image || "";
    } catch {
        return simpleUrl;
    }
}

async function findHeroUrls(appIds) {
    const heroUrls = {};

    for (let index = 0; index < appIds.length; index += 50) {
        const chunk = appIds.slice(index, index + 50);
        const input = {
            ids: chunk.map((appId) => ({ appid: appId })),
            context: { language: "english", country_code: "US" },
            data_request: { include_assets: true }
        };

        try {
            const storeResponse = await fetch(
                "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=" + encodeURIComponent(JSON.stringify(input))
            );
            if (!storeResponse.ok) {
                continue;
            }

            const storeData = await storeResponse.json();
            for (const item of storeData.response?.store_items || []) {
                const assets = item.assets;
                if (assets?.library_hero && assets.asset_url_format) {
                    heroUrls[item.appid] = "https://shared.akamai.steamstatic.com/store_item_assets/"
                        + assets.asset_url_format.replace("${FILENAME}", assets.library_hero);
                }
            }
        } catch {
            continue;
        }
    }

    return heroUrls;
}

// A Steam time (seconds since 1970) as the day it was for the player, e.g. "2026-12-27". The browser sends its timezone
// (e.g. "America/Chicago"), since the server's clock is UTC: an evening unlock would otherwise land on the next day.
// Without a timezone, or with one that doesn't exist, it uses the server's clock
function steamDay(seconds, timeZone) {
    const date = new Date(seconds * 1000);
    try {
        return date.toLocaleDateString("en-CA", { timeZone: timeZone });
    } catch {
        return date.toLocaleDateString("en-CA");
    }
}

app.get("/api/steam/games", async (request, response) => {
    const params = new URLSearchParams({
        key: process.env.STEAM_API_KEY,
        steamid: request.query.steamId,
        include_appinfo: "true",
        include_played_free_games: "true"
    });

    const steamResponse = await fetch("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?" + params);

    if (!steamResponse.ok) {
        response.status(502).json({ error: "Steam request failed" });
        return;
    }

    const data = await steamResponse.json();
    const ownedGames = data.response.games || [];

    const recentResponse = await fetch("https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?" + params);
    const recentData = recentResponse.ok ? await recentResponse.json() : {};
    const familyGames = (recentData.response?.games || []).filter((recentGame) =>
        !ownedGames.some((ownedGame) => ownedGame.appid === recentGame.appid)
    );

    const steamGames = [...ownedGames, ...familyGames];

    const heroUrls = await findHeroUrls(steamGames.map((steamGame) => steamGame.appid));

    const games = await Promise.all(steamGames.map(async (steamGame) => ({
        steamAppId: steamGame.appid,
        title: steamGame.name.trim(),
        playtimeMinutes: steamGame.playtime_forever,
        lastPlayed: steamGame.rtime_last_played > 0
            ? steamDay(steamGame.rtime_last_played, request.query.timeZone)
            : null,
        coverUrl: await findCoverUrl(steamGame.appid),
        heroUrl: heroUrls[steamGame.appid] || null
    })));

    response.json(games);
});

async function getRarity(appId) {
    try {
        const rarityResponse = await fetch("https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v0002/?gameid=" + appId);
        if (!rarityResponse.ok) {
            return {};
        }

        const rarityData = await rarityResponse.json();
        const rarity = {};
        for (const achievement of rarityData.achievementpercentages?.achievements || []) {
            rarity[achievement.name] = Number(achievement.percent);
        }

        return rarity;
    } catch {
        return {};
    }
}

async function getStats(params, schemaData) {
    const schemaStats = schemaData.game?.availableGameStats?.stats || [];
    if (schemaStats.length === 0) {
        return [];
    }

    const userResponse = await fetch("https://api.steampowered.com/ISteamUserStats/GetUserStatsForGame/v2/?" + params);
    const userData = userResponse.ok ? await userResponse.json() : {};
    const userStats = userData.playerstats?.stats || [];

    return schemaStats.map((schemaStat) => {
        const userStat = userStats.find((stat) => stat.name === schemaStat.name);

        return {
            name: schemaStat.name,
            displayName: schemaStat.displayName || schemaStat.name,
            value: userStat ? userStat.value : 0
        };
    });
}

// Steam's game schema leaves out the description of hidden (spoiler) achievements, e.g. BURG.L Flipper in Grounded.
// This other Steam list has them: { NEW_ACHIEVEMENT_1_0: "Save BURG.L after the Oak Tree Lab explosion", ... }.
// Only extra text, so if Steam doesn't answer the sync carries on without it
async function getHiddenDescriptions(appId) {
    try {
        const params = new URLSearchParams({ key: process.env.STEAM_API_KEY, appid: appId, language: "english" });
        const hiddenResponse = await fetch("https://api.steampowered.com/IPlayerService/GetGameAchievements/v1/?" + params);
        if (!hiddenResponse.ok) {
            return {};
        }
        const hiddenData = await hiddenResponse.json();
        const descriptions = {};
        for (const achievement of hiddenData.response?.achievements || []) {
            if (achievement.localized_desc) {
                descriptions[achievement.internal_name] = achievement.localized_desc;
            }
        }
        return descriptions;
    } catch {
        return {};
    }
}

app.get("/api/steam/achievements", async (request, response) => {
    const params = new URLSearchParams({
        key: process.env.STEAM_API_KEY,
        steamid: request.query.steamId,
        appid: request.query.appId
    });

    // Asked for at the same time rather than one after another: these don't depend on each other.
    // The schema request can't fail out loud (null instead), since nothing may be waiting on it if the player one fails
    const schemaRequest = fetch("https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/?" + params).catch(() => null);
    const rarityRequest = getRarity(request.query.appId);
    const playerResponse = await fetch("https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?" + params);

    // Only "Requested app has no stats" really means the game has no achievements. Anything else (Steam blocking us
    // for too many requests, a private profile, Steam being down) is a failure, and is reported as one: answering
    // "no achievements" would make the sync wipe the ones already saved
    if (!playerResponse.ok) {
        const body = await playerResponse.text();
        if (/no stats/i.test(body)) {
            response.json({ achievements: [], stats: [] });
            return;
        }

        const reason = /not public/i.test(body) ? "private" : "busy";
        response.status(502).json({ error: reason });
        return;
    }

    const schemaResponse = await schemaRequest;
    if (!schemaResponse || !schemaResponse.ok) {
        response.status(502).json({ error: "busy" });
        return;
    }
    const playerData = await playerResponse.json();
    const schemaData = await schemaResponse.json();
    const playerAchievements = playerData.playerstats.achievements || [];
    const schemaAchievements = schemaData.game.availableGameStats?.achievements || [];
    // These two need the schema first, so they go together once it's in
    const [stats, hiddenDescriptions, rarity] = await Promise.all([
        getStats(params, schemaData),
        schemaAchievements.some((achievement) => achievement.hidden === 1 && !achievement.description)
            ? getHiddenDescriptions(request.query.appId)
            : {},
        rarityRequest
    ]);

    const achievements = schemaAchievements.map((schemaAchievement) => {
        const playerAchievement = playerAchievements.find((achievement) => achievement.apiname === schemaAchievement.name);
        const earned = playerAchievement ? playerAchievement.achieved === 1 : false;

        const achievement = {
            steamApiName: schemaAchievement.name,
            name: schemaAchievement.displayName,
            description: schemaAchievement.description || hiddenDescriptions[schemaAchievement.name] || "",
            hidden: schemaAchievement.hidden === 1,
            source: "steam",
            gamerscore: null,
            trophyTier: null,
            iconUrl: schemaAchievement.icon.replace("https://steamcdn-a.akamaihd.net/steamcommunity/public/images/", "https://shared.akamai.steamstatic.com/community_assets/images/"),
            earned: earned,
            earnedDate: earned ? steamDay(playerAchievement.unlocktime, request.query.timeZone) : null,
            rarity: rarity[schemaAchievement.name] ?? null
        };

        const progressStat = earned ? null : findProgressStat(achievement, stats);

        return {
            ...achievement,
            progressStat: progressStat ? progressStat.name : null,
            progressTarget: progressStat ? findTargetInDescription(achievement.description) : null,
            progressValue: progressStat ? progressStat.value : null
        };
    });

    response.json({ achievements: achievements, stats: stats });
});

app.get("/api/steam/genres", async (request, response) => {
    const appIds = String(request.query.appIds || "").split(",").filter((appId) => appId);
    const genres = {};

    for (const appId of appIds) {
        try {
            const storeResponse = await fetch("https://store.steampowered.com/api/appdetails?filters=genres&appids=" + appId);
            if (storeResponse.status === 429) {
                break;
            }

            if (!storeResponse.ok) {
                continue;
            }

            const storeData = await storeResponse.json();
            genres[appId] = (storeData?.[appId]?.data?.genres || []).map((genre) => genre.description);
        } catch {
            continue;
        }
    }

    response.json(genres);
});

// Online, this one server also hands out the built website (npm run build makes the dist folder).
// Any address that isn't a file or an /api route gets index.html, so React's router can show the right page
const distFolder = new URL("../dist", import.meta.url).pathname;
// index.html and version.json are checked with the server every time, so a new build is never stuck behind an old copy.
// The files in /assets have the build's fingerprint in their names, so they can be kept for good
const alwaysCheck = "no-cache";
app.use(express.static(distFolder, {
    setHeaders(response, filePath) {
        if (filePath.endsWith(".html") || filePath.endsWith("version.json") || filePath.endsWith("sw.js")) {
            response.setHeader("Cache-Control", alwaysCheck);
        } else if (filePath.includes("/assets/")) {
            response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
    },
}));
app.get("/{*page}", (request, response) => {
    response.setHeader("Cache-Control", alwaysCheck);
    response.sendFile("index.html", { root: distFolder });
});

app.listen(port, () => {
    console.log("Playdex server running on http://localhost:" + port);
});

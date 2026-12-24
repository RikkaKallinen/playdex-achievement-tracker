const recentDays = 3;

// How much a game had been played when its achievements were last fetched, e.g. { playtimeMinutes: 1260, lastPlayed: "2026-12-19" }
function playAt(steamGame) {
    return { playtimeMinutes: steamGame.playtimeMinutes, lastPlayed: steamGame.lastPlayed };
}

// The quick sync only fetches achievements for games played since their achievements were last fetched (and new ones).
// Games synced before Playdex remembered this go by their saved play time instead
export function needsAchievementCheck(games, steamGame) {
    const saved = games.find((game) => isSameGame(game, steamGame));
    if (!saved) {
        return true;
    }

    // Played in the last 3 days (lastPlayed is e.g. "2026-12-23"): always checked, whatever the play time says. An older
    // sync may have saved its hours without getting its achievements, and Steam can be slow to update hours
    if (steamGame.lastPlayed && Date.now() - new Date(steamGame.lastPlayed).getTime() < recentDays * 24 * 60 * 60 * 1000) {
        return true;
    }

    const last = saved.achievementsSynced || playAt(saved);
    return last.playtimeMinutes !== steamGame.playtimeMinutes || last.lastPlayed !== steamGame.lastPlayed;
}

export function mergeSteamGames(games, steamGames) {
    const updatedGames = games.map((game) => {
        const steamMatch = steamGames.find((steamGame) => isSameGame(game, steamGame));
        if (!steamMatch) {
            return game;
        }

        return {
            ...game,
            steamAppId: steamMatch.steamAppId,
            playtimeMinutes: steamMatch.playtimeMinutes,
            lastPlayed: steamMatch.lastPlayed,
            coverUrl: game.coverUrl || steamMatch.coverUrl,
            genres: steamMatch.genres || game.genres,
            heroUrl: steamMatch.heroUrl !== undefined ? steamMatch.heroUrl : game.heroUrl,
            // Achievements that didn't load this time keep the play time of their last check, so the next sync asks again
            achievementsSynced: steamMatch.achievements ? playAt(steamMatch) : game.achievementsSynced || playAt(game),
            achievements: steamMatch.achievements
                ? mergeAchievements(game.achievements, steamMatch.achievements, steamMatch.stats)
                : game.achievements
        };
    });

    const newGames = steamGames
        .filter((steamGame) => !games.some((game) => isSameGame(game, steamGame)))
        .map((steamGame) => ({
            id: crypto.randomUUID(),
            title: steamGame.title,
            platform: "steam",
            otherPlatform: "",
            coverUrl: steamGame.coverUrl,
            steamAppId: steamGame.steamAppId,
            playtimeMinutes: steamGame.playtimeMinutes,
            lastPlayed: steamGame.lastPlayed,
            genres: steamGame.genres,
            heroUrl: steamGame.heroUrl,
            ...(steamGame.achievements ? { achievementsSynced: playAt(steamGame) } : {}),
            achievements: steamGame.achievements || []
        }));

    return [...updatedGames, ...newGames];
}

function isSameGame(game, steamGame) {
    if (game.steamAppId) {
        return game.steamAppId === steamGame.steamAppId;
    }

    return game.platform === "steam" && game.title.toLowerCase() === steamGame.title.toLowerCase();
}

function mergeAchievements(existingAchievements, steamAchievements, stats) {
    const synced = steamAchievements.map((steamAchievement) => {
        const existing = existingAchievements.find((achievement) =>
            achievement.steamApiName === steamAchievement.steamApiName || achievement.name === steamAchievement.name
        );

        if (!existing) {
            return steamAchievement;
        }

        const merged = { ...existing, ...steamAchievement };
        if (existing.progressPicked) {
            merged.progressStat = existing.progressStat;
            merged.progressTarget = existing.progressTarget;
            merged.progressValue = existing.progressValue;
        }

        if (merged.progressStat && stats) {
            const stat = stats.find((stat) => stat.name === merged.progressStat);
            merged.progressValue = stat ? stat.value : 0;
        }

        return merged;
    });

    const manualOnly = existingAchievements.filter((achievement) =>
        achievement.source !== "steam" && !steamAchievements.some((steamAchievement) => steamAchievement.name === achievement.name)
    );

    return [...synced, ...manualOnly];
}

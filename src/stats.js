import { trophyTiers } from "./data";

export function countAchievements(games) {
    const achievements = games.flatMap((game) => game.achievements);

    return {
        unlocked: achievements.filter((achievement) => achievement.earned).length,
        total: achievements.length
    };
}

// How long a session lasted in minutes: timed ones from start to end minus pauses, logged-later ones from what was typed.
// null when it's not known
export function sessionMinutes(session) {
    if (session.startedAt && session.endedAt) {
        return Math.round((session.endedAt - session.startedAt - (session.pausedMs || 0)) / 60000);
    }
    return session.minutes || null;
}

// Minutes of finished Playdex sessions with one game, e.g. for Nintendo games, which have no play time from an API.
// A session with two games counts half for each, the same as the recaps
export function sessionMinutesForGame(sessions, gameId) {
    let total = 0;
    for (const session of sessions.filter((session) => session.ended)) {
        const gameIds = new Set([...(session.gameIds || []), ...(session.summaries || []).map((summary) => summary.gameId)]);
        if (gameIds.has(gameId)) {
            total += (sessionMinutes(session) || 0) / gameIds.size;
        }
    }
    return Math.round(total);
}

export function countGamerscore(games) {
    const achievements = games.flatMap((game) => game.achievements);
    const earnedAchievements = achievements.filter((achievement) => achievement.earned);

    return {
        earned: earnedAchievements.reduce((sum, achievement) => sum + (achievement.gamerscore || 0), 0),
        total: achievements.reduce((sum, achievement) => sum + (achievement.gamerscore || 0), 0)
    };
}

export function countTrophies(games) {
    const earnedAchievements = games
        .flatMap((game) => game.achievements)
        .filter((achievement) => achievement.earned);

    return Object.keys(trophyTiers).map((tier) => ({
        tier: tier,
        name: trophyTiers[tier],
        count: earnedAchievements.filter((achievement) => achievement.trophyTier === tier).length
    }));
}
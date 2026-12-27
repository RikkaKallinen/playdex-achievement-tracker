import { buildJournalFeed } from "./journalFeed";
import { getMainGenre } from "./summaryStats";

function toDateString(date) {
    return date.toLocaleDateString("en-CA");
}

export const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const shortMonths = monthNames.map((name) => name.slice(0, 3));

// One period, counted back from today: 0 is the one we're in now, 1 the one before, and so on.
// e.g. getRecapPeriod("week", 1) on Sat Dec 26 → { id: "week-2026-12-14", start: "2026-12-14", end: "2026-12-20", label: "Dec 14–20", done: true }
export function getRecapPeriod(kind, back, today = new Date()) {
    let start;
    let end;
    let label;

    if (kind === "week") {
        const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) - back * 7);
        const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
        start = monday;
        end = sunday;
        label = shortMonths[monday.getMonth()] + " " + monday.getDate() + "–"
            + (sunday.getMonth() === monday.getMonth() ? "" : shortMonths[sunday.getMonth()] + " ") + sunday.getDate();
    } else if (kind === "month") {
        start = new Date(today.getFullYear(), today.getMonth() - back, 1);
        end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
        label = monthNames[start.getMonth()] + " " + start.getFullYear();
    } else {
        start = new Date(today.getFullYear() - back, 0, 1);
        end = new Date(start.getFullYear(), 11, 31);
        label = String(start.getFullYear());
    }

    return {
        id: kind + "-" + toDateString(start),
        kind: kind,
        start: toDateString(start),
        end: toDateString(end),
        label: label,
        done: toDateString(end) < toDateString(today)
    };
}

function sessionMinutes(item) {
    return typeof item.minutes === "number" && item.minutes > 0 ? item.minutes : 0;
}

// Everything a recap shows for one period, or null if nothing happened in it
export function buildRecap(data, period) {
    const feed = buildJournalFeed(data);
    const items = feed.filter((item) => item.date >= period.start && item.date <= period.end);
    if (items.length === 0) {
        return null;
    }

    const sessions = items.filter((item) => item.type === "session");
    const unlockCards = items.filter((item) => item.type === "unlocks");
    const goals = items.filter((item) => item.type === "goal");
    const entries = items.filter((item) => item.type === "entry");

    // Play time comes from sessions (Steam only gives lifetime hours). A session with two games counts half for each
    const minutesByGame = new Map();
    for (const session of sessions) {
        for (const game of session.games) {
            minutesByGame.set(game, (minutesByGame.get(game) || 0) + sessionMinutes(session) / session.games.length);
        }
    }

    const unlocks = unlockCards.flatMap((card) => card.achievements.map((achievement) => ({ game: card.game, achievement: achievement, date: card.date })));
    const unlocksByGame = new Map();
    for (const unlock of unlocks) {
        unlocksByGame.set(unlock.game, (unlocksByGame.get(unlock.game) || 0) + 1);
    }

    // Top game: most session time, or most unlocks if no sessions were timed
    const ranked = [...new Set([...minutesByGame.keys(), ...unlocksByGame.keys()])]
        .map((game) => ({ game: game, minutes: Math.round(minutesByGame.get(game) || 0), unlocks: unlocksByGame.get(game) || 0 }))
        .sort((a, b) => b.minutes - a.minutes || b.unlocks - a.unlocks);

    const rarest = unlocks
        .filter((unlock) => typeof unlock.achievement.rarity === "number")
        .sort((a, b) => a.achievement.rarity - b.achievement.rarity)[0] || null;

    // A favorite piece of writing: the longest story from the period that still fits on a card
    const writing = [
        ...entries.map((entry) => ({ text: entry.text, game: entry.game })),
        ...sessions.flatMap((session) => session.summaries.map((summary) => ({ text: summary.text, game: summary.game }))),
        ...unlockCards.flatMap((card) => (card.dayNotes || []).map((note) => ({ text: note.text, game: card.game }))),
        ...unlocks.filter((unlock) => unlock.achievement.notes).map((unlock) => ({ text: unlock.achievement.notes, game: unlock.game }))
    ].filter((piece) => piece.text && piece.text.trim());
    const story = writing.filter((piece) => piece.text.length <= 220).sort((a, b) => b.text.length - a.text.length)[0]
        || (writing[0] ? { ...writing[0], text: writing[0].text.slice(0, 217).trimEnd() + "…" } : null);

    // Screenshots with the game and day they're from, for the "moment" card
    const screenshots = items.flatMap((item) => [
        ...(item.screenshots || []),
        ...(item.dayNotes || []).flatMap((note) => note.screenshots || [])
    ].map((shot) => ({ id: shot.id, game: item.game || (item.games || [])[0] || null, date: item.date })));

    // Monday to Sunday: minutes of sessions on each weekday. Only sessions say for sure when you played
    const weekdays = [0, 0, 0, 0, 0, 0, 0];
    for (const session of sessions) {
        weekdays[(new Date(session.date + "T00:00").getDay() + 6) % 7] += sessionMinutes(session);
    }

    // The day with the most unlocks, and which game most of them came from
    const unlocksByDay = new Map();
    for (const unlock of unlocks) {
        unlocksByDay.set(unlock.date, [...(unlocksByDay.get(unlock.date) || []), unlock]);
    }
    const [bestDate, bestDayUnlocks] = [...unlocksByDay].sort((a, b) => b[1].length - a[1].length)[0] || [null, []];
    const biggestDay = bestDayUnlocks.length >= 2
        ? { date: bestDate, count: bestDayUnlocks.length, game: mostCommonGame(bestDayUnlocks) }
        : null;

    // Games finished (every achievement earned) with the last one earned in the period, and games whose very first
    // unlock was in the period
    const inPeriod = (date) => date >= period.start && date <= period.end;
    const completedGames = [];
    const newGames = [];
    for (const game of data.games) {
        const dates = game.achievements.filter((achievement) => achievement.earned && achievement.earnedDate).map((achievement) => achievement.earnedDate).sort();
        if (dates.length === 0) {
            continue;
        }
        if (dates.length === game.achievements.length && inPeriod(dates[dates.length - 1])) {
            completedGames.push(game);
        }
        if (inPeriod(dates[0])) {
            newGames.push(game);
        }
    }

    // Main genres, weighted by how many unlocks each game got: { name: "Roguelike", share: 45 } means 45% of the unlocks
    const genreUnlocks = new Map();
    for (const [game, count] of unlocksByGame) {
        const genre = getMainGenre(game);
        if (genre && genre !== "Other") {
            genreUnlocks.set(genre, (genreUnlocks.get(genre) || 0) + count);
        }
    }
    const genreTotal = [...genreUnlocks.values()].reduce((sum, count) => sum + count, 0);
    const genres = [...genreUnlocks]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, count]) => ({ name: name, share: Math.round((count / genreTotal) * 100) }));

    // For a year: unlocks in each month, January to December
    const months = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const unlock of unlocks) {
        months[Number(unlock.date.slice(5, 7)) - 1] += 1;
    }

    // The same totals for the period before (November for December, 2025 for 2026), to compare against
    const previousPeriod = getRecapPeriod(period.kind, 1, new Date(period.start + "T00:00"));
    const previousItems = feed.filter((item) => item.date >= previousPeriod.start && item.date <= previousPeriod.end);
    const previousSessions = previousItems.filter((item) => item.type === "session");
    const previousUnlockCards = previousItems.filter((item) => item.type === "unlocks");
    const previous = {
        label: previousPeriod.label,
        unlocks: previousUnlockCards.reduce((total, card) => total + card.achievements.length, 0),
        minutes: Math.round(previousSessions.reduce((total, session) => total + sessionMinutes(session), 0)),
        games: new Set([...previousSessions.flatMap((session) => session.games), ...previousUnlockCards.map((card) => card.game)]).size
    };

    const longestSession = sessions.reduce((longest, session) => (sessionMinutes(session) > sessionMinutes(longest || {}) ? session : longest), null);

    return {
        period: period,
        minutes: Math.round(sessions.reduce((total, session) => total + sessionMinutes(session), 0)),
        sessionCount: sessions.length,
        longestSession: longestSession && sessionMinutes(longestSession) > 0 ? longestSession : null,
        gameCount: ranked.length,
        topGames: ranked.slice(0, 3),
        // Every game from the period, top game first, for the cover collages
        games: ranked.map((entry) => entry.game),
        unlockCount: unlocks.length,
        unlocks: unlocks,
        rarest: rarest,
        rareCount: unlocks.filter((unlock) => typeof unlock.achievement.rarity === "number" && unlock.achievement.rarity < 10).length,
        ultraRareCount: unlocks.filter((unlock) => typeof unlock.achievement.rarity === "number" && unlock.achievement.rarity < 5).length,
        biggestDay: biggestDay,
        completedGames: completedGames,
        newGames: newGames,
        genres: genres,
        months: months,
        previous: previous,
        goals: goals,
        story: story,
        screenshots: screenshots.slice(0, 6),
        weekdays: weekdays
    };
}

// Every recap there is, grouped by year, newest first: each year's own recap plus its months.
// e.g. [{ year: (2026 recap), months: [(December 2026), (November 2026), ...] }, { year: (2025 recap), months: [...] }]
export function listRecapsByYear(data, today = new Date()) {
    const dates = buildJournalFeed(data).map((item) => item.date).sort();
    if (dates.length === 0) {
        return [];
    }

    const firstYear = Number(dates[0].slice(0, 4));
    const years = [];
    for (let back = 0; back <= today.getFullYear() - firstYear; back++) {
        const yearRecap = buildRecap(data, getRecapPeriod("year", back, today));
        if (!yearRecap) {
            continue;
        }

        const months = [];
        for (let month = 11; month >= 0; month--) {
            const monthsBack = back * 12 + today.getMonth() - month;
            if (monthsBack < 0) {
                continue;
            }
            const monthRecap = buildRecap(data, getRecapPeriod("month", monthsBack, today));
            if (monthRecap) {
                months.push(monthRecap);
            }
        }
        years.push({ year: yearRecap, months: months });
    }
    return years;
}

// The game that shows up most in a list of unlocks
function mostCommonGame(unlocks) {
    const counts = new Map();
    for (const unlock of unlocks) {
        counts.set(unlock.game, (counts.get(unlock.game) || 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

// "2h 15m", "45m"
export function formatMinutes(minutes) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) {
        return rest + "m";
    }
    return rest === 0 ? hours + "h" : hours + "h " + rest + "m";
}

export const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// A fun way to picture play time: "about 3 movies' worth" (2 hours each) or "about 5 sitcom episodes" (22 minutes each)
export function compareMinutes(minutes) {
    if (minutes >= 120) {
        const movies = Math.round(minutes / 120);
        return "That's about " + movies + (movies === 1 ? " movie's" : " movies'") + " worth";
    }
    const episodes = Math.max(1, Math.round(minutes / 22));
    return "That's about " + episodes + (episodes === 1 ? " sitcom episode" : " sitcom episodes");
}

// The wide artwork for a game: its own banner, Steam's library banner, or else its cover
export function bannerFor(game) {
    if (game.heroUrl) {
        return game.heroUrl;
    }
    if (game.heroUrl === undefined && game.steamAppId) {
        return "https://cdn.cloudflare.steamstatic.com/steam/apps/" + game.steamAppId + "/library_hero.jpg";
    }
    return game.coverUrl || null;
}

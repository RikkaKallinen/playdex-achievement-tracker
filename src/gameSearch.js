// Finding games by a few typed letters, for every game search box in Playdex.
// Capitals, punctuation and ® ™ are ignored, every typed word only has to start a word of the title (in any order),
// and the best matches come first. e.g. "hol sil" finds "Hollow Knight: Silksong", "civ" finds "Sid Meier's Civilization® V",
// and "botw" finds "The Legend of Zelda: Breath of the Wild" by its first letters

// "Sid Meier's Civilization® V" → ["sid", "meiers", "civilization", "v"]
function words(text) {
    return text
        .toLowerCase()
        .replace(/[®™'’]/g, "")
        .replace(/&/g, " and ")
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word);
}

// How well a title matches what was typed: lower is better, null is no match
function score(titleWords, typedWords) {
    if (titleWords.length === 0) {
        return null;
    }

    const title = titleWords.join(" ");
    const typed = typedWords.join(" ");
    const initials = titleWords.map((word) => word[0]).join("");
    const squashed = titleWords.join("");

    if (title.startsWith(typed)) {
        return 0;
    }
    if (typedWords.every((typedWord) => titleWords.some((word) => word.startsWith(typedWord)))) {
        // Words that start the title, or come in the typed order, rank a little higher
        return titleWords[0].startsWith(typedWords[0]) ? 1 : 2;
    }
    if (typed.length >= 2 && initials.includes(typedWords.join(""))) {
        return 3;
    }
    // Letters in the middle of a word or typed without spaces, e.g. "silk" or "hollowknight" (3 letters or more, since
    // shorter ones turn up inside almost every title)
    if (typedWords.join("").length >= 3 && squashed.includes(typedWords.join(""))) {
        return 4;
    }
    return null;
}

// The games matching typed, best first. Ties go to the game played most recently, then A–Z.
// With nothing typed, every game comes back in the order given
export function searchGames(games, typed) {
    const typedWords = words(typed);
    if (typedWords.length === 0) {
        return games;
    }

    return games
        .map((game) => ({ game: game, score: score(words(game.title), typedWords) }))
        .filter((match) => match.score !== null)
        .sort((a, b) =>
            a.score - b.score
            || (b.game.lastPlayed || "").localeCompare(a.game.lastPlayed || "")
            || a.game.title.localeCompare(b.game.title)
        )
        .map((match) => match.game);
}

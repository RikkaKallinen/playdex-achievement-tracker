import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { listWords } from "./data";
import { cleanDescription, formatRarity } from "./summaryStats";

// How close a locked achievement is by its Steam counter, 0 to 1 (0 when it has none)
function progressOf(achievement) {
    return achievement.progressStat && achievement.progressTarget > 0
        ? Math.min(1, (achievement.progressValue || 0) / achievement.progressTarget)
        : 0;
}

// One game's achievements to look through on the Session page: name, description (spoilers stay covered until asked),
// rarity and Steam progress. Locked ones come first, the closest and most common at the top, and each can be made a
// goal for the session. onPick(achievement, existingGoal) gets the achievement's goal if it already has one
function SessionAchievements({ game, goals, sessionGoalIds, onPick }) {
    const [filter, setFilter] = useState("");
    const [showUnlocked, setShowUnlocked] = useState(false);
    const [revealed, setRevealed] = useState([]);
    const words = listWords(game.platform);

    if (game.achievements.length === 0) {
        return null;
    }

    const lockedCount = game.achievements.filter((achievement) => !achievement.earned).length;
    const isCovered = (achievement) => achievement.hidden && !achievement.earned && !revealed.includes(achievement.name);
    const typed = filter.trim().toLowerCase();
    const shown = game.achievements
        .filter((achievement) => showUnlocked || !achievement.earned)
        .filter((achievement) => !typed
            || achievement.name.toLowerCase().includes(typed)
            || (!isCovered(achievement) && (achievement.description || "").toLowerCase().includes(typed)))
        .sort((a, b) =>
            Number(a.earned) - Number(b.earned)
            || progressOf(b) - progressOf(a)
            || (b.rarity ?? -1) - (a.rarity ?? -1)
        );

    return (
        <details className="session-achievements" open>
            <summary>
                <span className="session-achievements-title">{game.title}</span>
                <span className="stat-detail">{lockedCount} of {game.achievements.length} {words.items} left</span>
            </summary>

            <div className="session-achievements-controls">
                <input
                    type="search"
                    aria-label={"Filter " + game.title + " " + words.items}
                    placeholder={"Filter " + words.items + "..."}
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                />
                {lockedCount < game.achievements.length && (
                    <button
                        type="button"
                        className={showUnlocked ? "chip on" : "chip"}
                        aria-pressed={showUnlocked}
                        onClick={() => setShowUnlocked(!showUnlocked)}
                    >
                        Show unlocked ({game.achievements.length - lockedCount})
                    </button>
                )}
            </div>

            <ul className="session-achievement-list">
                {shown.length === 0 && (
                    <li className="stat-detail">{typed ? "Nothing matches \"" + filter.trim() + "\"" : "All done. Nice!"}</li>
                )}
                {shown.map((achievement) => {
                    const goal = goals.find((existing) =>
                        existing.type === "achievement" && existing.gameId === game.id && existing.achievementName === achievement.name
                    );
                    const inSession = goal && sessionGoalIds.includes(goal.id);
                    const progress = progressOf(achievement);

                    return (
                        <li key={achievement.name} className={achievement.earned ? "session-achievement unlocked" : "session-achievement"}>
                            <span className="session-achievement-icon" aria-hidden="true">
                                {achievement.iconUrl ? <img src={achievement.iconUrl} alt="" /> : achievement.earned ? "🏆" : "🔒"}
                            </span>
                            <div className="session-achievement-body">
                                <p className="session-achievement-name">{achievement.name}</p>
                                {isCovered(achievement) && achievement.description && (
                                    <p className="session-achievement-description achievement-hidden">
                                        Hidden achievement.{" "}
                                        <button type="button" className="link-button" onClick={() => setRevealed([...revealed, achievement.name])}>
                                            Show description
                                        </button>
                                    </p>
                                )}
                                {!isCovered(achievement) && achievement.description && (
                                    <p className="session-achievement-description">{cleanDescription(achievement.description)}</p>
                                )}
                                {(formatRarity(achievement.rarity) || progress > 0) && (
                                    <p className="session-achievement-meta">
                                        {formatRarity(achievement.rarity)}
                                        {formatRarity(achievement.rarity) && progress > 0 && " · "}
                                        {progress > 0 && achievement.progressValue + " / " + achievement.progressTarget}
                                    </p>
                                )}
                            </div>
                            {achievement.earned ? (
                                <span className="session-achievement-state"><Check size={14} aria-hidden="true" /> Unlocked</span>
                            ) : inSession ? (
                                <span className="session-achievement-state"><Check size={14} aria-hidden="true" /> Goal</span>
                            ) : (
                                <button
                                    type="button"
                                    className="button-quiet session-achievement-add"
                                    onClick={() => onPick(achievement, goal)}
                                    aria-label={"Make " + achievement.name + " a goal for this session"}
                                >
                                    <Plus size={14} aria-hidden="true" /> Goal
                                </button>
                            )}
                        </li>
                    );
                })}
            </ul>
        </details>
    );
}

export default SessionAchievements;

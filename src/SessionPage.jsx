import { useState } from "react";
import { Gamepad2, Pause, Play, Target, X, Zap } from "lucide-react";
import GoalCard from "./GoalCard";
import AddGoalForm from "./AddGoalForm";
import GamePicker from "./GamePicker";
import SessionTimer from "./SessionTimer";
import SessionAchievements from "./SessionAchievements";
import { CollectionPanel } from "./GameCollections";
import { getGoalStatus, groupGoalsByGame, makeAchievementGoal } from "./goalStatus";
import { formatDate } from "./formatDate";

function SessionPage({
    goals,
    games,
    activeSession,
    lastKeptGoalIds,
    onStartSession,
    onEndSession,
    onPauseSession,
    onResumeSession,
    onAddGoalToSession,
    onAddGameToSession,
    onRemoveGameFromSession,
    onAddNewGoal,
    onAddGoal,
    onToggleGoal,
    onDeleteGoal,
    onUpdateGoalProgress,
    onUpdateGoal,
    onUpdateGame
}) {
    const [pickedGoalIds, setPickedGoalIds] = useState(lastKeptGoalIds);
    const [pickedGameIds, setPickedGameIds] = useState([]);
    const [isEnding, setIsEnding] = useState(false);
    const [isAddingGoal, setIsAddingGoal] = useState(false);
    const [droppedGoalIds, setDroppedGoalIds] = useState([]);
    const [summaries, setSummaries] = useState({});
    const [justStarted, setJustStarted] = useState(false);
    const [goalGameKey, setGoalGameKey] = useState("");

    const activeGames = games.filter((game) => !game.deleted);
    const unfinishedGoals = goals.filter((goal) => !getGoalStatus(goal, games).completed);

    const sessionGoals = activeSession
        ? goals.filter((goal) => activeSession.goalIds.includes(goal.id))
        : [];
    const sessionGoalsDone = sessionGoals.filter((goal) => getGoalStatus(goal, games).completed).length;
    const unfinishedSessionGoals = sessionGoals.filter((goal) => !getGoalStatus(goal, games).completed);
    const progressSessionGoals = sessionGoals.filter((goal) => goal.target);
    const goalsToAdd = unfinishedGoals.filter((goal) => !sessionGoals.includes(goal));

    const goalGameIds = sessionGoals.map((goal) => goal.gameId).filter((gameId) => gameId);
    const sessionGameIds = activeSession ? [...new Set([...(activeSession.gameIds || []), ...goalGameIds])] : [];
    const sessionGames = games.filter((game) => sessionGameIds.includes(game.id));

    function toggleIn(list, setList, id) {
        if (list.includes(id)) {
            setList(list.filter((existingId) => existingId !== id));
        } else {
            setList([...list, id]);
        }
    }

    function handleStart() {
        const startingGoalIds = pickedGoalIds.filter((id) => unfinishedGoals.some((goal) => goal.id === id));
        onStartSession(startingGoalIds, pickedGameIds);
        setJustStarted(true);
        setPickedGoalIds([]);
        setPickedGameIds([]);
    }

    function handleFinish() {
        const keptGoalIds = unfinishedSessionGoals
            .map((goal) => goal.id)
            .filter((id) => !droppedGoalIds.includes(id));

        const summaryList = sessionGames
            .filter((game) => summaries[game.id] && summaries[game.id].trim() !== "")
            .map((game) => ({ gameId: game.id, text: summaries[game.id].trim() }));

        onEndSession(keptGoalIds, summaryList);
        setIsEnding(false);
        setDroppedGoalIds([]);
        setSummaries({});
        setPickedGoalIds(keptGoalIds);
    }

    function renderGoalGroups(goalList) {
        return groupGoalsByGame(goalList, games).map((group) => (
            <div key={group.key} className="goal-group">
                <h4 className="goal-group-title">
                    {group.title}
                    <span className="goal-group-count">{group.goals.length}</span>
                </h4>
                {group.goals.map((goal) => (
                    <GoalCard
                        key={goal.id}
                        goal={goal}
                        games={games}
                        goals={goals}
                        showGame={false}
                        onToggle={() => onToggleGoal(goal.id)}
                        onDelete={() => onDeleteGoal(goal.id)}
                        onProgressChange={(newProgress) => onUpdateGoalProgress(goal.id, newProgress)}
                        onSave={(changes) => onUpdateGoal(goal.id, changes)}
                    />
                ))}
            </div>
        ));
    }

    if (!activeSession) {
        const goalGroups = groupGoalsByGame(unfinishedGoals, games);
        const pickedGoals = unfinishedGoals.filter((goal) => pickedGoalIds.includes(goal.id));
        const openGroups = groupGoalsByGame(unfinishedGoals.filter((goal) => !pickedGoalIds.includes(goal.id)), games);
        const chosenGroup = openGroups.find((group) => group.key === goalGameKey);
        const pickedGames = activeGames.filter((game) => pickedGameIds.includes(game.id));

        return (
            <section>
                <h2>Session</h2>

                <div className="session-start">
                    <div className="session-start-intro">
                        <span className="journal-icon session-start-icon" aria-hidden="true"><Zap size={20} /></span>
                        <div>
                            <h3 className="session-start-title">Ready to play?</h3>
                            <p className="stat-detail">Add what you're playing and any goals to chase. Both are optional.</p>
                        </div>
                    </div>

                    <div className="session-start-row">
                        <p className="session-start-label"><Gamepad2 size={16} aria-hidden="true" /> Games</p>
                        <GamePicker
                            games={activeGames}
                            pickedIds={pickedGameIds}
                            onAdd={(gameId) => setPickedGameIds([...pickedGameIds, gameId])}
                            onRemove={(gameId) => setPickedGameIds(pickedGameIds.filter((id) => id !== gameId))}
                        />
                    </div>

                    {pickedGames.some((game) => game.achievements.length > 0) && (
                        <div className="session-start-achievements">
                            {pickedGames.map((game) => (
                                <SessionAchievements
                                    key={game.id}
                                    game={game}
                                    goals={goals}
                                    sessionGoalIds={pickedGoalIds}
                                    onPick={(achievement, existingGoal) => {
                                        // An achievement with a goal already just gets picked; otherwise its goal is made now
                                        const goal = existingGoal || makeAchievementGoal(game.id, achievement.name);
                                        if (!existingGoal) {
                                            onAddGoal(goal);
                                        }
                                        setPickedGoalIds([...pickedGoalIds, goal.id]);
                                    }}
                                />
                            ))}
                        </div>
                    )}

                    <div className="session-start-row">
                        <p className="session-start-label"><Target size={16} aria-hidden="true" /> Goals</p>
                        <div>
                            {goalGroups.length === 0 && (
                                <p className="stat-detail">No goals waiting. You can write one once you start.</p>
                            )}
                            {pickedGoals.length > 0 && (
                                <div className="game-picker">
                                    {pickedGoals.map((goal) => (
                                        <span key={goal.id} className="badge badge-game game-picker-pill">
                                            {goal.text}
                                            <button
                                                type="button"
                                                className="game-picker-remove"
                                                onClick={() => toggleIn(pickedGoalIds, setPickedGoalIds, goal.id)}
                                                aria-label={"Remove " + goal.text}
                                            >
                                                <X size={12} aria-hidden="true" />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}
                            {openGroups.length > 0 && (
                                <div className="goal-pick-selects">
                                    <select
                                        aria-label="Game"
                                        value={chosenGroup ? goalGameKey : ""}
                                        onChange={(event) => setGoalGameKey(event.target.value)}
                                    >
                                        <option value="">Pick a game</option>
                                        {openGroups.map((group) => (
                                            <option key={group.key} value={group.key}>{group.title} ({group.goals.length})</option>
                                        ))}
                                    </select>
                                    <select
                                        aria-label="Goal"
                                        value=""
                                        disabled={!chosenGroup}
                                        onChange={(event) => setPickedGoalIds([...pickedGoalIds, event.target.value])}
                                    >
                                        <option value="">Pick a goal</option>
                                        {chosenGroup && chosenGroup.goals.map((goal) => (
                                            <option key={goal.id} value={goal.id}>
                                                {goal.text}{goal.target ? " · " + goal.progress + " / " + goal.target : ""}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    </div>

                    <button type="button" className="session-start-button" onClick={handleStart}>
                        <Play size={18} aria-hidden="true" />
                        Start session
                    </button>
                </div>
            </section>
        );
    }

    if (isEnding) {
        return (
            <section className="session-wrapup">
                <h2>Wrap up the session</h2>

                {progressSessionGoals.length > 0 && (
                    <div className="session-panel">
                        <h3 className="label">Update progress?</h3>
                        {progressSessionGoals.map((goal) => (
                            <label key={goal.id} className="wrap-row">
                                <span>{goal.text}</span>
                                <span>
                                    <input
                                        type="number"
                                        min="0"
                                        max={goal.target}
                                        value={goal.progress}
                                        onChange={(event) => onUpdateGoalProgress(goal.id, Number(event.target.value))}
                                    />
                                    {" "}/ {goal.target}
                                </span>
                            </label>
                        ))}
                    </div>
                )}

                {unfinishedSessionGoals.length > 0 && (
                    <div className="session-panel">
                        <h3 className="label">Unfinished goals</h3>
                        <p className="stat-detail session-panel-note">Untick any you don't want in your next session. They stay on the Goals page either way.</p>
                        {unfinishedSessionGoals.map((goal) => (
                            <label key={goal.id} className="wrap-row">
                                <span>
                                    <input
                                        type="checkbox"
                                        checked={!droppedGoalIds.includes(goal.id)}
                                        onChange={() => toggleIn(droppedGoalIds, setDroppedGoalIds, goal.id)}
                                    />
                                    {" "}Keep "{goal.text}" for next session
                                </span>
                            </label>
                        ))}
                    </div>
                )}

                {sessionGames.length > 0 && (
                    <div className="session-panel">
                        <h3 className="label">Session summaries (optional)</h3>
                        <p className="stat-detail session-panel-note">A few words about tonight. They show up on each game's timeline.</p>
                        {sessionGames.map((game) => (
                            <div key={game.id} className="summary-box">
                                <label htmlFor={"summary-" + game.id}>{game.title}</label>
                                <textarea
                                    id={"summary-" + game.id}
                                    rows="3"
                                    value={summaries[game.id] || ""}
                                    onChange={(event) => setSummaries({ ...summaries, [game.id]: event.target.value })}
                                />
                            </div>
                        ))}
                    </div>
                )}

                <div className="button-row">
                    <button type="button" onClick={handleFinish}>Finish session</button>
                    <button type="button" className="button-quiet" onClick={() => setIsEnding(false)}>Back</button>
                </div>
            </section>
        );
    }

    return (
        <section>
            <h2>Tonight's session</h2>

            <div className={justStarted ? "session-live-header just-started" : "session-live-header"}>
                <div>
                    <p className="label">{activeSession.pausedAt ? "Paused" : "Session in progress"}</p>
                    <p className="session-live-date">{formatDate(activeSession.startedDate)}</p>
                </div>
                {activeSession.startedAt && (
                    <div className="session-timer-block">
                        <SessionTimer
                            startedAt={activeSession.startedAt}
                            pausedMs={activeSession.pausedMs}
                            pausedAt={activeSession.pausedAt}
                        />
                        {activeSession.pausedAt ? (
                            <button type="button" className="session-pause-button" onClick={onResumeSession}>
                                <Play size={16} aria-hidden="true" />
                                Resume
                            </button>
                        ) : (
                            <button type="button" className="button-quiet session-pause-button" onClick={onPauseSession}>
                                <Pause size={16} aria-hidden="true" />
                                Pause
                            </button>
                        )}
                    </div>
                )}
                <div className="session-live-progress">
                    <span className="stat-tile-value">{sessionGoalsDone}</span>
                    <span className="stat-detail">of {sessionGoals.length} goals done</span>
                </div>
            </div>

            <div className="session-panel">
                <h3 className="label">Playing</h3>
                <GamePicker
                    games={activeGames}
                    pickedIds={sessionGameIds}
                    lockedIds={goalGameIds}
                    onAdd={onAddGameToSession}
                    onRemove={onRemoveGameFromSession}
                />
            </div>

            <div className="session-panel">
                <div className="session-goals-header">
                    <h3 className="label">Goals</h3>
                    {goalsToAdd.length > 0 && (
                        <select
                            aria-label="Add an existing goal"
                            value=""
                            onChange={(event) => onAddGoalToSession(event.target.value)}
                        >
                            <option value="">+ Add an existing goal</option>
                            {goalsToAdd.map((goal) => {
                                const { game } = getGoalStatus(goal, games);
                                return (
                                    <option key={goal.id} value={goal.id}>
                                        {goal.text}{game ? " · " + game.title : ""}
                                    </option>
                                );
                            })}
                        </select>
                    )}
                    {!isAddingGoal && (
                        <button type="button" className="button-quiet" onClick={() => setIsAddingGoal(true)}>
                            + New goal
                        </button>
                    )}
                </div>

                {isAddingGoal && (
                    <div className="add-panel">
                        <AddGoalForm
                            games={activeGames}
                            goals={goals}
                            onAddGoal={(newGoal) => {
                                onAddNewGoal(newGoal);
                                setIsAddingGoal(false);
                            }}
                            onCancel={() => setIsAddingGoal(false)}
                        />
                    </div>
                )}

                {sessionGoals.length === 0 && !isAddingGoal && (
                    <p className="stat-detail">No goals tonight. Just playing is fine too.</p>
                )}
                {renderGoalGroups(sessionGoals)}
            </div>

            {/* Below the goals, so they stay at the top while playing */}
            {sessionGames.some((game) => game.achievements.length > 0) && (
                <div className="session-panel">
                    <h3 className="label">Achievements</h3>
                    {sessionGames.map((game) => (
                        <SessionAchievements
                            key={game.id}
                            game={game}
                            goals={goals}
                            sessionGoalIds={activeSession.goalIds}
                            onPick={(achievement, existingGoal) => {
                                if (existingGoal) {
                                    onAddGoalToSession(existingGoal.id);
                                } else {
                                    onAddNewGoal(makeAchievementGoal(game.id, achievement.name));
                                }
                            }}
                        />
                    ))}
                </div>
            )}

            {sessionGames.some((game) => game.collections?.length > 0) && (
                <div className="session-panel">
                    <h3 className="label">Collections</h3>
                    <div className="collection-stack">
                        {sessionGames.flatMap((game) => (game.collections || []).map((collection) => (
                            <CollectionPanel
                                key={collection.id}
                                collection={{ ...collection, name: game.title + ": " + collection.name }}
                                onChange={(changed) => onUpdateGame(game.id, {
                                    collections: game.collections.map((other) =>
                                        other.id === collection.id ? { ...other, items: changed.items } : other
                                    )
                                })}
                            />
                        )))}
                    </div>
                </div>
            )}

            <div className="button-row">
                <button type="button" onClick={() => setIsEnding(true)}>End session</button>
            </div>
        </section>
    );
}

export default SessionPage;

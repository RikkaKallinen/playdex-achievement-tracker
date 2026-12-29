import { useState } from "react";
import { Check, Search } from "lucide-react";
import { groupNeeds, listProgress, useCollections } from "./collections";
import SlidingHighlight from "./SlidingHighlight";

const plainShows = [
    { value: "all", label: "All" },
    { value: "missing", label: "Still to get" },
    { value: "collected", label: "Collected" }
];

// The museum's lists also track what you've found (or built, or restored) but not donated yet
function museumShows(foundLabel) {
    return [
        { value: "all", label: "All" },
        { value: "missing", label: foundLabel === "Found" ? "Not found" : "Not yet" },
        { value: "found", label: "To donate" },
        { value: "collected", label: "Donated" }
    ];
}

// A game's in-game collections: a tile per list (Items shipped, Bundles, Fish, ...) with its progress, then the chosen
// list's items to tick off, grouped like the game groups them. Used on the game page and, for each game being played,
// in a live session (compact: the list scrolls inside its box)
function GameCollections({ game, onUpdateGame, compact = false }) {
    const file = useCollections(game);
    const [chosenId, setChosenId] = useState(null);
    const [filter, setFilter] = useState("");
    const [show, setShow] = useState("all");

    if (!file) {
        return <p className="stat-detail">Loading {game.title}'s collections...</p>;
    }

    const lists = file.lists;
    const chosen = lists.find((list) => list.id === chosenId) || lists[0];
    const ticked = new Set(game.collected?.[chosen.id] || []);
    const found = new Set(game.found?.[chosen.id] || []);
    const foundLabel = chosen.foundLabel || "Found";
    const shows = chosen.found ? museumShows(foundLabel) : plainShows;
    const shownShow = shows.some((option) => option.value === show) ? show : "all";
    const typed = filter.trim().toLowerCase();
    const isBundles = chosen.kind === "bundles";

    // Ticking an item, or marking a museum piece found. Donating counts as finding it, so un-donating keeps it found
    function toggle(itemId, kind = "collected") {
        const current = kind === "collected" ? ticked : found;
        const next = current.has(itemId) ? [...current].filter((id) => id !== itemId) : [...current, itemId];
        const changes = { [kind]: { ...(game[kind] || {}), [chosen.id]: next } };
        if (kind === "collected" && chosen.found && !current.has(itemId) && !found.has(itemId)) {
            changes.found = { ...(game.found || {}), [chosen.id]: [...found, itemId] };
        }
        onUpdateGame(game.id, changes);
    }

    function isShown(item, group) {
        const isTicked = ticked.has(item.id);
        // A finished bundle has nothing left to get, even if it took only 5 of its 10
        const groupDone = isBundles && group.items.filter((other) => ticked.has(other.id)).length >= groupNeeds(group);
        const matchesShow = {
            all: true,
            missing: !isTicked && !groupDone && !(chosen.found && found.has(item.id)),
            found: !isTicked && found.has(item.id),
            collected: isTicked
        }[shownShow];
        const matchesText = !typed
            || item.name.toLowerCase().includes(typed)
            || item.note.toLowerCase().includes(typed)
            || group.name.toLowerCase().includes(typed);
        return matchesShow && matchesText;
    }

    const groups = chosen.groups
        .map((group) => ({ ...group, shown: group.items.filter((item) => isShown(item, group)) }))
        .filter((group) => group.shown.length > 0);
    const progress = listProgress(chosen, game);

    return (
        <div className={compact ? "collections compact" : "collections"}>
            {lists.length > 1 && (
                <div className="collection-tiles">
                    {lists.map((list) => {
                        const { count, total } = listProgress(list, game);
                        return (
                            <button
                                key={list.id}
                                type="button"
                                className={list.id === chosen.id ? "collection-tile selected" : "collection-tile"}
                                aria-pressed={list.id === chosen.id}
                                onClick={() => setChosenId(list.id)}
                            >
                                <span className="collection-tile-name">{list.name}</span>
                                <span className="collection-tile-count">
                                    {count === total ? <><Check size={14} aria-hidden="true" /> Done</> : count + " / " + total}
                                </span>
                                <span className="collection-bar" aria-hidden="true">
                                    <span style={{ width: (total > 0 ? (count / total) * 100 : 0) + "%" }} />
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="collection-panel">
                <div className="collection-panel-header">
                    <div>
                        <h3>{chosen.name}</h3>
                        <p className="stat-detail">
                            {chosen.about} · {progress.count} of {progress.total} {isBundles ? "bundles done" : chosen.found ? "donated" : "collected"}
                            {progress.found > 0 && " · " + progress.found + " " + foundLabel.toLowerCase() + ", not donated yet"}
                            {progress.totalPoints > 0 && " · " + progress.points.toLocaleString() + " of " + progress.totalPoints.toLocaleString() + " reputation"}
                        </p>
                    </div>
                    <input
                        type="search"
                        aria-label={"Filter " + chosen.name}
                        placeholder={"Filter " + chosen.name.toLowerCase() + "..."}
                        value={filter}
                        onChange={(event) => setFilter(event.target.value)}
                    />
                </div>

                <div className="filter-chips">
                    {shows.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            className={option.value === shownShow ? "chip selected" : "chip"}
                            onClick={() => setShow(option.value)}
                        >
                            {option.label}
                        </button>
                    ))}
                    <SlidingHighlight className="chip-highlight" />
                </div>

                <div className="collection-groups">
                    {groups.length === 0 && (
                        <p className="stat-detail">
                            {typed ? "Nothing matches \"" + filter.trim() + "\"." : shownShow === "missing" ? "All collected. Nice!" : "Nothing here yet."}
                        </p>
                    )}
                    {groups.map((group, index) => {
                        const tickedCount = group.items.filter((item) => ticked.has(item.id)).length;
                        const needs = groupNeeds(group);
                        const isDone = tickedCount >= needs;
                        // Bundles sit under their room (Pantry, Crafts Room, ...)
                        const startsSection = group.section && group.section !== groups[index - 1]?.section;

                        return (
                            <div key={group.name} className={isBundles && isDone ? "collection-group done" : "collection-group"}>
                                {startsSection && <p className="label collection-section">{group.section}</p>}
                                {chosen.groups.length > 1 && (
                                    <h4 className="goal-group-title">
                                        {group.name}
                                        <span className="goal-group-count">
                                            {isBundles && isDone ? <><Check size={12} aria-hidden="true" /> Done</> : tickedCount + " / " + needs}
                                        </span>
                                        {needs < group.items.length && !isDone && (
                                            <span className="stat-detail">any {needs} of {group.items.length}</span>
                                        )}
                                    </h4>
                                )}
                                <ul className={chosen.found ? "collection-items with-found" : "collection-items"}>
                                    {group.shown.map((item) => {
                                        const isTicked = ticked.has(item.id);
                                        const isFound = found.has(item.id);
                                        return (
                                            <li key={item.id} className="collection-item-row">
                                                <button
                                                    type="button"
                                                    className={isTicked ? "collection-item collected" : isFound && chosen.found ? "collection-item found" : "collection-item"}
                                                    aria-pressed={isTicked}
                                                    aria-label={chosen.found ? (isTicked ? item.name + ", donated" : "Mark " + item.name + " donated") : undefined}
                                                    onClick={() => toggle(item.id)}
                                                >
                                                    <span className="collection-check" aria-hidden="true">
                                                        {isTicked && <Check size={14} />}
                                                    </span>
                                                    <span className="collection-item-text">
                                                        <span className="collection-item-name">{item.name}</span>
                                                        {item.note && <span className="collection-item-note">{item.note}</span>}
                                                        {chosen.found && isFound && !isTicked && <span className="collection-item-note">{foundLabel}, ready to donate</span>}
                                                    </span>
                                                </button>
                                                {chosen.found && !isTicked && (
                                                    <button
                                                        type="button"
                                                        className={isFound ? "collection-found on" : "collection-found"}
                                                        aria-pressed={isFound}
                                                        aria-label={(isFound ? "Unmark " : "Mark ") + item.name + " " + foundLabel.toLowerCase()}
                                                        title={isFound ? foundLabel : "Mark " + foundLabel.toLowerCase()}
                                                        onClick={() => toggle(item.id, "found")}
                                                    >
                                                        <Search size={14} aria-hidden="true" />
                                                        {foundLabel}
                                                    </button>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        );
                    })}
                </div>

                {file.source && (
                    <p className="stat-detail collection-source">
                        Lists from <a href={file.source} target="_blank" rel="noreferrer">{new URL(file.source).hostname}</a>
                    </p>
                )}
            </div>
        </div>
    );
}

export default GameCollections;

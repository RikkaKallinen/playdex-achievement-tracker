import { Fragment, useState } from "react";
import { Check, Map as MapIcon, RotateCcw, Search, Trophy } from "lucide-react";
import { earnedAchievement, groupNeeds, isAscended, listProgress, pickedMaps, shownLists, tickedIds, useCollections } from "./collections";
import SlidingHighlight from "./SlidingHighlight";
import { formatDate, today } from "./formatDate";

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

// A game's in-game collections: the lists down the side (Items shipped, Bundles, Fish, ...) with their progress, then the
// chosen list's items to tick off, grouped like the game groups them. Used on the game page and, for each game being
// played, in a live session (compact: the lists sit in a row above and the items scroll inside their box)
function GameCollections({ game, onUpdateGame, compact = false }) {
    const file = useCollections(game);
    const [chosenId, setChosenId] = useState(null);
    const [filter, setFilter] = useState("");
    const [show, setShow] = useState("all");
    const [isChoosingMaps, setIsChoosingMaps] = useState(false);

    if (!file) {
        return <p className="stat-detail">Loading {game.title}'s collections...</p>;
    }

    const lists = shownLists(file, game);
    const chosen = lists.find((list) => list.id === chosenId) || lists[0];
    const earned = earnedAchievement(chosen, game);
    const ticked = tickedIds(chosen, game);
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

    // ARK: switching a map's creatures, artifacts and bosses in or out
    function toggleMap(map) {
        const current = game.collectionMaps || [];
        onUpdateGame(game.id, { collectionMaps: current.includes(map) ? current.filter((other) => other !== map) : [...current, map] });
    }

    // A new farm (or save): every list starts empty again, and achievements from before today stop counting lists done
    function startNewPlaythrough() {
        if (!confirm("Start a new playthrough of " + game.title + "? This clears everything you've ticked in its collections, "
            + "and achievements you've already earned stop counting lists as done. This can't be undone.")) {
            return;
        }
        onUpdateGame(game.id, { collected: {}, found: {}, playthroughStarted: today() });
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
    const picked = file.maps ? pickedMaps(file, game) : [];
    const mapChoices = file.maps ? file.maps.choices.filter((map) => isAscended(game) || !map.ascendedOnly) : [];
    // Pictures load from the game's wiki. Items without one still get the empty space, so names line up in the list
    const hasPictures = chosen.groups.some((group) => group.items.some((item) => item.image));

    function itemRow(item) {
        const isTicked = ticked.has(item.id);
        const isFound = found.has(item.id);
        return (
            <li key={item.id} className="collection-item-row">
                <button
                    type="button"
                    className={isTicked ? "collection-item collected" : isFound && chosen.found ? "collection-item found" : "collection-item"}
                    aria-pressed={isTicked}
                    aria-label={chosen.found ? (isTicked ? item.name + ", donated" : "Mark " + item.name + " donated") : undefined}
                    disabled={Boolean(earned)}
                    onClick={() => toggle(item.id)}
                >
                    <span className="collection-check" aria-hidden="true">
                        {isTicked && <Check size={14} />}
                    </span>
                    {hasPictures && (
                        <span className="collection-picture" aria-hidden="true">
                            {/* Fandom wikis refuse pictures asked for from other sites, so the browser doesn't say where it's from */}
                            {item.image && (
                                <img
                                    src={item.image}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    onError={(event) => { event.currentTarget.hidden = true; }}
                                />
                            )}
                        </span>
                    )}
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
    }

    return (
        <div className={compact ? "collections compact" : "collections"}>
            {/* Starting over is for the whole game, so it sits above all of its lists */}
            <div className="collection-toolbar">
                {game.playthroughStarted && (
                    <p className="stat-detail">New playthrough since {formatDate(game.playthroughStarted)}</p>
                )}
                <button type="button" className="button-quiet" onClick={startNewPlaythrough}>
                    <RotateCcw size={14} aria-hidden="true" />
                    New playthrough
                </button>
            </div>

            {file.maps && (
                <div className="collection-maps">
                    <div className="collection-maps-summary">
                        <MapIcon size={18} aria-hidden="true" />
                        <p>
                            {file.maps.showing} <strong>{picked.join(", ")}</strong>
                            {picked.length === 1 && <span className="stat-detail"> · {file.maps.hint}</span>}
                        </p>
                        <button type="button" className="button-quiet" aria-expanded={isChoosingMaps} onClick={() => setIsChoosingMaps(!isChoosingMaps)}>
                            {isChoosingMaps ? "Done" : file.maps.button}
                        </button>
                    </div>
                    {isChoosingMaps && (
                        <div className="filter-chips">
                            {mapChoices.map((map) => (
                                <button
                                    key={map.name}
                                    type="button"
                                    className={picked.includes(map.name) ? "chip selected" : "chip"}
                                    aria-pressed={picked.includes(map.name)}
                                    disabled={map.name === file.maps.base}
                                    title={map.name === file.maps.base ? "The base game, always on" : undefined}
                                    onClick={() => toggleMap(map.name)}
                                >
                                    {picked.includes(map.name) && <Check size={12} aria-hidden="true" />}
                                    {map.name}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}

            <div className={lists.length > 1 ? "collection-layout" : undefined}>
                {lists.length > 1 && (
                    <nav className="collection-nav" aria-label={game.title + " collections"}>
                        {lists.map((list) => {
                            const { count, total } = listProgress(list, game);
                            return (
                                <button
                                    key={list.id}
                                    type="button"
                                    className={list.id === chosen.id ? "collection-tab selected" : "collection-tab"}
                                    aria-pressed={list.id === chosen.id}
                                    onClick={() => setChosenId(list.id)}
                                >
                                    <span className="collection-tab-name">{list.name}</span>
                                    <span className="collection-tab-count">
                                        {count === total ? <><Check size={14} aria-hidden="true" /> Done</> : count + " / " + total}
                                    </span>
                                    <span className="collection-bar" aria-hidden="true">
                                        <span style={{ width: (total > 0 ? (count / total) * 100 : 0) + "%" }} />
                                    </span>
                                </button>
                            );
                        })}
                    </nav>
                )}

                <div className="collection-panel">
                    <div className="collection-panel-header">
                        <div>
                            <h3>{chosen.name}</h3>
                            <p className="stat-detail">
                                {chosen.about} · {progress.count} of {progress.total} {isBundles ? (chosen.groupWord || "bundles") + " done" : chosen.found ? "donated" : "collected"}
                                {progress.found > 0 && " · " + progress.found + " " + foundLabel.toLowerCase() + ", not donated yet"}
                                {progress.totalPoints > 0 && " · " + progress.points.toLocaleString() + " of " + progress.totalPoints.toLocaleString() + " " + (chosen.pointsWord || "reputation")}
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

                    {earned && (
                        <p className="collection-earned">
                            <Trophy size={16} aria-hidden="true" />
                            You earned {earned.name}{earned.earnedDate && " on " + formatDate(earned.earnedDate)}, so this whole list is done.
                        </p>
                    )}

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

                    <div className={isBundles ? "collection-groups bundles" : "collection-groups"}>
                        {groups.length === 0 && (
                            <p className="stat-detail">
                                {typed ? "Nothing matches \"" + filter.trim() + "\"." : shownShow === "missing" ? "All collected. Nice!" : "Nothing here yet."}
                            </p>
                        )}
                        {groups.map((group, index) => {
                            const tickedCount = group.items.filter((item) => ticked.has(item.id)).length;
                            const needs = groupNeeds(group);
                            const isDone = tickedCount >= needs;
                            const count = isDone && isBundles ? <><Check size={12} aria-hidden="true" /> Done</> : tickedCount + " / " + needs;

                            // A bundle is a card of its own, in a grid under its room (Pantry, Crafts Room, ...)
                            if (isBundles) {
                                const startsSection = group.section && group.section !== groups[index - 1]?.section;
                                return (
                                    <Fragment key={group.name}>
                                        {startsSection && <p className="label collection-section">{group.section}</p>}
                                        <div className={isDone ? "bundle-card done" : "bundle-card"}>
                                            <h4 className="bundle-title">
                                                <span>{group.name.replace(/ Bundle$/, "")}</span>
                                                <span className="goal-group-count">{count}</span>
                                            </h4>
                                            {needs < group.items.length && !isDone && (
                                                <p className="stat-detail bundle-needs">Any {needs} of {group.items.length}</p>
                                            )}
                                            <ul className="collection-items">{group.shown.map(itemRow)}</ul>
                                        </div>
                                    </Fragment>
                                );
                            }

                            return (
                                <div key={group.name} className="collection-group">
                                    {chosen.groups.length > 1 && (
                                        <h4 className="goal-group-title">
                                            {group.name}
                                            <span className="goal-group-count">{count}</span>
                                        </h4>
                                    )}
                                    <ul className={chosen.found ? "collection-items with-found" : "collection-items"}>
                                        {group.shown.map(itemRow)}
                                    </ul>
                                </div>
                            );
                        })}
                    </div>

                    {/* Stardew's lists come from its game files, except Golden Walnuts and Secret Notes, which say their wiki page */}
                    {(chosen.source || file.source) && (
                        <p className="stat-detail collection-source">
                            {chosen.source ? "List from " : "Lists from "}
                            <a href={chosen.source || file.source} target="_blank" rel="noreferrer">{new URL(chosen.source || file.source).hostname}</a>
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default GameCollections;

import { useState } from "react";
import { Check } from "lucide-react";
import { countCollected, listItems, useCollections } from "./collections";
import SlidingHighlight from "./SlidingHighlight";

const shows = [
    { value: "all", label: "All" },
    { value: "missing", label: "Still to get" },
    { value: "collected", label: "Collected" }
];

// A game's in-game collections: a tile per list (Items shipped, Fish, ...) with its progress, then the chosen list's
// items to tick off, grouped like the game groups them. Used on the game page and, for each game being played, in a
// live session (compact: the list scrolls inside its box)
function GameCollections({ game, onUpdateGame, compact = false }) {
    const lists = useCollections(game);
    const [chosenId, setChosenId] = useState(null);
    const [filter, setFilter] = useState("");
    const [show, setShow] = useState("all");

    if (!lists) {
        return <p className="stat-detail">Loading {game.title}'s collections...</p>;
    }

    const collected = game.collected || {};
    const chosen = lists.find((list) => list.id === chosenId) || lists[0];
    const ticked = new Set(collected[chosen.id] || []);
    const typed = filter.trim().toLowerCase();

    function toggle(itemId) {
        const nowTicked = ticked.has(itemId)
            ? [...ticked].filter((id) => id !== itemId)
            : [...ticked, itemId];
        onUpdateGame(game.id, { collected: { ...collected, [chosen.id]: nowTicked } });
    }

    const groups = chosen.groups
        .map((group) => ({
            ...group,
            shown: group.items.filter((item) =>
                (show === "all" || (show === "collected") === ticked.has(item.id))
                && (!typed || item.name.toLowerCase().includes(typed) || item.note.toLowerCase().includes(typed))
            )
        }))
        .filter((group) => group.shown.length > 0);
    const chosenCount = countCollected(chosen, collected);
    const chosenTotal = listItems(chosen).length;

    return (
        <div className={compact ? "collections compact" : "collections"}>
            {lists.length > 1 && (
                <div className="collection-tiles">
                    {lists.map((list) => {
                        const count = countCollected(list, collected);
                        const total = listItems(list).length;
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
                        <p className="stat-detail">{chosen.about} · {chosenCount} of {chosenTotal} collected</p>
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
                            className={option.value === show ? "chip selected" : "chip"}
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
                            {typed ? "Nothing matches \"" + filter.trim() + "\"." : show === "missing" ? "All collected. Nice!" : "Nothing ticked yet."}
                        </p>
                    )}
                    {groups.map((group) => (
                        <div key={group.name} className="collection-group">
                            {chosen.groups.length > 1 && (
                                <h4 className="goal-group-title">
                                    {group.name}
                                    <span className="goal-group-count">
                                        {group.items.filter((item) => ticked.has(item.id)).length} / {group.items.length}
                                    </span>
                                </h4>
                            )}
                            <ul className="collection-items">
                                {group.shown.map((item) => {
                                    const isTicked = ticked.has(item.id);
                                    return (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                className={isTicked ? "collection-item collected" : "collection-item"}
                                                aria-pressed={isTicked}
                                                onClick={() => toggle(item.id)}
                                            >
                                                <span className="collection-check" aria-hidden="true">
                                                    {isTicked && <Check size={14} />}
                                                </span>
                                                <span className="collection-item-text">
                                                    <span className="collection-item-name">{item.name}</span>
                                                    {item.note && <span className="collection-item-note">{item.note}</span>}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default GameCollections;

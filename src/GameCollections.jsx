import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { countCollected, findReadyMadeLists, makeCollection, parseItems } from "./collections";

// One collection: progress, a filter, and the items to tick off. On the game page (canEdit) it can also be renamed,
// added to, have items removed, or be deleted. onChange(newCollection or null when deleted)
export function CollectionPanel({ collection, canEdit = false, onChange }) {
    const [filter, setFilter] = useState("");
    const [hideCollected, setHideCollected] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [name, setName] = useState(collection.name);
    const [pasted, setPasted] = useState("");

    const collected = countCollected(collection);
    const total = collection.items.length;
    const percent = total > 0 ? Math.round((collected / total) * 100) : 0;
    const typed = filter.trim().toLowerCase();
    const shown = collection.items.filter((item) =>
        !(hideCollected && item.done)
        && (!typed || item.name.toLowerCase().includes(typed) || item.note.toLowerCase().includes(typed))
    );

    function changeItems(items) {
        onChange({ ...collection, items });
    }

    function toggle(itemName) {
        changeItems(collection.items.map((item) => item.name === itemName ? { ...item, done: !item.done } : item));
    }

    function finishEditing(event) {
        event.preventDefault();
        onChange({
            ...collection,
            name: name.trim() || collection.name,
            items: [...collection.items, ...parseItems(pasted, collection.items)]
        });
        setPasted("");
        setIsEditing(false);
    }

    function deleteCollection() {
        if (confirm("Delete the " + collection.name + " collection and its " + total + " items?")) {
            onChange(null);
        }
    }

    return (
        <details className="collection" open>
            <summary>
                <span className="collection-title">{collection.name}</span>
                <span className="stat-detail">{collected} / {total} collected</span>
                <span className="collection-bar" aria-hidden="true">
                    <span style={{ width: percent + "%" }} />
                </span>
            </summary>

            {isEditing && (
                <form className="collection-edit" onSubmit={finishEditing}>
                    <label htmlFor={"collection-name-" + collection.id}>Name</label>
                    <input id={"collection-name-" + collection.id} value={name} onChange={(event) => setName(event.target.value)} />
                    <label htmlFor={"collection-add-" + collection.id}>Add more, one per line</label>
                    <textarea
                        id={"collection-add-" + collection.id}
                        rows={4}
                        placeholder={"Paste from a wiki, e.g.\nAmethyst | Mines, floors 1-39"}
                        value={pasted}
                        onChange={(event) => setPasted(event.target.value)}
                    />
                    <div className="button-row">
                        <button type="submit">Save</button>
                        <button type="button" className="button-quiet" onClick={() => setIsEditing(false)}>Cancel</button>
                        <button type="button" className="button-quiet" onClick={deleteCollection}>Delete collection</button>
                    </div>
                </form>
            )}

            <div className="collection-controls">
                <input
                    type="search"
                    aria-label={"Filter " + collection.name}
                    placeholder="Filter..."
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                />
                {collected > 0 && (
                    <button
                        type="button"
                        className={hideCollected ? "chip on" : "chip"}
                        aria-pressed={hideCollected}
                        onClick={() => setHideCollected(!hideCollected)}
                    >
                        Hide collected ({collected})
                    </button>
                )}
                {canEdit && !isEditing && (
                    <button type="button" className="button-quiet collection-edit-button" onClick={() => { setName(collection.name); setIsEditing(true); }}>
                        <Pencil size={14} aria-hidden="true" /> Edit
                    </button>
                )}
            </div>

            <ul className="collection-list">
                {shown.length === 0 && (
                    <li className="stat-detail">
                        {total === 0 ? "Nothing in this collection yet." : typed ? "Nothing matches \"" + filter.trim() + "\"" : "All collected. Nice!"}
                    </li>
                )}
                {shown.map((item) => (
                    <li key={item.name} className={item.done ? "collection-item done" : "collection-item"}>
                        <label>
                            <input type="checkbox" checked={item.done} onChange={() => toggle(item.name)} />
                            <span className="collection-check" aria-hidden="true">{item.done && <Check size={14} />}</span>
                            <span className="collection-item-text">
                                <span className="collection-item-name">{item.name}</span>
                                {item.note && <span className="collection-item-note">{item.note}</span>}
                            </span>
                        </label>
                        {isEditing && (
                            <button
                                type="button"
                                className="icon-button"
                                aria-label={"Remove " + item.name}
                                onClick={() => changeItems(collection.items.filter((other) => other.name !== item.name))}
                            >
                                <X size={14} aria-hidden="true" />
                            </button>
                        )}
                    </li>
                ))}
            </ul>
        </details>
    );
}

// "+ New collection": a name and a pasted list, or a ready-made list for this game
function NewCollectionForm({ game, onAdd, onCancel }) {
    const [name, setName] = useState("");
    const [pasted, setPasted] = useState("");
    const takenNames = (game.collections || []).map((collection) => collection.name);
    const readyMade = findReadyMadeLists(game).filter((list) => !takenNames.includes(list.name));
    const items = parseItems(pasted);

    function add(event) {
        event.preventDefault();
        onAdd(makeCollection(name, items));
    }

    return (
        <form className="collection-new" onSubmit={add}>
            <h3>New collection</h3>
            {readyMade.length > 0 && (
                <div className="collection-ready-made">
                    <p className="stat-detail">Ready-made for {game.title}:</p>
                    {readyMade.map((list) => (
                        <button key={list.name} type="button" className="chip" onClick={() => onAdd(makeCollection(list.name, list.items))}>
                            + {list.name} ({list.items.length})
                        </button>
                    ))}
                    <p className="stat-detail">Or make your own:</p>
                </div>
            )}
            <label htmlFor="collection-name">Name</label>
            <input id="collection-name" placeholder="e.g. Museum, Fish, Creatures tamed" value={name} onChange={(event) => setName(event.target.value)} />
            <label htmlFor="collection-items">Items, one per line</label>
            <textarea
                id="collection-items"
                rows={6}
                placeholder={"Paste a list from a wiki, e.g.\nAmethyst | Mines, floors 1-39\nFrozen Tear\nRuby"}
                value={pasted}
                onChange={(event) => setPasted(event.target.value)}
            />
            <p className="stat-detail">
                {items.length > 0 ? items.length + " items. " : ""}Anything after a | or a tab becomes the item's note. You can add more later.
            </p>
            <div className="button-row">
                <button type="submit" disabled={!name.trim()}>Add collection</button>
                <button type="button" className="button-quiet" onClick={onCancel}>Cancel</button>
            </div>
        </form>
    );
}

// The Collections tab on a game's page
function GameCollections({ game, onUpdateGame }) {
    const collections = game.collections || [];
    const [isAdding, setIsAdding] = useState(collections.length === 0);

    function changeCollection(id, changed) {
        onUpdateGame(game.id, {
            collections: changed
                ? collections.map((collection) => collection.id === id ? changed : collection)
                : collections.filter((collection) => collection.id !== id)
        });
    }

    return (
        <>
            {isAdding ? (
                <div className="add-panel">
                    <NewCollectionForm
                        game={game}
                        onAdd={(collection) => {
                            onUpdateGame(game.id, { collections: [...collections, collection] });
                            setIsAdding(false);
                        }}
                        onCancel={() => setIsAdding(false)}
                    />
                </div>
            ) : (
                <div className="game-header-actions">
                    <button type="button" onClick={() => setIsAdding(true)}>+ New collection</button>
                </div>
            )}

            {collections.length === 0 && !isAdding && (
                <p className="stat-detail">Keep track of things to find in {game.title}, like museum pieces, fish or creatures.</p>
            )}

            <div className="collection-stack">
                {collections.map((collection) => (
                    <CollectionPanel
                        key={collection.id}
                        collection={collection}
                        canEdit
                        onChange={(changed) => changeCollection(collection.id, changed)}
                    />
                ))}
            </div>
        </>
    );
}

export default GameCollections;

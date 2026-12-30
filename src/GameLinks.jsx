import { useState } from "react";
import { ExternalLink, X } from "lucide-react";
import { cleanUrl, ignGuideUrl, linkSite, useWikiLink, useWikipediaLink, wikiSearchUrl } from "./linkLookup";
import { collectionWiki } from "./collections";

function LinkPill({ href, children }) {
    return (
        <a className="game-link" href={href} target="_blank" rel="noreferrer">
            {children}
            <ExternalLink size={12} aria-hidden="true" />
        </a>
    );
}

// The row of links under a game's title: Wikipedia (only when it has a page), the game's wiki, an IGN guide,
// then the player's own links
export function GameLinks({ game }) {
    const wikipedia = useWikipediaLink(game.title);
    // The wiki a game's collections came from, else one found on wiki.gg or Fandom, else a search for it
    const foundWiki = useWikiLink(game.title);
    const wiki = collectionWiki(game) || foundWiki || wikiSearchUrl(game.title);

    return (
        <nav className="game-links" aria-label={game.title + " links"}>
            {wikipedia && <LinkPill href={wikipedia}>Wikipedia</LinkPill>}
            <LinkPill href={wiki}>Wiki</LinkPill>
            <LinkPill href={ignGuideUrl(game.title)}>IGN guide</LinkPill>
            {(game.links || []).map((link) => (
                <LinkPill key={link.id} href={link.url}>{link.name}</LinkPill>
            ))}
        </nav>
    );
}

// "Your links" in Game settings: add a name + link, remove with ✕
export function LinkSettings({ game, onUpdateGame }) {
    const [name, setName] = useState("");
    const [address, setAddress] = useState("");
    const [problem, setProblem] = useState("");
    const links = game.links || [];

    function addLink(event) {
        event.preventDefault();
        const url = cleanUrl(address);
        if (!url) {
            setProblem("That doesn't look like a web link.");
            return;
        }

        const newLink = { id: crypto.randomUUID(), name: name.trim() || linkSite(url), url };
        onUpdateGame(game.id, { links: [...links, newLink] });
        setName("");
        setAddress("");
        setProblem("");
    }

    return (
        <div className="link-settings">
            <p className="label">Your links</p>
            {links.length > 0 && (
                <ul className="link-settings-list">
                    {links.map((link) => (
                        <li key={link.id}>
                            <span>{link.name}</span>
                            <span className="stat-detail">{linkSite(link.url)}</span>
                            <button
                                type="button"
                                className="icon-button"
                                aria-label={"Remove the " + link.name + " link"}
                                onClick={() => onUpdateGame(game.id, { links: links.filter((other) => other.id !== link.id) })}
                            >
                                <X size={14} aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <form className="link-settings-form" onSubmit={addLink}>
                <input aria-label="Link name" placeholder="Name (e.g. Museum guide)" value={name} onChange={(event) => setName(event.target.value)} />
                <input aria-label="Link address" placeholder="https://..." value={address} onChange={(event) => setAddress(event.target.value)} />
                <button type="submit" className="button-quiet" disabled={!address.trim()}>+ Add link</button>
            </form>
            {problem && <p className="stat-detail" role="alert">{problem}</p>}
        </div>
    );
}

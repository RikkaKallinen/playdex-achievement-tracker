import { useEffect, useState } from "react";

// The title as people search for it: no ® or ™, single spaces
export function plainTitle(title) {
    return title.replace(/[®™©]/g, "").replace(/\s+/g, " ").trim();
}

// DuckDuckGo's "\" search jumps straight to the first result. "game wiki" lands on the game's own wiki
// (stardewvalleywiki.com, oxygennotincluded.wiki.gg, a Fandom wiki), and the IGN search lands on its guide page
function firstResult(query) {
    return "https://duckduckgo.com/?q=" + encodeURIComponent("\\" + query);
}

export function wikiUrl(title) {
    return firstResult(plainTitle(title) + " game wiki");
}

export function ignGuideUrl(title) {
    return firstResult("site:ign.com/wikis " + plainTitle(title));
}

// Adds https:// when it was left off ("stardewvalleywiki.com/Museum"). Returns null for anything that isn't a web link
export function cleanUrl(typed) {
    const text = typed.trim();
    if (!text) {
        return null;
    }

    try {
        const url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
        return url.hostname.includes(".") ? url.href : null;
    } catch {
        return null;
    }
}

// What a link is called when it wasn't given a name: the site, e.g. "stardewvalleywiki.com"
export function linkSite(url) {
    return new URL(url).hostname.replace(/^www\./, "");
}

// Wikipedia answers are remembered on this device: { "Stardew Valley": { url, checked } }. A page that wasn't found
// is looked up again after a month, in case one gets written
const cacheKey = "playdex-wikipedia";
const recheckAfter = 30 * 24 * 60 * 60 * 1000;

function readCache() {
    try {
        return JSON.parse(localStorage.getItem(cacheKey)) || {};
    } catch {
        return {};
    }
}

// Asks Wikipedia for "Title (video game)" and "Title" together, and takes the first that exists, isn't a
// disambiguation page ("Peak" is one) and is described as a game ("2016 video game")
async function lookUpWikipedia(title) {
    const params = new URLSearchParams({
        action: "query",
        format: "json",
        formatversion: "2",
        redirects: "1",
        prop: "description|pageprops",
        ppprop: "disambiguation",
        titles: title + " (video game)|" + title,
        origin: "*"
    });
    const response = await fetch("https://en.wikipedia.org/w/api.php?" + params);
    if (!response.ok) {
        throw new Error("Wikipedia didn't answer");
    }

    const pages = (await response.json()).query?.pages || [];
    const isGamePage = (page) => !page.missing && !page.pageprops?.disambiguation && /game/i.test(page.description || "");
    const page = pages.find((found) => found.title.endsWith("(video game)") && isGamePage(found)) || pages.find(isGamePage);
    return page ? "https://en.wikipedia.org/wiki/" + encodeURIComponent(page.title.replace(/ /g, "_")) : null;
}

// The game's Wikipedia page, or null while looking or when there isn't one
export function useWikipediaLink(title) {
    const name = plainTitle(title);
    const [found, setFound] = useState(() => ({ name, url: readCache()[name]?.url || null }));

    useEffect(() => {
        const saved = readCache()[name];
        if (saved && (saved.url || Date.now() - saved.checked < recheckAfter)) {
            return;
        }

        let isCurrent = true;
        lookUpWikipedia(name)
            .then((url) => {
                localStorage.setItem(cacheKey, JSON.stringify({ ...readCache(), [name]: { url, checked: Date.now() } }));
                if (isCurrent) {
                    setFound({ name, url });
                }
            })
            // Offline or Wikipedia is down: no link this time, and it's asked again next visit
            .catch(() => {});
        return () => {
            isCurrent = false;
        };
    }, [name]);

    // Moving to another game's page shows its saved answer straight away, not the last game's link
    return found.name === name ? found.url : readCache()[name]?.url || null;
}

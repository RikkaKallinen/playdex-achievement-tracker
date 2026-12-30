import { useEffect, useState } from "react";

// The title as people search for it: no ® or ™, single spaces
export function plainTitle(title) {
    return title.replace(/[®™©]/g, "").replace(/\s+/g, " ").trim();
}

// DuckDuckGo's "\" search jumps straight to the first result: the Wiki link's last resort, for a game whose wiki
// isn't on wiki.gg or Fandom (see useWikiLink)
function firstResult(query) {
    return "https://duckduckgo.com/?q=" + encodeURIComponent("\\" + query);
}

export function wikiSearchUrl(title) {
    return firstResult(plainTitle(title) + " game wiki");
}

// The game's page on IGN, named after the game: "Planet Zoo 2" is ign.com/games/planet-zoo-2, with its guides,
// reviews and news. Jumping to a search's first result could land on another game (Planet Zoo's went wrong)
export function ignUrl(title) {
    const slug = plainTitle(title).toLowerCase().replace(/&/g, "and").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return "https://www.ign.com/games/" + slug;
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

// Lookups are remembered on this device: { "Stardew Valley": { url, checked } } under each kind's key. One that found
// nothing is looked up again after a month, in case a page gets written
const recheckAfter = 30 * 24 * 60 * 60 * 1000;

function readCache(cacheKey) {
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

// The wiki names a game's wiki could have: "Planet Zoo 2" tries planetzoo2, then planetzoo (one wiki often covers a
// series), "Spiritfarer®: Farewell Edition" tries spiritfarer
function wikiNames(title) {
    const squash = (text) => text.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
    const names = [squash(title), squash(title.split(/[:(–-]/)[0]), squash(title.replace(/\s+(\d+|[ivx]+)$/i, ""))];
    return [...new Set(names)].filter((name) => name.length > 2);
}

// Asks wiki.gg, then Fandom, whether the game has a wiki there. One only counts when its name is the game's
// ("Planet Zoo Wiki" for Planet Zoo 2), so a same-named wiki about something else isn't picked
async function lookUpWiki(title) {
    const squashedTitle = title.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
    for (const name of wikiNames(title)) {
        for (const host of [name + ".wiki.gg", name + ".fandom.com"]) {
            const params = new URLSearchParams({ action: "query", meta: "siteinfo", format: "json", formatversion: "2", origin: "*" });
            const response = await fetch("https://" + host + "/api.php?" + params).catch(() => null);
            if (!response?.ok) {
                continue;
            }
            const siteName = (await response.json().catch(() => ({}))).query?.general?.sitename || "";
            const squashedSite = siteName.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "").replace(/wiki$/, "");
            if (squashedSite && squashedTitle.startsWith(squashedSite)) {
                return "https://" + host;
            }
        }
    }
    return null;
}

// One kind of looked-up link for a game: its saved answer straight away, or null while looking or when there isn't one
function useLookedUpLink(title, cacheKey, lookUp) {
    const name = plainTitle(title);
    const [found, setFound] = useState(() => ({ name, url: readCache(cacheKey)[name]?.url || null }));

    useEffect(() => {
        const saved = readCache(cacheKey)[name];
        if (saved && (saved.url || Date.now() - saved.checked < recheckAfter)) {
            return;
        }

        let isCurrent = true;
        lookUp(name)
            .then((url) => {
                localStorage.setItem(cacheKey, JSON.stringify({ ...readCache(cacheKey), [name]: { url, checked: Date.now() } }));
                if (isCurrent) {
                    setFound({ name, url });
                }
            })
            // Offline or the site is down: no link this time, and it's asked again next visit
            .catch(() => {});
        return () => {
            isCurrent = false;
        };
    }, [name, cacheKey, lookUp]);

    // Moving to another game's page shows its saved answer straight away, not the last game's link
    return found.name === name ? found.url : readCache(cacheKey)[name]?.url || null;
}

// The game's Wikipedia page, or null while looking or when there isn't one
export function useWikipediaLink(title) {
    return useLookedUpLink(title, "playdex-wikipedia", lookUpWikipedia);
}

// The game's wiki on wiki.gg or Fandom, or null while looking or when it has neither
export function useWikiLink(title) {
    return useLookedUpLink(title, "playdex-wikis", lookUpWiki);
}

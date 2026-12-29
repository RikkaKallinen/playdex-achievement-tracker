import { starterGames, upgradeNintendo } from "./data";
import { mergeSteamGames, needsAchievementCheck } from "./steamSync";
import { repairGoalLinks } from "./goalStatus";
import { useState, useEffect, useMemo, useRef } from "react";
import { get, set } from "idb-keyval";
import { Routes, Route } from "react-router";
import GoalsPage from "./GoalsPage";
import GamesPage from "./GamesPage";
import GamePage from "./GamePage";
import SessionPage from "./SessionPage";
import JournalPage from "./JournalPage";
import SummaryPage from "./SummaryPage";
import SettingsPage from "./SettingsPage";
import Sidebar from "./Sidebar";
import ScrollToTop from "./ScrollToTop";
import WelcomePage from "./WelcomePage";
import { useServerSave, saveAllParts, createSync, recordPart } from "./useServerSave";
import { mergeValues } from "./mergeParts";
import SaveStatusBar from "./SaveStatusBar";
import UpdateNotice from "./UpdateNotice";
import { useNewVersion } from "./useNewVersion";
import DemoBar from "./DemoBar";
import { isDemo } from "./demoMode";
import { createDemoData } from "./demoData";
import RecapStory from "./RecapStory";
import { buildRecap, getRecapPeriod } from "./recap";
import { today } from "./formatDate";

function App() {
    // Where your data lives:
    // "checking" until we know whether you're signed in, "browser" when signed out (the welcome page shows; this browser's
    // old copy is only kept for the one-time move), "error" when signed in but the account couldn't be loaded,
    // "choosing" when you've signed in to an empty account and we're asking whether to move this browser's data up,
    // "server" when signed in (loaded from and saved to your account),
    // "demo" for the sample data. Saving only happens in "browser" and "server", so nothing in the demo is kept
    const [storage, setStorage] = useState("checking");
    // Set once your account's data arrives, so the slower browser copy can't overwrite it if it finishes loading later
    const loadedFromServer = useRef(false);
    // Which version of each part the account has, as far as this device knows (see useServerSave.js)
    const syncRef = useRef(createSync());
    // Saves that are stuck, by part, e.g. { goals: "offline" }. Empty when everything is saved
    const [saveProblems, setSaveProblems] = useState({});

    const [games, setGames] = useState([]);
    const [gamesLoaded, setGamesLoaded] = useState(false);

    useEffect(() => {
        // The demo never looks at this browser's games
        if (isDemo) {
            return;
        }

        get("playdex-games").then((savedGames) => {
            if (loadedFromServer.current) {
                return;
            }

            const oldGames = localStorage.getItem("playdex-games");
            if (savedGames) {
                setGames(savedGames);
            } else if (oldGames) {
                setGames(JSON.parse(oldGames));
            } else {
                setGames(starterGames);
            }

            setGamesLoaded(true);
        });
    }, []);

    const sortedGames = [...games].sort((a, b) => a.title.trim().localeCompare(b.title.trim(), undefined, { numeric: true }));
    const activeGames = sortedGames.filter((game) => !game.deleted);

    useEffect(() => {
        if (!gamesLoaded || storage !== "browser") {
            return;
        }

        set("playdex-games", games)
            .then(() => localStorage.removeItem("playdex-games"))
            .catch((error) => console.error("Couldn't save your games", error));
    }, [games, gamesLoaded, storage]);

    const [goals, setGoals] = useState(() => {
        const savedGoals = localStorage.getItem("playdex-goals");
        return savedGoals ? JSON.parse(savedGoals) : [];
    });

    useEffect(() => {
        if (storage === "browser") {
            localStorage.setItem("playdex-goals", JSON.stringify(goals));
        }
    }, [goals, storage]);

    useEffect(() => {
        if (!gamesLoaded) {
            return;
        }

        setGoals((currentGoals) => repairGoalLinks(currentGoals, games));
    }, [games, gamesLoaded]);

    // Games and gamertags saved as "Other - Switch" from before Nintendo was its own platform become Nintendo ones
    useEffect(() => {
        if (gamesLoaded) {
            setGames((currentGames) => upgradeNintendo(currentGames));
        }
    }, [games, gamesLoaded]);

    const [sessions, setSessions] = useState(() => {
        const savedSessions = localStorage.getItem("playdex-sessions");
        return savedSessions ? JSON.parse(savedSessions) : [];
    });
    const activeSession = sessions.find((session) => !session.ended);
    const endedSessions = sessions.filter((session) => session.ended && !session.loggedLater);
    const lastKeptGoalIds = endedSessions.length > 0 ? endedSessions[endedSessions.length - 1].keptGoalIds || [] : [];

    useEffect(() => {
        if (storage === "browser") {
            localStorage.setItem("playdex-sessions", JSON.stringify(sessions));
        }
    }, [sessions, storage]);

    const [journalEntries, setJournalEntries] = useState(() => {
        const savedEntries = localStorage.getItem("playdex-journal");
        return savedEntries ? JSON.parse(savedEntries) : [];
    });

    useEffect(() => {
        if (storage === "browser") {
            localStorage.setItem("playdex-journal", JSON.stringify(journalEntries));
        }
    }, [journalEntries, storage]);

    const [hiddenPlatforms, setHiddenPlatforms] = useState(() => {
        const savedHiddenPlatforms = localStorage.getItem("playdex-hidden-platforms");
        return savedHiddenPlatforms ? JSON.parse(savedHiddenPlatforms) : [];
    });

    useEffect(() => {
        if (storage === "browser") {
            localStorage.setItem("playdex-hidden-platforms", JSON.stringify(hiddenPlatforms));
        }
    }, [hiddenPlatforms, storage]);

    const [accentColor, setAccentColor] = useState(() => {
        return localStorage.getItem("playdex-accent") || "green";
    });

    useEffect(() => {
        if (storage === "browser") {
            localStorage.setItem("playdex-accent", accentColor);
        }
        // The welcome page (nobody signed in) always uses Playdex's own green
        const shownAccent = storage === "browser" ? "green" : accentColor;
        document.documentElement.dataset.accent = shownAccent;
        // The browser tab icon and the home screen icon match it
        document.querySelector('link[rel="icon"]').href = "/icons/" + shownAccent + ".png";
        document.querySelector('link[rel="apple-touch-icon"]').href = "/icons/" + shownAccent + ".png";
    }, [accentColor, storage]);

    const [profile, setProfile] = useState(() => {
        const savedProfile = localStorage.getItem("playdex-profile");
        return savedProfile ? JSON.parse(savedProfile) : { name: "", avatarUrl: "", gamertags: [], steamId: "" };
    });

    useEffect(() => {
        if (storage === "browser") {
            localStorage.setItem("playdex-profile", JSON.stringify(profile));
        }
    }, [profile, storage]);

    // When Steam last synced (a timestamp), shown in Settings, and the recaps already watched (e.g. "month-2026-11-01"),
    // so each recap pops up only once. Both are saved with the account's settings
    useEffect(() => {
        setProfile((current) => {
            const gamertags = upgradeNintendo(current.gamertags || []);
            return gamertags === (current.gamertags || []) ? current : { ...current, gamertags: gamertags };
        });
    }, [profile]);

    const [lastSteamSync, setLastSteamSync] = useState(null);
    const [recapsSeen, setRecapsSeen] = useState([]);

    // Who's signed in through Steam: null while still asking the server, then { signedIn, steamId, name, avatarUrl }
    const [account, setAccount] = useState(null);

    // A brand-new profile from someone's Steam account, for fresh starts and accounts with no saved settings
    function freshProfile(me) {
        // No avatar saved: the Steam picture shows instead, and stays current if it changes on Steam
        return { name: me.name || "", avatarUrl: "", gamertags: [], steamId: me.steamId };
    }

    // Puts an account's saved parts on screen. Anything the account hasn't saved starts empty or at the default,
    // so nothing from this browser's copy (which may be someone else's) can ever end up in another account
    function applySavedParts(saved, me) {
        loadedFromServer.current = true;
        setGames(saved.games || []);
        setGoals(saved.goals || []);
        setSessions(saved.sessions || []);
        setJournalEntries(saved.journalEntries || []);
        const settings = saved.settings || {};
        setHiddenPlatforms(settings.hiddenPlatforms || []);
        setAccentColor(settings.accentColor || "green");
        setProfile(settings.profile ? { ...settings.profile, steamId: me.steamId } : freshProfile(me));
        setLastSteamSync(settings.lastSteamSync || null);
        setRecapsSeen(settings.recapsSeen || []);
        setGamesLoaded(true);
    }

    useEffect(() => {
        // The demo never asks who's signed in, so it can't load or change anyone's account
        if (isDemo) {
            applySavedParts(createDemoData(), { steamId: "" });
            setStorage("demo");
            return;
        }

        // Time limits, so a slow or stuck server can never leave you on "Loading your games…" forever
        fetch("/api/auth/me", { signal: AbortSignal.timeout(8000) })
            .then((response) => (response.ok ? response.json() : { signedIn: false }))
            .catch(() => ({ signedIn: false }))
            .then(async (me) => {
                setAccount(me);
                if (!me.signedIn) {
                    setStorage("browser");
                    return;
                }

                try {
                    const response = await fetch("/api/data", { signal: AbortSignal.timeout(20000) });
                    if (!response.ok) {
                        throw new Error("Status " + response.status);
                    }
                    const { parts: saved, versions } = await response.json();

                    if (Object.keys(saved).length > 0) {
                        for (const [part, data] of Object.entries(saved)) {
                            recordPart(syncRef.current, part, data, versions[part]);
                        }
                        applySavedParts(saved, me);
                        setStorage("server");
                        return;
                    }

                    // A new account. Whose Playdex is in this browser? Its profile remembers the Steam ID it was
                    // used with, and a browser copy only ever moves into one account. If it's clearly someone
                    // else's, don't offer it at all
                    const browserProfile = JSON.parse(localStorage.getItem("playdex-profile") || "{}");
                    const movedTo = localStorage.getItem("playdex-moved-to");
                    const someoneElses = (browserProfile.steamId && browserProfile.steamId !== me.steamId)
                        || (movedTo && movedTo !== me.steamId);

                    if (someoneElses) {
                        startAccountFresh(me);
                    } else {
                        setStorage("choosing");
                    }
                } catch (error) {
                    console.error("Couldn't load your account's data", error);
                    setStorage("error");
                }
            });
    }, []);

    // A fresh page load, so everything comes back from this browser's copy instead of the account
    function signOut() {
        fetch("/api/auth/signout", { method: "POST" })
            .finally(() => window.location.reload());
    }

    // The five parts saved to your account, matching the backup file. Settings bundles the smaller bits together
    const settingsPart = useMemo(
        // The newer two are left out (undefined) until they have something in them, so older accounts' settings don't look changed
        () => ({
            hiddenPlatforms: hiddenPlatforms,
            accentColor: accentColor,
            profile: profile,
            lastSteamSync: lastSteamSync || undefined,
            recapsSeen: recapsSeen.length > 0 ? recapsSeen : undefined
        }),
        [hiddenPlatforms, accentColor, profile, lastSteamSync, recapsSeen]
    );
    const savingToServer = storage === "server";
    useServerSave("games", games, savingToServer, syncRef, handleSaveResult);
    useServerSave("goals", goals, savingToServer, syncRef, handleSaveResult);
    useServerSave("sessions", sessions, savingToServer, syncRef, handleSaveResult);
    useServerSave("journalEntries", journalEntries, savingToServer, syncRef, handleSaveResult);
    useServerSave("settings", settingsPart, savingToServer, syncRef, handleSaveResult);

    // Another device saved this part since this device last loaded or saved it. Both sets of changes are combined
    // (see mergeParts.js), and the combined copy then saves on its own because it differs from the account's
    function mergeIn(part, remote, version) {
        const record = syncRef.current.parts[part];
        if (remote === null) {
            // The account has no copy any more, so the next save creates it again
            syncRef.current.parts[part] = { version: null, json: undefined };
            return;
        }

        const base = record && record.json ? JSON.parse(record.json) : undefined;
        recordPart(syncRef.current, part, remote, version);

        if (part === "settings") {
            setHiddenPlatforms((current) => mergeValues(base?.hiddenPlatforms, current, remote.hiddenPlatforms) || []);
            setAccentColor((current) => mergeValues(base?.accentColor, current, remote.accentColor) || "green");
            // The newer sync time wins, and a recap watched on either device counts as watched
            setLastSteamSync((current) => Math.max(current || 0, remote.lastSteamSync || 0) || null);
            setRecapsSeen((current) => [...new Set([...current, ...(remote.recapsSeen || [])])]);
            // The Steam ID always stays the signed-in account's
            setProfile((current) => ({
                name: "", avatarUrl: "", gamertags: [],
                ...mergeValues(base?.profile, current, remote.profile),
                steamId: current.steamId
            }));
            return;
        }

        const setPart = { games: setGames, goals: setGoals, sessions: setSessions, journalEntries: setJournalEntries }[part];
        setPart((current) => mergeValues(base, current, remote) || []);
    }

    function handleSaveResult(part, outcome) {
        if (outcome.result === "conflict") {
            mergeIn(part, outcome.data, outcome.version);
        }

        const problem = outcome.result === "saved" || outcome.result === "conflict" ? null : outcome.result;
        setSaveProblems((current) => {
            if ((current[part] || null) === problem) {
                return current;
            }
            const next = { ...current };
            if (problem) {
                next[part] = problem;
            } else {
                delete next[part];
            }
            return next;
        });
    }

    // Coming back to Playdex (switching tabs, unlocking your phone, reconnecting), and once a minute while it's open:
    // ask which parts another device has changed, and bring those in before you edit an old copy
    const isChecking = useRef(false);
    const mergeInRef = useRef(mergeIn);
    useEffect(() => {
        mergeInRef.current = mergeIn;
    });

    useEffect(() => {
        if (storage !== "server") {
            return;
        }

        async function checkForNewerData() {
            if (document.visibilityState !== "visible" || isChecking.current) {
                return;
            }

            isChecking.current = true;
            try {
                const response = await fetch("/api/data/versions", { signal: AbortSignal.timeout(10000) });
                if (!response.ok) {
                    return;
                }

                const versions = await response.json();
                for (const [part, version] of Object.entries(versions)) {
                    // Already up to date, or one of this device's own saves is on its way and will sort it out
                    if (syncRef.current.parts[part]?.version === version || syncRef.current.saving[part]) {
                        continue;
                    }

                    const partResponse = await fetch("/api/data/" + part, { signal: AbortSignal.timeout(20000) });
                    if (!partResponse.ok) {
                        continue;
                    }
                    const newer = await partResponse.json();
                    // Checked again: a save from this device may have landed while that downloaded
                    if (syncRef.current.parts[part]?.version === newer.version || syncRef.current.saving[part]) {
                        continue;
                    }
                    mergeInRef.current(part, newer.data, newer.version);
                }
            } catch (error) {
                console.error("Couldn't check for changes from your other devices", error);
            } finally {
                isChecking.current = false;
            }
        }

        const timer = setInterval(checkForNewerData, 60000);
        document.addEventListener("visibilitychange", checkForNewerData);
        window.addEventListener("online", checkForNewerData);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", checkForNewerData);
            window.removeEventListener("online", checkForNewerData);
        };
    }, [storage]);

    // A newer Playdex went live while this tab was open: offer a refresh (on the welcome page and in the demo too)
    const isNewVersionReady = useNewVersion();

    // Leaving while a save is stuck would lose those changes, so the browser asks first
    const hasSaveProblem = Object.keys(saveProblems).length > 0;
    useEffect(() => {
        if (!hasSaveProblem) {
            return;
        }

        function warn(event) {
            event.preventDefault();
        }
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [hasSaveProblem]);

    // First sign-in to an empty account: copy everything in this browser up to it
    const [isMovingData, setIsMovingData] = useState(false);
    const [moveError, setMoveError] = useState("");

    async function moveBrowserDataToAccount() {
        setIsMovingData(true);
        setMoveError("");
        try {
            const movedProfile = { ...profile, steamId: account.steamId };
            await saveAllParts(syncRef.current, { games, goals, sessions, journalEntries, settings: { ...settingsPart, profile: movedProfile } });
            // Remember which account this browser's copy went to, so it's never offered to anyone else
            localStorage.setItem("playdex-moved-to", account.steamId);
            loadedFromServer.current = true;
            setProfile(movedProfile);
            setStorage("server");
        } catch {
            setMoveError("Something didn't save. Check the server is running and try again.");
        }
        setIsMovingData(false);
    }

    // ...or start the account completely empty: no games, default settings, a profile from your Steam account.
    // This browser's copy stays untouched either way
    function startAccountFresh(me) {
        applySavedParts({}, me);
        setStorage("server");
        // Saving settings marks the account as set up, so this question isn't asked again next time
        saveAllParts(syncRef.current, { settings: { hiddenPlatforms: [], accentColor: "green", profile: freshProfile(me) } })
            .catch((error) => console.error("Couldn't save your settings", error));
    }

    function updateProfile(changes) {
        setProfile((current) => ({ ...current, ...changes }));
    }

    const [isSyncing, setIsSyncing] = useState(false);
    const [isQuickSyncing, setIsQuickSyncing] = useState(false);
    const [syncStatus, setSyncStatus] = useState("");
    const isSyncRunning = useRef(false);

    // The Settings button runs a full sync: every game's achievements. The quick one (when Playdex opens) only fetches
    // achievements for games played since the last sync, so it's usually a few requests instead of the whole library
    async function syncSteam({ quick = false } = {}) {
        if (isDemo || !profile.steamId || isSyncRunning.current) {
            return;
        }

        isSyncRunning.current = true;
        setIsSyncing(true);
        setIsQuickSyncing(quick);
        try {
            await runSteamSync(quick);
        } catch (error) {
            console.error("Couldn't sync with Steam", error);
            setSyncStatus("Couldn't reach Steam. Check your connection and try again.");
        } finally {
            isSyncRunning.current = false;
            setIsSyncing(false);
            setIsQuickSyncing(false);
        }
    }

    async function runSteamSync(quick) {
        setSyncStatus("Getting your Steam games...");

        // Steam gives times, and the server turns them into days in this timezone (e.g. "America/Chicago")
        const timeZone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
        const gamesResponse = await fetch("/api/steam/games?steamId=" + profile.steamId + "&timeZone=" + timeZone);
        if (!gamesResponse.ok) {
            setSyncStatus("Couldn't reach Steam. Check your Steam ID and that the server is running.");
            return;
        }

        const steamGames = await gamesResponse.json();
        const missingGames = games.filter((game) =>
            game.steamAppId && !steamGames.some((steamGame) => steamGame.steamAppId === game.steamAppId)
        );
        for (const game of missingGames) {
            steamGames.push({
                steamAppId: game.steamAppId,
                title: game.title,
                playtimeMinutes: game.playtimeMinutes,
                lastPlayed: game.lastPlayed,
                coverUrl: game.coverUrl,
                heroUrl: game.heroUrl
            });
        }

        // A game whose achievements fail to load keeps the ones already saved (it just gets no `achievements` here).
        // If Steam keeps refusing (it limits how many requests it takes in a short time) or the profile hides
        // game details, stop asking: games and hours played still update below
        let failedInARow = 0;
        let achievementProblem = null;
        const gamesToCheck = quick ? steamGames.filter((steamGame) => needsAchievementCheck(games, steamGame)) : steamGames;
        let nextIndex = 0;
        let doneCount = 0;

        // Three games are checked at a time: faster than one by one, and still gentle enough that Steam doesn't refuse
        async function checkGames() {
            while (nextIndex < gamesToCheck.length && !achievementProblem) {
                const steamGame = gamesToCheck[nextIndex];
                nextIndex++;

                const achievementsResponse = await fetch("/api/steam/achievements?steamId=" + profile.steamId + "&appId=" + steamGame.steamAppId + "&timeZone=" + timeZone);
                doneCount++;
                setSyncStatus("Getting achievements " + doneCount + " of " + gamesToCheck.length + ": " + steamGame.title);
                if (achievementsResponse.ok) {
                    failedInARow = 0;
                    const achievementData = await achievementsResponse.json();
                    steamGame.achievements = achievementData.achievements;
                    steamGame.stats = achievementData.stats;
                    continue;
                }

                failedInARow++;
                const { error } = await achievementsResponse.json().catch(() => ({}));
                if (error === "private") {
                    achievementProblem = "private";
                } else if (failedInARow >= 5) {
                    achievementProblem = "busy";
                }
            }
        }

        await Promise.all([checkGames(), checkGames(), checkGames()]);

        const gamesNeedingGenres = steamGames.filter((steamGame) => {
            const playdexGame = games.find((game) => game.steamAppId === steamGame.steamAppId);
            return !playdexGame || !playdexGame.genres;
        });

        for (let index = 0; index < gamesNeedingGenres.length; index += 25) {
            const chunk = gamesNeedingGenres.slice(index, index + 25);
            setSyncStatus("Getting genres " + Math.min(index + 25, gamesNeedingGenres.length) + " of " + gamesNeedingGenres.length);

            const genresResponse = await fetch("/api/steam/genres?appIds=" + chunk.map((steamGame) => steamGame.steamAppId).join(","));
            if (genresResponse.ok) {
                const genres = await genresResponse.json();
                for (const steamGame of chunk) {
                    if (genres[steamGame.steamAppId]) {
                        steamGame.genres = genres[steamGame.steamAppId];
                    }
                }
            }
        }

        setGames((currentGames) => mergeSteamGames(currentGames, steamGames));
        setLastSteamSync(Date.now());
        if (achievementProblem === "private") {
            setSyncStatus("Synced " + steamGames.length + " games, but Steam keeps this profile's achievements private. "
                + "In Steam, go to Edit Profile → Privacy Settings and set Game details to Public, then sync again.");
        } else if (achievementProblem === "busy") {
            setSyncStatus("Synced " + steamGames.length + " games, but Steam is limiting requests right now, so achievements "
                + "weren't updated (your saved ones are kept). Try syncing again in an hour or so.");
        } else {
            setSyncStatus("Synced " + steamGames.length + " games from Steam.");
        }
    }

    // A quick sync each time Playdex opens signed in, and when you come back to it after 6 hours or more
    const syncSteamRef = useRef(syncSteam);
    useEffect(() => {
        syncSteamRef.current = syncSteam;
    });
    const lastQuickSync = useRef(0);

    useEffect(() => {
        if (storage !== "server") {
            return;
        }

        function syncIfDue() {
            if (document.visibilityState !== "visible" || Date.now() - lastQuickSync.current < 6 * 60 * 60 * 1000) {
                return;
            }
            lastQuickSync.current = Date.now();
            syncSteamRef.current({ quick: true });
        }

        syncIfDue();
        document.addEventListener("visibilitychange", syncIfDue);
        return () => document.removeEventListener("visibilitychange", syncIfDue);
    }, [storage]);

    function toggleAchievement(gameId, achievementName) {
        setGames(games.map((game) => {
            if (game.id !== gameId) {
                return game;
            }

            return {
                ...game,
                achievements: game.achievements.map((achievement) => {
                    if (achievement.name !== achievementName) {
                        return achievement;
                    }

                    const nowEarned = !achievement.earned;
                    let earnedDate = achievement.earnedDate;
                    if (nowEarned && !earnedDate) {
                        earnedDate = today();
                    }

                    return { ...achievement, earned: nowEarned, earnedDate: earnedDate };
                })
            };
        }));
    }

    function addGame(newGame) {
        setGames([...games, newGame]);
    }

    function addAchievement(gameId, newAchievement) {
        setGames(games.map((game) => {
            if (game.id !== gameId) {
                return game;
            }

            return { ...game, achievements: [...game.achievements, newAchievement] };
        }));
    }

    function deleteGame(gameToDelete) {
        if (!confirm("Delete " + gameToDelete.title + "? You can restore it from Deleted games on the Games page.")) {
            return;
        }

        updateGame(gameToDelete.id, { deleted: true });
    }

    function updateGame(gameId, changes) {
        setGames((currentGames) => currentGames.map((game) => {
            if (game.id !== gameId) {
                return game;
            }

            return { ...game, ...changes };
        }));
    }

    function deleteAchievement(gameId, achievementName) {
        setGames(games.map((game) => {
            if (game.id !== gameId) {
                return game;
            }

            return {
                ...game,
                achievements: game.achievements.filter((achievement) => achievement.name !== achievementName)
            };
        }));
    }

    function updateAchievement(gameId, achievementName, changes) {
        setGames((currentGames) => currentGames.map((game) => {
            if (game.id !== gameId) {
                return game;
            }

            return {
                ...game,
                achievements: game.achievements.map((achievement) => {
                    if (achievement.name !== achievementName) {
                        return achievement;
                    }

                    return { ...achievement, ...changes };
                })
            };
        }));
    }

    function addGoal(newGoal) {
        setGoals([...goals, newGoal]);
    }

    function toggleGoal(goalId) {
        const goalToToggle = goals.find((goal) => goal.id === goalId);
        if (goalToToggle.type === "achievement") {
            const goalGame = games.find((game) => game.id === goalToToggle.gameId);
            const linkedAchievement = goalGame?.achievements.find((achievement) => achievement.name === goalToToggle.achievementName);
            if (linkedAchievement?.source === "steam") {
                alert("This achievement will update after your next Steam sync.");
                return;
            }

            toggleAchievement(goalToToggle.gameId, goalToToggle.achievementName);
            return;
        }

        setGoals(goals.map((goal) => {
            if (goal.id !== goalId) {
                return goal;
            }

            const nowCompleted = !goal.completed;
            const completedDate = nowCompleted
                ? today()
                : null;

            return { ...goal, completed: nowCompleted, completedDate: completedDate };
        }));
    }

    // changes holds only the fields the edit form touched, e.g. { text, gameId, target, tags }
    function updateGoal(goalId, changes) {
        setGoals((currentGoals) => currentGoals.map((goal) => (goal.id === goalId ? { ...goal, ...changes } : goal)));
    }

    function deleteGoal(goalId) {
        setGoals(goals.filter((goal) => goal.id !== goalId));
    }

    function updateGoalProgress(goalId, newProgress) {
        setGoals(goals.map((goal) => {
            if (goal.id !== goalId) {
                return goal;
            }

            const nowCompleted = newProgress >= goal.target;
            let completedDate = null;
            if (nowCompleted) {
                completedDate = goal.completed
                    ? goal.completedDate
                    : today();
            }

            return { ...goal, progress: newProgress, completed: nowCompleted, completedDate: completedDate };
        }));
    }

    function startSession(goalIds, gameIds) {
        setSessions([...sessions, {
            id: crypto.randomUUID(),
            startedDate: today(),
            startedAt: Date.now(),
            goalIds: goalIds,
            gameIds: gameIds,
            ended: false,
            endedDate: null
        }]);
    }

    function updateActiveSession(changeSession) {
        setSessions((currentSessions) => currentSessions.map((session) => {
            if (session.ended) {
                return session;
            }

            return changeSession(session);
        }));
    }

    function pauseSession() {
        updateActiveSession((session) => (session.pausedAt ? session : { ...session, pausedAt: Date.now() }));
    }

    function resumeSession() {
        updateActiveSession((session) => {
            if (!session.pausedAt) {
                return session;
            }

            return {
                ...session,
                pausedMs: (session.pausedMs || 0) + (Date.now() - session.pausedAt),
                pausedAt: null
            };
        });
    }

    function addGoalToSession(goalId) {
        updateActiveSession((session) => ({ ...session, goalIds: [...session.goalIds, goalId] }));
    }

    function addGameToSession(gameId) {
        updateActiveSession((session) => ({ ...session, gameIds: [...(session.gameIds || []), gameId] }));
    }

    function removeGameFromSession(gameId) {
        updateActiveSession((session) => ({
            ...session,
            gameIds: (session.gameIds || []).filter((id) => id !== gameId)
        }));
    }

    function addNewSessionGoal(newGoal) {
        setGoals((currentGoals) => [...currentGoals, newGoal]);
        addGoalToSession(newGoal.id);
    }

    function logPastSession(newSession) {
        setSessions((currentSessions) => [...currentSessions, newSession]);
    }

    function addSessionNote(sessionId, note) {
        setSessions((currentSessions) => currentSessions.map((session) => {
            if (session.id !== sessionId) {
                return session;
            }

            const gameIds = session.gameIds || [];
            return {
                ...session,
                gameIds: gameIds.includes(note.gameId) ? gameIds : [...gameIds, note.gameId],
                summaries: [...(session.summaries || []), note]
            };
        }));
    }

    function deleteSession(sessionId) {
        setSessions((currentSessions) => currentSessions.filter((session) => session.id !== sessionId));
    }

    function endSession(keptGoalIds, summaries) {
        updateActiveSession((session) => ({
            ...session,
            pausedMs: (session.pausedMs || 0) + (session.pausedAt ? Date.now() - session.pausedAt : 0),
            pausedAt: null,
            ended: true,
            endedDate: today(),
            endedAt: Date.now(),
            keptGoalIds: keptGoalIds,
            summaries: summaries
        }));
    }

    function addJournalEntry(gameId, newEntry) {
        setJournalEntries([...journalEntries, { ...newEntry, gameId: gameId }]);
    }

    function deleteJournalEntry(entryId) {
        setJournalEntries(journalEntries.filter((entry) => entry.id !== entryId));
    }

    // screenshots is left out when only the text was edited. An entry with no text and no screenshots is removed
    // (its screenshots are cleared off the server a day later, see server/screenshots.js)
    function updateJournalEntry(entryId, text, screenshots) {
        setJournalEntries((currentEntries) => currentEntries.flatMap((entry) => {
            if (entry.id !== entryId) {
                return [entry];
            }
            const kept = screenshots === undefined ? entry.screenshots || [] : screenshots;
            if (!text && kept.length === 0) {
                return [];
            }
            const updated = { ...entry, text: text };
            if (kept.length > 0) {
                updated.screenshots = kept;
            } else {
                delete updated.screenshots;
            }
            return [updated];
        }));
    }

    // Changes the screenshots on any journal card. target says where they're kept:
    // { kind: "session", id }, { kind: "goal", id }, { kind: "entry", id }, or { kind: "newEntry", gameId, date } for a
    // day of unlocks with no note yet (a picture-only note is made for it). screenshots is the full new list
    function setScreenshots(target, screenshots) {
        const withScreenshots = (thing) => {
            const updated = { ...thing, screenshots: screenshots };
            if (screenshots.length === 0) {
                delete updated.screenshots;
            }
            return updated;
        };

        if (target.kind === "session") {
            setSessions((current) => current.map((session) => (session.id === target.id ? withScreenshots(session) : session)));
        } else if (target.kind === "goal") {
            setGoals((current) => current.map((goal) => (goal.id === target.id ? withScreenshots(goal) : goal)));
        } else if (target.kind === "entry") {
            const entry = journalEntries.find((existing) => existing.id === target.id);
            updateJournalEntry(target.id, entry ? entry.text : "", screenshots);
        } else if (target.kind === "newEntry" && screenshots.length > 0) {
            setJournalEntries((current) => [...current, {
                id: crypto.randomUUID(), gameId: target.gameId, date: target.date, text: "", screenshots: screenshots
            }]);
        }
    }

    // texts lines up with session.summaries; an emptied note is removed
    function updateSessionSummaries(sessionId, texts) {
        setSessions((currentSessions) => currentSessions.map((session) => {
            if (session.id !== sessionId) {
                return session;
            }

            return {
                ...session,
                summaries: session.summaries
                    .map((summary, index) => ({ ...summary, text: texts[index] }))
                    .filter((summary) => summary.text)
            };
        }));
    }

    // The recap that's open, if any. The one for the period that just ended pops up once when Playdex opens signed in.
    // Not in the demo, which saves nothing, so it would pop up on every visit
    const [openRecap, setOpenRecap] = useState(null);
    const checkedForRecap = useRef(false);
    useEffect(() => {
        if (storage !== "server" || checkedForRecap.current) {
            return;
        }

        checkedForRecap.current = true;
        // Last month's recap, and in January last year's comes first. Only one pops up per visit, so in January
        // the year shows on one visit and December on the next
        const periods = new Date().getMonth() === 0 ? [getRecapPeriod("year", 1), getRecapPeriod("month", 1)] : [getRecapPeriod("month", 1)];
        for (const period of periods) {
            if (recapsSeen.includes(period.id)) {
                continue;
            }
            const recap = buildRecap({ games: activeGames, goals: goals, sessions: sessions, journalEntries: journalEntries }, period);
            if (recap) {
                setOpenRecap(recap);
                break;
            }
        }
    }, [storage, recapsSeen, activeGames, goals, sessions, journalEntries]);

    // A finished period's recap counts as watched once it's closed. One still in progress ("so far") doesn't
    function closeRecap() {
        if (openRecap.period.done && !recapsSeen.includes(openRecap.period.id)) {
            setRecapsSeen([...recapsSeen, openRecap.period.id]);
        }
        setOpenRecap(null);
    }

    // Everything Playdex keeps in this browser, bundled into one object for Settings → Backup
    function buildBackup() {
        return {
            app: "playdex",
            version: 1,
            savedAt: today(),
            games: games,
            goals: goals,
            sessions: sessions,
            journalEntries: journalEntries,
            hiddenPlatforms: hiddenPlatforms,
            accentColor: accentColor,
            profile: profile,
            lastSteamSync: lastSteamSync,
            recapsSeen: recapsSeen
        };
    }

    // Replaces everything with the backup's copy. The save effects above then save it as usual
    function restoreBackup(backup) {
        setGames(backup.games);
        setGoals(backup.goals);
        setSessions(backup.sessions);
        setJournalEntries(backup.journalEntries);
        setHiddenPlatforms(backup.hiddenPlatforms || []);
        setAccentColor(backup.accentColor || accentColor);
        if (backup.profile) {
            setProfile(backup.profile);
        }
        setLastSteamSync(backup.lastSteamSync || lastSteamSync);
        setRecapsSeen(backup.recapsSeen || recapsSeen);
    }

    function togglePlatform(platform) {
        if (hiddenPlatforms.includes(platform)) {
            setHiddenPlatforms(hiddenPlatforms.filter((hiddenPlatform) => hiddenPlatform !== platform));
        } else {
            setHiddenPlatforms([...hiddenPlatforms, platform]);
        }
    }

    // Signed out: the welcome page. Steam sends failed sign-ins back with ?signin=failed
    if (storage === "browser") {
        return (
            <>
                <WelcomePage signInFailed={new URLSearchParams(window.location.search).get("signin") === "failed"} />
                {isNewVersionReady && <div className="notices"><UpdateNotice /></div>}
            </>
        );
    }

    if (!gamesLoaded || storage === "checking") {
        return <p className="loading-message">Loading your games…</p>;
    }

    if (storage === "error") {
        return (
            <main className="move-data">
                <h2>Couldn't load your Playdex</h2>
                <p>Your account didn't answer in time. Check the server is running, then try again.</p>
                <div className="button-row">
                    <button type="button" onClick={() => window.location.reload()}>Try again</button>
                    <button type="button" className="button-quiet" onClick={signOut}>Sign out</button>
                </div>
            </main>
        );
    }

    if (storage === "choosing") {
        return (
            <main className="move-data">
                <h2>Welcome, {(account && account.name) || "player"}</h2>
                <p>Your account is new. This browser already has a Playdex saved in it:</p>
                <div className="move-data-owner">
                    {profile.avatarUrl && <img src={profile.avatarUrl} alt="" />}
                    <div>
                        <p className="steam-account-name">{profile.name || "No name set"}</p>
                        <p className="stat-detail">
                            {games.filter((game) => !game.deleted).length} games, {goals.length} goals,
                            {" "}{sessions.length} sessions, {journalEntries.length} journal entries
                        </p>
                    </div>
                </div>
                <p><strong>Is this yours?</strong> Only move it if it is. It can only be moved into one account.</p>
                <div className="button-row">
                    <button type="button" onClick={moveBrowserDataToAccount} disabled={isMovingData}>
                        {isMovingData ? "Moving…" : "Yes, move it to my account"}
                    </button>
                    <button type="button" className="button-quiet" onClick={() => startAccountFresh(account)} disabled={isMovingData}>
                        No, start fresh
                    </button>
                </div>
                {moveError && <p className="field-hint">{moveError}</p>}
            </main>
        );
    }

    return (
        <>
        {isDemo && <DemoBar />}
        {(hasSaveProblem || isNewVersionReady || isQuickSyncing) && (
            <div className="notices">
                {isQuickSyncing && (
                    <div className="update-notice" role="status">
                        <p>Syncing with Steam…</p>
                    </div>
                )}
                {hasSaveProblem && <SaveStatusBar problems={saveProblems} />}
                {isNewVersionReady && <UpdateNotice isDemo={isDemo} />}
            </div>
        )}
        {openRecap && <RecapStory recap={openRecap} onClose={closeRecap} />}
        <div className="app-layout">
            <Sidebar games={activeGames} profile={profile} goals={goals} activeSession={activeSession} steamAvatarUrl={account && account.avatarUrl} isDemo={isDemo} />

            <main>
                <ScrollToTop />
                <Routes>
                    <Route
                        path="/"
                        element={
                            <GamesPage
                                games={sortedGames}
                                sessions={sessions}
                                onAddGame={addGame}
                                onDeleteGame={deleteGame}
                                onRestoreGame={(gameId) => updateGame(gameId, { deleted: false })}
                            />
                        }
                    />
                    <Route
                        path="/games/:gameId"
                        element={
                            <GamePage
                                games={sortedGames}
                                onAddAchievement={addAchievement}
                                onToggleAchievement={toggleAchievement}
                                onDeleteAchievement={deleteAchievement}
                                onUpdateAchievement={updateAchievement}
                                onUpdateGame={updateGame}
                                goals={goals}
                                sessions={sessions}
                                journalEntries={journalEntries}
                                onAddJournalEntry={addJournalEntry}
                                onDeleteJournalEntry={deleteJournalEntry}
                                onUpdateJournalEntry={updateJournalEntry}
                                onDeleteSession={deleteSession}
                                onAddSessionNote={addSessionNote}
                                onUpdateSessionSummaries={updateSessionSummaries}
                                onDeleteGoal={deleteGoal}
                                onSetScreenshots={setScreenshots}
                            />
                        }
                    />
                    <Route
                        path="/goals"
                        element={
                            <GoalsPage
                                goals={goals}
                                games={sortedGames}
                                onAddGoal={addGoal}
                                onToggleGoal={toggleGoal}
                                onDeleteGoal={deleteGoal}
                                onUpdateGoalProgress={updateGoalProgress}
                                onUpdateGoal={updateGoal}
                            />
                        }
                    />
                    <Route
                        path="/session"
                        element={
                            <SessionPage
                                goals={goals}
                                games={sortedGames}
                                activeSession={activeSession}
                                lastKeptGoalIds={lastKeptGoalIds}
                                onStartSession={startSession}
                                onEndSession={endSession}
                                onPauseSession={pauseSession}
                                onResumeSession={resumeSession}
                                onAddGoalToSession={addGoalToSession}
                                onAddGameToSession={addGameToSession}
                                onRemoveGameFromSession={removeGameFromSession}
                                onAddNewGoal={addNewSessionGoal}
                                onAddGoal={addGoal}
                                onToggleGoal={toggleGoal}
                                onDeleteGoal={deleteGoal}
                                onUpdateGoalProgress={updateGoalProgress}
                                onUpdateGoal={updateGoal}
                                onUpdateGame={updateGame}
                            />
                        }
                    />
                    <Route
                        path="/journal"
                        element={
                            <JournalPage
                                games={sortedGames}
                                goals={goals}
                                sessions={sessions}
                                journalEntries={journalEntries}
                                onDeleteSession={deleteSession}
                                onAddEntry={addJournalEntry}
                                onLogPastSession={logPastSession}
                                onAddSessionNote={addSessionNote}
                                onUpdateAchievement={updateAchievement}
                                onDeleteEntry={deleteJournalEntry}
                                onUpdateEntry={updateJournalEntry}
                                onUpdateSessionSummaries={updateSessionSummaries}
                                onDeleteGoal={deleteGoal}
                                onSetScreenshots={setScreenshots}
                            />
                        }
                    />
                    <Route
                        path="/summary"
                        element={<SummaryPage games={activeGames} goals={goals} sessions={sessions} journalEntries={journalEntries} hiddenPlatforms={hiddenPlatforms} onOpenRecap={setOpenRecap} />}
                    />
                    <Route
                        path="/settings"
                        element={
                            <SettingsPage
                                key={profile.steamId || "no-steam-id"}
                                isDemo={isDemo}
                                account={account}
                                onSignOut={signOut}
                                games={activeGames}
                                hiddenPlatforms={hiddenPlatforms}
                                onTogglePlatform={togglePlatform}
                                accentColor={accentColor}
                                onChangeAccent={setAccentColor}
                                profile={profile}
                                onUpdateProfile={updateProfile}
                                onSyncSteam={syncSteam}
                                isSyncing={isSyncing}
                                syncStatus={syncStatus}
                                lastSteamSync={lastSteamSync}
                                onBuildBackup={buildBackup}
                                onRestoreBackup={restoreBackup}
                            />
                        }
                    />
                </Routes>
            </main>
        </div>
        </>
    );
}

export default App;

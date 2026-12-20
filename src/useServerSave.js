import { useEffect, useRef, useState } from "react";
import { stableJson } from "./mergeParts";

// How this device keeps your account's parts in step. App keeps one `sync` record in a ref, shared by all five parts:
//   sync.parts.goals  = { version: 1766251234567, json: "[...]" }  the account's copy, as far as this device knows.
//                       version is null when the account has never saved that part
//   sync.saving.goals = true while a save is on its way, so only one goes at a time
export function createSync() {
    return { parts: {}, saving: {} };
}

// Writes down the account's copy of a part, after loading or saving it
export function recordPart(sync, part, data, version) {
    sync.parts[part] = { version: version ?? null, json: stableJson(data) };
}

// Sends one part. The version header tells the server which copy this one grew from, so it can refuse if another
// device saved in between. Answers with what happened:
//   { result: "saved" }, { result: "conflict", data, version } (the account's newer copy),
//   { result: "offline" } (no answer, try again), { result: "failed" } (server error, try again),
//   { result: "signedOut" }, { result: "outdated" } (this page is older than the server), { result: "rejected" }
export async function savePart(sync, part, value, keepalive = false) {
    const record = sync.parts[part];
    const json = stableJson(value);
    sync.saving[part] = true;

    try {
        const response = await fetch("/api/data/" + part, {
            method: "PUT",
            keepalive: keepalive,
            headers: {
                "Content-Type": "application/json",
                "X-Playdex-Version": record && record.version !== null ? String(record.version) : "none"
            },
            body: JSON.stringify(value)
        });

        if (response.ok) {
            const { version } = await response.json();
            sync.parts[part] = { version: version, json: json };
            return { result: "saved" };
        }
        if (response.status === 409) {
            const { data, version } = await response.json();
            return { result: "conflict", data: data, version: version };
        }
        if (response.status === 401) {
            return { result: "signedOut" };
        }
        if (response.status === 428) {
            return { result: "outdated" };
        }
        return { result: response.status >= 500 ? "failed" : "rejected" };
    } catch {
        return { result: "offline" };
    } finally {
        sync.saving[part] = false;
    }
}

const retryDelay = 5000;

// Saves one part of your Playdex (e.g. "goals") to your account a moment after it changes.
// - Waits 400 ms so a burst of changes (typing a progress number, a Steam sync) becomes one save
// - Only while `enabled` (signed in and your data has loaded). Data that just came from the account isn't sent back,
//   because it matches sync.parts
// - If another device saved first, onResult gets the newer copy to combine with this one; the combined copy then saves
// - No connection or a server error: tries again every 5 seconds, and straight away when the connection comes back
// - Closing or hiding the tab sends a waiting save immediately instead of dropping it
export function useServerSave(part, value, enabled, syncRef, onResult) {
    // Bumped after every save attempt, so the effect looks again at whatever is on screen by then
    const [attempt, setAttempt] = useState(0);
    const wasEnabled = useRef(false);
    const lastFailed = useRef(false);
    // Signed out, or this page is out of date: saving again can't work until the page is reloaded
    const stopped = useRef(false);
    // What's waiting for its timer, so the tab closing can send it at once
    const waiting = useRef(null);
    const onResultRef = useRef(onResult);

    useEffect(() => {
        onResultRef.current = onResult;
    });

    useEffect(() => {
        if (!enabled) {
            wasEnabled.current = false;
            waiting.current = null;
            return;
        }

        const sync = syncRef.current;
        const json = stableJson(value);
        if (!wasEnabled.current) {
            wasEnabled.current = true;
            // Nothing known about the account's copy (e.g. a brand-new account): what's showing counts as saved
            if (!sync.parts[part]) {
                sync.parts[part] = { version: null, json: json };
            }
        }

        if (stopped.current || json === sync.parts[part].json) {
            waiting.current = null;
            return;
        }

        // A save is already on its way; when it finishes, `attempt` changes and this runs again with the latest copy
        if (sync.saving[part]) {
            return;
        }

        waiting.current = value;
        const timer = setTimeout(async () => {
            // Already sent because the tab was hidden
            if (waiting.current === null) {
                return;
            }
            waiting.current = null;
            const outcome = await savePart(sync, part, value);
            lastFailed.current = outcome.result === "offline" || outcome.result === "failed";
            stopped.current = ["signedOut", "outdated", "rejected"].includes(outcome.result);
            onResultRef.current(part, outcome);
            setAttempt((count) => count + 1);
        }, lastFailed.current ? retryDelay : 400);

        return () => clearTimeout(timer);
    }, [part, value, enabled, syncRef, attempt]);

    useEffect(() => {
        function sendNow() {
            if (document.visibilityState === "hidden" && waiting.current !== null) {
                const value = waiting.current;
                waiting.current = null;
                // keepalive lets the save finish after the tab closes, but browsers only allow it for small saves (64 KB)
                savePart(syncRef.current, part, value, JSON.stringify(value).length < 60000).then((outcome) => {
                    onResultRef.current(part, outcome);
                    setAttempt((count) => count + 1);
                });
            }
        }

        function retryNow() {
            if (lastFailed.current) {
                lastFailed.current = false;
                setAttempt((count) => count + 1);
            }
        }

        document.addEventListener("visibilitychange", sendNow);
        window.addEventListener("pagehide", sendNow);
        window.addEventListener("online", retryNow);
        return () => {
            document.removeEventListener("visibilitychange", sendNow);
            window.removeEventListener("pagehide", sendNow);
            window.removeEventListener("online", retryNow);
        };
    }, [part, syncRef]);
}

// Sends every part at once, for an account that has never saved them (moving this browser's data into a new account,
// or starting fresh). Records each part's version. Throws if any part didn't save
export async function saveAllParts(sync, parts) {
    const outcomes = await Promise.all(Object.entries(parts).map(([part, value]) => {
        delete sync.parts[part];
        return savePart(sync, part, value);
    }));
    if (outcomes.some((outcome) => outcome.result !== "saved")) {
        throw new Error("Some of your data didn't save");
    }
}

import express from "express";
import { prisma } from "./db.js";
import { getSignedInSteamId } from "./auth.js";
import { clearUnlistedScreenshots, partsWithScreenshots } from "./screenshots.js";

// The parts of a person's Playdex, matching the backup file. "settings" holds hiddenPlatforms, accentColor and profile
const parts = ["games", "goals", "sessions", "journalEntries", "settings"];

// Whose data it is always comes from the sign-in cookie, never from the request, so nobody can read or overwrite someone else's
function requireSignIn(request, response) {
    const steamId = getSignedInSteamId(request);
    if (!steamId) {
        response.status(401).json({ error: "Sign in through Steam first" });
    }
    return steamId;
}

// Each saved part has a version: the moment it was last saved, in milliseconds, e.g. 1766251234567.
// A device sends back the version its copy came from, so the server can tell when another device saved in between
function versionOf(row) {
    return row.updatedAt.getTime();
}

export function addDataRoutes(app) {
    // Everything saved for the signed-in person, plus each part's version:
    // { parts: { games: [...], goals: [...] }, versions: { games: 1766251234567, goals: ... } }. Parts never saved are left out
    app.get("/api/data", async (request, response) => {
        const steamId = requireSignIn(request, response);
        if (!steamId) {
            return;
        }

        const rows = await prisma.savedPart.findMany({ where: { steamId: steamId } });
        response.json({
            parts: Object.fromEntries(rows.map((row) => [row.part, row.data])),
            versions: Object.fromEntries(rows.map((row) => [row.part, versionOf(row)]))
        });
    });

    // Only the versions, e.g. { games: 1766251234567, goals: ... }. Cheap enough to ask every time you come back to the
    // app, so the (much bigger) parts are only downloaded when another device has changed them
    app.get("/api/data/versions", async (request, response) => {
        const steamId = requireSignIn(request, response);
        if (!steamId) {
            return;
        }

        const rows = await prisma.savedPart.findMany({ where: { steamId: steamId }, select: { part: true, updatedAt: true } });
        response.json(Object.fromEntries(rows.map((row) => [row.part, versionOf(row)])));
    });

    // One part and its version: { data: [...], version: 1766251234567 }, or { data: null, version: null } if never saved
    app.get("/api/data/:part", async (request, response) => {
        const steamId = requireSignIn(request, response);
        if (!steamId) {
            return;
        }

        if (!parts.includes(request.params.part)) {
            response.status(400).json({ error: "Unknown part" });
            return;
        }

        const row = await prisma.savedPart.findUnique({ where: { steamId_part: { steamId: steamId, part: request.params.part } } });
        response.json(row ? { data: row.data, version: versionOf(row) } : { data: null, version: null });
    });

    // Saves one part, replacing what was there, but only if nobody saved it since this device's copy.
    // The X-Playdex-Version header says which version the copy came from ("none" when the account has never saved it).
    // If another device saved in between, nothing is written: the answer is 409 with the newer copy, so this device can
    // combine both sets of changes and try again. The games list can be a few MB (achievements, covers), hence the higher limit
    app.put("/api/data/:part", express.json({ limit: "25mb" }), async (request, response) => {
        const steamId = requireSignIn(request, response);
        if (!steamId) {
            return;
        }

        const part = request.params.part;
        if (!parts.includes(part) || request.body === undefined) {
            response.status(400).json({ error: "Unknown part or nothing to save" });
            return;
        }

        // A tab still running the Playdex from before versions existed. Refusing is safer than letting it overwrite newer data
        const basedOn = request.get("X-Playdex-Version");
        if (basedOn === undefined) {
            response.status(428).json({ error: "Playdex has been updated. Reload the page to keep saving." });
            return;
        }

        const where = { steamId_part: { steamId: steamId, part: part } };
        let saved = false;
        let newVersion = Date.now();

        if (basedOn === "none") {
            try {
                await prisma.savedPart.create({ data: { steamId: steamId, part: part, data: request.body, updatedAt: new Date(newVersion) } });
                saved = true;
            } catch (error) {
                // P2002: the row already exists, so another device saved this part first
                if (error.code !== "P2002") {
                    throw error;
                }
            }
        } else {
            const expected = Number(basedOn);
            if (!Number.isFinite(expected)) {
                response.status(400).json({ error: "X-Playdex-Version must be a version number or \"none\"" });
                return;
            }
            // Always later than the version being replaced, even if two saves land in the same millisecond
            newVersion = Math.max(newVersion, expected + 1);
            // The version check and the write happen in one step, so two devices saving at once can't both get through
            const result = await prisma.savedPart.updateMany({
                where: { steamId: steamId, part: part, updatedAt: new Date(expected) },
                data: { data: request.body, updatedAt: new Date(newVersion) }
            });
            saved = result.count === 1;
        }

        if (saved) {
            response.json({ saved: part, version: newVersion });
            // These parts decide which screenshots are still wanted. Done after answering, so saving never waits on it
            if (partsWithScreenshots.includes(part)) {
                clearUnlistedScreenshots(steamId)
                    .catch((error) => console.error("Couldn't clear out unused screenshots", error));
            }
            return;
        }

        const current = await prisma.savedPart.findUnique({ where: where });
        response.status(409).json({
            error: "Changed on another device",
            data: current ? current.data : null,
            version: current ? versionOf(current) : null
        });
    });
}

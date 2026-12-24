import express from "express";
import { prisma } from "./db.js";
import { getSignedInSteamId } from "./auth.js";

// Screenshots added to the journal: on entries, sessions and completed goals. Each one is stored on its own (not inside the journal), so editing a note
// never re-sends its pictures. The app shrinks them before uploading, so one is usually a few hundred KB
export const screenshotLimit = 100;
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
// Ids are UUIDs made by the app, e.g. "3f2b1c9e-8a7d-4e6f-9b1a-2c3d4e5f6a7b"
const idPattern = /^[0-9a-f-]{36}$/;
// Uploaded but not in any entry yet (still writing the note, or the note was deleted): kept this long before clearing out
const graceMs = 24 * 60 * 60 * 1000;

function requireSignIn(request, response) {
    const steamId = getSignedInSteamId(request);
    if (!steamId) {
        response.status(401).json({ error: "Sign in through Steam first" });
    }
    return steamId;
}

// The parts that can list screenshots
export const partsWithScreenshots = ["journalEntries", "sessions", "goals"];

// The screenshot ids saved parts list, e.g. ["3f2b...", "a91c..."]
function listedIds(parts) {
    return parts.flatMap((list) => (Array.isArray(list) ? list : []))
        .flatMap((thing) => (Array.isArray(thing?.screenshots) ? thing.screenshots : []))
        .map((screenshot) => screenshot?.id)
        .filter((id) => typeof id === "string");
}

// Called after the journal, sessions or goals save: clears out screenshots none of them lists any more, once they're
// a day old. A part only saves once it's up to date with every device (see data.js), so together they're the true list
export async function clearUnlistedScreenshots(steamId) {
    const rows = await prisma.savedPart.findMany({ where: { steamId: steamId, part: { in: partsWithScreenshots } } });
    await prisma.screenshot.deleteMany({
        where: {
            steamId: steamId,
            id: { notIn: listedIds(rows.map((row) => row.data)) },
            createdAt: { lt: new Date(Date.now() - graceMs) }
        }
    });
}

export function addScreenshotRoutes(app) {
    // Upload one screenshot. The body is the picture itself, with its type in Content-Type.
    // Sending the same id again (e.g. restoring a backup) keeps the one already there
    app.put("/api/screenshots/:id", express.raw({ type: allowedTypes, limit: "5mb" }), async (request, response) => {
        const steamId = requireSignIn(request, response);
        if (!steamId) {
            return;
        }

        const id = request.params.id;
        const contentType = request.get("Content-Type");
        if (!idPattern.test(id) || !allowedTypes.includes(contentType) || !Buffer.isBuffer(request.body) || request.body.length === 0) {
            response.status(400).json({ error: "That isn't a picture Playdex can keep" });
            return;
        }

        const where = { steamId_id: { steamId: steamId, id: id } };
        if (await prisma.screenshot.findUnique({ where: where, select: { id: true } })) {
            // Counts as new again, so a restored backup's pictures get the same day's grace as fresh ones
            await prisma.screenshot.update({ where: where, data: { createdAt: new Date() } });
            response.json({ saved: id });
            return;
        }

        const count = await prisma.screenshot.count({ where: { steamId: steamId } });
        if (count >= screenshotLimit) {
            response.status(409).json({ error: "You've reached " + screenshotLimit + " screenshots. Remove some from older entries to add more." });
            return;
        }

        try {
            await prisma.screenshot.create({ data: { steamId: steamId, id: id, contentType: contentType, data: request.body } });
        } catch (error) {
            // P2002: the same upload arrived twice at once; the first one already saved it
            if (error.code !== "P2002") {
                throw error;
            }
        }
        response.json({ saved: id });
    });

    // Show one screenshot. Only its owner can see it. A screenshot never changes, so browsers can keep it for a year
    app.get("/api/screenshots/:id", async (request, response) => {
        const steamId = requireSignIn(request, response);
        if (!steamId) {
            return;
        }

        const screenshot = idPattern.test(request.params.id)
            ? await prisma.screenshot.findUnique({ where: { steamId_id: { steamId: steamId, id: request.params.id } } })
            : null;
        if (!screenshot) {
            response.status(404).json({ error: "No such screenshot" });
            return;
        }

        response.set("Content-Type", screenshot.contentType);
        response.set("Cache-Control", "private, max-age=31536000, immutable");
        response.send(Buffer.from(screenshot.data));
    });
}

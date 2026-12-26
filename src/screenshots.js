import { isDemo } from "./demoMode";

// Screenshots on journal entries. An entry lists its own, e.g. screenshots: [{ id: "3f2b...", width: 1920, height: 1080 }],
// and the pictures themselves are stored on their own on the server (see server/screenshots.js)
export const screenshotsPerEntry = 4;
// The longest side after shrinking. 1920 keeps a 1080p game capture at full size; a 4K capture becomes 1080p
const longestSide = 1920;

// In the demo nothing goes to the server: pictures stay in this tab and vanish on refresh, like everything else
const demoPictures = new Map();

// In the demo, pictures added this visit are kept in memory; the demo's own sample ones are files in public/demo/shots
export function screenshotUrl(id) {
    return isDemo ? demoPictures.get(id) || "/demo/shots/" + id + ".webp" : "/api/screenshots/" + id;
}

// Makes a screenshot small enough to upload quickly: at most 1920px on its longest side, saved as a JPEG.
// A 4K PNG game capture of 10+ MB usually ends up around 300-500 KB
export async function shrinkScreenshot(file) {
    let image;
    try {
        image = await createImageBitmap(file);
    } catch {
        throw new Error("That file isn't a picture Playdex can read.");
    }

    const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
    const width = Math.round(image.width * scale);
    const height = Math.round(image.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(image, 0, 0, width, height);
    image.close();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) {
        throw new Error("That picture couldn't be shrunk.");
    }
    return { blob: blob, width: width, height: height };
}

// Stores one picture under the given id. Throws an error with a message to show if it didn't work
export async function uploadScreenshot(id, blob) {
    if (isDemo) {
        demoPictures.set(id, URL.createObjectURL(blob));
        return;
    }

    let response;
    try {
        response = await fetch("/api/screenshots/" + id, { method: "PUT", headers: { "Content-Type": blob.type }, body: blob });
    } catch {
        throw new Error("Couldn't reach Playdex. Check your connection and try again.");
    }
    if (!response.ok) {
        const { error } = await response.json().catch(() => ({}));
        throw new Error(error || "That screenshot didn't upload. Try again.");
    }
}

// Screenshots can sit on journal entries, sessions and goals: [{ screenshots: [...] }, ...] -> ["3f2b...", ...]
export function listScreenshotIds(...lists) {
    return [...new Set(lists.flat().flatMap((thing) => (Array.isArray(thing?.screenshots) ? thing.screenshots : []))
        .map((screenshot) => screenshot?.id)
        .filter((id) => typeof id === "string"))];
}

// Every screenshot in the backup's journal, sessions and goals, for the backup file: { "3f2b...": "data:image/jpeg;base64,..." }
export async function collectScreenshots(backup) {
    const ids = listScreenshotIds(backup.journalEntries, backup.sessions, backup.goals);
    const pictures = {};
    for (const id of ids) {
        const response = await fetch(screenshotUrl(id));
        if (!response.ok) {
            continue;
        }
        const blob = await response.blob();
        pictures[id] = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(blob);
        });
    }
    return pictures;
}

// Puts a backup's screenshots back on the server, under the same ids its entries list
export async function restoreScreenshots(pictures) {
    for (const [id, dataUrl] of Object.entries(pictures || {})) {
        const blob = await (await fetch(dataUrl)).blob();
        await uploadScreenshot(id, blob);
    }
}

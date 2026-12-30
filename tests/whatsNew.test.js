import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_VERSION, changelog } from "../src/changelog.js";
import { compareVersions, entriesToShow, readStartup } from "../src/whatsNew.js";

// A made-up history, newest first, so the rules can be tried with more than one update
const history = ["1.5", "1.4", "1.3", "1.2", "1.1", "1.0"].map((version) => ({ version, date: "2026-12-29", notes: ["Note for " + version] }));
const versionsOf = (entries) => entries.map((entry) => entry.version);

test("versions compare as numbers, part by part", () => {
    assert.ok(compareVersions("1.10", "1.9") > 0);
    assert.ok(compareVersions("1.9", "1.10") < 0);
    assert.ok(compareVersions("2.0", "1.99") > 0);
    assert.equal(compareVersions("1.2", "1.2"), 0);
    assert.equal(compareVersions("1.2", "1.2.0"), 0);
    assert.ok(compareVersions("1.2.1", "1.2") > 0);
});

test("a new user sees nothing", () => {
    assert.deepEqual(entriesToShow(history, null, false), []);
});

test("someone updating from before this pop-up existed sees only the latest entry", () => {
    assert.deepEqual(versionsOf(entriesToShow(history, null, true)), ["1.5"]);
});

test("someone already up to date sees nothing", () => {
    assert.deepEqual(entriesToShow(history, "1.5", true), []);
});

test("one update behind shows that one entry", () => {
    assert.deepEqual(versionsOf(entriesToShow(history, "1.4", true)), ["1.5"]);
});

test("more than 3 new versions shows only the 3 newest", () => {
    assert.deepEqual(versionsOf(entriesToShow(history, "1.0", true)), ["1.5", "1.4", "1.3"]);
});

test("startup reads the seen version and spots saved data", () => {
    const storage = (items) => ({
        length: Object.keys(items).length,
        key: (index) => Object.keys(items)[index] ?? null,
        getItem: (key) => items[key] ?? null,
    });
    assert.deepEqual(readStartup(storage({})), { seenVersion: null, hasSavedData: false });
    assert.deepEqual(readStartup(storage({ "playdex-seen-version": "1.0" })), { seenVersion: "1.0", hasSavedData: false });
    assert.deepEqual(readStartup(storage({ "playdex-goals": "[]" })), { seenVersion: null, hasSavedData: true });
});

test("the changelog is sorted newest first and APP_VERSION is its first entry", () => {
    for (let index = 1; index < changelog.length; index++) {
        assert.ok(compareVersions(changelog[index - 1].version, changelog[index].version) > 0, changelog[index - 1].version + " should be newer than " + changelog[index].version);
    }
    assert.equal(APP_VERSION, changelog[0].version);
    for (const entry of changelog) {
        assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
        assert.ok(entry.notes.length > 0);
    }
});

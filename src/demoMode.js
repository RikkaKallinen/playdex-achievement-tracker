// Demo mode: the real app filled with sample data (demoData.js), for anyone without a Steam account.
// Opening any page with ?demo starts it. Moving around the app drops ?demo from the address, so this tab also
// keeps a note that it's in the demo: refreshing then starts the demo over instead of leaving it.
// The note is only a "yes", never any of your data, and it disappears when the tab closes
const noteName = "playdex-demo";

const askedForDemo = new URLSearchParams(window.location.search).has("demo");
const isRefresh = performance.getEntriesByType("navigation")[0]?.type === "reload";

// Worked out once per page load, so the app can never switch between the demo and an account halfway through
export const isDemo = askedForDemo || (isRefresh && sessionStorage.getItem(noteName) === "yes");

if (isDemo) {
    sessionStorage.setItem(noteName, "yes");
} else {
    sessionStorage.removeItem(noteName);
}

// All three are full page loads, so nothing from one side is still around on the other
export function startDemo() {
    window.location.assign("/?demo");
}

export function exitDemo() {
    sessionStorage.removeItem(noteName);
    window.location.assign("/");
}

export function signInFromDemo() {
    sessionStorage.removeItem(noteName);
    window.location.assign("/api/auth/steam");
}

// A day the way Playdex stores it, "2026-12-27", in your own timezone
export function toDateString(date) {
    return date.toLocaleDateString("en-CA");
}

// Today, e.g. "2026-12-27"
export function today() {
    return toDateString(new Date());
}

// "2h 15m", "45m"
export function formatMinutes(minutes) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) {
        return rest + "m";
    }
    return rest === 0 ? hours + "h" : hours + "h " + rest + "m";
}

export function formatDate(dateString) {
    return new Date(dateString + "T00:00").toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric"
    });
}

// When something happened, in friendly words: "just now", "5 minutes ago", "3 hours ago", "yesterday at 4:12 PM", "Dec 20 at 4:12 PM"
export function formatTimeAgo(timestamp, now = Date.now()) {
    const minutes = Math.floor((now - timestamp) / 60000);
    const time = new Date(timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

    if (minutes < 1) {
        return "just now";
    }
    if (minutes < 60) {
        return minutes === 1 ? "1 minute ago" : minutes + " minutes ago";
    }
    if (minutes < 12 * 60) {
        const hours = Math.floor(minutes / 60);
        return hours === 1 ? "1 hour ago" : hours + " hours ago";
    }

    const day = new Date(timestamp);
    const thisDay = new Date(now);
    const yesterday = new Date(thisDay.getFullYear(), thisDay.getMonth(), thisDay.getDate() - 1);
    if (day.toDateString() === thisDay.toDateString()) {
        return "today at " + time;
    }
    if (day.toDateString() === yesterday.toDateString()) {
        return "yesterday at " + time;
    }
    return day.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + time;
}

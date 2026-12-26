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
    const today = new Date(now);
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (day.toDateString() === today.toDateString()) {
        return "today at " + time;
    }
    if (day.toDateString() === yesterday.toDateString()) {
        return "yesterday at " + time;
    }
    return day.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + time;
}

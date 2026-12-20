// Shows up only when a save is stuck, so changes never quietly go missing. problems is e.g. { goals: "offline" }
const messages = {
    signedOut: "You've been signed out, so your latest changes aren't saved.",
    outdated: "Playdex has been updated. Reload the page to keep saving.",
    rejected: "Your latest change couldn't be saved. Reload the page to try again.",
    offline: "Can't reach Playdex right now. Keep this tab open and your changes will save once it's back.",
    failed: "Can't reach Playdex right now. Keep this tab open and your changes will save once it's back."
};

// The most serious problem is the one shown
const order = ["signedOut", "outdated", "rejected", "offline", "failed"];

function SaveStatusBar({ problems }) {
    const problem = order.find((name) => Object.values(problems).includes(name));
    if (!problem) {
        return null;
    }

    return (
        <div className="save-status" role="status">
            <p>{messages[problem]}</p>
            {problem === "signedOut" && (
                <button type="button" onClick={() => { window.location.href = "/api/auth/steam"; }}>Sign in again</button>
            )}
            {(problem === "outdated" || problem === "rejected") && (
                <button type="button" onClick={() => window.location.reload()}>Reload</button>
            )}
        </div>
    );
}

export default SaveStatusBar;

// Offers a refresh once a newer Playdex is online. Refreshing is safe: a change that's still waiting to save is sent
// as the page closes, and if a save is stuck the browser asks first
function UpdateNotice({ isDemo }) {
    return (
        <div className="update-notice" role="status">
            <p>
                A new version of Playdex is ready.
                {isDemo && " Refreshing starts the demo over."}
            </p>
            <button type="button" onClick={() => window.location.reload()}>Refresh</button>
        </div>
    );
}

export default UpdateNotice;

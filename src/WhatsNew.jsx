import { useEffect, useRef, useState } from "react";
import { APP_VERSION } from "./changelog";
import { SEEN_VERSION_KEY } from "./whatsNew";

// "Updated to version 1.1": shown once after an update, listing what changed since this device last opened Playdex.
// Closing it (Got it, or Escape) remembers this version, so it doesn't come back until the next update
function WhatsNew({ entries }) {
    const dialogRef = useRef(null);
    const [isOpen, setIsOpen] = useState(entries.length > 0);

    useEffect(() => {
        if (isOpen && !dialogRef.current.open) {
            dialogRef.current.showModal();
        }
    }, [isOpen]);

    if (!isOpen) {
        return null;
    }

    function close() {
        localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION);
        setIsOpen(false);
    }

    return (
        <dialog ref={dialogRef} className="whats-new" aria-labelledby="whats-new-title" onClose={close}>
            <h2 id="whats-new-title">Updated to version {APP_VERSION}</h2>
            <p>You're on the newest version. Here's what changed:</p>
            {entries.map((entry) => (
                <section key={entry.version}>
                    {entries.length > 1 && <p className="label">Version {entry.version}</p>}
                    <ul>
                        {entry.notes.map((note) => <li key={note}>{note}</li>)}
                    </ul>
                </section>
            ))}
            <button type="button" onClick={close}>Got it</button>
        </dialog>
    );
}

export default WhatsNew;

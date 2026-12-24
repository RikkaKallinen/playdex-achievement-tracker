import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, X } from "lucide-react";
import { screenshotsPerEntry, screenshotUrl, shrinkScreenshot, uploadScreenshot } from "./screenshots";

// The screenshots part of a journal form. Wraps the form's text box (children), so a screenshot can also be pasted
// into it (Ctrl/Cmd+V) or dragged onto it. Each picture uploads straight away; onBusyChange(true) while any are going,
// so the form can wait before saving. screenshots is the list the entry will keep: [{ id, width, height }]
export function ScreenshotPicker({ screenshots, onChange, onBusyChange, autoFocus = false, children }) {
    const inputRef = useRef(null);
    const dropRef = useRef(null);
    // Pictures still uploading, shown with a spinner: [{ key, previewUrl }]
    const [uploading, setUploading] = useState([]);
    const [message, setMessage] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    // Uploads finish one by one, so they add to the latest list, not the one from when they started
    const latest = useRef(screenshots);

    useEffect(() => {
        latest.current = screenshots;
    }, [screenshots]);

    // With no text box to click into, the area itself takes focus so Cmd/Ctrl+V pastes straight away
    useEffect(() => {
        if (autoFocus) {
            dropRef.current.focus();
        }
    }, [autoFocus]);

    useEffect(() => {
        onBusyChange(uploading.length > 0);
    }, [uploading.length, onBusyChange]);

    async function addFiles(fileList) {
        const files = [...fileList].filter((file) => file.type.startsWith("image/"));
        if (files.length === 0) {
            return;
        }

        const room = screenshotsPerEntry - latest.current.length - uploading.length;
        if (room <= 0) {
            setMessage("An entry can have up to " + screenshotsPerEntry + " screenshots.");
            return;
        }
        setMessage(files.length > room ? "Only the first " + room + " fit. An entry can have up to " + screenshotsPerEntry + "." : "");

        for (const file of files.slice(0, room)) {
            const key = crypto.randomUUID();
            const previewUrl = URL.createObjectURL(file);
            setUploading((current) => [...current, { key: key, previewUrl: previewUrl }]);

            try {
                const { blob, width, height } = await shrinkScreenshot(file);
                await uploadScreenshot(key, blob);
                const next = [...latest.current, { id: key, width: width, height: height }];
                latest.current = next;
                onChange(next);
            } catch (error) {
                setMessage(error.message);
            } finally {
                setUploading((current) => current.filter((upload) => upload.key !== key));
                URL.revokeObjectURL(previewUrl);
            }
        }
    }

    function handlePaste(event) {
        const files = [...event.clipboardData.files];
        if (files.some((file) => file.type.startsWith("image/"))) {
            event.preventDefault();
            addFiles(files);
        }
    }

    function handleDrop(event) {
        event.preventDefault();
        setIsDragging(false);
        addFiles(event.dataTransfer.files);
    }

    const isFull = screenshots.length + uploading.length >= screenshotsPerEntry;

    return (
        <div
            ref={dropRef}
            tabIndex={autoFocus ? -1 : undefined}
            className={isDragging ? "screenshot-drop dragging" : "screenshot-drop"}
            onPaste={handlePaste}
            onDragOver={(event) => {
                if ([...event.dataTransfer.types].includes("Files")) {
                    event.preventDefault();
                    setIsDragging(true);
                }
            }}
            onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    setIsDragging(false);
                }
            }}
            onDrop={handleDrop}
        >
            {children}

            <div className="screenshot-picker">
                {screenshots.map((screenshot) => (
                    <span key={screenshot.id} className="screenshot-thumb">
                        <img src={screenshotUrl(screenshot.id)} alt="" />
                        <button
                            type="button"
                            className="screenshot-remove"
                            aria-label="Remove this screenshot"
                            onClick={() => onChange(screenshots.filter((kept) => kept.id !== screenshot.id))}
                        >
                            <X size={14} aria-hidden="true" />
                        </button>
                    </span>
                ))}
                {uploading.map((upload) => (
                    <span key={upload.key} className="screenshot-thumb uploading" aria-label="Uploading a screenshot">
                        <img src={upload.previewUrl} alt="" />
                        <LoaderCircle className="screenshot-spinner" size={22} aria-hidden="true" />
                    </span>
                ))}
                {!isFull && (
                    <button type="button" className="button-quiet screenshot-add" onClick={() => inputRef.current.click()}>
                        <ImagePlus size={18} aria-hidden="true" />
                        Add screenshots
                    </button>
                )}
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={(event) => {
                        addFiles(event.target.files);
                        // Clearing it lets the same picture be picked again
                        event.target.value = "";
                    }}
                />
            </div>
            <p className="stat-detail screenshot-hint">
                {message || "Up to " + screenshotsPerEntry + ". You can also paste one or drag it here."}
            </p>
        </div>
    );
}

// Adding or changing the screenshots on any journal card: a session, a completed goal, an entry or a day of unlocks.
// onSave(screenshots) with the full new list
export function ScreenshotEditor({ screenshots, onSave, onCancel }) {
    const [list, setList] = useState(screenshots);
    const [isUploading, setIsUploading] = useState(false);

    return (
        <form
            className="session-note-form"
            onSubmit={(event) => {
                event.preventDefault();
                if (!isUploading) {
                    onSave(list);
                }
            }}
        >
            <ScreenshotPicker screenshots={list} onChange={setList} onBusyChange={setIsUploading} autoFocus />
            <div className="button-row">
                <button type="submit" disabled={isUploading}>{isUploading ? "Uploading…" : "Save screenshots"}</button>
                <button type="button" className="button-quiet" onClick={onCancel}>Cancel</button>
            </div>
        </form>
    );
}

// A journal entry's screenshots as a row of thumbnails. Tapping one opens it full size
export function ScreenshotStrip({ screenshots }) {
    const [openIndex, setOpenIndex] = useState(null);
    if (!screenshots || screenshots.length === 0) {
        return null;
    }

    return (
        <>
            <div className={"screenshot-strip count-" + screenshots.length}>
                {screenshots.map((screenshot, index) => (
                    <button
                        key={screenshot.id}
                        type="button"
                        className="screenshot-thumb"
                        aria-label={"Open screenshot " + (index + 1) + " of " + screenshots.length}
                        onClick={() => setOpenIndex(index)}
                    >
                        <img src={screenshotUrl(screenshot.id)} alt="" loading="lazy" width={screenshot.width} height={screenshot.height} />
                    </button>
                ))}
            </div>
            {openIndex !== null && (
                <ScreenshotViewer screenshots={screenshots} startIndex={openIndex} onClose={() => setOpenIndex(null)} />
            )}
        </>
    );
}

// Full-size view on top of everything. Arrow keys or the side buttons step through; Escape, the X or a tap outside closes it
function ScreenshotViewer({ screenshots, startIndex, onClose }) {
    const dialogRef = useRef(null);
    const [index, setIndex] = useState(startIndex);
    const count = screenshots.length;

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    function step(by) {
        setIndex((current) => (current + by + count) % count);
    }

    return (
        <dialog
            ref={dialogRef}
            className="screenshot-viewer"
            aria-label={"Screenshot " + (index + 1) + " of " + count}
            onClose={onClose}
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
            onKeyDown={(event) => {
                if (count > 1 && event.key === "ArrowRight") {
                    step(1);
                } else if (count > 1 && event.key === "ArrowLeft") {
                    step(-1);
                }
            }}
        >
            <img src={screenshotUrl(screenshots[index].id)} alt={"Screenshot " + (index + 1) + " of " + count} />
            <button type="button" className="screenshot-viewer-close" aria-label="Close" onClick={onClose}>
                <X size={22} aria-hidden="true" />
            </button>
            {count > 1 && (
                <>
                    <button type="button" className="screenshot-viewer-step previous" aria-label="Previous screenshot" onClick={() => step(-1)}>
                        <ChevronLeft size={26} aria-hidden="true" />
                    </button>
                    <button type="button" className="screenshot-viewer-step next" aria-label="Next screenshot" onClick={() => step(1)}>
                        <ChevronRight size={26} aria-hidden="true" />
                    </button>
                    <p className="screenshot-viewer-count">{index + 1} / {count}</p>
                </>
            )}
        </dialog>
    );
}

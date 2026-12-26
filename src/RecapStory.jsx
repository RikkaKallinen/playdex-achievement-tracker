import { useEffect, useState } from "react";
import { X } from "lucide-react";
import CountUp from "./CountUp";
import { formatMinutes } from "./recap";
import { formatPercent } from "./summaryStats";
import { screenshotUrl } from "./screenshots";

const nextPeriodName = { week: "next week", month: "next month", year: "next year" };
const periodName = { week: "week", month: "month", year: "year" };

function dexPicture(pose) {
    return "/dex/" + pose + "-" + (document.documentElement.dataset.accent || "green") + ".webp";
}

// The cards of one recap, skipping any with nothing to show (no sessions, no unlocks, ...)
function buildSlides(recap) {
    const slides = [];
    const top = recap.topGames[0];

    slides.push(
        <div className="recap-slide-body">
            <p className="recap-kicker">Your Playdex recap</p>
            <h2 className="recap-title">{recap.period.label}</h2>
            <img className="recap-dex" src={dexPicture("trophy")} alt="" />
            <p className="recap-hint">Tap to start</p>
        </div>
    );

    if (recap.minutes > 0) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">You played for</p>
                <p className="recap-big">{formatMinutes(recap.minutes)}</p>
                <p className="recap-line">across {recap.sessionCount} {recap.sessionCount === 1 ? "session" : "sessions"}</p>
                <p className="recap-small">Played on {recap.activeDays} {recap.activeDays === 1 ? "day" : "days"} this {periodName[recap.period.kind]}</p>
                {recap.longestSession && (
                    <p className="recap-small">Longest sitting: {formatMinutes(recap.longestSession.minutes)}{recap.longestSession.games[0] ? " of " + recap.longestSession.games[0].title : ""}</p>
                )}
            </div>
        );
    } else {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">You showed up on</p>
                <p className="recap-big"><CountUp value={recap.activeDays} /></p>
                <p className="recap-line">{recap.activeDays === 1 ? "day" : "days"} this {periodName[recap.period.kind]}</p>
            </div>
        );
    }

    if (top) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">Your top game</p>
                {top.game.coverUrl && <img className="recap-cover" src={top.game.coverUrl} alt="" />}
                <h2 className="recap-title">{top.game.title}</h2>
                <p className="recap-line">
                    {top.minutes > 0 ? formatMinutes(top.minutes) + " played" : ""}
                    {top.minutes > 0 && top.unlocks > 0 ? " · " : ""}
                    {top.unlocks > 0 ? top.unlocks + (top.unlocks === 1 ? " unlock" : " unlocks") : ""}
                </p>
                {recap.topGames.length > 1 && (
                    <ol className="recap-runners-up" start="2">
                        {recap.topGames.slice(1).map((entry) => <li key={entry.game.id}>{entry.game.title}</li>)}
                    </ol>
                )}
            </div>
        );
    }

    if (recap.unlockCount > 0) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">You unlocked</p>
                <p className="recap-big"><CountUp value={recap.unlockCount} /></p>
                <p className="recap-line">{recap.unlockCount === 1 ? "achievement" : "achievements"}</p>
                {recap.rarest && (
                    <div className="recap-panel">
                        <p className="recap-small">Rarest one</p>
                        <p className="recap-panel-title">{recap.rarest.achievement.name}</p>
                        <p className="recap-small">Only {formatPercent(recap.rarest.achievement.rarity)} of players have it · {recap.rarest.game.title}</p>
                    </div>
                )}
            </div>
        );
    }

    if (recap.goals.length > 0) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">You finished</p>
                <p className="recap-big"><CountUp value={recap.goals.length} /></p>
                <p className="recap-line">{recap.goals.length === 1 ? "goal" : "goals"}</p>
                <ul className="recap-goals">
                    {recap.goals.slice(0, 3).map((goal) => <li key={goal.id}>✓ {goal.text}</li>)}
                </ul>
            </div>
        );
    }

    if (recap.story) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">From your journal</p>
                <blockquote className="recap-quote">“{recap.story.text}”</blockquote>
                {recap.story.game && <p className="recap-small">{recap.story.game.title}</p>}
                <img className="recap-dex small" src={dexPicture("journal")} alt="" />
            </div>
        );
    }

    if (recap.screenshotId) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">Moment of the {periodName[recap.period.kind]}</p>
                <img className="recap-shot" src={screenshotUrl(recap.screenshotId)} alt="One of your screenshots" />
            </div>
        );
    }

    slides.push(
        <div className="recap-slide-body">
            <p className="recap-kicker">{recap.period.label}, all together</p>
            <div className="recap-totals">
                <div><p className="recap-total">{formatMinutes(recap.minutes)}</p><p className="recap-small">played</p></div>
                <div><p className="recap-total">{recap.gameCount}</p><p className="recap-small">{recap.gameCount === 1 ? "game" : "games"}</p></div>
                <div><p className="recap-total">{recap.unlockCount}</p><p className="recap-small">unlocks</p></div>
                <div><p className="recap-total">{recap.goals.length}</p><p className="recap-small">goals</p></div>
            </div>
            <img className="recap-dex" src={dexPicture("goals")} alt="" />
            <p className="recap-line">See you {nextPeriodName[recap.period.kind]}!</p>
        </div>
    );

    return slides;
}

// A recap shown full screen as cards, like a story: tap the right side (or →) for the next card, the left side (or ←) to go back
function RecapStory({ recap, onClose }) {
    const [index, setIndex] = useState(0);
    const slides = buildSlides(recap);
    const isLast = index === slides.length - 1;

    function goNext() {
        if (isLast) {
            onClose();
        } else {
            setIndex(index + 1);
        }
    }

    function goBack() {
        setIndex(Math.max(index - 1, 0));
    }

    useEffect(() => {
        function handleKey(event) {
            if (event.key === "Escape") {
                onClose();
            } else if (event.key === "ArrowRight" || event.key === " ") {
                event.preventDefault();
                goNext();
            } else if (event.key === "ArrowLeft") {
                goBack();
            }
        }

        // The page behind doesn't scroll while the recap is open
        const oldOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKey);
        return () => {
            window.removeEventListener("keydown", handleKey);
            document.body.style.overflow = oldOverflow;
        };
    });

    return (
        <div className="recap" role="dialog" aria-modal="true" aria-label={"Your recap for " + recap.period.label}>
            <div className={"recap-card recap-look-" + (index % 4)}>
                <div className="recap-progress" aria-hidden="true">
                    {slides.map((slide, slideIndex) => (
                        <span key={slideIndex} className={slideIndex <= index ? "filled" : ""} />
                    ))}
                </div>
                <button type="button" className="recap-close" onClick={onClose} aria-label="Close the recap">
                    <X size={20} />
                </button>

                {/* key makes each card fade in fresh when it changes */}
                <div className="recap-slide" key={index}>{slides[index]}</div>

                <button type="button" className="recap-tap back" onClick={goBack} aria-label="Previous card" />
                <button type="button" className="recap-tap next" onClick={goNext} aria-label={isLast ? "Close the recap" : "Next card"} />
            </div>
        </div>
    );
}

export default RecapStory;

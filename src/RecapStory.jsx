import { useEffect, useState } from "react";
import { Check, Trophy, X } from "lucide-react";
import CountUp from "./CountUp";
import { bannerFor, compareMinutes, formatMinutes, weekdayNames } from "./recap";
import { formatPercent } from "./summaryStats";
import { formatDate } from "./formatDate";
import { screenshotUrl } from "./screenshots";

const nextPeriodName = { week: "next week", month: "next month", year: "next year" };
const periodName = { week: "week", month: "month", year: "year" };

function dexPicture(pose) {
    return "/dex/" + pose + "-" + (document.documentElement.dataset.accent || "green") + ".webp";
}

// Covers scattered behind a card, a little tilted, like photos on a table. faint makes them dimmer
function CoverCollage({ games, faint = false }) {
    const covers = games.filter((game) => game.coverUrl).slice(0, 6);
    return (
        <div className={faint ? "recap-collage faint" : "recap-collage"} aria-hidden="true">
            {covers.map((game, index) => (
                <img key={game.id} className={"recap-collage-cover spot-" + index} src={game.coverUrl} alt="" />
            ))}
        </div>
    );
}

// Seven bars, Monday to Sunday, with the busiest day lit up
function WeekdayBars({ values, valuesAreMinutes }) {
    const most = Math.max(...values);
    const busiest = values.indexOf(most);
    return (
        <div className="recap-weekdays">
            <div className="recap-weekday-bars" aria-hidden="true">
                {values.map((value, index) => (
                    <div key={index} className="recap-weekday">
                        <span
                            className={index === busiest ? "recap-weekday-bar busiest" : "recap-weekday-bar"}
                            style={{ height: most > 0 ? Math.max(6, (value / most) * 100) + "%" : "6%" }}
                        />
                        <span className="recap-weekday-name">{weekdayNames[index][0]}</span>
                    </div>
                ))}
            </div>
            <p className="recap-small">
                Busiest day: <strong>{weekdayNames[busiest]}</strong>
                {valuesAreMinutes ? " (" + formatMinutes(most) + ")" : ""}
            </p>
        </div>
    );
}

// The cards of one recap, skipping any with nothing to show (no sessions, no unlocks, ...)
function buildSlides(recap) {
    const slides = [];
    const top = recap.topGames[0];
    const hasDays = recap.weekdays.some((value) => value > 0);

    slides.push(
        <div className="recap-slide-body">
            <CoverCollage games={recap.games} />
            <p className="recap-kicker">Your Playdex recap</p>
            <h2 className="recap-title">{recap.period.label}</h2>
            <img className="recap-dex" src={dexPicture("trophy")} alt="" />
            <p className="recap-line">{recap.gameCount} {recap.gameCount === 1 ? "game" : "games"}, {recap.activeDays} {recap.activeDays === 1 ? "day" : "days"} of playing</p>
            <p className="recap-hint">Tap to start</p>
        </div>
    );

    if (recap.minutes > 0) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">You played for</p>
                <p className="recap-big">{formatMinutes(recap.minutes)}</p>
                <p className="recap-line">across {recap.sessionCount} {recap.sessionCount === 1 ? "session" : "sessions"}</p>
                <p className="recap-fun">{compareMinutes(recap.minutes)}</p>
                {hasDays && <WeekdayBars values={recap.weekdays} valuesAreMinutes={recap.weekdaysAreMinutes} />}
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
                {hasDays && <WeekdayBars values={recap.weekdays} valuesAreMinutes={false} />}
            </div>
        );
    }

    if (top) {
        const banner = bannerFor(top.game);
        slides.push(
            <div className="recap-slide-body">
                {banner && <img className="recap-backdrop" src={banner} alt="" aria-hidden="true" />}
                <p className="recap-kicker">Your top game</p>
                {top.game.coverUrl && <img className="recap-cover" src={top.game.coverUrl} alt="" />}
                <h2 className="recap-title">{top.game.title}</h2>
                <p className="recap-line">
                    {top.minutes > 0 ? formatMinutes(top.minutes) + " played" : ""}
                    {top.minutes > 0 && top.unlocks > 0 ? " · " : ""}
                    {top.unlocks > 0 ? top.unlocks + (top.unlocks === 1 ? " unlock" : " unlocks") : ""}
                </p>
                {recap.topGames.length > 1 && (
                    <div className="recap-runners-up">
                        {recap.topGames.slice(1).map((entry, index) => (
                            <div key={entry.game.id} className="recap-runner-up">
                                <span className="recap-rank">#{index + 2}</span>
                                {entry.game.coverUrl && <img src={entry.game.coverUrl} alt="" />}
                                <span>{entry.game.title}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    if (recap.unlockCount > 0) {
        const others = recap.unlocks.filter((unlock) => unlock !== recap.rarest).slice(0, 6);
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
                {others.length > 0 && (
                    <div className="recap-chips">
                        {others.map((unlock) => (
                            <span key={unlock.game.id + unlock.achievement.name} className="recap-chip">
                                <Trophy size={13} aria-hidden="true" /> {unlock.achievement.name}
                            </span>
                        ))}
                        {recap.unlocks.length - others.length - (recap.rarest ? 1 : 0) > 0 && (
                            <span className="recap-chip more">+{recap.unlocks.length - others.length - (recap.rarest ? 1 : 0)} more</span>
                        )}
                    </div>
                )}
                <img className="recap-dex small" src={dexPicture("trophy")} alt="" />
            </div>
        );
    }

    if (recap.goals.length > 0) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">You finished</p>
                <p className="recap-big"><CountUp value={recap.goals.length} /></p>
                <p className="recap-line">{recap.goals.length === 1 ? "goal" : "goals"}</p>
                <div className="recap-goal-list">
                    {recap.goals.slice(0, 4).map((goal) => (
                        <div key={goal.id} className="recap-goal">
                            <span className="recap-goal-check"><Check size={14} aria-hidden="true" /></span>
                            <span>
                                {goal.text}
                                {goal.game && <span className="recap-small"> · {goal.game.title}</span>}
                            </span>
                        </div>
                    ))}
                </div>
                <img className="recap-dex small" src={dexPicture("goals")} alt="" />
            </div>
        );
    }

    if (recap.story) {
        slides.push(
            <div className="recap-slide-body">
                <span className="recap-quote-mark" aria-hidden="true">“</span>
                <p className="recap-kicker">From your journal</p>
                <blockquote className="recap-quote">{recap.story.text}</blockquote>
                {recap.story.game && <p className="recap-small">— you, about {recap.story.game.title}</p>}
                <img className="recap-dex small" src={dexPicture("journal")} alt="" />
            </div>
        );
    }

    if (recap.screenshot) {
        slides.push(
            <div className="recap-slide-body">
                <p className="recap-kicker">Moment of the {periodName[recap.period.kind]}</p>
                <figure className="recap-polaroid">
                    <img src={screenshotUrl(recap.screenshot.id)} alt="One of your screenshots" />
                    <figcaption>
                        {recap.screenshot.game ? recap.screenshot.game.title + " · " : ""}{formatDate(recap.screenshot.date)}
                    </figcaption>
                </figure>
            </div>
        );
    }

    slides.push(
        <div className="recap-slide-body">
            <CoverCollage games={recap.games} faint />
            <p className="recap-kicker">{recap.period.label}, all together</p>
            <div className="recap-totals">
                <div><p className="recap-total">{formatMinutes(recap.minutes)}</p><p className="recap-small">played</p></div>
                <div><p className="recap-total">{recap.gameCount}</p><p className="recap-small">{recap.gameCount === 1 ? "game" : "games"}</p></div>
                <div><p className="recap-total">{recap.unlockCount}</p><p className="recap-small">unlocks</p></div>
                <div><p className="recap-total">{recap.goals.length}</p><p className="recap-small">goals</p></div>
            </div>
            {top && <p className="recap-line">Starring <strong>{top.game.title}</strong></p>}
            <img className="recap-dex" src={dexPicture("games")} alt="" />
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

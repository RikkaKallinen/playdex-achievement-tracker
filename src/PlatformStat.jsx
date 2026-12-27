import { countGamerscore, countTrophies, sessionMinutesForGame } from "./stats";

function PlatformStat({ game, sessions }) {
    if (game.platform === "xbox") {
        const gamerscore = countGamerscore([game]);

        return (
            <p className="title-gamerscore">
                {gamerscore.earned}<span className="unit"> / {gamerscore.total} G</span>
            </p>
        );
    }

    if (game.platform === "playstation") {
        const trophies = countTrophies([game]);

        return (
            <ul className="trophy-counts">
                {trophies.map((trophy) => (
                    <li
                        key={trophy.tier}
                        className={"trophy-count tier-" + trophy.tier}
                        title={trophy.name}
                        aria-label={trophy.name + ": " + trophy.count}
                    >
                        <span className="trophy-dot" />
                        {trophy.count}
                    </li>
                ))}
            </ul>
        );
    }

    if (game.platform === "steam" && typeof game.playtimeMinutes === "number") {
        const hours = Math.round(game.playtimeMinutes / 6) / 10;

        return (
            <p className="title-gamerscore">
                {hours}<span className="unit"> hrs played</span>
            </p>
        );
    }

    // Nintendo has no play time to fetch, so it's the time of your Playdex sessions with the game
    if (game.platform === "nintendo") {
        const minutes = sessionMinutesForGame(sessions, game.id);
        if (minutes === 0) {
            return null;
        }

        return (
            <p className="title-gamerscore" title="From your Playdex sessions">
                {Math.round(minutes / 6) / 10}<span className="unit"> hrs played</span>
            </p>
        );
    }

    return null;
}

export default PlatformStat;
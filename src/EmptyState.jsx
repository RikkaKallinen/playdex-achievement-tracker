// A friendly "nothing here yet" message with a picture of Dex, e.g. <EmptyState picture="games" message="No games yet" />
// The pictures live in public/dex: games, goals, journal and trophy.
// Each one has a "-headset" outline too, which paints Dex's headset in the chosen accent color.
function EmptyState({ picture, message }) {
    const headsetOutline = "url(/dex/" + picture + "-headset.webp)";

    return (
        <div className="empty-state">
            <div className="empty-state-picture">
                <img src={"/dex/" + picture + ".webp"} alt="" />
                <span
                    className="empty-state-headset"
                    style={{ maskImage: headsetOutline, WebkitMaskImage: headsetOutline }}
                />
            </div>
            <p>{message}</p>
        </div>
    );
}

export default EmptyState;

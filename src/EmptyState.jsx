// A friendly "nothing here yet" message with a picture of Dex, e.g. <EmptyState picture="games" message="No games yet" />
// The pictures live in public/dex, one per pose and accent color, e.g. games-red.webp.
// App.jsx puts the accent on the page as <html data-accent="red">, so Dex's headset matches it.
function EmptyState({ picture, message }) {
    const accent = document.documentElement.dataset.accent || "green";

    return (
        <div className="empty-state">
            <img src={"/dex/" + picture + "-" + accent + ".webp"} alt="" />
            <p>{message}</p>
        </div>
    );
}

export default EmptyState;

// A friendly "nothing here yet" message with a picture of Dex, e.g. <EmptyState picture="games" message="No games yet" />
// The pictures live in public/dex: games, goals, journal and trophy
function EmptyState({ picture, message }) {
    return (
        <div className="empty-state">
            <img src={"/dex/" + picture + ".webp"} alt="" width="286" height="358" />
            <p>{message}</p>
        </div>
    );
}

export default EmptyState;

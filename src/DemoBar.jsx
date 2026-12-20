import { exitDemo, signInFromDemo } from "./demoMode";

function DemoBar() {
    return (
        <div className="demo-bar" role="region" aria-label="Demo">
            <p>You're viewing a demo. Changes aren't saved.</p>
            <div className="demo-bar-actions">
                <button type="button" onClick={signInFromDemo}>Sign in through Steam</button>
                <button type="button" className="button-quiet" onClick={exitDemo}>Exit demo</button>
            </div>
        </div>
    );
}

export default DemoBar;

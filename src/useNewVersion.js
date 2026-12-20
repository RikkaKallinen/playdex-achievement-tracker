import { useEffect, useState } from "react";

// True once a newer Playdex is online than the one running in this tab.
// Every build writes its ID into the app (__PLAYDEX_BUILD__) and into /version.json. This tab asks for /version.json
// when you come back to it, when the connection returns, and every 5 minutes; a different ID means an update went live.
// While developing (npm run dev) there's no version.json, so it never shows
export function useNewVersion() {
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        if (isReady) {
            return;
        }

        async function check() {
            if (document.visibilityState !== "visible") {
                return;
            }
            try {
                const response = await fetch("/version.json", { cache: "no-store", signal: AbortSignal.timeout(10000) });
                if (!response.ok) {
                    return;
                }
                const { build } = await response.json();
                if (build && build !== __PLAYDEX_BUILD__) {
                    setIsReady(true);
                }
            } catch {
                // Offline or the server is waking up: try again next time
            }
        }

        const timer = setInterval(check, 5 * 60 * 1000);
        document.addEventListener("visibilitychange", check);
        window.addEventListener("online", check);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", check);
            window.removeEventListener("online", check);
        };
    }, [isReady]);

    return isReady;
}

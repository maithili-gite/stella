/**
 * main.js — Stella UI initialisation
 * Runs AFTER DOM is ready and after SiriWave library has loaded.
 */
$(document).ready(function () {

    // ── TextLite "Ask me anything" heading animation ──────────────────────────
    // Guard: textillate may fail if the vendor scripts are absent
    try {
        if (typeof $.fn.textillate === "function") {
            $(".text").textillate({
                loop: true,
                sync: true,
                in: { effect: "bounceIn" },
                out: { effect: "bounceOut" },
            });
        }
    } catch (e) {
        console.warn("[Stella] textillate init failed:", e);
    }

    // ── SiriWave animation in the #SiriWave section ───────────────────────────
    // Guard: element + library must exist
    const siriContainer = document.getElementById("siri-container");
    if (siriContainer && typeof SiriWave !== "undefined") {
        try {
            window._stellaSiriWave = new SiriWave({
                container: siriContainer,
                width: 640,
                height: 200,
                style: "ios9",
                amplitude: 1,
                speed: 0.30,
                autostart: true,
            });
        } catch (e) {
            console.warn("[Stella] SiriWave init failed:", e);
        }
    }

});

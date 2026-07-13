/**
 * controller.js — Stella Frontend Engine v3
 * ==========================================
 * Self-contained: all basic skills run entirely in the browser (no Python needed).
 * Python/Eel used as an optional enhancement for: microphone, pyttsx3 TTS, MongoDB.
 */

/* ─── Wait for DOM ready ───────────────────────────────────────────────────── */
$(document).ready(function () {

    "use strict";

    /* ══════════════════════════════════════════════════════════════════════════
       §1  CONSTANTS & STATE
    ══════════════════════════════════════════════════════════════════════════ */

    const PROFILE_IMG_DEFAULT = "assets/images/images.jpeg";
    const STATUS_TTL = 6000;   // ms siri-status stays visible
    const MAX_HISTORY = 100;

    /* Persistent session ID */
    let sessionId = localStorage.getItem("stella_session_id");
    if (!sessionId) {
        sessionId = "sess_" + Date.now() + "_" + Math.random().toString(36).slice(2, 9);
        localStorage.setItem("stella_session_id", sessionId);
    }

    /* DOM refs */
    const $chatThread = $("#chat-thread");
    const $historyBody = $("#chat-canvas-body");
    const $input = $("#chatbox");
    const $sendBtn = $("#SendBtn");
    const $micBtn = $("#MicBtn");
    const $closeChat = $("#CloseChatPanel");
    const $profileAvatar = $("#profileAvatar");
    const $nameDisp = $("#profileNameDisplay");
    const $emailDisp = $("#profileEmailDisplay");
    const $nameField = $("#profileName");
    const $emailField = $("#profileEmail");
    const $imgInput = $("#profileImageInput");
    const $imgPreview = $("#profileImagePreview");

    /* Runtime state */
    let statusTimer = null;
    let historyLoaded = false;
    let micBusy = false;
    let pendingPhoto = null;

    console.log("[Stella v3] ready | session:", sessionId);


    /* ══════════════════════════════════════════════════════════════════════════
       §2  EEL BRIDGE  (optional — graceful if Python not running)
    ══════════════════════════════════════════════════════════════════════════ */

    /**
     * eelCall(name, ...args)  →  Promise<any>
     * Safe wrapper: returns null when Eel is unavailable instead of throwing.
     */
    function eelCall(name) {
        var args = Array.prototype.slice.call(arguments, 1);
        return new Promise(function (resolve) {
            try {
                if (typeof window.eel === "undefined") { resolve(null); return; }
                var fn = window.eel[name];
                if (typeof fn !== "function") { resolve(null); return; }
                fn.apply(window.eel, args)().then(resolve).catch(function () { resolve(null); });
            } catch (e) {
                console.warn("[Stella] eel." + name + " failed:", e);
                resolve(null);
            }
        });
    }

    /* Is the Python backend likely connected? */
    function eelReady() {
        return (typeof window.eel !== "undefined");
    }


    /* ══════════════════════════════════════════════════════════════════════════
       §3  CLIENT-SIDE SKILLS ENGINE
       All skills run entirely in JavaScript — no Python required.
    ══════════════════════════════════════════════════════════════════════════ */

    var JOKES = [
        "Why don't scientists trust atoms? Because they make up everything!",
        "Why did the programmer quit? Because he didn't get arrays.",
        "How many programmers to change a bulb? None — that's hardware.",
        "Why do Java developers wear glasses? Because they don't C#.",
        "I would tell you a UDP joke, but you might not get it.",
        "Why do programmers prefer dark mode? Light attracts bugs!",
        "A SQL query walks into a bar and asks two tables: 'Can I join you?'",
        "I asked my computer to play classical music. Now it Bach's up every file.",
    ];

    var SITE_MAP = {
        // Search
        google: "https://www.google.com",
        // Video
        youtube: "https://www.youtube.com",
        netflix: "https://www.netflix.com",
        hotstar: "https://www.hotstar.com",
        disney: "https://www.disneyplus.com",
        "disney plus": "https://www.disneyplus.com",
        prime: "https://www.primevideo.com",
        "amazon prime": "https://www.primevideo.com",
        spotify: "https://open.spotify.com",
        // Social
        facebook: "https://www.facebook.com",
        instagram: "https://www.instagram.com",
        twitter: "https://www.x.com",
        x: "https://www.x.com",
        whatsapp: "https://web.whatsapp.com",
        linkedin: "https://www.linkedin.com",
        reddit: "https://www.reddit.com",
        // Google suite
        gmail: "https://mail.google.com",
        drive: "https://drive.google.com",
        "google drive": "https://drive.google.com",
        maps: "https://maps.google.com",
        "google maps": "https://maps.google.com",
        news: "https://news.google.com",
        "google news": "https://news.google.com",
        calendar: "https://calendar.google.com",
        "google calendar": "https://calendar.google.com",
        meet: "https://meet.google.com",
        "google meet": "https://meet.google.com",
        translate: "https://translate.google.com",
        "google translate": "https://translate.google.com",
        // AI
        chatgpt: "https://chat.openai.com",
        "chat gpt": "https://chat.openai.com",
        openai: "https://chat.openai.com",
        gemini: "https://gemini.google.com",
        bard: "https://gemini.google.com",
        // Dev
        github: "https://github.com",
        stackoverflow: "https://stackoverflow.com",
        "stack overflow": "https://stackoverflow.com",
        medium: "https://www.medium.com",
        notion: "https://www.notion.so",
        slack: "https://app.slack.com",
        trello: "https://trello.com",
        // Shopping
        amazon: "https://www.amazon.in",
        flipkart: "https://www.flipkart.com",
        // Reference
        wikipedia: "https://www.wikipedia.org",
    };

    var DISPLAY_NAMES = {
        google: "Google", youtube: "YouTube", gmail: "Gmail", github: "GitHub",
        chatgpt: "ChatGPT", "chat gpt": "ChatGPT", openai: "ChatGPT",
        gemini: "Google Gemini", bard: "Google Gemini",
        whatsapp: "WhatsApp", linkedin: "LinkedIn", netflix: "Netflix",
        amazon: "Amazon", flipkart: "Flipkart", reddit: "Reddit",
        instagram: "Instagram", facebook: "Facebook",
        twitter: "Twitter / X", x: "X (Twitter)",
        wikipedia: "Wikipedia", maps: "Google Maps", "google maps": "Google Maps",
        drive: "Google Drive", "google drive": "Google Drive",
        news: "Google News", "google news": "Google News",
        spotify: "Spotify", hotstar: "Disney+ Hotstar",
        disney: "Disney+", "disney plus": "Disney+",
        prime: "Amazon Prime Video", "amazon prime": "Amazon Prime Video",
        stackoverflow: "Stack Overflow", "stack overflow": "Stack Overflow",
        medium: "Medium", notion: "Notion", slack: "Slack", trello: "Trello",
        calendar: "Google Calendar", "google calendar": "Google Calendar",
        meet: "Google Meet", "google meet": "Google Meet",
        translate: "Google Translate", "google translate": "Google Translate",
    };

    function getSiteName(key) {
        return DISPLAY_NAMES[key] || (key.charAt(0).toUpperCase() + key.slice(1));
    }

    function openUrl(url) { window.open(url, "_blank", "noopener"); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    /* Async Wikipedia summary via public CORS API */
    function wikiSummary(topic) {
        var url = "https://en.wikipedia.org/api/rest_v1/page/summary/" +
            encodeURIComponent(topic);
        return fetch(url, { headers: { "Accept": "application/json" } })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                var text = (d.extract || "").split("\n")[0].trim();
                return text.length > 500 ? text.slice(0, 500) + "…" : text;
            })
            .catch(function () { return ""; });
    }

    /**
     * clientDispatch(text)  →  Promise<{ reply, action, openedUrl }>
     * Matches the user's raw text against built-in skills.
     */
    function clientDispatch(raw) {
        var cmd = raw.trim().toLowerCase();

        /* ── Greeting ─────────────────────────────────────────────────────── */
        var greetWords = ["hello", "hi", "hey", "good morning", "good afternoon",
            "good evening", "howdy", "sup", "what's up", "whats up"];
        for (var i = 0; i < greetWords.length; i++) {
            if (cmd === greetWords[i] || cmd.startsWith(greetWords[i] + " ")) {
                var greets = [
                    "Hello! How can I help you today?",
                    "Hey there! What can I do for you?",
                    "Hi! I'm Stella, your AI assistant. Ask me anything!"
                ];
                return Promise.resolve({ reply: pick(greets), action: "greeting" });
            }
        }

        /* ── Identity ─────────────────────────────────────────────────────── */
        if (has(cmd, ["who are you", "what are you", "introduce yourself", "tell me about yourself"])) {
            return Promise.resolve({
                reply: "I'm Stella, your personal AI assistant! I can answer questions, search the web, tell jokes, do math, check the time, and much more. Just ask!",
                action: "identity"
            });
        }
        if (has(cmd, ["how are you", "you okay", "are you fine"])) {
            return Promise.resolve({ reply: "I'm doing great, thank you for asking! What can I help you with?", action: "greeting" });
        }

        /* ── Thank you / Bye ──────────────────────────────────────────────── */
        if (has(cmd, ["thank you", "thanks", "thank u", "ty", "thx"])) {
            return Promise.resolve({ reply: "You're welcome! 😊 Is there anything else I can help you with?", action: "greeting" });
        }
        if (has(cmd, ["bye", "goodbye", "see you", "take care", "exit", "close"])) {
            return Promise.resolve({ reply: "Goodbye! Have a wonderful day! I'll be here whenever you need me. 👋", action: "greeting" });
        }

        /* ── Help ─────────────────────────────────────────────────────────── */
        if (has(cmd, ["help", "what can you do", "commands", "how to use"])) {
            return Promise.resolve({
                reply: "Here's what I can do:\n" +
                    "🕐 Time & Date — 'What time is it?'\n" +
                    "🌤 Weather — 'Weather in Mumbai'\n" +
                    "🔍 Search — 'Search for Python' / 'Google iPhone'\n" +
                    "📺 YouTube — 'Search YouTube for lo-fi'\n" +
                    "🌐 Open — 'Open Instagram' / 'Open GitHub'\n" +
                    "📖 Info — 'Tell me about Einstein'\n" +
                    "🧮 Math — 'Calculate 25 × 48'\n" +
                    "🗺 Maps — 'Directions to Taj Mahal'\n" +
                    "😄 Jokes — 'Tell me a joke'",
                action: "help"
            });
        }

        /* ── Time ─────────────────────────────────────────────────────────── */
        if (has(cmd, ["what time", "current time", "tell me the time", "what's the time", "what is the time"])) {
            var now = new Date();
            return Promise.resolve({
                reply: "The current time is " + now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + ".",
                action: "datetime"
            });
        }

        /* ── Date ─────────────────────────────────────────────────────────── */
        if (has(cmd, ["what date", "today's date", "what day", "which day", "what is today", "what's today", "today"])) {
            var d = new Date();
            return Promise.resolve({
                reply: "Today is " + d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + ".",
                action: "datetime"
            });
        }

        /* ── Joke ─────────────────────────────────────────────────────────── */
        if (has(cmd, ["joke", "tell me a joke", "say a joke", "make me laugh", "funny"])) {
            return Promise.resolve({ reply: pick(JOKES), action: "joke" });
        }

        /* ── Math ─────────────────────────────────────────────────────────── */
        var mathPrefixes = ["calculate ", "compute ", "what is ", "what's ", "solve ", "evaluate "];
        var mathExpr = cmd;
        for (var mp = 0; mp < mathPrefixes.length; mp++) {
            if (mathExpr.startsWith(mathPrefixes[mp])) {
                mathExpr = mathExpr.slice(mathPrefixes[mp].length);
                break;
            }
        }
        if (/\d/.test(mathExpr) && /[+\-*/^%()]|sqrt|sin|cos|log/.test(mathExpr)) {
            try {
                var expr = mathExpr
                    .replace(/\^/g, "**").replace(/×/g, "*").replace(/÷/g, "/")
                    .replace(/plus/g, "+").replace(/minus/g, "-").replace(/times/g, "*")
                    .replace(/divided by/g, "/")
                    .replace(/sqrt\s*\(([^)]+)\)/g, function (_, n) { return String(Math.sqrt(parseFloat(n))); })
                    .replace(/[^0-9+\-*/().%\s]/g, "");
                var mathResult = Function('"use strict"; return (' + expr + ')')();
                if (isFinite(mathResult)) {
                    var rStr = Number.isInteger(mathResult) ? mathResult : parseFloat(mathResult.toFixed(6));
                    return Promise.resolve({ reply: "The answer is " + rStr + ".", action: "math" });
                }
            } catch (e) { /* fall through */ }
        }

        /* ── Weather ──────────────────────────────────────────────────────── */
        if (cmd.includes("weather")) {
            var city = cmd
                .replace(/weather\s*(in|of|for|at)?\s*/i, "")
                .replace(/what.s the\s*/i, "")
                .trim() || "your city";
            var wUrl = "https://www.google.com/search?q=weather+in+" + encodeURIComponent(city);
            openUrl(wUrl);
            return Promise.resolve({
                reply: "Opening weather for " + capitalize(city) + " in your browser!",
                action: "weather",
                openedUrl: wUrl
            });
        }

        /* ── Maps / Directions ────────────────────────────────────────────── */
        var mapMatch = cmd.match(/(?:directions to|navigate to|how to get to|map of|location of|show map of)\s+(.+)/);
        if (mapMatch) {
            var place = mapMatch[1].trim();
            var mUrl = "https://www.google.com/maps/search/" + encodeURIComponent(place);
            openUrl(mUrl);
            return Promise.resolve({
                reply: "Opening Google Maps for '" + place + "'!",
                action: "maps",
                openedUrl: mUrl
            });
        }

        /* ── YouTube search / Watch ───────────────────────────────────────── */
        var ytPrefixes = ["search youtube for ", "youtube search ", "play on youtube ", "watch on youtube ", "find on youtube ", "search on youtube "];
        for (var yp = 0; yp < ytPrefixes.length; yp++) {
            if (cmd.startsWith(ytPrefixes[yp])) {
                var ytq = cmd.slice(ytPrefixes[yp].length).trim();
                var ytUrl = "https://www.youtube.com/results?search_query=" + encodeURIComponent(ytq);
                openUrl(ytUrl);
                return Promise.resolve({ reply: "Searching YouTube for '" + ytq + "'! 📺", action: "youtube", openedUrl: ytUrl });
            }
        }
        if (cmd.startsWith("watch ") && !cmd.startsWith("watch out")) {
            var watchQ = cmd.slice(6).trim();
            var watchUrl = "https://www.youtube.com/results?search_query=" + encodeURIComponent(watchQ);
            openUrl(watchUrl);
            return Promise.resolve({ reply: "Searching YouTube for '" + watchQ + "'! 📺", action: "youtube", openedUrl: watchUrl });
        }

        /* ── Google search ────────────────────────────────────────────────── */
        var googlePrefixes = ["google search ", "search google for ", "search on google ", "google "];
        for (var gp = 0; gp < googlePrefixes.length; gp++) {
            if (cmd.startsWith(googlePrefixes[gp])) {
                var gq = raw.slice(googlePrefixes[gp].length).trim();
                var gUrl = "https://www.google.com/search?q=" + encodeURIComponent(gq);
                openUrl(gUrl);
                return Promise.resolve({ reply: "Searching Google for '" + gq + "'! 🔍", action: "google", openedUrl: gUrl });
            }
        }

        /* ── Open websites ────────────────────────────────────────────────────── */
        var openMatch = cmd.match(/^open\s+(.+)$/);
        if (openMatch) {
            var target = openMatch[1].trim().toLowerCase();
            if (SITE_MAP[target]) {
                openUrl(SITE_MAP[target]);
                return Promise.resolve({
                    reply: "Opening " + getSiteName(target) + ".",
                    action: "website",
                    openedUrl: SITE_MAP[target]
                });
            }
            /* Unknown → Google search */
            var fbUrl = "https://www.google.com/search?q=" + encodeURIComponent(target);
            openUrl(fbUrl);
            return Promise.resolve({
                reply: "I searched Google for '" + target + "'. Check your browser!",
                action: "search",
                openedUrl: fbUrl
            });
        }

        /* ── General search ───────────────────────────────────────────────── */
        var searchPrefixes = ["search for ", "search about ", "search "];
        for (var sp = 0; sp < searchPrefixes.length; sp++) {
            if (cmd.startsWith(searchPrefixes[sp])) {
                var sq = raw.slice(searchPrefixes[sp].length).trim();
                var sUrl = "https://www.google.com/search?q=" + encodeURIComponent(sq);
                openUrl(sUrl);
                /* Fetch Wikipedia summary in parallel */
                return wikiSummary(sq).then(function (summary) {
                    return {
                        reply: summary || "I opened Google for '" + sq + "' so you can learn more!",
                        action: "search",
                        openedUrl: sUrl
                    };
                });
            }
        }

        /* ── Wikipedia / "tell me about" / "what is" ─────────────────────── */
        var infoPrefixes = ["tell me about ", "what is ", "what are ", "who is ", "who was ",
            "explain ", "define ", "meaning of ", "fact about ", "info about ", "facts about "];
        for (var ip = 0; ip < infoPrefixes.length; ip++) {
            if (cmd.startsWith(infoPrefixes[ip])) {
                var infoTopic = raw.slice(infoPrefixes[ip].length).trim();
                return wikiSummary(infoTopic).then(function (summary) {
                    return {
                        reply: summary || "I couldn't find details on '" + infoTopic + "'. Try: 'Search for " + infoTopic + "'",
                        action: "wikipedia"
                    };
                });
            }
        }

        /* ── Fallback: try Wikipedia by raw query, then Google ────────────── */
        return wikiSummary(raw).then(function (summary) {
            if (summary) return { reply: summary, action: "wikipedia" };
            return {
                reply: "I'm not sure about that. Try saying 'search for " + raw + "' and I'll open Google for you. Or say 'help' to see what I can do!",
                action: "other"
            };
        });
    }

    /* Helper: does string contain any of the keywords? */
    function has(str, keywords) {
        for (var k = 0; k < keywords.length; k++) {
            if (str.includes(keywords[k])) return true;
        }
        return false;
    }
    function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }


    /* ══════════════════════════════════════════════════════════════════════════
       §4  WEB SPEECH API — SPEECH SYNTHESIS (browser TTS)
    ══════════════════════════════════════════════════════════════════════════ */

    var synth = window.speechSynthesis;

    function speakText(text) {
        if (!synth || !text) return;
        synth.cancel();
        var utt = new SpeechSynthesisUtterance(text);
        utt.lang = "en-IN";
        utt.rate = 1.0;
        utt.pitch = 1.05;
        utt.volume = 1.0;
        var voices = synth.getVoices();
        var preferred = voices.find(function (v) {
            return v.lang.startsWith("en") &&
                (v.name.includes("Google") || v.name.includes("Microsoft"));
        });
        if (preferred) utt.voice = preferred;
        utt.onstart = function () { setUiState("speaking"); };
        utt.onend = function () { setUiState("idle"); };
        utt.onerror = function () { setUiState("idle"); };
        synth.speak(utt);
    }

    if (synth && synth.onvoiceschanged !== undefined) {
        synth.onvoiceschanged = function () { };
    }


    /* ══════════════════════════════════════════════════════════════════════════
       §5  VISUAL STATE MACHINE
    ══════════════════════════════════════════════════════════════════════════ */

    function setUiState(state) {
        var $oval = $("#Oval");
        var $wave = $("#SiriWave");

        if (state === "idle") {
            $oval.prop("hidden", false);
            $wave.prop("hidden", true);
            $micBtn.removeClass("mic-active mic-thinking mic-speaking");
        } else {
            $oval.prop("hidden", true);
            $wave.prop("hidden", false);
            $micBtn.removeClass("mic-active mic-thinking mic-speaking");
            if (state === "listening") $micBtn.addClass("mic-active");
            if (state === "thinking") $micBtn.addClass("mic-thinking");
            if (state === "speaking") $micBtn.addClass("mic-speaking");
        }
    }

    function setSiriStatus(msg, ttl) {
        var $el = $(".siri-message");
        if (!$el.length) return;
        $el.text(msg || "").addClass("is-visible");
        clearTimeout(statusTimer);
        statusTimer = setTimeout(function () {
            $el.removeClass("is-visible");
            setUiState("idle");
        }, ttl || STATUS_TTL);
    }

    /* Expose so Python can push status updates */
    window.setSiriMessage = setSiriStatus;


    /* ══════════════════════════════════════════════════════════════════════════
       §6  CHAT BUBBLE RENDERER
    ══════════════════════════════════════════════════════════════════════════ */

    var ACTION_BADGES = {
        google: "🔍 Google",
        youtube: "📺 YouTube",
        search: "🔍 Search",
        wikipedia: "📖 Wikipedia",
        weather: "🌤 Weather",
        maps: "🗺 Maps",
        datetime: "🕐 Date & Time",
        joke: "😄 Joke",
        math: "🧮 Math",
        greeting: "👋 Stella",
        identity: "🤖 Stella",
        help: "❓ Help",
        app: "🖥 App",
        other: "💬 Stella",
    };

    function safe(text) {
        return $("<div>").text(text || "").html();
    }

    function targets() {
        return [$chatThread, $historyBody].filter(function ($el) { return $el && $el.length; });
    }

    function clearPlaceholders() {
        targets().forEach(function ($el) { $el.find(".chat-placeholder").remove(); });
    }

    function showPlaceholder(msg) {
        targets().forEach(function ($el) { $el.html('<p class="text-center text-muted chat-placeholder mb-0">' + safe(msg) + "</p>"); });
    }

    function appendBubble(role, text, opts) {
        opts = opts || {};
        if (!text) return;
        clearPlaceholders();

        var isUser = role === "user";
        var badge = isUser
            ? (opts.source === "voice" ? "🎙 Voice" : "⌨ Text")
            : (ACTION_BADGES[opts.action] || "💬 Stella");
        var timeStr = opts.timestamp
            ? new Date(opts.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

        /* Preserve line breaks */
        var formatted = safe(text).replace(/\n/g, "<br>");

        var bubble = [
            '<div class="chat-entry-wrap ' + (isUser ? "bubble-user" : "bubble-stella") + '" role="listitem">',
            '  <div class="bubble-inner">',
            '    <div class="' + (isUser ? "sender_message" : "receiver_message") + '">' + formatted + '</div>',
            '    <div class="bubble-meta">',
            '      <span class="bubble-badge">' + badge + '</span>',
            '      <time>' + timeStr + '</time>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join("\n");

        targets().forEach(function ($el) {
            $el.append(bubble);
            $el.scrollTop($el.prop("scrollHeight"));
        });

        if (isUser) activatePanel();
    }

    function showTyping() {
        clearTyping();
        var html = [
            '<div id="stella-typing" class="chat-entry-wrap bubble-stella" role="status">',
            '  <div class="bubble-inner">',
            '    <div class="receiver_message typing-dots"><span></span><span></span><span></span></div>',
            '  </div>',
            '</div>'
        ].join("\n");
        targets().forEach(function ($el) {
            $el.append(html);
            $el.scrollTop($el.prop("scrollHeight"));
        });
    }

    function clearTyping() {
        targets().forEach(function ($el) { $el.find("#stella-typing").remove(); });
    }


    /* ══════════════════════════════════════════════════════════════════════════
       §7  CHAT PANEL SHOW / HIDE
    ══════════════════════════════════════════════════════════════════════════ */

    function activatePanel() { $("body").addClass("chat-focused"); }
    function hidePanel() { $("body").removeClass("chat-focused"); }

    $closeChat.on("click", hidePanel);


    /* ══════════════════════════════════════════════════════════════════════════
       §8  MAIN COMMAND HANDLER
    ══════════════════════════════════════════════════════════════════════════ */

    async function handleUserCommand(rawText, source) {
        source = source || "text";
        var text = (rawText || "").trim();
        if (!text) return;

        /* 1. Render user bubble immediately */
        appendBubble("user", text, { source: source });
        $input.val("");

        /* 2. Show thinking indicators */
        setUiState("thinking");
        setSiriStatus("Thinking…", 20000);
        showTyping();

        try {
            /* 3. Try Python backend first (Eel), fall back to client skills */
            var result = null;

            if (eelReady()) {
                try {
                    var eelResult = await eelCall("runUserCommand", text, sessionId);
                    if (eelResult && eelResult.ok) {
                        result = {
                            reply: eelResult.reply,
                            action: eelResult.action || eelResult.command_type || "other",
                            triggerTts: eelResult.trigger_tts !== false,
                            timestamp: eelResult.timestamp
                        };
                    }
                } catch (eelErr) {
                    console.warn("[Stella] Eel call failed, using client skills:", eelErr);
                }
            }

            /* 4. Fall back to client-side JS skills engine */
            if (!result) {
                var clientResult = await clientDispatch(text);
                result = {
                    reply: clientResult.reply,
                    action: clientResult.action || "other",
                    triggerTts: !clientResult.openedUrl,  /* no TTS when browser opens */
                    timestamp: new Date().toISOString()
                };
            }

            /* 5. Clear thinking state */
            clearTyping();

            /* 6. Render Stella's reply bubble */
            appendBubble("stella", result.reply, {
                action: result.action,
                timestamp: result.timestamp
            });

            /* 7. Conditionally speak the reply */
            if (result.triggerTts) {
                speakText(result.reply);
            } else {
                setSiriStatus(result.reply.length > 70
                    ? result.reply.slice(0, 70) + "…"
                    : result.reply, 3000);
                setUiState("idle");
            }

        } catch (err) {
            clearTyping();
            console.error("[Stella] handleUserCommand error:", err);
            appendBubble("stella", "Sorry, something went wrong. Please try again!", { action: "other" });
            setUiState("idle");
        }
    }

    window.handleUserCommand = handleUserCommand;

    /* ─── Send button & Enter key ──────────────────────────────────────────── */
    $sendBtn.on("click", function () {
        var txt = $input.val().trim();
        if (txt) handleUserCommand(txt, "text");
    });

    $input.on("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            $sendBtn.trigger("click");
        }
    });

    /* Suggestion chips ─────────────────────────────────────────────── */
    $("#suggestion-chips").on("click", ".chip", function () {
        var query = $(this).data("query");
        if (query) handleUserCommand(query, "text");
    });


    /* ══════════════════════════════════════════════════════════════════════════
       §9  INLINE MICROPHONE  (Web Speech Recognition → Python fallback)
    ══════════════════════════════════════════════════════════════════════════ */

    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

    function startMic() {
        if (micBusy) return;

        if (SR) {
            micBusy = true;
            var rec = new SR();
            rec.lang = "en-IN";
            rec.interimResults = false;
            rec.maxAlternatives = 1;

            setUiState("listening");
            setSiriStatus("🎙 Listening…", 20000);

            rec.onresult = function (evt) {
                var heard = evt.results[0][0].transcript;
                setSiriStatus("✔ Got: \"" + heard + "\"", 2000);
                micBusy = false;
                handleUserCommand(heard, "voice");
            };

            rec.onerror = function (evt) {
                console.warn("[Stella] SR error:", evt.error);
                micBusy = false;
                if (evt.error === "not-allowed") {
                    setSiriStatus("⚠ Mic blocked. Please allow microphone access.", 4000);
                    setUiState("idle");
                } else {
                    setSiriStatus("⚠ Couldn't hear you. Try again.", 3000);
                    setUiState("idle");
                }
            };

            rec.onend = function () {
                if (micBusy) { micBusy = false; setUiState("idle"); }
            };

            rec.start();

        } else if (eelReady()) {
            /* Fallback: Python mic via Eel */
            micBusy = true;
            setUiState("listening");
            setSiriStatus("🎙 Listening (Python)…", 20000);
            eelCall("startListening").then(function (transcript) {
                micBusy = false;
                if (transcript) {
                    setSiriStatus("✔ Got: \"" + transcript + "\"", 2000);
                    handleUserCommand(transcript, "voice");
                } else {
                    setSiriStatus("⚠ Couldn't hear you. Try again.", 3000);
                    setUiState("idle");
                }
            });

        } else {
            setSiriStatus("⚠ Microphone not supported in this browser.", 3000);
        }
    }

    $micBtn.on("click", function (e) {
        e.preventDefault();
        startMic();
    });


    /* ══════════════════════════════════════════════════════════════════════════
       §10  EEL-EXPOSED CALLBACKS  (Python → JS)
    ══════════════════════════════════════════════════════════════════════════ */

    if (typeof eel !== "undefined") {
        eel.expose(displayMessage);
        eel.expose(showListening);
        eel.expose(showRecognizing);
        eel.expose(pushRecognizedCommand);
    }

    function displayMessage(msg) { setSiriStatus(msg); }
    function showListening() { setUiState("listening"); setSiriStatus("🎙 Listening…", 20000); }
    function showRecognizing() { setUiState("thinking"); setSiriStatus("🔄 Recognizing…", 8000); }
    function pushRecognizedCommand(tr) { if (tr) handleUserCommand(tr, "voice"); }


    /* ══════════════════════════════════════════════════════════════════════════
       §11  CHAT HISTORY LOADER
    ══════════════════════════════════════════════════════════════════════════ */

    /* Hide welcome state on first real message ─────── */
    function hideWelcomeState() {
        var $ws = $("#welcome-state");
        if ($ws.length) {
            $ws.css({ transition: "opacity 0.3s", opacity: 0 });
            setTimeout(function () { $ws.remove(); }, 320);
        }
    }

    /* Patch appendBubble to hide welcome state when user message arrives */
    var _origAppendBubble = appendBubble;
    appendBubble = function (role, text, opts) {
        if (role === "user") hideWelcomeState();
        return _origAppendBubble(role, text, opts);
    };

    function renderHistory(history) {
        var $canvas = $("#chat-canvas-body");
        $canvas.empty();

        if (!history || !history.length) {
            $canvas.html('<p class="text-center text-muted mb-0">No chats yet.</p>');
            return;
        }

        /* Group by calendar date */
        var byDate = {};
        var dateOrder = [];
        history.slice().reverse().forEach(function (entry) {
            var ts = entry.timestamp ? new Date(entry.timestamp) : new Date();
            var label = ts.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
            if (!byDate[label]) { byDate[label] = []; dateOrder.push(label); }
            byDate[label].push(entry);
        });

        dateOrder.forEach(function (label) {
            $canvas.append('<div class="date-separator">' + label + '</div>');
            byDate[label].forEach(function (entry) {
                if (entry.user_message) {
                    $canvas.append(buildHistoryBubble("user", entry.user_message, entry));
                }
                if (entry.stella_reply) {
                    $canvas.append(buildHistoryBubble("stella", entry.stella_reply, entry));
                }
            });
        });
    }

    function buildHistoryBubble(role, text, entry) {
        var isUser = role === "user";
        var msgId = entry.msg_id || "";
        var action = entry.command_type || "other";
        var ACTION_BADGES = {
            google: "🔍 Google", youtube: "📺 YouTube", search: "🔍 Search",
            wikipedia: "📖 Wikipedia", weather: "🌤 Weather", maps: "🗺 Maps",
            datetime: "🕐 Date & Time", joke: "😄 Joke", math: "🧮 Math",
            greeting: "👋 Stella", identity: "🤖 Stella", help: "❓ Help",
            website: "🌐 Site", app: "🖥 App", other: "💬 Stella"
        };
        var badge = isUser ? "⌨ Text" : (ACTION_BADGES[action] || "💬 Stella");
        var safe = $('<div>').text(text).html().replace(/\n/g, '<br>');
        var delBtn = msgId
            ? '<button class="delete-msg-btn" data-msg-id="' + msgId + '" title="Delete this message"><i class="bi bi-trash"></i></button>'
            : '';
        return [
            '<div class="chat-entry-wrap ' + (isUser ? "bubble-user" : "bubble-stella") + '" role="listitem">',
            '  ' + delBtn,
            '  <div class="bubble-inner">',
            '    <div class="' + (isUser ? "sender_message" : "receiver_message") + '">' + safe + '</div>',
            '    <div class="bubble-meta"><span class="bubble-badge">' + badge + '</span></div>',
            '  </div>',
            '</div>'
        ].join('\n');
    }

    async function loadHistory(force) {
        if (historyLoaded && !force) return;
        if (!eelReady()) return;
        try {
            var h = await eelCall("getChatHistory", MAX_HISTORY);
            if (h) { renderHistory(h); historyLoaded = true; }
        } catch (e) { console.warn("[Stella] History load failed:", e); }
    }

    loadHistory(false);

    var offEl = document.getElementById("offcanvasScrolling");
    if (offEl) {
        offEl.addEventListener("show.bs.offcanvas", function () { loadHistory(true); });
    }

    /* Per-message delete (event delegation on offcanvas body) */
    $("#chat-canvas-body").on("click", ".delete-msg-btn", async function () {
        var msgId = $(this).data("msg-id");
        if (!msgId) return;
        if (!confirm("Delete this message?")) return;
        var res = await eelCall("deleteChatMessage", msgId);
        if (res && res.ok) {
            $(this).closest(".chat-entry-wrap").fadeOut(250, function () { $(this).remove(); });
        } else {
            alert("Could not delete (MongoDB not connected or message not found).");
        }
    });

    /* Clear all history */
    $("#ClearHistoryBtn").on("click", async function () {
        if (!confirm("Delete ALL chat history? This cannot be undone.")) return;
        var res = await eelCall("clearChatHistory");
        if (res && res.ok) {
            $("#chat-canvas-body").html('<p class="text-center text-muted mb-0">History cleared.</p>');
            historyLoaded = false;
        } else {
            alert("Could not clear history (MongoDB may not be connected).");
        }
    });


    /* ══════════════════════════════════════════════════════════════════════════
       §12  PROFILE MANAGEMENT
    ══════════════════════════════════════════════════════════════════════════ */

    function applyProfile(profile) {
        profile = profile || {};
        var photo = profile.photo_url || profile.photo_path || PROFILE_IMG_DEFAULT;
        $imgPreview.attr("src", photo);
        $profileAvatar.attr("src", photo);
        $nameField.val(profile.name || "");
        $emailField.val(profile.email || "");
        $nameDisp.text(profile.name || "Stella User");
        $emailDisp.text(profile.email || "user@example.com");
    }

    async function loadProfile() {
        if (!eelReady()) return;
        try {
            var res = await eelCall("getUserProfile");
            if (res && res.ok) applyProfile(res.profile);
        } catch (e) { console.warn("[Stella] loadProfile failed:", e); }
    }

    $imgInput.on("change", function () {
        var file = this.files && this.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (ev) {
            pendingPhoto = ev.target.result;
            $imgPreview.attr("src", pendingPhoto);
        };
        reader.readAsDataURL(file);
    });

    $("#profileForm").on("submit", async function (e) {
        e.preventDefault();
        if (!eelReady()) return;
        try {
            var res = await eelCall("saveUserProfile", $nameField.val(), $emailField.val(), pendingPhoto);
            if (res && res.ok) {
                pendingPhoto = null;
                $imgInput.val("");
                applyProfile(res.profile);
            } else if (res) {
                alert(res.error || "Unable to save profile.");
            }
        } catch (e) { console.error("[Stella] saveProfile failed:", e); }
    });

    loadProfile();

    /* ─── Initial greeting ─────────────────────────────────────────────────── */
    setTimeout(function () {
        setSiriStatus("Hello! I'm Stella. Type a message or press 🎙 to speak.", 4000);
    }, 800);

});   /* end $(document).ready */
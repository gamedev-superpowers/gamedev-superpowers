# Web builds

Also called: web export, HTML5 game, WebGL build, WebAssembly, load time, SharedArrayBuffer, cross-origin isolation, autoplay policy, itch.io, Poki, CrazyGames, browser game.

A link is easy to click and just as easy to close. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/web-builds/

## Symptoms

- the web game takes very long to load
- no sound in the browser until clicking
- the game works locally but shows a SharedArrayBuffer or cross-origin error when hosted
- the tab crashes or reloads on phones
- the game freezes or falls behind after switching tabs
- players leave before the game starts

## Use it when

For demos, game jams, portals and any game people should try from a link. A large 3D game with long sessions and heavy assets usually belongs in a native build; a web demo of its first level can still be worth it if it loads fast.

## Not when

Do not promise desktop performance: WebAssembly code and WebGL calls cost more on the processor side, so keep draw calls low. Do not add threads and isolation headers to a page that loads third-party ads or embeds without testing them. Do not rely on autoplay, background execution or permanent storage. Do not hide a long first load behind a splash with no progress.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- first download size: the main part of time to play
- server compression (Brotli or gzip): free transfer savings where the host allows it
- engine choice: a full engine's binary against a web-native library
- later loading of content: what the player waits for
- single thread or threads: hosting freedom against performance and audio latency
- memory use: whether phones keep the tab alive
- shader warm-up: a freeze on first draw
- start screen and first input: sound unlock and focus

## Shipping bar

What a shipped version does that a first working version leaves out: The first download holds only what the first minute needs, models and textures are compressed with web formats, the remaining assets stream in during play, and the loading screen shows progress.

Signs of the first-try version, to look for in a render or a run:
- Every level and track in the initial package
- A silent game until the player happens to click
- Load time measured only on the developer's connection

Measured cost: Cannon Clash on Poki was brought to 2.4 MB; one of its model files fell from 3.88 MB to 387 KB with Draco compression.

From [How We Made Cannon Clash Load Fast and Boosted Conversion](https://poki.com/blog/how-we-made-cannon-clash-load-fast-and-boosted-conversion).

## Targets and checks

Host the release build where players will play it. In a private window with the network throttled, record transferred bytes and time to first input. Check the console for blocked audio, missing headers and memory errors. Play on a mid-range Android phone and an iPhone, in portrait and landscape, switch tabs and return, reload and confirm the save survived. Report which browsers were tried.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Ask where the game will be hosted and on which devices it must run, then read that host's current limits (file count, size, headers, compression, portal SDK and load-time rules). Measure from a cleared cache on a throttled connection: bytes before first playable frame and seconds to it. Shrink that number first: compress textures, audio and models for the web, strip engine code, enable Brotli or gzip, and move everything the first minute does not need into files fetched later. Draw a progress bar from the first paint. Create or resume audio inside the first click, tap or key handler and show a start screen that asks for it. Export single-threaded unless the host sends Cross-Origin-Opener-Policy and Cross-Origin-Embedder-Policy and the other embeds survive them. Budget memory for a phone, pause and save when the page is hidden, and treat browser storage as losable.

- **Unity:** Web build settings: Brotli compression, code optimization for disk size with LTO, high managed stripping level, Addressables for later content. Maximum Memory Size in Player settings. A hidden tab may update about once a second.
- **Unreal:** Unreal Engine 5 has no built-in HTML5 export: Epic moved it out of the engine in 4.24 into a community platform extension. Say so before promising a web build; Pixel Streaming runs the game on a server and sends video to the browser.
- **Godot:** Godot 4 web export uses the Compatibility renderer (WebGL 2) and cannot export C# projects. Leave Thread Support off for itch.io and portals, or send the two isolation headers. Sample playback is the default on web and has no AudioEffects. Build a smaller export template and serve .wasm and .pck compressed.

## Traps

Testing only from a local server on a fast machine. Serving the big files without gzip or Brotli. Putting every asset in the first download. Exporting with threads to a host that does not send the headers, so the game never starts. Starting music on load and finding it silent. Assuming a save stays forever, when browsers can clear a page's storage, especially inside another site's frame.

## In VR

WebXR needs a click to enter a session and a headset-class performance budget; load time and the gesture rule apply the same way.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Getting to the First Frame: Making Web Games Load Fast and Feel Great](https://docs.crazygames.com/resources/getting-to-the-first-frame/) (CrazyGames). What happens between the click and the first frame, and what to cut or defer at each step, in Unity, Godot or anything else.
- [How We Made Cannon Clash Load Fast and Boosted Conversion](https://poki.com/blog/how-we-made-cannon-clash-load-fast-and-boosted-conversion) (Elanra Studios). A shipped web game's compression choices, with sizes before and after.
- [How Coatsink reduced web load time for Ready, Set, Cook! by 25%](https://unity.com/en/resources/coatsink-ready-set-cook) (Unity, with Coatsink). The build settings and code stripping a studio used on a Unity web game for phones.
- [What It Takes to Build Web Games in 2026](https://poki.com/blog/building-web-browser-games-2026) (Poki, with Erik Dubbelboer, 2026). An engineer and web game developer on engine size, portrait screens and watching players.
- [Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) (Godot Engine documentation). Threads and headers, audio modes, renderer limits and what to compress, in one page.
- [Web performance considerations](https://docs.unity3d.com/Manual/webgl-performance.html) (Unity Manual). Where web builds are slower than native, and what background tabs do.
- [Autoplay policy in Chrome](https://developer.chrome.com/blog/autoplay) (Chrome for Developers). When a browser lets a page make sound, including Web Audio in games.
- [Make your website "cross-origin isolated" using COOP and COEP](https://web.dev/articles/coop-coep) (web.dev). The two headers threads need and what isolation does to other things on the page.
- [Uploading HTML5 games](https://itch.io/docs/creators/html5) (itch.io). The file count and size limits of a common host.

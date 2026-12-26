# Telemetry and heatmaps

Also called: telemetry, game analytics, heatmap, gameplay metrics, death map, player tracking, event logging.

Log what players do with positions, then aggregate it into maps you can read. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/telemetry-heatmaps/

## Symptoms

- i do not know where players die or quit
- playtest feedback is vague
- dot plots of events are unreadable
- telemetry causes frame hitches
- heatmaps from different builds cannot be compared

## Use it when

Use it once more than a handful of people play builds: playtests, betas, live games. Deaths, quits and time spent per area answer level design questions; purchases and progression answer economy questions. Pair numbers with watching sessions: telemetry tells you where, recordings and interviews tell you why. For very small playtests, watching players directly beats any dashboard.

## Not when

Do not build telemetry before you have playtesters; watch players first. Do not log continuous position streams for every player in a live game when a few events answer the question. Do not ship collection without a privacy policy, and ask for consent or offer an opt-out where the law requires it.

## Targets and checks

Compare event counts in the tool with a known scripted session (target: exact). Measure the logger's per-frame cost and bandwidth per minute. Check that heatmaps normalized per session look the same when you double the number of sessions with the same behavior.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add an event logger: event {name, time, session id, build, map, position (x,y,z), context dict}; batch to disk or HTTP every N seconds, never per event, and flush on quit, pause and level end, because quits are the events you need most; schema-version events. Heatmap tool: filter by map, build, event name and context; bin positions into a grid (cell size ~1-2 m, measured from the map's minimum corner), splat with a Gaussian kernel (sigma 1-2 cells), normalize by max or by total sessions, offer linear and log color scales, overlay on the level's top-down render. Show counts per region on hover. Sample high-volume events (footsteps) and cap events per session.

- **Unity:** Unity Analytics (UGS) records custom events with parameters; for positional heatmaps log x, y, z yourself and build the heatmap in a notebook or an editor window that draws a texture over a top-down capture. Flush on a background thread.
- **Unreal:** The Analytics provider interface (FAnalytics, IAnalyticsProvider) sends events to a backend; Insights traces are for performance, not player telemetry. Build an editor utility widget to draw heatmaps over a top-down render of the level.
- **Godot:** No built-in telemetry; batch events to a file or HTTPRequest, then render a heatmap with an Image you fill per cell and display over a top-down screenshot.

## Traps

Plotting every event as a dot, so dense areas saturate and counts disappear. Comparing heatmaps from different builds or player counts without normalizing per session. Logging positions in local space or without the map name. Sending one HTTP request per event, which costs frames and bandwidth. Never flushing on quit, so the events just before players leave are the ones you lose. Collecting personal data you do not need, or without saying so. Treating a hot spot as a problem by default: a boss arena should be hot.

## In VR

VR telemetry should include comfort signals: head speed, snap-turn use, play session length and where players take the headset off; a heatmap of where people stop playing is often a comfort map.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Development Telemetry in Video Games Projects](https://gdcvault.com/play/1012769/Development-Telemetry-in-Video-Games) (Georg Zoeller, 2010). BioWare's internal telemetry on Dragon Age: Origins and Mass Effect: what they logged, the tools they built and how it changed production.
- [Towards gameplay analysis via gameplay metrics](https://doi.org/10.1145/1621841.1621878) (Anders Drachen, Alessandro Canossa, 2009). Spatial gameplay metrics from Tomb Raider: Underworld: death and progression maps and what they revealed about level design.
- [Game Analytics: Maximizing the Value of Player Data](https://doi.org/10.1007/978-1-4471-4769-5) (Magy Seif El-Nasr, Anders Drachen, Alessandro Canossa (eds.), 2013). The reference book: telemetry pipelines, spatial analysis, visualization and the ethics of collecting player data.
- [Hot Failure: Tuning Gameplay With Simple Player Metrics](https://www.gamedeveloper.com/design/hot-failure-tuning-gameplay-with-simple-player-metrics) (Chris Pruett, 2010). A practical example: logging failures with positions and turning them into maps that pointed at concrete level fixes.
- [Bungie.net and Halo 3 stats get a hot upgrade](https://www.engadget.com/2007/11/09/bungie-net-and-halo-3-stats-get-a-hot-upgrade/) (Engadget, 2007). News from the day Halo 3's heatmaps went online: one map per level, showing where you kill and where you get killed.

Shipped games:

- **Divinity: Original Sin 2**: Give the core story to a very small group, count unfinished placeholder lines, and measure every part of the game before release, because early access data only covers what early access contains. [The Making of Divinity: Original Sin 2](https://www.youtube.com/watch?v=uKwi_5nePZg)

# Charts that look good and tell the truth

Also called: data-ink ratio, direct labeling, data visualization.

Remove until it hurts, then label. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/chart-design/

## Symptoms

- chart looks ugly
- graph is confusing

## Use it when

For end-of-match screens, balance reports, telemetry and postmortems. While you still explore the data, all series may be equal.

## Not when

Exploratory dashboards may need all series equal.

## Targets and checks

Chart is understood without a legend; grayscale print still reads. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Remove borders, background and redundant grid lines. Direct-label series. Title states the finding. One highlight hue, others neutral. Bars start at zero. Sequential data: single-hue lightness ramp.

- **Unity:** Draw lines with a custom Graphic or UI Toolkit’s Painter2D, label them at their end, and drop the legend.
- **Unreal:** Draw lines in a widget’s OnPaint, label them at their end, and drop the legend. Unreal Insights covers performance data.
- **Godot:** Draw lines in _draw() of a Control with draw_polyline, label them at their end, and drop the legend.

## Traps

Rainbow color scales. A legend with eight nearly equal colors. A truncated bar axis that turns 2% into a landslide.

## In VR

Keep charts flat on a panel. Bars in depth hide each other and make lengths hard to compare.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Fundamentals of Data Visualization](https://clauswilke.com/dataviz/) (Claus O. Wilke, 2019). A complete book, free to read online.
- [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0) (Anthony Giovannetti (Mega Crit Games), 2019). Charts of a real game, and the card whose numbers misled.
- [The Visual Display of Quantitative Information](https://openlibrary.org/works/OL2824012W) (Edward Tufte, 1983). The classic on data ink and honesty.
- [ColorBrewer](https://colorbrewer2.org/) (Cynthia Brewer and Mark Harrower). Safe color scales for ordered and category data.

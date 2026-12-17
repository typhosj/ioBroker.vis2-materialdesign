# Line history chart

[User guide](../README.md) › [Widget catalog](README.md) › [Charts](charts.md) · [Deutsch](../../de/widgets/chart-line-history.md)

Loads multiple time series from an ioBroker history instance.
Template id: `tplVis2-materialdesign-Chart-Line-History`.

Requires a configured History, SQL or InfluxDB instance and enabled recording
for every state used by the widget.

## Time range and refresh

- **History adapter instance:** source of all time series.
- **Time interval to show:** rolling window ending at the current time, from 30 seconds up to 20 years.
- **Control interval with object:** overrides the fixed window at runtime.
- **Refresh:** in real time, at a fixed interval or through a trigger object.
- **Chart timeout:** maximum wait for the history request in seconds.

These options live in the **General** group. The editor UI follows the ioBroker
system language, so the screenshots are German.

<img src="../../media/vis2_chart_line_history_editor.png" width="340" alt="Line history general options">

The state under “Control interval with object” accepts two value types:

- String: an offered interval label such as `30 seconds`, `10 minutes`, `1 day` or `1 year`.
- Number: start time as a Unix timestamp in milliseconds. The end remains the current time.

Changing the manual trigger state starts a new request; its actual value does
not matter. Interval refresh uses at least one second even if a lower value is
configured.

## Datasets and history request

Each indexed group describes one recorded state and its query. Presentation
options with the same index belong to that time series. Without custom legend
text, the Object ID is displayed.

<img src="../../media/vis2_chart_line_history_editor_2.png" width="340" alt="Line history dataset and line options">


| Setting | Effect |
| --- | --- |
| Object ID | state with enabled history recording |
| Aggregate | passes `minmax`, `min`, `max`, `average` or `total` to the history instance |
| Maximum data points | limits returned point count; default 50 for `minmax`, otherwise 100 |
| Minimum time interval | query step in seconds; empty or `0` lets the history instance decide |
| Multiply | converts every valid value before display, for example `0.001` from W to kW |
| Chart type | `line` (default) or `bar`. Bars share the time axis with the lines, for example daily energy as bars under a temperature line. They suit an aggregate like `total` or `average` with a minimum time interval such as `86400` (one bar per day); with `minmax` the bars get as thin as the points are dense. A bar is filled in the dataset color, or in the fill color when one is set |
| Object ID / condition / value for visibility | hide the dataset while the condition does not hold, for example a heating line while `0_userdata.0.mode` is not `auto`. The condition is one of `==` (default), `!=`, `<`, `<=`, `>`, `>=`, `consist`, `not consist`, `exist` and `not exist`. Without an object id the dataset stays visible. A hidden dataset leaves the legend, and its y-axis disappears once no visible dataset uses it. An axis that stays keeps title, position and range of its first dataset, even while that one is hidden; the other lines keep their colors |

<img src="../../media/vis2_chart_line_history_bars.png" alt="Line History with a line and a dataset drawn as bars on a second y-axis">

Non-numeric and `null` values are omitted. The chart remains empty when no
history instance is selected or the history API is unavailable. For timeouts,
check recording and the selected range first, then increase Chart timeout.

## Lines and axes

- `steppedLine` draws state changes as steps instead of direct connections.
- **Line style** draws a line solid, dashed or dotted; the gaps grow with the line width.
- **Tooltip text appendix** in a dataset group is that line's unit in the tooltip, for example ` °C` for one line and ` %` for another. Left empty, the line takes the text appendix of the tooltip group.
- Fill color shades the area below a line; without a custom fill color, a transparent line color is used.
- Newly configured datasets share one Y axis by default. Its position, title and limits come from the first dataset group. Empty min/max fields retain automatic scaling.
- X-axis time format uses Moment format tokens, for example `HH:mm` for a 24-hour display. The same format is applied to seconds, minutes, hours and days. A per-unit list as vis-materialdesign stored it, for example `{"minute":"H:mm","day":"ddd DD."}`, is read too: the axis takes the format of the unit that fits the spacing of its labels. Left empty, the axis follows that spacing as well: the time (`HH:mm`, `HH:mm:ss` for seconds) below one day, the date in the system language from one day, month and year from four weeks, only the year from one year. The same applies when the list leaves out the unit that fits.
- The X-axis labels take a color, font and font size of their own, the way the Y-axis labels always did. Left empty, the chart defaults apply.
- Tooltip mode `index` compares datasets at the same X value; `nearest` shows the closest point.
- The value labels on the points sit in the same dataset group as the line, background, border and corner radius included, see [Values drawn on the chart](charts.md#values-drawn-on-the-chart).

**Presets** (see [Use a preset](../README.md#use-a-preset))

- **Standard** – back to the defaults: points on the line, legend on the right.
- **Without points** – only the line, calmer with many values.
- **Legend below** – the legend under the chart, which gets the whole width.
- **Without legend** – the chart gets the whole widget.

While no history is loaded, the preview shows a sample week of temperatures.

## Design style

The **Classic** (left) and **Material 3** (right) style side by side, see
[Design style](../README.md#design-style): the plain line, value labels, stepped
lines, a fill color, without legend and inside a card.

<img src="../../media/vis2_chart_line_history_styles.png" alt="Line history chart in the Classic and the Material 3 style">

The same widgets with the dark theme switched on:

<img src="../../media/vis2_chart_line_history_styles_dark.png" alt="Line history chart in the Classic and the Material 3 style, dark theme">

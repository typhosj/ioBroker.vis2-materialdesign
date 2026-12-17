# Pie chart

[User guide](../README.md) › [Widget catalog](README.md) › [Charts](charts.md) · [Deutsch](../../de/widgets/chart-pie.md)

Shows current values as portions of a pie or doughnut.
Template id: `tplVis2-materialdesign-Chart-Pie`.

## Data source

- **Editor input:** each segment reads its own state.
- **JSON string/object:** one state provides all segments as a JSON array.
- **Doughnut:** cutout controls the size of the empty center as a percentage.

Negative input values are displayed as `0`. Use Bar or JSON Chart for data that
contains positive and negative values.

## Editor settings

The editor UI follows the ioBroker system language, so the screenshot is German.
Settings not listed below are self-explanatory.

<img src="../../media/vis2_chart_pie_editor.png" width="340" alt="Pie chart general and pie layout options">

- **General** – data source (editor segments or one JSON state), segment count, object id, **type** (pie or doughnut) and the **cutout** that sizes the empty center. Per editor segment, an indexed group adds its object id, label and color.

The value labels on the segments live in the **pie chart values layout:**
group, see
[Values drawn on the chart](charts.md#values-drawn-on-the-chart).

The shared **Chart layout**, **Legend** and **Tooltip** groups from
[Charts](charts.md) apply here too.

## JSON format

The format matches [Bar chart](chart-bar.md) datasets, except that Pie Chart does
not need `valueText`.

| Property | Meaning |
| --- | --- |
| `label` | segment name and legend entry |
| `value` | numeric, non-negative portion |
| `dataColor` | color of this segment |
| `valueAppendix` | suffix after the tooltip value |
| `tooltipTitle` | custom tooltip title |
| `tooltipText` | custom tooltip body |

```json
[
    { "label": "Self-consumption", "value": 68, "dataColor": "#43a047" },
    { "label": "Export", "value": 32, "dataColor": "#f9a825" }
]
```

## Relevant layout options

- An individual segment color takes precedence over the color scheme and global color.
- Tooltip minimum and maximum decimals format only automatically generated values. A custom `tooltipText` replaces that output.
- Legend and chart share the available space. For many segments, use a top or bottom legend with a wider widget.

**Presets** (see [Use a preset](../README.md#use-a-preset))

- **Standard** – back to the defaults: full pie with values on the slices.
- **Doughnut** – a ring with a hole in the middle.
- **Thin ring** – a narrow ring around a large hole.
- **Legend** – names in a legend beside the pie, no values on the slices.

While no data row has a value, the preview shows four sample rooms.

## Design style

The **Classic** (left) and **Material 3** (right) style side by side, see
[Design style](../README.md#design-style): pie and doughnut, a wider doughnut
core, with and without value labels, a boxed value label, without legend and
inside a card.

<img src="../../media/vis2_chart_pie_styles.png" alt="Pie chart in the Classic and the Material 3 style">

The same widgets with the dark theme switched on:

<img src="../../media/vis2_chart_pie_styles_dark.png" alt="Pie chart in the Classic and the Material 3 style, dark theme">

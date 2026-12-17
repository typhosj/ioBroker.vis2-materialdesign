import { MAX_DYNAMIC_ITEMS, squarePreview, indexedFields, itemCount, createInfo, designStyle, visLocale, boolValue as b, numberValue as n, optionalNumber, textValue as s } from './widgetUtils';
import type { RxWidgetInfo } from "@iobroker/types-vis-2";
import { colorSchemes } from "./MaterialDesignColorScheme";
import { ChartWidget, SAMPLE_WEEK, cardGroup, chartNumber, chartSample, layoutConfig, legendGroup, rowsHaveValues, sampleWeekdays, tooltipGroup, valuesGroup, type ChartSpec } from "./MaterialDesignChartCanvas";
import { withPresets, type WidgetPreset } from "./widgetPresets";
import { chartAxis, m3ChartColors } from "./chartAxis";

type Data = Record<string, unknown> & {
  oid?: string;
  dataCount?: number;
  chartDataMethod?: string;
};
type Bar = {
  label: string;
  value: number;
  color: string;
  valueText: string;
  valueColor: string;
  appendix: string;
  tooltipTitle: string;
  tooltipText: string;
};
const indexed = (data: Data, key: string, i: number): unknown =>
  data[`${key}${i}`];
export function json(value: unknown): Record<string, unknown>[] | null {
  try {
    const result: unknown = JSON.parse(s(value));
    return Array.isArray(result) ? (result as Record<string, unknown>[]) : null;
  } catch {
    return null;
  }
}

function bars(data: Data, source: Record<string, unknown>[] | null, valueForIndex: (index: number) => number): Bar[] {
  const count = source ? Math.min(source.length, MAX_DYNAMIC_ITEMS) : itemCount(data.dataCount);
  return Array.from({ length: count }, (_, i) => {
    const row = source?.[i];
    return {
      label: s(row?.label, s(indexed(data, "label", i))),
      value: n(row?.value, valueForIndex(i)),
      color: s(row?.dataColor, s(indexed(data, "dataColor", i))),
      valueText: s(row?.valueText, s(indexed(data, "valueText", i))),
      // Empty means "not configured": the label color is then derived from the bar it is drawn on.
      valueColor: s(
        row?.valueColor,
        s(
          indexed(data, "valueTextColor", i),
          s(data.valuesFontColor),
        ),
      ),
      appendix: s(
        row?.valueAppendix,
        s(indexed(data, "labelValueAppend", i), s(data.valuesAppendText)),
      ),
      tooltipTitle: s(row?.tooltipTitle, s(indexed(data, "tooltipTitle", i))),
      tooltipText: s(row?.tooltipText, s(indexed(data, "tooltipText", i))),
    };
  });
}

export function barAxisRange(data: Data, values: number[]): { min: number; max: number } {
  // Unset means "auto-scale from the data", whether vis-2 stored "", undefined or null. A stray null
  // fell through to 1, which on v4 collapsed the value axis to 0..1 and clipped every bar.
  const unset = (v: unknown): boolean => v === "" || v === undefined || v === null;
  const min = unset(data.axisValueMin)
    ? Math.min(0, ...values)
    : n(data.axisValueMin);
  const max = unset(data.axisValueMax)
    ? Math.max(1, ...values)
    : n(data.axisValueMax, 1);
  return { min, max };
}
// A label beyond the bar end is drawn outside the plot, and the canvas edge cut off the label of the
// highest bar. Known limit: the width of a horizontal label is estimated from its length.
function labelRoom(data: Data, items: Bar[], horizontal: boolean): Partial<Record<"top" | "left" | "right" | "bottom", number>> {
  const align = s(data.valuesPositionAlign, "end");
  if (s(data.showValues, "showValuesOn") === "showValuesOff" || s(data.valuesPositionAnchor, "end") !== "end" || !["end", "top", ...(horizontal ? ["right"] : [])].includes(align)) return {};
  const size = n(data.valuesFontSize, 12) > 0 ? n(data.valuesFontSize, 12) : 12;
  const box = 8 + 2 * Math.max(0, n(data.valuesBorderWidth)) + Math.max(0, n(data.valuesPositionOffset, 4));
  // A rotated label reaches along the value axis by a mix of its height and its length.
  const angle = n(data.valuesRotation) * Math.PI / 180;
  const room = (bars: Bar[]): number => {
    const height = size * 1.2;
    const length = Math.max(0, ...bars.map(bar => `${bar.valueText || chartNumber(bar.value, data.valuesMinDecimals, data.valuesMaxDecimals, "value")}${bar.appendix}`.length)) * size * 0.6;
    const [along, across] = horizontal ? [length, height] : [height, length];
    return Math.ceil(Math.abs(Math.cos(angle)) * along + Math.abs(Math.sin(angle)) * across + box);
  };
  const up = items.filter(bar => bar.value > 0), down = items.filter(bar => bar.value < 0);
  return {
    ...(up.length ? { [horizontal ? "right" : "top"]: room(up) } : {}),
    ...(down.length ? { [horizontal ? "left" : "bottom"]: room(down) } : {}),
  };
}

const chartFields = [
  { name: "backgroundColor", label: "backgroundColor", type: "color" as const },
  {
    name: "chartAreaBackgroundColor",
    label: "chartAreaBackgroundColor",
    type: "color" as const,
  },
  {
    name: "disableHoverEffects",
    label: "disableHoverEffects",
    type: "checkbox" as const,
  },
  ...[
    "axisValueMin",
    "axisValueMax",
    "axisValueStepSize",
    "axisValueMinDigits",
    "axisValueMaxDigits",
    "axisMaxLabel",
    "animationDuration",
  ].map((name) => ({ name, label: name, type: "number" as const })),
  {
    name: "axisValueAppendText",
    label: "axisValueAppendText",
    type: "text" as const,
  },
  {
    name: "axisLabelAutoSkip",
    label: "axisLabelAutoSkip",
    type: "checkbox" as const,
  },
];
const attrs: RxWidgetInfo["visAttrs"] = [
  {
    name: "common",
    fields: [
      {
        name: "chartDataMethod",
        label: "chartDataMethod",
        type: "select",
        options: ["inputPerEditor", "jsonStringObject"],
        default: "inputPerEditor",
      },
      { name: "dataCount", label: "dataCount", type: "number", default: 1 },
      { name: "oid", label: "oid", type: "id" },
      {
        name: "chartType",
        label: "chartType",
        type: "select",
        options: ["vertical", "horizontal"],
        default: "vertical",
      },
      ...[
        "chartPaddingTop",
        "chartPaddingLeft",
        "chartPaddingRight",
        "chartPaddingBottom",
      ].map((name) => ({ name, label: name, type: "number" as const })),
    ],
  },
  { name: "chartLayout", label: "group_chartLayout", fields: chartFields },
  cardGroup(),
  // One group per data set, holding its object id AND its layout. VIS 1 had those as two separate
  // indexed groups, but vis-2 expands only the FIRST indexed group of a widget: its rescan for the
  // next one tests `group.indexFrom` for truthiness (visWidgetsCatalog.tsx), and ours start at index
  // 0. A second indexed group therefore renders exactly once, with unindexed field names — which is
  // how the per-data-set layout went missing. Field names are unchanged, so saved charts keep every
  // value.
  {
    name: "oids",
    label: "group_oids",
    indexFrom: 0,
    indexTo: "dataCount",
    // vis-2 expands 0..dataCount, one row more than the count asks for, and puts the clone, delete
    // and add buttons on that last row — hiding it left no way to add a data set at all.
    hidden: (data: Data) => s(data.chartDataMethod, "inputPerEditor") !== "inputPerEditor",
    fields: indexedFields(
      [
        { name: "oid", label: "oid", type: "id" },
        { name: "dataColor", label: "dataColor", type: "color" },
        { name: "label", label: "label", type: "text" },
        { name: "valueText", label: "valueText", type: "text" },
        { name: "valueTextColor", label: "valueTextColor", type: "color" },
        { name: "labelValueAppend", label: "labelValueAppend", type: "text" },
        { name: "tooltipTitle", label: "tooltipTitle", type: "text" },
        { name: "tooltipText", label: "tooltipText", type: "text" },
      ],
      data => itemCount(data.dataCount),
    ),
  },
  {
    name: "barLayout",
    label: "group_barLayout",
    fields: [
      {
        name: "colorScheme",
        label: "colorScheme",
        type: "select",
        options: Object.keys(colorSchemes),
      },
      { name: "globalColor", label: "globalColor", type: "color" },
      { name: "hoverColor", label: "hoverColor", type: "color" },
      { name: "hoverBorderColor", label: "hoverBorderColor", type: "color" },
      { name: "hoverBorderWidth", label: "hoverBorderWidth", type: "number" },
      {
        name: "barWidth",
        label: "barWidth",
        type: "slider",
        min: 0,
        max: 100,
        step: 1,
        default: 80,
      },
    ],
  },
  valuesGroup("barValuesLayout", { show: "showValuesOn", anchor: "end", align: "end" }),
  ...["yAxis", "xAxis"].map((axis) => ({
    name: `${axis}Layout`,
    label: `group_${axis}Layout`,
    fields: [
      {
        name: `${axis}Position`,
        label: `${axis}Position`,
        type: "select" as const,
        options: axis === "yAxis" ? ["left", "right"] : ["top", "bottom"],
      },
      { name: `${axis}Title`, label: `${axis}Title`, type: "text" as const },
      {
        name: `${axis}TitleColor`,
        label: `${axis}TitleColor`,
        type: "color" as const,
      },
      {
        name: `${axis}TitleFontFamily`,
        label: `${axis}TitleFontFamily`,
        type: "fontname" as const,
      },
      {
        name: `${axis}TitleFontSize`,
        label: `${axis}TitleFontSize`,
        type: "number" as const,
      },
      {
        name: `${axis}ValueLabelColor`,
        label: `${axis}ValueLabelColor`,
        type: "color" as const,
      },
      {
        name: `${axis}ValueFontFamily`,
        label: `${axis}ValueFontFamily`,
        type: "fontname" as const,
      },
      {
        name: `${axis}ValueFontSize`,
        label: `${axis}ValueFontSize`,
        type: "number" as const,
      },
      {
        name: `${axis}ValueDistanceToAxis`,
        label: `${axis}ValueDistanceToAxis`,
        type: "slider" as const,
        min: 0,
        max: 100,
        step: 1,
      },
      {
        name: `${axis}ShowAxis`,
        label: `${axis}ShowAxis`,
        type: "checkbox" as const,
        default: true,
      },
      {
        name: `${axis}ShowAxisLabels`,
        label: `${axis}ShowAxisLabels`,
        type: "checkbox" as const,
        default: true,
      },
      {
        name: `${axis}ShowGridLines`,
        label: `${axis}ShowGridLines`,
        type: "checkbox" as const,
        default: true,
      },
      {
        name: `${axis}GridLinesColor`,
        label: `${axis}GridLinesColor`,
        type: "color" as const,
      },
      {
        name: `${axis}GridLinesWitdh`,
        label: `${axis}GridLinesWitdh`,
        type: "number" as const,
      },
      {
        name: `${axis}ShowTicks`,
        label: `${axis}ShowTicks`,
        type: "checkbox" as const,
        default: true,
      },
      {
        name: `${axis}TickLength`,
        label: `${axis}TickLength`,
        type: "slider" as const,
        min: 0,
        max: 100,
        step: 1,
      },
      ...(axis === "xAxis"
        ? [
            {
              name: "xAxisOffset",
              label: "xAxisOffset",
              type: "checkbox" as const,
            },
            {
              name: "xAxisOffsetGridLines",
              label: "xAxisOffsetGridLines",
              type: "checkbox" as const,
            },
            {
              name: "xAxisMinRotation",
              label: "xAxisMinRotation",
              type: "slider" as const,
              min: 0,
              max: 360,
              step: 1,
            },
            {
              name: "xAxisMaxRotation",
              label: "xAxisMaxRotation",
              type: "slider" as const,
              min: 0,
              max: 360,
              step: 1,
            },
          ]
        : []),
    ],
  })),
  legendGroup({}),
  tooltipGroup(),
];
const barPresets: WidgetPreset[] = [
  { id: "standard", label: "presetChartBarStandard", description: "presetChartBarStandardDesc", values: { chartType: null, barWidth: null, showValues: null, xAxisShowGridLines: null, yAxisShowGridLines: null } },
  { id: "horizontal", label: "presetChartBarHorizontal", description: "presetChartBarHorizontalDesc", values: { chartType: "horizontal" } },
  { id: "slim", label: "presetChartBarSlim", description: "presetChartBarSlimDesc", values: { barWidth: 40 } },
  { id: "noGrid", label: "presetChartBarNoGrid", description: "presetChartBarNoGridDesc", values: { xAxisShowGridLines: false, yAxisShowGridLines: false } },
  { id: "noValues", label: "presetChartBarNoValues", description: "presetChartBarNoValuesDesc", values: { showValues: "showValuesOff" } },
];

export default class MaterialDesignChartBar extends ChartWidget {
  static getWidgetInfo(): RxWidgetInfo {
    return {
      ...withPresets(createInfo("tplVis2-materialdesign-Chart-Bar", "Bar Chart", attrs, ["card", "barValuesLayout", "legendLayout", "tooltipLayout"]), barPresets, chartSample, "chartBar"),
      visPrev: squarePreview('F0128'),
      visDefaultStyle: { width: 400, height: 270 },
    };
  }
  getWidgetInfo(): RxWidgetInfo {
    return MaterialDesignChartBar.getWidgetInfo();
  }
  previewSpec(data: Data): ChartSpec {
    if (rowsHaveValues(data, this.liveValue)) return this.chartSpec(data, this.liveValue);
    const rows = JSON.stringify(sampleWeekdays().map((label, i) => ({ label, value: SAMPLE_WEEK[i] })));
    return this.chartSpec({ ...data, chartDataMethod: "jsonStringObject" }, () => rows);
  }
  chartSpec(data: Data, value: (oid: unknown) => ioBroker.StateValue | undefined): ChartSpec {
    const isM3 = designStyle(data) === "material3";
    const m3 = m3ChartColors(this.isDarkTheme());
    const source = s(data.chartDataMethod) === "jsonStringObject" ? json(value(data.oid)) : null;
    const items = bars(data, source, i => n(value(indexed(data, "oid", i))));
    const { min, max } = barAxisRange(data, items.map(bar => bar.value));
    const horizontal = s(data.chartType, "vertical") === "horizontal";
    const on = (v: unknown): number | undefined => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));
    const axisOf = (ax: "x" | "y"): Record<string, unknown> => chartAxis({
      position: s(data[`${ax}AxisPosition`]),
      display: b(data[`${ax}AxisShowAxis`], true),
      labelsDisplay: b(data[`${ax}AxisShowAxisLabels`], true),
      labelColor: s(data[`${ax}AxisValueLabelColor`], isM3 ? m3.text : ""),
      labelFontFamily: s(data[`${ax}AxisValueFontFamily`]),
      labelFontSize: on(data[`${ax}AxisValueFontSize`]),
      labelPadding: on(data[`${ax}AxisValueDistanceToAxis`]),
      title: s(data[`${ax}AxisTitle`]),
      titleColor: s(data[`${ax}AxisTitleColor`], isM3 ? m3.text : ""),
      titleFontFamily: s(data[`${ax}AxisTitleFontFamily`]),
      titleFontSize: on(data[`${ax}AxisTitleFontSize`]),
      gridDisplay: b(data[`${ax}AxisShowGridLines`], true),
      gridColor: s(data[`${ax}AxisGridLinesColor`], isM3 ? m3.grid : ""),
      gridWidth: on(data[`${ax}AxisGridLinesWitdh`]),
      drawTicks: b(data[`${ax}AxisShowTicks`], true),
      tickLength: on(data[`${ax}AxisTickLength`]),
      minRotation: ax === "x" ? on(data.xAxisMinRotation) : undefined,
      maxRotation: ax === "x" ? on(data.xAxisMaxRotation) : undefined,
      offset: ax === "x" && data.xAxisOffset !== "" && data.xAxisOffset !== undefined ? b(data.xAxisOffset) : undefined,
      gridOffset: ax === "x" && data.xAxisOffsetGridLines !== "" && data.xAxisOffsetGridLines !== undefined ? b(data.xAxisOffsetGridLines) : undefined,
    });
    // v4: horizontalBar is gone -> type "bar" + indexAxis "y"; scales are a keyed object.
    const valueDigits = { minimumFractionDigits: Math.max(0, n(data.axisValueMinDigits)), maximumFractionDigits: Math.max(Math.max(0, n(data.axisValueMinDigits)), n(data.axisValueMaxDigits)) };
    const valueSuffix = s(data.axisValueAppendText);
    const valueAxis = axisOf(horizontal ? "x" : "y");
    valueAxis.type = "linear"; valueAxis.min = min; valueAxis.max = max;
    valueAxis.ticks = {
      ...(valueAxis.ticks || {}),
      ...(on(data.axisValueStepSize) === undefined ? {} : { stepSize: on(data.axisValueStepSize) }),
      ...(on(data.axisMaxLabel) === undefined ? {} : { maxTicksLimit: on(data.axisMaxLabel) }),
      ...((data.axisValueMinDigits === undefined || data.axisValueMinDigits === "") && (data.axisValueMaxDigits === undefined || data.axisValueMaxDigits === "") && !valueSuffix
        ? {}
        : { callback: (value: unknown) => `${Number.isFinite(Number(value)) ? Number(value).toLocaleString(visLocale(), valueDigits) : s(value)}${valueSuffix}` }),
    };
    const catAxis = axisOf(horizontal ? "y" : "x");
    if (data.axisLabelAutoSkip !== undefined && data.axisLabelAutoSkip !== "") {
      catAxis.ticks = { ...(catAxis.ticks || {}), autoSkip: b(data.axisLabelAutoSkip) };
    }
    const scales = { [horizontal ? "x" : "y"]: valueAxis, [horizontal ? "y" : "x"]: catAxis };
    return {
      type: "bar",
      colorBy: "item",
      labels: items.map(bar => bar.label),
      datasets: [{
        label: "",
        values: items.map(bar => bar.value),
        colors: items.map(bar => bar.color || undefined),
        extra: () => ({
          hoverBackgroundColor: s(data.hoverColor) || undefined,
          borderColor: s(data.hoverBorderColor),
          borderWidth: n(data.hoverBorderWidth),
          barPercentage: optionalNumber(data.barWidth) === undefined ? undefined : Math.max(0, Math.min(1, n(data.barWidth, 80) / 100)),
        }),
      }],
      scales,
      // v4: horizontalBar is gone -> type "bar" + indexAxis "y".
      options: { indexAxis: horizontal ? "y" : "x", layout: layoutConfig(data, labelRoom(data, items, horizontal)) },
      // "end" follows the bar: up, down for a negative bar, right when horizontal. "top" sat on the
      // end of a horizontal bar.
      valueLabels: { align: "end", anchor: "end" },
      valueLabel: (point, number) => {
        const bar = items[point.dataIndex];
        return { color: bar?.valueColor || undefined, text: `${bar?.valueText || number}${s(bar?.appendix)}` };
      },
      tooltip: {
        title: point => { const bar = items[point.dataIndex]; return bar?.tooltipTitle ? bar.tooltipTitle.split("\\n") : s(bar?.label); },
        label: (point, number) => {
          const bar = items[point.dataIndex];
          return bar?.tooltipText ? bar.tooltipText.split("\\n") : `${bar?.valueText || number}${s(bar?.appendix)}${s(data.tooltipBodyAppend)}`;
        },
      },
      legendShown: false,
    };
  }
}

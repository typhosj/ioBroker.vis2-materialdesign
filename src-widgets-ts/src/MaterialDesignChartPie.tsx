import { MAX_DYNAMIC_ITEMS, squarePreview, indexedFields, itemCount, createInfo, numberValue as n, optionalNumber, textValue as s, VisWidget } from './widgetUtils';
import type { RxWidgetInfo } from "@iobroker/types-vis-2";
import { colorSchemes } from "./MaterialDesignColorScheme";
import { ChartWidget, cardGroup, chartSample, legendGroup, rowsHaveValues, tooltipGroup, valuesGroup, type ChartSpec } from "./MaterialDesignChartCanvas";
import { withPresets, type WidgetPreset } from "./widgetPresets";

type Data = Record<string, unknown> & {
  oid?: string;
  dataCount?: number;
  chartDataMethod?: string;
};
export function readJson(value: unknown): Record<string, unknown>[] | null {
  try {
    const result: unknown = JSON.parse(s(value));
    return Array.isArray(result) ? (result as Record<string, unknown>[]) : null;
  } catch {
    return null;
  }
}

type PieItem = { label: string; value: number; color: string; textColor: string; appendix: string; tooltipTitle: string; tooltipText: string };

function pieItems(data: Data, source: Record<string, unknown>[] | null, valueForIndex: (index: number) => number): PieItem[] {
  const count = source ? Math.min(source.length, MAX_DYNAMIC_ITEMS) : itemCount(data.dataCount);
  return Array.from({ length: count }, (_, i) => {
    const item = source?.[i];
    return {
      label: s(item?.label, s(data[`label${i}`])),
      value: Math.max(0, n(item?.value, valueForIndex(i))),
      color: s(item?.dataColor, s(data[`dataColor${i}`])),
      // Empty means "not configured": the label color is then derived from the slice it is drawn on.
      textColor: s(item?.valueColor, s(data[`valueTextColor${i}`], s(data.valuesFontColor))),
      appendix: s(item?.valueAppendix, s(data[`labelValueAppend${i}`], s(data.valuesAppendText))),
      tooltipTitle: s(item?.tooltipTitle, s(data[`tooltipTitle${i}`])),
      tooltipText: s(item?.tooltipText, s(data[`tooltipText${i}`])),
    };
  });
}
const color = (name: string) => ({ name, label: name, type: "color" as const });
const number = (name: string) => ({
  name,
  label: name,
  type: "number" as const,
});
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
        options: ["pie", "doughnut"],
        default: "pie",
      },
      {
        name: "doughnutCutOut",
        label: "doughnutCutOut",
        type: "slider",
        min: 0,
        max: 100,
        step: 1,
      },
      ...[
        "chartPaddingTop",
        "chartPaddingLeft",
        "chartPaddingRight",
        "chartPaddingBottom",
      ].map(number),
    ],
  },
  {
    name: "chartLayout",
    label: "group_chartLayout",
    fields: [
      color("backgroundColor"),
      color("chartAreaBackgroundColor"),
      {
        name: "disableHoverEffects",
        label: "disableHoverEffects",
        type: "checkbox",
      },
      number("animationDuration"),
    ],
  },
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
        color("dataColor"),
        { name: "label", label: "label", type: "text" },
        color("valueTextColor"),
        { name: "labelValueAppend", label: "labelValueAppend", type: "text" },
        { name: "tooltipTitle", label: "tooltipTitle", type: "text" },
        { name: "tooltipText", label: "tooltipText", type: "text" },
      ],
      data => itemCount(data.dataCount),
    ),
  },
  {
    name: "pieLayout",
    label: "group_pieLayout",
    fields: [
      {
        name: "colorScheme",
        label: "colorScheme",
        type: "select",
        options: Object.keys(colorSchemes),
      },
      color("globalColor"),
      color("hoverColor"),
      color("borderColor"),
      color("hoverBorderColor"),
      number("borderWidth"),
      number("hoverBorderWidth"),
    ],
  },
  valuesGroup("pieValuesLayout", { show: "showValuesOn", anchor: "center", align: "" }),
  legendGroup({}),
  tooltipGroup(),
];
const piePresets: WidgetPreset[] = [
  { id: "standard", label: "presetChartPieStandard", description: "presetChartPieStandardDesc", values: { chartType: null, doughnutCutOut: null, showValues: null, showLegend: null } },
  { id: "doughnut", label: "presetChartPieDoughnut", description: "presetChartPieDoughnutDesc", values: { chartType: "doughnut" } },
  { id: "thinRing", label: "presetChartPieThinRing", description: "presetChartPieThinRingDesc", values: { chartType: "doughnut", doughnutCutOut: 75 } },
  { id: "legend", label: "presetChartPieLegend", description: "presetChartPieLegendDesc", values: { showLegend: true, showValues: "showValuesOff" } },
];
const sampleRooms: Array<[string, number]> = [["presetSampleKitchen", 35], ["presetSampleBathroom", 15], ["presetSampleOffice", 20], ["presetSampleLivingRoom", 30]];

export default class MaterialDesignChartPie extends ChartWidget {
  static getWidgetInfo(): RxWidgetInfo {
    return {
      ...withPresets(createInfo("tplVis2-materialdesign-Chart-Pie", "Pie Chart", attrs, ["card", "pieValuesLayout", "legendLayout", "tooltipLayout"]), piePresets, chartSample, "chartPie"),
      visPrev: squarePreview('F012B'),
      visDefaultStyle: { width: 400, height: 270 },
    };
  }
  getWidgetInfo(): RxWidgetInfo {
    return MaterialDesignChartPie.getWidgetInfo();
  }
  previewSpec(data: Data): ChartSpec {
    if (rowsHaveValues(data, this.liveValue)) return this.chartSpec(data, this.liveValue);
    const rows = JSON.stringify(sampleRooms.map(([label, value]) => ({ label: VisWidget.t(label), value })));
    return this.chartSpec({ ...data, chartDataMethod: "jsonStringObject" }, () => rows);
  }
  chartSpec(data: Data, value: (oid: unknown) => ioBroker.StateValue | undefined): ChartSpec {
    const source = s(data.chartDataMethod) === "jsonStringObject" ? readJson(value(data.oid)) : null;
    const items = pieItems(data, source, i => n(value(data[`oid${i}`])));
    const doughnut = s(data.chartType) === "doughnut";
    return {
      type: s(data.chartType, "pie"),
      colorBy: "item",
      labels: items.map(item => item.label),
      datasets: [{
        label: "",
        values: items.map(item => item.value),
        colors: items.map(item => item.color || undefined),
        extra: () => ({
          hoverBackgroundColor: s(data.hoverColor) || undefined,
          hoverBorderColor: s(data.hoverBorderColor) || undefined,
          hoverBorderWidth: optionalNumber(data.hoverBorderWidth),
          borderColor: s(data.borderColor, "#fff"),
          borderWidth: n(data.borderWidth, 1),
        }),
      }],
      options: { cutout: doughnut ? `${n(data.doughnutCutOut, 50)}%` : 0 },
      // `align: "end"` pushes the label outward from the middle of the arc band: inside the slice on a
      // pie, but outside the narrow ring on a doughnut — doughnuts centre it in the band instead.
      valueLabels: { align: doughnut ? "center" : "end", anchor: "center" },
      valueLabel: (point, number) => {
        const item = items[point.dataIndex];
        return { color: item?.textColor || undefined, text: `${number}${s(item?.appendix)}` };
      },
      tooltip: {
        title: point => (items[point.dataIndex]?.tooltipTitle ? items[point.dataIndex].tooltipTitle.split("\\n") : ""),
        label: (point, number) => {
          const item = items[point.dataIndex];
          return item?.tooltipText ? item.tooltipText.split("\\n") : `${s(item?.label)}: ${number}${s(item?.appendix)}${s(data.tooltipBodyAppend)}`;
        },
      },
      legendShown: false,
    };
  }
}

import React from 'react';

import type { RxWidgetInfo, VisRxWidgetProps, VisRxWidgetState } from '@iobroker/types-vis-2';

import { squarePreview, BaseRxData, RenderProps, VisWidget, createInfo, designStyle, designStyleClasses, iconField, numberValue, optionalNumber, sizeCss, stateValue, type StateField, formatMoment, formatDurationTokens, humanizeDuration, visLocale, sanitizeHtml, stringValue } from './widgetUtils';
import { renderIcon } from './MaterialDesignButtons';
import { fill, withAutoFill } from './deviceFill';
import type { PresetValues } from './previewRegistry';
import { applyPreset, isSetValue, withPresets, withSamples, type PreviewSample, type WidgetPreset } from './widgetPresets';

export interface ValueData extends BaseRxData {
    valueAttribute?: string;
    targetType?: 'auto' | 'number' | 'string' | 'boolean' | 'linked';
    overrideText?: string;
    textAlign?: 'start' | 'center' | 'end';
    valueLabelWidth?: number;
    valuesFontColor?: string;
    valuesFontFamily?: string;
    valuesFontSize?: number;
    prepandText?: string;
    prepandTextColor?: string;
    prepandTextFontFamily?: string;
    prepandTextFontSize?: number;
    appendText?: string;
    appendTextColor?: string;
    appendTextFontFamily?: string;
    appendTextFontSize?: number;
    valueLabelUnit?: string;
    minDecimals?: number;
    maxDecimals?: number;
    calculate?: string;
    convertToDuration?: string;
    convertToTimestamp?: string;
    textOnTrue?: string;
    textOnFalse?: string;
    condition?: string;
    image?: string;
    imageColor?: string;
    iconPosition?: 'left' | 'right';
    iconHeight?: number;
    changeEffectEnabled?: boolean;
    effectFontColor?: string;
    effectFontSize?: number;
    effectDuration?: number;
    isHiddenOnLoad?: boolean;
}


const VALUE_ATTRIBUTES: readonly StateField[] = ['val', 'lc', 'ts', 'ack', 'q', 'from'];

// `lc` and `ts` are milliseconds, but `convertToTimestamp`/`convertToDuration` work in seconds.
export function attributeValue(state: VisRxWidgetState, data: ValueData): unknown {
    const attribute = VALUE_ATTRIBUTES.find(field => field === data.valueAttribute) ?? 'val';
    const raw = stateValue(state, data.oid, attribute);
    if (attribute !== 'lc' && attribute !== 'ts') return raw;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
    return data.convertToTimestamp || data.convertToDuration ? raw / 1000 : new Date(raw).toLocaleString(visLocale());
}

// Issue #15: picking the datapoint fills what the object's own metadata already says.
const autoFillMap = {
    oid: [
        fill.name('prepandText'),
        fill.unit('valueLabelUnit'),
        fill.decimals('maxDecimals'),
        fill.icon('image'),
        fill.boolText('textOnTrue', true),
        fill.boolText('textOnFalse', false),
    ],
};

// Look only: no colors (the theme gives them) and no content (the datapoint gives it).
export const valuePresets: readonly WidgetPreset[] = [
    {
        id: 'standard',
        label: 'presetValueStandard',
        description: 'presetValueStandardDesc',
        values: { textAlign: null, valueLabelWidth: null, valuesFontSize: null, prepandTextFontSize: null, appendTextFontSize: null, iconHeight: null, iconPosition: null, changeEffectEnabled: null },
    },
    {
        id: 'compact',
        label: 'presetValueCompact',
        description: 'presetValueCompactDesc',
        values: { textAlign: 'end', valueLabelWidth: 4, valuesFontSize: 14, prepandTextFontSize: 12, appendTextFontSize: 12, iconHeight: 18, iconPosition: 'left', changeEffectEnabled: false },
    },
    {
        id: 'prominent',
        label: 'presetValueProminent',
        description: 'presetValueProminentDesc',
        values: { textAlign: 'end', valueLabelWidth: 8, valuesFontSize: 22, prepandTextFontSize: 13, appendTextFontSize: 13, iconHeight: 32, iconPosition: 'left', changeEffectEnabled: true },
    },
];

export const valueSample: PreviewSample = {
    data: { prepandText: 'presetSampleRoom', valueLabelUnit: '°C', image: 'thermometer' },
    translated: ['prepandText'],
    value: 21.5,
};

const attrs: RxWidgetInfo['visAttrs'] = [
    {
        name: 'common',
        fields: [
            { name: 'oid', label: 'oid', type: 'id' },
            { name: 'valueAttribute', label: 'valueAttribute', type: 'select', options: [...VALUE_ATTRIBUTES], default: 'val' },
            { name: 'targetType', label: 'targetType', type: 'select', options: ['auto', 'number', 'string', 'boolean', 'linked'], default: 'auto' },
            { name: 'overrideText', label: 'overrideText', type: 'html' },
        ],
    },
    {
        name: 'layout',
        fields: [
            { name: 'textAlign', label: 'textAlign', type: 'select', options: ['start', 'center', 'end'], default: 'start' },
            { name: 'valueLabelWidth', label: 'valueLabelWidth', type: 'number', default: 4 },
            { name: 'valuesFontColor', label: 'valuesFontColor', type: 'color' },
            { name: 'valuesFontFamily', label: 'valuesFontFamily', type: 'fontname' },
            { name: 'valuesFontSize', label: 'valuesFontSize', type: 'number' },
            { name: 'prepandText', label: 'prepandText', type: 'html' },
            { name: 'prepandTextColor', label: 'prepandTextColor', type: 'color' },
            { name: 'prepandTextFontFamily', label: 'prepandTextFontFamily', type: 'fontname' },
            { name: 'prepandTextFontSize', label: 'prepandTextFontSize', type: 'number' },
            { name: 'appendText', label: 'appendText', type: 'html' },
            { name: 'appendTextColor', label: 'appendTextColor', type: 'color' },
            { name: 'appendTextFontFamily', label: 'appendTextFontFamily', type: 'fontname' },
            { name: 'appendTextFontSize', label: 'appendTextFontSize', type: 'number' },
        ],
    },
    {
        name: 'formatNumber',
        fields: [
            { name: 'valueLabelUnit', label: 'valueLabelUnit', type: 'html' },
            { name: 'minDecimals', label: 'minDecimals', type: 'number' },
            { name: 'maxDecimals', label: 'maxDecimals', type: 'number' },
            { name: 'calculate', label: 'calculate', type: 'html' },
            { name: 'convertToDuration', label: 'convertToDuration', type: 'text' },
            { name: 'convertToTimestamp', label: 'convertToTimestamp', type: 'text' },
        ],
    },
    {
        name: 'formatBoolean',
        fields: [
            { name: 'textOnTrue', label: 'textOnTrue', type: 'html' },
            { name: 'textOnFalse', label: 'textOnFalse', type: 'html' },
            { name: 'condition', label: 'condition', type: 'html' },
        ],
    },
    {
        name: 'formatLinked',
        fields: [{ name: 'isHiddenOnLoad', label: 'isHiddenOnLoad', type: 'checkbox' }],
    },
    {
        name: 'icon',
        fields: [
            iconField('image', 'image', 'information'),
            { name: 'imageColor', label: 'imageColor', type: 'color' },
            { name: 'iconPosition', label: 'iconPosition', type: 'select', options: ['left', 'right'], default: 'left' },
            { name: 'iconHeight', label: 'iconHeight', type: 'slider', min: 0, max: 200, step: 1 },
        ],
    },
    {
        name: 'changeEffect',
        fields: [
            { name: 'changeEffectEnabled', label: 'changeEffectEnabled', type: 'checkbox' },
            { name: 'effectFontColor', label: 'effectFontColor', type: 'color' },
            { name: 'effectFontSize', label: 'effectFontSize', type: 'number' },
            { name: 'effectDuration', label: 'effectDuration', type: 'number', default: 750 },
        ],
    },
];

// The shared coercion, not a local `Number()`: VIS2 stores a cleared number field as '' or null,
// and `Number('')` is a finite 0 that silently beats the declared default.
const number = numberValue;

function text(value: unknown, fallback = ''): string {
    return stringValue(value, fallback);
}

function color(value: unknown, fallback = ''): string {
    const raw = text(value);
    return raw.startsWith('#mdwTheme:') ? fallback : raw || fallback;
}

// `#value` is BOUND as an argument, never spliced into the source. The value comes from a state, so
// anyone able to write that state could otherwise put JS in it: with the old text substitution a
// state holding `(fetch(evil),1)` ran on every dashboard showing the widget.
// Binding also ends the ReferenceError a plain string value used to throw — `#value == "on"` became
// the bare identifier `on` — which took the whole VIS2 view down with it, since a view renders its
// widgets in one tree without an error boundary. Hence the catch as well: a broken expression is the
// author's typo, not a reason to blank the page.
const VALUE_PARAM = '__mdwValue';
const compiledExpressions = new Map<string, (value: unknown) => unknown>();

/** The expression's result, or `undefined` when it could not be evaluated — callers keep their input. */
function evalMaybe(expression: string | undefined, value: unknown): unknown {
    if (!expression?.includes('#value')) {
        return expression;
    }
    const source = expression.replace(/#value/g, VALUE_PARAM);
    // A numeric value is bound as a number so `#value > 20` still compares numerically.
    const parsed = Number(value);
    const bound: unknown = Number.isFinite(parsed) ? parsed : value;
    const math = (window as unknown as { math?: { evaluate?: (value: string, scope: object) => unknown } }).math;
    try {
        if (math?.evaluate) {
            return math.evaluate(source, { [VALUE_PARAM]: bound });
        }
        // Compiled once per expression, not once per render — and a syntax error is cached as the
        // no-op, so a typo in the editor logs one line instead of one per render forever.
        let compiled = compiledExpressions.get(source);
        if (!compiled) {
            try {
                compiled = Function(VALUE_PARAM, `"use strict";return (${source});`) as (value: unknown) => unknown;
            } catch (error) {
                console.error(`materialdesign value: cannot compile expression: ${expression}`, error);
                compiled = () => undefined;
            }
            compiledExpressions.set(source, compiled);
        }
        return compiled(bound);
    } catch (error) {
        console.error(`materialdesign value: expression failed: ${expression}`, error);
        return undefined;
    }
}

function formatDuration(seconds: number, template: string): string {
    if (template === 'humanize') {
        return humanizeDuration(seconds, visLocale());
    }
    return formatDurationTokens(seconds, template);
}

function formatTimestamp(seconds: number, template: string): string {
    const date = new Date(seconds * 1000);
    return template ? formatMoment(date, template, visLocale()) : date.toLocaleString();
}

export function formatNumber(value: unknown, data: ValueData): string {
    let current = value;
    if (data.calculate?.includes('#value')) {
        current = evalMaybe(data.calculate, current) ?? current;
    }
    const numeric = Number(current);
    if (data.convertToDuration && Number.isFinite(numeric)) {
        return formatDuration(numeric, data.convertToDuration);
    }
    if (data.convertToTimestamp && Number.isFinite(numeric)) {
        return formatTimestamp(numeric, data.convertToTimestamp);
    }
    if (!Number.isFinite(numeric)) {
        return text(current);
    }
    // `optionalNumber`, not `=== undefined`: VIS2 stores a cleared number field as '' or null, and
    // `Number('')` is a finite 0 — a user who emptied maxDecimals lost every decimal place.
    const min = optionalNumber(data.minDecimals);
    // `Intl.NumberFormat` throws a RangeError when max < min, and VIS2 renders a view's widgets in one
    // tree without an error boundary, so that combination blanked the whole view.
    const configuredMax = optionalNumber(data.maxDecimals);
    const max = configuredMax === undefined ? undefined : Math.max(configuredMax, min ?? 0);
    const formatted = new Intl.NumberFormat(undefined, {
        minimumFractionDigits: min,
        maximumFractionDigits: max,
    }).format(numeric);
    return `${formatted}${data.valueLabelUnit ? `\u00a0${data.valueLabelUnit}` : ''}`;
}

export function formatBoolean(value: unknown, data: ValueData): string {
    let current = value;
    if (data.condition?.includes('#value')) {
        current = evalMaybe(data.condition, current) ?? current;
    }
    const on = current === true || current === 'true' || current === 1 || current === '1';
    return on ? text(data.textOnTrue, text(current)) : text(data.textOnFalse, text(current));
}

export function formattedValue(value: unknown, data: ValueData): string {
    if (value === undefined || value === null) {
        return '';
    }
    const type = data.targetType === 'auto' || !data.targetType ? typeof value : data.targetType;
    const result = type === 'number' ? formatNumber(value, data) : type === 'boolean' ? formatBoolean(value, data) : text(value);
    if (!data.overrideText) {
        return result;
    }
    if (result.includes('|')) {
        return result.split('|').reduce((acc, part, index) => acc.replaceAll(`#value[${index}]`, part), data.overrideText);
    }
    return data.overrideText.replace(/#value/g, result);
}

export default class MaterialDesignValue extends VisWidget {
    constructor(props: VisRxWidgetProps) {
        super(props);
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            ...withPresets(createInfo('tplVis2-materialdesign-value', 'Value', withAutoFill(attrs, autoFillMap), ['layout', 'formatBoolean', 'formatLinked', 'changeEffect']), valuePresets, valueSample, 'value'),
            visPrev: squarePreview('F0199'),
            visDefaultStyle: {
                width: 100,
                height: 30,
            },
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return MaterialDesignValue.getWidgetInfo();
    }

    // `changeEffect`: the value briefly switches to its own color and size when it changes, so a
    // change is noticeable on a dashboard nobody is staring at.
    private seenValue: unknown;
    private seenAny = false;
    private effectUntil = 0;
    private effectTimer?: number;

    componentWillUnmount(): void {
        if (this.effectTimer) {
            window.clearTimeout(this.effectTimer);
        }
        super.componentWillUnmount();
    }

    renderWidgetBody(props: RenderProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const data = this.state.rxData as ValueData;
        const value = attributeValue(this.state, data);
        // The value briefly switches to its own color and size when it changes, so a change is
        // noticeable on a dashboard nobody is staring at.
        if (value !== this.seenValue) {
            // The first value is the state arriving, not a change — no flash on load.
            const changed = this.seenAny;
            this.seenValue = value;
            this.seenAny = true;
            if (changed && data.changeEffectEnabled) {
                const duration = Math.max(0, number(data.effectDuration, 750));
                this.effectUntil = Date.now() + duration;
                if (this.effectTimer) {
                    window.clearTimeout(this.effectTimer);
                }
                this.effectTimer = window.setTimeout(() => {
                    this.effectTimer = undefined;
                    this.forceUpdate();
                }, duration);
            }
        }
        const inEffect = !!data.changeEffectEnabled && Date.now() < this.effectUntil;
        // `isHiddenOnLoad` keeps the widget out of sight until its state has arrived.
        if (data.isHiddenOnLoad && value === undefined) {
            return <div className="materialdesign-widget materialdesign-value" style={{ height: '100%', visibility: 'hidden', width: '100%' }} />;
        }
        return this.renderBody(data, value, inEffect);
    }

    renderPreview(values: PresetValues): React.JSX.Element {
        const data = applyPreset(this.state.rxData as ValueData, values);
        const live = attributeValue(this.state, data);
        const sampled = withSamples(data, valueSample);
        // older widgets store the classic blue without an icon; it must not color the sample icon
        if (!isSetValue(data.image)) delete sampled.imageColor;
        // Known limit: inEffect=false, so the change effect (animation) does not move in the still preview.
        return this.renderBody(sampled, isSetValue(live) ? live : valueSample.value, false);
    }

    private renderBody(data: ValueData, value: unknown, inEffect: boolean): React.JSX.Element {
        const isM3 = designStyle(data as unknown as Record<string, unknown>) === 'material3';
        const m3Text = (resolved: string, token: string): string | undefined =>
            resolved || (isM3 ? token : undefined);
        const iconColor = color(evalMaybe(data.imageColor, value), '#44739e');
        const icon = renderIcon(
            text(data.image, 'information'),
            isM3 && !text(data.imageColor) ? 'var(--md-sys-color-primary)' : iconColor,
            number(data.iconHeight, 24),
        );
        const iconFirst = data.iconPosition !== 'right';
        const gap = number(data.valueLabelWidth, 4);
        const valueStyle: React.CSSProperties = {
            // The effect color wins over both the configured color and the M3 token while it lasts.
            color: (inEffect ? text(data.effectFontColor) : '') || m3Text(color(evalMaybe(data.valuesFontColor, value)), 'var(--md-sys-color-on-surface)'),
            flex: 1,
            fontFamily: text(data.valuesFontFamily) || undefined,
            fontSize: inEffect && data.effectFontSize
                ? sizeCss(data.effectFontSize, 14)
                : data.valuesFontSize ? sizeCss(data.valuesFontSize, 14) : undefined,
            margin: `0 ${gap}px`,
            textAlign: data.textAlign || 'start',
        };
        const prependStyle: React.CSSProperties = {
            color: m3Text(color(evalMaybe(data.prepandTextColor, value)), 'var(--md-sys-color-on-surface-variant)'),
            fontFamily: text(data.prepandTextFontFamily) || undefined,
            fontSize: data.prepandTextFontSize ? sizeCss(data.prepandTextFontSize, 14) : undefined,
        };
        const appendStyle: React.CSSProperties = {
            color: m3Text(color(evalMaybe(data.appendTextColor, value)), 'var(--md-sys-color-on-surface-variant)'),
            fontFamily: text(data.appendTextFontFamily) || undefined,
            fontSize: data.appendTextFontSize ? sizeCss(data.appendTextFontSize, 14) : undefined,
        };

        return (
            <div
                className={`materialdesign-widget materialdesign-value${isM3 ? ` ${designStyleClasses(data as unknown as Record<string, unknown>, this.isDarkTheme())}` : ''}`}
                style={{ alignItems: 'center', boxSizing: 'border-box', display: 'flex', height: '100%', padding: 0, width: '100%' }}
            >
                {iconFirst ? <div className="materialdesign-value-icon">{icon}</div> : null}
                <div className="materialdesign-value prepand-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(text(data.prepandText)) }} style={prependStyle} />
                <div className="materialdesign-value value-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(formattedValue(value, data)) }} style={valueStyle} />
                <div className="materialdesign-value append-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(text(data.appendText)) }} style={appendStyle} />
                {!iconFirst ? <div className="materialdesign-value-icon">{icon}</div> : null}
            </div>
        );
    }
}

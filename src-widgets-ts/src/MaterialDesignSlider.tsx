import React from 'react';

import type { RxWidgetInfo, VisRxWidgetProps } from '@iobroker/types-vis-2';

import { cleanColor, num, snapToStep } from './MaterialDesignProgress';
import { fill, withAutoFill } from './deviceFill';
import { m3ColorExplicit } from './MaterialDesignButtons';
import { WidgetLock, lockGroup, lockIcon, type LockData } from './widgetLock';
import type { PresetValues } from './previewRegistry';
import { applyPreset, rangeSample, rangeValue, withPresets, type WidgetPreset } from './widgetPresets';
import { accessibleText, isReadOnly, nextWidgetUid, squarePreview, RenderProps, SliderWriter, VisWidget, boundedCount, createInfo, designStyle, designStyleClasses, inkOn, sizeCss, sliderKeyValue, stateValue, sanitizeHtml } from './widgetUtils';

// The old widget got track/thumb geometry from ambient legacy Vuetify CSS, which is gone.
const SLIDER_CSS = `
.materialdesign-vuetifySlider input{display:none!important}
.materialdesign-vuetifySlider .v-slider__track-container{position:absolute;border-radius:6px;overflow:hidden}
.materialdesign-vuetifySlider .v-slider--horizontal .v-slider__track-container{height:4px;width:100%;top:50%;left:0;transform:translateY(-50%)}
.materialdesign-vuetifySlider .v-slider--vertical .v-slider__track-container{width:4px;height:100%;left:50%;top:0;transform:translateX(-50%)}
.materialdesign-vuetifySlider .v-slider__track-background,.materialdesign-vuetifySlider .v-slider__track-fill{position:absolute}
.materialdesign-vuetifySlider .v-slider--horizontal .v-slider__track-background,.materialdesign-vuetifySlider .v-slider--horizontal .v-slider__track-fill{height:100%;top:0}
.materialdesign-vuetifySlider .v-slider--vertical .v-slider__track-background,.materialdesign-vuetifySlider .v-slider--vertical .v-slider__track-fill{width:100%;left:0}
.materialdesign-vuetifySlider .v-slider__thumb-container{position:absolute}
.materialdesign-vuetifySlider .v-slider--horizontal .v-slider__thumb-container{top:50%}
.materialdesign-vuetifySlider .v-slider--vertical .v-slider__thumb-container{left:50%}
.materialdesign-vuetifySlider .v-slider__thumb{position:absolute;width:14px;height:14px;border-radius:50%;background:currentColor;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.materialdesign-vuetifySlider .v-slider--horizontal .v-slider__thumb{top:50%;left:0;transform:translate(-50%,-50%)}
.materialdesign-vuetifySlider .v-slider--vertical .v-slider__thumb{left:50%;bottom:0;transform:translate(-50%,50%)}
.materialdesign-vuetifySlider .v-slider__thumb.medium-size{width:18px;height:18px}
.materialdesign-vuetifySlider .v-slider__thumb.big-size{width:24px;height:24px}
.materialdesign-vuetifySlider .v-slider__ticks-container{position:absolute;left:0;top:50%;width:100%;height:0}
.materialdesign-vuetifySlider .v-slider__tick{position:absolute;background:rgba(0,0,0,.35);transform:translate(-50%,-50%)}
.materialdesign-vuetifySlider .v-slider__tick-label{position:absolute;top:8px;left:0;transform:translateX(-50%);font-size:11px;white-space:nowrap}
.materialdesign-vuetifySlider .v-slider__thumb-label-container{position:absolute;top:0;left:0}
.materialdesign-vuetifySlider .v-slider__thumb-label{position:absolute;display:flex;align-items:center;justify-content:center;color:#fff;border-radius:50% 50% 0;transform:translate(-50%,-140%) rotate(45deg)}
.materialdesign-vuetifySlider .v-slider__thumb-label>div{transform:rotate(-45deg)}
.materialdesign-vuetifySlider .v-slider--disabled{opacity:.38}
`;

export interface SliderData extends LockData {
    oid?: string;
    'oid-working'?: string;
    orientation?: 'horizontal' | 'vertical';
    reverseSlider?: boolean;
    knobSize?: 'knobSmall' | 'knobMedium' | 'knobBig';
    sendValueOnRelease?: boolean;
    min?: number;
    max?: number;
    step?: number;
    vibrateOnMobilDevices?: number;
    clickSoundPlay?: boolean;
    clickSoundVolume?: number;
    showTicks?: 'no' | 'yes' | 'always';
    tickSize?: number;
    tickLabels?: string;
    tickTextColor?: string;
    tickFontFamily?: string;
    tickFontSize?: number;
    tickColorBefore?: string;
    tickColorAfter?: string;
    colorBeforeThumb?: string;
    colorThumb?: string;
    colorAfterThumb?: string;
    prepandText?: string;
    prepandTextWidth?: number;
    prepandTextColor?: string;
    prepandTextFontSize?: number;
    prepandTextFontFamily?: string;
    showValueLabel?: boolean;
    valueLabelStyle?: 'sliderPercent' | 'sliderValue';
    valueLabelUnit?: string;
    valueFontFamily?: string;
    valueFontSize?: number;
    valueLabelColor?: string;
    valueLabelMin?: string;
    valueLabelMax?: string;
    valueLessThan?: number;
    textForValueLessThan?: string;
    valueGreaterThan?: number;
    textForValueGreaterThan?: string;
    valueLabelWidth?: number;
    showThumbLabel?: 'no' | 'yes' | 'always';
    thumbSize?: number;
    thumbBackgroundColor?: string;
    thumbFontColor?: string;
    thumbFontSize?: number;
    thumbFontFamily?: string;
    useLabelRules?: boolean;
}


// Issue #15: picking the datapoint fills what the object's own metadata already says.
const autoFillMap = {
    oid: [
        fill.name('prepandText'),
        fill.unit('valueLabelUnit'),
        fill.min('min'),
        fill.max('max'),
        fill.step('step'),
        fill.readOnly('readOnly'),
        // HomeMatic and friends put the busy flag next to the level as WORKING.
        fill.sibling('oid-working', ['indicator.working', 'working']),
    ],
};

const attrs: RxWidgetInfo['visAttrs'] = [
    {
        name: 'common',
        label: 'group_common',
        fields: [
            { name: 'oid', label: 'oid', type: 'id' },
            { name: 'oid-working', label: 'oid-working', type: 'id' },
            { name: 'sendValueOnRelease', label: 'sendValueOnRelease', type: 'checkbox' },
            { name: 'orientation', label: 'orientation', type: 'select', options: ['horizontal', 'vertical'], default: 'horizontal' },
            { name: 'reverseSlider', label: 'reverseSlider', type: 'checkbox' },
            { name: 'knobSize', label: 'knobSize', type: 'select', options: ['knobSmall', 'knobMedium', 'knobBig'], default: 'knobSmall' },
            { name: 'readOnly', label: 'readOnly', type: 'checkbox', noBinding: false },
            { name: 'min', label: 'min', type: 'number' },
            { name: 'max', label: 'max', type: 'number' },
            { name: 'step', label: 'step', type: 'number', default: 1 },
            { name: 'vibrateOnMobilDevices', label: 'vibrateOnMobilDevices', type: 'number', default: 50 },
            { name: 'clickSoundPlay', label: 'clickSoundPlay', type: 'checkbox' },
            { name: 'clickSoundVolume', label: 'clickSoundVolume', type: 'slider', min: 0, max: 1, step: 0.1, default: 0.5 },
        ],
    },
    {
        name: 'tickLayout',
        label: 'group_tickLayout',
        fields: [
            { name: 'showTicks', label: 'showTicks', type: 'select', options: ['no', 'yes', 'always'], default: 'no' },
            { name: 'tickSize', label: 'tickSize', type: 'number' },
            { name: 'tickLabels', label: 'tickLabels', type: 'text' },
            { name: 'tickTextColor', label: 'tickTextColor', type: 'color' },
            { name: 'tickFontFamily', label: 'tickFontFamily', type: 'fontname' },
            { name: 'tickFontSize', label: 'tickFontSize', type: 'number' },
            { name: 'tickColorBefore', label: 'tickColorBefore', type: 'color' },
            { name: 'tickColorAfter', label: 'tickColorAfter', type: 'color' },
        ],
    },
    {
        name: 'color',
        label: 'group_color',
        fields: [
            { name: 'colorBeforeThumb', label: 'colorBeforeThumb', type: 'color' },
            { name: 'colorThumb', label: 'colorThumb', type: 'color' },
            { name: 'colorAfterThumb', label: 'colorAfterThumb', type: 'color' },
        ],
    },
    {
        name: 'label',
        label: 'group_label',
        fields: [
            { name: 'prepandText', label: 'prepandText', type: 'text' },
            { name: 'prepandTextWidth', label: 'prepandTextWidth', type: 'number' },
            { name: 'prepandTextColor', label: 'prepandTextColor', type: 'color' },
            { name: 'prepandTextFontSize', label: 'prepandTextFontSize', type: 'number' },
            { name: 'prepandTextFontFamily', label: 'prepandTextFontFamily', type: 'fontname' },
            { name: 'showValueLabel', label: 'showValueLabel', type: 'checkbox', default: true },
            { name: 'valueLabelStyle', label: 'valueLabelStyle', type: 'select', options: ['sliderPercent', 'sliderValue'], default: 'sliderValue' },
            { name: 'valueLabelUnit', label: 'valueLabelUnit', type: 'text' },
            { name: 'valueFontFamily', label: 'valueFontFamily', type: 'fontname' },
            { name: 'valueFontSize', label: 'valueFontSize', type: 'number' },
            { name: 'valueLabelColor', label: 'valueLabelColor', type: 'color' },
            { name: 'valueLabelMin', label: 'valueLabelMin', type: 'html' },
            { name: 'valueLabelMax', label: 'valueLabelMax', type: 'html' },
            { name: 'valueLessThan', label: 'valueLessThan', type: 'number' },
            { name: 'textForValueLessThan', label: 'textForValueLessThan', type: 'html' },
            { name: 'valueGreaterThan', label: 'valueGreaterThan', type: 'number' },
            { name: 'textForValueGreaterThan', label: 'textForValueGreaterThan', type: 'html' },
            { name: 'valueLabelWidth', label: 'valueLabelWidth', type: 'slider', min: 0, max: 200, step: 1, default: 50 },
        ],
    },
    {
        name: 'thumbLabelLayout',
        label: 'group_thumbLabelLayout',
        fields: [
            { name: 'showThumbLabel', label: 'showThumbLabel', type: 'select', options: ['no', 'yes', 'always'], default: 'no' },
            { name: 'thumbSize', label: 'thumbSize', type: 'number' },
            { name: 'thumbBackgroundColor', label: 'thumbBackgroundColor', type: 'color' },
            { name: 'thumbFontColor', label: 'thumbFontColor', type: 'color' },
            { name: 'thumbFontSize', label: 'thumbFontSize', type: 'number' },
            { name: 'thumbFontFamily', label: 'thumbFontFamily', type: 'fontname' },
            { name: 'useLabelRules', label: 'useLabelRules', type: 'checkbox' },
        ],
    },
    lockGroup,
];

export const sliderPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetSliderStandard', description: 'presetSliderStandardDesc', values: { knobSize: null, showThumbLabel: null, showValueLabel: null } },
    { id: 'largeKnob', label: 'presetSliderLargeKnob', description: 'presetSliderLargeKnobDesc', values: { knobSize: 'knobBig' } },
    { id: 'thumbLabel', label: 'presetSliderThumbLabel', description: 'presetSliderThumbLabelDesc', values: { showThumbLabel: 'always', showValueLabel: false } },
    { id: 'barOnly', label: 'presetSliderBarOnly', description: 'presetSliderBarOnlyDesc', values: { showValueLabel: false } },
];

export function range(data: SliderData): { min: number; max: number; step: number } {
    const min = num(data.min, 0);
    const max = num(data.max, 100);
    return { min, max: max === min ? min + 100 : max, step: num(data.step, 1) || 1 };
}

export function sliderValue(value: ioBroker.StateValue | undefined, data: SliderData): { raw: number; percent: number } {
    const { min, max } = range(data);
    const raw = Math.min(max, Math.max(min, num(value, min)));
    return { raw, percent: ((raw - min) * 100) / (max - min) };
}

export function labelFor(raw: number, percent: number, data: SliderData, applyRules: boolean): string {
    const { min, max } = range(data);
    if (applyRules) {
        if (raw === min && data.valueLabelMin) {
            return data.valueLabelMin;
        }
        if (raw === max && data.valueLabelMax) {
            return data.valueLabelMax;
        }
        if (data.valueLessThan !== undefined && raw < num(data.valueLessThan, 0) && data.textForValueLessThan) {
            return data.textForValueLessThan;
        }
        if (data.valueGreaterThan !== undefined && raw > num(data.valueGreaterThan, 0) && data.textForValueGreaterThan) {
            return data.textForValueGreaterThan;
        }
    }
    if (data.valueLabelStyle === 'sliderPercent') {
        return `${Math.round(percent)} %`;
    }
    return `${raw}${data.valueLabelUnit || ''}`;
}

function feedback(data: SliderData): void {
    const vibrate = num(data.vibrateOnMobilDevices, 50);
    if (vibrate > 0 && navigator.vibrate) {
        navigator.vibrate(vibrate);
    }
    if (data.clickSoundPlay) {
        const audio = new Audio('widgets/vis2-materialdesign/materialdesign-widgets-click-sound.mp3');
        audio.volume = Math.max(0, Math.min(1, num(data.clickSoundVolume, 0.5)));
        void audio.play().catch(() => undefined);
    }
}

const ownColor = (value: unknown): string | undefined => cleanColor(value, '') || undefined;
const ownSize = (value: unknown): number | undefined => (num(value, 0) > 0 ? num(value, 0) : undefined);

export function isWorking(value: ioBroker.StateValue | undefined): boolean {
    return !(value === undefined || value === null || value === '' || value === false || value === 'false');
}

export default class MaterialDesignSlider extends VisWidget {
    private optimisticValue: number | undefined;
    private seenStateValue: ioBroker.StateValue | undefined;
    private readonly uid = nextWidgetUid();

    constructor(props: VisRxWidgetProps) {
        super(props);
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            ...withPresets(createInfo('tplVis2-materialdesign-Slider', 'Slider', withAutoFill(attrs, autoFillMap), ['tickLayout', 'color', 'thumbLabelLayout', 'lock']), sliderPresets, rangeSample, 'slider'),
            visPrev: squarePreview('F1542'),
            visDefaultStyle: { width: 200, height: 100 },
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return MaterialDesignSlider.getWidgetInfo();
    }

    private readonly writer = new SliderWriter(undefined, this.writeBlocked);
    private readonly lock = new WidgetLock(this);

    componentDidMount(): void {
        super.componentDidMount();
        this.lock.mount();
        // vis-2 clips every widget (`.vis-widget { overflow: hidden }`); the thumb label sits above the knob.
        // `widDiv` is set for jQuery widgets only; a React widget's box is `refService`.
        this.refService.current?.style.setProperty('overflow', 'visible', 'important');
    }

    componentWillUnmount(): void {
        this.writer.cancel();
        this.lock.dispose();
        super.componentWillUnmount();
    }

    private pointerValue(event: React.PointerEvent<HTMLElement>, data: SliderData): number {
        const box = event.currentTarget.getBoundingClientRect();
        const { min, max, step } = range(data);
        const rawRatio =
            (data.orientation || 'horizontal') === 'vertical'
                ? 1 - (event.clientY - box.top) / box.height
                : (event.clientX - box.left) / box.width;
        const ratio = data.reverseSlider ? 1 - rawRatio : rawRatio;
        const value = min + Math.max(0, Math.min(1, ratio)) * (max - min);
        const stepped = snapToStep(value, step);
        return Math.min(max, Math.max(min, stepped));
    }

    private writeFromPointer(event: React.PointerEvent<HTMLElement>, data: SliderData, disabled: boolean): void {
        if (disabled) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const value = this.pointerValue(event, data);
        this.optimisticValue = value;
        // The thumb follows the finger either way; only the writing differs.
        if (!data.sendValueOnRelease) {
            this.writer.write(this.props, data.oid || '', value);
        }
        this.forceUpdate();
    }

    // Same optimistic write path as the pointer. Non-slider keys are left untouched so Tab still moves focus.
    private writeFromKey(event: React.KeyboardEvent<HTMLElement>, data: SliderData, disabled: boolean): void {
        if (disabled) {
            return;
        }
        const { min, max, step } = range(data);
        const value = sliderValue(this.optimisticValue ?? stateValue(this.state, data.oid || ''), data).raw;
        const next = sliderKeyValue(event.key, value, min, max, step, !!data.reverseSlider);
        if (next === null) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        feedback(data);
        this.optimisticValue = next;
        this.writeState(data.oid || '', next);
        this.forceUpdate();
    }

    private releasePointer(data: SliderData): void {
        if (data.sendValueOnRelease) {
            if (this.optimisticValue !== undefined) {
                this.writeState(data.oid || '', this.optimisticValue);
            }
            return;
        }
        this.writer.flush(this.props);
    }

    renderWidgetBody(props: RenderProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const data = this.state.rxData as SliderData;
        const rawState = stateValue(this.state, data.oid || '');
        if (rawState !== this.seenStateValue) {
            this.seenStateValue = rawState;
            this.optimisticValue = undefined;
        }
        return this.renderBody(data, this.optimisticValue ?? rawState);
    }

    renderPreview(values: PresetValues): React.JSX.Element {
        const data = applyPreset(this.state.rxData as SliderData, values);
        const { min, max } = range(data);
        return this.renderBody(data, rangeValue(stateValue(this.state, data.oid || ''), min, max));
    }

    private renderBody(data: SliderData, value: ioBroker.StateValue | undefined): React.JSX.Element {
        const { min, max, step } = range(data);
        const current = sliderValue(value, data);
        const orientation = data.orientation || 'horizontal';
        const visualPercent = data.reverseSlider ? 100 - current.percent : current.percent;
        const isM3 = designStyle(data as Record<string, unknown>) === 'material3';
        const before = isM3 && !m3ColorExplicit(data.colorBeforeThumb) ? 'var(--md-sys-color-primary)' : cleanColor(data.colorBeforeThumb, '#44739e');
        const thumb = isM3 && !m3ColorExplicit(data.colorThumb) ? 'var(--md-sys-color-primary)' : cleanColor(data.colorThumb, before);
        const after = isM3 && !m3ColorExplicit(data.colorAfterThumb) ? 'var(--md-sys-color-secondary-container)' : cleanColor(data.colorAfterThumb, 'rgba(161, 161, 161, 0.26)');
        const opts = this.lock.options(data);
        const locked = this.lock.isLocked(opts);
        const disabled = isReadOnly(data) || isWorking(stateValue(this.state, data['oid-working'] || ''));
        const showThumbLabel = data.showThumbLabel === 'yes' || data.showThumbLabel === 'always';
        const thumbLabelBackground = cleanColor(data.thumbBackgroundColor, thumb);
        // A saved project can hold a non-string here, and `.split` on it threw — which blanks the whole
        // VIS2 view, since a view renders its widgets in one tree without an error boundary.
        const tickLabels = String(data.tickLabels ?? '').split(',').map(label => label.trim());
        const tickCount = Math.max(2, boundedCount(tickLabels.filter(Boolean).length || Math.floor((max - min) / step) + 1, 2));
        const showTicks = data.showTicks === 'yes' || data.showTicks === 'always';
        const thumbClass = data.knobSize === 'knobMedium' ? ' medium-size' : data.knobSize === 'knobBig' ? ' big-size' : '';
        // A blank text would leave the thumb with an empty name.
        const hasLabel = !!data.prepandText && String(data.prepandText).trim() !== '';
        const labelId = `mdw-slider-${this.uid}-label`;
        const valueLabel = labelFor(current.raw, current.percent, data, true);
        const thumbLabel = labelFor(current.raw, current.percent, data, !!data.useLabelRules);

        return (
            <div className={`materialdesign-widget materialdesign-slider-vertical${isM3 ? ` ${designStyleClasses(data as Record<string, unknown>, this.isDarkTheme())}` : ''}`} style={{ alignItems: 'center', display: 'flex', height: '100%', overflow: 'visible', position: 'relative', width: '100%' }}>
                <style>{SLIDER_CSS}</style>
                {locked ? (
                    <span data-lock-icon="" style={{ position: 'absolute', right: 2, top: 2, zIndex: 3, pointerEvents: 'none' }}>
                        {lockIcon(data, 16)}
                    </span>
                ) : null}
                <div className="materialdesign-vuetifySlider" style={{ height: '100%', width: '100%' }}>
                    <div className="v-row" style={{ alignItems: 'center', display: 'flex', height: '100%', width: '100%' }}>
                        {data.prepandText ? (
                            <div
                                id={labelId}
                                style={{
                                    color: isM3 && !m3ColorExplicit(data.prepandTextColor) ? 'var(--md-sys-color-on-surface)' : cleanColor(data.prepandTextColor, '#44739e'),
                                    flex: data.prepandTextWidth ? `0 0 ${num(data.prepandTextWidth, 0)}px` : '0 0 auto',
                                    fontFamily: data.prepandTextFontFamily || undefined,
                                    fontSize: sizeCss(data.prepandTextFontSize, 16),
                                }}
                            >
                                {data.prepandText}
                            </div>
                        ) : null}
                        <div className="v-input v-input--hide-details v-input--is-label-active v-input--is-dirty theme--light v-input__slider" style={{ flex: '1 1 auto', height: '100%', position: 'relative' }}>
                            <div className="v-input__control" style={{ height: '100%', width: '100%' }}>
                                <div className="v-input__slot" style={{ height: '100%', width: '100%' }}>
                                    <div className={`v-slider v-slider--${orientation}${disabled ? ' v-slider--disabled' : ''} theme--light`} style={{ height: '100%', position: 'relative', width: '100%' }}>
                                        <input aria-hidden="true" value={current.raw} readOnly tabIndex={-1} />
                                        <div className="v-slider__track-container">
                                            <div
                                                className="v-slider__track-background"
                                                style={
                                                    orientation === 'horizontal'
                                                        ? { backgroundColor: after, borderColor: after, right: 0, width: `${100 - visualPercent}%` }
                                                        : { backgroundColor: after, borderColor: after, height: `${100 - visualPercent}%`, top: 0 }
                                                }
                                            />
                                            <div
                                                className="v-slider__track-fill"
                                                style={
                                                    orientation === 'horizontal'
                                                        ? { backgroundColor: before, borderColor: before, left: 0, right: 'auto', width: `${visualPercent}%` }
                                                        : { backgroundColor: before, borderColor: before, bottom: 0, height: `${visualPercent}%` }
                                                }
                                            />
                                        </div>
                                        {showTicks ? (
                                            <div className="v-slider__ticks-container">
                                                {Array.from({ length: tickCount }, (_, index) => {
                                                    const pos = (index * 100) / (tickCount - 1);
                                                    const filled = data.reverseSlider ? pos >= visualPercent : pos <= visualPercent;
                                                    return (
                                                        <div
                                                            key={index}
                                                            className={`v-slider__tick${filled ? ' v-slider__tick--filled' : ''}`}
                                                            style={{
                                                                background: ownColor(filled ? data.tickColorBefore : data.tickColorAfter),
                                                                ...(orientation === 'horizontal'
                                                                    ? { height: num(data.tickSize, 2), left: `${pos}%`, top: 0, width: 2 }
                                                                    : { height: 2, left: 0, top: `${100 - pos}%`, width: num(data.tickSize, 2) }),
                                                            }}
                                                        >
                                                            {tickLabels[index] ? (
                                                                <span className="v-slider__tick-label" style={{ color: ownColor(data.tickTextColor), fontFamily: data.tickFontFamily || undefined, fontSize: ownSize(data.tickFontSize) }}>
                                                                    {tickLabels[index]}
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : null}
                                        <div
                                            aria-label={hasLabel ? undefined : VisWidget.t('ariaSlider')}
                                            aria-labelledby={hasLabel ? labelId : undefined}
                                            aria-orientation={orientation}
                                            aria-readonly={disabled}
                                            aria-valuemax={max}
                                            aria-valuemin={min}
                                            aria-valuenow={current.raw}
                                            aria-valuetext={data.showValueLabel !== false ? accessibleText(valueLabel, '') || undefined : undefined}
                                            className={`v-slider__thumb-container${showThumbLabel ? ' v-slider__thumb-container--show-label' : ''}`}
                                            onKeyDown={event => this.writeFromKey(event, data, disabled || locked)}
                                            role="slider"
                                            style={orientation === 'horizontal' ? { color: thumb, left: `${visualPercent}%` } : { bottom: `${visualPercent}%`, color: thumb }}
                                            tabIndex={disabled ? -1 : 0}
                                        >
                                            <div className={`v-slider__thumb${thumbClass}`} style={{ backgroundColor: thumb, borderColor: thumb }} />
                                            {showThumbLabel ? (
                                                <div className="v-slider__thumb-label-container">
                                                    <div
                                                        className="v-slider__thumb-label"
                                                        style={{
                                                            backgroundColor: thumbLabelBackground,
                                                            borderColor: thumbLabelBackground,
                                                            color: ownColor(data.thumbFontColor) ?? inkOn(thumbLabelBackground) ?? '#FFFFFF',
                                                            fontFamily: data.thumbFontFamily || undefined,
                                                            fontSize: ownSize(data.thumbFontSize),
                                                            height: num(data.thumbSize, 32),
                                                            width: num(data.thumbSize, 32),
                                                        }}
                                                    >
                                                        <div>
                                                            <span dangerouslySetInnerHTML={{ __html: sanitizeHtml(thumbLabel) }} />
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : null}
                                        </div>
                                        <div
                                            // The lock and read only act before the haptics: a locked or "working" slider
                                            // used to buzz and click on every touch while refusing to move.
                                            {...this.lock.dragHandlers<HTMLDivElement>(opts, locked, disabled, {
                                                start: event => {
                                                    feedback(data);
                                                    this.writeFromPointer(event, data, disabled);
                                                },
                                                move: event => this.writeFromPointer(event, data, disabled),
                                                end: () => this.releasePointer(data),
                                                // The gesture was taken away (scroll, call, palm). Releasing the capture alone left
                                                // the throttled write queued, so the value under the finger still landed a moment later.
                                                cancel: () => this.writer.cancel(),
                                            })}
                                            style={{ cursor: disabled ? 'default' : 'pointer', height: '100%', inset: 0, position: 'absolute', touchAction: 'none', width: '100%', zIndex: 2 }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        {data.showValueLabel !== false ? (
                            <div
                                className="materialdesign-vuetifySlider-value-label"
                                dangerouslySetInnerHTML={{ __html: sanitizeHtml(valueLabel) }}
                                style={{
                                    color: isM3 && !m3ColorExplicit(data.valueLabelColor) ? 'var(--md-sys-color-on-surface)' : cleanColor(data.valueLabelColor, '#44739e'),
                                    flex: `0 0 ${num(data.valueLabelWidth, 50)}px`,
                                    fontFamily: data.valueFontFamily || undefined,
                                    fontSize: sizeCss(data.valueFontSize, 16),
                                    textAlign: 'right',
                                }}
                            />
                        ) : null}
                    </div>
                </div>
                {this.lock.pad(opts, isM3, this.isDarkTheme())}
            </div>
        );
    }
}

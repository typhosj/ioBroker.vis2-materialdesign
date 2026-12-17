import React from 'react';

import type { RxWidgetInfo, VisRxWidgetProps } from '@iobroker/types-vis-2';

import { renderIcon, m3ColorExplicit } from './MaterialDesignButtons';
import { fill, withAutoFill } from './deviceFill';
import { WidgetLock, lockPinField, type LockData } from './widgetLock';
import type { PresetValues } from './previewRegistry';
import { applyPreset, isSetValue, withPresets, withSamples, type PreviewSample, type WidgetPreset } from './widgetPresets';
import { boolValue, isReadOnly, nextWidgetUid, squarePreview, RenderProps, VisWidget, createInfo, designStyle, designStyleClasses, iconField, inkOn, legacyInkMuted, m3Switch, parseActionValue, sizeCss, stateValue, stringValue } from './widgetUtils';

export interface ToggleControlData extends LockData {
    oid?: string;
    toggleType?: 'boolean' | 'value';
    valueOff?: string;
    valueOn?: string;
    stateIfNotTrueValue?: 'on' | 'off';
    vibrateOnMobilDevices?: number;
    clickSoundPlay?: boolean;
    clickSoundVolume?: number;
    labelFalse?: string;
    labelTrue?: string;
    labelPosition?: 'left' | 'right' | 'off';
    labelClickActive?: boolean;
    valueFontFamily?: string;
    valueFontSize?: number;
    labelColorFalse?: string;
    labelColorTrue?: string;
    colorCheckBox?: string;
    colorCheckBoxBorder?: string;
    colorCheckBoxHover?: string;
    md3SwitchIcon?: boolean;
    colorSwitchThumb?: string;
    colorSwitchTrack?: string;
    colorSwitchTrue?: string;
    colorSwitchHover?: string;
    colorSwitchHoverTrue?: string;
    lockIconTop?: number;
    lockIconLeft?: number;
    lockIconSize?: number;
    lockFilterGrayscale?: number;
}

type ControlKind = 'checkbox' | 'switch';

interface ControlDefinition {
    id: string;
    name: string;
    kind: ControlKind;
}

const baseFields = [
    { name: 'oid', label: 'oid', type: 'id' },
    { name: 'readOnly', label: 'readOnly', type: 'checkbox', noBinding: false },
    { name: 'toggleType', label: 'toggleType', type: 'select', options: ['boolean', 'value'], default: 'boolean' },
    { name: 'valueOff', label: 'valueOff', type: 'text' },
    { name: 'valueOn', label: 'valueOn', type: 'text' },
    { name: 'stateIfNotTrueValue', label: 'stateIfNotTrueValue', type: 'select', options: ['on', 'off'], default: 'on' },
    { name: 'vibrateOnMobilDevices', label: 'vibrateOnMobilDevices', type: 'number', default: 50 },
    { name: 'clickSoundPlay', label: 'clickSoundPlay', type: 'checkbox' },
    { name: 'clickSoundVolume', label: 'clickSoundVolume', type: 'slider', min: 0, max: 1, step: 0.1, default: 0.5 },
];

const labelFields = [
    { name: 'labelFalse', label: 'labelFalse', type: 'text' },
    { name: 'labelTrue', label: 'labelTrue', type: 'text' },
    { name: 'labelPosition', label: 'labelPosition', type: 'select', options: ['left', 'right', 'off'], default: 'right' },
    { name: 'labelClickActive', label: 'labelClickActive', type: 'checkbox', default: true },
    { name: 'valueFontFamily', label: 'valueFontFamily', type: 'fontname' },
    { name: 'valueFontSize', label: 'valueFontSize', type: 'number' },
];

const lockFields = [
    { name: 'lockEnabled', label: 'lockEnabled', type: 'checkbox' },
    { name: 'autoLockAfter', label: 'autoLockAfter', type: 'number', default: 10 },
    iconField('lockIcon', 'lockIcon', 'lock-outline'),
    { name: 'lockIconTop', label: 'lockIconTop', type: 'slider', min: 0, max: 100, step: 1, default: 5 },
    { name: 'lockIconLeft', label: 'lockIconLeft', type: 'slider', min: 0, max: 100, step: 1, default: 5 },
    { name: 'lockIconSize', label: 'lockIconSize', type: 'number' },
    { name: 'lockIconColor', label: 'lockIconColor', type: 'color' },
    { name: 'lockFilterGrayscale', label: 'lockFilterGrayscale', type: 'slider', min: 0, max: 100, step: 1, default: 30 },
    lockPinField,
];

// Issue #15: picking the datapoint fills what the object's own metadata already says.
const autoFillMap = {
    oid: [
        fill.boolText('labelTrue', true),
        fill.boolText('labelFalse', false),
        fill.toggleType('toggleType'),
        fill.toggleValue('valueOn', true),
        fill.toggleValue('valueOff', false),
        fill.readOnly('readOnly'),
    ],
};

function attrs(kind: ControlKind): RxWidgetInfo['visAttrs'] {
    const colorFields =
        kind === 'switch'
            ? [
                  // Hidden in legacy: the legacy MDC switch has no handle icon to show.
                  { name: 'md3SwitchIcon', label: 'md3SwitchIcon', type: 'checkbox', hidden: (data: Record<string, unknown>) => designStyle(data) !== 'material3' },
                  { name: 'colorSwitchThumb', label: 'colorSwitchThumb', type: 'color' },
                  { name: 'colorSwitchTrack', label: 'colorSwitchTrack', type: 'color' },
                  { name: 'colorSwitchTrue', label: 'colorSwitchTrue', type: 'color' },
                  { name: 'colorSwitchHover', label: 'colorSwitchHover', type: 'color' },
                  { name: 'colorSwitchHoverTrue', label: 'colorSwitchHoverTrue', type: 'color' },
                  { name: 'labelColorFalse', label: 'labelColorFalse', type: 'color' },
                  { name: 'labelColorTrue', label: 'labelColorTrue', type: 'color' },
              ]
            : [
                  { name: 'colorCheckBox', label: 'colorCheckBox', type: 'color' },
                  { name: 'colorCheckBoxBorder', label: 'colorCheckBoxBorder', type: 'color' },
                  { name: 'colorCheckBoxHover', label: 'colorCheckBoxHover', type: 'color' },
                  { name: 'labelColorFalse', label: 'labelColorFalse', type: 'color' },
                  { name: 'labelColorTrue', label: 'labelColorTrue', type: 'color' },
              ];

    return [
        { name: 'common', label: 'group_common', fields: baseFields },
        { name: 'label', label: 'group_label', fields: labelFields },
        { name: 'color', label: 'group_color', fields: colorFields },
        { name: 'lock', label: 'group_lock', fields: lockFields },
    ] as RxWidgetInfo['visAttrs'];
}

function asNumber(value: unknown, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function color(value: unknown, fallback: string): string {
    return typeof value === 'string' && value.trim() ? value : fallback;
}

function isSameValue(a: ioBroker.StateValue | undefined, b: unknown): boolean {
    if (a !== '' && b !== '' && !Number.isNaN(Number(a)) && !Number.isNaN(Number(b))) {
        return Number(a) === Number(b);
    }
    return a === b || a === parseActionValue(stringValue(b));
}

function isOn(value: ioBroker.StateValue | undefined, data: ToggleControlData): boolean {
    if ((data.toggleType || 'boolean') === 'boolean') {
        return value === true;
    }
    if (isSameValue(value, data.valueOn)) {
        return true;
    }
    if (data.stateIfNotTrueValue === 'on' && !isSameValue(value, data.valueOff)) {
        return true;
    }
    return false;
}

function writeValue(write: (oid: string, value: ioBroker.StateValue) => void, data: ToggleControlData, on: boolean): void {
    if ((data.toggleType || 'boolean') === 'boolean') {
        write(data.oid || '', on);
        return;
    }
    write(data.oid || '', parseActionValue(String(on ? data.valueOn : data.valueOff)));
}

function feedback(data: ToggleControlData): void {
    const vibrate = asNumber(data.vibrateOnMobilDevices, 50);
    if (vibrate > 0 && navigator.vibrate) {
        navigator.vibrate(vibrate);
    }
    if (data.clickSoundPlay) {
        const audio = new Audio('widgets/vis2-materialdesign/materialdesign-widgets-click-sound.mp3');
        audio.volume = Math.max(0, Math.min(1, asNumber(data.clickSoundVolume, 0.5)));
        void audio.play().catch(() => undefined);
    }
}

const labelPresets: readonly WidgetPreset[] = [
    { id: 'row', label: 'presetToggleRow', description: 'presetToggleRowDesc', values: { labelPosition: 'left' } },
    { id: 'controlOnly', label: 'presetToggleControlOnly', description: 'presetToggleControlOnlyDesc', values: { labelPosition: 'off' } },
    { id: 'largeText', label: 'presetToggleLargeText', description: 'presetToggleLargeTextDesc', values: { valueFontSize: 20 } },
];

export const checkboxPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetToggleStandard', description: 'presetToggleStandardDesc', values: { labelPosition: null, valueFontSize: null } },
    ...labelPresets,
];

// Its own list: only the switch has md3SwitchIcon, and a mixed selection must not write it into a checkbox.
export const switchPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetToggleStandard', description: 'presetToggleStandardDesc', values: { labelPosition: null, valueFontSize: null, md3SwitchIcon: null } },
    ...labelPresets,
    { id: 'withIcon', label: 'presetSwitchWithIcon', description: 'presetSwitchWithIconDesc', values: { md3SwitchIcon: true } },
];

export const toggleSample: PreviewSample = { data: { labelFalse: 'presetSampleButton' }, translated: ['labelFalse'], value: true };

function preview(def: ControlDefinition): string {
    return squarePreview(def.kind === 'switch' ? 'F0A1A' : 'F0135');
}

export function createToggleControlClass(def: ControlDefinition): typeof VisWidget {
    return class MaterialDesignToggleControl extends VisWidget {
        private readonly lock = new WidgetLock(this);
        private readonly uid = nextWidgetUid();

        constructor(props: VisRxWidgetProps) {
            super(props);
        }

        static getWidgetInfo(): RxWidgetInfo {
            return {
                ...withPresets(createInfo(def.id, def.name, withAutoFill(attrs(def.kind), autoFillMap), ['color', 'lock']), def.kind === 'switch' ? switchPresets : checkboxPresets, toggleSample, def.kind),
                visPrev: preview(def),
                visDefaultStyle: {
                    width: def.kind === 'switch' ? 80 : 76,
                    height: 50,
                },
            };
        }

        getWidgetInfo(): RxWidgetInfo {
            return MaterialDesignToggleControl.getWidgetInfo();
        }

        componentDidMount(): void {
            super.componentDidMount();
            this.lock.mount();
        }

        componentWillUnmount(): void {
            this.lock.dispose();
            super.componentWillUnmount?.();
        }

        renderWidgetBody(props: RenderProps): React.JSX.Element {
            super.renderWidgetBody(props);
            return this.renderBody(this.state.rxData);
        }

        renderPreview(values: PresetValues): React.JSX.Element {
            return this.renderBody(withSamples(applyPreset(this.state.rxData as ToggleControlData, values), toggleSample), true);
        }

        private renderBody(data: ToggleControlData, fallbackOn?: boolean): React.JSX.Element {
            const current = stateValue(this.state, data.oid || '');
            const on = fallbackOn !== undefined && !isSetValue(current) ? fallbackOn : isOn(current, data);
            const isM3 = designStyle(data as Record<string, unknown>) === 'material3';
            const m3 = (explicitValue: unknown, token: string): string => (m3ColorExplicit(explicitValue) ? String(explicitValue) : token);
            const locked = this.lock.isLocked(this.lock.options(data));
            const label = on ? data.labelTrue || data.labelFalse || '' : data.labelFalse || '';
            const labelPosition = data.labelPosition || 'right';
            const switchMargin = labelPosition === 'off' ? 0 : 10;
            const labelClick = boolValue(data.labelClickActive, true);
            const userCursor = typeof this.state.rxStyle?.cursor === 'string' ? this.state.rxStyle.cursor.trim() : '';
            const labelText = label.trim();
            const labelId = `mdw-toggle-label-${this.uid}`;
            const labelledBy = labelPosition !== 'off' && labelText ? labelId : undefined;
            const labelElement =
                labelPosition === 'off' ? null : (
                    <span
                        id={labelId}
                        // The click handler sits on the whole widget, so an inert label has to stop its own click.
                        onClick={labelClick ? undefined : event => event.stopPropagation()}
                        style={{
                            alignItems: 'center',
                            color: isM3 ? m3(on ? data.labelColorTrue : data.labelColorFalse, 'var(--md-sys-color-on-surface)') : color(on ? data.labelColorTrue : data.labelColorFalse, '#44739e'),
                            cursor: labelClick ? 'inherit' : userCursor || 'default',
                            display: 'inline-flex',
                            // VIS1 spreads label and control apart in a wide widget; `1 1 auto` replicates that.
                            flex: '1 1 auto',
                            fontFamily: data.valueFontFamily || undefined,
                            fontSize: data.valueFontSize ? sizeCss(data.valueFontSize, 16) : undefined,
                            minWidth: 0,
                            overflow: 'visible',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {label}
                    </span>
                );

            const toggle = (): void => {
                const request = this.lock.request(this.lock.options(data));
                if (request === 'blocked' || request === 'pin') {
                    return;
                }
                feedback(data);
                if (request === 'unlocked') {
                    return;
                }
                writeValue((oid, value) => this.writeState(oid, value), data, !on);
            };

            const controlFilter = locked ? `grayscale(${asNumber(data.lockFilterGrayscale, 0)}%)` : undefined;
            const control =
                def.kind === 'switch' ? (
                    isM3 ? (
                        // The geometry lives in m3Switch() because List renders the same control.
                        m3Switch({
                            disabled: isReadOnly(data),
                            filter: controlFilter,
                            icon: !!data.md3SwitchIcon,
                            input: null,
                            margin: switchMargin,
                            on,
                            rootProps: { 'aria-checked': undefined, role: undefined },
                            // The handle follows colorSwitchThumb in BOTH states — feeding it the track's on-color painted
                            // handle and track alike, so a switched-on control was a single filled oval.
                            thumbOff: m3ColorExplicit(data.colorSwitchThumb) ? String(data.colorSwitchThumb) : undefined,
                            thumbOn: m3ColorExplicit(data.colorSwitchThumb) ? String(data.colorSwitchThumb) : undefined,
                            trackOff: m3ColorExplicit(data.colorSwitchTrack) ? String(data.colorSwitchTrack) : undefined,
                            trackOn: m3ColorExplicit(data.colorSwitchTrue) ? String(data.colorSwitchTrue) : undefined,
                        })
                    ) : (
                        <div
                            className={`mdc-switch${on ? ' mdc-switch--checked' : ''}`}
                            style={{
                                filter: controlFilter,
                                marginLeft: switchMargin,
                                marginRight: switchMargin,
                                overflow: 'visible',
                                position: 'relative',
                                width: 32,
                                height: 20,
                                flex: '0 0 auto',
                                ['--materialdesign-color-switch-on' as string]: color(data.colorSwitchTrue, '#44739e'),
                                ['--materialdesign-color-switch-on-hover' as string]: color(data.colorSwitchHoverTrue, color(data.colorSwitchTrue, '#44739e')),
                                ['--materialdesign-color-switch-off' as string]: color(data.colorSwitchThumb, '#FFFFFF'),
                                ['--materialdesign-color-switch-track' as string]: color(data.colorSwitchTrack, '#000000'),
                                ['--materialdesign-color-switch-off-hover' as string]: color(data.colorSwitchHover, '#44739e'),
                            }}
                        >
                            <div
                                className="mdc-switch__track"
                                style={{
                                    background: on ? color(data.colorSwitchTrue, '#44739e') : color(data.colorSwitchTrack, '#000000'),
                                    borderRadius: 7,
                                    height: 14,
                                    left: 0,
                                    opacity: on ? 0.54 : 0.38,
                                    position: 'absolute',
                                    top: 3,
                                    width: 32,
                                }}
                            />
                            <div
                                className="mdc-switch__thumb-underlay mdc-ripple-upgraded mdc-ripple-upgraded--unbounded"
                                style={{
                                    height: 28,
                                    left: on ? 12 : -8,
                                    position: 'absolute',
                                    top: -4,
                                    // Neutralizes the ambient VIS1 `.mdc-switch--checked` translateX(20px); thumb travel is driven via
                                    // `left` so it works without the legacy stylesheet.
                                    transform: 'none',
                                    transition: 'left 120ms ease',
                                    width: 28,
                                }}
                            >
                                <div
                                    className="mdc-switch__thumb"
                                    style={{
                                        background: on ? color(data.colorSwitchTrue, '#44739e') : color(data.colorSwitchThumb, '#FFFFFF'),
                                        borderRadius: '50%',
                                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.4)',
                                        height: 20,
                                        left: 4,
                                        position: 'absolute',
                                        top: 4,
                                        width: 20,
                                    }}
                                >
                                </div>
                            </div>
                        </div>
                    )
                ) : (
                    <div
                        className={`mdc-checkbox mdc-checkbox--upgraded${on ? ' mdc-checkbox--selected' : ''} mdc-ripple-upgraded mdc-ripple-upgraded--unbounded`}
                        style={{
                            boxSizing: 'border-box',
                            filter: controlFilter,
                            flex: '0 0 auto',
                            height: 40,
                            // M3 renders a disabled control at 38% content opacity; legacy never dimmed read-only.
                            opacity: isM3 && isReadOnly(data) ? .38 : undefined,
                            padding: 0,
                            position: 'relative',
                            width: 40,
                            ['--materialdesign-color-checkbox' as string]: color(data.colorCheckBox, '#44739e'),
                            ['--materialdesign-color-checkbox-border' as string]: color(data.colorCheckBoxBorder, legacyInkMuted(this.isDarkTheme())),
                            ['--materialdesign-color-checkbox-hover' as string]: color(data.colorCheckBoxHover, '#44739e'),
                        }}
                    >
                        <div
                            className="mdc-checkbox__background"
                            style={{
                                background: isM3
                                    ? on
                                        ? m3(data.colorCheckBox, 'var(--md-sys-color-primary)')
                                        : 'transparent'
                                    : on
                                      ? color(data.colorCheckBox, '#44739e')
                                      : 'transparent',
                                border: `2px solid ${
                                    isM3
                                        ? on
                                            ? m3(data.colorCheckBox, 'var(--md-sys-color-primary)')
                                            : m3(data.colorCheckBoxBorder, 'var(--md-sys-color-on-surface-variant)')
                                        : on
                                          ? color(data.colorCheckBox, '#44739e')
                                          : color(data.colorCheckBoxBorder, legacyInkMuted(this.isDarkTheme()))
                                }`,
                                borderRadius: 2,
                                boxSizing: 'border-box',
                                height: 18,
                                left: 11,
                                position: 'absolute',
                                top: 11,
                                width: 18,
                            }}
                        >
                            <svg
                                className="mdc-checkbox__checkmark"
                                style={{ height: '100%', inset: 0, opacity: on ? 1 : 0, position: 'absolute', width: '100%' }}
                                viewBox="0 0 24 24"
                            >
                                <path className="mdc-checkbox__checkmark-path" d="M1.73,12.91 8.1,19.28 22.79,4.59" fill="none" stroke={inkOn(isM3 ? m3(data.colorCheckBox, 'var(--md-sys-color-primary)') : color(data.colorCheckBox, '#44739e')) ?? (isM3 ? 'var(--md-sys-color-on-primary)' : '#fff')} strokeWidth="3.12" />
                            </svg>
                            <div className="mdc-checkbox__mixedmark" />
                        </div>
                        <div className={`mdc-checkbox__ripple${isM3 ? ' mdw-state-layer' : ''}`} style={{ borderRadius: '50%', color: isM3 ? (on ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-on-surface)') : undefined, inset: 0, overflow: 'visible', position: 'absolute' }} />
                    </div>
                );

            return (
                <div
                    className={`materialdesign-widget mdc-form-field materialdesign-${def.kind}${labelPosition === 'left' ? ' mdc-form-field--align-end' : ''}${isM3 ? ` ${designStyleClasses(data as Record<string, unknown>, this.isDarkTheme())}` : ''}`}
                    ref={element => {
                        // VIS2 wraps every widget in an overflow-hidden element. Only lift the clipping — writing
                        // `max(clientWidth, scrollWidth)` back is a ratchet, because the unbounded MDC ripple always makes
                        // scrollWidth exceed clientWidth and the widget grows on every re-render.
                        if (element?.parentElement) {
                            const wrapper = element.parentElement;
                            window.requestAnimationFrame(() => {
                                wrapper.style.setProperty('overflow', 'visible', 'important');
                            });
                        }
                    }}
                    aria-checked={on}
                    aria-disabled={isReadOnly(data) ? true : undefined}
                    aria-label={labelledBy ? undefined : labelText || def.name}
                    aria-labelledby={labelledBy}
                    onClick={toggle}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            toggle();
                        }
                    }}
                    role={def.kind}
                    style={{
                        alignItems: 'center',
                        boxSizing: 'border-box',
                        // vis-2 puts the cursor from "CSS common" on its wrapper; an inline value here hides it.
                        cursor: userCursor || (isReadOnly(data) ? 'default' : 'pointer'),
                        display: 'flex',
                        flexDirection: labelPosition === 'left' ? 'row-reverse' : 'row',
                        height: '100%',
                        overflow: 'visible',
                        position: 'relative',
                        width: '100%',
                    }}
                    tabIndex={0}
                >
                    {control}
                    {labelElement}
                    {locked ? (
                        <span
                            data-lock-icon=""
                            style={{
                                left: `${asNumber(data.lockIconLeft, 5)}%`,
                                position: 'absolute',
                                top: `${asNumber(data.lockIconTop, 5)}%`,
                            }}
                        >
                            {renderIcon(
                                data.lockIcon || 'lock-outline',
                                color(data.lockIconColor, '#B22222'),
                                asNumber(data.lockIconSize, 0),
                                !!data.lockIconColor,
                            )}
                        </span>
                    ) : null}
                    {this.lock.pad(this.lock.options(data), isM3, this.isDarkTheme())}
                </div>
            );
        }
    };
}

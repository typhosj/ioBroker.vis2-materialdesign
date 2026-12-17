import React from 'react';

import type { RxWidgetInfo, VisRxWidgetProps } from '@iobroker/types-vis-2';
import { symbolName } from './IconFilePicker';
import { fill, withAutoFill, type FillMap } from './deviceFill';
import { WidgetLock, lockPinField, type LockData } from './widgetLock';
import type { PresetValues } from './previewRegistry';
import { applyPreset, withPresets, withSamples, type PreviewSample, type WidgetPreset } from './widgetPresets';

import { ariaLabelField, ariaName, accessibleText, isReadOnly, squarePreview, PressState, RenderProps, SliderWriter, VisWidget, createInfo, indexedFields, itemCount, designStyle, designStyleClasses, inkOn, iconField, numberValue, parseActionValue, safeWidgetUrl, setStateValue, sizeCss, stateValue, sanitizeHtml, stringValue, textValue, writeActionValue } from './widgetUtils';

type ButtonKind = 'navigation' | 'link' | 'state' | 'multiState' | 'addition' | 'toggle' | 'slider';
type ButtonLayout = 'default' | 'vertical' | 'icon';

interface ButtonData extends LockData {
    oid?: string;
    nav_view?: string;
    href?: string;
    openNewWindow?: boolean;
    value?: string;
    valueOff?: string;
    valueOn?: string;
    pushButton?: boolean;
    repeatOnHold?: boolean;
    repeatDelay?: number;
    repeatInterval?: number;
    countOids?: number;
    minmax?: string;
    buttontext?: string;
    ariaLabel?: string;
    labelTrue?: string;
    labelColorFalse?: string;
    labelColorTrue?: string;
    buttonStyle?: 'text' | 'raised' | 'unelevated' | 'outlined';
    toggleType?: 'boolean' | 'value';
    stateIfNotTrueValue?: 'on' | 'off';
    sliderOnly?: boolean;
    sendValueOnRelease?: boolean;
    sliderWidth?: number;
    sliderThikness?: number;
    showInFront?: boolean;
    showAlways?: boolean;
    foregroundColor?: string;
    backgroundColor?: string;
    colorize?: boolean;
    colorizeFactor?: number;
    angleOffset?: number;
    angleArc?: number;
    mdwButtonPrimaryColor?: string;
    mdwButtonSecondaryColor?: string;
    mdwButtonColorPress?: string;
    colorBgFalse?: string;
    colorBgTrue?: string;
    colorPress?: string;
    image?: string;
    imageTrue?: string;
    imageColor?: string;
    imageTrueColor?: string;
    iconPosition?: 'left' | 'right' | 'top' | 'bottom';
    iconHeight?: number;
    labelWidth?: number;
    alignment?: 'flex-start' | 'center' | 'flex-end';
    distanceBetweenTextAndImage?: number;
    textFontSize?: number;
    textFontFamily?: string;
    lockIconTop?: number;
    lockIconLeft?: number;
    lockIconSize?: number;
    lockIconBackground?: string;
    lockBackgroundSizeFactor?: number;
    lockFilterGrayscale?: number;
    clickSoundPlay?: boolean;
    clickSoundVolume?: number;
    vibrateOnMobilDevices?: number;
    [key: string]: unknown;
}

interface ButtonDefinition {
    id: string;
    name: string;
    kind: ButtonKind;
    layout: ButtonLayout;
    label: string;
    icon: string;
}

const iconGlyphs: Record<string, string> = {
    'checkbox-marked': 'F0132',
    link: 'F0337',
    navigation: 'F0390',
    pencil: 'F03EB',
    'pencil-box-multiple': 'F1144',
    plus: 'F0415',
};

const previewGlyph: Partial<Record<ButtonKind, string>> = {
    toggle: 'F0521', // toggle-switch
    slider: 'F1543', // tune-vertical-variant
};

const imageIconField = (name: string, defaultValue?: string): Record<string, unknown> =>
    iconField(name, name, defaultValue);

// Each is hidden in the other's style; buttonStyle's persisted values and indices are untouched.
const styleFields = [
    { name: 'buttonStyle', label: 'buttonStyle', type: 'select', options: ['text', 'raised', 'unelevated', 'outlined'], default: 'raised', hidden: (data: Record<string, unknown>) => designStyle(data) === 'material3' },
    { name: 'md3ButtonVariant', label: 'md3ButtonVariant', type: 'select', options: ['filled', 'tonal', 'elevated', 'outlined', 'text'], default: 'filled', hidden: (data: Record<string, unknown>) => designStyle(data) !== 'material3' },
];

// Default `standard` is the closest M3 shape to the legacy transparent icon button, so switching
// an existing icon button to M3 does not suddenly fill it.
const iconStyleFields = [
    { name: 'md3IconButtonVariant', label: 'md3IconButtonVariant', type: 'select', options: ['standard', 'filled', 'tonal', 'outlined'], default: 'standard', hidden: (data: Record<string, unknown>) => designStyle(data) !== 'material3' },
];

const feedbackFields = [
    { name: 'vibrateOnMobilDevices', label: 'vibrateOnMobilDevices', type: 'number' },
    { name: 'clickSoundPlay', label: 'clickSoundPlay', type: 'checkbox' },
    { name: 'clickSoundVolume', label: 'clickSoundVolume', type: 'slider', min: 0, max: 1, step: 0.05, default: 0.5 },
];

const actionFields = {
    navigation: [{ name: 'nav_view', label: 'nav_view', type: 'views' }],
    link: [
        { name: 'href', label: 'href', type: 'text' },
        { name: 'openNewWindow', label: 'openNewWindow', type: 'checkbox' },
    ],
    state: [
        { name: 'oid', label: 'oid', type: 'id' },
        { name: 'value', label: 'value', type: 'text' },
        { name: 'repeatOnHold', label: 'repeatOnHold', type: 'checkbox' },
        { name: 'repeatDelay', label: 'repeatDelay', type: 'number', default: 500 },
        { name: 'repeatInterval', label: 'repeatInterval', type: 'number', default: 200 },
    ],
    multiState: [
        { name: 'countOids', label: 'countOids', type: 'number', default: 1 },
    ],
    addition: [
        { name: 'oid', label: 'oid', type: 'id' },
        { name: 'value', label: 'value', type: 'number' },
        { name: 'minmax', label: 'minmax', type: 'text' },
        { name: 'repeatOnHold', label: 'repeatOnHold', type: 'checkbox' },
        { name: 'repeatDelay', label: 'repeatDelay', type: 'number', default: 500 },
        { name: 'repeatInterval', label: 'repeatInterval', type: 'number', default: 200 },
    ],
    toggle: [
        { name: 'oid', label: 'oid', type: 'id' },
        { name: 'readOnly', label: 'readOnly', type: 'checkbox', noBinding: false },
        { name: 'toggleType', label: 'toggleType', type: 'select', options: ['boolean', 'value'], default: 'boolean' },
        { name: 'pushButton', label: 'pushButton', type: 'checkbox' },
        { name: 'valueOff', label: 'valueOff', type: 'text' },
        { name: 'valueOn', label: 'valueOn', type: 'text' },
        { name: 'stateIfNotTrueValue', label: 'stateIfNotTrueValue', type: 'select', options: ['on', 'off'], default: 'on' },
    ],
    slider: [
        { name: 'oid', label: 'oid', type: 'id' },
        { name: 'readOnly', label: 'readOnly', type: 'checkbox', noBinding: false },
        { name: 'sliderOnly', label: 'sliderOnly', type: 'checkbox' },
        { name: 'sendValueOnRelease', label: 'sendValueOnRelease', type: 'checkbox' },
        { name: 'valueOff', label: 'valueOff', type: 'number' },
        { name: 'valueOn', label: 'valueOn', type: 'number' },
        // Same data key as the round slider's stroke width, but this one is the arc's diameter —
        // hence its own label. Renaming the key would drop the value from every saved widget.
        { name: 'sliderWidth', label: 'sliderDiameter', type: 'number', default: 48 },
        { name: 'sliderThikness', label: 'sliderThikness', type: 'number' },
        { name: 'showInFront', label: 'showInFront', type: 'checkbox' },
        { name: 'showAlways', label: 'showAlways', type: 'checkbox' },
        { name: 'foregroundColor', label: 'foregroundColor', type: 'color' },
        { name: 'backgroundColor', label: 'backgroundColor', type: 'color' },
        { name: 'colorize', label: 'colorize', type: 'checkbox' },
        { name: 'colorizeFactor', label: 'colorizeFactor', type: 'number', default: 0.5 },
        { name: 'angleOffset', label: 'angleOffset', type: 'number' },
        { name: 'angleArc', label: 'angleArc', type: 'number', default: 360 },
    ],
} satisfies Record<ButtonKind, Record<string, unknown>[]>;

// Issue #15: picking the datapoint fills what the object's own metadata already says. Only the
// kinds that carry an oid of their own; navigation and link have no object to read.
function autoFillMap(def: ButtonDefinition): FillMap {
    const text = [fill.name(def.layout === 'icon' ? 'ariaLabel' : 'buttontext')];
    const icon = fill.icon('image');
    if (def.kind === 'state') {
        return { oid: [...text, icon, fill.firstState('value')] };
    }
    if (def.kind === 'toggle') {
        return {
            oid: [
                ...text,
                icon,
                fill.toggleType('toggleType'),
                fill.toggleValue('valueOn', true),
                fill.toggleValue('valueOff', false),
                fill.readOnly('readOnly'),
            ],
        };
    }
    return {};
}

function attrs(def: ButtonDefinition): RxWidgetInfo['visAttrs'] {
    const isIcon = def.layout === 'icon';
    const isVertical = def.layout === 'vertical';
    const labelFields = isIcon
        ? []
        : [
              { name: 'buttontext', label: 'buttontext', type: 'html', default: def.label },
              { name: 'labelTrue', label: 'labelTrue', type: 'html' },
              { name: 'labelColorFalse', label: 'labelColorFalse', type: 'color' },
              { name: 'labelColorTrue', label: 'labelColorTrue', type: 'color' },
              { name: 'textFontFamily', label: 'textFontFamily', type: 'fontname' },
              { name: 'textFontSize', label: 'textFontSize', type: 'number' },
              isVertical
                  ? { name: 'alignment', label: 'alignment', type: 'select', options: ['flex-start', 'center', 'flex-end'], default: 'center' }
                  : { name: 'labelWidth', label: 'labelWidth', type: 'slider', min: 0, max: 100, step: 1 },
              isVertical ? { name: 'distanceBetweenTextAndImage', label: 'distanceBetweenTextAndImage', type: 'slider', min: 0, max: 100, step: 1 } : null,
          ].filter(Boolean);

    const multiStateGroups =
        def.kind === 'multiState'
            ? [
                  {
                      name: 'buttonOids',
                      label: 'group_buttonOids',
                      indexFrom: 0,
                      indexTo: 'countOids',
                      fields: indexedFields(
                          [
                              { name: 'oid', label: 'oid', type: 'id' },
                              { name: 'value', label: 'value', type: 'text' },
                              { name: 'delayInMs', label: 'delayInMs', type: 'number', default: 0 },
                          ],
                          data => itemCount(data.countOids),
                      ),
                  },
              ]
            : [];

    return [
        {
            name: 'common',
            fields: [...(isIcon ? iconStyleFields : styleFields), ...actionFields[def.kind], ...feedbackFields, ariaLabelField],
        },
        ...multiStateGroups,
        // An icon button has no label, so labelFields is empty — and an empty group is an empty
        // section in the editor that opens onto nothing.
        ...(labelFields.length ? [{ name: 'label', fields: labelFields }] : []),
        {
            name: 'color',
            fields: [
                { name: 'mdwButtonPrimaryColor', label: 'mdwButtonPrimaryColor', type: 'color' },
                { name: 'mdwButtonSecondaryColor', label: 'mdwButtonSecondaryColor', type: 'color' },
                { name: 'mdwButtonColorPress', label: 'mdwButtonColorPress', type: 'color' },
                { name: 'colorBgFalse', label: 'colorBgFalse', type: 'color' },
                { name: 'colorBgTrue', label: 'colorBgTrue', type: 'color' },
                { name: 'colorPress', label: 'colorPress', type: 'color' },
            ],
        },
        {
            name: 'icon',
            fields: [
                imageIconField('image', def.icon),
                { name: 'imageColor', label: 'imageColor', type: 'color' },
                imageIconField('imageTrue'),
                { name: 'imageTrueColor', label: 'imageTrueColor', type: 'color' },
                { name: 'iconPosition', label: 'iconPosition', type: 'select', options: isVertical ? ['top', 'bottom'] : ['left', 'right'], default: isVertical ? 'top' : 'left' },
                { name: 'iconHeight', label: 'iconHeight', type: 'slider', min: 0, max: 200, step: 1, default: isVertical ? 26 : undefined },
            ],
        },
        {
            name: 'lock',
            fields: [
                { name: 'lockEnabled', label: 'lockEnabled', type: 'checkbox' },
                { name: 'autoLockAfter', label: 'autoLockAfter', type: 'number', default: 10 },
                imageIconField('lockIcon'),
                { name: 'lockIconTop', label: 'lockIconTop', type: 'slider', min: 0, max: 100, step: 1, default: isIcon ? 45 : 5 },
                { name: 'lockIconLeft', label: 'lockIconLeft', type: 'slider', min: 0, max: 100, step: 1, default: isIcon ? 55 : 5 },
                { name: 'lockIconSize', label: 'lockIconSize', type: 'number' },
                { name: 'lockIconColor', label: 'lockIconColor', type: 'color' },
                { name: 'lockIconBackground', label: 'lockIconBackground', type: 'color' },
                { name: 'lockBackgroundSizeFactor', label: 'lockBackgroundSizeFactor', type: 'number', default: 1 },
                { name: 'lockFilterGrayscale', label: 'lockFilterGrayscale', type: 'slider', min: 0, max: 100, step: 1, default: 30 },
                lockPinField,
            ],
        },
    ] as RxWidgetInfo['visAttrs'];
}

// Drives M3 token precedence: an explicit saved color is emitted inline and wins; otherwise the
// widget omits it so the scoped M3 token applies.
export function m3ColorExplicit(value: unknown): boolean {
    return typeof value === 'string' && !!value && !value.startsWith('#mdwTheme:');
}

function color(value: unknown, fallback: string): string {
    // Legacy `#mdwTheme:` tokens are not resolvable here; treated as unset, otherwise the raw token
    // lands as an invalid CSS color.
    return typeof value === 'string' && value && !value.startsWith('#mdwTheme:') ? value : fallback;
}

// The shared coercion, not a local `Number()`: VIS2 stores a cleared number field as '' or null, and
// `Number('')` is a finite 0 that silently beats the declared default.
const numeric = numberValue;

function isImageSource(value: string): boolean {
    const normalized = value.toLowerCase();
    return (
        ['.gif', '.png', '.bmp', '.jpg', '.jpeg', '.tif', '.svg', 'http://', 'https://', ';base64,', 'data:image/'].some(extension =>
            normalized.includes(extension),
        )
    );
}

function isSvgSource(value: string): boolean {
    const normalized = value.toLowerCase();
    return normalized.includes('.svg') || normalized.includes('image/svg+xml');
}

export function renderIcon(image: string, colorValue: string, size: number, recolor = true): React.JSX.Element | null {
    if (!image) {
        return null;
    }
    const style: React.CSSProperties = {
        color: colorValue,
        fontSize: size || undefined,
        height: size || undefined,
        lineHeight: 1,
        width: size || undefined,
    };

    if (isImageSource(image)) {
        if (isSvgSource(image) && recolor) {
            return (
                <span
                    style={{
                        ...style,
                        backgroundColor: colorValue,
                        display: 'inline-block',
                        maskImage: `url("${image}")`,
                        maskPosition: 'center',
                        maskRepeat: 'no-repeat',
                        maskSize: 'contain',
                        WebkitMaskImage: `url("${image}")`,
                        WebkitMaskPosition: 'center',
                        WebkitMaskRepeat: 'no-repeat',
                        WebkitMaskSize: 'contain',
                    }}
                />
            );
        }
        return (
            <img
                alt=""
                src={image}
                style={{
                    ...style,
                    objectFit: 'contain',
                }}
            />
        );
    }

    const symbol = symbolName(image);
    if (symbol) {
        return <span className="mdw-symbol" style={style}>{symbol}</span>;
    }
    return <span className={`mdi ${image.startsWith('mdi-') ? image : `mdi-${image}`}`} style={style} />;
}

// Their "on" means "selected", so Material 3 paints it with the selected colors. A state button is
// usually an action ("Stop all") whose state is mostly off; the unselected look would grey it out.
const SELECTABLE_KINDS: ReadonlySet<ButtonKind> = new Set(['toggle', 'multiState', 'navigation']);

function isOn(current: ioBroker.StateValue | undefined, data: ButtonData): boolean {
    if (data.toggleType === 'value') {
        const onValue = parseActionValue(String(data.valueOn ?? true));
        const offValue = parseActionValue(String(data.valueOff ?? false));
        const currentNumber = Number(current);
        const onNumber = Number(onValue);
        const offNumber = Number(offValue);
        const isKnownOn = Number.isFinite(currentNumber) && Number.isFinite(onNumber) ? currentNumber === onNumber : current === onValue;
        const isKnownOff = Number.isFinite(currentNumber) && Number.isFinite(offNumber) ? currentNumber === offNumber : current === offValue;
        return isKnownOn || (!isKnownOff && data.stateIfNotTrueValue === 'on');
    }
    return current === true || current === 'true' || current === 1 || current === '1';
}

function isActive(def: ButtonDefinition, current: ioBroker.StateValue | undefined, data: ButtonData, activeView: string | undefined, read: (oid: string) => ioBroker.StateValue | undefined): boolean {
    // A navigation button has no object to read, so its only true state is "my target view is the
    // one on screen" - without this every true/active option of the navigation variants was dead.
    if (def.kind === 'navigation') {
        return !!data.nav_view && data.nav_view === activeView;
    }
    if (def.kind === 'state') {
        return current === parseActionValue(String(data.value ?? ''));
    }
    if (def.kind === 'multiState') {
        // It has no `oid` of its own; it is active while every row's data point holds the row's value.
        const rows = Array.from({ length: itemCount(data.countOids) }, (_, index) => ({ oid: stringValue(indexedValue(data, 'oid', index)), value: parseActionValue(stringValue(indexedValue(data, 'value', index))) })).filter(row => row.oid);
        return rows.length > 0 && rows.every(row => read(row.oid) === row.value);
    }
    return isOn(current, data);
}

// `min;max` bounds both ends. A single bound is the one the step runs into - a step up stops at a
// maximum, a step down at a minimum - because reading it as a minimum turned every "max 50" into a
// press that jumped the state UP to 50 and then counted on without a limit.
function clampByMinMax(value: number, minmax: unknown, step: number): number {
    if (typeof minmax !== 'string' || !minmax.trim()) {
        return value;
    }
    // An empty half is an open end, not `Number('') === 0`, which would clamp "50;" to zero.
    const bounds = minmax.split(';').map(part => (part.trim() ? Number(part.trim()) : NaN));
    const [min, max] = bounds.length > 1 ? bounds : step < 0 ? [bounds[0], NaN] : [NaN, bounds[0]];
    if (Number.isFinite(min) && value < min) {
        return min;
    }
    if (Number.isFinite(max) && value > max) {
        return max;
    }
    return value;
}

function indexedValue(data: ButtonData, name: string, index: number): unknown {
    const direct = data[`${name}${index}`];
    if (direct !== undefined) {
        return direct;
    }
    const value = data[name];
    if (Array.isArray(value)) {
        return value[index];
    }
    if (value && typeof value === 'object') {
        return (value as Record<string, unknown>)[String(index)];
    }
    return undefined;
}

function writeMultiState(props: VisRxWidgetProps, data: ButtonData, schedule: (callback: () => void, delay: number) => void): void {
    const count = itemCount(data.countOids);
    for (let index = 0; index < count; index++) {
        const oid = stringValue(indexedValue(data, 'oid', index));
        const value = stringValue(indexedValue(data, 'value', index));
        const delay = Math.min(2_147_483_647, Math.max(0, numeric(indexedValue(data, 'delayInMs', index), 0)));
        if (!oid) {
            continue;
        }
        if (delay) {
            schedule(() => writeActionValue(props, oid, value), delay);
        } else {
            writeActionValue(props, oid, value);
        }
    }
}

export function nextAddition(data: Pick<ButtonData, 'value' | 'minmax'>, current: unknown): number {
    const step = numeric(data.value, 0);
    return clampByMinMax(numeric(current, 0) + step, data.minmax, step);
}

export function repeatTiming(data: Pick<ButtonData, 'repeatDelay' | 'repeatInterval'>): { delay: number; interval: number } {
    return { delay: Math.min(10_000, Math.max(0, numeric(data.repeatDelay, 500))), interval: Math.min(10_000, Math.max(50, numeric(data.repeatInterval, 200))) };
}

function feedback(data: ButtonData): void {
    const vibrate = numeric(data.vibrateOnMobilDevices, 0);
    if (vibrate > 0 && navigator.vibrate) {
        navigator.vibrate(vibrate);
    }
    if (data.clickSoundPlay) {
        const audio = new Audio('widgets/vis2-materialdesign/materialdesign-widgets-click-sound.mp3');
        audio.volume = Math.max(0, Math.min(1, numeric(data.clickSoundVolume, 0.5)));
        void audio.play().catch(() => undefined);
    }
}

function widgetLabel(def: ButtonDefinition): string {
    return def.name;
}

function preview(def: ButtonDefinition): string {
    return squarePreview(previewGlyph[def.kind] ?? iconGlyphs[def.icon] ?? iconGlyphs.plus);
}

function execute(def: ButtonDefinition, props: VisRxWidgetProps, data: ButtonData, current: ioBroker.StateValue | undefined, schedule: (callback: () => void, delay: number) => void): void {
    if (def.kind === 'navigation' && data.nav_view) {
        props.context.changeView(data.nav_view);
    } else if (def.kind === 'link' && data.href) {
        const href = safeWidgetUrl(data.href);
        if (!href) return;
        if (data.openNewWindow) {
            window.open(href, '_blank', 'noopener,noreferrer');
        } else {
            window.location.href = href;
        }
    } else if (def.kind === 'state') {
        writeActionValue(props, data.oid || '', String(data.value ?? ''));
    } else if (def.kind === 'multiState') {
        writeMultiState(props, data, schedule);
    } else if (def.kind === 'addition') {
        setStateValue(props, data.oid || '', nextAddition(data, current));
    } else if ((def.kind === 'toggle' || def.kind === 'slider') && !isReadOnly(data)) {
        const onValue = def.kind === 'slider' ? numeric(data.valueOn, 100) : data.toggleType === 'value' ? parseActionValue(String(data.valueOn ?? true)) : true;
        const offValue = def.kind === 'slider' ? numeric(data.valueOff, 0) : data.toggleType === 'value' ? parseActionValue(String(data.valueOff ?? false)) : false;
        setStateValue(props, data.oid || '', isOn(current, data) ? offValue : onValue);
        if (data.pushButton) {
            schedule(() => setStateValue(props, data.oid || '', offValue), 250);
        }
    }
}

// No sample icon: an emptied image field is a deliberate text-only button, and a missing key
// already shows the variant's default icon.
export const buttonSample: PreviewSample = { data: { buttontext: 'presetSampleButton' }, translated: ['buttontext'] };

// Each style preset sets both style fields: each is hidden in the other style, and setting both keeps
// the look when the user switches the style later.
const stylePresets: readonly WidgetPreset[] = [
    { id: 'tonal', label: 'presetButtonTonal', description: 'presetButtonTonalDesc', values: { buttonStyle: 'unelevated', md3ButtonVariant: 'tonal' } },
    { id: 'outlined', label: 'presetButtonOutlined', description: 'presetButtonOutlinedDesc', values: { buttonStyle: 'outlined', md3ButtonVariant: 'outlined' } },
    { id: 'text', label: 'presetButtonText', description: 'presetButtonTextDesc', values: { buttonStyle: 'text', md3ButtonVariant: 'text' } },
];

const standardButton: WidgetPreset = { id: 'standard', label: 'presetButtonStandard', description: 'presetButtonStandardDesc', values: { buttonStyle: null, md3ButtonVariant: null, iconHeight: null, textFontSize: null } };

export const buttonPresets: readonly WidgetPreset[] = [
    standardButton,
    ...stylePresets,
    { id: 'large', label: 'presetButtonLarge', description: 'presetButtonLargeDesc', values: { iconHeight: 24, textFontSize: 16 } },
];

export const buttonVerticalPresets: readonly WidgetPreset[] = [
    standardButton,
    ...stylePresets,
    { id: 'large', label: 'presetButtonVerticalLarge', description: 'presetButtonVerticalLargeDesc', values: { iconHeight: 36, textFontSize: 16 } },
];

// The icon layout has no Classic style field, so the variant presets change the look in Material 3 only.
export const iconButtonPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetIconButtonStandard', description: 'presetIconButtonStandardDesc', values: { md3IconButtonVariant: null, iconHeight: null } },
    { id: 'filled', label: 'presetIconButtonFilled', description: 'presetIconButtonFilledDesc', values: { md3IconButtonVariant: 'filled' } },
    { id: 'tonal', label: 'presetIconButtonTonal', description: 'presetIconButtonTonalDesc', values: { md3IconButtonVariant: 'tonal' } },
    { id: 'outlined', label: 'presetIconButtonOutlined', description: 'presetIconButtonOutlinedDesc', values: { md3IconButtonVariant: 'outlined' } },
    { id: 'large', label: 'presetIconButtonLarge', description: 'presetIconButtonLargeDesc', values: { iconHeight: 32 } },
];

// No diameter: the widget is resize-locked to 48 px and vis-2 clips a larger ring.
export const iconButtonSliderPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetIconButtonSliderStandard', description: 'presetIconButtonSliderStandardDesc', values: { showAlways: null, angleArc: null, angleOffset: null, sliderThikness: null, colorize: null } },
    { id: 'ring', label: 'presetIconButtonSliderRing', description: 'presetIconButtonSliderRingDesc', values: { showAlways: true } },
    { id: 'gauge', label: 'presetIconButtonSliderGauge', description: 'presetIconButtonSliderGaugeDesc', values: { showAlways: true, angleArc: 270, angleOffset: 225 } },
    { id: 'bold', label: 'presetIconButtonSliderBold', description: 'presetIconButtonSliderBoldDesc', values: { showAlways: true, sliderThikness: 6 } },
    { id: 'dimming', label: 'presetIconButtonSliderDimming', description: 'presetIconButtonSliderDimmingDesc', values: { colorize: true } },
];

// An icon button always shows an icon (an emptied field falls back to the variant's) and no text.
export const iconButtonSample: PreviewSample = { data: {} };
// `value` is the share of the slider's own range shown while the widget has no value.
export const iconButtonSliderSample: PreviewSample = { data: {}, value: 0.6 };

function presetList(def: ButtonDefinition): [readonly WidgetPreset[], PreviewSample, string] {
    if (def.layout === 'icon') {
        return def.kind === 'slider' ? [iconButtonSliderPresets, iconButtonSliderSample, 'iconButtonSlider'] : [iconButtonPresets, iconButtonSample, 'iconButton'];
    }
    return def.layout === 'vertical' ? [buttonVerticalPresets, buttonSample, 'buttonVertical'] : [buttonPresets, buttonSample, 'button'];
}

export function createButtonClass(def: ButtonDefinition): typeof VisWidget {
    return class MaterialDesignButtonVariant extends VisWidget {
        private readonly lock = new WidgetLock(this);
        private readonly actionTimers = new Set<number>();
        private lastTouchAt = 0;
        private lastSliderAt = 0;
        private readonly sliderWriter = new SliderWriter(undefined, this.writeBlocked);
        private sliderPending: number | undefined;
        private pressed = false;
        private repeatTimer = 0;
        private repeated = false;

        constructor(props: VisRxWidgetProps) {
            super(props);
        }

        static getWidgetInfo(): RxWidgetInfo {
            const info = createInfo(def.id, def.name, withAutoFill(attrs(def), autoFillMap(def)), ['color', 'lock']);
            return {
                ...withPresets(info, ...presetList(def)),
                visWidgetLabel: widgetLabel(def),
                visPrev: preview(def),
                visDefaultStyle: {
                    width: def.layout === 'icon' ? 48 : 100,
                    height: def.layout === 'vertical' ? 60 : def.layout === 'icon' ? 48 : 30,
                },
                visResizeLocked: def.layout === 'icon',
            };
        }

        getWidgetInfo(): RxWidgetInfo {
            return MaterialDesignButtonVariant.getWidgetInfo();
        }

        componentDidMount(): void {
            super.componentDidMount();
            this.lock.mount();
        }

        componentWillUnmount(): void {
            this.lock.dispose();
            this.actionTimers.forEach(timer => window.clearTimeout(timer));
            this.actionTimers.clear();
            this.stopRepeat();
            this.takePress();
            this.sliderWriter.cancel();
            super.componentWillUnmount?.();
        }

        private readonly schedule = (callback: () => void, delay: number): void => {
            let timer = 0;
            timer = window.setTimeout(() => {
                this.actionTimers.delete(timer);
                callback();
            }, delay);
            this.actionTimers.add(timer);
        };

        isLocked(data: ButtonData): boolean {
            return this.lock.isLocked(this.lock.options(data));
        }

        activate(data: ButtonData, current: ioBroker.StateValue | undefined): void {
            const request = this.lock.request(this.lock.options(data));
            if (request === 'blocked' || request === 'pin') {
                return;
            }
            feedback(data);
            if (request === 'unlocked') {
                return;
            }
            if (def.kind === 'slider' && data.sliderOnly) {
                return;
            }
            execute(def, this.props, data, current, this.schedule);
        }

        // A release only acts on a press this button itself saw. The browser delivers orphan
        // releases - mouse-up or key-up landing on a widget that appears under the pointer or takes
        // focus while the view loads, mouse-leave after a plain hover - and without this gate every
        // one of them wrote the state on view load.
        press(data: ButtonData): void {
            if (this.pressed) {
                return;
            }
            this.pressed = true;
            this.watchPress(data);
            this.pushDown(data);
            this.startRepeat(data);
        }

        // The release of a press can land elsewhere: a key-up after Tab moved the focus, a mouse-up
        // after the window lost the focus. Without it a held repeat wrote on without end, and a push
        // toggle stayed on.
        private unwatchPress: (() => void) | undefined;

        private watchPress(data: ButtonData): void {
            const interrupt = (): void => this.interruptPress(data);
            const onVisibility = (): void => {
                if (document.visibilityState === 'hidden') interrupt();
            };
            window.addEventListener('blur', interrupt);
            document.addEventListener('visibilitychange', onVisibility);
            this.unwatchPress?.();
            this.unwatchPress = () => {
                window.removeEventListener('blur', interrupt);
                document.removeEventListener('visibilitychange', onVisibility);
            };
        }

        interruptPress(data: ButtonData): void {
            if (!this.pressed) return;
            this.cancelPress(data);
            this.setState({ active: false });
        }

        release(data: ButtonData, current: ioBroker.StateValue | undefined): void {
            const repeated = this.stopRepeat();
            if (!this.takePress() || repeated) {
                return;
            }
            if (data.pushButton) {
                this.pushUp(data);
            } else {
                this.activate(data, current);
            }
        }

        cancelPress(data: ButtonData): void {
            this.stopRepeat();
            if (this.takePress() && data.pushButton) {
                this.pushUp(data);
            }
        }

        // An addition counts on from its own last write: the state echo arrives later than the next repeat.
        private startRepeat(data: ButtonData): void {
            if (!data.repeatOnHold || (def.kind !== 'state' && def.kind !== 'addition') || this.props.editMode || this.isLocked(data)) {
                return;
            }
            const { delay, interval } = repeatTiming(data);
            let current = stateValue(this.state, data.oid || '');
            const tick = (): void => {
                this.repeated = true;
                feedback(data);
                execute(def, this.props, data, current, this.schedule);
                if (def.kind === 'addition') {
                    current = nextAddition(data, current);
                }
                this.repeatTimer = window.setTimeout(tick, interval);
            };
            this.repeatTimer = window.setTimeout(tick, delay);
        }

        private stopRepeat(): boolean {
            window.clearTimeout(this.repeatTimer);
            this.repeatTimer = 0;
            const repeated = this.repeated;
            this.repeated = false;
            return repeated;
        }

        private takePress(): boolean {
            const pressed = this.pressed;
            this.pressed = false;
            this.unwatchPress?.();
            this.unwatchPress = undefined;
            return pressed;
        }

        pushDown(data: ButtonData): void {
            if (def.kind !== 'toggle' || isReadOnly(data) || !data.pushButton) {
                return;
            }
            const request = this.lock.request(this.lock.options(data));
            if (request !== 'open') {
                // The press that unlocks or asks for the PIN wrote nothing, so its release must not write the off value.
                this.takePress();
                if (request === 'unlocked') {
                    feedback(data);
                }
                return;
            }
            feedback(data);
            const onValue = data.toggleType === 'value' ? parseActionValue(String(data.valueOn ?? true)) : true;
            setStateValue(this.props, data.oid || '', onValue);
        }

        pushUp(data: ButtonData): void {
            if (this.isLocked(data) || def.kind !== 'toggle' || isReadOnly(data) || !data.pushButton) {
                return;
            }
            const offValue = data.toggleType === 'value' ? parseActionValue(String(data.valueOff ?? false)) : false;
            setStateValue(this.props, data.oid || '', offValue);
        }

        setSliderFromPointer(event: React.PointerEvent<SVGSVGElement>, data: ButtonData): void {
            if (isReadOnly(data) || this.isLocked(data)) {
                return;
            }
            // Mark slider interaction so the button's mouse-up does not clobber the dragged value.
            this.lastSliderAt = Date.now();
            const rect = event.currentTarget.getBoundingClientRect();
            const x = event.clientX - rect.left - rect.width / 2;
            const y = event.clientY - rect.top - rect.height / 2;
            const min = numeric(data.valueOff, 0);
            const max = numeric(data.valueOn, 100);
            const arc = Math.max(1, Math.min(360, numeric(data.angleArc, 360)));
            const offset = numeric(data.angleOffset, 0);
            const angle = (Math.atan2(y, x) * 180) / Math.PI + 90 - offset;
            const normalized = ((angle % 360) + 360) % 360;
            const ratio = Math.max(0, Math.min(1, normalized / arc));
            const next = Math.round(min + (max - min) * ratio);
            this.sliderPending = next;
            if (!data.sendValueOnRelease) {
                this.sliderWriter.write(this.props, data.oid || '', next);
            }
        }

        releaseSlider(data: ButtonData): void {
            if (data.sendValueOnRelease) {
                if (this.sliderPending !== undefined) {
                    setStateValue(this.props, data.oid || '', this.sliderPending);
                }
                return;
            }
            this.sliderWriter.flush(this.props);
        }

        renderWidgetBody(props: RenderProps): React.JSX.Element {
            super.renderWidgetBody(props);
            return this.renderBody(this.state.rxData as unknown as ButtonData);
        }

        renderPreview(values: PresetValues): React.JSX.Element {
            const [, sample] = presetList(def);
            const data = withSamples(applyPreset(this.state.rxData as unknown as ButtonData, values), sample);
            const min = numeric(data.valueOff, 0);
            const fallback = typeof sample.value === 'number' ? min + (numeric(data.valueOn, 100) - min) * sample.value : undefined;
            return this.renderBody(data, fallback);
        }

        /** `fallback` stands in for the state value while the widget has none (preview only). */
        private renderBody(data: ButtonData, fallback?: ioBroker.StateValue): React.JSX.Element {
            const pressState = this.state as PressState;
            const current = stateValue(this.state, data.oid || '') ?? fallback;
            const on = isActive(def, current, data, this.props.context?.activeView, oid => stateValue(this.state, oid));
            const locked = this.isLocked(data);
            const primary = color(on ? data.colorBgTrue : data.mdwButtonPrimaryColor || data.colorBgFalse, def.layout === 'icon' ? 'transparent' : '#44739e');
            // `outlined` and `text` drop the container, where a white label is invisible on the page
            // background; they fall back to the theme color. An explicit saved color still wins.
            const flatLegacy = data.buttonStyle === 'outlined' || data.buttonStyle === 'text';
            const pressed = color(data.mdwButtonColorPress || data.colorPress, '#1565c0');
            // Classic paints the press color while pressed or hovered; Material 3 keeps the fill and lays a state layer over it.
            const painted = designStyle(data) !== 'material3' && !(def.layout === 'icon' && def.kind === 'slider') && (pressState.active || pressState.hovered) ? pressed : primary;
            const fillInk = inkOn(painted);
            const secondary = color(on ? data.imageTrueColor || data.mdwButtonSecondaryColor : data.mdwButtonSecondaryColor || data.imageColor, flatLegacy ? '#44739e' : def.layout === 'icon' ? fillInk ?? '#44739e' : fillInk ?? '#fff');
            const labelColor = color(on ? data.labelColorTrue : data.labelColorFalse, secondary);
            const isVertical = def.layout === 'vertical';
            const isIcon = def.layout === 'icon';
            const isSliderIcon = isIcon && def.kind === 'slider';
            const flatButton = data.buttonStyle === 'text' || data.buttonStyle === 'outlined';
            const background = !isSliderIcon && (pressState.active || pressState.hovered) ? pressed : primary;
            // Only a missing key means "never set": the editor fills the default icon on insert, so an
            // emptied field is a deliberate text-only button. An icon button has nothing else to show.
            const offImage = data.image === undefined ? def.icon : textValue(data.image).trim() || (isIcon ? def.icon : '');
            const onImage = on ? textValue(data.imageTrue).trim() : '';
            const image = onImage || offImage;
            const imageColorSet = !!(onImage ? data.imageTrueColor : data.imageColor);
            const label = (on && data.labelTrue ? data.labelTrue : data.buttontext) || def.label;
            const iconFirst = isVertical ? data.iconPosition !== 'bottom' : data.iconPosition !== 'right';
            const iconSize = numeric(data.iconHeight, isVertical || isIcon ? 26 : 18);
            const lockSize = numeric(data.lockIconSize, isIcon ? 16 : 18);
            const lockElementSize = lockSize * Math.max(1, numeric(data.lockBackgroundSizeFactor, 1));
            const direction = isVertical ? 'column' : 'row';
            const gap = numeric(data.distanceBetweenTextAndImage, isVertical ? 2 : 4);
            const sliderMin = numeric(data.valueOff, 0);
            const sliderMax = numeric(data.valueOn, 100);
            const sliderValue = Math.min(sliderMax, Math.max(sliderMin, numeric(current, sliderMin)));
            const sliderVisible = def.kind === 'slider' && (data.showAlways || pressState.hovered || pressState.active);
            // Unset means token; an explicit saved color still wins, same rule as the button container.
            const isM3 = designStyle(data) === 'material3';
            const sliderColor = isM3 && !m3ColorExplicit(data.foregroundColor) ? 'var(--md-sys-color-primary)' : color(data.foregroundColor, '#44739e');
            const sliderTrackColor = isM3 && !m3ColorExplicit(data.backgroundColor) ? 'var(--md-sys-color-secondary-container)' : color(data.backgroundColor, '#eeeeee');
            const sliderRatio = sliderMax === sliderMin ? 0 : Math.max(0, Math.min(1, (sliderValue - sliderMin) / (sliderMax - sliderMin)));
            // Trap: the fallback 54 is not the insert default 48 on purpose; widgets saved without a
            // diameter (vis-1 imports, cleared field) have always drawn 54 and must keep their look.
            const sliderSize = Math.max(32, Math.min(160, Math.max(48, numeric(data.sliderWidth, 54))));
            const sliderStroke = Math.max(2, numeric(data.sliderThikness, 4));
            const sliderRadius = 22;
            const sliderCircumference = 2 * Math.PI * sliderRadius;
            const sliderArc = Math.max(1, Math.min(360, numeric(data.angleArc, 360)));
            const sliderArcLength = sliderCircumference * (sliderArc / 360);
            const sliderDash = `${sliderArcLength * sliderRatio} ${sliderCircumference}`;
            const sliderTrackDash = `${sliderArcLength} ${sliderCircumference}`;
            const sliderRotation = numeric(data.angleOffset, 0) - 90;
            const m3Standard = isM3 && !isIcon;
            // `raised` is the only legacy style carrying an elevation - the shadow is the whole
            // difference to `unelevated`, which is the same filled container without one.
            const raisedLegacy = !isM3 && !isIcon && (data.buttonStyle ?? 'raised') === 'raised';
            const m3Variant = stringValue(data.md3ButtonVariant) || 'filled';
            const m3IconVariant = stringValue(data.md3IconButtonVariant) || 'standard';
            const m3Outlined = isM3 && (isIcon ? m3IconVariant === 'outlined' : m3Variant === 'outlined');
            const bgExplicit = on ? m3ColorExplicit(data.colorBgTrue) : m3ColorExplicit(data.mdwButtonPrimaryColor) || m3ColorExplicit(data.colorBgFalse);
            const fgExplicit = on ? m3ColorExplicit(data.imageTrueColor) || m3ColorExplicit(data.mdwButtonSecondaryColor) : m3ColorExplicit(data.mdwButtonSecondaryColor) || m3ColorExplicit(data.imageColor);
            const labelExplicit = m3ColorExplicit(on ? data.labelColorTrue : data.labelColorFalse);
            const iconColor = isM3 && !fgExplicit ? 'currentColor' : secondary;
            // `colorize`: the icon fades with the slider value. Opacity works for every icon and image
            // in both themes; a brightness filter only darkens and vanished on a dark (M3 light) icon.
            // The 20 % floor keeps a factor of 1 from emptying the button at the minimum.
            const colorizeFactor = Math.max(0, Math.min(1, numeric(data.colorizeFactor, 0.5)));
            const icon = data.colorize && def.kind === 'slider'
                ? <span style={{ display: 'inline-flex', opacity: Math.max(0.2, 1 - colorizeFactor + colorizeFactor * sliderRatio) }}>{renderIcon(image, iconColor, iconSize, imageColorSet)}</span>
                : renderIcon(image, iconColor, iconSize, imageColorSet);
            // Same condition as the label span below: only visible text names the button (WCAG 2.5.3).
            // Known limit: a label made only of markup (an <img> with alt) counts as no text, so the button is named by ariaLabel or "Button" and the image alt is not used.
            const buttonName = !isIcon && accessibleText(label, '') ? undefined : ariaName(data.ariaLabel, 'ariaButton');
            const content = (
                <>
                    {icon}
                    {!isIcon ? (
                        <span
                            style={{
                                color: m3Standard && !labelExplicit && !fgExplicit ? undefined : labelColor,
                                fontFamily: data.textFontFamily || undefined,
                                fontSize: data.textFontSize ? sizeCss(data.textFontSize, 14) : undefined,
                                width: !isVertical && numeric(data.labelWidth, 0) > 0 ? `${numeric(data.labelWidth)}%` : undefined,
                            }}
                            dangerouslySetInnerHTML={{ __html: sanitizeHtml(label) }}
                        />
                    ) : null}
                </>
            );

            // VIS2 clips every widget (`.vis-widget` is `overflow: hidden`) and the button fills its box
            // edge to edge, so the elevated variant's drop shadow was cut off on all four sides. It is
            // the only variant carrying one, so it is the only one that gives up the 4 px.
            return (
                <div className={isM3 ? `materialdesign-widget ${designStyleClasses(data, this.isDarkTheme())}` : undefined} style={{ boxSizing: 'border-box', width: '100%', height: '100%', padding: (m3Standard && m3Variant === 'elevated') || raisedLegacy ? 4 : 0 }}>
                    <button
                        type="button"
                        aria-pressed={on}
                        aria-label={buttonName}
                        // A read-only button writes nothing, so `aria-disabled` is the honest state and makes the M3
                        // disabled rule apply. Legacy has no rule for it.
                        aria-disabled={isReadOnly(data) ? true : undefined}
                        className={isM3 ? `${isIcon ? `mdw-md3-icon-button mdw-md3-icon-button--${m3IconVariant}` : `mdw-md3-button mdw-md3-button--${m3Variant}`} mdw-state-layer${SELECTABLE_KINDS.has(def.kind) ? ' mdw-md3-selectable' : ''}` : undefined}
                        style={{
                            width: '100%',
                            height: '100%',
                            border: isM3 ? (m3Outlined && fgExplicit ? `1px solid ${secondary}` : undefined) : data.buttonStyle === 'outlined' && !isIcon ? `1px solid ${primary}` : 0,
                            borderRadius: isIcon ? '50%' : isM3 ? undefined : 4,
                            background: isM3 ? (bgExplicit ? primary : undefined) : flatButton ? 'transparent' : background,
                            boxShadow: raisedLegacy ? (pressState.active ? '0 5px 5px -3px rgba(0,0,0,.2), 0 8px 10px 1px rgba(0,0,0,.14), 0 3px 14px 2px rgba(0,0,0,.12)' : '0 3px 1px -2px rgba(0,0,0,.2), 0 2px 2px 0 rgba(0,0,0,.14), 0 1px 5px 0 rgba(0,0,0,.12)') : undefined,
                            // Without a fill the primary color has to move to border and label — the on-primary
                            // color (white by default) would be invisible on the view background.
                            color: isM3 ? (fgExplicit ? secondary : bgExplicit ? fillInk : undefined) : flatButton && !isIcon ? primary : secondary,
                            cursor: isReadOnly(data) ? 'default' : 'pointer',
                            padding: isIcon ? 0 : '0 8px',
                            display: 'flex',
                            flexDirection: direction,
                            alignItems: isVertical ? data.alignment || 'center' : 'center',
                            justifyContent: 'center',
                            gap,
                            transform: isM3 ? undefined : pressState.active ? 'translateY(1px)' : 'none',
                            transition: isM3 ? undefined : 'background 120ms ease, box-shadow 120ms ease, transform 80ms ease',
                            position: 'relative',
                        }}
                        onBlur={() => this.interruptPress(data)}
                        onMouseEnter={() => this.setState({ hovered: true })}
                        onMouseLeave={() => {
                            this.cancelPress(data);
                            this.setState({ active: false, hovered: false });
                        }}
                        onMouseDown={() => {
                            if (Date.now() - this.lastTouchAt < 700 || Date.now() - this.lastSliderAt < 700) {
                                return;
                            }
                            this.setState({ active: true });
                            this.press(data);
                        }}
                        onMouseUp={() => {
                            if (Date.now() - this.lastTouchAt < 700 || Date.now() - this.lastSliderAt < 700) {
                                return;
                            }
                            this.setState({ active: false });
                            this.release(data, current);
                        }}
                        onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                this.setState({ active: true });
                                this.press(data);
                            }
                        }}
                        onKeyUp={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                this.setState({ active: false });
                                this.release(data, current);
                            }
                        }}
                        onTouchStart={() => {
                            this.lastTouchAt = Date.now();
                            this.setState({ active: true });
                            this.press(data);
                        }}
                        onTouchEnd={() => {
                            this.lastTouchAt = Date.now();
                            this.setState({ active: false });
                            this.release(data, current);
                        }}
                        onTouchCancel={() => {
                            this.lastTouchAt = Date.now();
                            this.cancelPress(data);
                            this.setState({ active: false });
                        }}
                    >
                        <span
                            style={{
                                alignItems: isVertical ? data.alignment || 'center' : 'center',
                                display: 'flex',
                                flexDirection: direction,
                                filter: locked ? `grayscale(${numeric(data.lockFilterGrayscale, 30)}%)` : undefined,
                                gap,
                                justifyContent: 'center',
                                width: '100%',
                                height: '100%',
                            }}
                        >
                            {iconFirst ? content : React.Children.toArray(content.props.children).reverse()}
                        </span>
                        {locked ? (
                            <span
                                data-lock-icon=""
                                style={{
                                    position: 'absolute',
                                    left: `${numeric(data.lockIconLeft, isIcon ? 55 : 5)}%`,
                                    top: `${numeric(data.lockIconTop, isIcon ? 45 : 5)}%`,
                                    width: lockElementSize || undefined,
                                    height: lockElementSize || undefined,
                                    lineHeight: lockElementSize ? `${lockElementSize}px` : undefined,
                                    fontSize: lockSize || undefined,
                                    color: color(data.lockIconColor, '#B22222'),
                                    background: color(data.lockIconBackground, 'transparent'),
                                    borderRadius: lockElementSize || undefined,
                                    textAlign: 'center',
                                }}
                            >
                                {renderIcon(data.lockIcon || 'lock-outline', color(data.lockIconColor, '#B22222'), lockSize, !!data.lockIconColor)}
                            </span>
                        ) : null}
                        {def.kind === 'slider' ? (
                            <>
                                <svg
                                    aria-label={ariaName(data.ariaLabel, 'ariaSlider')}
                                    role="slider"
                                    aria-valuemax={sliderMax}
                                    aria-valuemin={sliderMin}
                                    aria-valuenow={sliderValue}
                                    height={sliderSize}
                                    onClick={event => event.stopPropagation()}
                                    onPointerDown={event => {
                                        event.stopPropagation();
                                        event.currentTarget.setPointerCapture(event.pointerId);
                                        feedback(data);
                                        this.setSliderFromPointer(event, data);
                                    }}
                                    onPointerMove={event => {
                                        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                                            event.stopPropagation();
                                            this.setSliderFromPointer(event, data);
                                        }
                                    }}
                                    onPointerUp={event => {
                                        event.stopPropagation();
                                        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                                            event.currentTarget.releasePointerCapture(event.pointerId);
                                        }
                                        this.releaseSlider(data);
                                    }}
                                    onPointerCancel={event => {
                                        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                                            event.currentTarget.releasePointerCapture(event.pointerId);
                                        }
                                    }}
                                    style={{
                                        cursor: isReadOnly(data) || locked ? 'default' : 'pointer',
                                        display: sliderVisible ? 'block' : 'none',
                                        left: '50%',
                                        overflow: 'visible',
                                        pointerEvents: isReadOnly(data) || locked ? 'none' : 'auto',
                                        position: 'absolute',
                                        top: '50%',
                                        touchAction: 'none',
                                        transform: 'translate(-50%, -50%)',
                                        width: sliderSize,
                                        zIndex: data.showInFront ? 2 : 0,
                                    }}
                                    viewBox="0 0 48 48"
                                    width={sliderSize}
                                >
                                    <circle
                                        cx="24"
                                        cy="24"
                                        fill="none"
                                        r={sliderRadius}
                                        stroke={sliderTrackColor}
                                        strokeDasharray={sliderTrackDash}
                                        strokeLinecap="round"
                                        strokeWidth={sliderStroke}
                                        transform={`rotate(${sliderRotation} 24 24)`}
                                    />
                                    <circle
                                        cx="24"
                                        cy="24"
                                        fill="none"
                                        r={sliderRadius}
                                        stroke={sliderColor}
                                        strokeDasharray={sliderDash}
                                        strokeLinecap="round"
                                        strokeWidth={sliderStroke}
                                        transform={`rotate(${sliderRotation} 24 24)`}
                                    />
                                </svg>
                            </>
                        ) : null}
                    </button>
                    {this.lock.pad(this.lock.options(data), isM3, this.isDarkTheme())}
                </div>
            );
        }
    };
}

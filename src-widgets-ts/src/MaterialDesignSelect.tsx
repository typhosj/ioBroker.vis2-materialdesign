import React from 'react';
import { createPortal } from 'react-dom';

import type { RxWidgetInfo } from '@iobroker/types-vis-2';

import { isComposing, moveHighlight, writeValue } from './autocomplete';
import { m3ColorExplicit, renderIcon } from './MaterialDesignButtons';
import { cleanColor, num } from './MaterialDesignProgress';
import { fill, withAutoFill } from './deviceFill';
import { WidgetLock, lockGroup, lockIcon, type LockData, type LockOptions } from './widgetLock';
import { inputFieldPresets } from './inputFieldPresets';
import type { PresetValues } from './previewRegistry';
import { applyPreset, withPresets, withSamples, type PreviewSample } from './widgetPresets';
import { nextWidgetUid, squarePreview, RenderProps, VisWidget, createInfo, indexedFields, itemCount, designStyle, designStyleClasses, iconField, legacyInk, legacyInkMuted, legacyOutline, legacySurface, ownCssVariables, isReadOnly, sizeCss, stateValue, stringValue } from './widgetUtils';

interface SelectData extends LockData {
    oid?: string;
    inputMode?: 'write' | 'select';
    autocompleteMinChars?: number;
    inputType?: string;
    inputLayout?: string;
    inputAlignment?: 'left' | 'center' | 'right';
    inputLayoutBackgroundColor?: string;
    inputLayoutBackgroundColorHover?: string;
    inputLayoutBorderColor?: string;
    inputLayoutBorderColorHover?: string;
    inputLayoutBorderColorSelected?: string;
    inputTextFontFamily?: string;
    inputTextFontSize?: number;
    inputTextColor?: string;
    inputLabelText?: string;
    inputLabelColor?: string;
    inputLabelColorSelected?: string;
    inputLabelFontFamily?: string;
    inputLabelFontSize?: number;
    inputTranslateX?: number;
    inputTranslateY?: number;
    inputPrefix?: string;
    inputSuffix?: string;
    inputAppendixColor?: string;
    inputAppendixFontSize?: number;
    inputAppendixFontFamily?: string;
    inputMessage?: string;
    showInputMessageAlways?: boolean;
    inputMessageFontFamily?: string;
    inputMessageFontSize?: number;
    inputMessageColor?: string;
    showInputCounter?: boolean;
    inputCounterColor?: string;
    inputCounterFontSize?: number;
    inputCounterFontFamily?: string;
    clearIconShow?: boolean;
    clearIcon?: string;
    clearIconSize?: number;
    clearIconColor?: string;
    collapseIcon?: string;
    collapseIconSize?: number;
    collapseIconColor?: string;
    prepandIcon?: string;
    prepandIconSize?: number;
    prepandIconColor?: string;
    prepandInnerIcon?: string;
    prepandInnerIconSize?: number;
    prepandInnerIconColor?: string;
    appendOuterIcon?: string;
    appendOuterIconSize?: number;
    appendOuterIconColor?: string;
    listDataMethod?: 'inputPerEditor' | 'jsonStringObject' | 'multistatesObject' | 'valueList';
    countSelectItems?: number;
    jsonStringObject?: string;
    valueList?: string;
    valueListLabels?: string;
    valueListIcons?: string;
    listPosition?: 'auto' | 'top' | 'bottom';
    listPositionOffset?: boolean;
    openOnClear?: boolean;
    listItemHeight?: number;
    listItemBackgroundColor?: string;
    listItemBackgroundHoverColor?: string;
    listItemBackgroundSelectedColor?: string;
    showSelectedIcon?: 'no' | 'prepend' | 'prepend-inner' | 'append-outer';
    listIconSize?: number;
    listIconColor?: string;
    listIconHoverColor?: string;
    listIconSelectedColor?: string;
    listItemFontSize?: number;
    listItemFont?: string;
    listItemFontColor?: string;
    listItemFontHoverColor?: string;
    listItemFontSelectedColor?: string;
    listItemSubFontSize?: number;
    listItemSubFont?: string;
    listItemSubFontColor?: string;
    listItemSubFontHoverColor?: string;
    listItemSubFontSelectedColor?: string;
    showValue?: boolean;
    listItemValueFontSize?: number;
    listItemValueFont?: string;
    listItemValueFontColor?: string;
    listItemValueFontHoverColor?: string;
    listItemValueFontSelectedColor?: string;
    [key: string]: unknown;
}

interface MenuView {
    list: SelectItem[];
    visibleList: SelectItem[];
    highlighted: SelectItem | undefined;
    menuShown: boolean;
}

interface SelectItem {
    value: string | number | boolean;
    text: string;
    subText?: string;
    icon?: string;
    imageColor?: string;
    selectedImageColor?: string;
}

// Issue #15: picking the datapoint fills what the object's own metadata already says.
const autoFillMap = {
    oid: [fill.name('inputLabelText'), fill.stateList('countSelectItems', 'value', 'label'), fill.readOnly('readOnly')],
};

const attrs: RxWidgetInfo['visAttrs'] = [
    {
        name: 'common',
        label: 'group_common',
        fields: [
            { name: 'oid', label: 'oid', type: 'id' },
            { name: 'readOnly', label: 'readOnly', type: 'checkbox', noBinding: false },
        ],
    },
    {
        name: 'inputLayout',
        label: 'group_inputLayout',
        fields: [
            {
                name: 'inputLayout',
                label: 'inputLayout',
                type: 'select',
                options: [
                    'regular',
                    'solo',
                    'solo-rounded',
                    'solo-shaped',
                    'filled',
                    'filled-rounded',
                    'filled-shaped',
                    'outlined',
                    'outlined-rounded',
                    'outlined-shaped',
                ],
                default: 'regular',
            },
            {
                name: 'inputAlignment',
                label: 'inputAlignment',
                type: 'select',
                options: ['left', 'center', 'right'],
                default: 'left',
            },
            { name: 'inputLayoutBackgroundColor', label: 'inputLayoutBackgroundColor', type: 'color' },
            { name: 'inputLayoutBackgroundColorHover', label: 'inputLayoutBackgroundColorHover', type: 'color' },
            { name: 'inputLayoutBackgroundColorSelected', label: 'inputLayoutBackgroundColorSelected', type: 'color' },
            { name: 'inputLayoutBorderColor', label: 'inputLayoutBorderColor', type: 'color' },
            { name: 'inputLayoutBorderColorHover', label: 'inputLayoutBorderColorHover', type: 'color' },
            { name: 'inputLayoutBorderColorSelected', label: 'inputLayoutBorderColorSelected', type: 'color' },
            { name: 'inputTextFontFamily', label: 'inputTextFontFamily', type: 'fontname' },
            { name: 'inputTextFontSize', label: 'inputTextFontSize', type: 'number', default: 16 },
            { name: 'inputTextColor', label: 'inputTextColor', type: 'color', default: '#000000' },
            { name: 'autoFocus', label: 'autoFocus', type: 'checkbox' },
        ],
    },
    {
        name: 'inputLabel',
        label: 'group_inputLabel',
        fields: [
            { name: 'inputLabelText', label: 'inputLabelText', type: 'text' },
            { name: 'inputLabelColor', label: 'inputLabelColor', type: 'color' },
            { name: 'inputLabelColorSelected', label: 'inputLabelColorSelected', type: 'color' },
            { name: 'inputLabelFontFamily', label: 'inputLabelFontFamily', type: 'fontname' },
            {
                name: 'inputLabelFontSize',
                label: 'inputLabelFontSize',
                type: 'slider',
                min: 0,
                max: 24,
                step: 1,
                default: 16,
            },
            { name: 'inputTranslateX', label: 'inputTranslateX', type: 'number' },
            { name: 'inputTranslateY', label: 'inputTranslateY', type: 'number' },
        ],
    },
    {
        name: 'inputAppendix',
        label: 'group_inputAppendix',
        fields: [
            { name: 'inputPrefix', label: 'inputPrefix', type: 'text' },
            { name: 'inputSuffix', label: 'inputSuffix', type: 'text' },
            { name: 'inputAppendixColor', label: 'inputAppendixColor', type: 'color' },
            { name: 'inputAppendixFontSize', label: 'inputAppendixFontSize', type: 'number', default: 14 },
            { name: 'inputAppendixFontFamily', label: 'inputAppendixFontFamily', type: 'fontname' },
        ],
    },
    {
        name: 'inputSubText',
        label: 'group_inputSubText',
        fields: [
            { name: 'showInputMessageAlways', label: 'showInputMessageAlways', type: 'checkbox', default: true },
            { name: 'inputMessage', label: 'inputMessage', type: 'text' },
            { name: 'inputMessageFontFamily', label: 'inputMessageFontFamily', type: 'fontname' },
            { name: 'inputMessageFontSize', label: 'inputMessageFontSize', type: 'number', default: 14 },
            { name: 'inputMessageColor', label: 'inputMessageColor', type: 'color' },
        ],
    },
    {
        name: 'counter',
        label: 'group_counter',
        fields: [
            // Opt-in, and the declared default has to say so: it read `true` while the widget drew the
            // counter only for a truthy saved value, so the editor claimed a counter that no existing
            // select showed.
            { name: 'showInputCounter', label: 'showInputCounter', type: 'checkbox' },
            { name: 'inputCounterColor', label: 'inputCounterColor', type: 'color' },
            { name: 'inputCounterFontSize', label: 'inputCounterFontSize', type: 'number', default: 14 },
            { name: 'inputCounterFontFamily', label: 'inputCounterFontFamily', type: 'fontname' },
        ],
    },
    {
        name: 'icons',
        label: 'group_icons',
        fields: [
            { name: 'clearIconShow', label: 'clearIconShow', type: 'checkbox', default: true },
            iconField('clearIcon', 'clearIcon', 'close'),
            { name: 'clearIconSize', label: 'clearIconSize', type: 'number' },
            { name: 'clearIconColor', label: 'clearIconColor', type: 'color' },
            iconField('collapseIcon', 'collapseIcon', 'menu-down'),
            { name: 'collapseIconSize', label: 'collapseIconSize', type: 'number', default: 16 },
            { name: 'collapseIconColor', label: 'collapseIconColor', type: 'color' },
            iconField('prepandIcon', 'prepandIcon'),
            { name: 'prepandIconSize', label: 'prepandIconSize', type: 'number' },
            { name: 'prepandIconColor', label: 'prepandIconColor', type: 'color' },
            iconField('prepandInnerIcon', 'prepandInnerIcon'),
            { name: 'prepandInnerIconSize', label: 'prepandInnerIconSize', type: 'number' },
            { name: 'prepandInnerIconColor', label: 'prepandInnerIconColor', type: 'color' },
            iconField('appendOuterIcon', 'appendOuterIcon'),
            { name: 'appendOuterIconSize', label: 'appendOuterIconSize', type: 'number' },
            { name: 'appendOuterIconColor', label: 'appendOuterIconColor', type: 'color' },
        ],
    },
    {
        name: 'listData',
        label: 'group_listData',
        fields: [
            {
                name: 'listDataMethod',
                label: 'listDataMethod',
                type: 'select',
                options: ['inputPerEditor', 'jsonStringObject', 'multistatesObject', 'valueList'],
                default: 'inputPerEditor',
            },
            { name: 'countSelectItems', label: 'countSelectItems', type: 'number', default: 1 },
            { name: 'jsonStringObject', label: 'jsonStringObject', type: 'html' },
            { name: 'valueList', label: 'valueList', type: 'html' },
            { name: 'valueListLabels', label: 'valueListLabels', type: 'html' },
            { name: 'valueListIcons', label: 'valueListIcons', type: 'html' },
        ],
    },
    {
        name: 'selectListLayout',
        label: 'group_selectListLayout',
        fields: [
            {
                name: 'listPosition',
                label: 'listPosition',
                type: 'select',
                options: ['auto', 'top', 'bottom'],
                default: 'auto',
            },
            { name: 'listPositionOffset', label: 'listPositionOffset', type: 'checkbox' },
            { name: 'openOnClear', label: 'openOnClear', type: 'checkbox' },
            { name: 'listItemHeight', label: 'listItemHeight', type: 'number' },
            { name: 'listItemBackgroundColor', label: 'listItemBackgroundColor', type: 'color' },
            { name: 'listItemBackgroundHoverColor', label: 'listItemBackgroundHoverColor', type: 'color' },
            { name: 'listItemBackgroundSelectedColor', label: 'listItemBackgroundSelectedColor', type: 'color' },
            {
                name: 'showSelectedIcon',
                label: 'showSelectedIcon',
                type: 'select',
                options: ['no', 'prepend', 'prepend-inner', 'append-outer'],
                default: 'prepend-inner',
            },
            { name: 'listIconSize', label: 'listIconSize', type: 'number', default: 20 },
            { name: 'listIconColor', label: 'listIconColor', type: 'color' },
            { name: 'listIconHoverColor', label: 'listIconHoverColor', type: 'color' },
            { name: 'listIconSelectedColor', label: 'listIconSelectedColor', type: 'color' },
            { name: 'listItemFontSize', label: 'listItemFontSize', type: 'number', default: 16 },
            { name: 'listItemFont', label: 'listItemFont', type: 'fontname' },
            { name: 'listItemFontColor', label: 'listItemFontColor', type: 'color' },
            { name: 'listItemFontHoverColor', label: 'listItemFontHoverColor', type: 'color' },
            { name: 'listItemFontSelectedColor', label: 'listItemFontSelectedColor', type: 'color' },
            { name: 'listItemSubFontSize', label: 'listItemSubFontSize', type: 'number', default: 14 },
            { name: 'listItemSubFont', label: 'listItemSubFont', type: 'fontname' },
            { name: 'listItemSubFontColor', label: 'listItemSubFontColor', type: 'color' },
            { name: 'listItemSubFontHoverColor', label: 'listItemSubFontHoverColor', type: 'color' },
            { name: 'listItemSubFontSelectedColor', label: 'listItemSubFontSelectedColor', type: 'color' },
            { name: 'showValue', label: 'showValue', type: 'checkbox', default: true },
            { name: 'listItemValueFontSize', label: 'listItemValueFontSize', type: 'number', default: 14 },
            { name: 'listItemValueFont', label: 'listItemValueFont', type: 'fontname' },
            { name: 'listItemValueFontColor', label: 'listItemValueFontColor', type: 'color' },
            { name: 'listItemValueFontHoverColor', label: 'listItemValueFontHoverColor', type: 'color' },
            { name: 'listItemValueFontSelectedColor', label: 'listItemValueFontSelectedColor', type: 'color' },
        ],
    },
    {
        name: 'menuItems',
        label: 'group_menuItems',
        indexFrom: 0,
        indexTo: 'countSelectItems',
        // The entries only come from the editor in 'inputPerEditor'; the other modes read them from a
        // state, where these fields would be dead.
        hidden: (data: SelectData) => (data.listDataMethod ?? 'inputPerEditor') !== 'inputPerEditor',
        fields: indexedFields(
            [
                { name: 'value', label: 'value', type: 'text' },
                { name: 'label', label: 'label', type: 'text' },
                { name: 'subLabel', label: 'subLabel', type: 'text' },
                iconField('listIcon', 'listIcon'),
                { name: 'listIconColor', label: 'listIconColor', type: 'color' },
                { name: 'imageColorSelectedTextField', label: 'imageColorSelectedTextField', type: 'color' },
            ],
            data => itemCount(data.countSelectItems),
        ),
    },
    lockGroup,
];

function color(value: unknown, fallback: string): string {
    return cleanColor(value, fallback);
}

function itemFromData(
    data: SelectData,
    index: number,
    value: string | number | boolean,
    fallbackText: string,
): SelectItem {
    return {
        value,
        text: stringValue(data[`label${index}`], fallbackText) || fallbackText,
        subText: stringValue(data[`subLabel${index}`]),
        icon: stringValue(data[`listIcon${index}`]),
        imageColor: stringValue(data[`listIconColor${index}`]),
        selectedImageColor: stringValue(data[`imageColorSelectedTextField${index}`]),
    };
}

// No value: it shows only through a matching menu entry, and the entries are indexed fields.
export const selectSample: PreviewSample = { data: { inputLabelText: 'presetSampleMode' }, translated: ['inputLabelText'] };

function items(data: SelectData, states?: unknown): SelectItem[] {
    if (data.listDataMethod === 'jsonStringObject') {
        try {
            const parsed = JSON.parse(String(data.jsonStringObject || '[]')) as Array<Record<string, unknown>>;
            return parsed
                .filter(item => item.value !== undefined && item.value !== null)
                .map(item => ({
                    value: item.value as string | number | boolean,
                    text: stringValue(item.text ?? item.value),
                    subText: stringValue(item.subText),
                    icon: stringValue(item.icon),
                    imageColor: stringValue(item.iconColor),
                    selectedImageColor: stringValue(item.iconColorSelectedTextField),
                }));
        } catch {
            return [];
        }
    }
    if (data.listDataMethod === 'valueList') {
        const values = String(data.valueList || '')
            .replace(/[\r\n]/g, '')
            .split(';');
        const labels = String(data.valueListLabels || '').split(';');
        const icons = String(data.valueListIcons || '').split(';');
        return values.filter(Boolean).map((value, index) => ({
            value,
            text: labels[index] || value,
            icon: icons[index] || '',
            imageColor: stringValue(data[`listIconColor${index}`]),
            selectedImageColor: stringValue(data[`imageColorSelectedTextField${index}`]),
        }));
    }
    if (data.listDataMethod === 'multistatesObject') {
        if (typeof states === 'string') {
            return states
                .split(';')
                .filter(Boolean)
                .map((entry, index) => {
                    const [value, ...text] = entry.split(':');
                    return itemFromData(data, index, value, text.join(':') || value);
                });
        }
        if (states && typeof states === 'object') {
            return Object.entries(states).map(([key, value], index) =>
                itemFromData(data, index, key, stringValue(value, key.replace(/_/g, ' '))),
            );
        }
        return [];
    }
    return Array.from({ length: itemCount(data.countSelectItems) }, (_, index) => {
        // An entry that only got a label is still an entry: the editor stores an untouched value
        // field as null, which dropped the whole entry.
        const value = data[`value${index}`] ?? (stringValue(data[`label${index}`]) || null);
        return value === undefined || value === null
            ? null
            : itemFromData(data, index, value as string | number | boolean, stringValue(value));
    }).filter((item): item is SelectItem => !!item);
}

export default class MaterialDesignSelect extends VisWidget {
    private open = false;
    private fieldHovered = false;
    private fieldRef: HTMLElement | null = null;
    private inputRef: HTMLInputElement | null = null;
    private readonly uid = nextWidgetUid();
    private localValue: ioBroker.StateValue | undefined;
    private seenStateValue: ioBroker.StateValue | undefined;
    private hoveredValue: string | undefined;
    private readonly rootRef = React.createRef<HTMLDivElement>();
    protected isAutocomplete = false;
    private filterText: string | undefined;
    // Only a change by the user may trigger the blur write; focus alone also sets `filterText`.
    private dirty = false;
    private forcedOpen = false;
    private statesOid: string | undefined;
    private objectStates: unknown;
    private menuRef: HTMLDivElement | null = null;
    // Whether the window and document listeners of the open menu are registered.
    private listening = false;
    private readonly lock = new WidgetLock(this);

    // The menu sits at fixed coordinates in the page body, so it has to follow the field. A view
    // moved by a transform (the keyboard's pan) reports neither scroll nor resize, only transitionend.
    private readonly onViewportChange = (): void => {
        if (this.open) this.forceUpdate();
    };

    // A select has no input whose blur would close it; the autocomplete closes on blur.
    private readonly onOutsidePointer = (event: Event): void => {
        const target = event.target as Node | null;
        if (!this.open || this.isAutocomplete || !target) return;
        if (this.rootRef.current?.contains(target) || this.menuRef?.contains(target)) return;
        this.closeMenu();
    };

    private syncMenuListeners(): void {
        if (typeof window === 'undefined' || this.listening === this.open) return;
        this.listening = this.open;
        if (this.open) {
            window.addEventListener('scroll', this.onViewportChange, true);
            window.addEventListener('resize', this.onViewportChange);
            window.addEventListener('transitionend', this.onViewportChange, true);
            document.addEventListener('pointerdown', this.onOutsidePointer, true);
        } else {
            window.removeEventListener('scroll', this.onViewportChange, true);
            window.removeEventListener('resize', this.onViewportChange);
            window.removeEventListener('transitionend', this.onViewportChange, true);
            document.removeEventListener('pointerdown', this.onOutsidePointer, true);
        }
    }

    // `context` carries no object cache, so the states of the bound object have to be read once.
    private loadObjectStates(oid: string): void {
        if (this.statesOid === oid) return;
        this.statesOid = oid;
        this.objectStates = undefined;
        void this.props.context?.socket
            ?.getObject(oid)
            .then(obj => {
                if (this.statesOid !== oid) return;
                this.objectStates = (obj?.common as ioBroker.StateCommon | undefined)?.states;
                this.forceUpdate();
            })
            .catch((e: unknown) => console.error(`Cannot read ${oid}: ${String(e)}`));
    }

    private closeMenu(release = true): void {
        this.open = false;
        this.filterText = undefined;
        this.dirty = false;
        this.hoveredValue = undefined;
        this.forcedOpen = false;
        if (release) this.lock.hold(false, this.lock.options(this.state.rxData as unknown as SelectData));
        this.forceUpdate();
    }

    // The tap or PIN that unlocked goes on to what the tap meant: type into the autocomplete, open the menu.
    private afterUnlock(opts: LockOptions): void {
        if (this.isAutocomplete) {
            this.lock.focusAfterUnlock(() => this.inputRef, opts);
            return;
        }
        this.open = true;
        this.lock.hold(true, opts);
        this.forceUpdate();
    }

    private commit(value: ioBroker.StateValue, oid: string): void {
        this.dirty = false;
        // Read only wins over a menu or a typed text that was open when it switched on.
        if (isReadOnly(this.state.rxData as unknown as SelectData)) return;
        this.localValue = value;
        this.writeState(oid, value);
    }

    private commitItem(item: SelectItem, oid: string): void {
        this.commit(item.value, oid);
        this.closeMenu();
        this.inputRef?.blur();
    }

    private startInput(displayed: string, write: boolean): void {
        if (this.filterText === undefined) {
            this.filterText = write ? displayed : '';
            this.dirty = false;
        }
        this.open = true;
        this.forceUpdate();
    }

    // Escape and Enter close the menu but leave the field focused: releasing the hold would relock a field in use once the lock time has passed, and no blur follows to restore it.
    private closeInput(): void {
        this.closeMenu(!(this.inputRef && document.activeElement === this.inputRef));
    }

    private onAutocompleteKey(event: React.KeyboardEvent, data: SelectData, { list, visibleList, highlighted, menuShown }: MenuView): void {
        if (isComposing(event)) return;
        const oid = data.oid || '';
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            this.open = true;
            this.forcedOpen = true;
            this.hoveredValue = moveHighlight(visibleList, this.hoveredValue, event.key === 'ArrowDown' ? 1 : -1);
            const index = visibleList.findIndex(item => String(item.value) === this.hoveredValue);
            this.forceUpdate(() => this.menuRef?.querySelectorAll('[role="option"]')[index]?.scrollIntoView({ block: 'nearest' }));
            return;
        }
        if (event.key === 'Escape') {
            // A dialog around the widget closes on Escape too; the first Escape only cancels the menu
            // or the typed text, the next one reaches the dialog.
            if (menuShown || this.dirty) event.stopPropagation();
            this.closeInput();
            return;
        }
        // No preventDefault: the focus moves on, and the blur that follows only closes.
        if (event.key === 'Tab') {
            if (highlighted) this.commit(highlighted.value, oid);
            return;
        }
        if (event.key !== 'Enter') return;
        if (highlighted) {
            this.commitItem(highlighted, oid);
            return;
        }
        if (data.inputMode === 'write') {
            if (this.dirty) this.commit(writeValue(list, this.filterText ?? ''), oid);
            this.closeInput();
            return;
        }
        const ft = this.filterText;
        const match = ft ? list.find(item => item.text.toLowerCase().includes(ft.toLowerCase())) : undefined;
        if (match) this.commit(match.value, oid);
        this.closeInput();
    }

    componentDidMount(): void {
        super.componentDidMount();
        this.lock.mount();
        this.widDiv?.style.setProperty('overflow', 'visible', 'important');
        this.rootRef.current?.parentElement?.style.setProperty('overflow', 'visible', 'important');
        this.rootRef.current?.parentElement?.parentElement?.style.setProperty('overflow', 'visible', 'important');
        // Not in the editor: a field grabbing the focus while someone arranges widgets is a nuisance.
        if ((this.state.rxData as unknown as SelectData).autoFocus && !this.props.editMode) {
            this.fieldRef?.focus();
        }
    }

    componentDidUpdate(prevProps: typeof this.props, prevState: typeof this.state): void {
        super.componentDidUpdate(prevProps, prevState);
        this.syncMenuListeners();
    }

    componentWillUnmount(): void {
        this.open = false;
        this.lock.dispose();
        this.syncMenuListeners();
        super.componentWillUnmount();
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            ...withPresets(createInfo('tplVis2-materialdesign-Select', 'Select', withAutoFill(attrs, autoFillMap), ['inputLayout', 'inputAppendix', 'inputSubText', 'counter', 'icons', 'selectListLayout', 'lock']), inputFieldPresets, selectSample, 'inputField'),
            visPrev: squarePreview('F1400'),
            visDefaultStyle: { width: 150, height: 38 },
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return MaterialDesignSelect.getWidgetInfo();
    }

    renderWidgetBody(props: RenderProps): React.JSX.Element {
        super.renderWidgetBody(props);
        const data = this.state.rxData as unknown as SelectData;
        if (data.listDataMethod === 'multistatesObject' && data.oid) this.loadObjectStates(data.oid);
        const state = stateValue(this.state, data.oid || '');
        if (state !== this.seenStateValue) {
            this.seenStateValue = state;
            this.localValue = undefined;
        }
        return this.renderBody(data, this.localValue ?? state);
    }

    // The value being typed or picked stays out: the preview shows what the datapoint holds.
    renderPreview(values: PresetValues): React.JSX.Element {
        const data = applyPreset(this.state.rxData as unknown as SelectData, values);
        return this.renderBody(withSamples(data, selectSample), stateValue(this.state, data.oid || ''));
    }

    private renderBody(data: SelectData, current: ioBroker.StateValue | undefined): React.JSX.Element {
        const readOnly = isReadOnly(data);
        const opts = this.lock.options(data);
        const locked = this.lock.isLocked(opts);
        const blocked = readOnly || locked;
        const list = items(data, this.objectStates);
        const selected = list.find(item => String(item.value) === String(current));
        const write = this.isAutocomplete && data.inputMode === 'write';
        const minChars = this.isAutocomplete ? Math.max(0, num(data.autocompleteMinChars, 0)) : 0;
        const displayed = selected?.text ?? (write && current !== undefined && current !== null ? String(current) : '');
        const filter = this.isAutocomplete && this.dirty ? this.filterText : undefined;
        const visibleList = filter ? list.filter(item => item.text.toLowerCase().includes(filter.toLowerCase())) : list;
        const highlighted = visibleList.find(item => String(item.value) === this.hoveredValue);
        // Cleared, not hidden: the highlight must not come back when its item returns to the list.
        if (!highlighted) this.hoveredValue = undefined;
        const menuShown =
            this.open &&
            !readOnly &&
            (!this.isAutocomplete ||
                (visibleList.length > 0 &&
                    (minChars === 0 || this.forcedOpen || (this.dirty && (this.filterText ?? '').length >= minChars))));
        const idBase = String(this.props.id ?? '').replace(/[^\w-]/g, '');
        const listId = `${idBase}-list`;
        const active = this.open || (current !== undefined && current !== null && current !== '');
        // A blank label would leave the combobox with an empty name.
        const hasLabel = !!data.inputLabelText && String(data.inputLabelText).trim() !== '';
        const labelId = `mdw-select-${this.uid}-label`;
        // m3c() emits the token only when the saved value is unset; the legacy `#000000` text default
        // counts as unset so the M3 token applies, which dark mode needs.
        const isM3 = designStyle(data) === 'material3';
        // The closed field paints no surface, so its classic defaults follow the page. The open menu
        // does paint one (white in classic), so its item text keeps the dark ink.
        const isDark = this.isDarkTheme();
        const m3c = (saved: unknown, token: string, legacyFallback: string): string =>
            isM3 && !m3ColorExplicit(saved) ? token : color(saved, legacyFallback);
        // The saved option still wins, and the open-upwards calculation has to measure the height it renders.
        const itemHeight = num(data.listItemHeight, 0) || (isM3 ? 48 : 40);
        const borderFor = (legacyFallback: string): string => this.open
            ? m3c(data.inputLayoutBorderColorSelected, 'var(--md-sys-color-primary)', '#44739e')
            : this.fieldHovered && m3ColorExplicit(data.inputLayoutBorderColorHover)
              ? color(data.inputLayoutBorderColorHover, legacyFallback)
              : m3c(data.inputLayoutBorderColor, 'var(--md-sys-color-outline)', legacyFallback);
        const border = borderFor(legacyInkMuted(isDark));
        // Lighter resting border than the underline default, matching the old widget.
        const outlinedBorder = borderFor(legacyOutline(isDark, true));
        const activeLabelFontSize = Math.max(10, num(data.inputLabelFontSize, 16) * 0.75);
        const textDefault =
            data.inputTextColor === undefined || data.inputTextColor === '' || data.inputTextColor === '#000000';
        const textColor = textDefault ? (isM3 ? 'var(--md-sys-color-on-surface)' : legacyInk(isDark)) : color(data.inputTextColor, legacyInk(isDark));
        const menuTextColor = textColor;
        const isTop = data.listPosition === 'top';
        const lay = data.inputLayout || 'regular';
        const outlined = lay.includes('outlined');
        const solo = lay.includes('solo');
        const filled = lay.includes('filled');
        const rounded = lay.includes('rounded');
        const shaped = lay.includes('shaped');
        const enclosed = outlined || solo;
        const selectedSlot = data.showSelectedIcon || 'prepend-inner';
        const configuredIcon =
            selectedSlot === 'prepend'
                ? data.prepandIcon
                : selectedSlot === 'prepend-inner'
                  ? data.prepandInnerIcon
                  : data.appendOuterIcon;
        const configuredColor =
            selectedSlot === 'prepend'
                ? data.prepandIconColor
                : selectedSlot === 'prepend-inner'
                  ? data.prepandInnerIconColor
                  : data.appendOuterIconColor;
        const configuredSize =
            selectedSlot === 'prepend'
                ? data.prepandIconSize
                : selectedSlot === 'prepend-inner'
                  ? data.prepandInnerIconSize
                  : data.appendOuterIconSize;
        // `renderIcon` draws a size of 0 at the glyph's natural width, so a 0 falls back to the default
        // here, and the clear button's position uses the very size that gets drawn.
        const selectedIconSize = num(configuredSize, num(data.listIconSize, 20)) || 20;
        const selectedIcon =
            selectedSlot === 'no'
                ? null
                : renderIcon(
                      configuredIcon || selected?.icon || '',
                      color(
                          configuredColor || selected?.selectedImageColor || selected?.imageColor,
                          isM3 ? 'var(--md-sys-color-on-surface-variant)' : '#44739e',
                      ),
                      selectedIconSize,
                      !!(configuredColor || selected?.selectedImageColor || selected?.imageColor),
                  );
        let openUp = isTop;
        const gap = data.listPositionOffset ? 0 : 4;
        // Measured only while open: the closed field needs no coordinates, and an unmounted one has none.
        const rect = this.open && typeof window !== 'undefined' ? this.rootRef.current?.getBoundingClientRect() : undefined;
        if (rect && data.listPosition === 'auto') {
            const menuH = Math.min(300, list.length * itemHeight + 8);
            const spaceBelow = window.innerHeight - rect.bottom;
            openUp = spaceBelow < menuH && rect.top > spaceBelow;
        }
        const floating = menuShown && !!rect;
        // The menu keeps an 8 px margin to the window edge, but never gets lower than one item.
        const menuPlace: React.CSSProperties = rect
            ? {
                  ...ownCssVariables(this.refService?.current),
                  bottom: openUp ? window.innerHeight - rect.top + gap : undefined,
                  left: rect.left,
                  maxHeight: Math.max(itemHeight, Math.min(300, (openUp ? rect.top : window.innerHeight - rect.bottom) - gap - 8)),
                  minWidth: rect.width,
                  position: 'fixed',
                  top: openUp ? undefined : rect.bottom + gap,
                  zIndex: 10000,
              }
            : {
                  bottom: openUp ? (data.listPositionOffset ? '100%' : 'calc(100% + 4px)') : undefined,
                  left: 0,
                  maxHeight: 300,
                  minWidth: '100%',
                  position: 'absolute',
                  top: openUp ? undefined : data.listPositionOffset ? '100%' : 'calc(100% + 4px)',
                  zIndex: 1000,
              };
        // A plain div, because an <input> nested in a <button> is not typeable.
        const FieldTag = this.isAutocomplete ? 'div' : 'button';
        const showClear = !!data.clearIconShow && current !== undefined && current !== null && current !== '' && !blocked;
        const clearSize = num(data.clearIconSize, 16) || 16;
        const collapseSize = num(data.collapseIconSize, 16) || 16;
        // The clear button is a sibling of the field, not a child: a button inside the field button
        // is invalid and unreachable for assistive technology. It sits where it used to flow, so its
        // right edge is the field padding plus everything that follows it in the field.
        // Trap: the 10 (field padding), 6 (collapse margin) and 4 (append-outer margin) repeat the margins
        // below, and the spacer width repeats the button's padding and margin. Change one, change both,
        // or the button silently sits at the wrong place.
        const clearRight = 10 + 6 + collapseSize + (selectedIcon && selectedSlot === 'append-outer' ? 4 + selectedIconSize : 0);
        // The hint and counter options existed in the editor since the port but were never rendered.
        // `showInputMessageAlways` follows Vuetify's `persistent-hint`: off, the hint only shows while
        // the field is "focused", which for a select is its open list.
        const showMessage = !!data.inputMessage && (data.showInputMessageAlways !== false || this.open);
        const hasDetails = showMessage || !!data.showInputCounter;
        const detailColor = (value: unknown, fallback: string): string =>
            (isM3 && !m3ColorExplicit(value) ? 'var(--md-sys-color-on-surface-variant)' : color(value, fallback));
        // In the page body no dialog, view or widget with `overflow: hidden` clips the menu; unmounted
        // (server prerender, tests) it stays inline.
        // Known limit: in a view scaled with a CSS transform the menu sits at the right place but is
        // not scaled with the view.
        const menu = menuShown ? (
            <div
                ref={element => {
                    this.menuRef = element;
                }}
                {...(this.isAutocomplete
                    ? {
                          id: listId,
                          // Pressing an item or the scrollbar must not blur the input: the blur
                          // would write the half-typed text and close the menu before the click.
                          onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
                          role: 'listbox',
                      }
                    : {})}
                className={`v-menu__content v-select-list${floating ? ` materialdesign-widget${isM3 ? ` ${designStyleClasses(data, isDark)}` : ''}` : ''}`}
                style={{
                    ...menuPlace,
                    background: m3c(data.listItemBackgroundColor, 'var(--md-sys-color-surface-container)', legacySurface(isDark)),
                    borderRadius: isM3 ? 'var(--md-sys-shape-corner-extra-small)' : undefined,
                    boxShadow: isM3 ? 'var(--md-sys-elevation-level2)' : '0 4px 6px rgba(32, 33, 36, 0.28)',
                    overflowY: 'auto',
                }}
            >
                {visibleList.map((item, index) => {
                    const isSelected = String(item.value) === String(current);
                    const isHovered = this.hoveredValue === String(item.value);
                    const itemColor = isSelected
                        ? m3c(data.listItemFontSelectedColor, 'var(--md-sys-color-on-secondary-container)', '#44739e')
                        : m3c(
                              isHovered ? data.listItemFontHoverColor : data.listItemFontColor,
                              'var(--md-sys-color-on-surface)',
                              menuTextColor,
                          );
                    const background = isSelected
                        ? m3c(data.listItemBackgroundSelectedColor, 'var(--md-sys-color-secondary-container)', isDark ? 'rgba(68, 115, 158, 0.32)' : 'rgba(68, 115, 158, 0.12)')
                        : isHovered
                          ? m3c(data.listItemBackgroundHoverColor, 'var(--md-sys-color-surface-container-high)', isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)')
                          : m3c(data.listItemBackgroundColor, 'var(--md-sys-color-surface-container)', legacySurface(isDark));
                    return (
                        <button
                            key={String(item.value)}
                            {...(this.isAutocomplete
                                ? { 'aria-selected': isSelected, id: `${idBase}-option-${index}`, role: 'option', tabIndex: -1 }
                                : {})}
                            className={`v-list-item${isSelected ? ' v-list-item--active' : ''}`}
                            onClick={() => this.commitItem(item, data.oid || '')}
                            onMouseEnter={() => {
                                this.hoveredValue = String(item.value);
                                this.forceUpdate();
                            }}
                            onMouseLeave={() => {
                                this.hoveredValue = undefined;
                                this.forceUpdate();
                            }}
                            style={{
                                alignItems: 'center',
                                background,
                                border: 0,
                                boxSizing: 'border-box',
                                cursor: 'pointer',
                                display: 'flex',
                                minHeight: itemHeight,
                                padding: '6px 12px',
                                textAlign: 'left',
                                width: '100%',
                            }}
                            type="button"
                        >
                            {item.icon ? (
                                <span style={{ flex: '0 0 auto', marginRight: 12 }}>
                                    {renderIcon(
                                        item.icon,
                                        color(
                                            isSelected
                                                ? data.listIconSelectedColor
                                                : isHovered
                                                  ? data.listIconHoverColor
                                                  : item.imageColor,
                                            color(data.listIconColor, isM3 ? 'var(--md-sys-color-on-surface-variant)' : '#44739e'),
                                        ),
                                        num(data.listIconSize, 20),
                                        !!item.imageColor,
                                    )}
                                </span>
                            ) : null}
                            <span style={{ flex: '1 1 auto', minWidth: 0 }}>
                                <span
                                    className="materialdesign-v-list-item-title"
                                    style={{
                                        color: itemColor,
                                        display: 'block',
                                        fontFamily: data.listItemFont || undefined,
                                        fontSize: sizeCss(data.listItemFontSize, 16),
                                    }}
                                >
                                    {item.text}
                                </span>
                                {item.subText ? (
                                    <span
                                        className="materialdesign-v-list-item-subtitle"
                                        style={{
                                            color: color(
                                                isSelected
                                                    ? data.listItemSubFontSelectedColor
                                                    : isHovered
                                                      ? data.listItemSubFontHoverColor
                                                      : data.listItemSubFontColor,
                                                itemColor,
                                            ),
                                            display: 'block',
                                            fontFamily: data.listItemSubFont || undefined,
                                            fontSize: sizeCss(data.listItemSubFontSize, 14),
                                        }}
                                    >
                                        {item.subText}
                                    </span>
                                ) : null}
                            </span>
                            {data.showValue ? (
                                <span
                                    className="materialdesign-v-list-item-value"
                                    style={{
                                        color: color(
                                            isSelected
                                                ? data.listItemValueFontSelectedColor
                                                : isHovered
                                                  ? data.listItemValueFontHoverColor
                                                  : data.listItemValueFontColor,
                                            itemColor,
                                        ),
                                        fontFamily: data.listItemValueFont || undefined,
                                        fontSize: sizeCss(data.listItemValueFontSize, 14),
                                        marginLeft: 8,
                                    }}
                                >
                                    {String(item.value)}
                                </span>
                            ) : null}
                        </button>
                    );
                })}
            </div>
        ) : null;
        return (
            <div
                className={`materialdesign-widget materialdesign-select${isM3 ? ` ${designStyleClasses(data, this.isDarkTheme())}` : ''}`}
                ref={this.rootRef}
                style={{ height: '100%', overflow: 'visible', position: 'relative', width: '100%' }}
            >
                <div
                    className="materialdesign-vuetify-select"
                    style={{ boxSizing: 'border-box', display: hasDetails ? 'flex' : undefined, flexDirection: 'column', height: '100%', position: 'relative', width: '100%' }}
                >
                    <div
                        onMouseEnter={() => { this.fieldHovered = true; this.forceUpdate(); }}
                        onMouseLeave={() => { this.fieldHovered = false; this.forceUpdate(); }}
                        style={{
                            display: 'flex',
                            flex: hasDetails ? '1 1 auto' : undefined,
                            height: hasDetails ? undefined : '100%',
                            minHeight: 0,
                            position: 'relative',
                            width: '100%',
                        }}
                    >
                        <FieldTag
                            aria-expanded={this.isAutocomplete ? undefined : this.open}
                            className="v-input v-input--dense v-select theme--light"
                            onClick={() => {
                                if (readOnly) return;
                                if (locked) {
                                    this.lock.request(opts, () => this.afterUnlock(opts));
                                    return;
                                }
                                // Opening without focus would leave a menu that no blur ever closes.
                                if (this.isAutocomplete) {
                                    this.inputRef?.focus();
                                    return;
                                }
                                this.open = !this.open;
                                this.lock.hold(this.open, opts);
                                this.forceUpdate();
                            }}
                            ref={(element: HTMLElement | null) => { this.fieldRef = element; }}
                            style={{
                                alignItems: 'center',
                                // Resting -> hover -> open. The two extra stages only apply when the
                                // editor actually set a color for them.
                                background:
                                    this.open && m3ColorExplicit(data.inputLayoutBackgroundColorSelected)
                                        ? color(data.inputLayoutBackgroundColorSelected, 'transparent')
                                        : this.fieldHovered && m3ColorExplicit(data.inputLayoutBackgroundColorHover)
                                          ? color(data.inputLayoutBackgroundColorHover, 'transparent')
                                          : isM3 && !m3ColorExplicit(data.inputLayoutBackgroundColor)
                                            ? filled
                                                ? 'var(--md-sys-color-surface-container-high)'
                                                : 'transparent'
                                            : color(data.inputLayoutBackgroundColor, filled ? (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)') : 'transparent'),
                                border: 0,
                                borderBottom: enclosed ? 0 : `1px solid ${border}`,
                                borderRadius: rounded ? 28 : shaped ? '16px 16px 0 0' : enclosed ? 4 : filled ? '4px 4px 0 0' : undefined,
                                boxShadow: solo
                                    ? isM3 ? 'var(--md-sys-elevation-level1)' : '0 3px 1px -2px rgba(0,0,0,0.2), 0 2px 2px 0 rgba(0,0,0,0.14), 0 1px 5px 0 rgba(0,0,0,0.12)'
                                    : undefined,
                                boxSizing: 'border-box',
                                color: textColor,
                                cursor: 'pointer',
                                display: 'flex',
                                fontFamily: data.inputTextFontFamily || 'inherit',
                                height: hasDetails ? undefined : '100%',
                                minHeight: 0,
                                padding: '0 10px',
                                position: 'relative',
                                textAlign: data.inputAlignment || 'left',
                                width: '100%',
                            }}
                            {...(this.isAutocomplete ? {} : { type: 'button' as const })}
                        >
                            {outlined ? (
                                <fieldset
                                    aria-hidden="true"
                                    style={{
                                        backgroundColor: 'transparent',
                                        borderColor: outlinedBorder,
                                        borderRadius: rounded ? 28 : shaped ? '16px 16px 0 0' : 4,
                                        borderStyle: 'solid',
                                        borderWidth: this.open ? 2 : 1,
                                        bottom: -2,
                                        left: 0,
                                        margin: 0,
                                        padding: '0 8px',
                                        pointerEvents: 'none',
                                        position: 'absolute',
                                        right: 0,
                                        top: -5,
                                    }}
                                >
                                    <legend
                                        style={{
                                            fontFamily: data.inputLabelFontFamily || 'inherit',
                                            fontSize: activeLabelFontSize,
                                            height: 11,
                                            lineHeight: '11px',
                                            padding: 0,
                                            width: active && data.inputLabelText ? 'auto' : 0,
                                        }}
                                    >
                                        {active && data.inputLabelText ? (
                                            <span
                                                style={{
                                                    display: 'inline-block',
                                                    padding: '0 4px',
                                                    visibility: 'hidden',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {data.inputLabelText}
                                            </span>
                                        ) : null}
                                    </legend>
                                </fieldset>
                            ) : null}
                            {data.prepandIcon && selectedSlot !== 'prepend' ? (
                                <span style={{ flex: '0 0 auto', marginRight: 4 }}>
                                    {renderIcon(
                                        data.prepandIcon,
                                        m3c(data.prepandIconColor, 'var(--md-sys-color-on-surface-variant)', '#44739e'),
                                        num(data.prepandIconSize, 16),
                                        !!data.prepandIconColor,
                                    )}
                                </span>
                            ) : null}
                            {data.inputPrefix ? (
                                <span
                                    style={{
                                        color: m3c(data.inputAppendixColor, 'var(--md-sys-color-on-surface-variant)', textColor),
                                        fontFamily: data.inputAppendixFontFamily || undefined,
                                        fontSize: sizeCss(data.inputAppendixFontSize, 14),
                                        marginRight: 4,
                                    }}
                                >
                                    {data.inputPrefix}
                                </span>
                            ) : null}
                            {selectedIcon && selectedSlot === 'prepend' ? (
                                <span style={{ flex: '0 0 auto', marginRight: 4 }}>{selectedIcon}</span>
                            ) : null}
                            <span style={{ alignItems: 'center', display: 'flex', flex: '1 1 auto', minWidth: 0, paddingTop: active ? 11 : 0 }}>
                                {selectedIcon && selectedSlot === 'prepend-inner' ? (
                                    <span style={{ alignItems: 'center', display: 'flex', flex: '0 0 auto', marginRight: 4 }}>
                                        {selectedIcon}
                                    </span>
                                ) : null}
                                {data.inputLabelText ? (
                                    <span
                                        id={labelId}
                                        style={{
                                            color: this.open
                                                ? m3c(data.inputLabelColorSelected, 'var(--md-sys-color-primary)', legacyInkMuted(isDark))
                                                : m3c(data.inputLabelColor, 'var(--md-sys-color-on-surface-variant)', legacyInkMuted(isDark)),
                                            fontFamily: data.inputLabelFontFamily || 'inherit',
                                            fontSize: active ? activeLabelFontSize : sizeCss(data.inputLabelFontSize, 16),
                                            left: 12,
                                            position: 'absolute',
                                            top: active ? (outlined ? -4 : 1) : 9,
                                            transform: num(data.inputTranslateX, 0) || num(data.inputTranslateY, 0)
                                                ? `translate(${num(data.inputTranslateX, 0)}px, ${num(data.inputTranslateY, 0)}px)`
                                                : undefined,
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {data.inputLabelText}
                                    </span>
                                ) : null}
                                {this.isAutocomplete ? (
                                    <input
                                        aria-activedescendant={menuShown && highlighted ? `${idBase}-option-${visibleList.indexOf(highlighted)}` : undefined}
                                        aria-autocomplete="list"
                                        aria-label={hasLabel ? undefined : VisWidget.t('ariaSelectInput')}
                                        aria-labelledby={hasLabel ? labelId : undefined}
                                        aria-controls={listId}
                                        aria-expanded={menuShown}
                                        readOnly={blocked}
                                        onBlur={() => {
                                            if (this.lock.refocusing) return;
                                            if (write && this.dirty && !blocked) this.commit(writeValue(list, this.filterText ?? ''), data.oid || '');
                                            this.closeMenu();
                                        }}
                                        onChange={event => {
                                            if (blocked) return;
                                            this.filterText = event.target.value;
                                            this.dirty = true;
                                            this.hoveredValue = undefined;
                                            this.forcedOpen = false;
                                            this.open = true;
                                            this.forceUpdate();
                                        }}
                                        onPointerDown={event => {
                                            if (!locked) return;
                                            // The tap that unlocks must not focus the still-readonly field: the focus follows once it is writable.
                                            event.preventDefault();
                                            this.lock.request(opts, () => this.afterUnlock(opts));
                                        }}
                                        onClick={event => {
                                            event.stopPropagation();
                                            if (readOnly) return;
                                            if (locked) {
                                                this.lock.request(opts, () => this.afterUnlock(opts));
                                                return;
                                            }
                                            this.startInput(displayed, write);
                                        }}
                                        onFocus={() => {
                                            if (!blocked) {
                                                this.lock.hold(true, opts);
                                                this.startInput(displayed, write);
                                            }
                                        }}
                                        onKeyDown={event => !blocked && this.onAutocompleteKey(event, data, { list, visibleList, highlighted, menuShown })}
                                        placeholder={selected?.text || ''}
                                        ref={element => { this.inputRef = element; }}
                                        role="combobox"
                                        style={{
                                            background: 'transparent',
                                            border: 0,
                                            color: textColor,
                                            display: 'block',
                                            flex: '1 1 auto',
                                            fontFamily: data.inputTextFontFamily || 'inherit',
                                            fontSize: sizeCss(data.inputTextFontSize, 16),
                                            minWidth: 0,
                                            outline: 'none',
                                            padding: 0,
                                            textOverflow: 'ellipsis',
                                            width: '100%',
                                        }}
                                        type={data.inputType === 'date' || data.inputType === 'time' ? data.inputType : 'text'}
                                        value={this.filterText ?? displayed}
                                    />
                                ) : (
                                    <span
                                        style={{
                                            display: 'block',
                                            flex: '1 1 auto',
                                            fontFamily: data.inputTextFontFamily || 'inherit',
                                            fontSize: sizeCss(data.inputTextFontSize, 16),
                                            minWidth: 0,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {selected?.text || ''}
                                    </span>
                                )}
                            </span>
                            {data.inputSuffix ? (
                                <span
                                    style={{
                                        color: m3c(data.inputAppendixColor, 'var(--md-sys-color-on-surface-variant)', textColor),
                                        fontFamily: data.inputAppendixFontFamily || undefined,
                                        fontSize: sizeCss(data.inputAppendixFontSize, 14),
                                        marginLeft: 4,
                                    }}
                                >
                                    {data.inputSuffix}
                                </span>
                            ) : null}
                            {showClear ? <span aria-hidden="true" style={{ flex: '0 0 auto', width: clearSize + 8 }} /> : null}
                            {locked ? (
                                <span data-lock-icon="" style={{ alignItems: 'center', display: 'flex', flex: '0 0 auto', marginLeft: 4 }}>
                                    {lockIcon(data, 18)}
                                </span>
                            ) : null}
                            <span style={{ flex: '0 0 auto', marginLeft: 6 }}>
                                {renderIcon(
                                    data.collapseIcon || 'menu-down',
                                    m3c(data.collapseIconColor, 'var(--md-sys-color-on-surface-variant)', '#44739e'),
                                    collapseSize,
                                    !!data.collapseIconColor,
                                )}
                            </span>
                            {selectedIcon && selectedSlot === 'append-outer' ? (
                                <span style={{ flex: '0 0 auto', marginLeft: 4 }}>{selectedIcon}</span>
                            ) : null}
                        </FieldTag>
                        {showClear ? (
                            <button
                                aria-label={VisWidget.t('ariaClearInput')}
                                onClick={event => {
                                    event.stopPropagation();
                                    this.localValue = '';
                                    this.writeState(data.oid || '', '');
                                    this.filterText = undefined;
                                    this.open = !!data.openOnClear;
                                    // The plain Select's menu holds the lock; the Autocomplete is paired through focus and blur.
                                    if (!this.isAutocomplete) this.lock.hold(this.open, opts);
                                    this.forceUpdate();
                                    if (this.isAutocomplete && data.openOnClear) this.inputRef?.focus();
                                }}
                                style={{
                                    background: 'transparent',
                                    border: 0,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    padding: 2,
                                    position: 'absolute',
                                    right: clearRight,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                }}
                                type="button"
                            >
                                {renderIcon(
                                    data.clearIcon || 'close',
                                    m3c(data.clearIconColor, 'var(--md-sys-color-on-surface-variant)', '#44739e'),
                                    clearSize,
                                    !!data.clearIconColor,
                                )}
                            </button>
                        ) : null}
                    </div>
                    {hasDetails ? (
                        <div
                            className="v-text-field__details"
                            style={{ alignItems: 'center', display: 'flex', flex: '0 0 auto', justifyContent: 'flex-end', maxWidth: '100%', minHeight: 14, padding: '0 10px' }}
                        >
                            {showMessage ? (
                                <div
                                    style={{
                                        color: detailColor(data.inputMessageColor, legacyInkMuted(isDark)),
                                        flex: 1,
                                        fontFamily: data.inputMessageFontFamily || undefined,
                                        fontSize: sizeCss(data.inputMessageFontSize, 14),
                                        textAlign: 'left',
                                    }}
                                >
                                    {data.inputMessage}
                                </div>
                            ) : null}
                            {data.showInputCounter ? (
                                <div
                                    className="v-counter"
                                    style={{
                                        color: detailColor(data.inputCounterColor, legacyInkMuted(isDark)),
                                        flex: '0 1 auto',
                                        fontFamily: data.inputCounterFontFamily || undefined,
                                        fontSize: sizeCss(data.inputCounterFontSize, 14),
                                        marginLeft: 8,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {/* Entry count, not character count: for a select the list length is the
                                        number a reader can act on, and there is no maximum to count against. */}
                                    {list.length}
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                    {menu && floating ? createPortal(menu, document.body) : menu}
                </div>
                {this.lock.pad(opts, isM3, isDark)}
            </div>
        );
    }
}

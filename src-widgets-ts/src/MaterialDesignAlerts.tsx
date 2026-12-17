import React from 'react';
import type { RxWidgetInfo } from '@iobroker/types-vis-2';
import { renderIcon } from './MaterialDesignButtons';
import type { PresetValues } from './previewRegistry';
import { applyPreset, withPresets, type PreviewSample, type WidgetPreset } from './widgetPresets';
import { MAX_DYNAMIC_ITEMS, squarePreview, RenderProps, VisWidget, boundedCount, createInfo, designStyle, designStyleClasses, iconField, setStateValue, sizeCss, stateValue, sanitizeHtml, boolValue as b, numberValue as n, textValue as s } from './widgetUtils';

type Alert = { text?: string; icon?: string; backgroundColor?: string; borderColor?: string; iconColor?: string; fontColor?: string };
type Data = Record<string, unknown> & { oid?: string };
function parse(value: unknown): Alert[] | null { try { const result: unknown = JSON.parse(s(value)); return Array.isArray(result) ? result as Alert[] : null; } catch { return null; } }
const U = 'rgba(0,0,0,.2)', P = 'rgba(0,0,0,.14)', A = 'rgba(0,0,0,.12)';
const ELEV = ['none',
    `0 2px 1px -1px ${U},0 1px 1px 0 ${P},0 1px 3px 0 ${A}`,
    `0 3px 1px -2px ${U},0 2px 2px 0 ${P},0 1px 5px 0 ${A}`,
    `0 3px 3px -2px ${U},0 3px 4px 0 ${P},0 1px 8px 0 ${A}`,
    `0 2px 4px -1px ${U},0 4px 5px 0 ${P},0 1px 10px 0 ${A}`,
    `0 3px 5px -1px ${U},0 5px 8px 0 ${P},0 1px 14px 0 ${A}`,
    `0 3px 5px -1px ${U},0 6px 10px 0 ${P},0 1px 18px 0 ${A}`,
    `0 4px 5px -2px ${U},0 7px 10px 1px ${P},0 2px 16px 1px ${A}`,
    `0 5px 5px -3px ${U},0 8px 10px 1px ${P},0 3px 14px 2px ${A}`,
    `0 5px 6px -3px ${U},0 9px 12px 1px ${P},0 3px 16px 2px ${A}`,
    `0 6px 6px -3px ${U},0 10px 14px 1px ${P},0 4px 18px 3px ${A}`,
    `0 6px 7px -4px ${U},0 11px 15px 1px ${P},0 4px 20px 3px ${A}`,
    `0 7px 8px -4px ${U},0 12px 17px 2px ${P},0 5px 22px 4px ${A}`,
    `0 7px 8px -4px ${U},0 13px 19px 2px ${P},0 5px 24px 4px ${A}`,
    `0 7px 9px -4px ${U},0 14px 21px 2px ${P},0 5px 26px 4px ${A}`,
    `0 8px 9px -5px ${U},0 15px 22px 2px ${P},0 6px 28px 5px ${A}`,
    `0 8px 10px -5px ${U},0 16px 24px 2px ${P},0 6px 30px 5px ${A}`,
    `0 8px 11px -5px ${U},0 17px 26px 2px ${P},0 6px 32px 5px ${A}`,
    `0 9px 11px -5px ${U},0 18px 28px 2px ${P},0 7px 34px 6px ${A}`,
    `0 9px 12px -6px ${U},0 19px 29px 2px ${P},0 7px 36px 6px ${A}`,
    `0 10px 13px -6px ${U},0 20px 31px 3px ${P},0 8px 38px 7px ${A}`,
    `0 10px 13px -6px ${U},0 21px 33px 3px ${P},0 8px 40px 7px ${A}`,
    `0 10px 14px -6px ${U},0 22px 35px 3px ${P},0 8px 42px 7px ${A}`,
    `0 11px 14px -7px ${U},0 23px 36px 3px ${P},0 9px 44px 8px ${A}`,
    `0 11px 15px -7px ${U},0 24px 38px 3px ${P},0 9px 46px 8px ${A}`];
const elevation = (value: unknown): string | undefined => { const level = Math.max(0, Math.min(24, Math.round(Number(value) || 0))); return level ? ELEV[level] : undefined; };
const attrs: RxWidgetInfo['visAttrs'] = [
    { name: 'common', fields: [{ name: 'oid', label: 'oid', type: 'id' }, { name: 'showMaxAlerts', label: 'showMaxAlerts', type: 'number', default: 3 }, { name: 'minScreenResolution', label: 'minScreenResolution', type: 'number' }, { name: 'showAlertCount', label: 'showAlertCount', type: 'checkbox' }, { name: 'showClearAllButton', label: 'showClearAllButton', type: 'checkbox' }] },
    { name: 'alertLayout', label: 'group_alertLayout', fields: [{ name: 'alertLayouts', label: 'alertLayouts', type: 'select', options: ['normal', 'outlined', 'tile'], default: 'normal' }, { name: 'alertDense', label: 'alertDense', type: 'checkbox', default: true }, { name: 'alertElevation', label: 'alertElevation', type: 'slider', min: 0, max: 24, step: 1, default: 1 }, { name: 'alertMarginBottom', label: 'alertMarginBottom', type: 'number', default: 16 }, { name: 'alertBorderLayout', label: 'alertBorderLayout', type: 'select', options: ['none', 'top', 'right', 'left', 'bottom'], default: 'none' }, { name: 'alertFontSize', label: 'alertFontSize', type: 'number' }, { name: 'alertFontFamily', label: 'alertFontFamily', type: 'fontname' }, { name: 'alertIconSize', label: 'alertIconSize', type: 'number' }, iconField('closeIcon', 'closeIcon', 'close-circle-outline'), { name: 'closeIconColor', label: 'closeIconColor', type: 'color' }, { name: 'closeIconPressColor', label: 'closeIconPressColor', type: 'color' }] },
];
export const alertsPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetAlertsStandard', description: 'presetAlertsStandardDesc', values: { alertLayouts: null, alertDense: null, alertElevation: null, alertBorderLayout: null } },
    { id: 'outlined', label: 'presetAlertsOutlined', description: 'presetAlertsOutlinedDesc', values: { alertLayouts: 'outlined', alertElevation: 0 } },
    { id: 'stripe', label: 'presetAlertsStripe', description: 'presetAlertsStripeDesc', values: { alertBorderLayout: 'left' } },
    { id: 'tile', label: 'presetAlertsTile', description: 'presetAlertsTileDesc', values: { alertLayouts: 'tile' } },
    { id: 'roomy', label: 'presetAlertsRoomy', description: 'presetAlertsRoomyDesc', values: { alertDense: false } },
];

// None: in the editor the widget already draws two example alerts while it has none.
export const alertsSample: PreviewSample = { data: {} };

export default class MaterialDesignAlerts extends VisWidget {
    // Which close button is held down — `closeIconPressColor` needs the pressed state.
    private pressedIndex = -1;
    static getWidgetInfo(): RxWidgetInfo { return { ...withPresets(createInfo('tplVis2-materialdesign-Alerts', 'Alerts', attrs, ['alertLayout']), alertsPresets, alertsSample, 'alerts'), visPrev: squarePreview('F0026'), visDefaultStyle: { width: 150, height: 38 } }; }
    getWidgetInfo(): RxWidgetInfo { return MaterialDesignAlerts.getWidgetInfo(); }
    renderWidgetBody(props: RenderProps): React.JSX.Element {
        super.renderWidgetBody(props);
        return this.renderBody(this.state.rxData as unknown as Data);
    }

    renderPreview(values: PresetValues): React.JSX.Element {
        return this.renderBody(applyPreset(this.state.rxData as unknown as Data, values));
    }

    private renderBody(data: Data): React.JSX.Element {
        const raw = stateValue(this.state, s(data.oid));
        const parsed = parse(raw);
        const isM3 = designStyle(data) === 'material3';
        // The parse failure is the one genuinely semantic error state here, so M3 uses the error role.
        const errorColor = isM3 ? 'var(--md-sys-color-error)' : 'red';
        const stored = parsed ?? (raw === undefined || raw === null || raw === '' ? [] : [{ text: 'Error in JSON string', borderColor: errorColor, icon: 'alert-box', iconColor: errorColor }]);
        const examples = this.props.editMode && stored.length === 0;
        const alerts: Alert[] = examples ? [{ text: VisWidget.t('alertsExample'), icon: 'information-outline' }, { text: VisWidget.t('alertsExample'), icon: 'alert-outline' }] : stored;
        const shown = alerts.slice(0, boundedCount(data.showMaxAlerts, 3) || MAX_DYNAMIC_ITEMS);
        // The editor never writes the state: neither the examples nor real alerts are closed there.
        const writable = parsed && !this.props.editMode ? parsed : undefined;
        const close = (index: number): void => { if (!writable) return; writable.splice(index, 1); setStateValue(this.props, s(data.oid), JSON.stringify(writable)); };
        const border = s(data.alertBorderLayout);
        const dense = b(data.alertDense, true);
        const stripe = 6; const padV = dense ? 8 : 16; const padH = 16;
        const hideBelow = n(data.minScreenResolution);
        const scopeClass = `mdw-alerts-${String(this.props.id || 'x').replace(/[^\w-]/g, '')}`;
        const outlined = s(data.alertLayouts) === 'outlined';
        // Per side only: next to side properties that can be undefined, a `border` shorthand did not survive in the browser.
        const side = (name: string, alert: Alert): string | undefined => border === name ? `${stripe}px solid ${s(alert.borderColor) || 'currentColor'}` : outlined ? `1px solid ${isM3 ? 'var(--md-sys-color-outline-variant)' : 'currentColor'}` : undefined;
        const count = examples ? alerts.length : parsed?.length ?? 0;
        const inkColor = isM3 ? 'var(--md-sys-color-on-surface)' : undefined;
        const header = (b(data.showAlertCount) || b(data.showClearAllButton)) && count > 0
            ? <div className="materialdesign-alerts-header" style={{ alignItems: 'center', color: inkColor, display: 'flex', fontFamily: s(data.alertFontFamily, 'inherit'), fontSize: sizeCss(data.alertFontSize, 14), gap: 8, justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="materialdesign-alerts-count">{b(data.showAlertCount) ? `${VisWidget.t('alertsCount')}: ${count}` : null}</span>
                {b(data.showClearAllButton) ? <button className="materialdesign-alerts-clear-all" onClick={() => { if (writable) setStateValue(this.props, s(data.oid), '[]'); }} style={{ background: 'transparent', border: 0, color: s(data.closeIconColor, isM3 ? 'var(--md-sys-color-primary)' : '#44739e'), cursor: 'pointer', font: 'inherit', fontWeight: 500, padding: '4px 8px' }} type="button">{VisWidget.t('alertsClearAll')}</button> : null}
            </div>
            : null;
        return <div className={`materialdesign-widget materialdesign-alerts ${scopeClass}${isM3 ? ` ${designStyleClasses(data, this.isDarkTheme())}` : ''}`} style={{ height: '100%', overflow: 'visible', pointerEvents: 'none', width: '100%' }}>{hideBelow > 0 ? <style>{`@media (max-width:${hideBelow - 1}px){.${scopeClass}{display:none!important}}`}</style> : null}<div className="materialdesign-vuetify-alerts" role="status" aria-live="polite" style={{ pointerEvents: 'auto', width: '100%' }}>{header}{shown.map((alert, index) => <div className={`v-alert ${s(data.alertLayouts, 'normal') === 'outlined' ? 'v-alert--outlined' : ''} ${s(data.alertLayouts) === 'tile' ? 'v-alert--tile' : ''}`} key={index} style={{ alignItems: 'center', color: s(alert.fontColor, isM3 ? 'var(--md-sys-color-on-surface)' : ''), background: s(alert.backgroundColor, isM3 && !outlined ? 'var(--md-sys-color-surface-container)' : ''), borderRadius: s(data.alertLayouts) === 'tile' ? 0 : 4, borderBottom: side('bottom', alert), borderLeft: side('left', alert), borderRight: side('right', alert), borderTop: side('top', alert), boxShadow: elevation(data.alertElevation), display: 'flex', fontFamily: s(data.alertFontFamily, 'inherit'), fontSize: sizeCss(data.alertFontSize, 16), marginBottom: n(data.alertMarginBottom, 16), minHeight: dense ? undefined : 48, paddingBottom: padV - (border === 'bottom' ? stripe : 0), paddingLeft: padH - (border === 'left' ? stripe : 0), paddingRight: padH - (border === 'right' ? stripe : 0), paddingTop: padV - (border === 'top' ? stripe : 0) }}><span className="materialdesign-v-alerts-prepend" style={{ display: 'inline-flex', marginRight: 12 }}>{alert.icon ? renderIcon(alert.icon, s(alert.iconColor, isM3 ? 'var(--md-sys-color-on-surface-variant)' : ''), n(data.alertIconSize, 24), !!alert.iconColor) : null}</span><label className="materialdesign-v-alert-text" style={{ color: s(alert.fontColor, isM3 ? 'var(--md-sys-color-on-surface)' : ''), flex: 1 }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(s(alert.text)) }} /><button aria-label={VisWidget.t('ariaCloseAlert')} className="materialdesign-icon-button v-alert-materialdesign-icon-button" onClick={() => close(index)} onPointerCancel={() => { this.pressedIndex = -1; this.forceUpdate(); }} onPointerDown={() => { this.pressedIndex = index; this.forceUpdate(); }} onPointerLeave={() => { if (this.pressedIndex === index) { this.pressedIndex = -1; this.forceUpdate(); } }} onPointerUp={() => { this.pressedIndex = -1; this.forceUpdate(); }} style={{ background: 'transparent', border: 0, cursor: 'pointer', height: 30, width: 30 }} type="button">{renderIcon(s(data.closeIcon, 'close-circle-outline'), (this.pressedIndex === index && s(data.closeIconPressColor)) || s(data.closeIconColor, isM3 ? 'var(--md-sys-color-on-surface-variant)' : '#44739e'), 20, true)}</button></div>)}</div></div>;
    }
}

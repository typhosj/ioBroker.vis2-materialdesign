import React from 'react';

import type { RxWidgetInfo, VisRxWidgetProps } from '@iobroker/types-vis-2';

import { squarePreview, BaseRxData, RenderProps, VisWidget, createInfo, designStyle, designStyleClasses, iconField } from './widgetUtils';
import { m3ColorExplicit, renderIcon } from './MaterialDesignButtons';
import type { PresetValues } from './previewRegistry';
import { applyPreset, withPresets, withSamples, type PreviewSample, type WidgetPreset } from './widgetPresets';

interface IconData extends BaseRxData {
    mdwIcon?: string;
    mdwIconSize?: number;
    mdwIconColor?: string;
}

const attrs: RxWidgetInfo['visAttrs'] = [
    {
        name: 'common',
        fields: [
            iconField('mdwIcon', 'mdwIcon', 'material-design'),
            { name: 'mdwIconSize', label: 'mdwIconSize', type: 'number' },
            { name: 'mdwIconColor', label: 'mdwIconColor', type: 'color' },
        ],
    },
];

export const iconPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetIconStandard', description: 'presetIconStandardDesc', values: { mdwIconSize: null } },
    { id: 'small', label: 'presetIconSmall', description: 'presetIconSmallDesc', values: { mdwIconSize: 24 } },
    { id: 'medium', label: 'presetIconMedium', description: 'presetIconMediumDesc', values: { mdwIconSize: 36 } },
];

export const iconSample: PreviewSample = { data: { mdwIcon: 'lightbulb-outline' } };

export default class MaterialDesignIcon extends VisWidget {
    constructor(props: VisRxWidgetProps) {
        super(props);
    }

    static getWidgetInfo(): RxWidgetInfo {
        return {
            ...withPresets(createInfo('tplVis2-materialdesign-Icon', 'Icon', attrs), iconPresets, iconSample, 'icon'),
            visPrev: squarePreview('F0976'),
            visDefaultStyle: {
                width: 50,
                height: 50,
            },
        };
    }

    getWidgetInfo(): RxWidgetInfo {
        return MaterialDesignIcon.getWidgetInfo();
    }

    renderWidgetBody(props: RenderProps): React.JSX.Element {
        super.renderWidgetBody(props);
        return this.renderBody(this.state.rxData);
    }

    renderPreview(values: PresetValues): React.JSX.Element {
        return this.renderBody(withSamples(applyPreset(this.state.rxData as IconData, values), iconSample));
    }

    private renderBody(data: IconData): React.JSX.Element {
        const isM3 = designStyle(data as unknown as Record<string, unknown>) === 'material3';
        const iconColor = isM3 && !m3ColorExplicit(data.mdwIconColor) ? 'var(--md-sys-color-primary)' : data.mdwIconColor || '#44739e';
        const icon = renderIcon(data.mdwIcon || 'material-design', iconColor, Number(data.mdwIconSize) || 50);

        return (
            <div
                className={`materialdesign-widget materialdesign-icon${isM3 ? ` ${designStyleClasses(data as unknown as Record<string, unknown>, this.isDarkTheme())}` : ''}`}
                style={{
                    alignItems: 'center',
                    display: 'flex',
                    height: '100%',
                    justifyContent: 'center',
                    width: '100%',
                }}
            >
                {icon}
            </div>
        );
    }
}

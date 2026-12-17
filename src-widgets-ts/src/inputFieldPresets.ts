import type { WidgetPreset } from './widgetPresets';

// Shared by Input, Select and Autocomplete: every key exists in all three. `showInputCounter` stays
// out, its default differs between Input and Select.
export const inputFieldPresets: readonly WidgetPreset[] = [
    { id: 'standard', label: 'presetInputStandard', description: 'presetInputStandardDesc', values: { inputLayout: null, inputTextFontSize: null, inputLabelFontSize: null } },
    { id: 'outlined', label: 'presetInputOutlined', description: 'presetInputOutlinedDesc', values: { inputLayout: 'outlined' } },
    { id: 'filled', label: 'presetInputFilled', description: 'presetInputFilledDesc', values: { inputLayout: 'filled' } },
    { id: 'search', label: 'presetInputSearch', description: 'presetInputSearchDesc', values: { inputLayout: 'solo-rounded' } },
    { id: 'compact', label: 'presetInputCompact', description: 'presetInputCompactDesc', values: { inputTextFontSize: 14, inputLabelFontSize: 12 } },
];

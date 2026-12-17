import type { RxWidgetInfo } from '@iobroker/types-vis-2';
import { squarePreview } from './widgetUtils';

import MaterialDesignSelect from './MaterialDesignSelect';

export default class MaterialDesignAutocomplete extends MaterialDesignSelect {
    protected isAutocomplete = true;

    static getWidgetInfo(): RxWidgetInfo {
        const select = MaterialDesignSelect.getWidgetInfo();
        // `inputType` only belongs here: a select has nothing to type into, the autocomplete does.
        const ownFields = [
            { name: 'inputMode', label: 'inputMode', type: 'select' as const, options: ['write', 'select'], default: 'write' },
            { name: 'inputType', label: 'inputType', type: 'select' as const, options: ['text', 'date', 'time'], default: 'text' },
            { name: 'autocompleteMinChars', label: 'autocompleteMinChars', type: 'number' as const, default: 0, min: 0 },
        ];
        // The preset field stays the first of the group.
        const attrs = select.visAttrs?.map(group => group.name === 'common' ? { ...group, fields: [...group.fields.filter(field => 'presets' in field), ...ownFields, ...group.fields.filter(field => !('presets' in field))] } : group);
        return { ...select, id: 'tplVis2-materialdesign-Autocomplete', visName: 'Autocomplete', visHelp: 'widgetHelp_Autocomplete', visAttrs: attrs, visPrev: squarePreview('F13B8') };
    }

    getWidgetInfo(): RxWidgetInfo { return MaterialDesignAutocomplete.getWidgetInfo(); }
}

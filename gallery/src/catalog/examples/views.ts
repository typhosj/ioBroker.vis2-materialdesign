import type { Example, FamilyExamples } from '../example';

const D = '0_userdata.0.demo.';
const BUTTON = { width: 160, height: 48 };
const PICKER = { width: 240, height: 56 };

const typical = (en: string, de: string): Pick<Example, 'id' | 'label' | 'purpose'> => ({ id: 'typical', label: { en: 'Typical', de: 'Typisch' }, purpose: { en, de } });
const text = (id: string, en: string, de: string, pen: string, pde: string): Pick<Example, 'id' | 'label' | 'purpose'> => ({ id, label: { en, de }, purpose: { en: pen, de: pde } });

// The demo views are 300 px wide and of different heights: lights 220, media 200, climate 300.
const rooms = { countViews: 3, View0: 'demo-lights', View1: 'demo-media', View2: 'demo-climate', desktopGaps: 16 };
// Below 1024 px the tablet value applies, so a wide stage and a narrow window show the same columns.
const columns = (count: number) => ({ countCols: count, tabletLandscapeCols: count });
const spans = (index: number, span: number) => ({ [`viewColSpan${index}`]: span, [`tabletGridLandscapeColSpan${index}`]: span });

const viewPicker = { module: 'MaterialDesignSelect', size: PICKER, data: { oid: `${D}general.viewName`, inputLayout: 'outlined', inputLabelText: 'Shown view', listDataMethod: 'valueList', valueList: 'demo-lights;demo-climate;demo-media', valueListLabels: 'Lights;Climate;Media', valueListIcons: 'lightbulb;thermometer;music' } };
const indexPicker = { module: 'MaterialDesignSelect', size: PICKER, data: { oid: `${D}general.view`, inputLayout: 'outlined', inputLabelText: 'Shown view', listDataMethod: 'valueList', valueList: '0;1;2', valueListLabels: 'Lights;Climate;Media', valueListIcons: 'lightbulb;thermometer;music' } };
const flagSwitch = { module: 'MaterialDesignSwitch', size: { width: 220, height: 48 }, data: { oid: `${D}general.flag`, labelFalse: 'Show media', labelTrue: 'Media shown' } };
const playingSwitch = { module: 'MaterialDesignSwitch', size: { width: 220, height: 48 }, data: { oid: `${D}media.playing`, labelFalse: 'Music stopped', labelTrue: 'Music playing' } };

const media = { buttontext: 'Media', image: 'music', contains_view: 'demo-media', title: 'Media', dialogMaxWidth: '360px', viewHeight: '220px' };
const page = { buttontext: 'Open page', image: 'web', src: './iframe-demo.html', title: 'iFrame demo', dialogMaxWidth: '640px', viewHeight: '320px' };
const eight = { oid: `${D}general.view`, count: 3, contains_view_0: 'demo-lights', contains_view_1: 'demo-climate', contains_view_2: 'demo-media' };

export const views: FamilyExamples = {
    MaterialDesignDialogView: [
        { ...typical('A button opens a room view in a dialog and keeps the page uncluttered.', 'Ein Knopf öffnet eine Raumansicht im Dialog und hält die Seite aufgeräumt.'), size: BUTTON, data: media },
        { ...text('outlined', 'Outlined button', 'Umrandeter Knopf', 'Less weight beside the filled buttons of a view.', 'Weniger Gewicht neben den gefüllten Knöpfen einer Ansicht.'), size: BUTTON, data: { ...media, buttonStyle: 'outlined' } },
        { ...text('icon', 'Icon button', 'Icon-Knopf', 'A round icon button for a tight spot, the title names the dialog.', 'Ein runder Icon-Knopf für wenig Platz, der Titel nennt den Dialog.'), size: { width: 48, height: 48 }, data: { ...media, buttonStyle: 'icon' } },
        { ...text('by-state', 'Opened by a data point', 'Per Datenpunkt geöffnet', 'No button of its own: a script or the switch beside it sets the flag; closing writes false back.', 'Kein eigener Knopf: ein Skript oder der Schalter daneben setzt den Merker; Schließen schreibt false zurück.'), size: BUTTON, data: { ...media, showDialogMethod: 'datapoint', showDialogOid: `${D}general.flag` }, companion: flagSwitch },
    ],
    MaterialDesignDialogIFrame: [
        { ...typical('Shows a web page, such as a weather radar or a camera, in a dialog.', 'Zeigt eine Webseite, etwa ein Wetterradar oder eine Kamera, in einem Dialog.'), size: BUTTON, data: page },
        { ...text('fullscreen', 'Full screen', 'Vollbild', 'Below the set window width the dialog fills the screen; set high, as here, it always does.', 'Unter der eingestellten Fensterbreite füllt der Dialog den Bildschirm; hoch gesetzt wie hier immer.'), size: BUTTON, data: { ...page, buttontext: 'Full screen', image: 'fullscreen', buttonStyle: 'outlined', fullscreenResolutionLower: 100000 } },
    ],
    MaterialDesignMasonryViews: [
        { ...typical('Room tiles in two columns; a short tile lets the next one move up, so nothing leaves a gap.', 'Raumkacheln in zwei Spalten; unter einer kurzen Kachel rückt die nächste nach, so bleibt keine Lücke.'), size: { width: 'fill', height: 470 }, data: { ...rooms, ...columns(2) } },
        { ...text('three-columns', 'Three columns', 'Drei Spalten', 'On a wide screen every tile gets a column of its own, aligned at the top.', 'Auf einem breiten Bildschirm bekommt jede Kachel eine eigene Spalte, oben ausgerichtet.'), size: { width: 'fill', height: 320 }, data: { ...rooms, ...columns(3) } },
        { ...text('phone', 'On a phone', 'Auf dem Handy', 'Up to 393 px the tiles stack in one column on their own.', 'Bis 393 px stehen die Kacheln von selbst in einer Spalte untereinander.'), size: { width: 360, height: 470 }, data: { ...rooms, ...columns(2), countViews: 2 } },
        { ...text('by-state', 'Tile shown by a state', 'Kachel per Datenpunkt', 'The media tile only appears while music plays; the switch beside starts the music.', 'Die Medien-Kachel erscheint nur, während Musik läuft; der Schalter daneben startet die Musik.'), size: { width: 'fill', height: 470 }, data: { ...rooms, ...columns(2), visibilityOid1: `${D}media.playing`, visibilityConditionValue1: 'true' }, states: { [`${D}media.playing`]: false }, companion: playingSwitch },
    ],
    MaterialDesignGridViews: [
        { ...typical('Three room tiles in a 12-column grid, four columns each.', 'Drei Raumkacheln im 12er-Raster, je vier Spalten breit.'), size: { width: 'fill', height: 330 }, data: { ...rooms, viewColSpan: 4, tabletGridLandscapeColSpan: 4 } },
        { ...text('spans', 'Wide and narrow', 'Breit und schmal', 'Spans of 8 and 4 fill the first row, the third tile spans all 12 and starts a new one.', 'Spannweiten 8 und 4 füllen die erste Zeile, die dritte Kachel belegt alle 12 und beginnt eine neue.'), size: { width: 'fill', height: 540 }, data: { ...rooms, ...spans(0, 8), ...spans(1, 4), ...spans(2, 12), viewVertAlignment: 'flex-start' } },
    ],
    MaterialDesignAdvancedViewInWidget: [
        { ...typical('Shows the view whose name the state holds; the field beside it writes the name.', 'Zeigt die View, deren Namen der Datenpunkt enthält; das Feld daneben schreibt den Namen.'), size: { width: 'fill', height: 320 }, data: { oid: `${D}general.viewName` }, companion: viewPicker },
        { ...text('no-view', 'No view selected', 'Keine View gewählt', 'An empty state shows a message; with hide error message the widget stays empty instead.', 'Ein leerer Datenpunkt zeigt eine Meldung; mit Fehlermeldung ausblenden bleibt das Widget stattdessen leer.'), size: { width: 'fill', height: 120 }, data: { oid: `${D}general.viewName` }, states: { [`${D}general.viewName`]: '' } },
    ],
    MaterialDesignAdvancedViewInWidget8: [
        { ...typical('Shows one of the listed views by number, as written by a Top App Bar menu.', 'Zeigt eine der aufgeführten Views nach Nummer, wie sie ein Top-App-Bar-Menü schreibt.'), size: { width: 'fill', height: 320 }, data: eight, companion: indexPicker },
        { ...text('second', 'Second view', 'Zweite View', 'Counting starts at 0, so the value 1 shows the second view of the list.', 'Gezählt wird ab 0, der Wert 1 zeigt also die zweite View der Liste.'), size: { width: 'fill', height: 320 }, data: eight, states: { [`${D}general.view`]: 1 } },
    ],
};

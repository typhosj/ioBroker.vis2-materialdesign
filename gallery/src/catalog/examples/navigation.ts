import type { Example, FamilyExamples } from '../example';

const D = '0_userdata.0.demo.';
// The widget box has to be as tall as the drawer; the empty rest lets clicks through.
const BAR = { width: 'fill' as const, height: 400 };

const typical = (en: string, de: string): Pick<Example, 'id' | 'label' | 'purpose'> => ({ id: 'typical', label: { en: 'Typical', de: 'Typisch' }, purpose: { en, de } });
const text = (id: string, en: string, de: string, pen: string, pde: string): Pick<Example, 'id' | 'label' | 'purpose'> => ({ id, label: { en, de }, purpose: { en: pen, de: pde } });

// Depth-first numbers written to the state: 0 Overview, 1 Living room, 2 Light, 3 Heating, 4 Kitchen, 5 Bathroom.
const menu = {
    oid: `${D}general.view`, selectedItemName_oid: `${D}general.viewName`, navItemCount: 4, headerLabel: 'Home', titleDistanceBetweenTextAndImage: 10,
    labels0: 'Overview', iconDrawer0: 'home',
    labels1: 'Living room', iconDrawer1: 'sofa', submenus1: '[{"text":"Light","icon":"lightbulb"},{"text":"Heating","icon":"radiator"}]',
    labels2: 'Kitchen', iconDrawer2: 'fridge',
    labels3: 'Bathroom', iconDrawer3: 'shower',
};

export const navigation: FamilyExamples = {
    MaterialDesignTopAppBar: [
        { ...typical('Bar with the selected room as title; the menu button slides the drawer over the view.', 'Leiste mit dem gewählten Raum als Titel; der Menüknopf schiebt die Schublade über die Ansicht.'), size: BAR, data: { ...menu } },
        { ...text('permanent', 'Permanent drawer', 'Feste Schublade', 'The drawer stays open beside the bar, for a wall tablet in landscape.', 'Die Schublade bleibt neben der Leiste offen, für ein Wandtablet im Querformat.'), size: BAR, data: { ...menu, drawerLayout: 'permanent' } },
        { ...text('horizontal', 'Entries in the bar', 'Einträge in der Leiste', 'The rooms stand in the bar, a submenu opens below its entry. Below 600 px it falls back to the menu button.', 'Die Räume stehen in der Leiste, ein Untermenü öffnet sich unter seinem Eintrag. Unter 600 px gibt es wieder den Menüknopf.'), size: BAR, data: { ...menu, drawerLayout: 'horizontal', permanentIfResolutionHigherThan: 600 } },
        { ...text('icons-only', 'Icons only', 'Nur Symbole', 'A narrow drawer with icons only keeps the view wide.', 'Eine schmale Schublade nur mit Symbolen lässt der Ansicht die Breite.'), size: BAR, data: { ...menu, drawerLayout: 'permanent', drawerWidth: 80, showHeader: false, showLabels: false, showSubItemsLabels: false, listItemAlignment: 'center', listSubItemAlignment: 'center' } },
        { ...text('submenu-in-place', 'Submenu in place of the list', 'Untermenü statt der Liste', 'A submenu replaces the list, with a row back to the parent; needs no room for indents.', 'Ein Untermenü ersetzt die Liste, mit einer Zeile zurück zum Eintrag darüber; braucht keinen Platz für Einrückungen.'), size: BAR, data: { ...menu, drawerLayout: 'permanent', subMenuMode: 'slide' }, states: { [`${D}general.view`]: 2 } },
        { ...text('headers-dividers', 'Headers and dividers', 'Überschriften und Trenner', 'Floors as headers and a divider below the overview group a longer menu.', 'Etagen als Überschriften und ein Trenner unter der Übersicht gliedern ein längeres Menü.'), size: BAR, data: { ...menu, drawerLayout: 'permanent', dividers0: true, headers1: 'Ground floor', headers3: 'Upper floor' } },
        { ...text('menu-right', 'Menu on the right', 'Menü rechts', 'Button and drawer on the right edge, where the ioBroker app leaves the corner free.', 'Knopf und Schublade am rechten Rand, wo die ioBroker-App die Ecke frei lässt.'), size: BAR, data: { ...menu, drawerPosition: 'right' } },
        { ...text('dense-own-colors', 'Dense, own colors', 'Kompakt, eigene Farben', 'A 48 px bar in the house color with a fixed title.', 'Eine 48-px-Leiste in der Hausfarbe mit festem Titel.'), size: BAR, data: { ...menu, topAppBarLayout: 'dense', titleTopAppBar: 'My home', showSelectedItemAsTitle: false, colorTopAppBarBackground: '#00696d', colorTopAppBarTitle: '#ffffff', topAppBarIconColor: '#ffffff', colorDrawerHeaderBackground: '#00696d' } },
        { ...text('menu-button-only', 'Menu button only', 'Nur Menüknopf', 'No bar, only the button floats over the view.', 'Keine Leiste, nur der Knopf schwebt über der Ansicht.'), size: BAR, data: { ...menu, showOnlyMenuButton: true } },
    ],
};

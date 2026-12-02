// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {gettext as _, ngettext} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {celsiusFromTemperatureDifference, wholeTemperatureDifference} from '../lib/units.js';

const COORDINATE_DIGITS = 4;
const COORDINATE_STEP = 0.01;
const REFRESH_INTERVALS = [15, 30, 60];
const THRESHOLD_MIN_CELSIUS = 1;
const THRESHOLD_MAX_CELSIUS = 10;

function addComboRow(group, title, labels, values, currentValue, saveValue) {
    const row = new Adw.ComboRow({
        title,
        model: Gtk.StringList.new(labels),
        selected: Math.max(0, values.indexOf(currentValue)),
    });
    row.connect('notify::selected', () => saveValue(values[row.selected]));
    group.add(row);
    return row;
}

function addStringComboRow(group, settings, key, title, labels, values) {
    return addComboRow(group, title, labels, values, settings.get_string(key), value => settings.set_string(key, value));
}

function addCoordinateRow(group, settings, key, title, limit) {
    const row = new Adw.SpinRow({
        title,
        digits: COORDINATE_DIGITS,
        adjustment: new Gtk.Adjustment({lower: -limit, upper: limit, step_increment: COORDINATE_STEP, page_increment: 1}),
    });
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
}

function addThresholdRow(group, settings) {
    const row = new Adw.SpinRow({
        digits: 0,
        snap_to_ticks: true,
        adjustment: new Gtk.Adjustment({step_increment: 1, page_increment: 1}),
    });
    const displayValue = celsius => wholeTemperatureDifference(celsius, settings.get_string('temperature-unit'));

    const updateFromSettings = () => {
        const unit = settings.get_string('temperature-unit');
        row.adjustment.configure(displayValue(settings.get_double('compare-threshold')),
            displayValue(THRESHOLD_MIN_CELSIUS), displayValue(THRESHOLD_MAX_CELSIUS), 1, 1, 0);
        row.title = _('Ignore changes under (%s)').format(unit === 'fahrenheit' ? _('°F') : _('°C'));
    };
    updateFromSettings();

    row.connect('notify::value', () => {
        if (row.value === displayValue(settings.get_double('compare-threshold')))
            return;
        const celsius = celsiusFromTemperatureDifference(row.value, settings.get_string('temperature-unit'));
        settings.set_double('compare-threshold', Math.min(THRESHOLD_MAX_CELSIUS, Math.max(THRESHOLD_MIN_CELSIUS, celsius)));
    });
    settings.connect('changed::temperature-unit', updateFromSettings);

    settings.bind('compare-enabled', row, 'sensitive', Gio.SettingsBindFlags.GET);
    group.add(row);
}

export const GeneralPage = GObject.registerClass(
class GeneralPage extends Adw.PreferencesPage {
    constructor(settings) {
        super({title: _('General'), icon_name: 'preferences-system-symbolic'});

        const locationGroup = new Adw.PreferencesGroup({title: _('Location')});
        this.add(locationGroup);

        const nameRow = new Adw.EntryRow({show_apply_button: true, text: settings.get_string('location-name')});
        const updateNameHint = () => {
            if (nameRow.text === '') {
                nameRow.title = _('Name required');
                nameRow.add_css_class('error');
            } else {
                nameRow.title = _('Name');
                nameRow.remove_css_class('error');
            }
        };
        nameRow.connect('changed', updateNameHint);
        nameRow.connect('apply', () => settings.set_string('location-name', nameRow.text.trim()));
        updateNameHint();
        locationGroup.add(nameRow);

        addCoordinateRow(locationGroup, settings, 'latitude', _('Latitude'), 90);
        addCoordinateRow(locationGroup, settings, 'longitude', _('Longitude'), 180);

        const unitsGroup = new Adw.PreferencesGroup({title: _('Units')});
        this.add(unitsGroup);

        addStringComboRow(unitsGroup, settings, 'temperature-unit', _('Temperature'),
            [_('°C'), _('°F')], ['celsius', 'fahrenheit']);
        addStringComboRow(unitsGroup, settings, 'wind-unit', _('Wind speed'),
            [_('km/h'), _('m/s'), _('mph'), _('kn')], ['kmh', 'ms', 'mph', 'kn']);
        addStringComboRow(unitsGroup, settings, 'precipitation-unit', _('Precipitation'),
            [_('mm'), _('in')], ['mm', 'inch']);

        const compareGroup = new Adw.PreferencesGroup({title: _('Compare with yesterday')});
        this.add(compareGroup);

        const compareSwitch = new Adw.SwitchRow({title: _('Show comparison')});
        settings.bind('compare-enabled', compareSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        compareGroup.add(compareSwitch);

        const metricRow = addStringComboRow(compareGroup, settings, 'compare-metric', _('Compare using'),
            [_('Feels like'), _('Actual')], ['apparent', 'actual']);
        settings.bind('compare-enabled', metricRow, 'sensitive', Gio.SettingsBindFlags.GET);
        addThresholdRow(compareGroup, settings);

        const dataGroup = new Adw.PreferencesGroup({title: _('Data')});
        this.add(dataGroup);

        addComboRow(dataGroup, _('Refresh every'),
            REFRESH_INTERVALS.map(minutes => ngettext('%d minute', '%d minutes', minutes).format(minutes)),
            REFRESH_INTERVALS,
            settings.get_uint('refresh-interval'),
            value => settings.set_uint('refresh-interval', value));
    }
});

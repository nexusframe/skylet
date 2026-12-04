// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {gettext as _, ngettext} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {celsiusFromTemperatureDifference, wholeTemperatureDifference} from '../lib/units.js';
import {addLinkRow} from './aboutPage.js';
import {LocationDialog} from './locationDialog.js';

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

function addTemperatureUnitRow(group, settings) {
    const row = new Adw.ActionRow({title: _('Temperature')});
    const toggleBox = new Gtk.Box({css_classes: ['linked'], valign: Gtk.Align.CENTER});
    // Translators: Temperature unit symbols: degrees Celsius and degrees Fahrenheit
    const [celsiusLabel, fahrenheitLabel] = [_('°C'), _('°F')];
    const celsiusButton = new Gtk.ToggleButton({label: celsiusLabel});
    const fahrenheitButton = new Gtk.ToggleButton({label: fahrenheitLabel, group: celsiusButton});
    toggleBox.append(celsiusButton);
    toggleBox.append(fahrenheitButton);

    const isFahrenheit = settings.get_string('temperature-unit') === 'fahrenheit';
    celsiusButton.active = !isFahrenheit;
    fahrenheitButton.active = isFahrenheit;

    celsiusButton.connect('toggled', () => {
        if (celsiusButton.active)
            settings.set_string('temperature-unit', 'celsius');
    });
    fahrenheitButton.connect('toggled', () => {
        if (fahrenheitButton.active)
            settings.set_string('temperature-unit', 'fahrenheit');
    });

    row.add_suffix(toggleBox);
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
        // Translators: %s is the temperature unit symbol, °C or °F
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
    constructor(settings, versionName, donations) {
        super({title: _('General'), icon_name: 'preferences-system-symbolic'});

        const locationGroup = new Adw.PreferencesGroup({title: _('Location')});
        this.add(locationGroup);

        const locationRow = new Adw.ActionRow({use_markup: false});
        const updateLocationRow = () => {
            const name = settings.get_string('location-name');
            locationRow.title = name === '' ? _('No location set') : name;
            locationRow.subtitle = [settings.get_string('location-admin1'), settings.get_string('location-country')]
                .filter(part => part !== '').join(', ');
        };
        updateLocationRow();
        settings.connect('changed::location-name', updateLocationRow);

        // Translators: Button that opens the location search
        const changeButton = new Gtk.Button({label: _('Change…'), valign: Gtk.Align.CENTER});
        changeButton.connect('clicked', () => new LocationDialog(settings, versionName).present(this));
        locationRow.add_suffix(changeButton);
        locationGroup.add(locationRow);

        const unitsGroup = new Adw.PreferencesGroup({title: _('Units')});
        this.add(unitsGroup);

        addTemperatureUnitRow(unitsGroup, settings);
        addStringComboRow(unitsGroup, settings, 'wind-unit', _('Wind speed'),
            // Translators: Wind speed units: kilometres per hour, metres per second, miles per hour, knots
            [_('km/h'), _('m/s'), _('mph'), _('kn')], ['kmh', 'ms', 'mph', 'kn']);
        addStringComboRow(unitsGroup, settings, 'precipitation-unit', _('Precipitation'),
            // Translators: Precipitation units: millimetres and inches
            [_('mm'), _('in')], ['mm', 'inch']);

        const compareGroup = new Adw.PreferencesGroup({title: _('Compare with yesterday')});
        this.add(compareGroup);

        const compareSwitch = new Adw.SwitchRow({title: _('Show comparison')});
        settings.bind('compare-enabled', compareSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        compareGroup.add(compareSwitch);

        const metricRow = addStringComboRow(compareGroup, settings, 'compare-metric', _('Compare using'),
            // Translators: Options for the temperature used in the yesterday comparison: apparent temperature or measured temperature
            [_('Feels like'), _('Actual')], ['apparent', 'actual']);
        settings.bind('compare-enabled', metricRow, 'sensitive', Gio.SettingsBindFlags.GET);
        addThresholdRow(compareGroup, settings);

        const dataGroup = new Adw.PreferencesGroup({title: _('Data')});
        this.add(dataGroup);

        addComboRow(dataGroup, _('Refresh every'),
            // Translators: %d is a number of minutes in the refresh interval list
            REFRESH_INTERVALS.map(minutes => ngettext('%d minute', '%d minutes', minutes).format(minutes)),
            REFRESH_INTERVALS,
            settings.get_uint('refresh-interval'),
            value => settings.set_uint('refresh-interval', value));

        const supportGroup = new Adw.PreferencesGroup({title: _('Support')});
        this.add(supportGroup);
        if (donations.buymeacoffee !== undefined)
            // Translators: Subtitle of the donation links
            addLinkRow(supportGroup, 'Buy Me a Coffee', _('Support the development'), `https://buymeacoffee.com/${donations.buymeacoffee}`);
        if (donations.kofi !== undefined)
            addLinkRow(supportGroup, 'Ko-fi', _('Support the development'), `https://ko-fi.com/${donations.kofi}`);
        addLinkRow(supportGroup, _('Report a problem'), 'github.com/nexusframe/skylet/issues', 'https://github.com/nexusframe/skylet/issues');
    }
});

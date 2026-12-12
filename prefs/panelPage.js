// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const AQI_THRESHOLD_MIN = 20;
const AQI_THRESHOLD_MAX = 100;
const AQI_THRESHOLD_STEP = 1;
const AQI_THRESHOLD_PAGE = 10;

function addSwitchRow(group, settings, key, title, subtitle) {
    const row = new Adw.SwitchRow({title, subtitle});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
}

export const PanelPage = GObject.registerClass(
class PanelPage extends Adw.PreferencesPage {
    constructor(settings) {
        super({title: _('Panel'), icon_name: 'video-display-symbolic'});

        const dotGroup = new Adw.PreferencesGroup({title: _('Status dot')});
        this.add(dotGroup);

        addSwitchRow(dotGroup, settings, 'panel-dot-rain', _('Rain or snow dot'),
            _('Blue dot for rain, white dot for snow, now or within 15 minutes'));
        addSwitchRow(dotGroup, settings, 'panel-dot-aqi', _('Air quality dot'),
            _('Orange dot when the air quality reaches the threshold'));

        const thresholdRow = new Adw.SpinRow({
            title: _('Air quality threshold'),
            // Translators: AQI is Air Quality Index. Poor is the name of an air quality level, see the level names.
            subtitle: _('European AQI; 60 is the start of Poor'),
            digits: 0,
            snap_to_ticks: true,
            adjustment: new Gtk.Adjustment({
                lower: AQI_THRESHOLD_MIN,
                upper: AQI_THRESHOLD_MAX,
                step_increment: AQI_THRESHOLD_STEP,
                page_increment: AQI_THRESHOLD_PAGE,
            }),
        });
        settings.bind('aqi-dot-threshold', thresholdRow, 'value', Gio.SettingsBindFlags.DEFAULT | Gio.SettingsBindFlags.NO_SENSITIVITY);
        settings.bind('panel-dot-aqi', thresholdRow, 'sensitive', Gio.SettingsBindFlags.GET);
        dotGroup.add(thresholdRow);

        const nightGroup = new Adw.PreferencesGroup({title: _('Night')});
        this.add(nightGroup);

        addSwitchRow(nightGroup, settings, 'panel-moon-icon', _('Moon phase at clear night'),
            _('Show the moon phase as the panel icon'));
    }
});

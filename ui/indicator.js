// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

import {OpenMeteoClient} from '../lib/api.js';
import {formatTemperature} from '../lib/units.js';
import {weatherIconName} from '../lib/weatherCodes.js';

export const SkyletIndicator = GObject.registerClass(
class SkyletIndicator extends PanelMenu.Button {
    constructor(settings, versionName) {
        super(0.0, 'Skylet');

        this._settings = settings;

        this._icon = new St.Icon({
            icon_name: 'weather-overcast-symbolic',
            style_class: 'system-status-icon',
        });
        this._label = new St.Label({
            text: '--',
            y_align: Clutter.ActorAlign.CENTER,
        });

        const box = new St.BoxLayout({style_class: 'panel-status-menu-box'});
        box.add_child(this._icon);
        box.add_child(this._label);
        this.add_child(box);

        this._client = new OpenMeteoClient(versionName);
        this._cancellable = new Gio.Cancellable();

        if (this._settings.get_string('location-name') !== '')
            this._loadForecast();
    }

    async _loadForecast() {
        let forecast;
        try {
            forecast = await this._client.fetchForecast(
                this._settings.get_double('latitude'),
                this._settings.get_double('longitude'),
                this._cancellable);
        } catch (error) {
            if (error instanceof GLib.Error && error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                return;
            console.warn(`Skylet: forecast request failed: ${error.message}`);
            return;
        }

        const current = forecast.current;
        this._label.text = formatTemperature(current.temperature_2m, this._settings.get_string('temperature-unit'));
        this._icon.icon_name = weatherIconName(current.weather_code, current.is_day === 1);
    }

    destroy() {
        this._cancellable.cancel();
        this._cancellable = null;
        this._client.destroy();
        this._client = null;
        super.destroy();
    }
});

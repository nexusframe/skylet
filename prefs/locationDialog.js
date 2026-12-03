// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {OpenMeteoClient, savePlace} from '../lib/api.js';

const MIN_QUERY_LENGTH = 2;

export const LocationDialog = GObject.registerClass(
class LocationDialog extends Adw.Dialog {
    constructor(settings, versionName) {
        super({title: _('Change location'), content_width: 420, content_height: 480});
        this._settings = settings;
        this._client = new OpenMeteoClient(versionName);
        this._cancellable = null;

        const toolbar = new Adw.ToolbarView();
        toolbar.add_top_bar(new Adw.HeaderBar());
        this.set_child(toolbar);

        const box = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 12,
            margin_top: 12,
            margin_bottom: 12,
            margin_start: 12,
            margin_end: 12,
        });
        toolbar.set_content(box);

        this._entry = new Gtk.SearchEntry({placeholder_text: _('City name'), search_delay: 300});
        this._searchChangedId = this._entry.connect('search-changed', () => this._search(this._entry.text.trim()));
        box.append(this._entry);

        this._status = new Gtk.Label({visible: false, xalign: 0, wrap: true});
        this._status.add_css_class('dim-label');
        box.append(this._status);

        this._results = new Gtk.ListBox({selection_mode: Gtk.SelectionMode.NONE, visible: false});
        this._results.add_css_class('boxed-list');
        box.append(this._results);

        const note = new Gtk.Label({
            label: _('Your coordinates are only sent to Open-Meteo to fetch forecasts. No account, no API key.'),
            xalign: 0,
            wrap: true,
        });
        note.add_css_class('dim-label');
        box.append(note);

        this.connect('closed', () => {
            this._entry.disconnect(this._searchChangedId);
            this._searchChangedId = null;
            this._cancelSearch();
            this._client.destroy();
            this._client = null;
        });
    }

    _setStatus(text) {
        this._status.label = text;
        this._status.visible = text !== '';
    }

    _clearResults() {
        this._results.remove_all();
        this._results.visible = false;
    }

    _cancelSearch() {
        if (this._cancellable === null)
            return;
        this._cancellable.cancel();
        this._cancellable = null;
    }

    async _search(query) {
        this._cancelSearch();
        this._clearResults();
        if (query.length < MIN_QUERY_LENGTH) {
            this._setStatus('');
            return;
        }

        const cancellable = new Gio.Cancellable();
        this._cancellable = cancellable;
        // Translators: Shown while the city search runs
        this._setStatus(_('Searching…'));
        let places;
        try {
            places = await this._client.searchPlaces(query, cancellable);
        } catch (error) {
            if (cancellable.is_cancelled())
                return;
            console.warn(`Skylet: place search failed: ${error.message}`);
            this._setStatus(_("Couldn't search. Check the network."));
            return;
        }
        if (cancellable.is_cancelled())
            return;

        this._setStatus(places.length === 0 ? _('No places found') : '');
        for (const place of places)
            this._results.append(this._createRow(place));
        this._results.visible = places.length > 0;
    }

    _createRow(place) {
        const row = new Adw.ActionRow({
            title: place.name,
            subtitle: [place.admin1, place.country].filter(part => part !== '').join(', '),
            use_markup: false,
            activatable: true,
        });
        row.connect('activated', () => {
            savePlace(this._settings, place);
            this.close();
        });
        return row;
    }
});

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;
const SECONDARY_OPACITY = 180;
const CHEVRON_ICON_SIZE = 16;

export const FirstRunView = GObject.registerClass(
class FirstRunView extends St.BoxLayout {
    constructor(searchPlaces, onPlaceChosen) {
        super({vertical: true, style_class: 'skylet-popup skylet-first-run'});

        this._searchPlaces = searchPlaces;
        this._onPlaceChosen = onPlaceChosen;
        this._debounceSourceId = null;
        this._cancellable = null;

        this.add_child(new St.Label({style_class: 'skylet-location', text: _('Where should Skylet look?')}));
        this.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('Search for a city to see its weather.')}));

        this._entry = new St.Entry({
            style_class: 'skylet-search-entry',
            hint_text: _('City name'),
            can_focus: true,
            x_expand: true,
        });
        this.add_child(this._entry);

        this._statusLabel = new St.Label({style_class: 'skylet-subtitle skylet-search-status', visible: false});
        this.add_child(this._statusLabel);

        this._resultsBox = new St.BoxLayout({vertical: true, style_class: 'skylet-search-results'});
        this.add_child(this._resultsBox);

        const note = new St.Label({
            style_class: 'skylet-subtitle skylet-search-note',
            text: _('Your coordinates are only sent to Open-Meteo to fetch forecasts. No account, no API key.'),
        });
        note.clutter_text.line_wrap = true;
        note.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        this.add_child(note);

        this._textChangedId = this._entry.clutter_text.connect('text-changed', () => this._onTextChanged());
    }

    focusSearch() {
        this._entry.text = '';
        this._entry.grab_key_focus();
    }

    _onTextChanged() {
        if (this._debounceSourceId !== null)
            GLib.Source.remove(this._debounceSourceId);
        this._debounceSourceId = null;
        this._cancelSearch();

        const query = this._entry.text.trim();
        if (query.length < MIN_QUERY_LENGTH) {
            this._clearResults();
            this._setStatus('');
            return;
        }

        this._debounceSourceId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SEARCH_DEBOUNCE_MS, () => {
            this._debounceSourceId = null;
            this._search(query);
            return GLib.SOURCE_REMOVE;
        });
    }

    _cancelSearch() {
        if (this._cancellable === null)
            return;
        this._cancellable.cancel();
        this._cancellable = null;
    }

    async _search(query) {
        const cancellable = new Gio.Cancellable();
        this._cancellable = cancellable;
        // Translators: Shown while the city search runs
        this._setStatus(_('Searching…'));

        let places;
        try {
            places = await this._searchPlaces(query, cancellable);
        } catch (error) {
            if (cancellable.is_cancelled())
                return;
            console.warn(`Skylet: place search failed: ${error.message}`);
            this._clearResults();
            this._setStatus(_("Couldn't search. Check the network."));
            return;
        }

        if (cancellable.is_cancelled())
            return;

        this._showResults(places);
        this._setStatus(places.length === 0 ? _('No places found') : '');
    }

    _showResults(places) {
        this._clearResults();
        for (const place of places) {
            const region = [place.admin1, place.country].filter(part => part !== '').join(', ');
            const textBox = new St.BoxLayout({vertical: true, x_expand: true});
            textBox.add_child(new St.Label({style_class: 'skylet-place-name', text: place.name, x_align: Clutter.ActorAlign.START}));
            if (region !== '') {
                textBox.add_child(new St.Label({
                    style_class: 'skylet-subtitle',
                    text: region,
                    opacity: SECONDARY_OPACITY,
                    x_align: Clutter.ActorAlign.START,
                }));
            }

            const row = new St.BoxLayout({style_class: 'skylet-place-row', x_expand: true});
            row.add_child(textBox);
            row.add_child(new St.Icon({
                icon_name: 'go-next-symbolic',
                icon_size: CHEVRON_ICON_SIZE,
                y_align: Clutter.ActorAlign.CENTER,
            }));

            const button = new St.Button({
                style_class: 'skylet-place-button',
                child: row,
                accessible_name: region === '' ? place.name : `${place.name} \u2014 ${region}`,
                can_focus: true,
                x_expand: true,
            });
            button.connect('clicked', () => this._onPlaceChosen(place));
            this._resultsBox.add_child(button);
        }
    }

    _clearResults() {
        this._resultsBox.destroy_all_children();
    }

    _setStatus(text) {
        this._statusLabel.text = text;
        this._statusLabel.visible = text !== '';
    }

    destroy() {
        if (this._debounceSourceId !== null) {
            GLib.Source.remove(this._debounceSourceId);
            this._debounceSourceId = null;
        }

        this._entry.clutter_text.disconnect(this._textChangedId);
        this._textChangedId = null;

        this._cancelSearch();

        this._searchPlaces = null;
        this._onPlaceChosen = null;
        this._entry = null;
        this._statusLabel = null;
        this._resultsBox = null;

        super.destroy();
    }
});

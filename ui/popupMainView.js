// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GObject from 'gi://GObject';
import St from 'gi://St';

import {gettext as _, ngettext} from 'resource:///org/gnome/shell/extensions/extension.js';

function formatAge(ageMinutes) {
    if (ageMinutes === null)
        return _('Loading…');
    if (ageMinutes < 1)
        return _('Updated just now');
    if (ageMinutes < 60)
        return ngettext('Updated %d min ago', 'Updated %d min ago', ageMinutes).format(ageMinutes);

    const hours = Math.floor(ageMinutes / 60);
    return ngettext('Updated %d h ago', 'Updated %d h ago', hours).format(hours);
}

export const PopupMainView = GObject.registerClass(
class PopupMainView extends St.BoxLayout {
    constructor() {
        super({vertical: true, style_class: 'skylet-popup'});

        this._locationLabel = new St.Label({style_class: 'skylet-location'});
        this._ageLabel = new St.Label({style_class: 'skylet-subtitle'});
        this._updateErrorLabel = new St.Label({style_class: 'skylet-subtitle', text: _("Couldn't update")});

        this.add_child(this._locationLabel);
        this.add_child(this._ageLabel);
        this.add_child(this._updateErrorLabel);
    }

    update({locationName, ageMinutes, showUpdateError}) {
        const hasLocation = locationName !== '';

        this._locationLabel.text = hasLocation ? locationName : _('No location set');

        this._ageLabel.text = formatAge(ageMinutes);
        this._ageLabel.visible = hasLocation && !(ageMinutes === null && showUpdateError);

        this._updateErrorLabel.visible = hasLocation && showUpdateError;
    }
});

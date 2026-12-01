// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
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
    constructor(onOpenPreferences) {
        super({vertical: true, style_class: 'skylet-popup'});

        this._locationLabel = new St.Label({style_class: 'skylet-location'});
        this._ageLabel = new St.Label({style_class: 'skylet-subtitle'});
        this._updateErrorLabel = new St.Label({style_class: 'skylet-subtitle', text: _("Couldn't update")});

        const headerText = new St.BoxLayout({vertical: true, x_expand: true});
        headerText.add_child(this._locationLabel);
        headerText.add_child(this._ageLabel);
        headerText.add_child(this._updateErrorLabel);

        const preferencesButton = new St.Button({
            style_class: 'icon-button',
            icon_name: 'preferences-system-symbolic',
            accessible_name: _('Preferences'),
            can_focus: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        preferencesButton.connect('clicked', () => onOpenPreferences());

        const header = new St.BoxLayout();
        header.add_child(headerText);
        header.add_child(preferencesButton);
        this.add_child(header);
    }

    update({locationName, ageMinutes, showUpdateError}) {
        const hasLocation = locationName !== '';

        this._locationLabel.text = hasLocation ? locationName : _('No location set');

        this._ageLabel.text = formatAge(ageMinutes);
        this._ageLabel.visible = hasLocation && !(ageMinutes === null && showUpdateError);

        this._updateErrorLabel.visible = hasLocation && showUpdateError;
    }
});

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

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
    constructor(onRefresh) {
        super({vertical: true, style_class: 'skylet-popup'});

        this._locationLabel = new St.Label({style_class: 'skylet-location', x_expand: true});
        this._ageLabel = new St.Label({style_class: 'skylet-subtitle'});

        const titleColumn = new St.BoxLayout({vertical: true, x_expand: true});
        titleColumn.add_child(this._locationLabel);
        titleColumn.add_child(this._ageLabel);

        this._refreshButton = new St.Button({
            style_class: 'icon-button',
            icon_name: 'view-refresh-symbolic',
            accessible_name: _('Refresh'),
            can_focus: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._refreshButton.connect('clicked', () => onRefresh());

        const headerRow = new St.BoxLayout();
        headerRow.add_child(titleColumn);
        headerRow.add_child(this._refreshButton);
        this.add_child(headerRow);

        this._retryButton = new St.Button({
            style_class: 'button',
            label: _('Retry'),
            can_focus: true,
        });
        this._retryButton.connect('clicked', () => onRefresh());

        this._retryRow = new St.BoxLayout();
        this._retryRow.add_child(new St.Label({
            text: _("Couldn't update ·"),
            y_align: Clutter.ActorAlign.CENTER,
        }));
        this._retryRow.add_child(this._retryButton);
        this.add_child(this._retryRow);
    }

    update({locationName, ageMinutes, canRefresh, showRetry}) {
        const hasLocation = locationName !== '';

        this._locationLabel.text = hasLocation ? locationName : _('No location set');

        this._ageLabel.text = formatAge(ageMinutes);
        this._ageLabel.visible = hasLocation && !(ageMinutes === null && showRetry);

        this._refreshButton.visible = hasLocation;
        this._refreshButton.reactive = canRefresh;

        this._retryRow.visible = hasLocation && showRetry;
        this._retryButton.reactive = canRefresh;
    }
});

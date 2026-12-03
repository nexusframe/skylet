// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {SkyletIndicator} from './ui/indicator.js';

export default class SkyletExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._indicator = new SkyletIndicator(this._settings, this.metadata['version-name'], this.dir, () => {
            this.openPreferences().catch(error => console.warn(`Skylet: cannot open the preferences: ${error.message}`));
        });
        Main.panel.addToStatusArea(this.uuid, this._indicator, 0, 'right');
    }

    disable() {
        this._indicator.destroy();
        this._indicator = null;
        this._settings = null;
    }
}

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {AboutPage} from './prefs/aboutPage.js';
import {GeneralPage} from './prefs/generalPage.js';
import {PanelPage} from './prefs/panelPage.js';

export default class SkyletPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const versionName = this.metadata['version-name'];
        window.add(new GeneralPage(settings, versionName, this.metadata.donations ?? {}));
        window.add(new PanelPage(settings));
        window.add(new AboutPage(versionName));
    }
}

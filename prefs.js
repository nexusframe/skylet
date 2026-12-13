// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {AboutPage} from './prefs/aboutPage.js';
import {GeneralPage} from './prefs/generalPage.js';
import {PanelPage} from './prefs/panelPage.js';

function readDonations(extensionDir) {
    try {
        const [, contents] = extensionDir.get_child('metadata.json').load_contents(null);
        return JSON.parse(new TextDecoder().decode(contents)).donations ?? {};
    } catch (error) {
        console.warn(`Skylet: cannot read donation handles: ${error.message}`);
        return {};
    }
}

export default class SkyletPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const versionName = this.metadata['version-name'];
        window.add(new GeneralPage(settings, versionName));
        window.add(new PanelPage(settings));
        const aboutPage = new AboutPage(versionName, readDonations(this.dir));
        window.add(aboutPage);

        const showRequestedPage = () => {
            if (settings.get_string('prefs-page') !== 'about')
                return;
            window.set_visible_page(aboutPage);
            settings.set_string('prefs-page', '');
        };
        const requestedPageId = settings.connect('changed::prefs-page', showRequestedPage);
        window.connect('close-request', () => {
            settings.disconnect(requestedPageId);
            return false;
        });
        showRequestedPage();
    }
}

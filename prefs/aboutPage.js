// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export function addLinkRow(group, title, subtitle, uri) {
    const row = new Adw.ActionRow({title, subtitle, activatable: true});
    row.add_suffix(new Gtk.Image({icon_name: 'adw-external-link-symbolic'}));
    row.connect('activated', () => new Gtk.UriLauncher({uri}).launch(row.get_root(), null, null));
    group.add(row);
}

export const AboutPage = GObject.registerClass(class AboutPage extends Adw.PreferencesPage {
    constructor(versionName) {
        super({title: _('About'), icon_name: 'help-about-symbolic'});

        const versionGroup = new Adw.PreferencesGroup();
        versionGroup.add(new Adw.ActionRow({title: _('Version'), subtitle: versionName}));
        this.add(versionGroup);

        const sourcesGroup = new Adw.PreferencesGroup({title: _('Data sources')});
        // Translators: CC BY 4.0 is a licence name. The dot separates the two parts.
        addLinkRow(sourcesGroup, 'Open-Meteo', _('Weather and air data · CC BY 4.0'), 'https://open-meteo.com/');
        // Translators: Subtitle of the link to the data licence
        addLinkRow(sourcesGroup, 'CC BY 4.0', _('Licence of the Open-Meteo data'), 'https://creativecommons.org/licenses/by/4.0/');
        addLinkRow(sourcesGroup, 'CAMS', _('Copernicus Atmosphere Monitoring Service, air quality forecast'),
            'https://atmosphere.copernicus.eu/');
        this.add(sourcesGroup);

        const licenseGroup = new Adw.PreferencesGroup({title: _('License')});
        addLinkRow(licenseGroup, 'GPL-2.0-or-later', _('This program comes with absolutely no warranty.'),
            'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html');
        // Translators: Label of a link to the source code repository
        addLinkRow(licenseGroup, _('Source code'), 'github.com/nexusframe/skylet', 'https://github.com/nexusframe/skylet');
        this.add(licenseGroup);
    }
});

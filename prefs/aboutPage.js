// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {MascotArea} from './mascot.js';

const DONATION_PLATFORMS = [
    {key: 'kofi', label: 'Ko-fi', urlPrefix: 'https://ko-fi.com/'},
    {key: 'buymeacoffee', label: 'Buy Me a Coffee', urlPrefix: 'https://buymeacoffee.com/'},
    {key: 'github', label: 'GitHub Sponsors', urlPrefix: 'https://github.com/sponsors/'},
];

export function addLinkRow(group, title, subtitle, uri) {
    const row = new Adw.ActionRow({title, subtitle, activatable: true});
    row.add_suffix(new Gtk.Image({icon_name: 'adw-external-link-symbolic'}));
    row.connect('activated', () => new Gtk.UriLauncher({uri}).launch(row.get_root(), null, null));
    group.add(row);
}

export const AboutPage = GObject.registerClass(class AboutPage extends Adw.PreferencesPage {
    constructor(versionName, donations) {
        super({title: _('About'), icon_name: 'help-about-symbolic'});

        const versionGroup = new Adw.PreferencesGroup();
        versionGroup.add(new Adw.ActionRow({title: _('Version'), subtitle: versionName}));
        this.add(versionGroup);
        this.add(this._buildSupportGroup(donations));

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

    _buildSupportGroup(donations) {
        const group = new Adw.PreferencesGroup({title: _('Support')});
        const platforms = DONATION_PLATFORMS.filter(platform => typeof donations[platform.key] === 'string');

        if (platforms.length > 0) {
            const mascot = new MascotArea();
            const content = new Gtk.Box({orientation: Gtk.Orientation.HORIZONTAL, spacing: 12, margin_top: 12, margin_bottom: 12, margin_start: 12, margin_end: 12});
            content.append(mascot);

            const textBox = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 6, hexpand: true, valign: Gtk.Align.CENTER});
            // Translators: Headline of the support section on the About page
            textBox.append(new Gtk.Label({label: _('Buy the cloud a coffee'), css_classes: ['title-4'], wrap: true, xalign: 0}));
            // Translators: Subtitle of the support section on the About page
            textBox.append(new Gtk.Label({label: _('Skylet is free and stays free.'), css_classes: ['dim-label'], wrap: true, xalign: 0}));

            const buttons = new Gtk.FlowBox({selection_mode: Gtk.SelectionMode.NONE, homogeneous: false, max_children_per_line: 3});
            const controllers = [];
            const updateAttention = () => mascot.setAttention(controllers.some(({motion, focus}) => motion.contains_pointer || focus.contains_focus));
            for (const platform of platforms) {
                const button = this._createDonationButton(platform, donations[platform.key], mascot);
                const motion = new Gtk.EventControllerMotion();
                motion.connect('notify::contains-pointer', updateAttention);
                button.add_controller(motion);
                const focus = new Gtk.EventControllerFocus();
                focus.connect('notify::contains-focus', updateAttention);
                button.add_controller(focus);
                controllers.push({motion, focus});
                buttons.append(new Gtk.FlowBoxChild({child: button, focusable: false}));
            }
            textBox.append(buttons);

            content.append(textBox);
            group.add(content);
        }

        // Translators: Label of a link to the issue tracker
        addLinkRow(group, _('Report a problem'), 'github.com/nexusframe/skylet/issues', 'https://github.com/nexusframe/skylet/issues');
        return group;
    }

    _createDonationButton(platform, handle, mascot) {
        const button = new Gtk.Button({label: platform.label, css_classes: ['pill']});
        button.connect('clicked', () => {
            new Gtk.UriLauncher({uri: platform.urlPrefix + handle}).launch(button.get_root(), null, null);
            mascot.celebrate();
        });
        return button;
    }
});

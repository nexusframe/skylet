// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {savePlace} from '../lib/api.js';
import {formatTemperature} from '../lib/units.js';
import {isClearNight, weatherIconName} from '../lib/weatherCodes.js';
import {AirQualityView} from './airQualityView.js';
import {DayDetailView} from './dayDetailView.js';
import {FirstRunView} from './firstRunView.js';
import {ForecastController} from './forecastController.js';
import {MeteogramView} from './meteogramView.js';
import {PopupMainView} from './popupMainView.js';

const STALE_OPACITY = 128;
const NORMAL_OPACITY = 255;
const MOON_ICON_COUNT = 8;

export const SkyletIndicator = GObject.registerClass(
class SkyletIndicator extends PanelMenu.Button {
    constructor(settings, versionName, extensionDir, openPreferences, hasDonation) {
        super(0.0, 'Skylet');

        this._settings = settings;
        this._openPreferences = openPreferences;
        this._focusSourceId = null;

        const iconsDir = extensionDir.get_child('icons');
        this._moonIcons = [];
        for (let index = 0; index < MOON_ICON_COUNT; index++)
            this._moonIcons.push(new Gio.FileIcon({file: iconsDir.get_child(`moon-${index}.svg`)}));

        this._icon = new St.Icon({style_class: 'system-status-icon'});
        this._label = new St.Label({y_align: Clutter.ActorAlign.CENTER});

        this._box = new St.BoxLayout({style_class: 'panel-status-menu-box'});
        this._box.add_child(this._icon);
        this._box.add_child(this._label);
        this._precipitationDot = new St.Widget({style_class: 'skylet-dot', y_align: Clutter.ActorAlign.CENTER, visible: false});
        this._aqiDot = new St.Widget({style_class: 'skylet-dot skylet-dot-aqi', y_align: Clutter.ActorAlign.CENTER, visible: false});
        this._box.add_child(this._precipitationDot);
        this._box.add_child(this._aqiDot);
        this.add_child(this._box);

        this._view = new PopupMainView(() => {
            this.menu.close();
            openPreferences();
        }, () => this._showAirQualityView(), date => this._showDayDetailView(date),
            () => this._showMeteogramView(), uri => this._openLink(uri),
            hasDonation ? {gicon: new Gio.FileIcon({file: iconsDir.get_child('cup-symbolic.svg')}), onOpen: () => this._openSupport()} : null);
        this._hasLocation = this._settings.get_string('location-name') !== '';
        this._firstRunView = new FirstRunView(
            (query, cancellable) => this._controller.searchPlaces(query, cancellable),
            place => {
                savePlace(this._settings, place);
                this.menu.actor.grab_key_focus();
            }
        );
        this._firstRunView.visible = false;
        this._airQualityView = new AirQualityView(() => {
            this._showMainView();
            this._focusForKeyboard(() => this._view.focusAirCard());
        }, uri => this._openLink(uri));
        this._airQualityView.visible = false;
        this._detailDate = null;
        this._dayDetailView = new DayDetailView(() => this._closeDayDetail(), uri => this._openLink(uri));
        this._dayDetailView.visible = false;
        this._meteogramView = new MeteogramView(() => {
            this._showMainView();
            this._focusForKeyboard(() => this._view.focusNextHoursCard());
        }, uri => this._openLink(uri));
        this._meteogramView.visible = false;
        const viewItem = new PopupMenu.PopupBaseMenuItem({activate: false, hover: false, can_focus: false});
        viewItem.track_hover = false;
        const viewsBox = new St.BoxLayout({vertical: true});
        viewsBox.add_child(this._firstRunView);
        viewsBox.add_child(this._view);
        viewsBox.add_child(this._airQualityView);
        viewsBox.add_child(this._dayDetailView);
        viewsBox.add_child(this._meteogramView);
        this._scrollView = new St.ScrollView({
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: true,
            clip_to_allocation: true,
            child: viewsBox,
        });
        viewItem.add_child(this._scrollView);
        this.menu.addMenuItem(viewItem);

        this._keyFocusChangedId = global.stage.connect('notify::key-focus', () => this._scrollToKeyFocus());

        this._menuOpenChangedId = this.menu.connect('open-state-changed', (_menu, isOpen) => {
            if (!isOpen) {
                this._showMainView();
                return;
            }
            this._controller.popupOpened();
            this._updateDisplay();
            if (this._firstRunView.visible)
                this._focusSearchWhenIdle();
        });

        this._controller = new ForecastController(settings, versionName, () => this._updateDisplay());
        this._showMainView();
        this._updateDisplay();
    }

    _focusSearchWhenIdle() {
        if (this._focusSourceId !== null)
            GLib.Source.remove(this._focusSourceId);
        this._focusSourceId = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._focusSourceId = null;
            this._firstRunView.focusSearch();
            return GLib.SOURCE_REMOVE;
        });
    }

    _scrollToKeyFocus() {
        const focus = global.stage.key_focus;
        if (focus !== null && focus !== this._scrollView && this._scrollView.contains(focus))
            ensureActorVisibleInScrollView(this._scrollView, focus);
    }

    _scrollToTop() {
        this._scrollView.vadjustment.value = 0;
    }

    _showMainView() {
        this._airQualityView.visible = false;
        this._dayDetailView.visible = false;
        this._meteogramView.visible = false;
        this._view.visible = this._hasLocation;
        this._firstRunView.visible = !this._hasLocation;
        this._detailDate = null;
        this._scrollToTop();
    }

    _showDayDetailView(date) {
        this._detailDate = date;
        if (!this._updateDayDetail(this._controller.getState())) {
            this._detailDate = null;
            return;
        }
        this._view.visible = false;
        this._dayDetailView.visible = true;
        this._scrollToTop();
        this._focusForKeyboard(() => this._dayDetailView.focusBackButton());
    }

    _focusForKeyboard(focusTarget) {
        const event = Clutter.get_current_event();
        const eventType = event === null ? null : event.type();
        if (eventType === Clutter.EventType.KEY_PRESS || eventType === Clutter.EventType.KEY_RELEASE)
            focusTarget();
        else
            this.menu.actor.grab_key_focus();
    }

    _openSupport() {
        this.menu.close();
        this._settings.set_string('prefs-page', 'about');
        this._openPreferences();
    }

    _openLink(uri) {
        this.menu.close();
        try {
            Gio.AppInfo.launch_default_for_uri(uri, global.create_app_launch_context(0, -1));
        } catch (error) {
            console.warn(`Skylet: cannot open link: ${error.message}`);
        }
    }

    _closeDayDetail() {
        const date = this._detailDate;
        this._showMainView();
        this._focusForKeyboard(() => this._view.focusDayRow(date));
    }

    _updateDayDetail(state) {
        return this._dayDetailView.update({
            forecast: state.forecast,
            date: this._detailDate,
            temperatureUnit: state.temperatureUnit,
            windUnit: state.windUnit,
            compareEnabled: state.compareEnabled,
            compareThreshold: state.compareThreshold,
        });
    }

    _showMeteogramView() {
        if (!this._updateMeteogram(this._controller.getState()))
            return;
        this._view.visible = false;
        this._meteogramView.visible = true;
        this._scrollToTop();
        this._focusForKeyboard(() => this._meteogramView.focusBackButton());
    }

    _updateMeteogram(state) {
        return this._meteogramView.update({forecast: state.forecast, temperatureUnit: state.temperatureUnit, windUnit: state.windUnit});
    }

    _showAirQualityView() {
        this._view.visible = false;
        this._airQualityView.visible = true;
        this._scrollToTop();
        this._focusForKeyboard(() => this._airQualityView.focusBackButton());
    }

    _updateDisplay() {
        const state = this._controller.getState();

        const hasLocation = state.locationName !== '';
        if (hasLocation !== this._hasLocation) {
            this._hasLocation = hasLocation;
            this._showMainView();
        }

        if (state.forecast === null) {
            this._label.text = '--';
            this._icon.icon_name = 'weather-overcast-symbolic';
        } else {
            const current = state.forecast.current;
            this._label.text = formatTemperature(current.temperature_2m, state.temperatureUnit);
            const isDay = current.is_day === 1;
            if (state.panelMoonIcon && isClearNight(current.weather_code, isDay))
                this._icon.gicon = this._moonIcons[state.moon.iconIndex];
            else
                this._icon.icon_name = weatherIconName(current.weather_code, isDay);
        }

        this._box.opacity = state.stale ? STALE_OPACITY : NORMAL_OPACITY;

        this._updateDots(state.precipitationReason, state.aqiDot);

        this._view.update({
            precipitationReason: state.precipitationReason,
            aqiDot: state.aqiDot,
            locationName: state.locationName,
            ageMinutes: state.ageMinutes,
            showUpdateError: state.showUpdateError,
            forecast: state.forecast,
            airQuality: state.airQuality,
            temperatureUnit: state.temperatureUnit,
            windUnit: state.windUnit,
            compareEnabled: state.compareEnabled,
            compareMetric: state.compareMetric,
            compareThreshold: state.compareThreshold,
            moon: state.moon,
            moonIcon: this._moonIcons[state.moon.iconIndex],
        });
        this._airQualityView.update(state.airQuality);
        if (this._detailDate !== null && !this._updateDayDetail(state))
            this._showMainView();
        if (this._meteogramView.visible && !this._updateMeteogram(state))
            this._showMainView();
    }

    _updateDots(precipitationReason, aqiDot) {
        this._precipitationDot.visible = precipitationReason !== null;
        if (precipitationReason !== null) {
            const isSnow = precipitationReason.kind === 'snow';
            this._precipitationDot.remove_style_class_name(isSnow ? 'skylet-dot-rain' : 'skylet-dot-snow');
            this._precipitationDot.add_style_class_name(isSnow ? 'skylet-dot-snow' : 'skylet-dot-rain');
        }
        this._aqiDot.visible = aqiDot;
    }

    destroy() {
        if (this._focusSourceId !== null) {
            GLib.Source.remove(this._focusSourceId);
            this._focusSourceId = null;
        }

        global.stage.disconnect(this._keyFocusChangedId);
        this._keyFocusChangedId = null;
        this.menu.disconnect(this._menuOpenChangedId);
        this._menuOpenChangedId = null;

        this._controller.destroy();
        this._controller = null;

        this._moonIcons = null;
        this._scrollView = null;
        this._view = null;
        this._firstRunView = null;
        this._settings = null;
        this._airQualityView = null;
        this._dayDetailView = null;
        this._meteogramView = null;
        this._box = null;
        this._icon = null;
        this._label = null;
        this._precipitationDot = null;
        this._aqiDot = null;

        super.destroy();
    }
});

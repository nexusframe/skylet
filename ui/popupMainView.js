// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {gettext as _, ngettext} from 'resource:///org/gnome/shell/extensions/extension.js';

import {findNowIndex, findRainWindow, nextHours, pressureTrend, todayHighLow} from '../lib/forecast.js';
import {formatCompassPoint, formatTemperature, formatWindSpeed} from '../lib/units.js';
import {weatherDescription, weatherIconName} from '../lib/weatherCodes.js';

const CURRENT_ICON_SIZE = 64;
const HOUR_ICON_SIZE = 24;
const HOUR_COLUMN_COUNT = 8;
const HOUR_BAR_AREA_HEIGHT = 40;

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

function pressureText(trend) {
    switch (trend) {
    case 'falling':
    case 'falling-fast':
        return _('Pressure ↓');
    case 'rising':
    case 'rising-fast':
        return _('Pressure ↑');
    default:
        return _('Pressure steady');
    }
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

        this._buildCurrentSection();
        this._buildNextHoursSection();
    }

    _buildCurrentSection() {
        this._currentIcon = new St.Icon({icon_size: CURRENT_ICON_SIZE, y_align: Clutter.ActorAlign.CENTER});
        this._temperatureLabel = new St.Label({style_class: 'skylet-current-temperature'});
        this._conditionLabel = new St.Label();
        this._feelsLikeLabel = new St.Label({style_class: 'skylet-subtitle'});

        this._windChip = new St.Label({style_class: 'skylet-chip'});
        this._uvChip = new St.Label({style_class: 'skylet-chip'});
        this._pressureChip = new St.Label({style_class: 'skylet-chip'});

        const chips = new St.BoxLayout({style_class: 'skylet-chips'});
        chips.add_child(this._windChip);
        chips.add_child(this._uvChip);
        chips.add_child(this._pressureChip);

        const details = new St.BoxLayout({vertical: true});
        details.add_child(this._temperatureLabel);
        details.add_child(this._conditionLabel);
        details.add_child(this._feelsLikeLabel);
        details.add_child(chips);

        const conditions = new St.BoxLayout({style_class: 'skylet-current-conditions'});
        conditions.add_child(this._currentIcon);
        conditions.add_child(details);

        this._rainHintLabel = new St.Label({style_class: 'skylet-rain-hint'});

        this._currentSection = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        this._currentSection.add_child(conditions);
        this._currentSection.add_child(this._rainHintLabel);
        this.add_child(this._currentSection);
    }

    _buildNextHoursSection() {
        const columnsBox = new St.BoxLayout({style_class: 'skylet-hours'});
        this._hourColumns = [];
        for (let index = 0; index < HOUR_COLUMN_COUNT; index++) {
            const column = {
                box: new St.BoxLayout({vertical: true, x_expand: true, style_class: 'skylet-hour'}),
                timeLabel: new St.Label({style_class: 'skylet-hour-time', x_align: Clutter.ActorAlign.CENTER}),
                icon: new St.Icon({icon_size: HOUR_ICON_SIZE, x_align: Clutter.ActorAlign.CENTER}),
                temperatureLabel: new St.Label({x_align: Clutter.ActorAlign.CENTER}),
                bar: new St.Widget({style_class: 'skylet-hour-bar', x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.END}),
                chanceLabel: new St.Label({style_class: 'skylet-hour-chance', x_align: Clutter.ActorAlign.CENTER}),
            };
            const barArea = new St.Bin({
                style_class: 'skylet-hour-bar-area',
                style: `height: ${HOUR_BAR_AREA_HEIGHT}px;`,
                child: column.bar,
            });

            column.box.add_child(column.timeLabel);
            column.box.add_child(column.icon);
            column.box.add_child(column.temperatureLabel);
            column.box.add_child(barArea);
            column.box.add_child(column.chanceLabel);
            columnsBox.add_child(column.box);
            this._hourColumns.push(column);
        }

        this._nextHoursSection = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        this._nextHoursSection.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('Next hours')}));
        this._nextHoursSection.add_child(columnsBox);
        this.add_child(this._nextHoursSection);
    }

    update({locationName, ageMinutes, showUpdateError, forecast, temperatureUnit, windUnit}) {
        const hasLocation = locationName !== '';

        this._locationLabel.text = hasLocation ? locationName : _('No location set');

        this._ageLabel.text = formatAge(ageMinutes);
        this._ageLabel.visible = hasLocation && !(ageMinutes === null && showUpdateError);

        this._updateErrorLabel.visible = hasLocation && showUpdateError;

        this._currentSection.visible = forecast !== null;
        this._nextHoursSection.visible = forecast !== null;
        if (forecast !== null) {
            const nowIndex = findNowIndex(forecast);
            this._updateCurrentSection(forecast, nowIndex, temperatureUnit, windUnit);
            this._updateNextHoursSection(forecast, nowIndex, temperatureUnit);
        }
    }

    _updateCurrentSection(forecast, nowIndex, temperatureUnit, windUnit) {
        const current = forecast.current;
        const {high, low} = todayHighLow(forecast);

        this._currentIcon.icon_name = weatherIconName(current.weather_code, current.is_day === 1);
        this._temperatureLabel.text = formatTemperature(current.temperature_2m, temperatureUnit);
        this._conditionLabel.text = weatherDescription(current.weather_code, _);
        this._feelsLikeLabel.text = _('Feels like %s · H %s L %s').format(
            formatTemperature(current.apparent_temperature, temperatureUnit),
            formatTemperature(high, temperatureUnit),
            formatTemperature(low, temperatureUnit));

        const windSpeed = formatWindSpeed(current.wind_speed_10m, windUnit, _);
        this._windChip.text = `${windSpeed} ${formatCompassPoint(current.wind_direction_10m, _)}`.trim();

        const uvIndex = Number.isFinite(current.uv_index) ? String(Math.round(current.uv_index)) : '--';
        this._uvChip.text = _('UV %s').format(uvIndex);

        const trend = pressureTrend(forecast, nowIndex);
        this._pressureChip.visible = trend !== null;
        this._pressureChip.text = pressureText(trend);

        const rainWindow = findRainWindow(forecast, nowIndex);
        this._rainHintLabel.visible = rainWindow !== null;
        if (rainWindow !== null)
            this._rainHintLabel.text = _('Rain likely %s–%s').format(rainWindow.start, rainWindow.end);
    }

    _updateNextHoursSection(forecast, nowIndex, temperatureUnit) {
        const hours = nextHours(forecast, nowIndex);
        this._nextHoursSection.visible = hours.length > 0;

        for (const [index, column] of this._hourColumns.entries()) {
            const hour = hours[index];
            column.box.visible = hour !== undefined;
            if (hour === undefined)
                continue;

            column.timeLabel.text = hour.label ?? _('Now');
            column.icon.icon_name = weatherIconName(hour.weatherCode, hour.isDay);
            column.temperatureLabel.text = formatTemperature(hour.temperature, temperatureUnit);

            column.bar.visible = hour.barFraction !== null;
            if (hour.barFraction !== null)
                column.bar.style = `height: ${Math.round(HOUR_BAR_AREA_HEIGHT * hour.barFraction)}px;`;

            const chance = hour.precipitationProbability;
            column.chanceLabel.text = chance > 0 ? `${Math.round(chance)}%` : '';
        }
    }
});

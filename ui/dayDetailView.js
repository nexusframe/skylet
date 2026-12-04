// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {gettext as _, pgettext} from 'resource:///org/gnome/shell/extensions/extension.js';

import {compareDays} from '../lib/compare.js';
import {dayDateLabel, dayDetail, uvLevel} from '../lib/forecast.js';
import {formatCompassPoint, formatTemperature, formatTemperatureDifference, formatWindSpeed} from '../lib/units.js';
import {weatherDescription, weatherIconName} from '../lib/weatherCodes.js';

const SECONDARY_OPACITY = 180;
const SECONDARY_ALPHA = '70%';
const BACK_ICON_SIZE = 16;
const SUMMARY_ICON_SIZE = 48;
const WIND_ARROW_SIZE = 16;
const VISIBILITY_DECIMALS_LIMIT_KM = 10;
const MISSING_VALUE = '--';
const MISSING_TIME = '—';

function temperatureComparisonText(temperature, base, temperatureUnit) {
    const difference = formatTemperatureDifference(temperature.delta, temperatureUnit);
    const warmer = temperature.delta > 0;
    if (temperature.same)
        return base === 'yesterday' ? _('About as warm as yesterday') : _('About as warm as today');
    if (temperature.much) {
        if (base === 'yesterday')
            // Translators: %s is the temperature difference, e.g. 8°
            return (warmer ? _('Much warmer than yesterday (%s)') : _('Much colder than yesterday (%s)')).format(difference);
        // Translators: %s is the temperature difference, e.g. 8°. The view shows tomorrow; today is the current day.
        return (warmer ? _('Much warmer than today (%s)') : _('Much colder than today (%s)')).format(difference);
    }
    if (base === 'yesterday')
        // Translators: %s is the temperature difference, e.g. 3°
        return (warmer ? _('%s warmer than yesterday') : _('%s colder than yesterday')).format(difference);
    // Translators: %s is the temperature difference, e.g. 3°. The view shows tomorrow; today is the current day.
    return (warmer ? _('%s warmer than today') : _('%s colder than today')).format(difference);
}

function pressureTrendText(trend) {
    switch (trend) {
    case 'falling-fast':
        return _('Falling fast');
    case 'falling':
        // Translators: Air pressure trend
        return _('Falling');
    case 'rising-fast':
        return _('Rising fast');
    case 'rising':
        // Translators: Air pressure trend
        return _('Rising');
    default:
        // Translators: Air pressure trend: no change
        return _('Steady');
    }
}

function uvLevelText(level) {
    switch (level) {
    case 'low':
        // Translators: UV index level (0 to 2), not a low temperature
        return pgettext('UV index level', 'Low');
    case 'moderate':
        // Translators: UV index level (3 to 5)
        return pgettext('UV index level', 'Moderate');
    case 'high':
        // Translators: UV index level (6 to 7)
        return pgettext('UV index level', 'High');
    case 'very-high':
        // Translators: UV index level (8 to 10)
        return pgettext('UV index level', 'Very high');
    default:
        // Translators: UV index level (11 or more)
        return pgettext('UV index level', 'Extreme');
    }
}

function uvAdviceText(level) {
    switch (level) {
    case 'low':
        return _('No protection needed');
    case 'moderate':
        return _('Use sunscreen and a hat');
    case 'high':
        return _('Seek shade at midday');
    case 'very-high':
        return _('Avoid the midday sun');
    default:
        return _('Stay out of the sun');
    }
}

function visibilityText(metres) {
    const kilometres = Math.round(metres / 100) / 10;
    const number = kilometres < VISIBILITY_DECIMALS_LIMIT_KM
        ? kilometres.toLocaleString(undefined, {minimumFractionDigits: 1, maximumFractionDigits: 1})
        : String(Math.round(kilometres));
    // Translators: %s is the visibility distance, e.g. 12 or 1.5. km is kilometres.
    return _('%s km').format(number);
}

function daylightText(seconds) {
    const minutes = Math.round(seconds / 60);
    // Translators: Hours and minutes between sunrise and sunset. h is hours, min is minutes.
    return _('Daylight %d h %d min').format(Math.floor(minutes / 60), minutes % 60);
}

function valueMarkup(text) {
    const escaped = GLib.markup_escape_text(text, -1);
    const match = escaped.match(/^([+\-−]?\d[\d.,\u00a0\u202f ]*\d|[+\-−]?\d)(.*)$/su);
    if (match === null || match[2] === '')
        return escaped;
    return `${match[1]}<span size="small" weight="normal" alpha="${SECONDARY_ALPHA}">${match[2]}</span>`;
}

function wrappingLabel(styleClass) {
    const label = new St.Label({style_class: styleClass});
    label.clutter_text.line_wrap = true;
    label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
    return label;
}

export const DayDetailView = GObject.registerClass(
class DayDetailView extends St.BoxLayout {
    constructor(onBack, onOpenLink) {
        super({vertical: true, style_class: 'skylet-popup'});

        this.add_child(this._buildBackButton(onBack));
        this._buildSummarySection();
        this._buildChipsRow();
        this._buildTiles();

        const label = new St.Label({text: _('Weather data: Open-Meteo'), opacity: SECONDARY_OPACITY});
        const footerButton = new St.Button({style_class: 'skylet-footer skylet-footer-link', can_focus: true, x_align: Clutter.ActorAlign.CENTER, child: label});
        footerButton.connect('clicked', () => onOpenLink('https://open-meteo.com/'));
        this.add_child(footerButton);
    }

    _buildBackButton(onBack) {
        this._backLabel = new St.Label({y_align: Clutter.ActorAlign.CENTER});
        const content = new St.BoxLayout();
        content.add_child(new St.Icon({icon_name: 'go-previous-symbolic', icon_size: BACK_ICON_SIZE, y_align: Clutter.ActorAlign.CENTER}));
        content.add_child(this._backLabel);

        this._backButton = new St.Button({
            style_class: 'skylet-back-button',
            child: content,
            can_focus: true,
            x_align: Clutter.ActorAlign.START,
        });
        this._backButton.connect('clicked', () => onBack());
        return this._backButton;
    }

    _buildSummarySection() {
        this._summaryIcon = new St.Icon({icon_size: SUMMARY_ICON_SIZE, y_align: Clutter.ActorAlign.CENTER});
        this._highLowLabel = new St.Label({style_class: 'skylet-detail-high'});
        this._descriptionLabel = new St.Label({style_class: 'skylet-subtitle'});

        const texts = new St.BoxLayout({vertical: true, y_align: Clutter.ActorAlign.CENTER});
        texts.add_child(this._highLowLabel);
        texts.add_child(this._descriptionLabel);

        const section = new St.BoxLayout({style_class: 'skylet-section skylet-detail-summary'});
        section.add_child(this._summaryIcon);
        section.add_child(texts);
        this.add_child(section);
    }

    _buildChipsRow() {
        this._temperatureChip = new St.Label({style_class: 'skylet-chip skylet-chip-accent'});
        this._windChip = new St.Label({style_class: 'skylet-chip'});
        this._rainChip = new St.Label({style_class: 'skylet-chip'});

        this._chipsRow = new St.BoxLayout({style_class: 'skylet-chips'});
        this._chipsRow.add_child(this._temperatureChip);
        this._chipsRow.add_child(this._windChip);
        this._chipsRow.add_child(this._rainChip);
        this.add_child(this._chipsRow);
    }

    _buildTile(title, detailCount) {
        const tile = {
            box: new St.BoxLayout({vertical: true, style_class: 'skylet-card skylet-tile', x_expand: true}),
            valueLabel: new St.Label({style_class: 'skylet-tile-value', y_align: Clutter.ActorAlign.CENTER}),
            valueRow: new St.BoxLayout({style_class: 'skylet-tile-value-row'}),
            details: [],
        };
        tile.box.add_child(new St.Label({style_class: 'skylet-tile-title', text: title.toLocaleUpperCase(), opacity: SECONDARY_OPACITY}));
        tile.valueRow.add_child(tile.valueLabel);
        tile.box.add_child(tile.valueRow);
        for (let index = 0; index < detailCount; index++) {
            const detail = wrappingLabel('skylet-subtitle');
            detail.opacity = SECONDARY_OPACITY;
            tile.details.push(detail);
            tile.box.add_child(detail);
        }
        return tile;
    }

    _buildTiles() {
        // Translators: Title of the tile with wind speed and direction
        this._windTile = this._buildTile(_('Wind'), 1);
        this._windArrow = new St.Icon({icon_name: 'go-up-symbolic', icon_size: WIND_ARROW_SIZE, y_align: Clutter.ActorAlign.CENTER});
        this._windArrow.set_pivot_point(0.5, 0.5);
        this._windTile.valueRow.add_child(this._windArrow);

        this._pressureTile = this._buildTile(_('Pressure'), 1);
        this._humidityTile = this._buildTile(_('Humidity'), 1);
        // Translators: UV is ultraviolet
        this._uvTile = this._buildTile(_('UV index'), 2);
        this._visibilityTile = this._buildTile(_('Visibility'), 1);
        // Translators: Title of the tile with sunrise and sunset times
        this._sunTile = this._buildTile(_('Sun'), 1);

        const tilePairs = [
            [this._windTile, this._pressureTile],
            [this._humidityTile, this._uvTile],
            [this._visibilityTile, this._sunTile],
        ];
        for (const pair of tilePairs) {
            const row = new St.BoxLayout({style_class: 'skylet-tile-row'});
            row.layout_manager.homogeneous = true;
            for (const tile of pair)
                row.add_child(tile.box);
            this.add_child(row);
        }
    }

    focusBackButton() {
        this._backButton.grab_key_focus();
    }

    update({forecast, date, temperatureUnit, windUnit, compareEnabled, compareThreshold}) {
        if (forecast === null)
            return false;

        const detail = dayDetail(forecast, date);
        if (detail === null)
            return false;

        // Translators: GLib.DateTime format of the day detail date, e.g. "Thu 3 Dec"
        const dateLabel = dayDateLabel(date, _('%a %-d %b'));
        // Translators: %s is the date, e.g. Thu 3 Dec. The dot separates the two parts.
        this._backLabel.text = detail.isToday ? _('Today · %s').format(dateLabel) : dateLabel;

        this._summaryIcon.icon_name = weatherIconName(detail.weatherCode, true);
        const high = GLib.markup_escape_text(formatTemperature(detail.high, temperatureUnit), -1);
        const low = GLib.markup_escape_text(formatTemperature(detail.low, temperatureUnit), -1);
        this._highLowLabel.clutter_text.set_markup(`${high}<span alpha="${SECONDARY_ALPHA}"> / ${low}</span>`);
        this._descriptionLabel.text = weatherDescription(detail.weatherCode, _);

        this._updateChips(forecast, date, temperatureUnit, compareEnabled, compareThreshold);
        this._updateWindTile(detail, windUnit);
        this._updatePressureTile(detail);
        this._updateHumidityTile(detail, temperatureUnit);
        this._updateUvTile(detail);
        this._updateVisibilityTile(detail);
        this._updateSunTile(detail);
        return true;
    }

    _updateChips(forecast, date, temperatureUnit, compareEnabled, compareThreshold) {
        const comparison = compareEnabled ? compareDays(forecast, date, compareThreshold, temperatureUnit) : null;
        this._chipsRow.visible = comparison !== null && (comparison.temperature !== null || comparison.wind !== null || comparison.rain !== null);
        if (!this._chipsRow.visible)
            return;

        const temperature = comparison.temperature;
        this._temperatureChip.visible = temperature !== null;
        if (temperature !== null)
            this._temperatureChip.text = temperatureComparisonText(temperature, comparison.base, temperatureUnit);

        this._windChip.visible = comparison.wind !== null;
        if (comparison.wind !== null)
            // Translators: Short label: the wind is stronger than on the compared day
            this._windChip.text = comparison.wind === 'windier' ? _('Windier') : _('Calmer wind');

        this._rainChip.visible = comparison.rain !== null;
        if (comparison.rain !== null)
            // Translators: Short label: more rain than on the compared day
            this._rainChip.text = comparison.rain === 'rain-today' ? _('More rain') : _('Less rain');
    }

    _updateWindTile(detail, windUnit) {
        const tile = this._windTile;
        tile.valueLabel.clutter_text.set_markup(valueMarkup(formatWindSpeed(detail.windSpeed, windUnit, _)));
        const gusts = formatWindSpeed(detail.windGusts, windUnit, _);
        const hasDirection = Number.isFinite(detail.windDirection);
        this._windArrow.visible = hasDirection;
        if (hasDirection) {
            this._windArrow.rotation_angle_z = (detail.windDirection + 180) % 360;
            // Translators: The first %s is a compass point such as NE. The second %s is the gust speed with its unit. The dot separates the two parts.
            tile.details[0].text = _('From %s · gusts %s').format(formatCompassPoint(detail.windDirection, _), gusts);
        } else {
            // Translators: %s is the gust speed with its unit, e.g. 40 km/h
            tile.details[0].text = _('Gusts %s').format(gusts);
        }
    }

    _updatePressureTile(detail) {
        const tile = this._pressureTile;
        // Translators: %d is the air pressure. hPa is hectopascal.
        const pressureText = Number.isFinite(detail.pressure) ? _('%d hPa').format(Math.round(detail.pressure)) : MISSING_VALUE;
        tile.valueLabel.clutter_text.set_markup(valueMarkup(pressureText));
        tile.details[0].visible = detail.pressureTrend !== null;
        if (detail.pressureTrend !== null)
            tile.details[0].text = pressureTrendText(detail.pressureTrend);
    }

    _updateHumidityTile(detail, temperatureUnit) {
        const tile = this._humidityTile;
        // Translators: %d is a percentage. %% prints the percent sign. Humidity in percent.
        const humidityText = Number.isFinite(detail.humidity) ? _('%d%%').format(Math.round(detail.humidity)) : MISSING_VALUE;
        tile.valueLabel.clutter_text.set_markup(valueMarkup(humidityText));
        tile.details[0].visible = Number.isFinite(detail.dewPoint);
        if (Number.isFinite(detail.dewPoint))
            // Translators: %s is a temperature with its unit symbol
            tile.details[0].text = _('Dew point %s').format(formatTemperature(detail.dewPoint, temperatureUnit));
    }

    _updateUvTile(detail) {
        const tile = this._uvTile;
        const level = uvLevel(detail.uvIndex);
        tile.valueLabel.text = level === null ? MISSING_VALUE : String(Math.round(detail.uvIndex));
        for (const label of tile.details)
            label.visible = level !== null;
        if (level === null)
            return;

        tile.details[0].text = uvLevelText(level);
        tile.details[1].text = uvAdviceText(level);
    }

    _updateVisibilityTile(detail) {
        const tile = this._visibilityTile;
        const text = Number.isFinite(detail.visibility) ? visibilityText(detail.visibility) : MISSING_VALUE;
        tile.valueLabel.clutter_text.set_markup(valueMarkup(text));
        tile.details[0].visible = detail.mistTime !== null;
        if (detail.mistTime !== null)
            // Translators: %s is a clock time, e.g. 05:30
            tile.details[0].text = _('Mist possible from %s').format(detail.mistTime);
    }

    _updateSunTile(detail) {
        const tile = this._sunTile;
        tile.valueLabel.text = `↑ ${detail.sunrise ?? MISSING_TIME}  ↓ ${detail.sunset ?? MISSING_TIME}`;
        tile.details[0].visible = Number.isFinite(detail.daylightSeconds);
        if (Number.isFinite(detail.daylightSeconds))
            tile.details[0].text = daylightText(detail.daylightSeconds);
    }
});

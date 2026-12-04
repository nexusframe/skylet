// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

import {aqiBandMeaning, aqiBandName, aqiScaleFraction, europeanAqiBand, nextAqiHours, pollutantLevels} from '../lib/airQuality.js';
import {compareAqiWithYesterday} from '../lib/compare.js';

const FOOTER_OPACITY = 180;
const BACK_ICON_SIZE = 16;
const SCALE_WIDTH = 360;
const SCALE_HEIGHT = 8;
const SCALE_BAND_COUNT = 6;
const SCALE_BAND_WIDTH = SCALE_WIDTH / SCALE_BAND_COUNT;
const SCALE_BAND_CLASSES = ['good', 'fair', 'moderate', 'poor', 'very-poor', 'extremely-poor'];
const MARKER_WIDTH = 4;
const MARKER_HEIGHT = 16;
const MARKER_BORDER = 1;
const SCALE_MARGIN_TOP = (MARKER_HEIGHT - SCALE_HEIGHT) / 2;
const HOUR_COLUMN_COUNT = 12;
const HOUR_BAR_MAX_HEIGHT = 30;
const HOUR_BAR_MIN_HEIGHT = 2;
const POLLUTANT_NAMES = {
    pm2_5: 'PM2.5',
    pm10: 'PM10',
    nitrogen_dioxide: 'NO₂',
    ozone: 'O₃',
};

function setBandClass(actor, previousClass, band) {
    if (previousClass !== null)
        actor.remove_style_class_name(previousClass);
    if (band === null)
        return null;

    const bandClass = `skylet-aqi-${band}`;
    actor.add_style_class_name(bandClass);
    return bandClass;
}

export const AirQualityView = GObject.registerClass(
class AirQualityView extends St.BoxLayout {
    constructor(onBack, onOpenLink) {
        super({vertical: true, style_class: 'skylet-popup'});

        this.add_child(this._buildBackButton(onBack));

        this._unavailableLabel = new St.Label({style_class: 'skylet-section', text: _('Air data unavailable')});
        this.add_child(this._unavailableLabel);

        this._content = new St.BoxLayout({vertical: true});
        this.add_child(this._content);

        this._buildSummarySection();
        this._buildScaleSection();
        this._buildNextHoursSection();
        this._buildPollutantsSection();

        const label = new St.Label({
            text: _('Air quality: CAMS European Air Quality Forecast via Open-Meteo'),
            opacity: FOOTER_OPACITY,
        });
        this._footerLabel = new St.Button({style_class: 'skylet-footer skylet-footer-link', can_focus: true, x_align: Clutter.ActorAlign.CENTER, child: label});
        this._footerLabel.connect('clicked', () => onOpenLink('https://open-meteo.com/'));
        this._content.add_child(this._footerLabel);
    }

    _buildBackButton(onBack) {
        const content = new St.BoxLayout();
        content.add_child(new St.Icon({icon_name: 'go-previous-symbolic', icon_size: BACK_ICON_SIZE, y_align: Clutter.ActorAlign.CENTER}));
        content.add_child(new St.Label({text: _('Air quality'), y_align: Clutter.ActorAlign.CENTER}));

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
        const center = Clutter.ActorAlign.CENTER;
        this._valueLabel = new St.Label({style_class: 'skylet-aqi-value', y_align: center});
        this._dot = new St.Widget({style_class: 'skylet-aqi-dot', y_align: center});
        this._levelLabel = new St.Label({y_align: center});
        this._dotBandClass = null;

        const row = new St.BoxLayout({style_class: 'skylet-aqi-row'});
        row.add_child(this._valueLabel);
        row.add_child(this._dot);
        row.add_child(this._levelLabel);

        this._meaningLabel = new St.Label();
        this._meaningLabel.clutter_text.line_wrap = true;
        this._meaningLabel.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        this._comparisonLabel = new St.Label({style_class: 'skylet-subtitle'});

        const section = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        section.add_child(row);
        // Translators: AQI is Air Quality Index. European is the name of the scale.
        section.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('European AQI')}));
        section.add_child(this._meaningLabel);
        section.add_child(this._comparisonLabel);
        this._content.add_child(section);
    }

    _buildScaleSection() {
        const scale = new St.Widget({
            layout_manager: new Clutter.FixedLayout(),
            style: `width: ${SCALE_WIDTH}px; height: ${MARKER_HEIGHT}px;`,
        });
        for (const [index, band] of SCALE_BAND_CLASSES.entries()) {
            scale.add_child(new St.Widget({
                style_class: `skylet-aqi-${band}`,
                style: `margin-left: ${index * SCALE_BAND_WIDTH}px; margin-top: ${SCALE_MARGIN_TOP}px; `
                    + `width: ${SCALE_BAND_WIDTH}px; height: ${SCALE_HEIGHT}px;`,
            }));
        }

        this._marker = new St.Widget({style_class: 'skylet-aqi-marker'});
        scale.add_child(this._marker);

        const bandNames = new St.BoxLayout();
        for (const band of SCALE_BAND_CLASSES) {
            const nameLabel = new St.Label({
                style_class: 'skylet-aqi-scale-name',
                style: `width: ${SCALE_BAND_WIDTH}px;`,
                text: aqiBandName(band, _),
            });
            nameLabel.clutter_text.line_wrap = true;
            nameLabel.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
            bandNames.add_child(nameLabel);
        }

        this._scaleSection = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        this._scaleSection.add_child(scale);
        this._scaleSection.add_child(bandNames);
        this._content.add_child(this._scaleSection);
    }

    _buildNextHoursSection() {
        const columnsBox = new St.BoxLayout({style_class: 'skylet-air-hours'});
        this._hourColumns = [];
        for (let index = 0; index < HOUR_COLUMN_COUNT; index++) {
            const column = {
                box: new St.BoxLayout({vertical: true, x_expand: true, style_class: 'skylet-air-hour'}),
                bar: new St.Widget({style_class: 'skylet-air-hour-bar', x_align: Clutter.ActorAlign.CENTER}),
                timeLabel: new St.Label({style_class: 'skylet-hour-time', x_align: Clutter.ActorAlign.CENTER}),
                bandClass: null,
            };
            column.bar.style = `height: ${HOUR_BAR_MAX_HEIGHT}px;`;
            const barArea = new St.BoxLayout({vertical: true, style: `height: ${HOUR_BAR_MAX_HEIGHT}px;`});
            barArea.add_child(column.bar);
            column.box.add_child(barArea);
            column.box.add_child(column.timeLabel);
            columnsBox.add_child(column.box);
            this._hourColumns.push(column);
        }

        this._nextHoursSection = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        this._nextHoursSection.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('Next 12 hours')}));
        this._nextHoursSection.add_child(columnsBox);
        this._content.add_child(this._nextHoursSection);
    }

    _buildPollutantsSection() {
        const center = Clutter.ActorAlign.CENTER;
        const rowsBox = new St.BoxLayout({vertical: true});
        this._pollutantRows = [];
        for (let index = 0; index < Object.keys(POLLUTANT_NAMES).length; index++) {
            const row = {
                nameLabel: new St.Label({style_class: 'skylet-pollutant-name', y_align: center}),
                valueLabel: new St.Label({style_class: 'skylet-pollutant-value', y_align: center}),
                dot: new St.Widget({style_class: 'skylet-aqi-dot', y_align: center}),
                levelLabel: new St.Label({y_align: center}),
                bandClass: null,
            };
            const box = new St.BoxLayout({style_class: 'skylet-pollutant'});
            box.add_child(row.nameLabel);
            box.add_child(row.valueLabel);
            box.add_child(row.dot);
            box.add_child(row.levelLabel);
            rowsBox.add_child(box);
            this._pollutantRows.push(row);
        }

        const section = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        section.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('Pollutants')}));
        section.add_child(rowsBox);
        this._content.add_child(section);
    }

    focusBackButton() {
        this._backButton.grab_key_focus();
    }

    update(airQuality) {
        const rawAqi = airQuality === null ? NaN : airQuality.current.european_aqi;
        const aqi = Number.isFinite(rawAqi) ? Math.round(rawAqi) : NaN;
        const band = europeanAqiBand(aqi);
        const available = band !== null;

        this._unavailableLabel.visible = !available;
        this._content.visible = available;
        if (!available)
            return;

        this._valueLabel.text = String(aqi);
        this._levelLabel.text = aqiBandName(band, _);
        this._dotBandClass = setBandClass(this._dot, this._dotBandClass, band);
        this._meaningLabel.text = aqiBandMeaning(band, _);

        const comparison = compareAqiWithYesterday(airQuality);
        this._comparisonLabel.visible = comparison !== null;
        if (comparison !== null) {
            // Translators: %d is the European AQI value of yesterday
            const text = comparison.direction === 'better' ? _('Better than yesterday (%d)') : _('Worse than yesterday (%d)');
            this._comparisonLabel.text = text.format(comparison.yesterdayAqi);
        }

        const markerCenter = Math.round(aqiScaleFraction(aqi) * SCALE_WIDTH);
        const markerLeft = Math.min(Math.max(markerCenter - MARKER_WIDTH / 2, 0), SCALE_WIDTH - MARKER_WIDTH);
        this._marker.style = `margin-left: ${markerLeft}px; width: ${MARKER_WIDTH - 2 * MARKER_BORDER}px; `
            + `height: ${MARKER_HEIGHT - 2 * MARKER_BORDER}px; border-width: ${MARKER_BORDER}px; border-radius: ${MARKER_WIDTH / 2}px;`;

        this._updateNextHours(airQuality);
        this._updatePollutants(airQuality);
    }

    _updateNextHours(airQuality) {
        const hours = nextAqiHours(airQuality);
        this._nextHoursSection.visible = hours.length > 0;

        for (const [index, column] of this._hourColumns.entries()) {
            const hour = hours[index];
            column.box.visible = hour !== undefined;
            if (hour === undefined)
                continue;

            // Translators: Label of the current hour in the hourly air quality forecast
            column.timeLabel.text = hour.label ?? _('Now');
            column.bar.visible = hour.band !== null;
            column.bandClass = setBandClass(column.bar, column.bandClass, hour.band);
            if (hour.band === null)
                continue;

            const barHeight = Math.max(Math.round(HOUR_BAR_MAX_HEIGHT * aqiScaleFraction(hour.aqi)), HOUR_BAR_MIN_HEIGHT);
            column.bar.style = `margin-top: ${HOUR_BAR_MAX_HEIGHT - barHeight}px; height: ${barHeight}px;`;
        }
    }

    _updatePollutants(airQuality) {
        const levels = pollutantLevels(airQuality);
        for (const [index, row] of this._pollutantRows.entries()) {
            const level = levels[index];
            row.nameLabel.text = POLLUTANT_NAMES[level.key];
            // Translators: a pollutant concentration in micrograms per cubic metre.
            // Translators: %d is a pollutant concentration. µg/m³ is micrograms per cubic metre.
            row.valueLabel.text = Number.isFinite(level.value) ? _('%d µg/m³').format(Math.round(level.value)) : '—';
            row.dot.visible = level.band !== null;
            row.levelLabel.text = level.band === null ? '—' : aqiBandName(level.band, _);
            row.bandClass = setBandClass(row.dot, row.bandClass, level.band);
        }
    }
});

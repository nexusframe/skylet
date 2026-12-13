// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import PangoCairo from 'gi://PangoCairo';
import St from 'gi://St';

import {gettext as _, pgettext} from 'resource:///org/gnome/shell/extensions/extension.js';

import {
    createLabelLayout, drawGridLabels, drawGridLines, drawVerticalLines, fillArea, foregroundRgb, FOG_ALPHA, GREY_COLOR, measureText,
    PRECIPITATION_COLORS, shadeHours, TEMPERATURE_COLOR, traceLine,
} from './chartDrawing.js';
import {centeredScale, findNowIndex, meteogramHours, zeroBasedScale} from '../lib/forecast.js';
import {convertTemperature, convertTemperatureDifference, convertWindSpeed, formatScaleNumber, windUnitLabel} from '../lib/units.js';

const BACK_ICON_SIZE = 16;
const FOOTER_OPACITY = 180;
const UNIT_OPACITY = 180;
const LABEL_COLUMN_WIDTH = 28;
const LABEL_GAP = 4;
const HOUR_SLOT_COUNT = 48;
const VISIBLE_HOUR_COUNT = 45;
const TIME_COLUMN_COUNT = 8;
const TIME_COLUMN_STEP = 6;
const FIRST_HOUR_OFFSET = 3;
const NIGHT_COLOR = [0, 0, 0];
const NIGHT_ALPHA = 0.25;
const SKY_COLOR = [0.6, 0.757, 0.945];
const SKY_ALPHA = 0.1;
const MIDNIGHT_ALPHA = 0.35;
const WIND_ARROW_BAND = 12;
const WIND_ARROW_Y = 6;
const WIND_ARROW_LENGTH = 8;
const WIND_ARROW_HEAD_LENGTH = 3;
const WIND_ARROW_HEAD_SPREAD = 0.5;
const WIND_ARROW_STEP = 3;
const WIND_ARROW_ALPHA = 0.8;
const PRECIPITATION_MIN_MM = 0.1;
const PRECIPITATION_BAR_GAP = 2;
const CHANCE_ALPHA = 0.85;
const CLOUD_CELL_ALPHA = 0.85;
const CLOUD_ROW_GAP = 2;
const CLOUD_SCALE = {min: 0, max: 3};
const WIND_AREA_ALPHA = 0.22;
const PRESSURE_AREA_ALPHA = 0.12;
const LINE_DASH = [4, 3];
const GREEN_COLOR = [0.341, 0.89, 0.537];
const GUST_COLOR = [0.722, 0.722, 0.745];
const FREEZING_LINE_COLOR = [0.384, 0.627, 0.918];
const FREEZING_LINE_ALPHA = 0.7;
const DAY_NAME_BAND = 12;
const DAY_NAME_GAP = 3;
const DAY_NAME_ALPHA = 0.85;

function createLineSwatch(styleClass) {
    return new St.Widget({style_class: styleClass});
}

function createDashSwatch(dashClass) {
    const swatch = new St.BoxLayout({style_class: 'skylet-legend-day-before'});
    swatch.add_child(new St.Widget({style_class: `skylet-legend-dash ${dashClass}`, y_align: Clutter.ActorAlign.CENTER}));
    swatch.add_child(new St.Widget({style_class: `skylet-legend-dash ${dashClass}`, y_align: Clutter.ActorAlign.CENTER}));
    return swatch;
}

export const MeteogramView = GObject.registerClass(
class MeteogramView extends St.BoxLayout {
    constructor(onBack, onOpenLink) {
        super({vertical: true, style_class: 'skylet-popup'});

        this._hours = [];
        this._freezingPoint = 0;
        this._series = {cloudsHigh: [], cloudsMid: [], cloudsLow: []};
        this._scales = {temperature: null, precipitation: null, wind: null, pressure: null};

        this.add_child(this._buildBackButton(onBack));
        this.add_child(this._buildTimeRow());
        this._buildPanels();

        const label = new St.Label({text: _('Weather data: Open-Meteo'), opacity: FOOTER_OPACITY});
        const footerButton = new St.Button({style_class: 'skylet-footer skylet-footer-link', can_focus: true, x_align: Clutter.ActorAlign.CENTER, child: label});
        footerButton.connect('clicked', () => onOpenLink('https://open-meteo.com/'));
        this.add_child(footerButton);
    }

    _buildBackButton(onBack) {
        const content = new St.BoxLayout();
        content.add_child(new St.Icon({icon_name: 'go-previous-symbolic', icon_size: BACK_ICON_SIZE, y_align: Clutter.ActorAlign.CENTER}));
        // Translators: Name of the view with 48 hours of temperature, precipitation, wind, pressure and clouds
        content.add_child(new St.Label({text: _('Meteogram'), y_align: Clutter.ActorAlign.CENTER}));

        this._backButton = new St.Button({
            style_class: 'skylet-back-button',
            child: content,
            can_focus: true,
            x_align: Clutter.ActorAlign.START,
        });
        this._backButton.connect('clicked', () => onBack());
        return this._backButton;
    }

    _buildTimeRow() {
        const row = new St.BoxLayout({style_class: 'skylet-meteogram-times', style: `margin-left: ${LABEL_COLUMN_WIDTH}px; margin-right: ${LABEL_COLUMN_WIDTH}px;`});
        row.layout_manager.homogeneous = true;
        this._timeLabels = [];
        for (let index = 0; index < TIME_COLUMN_COUNT; index++) {
            const label = new St.Label({style_class: 'skylet-hour-time', x_expand: true, x_align: Clutter.ActorAlign.CENTER});
            row.add_child(label);
            this._timeLabels.push(label);
        }
        return row;
    }

    _buildPanels() {
        // Translators: Legend of a meteogram panel
        const temperature = _('Temperature');
        // Translators: Legend of a meteogram panel
        const feelsLike = _('Feels like');
        // Translators: Legend of a meteogram panel
        const dewPoint = _('Dew point');
        // Translators: Legend of the hourly chart
        const rain = _('Rain');
        // Translators: Legend of the hourly chart
        const snow = _('Snow');
        // Translators: Legend of the hourly chart: rain or drizzle that freezes on the ground
        const freezingRain = _('Freezing rain');
        // Translators: Legend of a meteogram panel: line of the chance of precipitation
        const chance = _('Chance');
        // Translators: Legend of the meteogram precipitation panel when no hour has precipitation
        const noPrecipitation = _('No precipitation');
        // Translators: Legend of a meteogram panel
        const wind = _('Wind');
        // Translators: Legend of a meteogram panel. Wind gusts are short strong wind peaks.
        const gusts = _('Gusts');
        // Translators: Row name in the meteogram cloud panel: cloud layer high in the sky. At most 4 characters.
        const highClouds = pgettext('cloud layer, short', 'High');
        // Translators: Row name in the meteogram cloud panel: cloud layer at medium height. At most 4 characters.
        const midClouds = pgettext('cloud layer, short', 'Mid');
        // Translators: Row name in the meteogram cloud panel: cloud layer close to the ground. At most 4 characters.
        const lowClouds = pgettext('cloud layer, short', 'Low');
        // Translators: Legend of the meteogram cloud panel: a brighter cell means more cloud cover in that layer
        const cover = _('Cover 0–100 %');
        this._cloudLayerNames = [highClouds, midClouds, lowClouds];
        // Translators: Legend of the hourly chart
        const fog = _('Fog');

        // Translators: Title of a meteogram panel
        const temperatureTitle = _('Temperature');
        // Translators: Title of a meteogram panel
        const precipitationTitle = _('Precipitation');
        // Translators: Title of a meteogram panel
        const windTitle = _('Wind');
        // Translators: Title of a meteogram panel
        const pressureTitle = _('Pressure');
        // Translators: Title of a meteogram panel
        const cloudsTitle = _('Clouds');

        this._temperaturePanel = this._buildPanel(temperatureTitle, [
            {swatch: createLineSwatch('skylet-legend-today'), text: temperature},
            {swatch: createDashSwatch('skylet-legend-dash-temperature'), text: feelsLike},
            {swatch: createLineSwatch('skylet-legend-green'), text: dewPoint},
        ], area => this._drawPanel(area, this._scales.temperature, DAY_NAME_BAND, (cr, plot) => this._drawTemperatureContent(cr, plot)));
        this._precipitationPanel = this._buildPanel(precipitationTitle, [
            {swatch: createLineSwatch('skylet-legend-rain'), text: rain},
            {swatch: createLineSwatch('skylet-legend-snow'), text: snow},
            {swatch: createLineSwatch('skylet-legend-freezing'), text: freezingRain},
            {swatch: null, text: noPrecipitation},
            {swatch: createLineSwatch('skylet-legend-chance'), text: chance},
        ], area => this._drawPanel(area, this._scales.precipitation, 0, (cr, plot) => this._drawPrecipitation(cr, plot),
            scale => this._chanceLabels(scale)));
        this._windPanel = this._buildPanel(windTitle, [
            {swatch: createLineSwatch('skylet-legend-green'), text: wind},
            {swatch: createDashSwatch('skylet-legend-dash-gusts'), text: gusts},
        ], area => this._drawPanel(area, this._scales.wind, WIND_ARROW_BAND, (cr, plot) => this._drawWind(cr, plot)));
        this._pressurePanel = this._buildPanel(pressureTitle, [],
            area => this._drawPanel(area, this._scales.pressure, 0, (cr, plot) => this._drawPressure(cr, plot)));
        this._cloudsPanel = this._buildPanel(cloudsTitle, [
            {swatch: createLineSwatch('skylet-legend-cloud-cover'), text: cover},
            {swatch: createLineSwatch('skylet-legend-fog'), text: fog},
        ], area => this._drawPanel(area, CLOUD_SCALE, 0, (cr, plot) => this._drawClouds(cr, plot),
            () => this._cloudLayerLabels()));
        this._panels = [this._temperaturePanel, this._precipitationPanel, this._windPanel, this._pressurePanel, this._cloudsPanel];
    }

    _buildPanel(titleText, legendItems, onRepaint) {
        const center = Clutter.ActorAlign.CENTER;
        const unitLabel = new St.Label({style_class: 'skylet-subtitle', opacity: UNIT_OPACITY, y_align: center});
        const titleRow = new St.BoxLayout({style_class: 'skylet-meteogram-title'});
        titleRow.add_child(new St.Label({style_class: 'skylet-subtitle', text: titleText.toLocaleUpperCase(), y_align: center}));
        titleRow.add_child(unitLabel);

        const legendRow = new St.BoxLayout({style_class: 'skylet-meteogram-legend', visible: legendItems.length > 0});
        const legendBoxes = [];
        for (const item of legendItems) {
            const legendBox = new St.BoxLayout({style_class: 'skylet-hours-legend', y_align: center});
            if (item.swatch !== null) {
                item.swatch.y_align = center;
                legendBox.add_child(item.swatch);
            }
            legendBox.add_child(new St.Label({text: item.text, y_align: center}));
            legendRow.add_child(legendBox);
            legendBoxes.push(legendBox);
        }

        const area = new St.DrawingArea({style_class: 'skylet-meteogram-chart', x_expand: true});
        area.connect('repaint', repaintArea => onRepaint(repaintArea));

        const box = new St.BoxLayout({vertical: true, style_class: 'skylet-meteogram-panel'});
        box.add_child(titleRow);
        box.add_child(area);
        box.add_child(legendRow);
        this.add_child(box);
        return {box, unitLabel, area, legendBoxes};
    }

    focusBackButton() {
        this._backButton.grab_key_focus();
    }

    update({forecast, temperatureUnit, windUnit}) {
        if (forecast === null)
            return false;

        const hours = meteogramHours(forecast, findNowIndex(forecast), VISIBLE_HOUR_COUNT);
        if (hours.length === 0)
            return false;

        this._hours = hours;
        this._updateTimeLabels();
        this._updateLabels(temperatureUnit, windUnit);
        this._updateSeries(temperatureUnit, windUnit);
        for (const panel of this._panels)
            panel.area.queue_repaint();
        return true;
    }

    _updateTimeLabels() {
        for (const [column, label] of this._timeLabels.entries()) {
            const hour = this._hours[column * TIME_COLUMN_STEP];
            label.opacity = hour === undefined ? 0 : 255;
            if (hour === undefined)
                continue;

            if (column === 0)
                // Translators: Label of the current hour in the hourly forecast
                label.text = _('Now');
            else
                label.text = hour.isMidnight ? hour.weekday : hour.label;
        }
    }

    _updateLabels(temperatureUnit, windUnit) {
        this._temperaturePanel.unitLabel.text = temperatureUnit === 'fahrenheit' ? '°F' : '°C';
        // Translators: Millimetres of precipitation
        this._precipitationPanel.unitLabel.text = _('mm');
        this._windPanel.unitLabel.text = windUnitLabel(windUnit, _);
        // Translators: Hectopascal, unit of air pressure
        this._pressurePanel.unitLabel.text = _('hPa');
        this._cloudsPanel.unitLabel.text = '';

        const hasPrecipitation = kind => this._hours.some(hour => hour.precipitationKind === kind && hour.precipitation >= PRECIPITATION_MIN_MM);
        this._precipitationPanel.legendBoxes[0].visible = hasPrecipitation('rain');
        this._precipitationPanel.legendBoxes[1].visible = hasPrecipitation('snow');
        this._precipitationPanel.legendBoxes[2].visible = hasPrecipitation('freezing');
        this._precipitationPanel.legendBoxes[3].visible = !this._hours.some(hour => hour.precipitation >= PRECIPITATION_MIN_MM);
        this._cloudsPanel.legendBoxes[1].visible = this._hours.some(hour => hour.isFog);
    }

    _updateSeries(temperatureUnit, windUnit) {
        const hours = this._hours;
        const series = {
            temperature: hours.map(hour => convertTemperature(hour.temperature, temperatureUnit)),
            apparent: hours.map(hour => convertTemperature(hour.apparentTemperature, temperatureUnit)),
            dewPoint: hours.map(hour => convertTemperature(hour.dewPoint, temperatureUnit)),
            precipitation: hours.map(hour => hour.precipitation),
            chance: hours.map(hour => hour.precipitationProbability),
            windSpeed: hours.map(hour => convertWindSpeed(hour.windSpeed, windUnit)),
            windGusts: hours.map(hour => convertWindSpeed(hour.windGusts, windUnit)),
            pressure: hours.map(hour => hour.pressure),
            cloudsLow: hours.map(hour => hour.cloudCoverLow),
            cloudsMid: hours.map(hour => hour.cloudCoverMid),
            cloudsHigh: hours.map(hour => hour.cloudCoverHigh),
        };
        this._series = series;
        this._freezingPoint = convertTemperature(0, temperatureUnit);
        this._scales = {
            temperature: centeredScale([...series.temperature, ...series.apparent, ...series.dewPoint], convertTemperatureDifference(8, temperatureUnit)),
            precipitation: zeroBasedScale(series.precipitation, 1),
            wind: zeroBasedScale([...series.windSpeed, ...series.windGusts], convertWindSpeed(20, windUnit)),
            pressure: centeredScale(series.pressure, 10),
        };
    }

    _numberLabels(scale) {
        const count = Math.round((scale.max - scale.min) / scale.step) + 1;
        const marks = Array.from({length: count}, (_unused, index) => {
            const value = Number((scale.min + index * scale.step).toFixed(6));
            return {value, text: formatScaleNumber(value)};
        });
        return {left: marks, right: marks};
    }

    _chanceLabels(scale) {
        const right = [0, 50, 100].map(percent => {
            const value = scale.min + (scale.max - scale.min) * percent / 100;
            // Translators: %d is a percentage. %% prints the percent sign. Scale mark for the chance of precipitation.
            return {value, text: _('%d%%').format(percent)};
        });
        return {left: this._numberLabels(scale).left, right};
    }

    _cloudLayerLabels() {
        const marks = this._cloudLayerNames.map((name, row) => ({value: CLOUD_SCALE.max - row - 0.5, text: name}));
        return {left: marks, right: marks};
    }

    _drawPanel(area, scale, topBand, drawContent, makeLabels = labelScale => this._numberLabels(labelScale)) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        const themeNode = area.get_theme_node();
        const rgb = foregroundRgb(themeNode);
        const layout = createLabelLayout(cr, themeNode);
        const labelHeight = measureText(layout, '0').height;

        const plotLeft = LABEL_COLUMN_WIDTH;
        const plotRight = width - LABEL_COLUMN_WIDTH;
        const plotWidth = plotRight - plotLeft;
        const slot = plotWidth / HOUR_SLOT_COUNT;
        const positionX = index => plotLeft + (index + FIRST_HOUR_OFFSET) * slot;
        const top = topBand + Math.ceil(labelHeight / 2);
        const bottom = height - Math.ceil(labelHeight / 2);

        const positionY = value => bottom - (value - scale.min) / (scale.max - scale.min) * (bottom - top);
        const labels = scale === null ? {left: [], right: []} : makeLabels(scale);
        const marks = labels.left.map(label => ({y: positionY(label.value), text: label.text}));
        const rightMarks = labels.right.map(label => ({y: positionY(label.value), text: label.text}));
        drawGridLabels(cr, layout, marks, plotLeft - LABEL_GAP, rgb);
        drawGridLabels(cr, layout, rightMarks, plotRight + LABEL_GAP, rgb, true);

        cr.rectangle(plotLeft, 0, plotWidth, height);
        cr.clip();
        this._drawBackground(cr, {positionX, slot, height, rgb});
        drawGridLines(cr, marks, positionX(0) - slot / 2, plotRight, rgb);
        if (scale !== null)
            drawContent(cr, {positionX, positionY, slot, top, bottom, rgb, scale, layout, plotRight});

        cr.$dispose();
    }

    _drawBackground(cr, {positionX, slot, height, rgb}) {
        cr.setSourceRGBA(...SKY_COLOR, SKY_ALPHA);
        shadeHours(cr, this._hours.map(hour => hour.isDay), positionX, slot, 0, height);
        cr.setSourceRGBA(...NIGHT_COLOR, NIGHT_ALPHA);
        shadeHours(cr, this._hours.map(hour => !hour.isDay), positionX, slot, 0, height);
        cr.setSourceRGBA(...rgb, MIDNIGHT_ALPHA);
        drawVerticalLines(cr, this._hours.map(hour => hour.isMidnight), positionX, 0, height);
    }

    _strokeSeries(cr, values, plot, color, lineWidth) {
        cr.setSourceRGBA(...color, 1);
        cr.setLineWidth(lineWidth);
        traceLine(cr, values, plot.positionX, plot.positionY);
        cr.stroke();
    }

    _drawTemperatureContent(cr, plot) {
        this._drawTemperature(cr, plot);
        this._drawDayNames(cr, plot);
    }

    _drawFreezingLine(cr, plot) {
        if (!(plot.scale.min < this._freezingPoint && this._freezingPoint < plot.scale.max))
            return;
        const lineY = Math.round(plot.positionY(this._freezingPoint)) + 0.5;
        cr.setSourceRGBA(...FREEZING_LINE_COLOR, FREEZING_LINE_ALPHA);
        cr.setLineWidth(1);
        cr.moveTo(plot.positionX(0) - plot.slot / 2, lineY);
        cr.lineTo(plot.plotRight, lineY);
        cr.stroke();
    }

    _drawDayNames(cr, plot) {
        cr.setSourceRGBA(...plot.rgb, DAY_NAME_ALPHA);
        for (const [index, hour] of this._hours.entries()) {
            if (!hour.isMidnight)
                continue;
            const textWidth = measureText(plot.layout, hour.weekday).width;
            const x = Math.min(plot.positionX(index) + DAY_NAME_GAP, plot.plotRight - textWidth);
            cr.moveTo(x, 0);
            PangoCairo.show_layout(cr, plot.layout);
        }
    }

    _drawTemperature(cr, plot) {
        this._drawFreezingLine(cr, plot);
        cr.setLineJoin(Cairo.LineJoin.ROUND);
        this._strokeSeries(cr, this._series.dewPoint, plot, GREEN_COLOR, 1);
        cr.setDash(LINE_DASH, 0);
        this._strokeSeries(cr, this._series.apparent, plot, TEMPERATURE_COLOR, 1.5);
        cr.setDash([], 0);
        this._strokeSeries(cr, this._series.temperature, plot, TEMPERATURE_COLOR, 2);
    }

    _drawPrecipitation(cr, plot) {
        for (const [index, value] of this._series.precipitation.entries()) {
            if (!(value >= PRECIPITATION_MIN_MM))
                continue;
            const barTop = plot.positionY(value);
            cr.setSourceRGBA(...PRECIPITATION_COLORS[this._hours[index].precipitationKind], 1);
            cr.rectangle(plot.positionX(index) - (plot.slot - PRECIPITATION_BAR_GAP) / 2, barTop, plot.slot - PRECIPITATION_BAR_GAP, plot.bottom - barTop);
            cr.fill();
        }

        const chanceY = percent => plot.bottom - percent / 100 * (plot.bottom - plot.top);
        cr.setLineJoin(Cairo.LineJoin.ROUND);
        cr.setSourceRGBA(...plot.rgb, CHANCE_ALPHA);
        cr.setLineWidth(1.5);
        traceLine(cr, this._series.chance, plot.positionX, chanceY);
        cr.stroke();
    }

    _drawWind(cr, plot) {
        cr.setSourceRGBA(...GREEN_COLOR, WIND_AREA_ALPHA);
        fillArea(cr, this._series.windSpeed, plot.positionX, plot.positionY, plot.bottom);
        cr.setLineJoin(Cairo.LineJoin.ROUND);
        cr.setDash(LINE_DASH, 0);
        this._strokeSeries(cr, this._series.windGusts, plot, GUST_COLOR, 1.5);
        cr.setDash([], 0);
        this._strokeSeries(cr, this._series.windSpeed, plot, GREEN_COLOR, 2);

        cr.setSourceRGBA(...plot.rgb, WIND_ARROW_ALPHA);
        cr.setLineWidth(1);
        for (const [index, hour] of this._hours.entries()) {
            if (index % WIND_ARROW_STEP === 0 && Number.isFinite(hour.windDirection))
                this._traceWindArrow(cr, plot.positionX(index), hour.windDirection);
        }
        cr.stroke();
    }

    _traceWindArrow(cr, centerX, directionFrom) {
        const angle = (directionFrom + 180) * Math.PI / 180;
        const tipX = centerX + Math.sin(angle) * WIND_ARROW_LENGTH / 2;
        const tipY = WIND_ARROW_Y - Math.cos(angle) * WIND_ARROW_LENGTH / 2;
        cr.moveTo(centerX - Math.sin(angle) * WIND_ARROW_LENGTH / 2, WIND_ARROW_Y + Math.cos(angle) * WIND_ARROW_LENGTH / 2);
        cr.lineTo(tipX, tipY);
        for (const side of [-1, 1]) {
            const headAngle = angle + Math.PI + side * WIND_ARROW_HEAD_SPREAD;
            cr.moveTo(tipX, tipY);
            cr.lineTo(tipX + Math.sin(headAngle) * WIND_ARROW_HEAD_LENGTH, tipY - Math.cos(headAngle) * WIND_ARROW_HEAD_LENGTH);
        }
    }

    _drawPressure(cr, plot) {
        cr.setSourceRGBA(...plot.rgb, PRESSURE_AREA_ALPHA);
        fillArea(cr, this._series.pressure, plot.positionX, plot.positionY, plot.bottom);
        cr.setLineJoin(Cairo.LineJoin.ROUND);
        this._strokeSeries(cr, this._series.pressure, plot, plot.rgb, 1.5);
    }

    _drawClouds(cr, plot) {
        cr.setSourceRGBA(...GREY_COLOR, FOG_ALPHA);
        shadeHours(cr, this._hours.map(hour => hour.isFog), plot.positionX, plot.slot, plot.top, plot.bottom);
        const layers = [this._series.cloudsHigh, this._series.cloudsMid, this._series.cloudsLow];
        const rowHeight = (plot.bottom - plot.top) / layers.length;
        for (const [row, values] of layers.entries())
            this._drawCloudRow(cr, values, plot, plot.top + row * rowHeight, rowHeight - CLOUD_ROW_GAP);
    }

    _drawCloudRow(cr, values, plot, rowTop, rowHeight) {
        for (const [index, cover] of values.entries()) {
            if (!(cover > 0))
                continue;
            const left = Math.round(plot.positionX(index) - plot.slot / 2);
            const right = Math.round(plot.positionX(index) + plot.slot / 2);
            cr.setSourceRGBA(...plot.rgb, CLOUD_CELL_ALPHA * cover / 100);
            cr.rectangle(left, rowTop, right - left, rowHeight);
            cr.fill();
        }
    }
});

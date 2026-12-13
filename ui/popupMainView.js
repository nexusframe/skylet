// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {gettext as _, ngettext} from 'resource:///org/gnome/shell/extensions/extension.js';

import {
    createLabelLayout, drawGridLabels, drawGridLines, fillArea, foregroundRgb, FOG_ALPHA, GREY_COLOR, measureText, PRECIPITATION_COLORS,
    shadeHours, TEMPERATURE_COLOR, traceLine,
} from './chartDrawing.js';
import {aqiBandName, europeanAqiBand} from '../lib/airQuality.js';
import {compareAqiWithYesterday, compareWithYesterday} from '../lib/compare.js';
import {findNowIndex, findRainWindow, nextHours, pressureTrend, sevenDays, temperatureRange, todayHighLow, todayMoonTimes} from '../lib/forecast.js';
import {moonPhaseName} from '../lib/moon.js';
import {formatCompassPoint, formatTemperature, formatTemperatureDifference, formatWindSpeed} from '../lib/units.js';
import {weatherDescription, weatherIconName} from '../lib/weatherCodes.js';

const CURRENT_ICON_SIZE = 64;
const HOUR_ICON_SIZE = 24;
const MOON_ICON_SIZE = 32;
const FULL_MOON_PHASE_INDEX = 4;
const HOUR_COLUMN_COUNT = 8;
const HOUR_COLUMN_STEP = 3;
const CHART_HOUR_COUNT = 24;
const GRID_PERCENTS = [100, 50, 0];
const GRID_LABEL_GAP = 4;
const PRECIPITATION_BAR_GAP = 4;
const PRECIPITATION_MIN_PERCENT = 10;
const TODAY_AREA_ALPHA = 0.14;
const TODAY_LINE_WIDTH = 2;
const DAY_BEFORE_LINE_WIDTH = 1.5;
const DAY_BEFORE_DASH = [4, 3];
const NOW_DOT_RADIUS = 3;
const CHEVRON_ICON_SIZE = 16;
const FOOTER_OPACITY = 180;
const FULL_OPACITY = 255;
const CUP_ICON_SIZE = 16;
const DAY_ROW_COUNT = 7;
const DAY_ICON_SIZE = 24;
const DAY_BAR_WIDTH = 140;
const DAY_TRACK_HEIGHT = 6;
const DAY_DOT_SIZE = 10;
const DAY_DOT_BORDER = 1;
const DAY_TRACK_MARGIN = (DAY_DOT_SIZE - DAY_TRACK_HEIGHT) / 2;

function formatAge(ageMinutes) {
    if (ageMinutes === null)
        // Translators: Shown while the first forecast loads
        return _('Loading…');
    if (ageMinutes < 1)
        return _('Updated just now');
    if (ageMinutes < 60)
        // Translators: %d is the number of minutes since the last update
        return ngettext('Updated %d min ago', 'Updated %d min ago', ageMinutes).format(ageMinutes);

    const hours = Math.floor(ageMinutes / 60);
    // Translators: %d is the number of hours since the last update. h is hours.
    return ngettext('Updated %d h ago', 'Updated %d h ago', hours).format(hours);
}

function precipitationReasonText({timing, kind}) {
    if (kind === 'snow') {
        if (timing === 'now')
            // Translators: Shown in the popup while it snows.
            return _('Snowing now');
        // Translators: Shown in the popup when snow starts within 15 minutes. min is minutes.
        return _('Snow in 15 min');
    }
    if (timing === 'now')
        // Translators: Shown in the popup while it rains.
        return _('Raining now');
    // Translators: Shown in the popup when rain starts within 15 minutes. min is minutes.
    return _('Rain in 15 min');
}

function pressureText(trend) {
    switch (trend) {
    case 'falling':
    case 'falling-fast':
        // Translators: Air pressure is falling. The arrow points down.
        return _('Pressure ↓');
    case 'rising':
    case 'rising-fast':
        // Translators: Air pressure is rising. The arrow points up.
        return _('Pressure ↑');
    default:
        // Translators: Air pressure does not change
        return _('Pressure steady');
    }
}

function temperatureComparisonText(temperature, temperatureUnit) {
    const difference = formatTemperatureDifference(temperature.delta, temperatureUnit);
    if (temperature.much)
        // Translators: %s is the temperature difference, e.g. 8°
        return (temperature.delta > 0 ? _('Much warmer than yesterday (%s)') : _('Much colder than yesterday (%s)')).format(difference);
    // Translators: %s is the temperature difference, e.g. 3°
    return (temperature.delta > 0 ? _('%s warmer than yesterday') : _('%s colder than yesterday')).format(difference);
}

function secondaryPhrase(secondary) {
    switch (secondary) {
    case 'windier':
        // Translators: Short phrase after a dot, e.g. · windier. It compares wind with yesterday.
        return _('windier');
    case 'calmer-wind':
        // Translators: Short phrase after a dot. It compares wind with yesterday.
        return _('calmer wind');
    case 'rain-today':
        // Translators: Short phrase after a dot. It compares rain with yesterday.
        return _('rain today');
    case 'dry-today':
    default:
        // Translators: Short phrase after a dot. It compares rain with yesterday.
        return _('dry today');
    }
}

function secondaryComparisonText(secondary) {
    switch (secondary) {
    case 'windier':
        return _('Windier than yesterday');
    case 'calmer-wind':
        return _('Calmer wind than yesterday');
    case 'rain-today':
        return _('Rain today');
    case 'dry-today':
        return _('Dry today');
    default:
        return _('About the same as yesterday');
    }
}

export const PopupMainView = GObject.registerClass(
class PopupMainView extends St.BoxLayout {
    constructor(onOpenPreferences, onOpenAirQuality, onOpenDay, onOpenMeteogram, onOpenLink, support) {
        super({vertical: true, style_class: 'skylet-popup'});

        this._precipitationReasonLabel = new St.Label({style_class: 'skylet-reason'});
        this.add_child(this._precipitationReasonLabel);
        this._airReasonLabel = new St.Label({style_class: 'skylet-reason'});
        this.add_child(this._airReasonLabel);

        this._locationLabel = new St.Label({style_class: 'skylet-location'});
        this._ageLabel = new St.Label({style_class: 'skylet-subtitle'});
        this._updateErrorLabel = new St.Label({style_class: 'skylet-subtitle', text: _("Couldn't update")});

        const headerText = new St.BoxLayout({vertical: true, x_expand: true});
        headerText.add_child(this._locationLabel);
        headerText.add_child(this._ageLabel);
        headerText.add_child(this._updateErrorLabel);

        const preferencesButton = new St.Button({
            style_class: 'icon-button skylet-header-button',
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
        this._buildCompareSection();
        this._buildNextHoursSection(onOpenMeteogram);
        this._buildSevenDaysSection(onOpenDay);
        this._buildCardsSection(onOpenAirQuality);
        this._buildFooter(onOpenLink, support);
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

    _buildCompareSection() {
        this._compareMainLabel = new St.Label({style_class: 'skylet-compare-main'});
        this._compareSecondaryLabel = new St.Label();

        this._compareSection = new St.BoxLayout({style_class: 'skylet-section skylet-compare skylet-compare-box'});
        this._compareSection.add_child(this._compareMainLabel);
        this._compareSection.add_child(this._compareSecondaryLabel);
        this.add_child(this._compareSection);
    }

    _buildNextHoursSection(onOpenMeteogram) {
        const columnsBox = new St.BoxLayout({style_class: 'skylet-hours'});
        columnsBox.layout_manager.homogeneous = true;
        this._hourColumns = [];
        for (let index = 0; index < HOUR_COLUMN_COUNT; index++) {
            const column = {
                box: new St.BoxLayout({vertical: true, x_expand: true, style_class: 'skylet-hour'}),
                timeLabel: new St.Label({style_class: 'skylet-hour-time', x_align: Clutter.ActorAlign.CENTER}),
                icon: new St.Icon({icon_size: HOUR_ICON_SIZE, x_align: Clutter.ActorAlign.CENTER}),
                temperatureLabel: new St.Label({x_align: Clutter.ActorAlign.CENTER}),
            };
            column.box.add_child(column.timeLabel);
            column.box.add_child(column.icon);
            column.box.add_child(column.temperatureLabel);
            columnsBox.add_child(column.box);
            this._hourColumns.push(column);
        }

        const center = Clutter.ActorAlign.CENTER;
        this._hoursLegend = new St.BoxLayout({style_class: 'skylet-hours-legend', y_align: center});
        this._hoursLegend.add_child(new St.Widget({style_class: 'skylet-legend-today', y_align: center}));
        // Translators: Label of today's line in the legend and in the 7-day list
        this._hoursLegend.add_child(new St.Label({text: _('Today'), y_align: center}));
        const dayBeforeSwatch = new St.BoxLayout({style_class: 'skylet-legend-day-before', y_align: center});
        dayBeforeSwatch.add_child(new St.Widget({style_class: 'skylet-legend-dash', y_align: center}));
        dayBeforeSwatch.add_child(new St.Widget({style_class: 'skylet-legend-dash', y_align: center}));
        this._hoursLegend.add_child(dayBeforeSwatch);
        // Translators: Legend of the dashed line: the same hours one day earlier
        this._hoursLegend.add_child(new St.Label({text: _('Day before'), y_align: center}));

        this._hoursChart = new St.DrawingArea({style_class: 'skylet-hours-chart', x_expand: true});
        this._hoursChart.connect('repaint', area => this._drawHoursChart(area));
        this._chartHours = [];
        this._chartRange = null;
        this._chartShowsDayBefore = false;

        this._precipitationLegend = new St.BoxLayout({style_class: 'skylet-hours-legend skylet-precipitation-legend'});
        this._rainLegendItem = new St.BoxLayout({style_class: 'skylet-hours-legend'});
        this._rainLegendItem.add_child(new St.Widget({style_class: 'skylet-legend-rain', y_align: center}));
        // Translators: Legend of the hourly chart
        this._rainLegendItem.add_child(new St.Label({text: _('Rain'), y_align: center}));
        this._snowLegendItem = new St.BoxLayout({style_class: 'skylet-hours-legend'});
        this._snowLegendItem.add_child(new St.Widget({style_class: 'skylet-legend-snow', y_align: center}));
        // Translators: Legend of the hourly chart
        this._snowLegendItem.add_child(new St.Label({text: _('Snow'), y_align: center}));
        this._freezingLegendItem = new St.BoxLayout({style_class: 'skylet-hours-legend'});
        this._freezingLegendItem.add_child(new St.Widget({style_class: 'skylet-legend-freezing', y_align: center}));
        // Translators: Legend of the hourly chart: rain or drizzle that freezes on the ground
        this._freezingLegendItem.add_child(new St.Label({text: _('Freezing rain'), y_align: center}));
        this._fogLegendItem = new St.BoxLayout({style_class: 'skylet-hours-legend'});
        this._fogLegendItem.add_child(new St.Widget({style_class: 'skylet-legend-fog', y_align: center}));
        // Translators: Legend of the hourly chart
        this._fogLegendItem.add_child(new St.Label({text: _('Fog'), y_align: center}));
        this._precipitationLegend.add_child(this._rainLegendItem);
        this._precipitationLegend.add_child(this._snowLegendItem);
        this._precipitationLegend.add_child(this._freezingLegendItem);
        this._precipitationLegend.add_child(this._fogLegendItem);

        this._nextHoursSection = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        const hoursCard = new St.BoxLayout({vertical: true, x_expand: true, style_class: 'skylet-hours-card-content'});
        hoursCard.add_child(columnsBox);
        hoursCard.add_child(this._hoursChart);
        hoursCard.add_child(this._precipitationLegend);

        const hoursTitle = new St.BoxLayout();
        hoursTitle.add_child(new St.Label({
            style_class: 'skylet-subtitle',
            text: _('Next hours').toLocaleUpperCase(),
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        hoursTitle.add_child(this._hoursLegend);
        hoursTitle.add_child(new St.Icon({
            icon_name: 'go-next-symbolic',
            icon_size: CHEVRON_ICON_SIZE,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'skylet-hours-chevron',
        }));

        // Translators: Name of the view with 48 hours of temperature, precipitation, wind, pressure and clouds
        const meteogramName = _('Meteogram');
        this._hoursCardButton = new St.Button({
            style_class: 'skylet-card skylet-card-button',
            x_expand: true,
            can_focus: true,
            accessible_name: meteogramName,
            child: hoursCard,
        });
        this._hoursCardButton.connect('clicked', () => onOpenMeteogram());

        this._nextHoursSection.add_child(hoursTitle);
        this._nextHoursSection.add_child(this._hoursCardButton);
        this.add_child(this._nextHoursSection);
    }

    _buildSevenDaysSection(onOpenDay) {
        const daysBox = new St.BoxLayout({vertical: true, style_class: 'skylet-days'});
        const center = Clutter.ActorAlign.CENTER;
        this._dayRows = [];
        for (let index = 0; index < DAY_ROW_COUNT; index++) {
            const row = {
                date: null,
                box: new St.BoxLayout({style_class: 'skylet-day', x_expand: true}),
                nameLabel: new St.Label({x_expand: true, y_align: center}),
                icon: new St.Icon({icon_size: DAY_ICON_SIZE, y_align: center}),
                chanceLabel: new St.Label({style_class: 'skylet-day-chance', y_align: center}),
                lowLabel: new St.Label({style_class: 'skylet-day-temperature skylet-day-low', y_align: center}),
                bar: new St.Widget({
                    layout_manager: new Clutter.FixedLayout(),
                    y_align: center,
                    style: `width: ${DAY_BAR_WIDTH}px; height: ${DAY_DOT_SIZE}px;`,
                }),
                track: new St.Widget({style_class: 'skylet-day-track'}),
                segment: new St.Widget({style_class: 'skylet-day-range'}),
                dot: new St.Widget({style_class: 'skylet-day-now'}),
                highLabel: new St.Label({style_class: 'skylet-day-temperature', y_align: center}),
            };
            row.track.style = `margin-top: ${DAY_TRACK_MARGIN}px; width: ${DAY_BAR_WIDTH}px; height: ${DAY_TRACK_HEIGHT}px; `
                + `border-radius: ${DAY_TRACK_HEIGHT / 2}px;`;
            row.bar.add_child(row.track);
            row.bar.add_child(row.segment);
            row.bar.add_child(row.dot);
            row.box.add_child(row.nameLabel);
            row.box.add_child(row.icon);
            row.box.add_child(row.chanceLabel);
            row.box.add_child(row.lowLabel);
            row.box.add_child(row.bar);
            row.box.add_child(row.highLabel);
            row.button = new St.Button({style_class: 'skylet-day-button', child: row.box, can_focus: true, x_expand: true});
            row.button.connect('clicked', () => onOpenDay(row.date));
            daysBox.add_child(row.button);
            this._dayRows.push(row);
        }

        this._sevenDaysSection = new St.BoxLayout({vertical: true, style_class: 'skylet-section'});
        this._sevenDaysSection.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('7 days').toLocaleUpperCase()}));
        this._sevenDaysSection.add_child(daysBox);
        this.add_child(this._sevenDaysSection);
    }

    _buildCardsSection(onOpenAirQuality) {
        const center = Clutter.ActorAlign.CENTER;
        this._aqiBandClass = null;
        this._aqiValueLabel = new St.Label({style_class: 'skylet-aqi-value', y_align: center});
        this._aqiDot = new St.Widget({style_class: 'skylet-aqi-dot', y_align: center});
        this._aqiLevelLabel = new St.Label({y_align: center});
        this._aqiCompareLabel = new St.Label({style_class: 'skylet-subtitle'});
        this._aqiUnavailableLabel = new St.Label({text: _('Air data unavailable')});

        this._aqiRow = new St.BoxLayout({style_class: 'skylet-aqi-row'});
        this._aqiRow.add_child(this._aqiValueLabel);
        this._aqiRow.add_child(this._aqiDot);
        this._aqiRow.add_child(this._aqiLevelLabel);

        const airCardContent = new St.BoxLayout({vertical: true});
        const airTitle = new St.BoxLayout();
        airTitle.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('Air quality'), x_expand: true}));
        this._airChevron = new St.Icon({icon_name: 'go-next-symbolic', icon_size: CHEVRON_ICON_SIZE});
        airTitle.add_child(this._airChevron);
        airCardContent.add_child(airTitle);
        airCardContent.add_child(this._aqiRow);
        airCardContent.add_child(this._aqiCompareLabel);
        airCardContent.add_child(this._aqiUnavailableLabel);

        this._airCard = new St.Button({style_class: 'skylet-card skylet-card-button', x_expand: true, can_focus: true, child: airCardContent});
        this._airCard.connect('clicked', () => onOpenAirQuality());

        this._moonIcon = new St.Icon({icon_size: MOON_ICON_SIZE, y_align: center});
        this._moonPhaseLabel = new St.Label({style_class: 'skylet-moon-phase', y_align: center});
        this._moonLitLabel = new St.Label({style_class: 'skylet-subtitle'});
        this._moonTimesLabel = new St.Label({style_class: 'skylet-subtitle'});
        for (const label of [this._moonLitLabel, this._moonTimesLabel]) {
            label.clutter_text.line_wrap = true;
            label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        }

        const moonRow = new St.BoxLayout({style_class: 'skylet-moon-row'});
        moonRow.add_child(this._moonIcon);
        moonRow.add_child(this._moonPhaseLabel);

        this._moonCard = new St.BoxLayout({vertical: true, style_class: 'skylet-card', x_expand: true});
        // Translators: Title of the card with the moon phase
        this._moonCard.add_child(new St.Label({style_class: 'skylet-subtitle', text: _('Moon')}));
        this._moonCard.add_child(moonRow);
        this._moonCard.add_child(this._moonLitLabel);
        this._moonCard.add_child(this._moonTimesLabel);

        this._cardsSection = new St.BoxLayout({style_class: 'skylet-section skylet-cards'});
        this._cardsSection.layout_manager.homogeneous = true;
        this._cardsSection.add_child(this._airCard);
        this._cardsSection.add_child(this._moonCard);
        this.add_child(this._cardsSection);
    }

    _buildFooter(onOpenLink, support) {
        // Translators: Footer. Open-Meteo and CAMS are data source names. The dot separates them.
        const label = new St.Label({text: _('Weather and air data: Open-Meteo · CAMS'), opacity: FOOTER_OPACITY});
        const attribution = new St.Button({
            style_class: 'skylet-footer skylet-footer-link', can_focus: true, x_expand: true, x_align: Clutter.ActorAlign.CENTER, child: label,
        });
        attribution.connect('clicked', () => onOpenLink('https://open-meteo.com/'));

        this._footerRow = new St.BoxLayout();
        if (support === null) {
            this._footerRow.add_child(attribution);
        } else {
            const supportButton = this._buildSupportButton(support);
            const spacer = new St.Widget();
            spacer.add_constraint(new Clutter.BindConstraint({source: supportButton, coordinate: Clutter.BindCoordinate.WIDTH}));
            this._footerRow.add_child(spacer);
            this._footerRow.add_child(attribution);
            this._footerRow.add_child(supportButton);
        }
        this.add_child(this._footerRow);
    }

    _buildSupportButton({gicon, onOpen}) {
        const button = new St.Button({
            // Translators: Accessible name of the coffee-cup button in the popup footer
            style_class: 'skylet-support-button', can_focus: true, accessible_name: _('Support Skylet'),
            child: new St.Icon({gicon, icon_size: CUP_ICON_SIZE}), opacity: FOOTER_OPACITY,
            y_align: Clutter.ActorAlign.CENTER,
        });
        const updateOpacity = () => {
            button.opacity = button.hover || button.has_key_focus() ? FULL_OPACITY : FOOTER_OPACITY;
        };
        button.connect('notify::hover', updateOpacity);
        button.connect('key-focus-in', updateOpacity);
        button.connect('key-focus-out', updateOpacity);
        button.connect('clicked', () => onOpen());
        return button;
    }

    focusNextHoursCard() {
        this._hoursCardButton.grab_key_focus();
    }

    focusAirCard() {
        this._airCard.grab_key_focus();
    }

    focusDayRow(date) {
        const row = this._dayRows.find(candidate => candidate.button.visible && candidate.date === date);
        if (row !== undefined)
            row.button.grab_key_focus();
    }

    update({
        precipitationReason, aqiDot, locationName, ageMinutes, showUpdateError, forecast, airQuality,
        temperatureUnit, windUnit, compareEnabled, compareMetric, compareThreshold, moon, moonIcon,
    }) {
        const hasLocation = locationName !== '';

        this._precipitationReasonLabel.visible = precipitationReason !== null;
        if (precipitationReason !== null)
            this._precipitationReasonLabel.text = precipitationReasonText(precipitationReason);

        this._airReasonLabel.visible = aqiDot && airQuality !== null;
        if (this._airReasonLabel.visible)
            // Translators: Shown in the popup when the air quality dot is on. %s is the air quality level name, for example "Poor".
            this._airReasonLabel.text = _('Air quality: %s').format(aqiBandName(europeanAqiBand(airQuality.current.european_aqi), _));

        this._locationLabel.text = hasLocation ? locationName : _('No location set');

        this._ageLabel.text = formatAge(ageMinutes);
        this._ageLabel.visible = hasLocation && !(ageMinutes === null && showUpdateError);

        this._updateErrorLabel.visible = hasLocation && showUpdateError;

        this._currentSection.visible = forecast !== null;
        this._compareSection.visible = false;
        this._nextHoursSection.visible = forecast !== null;
        this._sevenDaysSection.visible = forecast !== null;
        this._cardsSection.visible = forecast !== null;
        this._footerRow.visible = forecast !== null;
        if (forecast !== null) {
            const nowIndex = findNowIndex(forecast);
            this._updateCurrentSection(forecast, nowIndex, temperatureUnit, windUnit);
            this._updateCompareSection(forecast, nowIndex, temperatureUnit, compareEnabled, compareMetric, compareThreshold);
            this._updateNextHoursSection(forecast, nowIndex, temperatureUnit, compareEnabled);
            this._updateSevenDaysSection(forecast, temperatureUnit);
            this._updateAirCard(airQuality);
            this._updateMoonCard(forecast, moon, moonIcon);
        }
    }

    _updateMoonCard(forecast, moon, moonIcon) {
        const percent = Math.round(moon.illumination * 100);
        const days = moon.daysToFull;
        const {rise, set} = todayMoonTimes(forecast);

        this._moonIcon.gicon = moonIcon;
        this._moonPhaseLabel.text = moonPhaseName(moon.phaseIndex, _);
        this._moonLitLabel.text = moon.phaseIndex === FULL_MOON_PHASE_INDEX
            // Translators: %d is how much of the moon is lit, in percent. The full moon label shows only this.
            ? _('%d%% lit').format(percent)
            // Translators: The first %d is how much of the moon is lit, in percent. The second %d is the number of days until the full moon. The dot separates the two parts.
            : ngettext('%d%% lit · full in %d day', '%d%% lit · full in %d days', days).format(percent, days);
        // Translators: Moon rise and set times. Each %s is a clock time, e.g. Rise 18:42 · Set 06:10. The dot separates the two parts.
        this._moonTimesLabel.text = _('Rise %s · Set %s').format(rise ?? '—', set ?? '—');
    }

    _updateAirCard(airQuality) {
        const rawAqi = airQuality === null ? NaN : airQuality.current.european_aqi;
        const aqi = Number.isFinite(rawAqi) ? Math.round(rawAqi) : NaN;
        const band = europeanAqiBand(aqi);
        const available = band !== null;

        this._airCard.reactive = available;
        this._airCard.can_focus = available;
        this._airChevron.visible = available;
        this._aqiRow.visible = available;
        this._aqiUnavailableLabel.visible = !available;
        const comparison = available ? compareAqiWithYesterday(airQuality) : null;
        this._aqiCompareLabel.visible = comparison !== null;
        if (!available)
            return;

        this._aqiValueLabel.text = String(aqi);
        this._aqiLevelLabel.text = aqiBandName(band, _);
        if (this._aqiBandClass !== null)
            this._aqiDot.remove_style_class_name(this._aqiBandClass);
        this._aqiBandClass = `skylet-aqi-${band}`;
        this._aqiDot.add_style_class_name(this._aqiBandClass);

        if (comparison !== null) {
            // Translators: %d is the European AQI value of yesterday
            const text = comparison.direction === 'better' ? _('Better than yesterday (%d)') : _('Worse than yesterday (%d)');
            this._aqiCompareLabel.text = text.format(comparison.yesterdayAqi);
        }
    }

    _updateCurrentSection(forecast, nowIndex, temperatureUnit, windUnit) {
        const current = forecast.current;
        const {high, low} = todayHighLow(forecast);

        this._currentIcon.icon_name = weatherIconName(current.weather_code, current.is_day === 1);
        this._temperatureLabel.text = formatTemperature(current.temperature_2m, temperatureUnit);
        this._conditionLabel.text = weatherDescription(current.weather_code, _);
        // Translators: Apparent temperature, then the day's high (H) and low (L) temperatures. Each %s is a temperature. The dot separates the parts.
        this._feelsLikeLabel.text = _('Feels like %s · H %s L %s').format(
            formatTemperature(current.apparent_temperature, temperatureUnit),
            formatTemperature(high, temperatureUnit),
            formatTemperature(low, temperatureUnit));

        const windSpeed = formatWindSpeed(current.wind_speed_10m, windUnit, _);
        this._windChip.text = `${windSpeed} ${formatCompassPoint(current.wind_direction_10m, _)}`.trim();

        const uvIndex = Number.isFinite(current.uv_index) ? String(Math.round(current.uv_index)) : '--';
        // Translators: UV is ultraviolet. %s is the UV index number.
        this._uvChip.text = _('UV %s').format(uvIndex);

        const trend = pressureTrend(forecast, nowIndex);
        this._pressureChip.visible = trend !== null;
        this._pressureChip.text = pressureText(trend);

        const rainWindow = findRainWindow(forecast, nowIndex);
        this._rainHintLabel.visible = rainWindow !== null;
        if (rainWindow !== null)
            // Translators: The two %s are the start and end clock times of the likely rain, e.g. 14:00–16:00
            this._rainHintLabel.text = _('Rain likely %s–%s').format(rainWindow.start, rainWindow.end);
    }

    _updateCompareSection(forecast, nowIndex, temperatureUnit, compareEnabled, compareMetric, compareThreshold) {
        const comparison = compareEnabled ? compareWithYesterday(forecast, nowIndex, compareMetric, compareThreshold, temperatureUnit) : null;
        this._compareSection.visible = comparison !== null;
        if (comparison === null)
            return;

        const {temperature, secondary} = comparison;
        this._compareSecondaryLabel.visible = temperature !== null && secondary !== null;
        if (temperature === null) {
            this._compareMainLabel.text = secondaryComparisonText(secondary);
            return;
        }

        this._compareMainLabel.text = temperatureComparisonText(temperature, temperatureUnit);
        if (secondary !== null)
            this._compareSecondaryLabel.text = `· ${secondaryPhrase(secondary)}`;
    }

    _updateNextHoursSection(forecast, nowIndex, temperatureUnit, compareEnabled) {
        const hours = nextHours(forecast, nowIndex);
        const showDayBefore = compareEnabled && hours.some(hour => Number.isFinite(hour.yesterdayTemperature));
        this._nextHoursSection.visible = hours.length > 0;
        this._hoursLegend.visible = showDayBefore;

        for (const [index, column] of this._hourColumns.entries()) {
            const hour = hours[index * HOUR_COLUMN_STEP];
            column.box.opacity = hour === undefined ? 0 : 255;
            if (hour === undefined)
                continue;

            // Translators: Label of the current hour in the hourly forecast
            column.timeLabel.text = hour.label ?? _('Now');
            column.icon.icon_name = weatherIconName(hour.weatherCode, hour.isDay);
            column.temperatureLabel.text = formatTemperature(hour.temperature, temperatureUnit);
        }

        const hasPrecipitation = kind => hours.some(hour => hour.precipitationKind === kind && hour.precipitationProbability >= PRECIPITATION_MIN_PERCENT);
        this._rainLegendItem.visible = hasPrecipitation('rain');
        this._snowLegendItem.visible = hasPrecipitation('snow');
        this._freezingLegendItem.visible = hasPrecipitation('freezing');
        this._fogLegendItem.visible = hours.some(hour => hour.isFog);
        this._precipitationLegend.visible = [this._rainLegendItem, this._snowLegendItem, this._freezingLegendItem, this._fogLegendItem].some(item => item.visible);

        this._chartHours = hours;
        this._chartShowsDayBefore = showDayBefore;
        this._chartRange = temperatureRange(hours, showDayBefore);
        this._hoursChart.queue_repaint();
    }

    _drawHoursChart(area) {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        const hours = this._chartHours;
        const range = this._chartRange;
        const themeNode = area.get_theme_node();
        const foreground = foregroundRgb(themeNode);
        const labelLayout = createLabelLayout(cr, themeNode);
        const gridTexts = GRID_PERCENTS.map(percent =>
            // Translators: %d is a percentage. %% prints the percent sign. Scale mark for the chance of precipitation.
            _('%d%%').format(percent));
        const labelSizes = gridTexts.map(text => measureText(labelLayout, text));
        const labelHeight = Math.max(...labelSizes.map(size => size.height));
        const labelWidth = Math.max(...labelSizes.map(size => size.width));

        const slot = width / CHART_HOUR_COUNT;
        const plotRight = width - labelWidth - GRID_LABEL_GAP;
        const lineTop = Math.ceil(labelHeight / 2);
        const lineBottom = height - Math.ceil(labelHeight / 2);
        const lineHeight = lineBottom - lineTop;
        const positionX = index => (index + 1.5) * slot;
        const percentY = percent => lineBottom - lineHeight * percent / 100;
        const positionY = temperature => {
            if (range.max === range.min)
                return lineTop + lineHeight / 2;
            return lineBottom - (temperature - range.min) / (range.max - range.min) * lineHeight;
        };

        const marks = GRID_PERCENTS.map((percent, index) => ({y: percentY(percent), text: gridTexts[index]}));
        drawGridLabels(cr, labelLayout, marks, width, foreground);

        cr.rectangle(0, 0, plotRight, height);
        cr.clip();

        cr.setSourceRGBA(...GREY_COLOR, FOG_ALPHA);
        shadeHours(cr, hours.map(hour => hour.isFog), positionX, slot, 0, height);
        drawGridLines(cr, marks, positionX(0) - slot / 2, plotRight, foreground);

        if (range !== null) {
            cr.setSourceRGBA(...TEMPERATURE_COLOR, TODAY_AREA_ALPHA);
            fillArea(cr, hours.map(hour => hour.temperature), positionX, positionY, lineBottom);
        }

        for (const [index, hour] of hours.entries()) {
            const probability = hour.precipitationProbability;
            if (!Number.isFinite(probability) || probability < PRECIPITATION_MIN_PERCENT)
                continue;
            const barHeight = Math.round(lineHeight * probability / 100);
            cr.setSourceRGBA(...PRECIPITATION_COLORS[hour.precipitationKind], 1);
            cr.rectangle(positionX(index) - (slot - PRECIPITATION_BAR_GAP) / 2, lineBottom - barHeight, slot - PRECIPITATION_BAR_GAP, barHeight);
            cr.fill();
        }

        if (range !== null) {
            cr.setLineJoin(Cairo.LineJoin.ROUND);
            if (this._chartShowsDayBefore) {
                cr.setSourceRGBA(...GREY_COLOR, 1);
                cr.setLineWidth(DAY_BEFORE_LINE_WIDTH);
                cr.setDash(DAY_BEFORE_DASH, 0);
                traceLine(cr, hours.map(hour => hour.yesterdayTemperature), positionX, positionY);
                cr.stroke();
                cr.setDash([], 0);
            }

            cr.setSourceRGBA(...TEMPERATURE_COLOR, 1);
            cr.setLineWidth(TODAY_LINE_WIDTH);
            traceLine(cr, hours.map(hour => hour.temperature), positionX, positionY);
            cr.stroke();

            if (hours.length > 0 && Number.isFinite(hours[0].temperature)) {
                cr.arc(positionX(0), positionY(hours[0].temperature), NOW_DOT_RADIUS, 0, 2 * Math.PI);
                cr.fill();
            }
        }

        cr.$dispose();
    }

    _updateSevenDaysSection(forecast, temperatureUnit) {
        const days = sevenDays(forecast);
        this._sevenDaysSection.visible = days.length > 0;

        for (const [index, row] of this._dayRows.entries()) {
            const day = days[index];
            row.button.visible = day !== undefined;
            if (day === undefined)
                continue;

            row.date = day.date;
            // Translators: Label of today's line in the legend and in the 7-day list
            row.nameLabel.text = day.label ?? _('Today');
            row.icon.icon_name = weatherIconName(day.weatherCode, true);
            row.lowLabel.text = formatTemperature(day.low, temperatureUnit);
            row.highLabel.text = formatTemperature(day.high, temperatureUnit);

            const chance = day.precipitationProbability;
            // Translators: %d is a percentage. %% prints the percent sign. Chance of rain in percent.
            row.chanceLabel.text = chance > 0 ? _('%d%%').format(Math.round(chance)) : '';

            row.segment.visible = day.rangeStart !== null;
            if (day.rangeStart !== null) {
                const width = Math.max(Math.round((day.rangeEnd - day.rangeStart) * DAY_BAR_WIDTH), DAY_TRACK_HEIGHT);
                const left = Math.min(Math.round(day.rangeStart * DAY_BAR_WIDTH), DAY_BAR_WIDTH - width);
                row.segment.style = `margin-left: ${left}px; margin-top: ${DAY_TRACK_MARGIN}px; width: ${width}px; `
                    + `height: ${DAY_TRACK_HEIGHT}px; border-radius: ${DAY_TRACK_HEIGHT / 2}px;`;
            }

            row.dot.visible = day.nowFraction !== null;
            if (day.nowFraction !== null) {
                const centered = Math.round(day.nowFraction * DAY_BAR_WIDTH) - DAY_DOT_SIZE / 2;
                const left = Math.min(Math.max(centered, 0), DAY_BAR_WIDTH - DAY_DOT_SIZE);
                const innerSize = DAY_DOT_SIZE - 2 * DAY_DOT_BORDER;
                row.dot.style = `margin-left: ${left}px; width: ${innerSize}px; height: ${innerSize}px; `
                    + `border-width: ${DAY_DOT_BORDER}px; border-radius: ${DAY_DOT_SIZE / 2}px;`;
            }
        }
    }
});

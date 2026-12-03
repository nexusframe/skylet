// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

const BAND_LIMITS = [
    {upTo: 20, band: 'good'},
    {upTo: 40, band: 'fair'},
    {upTo: 60, band: 'moderate'},
    {upTo: 80, band: 'poor'},
    {upTo: 100, band: 'very-poor'},
    {upTo: Infinity, band: 'extremely-poor'},
];

const SCALE_MAXIMUM_AQI = 120;
const NEXT_HOURS_COUNT = 12;
const POLLUTANT_KEYS = ['pm2_5', 'pm10', 'nitrogen_dioxide', 'ozone'];

export function europeanAqiBand(aqi) {
    if (!Number.isFinite(aqi))
        return null;

    return BAND_LIMITS.find(limit => aqi < limit.upTo).band;
}

export function aqiBandName(band, _) {
    switch (band) {
    case 'good':
        // Translators: European AQI level name (0 to 20)
        return _('Good');
    case 'fair':
        // Translators: European AQI level name (20 to 40). It describes air quality.
        return _('Fair');
    case 'moderate':
        // Translators: European AQI level name (40 to 60)
        return _('Moderate');
    case 'poor':
        // Translators: European AQI level name (60 to 80). It describes air quality.
        return _('Poor');
    case 'very-poor':
        // Translators: European AQI level name (80 to 100)
        return _('Very poor');
    default:
        // Translators: European AQI level name (above 100)
        return _('Extremely poor');
    }
}

export function aqiBandMeaning(band, _) {
    switch (band) {
    case 'good':
        return _('Air quality is good. Enjoy outdoor activities.');
    case 'fair':
        return _('Air quality is fair. Enjoy outdoor activities.');
    case 'moderate':
        return _('Sensitive people should reduce intense outdoor activity.');
    case 'poor':
        return _('Reduce intense outdoor activity if you have symptoms.');
    case 'very-poor':
        return _('Reduce outdoor activity. Sensitive people should avoid it.');
    default:
        return _('Avoid outdoor activity.');
    }
}

export function aqiScaleFraction(aqi) {
    if (!Number.isFinite(aqi))
        return null;

    return Math.min(Math.max(aqi / SCALE_MAXIMUM_AQI, 0), 1);
}

export function nextAqiHours(airQuality, count = NEXT_HOURS_COUNT) {
    const {time, european_aqi: values} = airQuality.hourly;
    const currentHour = airQuality.current.time.slice(0, 13);
    const start = time.findIndex(entry => entry.slice(0, 13) === currentHour);
    if (start === -1)
        return [];

    return time.slice(start, start + count).map((entry, offset) => {
        const aqi = Number.isFinite(values[start + offset]) ? values[start + offset] : null;
        return {
            label: offset === 0 ? null : entry.slice(11, 13),
            aqi,
            band: europeanAqiBand(aqi),
        };
    });
}

export function pollutantLevels(airQuality) {
    return POLLUTANT_KEYS.map(key => ({
        key,
        value: Number.isFinite(airQuality.current[key]) ? airQuality.current[key] : null,
        band: europeanAqiBand(airQuality.current[`european_aqi_${key}`]),
    }));
}

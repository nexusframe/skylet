// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

export function convertTemperature(celsius, unit) {
    if (!Number.isFinite(celsius))
        return null;

    return unit === 'fahrenheit' ? celsius * 1.8 + 32 : celsius;
}

export function convertTemperatureDifference(celsius, unit) {
    return unit === 'fahrenheit' ? celsius * 1.8 : celsius;
}

export function celsiusFromTemperatureDifference(value, unit) {
    return unit === 'fahrenheit' ? value / 1.8 : value;
}

export function wholeTemperatureDifference(celsius, unit) {
    return Math.round(Math.abs(convertTemperatureDifference(celsius, unit)));
}

export function formatTemperatureDifference(celsius, unit) {
    return `${wholeTemperatureDifference(celsius, unit)}°`;
}

const KMH_PER_UNIT = {kmh: 1, ms: 3.6, mph: 1.609344, kn: 1.852};

export function convertWindSpeed(kmh, unit) {
    if (!Number.isFinite(kmh))
        return null;

    return kmh / KMH_PER_UNIT[unit];
}

export function windUnitLabel(unit, _) {
    // Translators: Wind speed units: kilometres per hour, metres per second, miles per hour, knots
    const labels = {kmh: _('km/h'), ms: _('m/s'), mph: _('mph'), kn: _('kn')};
    return labels[unit];
}

export function formatWindSpeed(kmh, unit, _) {
    if (!Number.isFinite(kmh))
        return '--';

    return `${Math.round(convertWindSpeed(kmh, unit))} ${windUnitLabel(unit, _)}`;
}

export function formatCompassPoint(degrees, _) {
    if (!Number.isFinite(degrees))
        return '';

    // Translators: Compass points for the wind direction: north, north-east, east, south-east, south, south-west, west, north-west. Use short forms.
    const points = [_('N'), _('NE'), _('E'), _('SE'), _('S'), _('SW'), _('W'), _('NW')];
    return points[Math.round(degrees / 45) % 8];
}

export function formatTemperature(celsius, unit) {
    if (!Number.isFinite(celsius))
        return '--';

    const rounded = Math.round(convertTemperature(celsius, unit));
    return `${rounded === 0 ? 0 : rounded}°`;
}

export function formatScaleNumber(value) {
    return (value || 0).toLocaleString(undefined, {useGrouping: false, maximumFractionDigits: 1});
}

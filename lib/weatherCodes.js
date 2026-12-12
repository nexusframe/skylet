// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

const NIGHT_ICONS = new Map([
    [0, 'weather-clear-night-symbolic'],
    [1, 'weather-few-clouds-night-symbolic'],
    [2, 'weather-few-clouds-night-symbolic'],
]);

function isInRange(code, first, last) {
    return code >= first && code <= last;
}

export function isClearNight(code, isDay) {
    return !isDay && (code === 0 || code === 1);
}

export function isSnowCode(code) {
    return isInRange(code, 71, 77) || code === 85 || code === 86;
}

export function isFreezingCode(code) {
    return code === 56 || code === 57 || code === 66 || code === 67;
}

export function isFogCode(code) {
    return code === 45 || code === 48;
}

export function weatherDescription(code, _) {
    if (code === 0)
        return _('Clear');
    if (code === 1)
        return _('Mainly clear');
    if (code === 2)
        return _('Partly cloudy');
    if (code === 3)
        return _('Overcast');
    if (isFogCode(code))
        // Translators: Weather condition name
        return _('Fog');
    if (isInRange(code, 51, 57))
        return _('Drizzle');
    if (isInRange(code, 61, 67))
        // Translators: Weather condition name, e.g. Rain
        return _('Rain');
    if (isInRange(code, 80, 82))
        // Translators: Weather condition name: short rain that starts and stops
        return _('Showers');
    if (isSnowCode(code))
        return _('Snow');
    if (isInRange(code, 95, 99))
        return _('Thunderstorm');
    return _('Unknown');
}

export function weatherIconName(code, isDay) {
    if (!isDay && NIGHT_ICONS.has(code))
        return NIGHT_ICONS.get(code);

    if (code === 0)
        return 'weather-clear-symbolic';
    if (code === 1 || code === 2)
        return 'weather-few-clouds-symbolic';
    if (code === 3)
        return 'weather-overcast-symbolic';
    if (isFogCode(code))
        return 'weather-fog-symbolic';
    if (isInRange(code, 51, 57))
        return 'weather-showers-scattered-symbolic';
    if (isInRange(code, 61, 67) || isInRange(code, 80, 82))
        return 'weather-showers-symbolic';
    if (isSnowCode(code))
        return 'weather-snow-symbolic';
    if (isInRange(code, 95, 99))
        return 'weather-storm-symbolic';
    return 'weather-severe-alert-symbolic';
}

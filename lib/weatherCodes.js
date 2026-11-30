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

export function weatherIconName(code, isDay) {
    if (!isDay && NIGHT_ICONS.has(code))
        return NIGHT_ICONS.get(code);

    if (code === 0)
        return 'weather-clear-symbolic';
    if (code === 1 || code === 2)
        return 'weather-few-clouds-symbolic';
    if (code === 3)
        return 'weather-overcast-symbolic';
    if (code === 45 || code === 48)
        return 'weather-fog-symbolic';
    if (isInRange(code, 51, 57))
        return 'weather-showers-scattered-symbolic';
    if (isInRange(code, 61, 67) || isInRange(code, 80, 82))
        return 'weather-showers-symbolic';
    if (isInRange(code, 71, 77) || code === 85 || code === 86)
        return 'weather-snow-symbolic';
    if (isInRange(code, 95, 99))
        return 'weather-storm-symbolic';
    return 'weather-severe-alert-symbolic';
}

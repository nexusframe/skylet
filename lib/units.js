// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

function convertTemperature(celsius, unit) {
    return unit === 'fahrenheit' ? celsius * 1.8 + 32 : celsius;
}

export function formatTemperature(celsius, unit) {
    if (!Number.isFinite(celsius))
        return '--';

    const rounded = Math.round(convertTemperature(celsius, unit));
    return `${rounded === 0 ? 0 : rounded}°`;
}

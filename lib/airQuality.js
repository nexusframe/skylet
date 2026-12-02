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

export function europeanAqiBand(aqi) {
    if (!Number.isFinite(aqi))
        return null;

    return BAND_LIMITS.find(limit => aqi < limit.upTo).band;
}

export function aqiBandName(band, _) {
    switch (band) {
    case 'good':
        return _('Good');
    case 'fair':
        return _('Fair');
    case 'moderate':
        return _('Moderate');
    case 'poor':
        return _('Poor');
    case 'very-poor':
        return _('Very poor');
    default:
        return _('Extremely poor');
    }
}

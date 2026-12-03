// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

const SYNODIC_MONTH_DAYS = 29.530588853;
const REFERENCE_NEW_MOON_SECONDS = Date.UTC(2000, 0, 6, 18, 14) / 1000;
const SECONDS_PER_DAY = 86400;
const PHASE_COUNT = 8;

export function moonPhase(unixSeconds) {
    const days = (unixSeconds - REFERENCE_NEW_MOON_SECONDS) / SECONDS_PER_DAY;
    const age = ((days % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;

    const toFull = ((SYNODIC_MONTH_DAYS / 2 - age) % SYNODIC_MONTH_DAYS + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;

    return {
        phaseIndex: Math.round(age / SYNODIC_MONTH_DAYS * PHASE_COUNT) % PHASE_COUNT,
        illumination: (1 - Math.cos(2 * Math.PI * age / SYNODIC_MONTH_DAYS)) / 2,
        daysToFull: Math.round(toFull),
    };
}

export function moonPhaseName(phaseIndex, _) {
    switch (phaseIndex) {
    case 0:
        return _('New moon');
    case 1:
        return _('Waxing crescent');
    case 2:
        return _('First quarter');
    case 3:
        return _('Waxing gibbous');
    case 4:
        return _('Full moon');
    case 5:
        return _('Waning gibbous');
    case 6:
        return _('Last quarter');
    default:
        return _('Waning crescent');
    }
}

export function moonIconIndex(phaseIndex, latitude) {
    return latitude < 0 ? (PHASE_COUNT - phaseIndex) % PHASE_COUNT : phaseIndex;
}

// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

const SYNODIC_MONTH_DAYS = 29.530588853;
const SECONDS_PER_DAY = 86400;
const UNIX_EPOCH_JULIAN_DAY = 2440587.5;
const J2000_JULIAN_DAY = 2451545.0;
const DAYS_PER_CENTURY = 36525;
const PHASE_COUNT = 8;
const FULL_CIRCLE_DEGREES = 360;
const HALF_CIRCLE_DEGREES = 180;
const QUARTER_DEGREES = 90;
const DEGREES_PER_DAY = FULL_CIRCLE_DEGREES / SYNODIC_MONTH_DAYS;
const PRINCIPAL_PHASE_DEGREES = DEGREES_PER_DAY;
const REFINEMENT_STEPS = 2;
const DEGREES_TO_RADIANS = Math.PI / HALF_CIRCLE_DEGREES;

const MEAN_ELONGATION = {offset: 297.8501921, perCentury: 445267.1114034};
const SUN_MEAN_ANOMALY = {offset: 357.5291092, perCentury: 35999.0502909};
const MOON_MEAN_ANOMALY = {offset: 134.9633964, perCentury: 477198.8675055};

const MOON_ANOMALY_TERM = -6.289;
const SUN_ANOMALY_TERM = 2.100;
const EVECTION_TERM = -1.274;
const DOUBLE_ELONGATION_TERM = -0.658;
const DOUBLE_MOON_ANOMALY_TERM = -0.214;
const ELONGATION_TERM = -0.110;

function wrapDegrees(degrees) {
    return ((degrees % FULL_CIRCLE_DEGREES) + FULL_CIRCLE_DEGREES) % FULL_CIRCLE_DEGREES;
}

function wrapSignedDegrees(degrees) {
    const wrapped = wrapDegrees(degrees);
    return wrapped > HALF_CIRCLE_DEGREES ? wrapped - FULL_CIRCLE_DEGREES : wrapped;
}

function sinDegrees(degrees) {
    return Math.sin(degrees * DEGREES_TO_RADIANS);
}

function phaseAngleDegrees(unixSeconds) {
    const centuries = (unixSeconds / SECONDS_PER_DAY + UNIX_EPOCH_JULIAN_DAY - J2000_JULIAN_DAY) / DAYS_PER_CENTURY;
    const elongation = MEAN_ELONGATION.offset + MEAN_ELONGATION.perCentury * centuries;
    const sunAnomaly = SUN_MEAN_ANOMALY.offset + SUN_MEAN_ANOMALY.perCentury * centuries;
    const moonAnomaly = MOON_MEAN_ANOMALY.offset + MOON_MEAN_ANOMALY.perCentury * centuries;

    return HALF_CIRCLE_DEGREES - elongation
        + MOON_ANOMALY_TERM * sinDegrees(moonAnomaly)
        + SUN_ANOMALY_TERM * sinDegrees(sunAnomaly)
        + EVECTION_TERM * sinDegrees(2 * elongation - moonAnomaly)
        + DOUBLE_ELONGATION_TERM * sinDegrees(2 * elongation)
        + DOUBLE_MOON_ANOMALY_TERM * sinDegrees(2 * moonAnomaly)
        + ELONGATION_TERM * sinDegrees(elongation);
}

function elongationDegrees(unixSeconds) {
    return wrapDegrees(HALF_CIRCLE_DEGREES - phaseAngleDegrees(unixSeconds));
}

function daysUntilFull(unixSeconds) {
    let days = wrapDegrees(HALF_CIRCLE_DEGREES - elongationDegrees(unixSeconds)) / DEGREES_PER_DAY;
    for (let step = 0; step < REFINEMENT_STEPS; step++) {
        const elongation = elongationDegrees(unixSeconds + days * SECONDS_PER_DAY);
        days += wrapSignedDegrees(HALF_CIRCLE_DEGREES - elongation) / DEGREES_PER_DAY;
    }
    return days;
}

export function moonPhase(unixSeconds) {
    const elongation = elongationDegrees(unixSeconds);
    const nearestQuarter = Math.round(elongation / QUARTER_DEGREES);
    const isPrincipal = Math.abs(elongation - nearestQuarter * QUARTER_DEGREES) < PRINCIPAL_PHASE_DEGREES;

    return {
        phaseIndex: isPrincipal ? (nearestQuarter * 2) % PHASE_COUNT : Math.floor(elongation / QUARTER_DEGREES) * 2 + 1,
        illumination: (1 - Math.cos(elongation * DEGREES_TO_RADIANS)) / 2,
        daysToFull: Math.round(daysUntilFull(unixSeconds)),
    };
}

export function moonPhaseName(phaseIndex, _) {
    switch (phaseIndex) {
    case 0:
        return _('New moon');
    case 1:
        return _('Waxing crescent');
    case 2:
        // Translators: Moon phase: half of the moon is lit, growing
        return _('First quarter');
    case 3:
        return _('Waxing gibbous');
    case 4:
        return _('Full moon');
    case 5:
        return _('Waning gibbous');
    case 6:
        // Translators: Moon phase: half of the moon is lit, shrinking
        return _('Last quarter');
    default:
        return _('Waning crescent');
    }
}

export function moonIconIndex(phaseIndex, latitude) {
    return latitude < 0 ? (PHASE_COUNT - phaseIndex) % PHASE_COUNT : phaseIndex;
}

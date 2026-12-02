// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

const RAIN_LIKELY_PERCENT = 50;
const PRESSURE_TREND_HOURS = 6;
const PRESSURE_CHANGE_HPA = 3;
const PRESSURE_FAST_CHANGE_HPA = 6;
const NEXT_HOURS_COUNT = 8;
const MIN_BAR_FRACTION = 0.25;
const EQUAL_BAR_FRACTION = 0.5;

function todayDate(forecast) {
    return forecast.current.time.slice(0, 10);
}

function hourAndMinute(isoTime) {
    return isoTime.slice(11, 16);
}

export function findNowIndex(forecast) {
    const nowHour = `${forecast.current.time.slice(0, 13)}:00`;
    return forecast.hourly.time.indexOf(nowHour);
}

export function todayHighLow(forecast) {
    const index = forecast.daily.time.indexOf(todayDate(forecast));
    if (index < 0)
        return {high: null, low: null};

    return {high: forecast.daily.temperature_2m_max[index], low: forecast.daily.temperature_2m_min[index]};
}

export function findRainWindow(forecast, nowIndex) {
    if (nowIndex < 0)
        return null;

    const {time, precipitation_probability: probability} = forecast.hourly;
    const today = todayDate(forecast);

    let first = -1;
    let last = -1;
    for (let index = nowIndex; index < time.length && time[index].startsWith(today); index++) {
        if (probability[index] >= RAIN_LIKELY_PERCENT) {
            if (first < 0)
                first = index;
            last = index;
        } else if (first >= 0) {
            break;
        }
    }

    if (first < 0 || last + 1 >= time.length)
        return null;

    return {start: hourAndMinute(time[first]), end: hourAndMinute(time[last + 1])};
}

export function pressureTrend(forecast, nowIndex) {
    if (nowIndex < PRESSURE_TREND_HOURS)
        return null;

    const now = forecast.hourly.pressure_msl[nowIndex];
    const before = forecast.hourly.pressure_msl[nowIndex - PRESSURE_TREND_HOURS];
    if (!Number.isFinite(now) || !Number.isFinite(before))
        return null;

    const change = now - before;
    if (change <= -PRESSURE_FAST_CHANGE_HPA)
        return 'falling-fast';
    if (change <= -PRESSURE_CHANGE_HPA)
        return 'falling';
    if (change >= PRESSURE_FAST_CHANGE_HPA)
        return 'rising-fast';
    if (change >= PRESSURE_CHANGE_HPA)
        return 'rising';
    return 'steady';
}

function barFractions(temperatures) {
    const finite = temperatures.filter(Number.isFinite);
    const min = Math.min(...finite);
    const max = Math.max(...finite);

    return temperatures.map(temperature => {
        if (!Number.isFinite(temperature))
            return null;
        if (max === min)
            return EQUAL_BAR_FRACTION;
        return MIN_BAR_FRACTION + (1 - MIN_BAR_FRACTION) * (temperature - min) / (max - min);
    });
}

export function nextHours(forecast, nowIndex, count = NEXT_HOURS_COUNT) {
    if (nowIndex < 0)
        return [];

    const {current, hourly} = forecast;
    const end = Math.min(nowIndex + count, hourly.time.length);
    const hours = [];
    for (let index = nowIndex; index < end; index++) {
        const isNow = index === nowIndex;
        hours.push({
            label: isNow ? null : hourAndMinute(hourly.time[index]),
            temperature: isNow ? current.temperature_2m : hourly.temperature_2m[index],
            weatherCode: isNow ? current.weather_code : hourly.weather_code[index],
            isDay: (isNow ? current.is_day : hourly.is_day[index]) === 1,
            precipitationProbability: hourly.precipitation_probability[index],
        });
    }

    const fractions = barFractions(hours.map(hour => hour.temperature));
    for (const [index, hour] of hours.entries())
        hour.barFraction = fractions[index];

    return hours;
}

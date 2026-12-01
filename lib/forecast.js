// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

const RAIN_LIKELY_PERCENT = 50;
const PRESSURE_TREND_HOURS = 6;
const PRESSURE_CHANGE_HPA = 3;
const PRESSURE_FAST_CHANGE_HPA = 6;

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

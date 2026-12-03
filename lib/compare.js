// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';

import {wholeTemperatureDifference} from './units.js';

const MUCH_DIFFERENCE_CELSIUS = 6;
const MIN_YESTERDAY_WIND_KMH = 3;
const WINDIER_RATIO = 1.3;
const CALMER_RATIO = 0.7;
const SOME_RAIN_MM = 1;
const AQI_DIFFERENCE = 5;

function shiftDate(isoDate, days) {
    const year = Number(isoDate.slice(0, 4));
    const month = Number(isoDate.slice(5, 7));
    const day = Number(isoDate.slice(8, 10));
    return GLib.DateTime.new_utc(year, month, day, 0, 0, 0).add_days(days).format('%Y-%m-%d');
}

export function findYesterdayIndex(hourlyTime, index) {
    if (index < 0)
        return -1;

    const time = hourlyTime[index];
    return hourlyTime.indexOf(`${shiftDate(time.slice(0, 10), -1)}${time.slice(10)}`);
}

function roundSymmetric(value) {
    return Math.sign(value) * Math.round(Math.abs(value));
}

function rainPhrase(daily, todayDate, yesterdayDate) {
    const todayRain = daily.precipitation_sum[daily.time.indexOf(todayDate)];
    const yesterdayRain = daily.precipitation_sum[daily.time.indexOf(yesterdayDate)];
    if (!Number.isFinite(todayRain) || !Number.isFinite(yesterdayRain))
        return null;

    if (yesterdayRain < SOME_RAIN_MM && todayRain >= SOME_RAIN_MM)
        return 'rain-today';
    if (yesterdayRain >= SOME_RAIN_MM && todayRain < SOME_RAIN_MM)
        return 'dry-today';
    return null;
}

function windPhrase(todayWind, yesterdayWind) {
    if (!Number.isFinite(todayWind) || !Number.isFinite(yesterdayWind) || yesterdayWind < MIN_YESTERDAY_WIND_KMH)
        return null;

    const ratio = todayWind / yesterdayWind;
    if (ratio >= WINDIER_RATIO)
        return 'windier';
    if (ratio <= CALMER_RATIO)
        return 'calmer-wind';
    return null;
}

export function compareWithYesterday(forecast, nowIndex, metric, thresholdCelsius, temperatureUnit) {
    if (nowIndex < 0)
        return null;

    const {hourly, daily} = forecast;
    const nowTime = hourly.time[nowIndex];
    const todayDate = nowTime.slice(0, 10);
    const yesterdayDate = shiftDate(todayDate, -1);
    const yesterdayIndex = findYesterdayIndex(hourly.time, nowIndex);
    if (yesterdayIndex < 0)
        return null;

    const metricKey = metric === 'apparent' ? 'apparent_temperature' : 'temperature_2m';
    const todayValue = hourly[metricKey][nowIndex];
    const yesterdayValue = hourly[metricKey][yesterdayIndex];
    if (!Number.isFinite(todayValue) || !Number.isFinite(yesterdayValue))
        return null;

    const delta = roundSymmetric(todayValue - yesterdayValue);
    const temperature = wholeTemperatureDifference(delta, temperatureUnit) < wholeTemperatureDifference(thresholdCelsius, temperatureUnit)
        ? null
        : {delta, much: Math.abs(delta) >= MUCH_DIFFERENCE_CELSIUS};

    const secondary = rainPhrase(daily, todayDate, yesterdayDate) ??
        windPhrase(hourly.wind_speed_10m[nowIndex], hourly.wind_speed_10m[yesterdayIndex]);

    return {temperature, secondary};
}

export function compareDays(forecast, date, thresholdCelsius, temperatureUnit) {
    const {daily} = forecast;
    const today = forecast.current.time.slice(0, 10);
    let base;
    if (date === today)
        base = 'yesterday';
    else if (date === shiftDate(today, 1))
        base = 'today';
    else
        return null;

    const baseDate = base === 'yesterday' ? shiftDate(today, -1) : today;
    const index = daily.time.indexOf(date);
    const baseIndex = daily.time.indexOf(baseDate);
    if (index < 0 || baseIndex < 0)
        return null;

    const high = daily.temperature_2m_max[index];
    const baseHigh = daily.temperature_2m_max[baseIndex];
    let temperature = null;
    if (Number.isFinite(high) && Number.isFinite(baseHigh)) {
        const delta = roundSymmetric(high - baseHigh);
        temperature = {
            delta,
            much: Math.abs(delta) >= MUCH_DIFFERENCE_CELSIUS,
            same: wholeTemperatureDifference(delta, temperatureUnit) < wholeTemperatureDifference(thresholdCelsius, temperatureUnit),
        };
    }

    return {
        base,
        temperature,
        wind: windPhrase(daily.wind_speed_10m_max[index], daily.wind_speed_10m_max[baseIndex]),
        rain: rainPhrase(daily, date, baseDate),
    };
}

export function compareAqiWithYesterday(airQuality) {
    const {current, hourly} = airQuality;
    const nowIndex = hourly.time.indexOf(`${current.time.slice(0, 13)}:00`);
    const yesterdayIndex = findYesterdayIndex(hourly.time, nowIndex);
    if (yesterdayIndex < 0)
        return null;

    const rawToday = current.european_aqi;
    const rawYesterday = hourly.european_aqi[yesterdayIndex];
    if (!Number.isFinite(rawToday) || !Number.isFinite(rawYesterday))
        return null;

    const today = Math.round(rawToday);
    const yesterday = Math.round(rawYesterday);
    if (Math.abs(today - yesterday) < AQI_DIFFERENCE)
        return null;

    return {direction: today < yesterday ? 'better' : 'worse', yesterdayAqi: yesterday};
}

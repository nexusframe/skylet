// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';

import {findYesterdayIndex} from './compare.js';
import {isFogCode, isFreezingCode, isSnowCode} from './weatherCodes.js';

const RAIN_LIKELY_PERCENT = 50;
const PRESSURE_TREND_HOURS = 6;
const PRESSURE_CHANGE_HPA = 3;
const PRESSURE_FAST_CHANGE_HPA = 6;
const NEXT_HOURS_COUNT = 24;
const METEOGRAM_HOUR_COUNT = 48;
const SEVEN_DAYS_COUNT = 7;
const EQUAL_SCALE_FRACTION = 0.5;
const MIN_CHART_SPAN_CELSIUS = 8;
const RAIN_DOT_MM = 0.1;
const SLOT_MINUTES = 15;
const MIST_VISIBILITY_METRES = 1000;
const REFERENCE_HOUR = '12:00';
const UV_LOW_MAX = 2;
const UV_MODERATE_MAX = 5;
const UV_HIGH_MAX = 7;
const UV_VERY_HIGH_MAX = 10;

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

function findTodayDailyIndex(forecast) {
    return forecast.daily.time.indexOf(todayDate(forecast));
}

export function todayHighLow(forecast) {
    const index = findTodayDailyIndex(forecast);
    if (index < 0)
        return {high: null, low: null};

    return {high: forecast.daily.temperature_2m_max[index], low: forecast.daily.temperature_2m_min[index]};
}

export function todayMoonTimes(forecast) {
    const index = findTodayDailyIndex(forecast);
    if (index < 0)
        return {rise: null, set: null};

    return {rise: optionalTime(forecast.daily.moonrise[index]), set: optionalTime(forecast.daily.moonset[index])};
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

function precipitationKind(weatherCode) {
    if (isSnowCode(weatherCode))
        return 'snow';
    if (isFreezingCode(weatherCode))
        return 'freezing';
    return 'rain';
}

export function temperatureRange(hours, includeYesterday) {
    const values = hours.map(hour => hour.temperature);
    if (includeYesterday)
        values.push(...hours.map(hour => hour.yesterdayTemperature));
    const finite = values.filter(Number.isFinite);
    if (finite.length === 0)
        return null;

    const min = Math.min(...finite);
    const max = Math.max(...finite);
    const widening = Math.max(0, MIN_CHART_SPAN_CELSIUS - (max - min)) / 2;
    return {min: min - widening, max: max + widening};
}

export function nextHours(forecast, nowIndex, count = NEXT_HOURS_COUNT) {
    if (nowIndex < 0)
        return [];

    const {current, hourly} = forecast;
    const end = Math.min(nowIndex + count, hourly.time.length);
    const hours = [];
    for (let index = nowIndex; index < end; index++) {
        const isNow = index === nowIndex;
        const weatherCode = isNow ? current.weather_code : hourly.weather_code[index];
        const yesterdayIndex = findYesterdayIndex(hourly.time, index);
        const yesterdayTemperature = yesterdayIndex >= 0 ? hourly.temperature_2m[yesterdayIndex] : null;
        hours.push({
            label: isNow ? null : hourAndMinute(hourly.time[index]),
            temperature: isNow ? current.temperature_2m : hourly.temperature_2m[index],
            weatherCode,
            isDay: (isNow ? current.is_day : hourly.is_day[index]) === 1,
            precipitationProbability: hourly.precipitation_probability[index],
            precipitationKind: precipitationKind(weatherCode),
            isFog: isFogCode(weatherCode),
            yesterdayTemperature: Number.isFinite(yesterdayTemperature) ? yesterdayTemperature : null,
        });
    }

    return hours;
}

function shortWeekdayName(isoDate) {
    const year = Number(isoDate.slice(0, 4));
    const month = Number(isoDate.slice(5, 7));
    const day = Number(isoDate.slice(8, 10));
    return capitalizeFirstLetter(GLib.DateTime.new_utc(year, month, day, 0, 0, 0).format('%a'));
}

function capitalizeFirstLetter(text) {
    return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

function finiteOrNull(value) {
    return Number.isFinite(value) ? value : null;
}

export function meteogramHours(forecast, nowIndex, count = METEOGRAM_HOUR_COUNT) {
    if (nowIndex < 0)
        return [];

    const {current, hourly} = forecast;
    const end = Math.min(nowIndex + count, hourly.time.length);
    const hours = [];
    for (let index = nowIndex; index < end; index++) {
        const isNow = index === nowIndex;
        const time = hourly.time[index];
        const weatherCode = isNow ? current.weather_code : hourly.weather_code[index];
        const isMidnight = time.slice(11, 16) === '00:00';
        hours.push({
            time,
            label: isNow ? null : hourAndMinute(time),
            weekday: isMidnight ? shortWeekdayName(time.slice(0, 10)) : null,
            isMidnight,
            isDay: (isNow ? current.is_day : hourly.is_day[index]) === 1,
            temperature: finiteOrNull(isNow ? current.temperature_2m : hourly.temperature_2m[index]),
            apparentTemperature: finiteOrNull(isNow ? current.apparent_temperature : hourly.apparent_temperature[index]),
            dewPoint: finiteOrNull(hourly.dew_point_2m[index]),
            precipitation: finiteOrNull(hourly.precipitation[index]),
            precipitationProbability: finiteOrNull(hourly.precipitation_probability[index]),
            precipitationKind: precipitationKind(weatherCode),
            isFog: isFogCode(weatherCode),
            windSpeed: finiteOrNull(isNow ? current.wind_speed_10m : hourly.wind_speed_10m[index]),
            windGusts: finiteOrNull(isNow ? current.wind_gusts_10m : hourly.wind_gusts_10m[index]),
            windDirection: finiteOrNull(isNow ? current.wind_direction_10m : hourly.wind_direction_10m[index]),
            pressure: finiteOrNull(isNow ? current.pressure_msl : hourly.pressure_msl[index]),
            cloudCoverLow: finiteOrNull(hourly.cloud_cover_low[index]),
            cloudCoverMid: finiteOrNull(hourly.cloud_cover_mid[index]),
            cloudCoverHigh: finiteOrNull(hourly.cloud_cover_high[index]),
        });
    }

    return hours;
}

const SCALE_STEP_MANTISSAS = [1, 2, 5];
const SCALE_MAX_INTERVALS = 4;
const SCALE_SMALLEST_EXPONENT = -6;
const SCALE_QUOTIENT_DIGITS = 9;

function roundedQuotient(value, step) {
    return Number((value / step).toFixed(SCALE_QUOTIENT_DIGITS));
}

function roundedScale(low, high) {
    if (!Number.isFinite(low) || !Number.isFinite(high))
        return null;

    for (let exponent = SCALE_SMALLEST_EXPONENT; ; exponent++) {
        for (const mantissa of SCALE_STEP_MANTISSAS) {
            const decimals = Math.max(0, -exponent);
            const step = Number((mantissa * 10 ** exponent).toFixed(decimals));
            const first = Math.floor(roundedQuotient(low, step));
            const last = Math.ceil(roundedQuotient(high, step));
            if (last - first <= SCALE_MAX_INTERVALS) {
                return {
                    min: Number((first * step).toFixed(decimals)),
                    max: Number((last * step).toFixed(decimals)),
                    step,
                };
            }
        }
    }
}

export function centeredScale(values, minSpan) {
    const finite = values.filter(Number.isFinite);
    if (finite.length === 0)
        return null;

    const min = Math.min(...finite);
    const max = Math.max(...finite);
    const widening = Math.max(0, minSpan - (max - min)) / 2;
    return roundedScale(min - widening, max + widening);
}

export function zeroBasedScale(values, minTop) {
    return roundedScale(0, Math.max(minTop, ...values.filter(Number.isFinite)));
}

function scaleFraction(value, min, max) {
    if (max === min)
        return EQUAL_SCALE_FRACTION;
    return (value - min) / (max - min);
}

export function sevenDays(forecast, count = SEVEN_DAYS_COUNT) {
    const todayIndex = findTodayDailyIndex(forecast);
    if (todayIndex < 0)
        return [];

    const {current, daily} = forecast;
    const end = Math.min(todayIndex + count, daily.time.length);
    const rangeIndexes = [];
    for (let index = todayIndex; index < end; index++) {
        if (Number.isFinite(daily.temperature_2m_min[index]) && Number.isFinite(daily.temperature_2m_max[index]))
            rangeIndexes.push(index);
    }
    const min = Math.min(...rangeIndexes.map(index => daily.temperature_2m_min[index]));
    const max = Math.max(...rangeIndexes.map(index => daily.temperature_2m_max[index]));

    const days = [];
    for (let index = todayIndex; index < end; index++) {
        const isToday = index === todayIndex;
        const low = daily.temperature_2m_min[index];
        const high = daily.temperature_2m_max[index];
        const hasRange = Number.isFinite(low) && Number.isFinite(high);
        const hasNow = isToday && hasRange && Number.isFinite(current.temperature_2m);
        const clampedNow = hasNow ? Math.min(Math.max(current.temperature_2m, low), high) : null;
        days.push({
            date: daily.time[index],
            label: isToday ? null : shortWeekdayName(daily.time[index]),
            weatherCode: daily.weather_code[index],
            precipitationProbability: daily.precipitation_probability_max[index],
            low,
            high,
            rangeStart: hasRange ? scaleFraction(low, min, max) : null,
            rangeEnd: hasRange ? scaleFraction(high, min, max) : null,
            nowFraction: hasNow ? scaleFraction(clampedNow, min, max) : null,
        });
    }

    return days;
}

export function dayDateLabel(isoDate, format) {
    const year = Number(isoDate.slice(0, 4));
    const month = Number(isoDate.slice(5, 7));
    const day = Number(isoDate.slice(8, 10));
    return capitalizeFirstLetter(GLib.DateTime.new_utc(year, month, day, 0, 0, 0).format(format));
}

export function uvLevel(uvIndex) {
    if (!Number.isFinite(uvIndex))
        return null;

    const rounded = Math.round(uvIndex);
    if (rounded <= UV_LOW_MAX)
        return 'low';
    if (rounded <= UV_MODERATE_MAX)
        return 'moderate';
    if (rounded <= UV_HIGH_MAX)
        return 'high';
    if (rounded <= UV_VERY_HIGH_MAX)
        return 'very-high';
    return 'extreme';
}

function findMistTime(hourly, date, searchStart) {
    for (let index = searchStart; index >= 0 && index < hourly.time.length && hourly.time[index].startsWith(date); index++) {
        const visibility = hourly.visibility[index];
        if (Number.isFinite(visibility) && visibility < MIST_VISIBILITY_METRES)
            return hourAndMinute(hourly.time[index]);
    }
    return null;
}

function optionalTime(isoTime) {
    return typeof isoTime === 'string' ? hourAndMinute(isoTime) : null;
}

export function dayDetail(forecast, date) {
    const {current, hourly, daily} = forecast;
    const dailyIndex = daily.time.indexOf(date);
    if (dailyIndex < 0)
        return null;

    const isToday = date === todayDate(forecast);
    const referenceIndex = isToday ? findNowIndex(forecast) : hourly.time.indexOf(`${date}T${REFERENCE_HOUR}`);
    const hourlyValue = key => (referenceIndex >= 0 ? hourly[key][referenceIndex] : null);

    let mistStart;
    if (isToday)
        mistStart = referenceIndex >= 0 ? referenceIndex + 1 : -1;
    else
        mistStart = hourly.time.findIndex(time => time.startsWith(date));

    return {
        date,
        isToday,
        weatherCode: daily.weather_code[dailyIndex],
        high: daily.temperature_2m_max[dailyIndex],
        low: daily.temperature_2m_min[dailyIndex],
        windSpeed: isToday ? current.wind_speed_10m : hourlyValue('wind_speed_10m'),
        windDirection: isToday ? current.wind_direction_10m : hourlyValue('wind_direction_10m'),
        windGusts: isToday ? current.wind_gusts_10m : hourlyValue('wind_gusts_10m'),
        pressure: hourlyValue('pressure_msl'),
        pressureTrend: referenceIndex >= 0 ? pressureTrend(forecast, referenceIndex) : null,
        humidity: hourlyValue('relative_humidity_2m'),
        dewPoint: hourlyValue('dew_point_2m'),
        uvIndex: daily.uv_index_max[dailyIndex],
        visibility: hourlyValue('visibility'),
        mistTime: findMistTime(hourly, date, mistStart),
        sunrise: optionalTime(daily.sunrise[dailyIndex]),
        sunset: optionalTime(daily.sunset[dailyIndex]),
        daylightSeconds: daily.daylight_duration[dailyIndex],
    };
}

export function locationTimeNow(forecast) {
    return GLib.DateTime.new_now_utc().add_seconds(forecast.utc_offset_seconds).format('%Y-%m-%dT%H:%M');
}

function slotEndTime(slotTime) {
    const year = Number(slotTime.slice(0, 4));
    const month = Number(slotTime.slice(5, 7));
    const day = Number(slotTime.slice(8, 10));
    const hour = Number(slotTime.slice(11, 13));
    const minute = Number(slotTime.slice(14, 16));
    return GLib.DateTime.new_utc(year, month, day, hour, minute, 0).add_minutes(SLOT_MINUTES).format('%Y-%m-%dT%H:%M');
}

export function precipitationStatus(forecast, nowTime) {
    const slots = forecast.minutely_15;
    if (!slots?.time || !slots.precipitation)
        return null;

    let current = -1;
    for (let index = 0; index < slots.time.length && slots.time[index] <= nowTime; index++)
        current = index;

    if (current < 0)
        return null;
    if (current === slots.time.length - 1 && nowTime >= slotEndTime(slots.time[current]))
        return null;

    let firingIndex = -1;
    let timing = null;
    if (slots.precipitation[current] >= RAIN_DOT_MM) {
        firingIndex = current;
        timing = 'now';
    } else if (current + 1 < slots.time.length && slots.precipitation[current + 1] >= RAIN_DOT_MM) {
        firingIndex = current + 1;
        timing = 'soon';
    }
    if (timing === null)
        return null;

    const isSnow = Array.isArray(slots.snowfall) && slots.snowfall[firingIndex] > 0;
    return {timing, kind: isSnow ? 'snow' : 'rain'};
}

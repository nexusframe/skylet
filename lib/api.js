// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Soup from 'gi://Soup?version=3.0';

Gio._promisify(Soup.Session.prototype, 'send_and_read_async');

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const PROJECT_URL = 'https://github.com/nexusframe/skylet';
const REQUEST_TIMEOUT_SECONDS = 30;

const CURRENT_VARIABLES = [
    'temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'weather_code', 'is_day',
    'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'pressure_msl', 'uv_index',
];

const HOURLY_VARIABLES = [
    'temperature_2m', 'apparent_temperature', 'precipitation_probability', 'precipitation',
    'weather_code', 'is_day', 'cloud_cover', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m',
    'pressure_msl', 'relative_humidity_2m', 'dew_point_2m', 'visibility', 'uv_index',
];

const DAILY_VARIABLES = [
    'weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_sum',
    'precipitation_probability_max', 'sunrise', 'sunset', 'daylight_duration', 'uv_index_max',
    'wind_speed_10m_max', 'wind_gusts_10m_max', 'wind_direction_10m_dominant',
    'moonrise', 'moonset',
];

const AIR_CURRENT_VARIABLES = [
    'european_aqi', 'pm2_5', 'pm10', 'nitrogen_dioxide', 'ozone',
    'european_aqi_pm2_5', 'european_aqi_pm10', 'european_aqi_nitrogen_dioxide', 'european_aqi_ozone',
];

const AIR_HOURLY_VARIABLES = ['european_aqi'];

const MAX_PLACES = 5;

function isObject(value) {
    return typeof value === 'object' && value !== null;
}

function hasArrays(block, names) {
    return isObject(block) && ['time', ...names].every(name => Array.isArray(block[name]));
}

export function isForecastComplete(forecast) {
    return isObject(forecast) &&
        Number.isFinite(forecast.utc_offset_seconds) &&
        isObject(forecast.current) &&
        typeof forecast.current.time === 'string' &&
        hasArrays(forecast.hourly, HOURLY_VARIABLES) &&
        hasArrays(forecast.daily, DAILY_VARIABLES);
}

function isAirQualityComplete(airQuality) {
    return isObject(airQuality) &&
        isObject(airQuality.current) &&
        typeof airQuality.current.time === 'string' &&
        hasArrays(airQuality.hourly, AIR_HOURLY_VARIABLES);
}

function searchLanguage() {
    const code = GLib.get_language_names()[0].split(/[_.]/)[0];
    return code === 'C' || code === 'POSIX' ? 'en' : code;
}

function isPlaceComplete(entry) {
    return isObject(entry) &&
        typeof entry.name === 'string' &&
        Number.isFinite(entry.latitude) &&
        Number.isFinite(entry.longitude);
}

function toPlace(entry) {
    return {
        name: entry.name,
        admin1: typeof entry.admin1 === 'string' ? entry.admin1 : '',
        country: typeof entry.country === 'string' ? entry.country : '',
        latitude: entry.latitude,
        longitude: entry.longitude,
    };
}

export function placeLabel(place) {
    const region = [place.admin1, place.country].filter(part => part !== '').join(', ');
    return region === '' ? place.name : `${place.name} \u2014 ${region}`;
}

export function savePlace(settings, place) {
    settings.set_double('latitude', place.latitude);
    settings.set_double('longitude', place.longitude);
    settings.set_string('location-admin1', place.admin1);
    settings.set_string('location-country', place.country);
    settings.set_string('location-name', place.name);
}

export class OpenMeteoClient {
    constructor(versionName) {
        this._session = new Soup.Session({
            user_agent: `Skylet/${versionName} (+${PROJECT_URL})`,
            timeout: REQUEST_TIMEOUT_SECONDS,
        });
    }

    async fetchForecast(latitude, longitude, cancellable) {
        const params = {
            latitude: String(latitude),
            longitude: String(longitude),
            timezone: 'auto',
            past_days: '1',
            forecast_days: '7',
            current: CURRENT_VARIABLES.join(','),
            hourly: HOURLY_VARIABLES.join(','),
            daily: DAILY_VARIABLES.join(','),
            minutely_15: 'precipitation',
            forecast_minutely_15: '5',
        };
        const forecast = await this._getJson(FORECAST_URL, params, cancellable);
        if (!isForecastComplete(forecast))
            throw new Error('Unexpected forecast response');

        return forecast;
    }

    async fetchAirQuality(latitude, longitude, cancellable) {
        const params = {
            latitude: String(latitude),
            longitude: String(longitude),
            timezone: 'auto',
            past_days: '1',
            forecast_days: '2',
            current: AIR_CURRENT_VARIABLES.join(','),
            hourly: AIR_HOURLY_VARIABLES.join(','),
        };
        const airQuality = await this._getJson(AIR_QUALITY_URL, params, cancellable);
        if (!isAirQualityComplete(airQuality))
            throw new Error('Unexpected air quality response');

        return airQuality;
    }

    async searchPlaces(query, cancellable) {
        const params = {
            name: query,
            count: String(MAX_PLACES),
            language: searchLanguage(),
            format: 'json',
        };
        const response = await this._getJson(GEOCODING_URL, params, cancellable);
        if (!isObject(response))
            throw new Error('Unexpected geocoding response');
        if (response.results === undefined)
            return [];
        if (!Array.isArray(response.results))
            throw new Error('Unexpected geocoding response');

        return response.results.filter(isPlaceComplete).slice(0, MAX_PLACES).map(toPlace);
    }

    async _getJson(url, params, cancellable) {
        const message = Soup.Message.new_from_encoded_form('GET', url, Soup.form_encode_hash(params));
        const bytes = await this._session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable);

        const status = message.get_status();
        if (status !== Soup.Status.OK)
            throw new Error(`HTTP ${status}`);

        return JSON.parse(new TextDecoder().decode(bytes.get_data()));
    }

    destroy() {
        this._session.abort();
        this._session = null;
    }
}

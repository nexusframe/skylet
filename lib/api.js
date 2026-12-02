// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Soup from 'gi://Soup?version=3.0';

Gio._promisify(Soup.Session.prototype, 'send_and_read_async');

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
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

function isObject(value) {
    return typeof value === 'object' && value !== null;
}

function hasArrays(block, names) {
    return isObject(block) && ['time', ...names].every(name => Array.isArray(block[name]));
}

function isForecastComplete(forecast) {
    return isObject(forecast) &&
        isObject(forecast.current) &&
        typeof forecast.current.time === 'string' &&
        hasArrays(forecast.hourly, HOURLY_VARIABLES) &&
        hasArrays(forecast.daily, DAILY_VARIABLES);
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
        const message = Soup.Message.new_from_encoded_form('GET', FORECAST_URL, Soup.form_encode_hash(params));
        const bytes = await this._session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable);

        const status = message.get_status();
        if (status !== Soup.Status.OK)
            throw new Error(`HTTP ${status}`);

        const forecast = JSON.parse(new TextDecoder().decode(bytes.get_data()));
        if (!isForecastComplete(forecast))
            throw new Error('Unexpected forecast response');

        return forecast;
    }

    destroy() {
        this._session.abort();
        this._session = null;
    }
}

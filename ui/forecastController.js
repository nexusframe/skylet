// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

import {OpenMeteoClient} from '../lib/api.js';
import {readCache, validCachedForecast, writeCache} from '../lib/cache.js';
import {locationTimeNow, rainStatus} from '../lib/forecast.js';
import {moonIconIndex, moonPhase} from '../lib/moon.js';

const MIN_REQUEST_GAP_SECONDS = 600;
const RETRY_SECONDS = 600;
const STALE_SECONDS = 3600;
const LOCATION_DEBOUNCE_SECONDS = 2;
const DOT_CHECK_MARGIN_SECONDS = 5;
const QUARTER_HOUR_SECONDS = 900;

function secondsSince(time) {
    return (Date.now() - time) / 1000;
}

export class ForecastController {
    constructor(settings, versionName, onChange) {
        this._settings = settings;
        this._onChange = onChange;

        this._forecast = null;
        this._airQuality = null;
        this._lastRequestTime = null;
        this._lastSuccessTime = null;
        this._lastRequestFailed = false;
        this._airRequestFailed = false;
        this._dataFromCache = false;
        this._cacheWriteFailed = false;
        this._refreshSourceId = null;
        this._locationSourceId = null;
        this._dotSourceId = null;

        this._settingsChangedId = this._settings.connect('changed', (_settings, key) => this._onSettingChanged(key));

        this._networkMonitor = Gio.NetworkMonitor.get_default();
        this._connectivityChangedId = this._networkMonitor.connect('notify::connectivity', () => this._onConnectivityChanged());

        this._client = new OpenMeteoClient(versionName);
        this._cancellable = new Gio.Cancellable();

        if (this._hasLocation())
            this._loadCache();
        this._refresh();
        this._scheduleDotCheck();
    }

    getState() {
        const hasLocation = this._hasLocation();
        const ageSeconds = this._lastSuccessTime === null ? null : secondsSince(this._lastSuccessTime);
        const stale = this._dataFromCache || (ageSeconds !== null && ageSeconds > STALE_SECONDS);

        const rainReason = this._settings.get_boolean('panel-dot-rain') && this._forecast !== null
            ? rainStatus(this._forecast, locationTimeNow(this._forecast))
            : null;
        const aqiDot = this._settings.get_boolean('panel-dot-aqi') && this._airQuality !== null &&
            this._airQuality.current.european_aqi >= this._settings.get_uint('aqi-dot-threshold');
        let panelDot = null;
        if (rainReason !== null)
            panelDot = 'rain';
        else if (aqiDot)
            panelDot = 'aqi';

        const phase = moonPhase(Date.now() / 1000);
        const moon = {...phase, iconIndex: moonIconIndex(phase.phaseIndex, this._settings.get_double('latitude'))};

        return {
            locationName: this._settings.get_string('location-name'),
            temperatureUnit: this._settings.get_string('temperature-unit'),
            windUnit: this._settings.get_string('wind-unit'),
            compareEnabled: this._settings.get_boolean('compare-enabled'),
            compareMetric: this._settings.get_string('compare-metric'),
            compareThreshold: this._settings.get_double('compare-threshold'),
            forecast: this._forecast,
            airQuality: this._airQuality,
            ageMinutes: ageSeconds === null ? null : Math.floor(ageSeconds / 60),
            stale,
            showUpdateError: hasLocation && (this._lastRequestFailed || stale),
            rainReason,
            panelDot,
            moon,
            panelMoonIcon: this._settings.get_boolean('panel-moon-icon'),
        };
    }

    searchPlaces(query, cancellable) {
        return this._client.searchPlaces(query, cancellable);
    }

    popupOpened() {
        if (!this._hasLocation())
            return;

        if (this._lastSuccessTime === null || secondsSince(this._lastSuccessTime) > MIN_REQUEST_GAP_SECONDS)
            this._refresh();
    }

    async _loadCache() {
        const cancellable = this._cancellable;
        let cache;
        try {
            cache = await readCache(cancellable);
        } catch (error) {
            if (!cancellable.is_cancelled())
                console.warn(`Skylet: reading the cache failed: ${error.message}`);
            return;
        }

        if (cancellable.is_cancelled() || this._forecast !== null)
            return;

        const forecast = validCachedForecast(cache, this._settings.get_double('latitude'), this._settings.get_double('longitude'), Date.now());
        if (forecast === null)
            return;

        this._forecast = forecast;
        this._lastSuccessTime = cache.savedAt;
        this._dataFromCache = true;
        this._onChange();
    }

    async _saveCache(latitude, longitude, forecast, savedAt) {
        const cancellable = this._cancellable;
        try {
            await writeCache({savedAt, latitude, longitude, forecast}, cancellable);
            this._cacheWriteFailed = false;
        } catch (error) {
            if (!cancellable.is_cancelled() && !this._cacheWriteFailed)
                console.warn(`Skylet: writing the cache failed: ${error.message}`);
            if (!cancellable.is_cancelled())
                this._cacheWriteFailed = true;
        }
    }

    _hasLocation() {
        return this._settings.get_string('location-name') !== '';
    }

    _refresh() {
        if (!this._hasLocation())
            return;

        if (this._lastRequestTime !== null) {
            const remainingSeconds = MIN_REQUEST_GAP_SECONDS - secondsSince(this._lastRequestTime);
            if (remainingSeconds > 0) {
                this._scheduleRefresh(Math.ceil(remainingSeconds));
                return;
            }
        }

        this._loadData();
    }

    async _loadData() {
        this._lastRequestTime = Date.now();
        const cancellable = this._cancellable;
        const latitude = this._settings.get_double('latitude');
        const longitude = this._settings.get_double('longitude');

        const [forecastResult, airResult] = await Promise.allSettled([
            this._client.fetchForecast(latitude, longitude, cancellable),
            this._client.fetchAirQuality(latitude, longitude, cancellable),
        ]);

        if (cancellable.is_cancelled())
            return;

        if (airResult.status === 'fulfilled') {
            this._airQuality = airResult.value;
            this._airRequestFailed = false;
        } else {
            this._airQuality = null;
            if (!this._airRequestFailed)
                console.warn(`Skylet: air quality request failed: ${airResult.reason.message}`);
            this._airRequestFailed = true;
        }

        if (forecastResult.status === 'rejected') {
            if (!this._lastRequestFailed)
                console.warn(`Skylet: forecast request failed: ${forecastResult.reason.message}`);
            this._lastRequestFailed = true;
            this._scheduleRefresh(RETRY_SECONDS);
            this._onChange();
            return;
        }

        this._forecast = forecastResult.value;
        this._lastSuccessTime = Date.now();
        this._lastRequestFailed = false;
        this._dataFromCache = false;
        this._saveCache(latitude, longitude, this._forecast, this._lastSuccessTime);
        this._scheduleRefresh(this._airRequestFailed ? RETRY_SECONDS : this._settings.get_uint('refresh-interval') * 60);
        this._onChange();
    }

    _scheduleRefresh(seconds) {
        if (this._refreshSourceId !== null)
            GLib.Source.remove(this._refreshSourceId);
        this._refreshSourceId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, seconds, () => {
            this._refreshSourceId = null;
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    _scheduleDotCheck() {
        if (this._dotSourceId !== null)
            GLib.Source.remove(this._dotSourceId);
        const now = GLib.DateTime.new_now_utc();
        const secondsIntoQuarter = (now.get_minute() * 60 + now.get_second()) % QUARTER_HOUR_SECONDS;
        const seconds = QUARTER_HOUR_SECONDS - secondsIntoQuarter + DOT_CHECK_MARGIN_SECONDS;
        this._dotSourceId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, seconds, () => {
            this._dotSourceId = null;
            this._scheduleDotCheck();
            this._onChange();
            return GLib.SOURCE_REMOVE;
        });
    }

    _onSettingChanged(key) {
        switch (key) {
        case 'location-name':
        case 'latitude':
        case 'longitude':
            this._resetForLocation();
            if (this._locationSourceId !== null)
                GLib.Source.remove(this._locationSourceId);
            this._locationSourceId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, LOCATION_DEBOUNCE_SECONDS, () => {
                this._locationSourceId = null;
                this._refresh();
                return GLib.SOURCE_REMOVE;
            });
            break;
        case 'refresh-interval':
            if (this._lastSuccessTime !== null && !this._lastRequestFailed && !this._dataFromCache) {
                const remainingSeconds = this._settings.get_uint('refresh-interval') * 60 - secondsSince(this._lastRequestTime);
                this._scheduleRefresh(Math.max(0, Math.ceil(remainingSeconds)));
            }
            break;
        case 'temperature-unit':
        case 'wind-unit':
        case 'compare-enabled':
        case 'compare-metric':
        case 'compare-threshold':
        case 'aqi-dot-threshold':
        case 'panel-dot-rain':
        case 'panel-dot-aqi':
        case 'panel-moon-icon':
            this._onChange();
            break;
        }
    }

    _onConnectivityChanged() {
        if (!this._lastRequestFailed || this._networkMonitor.connectivity !== Gio.NetworkConnectivity.FULL)
            return;

        this._cancellable.cancel();
        this._cancellable = new Gio.Cancellable();
        this._loadData();
    }

    _resetForLocation() {
        this._cancellable.cancel();
        this._cancellable = new Gio.Cancellable();

        this._forecast = null;
        this._airQuality = null;
        this._lastRequestTime = null;
        this._lastSuccessTime = null;
        this._lastRequestFailed = false;
        this._airRequestFailed = false;
        this._dataFromCache = false;

        if (this._refreshSourceId !== null) {
            GLib.Source.remove(this._refreshSourceId);
            this._refreshSourceId = null;
        }

        this._onChange();
    }

    destroy() {
        if (this._refreshSourceId !== null) {
            GLib.Source.remove(this._refreshSourceId);
            this._refreshSourceId = null;
        }
        if (this._locationSourceId !== null) {
            GLib.Source.remove(this._locationSourceId);
            this._locationSourceId = null;
        }
        if (this._dotSourceId !== null) {
            GLib.Source.remove(this._dotSourceId);
            this._dotSourceId = null;
        }

        this._settings.disconnect(this._settingsChangedId);
        this._settingsChangedId = null;
        this._networkMonitor.disconnect(this._connectivityChangedId);
        this._connectivityChangedId = null;
        this._networkMonitor = null;

        this._cancellable.cancel();
        this._cancellable = null;
        this._client.destroy();
        this._client = null;

        this._settings = null;
        this._onChange = null;
        this._forecast = null;
        this._airQuality = null;
    }
}

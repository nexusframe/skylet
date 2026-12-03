// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

import {isForecastComplete} from './api.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.File.prototype, 'make_directory_async');
Gio._promisify(Gio.File.prototype, 'replace_contents_bytes_async', 'replace_contents_finish');

const CACHE_VERSION = 1;
const MAX_AGE_MS = 24 * 3600 * 1000;

function cacheFolder() {
    return Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_cache_dir(), 'skylet']));
}

function cacheFile() {
    return Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_cache_dir(), 'skylet', 'forecast.json']));
}

export async function readCache(cancellable) {
    let contents;
    try {
        [contents] = await cacheFile().load_contents_async(cancellable);
    } catch (error) {
        if (error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND))
            return null;
        throw error;
    }
    return JSON.parse(new TextDecoder().decode(contents));
}

export async function writeCache(cache, cancellable) {
    try {
        await cacheFolder().make_directory_async(GLib.PRIORITY_DEFAULT, cancellable);
    } catch (error) {
        if (!error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.EXISTS))
            throw error;
    }
    const bytes = new GLib.Bytes(new TextEncoder().encode(JSON.stringify({version: CACHE_VERSION, ...cache})));
    await cacheFile().replace_contents_bytes_async(bytes, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, cancellable);
}

export function validCachedForecast(cache, latitude, longitude, nowMs) {
    if (typeof cache !== 'object' || cache === null)
        return null;
    if (cache.version !== CACHE_VERSION || cache.latitude !== latitude || cache.longitude !== longitude)
        return null;
    if (!Number.isFinite(cache.savedAt))
        return null;
    const ageMs = nowMs - cache.savedAt;
    if (ageMs < 0 || ageMs > MAX_AGE_MS)
        return null;
    return isForecastComplete(cache.forecast) ? cache.forecast : null;
}

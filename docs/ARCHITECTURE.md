# Skylet architecture

This document shows where each part of Skylet lives and how the parts work together. Read it before you change the code. `docs/SPEC.md` defines what Skylet must do. This document describes how the code does it.

State: version 0.1, GNOME Shell 46, milestones 1–4 done (2026-12-03).

## C1 — System context

Skylet shows weather, air quality and the moon phase in the GNOME top bar. It gets all data from Open-Meteo. No API key and no account are necessary.

```mermaid
flowchart LR
    user([User])
    skylet[Skylet<br/>GNOME Shell extension]
    forecast[(Open-Meteo<br/>Forecast API)]
    air[(Open-Meteo<br/>Air Quality API)]
    geo[(Open-Meteo<br/>Geocoding API)]
    browser[Web browser]

    user -- "reads the panel and popup,<br/>changes preferences" --> skylet
    skylet -- "HTTPS GET: current, hourly,<br/>daily, 15-min rain" --> forecast
    skylet -- "HTTPS GET: European AQI,<br/>pollutants" --> air
    skylet -- "HTTPS GET: place search" --> geo
    skylet -- "opens attribution,<br/>licence and project links" --> browser
```

- Skylet sends only the location coordinates or the search text. It sends no user data and no telemetry.
- The User-Agent is `Skylet/<version> (+https://github.com/nexusframe/skylet)`.
- The Open-Meteo licence (CC BY 4.0) requires a link next to each place that shows its data. Reason for the footer links in all views.

## C2 — Containers

GNOME runs Skylet in two separate processes. They do not call each other. They share data only through GSettings.

```mermaid
flowchart TB
    subgraph shell["GNOME Shell process (extension.js)"]
        ext[Panel indicator + popup<br/>ui/ + lib/]
    end
    subgraph prefsProc["Preferences process (prefs.js)"]
        prefs[Preferences window<br/>prefs/ + lib/]
    end
    gsettings[(GSettings<br/>org.gnome.shell.extensions.skylet)]
    cache[(Cache file<br/>~/.cache/skylet/forecast.json)]
    locale[(Translations<br/>locale/*/LC_MESSAGES/*.mo)]
    api[(Open-Meteo APIs)]

    ext -- "reads keys, listens for 'changed'" --> gsettings
    prefs -- "reads and writes keys" --> gsettings
    ext -- "saves the place from the first-run search" --> gsettings
    ext -- "reads at start, writes after each forecast" --> cache
    ext -- "forecast, air, geocoding" --> api
    prefs -- "geocoding only" --> api
    ext -. gettext .-> locale
    prefs -. gettext .-> locale
```

| Container | Entry point | Code | Allowed imports |
|---|---|---|---|
| Shell process | `extension.js` | `ui/`, `lib/` | St, Clutter, Shell modules. Never Gtk, Gdk or Adw. |
| Preferences process | `prefs.js` | `prefs/`, `lib/` | Gtk 4, Adw. Never St, Clutter, Meta or Shell. |
| GSettings | `schemas/*.gschema.xml` | — | Compile with `glib-compile-schemas schemas/`. |
| Cache file | `lib/cache.js` | — | Forecast only, not air quality. Valid for 24 h and for the same coordinates only. |
| Translations | `po/*.po` | — | `gnome-extensions pack --podir=po` compiles them into `locale/`. |

`lib/` is the only code that both processes load. Reason: it must not import any toolkit, so each process can load it.

### Settings (GSettings keys)

| Key | Written by | Read by |
|---|---|---|
| `location-name`, `latitude`, `longitude`, `location-admin1`, `location-country` | `lib/api.js` `savePlace()` (from first-run view or location dialog) | controller, indicator, General page |
| `temperature-unit`, `wind-unit` | General page | controller → all views |
| `refresh-interval` | General page | controller (timer) |
| `compare-enabled`, `compare-metric`, `compare-threshold` | General page | controller → main view, day detail |
| `panel-dot-rain`, `panel-dot-aqi`, `aqi-dot-threshold`, `panel-moon-icon` | Panel page | controller → indicator |

`savePlace()` writes `location-name` last. Reason: the controller and the indicator react to the name, and by then the coordinates are already correct.

## C3 — Components of the shell process

```mermaid
flowchart TB
    ext[extension.js<br/>SkyletExtension]
    ind[ui/indicator.js<br/>SkyletIndicator]
    ctl[ui/forecastController.js<br/>ForecastController]
    main[ui/popupMainView.js<br/>PopupMainView]
    first[ui/firstRunView.js<br/>FirstRunView]
    airv[ui/airQualityView.js<br/>AirQualityView]
    day[ui/dayDetailView.js<br/>DayDetailView]
    meteo[ui/meteogramView.js<br/>MeteogramView]
    draw[ui/chartDrawing.js<br/>Cairo helpers]

    subgraph lib["lib/ (no toolkit imports)"]
        api[api.js<br/>OpenMeteoClient]
        cachejs[cache.js]
        fc[forecast.js]
        cmp[compare.js]
        aq[airQuality.js]
        moon[moon.js]
        units[units.js]
        wc[weatherCodes.js]
    end

    ext -- "creates in enable(),<br/>destroys in disable()" --> ind
    ind -- "owns" --> ctl
    ind -- "owns, switches visibility" --> main & first & airv & day & meteo
    ctl --> api & cachejs & fc & moon
    ctl -- "onChange()" --> ind
    first -- "searchPlaces() via indicator" --> ctl
    main --> fc & cmp & aq & moon & units & wc
    airv --> aq & cmp
    day --> fc & cmp & units & wc
    meteo --> fc & units & draw
    main --> draw
    ind --> units & wc
    cachejs --> api
    cmp --> units
    fc --> cmp
```

### Ownership and lifetime

- `SkyletExtension.enable()` creates one `SkyletIndicator`. `disable()` destroys it. Nothing else lives at module scope.
- `SkyletIndicator` owns the controller and the five views. Its `destroy()` removes its idle source, disconnects its signals, destroys the controller, then calls `super.destroy()`. The views are child actors, so `super.destroy()` destroys them.
- `ForecastController` is a plain class, not an actor. It owns three timers, two signal connections, the `Gio.Cancellable` and the `OpenMeteoClient` (Soup session).
- `FirstRunView` owns its own debounce timer and search cancellable.

### Responsibilities

| File | Does | Does not |
|---|---|---|
| `extension.js` | Creates the indicator, adds it to the panel, opens prefs. | Contains no logic. |
| `ui/indicator.js` | Panel icon, temperature, dots. Holds the popup menu, a scroll view and the five views. Switches between the views. Opens links. | Fetches no data. Calculates no weather values. |
| `ui/forecastController.js` | Timers, requests, retries, cache, data state, setting changes. `getState()` returns one object with everything the views need. | Creates no widgets. |
| `ui/popupMainView.js` | Main popup: rain line, current conditions, comparison line, next hours chart (Cairo: today and day-before lines, precipitation bars, fog bands), 7 days, Air and Moon cards, footer. | Calls no API. |
| `ui/firstRunView.js` | Location search in the popup when no place is set. | Writes no settings (the indicator calls `savePlace()`). |
| `ui/airQualityView.js` | AQI number, band, scale with marker and band names, 12 hourly bars, pollutant rows. | — |
| `ui/dayDetailView.js` | One day: comparison chips and six tiles (wind, pressure, humidity, UV, visibility, sun). | — |
| `ui/meteogramView.js` | 48 hours in 5 Cairo panels (temperature, precipitation, wind, pressure, clouds) under one time row. | Computes nothing while hidden. |
| `ui/chartDrawing.js` | Shared Cairo helpers and chart colours: grid lines and labels, lines with gaps, areas, hour bands, vertical lines. | Imports no St or Clutter, so plain `gjs` can load it. |
| `lib/api.js` | Builds the three requests, checks the response shape, converts places. `savePlace()`. | Keeps no state except the Soup session. |
| `lib/cache.js` | Reads and writes `forecast.json`. Rejects a cache with another version, other coordinates or an age over 24 h. | — |
| `lib/forecast.js` | Finds "now" in the hourly data. Today high and low, rain window and rain status, pressure trend, next hours, meteogram hours and scales, 7 days, day detail, UV level. | — |
| `lib/compare.js` | Comparison with yesterday (SPEC §4): same hour yesterday, day against day, AQI against yesterday. | — |
| `lib/airQuality.js` | European AQI bands, band names and meanings, scale position, next AQI hours, pollutant levels. | — |
| `lib/moon.js` | Phase and illumination from the time. Phase name. Icon index, mirrored for the southern hemisphere. | Uses no network. |
| `lib/units.js` | Temperature and wind conversion, temperature, wind and compass formatting. | — |
| `lib/weatherCodes.js` | WMO code → description and symbolic icon name. Clear-night check for the moon icon. | — |

Functions in `lib/` that return text take the gettext function `_` as a parameter. Reason: `lib/` cannot import the gettext of the shell or of prefs, because each process has its own.

### Views in the popup

The popup has one menu item that holds a vertical scroll view. The scroll view holds the five views. Only one view is visible at a time.

```mermaid
stateDiagram-v2
    [*] --> FirstRun: no location-name
    [*] --> Main: location-name set
    FirstRun --> Main: place chosen (savePlace)
    Main --> AirQuality: click Air card
    AirQuality --> Main: back (focus on Air card)
    Main --> DayDetail: click a 7-day row
    DayDetail --> Main: back (focus on the same row)
    Main --> Meteogram: click Next hours card
    Meteogram --> Main: back (focus on the card)
    Meteogram --> Main: menu closes
    AirQuality --> Main: menu closes
    DayDetail --> Main: menu closes
```

## C3 — Components of the preferences process

```mermaid
flowchart TB
    prefsjs[prefs.js<br/>SkyletPreferences]
    gen[prefs/generalPage.js<br/>GeneralPage]
    pan[prefs/panelPage.js<br/>PanelPage]
    about[prefs/aboutPage.js<br/>AboutPage]
    dlg[prefs/locationDialog.js<br/>LocationDialog]
    api[lib/api.js]
    units[lib/units.js]

    prefsjs --> gen & pan & about
    gen -- "Change… button" --> dlg
    gen -- "threshold in °C or °F" --> units
    gen -- "addLinkRow()" --> about
    dlg -- "OpenMeteoClient.searchPlaces(),<br/>savePlace()" --> api
```

- General: location, units, refresh interval, comparison, Support group ("Report a problem", donation links from `metadata.json` `donations`).
- Panel: rain or snow dot, air dot, AQI threshold, moon icon.
- About: version, project links, Open-Meteo CC BY 4.0 licence.
- Switches and the AQI threshold use `settings.bind()`. Combo rows and the comparison threshold write the key in a callback, because the stored value differs from the shown one (index or °F). The shell process sees each change through its `changed` signal. No restart is necessary.

## Runtime flow: refresh cycle

```mermaid
sequenceDiagram
    participant T as GLib timer
    participant C as ForecastController
    participant A as OpenMeteoClient
    participant F as cache.js
    participant I as SkyletIndicator
    participant V as Views

    Note over C: constructor: _loadCache(), _refresh(), _scheduleDotCheck()
    C->>F: readCache()
    F-->>C: forecast (if same place, < 24 h)
    C->>I: onChange() → panel dimmed (stale)
    C->>A: fetchForecast() and fetchAirQuality() together
    A-->>C: both results (Promise.allSettled)
    alt forecast ok
        C->>F: writeCache()
        C->>T: next refresh in refresh-interval (or 10 min if air failed)
    else forecast failed
        C->>T: retry in 10 min
    end
    C->>I: onChange()
    I->>C: getState()
    I->>V: update(state)
    T->>C: _refresh()
```

Other triggers of a refresh or a redraw:

| Trigger | Effect | Code |
|---|---|---|
| Popup opens | Refresh if the last success is older than 10 min. | `popupOpened()` |
| Location keys change | Cancel requests, clear data, refresh after 2 s. | `_onSettingChanged()`, `_resetForLocation()` |
| `refresh-interval` changes | Reschedule the timer from the last request. | `_onSettingChanged()` |
| Unit, comparison or panel keys change | Redraw only, no request. | `_onSettingChanged()` |
| Network becomes full after a failure | Request at once. | `_onConnectivityChanged()` |
| Each quarter hour + 5 s | Redraw (rain dot uses 15-minute data). | `_scheduleDotCheck()` |

Data states:

- `stale` is true when the data comes from the cache or is older than 1 h. The panel then shows at half opacity.
- "Couldn't update" shows when the last request failed or the data is stale. After a restart with a cache, it shows until the first request succeeds (SPEC §3.6).
- An air quality failure does not block the forecast. The Air card then shows "Air data unavailable".

## Where to look

| I want to change… | File |
|---|---|
| What the panel shows (icon, temperature, dot, dimming) | `ui/indicator.js` `_updateDisplay()`, `_updateDots()` |
| When the rain, snow or air dot shows | `ui/forecastController.js` `getState()`, `lib/forecast.js` `precipitationStatus()` |
| Refresh timing, retries, offline behaviour | `ui/forecastController.js` (constants at the top) |
| Which variables Skylet requests | `lib/api.js` (`*_VARIABLES` lists) |
| Cache format or maximum age | `lib/cache.js` (`CACHE_VERSION`, `MAX_AGE_MS`) |
| "Warmer than yesterday" logic | `lib/compare.js`, text in `ui/popupMainView.js` |
| Next hours, 7 days, rain window, pressure trend | `lib/forecast.js`, layout in `ui/popupMainView.js` |
| Meteogram panels, scales, colours | `ui/meteogramView.js`, `lib/forecast.js` `meteogramHours()`, `centeredScale()`, `zeroBasedScale()`, `ui/chartDrawing.js` |
| Air quality bands and colours | `lib/airQuality.js`, colours in `stylesheet.css` |
| Moon phase math or icons | `lib/moon.js`, `icons/moon-0.svg` … `moon-7.svg` |
| Weather icon or text for a WMO code | `lib/weatherCodes.js` |
| Unit formatting | `lib/units.js` |
| Colours, sizes, spacing | `stylesheet.css` (classes start with `.skylet-`) |
| A setting: new key or default | `schemas/*.gschema.xml`, then the prefs page, then `_onSettingChanged()` |
| Preferences layout | `prefs/generalPage.js`, `prefs/panelPage.js`, `prefs/aboutPage.js` |
| Location search | `ui/firstRunView.js` (popup), `prefs/locationDialog.js` (prefs), `lib/api.js` `searchPlaces()` |
| A translation | `po/pl.po`, template `po/skylet@nexusframe.github.io.pot` |

## Debugging

- Shell log: `journalctl -f -o cat /usr/bin/gnome-shell`. All Skylet messages start with `Skylet:`.
- Settings: `gsettings --schemadir ~/.local/share/gnome-shell/extensions/skylet@nexusframe.github.io/schemas list-recursively org.gnome.shell.extensions.skylet`.
- Cache: `~/.cache/skylet/forecast.json`. Delete it to test a start without a cache.
- After a change to `metadata.json` or to shell code on X11: Alt+F2, `r`. On Wayland: log out and in, or use a nested shell.
- Why a decision was made: the step logs `docs/superpowers/log-*.md`. They are local and not in git.


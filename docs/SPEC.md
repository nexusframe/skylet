# Skylet: Weather, Air Quality & Moon

GNOME Shell extension. Weather in the top bar, a popup with forecast, comparison with yesterday, air quality, and moon phase. Data from Open-Meteo, no API key.

Design canvas (all screens, clickable): https://claude.ai/artifact/9FmMhuRTtK7pgiHaBo6WTM
The canvas is the visual reference. This file is the source of truth for behaviour.
The canvas shows some features that v1 does not have. §11 lists them. Reason: the scope review on 2026-11-29 postponed them.

---

## 1. Basics

| Item | Value |
|---|---|
| Name (metadata `name`) | Skylet: Weather, Air Quality & Moon |
| UUID | `skylet@nexusframe.github.io` |
| Settings schema | `org.gnome.shell.extensions.skylet` |
| Target | GNOME Shell 46 only (`shell-version: ["46"]`). Add more later only if needed. |
| Language | GJS, ES modules (GNOME 45+ style). No build step, no npm. |
| License | GPL-2.0-or-later |
| Data | Open-Meteo (forecast, air quality, geocoding). Free tier, non-commercial, CC BY 4.0. |

Description for extensions.gnome.org:

> Weather in your top bar: hourly and 7-day forecast, comparison with yesterday ("3° warmer than yesterday"), air quality (European AQI), moon phase. Powered by Open-Meteo, no API key needed.

Donations: `metadata.json` field `"donations"` with any of the keys `kofi`, `buymeacoffee`, `github` (GitHub Sponsors). Each value is one handle string, not a URL. Keep only the keys that have a real account (owner 2026-12-13: Ko-fi first, Buy Me a Coffee and GitHub Sponsors maybe later). Preferences read `donations` from `metadata.json` in the extension folder, not from `this.metadata`. Reason: GNOME 46 passes the metadata to the prefs process over D-Bus and drops every object and list value (`serializeExtension()` in `misc/extensionUtils.js`), so `this.metadata.donations` is always missing there. Fill in the handles in milestone 4. Do not add the `donations` key before milestone 4. Reason: EGO requires that `donations` is dropped when it has no keys. No paid features. Open-Meteo terms allow voluntary donations on the free tier.

`metadata.json` also declares `uuid`, `name`, `description`, `shell-version`, `url`, `settings-schema`, `gettext-domain` and `version-name` (e.g. `"1.0"`). Do not add `version`. Reason: EGO sets it.
`version-name` is the only source of the version. The User-Agent (§3) and the About page read it with `this.metadata['version-name']`. Reason: `version` exists only after installation from EGO. GNOME 46 accepts the key without a log warning (tested on 2026-11-30 in a nested and a real session).

---

## 2. Screens

Main flow: First run → Top bar indicator → Popup → (Air quality | Day detail | Preferences).

### 2.1 Top bar indicator
- `PanelMenu.Button` with an `St.Icon` (weather icon) and an `St.Label` (temperature, e.g. `7°`). No text description.
- Position: always on the right side of the panel.
- Status dot (small `St.Widget`, round) only when something matters:
  - **Blue** `#62A0EA`: rain now or within 15 minutes. Rule: the current `minutely_15` slot or the next slot has precipitation ≥ 0.1 mm. The current slot is the slot whose `minutely_15.time` is the latest time ≤ now in location time (§3, `utc_offset_seconds`).
  - A 15-min timer re-checks the rule with the data in memory. It sends no request. Reason: the data covers 75 min, so the dot stays correct between refreshes for every `refresh-interval`. Remove the previous source before you create the timer, and remove it in `disable()`.
  - **Orange** `#FF7800`: European AQI ≥ `aqi-dot-threshold` (default 60, "Poor").
  - **White** `#FFFFFF`: snow instead of rain. Rule: the slot that fires the blue rule also has `snowfall` > 0 cm. Rain and snow in the same slot count as snow. Reason: one dot for precipitation; snow matters more (roads).
  - Precipitation and air both apply: two dots side by side, the precipitation dot first. Reason: a half-and-half 6 px dot is hard to see.
  - `panel-dot-rain` / `panel-dot-aqi` off: no dot and no popup reason line for that dot.
- Clear night (`is_day = 0` and weather code 0 or 1): icon = current moon phase, if `panel-moon-icon` is on.
- Stale data (state `stale`, §3.6): icon and label at reduced opacity.
- GNOME Shell has no tooltips on panel buttons, so the *reason* for a dot or stale state is shown at the top of the popup, one line per dot: "Raining now" / "Snowing now" (current slot), "Rain in 15 min" / "Snow in 15 min" (next slot), "Air quality: Poor" (level name of the current AQI), "Updated 2 h ago".

### 2.2 First run (no location set)
Shown inside the popup instead of the normal content.
- Title "Where should Skylet look?", short text.
- City search field → Open-Meteo geocoding, up to 5 results as full-width rows: name in bold, region below in lighter text ("Lesser Poland, Poland"), chevron at the right. The accessible name keeps the one-line form ("Kraków — Lesser Poland, Poland"). Owner choice 2026-12-04, after `design/03-first-run.png`.
- Note: "Your coordinates are only sent to Open-Meteo to fetch forecasts. No account, no API key."

### 2.3 Popup (main view)
Sections have a fixed order. Width is fixed at ~420 px.

1. **Header**: location name, "Updated N min ago", Preferences button (opens prefs with `Extension.openPreferences()`).
   - No Refresh button and no Retry button. Reason: opening the popup refreshes data older than 10 min (§3), and the 10-min request limit (§3.6) keeps such a button inactive at almost every popup open (found in the acceptance check on 2026-11-30).
   - After a failed request, the header shows "Couldn't update" (§3.6). Retries run on their own every 10 min.
2. **Current conditions**: large icon, temperature, condition text, "Feels like X° · H Y° L Z°", then 3 fixed **quick-fact chips**: wind (`14 km/h SW`), UV index (`UV 1`), pressure trend (rules in §2.5): "Pressure ↓" for Falling and Falling fast, "Pressure ↑" for Rising and Rising fast, "Pressure steady" without an arrow.
   - Under it, a one-line rain hint: "Rain likely 18:00–20:00". Rule: take the remaining hours of today with `precipitation_probability` ≥ 50 %. Merge consecutive hours into one window. Show the first window only. No such hour: no line.
3. **Compare with yesterday**: one line, e.g. "**3° warmer than yesterday** · calmer wind". Rules in §4. Hidden when `compare-enabled` is off.
4. **Next hours**: one chart for the next 24 hours, no scroll (owner decision 2026-12-12). Reason: 24 hours fit in ~380 px as a chart; columns do not.
   - Above the chart: 8 columns, one every 3 hours (Now, +3 h, … +21 h). Each: time, icon, temperature.
   - Chart (`St.DrawingArea` + Cairo): today's `temperature_2m` as a line `#FFBE6F` with an area at 14 % opacity, and a dot at Now. The Now point uses `current.temperature_2m`.
   - Day-before line: `temperature_2m` for the same hours one calendar day earlier (§4), grey `#9A9AA2`, dashed. Hidden when `compare-enabled` is off.
   - Precipitation: one opaque bar per hour inside the chart, above today's area and below the lines; height = `precipitation_probability` of the full chart height, only from 10 %. Reason: one chart reads as a whole (owner decision 2026-12-12). Reason: 1–9 % bars look like noise. Snow (WMO 71–77, 85, 86) `#FFFFFF`, freezing drizzle or rain (WMO 56, 57, 66, 67) `#C061CB`, other precipitation `#62A0EA`. Fog (WMO 45, 48): a grey band behind that hour.
   - Scale for the bars: dotted lines at 100 %, 50 % and 0 %, labels centred on the lines at the right edge; the chart content stops before the labels (owner decision 2026-12-12). Reason: the reader sees at once whether a bar means 10 % or 75 %.
   - Both lines share one temperature scale. The scale includes the day-before line only when it is visible. The scale spans at least 8 °C, widened around the middle. Reason: a 1° change must not fill the whole height (owner check 2026-12-12).
   - Legend in the title row: "Today" / "Day before" (only with the day-before line). Reason for "Day before": after midnight the line shows today's data. Under the chart: "Rain", "Snow", "Freezing rain", "Fog", each only when the 24 hours contain it.
   - No percentage labels. Reason: the bar height shows the chance, and the rain hint (item 2) gives the text.
   - The card is a button: a click opens the **Meteogram** view (§2.7). A chevron at the right of the title row shows it. Reason: the compact chart stays in the popup, the 48-hour detail is one click away (owner decision 2026-12-12).
5. **7 days**: rows with day name, icon, precipitation chance, low, range bar (shared min/max across the week), high. Today's row shows a white dot at the current temperature. Clicking a row opens **Day detail** for that day.
6. **Air quality** card: AQI number, level name + coloured dot, "Better than yesterday (41)". Click → Air quality view.
7. **Moon** card: phase icon, phase name, "% lit · full in N days", moonrise and moonset.
8. **Footer**: "Weather and air data: Open-Meteo · CAMS" (required attribution), centred.
   - A small coffee-cup icon (`icons/cup-symbolic.svg`, 16 px, `St.Button` with `can_focus`) sits at the right end of the footer row, dimmed like the footer text; full opacity on hover and focus. Accessible name: "Support Skylet". Shown only when `metadata.json` has at least one donation handle (§1).
   - A click closes the menu and opens Preferences on the About page (§2.6). Reason: the cup is a quiet hint; the donation text and the mascot live in About, nothing opens a payment page without a second click (owner decision 2026-12-13: "nothing pushy, a humorous easter egg").

Air and Moon cards sit side by side.

### 2.4 Air quality view
Back button ("← Air quality") returns to the main view.
- Big AQI number + level + dot, index name ("European AQI"), one-line meaning, comparison with yesterday.
- 6-band scale with a marker: Good, Fair, Moderate, Poor, Very poor, Extremely poor (colours in §6).
- Next 12 hours: small bars coloured by band.
- Pollutants: PM2.5, PM10, NO₂, O₃ with value (µg/m³) and level text (never colour alone).
- Footer: "Air quality: CAMS European Air Quality Forecast via Open-Meteo".

### 2.5 Day detail view
Back button ("← Today · Wed 25 Nov").
- Summary: icon, high/low, short condition text.
- Comparison chips: temperature, wind, rain. Today is compared with yesterday. Tomorrow is compared with today. Further days have no chips.
- Tiles (2 × 3 grid), text and icons only:
  - Wind: speed, compass arrow, "From SW · gusts 24 km/h"
  - Pressure: hPa, trend text: change over 6 h ≤ −3 hPa "Falling", ≤ −6 "Falling fast", ≥ +3 "Rising", ≥ +6 "Rising fast", else "Steady"
    - Trend source: hourly `pressure_msl` at the Now slot minus the value 6 entries earlier (the past 6 h). Reason: barometric tendency looks back; `past_days=1` gives the data. Index arithmetic is correct here, because hourly entries are one real hour apart, also on DST days.
  - Humidity: %, dew point (from hourly data; `current` has no dew point)
  - UV index: value, level (0–2 Low, 3–5 Moderate, 6–7 High, 8–10 Very high, 11+ Extreme), short advice
  - Visibility: km (from hourly data), mist hint if visibility < 1 km expected later
  - Sun: sunrise, sunset, daylight duration

### 2.6 Preferences (`prefs.js`, `ExtensionPreferences.fillPreferencesWindow()`)
Follows system light/dark style automatically. Use libadwaita 1.5 widgets only, no hard-coded colours.

Pages:
- **General**:
  - Location: current location + Change… → search dialog (milestone 4; milestone 1 uses name, latitude and longitude rows). In milestone 1, an empty name row shows the hint "Name required". Reason: an empty `location-name` means no location (§5), even with latitude and longitude set.
  - Units: temperature °C/°F, wind km/h · m/s · mph · kn. No precipitation unit: the popup shows only the chance of rain in % (owner decision 2026-12-04).
  - Compare with yesterday: switch, compare using feels-like/actual, ignore changes under N°. N is shown in the user's temperature unit.
  - Data: refresh interval 15/30/60 min.
- **Panel**: show rain or snow dot, show air-quality dot, air-quality dot threshold (`Adw.SpinRow`), moon icon at night.
- **About**: version, **Support** (below), data sources and attribution, license.
  - **Support** group: the cloud mascot (left), a short text and one donation button per handle (right), then the "Report a problem" link row. Text: title "Buy the cloud a coffee", subtitle "Skylet is free and stays free." Buttons are neutral pills (`pill` style, not `suggested-action`), in this order: "Ko-fi" → `https://ko-fi.com/<handle>`, "Buy Me a Coffee" → `https://buymeacoffee.com/<handle>`, "GitHub Sponsors" → `https://github.com/sponsors/<handle>`. The buttons wrap on a narrow window. Without any handle, the mascot and the text are hidden and only "Report a problem" stays. Reason: owner decision 2026-12-13, nothing pushy; more platforms may follow.
  - **Mascot**: a cloud with eyes and two short legs, drawn with Cairo in a `Gtk.DrawingArea` (about 140 × 110 px) in `prefs/mascot.js`. It is decorative: not focusable, hidden from screen readers. Poses (owner approved the style 2026-12-13): idle, blink, whistle (pursed mouth, eyes up, two notes), glance at the button, shy (worried brows, eyes down and away, blush, one foot scuffs a small heart into a sand line), puppy eyes (big glossy pupils, worried brows, blush), happy (closed smiling eyes, hop, three hearts rise, "Thank you!").
  - Timeline: idle with a blink every 3–6 s. About every 10 s one episode: whistle (2.5 s) → glance at the button (0.8 s) → shy with the foot scuffing (2.5 s) → idle. While the pointer is over a donation button or one has key focus: puppy eyes, looking at the buttons. A click: happy for 2 s, and the link opens at once. A pose change eases over 200 ms.
  - The animation runs only while the mascot is mapped (GTK tick callback). With `gtk-enable-animations` off: no timeline and no easing; idle stays, puppy eyes and happy still show as static poses. Reason: GNOME "Reduce animation" setting.
  - The mascot palette is fixed artwork (§6); everything else in prefs follows the system style. No donation is detected: the extension has no telemetry.

### 2.7 Meteogram view
Back button ("← Meteogram") returns to the main view. After a keyboard activation, focus goes back to the Next hours card; after a mouse click, no item takes focus. Reason: a focus ring after a mouse click looks like a stuck selection (owner report 2026-12-13). The same rule applies when the day detail, air quality and meteogram views open (focus on their back button) and close (focus on the item that opened them). Closing the menu resets to the main view. Look: ICM-style fills, backgrounds and legends (owner decision 2026-12-13, option 3).
- 45 hours from the Now slot (Now to +44 h; fewer when the data ends earlier) on a 48-slot axis. Each drawing area has a 28 px value-label column on the left and on the right; `plotWidth` = width − 56. Hour `i` sits at `x = 28 + (i + 3) × plotWidth / 48`. Reason: hour `6k` is the centre of time column `k`, all panels line up, and hours +45 to +47 would fall on the label column.
- Time row above the panels: 8 St labels, one every 6 hours: "Now", then `HH:MM`; an hour at 00:00 shows the short weekday name instead. The row has the same 28 px margins on both sides.
- 5 panels, each an St title row (name, unit), one `St.DrawingArea` (72 px) and an St legend row under it. The legend names every series of the panel; items for rain, snow, freezing rain and fog show only when the hours contain them. Pressure has no legend (one series).
  1. **Temperature** (user's unit): `temperature_2m` solid `#FFBE6F` (2 px), `apparent_temperature` dashed `#FFBE6F` (1.5 px), `dew_point_2m` `#57E389` (1 px). Legend: "Temperature", "Feels like", "Dew point". Scale centred, at least 8 °C (converted to the user's unit). A solid rain-blue line (alpha 0.7) marks 0 °C (32 °F) when it lies inside the scale. A 12 px band at the top shows the short weekday name to the right of each midnight line (`%a`, so it follows the "Formats" setting, like the top-bar clock).
  2. **Precipitation** (mm): one bar per hour for `precipitation` ≥ 0.1 mm, coloured by kind (§2.3 item 4 rule and colours). `precipitation_probability` as a line in the foreground colour. Left labels: mm (scale from 0, top at least 1 mm); the grid lines follow them. Right labels: chance 0 / 50 / 100 % at their own height. Legend: "Rain", "Snow", "Freezing rain" (when present), "No precipitation" (text only, when no hour has ≥ 0.1 mm), "Chance".
  3. **Wind** (user's unit): `wind_speed_10m` solid `#57E389` with an area under it, `wind_gusts_10m` dashed `#B8B8BE`. An arrow every 3 hours in a 12 px band at the top; the arrow points where the wind blows to (`wind_direction_10m` + 180°). Legend: "Wind", "Gusts". Scale from 0, top at least 20 km/h (converted).
  4. **Pressure** (hPa): `pressure_msl` line in the foreground colour with an area under it. Scale centred, at least 10 hPa.
  5. **Clouds**: three rows, `cloud_cover_high` on top, `cloud_cover_mid` in the middle, `cloud_cover_low` at the bottom; one cell per hour, foreground colour at alpha 0.85 × cover / 100. The label columns name the rows ("High", "Mid", "Low", at most 4 characters). Fog hours (WMO 45, 48) as a band behind the cells. Legend: "Cover 0–100 %" (gradient swatch), "Fog" (when present). Reason: overlapping layer areas blend into one grey mass at full cover (render 2026-12-13, owner choice B). Open-Meteo gives no cloud base height and no cloud type (tested 2026-12-13: `cloud_base` returns only `null`).
- Every panel: day hours (`is_day` = 1) on a sky tint, night hours on a dark band; a dotted vertical line at each 00:00; dotted grid lines at every multiple of a round step (1, 2 or 5 × 10ⁿ, at most 4 intervals, so 3 to 5 lines) with labels centred on them in both label columns; numbers in the locale format without group separators ("0,5" in Polish). Values are drawn in the display unit.
- The Now hour uses `current` for temperature, feels-like, wind speed, gusts, direction, pressure, weather code and `is_day`; the other values come from `hourly`.
- A missing value breaks a line (no drop to zero). A panel without any finite value shows only its background.
- Drawn only while the view is visible. Reason: the main popup must not get slower.
- No hover, no tooltips, no zoom, no settings.
- Footer: "Weather data: Open-Meteo" (link).

---

## 3. Data

All requests async with `Soup.Session` (libsoup 3) and a `Gio.Cancellable`. Set a `User-Agent` like `Skylet/<version-name> (+https://github.com/nexusframe/skylet)`. Do not log coordinates. One forecast call and one air-quality call per refresh. Default refresh 30 min; also refresh when the popup opens and data is older than 10 min.

Units: always request metric units (Open-Meteo defaults: °C, km/h, mm). Do all logic and thresholds in these base units. Convert to the user's units only for display, in `lib/units.js`. Exception: the compare threshold test (§4) runs on the displayed whole number. Reason: one set of thresholds, and a unit change applies at once without a new request.

Time: all "now" and "today" logic uses the location's local time, not the system time. Reason: the location can be in a different time zone than the system.
- `timezone=auto` returns local ISO strings without an offset. Do not parse them with `new Date()`. Reason: GJS reads such a string in the system time zone.
- The "Now" slot: `current.time` truncated to the hour, found in `hourly.time` (same rule as §4).
- "Today": the first 10 characters of `current.time` (`YYYY-MM-DD`). Use it for the Today row and the rain hint.
- Show times in 24 h format, taken from the ISO string (`HH:MM`). Reason: simplest code; no 12 h setting in v1.
- Compare times as strings. Use `utc_offset_seconds` only where location time must meet the system clock, e.g. to move "Now" forward between refreshes.
- Data age is the system time now minus the system time of the last successful forecast request. "Updated N min ago" and the 60-min limit in §3.6 use it. Do not use `current.time`. Reason: data age measures elapsed time, so the time zone does not matter.

### 3.1 Forecast
`GET https://api.open-meteo.com/v1/forecast`

```
latitude, longitude
timezone=auto
past_days=1
forecast_days=7
current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,
        wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,uv_index
hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,
       weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,
       pressure_msl,relative_humidity_2m,dew_point_2m,visibility,uv_index,
       cloud_cover_low,cloud_cover_mid,cloud_cover_high
daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,
      precipitation_probability_max,sunrise,sunset,daylight_duration,uv_index_max,
      wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,
      moonrise,moonset
minutely_15=precipitation,snowfall
forecast_minutely_15=5
```
`forecast_minutely_15=5` covers 75 min: the longest refresh (60 min) plus the current slot. Reason: the rain dot (§2.1) re-checks from memory between refreshes. Value 5 returns 5 slots (tested on 2026-11-30).

Notes (tested with real requests on 2026-11-27):
- All variable names above are accepted by the API, including `moonrise` and `moonset`.
- `past_days=1` puts yesterday in the same response: hourly arrays start at yesterday 00:00 local time (192 entries for 8 days).
- `minutely_15` slot 0 is the current 15-minute slot at request time. Between refreshes, find the current slot by time (§2.1).
- `minutely_15` accepts `snowfall` (cm); tested on 2026-12-12. `precipitation` includes the water of snow, so the rain rule fires for snow too; `snowfall` tells the two apart. A cached forecast from before this change has no `snowfall`: treat it as rain.
- 15-minute data is native only in Central Europe and North America; elsewhere it is interpolated from hourly. Fine for the rain dot.

### 3.2 Air quality
`GET https://air-quality-api.open-meteo.com/v1/air-quality`

```
latitude, longitude
timezone=auto
past_days=1
forecast_days=2
current=european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,european_aqi_pm2_5,european_aqi_pm10,european_aqi_nitrogen_dioxide,european_aqi_ozone
hourly=european_aqi
```
The four `european_aqi_*` sub-indices give the level text of each pollutant (§2.4).
Attribution to Open-Meteo (CC BY 4.0) and to CAMS (Copernicus Atmosphere Monitoring Service) is required. The air-quality grid is coarser than the forecast grid (about 10 km).

### 3.3 Geocoding
`GET https://geocoding-api.open-meteo.com/v1/search?name=<query>&count=5&language=<locale>&format=json`
Debounce typing by 300 ms. Remove the previous debounce source before you create a new one. Store name, admin1, country, latitude, longitude.

### 3.4 Moon
- **Phase and illumination: compute locally.** Use the Meeus "Astronomical Algorithms" ch. 48 low-precision method. Compute the phase angle i from the mean elongation, the Sun anomaly and the Moon anomaly, with 6 correction terms. Lit share k = (1 + cos i) / 2. Elongation E = 180 − i. Use E for the phase name: new, quarter and full moon each get a window of ±1 mean day (360 / 29.530588853 degrees); the other four names fill the gaps. Find "full in N days" by iteration: start from the mean estimate, correct it twice, round to whole days. Reason: the mean-synodic model was up to about 1 day (10 points of lit share) off near the quarters (owner test 2026-12-03).
- Moonrise/moonset: from `daily` (`moonrise`, `moonset`, local ISO time). A day without a rise or a set gives `null` (tested on 2026-12-03: Kraków, moonrise of 2026-12-02). Show "—" for `null`.
- Hemisphere: mirror the drawing for southern latitudes.

### 3.5 Weather codes (WMO) → icon + text
Use system symbolic icons via `St.Icon({icon_name})`:

| Codes | Text | Day icon | Night icon |
|---|---|---|---|
| 0 | Clear | weather-clear-symbolic | weather-clear-night-symbolic (or moon phase) |
| 1 | Mainly clear | weather-few-clouds-symbolic | weather-few-clouds-night-symbolic (or moon phase) |
| 2 | Partly cloudy | weather-few-clouds-symbolic | weather-few-clouds-night-symbolic |
| 3 | Overcast | weather-overcast-symbolic | same |
| 45, 48 | Fog | weather-fog-symbolic | same |
| 51–57 | Drizzle | weather-showers-scattered-symbolic | same |
| 61–67, 80–82 | Rain / showers | weather-showers-symbolic | same |
| 71–77, 85, 86 | Snow | weather-snow-symbolic | same |
| 95–99 | Thunderstorm | weather-storm-symbolic | same |
| any other | Unknown | weather-severe-alert-symbolic | same |

"Or moon phase" applies only when `panel-moon-icon` is on (§2.1).

Moon phase icons: 8 own SVGs in `icons/`, named `moon-0.svg` (new moon) to `moon-7.svg` (waning crescent), loaded with `Gio.FileIcon`.

### 3.6 Data states, caching and errors
One state at a time:

| State | Condition | Display |
|---|---|---|
| `none` | No data in memory and no valid cache | First run if no location, else "Loading…" |
| `fresh` | Last request succeeded, data ≤ 60 min old | Normal |
| `retrying` | Last request failed, data ≤ 60 min old | Normal + "Couldn't update" |
| `stale` | Data > 60 min old | Reduced opacity in panel + "Updated N h ago" + "Couldn't update" |

- The state depends on the forecast request only. If the air-quality request fails, the Air quality card shows "Air data unavailable" and the AQI dot is hidden. Old air data is not kept. Reason: one state and one timer; weather stays usable.
- After a failed request, retry every 10 min until a request succeeds. A retry sends both requests together.
- Never send requests more often than every 10 min. Reason: Open-Meteo free-tier limits (10,000 calls/day; Skylet uses about 96).
- Exception: a location change sends the requests at once. First call `cancel()` on the running request and clear the data of the old location. Reason: old data under a new name is wrong, and location changes are rare.
- Exception: when the last request failed and `Gio.NetworkMonitor` `connectivity` changes to `FULL`, cancel the running request and send the requests at once. Reason: the network often comes up after the shell starts; a request that failed at the network level did not reach the server (tested on 2026-11-30: the first request after `FULL` reached the server). Do not use the `network-changed` signal. Reason: it fires many times per network change and once reported `FULL` while requests still failed.
- Cache (milestone 4): save the last successful responses to a JSON file in `GLib.get_user_cache_dir()/skylet/`. Write it async. Store latitude and longitude in the file. On start, ignore the cache if its location differs from the settings or it is older than 24 h. A valid cache starts in state `stale` until the first request succeeds.

---

## 4. Comparison with yesterday

- Compare **the same hour** today vs yesterday, not daily averages.
- Find the current slot: take `current.time`, truncate it to the hour, and find that string in `hourly.time`.
- Find yesterday's slot: take the current slot's local date and time, subtract one calendar day, and find that string in `hourly.time`. Do not use `index − 24`. Reason: a DST day has 23 or 25 hours. No match: skip the comparison.
- Metric: `apparent_temperature` by default, `temperature_2m` if `compare-metric = actual`.
- Δ = today − yesterday in °C, rounded to whole degrees. Convert Δ to the user's unit for display and for the threshold test (below).
  - A temperature difference converts to °F as Δ × 1.8, without + 32. `lib/units.js` has a separate function for differences. Reason: the absolute formula gives a wrong difference. The prefs threshold N (§2.6) uses the same function.
  - Do the threshold test in the user's unit: N = round(|Δ| × factor), with factor 1 for °C and 1.8 for °F; the threshold is round(`compare-threshold` × factor). Reason: the line must never hide a change that it would show as the threshold value or more (owner decision 2026-12-02).
  - N < threshold (`compare-threshold` is stored in °C, default 2): hide the line (or "About the same as yesterday" when it is the only comparison).
  - N ≥ threshold and |Δ| < 6 °C: "N° warmer/colder than yesterday".
  - |Δ| ≥ 6 °C (this test stays in °C): "Much warmer/colder than yesterday (N°)".
- Secondary phrase (pick the strongest one, max one):
  - Wind (km/h): skip if yesterday < 3 km/h. Reason: avoid division by zero. Ratio ≥ 1.3 → "windier"; ≤ 0.7 → "calmer wind".
  - Rain today vs yesterday's total (`precipitation_sum`, mm). "Some" means ≥ 1 mm. None → some: "rain today"; some → none: "dry today".
- Day-before line in the Next hours chart (§2.3 item 4): `temperature_2m` one calendar day before each hour, found with the same string rule. It replaced the ghost bars on 2026-12-12; Cairo draws a real dash.
- Same logic for AQI: "Better/Worse than yesterday (N)" when EAQI differs by ≥ 5.

---

## 5. Settings (GSettings keys)

| Key | Type | Default |
|---|---|---|
| `location-name` | s | `''` |
| `location-admin1` | s | `''` |
| `location-country` | s | `''` |
| `latitude` / `longitude` | d | 0 |
| `temperature-unit` | s (`celsius`/`fahrenheit`) | `celsius` |
| `wind-unit` | s (`kmh`/`ms`/`mph`/`kn`) | `kmh` |
| `refresh-interval` | u (minutes, `15`/`30`/`60`) | 30 |
| `compare-enabled` | b | true |
| `compare-metric` | s (`apparent`/`actual`) | `apparent` |
| `compare-threshold` | d (°C, 1–10) | 2.0 |
| `aqi-dot-threshold` | u (European AQI, 20–100) | 60 |
| `panel-dot-rain` / `panel-dot-aqi` | b | true |
| `panel-moon-icon` | b | true |
| `prefs-page` | s (`''`/`about`) | `''` |

Use `<choices>` in the schema for string keys and `<range>` for number keys.
No location means `location-name` is `''`.
`prefs-page` is a hand-over, not a user setting: the popup cup (§2.3) sets `about` before it opens Preferences; Preferences show that page and reset the key to `''`. Reason: GNOME 46 passes no page option to `fillPreferencesWindow()` (owner approved the key 2026-12-13). No UI row.
The extension listens to `changed` on settings and rebuilds only the affected part.

---

## 6. Visual tokens

The popup inherits GNOME Shell styling; only these are custom (put them in `stylesheet.css` as classes):

| Use | Colour |
|---|---|
| 7-day range bars / accent | `#78AEED` |
| Next hours: today's line | `#FFBE6F`, area 14 % opacity |
| Next hours: day-before line, fog band | `#9A9AA2` (line dashed, band translucent) |
| Meteogram: dew point, wind / gusts | `#57E389` / `#B8B8BE` (gusts dashed) |
| Meteogram: day tint / night band | `#99C1F1` alpha 0.1 / black alpha 0.25 |
| Meteogram: areas under wind / pressure | `#57E389` alpha 0.22 / foreground alpha 0.12 |
| Meteogram: midnight lines, chance and pressure lines | foreground colour (alpha 0.35 dotted / 0.85 / 1) |
| Meteogram: cloud layer cells | foreground colour, alpha 0.85 × cover / 100 |
| Next hours: rain / snow / freezing rain bars | `#62A0EA` / `#FFFFFF` / `#C061CB` |
| Rain dot | `#62A0EA` |
| Snow dot | `#FFFFFF` |
| Air dot / warning | `#FF7800` |
| Mascot (prefs only): fill / outline / pupils | `#EEF3FA` dark style, `#FFFFFF` light style / `#8C9EB8` / `#21263A` |
| Mascot: hearts / blush / sand line | `#ED5C80` / `#FA8C9E` alpha 0.55 / `#736652` dark, `#C7B38C` light |
| AQI Good / Fair / Moderate / Poor / Very poor / Extremely poor | `#2EC27E` / `#A6D94C` / `#F6D32D` / `#FF7800` / `#E01B24` / `#9141AC` |

European AQI bands (Open-Meteo): 0–20 Good, 20–40 Fair, 40–60 Moderate, 60–80 Poor, 80–100 Very poor, 100+ Extremely poor.
Card radius 14 px, row height ~38 px, popup width ~420 px.
Text always accompanies colour (level names next to dots). Check contrast on both light and dark shell styles.

---

## 7. Notifications
Postponed after v1. See §11.

---

## 8. Popup views implementation note
The popup is one `PopupMenu` with a single content container (a `PopupBaseMenuItem` with `activate: false`). Main / Air quality / Day detail / Meteogram / First run are separate view classes swapped inside it (back button returns to main). Closing the menu resets to the main view.

---

## 9. Milestones

1. **Core**, in 6 reviewable steps:
   1. Skeleton: `metadata.json`, schema, `extension.js` with a `PanelMenu.Button` (icon + "--"), clean `enable()`/`disable()`.
   2. API: `lib/api.js`, `lib/weatherCodes.js`, `lib/units.js`; one forecast request with a `Gio.Cancellable` (`cancel()` in `disable()`); the panel label shows the temperature. Reason: a request that runs during `disable()` must not touch destroyed widgets, so step 2 passes §10 alone.
   3. Refresh: refresh timer, data states (§3.6 without cache), popup header.
   4. Current conditions in the popup; prefs General page with name, latitude and longitude rows, units, refresh interval.
   5. Next hours row (no ghost bars yet).
   6. 7 days rows with range bars.
2. **Comparison & air**: yesterday line and ghost bars, air quality card and view, panel dots.
3. **Detail & moon**: day detail with tiles, moon card and panel moon icon, prefs Panel page.
4. **Polish**: first run with geocoding search, cache, translations (gettext), donation handles, screenshots, EGO submission.

---

## 10. Acceptance checks (every milestone)
- Enable/disable 20 times in a row: no errors in `journalctl -f -o cat /usr/bin/gnome-shell`.
- Lock and unlock the screen, log out and back in: no errors, no leftover timers or widgets. This check needs the real session, not the nested one.
- No network requests while disabled.
- Works offline (shows stale data) and recovers when the network returns.
- Every setting change applies without restarting the shell.
- Prefs window looks right in both light and dark style.

---

## 11. Postponed after v1

The scope review on 2026-11-29 removed these from v1. Reason: smaller code that the owner can explain line by line. Each item keeps its review notes for later.

- **Auto-location (Geoclue)**: "Use my location" button and `auto-location` key. Note: `Geoclue-2.0.typelib` is installed on the target system.
- **Notifications** (rain soon, poor air, full moon): needs a de-duplication state that survives shell restarts. Note: the GNOME 46 `MessageTray` API uses options objects (`new MessageTray.Source({...})`); test on 46. For the full-moon date, use API `daily=moon_phase` (fraction, 0.5 = full) instead of local math.
- **Day detail charts**: three tabs (temperature, rain, wind) with `St.DrawingArea` + Cairo, pressure sparkline, sun arc. Note: GNOME 46 removed the `Clutter.cairo_*` helpers; use `cr.setSourceRGBA()`. Colours: temperature line `#FFBE6F` (area 14 % opacity), wind line `#57E389`, gusts dashed `#B8B8BE`.
- **Pollen**: in Europe off-season values are `0.0`; outside Europe they are `null`. Hide on all-`null`; "Off season" when all < 1 grain/m³. No standard thresholds exist; MeteoSwiss classes are one option.
- **US AQI**: needs its own bands, names and colours (Good, Moderate, Unhealthy for Sensitive Groups, Unhealthy, Very Unhealthy, Hazardous).
- **Popup customization**: section order and visibility, quick-fact chip choice. Note: the Next hours chart shows 24 hours without scroll since 2026-12-12, so no hours setting is needed.
- **Panel position** setting (left / center / right).

# Skylet: Weather, Air Quality & Moon

A GNOME Shell extension that shows the weather in your top bar. The popup shows the forecast, a comparison with yesterday, air quality and the moon phase.

Data comes from [Open-Meteo](https://open-meteo.com/). You do not need an account or an API key.

<p align="center"><img src="docs/screenshot.png" alt="Skylet popup: current weather, next hours chart, 7 days, air quality and moon" width="458"></p>

## Features

- **Top bar**: weather icon and temperature. A blue dot shows rain now or within 15 minutes, a white dot shows snow, and an orange dot shows poor air quality. On a clear night, the icon shows the moon phase.
- **Current conditions**: temperature, feels-like, wind, UV index, pressure trend and a rain hint ("Rain likely 18:00–20:00").
- **Comparison with yesterday**: for example, "3° warmer than yesterday · calmer wind".
- **Next 24 hours**: a temperature chart with precipitation bars. Click it to open a 45-hour meteogram.
- **7 days**: daily low and high on a shared scale. Click a day to see wind, pressure, humidity, UV index, visibility and sun times.
- **Air quality**: European AQI with level names, the next 12 hours and the main pollutants (PM2.5, PM10, NO₂, O₃).
- **Moon**: phase, illumination, moonrise and moonset.

## Requirements

- GNOME Shell 46

## Installation

### From extensions.gnome.org

Search for "Skylet" on [extensions.gnome.org](https://extensions.gnome.org/) and switch it on.

### From source

```sh
git clone https://github.com/nexusframe/skylet.git
cd skylet
gnome-extensions pack --force --podir=po --extra-source=lib --extra-source=ui --extra-source=prefs --extra-source=icons --extra-source=COPYING
gnome-extensions install --force skylet@nexusframe.github.io.shell-extension.zip
```

Log out and log in again (on X11 you can also press Alt+F2, type `r` and press Enter). Then enable the extension:

```sh
gnome-extensions enable skylet@nexusframe.github.io
```

## First run

Open the popup and search for your city. You can change the location, units, refresh interval and panel dots in the preferences.

## Privacy

- The extension sends your location coordinates only to Open-Meteo, to get the forecast and air quality data.
- The city search sends the text you type to the Open-Meteo geocoding service.
- The extension keeps the last forecast in `~/.cache/skylet/` so that it can show data when you are offline.
- The extension has no telemetry and no accounts.

## Translations

Skylet is available in English and Polish. The translation files are in `po/`. To add a language, copy `po/skylet@nexusframe.github.io.pot` to `po/<language>.po`, translate it and open a pull request.

## Report a problem

Open an issue at [github.com/nexusframe/skylet/issues](https://github.com/nexusframe/skylet/issues). Write your GNOME Shell version and attach the output of:

```sh
journalctl -o cat /usr/bin/gnome-shell | grep -i skylet
```

## Support

Skylet is free and stays free. If you like it, you can buy the cloud a coffee:

- [Ko-fi](https://ko-fi.com/skyletapp)
- [Buy Me a Coffee](https://buymeacoffee.com/skylet)

## Data sources

- Weather and air quality data: [Open-Meteo](https://open-meteo.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Air quality forecast: [Copernicus Atmosphere Monitoring Service (CAMS)](https://atmosphere.copernicus.eu/), via Open-Meteo.

## License

GPL-2.0-or-later. See [COPYING](COPYING).

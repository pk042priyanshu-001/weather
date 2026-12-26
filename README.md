# Pritiyar Weather

Live weather for any city, over an animated sky that matches the real conditions and time of day there. Pick a city by searching, by location or on the map, then drag or play the next three days. Built with React and Vite, using data from [WeatherAPI.com](https://www.weatherapi.com/).

## Run it locally

1. Copy `.env.example` to `.env` and add your WeatherAPI.com key.
2. Run `npm install`, then `npm run dev`.
3. Run `npm test` before you push. Netlify runs it too, and will not deploy if it fails.

## Host it on Netlify

1. Import this repository in Netlify. The build settings come from `netlify.toml`.
2. Add an environment variable named `WEATHERAPI_KEY` with your key.
3. Deploy.

The key is only used by the serverless function in `netlify/functions`, so it never reaches the browser. Dragging the `dist` folder into Netlify will not work, because that leaves the function out.

## Where things are

- `src`: the page. `src/lib/shader.js` draws the sky and `src/components/WeatherMap.jsx` the map.
- `server`: talks to WeatherAPI.com. Used by both the local server and the Netlify function.
- `tests`: checks for the server and the forecast text.

## Languages

English text in the code is the key, and `src/lib/hindi.js` holds its Hindi. When you add text, wrap it in `t("...")` and add the Hindi there; `npm test` fails if one is missing. Place names are in `src/lib/names-hi.js` (Natural Earth and Unicode CLDR), which loads only when someone uses Hindi.

## Sharing

`src/lib/card.js` draws the share picture in the browser. `netlify/edge-functions/preview.js` gives shared city links their own title and text in chat apps. The site address on both comes from wherever the site is hosted, so nothing needs changing if the domain changes.

## Weather stories

Stories and photos come from [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/), which needs no key. `server/news.js` keeps only the weather ones. Local shows stories about the selected city's country and state, Global shows the newest from anywhere. NASA must stay credited as the source, and the site must not suggest that NASA endorses it.

## Map borders

The map shows India's borders as India claims them, including all of Jammu and Kashmir, Ladakh and Arunachal Pradesh. The base map is drawn from files in `public/map`:

- `countries.json`: [Natural Earth](https://www.naturalearthdata.com/) 1:10m countries, India point-of-view edition (`ne_10m_admin_0_countries_ind`), simplified. Public domain.
- `india-states.json`: state lines from [DataMeet](https://github.com/datameet/maps), simplified. CC BY 4.0.
- `cities.json`: Natural Earth populated places. Public domain.

`server/india-borders.js` uses the same borders to label places, because WeatherAPI labels some of these areas as Pakistan or China.

Do not swap in OpenStreetMap or similar tiles without checking their borders. These files are not certified by the Survey of India.

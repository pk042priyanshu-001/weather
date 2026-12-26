# Pritiyar Weather

Live weather for any city, over an animated sky that matches the real conditions and time of day there. Built with React and Vite, using data from [WeatherAPI.com](https://www.weatherapi.com/).

## Run it locally

1. Copy `.env.example` to `.env` and add your WeatherAPI.com key.
2. Run `npm install`, then `npm run dev`.

## Host it on Netlify

1. Import this repository in Netlify. The build settings come from `netlify.toml`.
2. Add an environment variable named `WEATHERAPI_KEY` with your key.
3. Deploy.

The key is only used by the serverless function in `netlify/functions`, so it never reaches the browser. Dragging the `dist` folder into Netlify will not work, because that leaves the function out.

## Map borders

The map shows India's borders as India claims them, including all of Jammu and Kashmir, Ladakh and Arunachal Pradesh. The base map is drawn from files in `public/map`:

- `countries.json`: [Natural Earth](https://www.naturalearthdata.com/) 1:10m countries, India point-of-view edition (`ne_10m_admin_0_countries_ind`), simplified. Public domain.
- `india-states.json`: state lines from [DataMeet](https://github.com/datameet/maps), simplified. CC BY 4.0.
- `cities.json`: Natural Earth populated places. Public domain.

Do not swap in OpenStreetMap or similar tiles without checking their borders. These files are not certified by the Survey of India.

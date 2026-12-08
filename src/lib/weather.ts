import { request, readJson, ApiError } from '#lib/api.js';

// the weather for Zwolle, from Open-Meteo (https://open-meteo.com/en/docs). it needs no api key and allows calls straight from the browser, so there is no edge function for it. free for non-commercial use, and the data is CC BY 4.0, which is why the widget links to Open-Meteo.
const FORECAST_URL =
	'https://api.open-meteo.com/v1/forecast?latitude=52.5125&longitude=6.0944' +
	'&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m' +
	'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
	'&timezone=Europe%2FAmsterdam&forecast_days=5';

// the weather right now: temperature and "feels like" in °C, wind in km/h, and the weather code (see describe below).
type Now = { temperature: number; feelsLike: number; wind: number; code: number };
// one day of the forecast: the date ("2026-12-08"), weather code, highest and lowest °C, and the chance of rain in %.
type Day = { date: string; code: number; max: number; min: number; rain: number };
export type Weather = { now: Now; days: Day[] };
// the parts of Open-Meteo's answer we read: the current values, and one list per daily field.
type Forecast = {
	current: {
		temperature_2m: number;
		apparent_temperature: number;
		wind_speed_10m: number;
		weather_code: number;
	};
	daily: {
		time: string[];
		weather_code: number[];
		temperature_2m_max: number[];
		temperature_2m_min: number[];
		precipitation_probability_max: number[];
	};
};

// ask Open-Meteo for the weather and reshape it into the Weather type above. throws an ApiError when something goes wrong.
export async function fetchWeather(): Promise<Weather> {
	const res = await request(FORECAST_URL, undefined, 'the weather service');
	const json = await readJson<Forecast>(res, 'the weather service');
	try {
		const c = json.current;
		const d = json.daily;
		return {
			now: {
				temperature: c.temperature_2m,
				feelsLike: c.apparent_temperature,
				wind: c.wind_speed_10m,
				code: c.weather_code
			},
			// the daily data comes as separate lists (one for dates, one for codes, ...), so we put the nth entry of each together
			days: (d.time as string[]).map((date, i) => ({
				date,
				code: d.weather_code[i],
				max: d.temperature_2m_max[i],
				min: d.temperature_2m_min[i],
				rain: d.precipitation_probability_max[i]
			}))
		};
	} catch {
		// the answer came but the fields are not there, so it is not the weather we asked for
		throw new ApiError('The weather service sent an unexpected answer', res.status);
	}
}

// turn a WMO weather code (the numbers Open-Meteo uses) into an icon and a short description.
export function describe(code: number): { icon: string; label: string } {
	if (code === 0) return { icon: '☀️', label: 'Clear sky' };
	if (code === 1) return { icon: '🌤️', label: 'Mostly clear' };
	if (code === 2) return { icon: '⛅', label: 'Partly cloudy' };
	if (code === 3) return { icon: '☁️', label: 'Overcast' };
	if (code === 45 || code === 48) return { icon: '🌫️', label: 'Fog' };
	if (code >= 51 && code <= 55) return { icon: '🌦️', label: 'Drizzle' };
	if (code === 56 || code === 57) return { icon: '🌧️', label: 'Freezing drizzle' };
	if (code >= 61 && code <= 65) return { icon: '🌧️', label: 'Rain' };
	if (code === 66 || code === 67) return { icon: '🌧️', label: 'Freezing rain' };
	if (code >= 71 && code <= 77) return { icon: '❄️', label: 'Snow' };
	if (code >= 80 && code <= 82) return { icon: '🌦️', label: 'Rain showers' };
	if (code === 85 || code === 86) return { icon: '🌨️', label: 'Snow showers' };
	if (code >= 95) return { icon: '⛈️', label: 'Thunderstorm' };
	return { icon: '❔', label: 'Unknown' };
}

// the short day name for a date like "2026-12-08", for example "Tue". the date is read as noon UTC so no time zone can move it to another day.
export function dayName(date: string): string {
	return new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {
		weekday: 'short',
		timeZone: 'UTC'
	});
}

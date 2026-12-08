// when a service counts as "peak" (busy, so slower or dearer). each rule says which days and hours, in which time zone, count as peak. anything else is off-peak.
export type PeakRule = {
	name: string;
	// the IANA time zone the hours below are written in, e.g. "UTC" or "America/Los_Angeles"
	timeZone: string;
	// the name of that zone shown on the widget, e.g. "UTC" or "Pacific time"
	zoneLabel: string;
	// peak hours as [start, end) pairs in 24h, e.g. [1, 4] means 01:00 up to (not including) 04:00
	windows: [number, number][];
	// weekdays only, so Saturday and Sunday are always off-peak
	weekdaysOnly: boolean;
	// where the times came from (shown on the widget)
	source: string;
};

export const CLAUDE: PeakRule = {
	name: 'Claude',
	timeZone: 'America/Los_Angeles',
	zoneLabel: 'Pacific time',
	windows: [[5, 11]],
	weekdaysOnly: true,
	source: 'Third-party reports of Anthropic\'s March 2026 change'
};

export const DEEPSEEK: PeakRule = {
	name: 'DeepSeek',
	timeZone: 'UTC',
	zoneLabel: 'UTC',
	windows: [
		[1, 4],
		[6, 10]
	],
	weekdaysOnly: true,
	source: 'api-docs.deepseek.com pricing page'
};

export type PeakStatus = { peak: boolean; localTime: string; weekday: string };

// is this rule in peak right now? reads the day and hour in the rule's own time zone, so daylight saving and the local clock are handled by the browser.
export function peakStatus(rule: PeakRule, now: Date): PeakStatus {
	const parts = new Intl.DateTimeFormat('en-GB', {
		timeZone: rule.timeZone,
		weekday: 'short',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false
	}).formatToParts(now);
	const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
	const weekday = get('weekday');
	const hour = Number(get('hour')) % 24;
	const isWeekday = !['Sat', 'Sun'].includes(weekday);
	const inWindow = rule.windows.some(([start, end]) => hour >= start && hour < end);
	const peak = inWindow && (!rule.weekdaysOnly || isWeekday);
	return { peak, localTime: `${get('hour')}:${get('minute')}`, weekday };
}

// when the status next changes (peak to off-peak, or back). all the windows start and end on whole hours, so we only need to check each full hour from now on, for up to a week.
export function nextChange(rule: PeakRule, now: Date): { at: Date; peak: boolean } | null {
	const current = peakStatus(rule, now).peak;
	const nextHour = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000 + 3_600_000);
	for (let i = 0; i < 24 * 7; i++) {
		const at = new Date(nextHour.getTime() + i * 3_600_000);
		const peak = peakStatus(rule, at).peak;
		if (peak !== current) return { at, peak };
	}
	return null;
}

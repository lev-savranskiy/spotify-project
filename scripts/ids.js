// Fetches MusicBrainz IDs, genres and countries once. Needs `npm run dev` running.
// Meant to be left alone, even overnight. Safe to stop and run again.
const base = process.env.DEV_URL ?? 'http://127.0.0.1:5173';
const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));

async function post(query) {
	const url = `${base}/api/dev/ids${query}`;
	const response = await fetch(url, { method: 'POST', headers: { Origin: new URL(url).origin } });
	if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
	return response.json();
}

try {
	console.log('Wikidata found', (await post('?source=wikidata')).found, 'IDs');
} catch (cause) {
	// only a shortcut: MusicBrainz can find these too
	console.log('Wikidata skipped:', cause.message.slice(0, 80));
}

let failures = 0;
for (;;) {
	let answer;
	try {
		answer = await post('');
	} catch (cause) {
		answer = { busy: true, reason: cause.message.slice(0, 80) };
	}
	if (answer.busy) {
		failures++;
		// about eight hours of refusals before giving up
		if (failures > 480) throw new Error('Gave up. Run this again later.');
		console.log('Busy, trying again', answer.reason ?? '');
		await wait(Math.min(failures * 5, 60));
		continue;
	}
	failures = 0;
	console.log(new Date().toLocaleTimeString(), answer.remaining, 'bands left');
	if (!answer.remaining) break;
	await wait(2);
}
console.log('Done. Every band has been looked up.');

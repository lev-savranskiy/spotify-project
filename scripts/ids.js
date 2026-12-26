// Looks up MusicBrainz IDs once. Needs `npm run dev` running. Safe to stop and run again.
const base = process.env.DEV_URL ?? 'http://127.0.0.1:5173';

async function post(query) {
	const url = `${base}/api/dev/ids${query}`;
	const response = await fetch(url, { method: 'POST', headers: { Origin: new URL(url).origin } });
	if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
	return response.json();
}

console.log('Wikidata:', await post('?source=wikidata'));

// bands MusicBrainz was too busy for are skipped now and picked up by the next run
let skip = 0;
let quiet = 0;
for (;;) {
	const { remaining, answered } = await post(`?skip=${skip}`);
	console.log(`${remaining} bands left (${answered} answered)`);
	quiet = answered ? 0 : quiet + 1;
	if (quiet === 5) {
		console.log('MusicBrainz is not answering. Run this again later.');
		break;
	}
	skip += 20 - answered;
	if (skip >= remaining) break;
	if (!answered) await new Promise((done) => setTimeout(done, 30_000));
}

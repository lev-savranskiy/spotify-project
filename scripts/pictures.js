// Fills in band pictures once. Needs `npm run dev` running. Safe to stop and run again.
const url = 'http://127.0.0.1:5173/api/dev/pictures';

for (;;) {
	const response = await fetch(url, {
		method: 'POST',
		headers: { Origin: new URL(url).origin }
	});
	if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);

	const { remaining, retryAfter } = await response.json();
	console.log(`${remaining} bands left`);
	if (!remaining) break;
	if (retryAfter > 600) {
		console.log(
			`Spotify asks to wait ${Math.ceil(retryAfter / 60)} minutes. Run this again later.`
		);
		break;
	}
	if (retryAfter) await new Promise((done) => setTimeout(done, retryAfter * 1000));
}

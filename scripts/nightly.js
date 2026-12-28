// One night's work: fills both columns for the next 250 bands, within the free AI allowance,
// then looks for pictures of the artists in them.
// Starts its own server and stops it afterwards. Nothing is uploaded.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BANDS_A_NIGHT = Number(process.env.BANDS ?? 250);
/** Waits of 1 to 5 minutes: a quarter of an hour in all. */
const PAUSES = 5;
/** About an hour of picture lookups, paced for Apple's limit. */
const ARTISTS_A_NIGHT = Number(process.env.ARTISTS ?? 1000);
const PORT = 5199;
const base = `http://127.0.0.1:${PORT}`;
const root = fileURLToPath(new URL('..', import.meta.url));
const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const log = (...words) => console.log(new Date().toLocaleString('sv-SE'), ...words);

async function post(path) {
	const url = `${base}${path}`;
	const response = await fetch(url, {
		method: 'POST',
		headers: { Origin: base },
		signal: AbortSignal.timeout(15 * 60 * 1000)
	});
	if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 200)}`);
	return response.json();
}

async function running() {
	return fetch(base, { method: 'HEAD', signal: AbortSignal.timeout(60_000) }).then(
		() => true,
		() => false
	);
}

/** MusicBrainz IDs and genres first: many bands to a request, and nothing to pay. */
async function facts() {
	let failures = 0;
	while (failures < 10) {
		const answer = await post('/api/dev/ids').catch(() => ({ busy: true }));
		if (answer.busy) {
			await wait(++failures * 10);
			continue;
		}
		failures = 0;
		if (!answer.remaining) return;
		await wait(2);
	}
	log('MusicBrainz stays busy, going on without the rest of its facts');
}

async function columns() {
	let total = 0;
	let pauses = 0;
	while (total < BANDS_A_NIGHT) {
		// an interrupted request counts as a failure, to be tried again after a pause
		const answer = await post(`/api/dev/batch?count=${Math.min(2, BANDS_A_NIGHT - total)}`).catch(
			(cause) => {
				log('Interrupted:', cause.message.slice(0, 80));
				return { finished: 0, remaining: -1, stopped: 'failing' };
			}
		);
		total += answer.finished;
		log(`${total} tonight, ${answer.remaining} still to do`);
		if (answer.stopped === 'allowance') return log('Stopped: the AI allowance is used up');
		if (answer.stopped) {
			// often the network for a moment, such as just after the Mac wakes
			if (++pauses > PAUSES) return log('Stopped: it keeps failing, see the errors above');
			log(`Failing, pausing before try ${pauses} of ${PAUSES}`);
			await wait(pauses * 60);
			continue;
		}
		pauses = 0;
		if (!answer.remaining) return log('All bands are done. Upload them and remove the schedule.');
		if (!answer.finished) return log('Stopped: nothing could be finished');
	}
}

async function pictures() {
	let total = 0;
	let errors = 0;
	let spotify = 'on';
	while (total < ARTISTS_A_NIGHT) {
		let answer;
		try {
			answer = await post(`/api/dev/artwork?spotify=${spotify}`);
			errors = 0;
		} catch (cause) {
			// such as the Mac going to sleep in the middle of a request
			if (++errors > PAUSES) throw cause;
			log('Pictures interrupted, trying again:', cause.message.slice(0, 80));
			await wait(errors * 60);
			continue;
		}
		total += answer.looked;
		log(`pictures: ${total} artists tonight, ${answer.remaining} still to do`);
		// one refusal is enough: asking on would only keep Spotify refusing the live site
		if (answer.spotifyRefused) spotify = 'off';
		if (answer.appleRefused) return log('Stopped pictures: Apple refuses, more tomorrow');
		if (!answer.looked) return;
	}
}

if (await running()) throw new Error(`Something is already running on port ${PORT}`);
const server = spawn(
	process.execPath,
	['node_modules/vite/bin/vite.js', 'dev', '--port', String(PORT), '--bypass-lock'],
	{
		cwd: root,
		stdio: ['ignore', 'ignore', 'inherit'],
		// pictures need no AI, so no connection to Cloudflare either
		env: process.env.PICTURES_ONLY ? { ...process.env, REMOTE_AI: 'false' } : process.env
	}
);
try {
	log('Starting');
	let tries = 0;
	while (!(await running())) {
		if (server.exitCode !== null || ++tries > 60) throw new Error('The server did not start');
		await wait(2);
	}
	// PICTURES_ONLY=1 skips the columns, to catch up on pictures without spending AI allowance
	if (!process.env.PICTURES_ONLY) {
		await facts();
		await columns();
	}
	await pictures();
} finally {
	server.kill();
}

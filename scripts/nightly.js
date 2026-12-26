// One night's work: fills both columns for the next 250 bands, within the free AI allowance.
// Starts its own server and stops it afterwards. Nothing is uploaded.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BANDS_A_NIGHT = Number(process.env.BANDS ?? 250);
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
	while (total < BANDS_A_NIGHT) {
		const answer = await post(`/api/dev/batch?count=${Math.min(5, BANDS_A_NIGHT - total)}`);
		total += answer.finished;
		log(`${total} tonight, ${answer.remaining} still to do`);
		if (answer.stopped === 'allowance') return log('Stopped: the AI allowance is used up');
		if (answer.stopped) return log('Stopped: it keeps failing, see the errors above');
		if (!answer.remaining) return log('All bands are done. Upload them and remove the schedule.');
		if (!answer.finished) return log('Stopped: nothing could be finished');
	}
}

if (await running()) throw new Error(`Something is already running on port ${PORT}`);
const server = spawn(
	process.execPath,
	['node_modules/vite/bin/vite.js', 'dev', '--port', String(PORT), '--bypass-lock'],
	{ cwd: root, stdio: ['ignore', 'ignore', 'inherit'] }
);
try {
	log('Starting');
	let tries = 0;
	while (!(await running())) {
		if (server.exitCode !== null || ++tries > 60) throw new Error('The server did not start');
		await wait(2);
	}
	await facts();
	await columns();
} finally {
	server.kill();
}

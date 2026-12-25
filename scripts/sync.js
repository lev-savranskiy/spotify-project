// Reads the library from Spotify again. Needs `npm run dev` running and a local log in.
const url = 'http://127.0.0.1:5173/api/dev/sync';

const response = await fetch(url, { method: 'POST', headers: { Origin: new URL(url).origin } });
if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
console.log(await response.json());

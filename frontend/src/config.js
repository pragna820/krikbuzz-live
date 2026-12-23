// Where the backend lives. Empty on your computer (Vite forwards the requests);
// online, set VITE_API_URL to the backend address, e.g. https://name.onrender.com
export const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const WS = API ? API.replace(/^http/, 'ws') : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;

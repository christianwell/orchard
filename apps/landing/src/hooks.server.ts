import type { Handle, RequestEvent } from '@sveltejs/kit';

const RELAY = '/relay';
const API_HOST = 'us.i.posthog.com';
const ASSET_HOST = 'us-assets.i.posthog.com';
const REMOTE_CONFIG = /^\/array\/[^/]+\/config(\.js)?$/;
const BLOCKLISTED_ENDPOINT = /"\/i\/v0\/e\/"/g;
const DROPPED_REQUEST_HEADERS = [
	'host',
	'cookie',
	'connection',
	'accept-encoding',
	'content-length'
];
const DROPPED_RESPONSE_HEADERS = [
	'content-encoding',
	'content-length',
	'transfer-encoding',
	'connection',
	'set-cookie'
];

async function relay(event: RequestEvent): Promise<Response> {
	const path = event.url.pathname.slice(RELAY.length) || '/';
	const host = path.startsWith('/static/') || path.startsWith('/array/') ? ASSET_HOST : API_HOST;
	const target = `https://${host}${path}${event.url.search}`;

	const headers = new Headers(event.request.headers);
	for (const name of DROPPED_REQUEST_HEADERS) headers.delete(name);
	if (!headers.has('x-forwarded-for')) {
		try {
			headers.set('x-forwarded-for', event.getClientAddress());
		} catch {}
	}

	const method = event.request.method;
	const hasBody = method !== 'GET' && method !== 'HEAD';
	const upstream = await fetch(target, {
		method,
		headers,
		body: hasBody ? event.request.body : undefined,
		duplex: hasBody ? 'half' : undefined,
		redirect: 'manual'
	} as RequestInit);

	const responseHeaders = new Headers(upstream.headers);
	for (const name of DROPPED_RESPONSE_HEADERS) responseHeaders.delete(name);

	if (upstream.ok && REMOTE_CONFIG.test(path)) {
		const body = (await upstream.text()).replace(BLOCKLISTED_ENDPOINT, '"/e/"');
		return new Response(body, { status: upstream.status, headers: responseHeaders });
	}
	return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const handle: Handle = async ({ event, resolve }) => {
	const { pathname } = event.url;
	if (pathname === RELAY || pathname.startsWith(`${RELAY}/`)) {
		try {
			return await relay(event);
		} catch {
			return new Response(null, { status: 502 });
		}
	}
	return resolve(event);
};

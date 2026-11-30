import { browser, dev } from '$app/environment';

const KEY = 'phc_zgzBmeEE9qoCtYrpcRWQ8AnUPwh4x3ePjeVFqWZNkGvY';

let started = false;

function whenIdle(run: () => void, timeout: number) {
	if ('requestIdleCallback' in window) {
		window.requestIdleCallback(run, { timeout });
		return;
	}
	setTimeout(run, Math.min(timeout, 1500));
}

export function startAnalytics() {
	if (!browser || dev || started) return;
	started = true;
	whenIdle(() => {
		import('posthog-js')
			.then(({ default: posthog }) => {
				posthog.init(KEY, {
					api_host: '/relay',
					ui_host: 'https://us.posthog.com',
					defaults: '2025-05-24',
					capture_pageview: 'history_change',
					person_profiles: 'identified_only',
					disable_capture_url_hashes: true,
					disable_session_recording: true,
					disable_surveys: true,
					advanced_disable_feature_flags: true
				});
			})
			.catch(() => {});
	}, 2000);
}

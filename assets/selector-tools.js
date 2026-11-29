/**
 * Wrapper diagnostics in Load More Anything settings.
 */
(function (window, document) {
	'use strict';

	const params = window.alda_params;
	if (!params) {
		return;
	}
	const strings = params.selectorStrings;
	const testState = new WeakMap();
	const previews = new Map();
	const picks = new Map();
	const cardSelector = '.ald-wrapper-card';

	function message(pattern, ...values) {
		let index = 0;
		return pattern.replace(/%(?:(\d+)\$)?[ds]/g, (placeholder, position) => values[position ? Number(position) - 1 : index++]);
	}

	function sameOrigin(value, base = window.location.href) {
		try {
			const url = new URL(value, base);
			if (url.origin === window.location.origin && !url.username && !url.password && /^https?:$/.test(url.protocol)) {
				return url;
			}
		} catch (error) {
			// The input may be an incomplete URL.
		}
		return null;
	}

	function pageUrl(bar) {
		const choice = bar.querySelector('[data-ald-test-page]').value;
		const value = choice === 'custom' ? bar.querySelector('[data-ald-test-url]').value.trim() : choice;
		return value && sameOrigin(value, params.home);
	}

	function readConfig(card) {
		const read = (key, root = card) => {
			const field = root.querySelector('[name$="[' + key + ']"]');
			return field ? field.value.trim() : '';
		};
		if (card.classList.contains('tf_gen_sel_field')) {
			return {
				mode: 'general',
				container: read('btn_selector'),
				items: read('load_selector'),
				visible: Number(read('visible_items') || 3),
				batch: Math.max(1, Number(read('load_items') || 3))
			};
		}
		const targets = Array.from(card.querySelectorAll('tr.data_implement_selectors_row:not([hidden])')).map(row => ({
			selector: read('data_selector', row),
			mode: read('implement_type', row)
		})).filter(row => row.selector);
		const custom = read('event_type') === 'custom_button';
		const items = targets.find(row => row.mode !== 'replace_data') || targets[0];
		return {
			mode: 'ajax',
			container: custom ? read('custom_button_append') : (items && items.selector) || '',
			items: (items && items.selector) || '',
			next: read(custom ? 'button_trigger_selector' : 'click_selector'),
			targets
		};
	}

	function match(doc, selector) {
		try {
			return selector ? Array.from(doc.querySelectorAll(selector)) : [];
		} catch (error) {
			throw new Error(message(strings.invalidSelector, selector));
		}
	}

	async function fetchPage(url) {
		const controller = new AbortController();
		const timeout = window.setTimeout(() => controller.abort(), 15000);
		try {
			const response = await window.fetch(url, { mode: 'same-origin', credentials: 'same-origin', signal: controller.signal });
			if (!response.ok || !sameOrigin(response.url) || !/html/i.test(response.headers.get('Content-Type') || '')) {
				throw new Error(message(strings.fetchFailed, response.status));
			}
			return {
				doc: new DOMParser().parseFromString(await response.text(), 'text/html'),
				url: response.url
			};
		} catch (error) {
			if (error.name === 'AbortError' || error.name === 'TypeError') {
				throw new Error(strings.networkError);
			}
			throw error;
		} finally {
			window.clearTimeout(timeout);
		}
	}

	function showResult(bar, lines) {
		const result = bar.querySelector('[data-ald-test-result]');
		result.replaceChildren(...lines.map(line => {
			const row = document.createElement('div');
			row.textContent = line;
			return row;
		}));
		result.hidden = false;
	}

	async function runTest(bar, button) {
		const url = pageUrl(bar);
		const nextButton = bar.querySelector('[data-ald-test-next]');
		if (nextButton) {
			nextButton.hidden = true;
		}
		testState.delete(bar);
		if (!url) {
			showResult(bar, [strings.invalidUrl]);
			return;
		}
		const config = readConfig(bar.closest(cardSelector));
		button.disabled = true;
		showResult(bar, [strings.testing]);
		try {
			const { doc, url: fetchedUrl } = await fetchPage(url);
			if (config.mode === 'general') {
				const containers = match(doc, config.container);
				const items = match(doc, config.items);
				const shown = Math.min(items.length, Math.max(0, config.visible));
				showResult(bar, [
					message(strings.containers, containers.length),
					message(strings.items, items.length),
					message(strings.batches, shown, Math.ceil((items.length - shown) / config.batch), config.batch),
					...(!containers.length || !items.length ? [strings.noMatches] : [])
				]);
				return;
			}

			const links = match(doc, config.next).map(el => el.closest('a[href]')).filter(Boolean);
			const nextLink = links.find(link => link.matches('[rel="next"], .next, .wp-block-query-pagination-next')) || links[links.length - 1];
			const next = nextLink && sameOrigin(nextLink.getAttribute('href'), fetchedUrl);
			let gridMaster = false;
			const targets = config.targets.map(row => {
				const nodes = match(doc, row.selector);
				gridMaster = gridMaster || nodes.some(node => node.closest('.gm-v2-grid, .am_ajax_post_grid_wrap') || node.querySelector('.gm-v2-grid, .am_ajax_post_grid_wrap'));
				const content = row.mode === 'insert_after_elements' ? nodes : nodes.flatMap(node => Array.from(node.children));
				return { row, nodes, previous: new Set(content.map(node => node.outerHTML)) };
			});
			showResult(bar, [
				message(strings.links, links.length),
				next ? message(strings.nextUrl, next.href) : strings.noNext,
				...targets.map(target => message(strings.targetCount, target.row.selector, target.nodes.length)),
				...(!links.length || !targets.length || targets.some(target => !target.nodes.length) ? [strings.noMatches] : []),
				...(gridMaster ? [strings.gridWarning] : [])
			]);
			if (next && nextButton) {
				testState.set(bar, { url: next.href, targets });
				nextButton.hidden = false;
			}
		} catch (error) {
			showResult(bar, [error.message]);
		} finally {
			button.disabled = false;
		}
	}

	async function runNext(bar, button) {
		const state = testState.get(bar);
		if (!state) {
			return;
		}
		button.disabled = true;
		showResult(bar, [strings.testing]);
		try {
			const { doc } = await fetchPage(state.url);
			const lines = state.targets.map(({ row, previous }) => {
				const nodes = match(doc, row.selector);
				const items = row.mode === 'insert_after_elements' ? nodes : nodes.flatMap(node => Array.from(node.children));
				const newItems = items.filter(node => !previous.has(node.outerHTML));
				return message(strings.newItems, row.selector, newItems.length);
			});
			showResult(bar, lines.length ? lines : [strings.noMatches]);
		} catch (error) {
			showResult(bar, [error.message]);
		} finally {
			button.disabled = false;
		}
	}

	function openPreview(bar) {
		const url = pageUrl(bar);
		if (!url || !params.previewNonce) {
			showResult(bar, [strings.invalidUrl]);
			return;
		}
		url.searchParams.set('ald_preview', '1');
		url.searchParams.set('_wpnonce', params.previewNonce);
		const child = window.open(url, '_blank');
		if (child) {
			previews.set(child, readConfig(bar.closest(cardSelector)));
			window.setTimeout(() => previews.delete(child), 60000);
		}
	}

	function openPicker(bar, button) {
		const url = pageUrl(bar);
		if (!url) {
			showResult(bar, [strings.invalidUrl]);
			return;
		}
		const card = bar.closest(cardSelector);
		const channel = Array.from(window.crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
		const { aldPick: mode, pickerNonce: nonce } = button.dataset;
		const key = card.dataset.wrapperKey;
		Object.entries({ ald_picker: '1', mode, wrapper_key: key, ald_channel: channel, _wpnonce: nonce })
			.forEach(([name, value]) => url.searchParams.set(name, value));
		const popup = window.open(url, '_blank');
		if (popup) {
			picks.set(channel, { card, mode, key, popup });
			window.setTimeout(() => picks.delete(channel), 30 * 60000);
		}
	}

	function receivePicker(data, source) {
		if (!data || data.type !== 'ald-picker-result') {
			return;
		}
		const active = picks.get(data.channel);
		if (!active || !active.card.isConnected || active.key !== data.key || active.mode !== data.mode || (source && source !== active.popup)) {
			return;
		}
		if (!data.selectors || typeof data.selectors !== 'object') {
			return;
		}
		active.card.dispatchEvent(new CustomEvent('ald-picker-apply', { detail: data.selectors, bubbles: true }));
		picks.delete(data.channel);
	}

	window.addEventListener('storage', event => {
		if (!event.key?.startsWith('ald-picker-result:') || !event.newValue || !picks.has(event.key.slice(18))) {
			return;
		}
		try {
			receivePicker(JSON.parse(event.newValue));
		} catch (error) {
			// Ignore malformed or obsolete data.
		}
	});

	window.addEventListener('message', event => {
		if (event.origin !== window.location.origin || !event.data) {
			return;
		}
		receivePicker(event.data, event.source);
		if (event.data.type !== 'ald-preview-ready' || !previews.has(event.source)) {
			return;
		}
		event.source.postMessage({ type: 'ald-preview-config', config: previews.get(event.source) }, event.origin);
		previews.delete(event.source);
	});

	document.addEventListener('click', event => {
		const button = event.target.closest('[data-ald-run-test], [data-ald-test-next], [data-ald-preview], [data-ald-pick]');
		if (!button) {
			return;
		}
		const bar = button.closest('.ald-selector-test');
		if (button.hasAttribute('data-ald-run-test')) {
			runTest(bar, button);
		} else if (button.hasAttribute('data-ald-test-next')) {
			runNext(bar, button);
		} else if (button.hasAttribute('data-ald-pick')) {
			openPicker(bar, button);
		} else {
			openPreview(bar);
		}
	});

	document.addEventListener('change', event => {
		if (event.target.matches('[data-ald-test-page]')) {
			event.target.closest('.ald-selector-test').querySelector('[data-ald-test-url]').hidden = event.target.value !== 'custom';
		} else if (event.target.matches('[data-ald-condition-mode]')) {
			event.target.closest('.ald-display-conditions').querySelectorAll('[data-ald-condition]').forEach(field => {
				field.hidden = field.dataset.aldCondition !== '' && field.dataset.aldCondition !== event.target.value;
			});
		}
	});
})(window, document);

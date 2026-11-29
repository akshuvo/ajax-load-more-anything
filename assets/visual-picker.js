/**
 * Administrator-only visual selector picker.
 */
(function (window, document) {
	'use strict';

	const config = window.aldPicker;
	if (!config || !document.body) {
		return;
	}

	const strings = config.strings;
	const scopeSelector = '.wp-block-query, .wp-block-woocommerce-product-collection, .site-main, main, [role="main"]';
	const paginationSelector = '.wp-block-query-pagination, .woocommerce-pagination, .navigation.pagination, .ast-pagination, nav, [role="navigation"], .nav-links, .pagination, .pager';
	const listsSelector = '.wc-block-product-template, .wp-block-post-template, ul.products, .elementor-loop-container, .et_pb_ajax_pagination_container, .ast-row, .posts-container';
	const unstable = /^(?:(?:post|page|product|comment|attachment|query|block)-\d+|(?:wp-container|wp-elements|elementor-element|is-layout|has|is-style|align|u)-|[a-f0-9]{7,}$)|\d{5,}|[^a-z\d_-]/i;
	const controller = new AbortController();
	const options = { capture: true, signal: controller.signal };

	function make(tag, text) {
		const node = document.createElement(tag);
		if (text) {
			node.textContent = text;
		}
		return node;
	}

	function find(selector, root = document) {
		try {
			return Array.from(root.querySelectorAll(selector));
		} catch (error) {
			return [];
		}
	}

	function sameSite(value, base = window.location.href) {
		if (!value || value.trim().startsWith('#')) {
			return null;
		}
		try {
			const url = new URL(value, base);
			return url.origin === window.location.origin && !url.username && !url.password && /^https?:$/.test(url.protocol) ? url : null;
		} catch (error) {
			return null;
		}
	}

	function stable(token) {
		return token && !unstable.test(token);
	}

	function part(node, allowed = '') {
		const tag = node.localName;
		const source = Array.from(node.classList).filter(stable);
		const cssClass = (allowed && source.includes(allowed) && allowed) || source[0];
		return tag + (cssClass ? '.' + CSS.escape(cssClass) : '');
	}

	function unique(node) {
		if (stable(node.id) && find('#' + CSS.escape(node.id)).length === 1) {
			return '#' + CSS.escape(node.id);
		}
		const marker = node.getAttribute('data-wp-router-region');
		if (marker && /^[\w-]+$/.test(marker)) {
			const selector = '[data-wp-router-region="' + marker + '"]';
			if (find(selector).length === 1) {
				return selector;
			}
		}

		let fragment = part(node);
		let current = node;
		while (find(fragment).length !== 1 && current.parentElement) {
			const parent = current.parentElement;
			const siblings = Array.from(parent.children).filter(el => el.localName === current.localName);
			if (siblings.length > 1 && siblings.filter(el => el.matches(part(current))).length > 1) {
				const suffix = ':nth-of-type(' + (siblings.indexOf(current) + 1) + ')';
				const child = part(current) + suffix;
				fragment = child + fragment.slice(part(current).length);
			}
			if (find(fragment).length === 1) {
				return fragment;
			}
			fragment = part(parent) + ' > ' + fragment;
			current = parent;
		}
		return fragment;
	}

	function repeated(target) {
		for (let node = target; node && node.parentElement && node !== document.body; node = node.parentElement) {
			const parent = node.parentElement;
			const children = Array.from(parent.children);
			const styled = part(node);
			const peers = children.filter(child => child.matches(styled));
			const semantic = /^(?:article|li|tr|figure|dd|dt)$/.test(node.localName);
			const classesAgree = styled !== node.localName && peers.length > 1;
			if (semantic || classesAgree) {
				const candidate = peers.length > 1 ? styled : node.localName;
				const items = children.filter(child => child.matches(candidate));
				if (items.length > 1) {
					return { node, parent, selector: candidate, items };
				}
			}
		}
		return null;
	}

	function general(target) {
		const match = repeated(target);
		if (!match) {
			return null;
		}
		const container = match.node.localName === 'tr' ? match.node.closest('table') : match.parent;
		const display = window.getComputedStyle(container).display;
		const placeAfter = /table|grid|flex/.test(display);
		const selectors = {
			btn_selector: unique(container),
			load_selector: unique(match.parent) + ' > ' + match.selector,
			button_placement: placeAfter ? 'after' : 'inside'
		};
		return { target: match.node, selectors, items: match.items };
	}

	function nearbyItems(nav, scope) {
		const standard = find(listsSelector, scope);
		if (standard.length) {
			const before = standard.filter(node => node.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING);
			return { node: before[before.length - 1] || standard[0], mode: 'insert_after' };
		}
		for (let position = nav; position && scope.contains(position); position = position.parentElement) {
			for (let sibling = position.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
				if (sibling.matches('article')) {
					return { node: sibling, mode: 'insert_after_elements' };
				}
				if (sibling.matches('ol, ul, .posts, .entries, .entry-list') || sibling.querySelector('article, li')) {
					return { node: sibling, mode: 'insert_after' };
				}
			}
		}
		return null;
	}

	function ajax(target) {
		const link = target.closest('a[href]');
		const next = link && sameSite(link.getAttribute('href'));
		if (!next) {
			return null;
		}
		const nav = link.closest(paginationSelector);
		if (!nav) {
			return null;
		}
		const scope = nav.closest(scopeSelector) || document.body;
		const items = nearbyItems(nav, scope);
		if (!items) {
			return null;
		}
		const navSelector = unique(nav);
		const preferred = ['wp-block-query-pagination-next', 'next', 'next-page'].find(name => link.classList.contains(name));
		const local = link.getAttribute('rel')?.split(/\s+/).includes('next')
			? 'a[rel~="next"]'
			: preferred ? 'a.' + CSS.escape(preferred) : part(link);
		const links = find(local, nav);
		const linkSelector = links.length === 1 ? navSelector + ' ' + local : unique(link);
		const itemSelector = items.mode === 'insert_after_elements' ? unique(items.node.parentElement) + ' > ' + part(items.node) : unique(items.node);
		const selectors = {
			click_selector: linkSelector,
			wrapper_to_hide: navSelector,
			items_selector: itemSelector,
			items_mode: items.mode
		};
		return {
			target: link,
			selectors,
			items: items.mode === 'insert_after_elements' ? find(itemSelector) : Array.from(items.node.children),
			next
		};
	}

	const host = make('div');
	host.id = 'ald-visual-picker';
	const shadow = host.attachShadow({ mode: 'open' });
	const style = make('style');
	style.textContent = `
		:host { all: initial; }
		aside { position: fixed; inset: 1rem 1rem auto auto; z-index: 2147483647; width: min(24rem, calc(100vw - 2rem)); max-height: calc(100vh - 2rem); overflow: auto; box-sizing: border-box; padding: 1rem; border-radius: 12px; border: 1px solid #7692bc; background: #182844; color: #f4f8ff; font: 14px/1.45 system-ui, sans-serif; box-shadow: 0 5px 24px #0d1a324d; }
		header, footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .5rem; }
		strong { font-size: 16px; }
		p { margin: .75rem 0; }
		button { border: 1px solid #7293c1; border-radius: 6px; padding: .35rem .6rem; font: inherit; color: inherit; background: #263c61; cursor: pointer; }
		button:hover, button:focus-visible { background: #365b8a; }
		button[disabled] { opacity: .55; cursor: wait; }
		[hidden] { display: none !important; }
		code { display: block; padding: .5rem; margin: .25rem 0; border-radius: 5px; background: #101d34; font: 12px/1.4 ui-monospace, monospace; overflow-wrap: anywhere; user-select: all; }
		#outline { position: fixed; pointer-events: none; z-index: 2147483646; border: 2px solid #518dfb; background: #548dff28; box-sizing: border-box; }
		#outline[data-selected] { border-color: #13bb7d; background: #13bb7d28; }
	`;
	const hud = make('aside');
	hud.setAttribute('aria-label', strings.title);
	const header = make('header');
	const close = make('button', '×');
	close.type = 'button';
	close.setAttribute('aria-label', strings.close);
	header.append(make('strong', strings.title), close);
	const prompt = make('p', strings[config.mode]);
	const status = make('p');
	status.setAttribute('role', 'status');
	const results = make('div');
	const footer = make('footer');
	const apply = make('button', strings.apply);
	const save = make('button', strings.save);
	const dryRun = make('button', strings.dryRun);
	[apply, save, dryRun].forEach(button => { button.type = 'button'; button.hidden = true; });
	footer.append(apply, save, dryRun);
	hud.append(header, prompt, status, results, footer);
	const outline = make('div');
	outline.id = 'outline';
	outline.hidden = true;
	shadow.append(style, outline, hud);
	document.body.append(host);

	let selected;
	let hovered;
	function draw() {
		const target = hovered || selected?.target;
		outline.hidden = !target;
		if (!target) {
			return;
		}
		const rect = target.getBoundingClientRect();
		outline.toggleAttribute('data-selected', target === selected?.target);
		Object.assign(outline.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
	}

	function closePicker() {
		controller.abort();
		host.remove();
	}
	close.addEventListener('click', closePicker);
	document.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			closePicker();
		}
	}, options);
	document.addEventListener('pointermove', event => {
		hovered = event.composedPath().includes(host) || !(event.target instanceof Element) ? null : event.target;
		draw();
	}, options);
	window.addEventListener('scroll', draw, { passive: true, signal: controller.signal });
	window.addEventListener('resize', draw, { passive: true, signal: controller.signal });
	document.addEventListener('click', event => {
		if (event.composedPath().includes(host) || !(event.target instanceof Element)) {
			return;
		}
		event.preventDefault();
		event.stopImmediatePropagation();
		selected = (config.mode === 'general' ? general : ajax)(event.target);
		hovered = null;
		apply.hidden = save.hidden = !selected;
		dryRun.hidden = !selected?.next || config.pro !== '1';
		status.textContent = selected ? strings.items.replace('%d', selected.items.length) : strings.noMatch;
		if (selected?.next) {
			status.textContent += ' · ' + strings.next.replace('%s', selected.next.pathname + selected.next.search);
		}
		results.replaceChildren(...(selected ? Object.entries(selected.selectors)
			.filter(([key]) => !['items_mode', 'button_placement'].includes(key))
			.map(([, value]) => make('code', value)) : []));
		draw();
	}, options);

	function send() {
		const data = { type: 'ald-picker-result', mode: config.mode, key: config.key, channel: config.channel, selectors: selected.selectors };
		let sent = false;
		if (config.channel && window.opener && !window.opener.closed) {
			window.opener.postMessage(data, window.location.origin);
			sent = true;
		}
		if (config.channel) {
			try {
				const key = 'ald-picker-result:' + config.channel;
				window.localStorage.setItem(key, JSON.stringify(data));
				window.localStorage.removeItem(key);
				sent = true;
			} catch (error) {
				// Clipboard selection and direct save remain available.
			}
		}
		return sent;
	}

	apply.addEventListener('click', () => {
		status.textContent = send() ? strings.applied : strings.copy;
	});
	save.addEventListener('click', async () => {
		save.disabled = true;
		try {
			const response = await window.fetch(config.restUrl, {
				method: 'POST',
				mode: 'same-origin',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': config.restNonce },
				body: JSON.stringify({ mode: config.mode, key: config.key, nonce: config.nonce, selectors: selected.selectors })
			});
			const result = await response.json();
			status.textContent = result.message || strings.error;
			if (response.ok) {
				send();
			}
		} catch (error) {
			status.textContent = strings.error;
		} finally {
			save.disabled = false;
		}
	});
	dryRun.addEventListener('click', async () => {
		const candidate = selected;
		dryRun.disabled = true;
		status.textContent = strings.loading;
		try {
			const response = await window.fetch(candidate.next, { mode: 'same-origin', credentials: 'same-origin' });
			if (!response.ok) {
				throw new Error('Next page request failed.');
			}
			const parsed = new DOMParser().parseFromString(await response.text(), 'text/html');
			const matched = find(candidate.selectors.items_selector, parsed);
			const items = candidate.selectors.items_mode === 'insert_after_elements' ? matched : matched.flatMap(node => Array.from(node.children));
			const existing = new Set(candidate.items.map(node => node.outerHTML));
			if (candidate === selected) {
				status.textContent = strings.nextMatches.replace('%d', items.filter(node => !existing.has(node.outerHTML)).length);
			}
		} catch (error) {
			if (candidate === selected) {
				status.textContent = strings.error;
			}
		} finally {
			dryRun.disabled = false;
		}
	});
})(window, document);

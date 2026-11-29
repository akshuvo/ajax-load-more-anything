/**
 * Load More Anything frontend runtime.
 */
(function (window, document) {
	'use strict';

	const params = window.ald_params;
	if (!params) {
		return;
	}

	const i18n = params.i18n || {};
	const loopSelector = '.wp-block-query, .wp-block-woocommerce-product-collection';
	const loaderHtml = '<div class="lds-ellipsis" aria-hidden="true"><div></div><div></div><div></div><div></div></div>';

	function query(selector, root = document) {
		if (!selector || !root) {
			return [];
		}
		try {
			return Array.from(root.querySelectorAll(selector));
		} catch (error) {
			return [];
		}
	}

	function element(tag, className, text) {
		const node = document.createElement(tag);
		node.className = className;
		if (text) {
			node.textContent = text;
		}
		return node;
	}

	function announce(message) {
		const live = document.querySelector('.ald-sr-live');
		if (live) {
			live.textContent = '';
			window.setTimeout(() => { live.textContent = message; }, 40);
		}
	}

	function emit(target, name, detail, legacy = detail) {
		const event = new CustomEvent(name, { detail, bubbles: true });
		const jquery = window.jQuery;
		const specials = jquery && jquery.event && jquery.event.special;

		if (!specials) {
			target.dispatchEvent(event);
			return;
		}

		// jQuery's native listener also sees dispatchEvent. Suppress that one
		// dispatch for jQuery handlers so they receive the positional args once.
		const previous = specials[name];
		specials[name] = Object.assign({}, previous, {
			handle(jqEvent, ...args) {
				if (jqEvent.originalEvent !== event) {
					const handler = (previous && previous.handle) || jqEvent.handleObj.handler;
					return handler.apply(this, [jqEvent, ...args]);
				}
			}
		});
		try {
			target.dispatchEvent(event);
		} finally {
			if (previous) {
				specials[name] = previous;
			} else {
				delete specials[name];
			}
		}
		jquery(target).trigger(name, legacy);
	}

	function warnMissing(wrapper, field, selector, matches) {
		if (params.diagnostics === '1' && selector && !matches.length) {
			window.console.warn('[Load More Anything] Wrapper "' + wrapper.key + '" matched 0 elements for ' + field + ':', selector);
		}
	}

	const designProperties = {
		background: '', text: '', hover_background: '', hover_text: '',
		radius: 'px', padding_x: 'px', padding_y: 'px', font_size: 'px', font_weight: 'number'
	};

	function applyDesign(button, holder, features) {
		if (features.designer !== 'yes') {
			return;
		}
		holder.classList.add('ald-designed-controls');
		holder.dataset.alignment = features.alignment;
		button.classList.add('ald-designed');
		Object.entries(designProperties).forEach(([field, unit]) => {
			const value = features[field];
			if (unit ? Number.isFinite(value) : /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(value)) {
				button.style.setProperty('--ald-' + field.replace(/_/g, '-'), value + (unit === 'px' ? unit : ''));
			}
		});
	}

	function createProgress(holder) {
		const status = element('div', 'ald-item-progress');
		const label = element('span', 'ald-progress-label');
		const bar = document.createElement('progress');
		status.append(label, bar);
		holder.prepend(status);
		return (shown, total) => {
			label.textContent = (total ? i18n.progressTotal : i18n.progressShown)
				.replace('{shown}', shown).replace('{total}', total || shown);
			bar.setAttribute('aria-label', label.textContent);
			if (total) {
				bar.max = total;
				bar.value = shown;
			} else {
				bar.removeAttribute('value');
			}
		};
	}

	function initGeneral(wrapper) {
		const containers = query(wrapper.btn_selector);
		const items = query(wrapper.load_selector);
		warnMissing(wrapper, 'btn_selector', wrapper.btn_selector, containers);
		warnMissing(wrapper, 'load_selector', wrapper.load_selector, items);
		if (!containers.length || !items.length) {
			return;
		}

		function reveal(batch) {
			batch.forEach(item => {
				if (wrapper.display_type && wrapper.display_type !== 'default') {
					item.style.display = wrapper.display_type;
				}
				item.classList.remove('ald-item-hidden');
			});
		}

		const features = wrapper.pro_features || {};
		const controls = containers.map(container => {
			const button = element('a', wrapper.button_class || 'btn loadMoreBtn');
			button.href = '#';
			button.setAttribute('role', 'button');
			button.dataset.glmButtonSelector = wrapper.btn_selector;
			if (!document.getElementById('loadMore')) {
				button.id = 'loadMore';
			}
			const label = element('span', 'loadMoreBtn-label');
			label.innerHTML = wrapper.button_label || 'Load More';
			button.append(label);
			const holder = element('div', 'ald-btn-wrap');
			const useHolder = wrapper.button_placement === 'after' || features.designer === 'yes' || features.progress === 'yes';
			let collapse;
			if (wrapper.show_less_enabled) {
				collapse = element('button', 'ald-show-less', wrapper.show_less_label || 'Show Less');
				collapse.type = 'button';
			}
			const progress = features.progress === 'yes' ? createProgress(holder) : null;
			if (useHolder) {
				holder.append(button, ...(collapse ? [collapse] : []));
				applyDesign(button, holder, features);
				if (collapse) {
					applyDesign(collapse, holder, features);
				}
				if (wrapper.button_placement === 'after') {
					container.after(holder);
				} else {
					container.append(holder);
				}
			} else {
				container.append(button, ...(collapse ? [collapse] : []));
			}
			return { button, collapse, progress, holder };
		});
		const hiddenItems = () => items.filter(item => item.classList.contains('ald-item-hidden'));
		const deferred = items.slice(wrapper.visible_items);
		const hideBatch = () => deferred.forEach(item => item.classList.add('ald-item-hidden'));
		function updateButtons() {
			const remaining = hiddenItems().length;
			controls.forEach(({ button, collapse, progress }) => {
				query('.ald-count', button).forEach(counter => { counter.textContent = remaining; });
				button.hidden = remaining === 0;
				button.style.display = remaining ? '' : 'none';
				if (collapse) {
					collapse.style.display = remaining < deferred.length ? '' : 'none';
				}
				if (progress) {
					progress(items.length - remaining, items.length);
				}
			});
		}

		hideBatch();
		reveal(items.slice(0, wrapper.visible_items));
		updateButtons();
		controls.forEach(({ button, collapse }) => {
			button.addEventListener('click', event => {
				event.preventDefault();
				const batch = hiddenItems().slice(0, wrapper.load_items || 3);
				reveal(batch);
				updateButtons();
				reinitEcosystem(batch, wrapper, button.parentElement);
				announce(i18n.loadedItems || 'Additional items loaded.');
				emit(document, 'ald_general_content_loaded', [batch, wrapper], [
					window.jQuery ? window.jQuery(batch) : batch, wrapper
				]);
				if (collapse && button.hidden) {
					collapse.focus();
				}
			});
			if (collapse) {
				collapse.addEventListener('click', () => {
					hideBatch();
					updateButtons();
					button.focus();
				});
			}
		});
		return () => {
			items.forEach(item => item.classList.remove('ald-item-hidden'));
			controls.forEach(({ button, collapse, holder }) => {
				holder.remove();
				button.remove();
				if (collapse) {
					collapse.remove();
				}
			});
		};
	}

	const initializedElements = new WeakSet();

	function subtree(nodes, selector) {
		return Array.from(new Set(nodes.flatMap(node => [
			...(node.matches(selector) ? [node] : []), ...query(selector, node)
		])));
	}

	function reinitEcosystem(nodes, wrapper, root) {
		if (!nodes.length) {
			return;
		}
		emit(document.body, 'post-load', []);
		const lazy = window.lazyLoadInstance;
		if (lazy && typeof lazy.update === 'function') {
			lazy.update();
		} else {
			subtree(nodes, 'img[data-src], source[data-srcset]').forEach(image => {
				if (image.dataset.src && !image.hasAttribute('data-ald-lazy')) {
					image.src = image.dataset.src;
					image.setAttribute('data-ald-lazy', '');
				}
				if (image.dataset.srcset) {
					image.srcset = image.dataset.srcset;
				}
			});
		}
		const handler = window.elementorFrontend && window.elementorFrontend.elementsHandler;
		subtree(nodes, '.elementor-invisible').forEach(node => node.classList.remove('elementor-invisible'));
		if (handler && typeof handler.runReadyTrigger === 'function') {
			subtree(nodes, '.elementor-element').forEach(node => {
				if (initializedElements.has(node)) {
					return;
				}
				try {
					handler.runReadyTrigger(window.jQuery ? window.jQuery(node) : node);
					initializedElements.add(node);
				} catch (error) {
					// Third-party widget initialization is optional.
				}
			});
		}
		document.dispatchEvent(new CustomEvent('ald_ecosystem_update', { detail: { nodes, wrapper, root } }));
	}

	function linkUrl(trigger, base = window.location.href) {
		const link = trigger && trigger.closest('a[href]');
		const href = link && link.getAttribute('href');
		if (!href || href.trim().startsWith('#')) {
			return null;
		}
		try {
			const url = new URL(href, base);
			return url.origin === window.location.origin && /^https?:$/.test(url.protocol) ? url.href : null;
		} catch (error) {
			return null;
		}
	}

	/**
	 * Copy the parsed nodes without running scripts included in the response.
	 */
	function copyContent(nodes, base) {
		const fragment = document.createDocumentFragment();
		nodes.forEach(node => fragment.append(document.importNode(node, true)));
		query('script', fragment).forEach(script => script.remove());
		query('a[href]', fragment).forEach(link => {
			const href = link.getAttribute('href');
			if (href && !/^(?:[\w+.-]+:|[/#])/.test(href)) {
				const resolved = linkUrl(link, base);
				if (resolved) {
					link.href = resolved;
				}
			}
		});
		return fragment;
	}

	function canApply({ row, targets, sources, clearMissing }) {
		if (row.implement_type === 'insert_after_elements') {
			return !!sources.length && targets.every(node => node.parentElement === targets[0].parentElement) &&
				sources.every(node => node.parentElement === sources[0].parentElement);
		}
		return targets.length === sources.length || (!sources.length && row.implement_type === 'replace_data' && clearMissing);
	}

	function applyHtmlToTarget({ row, targets, sources }, base) {
		const type = row.implement_type;
		const nodes = [];
		if (type === 'insert_after_elements') {
			const fragment = copyContent(sources, base);
			nodes.push(...fragment.children);
			targets[targets.length - 1].after(fragment);
			return nodes;
		}
		if (!sources.length) {
			targets.forEach(target => target.replaceChildren());
			return nodes;
		}
		targets.forEach((target, index) => {
			const fragment = copyContent(Array.from(sources[index].childNodes), base);
			nodes.push(...fragment.children);
			if (type === 'insert_before') {
				target.prepend(fragment);
			} else if (type === 'insert_after') {
				target.append(fragment);
			} else {
				target.replaceChildren(fragment);
			}
		});
		return nodes;
	}

	const loader = {
		requests: 0,
		timer: 0,
		start() {
			const bar = document.querySelector('.ald_loader_progress');
			if (!bar || ++this.requests > 1) {
				return;
			}
			window.clearTimeout(this.timer);
			bar.parentElement.classList.add('show');
			bar.style.transitionDuration = '0ms';
			bar.style.transform = 'translate3d(-100%, 0, 0)';
			window.requestAnimationFrame(() => {
				if (this.requests) {
					bar.style.transitionDuration = '2000ms';
					bar.style.transform = 'translate3d(-20%, 0, 0)';
				}
			});
		},
		finish() {
			const bar = document.querySelector('.ald_loader_progress');
			if (!bar || --this.requests > 0) {
				return;
			}
			bar.style.transitionDuration = '350ms';
			bar.style.transform = 'translate3d(0%, 0, 0)';
			this.timer = window.setTimeout(() => {
				bar.parentElement.classList.remove('show');
				bar.style.transitionDuration = '0ms';
				bar.style.transform = 'translate3d(-100%, 0, 0)';
			}, 350);
		}
	};

	class AjaxWrapper {
		constructor(wrapper, root) {
			this.wrapper = wrapper;
			this.root = root;
			this.loopRegion = root && root.getAttribute('data-wp-router-region');
			this.blockScope = root && root.getAttribute('data-ald-block');
			this.loopIndex = root ? query(loopSelector).indexOf(root) : -1;
			this.features = wrapper.pro_features || {};
			this.rows = wrapper.data_implement_selectors || [];
			this.id = wrapper.key + ':' + (this.blockScope || this.loopRegion || this.loopIndex);
			this.pages = [];
			this.autoPages = 0;
			this.buttons = [];
			this.pagination = [];
			this.listeners = new AbortController();
			this.media = window.matchMedia('(max-width: 767px)');
			this.media.addEventListener('change', () => this.syncControls(), { signal: this.listeners.signal });
			this.syncControls();

			if (!('IntersectionObserver' in window)) {
				window.addEventListener('scroll', () => {
					if (this.scrollFrame || this.paused) {
						return;
					}
					this.scrollFrame = window.requestAnimationFrame(() => {
						this.scrollFrame = null;
						const link = this.nextLink();
						const target = this.sentinel || link;
						if (target && this.autoScroll() && target.getBoundingClientRect().top <= window.innerHeight + this.offset()) {
							this.load(linkUrl(link), { auto: true });
						} else if (target && target.getBoundingClientRect().top <= window.innerHeight * 3) {
							this.prefetch();
						}
					});
				}, { passive: true, signal: this.listeners.signal });
			}
		}

		query(selector, doc = document, root = this.root) {
			return query(selector, doc).filter(node => root
				? root.contains(node) && node.closest(loopSelector) === root
				: !node.closest(loopSelector));
		}

		get mode() {
			return (this.media.matches ? this.features.mobile_mode : this.features.desktop_mode) || this.wrapper.event_type;
		}

		get selector() {
			return this.mode === 'custom_button' && this.wrapper.button_trigger_selector
				? this.wrapper.button_trigger_selector
				: this.wrapper.pagination_link_selector || this.wrapper.click_selector;
		}

		autoScroll() {
			return this.mode === 'scroll_to_load' ||
				(this.mode === 'hybrid_scroll' && this.autoPages < (this.features.hybrid_auto_pages || 2));
		}

		links() {
			return this.query(this.selector).filter(node => linkUrl(node));
		}

		nextLink() {
			const links = this.links();
			const next = links[links.length - 1];
			return next && !this.pages.includes(linkUrl(next)) ? next : null;
		}

		offset() {
			return Math.max(0, Number(this.wrapper.trigger_offset) || 0);
		}

		content() {
			const row = this.rows.find(entry => entry.implement_type !== 'replace_data') || this.rows[0];
			const targets = row ? this.query(row.data_selector) : [];
			if (!targets.length) {
				return { items: [], container: null, anchor: null };
			}
			const siblings = row.implement_type === 'insert_after_elements';
			const items = (siblings ? targets : Array.from(targets[0].children)).filter(node => !node.matches('.ald-promo, .ald-skeleton-grid, .ald-ajax-controls, .ald-ajax-btn'));
			const container = siblings ? targets[0].parentElement : targets[0];
			// WordPress classic layouts append after articles in the main element.
			// Insert the controls at the end of the matching articles in that case.
			const anchor = siblings ? targets[targets.length - 1] : container;
			return { items, container, anchor };
		}

		createControls(anchors) {
			const wrapper = this.wrapper;
			this.buttons = anchors.map(anchor => {
				const button = element('button', 'ald-ajax-btn button');
				button.type = 'button';
				button.dataset.almClickSelector = this.selector;
				button.innerHTML = loaderHtml;
				button.append(element('span', 'ald-btn-label', wrapper.button_label || 'Load More'));
				button.addEventListener('click', () => this.load(linkUrl(this.nextLink())));
				button.addEventListener('pointerenter', () => this.prefetch());
				button.addEventListener('focus', () => this.prefetch());
				const holder = this.features.designer === 'yes' || this.features.progress === 'yes'
					? element('div', 'ald-ajax-controls') : null;
				const progress = this.features.progress === 'yes' ? createProgress(holder) : null;
				if (holder) {
					holder.append(button);
					applyDesign(button, holder, this.features);
				}
				button.dataset.spinner = this.features.spinner || 'dots';
				const node = holder || button;
				return { anchor, button, holder, node, progress };
			});
		}

		syncControls() {
			const wrapper = this.wrapper;
			const next = this.nextLink();
			const { items, anchor } = this.content();
			const automatic = this.autoScroll();
			const buttonMode = this.mode === 'custom_button' || this.mode === 'hybrid_scroll';
			const visibleButton = buttonMode && !automatic;
			const appendTargets = this.query(wrapper.custom_button_append);
			const anchors = appendTargets.length ? appendTargets : [anchor].filter(Boolean);

			if (((buttonMode && next) || (anchor && this.features.progress === 'yes')) && !this.buttons.length) {
				warnMissing(wrapper, 'custom_button_append', wrapper.custom_button_append, appendTargets);
				this.createControls(anchors);
			}
			const total = next ? Math.max(this.features.total_items || 0, this.detectTotal()) : items.length;
			this.buttons.forEach(({ button, anchor: oldAnchor, holder, node, progress }, index) => {
				button.style.display = next && visibleButton ? '' : 'none';
				button.dataset.almClickSelector = this.selector;
				if (holder) {
					holder.style.display = progress || (next && visibleButton) ? '' : 'none';
				}
				if (progress) {
					progress(items.length, total >= items.length ? total : 0);
				}
				const currentAnchor = anchors[index] || oldAnchor;
				if (currentAnchor.isConnected && currentAnchor.nextElementSibling !== node) {
					currentAnchor.after(node);
				}
			});

			this.pagination.forEach(node => node.classList.remove('ald-sr-only'));
			this.pagination = [];
			if (next && anchor && (automatic || (visibleButton && this.buttons.length)) && wrapper.hide_selector_wrapper === 'yes') {
				this.pagination = this.query(wrapper.wrapper_to_hide);
				warnMissing(wrapper, 'wrapper_to_hide', wrapper.wrapper_to_hide, this.pagination);
				this.pagination.forEach(node => node.classList.add('ald-sr-only'));
			}
			this.observe(next && anchor ? next : null, automatic);
		}

		detectTotal() {
			const visible = this.query('[data-total-items], .woocommerce-result-count')[0];
			if (!visible) {
				return 0;
			}
			return Number(visible.dataset.totalItems) || Number((visible.textContent.match(/of\s+([\d,.]+)/i) || [])[1]?.replace(/[,.]/g, '')) || 0;
		}

		observe(link, automatic) {
			this.observer?.disconnect();
			this.prefetchObserver?.disconnect();
			this.sentinel?.remove();
			this.sentinel = null;
			if (!link || this.paused) {
				return;
			}
			const clipped = this.pagination.find(node => node.contains(link));
			if (clipped) {
				this.sentinel = element('span', 'ald-pagination-sentinel');
				this.sentinel.setAttribute('aria-hidden', 'true');
				clipped.after(this.sentinel);
			}
			const anchor = this.sentinel || link;
			if ('IntersectionObserver' in window && automatic) {
				this.observer = new IntersectionObserver(entries => {
					if (entries.some(entry => entry.isIntersecting)) {
						this.load(linkUrl(this.nextLink()), { auto: true });
					}
				}, { rootMargin: '0px 0px ' + this.offset() + 'px 0px', threshold: 0.01 });
				this.observer.observe(anchor);
			}
			if ('IntersectionObserver' in window && this.features.prefetch === 'yes') {
				this.prefetchObserver = new IntersectionObserver(entries => {
					if (entries.some(entry => entry.isIntersecting)) {
						this.prefetchObserver.disconnect();
						this.prefetch();
					}
				}, { rootMargin: window.innerHeight * 2 + 'px 0px', threshold: 0 });
				this.prefetchObserver.observe(anchor);
			}
		}

		canHandle(link) {
			return this.links().some(trigger => trigger.closest('a[href]') === link) && this.rows.some(row => this.query(row.data_selector).length);
		}

		eventArgs(url, restoring) {
			const { key, trigger_offset, pagination_link_selector, ...fields } = this.wrapper;
			return Object.assign({}, fields, {
				event_type: this.mode,
				click_selector: this.selector,
				data_implement_selectors: JSON.stringify(this.rows),
				target_url: url,
				wrapper_key: key,
				restoring
			});
		}

		async fetchPage(url, signal) {
			const response = await window.fetch(url, { credentials: 'same-origin', mode: 'same-origin', signal });
			return { response, data: await response.text() };
		}

		prefetch() {
			const url = linkUrl(this.nextLink());
			if (this.features.prefetch !== 'yes' || this.paused || !url || this.loading || this.cached?.url === url) {
				return;
			}
			this.cached?.controller.abort();
			const controller = new AbortController();
			const promise = this.fetchPage(url, controller.signal).then(result => result.response.ok ? result : null).catch(() => null);
			this.cached = { url, controller, promise };
		}

		sourceRoot(parsed) {
			const roots = query(loopSelector, parsed);
			if (this.blockScope) {
				return roots.find(loop => loop.getAttribute('data-ald-block') === this.blockScope);
			}
			if (this.loopRegion) {
				return roots.find(loop => loop.getAttribute('data-wp-router-region') === this.loopRegion);
			}
			return this.root && roots.length === query(loopSelector).length ? roots[this.loopIndex] : null;
		}

		async restore(base, wanted) {
			if (wanted.length === this.pages.length && this.pages.every((url, index) => url === wanted[index]) && this.seed === base) {
				return;
			}
			this.paused = true;
			this.observer?.disconnect();
			this.prefetchObserver?.disconnect();
			this.cached?.controller.abort();
			this.cached = null;
			try {
				const { response, data } = await this.fetchPage(base, this.listeners.signal);
				if (!response.ok) {
					return;
				}
				const parsed = new DOMParser().parseFromString(data, 'text/html');
				const root = this.sourceRoot(parsed);
				if (this.root && !root) {
					return;
				}
				const replacements = this.rows.map(row => ({ row, targets: this.query(row.data_selector), sources: this.query(row.data_selector, parsed, root || null) }));
				if (!replacements.some(({ targets, sources }) => targets.length && sources.length)) {
					return;
				}
				this.promos?.forEach(node => node.remove());
				this.promos = [];
				const restoredNodes = replacements.flatMap(update => {
					const { row, targets, sources } = update;
					if (!targets.length) {
						return [];
					}
					if (row.implement_type === 'insert_after_elements' && canApply(update)) {
						const fragment = copyContent(sources, response.url);
						const nodes = Array.from(fragment.children);
						targets[0].before(fragment);
						targets.forEach(target => target.remove());
						return nodes;
					}
					return canApply(update) ? applyHtmlToTarget({
						row: { implement_type: 'replace_data' }, targets, sources
					}, response.url) : [];
				});
				this.pages = [];
				this.autoPages = 0;
				this.seed = base;
				document.title = parsed.title || document.title;
				reinitEcosystem(restoredNodes, this.wrapper, this.root || this.content().container);
				for (const url of wanted) {
					if (!await this.load(url, { restoring: true, auto: this.autoScroll() })) {
						break;
					}
				}
			} finally {
				this.paused = false;
				this.syncControls();
			}
		}

		makeSkeleton() {
			const { items, container, anchor } = this.content();
			if (this.features.skeleton !== 'yes' || !anchor || !container || !items.length) {
				return null;
			}
			const styles = window.getComputedStyle(container);
			const columns = styles.display.includes('grid') ? styles.gridTemplateColumns.trim().split(/\s+/).length :
				styles.display.includes('flex') && items[0].offsetWidth > 0 ? Math.round(container.clientWidth / items[0].offsetWidth) : 1;
			const grid = element('div', 'ald-skeleton-grid');
			const count = Math.max(1, Math.min(12, columns || 1));
			grid.setAttribute('aria-hidden', 'true');
			grid.style.setProperty('--ald-skeleton-columns', count);
			if (styles.columnGap !== 'normal') {
				grid.style.setProperty('--ald-skeleton-gap', styles.columnGap);
			}
			grid.style.setProperty('--ald-skeleton-height', Math.max(64, Math.min(360, items[0].offsetHeight)) + 'px');
			for (let column = 0; column < count; column++) {
				grid.append(element('div', 'ald-skeleton-card'));
			}
			anchor.after(grid);
			return grid;
		}

		insertPromo() {
			const { anchor } = this.content();
			if (!anchor || !this.features.promo_html || this.pages.length % this.features.promo_every) {
				return;
			}
			const promo = element('div', 'ald-promo');
			promo.append(copyContent(Array.from(new DOMParser().parseFromString(this.features.promo_html, 'text/html').body.childNodes), window.location.href));
			const controls = this.buttons[0]?.node;
			(controls && controls.isConnected ? controls : anchor).after(promo);
			(this.promos ||= []).push(promo);
		}

		async load(url, { auto = false, restoring = false } = {}) {
			if (!url || this.loading || (this.paused && !restoring) || (this.mode !== 'selectors_click' && this.pages.includes(url))) {
				return false;
			}
			const args = this.eventArgs(url, restoring);
			let response;
			let data = '';
			let parsed;
			const request = new AbortController();
			this.request = request;
			this.loading = true;
			this.buttons.forEach(({ button }) => {
				button.classList.add('loading');
				button.disabled = true;
			});
			const skeleton = restoring ? null : this.makeSkeleton();
			const laser = !restoring && (this.features.designer !== 'yes' || this.features.spinner === 'top-progress');
			if (laser) {
				loader.start();
			}
			if (!restoring) {
				announce(i18n.loading || 'Loading more items…');
			}

			try {
				const hit = this.cached?.url === url && await this.cached.promise;
				this.cached?.controller.abort();
				this.cached = null;
				({ response, data } = hit || await this.fetchPage(url, request.signal));
				if (request.signal.aborted) {
					return false;
				}
				skeleton?.remove();
				if (!response.ok) {
					throw new Error(response.statusText);
				}
				parsed = new DOMParser().parseFromString(data, 'text/html');
				const sourceRoot = this.sourceRoot(parsed);
				if (this.root && !sourceRoot) {
					throw new Error('Could not match the pagination loop in the response.');
				}
				const links = this.links();
				const pagination = this.query(this.wrapper.wrapper_to_hide);
				const updates = this.rows.map(row => {
					const targets = this.query(row.data_selector);
					return {
						row,
						targets,
						sources: this.query(row.data_selector, parsed, sourceRoot || null),
						clearMissing: targets.every(target => pagination.includes(target) || links.some(link => target.contains(link)))
					};
				}).filter(update => update.targets.length && canApply(update));
				if (!updates.some(update => update.sources.length)) {
					throw new Error('The response did not contain matching content.');
				}

				emit(document, 'ald_ajax_content_ready', [data, args, parsed]);
				const newNodes = updates.flatMap(update => applyHtmlToTarget(update, response.url || url));
				this.pages.push(url);
				this.autoPages += auto ? 1 : 0;
				reinitEcosystem(newNodes, this.wrapper, this.root || this.content().container);
				this.syncControls();
				this.insertPromo();

				if (!restoring && args.scroll_to_top === 'yes' && updates.length) {
					const top = updates[0].targets[0].getBoundingClientRect().top + window.scrollY - 40;
					window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
				}
				if (!restoring) {
					announce(i18n.loadedItems || 'Additional items loaded.');
				}
				emit(document, 'ald_ajax_content_loaded', [data, args]);
				emit(document, 'ald_ajax_content_success', [args, parsed]);
				document.dispatchEvent(new CustomEvent('ald_ajax_wrapper_success', { detail: { instance: this, args, parsed } }));
				return true;
			} catch (error) {
				if (error.name !== 'AbortError') {
					const xhr = {
						status: response ? response.status : 0,
						statusText: response ? response.statusText : '',
						responseText: data,
						getResponseHeader: name => response ? response.headers.get(name) : null
					};
					this.pagination.forEach(node => node.classList.remove('ald-sr-only'));
					if (!restoring) {
						announce(i18n.loadError || 'Unable to load more items. Please try again.');
					}
					emit(document, 'ald_ajax_content_error', [xhr, 'error', args]);
					if (params.diagnostics === '1') {
						window.console.warn('[Load More Anything]', error);
					}
				}
				return false;
			} finally {
				skeleton?.remove();
				this.request = null;
				this.loading = false;
				this.buttons.forEach(({ button }) => {
					button.classList.remove('loading');
					button.disabled = false;
				});
				if (laser) {
					loader.finish();
				}
			}
		}

		destroy() {
			this.listeners.abort();
			this.request?.abort();
			this.cached?.controller.abort();
			this.observer?.disconnect();
			this.prefetchObserver?.disconnect();
			this.sentinel?.remove();
			this.pagination.forEach(node => node.classList.remove('ald-sr-only'));
			this.buttons.forEach(({ node }) => node.remove());
			this.promos?.forEach(node => node.remove());
		}
	}

	let ajax = [];
	let cleanupGeneral = [];
	function refresh(onlyFilters = false) {
		const rebuild = wrapper => !onlyFilters || wrapper.pro_features?.filters === 'yes';
		ajax.filter(instance => rebuild(instance.wrapper)).forEach(instance => instance.destroy());
		ajax = ajax.filter(instance => !rebuild(instance.wrapper));
		cleanupGeneral.filter(entry => rebuild(entry.wrapper)).forEach(entry => entry.destroy());
		cleanupGeneral = cleanupGeneral.filter(entry => !rebuild(entry.wrapper));
		if (!params.isElementorPreview) {
			cleanupGeneral.push(...(params.general || []).filter(rebuild)
				.map(wrapper => ({ wrapper, destroy: initGeneral(wrapper) })).filter(entry => entry.destroy));
		}
		ajax.push(...(params.ajax || []).filter(rebuild).flatMap(wrapper => {
			const links = Array.from(new Set([
				...query(wrapper.click_selector), ...query(wrapper.button_trigger_selector), ...query(wrapper.pagination_link_selector)
			]));
			warnMissing(wrapper, 'click_selector', wrapper.click_selector, links);
			(wrapper.data_implement_selectors || []).forEach(row => {
				warnMissing(wrapper, 'data_selector', row.data_selector, query(row.data_selector));
			});
			const roots = new Set(links.map(link => link.closest(loopSelector)));
			if (wrapper.block_scope) {
				query('[data-ald-block]').filter(root => root.dataset.aldBlock === wrapper.block_scope).forEach(root => roots.add(root));
			} else if (window.history.state?.aldMemory && !roots.size) {
				(wrapper.data_implement_selectors || []).forEach(row => query(row.data_selector).forEach(target => roots.add(target.closest(loopSelector))));
			}
			return Array.from(roots).filter(root => wrapper.block_scope || !root?.hasAttribute('data-ald-block'))
				.map(root => new AjaxWrapper(wrapper, root));
		}));
		document.dispatchEvent(new CustomEvent('ald_ajax_wrappers_ready', { detail: ajax }));
	}

	function init() {
		document.addEventListener('ald_refresh_wrappers', () => refresh(true));
		document.addEventListener('ald_filter_started', () => {
			ajax.forEach(instance => {
				if (instance.features.filters === 'yes') {
					instance.paused = true;
					instance.request?.abort();
					instance.cached?.controller.abort();
					instance.observer?.disconnect();
					instance.prefetchObserver?.disconnect();
				}
			});
		});
		refresh();
		document.addEventListener('click', event => {
			if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) {
				return;
			}
			const link = event.target.closest('a[href]');
			if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) {
				return;
			}
			const wrapper = ajax.find(candidate => candidate.canHandle(link));
			const url = linkUrl(link);
			if (wrapper && url) {
				event.preventDefault();
				if (link.closest(loopSelector)) {
					event.stopImmediatePropagation();
				}
				wrapper.load(url);
			}
		}, true);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init, { once: true });
	} else {
		init();
	}
})(window, document);

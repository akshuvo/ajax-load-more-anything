/**
 * Load More Anything — Admin UI Controller
 */
(function ($) {
	'use strict';

	var params = window.alda_params || {};
	var aldPro = params.ald_pro || '0';
	var i18n = params.i18n || {};
	var presets = params.presets || { general: {}, ajax: {} };
	var cssEditor = null;
	var jsEditor = null;
	var lastFocusedBeforeModal = null;
	var proContexts = params.proContexts || {};

	/**
	 * Display a frosted toast notification in the bottom-right corner.
	 *
	 * @param {string} message Toast message.
	 * @param {string} type    'success' | 'error' | 'info'
	 */
	function showToast(message, type) {
		var $stack = $('#ald-toast-stack');
		if (!$stack.length || !message) {
			return;
		}
		var $toast = $('<div>', {
			'class': 'ald-toast ald-toast--' + (type || 'info'),
			role: 'status'
		}).text(message);
		$stack.append($toast);
		window.setTimeout(function () {
			$toast.fadeOut(200, function () {
				$toast.remove();
			});
		}, 3500);
	}

	/**
	 * Update unsaved-changes pill in the sticky topbar.
	 *
	 * @param {boolean} dirty Whether there are unsaved edits.
	 */
	function setDirtyState(dirty) {
		var $state = $('#ald-save-state');
		if (!$state.length) {
			return;
		}
		if (dirty) {
			$state.removeClass('is-saved').addClass('is-dirty').text(i18n.unsavedChanges || 'Unsaved changes');
		} else {
			$state.removeClass('is-dirty').addClass('is-saved').text(i18n.allChangesSaved || 'All changes saved');
		}
	}

	/**
	 * Open Go Pro comparison modal with focus restoration.
	 *
	 * @param {string} selector Modal CSS selector.
	 * @param {string} surface  Upgrade context.
	 */
	function openModal(selector, surface) {
		var $modal = $(selector || '#ald_go-pro');
		if (!$modal.length) {
			return;
		}
		var context = proContexts[surface] || proContexts.general;
		if (context && $modal.is('#ald_go-pro')) {
			$modal.find('#ald-pro-modal-title').text(context.title);
			$modal.find('.ald-pro-modal-description').text(context.description);
			$modal.find('.ald-pro-modal-cta').attr('href', context.url);
		}
		lastFocusedBeforeModal = document.activeElement;
		$modal.prop('hidden', false);
		$modal.find('button.am-modal-close').first().trigger('focus');
	}

	/**
	 * Close Go Pro comparison modal and restore focus.
	 */
	function closeModal() {
		var $modal = $('#ald_go-pro');
		if (!$modal.length || $modal.prop('hidden')) {
			return;
		}
		$modal.prop('hidden', true);
		if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
			lastFocusedBeforeModal.focus();
		}
	}

	/**
	 * Activate a settings tab by hash selector (e.g. '#general').
	 *
	 * @param {string} targetHash Tab anchor hash.
	 * @param {boolean} pushHash  Whether to update URL hash.
	 */
	function activateTab(targetHash, pushHash) {
		if (!targetHash || targetHash.charAt(0) !== '#') {
			return;
		}
		var $link = $('.tf-tab-nav a').filter(function () {
			return $(this).attr('href') === targetHash;
		}).first();

		var $panel = $('.tf-tab-container').find(targetHash).first();
		if (!$link.length || !$panel.length) {
			return;
		}

		$('.tf-tab-nav li').removeClass('active').find('a').attr('aria-selected', 'false');
		$link.attr('aria-selected', 'true').parent().addClass('active');

		$('.tf-tab-container > .tf-tab-content').removeClass('active');
		$panel.addClass('active');

		if (pushHash && window.history && typeof window.history.replaceState === 'function') {
			window.history.replaceState(null, '', targetHash);
		}

		if (targetHash === '#functions') {
			window.setTimeout(function () {
				if (cssEditor && cssEditor.codemirror) {
					cssEditor.codemirror.refresh();
				}
				if (jsEditor && jsEditor.codemirror) {
					jsEditor.codemirror.refresh();
				}
			}, 40);
		}
	}

	/**
	 * Update wrapper counters, index pills, and empty-state placeholders.
	 */
	function syncWrapperCounters() {
		var $genCards = $('.tf_gen_sel_field');
		var $ajaxCards = $('.tf_ajax_sel_field');

		$genCards.each(function (idx) {
			$(this).find('.ald-wrapper-card__index').text('#' + (idx + 1));
		});
		$ajaxCards.each(function (idx) {
			$(this).find('.ald-wrapper-card__index').text('#' + (idx + 1));
		});

		$('[data-ald-count="general"], [data-ald-kpi="general"]').text($genCards.length);
		$('[data-ald-count="ajax"], [data-ald-kpi="ajax"]').text($ajaxCards.length);

		$('[data-empty-for="general"]').prop('hidden', $genCards.length > 0);
		$('[data-empty-for="ajax"]').prop('hidden', $ajaxCards.length > 0);
	}

	/**
	 * Toggle conditional fields scoped strictly inside a single Ajax wrapper card.
	 *
	 * @param {jQuery} $card The `.tf_ajax_sel_field` card element.
	 */
	function syncAjaxCardVisibility($card) {
		if (!$card || !$card.length) {
			return;
		}
		var eventType = $card.find('.ajax_loadmore-event_type').val() || 'selectors_click';
		var hideWrapper = $card.find('.ajax_loadmore-hide_selector_wrapper').val() === 'yes';
		var modes = [eventType, $card.find('[name$="[desktop_mode]"]').val(), $card.find('[name$="[mobile_mode]"]').val()];
		var hasScroll = modes.includes('scroll_to_load') || modes.includes('hybrid_scroll');
		var hasButton = modes.includes('custom_button') || modes.includes('hybrid_scroll');
		var labels = {
			scroll_to_load: i18n.scrollEvent || 'Infinite Scroll',
			custom_button: i18n.buttonEvent || 'Load More Button',
			hybrid_scroll: i18n.hybridEvent || 'Hybrid Scroll'
		};
		$card.find('.ald-event-pill').text(labels[eventType] || i18n.clickEvent || 'Selector Click');

		var show = function (id, visible) {
			$card.find('[data-id="' + id + '"]').prop('hidden', !visible);
		};
		show('click_selector', eventType !== 'custom_button' || hasScroll || modes.includes('selectors_click'));
		show('trigger_offset', hasScroll);
		show('custom_button_append', hasButton);
		show('button_trigger_selector', modes.includes('custom_button'));
		show('button_label_row', hasButton);
		show('no_more_text_row', hasButton);
		show('hide_selector_wrapper', hasScroll || hasButton);
		show('wrapper_to_hide', (hasScroll || hasButton) && hideWrapper);
	}

	/**
	 * Generate a short random key for nested Data Implement Selector rows.
	 *
	 * @returns {string}
	 */
	function makeRowKey() {
		var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
		var out = 'r';
		for (var i = 0; i < 5; i++) {
			out += chars.charAt(Math.floor(Math.random() * chars.length));
		}
		return out;
	}

	/**
	 * Append a new Data Implement Selector row inside a card's table.
	 *
	 * @param {jQuery} $tbody Table tbody element.
	 * @param {Object} values Optional initial values { data_selector, implement_type }.
	 */
	function appendDisRow($tbody, values) {
		var $template = $tbody.find('.disr_empty-row').first();
		if (!$template.length) {
			return;
		}
		var rowKey = makeRowKey();
		var $row = $template.clone();
		$row.removeClass('disr_empty-row').prop('hidden', false);
		$row.find('input, select').each(function () {
			var $el = $(this);
			var name = ($el.attr('name') || '').replace(/__ROW__/g, rowKey);
			$el.attr('name', name).prop('disabled', false);
		});
		if (values) {
			if (values.data_selector) {
				$row.find('input').val(values.data_selector);
			}
			if (values.implement_type) {
				$row.find('select').val(values.implement_type);
			}
		}
		$row.insertBefore($template);
	}

	/**
	 * Request a new wrapper card via AJAX and optionally populate it with a preset.
	 *
	 * @param {string}   group    'general' | 'ajax'
	 * @param {Function} callback Optional callback receiving the newly appended $card.
	 */
	function addWrapper(group, callback) {
		var isGeneral = group === 'general';
		var $btn = isGeneral ? $('.tf_add-general-wrapper') : $('.tf_add-ajax-wrapper');
		var currentCount = isGeneral ? $('.tf_gen_sel_field').length : $('.tf_ajax_sel_field').length;
		var limit = (params.freeLimits || {})[group] || (isGeneral ? 6 : 1);
		var upgradeSurface = isGeneral ? 'limit_general' : 'limit_ajax';

		if ($btn.prop('disabled')) {
			return;
		}

		if (aldPro === '0' && currentCount >= limit) {
			openModal('#ald_go-pro', upgradeSurface);
			return;
		}

		$.ajax({
			url: params.ajaxurl || window.ajaxurl,
			type: 'POST',
			dataType: 'json',
			data: {
				action: isGeneral ? 'ald_add_general_loadmore' : 'ald_add_ajax_loadmore',
				thiskey: currentCount,
				nonce: $btn.attr('data-nonce')
			},
			beforeSend: function () {
				$btn.prop('disabled', true);
			},
			success: function (res) {
				$btn.prop('disabled', false);
				if (!res || !res.success) {
					showToast((res && res.data && res.data.message) || i18n.addError, 'error');
					return;
				}
				if (res.data && res.data.limit_reached) {
					openModal('#ald_go-pro', upgradeSurface);
					return;
				}
				var $container = isGeneral ? $('.tf_gen_sel_fields') : $('.tf_ajax_sel_fields');
				var $card = $(res.data.html);
				$container.append($card);
				if (!isGeneral) {
					syncAjaxCardVisibility($card);
				}
				syncWrapperCounters();
				setDirtyState(true);
				if (typeof callback === 'function') {
					callback($card);
				}
			},
			error: function () {
				$btn.prop('disabled', false);
				showToast(i18n.addError || 'Could not add wrapper.', 'error');
			}
		});
	}

	/**
	 * Apply a one-click General or Ajax preset into a freshly created wrapper card.
	 *
	 * @param {string} group     'general' | 'ajax'
	 * @param {string} presetKey Preset identifier.
	 */
	function applyPreset(group, presetKey) {
		var preset = presets[group] && presets[group][presetKey];
		if (!preset) {
			return;
		}

		addWrapper(group, function ($card) {
			activateTab(group === 'general' ? '#general' : '#ajax-based', true);
			$card.find('.ald_ajax_wrap_title').trigger('focus');
			if (group === 'general') {
				$card.find('input[name$="[wrapper_title]"]').val(preset.wrapper_title || '');
				$card.find('input[name$="[btn_selector]"]').val(preset.btn_selector || '');
				$card.find('input[name$="[load_selector]"]').val(preset.load_selector || '').trigger('input');
				$card.find('input[name$="[visible_items]"]').val(preset.visible_items || '6');
				$card.find('input[name$="[load_items]"]').val(preset.load_items || '3');
				$card.find('input[name$="[button_label]"]').val(preset.button_label || '');
				$card.find('select[name$="[display_type]"]').val(preset.display_type || 'default');
				$card.find('select[name$="[button_placement]"]').val(preset.button_placement || 'inside');
			} else {
				$card.find('input[name$="[wrapper_title]"]').val(preset.wrapper_title || '');
				$card.find('select[name$="[event_type]"]').val(preset.event_type || 'selectors_click');
				$card.find('input[name$="[click_selector]"]').val(preset.click_selector || '');
				$card.find('select[name$="[hide_selector_wrapper]"]').val(preset.hide_selector_wrapper || 'no');
				$card.find('input[name$="[wrapper_to_hide]"]').val(preset.wrapper_to_hide || '');

				var $tbody = $card.find('.ald-dis-table tbody');
				$tbody.find('.data_implement_selectors_row:not(.disr_empty-row)').remove();
				if (Array.isArray(preset.data_implement_selectors) && preset.data_implement_selectors.length) {
					preset.data_implement_selectors.forEach(function (row) {
						appendDisRow($tbody, row);
					});
				} else {
					appendDisRow($tbody);
				}
				syncAjaxCardVisibility($card);
			}

			showToast(i18n.presetApplied || 'Preset applied. Remember to save changes.', 'success');
		});
	}

	/**
	 * Initialize WordPress CodeMirror editors when available.
	 */
	function initCodeEditors() {
		if (!window.wp || !window.wp.codeEditor) {
			return;
		}
		var $cssField = $('#ald_options_custom_css');
		if ($cssField.length && window.cmcss_settings && window.cmcss_settings.codeEditor) {
			cssEditor = window.wp.codeEditor.initialize($cssField, window.cmcss_settings.codeEditor);
			if (cssEditor && cssEditor.codemirror) {
				cssEditor.codemirror.on('change', function () {
					setDirtyState(true);
				});
			}
		}

		var $jsField = $('#ald_options_custom_js');
		if ($jsField.length && !$jsField.prop('disabled') && window.cmjs_settings && window.cmjs_settings.codeEditor) {
			jsEditor = window.wp.codeEditor.initialize($jsField, window.cmjs_settings.codeEditor);
			if (jsEditor && jsEditor.codemirror) {
				jsEditor.codemirror.on('change', function () {
					setDirtyState(true);
				});
			}
		}
	}

	function syncWrapperEnabled($card, enabled) {
		$card.find('.ald-wrapper-enabled').val(enabled ? 'yes' : 'no');
		$card.find('.ald-wrapper-enable').attr('aria-pressed', enabled ? 'true' : 'false')
			.text(enabled ? i18n.enabled : i18n.disabled);
	}

	function duplicateWrapper($source) {
		var group = $source.hasClass('tf_gen_sel_field') ? 'general' : 'ajax';

		addWrapper(group, function ($card) {
			$source.find(':input[name]').not('.data_implement_selectors_row :input').each(function () {
				var field = this.name.replace(/^ald_options\[[^\]]+\]\[[^\]]+\]/, '');
				$card.find(':input[name$="' + field + '"]').val($(this).val());
			});
			var condition = $card.find('[data-ald-condition-mode]').get(0);
			if (condition) {
				condition.dispatchEvent(new Event('change', { bubbles: true }));
			}
			syncWrapperEnabled($card, $source.find('.ald-wrapper-enabled').val() !== 'no');

			if (group === 'ajax') {
				var $tbody = $card.find('.ald-dis-table tbody');
				$tbody.find('.data_implement_selectors_row:not(.disr_empty-row)').remove();
				$source.find('.data_implement_selectors_row:not(.disr_empty-row)').each(function () {
					appendDisRow($tbody, {
						data_selector: $(this).find('input').val(),
						implement_type: $(this).find('select').val()
					});
				});
				syncAjaxCardVisibility($card);
			} else {
				$card.find('input[name$="[load_selector]"]').trigger('input');
			}

			$card.find('.ald_ajax_wrap_title').trigger('focus');
		});
	}

	$(function () {
		// Backward-compatible custom event for Pro/legacy triggers.
		$(document).on('am_modal_show', function (e, modalSelector) {
			openModal(modalSelector);
		});

		$(document).on('click', '.am-modal-close', function (e) {
			e.preventDefault();
			closeModal();
		});

		$(document).on('keydown', function (e) {
			if (e.key === 'Escape') {
				closeModal();
			}
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
				e.preventDefault();
				$('#ald_option_form').trigger('submit');
			}
		});

		// Tab navigation & keyboard support.
		$(document).on('click', '.tf-tab-nav a', function (e) {
			e.preventDefault();
			activateTab($(this).attr('href'), true);
		});

		$(document).on('click', '.ald-jump-tab', function () {
			activateTab($(this).attr('data-target'), true);
		});

		$(document).on('keydown', '.tf-tab-nav a', function (e) {
			var $links = $('.tf-tab-nav a');
			var idx = $links.index(this);
			if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
				e.preventDefault();
				$links.eq((idx + 1) % $links.length).trigger('focus').trigger('click');
			} else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
				e.preventDefault();
				$links.eq((idx - 1 + $links.length) % $links.length).trigger('focus').trigger('click');
			}
		});

		// Activate tab from initial hash and support in-page hash changes (e.g. clicking Pro license notice link).
		if (window.location.hash) {
			activateTab(window.location.hash, false);
		}
		$(window).on('hashchange', function () {
			if (window.location.hash) {
				activateTab(window.location.hash, false);
			}
		});

		// Wrapper Add / Preset / Delete / Accordion.
		$(document).on('click', '.tf_add-general-wrapper', function () {
			addWrapper('general');
		});

		$(document).on('click', '.tf_add-ajax-wrapper', function () {
			addWrapper('ajax');
		});

		$(document).on('click', '.ald-preset-btn', function () {
			applyPreset($(this).attr('data-preset-group'), $(this).attr('data-preset-key'));
		});

		$(document).on('click', '.ald-wrapper-enable', function () {
			syncWrapperEnabled($(this).closest('.ald-wrapper-card'), $(this).attr('aria-pressed') === 'false');
			setDirtyState(true);
		});

		$(document).on('click', '.ald-wrapper-duplicate', function () {
			duplicateWrapper($(this).closest('.ald-wrapper-card'));
		});

		$(document).on('click', '.ald-dismiss-review', function () {
			var $button = $(this).prop('disabled', true);
			$.post(params.ajaxurl, {
				action: 'ald_dismiss_review',
				nonce: $button.attr('data-nonce')
			}).done(function (res) {
				if (res && res.success) {
					$button.closest('.ald-review-card').remove();
				} else {
					showToast(i18n.dismissError, 'error');
				}
			}).fail(function () {
				showToast(i18n.dismissError, 'error');
			}).always(function () {
				$button.prop('disabled', false);
			});
		});

		var gridmasterDialog = document.getElementById('ald-gridmaster-dialog');
		var $gridmaster = $(gridmasterDialog);

		$(document).on('click', '[data-ald-gridmaster-open]', function (e) {
			if (!gridmasterDialog || typeof gridmasterDialog.showModal !== 'function' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
				return;
			}
			e.preventDefault();
			this.focus();
			gridmasterDialog.showModal();
		});

		$gridmaster.on('click', '[data-ald-gridmaster-close]', function () {
			gridmasterDialog.close();
		});

		$gridmaster.on('click', '[data-ald-gridmaster-dashboard]', function () {
			this.target = $('#ald-save-state').hasClass('is-dirty') ? '_blank' : '_self';
		});

		$gridmaster.on('click', '[data-ald-gridmaster-activate]', async function () {
			var $button = $(this);
			if ($button.attr('aria-disabled') === 'true') {
				return;
			}

			var $status = $gridmaster.find('.ald-gridmaster-status');
			var $dashboard = $gridmaster.find('[data-ald-gridmaster-dashboard]');
			var $addPlugins = $gridmaster.find('[data-ald-gridmaster-add-plugins]');
			var $installedPlugins = $gridmaster.find('[data-ald-gridmaster-installed-plugins]');
			var installNonce = $button.attr('data-install-nonce');

			$button.attr('aria-disabled', 'true');
			$addPlugins.add($installedPlugins).prop('hidden', true);

			try {
				if (installNonce) {
					$status.text(i18n.gridInstalling);
					var installation = await $.post(params.ajaxurl, {
						action: 'install-plugin',
						slug: 'ajax-filter-posts',
						_ajax_nonce: installNonce
					}, null, 'json');
					if (!installation || !installation.success) {
						throw new Error(i18n.gridError);
					}
					installNonce = '';
					$button.removeAttr('data-install-nonce').text(i18n.gridActivate);
				}

				$status.text(i18n.gridActivating);
				var activation = await $.post(params.ajaxurl, {
					action: 'ald_activate_gridmaster',
					nonce: $button.attr('data-nonce')
				}, null, 'json');
				if (!activation || !activation.success) {
					throw new Error(i18n.gridError);
				}

				$status.text(i18n.gridActive);
				$dashboard.prop('hidden', false);
				if (gridmasterDialog.open) {
					if (!$('#ald-save-state').hasClass('is-dirty')) {
						window.location.assign($dashboard.attr('href'));
					} else if (document.activeElement === this) {
						$dashboard.trigger('focus');
					}
				}
				$button.prop('hidden', true);
			} catch (error) {
				var response = error.responseJSON;
				$status.text((response && response.data && response.data.message) || i18n.gridError);
				(installNonce ? $addPlugins : $installedPlugins).prop('hidden', false);
			} finally {
				$button.removeAttr('aria-disabled');
			}
		});

		$(document).on('click', '.delete_field', function (e) {
			e.preventDefault();
			e.stopPropagation();
			$(this).closest('.tf_gen_sel_field, .tf_ajax_sel_field').remove();
			syncWrapperCounters();
			setDirtyState(true);
			showToast(i18n.wrapperRemoved || 'Wrapper removed. Save changes to apply.', 'info');
		});

		$(document).on('click keydown', '.ald-toggle-head', function (e) {
			if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') {
				return;
			}
			if ($(e.target).is('input, button, .dashicons-trash') || $(e.target).closest('button').length) {
				return;
			}
			e.preventDefault();
			var $card = $(this).closest('.ald-wrapper-card');
			var $body = $card.find('.ald-toggle-wrap').first();
			var isOpen = $card.hasClass('opened');

			$card.toggleClass('opened', !isOpen);
			$body.prop('hidden', isOpen);
			$(this).attr('aria-expanded', !isOpen ? 'true' : 'false');
		});

		// Live summary chip update for General load_selector.
		$(document).on('input', 'input[name$="[load_selector]"]', function () {
			var val = $.trim($(this).val());
			$(this).closest('.ald-wrapper-card').find('.ald-wrapper-card__summary').text(val || 'No selector configured yet');
		});

		// Data Implement Selector repeater rows.
		$(document).on('click', '.add_disr', function (e) {
			e.preventDefault();
			var $tbody = $(this).closest('tbody');
			appendDisRow($tbody);
			setDirtyState(true);
		});

		$(document).on('click', '.delete_disr', function (e) {
			e.preventDefault();
			var $tbody = $(this).closest('tbody');
			var $visibleRows = $tbody.find('.data_implement_selectors_row:not(.disr_empty-row)');
			if ($visibleRows.length > 1) {
				$(this).closest('.data_implement_selectors_row').remove();
				setDirtyState(true);
			}
		});

		document.addEventListener('ald-picker-apply', function (event) {
			var $card = $(event.target);
			var selections = event.detail;
			var field = function (name, value) {
				if (typeof value === 'string') {
					$card.find('[name$="[' + name + ']"]').val(value).trigger('input');
				}
			};
			if ($card.hasClass('tf_gen_sel_field')) {
				field('btn_selector', selections.btn_selector);
				field('load_selector', selections.load_selector);
				field('button_placement', selections.button_placement);
			} else if ($card.hasClass('tf_ajax_sel_field') && selections.items_selector && selections.wrapper_to_hide) {
				field('click_selector', selections.click_selector);
				field('wrapper_to_hide', selections.wrapper_to_hide);
				field('button_trigger_selector', selections.click_selector);
				field('custom_button_append', selections.items_selector);
				var $body = $card.find('.ald-dis-table tbody');
				$body.find('.data_implement_selectors_row:not(.disr_empty-row)').remove();
				appendDisRow($body, {
					data_selector: selections.items_selector,
					implement_type: selections.items_mode === 'insert_after_elements' ? 'insert_after_elements' : 'insert_after'
				});
				appendDisRow($body, { data_selector: selections.wrapper_to_hide, implement_type: 'replace_data' });
			}
			setDirtyState(true);
		});

		// Scoped conditional visibility per Ajax wrapper card.
		$(document).on('change', '.ajax_loadmore-event_type, .ajax_loadmore-hide_selector_wrapper, [name$="[desktop_mode]"], [name$="[mobile_mode]"]', function () {
			syncAjaxCardVisibility($(this).closest('.tf_ajax_sel_field'));
		});

		// Mark form dirty on settings edits (exclude Pro's standalone AJAX license tab).
		$(document).on('input change', '#ald_option_form input, #ald_option_form select, #ald_option_form textarea', function () {
			if (!this.name || $(this).closest('#license-menu').length) {
				return;
			}
			setDirtyState(true);
		});

		// Pro upsell triggers (buttons & keyboard-accessible locked cards).
		$(document).on('click keydown', '.ald-trigger-pro', function (e) {
			if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') {
				return;
			}
			e.preventDefault();
			openModal('#ald_go-pro', $(this).attr('data-pro-surface'));
		});

		// AJAX Save Settings (syncs CodeMirror buffers first).
		$(document).on('submit', '#ald_option_form', function (e) {
			e.preventDefault();
			var $form = $(this);
			var $submitBtn = $form.find('.am_submit_button');

			if (cssEditor && cssEditor.codemirror) {
				cssEditor.codemirror.save();
			}
			if (jsEditor && jsEditor.codemirror) {
				jsEditor.codemirror.save();
			}

			var formData = new window.FormData(this);

			$.ajax({
				url: params.ajaxurl || window.ajaxurl,
				type: 'POST',
				dataType: 'json',
				data: formData,
				contentType: false,
				processData: false,
				beforeSend: function () {
					$submitBtn.prop('disabled', true);
					$submitBtn.find('.ald-submit-label').text(i18n.saving || 'Saving…');
				},
				success: function (res) {
					$submitBtn.prop('disabled', false);
					$submitBtn.find('.ald-submit-label').text(i18n.saveChanges || 'Save Changes');

					if (res && res.success) {
						setDirtyState(false);
						showToast((res.data && res.data.message) || i18n.savedSuccess, 'success');
					} else {
						showToast((res && res.data && res.data.message) || i18n.saveError, 'error');
					}
				},
				error: function () {
					$submitBtn.prop('disabled', false);
					$submitBtn.find('.ald-submit-label').text(i18n.saveChanges || 'Save Changes');
					showToast(i18n.saveError || 'Could not save settings.', 'error');
				}
			});
		});

		// Initial render pass (replaces removed jQuery 3 $(window).load()).
		$('.tf_ajax_sel_field').each(function () {
			syncAjaxCardVisibility($(this));
		});
		syncWrapperCounters();
		initCodeEditors();
	});
})(jQuery);

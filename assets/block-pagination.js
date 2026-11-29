/**
 * Load More Anything block editor controls.
 */
(function (wp, config) {
	'use strict';

	if (!wp || !config) {
		return;
	}
	const { createElement: el, Fragment } = wp.element;
	const { InspectorControls } = wp.blockEditor;
	const { PanelBody, SelectControl, TextControl, ToggleControl, RangeControl } = wp.components;
	const { __ } = wp.i18n;
	const blocks = new Set(['core/query', 'woocommerce/product-collection']);
	const pro = config.pro === '1';

	wp.hooks.addFilter('blocks.registerBlockType', 'ajax-load-more-anything/attributes', (settings, name) => {
		if (!blocks.has(name) || settings.attributes?.aldPagination) {
			return settings;
		}
		return Object.assign({}, settings, {
			attributes: Object.assign({}, settings.attributes, { aldPagination: { type: 'object' } })
		});
	});

	const withPagination = wp.compose.createHigherOrderComponent(BlockEdit => props => {
		const original = el(BlockEdit, props);
		if (!blocks.has(props.name) || !props.isSelected) {
			return original;
		}
		const state = props.attributes.aldPagination || {};
		const mode = state.mode || '';
		const update = (name, value) => props.setAttributes({ aldPagination: Object.assign({}, state, { [name]: value }) });
		const choices = [
			{ label: __('Theme Default', 'ajax-load-more-anything'), value: '' },
			{ label: __('Load More Button', 'ajax-load-more-anything'), value: 'custom_button' },
			{ label: __('Infinite Scroll', 'ajax-load-more-anything'), value: 'scroll_to_load' }
		];
		if (pro) {
			choices.push({ label: __('Hybrid Scroll', 'ajax-load-more-anything'), value: 'hybrid_scroll' });
		} else if (mode === 'hybrid_scroll') {
			choices.push({ label: __('Hybrid Scroll (requires Pro)', 'ajax-load-more-anything'), value: 'hybrid_scroll', disabled: true });
		}
		const controls = [
			el(SelectControl, { key: 'mode', label: __('Pagination Mode', 'ajax-load-more-anything'), value: mode, options: choices, onChange: value => update('mode', value) })
		];
		if (mode === 'custom_button' || mode === 'hybrid_scroll') {
			controls.push(el(TextControl, { key: 'label', label: __('Button Label', 'ajax-load-more-anything'), value: state.label || '', onChange: value => update('label', value) }));
		}
		if (pro && mode) {
			if (mode === 'hybrid_scroll') {
				controls.push(el(RangeControl, {
					key: 'autoPages', label: __('Pages to auto-load before showing the button', 'ajax-load-more-anything'), min: 1, max: 20,
					value: state.autoPages || 2, onChange: value => update('autoPages', value)
				}));
			}
			const features = [
				['skeleton', __('Skeleton Placeholders', 'ajax-load-more-anything')],
				['progress', __('Progress Bar', 'ajax-load-more-anything')],
				['restore', __('Back-Button URL & Scroll Restoration', 'ajax-load-more-anything')],
				['prefetch', __('Next-Page Prefetch', 'ajax-load-more-anything')]
			];
			features.forEach(([name, label]) => controls.push(el(ToggleControl, {
				key: name, label, checked: state[name] === true, onChange: value => update(name, value)
			})));
		}
		return el(Fragment, null, original,
			el(InspectorControls, null, el(PanelBody, { title: __('Load More Anything', 'ajax-load-more-anything'), initialOpen: false }, controls))
		);
	}, 'withLoadMoreAnythingPagination');

	wp.hooks.addFilter('editor.BlockEdit', 'ajax-load-more-anything/inspector', withPagination);
})(window.wp, window.aldBlockEditor);

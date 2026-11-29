<?php
/**
 * Native pagination for Query Loop and WooCommerce Product Collection.
 *
 * @package Ajax_Load_More_Anything
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Register a persisted block-comment attribute for each supported block.
 *
 * @param array  $args Block registration arguments.
 * @param string $name Block name.
 * @return array
 */
function ald_register_pagination_attribute( $args, $name ) {
	if ( in_array( $name, [ 'core/query', 'woocommerce/product-collection' ], true ) ) {
		$args['attributes']['aldPagination'] = [ 'type' => 'object' ];
	}
	return $args;
}
add_filter( 'register_block_type_args', 'ald_register_pagination_attribute', 10, 2 );

/**
 * Load the settings InspectorControls in the block editor.
 *
 * @return void
 */
function ald_enqueue_block_pagination_editor() {
	$suffix = ( defined( 'SCRIPT_DEBUG' ) && SCRIPT_DEBUG ) ? '' : '.min';
	wp_enqueue_script(
		'ald-block-pagination',
		ALD_PLUGIN_ASSETS . '/block-pagination' . $suffix . '.js',
		[ 'wp-blocks', 'wp-block-editor', 'wp-components', 'wp-compose', 'wp-element', 'wp-hooks', 'wp-i18n' ],
		ALD_PLUGIN_VERSION,
		true
	);
	wp_localize_script( 'ald-block-pagination', 'aldBlockEditor', [ 'pro' => ald_supports_hybrid_scroll() ? '1' : '0' ] );
	wp_set_script_translations( 'ald-block-pagination', 'ajax-load-more-anything', ALD_PLUGIN_PATH . '/languages' );
}
add_action( 'enqueue_block_editor_assets', 'ald_enqueue_block_pagination_editor' );

/**
 * Accumulate frontend block configs during template or content rendering.
 *
 * @param array $config Optional wrapper to register.
 * @return array
 */
function ald_native_block_wrappers( $config = [] ) {
	static $wrappers = [];
	if ( $config ) {
		$wrappers[] = $config;
	}
	return $wrappers;
}

/**
 * Get Ajax rules using the native block first when Free's one-wrapper cap applies.
 *
 * @return array
 */
function ald_get_frontend_ajax_wrappers() {
	$blocks = ald_native_block_wrappers();
	if ( $blocks && ! ald_is_pro() ) {
		return array_slice( $blocks, 0, 1 );
	}
	return array_merge( $blocks, ald_get_active_ajax_wrappers() );
}

/**
 * Add a stable scope hook to the rendered block.
 *
 * @param string $html Rendered HTML.
 * @param string $wrapper_class Block wrapper class.
 * @param string $key Scoped wrapper identifier.
 * @return string
 */
function ald_mark_pagination_block( $html, $wrapper_class, $key ) {
	if ( class_exists( 'WP_HTML_Tag_Processor' ) ) {
		$tags = new WP_HTML_Tag_Processor( $html );
		if ( $tags->next_tag( [ 'class_name' => $wrapper_class ] ) ) {
			$tags->set_attribute( 'data-ald-block', $key );
			return $tags->get_updated_html();
		}
		return $html;
	}
	// WordPress versions before the Tag Processor only support the core Query Loop.
	return preg_replace( '/<([a-z][a-z0-9-]*)(?=\s|>)/i', '<$1 data-ald-block="' . esc_attr( $key ) . '"', $html, 1 );
}

/**
 * Check for a pagination block within this loop's own descendants.
 *
 * @param array $children Parsed inner blocks.
 * @return bool
 */
function ald_block_has_pagination( $children ) {
	foreach ( $children as $child ) {
		$name = $child['blockName'] ?? '';
		if ( 'core/query-pagination' === $name ) {
			return true;
		}
		if ( ! in_array( $name, [ 'core/query', 'woocommerce/product-collection' ], true ) &&
			ald_block_has_pagination( $child['innerBlocks'] ?? [] ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Attach native pagination to a rendered block with an enabled mode.
 *
 * @param string $html Rendered HTML.
 * @param array  $block Parsed block.
 * @return string
 */
function ald_render_block_pagination( $html, $block ) {
	$name = $block['blockName'] ?? '';
	if ( ! in_array( $name, [ 'core/query', 'woocommerce/product-collection' ], true ) || is_admin() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || is_feed() || ald_picker_request() ) {
		return $html;
	}

	$raw = $block['attrs']['aldPagination'] ?? [];
	if ( ! is_array( $raw ) ) {
		return $html;
	}
	$mode = ald_sanitize_ajax_trigger( $raw['mode'] ?? '' );
	if ( 'selectors_click' === $mode || ( ! ald_is_pro() && ald_native_block_wrappers() ) ) {
		return $html;
	}

	$is_shop       = 'woocommerce/product-collection' === $name;
	$wrapper_class = $is_shop ? 'wp-block-woocommerce-product-collection' : 'wp-block-query';
	$items         = $is_shop ? '.wc-block-product-template' : '.wp-block-post-template';
	// WordPress drops empty pagination markup when the final page only has a Next block.
	if ( false === strpos( $html, substr( $items, 1 ) ) || ! ald_block_has_pagination( $block['innerBlocks'] ?? [] ) ) {
		return $html;
	}

	$base      = 'ald-block-' . ( $is_shop ? 'products' : 'query' ) . '-' . absint( $block['attrs']['queryId'] ?? 0 ) . '-';
	$instances = array_filter(
		ald_native_block_wrappers(),
		static function ( $wrapper ) use ( $base ) {
			return 0 === strpos( $wrapper['key'], $base );
		}
	);
	$key       = $base . count( $instances );
	$marked    = ald_mark_pagination_block( $html, $wrapper_class, $key );
	if ( ! is_string( $marked ) || $marked === $html ) {
		return $html;
	}

	$scope      = '[data-ald-block="' . $key . '"] ';
	$items      = $scope . $items;
	$pagination = $scope . '.wp-block-query-pagination';
	$next       = $pagination . ' .wp-block-query-pagination-next';
	$label      = sanitize_text_field( $raw['label'] ?? '' );
	$restore    = ald_supports_hybrid_scroll() && true === ( $raw['restore'] ?? false ) ? 'yes' : 'no';
	$config     = [
		'key'                      => $key,
		'block_scope'              => $key,
		'event_type'               => $mode,
		'click_selector'           => $next,
		'pagination_link_selector' => $next,
		'button_trigger_selector'  => $next,
		'custom_button_append'     => $items,
		'button_label'             => ald_ajax_button_label( '' !== $label ? $label : __( 'Load More', 'ajax-load-more-anything' ) ),
		'trigger_offset'           => 0,
		'hide_selector_wrapper'    => 'yes',
		'wrapper_to_hide'          => $pagination,
		'update_browser_url'       => $restore,
		'update_page_title'        => 'no',
		'scroll_to_top'            => 'no',
		'data_implement_selectors' => [
			[
				'data_selector'  => $items,
				'implement_type' => 'insert_after',
			],
			[
				'data_selector'  => $pagination,
				'implement_type' => 'replace_data',
			],
		],
	];
	$features   = [
		'restore_scroll'    => $restore,
		'hybrid_auto_pages' => is_scalar( $raw['autoPages'] ?? null ) ? absint( $raw['autoPages'] ) : 2,
		'skeleton'          => true === ( $raw['skeleton'] ?? false ) ? 'yes' : 'no',
		'progress'          => true === ( $raw['progress'] ?? false ) ? 'yes' : 'no',
		'prefetch'          => true === ( $raw['prefetch'] ?? false ) ? 'yes' : 'no',
	];
	ald_native_block_wrappers( apply_filters( 'ald_ajax_wrapper_config', $config, [ 'pro_features' => $features ] ) );
	if ( did_action( 'wp_enqueue_scripts' ) && ! wp_script_is( 'ald-scripts', 'enqueued' ) ) {
		ajax_load_more_anything()->enqueue_scripts();
	}
	return $marked;
}

// WooCommerce's block-specific filters add interactivity after the general render filter.
add_filter( 'render_block', 'ald_render_block_pagination', 20, 2 );

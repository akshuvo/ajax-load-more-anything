<?php
/**
 * Signed frontend selector picker and optional settings save endpoint.
 *
 * @package Ajax_Load_More_Anything
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Build the nonce action for a particular wrapper.
 *
 * @param string $mode General or Ajax.
 * @param string $key Wrapper key.
 * @return string
 */
function ald_picker_nonce_action( $mode, $key ) {
	return 'ald_picker_' . $mode . '_' . $key;
}

/**
 * Validate and return the frontend picker request for an administrator.
 *
 * @return array
 */
function ald_picker_request() {
	if ( ! is_user_logged_in() || ! current_user_can( 'manage_options' ) ) {
		return [];
	}

	// phpcs:disable WordPress.Security.NonceVerification.Recommended -- These values identify the nonce action. Verify it before returning any configuration.
	$picker  = isset( $_GET['ald_picker'] ) && is_string( $_GET['ald_picker'] ) ? sanitize_key( wp_unslash( $_GET['ald_picker'] ) ) : '';
	$mode    = isset( $_GET['mode'] ) && is_string( $_GET['mode'] ) ? sanitize_key( wp_unslash( $_GET['mode'] ) ) : '';
	$key     = isset( $_GET['wrapper_key'] ) && is_string( $_GET['wrapper_key'] ) ? sanitize_key( wp_unslash( $_GET['wrapper_key'] ) ) : '';
	$channel = isset( $_GET['ald_channel'] ) && is_string( $_GET['ald_channel'] ) ? sanitize_key( wp_unslash( $_GET['ald_channel'] ) ) : '';
	$nonce   = isset( $_GET['_wpnonce'] ) && is_string( $_GET['_wpnonce'] ) ? sanitize_key( wp_unslash( $_GET['_wpnonce'] ) ) : '';
	// phpcs:enable WordPress.Security.NonceVerification.Recommended

	if ( '1' !== $picker || ! in_array( $mode, [ 'general', 'ajax' ], true ) || '' === $key || ! wp_verify_nonce( $nonce, ald_picker_nonce_action( $mode, $key ) ) ) {
		return [];
	}

	return [
		'mode'    => $mode,
		'key'     => $key,
		'channel' => preg_match( '/^[a-f0-9]{32}$/D', $channel ) ? $channel : '',
		'nonce'   => $nonce,
	];
}

/**
 * Enqueue the picker only for an authenticated and signed frontend request.
 *
 * @return void
 */
function ald_enqueue_visual_picker() {
	$request = ald_picker_request();
	if ( ! $request ) {
		return;
	}

	$suffix = ( defined( 'SCRIPT_DEBUG' ) && SCRIPT_DEBUG ) ? '' : '.min';
	wp_enqueue_script( 'ald-visual-picker', ALD_PLUGIN_ASSETS . '/visual-picker' . $suffix . '.js', [], ALD_PLUGIN_VERSION, true );
	$config = $request + [
		'pro'       => ald_is_pro() ? '1' : '0',
		'restUrl'   => rest_url( 'load-more-anything/v1/picker' ),
		'restNonce' => wp_create_nonce( 'wp_rest' ),
		'strings'   => [
			'title'       => __( 'Visual Selector Picker', 'ajax-load-more-anything' ),
			'general'     => __( 'Click one of the repeated items you want to reveal.', 'ajax-load-more-anything' ),
			'ajax'        => __( 'Click the Next Page link for the list you want to paginate.', 'ajax-load-more-anything' ),
			'close'       => __( 'End picking', 'ajax-load-more-anything' ),
			'apply'       => __( 'Use These Selectors', 'ajax-load-more-anything' ),
			'save'        => __( 'Save to Wrapper', 'ajax-load-more-anything' ),
			'dryRun'      => __( 'Test Next Page', 'ajax-load-more-anything' ),
			'loading'     => __( 'Checking the next page…', 'ajax-load-more-anything' ),
			'noMatch'     => __( 'Choose a repeating item or a Next Page link within a paginated list.', 'ajax-load-more-anything' ),
			'applied'     => __( 'Selectors sent to the settings tab.', 'ajax-load-more-anything' ),
			'copy'        => __( 'Copy these selectors or save them directly to the wrapper.', 'ajax-load-more-anything' ),
			'error'       => __( 'The request failed. Check the selected page and try again.', 'ajax-load-more-anything' ),
			/* translators: %d: Number of matched elements. */
			'items'       => __( '%d items found', 'ajax-load-more-anything' ),
			/* translators: %s: Path of the next page. */
			'next'        => __( 'Next: %s', 'ajax-load-more-anything' ),
			/* translators: %d: Number of new items the next page contains. */
			'nextMatches' => __( '%d new items on the next page', 'ajax-load-more-anything' ),
		],
	];
	wp_localize_script( 'ald-visual-picker', 'aldPicker', $config );
}
add_action( 'wp_enqueue_scripts', 'ald_enqueue_visual_picker' );

/**
 * Check capability and both cookie and picker nonces for a direct save.
 *
 * @param WP_REST_Request $request REST request.
 * @return bool
 */
function ald_picker_rest_permission( $request ) {
	$mode  = $request->get_param( 'mode' );
	$key   = $request->get_param( 'key' );
	$nonce = $request->get_param( 'nonce' );
	return is_user_logged_in() && current_user_can( 'manage_options' ) &&
		wp_verify_nonce( $request->get_header( 'X-WP-Nonce' ), 'wp_rest' ) &&
		in_array( $mode, [ 'general', 'ajax' ], true ) && is_string( $key ) && preg_match( '/^[a-z0-9_-]{1,80}$/D', $key ) &&
		is_string( $nonce ) && wp_verify_nonce( sanitize_key( $nonce ), ald_picker_nonce_action( $mode, $key ) );
}

/**
 * Validate a REST selector payload. REST input is already unslashed.
 *
 * @param array $input Proposed fields.
 * @param array $keys Required selector keys.
 * @return array
 */
function ald_picker_clean_selectors( $input, $keys ) {
	$clean = [];
	foreach ( $keys as $field ) {
		$raw = $input[ $field ] ?? '';
		if ( ! is_string( $raw ) || strlen( $raw ) > 500 ) {
			return [];
		}
		$value = ald_sanitize_css_selector( $raw );
		if ( '' === $value ) {
			return [];
		}
		$clean[ $field ] = $value;
	}
	return $clean;
}

/**
 * Persist only the selected wrapper fields without replacing other settings.
 *
 * @param WP_REST_Request $request REST request.
 * @return WP_REST_Response|WP_Error
 */
function ald_picker_rest_save( $request ) {
	$mode  = $request->get_param( 'mode' );
	$key   = $request->get_param( 'key' );
	$group = $mode . '_loadmore';
	$data  = $request->get_param( 'selectors' );

	if ( ! is_array( $data ) ) {
		return new WP_Error( 'ald_picker_data', __( 'The selector data is missing.', 'ajax-load-more-anything' ), [ 'status' => 400 ] );
	}

	$options  = get_ald_options();
	$wrappers = $options[ $group ] ?? [];
	$wrappers = is_array( $wrappers ) ? $wrappers : [];
	$first    = array_key_first( $wrappers );
	if ( ! ald_is_pro() && null !== $first && (string) $first !== $key ) {
		return new WP_Error( 'ald_picker_limit', __( 'Free can save visual selections to the first wrapper of each type.', 'ajax-load-more-anything' ), [ 'status' => 403 ] );
	}

	if ( 'general' === $mode ) {
		$fields = ald_picker_clean_selectors( $data, [ 'btn_selector', 'load_selector' ] );
		if ( $fields && 'after' === ( $data['button_placement'] ?? '' ) ) {
			$fields['button_placement'] = 'after';
		}
	} else {
		$fields = ald_picker_clean_selectors( $data, [ 'click_selector', 'wrapper_to_hide', 'items_selector' ] );
		if ( $fields ) {
			$fields['custom_button_append']     = $fields['items_selector'];
			$fields['button_trigger_selector']  = $fields['click_selector'];
			$fields['data_implement_selectors'] = [
				[
					'data_selector'  => $fields['items_selector'],
					'implement_type' => 'insert_after_elements' === ( $data['items_mode'] ?? '' ) ? 'insert_after_elements' : 'insert_after',
				],
				[
					'data_selector'  => $fields['wrapper_to_hide'],
					'implement_type' => 'replace_data',
				],
			];
			unset( $fields['items_selector'] );
		}
	}
	if ( ! $fields ) {
		return new WP_Error( 'ald_picker_data', __( 'One or more selectors are invalid.', 'ajax-load-more-anything' ), [ 'status' => 400 ] );
	}

	$previous          = $wrappers[ $key ] ?? [];
	$wrappers[ $key ]  = array_replace( is_array( $previous ) ? $previous : [], $fields );
	$options[ $group ] = $wrappers;
	update_option( 'ald_options', $options );
	return rest_ensure_response( [ 'message' => __( 'Selectors saved to the wrapper.', 'ajax-load-more-anything' ) ] );
}

/**
 * Register the signed picker settings endpoint.
 *
 * @return void
 */
function ald_register_picker_route() {
	register_rest_route(
		'load-more-anything/v1',
		'/picker',
		[
			'methods'             => WP_REST_Server::EDITABLE,
			'callback'            => 'ald_picker_rest_save',
			'permission_callback' => 'ald_picker_rest_permission',
		]
	);
}
add_action( 'rest_api_init', 'ald_register_picker_route' );

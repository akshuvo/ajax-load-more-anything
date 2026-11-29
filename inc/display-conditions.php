<?php
/**
 * Per-wrapper request conditions.
 *
 * @package Ajax_Load_More_Anything
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Normalize display conditions from stored settings or the settings form.
 *
 * @param mixed $input Raw conditions.
 * @return array
 */
function ald_sanitize_display_conditions( $input ) {
	$input = is_array( $input ) ? $input : [];
	$clean = [];
	foreach ( [ 'mode', 'ids', 'post_types', 'terms', 'url_contains', 'url_excludes', 'device' ] as $field ) {
		$clean[ $field ] = isset( $input[ $field ] ) && is_scalar( $input[ $field ] ) ? sanitize_text_field( (string) $input[ $field ] ) : '';
	}

	$modes         = [ 'all', 'archives', 'shop', 'specific', 'post_types', 'terms' ];
	$clean['mode'] = in_array( $clean['mode'], $modes, true ) ? $clean['mode'] : 'all';
	$device        = $clean['device'];
	$ids           = preg_split( '/[\s,]+/', $clean['ids'], -1, PREG_SPLIT_NO_EMPTY );

	$clean['ids']        = implode( ', ', array_unique( array_filter( array_map( 'absint', $ids ) ) ) );
	$clean['post_types'] = implode( ', ', array_unique( array_filter( array_map( 'sanitize_key', explode( ',', $clean['post_types'] ) ) ) ) );
	$clean['terms']      = implode( ', ', array_unique( array_filter( array_map( 'absint', explode( ',', $clean['terms'] ) ) ) ) );
	$clean['device']     = in_array( $device, [ 'desktop', 'mobile' ], true ) ? $device : 'all';

	return $clean;
}

/**
 * Determine whether a saved wrapper applies to the queried page.
 *
 * @param mixed $input Saved conditions.
 * @return bool
 */
function ald_matches_display_conditions( $input ) {
	$conditions = ald_sanitize_display_conditions( $input );
	$mode       = $conditions['mode'];

	switch ( $mode ) {
		case 'archives':
			$matches = is_home() || is_archive();
			break;
		case 'shop':
			$matches = function_exists( 'is_shop' ) && ( is_shop() || is_product_taxonomy() );
			break;
		case 'specific':
			$matches = ( is_singular() || is_home() ) && in_array( (string) get_queried_object_id(), explode( ', ', $conditions['ids'] ), true );
			break;
		case 'post_types':
			$types   = explode( ', ', $conditions['post_types'] );
			$matches = ald_is_pro() && '' !== $conditions['post_types'] && ( is_singular( $types ) || is_post_type_archive( $types ) );
			break;
		case 'terms':
			$term_ids = array_map( 'absint', explode( ', ', $conditions['terms'] ) );
			$object   = get_queried_object();
			$matches  = ald_is_pro() && $object instanceof WP_Term && in_array( $object->term_id, $term_ids, true );
			break;
		default:
			$matches = true;
	}

	if ( ! $matches || ! ald_is_pro() ) {
		return $matches;
	}

	if ( 'all' !== $conditions['device'] && ( 'mobile' === $conditions['device'] ) !== wp_is_mobile() ) {
		return false;
	}

	// Display-only comparison against the current request path and query string.
	$request = isset( $_SERVER['REQUEST_URI'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '';
	return ( '' === $conditions['url_contains'] || false !== stripos( $request, $conditions['url_contains'] ) )
		&& ( '' === $conditions['url_excludes'] || false === stripos( $request, $conditions['url_excludes'] ) );
}

/**
 * Tell HTTP caches when the HTML can vary with the detected device.
 *
 * @param array $headers Response headers.
 * @return array
 */
function ald_display_condition_headers( $headers ) {
	if ( ! ald_is_pro() ) {
		return $headers;
	}

	foreach ( [ 'general_loadmore', 'ajax_loadmore' ] as $group ) {
		$wrappers = get_ald_options( $group, [] );
		foreach ( is_array( $wrappers ) ? $wrappers : [] as $wrapper ) {
			$conditions = ald_sanitize_display_conditions( $wrapper['display_conditions'] ?? [] );
			if ( 'no' !== ( $wrapper['enabled'] ?? 'yes' ) && 'all' !== $conditions['device'] ) {
				$headers['Vary'] = empty( $headers['Vary'] ) ? 'User-Agent, Sec-CH-UA-Mobile' : $headers['Vary'] . ', User-Agent, Sec-CH-UA-Mobile';
				return $headers;
			}
		}
	}

	return $headers;
}
add_filter( 'wp_headers', 'ald_display_condition_headers' );

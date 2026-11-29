<?php
/**
 * Settings controls for wrapper conditions and selector diagnostics.
 *
 * @package Ajax_Load_More_Anything
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Render the display conditions and selector tester for a wrapper.
 *
 * @param string $group Wrapper option group.
 * @param string $key Wrapper key.
 * @param array  $wrapper Saved wrapper.
 * @param int    $index Wrapper position.
 * @return void
 */
function ald_wrapper_selector_tools( $group, $key, $wrapper, $index ) {
	$conditions = ald_sanitize_display_conditions( $wrapper['display_conditions'] ?? [] );
	$name       = "ald_options[$group][$key][display_conditions]";
	$modes      = [
		'all'      => __( 'Entire Site', 'ajax-load-more-anything' ),
		'archives' => __( 'Blog / Archives Only', 'ajax-load-more-anything' ),
		'shop'     => __( 'WooCommerce Shop / Product Archives', 'ajax-load-more-anything' ),
		'specific' => __( 'Specific Pages / Posts', 'ajax-load-more-anything' ),
	];
	if ( ald_is_pro() ) {
		$modes['post_types'] = __( 'Custom Post Types', 'ajax-load-more-anything' );
		$modes['terms']      = __( 'Taxonomies / Terms', 'ajax-load-more-anything' );
	}
	?>
	<fieldset class="ald-dis-box ald-display-conditions">
		<legend><?php esc_html_e( 'Display Conditions', 'ajax-load-more-anything' ); ?></legend>
		<div class="ald-field-grid">
			<label class="ald-field">
				<span><?php esc_html_e( 'Where to run this wrapper', 'ajax-load-more-anything' ); ?></span>
				<select class="ald-select" name="<?php echo esc_attr( $name ); ?>[mode]" data-ald-condition-mode>
					<?php foreach ( $modes as $value => $label ) : ?>
						<option value="<?php echo esc_attr( $value ); ?>" <?php selected( $conditions['mode'], $value ); ?>><?php echo esc_html( $label ); ?></option>
					<?php endforeach; ?>
				</select>
			</label>
			<?php ald_display_condition_field( $name, $conditions, 'ids', __( 'Page or post IDs (comma-separated)', 'ajax-load-more-anything' ), 'specific' ); ?>
			<?php if ( ald_is_pro() ) : ?>
				<?php
				ald_display_condition_field( $name, $conditions, 'post_types', __( 'Post type slugs (comma-separated)', 'ajax-load-more-anything' ), 'post_types' );
				ald_display_condition_field( $name, $conditions, 'terms', __( 'Taxonomy term IDs (comma-separated)', 'ajax-load-more-anything' ), 'terms' );
				ald_display_condition_field( $name, $conditions, 'url_contains', __( 'URL contains', 'ajax-load-more-anything' ) );
				ald_display_condition_field( $name, $conditions, 'url_excludes', __( 'URL excludes', 'ajax-load-more-anything' ) );
				?>
				<label class="ald-field">
					<span><?php esc_html_e( 'Device Target', 'ajax-load-more-anything' ); ?></span>
					<select class="ald-select" name="<?php echo esc_attr( $name ); ?>[device]">
						<option value="all" <?php selected( $conditions['device'], 'all' ); ?>><?php esc_html_e( 'All', 'ajax-load-more-anything' ); ?></option>
						<option value="desktop" <?php selected( $conditions['device'], 'desktop' ); ?>><?php esc_html_e( 'Desktop Only', 'ajax-load-more-anything' ); ?></option>
						<option value="mobile" <?php selected( $conditions['device'], 'mobile' ); ?>><?php esc_html_e( 'Mobile Only', 'ajax-load-more-anything' ); ?></option>
					</select>
				</label>
			<?php endif; ?>
		</div>
	</fieldset>
	<fieldset class="ald-dis-box ald-selector-test">
		<legend><?php esc_html_e( 'Test on Page URL', 'ajax-load-more-anything' ); ?></legend>
		<div class="ald-selector-test__actions">
			<select class="ald-select" data-ald-test-page aria-label="<?php esc_attr_e( 'Test on Page URL', 'ajax-load-more-anything' ); ?>">
				<?php foreach ( ald_selector_test_pages() as $page ) : ?>
					<option value="<?php echo esc_url( $page['url'] ); ?>"><?php echo esc_html( $page['label'] ); ?></option>
				<?php endforeach; ?>
				<option value="custom"><?php esc_html_e( 'Custom URL', 'ajax-load-more-anything' ); ?></option>
			</select>
			<input class="ald-input" type="text" inputmode="url" data-ald-test-url aria-label="<?php esc_attr_e( 'Custom page URL', 'ajax-load-more-anything' ); ?>" placeholder="<?php echo esc_url( home_url( '/' ) ); ?>" hidden />
			<button type="button" class="ald-btn ald-btn--secondary" data-ald-run-test><?php esc_html_e( 'Run Test', 'ajax-load-more-anything' ); ?></button>
			<?php if ( 'ajax_loadmore' === $group ) : ?>
				<button type="button" class="ald-btn ald-btn--secondary" data-ald-test-next hidden><?php esc_html_e( 'Simulate Page 2 Fetch', 'ajax-load-more-anything' ); ?></button>
			<?php endif; ?>
			<?php if ( 0 === $index || ald_is_pro() ) : ?>
				<?php $picker_mode = 'general_loadmore' === $group ? 'general' : 'ajax'; ?>
				<button type="button" class="ald-btn ald-btn--secondary" data-ald-pick="<?php echo esc_attr( $picker_mode ); ?>" data-picker-nonce="<?php echo esc_attr( wp_create_nonce( ald_picker_nonce_action( $picker_mode, $key ) ) ); ?>"><?php esc_html_e( 'Pick Visually on Site →', 'ajax-load-more-anything' ); ?></button>
			<?php else : ?>
				<button type="button" class="ald-btn ald-btn--secondary ald-trigger-pro" data-pro-surface="visual_picker"><?php esc_html_e( 'Pick Visually on Site → (Pro)', 'ajax-load-more-anything' ); ?></button>
			<?php endif; ?>
			<?php if ( ald_is_pro() && version_compare( ALD_PRO_PLUGIN_VERSION, '1.3.0', '>=' ) ) : ?>
				<button type="button" class="ald-btn ald-btn--secondary" data-ald-preview><?php esc_html_e( 'Open Frontend Preview', 'ajax-load-more-anything' ); ?></button>
			<?php endif; ?>
		</div>
		<div class="ald-selector-test__result" data-ald-test-result role="status" aria-live="polite" hidden></div>
	</fieldset>
	<?php
}

/**
 * Render a condition text field.
 *
 * @param string $name Base input name.
 * @param array  $conditions Saved conditions.
 * @param string $key Field key.
 * @param string $label Field label.
 * @param string $mode Mode that displays the field, or empty for all modes.
 * @return void
 */
function ald_display_condition_field( $name, $conditions, $key, $label, $mode = '' ) {
	?>
	<label class="ald-field" data-ald-condition="<?php echo esc_attr( $mode ); ?>" <?php echo '' !== $mode && $conditions['mode'] !== $mode ? 'hidden' : ''; ?>>
		<span><?php echo esc_html( $label ); ?></span>
		<input class="ald-input" type="text" name="<?php echo esc_attr( $name . '[' . $key . ']' ); ?>" value="<?php echo esc_attr( $conditions[ $key ] ); ?>" />
	</label>
	<?php
}

/**
 * Get same-site destinations for the selector tools.
 *
 * @return array
 */
function ald_selector_test_pages() {
	static $pages;
	if ( isset( $pages ) ) {
		return $pages;
	}

	$pages = [
		[
			'label' => __( 'Home', 'ajax-load-more-anything' ),
			'url'   => home_url( '/' ),
		],
	];

	$blog_id = (int) get_option( 'page_for_posts' );
	if ( $blog_id && get_permalink( $blog_id ) ) {
		$pages[] = [
			'label' => __( 'Blog', 'ajax-load-more-anything' ),
			'url'   => get_permalink( $blog_id ),
		];
	}
	if ( function_exists( 'wc_get_page_permalink' ) ) {
		$pages[] = [
			'label' => __( 'Shop', 'ajax-load-more-anything' ),
			'url'   => wc_get_page_permalink( 'shop' ),
		];
	}

	$posts = get_posts(
		[
			'posts_per_page' => 1,
			'post_status'    => 'publish',
			'fields'         => 'ids',
		]
	);
	if ( $posts ) {
		$pages[] = [
			'label' => __( 'Latest Post', 'ajax-load-more-anything' ),
			'url'   => get_permalink( $posts[0] ),
		];
	}

	return $pages;
}

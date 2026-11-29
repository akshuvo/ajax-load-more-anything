<?php
/**
 * Plugin Name:       Load More Anything
 * Plugin URI:        https://wordpress.org/plugins/ajax-load-more-anything/
 * Author:            AddonMaster
 * Author URI:        https://addonmaster.com/contact
 * Version:           3.6.0
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Description:       A lightweight plugin that lets you add Load More buttons, Ajax pagination, and Infinite Scroll to blog posts, WooCommerce products, comments, lists, tables, or any CSS selector.
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       ajax-load-more-anything
 * Domain Path:       /languages
 *
 * @package Ajax_Load_More_Anything
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Main plugin bootstrap class.
 */
final class Ajax_Load_More_Anything {

	/**
	 * Plugin version (uppercase canonical constant).
	 *
	 * @var string
	 */
	const VERSION = '3.6.0';

	/**
	 * Legacy lowercase plugin version constant retained for backward compatibility.
	 *
	 * @var string
	 */
	const version = self::VERSION; // phpcs:ignore Generic.NamingConventions.UpperCaseConstantName.ClassConstantNotUpperCase

	/**
	 * Constructor.
	 */
	private function __construct() {
		$this->define_constants();

		add_action( 'plugins_loaded', [ $this, 'plugin_loaded' ] );
		add_action( 'wp_enqueue_scripts', [ $this, 'enqueue_scripts' ], 999 );
		add_action( 'wp_print_footer_scripts', [ $this, 'localize_frontend' ], 5 );
		add_action( 'admin_enqueue_scripts', [ $this, 'admin_scripts' ], 100 );

		register_activation_hook( __FILE__, [ $this, 'plugin_activation' ] );

		add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), [ $this, 'plugin_action_links' ] );
	}

	/**
	 * Return singleton instance.
	 *
	 * @return Ajax_Load_More_Anything
	 */
	public static function init() {
		static $instance = false;

		if ( ! $instance ) {
			$instance = new self();
		}

		return $instance;
	}

	/**
	 * Define required plugin constants.
	 *
	 * @return void
	 */
	public function define_constants() {
		if ( ! defined( 'ALD_PLUGIN_VERSION' ) ) {
			define( 'ALD_PLUGIN_VERSION', self::VERSION );
		}
		if ( ! defined( 'ALD_PLUGIN_FILE' ) ) {
			define( 'ALD_PLUGIN_FILE', __FILE__ );
		}
		if ( ! defined( 'ALD_PLUGIN_PATH' ) ) {
			define( 'ALD_PLUGIN_PATH', __DIR__ );
		}
		if ( ! defined( 'ALD_PLUGIN_URL' ) ) {
			define( 'ALD_PLUGIN_URL', plugin_dir_url( ALD_PLUGIN_FILE ) );
		}
		if ( ! defined( 'ALD_PLUGIN_ASSETS' ) ) {
			define( 'ALD_PLUGIN_ASSETS', ALD_PLUGIN_URL . 'assets' );
		}
	}

	/**
	 * Load plugin files once WordPress plugins are loaded.
	 *
	 * @return void
	 */
	public function plugin_loaded() {
		require_once __DIR__ . '/inc/ald-functions.php';
		require_once __DIR__ . '/inc/display-conditions.php';
		require_once __DIR__ . '/inc/visual-picker.php';
		require_once __DIR__ . '/inc/block-pagination.php';

		if ( is_admin() ) {
			require_once __DIR__ . '/admin/functions.php';
			require_once __DIR__ . '/admin/selector-tools.php';
			require_once __DIR__ . '/admin/Menu.php';
		}
	}

	/**
	 * Register and enqueue frontend assets when Load More rules or custom styles are configured.
	 *
	 * @return void
	 */
	public function enqueue_scripts() {
		$suffix = ( defined( 'SCRIPT_DEBUG' ) && SCRIPT_DEBUG ) ? '' : '.min';

		wp_register_style( 'ald-styles', ALD_PLUGIN_ASSETS . '/styles' . $suffix . '.css', [], ALD_PLUGIN_VERSION );
		wp_register_script( 'ald-scripts', ALD_PLUGIN_ASSETS . '/scripts' . $suffix . '.js', [], ALD_PLUGIN_VERSION, true );

		if ( wp_script_is( 'ald-scripts', 'enqueued' ) || ! ald_has_frontend_config() ) {
			return;
		}

		wp_enqueue_style( 'ald-styles' );

		$inline_css = ald_get_frontend_inline_css();
		if ( '' !== $inline_css ) {
			wp_add_inline_style( 'ald-styles', $inline_css );
		}

		wp_enqueue_script( 'ald-scripts' );
		do_action( 'ald_frontend_assets' );
	}

	/**
	 * Print configuration after template and content blocks have been rendered.
	 *
	 * @return void
	 */
	public function localize_frontend() {
		if ( wp_script_is( 'ald-scripts', 'enqueued' ) ) {
			wp_localize_script( 'ald-scripts', 'ald_params', ald_get_frontend_config() );
		}
	}

	/**
	 * Enqueue admin scripts and styles strictly on the Load More Anything settings screen.
	 *
	 * @param string $hook Current admin page hook suffix.
	 * @return void
	 */
	public function admin_scripts( $hook ) {
		if ( 'toplevel_page_ald_setting' !== $hook ) {
			return;
		}

		$suffix = ( defined( 'SCRIPT_DEBUG' ) && SCRIPT_DEBUG ) ? '' : '.min';

		wp_enqueue_style( 'ald-admin-styles', ALD_PLUGIN_ASSETS . '/admin' . $suffix . '.css', [], ALD_PLUGIN_VERSION );
		wp_enqueue_script( 'ald-admin-scripts', ALD_PLUGIN_ASSETS . '/admin' . $suffix . '.js', [ 'jquery' ], ALD_PLUGIN_VERSION, true );
		wp_enqueue_script( 'ald-selector-tools', ALD_PLUGIN_ASSETS . '/selector-tools' . $suffix . '.js', [ 'ald-admin-scripts' ], ALD_PLUGIN_VERSION, true );

		$cmcss_settings = [
			'codeEditor' => wp_enqueue_code_editor(
				[
					'type'    => 'text/css',
					'csslint' => [ 'known-properties' => false ],
				]
			),
		];
		$cmjs_settings  = [ 'codeEditor' => wp_enqueue_code_editor( [ 'type' => 'text/javascript' ] ) ];

		wp_localize_script( 'ald-admin-scripts', 'cmcss_settings', $cmcss_settings );
		wp_localize_script( 'ald-admin-scripts', 'cmjs_settings', $cmjs_settings );

		wp_localize_script(
			'ald-admin-scripts',
			'alda_params',
			[
				'nonce'           => wp_create_nonce( 'ald_nonce' ),
				'ajaxurl'         => admin_url( 'admin-ajax.php' ),
				'ald_pro'         => ald_is_pro() ? '1' : '0',
				'freeLimits'      => [
					'general' => 6,
					'ajax'    => 1,
				],
				'proContexts'     => ald_get_pro_contexts(),
				'presets'         => function_exists( 'ald_get_selector_presets' ) ? ald_get_selector_presets() : [],
				'home'            => home_url( '/' ),
				'previewNonce'    => ald_is_pro() ? wp_create_nonce( 'ald_pro_preview' ) : '',
				'selectorStrings' => [
					'invalidUrl'      => __( 'Enter a page URL from this site.', 'ajax-load-more-anything' ),
					/* translators: %s: CSS selector. */
					'invalidSelector' => __( 'Invalid CSS selector: %s', 'ajax-load-more-anything' ),
					/* translators: %d: HTTP status code. */
					'fetchFailed'     => __( 'The request did not return a page (HTTP %d).', 'ajax-load-more-anything' ),
					'networkError'    => __( 'The page could not be fetched within 15 seconds from this site.', 'ajax-load-more-anything' ),
					'testing'         => __( 'Checking selectors…', 'ajax-load-more-anything' ),
					/* translators: %d: Number of matching elements. */
					'containers'      => __( 'Button Container: %d matches', 'ajax-load-more-anything' ),
					/* translators: %d: Number of matching elements. */
					'items'           => __( 'Repeated Items: %d matches', 'ajax-load-more-anything' ),
					/* translators: 1: Initially shown items, 2: clicks, 3: batch size. */
					'batches'         => __( 'Shows %1$d → %2$d clicks of up to %3$d items', 'ajax-load-more-anything' ),
					'noMatches'       => __( 'One or more selectors matched 0 elements on this page.', 'ajax-load-more-anything' ),
					/* translators: %d: Number of matching links. */
					'links'           => __( 'Click/Next Selector: %d links', 'ajax-load-more-anything' ),
					/* translators: %s: Destination URL. */
					'nextUrl'         => __( 'Next page: %s', 'ajax-load-more-anything' ),
					'noNext'          => __( 'No same-site next page URL was found.', 'ajax-load-more-anything' ),
					/* translators: 1: CSS selector, 2: number of matching elements. */
					'targetCount'     => __( '%1$s: %2$d target matches', 'ajax-load-more-anything' ),
					'gridWarning'     => __( 'The target includes a Post Grid Master grid. Use one pagination handler for this grid.', 'ajax-load-more-anything' ),
					/* translators: 1: CSS selector, 2: number of new items. */
					'newItems'        => __( '%1$s: %2$d new elements on the next page', 'ajax-load-more-anything' ),
				],

				'i18n'            => [
					'saving'          => __( 'Saving…', 'ajax-load-more-anything' ),
					'saveChanges'     => __( 'Save Changes', 'ajax-load-more-anything' ),
					'savedSuccess'    => __( 'Settings saved successfully.', 'ajax-load-more-anything' ),
					'saveError'       => __( 'Could not save settings. Please try again.', 'ajax-load-more-anything' ),
					'addError'        => __( 'Could not add wrapper. Please refresh and try again.', 'ajax-load-more-anything' ),
					'presetApplied'   => __( 'Preset applied. Remember to save changes.', 'ajax-load-more-anything' ),
					'wrapperRemoved'  => __( 'Wrapper removed. Save changes to apply.', 'ajax-load-more-anything' ),
					'unsavedChanges'  => __( 'Unsaved changes', 'ajax-load-more-anything' ),
					'allChangesSaved' => __( 'All changes saved', 'ajax-load-more-anything' ),
					'confirmDelete'   => __( 'Remove this wrapper?', 'ajax-load-more-anything' ),
					'clickEvent'      => __( 'Selector Click', 'ajax-load-more-anything' ),
					'scrollEvent'     => __( 'Infinite Scroll', 'ajax-load-more-anything' ),
					'hybridEvent'     => __( 'Hybrid Scroll', 'ajax-load-more-anything' ),
					'buttonEvent'     => __( 'Load More Button', 'ajax-load-more-anything' ),
					'untitledWrapper' => __( 'Untitled Wrapper', 'ajax-load-more-anything' ),
					'enabled'         => __( 'Enabled', 'ajax-load-more-anything' ),
					'disabled'        => __( 'Disabled', 'ajax-load-more-anything' ),
					'dismissError'    => __( 'The review card could not be dismissed. Please try again.', 'ajax-load-more-anything' ),
					'gridInstalling'  => __( 'Installing Post Grid Master…', 'ajax-load-more-anything' ),
					'gridActivating'  => __( 'Activating Post Grid Master…', 'ajax-load-more-anything' ),
					'gridActivate'    => __( 'Activate', 'ajax-load-more-anything' ),
					'gridActive'      => __( 'Post Grid Master is active.', 'ajax-load-more-anything' ),
					'gridError'       => __( 'Could not complete setup. Try again or continue in WordPress.', 'ajax-load-more-anything' ),
				],
			]
		);
	}

	/**
	 * Record installation metadata on plugin activation.
	 *
	 * @return void
	 */
	public function plugin_activation() {
		if ( ! get_option( 'ald_installed' ) ) {
			update_option( 'ald_installed', time() );
		}
		update_option( 'ald_plugin_version', ALD_PLUGIN_VERSION );
	}

	/**
	 * Add Settings and Go Pro links on the Plugins screen.
	 *
	 * @param array $links Existing action links.
	 * @return array
	 */
	public function plugin_action_links( $links ) {
		$plugin_links = [];

		if ( ! defined( 'ALD_PRO_PLUGIN_VERSION' ) ) {
			$plugin_links[] = '<a target="_blank" rel="noopener noreferrer" href="' . esc_url( ald_get_pro_url( 'plugins_row' ) ) . '"><b style="color:#b45309;">&#9733; ' . esc_html__( 'Go Pro', 'ajax-load-more-anything' ) . '</b></a>';
		}

		$plugin_links[] = '<a href="' . esc_url( admin_url( 'admin.php?page=ald_setting' ) ) . '">' . esc_html__( 'Settings', 'ajax-load-more-anything' ) . '</a>';

		return array_merge( $plugin_links, $links );
	}
}

/**
 * Build a Pro upgrade URL for a specific dashboard entry point.
 *
 * @param string $surface Upgrade entry point.
 * @return string
 */
function ald_get_pro_url( $surface = 'general' ) {
	return add_query_arg(
		[
			'utm_source'   => 'dashboard',
			'utm_medium'   => sanitize_key( $surface ),
			'utm_campaign' => 'wpuser',
		],
		'https://addonmaster.com/load-more-anything/'
	);
}

/**
 * Initialize plugin singleton.
 *
 * @return Ajax_Load_More_Anything
 */
function ajax_load_more_anything() {
	return Ajax_Load_More_Anything::init();
}

ajax_load_more_anything();

/**
 * Initialize the Appsero telemetry SDK (opt-in only).
 *
 * @return void
 */
function ama_appsero_init_tracker_ajax_load_more_anything() {
	if ( ! file_exists( __DIR__ . '/appsero/src/Client.php' ) ) {
		return;
	}

	if ( ! class_exists( 'Appsero\Client' ) ) {
		require_once __DIR__ . '/appsero/src/Client.php';
	}

	$client = new Appsero\Client( '7e201c93-ae5f-4a3a-8ead-d1ccf4ad5e30', 'Load More Anything', __FILE__ );
	$client->insights()->init();
}

ama_appsero_init_tracker_ajax_load_more_anything();

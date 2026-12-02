/**
 * Google Analytics 4 measurement ID ("G-XXXXXXXXXX"). Set PUBLIC_GA_MEASUREMENT_ID
 * in the environment; leave unset to disable analytics.
 */
export const GA_MEASUREMENT_ID =
  import.meta.env.PUBLIC_GA_MEASUREMENT_ID ?? "";

/**
 * Google AdSense publisher client ID ("ca-pub-XXXXXXXXXXXXXXXX"). Set
 * PUBLIC_ADSENSE_CLIENT_ID in the environment; leave unset to disable AdSense.
 */
export const ADSENSE_CLIENT_ID =
  import.meta.env.PUBLIC_ADSENSE_CLIENT_ID ?? "";

/**
 * The same measurement ID is shared with nk4dev.github.io and other sites, so every event from
 * this site carries site_name with this value. Register "site_name" as an event-scoped custom
 * dimension in GA (Admin -> Custom definitions) to filter and compare by it in reports.
 */
export const GA_SITE_NAME = "nknighta.me";

/**
 * Small helper for the legal pages. Copy is stored once per language so the
 * Italian notice and its English translation cannot drift apart structurally.
 *
 * @typedef {{en: string, it: string}} Localized
 */

/**
 * @param {string} en
 * @param {string} it
 * @returns {Localized}
 */
export const t = (en, it) => ({ en, it });

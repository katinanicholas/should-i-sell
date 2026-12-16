/*
 * Public site configuration. Everything in this file is visible to anyone.
 * NEVER put API keys, passwords, or secrets here.
 *
 * Leave ENDPOINT_URL empty to run in TEST MODE: the quiz works, results show on screen,
 * and the page clearly says no email was sent.
 */
window.APP_CONFIG = {
  // Apps Script web app URL ending in /exec (see README, "Deploy the backend").
  ENDPOINT_URL: 'https://script.google.com/macros/s/AKfycbzdlFRjwVxGWr9bx4_qggwiMkGNu9zEOs50tUUXtNvUyT7Z4MyLPa7Q0vO63DP2N_I/exec',

  // Katina's Seller Strategy Session page.
  // Also set as SCHEDULING_URL in the backend Script Properties (used in emails).
  SCHEDULING_URL: 'https://calendly.com/katinabodden/seller-s-strategy-session',

  // Optional Cloudflare Turnstile bot check. Public site key only.
  // If set, TURNSTILE_SECRET must be set in the backend Script Properties.
  TURNSTILE_SITE_KEY: '',

  // After this many failed sends, offer to show results on screen anyway.
  RESULTS_ON_SCREEN_AFTER_FAILURES: 2,

  PRIVACY_URL: 'privacy.html',

  // MS Home Keys hub address for the "Back to MS Home Keys" button in the header.
  // Leave empty to hide the button (set it when mshomekeys.com is live).
  HUB_URL: '',

  // Footer and disclosure details. Confirm each before launch.
  AGENT_DISPLAY_NAME: 'Katina Bodden',
  AGENT_TITLE: 'REALTOR®',
  AGENT_LICENSED_NAME: 'Katina Bodden',
  LICENSE_STATE: 'Mississippi',
  LICENSE_NUMBER: 'S-58840',
  BROKERAGE_NAME: 'Epique Realty',
  BROKERAGE_ADDRESS: '520 Pass Rd Ste L, Gulfport, MS 39507',
  BROKERAGE_PHONE: '888.893.3537',
  AGENT_PHONE: '228.346.6781',
  AGENT_EMAIL: 'realbodden@gmail.com'
};

/**
 * TEST DATA — a sample menu modelled on Third Wave Coffee (India).
 *
 * Prices for the items marked * were taken from public delivery-app listings
 * (Swiggy, Nov 2026) and vary by outlet; the rest are representative
 * estimates. This is for local demos only — not an official menu, and not
 * affiliated with Third Wave Coffee. Replace before showing it publicly.
 *
 * It is written the way a café owner would paste it into "Import menu", and
 * is seeded through the same parser + enrichment pipeline.
 */
export const THIRD_WAVE_SAMPLE_MENU = `
Hot Coffee
Espresso ₹180
Americano ₹220
Cappuccino ₹249
Hot Latte ₹249
Flat White ₹259
Hot Toffee Nut Latte ₹389
Hot Hazelnut Latte ₹349
Mocha ₹299
Pour Over - single-origin coffee brewed by hand on a V60 ₹299

Cold Coffee
Classic Cold Brew ₹315
Citrus Orange Cold Brew ₹349
Lemon Cold Brew ₹349
Iced Latte ₹270
Iced French Vanilla Latte ₹370
Iced Spanish Latte ₹349
Espresso Tonic ₹299
Classic Cold Coffee ₹299
Hazelnut Frappe ₹349

Not Coffee
Iced Japanese Matcha Latte ₹320
Hot Chocolate ₹289
Masala Chai ₹199
Lychee Jasmine Iced Tea ₹279

Bakes & Desserts
Butter Croissant ₹199
Almond Croissant ₹249
Blueberry Cheesecake ₹349
Walnut Brownie ₹199
Banana Bread ₹179

Food
Chicken Pesto Sandwich ₹379
Paneer Tikka Sandwich ₹349
Mushroom Cheese Croissant Sandwich ₹329
Avocado Toast ₹369
Peri Peri Fries ₹199
`;

/** Representative opening-hours profile for the sample café. */
export const THIRD_WAVE_CAFE = {
  slug: 'third-wave-sample',
  name: 'Third Wave Coffee (sample menu)',
  tagline: 'Sample menu for testing · not an official listing.',
  location: '100 Feet Road, Indiranagar, Bengaluru',
  openHours: '8:00 am – 11:00 pm',
  nowPlaying: 'Indie acoustic · Café mix',
};

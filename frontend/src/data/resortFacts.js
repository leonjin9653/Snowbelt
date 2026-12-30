// The lasting facts about each hill, built into its page at /resorts/<slug> and read
// by the map's panel. Plain data, no React.
//
// slug, name, coordinates and the three URLs must match backend/db/seed.sql
// (resortFacts.test.js checks). Descriptions are our own words. Every fact in one has
// its source in the comment above it, and Leon checks each before it goes live.
// Blue Mountain and Horseshoe have no description: their terms limit how their site
// can be used (D10, D27), so nothing is drafted from it until they give permission.
// Places come from each hill's coordinates (OpenStreetMap). Run and lift counts come from snowbelt's own reading of each snow report on
// Dec 29, 2026 (terrain parks not counted as runs, D26).
//
// Optional fields:
//   checkedOn: '2027-01-05'  Leon checked every fact that day. This is what lets the page
//                            into search results and the sitemap (src/pages/head.js).
//   reportCollected: false   snowbelt has no adapter for this hill's snow report

const BLUE_MOUNTAIN_NOTE = 'snowbelt doesn’t show Blue Mountain’s snow report. See it on their site.'
const HORSESHOE_NOTE = 'snowbelt has paused Horseshoe’s snow report. See their site for today’s.'

export const RESORT_FACTS = [
  {
    slug: 'batawa',
    name: 'Batawa Ski Hill',
    area: 'Quinte West, near Trenton',
    // Source: https://en.wikipedia.org/wiki/Batawa_Ski_Hill (in Quinte West, just
    // outside Batawa; established in 1959 by employees of Bata Shoes; lighted night skiing)
    description:
      'A ski hill just outside the village of Batawa, started in 1959 by employees of the Bata shoe company. It has lit runs for night skiing.',
    latitude: 44.1655117,
    longitude: -77.5959706,
    websiteUrl: 'https://www.batawaskihill.com/',
    reportUrl: 'https://www.batawaskihill.com/',
    pricingUrl: 'https://www.batawaskihill.com/lift-tickets',
    reportCollected: false,
  },
  {
    slug: 'blue-mountain',
    name: 'Blue Mountain Resort',
    area: 'The Blue Mountains, near Collingwood',
    description: null,
    latitude: 44.5025586,
    longitude: -80.3127754,
    websiteUrl: 'https://www.bluemountain.ca/',
    reportUrl: 'https://www.bluemountain.ca/mountain/mountain-report',
    pricingUrl: 'https://www.bluemountain.ca/plan-your-trip/day-tickets/winter-lift-tickets',
    reportNote: BLUE_MOUNTAIN_NOTE,
  },
  {
    slug: 'boler',
    name: 'Boler Mountain',
    area: 'Byron, in west London',
    // Source: https://www.bolermountain.com/trailmap/ (15 runs, 4 lifts)
    description: 'A ski and snowboard hill inside the city of London. Its trail report lists 15 runs and 4 lifts.',
    latitude: 42.9431484,
    longitude: -81.3400044,
    websiteUrl: 'https://www.bolermountain.com/',
    reportUrl: 'https://www.bolermountain.com/trailmap/',
    pricingUrl: 'https://www.bolermountain.com/day-tickets/',
  },
  {
    slug: 'brimacombe',
    name: 'Brimacombe',
    area: 'Clarington, east of Oshawa',
    // Source: https://brimacombe.ca/at-the-brim/snow-conditions-and-trails/ (21 trails,
    // 6 lifts; separate day and night sessions)
    description:
      'A ski and snowboard hill in Clarington, north of Newcastle. Its trail report lists 21 runs and 6 lifts, with day and night sessions.',
    latitude: 44.0245037,
    longitude: -78.5780446,
    websiteUrl: 'https://brimacombe.ca/',
    reportUrl: 'https://brimacombe.ca/at-the-brim/snow-conditions-and-trails/',
    pricingUrl: 'https://brimacombe.ca/plan-your-visit/lift-tickets/',
  },
  {
    slug: 'chicopee',
    name: 'Chicopee',
    area: 'Kitchener',
    // Source: https://www.chicopee.ca/activity-report (14 trails, 6 lifts)
    description: 'A ski and snowboard hill on the east side of Kitchener. Its activity report lists 14 runs and 6 lifts.',
    latitude: 43.4339204,
    longitude: -80.4201711,
    websiteUrl: 'https://www.chicopee.ca/',
    reportUrl: 'https://www.chicopee.ca/activity-report',
    pricingUrl: 'https://www.chicopee.ca/plan-a-day',
  },
  {
    slug: 'dagmar',
    name: 'Dagmar Ski Resort',
    area: 'Uxbridge, north of Ajax',
    // Source: https://www.skidagmar.com/trailmap/ (14 runs not counting terrain parks, 6 lifts);
    // the distance to Lakeridge is from the two hills' coordinates below
    description:
      'A ski and snowboard hill in Uxbridge, about 2 km from Ski Lakeridge. Its trail map lists 14 runs, not counting terrain parks, and 6 lifts.',
    latitude: 44.0102663,
    longitude: -79.0583747,
    websiteUrl: 'https://www.skidagmar.com/',
    reportUrl: 'https://www.skidagmar.com/trailmap/',
    pricingUrl: 'https://www.skidagmar.com/alpine-rates/',
  },
  {
    slug: 'glen-eden',
    name: 'Glen Eden',
    area: 'Milton, in Kelso Conservation Area',
    // Source: https://gleneden.on.ca/at-glen-eden/slope-conditions/ (17 runs, 6 lifts);
    // location from OpenStreetMap (way 1254861406, inside Kelso Conservation Area)
    description:
      'A ski and snowboard hill in Kelso Conservation Area, near Milton. Its slope report lists 17 runs and 6 lifts.',
    latitude: 43.5040492,
    longitude: -79.9442483,
    websiteUrl: 'https://gleneden.on.ca/',
    reportUrl: 'https://gleneden.on.ca/at-glen-eden/slope-conditions/',
    pricingUrl: 'https://gleneden.on.ca/plan-your-visit/',
  },
  {
    slug: 'horseshoe',
    name: 'Horseshoe Resort',
    area: 'Oro-Medonte, north of Barrie',
    description: null,
    latitude: 44.5489673,
    longitude: -79.67367,
    websiteUrl: 'https://horseshoeresort.com/',
    reportUrl: 'https://horseshoeresort.com/ski-report-trails/',
    pricingUrl: 'https://horseshoeresort.com/ski/lift-ticket-and-rentals-pricing/',
    reportNote: HORSESHOE_NOTE,
  },
  {
    slug: 'lakeridge',
    name: 'Ski Lakeridge',
    area: 'Uxbridge, north of Whitby',
    // Source: https://ski-lakeridge.com/skiing-snowboarding/trail-status/ (22 runs, 3 lifts);
    // the distance to Dagmar is from the two hills' coordinates below
    description:
      'A ski and snowboard hill in Uxbridge, about 2 km from Dagmar. Its trail status page lists 22 runs and 3 lifts.',
    latitude: 44.029916,
    longitude: -79.0600163,
    websiteUrl: 'https://ski-lakeridge.com/',
    reportUrl: 'https://ski-lakeridge.com/skiing-snowboarding/trail-status/',
    pricingUrl: 'https://ski-lakeridge.com/skiing-snowboarding/hours-ticket-prices/',
  },
  {
    slug: 'moonstone',
    name: 'Mount St. Louis Moonstone',
    area: 'Oro-Medonte, north of Barrie',
    // Source: https://www.mountstlouis.com/status/ (37 slopes, 12 lifts)
    description:
      'A ski and snowboard resort near the village of Moonstone. Its status page lists 37 slopes and 12 lifts.',
    latitude: 44.6249198,
    longitude: -79.6725548,
    websiteUrl: 'https://www.mountstlouis.com/',
    reportUrl: 'https://www.mountstlouis.com/status/',
    pricingUrl: 'https://shop.mountstlouis.com/lift-tickets/',
  },
  {
    slug: 'sir-sams',
    name: "Sir Sam's Ski & Ride",
    area: 'Eagle Lake, Haliburton Highlands',
    // No source found yet for a description: its report page loads with JavaScript only
    description: null,
    latitude: 45.1277187,
    longitude: -78.4847944,
    websiteUrl: 'https://www.sirsams.ca/',
    reportUrl: 'https://www.sirsams.ca/winter/conditions',
    pricingUrl: 'https://www.sirsams.ca/winter/lift-tickets',
    reportCollected: false,
  },
  {
    slug: 'snow-valley',
    name: 'Snow Valley',
    area: 'Springwater, west of Barrie',
    // Source: https://www.skisnowvalley.com/plan/weather-webcams/print/ (21 runs, 8 lifts)
    description: 'A ski and snowboard hill just west of Barrie. Its conditions page lists 21 runs and 8 lifts.',
    latitude: 44.4100736,
    longitude: -79.7915655,
    websiteUrl: 'https://www.skisnowvalley.com/',
    reportUrl: 'https://www.skisnowvalley.com/plan/weather-webcams/print/',
    pricingUrl: 'https://skisnowvalley.resortstore.net/en/catalogue/categories/daily-lift-tickets_255/',
  },
]

const BY_SLUG = new Map(RESORT_FACTS.map((facts) => [facts.slug, facts]))

// The facts for one hill, or null for a slug snowbelt doesn't know
export function factsFor(slug) {
  return BY_SLUG.get(slug) ?? null
}

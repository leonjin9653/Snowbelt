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
//   trailMapUrl, webcamsUrl  links to the resort's own pages, never copies
//   visit                    posted hours and what the hill offers (D5), read by hand from the
//                            resort's site on `readOn`. `periods` are the dates the site posts
//                            hours for; the first one covering today is shown, so a single day
//                            goes before the weeks around it (lib/visitHours.js). On any other
//                            date the page links to their site. Only a hill that is open may have
//                            a usual week without dates. `offers` lists only what the site says
//                            it has.
//                            Blue Mountain and Horseshoe have none of these (D10, D27).
//   reportNote               why the page has no snow report, with a link to theirs: on hold
//                            (D10, D27), or snowbelt has no adapter for it yet

const BLUE_MOUNTAIN_NOTE = 'snowbelt doesn’t show Blue Mountain’s snow report. See it on their site.'
const HORSESHOE_NOTE = 'snowbelt has paused Horseshoe’s snow report. See their site for today’s.'
const BATAWA_NOTE = 'snowbelt doesn’t collect Batawa’s snow report. See it on their site.'
const SIR_SAMS_NOTE = 'snowbelt doesn’t collect Sir Sam’s snow report. See it on their site.'

export const RESORT_FACTS = [
  {
    slug: 'batawa',
    name: 'Batawa Ski Hill',
    checkedOn: '2027-01-01',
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
    trailMapUrl: 'https://www.batawaskihill.com/ski-map',
    // Hours: https://www.batawaskihill.com/directions-hours says they'll be posted closer to
    // opening day. Night: "Twilight" tickets 7-9 pm (lift-tickets). Parks: /ski-map.
    // Rentals and lessons: /ski-snowboard-rentals, /ski-snowboard-lessons
    visit: {
      periods: [],
      hoursUrl: 'https://www.batawaskihill.com/directions-hours',
      offers: ['night', 'park', 'rentals', 'lessons'],
      readOn: '2026-12-29',
    },
    reportNote: BATAWA_NOTE,
  },
  {
    slug: 'blue-mountain',
    name: 'Blue Mountain Resort',
    checkedOn: '2027-01-01',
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
    checkedOn: '2027-01-01',
    area: 'Byron, in west London',
    // Source: https://www.bolermountain.com/trailmap/ (15 runs, 4 lifts)
    description: 'A ski and snowboard hill inside the city of London. Its trail report lists 15 runs and 4 lifts.',
    latitude: 42.9431484,
    longitude: -81.3400044,
    websiteUrl: 'https://www.bolermountain.com/',
    reportUrl: 'https://www.bolermountain.com/trailmap/',
    pricingUrl: 'https://www.bolermountain.com/day-tickets/',
    trailMapUrl: 'https://www.bolermountain.com/trailmap-2/',
    webcamsUrl: 'https://www.bolermountain.com/webcam/',
    // Hours: the dated list on https://www.bolermountain.com/hours-of-operation/, January 2 to
    // 30. It skips every Thursday without saying why. The weekly table lower down that page
    // disagrees with the list and looks like last season's. Night: open to 9:30 pm.
    // Park: lift and trail list on /trailmap-2/. Tubing: /tubing/ (closed all January).
    // Rentals: /day-tickets/. Lessons: /private-lessons/
    visit: {
      periods: [
        { from: '2027-01-02', until: '2027-01-02', hours: [['Today', '10 am to 9:30 pm']] },
        { from: '2027-01-03', until: '2027-01-03', hours: [['Today', '10 am to 7 pm']] },
        { from: '2027-01-04', until: '2027-01-04', hours: [['Today', '11 am to 9:30 pm']] },
        {
          from: '2027-01-05',
          until: '2027-01-30',
          hours: [
            ['Monday to Wednesday', '9:30 am to 9:30 pm'],
            ['Thursday', 'Not posted'],
            ['Friday', '9:30 am to 9:30 pm'],
            ['Saturday', '8:30 am to 9:30 pm'],
            ['Sunday', '8:30 am to 7 pm'],
          ],
        },
      ],
      hoursUrl: 'https://www.bolermountain.com/hours-of-operation/',
      offers: ['night', 'park', 'tubing', 'rentals', 'lessons'],
      readOn: '2027-01-01',
    },
  },
  {
    slug: 'brimacombe',
    name: 'Brimacombe',
    checkedOn: '2027-01-01',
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
    webcamsUrl: 'https://brimacombe.ca/webcams-2/',
    // Hours: https://brimacombe.ca/contact-us/ (Saturday nights start January 9), and the home
    // page for the opening weekend, January 2 and 3. The week has no dates on
    // their page, so it's the usual week. Night: open to 9:30 pm. Parks: Vault and
    // Piggy Bank on the snow report. Rentals and lessons: /plan-your-visit/rentals/, /snow-school/
    visit: {
      periods: [
        { from: '2027-01-02', until: '2027-01-03', hours: [['Every day', '9 am to 4:30 pm']] },
        {
          hours: [
            ['Monday', '9 am to 9:30 pm'],
            ['Tuesday', 'Closed'],
            ['Wednesday to Saturday', '9 am to 9:30 pm'],
            ['Sunday', '9 am to 4:30 pm'],
          ],
        },
      ],
      hoursUrl: 'https://brimacombe.ca/contact-us/',
      offers: ['night', 'park', 'rentals', 'lessons'],
      readOn: '2027-01-01',
    },
  },
  {
    slug: 'chicopee',
    name: 'Chicopee',
    checkedOn: '2027-01-01',
    area: 'Kitchener',
    // Source: https://www.chicopee.ca/activity-report (14 trails, 6 lifts)
    description: 'A ski and snowboard hill on the east side of Kitchener. Its activity report lists 14 runs and 6 lifts.',
    latitude: 43.4339204,
    longitude: -80.4201711,
    websiteUrl: 'https://www.chicopee.ca/',
    reportUrl: 'https://www.chicopee.ca/activity-report',
    pricingUrl: 'https://www.chicopee.ca/plan-a-day',
    trailMapUrl: 'https://www.chicopee.ca/trail-maps',
    webcamsUrl: 'https://www.chicopee.ca/hill-cameras',
    // Hours: none yet. https://www.chicopee.ca/contact says "Temporarily Closed" under "Lift
    // Hours", and the hill hasn't opened this season. Night tickets and rentals: /plan-a-day.
    // Park: "Freestyle Park" on /activity-report. Lessons: /lessons
    visit: {
      periods: [],
      hoursUrl: 'https://www.chicopee.ca/contact',
      offers: ['night', 'park', 'rentals', 'lessons'],
      readOn: '2027-01-01',
    },
  },
  {
    slug: 'dagmar',
    name: 'Dagmar Ski Resort',
    checkedOn: '2027-01-01',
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
    // Hours: the home page lists only Dec 27 to Jan 2, so there's no usual week to give yet.
    // Night tickets (4-9:30 pm) and rentals: /alpine-rates/. Park: /terrain-park/.
    // Lessons: /my-snow-school/
    visit: {
      periods: [],
      hoursUrl: 'https://www.skidagmar.com/',
      offers: ['night', 'park', 'rentals', 'lessons'],
      readOn: '2026-12-29',
    },
  },
  {
    slug: 'glen-eden',
    name: 'Glen Eden',
    checkedOn: '2027-01-01',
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
    webcamsUrl: 'https://gleneden.on.ca/live-view/',
    // Hours: none yet. https://gleneden.on.ca/plan-your-visit/ says the hill "remains closed for
    // the season" until the weather lets it open. Its "Regular Hours" there were 8:30 am to
    // 9:30 pm every day. Rentals: same page. Night: those regular hours. Park: listed on the slope report. Lessons: /snow-school/
    visit: {
      periods: [],
      hoursUrl: 'https://gleneden.on.ca/plan-your-visit/',
      offers: ['night', 'park', 'rentals', 'lessons'],
      readOn: '2027-01-01',
    },
  },
  {
    slug: 'horseshoe',
    name: 'Horseshoe Resort',
    checkedOn: '2027-01-01',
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
    checkedOn: '2027-01-01',
    area: 'Uxbridge, north of Whitby',
    // Source: https://ski-lakeridge.com/skiing-snowboarding/trail-status/ (22 rows, which
    // include a terrain park and a tube park, and 3 lifts);
    // the distance to Dagmar is from the two hills' coordinates below
    description:
      'A ski and snowboard hill in Uxbridge, about 2 km from Dagmar. Its trail status page lists 22 trails and parks, and 3 lifts.',
    latitude: 44.029916,
    longitude: -79.0600163,
    websiteUrl: 'https://ski-lakeridge.com/',
    reportUrl: 'https://ski-lakeridge.com/skiing-snowboarding/trail-status/',
    pricingUrl: 'https://ski-lakeridge.com/skiing-snowboarding/hours-ticket-prices/',
    trailMapUrl: 'https://ski-lakeridge.com/skiing-snowboarding/trail-map/',
    // Hours: the dated list on /skiing-snowboarding/hours-ticket-prices/, which ends on
    // January 30 ("More dates will be posted"). Night: open to 9:30 pm. Park, rentals and
    // lessons: pages under /skiing-snowboarding/. Tubing: /snow-tubing/ (opening day not set)
    visit: {
      periods: [
        { from: '2027-01-01', until: '2027-01-01', hours: [['Today', '10 am to 9:30 pm']] },
        { from: '2027-01-02', until: '2027-01-03', hours: [['Every day', '9 am to 9:30 pm']] },
        { from: '2027-01-04', until: '2027-01-04', hours: [['Today', 'Closed']] },
        { from: '2027-01-05', until: '2027-01-30', hours: [['Every day', '9 am to 9:30 pm']] },
      ],
      hoursUrl: 'https://ski-lakeridge.com/skiing-snowboarding/hours-ticket-prices/',
      offers: ['night', 'park', 'tubing', 'rentals', 'lessons'],
      readOn: '2027-01-01',
    },
  },
  {
    slug: 'moonstone',
    name: 'Mount St. Louis Moonstone',
    checkedOn: '2027-01-01',
    area: 'Oro-Medonte, north of Barrie',
    // Source: https://www.mountstlouis.com/status/ (37 slopes, 12 lifts)
    description:
      'A ski and snowboard resort near the village of Moonstone. Its status page lists 37 slopes and 12 lifts.',
    latitude: 44.6249198,
    longitude: -79.6725548,
    websiteUrl: 'https://www.mountstlouis.com/',
    reportUrl: 'https://www.mountstlouis.com/status/',
    pricingUrl: 'https://shop.mountstlouis.com/lift-tickets/',
    trailMapUrl: 'https://mountstlouis.com/pdf/MSLM-Trail-Guide.pdf',
    webcamsUrl: 'https://www.mountstlouis.com/webcams/',
    // Hours: the home page gives the next 7 days, read January 1, so there's no usual week to
    // give yet. Night: open to 9 pm. "2 Terrain Parks": home page.
    // No tubing: /faq/. Rentals and lessons: shop.mountstlouis.com
    visit: {
      periods: [
        { from: '2027-01-01', until: '2027-01-03', hours: [['Every day', '9 am to 9 pm']] },
        { from: '2027-01-04', until: '2027-01-05', hours: [['Every day', '9 am to 4 pm']] },
        { from: '2027-01-06', until: '2027-01-07', hours: [['Every day', '9 am to 9 pm']] },
      ],
      hoursUrl: 'https://www.mountstlouis.com/',
      offers: ['night', 'park', 'rentals', 'lessons'],
      noTubing: true,
      readOn: '2027-01-01',
    },
  },
  {
    slug: 'sir-sams',
    name: "Sir Sam's Ski & Ride",
    checkedOn: '2027-01-01',
    area: 'Eagle Lake, Haliburton Highlands',
    // No description written yet. Its report is on /resort-information; /winter/conditions
    // has no report on it
    description: null,
    latitude: 45.1277187,
    longitude: -78.4847944,
    websiteUrl: 'https://www.sirsams.ca/',
    reportUrl: 'https://www.sirsams.ca/resort-information',
    pricingUrl: 'https://www.sirsams.ca/winter/lift-tickets',
    webcamsUrl: 'https://www.sirsams.ca/resort-information',
    // Hours: the dated list on https://www.sirsams.ca/contact, to the end of March Break.
    // Park: "Terrain park" on /resort-information.
    // Rentals and lessons: /winter/rentals, /winter/snow-school. The map and webcams are
    // both on /resort-information
    visit: {
      periods: [
        { from: '2026-12-31', until: '2027-01-03', hours: [['Every day', '9 am to 4:30 pm']] },
        { from: '2027-01-04', until: '2027-01-05', hours: [['Today', 'Closed']] },
        { from: '2027-02-15', until: '2027-02-15', hours: [['Today (Family Day)', '9 am to 4:30 pm']] },
        {
          from: '2027-01-06',
          until: '2027-03-13',
          hours: [
            ['Tuesday to Friday', '9:30 am to 4 pm'],
            ['Saturday and Sunday', '9 am to 4:30 pm'],
            ['Monday', 'Closed'],
          ],
        },
        { from: '2027-03-14', until: '2027-03-21', hours: [['Every day', '9 am to 4:30 pm']] },
      ],
      hoursUrl: 'https://www.sirsams.ca/contact',
      offers: ['park', 'rentals', 'lessons'],
      readOn: '2027-01-01',
    },
    reportNote: SIR_SAMS_NOTE,
  },
  {
    slug: 'snow-valley',
    name: 'Snow Valley',
    checkedOn: '2027-01-01',
    area: 'Springwater, west of Barrie',
    // Source: https://www.skisnowvalley.com/plan/weather-webcams/print/ (21 runs, 8 lifts)
    description: 'A ski and snowboard hill just west of Barrie. Its conditions page lists 21 runs and 8 lifts.',
    latitude: 44.4100736,
    longitude: -79.7915655,
    websiteUrl: 'https://www.skisnowvalley.com/',
    reportUrl: 'https://www.skisnowvalley.com/plan/weather-webcams/print/',
    pricingUrl: 'https://skisnowvalley.resortstore.net/en/catalogue/categories/daily-lift-tickets_255/',
    webcamsUrl: 'https://www.skisnowvalley.com/plan/weather-webcams/',
    // Hours: https://www.skisnowvalley.com/about/ says 9 am-9 pm all week, but /about/faq/ says
    // Mondays end at 4 pm, so Monday's closing time is left open. Night: open to 9 pm.
    // Park and tubing: /about/. Rentals and lessons: /plan/ski-snowboard/, /learn-to-ski/
    visit: {
      periods: [
        {
          hours: [
            ['Tuesday to Sunday', '9 am to 9 pm'],
            ['Monday', 'From 9 am; closing time varies'],
          ],
        },
      ],
      hoursUrl: 'https://www.skisnowvalley.com/about/',
      offers: ['night', 'park', 'tubing', 'rentals', 'lessons'],
      readOn: '2027-01-01',
    },
  },
]

const BY_SLUG = new Map(RESORT_FACTS.map((facts) => [facts.slug, facts]))

// The facts for one hill, or null for a slug snowbelt doesn't know
export function factsFor(slug) {
  return BY_SLUG.get(slug) ?? null
}

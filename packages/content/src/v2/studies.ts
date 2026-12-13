/**
 * Scenario library for the v2 question bank.
 *
 * Each scenario is a hand-written study context: who did the research, what they
 * studied, how each quantity was measured, and (where relevant) the mechanism a
 * hypothesis rests on. Researchers, places and numbers are INVENTED; numbers are
 * generated per question and every answer is re-derived from them.
 */

/** A numeric quantity measured in a study. */
export interface Meas {
  /** noun phrase used in sentences ("fish density") */
  s: string;
  /** column header / axis label */
  label: string;
  /** appended to values in sentences (" fish per 100 m²", "%") */
  suffix: string;
  lo: number;
  hi: number;
  /** one sentence defining how it was measured */
  def: string;
  /** meaningful to compare across years */
  time?: boolean;
}

/** Entities (sites, routes, schools...) measured on several quantities. */
export interface EntStudy {
  id: string;
  /** "Hydrologist Daniel Okoye" */
  who: string;
  /** "Okoye" */
  sur: string;
  /** "river stretches" / "river stretch" */
  kind: string;
  one: string;
  ents: string[];
  /** two sentences: why the research matters and what was done; no numbers */
  intro: string;
  m: [Meas, Meas, Meas];
  /** hypothesis: measure x tends to raise (sign 1) or lower (sign -1) measure y, because... */
  mech: { x: 0 | 1 | 2; y: 0 | 1 | 2; sign: 1 | -1; because: string };
}

const M = (s: string, label: string, suffix: string, lo: number, hi: number, def: string, time = false): Meas =>
  ({ s, label, suffix, lo, hi, def, time });

export const ENT: EntStudy[] = [
  {
    id: "rivers", who: "Hydrologist Daniel Okoye", sur: "Okoye", kind: "river stretches", one: "river stretch",
    ents: ["Upper Mill", "Stony Run", "Lower Falls", "Birch Bend", "Quarry Reach", "Fox Narrows", "Long Pool"],
    intro: "Hydrologist Daniel Okoye studies how water conditions shape the fish communities of small rivers. Over one summer, he and his team surveyed several stretches of a single river system, returning to each stretch at the same time of day so that their measurements could be compared fairly.",
    m: [
      M("fish density", "Fish density (fish per 100 m²)", " fish per 100 m²", 6, 70, "Fish density was estimated by counting the fish caught in a 100-square-meter section of each stretch during a standard survey.", true),
      M("water clarity", "Water clarity (cm)", " cm", 30, 200, "Water clarity was recorded as the depth, in centimeters, at which a black-and-white disk lowered into the water disappeared from view, so larger values indicate clearer water.", true),
      M("dissolved oxygen", "Dissolved oxygen (mg/L)", " mg/L", 4, 12, "Dissolved oxygen, the oxygen available to aquatic animals, was measured in milligrams per liter of water."),
    ],
    mech: { x: 1, y: 0, sign: 1, because: "clearer water lets more sunlight reach the underwater plants that young fish use for shelter" },
  },
  {
    id: "orchards", who: "Agronomist Tomás Rivera", sur: "Rivera", kind: "orchards", one: "orchard",
    ents: ["Hillcrest", "Brookside", "Sandy Ridge", "Maple Hollow", "Stonegate", "Larkspur", "Fairview"],
    intro: "Agronomist Tomás Rivera investigates why apple harvests can differ so much among neighboring orchards. During one growing season, he collected data from orchards in a single valley whose soils and weather are similar, so that differences in management would stand out.",
    m: [
      M("yield per tree", "Yield per tree (kg)", " kg", 40, 180, "Yield per tree is the average mass of apples, in kilograms, harvested from each tree in the orchard.", true),
      M("pollinator visit rate", "Pollinator visits (per hour)", " visits per hour", 5, 60, "The pollinator visit rate is the number of bees and other insects observed landing on blossoms during one hour of flowering."),
      M("average tree age", "Average tree age (years)", " years", 4, 30, "Tree age is the average age, in years, of the trees in the orchard."),
    ],
    mech: { x: 1, y: 0, sign: 1, because: "blossoms that receive more visits are more likely to be fully pollinated and to develop into fruit" },
  },
  {
    id: "wetlands", who: "Ecologist Priya Nair", sur: "Nair", kind: "wetlands", one: "wetland",
    ents: ["Cedar Marsh", "Heron Bog", "Willow Fen", "Otter Pond", "Reed Basin", "Alder Swamp", "Moss Flats"],
    intro: "Ecologist Priya Nair studies how runoff from nearby farms affects the wetlands that migrating birds depend on. During one spring migration, she and her colleagues sampled the water and surveyed the birds at wetlands within a single river basin.",
    m: [
      M("nitrate concentration", "Nitrate (mg/L)", " mg/L", 2, 19, "Nitrate, a nutrient found in fertilizer runoff, was measured in milligrams per liter of water.", true),
      M("bird species count", "Bird species (count)", " species", 12, 60, "The bird species count is the count of different species observed during three morning surveys.", true),
      M("open-water area", "Open water (hectares)", " hectares", 3, 40, "Open-water area is the surface area, in hectares, not covered by reeds or other plants."),
    ],
    mech: { x: 0, y: 1, sign: -1, because: "high nutrient levels fuel algae blooms that crowd out the plants and insects many birds feed on" },
  },
  {
    id: "solar", who: "Energy analyst Kwame Mensah", sur: "Mensah", kind: "solar farms", one: "solar farm",
    ents: ["Mesa Verde", "Dune Crest", "Sun Valley", "Red Plains", "Salt Flat", "High Desert", "Canyon Edge"],
    intro: "Energy analyst Kwame Mensah examines why solar farms in the same desert region produce different amounts of electricity from identical panels. For one year, he gathered operating records from farms that installed the same panel model.",
    m: [
      M("output per panel", "Output per panel (kWh)", " kWh", 280, 460, "Output per panel is the electricity, in kilowatt-hours, that an average panel produced over the year.", true),
      M("cleaning frequency", "Cleanings per year", " cleanings per year", 2, 24, "Cleaning frequency is the number of times per year that crews washed dust from the panels."),
      M("average panel age", "Average panel age (years)", " years", 1, 14, "Panel age is the average number of years the farm's panels had been in service."),
    ],
    mech: { x: 1, y: 0, sign: 1, because: "dust that settles on panels blocks part of the sunlight they would otherwise absorb" },
  },
  {
    id: "buses", who: "Transit researcher Aisha Rahman", sur: "Rahman", kind: "bus routes", one: "bus route",
    ents: ["Route 4", "Route 9", "Route 12", "Route 17", "Route 21", "Route 30", "Route 44"],
    intro: "Transit researcher Aisha Rahman studies what makes city buses arrive on schedule. Working with one city's transit agency, she compiled six months of records for routes that run through similar traffic during the same hours.",
    m: [
      M("on-time arrival rate", "On-time arrivals (%)", "%", 58, 97, "The on-time arrival rate is the percentage of stops at which the bus arrived no more than two minutes late.", true),
      M("average stop spacing", "Average stop spacing (m)", " meters", 200, 600, "Average stop spacing is the typical distance, in meters, between one stop and the next on the route."),
      M("daily ridership", "Daily riders (thousands)", " thousand riders", 4, 46, "Daily ridership is the average number of passengers, in thousands, who boarded the route each weekday.", true),
    ],
    mech: { x: 1, y: 0, sign: 1, because: "buses on routes with more widely spaced stops spend less time pulling over and merging back into traffic" },
  },
  {
    id: "reefs", who: "Marine biologist Lucas Ferreira", sur: "Ferreira", kind: "reef sites", one: "reef site",
    ents: ["Coral Gate", "Blue Shelf", "Sandbar Edge", "Turtle Wall", "Anchor Point", "Lagoon Rim", "Deep Step"],
    intro: "Marine biologist Lucas Ferreira studies how the condition of a coral reef affects the fish that live there. He and his dive team surveyed several sites along one stretch of coastline, following the same underwater route at each site.",
    m: [
      M("live coral cover", "Live coral cover (%)", "%", 12, 82, "Live coral cover is the percentage of the seafloor along the survey route that was covered by living coral.", true),
      M("fish species count", "Fish species (count)", " species", 14, 66, "The fish species count is the count of different species the divers recorded along the route.", true),
      M("water depth", "Depth (m)", " meters", 4, 30, "Depth is the average depth, in meters, of the survey route."),
    ],
    mech: { x: 0, y: 1, sign: 1, because: "living coral provides the crevices and food sources that many reef fish rely on" },
  },
  {
    id: "classes", who: "Education researcher Noor Aziz", sur: "Aziz", kind: "ninth-grade classes", one: "class",
    ents: ["Class A", "Class B", "Class C", "Class D", "Class E", "Class F", "Class G"],
    intro: "Education researcher Noor Aziz studies how independent reading relates to vocabulary growth in high school. Over one semester, she collected reading logs and vocabulary test results from ninth-grade classes at schools in the same district that use the same English curriculum.",
    m: [
      M("weekly reading time", "Weekly reading time (hours)", " hours", 1, 9, "Weekly reading time is the average number of hours students reported reading on their own each week."),
      M("vocabulary score", "Vocabulary score (points)", " points", 40, 95, "The vocabulary score is the class average on a 100-point test given at the end of the semester.", true),
      M("class size", "Class size (students)", " students", 14, 32, "Class size is the number of students enrolled in the class."),
    ],
    mech: { x: 0, y: 1, sign: 1, because: "students who read more encounter more unfamiliar words in context" },
  },
  {
    id: "parks", who: "Urban ecologist Omar Haddad", sur: "Haddad", kind: "city parks", one: "park",
    ents: ["Elm Commons", "Harbor Green", "Linden Square", "Mill Park", "Union Field", "Rosewood", "Kettle Gardens"],
    intro: "Urban ecologist Omar Haddad studies how trees can help cities cope with extreme heat. On the hottest afternoon of one summer, he and a team of volunteers took measurements in parks across a single city.",
    m: [
      M("tree canopy cover", "Tree canopy (%)", "%", 8, 72, "Tree canopy cover is the percentage of the park's area shaded by tree branches and leaves when viewed from above.", true),
      M("ground surface temperature", "Surface temperature (°C)", "°C", 28, 47, "Ground surface temperature is the average temperature, in degrees Celsius, of paths and lawns measured with an infrared thermometer.", true),
      M("daily visitor count", "Daily visitors", " visitors", 150, 2400, "The daily visitor count is the number of people who entered the park that day."),
    ],
    mech: { x: 0, y: 1, sign: -1, because: "shade from trees keeps paths and lawns from absorbing as much of the sun's heat" },
  },
  {
    id: "greenhouses", who: "Plant scientist Yuki Matsuda", sur: "Matsuda", kind: "greenhouses", one: "greenhouse",
    ents: ["North House", "South House", "Glass Row", "Tunnel One", "Tunnel Two", "Dome House", "Garden Annex"],
    intro: "Plant scientist Yuki Matsuda studies how growing conditions affect tomato harvests. For one season, she grew the same tomato variety in several greenhouses at a research farm, giving every plant the same soil and fertilizer.",
    m: [
      M("yield per plant", "Yield per plant (kg)", " kg", 2, 12, "Yield per plant is the average mass, in kilograms, of tomatoes harvested from each plant.", true),
      M("daily light exposure", "Daily light (hours)", " hours", 8, 16, "Daily light exposure is the average number of hours each day that the plants received direct or supplemental light."),
      M("average humidity", "Humidity (%)", "%", 45, 90, "Average humidity is the percentage of moisture in the greenhouse air, averaged over the season."),
    ],
    mech: { x: 1, y: 0, sign: 1, because: "more hours of light allow the plants to carry out more photosynthesis" },
  },
  {
    id: "lakes", who: "Limnologist Grace Okonkwo", sur: "Okonkwo", kind: "lakes", one: "lake",
    ents: ["Lake Aster", "Lake Briar", "Lake Corvin", "Lake Dunmore", "Lake Elston", "Lake Fenwick", "Lake Garnet"],
    intro: "Limnologist Grace Okonkwo studies why some freshwater lakes turn green with algae each summer while others stay clear. In late July, she and her students sampled lakes of similar size and depth within one county.",
    m: [
      M("phosphorus concentration", "Phosphorus (µg/L)", " µg/L", 5, 80, "Phosphorus, a nutrient carried into lakes by runoff, was measured in micrograms per liter of water.", true),
      M("algae concentration", "Algae (µg/L)", " µg/L", 3, 58, "Algae concentration was estimated from the amount of chlorophyll, in micrograms per liter, in water samples.", true),
      M("maximum depth", "Maximum depth (m)", " meters", 6, 40, "Maximum depth is the depth, in meters, of the lake's deepest point."),
    ],
    mech: { x: 0, y: 1, sign: 1, because: "phosphorus is the nutrient that most often limits algae growth in freshwater" },
  },
  {
    id: "apiaries", who: "Entomologist Sofia Lindqvist", sur: "Lindqvist", kind: "apiaries", one: "apiary",
    ents: ["Clover Field", "Pine Ridge", "Meadowbrook", "Cliffside", "Orchard Row", "Lakeshore", "Heather Hill"],
    intro: "Entomologist Sofia Lindqvist studies how the landscape around a beehive affects how much honey the bees produce. For one season, she worked with beekeepers who manage apiaries in a single farming region and who all use the same type of hive.",
    m: [
      M("honey yield per hive", "Honey per hive (kg)", " kg", 12, 48, "Honey yield is the average mass, in kilograms, of honey harvested from each hive.", true),
      M("flowering plant species count", "Flowering species within 2 km", " species", 8, 60, "The flowering plant species count is the count of species found blooming within two kilometers of the apiary."),
      M("average colony size", "Colony size (thousand bees)", " thousand bees", 20, 70, "Colony size is the estimated number of bees, in thousands, living in a typical hive."),
    ],
    mech: { x: 1, y: 0, sign: 1, because: "a greater variety of flowers gives bees nectar across more of the season" },
  },
  {
    id: "coffee", who: "Agricultural economist Ibrahim Yusuf", sur: "Yusuf", kind: "coffee farms", one: "coffee farm",
    ents: ["Finca Alta", "Rio Verde", "Monte Claro", "San Luis", "La Cumbre", "El Mirador", "Casa Piedra"],
    intro: "Agricultural economist Ibrahim Yusuf studies why coffee from some farms sells for far more than coffee from others. He gathered harvest records and tasting results from farms in one mountain region that grow the same coffee variety.",
    m: [
      M("farm elevation", "Elevation (m)", " meters", 900, 2000, "Farm elevation is the height, in meters above sea level, of the farm's main growing area."),
      M("cup quality score", "Cup quality (points)", " points", 70, 92, "The cup quality score is the average rating, out of 100 points, given by trained tasters.", true),
      M("yield per hectare", "Yield (kg per hectare)", " kg per hectare", 600, 1900, "Yield is the mass of coffee beans, in kilograms, harvested from each hectare.", true),
    ],
    mech: { x: 0, y: 1, sign: 1, because: "cooler temperatures at higher elevations slow the ripening of coffee cherries, allowing more flavor compounds to develop" },
  },
];

/** Groups (regions, age bands...) with the percentage share of three categories. */
export interface ShareStudy {
  id: string;
  who: string;
  sur: string;
  /** e.g. "Neighborhood" */
  groupLabel: string;
  /** plural used in sentences: "neighborhoods" */
  groupsNoun: string;
  groups: string[];
  intro: string;
  /** what the shares are of: "commuting trips" */
  of: string;
  cats: { key: string; name: string; def: string }[];
  /** plural noun for raw counts in this study ("trips"); absent when counts are not meaningful */
  count?: string;
  /** preposition before a group name: "in Harborview", "among 18- to 24-year-olds" */
  prep?: "in" | "in the" | "among";
}

export const SHARE: ShareStudy[] = [
  {
    id: "commutes", who: "Urban planner Mei Tanaka", sur: "Tanaka", groupLabel: "District", groupsNoun: "districts",
    groups: ["Harborview", "Old Town", "Riverside", "Northgate", "Eastfield", "Westbrook"],
    intro: "Urban planner Mei Tanaka analyzed a citywide travel survey to learn how residents of different districts get to work or school. Each surveyed resident recorded every trip taken over one week, and Tanaka's team sorted the trips by the main way the traveler got there.",
    of: "commuting trips", count: "trips",
    cats: [
      { key: "car", name: "driving", def: "trips taken mainly by car" },
      { key: "transit", name: "public transit", def: "trips taken mainly by bus or train" },
      { key: "active", name: "walking or cycling", def: "trips made entirely on foot or by bicycle" },
    ],
  },
  {
    id: "energyuse", who: "Energy researcher Lena Hoffmann", sur: "Hoffmann", groupLabel: "Climate zone", groupsNoun: "climate zones",
    groups: ["Coastal zone", "Valley zone", "Foothills zone", "High Plains zone", "Desert zone", "Mountain zone"], prep: "in the",
    intro: "Energy researcher Lena Hoffmann studied how households in different climates use energy. Using a year of utility data from households in a single country, her team divided each household's energy use into three categories according to what the energy was used for.",
    of: "household energy use", count: "megawatt-hours",
    cats: [
      { key: "heat", name: "heating and cooling", def: "energy used to warm or cool indoor air" },
      { key: "water", name: "water heating", def: "energy used to heat water for washing and bathing" },
      { key: "appl", name: "appliances and lighting", def: "energy used by lights, refrigerators, electronics, and other devices" },
    ],
  },
  {
    id: "loans", who: "Librarian Grace Liu", sur: "Liu", groupLabel: "Age group", groupsNoun: "age groups",
    groups: ["13- to 17-year-olds", "18- to 24-year-olds", "25- to 34-year-olds", "35- to 49-year-olds", "50- to 64-year-olds", "people 65 and older"], prep: "among",
    intro: "Librarian Grace Liu analyzed one year of borrowing records from a county library system to plan the next year's purchases. Her team sorted every loan by the borrower's age group and by the format of the item borrowed.",
    of: "loans", count: "loans",
    cats: [
      { key: "print", name: "print books", def: "physical books" },
      { key: "ebook", name: "e-books", def: "books read on a phone, tablet, or e-reader" },
      { key: "audio", name: "audiobooks", def: "recorded readings of books" },
    ],
  },
  {
    id: "protein", who: "Nutrition scientist Ama Owusu", sur: "Owusu", groupLabel: "Region", groupsNoun: "regions",
    groups: ["Northern region", "Central region", "Lakes region", "Southern region", "Coastal region", "Highland region"], prep: "in the",
    intro: "Nutrition scientist Ama Owusu studied where people in different regions of one country get the protein in their diets. Her team analyzed food diaries kept for two weeks by adults in each region and grouped every protein source into one of three categories.",
    of: "dietary protein",
    cats: [
      { key: "plant", name: "plant-based foods", def: "beans, grains, nuts, and other plant foods" },
      { key: "meat", name: "meat and fish", def: "all meat, poultry, and seafood" },
      { key: "dairy", name: "dairy and eggs", def: "milk, cheese, yogurt, and eggs" },
    ],
  },
  {
    id: "waste", who: "Environmental engineer Rafael Gómez", sur: "Gómez", groupLabel: "Neighborhood", groupsNoun: "neighborhoods",
    groups: ["Ash Grove", "Bayside", "Cedar Hill", "Dockside", "Elm Park", "Fairmont"],
    intro: "Environmental engineer Rafael Gómez studied what households throw away so that his city could plan new composting and recycling programs. For one week, his team sorted samples of household trash from several neighborhoods and weighed each type of material.",
    of: "household waste", count: "kilograms",
    cats: [
      { key: "food", name: "food scraps", def: "leftover food and food preparation waste" },
      { key: "paper", name: "paper and cardboard", def: "newspapers, packaging, and other paper products" },
      { key: "plastic", name: "plastics", def: "bottles, bags, wrappers, and other plastic items" },
    ],
  },
  {
    id: "afterschool", who: "Sociologist Hye-jin Park", sur: "Park", groupLabel: "Grade", groupsNoun: "grades",
    groups: ["Grade 7", "Grade 8", "Grade 9", "Grade 10", "Grade 11", "Grade 12"],
    intro: "Sociologist Hye-jin Park studied how students spend their time after school as they move through middle and high school. Students at schools in one region kept a time diary for one school week, and Park's team grouped the after-school hours into three types of activity.",
    of: "after-school time", count: "hours",
    cats: [
      { key: "homework", name: "homework", def: "assignments and studying for school" },
      { key: "activities", name: "organized activities", def: "sports, clubs, music lessons, and part-time jobs" },
      { key: "leisure", name: "screen leisure", def: "games, videos, and social media used for fun" },
    ],
  },
  {
    id: "electricity", who: "Energy economist Ji-woo Han", sur: "Han", groupLabel: "Province", groupsNoun: "provinces",
    groups: ["Calder", "Marisol", "Brenton", "Ostrava", "Pell", "Vantor"],
    intro: "Energy economist Ji-woo Han compared how the provinces of one country generate their electricity. Using a year of grid records, her team classified each unit of electricity by the type of power plant that produced it.",
    of: "electricity generated", count: "gigawatt-hours",
    cats: [
      { key: "renew", name: "renewable sources", def: "wind, solar, and hydroelectric power" },
      { key: "gas", name: "natural gas", def: "power plants that burn natural gas" },
      { key: "coal", name: "coal", def: "power plants that burn coal" },
    ],
  },
  {
    id: "news", who: "Media researcher Daniel Brooks", sur: "Brooks", groupLabel: "Age group", groupsNoun: "age groups",
    groups: ["14- to 17-year-olds", "18- to 24-year-olds", "25- to 34-year-olds", "35- to 49-year-olds", "50- to 64-year-olds", "people 65 and older"], prep: "among",
    intro: "Media researcher Daniel Brooks surveyed people in one state about where they get news. Each respondent kept a log of every news story they read, watched, or heard during one week, and Brooks' team classified each story by the medium through which the respondent encountered it.",
    of: "news stories encountered", count: "stories",
    cats: [
      { key: "online", name: "online sources", def: "websites, apps, and social media" },
      { key: "tv", name: "television", def: "broadcast and cable news programs" },
      { key: "radio", name: "print and radio", def: "newspapers, magazines, and radio broadcasts" },
    ],
  },
];

/** Several series measured over a run of years. */
export interface SeriesStudy {
  id: string;
  who: string;
  sur: string;
  intro: string;
  /** what is plotted: "monthly bike-share trips" */
  measure: string;
  yLabel: string;
  suffix: string;
  lo: number;
  hi: number;
  def: string;
  years: number[];
  series: { key: string; name: string }[];
  /** one sentence on how the data were collected or checked */
  method: string;
}

const yrs = (a: number, b: number, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, k) => a + k * step);

export const SERIES: SeriesStudy[] = [
  {
    id: "bikeshare", who: "Transportation analyst Elena Marchetti", sur: "Marchetti",
    intro: "Transportation analyst Elena Marchetti tracked the growth of bike-share programs in three mid-sized cities that launched their programs at about the same time. Each city reported the number of trips riders took in the same month every year.",
    method: "To make the cities comparable, Marchetti counted only trips that lasted at least two minutes, which excludes riders who undocked a bike and immediately returned it.",
    measure: "monthly bike-share trips", yLabel: "Trips in June (thousands)", suffix: " thousand trips", lo: 10, hi: 95,
    def: "Trips are counted in thousands for the month of June.", years: yrs(2014, 2022),
    series: [{ key: "a", name: "Calder City" }, { key: "b", name: "Port Ellis" }, { key: "c", name: "Brennan" }],
  },
  {
    id: "wind", who: "Energy historian Samuel Adeyemi", sur: "Adeyemi",
    intro: "Energy historian Samuel Adeyemi studied how quickly wind power spread in three neighboring provinces after each began offering incentives for wind farms. For each year, he calculated the share of the province's electricity that came from wind.",
    method: "Adeyemi used the grid operators' annual reports and checked each figure against national energy statistics.",
    measure: "share of electricity from wind", yLabel: "Electricity from wind (%)", suffix: "%", lo: 2, hi: 48,
    def: "Each value is the percentage of all electricity generated in the province that year that came from wind turbines.", years: yrs(2012, 2022),
    series: [{ key: "a", name: "Marisol" }, { key: "b", name: "Ostrava" }, { key: "c", name: "Vantor" }],
  },
  {
    id: "volunteers", who: "Nonprofit researcher Rosa Lindgren", sur: "Lindgren",
    intro: "Nonprofit researcher Rosa Lindgren studies why some park systems attract far more volunteers than others. She compiled yearly counts of registered volunteers from three regional park systems that launched recruitment campaigns at different times.",
    method: "To avoid counting the same person twice, Lindgren used each system's registration records rather than its shift sign-in sheets.",
    measure: "number of registered volunteers", yLabel: "Registered volunteers (hundreds)", suffix: " hundred volunteers", lo: 4, hi: 60,
    def: "Volunteers are counted in hundreds; a registered volunteer is someone who worked at least one shift during the year.", years: yrs(2014, 2023),
    series: [{ key: "a", name: "Ridgeway Parks" }, { key: "b", name: "Lakeside Parks" }, { key: "c", name: "Canyon Parks" }],
  },
  {
    id: "recycling", who: "Environmental planner Tomasz Nowak", sur: "Nowak",
    intro: "Environmental planner Tomasz Nowak compared recycling in three towns that changed their collection programs at different times. Each year, the towns reported what percentage of their household waste was recycled rather than sent to a landfill.",
    method: "Because the towns weigh their waste in slightly different ways, Nowak used only figures that had been audited by the regional environmental agency.",
    measure: "recycling rate", yLabel: "Waste recycled (%)", suffix: "%", lo: 12, hi: 64,
    def: "The recycling rate is the percentage of household waste, by weight, that was recycled.", years: yrs(2010, 2022, 2),
    series: [{ key: "a", name: "Ashby" }, { key: "b", name: "Merton" }, { key: "c", name: "Selwyn" }],
  },
  {
    id: "evs", who: "Market analyst Priya Venkataraman", sur: "Venkataraman",
    intro: "Market analyst Priya Venkataraman studied how quickly electric vehicles caught on in three regions with different charging networks. For each year, she calculated the percentage of new cars sold in the region that were fully electric.",
    method: "Venkataraman's figures come from vehicle registration records, which list every new car sold in the region regardless of where it was purchased.",
    measure: "electric share of new car sales", yLabel: "New cars sold that were electric (%)", suffix: "%", lo: 1, hi: 42,
    def: "Each value is the percentage of all new cars sold in the region that year that were fully electric.", years: yrs(2014, 2023),
    series: [{ key: "a", name: "North Coast" }, { key: "b", name: "Interior" }, { key: "c", name: "South Valley" }],
  },
  {
    id: "birds", who: "Ornithologist Felix Brandt", sur: "Brandt",
    intro: "Ornithologist Felix Brandt monitors breeding colonies of seabirds on a chain of small islands. Every year, his team counted the nesting pairs of three seabird species at the same colony sites.",
    method: "Counts were made each year during the same two weeks of June, when nearly all nesting pairs are sitting on eggs.",
    measure: "nesting pairs", yLabel: "Nesting pairs (hundreds)", suffix: " hundred pairs", lo: 8, hi: 90,
    def: "Counts are in hundreds of nesting pairs, totaled across the monitored colony sites.", years: yrs(2008, 2022, 2),
    series: [{ key: "a", name: "Puffins" }, { key: "b", name: "Terns" }, { key: "c", name: "Guillemots" }],
  },
  {
    id: "readers", who: "Publishing researcher Chloe Dubois", sur: "Dubois",
    intro: "Publishing researcher Chloe Dubois studied how a regional newspaper's readership shifted as it moved online. Using the paper's own records, she tracked the average number of daily readers of its print and digital editions.",
    method: "Dubois excluded free trial accounts and copies distributed at no charge, so the figures reflect paying readers only.",
    measure: "average daily readers", yLabel: "Daily readers (thousands)", suffix: " thousand readers", lo: 15, hi: 160,
    def: "Readers are counted in thousands; a digital reader is a subscriber who opened the digital edition that day.", years: yrs(2012, 2022),
    series: [{ key: "a", name: "Print edition" }, { key: "b", name: "Digital edition" }],
  },
  {
    id: "glaciers", who: "Geologist Ingrid Solberg", sur: "Solberg",
    intro: "Geologist Ingrid Solberg monitors mountain glaciers to understand how they respond to warmer summers. Every two years, her team measured how far the front edge of each of three glaciers in one valley had retreated since monitoring began.",
    method: "Each measurement was taken in late September, at the end of the summer melt season, using the same fixed survey markers.",
    measure: "total retreat", yLabel: "Total retreat since 2006 (m)", suffix: " m", lo: 10, hi: 380,
    def: "Each value is the total distance, in meters, that the glacier's front edge had moved uphill since 2006.", years: yrs(2008, 2022, 2),
    series: [{ key: "a", name: "Hvit Glacier" }, { key: "b", name: "Norra Glacier" }, { key: "c", name: "Bla Glacier" }],
  },
];

/** An experiment: one measured outcome for several groups under several conditions. */
export interface GroupStudy {
  id: string;
  who: string;
  sur: string;
  intro: string;
  groupLabel: string;
  groupsNoun: string;
  groups: string[];
  /** conditions[0] is the baseline / comparison condition */
  conds: { key: string; name: string }[];
  /** sentence describing the conditions */
  condDef: string;
  measure: string;
  yLabel: string;
  suffix: string;
  lo: number;
  hi: number;
  /** one sentence on procedure: sample sizes, repetition, controls */
  method: string;
}

export const GROUPED: GroupStudy[] = [
  {
    id: "shade", who: "Plant biologist Ana Castillo", sur: "Castillo", groupLabel: "Species", groupsNoun: "species",
    groups: ["Wild columbine", "Blue lupine", "Prairie smoke", "Wood aster", "Foxglove", "Bee balm"],
    intro: "Plant biologist Ana Castillo studies how much light native wildflowers need to thrive in restored habitats. She grew seedlings of several species in a research garden for twelve weeks, giving every seedling the same soil and water.",
    method: "Each species was represented by twenty seedlings in each light condition, and the positions of the trays were rotated weekly so that no group stayed in one spot.",
    conds: [{ key: "sun", name: "Full sun" }, { key: "part", name: "Partial shade" }, { key: "deep", name: "Deep shade" }],
    condDef: "Seedlings were assigned to one of three light conditions: full sun, partial shade (about half of full sunlight), or deep shade (about one-fifth of full sunlight).",
    measure: "average height after twelve weeks", yLabel: "Average height (cm)", suffix: " cm", lo: 6, hi: 60,
  },
  {
    id: "studymethods", who: "Cognitive psychologist Marcus Bell", sur: "Bell", groupLabel: "Age group", groupsNoun: "age groups",
    groups: ["14–15", "16–17", "18–22", "23–35", "36–50", "51–65"],
    intro: "Cognitive psychologist Marcus Bell studies which study habits help people remember new information. Volunteers of different ages spent twenty minutes studying a list of forty unfamiliar vocabulary words and were tested one week later.",
    method: "Each age group included about forty volunteers per method, and the words were chosen so that none would be familiar to participants beforehand.",
    conds: [{ key: "reread", name: "Rereading" }, { key: "highlight", name: "Highlighting" }, { key: "selftest", name: "Self-testing" }],
    condDef: "Each volunteer was assigned one study method: rereading the list, highlighting key parts of each definition, or quizzing themselves with flashcards.",
    measure: "average number of words recalled", yLabel: "Words recalled (out of 40)", suffix: " words", lo: 6, hi: 34,
  },
  {
    id: "irrigation", who: "Agricultural scientist Rahul Mehta", sur: "Mehta", groupLabel: "Wheat variety", groupsNoun: "wheat varieties",
    groups: ["Amber", "Bastion", "Cobalt", "Durango", "Ember", "Falcon"],
    intro: "Agricultural scientist Rahul Mehta studies how wheat varieties cope with dry growing seasons. On a single experimental farm, he planted several varieties in neighboring plots and controlled how much water each plot received.",
    method: "Each variety was grown in four plots per water level, and the yields from the four plots were averaged.",
    conds: [{ key: "low", name: "Low water" }, { key: "mid", name: "Moderate water" }, { key: "high", name: "High water" }],
    condDef: "Each plot received low (150 mm), moderate (300 mm), or high (450 mm) total irrigation over the season.",
    measure: "grain yield", yLabel: "Yield (tonnes per hectare)", suffix: " tonnes per hectare", lo: 2, hi: 9,
  },
  {
    id: "feeders", who: "Wildlife biologist Nia Thompson", sur: "Thompson", groupLabel: "Bird species", groupsNoun: "bird species",
    groups: ["Chickadee", "Goldfinch", "Nuthatch", "Cardinal", "House finch", "Titmouse"],
    intro: "Wildlife biologist Nia Thompson studies how the design of backyard feeders affects which birds use them. Over one winter, she set up feeders in a nature center's grounds and recorded every visit with motion-triggered cameras.",
    method: "All feeders held the same seed mix and were refilled at the same time each morning; visits were averaged over twelve weeks.",
    conds: [{ key: "tube", name: "Tube feeder" }, { key: "tray", name: "Tray feeder" }, { key: "cage", name: "Caged feeder" }],
    condDef: "Each station held one feeder type: a hanging tube with small ports, an open tray, or a tube surrounded by a wire cage that keeps out larger animals.",
    measure: "average visits per hour", yLabel: "Visits per hour", suffix: " visits per hour", lo: 2, hi: 40,
  },
  {
    id: "seedlings", who: "Forest ecologist Kenji Watanabe", sur: "Watanabe", groupLabel: "Tree species", groupsNoun: "tree species",
    groups: ["Red oak", "Sugar maple", "White pine", "Black cherry", "Yellow birch", "Hemlock"],
    intro: "Forest ecologist Kenji Watanabe studies how to help young trees survive after a forest fire. He planted seedlings of several species on burned land and treated the soil around them in different ways.",
    method: "Each species received each treatment on thirty seedlings, spread across several burned hillsides so that no single slope determined the results.",
    conds: [{ key: "none", name: "No treatment" }, { key: "mulch", name: "Mulch" }, { key: "fungi", name: "Fungal inoculant" }],
    condDef: "Each seedling received no soil treatment, a layer of wood-chip mulch, or an inoculant containing soil fungi that partner with tree roots.",
    measure: "seedling survival after two years", yLabel: "Seedlings surviving (%)", suffix: "%", lo: 18, hi: 92,
  },
  {
    id: "concrete", who: "Materials engineer Sara Okafor", sur: "Okafor", groupLabel: "Concrete mix", groupsNoun: "concrete mixes",
    groups: ["Mix 1", "Mix 2", "Mix 3", "Mix 4", "Mix 5", "Mix 6"],
    intro: "Materials engineer Sara Okafor studies how cold weather affects concrete poured at construction sites. In a laboratory, she prepared test blocks from several concrete mixes and let them harden at controlled temperatures for twenty-eight days.",
    method: "Five blocks of each mix were tested at each temperature, and the reported strength is the average of the five.",
    conds: [{ key: "cold", name: "5°C" }, { key: "cool", name: "15°C" }, { key: "warm", name: "25°C" }],
    condDef: "Blocks of each mix were cured at 5°C, 15°C, or 25°C.",
    measure: "compressive strength", yLabel: "Strength (megapascals)", suffix: " megapascals", lo: 14, hi: 52,
  },
  {
    id: "flowers", who: "Pollination ecologist Lucía Romero", sur: "Romero", groupLabel: "Flower color", groupsNoun: "flower colors",
    groups: ["White", "Yellow", "Pink", "Purple", "Blue", "Red"],
    intro: "Pollination ecologist Lucía Romero studies whether flower color affects which insects visit and when. In a meadow, she set out artificial flowers of different colors, each filled with the same sugar solution, and counted insect visits.",
    method: "The flowers were moved to new positions in the meadow every three days so that location would not favor any one color.",
    conds: [{ key: "morning", name: "Morning" }, { key: "midday", name: "Midday" }, { key: "evening", name: "Evening" }],
    condDef: "Visits were counted during three two-hour periods each day: morning, midday, and evening.",
    measure: "average insect visits per flower", yLabel: "Visits per flower", suffix: " visits", lo: 1, hi: 26,
  },
  {
    id: "batteries", who: "Chemist Daniel Szabo", sur: "Szabo", groupLabel: "Battery type", groupsNoun: "battery types",
    groups: ["Type A", "Type B", "Type C", "Type D", "Type E", "Type F"],
    intro: "Chemist Daniel Szabo tests how rechargeable batteries wear out with use. He charged and drained batteries of several types five hundred times in climate-controlled chambers and then measured how much charge each could still hold.",
    method: "Ten batteries of each type were tested at each temperature, and the results were averaged.",
    conds: [{ key: "cool", name: "10°C" }, { key: "room", name: "22°C" }, { key: "hot", name: "40°C" }],
    condDef: "Batteries of each type were cycled at 10°C, 22°C, or 40°C.",
    measure: "capacity remaining", yLabel: "Capacity remaining (%)", suffix: "%", lo: 40, hi: 96,
  },
];

/** Input levels and an output, for diminishing-returns and threshold questions. */
export interface DoseStudy {
  id: string;
  who: string;
  sur: string;
  intro: string;
  xName: string;
  xLabel: string;
  xSuffix: string;
  xs: number[];
  yName: string;
  yLabel: string;
  ySuffix: string;
  yLo: number;
  /** typical size of the first gain, and decimal places used for outputs */
  inc: number;
  dec: 0 | 1;
  /** one sentence on procedure */
  method: string;
}

export const DOSE: DoseStudy[] = [
  {
    id: "nitrogen", who: "Soil scientist Helen Kariuki", sur: "Kariuki",
    intro: "Soil scientist Helen Kariuki studies how much fertilizer farmers need to apply to grow corn efficiently. On test plots at one farm, she applied different amounts of nitrogen fertilizer and measured the harvest.",
    method: "Each level of fertilizer was applied to six plots, and the plots were arranged at random across the field so that differences in soil would not favor any one level.",
    xName: "nitrogen applied", xLabel: "Nitrogen (kg per hectare)", xSuffix: " kg per hectare", xs: [0, 40, 80, 120, 160],
    yName: "corn yield", yLabel: "Yield (tonnes per hectare)", ySuffix: " tonnes per hectare", yLo: 4, inc: 3, dec: 1,
  },
  {
    id: "typing", who: "Learning scientist Owen Price", sur: "Price",
    intro: "Learning scientist Owen Price studies how practice time affects the development of skills. Students who were new to touch typing practiced for different amounts of time each week, and Price measured their typing speed after one month.",
    method: "Students were assigned to practice levels at random, and all of them used the same software and took the same final typing test.",
    xName: "weekly practice", xLabel: "Practice (hours per week)", xSuffix: " hours per week", xs: [0, 2, 4, 6, 8],
    yName: "typing speed", yLabel: "Typing speed (words per minute)", ySuffix: " words per minute", yLo: 18, inc: 14, dec: 0,
  },
  {
    id: "lettuce", who: "Horticulturist Hannah Brooks", sur: "Brooks",
    intro: "Horticulturist Hannah Brooks studies how to grow lettuce with as little water as possible. In a greenhouse trial, she watered beds of the same lettuce variety at different weekly rates and weighed the heads at harvest.",
    method: "Each watering rate was applied to five beds, and all beds received the same soil, fertilizer, and light.",
    xName: "weekly watering", xLabel: "Water (liters per bed per week)", xSuffix: " liters per week", xs: [10, 20, 30, 40, 50],
    yName: "head mass", yLabel: "Head mass (g)", ySuffix: " g", yLo: 120, inc: 90, dec: 0,
  },
  {
    id: "light", who: "Plant physiologist Arjun Rao", sur: "Rao",
    intro: "Plant physiologist Arjun Rao studies how leaves respond to changes in light. In the laboratory, he exposed spinach leaves to light of different intensities and measured how quickly they took in carbon dioxide during photosynthesis.",
    method: "Each light level was tested on ten leaves from different plants, and the reported rate is the average.",
    xName: "light intensity", xLabel: "Light intensity (units)", xSuffix: " units", xs: [100, 300, 500, 700, 900],
    yName: "photosynthesis rate", yLabel: "Photosynthesis rate (units)", ySuffix: " units", yLo: 4, inc: 8, dec: 1,
  },
  {
    id: "tutoring", who: "Education researcher Laila Haddad", sur: "Haddad",
    intro: "Education researcher Laila Haddad studies how much tutoring students need before their scores stop improving. Students preparing for an algebra exam attended different numbers of tutoring sessions, and Haddad recorded how much their practice-test scores rose.",
    method: "All students took the same practice test before tutoring began and again two weeks after their last session.",
    xName: "number of tutoring sessions", xLabel: "Tutoring sessions", xSuffix: " sessions", xs: [0, 3, 6, 9, 12],
    yName: "score gain", yLabel: "Score gain (points)", ySuffix: " points", yLo: 0, inc: 9, dec: 0,
  },
  {
    id: "insulation", who: "Building engineer Marta Kowalski", sur: "Kowalski",
    intro: "Building engineer Marta Kowalski studies how much insulation homeowners should add to their attics. In test houses that were otherwise identical, she installed different thicknesses of insulation and measured the energy saved over a winter.",
    method: "The test houses were heated to the same indoor temperature throughout the winter, and energy savings were measured against an identical house with no added insulation.",
    xName: "insulation thickness", xLabel: "Insulation (cm)", xSuffix: " cm", xs: [0, 10, 20, 30, 40],
    yName: "heating energy saved", yLabel: "Energy saved (%)", ySuffix: "%", yLo: 0, inc: 16, dec: 0,
  },
  {
    id: "feed", who: "Animal scientist Diego Morales", sur: "Morales",
    intro: "Animal scientist Diego Morales studies how a protein supplement affects the growth of young goats. Groups of goats received different daily amounts of the supplement for eight weeks, and Morales recorded their weight gain.",
    method: "Each supplement level was given to a group of ten goats of similar age and starting weight.",
    xName: "daily supplement", xLabel: "Supplement (g per day)", xSuffix: " g per day", xs: [0, 50, 100, 150, 200],
    yName: "weight gain", yLabel: "Weight gain (kg)", ySuffix: " kg", yLo: 2, inc: 2.4, dec: 1,
  },
];

/** Two programs compared across three subgroups, for rate questions (including reversals). */
export interface ProgramStudy {
  id: string;
  who: string;
  sur: string;
  intro: string;
  progs: [string, string];
  bandLabel: string;
  bands: [string, string, string];
  /** what is counted: "students", and the success event: "passed the exam" */
  unit: string;
  success: string;
  rateName: string;
  /** one sentence on how the records were compiled */
  method: string;
  /** what the two options are: "program", "variety", "company" */
  progNoun: string;
}

export const PROGRAMS: ProgramStudy[] = [
  {
    id: "tutoring", who: "Education analyst Rebecca Stone", sur: "Stone",
    intro: "Education analyst Rebecca Stone compared two after-school tutoring programs offered in one school district. Students chose which program to join, and Stone recorded whether each student passed the state algebra exam at the end of the year.",
    method: "Stone used the district's enrollment and exam records, which classify each student's starting level using a placement test taken in the fall.",
    progs: ["Program Alpha", "Program Beta"], bandLabel: "Starting level", bands: ["Below grade level", "At grade level", "Above grade level"],
    unit: "students", success: "passed the exam", rateName: "pass rate", progNoun: "program",
  },
  {
    id: "seeds", who: "Seed scientist Joon Lee", sur: "Lee",
    intro: "Seed scientist Joon Lee compared how reliably two new varieties of soybean seed sprout. Farmers in one region planted the varieties in whatever fields they chose, and Lee recorded how many of the planted seeds sprouted in each type of soil.",
    method: "Each farmer reported both the number of seeds planted and the number that sprouted within three weeks.",
    progs: ["Variety Kestrel", "Variety Osprey"], bandLabel: "Soil type", bands: ["Clay", "Loam", "Sandy"],
    unit: "seeds", success: "sprouted", rateName: "sprouting rate", progNoun: "variety",
  },
  {
    id: "delivery", who: "Logistics researcher Paolo Conti", sur: "Conti",
    intro: "Logistics researcher Paolo Conti compared two delivery companies that serve the same metropolitan area. Using a month of shipping records, he recorded whether each package arrived on the promised day, grouping packages by how far they traveled.",
    method: "Each package's promised delivery date and actual delivery date were taken from the companies' own tracking systems.",
    progs: ["SwiftShip", "Parcelline"], bandLabel: "Distance", bands: ["Under 10 km", "10–50 km", "Over 50 km"],
    unit: "packages", success: "arrived on time", rateName: "on-time rate", progNoun: "company",
  },
  {
    id: "training", who: "Workforce researcher Aaliyah Grant", sur: "Grant",
    intro: "Workforce researcher Aaliyah Grant compared two training courses for a professional electrician's certification exam. Trainees picked a course themselves, and Grant recorded whether each trainee earned certification on the first attempt, grouping trainees by prior experience.",
    method: "Grant obtained the records from the state licensing board, which lists each trainee's course and years of prior experience.",
    progs: ["Course North", "Course South"], bandLabel: "Prior experience", bands: ["Under 1 year", "1–3 years", "Over 3 years"],
    unit: "trainees", success: "were certified", rateName: "certification rate", progNoun: "course",
  },
  {
    id: "apps", who: "Software researcher Mina Farouk", sur: "Farouk",
    intro: "Software researcher Mina Farouk compared two versions of a language-learning app's lesson design. Over one month, users who downloaded the app were given one version, and Farouk recorded whether each user finished the first unit, grouping users by device.",
    method: "Farouk used the app's own logs, which record each user's device and whether the user completed the unit's final review.",
    progs: ["Version 1", "Version 2"], bandLabel: "Device", bands: ["Phone", "Tablet", "Computer"],
    unit: "users", success: "finished the unit", rateName: "completion rate", progNoun: "version",
  },
  {
    id: "outreach", who: "Public health researcher Tunde Bakare", sur: "Bakare",
    intro: "Public health researcher Tunde Bakare compared two ways of encouraging residents to sign up for free flu shots. Each neighborhood chose one outreach method, and Bakare recorded how many contacted residents signed up, grouping neighborhoods by housing type.",
    method: "Bakare counted only residents whom an outreach worker or text message actually reached.",
    progs: ["Door-to-door visits", "Text reminders"], bandLabel: "Housing type", bands: ["Apartments", "Townhouses", "Detached houses"],
    unit: "residents", success: "signed up", rateName: "sign-up rate", progNoun: "method",
  },
  {
    id: "recycle", who: "Sustainability researcher Ellen Marsh", sur: "Marsh",
    intro: "Sustainability researcher Ellen Marsh compared two programs meant to get apartment residents to recycle food scraps. Building managers chose a program, and Marsh recorded how many households in each building took part, grouping buildings by size.",
    method: "Participation was measured by whether a household set out a food-scrap container at least once during the study month.",
    progs: ["Bin program", "Pickup program"], bandLabel: "Building size", bands: ["Small", "Medium", "Large"],
    unit: "households", success: "took part", rateName: "participation rate", progNoun: "program",
  },
];

/** Conditions ordered from least to most of the varied factor, so that "more" is the natural direction. */
export const ladder = (s: GroupStudy) => (s.id === "shade" || s.id === "batteries" ? [...s.conds].reverse() : [...s.conds]);

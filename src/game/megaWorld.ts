import {
  CityGovernmentDef,
  ClassifiedDocumentDef,
  HomeLayoutPreset,
  MegaDistrictDef,
  MegaWorldProgressState,
  MissionDefinition,
  PropertyCatalogItem,
  PropertyCategory,
  SecretLocationDef,
} from './types';

// ============================================================================
// 1. 19 INTERCONNECTED METROPOLITAN DISTRICTS (10X EXPANDED MAIN CITY)
//    Central Indrapur (r <= 520m) is 100% preserved; these 19 distinct outer
//    districts fill r = 540m..1680m with unique global architectural styles.
// ============================================================================
export const MEGA_DISTRICTS: MegaDistrictDef[] = [
  {
    id: 'dist_downtown_metro',
    name: 'Downtown Metropolitan Plaza',
    cityId: 'city_indrapur',
    x: 0,
    z: -740,
    radius: 260,
    architectureStyle: 'glass',
    inspirationTag: 'New York & Mumbai Metro',
    density: 'high',
    maxFloors: 14,
    accentColor: '#0284c7',
    wallPalette: ['#cbd5e1', '#e2e8f0', '#94a3b8'],
    description: 'High-density glass boulevard connecting Central Indrapur to the Northern Skyscraper Core.',
  },
  {
    id: 'dist_skyscraper_core',
    name: 'Massive Skyscraper District',
    cityId: 'city_indrapur',
    x: 420,
    z: -980,
    radius: 270,
    architectureStyle: 'glass',
    inspirationTag: 'Dubai & Tokyo Skyline',
    density: 'high',
    maxFloors: 18,
    accentColor: '#38bdf8',
    wallPalette: ['#dbeafe', '#cbd5e1', '#e0f2fe'],
    description: 'Towering reflective spires, skybridges, helipads, and iconic needle skyscrapers.',
  },
  {
    id: 'dist_luxury_residential',
    name: 'Emerald Luxury Estates',
    cityId: 'city_indrapur',
    x: -560,
    z: -860,
    radius: 250,
    architectureStyle: 'modern',
    inspirationTag: 'Singapore & Malibu Hills',
    density: 'medium',
    maxFloors: 4,
    accentColor: '#10b981',
    wallPalette: ['#f8fafc', '#f5f0e6', '#e2e8f0'],
    description: 'Gated luxury villas, infinity-pool mansions, tree-lined avenues, and hillside penthouses.',
  },
  {
    id: 'dist_modern_glass',
    name: 'Glass Pavilion Quarter',
    cityId: 'city_indrapur',
    x: 920,
    z: -680,
    radius: 240,
    architectureStyle: 'glass',
    inspirationTag: 'Singapore & Seoul Glass City',
    density: 'high',
    maxFloors: 12,
    accentColor: '#06b6d4',
    wallPalette: ['#cffafe', '#e0f2fe', '#cbd5e1'],
    description: 'Ultra-modern curtain-wall glass residences, sky gardens, and reflective corporate atriums.',
  },
  {
    id: 'dist_traditional_indian',
    name: 'Purani Heritage Mohalla',
    cityId: 'city_indrapur',
    x: -880,
    z: -320,
    radius: 250,
    architectureStyle: 'stone',
    inspirationTag: 'Jaipur & Old Mumbai Heritage',
    density: 'high',
    maxFloors: 4,
    accentColor: '#d97706',
    wallPalette: ['#e6b89c', '#d88c72', '#f3d5b5'],
    description: 'Carved sandstone havelis, arched chowks, spice markets, and vibrant traditional neighbourhoods.',
  },
  {
    id: 'dist_wooden_colony',
    name: 'Deodar Wooden-House Valley',
    cityId: 'city_indrapur',
    x: -1120,
    z: -860,
    radius: 260,
    architectureStyle: 'wooden',
    inspirationTag: 'Swiss Alpine & Himachal Timber',
    density: 'medium',
    maxFloors: 3,
    accentColor: '#92400e',
    wallPalette: ['#b07d4f', '#8d5b34', '#c99b6d'],
    description: 'Crafted cedar cottages, pitched timber chalets, pine groves, and cozy wooden village lanes.',
  },
  {
    id: 'dist_industrial_city',
    name: 'Bharat Mega Industrial City',
    cityId: 'city_indrapur',
    x: -1020,
    z: 280,
    radius: 280,
    architectureStyle: 'modern',
    inspirationTag: 'Heavy Logistics & Foundry Hub',
    density: 'medium',
    maxFloors: 5,
    accentColor: '#ea580c',
    wallPalette: ['#78716c', '#64748b', '#94a3b8'],
    description: 'Smelters, rail freight yards, manufacturing plants, silos, and heavy container terminals.',
  },
  {
    id: 'dist_tech_park',
    name: 'Vajra Cyber & Technology Park',
    cityId: 'city_indrapur',
    x: 1020,
    z: -160,
    radius: 260,
    architectureStyle: 'glass',
    inspirationTag: 'Seoul Pangyo & Bengaluru Tech',
    density: 'high',
    maxFloors: 10,
    accentColor: '#6366f1',
    wallPalette: ['#e0e7ff', '#cbd5e1', '#dbeafe'],
    description: 'Futuristic glass R&D campuses, AI labs, solar domes, and elevated pedestrian skywalks.',
  },
  {
    id: 'dist_financial_district',
    name: 'Global Financial Exchange',
    cityId: 'city_indrapur',
    x: 780,
    z: -1160,
    radius: 240,
    architectureStyle: 'glass',
    inspirationTag: 'New York Wall St & London Canary',
    density: 'high',
    maxFloors: 16,
    accentColor: '#0f766e',
    wallPalette: ['#cbd5e1', '#94a3b8', '#f1f5f9'],
    description: 'Stock exchange towers, sovereign banks, executive helipads, and glass plazas.',
  },
  {
    id: 'dist_shopping_district',
    name: 'Grand Arcade & Shopping District',
    cityId: 'city_indrapur',
    x: 680,
    z: 460,
    radius: 250,
    architectureStyle: 'modern',
    inspirationTag: 'Tokyo Ginza & Mumbai Colaba',
    density: 'high',
    maxFloors: 7,
    accentColor: '#ec4899',
    wallPalette: ['#fce7f3', '#fef3c7', '#f1f5f9'],
    description: 'Multi-level designer malls, neon fashion galleries, rooftop cafes, and pedestrian boulevards.',
  },
  {
    id: 'dist_university_district',
    name: 'Indrapur National University City',
    cityId: 'city_indrapur',
    x: -420,
    z: 860,
    radius: 250,
    architectureStyle: 'stone',
    inspirationTag: 'London & Nalanda Stone Campus',
    density: 'medium',
    maxFloors: 5,
    accentColor: '#7c2d12',
    wallPalette: ['#e7d3b7', '#d6c1a3', '#cbd5e1'],
    description: 'Classic sandstone lecture halls, central library dome, student hostels, and leafy quadrangles.',
  },
  {
    id: 'dist_entertainment',
    name: 'Surya Neon Entertainment Quarter',
    cityId: 'city_indrapur',
    x: 240,
    z: 880,
    radius: 250,
    architectureStyle: 'modern',
    inspirationTag: 'Tokyo Shibuya & Seoul Hongdae',
    density: 'high',
    maxFloors: 9,
    accentColor: '#a855f7',
    wallPalette: ['#1e293b', '#334155', '#475569'],
    description: 'IMAX cinema domes, concert arenas, vibrant night arcades, and rooftop lounges.',
  },
  {
    id: 'dist_airport_mega',
    name: 'Indrapur Grand Aero-Airport City',
    cityId: 'city_indrapur',
    x: 1320,
    z: -480,
    radius: 270,
    architectureStyle: 'glass',
    inspirationTag: 'Singapore Changi & Dubai DXB',
    density: 'medium',
    maxFloors: 6,
    accentColor: '#0284c7',
    wallPalette: ['#f1f5f9', '#e2e8f0', '#bae6fd'],
    description: 'International twin-runway aero hub, cargo hangars, transit rail link, and aviation hotels.',
  },
  {
    id: 'dist_railway_district',
    name: 'Grand Central Railway District',
    cityId: 'city_indrapur',
    x: 740,
    z: 1020,
    radius: 240,
    architectureStyle: 'stone',
    inspirationTag: 'Mumbai CSMT & London St Pancras',
    density: 'high',
    maxFloors: 6,
    accentColor: '#b91c1c',
    wallPalette: ['#d9a07b', '#c78c6a', '#e8d2b8'],
    description: 'Monumental vaulted railway terminus connecting Mainland Ring Express trains across all districts.',
  },
  {
    id: 'dist_harbour_district',
    name: 'Deepwater Harbour & Canal Front',
    cityId: 'city_indrapur',
    x: 1260,
    z: 740,
    radius: 260,
    architectureStyle: 'modern',
    inspirationTag: 'Amsterdam Canals & Mumbai Port',
    density: 'medium',
    maxFloors: 6,
    accentColor: '#0d9488',
    wallPalette: ['#cbd5e1', '#d6b898', '#99f6e4'],
    description: 'Container piers, canal-side warehouses, maritime customs HQ, and inter-island ferry docks.',
  },
  {
    id: 'dist_government_capitol',
    name: 'Capitol & Diplomatic District',
    cityId: 'city_indrapur',
    x: -160,
    z: -1240,
    radius: 260,
    architectureStyle: 'stone',
    inspirationTag: 'New Delhi & London Whitehall',
    density: 'medium',
    maxFloors: 7,
    accentColor: '#b45309',
    wallPalette: ['#f5ebe0', '#e5d4be', '#d6bfa3'],
    description: 'Grand stone ministries, Supreme Secretariat, diplomatic embassies, and ceremonial boulevards.',
  },
  {
    id: 'dist_suburban_canals',
    name: 'Greenway Canal Suburbs',
    cityId: 'city_indrapur',
    x: -860,
    z: 960,
    radius: 260,
    architectureStyle: 'wooden',
    inspirationTag: 'Amsterdam Suburbs & Garden Homes',
    density: 'medium',
    maxFloors: 3,
    accentColor: '#16a34a',
    wallPalette: ['#e9d8c4', '#c9a684', '#f3e7d7'],
    description: 'Quiet family townhouses, neighborhood parks, community schools, and bicycle lanes.',
  },
  {
    id: 'dist_basti_lanes',
    name: 'Kala Nagar Basti & Craft Lanes',
    cityId: 'city_indrapur',
    x: -1360,
    z: -240,
    radius: 240,
    architectureStyle: 'stone',
    inspirationTag: 'Fictional Vibrant Urban Terraced Lanes',
    density: 'high',
    maxFloors: 3,
    accentColor: '#f59e0b',
    wallPalette: ['#93c5fd', '#fcd34d', '#fda4af', '#86efac'],
    description: 'Dense fictional terraced neighborhood bursting with pottery workshops, rooftops, and street bazaars.',
  },
  {
    id: 'dist_agri_outskirts',
    name: 'Narmada Agricultural Outskirts',
    cityId: 'city_indrapur',
    x: -1340,
    z: 840,
    radius: 280,
    architectureStyle: 'wooden',
    inspirationTag: 'Indian Countryside & Timber Barns',
    density: 'low',
    maxFloors: 2,
    accentColor: '#65a30d',
    wallPalette: ['#c49a6c', '#a98155', '#e4d1b1'],
    description: 'Golden wheat terraces, timber farmhouses, irrigation windmills, and rural produce markets.',
  },
];

// ============================================================================
// 2. CITY-SPECIFIC GOVERNMENTS, ECONOMIES & REGIONAL POLICE FORCES (6 CITIES)
// ============================================================================
export const CITY_GOVERNMENTS: CityGovernmentDef[] = [
  {
    id: 'city_indrapur',
    name: 'Indrapur Mega-Metropolis',
    regionLabel: 'Mainland State Capital',
    x: 0,
    z: 0,
    radius: 1765,
    architectureStyle: 'glass',
    inspirationTag: 'Mumbai · Dubai · New York Hybrid',
    mayorName: 'Mayor Rajeshwar Rao',
    policeCommissioner: 'CP Vikramaditya Singh',
    policeForceName: 'Indrapur Metro Police & Highway Patrol',
    economyTier: 'Global Hub',
    propertyMarketMultiplier: 1.15,
    hasAirport: true,
    hasRailway: true,
    hasHarbour: true,
    hospitalName: 'Civil Medical Center & Trauma Wing',
    fireStationName: 'Indrapur Central Fire Command',
    color: '#f59e0b',
    description: '10x expanded mainland mega-city spanning 19 districts, skyscrapers, universities, heritage mohallas, and spaceport.',
  },
  {
    id: 'city_kaveri_north',
    name: 'Kaveri Northern Harbour City',
    regionLabel: 'Region 1: Northern Islands',
    x: -720,
    z: -3080,
    radius: 760,
    architectureStyle: 'wooden',
    inspirationTag: 'Nordic Coast · Traditional Indian Timber',
    mayorName: 'Mayor Devika Nair',
    policeCommissioner: 'SP Harish Kulkarni',
    policeForceName: 'Northern Harbour Police & Coast Guard',
    economyTier: 'Emerging',
    propertyMarketMultiplier: 0.85,
    hasAirport: false,
    hasRailway: false,
    hasHarbour: true,
    hospitalName: 'Kaveri Coastal General Hospital',
    fireStationName: 'Northern Timber & Dock Fire Unit',
    color: '#38bdf8',
    description: 'Traditional coastal timber cities, fishing villages, pine forests, northern peaks, and commercial ports.',
  },
  {
    id: 'city_surya_south',
    name: 'Surya Bay Resort Metropolis',
    regionLabel: 'Region 2: Southern Islands',
    x: 520,
    z: 3180,
    radius: 820,
    architectureStyle: 'modern',
    inspirationTag: 'Singapore Sentosa · Dubai Palm',
    mayorName: 'Mayor Natasha D’Souza',
    policeCommissioner: 'DCP Rohan Deshmukh',
    policeForceName: 'Southern Tourist & Airport Security',
    economyTier: 'Resort',
    propertyMarketMultiplier: 1.3,
    hasAirport: true,
    hasRailway: false,
    hasHarbour: true,
    hospitalName: 'Surya Palm International Clinic',
    fireStationName: 'Marina Rescue & Fire Brigade',
    color: '#2dd4bf',
    description: 'Tropical luxury beaches, designer seaside resorts, residential marinas, mega-harbour, and resort airport.',
  },
  {
    id: 'city_loha_east',
    name: 'Loha Industrial & Tech City',
    regionLabel: 'Region 3: Eastern Islands',
    x: 3150,
    z: -360,
    radius: 820,
    architectureStyle: 'modern',
    inspirationTag: 'Seoul Busan Port · Tokyo Bay Industry',
    mayorName: 'Mayor Pradeep Chatterjee',
    policeCommissioner: 'SP Ananya Bose',
    policeForceName: 'Eastern Port & Industrial Security',
    economyTier: 'Industrial',
    propertyMarketMultiplier: 0.95,
    hasAirport: false,
    hasRailway: true,
    hasHarbour: true,
    hospitalName: 'Loha Industrial Trauma Hospital',
    fireStationName: 'Hazmat & Shipyard Fire Command',
    color: '#fb923c',
    description: 'Shipbuilding drydocks, robotics factories, container super-ports, and eastern technology parks.',
  },
  {
    id: 'city_sahyadri_west',
    name: 'Sahyadri Alpine Town',
    regionLabel: 'Region 4: Western Islands',
    x: -3160,
    z: -320,
    radius: 840,
    architectureStyle: 'wooden',
    inspirationTag: 'Swiss Alpine Towns · Sahyadri Heritage',
    mayorName: 'Mayor Siddharth Joshi',
    policeCommissioner: 'SP Meenakshi Thakur',
    policeForceName: 'Western Mountain Rangers & Patrol',
    economyTier: 'Emerging',
    propertyMarketMultiplier: 0.9,
    hasAirport: false,
    hasRailway: false,
    hasHarbour: true,
    hospitalName: 'Sahyadri Alpine Rescue Clinic',
    fireStationName: 'Forest Wildfire & Mountain Rescue',
    color: '#34d399',
    description: 'Climbable alpine peaks, cedar wooden chalets, dense forest reserves, and traditional stone villages.',
  },
  {
    id: 'city_mahasagar_central',
    name: 'Mahasagar Grand City',
    regionLabel: 'Region 5: Central Grand Island',
    x: 2980,
    z: 2880,
    radius: 960,
    architectureStyle: 'glass',
    inspirationTag: 'Dubai · Singapore · Tokyo Skyline',
    mayorName: 'Governor-Mayor Aarushi Menon',
    policeCommissioner: 'IGP Kabir Malhotra',
    policeForceName: 'Mahasagar Special Gov & Metro Security',
    economyTier: 'Global Hub',
    propertyMarketMultiplier: 1.45,
    hasAirport: true,
    hasRailway: true,
    hasHarbour: true,
    hospitalName: 'Mahasagar Apex Medical Tower',
    fireStationName: 'Grand Skyscraper Fire & Air Rescue',
    color: '#a78bfa',
    description: 'Massive futuristic island metropolis with glass skyscrapers, luxury penthouses, international airport, and Government HQ.',
  },
];

// ============================================================================
// 3. COMPLETE REAL ESTATE MARKET — ALL 10 PROPERTY CATEGORIES (16 PROPERTIES)
// ============================================================================
export const PROPERTY_CATEGORY_META: {
  id: PropertyCategory;
  label: string;
  shortLabel: string;
  accent: string;
}[] = [
  { id: 'village_house', label: 'Small Village House', shortLabel: 'Village House', accent: '#84cc16' },
  { id: 'wooden_cottage', label: 'Wooden Forest Cottage', shortLabel: 'Wooden Cottage', accent: '#b45309' },
  { id: 'traditional_house', label: 'Traditional Family House', shortLabel: 'Traditional', accent: '#d97706' },
  { id: 'modern_apartment', label: 'Modern Apartment', shortLabel: 'Apartment', accent: '#0284c7' },
  { id: 'luxury_villa', label: 'Luxury Villa', shortLabel: 'Luxury Villa', accent: '#10b981' },
  { id: 'glass_penthouse', label: 'Glass Penthouse', shortLabel: 'Penthouse', accent: '#38bdf8' },
  { id: 'mountain_cabin', label: 'Mountain Cabin', shortLabel: 'Mountain Cabin', accent: '#64748b' },
  { id: 'beach_house', label: 'Beach House', shortLabel: 'Beach House', accent: '#14b8a6' },
  { id: 'commercial_property', label: 'Commercial Property', shortLabel: 'Commercial', accent: '#a855f7' },
  { id: 'large_mansion', label: 'Large Mansion', shortLabel: 'Large Mansion', accent: '#f59e0b' },
];

export const HOME_WALL_COLOR_PRESETS = [
  { name: 'Warm Sandstone', hex: '#f4e8d6' },
  { name: 'Alpine Cedar', hex: '#d7b38c' },
  { name: 'Skyline Slate', hex: '#dbeafe' },
  { name: 'Emerald Sage', hex: '#dcfce7' },
  { name: 'Royal Ivory', hex: '#fef3c7' },
  { name: 'Obsidian Lounge', hex: '#334155' },
] as const;

export const HOME_LAYOUT_PRESETS: { id: HomeLayoutPreset; label: string; description: string }[] = [
  { id: 'classic', label: 'Classic Heritage', description: 'Warm Indian teak & marigold living room layout.' },
  { id: 'minimalist', label: 'Minimalist Zen', description: 'Clean Tokyo-inspired open floor with light oak.' },
  { id: 'royal', label: 'Royal Haveli', description: 'Rich crimson rugs, golden trim & grand suite.' },
  { id: 'cyber', label: 'Smart Tech Loft', description: 'Neon smart displays, home command terminal & sleek lighting.' },
];

export const HOME_TV_CHANNELS = [
  {
    channel: 1,
    name: 'INDRAPUR 24 NEWS',
    headline: 'Mega-City Ring Expressway connects all 19 Districts to the 5 Ocean Regions!',
    ticker: 'REAL ESTATE BOOM: Glass Penthouses & Alpine Cabins up 14% · Ferry lines operating on time.',
  },
  {
    channel: 2,
    name: 'MYSTERY FILES (FICTIONAL)',
    headline: 'Strange radio telemetry reported near Vindhya Summit & Outer Ocean Station...',
    ticker: 'IN-GAME SCIENCE FICTION: Analysts debate old Lunar Simulation Archive footage.',
  },
  {
    channel: 3,
    name: 'SKYLINE PROPERTY NETWORK',
    headline: 'Top 10 Residential Estates across Indrapur, Surya Bay & Mahasagar Grand Island.',
    ticker: 'TIP: Lease out owned homes in the Real Estate app for steady hourly passive rent!',
  },
  {
    channel: 4,
    name: 'MONSOON MUSIC & CINEMA',
    headline: 'Live rooftop sitar & synth concert tonight in Surya Neon Entertainment Quarter.',
    ticker: 'Weather clear over Narmada Riverfront · Watch for mountain fog on Vindhya trails.',
  },
] as const;

export const MEGA_PROPERTY_CATALOG: PropertyCatalogItem[] = [
  // Preserved original 5 core properties (upgraded with category, rooms & rental economics)
  {
    id: 'prop_shanti_flat',
    name: 'Shanti Nagar Modern Flat',
    district: 'Shanti Nagar',
    cityId: 'city_indrapur',
    category: 'modern_apartment',
    architectureStyle: 'modern',
    mode: 'rent',
    price: 2500,
    monthlyRentIncome: 220,
    upkeepPerHour: 35,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony'],
    x: -66,
    z: -9,
    description: 'Cozy balcony apartment near Vidya School & Sarafa Bazaar.',
    accentColor: '#e4b28a',
  },
  {
    id: 'prop_sarafa_loft',
    name: 'Sarafa Heritage Family House',
    district: 'Old Bazaar',
    cityId: 'city_indrapur',
    category: 'traditional_house',
    architectureStyle: 'stone',
    mode: 'buy',
    price: 12000,
    monthlyRentIncome: 680,
    upkeepPerHour: 70,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony', 'Rooftop'],
    x: -36,
    z: -15,
    description: 'Traditional sandstone family house right above the vibrant night market.',
    accentColor: '#d87b56',
  },
  {
    id: 'prop_lake_villa',
    name: 'Narmada Ghat Luxury Villa',
    district: 'Narmada Riverfront',
    cityId: 'city_indrapur',
    category: 'luxury_villa',
    architectureStyle: 'modern',
    mode: 'buy',
    price: 26000,
    monthlyRentIncome: 1450,
    upkeepPerHour: 120,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Garage', 'Garden', 'Balcony'],
    x: 68,
    z: -16,
    description: 'Breezy riverfront luxury villa with private garage pad, garden & water views.',
    accentColor: '#10b981',
  },
  {
    id: 'prop_pink_haveli',
    name: 'Jaipur Pink Royal Mansion',
    district: 'Heritage Enclave',
    cityId: 'city_indrapur',
    category: 'large_mansion',
    architectureStyle: 'stone',
    mode: 'buy',
    price: 45000,
    monthlyRentIncome: 2600,
    upkeepPerHour: 210,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Garage', 'Garden', 'Balcony', 'Rooftop'],
    x: 44,
    z: 54,
    description: 'Grand courtyard mansion with arched stone balconies, private garden & rooftop lounge.',
    accentColor: '#d87a70',
  },
  {
    id: 'prop_downtown_penthouse',
    name: 'Indra Glass Skyscraper Penthouse',
    district: 'Downtown Financial Core',
    cityId: 'city_indrapur',
    category: 'glass_penthouse',
    architectureStyle: 'glass',
    mode: 'buy',
    price: 65000,
    monthlyRentIncome: 3800,
    upkeepPerHour: 290,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony', 'Rooftop'],
    x: 34,
    z: -104,
    description: 'Panoramic glass penthouse overlooking Downtown skyscrapers, bridges & Airport.',
    accentColor: '#0284c7',
  },
  // New v7 properties completing ALL 10 categories across the 10x Main City & 5 Ocean Regions!
  {
    id: 'prop_krishi_village_home',
    name: 'Riverbend Small Village House',
    district: 'Narmada Agricultural Outskirts',
    cityId: 'city_indrapur',
    category: 'village_house',
    architectureStyle: 'stone',
    mode: 'buy',
    price: 4800,
    monthlyRentIncome: 340,
    upkeepPerHour: 40,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Garden'],
    x: -1240,
    z: 760,
    description: 'Peaceful countryside village home surrounded by golden wheat fields and banyan shade.',
    accentColor: '#84cc16',
  },
  {
    id: 'prop_deodar_cottage',
    name: 'Deodar Wooden Forest Cottage',
    district: 'Deodar Wooden-House Valley',
    cityId: 'city_indrapur',
    category: 'wooden_cottage',
    architectureStyle: 'wooden',
    mode: 'buy',
    price: 15500,
    monthlyRentIncome: 890,
    upkeepPerHour: 85,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Garden', 'Balcony'],
    x: -1080,
    z: -820,
    description: 'Hand-built cedar timber cottage nestled inside the pine valley with fireplace & porch.',
    accentColor: '#b45309',
  },
  {
    id: 'prop_vindhya_cabin',
    name: 'Vindhya Alpine Mountain Cabin',
    district: 'Sahyadri Alpine Town',
    cityId: 'city_sahyadri_west',
    category: 'mountain_cabin',
    architectureStyle: 'wooden',
    mode: 'buy',
    price: 22000,
    monthlyRentIncome: 1250,
    upkeepPerHour: 105,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony'],
    x: -3120,
    z: -240,
    description: 'Swiss-inspired timber mountain cabin overlooking Sahyadri Island peaks and pine forests.',
    accentColor: '#64748b',
  },
  {
    id: 'prop_surya_beach_house',
    name: 'Surya Bay Golden Beach House',
    district: 'Surya Bay Resort Metropolis',
    cityId: 'city_surya_south',
    category: 'beach_house',
    architectureStyle: 'modern',
    mode: 'buy',
    price: 34000,
    monthlyRentIncome: 2100,
    upkeepPerHour: 155,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony', 'Garden', 'Rooftop'],
    x: 490,
    z: 3120,
    description: 'Oceanfront white-terrace beach house steps from turquoise waves and private boat dock.',
    accentColor: '#14b8a6',
  },
  {
    id: 'prop_tech_commercial_hq',
    name: 'Vajra Tech Commercial Property',
    district: 'Vajra Cyber & Technology Park',
    cityId: 'city_indrapur',
    category: 'commercial_property',
    architectureStyle: 'glass',
    mode: 'buy',
    price: 54000,
    monthlyRentIncome: 3450,
    upkeepPerHour: 240,
    rooms: ['Living Room', 'Kitchen', 'Bathroom', 'Garage', 'Rooftop'],
    x: 990,
    z: -140,
    description: 'High-yield glass commercial office & showroom generating top rental income every hour.',
    accentColor: '#a855f7',
  },
  {
    id: 'prop_mahasagar_sky_penthouse',
    name: 'Mahasagar Sovereign Glass Penthouse',
    district: 'Mahasagar Grand City',
    cityId: 'city_mahasagar_central',
    category: 'glass_penthouse',
    architectureStyle: 'glass',
    mode: 'buy',
    price: 88000,
    monthlyRentIncome: 5200,
    upkeepPerHour: 360,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Garage', 'Balcony', 'Rooftop'],
    x: 2940,
    z: 2820,
    description: 'Ultra-luxury sky residence crowning the Central Ocean metropolis skyline with private helipad.',
    accentColor: '#a78bfa',
  },
  {
    id: 'prop_kaveri_timber_villa',
    name: 'Kaveri Coastal Wooden Villa',
    district: 'Kaveri Northern Harbour City',
    cityId: 'city_kaveri_north',
    category: 'wooden_cottage',
    architectureStyle: 'wooden',
    mode: 'buy',
    price: 18500,
    monthlyRentIncome: 1050,
    upkeepPerHour: 90,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony', 'Garden'],
    x: -700,
    z: -3020,
    description: 'Nordic-Indian coastal timber residence overlooking Kaveri fishing piers and northern cliffs.',
    accentColor: '#38bdf8',
  },
  {
    id: 'prop_emerald_estate_mansion',
    name: 'Emerald Hills Grand Estate Mansion',
    district: 'Emerald Luxury Estates',
    cityId: 'city_indrapur',
    category: 'large_mansion',
    architectureStyle: 'modern',
    mode: 'buy',
    price: 95000,
    monthlyRentIncome: 5800,
    upkeepPerHour: 410,
    rooms: ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Garage', 'Garden', 'Balcony', 'Rooftop'],
    x: -540,
    z: -830,
    description: 'Sprawling three-wing architectural mansion with private courtyard, 4-car garage & sky deck.',
    accentColor: '#f59e0b',
  },
];

// ============================================================================
// 4. SECRET GOVERNMENT LOCATIONS (9), ALIEN RESEARCH SITES (6) &
//    FICTIONAL MOON LANDING MYSTERY COMPLEX (1) = 16 DISCOVERABLE SECRETS
// ============================================================================
export const SECRET_LOCATIONS: SecretLocationDef[] = [
  // ---- 9 SECRET GOVERNMENT LOCATIONS ----
  {
    id: 'sec_underground_gov',
    name: 'Sector-09 Underground Gov Complex',
    kind: 'underground_gov_complex',
    category: 'government',
    x: -180,
    z: -1310,
    radius: 64,
    requiredClearance: 1,
    awardsClearance: 2,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_01',
    securityLevel: 'High',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Hidden subterranean research wing beneath the Capitol Diplomatic District with armored elevators.',
  },
  {
    id: 'sec_military_research',
    name: 'Garuda Black-Site Research Wing',
    kind: 'military_research',
    category: 'government',
    x: -440,
    z: -55,
    radius: 56,
    requiredClearance: 1,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_02',
    securityLevel: 'Maximum',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Restricted propulsion & radar hangar concealed inside Garuda Defense Base.',
  },
  {
    id: 'sec_classified_tech_lab',
    name: 'Vajra Classified Quantum Lab',
    kind: 'classified_tech_lab',
    category: 'government',
    x: 1120,
    z: -210,
    radius: 54,
    requiredClearance: 1,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_03',
    securityLevel: 'High',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Windowless obsidian vault tucked behind Vajra Cyber Park housing classified signal arrays.',
  },
  {
    id: 'sec_underground_tunnel',
    name: 'Indra Sub-Metro Secret Tunnel Network',
    kind: 'underground_tunnel',
    category: 'government',
    x: 120,
    z: -790,
    radius: 52,
    requiredClearance: 0,
    awardsClearance: 1,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_04',
    securityLevel: 'Medium',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Discreet transit tunnel hatch beneath Downtown Metro linking secret government vaults.',
  },
  {
    id: 'sec_restricted_mountain',
    name: 'Vindhya North Ridge Bunker',
    kind: 'restricted_mountain',
    category: 'government',
    x: 95,
    z: -485,
    radius: 56,
    requiredClearance: 0,
    awardsClearance: 1,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_05',
    securityLevel: 'High',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Steel blast doors carved straight into the granite flank of Vindhya Mountain.',
  },
  {
    id: 'sec_hidden_island_station',
    name: 'Atoll-X Hidden Island Research Station',
    kind: 'hidden_island_station',
    category: 'government',
    x: -2420,
    z: -2680,
    radius: 165,
    requiredClearance: 3,
    awardsClearance: 4,
    interiorType: 'alien_chamber',
    documentId: 'doc_alien_05',
    securityLevel: 'Maximum',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Uncharted radar-jammed island station in the far Northwest Ocean guarded by patrol cutters.',
  },
  {
    id: 'sec_underground_command',
    name: 'Deep Command Bunker Alpha',
    kind: 'underground_command',
    category: 'government',
    x: 2910,
    z: 2740,
    radius: 56,
    requiredClearance: 2,
    awardsClearance: 3,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_06',
    securityLevel: 'Maximum',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Subterranean strategic command center beneath Mahasagar Grand Island Secretariat.',
  },
  {
    id: 'sec_abandoned_gov_lab',
    name: 'Old Industrial Sector-4 Abandoned Lab',
    kind: 'abandoned_gov_lab',
    category: 'government',
    x: -1160,
    z: 390,
    radius: 54,
    requiredClearance: 0,
    awardsClearance: 1,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_07',
    securityLevel: 'Low',
    hasSurveillance: false,
    hasSecretElevator: false,
    description: 'Decommissioned 1970s government telemetry lab containing forgotten clearance keycards.',
  },
  {
    id: 'sec_restricted_space_lab',
    name: 'ISRA Deep-Space Tracking Vault',
    kind: 'restricted_space_lab',
    category: 'government',
    x: 485,
    z: 270,
    radius: 54,
    requiredClearance: 1,
    interiorType: 'secret_lab',
    documentId: 'doc_gov_08',
    securityLevel: 'High',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Classified orbital array adjoining ISRA Vikram Spaceport monitoring deep-space echoes.',
  },

  // ---- 6 MYSTERIOUS ALIEN RESEARCH STORYLINE LOCATIONS ----
  {
    id: 'alien_mountain_center',
    name: 'Vindhya Signal Relay Center',
    kind: 'alien_mountain_center',
    category: 'alien',
    x: -68,
    z: -445,
    radius: 54,
    requiredClearance: 0,
    awardsClearance: 1,
    interiorType: 'alien_chamber',
    documentId: 'doc_alien_01',
    securityLevel: 'Medium',
    hasSurveillance: true,
    hasSecretElevator: false,
    description: 'High-altitude listening outpost capturing rhythmic non-terrestrial harmonic signals.',
  },
  {
    id: 'alien_underground_lab',
    name: 'Subterranean Exo-Research Lab (Vault-12)',
    kind: 'alien_underground_lab',
    category: 'alien',
    x: -1040,
    z: -940,
    radius: 60,
    requiredClearance: 2,
    awardsClearance: 3,
    interiorType: 'alien_chamber',
    documentId: 'doc_alien_02',
    securityLevel: 'Maximum',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Glowing subterranean laboratory studying crystalline star-alloy artifacts.',
  },
  {
    id: 'alien_crashed_craft',
    name: 'Obsidian Crater — Crashed Spacecraft Site',
    kind: 'crashed_spacecraft',
    category: 'alien',
    x: -1460,
    z: 1020,
    radius: 68,
    requiredClearance: 2,
    interiorType: 'alien_chamber',
    documentId: 'doc_alien_03',
    securityLevel: 'High',
    hasSurveillance: true,
    hasSecretElevator: false,
    description: 'Cordoned containment crater in the outer farmlands containing a gleaming obsidian saucer hull.',
  },
  {
    id: 'alien_bio_facility',
    name: 'Xenobiology Containment Dome',
    kind: 'alien_bio_facility',
    category: 'alien',
    x: 3260,
    z: -480,
    radius: 60,
    requiredClearance: 2,
    interiorType: 'alien_chamber',
    documentId: 'doc_alien_04',
    securityLevel: 'High',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Bioluminescent ecological containment lab built off the Eastern Industrial Isle.',
  },
  {
    id: 'alien_tech_museum',
    name: 'Classified Exo-Tech Vault & Museum',
    kind: 'alien_tech_museum',
    category: 'alien',
    x: 840,
    z: -1220,
    radius: 56,
    requiredClearance: 1,
    interiorType: 'alien_chamber',
    securityLevel: 'Medium',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Private invitation-only archive showcasing mysterious gravity-defying artifacts.',
  },
  {
    id: 'alien_gov_investigation',
    name: 'Directorate of Anomalous Phenomena',
    kind: 'alien_gov_investigation',
    category: 'alien',
    x: -260,
    z: -1210,
    radius: 58,
    requiredClearance: 1,
    awardsClearance: 2,
    interiorType: 'secret_lab',
    documentId: 'doc_alien_06',
    securityLevel: 'High',
    hasSurveillance: true,
    hasSecretElevator: true,
    description: 'Classified government investigation bureau coordinating the state-wide Alien Research Programme.',
  },

  // ---- FICTIONAL MOON LANDING MYSTERY COMPLEX (CONSPIRACY-THEMED FICTION) ----
  {
    id: 'sec_fictional_moon_complex',
    name: 'Project Chandra — Fictional Lunar Complex',
    kind: 'fictional_moon_complex',
    category: 'moon_fiction',
    x: 1410,
    z: 360,
    radius: 78,
    requiredClearance: 0,
    awardsClearance: 2,
    interiorType: 'moon_archive',
    documentId: 'doc_moon_01',
    securityLevel: 'Medium',
    hasSurveillance: true,
    hasSecretElevator: true,
    description:
      'Massive space research complex with Old Lunar Mission Control, Spacecraft Exhibition, Lunar Surface Simulation Lab, Film Archive Vault, and Astronaut Training Dome.',
    fictionalNotice:
      'IN-GAME FICTIONAL MYSTERY: This area is an original fictional conspiracy-themed story inside Indrapur Pradesh, created purely for interactive gameplay exploration.',
  },
];

// ============================================================================
// 5. CLASSIFIED DOCUMENTS & FICTIONAL ARCHIVE FILES (12 COLLECTIBLES)
// ============================================================================
export const CLASSIFIED_DOCUMENTS: ClassifiedDocumentDef[] = [
  {
    id: 'doc_gov_01',
    code: 'IND-SEC-09',
    title: 'Sub-Capitol Vault Blueprint',
    category: 'government',
    locationId: 'sec_underground_gov',
    summary: 'Architectural ledger of the secret underground tunnels linking Capitol Hill and Vindhya Ridge.',
    body: 'Directive 09 authorizes a sealed subterranean monorail beneath Downtown Metropolitan Plaza. Only Clearance Level 2 personnel may operate the Sector-09 elevator shafts.',
  },
  {
    id: 'doc_gov_02',
    code: 'GRD-BLK-14',
    title: 'Garuda Radar Telemetry Anomaly',
    category: 'government',
    locationId: 'sec_military_research',
    summary: 'Unexplained high-velocity radar tracks descending toward the Southwest Agricultural Outskirts.',
    body: 'At 02:14 IST, Garuda Long-Range Radar logged a silent luminous craft crossing 4,200m altitude with zero sonic boom before vanishing near Obsidian Crater.',
  },
  {
    id: 'doc_gov_03',
    code: 'VJR-QTM-07',
    title: 'Quantum Alloy Stress Report',
    category: 'government',
    locationId: 'sec_classified_tech_lab',
    summary: 'Metallurgical tests on self-healing dark alloy fragments recovered from the crater.',
    body: 'Sample 07-X displays zero electrical resistance at room temperature and emits a faint cyan harmonic pulse when exposed to deep-space radio frequencies.',
  },
  {
    id: 'doc_gov_04',
    code: 'TNL-ACC-01',
    title: 'Maintenance Pass — Level 1 Clearance',
    category: 'government',
    locationId: 'sec_underground_tunnel',
    summary: 'Encrypted keycard ledger granting initial Level 1 entry to Indrapur government facilities.',
    body: 'Emergency Tunnel Access Protocol: Present Clearance Card Lv.1 at Capitol Sector-09, Vajra Tech Vault, or Vindhya Ridge checkpoints.',
  },
  {
    id: 'doc_gov_05',
    code: 'VND-BNK-03',
    title: 'Vindhya Peak Seismic Survey',
    category: 'government',
    locationId: 'sec_restricted_mountain',
    summary: 'Acoustic scans reveal a hollow chamber 60 meters beneath the northern mountain granite.',
    body: 'Geophone arrays confirm regular 11-second electromagnetic pulses radiating outward from a sealed beacon buried inside Vindhya Ridge.',
  },
  {
    id: 'doc_gov_06',
    code: 'MHS-CMD-88',
    title: 'Mahasagar Continuity Directive',
    category: 'government',
    locationId: 'sec_underground_command',
    summary: 'Joint command orders linking Mainland Indrapur and Central Island security forces.',
    body: 'Mahasagar Special Gov Security holds Clearance Level 3 authority over maritime radar buoys and Atoll-X quarantine perimeters.',
  },
  {
    id: 'doc_gov_07',
    code: 'OLD-LAB-74',
    title: '1974 Telemetry Tape Transcript',
    category: 'government',
    locationId: 'sec_abandoned_gov_lab',
    summary: 'Dusty magnetic reel recorded before Sector-4 Lab was abruptly evacuated.',
    body: 'Engineer Log: "We tuned the dish toward the western sea and received our own mathematical prime sequence echoed back three seconds later."',
  },
  {
    id: 'doc_gov_08',
    code: 'ISR-ORB-21',
    title: 'ISRA Deep-Space Tracking Log',
    category: 'government',
    locationId: 'sec_restricted_space_lab',
    summary: 'Orbital satellite photographs mapping Atoll-X in the Northwest Ocean.',
    body: 'Thermal imaging of Atoll-X shows an artificial subterranean energy core powering a 30-meter holographic antenna array.',
  },
  {
    id: 'doc_alien_01',
    code: 'EXO-SIG-01',
    title: 'Vindhya Harmonic Signal Recording',
    category: 'alien',
    locationId: 'alien_mountain_center',
    summary: 'Decoded star-map coordinates hidden inside the mysterious mountain transmission.',
    body: 'Signal Analysis: The repeating tone is not natural pulsar noise — it encodes three latitude-longitude waypoints across Indrapur and the Northwest Ocean.',
  },
  {
    id: 'doc_alien_02',
    code: 'EXO-VLT-12',
    title: 'Vault-12 Star-Crystal Resonance',
    category: 'alien',
    locationId: 'alien_underground_lab',
    summary: 'Research notes on benign clean-energy crystals discovered inside the underground chamber.',
    body: 'Chief Xenophysicist Dr. Kavita Rao: "The artifacts are not weapons — they are an automated deep-space ecological probe surveying Earth’s oceans."',
  },
  {
    id: 'doc_alien_03',
    code: 'EXO-CRF-05',
    title: 'Obsidian Craft Hull Schematic',
    category: 'alien',
    locationId: 'alien_crashed_craft',
    summary: 'Structural scan of the intact non-terrestrial scout vessel in Obsidian Crater.',
    body: 'No conventional engines detected. Internal cabin holds a luminous holographic star globe synced directly to Atoll-X Station.',
  },
  {
    id: 'doc_moon_01',
    code: 'FICT-LUNAR-69',
    title: 'Project Chandra — Fictional Film & Simulation Dossier',
    category: 'moon_fiction',
    locationId: 'sec_fictional_moon_complex',
    summary: 'Conflicting fictional records comparing the Lunar Surface Simulation Lab and real ISRA orbital telemetry.',
    body: '[FICTIONAL IN-GAME STORY] Archivist Note: The 1969 Project Chandra Simulation Studio was originally built to rehearse astronaut EVA cameras and produce backup training reels — while the real uncrewed & crewed lunar beacons sit quietly in ISRA’s deep-space archive. Reconciling both vaults solves the state’s greatest conspiracy mystery!',
  },
];

// ============================================================================
// 6. 7-MISSION ALIEN RESEARCH STORYLINE + MOON CONSPIRACY FICTION + SECRET OPS
//    (Kept modular in SECRET_EXPANSION_MISSIONS so MISSION_CATALOG_200 stays 200!)
// ============================================================================
export const SECRET_EXPANSION_MISSIONS: MissionDefinition[] = [
  // ---- 7-MISSION MYSTERIOUS ALIEN RESEARCH STORYLINE ----
  {
    id: 'alien_m1_strange_signals',
    number: 201,
    category: 'alien_mystery',
    chapter: 1,
    chapterTitle: 'Alien Research Arc · Ch. 1',
    difficulty: 'Medium',
    kind: 'alien_investigation',
    title: 'Strange Signals',
    giver: 'Dr. Kavita Rao (Exo-Telemetry)',
    locationName: 'Vindhya Mountain Signal Relay',
    reward: 5500,
    reputationReward: 8,
    awardsClearance: 1,
    unlocksDocumentId: 'doc_alien_01',
    introCutscene: [
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst · Vindhya Observatory',
        locationLabel: 'Vindhya Mountain Range',
        accentColor: '#22d3ee',
        text: 'We just intercepted an impossible harmonic signal pulsing from the remote northern ridge of Vindhya Mountain. Every radio tower in Indrapur went static for four seconds.',
      },
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst · Vindhya Observatory',
        locationLabel: 'Vindhya Signal Relay Center',
        accentColor: '#22d3ee',
        text: 'Climb to the mountain relay outpost, trace the source dish, and recover the raw frequency tape. I am uploading a Level-1 Research Pass once you verify the signal.',
      },
    ],
    outroCutscene: [
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst',
        locationLabel: 'Vindhya Peak Telemetry',
        accentColor: '#22d3ee',
        text: 'Incredible — the waveform embeds coordinates pointing straight to a concealed government bunker! You now hold Clearance Level 1.',
      },
    ],
    checkpoints: [
      { x: 0, z: -378, label: 'Reach Vindhya Observatory Trailhead', objectiveType: 'climb' },
      { x: -68, z: -445, label: 'Scan Strange Signals at Vindhya Relay Center', objectiveType: 'investigate' },
    ],
    description: 'Investigate unusual harmonic radio signals broadcasting from a remote peak in the Vindhya Mountains.',
  },
  {
    id: 'alien_m2_restricted_facility',
    number: 202,
    category: 'alien_mystery',
    chapter: 2,
    chapterTitle: 'Alien Research Arc · Ch. 2',
    difficulty: 'Medium',
    kind: 'alien_investigation',
    title: 'Restricted Facility',
    giver: 'Dr. Kavita Rao',
    locationName: 'Vindhya North Ridge Bunker & Sector-09',
    reward: 6800,
    reputationReward: 10,
    unlockAfterId: 'alien_m1_strange_signals',
    requiredClearance: 1,
    wantedStars: 2,
    unlocksDocumentId: 'doc_gov_05',
    introCutscene: [
      {
        speaker: 'Aarav Verma',
        role: 'Scout & Mechanic',
        locationLabel: 'Downtown Metro Tunnel',
        accentColor: '#f59e0b',
        text: 'Those mountain coordinates lead to two unmarked blast gates — one built into Vindhya North Ridge and another hidden beneath the Capitol Diplomatic District.',
      },
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst',
        locationLabel: 'Encrypted Radio',
        accentColor: '#22d3ee',
        text: 'Watch out for surveillance cameras and regional patrol guards. Locate the hidden facility entrance and bypass the outer checkpoint.',
      },
    ],
    checkpoints: [
      { x: 95, z: -485, label: 'Discover Vindhya North Ridge Hidden Bunker', objectiveType: 'investigate' },
      { x: -180, z: -1310, label: 'Locate Sector-09 Underground Gov Complex', objectiveType: 'investigate' },
    ],
    description: 'Follow the decoded mountain coordinates to discover a hidden restricted government research facility.',
  },
  {
    id: 'alien_m3_classified_investigation',
    number: 203,
    category: 'alien_mystery',
    chapter: 3,
    chapterTitle: 'Alien Research Arc · Ch. 3',
    difficulty: 'Hard',
    kind: 'alien_investigation',
    title: 'Classified Investigation',
    giver: 'Inspector Vikram Deshpande (Confidential)',
    locationName: 'Directorate of Anomalous Phenomena',
    reward: 8200,
    reputationReward: 12,
    unlockAfterId: 'alien_m2_restricted_facility',
    requiredClearance: 1,
    awardsClearance: 2,
    unlocksDocumentId: 'doc_gov_01',
    introCutscene: [
      {
        speaker: 'Directorate Archivist',
        role: 'Confidential Source',
        locationLabel: 'Capitol Diplomatic District',
        accentColor: '#a855f7',
        text: 'Three decades of fictional classified dossiers are locked inside the Directorate of Anomalous Phenomena and Vajra Quantum Lab.',
      },
      {
        speaker: 'Directorate Archivist',
        role: 'Confidential Source',
        locationLabel: 'Encrypted Terminal',
        accentColor: '#a855f7',
        text: 'Retrieve the classified research documents so we can unlock Clearance Level 2 and reach Vault-12.',
      },
    ],
    checkpoints: [
      { x: -260, z: -1210, label: 'Search Directorate of Anomalous Phenomena', objectiveType: 'investigate' },
      { x: 1120, z: -210, label: 'Recover Classified Research Files at Vajra Tech Lab', objectiveType: 'investigate' },
    ],
    description: 'Infiltrate restricted bureaus to uncover fictional classified research documents and earn Level-2 Clearance.',
  },
  {
    id: 'alien_m4_alien_discovery',
    number: 204,
    category: 'alien_mystery',
    chapter: 4,
    chapterTitle: 'Alien Research Arc · Ch. 4',
    difficulty: 'Hard',
    kind: 'alien_investigation',
    title: 'Alien Discovery',
    giver: 'Dr. Kavita Rao',
    locationName: 'Vault-12 Underground Exo-Lab',
    reward: 10500,
    reputationReward: 14,
    unlockAfterId: 'alien_m3_classified_investigation',
    requiredClearance: 2,
    awardsClearance: 3,
    unlocksDocumentId: 'doc_alien_02',
    introCutscene: [
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst',
        locationLabel: 'Deodar Forest Valley',
        accentColor: '#22d3ee',
        text: 'Your Level-2 Clearance card opens the secret elevator hidden in Deodar Wooden-House Valley. Beneath the timber cabins lies Vault-12 — an entire subterranean alien research laboratory.',
      },
    ],
    checkpoints: [
      { x: -1040, z: -940, label: 'Enter Vault-12 Subterranean Alien Research Lab', objectiveType: 'investigate' },
      { x: 840, z: -1220, label: 'Cross-Check Artifact Resonance at Exo-Tech Museum', objectiveType: 'investigate' },
    ],
    description: 'Explore a mysterious underground laboratory and uncover glowing non-terrestrial star-crystal artifacts.',
  },
  {
    id: 'alien_m5_unknown_technology',
    number: 205,
    category: 'alien_mystery',
    chapter: 5,
    chapterTitle: 'Alien Research Arc · Ch. 5',
    difficulty: 'Expert',
    kind: 'alien_investigation',
    title: 'Unknown Technology',
    giver: 'Dr. Kavita Rao',
    locationName: 'Obsidian Crater & Eastern Bio Dome',
    reward: 13000,
    reputationReward: 16,
    unlockAfterId: 'alien_m4_alien_discovery',
    requiredClearance: 2,
    spawnVehicleType: 'suv',
    unlocksDocumentId: 'doc_alien_03',
    introCutscene: [
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst',
        locationLabel: 'Obsidian Crater Perimeter',
        accentColor: '#38bdf8',
        text: 'Vault-12 records confirm an intact unidentified spacecraft resting inside Obsidian Crater in the outer agricultural outskirts. Its propulsion ring is still humming with blue plasma.',
      },
    ],
    checkpoints: [
      { x: -1460, z: 1020, label: 'Investigate Crashed Unidentified Spacecraft at Obsidian Crater', objectiveType: 'investigate' },
      { x: 3260, z: -480, label: 'Analyze Biological Samples at Eastern Containment Dome', objectiveType: 'sail' },
    ],
    description: 'Investigate an unidentified crashed spacecraft and analyze its unknown propulsion & bioluminescent technology.',
  },
  {
    id: 'alien_m6_secret_island',
    number: 206,
    category: 'alien_mystery',
    chapter: 6,
    chapterTitle: 'Alien Research Arc · Ch. 6',
    difficulty: 'Expert',
    kind: 'alien_investigation',
    title: 'Secret Island',
    giver: 'Captain Meera Joshi (Pilot)',
    locationName: 'Atoll-X Hidden Research Island',
    reward: 16500,
    reputationReward: 20,
    unlockAfterId: 'alien_m5_unknown_technology',
    requiredClearance: 3,
    awardsClearance: 4,
    spawnVehicleType: 'helicopter',
    wantedStars: 3,
    checkpoints: [
      { x: -720, z: -3080, label: 'Refuel & Gather Maritime Charts at Kaveri Harbour', objectiveType: 'sail' },
      { x: -2420, z: -2680, label: 'Infiltrate Atoll-X Restricted Island Research Station', objectiveType: 'investigate' },
    ],
    introCutscene: [
      {
        speaker: 'Meera Joshi',
        role: 'Pilot & Expedition Lead',
        locationLabel: 'Northern Ocean Airspace',
        accentColor: '#34d399',
        text: 'The spacecraft’s holographic star-globe points to Atoll-X — a restricted research island scrubbed from standard maritime charts in the Northwest Ocean. Take the Garuda Helicopter or a fast boat!',
      },
    ],
    description: 'Travel across the expanded ocean to the restricted Atoll-X Island Research Station to earn Level-4 Clearance.',
  },
  {
    id: 'alien_m7_final_discovery',
    number: 207,
    category: 'alien_mystery',
    chapter: 7,
    chapterTitle: 'Alien Research Arc · Finale',
    difficulty: 'Master',
    kind: 'alien_investigation',
    title: 'Final Discovery',
    giver: 'Dr. Kavita Rao & Director Menon',
    locationName: 'Atoll-X Core → Mahasagar Command → ISRA Spaceport',
    reward: 28000,
    reputationReward: 30,
    unlockAfterId: 'alien_m6_secret_island',
    requiredClearance: 4,
    unlocksDocumentId: 'doc_gov_08',
    introCutscene: [
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst',
        locationLabel: 'Atoll-X Deep Chamber',
        accentColor: '#a78bfa',
        text: 'With Clearance Level 4, we can finally open the central relay at Mahasagar Command and ISRA Spaceport to reveal the entire truth behind the Alien Research Programme.',
      },
    ],
    outroCutscene: [
      {
        speaker: 'Dr. Kavita Rao',
        role: 'Chief Signal Analyst',
        locationLabel: 'ISRA Vikram Spaceport',
        accentColor: '#22d3ee',
        text: 'Mystery solved! The star-probe was a peaceful deep-space ecological observer responding to ISRA’s orbital beacon. Indrapur Pradesh now leads clean quantum energy research!',
      },
    ],
    checkpoints: [
      { x: 2910, z: 2740, label: 'Unlock Level-4 Archive at Mahasagar Command Bunker', objectiveType: 'investigate' },
      { x: 485, z: 270, label: 'Transmit Peaceful Reply at ISRA Deep-Space Vault', objectiveType: 'space' },
    ],
    description: 'Uncover the complete fictional story behind the Alien Research Programme and transmit Indrapur’s peaceful orbital reply.',
  },

  // ---- FICTIONAL MOON LANDING MYSTERY MISSIONS (EXPLICIT CONSPIRACY-FICTION STORYTELLING) ----
  {
    id: 'moon_m1_archive_anomaly',
    number: 208,
    category: 'moon_conspiracy_fiction',
    chapter: 1,
    chapterTitle: 'Fictional Lunar Mystery · Part 1',
    difficulty: 'Medium',
    kind: 'moon_fiction_mystery',
    title: 'Lunar Archive Anomaly (Fictional Mystery)',
    giver: 'Prof. Arvind Gokhale (Historian)',
    locationName: 'Project Chandra Fictional Lunar Complex',
    reward: 8500,
    reputationReward: 12,
    awardsClearance: 2,
    unlocksDocumentId: 'doc_moon_01',
    introCutscene: [
      {
        speaker: 'Prof. Arvind Gokhale',
        role: 'Space Museum Historian',
        locationLabel: 'Project Chandra Complex (Fictional Story)',
        accentColor: '#fbbf24',
        fictionalTag: 'FICTIONAL CONSPIRACY-THEMED GAME STORY',
        text: 'Welcome to Project Chandra! Inside this fictional conspiracy-themed mystery, rumors swirl about an old Lunar Surface Simulation Lab and sealed 1969 Film Archive Room.',
      },
      {
        speaker: 'Prof. Arvind Gokhale',
        role: 'Space Museum Historian',
        locationLabel: 'Old Lunar Mission Control',
        accentColor: '#fbbf24',
        fictionalTag: 'FICTIONAL CONSPIRACY-THEMED GAME STORY',
        text: 'Inspect the Old Mission Control consoles, examine the Lunar Simulation Stage, and compare the conflicting fictional archive reels against ISRA’s orbital logs.',
      },
    ],
    checkpoints: [
      { x: 1410, z: 360, label: 'Explore Project Chandra Lunar Complex & Film Archive', objectiveType: 'investigate' },
      { x: 410, z: 220, label: 'Cross-Verify Telemetry at ISRA Vikram Spaceport', objectiveType: 'investigate' },
    ],
    description: 'Fictional conspiracy-themed mystery: explore the Lunar Surface Simulation Lab & Film Archive to investigate conflicting fictional records.',
  },
  {
    id: 'moon_m2_simulation_truth',
    number: 209,
    category: 'moon_conspiracy_fiction',
    chapter: 2,
    chapterTitle: 'Fictional Lunar Mystery · Finale',
    difficulty: 'Hard',
    kind: 'moon_fiction_mystery',
    title: 'Simulation Chamber Secrets (Fictional Mystery)',
    giver: 'Prof. Arvind Gokhale',
    locationName: 'Underground Lunar Vault → Abandoned Sector-4',
    reward: 14000,
    reputationReward: 18,
    unlockAfterId: 'moon_m1_archive_anomaly',
    unlocksDocumentId: 'doc_gov_07',
    introCutscene: [
      {
        speaker: 'Prof. Arvind Gokhale',
        role: 'Space Museum Historian',
        locationLabel: 'Film Archive Vault',
        accentColor: '#fbbf24',
        fictionalTag: 'FICTIONAL CONSPIRACY-THEMED GAME STORY',
        text: 'The missing training film reel was moved to Old Sector-4 Abandoned Lab. Recover it and return to Project Chandra to publish the full fictional documentary!',
      },
    ],
    outroCutscene: [
      {
        speaker: 'Prof. Arvind Gokhale',
        role: 'Space Museum Historian',
        locationLabel: 'Project Chandra Exhibition Hall',
        accentColor: '#fbbf24',
        fictionalTag: 'FICTIONAL CONSPIRACY-THEMED GAME STORY',
        text: 'Case closed! The simulation dome was an astronaut camera rehearsal stage — and the real lunar beacon awaits whenever you launch Indra-V1 to the Moon!',
      },
    ],
    checkpoints: [
      { x: -1160, z: 390, label: 'Recover Missing Reel at Abandoned Sector-4 Lab', objectiveType: 'investigate' },
      { x: 1410, z: 360, label: 'Complete Historical Exhibition at Project Chandra', objectiveType: 'investigate' },
    ],
    description: 'Solve the fictional Project Chandra lunar archive mystery by recovering the missing training reel from Sector-4.',
  },

  // ---- SECRET GOVERNMENT & UNDERGROUND FACILITY MISSIONS ----
  {
    id: 'secret_ops_tunnel_run',
    number: 210,
    category: 'secret_ops',
    chapter: 1,
    chapterTitle: 'Classified Operations',
    difficulty: 'Hard',
    kind: 'secret_infiltration',
    title: 'Underground Tunnel Blackout Audit',
    giver: 'Chief Security Advisor',
    locationName: 'Sub-Metro Tunnel → Garuda Black-Site',
    reward: 9500,
    reputationReward: 14,
    wantedStars: 2,
    unlocksDocumentId: 'doc_gov_04',
    checkpoints: [
      { x: 120, z: -790, label: 'Inspect Sub-Metro Secret Tunnel Entrance', objectiveType: 'investigate' },
      { x: -440, z: -55, label: 'Verify Security Scanners at Garuda Black-Site', objectiveType: 'investigate' },
    ],
    description: 'Navigate secret underground government access points and audit restricted perimeter security.',
  },
];

// ============================================================================
// 7. PURE HELPER FUNCTIONS FOR REAL ESTATE, DISCOVERY, CLEARANCE & CITIES
// ============================================================================
export function createInitialMegaWorldProgress(): MegaWorldProgressState {
  const cityReputations: Record<string, number> = {};
  for (const c of CITY_GOVERNMENTS) {
    cityReputations[c.id] = c.id === 'city_indrapur' ? 52 : 35;
  }
  return {
    clearanceLevel: 0,
    discoveredSecrets: [],
    discoveredDistricts: ['dist_downtown_metro'],
    collectedDocuments: [],
    leasedProperties: [],
    propertyCustomizations: {
      prop_shanti_flat: {
        wallColor: '#f4e8d6',
        layout: 'classic',
        leasedOut: false,
        storedItems: ['Starter Watch', 'Indrapur City Map'],
      },
    },
    cityReputations,
    homeStorage: ['Spare Medkit', 'Vintage Camera', 'Rajwada Souvenir'],
    activeTvChannel: 0,
  };
}

export function getMegaDistrictAt(x: number, z: number): MegaDistrictDef | null {
  let closest: MegaDistrictDef | null = null;
  let bestD = Infinity;
  for (let i = 0; i < MEGA_DISTRICTS.length; i++) {
    const d = MEGA_DISTRICTS[i];
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist <= d.radius && dist < bestD) {
      bestD = dist;
      closest = d;
    }
  }
  return closest;
}

export function getCityGovernmentAt(x: number, z: number): CityGovernmentDef {
  for (let i = 0; i < CITY_GOVERNMENTS.length; i++) {
    const city = CITY_GOVERNMENTS[i];
    if (Math.hypot(x - city.x, z - city.z) <= city.radius) {
      return city;
    }
  }
  // Nearest city fallback
  let nearest = CITY_GOVERNMENTS[0];
  let bestD = Infinity;
  for (let i = 0; i < CITY_GOVERNMENTS.length; i++) {
    const d = Math.hypot(x - CITY_GOVERNMENTS[i].x, z - CITY_GOVERNMENTS[i].z);
    if (d < bestD) {
      bestD = d;
      nearest = CITY_GOVERNMENTS[i];
    }
  }
  return nearest;
}

export function getNearbySecretLocation(
  x: number,
  z: number,
  maxRange = 46
): { secret: SecretLocationDef; distance: number } | null {
  let best: SecretLocationDef | null = null;
  let bestD = maxRange;
  for (let i = 0; i < SECRET_LOCATIONS.length; i++) {
    const s = SECRET_LOCATIONS[i];
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best ? { secret: best, distance: bestD } : null;
}

export function canAccessSecretLocation(
  secret: SecretLocationDef,
  clearanceLevel: number
): { allowed: boolean; reason?: string } {
  if (clearanceLevel >= secret.requiredClearance) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `Requires Clearance Card Lv.${secret.requiredClearance} (You hold Lv.${clearanceLevel}). Complete Alien/Secret missions or find access cards!`,
  };
}

export function computePropertySellValue(prop: PropertyCatalogItem): number {
  return Math.max(500, Math.round(prop.price * 0.8));
}

export function computeRealEstateHourlyCashflow(
  ownedPropertyIds: string[],
  leasedPropertyIds: string[],
  catalog: PropertyCatalogItem[] = MEGA_PROPERTY_CATALOG
): { grossRent: number; totalUpkeep: number; netHourlyIncome: number; leasedCount: number } {
  let grossRent = 0;
  let totalUpkeep = 0;
  let leasedCount = 0;
  for (const id of ownedPropertyIds) {
    const prop = catalog.find((p) => p.id === id);
    if (!prop) continue;
    totalUpkeep += prop.upkeepPerHour;
    if (leasedPropertyIds.includes(id)) {
      grossRent += prop.monthlyRentIncome;
      leasedCount++;
    }
  }
  return {
    grossRent,
    totalUpkeep,
    netHourlyIncome: grossRent - totalUpkeep,
    leasedCount,
  };
}

export function computeExplorationProgress(progress: MegaWorldProgressState): {
  discoveredDistricts: number;
  totalDistricts: number;
  discoveredSecrets: number;
  totalSecrets: number;
  collectedDocuments: number;
  totalDocuments: number;
  percent: number;
} {
  const totalDistricts = MEGA_DISTRICTS.length;
  const totalSecrets = SECRET_LOCATIONS.length;
  const totalDocuments = CLASSIFIED_DOCUMENTS.length;
  const discoveredDistricts = Math.min(totalDistricts, progress.discoveredDistricts.length);
  const discoveredSecrets = Math.min(totalSecrets, progress.discoveredSecrets.length);
  const collectedDocuments = Math.min(totalDocuments, progress.collectedDocuments.length);
  const totalUnits = totalDistricts + totalSecrets + totalDocuments;
  const doneUnits = discoveredDistricts + discoveredSecrets + collectedDocuments;
  return {
    discoveredDistricts,
    totalDistricts,
    discoveredSecrets,
    totalSecrets,
    collectedDocuments,
    totalDocuments,
    percent: Math.round((doneUnits / Math.max(1, totalUnits)) * 100),
  };
}

export function getHomeRoomAtLocalPos(localX: number, localZ: number, floorNumber: number): string {
  if (floorNumber === 3) return 'Rooftop Terrace & Sky Deck';
  if (floorNumber === 2) {
    if (localX > 3.8 && localZ > 1.0) return 'Master Bedroom Suite';
    if (localX < -3.5) return 'Study & Computer Office';
    if (localZ > 5.5) return 'Upper Balcony View';
    return 'Upper Lounge Hall';
  }
  if (localX < -4.2 && localZ < -2.2) return 'Guest Bedroom';
  if (localX > 4.2 && localZ < -2.0) return 'Kitchen & Dining Bar';
  if (localX > 4.5 && localZ > 3.0) return 'Private Bathroom & Spa';
  if (localX < -4.5 && localZ > 4.5) return 'Garage & Storage Bay';
  return 'Living Room & Entertainment Lounge';
}

export function isSecretExpansionMissionUnlocked(
  mission: MissionDefinition,
  completedIds: string[],
  clearanceLevel: number
): { unlocked: boolean; reason?: string } {
  if (mission.unlockAfterId && !completedIds.includes(mission.unlockAfterId)) {
    return { unlocked: false, reason: 'Complete prior story mission first' };
  }
  if (mission.requiredClearance !== undefined && clearanceLevel < mission.requiredClearance) {
    return { unlocked: false, reason: `Requires Clearance Card Lv.${mission.requiredClearance}` };
  }
  return { unlocked: true };
}

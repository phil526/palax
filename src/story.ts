import type { LevelId } from './level/level';

// The story told round the missions: the prologue, what is said before each one, what is found
// after it, and the archive.
//
// What the brief fixes: the Palax system and its six bodies, the orbital routes and hyperspace
// corridors, Nero and the Sunlance, the Resistance, the three factions and their leaders, each
// mission's job, and that Nero is looking for his missing squadron and for the hidden forces
// pulling Palax apart. Lines marked `draft` below go beyond that. They are a STORY DRAFT to be
// confirmed, changed or thrown away, not canon: how the five missions lead into one another, what
// is found after each, the leaders' motives, and everything about Lyria and its signal.

export interface Line { t: string; draft?: boolean }
const B = (...t: string[]): Line[] => t.map((s) => ({ t: s }));
const D = (...t: string[]): Line[] => t.map((s) => ({ t: s, draft: true }));

// Shown once, before the first mission (and again from the archive). Each page is a few lines.
export const PROLOGUE: string[][] = [
  ['THE PALAX SYSTEM.', 'FIVE WORLDS UNDER ONE SUN, SOLARIS,', 'JOINED BY ORBITAL ROUTES', 'AND HYPERSPACE CORRIDORS.'],
  ['THEN, ONE BY ONE, THE ROUTES BEGAN TO CLOSE.', 'RAIDERS ON KORAN. LIVING SHIPS OVER VELTA.', 'THE FORGES OF DRAXIS BURNING NIGHT AND DAY.'],
  ['THE RESISTANCE SENT A SQUADRON TO FIND OUT', 'WHO WAS PULLING THE SYSTEM APART.', '', 'THE SQUADRON DID NOT COME BACK.'],
  ['ONE PILOT IS STILL LOOKING FOR THEM.', '', 'NERO.', 'SUNLANCE N-01.'],
];

export interface Chapter {
  story: string[];              // on the system map, before the mission (up to 70 letters a line)
  world: string[];              // the world in two short lines (from the brief)
  faction: string;
  leader: { who: string; name: string; lines: string[] };
  nero: string;                 // what Nero says to it
  tour: string[];               // one line under each of the three fly-over shots, and one for the arena
  debrief: string[];            // what is found afterwards: two lines on the results screen
}

export const STORY: Record<LevelId, Chapter> = {
  koran: {
    story: [
      'THE SQUADRON\'S LAST KNOWN HEADING WAS THE KORAN FRONTIER.',
      'THE DUST JACKALS HOLD THE CANYONS THERE NOW, AND THEY ARE FLYING',
      'BETTER SHIPS THAN SCAVENGERS SHOULD HAVE. SOMEBODY IS SUPPLYING THEM.',
      'RIXA KNOWS WHO. HER COMMAND RIG WAITS AT THE END OF THE CANYON.',
    ],
    world: ['ROCKY DESERT FRONTIER: RAIDERS,', 'MINING SETTLEMENTS AND DUST.'],
    faction: 'DUST JACKALS',
    leader: { who: 'rixa', name: 'RIXA "THE JACKAL"', lines: ['MERCENARY WARLORD. SHE FIGHTS FOR', 'WHOEVER PAYS, AND SOMEBODY IS PAYING.'] },
    nero: 'IN AND OUT. ALL I WANT IS A NAME.',
    tour: [
      'THE OLD ORE ROADS. THE MINES SHUT WHEN THE ROUTES DID.',
      'THE MINING BRIDGE, CUT BY THE JACKALS TO KEEP THE FRONTIER FOR THEMSELVES.',
      'A RAIDER TOWN, BUILT FROM WHAT THE CONVOYS WERE CARRYING.',
      'THE SCRAP-HAULER: RIXA\'S COMMAND RIG, AND HER THRONE.',
    ],
    debrief: ['IN THE WRECK: ENGINES THAT WERE', 'GROWN, NOT BUILT. VELTA GROWS THEM.'],
  },
  velta: {
    story: [
      'THE JACKALS\' ENGINES WERE GROWN ON VELTA, WHERE THE VERDANT ASCENDANCY',
      'RAISES ITS SHIPS LIKE A CROP. A CONVOY OF LIVING SHIPS IS LEAVING THE',
      'SKYROOT WITH A CARGO THE ASCENDANCY WANTS NOBODY TO SEE.',
      'CATCH THE CONVOY. FIND OUT WHAT IT CARRIES, AND WHO IT IS FOR.',
    ],
    world: ['JUNGLE PLANET: GIANT TREES,', 'WATERFALLS AND BIO-TECHNOLOGY.'],
    faction: 'VERDANT ASCENDANCY',
    leader: { who: 'selaen', name: 'HIGH MATRON SELAEN', lines: ['SHE SPEAKS FOR THE ASCENDANCY. HER', 'SHIPS ARE ALIVE, AND LOYAL TO HER.'] },
    nero: 'A FOREST THAT SHOOTS BACK. FINE.',
    tour: [
      'THE SKYROOT: TREES SO OLD THEY HAVE GROWN INTO ONE ANOTHER.',
      'A LIVING ARK. THE ASCENDANCY DOES NOT BUILD ITS SHIPS. IT RAISES THEM.',
      'THE BIO-SANCTUM, WHERE THE SEED CORES ARE KEPT.',
      'THE THORN SPINE. IT HAS NEVER LEFT THE CORE IT GUARDS.',
    ],
    debrief: ['THE SEED CORE WAS A POWER SOURCE,', 'CRATED FOR DRAXIS AND THE LEGION.'],
  },
  draxis: {
    story: [
      'THE SEED CORE WAS BOUND FOR DRAXIS. IN ITS GREAT FOUNDRY THE OBSIDIAN',
      'LEGION IS BUILDING SOMETHING THAT NEEDS A LIVING CORE TO RUN, AND IT',
      'HAS BEEN ARMING THE JACKALS TO KEEP EVERY OTHER EYE ON THE FRONTIER.',
      'BREAK THE FOUNDRY BEFORE WHAT IS INSIDE IT WALKS OUT.',
    ],
    world: ['VOLCANIC INDUSTRIAL WORLD,', 'HELD BY MILITARY FORCES.'],
    faction: 'OBSIDIAN LEGION',
    leader: { who: 'vorax', name: 'HIGH PRAETOR VORAX', lines: ['HE COMMANDS THE LEGION, AND THINKS', 'PALAX NEEDS ONE HAND TO RULE IT.'] },
    nero: 'HOT, LOUD AND WELL DEFENDED. STAY LOW.',
    tour: [
      'THE FLAK LINE. NOTHING FLIES THIS VALLEY WITHOUT THE LEGION\'S LEAVE.',
      'THE REACTOR TRENCH, WHICH FEEDS EVERY FORGE ON THE PLANET.',
      'THE MECH FOUNDRY. WAR MACHINES, HALF BUILT, IN ROWS.',
      'THE MAGMA TITAN. THE FOUNDRY WAS BUILT ROUND IT.',
    ],
    debrief: ['THE FOUNDRY IS DOWN, BUT ONE HULL', 'LEFT FIRST. IT IS BOUND FOR NEXUS.'],
  },
  nexus: {
    story: [
      'THE DREADNOUGHT IS OVER NEXUS, THE CAPITAL, AND THE LEGION HAS COME',
      'WITH IT. WHOEVER HOLDS THE RING CITY HOLDS EVERY ROUTE IN THE SYSTEM.',
      'THE DEFENCE GRID IS FAILING AND THE RESISTANCE HAS ONE SHIP CLOSE',
      'ENOUGH TO MATTER. BREAK THROUGH THE RING AND BRING THE FLAGSHIP DOWN.',
    ],
    world: ['RINGED CAPITAL OF THE SYSTEM,', 'WITH ENORMOUS ORBITAL CITIES.'],
    faction: 'OBSIDIAN LEGION',
    leader: { who: 'vorax', name: 'HIGH PRAETOR VORAX', lines: ['HIS FLAGSHIP HANGS OVER THE', 'CAPITAL. HE IS ABOARD IT.'] },
    nero: 'IF THE CAPITAL GOES, IT ALL GOES.',
    tour: [
      'THE TRAFFIC CORRIDORS. HALF OF PALAX PASSES THROUGH THE RING.',
      'THE DOCKYARDS, WHERE THE CAPITAL\'S OWN SHIPS WERE CAUGHT AT ANCHOR.',
      'THE SKYBRIDGES OF THE CAPITAL DISTRICT.',
      'THE OBSIDIAN DREADNOUGHT, BROADSIDE ON, ITS MAIN GUN RUN OUT.',
    ],
    debrief: ['IN THE FLAGSHIP\'S LOG, EVERY ORDER', 'FOLLOWS A SIGNAL. FROM LYRIA.'],
  },
  lyria: {
    story: [
      'A SIGNAL NOBODY CAN PLACE IS COMING FROM UNDER THE ICE OF LYRIA.',
      'IT WAS HEARD ON KORAN BEFORE THE RAIDS, ON VELTA BEFORE THE CONVOYS,',
      'ON DRAXIS BEFORE THE FOUNDRY WAS LIT. THE SQUADRON WAS TRACING IT',
      'WHEN IT VANISHED. FIND WHAT IS SENDING IT, AND SHUT IT DOWN.',
    ],
    world: ['FROZEN WORLD: GLACIERS, ICE', 'CAVERNS AND RESEARCH STATIONS.'],
    faction: 'UNKNOWN',
    leader: { who: 'signal', name: 'UNKNOWN SIGNAL', lines: ['NO SHIP, NO FLAG AND NO VOICE.', 'ONLY THE SIGNAL, REPEATING.'] },
    nero: 'THEY CAME THIS WAY. SO DO I.',
    tour: [
      'LYRIA. THE RESEARCH TEAMS LEFT WHEN THE ROUTES CLOSED.',
      'UNDER THE GLACIER, THE ICE IS OLDER THAN THE COLONIES.',
      'THE STATION WAS ABANDONED. ITS GUNS WERE NOT.',
      'THE SOURCE. NOBODY IN PALAX BUILT THIS.',
    ],
    debrief: ['ITS LAST BURST WAS NOT AIMED AT', 'ANY WORLD IN PALAX. IT WENT OUT.'],
  },
};

// ---- the archive ------------------------------------------------------------------------------
// An entry opens when its mission does (`after` is the mission that must be flown first, or
// nothing). Plain lines are the brief's; draft lines are this build's story draft.
export interface Entry { name: string; sub: string; after?: LevelId; lines: Line[]; model?: string } // model: what the archive's viewer turns for this entry
export interface Shelf { name: string; entries: Entry[] }

export const ARCHIVE: Shelf[] = [
  { name: 'WORLDS', entries: [
    { name: 'SOLARIS', sub: 'THE SUN', lines: B('THE CENTRAL STAR THAT POWERS THE SYSTEM.', 'BRIGHT GOLD, ORANGE AND SOLAR PLASMA.', 'THE WORLDS ARE JOINED BY ORBITAL ROUTES', 'AND HYPERSPACE CORRIDORS.') },
    { name: 'KORAN', sub: 'DESERT FRONTIER', lines: [...B('ROCKY DESERT FRONTIER OF RAIDERS AND', 'MINING SETTLEMENTS. SANDSTONE, RUST AND DUST.', 'HELD BY THE DUST JACKALS.'), ...D('THE MINES SHUT WHEN THE ROUTES CLOSED, AND', 'THE JACKALS TOOK WHAT WAS LEFT.')] },
    { name: 'VELTA', sub: 'JUNGLE WORLD', after: 'koran', lines: [...B('JUNGLE PLANET OF GIANT TREES, WATERFALLS AND', 'BIO-TECHNOLOGY. HOME OF THE VERDANT ASCENDANCY.'), ...D('ITS OLDEST TREES HAVE GROWN INTO ONE ANOTHER:', 'THE SKYROOT. SHIPS ARE RAISED HERE, NOT BUILT.')] },
    { name: 'DRAXIS', sub: 'FORGE WORLD', after: 'velta', lines: [...B('VOLCANIC INDUSTRIAL WORLD CONTROLLED BY', 'MILITARY FORCES: BLACK IRON, MAGMA AND FOUNDRIES.', 'SEAT OF THE OBSIDIAN LEGION.'), ...D('ONE REACTOR TRENCH FEEDS EVERY FORGE ON IT.')] },
    { name: 'NEXUS', sub: 'THE CAPITAL', after: 'draxis', lines: [...B('RINGED PLANETARY CAPITAL WITH ENORMOUS', 'ORBITAL CITIES, TRAFFIC CORRIDORS AND DOCKYARDS.'), ...D('EVERY ROUTE IN PALAX RUNS THROUGH THE RING.', 'WHOEVER HOLDS IT HOLDS THE SYSTEM.')] },
    { name: 'LYRIA', sub: 'ICE WORLD', after: 'nexus', lines: [...B('FROZEN WORLD OF GLACIERS, ICE CAVERNS AND', 'RESEARCH STATIONS.'), ...D('THE STATIONS WERE ABANDONED WHEN THE ROUTES', 'CLOSED. SOMETHING UNDER THE ICE IS STILL', 'TRANSMITTING.')] },
  ] },
  { name: 'FACTIONS', entries: [
    { name: 'PALAX RESISTANCE', sub: 'NERO\'S SIDE', lines: [...B('NERO\'S AFFILIATION. WHITE, GRAPHITE, AMBER AND', 'CYAN, UNDER A TRIANGULAR INSIGNIA.'), ...D('IT SENT A SQUADRON TO FIND WHO WAS CLOSING', 'THE ROUTES. THE SQUADRON HAS NOT COME BACK.')] },
    { name: 'DUST JACKALS', sub: 'KORAN', lines: [...B('DESERT RAIDERS, MERCENARIES AND SCAVENGERS.', 'FAST FIGHTERS, DRONES, IMPROVISED WEAPONS,', 'HEAVY TRANSPORTS AND CANYON AMBUSHES.', 'LED BY RIXA "THE JACKAL".')] },
    { name: 'VERDANT ASCENDANCY', sub: 'VELTA', after: 'koran', lines: [...B('BIO-TECHNOLOGICAL FACTION OF ORGANIC', 'SPACECRAFT, LIVING ARMOUR AND ADVANCED ENERGY', 'SYSTEMS. LED BY HIGH MATRON SELAEN.'), ...D('IT SELLS WHAT IT GROWS, AND DOES NOT ASK WHY.')] },
    { name: 'OBSIDIAN LEGION', sub: 'DRAXIS', after: 'velta', lines: [...B('MILITARISTIC INDUSTRIAL EMPIRE OF HEAVILY', 'ARMOURED SHIPS, LARGE WAR MACHINES AND MASSIVE', 'FOUNDRIES. LED BY HIGH PRAETOR VORAX.'), ...D('IT ARMED THE JACKALS TO KEEP EVERY EYE ON THE', 'FRONTIER WHILE IT BUILT A FLAGSHIP.')] },
  ] },
  { name: 'PEOPLE', entries: [
    { name: 'NERO', sub: 'RESISTANCE PILOT', lines: B('AN ELITE PILOT AND A RELUCTANT LEADER, WITH A', 'REBELLIOUS STREAK. HE FLIES THE SUNLANCE N-01.', 'HE IS LOOKING FOR HIS MISSING SQUADRON, AND FOR', 'THE HIDDEN FORCES PULLING PALAX APART.') },
    { name: 'RIXA "THE JACKAL"', sub: 'DUST JACKALS', lines: [...B('MERCENARY WARLORD OF THE DUST JACKALS.'), ...D('SHE COMMANDS FROM THE SCRAP-HAULER AND FIGHTS', 'FOR WHOEVER PAYS.')] },
    { name: 'HIGH MATRON SELAEN', sub: 'VERDANT ASCENDANCY', after: 'koran', lines: [...B('LEADER OF THE VERDANT ASCENDANCY.'), ...D('SHE SPEAKS FOR THE ASCENDANCY. ITS LIVING SHIPS', 'ANSWER TO HER.')] },
    { name: 'HIGH PRAETOR VORAX', sub: 'OBSIDIAN LEGION', after: 'velta', lines: [...B('LEADER OF THE OBSIDIAN LEGION.'), ...D('HE THINKS PALAX NEEDS ONE HAND TO RULE IT, AND', 'MEANS IT TO BE HIS. HE FLIES HIS FLAG FROM THE', 'OBSIDIAN DREADNOUGHT.')] },
    { name: 'EMBER', sub: 'RESISTANCE PILOT', lines: D('A RESISTANCE PILOT IN A GOLD SUNLANCE, MET OVER', 'KORAN WITH TWO RAIDERS BEHIND HER. PULL THEM', 'OFF AND SHE FLIES YOUR WING TO THE END OF THE', 'ROUTE. (A SUGGESTED WINGMAN: NOT YET CONFIRMED.)') },
    { name: 'ANVIL', sub: 'RESISTANCE PILOT', after: 'koran', lines: D('A RESISTANCE PILOT IN A GRAPHITE SUNLANCE WHO', 'WORKS THE ROUTES ROUND VELTA AND THE CAPITAL.', 'SLOW TO TALK AND HARD TO SHAKE.', '(A SUGGESTED WINGMAN: NOT YET CONFIRMED.)') },
  ] },
  { name: 'SHIPS', entries: [
    { name: 'SUNLANCE N-01', model: 'ship:sunlance:koran', sub: 'INTERCEPTOR', lines: B('A COMPACT, AGGRESSIVE SINGLE-SEAT INTERCEPTOR.', 'LONG POINTED NOSE, SWEPT VARIABLE WINGS, TWIN', 'PULSE ENGINES BURNING CYAN, AMBER CANOPY.', 'ABOUT 15.8 METRES LONG.') },
    { name: 'SANDSTING', model: 'ship:sandsting:koran', sub: 'JACKAL INTERCEPTOR', lines: B('THE DUST JACKALS\' OWN FIGHTER: PATCHWORK TAN', 'AND ORANGE ARMOUR, A LONG NOSE, SWEPT WINGS', 'AND EXPOSED ENGINES.') },
    { name: 'RAZORWING', model: 'ship:razorwing:koran', sub: 'INTERCEPTOR', lines: B('DARK GUNMETAL, SHARP SWEPT WINGS, ANGULAR FINS', 'AND RED MARKINGS. SMALL, SHARP AND FAST.') },
    { name: 'HUNTER COMBAT DRONE', model: 'ship:drone:koran', sub: 'AUTONOMOUS', lines: B('A COMPACT DRONE WITH ONE ROUND RED SENSOR,', 'WING-LIKE STABILISERS AND GUN PODS.', 'THEY HUNT IN SWARMS.') },
    { name: 'JACKAL HEAVY GUNSHIP', model: 'ship:gunship:koran', sub: 'DUST JACKALS', lines: B('A LARGE ARMOURED VESSEL IN DARK RED AND', 'GRAPHITE: A MASSIVE SLAB OF A HULL, TWIN', 'FORWARD PLASMA CANNONS, MISSILES, BIG ENGINES.') },
    { name: 'SCYTHE ENERGY SHIP', model: 'ship:scythe:draxis', sub: 'BEAM CRAFT', after: 'velta', lines: B('CURVED AND ALMOST INSECT-LIKE: TWO HUGE BLADE', 'WINGS ROUND A RED EMITTER. IT CHARGES, FIRES A', 'BEAM AND MOVES TO A NEW PLACE.') },
    { name: 'PHASE HUNTER', model: 'ship:phase:nexus', sub: 'ELITE STEALTH', after: 'draxis', lines: B('A SINISTER ELITE STEALTH FIGHTER: HOOKED WINGS,', 'BLACK ARMOUR, THIN RED LINES OF ENERGY.', 'IT CLOAKS, AND COMES BACK SOMEWHERE ELSE.') },
  ] },
  { name: 'GIANTS', entries: [
    { name: 'SCRAP-HAULER', model: 'boss:koran', sub: 'COMMAND RIG', lines: [...B('AN ENORMOUS ARMOURED INDUSTRIAL VEHICLE, AND', 'THE DUST JACKALS\' COMMAND PLATFORM.'), ...D('RIXA RULES THE FRONTIER FROM ITS DECK.')] },
    { name: 'THORN SPINE', model: 'boss:velta', sub: 'SEED CORE KEEPER', after: 'koran', lines: [...B('A LARGE ORGANIC ENERGY CRAFT THAT GUARDS THE', 'SEED CORE ON VELTA.'), ...D('IT IS ROOTED OVER THE CORE AND HAS NEVER', 'LEFT IT.')] },
    { name: 'MAGMA TITAN', model: 'boss:draxis', sub: 'WAR MECH', after: 'velta', lines: [...B('A GIGANTIC INDUSTRIAL WAR MECH: THICK ANGULAR', 'ARMOUR, HUGE LIMBS, BRIGHT MAGMA CRACKS.'), ...D('THE DRAXIS FOUNDRY WAS BUILT ROUND IT.')] },
    { name: 'OBSIDIAN DREADNOUGHT', model: 'boss:nexus', sub: 'FLAGSHIP', after: 'draxis', lines: [...B('A MASSIVE FLAGSHIP WITH ARMOURED SECTIONS,', 'SHIELD GENERATORS, EXTERNAL TURRETS AND A', 'CENTRAL CORE.'), ...D('BUILT ON DRAXIS IN SECRET. IT NEEDED A LIVING', 'CORE TO RUN.')] },
    { name: 'SIGNAL CORE', model: 'boss:lyria', sub: 'ORIGIN UNKNOWN', after: 'nexus', lines: D('AN OBELISK OF OLD ICE UNDER LYRIA, WITH A', 'HEART OF LIGHT. IT WAS SENDING BEFORE THE', 'ROUTES CLOSED. NOBODY IN PALAX BUILT IT.') },
  ] },
];

// ---- wingmen, and what is said in flight ---------------------------------------------------------
// ALL OF THIS IS A DRAFT. The brief approves no wingman characters, names or behaviour, so the two
// pilots here, their call signs and every line they speak are suggestions to be confirmed, changed
// or thrown away. The radio box holds three lines of about twenty letters.
// Radio lines that are the same on every world (Nero's warnings), and what each commander says when
// the fight turns against them. Placeholder wording like the rest of the radio: not canon.
export const RADIO = {
  launch: ['SUNLANCE N-01,', 'ENGINES HOT.', 'LIFTING OFF.'],
  scythe: ['SCYTHE SHIP. WATCH', 'FOR THE RED LINE AND', 'GET OFF IT.'],
  phase: ['PHASE HUNTER. HIT IT', 'WHILE YOU CAN SEE IT.'],
  skiff: ['SKIFFS ON THE', 'FLOOR. GET', 'LOW AND HIT THEM.'],
  shield: ['SHIELD DRONE. NOTHING', 'GETS THROUGH UNTIL', 'IT IS DOWN.'],
};
// systems: a part of the boss is shot away (Koran only); open: the core is uncovered; rage: it runs hot
export const BOSS_RADIO: Record<LevelId, { systems?: string[]; open: string[]; rage: string[] }> = {
  koran: { systems: ['MY TURRETS! FINE.', 'THIS RIG HAS MORE', 'THAN GUNS.'], open: ['THE CORE IS OPEN!', 'ALL GUNS ON THAT', 'FIGHTER!'], rage: ['YOU WILL NOT TAKE', 'MY RIG. FULL BURN!'] },
  velta: { open: ['THE SEED IS NOT', 'YOURS TO TOUCH.'], rage: ['IT WILL GROW AGAIN.', 'YOU WILL NOT.'] },
  draxis: { open: ['IT DOES NOT NEED', 'ARMOUR TO KILL YOU.'], rage: ['VENT EVERYTHING.', 'BURN WITH IT.'] },
  nexus: { open: ['ALL HANDS. KILL', 'THAT SHIP.'], rage: ['FIRE EVERYTHING.', 'EVERYTHING.'] },
  lyria: { open: ['... YOU WERE NOT', 'MEANT TO HEAR', 'THIS ...'], rage: ['... IT IS ALREADY', 'SENT ...'] },
};

export interface Wing { who: string; tag: string; paint: 'gold' | 'graphite'; call: string[]; hurt: string[]; thanks: string[]; lost: string[]; leave: string[] }
const EMBER = { who: 'ember', tag: 'EMBER / RESISTANCE', paint: 'gold' as const, hurt: ['TAKING HITS! ANY', 'TIME NOW, N-01!'], lost: ['I AM HIT. PULLING', 'OUT WHILE I STILL', 'CAN. SORRY, NERO.'] };
const ANVIL = { who: 'anvil', tag: 'ANVIL / RESISTANCE', paint: 'graphite' as const, hurt: ['HULL IS GOING!', 'GET THEM OFF ME!'], lost: ['ENGINE IS GONE.', 'ANVIL BREAKING OFF.'] };
export const WINGMEN: Record<LevelId, Wing> = {
  koran: { ...EMBER, call: ['MAYDAY! TWO ON MY', 'TAIL AND I CANNOT', 'SHAKE THEM!'], thanks: ['THEY ARE OFF ME.', 'EMBER ON YOUR WING,', 'NERO.'], leave: ['THAT RIG IS YOURS.', 'I WILL HOLD THE', 'CANYON MOUTH.'] },
  velta: { ...ANVIL, call: ['ANVIL TO ANY LANCE!', 'TWO ON MY TAIL', 'UNDER THE CANOPY!'], thanks: ['CLEAR. I OWE YOU', 'ONE. ANVIL FORMING', 'UP ON YOU.'], leave: ['THE SPINE IS AHEAD.', 'TOO TIGHT FOR TWO.', 'GOOD HUNTING.'] },
  draxis: { ...EMBER, call: ['NERO! EMBER! LEGION', 'RAZORS BEHIND ME', 'OVER THE FLAK LINE!'], thanks: ['THEY ARE OFF ME.', 'EMBER BACK ON', 'YOUR WING.'], leave: ['THE FOUNDRY DOORS.', 'I WILL DRAW THE', 'FLAK. GO!'] },
  nexus: { ...ANVIL, call: ['ANVIL! THEY CAUGHT', 'ME OFF THE DOCKS!', 'TWO RAZORS!'], thanks: ['CLEAR! ANVIL WITH', 'YOU TO THE RING.'], leave: ['THE FLAGSHIP. I WILL', 'KEEP ITS FIGHTERS', 'BUSY. GO!'] },
  lyria: { ...EMBER, call: ['EMBER! SOMETHING', 'OUT OF THE ICE', 'IS ON ME!'], thanks: ['CLEAR. I CAME TO', 'FIND THEM TOO.', 'ON YOUR WING.'], leave: ['THE SIGNAL IS LOUD', 'HERE. MY BOARD IS', 'GOING. I AM OUT.'] },
};
// Said at set places on the way: `at` is [which of the three new stretches, how far into it].
// `who` is Nero or whoever commands the enemy on that world; `reply` is the wingman's answer, heard
// only if one is flying alongside. They follow the story draft above and settle nothing it leaves open.
export interface Moment { at: [number, number]; who: 'nero' | 'villain'; lines: string[]; reply?: string[] }
export const MOMENTS: Record<LevelId, Moment[]> = {
  koran: [
    { at: [1, 260], who: 'nero', lines: ['THOSE ENGINES ARE', 'NOT JACKAL WORK.', 'TOO CLEAN.'], reply: ['THEY TURNED UP A', 'MONTH AGO. NOBODY', 'SAW THE DELIVERY.'] },
    { at: [2, 420], who: 'villain', lines: ['YOU WANT A NAME,', 'PILOT? COME AND', 'ASK ME FOR IT.'] },
  ],
  velta: [
    { at: [1, 260], who: 'nero', lines: ['THE PODS ON THOSE', 'ROOTS. THOSE ARE', 'ENGINES, GROWING.'], reply: ['ROWS OF THEM. THIS', 'IS A SHIPYARD.'] },
    { at: [2, 420], who: 'villain', lines: ['THE SEED IS NOT', 'FOR YOU, LITTLE', 'LANCE. TURN BACK.'] },
  ],
  draxis: [
    { at: [1, 260], who: 'nero', lines: ['THAT SLIPWAY IS', 'EMPTY. SOMETHING', 'BIG HAS LEFT IT.'], reply: ['A KEEL THAT LONG', 'IS NO RAIDER.'] },
    { at: [2, 420], who: 'villain', lines: ['THE JACKALS WERE', 'NOISE. YOU CHASED', 'THE NOISE.'] },
  ],
  nexus: [
    { at: [1, 260], who: 'nero', lines: ['EVERY CIVIL BAND', 'IS FULL. THE RING', 'IS CALLING FOR HELP.'], reply: ['THEN WE ARE THE', 'HELP. KEEP GOING.'] },
    { at: [2, 420], who: 'nero', lines: ['THE FLAGSHIP IS', 'LISTENING TO', 'SOMETHING. NOT US.'] },
  ],
  lyria: [
    { at: [1, 260], who: 'nero', lines: ['A SUNLANCE BEACON.', 'ONE OF OURS.', 'NOBODY ANSWERS IT.'], reply: ['THEN WE KEEP', 'LOOKING.'] },
    { at: [2, 420], who: 'villain', lines: ['. . N-01 . .', '. . N-01 . .', '. . N-01 . .'] },
  ],
};

// Shared content. Units are metres. The building's own frame: +y up, it falls towards +x.
const I = (k, e, n, v, w, r = .3, fx = '') => ({ k, e, n, v, w, r, fx });
export const ITEMS = [
  // power-ups: used on touch
  I('coffee', '☕', 'Coffee', 0, 0, .28, 'p:coffee'), I('magnet', '🧲', 'Loot Magnet', 0, 0, .28, 'p:magnet'),
  I('wrap', '🛡️', 'Bubble Wrap', 0, 0, .3, 'p:wrap'), I('rocket', '🚀', 'Rocket Boots', 0, 0, .3, 'p:rocket'),
  // everywhere
  I('cash', '💵', 'Loose Cash', 500, .3, .22), I('moneybag', '💰', 'Sack of Money', 2500, 3, .34), I('sock', '🧦', 'Single Sock', 1, 0, .2),
  I('bananapeel', '🍌', 'Evidence (Banana)', 40, .1, .22), I('briefcase', '💼', 'Ticking Briefcase', 9000, 2, .32, 'bomb'),
  I('bucket', '🪣', 'A Bucket', 15, 1, .28), I('loo', '🧻', 'Emergency Toilet Roll', 120, .1, .2), I('whoopee', '🎈', 'Whoopee Cushion', 60, .1, .24, 'fart'),
  // bank
  I('diamond', '💎', "The Boss's Diamond", 8000, 1, .26), I('trophy', '🏆', 'Employee of the Month', 1800, 2, .32), I('keyboard', '⌨️', 'Sticky Keyboard', 90, 1, .3),
  I('fax', '📠', 'Haunted Fax Machine', 1200, 4, .34, 'spook'), I('goldbar', '🪙', 'Solid Gold Bar', 7000, 5, .26), I('paperclip', '📎', 'One Paperclip', 2, 0, .16),
  I('donut', '🍩', 'Meeting Doughnut', 60, .1, .22), I('lockbox', '🔐', 'Locked Mystery Box', 5000, 5, .34), I('toupee', '🦫', "CEO's Toupee", 3300, .1, .24),
  // hotel
  I('bell', '🛎️', 'Bell That Never Works', 650, 1, .24, 'honk'), I('flipflop', '🩴', 'Left Flip-flop', 8, .1, .2), I('champagne', '🍾', '$900 Minibar Water', 900, 1, .3),
  I('tv', '📺', 'Bolted-down TV', 2200, 5, .42), I('crown', '👑', 'Penthouse Crown', 10000, 2, .28), I('suitcase', '🧳', 'Not Your Luggage', 1500, 3, .36),
  I('toilet', '🚽', 'Entire Toilet', 6500, 8, .42), I('chandelier', '🕯️', 'Whole Chandelier', 7800, 6, .42), I('robe', '🥋', 'Stolen Bathrobe', 300, 1, .3),
  // museum
  I('moai', '🗿', 'Judging Statue', 9000, 9, .42), I('painting', '🖼️', 'Probably Fake Painting', 6500, 3, .42), I('vase', '🏺', 'Extremely Fragile Vase', 7000, 2, .32),
  I('bone', '🦴', 'Dinosaur Bone', 3000, 3, .36), I('trexskull', '🦖', 'Entire T-Rex Head', 15000, 12, .55), I('sword', '🗡️', 'Pointy History', 2600, 2, .4),
  I('egg', '🥚', 'Unhatched Problem', 2000, 1, .26), I('urn', '⚱️', 'Somebody Important', 4200, 2, .28, 'spook'), I('mummy', '🧟', 'Sleepy Mummy', 11000, 8, .5, 'spook'),
  // construction
  I('drill', '🛠️', "Someone's Good Drill", 1600, 3, .3), I('hardhat', '⛑️', 'Safety (Optional)', 400, .5, .26), I('cone', '🚧', 'Traffic Cone', 700, 1, .3),
  I('sandwich', '🥪', "Foreman's Lunch", 2200, .3, .22), I('duck', '🦆', 'Site Safety Duck', 4400, .5, .28, 'honk'), I('blueprint', '📜', 'Blueprints (Upside Down)', 5200, .5, .32),
  I('copper', '🟤', 'Very Illegal Copper', 3900, 4, .32), I('portaloo', '🚪', 'Occupied Portaloo', 12000, 11, .55, 'fart'),
  // casino
  I('slot', '🎰', 'Entire Slot Machine', 8500, 8, .5, 'honk'), I('dice', '🎲', 'Loaded Die', 1300, 1, .24), I('disco', '🪩', 'Disco Ball', 6000, 3, .34, 'disco'),
  I('ring', '💍', 'Shotgun Wedding Ring', 5000, .2, .22), I('chips', '🎯', 'Stack of Chips', 2800, 1, .24), I('lobster', '🦞', 'Buffet Lobster', 2400, 1, .28, 'live'),
  I('guitar', '🎸', "Elvis's Guitar", 7200, 3, .42), I('shades', '🕶️', "Security's Sunglasses", 950, .1, .22),
  // animals, anywhere
  I('goose', '🪿', 'Furious Goose', 9500, 3, .36, 'goose'), I('penguin', '🐧', 'Penguin (Willing)', 4000, 3, .34, 'live'), I('chicken', '🐔', 'Escaped Chicken', 1500, 1, .3, 'live'),
  // zoo
  I('flamingo', '🦩', 'Lawn Flamingo (Real)', 3200, 1, .36, 'live'), I('tortoise', '🐢', 'Getaway Tortoise', 5500, 5, .36, 'live'), I('croc', '🐊', 'Emotional Support Crocodile', 13000, 9, .52, 'live'), I('monkey', '🐒', 'Monkey With Your Wallet', 6800, 2, .32, 'live'),
  I('panda', '🐼', 'Unpaid Panda', 14000, 10, .5, 'live'), I('snake', '🐍', 'Fancy Scarf (Snake)', 4200, 2, .32, 'live'), I('keys', '🗝️', "Zookeeper's Keys", 2600, .3, .22), I('fish', '🐟', 'Bucket of Fish', 350, 1, .28), I('giraffe', '🦒', 'Travel Size Giraffe', 10500, 7, .55, 'live'), I('peanuts', '🥜', 'Peanuts', 5, 0, .2),
  // toy factory
  I('teddy', '🧸', 'Teddy With a Past', 1900, 1, .32), I('windup', '🤖', 'Wind-up Uprising', 3400, 2, .32, 'honk'), I('nutcracker', '💂', 'Judgemental Nutcracker', 6200, 3, .42), I('train', '🚂', 'The 4:15 to Nowhere', 4800, 3, .36, 'honk'),
  I('naughty', '📋', 'The Naughty List', 8500, .5, .34), I('coal', '⚫', 'Your Actual Present', 1, 1, .22), I('cookies', '🍪', "Santa's Cookies", 700, .3, .28), I('globe', '🔮', 'Tiny Trapped Village', 5200, 1, .28, 'spook'),
  I('jack', '🃏', 'Jack in a Mood', 2600, 2, .36, 'honk'), I('reindeer', '🦌', 'Reindeer (Off Duty)', 13500, 9, .54, 'live'),
  // one at a time, never in the ordinary loot
  I('golden', '🪿', 'The Golden Goose', 10000, 2, .42, 'gold'),
];
const id = {}; ITEMS.forEach((it, i) => { it.i = i; id[it.k] = i; });
export const ID = id;
const pick = s => s.trim().split(/\s+/).map(k => { if (!(k in id)) throw Error('unknown item ' + k); return id[k]; });
const COMMON = ' cash cash moneybag moneybag sock bananapeel briefcase bucket loo whoopee penguin chicken goose ';

// Furniture: full size w (x), h (y), d (z). mu = grip, m = mass, b = bouncy
export const PROPS = {
  desk: { w: 1.7, h: .8, d: .8, mu: .45, m: 3 }, chair: { w: .6, h: 1, d: .6, mu: .05, m: 1 }, safe: { w: .95, h: 1.15, d: .95, mu: .65, m: 9 },
  copier: { w: .8, h: 1.05, d: .8, mu: .3, m: 4 }, vending: { w: 1, h: 1.9, d: .85, mu: .5, m: 7 }, sofa: { w: 2, h: .8, d: .9, mu: .4, m: 3, b: 1 },
  bed: { w: 1.7, h: .65, d: 2.1, mu: .45, m: 4, b: 1 }, bath: { w: 1.7, h: .65, d: .85, mu: .12, m: 5 }, trolley: { w: .7, h: 1.2, d: 1.1, mu: .03, m: 2 },
  statue: { w: .85, h: 2, d: .85, mu: .55, m: 7 }, crate: { w: 1.1, h: 1.1, d: 1.1, mu: .38, m: 2 }, showcase: { w: 1.1, h: 1.25, d: 1.1, mu: .4, m: 3 },
  slots: { w: .8, h: 1.7, d: .8, mu: .4, m: 5 }, table: { w: 2.1, h: .85, d: 1.3, mu: .33, m: 3 }, piano: { w: 1.6, h: 1.25, d: 1.5, mu: .08, m: 9 },
  barrel: { w: .65, h: .95, d: .65, mu: .04, m: 2 }, mixer: { w: 1.3, h: 1.4, d: 1, mu: .06, m: 5 }, bricks: { w: 1.1, h: .85, d: 1.1, mu: .6, m: 8 },
  trampoline: { w: 2, h: .45, d: 2, mu: .5, m: 3, b: 2 }, plant: { w: .6, h: 1.4, d: .6, mu: .4, m: 1 },
  cage: { w: 1.5, h: 1.7, d: 1.5, mu: .35, m: 4 }, trough: { w: 1.8, h: .6, d: .8, mu: .2, m: 3 }, hay: { w: 1.4, h: .85, d: .9, mu: .5, m: 2, b: 1 }, palm: { w: .9, h: 2.4, d: .9, mu: .4, m: 2 },
  gift: { w: 1.1, h: 1.05, d: 1.1, mu: .3, m: 2 }, tree: { w: 1.1, h: 2.5, d: 1.1, mu: .45, m: 2 }, bear: { w: 1.5, h: 1.3, d: 1.3, mu: .5, m: 3, b: 2 }, candy: { w: .6, h: 2, d: .6, mu: .1, m: 2 },
};

// nx,nz bays of 4 m; nf floors of 4 m. open: chance a room side has no wall. holes: missing floor. style picks materials.
export const LEVELS = [
  { n: 'Bank of Regret', tag: 'Rolling chairs. Nine-hundred-pound safes. No witnesses.', nx: 6, nz: 4, nf: 9, sway: 1.5, open: .38, door: .34, glass: .14, holes: .07, atria: 1, zips: 3, style: 'bank', time: 'sunset',
    loot: pick(COMMON + 'diamond trophy keyboard fax goldbar goldbar paperclip donut lockbox toupee'), props: ['desk', 'desk', 'chair', 'chair', 'safe', 'copier', 'vending', 'plant', 'sofa'] },
  { n: 'Hotel Slightly Tilted', tag: 'One huge atrium. Every bed is a trampoline.', nx: 5, nz: 5, nf: 11, sway: 2, open: .22, door: .5, glass: .04, holes: .05, atria: 3, zips: 4, style: 'hotel', time: 'dusk',
    loot: pick(COMMON + 'bell flipflop champagne tv crown suitcase toilet chandelier robe'), props: ['bed', 'bed', 'bath', 'trolley', 'sofa', 'plant', 'piano', 'vending'] },
  { n: 'Museum of Oops', tag: 'Giant halls. Priceless things. Terrible floors.', nx: 7, nz: 5, nf: 7, sway: 1, open: .62, door: .2, glass: .06, holes: .16, atria: 3, zips: 4, style: 'museum', time: 'morning',
    loot: pick(COMMON + 'moai painting vase bone trexskull sword egg urn mummy'), props: ['statue', 'statue', 'showcase', 'showcase', 'crate', 'sofa'] },
  { n: 'Unfinished Business', tag: 'A building site. No walls, bare girders, ziplines everywhere.', nx: 6, nz: 4, nf: 10, sway: 3, open: .84, door: .08, glass: 0, holes: .3, atria: 2, zips: 7, style: 'site', time: 'noon',
    loot: pick(COMMON + 'drill hardhat cone sandwich duck blueprint copper portaloo'), props: ['barrel', 'barrel', 'mixer', 'bricks', 'crate', 'crate', 'trampoline'] },
  { n: 'Casino Wobbleau', tag: 'Neon, slot machines, and it sways both ways first.', nx: 6, nz: 5, nf: 8, sway: 9, open: .5, door: .22, glass: .16, holes: .09, atria: 2, zips: 4, style: 'casino', time: 'night',
    loot: pick(COMMON + 'slot dice disco ring chips lobster guitar shades goldbar'), props: ['slots', 'slots', 'slots', 'table', 'table', 'piano', 'sofa', 'chair'] },
  { n: 'The Vertical Zoo', tag: 'Ten floors of animals. None of them consented to this.', nx: 5, nz: 5, nf: 10, sway: 3, open: .5, door: .2, glass: .14, holes: .12, atria: 3, zips: 5, style: 'zoo', time: 'morning',
    loot: pick(COMMON + 'flamingo flamingo tortoise croc monkey monkey panda snake keys fish giraffe peanuts'), props: ['cage', 'cage', 'trough', 'hay', 'hay', 'palm', 'palm', 'crate', 'trampoline'] },
  { n: "Santa's Sweatshop", tag: 'The elves are on strike. Help yourself.', nx: 6, nz: 5, nf: 9, sway: 2, open: .46, door: .26, glass: .1, holes: .1, atria: 2, zips: 6, style: 'toys', time: 'night',
    loot: pick(COMMON + 'teddy teddy windup nutcracker train naughty coal cookies globe jack reindeer'), props: ['gift', 'gift', 'gift', 'tree', 'tree', 'bear', 'bear', 'candy', 'table'] },
];

// c main colour, d second colour, k costume, l level that unlocks it
const K = (n, l, c, d, k) => ({ n, l, c, d, k });
export const SKINS = [
  K('Classic Crook', 1, '#f3f3f3', '#25252d', 'crook'), K('Gran', 1, '#f7b9c4', '#8d6cab', 'gran'), K('Raccoon', 1, '#9aa3ad', '#4b525c', 'raccoon'),
  K('Banana', 1, '#ffd93b', '#8a5a1c', 'banana'), K('Rubber Duck', 1, '#ffcf33', '#ff7f2a', 'duck'), K('Toast', 1, '#f0c07a', '#a5672f', 'toast'),
  K('Chef', 2, '#ffe3cf', '#d9483b', 'chef'), K('Cactus', 2, '#58b368', '#2f7a46', 'cactus'), K('Shark', 3, '#6d9dc5', '#3c6284', 'shark'),
  K('Pirate', 3, '#e8b48c', '#b3202c', 'pirate'), K('Robot', 4, '#b9c7d3', '#ff5a4f', 'robot'), K('Clown', 4, '#fff1e6', '#ff3d6e', 'clown'),
  K('Astronaut', 5, '#f5f7fb', '#3f6fd8', 'astro'), K('Ghost', 6, '#eef2ff', '#a9b6e8', 'ghost'), K('Traffic Cone', 7, '#ff7a2f', '#ffffff', 'cone'),
  K('Frog Prince', 8, '#79c94f', '#ffd23f', 'frog'), K('Devil', 10, '#e5383b', '#7a1020', 'devil'), K('Solid Gold', 12, '#ffd54a', '#b8860b', 'gold'),
];
// round twists, picked from the round's seed so every player agrees without any messages
export const TWISTS = { heads: ['BIG HEAD NIGHT', 'Everyone got very full of themselves'], tiny: ['PINT SIZE', 'Fun-size thieves, full-size crimes'], gold: ['GOLD RUSH', 'Everything sells for double'], moon: ['MOON SHIFT', 'Gravity took the night off'], wet: ['SLIPPERY WHEN ROBBED', 'Somebody buttered the floors'], butter: ['BUTTERFINGERS', 'One hit and you drop everything'], early: ['EARLY RENT', 'The Landlord is already here'], pianos: ['PIANO WEATHER', 'Scattered pianos. Look up.'], boing: ['RUBBER FLOORS', 'What goes down must go boing'], fast: ['DOUBLE ESPRESSO', 'Everyone is far too awake'], pinball: ['PINBALL', 'One shove goes a very long way'], fowl: ['FOWL PLAY', 'Half of this loot has feathers'] };
export const twistOf = seed => { const k = Object.keys(TWISTS), v = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) >>> 8; return v % 100 < 45 ? '' : k[(v / 100 | 0) % k.length]; };
// not a costume: the giant who collects the rent
export const LANDLORD = K('The Landlord', 99, '#2b2f3a', '#b3202c', 'landlord');
export const BOT_NAMES = ['Sticky Steve', 'Lil Swipe', 'Nan Solo', 'Butterfingers', 'Uncle Yoink', 'Klepto Kev', 'Miss Placed', 'Robin Banks', 'Tiny Tax', 'Grabigail', 'Sir Steals', 'Dodgy Dave', 'Pocket Pat', 'Oops Olga', 'Swindle Sue', 'Big Lootz'];
export const EMOTES = ['😂', '😱', '😈', '💃', '👋'];

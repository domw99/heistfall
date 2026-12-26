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
  // casino prizes
  I('teddy', '🧸', 'Teddy With a Past', 1900, 1, .32), I('windup', '🤖', 'Wind-up Uprising', 3400, 2, .32, 'honk'), I('train', '🚂', 'The 4:15 to Nowhere', 4800, 3, .36, 'honk'),
  I('jack', '🃏', 'Jack in a Mood', 2600, 2, .36, 'honk'),
  // second delivery: anywhere, bank, hotel, museum, building site, casino, zoo
  I('gnome', '🧙', 'Undercover Gnome', 1400, 2, .34), I('vacuum', '🤖', 'Robot Vacuum (Armed)', 1100, 2, .34),
  I('piggy', '🐷', 'Somebody’s Life Savings', 2900, 2, .32), I('stapler', '📎', 'The Good Stapler', 380, .5, .28), I('cooler', '🚰', 'Water Cooler (Inhabited)', 2300, 5, .44), I('mug', '☕', 'World’s No. 7 Boss', 220, .4, .24),
  I('minibar', '🧊', 'The Entire Minibar', 5400, 6, .44), I('swan', '🦢', 'Towel Swan (Conscious)', 800, .5, .34, 'live'), I('phone', '☎️', 'Room Service Hotline', 1250, 2, .32, 'honk'), I('cake', '🎂', 'Somebody’s Wedding Cake', 4300, 3, .4),
  I('knight', '🛡️', 'Knight (Head Only)', 4800, 3, .36, 'spook'), I('pharaoh', '👳', 'Pharaoh Who Needs a Nap', 12000, 8, .46), I('wheel', '🛞', 'The Wheel, Version 1.0', 3600, 6, .4), I('modern', '🍌', 'Banana Taped to a Canvas', 9800, 1, .42),
  I('toolbox', '🧰', 'Toolbox (Mostly Snacks)', 1700, 3, .34), I('jackhammer', '🔨', 'Library-Quiet Jackhammer', 3300, 5, .42), I('wreckball', '🎳', 'Wrecking Ball (Compact)', 8800, 10, .46), I('radio', '📻', 'Radio With No Off Switch', 2400, 2, .36, 'honk'),
  I('roulette', '🎡', 'Honest Roulette Wheel', 7600, 6, .46), I('fuzzydice', '🎲', 'Fuzzy Dice', 640, .3, .3), I('aces', '🃏', 'Five Lucky Aces', 1500, .1, .28), I('magichat', '🎩', 'Rabbit in a Pay Dispute', 5600, 2, .36, 'live'),
  I('sloth', '🦥', 'Getaway Sloth', 6200, 3, .4, 'live'), I('puffer', '🐡', 'Calm Pufferfish', 2900, 1, .32, 'live'), I('elephant', '🐘', 'Carry-on Elephant', 12500, 9, .5, 'live'), I('parrot', '🦜', 'Parrot Who Saw Everything', 3700, 1, .38, 'live'),
  // third delivery, same order
  I('plunger', '🪠', 'Royal Plunger', 950, 1, .34), I('pizza', '🍕', 'Pizza (Not Evidence)', 160, .6, .32), I('cactus', '🌵', 'Huggable Cactus', 520, 1, .32), I('clock', '⏰', 'Five More Minutes', 750, .8, .3, 'honk'), I('router', '📡', 'Next Door’s Wi-Fi', 1300, .8, .3),
  I('shredder', '🗑️', 'Shredder Full of Proof', 1900, 4, .38), I('calculator', '🧮', 'Creative Accountant', 700, .5, .3), I('throne', '🪑', 'The Boss’s Good Chair', 3900, 4, .42), I('pen', '🖊️', 'The Bank’s Only Pen', 4100, .2, .3), I('espresso', '☕', 'Machine on Its Ninth Cup', 3300, 4, .38, 'honk'), I('stamp', '✅', 'Stamp of Approval', 1200, .6, .3), I('globe', '🌍', 'The Whole World', 6400, 4, .38),
  I('pillow', '😴', 'Pillow (Still Asleep)', 260, .4, .34), I('hairdryer', '💨', 'Indoor Hurricane', 620, .6, .3), I('iron', '👔', 'Iron With a Temper', 480, 2, .3), I('trolley', '🛎️', 'Trolley, Porter Included', 4600, 6, .44), I('soaps', '🧼', 'Four Hundred Tiny Soaps', 340, 1, .32), I('roomkey', '🔑', 'Key to Room Not Found', 1500, .3, .3), I('bathtub', '🛁', 'Bath (Occupied)', 7200, 9, .46, 'live'),
  I('meteor', '☄️', 'Meteorite, Still Warm', 8600, 8, .4), I('lamp', '🪔', 'Lamp (Genie at Lunch)', 7900, 2, .36), I('telescope', '🔭', 'Nosy Telescope', 3100, 3, .38), I('catstatue', '🐈‍⬛', 'Cat Who Was Worshipped', 6800, 5, .38, 'spook'), I('ammonite', '🐚', 'Snail, Extremely Late', 2700, 4, .36), I('shipbottle', '⛵', 'Ship, Somehow in a Bottle', 4400, 1, .34), I('cannon', '💣', 'Retired Circus Cannon', 5200, 8, .42),
  I('trafficlight', '🚦', 'Traffic Light That Says No', 2100, 4, .4), I('paintcan', '🎨', 'Paint, Wet-ish', 280, 1, .3), I('barrow', '🛺', 'Builder’s Taxi', 1600, 4, .42), I('tapemeasure', '📏', 'Dishonest Tape Measure', 420, .4, .28), I('cement', '💪', 'Cement That Lifts', 900, 9, .4), I('boot', '🥾', 'Left Boot, Size 47', 190, 1, .32, 'fart'), I('bigmagnet', '🧲', 'Clingy Magnet', 2600, 3, .34),
  I('cherries', '🍒', 'Jackpot Cherries', 3500, 1, .34), I('gumball', '🍬', 'Pre-Chewed Gumballs', 1350, 3, .36), I('neon', '🪧', 'Sign That Is Lying', 2800, 2, .38), I('mic', '🎤', 'Off-Key Microphone', 1700, .5, .32, 'honk'), I('cocktail', '🍹', 'Cocktail With Everything', 240, .4, .3), I('crystalball', '🔮', 'Unhelpful Crystal Ball', 6600, 3, .36), I('clawgame', '🕹️', 'Claw Machine You Finally Beat', 9200, 9, .46),
  I('octopus', '🐙', 'Eight-Pocket Octopus', 7400, 2, .4, 'live'), I('capybara', '🟤', 'Extremely Calm Capybara', 8200, 6, .42, 'live'), I('hedgehog', '🦔', 'Private Hedgehog', 1450, .6, .3, 'live'), I('frog', '🐸', 'Prince, Slight Return', 2300, .6, .32, 'live'), I('owl', '🦉', 'Owl With a Degree', 4900, 1, .36, 'live'), I('crab', '🦀', 'Crab With a Knife', 3300, 1, .36, 'live'), I('koala', '🐨', 'Newly Single Koala', 6900, 3, .38, 'live'),
  // one at a time, never in the ordinary loot
  I('golden', '🪿', 'The Golden Goose', 10000, 2, .42, 'gold'),
];
const id = {}; ITEMS.forEach((it, i) => { it.i = i; id[it.k] = i; });
export const ID = id;
const pick = s => s.trim().split(/\s+/).map(k => { if (!(k in id)) throw Error('unknown item ' + k); return id[k]; });
const COMMON = ' cash cash moneybag moneybag sock bananapeel briefcase bucket loo whoopee penguin chicken goose gnome vacuum plunger pizza cactus clock router ';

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
  bear: { w: 1.5, h: 1.3, d: 1.3, mu: .5, m: 3, b: 2 },
};

// nx,nz bays of 4 m; nf floors of 4 m. open: chance a room side has no wall. holes: missing floor. style picks materials.
export const LEVELS = [
  { n: 'Bank of Regret', tag: 'Rolling chairs. Nine-hundred-pound safes. No witnesses.', nx: 6, nz: 4, nf: 9, sway: 1.5, open: .38, door: .34, glass: .14, holes: .07, atria: 1, zips: 3, style: 'bank', time: 'sunset',
    loot: pick(COMMON + 'diamond trophy keyboard fax goldbar goldbar paperclip donut lockbox toupee piggy stapler cooler mug shredder calculator throne pen espresso stamp globe'), props: ['desk', 'desk', 'chair', 'chair', 'safe', 'copier', 'vending', 'plant', 'sofa'] },
  { n: 'Hotel Slightly Tilted', tag: 'One huge atrium. Every bed is a trampoline.', nx: 5, nz: 5, nf: 11, sway: 2, open: .22, door: .5, glass: .04, holes: .05, atria: 3, zips: 4, style: 'hotel', time: 'dusk',
    loot: pick(COMMON + 'bell flipflop champagne tv crown suitcase toilet chandelier robe minibar swan phone cake pillow hairdryer iron trolley soaps roomkey bathtub'), props: ['bed', 'bed', 'bath', 'trolley', 'sofa', 'plant', 'piano', 'vending'] },
  { n: 'Museum of Oops', tag: 'Giant halls. Priceless things. Terrible floors.', nx: 7, nz: 5, nf: 7, sway: 1, open: .62, door: .2, glass: .06, holes: .16, atria: 3, zips: 4, style: 'museum', time: 'morning',
    loot: pick(COMMON + 'moai painting vase bone trexskull sword egg urn mummy knight pharaoh wheel modern meteor lamp telescope catstatue ammonite shipbottle cannon'), props: ['statue', 'statue', 'showcase', 'showcase', 'crate', 'sofa'] },
  { n: 'Unfinished Business', tag: 'A building site. No walls, bare girders, ziplines everywhere.', nx: 6, nz: 4, nf: 10, sway: 3, open: .84, door: .08, glass: 0, holes: .3, atria: 2, zips: 7, style: 'site', time: 'noon',
    loot: pick(COMMON + 'drill hardhat cone sandwich duck blueprint copper portaloo toolbox jackhammer wreckball radio trafficlight paintcan barrow tapemeasure cement boot bigmagnet'), props: ['barrel', 'barrel', 'mixer', 'bricks', 'crate', 'crate', 'trampoline'] },
  { n: 'Casino Wobbleau', tag: 'Neon, slot machines, and it sways both ways first.', nx: 6, nz: 5, nf: 8, sway: 9, open: .5, door: .22, glass: .16, holes: .09, atria: 2, zips: 4, style: 'casino', time: 'night',
    loot: pick(COMMON + 'slot dice disco ring chips lobster guitar shades goldbar teddy windup train jack roulette fuzzydice aces magichat cherries gumball neon mic cocktail crystalball clawgame'), props: ['slots', 'slots', 'slots', 'table', 'table', 'piano', 'sofa', 'chair', 'bear'] },
  { n: 'The Vertical Zoo', tag: 'Ten floors of animals. None of them consented to this.', nx: 5, nz: 5, nf: 10, sway: 3, open: .5, door: .2, glass: .14, holes: .12, atria: 3, zips: 5, style: 'zoo', time: 'morning',
    loot: pick(COMMON + 'flamingo flamingo tortoise croc monkey monkey panda snake keys fish giraffe peanuts sloth puffer elephant parrot octopus capybara hedgehog frog owl crab koala'), props: ['cage', 'cage', 'trough', 'hay', 'hay', 'palm', 'palm', 'crate', 'trampoline'] },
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
  K('Undercover Pigeon', 9, '#8794a6', '#d9b57d', 'pigeon'), K('Ninja', 11, '#343a63', '#e5383b', 'ninja'), K('Hot Dog', 13, '#dd5a33', '#ffd21f', 'hotdog'),
  K('Eight-Armed Robber', 14, '#f2637e', '#2b3566', 'octopus'), K('Vampire', 16, '#d6d0ee', '#c4162f', 'vampire'), K('Dented Knight', 18, '#c9d4e2', '#d8303c', 'knight'),
  K('Tiny-Armed Robber', 20, '#23b39a', '#ff8a3c', 'trex'), K('Alien', 25, '#8fe36a', '#ff4fc3', 'alien'),
];
// Earned by doing things, kept for good and worn over any costume: k = model, n = name, c = what is counted, of = how often, s = what to do. Position in the list is what travels between players: only add at the end, as many as its slot in WEAR holds
const E = (k, n, c, of, s) => ({ k, n, c, of, s });
export const HATS = [E('', 'No hat'), E('party', 'Party Hat', 'round', 1, 'Finish a heist'), E('propeller', 'Propeller Cap', 'vault', 40, 'Vault over 40 things'), E('viking', 'Viking Helmet', 'flat', 15, 'Flatten 15 thieves'), E('paper', 'Paper Crown', 'win', 1, 'Win a heist'), E('halo', 'Borrowed Halo', 'late', 3, 'Jump out at ×2 or better 3 times'), E('sombrero', 'Getaway Sombrero', 'zip', 20, 'Ride 20 ziplines'), E('dish', 'Free Satellite TV', 'hook', 40, 'Swing on your hook 40 times'), E('cowboy', 'Sheriff’s Own Hat', 'boss', 5, 'Knock out the Landlord 5 times'), E('wizard', 'Wizard Hat', 'chain', 5, 'Chain 8 moves, 5 times'), E('ducky', 'Emergency Duck', 'far', 5, 'Land 5 trick shots in a chute'), E('siren', 'Undercover Siren', 'smash', 60, 'Charge through 60 walls or windows'), E('crown', 'Actual Crown', 'win', 10, 'Win 10 heists'), E('grad', 'Crime School Cap', 'school', 1, 'Graduate from Crime School'),
  E('bunny', 'Getaway Bunny', 'dash', 30, 'Dash 30 times'), E('hardhat', 'Bit Late For This', 'slide', 30, 'Slide 30 times'), E('plunger', 'Stuck Plunger', 'round', 7, 'Finish 7 heists'), E('fez', 'Tiny Fez', 'walljump', 30, 'Kick off 30 walls'), E('burger', 'Lunch Break', 'jobs', 10, 'Finish 10 side jobs'), E('pot', 'Stolen Saucepan', 'boss', 10, 'Knock out the Landlord 10 times'), E('plant', 'Lobby Plant', 'climb', 60, 'Run up 60 walls'), E('cheese', 'Emergency Cheese', 'flat', 30, 'Flatten 30 thieves'), E('toadstool', 'Toadstool', 'stomp', 25, 'Land on 25 heads'), E('fedora', 'Noir Fedora', 'crew', 5, 'Finish 5 heists with another person'), E('cake', 'Birthday Cake', 'round', 25, 'Finish 25 heists'), E('tophat', 'Gentleman Thief', 'pricey', 15, 'Grab 15 things worth $9,000 or more'), E('tower', 'The Next Target', 'late', 15, 'Jump out at ×2 or better 15 times')];
export const FACES = [E('', 'Bare face'), E('shades', 'Getaway Shades', 'roll', 10, 'Roll out of 10 hard landings'), E('stars', 'Star Struck', 'combo', 5, 'Bank 4 items at once, 5 times'), E('three', '3D Glasses', 'wallrun', 60, 'Run along 60 walls'), E('hearts', 'Heart Stealers', 'stomp', 10, 'Land on 10 heads'), E('monocle', 'Old Money', 'big', 3, 'Bank $20,000 in one go, 3 times'), E('groucho', 'Perfect Disguise', 'caught', 5, 'Get caught by the Landlord 5 times'), E('visor', 'Heist Vision', 'haul', 1000000, 'Get away with $1,000,000 in all'), E('googly', 'Wide Awake', 'late', 8, 'Jump out at ×2 or better 8 times'),
  E('nerd', 'Did The Maths', 'mantle', 20, 'Pull yourself up 20 ledges'), E('cat', 'Cat Burglar', 'leap', 3, 'Jump out of 3 buildings in time'), E('aviator', 'Fly Boy', 'zip', 40, 'Ride 40 ziplines'), E('daisy', 'Pushing Daisies', 'egg', 5, 'Collect 5 eggs from the Golden Goose'), E('spiral', 'Hypnotic', 'combo', 12, 'Bank 4 items at once, 12 times'), E('dollar', 'Eyes On The Prize', 'big', 8, 'Bank $20,000 in one go, 8 times'), E('pixel', 'Deal With It', 'win', 7, 'Win 7 heists'), E('springs', 'Seen Too Much', 'boss', 8, 'Knock out the Landlord 8 times')];
export const TACHES = [E('', 'Clean shaven'), E('pencil', 'Shifty Pencil', 'combo', 2, 'Bank 4 items at once, twice'), E('handlebar', 'Handlebars', 'zip', 8, 'Ride 8 ziplines'), E('walrus', 'The Walrus', 'round', 5, 'Finish 5 heists'), E('droopy', 'Long Story', 'caught', 3, 'Get caught by the Landlord 3 times'), E('twirl', 'The Masterpiece', 'pricey', 3, 'Grab 3 things worth $9,000 or more'), E('party', 'Party Moustache', 'egg', 10, 'Collect 10 eggs from the Golden Goose'), E('gold', 'Solid Gold Tache', 'haul', 500000, 'Get away with $500,000 in all'), E('beard', 'Emergency Beard', 'boss', 3, 'Knock out the Landlord 3 times'), E('whiskers', 'Suspicious Whiskers', 'mantle', 40, 'Pull yourself up 40 ledges'),
  E('brush', 'The Detective', 'roll', 5, 'Roll out of 5 hard landings'), E('goatee', 'Evil Twin', 'flat', 8, 'Flatten 8 thieves'), E('croissant', 'Le Croissant', 'round', 12, 'Finish 12 heists'), E('spaghetti', 'Spaghetti Incident', 'hook', 80, 'Swing on your hook 80 times'), E('caterpillar', 'Just A Caterpillar', 'climb', 25, 'Run up 25 walls'), E('sausage', 'The Banger', 'smash', 30, 'Charge through 30 walls or windows'), E('bolt', 'Live Wire', 'chain', 10, 'Chain 8 moves, 10 times'), E('braids', 'Viking Braids', 'boss', 12, 'Knock out the Landlord 12 times'), E('lumber', 'Lumberjack', 'smash', 120, 'Charge through 120 walls or windows')];
export const EXTRAS = [E('', 'Nothing extra'), E('bow', 'Enormous Bow Tie', 'vault', 15, 'Vault over 15 things'), E('chain', 'Dollar Chain', 'big', 1, 'Bank $20,000 in one go'), E('pigeon', 'Lookout Pigeon', 'leap', 5, 'Jump out of 5 buildings in time'), E('kick', 'Kick Me Sign', 'caught', 1, 'Get caught by the Landlord'), E('badge', 'Fake Name Badge', 'round', 3, 'Finish 3 heists'), E('ruff', 'Royal Ruff', 'win', 5, 'Win 5 heists'), E('scarf', 'Getaway Scarf', 'wallrun', 25, 'Run along 25 walls'),
  E('tie', 'Court Tie', 'caught', 4, 'Get caught by the Landlord 4 times'), E('medal', 'World’s Okayest Thief', 'win', 2, 'Win 2 heists'), E('lei', 'Holiday Fund', 'leap', 12, 'Jump out of 12 buildings in time'), E('bell', 'Stealth Bell', 'stomp', 15, 'Land on 15 heads'), E('stetho', 'Safe Cracker', 'pricey', 8, 'Grab 8 things worth $9,000 or more'), E('windup', 'Wind-Up Key', 'dash', 80, 'Dash 80 times'), E('pearls', 'Stolen Pearls', 'haul', 750000, 'Get away with $750,000 in all')];
export const WRISTS = [E('', 'Bare wrists'), E('sweat', 'Sweatbands', 'round', 10, 'Finish 10 heists'), E('watch', 'Somebody’s Watch', 'haul', 250000, 'Get away with $250,000 in all'), E('friends', 'Friendship Beads', 'crew', 3, 'Finish 3 heists with another person'), E('cuffs', 'Loose Cuffs', 'caught', 2, 'Get caught by the Landlord twice'), E('spikes', 'Spiky Bands', 'flat', 40, 'Flatten 40 thieves'), E('glow', 'Rave Bands', 'jobs', 20, 'Finish 20 side jobs'),
  E('tape', 'Duct Tape', 'vault', 80, 'Vault over 80 things'), E('keys', 'Janitor’s Keys', 'smash', 15, 'Charge through 15 walls or windows'), E('donut', 'Snack Bangles', 'round', 15, 'Finish 15 heists'), E('ducks', 'Ducks In A Row', 'far', 10, 'Land 10 trick shots in a chute'), E('smart', 'Smarter Watch', 'haul', 1500000, 'Get away with $1,500,000 in all'), E('bangles', 'Crown Jewels', 'win', 15, 'Win 15 heists')];
export const STYLES = [E('', 'Original'), E('remix', 'Remix', 'm', 40000, 'Get away with $40,000 as this thief'), E('noir', 'Noir', 'm', 120000, 'Get away with $120,000 as this thief'), E('frost', 'Frostbite', 'm', 300000, 'Get away with $300,000 as this thief'), E('sunset', 'Neon Sunset', 'm', 500000, 'Get away with $500,000 as this thief'), E('toxic', 'Radioactive', 'm', 750000, 'Get away with $750,000 as this thief'), E('rose', 'Rose Gold', 'm', 1000000, 'Get away with $1,000,000 as this thief')];
// everything worn, packed into one number for the network. Each list: where it starts and how wide it is. The colouring sits at bit 14
export const WEAR = [[HATS, 0, 31], [FACES, 5, 31], [TACHES, 17, 31], [EXTRAS, 22, 15], [WRISTS, 10, 15]], TINTED = 14;
export const FIT = f => { f |= 0; return f >= 0 && f < 1 << 26 && (f >> TINTED & 7) < STYLES.length && WEAR.every(([l, b, m]) => (f >> b & m) < l.length) ? f : 0; }; // from another player: only what exists
// round twists, picked from the round's seed so every player agrees without any messages
export const TWISTS = { heads: ['BIG HEAD NIGHT', 'Everyone got very full of themselves'], tiny: ['PINT SIZE', 'Fun-size thieves, full-size crimes'], gold: ['GOLD RUSH', 'Everything sells for double'], moon: ['MOON SHIFT', 'Gravity took the night off'], wet: ['SLIPPERY WHEN ROBBED', 'Somebody buttered the floors'], butter: ['BUTTERFINGERS', 'One hit and you drop everything'], early: ['EARLY RENT', 'The Landlord is already here'], pianos: ['PIANO WEATHER', 'Scattered pianos. Look up.'], boing: ['RUBBER FLOORS', 'What goes down must go boing'], fast: ['DOUBLE ESPRESSO', 'Everyone is far too awake'], pinball: ['PINBALL', 'One shove goes a very long way'], fowl: ['FOWL PLAY', 'Half of this loot has feathers'] };
export const twistOf = seed => { const k = Object.keys(TWISTS), v = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) >>> 8; return v % 100 < 45 ? '' : k[(v / 100 | 0) % k.length]; };
// not a costume: the giant who collects the rent
export const LANDLORD = K('The Landlord', 99, '#2b2f3a', '#b3202c', 'landlord');
export const BOT_NAMES = ['Sticky Steve', 'Lil Swipe', 'Nan Solo', 'Butterfingers', 'Uncle Yoink', 'Klepto Kev', 'Miss Placed', 'Robin Banks', 'Tiny Tax', 'Grabigail', 'Sir Steals', 'Dodgy Dave', 'Pocket Pat', 'Oops Olga', 'Swindle Sue', 'Big Lootz'];
export const EMOTES = ['😂', '😱', '😈', '💃', '👋'];

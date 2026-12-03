export interface RandomGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

export interface PassphraseOptions {
  wordCount: number;
  separator: '-' | '_' | '.' | ' ';
  capitalize: boolean;
}

const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const NUMBER_CHARS = '0123456789';
const SYMBOL_CHARS = '!@#$%^&*()-_=+[]{};:,.?';

// Curated memorable EFF-style short word list for client-side passphrase generation
const WORD_LIST = [
  'amber', 'anchor', 'apricot', 'atlas', 'autumn', 'bamboo', 'beacon', 'breeze',
  'bramble', 'canyon', 'cascade', 'cedar', 'cinder', 'clover', 'cobalt', 'comet',
  'compass', 'copper', 'coral', 'cosmos', 'crescent', 'crimson', 'crystal', 'cypress',
  'delta', 'desert', 'dolphin', 'drizzle', 'dusk', 'echo', 'eclipse', 'emerald',
  'ember', 'falcon', 'fern', 'fjord', 'flint', 'forest', 'fossil', 'frost',
  'galaxy', 'garnet', 'glacier', 'glint', 'granite', 'harbor', 'hazel', 'horizon',
  'indigo', 'island', 'ivory', 'jade', 'jasper', 'juniper', 'kestrel', 'lagoon',
  'lantern', 'larch', 'laurel', 'lemon', 'lichen', 'linden', 'lotus', 'lunar',
  'mango', 'maple', 'marble', 'meadow', 'mercury', 'meteor', 'mirage', 'mist',
  'monarch', 'mosaic', 'moss', 'nebula', 'nectar', 'nickel', 'nimbus', 'north',
  'oak', 'oasis', 'obsidian', 'ocean', 'olive', 'onyx', 'opal', 'orbit',
  'orchid', 'osprey', 'otter', 'ozone', 'palace', 'panther', 'papaya', 'pebble',
  'pelican', 'pepper', 'petal', 'phoenix', 'pine', 'planet', 'plaza', 'plume',
  'polar', 'poplar', 'prism', 'quartz', 'quiver', 'radish', 'raven', 'redwood',
  'reef', 'ridge', 'ripple', 'river', 'robin', 'rocket', 'saffron', 'sage',
  'salmon', 'sandstone', 'sapphire', 'saturn', 'scarlet', 'sequoia', 'shadow', 'shimmer',
  'sierra', 'silver', 'slate', 'solstice', 'sparrow', 'spruce', 'starlight', 'summit',
  'sunburst', 'thunder', 'timber', 'topaz', 'torrent', 'trident', 'tundra', 'tulip',
  'umber', 'valley', 'velvet', 'verbena', 'vertex', 'violet', 'voyager', 'walnut',
  'waterfall', 'whisper', 'willow', 'winter', 'wren', 'zenith', 'zephyr', 'zircon',
];

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  const array = new Uint32Array(1);
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  let value: number;
  do {
    crypto.getRandomValues(array);
    value = array[0];
  } while (value >= limit);
  return value % maxExclusive;
}

export function generateRandomPassword(options: RandomGeneratorOptions): string {
  const pools: string[] = [];
  if (options.uppercase) pools.push(UPPERCASE_CHARS);
  if (options.lowercase) pools.push(LOWERCASE_CHARS);
  if (options.numbers) pools.push(NUMBER_CHARS);
  if (options.symbols) pools.push(SYMBOL_CHARS);

  // Fallback to lowercase + numbers if user unchecks every box
  if (pools.length === 0) {
    pools.push(LOWERCASE_CHARS, NUMBER_CHARS);
  }

  const length = Math.max(8, Math.min(64, options.length));
  const chars: string[] = [];

  // Guarantee at least one character from each selected pool
  for (const pool of pools) {
    if (chars.length < length) {
      chars.push(pool[secureRandomInt(pool.length)]);
    }
  }

  const combined = pools.join('');
  while (chars.length < length) {
    chars.push(combined[secureRandomInt(combined.length)]);
  }

  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function generatePassphrase(options: PassphraseOptions): string {
  const count = Math.max(4, Math.min(8, options.wordCount));
  const words: string[] = [];
  for (let i = 0; i < count; i++) {
    let word = WORD_LIST[secureRandomInt(WORD_LIST.length)];
    if (options.capitalize) {
      word = word.charAt(0).toUpperCase() + word.slice(1);
    }
    words.push(word);
  }
  return words.join(options.separator);
}

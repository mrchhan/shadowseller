/**
 * Listing checker. These are Shadow's own guidelines for clear, searchable
 * marketplace listings, not Daraz's official rules.
 */
export interface ListingInput {
  title: string;
  brand: string;
  /** Search words buyers use, most important first. */
  keywords: string[];
  highlights: string[];
  description: string;
  imageCount: number;
}

export type CheckState = 'pass' | 'warn' | 'fail';

export interface Check {
  id: string;
  label: string;
  state: CheckState;
  weight: number;
  advice: string;
}

export interface ListingReport {
  score: number;
  grade: 'Strong' | 'Good' | 'Needs work' | 'Weak';
  checks: Check[];
  missingKeywords: string[];
}

const PROMO_WORDS = ['best', 'cheapest', '100% original', 'guaranteed', 'free shipping', 'sale', 'hot', 'offer', 'limited'];
const COLOURS = ['black', 'white', 'red', 'blue', 'green', 'yellow', 'pink', 'grey', 'gray', 'brown', 'silver', 'gold', 'purple', 'orange', 'navy', 'beige', 'maroon'];
const DETAIL_RE = /\b\d+(\.\d+)?\s?(ml|l|g|kg|mm|cm|m|inch|in|gb|tb|mah|w|pcs|pieces|pack|x)\b|\b(small|medium|large|xl|xxl|s|m|l)\b|\b(cotton|leather|steel|plastic|wood|silk|wool|polyester|glass|aluminium|aluminum)\b/i;

export function splitKeywords(raw: string): string[] {
  return raw.split(/[,\n]/).map((k) => k.trim().toLowerCase()).filter(Boolean);
}

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** True when every word of the keyword appears in the text. */
export function hasKeyword(text: string, keyword: string): boolean {
  const have = new Set(words(text));
  return words(keyword).every((w) => have.has(w));
}

export function checkListing(input: ListingInput): ListingReport {
  const title = input.title.trim();
  const checks: Check[] = [];
  const add = (id: string, label: string, weight: number, state: CheckState, advice: string) =>
    checks.push({ id, label, weight, state, advice });

  // 1. Title length
  const len = title.length;
  if (len >= 50 && len <= 120) add('length', `Title length (${len} characters)`, 15, 'pass', 'Good length: long enough for key words, short enough to read on a phone.');
  else if ((len >= 30 && len < 50) || (len > 120 && len <= 200)) add('length', `Title length (${len} characters)`, 15, 'warn', len < 50 ? 'A bit short. Add the product type, a key feature and size or colour.' : 'A bit long. Phones cut long titles, so keep the most important words in the first 120 characters.');
  else add('length', `Title length (${len} characters)`, 15, 'fail', len < 30 ? 'Too short. Say what it is, the brand, a key feature and size or colour.' : 'Too long. Cut repeated or filler words.');

  // 2. Main keyword early
  const main = input.keywords[0];
  if (!main) add('main-keyword', 'Main search word near the start', 15, 'warn', 'Add the search words buyers type, most important first.');
  else if (hasKeyword(title.slice(0, 60), main)) add('main-keyword', `"${main}" near the start of the title`, 15, 'pass', 'Buyers and search see your main word first.');
  else if (hasKeyword(title, main)) add('main-keyword', `"${main}" near the start of the title`, 15, 'warn', 'It is in the title but late. Move it into the first few words.');
  else add('main-keyword', `"${main}" in the title`, 15, 'fail', 'Your main search word is missing from the title.');

  // 3. All keywords covered
  const all = `${title} ${input.highlights.join(' ')} ${input.description}`;
  const missingKeywords = input.keywords.filter((k) => !hasKeyword(all, k));
  if (input.keywords.length === 0) add('coverage', 'Search words covered', 15, 'warn', 'Add a few search words to check them.');
  else if (missingKeywords.length === 0) add('coverage', 'All search words used', 15, 'pass', 'Every search word appears in the title, highlights or description.');
  else if (missingKeywords.length <= input.keywords.length / 2) add('coverage', `${missingKeywords.length} search word(s) missing`, 15, 'warn', `Work these into the highlights or description: ${missingKeywords.join(', ')}.`);
  else add('coverage', `${missingKeywords.length} search words missing`, 15, 'fail', `Most search words are missing: ${missingKeywords.join(', ')}.`);

  // 4. Brand
  const brand = input.brand.trim();
  if (!brand) add('brand', 'Brand named', 10, 'warn', 'Add the brand, or "No Brand" if it has none, so buyers can filter by it.');
  else if (hasKeyword(title, brand)) add('brand', 'Brand in the title', 10, 'pass', 'Buyers searching for the brand will find it.');
  else add('brand', 'Brand in the title', 10, 'fail', `Put "${brand}" at the start of the title.`);

  // 5. Capitals
  const shouting = (title.match(/\b[A-Z]{4,}\b/g) ?? []).length;
  if (shouting === 0) add('caps', 'No shouting in capitals', 5, 'pass', 'Normal capitals read as trustworthy.');
  else add('caps', 'Too many words in capitals', 5, 'warn', 'Write words normally, with only the first letter in capitals.');

  // 6. Repeated words
  const counts = new Map<string, number>();
  for (const w of words(title)) if (w.length > 3) counts.set(w, (counts.get(w) ?? 0) + 1);
  const repeated = [...counts].filter(([, c]) => c > 2).map(([w]) => w);
  const twice = [...counts].filter(([, c]) => c === 2).map(([w]) => w);
  if (repeated.length) add('stuffing', 'Words repeated in the title', 10, 'fail', `Repeating words looks like spam: ${repeated.join(', ')}. Use each once.`);
  else if (twice.length) add('stuffing', 'Some words used twice', 10, 'warn', `Try to use each word once: ${twice.join(', ')}.`);
  else add('stuffing', 'No repeated words', 10, 'pass', 'The title reads cleanly.');

  // 7. Promotional words and symbols
  const lower = title.toLowerCase();
  const promo = PROMO_WORDS.filter((p) => hasKeyword(lower, p));
  const symbols = /[!★☆✓✔❤🔥💯]{1,}|!{2,}/u.test(title);
  if (!promo.length && !symbols) add('promo', 'No sales words or symbols', 5, 'pass', 'Titles describe the product; offers belong in vouchers and campaigns.');
  else add('promo', 'Sales words or symbols in the title', 5, 'warn', `Take out ${[...promo.map((p) => `"${p}"`), symbols ? 'symbols' : ''].filter(Boolean).join(', ')}. Marketplaces can hide or reject titles like this.`);

  // 8. Key details
  const hasDetail = DETAIL_RE.test(title) || COLOURS.some((c) => hasKeyword(lower, c));
  add('details', 'Size, amount, colour or material', 5, hasDetail ? 'pass' : 'warn', hasDetail ? 'Buyers can see the key detail without opening the page.' : 'Add the size, amount, colour or material buyers filter by.');

  // 9. Highlights
  const hl = input.highlights.filter((h) => h.trim()).length;
  add('highlights', `Highlights (${hl})`, 10, hl >= 3 ? 'pass' : hl >= 1 ? 'warn' : 'fail', hl >= 3 ? 'Enough short selling points.' : 'Add 3 to 5 short highlights: what it does, what it is made of, what comes in the box.');

  // 10. Description
  const dl = input.description.trim().length;
  add('description', `Description (${dl} characters)`, 5, dl >= 300 ? 'pass' : dl >= 100 ? 'warn' : 'fail', dl >= 300 ? 'Detailed enough to answer common questions.' : 'Write at least 300 characters: use, size, care, warranty and what is in the box.');

  // 11. Images
  const im = input.imageCount;
  add('images', `Pictures (${im})`, 5, im >= 5 ? 'pass' : im >= 3 ? 'warn' : 'fail', im >= 5 ? 'Plenty of pictures.' : 'Aim for 5 or more: front, back, close-up, in use, and size against something familiar.');

  const score = Math.round(checks.reduce((s, c) => s + (c.state === 'pass' ? c.weight : c.state === 'warn' ? c.weight / 2 : 0), 0));
  const grade = score >= 85 ? 'Strong' : score >= 70 ? 'Good' : score >= 50 ? 'Needs work' : 'Weak';
  return { score, grade, checks, missingKeywords };
}

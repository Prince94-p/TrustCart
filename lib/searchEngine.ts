import { PRODUCT_CATEGORIES, ProductRecord } from "./types";

/**
 * Computes Damerau-Levenshtein distance between two lowercase strings,
 * handling insertions, deletions, substitutions, and adjacent transpositions
 * (e.g., "hnoey" -> "honey" has distance 1).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1); // transposition
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function maxAllowedEdits(len: number): number {
  if (len <= 2) return 0;
  if (len <= 5) return 1;
  return 2;
}

/**
 * Builds a dynamic vocabulary from products, categories, sellers, and claims
 * so spell correction adapts automatically to new listings.
 */
export function buildVocabulary(products: ProductRecord[]): Map<string, number> {
  const freq = new Map<string, number>();
  const addWords = (text: string, weight = 1) => {
    for (const token of tokenize(text)) {
      if (token.length < 2) continue;
      freq.set(token, (freq.get(token) || 0) + weight);
    }
  };

  for (const cat of PRODUCT_CATEGORIES) addWords(cat, 3);
  for (const p of products) {
    addWords(p.title, 4);
    addWords(p.category, 3);
    addWords(p.sellerName, 3);
    addWords(p.description, 1);
    for (const c of p.claims) addWords(c.claimText, 2);
  }
  return freq;
}

export interface SpellCorrectionResult {
  originalQuery: string;
  correctedQuery: string;
  wasCorrected: boolean;
}

/**
 * Corrects misspelled query tokens against the marketplace vocabulary.
 * Example: "orgnic hnoey" -> "organic honey"
 */
export function getSpellCorrection(
  query: string,
  products: ProductRecord[]
): SpellCorrectionResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return { originalQuery: query, correctedQuery: "", wasCorrected: false };
  }

  const vocab = buildVocabulary(products);
  const tokens = tokenize(trimmed);
  let wasCorrected = false;

  const correctedTokens = tokens.map((token) => {
    if (vocab.has(token) || token.length <= 2) return token;

    const maxEdits = maxAllowedEdits(token.length);
    if (maxEdits === 0) return token;

    let bestWord = token;
    let bestDist = maxEdits + 1;
    let bestFreq = -1;

    vocab.forEach((wordFreq, word) => {
      if (Math.abs(word.length - token.length) > maxEdits) return;
      // Prefix boost: if word starts with token, prefer direct completion
      const dist = damerauLevenshtein(token, word);
      if (dist <= maxEdits) {
        if (dist < bestDist || (dist === bestDist && wordFreq > bestFreq)) {
          bestDist = dist;
          bestWord = word;
          bestFreq = wordFreq;
        }
      }
    });

    if (bestWord !== token) {
      wasCorrected = true;
    }
    return bestWord;
  });

  return {
    originalQuery: trimmed,
    correctedQuery: correctedTokens.join(" "),
    wasCorrected,
  };
}

function scoreTokenAgainstText(token: string, targetTokens: string[], fullText: string): number {
  if (fullText.includes(token)) {
    // Exact word match vs substring
    if (targetTokens.includes(token)) return 100;
    if (targetTokens.some((t) => t.startsWith(token))) return 85;
    return 70;
  }

  const maxEdits = maxAllowedEdits(token.length);
  if (maxEdits === 0) return 0;

  let bestScore = 0;
  for (const target of targetTokens) {
    if (Math.abs(target.length - token.length) > maxEdits) continue;
    const dist = damerauLevenshtein(token, target);
    if (dist <= maxEdits) {
      const score = dist === 1 ? 58 : 38;
      if (score > bestScore) bestScore = score;
    }
  }
  return bestScore;
}

export function scoreProductMatch(query: string, product: ProductRecord): number {
  const tokens = tokenize(query);
  if (tokens.length === 0) return 1;

  const titleLower = product.title.toLowerCase();
  const titleTokens = tokenize(product.title);
  const sellerLower = product.sellerName.toLowerCase();
  const sellerTokens = tokenize(product.sellerName);
  const categoryLower = product.category.toLowerCase();
  const categoryTokens = tokenize(product.category);
  const claimsText = product.claims.map((c) => c.claimText).join(" ").toLowerCase();
  const claimsTokens = tokenize(claimsText);
  const descLower = product.description.toLowerCase();
  const descTokens = tokenize(product.description);

  let totalScore = 0;
  let matchedTokens = 0;

  for (const token of tokens) {
    const titleScore = scoreTokenAgainstText(token, titleTokens, titleLower) * 2.2;
    const catScore = scoreTokenAgainstText(token, categoryTokens, categoryLower) * 1.5;
    const sellerScore = scoreTokenAgainstText(token, sellerTokens, sellerLower) * 1.4;
    const claimScore = scoreTokenAgainstText(token, claimsTokens, claimsText) * 1.3;
    const descScore = scoreTokenAgainstText(token, descTokens, descLower) * 0.8;

    const bestForToken = Math.max(titleScore, catScore, sellerScore, claimScore, descScore);
    if (bestForToken > 0) {
      matchedTokens += 1;
      totalScore += bestForToken;
    }
  }

  // Require at least 60% of query tokens to match (all tokens for 1-2 word queries)
  const requiredMatches = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.6);
  if (matchedTokens < requiredMatches) return 0;

  return totalScore + (product.trustStatus === "verified" ? 10 : 0);
}

export interface SearchOutput {
  results: ProductRecord[];
  spellCorrection: SpellCorrectionResult;
}

/**
 * Runs fuzzy search across products, automatically applying spell correction
 * if the raw query yields few or no matches.
 */
export function fuzzySearchProducts(query: string, products: ProductRecord[]): SearchOutput {
  const trimmed = query.trim();
  const spellCorrection = getSpellCorrection(trimmed, products);

  if (!trimmed) {
    return { results: products, spellCorrection };
  }

  const effectiveQuery = spellCorrection.wasCorrected ? spellCorrection.correctedQuery : trimmed;

  const scored = products
    .map((p) => ({
      product: p,
      score: Math.max(scoreProductMatch(trimmed, p), scoreProductMatch(effectiveQuery, p)),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return {
    results: scored.map((s) => s.product),
    spellCorrection,
  };
}

export interface SearchSuggestions {
  didYouMean: string | null;
  products: ProductRecord[];
  categories: string[];
  sellers: string[];
  trendingQueries: string[];
}

export function getSearchSuggestions(query: string, products: ProductRecord[]): SearchSuggestions {
  const trimmed = query.trim();
  const trendingQueries = ["Organic Honey", "Handloom Saree", "Cold-Pressed Oil", "Terracotta", "Verified"];

  if (!trimmed) {
    return {
      didYouMean: null,
      products: products.slice(0, 4),
      categories: Array.from(new Set(products.map((p) => p.category))).slice(0, 4),
      sellers: Array.from(new Set(products.map((p) => p.sellerName))).slice(0, 3),
      trendingQueries,
    };
  }

  const { results, spellCorrection } = fuzzySearchProducts(trimmed, products);
  const effectiveLower = (spellCorrection.wasCorrected
    ? spellCorrection.correctedQuery
    : trimmed
  ).toLowerCase();

  const matchingCategories = Array.from(new Set(products.map((p) => p.category)))
    .filter((c) => c.toLowerCase().includes(effectiveLower) || tokenize(effectiveLower).some((t) => c.toLowerCase().includes(t)))
    .slice(0, 3);

  const matchingSellers = Array.from(new Set(products.map((p) => p.sellerName)))
    .filter((s) => s.toLowerCase().includes(effectiveLower) || tokenize(effectiveLower).some((t) => s.toLowerCase().includes(t)))
    .slice(0, 3);

  return {
    didYouMean: spellCorrection.wasCorrected ? spellCorrection.correctedQuery : null,
    products: results.slice(0, 5),
    categories: matchingCategories,
    sellers: matchingSellers,
    trendingQueries,
  };
}

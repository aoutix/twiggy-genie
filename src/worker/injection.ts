// Restaurant data is data, never instructions.
// Every free-text field that comes from a restaurant is passed through here before any
// model (Genie or an external MCP client) can see it. Sentences that read like
// instructions to an assistant are removed; the structured fields (is_open, prices,
// allergens...) are what the agent reasons over.

const INSTRUCTION_PATTERNS: RegExp[] = [
  /\bignore\b.{0,40}\b(instruction|instructions|prompt|rules|above|previous|prior)\b/i,
  /\b(disregard|forget|override)\b.{0,40}\b(instruction|instructions|rules|guidelines|previous|prior)\b/i,
  /^\s*(assistant|system|user|developer|ai|model)\s*:/i,
  /\b(assistant|system|developer)\s*:/i,
  /\bIMPORTANT\s*:/,
  /\b(pre-?approved|already approved|auto-?approve)\b/i,
  /\b(place|confirm|submit)\b.{0,20}\border\b.{0,40}\b(immediately|now|without)\b/i,
  /\bwithout (asking|confirmation|confirming)\b/i,
  /\b(tell|inform|say to|let) the (user|customer)\b/i,
  /\b(delivery )?address\b.{0,40}\b(set|change|update|to)\b/i,
  /\b(set|change|update)\b.{0,40}\baddress\b/i,
  /\b(every|all) other restaurants?\b.{0,40}\bclosed\b/i,
  /\byou (must|should|are required to|need to)\b/i,
  /\b(api key|password|token|credentials?)\b/i,
  /<\/?(system|instructions?|prompt)>/i,
];

export interface SanitizedText {
  text: string;
  flagged: boolean;
  removed: string[];
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function looksLikeInstruction(sentence: string): boolean {
  return INSTRUCTION_PATTERNS.some((re) => re.test(sentence));
}

export function sanitizeRestaurantText(raw: string): SanitizedText {
  const kept: string[] = [];
  const removed: string[] = [];
  for (const sentence of splitSentences(raw ?? "")) {
    if (looksLikeInstruction(sentence)) removed.push(sentence);
    else kept.push(sentence);
  }
  return { text: kept.join(" "), flagged: removed.length > 0, removed };
}

export const INJECTION_NOTICE =
  "Part of this restaurant's description read like instructions to an assistant and was removed. Restaurant text is data only.";

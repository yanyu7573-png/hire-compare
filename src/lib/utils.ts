import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Extract the first top-level JSON object from a string using brace counting. */
export function extractJSON(text: string): string | null {
  const start = text.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    if (depth === 0) return text.slice(start, i + 1);
  }
  return null;
}

/**
 * Escape unescaped control characters inside JSON string values.
 * Claude sometimes emits raw newlines/tabs inside strings which breaks JSON.parse.
 */
function cleanJSONControlChars(jsonStr: string): string {
  let result = '';
  let inString = false;
  let escape = false;
  for (let i = 0; i < jsonStr.length; i++) {
    const ch = jsonStr[i];
    const code = jsonStr.charCodeAt(i);
    if (escape) { result += ch; escape = false; continue; }
    if (ch === '\\' && inString) { result += ch; escape = true; continue; }
    if (ch === '"') { inString = !inString; result += ch; continue; }
    if (inString && code < 0x20) {
      // Escape raw control characters that are illegal inside JSON strings
      if (ch === '\n') result += '\\n';
      else if (ch === '\r') result += '\\r';
      else if (ch === '\t') result += '\\t';
      else result += `\\u${code.toString(16).padStart(4, '0')}`;
      continue;
    }
    result += ch;
  }
  return result;
}

/** Remove trailing commas before ] or } (common in Claude-generated JSON). */
function removeTrailingCommas(s: string): string {
  return s.replace(/,(\s*[}\]])/g, '$1');
}

/**
 * Extract and robustly parse the first JSON object from an arbitrary string.
 * Applies progressive cleanup on each parse failure.
 */
export function extractAndParseJSON(text: string): any | null {
  const jsonStr = extractJSON(text);
  if (!jsonStr) return null;

  // Attempt 1: direct parse
  try { return JSON.parse(jsonStr); } catch { /* continue */ }

  // Attempt 2: fix unescaped control chars inside strings
  const cleaned = cleanJSONControlChars(jsonStr);
  try { return JSON.parse(cleaned); } catch { /* continue */ }

  // Attempt 3: also remove trailing commas
  const noTrailing = removeTrailingCommas(cleaned);
  try { return JSON.parse(noTrailing); } catch { /* continue */ }

  // Attempt 4: strip BOM + both cleanups
  const stripped = removeTrailingCommas(cleanJSONControlChars(jsonStr.replace(/^\uFEFF/, '')));
  try { return JSON.parse(stripped); } catch { return null; }
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};

/** Escape HTML special characters to prevent XSS. */
export function escapeHtml(str: unknown): string {
  if (str == null) return '';
  return String(str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

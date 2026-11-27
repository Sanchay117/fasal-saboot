/**
 * Spellings for the place search. Farmers often type the village in Marathi or Hindi
 * (Devanagari), or spell it the way it sounds ("Ausaa", "Udgeer"), and the search knows
 * most places only by their usual English spelling.
 */

const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri",
  "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऍ": "e", "ऑ": "o", "ॲ": "a",
};

/** Vowel signs written on a consonant: का, कि, की, ... */
const VOWEL_SIGNS: Record<string, string> = {
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॅ": "e", "ॉ": "o",
};

const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "ळ": "l", "व": "v",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h",
};

/** Consonants written with a dot below (nukta): ड़ is r, as in गढ़ (garh); ज़ is z. */
const WITH_DOT: Record<string, string> = { "क": "q", "ख": "kh", "ग": "gh", "ज": "z", "ड": "r", "ढ": "rh", "फ": "f", "य": "y" };

const VIRAMA = "\u094D"; // क् : no vowel after the consonant
const NUKTA = "\u093C";
const NASAL_MARKS = "\u0901\u0902"; // ँ ं
const VISARGA = "\u0903";
/** Before these, the nasal mark sounds as m: अंबा is Amba. */
const LIP_CONSONANTS = "पफबभम";

/** One written letter: a consonant (or none) and the vowel sounded after it. */
interface Letter {
  consonant: string;
  vowel: string;
  /** The "a" every consonant carries when no vowel sign is written. Often silent. */
  builtInA: boolean;
}

function word(devanagari: string): string {
  const chars = [...devanagari.normalize("NFD")];
  const letters: Letter[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const next = chars[i + 1];
    if (CONSONANTS[ch] !== undefined) {
      let consonant = CONSONANTS[ch]!;
      if (chars[i + 1] === NUKTA) {
        consonant = WITH_DOT[ch] ?? consonant;
        i++;
      }
      const after = chars[i + 1];
      if (after === VIRAMA) {
        letters.push({ consonant, vowel: "", builtInA: false });
        i++;
      } else if (after !== undefined && VOWEL_SIGNS[after] !== undefined) {
        letters.push({ consonant, vowel: VOWEL_SIGNS[after]!, builtInA: false });
        i++;
      } else {
        letters.push({ consonant, vowel: "a", builtInA: true });
      }
    } else if (VOWELS[ch] !== undefined) {
      letters.push({ consonant: "", vowel: VOWELS[ch]!, builtInA: false });
    } else if (NASAL_MARKS.includes(ch) || ch === VISARGA) {
      const prev = letters[letters.length - 1];
      if (!prev) continue;
      prev.vowel += ch === VISARGA ? "h" : next !== undefined && LIP_CONSONANTS.includes(next) ? "m" : "n";
      prev.builtInA = false;
    }
    // Anything else (a danda, a stray mark) is left out.
  }

  // The built-in "a" of the last letter is silent (लातूर is Latur), and so is one between two
  // sounded letters (सांगली is Sangli, पंढरपूर is Pandharpur), counted from the end.
  const last = letters.length - 1;
  if (last > 0 && letters[last]!.builtInA) letters[last]!.vowel = "";
  for (let i = last - 1; i >= 1; i--) {
    const [prev, here, next] = [letters[i - 1]!, letters[i]!, letters[i + 1]!];
    if (here.builtInA && prev.vowel && next.consonant && next.vowel) here.vowel = "";
  }
  return (
    letters
      .map((l) => l.consonant + l.vowel)
      .join("")
      // Marathi -गाव and Hindi -गांव are spelt -gaon in English: Majalgaon, Lasalgaon.
      .replace(/gan?v$/, "gaon")
  );
}

/**
 * Devanagari in plain English letters, the way Indian place names are usually spelt:
 * औसा is ausa, लातूर is latur, माजलगाव is majalgaon. Anything else is left as it is,
 * so "Ausa" and "औसा, Latur" both work. Long and short vowels come out alike (Latur, not
 * Laatoor), because that is how the search mostly spells them. It is a rough guide for the
 * search, not a full transliteration, and some names will still come out differently.
 */
export function toLatin(text: string): string {
  return text.replace(/[\u0900-\u097F]+/g, word);
}

/**
 * A plainer spelling to try when a name finds nothing: people write long vowels twice
 * ("Ausaa", "Udgeer", "Kolhapoor") or double a letter ("Aussa"), and the search mostly doesn't.
 */
export function simplerSpelling(name: string): string {
  return name.toLowerCase().replace(/ee/g, "i").replace(/oo/g, "u").replace(/([a-z])\1+/g, "$1");
}

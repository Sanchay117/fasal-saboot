import { describe, expect, it } from "vitest";
import { simplerSpelling, toLatin } from "../lib/transliterate.js";

describe("Devanagari place names in English letters", () => {
  it("spells names the way the place search does", () => {
    const cases: Record<string, string> = {
      "औसा": "ausa",
      "लातूर": "latur", // the last letter's "a" is silent
      "उदगीर": "udgir", // and so is one between two sounded letters
      "सांगली": "sangli",
      "पंढरपूर": "pandharpur",
      "अंबाजोगाई": "ambajogai", // the nasal mark is m before b
      "किल्लारी": "killari", // a doubled consonant stays doubled
      "छतरपुर": "chhatarpur",
      "माजलगाव": "majalgaon", // Marathi -गाव is -gaon
      "कोल्हापूर": "kolhapur",
    };
    for (const [devanagari, latin] of Object.entries(cases)) expect(toLatin(devanagari)).toBe(latin);
  });

  it("reads a dotted letter either way it is typed", () => {
    expect(toLatin("टीकमगढ़")).toBe("tikamgarh"); // ढ + dot
    expect(toLatin("टीकमग\u095D")).toBe("tikamgarh"); // the single dotted letter
  });

  it("keeps the district, the comma and any English letters as they are", () => {
    expect(toLatin("औसा, लातूर")).toBe("ausa, latur");
    expect(toLatin("औसा Latur")).toBe("ausa Latur");
    expect(toLatin("Ausa, Latur")).toBe("Ausa, Latur");
  });
});

describe("a plainer spelling to try when a name finds nothing", () => {
  it("writes long vowels once and undoubles letters", () => {
    expect(simplerSpelling("Ausaa")).toBe("ausa");
    expect(simplerSpelling("Aussa")).toBe("ausa");
    expect(simplerSpelling("Udgeer")).toBe("udgir");
    expect(simplerSpelling("Kolhapoor")).toBe("kolhapur");
    expect(simplerSpelling("Ausaa, Latur")).toBe("ausa, latur");
  });
});

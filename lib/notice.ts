import { rainCategory, rainPhrase } from "./agent.js";
import { HELPLINE } from "./config.js";
import { formatDate, reportingDeadline } from "./deadline.js";
import { placeLine } from "./reference.js";
import type { EvidenceCheck, EvidenceFile, Peril } from "./types.js";

const PERIL_EN: Record<Peril, string> = {
  inundation: "Inundation (flooding of the field)",
  cloudburst: "Cloudburst",
  hailstorm: "Hailstorm",
  post_harvest_rain: "Unseasonal rain on harvested crop left to dry in the field",
};

const PERIL_HI: Record<Peril, string> = {
  inundation: "जलभराव (खेत में पानी भर जाना)",
  cloudburst: "बादल फटना",
  hailstorm: "ओलावृष्टि",
  post_harvest_rain: "कटाई के बाद खेत में सूखने के लिए रखी फसल पर बेमौसम बारिश",
};

const CATEGORY_HI: Record<ReturnType<typeof rainCategory>, string> = {
  none: "कोई बारिश नहीं",
  "very light": "बहुत हल्की बारिश",
  light: "हल्की बारिश",
  moderate: "मध्यम बारिश",
  heavy: "भारी बारिश",
  "very heavy": "बहुत भारी बारिश",
  "extremely heavy": "अत्यंत भारी बारिश",
};

const BLANK = "______________";

/** Rain records that go in the notice: paid, cross-checked, and only when they help the farmer. */
export function noticeEvidence(file: EvidenceFile): EvidenceCheck[] {
  if (file.verdict.level === "contradicts") return [];
  return file.checks.filter((c) => (c.status === "agrees" || c.status === "same_source") && typeof c.rainMm === "number");
}

function proof(c: EvidenceCheck): string {
  return [c.receiptHash ? `receipt ${c.receiptHash}` : null, c.verifyUrl ? `check it at ${c.verifyUrl}` : null]
    .filter(Boolean)
    .join(", ");
}

export interface Notice {
  english: string;
  hindi: string;
}

/** Draft the loss notice. The farmer fills in the blanks and sends it; the agent never does. */
export function draftNotice(file: EvidenceFile, now: Date = new Date()): Notice {
  const { input } = file;
  const p = input.place;
  const where = placeLine(p);
  const coords = `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`;
  const deadline = reportingDeadline(input.lossDate, now);
  const evidence = noticeEvidence(file);

  const checkedEn = (c: EvidenceCheck) =>
    c.status === "agrees" ? `Matches ${c.referenceSource} (${c.referenceRainMm} mm)` : "Not independently checked";
  const checkedHi = (c: EvidenceCheck) =>
    c.status === "agrees" ? `${c.referenceSource} से मेल खाता है (${c.referenceRainMm} मिमी)` : "स्वतंत्र रूप से जाँचा नहीं गया";
  const sourceEn = (c: EvidenceCheck) => (c.sellerSource ? `${c.sellerName}, using ${c.sellerSource}` : c.sellerName);

  const evidenceEn = evidence.length
    ? [
        "Weather records for this place (bought through Telegraph, each with a public receipt):",
        ...evidence.map((c) => {
          const date = formatDate(String(c.params.date));
          const mm = c.rainMm as number;
          return `- ${date}: ${mm} mm of rain (${rainPhrase(mm)} on the India Meteorological Department's scale). Seller: ${sourceEn(c)}. ${checkedEn(c)}. ${proof(c)}.`;
        }),
      ]
    : ["Weather records: none attached. Photos of the field are attached instead."];

  const evidenceHi = evidence.length
    ? [
        "इस स्थान के मौसम के रिकॉर्ड (Telegraph के ज़रिए खरीदे गए, हर एक की सार्वजनिक रसीद के साथ):",
        ...evidence.map((c) => {
          const date = formatDate(String(c.params.date));
          const mm = c.rainMm as number;
          return `- ${date}: ${mm} मिमी बारिश (भारत मौसम विज्ञान विभाग के पैमाने पर ${CATEGORY_HI[rainCategory(mm)]})। विक्रेता: ${sourceEn(c)}। ${checkedHi(c)}। ${proof(c)}।`;
        }),
      ]
    : ["मौसम के रिकॉर्ड: संलग्न नहीं हैं। खेत की तस्वीरें संलग्न हैं।"];

  const english = [
    `To: The crop insurance company for my area (or Krishi Rakshak helpline ${HELPLINE})`,
    "",
    "Subject: Intimation of crop loss from a localized calamity under PMFBY, within 72 hours",
    "",
    `I, ${BLANK} (name), a farmer of ${where}, report damage to my insured crop.`,
    "",
    `Crop: ${input.crop}`,
    `Place: ${where} (${coords})`,
    `Date of loss: ${formatDate(input.lossDate)}`,
    `Time of loss: ${BLANK}`,
    `Cause: ${PERIL_EN[input.peril]}`,
    `Application or policy number: ${BLANK}`,
    `Survey or khasra number: ${BLANK}`,
    `Area affected (approx.): ${BLANK}`,
    `Mobile number: ${BLANK}`,
    "",
    ...evidenceEn,
    "",
    "I request a survey of my field and an assessment of the loss.",
    "",
    `Date: ${BLANK}    Signature: ${BLANK}`,
    "",
    deadline.passed
      ? `The safe deadline passed on ${deadline.label}. Send this now. Attach photos of the damaged field.`
      : `Send before: ${deadline.label}. Attach photos of the damaged field.`,
  ].join("\n");

  const hindi = [
    `सेवा में: मेरे क्षेत्र की फसल बीमा कंपनी (या कृषि रक्षक हेल्पलाइन ${HELPLINE})`,
    "",
    "विषय: प्रधानमंत्री फसल बीमा योजना के अंतर्गत स्थानीय आपदा से फसल नुकसान की सूचना (72 घंटे के भीतर)",
    "",
    `मैं, ${BLANK} (नाम), ${where} का किसान, अपनी बीमित फसल को हुए नुकसान की सूचना दे रहा/रही हूँ।`,
    "",
    `फसल: ${input.crop}`,
    `स्थान: ${where} (${coords})`,
    `नुकसान की तारीख: ${formatDate(input.lossDate)}`,
    `नुकसान का समय: ${BLANK}`,
    `कारण: ${PERIL_HI[input.peril]}`,
    `आवेदन या पॉलिसी संख्या: ${BLANK}`,
    `सर्वे या खसरा नंबर: ${BLANK}`,
    `प्रभावित क्षेत्र (लगभग): ${BLANK}`,
    `मोबाइल नंबर: ${BLANK}`,
    "",
    ...evidenceHi,
    "",
    "कृपया मेरे खेत का सर्वे कराकर नुकसान का आकलन करें।",
    "",
    `दिनांक: ${BLANK}    हस्ताक्षर: ${BLANK}`,
    "",
    deadline.passed
      ? `सुरक्षित समय-सीमा ${deadline.label} को निकल चुकी है। इसे अभी भेजें। खराब हुई फसल की तस्वीरें साथ लगाएँ।`
      : `इस समय से पहले भेजें: ${deadline.label}। खराब हुई फसल की तस्वीरें साथ लगाएँ।`,
  ].join("\n");

  return { english, hindi };
}

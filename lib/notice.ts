import { rainCategory, rainPhrase } from "./agent.js";
import { HELPLINE } from "./config.js";
import { formatDate, reportingDeadline } from "./deadline.js";
import { placeLine } from "./reference.js";
import type { EvidenceCheck, EvidenceFile, Peril } from "./types.js";

export type NoticeLang = "english" | "hindi" | "marathi";
export type Notice = Record<NoticeLang, string>;

type Category = ReturnType<typeof rainCategory>;

const BLANK = "______________";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Local names for common crops, so the notice reads naturally. Unknown crops stay as typed. */
const CROPS: Array<{ match: RegExp; hindi: string; marathi: string }> = [
  { match: /soy/i, hindi: "सोयाबीन", marathi: "सोयाबीन" },
  { match: /cotton|kapas/i, hindi: "कपास", marathi: "कापूस" },
  { match: /tur\b|arhar|pigeon/i, hindi: "अरहर (तुअर)", marathi: "तूर" },
  { match: /wheat|gehu/i, hindi: "गेहूं", marathi: "गहू" },
  { match: /gram|chana|chickpea|harbhara/i, hindi: "चना", marathi: "हरभरा" },
  { match: /onion|kanda/i, hindi: "प्याज", marathi: "कांदा" },
  { match: /maize|corn|makka/i, hindi: "मक्का", marathi: "मका" },
  { match: /jowar|sorghum/i, hindi: "ज्वार", marathi: "ज्वारी" },
  { match: /bajra|pearl millet/i, hindi: "बाजरा", marathi: "बाजरी" },
  { match: /groundnut|peanut/i, hindi: "मूंगफली", marathi: "भुईमूग" },
  { match: /paddy|rice/i, hindi: "धान", marathi: "भात" },
  { match: /sugarcane|ganna/i, hindi: "गन्ना", marathi: "ऊस" },
];

interface Words {
  to: string;
  subjectWithin: string;
  subjectLate: string;
  /** The safe deadline passed less than a day ago: the farmer may still be on time. */
  subjectMaybe: string;
  delayIfLate: string;
  intro: (where: string) => string;
  crop: string;
  place: string;
  dateOfLoss: string;
  timeOfLoss: string;
  cause: string;
  policy: string;
  survey: string;
  area: string;
  mobile: string;
  delayReason: string;
  evidenceHeader: string;
  noEvidence: string;
  rainLine: (date: string, mm: number, category: string, seller: string, checked: string, proof: string) => string;
  matches: (source: string, mm: number) => string;
  bothLight: (source: string, mm: number) => string;
  disagrees: (source: string, mm: number) => string;
  notChecked: string;
  seller: (name: string, source?: string) => string;
  payment: string;
  checkAt: string;
  request: string;
  signature: string;
  sendBefore: (when: string) => string;
  sendNow: (when: string) => string;
  sendMaybe: (when: string) => string;
  perils: Record<Peril, string>;
  categories: Record<Category, string>;
  months: string[] | null;
}

const EN: Words = {
  to: `To: The crop insurance company for my area (or Krishi Rakshak helpline ${HELPLINE})`,
  subjectWithin: "Subject: Intimation of crop loss from a localized calamity under PMFBY, within 72 hours",
  subjectLate: "Subject: Intimation of crop loss from a localized calamity under PMFBY (sent after 72 hours; reason for the delay below)",
  subjectMaybe: "Subject: Intimation of crop loss from a localized calamity under PMFBY",
  delayIfLate: "If more than 72 hours have passed since the damage, reason for the delay",
  intro: (w) => `I, ${BLANK} (name), a farmer of ${w}, report damage to my insured crop.`,
  crop: "Crop",
  place: "Place",
  dateOfLoss: "Date of loss",
  timeOfLoss: "Time of loss",
  cause: "Cause",
  policy: "Application or policy number",
  survey: "Survey or khasra number",
  area: "Area affected (approx.)",
  mobile: "Mobile number",
  delayReason: "Reason for the delay",
  evidenceHeader: "Weather records for this place (bought through Telegraph, each with a public receipt):",
  noEvidence: "Weather records: none attached. Photos of the field are attached instead.",
  rainLine: (d, mm, cat, s, c, p) => `- ${d}: ${mm} mm of rain (${cat} on the India Meteorological Department's scale). Seller: ${s}. ${c}. ${p}.`,
  matches: (s, mm) => `Matches ${s} (${mm} mm)`,
  bothLight: (s, mm) => `${s}: ${mm} mm; both are light rain or less`,
  disagrees: (s, mm) => `${s} reads ${mm} mm for this day; the two weather models disagree`,
  notChecked: "Not independently checked",
  seller: (n, s) => (s ? `${n}, using ${s}` : n),
  payment: "payment on chain",
  checkAt: "check it at",
  request: "I request a survey of my field and an assessment of the loss.",
  signature: `Date: ${BLANK}    Signature: ${BLANK}`,
  sendBefore: (w) => `Send before: ${w}. Attach photos of the damaged field.`,
  sendNow: (w) => `The safe deadline passed on ${w}. Send this now and fill in the reason for the delay. Attach photos of the damaged field.`,
  sendMaybe: (w) => `72 hours from the start of the day of the damage ended on ${w}. If the damage happened later that day, you may still be on time. Send this now and write the exact time of the damage. Attach photos of the damaged field.`,
  perils: {
    inundation: "Inundation (flooding of the field)",
    cloudburst: "Cloudburst",
    hailstorm: "Hailstorm",
    post_harvest_rain: "Unseasonal rain on harvested crop left to dry in the field",
  },
  categories: {
    none: "no rain",
    "very light": "very light rain",
    light: "light rain",
    moderate: "moderate rain",
    heavy: "heavy rain",
    "very heavy": "very heavy rain",
    "extremely heavy": "extremely heavy rain",
  },
  months: null,
};

const HI: Words = {
  to: `सेवा में: मेरे क्षेत्र की फसल बीमा कंपनी (या कृषि रक्षक हेल्पलाइन ${HELPLINE})`,
  subjectWithin: "विषय: प्रधानमंत्री फसल बीमा योजना के अंतर्गत स्थानीय आपदा से फसल नुकसान की सूचना (72 घंटे के भीतर)",
  subjectLate: "विषय: प्रधानमंत्री फसल बीमा योजना के अंतर्गत स्थानीय आपदा से फसल नुकसान की सूचना (72 घंटे के बाद; देरी का कारण नीचे दिया है)",
  subjectMaybe: "विषय: प्रधानमंत्री फसल बीमा योजना के अंतर्गत स्थानीय आपदा से फसल नुकसान की सूचना",
  delayIfLate: "अगर नुकसान को 72 घंटे से ज़्यादा हो गए हों, तो देरी का कारण",
  intro: (w) => `मैं, ${BLANK} (नाम), ${w} का किसान, अपनी बीमित फसल को हुए नुकसान की सूचना दे रहा/रही हूँ।`,
  crop: "फसल",
  place: "स्थान",
  dateOfLoss: "नुकसान की तारीख",
  timeOfLoss: "नुकसान का समय",
  cause: "कारण",
  policy: "आवेदन या पॉलिसी संख्या",
  survey: "सर्वे या खसरा नंबर",
  area: "प्रभावित क्षेत्र (लगभग)",
  mobile: "मोबाइल नंबर",
  delayReason: "देरी का कारण",
  evidenceHeader: "इस स्थान के मौसम के रिकॉर्ड (Telegraph के ज़रिए खरीदे गए, हर एक की सार्वजनिक रसीद के साथ):",
  noEvidence: "मौसम के रिकॉर्ड: संलग्न नहीं हैं। खेत की तस्वीरें संलग्न हैं।",
  rainLine: (d, mm, cat, s, c, p) => `- ${d}: ${mm} मिमी बारिश (भारत मौसम विज्ञान विभाग के पैमाने पर ${cat})। विक्रेता: ${s}। ${c}। ${p}।`,
  matches: (s, mm) => `${s} से मेल खाता है (${mm} मिमी)`,
  bothLight: (s, mm) => `${s}: ${mm} मिमी; दोनों हल्की बारिश या उससे कम`,
  disagrees: (s, mm) => `${s} के अनुसार इस दिन ${mm} मिमी; दोनों मौसम मॉडल अलग-अलग आंकड़े देते हैं`,
  notChecked: "स्वतंत्र रूप से जाँचा नहीं गया",
  seller: (n, s) => (s ? `${n} (स्रोत: ${s})` : n),
  payment: "ब्लॉकचेन पर भुगतान",
  checkAt: "यहाँ जाँचें",
  request: "कृपया मेरे खेत का सर्वे कराकर नुकसान का आकलन करें।",
  signature: `दिनांक: ${BLANK}    हस्ताक्षर: ${BLANK}`,
  sendBefore: (w) => `इस समय से पहले भेजें: ${w}। खराब हुई फसल की तस्वीरें साथ लगाएँ।`,
  sendNow: (w) => `सुरक्षित समय-सीमा ${w} को निकल चुकी है। इसे अभी भेजें और देरी का कारण भरें। खराब हुई फसल की तस्वीरें साथ लगाएँ।`,
  sendMaybe: (w) => `नुकसान वाले दिन की शुरुआत से गिने गए 72 घंटे ${w} को पूरे हुए। अगर नुकसान उस दिन बाद में हुआ था, तो आप अभी भी समय पर हो सकते हैं। इसे अभी भेजें और नुकसान का सही समय लिखें। खराब हुई फसल की तस्वीरें साथ लगाएँ।`,
  perils: {
    inundation: "जलभराव (खेत में पानी भर जाना)",
    cloudburst: "बादल फटना",
    hailstorm: "ओलावृष्टि",
    post_harvest_rain: "कटाई के बाद खेत में सूखने के लिए रखी फसल पर बेमौसम बारिश",
  },
  categories: {
    none: "कोई बारिश नहीं",
    "very light": "बहुत हल्की बारिश",
    light: "हल्की बारिश",
    moderate: "मध्यम बारिश",
    heavy: "भारी बारिश",
    "very heavy": "बहुत भारी बारिश",
    "extremely heavy": "अत्यंत भारी बारिश",
  },
  months: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
};

const MR: Words = {
  to: `प्रति: माझ्या भागातील पीक विमा कंपनी (किंवा कृषी रक्षक हेल्पलाइन ${HELPLINE})`,
  subjectWithin: "विषय: प्रधानमंत्री पीक विमा योजनेअंतर्गत स्थानिक आपत्तीमुळे झालेल्या पीक नुकसानीची सूचना (72 तासांच्या आत)",
  subjectLate: "विषय: प्रधानमंत्री पीक विमा योजनेअंतर्गत स्थानिक आपत्तीमुळे झालेल्या पीक नुकसानीची सूचना (72 तासांनंतर; विलंबाचे कारण खाली दिले आहे)",
  subjectMaybe: "विषय: प्रधानमंत्री पीक विमा योजनेअंतर्गत स्थानिक आपत्तीमुळे झालेल्या पीक नुकसानीची सूचना",
  delayIfLate: "नुकसानीला 72 तासांपेक्षा जास्त वेळ झाला असल्यास, विलंबाचे कारण",
  intro: (w) => `मी, ${BLANK} (नाव), ${w} येथील शेतकरी, माझ्या विमा संरक्षित पिकाच्या नुकसानीची सूचना देत आहे.`,
  crop: "पीक",
  place: "ठिकाण",
  dateOfLoss: "नुकसानीची तारीख",
  timeOfLoss: "नुकसानीची वेळ",
  cause: "कारण",
  policy: "अर्ज किंवा पॉलिसी क्रमांक",
  survey: "सर्वे / गट क्रमांक",
  area: "बाधित क्षेत्र (अंदाजे)",
  mobile: "मोबाईल क्रमांक",
  delayReason: "विलंबाचे कारण",
  evidenceHeader: "या ठिकाणचे हवामान रेकॉर्ड (Telegraph मार्फत खरेदी केलेले, प्रत्येकाची सार्वजनिक पावती सोबत):",
  noEvidence: "हवामान रेकॉर्ड: जोडलेले नाहीत. शेताचे फोटो जोडले आहेत.",
  rainLine: (d, mm, cat, s, c, p) => `- ${d}: ${mm} मिमी पाऊस (भारतीय हवामान विभागाच्या मापानुसार ${cat}). विक्रेता: ${s}. ${c}. ${p}.`,
  matches: (s, mm) => `${s} शी जुळते (${mm} मिमी)`,
  bothLight: (s, mm) => `${s}: ${mm} मिमी; दोन्ही हलका पाऊस किंवा त्याहून कमी`,
  disagrees: (s, mm) => `${s} नुसार या दिवशी ${mm} मिमी; दोन्ही हवामान मॉडेलचे आकडे वेगळे आहेत`,
  notChecked: "स्वतंत्रपणे तपासलेले नाही",
  seller: (n, s) => (s ? `${n} (स्रोत: ${s})` : n),
  payment: "ब्लॉकचेनवरील पेमेंट",
  checkAt: "येथे तपासा",
  request: "कृपया माझ्या शेताचे सर्वेक्षण करून नुकसानीचे मूल्यांकन करावे.",
  signature: `दिनांक: ${BLANK}    स्वाक्षरी: ${BLANK}`,
  sendBefore: (w) => `या वेळेपूर्वी पाठवा: ${w}. नुकसान झालेल्या पिकाचे फोटो सोबत जोडा.`,
  sendNow: (w) => `सुरक्षित मुदत ${w} रोजी संपली. ही सूचना आत्ताच पाठवा आणि विलंबाचे कारण भरा. नुकसान झालेल्या पिकाचे फोटो सोबत जोडा.`,
  sendMaybe: (w) => `नुकसानीच्या दिवसाच्या सुरुवातीपासून मोजलेले 72 तास ${w} रोजी पूर्ण झाले. नुकसान त्या दिवशी नंतर झाले असल्यास, तुम्ही अजूनही वेळेत असू शकता. ही सूचना आत्ताच पाठवा आणि नुकसानीची नेमकी वेळ लिहा. नुकसान झालेल्या पिकाचे फोटो सोबत जोडा.`,
  perils: {
    inundation: "पूर (शेतात पाणी साचणे)",
    cloudburst: "ढगफुटी",
    hailstorm: "गारपीट",
    post_harvest_rain: "काढणीनंतर शेतात वाळत ठेवलेल्या पिकावर अवकाळी पाऊस",
  },
  categories: {
    none: "पाऊस नाही",
    "very light": "अतिशय हलका पाऊस",
    light: "हलका पाऊस",
    moderate: "मध्यम पाऊस",
    heavy: "मुसळधार पाऊस",
    "very heavy": "अतिमुसळधार पाऊस",
    "extremely heavy": "अत्यंत मुसळधार पाऊस",
  },
  months: ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"],
};

const WORDS: Record<NoticeLang, Words> = { english: EN, hindi: HI, marathi: MR };

/**
 * Rain records that go in the notice: paid, cross-checked, and only when they help the farmer.
 * A record that disagrees with the reference goes in with both figures. For hail, weather records
 * can't show the hail itself, so a record goes in only if it shows at least light rain.
 */
export function noticeEvidence(file: EvidenceFile): EvidenceCheck[] {
  if (file.verdict.level === "contradicts") return [];
  return file.checks.filter(
    (c) =>
      (c.status === "agrees" || c.status === "same_source" || c.status === "disagrees") &&
      typeof c.rainMm === "number" &&
      (file.input.peril !== "hailstorm" || Math.max(c.rainMm, c.referenceRainMm ?? 0) >= 2.5),
  );
}

/** The crop in the reader's language, keeping what the farmer typed. */
export function localCrop(crop: string, lang: NoticeLang): string {
  if (lang === "english") return crop;
  const hit = CROPS.find((c) => c.match.test(crop));
  return hit ? `${hit[lang]} (${crop})` : crop;
}

function localDate(iso: string, w: Words): string {
  if (!w.months) return formatDate(iso);
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${w.months[(m ?? 1) - 1]} ${y}`;
}

/** A deadline as "29/09/2025, 00:00 IST": numeric dates read the same in Hindi and Marathi. */
function numericIst(at: Date): string {
  const t = new Date(at.getTime() + IST_OFFSET_MS);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(t.getUTCDate())}/${p(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}, ${p(t.getUTCHours())}:${p(t.getUTCMinutes())} IST`;
}

function draftIn(lang: NoticeLang, file: EvidenceFile, now: Date): string {
  const w = WORDS[lang];
  const { input } = file;
  const p = input.place;
  const where = placeLine(p);
  const coords = `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`;
  const deadline = reportingDeadline(input.lossDate, now);
  const when = lang === "english" ? deadline.label : numericIst(new Date(deadline.at.getTime() - 60_000));
  const evidence = noticeEvidence(file);

  const checked = (c: EvidenceCheck) => {
    if (c.status === "disagrees" && typeof c.referenceRainMm === "number" && c.referenceSource) {
      return w.disagrees(c.referenceSource, c.referenceRainMm);
    }
    if (c.status !== "agrees" || typeof c.referenceRainMm !== "number" || !c.referenceSource) return w.notChecked;
    return c.agreement === "both_light" ? w.bothLight(c.referenceSource, c.referenceRainMm) : w.matches(c.referenceSource, c.referenceRainMm);
  };
  const proof = (c: EvidenceCheck) =>
    [c.verifyUrl ? `${w.checkAt}: ${c.verifyUrl}` : null, c.paymentUrl ? `${w.payment}: ${c.paymentUrl}` : null].filter(Boolean).join(", ");

  const evidenceLines = evidence.length
    ? [
        w.evidenceHeader,
        ...evidence.map((c) => {
          const mm = c.rainMm as number;
          const category = lang === "english" ? rainPhrase(mm) : w.categories[rainCategory(mm)];
          return w.rainLine(localDate(String(c.params.date), w), mm, category, w.seller(c.sellerName, c.sellerSource), checked(c), proof(c));
        }),
      ]
    : [w.noEvidence];

  return [
    w.to,
    "",
    !deadline.passed ? w.subjectWithin : deadline.mayStillBeOnTime ? w.subjectMaybe : w.subjectLate,
    "",
    w.intro(where),
    "",
    `${w.crop}: ${localCrop(input.crop, lang)}`,
    `${w.place}: ${where} (${coords})`,
    `${w.dateOfLoss}: ${localDate(input.lossDate, w)}`,
    `${w.timeOfLoss}: ${BLANK}`,
    `${w.cause}: ${w.perils[input.peril]}`,
    `${w.policy}: ${BLANK}`,
    `${w.survey}: ${BLANK}`,
    `${w.area}: ${BLANK}`,
    `${w.mobile}: ${BLANK}`,
    ...(!deadline.passed ? [] : [`${deadline.mayStillBeOnTime ? w.delayIfLate : w.delayReason}: ${BLANK}`]),
    "",
    ...evidenceLines,
    "",
    w.request,
    "",
    w.signature,
    "",
    !deadline.passed ? w.sendBefore(when) : deadline.mayStillBeOnTime ? w.sendMaybe(when) : w.sendNow(when),
  ].join("\n");
}

/** Draft the loss notice in English, Hindi and Marathi. The farmer fills in the blanks and sends it; the agent never does. */
export function draftNotice(file: EvidenceFile, now: Date = new Date()): Notice {
  return {
    english: draftIn("english", file, now),
    hindi: draftIn("hindi", file, now),
    marathi: draftIn("marathi", file, now),
  };
}

/**
 * الموافقة — قرار البند ٢٣ (اعتمد الحل البديل المعتمد).
 *
 * القاعدة اللي الملف ده بيحققها:
 *   ١) مفيش أي تتبّع قبل موافقة صريحة — لا جلسة ولا بصمة ولا ضغطة.
 *   ٢) الموافقة نفسها بتتخزّن كدليل: القرار + وقته + إصدار السياسة.
 *   ٣) الرفض محترم زي الموافقة، ومفيش تتبّع بعده.
 *   ٤) الزائر يقدر يسحب موافقته في أي وقت من نفس البانر.
 *
 * التخزين: localStorage (أول-طرف، مفيش سيرفر). مفتاح واحد ثابت،
 * وشكل ثابت — عشان يفضل دليل مقروء لو حد فتح الكومبيوتر بتاعه.
 */

export const CONSENT_KEY = "hf_consent_v1";
export const CONSENT_SERVER_EVENT = "hf:consent-server";
let serverConsentActive = false;

/** Current-page cache of the server-verified receipt; resets on every page load. */
export function setServerConsentActive(active: boolean): void {
  serverConsentActive = active;
}

export function isServerConsentActive(): boolean {
  return serverConsentActive;
}

/** إصدار نص السياسة المعروض. أي تغيير في السياسة = إصدار جديد. */
export const POLICY_VERSION = "2026-12-pdpl";

export type ConsentRecord = {
  /** true لو وافق، false لو رفض */
  granted: boolean;
  /** ISO timestamp للحظة القرار */
  at: string;
  /** إصدار السياسة اللي كان معروض وقت القرار */
  policyVersion: string;
  /** نسخة قصيرة من نص البانر اللي شافه — دليل على اللي اتقال */
  bannerVersion: string;
};

/* b2: نص البانر اتغيّر (سؤال مباشر + أزرار بأسمائها + «كمّل من غير أي تتبّع»).
 * الإصدار بيتسجّل مع كل قرار جديد، فالقديم (b1) بيفضل دليل على اللي
 * الزائر شافه فعلًا وقت ما قرر. */
export const BANNER_VERSION = "b2";

function isValid(value: unknown): value is ConsentRecord {
  if (!value || typeof value !== "object") return false;
  const rec = value as Partial<ConsentRecord>;
  return (
    typeof rec.granted === "boolean" &&
    typeof rec.at === "string" &&
    rec.policyVersion === POLICY_VERSION &&
    !Number.isNaN(Date.parse(rec.at))
  );
}

/** بيرجّع الموافقة المسجّلة أو null لو مفيش قرار لسه. */
export function getConsent(): ConsentRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** بيسجّل القرار كدليل ويرجّعه. */
export function saveConsent(granted: boolean): ConsentRecord {
  const record: ConsentRecord = {
    granted,
    at: new Date().toISOString(),
    policyVersion: POLICY_VERSION,
    bannerVersion: BANNER_VERSION,
  };
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
  } catch {
    // التخزين مقفول (سفاري خاص): القرار بيسري على الصفحة دي بس.
  }
  return record;
}

/** سحب الموافقة — بيمسح السجل وكوكي معرّف الزائر. */
export function withdrawConsent(): void {
  setServerConsentActive(false);
  try {
    window.localStorage.removeItem(CONSENT_KEY);
  } catch {
    /* تجاهل */
  }
  try {
    // الكوكي ومعرّف الجلسة المحلي بيتشالوا عند سحب الموافقة.
    document.cookie = "hf_vid=; Max-Age=0; Path=/; SameSite=Lax";
    window.localStorage.removeItem("hf_sid");
  } catch {
    /* تجاهل */
  }
}

/** هل فيه قرار؟ (granted أو rejected) */
export function hasDecided(): boolean {
  return getConsent() !== null;
}

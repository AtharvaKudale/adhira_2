/** The number the site launched with. The live one is set under Business information. */
export const WHATSAPP_NUMBER = "919265904773";

export type Enquiry = {
  name: string;
  phone: string;
  project: string;
  date: string; // yyyy-mm-dd, or "" when the visitor has no date yet
};

export type EnquiryErrors = Partial<Record<keyof Enquiry, string>>;

/** Indian mobile number: 10 digits starting 6-9, with an optional +91 / 0 prefix. */
export function normalisePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

const MESSAGES = {
  name: "Please enter your full name.",
  phone: "Please enter a valid 10-digit mobile number.",
  date: "Please choose today or a later date.",
};
export function validateEnquiry(e: Enquiry, today: string, messages = MESSAGES): EnquiryErrors {
  const errors: EnquiryErrors = {};
  const name = e.name.trim();
  if (name.length < 2) errors.name = messages.name;
  else if (name.length > 80) errors.name = "Please keep the name under 80 characters.";
  if (!normalisePhone(e.phone)) errors.phone = messages.phone;
  if (e.date && e.date < today) errors.date = messages.date;
  return errors;
}

export function buildEnquiryMessage(
  e: Enquiry,
  opening = "Hello Adhira Realtors, I would like to book a site visit.",
): string {
  const lines = [
    opening,
    `Name: ${e.name.trim()}`,
    `Phone: +91 ${normalisePhone(e.phone) ?? e.phone.trim()}`,
    `Project: ${e.project || "Not decided yet"}`,
  ];
  if (e.date) lines.push(`Preferred date: ${e.date.split("-").reverse().join("-")}`);
  return lines.join("\n");
}

export function whatsAppUrl(message: string, digits = WHATSAPP_NUMBER): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

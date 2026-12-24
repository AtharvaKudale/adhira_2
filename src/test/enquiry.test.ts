import { describe, expect, it } from "vitest";
import {
  buildEnquiryMessage,
  normalisePhone,
  validateEnquiry,
  whatsAppUrl,
} from "@/lib/enquiry";

const base = { name: "Asha Kulkarni", phone: "98765 43210", project: "Vedpuram", date: "2027-01-10" };

describe("site visit enquiry", () => {
  it("accepts Indian mobile numbers with or without the country code", () => {
    expect(normalisePhone("+91 98765 43210")).toBe("9876543210");
    expect(normalisePhone("09876543210")).toBe("9876543210");
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("1234567890")).toBeNull();
  });

  it("requires a name and a valid phone, and rejects a past date", () => {
    expect(validateEnquiry(base, "2027-01-01")).toEqual({});
    const errors = validateEnquiry({ ...base, name: " ", phone: "123", date: "2026-12-31" }, "2027-01-01");
    expect(Object.keys(errors).sort()).toEqual(["date", "name", "phone"]);
    expect(validateEnquiry({ ...base, date: "" }, "2027-01-01")).toEqual({});
  });

  it("sends the details to the company WhatsApp number", () => {
    const url = whatsAppUrl(buildEnquiryMessage(base));
    expect(url.startsWith("https://wa.me/918956393483?text=")).toBe(true);
    const text = decodeURIComponent(url.split("text=")[1] ?? "");
    expect(text).toContain("Name: Asha Kulkarni");
    expect(text).toContain("Phone: +91 9876543210");
    expect(text).toContain("Project: Vedpuram");
    expect(text).toContain("Preferred date: 10-01-2027");
  });
});

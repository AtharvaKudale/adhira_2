import { useState, type FormEvent } from "react";
import { Clock, Mail, Phone } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { company, projects, siteCopy } from "@/lib/content";
import { buildEnquiryMessage, validateEnquiry, whatsAppUrl, type EnquiryErrors } from "@/lib/enquiry";
import { cn } from "@/lib/utils";
import { ctaStyles, Eyebrow, WhatsAppIcon } from "./ui";

const field =
  "mt-2 block h-12 w-full rounded-none border-0 border-b border-paper/35 bg-transparent px-0 text-base text-paper placeholder:text-paper/40 focus:border-crimson-soft focus:outline-hidden focus:ring-0 focus-visible:ring-0 shadow-none";
const label = "eyebrow block text-paper/65";
const UNDECIDED = "Not decided yet";

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Props = { project: string; onProjectChange: (p: string) => void };

export function Visit({ project, onProjectChange }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [errors, setErrors] = useState<EnquiryErrors>({});
  const [opened, setOpened] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const enquiry = { name, phone, project: project || UNDECIDED, date };
    const found = validateEnquiry(enquiry, todayIso());
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    window.open(whatsAppUrl(buildEnquiryMessage(enquiry)), "_blank", "noopener,noreferrer");
    setOpened(true);
  };

  return (
    <section id="visit" className="bg-navy-deep text-paper">
      <div className="mx-auto grid max-w-[1500px] gap-16 px-5 py-24 sm:px-8 lg:grid-cols-12 lg:px-12 lg:py-36">
        <div className="reveal lg:col-span-5">
          <Eyebrow className="text-crimson-soft">Book a site visit</Eyebrow>
          <h2 className="mt-6 text-5xl sm:text-7xl">
            {siteCopy.visitHeading} <em className="font-normal text-crimson-soft">{siteCopy.visitEmphasis}</em>
          </h2>
          <p className="mt-8 max-w-md text-paper/75">
            {siteCopy.visitIntro}
          </p>
          <ul className="mt-10 space-y-1 text-sm">
            <li>
              <a href={company.phoneHref} className="inline-flex min-h-11 items-center gap-3 hover:text-crimson-soft">
                <Phone className="size-4 text-crimson-soft" strokeWidth={1.5} /> {company.phoneDisplay}
              </a>
            </li>
            <li>
              <a href={`mailto:${company.email}`} className="inline-flex min-h-11 items-center gap-3 hover:text-crimson-soft">
                <Mail className="size-4 text-crimson-soft" strokeWidth={1.5} /> {company.email}
              </a>
            </li>
            <li className="inline-flex min-h-11 items-center gap-3 text-paper/80">
              <Clock className="size-4 text-crimson-soft" strokeWidth={1.5} /> {company.hours}
            </li>
          </ul>
        </div>

        <form onSubmit={submit} noValidate className="reveal grid gap-8 sm:grid-cols-2 lg:col-span-6 lg:col-start-7" aria-label="Book a site visit">
          <div className="sm:col-span-2">
            <label htmlFor="v-name" className={label}>Full name</label>
            <input id="v-name" name="name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name ? "v-name-e" : undefined} className={field} />
            {errors.name && <p id="v-name-e" role="alert" className="mt-2 text-sm text-crimson-soft">{errors.name}</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="v-phone" className={label}>Phone number</label>
            <input id="v-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={16} placeholder="98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "v-phone-e" : undefined} className={field} />
            {errors.phone && <p id="v-phone-e" role="alert" className="mt-2 text-sm text-crimson-soft">{errors.phone}</p>}
          </div>
          <div>
            <label htmlFor="v-project" className={label}>Project of interest</label>
            <Select value={project || UNDECIDED} onValueChange={(v) => onProjectChange(v === UNDECIDED ? "" : v)}>
              <SelectTrigger id="v-project" className={cn(field, "flex items-center justify-between text-left [&>svg]:opacity-80")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-none">
                <SelectItem value={UNDECIDED}>{UNDECIDED}</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.name}>
                    {p.name}, {p.place}
                  </SelectItem>
                ))}
                <SelectItem value="Commercial plots">Commercial plots</SelectItem>
                <SelectItem value="Industrial plots">Industrial plots</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="v-date" className={label}>Preferred visit date</label>
            <input id="v-date" name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={!!errors.date} aria-describedby={errors.date ? "v-date-e" : undefined} className={cn(field, "[color-scheme:dark]")} />
            {errors.date && <p id="v-date-e" role="alert" className="mt-2 text-sm text-crimson-soft">{errors.date}</p>}
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className={cn(ctaStyles.crimson, "w-full sm:w-auto")}>
              <WhatsAppIcon className="size-4" /> Book a Site Visit
            </button>
            <p className="mt-4 text-sm text-paper/60" aria-live="polite">
              {opened
                ? "WhatsApp has opened with your details filled in. Press send there to reach our team."
                : "This opens WhatsApp with your details filled in. Your request reaches us once you press send there."}
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}

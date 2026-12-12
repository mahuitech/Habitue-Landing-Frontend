export type RegistrationValues = {
  name: string;
  phone: string;
  birthdayDay: string;
  birthdayMonth: string;
  acceptedTerms: boolean;
  acceptedMarketing: boolean;
};
export type RegistrationErrors = Partial<Record<"name" | "phone" | "birthday" | "acceptedTerms", string>>;
export type RegistrationRequest = {
  name: string;
  contact: { type: "PHONE"; value: string };
  birthday: { day: number; month: number } | null;
  consents: { purpose: "CLUB_TERMS" | "MARKETING"; textVersion: string; accepted: boolean }[];
};

function normalizePhone(phone: string) {
  return phone.replace(/[\s().-]/g, "");
}

export function validateRegistration(values: RegistrationValues): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const name = values.name.trim();
  if (name.length < 2 || name.length > 80) errors.name = "Escribe tu nombre (entre 2 y 80 caracteres).";
  if (!/^\+[1-9][0-9]{7,14}$/.test(normalizePhone(values.phone))) {
    errors.phone = "Introduce un móvil con prefijo internacional, por ejemplo +34 612 345 678.";
  }
  const day = Number(values.birthdayDay);
  const month = Number(values.birthdayMonth);
  if (values.birthdayDay || values.birthdayMonth) {
    const maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(day) || day < 1 || day > maxDays[month - 1]) {
      errors.birthday = "Selecciona un día y un mes válidos, o deja ambos sin completar.";
    }
  }
  if (!values.acceptedTerms) errors.acceptedTerms = "Acepta las condiciones del club para continuar.";
  return errors;
}

export function registrationRequest(values: RegistrationValues, versions: { termsVersion: string; marketingVersion: string }): RegistrationRequest {
  if (Object.keys(validateRegistration(values)).length) throw new Error("Invalid registration");
  return {
    name: values.name.trim(),
    contact: { type: "PHONE", value: normalizePhone(values.phone) },
    birthday: values.birthdayDay ? { day: Number(values.birthdayDay), month: Number(values.birthdayMonth) } : null,
    consents: [
      { purpose: "CLUB_TERMS", textVersion: versions.termsVersion, accepted: values.acceptedTerms },
      { purpose: "MARKETING", textVersion: versions.marketingVersion, accepted: values.acceptedMarketing },
    ],
  };
}

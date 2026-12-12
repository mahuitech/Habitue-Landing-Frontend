"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/shared/form-field";
import { registrationRequest, validateRegistration, type RegistrationErrors, type RegistrationValues } from "../validation";
import type { CommerceContext } from "@/features/commerce/contracts";
import { CustomerApiError, registerFor, type RegistrationAttempt } from "@/features/customer/api";
import { loadPendingAttempt, savePendingAttempt } from "@/features/customer/pending-attempt";
import { currentInteraction } from "@/features/nfc/interaction";

const months = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export function RegistrationForm({ commerce, isPreview }: CommerceContext) {
  const id = useId();
  const router = useRouter();
  const storageKey = `habitue:pending:registration:${commerce.slug}`;
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [checkSession, setCheckSession] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<RegistrationAttempt | null | undefined>(isPreview ? null : undefined);
  const [refreshTerms, setRefreshTerms] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (isPreview) return;
    const timer = window.setTimeout(() => setUnconfirmed(loadPendingAttempt<RegistrationAttempt>(storageKey)), 0);
    return () => window.clearTimeout(timer);
  }, [isPreview, storageKey]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || checkSession || refreshTerms) return;
    if (unconfirmed) {
      await sendRegistration(unconfirmed);
      return;
    }
    setNotice(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const values: RegistrationValues = {
      name: String(data.get("name") ?? ""), phone: String(data.get("phone") ?? ""),
      birthdayDay: String(data.get("birthdayDay") ?? ""), birthdayMonth: String(data.get("birthdayMonth") ?? ""),
      acceptedTerms: data.has("acceptedTerms"), acceptedMarketing: data.has("acceptedMarketing"),
    };
    const nextErrors = validateRegistration(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (isPreview) {
      setNotice("Formulario de demostración completado.");
      return;
    }
    const request = registrationRequest(values, commerce.legal);
    const interaction = currentInteraction(commerce.slug);
    await sendRegistration({
      key: crypto.randomUUID(),
      body: { ...request, birthday: null, interactionId: interaction?.id },
    });
  }

  async function sendRegistration(attempt: RegistrationAttempt) {
    inFlight.current = true;
    setPending(true);
    setNotice(null);
    savePendingAttempt(storageKey, attempt);
    try {
      await registerFor(commerce.slug, attempt);
      savePendingAttempt(storageKey, null);
      router.replace(`/${commerce.slug}/tarjeta`);
      return;
    } catch (error) {
      const apiError = error instanceof CustomerApiError ? error : null;
      if (!apiError || apiError.status >= 500 || apiError.status === 429 ||
          apiError.code === "VERSION_CONFLICT" || apiError.code === "CSRF_INVALID") {
        setUnconfirmed(attempt);
        setNotice(apiError?.status === 429
          ? "Hay demasiados intentos. Espera unos minutos antes de comprobar el alta."
          : "Aún no hemos podido confirmar el alta. Comprueba el resultado para abrir tu tarjeta.");
      } else {
        savePendingAttempt(storageKey, null);
        setUnconfirmed(null);
        if (apiError.status === 409 && apiError.code === "CONTACT_VERIFICATION_REQUIRED") {
          setCheckSession(true);
          setNotice("Este móvil ya está registrado en el club. La recuperación por código aún no está disponible.");
        } else if (apiError.code === "CONSENT_VERSION_CHANGED") {
          setRefreshTerms(true);
          setNotice("Las condiciones del club cambiaron. Actualiza la página y vuelve a aceptarlas.");
        } else if (apiError.status === 410) {
          if (currentInteraction(commerce.slug)?.id === attempt.body.interactionId) {
            sessionStorage.removeItem(`habitue:nfc:${commerce.slug}`);
          }
          setNotice("La interacción NFC ha caducado. Acerca el móvil al NFC para volver a entrar.");
        } else {
          setNotice("No pudimos completar el alta. Revisa los datos del formulario.");
        }
      }
    }
    inFlight.current = false;
    setPending(false);
  }

  if (unconfirmed === undefined) return <p role="status">Cargando el formulario…</p>;
  const feedback = notice ?? (unconfirmed && !pending
    ? "Aún no hemos podido confirmar el alta. Comprueba el resultado para abrir tu tarjeta." : null);

  return <form className="registration-form" method="post" onSubmit={submit} noValidate aria-busy={pending}
    onChange={() => { if (!checkSession && !refreshTerms && !unconfirmed) setNotice(null); }}>
    <fieldset className="contents" disabled={pending || Boolean(unconfirmed)}>
      <FormField label="Nombre" error={errors.name}>
        {(props) => <Input {...props} name="name" autoComplete="given-name" placeholder="Cómo te llamamos"
          defaultValue={unconfirmed?.body.name} maxLength={80} required />}
      </FormField>
      <FormField label="Móvil" error={errors.phone}>
        {(props) => <Input {...props} name="phone" type="tel" autoComplete="tel" placeholder="+34 612 345 678"
          defaultValue={unconfirmed?.body.contact?.value} maxLength={40} required />}
      </FormField>
      {isPreview && <fieldset className="birthday-field">
        <legend>Cumpleaños <span>(opcional)</span></legend>
        <div className="birthday-selects">
          <Select name="birthdayDay" aria-label="Día de cumpleaños" autoComplete="bday-day" aria-invalid={errors.birthday ? true : undefined} aria-describedby={errors.birthday ? `${id}-birthday-error` : undefined} defaultValue="">
            <option value="">Día</option>{Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </Select>
          <Select name="birthdayMonth" aria-label="Mes de cumpleaños" autoComplete="bday-month" aria-invalid={errors.birthday ? true : undefined} aria-describedby={errors.birthday ? `${id}-birthday-error` : undefined} defaultValue="">
            <option value="">Mes</option>{months.map((month, i) => <option key={month} value={i + 1}>{month}</option>)}
          </Select>
        </div>
        {errors.birthday && <p id={`${id}-birthday-error`} className="field-error">{errors.birthday}</p>}
      </fieldset>}
      <div className="consent-group">
        <label className="consent-label">
          <Checkbox name="acceptedTerms" defaultChecked={unconfirmed?.body.consents?.some(consent => consent.purpose === "CLUB_TERMS" && consent.accepted)}
            required aria-invalid={errors.acceptedTerms ? true : undefined} aria-describedby={errors.acceptedTerms ? `${id}-terms-error` : undefined} />
          <span>Acepto las <Link href={commerce.legal.termsUrl}>condiciones del club</Link> y he leído la <Link href={commerce.legal.privacyUrl}>política de privacidad</Link>.</span>
        </label>
        {errors.acceptedTerms && <p id={`${id}-terms-error`} className="field-error">{errors.acceptedTerms}</p>}
        <label className="consent-label">
          <Checkbox name="acceptedMarketing" defaultChecked={unconfirmed?.body.consents?.some(consent => consent.purpose === "MARKETING" && consent.accepted)} />
          <span>Quiero recibir ventajas y novedades de {commerce.name}. <span className="text-muted-foreground">(Opcional)</span></span>
        </label>
      </div>
    </fieldset>
    <Button type="submit" className="w-full" disabled={pending || checkSession || refreshTerms}>
      {unconfirmed ? (pending ? "Comprobando el alta…" : "Comprobar alta") : (pending ? "Creando tu tarjeta…" : "Crear mi tarjeta")}
    </Button>
    {feedback && <div className="form-notice" role={isPreview ? "status" : "alert"}>{feedback}</div>}
    {checkSession && <Button asChild variant="ghost"><Link href={`/${commerce.slug}/acceso`}>Consultar mi acceso</Link></Button>}
    {refreshTerms && <Button type="button" variant="ghost" onClick={() => window.location.reload()}>Actualizar condiciones</Button>}
  </form>;
}

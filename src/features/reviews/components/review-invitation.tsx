"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/shared/icon";
import { Button } from "@/components/ui/button";
import { customerApi, CustomerApiError, operationKey } from "@/features/customer/api";
import { currentInteraction, type NfcInteraction } from "@/features/nfc/interaction";

const googleReviewHosts = new Set(["search.google.com", "www.google.com", "maps.google.com",
  "www.google.es", "g.page", "maps.app.goo.gl"]);

export function ReviewInvitation({ interaction, primary }: { interaction: NfcInteraction; primary: boolean }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function openReview() {
    if (inFlight.current) return;
    const active = currentInteraction(interaction.businessSlug);
    if (active?.reviewEligible !== true || active.id !== interaction.id) {
      setMessage("Acerca el móvil al NFC para abrir las reseñas de este local.");
      return;
    }
    inFlight.current = true;
    setPending(true);
    setMessage(null);
    try {
      const { url } = await customerApi<{ url: string }>("/api/public/review-outbounds", {
        body: { interactionId: active.id }, key: operationKey(`review:${active.id}`),
      });
      const destination = new URL(url);
      if (destination.protocol !== "https:" || !googleReviewHosts.has(destination.host) ||
          destination.username || destination.password) throw new Error("Invalid Google review URL");
      window.location.assign(destination.href);
    } catch (error) {
      setMessage(error instanceof CustomerApiError && [404, 410].includes(error.status)
        ? "Esta interacción ya no permite abrir las reseñas. Vuelve a acercar el móvil al NFC."
        : "No pudimos abrir Google. Vuelve a intentarlo.");
      inFlight.current = false;
      setPending(false);
    }
  }

  return <ReviewInvitationContent locationName={interaction.location.name} primary={primary}
    onReview={openReview} pending={pending} message={message} />;
}

export function ReviewInvitationContent({ locationName, primary, onReview, pending = false, message = null }: {
  locationName: string;
  primary: boolean;
  onReview?: () => void;
  pending?: boolean;
  message?: string | null;
}) {
  const disabled = pending || !onReview;
  return <section className={primary ? "review-invitation-primary" : "review-invitation"} aria-label="Comparte tu experiencia">
    <p>¿Qué tal tu visita a {locationName}?</p>
    {primary ? <Button className={onReview ? "w-full" : "w-full disabled:opacity-100"}
      onClick={onReview} disabled={disabled}>Dejar una reseña en Google</Button>
      : <button type="button" className="review-stars" aria-label="Compartir mi experiencia en Google" onClick={onReview} disabled={disabled}>
      {Array.from({ length: 5 }, (_, i) => <Icon key={i} name="star" width={27} height={27} />)}
    </button>}
    {pending && <p role="status" className="review-message">Abriendo Google…</p>}
    {message && <p role="alert" className="review-message">{message}</p>}
  </section>;
}

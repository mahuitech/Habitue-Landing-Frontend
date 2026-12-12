"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { currentInteraction } from "@/features/nfc/interaction";
import { ReviewInvitation, ReviewInvitationContent } from "@/features/reviews/components/review-invitation";
import type { Commerce } from "../contracts";
import type { PreviewScenario } from "../preview/protocol";

export function LandingActions({ slug, name, priority, isPreview, previewScenario, children }: {
  slug: string;
  name: string;
  priority: Commerce["priority"];
  isPreview: boolean;
  previewScenario?: PreviewScenario;
  children: ReactNode;
}) {
  const [interaction, setInteraction] = useState<ReturnType<typeof currentInteraction>>(null);
  const simulating = previewScenario !== undefined;

  useEffect(() => {
    if (isPreview || simulating) return;
    function refresh() {
      window.clearTimeout(timer);
      const active = currentInteraction(slug);
      setInteraction(active);
      if (active) timer = window.setTimeout(refresh, Math.max(0, active.validUntil - Date.now()));
    }
    let timer = window.setTimeout(refresh, 0);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [isPreview, simulating, slug]);

  const active = !isPreview && !simulating && interaction?.businessSlug === slug && interaction.reviewEligible === true
    ? interaction : null;
  const simulatedReview = previewScenario === "NFC_REVIEW";
  const reviewFirst = (active !== null || simulatedReview) && priority === "LEAVE_REVIEW";
  const review = simulatedReview
    ? <ReviewInvitationContent locationName={name} primary={reviewFirst} />
    : active && <ReviewInvitation key={active.id} interaction={active} primary={reviewFirst} />;
  const joinLabel = "Unirme al club";
  const membershipLabel = "Ver mi tarjeta";

  return <>
    {reviewFirst && review}
    {children}
    <div className="landing-actions">
      <Button asChild={!simulating} disabled={simulating || undefined}
        variant={reviewFirst ? "outline" : "default"} className="w-full disabled:opacity-100">
        {simulating ? joinLabel : <Link href={`/${slug}/registro`}>{joinLabel}</Link>}
      </Button>
      <Button asChild={!simulating} disabled={simulating || undefined}
        variant="ghost" size="link" className="disabled:opacity-100">
        {simulating ? membershipLabel : <Link href={`/${slug}/acceso`}>{membershipLabel}</Link>}
      </Button>
    </div>
    {!reviewFirst && review}
  </>;
}

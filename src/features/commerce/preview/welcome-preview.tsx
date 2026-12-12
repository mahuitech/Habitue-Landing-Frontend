"use client";

import { useEffect, useState } from "react";
import { MerchantShell } from "@/components/shared/merchant-shell";
import { LandingScreen } from "../components/landing-screen";
import type { CommerceContext } from "../contracts";
import { PREVIEW_READY, PREVIEW_VERSION, readPreviewUpdate, type PreviewScenario, type PreviewSnapshot } from "./protocol";

type PreviewState = CommerceContext & { previewScenario: PreviewScenario };

export function WelcomePreview({ panelOrigin }: { panelOrigin: string }) {
  const [preview, setPreview] = useState<PreviewState | null>(null);

  useEffect(() => {
    const parent = window.parent;
    if (parent === window) return;

    let activeUrls: string[] = [];

    function receive(event: MessageEvent<unknown>) {
      if (event.origin !== panelOrigin || event.source !== parent) return;

      const payload = readPreviewUpdate(event.data);
      if (!payload) return;

      const urls: string[] = [];
      function imageUrl(image: PreviewSnapshot["logo"]) {
        if (!(image instanceof Blob)) return image;
        const url = URL.createObjectURL(image);
        urls.push(url);
        return url;
      }

      setPreview({
        isPreview: true,
        previewScenario: payload.scenario,
        commerce: {
          slug: "preview",
          name: payload.name,
          welcomeTitle: payload.welcomeTitle,
          description: payload.description,
          logoUrl: imageUrl(payload.logo),
          heroImageUrl: imageUrl(payload.heroImage),
          primaryColor: payload.primaryColor,
          priority: payload.priority,
          program: payload.program ?? null,
          legal: { privacyUrl: "", termsUrl: "", termsVersion: "", marketingVersion: "" },
        },
      });

      activeUrls.forEach(url => URL.revokeObjectURL(url));
      activeUrls = urls;
    }

    window.addEventListener("message", receive);
    parent.postMessage({ type: PREVIEW_READY, version: PREVIEW_VERSION }, panelOrigin);
    return () => {
      window.removeEventListener("message", receive);
      activeUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [panelOrigin]);

  if (!preview) {
    return <main className="message-screen mx-auto max-w-md min-h-dvh">
      <p role="status">Abre la vista previa desde el panel de Habitue.</p>
    </main>;
  }

  return <MerchantShell context={preview}><LandingScreen {...preview} /></MerchantShell>;
}

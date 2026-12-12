"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { assetPath } from "@/lib/paths";
import { completeOperation, customerApi, CustomerApiError, operationKey } from "@/features/customer/api";
import { saveInteraction, type NfcInteraction } from "./interaction";

async function registerTap(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const operation = `nfc:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
  const interaction = await customerApi<NfcInteraction>("/api/public/nfc-interactions", {
    body: { token }, key: operationKey(operation),
  });
  saveInteraction(interaction);
  completeOperation(operation);
  return interaction;
}

export function NfcEntry({ token }: { token: string }) {
  const router = useRouter();
  const submission = useRef<Promise<NfcInteraction> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<{ message: string; retry: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    window.history.replaceState(null, "", assetPath("/nfc"));
    const request = submission.current ??= registerTap(token);
    request.then(interaction => {
      if (active) router.replace(`/${interaction.businessSlug}`);
    }).catch(failure => {
      if (!active) return;
      const status = failure instanceof CustomerApiError ? failure.status : 0;
      const invalid = [400, 404, 410].includes(status);
      setError({
        message: invalid ? "Este enlace ya no está disponible. Acerca el móvil al NFC otra vez."
          : "No pudimos abrir el club. Vuelve a intentarlo en unos instantes.",
        retry: !invalid,
      });
    });
    return () => { active = false; };
  }, [attempt, router, token]);

  return <main className="message-screen mx-auto max-w-md min-h-dvh">
    <h1>Abriendo tu club</h1>
    <p role={error ? "alert" : "status"}>{error?.message ?? "Estamos comprobando el NFC del comercio."}</p>
    {error?.retry && <Button onClick={() => {
      submission.current = null;
      setError(null);
      setAttempt(attempt + 1);
    }}>Volver a intentar</Button>}
  </main>;
}

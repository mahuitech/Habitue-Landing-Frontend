"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MerchantLogo } from "@/components/shared/merchant-logo";
import type { Commerce } from "@/features/commerce/contracts";
import { anonymousSession, sessionFor } from "./api";

export function AccessScreen({ commerce, isPreview }: { commerce: Commerce; isPreview: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "anonymous" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (isPreview) return;
    const request = new AbortController();
    sessionFor(commerce.slug, request.signal).then(session => {
      if (request.signal.aborted) return;
      if (session.authenticated && session.businessSlug === commerce.slug) router.replace(`/${commerce.slug}/tarjeta`);
      else setState("anonymous");
    }).catch(error => {
      if (!request.signal.aborted) setState(anonymousSession(error) ? "anonymous" : "error");
    });
    return () => request.abort();
  }, [attempt, commerce.slug, isPreview, router]);

  return <main className="message-screen">
    <MerchantLogo commerce={commerce} />
    <h1>Accede a tu tarjeta</h1>
    {isPreview ? <p>Vista previa del acceso al club.</p> : <>
      {state === "loading" && <p role="status">Buscando una sesión activa en este dispositivo…</p>}
      {state === "anonymous" && <p role="status">No encontramos una sesión activa en este dispositivo. La recuperación por código aún no está disponible.</p>}
      {state === "error" && <>
        <p role="alert">No pudimos consultar tu sesión.</p>
        <Button onClick={() => { setState("loading"); setAttempt(attempt + 1); }}>Volver a intentar</Button>
      </>}
    </>}
    <Button asChild variant="ghost"><Link href={`/${commerce.slug}`}>Volver al inicio</Link></Button>
  </main>;
}

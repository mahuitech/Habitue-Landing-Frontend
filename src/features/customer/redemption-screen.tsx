"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { anonymousSession, customerApi, sessionFor } from "./api";

type Receipt = {
  status: "REDEEMED";
  businessSlug: string;
  rewardTitle: string;
  displayCode: string;
  displayUntil: string;
  serverTime: string;
};

export function RedemptionScreen({ slug, redemptionId }: { slug: string; redemptionId: string }) {
  const router = useRouter();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;

    async function load() {
      const session = await sessionFor(slug, signal);
      if (!session.authenticated || session.businessSlug !== slug) {
        if (!signal.aborted) router.replace(`/${slug}/acceso`);
        return;
      }
      const data = await customerApi<Receipt>(`/api/customer/redemptions/${encodeURIComponent(redemptionId)}`, {
        businessSlug: slug, signal,
      });
      if (signal.aborted) return;
      const remaining = Date.parse(data.displayUntil) - Date.parse(data.serverTime);
      if (data.status !== "REDEEMED" || data.businessSlug !== slug || !Number.isFinite(remaining) ||
          typeof data.rewardTitle !== "string" || typeof data.displayCode !== "string") {
        throw new Error("Invalid redemption receipt");
      }
      setExpiresAt(performance.now() + remaining);
      setSeconds(Math.max(0, Math.ceil(remaining / 1000)));
      setReceipt(data);
    }

    load().catch(failure => {
      if (signal.aborted) return;
      if (anonymousSession(failure)) router.replace(`/${slug}/tarjeta`);
      else setError(true);
    });
    return () => request.abort();
  }, [attempt, redemptionId, router, slug]);

  useEffect(() => {
    if (!receipt) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((expiresAt - performance.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [expiresAt, receipt]);

  return <main className="message-screen">
    <h1>{receipt ? "Canje registrado" : "Justificante del canje"}</h1>
    {error && <>
      <p role="alert">No pudimos cargar el justificante.</p>
      <Button onClick={() => { setError(false); setAttempt(attempt + 1); }}>Volver a intentar</Button>
    </>}
    {!receipt && !error && <p role="status">Cargando tu justificante…</p>}
    {receipt && <>
      <h2>{receipt.rewardTitle}</h2>
      {seconds > 0 ? <>
        <p>Muestra este código al personal del local.</p>
        <strong className="text-3xl tracking-widest">{receipt.displayCode}</strong>
        <p aria-label="Tiempo restante">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</p>
      </> : <p role="status">El código de canje ha caducado. Tu recompensa ya se ha canjeado</p>}
    </>}
    <Button asChild><Link href={`/${slug}/tarjeta`}>Volver a mi tarjeta</Link></Button>
  </main>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MerchantLogo } from "@/components/shared/merchant-logo";
import type { Commerce } from "@/features/commerce/contracts";
import { currentInteraction } from "@/features/nfc/interaction";
import { anonymousSession, customerApi, CustomerApiError, logoutFor, sessionFor } from "./api";
import { loadPendingAttempt, savePendingAttempt } from "./pending-attempt";

type Reward = { id: string; version: string | number; title: string; description: string; canRedeem: boolean };
type RedemptionAttempt = {
  rewardId: string;
  body: { expectedVersion: Reward["version"]; interactionId: string };
  key: string;
};
type Membership = {
  id: string;
  businessSlug: string;
  name: string;
  totalVisits: number;
  progress: { visitsInCycle: number; targetVisits: number; nextRewardTitle: string } | null;
  availableRewards: Reward[];
};

const redemptionStorageKey = (slug: string, membershipId: string) => `habitue:pending:redemption:${slug}:${membershipId}`;

export function MemberScreen({ commerce }: { commerce: Commerce }) {
  const router = useRouter();
  const { slug } = commerce;
  const [membership, setMembership] = useState<Membership | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [canRedeemHere, setCanRedeemHere] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<RedemptionAttempt | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;

    async function load() {
      const session = await sessionFor(slug, signal).catch(error => {
        if (anonymousSession(error)) return null;
        throw error;
      });
      if (!session?.authenticated || session.businessSlug !== slug) {
        if (!signal.aborted) router.replace(`/${slug}/acceso`);
        return;
      }
      const data = await customerApi<Membership>("/api/customer/membership", { businessSlug: slug, signal });
      if (signal.aborted) return;
      if (data.businessSlug !== slug || typeof data.id !== "string" || !data.id ||
          !Array.isArray(data.availableRewards) || typeof data.name !== "string" ||
          typeof data.totalVisits !== "number") throw new Error("Invalid membership");
      setMembership(data);
      setUnconfirmed(loadPendingAttempt<RedemptionAttempt>(redemptionStorageKey(slug, data.id)));
      setCanRedeemHere(Boolean(currentInteraction(slug)));
    }

    load().catch(() => {
      if (!signal.aborted) setLoadError(true);
    });
    return () => request.abort();
  }, [attempt, router, slug]);

  function confirmRedemption(reward: Reward) {
    if (inFlight.current || unconfirmed) return;
    const interaction = currentInteraction(slug);
    if (!interaction) {
      setConfirmation(null);
      setCanRedeemHere(false);
      setMessage("Acerca el móvil al NFC del local para canjear tu recompensa.");
      return;
    }
    void mutate({
      rewardId: reward.id,
      body: { expectedVersion: reward.version, interactionId: interaction.id },
      key: crypto.randomUUID(),
    });
  }

  async function mutate(redemption?: RedemptionAttempt) {
    if (inFlight.current || !membership) return;
    const storageKey = redemptionStorageKey(slug, membership.id);
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    try {
      if (redemption) {
        savePendingAttempt(storageKey, redemption);
        const receipt = await customerApi<{ id: string; status: string; businessSlug: string }>(
          `/api/customer/rewards/${encodeURIComponent(redemption.rewardId)}/redemptions`, {
            businessSlug: slug,
            body: redemption.body,
            key: redemption.key,
          },
        );
        if (receipt?.status !== "REDEEMED" || receipt.businessSlug !== slug || typeof receipt.id !== "string" || !receipt.id) {
          throw new Error("Invalid redemption response");
        }
        savePendingAttempt(storageKey, null);
        router.replace(`/${slug}/canje/${encodeURIComponent(receipt.id)}`);
      } else {
        await logoutFor(slug);
        savePendingAttempt(storageKey, null);
        sessionStorage.removeItem(`habitue:nfc:${slug}`);
        router.replace(`/${slug}`);
      }
    } catch (error) {
      if (error instanceof CustomerApiError && error.status === 401) {
        router.replace(`/${slug}/acceso`);
        return;
      }
      inFlight.current = false;
      setBusy(false);
      if (!redemption) {
        setMessage("No pudimos cerrar tu sesión. Vuelve a intentarlo.");
        return;
      }
      if (!(error instanceof CustomerApiError) || error.status >= 500 || error.status === 429 ||
          error.code === "VERSION_CONFLICT" || error.code === "CSRF_INVALID") {
        setConfirmation(null);
        setUnconfirmed(redemption);
        if (error instanceof CustomerApiError && error.status === 429) {
          setMessage("Espera unos instantes antes de volver a intentarlo.");
        }
        return;
      }
      savePendingAttempt(storageKey, null);
      setUnconfirmed(null);
      if ([409, 410].includes(error.status)) {
        setConfirmation(null);
        if (error.status === 410) {
          if (currentInteraction(slug)?.id === redemption.body.interactionId) {
            sessionStorage.removeItem(`habitue:nfc:${slug}`);
          }
          setMessage("La lectura del NFC ha caducado. Acerca el móvil al NFC para volver a canjear.");
        } else {
          setMessage("La recompensa o las condiciones del canje cambiaron. Revisa el estado de tu tarjeta.");
        }
        setMembership(null);
        setAttempt(previous => previous + 1);
        return;
      }
      setMessage("No hemos podido completar el canje. Revisa tu tarjeta e inténtalo de nuevo.");
    }
  }

  return <main className="message-screen">
    <MerchantLogo commerce={commerce} />
    <h1>Tu tarjeta del club</h1>
    {!membership && <p role={loadError ? "alert" : "status"}>{loadError ? "No pudimos cargar tu tarjeta."
      : "Cargando tus visitas y recompensas…"}</p>}
    {loadError && <Button onClick={() => { setLoadError(false); setAttempt(attempt + 1); }}>Volver a intentar</Button>}
    {membership && <>
      <p>{membership.name} · {membership.totalVisits} visitas</p>
      {membership.progress && <section aria-label="Progreso de sellos">
        <p>{membership.progress.visitsInCycle} de {membership.progress.targetVisits} sellos</p>
        <progress max={membership.progress.targetVisits} value={membership.progress.visitsInCycle}
          aria-label="Sellos de tu ciclo actual" />
        <p>{membership.progress.nextRewardTitle}</p>
      </section>}
      {membership.availableRewards.length > 0 && <section className="member-rewards">
        <h2>Recompensas disponibles</h2>
        {membership.availableRewards.map(reward => <article key={reward.id}>
          <h3>{reward.title}</h3>
          <p>{reward.description}</p>
          {reward.canRedeem && canRedeemHere && !unconfirmed && (confirmation === reward.id ? <>
            <p>Confirma el canje para mostrar el justificante en el local.</p>
            <Button disabled={busy} onClick={() => confirmRedemption(reward)}>{busy ? "Canjeando…" : "Confirmar canje"}</Button>
            <Button disabled={busy} variant="ghost" onClick={() => setConfirmation(null)}>Cancelar</Button>
          </> : <Button disabled={busy} onClick={() => setConfirmation(reward.id)}>Canjear</Button>)}
        </article>)}
        {!canRedeemHere && <p>Acerca el móvil al NFC del local para canjear una recompensa.</p>}
      </section>}
      <Button disabled={busy} variant="ghost" onClick={() => mutate()}>Cerrar sesión</Button>
    </>}
    {unconfirmed && <>
      <p role="alert">Aún no hemos podido confirmar el canje</p>
      <Button disabled={busy} onClick={() => mutate(unconfirmed)}>Comprobar canje</Button>
    </>}
    {message && <p role="alert">{message}</p>}
    <Button asChild variant="ghost"><Link href={`/${slug}`}>Volver al club</Link></Button>
  </main>;
}

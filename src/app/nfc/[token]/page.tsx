import { notFound } from "next/navigation";
import { NfcEntry } from "@/features/nfc/nfc-entry";

export default async function NfcPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!process.env.HABITUE_API_BASE_URL || !token || token.length > 2048) notFound();
  return <NfcEntry key={token} token={token} />;
}

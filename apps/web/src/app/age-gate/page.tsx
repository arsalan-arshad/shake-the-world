import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { userAgeGateOk } from "@/lib/age-gate";
import { AgeGateClient } from "./AgeGateClient";

export const dynamic = "force-dynamic";

export default async function AgeGatePage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  const params = await searchParams;
  const callbackUrl = params.callbackUrl || "/vote";

  if (!session?.user?.id) {
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/age-gate?callbackUrl=${encodeURIComponent(callbackUrl)}`)}`);
  }

  if (await userAgeGateOk(session.user.id)) {
    redirect(callbackUrl);
  }

  return <AgeGateClient callbackUrl={callbackUrl} />;
}

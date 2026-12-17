import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { users } from "@stw/db";
import { profileComplete } from "@stw/shared";
import { auth } from "@/auth";
import { userAgeGateOk } from "@/lib/age-gate";
import { getDb } from "@/lib/db";
import { ProfileClient } from "../profile/ProfileClient";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  const params = await searchParams;
  const callbackUrl = params.callbackUrl ?? "/vote";

  if (!session?.user?.id) {
    redirect(
      `/sign-in?callbackUrl=${encodeURIComponent(
        `/onboarding?callbackUrl=${encodeURIComponent(callbackUrl)}`,
      )}`,
    );
  }

  if (!(await userAgeGateOk(session.user.id))) {
    redirect(
      `/age-gate?callbackUrl=${encodeURIComponent(
        `/onboarding?callbackUrl=${encodeURIComponent(callbackUrl)}`,
      )}`,
    );
  }

  const db = getDb();
  const [row] = await db
    .select({ handle: users.handle, cityId: users.cityId })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (row && profileComplete(row)) {
    redirect(callbackUrl);
  }

  return <ProfileClient mode="onboarding" callbackUrl={callbackUrl} />;
}

import { eq } from "drizzle-orm";
import { users } from "@stw/db";
import { profileComplete } from "@stw/shared";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { userAgeGateOk } from "@/lib/age-gate";
import { getDb } from "@/lib/db";
import { VoteClient } from "./VoteClient";

export const dynamic = "force-dynamic";

export default async function VotePage() {
  const session = await auth();
  if (session?.user?.id) {
    if (!(await userAgeGateOk(session.user.id))) {
      redirect("/age-gate?callbackUrl=/vote");
    }
    const db = getDb();
    const [row] = await db
      .select({ handle: users.handle, cityId: users.cityId })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
    if (row && !profileComplete(row)) {
      redirect("/onboarding?callbackUrl=/vote");
    }
  }
  return <VoteClient signedIn={Boolean(session?.user)} />;
}

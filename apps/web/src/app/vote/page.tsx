import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { userAgeGateOk } from "@/lib/age-gate";
import { VoteClient } from "./VoteClient";

export const dynamic = "force-dynamic";

export default async function VotePage() {
  const session = await auth();
  if (session?.user?.id && !(await userAgeGateOk(session.user.id))) {
    redirect("/age-gate?callbackUrl=/vote");
  }
  return <VoteClient signedIn={Boolean(session?.user)} />;
}

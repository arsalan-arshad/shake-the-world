import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { userAgeGateOk } from "@/lib/age-gate";
import { AftershocksClient } from "./AftershocksClient";

export const dynamic = "force-dynamic";

export default async function AftershocksPage() {
  const session = await auth();
  if (session?.user?.id && !(await userAgeGateOk(session.user.id))) {
    redirect("/age-gate?callbackUrl=/aftershocks");
  }
  return <AftershocksClient signedIn={Boolean(session?.user)} />;
}

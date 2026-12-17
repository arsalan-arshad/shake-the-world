import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { userAgeGateOk } from "@/lib/age-gate";
import { ProfileClient } from "./ProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/sign-in?callbackUrl=/profile");
  }
  if (!(await userAgeGateOk(session.user.id))) {
    redirect("/age-gate?callbackUrl=/profile");
  }
  return <ProfileClient mode="profile" />;
}

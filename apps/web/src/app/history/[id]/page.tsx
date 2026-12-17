import { isUuid } from "@stw/shared";
import { notFound } from "next/navigation";
import { HistoryDetailClient } from "./HistoryDetailClient";

export const dynamic = "force-dynamic";

export default async function HistoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  return <HistoryDetailClient roundId={id} />;
}

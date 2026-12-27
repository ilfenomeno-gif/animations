import { notFound } from "next/navigation";
import { getPowerById } from "@/lib/catalog";
import { CameraArena } from "@/components/CameraArena";

export default async function PotereDetailPage({
  params,
}: {
  params: Promise<{ potere: string }>;
}) {
  const { potere } = await params;
  const power = getPowerById(potere);

  if (!power) {
    notFound();
  }

  return <CameraArena power={power} mode="potere" />;
}

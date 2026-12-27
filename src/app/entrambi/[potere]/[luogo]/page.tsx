import { notFound } from "next/navigation";
import { getPlaceById, getPowerById } from "@/lib/catalog";
import { CameraArena } from "@/components/CameraArena";

export default async function EntrambiFusionPage({
  params,
}: {
  params: Promise<{ potere: string; luogo: string }>;
}) {
  const { potere, luogo } = await params;
  const power = getPowerById(potere);
  const place = getPlaceById(luogo);

  if (!power || !place) {
    notFound();
  }

  return <CameraArena power={power} place={place} mode="entrambi" />;
}

import { notFound } from "next/navigation";
import { getPlaceById } from "@/lib/catalog";
import { CameraArena } from "@/components/CameraArena";

export default async function AmbienteDetailPage({
  params,
}: {
  params: Promise<{ luogo: string }>;
}) {
  const { luogo } = await params;
  const place = getPlaceById(luogo);

  if (!place) {
    notFound();
  }

  return <CameraArena place={place} mode="ambiente" />;
}

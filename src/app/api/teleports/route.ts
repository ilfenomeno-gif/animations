import { NextResponse } from "next/server";
import { isValidPlace, PLACES } from "@/lib/catalog";

// Lightweight server-side store for teleport counts (persisted per serverless instance;
// the client also mirrors counts in localStorage for instant persistence across reloads).
const teleportCounts: Record<string, number> = Object.fromEntries(
  PLACES.map((p) => [p.id, 0])
);

export async function GET() {
  return NextResponse.json({
    counts: teleportCounts,
    total: Object.values(teleportCounts).reduce((a, b) => a + b, 0),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { place?: string; mode?: string };
    const place = body.place?.toLowerCase();

    if (!place || !isValidPlace(place)) {
      return NextResponse.json(
        { error: "Luogo non valido" },
        { status: 400 }
      );
    }

    teleportCounts[place] = (teleportCounts[place] ?? 0) + 1;

    return NextResponse.json({
      ok: true,
      place,
      count: teleportCounts[place],
      counts: teleportCounts,
    });
  } catch {
    return NextResponse.json(
      { error: "Richiesta non valida" },
      { status: 400 }
    );
  }
}

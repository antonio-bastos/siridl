import { NextRequest, NextResponse } from "next/server";
import {
  listPatrolRoutes,
  upsertPatrolRoute,
  type PatrolRoutePoint,
} from "@/lib/supabase-server";
import { getDummyPatrolRoutes } from "@/models/patrol-routes-mock";

export const dynamic = "force-dynamic";

export async function GET() {
  const dummyRoutes = getDummyPatrolRoutes();
  try {
    const dbRoutes = await listPatrolRoutes(50);
    const seen = new Set(dbRoutes.map((r) => r.route_code));
    const merged = [
      ...dbRoutes,
      ...dummyRoutes.filter((d) => !seen.has(d.route_code)),
    ];
    return NextResponse.json({
      routes: merged,
      source: dbRoutes.length > 0 ? "supabase+demo" : "demo_mock",
    });
  } catch (error) {
    console.error("Failed to load patrol routes from Supabase, using demo dummy roads:", error);
    return NextResponse.json({
      routes: dummyRoutes,
      source: "demo_mock",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      route_code?: string;
      device_id?: string;
      iniciada_em?: string;
      terminada_em?: string | null;
      status?: "active" | "completed";
      anomaly_codes?: string[];
      points?: PatrolRoutePoint[];
    };

    if (!body?.route_code) {
      return NextResponse.json(
        { error: "route_code é obrigatório." },
        { status: 400 },
      );
    }

    const saved = await upsertPatrolRoute({
      route_code: body.route_code,
      device_id: body.device_id,
      iniciada_em: body.iniciada_em,
      terminada_em: body.terminada_em,
      status: body.status,
      anomaly_codes: body.anomaly_codes,
      points: body.points,
    });

    return NextResponse.json({ route: saved, source: "supabase" }, { status: 201 });
  } catch (error) {
    console.error("Failed to save patrol route:", error);
    return NextResponse.json(
      { error: "Falha ao guardar percurso de captura." },
      { status: 500 },
    );
  }
}

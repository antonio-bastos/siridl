import { NextRequest, NextResponse } from "next/server";
import {
  listPatrolRoutes,
  upsertPatrolRoute,
  type PatrolRoutePoint,
} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const routes = await listPatrolRoutes(50);
    return NextResponse.json({ routes, source: "supabase" });
  } catch (error) {
    console.error("Failed to load patrol routes from Supabase:", error);
    return NextResponse.json(
      {
        routes: [],
        error: "Erro ao consultar percursos no Supabase.",
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      route_code?: string;
      device_id?: string;
      started_at?: string;
      ended_at?: string | null;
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
      started_at: body.started_at,
      ended_at: body.ended_at,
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

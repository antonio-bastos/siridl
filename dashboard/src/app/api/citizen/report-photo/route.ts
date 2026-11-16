import { NextResponse } from "next/server";

const FASTAPI_BASE =
  process.env.FASTAPI_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

export async function POST(request: Request) {
  const formData = await request.formData();

  try {
    const upstream = await fetch(`${FASTAPI_BASE}/api/v1/citizen/report-photo`, {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(45000),
    });

    const contentType = upstream.headers.get("content-type") || "";
    if (!upstream.ok) {
      let detail = `Erro do servidor (${upstream.status}).`;
      if (contentType.includes("application/json")) {
        const errPayload = await upstream.json().catch(() => null);
        if (errPayload && typeof errPayload.detail === "string") {
          detail = errPayload.detail;
        } else if (errPayload && typeof errPayload.message === "string") {
          detail = errPayload.message;
        }
      }
      return NextResponse.json(
        { status: "error", message: detail },
        { status: upstream.status },
      );
    }

    const payload = await upstream.json();
    return NextResponse.json(payload, { status: upstream.status });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    return NextResponse.json(
      {
        status: "error",
        message: isTimeout
          ? "O servidor de IA demorou demasiado a responder. Tente novamente."
          : "O servidor de IA (FastAPI) não está acessível. A participação não foi submetida.",
      },
      { status: 503 },
    );
  }
}

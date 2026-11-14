-- ============================================================================
-- SIRI-DL Migration 0003: Patrol Routes (/captura GPS traces & anomalies)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.patrol_routes (
    id BIGSERIAL PRIMARY KEY,
    route_code TEXT NOT NULL UNIQUE,
    device_id TEXT NOT NULL DEFAULT 's22u-fleet-01',
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
    distance_m DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (distance_m >= 0.0),
    anomalies_count INTEGER NOT NULL DEFAULT 0 CHECK (anomalies_count >= 0),
    anomaly_codes TEXT[] NOT NULL DEFAULT '{}'::text[],
    points JSONB NOT NULL DEFAULT '[]'::jsonb,
    geom geography(LineString, 4326),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patrol_routes_started_at
    ON public.patrol_routes (started_at DESC);

CREATE INDEX IF NOT EXISTS idx_patrol_routes_geom
    ON public.patrol_routes USING GIST (geom);

ALTER TABLE public.patrol_routes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS patrol_routes_public_read ON public.patrol_routes;
CREATE POLICY patrol_routes_public_read
    ON public.patrol_routes FOR SELECT
    TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS patrol_routes_service_all ON public.patrol_routes;
CREATE POLICY patrol_routes_service_all
    ON public.patrol_routes FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

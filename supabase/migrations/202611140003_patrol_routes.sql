-- ============================================================================
-- SIRI-DL Migration 0003: Patrol Routes (/captura GPS traces & anomalies)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rotas_patrulha (
    id BIGSERIAL PRIMARY KEY,
    route_code TEXT NOT NULL UNIQUE,
    device_id TEXT NOT NULL DEFAULT 's22u-fleet-01',
    iniciada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    terminada_em TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
    distance_m DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (distance_m >= 0.0),
    anomalies_count INTEGER NOT NULL DEFAULT 0 CHECK (anomalies_count >= 0),
    anomaly_codes TEXT[] NOT NULL DEFAULT '{}'::text[],
    points JSONB NOT NULL DEFAULT '[]'::jsonb,
    geom geography(LineString, 4326),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rotas_patrulha_iniciada_em
    ON public.rotas_patrulha (iniciada_em DESC);

CREATE INDEX IF NOT EXISTS idx_rotas_patrulha_geom
    ON public.rotas_patrulha USING GIST (geom);

ALTER TABLE public.rotas_patrulha ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rotas_patrulha_public_read ON public.rotas_patrulha;
CREATE POLICY rotas_patrulha_public_read
    ON public.rotas_patrulha FOR SELECT
    TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS rotas_patrulha_service_all ON public.rotas_patrulha;
CREATE POLICY rotas_patrulha_service_all
    ON public.rotas_patrulha FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

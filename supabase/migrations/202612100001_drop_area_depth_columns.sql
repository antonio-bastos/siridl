-- Remove cavity area and depth estimation columns from road_anomalies and anomalias_via
ALTER TABLE IF EXISTS public.road_anomalies
    DROP COLUMN IF EXISTS estimated_area_cm2,
    DROP COLUMN IF EXISTS profundidade_cm;

ALTER TABLE IF EXISTS public.anomalias_via
    DROP COLUMN IF EXISTS area_estimada_cm2,
    DROP COLUMN IF EXISTS estimated_area_cm2,
    DROP COLUMN IF EXISTS profundidade_cm;

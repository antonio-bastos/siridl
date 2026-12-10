-- ============================================================================
-- SIRI-DL Migration 0003: Analytics & Forecasting Demo Seed Data
-- Relative timestamps (NOW() - INTERVAL ...) so 7d, 30d, 90d, 12m, today,
-- this week, Holt forecasting (>= 4 non-zero buckets), sensitive zones,
-- SLA durations, recurring potholes, and patrol routes all populate cleanly.
-- ============================================================================

INSERT INTO public.anomalias_via (
    codigo_anomalia, tipo_anomalia, titulo, confianca, percentagem_cobertura,
    nitidez, gravidade_base, gravidade, agravamento_proximidade,
    poi_proximo_nome, poi_proximo_tipo, poi_proximo_distancia_m,
    origem, estado_revisao, estado_reparacao, nome_via, freguesia, classe_via,
    gestao, isento_sla, distancia_ajuste_m, lat, lng, geom,
    unidade_patrulha, tipo_patrulha, vezes_detetada, fotogramas_rastreados,
    chave_imagem, url_imagem, caixa_delimitadora, criado_em, atualizado_em
) VALUES
-- Hoje (ultimas 24h)
('DEMO-01', 'Buraco no Pavimento', 'Cavidade critica junto a escola — Av. Infante de Sagres', 0.962, 3.45, 192.0, 'Média', 'Crítica', TRUE, 'EB 2,3 D. Dinis', 'school', 42.0, 'municipal_audit', 'approved', 'Pendente', 'Av. Infante de Sagres, 114', 'Quarteira', 'Av. Marginal', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0675, -8.1018, ST_SetSRID(ST_MakePoint(-8.1018, 37.0675), 4326)::geography, 'Viatura Fiscalização #04', 'fleet_patrol', 4, 5, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":310,"y1":420,"x2":645,"y2":615,"width":335,"height":195,"confidence":0.962,"area_pct":3.45,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '3 hours', NOW() - INTERVAL '2 hours'),
('DEMO-02', 'Buraco no Pavimento', 'Rutura de pavimento — Av. José da Costa Mealha', 0.915, 2.12, 184.0, 'Média', 'Média', FALSE, NULL, NULL, NULL, 'citizen_report', 'pending_human_review', 'Pendente', 'Av. José da Costa Mealha, 88', 'Loulé Centro', 'Urb. Arterial', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.1389, -8.0218, ST_SetSRID(ST_MakePoint(-8.0218, 37.1389), 4326)::geography, 'Eu Participo', 'citizen', 1, 1, 'assets/demo_reference.jpg', '/assets/demo_reference.jpg', '[{"x1":415,"y1":465,"x2":660,"y2":590,"width":245,"height":125,"confidence":0.915,"area_pct":2.12,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '5 hours', NOW() - INTERVAL '4 hours'),

-- Ultimos 7 dias
('DEMO-03', 'Buraco no Pavimento', 'Afundamento em rotunda — Av. Tivoli', 0.934, 2.74, 188.0, 'Crítica', 'Crítica', TRUE, 'Centro de Saúde de Quarteira', 'clinic', 68.0, 'municipal_audit', 'approved', 'Em Reparação', 'Avenida Tivoli, Rotunda Norte', 'Vilamoura', 'Urb. Arterial', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0752, -8.1112, ST_SetSRID(ST_MakePoint(-8.1112, 37.0752), 4326)::geography, 'Viatura Fiscalização #02', 'fleet_patrol', 3, 4, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":420,"y1":465,"x2":685,"y2":595,"width":265,"height":130,"confidence":0.934,"area_pct":2.74,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day'),
('DEMO-04', 'Tampa de Esgoto Desnivelada', 'Sarjeta cedida — Av. Dr. Carlos Mota Pinto', 0.892, 1.54, 179.0, 'Média', 'Média', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Av. Dr. Carlos Mota Pinto, 22', 'Quarteira', 'Urb. Arterial', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0718, -8.0958, ST_SetSRID(ST_MakePoint(-8.0958, 37.0718), 4326)::geography, 'Viatura Fiscalização #04', 'fleet_patrol', 2, 2, 'assets/demo_reference.jpg', '/assets/demo_reference.jpg', '[{"x1":495,"y1":490,"x2":710,"y2":605,"width":215,"height":115,"confidence":0.892,"area_pct":1.54,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '3 days', NOW() - INTERVAL '1 day'),
('DEMO-05', 'Buraco no Pavimento', 'Delaminação em faixa BUS — EM527 Cavacos', 0.951, 3.10, 190.0, 'Crítica', 'Crítica', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Agendado', 'Estrada Municipal 527, Km 1.4', 'Quarteira', 'EM527', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0744, -8.0921, ST_SetSRID(ST_MakePoint(-8.0921, 37.0744), 4326)::geography, 'RSU Recolha #08', 'rsu_truck', 5, 5, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":280,"y1":430,"x2":590,"y2":615,"width":310,"height":185,"confidence":0.951,"area_pct":3.10,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '4 days', NOW() - INTERVAL '2 days'),
('DEMO-06', 'Buraco no Pavimento', 'Desagregação superficial — Rua da Cabine', 0.842, 0.68, 175.0, 'Baixa', 'Baixa', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Rua da Cabine, 19', 'Quarteira', 'Rua Local', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0684, -8.1049, ST_SetSRID(ST_MakePoint(-8.1049, 37.0684), 4326)::geography, 'Viatura Fiscalização #04', 'fleet_patrol', 2, 2, 'assets/demo_reference.jpg', '/assets/demo_reference.jpg', '[{"x1":520,"y1":510,"x2":670,"y2":585,"width":150,"height":75,"confidence":0.842,"area_pct":0.68,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '5 days', NOW() - INTERVAL '2 days'),
('DEMO-07', 'Buraco no Pavimento', 'Cavidade profunda — EN125 Maritenda', 0.968, 3.68, 195.0, 'Crítica', 'Crítica', TRUE, 'Posto GNR Boliqueime', 'emergency', 85.0, 'municipal_audit', 'approved', 'Pendente', 'EN125, Km 84.2 (Maritenda)', 'Boliqueime', 'EN125', 'Infraestruturas de Portugal', TRUE, 12.0, 37.1142, -8.1415, ST_SetSRID(ST_MakePoint(-8.1415, 37.1142), 4326)::geography, 'Viatura Fiscalização #01', 'fleet_patrol', 5, 5, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":295,"y1":410,"x2":675,"y2":620,"width":380,"height":210,"confidence":0.968,"area_pct":3.68,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '6 days', NOW() - INTERVAL '5 days'),

-- Ultimos 8 a 30 dias (garante >= 6 buckets diarios nao nulos para suavizacao de Holt)
('DEMO-08', 'Buraco no Pavimento', 'Abatimento de berma — Marina de Vilamoura', 0.897, 1.62, 185.0, 'Média', 'Média', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Av. da Marina, Acesso Leste', 'Vilamoura', 'Av. Marginal', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0769, -8.1165, ST_SetSRID(ST_MakePoint(-8.1165, 37.0769), 4326)::geography, 'Inspeção Drone #01', 'drone_survey', 3, 3, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":390,"y1":460,"x2":640,"y2":590,"width":250,"height":130,"confidence":0.897,"area_pct":1.62,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '9 days', NOW() - INTERVAL '4 days'),
('DEMO-09', 'Buraco no Pavimento', 'Buraco longitudinal — Rua Vasco da Gama', 0.918, 2.58, 185.0, 'Crítica', 'Crítica', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Em Reparação', 'Rua Vasco da Gama, 48', 'Quarteira', 'Urb. Arterial', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0699, -8.0994, ST_SetSRID(ST_MakePoint(-8.0994, 37.0699), 4326)::geography, 'RSU Recolha #12', 'rsu_truck', 3, 3, 'assets/demo_reference.jpg', '/assets/demo_reference.jpg', '[{"x1":380,"y1":440,"x2":690,"y2":610,"width":310,"height":170,"confidence":0.918,"area_pct":2.58,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '12 days', NOW() - INTERVAL '6 days'),
('DEMO-10', 'Buraco no Pavimento', 'Infiltração na sub-base — Av. 5 de Outubro', 0.939, 2.72, 186.0, 'Crítica', 'Crítica', TRUE, 'Escola Básica de Almancil', 'school', 55.0, 'municipal_audit', 'approved', 'Pendente', 'Av. 5 de Outubro, 112', 'Almancil', 'EN125', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0856, -8.0312, ST_SetSRID(ST_MakePoint(-8.0312, 37.0856), 4326)::geography, 'RSU Recolha #14', 'rsu_truck', 4, 4, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":350,"y1":435,"x2":655,"y2":605,"width":305,"height":170,"confidence":0.939,"area_pct":2.72,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '15 days', NOW() - INTERVAL '14 days'),
('DEMO-11', 'Buraco no Pavimento', 'Desgaste ligeiro — Rua do Leste', 0.812, 0.52, 178.0, 'Baixa', 'Baixa', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Rua do Leste, 15', 'Quarteira', 'Rua Local', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0654, -8.0935, ST_SetSRID(ST_MakePoint(-8.0935, 37.0654), 4326)::geography, 'Viatura Fiscalização #04', 'fleet_patrol', 1, 1, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":540,"y1":520,"x2":660,"y2":585,"width":120,"height":65,"confidence":0.812,"area_pct":0.52,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '18 days', NOW() - INTERVAL '11 days'),
('DEMO-12', 'Buraco no Pavimento', 'Sulco de travagem — Av. Francisco Sá Carneiro', 0.935, 2.34, 188.0, 'Média', 'Média', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Av. Francisco Sá Carneiro, 64', 'Quarteira', 'Urb. Arterial', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0691, -8.0912, ST_SetSRID(ST_MakePoint(-8.0912, 37.0691), 4326)::geography, 'RSU Recolha #08', 'rsu_truck', 4, 4, 'assets/demo_reference.jpg', '/assets/demo_reference.jpg', '[{"x1":370,"y1":445,"x2":665,"y2":600,"width":295,"height":155,"confidence":0.935,"area_pct":2.34,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '22 days', NOW() - INTERVAL '16 days'),
('DEMO-13', 'Buraco no Pavimento', 'Depressão em passadeira — Largo Cortes Reais', 0.876, 1.18, 181.0, 'Baixa', 'Baixa', FALSE, NULL, NULL, NULL, 'citizen_report', 'rejected', 'Pendente', 'Largo Cortes Reais, 4', 'Quarteira', 'Rua Local', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0689, -8.1009, ST_SetSRID(ST_MakePoint(-8.1009, 37.0689), 4326)::geography, 'Eu Participo', 'citizen', 1, 1, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":460,"y1":485,"x2":670,"y2":590,"width":210,"height":105,"confidence":0.876,"area_pct":1.18,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '26 days', NOW() - INTERVAL '25 days'),

-- Historico 2 a 6 meses (para previsoes de 3m/6m/12m e analise sazonal)
('DEMO-14', 'Buraco no Pavimento', 'Rutura por pesados — Caminho dos Golfes', 0.961, 3.15, 191.0, 'Crítica', 'Crítica', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Caminho dos Golfes, Vilamoura', 'Vilamoura', 'Urb. Arterial', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0812, -8.1055, ST_SetSRID(ST_MakePoint(-8.1055, 37.0812), 4326)::geography, 'Inspeção Drone #01', 'drone_survey', 4, 4, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":320,"y1":415,"x2":660,"y2":610,"width":340,"height":195,"confidence":0.961,"area_pct":3.15,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '42 days', NOW() - INTERVAL '35 days'),
('DEMO-15', 'Buraco no Pavimento', 'Fissura sobre vala técnica — Rua Diogo Cão', 0.881, 1.32, 180.0, 'Baixa', 'Baixa', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Rua Diogo Cão, 18', 'Quarteira', 'Rua Local', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.0708, -8.1032, ST_SetSRID(ST_MakePoint(-8.1032, 37.0708), 4326)::geography, 'Viatura Fiscalização #04', 'fleet_patrol', 3, 3, 'assets/demo_reference.jpg', '/assets/demo_reference.jpg', '[{"x1":445,"y1":475,"x2":665,"y2":590,"width":220,"height":115,"confidence":0.881,"area_pct":1.32,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '65 days', NOW() - INTERVAL '54 days'),
('DEMO-16', 'Buraco no Pavimento', 'Degradação da EN396 — Salir Centro', 0.905, 1.98, 183.0, 'Média', 'Média', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'EN396, Entrada Sul', 'Salir', 'EN396', 'Infraestruturas de Portugal', TRUE, 8.0, 37.2412, -8.0468, ST_SetSRID(ST_MakePoint(-8.0468, 37.2412), 4326)::geography, 'Viatura Fiscalização #01', 'fleet_patrol', 2, 2, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":400,"y1":460,"x2":650,"y2":590,"width":250,"height":130,"confidence":0.905,"area_pct":1.98,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '95 days', NOW() - INTERVAL '80 days'),
('DEMO-17', 'Buraco no Pavimento', 'Erosão de pavimento — Alte Largo da Fonte', 0.868, 1.15, 177.0, 'Baixa', 'Baixa', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Rua da Fonte Grande, 12', 'Alte', 'Rua Local', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.2345, -8.1762, ST_SetSRID(ST_MakePoint(-8.1762, 37.2345), 4326)::geography, 'Inspeção Drone #01', 'drone_survey', 2, 2, 'assets/demo_reference.jpg', '/assets/demo_reference.jpg', '[{"x1":465,"y1":490,"x2":655,"y2":590,"width":190,"height":100,"confidence":0.868,"area_pct":1.15,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '125 days', NOW() - INTERVAL '110 days'),
('DEMO-18', 'Buraco no Pavimento', 'Cavidade em curva — São Sebastião', 0.922, 2.25, 186.0, 'Média', 'Média', FALSE, NULL, NULL, NULL, 'municipal_audit', 'approved', 'Resolvido', 'Estrada de São Sebastião, Km 2', 'São Sebastião', 'EM527', 'Câmara Municipal de Loulé', FALSE, 0.0, 37.1478, -8.0345, ST_SetSRID(ST_MakePoint(-8.0345, 37.1478), 4326)::geography, 'Viatura Fiscalização #02', 'fleet_patrol', 3, 3, 'assets/reference.jpg', '/assets/reference.jpg', '[{"x1":385,"y1":450,"x2":665,"y2":600,"width":280,"height":150,"confidence":0.922,"area_pct":2.25,"label":"pothole"}]'::jsonb, NOW() - INTERVAL '155 days', NOW() - INTERVAL '142 days')
ON CONFLICT (codigo_anomalia) DO NOTHING;

INSERT INTO public.rotas_patrulha (
    codigo_rota, dispositivo_id, iniciada_em, terminada_em, estado,
    distancia_m, total_anomalias, codigos_anomalia, pontos, criado_em, atualizado_em
) VALUES
(
    'ROTA-DEMO-01',
    'Viatura Fiscalização #04',
    NOW() - INTERVAL '1 day',
    NOW() - INTERVAL '23 hours',
    'completed',
    14250.0,
    4,
    ARRAY['DEMO-01','DEMO-04','DEMO-06','DEMO-11'],
    '[{"lat":37.0675,"lng":-8.1018,"ts":"2026-12-09T09:00:00Z","speed_kmh":34},{"lat":37.0718,"lng":-8.0958,"ts":"2026-12-09T09:18:00Z","speed_kmh":38}]'::jsonb,
    NOW() - INTERVAL '1 day',
    NOW() - INTERVAL '23 hours'
),
(
    'ROTA-DEMO-02',
    'Viatura Fiscalização #02',
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '3 days' + INTERVAL '75 minutes',
    'completed',
    18600.0,
    3,
    ARRAY['DEMO-03','DEMO-08','DEMO-18'],
    '[{"lat":37.0752,"lng":-8.1112,"ts":"2026-12-07T10:00:00Z","speed_kmh":41},{"lat":37.0769,"lng":-8.1165,"ts":"2026-12-07T10:25:00Z","speed_kmh":36}]'::jsonb,
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '3 days' + INTERVAL '75 minutes'
),
(
    'ROTA-DEMO-03',
    'RSU Recolha #08',
    NOW() - INTERVAL '6 days',
    NOW() - INTERVAL '6 days' + INTERVAL '90 minutes',
    'completed',
    22400.0,
    3,
    ARRAY['DEMO-05','DEMO-09','DEMO-12'],
    '[{"lat":37.0744,"lng":-8.0921,"ts":"2026-12-04T07:30:00Z","speed_kmh":29},{"lat":37.0691,"lng":-8.0912,"ts":"2026-12-04T08:15:00Z","speed_kmh":32}]'::jsonb,
    NOW() - INTERVAL '6 days',
    NOW() - INTERVAL '6 days' + INTERVAL '90 minutes'
)
ON CONFLICT (codigo_rota) DO NOTHING;

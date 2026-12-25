-- TRINITY D1 schema metadata only. Run separately against explicitly verified target DB.
-- No data rows, row counts, raw CREATE SQL, default literal values or credentials.
-- No writes, no migration, no actual D1 invocation.
SELECT type,name FROM sqlite_master
WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%'
ORDER BY type,name;

SELECT name,type,CASE
 WHEN name IN ('agents','conversations','user_profiles','agent_memories','conversation_messages','agent_handoffs','execution_receipts','academy_curriculum','academy_runs','cf_workers_inventory','docs_versions')
 THEN 'COLLISION_WITH_STARTER_PACK'
 WHEN name IN ('ops_agents','agent_registry','messages','model_routes','ops_ai_provider_settings','ops_users','ops_memory','memories','approvals','event_bus','ops_events','ops_jobs','ops_steps','audit_log','ops_ci_audit_log','schema_migrations','trinity_connections','cf_integrations','ops_secret_vault','token_usage','system_prompts','trinity_skills')
 THEN 'OVERLAPPING_EXISTING_REGISTRY_TABLE'
 ELSE 'OTHER_EXISTING' END AS audit_flag
FROM sqlite_master
WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%'
ORDER BY audit_flag,name;

-- Need type/nullability/PK/default presence only. Never return default expression or value.
SELECT m.name AS table_name,p.cid,p.name AS column_name,p.type AS column_type,
 p."notnull" AS not_null,(p.dflt_value IS NOT NULL) AS has_default,p.pk AS primary_key,p.hidden
FROM sqlite_master m JOIN pragma_table_xinfo(m.name) p
WHERE m.type='table'
AND m.name IN ('agents','agent_registry','ops_agents','conversations','messages','conversation_messages','user_profiles','ops_users','agent_memories','ops_memory','memories','model_routes','ops_ai_provider_settings','token_usage','agent_handoffs','event_bus','ops_events','ops_jobs','ops_steps','approvals','execution_receipts','audit_log','ops_ci_audit_log','academy_curriculum','academy_runs','cf_workers_inventory','docs_versions','schema_migrations','trinity_connections','cf_integrations','ops_secret_vault','system_prompts','trinity_skills')
ORDER BY m.name,p.cid;

-- Include implicit, partial, expression and explicit indexes without leaking raw SQL.
SELECT m.name AS table_name,i.name AS index_name,i."unique" AS is_unique,
 i.origin,i.partial,x.seqno,x.cid,x.name AS key_column,x.desc AS descending,x.coll,x.key
FROM sqlite_master m JOIN pragma_index_list(m.name) i JOIN pragma_index_xinfo(i.name) x
WHERE m.type='table'
AND m.name IN ('agents','agent_registry','ops_agents','conversations','messages','conversation_messages','user_profiles','ops_users','agent_memories','ops_memory','memories','model_routes','ops_ai_provider_settings','token_usage','agent_handoffs','event_bus','ops_events','ops_jobs','ops_steps','approvals','execution_receipts','audit_log','ops_ci_audit_log','academy_curriculum','academy_runs','cf_workers_inventory','docs_versions','schema_migrations','trinity_connections','cf_integrations','ops_secret_vault','system_prompts','trinity_skills')
ORDER BY m.name,i.name,x.seqno;

-- Actual foreign key audit, returning only relationship schema metadata.
SELECT m.name AS table_name,f.id AS foreign_key_id,f.seq,f."table" AS target_table,
 f."from" AS source_column,f."to" AS target_column,f.on_update,f.on_delete,f.match
FROM sqlite_master m JOIN pragma_foreign_key_list(m.name) f
WHERE m.type='table'
AND m.name IN ('agents','agent_registry','ops_agents','conversations','messages','conversation_messages','user_profiles','ops_users','agent_memories','ops_memory','memories','model_routes','ops_ai_provider_settings','token_usage','agent_handoffs','event_bus','ops_events','ops_jobs','ops_steps','approvals','execution_receipts','audit_log','ops_ci_audit_log','academy_curriculum','academy_runs','cf_workers_inventory','docs_versions','schema_migrations','trinity_connections','cf_integrations','ops_secret_vault','system_prompts','trinity_skills')
ORDER BY m.name,f.id,f.seq;

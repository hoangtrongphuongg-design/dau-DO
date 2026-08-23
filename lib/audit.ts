import { sql } from "@/lib/db";

export async function audit(input: {
  actorType: "admin" | "employee" | "system";
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  await sql`
    INSERT INTO audit_logs (actor_type, actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      ${input.actorType},
      ${input.actorId || null},
      ${input.action},
      ${input.entityType},
      ${input.entityId || null}::uuid,
      ${JSON.stringify(input.metadata || {})}::jsonb
    )
  `;
}

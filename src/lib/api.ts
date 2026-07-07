import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { users } from "@/mock/users";

export interface AuditRow {
  id: string;
  actor: string;
  actor_name: string | null;
  action: string;
  target: string;
  target_type: string;
  meta: string | null;
  created_at: string;
}

export interface SourceRow {
  id: string;
  entity_type: "CASE" | "REFUND" | "TICKET" | "ENTITY";
  entity_id: string;
  gstin: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  uploaded_by: string;
  uploaded_by_name: string | null;
  note: string | null;
  created_at: string;
}

const userName = (id: string) => users.find((u) => u.id === id)?.name ?? id;

export async function insertAudit(e: {
  actor: string;
  action: string;
  target: string;
  target_type: string;
  meta?: string | null;
}) {
  const { error } = await supabase.from("audit_entries").insert({
    actor: e.actor,
    actor_name: userName(e.actor),
    action: e.action,
    target: e.target,
    target_type: e.target_type,
    meta: e.meta ?? null,
  });
  if (error) console.error("audit insert failed", error);
}

// Rows written before the 2026-07 Karnataka dataset migration reference retired
// IDs (RFD-2025-*, CASE-2025-MH-*, 27-prefix GSTINs); the table is append-only,
// so they are filtered out on read instead of deleted.
const LEGACY_ROW = /(RFD|CASE|TKT|CLM)-2025|CLM-2024|27[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]/;

export function useAuditTrail() {
  return useQuery({
    queryKey: ["audit"],
    queryFn: async (): Promise<AuditRow[]> => {
      const { data, error } = await supabase
        .from("audit_entries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data as AuditRow[]).filter(
        (r) => !LEGACY_ROW.test(`${r.target} ${r.meta ?? ""}`),
      );
    },
    refetchInterval: 8_000,
  });
}

export function useSources(entityType: SourceRow["entity_type"], entityId: string) {
  return useQuery({
    queryKey: ["sources", entityType, entityId],
    queryFn: async (): Promise<SourceRow[]> => {
      const { data, error } = await supabase
        .from("sources")
        .select("*")
        .eq("entity_type", entityType)
        .eq("entity_id", entityId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as SourceRow[];
    },
  });
}

export function sourcePublicUrl(path: string) {
  return supabase.storage.from("sources").getPublicUrl(path).data.publicUrl;
}

export function useUploadSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: {
      file: File;
      entityType: SourceRow["entity_type"];
      entityId: string;
      gstin?: string | null;
      uploadedBy: string;
      note?: string;
    }) => {
      const safeName = p.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${p.entityType}/${p.entityId}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("sources")
        .upload(path, p.file, { upsert: false, contentType: p.file.type });
      if (upErr) throw upErr;

      const { data, error } = await supabase
        .from("sources")
        .insert({
          entity_type: p.entityType,
          entity_id: p.entityId,
          gstin: p.gstin ?? null,
          file_name: p.file.name,
          mime_type: p.file.type || "application/octet-stream",
          size_bytes: p.file.size,
          storage_path: path,
          uploaded_by: p.uploadedBy,
          uploaded_by_name: userName(p.uploadedBy),
          note: p.note ?? null,
        })
        .select()
        .single();
      if (error) throw error;

      await insertAudit({
        actor: p.uploadedBy,
        action: "SOURCE_UPLOADED",
        target: p.entityId,
        target_type: p.entityType,
        meta: p.file.name,
      });

      return data as SourceRow;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["sources", v.entityType, v.entityId] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function useDeleteSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: SourceRow & { actorId: string }) => {
      await supabase.storage.from("sources").remove([s.storage_path]);
      const { error } = await supabase.from("sources").delete().eq("id", s.id);
      if (error) throw error;
      await insertAudit({
        actor: s.actorId,
        action: "SOURCE_DELETED",
        target: s.entity_id,
        target_type: s.entity_type,
        meta: s.file_name,
      });
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["sources", v.entity_type, v.entity_id] });
      qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

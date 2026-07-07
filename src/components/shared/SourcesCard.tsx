import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, FileText, Image as ImageIcon, File, Trash2, ExternalLink, Loader2 } from "lucide-react";
import {
  useSources,
  useUploadSource,
  useDeleteSource,
  sourcePublicUrl,
  formatBytes,
  type SourceRow,
} from "@/lib/api";
import { useApp } from "@/store/app";

function FileIcon({ mime }: { mime: string }) {
  if (mime.startsWith("image/")) return <ImageIcon className="h-4 w-4 text-indigo-600" />;
  if (mime === "application/pdf") return <FileText className="h-4 w-4 text-rose-600" />;
  return <File className="h-4 w-4 text-muted-foreground" />;
}

export function SourcesCard({
  entityType,
  entityId,
  gstin,
}: {
  entityType: SourceRow["entity_type"];
  entityId: string;
  gstin?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const uid = useApp((s) => s.currentUserId);
  const { data: sources = [], isLoading } = useSources(entityType, entityId);
  const upload = useUploadSource();
  const del = useDeleteSource();
  const [preview, setPreview] = useState<SourceRow | null>(null);

  const onPick = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (f.size > 20 * 1024 * 1024) {
        alert(`${f.name} exceeds 20MB`);
        continue;
      }
      await upload.mutateAsync({
        file: f,
        entityType,
        entityId,
        gstin,
        uploadedBy: uid,
      });
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="rounded-xl border border-border/70 bg-card">
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
        <div>
          <h3 className="text-[13.5px] font-semibold">Sources &amp; evidence files</h3>
          <p className="text-xs text-muted-foreground">
            Attach PDFs, scanned invoices, screenshots. All uploads are audit-logged.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={upload.isPending}
          className="gap-1.5"
        >
          {upload.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          Upload
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/*"
          multiple
          hidden
          onChange={(e) => onPick(e.target.files)}
        />
      </div>

      {isLoading ? (
        <div className="px-4 py-6 text-center text-xs text-muted-foreground">Loading…</div>
      ) : sources.length === 0 ? (
        <div
          onClick={() => inputRef.current?.click()}
          className="m-4 cursor-pointer rounded-lg border border-dashed border-border/70 px-4 py-8 text-center text-[12.5px] text-muted-foreground hover:bg-secondary/50"
        >
          <Upload className="mx-auto mb-2 h-5 w-5" />
          Drop or click to attach PDFs / images. Max 20MB per file.
        </div>
      ) : (
        <ul className="divide-y divide-border/60">
          {sources.map((s) => {
            const url = sourcePublicUrl(s.storage_path);
            const isImg = s.mime_type.startsWith("image/");
            return (
              <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                {isImg ? (
                  <img
                    src={url}
                    alt={s.file_name}
                    className="h-10 w-10 cursor-pointer rounded-md border border-border/70 object-cover"
                    onClick={() => setPreview(s)}
                  />
                ) : (
                  <div className="grid h-10 w-10 place-items-center rounded-md border border-border/70 bg-secondary">
                    <FileIcon mime={s.mime_type} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <button
                    onClick={() => setPreview(s)}
                    className="block max-w-full truncate text-left text-[13px] font-medium hover:underline"
                  >
                    {s.file_name}
                  </button>
                  <div className="text-[11px] text-muted-foreground">
                    {formatBytes(s.size_bytes)} · {s.uploaded_by_name ?? s.uploaded_by} · {s.created_at.slice(0, 16).replace("T", " ")}
                  </div>
                </div>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded p-1.5 text-muted-foreground hover:bg-secondary"
                  title="Open"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  onClick={() => {
                    if (confirm(`Delete ${s.file_name}?`))
                      del.mutate({ ...s, actorId: uid });
                  }}
                  className="rounded p-1.5 text-muted-foreground hover:bg-rose-50 hover:text-rose-700"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {preview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/70 px-4 py-2.5">
              <div className="truncate text-[13px] font-medium">{preview.file_name}</div>
              <div className="flex items-center gap-2">
                <a
                  href={sourcePublicUrl(preview.storage_path)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[12px] text-indigo-600 hover:underline"
                >
                  Open in tab
                </a>
                <button onClick={() => setPreview(null)} className="rounded px-2 py-1 text-[12px] hover:bg-secondary">
                  Close
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-secondary/50">
              {preview.mime_type.startsWith("image/") ? (
                <img
                  src={sourcePublicUrl(preview.storage_path)}
                  alt={preview.file_name}
                  className="mx-auto max-h-[80vh]"
                />
              ) : preview.mime_type === "application/pdf" ? (
                <iframe
                  src={sourcePublicUrl(preview.storage_path)}
                  title={preview.file_name}
                  className="h-[80vh] w-full"
                />
              ) : (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Preview not available.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

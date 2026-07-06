import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useDocumentStore } from "../store/useDocumentStore";
import { getSanitisationReport, getDocumentFile } from "../services/api";


export default function DocumentViewerPage() {

  const { id } = useParams();
  const { documents, fetch } = useDocumentStore();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState(null);
  const [fileUrl, setFileUrl] = useState(null);
  const [fileMeta, setFileMeta] = useState(null);


  const doc = useMemo(() => documents.find(d => d.id === id) || null, [documents, id]);

  useEffect(() => {
    if (!documents.length) fetch();
  }, [documents.length, fetch]);

  useEffect(() => {
    let mounted = true;
    let objectUrl = null;

    async function run() {



      setLoading(true);
      try {
        const r = await getSanitisationReport(id);
        if (mounted) setReport(r);
      } catch (e) {
        toast.error(e?.response?.data?.detail || "Failed to load document");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    async function runFile() {
      setFileLoading(true);
      setFileError(null);
      setFileUrl(null);
      setFileMeta(null);
      try {
        const res = await getDocumentFile(id);
        if (!mounted) return;
        setFileMeta({
          filename: res.filename,
          content_type: res.content_type,
          preview_fallback: res.preview_fallback,
        });

        objectUrl = URL.createObjectURL(res.blob);
        setFileUrl(objectUrl);
      } catch (e) {
        if (!mounted) return;
        setFileError(e?.response?.data?.detail || "Failed to load file");
      } finally {
        if (mounted) setFileLoading(false);
      }
    }

    run();
    runFile();

    return () => {
      mounted = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);




  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{doc?.filename || "Document"}</h1>
        <p className="mt-1 text-white/50">Extracted content + sanitisation report</p>
      </div>

      {loading ? (
        <div className="text-white/50">Loading…</div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#131929] p-5">
            <h2 className="text-base font-semibold text-white mb-3">Extracted / Sanitised preview</h2>
            <pre className="text-xs leading-5 text-white/70 whitespace-pre-wrap break-words bg-black/20 border border-white/10 rounded-xl p-4">
{report?.extracted_text || report?.extractedText || report?.text || JSON.stringify(report || {}, null, 2)}
            </pre>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#131929] p-5">
            <h2 className="text-base font-semibold text-white mb-3">Sanitisation metadata</h2>
            <pre className="text-xs leading-5 text-white/70 whitespace-pre-wrap break-words bg-black/20 border border-white/10 rounded-xl p-4">
{JSON.stringify(report || {}, null, 2)}
            </pre>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#131929] p-5">
            <h2 className="text-base font-semibold text-white mb-3">Document preview</h2>

            {fileLoading ? (
              <div className="text-white/50">Loading file…</div>
            ) : fileError ? (
              <div className="text-red-400 text-sm">{fileError}</div>
            ) : fileUrl ? (
              <div className="space-y-3">
                {fileMeta?.content_type === "application/pdf" ? (
                  <iframe
                    title="Document PDF preview"
                    src={fileUrl}
                    className="w-full h-[70vh] rounded-xl border border-white/10"
                  />
                ) : fileMeta?.content_type?.startsWith("text/") ? (
                  <iframe
                    title="Text preview"
                    src={fileUrl}
                    className="w-full h-[70vh] rounded-xl border border-white/10"
                  />
                ) : fileMeta?.preview_fallback ? (
                  <iframe
                    title="Extracted text preview"
                    src={fileUrl}
                    className="w-full h-[70vh] rounded-xl border border-white/10"
                  />
                ) : (
                  <div className="text-white/60 text-sm">
                    Browser preview is not available for this file type. Use download to open the original file.
                  </div>
                )}

                <a
                  href={fileUrl}
                  download={fileMeta?.filename || "document"}
                  className="inline-flex items-center gap-2 text-sm text-[#4F8EF7] hover:text-[#7bb0ff]"
                >
                  Download {fileMeta?.filename ? `“${fileMeta.filename}”` : "document"}
                </a>
              </div>
            ) : (
              <div className="text-white/40 text-sm">No file available.</div>
            )}
            {fileError && (
              <div className="mt-3 text-white/50 text-xs">
                If this document was uploaded before preview bytes were stored, re-uploading may be required.
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { summarizePost } from "../../api/postApi";
import { useAuth } from "../../context/AuthContext";

export default function AISummaryBox({ postId, initialSummary, initialGeneratedAt }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState(initialSummary?.text || "");
  const [generatedAt, setGeneratedAt] = useState(initialGeneratedAt || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setSummary(initialSummary?.text || "");
    setGeneratedAt(initialGeneratedAt || null);
  }, [postId, initialSummary?.text, initialGeneratedAt]);

  const handleSummarize = async () => {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const data = await summarizePost(postId);
      setSummary(data.summary || "");
      setGeneratedAt(data.generatedAt || null);
    } catch (err) {
      setError(err.userMessage || "Unable to generate a summary");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-gray-900">AI Summary</h2>
        {user && (
          <button
            type="button"
            onClick={handleSummarize}
            disabled={loading || !postId}
            className="h-8 px-3 rounded-full bg-[#FF4500] text-white text-xs font-bold disabled:opacity-50"
          >
            {loading ? "Summarizing..." : summary ? "Summarize again" : "Summarize with AI"}
          </button>
        )}
      </div>

      {loading && (
        <p className="mt-2 text-sm text-gray-600">Generating an AI summary...</p>
      )}
      {!loading && summary && (
        <div className="mt-2">
          <p className="text-sm leading-relaxed text-gray-800 whitespace-pre-wrap">
            {summary}
          </p>
          {generatedAt && (
            <p className="mt-1 text-[11px] text-gray-500">
              Generated {new Date(generatedAt).toLocaleString()}
            </p>
          )}
        </div>
      )}
      {!loading && !summary && !error && (
        <p className="mt-2 text-sm text-gray-600">
          {user
            ? "Generate a short summary of this post."
            : "Sign in to generate a summary."}
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm font-medium text-red-700">{error}</p>
      )}
    </div>
  );
}
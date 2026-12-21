import { useState } from "react";

export default function CommentForm({
  onSubmit,
  onCancel,
  initialValue = "",
  placeholder = "What are your thoughts?",
  submitLabel = "Comment",
}) {
  const [content, setContent] = useState(initialValue);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (content.trim() === "") {
      setError("Comment cannot be empty");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onSubmit(content.trim());
      setContent("");
    } catch (err) {
      setError(err.userMessage || "Could not post comment");
    }
    setSubmitting(false);
  };

  return (
    <div>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder}
        rows={4}
        className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#0079D3]"
      />
      {error && <p className="text-xs text-red-700 mt-1">{error}</p>}
      <div className="flex justify-end gap-2 mt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-1.5 rounded-full text-sm font-semibold text-[#0079D3] hover:bg-gray-100 cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-[#0079D3] hover:bg-[#0064b0] disabled:opacity-50 cursor-pointer"
        >
          {submitting ? "Posting..." : submitLabel}
        </button>
      </div>
    </div>
  );
}
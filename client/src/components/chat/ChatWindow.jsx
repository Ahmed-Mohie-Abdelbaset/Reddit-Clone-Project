import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";

export default function ChatWindow({
  selectedUser,
  messages,
  currentUser,
  onSend,
  sending,
  socketConnected,
  socketError,
  onBack,
}) {
  const [content, setContent] = useState("");
  const messagesRef = useRef(null);

  useEffect(() => {
    const list = messagesRef.current;
    if (!list) return;
    if (typeof list.scrollTo === "function") {
      list.scrollTo({ top: list.scrollHeight, behavior: "auto" });
    } else {
      list.scrollTop = list.scrollHeight;
    }
  }, [messages, selectedUser?._id]);

  const submit = (event) => {
    event.preventDefault();
    if (!content.trim() || sending) return;
    onSend(content.trim());
    setContent("");
  };

  if (!selectedUser) {
    return (
      <main className="hidden min-h-0 min-w-0 flex-1 items-center justify-center bg-[#F7F9FA] md:flex">
        <p className="text-sm text-gray-500">Select a conversation or search for a user.</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#F7F9FA]">
      <div className="h-14 shrink-0 px-4 border-b border-gray-200 bg-white flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="md:hidden rounded px-2 py-1 text-sm text-gray-700 hover:bg-gray-100"
          >
            Back
          </button>
          <h2 className="font-bold text-gray-900 truncate">u/{selectedUser.username}</h2>
        </div>
        <span className={`shrink-0 text-xs ${socketConnected ? "text-green-600" : "text-red-600"}`}>
          {socketConnected ? "Connected" : socketError || "Disconnected"}
        </span>
      </div>

      <div
        ref={messagesRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-2"
      >
        {messages.length === 0 ? (
          <p className="text-sm text-gray-500 text-center mt-8">
            No messages yet. Say hello!
          </p>
        ) : (
          messages.map((message) => {
            const senderId =
              typeof message.senderId === "object"
                ? message.senderId._id
                : message.senderId;
            return (
              <MessageBubble
                key={message._id}
                message={message}
                isOwn={String(senderId) === String(currentUser?._id)}
                partnerUsername={selectedUser.username}
              />
            );
          })
        )}
      </div>

      <form onSubmit={submit} className="shrink-0 border-t border-gray-200 bg-white p-3 flex gap-2">
        <input
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder={`Message u/${selectedUser.username}`}
          maxLength={5000}
          className="flex-1 min-w-0 h-10 px-3 rounded-full border border-gray-300 focus:outline-none focus:border-[#0079D3]"
        />
        <button
          type="submit"
          disabled={!content.trim() || sending}
          className="h-10 shrink-0 px-5 rounded-full bg-[#0079D3] text-white text-sm font-bold disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </main>
  );
}

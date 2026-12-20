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
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const submit = (event) => {
    event.preventDefault();
    if (!content.trim() || sending) return;
    onSend(content.trim());
    setContent("");
  };

  if (!selectedUser) {
    return (
      <main className="hidden md:flex flex-1 items-center justify-center bg-[#F7F9FA]">
        <p className="text-sm text-gray-500">Select a conversation or search for a user.</p>
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 flex flex-col bg-[#F7F9FA]">
      <div className="h-14 px-4 border-b border-gray-200 bg-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="md:hidden rounded px-2 py-1 text-sm text-gray-700 hover:bg-gray-100"
          >
            Back
          </button>
          <h2 className="font-bold text-gray-900">u/{selectedUser.username}</h2>
        </div>
        <span className={`text-xs ${socketConnected ? "text-green-600" : "text-red-600"}`}>
          {socketConnected ? "Connected" : socketError || "Disconnected"}
        </span>
      </div>

      <div className="flex-1 min-h-[300px] max-h-[calc(100vh-13rem)] overflow-y-auto p-4 space-y-2">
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
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="border-t border-gray-200 bg-white p-3 flex gap-2">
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
          className="h-10 px-5 rounded-full bg-[#0079D3] text-white text-sm font-bold disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </main>
  );
}
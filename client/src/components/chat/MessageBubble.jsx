export default function MessageBubble({ message, isOwn, partnerUsername }) {
  const time = message.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
          isOwn
            ? "bg-[#0079D3] text-white rounded-br-sm"
            : "bg-gray-100 text-gray-900 rounded-bl-sm"
        }`}
        title={`${isOwn ? "You" : `u/${partnerUsername}`} at ${time}`}
      >
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        {time && (
          <p className={`mt-1 text-[10px] ${isOwn ? "text-blue-100" : "text-gray-500"}`}>
            {time}
          </p>
        )}
        {isOwn && message.isRead && (
          <p className="mt-1 text-[10px] text-blue-100">Read</p>
        )}
      </div>
    </div>
  );
}
export default function ConversationList({ conversations, selectedUser, onSelect }) {
  return (
    <aside className="border-r border-gray-200 bg-white w-full md:w-72 shrink-0">
      <div className="h-14 px-4 flex items-center border-b border-gray-200">
        <h2 className="font-bold text-gray-900">Chats</h2>
      </div>
      <div className="overflow-y-auto max-h-[calc(100vh-8.5rem)]">
        {conversations.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">No conversations yet.</p>
        ) : (
          conversations.map((conversation) => {
            const isSelected =
              selectedUser?.username === conversation.user.username;
            return (
              <button
                type="button"
                key={conversation.user._id}
                onClick={() => onSelect(conversation.user)}
                className={`w-full text-left px-4 py-3 border-b border-gray-100 hover:bg-gray-50 ${
                  isSelected ? "bg-orange-50" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-gray-900 truncate">
                    u/{conversation.user.username}
                  </span>
                  {conversation.unreadCount > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#FF4500] text-white text-xs font-bold flex items-center justify-center">
                      {conversation.unreadCount}
                    </span>
                  )}
                </div>
                {conversation.lastMessage?.content && (
                  <p className="mt-1 text-xs text-gray-500 truncate">
                    {conversation.lastMessage.content}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
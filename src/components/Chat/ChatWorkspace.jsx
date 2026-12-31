import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Send,
  ArrowLeft,
  MessageSquare,
  Check,
  CheckCheck,
  Loader2,
  AlertCircle,
  RefreshCw,
  Building2,
  Mail,
  Wifi,
  WifiOff,
  ChevronUp,
  ExternalLink,
  X,
} from "lucide-react";
import {
  fetchConversations,
  fetchMessages,
  sendMessage,
  markConversationRead,
  setActiveConversation,
  clearSendError,
  clearCreateError,
} from "../../redux/features/Message/messageSlice";
import { getSocket } from "../../lib/socketClient";

const AVATAR_PALETTES = [
  "bg-blue-100 text-[#2B7FFF]",
  "bg-emerald-100 text-emerald-700",
  "bg-purple-100 text-purple-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-700",
];

function getAvatarPalette(seed = "") {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

function getInitials(name = "User") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatMessageTime(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatListTime(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return "Just now";
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatDateDivider(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";

  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";

  return d.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function ConnectionBadge({ status }) {
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-100">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        Live
      </span>
    );
  }
  if (status === "connecting" || status === "reconnecting") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-100">
        <Loader2 className="w-3 h-3 animate-spin" />
        {status === "reconnecting" ? "Reconnecting" : "Connecting"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold border border-slate-200">
      <WifiOff className="w-3 h-3" />
      Offline
    </span>
  );
}

const ChatWorkspace = ({
  variant = "renter",
  initialConversationId = null,
}) => {
  const dispatch = useDispatch();
  const currentUserId = useSelector((state) => state.loginInfo.id);

  const {
    conversations,
    totalUnreadCount,
    activeConversationId,
    activeConversation,
    messagesByConversation,
    paginationByConversation,
    onlineUserIds,
    typingByConversation,
    socketStatus,
    loading,
    error,
    messagesLoading,
    loadingMore,
    messagesError,
    sending,
    sendError,
    createLoading,
    createError,
  } = useSelector((state) => state.message);

  const [searchQuery, setSearchQuery] = useState("");
  const [inputText, setInputText] = useState("");
  const [mobileView, setMobileView] = useState(null);
  const effectiveMobileView =
    mobileView ?? (initialConversationId ? "chat" : "list");

  const scrollContainerRef = useRef(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const prevScrollHeightRef = useRef(0);
  const isPrependingRef = useRef(false);
  const lastConvIdRef = useRef(null);

  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);

  const activeConv = useMemo(() => {
    if (!activeConversationId) return null;
    return (
      conversations.find((c) => c.conversationId === activeConversationId) ||
      activeConversation
    );
  }, [conversations, activeConversationId, activeConversation]);

  const activeMessages = useMemo(
    () =>
      activeConversationId
        ? messagesByConversation[activeConversationId] || []
        : [],
    [messagesByConversation, activeConversationId]
  );

  const activePagination = activeConversationId
    ? paginationByConversation[activeConversationId] || {
        hasMore: false,
        nextCursor: null,
      }
    : { hasMore: false, nextCursor: null };

  const activeTypingUsers = activeConversationId
    ? typingByConversation[activeConversationId] || []
    : [];
  const isOtherUserTyping = activeTypingUsers.some(
    (uid) => uid !== currentUserId
  );

  const isOtherOnline = activeConv?.otherUser?.id
    ? onlineSet.has(activeConv.otherUser.id) ||
      Boolean(activeConv.otherUser.isOnline)
    : false;

  const onlineContactsCount = useMemo(
    () =>
      conversations.filter(
        (c) =>
          c.otherUser?.id &&
          (onlineSet.has(c.otherUser.id) || c.otherUser.isOnline)
      ).length,
    [conversations, onlineSet]
  );

  // Sync initial conversation from query/prop
  useEffect(() => {
    if (initialConversationId) {
      dispatch(setActiveConversation(initialConversationId));
    }
  }, [dispatch, initialConversationId]);

  // Ensure conversations are loaded on mount
  useEffect(() => {
    dispatch(fetchConversations());
  }, [dispatch]);

  // Cleanup activeConversation on unmount so global unread badges increment while user is away
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      dispatch(setActiveConversation(null));
    };
  }, [dispatch]);

  // On desktop, auto-select the first conversation once loaded if none is selected
  useEffect(() => {
    if (
      !activeConversationId &&
      !initialConversationId &&
      conversations.length > 0 &&
      typeof window !== "undefined" &&
      window.innerWidth >= 768
    ) {
      dispatch(setActiveConversation(conversations[0]));
    }
  }, [dispatch, activeConversationId, initialConversationId, conversations]);

  // Fetch messages & mark read & join room when active conversation changes
  useEffect(() => {
    if (!activeConversationId) return;

    dispatch(fetchMessages({ conversationId: activeConversationId, limit: 20 }));
    dispatch(markConversationRead(activeConversationId));

    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit("join_conversation", { conversationId: activeConversationId });
    }

    return () => {
      if (socket && socket.connected) {
        socket.emit("leave_conversation", {
          conversationId: activeConversationId,
        });
        if (isTypingRef.current) {
          socket.emit("typing_stop", { conversationId: activeConversationId });
          isTypingRef.current = false;
        }
      }
    };
  }, [dispatch, activeConversationId]);

  // Preserve scroll position when older messages are prepended, or auto-scroll to bottom on new messages / switch
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    if (isPrependingRef.current) {
      const heightDiff = container.scrollHeight - prevScrollHeightRef.current;
      container.scrollTop += heightDiff;
      isPrependingRef.current = false;
      return;
    }

    const switchedConv = lastConvIdRef.current !== activeConversationId;
    if (switchedConv) {
      container.scrollTop = container.scrollHeight;
      lastConvIdRef.current = activeConversationId;
      return;
    }

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const lastMsg = activeMessages[activeMessages.length - 1];
    const isMyLastMsg = lastMsg && lastMsg.senderId === currentUserId;

    if (distanceFromBottom < 180 || isMyLastMsg || isOtherUserTyping) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeMessages, activeConversationId, isOtherUserTyping, currentUserId]);

  // Filter conversations by search query
  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const name = (c.otherUser?.name || "").toLowerCase();
      const title = (c.listing?.title || "").toLowerCase();
      const preview = (c.lastMessage?.body || "").toLowerCase();
      return name.includes(q) || title.includes(q) || preview.includes(q);
    });
  }, [conversations, searchQuery]);

  // Group messages with date dividers
  const messagesWithDividers = useMemo(() => {
    const items = [];
    let lastDateKey = "";

    for (const msg of activeMessages) {
      const dateKey = msg.createdAt ? new Date(msg.createdAt).toDateString() : "";
      if (dateKey && dateKey !== lastDateKey) {
        items.push({
          type: "divider",
          id: `divider-${dateKey}`,
          label: formatDateDivider(msg.createdAt),
        });
        lastDateKey = dateKey;
      }
      items.push({ type: "message", id: msg.id, message: msg });
    }
    return items;
  }, [activeMessages]);

  const handleSelectConversation = (conv) => {
    dispatch(setActiveConversation(conv));
    dispatch(clearCreateError());
    setMobileView("chat");
  };

  const handleLoadOlder = async () => {
    if (
      !activeConversationId ||
      !activePagination.hasMore ||
      !activePagination.nextCursor ||
      loadingMore
    ) {
      return;
    }

    const container = scrollContainerRef.current;
    if (container) {
      prevScrollHeightRef.current = container.scrollHeight;
      isPrependingRef.current = true;
    }

    const action = await dispatch(
      fetchMessages({
        conversationId: activeConversationId,
        limit: 20,
        cursor: activePagination.nextCursor,
        prepend: true,
      })
    );

    if (fetchMessages.rejected.match(action)) {
      isPrependingRef.current = false;
    }
  };

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (
      container.scrollTop < 60 &&
      activePagination.hasMore &&
      !loadingMore &&
      !messagesLoading
    ) {
      handleLoadOlder();
    }
  };

  const emitTypingStop = () => {
    if (!isTypingRef.current || !activeConversationId) return;
    isTypingRef.current = false;
    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit("typing_stop", { conversationId: activeConversationId });
    }
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInputText(value);
    if (sendError) dispatch(clearSendError());

    if (!activeConversationId) return;
    const socket = getSocket();
    if (!socket || !socket.connected) return;

    if (value.trim().length > 0 && !isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit("typing_start", { conversationId: activeConversationId });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop();
    }, 1500);
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeConversationId || sending) return;

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    emitTypingStop();

    const textToRestore = inputText;
    setInputText("");
    textareaRef.current?.focus();

    const action = await dispatch(
      sendMessage({
        conversationId: activeConversationId,
        data: trimmed,
      })
    );

    if (sendMessage.rejected.match(action)) {
      setInputText(textToRestore);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isHostVariant = variant === "host";

  const wrapperClass = isHostVariant
    ? "h-full flex flex-col bg-[#FBFDFE] text-slate-800 font-sans overflow-hidden"
    : "bg-white rounded-2xl sm:rounded-3xl border border-gray-100 shadow-xs overflow-hidden h-[calc(100dvh-9rem)] md:h-[calc(100vh-11rem)] min-h-[420px] max-h-[820px] flex flex-col";

  return (
    <div className={wrapperClass}>
      {/* Host Top Header & Stats */}
      {isHostVariant && (
        <div className="px-4 sm:px-6 pt-5 pb-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shrink-0 bg-white">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
                Messages
              </h1>
              <ConnectionBadge status={socketStatus} />
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
              Real-time conversations with renters across your spaces.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-slate-50 border border-slate-100 px-3.5 py-2 rounded-xl flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Conversations
              </span>
              <span className="text-xs font-black text-slate-900">
                {conversations.length}
              </span>
            </div>
            <div className="bg-[#E9F2FF]/60 border border-[#2B7FFF]/15 px-3.5 py-2 rounded-xl flex items-center gap-2">
              <span className="text-[10px] font-bold text-[#2B7FFF] uppercase tracking-wider">
                Unread
              </span>
              <span className="text-xs font-black text-[#2B7FFF] px-1.5 py-0.5 rounded-full bg-white">
                {totalUnreadCount}
              </span>
            </div>
            <div className="bg-emerald-50/70 border border-emerald-100 px-3.5 py-2 rounded-xl flex items-center gap-2">
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                Online
              </span>
              <span className="text-xs font-black text-emerald-700">
                {onlineContactsCount}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Optional Error Banner for Listing Conversation Creation */}
      {createError && (
        <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2 text-xs text-red-700 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span className="truncate font-medium">{createError}</span>
          </div>
          <button
            type="button"
            onClick={() => dispatch(clearCreateError())}
            className="p-1 rounded-lg hover:bg-red-100 cursor-pointer shrink-0"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* LEFT COLUMN: CONVERSATION INBOX */}
        <aside
          className={`${
            effectiveMobileView === "list" ? "flex" : "hidden"
          } md:flex w-full md:w-80 lg:w-84 border-r border-slate-100 flex-col bg-white shrink-0 min-h-0`}
        >
          {/* Inbox Header */}
          <div className="p-4 border-b border-slate-100 space-y-3 shrink-0">
            {!isHostVariant && (
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-extrabold text-lg text-slate-900">
                      Messages
                    </h1>
                    {totalUnreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#2B7FFF] text-white text-[10px] font-bold">
                        {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Your listing conversations
                  </p>
                </div>
                <ConnectionBadge status={socketStatus} />
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search person, listing, or message..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/30 focus:border-[#2B7FFF] transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Inbox List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
            {loading && conversations.length === 0 ? (
              <div className="p-2 space-y-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="p-3 rounded-2xl flex items-center gap-3 animate-pulse"
                  >
                    <div className="w-10 h-10 rounded-full bg-slate-100 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-100 rounded w-2/3" />
                      <div className="h-2.5 bg-slate-100 rounded w-1/2" />
                      <div className="h-2.5 bg-slate-100 rounded w-5/6" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error && conversations.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-11 h-11 rounded-full bg-red-50 text-red-500 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    Unable to load inbox
                  </h3>
                  <p className="text-xs text-slate-500">{error}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dispatch(fetchConversations())}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2B7FFF] text-white text-xs font-semibold hover:bg-blue-600 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </button>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#E9F2FF] text-[#2B7FFF] flex items-center justify-center">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    {searchQuery ? "No matching conversations" : "No messages yet"}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-[210px]">
                    {searchQuery
                      ? "Try searching with another name or listing title."
                      : isHostVariant
                      ? "When renters message you about a listing, conversations appear here."
                      : "Start a chat directly from any space listing page."}
                  </p>
                </div>
                {!searchQuery && !isHostVariant && (
                  <Link
                    to="/spaces"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2B7FFF] text-white text-xs font-semibold hover:bg-blue-600 transition"
                  >
                    Browse Spaces
                  </Link>
                )}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.conversationId === activeConversationId;
                const convOnline = conv.otherUser?.id
                  ? onlineSet.has(conv.otherUser.id) ||
                    Boolean(conv.otherUser.isOnline)
                  : false;
                const isConvTyping = (
                  typingByConversation[conv.conversationId] || []
                ).some((uid) => uid !== currentUserId);
                const unread = Number(conv.unreadCount) || 0;
                const lastMsg = conv.lastMessage;
                const isMine = lastMsg && lastMsg.senderId === currentUserId;
                const previewText = isConvTyping
                  ? "Typing..."
                  : lastMsg?.body
                  ? `${isMine ? "You: " : ""}${lastMsg.body}`
                  : "No messages yet";

                return (
                  <button
                    key={conv.conversationId}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`w-full text-left p-3 rounded-2xl flex items-start gap-3 transition-all cursor-pointer border ${
                      isActive
                        ? "bg-[#E9F2FF]/80 border-[#2B7FFF]/20 shadow-2xs"
                        : "border-transparent hover:bg-slate-50"
                    }`}
                  >
                    {/* Avatar + Online Dot */}
                    <div className="relative shrink-0 mt-0.5">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs ${getAvatarPalette(
                          conv.otherUser?.id || conv.otherUser?.name
                        )}`}
                      >
                        {getInitials(conv.otherUser?.name)}
                      </div>
                      <span
                        title={convOnline ? "Online" : "Offline"}
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                          convOnline ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                    </div>

                    {/* Text Preview */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4
                          className={`text-xs truncate ${
                            unread > 0
                              ? "font-extrabold text-slate-950"
                              : "font-bold text-slate-800"
                          }`}
                        >
                          {conv.otherUser?.name || "User"}
                        </h4>
                        <span
                          className={`text-[10px] shrink-0 ${
                            unread > 0
                              ? "text-[#2B7FFF] font-bold"
                              : "text-slate-400 font-medium"
                          }`}
                        >
                          {formatListTime(conv.lastMessageAt)}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#2B7FFF] font-medium truncate mt-0.5">
                        {conv.listing?.title || "Storage Space"}
                      </p>

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p
                          className={`text-[11px] truncate flex items-center gap-1 ${
                            isConvTyping
                              ? "text-emerald-600 font-semibold italic"
                              : unread > 0
                              ? "text-slate-900 font-bold"
                              : "text-slate-500 font-medium"
                          }`}
                        >
                          {!isConvTyping && isMine && lastMsg && (
                            lastMsg.readAt ? (
                              <CheckCheck className="w-3.5 h-3.5 text-[#2B7FFF] shrink-0" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )
                          )}
                          <span className="truncate">{previewText}</span>
                        </p>

                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#2B7FFF] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {unread > 99 ? "99+" : unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTER COLUMN: ACTIVE CHAT THREAD */}
        <section
          className={`${
            effectiveMobileView === "chat" ? "flex" : "hidden"
          } md:flex flex-1 flex-col bg-slate-50/50 min-w-0 min-h-0`}
        >
          {createLoading && !activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#2B7FFF]" />
              <p className="text-xs font-semibold text-slate-500">
                Opening listing conversation...
              </p>
            </div>
          ) : activeConv ? (
            <>
              {/* Chat Header */}
              <div className="px-4 sm:px-5 py-3.5 bg-white border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Mobile Back Button */}
                  <button
                    type="button"
                    onClick={() => setMobileView("list")}
                    className="md:hidden p-2 -ml-2 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs ${getAvatarPalette(
                        activeConv.otherUser?.id || activeConv.otherUser?.name
                      )}`}
                    >
                      {getInitials(activeConv.otherUser?.name)}
                    </div>
                    <span
                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                        isOtherOnline ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    />
                  </div>

                  {/* Name & Online Status & Listing */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-sm text-slate-900 truncate">
                        {activeConv.otherUser?.name || "User"}
                      </h2>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          isOtherOnline
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {isOtherUserTyping
                          ? "Typing..."
                          : isOtherOnline
                          ? "Online"
                          : "Offline"}
                      </span>
                    </div>
                    {activeConv.listing?.id ? (
                      <Link
                        to={`/spaces/${activeConv.listing.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2B7FFF] hover:underline truncate max-w-full"
                      >
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {activeConv.listing.title || "View listing"}
                        </span>
                      </Link>
                    ) : (
                      <p className="text-[11px] font-medium text-slate-500 truncate">
                        {activeConv.listing?.title || "Storage Space"}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activeConv.role && (
                    <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg bg-slate-100 text-slate-500">
                      {activeConv.role === "Host" ? "Guest" : "Host"}
                    </span>
                  )}
                  <span className="hidden sm:inline-flex md:hidden">
                    <ConnectionBadge status={socketStatus} />
                  </span>
                </div>
              </div>

              {/* Messages Stream */}
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 min-h-0"
              >
                {/* Load Older Messages (Cursor Pagination) */}
                {activePagination.hasMore && (
                  <div className="flex justify-center pb-2">
                    <button
                      type="button"
                      onClick={handleLoadOlder}
                      disabled={loadingMore}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:border-[#2B7FFF] hover:text-[#2B7FFF] shadow-2xs transition cursor-pointer disabled:opacity-60"
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Loading older...
                        </>
                      ) : (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" />
                          Load older messages
                        </>
                      )}
                    </button>
                  </div>
                )}

                {messagesLoading && activeMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center gap-2.5 text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-[#2B7FFF]" />
                    <p className="text-xs font-medium">Loading messages...</p>
                  </div>
                ) : messagesError && activeMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-3 p-6">
                    <div className="w-11 h-11 rounded-full bg-red-50 text-red-500 flex items-center justify-center">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-slate-900">
                        Failed to load messages
                      </h3>
                      <p className="text-xs text-slate-500 max-w-xs">
                        {messagesError}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch(
                          fetchMessages({
                            conversationId: activeConversationId,
                            limit: 20,
                          })
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2B7FFF] text-white text-xs font-semibold hover:bg-blue-600 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Try again
                    </button>
                  </div>
                ) : activeMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-2.5 p-6">
                    <div className="w-12 h-12 rounded-2xl bg-[#E9F2FF] text-[#2B7FFF] flex items-center justify-center">
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Start the conversation
                    </h3>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Ask about availability, access hours, security, or move-in
                      details for{" "}
                      <span className="font-semibold text-slate-700">
                        {activeConv.listing?.title || "this listing"}
                      </span>
                      .
                    </p>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {messagesWithDividers.map((item) => {
                      if (item.type === "divider") {
                        return (
                          <div
                            key={item.id}
                            className="flex justify-center py-1"
                          >
                            <span className="px-3 py-1 rounded-full bg-slate-200/70 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                              {item.label}
                            </span>
                          </div>
                        );
                      }

                      const msg = item.message;
                      const isMe = msg.senderId === currentUserId;
                      const isRead = Boolean(msg.readAt);

                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.16 }}
                          className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-[13px] shadow-2xs break-words whitespace-pre-wrap ${
                              isMe
                                ? "bg-[#2B7FFF] text-white rounded-br-sm"
                                : "bg-white text-slate-800 border border-slate-100 rounded-bl-sm"
                            }`}
                          >
                            <p className="leading-relaxed">{msg.body}</p>
                            <div
                              className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                                isMe ? "text-blue-100" : "text-slate-400"
                              }`}
                            >
                              <span>{formatMessageTime(msg.createdAt)}</span>
                              {isMe && (
                                <span
                                  className="inline-flex items-center"
                                  title={
                                    isRead
                                      ? `Read at ${formatMessageTime(msg.readAt)}`
                                      : "Sent"
                                  }
                                >
                                  {isRead ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-white" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5 text-blue-200" />
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                )}

                {/* Live Typing Indicator */}
                {isOtherUserTyping && (
                  <div className="flex justify-start">
                    <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5 shadow-2xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />
              </div>

              {/* Send Error Banner */}
              {sendError && (
                <div className="mx-4 mb-2 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2 text-xs text-red-700 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{sendError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch(clearSendError())}
                    className="p-0.5 hover:bg-red-100 rounded cursor-pointer"
                    aria-label="Dismiss send error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={handleSend}
                className="p-3 sm:p-4 bg-white border-t border-slate-100 flex items-end gap-2.5 shrink-0"
              >
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={inputText}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message... (Enter to send)"
                  className="flex-1 resize-none max-h-32 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/30 focus:border-[#2B7FFF] transition-all"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || sending}
                  className="p-3 bg-[#2B7FFF] hover:bg-blue-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded-2xl transition-all shadow-sm cursor-pointer shrink-0 flex items-center justify-center"
                  aria-label="Send message"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#E9F2FF] text-[#2B7FFF] flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Select a conversation
              </h3>
              <p className="text-xs text-slate-500 max-w-xs">
                Choose a thread from the inbox to view message history and reply
                in real time.
              </p>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: CONVERSATION DETAILS (Host Desktop View) */}
        {isHostVariant && activeConv && (
          <aside className="hidden xl:flex w-72 border-l border-slate-100 flex-col bg-white overflow-y-auto shrink-0 p-5 space-y-6">
            {/* Contact Profile */}
            <div className="text-center space-y-2.5 pb-5 border-b border-slate-100">
              <div className="relative inline-block">
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center font-black text-base mx-auto shadow-2xs ${getAvatarPalette(
                    activeConv.otherUser?.id || activeConv.otherUser?.name
                  )}`}
                >
                  {getInitials(activeConv.otherUser?.name)}
                </div>
                <span
                  className={`absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full ring-2 ring-white ${
                    isOtherOnline ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  {activeConv.otherUser?.name || "User"}
                </h4>
                <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                  {activeConv.role === "Host" ? "Renter Inquiry" : "Space Host"}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isOtherOnline
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <Wifi className="w-3 h-3" />
                {isOtherOnline ? "Online now" : "Currently offline"}
              </span>
            </div>

            {/* Contact Info */}
            {activeConv.otherUser?.email && (
              <div className="space-y-2.5">
                <h5 className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Contact Info
                </h5>
                <a
                  href={`mailto:${activeConv.otherUser.email}`}
                  className="flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#2B7FFF] transition truncate"
                >
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate">{activeConv.otherUser.email}</span>
                </a>
              </div>
            )}

            {/* Listing Card */}
            <div className="space-y-2.5">
              <h5 className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Listing
              </h5>
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl space-y-3">
                <div className="flex items-start gap-2">
                  <Building2 className="w-4 h-4 text-[#2B7FFF] shrink-0 mt-0.5" />
                  <p className="text-xs font-bold text-slate-900 leading-snug">
                    {activeConv.listing?.title || "Storage Space"}
                  </p>
                </div>
                {activeConv.listing?.id && (
                  <Link
                    to={`/spaces/${activeConv.listing.id}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#2B7FFF] hover:text-[#2B7FFF] text-[11px] font-bold text-slate-700 transition"
                  >
                    View Listing
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>

            {/* Read Receipt Status Summary */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <h5 className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Thread Info
              </h5>
              <div className="space-y-2 text-[11px] font-medium text-slate-500">
                <div className="flex justify-between">
                  <span>Messages loaded:</span>
                  <span className="font-bold text-slate-800">
                    {activeMessages.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Unread count:</span>
                  <span className="font-bold text-[#2B7FFF]">
                    {activeConv.unreadCount || 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Last activity:</span>
                  <span className="font-bold text-slate-800">
                    {activeConv.lastMessageAt
                      ? formatListTime(activeConv.lastMessageAt)
                      : "New"}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

export default ChatWorkspace;

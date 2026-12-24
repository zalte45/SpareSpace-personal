import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  connectSocket,
  disconnectSocket,
  getSocket,
} from "../lib/socketClient";
import {
  fetchConversations,
  setSocketStatus,
  setOnlineUsers,
  setUserOnline,
  setUserOffline,
  receiveRealtimeMessage,
  applyMessagesRead,
  setUserTyping,
  markConversationRead,
} from "../redux/features/Message/messageSlice";

/**
 * Global hook that manages the authenticated Socket.IO lifecycle,
 * keeps conversations/unread badges synced across Renter and Host views,
 * and cleans up cleanly on logout or unmount.
 */
export function useChatSocket() {
  const dispatch = useDispatch();
  const isLoggedIn = useSelector((state) => state.user.isLoggedIn);
  const currentUserId = useSelector((state) => state.loginInfo.id);
  const activeConversationId = useSelector(
    (state) => state.message.activeConversationId
  );

  // Use refs inside socket event listeners so we don't re-bind listeners on every selection change
  const currentUserIdRef = useRef(currentUserId);
  const activeConvIdRef = useRef(activeConversationId);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    if (!isLoggedIn || !currentUserId) {
      disconnectSocket();
      dispatch(setSocketStatus("disconnected"));
      return;
    }

    // Load initial conversation list and unread count badge globally
    dispatch(fetchConversations());

    dispatch(setSocketStatus("connecting"));
    const socket = connectSocket();

    const handleConnect = () => {
      dispatch(setSocketStatus("connected"));
      // Refresh inbox on reconnect to catch anything missed while offline
      dispatch(fetchConversations());
    };

    const handleDisconnect = () => {
      dispatch(setSocketStatus("disconnected"));
    };

    const handleReconnectAttempt = () => {
      dispatch(setSocketStatus("reconnecting"));
    };

    const handleConnectError = () => {
      dispatch(setSocketStatus("error"));
    };

    const handleOnlineUsers = ({ userIds } = {}) => {
      dispatch(setOnlineUsers(userIds || []));
    };

    const handleUserOnline = ({ userId } = {}) => {
      dispatch(setUserOnline(userId));
    };

    const handleUserOffline = ({ userId } = {}) => {
      dispatch(setUserOffline(userId));
    };

    const handleNewMessage = (payload = {}) => {
      const uid = currentUserIdRef.current;
      const activeId = activeConvIdRef.current;

      dispatch(
        receiveRealtimeMessage({
          ...payload,
          currentUserId: uid,
        })
      );

      // Automatically send read receipt if user is currently viewing this conversation
      if (
        payload.conversationId &&
        payload.conversationId === activeId &&
        payload.message?.senderId &&
        payload.message.senderId !== uid
      ) {
        dispatch(markConversationRead(payload.conversationId));
      }
    };

    const handleMessagesRead = (payload = {}) => {
      dispatch(
        applyMessagesRead({
          ...payload,
          currentUserId: currentUserIdRef.current,
        })
      );
    };

    const handleUserTyping = (payload = {}) => {
      if (payload.userId !== currentUserIdRef.current) {
        dispatch(setUserTyping(payload));
      }
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.io.on("reconnect_attempt", handleReconnectAttempt);
    socket.on("connect_error", handleConnectError);
    socket.on("online_users", handleOnlineUsers);
    socket.on("user_online", handleUserOnline);
    socket.on("user_offline", handleUserOffline);
    socket.on("new_message", handleNewMessage);
    socket.on("messages_read", handleMessagesRead);
    socket.on("user_typing", handleUserTyping);

    if (socket.connected) {
      dispatch(setSocketStatus("connected"));
    }

    return () => {
      const activeSocket = getSocket();
      activeSocket.off("connect", handleConnect);
      activeSocket.off("disconnect", handleDisconnect);
      activeSocket.io.off("reconnect_attempt", handleReconnectAttempt);
      activeSocket.off("connect_error", handleConnectError);
      activeSocket.off("online_users", handleOnlineUsers);
      activeSocket.off("user_online", handleUserOnline);
      activeSocket.off("user_offline", handleUserOffline);
      activeSocket.off("new_message", handleNewMessage);
      activeSocket.off("messages_read", handleMessagesRead);
      activeSocket.off("user_typing", handleUserTyping);
    };
  }, [dispatch, isLoggedIn, currentUserId]);
}

export default useChatSocket;

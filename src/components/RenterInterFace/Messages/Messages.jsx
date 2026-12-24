import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useSearchParams } from "react-router-dom";
import ChatWorkspace from "../../Chat/ChatWorkspace";
import {
  createOrGetConversation,
  setActiveConversation,
} from "../../../redux/features/Message/messageSlice";

const Messages = () => {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();

  const listingIdFromQuery = searchParams.get("listingId");
  const conversationIdFromQuery = searchParams.get("conversationId");

  const [createdConversationId, setCreatedConversationId] = useState(null);
  const handledListingRef = useRef(null);

  const resolvedConversationId =
    conversationIdFromQuery || createdConversationId;

  useEffect(() => {
    if (conversationIdFromQuery) {
      dispatch(setActiveConversation(conversationIdFromQuery));
    }
  }, [dispatch, conversationIdFromQuery]);

  useEffect(() => {
    if (!listingIdFromQuery || handledListingRef.current === listingIdFromQuery) {
      return;
    }
    handledListingRef.current = listingIdFromQuery;

    dispatch(createOrGetConversation(listingIdFromQuery))
      .unwrap()
      .then((res) => {
        const conv = res?.conversation;
        const convId = conv?.conversationId || conv?.id;
        if (convId) {
          setCreatedConversationId(convId);
        }
      })
      .catch(() => {
        // Error is captured in Redux createError and displayed in ChatWorkspace
      })
      .finally(() => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("listingId");
        nextParams.delete("hostId");
        setSearchParams(nextParams, { replace: true });
      });
  }, [dispatch, listingIdFromQuery, searchParams, setSearchParams]);

  return (
    <ChatWorkspace
      variant="renter"
      initialConversationId={resolvedConversationId}
    />
  );
};

export default Messages;

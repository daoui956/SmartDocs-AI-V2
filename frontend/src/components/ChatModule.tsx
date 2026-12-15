import { useEffect, useRef, useState } from "react";

import api, { uploadDocument } from "../services/api";

import {
  FileText,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";

interface DocumentItem {
  id: number;
  filename: string;
  size: number;
  status: string;
  created_at: string;
}

interface ChatMessage {
  role: "user" | "assistant" | "error";
  content: string;
  sources?: string[];
}

interface ChatModuleProps {
  documents: DocumentItem[];
  loading: boolean;
  onReload: () => Promise<void> | void;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ChatModule({
  documents,
  loading,
  onReload,
}: ChatModuleProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const messagesEnd = useRef<HTMLDivElement>(null);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [aiModel, setAiModel] = useState("");

  useEffect(() => {
    async function loadStatus() {
      try {
        const response = await api.get("/chat/status");
        setAiReady(Boolean(response.data.configured));
        setAiModel(response.data.model || "");
      } catch (error) {
        console.error("Could not load chat status:", error);
      }
    }

    loadStatus();
  }, []);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  function toggleDocument(id: number) {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  function selectAll() {
    setSelectedIds(documents.map((doc) => doc.id));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  const selectedDocuments = documents.filter((doc) =>
    selectedIds.includes(doc.id)
  );

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setUploadError("");

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setUploadError("Please select a valid PDF file.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Maximum file size is 10 MB.");
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);

      const result = await uploadDocument(file);

      await onReload();

      if (result?.document?.id) {
        setSelectedIds((previous) =>
          previous.includes(result.document.id)
            ? previous
            : [...previous, result.document.id]
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: `"${file.name}" is uploaded and selected. Ask a question about it.`,
        },
      ]);
    } catch (error: any) {
      console.error("Upload error:", error);

      setUploadError(
        error.response?.data?.detail || "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function sendMessage(event?: React.FormEvent) {
    event?.preventDefault();

    const question = input.trim();

    if (!question || selectedIds.length === 0 || sending) return;

    const history = messages
      .filter((message) => message.role !== "error")
      .map((message) => ({
        role: message.role as "user" | "assistant",
        content: message.content,
      }));

    setMessages((previous) => [
      ...previous,
      { role: "user", content: question },
    ]);
    setInput("");
    setSending(true);

    try {
      const response = await api.post("/chat/messages", {
        document_ids: selectedIds,
        message: question,
        history,
      });

      const skipped: string[] = response.data.skipped_documents || [];

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: response.data.reply,
          sources: response.data.sources,
        },
      ]);

      if (skipped.length > 0) {
        setMessages((previous) => [
          ...previous,
          {
            role: "error",
            content: `No readable text was found in: ${skipped.join(", ")}.`,
          },
        ]);
      }
    } catch (error: any) {
      console.error("Chat error:", error);

      setMessages((previous) => [
        ...previous,
        {
          role: "error",
          content:
            error.response?.data?.detail ||
            "The AI could not answer. Please try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  const canSend = Boolean(input.trim()) && selectedIds.length > 0 && !sending;

  return (
    <div className="module-content">
      <div className="module-heading">
        <span className="eyebrow">AI CHAT</span>

        <h1>Chat with your documents</h1>

        <p>
          Choose one or more of your documents, then ask questions about them.
        </p>
      </div>

      {aiReady === false && (
        <div className="chat-notice">
          <strong>AI is not configured on the server.</strong>
          <span>
            Add AI_API_KEY to backend/.env, then restart the backend.
          </span>
        </div>
      )}

      <div className="chat-layout">
        <aside className="chat-documents">
          <div className="chat-documents-head">
            <strong>My documents</strong>
            <span>{selectedIds.length} selected</span>
          </div>

          <div className="chat-document-actions">
            <button
              type="button"
              className="text-button"
              onClick={selectAll}
              disabled={documents.length === 0}
            >
              Select all
            </button>

            <button
              type="button"
              className="text-button"
              onClick={clearSelection}
              disabled={selectedIds.length === 0}
            >
              Clear
            </button>
          </div>

          <div className="chat-document-list">
            {loading ? (
              <div className="chat-list-loading">
                <Loader2 size={20} className="spin" />
                <span>Loading documents...</span>
              </div>
            ) : documents.length === 0 ? (
              <div className="chat-list-loading">
                <FileText size={20} />
                <span>No documents yet.</span>
              </div>
            ) : (
              documents.map((doc) => {
                const selected = selectedIds.includes(doc.id);

                return (
                  <label
                    key={doc.id}
                    className={`chat-document ${selected ? "selected" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleDocument(doc.id)}
                    />

                    <FileText size={17} />

                    <span className="chat-document-text">
                      <strong>{doc.filename}</strong>
                      <small>{formatSize(doc.size)}</small>
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <input
            ref={fileInput}
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={handleUpload}
          />

          <button
            type="button"
            className="secondary-button chat-upload-button"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <>
                <Loader2 size={16} className="spin" />
                Uploading...
              </>
            ) : (
              <>
                <UploadCloud size={16} />
                Upload PDF to chat
              </>
            )}
          </button>

          {uploadError && <p className="chat-upload-error">{uploadError}</p>}
        </aside>

        <section className="chat-panel">
          <div className="chat-selected-bar">
            {selectedDocuments.length === 0 ? (
              <span className="chat-selected-empty">
                No documents selected
              </span>
            ) : (
              selectedDocuments.map((doc) => (
                <span className="chat-chip" key={doc.id}>
                  <FileText size={13} />
                  <span>{doc.filename}</span>
                  <button
                    type="button"
                    onClick={() => toggleDocument(doc.id)}
                    aria-label={`Remove ${doc.filename}`}
                  >
                    <X size={13} />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="chat-messages">
            {messages.length === 0 ? (
              <div className="chat-empty">
                <div className="empty-icon">
                  <MessageSquare size={28} />
                </div>

                <h3>Start a conversation</h3>

                <p>
                  Select one or more documents on the left. Then ask a
                  question such as "What is this document about?".
                </p>
              </div>
            ) : (
              messages.map((message, index) => (
                <div
                  key={index}
                  className={`chat-bubble chat-bubble-${message.role}`}
                >
                  {message.role === "assistant" && (
                    <div className="chat-bubble-label">
                      <Sparkles size={13} />
                      SmartDocs AI
                      {aiModel && <span>{aiModel}</span>}
                    </div>
                  )}

                  <p>{message.content}</p>

                  {message.sources && message.sources.length > 0 && (
                    <div className="chat-sources">
                      Sources: {message.sources.join(", ")}
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="chat-bubble chat-bubble-assistant">
                <div className="chat-bubble-label">
                  <Sparkles size={13} />
                  SmartDocs AI
                </div>

                <p className="chat-thinking">
                  <Loader2 size={15} className="spin" />
                  Reading your documents...
                </p>
              </div>
            )}

            <div ref={messagesEnd} />
          </div>

          <form className="chat-input" onSubmit={sendMessage}>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                selectedIds.length === 0
                  ? "Select a document first..."
                  : "Ask a question about your documents..."
              }
              rows={2}
              disabled={selectedIds.length === 0 || sending}
            />

            <button
              type="submit"
              className="primary-button chat-send-button"
              disabled={!canSend}
              aria-label="Send message"
            >
              {sending ? (
                <Loader2 size={17} className="spin" />
              ) : (
                <Send size={17} />
              )}
            </button>
          </form>

          <span className="chat-hint">
            Enter to send · Shift + Enter for a new line
          </span>
        </section>
      </div>
    </div>
  );
}

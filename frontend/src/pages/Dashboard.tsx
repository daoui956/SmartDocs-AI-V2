
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import api, { uploadDocument } from "../services/api";
import ChatModule from "../components/ChatModule";

import {
  LayoutDashboard,
  Files,
  UploadCloud,
  Search,
  MessageSquare,
  History,
  Settings,
  LogOut,
  Bell,
  Plus,
  FileText,
  Database,
  Sparkles,
  ArrowUpRight,
  Menu,
  X,
  Trash2,
  Loader2,
} from "lucide-react";

interface DocumentItem {
  id: number;
  filename: string;
  size: number;
  status: string;
  created_at: string;
}

const menuItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "documents", label: "My Documents", icon: Files },
  { id: "upload", label: "Upload PDF", icon: UploadCloud },
  { id: "search", label: "AI Search", icon: Search },
  { id: "chat", label: "AI Chat", icon: MessageSquare },
  { id: "history", label: "Search History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);

  const [activePage, setActivePage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [selectedFile, setSelectedFile] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState(false);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Logout
  function logout() {
    sessionStorage.removeItem("access_token");
    navigate("/login");
  }

  // Load documents from backend
  async function loadDocuments() {
    try {
      setLoadingDocuments(true);

      const response = await api.get("/documents/");

      setDocuments(response.data);
    } catch (error: any) {
      console.error("Could not load documents:", error);

      if (error.response?.status === 401) {
        sessionStorage.removeItem("access_token");
        navigate("/login");
      }
    } finally {
      setLoadingDocuments(false);
    }
  }

  // Load documents when dashboard opens
  useEffect(() => {
    loadDocuments();
  }, []);

  // Upload PDF
  async function handleFile(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setUploadMessage("");
    setUploadError(false);
    setSelectedFile("");

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setUploadMessage("Please select a valid PDF file.");
      setUploadError(true);
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadMessage("Maximum file size is 10 MB.");
      setUploadError(true);
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);

      const result = await uploadDocument(file);

      setSelectedFile(file.name);
      setUploadMessage(
        result.message || "PDF uploaded successfully!"
      );

      setUploadError(false);

      await loadDocuments();
    } catch (error: any) {
      console.error("Upload error:", error);

      setUploadError(true);
      setUploadMessage(
        error.response?.data?.detail || "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  // Delete document
  async function deleteDocument(documentId: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {
      setDeletingId(documentId);

      await api.delete(`/documents/${documentId}`);

      setDocuments((previous) =>
        previous.filter((doc) => doc.id !== documentId)
      );
    } catch (error: any) {
      console.error("Delete error:", error);

      alert(
        error.response?.data?.detail ||
        "Could not delete this document."
      );
    } finally {
      setDeletingId(null);
    }
  }

  // Navigation
  function selectPage(page: string) {
    setActivePage(page);
    setSidebarOpen(false);

    if (page === "documents" || page === "chat") {
      loadDocuments();
    }
  }

  const activeItem = menuItems.find(
    (item) => item.id === activePage
  );

  const indexedDocuments = documents.filter(
    (doc) => doc.status === "indexed"
  ).length;

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString();
  }

  return (
    <div className="app-layout">

      {/* SIDEBAR */}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Sparkles size={22} />
          </div>

          <span>
            SmartDocs<span className="brand-blue">AI</span>
          </span>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${
                  activePage === item.id ? "active" : ""
                }`}
                onClick={() => selectPage(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <Sparkles size={18} />
            </div>

            <strong>AI-powered workspace</strong>

            <p>
              Your documents, smarter and easier to understand.
            </p>
          </div>

          <button
            className="logout sidebar-logout"
            onClick={logout}
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOPBAR */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={23} />
            </button>

            <div>
              <span className="breadcrumb">Workspace / </span>
              <strong>{activeItem?.label || "Dashboard"}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <button
              className="icon-button"
              aria-label="Notifications"
            >
              <Bell size={19} />
              <span className="notification-dot" />
            </button>

            <div className="user-avatar">U</div>
          </div>
        </header>

        {/* DASHBOARD PAGE */}
        {activePage === "dashboard" ? (
          <div className="dashboard-content">

            <section className="welcome-section">
              <div>
                <div className="eyebrow">
                  <Sparkles size={15} />
                  YOUR AI WORKSPACE
                </div>

                <h1>
                  Welcome to <span>SmartDocs AI.</span>
                </h1>

                <p>
                  Manage your documents, discover insights,
                  and get answers with artificial intelligence.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={() => selectPage("upload")}
              >
                <Plus size={19} />
                Upload document
              </button>
            </section>

            {/* STATISTICS */}
            <section className="stats-grid">

              <article className="stat-card">
                <div className="stat-top">
                  <div className="stat-icon blue-icon">
                    <Files size={21} />
                  </div>

                  <span className="stat-label">DOCUMENTS</span>
                </div>

                <h2>{documents.length}</h2>
                <p>Total uploaded documents</p>
              </article>

              <article className="stat-card">
                <div className="stat-top">
                  <div className="stat-icon green-icon">
                    <Database size={21} />
                  </div>

                  <span className="stat-label">INDEXED</span>
                </div>

                <h2>{indexedDocuments}</h2>
                <p>Documents ready for AI search</p>
              </article>

              <article className="stat-card">
                <div className="stat-top">
                  <div className="stat-icon purple-icon">
                    <Search size={21} />
                  </div>

                  <span className="stat-label">SEARCHES</span>
                </div>

                <h2>0</h2>
                <p>Total searches performed</p>
              </article>

            </section>

            {/* QUICK ACTIONS */}
            <section className="section-block">
              <div className="section-heading">
                <div>
                  <h2>Quick actions</h2>
                  <p>What would you like to do today?</p>
                </div>
              </div>

              <div className="actions-grid">

                <button
                  className="action-card"
                  onClick={() => selectPage("upload")}
                >
                  <div className="action-icon blue-icon">
                    <UploadCloud size={23} />
                  </div>

                  <div>
                    <h3>Upload PDF</h3>
                    <p>Add a new document to your workspace.</p>
                  </div>

                  <ArrowUpRight
                    size={19}
                    className="action-arrow"
                  />
                </button>

                <button
                  className="action-card"
                  onClick={() => selectPage("search")}
                >
                  <div className="action-icon purple-icon">
                    <Search size={23} />
                  </div>

                  <div>
                    <h3>AI Search</h3>
                    <p>Find information inside your documents.</p>
                  </div>

                  <ArrowUpRight
                    size={19}
                    className="action-arrow"
                  />
                </button>

                <button
                  className="action-card"
                  onClick={() => selectPage("chat")}
                >
                  <div className="action-icon green-icon">
                    <MessageSquare size={23} />
                  </div>

                  <div>
                    <h3>AI Chat</h3>
                    <p>Ask questions about your documents.</p>
                  </div>

                  <ArrowUpRight
                    size={19}
                    className="action-arrow"
                  />
                </button>

              </div>
            </section>

            {/* RECENT DOCUMENTS */}
            <section className="section-block recent-section">
              <div className="section-heading">
                <div>
                  <h2>Recent documents</h2>
                  <p>Your latest uploaded files.</p>
                </div>

                <button
                  className="text-button"
                  onClick={() => selectPage("documents")}
                >
                  View all <ArrowUpRight size={16} />
                </button>
              </div>

              {documents.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <FileText size={30} />
                  </div>

                  <h3>No documents yet</h3>

                  <p>
                    Upload your first PDF to start building
                    your intelligent document workspace.
                  </p>

                  <button
                    className="secondary-button"
                    onClick={() => selectPage("upload")}
                  >
                    <UploadCloud size={17} />
                    Upload your first PDF
                  </button>
                </div>
              ) : (
                <div className="documents-list">
                  {documents.slice(0, 5).map((doc) => (
                    <div className="document-row" key={doc.id}>
                      <FileText size={22} />

                      <div>
                        <strong>{doc.filename}</strong>
                        <p>
                          {formatSize(doc.size)} · {formatDate(doc.created_at)}
                        </p>
                      </div>

                      <span className="document-status">
                        {doc.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <footer className="dashboard-footer">
              SmartDocs AI · Intelligent Document Search Platform
            </footer>
          </div>

        ) : activePage === "upload" ? (

          /* UPLOAD PAGE */
          <div className="module-content">
            <div className="module-heading">
              <span className="eyebrow">DOCUMENT MANAGEMENT</span>

              <h1>Upload documents</h1>

              <p>
                Add PDF documents to your SmartDocs workspace.
              </p>
            </div>

            <div className="upload-panel">
              <div className="upload-large-icon">
                <UploadCloud size={34} />
              </div>

              <h2>Upload your PDF</h2>

              <p>Select a PDF document from your computer.</p>

              <input
                ref={fileInput}
                type="file"
                accept=".pdf,application/pdf"
                hidden
                onChange={handleFile}
              />

              <button
                className="primary-button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <>
                    <Loader2 size={18} className="spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Plus size={18} />
                    Choose PDF file
                  </>
                )}
              </button>

              {uploading && (
                <p className="selected-file">
                  Please wait while your PDF is uploading...
                </p>
              )}

              {selectedFile && (
                <p className="selected-file">
                  Selected: {selectedFile}
                </p>
              )}

              {uploadMessage && (
                <p
                  className={
                    uploadError ? "upload-error" : "upload-success"
                  }
                  role="status"
                >
                  {uploadMessage}
                </p>
              )}

              <span className="upload-note">
                PDF files only. Maximum file size: 10 MB.
              </span>
            </div>
          </div>

        ) : activePage === "documents" ? (

          /* MY DOCUMENTS PAGE */
          <div className="module-content">
            <div className="module-heading">
              <span className="eyebrow">DOCUMENT MANAGEMENT</span>

              <h1>My Documents</h1>

              <p>
                Manage all your uploaded PDF documents.
              </p>
            </div>

            <div className="documents-list">
              {loadingDocuments ? (
                <div className="empty-state">
                  <Loader2 size={30} className="spin" />
                  <p>Loading documents...</p>
                </div>
              ) : documents.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <FileText size={30} />
                  </div>

                  <h3>No documents yet</h3>

                  <p>Upload a PDF to see it here.</p>

                  <button
                    className="secondary-button"
                    onClick={() => selectPage("upload")}
                  >
                    <UploadCloud size={17} />
                    Upload PDF
                  </button>
                </div>
              ) : (
                documents.map((doc) => (
                  <div className="document-row" key={doc.id}>
                    <FileText size={23} />

                    <div className="document-info">
                      <strong>{doc.filename}</strong>

                      <p>
                        {formatSize(doc.size)} · {formatDate(doc.created_at)}
                      </p>
                    </div>

                    <span className="document-status">
                      {doc.status}
                    </span>

                    <button
                      className="delete-document-button"
                      onClick={() => deleteDocument(doc.id)}
                      disabled={deletingId === doc.id}
                      aria-label="Delete document"
                    >
                      {deletingId === doc.id ? (
                        <Loader2 size={18} className="spin" />
                      ) : (
                        <Trash2 size={18} />
                      )}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

        ) : activePage === "chat" ? (

          /* AI CHAT PAGE */
          <ChatModule
            documents={documents}
            loading={loadingDocuments}
            onReload={loadDocuments}
          />

        ) : (

          /* OTHER MODULES */
          <div className="module-content">
            <div className="module-heading">
              <span className="eyebrow">SMARTDOCS WORKSPACE</span>

              <h1>{activeItem?.label}</h1>

              <p>
                This section is being prepared for the next
                development stage.
              </p>
            </div>

            <div className="coming-soon">
              <div className="empty-icon">
                {activeItem && <activeItem.icon size={30} />}
              </div>

              <h2>{activeItem?.label} module</h2>

              <p>
                This feature will be connected to the backend
                services as development progresses.
              </p>

              <button
                className="secondary-button"
                onClick={() => selectPage("dashboard")}
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

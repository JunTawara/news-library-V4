import { useState, useEffect, useCallback } from "react";

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL;
const SUPABASE_KEY = process.env.REACT_APP_SUPABASE_KEY;

async function supabase(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: options.prefer || '',
      ...options.headers,
    },
  });
  if (!res.ok) throw new Error(await res.text());
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}



const TAGS = ["未読", "ビジネス", "採用", "マーケ", "思考", "本", "経済", "趣味"];
const TAG_COLORS = {
  未読:     { bg: "#f0f0f0", text: "#666" },
  ビジネス: { bg: "#fff8e1", text: "#d68910" },
  採用:     { bg: "#fce4ec", text: "#c0392b" },
  マーケ:   { bg: "#e8f5e9", text: "#1e8449" },
  思考:     { bg: "#e3f2fd", text: "#1a6ea8" },
  本:       { bg: "#f3e5f5", text: "#7d3c98" },
  経済:     { bg: "#e8eaf6", text: "#2e4fa3" },
  趣味:     { bg: "#fff3e0", text: "#c0770a" },
};

export default function App() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterTag, setFilterTag] = useState("すべて");
  const [editingId, setEditingId] = useState(null);
  const [editMemo, setEditMemo] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [addingNew, setAddingNew] = useState(false);
  const [newUrl, setNewUrl] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [toast, setToast] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const fetchArticles = useCallback(async () => {
    try {
      setLoading(true);
      const data = await supabase('/articles?order=saved_at.desc,created_at.desc&select=*');
      setArticles(data.map(a => ({
        id: a.id,
        url: a.url,
        title: a.title,
        source: a.source,
        savedAt: a.saved_at,
        memo: a.memo || '',
        tag: a.tag || '未読',
      })));
    } catch (e) {
      showToast('データの読み込みに失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArticles();
    // 30秒ごとに自動更新（LINE botで追加されたものを反映）
    const interval = setInterval(fetchArticles, 30000);
    return () => clearInterval(interval);
  }, [fetchArticles]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const startEdit = (a) => {
    setEditingId(a.id);
    setEditMemo(a.memo);
    setEditDate(a.savedAt);
    setEditTitle(a.title);
  };

  const saveEdit = async (id) => {
    try {
      await supabase(`/articles?id=eq.${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ memo: editMemo, saved_at: editDate, title: editTitle }),
      });
      setArticles((prev) =>
        prev.map((a) => a.id === id ? { ...a, memo: editMemo, savedAt: editDate, title: editTitle } : a)
      );
      setEditingId(null);
      showToast("保存しました ✓");
    } catch {
      showToast("保存に失敗しました");
    }
  };

  const updateTag = async (id, tag) => {
    try {
      await supabase(`/articles?id=eq.${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ tag }),
      });
      setArticles((prev) => prev.map((a) => a.id === id ? { ...a, tag } : a));
    } catch {
      showToast("更新に失敗しました");
    }
  };

  const deleteArticle = async (id) => {
    try {
      await supabase(`/articles?id=eq.${id}`, { method: 'DELETE' });
      setArticles((prev) => prev.filter((a) => a.id !== id));
      setExpandedId(null);
      showToast("削除しました");
    } catch {
      showToast("削除に失敗しました");
    }
  };

  const addArticle = async () => {
    if (!newUrl.trim()) return;
    const normalized = newUrl.trim();
    if (articles.some((a) => a.url === normalized)) {
      showToast("同じURLが既に登録されています");
      return;
    }
    let source = "Web";
    let title = newTitle.trim() || "タイトル未設定";
    try {
      if (normalized.includes("x.com") || normalized.includes("twitter.com")) {
        source = "X (Twitter)";
        const m = normalized.match(/x[.]com\/([^/]+)\/status/);
        if (m && !newTitle.trim()) title = `@${m[1]} のポスト`;
      } else {
        source = new URL(normalized.startsWith("http") ? normalized : "https://" + normalized).hostname;
      }
    } catch {}
    try {
      const data = await supabase('/articles', {
        method: 'POST',
        prefer: 'return=representation',
        body: JSON.stringify({
          url: normalized,
          title,
          source,
          saved_at: new Date().toISOString().split("T")[0],
          memo: "",
          tag: "未読",
        }),
      });
      const newItem = {
        id: data[0].id,
        url: data[0].url,
        title: data[0].title,
        source: data[0].source,
        savedAt: data[0].saved_at,
        memo: data[0].memo || "",
        tag: data[0].tag || "未読",
      };
      setArticles((prev) => [newItem, ...prev]);
      setNewUrl("");
      setNewTitle("");
      setAddingNew(false);
      showToast("追加しました ✓");
    } catch {
      showToast("追加に失敗しました（重複の可能性あり）");
    }
  };

  const filtered = filterTag === "すべて" ? articles : articles.filter((a) => a.tag === filterTag);

  if (loading && articles.length === 0) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100dvh", flexDirection: "column", gap: 16, background: "#f5f4f0" }}>
        <div style={{ fontSize: 32 }}>📰</div>
        <div style={{ fontSize: 15, color: "#888" }}>読み込み中...</div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'Hiragino Sans', 'Noto Sans JP', sans-serif", minHeight: "100dvh", background: "#f5f4f0", color: "#1a1a1a", paddingBottom: 100 }}>

      {/* Header */}
      <div style={{ background: "#1a1a2e", padding: "env(safe-area-inset-top) 0 0", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 2px 12px rgba(0,0,0,0.3)" }}>
        <div style={{ padding: "14px 16px 10px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: 3, color: "#7f8fa6", textTransform: "uppercase" }}>My Reading</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#fff", letterSpacing: -0.5 }}>📰 記事ライブラリ</div>
          </div>
          <button
            onClick={() => setAddingNew(!addingNew)}
            style={{ background: "#e74c3c", color: "#fff", border: "none", borderRadius: 24, padding: "10px 18px", fontWeight: 700, fontSize: 15, cursor: "pointer", boxShadow: "0 2px 8px rgba(231,76,60,0.4)" }}
          >
            ＋ 追加
          </button>
        </div>

        {/* Filter tabs */}
        <div style={{ overflowX: "auto", display: "flex", gap: 6, padding: "0 16px 12px", scrollbarWidth: "none" }}>
          {["すべて", ...TAGS].map((t) => {
            const count = t === "すべて" ? articles.length : articles.filter((a) => a.tag === t).length;
            const active = filterTag === t;
            return (
              <button
                key={t}
                onClick={() => setFilterTag(t)}
                style={{
                  flexShrink: 0,
                  padding: "5px 12px",
                  borderRadius: 20,
                  border: active ? "none" : "1.5px solid rgba(255,255,255,0.15)",
                  background: active ? "#fff" : "rgba(255,255,255,0.07)",
                  color: active ? "#1a1a2e" : "rgba(255,255,255,0.7)",
                  fontWeight: active ? 700 : 400,
                  fontSize: 13,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {t} {count > 0 && <span style={{ opacity: 0.6, fontSize: 11 }}>{count}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Add panel */}
      {addingNew && (
        <div style={{ background: "#fff", borderBottom: "1px solid #eee", padding: "16px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#999", marginBottom: 10, letterSpacing: 1 }}>新しい記事を追加</div>
          <input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="URL を貼り付け"
            style={mobileInput}
            autoFocus
          />
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="タイトル（省略可）"
            style={{ ...mobileInput, marginTop: 8 }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button onClick={addArticle} style={{ flex: 1, ...btnPrimary, padding: "13px" }}>保存する</button>
            <button onClick={() => setAddingNew(false)} style={{ ...btnSecondary, padding: "13px 18px" }}>✕</button>
          </div>
        </div>
      )}

      {/* Cards */}
      <div style={{ padding: "12px 12px 0" }}>
        {filtered.length === 0 && (
          <div style={{ textAlign: "center", color: "#bbb", padding: "60px 0", fontSize: 15 }}>記事がありません</div>
        )}
        {filtered.map((article) => {
          const isEditing = editingId === article.id;
          const isExpanded = expandedId === article.id;
          const tagColor = TAG_COLORS[article.tag] || TAG_COLORS["未読"];

          return (
            <div
              key={article.id}
              style={{
                background: "#fff",
                borderRadius: 14,
                marginBottom: 10,
                boxShadow: isExpanded ? "0 4px 20px rgba(0,0,0,0.1)" : "0 1px 4px rgba(0,0,0,0.06)",
                border: isEditing ? "2px solid #1a1a2e" : "1.5px solid #ebebeb",
                overflow: "hidden",
                transition: "box-shadow 0.2s",
              }}
            >
              {/* Card top row */}
              <div
                style={{ padding: "14px 14px 10px", cursor: "pointer" }}
                onClick={() => !isEditing && setExpandedId(isExpanded ? null : article.id)}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.4, marginBottom: 4 }}>{article.title}</div>
                    <div style={{ fontSize: 11, color: "#aaa" }}>{article.source} · {article.savedAt}</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
                    <span style={{ background: tagColor.bg, color: tagColor.text, borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 700 }}>
                      {article.tag}
                    </span>
                    <span style={{ fontSize: 16, color: "#ccc" }}>{isExpanded ? "▲" : "▼"}</span>
                  </div>
                </div>
                {article.memo && !isExpanded && (
                  <div style={{ fontSize: 12, color: "#888", marginTop: 6, lineHeight: 1.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    💬 {article.memo}
                  </div>
                )}
              </div>

              {/* Expanded content */}
              {(isExpanded || isEditing) && (
                <div style={{ borderTop: "1px solid #f0f0f0", padding: "14px" }}>
                  {/* Tag selector */}
                  {!isEditing && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 11, color: "#aaa", marginBottom: 6 }}>タグ</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {TAGS.map((t) => {
                          const tc = TAG_COLORS[t];
                          return (
                            <button
                              key={t}
                              onClick={() => updateTag(article.id, t)}
                              style={{
                                background: article.tag === t ? tc.text : tc.bg,
                                color: article.tag === t ? "#fff" : tc.text,
                                border: "none",
                                borderRadius: 20,
                                padding: "5px 12px",
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Edit mode */}
                  {isEditing ? (
                    <>
                      <div style={{ marginBottom: 8 }}>
                        <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4 }}>タイトル</div>
                        <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} style={mobileInput} />
                      </div>
                      <div style={{ marginBottom: 8 }}>
                        <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4 }}>保存日</div>
                        <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} style={mobileInput} />
                      </div>
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4 }}>感想・メモ</div>
                        <textarea
                          value={editMemo}
                          onChange={(e) => setEditMemo(e.target.value)}
                          placeholder="感想や気づきを書いておく..."
                          rows={4}
                          style={{ ...mobileInput, resize: "vertical" }}
                        />
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => saveEdit(article.id)} style={{ flex: 1, ...btnPrimary, padding: "13px" }}>💾 保存</button>
                        <button onClick={() => setEditingId(null)} style={{ ...btnSecondary, padding: "13px 16px" }}>キャンセル</button>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Memo display */}
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4 }}>感想・メモ</div>
                        <div
                          style={{
                            fontSize: 14,
                            color: article.memo ? "#333" : "#ccc",
                            background: "#fafafa",
                            borderRadius: 8,
                            padding: "10px 12px",
                            border: "1.5px dashed #e8e8e8",
                            lineHeight: 1.6,
                            cursor: "pointer",
                            minHeight: 44,
                          }}
                          onClick={() => startEdit(article)}
                        >
                          {article.memo || "タップして感想を追加..."}
                        </div>
                      </div>

                      {/* Actions */}
                      <div style={{ display: "flex", gap: 8 }}>
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ flex: 1, ...btnPrimary, padding: "12px", textAlign: "center", textDecoration: "none", display: "block" }}
                        >
                          🔗 記事を開く
                        </a>
                        <button onClick={() => startEdit(article)} style={{ ...btnSecondary, padding: "12px 14px" }}>✏️</button>
                        <button
                          onClick={() => deleteArticle(article.id)}
                          style={{ ...btnSecondary, padding: "12px 14px", color: "#c0392b" }}
                        >
                          🗑
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed",
          bottom: "calc(24px + env(safe-area-inset-bottom))",
          left: "50%",
          transform: "translateX(-50%)",
          background: "#1a1a2e",
          color: "#fff",
          padding: "12px 24px",
          borderRadius: 24,
          fontSize: 14,
          fontWeight: 600,
          boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
          zIndex: 999,
          whiteSpace: "nowrap",
          animation: "toastIn 0.25s ease",
        }}>
          {toast}
        </div>
      )}

      <style>{`
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        body { margin: 0; }
        ::-webkit-scrollbar { display: none; }
        @keyframes toastIn {
          from { opacity: 0; transform: translateX(-50%) translateY(12px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `}</style>
    </div>
  );
}

const mobileInput = {
  width: "100%",
  border: "1.5px solid #e8e8e8",
  borderRadius: 10,
  padding: "12px 14px",
  fontSize: 15,
  fontFamily: "inherit",
  outline: "none",
  background: "#fafafa",
  WebkitAppearance: "none",
};

const btnPrimary = {
  background: "#1a1a2e",
  color: "#fff",
  border: "none",
  borderRadius: 10,
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
};

const btnSecondary = {
  background: "#f0f0f0",
  color: "#555",
  border: "none",
  borderRadius: 10,
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
};

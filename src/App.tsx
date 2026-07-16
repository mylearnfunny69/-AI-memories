import React, { useState, useEffect } from 'react';
import { Sparkles, Save, LogIn, LogOut, FileCode, CheckCircle, RefreshCw, AlertTriangle, BookOpen, Download } from 'lucide-react';
import { initAuth, googleSignIn, logout } from './lib/firebase';
import { Chapter, SourceSnippet, MemoirProject } from './types';
import SourcePanel from './components/SourcePanel';
import OutlinePanel from './components/OutlinePanel';
import EditorialWorkspace from './components/EditorialWorkspace';
import { User } from 'firebase/auth';

const DEFAULT_PROJECT_ID = 'memoir-project-primary';

const defaultChapters: Chapter[] = [
  {
    id: 'chap-1',
    title: 'The Phosphor Screen',
    description: 'Early memories of digital discovery. Weaving in early emails and design documents about the first terminal designs.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
  {
    id: 'chap-2',
    title: 'Syntax Error',
    description: 'The struggles of building early software networks, the late-night debug sessions, and the emotional stress visible in team emails.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
  {
    id: 'chap-3',
    title: 'Silent Commits',
    description: 'A deep dive into code comments from the mid-career pivot. The code as silent witness to personal changes.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
  {
    id: 'chap-4',
    title: 'The Pivot Protocol',
    description: 'Forks in the road. Major transitions represented in files and documents, leaving legacy architectures behind.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
  {
    id: 'chap-5',
    title: 'Ghost in the Outbox',
    description: 'Unsent sentiments. Analyzing the tone shifts in outgoing mail and personal journaling files.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
  {
    id: 'chap-6',
    title: 'Refactoring the Ego',
    description: 'Weeding out what no longer fits. Simplifying life and system architectures down to their purest forms.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
  {
    id: 'chap-7',
    title: 'Cherry5000 ZOS',
    description: 'Designing the final website protocol. Creating a minimalist legacy workspace that streamlines all memories.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
  {
    id: 'chap-8',
    title: 'The Final Deploy',
    description: 'Completing the 80-page arc. Looking forward with a streamlined, clear vision of tech and humanity in unison.',
    targetPages: 10,
    wordCount: 0,
    content: '',
    snippets: [],
    status: 'draft',
  },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);

  // Memoir Project state
  const [project, setProject] = useState<MemoirProject>({
    id: DEFAULT_PROJECT_ID,
    title: 'The Crimson Slate',
    author: 'Me',
    targetPagesMax: 80,
    chapters: defaultChapters,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // Snippets global pool (all sync'd clips live here)
  const [snippets, setSnippets] = useState<SourceSnippet[]>([]);
  const [activeChapterId, setActiveChapterId] = useState<string | null>('chap-1');
  const [savingToServer, setSavingToServer] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // AI loading triggers
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isSuggestingOutline, setIsSuggestingOutline] = useState(false);

  // Initialize Firebase authentication and state listeners
  useEffect(() => {
    initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setIsAuthenticated(true);
        setLoadingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setIsAuthenticated(false);
        setLoadingAuth(false);
      }
    );
  }, []);

  // Fetch / load project drafts from server filesystem on startup
  useEffect(() => {
    const loadDrafts = async () => {
      try {
        const res = await fetch('/api/editorial/load');
        if (res.ok) {
          const data = await res.json();
          if (data.projects && data.projects.length > 0) {
            // Find our primary project
            const found = data.projects.find((p: any) => p.id === DEFAULT_PROJECT_ID);
            if (found) {
              setProject(found);
              // Extract unique snippets from all chapters to rebuild snippets pool
              const uniqueSnippets: SourceSnippet[] = [];
              found.chapters.forEach((chap: Chapter) => {
                chap.snippets.forEach(snip => {
                  if (!uniqueSnippets.some(s => s.id === snip.id)) {
                    uniqueSnippets.push(snip);
                  }
                });
              });
              setSnippets(uniqueSnippets);
              if (found.chapters.length > 0) {
                setActiveChapterId(found.chapters[0].id);
              }
            }
          }
        }
      } catch (err) {
        console.error('Failed to load project from server:', err);
      }
    };
    loadDrafts();
  }, []);

  // Sync to database server helper
  const saveProjectToServer = async (targetProject: MemoirProject) => {
    setSavingToServer(true);
    setSaveMessage(null);
    try {
      const res = await fetch('/api/editorial/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: targetProject }),
      });
      if (res.ok) {
        setSaveMessage('Manuscript saved securely.');
        setTimeout(() => setSaveMessage(null), 3000);
      } else {
        throw new Error('Server reject');
      }
    } catch (e) {
      setSaveMessage('Error syncing to server.');
      setTimeout(() => setSaveMessage(null), 3000);
    } finally {
      setSavingToServer(false);
    }
  };

  // Google sign in trigger
  const handleLogin = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setIsAuthenticated(true);
      }
    } catch (err) {
      console.error('Login failed', err);
    }
  };

  // Google sign out trigger
  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setIsAuthenticated(false);
  };

  // Add Source Snippet to global pool
  const handleAddSnippet = (raw: Omit<SourceSnippet, 'id'>) => {
    const newSnippet: SourceSnippet = {
      ...raw,
      id: `snip-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    };
    setSnippets(prev => [newSnippet, ...prev]);
  };

  // Delete Snippet from global pool and remove from any chapters it is assigned to
  const handleDeleteSnippet = (id: string) => {
    setSnippets(prev => prev.filter(s => s.id !== id));
    setProject(prev => {
      const updatedChapters = prev.chapters.map(chap => ({
        ...chap,
        snippets: chap.snippets.filter(s => s.id !== id),
      }));
      const updated = { ...prev, chapters: updatedChapters, updatedAt: new Date().toISOString() };
      saveProjectToServer(updated);
      return updated;
    });
  };

  // Chapter Slot manipulation
  const handleAddChapterSlot = () => {
    const newChapter: Chapter = {
      id: `chap-${Date.now()}`,
      title: 'New Narrative Segment',
      description: 'Describe the milestone or timeline focus.',
      targetPages: 10,
      wordCount: 0,
      content: '',
      snippets: [],
      status: 'draft',
    };
    setProject(prev => {
      const updated = {
        ...prev,
        chapters: [...prev.chapters, newChapter],
        updatedAt: new Date().toISOString(),
      };
      saveProjectToServer(updated);
      return updated;
    });
  };

  const handleDeleteChapter = (id: string) => {
    setProject(prev => {
      const filtered = prev.chapters.filter(c => c.id !== id);
      const updated = {
        ...prev,
        chapters: filtered,
        updatedAt: new Date().toISOString(),
      };
      saveProjectToServer(updated);
      if (activeChapterId === id) {
        setActiveChapterId(filtered.length > 0 ? filtered[0].id : null);
      }
      return updated;
    });
  };

  const handleUpdateChapter = (id: string, fields: Partial<Chapter>) => {
    setProject(prev => {
      const updatedChapters = prev.chapters.map(c => {
        if (c.id === id) {
          const updatedChapter = { ...c, ...fields };
          // Calculate words if content updated
          if ('content' in fields) {
            updatedChapter.wordCount = fields.content ? fields.content.trim().split(/\s+/).filter(Boolean).length : 0;
          }
          return updatedChapter;
        }
        return c;
      });
      const updated = {
        ...prev,
        chapters: updatedChapters,
        updatedAt: new Date().toISOString(),
      };
      saveProjectToServer(updated);
      return updated;
    });
  };

  // AI Chapter synthesis
  const handleSynthesizeChapter = async (userInstructions: string, model: string) => {
    if (!activeChapterId) return;
    const chapter = project.chapters.find(c => c.id === activeChapterId);
    if (!chapter) return;

    setIsSynthesizing(true);
    // Mark status in UI
    handleUpdateChapter(activeChapterId, { status: 'synthesizing' });

    try {
      const res = await fetch('/api/editorial/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterTitle: chapter.title,
          description: chapter.description,
          targetPages: chapter.targetPages,
          currentDraft: chapter.content,
          snippets: chapter.snippets,
          userInstructions,
        }),
      });

      if (!res.ok) throw new Error('AI Synthesis error from server');
      const data = await res.json();
      
      handleUpdateChapter(activeChapterId, {
        content: data.text,
        status: 'review',
      });
    } catch (err) {
      console.error(err);
      handleUpdateChapter(activeChapterId, { status: 'draft' });
      alert('Failed to complete synthesis. Check backend connection and credentials.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  // AI Outline suggestion
  const handleSuggestOutline = async () => {
    setIsSuggestingOutline(true);
    try {
      // Package current snippet metadata to guide outline
      const summaries = snippets.map(s => ({
        type: s.type,
        title: s.title,
        snippet: s.content.substring(0, 150) + '...',
      }));

      const res = await fetch('/api/editorial/suggest-outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceSummaries: summaries,
          targetPagesMax: 80,
          userGoal: 'An autobiographical exploration of tech milestones, coding days, emails, and life pivot points.',
        }),
      });

      if (!res.ok) throw new Error('Outline suggest error');
      const data = await res.json();

      if (data.chapters && data.chapters.length > 0) {
        // Map suggested chapter outlines to actual Chapter state array
        const suggested: Chapter[] = data.chapters.map((ch: any, idx: number) => ({
          id: `chap-suggest-${idx}-${Date.now()}`,
          title: ch.title || 'Chapter Proposal',
          description: ch.description || 'Describe the timeline.',
          targetPages: ch.targetPages || 10,
          wordCount: 0,
          content: '',
          snippets: [],
          status: 'draft',
        }));

        setProject(prev => {
          const updated = {
            ...prev,
            title: data.title || prev.title,
            chapters: suggested,
            updatedAt: new Date().toISOString(),
          };
          saveProjectToServer(updated);
          return updated;
        });

        if (suggested.length > 0) {
          setActiveChapterId(suggested[0].id);
        }
      }
    } catch (err) {
      console.error(err);
      alert('Could not propose AI Outline. Check API keys and backend availability.');
    } finally {
      setIsSuggestingOutline(false);
    }
  };

  // Gather and export complete manuscript of all chapters
  const handleExportFullManuscript = () => {
    let fullText = `% THE MANUSCRIPT OF MEMOIRS\n% Compiled via Cherry5000 ZOS Memoir Editorial\n% Date: ${new Date().toLocaleDateString()}\n\n`;
    
    project.chapters.forEach((chap, idx) => {
      fullText += `\n\n=========================================\n`;
      fullText += `CHAPTER 0${idx + 1}: ${chap.title.toUpperCase()}\n`;
      fullText += `=========================================\n\n`;
      fullText += `Target pages: ${chap.targetPages} | Words: ${chap.wordCount}\n\n`;
      fullText += chap.content || '(This chapter has not been drafted yet.)';
      fullText += `\n\n`;
    });

    const blob = new Blob([fullText], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_manuscript.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeChapter = project.chapters.find(c => c.id === activeChapterId) || null;

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-zinc-100 flex flex-col font-sans select-none antialiased selection:bg-[#C5A572]/30 selection:text-white">
      {/* Visual System Header bar */}
      <header className="p-4 border-b border-gold/30 bg-[#0F0F11] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          {/* Logo badge */}
          <div className="w-10 h-10 rounded border border-gold flex items-center justify-center bg-gold-soft text-gold font-serif font-bold tracking-tighter text-xl shrink-0">
            C5K
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-semibold text-gold tracking-widest uppercase">Cherry5000 ZOS</span>
              <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse" />
              <span className="text-[10px] font-mono text-zinc-400 bg-gold-soft px-1.5 py-0.5 rounded border border-gold/20">MEM-OS v5.0</span>
            </div>
            <h1 className="text-sm font-serif font-medium tracking-tight text-zinc-200 mt-0.5">Memoir Archival & AI Editorial Workspace</h1>
          </div>
        </div>

        {/* Sync telemetry, saving notification, and sign-in */}
        <div className="flex flex-wrap items-center gap-3">
          {saveMessage && (
            <span className="text-[11px] font-mono text-gold bg-gold-soft px-2 py-1 rounded border border-gold flex items-center gap-1 animate-pulse">
              <CheckCircle className="w-3.5 h-3.5" />
              {saveMessage}
            </span>
          )}

          {savingToServer && (
            <span className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Saving...
            </span>
          )}

          {/* Sign In Portal */}
          {loadingAuth ? (
            <span className="text-xs font-mono text-zinc-500">Connecting kernel...</span>
          ) : isAuthenticated && user ? (
            <div className="flex items-center gap-2 bg-[#141416] rounded p-1.5 border border-gold/20 text-xs font-mono">
              {user.photoURL && (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="w-5 h-5 rounded-full border border-gold/30" />
              )}
              <span className="text-zinc-300 truncate max-w-[120px]">{user.displayName || user.email}</span>
              <button 
                onClick={handleLogout}
                className="text-[10px] text-zinc-400 hover:text-gold pl-1.5 ml-1.5 border-l border-gold/20 transition-colors"
                title="Disconnect Google Sync"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogin}
              className="flex items-center gap-1.5 py-1.5 px-3 bg-gold-soft hover:bg-gold/10 border border-gold/40 text-gold rounded text-xs font-mono font-bold transition-all"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
        </div>
      </header>

      {/* Main Split Grid Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row p-4 gap-4 overflow-hidden min-h-0">
        {/* Column 1: Sources Ingestion & Clips */}
        <div className="w-full lg:w-[320px] shrink-0 min-h-[300px] lg:h-full flex flex-col overflow-hidden">
          <SourcePanel
            onAddSnippet={handleAddSnippet}
            snippets={snippets}
            onDeleteSnippet={handleDeleteSnippet}
            isAuthenticated={isAuthenticated}
          />
        </div>

        {/* Column 2: 80-Page Chapter Outline Arc */}
        <div className="w-full lg:w-[360px] shrink-0 min-h-[350px] lg:h-full flex flex-col overflow-hidden">
          <OutlinePanel
            chapters={project.chapters}
            activeChapterId={activeChapterId}
            onSelectChapter={setActiveChapterId}
            onAddChapter={handleAddChapterSlot}
            onDeleteChapter={handleDeleteChapter}
            onUpdateChapter={handleUpdateChapter}
            allSnippets={snippets}
            onSuggestOutline={handleSuggestOutline}
            isSuggestingOutline={isSuggestingOutline}
          />
        </div>

        {/* Column 3: Active Chapter Editorial Canvas */}
        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          <EditorialWorkspace
            activeChapter={activeChapter}
            onUpdateChapterContent={(content) => {
              if (activeChapterId) {
                handleUpdateChapter(activeChapterId, { content });
              }
            }}
            onSynthesize={handleSynthesizeChapter}
            isSynthesizing={isSynthesizing}
            onExportFullManuscript={handleExportFullManuscript}
          />
        </div>
      </main>

      {/* Retro-Tactical Margin Footer line */}
      <footer className="px-4 py-2 bg-[#0F0F11] border-t border-gold/20 text-[10px] font-mono text-zinc-500 flex justify-between shrink-0">
        <span>CHERRY-V5 ARCHIVE SYSTEM</span>
        <span className="text-gold/80">MANUSCRIPT LOCK STATUS: ACTIVE AUTO-SAVE</span>
      </footer>
    </div>
  );
}

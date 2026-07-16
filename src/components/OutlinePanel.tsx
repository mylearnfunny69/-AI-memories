import React, { useState } from 'react';
import { BookOpen, Sparkles, Plus, Trash2, ArrowUp, ArrowDown, ChevronRight, FileCode, CheckCircle2, Circle } from 'lucide-react';
import { Chapter, SourceSnippet } from '../types';

interface OutlinePanelProps {
  chapters: Chapter[];
  activeChapterId: string | null;
  onSelectChapter: (id: string) => void;
  onAddChapter: () => void;
  onDeleteChapter: (id: string) => void;
  onUpdateChapter: (id: string, updated: Partial<Chapter>) => void;
  allSnippets: SourceSnippet[];
  onSuggestOutline: () => void;
  isSuggestingOutline: boolean;
}

export default function OutlinePanel({
  chapters,
  activeChapterId,
  onSelectChapter,
  onAddChapter,
  onDeleteChapter,
  onUpdateChapter,
  allSnippets,
  onSuggestOutline,
  isSuggestingOutline,
}: OutlinePanelProps) {
  const [showSnippetModal, setShowSnippetModal] = useState<string | null>(null);

  // Totals for progress indicators
  const totalPages = chapters.reduce((acc, c) => acc + c.targetPages, 0);
  const currentWords = chapters.reduce((acc, c) => acc + (c.content ? c.content.trim().split(/\s+/).filter(Boolean).length : 0), 0);
  const currentPagesEst = Math.round(currentWords / 250);

  const toggleSnippetForChapter = (chapterId: string, snippet: SourceSnippet) => {
    const chapter = chapters.find(c => c.id === chapterId);
    if (!chapter) return;

    const exists = chapter.snippets.some(s => s.id === snippet.id);
    let updatedSnippets: SourceSnippet[];

    if (exists) {
      updatedSnippets = chapter.snippets.filter(s => s.id !== snippet.id);
    } else {
      updatedSnippets = [...chapter.snippets, snippet];
    }

    onUpdateChapter(chapterId, { snippets: updatedSnippets });
  };

  return (
    <div id="outline_panel" className="flex flex-col h-full bg-[#0F0F11] border border-gold/30 rounded-lg overflow-hidden font-sans">
      {/* Narrative Header */}
      <div className="p-4 border-b border-gold/25 flex justify-between items-center bg-[#0A0A0B]">
        <div>
          <h2 className="text-sm font-serif tracking-wide text-gold font-bold uppercase">80-Page Blueprint</h2>
          <p className="text-xs text-zinc-400 mt-0.5">Custom chapter narrative arc mapper</p>
        </div>
        <button
          onClick={onSuggestOutline}
          disabled={isSuggestingOutline}
          className="flex items-center gap-1.5 py-1 px-2.5 bg-gold-soft hover:bg-gold/10 border border-gold/40 rounded text-[11px] text-gold font-mono transition-colors disabled:opacity-50"
        >
          <Sparkles className="w-3.5 h-3.5 animate-pulse" />
          {isSuggestingOutline ? 'Suggesting...' : 'AI Suggest Outline'}
        </button>
      </div>

      {/* Progress Telemetry */}
      <div className="bg-[#0A0A0B]/40 p-4 border-b border-gold/20 font-mono">
        <div className="flex justify-between text-xs text-zinc-400 mb-2">
          <span>Target Memoir Pages:</span>
          <span className="text-zinc-200">{totalPages} / 80 Pages Max</span>
        </div>
        <div className="w-full bg-[#1A1A1D] h-2 rounded-full overflow-hidden mb-3">
          <div 
            className="bg-gold h-full rounded-full transition-all duration-500" 
            style={{ width: `${Math.min(100, (totalPages / 80) * 100)}%` }}
          />
        </div>

        <div className="flex justify-between text-xs text-zinc-400">
          <span>Drafted Pages (Est):</span>
          <span className="text-gold font-bold">{currentPagesEst} Pages ({currentWords} words)</span>
        </div>
        <div className="w-full bg-[#1A1A1D] h-1.5 rounded-full overflow-hidden mt-1.5">
          <div 
            className="bg-gold/70 h-full rounded-full transition-all duration-500" 
            style={{ width: `${Math.min(100, (currentPagesEst / 80) * 100)}%` }}
          />
        </div>
      </div>

      {/* List of Chapters */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {chapters.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="w-8 h-8 text-gold/40 mx-auto mb-2" />
            <p className="text-xs font-mono text-zinc-500">No chapters configured yet.</p>
            <button
              onClick={onAddChapter}
              className="mt-3 py-1 px-3 bg-[#1E1E22] hover:bg-gold/15 text-gold text-xs rounded border border-gold/25 font-mono transition-colors"
            >
              Add Initial Chapter
            </button>
          </div>
        ) : (
          chapters.map((chapter, index) => {
            const isActive = activeChapterId === chapter.id;
            const chapWords = chapter.content ? chapter.content.trim().split(/\s+/).filter(Boolean).length : 0;
            const chapPages = Math.round(chapWords / 250);

            return (
              <div 
                key={chapter.id}
                className={`border rounded overflow-hidden transition-all duration-200 ${
                  isActive ? 'border-gold bg-[#1A1A1D] shadow-inner' : 'border-gold/20 bg-[#0A0A0B]/20 hover:border-gold/40'
                }`}
              >
                {/* Chapter Row Header */}
                <div 
                  className="p-3 flex items-start gap-2.5 cursor-pointer"
                  onClick={() => onSelectChapter(chapter.id)}
                >
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateChapter(chapter.id, { 
                        status: chapter.status === 'completed' ? 'draft' : 'completed' 
                      });
                    }}
                    className="mt-0.5 text-zinc-500 hover:text-gold transition-colors shrink-0"
                  >
                    {chapter.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-gold" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="text-[10px] font-mono text-zinc-500">CHAP 0{index + 1}</span>
                      <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded leading-none ${
                        chapter.status === 'synthesizing' ? 'bg-amber-950 text-amber-400 border border-amber-900/50' :
                        chapter.status === 'completed' ? 'bg-gold-soft text-gold border border-gold/30' :
                        'bg-[#1E1E22] text-zinc-400 border border-gold/10'
                      }`}>
                        {chapter.status.toUpperCase()}
                      </span>
                    </div>
                    <h3 className="text-xs font-mono font-bold text-zinc-100 truncate">{chapter.title || 'Untitled Chapter'}</h3>
                    <p className="text-[10px] text-zinc-400 mt-1 line-clamp-1 leading-relaxed">{chapter.description || 'No description provided.'}</p>
                    
                    {/* Page metrics */}
                    <div className="flex items-center gap-3 mt-2 text-[10px] font-mono text-zinc-500">
                      <span>Target: {chapter.targetPages} pg</span>
                      <span>•</span>
                      <span className={chapPages >= chapter.targetPages ? 'text-gold font-bold' : ''}>
                        Current: {chapPages} pg ({chapWords} words)
                      </span>
                    </div>
                  </div>

                  <ChevronRight className={`w-4 h-4 text-zinc-600 transition-transform ${isActive ? 'rotate-90 text-gold' : ''}`} />
                </div>

                {/* Sub-Panel: Assigned Snippets (Only visible when active or expanded) */}
                {isActive && (
                  <div className="px-3 pb-3 border-t border-gold/15 bg-[#0A0A0B]/40 p-2 text-[11px]">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[9px] font-mono tracking-wider text-zinc-500 uppercase font-semibold">Sources in this Chapter:</span>
                      <button
                        onClick={() => setShowSnippetModal(chapter.id)}
                        className="text-[9px] font-mono text-gold hover:text-gold/80 bg-[#1E1E22] border border-gold/25 px-1.5 py-0.5 rounded"
                      >
                        + Assign Snippet
                      </button>
                    </div>

                    <div className="space-y-1 max-h-[100px] overflow-y-auto pr-1">
                      {chapter.snippets.length === 0 ? (
                        <div className="text-[10px] text-zinc-600 font-mono py-1.5">No source snippets attached to this chapter.</div>
                      ) : (
                        chapter.snippets.map(snip => (
                          <div key={snip.id} className="flex justify-between items-center p-1 bg-[#0F0F11] border border-gold/15 rounded">
                            <span className="truncate max-w-[170px] text-zinc-300 text-[10px] font-mono">{snip.title}</span>
                            <button
                              onClick={() => toggleSnippetForChapter(chapter.id, snip)}
                              className="text-[10px] text-zinc-500 hover:text-gold"
                            >
                              Detach
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Chapter Edit Forms */}
                    <div className="mt-3 space-y-2 border-t border-gold/15 pt-3">
                      <div>
                        <label className="text-[9px] font-mono text-zinc-500 block mb-1">CHAPTER TITLE</label>
                        <input
                          type="text"
                          value={chapter.title}
                          onChange={(e) => onUpdateChapter(chapter.id, { title: e.target.value })}
                          className="w-full bg-[#0A0A0B] border border-gold/20 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-gold font-mono"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[9px] font-mono text-zinc-500 block mb-1">TARGET PAGES</label>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={chapter.targetPages}
                            onChange={(e) => onUpdateChapter(chapter.id, { targetPages: parseInt(e.target.value) || 1 })}
                            className="w-full bg-[#0A0A0B] border border-gold/20 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-gold font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-mono text-zinc-500 block mb-1">STATUS</label>
                          <select
                            value={chapter.status}
                            onChange={(e) => onUpdateChapter(chapter.id, { status: e.target.value as any })}
                            className="w-full bg-[#0A0A0B] border border-gold/20 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-gold font-mono"
                          >
                            <option value="draft">Draft</option>
                            <option value="synthesizing">Synthesizing</option>
                            <option value="review">Review</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="text-[9px] font-mono text-zinc-500 block mb-1">NARRATIVE DESCRIPTION & GOAL</label>
                        <textarea
                          value={chapter.description}
                          onChange={(e) => onUpdateChapter(chapter.id, { description: e.target.value })}
                          rows={2}
                          className="w-full bg-[#0A0A0B] border border-gold/20 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-gold font-sans resize-none leading-relaxed"
                          placeholder="What major milestone is highlighted in this chapter?"
                        />
                      </div>

                      {/* Delete chapter block */}
                      <div className="flex justify-end pt-1">
                        <button
                          onClick={() => {
                            if (window.confirm('Are you sure you want to delete this chapter? This cannot be undone.')) {
                              onDeleteChapter(chapter.id);
                            }
                          }}
                          className="flex items-center gap-1 px-2 py-1 bg-[#0F0F11] hover:bg-gold-soft border border-gold/20 hover:border-gold/50 text-[10px] font-mono text-zinc-500 hover:text-gold rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Chapter
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {chapters.length > 0 && (
          <button
            onClick={onAddChapter}
            className="w-full py-2 bg-[#0A0A0B] border border-gold/20 hover:border-gold text-zinc-300 hover:text-zinc-100 text-xs font-mono rounded flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Append Chapter Slot
          </button>
        )}
      </div>

      {/* Snippet Selector Modal / Portal overlay */}
      {showSnippetModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-mono">
          <div className="bg-[#0F0F11] border border-gold/30 rounded-lg max-w-md w-full p-4 shadow-xl">
            <h3 className="text-xs font-bold text-gold uppercase tracking-widest mb-1">Assign Sources to Chapter</h3>
            <p className="text-[11px] text-zinc-400 mb-4">Toggle check on clipped elements to build this chapter's context pool.</p>

            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 mb-4">
              {allSnippets.length === 0 ? (
                <div className="text-center py-8 text-xs text-zinc-500">
                  No snippets clipped yet. Ingest writings from Google Sync first.
                </div>
              ) : (
                allSnippets.map(snip => {
                  const targetChapter = chapters.find(c => c.id === showSnippetModal);
                  const isChecked = targetChapter?.snippets.some(s => s.id === snip.id) || false;

                  return (
                    <div 
                      key={snip.id}
                      onClick={() => toggleSnippetForChapter(showSnippetModal, snip)}
                      className={`p-2 rounded border cursor-pointer flex items-center justify-between transition-colors ${
                        isChecked ? 'border-gold/50 bg-gold-soft' : 'border-gold/15 hover:border-gold/40'
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <span className="text-[10px] text-gold/60 font-bold uppercase block">{snip.type}</span>
                        <h4 className="text-xs text-zinc-200 truncate font-semibold">{snip.title}</h4>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={isChecked}
                        onChange={() => {}} // toggled on div click
                        className="rounded border-gold/45 text-gold focus:ring-gold/50"
                      />
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2 text-xs">
              <button
                onClick={() => setShowSnippetModal(null)}
                className="py-1.5 px-3 bg-[#1E1E22] hover:bg-gold/15 text-gold rounded border border-gold/25"
              >
                Close Blueprint Gate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

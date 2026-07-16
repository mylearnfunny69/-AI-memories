import React, { useState } from 'react';
import { Sparkles, FileDown, Copy, Check, Eye, EyeOff, Type, AlignLeft, RotateCcw, AlertCircle, RefreshCw } from 'lucide-react';
import { Chapter } from '../types';

interface EditorialWorkspaceProps {
  activeChapter: Chapter | null;
  onUpdateChapterContent: (content: string) => void;
  onSynthesize: (userPrompt: string, model: string) => Promise<void>;
  isSynthesizing: boolean;
  onExportFullManuscript: () => void;
}

export default function EditorialWorkspace({
  activeChapter,
  onUpdateChapterContent,
  onSynthesize,
  isSynthesizing,
  onExportFullManuscript,
}: EditorialWorkspaceProps) {
  const [zenMode, setZenMode] = useState(false);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg' | 'xl'>('lg');
  const [lineHeight, setLineHeight] = useState<'normal' | 'relaxed' | 'loose'>('relaxed');
  const [fontFamily, setFontFamily] = useState<'serif' | 'sans' | 'mono'>('serif');
  const [fontWeight, setFontWeight] = useState<'normal' | 'medium' | 'semibold' | 'bold'>('medium');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiModel, setAiModel] = useState('gemini-2.5-flash');
  const [copySuccess, setCopySuccess] = useState(false);

  // Quick prompt presets
  const presets = [
    { label: 'Draft Fresh Prose', prompt: 'Draft a full, flowing chapter from the sync\'d source snippets. Make it deeply reflective.' },
    { label: 'Refine & Polish', prompt: 'Keep the current text but polish the vocabulary, eliminate repetition, and improve flow.' },
    { label: 'Weave in Tech & Code', prompt: 'Weave the raw code snippets into the story of the chapter. Make the tech feel alive, human, and emotional.' },
    { label: 'Reflective Tone', prompt: 'Adjust the narrative voice to be nostalgic, highly observant, and deeply literary.' },
    { label: 'Mirror Protocol', prompt: 'Apply the full Mirror Protocol to this chapter. Output exactly: 1) Plato\'s Lens, 2) Aristotle\'s Lens, 3) Hypatia\'s Lens, 4) Mirror Synthesis, 5) Intelligence Brief, 6) Token Library Entry, 7) Cross-Reference, and 8) Next Steps.' },
  ];

  if (!activeChapter) {
    return (
      <div id="editor_empty_state" className="flex-1 flex flex-col items-center justify-center p-8 bg-[#0A0A0B] border border-gold/20 rounded-lg text-center font-mono">
        <AlignLeft className="w-10 h-10 text-gold/40 mb-2" />
        <h3 className="text-sm font-bold text-gold uppercase tracking-widest">No Selected Chapter</h3>
        <p className="text-xs text-zinc-500 max-w-[280px] mt-2 leading-relaxed">
          Select or append a chapter from the narrative outline to open the editorial typing board.
        </p>
      </div>
    );
  }

  const wordCount = activeChapter.content ? activeChapter.content.trim().split(/\s+/).filter(Boolean).length : 0;
  const pageEstimate = (wordCount / 250).toFixed(1);

  const handleCopy = () => {
    if (!activeChapter.content) return;
    navigator.clipboard.writeText(activeChapter.content);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const handleDownload = () => {
    if (!activeChapter.content) return;
    const blob = new Blob([`# ${activeChapter.title}\n\n${activeChapter.content}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeChapter.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePresetClick = (presetPrompt: string) => {
    setAiPrompt(presetPrompt);
  };

  return (
    <div id="editorial_workspace" className="flex-1 flex flex-col h-full bg-[#0F0F11] border border-gold/30 rounded-lg overflow-hidden font-sans">
      {/* Editorial Header */}
      {!zenMode && (
        <div className="p-4 border-b border-gold/25 flex flex-wrap justify-between items-center bg-[#0A0A0B] gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono tracking-wider text-gold font-bold uppercase">EDITORIAL TERMINAL</span>
              <span className="text-zinc-600">•</span>
              <span className="text-[10px] font-mono text-zinc-400">{activeChapter.title}</span>
            </div>
            <h1 className="text-sm font-serif font-bold text-zinc-100 mt-1 uppercase truncate max-w-[350px]">
              {activeChapter.title || 'Untitled Chapter'}
            </h1>
          </div>
          
          <div className="flex items-center gap-2">
            {/* View settings */}
            <div className="flex bg-[#0A0A0B] border border-gold/20 rounded p-0.5">
              <button
                onClick={() => setFontFamily('serif')}
                className={`px-2 py-1 text-[10px] font-mono rounded ${fontFamily === 'serif' ? 'bg-gold-soft text-gold font-bold border border-gold/25' : 'text-zinc-400'}`}
                title="Serif font"
              >
                Serif
              </button>
              <button
                onClick={() => setFontFamily('sans')}
                className={`px-2 py-1 text-[10px] font-mono rounded ${fontFamily === 'sans' ? 'bg-gold-soft text-gold font-bold border border-gold/25' : 'text-zinc-400'}`}
                title="Sans-serif font"
              >
                Sans
              </button>
              <button
                onClick={() => setFontFamily('mono')}
                className={`px-2 py-1 text-[10px] font-mono rounded ${fontFamily === 'mono' ? 'bg-gold-soft text-gold font-bold border border-gold/25' : 'text-zinc-400'}`}
                title="Monospace font"
              >
                Mono
              </button>
            </div>

            <button
              onClick={() => setZenMode(true)}
              className="flex items-center gap-1.5 py-1.5 px-3 bg-[#1E1E22] hover:bg-gold/10 border border-gold/25 text-[11px] font-mono text-gold rounded transition-all"
              title="Full-screen reading mode"
            >
              <Eye className="w-3.5 h-3.5" />
              Zen Mode
            </button>
          </div>
        </div>
      )}

      {/* Main split work board */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 relative">
        {/* Zen Mode Exit Float */}
        {zenMode && (
          <button
            onClick={() => setZenMode(false)}
            className="absolute top-4 right-4 z-10 flex items-center gap-1.5 py-1 px-3 bg-[#0A0A0B] hover:bg-[#1E1E22] border border-gold/20 text-[10px] font-mono text-zinc-400 hover:text-gold rounded shadow-lg transition-all"
          >
            <EyeOff className="w-3 h-3 text-gold" />
            Exit Zen
          </button>
        )}

        {/* Typing Board Paper Column */}
        <div className={`flex-1 flex flex-col min-h-0 bg-[#0A0A0B] p-4 md:p-6 transition-all duration-300 ${zenMode ? 'max-w-3xl mx-auto w-full' : ''}`}>
          {/* Paper Canvas */}
          <div className="flex-1 bg-[#f9f8f4] text-zinc-950 rounded-lg shadow-xl border border-[#eceae1] p-6 md:p-10 flex flex-col min-h-0 relative overflow-hidden">
            {/* Vintage watermark line or margin column */}
            <div className="absolute top-0 bottom-0 left-6 md:left-10 w-[1px] bg-gold/15 pointer-events-none" />

            {/* Paper Header metadata */}
            <div className="flex justify-between items-center text-[9px] font-mono text-zinc-600 border-b border-zinc-300 pb-2 mb-6 pointer-events-none pl-4">
              <span>MANUSCRIPT ARC: PAGE {pageEstimate} / {activeChapter.targetPages}</span>
              <span>WORDS: {wordCount}</span>
            </div>

            {/* Text Editor area */}
            <textarea
              value={activeChapter.content || ''}
              onChange={(e) => onUpdateChapterContent(e.target.value)}
              placeholder="Begin pouring your thoughts and recollections here... Or click one of the AI Editorial Presets on the right to synthesize the raw letters and code into polished memoir prose."
              className={`flex-1 w-full bg-transparent focus:outline-none resize-none overflow-y-auto pl-4 border-0 focus:ring-0 text-[#09090a] placeholder-zinc-400/80 ${
                fontSize === 'sm' ? 'text-sm' :
                fontSize === 'md' ? 'text-base' :
                fontSize === 'lg' ? 'text-lg md:text-xl' : 'text-xl md:text-2xl'
              } ${
                lineHeight === 'normal' ? 'leading-normal' :
                lineHeight === 'relaxed' ? 'leading-relaxed md:leading-loose' : 'leading-loose md:leading-extra'
              } ${
                fontFamily === 'serif' ? 'font-serif tracking-wide' :
                fontFamily === 'sans' ? 'font-sans' : 'font-mono text-sm'
              } ${
                fontWeight === 'normal' ? 'font-normal' :
                fontWeight === 'medium' ? 'font-medium' :
                fontWeight === 'semibold' ? 'font-semibold' : 'font-bold'
              }`}
            />

            {/* Live Estimator Footer */}
            <div className="flex justify-between items-center text-[10px] font-mono text-zinc-600 pt-3 border-t border-zinc-300 mt-4 pointer-events-none pl-4">
              <span>{wordCount} Words Drafted</span>
              <span>{pageEstimate} / {activeChapter.targetPages} Pages Estimated (at 250 words/pg)</span>
            </div>
          </div>

          {/* Local Action Shelf under Paper */}
          {!zenMode && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-500">FONT SIZE:</span>
                  <div className="flex bg-[#0F0F11] border border-gold/20 rounded p-0.5">
                    {(['sm', 'md', 'lg', 'xl'] as const).map(sz => (
                      <button
                        key={sz}
                        onClick={() => setFontSize(sz)}
                        className={`px-2 py-0.5 text-[9px] font-mono rounded ${fontSize === sz ? 'bg-[#1E1E22] text-gold font-bold' : 'text-zinc-500'}`}
                      >
                        {sz.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-500" title="Adjust the visual ink contrast weight of the typography">INK WEIGHT:</span>
                  <div className="flex bg-[#0F0F11] border border-gold/20 rounded p-0.5">
                    {(['normal', 'medium', 'semibold', 'bold'] as const).map(wt => (
                      <button
                        key={wt}
                        onClick={() => setFontWeight(wt)}
                        className={`px-2 py-0.5 text-[9px] font-mono rounded ${fontWeight === wt ? 'bg-[#1E1E22] text-gold font-bold' : 'text-zinc-500'}`}
                        title={`${wt.toUpperCase()} ink weight for phosphor screen`}
                      >
                        {wt.toUpperCase().substring(0, 4)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 py-1 px-2.5 bg-[#0F0F11] hover:bg-gold-soft border border-gold/20 text-[10px] font-mono text-zinc-400 hover:text-gold rounded transition-colors"
                >
                  {copySuccess ? <Check className="w-3 h-3 text-gold" /> : <Copy className="w-3 h-3" />}
                  {copySuccess ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 py-1 px-2.5 bg-[#0F0F11] hover:bg-gold-soft border border-gold/20 text-[10px] font-mono text-zinc-400 hover:text-gold rounded transition-colors"
                >
                  <FileDown className="w-3 h-3" />
                  Markdown
                </button>
              </div>
            </div>
          )}
        </div>

        {/* AI Editorial Synthesis Sidebar */}
        {!zenMode && (
          <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-gold/25 bg-[#0F0F11] p-4 flex flex-col min-h-0 justify-between shrink-0 font-sans">
            <div className="space-y-4">
              <div>
                <h3 className="text-[11px] font-serif tracking-widest text-gold font-bold uppercase mb-1">AI Editorial Desk</h3>
                <p className="text-[10px] text-zinc-400">Refine narratives, weave code, or shape prose</p>
              </div>

              {/* Source Checklist Summary info */}
              <div className="p-3 rounded bg-[#0A0A0B]/40 border border-gold/15">
                <span className="text-[9px] font-mono text-zinc-500 uppercase font-semibold">Attached Chapter Context:</span>
                <div className="mt-1 text-[11px] text-zinc-300 font-mono">
                  {activeChapter.snippets.length === 0 ? (
                    <span className="text-zinc-600">No sources attached. Assign from blueprint.</span>
                  ) : (
                    <span className="text-gold">{activeChapter.snippets.length} sources loaded</span>
                  )}
                </div>
              </div>

              {/* Presets Grid */}
              <div className="space-y-2">
                <span className="text-[9px] font-mono text-zinc-500 uppercase font-bold">Editorial Quick Tasks</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {presets.map((preset, idx) => (
                    <button
                      key={idx}
                      onClick={() => handlePresetClick(preset.prompt)}
                      className="p-2 bg-[#0A0A0B] hover:bg-gold-soft border border-gold/15 hover:border-gold/45 text-left rounded text-[10px] font-mono text-zinc-400 hover:text-zinc-100 transition-colors leading-tight"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual AI Command input */}
              <div className="space-y-1.5">
                <span className="text-[9px] font-mono text-zinc-500 uppercase font-bold">Custom Editorial Instruction</span>
                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ask AI to synthesize prose, refine transitions, format code chunks, or shift tone..."
                  rows={4}
                  className="w-full bg-[#0A0A0B] border border-gold/20 rounded p-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-gold resize-none font-mono leading-relaxed"
                />
              </div>

              {/* Model Choice config */}
              <div className="flex justify-between items-center text-[10px] font-mono text-zinc-500">
                <span>AI ENGINE:</span>
                <div className="flex bg-[#0A0A0B] border border-gold/25 rounded p-0.5">
                  <button
                    onClick={() => setAiModel('gemini-2.5-flash')}
                    className={`px-1.5 py-0.5 rounded ${aiModel === 'gemini-2.5-flash' ? 'bg-[#1E1E22] text-gold font-bold border border-gold/15' : ''}`}
                  >
                    FLASH
                  </button>
                  <button
                    onClick={() => setAiModel('gemini-2.5-pro')}
                    className={`px-1.5 py-0.5 rounded ${aiModel === 'gemini-2.5-pro' ? 'bg-[#1E1E22] text-gold font-bold border border-gold/15' : ''}`}
                    title="High quality writing"
                  >
                    PRO
                  </button>
                </div>
              </div>
            </div>

            {/* Launch Action */}
            <div className="pt-4 border-t border-gold/20 mt-4 space-y-2">
              <button
                onClick={() => onSynthesize(aiPrompt, aiModel)}
                disabled={isSynthesizing}
                className="w-full py-2 bg-gold-soft hover:bg-gold/10 border border-gold/45 text-gold hover:text-gold/90 font-mono text-xs rounded font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSynthesizing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    AI Working Manuscript...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Run AI Synthesis
                  </>
                )}
              </button>

              <button
                onClick={onExportFullManuscript}
                className="w-full py-2 bg-[#0F0F11] hover:bg-gold-soft border border-gold/20 text-zinc-300 font-mono text-xs rounded transition-colors hover:text-gold"
              >
                Export Full Manuscript
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

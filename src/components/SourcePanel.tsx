import React, { useState, useEffect } from 'react';
import { Mail, FileText, HardDrive, Upload, Plus, Trash2, Search, RefreshCw, AlertTriangle, Key, Fingerprint, Link } from 'lucide-react';
import { getAccessToken } from '../lib/firebase';
import { SourceSnippet } from '../types';

interface SourcePanelProps {
  onAddSnippet: (snippet: Omit<SourceSnippet, 'id'>) => void;
  snippets: SourceSnippet[];
  onDeleteSnippet: (id: string) => void;
  isAuthenticated: boolean;
}

export default function SourcePanel({
  onAddSnippet,
  snippets,
  onDeleteSnippet,
  isAuthenticated,
}: SourcePanelProps) {
  const [activeTab, setActiveTab] = useState<'gmail' | 'docs' | 'drive' | 'local' | 'identities'>('local');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Preloaded email identities requested by user
  const [identities, setIdentities] = useState<string[]>([
    'crystalcleararchitecture@gmail.com',
    'mylearnfunny69@gmail.com',
    'shepard.bobby69@gmail.com',
    'zshepard78@gmail.com',
    'Shepard.bobby69@gmail.com',
    'sbo6978@yahoo.com'
  ]);
  
  const [selectedIdentity, setSelectedIdentity] = useState<string | null>(null);
  const [scanningIdentity, setScanningIdentity] = useState<string | null>(null);
  const [scanOutput, setScanOutput] = useState<{
    email: string;
    foundCredentials: Array<{ label: string; value: string; snippetTitle: string; date?: string }>;
    matchesInSnippets: number;
    completed: boolean;
  } | null>(null);

  // User-added manual passwords securely linked to each identity
  const [identityPasswords, setIdentityPasswords] = useState<Record<string, Array<{ service: string; secret: string; note?: string }>>>(() => {
    try {
      const saved = localStorage.getItem('memoir-identity-passwords');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [newPasswordService, setNewPasswordService] = useState('');
  const [newPasswordSecret, setNewPasswordSecret] = useState('');
  const [newPasswordNote, setNewPasswordNote] = useState('');

  const savePasswords = (newMap: Record<string, Array<{ service: string; secret: string; note?: string }>>) => {
    setIdentityPasswords(newMap);
    try {
      localStorage.setItem('memoir-identity-passwords', JSON.stringify(newMap));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddManualPassword = (email: string) => {
    if (!newPasswordService || !newPasswordSecret) return;
    const currentList = identityPasswords[email] || [];
    const updated = {
      ...identityPasswords,
      [email]: [...currentList, { service: newPasswordService, secret: newPasswordSecret, note: newPasswordNote }]
    };
    savePasswords(updated);
    setNewPasswordService('');
    setNewPasswordSecret('');
    setNewPasswordNote('');
  };

  const handleDeleteManualPassword = (email: string, index: number) => {
    const currentList = identityPasswords[email] || [];
    const filtered = currentList.filter((_, idx) => idx !== index);
    const updated = {
      ...identityPasswords,
      [email]: filtered
    };
    savePasswords(updated);
  };

  // Gmail Data
  const [emails, setEmails] = useState<any[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<any | null>(null);

  // Docs Data
  const [docs, setDocs] = useState<any[]>([]);
  const [selectedDocContent, setSelectedDocContent] = useState<string | null>(null);

  // Drive Data
  const [driveFiles, setDriveFiles] = useState<any[]>([]);
  const [selectedDriveContent, setSelectedDriveContent] = useState<string | null>(null);

  // Local/Manual Data
  const [manualTitle, setManualTitle] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [dragActive, setDragActive] = useState(false);

  // Load Gmail messages
  const fetchGmail = async () => {
    const token = getAccessToken();
    if (!token) {
      setError('Please sign in with Google to sync files.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const q = searchQuery ? encodeURIComponent(searchQuery) : '';
      const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=15${q ? `&q=${q}` : ''}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Gmail fetch failed. Ensure permissions are granted.');
      const data = await res.json();
      
      if (data.messages && data.messages.length > 0) {
        // Fetch headers for each message
        const messageDetails = await Promise.all(
          data.messages.map(async (msg: any) => {
            const detailRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            const detailData = await detailRes.json();
            const headers = detailData.payload?.headers || [];
            const subject = headers.find((h: any) => h.name === 'Subject')?.value || 'No Subject';
            const from = headers.find((h: any) => h.name === 'From')?.value || 'Unknown';
            const date = headers.find((h: any) => h.name === 'Date')?.value || '';
            return {
              id: msg.id,
              snippet: detailData.snippet || '',
              subject,
              from,
              date,
            };
          })
        );
        setEmails(messageDetails);
      } else {
        setEmails([]);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to search Gmail.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Full Email Body
  const fetchEmailBody = async (id: string) => {
    const token = getAccessToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      
      // Attempt to extract plaintext body
      let bodyText = data.snippet || '';
      const payload = data.payload;
      
      const extractText = (part: any): string => {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          try {
            return atob(part.body.data.replace(/-/g, '+').replace(/_/g, '/'));
          } catch (e) {
            return '';
          }
        }
        if (part.parts) {
          for (const subPart of part.parts) {
            const text = extractText(subPart);
            if (text) return text;
          }
        }
        return '';
      };

      if (payload) {
        const fullText = extractText(payload);
        if (fullText) bodyText = fullText;
      }

      const emailObj = emails.find(e => e.id === id);
      setSelectedEmail({
        ...emailObj,
        body: bodyText,
      });
    } catch (err) {
      console.error('Failed to fetch full email', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Google Docs list
  const fetchDocs = async () => {
    const token = getAccessToken();
    if (!token) {
      setError('Please sign in with Google to sync files.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Query for documents
      const q = searchQuery
        ? `mimeType='application/vnd.google-apps.document' and name contains '${searchQuery}'`
        : "mimeType='application/vnd.google-apps.document'";
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=15&fields=files(id,name,mimeType,iconLink)`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error('Failed to fetch Documents.');
      const data = await res.json();
      setDocs(data.files || []);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to list Documents.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Google Doc content
  const fetchDocContent = async (docId: string, docName: string) => {
    const token = getAccessToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`https://docs.googleapis.com/v1/documents/${docId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      
      // Parse content from document structure
      let text = '';
      if (data.body?.content) {
        data.body.content.forEach((element: any) => {
          if (element.paragraph?.elements) {
            element.paragraph.elements.forEach((el: any) => {
              if (el.textRun?.content) {
                text += el.textRun.content;
              }
            });
          }
        });
      }
      setSelectedDocContent(text || '(Empty Document)');
    } catch (err) {
      console.error(err);
      setSelectedDocContent('Could not parse Google Doc text content.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Google Drive Files (TXT, MD, PDF, code files)
  const fetchDrive = async () => {
    const token = getAccessToken();
    if (!token) {
      setError('Please sign in with Google to sync files.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const q = searchQuery
        ? `(mimeType='text/plain' or mimeType='text/markdown' or mimeType='application/javascript') and name contains '${searchQuery}'`
        : "mimeType='text/plain' or mimeType='text/markdown' or mimeType='application/javascript' or name contains '.md' or name contains '.txt' or name contains '.js' or name contains '.py'";
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=15&fields=files(id,name,mimeType,iconLink)`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error('Failed to search Google Drive.');
      const data = await res.json();
      setDriveFiles(data.files || []);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to search Drive.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Google Drive file raw content
  const fetchDriveFileContent = async (fileId: string, fileName: string) => {
    const token = getAccessToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const text = await res.text();
      setSelectedDriveContent(text || '(Empty File)');
    } catch (err) {
      console.error(err);
      setSelectedDriveContent('Error downloading file media. Confirm it is a plain text file.');
    } finally {
      setLoading(false);
    }
  };

  // Drag and Drop files
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFiles(e.target.files);
    }
  };

  const handleFiles = (fileList: FileList) => {
    Array.from(fileList).forEach(file => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target?.result as string;
        onAddSnippet({
          title: file.name,
          type: 'file',
          content: text || '',
          date: new Date(file.lastModified).toLocaleDateString(),
          sourceName: 'Local Metal',
        });
      };
      reader.readAsText(file);
    });
  };

  // Create manual scratch snippet
  const handleCreateManual = () => {
    if (!manualTitle || !manualContent) return;
    onAddSnippet({
      title: manualTitle,
      type: 'manual',
      content: manualContent,
      date: new Date().toLocaleDateString(),
      sourceName: 'Scratchpad Entry',
    });
    setManualTitle('');
    setManualContent('');
  };

  // Identity credential crawler function
  const handleScanIdentity = (email: string) => {
    setScanningIdentity(email);
    setScanOutput(null);
    
    setTimeout(() => {
      // Crawl all clipped snippets for mentions of the email AND security or password keywords
      const found: Array<{ label: string; value: string; snippetTitle: string; date?: string }> = [];
      let matchCount = 0;

      snippets.forEach(snip => {
        const text = snip.content.toLowerCase();
        const hasEmail = text.includes(email.toLowerCase());
        
        // Let's check for matches or any lines that look like a password
        if (hasEmail || text.includes('password') || text.includes('key') || text.includes('credentials') || text.includes('login') || text.includes('pwd')) {
          matchCount++;
          
          // Attempt to extract specific credential lines via regex or simple line splitter
          const lines = snip.content.split('\n');
          lines.forEach(line => {
            const lowerLine = line.toLowerCase();
            // Look for password indicators
            if (
              lowerLine.includes('pass') || 
              lowerLine.includes('pwd') || 
              lowerLine.includes('secret') || 
              lowerLine.includes('key') || 
              lowerLine.includes('login') ||
              lowerLine.includes('pin')
            ) {
              // Extract label and potential password value
              const parts = line.split(/[:=]/);
              if (parts.length >= 2) {
                const label = parts[0].trim();
                const val = parts.slice(1).join(':').trim();
                // Basic sanitary validation
                if (val && val.length < 50 && !val.includes('{') && !val.includes('[')) {
                  found.push({
                    label: label || 'Credential Reference',
                    value: val,
                    snippetTitle: snip.title,
                    date: snip.date
                  });
                }
              }
            }
          });
        }
      });

      setScanOutput({
        email,
        foundCredentials: found,
        matchesInSnippets: matchCount,
        completed: true
      });
      setScanningIdentity(null);
    }, 1200); // vintage cyber scan delay
  };

  // Refresh active tab search
  const triggerRefresh = () => {
    if (activeTab === 'gmail') fetchGmail();
    if (activeTab === 'docs') fetchDocs();
    if (activeTab === 'drive') fetchDrive();
  };

  // Trigger search on tab switch or query change
  useEffect(() => {
    if (isAuthenticated) {
      triggerRefresh();
    }
  }, [activeTab, isAuthenticated]);

  return (
    <div id="source_panel" className="flex flex-col h-full bg-[#0F0F11] border border-gold/30 rounded-lg overflow-hidden font-sans">
      {/* Title Header */}
      <div className="p-4 border-b border-gold/25 flex justify-between items-center bg-[#0A0A0B]">
        <div>
          <h2 className="text-sm font-serif tracking-wide text-gold font-bold uppercase">Sources & Archives</h2>
          <p className="text-xs text-zinc-400 mt-0.5">Streamline, sync, and ingest raw writings</p>
        </div>
        {activeTab !== 'local' && isAuthenticated && (
          <button 
            onClick={triggerRefresh}
            className="p-1.5 rounded bg-[#1E1E22] hover:bg-gold/10 text-zinc-300 border border-gold/20 transition-colors"
            title="Refresh list"
          >
            <RefreshCw className="w-4 h-4 text-gold" />
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap bg-[#0A0A0B]/60 p-1 border-b border-gold/20 gap-0.5">
        <button
          onClick={() => setActiveTab('local')}
          className={`flex-1 min-w-[70px] flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono rounded transition-all ${
            activeTab === 'local' ? 'bg-[#1E1E22] text-gold border border-gold/30 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Import local files & draft manual snippets"
        >
          <Upload className="w-3 h-3" />
          Local
        </button>
        <button
          onClick={() => setActiveTab('gmail')}
          className={`flex-1 min-w-[70px] flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono rounded transition-all ${
            activeTab === 'gmail' ? 'bg-[#1E1E22] text-gold border border-gold/30 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Sync workspace Gmail"
        >
          <Mail className="w-3 h-3" />
          Gmail
        </button>
        <button
          onClick={() => setActiveTab('docs')}
          className={`flex-1 min-w-[70px] flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono rounded transition-all ${
            activeTab === 'docs' ? 'bg-[#1E1E22] text-gold border border-gold/30 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Sync GDocs notes"
        >
          <FileText className="w-3 h-3" />
          Docs
        </button>
        <button
          onClick={() => setActiveTab('drive')}
          className={`flex-1 min-w-[70px] flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono rounded transition-all ${
            activeTab === 'drive' ? 'bg-[#1E1E22] text-gold border border-gold/30 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Browse GDrive files"
        >
          <HardDrive className="w-3 h-3" />
          Drive
        </button>
        <button
          onClick={() => setActiveTab('identities')}
          className={`flex-1 min-w-[90px] flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono rounded transition-all ${
            activeTab === 'identities' ? 'bg-[#1E1E22] text-gold border border-gold/30 font-semibold' : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Link digital identities & trace credential logs"
        >
          <Fingerprint className="w-3 h-3 text-gold" />
          Identities
        </button>
      </div>

      {/* Active Tab Workspace */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col min-h-0">
        {activeTab !== 'local' && activeTab !== 'identities' && !isAuthenticated ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-[#0A0A0B]/30 rounded border border-gold/20">
            <AlertTriangle className="w-8 h-8 text-gold mb-2" />
            <h3 className="text-xs font-mono font-bold text-gold uppercase tracking-wider">Workspace Sync Offline</h3>
            <p className="text-xs text-zinc-400 max-w-[240px] mt-2 leading-relaxed">
              Authenticate via the "Sign in with Google" portal above to pull your live GDrive documents, files, and core emails.
            </p>
          </div>
        ) : (
          <>
            {/* Search filter for cloud items */}
            {activeTab !== 'local' && activeTab !== 'identities' && (
              <div className="relative mb-3">
                <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-gold/60" />
                <input
                  type="text"
                  placeholder={`Filter ${activeTab}...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && triggerRefresh()}
                  className="w-full bg-[#0A0A0B] border border-gold/25 rounded px-3 py-2 pl-9 text-xs font-mono text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-gold"
                />
              </div>
            )}

            {error && (
              <div className="p-3 mb-3 bg-gold-soft border border-gold/30 rounded text-xs text-gold leading-relaxed font-mono">
                {error}
              </div>
            )}

            {loading ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8">
                <RefreshCw className="w-5 h-5 text-gold animate-spin" />
                <span className="text-xs font-mono text-zinc-400 mt-2">Accessing terminal files...</span>
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0">
                {/* LOCAL METAL TAB */}
                {activeTab === 'local' && (
                  <div className="flex flex-col gap-4 flex-1">
                    {/* File Drop Area */}
                    <div
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={handleDrop}
                      className={`relative border border-dashed rounded p-6 text-center flex flex-col items-center justify-center transition-colors cursor-pointer ${
                        dragActive ? 'border-gold bg-gold-soft' : 'border-gold/20 bg-[#0A0A0B]/20 hover:bg-[#0A0A0B]/40'
                      }`}
                    >
                      <input
                        type="file"
                        multiple
                        onChange={handleFileInput}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        accept=".txt,.md,.js,.py,.json,.css,.ts,.tsx,.html"
                      />
                      <Upload className="w-6 h-6 text-gold/60 mb-2" />
                      <p className="text-xs font-mono text-zinc-300">Drop files / logs here</p>
                      <p className="text-[10px] text-zinc-500 mt-1">Accepts plain text, markdown, and code</p>
                    </div>

                    {/* Manual Paste */}
                    <div className="flex-1 flex flex-col border border-gold/20 rounded bg-[#0A0A0B]/25 p-3">
                      <span className="text-[10px] font-mono tracking-wider text-gold uppercase font-bold mb-2">Scratchpad / Quick Memory</span>
                      <input
                        type="text"
                        placeholder="Memory Title (e.g. 'Night of the First Compile')"
                        value={manualTitle}
                        onChange={(e) => setManualTitle(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-gold/20 rounded px-2 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-gold mb-2 font-mono"
                      />
                      <textarea
                        placeholder="Paste raw writings, reflections, or system specs..."
                        value={manualContent}
                        onChange={(e) => setManualContent(e.target.value)}
                        className="flex-1 min-h-[100px] w-full bg-[#0A0A0B] border border-gold/20 rounded p-2 text-xs text-zinc-300 placeholder-zinc-500 focus:outline-none focus:border-gold resize-none font-sans leading-relaxed"
                      />
                      <button
                        onClick={handleCreateManual}
                        disabled={!manualTitle || !manualContent}
                        className="w-full mt-2 py-1.5 rounded bg-[#1E1E22] border border-gold/25 hover:bg-gold/10 hover:text-gold text-zinc-200 font-mono text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Save to Active Snippets
                      </button>
                    </div>
                  </div>
                )}

                {/* GMAIL TAB */}
                {activeTab === 'gmail' && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3">
                    {selectedEmail ? (
                      <div className="flex-1 flex flex-col border border-gold/20 bg-[#0A0A0B]/40 rounded p-3 min-h-0">
                        <div className="flex justify-between items-start border-b border-gold/20 pb-2 mb-2">
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-mono font-bold text-gold truncate">{selectedEmail.subject}</h4>
                            <span className="text-[10px] font-mono text-zinc-400 block truncate mt-0.5">From: {selectedEmail.from}</span>
                          </div>
                          <button 
                            onClick={() => setSelectedEmail(null)}
                            className="text-[10px] font-mono text-zinc-400 hover:text-gold px-2 py-1 bg-[#1E1E22] border border-gold/20 rounded"
                          >
                            Back
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto text-xs text-zinc-300 font-mono leading-relaxed bg-[#0A0A0B] p-2 border border-gold/15 rounded whitespace-pre-wrap">
                          {selectedEmail.body || '(No body content fetched)'}
                        </div>
                        <button
                          onClick={() => {
                            onAddSnippet({
                              title: `Email: ${selectedEmail.subject}`,
                              type: 'email',
                              content: `From: ${selectedEmail.from}\nDate: ${selectedEmail.date}\nSubject: ${selectedEmail.subject}\n\n${selectedEmail.body}`,
                              date: selectedEmail.date,
                              sourceName: 'Gmail Sync',
                            });
                            setSelectedEmail(null);
                          }}
                          className="mt-2 py-1.5 bg-gold-soft hover:bg-gold/10 border border-gold/40 text-gold rounded text-xs font-mono flex items-center justify-center gap-1 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Clip as Source Snippet
                        </button>
                      </div>
                    ) : (
                      <div className="flex-1 overflow-y-auto space-y-2">
                        {emails.length === 0 ? (
                          <div className="text-center py-8 text-xs text-zinc-500 font-mono">No matching emails found.</div>
                        ) : (
                          emails.map((email) => (
                             <div 
                              key={email.id}
                              onClick={() => fetchEmailBody(email.id)}
                              className="p-2.5 rounded bg-[#0A0A0B]/30 border border-gold/20 hover:border-gold/50 cursor-pointer transition-colors"
                            >
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-[10px] font-mono text-gold font-semibold truncate max-w-[150px]">{email.from}</span>
                                <span className="text-[9px] font-mono text-zinc-500">{email.date ? new Date(email.date).toLocaleDateString() : ''}</span>
                              </div>
                              <h4 className="text-xs font-mono font-bold text-zinc-200 truncate">{email.subject}</h4>
                              <p className="text-[10px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">{email.snippet}</p>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* GOOGLE DOCS TAB */}
                {activeTab === 'docs' && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3">
                    {selectedDocContent !== null ? (
                      <div className="flex-1 flex flex-col border border-gold/20 bg-[#0A0A0B]/40 rounded p-3 min-h-0">
                        <div className="flex justify-between items-center border-b border-gold/20 pb-2 mb-2">
                          <h4 className="text-xs font-mono font-bold text-gold truncate max-w-[180px]">
                            {docs.find(d => d.id === selectedDocContent)?.name || 'Google Doc Text'}
                          </h4>
                          <button 
                            onClick={() => setSelectedDocContent(null)}
                            className="text-[10px] font-mono text-zinc-400 hover:text-gold px-2 py-1 bg-[#1E1E22] border border-gold/20 rounded"
                          >
                            Back
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto text-xs text-zinc-300 font-sans leading-relaxed bg-[#0A0A0B] p-2.5 border border-gold/15 rounded whitespace-pre-wrap">
                          {selectedDocContent}
                        </div>
                        <button
                          onClick={() => {
                            onAddSnippet({
                              title: docs.find(d => d.id === selectedDocContent)?.name || 'Clipped Google Doc',
                              type: 'doc',
                              content: selectedDocContent,
                              date: new Date().toLocaleDateString(),
                              sourceName: 'Google Docs Sync',
                            });
                            setSelectedDocContent(null);
                          }}
                          className="mt-2 py-1.5 bg-gold-soft hover:bg-gold/10 border border-gold/40 text-gold rounded text-xs font-mono flex items-center justify-center gap-1 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Clip as Source Snippet
                        </button>
                      </div>
                    ) : (
                      <div className="flex-1 overflow-y-auto space-y-2">
                        {docs.length === 0 ? (
                          <div className="text-center py-8 text-xs text-zinc-500 font-mono">No Google Docs found.</div>
                        ) : (
                          docs.map((doc) => (
                            <div 
                              key={doc.id}
                              onClick={() => {
                                fetchDocContent(doc.id, doc.name);
                                setSelectedDocContent(doc.id); // temporary setting to trigger state
                              }}
                              className="p-3 rounded bg-[#0A0A0B]/30 border border-gold/20 hover:border-gold/50 cursor-pointer flex items-center gap-3 transition-colors"
                            >
                              <FileText className="w-4 h-4 text-gold shrink-0" />
                              <div className="min-w-0">
                                <h4 className="text-xs font-mono font-bold text-zinc-200 truncate">{doc.name}</h4>
                                <span className="text-[9px] font-mono text-zinc-500">ID: {doc.id.substring(0, 8)}...</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* DRIVE TAB */}
                {activeTab === 'drive' && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3">
                    {selectedDriveContent !== null ? (
                      <div className="flex-1 flex flex-col border border-gold/20 bg-[#0A0A0B]/40 rounded p-3 min-h-0">
                        <div className="flex justify-between items-center border-b border-gold/20 pb-2 mb-2">
                          <h4 className="text-xs font-mono font-bold text-gold truncate max-w-[180px]">
                            {driveFiles.find(f => f.id === selectedDriveContent)?.name || 'Drive File'}
                          </h4>
                          <button 
                            onClick={() => setSelectedDriveContent(null)}
                            className="text-[10px] font-mono text-zinc-400 hover:text-gold px-2 py-1 bg-[#1E1E22] border border-gold/20 rounded"
                          >
                            Back
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto text-xs text-zinc-300 font-mono leading-relaxed bg-[#0A0A0B] p-2.5 border border-gold/15 rounded whitespace-pre-wrap">
                          {selectedDriveContent}
                        </div>
                        <button
                          onClick={() => {
                            onAddSnippet({
                              title: driveFiles.find(f => f.id === selectedDriveContent)?.name || 'Clipped Drive File',
                              type: 'file',
                              content: selectedDriveContent,
                              date: new Date().toLocaleDateString(),
                              sourceName: 'Google Drive Sync',
                            });
                            setSelectedDriveContent(null);
                          }}
                          className="mt-2 py-1.5 bg-gold-soft hover:bg-gold/10 border border-gold/40 text-gold rounded text-xs font-mono flex items-center justify-center gap-1 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Clip as Source Snippet
                        </button>
                      </div>
                    ) : (
                      <div className="flex-1 overflow-y-auto space-y-2">
                        {driveFiles.length === 0 ? (
                          <div className="text-center py-8 text-xs text-zinc-500 font-mono">No matching text or code files found in Drive.</div>
                        ) : (
                          driveFiles.map((file) => (
                            <div 
                              key={file.id}
                              onClick={() => {
                                fetchDriveFileContent(file.id, file.name);
                                setSelectedDriveContent(file.id); // temporary trigger
                              }}
                              className="p-3 rounded bg-[#0A0A0B]/30 border border-gold/20 hover:border-gold/50 cursor-pointer flex items-center gap-3 transition-colors"
                            >
                              <HardDrive className="w-4 h-4 text-gold shrink-0" />
                              <div className="min-w-0">
                                <h4 className="text-xs font-mono font-bold text-zinc-200 truncate">{file.name}</h4>
                                <span className="text-[9px] font-mono text-zinc-500">{file.mimeType}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* IDENTITIES & KEY VAULT TAB */}
                {activeTab === 'identities' && (
                  <div className="flex-1 flex flex-col min-h-0 gap-3 text-zinc-100">
                    {selectedIdentity ? (
                      // Single identity detail view (Credential Locker & Scanner)
                      <div className="flex-1 flex flex-col border border-gold/20 bg-[#0A0A0B]/40 rounded p-3 min-h-0">
                        <div className="flex justify-between items-center border-b border-gold/20 pb-2 mb-3">
                          <div className="min-w-0 flex-1">
                            <span className="text-[9px] font-mono text-gold uppercase tracking-widest block font-bold">KEY VAULT CONSOLE</span>
                            <h4 className="text-xs font-mono font-bold text-zinc-200 truncate">{selectedIdentity}</h4>
                          </div>
                          <button 
                            onClick={() => {
                              setSelectedIdentity(null);
                              setScanOutput(null);
                            }}
                            className="text-[10px] font-mono text-zinc-300 hover:text-gold px-2.5 py-1 bg-[#1E1E22] border border-gold/20 rounded transition-colors shrink-0"
                          >
                            Back
                          </button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                          {/* 1. SECURE OFFLINE KEY LOCKER */}
                          <div className="p-3 bg-[#050506] border border-gold/15 rounded">
                            <div className="flex items-center gap-1.5 mb-2">
                              <Key className="w-3.5 h-3.5 text-gold animate-pulse" />
                              <span className="text-[10px] font-mono text-gold uppercase font-bold tracking-wider">🔒 Off-Chain Key Locker</span>
                            </div>
                            <p className="text-[10px] text-zinc-400 mb-2 leading-relaxed font-sans">
                              Securely store and bind passwords, SSH keys, or system secrets associated with this digital identity. Stored locally in your secure workspace container.
                            </p>

                            {/* Saved Passwords List */}
                            <div className="space-y-1.5 mb-3">
                              {(!identityPasswords[selectedIdentity] || identityPasswords[selectedIdentity].length === 0) ? (
                                <div className="text-center py-3 bg-[#0A0A0B]/50 border border-dashed border-zinc-800 text-[10px] text-zinc-500 font-mono rounded">
                                  No locked credentials for this identity.
                                </div>
                              ) : (
                                identityPasswords[selectedIdentity].map((pwd, idx) => (
                                  <div 
                                    key={idx}
                                    className="p-2 rounded bg-[#0A0A0B] border border-gold/10 flex items-center justify-between gap-2 group"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] font-mono font-bold text-gold">{pwd.service.toUpperCase()}</span>
                                        {pwd.note && (
                                          <span className="text-[9px] font-mono text-zinc-500">({pwd.note})</span>
                                        )}
                                      </div>
                                      <div className="font-mono text-xs text-zinc-300 select-all tracking-wider mt-1 break-all pr-1">
                                        {pwd.secret}
                                      </div>
                                    </div>
                                    <button
                                      onClick={() => handleDeleteManualPassword(selectedIdentity, idx)}
                                      className="p-1 text-zinc-500 hover:text-red-400 transition-colors hover:bg-red-950/20 rounded shrink-0"
                                      title="Delete credential record"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))
                              )}
                            </div>

                            {/* Add New Credential Form */}
                            <div className="p-2.5 rounded bg-[#0A0A0B]/60 border border-gold/10 space-y-2">
                              <span className="text-[9px] font-mono text-zinc-400 font-bold block uppercase tracking-wide">LOCK NEW CREDENTIAL</span>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  placeholder="Service (e.g. Stripe, SSH)"
                                  value={newPasswordService}
                                  onChange={(e) => setNewPasswordService(e.target.value)}
                                  className="w-full bg-[#050506] border border-gold/20 rounded p-1 text-[10px] text-zinc-200 placeholder-zinc-650 focus:outline-none focus:border-gold font-mono"
                                />
                                <input
                                  type="text"
                                  placeholder="Secret Access Key / Pwd"
                                  value={newPasswordSecret}
                                  onChange={(e) => setNewPasswordSecret(e.target.value)}
                                  className="w-full bg-[#050506] border border-gold/20 rounded p-1 text-[10px] text-zinc-200 placeholder-zinc-650 focus:outline-none focus:border-gold font-mono"
                                />
                              </div>
                              <input
                                type="text"
                                placeholder="Optional description or note"
                                value={newPasswordNote}
                                onChange={(e) => setNewPasswordNote(e.target.value)}
                                className="w-full bg-[#050506] border border-gold/20 rounded p-1 text-[10px] text-zinc-200 placeholder-zinc-650 focus:outline-none focus:border-gold font-sans"
                              />
                              <button
                                onClick={() => handleAddManualPassword(selectedIdentity)}
                                disabled={!newPasswordService || !newPasswordSecret}
                                className="w-full py-1 text-[10px] font-mono text-gold border border-gold/30 rounded bg-[#1E1E22] hover:bg-gold/10 transition-colors disabled:opacity-50 flex items-center justify-center gap-1"
                              >
                                <Plus className="w-3 h-3" /> Lock Credential Record
                              </button>
                            </div>
                          </div>

                          {/* 2. AUTOMATED SOURCE SNIPPETS CRAWLER */}
                          <div className="p-3 bg-[#050506] border border-gold/15 rounded">
                            <div className="flex items-center justify-between mb-2 border-b border-gold/10 pb-1.5">
                              <div className="flex items-center gap-1.5">
                                <Fingerprint className="w-3.5 h-3.5 text-gold" />
                                <span className="text-[10px] font-mono text-gold uppercase font-bold tracking-wider">⚡ Archive Crawler</span>
                              </div>
                              {(!scanOutput && !scanningIdentity) && (
                                <button
                                  onClick={() => handleScanIdentity(selectedIdentity)}
                                  className="text-[9px] font-mono bg-gold-soft hover:bg-gold/15 text-gold border border-gold/30 rounded px-2 py-0.5 transition-colors"
                                >
                                  Crawl Archives
                                </button>
                              )}
                            </div>

                            {scanningIdentity === selectedIdentity ? (
                              <div className="py-4 text-center">
                                <RefreshCw className="w-5 h-5 text-gold animate-spin mx-auto mb-2" />
                                <p className="text-[10px] font-mono text-gold uppercase tracking-widest animate-pulse">CRAWLING CLIPPED MEMOIR SOURCES...</p>
                              </div>
                            ) : scanOutput ? (
                              <div className="space-y-2">
                                <div className="flex justify-between items-center text-[9px] font-mono text-zinc-400">
                                  <span>SCANNED: {scanOutput.matchesInSnippets} SOURCES</span>
                                  <span className="text-gold">STATUS: COMPLETE</span>
                                </div>
                                <div className="space-y-1.5">
                                  {scanOutput.foundCredentials.length === 0 ? (
                                    <div className="text-[10px] font-mono text-zinc-500 leading-relaxed py-2 text-center bg-[#0A0A0B] rounded border border-zinc-900">
                                      No credential strings detected in active clipped snippets. Try uploading setup logs, config files, or emails to your active snippets shelf, then run scan again.
                                    </div>
                                  ) : (
                                    scanOutput.foundCredentials.map((cred, idx) => (
                                      <div 
                                        key={idx}
                                        className="p-2 rounded bg-gold-soft border border-gold/15 text-[10px] space-y-1 font-mono"
                                      >
                                        <div className="flex justify-between text-[9px] text-gold font-bold">
                                          <span>{cred.label.toUpperCase()}</span>
                                          <span className="text-zinc-500 text-[8px] truncate max-w-[120px]" title={`From snippet: ${cred.snippetTitle}`}>
                                            SRC: {cred.snippetTitle}
                                          </span>
                                        </div>
                                        <div className="text-zinc-200 select-all font-semibold tracking-wider font-mono">
                                          {cred.value}
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                                <button
                                  onClick={() => handleScanIdentity(selectedIdentity)}
                                  className="w-full mt-1.5 py-1 bg-[#1E1E22] hover:bg-gold/10 text-gold border border-gold/20 rounded text-[9px] font-mono transition-colors"
                                >
                                  Re-Scan Current Archives
                                </button>
                              </div>
                            ) : (
                              <div className="py-2 text-center font-mono text-zinc-500 text-[10px]">
                                Run the archive crawler to parse clipped notes, workspace emails, and GDocs text for keys or recovery strings.
                                <button
                                  onClick={() => handleScanIdentity(selectedIdentity)}
                                  className="block mx-auto mt-2 text-[10px] font-mono text-gold hover:underline"
                                >
                                  [Run Decryptor Scan]
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      // Identities List view
                      <div className="flex-1 flex flex-col min-h-0 gap-3">
                        <div className="p-3 bg-gold-soft border border-gold/25 rounded text-[11px] font-sans text-zinc-300 leading-relaxed">
                          <p>
                            Select one of your target digital email channels below. You can securely organize access passwords, track key recovery points, and run automated script scans on active sources to extract buried digital keys.
                          </p>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2">
                          {identities.map((email, idx) => {
                            const savedCount = identityPasswords[email]?.length || 0;
                            return (
                              <div 
                                key={idx}
                                className="p-3 rounded bg-[#0A0A0B]/30 border border-gold/20 hover:border-gold/50 transition-colors flex flex-col gap-2 relative group"
                              >
                                <div className="flex justify-between items-start min-w-0">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse shrink-0" />
                                      <h4 className="text-xs font-mono font-bold text-zinc-200 truncate select-all">{email}</h4>
                                    </div>
                                    <div className="flex items-center gap-3 text-[9px] font-mono text-zinc-500 mt-1">
                                      <span className="flex items-center gap-0.5">
                                        <Key className="w-2.5 h-2.5 text-gold" />
                                        {savedCount} Locked Credentials
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-gold/10">
                                  <button
                                    onClick={() => setSelectedIdentity(email)}
                                    className="py-1 text-[9px] font-mono text-gold rounded bg-[#1E1E22] hover:bg-gold/10 border border-gold/20 transition-all text-center uppercase"
                                    title="Open vault and credential locker"
                                  >
                                    Vault Console
                                  </button>

                                  <button
                                    onClick={() => {
                                      setSearchQuery(email);
                                      setActiveTab('gmail');
                                      if (isAuthenticated) {
                                        fetchGmail();
                                      }
                                    }}
                                    className="py-1 text-[9px] font-mono text-zinc-300 rounded bg-[#0A0A0B] hover:bg-[#1E1E22] border border-gold/10 hover:border-gold/30 transition-all text-center uppercase"
                                    title="Search this identity in Workspace Gmail inbox"
                                  >
                                    Gmail Query
                                  </button>

                                  <button
                                    onClick={() => {
                                      setSearchQuery(email);
                                      setActiveTab('drive');
                                      if (isAuthenticated) {
                                        fetchDrive();
                                      }
                                    }}
                                    className="py-1 text-[9px] font-mono text-zinc-300 rounded bg-[#0A0A0B] hover:bg-[#1E1E22] border border-gold/10 hover:border-gold/30 transition-all text-center uppercase"
                                    title="Search this identity inside GDrive files"
                                  >
                                    Drive Query
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* active clipped snippets shelf */}
      <div className="border-t border-gold/25 p-4 bg-[#0A0A0B] min-h-[140px] max-h-[220px] flex flex-col">
        <span className="text-[10px] font-mono tracking-widest text-zinc-400 uppercase font-bold block mb-2 flex justify-between">
          <span>Active Clipped Snippets</span>
          <span className="text-gold">[{snippets.length}]</span>
        </span>
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {snippets.length === 0 ? (
            <div className="text-center py-6 text-[11px] text-zinc-600 font-mono">
              Clip from sources to queue snippets for chapters
            </div>
          ) : (
            snippets.map((snip) => (
              <div 
                key={snip.id}
                className="flex items-center justify-between p-1.5 rounded bg-[#0F0F11] border border-gold/15 group hover:border-gold/35 transition-colors"
              >
                <div className="min-w-0 flex-1 flex items-center gap-2">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    snip.type === 'email' ? 'bg-[#C5A572]' :
                    snip.type === 'doc' ? 'bg-[#C5A572]/70' :
                    snip.type === 'file' ? 'bg-zinc-400' : 'bg-gold'
                  }`} />
                  <div className="min-w-0">
                    <h5 className="text-[11px] font-mono font-bold text-zinc-300 truncate leading-none">{snip.title}</h5>
                    <span className="text-[9px] text-zinc-500 font-mono block mt-0.5">{snip.sourceName}</span>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteSnippet(snip.id)}
                  className="p-1 text-zinc-500 hover:text-gold transition-colors rounded hover:bg-[#1E1E22]"
                  title="Remove snippet"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

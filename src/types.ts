export interface SourceSnippet {
  id: string;
  title: string;
  type: 'email' | 'doc' | 'file' | 'manual';
  content: string;
  date?: string;
  sourceName?: string;
}

export interface Chapter {
  id: string;
  title: string;
  description: string;
  targetPages: number;
  wordCount: number;
  content: string;
  snippets: SourceSnippet[];
  status: 'draft' | 'synthesizing' | 'review' | 'completed';
}

export interface MemoirProject {
  id: string;
  title: string;
  author: string;
  targetPagesMax: number;
  chapters: Chapter[];
  createdAt: string;
  updatedAt: string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  subject?: string;
  from?: string;
  date?: string;
  body?: string;
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  iconLink?: string;
}

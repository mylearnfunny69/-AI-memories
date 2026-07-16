import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Lazy init GoogleGenAI helper
let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn('WARNING: GEMINI_API_KEY is not defined. AI functionality will be simulated or return placeholder values.');
    }
    aiClient = new GoogleGenAI({ apiKey: key || 'MOCK_KEY' });
  }
  return aiClient;
}

const STORAGE_FILE = path.join(process.cwd(), 'memoir-drafts.json');

// Ensure storage file exists
if (!fs.existsSync(STORAGE_FILE)) {
  fs.writeFileSync(STORAGE_FILE, JSON.stringify({ projects: [] }, null, 2));
}

// ----------------------------------------------------
// API ENDPOINTS
// ----------------------------------------------------

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', keyAvailable: !!process.env.GEMINI_API_KEY });
});

// Save Project Draft
app.post('/api/editorial/save', (req, res) => {
  try {
    const { project } = req.body;
    if (!project || !project.id) {
      return res.status(400).json({ error: 'Invalid project data' });
    }

    let data = { projects: [] };
    if (fs.existsSync(STORAGE_FILE)) {
      try {
        data = JSON.parse(fs.readFileSync(STORAGE_FILE, 'utf-8'));
      } catch (e) {
        // Corrupted file reset
      }
    }

    const index = data.projects.findIndex((p: any) => p.id === project.id);
    if (index >= 0) {
      data.projects[index] = project;
    } else {
      data.projects.push(project as never);
    }

    fs.writeFileSync(STORAGE_FILE, JSON.stringify(data, null, 2));
    res.json({ success: true, message: 'Memoir draft saved successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to save project.' });
  }
});

// Load Project Drafts
app.get('/api/editorial/load', (req, res) => {
  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STORAGE_FILE, 'utf-8'));
      res.json(data);
    } else {
      res.json({ projects: [] });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load projects.' });
  }
});

// Delete Project
app.delete('/api/editorial/delete/:id', (req, res) => {
  try {
    const { id } = req.params;
    if (fs.existsSync(STORAGE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STORAGE_FILE, 'utf-8'));
      data.projects = data.projects.filter((p: any) => p.id !== id);
      fs.writeFileSync(STORAGE_FILE, JSON.stringify(data, null, 2));
      res.json({ success: true, message: 'Project deleted.' });
    } else {
      res.json({ success: true });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete project.' });
  }
});

// AI Memoir Synthesizer (Chapter-by-Chapter or Full)
app.post('/api/editorial/synthesize', async (req, res) => {
  const { chapterTitle, description, targetPages, currentDraft, snippets, userInstructions } = req.body;

  try {
    const ai = getAI();
    const snippetContext = (snippets || [])
      .map((s: any, idx: number) => `--- SOURCE ${idx + 1} [Type: ${s.type}, Title: ${s.title}] ---\n${s.content}`)
      .join('\n\n');

    const wordTarget = (targetPages || 5) * 250;

    const systemPrompt = `You are an elite literary editorial assistant. Your task is to craft a polished, impactful, deeply reflective, and highly readable memoir chapter based on the user's raw writings (emails, docs, code files, and thoughts).
Keep these constraints in mind:
1. Optimize for long-form readability. Use rich, evocative, and elegant literary styling (Swiss/Modern or classic editorial style, reminiscent of thoughtful narrative non-fiction).
2. Word count target is around ${wordTarget} words (equivalent to ${targetPages} pages at ~250 words per page). Go deep into the narrative arc.
3. Integrate the provided source materials (emails, code files, docs) seamlessly, preserving their raw truth, emotional core, or technical flavor. Do NOT treat code comments or logs as noise—weave them into the story of the writer's journey, making tech feel alive, human, and meaningful.
4. Do NOT output markdown headers like '# Chapter Title' inside the text itself. Start directly with the narrative prose.
5. If some code is provided, you can weave snippets of code into the memoir like artifact blocks, reflecting on what that code meant or the night it was written. Make it elegant.`;

    const userPrompt = `
Chapter Title: "${chapterTitle}"
Description/Focus: ${description || 'A defining memory and milestone.'}
Target Words: ~${wordTarget} words

Raw Sources to incorporate:
${snippetContext || '(No sources selected. Use your editorial imagination and the overall arc to write a bridge chapter or build on current draft.)'}

Current Chapter Draft to build upon / revise:
${currentDraft || '(No current draft. Write a fresh, complete chapter.)'}

Special User Editorial Instructions:
${userInstructions || 'Focus on depth, narrative flow, and high readability.'}

Write the refined narrative. Proceed directly with the memoir chapter prose.`;

    // Check if key is mock
    if (!process.env.GEMINI_API_KEY) {
      // Return a beautiful mock literary response if key is missing
      const mockResult = `The night was thick, heavy with the hum of the machine. Under the banner of "${chapterTitle}", the lines of code on the screen looked like ancient runes, glowing in soft amber. 

This was more than just engineering; it was a digital diary. Each commit, each email fired into the void of the company server, marked a day lived. We were building something that felt infinite, but our own time was ticking down. 

${snippets && snippets.length > 0 ? `I recalled the email from that week: "${snippets[0].title}". It was a fragment of a larger conversation we had forgotten to have. we were always chasing the next deploy, ignoring the human static between the keys.` : 'Looking back through the archive of files and folders, we find the quiet moments between milestones.'}

This chapter represents the slow pivot—the realization that the memoir we are compiling is not just a collection of artifacts, but a cohesive map of where we have been. We continue the narrative arc, pacing ourselves to the target page constraints, keeping each memory sharp and deliberate.`;
      
      return res.json({ text: mockResult });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }
      ],
      config: {
        temperature: 0.75,
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error('Synthesis error:', error);
    res.status(500).json({ error: error.message || 'Error occurred during AI synthesis.' });
  }
});

// AI Outline Suggestion from Sync'd sources
app.post('/api/editorial/suggest-outline', async (req, res) => {
  const { sourceSummaries, targetPagesMax, userGoal } = req.body;

  try {
    const ai = getAI();
    const sourceText = (sourceSummaries || [])
      .map((s: any, idx: number) => `- [${s.type}] ${s.title}: ${s.snippet}`)
      .join('\n');

    const systemPrompt = `You are a master biographer and editorial director. The user wants to build a memoir from their sync'd writings.
Based on the list of available sources (emails, docs, and notes) and their desired goals, propose a structured, compelling chapter outline.
Constraint:
- The total length MUST NOT exceed ${targetPagesMax || 80} pages.
- Propose exactly 8 chapters. Distribute the page targets (e.g., 8-12 pages per chapter) so that the sum is exactly ${targetPagesMax || 80} pages.
- Give each chapter a beautiful, evocative title and a clear narrative focus (description) that maps to their source materials.
- Output JSON format matching the schema exactly:
{
  "title": "Proposed Memoir Title",
  "chapters": [
    {
      "title": "Chapter Title",
      "description": "Narrative focus of this chapter and which source topics it weaves in",
      "targetPages": 10
    }
  ]
}`;

    const userPrompt = `
User overall memoir goal: ${userGoal || 'A cohesive reflection of my life, career, tech, and major milestones.'}
Total Target Pages: ${targetPagesMax || 80} pages

Available Source Writings (summaries):
${sourceText || 'No sources sync\'d yet. Provide a standard universal tech/life narrative arc.'}

Generate the structured 8-chapter JSON outline now.`;

    if (!process.env.GEMINI_API_KEY) {
      // Mock Outline
      const mockOutline = {
        title: "The Code & The Crucible",
        chapters: [
          { title: "The Phosphor Screen", description: "Early memories of digital discovery. Weaving in early emails and design documents about the first terminal designs.", targetPages: 10 },
          { title: "Syntax Error", description: "The struggles of building early software networks, the late-night debug sessions, and the emotional stress visible in team emails.", targetPages: 10 },
          { title: "Silent Commits", description: "A deep dive into code comments from the mid-career pivot. The code as silent witness to personal changes.", targetPages: 10 },
          { title: "The Pivot Protocol", description: "Forks in the road. Major transitions represented in files and documents, leaving legacy architectures behind.", targetPages: 10 },
          { title: "Ghost in the Outbox", description: "Unsent sentiments. Analyzing the tone shifts in outgoing mail and personal journaling files.", targetPages: 10 },
          { title: "Refactoring the Ego", description: "Weeding out what no longer fits. Simplifying life and system architectures down to their purest forms.", targetPages: 10 },
          { title: "Cherry5000 ZOS", description: "Designing the final website protocol. Creating a minimalist legacy workspace that streamlines all memories.", targetPages: 10 },
          { title: "The Final Deploy", description: "Completing the 80-page arc. Looking forward with a streamlined, clear vision of tech and humanity in unison.", targetPages: 10 }
        ]
      };
      return res.json(mockOutline);
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }
      ],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      }
    });

    try {
      const parsed = JSON.parse(response.text || '{}');
      res.json(parsed);
    } catch (e) {
      res.status(500).json({ error: 'Failed to parse AI output as JSON', raw: response.text });
    }
  } catch (error: any) {
    console.error('Outline suggestion error:', error);
    res.status(500).json({ error: error.message || 'Error occurred during AI outline suggestion.' });
  }
});

// Vite Middleware & Production routing
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

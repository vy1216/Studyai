
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 3002;
const JWT_SECRET = process.env.JWT_SECRET || 'your-default-secret';

// Configure CORS properly
const allowedOrigins = new Set([
  process.env.PUBLIC_FRONTEND_URL || 'http://localhost:8080',
  'http://localhost:5173',
  'http://localhost:8081',
  'https://v4learnease.vercel.app',
]);
const corsOptions = {
  origin: (origin: any, callback: any) => {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(bodyParser.json());
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

const uploadsDir = path.join(__dirname, '../public/uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});
const upload = multer({ storage });

// In-memory storage
const users: any[] = [];
let messages: { user: string; text: string }[] = [];
const materials: any[] = [];
const uploadsIndex = new Map<string, { name: string; url: string; text: string }>();
type MentorSession = { topic?: string; depth?: string; purpose?: string; style?: string; time?: string; knowledge?: string; output?: string; difficulty?: string; mode?: string; completed?: boolean; askedTopic?: string; fallbackAsked?: boolean };
const mentorSessions = new Map<string, MentorSession>();
function isOptionText(t: string): boolean {
  return /^(2[-\s]*line|beginner|intermediate|advanced|exam|interview|project|assignment|curiosity|concept\s*clarity|simple|technical|examples?|analog(?:y|ies)?|visual|step[-\s]*by[-\s]*step|30\s*s|2\s*m|5\s*m|10\s*m|full[-\s]*depth|nothing|basics|halfway|revising|summary|full\s*explanation|diagram|table|mind\s*map|quiz|flashcards?|easy|medium|hard|exam[-\s]*level|interview[-\s]*level|teaching|coaching|revision|exam|interview|skip|fast\s*answer|continue)$/i.test(t.trim());
}
function isSmallTalk(t: string): boolean {
  return /^(hi|hello|hey|thanks|thank\s*you|ok|okay|yo|sup|hola)$/i.test(t.trim());
}
const helpTickets: { id: string; name: string; email: string; message: string; created_at: string }[] = [];
type QuizQuestion = { id: string; type: 'mcq' | 'tf' | 'short'; question: string; options?: string[]; answer: string; topic: string; difficulty: 'easy' | 'medium' | 'hard' };
type Quiz = { id: string; topic: string; questions: QuizQuestion[]; created_at: string };
type QuizAnswer = { questionId: string; answer: string; timeMs: number };
type QuizResult = { id: string; quizId: string; topic: string; score: number; total: number; improvements: { topic: string; count: number }[]; avgTimeMs: number; details: { questionId: string; correct: boolean; timeMs: number; userAnswer: string; explanation: string }[]; created_at: string };
const quizStore = new Map<string, Quiz>();
const quizResults: QuizResult[] = [];

// --- Auth Middleware ---
const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token == null) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// --- Root Endpoint ---
app.get('/', (req, res) => {
  res.json({ message: 'Backend server is running', version: '1.0.0' });
});

// --- Auth Endpoints ---
app.post('/api/register', async (req, res) => {
  const { email, password, username } = req.body;
  if (!email || !password || !username) return res.status(400).json({ error: 'All fields are required' });
  if (users.find(user => user.email === email)) return res.status(400).json({ error: 'User already exists' });
  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = { id: users.length + 1, username, email, password: hashedPassword };
  users.push(newUser);
  res.status(201).json({ message: 'User registered successfully' });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find(user => user.email === email);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: '1h' });
  res.json({ token, user: { id: user.id, email: user.email, username: user.username } });
});

app.post('/api/validate-token', (req, res) => {
    const { token } = req.body;
    if (!token) return res.status(400).json({ valid: false });
    try {
        jwt.verify(token, JWT_SECRET);
        res.json({ valid: true });
    } catch (error) {
        res.status(401).json({ valid: false });
    }
});

// --- Materials Endpoints ---
app.get('/api/materials', (req, res) => {
  res.json(materials);
});

app.post('/api/materials', authenticateToken, upload.single('file'), async (req: any, res) => {
  const { name, description } = req.body;
  const file = req.file;
  if (!name || !file) return res.status(400).json({ error: 'Material name and file are required' });
  const baseUrl = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
  const fileUrl = `${baseUrl}/uploads/${file.filename}`;
  const newMaterial = {
    id: `mat_${Date.now()}`,
    name,
    description: description || '',
    file_url: fileUrl,
    uploader_id: req.user.userId,
    created_at: new Date().toISOString(),
  };
  materials.push(newMaterial);
  try {
    const filePath = path.join(uploadsDir, file.filename);
    let text = '';
    const mime = file.mimetype || '';
    if (mime.includes('pdf')) {
      const dataBuffer = fs.readFileSync(filePath);
      const parsed = await (require('pdf-parse'))(dataBuffer);
      text = parsed.text || '';
    } else if (mime.startsWith('text/')) {
      text = fs.readFileSync(filePath, 'utf-8');
    }
    if (text.length > 20000) {
      text = text.slice(0, 20000);
    }
    uploadsIndex.set(newMaterial.id, { name: file.originalname, url: fileUrl, text });
  } catch (e) {
    console.error('Failed to index material for AI context:', e);
  }
  res.status(201).json(newMaterial);
});

// --- Chat Endpoints ---
app.get('/api/messages', (req, res) => res.json(messages));

app.post('/api/messages', async (req, res) => {
  const userMessage = req.body;
  console.log('Received message:', userMessage);
  
  if (!userMessage.user) {
    return res.status(400).json({ error: 'Message text is required' });
  }
  const source = String(userMessage.source || '').toLowerCase();
  const chatId = String(userMessage.chatId || '');
  const urgent = /(urgent|fast\b|quick\b|just\s*tell\s*me|skip|direct)/i.test(String(userMessage.user));
  const shouldLog = source === 'chat';
  let session: MentorSession | undefined = chatId ? mentorSessions.get(chatId) : undefined;
  if (!session && chatId) {
    session = {};
    mentorSessions.set(chatId, session);
  }
  
  try {
    console.log('Calling Groq API with:', userMessage.user);
    let contextText = '';
    if (Array.isArray(userMessage.fileIds)) {
      for (const id of userMessage.fileIds) {
        const item = uploadsIndex.get(id);
        if (item && item.text) {
          contextText += `

[${item.name}]
${item.text}`;
        }
      }
      if (contextText.length > 20000) {
        contextText = contextText.slice(0, 20000);
      }
    }
    const txtEarly = String(userMessage.user).trim();
    if (source === 'chat' && session) {
      if (/start\s*a\s*new\s*chat|reset/i.test(txtEarly)) {
        mentorSessions.set(chatId, {});
        session = mentorSessions.get(chatId);
        const newMessage = { user: userMessage.user, text: 'Tell me a topic and preferences (optional).', kind: 'fallback', groups: fallbackGroups(), options: ['Skip', 'Fast Answer'] };
        messages.push(newMessage as any);
        return res.status(201).json(newMessage);
      }
      if (isSmallTalk(txtEarly)) {
        session.fallbackAsked = false;
        const newMessage = { user: userMessage.user, text: 'Tell me a topic and preferences (optional).', kind: 'fallback', groups: fallbackGroups(), options: ['Skip', 'Fast Answer'] };
        messages.push(newMessage as any);
        return res.status(201).json(newMessage);
      }
      if (!isOptionText(txtEarly) && txtEarly.length > 3 && (!session.topic || txtEarly.toLowerCase() !== session.topic.toLowerCase())) {
        session.topic = txtEarly;
        session.fallbackAsked = false;
        const newMessage = { user: userMessage.user, text: 'Choose preferences', kind: 'fallback', groups: fallbackGroups(), options: ['Skip', 'Fast Answer'] };
        messages.push(newMessage as any);
        return res.status(201).json(newMessage);
      }
    }
    if (source === 'chat' && session && !session.topic) {
      const t = String(userMessage.user).trim();
      if (!isOptionText(t) && t.length > 2) session.topic = t;
    }
    if (source === 'chat' && session && session.topic && session.askedTopic !== session.topic) {
      session.fallbackAsked = false;
      session.askedTopic = session.topic;
    }
  if (!process.env.GROQ_API_KEY) {
      if (source === 'chat' && session && !urgent) {
        updateSessionWithAnswer(session, String(userMessage.user));
        const txt = String(userMessage.user).trim();
        if (isSmallTalk(txt)) {
          session.fallbackAsked = false;
          const groups = fallbackGroups();
          const newMessage = { user: userMessage.user, text: 'Tell me a topic and preferences (optional).', kind: 'fallback', groups, options: ['Skip', 'Fast Answer'] };
          messages.push(newMessage as any);
          return res.status(201).json(newMessage);
        }
        if (!isOptionText(txt) && txt.length > 3 && (!session.topic || txt.toLowerCase() !== session.topic.toLowerCase())) {
          session.topic = txt;
          session.fallbackAsked = false;
        }
        if (!session.fallbackAsked) {
          session.fallbackAsked = true;
          const groups = fallbackGroups();
          const newMessage = { user: userMessage.user, text: 'Choose preferences', kind: 'fallback', groups, options: ['Skip', 'Fast Answer'] };
          messages.push(newMessage as any);
          return res.status(201).json(newMessage);
        }
        const contextual = contextText ? buildContextAnswer(String(userMessage.user), contextText) : '';
        const final = contextual || generateHelpfulReply(String(userMessage.user));
        const newMessage = { user: userMessage.user, text: final, kind: 'answer' };
        messages.push(newMessage as any);
        return res.status(201).json(newMessage);
      }
      const lead = mentorStyleIntro();
      const core = contextText ? buildContextAnswer(userMessage.user, contextText) : generateHelpfulReply(userMessage.user);
      const text = urgent ? core : `${lead}\n\n${core}`;
      const newMessage = { user: userMessage.user, text, kind: urgent ? 'answer' : 'fallback', options: urgent ? undefined : ['Skip', 'Fast Answer'], groups: urgent ? undefined : fallbackGroups() };
      if (shouldLog) messages.push(newMessage);
      return res.status(201).json(newMessage);
    }
    // Shortcut: for chat, handle only fallback prompts here; let answers fall through to model
    if (source === 'chat' && session) {
      updateSessionWithAnswer(session, String(userMessage.user));
      const txt = String(userMessage.user).trim();
      if (isSmallTalk(txt)) {
        session.fallbackAsked = false;
        const newMessage = { user: userMessage.user, text: 'Tell me a topic and preferences (optional).', kind: 'fallback', groups: fallbackGroups(), options: ['Skip', 'Fast Answer'] };
        messages.push(newMessage as any);
        return res.status(201).json(newMessage);
      }
      if (!isOptionText(txt) && txt.length > 3 && (!session.topic || txt.toLowerCase() !== session.topic.toLowerCase())) {
        session.topic = txt;
        session.fallbackAsked = false;
        const newMessage = { user: userMessage.user, text: 'Choose preferences', kind: 'fallback', groups: fallbackGroups(), options: ['Skip', 'Fast Answer'] };
        messages.push(newMessage as any);
        return res.status(201).json(newMessage);
      }
      if (!urgent && !session.fallbackAsked) {
        session.fallbackAsked = true;
        const newMessage = { user: userMessage.user, text: 'Choose preferences', kind: 'fallback', groups: fallbackGroups(), options: ['Skip', 'Fast Answer'] };
        messages.push(newMessage as any);
        return res.status(201).json(newMessage);
      }
      // For answers, continue to model section below
    }

    const messagesPayload: { role: 'system' | 'user'; content: string }[] = [];
    if (source === 'chat') {
      const sys = 'You are LearnEase AI Mentor. Follow rules strictly: do not loop. Ask at most once, then answer. If urgency or Skip/Fast Answer is indicated, answer directly with headings, summary, explanation, examples, optional mini-quiz. Reuse remembered preferences and topic automatically.';
      messagesPayload.push({ role: 'system', content: sys });
      if (session) {
        const prefs = `Topic: ${session.topic || 'unknown'} | Depth: ${session.depth || 'auto'} | Purpose: ${session.purpose || 'auto'} | Style: ${session.style || 'auto'} | Time: ${session.time || 'auto'} | Output: ${session.output || 'auto'} | Difficulty: ${session.difficulty || 'auto'}`;
        messagesPayload.push({ role: 'system', content: `Preferences: ${prefs}` });
      }
    } else {
      const memStyle = (session?.style || '').toLowerCase();
      const persona = (session?.mode || '').toLowerCase();
      const detect = (q: string) => {
        const s = q.toLowerCase();
        if (/diagram|table|visual|mind\s*map/.test(s)) return 'Visual';
        if (/analogy|story|relat/.test(s)) return 'Relational';
        if (/formula|proof|logic|derive/.test(s)) return 'Analytical';
        if (/example|examples|case\s*study/.test(s)) return 'Example-first';
        if (/step[-\s]*by[-\s]*step|steps/.test(s)) return 'Step-by-step';
        if (/fast|quick|tl;dr|summary|short/.test(s)) return 'Fast';
        if (/explain|why|how/.test(s)) return 'Slow';
        return 'Auto';
      };
      const style = memStyle || detect(String(userMessage.user));
      const mem = `Style: ${style} | Persona: ${persona || 'Auto'}`;
      const sys = [
        'You are LearnEase AI Mentor — emotionally intelligent, personalized, memory-rich, RAG-powered.',
        'Follow NO-hallucination rules: use retrieved DOC_CONTEXT and standard knowledge only. If context missing, say you lack enough info from uploads before general answer.',
        'Ask fallback questions only once if unclear; otherwise answer. Reuse preferences and do not repeat in same session unless topic changes.',
        'Adapt to user learning style and persona automatically.',
        'Structure output strictly: 1) TL;DR 2) Core Explanation (RAG+preferences) 3) Examples 4) Diagram/Table (text) 5) Micro Quiz (1–2) 6) Next steps 7) Source citation.'
      ].join(' ');
      messagesPayload.push({ role: 'system', content: sys });
      messagesPayload.push({ role: 'system', content: `USER_MEMORY: ${mem}` });
      if (contextText) messagesPayload.push({ role: 'system', content: `DOC_CONTEXT: ${contextText}` });
      if (session) {
        const prefs = `SESSION_PREFS: Topic=${session.topic || 'unknown'} Depth=${session.depth || 'auto'} Purpose=${session.purpose || 'auto'} Style=${session.style || 'auto'} Time=${session.time || 'auto'} Output=${session.output || 'auto'} Difficulty=${session.difficulty || 'auto'} Mode=${session.mode || 'auto'}`;
        messagesPayload.push({ role: 'system', content: prefs });
      }
      messagesPayload.push({ role: 'system', content: 'When citing sources, include the file URL like (Source: https://.../uploads/xyz.pdf).' });
    }
    if (contextText) {
      messagesPayload.push({ role: 'system', content: 'Use the following document excerpts as context. If the user asks to reference or read their materials, answer using the provided context only when relevant.' });
      messagesPayload.push({ role: 'user', content: contextText });
    }
    messagesPayload.push({ role: 'user', content: userMessage.user });
    const completion = await groq.chat.completions.create({
      messages: messagesPayload,
      model: GROQ_MODEL,
      temperature: 0.7,
      max_tokens: 1024,
    });
    
    console.log('Groq response received:', JSON.stringify(completion, null, 2));
    const botResponse = completion.choices[0]?.message?.content || 'No response';
    console.log('Bot response:', botResponse);
    
    let botOut = botResponse;
    let payload: any = { user: userMessage.user, text: botOut, kind: 'answer' };
    if (source !== 'chat') {
      const srcs: string[] = [];
      if (Array.isArray(userMessage.fileIds)) {
        for (const id of userMessage.fileIds) {
          const item = uploadsIndex.get(id);
          if (item?.url) srcs.push(item.url);
        }
      }
      if (srcs.length) payload.sources = srcs;
    }
    const newMessage = payload;
    if (shouldLog) messages.push(newMessage);
    res.status(201).json(newMessage);
  } catch (error) {
    console.error('ERROR calling Groq API - Full Error Object:', error);
    console.error('Error message:', error instanceof Error ? error.message : String(error));
    if (error instanceof Error && 'status' in error) {
      console.error('HTTP Status:', (error as any).status);
      console.error('Error details:', (error as any).error || (error as any).response);
    }
    const contextText = Array.isArray(userMessage.fileIds)
      ? userMessage.fileIds.map((id: string) => uploadsIndex.get(id)?.text || '').join('\n')
      : '';
    const lead = mentorStyleIntro();
    const offline = buildContextAnswer(userMessage.user, contextText);
    if (source === 'chat') {
      const text = offline ? `${lead}\n\n${offline}` : lead || generateHelpfulReply(userMessage.user);
      const newMessage = { user: userMessage.user, text, kind: 'fallback', options: ['Skip', 'Fast Answer'], groups: fallbackGroups() };
      if (shouldLog) messages.push(newMessage);
      res.status(201).json(newMessage);
    } else {
      const tl = 'I do not have enough information from your uploaded content. Here’s a general answer.';
      const core = offline || generateHelpfulReply(userMessage.user);
      const ex = `Example: One short example relevant to your query.`;
      const tab = `Table: Key points | Notes\n- Point A | Short note\n- Point B | Short note`;
      const quiz = `Quiz: 1) One quick question 2) Another quick check`;
      const rev = `Next steps: Upload more materials or specify preferences.`;
      const srcs: string[] = [];
      if (Array.isArray(userMessage.fileIds)) {
        for (const id of userMessage.fileIds) {
          const item = uploadsIndex.get(id);
          if (item?.url) srcs.push(item.url);
        }
      }
      const cite = srcs.length ? `(Source: ${srcs.join(', ')})` : '';
      const text = [`TL;DR`, tl, '', `Core Explanation`, core, '', `Examples`, ex, '', `Diagram/Table`, tab, '', `Micro Quiz`, quiz, '', `Revision`, rev, '', `Source`, cite].join('\n');
      const newMessage: any = { user: userMessage.user, text, kind: 'answer' };
      if (srcs.length) newMessage.sources = srcs;
      res.status(201).json(newMessage);
    }
  }
});

app.post('/api/help', (req, res) => {
  const { name, email, message } = req.body || {};
  if (!name || !email || !message) return res.status(400).json({ error: 'Missing fields' });
  const id = `help_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const item = { id, name, email, message, created_at: new Date().toISOString() };
  helpTickets.push(item);
  res.status(201).json({ id });
});

function pickTopicFromMessages(history: { user: string; text: string }[]): string {
  const lastUser = [...history].reverse().find(m => m.user);
  const src = [lastUser?.user || '', lastUser?.text || ''].join(' ').trim();
  return src || 'general knowledge';
}

function buildQuiz(topic: string): Quiz {
  const id = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const base = topic.trim() || 'general knowledge';
  const makeId = (n: number) => `${id}_q${n}`;
  const q: QuizQuestion[] = [];
  const stems = [
    `Which statement about ${base} is most accurate?`,
    `Choose the best example of ${base}.`,
    `Which concept is fundamental to ${base}?`,
    `Identify a misconception about ${base}.`,
    `Select the correct property related to ${base}.`
  ];
  for (let i = 1; i <= 10; i++) {
    const diff = i <= 4 ? 'easy' : i <= 8 ? 'medium' : 'hard';
    if (i % 3 === 1) {
      const correct = `Key principle of ${base}`;
      const options = [correct, `Irrelevant detail about ${base}`, `Common misconception in ${base}`, `Statement not true for ${base}`];
      q.push({ id: makeId(i), type: 'mcq', question: stems[i % stems.length], options, answer: correct, topic: base, difficulty: diff });
    } else if (i % 3 === 2) {
      const answer = i % 2 === 0 ? 'True' : 'False';
      q.push({ id: makeId(i), type: 'tf', question: `The statement about ${base} is correct.`, options: ['True', 'False'], answer, topic: base, difficulty: diff });
    } else {
      q.push({ id: makeId(i), type: 'short', question: `Briefly explain ${base} or list a core element.`, answer: `Core element of ${base}`, topic: base, difficulty: diff });
    }
  }
  const quiz: Quiz = { id, topic: base, questions: q, created_at: new Date().toISOString() };
  quizStore.set(id, quiz);
  return quiz;
}

async function generateQuizWithGroq(topic: string): Promise<Quiz | null> {
  try {
    const id = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const messagesPayload: { role: 'system' | 'user'; content: string }[] = [];
    messagesPayload.push({ role: 'system', content: 'You generate quizzes. Return strict JSON only.' });
    messagesPayload.push({ role: 'user', content: `Create a 10-question quiz for topic: ${topic}. Use types: mcq|tf|short. Include fields: type, question, options (for mcq/tf), answer, topic, difficulty (easy|medium|hard). Return JSON: {"questions":[...]}. Do not include explanations.` });
    const completion = await groq.chat.completions.create({ messages: messagesPayload, model: GROQ_MODEL, temperature: 0.2, max_tokens: 2048 });
    const content = completion.choices[0]?.message?.content || '';
    const start = content.indexOf('{');
    const end = content.lastIndexOf('}');
    const jsonText = start >= 0 && end >= 0 ? content.slice(start, end + 1) : content;
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed?.questions) ? parsed.questions : [];
    const questions: QuizQuestion[] = list.slice(0, 10).map((q: any, idx: number) => ({
      id: `${id}_q${idx + 1}`,
      type: String(q.type) as any,
      question: String(q.question),
      options: Array.isArray(q.options) ? q.options.map((x: any) => String(x)) : undefined,
      answer: String(q.answer),
      topic: String(q.topic || topic),
      difficulty: (q.difficulty === 'easy' || q.difficulty === 'medium' || q.difficulty === 'hard') ? q.difficulty : (idx < 4 ? 'easy' : idx < 8 ? 'medium' : 'hard'),
    }));
    if (questions.length < 10) return null;
    const quiz: Quiz = { id, topic: String(topic), questions, created_at: new Date().toISOString() };
    quizStore.set(id, quiz);
    return quiz;
  } catch {
    return null;
  }
}

app.post('/api/quiz/generate', async (req, res) => {
  try {
    const { topic, history } = req.body || {};
    const base = (topic && String(topic)) || pickTopicFromMessages(Array.isArray(history) ? history : messages);
    let quiz: Quiz | null = null;
    if (process.env.GROQ_API_KEY) {
      quiz = await generateQuizWithGroq(base);
    }
    if (!quiz) {
      quiz = buildQuiz(base);
    }
    res.status(201).json({ id: quiz.id });
  } catch {
    res.status(500).json({ error: 'Failed to generate quiz' });
  }
});

app.get('/api/quiz/:id', (req, res) => {
  const quiz = quizStore.get(req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
  res.json(quiz);
});

app.get('/api/quizzes', (req, res) => {
  res.json(Array.from(quizStore.values()).slice(-20));
});

app.post('/api/quiz/submit', (req, res) => {
  const { quizId, answers } = req.body || {};
  const quiz = quizStore.get(String(quizId));
  if (!quiz || !Array.isArray(answers)) return res.status(400).json({ error: 'Invalid payload' });
  let score = 0;
  const details: { questionId: string; correct: boolean; timeMs: number; userAnswer: string; explanation: string }[] = [];
  const wrongTopics: Record<string, number> = {};
  let totalTime = 0;
  for (const a of answers as QuizAnswer[]) {
    const q = quiz.questions.find(x => x.id === a.questionId);
    if (!q) continue;
    const correct = String(a.answer).trim() === String(q.answer).trim();
    if (correct) score += 1; else wrongTopics[q.topic] = (wrongTopics[q.topic] || 0) + 1;
    totalTime += Number(a.timeMs) || 0;
    const explanation = buildExplanation(q, correct, String(a.answer));
    details.push({ questionId: q.id, correct, timeMs: Number(a.timeMs) || 0, userAnswer: String(a.answer), explanation });
  }
  const improvements = Object.entries(wrongTopics).map(([topic, count]) => ({ topic, count }));
  const avgTimeMs = details.length ? Math.round(totalTime / details.length) : 0;
  const id = `qr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const result: QuizResult = { id, quizId: quiz.id, topic: quiz.topic, score, total: quiz.questions.length, improvements, avgTimeMs, details, created_at: new Date().toISOString() };
  quizResults.push(result);
  res.status(201).json(result);
});

app.get('/api/quiz-results', (req, res) => {
  res.json(quizResults.slice(-20));
});

function buildExplanation(q: QuizQuestion, correct: boolean, userAnswer: string): string {
  const t = q.topic;
  const base = q.type === 'mcq'
    ? `The correct choice reflects a core idea in ${t}.`
    : q.type === 'tf'
    ? `This is ${q.answer.toLowerCase()} based on ${t} principles.`
    : `A concise definition for ${t} is expected here.`;
  const why = correct
    ? `It aligns with ${t} fundamentals and typical examples.`
    : `Your answer (${userAnswer}) misses the ${t} principle captured by the correct answer.`;
  return `${base} ${why}`;
}

app.get('/api/quiz-report/:resultId', (req, res) => {
  const rid = req.params.resultId;
  const result = quizResults.find(r => r.id === rid);
  if (!result) return res.status(404).json({ error: 'Result not found' });
  const quiz = quizStore.get(result.quizId);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
  const joined = result.details.map(d => {
    const q = quiz.questions.find(x => x.id === d.questionId);
    return {
      id: d.questionId,
      type: q?.type || 'mcq',
      question: q?.question || '',
      options: q?.options || [],
      correctAnswer: q?.answer || '',
      userAnswer: d.userAnswer,
      correct: d.correct,
      difficulty: q?.difficulty || 'easy',
      timeMs: d.timeMs,
      explanation: d.explanation,
      topic: q?.topic || result.topic,
    };
  });
  const weakTopics = result.improvements.map(i => i.topic);
  const advice = weakTopics.length === 0 ? [] : weakTopics.map(t => {
    if (/thermodynamics/i.test(t)) return 'Review energy, entropy, and state variables; solve problems on first/second law applications and cycles.';
    if (/integrals?/i.test(t)) return 'Practice definite/indefinite integrals, substitution, and parts; focus on interpreting area and accumulation.';
    if (/photosynthesis/i.test(t)) return 'Revisit steps (light reactions, Calvin cycle) and limiting factors; connect to chlorophyll role and energy conversion.';
    return `Strengthen core concepts in ${t} with targeted exercises and examples.`;
  });
  res.json({ quizId: quiz.id, topic: quiz.topic, score: result.score, total: result.total, avgTimeMs: result.avgTimeMs, items: joined, advice });
});

function buildContextAnswer(query: string, context: string): string {
  const q = (query || '').toLowerCase();
  const words = q.split(/[^a-z0-9]+/).filter(w => w.length >= 3);
  const sentences = (context || '').split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 0);
  const scored = sentences.map(s => {
    const ls = s.toLowerCase();
    const score = words.reduce((acc, w) => acc + (ls.includes(w) ? 1 : 0), 0);
    return { s, score };
  }).sort((a, b) => b.score - a.score);
  const picks = (scored[0]?.score ? scored.filter(x => x.score > 0) : scored).slice(0, 5).map(x => x.s.trim());
  if (picks.length === 0) return '';
  return `Based on your materials, here are relevant excerpts:\n\n - ${picks.join('\n - ')}`;
}

function generateHelpfulReply(query: string): string {
  const q = (query || '').trim();
  if (!q) {
    return 'Please ask a question or upload materials so I can help.';
  }
  if (/photosynthesis/i.test(q)) {
    return 'Photosynthesis converts light energy to chemical energy in plants, producing glucose and oxygen.';
  }
  if (/recursion/i.test(q)) {
    return 'Recursion is defining a function in terms of itself, with a base case to stop.';
  }
  if (/big\s*o/i.test(q)) {
    return 'Big O describes time/space growth with input size; common orders: O(1), O(log n), O(n), O(n log n), O(n^2).';
  }
  return 'I can help. Please upload materials or ask a more specific question for a concise explanation.';
}

// --- Generic File Upload Endpoint ---
app.post('/api/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  const baseUrl = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
  const fileUrl = `${baseUrl}/uploads/${req.file.filename}`;
  const filePath = path.join(uploadsDir, req.file.filename);
  let text = '';
  const mime = req.file.mimetype || '';
  try {
    if (mime.includes('pdf')) {
      const dataBuffer = fs.readFileSync(filePath);
      const parsed = await (require('pdf-parse'))(dataBuffer);
      text = parsed.text || '';
      if (!text || text.trim().length === 0) {
        try {
          const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
          const { createCanvas } = require('canvas');
          const Tesseract = require('tesseract.js');
          const data = new Uint8Array(fs.readFileSync(filePath));
          const pdf = await pdfjsLib.getDocument({ data }).promise;
          const limit = Math.min(pdf.numPages, 2);
          let ocr = '';
          for (let i = 1; i <= limit; i++) {
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 2 });
            const canvas = createCanvas(viewport.width, viewport.height);
            const ctx = canvas.getContext('2d');
            await page.render({ canvasContext: ctx, viewport }).promise;
            const buffer = canvas.toBuffer('image/png');
            const result = await Tesseract.recognize(buffer, 'eng');
            ocr += '\n' + String(result?.data?.text || '');
            if (ocr.length > 20000) break;
          }
          text = ocr.trim();
        } catch {}
      }
    } else if (mime.startsWith('text/')) {
      text = fs.readFileSync(filePath, 'utf-8');
    } else if (mime.startsWith('image/')) {
      try {
        const Tesseract = require('tesseract.js');
        const buffer = fs.readFileSync(filePath);
        const result = await Tesseract.recognize(buffer, 'eng');
        text = String(result?.data?.text || '').trim();
      } catch {}
    }
  } catch {}
  if (text.length > 20000) {
    text = text.slice(0, 20000);
  }
  const id = `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  uploadsIndex.set(id, { name: req.file.originalname, url: fileUrl, text });
  res.json({ id, url: fileUrl, name: req.file.originalname, warning: text ? undefined : 'Indexed without text' });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});







function mentorStyleIntro(): string {
  return 'Let’s personalize this. I’ll ask one quick question at a time. Options: Skip (direct answer), Fast Answer (quick), Continue (next question).';
}

function nextQuestion(s: MentorSession): { key: keyof MentorSession; question: string; options: string[] } | null {
  if (!s.depth) return { key: 'depth', question: 'Choose depth', options: ['2-line', 'Beginner', 'Intermediate', 'Advanced'] };
  if (!s.purpose) return { key: 'purpose', question: 'Purpose of learning', options: ['Exam', 'Interview', 'Project', 'Assignment', 'Concept clarity', 'Curiosity'] };
  if (!s.style) return { key: 'style', question: 'Preferred style', options: ['Simple', 'Technical', 'Examples', 'Analogies', 'Visual diagrams', 'Step-by-step'] };
  if (!s.time) return { key: 'time', question: 'Time', options: ['30s', '2m', '5m', '10m', 'Full-depth'] };
  if (!s.knowledge) return { key: 'knowledge', question: 'What do you know', options: ['Nothing', 'Basics', 'Halfway', 'Revising'] };
  if (!s.output) return { key: 'output', question: 'Output format', options: ['Summary', 'Full explanation', 'Diagram', 'Table', 'Mind map', 'Quiz', 'Flashcards'] };
  if (!s.difficulty) return { key: 'difficulty', question: 'Difficulty of examples', options: ['Easy', 'Medium', 'Hard', 'Exam-level', 'Interview-level'] };
  if (!s.mode) return { key: 'mode', question: 'Learning mode', options: ['Teaching', 'Coaching', 'Revision', 'Exam', 'Interview'] };
  return null;
}

function updateSessionWithAnswer(s: MentorSession, txt: string) {
  const t = (txt || '').toLowerCase();
  if (!s.depth) {
    if (/2[-\s]*line/.test(t)) s.depth = '2-line'; else if (/beginner/.test(t)) s.depth = 'Beginner'; else if (/intermediate/.test(t)) s.depth = 'Intermediate'; else if (/advanced/.test(t)) s.depth = 'Advanced';
  } else if (!s.purpose) {
    if (/exam/.test(t)) s.purpose = 'Exam'; else if (/interview/.test(t)) s.purpose = 'Interview'; else if (/project/.test(t)) s.purpose = 'Project'; else if (/assignment/.test(t)) s.purpose = 'Assignment'; else if (/concept/.test(t)) s.purpose = 'Concept clarity'; else if (/curiosity/.test(t)) s.purpose = 'Curiosity';
  } else if (!s.style) {
    if (/simple/.test(t)) s.style = 'Simple'; else if (/technical/.test(t)) s.style = 'Technical'; else if (/example/.test(t)) s.style = 'Examples'; else if (/analog/.test(t)) s.style = 'Analogies'; else if (/visual/.test(t)) s.style = 'Visual diagrams'; else if (/step[-\s]*by[-\s]*step/.test(t)) s.style = 'Step-by-step';
  } else if (!s.time) {
    if (/30\s*s/.test(t)) s.time = '30s'; else if (/2\s*m/.test(t)) s.time = '2m'; else if (/5\s*m/.test(t)) s.time = '5m'; else if (/10\s*m/.test(t)) s.time = '10m'; else if (/full/.test(t)) s.time = 'Full-depth';
  } else if (!s.knowledge) {
    if (/nothing/.test(t)) s.knowledge = 'Nothing'; else if (/basic/.test(t)) s.knowledge = 'Basics'; else if (/half/.test(t)) s.knowledge = 'Halfway'; else if (/revis/.test(t)) s.knowledge = 'Revising';
  } else if (!s.output) {
    if (/summary/.test(t)) s.output = 'Summary'; else if (/full/.test(t)) s.output = 'Full explanation'; else if (/diagram/.test(t)) s.output = 'Diagram'; else if (/table/.test(t)) s.output = 'Table'; else if (/mind\s*map/.test(t)) s.output = 'Mind map'; else if (/quiz/.test(t)) s.output = 'Quiz'; else if (/flash/.test(t)) s.output = 'Flashcards';
  } else if (!s.difficulty) {
    if (/easy/.test(t)) s.difficulty = 'Easy'; else if (/medium/.test(t)) s.difficulty = 'Medium'; else if (/hard/.test(t)) s.difficulty = 'Hard'; else if (/exam/.test(t)) s.difficulty = 'Exam-level'; else if (/interview/.test(t)) s.difficulty = 'Interview-level';
  } else if (!s.mode) {
    if (/teaching/.test(t)) s.mode = 'Teaching'; else if (/coaching/.test(t)) s.mode = 'Coaching'; else if (/revision/.test(t)) s.mode = 'Revision'; else if (/exam/.test(t)) s.mode = 'Exam'; else if (/interview/.test(t)) s.mode = 'Interview';
  }
}

function formatQuestion(nq: { question: string; options: string[] }): string {
  const opts = nq.options.map(o => `• ${o}`).join('\n');
  const tail = 'Options: Skip • Fast Answer • Continue';
  return `${nq.question}\n${opts}\n${tail}`;
}

function buildPersonalizedAnswer(s: MentorSession, query: string, context: string): string {
  const topic = (s.topic || query || '').trim() || 'your topic';
  const depth = s.depth || 'Beginner';
  const style = s.style || 'Simple';
  const purpose = s.purpose || 'Concept clarity';
  const diff = s.difficulty || 'Easy';
  const out = s.output || 'Full explanation';
  const time = s.time || '5m';
  const know = s.knowledge || 'Basics';
  const header = `${topic} — ${depth} • ${purpose} • ${style}`;
  const core = synthesizeExplanation(topic, depth, style, diff, out, time, know, context);
  const guide = `Plan: ${out} • ${diff} • Time: ${time} • You know: ${know}`;
  const footer = 'Micro-quiz: 1) Define the concept. 2) Give one example. 3) Spot one misconception.';
  return [header, '', core, '', guide, '', footer].join('\n');
}

function fallbackGroups(): { label: string; options: string[] }[] {
  return [
    { label: 'Depth', options: ['2-line', 'Beginner', 'Intermediate', 'Advanced'] },
    { label: 'Purpose', options: ['Exam', 'Interview', 'Project', 'Assignment', 'Curiosity'] },
    { label: 'Style', options: ['Simple', 'Technical', 'Examples', 'Analogies', 'Visual', 'Step-by-step'] },
    { label: 'Time', options: ['30s', '2m', '5m', '10m', 'Full depth'] }
  ];
}

function synthesizeExplanation(topic: string, depth: string, style: string, difficulty: string, output: string, time: string, knowledge: string, context: string): string {
  const t = topic;
  const short = `Summary: ${t} in simple terms.`;
  const def = `What it is: Describe ${t} in one or two sentences, focusing on its core idea and typical use.`;
  const why = `Why it matters: Explain where ${t} is used and why it helps understanding or problem solving.`;
  const keyIdeas = [`Definitions and foundations`, `Important properties or rules`, `Common examples`, `Frequent pitfalls`];
  const learnSteps = ['Clarify the goal or question', 'List knowns and assumptions', 'Apply relevant rules/theorems/methods', 'Work through reasoning/calculations', 'Check and interpret the result'];
  const example = `Example: Provide one concrete example or problem involving ${t}, with a short walkthrough.`;
  const analog = `Analogy: Think of ${t} as something familiar to build intuition.`;
  const ctx = context ? buildContextAnswer(t, context) : '';
  if (/2[-\s]*line/i.test(depth)) {
    const line = `${t}: Give the key idea and one quick example.`;
    return [short, line, ctx].filter(Boolean).join('\n');
  }
  const styleSimple = [
    `Overview`,
    def,
    why,
    `Key ideas: ${keyIdeas.join(', ')}`,
    `Typical steps: ${learnSteps.join(' → ')}`,
    example,
    ctx
  ].filter(Boolean).join('\n\n');
  const styleTechnical = [
    `Overview`,
    def,
    `Formal bits: definitions, properties, theorems/rules, notation`,
    `Methods: algorithms, procedures, or formulas if applicable`,
    `Edge cases: pitfalls and constraints`,
    ctx
  ].filter(Boolean).join('\n\n');
  const styleExamples = [
    `Examples`,
    `Academic: two short examples highlighting different aspects of ${t}`,
    `Real-world: one scenario where ${t} applies`,
    example,
    ctx
  ].filter(Boolean).join('\n\n');
  const styleAnalogies = [
    `Analogy`,
    analog,
    styleSimple,
  ].filter(Boolean).join('\n\n');
  const styleStep = [
    `Step-by-step`,
    `1) Identify the objective`,
    `2) Gather facts and constraints`,
    `3) Choose the method for ${t}`,
    `4) Execute and compute`,
    `5) Validate and reflect`,
    ctx
  ].filter(Boolean).join('\n');
  let body = styleSimple;
  if (/technical/i.test(style)) body = styleTechnical;
  else if (/example/i.test(style)) body = styleExamples;
  else if (/analog/i.test(style)) body = styleAnalogies;
  else if (/step[-\s]*by[-\s]*step/i.test(style)) body = styleStep;
  if (/advanced/i.test(depth)) body += `\n\nAdvanced: discuss deeper methods, proofs, or optimizations relevant to ${t}.`;
  else if (/intermediate/i.test(depth)) body += `\n\nIntermediate: highlight typical applications and common problem patterns for ${t}.`;
  return body;
}








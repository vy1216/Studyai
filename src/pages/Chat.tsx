import { apiUrl, supabase } from "@/lib/utils";

import { Link, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Send, FileUp, Mic, Paperclip, Bot, LayoutDashboard, Users, Trophy, Users2, Settings, HelpCircle, Plus, ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ChangeEvent, useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const Chat = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<{ user: string; text: string; kind?: 'question' | 'answer' | 'fallback'; options?: string[]; groups?: { label: string; options: string[] }[] }[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<{id: string, name: string, url: string}[]>([]);
  const [chatId, setChatId] = useState<string>(() => {
    const existing = localStorage.getItem('le_chat_id');
    if (existing) return existing;
    const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
    localStorage.setItem('le_chat_id', id);
    return id;
  });
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const response = await fetch(apiUrl("/api/messages"));
        const data = await response.json();
        setChatHistory(data);
      } catch (error) {
        console.error("Error fetching messages:", error);
      }
    };

    fetchMessages();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const handleSendMessage = async (content?: string) => {
    const msg = (content ?? message).trim();
    if (msg !== "") {
      try {
        if (/start\s*a\s*new\s*chat|reset/i.test(msg)) {
          const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
          localStorage.setItem('le_chat_id', id);
          setChatId(id);
          setChatHistory([]);
        }
        const response = await fetch(apiUrl("/api/messages"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ user: msg, fileIds: uploadedFiles.map(f => f.id), source: 'chat', chatId }),
        });
        if (!response.ok) throw new Error('Failed to send message');
        const newMessage = await response.json();
        setChatHistory([...chatHistory, newMessage]);
        setMessage("");
      } catch (error) {
        console.error("Error sending message:", error);
      }
    }
  };

  const handlePromptClick = (prompt: string) => {
    setMessage(prompt);
    handleSendMessage(prompt);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setFileName(e.target.files[0].name);
    }
  };

  const handleFileUpload = async () => {
    if (!selectedFile) {
      alert("Please select a file first");
      return;
    }
    if (!supabase) {
      alert("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
      return;
    }
    try {
      const filePath = `user-uploads/${Date.now()}_${selectedFile.name}`;
      const { error } = await supabase.storage.from('uploads').upload(filePath, selectedFile);
      if (error) throw error;
      const { data } = supabase.storage.from('uploads').getPublicUrl(filePath);
      const publicUrl = data.publicUrl;
      try {
        const form = new FormData();
        form.append('file', selectedFile);
        const res = await fetch(apiUrl('/api/upload'), { method: 'POST', body: form });
        if (res.ok) {
          const js = await res.json();
          setUploadedFiles([...uploadedFiles, { id: js.id, name: selectedFile.name, url: publicUrl }]);
        } else {
          setUploadedFiles([...uploadedFiles, { id: filePath, name: selectedFile.name, url: publicUrl }]);
          alert('Indexed upload failed on backend; AI may not use this file in answers.');
        }
      } catch {
        setUploadedFiles([...uploadedFiles, { id: filePath, name: selectedFile.name, url: publicUrl }]);
        alert('Indexed upload failed on backend; AI may not use this file in answers.');
      }
      setSelectedFile(null);
      setFileName("");
      alert("File uploaded successfully!");
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : typeof error === 'string' ? error : String(error);
      alert(msg);
    }
  };

  const handleAttachClick = () => {
    const fileInput = document.getElementById('chat-file-upload') as HTMLInputElement;
    if (fileInput) fileInput.click();
  };

  const handleGenerateQuiz = async () => {
    const topic = (message || '').trim() || (chatHistory[chatHistory.length - 1]?.user || '').trim();
    try {
      const response = await fetch(apiUrl('/api/quiz/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, history: chatHistory }),
      });
      if (!response.ok) throw new Error('Failed to generate quiz');
      const data = await response.json();
      navigate(`/quiz?quizId=${data.id}`);
    } catch (e) {
      alert('Could not generate quiz');
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex aura">
      <aside className="w-64 glass aura-soft p-6 flex flex-col gap-8 sticky top-0 h-screen overflow-y-auto no-scrollbar">
        <div>
          <nav className="flex flex-col space-y-4 mb-8">
            <Link to="/chat" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/chat' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><Bot className="w-5 h-5" /><span>Chat</span></Link>
            <Link to="/dashboard" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/dashboard' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><LayoutDashboard className="w-5 h-5" /><span>Dashboard</span></Link>
            <Link to="/mentor" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/mentor' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><Bot className="w-5 h-5" /><span>AI Tutor</span></Link>
            <Link to="/skill-tree" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/skill-tree' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><ChevronRight className="w-5 h-5" /><span>Progress</span></Link>
            <Link to="/community" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/community' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><Users className="w-5 h-5" /><span>Community</span></Link>
            <Link to="/leaderboard" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/leaderboard' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><Trophy className="w-5 h-5" /><span>Leaderboard</span></Link>
          </nav>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-4">Your Materials</h2>
          <div className="space-y-4">
              <label htmlFor="file-upload" className="w-full cursor-pointer">
                <Button asChild className="w-full rounded-xl">
                  <span className="flex items-center justify-center gap-2"><Plus className="w-4 h-4"/> Add New</span>
                </Button>
              </label>
              <input type="file" className="hidden" id="file-upload" onChange={handleFileChange} />
              {fileName && <p className="text-sm text-gray-400">Selected file: {fileName}</p>}
              {selectedFile && <Button onClick={handleFileUpload} className="w-full">Upload</Button>}
          </div>
          <div className="mt-4">
            {uploadedFiles.map((file, index) => (
              <div key={index} className="flex items-center justify-between p-2 rounded-md glass">
                <p className="text-sm">{file.name}</p>
                <a href={file.url} target="_blank" rel="noopener noreferrer">
                  <Button variant="ghost" size="sm">Open</Button>
                </a>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-auto">
            <nav className="flex flex-col space-y-4">
                <Link to="/profile" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/profile' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><Users2 className="w-5 h-5" /><span>Profile</span></Link>
                <Link to="/settings" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/settings' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><Settings className="w-5 h-5" /><span>Settings</span></Link>
                <Link to="/help" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/help' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}><HelpCircle className="w-5 h-5" /><span>Help</span></Link>
            </nav>
        </div>
      </aside>
      <main className="flex-1 p-8 flex flex-col h-screen overflow-hidden">
        <div className="flex-1 overflow-y-auto mb-8">
          <div className="max-w-3xl mx-auto px-2 space-y-6">
          {chatHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center h-full">
              <div className="mb-8">
                <Avatar className="w-24 h-24 mx-auto mb-4">
                  <AvatarImage src="/avatars/spark-e.png" alt="Spark.E" />
                  <AvatarFallback>SE</AvatarFallback>
                </Avatar>
                <h1 className="text-3xl font-bold">Hello, I'm Spark.E</h1>
              </div>

          <div className="grid grid-cols-2 gap-4 max-w-2xl mx-auto w-full mb-8">
            <div className="glass p-4 rounded-lg text-left cursor-pointer hover:shadow-md" onClick={() => handlePromptClick('Difference between acids and bases')}>
                  <p className="font-semibold">Difference between acids and bases</p>
                </div>
                <div className="glass p-4 rounded-lg text-left cursor-pointer hover:shadow-md" onClick={() => handlePromptClick('Generate a test about DNA')}>
                  <p className="font-semibold">Generate a test about DNA</p>
                </div>
                <div className="glass p-4 rounded-lg text-left cursor-pointer hover:shadow-md" onClick={() => handlePromptClick('Make a rap about the periodic table')}>
                  <p className="font-semibold">Make a rap about the periodic table</p>
                </div>
                <div className="glass p-4 rounded-lg text-left cursor-pointer hover:shadow-md" onClick={() => handlePromptClick('Walk through calculus problem')}>
                  <p className="font-semibold">Walk through calculus problem</p>
                </div>
              </div>
            </div>
          ) : (
            chatHistory.map((chat, index) => (
              <div key={index} className="space-y-2">
                <div className="flex justify-end">
                  <div className="inline-block rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-3 shadow-lg max-w-[80%]">
                    {chat.user}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="inline-block rounded-2xl bg-card/80 backdrop-blur-xl border border-border px-4 py-4 shadow-md max-w-[80%] prose prose-sm">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{chat.text}</ReactMarkdown>
                    {chat.kind === 'fallback' && Array.isArray(chat.groups) && (
                      <div className="mt-3 space-y-2">
                        {chat.groups.map((g, gi) => (
                          <div key={gi} className="flex flex-wrap gap-2 items-center">
                            <span className="text-xs text-gray-400 mr-2">{g.label}:</span>
                            {g.options.map((opt, i) => (
                              <Button key={`${gi}-${i}`} variant="secondary" size="sm" className="rounded-full transition hover:scale-[1.03] hover:ring-1 hover:ring-primary" onClick={() => handleSendMessage(opt)}>
                                {opt}
                              </Button>
                            ))}
                          </div>
                        ))}
                        {Array.isArray(chat.options) && chat.options.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {chat.options.map((opt, i) => (
                              <Button key={`ctl-${i}`} variant="secondary" size="sm" className="rounded-full transition hover:scale-[1.03] hover:ring-1 hover:ring-primary" onClick={() => handleSendMessage(opt)}>
                                {opt}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {chat.kind === 'question' && Array.isArray(chat.options) && chat.options.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {chat.options.map((opt, i) => (
                          <Button key={i} variant="secondary" size="sm" className="rounded-full transition hover:scale-[1.03] hover:ring-1 hover:ring-primary" onClick={() => handleSendMessage(opt)}>
                            {opt}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="w-full max-w-3xl mx-auto">
            <div className="relative max-w-3xl mx-auto w-full">
              <Input
                placeholder="Ask your AI mentor anything..."
                className="glass rounded-2xl pl-14 pr-24 h-14"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              />
              <button type="button" onClick={handleAttachClick} className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer">
                <Paperclip className="w-6 h-6" />
              </button>
              <input type="file" className="hidden" id="chat-file-upload" onChange={handleFileChange} />
              <Button type="submit" className="absolute right-4 top-1/2 -translate-y-1/2 h-10 w-10 bg-primary text-primary-foreground hover:bg-primary/90 rounded-full shadow-md" size="icon" onClick={handleSendMessage}>
                <Send className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex justify-center items-center gap-6 mt-4 text-sm text-gray-400">
              <button className="flex items-center gap-2 hover:text-white"><FileUp className="w-4 h-4" />Web Browsing</button>
              <button className="flex items-center gap-2 hover:text-white"><Search className="w-4 h-4" />Search Academic Papers</button>
              <button className="flex items-center gap-2 hover:text-white"><Mic className="w-4 h-4" />Using {uploadedFiles.length} material(s)</button>
            </div>
            <div className="flex justify-center mt-6">
              <Button onClick={handleGenerateQuiz} className="px-8 py-4 rounded-full">
                Generate 10-Question Quiz
              </Button>
            </div>
          </div>
      </main>
    </div>
  );
};

export default Chat;








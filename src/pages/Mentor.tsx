import { apiUrl, supabase } from "@/lib/utils";

import { Link, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Bell, Bot, LayoutDashboard, LogOut, Search, Settings, Trophy, Users, ArrowRight, HelpCircle, Users2, Plus, Send, ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ChangeEvent, useState, FormEvent, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Define the shape of a message for the chat
interface Message {
  text: string;
  sender: 'user' | 'ai';
  sources?: string[];
}

const Mentor = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // State for uploaded materials
  const [materials, setMaterials] = useState([
    { name: "Data Structures.pdf", pages: 80 },
    { name: "Algorithm Notes", pages: 45 },
    { name: "Python Basics", pages: 32 },
  ]);

  // State for chat
  const [messages, setMessages] = useState<Message[]>([
      { sender: 'ai', text: "Hello! I'm your AI Mentor. I am now connected to a real backend. Let's get started!" }
  ]);
  const [userInput, setUserInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedIds, setUploadedIds] = useState<string[]>([]);
  const [persona, setPersona] = useState<string>('Friendly');
  const [stylePref, setStylePref] = useState<string>('Auto');
  const [tutorId, setTutorId] = useState<string>(() => {
    const existing = localStorage.getItem('le_tutor_id');
    if (existing) return existing;
    const id = `tutor_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
    localStorage.setItem('le_tutor_id', id);
    return id;
  });
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const handleSignOut = () => {
    localStorage.removeItem('authToken');
    navigate("/auth");
  };

  // --- FILE UPLOAD HANDLER ---
    const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      alert(`Uploading ${file.name}...`);
      if (!supabase) {
        alert("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
        return;
      }
      try {
        const filePath = `mentor-materials/${Date.now()}_${file.name}`;
        const { error } = await supabase.storage.from('uploads').upload(filePath, file, { upsert: true });
        if (error) throw error;
        setMaterials(prevMaterials => [...prevMaterials, { name: file.name, pages: 0 }]);
        try {
          const form = new FormData();
          form.append('file', file);
          const res = await fetch(apiUrl('/api/upload'), { method: 'POST', body: form });
          if (res.ok) {
            const js = await res.json();
            setUploadedIds(prev => [...prev, js.id]);
          }
        } catch {}
        alert("File uploaded successfully!");
      } catch (error) {
        alert("Failed to upload file.");
      }
    }
  };

  // --- CHAT SUBMISSION HANDLER ---
  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!userInput.trim() || isLoading) return;

    const userMessage: Message = { text: userInput, sender: 'user' };
    setMessages(prevMessages => [...prevMessages, userMessage]);
    const currentInput = userInput;
    setUserInput("");
    setIsLoading(true);

    try {
      const response = await fetch(apiUrl('/api/messages'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ user: currentInput, fileIds: uploadedIds, source: 'tutor', chatId: tutorId, prefs: { style: stylePref, persona } }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response from AI');
      }

      const aiMessage: Message = await response.json();
      aiMessage.sender = 'ai'; // Ensure sender is 'ai'
      setMessages(prevMessages => [...prevMessages, aiMessage]);

    } catch (error) {
      console.error("Error calling AI function:", error);
      const errorMessage: Message = { text: "Sorry, I couldn't get a response from the backend.", sender: 'ai' };
      setMessages(prevMessages => [...prevMessages, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  
  const handleSuggestedQuestion = (question: string) => {
      setUserInput(question);
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex aura">
      {/* Sidebar */}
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
              <input type="file" onChange={handleFileChange} className="hidden" id="file-upload" />
              {materials.map((material, index) => (
                <div key={index} className="p-3 rounded-md glass flex items-start gap-3">
                    <svg className="w-6 h-6 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    <div><p className="font-semibold text-sm">{material.name}</p><p className="text-xs text-muted-foreground">{material.pages || '...'} pages</p></div>
                </div>
              ))}
          </div>
        </div>

        <div>
             <h2 className="text-lg font-semibold mb-4">Suggested Questions</h2>
             <div className="space-y-3">
                 <div onClick={() => handleSuggestedQuestion('Explain recursion')} className="text-sm p-3 rounded-md glass cursor-pointer transition hover:scale-[1.02]">Explain recursion</div>
                 <div onClick={() => handleSuggestedQuestion('What is Big O notation?')} className="text-sm p-3 rounded-md glass cursor-pointer transition hover:scale-[1.02]">What is Big O notation?</div>
                 <div onClick={() => handleSuggestedQuestion('Compare BFS vs DFS')} className="text-sm p-3 rounded-md glass cursor-pointer transition hover:scale-[1.02]">Compare BFS vs DFS</div>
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

      {/* Main Content */}
      <main className="flex-1 p-8 flex flex-col h-screen overflow-hidden">
        <header className="flex items-center justify-between mb-4 flex-shrink-0">
          <div className="relative w-full max-w-xs"><Input type="search" placeholder="Quick search..." className="glass rounded-full pl-10" /><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" /></div>
          <div className="flex items-center gap-4"><Button variant="outline" className="rounded-full glass"><Bell className="w-5 h-5" /></Button><Button onClick={handleSignOut} className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-full flex items-center gap-2"><span>Logout</span><LogOut className="w-4 h-4" /></Button><Link to="/profile"><div className="p-0.5 rounded-full avatar-aura"><Avatar><AvatarImage src="/avatars/user.png" alt="User" /><AvatarFallback>U</AvatarFallback></Avatar></div></Link></div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto pr-4 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
            {messages.map((message, index) => (
                <div key={index} className={`flex items-start gap-4 ${message.sender === 'user' ? 'justify-end' : ''}`}>
                    {message.sender === 'ai' && <div className="p-2 rounded-full text-white flex-shrink-0 avatar-aura"><Bot className="w-6 h-6"/></div>}
                    <div className={`p-4 rounded-lg max-w-2xl ${message.sender === 'user' ? 'bg-primary text-primary-foreground' : 'glass'}`}>
                        {message.sender === 'user' ? (
                          <p>{message.text}</p>
                        ) : (
                          <div className="prose prose-invert prose-sm">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.text}</ReactMarkdown>
                          </div>
                        )}
                    </div>
                </div>
            ))}
            <div ref={messagesEndRef} />
            </div>
            <div className="space-y-4">
              <Card className="glass">
                <CardHeader>
                  <CardTitle>Preferences</CardTitle>
                  <CardDescription>Adaptive style and persona</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {['Auto','Visual','Relational','Analytical','Example-first','Step-by-step','Fast','Slow'].map(s => (
                      <Button key={s} variant={stylePref===s? 'default':'secondary'} className={`rounded-full transition hover:scale-[1.03] hover:ring-1 hover:ring-primary ${stylePref===s? '':''}`} size="sm" onClick={()=>setStylePref(s)}>{s}</Button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {['Friendly','Strict','Fun','Professional','Gamified','Short-and-crisp','Deep-and-detailed'].map(p => (
                      <Button key={p} variant={persona===p? 'default':'secondary'} className={`rounded-full transition hover:scale-[1.03] hover:ring-1 hover:ring-primary ${persona===p? '':''}`} size="sm" onClick={()=>setPersona(p)}>{p}</Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card className="glass">
                <CardHeader>
                  <CardTitle>Sources</CardTitle>
                  <CardDescription>Used in last answer</CardDescription>
                </CardHeader>
                <CardContent>
                  {messages.filter(m=>m.sender==='ai').slice(-1)[0]?.sources?.length ? (
                    <ul className="text-sm space-y-2">
                      {messages.filter(m=>m.sender==='ai').slice(-1)[0].sources!.map((u, i)=> (
                        <li key={i}><a href={u} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">{u}</a></li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No sources used</p>
                  )}
                </CardContent>
              </Card>
            </div>
            </div>
            {isLoading && (
                <div className="flex items-start gap-4">
                    <div className="p-2 rounded-full text-white flex-shrink-0 avatar-aura"><Bot className="w-6 h-6"/></div>
                    <div className="p-4 rounded-lg glass max-w-lg">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse"></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse delay-75"></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse delay-150"></div>
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* Chat Input */}
        <div className="mt-auto pt-6 flex-shrink-0">
            <form onSubmit={handleSendMessage}>
                <div className="relative">
                  <Input placeholder="Ask anything about your materials..." value={userInput} onChange={e => setUserInput(e.target.value)} className="glass rounded-2xl pl-12 pr-16 h-14"/>
                  <Button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 bg-primary text-primary-foreground hover:bg-primary/90 rounded-full" size="icon" disabled={isLoading}><Send className="w-5 h-5"/></Button>
                </div>
                <p className="text-xs text-center text-gray-500 mt-2">AI trained on your uploaded materials • Context-aware responses</p>
            </form>
        </div>
      </main>
    </div>
  );
};

export default Mentor;



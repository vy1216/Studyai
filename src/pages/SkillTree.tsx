import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Bot, HelpCircle, LayoutDashboard, Settings, Trophy, Users, ChevronRight, Users2, Download, Smile } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ResponsiveContainer, LineChart, Line, RadialBarChart, RadialBar, PolarAngleAxis, BarChart, Bar, XAxis, Tooltip } from "recharts";

const SkillTree = () => {
  const { pathname } = useLocation();
  const progressScore = 76;
  const subjects = [
    { name: 'Calculus', percent: 40, level: 'Intermediate', detail: 'Integration by parts', color: '#60A5FA' },
    { name: 'AI Ethics', percent: 80, level: 'Advanced', detail: 'Philosophy of mind', color: '#34D399' },
    { name: 'Prompt Engineering', percent: 20, level: 'Beginner', detail: 'Live lab practice', color: '#A78BFA' },
  ];
  const trajectory = [
    { day: 'Jan', value: 40 },
    { day: 'Feb', value: 48 },
    { day: 'Mar', value: 52 },
    { day: 'Apr', value: 63 },
    { day: 'May', value: 76 },
  ];
  const habitsDays = 18;
  const quizAccuracy = 84;
  const historyBars = [
    { d: 'M', v: 6 }, { d: 'T', v: 5 }, { d: 'W', v: 7 }, { d: 'T', v: 4 }, { d: 'F', v: 8 }, { d: 'S', v: 6 },
  ];

  const handleDownloadReport = () => {
    const win = window.open('', 'report', 'width=1024,height=768');
    if (!win) return;
    const style = `
      body{font-family:ui-sans-serif,system-ui; margin:24px; color:#0f172a;}
      .grid{display:grid; gap:16px;}
      .row{grid-template-columns:1fr;}
      .card{border:1px solid #e5e7eb; border-radius:16px; padding:16px;}
      .title{font-size:20px; font-weight:600;}
      .muted{color:#64748b;}
      .score{font-size:72px; font-weight:800;}
      .pill{display:inline-block; padding:6px 12px; border-radius:999px; border:1px solid #e5e7eb;}
    `;
    const subjectsHtml = subjects.map(s => `<div class="card"><div class="title">${s.name}</div><div><strong>${s.percent}%</strong> • ${s.level}</div><div class="muted">${s.detail}</div></div>`).join('');
    const html = `
      <html><head><title>Report Card</title><style>${style}</style></head><body>
        <div class="grid row">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;">
              <div>
                <div class="title">AI Progress score</div>
                <div class="score">${progressScore}</div>
                <div class="muted">Overall learning consistency</div>
                <div class="muted">On track to advance by May 25</div>
              </div>
              <div><span class="pill">Learning trajectory</span></div>
            </div>
          </div>
          <div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">${subjectsHtml}</div>
          <div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
            <div class="card"><div class="title">Learning habits</div><div><strong>${habitsDays}</strong> days</div><div class="muted">Daily focus</div></div>
            <div class="card"><div class="title">Quizzes</div><div><strong>${quizAccuracy}%</strong> accuracy</div><div class="muted">This month</div></div>
            <div class="card"><div class="title">Next steps</div><div class="muted">Let's work on improving integration by parts next!</div></div>
          </div>
          <div class="card"><div class="title">History</div><div class="muted">30–day streak • Masters 5 topics</div></div>
        </div>
      </body></html>
    `;
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };
  return (
    <div className="min-h-screen bg-background text-foreground flex aura">
      <aside className="w-64 glass aura-soft p-6 flex flex-col justify-between sticky top-0 h-screen">
        <div>
          <div className="mb-8 flex items-center gap-3">
            <div className="w-6 h-6 rounded-full avatar-aura flex items-center justify-center">
              <ChevronRight className="w-3 h-3 text-white" />
            </div>
            <p className="font-semibold">Progress</p>
          </div>
          <nav className="flex flex-col space-y-2">
            <p className="text-xs text-muted-foreground mb-1">HOME</p>
            <Link to="/dashboard" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/dashboard' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <LayoutDashboard className="w-5 h-5" />
              <span>Dashboard</span>
            </Link>
            <Link to="/chat" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/chat' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <Bot className="w-5 h-5" />
              <span>Chat</span>
            </Link>
            <Link to="/mentor" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/mentor' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <Bot className="w-5 h-5" />
              <span>Mentor</span>
            </Link>
            <Link to="/skill-tree" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/skill-tree' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <ChevronRight className="w-5 h-5" />
              <span>Progress</span>
            </Link>
            <p className="text-xs text-muted-foreground mt-4 mb-1">COMMUNITY</p>
            <Link to="/community" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/community' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <Users className="w-5 h-5" />
              <span>Peers</span>
            </Link>
            <Link to="/leaderboard" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/leaderboard' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <Trophy className="w-5 h-5" />
              <span>Leaderboard</span>
            </Link>
          </nav>
        </div>
        <div>
          <nav className="flex flex-col space-y-2">
            <p className="text-xs text-muted-foreground mb-1">PERSONAL</p>
            <Link to="/profile" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/profile' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <Users2 className="w-5 h-5" />
              <span>Profile</span>
            </Link>
            <Link to="/settings" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/settings' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <Settings className="w-5 h-5" />
              <span>Settings</span>
            </Link>
            <Link to="/help" className={`flex items-center gap-3 p-2 rounded-xl ${pathname === '/help' ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-muted'}`}>
              <HelpCircle className="w-5 h-5" />
              <span>Help</span>
            </Link>
          </nav>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto space-y-8">
          <Card className="glass rounded-3xl">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div>
                  <p className="text-sm text-muted-foreground">AI Progress score</p>
                  <div className="text-7xl font-extrabold leading-none">{progressScore}</div>
                  <div className="mt-2 text-sm text-muted-foreground">Overall learning consistency</div>
                  <div className="text-sm text-muted-foreground">On track to advance by <span className="font-semibold">May 25</span></div>
                </div>
                <div className="w-full md:w-[420px]">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-muted-foreground">Learning trajectory</p>
                    <Button variant="secondary" size="sm" className="rounded-full" onClick={handleDownloadReport}><Download className="w-4 h-4 mr-2"/>Download report</Button>
                  </div>
                  <div className="h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trajectory}>
                        <Line type="monotone" dataKey="value" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2">
                    <div className="h-px w-full bg-muted/50 mb-1"></div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      {trajectory.map(t => (
                        <span key={t.day}>{t.day}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {subjects.map((s) => (
              <Card key={s.name} className="glass rounded-2xl h-full">
                <CardContent className="p-6 h-full flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-semibold">{s.name}</p>
                    <span className="text-xs text-muted-foreground">{s.level}</span>
                  </div>
                  <div className="h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadialBarChart innerRadius="70%" outerRadius="100%" data={[{name:s.name, value:s.percent, fill:s.color}]}
                        startAngle={180} endAngle={0}>
                        <PolarAngleAxis type="number" domain={[0,100]} tick={false} />
                        <RadialBar minAngle={15} background clockWise dataKey="value" />
                      </RadialBarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <p className="text-2xl font-bold leading-none">{s.percent}%</p>
                    <p className="text-sm text-muted-foreground">{s.detail}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            <Card className="glass rounded-2xl h-full">
              <CardContent className="p-6 h-full">
                <p className="font-semibold mb-1">Learning habits</p>
                <div className="text-3xl font-bold">{habitsDays} <span className="text-base font-medium text-muted-foreground">days</span></div>
                <p className="text-sm text-muted-foreground">Daily focus</p>
              </CardContent>
            </Card>
            <Card className="glass rounded-2xl h-full">
              <CardContent className="p-6 h-full">
                <p className="font-semibold mb-1">Quizzes</p>
                <div className="text-3xl font-bold">{quizAccuracy}%</div>
                <p className="text-sm text-muted-foreground">Accuracy this month</p>
              </CardContent>
            </Card>
            <Card className="glass rounded-2xl h-full">
              <CardContent className="p-6 h-full">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-full avatar-aura flex items-center justify-center shadow-md">
                    <Smile className="w-6 h-6 text-white" />
                  </div>
                  <p className="font-semibold">Next steps</p>
                </div>
                <p className="text-sm text-muted-foreground">Let's work on improving integration by parts next!</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="glass rounded-2xl lg:col-span-2">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <p className="font-semibold">History</p>
                  <Button variant="ghost" size="sm">More</Button>
                </div>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={historyBars}>
                      <XAxis dataKey="d" tick={{ fill:'#64748b' }} />
                      <Tooltip cursor={{ fill: 'transparent' }} />
                      <Bar dataKey="v" radius={[8,8,0,0]} fill="#93c5fd" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            <Card className="glass rounded-2xl">
              <CardContent className="p-6">
                <p className="font-semibold mb-2">Achievements</p>
                <ul className="space-y-2 text-sm">
                  <li><span className="font-semibold">ckitea</span> • 30–day streak</li>
                  <li><span className="font-semibold">Deep Thinker</span> • Masters 5 topics</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SkillTree;

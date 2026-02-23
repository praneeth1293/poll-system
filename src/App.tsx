import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { io, Socket } from 'socket.io-client';
import { 
  LogIn, 
  Vote as VoteIcon, 
  BarChart3, 
  ShieldCheck, 
  History, 
  LogOut,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  User as UserIcon,
  LayoutDashboard
} from 'lucide-react';
import { User, Poll, PollOption, VoteHistory } from './types';

// Components
const Login = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        const user = await res.json();
        onLogin(user);
      } else {
        setError('Invalid username or password');
      }
    } catch (err) {
      setError('Connection error');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#E4E3E0] p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] p-8"
      >
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 bg-[#141414] text-white">
            <LogIn size={24} />
          </div>
          <h1 className="text-2xl font-bold uppercase tracking-tight">Poll Platform</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold uppercase mb-2 opacity-50">Username</label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full border-b-2 border-[#141414] py-2 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
              placeholder="Enter username"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase mb-2 opacity-50">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border-b-2 border-[#141414] py-2 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
              placeholder="••••••••"
              required
            />
          </div>
          
          {error && (
            <div className="flex items-center gap-2 text-red-600 text-sm font-medium">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <button 
            type="submit"
            className="w-full bg-[#141414] text-white py-4 font-bold uppercase tracking-widest hover:bg-emerald-600 transition-colors flex items-center justify-center gap-2"
          >
            Enter Platform
          </button>
        </form>
        
        <div className="mt-8 pt-6 border-t border-gray-100 text-center">
          <p className="text-xs text-gray-400 font-mono italic">
            Hint: admin / admin123 or user1 / user123
          </p>
        </div>
      </motion.div>
    </div>
  );
};

function PollCard({ poll, onSelect }: { poll: Poll, onSelect: (id: number) => void, key?: any }) {
  return (
    <motion.div 
      whileHover={{ x: 4 }}
      onClick={() => onSelect(poll.id)}
      className="group flex items-center justify-between p-6 border-b border-[#141414] hover:bg-[#141414] hover:text-white transition-all cursor-pointer"
    >
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-bold uppercase opacity-50 group-hover:opacity-70 tracking-widest">Poll #{poll.id}</span>
        <h3 className="text-xl font-medium tracking-tight">{poll.question}</h3>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1 border border-current rounded-full text-xs font-bold uppercase">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Active
        </div>
        <BarChart3 size={20} className="opacity-30 group-hover:opacity-100" />
      </div>
    </motion.div>
  );
}

const PollDetail = ({ pollId, user, onBack }: { pollId: number, user: User, onBack: () => void }) => {
  const [poll, setPoll] = useState<Poll | null>(null);
  const [voted, setVoted] = useState(false);
  const [error, setError] = useState('');
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    fetchPoll();
    const newSocket = io();
    setSocket(newSocket);

    newSocket.on(`poll-update-${pollId}`, (results: { [key: number]: number }) => {
      setPoll(prev => {
        if (!prev || !prev.options) return prev;
        const newOptions = prev.options.map(opt => ({
          ...opt,
          vote_count: results[opt.id] || 0
        }));
        return { ...prev, options: newOptions };
      });
    });

    return () => {
      newSocket.disconnect();
    };
  }, [pollId]);

  const fetchPoll = async () => {
    const res = await fetch(`/api/polls/${pollId}`);
    const data = await res.json();
    setPoll(data);
  };

  const handleVote = async (optionId: number) => {
    try {
      const res = await fetch(`/api/polls/${pollId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      if (res.ok) {
        setVoted(true);
        setError('');
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to vote');
      }
    } catch (err) {
      setError('Connection error');
    }
  };

  if (!poll) return <div className="p-8 font-mono">Loading poll data...</div>;

  const totalVotes = poll.options?.reduce((acc, curr) => acc + (curr.vote_count || 0), 0) || 0;

  return (
    <div className="max-w-4xl mx-auto p-8">
      <button onClick={onBack} className="flex items-center gap-2 text-xs font-bold uppercase mb-8 hover:underline">
        ← Back to Polls
      </button>

      <div className="mb-12">
        <span className="text-xs font-bold uppercase opacity-50 tracking-widest mb-2 block">Current Poll</span>
        <h1 className="text-4xl font-bold tracking-tighter uppercase leading-none">{poll.question}</h1>
      </div>

      <div className="grid gap-4">
        {poll.options?.map((option) => {
          const percentage = totalVotes > 0 ? Math.round(((option.vote_count || 0) / totalVotes) * 100) : 0;
          
          return (
            <div key={option.id} className="relative group">
              <button
                disabled={voted}
                onClick={() => handleVote(option.id)}
                className={`w-full text-left p-6 border border-[#141414] transition-all relative overflow-hidden ${
                  voted ? 'cursor-default' : 'hover:bg-[#141414] hover:text-white'
                }`}
              >
                <div 
                  className="absolute left-0 top-0 bottom-0 bg-emerald-500/10 transition-all duration-1000" 
                  style={{ width: `${percentage}%` }}
                />
                
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-sm opacity-50">0{option.id}</span>
                    <span className="text-xl font-medium">{option.text}</span>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <div className="text-2xl font-bold font-mono leading-none">{percentage}%</div>
                      <div className="text-[10px] font-bold uppercase opacity-50">{option.vote_count} votes</div>
                    </div>
                    {!voted && <VoteIcon size={20} className="opacity-0 group-hover:opacity-100 transition-opacity" />}
                  </div>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {voted && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 p-4 bg-emerald-50 border border-emerald-500 text-emerald-700 flex items-center gap-3"
          >
            <CheckCircle2 size={20} />
            <span className="font-bold uppercase text-xs tracking-wider">Vote recorded successfully. Results update in real-time.</span>
          </motion.div>
        )}
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 p-4 bg-red-50 border border-red-500 text-red-700 flex items-center gap-3"
          >
            <AlertCircle size={20} />
            <span className="font-bold uppercase text-xs tracking-wider">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AdminDashboard = ({ onBack }: { onBack: () => void }) => {
  const [polls, setPolls] = useState<Poll[]>([]);
  const [selectedPollId, setSelectedPollId] = useState<number | null>(null);
  const [history, setHistory] = useState<{ activeVotes: any[], history: any[] }>({ activeVotes: [], history: [] });

  useEffect(() => {
    fetchPolls();
  }, []);

  useEffect(() => {
    if (selectedPollId) fetchHistory(selectedPollId);
  }, [selectedPollId]);

  const fetchPolls = async () => {
    const res = await fetch('/api/polls');
    const data = await res.json();
    setPolls(data);
  };

  const fetchHistory = async (id: number) => {
    const res = await fetch(`/api/admin/polls/${id}/history`);
    const data = await res.json();
    setHistory(data);
  };

  const handleRelease = async (voteId: number) => {
    const res = await fetch('/api/admin/release', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voteId }),
    });
    if (res.ok && selectedPollId) {
      fetchHistory(selectedPollId);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-8">
      <div className="flex items-center justify-between mb-12">
        <div>
          <button onClick={onBack} className="text-xs font-bold uppercase mb-2 hover:underline block">← Back to Platform</button>
          <h1 className="text-4xl font-bold tracking-tighter uppercase">Moderation Control</h1>
        </div>
        <div className="p-4 bg-[#141414] text-white flex items-center gap-3">
          <ShieldCheck size={24} />
          <span className="font-bold uppercase tracking-widest text-xs">Admin Access</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 border border-[#141414]">
          <div className="p-4 bg-[#141414] text-white text-xs font-bold uppercase tracking-widest">Select Poll</div>
          {polls.map(p => (
            <button 
              key={p.id}
              onClick={() => setSelectedPollId(p.id)}
              className={`w-full text-left p-4 border-b border-[#141414] hover:bg-gray-100 transition-colors flex items-center justify-between ${selectedPollId === p.id ? 'bg-gray-100' : ''}`}
            >
              <span className="font-medium">{p.question}</span>
              {selectedPollId === p.id && <div className="w-2 h-2 rounded-full bg-emerald-500" />}
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 space-y-8">
          {selectedPollId ? (
            <>
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <VoteIcon size={18} />
                  <h2 className="text-sm font-bold uppercase tracking-widest">Active Votes (IP Restricted)</h2>
                </div>
                <div className="border border-[#141414] overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b border-[#141414] font-mono text-[10px] uppercase font-bold opacity-50">
                      <tr>
                        <th className="p-4">IP Address</th>
                        <th className="p-4">Option</th>
                        <th className="p-4">Timestamp</th>
                        <th className="p-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {history.activeVotes.map(v => (
                        <tr key={v.id} className="hover:bg-gray-50">
                          <td className="p-4 font-mono">{v.ip_address}</td>
                          <td className="p-4 font-medium">{v.option_text}</td>
                          <td className="p-4 text-xs opacity-50">{new Date(v.timestamp).toLocaleString()}</td>
                          <td className="p-4 text-right">
                            <button 
                              onClick={() => handleRelease(v.id)}
                              className="text-[10px] font-bold uppercase px-3 py-1 border border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-all"
                            >
                              Release IP
                            </button>
                          </td>
                        </tr>
                      ))}
                      {history.activeVotes.length === 0 && (
                        <tr><td colSpan={4} className="p-8 text-center opacity-30 italic">No active votes for this poll</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-4">
                  <History size={18} />
                  <h2 className="text-sm font-bold uppercase tracking-widest">Audit Trail (Released History)</h2>
                </div>
                <div className="border border-[#141414] overflow-hidden opacity-70">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b border-[#141414] font-mono text-[10px] uppercase font-bold opacity-50">
                      <tr>
                        <th className="p-4">IP Address</th>
                        <th className="p-4">Previous Vote</th>
                        <th className="p-4">Released At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {history.history.map(h => (
                        <tr key={h.id}>
                          <td className="p-4 font-mono">{h.ip_address}</td>
                          <td className="p-4">{h.option_text}</td>
                          <td className="p-4 text-xs opacity-50">{new Date(h.released_at).toLocaleString()}</td>
                        </tr>
                      ))}
                      {history.history.length === 0 && (
                        <tr><td colSpan={3} className="p-8 text-center opacity-30 italic">No history records</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12 border border-dashed border-[#141414] opacity-30">
              <RefreshCw size={48} className="mb-4 animate-spin-slow" />
              <p className="font-bold uppercase tracking-widest text-xs">Select a poll to view moderation data</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [selectedPollId, setSelectedPollId] = useState<number | null>(null);
  const [view, setView] = useState<'list' | 'admin'>('list');

  useEffect(() => {
    if (user) fetchPolls();
  }, [user]);

  const fetchPolls = async () => {
    const res = await fetch('/api/polls');
    const data = await res.json();
    setPolls(data);
  };

  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="min-h-screen bg-[#E4E3E0] text-[#141414] font-sans">
      {/* Navigation */}
      <nav className="bg-white border-b border-[#141414] px-8 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => { setView('list'); setSelectedPollId(null); }}>
            <div className="w-8 h-8 bg-[#141414] text-white flex items-center justify-center font-bold">P</div>
            <span className="font-bold uppercase tracking-tighter text-lg">Poll.Live</span>
          </div>
          <div className="hidden md:flex items-center gap-6">
            <button 
              onClick={() => { setView('list'); setSelectedPollId(null); }}
              className={`text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${view === 'list' ? 'opacity-100' : 'opacity-40 hover:opacity-100'}`}
            >
              <LayoutDashboard size={14} />
              Polls
            </button>
            {user.role === 'admin' && (
              <button 
                onClick={() => setView('admin')}
                className={`text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${view === 'admin' ? 'opacity-100' : 'opacity-40 hover:opacity-100'}`}
              >
                <ShieldCheck size={14} />
                Moderation
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border border-[#141414]">
            <UserIcon size={16} />
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase opacity-50 leading-none">{user.role}</span>
              <span className="text-xs font-bold leading-none">{user.username}</span>
            </div>
          </div>
          <button 
            onClick={() => setUser(null)}
            className="p-2 hover:bg-red-50 hover:text-red-600 transition-colors"
            title="Logout"
          >
            <LogOut size={20} />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="py-12">
        <AnimatePresence mode="wait">
          {view === 'admin' ? (
            <motion.div key="admin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <AdminDashboard onBack={() => setView('list')} />
            </motion.div>
          ) : selectedPollId ? (
            <motion.div key="detail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <PollDetail pollId={selectedPollId} user={user} onBack={() => setSelectedPollId(null)} />
            </motion.div>
          ) : (
            <motion.div 
              key="list" 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="max-w-4xl mx-auto px-8"
            >
              <div className="mb-12">
                <h2 className="text-5xl font-bold tracking-tighter uppercase mb-2">Active Polls</h2>
                <p className="text-lg opacity-60 italic serif">Select a topic below to cast your real-time vote.</p>
              </div>
              <div className="bg-white border border-[#141414] shadow-[12px_12px_0px_0px_rgba(20,20,20,1)]">
                {polls.map(poll => (
                  <PollCard key={poll.id} poll={poll} onSelect={setSelectedPollId} />
                ))}
                {polls.length === 0 && (
                  <div className="p-12 text-center opacity-30 italic font-mono">No active polls found.</div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#141414] mt-24 py-12 px-8">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div>
            <div className="font-bold uppercase tracking-tighter text-xl mb-2">Poll.Live</div>
            <p className="text-xs opacity-50 max-w-xs uppercase font-bold tracking-widest">Secure, Real-Time Polling Infrastructure with IP-Based Verification.</p>
          </div>
          <div className="flex gap-12">
            <div>
              <div className="text-[10px] font-bold uppercase opacity-30 mb-4 tracking-widest">System Status</div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                All Systems Operational
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase opacity-30 mb-4 tracking-widest">Security</div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase">
                <ShieldCheck size={14} className="text-emerald-600" />
                IP Restricted
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

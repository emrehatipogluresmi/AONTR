
import React, { useState, useRef, useEffect } from 'react';
import { streamChatResponse, expandPrompt } from '../services/geminiService';
import { Message, ChatSession } from '../types';

const AionChat: React.FC = () => {
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const saved = localStorage.getItem('aion_sessions');
    return saved ? JSON.parse(saved) : [];
  });
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const currentSession = sessions.find(s => s.id === currentSessionId);
  const messages = currentSession?.messages || [];

  useEffect(() => {
    localStorage.setItem('aion_sessions', JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const handleExpandPrompt = async () => {
    if (!input.trim() || isExpanding) return;
    setIsExpanding(true);
    try {
      const expanded = await expandPrompt(input);
      setInput(expanded);
    } catch (error) {
      console.error(error);
    } finally {
      setIsExpanding(false);
    }
  };

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'Yeni Sohbet',
      messages: [],
      updatedAt: Date.now(),
    };
    setSessions([newSession, ...sessions]);
    setCurrentSessionId(newSession.id);
  };

  const deleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessions(prev => prev.filter(s => s.id !== id));
    if (currentSessionId === id) setCurrentSessionId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    let sessionId = currentSessionId;
    if (!sessionId) {
      const newSession: ChatSession = {
        id: Date.now().toString(),
        title: input.slice(0, 30) + (input.length > 30 ? '...' : ''),
        messages: [],
        updatedAt: Date.now(),
      };
      setSessions(prev => [newSession, ...prev]);
      setCurrentSessionId(newSession.id);
      sessionId = newSession.id;
    }

    const userMsg: Message = { role: 'user', content: input, timestamp: Date.now() };
    const initialModelMsg: Message = { role: 'model', content: '', timestamp: Date.now() };

    setSessions(prev => prev.map(s => 
      s.id === sessionId 
        ? { ...s, messages: [...s.messages, userMsg, initialModelMsg], updatedAt: Date.now() }
        : s
    ));

    setInput('');
    setIsStreaming(true);

    try {
      let fullText = "";
      for await (const chunk of streamChatResponse(userMsg.content, [])) {
        fullText += chunk;
        setSessions(prev => prev.map(s => 
          s.id === sessionId 
            ? { 
                ...s, 
                messages: s.messages.map((m, idx) => 
                  idx === s.messages.length - 1 ? { ...m, content: fullText } : m
                ) 
              }
            : s
        ));
      }
    } catch (error) {
      console.error("Chat error:", error);
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="flex h-full w-full relative overflow-hidden bg-black">
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-[45] lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <div className={`fixed lg:relative inset-y-0 left-0 z-50 w-72 glass border-r border-white/5 transition-all duration-700 cubic-bezier(0.23, 1, 0.32, 1) ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:ml-[-288px]'}`}>
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center justify-between mb-8">
            <button 
              onClick={createNewSession}
              className="flex items-center justify-center gap-2 flex-1 py-3 rounded-xl bg-white/[0.03] border border-white/10 hover:bg-white/5 transition-all text-[11px] font-bold tracking-widest text-white/80 uppercase"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
              Yeni Akıl
            </button>
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="ml-3 p-2.5 text-white/20 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-2 custom-scrollbar">
            <p className="text-[9px] text-white/20 uppercase tracking-[0.3em] mb-4 pl-1">Bilişsel Geçmiş</p>
            {sessions.map(session => (
              <div 
                key={session.id}
                onClick={() => setCurrentSessionId(session.id)}
                className={`group flex items-center justify-between p-3.5 rounded-xl cursor-pointer transition-all duration-300 ${currentSessionId === session.id ? 'bg-white/10 text-white shadow-xl' : 'text-white/30 hover:text-white/60 hover:bg-white/[0.02]'}`}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className={`w-1.5 h-1.5 squircle shrink-0 transition-colors ${currentSessionId === session.id ? 'bg-white shadow-[0_0_8px_white]' : 'bg-white/10'}`} />
                  <span className="text-xs truncate font-light tracking-wide">{session.title}</span>
                </div>
                <button onClick={(e) => deleteSession(e, session.id)} className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400/80 transition-opacity">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-6 border-t border-white/5 opacity-50">
             <div className="flex items-center gap-3">
                <div className="w-8 h-8 squircle glass flex items-center justify-center border-white/10">
                   <div className="w-2.5 h-2.5 bg-white/40 squircle" />
                </div>
                <div className="flex flex-col">
                   <span className="text-[10px] text-white/60 font-bold uppercase tracking-widest">AION Core</span>
                   <span className="text-[9px] text-white/30 uppercase tracking-tighter">Secure Link</span>
                </div>
             </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col relative pt-24 min-w-0 transition-all duration-700 ease-in-out">
        <div className="absolute inset-0 aion-gradient pointer-events-none -z-10" />

        {!isSidebarOpen && (
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="absolute top-28 left-6 z-40 p-3.5 glass rounded-2xl text-white/40 hover:text-white transition-all shadow-2xl animate-[fadeIn_0.5s_ease-out]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
          </button>
        )}

        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-6 lg:px-20 space-y-12 pb-40 pt-10 scroll-smooth"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center space-y-10 animate-[fadeIn_1s_ease-out]">
              <div className="w-24 h-24 glass squircle flex items-center justify-center border-white/10 relative">
                <div className="w-12 h-12 bg-white squircle shadow-[0_0_50px_rgba(255,255,255,0.4)]" />
                <div className="absolute inset-0 bg-white/5 animate-pulse rounded-[2rem]" />
              </div>
              <div className="text-center space-y-4 max-w-sm">
                <h1 className="text-4xl font-light tracking-tight text-white/90">AION Akıl</h1>
                <p className="text-white/30 font-light text-sm leading-relaxed tracking-wide">
                  Bilişsel arayüz hazır. Fikirlerinizi gerçeğe dönüştürmek için buradayım.
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div 
                key={i} 
                className={`flex gap-6 group animate-[fadeIn_0.5s_ease-out] ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'model' && (
                  <div className="w-10 h-10 glass squircle shrink-0 flex items-center justify-center border-white/10 mt-1 shadow-lg">
                    <div className="w-4 h-4 bg-white/60 squircle" />
                  </div>
                )}
                <div className={`max-w-[85%] lg:max-w-[75%] rounded-[1.5rem] px-7 py-5 text-[15px] leading-relaxed font-light ${
                  msg.role === 'user' 
                  ? 'glass bg-white/[0.06] text-white shadow-2xl border-white/10' 
                  : 'text-white/80 prose prose-invert max-w-none'
                }`}>
                  {msg.content || (isStreaming && i === messages.length - 1 ? <div className="flex gap-2 h-6 items-center"><div className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce" /><div className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce [animation-delay:-0.15s]" /><div className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce [animation-delay:-0.3s]" /></div> : "")}
                </div>
                {msg.role === 'user' && (
                  <div className="w-10 h-10 glass rounded-full shrink-0 flex items-center justify-center border-white/10 mt-1 shadow-inner">
                     <div className="w-4 h-4 rounded-full bg-white/10" />
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-8 lg:px-32 bg-gradient-to-t from-black via-black/95 to-transparent z-40">
          <form 
            onSubmit={handleSubmit}
            className="max-w-4xl mx-auto relative group"
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="AION'un derinliklerine sor..."
              className="w-full bg-white/[0.03] backdrop-blur-3xl border border-white/10 rounded-2xl px-8 py-6 text-sm focus:outline-none focus:border-white/40 focus:bg-white/[0.06] transition-all duration-700 text-white placeholder-white/10 pr-32 shadow-[0_0_50px_rgba(0,0,0,0.5)] resize-none"
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex gap-2">
              <button
                type="button"
                onClick={handleExpandPrompt}
                disabled={!input.trim() || isExpanding}
                className="w-12 h-12 rounded-xl flex items-center justify-center glass border-white/10 text-white/40 hover:text-white/80 hover:bg-white/5 transition-all duration-300"
                title="AI ile Geliştir"
              >
                {isExpanding ? (
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                )}
              </button>
              <button
                type="submit"
                disabled={!input.trim() || isStreaming}
                className="w-12 h-12 rounded-xl flex items-center justify-center text-black bg-white hover:scale-105 active:scale-95 disabled:bg-white/5 disabled:text-white/10 transition-all duration-500 shadow-[0_0_30px_rgba(255,255,255,0.25)]"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </form>
          <div className="flex justify-center gap-8 mt-6 opacity-20 pointer-events-none">
             <p className="text-[8px] tracking-[0.4em] uppercase font-bold">Aion Intelligence</p>
             <p className="text-[8px] tracking-[0.4em] uppercase font-bold">End-to-End Encryption</p>
             <p className="text-[8px] tracking-[0.4em] uppercase font-bold">V 3.0.1 PRO</p>
          </div>
        </div>
      </div>
      
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(15px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .custom-scrollbar::-webkit-scrollbar { width: 2px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
        .prose p { margin-bottom: 1.25rem; font-weight: 300; }
        .prose strong { color: white; font-weight: 500; }
        .prose code { background: rgba(255,255,255,0.08); padding: 0.2rem 0.4rem; border-radius: 6px; font-size: 0.9em; font-weight: 400; color: #60a5fa; }
        .prose pre { background: rgba(255,255,255,0.03); padding: 1.5rem; border-radius: 1.5rem; border: 1px solid rgba(255,255,255,0.08); overflow-x: auto; margin: 1.5rem 0; }
      `}</style>
    </div>
  );
};

export default AionChat;

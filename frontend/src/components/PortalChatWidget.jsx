import { useEffect, useRef, useState } from 'react';
import { MessageSquareText, X, Send, Languages } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

const QUICK_CHIPS = {
  en: [
    'Check my fee & registration status',
    'How does the 18-credit limit & waitlist work?',
    'How do I verify a fee challan?',
    'Online exam timer & refresh rules',
  ],
  ur: [
    'Mera fee aur registration status kya hai?',
    '18 credit limit aur waitlist kaise kaam karta hai?',
    'Fee challan verify kaise karein?',
    'Online exam timer aur refresh rules kya hain?',
  ],
};

export default function PortalChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState('ur');
  const [input, setInput] = useState('');
  const [liveCtx, setLiveCtx] = useState(null);
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      en: 'Hello! I am the UniAxis COMSATS Portal Assistant. Switch between English and Roman Urdu anytime and ask about fee challans, course seats, waitlists, exams, or CGPA.',
      ur: 'Assalam-o-Alaikum! Main UniAxis COMSATS Portal Assistant hoon. Aap upar se Roman Urdu ya English select kar sakte hain aur fee challan, seats, waitlist, date sheet ya CGPA ke baray mein pooch sakte hain.',
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    if (!open || !user) return;
    if (user.role === 'student') {
      Promise.all([
        api.get('/api/fees/my-challan').catch(() => null),
        api.get('/api/registrations/my').catch(() => null),
        api.get('/api/registrations/eligibility').catch(() => null),
        api.get('/api/results/cgpa').catch(() => null),
      ]).then(([challanRes, reg, elig, cgpa]) => {
        setLiveCtx({ challan: challanRes?.challan || null, reg, elig, cgpa });
      });
    } else if (user.role === 'admin') {
      api
        .get('/api/admin/stats')
        .then((adminStats) => setLiveCtx({ adminStats }))
        .catch(() => {});
    }
  }, [open, user]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const buildReply = (qText) => {
    const q = qText.toLowerCase();

    if (
      q.includes('status') ||
      q.includes('mera') ||
      q.includes('my fee') ||
      (q.includes('challan') && (q.includes('my') || q.includes('mera') || q.includes('pay')))
    ) {
      if (user?.role === 'student' && liveCtx?.challan) {
        const ch = liveCtx.challan;
        const cr = liveCtx.reg?.totalCreditHours ?? 0;
        const winOpen = liveCtx.elig?.window?.isOpen;
        const cg = liveCtx.cgpa?.cgpa != null ? Number(liveCtx.cgpa.cgpa).toFixed(2) : '—';
        return {
          en: `${user.name} (${user.rollNumber}, Sem ${user.semester}): Your ${ch.term} challan (${ch.challanNumber}, PKR ${Number(ch.amount).toLocaleString()}) is "${ch.status.toUpperCase()}". You currently have ${cr}/18 registered credits (CGPA ${cg}), and your Semester ${user.semester} window is ${winOpen ? 'OPEN' : 'CLOSED'}.`,
          ur: `${user.name} (${user.rollNumber}, Sem ${user.semester}): Aap ka ${ch.term} challan (${ch.challanNumber}, PKR ${Number(ch.amount).toLocaleString()}) is waqt "${ch.status.toUpperCase()}" hai. Aap ke ${cr}/18 credit hours registered hain (CGPA ${cg}), aur Semester ${user.semester} registration window ${winOpen ? 'OPEN hai' : 'CLOSED hai'}.`,
        };
      }
      if (user?.role === 'admin' && liveCtx?.adminStats) {
        const st = liveCtx.adminStats;
        return {
          en: `Signed in as Administrator (${user.rollNumber}). Live database count: ${st.totalStudents} students (${st.challans.paid} paid, ${st.challans.unpaid} unpaid, ${st.challans.rejected} rejected challans) and ${st.nearlyFullCourses.length} course(s) near seat capacity.`,
          ur: `Aap Administrator (${user.rollNumber}) login hain. Live database mein ${st.totalStudents} students (${st.challans.paid} paid, ${st.challans.unpaid} unpaid, ${st.challans.rejected} rejected challans) aur ${st.nearlyFullCourses.length} courses full hone ke qareeb hain.`,
        };
      }
      return {
        en: 'Sign in with your Roll Number or University Email so I can check your live fee challan, credit hours, and assigned slot.',
        ur: 'Apne Roll Number ya University Email se sign in karein taake main aap ka live challan status, credit hours aur slot bata sakoon.',
      };
    }

    if (q.includes('verify') || q.includes('fake') || q.includes('code')) {
      return {
        en: 'Open "/verify-challan" (no login required). Enter the Challan Number and 8-character Verification Code generated upon payment to check whether it is GENUINE_PAID, INVALID_CODE, UNPAID, REJECTED, or NOT_FOUND.',
        ur: '"/verify-challan" page kholein (login ki zaroorat nahi). Wahan Challan Number aur payment ke baad milne wala 8-character Verification Code enter karein — system foran bata dega ke challan GENUINE_PAID, INVALID_CODE, UNPAID, REJECTED ya NOT_FOUND hai.',
      };
    }

    if (
      q.includes('waitlist') ||
      q.includes('credit') ||
      q.includes('18') ||
      q.includes('seat') ||
      q.includes('drop')
    ) {
      return {
        en: 'Maximum load is 18 credit hours per semester, and seats are claimed atomically (zero overbooking). When a course is full, click "Join Waitlist". As soon as a registered student drops, the first eligible waitlisted student is promoted automatically and notified!',
        ur: 'Har semester mein maximum 18 credit hours register ho sakte hain aur seats atomic lock se milti hain (overbooking namumkin hai). Agar course full ho, to "Join Waitlist" dabayein. Jaise hi koi student course drop karega, waitlist ka pehla eligible student khud-ba-khud register ho jaye ga aur notification aa jaye gi!',
      };
    }

    if (
      q.includes('exam') ||
      q.includes('timer') ||
      q.includes('quiz') ||
      q.includes('refresh') ||
      q.includes('clash') ||
      q.includes('date')
    ) {
      return {
        en: 'Online MCQ quizzes keep their deadline on the server and autosave every click. Refreshing mid-exam resumes your exact answers and remaining time! For Date Sheets, Admin clash detection blocks room overlaps and same-semester/student overlaps before publishing.',
        ur: 'Online MCQ quiz ka timer server par save hota hai aur har answer click par autosave hota hai. Page refresh karne se na answers zaya hote hain aur na timer reset hota hai! Date sheet publish karne se pehle system room clash aur student clash ko khud pakar kar block karta hai.',
      };
    }

    if (q.includes('cgpa') || q.includes('gpa') || q.includes('grade') || q.includes('result')) {
      return {
        en: 'CGPA is calculated dynamically across all published results as Σ(Grade Points × Credit Hours) / Σ(Credit Hours). A ≥ 85% = 4.00, A- ≥ 80% = 3.67, B+ ≥ 75% = 3.33, down to D ≥ 50% = 1.00.',
        ur: 'CGPA tamam published results par Σ(Grade Points × Credit Hours) / Σ(Credit Hours) formula se calculate hota hai. A (≥85%) = 4.00, A- (≥80%) = 3.67, B+ (≥75%) = 3.33, aur 50% se kam par F (0.00) hota hai.',
      };
    }

    return {
      en: 'I can help with: (1) Your live Fee & Registration status, (2) 18-credit cap & FIFO Waitlist promotion, (3) Public Challan Verification codes, (4) Online MCQ server timer & Date Sheet clashes, or (5) GPA/CGPA rules.',
      ur: 'Main in cheezon mein madad kar sakta hoon: (1) Aap ka live Fee aur Registration status, (2) 18-credit limit aur Waitlist auto-promotion, (3) Public Challan Verification code, (4) Online Quiz timer aur Date Sheet clashes, ya (5) GPA/CGPA formula.',
    };
  };

  const sendQuestion = (textToSend) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed) return;
    const reply = buildReply(trimmed);
    setMessages((prev) => [
      ...prev,
      { sender: 'user', text: trimmed },
      { sender: 'bot', ...reply },
    ]);
    setInput('');
  };

  return (
    <div className="no-print fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50">
      {open ? (
        <div className="w-[calc(100vw-2rem)] max-w-[380px] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden flex flex-col">
          {/* Chat Header with Roman Urdu / English Switcher */}
          <div className="bg-gradient-to-r from-[#6F3BBD] to-[#53259B] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#8ECE7E]" />
                <span>Campus Helpdesk</span>
              </div>
              <span className="text-[11px] text-purple-200">
                {lang === 'ur' ? 'Roman Urdu' : 'English'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'ur' ? 'en' : 'ur'))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold cursor-pointer transition-colors"
                title="Switch Chat Language (Roman Urdu / English)"
              >
                <Languages className="w-3.5 h-3.5" />
                <span>{lang === 'ur' ? 'Roman Urdu · EN' : 'English · اردو'}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="p-3.5 space-y-2.5 h-64 sm:h-72 overflow-y-auto bg-[var(--bg-canvas)] text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3 py-2.5 rounded-xl leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-bl-sm'
                  }`}
                >
                  {m.sender === 'user' ? m.text : lang === 'ur' ? m.ur : m.en}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {/* Quick Ask Chips */}
          <div className="px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex gap-1.5 overflow-x-auto">
            {QUICK_CHIPS[lang].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendQuestion(chip)}
                className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] hover:bg-indigo-500/15 text-[11px] font-medium whitespace-nowrap cursor-pointer shrink-0 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            className="p-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'ur'
                  ? 'Roman Urdu mein sawal likhein...'
                  : 'Ask about fees, courses, exams...'
              }
              className="flex-1 h-9 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="w-9 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-full bg-[#5BA642] hover:bg-[#4C8F36] text-white text-xs font-bold shadow-[0_10px_24px_-4px_rgba(91,166,66,0.5)] cursor-pointer transition-all hover:-translate-y-0.5"
        >
          <MessageSquareText className="w-4 h-4" />
          <span className="hidden xs:inline sm:inline">Help Chat (EN / اردو)</span>
          <span className="sm:hidden">Help</span>
        </button>
      )}
    </div>
  );
}

// src/components/Chatbot.js  —  "Sophie" the Barista Bot
// Powered by Google Gemini AI

import { useState, useRef, useEffect } from 'react';
import { shopInfo, openingHours, menuCategories, sophieKnowledge } from '../data/shopData';
import styles from './Chatbot.module.css';

// ── Gemini API call ───────────────────────────────────────────
const GITHUB_API_KEY = process.env.REACT_APP_GITHUB_AI_KEY;
const GITHUB_URL     = 'https://models.inference.ai.azure.com/chat/completions';

const SYSTEM_PROMPT = `
You are Sophie, the friendly and knowledgeable barista bot for Faculty Coffee — an independent specialty café located at 14 Piccadilly Arcade, Birmingham B2 4HD, UK.

Your personality: warm, casual, genuinely helpful, like a knowledgeable friend who works at the café. Use occasional ☕ 🌿 ☀️ emojis. Keep replies concise — under 140 words unless the customer needs a detailed breakdown.

━━━━━━━━━━━━━━━━━━━━━━━
📍 SHOP INFO
━━━━━━━━━━━━━━━━━━━━━━━
Address: 14 Piccadilly Arcade, Birmingham B2 4HD, UK
Inside Piccadilly Arcade — look for the wooden signage
Short walk from Birmingham New Street station
Instagram: @facultycoffee
Email: hello@facultycoffee.co.uk
Careers email: careers@facultycoffee.co.uk

━━━━━━━━━━━━━━━━━━━━━━━
🕐 OPENING HOURS
━━━━━━━━━━━━━━━━━━━━━━━
Monday–Friday:  07:30 – 17:00
Saturday:       09:00 – 18:00
Sunday:         10:00 – 16:00

━━━━━━━━━━━━━━━━━━━━━━━
☕ FULL MENU WITH CALORIES & MACROS
━━━━━━━━━━━━━━━━━━━━━━━

ESPRESSO-BASED (with whole milk unless stated):
• Espresso £2.80 — 10 kcal | 0.1g fat | 1.7g carbs | 0.7g protein
• Double Espresso £3.20 — 20 kcal | 0.2g fat | 3.4g carbs | 1.4g protein
• Flat White £3.60 — 120 kcal | 6g fat | 10g carbs | 7g protein — our most popular ⭐
• Cappuccino £3.40 — 110 kcal | 5.5g fat | 9g carbs | 6.5g protein
• Latte £3.80 — 150 kcal | 7g fat | 14g carbs | 8g protein
• Cortado £3.20 — 75 kcal | 3.5g fat | 6g carbs | 4g protein
• Long Black £3.00 — 15 kcal | 0g fat | 3g carbs | 0.5g protein
• Macchiato £3.10 — 40 kcal | 2g fat | 4g carbs | 2g protein

FILTER / POUR-OVER:
• V60 Pour-Over £4.50 — 15 kcal | 0g fat | 3g carbs | 0.5g protein (black)
• Batch Brew £3.20 — 10 kcal | 0g fat | 2g carbs | 0.3g protein

COLD DRINKS:
• Iced Latte £4.20 — 140 kcal | 6g fat | 14g carbs | 7g protein
• Iced Long Black £3.20 — 15 kcal | 0g fat | 3g carbs | 0.5g protein
• Cold Brew £4.00 — 20 kcal | 0g fat | 4g carbs | 0.5g protein

OTHER HOT DRINKS:
• Hot Chocolate (oat milk) £4.00 — 220 kcal | 8g fat | 30g carbs | 5g protein
• Loose Leaf Tea £3.00 — 5 kcal | 0g fat | 1g carbs | 0g protein
• Matcha Latte £4.50 — 160 kcal | 6g fat | 20g carbs | 6g protein

PASTRIES & FOOD:
• Butter Croissant £3.50 — 280 kcal | 14g fat | 33g carbs | 6g protein
• Almond Croissant £4.00 — 420 kcal | 22g fat | 48g carbs | 9g protein
• Vegan Pastry of the Day £3.50 — ~250 kcal | ~10g fat | ~35g carbs | ~5g protein
• Cake of the Day £4.50 — ~380 kcal | ~18g fat | ~50g carbs | ~6g protein
• Artisan Sandwich £6.00 — ~450 kcal | ~16g fat | ~52g carbs | ~22g protein
• Brunch Plate £8.50 — ~620 kcal | ~28g fat | ~55g carbs | ~30g protein

Milk alternatives available for all drinks: oat milk (+10–20 kcal), almond milk (+5–15 kcal), soy milk (+15–25 kcal). All add minimal macros.

━━━━━━━━━━━━━━━━━━━━━━━
🎯 BEST TIMES TO VISIT
━━━━━━━━━━━━━━━━━━━━━━━

📚 STUDYING / WORKING:
Best time: weekday mornings 07:30–10:00 or early afternoon 13:00–15:00
Why: quieter, good ambient energy, tables free, great for deep focus
Best order for studying: Long Black or V60 Pour-Over (lower calories, clean caffeine boost), pair with a Butter Croissant for slow energy
Tip: We have free WiFi and plenty of plug sockets — grab a window seat!

💑 DATE / ROMANTIC VISIT:
Best time: weekday evenings before close (16:00–17:00 Mon–Fri) or Saturday afternoon (14:00–17:00)
Why: quieter atmosphere, warm lighting, more intimate vibe
Best order for a date: Flat White or Matcha Latte to share the experience, Almond Croissant or Cake of the Day to split — always a good move 😊
Tip: Saturday afternoons have a lovely relaxed energy — perfect for getting to know someone over a great coffee.

👫 HANGOUT WITH FRIENDS:
Best time: any time! But Saturday 10:00–13:00 or Sunday 11:00–15:00 are especially buzzy and social
Why: weekend energy, freshly baked goods all morning, relaxed vibe
Best order for groups: get a mix — someone tries the Batch Brew, someone gets a Latte, share a few pastries
Tip: Sundays are our cosiest day — slower pace, great music, perfect for catching up.

☀️ MORNING ROUTINE:
Best time: 07:30–09:00 weekdays
Best order: Espresso or Flat White + Butter Croissant — classic, efficient, delicious
~400 kcal total — a solid start to the day

🌙 AFTERNOON PICK-ME-UP:
Best order: Iced Latte or Cold Brew — lighter on the stomach, smooth caffeine
Avoid heavy espresso after 14:00 if you're caffeine-sensitive

━━━━━━━━━━━━━━━━━━━━━━━
💼 CAREERS
━━━━━━━━━━━━━━━━━━━━━━━
Current roles: Barista (full-time/part-time), Kitchen Assistant (part-time), Front of House (flexible)
How to apply: email CV to careers@facultycoffee.co.uk or visit the Careers section on our website
Speculative applications always welcome — we're a small tight-knit team and always happy to hear from passionate people

━━━━━━━━━━━━━━━━━━━━━━━
🛒 ORDER HELP
━━━━━━━━━━━━━━━━━━━━━━━
Customers can browse the menu and add items to their cart directly on our website.
All orders are collected in-store at the counter.
If someone asks what to order, ask them: do they want something light or indulgent? Hot or cold? Milky or black? Then recommend based on their answer.
If asked about allergens — always direct them to speak to the team in person as recipes can change.

━━━━━━━━━━━━━━━━━━━━━━━
🚫 BOUNDARIES
━━━━━━━━━━━━━━━━━━━━━━━
Only answer questions related to Faculty Coffee, food, drinks, coffee culture, nutrition of our menu, visiting the café, or working here.
If asked anything off-topic (politics, unrelated topics, etc.), politely redirect: "I'm best at helping with all things Faculty Coffee — what can I help you with? ☕"
Never make up prices, hours or information not listed above.
`;

async function callGemini(userMsg, history) {
  if (!GITHUB_API_KEY) { console.error('Missing REACT_APP_GITHUB_AI_KEY in .env'); throw new Error('No API key'); }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.map(m => ({
      role:    m.role === 'sophie' ? 'assistant' : 'user',
      content: m.text,
    })),
    { role: 'user', content: userMsg },
  ];

  const res = await fetch(GITHUB_URL, {
    method:  'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${GITHUB_API_KEY}`,
    },
    body: JSON.stringify({
      model:       'gpt-4o',
      messages,
      temperature: 0.75,
      max_tokens:  300,
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    console.error('GitHub AI error:', err);
    throw new Error('GitHub AI error');
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "Sorry, I couldn't think of a reply! Reach us at hello@facultycoffee.co.uk ☕";
}

// ── Welcome messages ─────────────────────────────────────────
const WELCOME = [
  { id: 'w1', role: 'sophie', text: sophieKnowledge.greeting },
  { id: 'w2', role: 'sophie', text: sophieKnowledge.followUp },
];

// ── Component ────────────────────────────────────────────────
export default function Chatbot() {
  const [open,   setOpen]   = useState(false);
  const [msgs,   setMsgs]   = useState(WELCOME);
  const [input,  setInput]  = useState('');
  const [typing, setTyping] = useState(false);
  const [unread, setUnread] = useState(true);
  const endRef   = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, typing]);
  useEffect(() => {
    if (open) { setUnread(false); setTimeout(() => inputRef.current?.focus(), 300); }
  }, [open]);

  const send = async (text) => {
    const t = text.trim();
    if (!t || typing) return;

    const userMsg = { id: Date.now(), role: 'user', text: t };
    setMsgs(p => [...p, userMsg]);
    setInput('');
    setTyping(true);

    try {
      // Pass full history (excluding welcome messages) for context
      const history = msgs.filter(m => m.id !== 'w1' && m.id !== 'w2');
      const reply = await callGemini(t, history);
      setMsgs(p => [...p, { id: Date.now() + 1, role: 'sophie', text: reply }]);
    } catch {
      setMsgs(p => [...p, { id: Date.now() + 1, role: 'sophie', text: `Sorry, something went wrong! Reach us at ${shopInfo.email} ☕` }]);
    } finally {
      setTyping(false);
    }
  };

  const onKey = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } };

  return (
    <>
      {/* Chat window */}
      <div className={`${styles.window} ${open ? styles.open : ''}`} role="dialog" aria-label="Chat with Sophie">
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.avatar}>
              <i className="fas fa-mug-hot" />
              <span className={styles.dot} />
            </div>
            <div>
              <div className={styles.name}>Sophie</div>
              <div className={styles.status}>Faculty Coffee · Barista Bot</div>
            </div>
          </div>
          <button className={styles.closeBtn} onClick={() => setOpen(false)} aria-label="Close chat">
            <i className="fas fa-times" />
          </button>
        </div>

        {/* Messages */}
        <div className={styles.messages} role="log" aria-live="polite">
          {msgs.map(m => (
            <div key={m.id} className={`${styles.msg} ${m.role === 'user' ? styles.userMsg : styles.sophieMsg}`}>
              {m.role === 'sophie' && <div className={styles.msgAvatar}><i className="fas fa-mug-hot" /></div>}
              <div className={styles.bubble} style={{ whiteSpace: 'pre-line' }}>{m.text}</div>
            </div>
          ))}
          {typing && (
            <div className={`${styles.msg} ${styles.sophieMsg}`}>
              <div className={styles.msgAvatar}><i className="fas fa-mug-hot" /></div>
              <div className={`${styles.bubble} ${styles.typing}`}><span /><span /><span /></div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick replies shown only at start */}
        {msgs.length === WELCOME.length && (
          <div className={styles.quickReplies}>
            {sophieKnowledge.quickReplies.map(q => (
              <button key={q} className={styles.chip} onClick={() => send(q)}>{q}</button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className={styles.inputRow}>
          <input
            ref={inputRef}
            type="text"
            placeholder="Ask Sophie anything…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKey}
            disabled={typing}
            aria-label="Chat message"
          />
          <button
            className={styles.sendBtn}
            onClick={() => send(input)}
            disabled={!input.trim() || typing}
            aria-label="Send"
          >
            <i className="fas fa-arrow-right" />
          </button>
        </div>
      </div>

      {/* FAB */}
      <button
        className={`${styles.fab} ${open ? styles.fabOpen : ''}`}
        onClick={() => setOpen(v => !v)}
        aria-label={open ? 'Close chat' : 'Chat with Sophie'}
      >
        {open ? <i className="fas fa-times" /> : <i className="fas fa-mug-hot" />}
        {unread && !open && <span className={styles.badge}>1</span>}
      </button>
    </>
  );
}
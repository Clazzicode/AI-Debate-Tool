"use client";

import { useEffect, useState } from "react";
import { Answer, createDemoAnswer, Provider, starterPrompt } from "@/lib/demo";

const storageKey = "two-takes-demo-v1";
type Pair = Partial<Record<Provider, Answer>>;
type Store = { saved: Answer[]; latest: Pair; history: Pair[] };
const empty: Store = { saved: [], latest: {}, history: [] };

function readStore(): Store {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return empty;
    const value = JSON.parse(raw) as Store;
    return { saved: Array.isArray(value.saved) ? value.saved : [], latest: value.latest ?? {}, history: Array.isArray(value.history) ? value.history : [] };
  } catch { return empty; }
}

export default function Home() {
  const [prompt, setPrompt] = useState(starterPrompt);
  const [latest, setLatest] = useState<Store["latest"]>({});
  const [history, setHistory] = useState<Pair[]>([]);
  const [saved, setSaved] = useState<Answer[]>([]);
  const [parent, setParent] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const state = readStore();
    setLatest(state.latest);
    setHistory(state.history);
    setSaved(state.saved);
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(storageKey, JSON.stringify({ saved, latest, history }));
  }, [ready, saved, latest, history]);

  function compare() {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setMessage("");
    // A short delay makes the local demo's request state visible. No provider is called.
    window.setTimeout(() => {
      if (latest.GPT || latest.Claude) setHistory(items => [latest, ...items]);
      setLatest({ GPT: createDemoAnswer("GPT", prompt, parent?.id), Claude: createDemoAnswer("Claude", prompt, parent?.id) });
      setBusy(false);
      setParent(null);
    }, 450);
  }

  async function copy(answer: Answer) {
    try { await navigator.clipboard.writeText(answer.text); setMessage(`${answer.provider} answer copied.`); }
    catch { setMessage("Clipboard access is unavailable here. Select the answer text to copy it."); }
  }

  function save(answer: Answer) {
    if (saved.some(item => item.id === answer.id)) return;
    setSaved(items => [answer, ...items]);
    setMessage(`${answer.provider} answer saved on this device.`);
  }

  function continueFrom(answer: Answer) {
    setParent(answer);
    setPrompt("What is the weakest assumption in this plan, and how would you improve it?");
    setMessage(`Continuing from the ${answer.provider} answer. The next comparison will keep this branch linked.`);
    document.getElementById("prompt")?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return <main className="shell">
    <header className="topbar"><div className="brand"><span className="brandmark">A<span>O</span></span><span className="brandname">Alonzo builds<span className="branddot">.</span></span></div><span className="session">PROJECT 01 <span className="sessionline" /> WORKSPACE DEMO</span></header>
    <section className="hero"><div className="eyebrow"><span className="live-dot" /> BUILDING IN PUBLIC / 001</div><h1>Two models.<br /><em>One clearer answer.</em></h1><p className="hero-copy">Give GPT and Claude the same task. Compare their thinking, keep what works, and make the next step yours.</p><div className="hero-foot"><span>THE FIRST WORKING PROTOTYPE</span><span>↓ SCROLL TO EXPLORE</span></div></section>
    <section className="workspace" aria-labelledby="workspace-title"><div className="section-head"><div><span className="kicker">01 / THE WORKSPACE</span><h2 id="workspace-title">Start with a question.</h2></div><p>This local demo uses sample responses. It makes no paid AI calls.</p></div>
      <div className="composer"><div className="composer-top"><label htmlFor="prompt">YOUR PROMPT</label><span>COMPARE MODE <span className="spark">✳</span></span></div>{parent && <div className="branch">↳ Continuing from {parent.provider} · <button type="button" onClick={() => setParent(null)}>Clear branch</button></div>}<textarea id="prompt" value={prompt} onChange={event => setPrompt(event.target.value)} rows={5} placeholder="What are you working on?" /><div className="composer-bottom"><span>GPT SAMPLE <span className="plus">+</span> CLAUDE SAMPLE <span className="dotsep">·</span> $0.00 DEMO COST</span><button className="primary" type="button" disabled={busy || !prompt.trim()} onClick={compare}>{busy ? "Comparing…" : "Compare answers"} <span aria-hidden="true">↗</span></button></div></div>
      <div className="results-head"><span>02 / THE RESPONSES</span><span>{latest.GPT || latest.Claude ? "TWO INDEPENDENT PERSPECTIVES" : "RUN A COMPARISON TO SEE BOTH ANSWERS"}</span></div><div className="answers">{(["GPT", "Claude"] as Provider[]).map(provider => { const answer = latest[provider]; const isSaved = answer ? saved.some(item => item.id === answer.id) : false; return <article className="answer" key={provider}><div className="answer-top"><div className="answer-ident"><span className={`provider-icon ${provider.toLowerCase()}`}>{provider === "GPT" ? "✳" : "✦"}</span><div><h3>{provider}</h3><span>{answer?.model ?? "Sample response"}</span></div></div><span className="answer-number">{provider === "GPT" ? "01" : "02"}</span></div>{answer ? <><div className="answer-body">{answer.text.split("\n\n").map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div><div className="answer-actions"><button onClick={() => copy(answer)}>↗ Copy</button><button onClick={() => save(answer)} disabled={isSaved}>{isSaved ? "✓ Saved" : "◇ Save"}</button><button onClick={() => continueFrom(answer)}>→ Continue</button></div></> : <div className="empty-answer"><span>{provider === "GPT" ? "✳" : "✦"}</span><p>A fresh perspective will appear here.</p></div>}</article>; })}</div>
      {message && <p className="status" role="status">{message}</p>}
    </section>
    <section className="saved-section"><div className="section-head"><div><span className="kicker">03 / KEEP THE GOOD PARTS</span><h2>Saved responses<span className="count">{saved.length.toString().padStart(2, "0")}</span></h2></div><p>Stored in this browser for the prototype. Use Continue to start a new branch from any answer.</p></div>{saved.length ? <div className="saved-list">{saved.map(answer => <div className="saved-item" key={answer.id}><div><span className="saved-provider">{answer.provider} / {answer.model}</span><p>{answer.text.slice(0, 170)}…</p></div><button onClick={() => continueFrom(answer)}>Continue ↗</button></div>)}</div> : <div className="saved-empty">Nothing saved yet. Compare the sample prompt and bookmark the answer you want to keep.</div>}</section>
    {history.length > 0 && <section className="history"><div className="section-head"><div><span className="kicker">04 / THE PATH SO FAR</span><h2>Previous comparisons</h2></div><p>Earlier pairs stay available when you continue from an answer.</p></div>{history.map((pair, index) => <div className="history-row" key={pair.GPT?.id ?? pair.Claude?.id ?? index}><span>Comparison {history.length - index}</span>{(["GPT", "Claude"] as Provider[]).map(provider => pair[provider] && <button key={provider} onClick={() => continueFrom(pair[provider]!)}>{provider} → Continue</button>)}</div>)}</section>}
    <footer><span>AO / ALONZO BUILDS</span><span>DESIGNED TO SHOW THE WORK</span><span>PROTOTYPE 001</span></footer>
  </main>;
}

"use client";

import { useEffect, useState, type FormEvent } from "react";

type Provider = "openai" | "anthropic";
type Connection = { provider: Provider; key_hint: string };
type Conversation = { id: string; title: string };
type Run = {
  id: string; prompt: string; status: string; created_at: string;
  openai_answer: string | null; anthropic_answer: string | null;
  openai_error: string | null; anthropic_error: string | null;
  openai_model: string | null; anthropic_model: string | null;
};

export function HostedChat({ initialConversations, initialConnections, ready }: {
  initialConversations: Conversation[]; initialConnections: Connection[]; ready: boolean;
}) {
  const [conversations, setConversations] = useState(initialConversations);
  const [connections, setConnections] = useState(initialConnections);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [workingProvider, setWorkingProvider] = useState<Provider | null>(null);
  const [notice, setNotice] = useState("");

  async function readRuns(id: string) {
    const response = await fetch(`/api/debates?conversation_id=${encodeURIComponent(id)}`, { cache: "no-store" });
    if (response.ok) {
      const data = await response.json() as { runs: Run[] };
      setRuns(data.runs);
    }
  }

  useEffect(() => {
    if (!activeId || !runs.some(run => (run.status === "pending" || run.status === "running") && Date.now() - new Date(run.created_at).getTime() < 180000)) return;
    const timer = setInterval(() => { void readRuns(activeId); }, 3000);
    return () => clearInterval(timer);
  }, [activeId, runs]);

  async function refreshConnections() {
    const response = await fetch("/api/providers", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json() as { connections: Connection[] };
      setConnections(data.connections);
    }
  }

  async function connect(event: FormEvent<HTMLFormElement>, provider: Provider) {
    event.preventDefault();
    const form = event.currentTarget;
    const key = new FormData(form).get("key");
    if (typeof key !== "string") return;
    setWorkingProvider(provider); setNotice("");
    try {
      const response = await fetch("/api/providers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider, key }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Connection failed");
      form.reset();
      await refreshConnections();
      setNotice(`${provider === "openai" ? "OpenAI" : "Claude"} connected.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Connection failed"); }
    finally { setWorkingProvider(null); }
  }

  async function disconnect(provider: Provider) {
    setWorkingProvider(provider); setNotice("");
    try {
      const response = await fetch("/api/providers", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider }) });
      if (!response.ok) throw new Error("Could not disconnect");
      await refreshConnections();
      setNotice(`${provider === "openai" ? "OpenAI" : "Claude"} disconnected.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not disconnect"); }
    finally { setWorkingProvider(null); }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/debates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: prompt.trim(), conversation_id: activeId }) });
      const data = await response.json() as { error?: string; conversation_id?: string };
      if (!response.ok || !data.conversation_id) throw new Error(data.error ?? "Could not start comparison");
      const id = data.conversation_id;
      if (!activeId) setConversations(items => [{ id, title: prompt.trim().slice(0, 100) }, ...items]);
      setActiveId(id);
      setPrompt("");
      await readRuns(id);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not start comparison"); }
    finally { setBusy(false); }
  }

  const connected = (provider: Provider) => connections.find(item => item.provider === provider);
  const canChat = ready && Boolean(connected("openai") && connected("anthropic"));

  return <div className="hosted-layout">
    <section className="hosted-connect">
      <h2>Connect your AI accounts</h2>
      <p>Enter each API key once. Your accounts pay for their own model usage. Keys are encrypted before storage and are never shown again.</p>
      {!ready && <p role="alert">Connection storage is being configured. Chatting will open after setup is complete.</p>}
      {(["openai", "anthropic"] as Provider[]).map(provider => <div className="provider-card" key={provider}>
        <div className="provider-card-top"><strong>{provider === "openai" ? "OpenAI" : "Claude"}</strong><span>{connected(provider) ? `Connected · ending ${connected(provider)?.key_hint}` : "Not connected"}</span></div>
        <form onSubmit={event => void connect(event, provider)}>
          <label htmlFor={`${provider}-key`}>{provider === "openai" ? "OpenAI API key" : "Claude API key"}</label>
          <input id={`${provider}-key`} name="key" type="password" autoComplete="off" placeholder="Paste your API key" required minLength={20} disabled={!ready || workingProvider === provider} />
          <button type="submit" disabled={!ready || workingProvider === provider}>{workingProvider === provider ? "Checking…" : connected(provider) ? "Replace key" : `Connect ${provider === "openai" ? "OpenAI" : "Claude"}`}</button>
        </form>
        <div className="provider-card-bottom"><a href={provider === "openai" ? "https://platform.openai.com/api-keys" : "https://platform.claude.com/keys/api-keys"} target="_blank" rel="noreferrer">Create an API key ↗</a>{connected(provider) && <button type="button" className="text-button" onClick={() => void disconnect(provider)} disabled={workingProvider === provider}>Disconnect</button>}</div>
      </div>)}
      <p className="billing-note">A ChatGPT or Claude chat subscription alone does not pay for API calls. Set a budget in each provider’s API console.</p>
    </section>

    <section className="hosted-chat">
      <div className="chat-heading"><div><h2>Debate room</h2><p>Ask once. GPT and Claude answer independently.</p></div><button type="button" onClick={() => { setActiveId(null); setRuns([]); setNotice(""); }}>New chat</button></div>
      {conversations.length > 0 && <div className="conversation-tabs" aria-label="Conversations">{conversations.map(item => <button type="button" key={item.id} className={activeId === item.id ? "active" : ""} onClick={() => { setActiveId(item.id); setRuns([]); void readRuns(item.id); }}>{item.title}</button>)}</div>}
      <div className="chat-transcript">{runs.length === 0 ? <p className="chat-empty">{canChat ? "Your first comparison will appear here." : "Connect both providers to begin."}</p> : runs.map(run => <article className="debate-round" key={run.id}>
        <p className="user-prompt"><strong>You</strong><br />{run.prompt}</p>
        <div className="debate-answers"><div><h3>GPT <small>{run.openai_model}</small></h3><p>{run.openai_answer ?? run.openai_error ?? (Date.now() - new Date(run.created_at).getTime() >= 180000 ? "This run timed out. Send your message again." : "Thinking…")}</p></div><div><h3>Claude <small>{run.anthropic_model}</small></h3><p>{run.anthropic_answer ?? run.anthropic_error ?? (Date.now() - new Date(run.created_at).getTime() >= 180000 ? "This run timed out. Send your message again." : "Thinking…")}</p></div></div>
      </article>)}</div>
      <form className="chat-form" onSubmit={event => void send(event)}><label htmlFor="debate-prompt">Your message</label><textarea id="debate-prompt" value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="What should GPT and Claude work through?" maxLength={10000} rows={4} required disabled={!canChat || busy} /><button type="submit" disabled={!canChat || busy}>{busy ? "Starting…" : "Ask both agents"}</button></form>
      {notice && <p role="status" className="hosted-notice">{notice}</p>}
    </section>
  </div>;
}

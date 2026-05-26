import { useState } from "react";

// ── Anthropic AI helper ──────────────────────────────────────────────────────
// Calls /api/chat — a local Vite proxy in dev, a Vercel serverless function in prod.
// The API key lives only on the server; it is never exposed to the browser.
async function askAI(prompt, systemPrompt = "") {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt || `You are a senior pharmaceutical market strategist specializing in the Syrian market. 
        You provide concise, actionable, professional advice in English. Focus on real-world pharmaceutical sales strategies,
        pricing, distribution, and market control. Be specific, data-driven, and strategic. Keep responses under 200 words.`,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message || "API error");
  return data.content?.map((b) => b.text || "").join("") || "No response.";
}

// ── Color palette ────────────────────────────────────────────────────────────
const C = {
  bg: "#0a0e1a",
  surface: "#111827",
  card: "#151e2d",
  border: "#1e2d45",
  accent: "#00c6ff",
  accent2: "#0057ff",
  gold: "#f5c842",
  success: "#00e5a0",
  warn: "#ff9800",
  danger: "#ff4d6d",
  text: "#e8eaf6",
  muted: "#7b8db0",
};

// ── AI Suggestion Box ────────────────────────────────────────────────────────
function AISuggest({ prompt, label = "AI Strategic Suggestion" }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  async function load() {
    if (text) { setOpen(!open); return; }
    setOpen(true);
    setLoading(true);
    try {
      const res = await askAI(prompt);
      setText(res);
    } catch {
      setText("Unable to fetch suggestion. Please try again.");
    }
    setLoading(false);
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button onClick={load} style={{
        background: `linear-gradient(135deg, ${C.accent2}, ${C.accent})`,
        border: "none", borderRadius: 8, color: "#fff", cursor: "pointer",
        padding: "8px 16px", fontSize: 12, fontFamily: "inherit",
        display: "flex", alignItems: "center", gap: 6, fontWeight: 600,
        letterSpacing: "0.5px",
      }}>
        <span>✦</span> {label}
      </button>
      {open && (
        <div style={{
          marginTop: 10, padding: "14px 18px",
          background: `linear-gradient(135deg, rgba(0,198,255,0.06), rgba(0,87,255,0.06))`,
          border: `1px solid ${C.accent}44`, borderRadius: 10,
          fontSize: 13, lineHeight: 1.7, color: C.text,
          animation: "fadeIn 0.3s ease",
        }}>
          {loading ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.accent }}>
              <Spinner /> Analyzing Syrian market conditions…
            </div>
          ) : (
            <div>
              <div style={{ color: C.accent, fontWeight: 700, fontSize: 11, letterSpacing: 1, marginBottom: 6 }}>
                ✦ AI STRATEGIC INSIGHT
              </div>
              {text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <div style={{
      width: 16, height: 16, border: `2px solid ${C.accent}33`,
      borderTop: `2px solid ${C.accent}`, borderRadius: "50%",
      animation: "spin 0.8s linear infinite", flexShrink: 0,
    }} />
  );
}

function KPICard({ icon, label, value, sub, color = C.accent, trend }) {
  return (
    <div style={{
      background: C.card, border: `1px solid ${C.border}`, borderRadius: 14,
      padding: "20px 22px", position: "relative", overflow: "hidden",
      transition: "transform 0.2s, box-shadow 0.2s", cursor: "default",
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = `0 8px 30px ${color}22`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = "none"; e.currentTarget.style.boxShadow = "none"; }}
    >
      <div style={{ position: "absolute", top: 0, right: 0, width: 80, height: 80, background: `radial-gradient(circle, ${color}18, transparent 70%)` }} />
      <div style={{ fontSize: 24, marginBottom: 8 }}>{icon}</div>
      <div style={{ color: C.muted, fontSize: 11, fontWeight: 600, letterSpacing: 1, marginBottom: 4 }}>{label.toUpperCase()}</div>
      <div style={{ color, fontSize: 26, fontWeight: 800, letterSpacing: "-0.5px" }}>{value}</div>
      <div style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>{sub}</div>
      {trend !== undefined && (
        <div style={{ color: trend > 0 ? C.success : C.danger, fontSize: 12, marginTop: 6, fontWeight: 600 }}>
          {trend > 0 ? "▲" : "▼"} {Math.abs(trend)}% vs last quarter
        </div>
      )}
    </div>
  );
}

function SectionHeader({ icon, title, subtitle }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
        <div style={{ fontSize: 22 }}>{icon}</div>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: C.text, letterSpacing: "-0.3px" }}>{title}</h2>
      </div>
      {subtitle && <p style={{ margin: "0 0 0 34px", color: C.muted, fontSize: 13 }}>{subtitle}</p>}
      <div style={{ height: 1, background: `linear-gradient(90deg, ${C.accent}66, transparent)`, marginTop: 12 }} />
    </div>
  );
}

const inputStyle = {
  background: "#0d1626", border: `1px solid #1e2d45`, borderRadius: 8,
  color: "#e8eaf6", padding: "9px 12px", fontSize: 13, fontFamily: "inherit",
  outline: "none", width: "100%", boxSizing: "border-box",
};

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: "block", color: "#7b8db0", fontSize: 11, fontWeight: 600, letterSpacing: 0.8, marginBottom: 5 }}>
        {label.toUpperCase()}
      </label>
      {children}
    </div>
  );
}

function Btn({ children, onClick, color = C.accent2, style = {} }) {
  return (
    <button onClick={onClick} style={{
      background: `linear-gradient(135deg, ${color}, ${color}cc)`,
      border: "none", borderRadius: 8, color: "#fff", cursor: "pointer",
      padding: "10px 20px", fontSize: 13, fontFamily: "inherit", fontWeight: 700,
      letterSpacing: "0.3px", ...style,
    }}>
      {children}
    </button>
  );
}

// ── DASHBOARD ────────────────────────────────────────────────────────────────
function Dashboard() {
  const kpis = [
    { icon: "💊", label: "Market Share", value: "18.4%", sub: "Syrian pharma market", color: C.accent, trend: 3.2 },
    { icon: "📈", label: "Monthly Revenue", value: "$284K", sub: "Across all regions", color: C.success, trend: 7.1 },
    { icon: "🤝", label: "Active Agents", value: "47", sub: "Covering 14 governorates", color: C.gold, trend: 2 },
    { icon: "🎯", label: "Target Achieved", value: "76%", sub: "Q2 2025 target", color: C.warn, trend: -4 },
    { icon: "🏥", label: "Active Clinics", value: "312", sub: "Registered accounts", color: C.accent, trend: 12 },
    { icon: "📦", label: "SKUs Active", value: "86", sub: "Products in market", color: C.accent2, trend: 5 },
  ];
  return (
    <div>
      <SectionHeader icon="🏛️" title="Executive Dashboard" subtitle="Syrian Pharmaceutical Market — Real-Time Performance Overview" />
      <div style={{ background: `linear-gradient(135deg, rgba(245,200,66,0.12), rgba(245,200,66,0.04))`, border: `1px solid ${C.gold}55`, borderRadius: 12, padding: "14px 20px", marginBottom: 24, display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 20 }}>⚡</span>
        <div>
          <div style={{ color: C.gold, fontWeight: 700, fontSize: 13 }}>Strategic Market Alert</div>
          <div style={{ color: C.muted, fontSize: 12 }}>Damascus & Aleppo corridors show 23% demand surge in cardiovascular drugs. Recommend immediate stock reallocation.</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 28 }}>
        {kpis.map((k, i) => <KPICard key={i} {...k} />)}
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 24, marginBottom: 24 }}>
        <div style={{ color: C.text, fontWeight: 700, marginBottom: 16, fontSize: 15 }}>🗺️ Market Control by Governorate</div>
        {[
          { name: "Damascus", pct: 68, color: C.success },
          { name: "Aleppo", pct: 52, color: C.accent },
          { name: "Homs", pct: 41, color: C.accent2 },
          { name: "Latakia", pct: 58, color: C.gold },
          { name: "Tartus", pct: 35, color: C.warn },
          { name: "Hama", pct: 29, color: C.danger },
        ].map((g, i) => (
          <div key={i} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: C.muted, fontSize: 12, fontWeight: 600 }}>{g.name}</span>
              <span style={{ color: g.color, fontSize: 12, fontWeight: 700 }}>{g.pct}%</span>
            </div>
            <div style={{ background: "#1a2540", borderRadius: 4, height: 6, overflow: "hidden" }}>
              <div style={{ width: `${g.pct}%`, height: "100%", background: `linear-gradient(90deg, ${g.color}, ${g.color}88)`, borderRadius: 4 }} />
            </div>
          </div>
        ))}
      </div>
      <AISuggest prompt="Given a pharmaceutical company operating in Syria with 18.4% market share and 47 agents covering 14 governorates, monthly revenue $284K, what are the top 3 most critical strategic actions to raise sales immediately and move toward market control? Be specific about Syrian market conditions." label="✦ Get Executive AI Strategy Brief" />
    </div>
  );
}

// ── SALES STRATEGY ───────────────────────────────────────────────────────────
function SalesStrategy() {
  const [strategies, setStrategies] = useState([
    { id: 1, name: "Hospital Direct Program", type: "B2B", priority: "High", status: "Active", target: "Damascus gov. hospitals", kpi: "15% vol. increase", notes: "Monthly visits + tender support" },
    { id: 2, name: "Pharmacy Push Initiative", type: "Retail", priority: "High", status: "Active", target: "Top 200 pharmacies", kpi: "20% shelf presence", notes: "Focus on visibility & stock depth" },
    { id: 3, name: "Clinic Seeding Campaign", type: "Detailing", priority: "Medium", status: "Planning", target: "Cardiologists & GPs", kpi: "40 new Rx accounts", notes: "Lunch symposia + samples" },
  ]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  function startEdit(s) { setEditing(s.id); setForm({ ...s }); }
  function save() { setStrategies(strategies.map(s => s.id === editing ? { ...form, id: editing } : s)); setEditing(null); }
  function addNew() {
    const id = Date.now();
    const n = { id, name: "New Strategy", type: "B2B", priority: "Medium", status: "Planning", target: "", kpi: "", notes: "" };
    setStrategies([...strategies, n]); startEdit(n);
  }

  return (
    <div>
      <SectionHeader icon="🎯" title="Sales Strategies" subtitle="Design, track and optimize your go-to-market programs for Syria" />
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 18 }}>
        <Btn onClick={addNew} color={C.success}>+ Add Strategy</Btn>
      </div>
      {strategies.map(s => (
        <div key={s.id} style={{ background: C.card, border: `1px solid ${editing === s.id ? C.accent : C.border}`, borderRadius: 14, padding: 22, marginBottom: 16 }}>
          {editing === s.id ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Field label="Strategy Name"><input style={inputStyle} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Type"><select style={inputStyle} value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>{["B2B","Retail","Detailing","Tender","Partnership"].map(t=><option key={t}>{t}</option>)}</select></Field>
              <Field label="Priority"><select style={inputStyle} value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>{["Critical","High","Medium","Low"].map(t=><option key={t}>{t}</option>)}</select></Field>
              <Field label="Status"><select style={inputStyle} value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>{["Active","Planning","On Hold","Completed"].map(t=><option key={t}>{t}</option>)}</select></Field>
              <Field label="Target Segment"><input style={inputStyle} value={form.target} onChange={e => setForm({ ...form, target: e.target.value })} /></Field>
              <Field label="KPI"><input style={inputStyle} value={form.kpi} onChange={e => setForm({ ...form, kpi: e.target.value })} /></Field>
              <div style={{ gridColumn: "1/-1" }}><Field label="Notes"><textarea style={{ ...inputStyle, height: 72, resize: "vertical" }} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></Field></div>
              <div style={{ gridColumn: "1/-1", display: "flex", gap: 10 }}><Btn onClick={save} color={C.success}>💾 Save</Btn><Btn onClick={() => setEditing(null)} color={C.muted}>Cancel</Btn></div>
            </div>
          ) : (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ color: C.text, fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{s.name}</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                    {[s.type, s.priority, s.status].map((tag, i) => (
                      <span key={i} style={{ background: `${C.accent2}22`, color: C.accent, padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{tag}</span>
                    ))}
                  </div>
                  <div style={{ color: C.muted, fontSize: 13 }}>🎯 <b style={{ color: C.text }}>{s.target}</b> · KPI: {s.kpi}</div>
                  {s.notes && <div style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>📋 {s.notes}</div>}
                </div>
                <Btn onClick={() => startEdit(s)} color={C.accent2} style={{ fontSize: 12, padding: "7px 14px" }}>✏️ Edit</Btn>
              </div>
              <AISuggest prompt={`For a pharma company in Syria, sales strategy "${s.name}" targets "${s.target}" with KPI "${s.kpi}". What are the best 3 tactical actions to maximize this strategy's success in the Syrian market?`} label="✦ AI Tactic Suggestion" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── MARKETING ────────────────────────────────────────────────────────────────
function Marketing() {
  const [campaigns, setCampaigns] = useState([
    { id: 1, name: "Cardio Awareness Week", channel: "Medical Events", budget: 8000, reach: "420 physicians", status: "Active", roi: "3.2x" },
    { id: 2, name: "Pharmacy Merchandising Drive", channel: "In-store", budget: 5500, reach: "180 outlets", status: "Active", roi: "4.1x" },
    { id: 3, name: "Digital HCP Engagement", channel: "WhatsApp/Social", budget: 2000, reach: "850 HCPs", status: "Planning", roi: "Est. 2.8x" },
  ]);
  const [form, setForm] = useState({ name: "", channel: "Medical Events", budget: "", reach: "", status: "Planning" });
  const [adding, setAdding] = useState(false);
  const totalBudget = campaigns.reduce((a, c) => a + (parseFloat(c.budget) || 0), 0);

  function add() {
    setCampaigns([...campaigns, { ...form, id: Date.now(), budget: parseFloat(form.budget) || 0 }]);
    setForm({ name: "", channel: "Medical Events", budget: "", reach: "", status: "Planning" });
    setAdding(false);
  }

  return (
    <div>
      <SectionHeader icon="📣" title="Marketing System" subtitle="Campaign management, channel strategy, and HCP engagement" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 24 }}>
        <KPICard icon="💰" label="Total Mktg Budget" value={`$${totalBudget.toLocaleString()}`} sub="All campaigns" color={C.gold} />
        <KPICard icon="📡" label="Channels Active" value="6" sub="Events, Digital, Print, OOH, Detailing, PR" color={C.accent} />
        <KPICard icon="🩺" label="HCPs Reached" value="1,270+" sub="Physicians & pharmacists" color={C.success} />
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <Btn onClick={() => setAdding(true)} color={C.success}>+ New Campaign</Btn>
      </div>
      {adding && (
        <div style={{ background: C.card, border: `1px solid ${C.accent}`, borderRadius: 14, padding: 22, marginBottom: 18 }}>
          <div style={{ color: C.accent, fontWeight: 700, marginBottom: 14 }}>New Campaign</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Name"><input style={inputStyle} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Channel"><select style={inputStyle} value={form.channel} onChange={e => setForm({ ...form, channel: e.target.value })}>{["Medical Events","In-store","WhatsApp/Social","Print","Outdoor","PR/Media","KOL Engagement"].map(c=><option key={c}>{c}</option>)}</select></Field>
            <Field label="Budget ($)"><input style={inputStyle} type="number" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} /></Field>
            <Field label="Expected Reach"><input style={inputStyle} value={form.reach} onChange={e => setForm({ ...form, reach: e.target.value })} /></Field>
            <div style={{ gridColumn: "1/-1", display: "flex", gap: 10 }}><Btn onClick={add} color={C.success}>Add</Btn><Btn onClick={() => setAdding(false)} color={C.muted}>Cancel</Btn></div>
          </div>
        </div>
      )}
      {campaigns.map(c => (
        <div key={c.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20, marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ color: C.text, fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{c.name}</div>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                <span style={{ color: C.muted, fontSize: 12 }}>📡 {c.channel}</span>
                <span style={{ color: C.gold, fontSize: 12, fontWeight: 600 }}>💰 ${parseFloat(c.budget).toLocaleString()}</span>
                <span style={{ color: C.accent, fontSize: 12 }}>👥 {c.reach}</span>
                {c.roi && <span style={{ color: C.success, fontSize: 12, fontWeight: 600 }}>📊 ROI: {c.roi}</span>}
              </div>
            </div>
            <span style={{ background: c.status === "Active" ? `${C.success}22` : `${C.warn}22`, color: c.status === "Active" ? C.success : C.warn, padding: "4px 12px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{c.status}</span>
          </div>
          <AISuggest prompt={`Pharmaceutical campaign in Syria: "${c.name}" via "${c.channel}", budget $${c.budget}, target reach ${c.reach}. What are the 3 best ways to maximize ROI in the Syrian healthcare market?`} label="✦ Optimize This Campaign" />
        </div>
      ))}
    </div>
  );
}

// ── AGENTS ───────────────────────────────────────────────────────────────────
function Agents() {
  const [agents] = useState([
    { id: 1, name: "Ahmad Khalil", region: "Damascus", role: "Senior Rep", accounts: 34, target: 25000, achieved: 21400, coverage: "8 districts" },
    { id: 2, name: "Rania Haddad", region: "Aleppo", role: "Medical Rep", accounts: 28, target: 18000, achieved: 16200, coverage: "5 districts" },
    { id: 3, name: "Khaled Nour", region: "Homs", role: "KAM", accounts: 19, target: 22000, achieved: 15800, coverage: "4 districts" },
    { id: 4, name: "Lina Saleh", region: "Latakia", role: "Medical Rep", accounts: 22, target: 16000, achieved: 14400, coverage: "3 districts" },
  ]);
  const [selected, setSelected] = useState(null);

  return (
    <div>
      <SectionHeader icon="👥" title="Agent Network" subtitle="Manage, evaluate and optimize your sales force across all Syrian governorates" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 24 }}>
        <KPICard icon="🧑‍💼" label="Total Agents" value="47" sub="Across 14 governorates" color={C.accent} />
        <KPICard icon="🏆" label="Top Performer" value="Ahmad K." sub="Damascus · 128% target" color={C.gold} />
        <KPICard icon="⚠️" label="Need Coaching" value="8" sub="Below 70% achievement" color={C.danger} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {agents.map(a => {
          const pct = Math.round((a.achieved / a.target) * 100);
          const color = pct >= 90 ? C.success : pct >= 70 ? C.warn : C.danger;
          return (
            <div key={a.id} style={{ background: C.card, border: `1px solid ${selected === a.id ? C.accent : C.border}`, borderRadius: 14, padding: 20, cursor: "pointer" }} onClick={() => setSelected(selected === a.id ? null : a.id)}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ color: C.text, fontWeight: 700, fontSize: 14 }}>{a.name}</div>
                  <div style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>{a.role} · {a.region}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ color, fontWeight: 800, fontSize: 18 }}>{pct}%</div>
                  <div style={{ color: C.muted, fontSize: 10 }}>TARGET</div>
                </div>
              </div>
              <div style={{ background: "#1a2540", borderRadius: 4, height: 6, marginTop: 12, overflow: "hidden" }}>
                <div style={{ width: `${Math.min(pct, 100)}%`, height: "100%", background: color, borderRadius: 4 }} />
              </div>
              <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
                <span style={{ color: C.muted, fontSize: 12 }}>📋 {a.accounts} accounts</span>
                <span style={{ color: C.gold, fontSize: 12 }}>💵 ${a.achieved.toLocaleString()}/${a.target.toLocaleString()}</span>
              </div>
              {selected === a.id && (
                <AISuggest prompt={`Pharmaceutical sales rep ${a.name} in ${a.region}, Syria as ${a.role}. ${a.accounts} accounts, achieved ${pct}% of $${a.target} target. Top 3 coaching actions to improve performance and control more market share in ${a.region}?`} label="✦ Agent Coaching Plan" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── PRICING ──────────────────────────────────────────────────────────────────
function Pricing() {
  const [products, setProducts] = useState([
    { id: 1, name: "CardioPlus 10mg", category: "Cardiovascular", cost: 3.2, listPrice: 8.5, hospitalPrice: 7.2, tenderPrice: 6.8, margin: 62 },
    { id: 2, name: "DiabControl XR", category: "Diabetes", cost: 4.8, listPrice: 12.0, hospitalPrice: 10.5, tenderPrice: 9.2, margin: 60 },
    { id: 3, name: "NeuroCalm 25mg", category: "CNS", cost: 2.1, listPrice: 6.5, hospitalPrice: 5.8, tenderPrice: 5.2, margin: 68 },
  ]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  return (
    <div>
      <SectionHeader icon="💲" title="Pricing System" subtitle="Multi-tier pricing management for hospitals, tenders, retail and strategic accounts" />
      <div style={{ background: `linear-gradient(135deg, rgba(0,198,255,0.08), rgba(0,87,255,0.05))`, border: `1px solid ${C.accent}33`, borderRadius: 12, padding: 18, marginBottom: 24 }}>
        <div style={{ color: C.accent, fontWeight: 700, fontSize: 13, marginBottom: 12 }}>⚖️ Syrian Market Pricing Tiers</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {[{ tier: "Hospital / MOH", disc: "-15 to -20%", color: C.accent }, { tier: "Government Tender", disc: "-20 to -30%", color: C.warn }, { tier: "Pharmacy Retail", disc: "List Price", color: C.success }, { tier: "Strategic Account", disc: "-8 to -12%", color: C.gold }].map((t, i) => (
            <div key={i} style={{ background: C.card, borderRadius: 8, padding: 12, textAlign: "center" }}>
              <div style={{ color: C.muted, fontSize: 11, marginBottom: 4 }}>{t.tier}</div>
              <div style={{ color: t.color, fontWeight: 700, fontSize: 14 }}>{t.disc}</div>
            </div>
          ))}
        </div>
      </div>
      {products.map(p => (
        <div key={p.id} style={{ background: C.card, border: `1px solid ${editing === p.id ? C.accent : C.border}`, borderRadius: 14, padding: 22, marginBottom: 16 }}>
          {editing === p.id ? (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <Field label="Product Name"><input style={inputStyle} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
                <Field label="Category"><input style={inputStyle} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></Field>
                <Field label="Cost ($)"><input style={inputStyle} type="number" value={form.cost} onChange={e => setForm({ ...form, cost: parseFloat(e.target.value) })} /></Field>
                <Field label="List Price ($)"><input style={inputStyle} type="number" value={form.listPrice} onChange={e => setForm({ ...form, listPrice: parseFloat(e.target.value) })} /></Field>
                <Field label="Hospital Price ($)"><input style={inputStyle} type="number" value={form.hospitalPrice} onChange={e => setForm({ ...form, hospitalPrice: parseFloat(e.target.value) })} /></Field>
                <Field label="Tender Price ($)"><input style={inputStyle} type="number" value={form.tenderPrice} onChange={e => setForm({ ...form, tenderPrice: parseFloat(e.target.value) })} /></Field>
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                <Btn onClick={() => { setProducts(products.map(x => x.id === p.id ? { ...form, id: p.id } : x)); setEditing(null); }} color={C.success}>💾 Save</Btn>
                <Btn onClick={() => setEditing(null)} color={C.muted}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                <div>
                  <div style={{ color: C.text, fontWeight: 700, fontSize: 15 }}>{p.name}</div>
                  <div style={{ color: C.muted, fontSize: 12 }}>{p.category}</div>
                </div>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ background: `${C.success}22`, color: C.success, padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>Margin: {p.margin}%</span>
                  <Btn onClick={() => { setEditing(p.id); setForm({ ...p }); }} color={C.accent2} style={{ fontSize: 12, padding: "6px 12px" }}>✏️ Edit</Btn>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
                {[{ label: "Cost", val: p.cost, color: C.danger }, { label: "Retail", val: p.listPrice, color: C.success }, { label: "Hospital", val: p.hospitalPrice, color: C.accent }, { label: "Tender", val: p.tenderPrice, color: C.warn }].map((x, i) => (
                  <div key={i} style={{ background: "#0d1626", borderRadius: 8, padding: 12, textAlign: "center" }}>
                    <div style={{ color: C.muted, fontSize: 11, marginBottom: 4 }}>{x.label}</div>
                    <div style={{ color: x.color, fontWeight: 700, fontSize: 16 }}>${x.val?.toFixed(2)}</div>
                  </div>
                ))}
              </div>
              <AISuggest prompt={`Pharmaceutical product "${p.name}" (${p.category}) in Syria: cost $${p.cost}, retail $${p.listPrice}, margin ${p.margin}%. Optimal pricing strategy to maximize market penetration and profitability considering Syrian market economic constraints?`} label="✦ AI Pricing Optimization" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── BONUS SYSTEM ─────────────────────────────────────────────────────────────
function BonusSystem() {
  const tiers = [
    { name: "Bronze Achievement", threshold: 70, bonus: 5, icon: "🥉", color: "#cd7f32" },
    { name: "Silver Excellence", threshold: 85, bonus: 10, icon: "🥈", color: "#c0c0c0" },
    { name: "Gold Champion", threshold: 100, bonus: 18, icon: "🥇", color: C.gold },
    { name: "Platinum Elite", threshold: 120, bonus: 30, icon: "💎", color: C.success },
  ];
  const incentives = [
    { name: "New Account Bonus", value: "$50", trigger: "Per new registered pharmacy/clinic", active: true },
    { name: "Hospital Tender Win", value: "3% of deal value", trigger: "On contract signing", active: true },
    { name: "Market Expansion Reward", value: "$200/month", trigger: "Opening new territory", active: true },
    { name: "Top Performer Award", value: "Travel voucher $500", trigger: "Best quarterly performer", active: false },
  ];

  return (
    <div>
      <SectionHeader icon="🏆" title="Bonus & Incentive System" subtitle="Motivating compensation structures to drive performance and market control" />
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 22, marginBottom: 24 }}>
        <div style={{ color: C.text, fontWeight: 700, marginBottom: 16 }}>📊 Achievement Bonus Tiers</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
          {tiers.map((t, i) => (
            <div key={i} style={{ background: "#0d1626", border: `1px solid ${t.color}44`, borderRadius: 12, padding: 18, textAlign: "center" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>{t.icon}</div>
              <div style={{ color: t.color, fontWeight: 700, fontSize: 12, marginBottom: 4 }}>{t.name}</div>
              <div style={{ color: C.muted, fontSize: 11, marginBottom: 10 }}>≥ {t.threshold}% target</div>
              <div style={{ color: t.color, fontWeight: 800, fontSize: 22 }}>{t.bonus}%</div>
              <div style={{ color: C.muted, fontSize: 11 }}>of base salary</div>
            </div>
          ))}
        </div>
        <AISuggest prompt="Design the optimal pharmaceutical sales rep bonus system for the Syrian market in 2025. Consider local salary levels, inflation, economic conditions. What incentive structures best motivate reps in Syria for both short-term sales growth and long-term market control? Be specific with numbers." label="✦ AI Bonus Structure Optimization" />
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 22 }}>
        <div style={{ color: C.text, fontWeight: 700, marginBottom: 16 }}>⚡ Special Incentive Programs</div>
        {incentives.map((inc, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: i < incentives.length - 1 ? `1px solid ${C.border}` : "none" }}>
            <div>
              <div style={{ color: C.text, fontWeight: 600, fontSize: 13 }}>{inc.name}</div>
              <div style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>🎯 {inc.trigger}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ color: C.gold, fontWeight: 700, fontSize: 14 }}>{inc.value}</div>
              <span style={{ background: inc.active ? `${C.success}22` : `${C.muted}22`, color: inc.active ? C.success : C.muted, padding: "2px 10px", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>{inc.active ? "ACTIVE" : "INACTIVE"}</span>
            </div>
          </div>
        ))}
        <AISuggest prompt="What are the most effective non-monetary and monetary incentive programs for pharmaceutical sales reps in Syria? Creative ideas that work specifically in the Syrian cultural and economic context to drive immediate sales and long-term loyalty?" label="✦ Creative Incentive Ideas for Syria" />
      </div>
    </div>
  );
}

// ── SPECIAL OFFERS ───────────────────────────────────────────────────────────
function SpecialOffers() {
  const offers = [
    { id: 1, name: "Summer Stock Deal", type: "Buy X Get Y", details: "Buy 10, Get 2 Free", target: "All pharmacies", validUntil: "2025-08-31", status: "Active", est: "+18%" },
    { id: 2, name: "Hospital Bulk Package", type: "Volume Discount", details: "20% off orders >$5,000", target: "Public hospitals", validUntil: "2025-12-31", status: "Active", est: "+25%" },
    { id: 3, name: "New Product Launch Promo", type: "Introductory", details: "30% off first 3 orders", target: "New accounts", validUntil: "2025-07-15", status: "Planning", est: "+40% new accounts" },
  ];
  return (
    <div>
      <SectionHeader icon="🎁" title="Special Offers & Promotions" subtitle="Time-limited offers to accelerate sales and penetrate new segments" />
      {offers.map(o => (
        <div key={o.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 22, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                <div style={{ color: C.text, fontWeight: 700, fontSize: 15 }}>{o.name}</div>
                <span style={{ background: `${C.accent2}22`, color: C.accent, padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{o.type}</span>
              </div>
              <div style={{ background: "#0d1626", borderRadius: 8, padding: "10px 14px", display: "inline-block", marginBottom: 10 }}>
                <span style={{ color: C.gold, fontWeight: 700, fontSize: 14 }}>🎯 {o.details}</span>
              </div>
              <div style={{ display: "flex", gap: 16 }}>
                <span style={{ color: C.muted, fontSize: 12 }}>👥 {o.target}</span>
                <span style={{ color: C.muted, fontSize: 12 }}>📅 Until {o.validUntil}</span>
                <span style={{ color: C.success, fontSize: 12, fontWeight: 600 }}>📈 Est. {o.est}</span>
              </div>
            </div>
            <span style={{ background: o.status === "Active" ? `${C.success}22` : `${C.warn}22`, color: o.status === "Active" ? C.success : C.warn, padding: "5px 14px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{o.status}</span>
          </div>
          <AISuggest prompt={`Pharma promo in Syria: "${o.name}" offering "${o.details}" for "${o.target}" until ${o.validUntil}. How to maximize uptake in the Syrian market? What communication channels and sales tactics drive most conversions?`} label="✦ Maximize Offer Uptake" />
        </div>
      ))}
    </div>
  );
}

// ── CUSTOMER GIFTS ────────────────────────────────────────────────────────────
function CustomerGifts() {
  const gifts = [
    { id: 1, name: "Premium Medical Bag", segment: "Physicians", occasion: "Annual loyalty gift", budget: 45, quantity: 80, notes: "Logo branded, high quality leather" },
    { id: 2, name: "Digital Stethoscope", segment: "Top Cardiologists", occasion: "KOL appreciation", budget: 120, quantity: 15, notes: "For high-prescribing specialists" },
    { id: 3, name: "Pharmacy Display Stand", segment: "Pharmacists", occasion: "New product launch", budget: 30, quantity: 200, notes: "Branded acrylic display unit" },
    { id: 4, name: "Medical Reference Book Set", segment: "Residents/Interns", occasion: "Educational support", budget: 25, quantity: 100, notes: "Builds early brand loyalty" },
  ];
  const totalBudget = gifts.reduce((a, g) => a + g.budget * g.quantity, 0);

  return (
    <div>
      <SectionHeader icon="🎀" title="Customer Gift & Loyalty Program" subtitle="Strategic gifting to build HCP relationships and drive prescriptions" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 24 }}>
        <KPICard icon="🎁" label="Gift Programs" value={gifts.length} sub="Active programs" color={C.gold} />
        <KPICard icon="💰" label="Total Gift Budget" value={`$${totalBudget.toLocaleString()}`} sub="All programs" color={C.accent} />
        <KPICard icon="👨‍⚕️" label="HCPs Covered" value="395" sub="Physicians & pharmacists" color={C.success} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
        {gifts.map(g => (
          <div key={g.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20 }}>
            <div style={{ fontSize: 20, marginBottom: 8 }}>🎁</div>
            <div style={{ color: C.text, fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{g.name}</div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <span style={{ background: `${C.accent2}22`, color: C.accent, padding: "2px 10px", borderRadius: 20, fontSize: 11 }}>{g.segment}</span>
              <span style={{ background: `${C.gold}22`, color: C.gold, padding: "2px 10px", borderRadius: 20, fontSize: 11 }}>{g.occasion}</span>
            </div>
            <div style={{ display: "flex", gap: 16, marginBottom: 8 }}>
              <span style={{ color: C.muted, fontSize: 12 }}>💵 ${g.budget}/unit</span>
              <span style={{ color: C.muted, fontSize: 12 }}>📦 Qty: {g.quantity}</span>
              <span style={{ color: C.gold, fontSize: 12, fontWeight: 600 }}>Total: ${(g.budget * g.quantity).toLocaleString()}</span>
            </div>
            {g.notes && <div style={{ color: C.muted, fontSize: 12 }}>📝 {g.notes}</div>}
            <AISuggest prompt={`Pharma company in Syria giving "${g.name}" to "${g.segment}" for "${g.occasion}", budget $${g.budget}/unit. Most strategic way to present and distribute this gift to maximize relationship-building and prescription influence in Syria?`} label="✦ Gift Strategy Advice" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── AI MARKET INTELLIGENCE ────────────────────────────────────────────────────
function MarketIntelligence() {
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  async function analyze() {
    if (!query.trim()) return;
    setLoading(true); setAnswer("");
    try {
      const res = await askAI(
        `Syrian pharmaceutical market intelligence question: ${query}`,
        `You are the world's top pharmaceutical market analyst specializing in the Syrian market. 
        Provide detailed strategic market intelligence. Include specific actionable insights about market segments, 
        competitive landscape, distribution, pricing dynamics, and regulatory environment. Be comprehensive and focused.`
      );
      setAnswer(res);
    } catch { setAnswer("Analysis unavailable. Please check your connection."); }
    setLoading(false);
  }

  return (
    <div>
      <SectionHeader icon="🔭" title="AI Market Intelligence" subtitle="Ask anything about the Syrian pharmaceutical market — powered by strategic AI" />
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 24, marginBottom: 24 }}>
        <div style={{ color: C.text, fontWeight: 700, marginBottom: 14 }}>💬 Market Intelligence Query</div>
        <textarea style={{ ...inputStyle, height: 100, resize: "vertical", marginBottom: 12 }} placeholder="Ask about Syrian market dynamics, competitor analysis, drug demand forecasts, distribution strategies..." value={query} onChange={e => setQuery(e.target.value)} />
        <Btn onClick={analyze} color={C.accent2}>{loading ? "🔄 Analyzing..." : "✦ Generate Market Intelligence"}</Btn>
        {answer && (
          <div style={{ marginTop: 16, padding: "16px 20px", background: `linear-gradient(135deg, rgba(0,198,255,0.06), rgba(0,87,255,0.04))`, border: `1px solid ${C.accent}33`, borderRadius: 10 }}>
            <div style={{ color: C.accent, fontWeight: 700, fontSize: 11, letterSpacing: 1, marginBottom: 8 }}>✦ MARKET INTELLIGENCE REPORT</div>
            <div style={{ color: C.text, fontSize: 13, lineHeight: 1.8 }}>{answer}</div>
          </div>
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {[
          { title: "Top Drug Categories", items: ["Cardiovascular (28%)", "Antibiotics (22%)", "Diabetes (16%)", "CNS (11%)", "GI (9%)"], icon: "💊", color: C.accent },
          { title: "Key Market Risks", items: ["Currency fluctuation", "Import restrictions", "Competitor price wars", "Counterfeit products", "MOH policy changes"], icon: "⚠️", color: C.danger },
          { title: "Growth Opportunities", items: ["Chronic disease surge", "Private hospital expansion", "Southern Syria demand", "Generic substitution", "Institutional contracts"], icon: "🚀", color: C.success },
          { title: "Distribution Channels", items: ["Wholesalers (45%)", "Direct to pharmacy (30%)", "Hospital tender (18%)", "NGO/Aid sector (7%)"], icon: "🚚", color: C.gold },
        ].map((panel, i) => (
          <div key={i} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <span style={{ fontSize: 18 }}>{panel.icon}</span>
              <span style={{ color: C.text, fontWeight: 700, fontSize: 13 }}>{panel.title}</span>
            </div>
            {panel.items.map((item, j) => (
              <div key={j} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderBottom: j < panel.items.length - 1 ? `1px solid ${C.border}` : "none" }}>
                <div style={{ width: 5, height: 5, borderRadius: "50%", background: panel.color, flexShrink: 0 }} />
                <span style={{ color: C.muted, fontSize: 12 }}>{item}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────────────────────
const MODULES = [
  { id: "dashboard", icon: "🏛️", label: "Dashboard", component: Dashboard },
  { id: "sales", icon: "🎯", label: "Sales Strategy", component: SalesStrategy },
  { id: "marketing", icon: "📣", label: "Marketing", component: Marketing },
  { id: "agents", icon: "👥", label: "Agents", component: Agents },
  { id: "pricing", icon: "💲", label: "Pricing", component: Pricing },
  { id: "bonus", icon: "🏆", label: "Bonus System", component: BonusSystem },
  { id: "offers", icon: "🎁", label: "Special Offers", component: SpecialOffers },
  { id: "gifts", icon: "🎀", label: "Customer Gifts", component: CustomerGifts },
  { id: "intelligence", icon: "🔭", label: "AI Intelligence", component: MarketIntelligence },
];

export default function App() {
  const [active, setActive] = useState("dashboard");
  const ActiveComponent = MODULES.find(m => m.id === active)?.component || Dashboard;

  return (
    <div style={{ background: C.bg, minHeight: "100vh", fontFamily: "'DM Sans', 'Segoe UI', system-ui, sans-serif", color: C.text }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #0a0e1a; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0a0e1a; }
        ::-webkit-scrollbar-thumb { background: #1e2d45; border-radius: 3px; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes spin { to { transform: rotate(360deg); } }
        input:focus, select:focus, textarea:focus { border-color: #00c6ff !important; outline: none; }
        button:hover { opacity: 0.88; }
      `}</style>

      {/* Top Bar */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "0 28px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 60, position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 36, height: 36, background: `linear-gradient(135deg, ${C.accent2}, ${C.accent})`, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>💊</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: "-0.3px" }}>PharmaCommand Syria</div>
            <div style={{ color: C.muted, fontSize: 11, letterSpacing: 0.5 }}>MARKET INTELLIGENCE & STRATEGY PLATFORM</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ background: `${C.success}22`, color: C.success, padding: "5px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600 }}>● LIVE</div>
          <div style={{ color: C.muted, fontSize: 12 }}>Q2 2025 · Syrian Market</div>
        </div>
      </div>

      <div style={{ display: "flex", height: "calc(100vh - 60px)" }}>
        {/* Sidebar */}
        <div style={{ width: 220, background: C.surface, borderRight: `1px solid ${C.border}`, padding: "20px 12px", flexShrink: 0, overflowY: "auto" }}>
          <div style={{ color: C.muted, fontSize: 10, fontWeight: 700, letterSpacing: 1.5, padding: "0 12px", marginBottom: 10 }}>MODULES</div>
          {MODULES.map(m => (
            <button key={m.id} onClick={() => setActive(m.id)} style={{
              display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px",
              background: active === m.id ? `linear-gradient(135deg, ${C.accent2}22, ${C.accent}11)` : "transparent",
              border: active === m.id ? `1px solid ${C.accent}44` : "1px solid transparent",
              borderRadius: 10, color: active === m.id ? C.text : C.muted, cursor: "pointer",
              fontSize: 13, fontFamily: "inherit", fontWeight: active === m.id ? 600 : 400,
              marginBottom: 4, textAlign: "left",
            }}>
              <span>{m.icon}</span> {m.label}
            </button>
          ))}
          <div style={{ marginTop: 24, padding: "14px 12px", background: `${C.accent2}11`, border: `1px solid ${C.accent2}33`, borderRadius: 10 }}>
            <div style={{ color: C.accent, fontSize: 11, fontWeight: 700, marginBottom: 4 }}>✦ AI POWERED</div>
            <div style={{ color: C.muted, fontSize: 11, lineHeight: 1.5 }}>Every module includes AI strategic recommendations tailored to the Syrian market.</div>
          </div>
        </div>

        {/* Main Content */}
        <div style={{ flex: 1, padding: "32px 36px", overflowY: "auto" }}>
          <div style={{ maxWidth: 960, animation: "fadeIn 0.3s ease" }}>
            <ActiveComponent key={active} />
          </div>
        </div>
      </div>
    </div>
  );
}

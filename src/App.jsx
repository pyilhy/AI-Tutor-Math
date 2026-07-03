import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  BookOpen, PenLine, ListChecks, TrendingUp, MessageCircle, Star,
  Lightbulb, CheckCircle2, XCircle, ChevronRight, Sparkles, Send,
  RotateCcw, Flag, Award, Loader2, X as XIcon
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Design tokens (see design plan): notebook / number-line theme      */
/*  paper #F6F4EE · ink #24314F · teal #2F6F5E · gold #D9A441          */
/*  brick #C1443C · leaf #3E8E5A                                       */
/* ------------------------------------------------------------------ */

const FONT_IMPORT = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap');
`;

const TOPICS = [
  { id: "addition", name: "Addition", short: "Adding numbers together", glyph: "+" },
  { id: "subtraction", name: "Subtraction", short: "Taking numbers away", glyph: "−" },
  { id: "multiplication", name: "Multiplication", short: "Repeated addition", glyph: "×" },
  { id: "division", name: "Division", short: "Splitting into groups", glyph: "÷" },
  { id: "fractions", name: "Fractions", short: "Parts of a whole", glyph: "½" },
  { id: "decimals", name: "Decimals", short: "Numbers with points", glyph: ".5" },
  { id: "basic-algebra", name: "Basic Algebra", short: "Solving for x", glyph: "x" },
  { id: "geometry", name: "Geometry Basics", short: "Shapes & space", glyph: "△" },
];

const LEVEL_LABELS = ["Just starting", "Getting it", "Comfortable", "Confident", "Mastering"];

/* ------------------------------------------------------------------ */
/*  Claude API helper                                                  */
/* ------------------------------------------------------------------ */

async function askClaude(system, user) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!response.ok) throw new Error("The tutor couldn't respond. Please try again.");
  const data = await response.json();
  const text = (data.content || []).map((c) => c.text || "").join("\n");
  return text;
}

function parseJSON(text) {
  let cleaned = text.trim().replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first !== -1 && last !== -1) cleaned = cleaned.slice(first, last + 1);
  return JSON.parse(cleaned);
}

/* ------------------------------------------------------------------ */
/*  Small UI atoms                                                     */
/* ------------------------------------------------------------------ */

function InkButton({ children, onClick, variant = "primary", disabled, icon: Icon, className = "", size = "md" }) {
  const base =
    "inline-flex items-center gap-2 rounded-lg font-semibold transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.97]";
  const sizes = { md: "px-5 py-2.5 text-sm", lg: "px-6 py-3 text-base", sm: "px-3.5 py-1.5 text-xs" };
  const variants = {
    primary: "bg-[#2F6F5E] text-[#F6F4EE] hover:bg-[#255a4c] shadow-[0_2px_0_#1c463b]",
    gold: "bg-[#D9A441] text-[#24314F] hover:bg-[#c69332] shadow-[0_2px_0_#a87b26]",
    ghost: "bg-transparent text-[#24314F] border border-[#24314F]/25 hover:border-[#24314F]/60 hover:bg-[#24314F]/5",
    danger: "bg-transparent text-[#C1443C] border border-[#C1443C]/40 hover:bg-[#C1443C]/10",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {Icon && <Icon size={16} strokeWidth={2.4} />}
      {children}
    </button>
  );
}

function Card({ children, className = "" }) {
  return (
    <div
      className={`bg-white rounded-2xl border border-[#24314F]/10 shadow-[0_1px_3px_rgba(36,49,79,0.06),0_8px_24px_-16px_rgba(36,49,79,0.15)] ${className}`}
    >
      {children}
    </div>
  );
}

function Spinner({ label }) {
  return (
    <div className="flex items-center gap-3 text-[#24314F]/60 py-10 justify-center">
      <Loader2 size={20} className="animate-spin" />
      <span className="font-medium text-sm">{label}</span>
    </div>
  );
}

function ErrorBanner({ message, onRetry }) {
  return (
    <div className="flex items-center justify-between gap-4 bg-[#C1443C]/8 border border-[#C1443C]/25 rounded-xl px-4 py-3 text-sm">
      <span className="text-[#8f332c]">{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="text-[#8f332c] font-semibold underline underline-offset-2 shrink-0">
          Try again
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Signature element: the Number-Line topic path                      */
/* ------------------------------------------------------------------ */

function NumberLinePath({ topics, progress, selected, onSelect }) {
  return (
    <div className="relative pl-7">
      <div className="absolute left-[13px] top-2 bottom-2 w-[2px] bg-[repeating-linear-gradient(to_bottom,#24314F33_0,#24314F33_6px,transparent_6px,transparent_12px)]" />
      <div className="flex flex-col gap-1.5">
        {topics.map((t, i) => {
          const p = progress[t.id];
          const mastery = p.attempted > 0 ? p.correct / p.attempted : 0;
          const isActive = selected === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                isActive ? "bg-[#24314F] text-[#F6F4EE]" : "hover:bg-[#24314F]/6 text-[#24314F]"
              }`}
            >
              <span
                className={`absolute -left-7 flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold ${
                  isActive
                    ? "bg-[#D9A441] border-[#D9A441] text-[#24314F]"
                    : mastery >= 0.8 && p.attempted > 0
                    ? "bg-[#3E8E5A] border-[#3E8E5A] text-white"
                    : "bg-[#F6F4EE] border-[#24314F]/40 text-[#24314F]/60"
                }`}
              >
                {mastery >= 0.8 && p.attempted > 0 ? "✓" : t.glyph}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-sm truncate">{t.name}</span>
                <span className={`block text-[11px] truncate ${isActive ? "text-[#F6F4EE]/70" : "text-[#24314F]/50"}`}>
                  {p.attempted > 0 ? `${LEVEL_LABELS[p.level - 1]} · ${Math.round(mastery * 100)}%` : t.short}
                </span>
              </span>
              {p.attempted > 0 && (
                <span className="w-9 shrink-0">
                  <span className="block h-1.5 rounded-full bg-[#24314F]/10 overflow-hidden">
                    <span
                      className="block h-full rounded-full bg-[#D9A441]"
                      style={{ width: `${Math.round(mastery * 100)}%` }}
                    />
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Learn panel                                                        */
/* ------------------------------------------------------------------ */

function LearnPanel({ topic, level }) {
  const [state, setState] = useState({ loading: true, error: null, data: null });

  const load = useCallback(() => {
    setState({ loading: true, error: null, data: null });
    const system =
      "You are a warm, encouraging math tutor for absolute beginners. Explain concepts with everyday examples, short sentences, and no jargon. Respond ONLY with strict JSON, no markdown fences, no commentary.";
    const user = `Explain the topic "${topic.name}" (${topic.short}) to a beginner student at proficiency level ${level} of 5 (1=just starting, 5=nearly mastered — tune the depth and vocabulary accordingly, higher levels can go a bit deeper).
Return JSON exactly like:
{
  "title": "short friendly title",
  "explanation": "2-4 short sentences explaining the core idea in plain language",
  "example": {"problem": "a worked example problem as text", "steps": ["step 1", "step 2", "step 3"], "answer": "final answer"},
  "keyPoints": ["short key takeaway 1", "short key takeaway 2", "short key takeaway 3"],
  "tryItYourself": "one simple problem for the student to attempt mentally, no answer given"
}`;
    askClaude(system, user)
      .then((text) => setState({ loading: false, error: null, data: parseJSON(text) }))
      .catch((e) => setState({ loading: false, error: e.message || "Something went wrong.", data: null }));
  }, [topic, level]);

  useEffect(() => { load(); }, [load]);

  if (state.loading) return <Card className="p-8"><Spinner label="Preparing your lesson..." /></Card>;
  if (state.error) return <Card className="p-6"><ErrorBanner message={state.error} onRetry={load} /></Card>;

  const d = state.data;
  return (
    <Card className="p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <span className="text-[11px] font-bold tracking-widest uppercase text-[#2F6F5E]">
            {topic.name} · Level {level} of 5
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#24314F] mt-1 leading-tight">
            {d.title}
          </h2>
        </div>
        <BookOpen className="shrink-0 text-[#D9A441]" size={28} />
      </div>

      <p className="text-[#24314F]/85 leading-relaxed mb-6 text-[15px]">{d.explanation}</p>

      <div className="bg-[#F6F4EE] rounded-xl p-5 mb-6 border border-[#24314F]/8">
        <span className="text-[11px] font-bold tracking-widest uppercase text-[#24314F]/50">Worked example</span>
        <p className="font-mono text-lg text-[#24314F] mt-2 mb-3">{d.example.problem}</p>
        <ol className="space-y-2 mb-3">
          {d.example.steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm text-[#24314F]/80">
              <span className="shrink-0 h-5 w-5 rounded-full bg-[#2F6F5E]/10 text-[#2F6F5E] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
        <div className="inline-flex items-center gap-2 bg-[#3E8E5A]/10 text-[#3E8E5A] font-mono font-bold text-sm px-3 py-1.5 rounded-lg">
          <CheckCircle2 size={15} /> {d.example.answer}
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 mb-6">
        {d.keyPoints.map((k, i) => (
          <div key={i} className="flex gap-2 items-start bg-[#D9A441]/8 rounded-lg px-3 py-2.5">
            <Star size={14} className="text-[#D9A441] mt-0.5 shrink-0" />
            <span className="text-[13px] text-[#24314F]/80 leading-snug">{k}</span>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-3 border-t border-[#24314F]/10 pt-5">
        <Sparkles size={18} className="text-[#2F6F5E] mt-0.5 shrink-0" />
        <div>
          <span className="text-[11px] font-bold tracking-widest uppercase text-[#24314F]/50">Try it yourself</span>
          <p className="text-[#24314F] font-medium mt-1">{d.tryItYourself}</p>
          <p className="text-[13px] text-[#24314F]/50 mt-1">Head to Practice when you're ready to check your thinking.</p>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Problem workflow — shared by Practice and Quiz                     */
/* ------------------------------------------------------------------ */

function ProblemCard({ problem, index, total, onResolved, quizMode }) {
  const [answer, setAnswer] = useState("");
  const [phase, setPhase] = useState("attempt"); // attempt | checking | feedback
  const [hintsShown, setHintsShown] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, [problem]);

  const checkAnswer = async () => {
    if (!answer.trim()) return;
    setPhase("checking");
    setError(null);
    try {
      const system =
        "You are a kind, precise math tutor checking a beginner's answer. Be encouraging but accurate. Respond ONLY with strict JSON, no markdown fences.";
      const user = `Question: ${problem.question}
Correct answer: ${problem.answer}
Student's answer: ${answer}
Judge if the student's answer is mathematically correct (accept equivalent forms, e.g. 0.5 = 1/2, minor formatting differences). Return JSON:
{"correct": true|false, "feedback": "1-2 encouraging sentences, and if wrong explain the specific mistake/misconception in plain terms"}`;
      const text = await askClaude(system, user);
      const result = parseJSON(text);
      setFeedback(result);
      setPhase("feedback");
    } catch (e) {
      setError(e.message || "Couldn't check that answer.");
      setPhase("attempt");
    }
  };

  const revealNextHint = () => setHintsShown((h) => Math.min(h + 1, problem.hints.length));

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex items-center justify-between mb-5">
        <span className="text-[11px] font-bold tracking-widest uppercase text-[#2F6F5E]">
          {quizMode ? `Question ${index + 1} of ${total}` : "Practice problem"}
        </span>
        <span className="font-mono text-[11px] text-[#24314F]/40">Difficulty {problem.difficulty}/5</span>
      </div>

      <p className="font-mono text-xl sm:text-2xl text-[#24314F] font-medium mb-6 leading-snug">{problem.question}</p>

      {phase !== "feedback" && (
        <>
          <div className="flex gap-3 mb-4">
            <input
              ref={inputRef}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && phase === "attempt" && checkAnswer()}
              disabled={phase === "checking"}
              placeholder="Type your answer..."
              className="flex-1 rounded-lg border border-[#24314F]/20 px-4 py-3 font-mono text-[#24314F] focus:outline-none focus:ring-2 focus:ring-[#2F6F5E]/40 focus:border-[#2F6F5E] bg-[#F6F4EE]/50"
            />
            <InkButton onClick={checkAnswer} disabled={phase === "checking" || !answer.trim()} icon={phase === "checking" ? Loader2 : ChevronRight}>
              {phase === "checking" ? "Checking" : "Submit"}
            </InkButton>
          </div>

          {error && <div className="mb-4"><ErrorBanner message={error} onRetry={checkAnswer} /></div>}

          <div className="border-t border-dashed border-[#24314F]/15 pt-4">
            {hintsShown === 0 ? (
              <button
                onClick={revealNextHint}
                className="text-sm font-semibold text-[#D9A441] hover:text-[#b98a2f] inline-flex items-center gap-1.5"
              >
                <Lightbulb size={15} /> Stuck? Give it your best guess first, or get a gentle hint
              </button>
            ) : (
              <div className="space-y-2">
                {problem.hints.slice(0, hintsShown).map((h, i) => (
                  <div key={i} className="flex gap-2 text-sm text-[#24314F]/75 bg-[#D9A441]/8 rounded-lg px-3 py-2">
                    <Lightbulb size={14} className="text-[#D9A441] mt-0.5 shrink-0" />
                    <span>{h}</span>
                  </div>
                ))}
                {hintsShown < problem.hints.length && (
                  <button onClick={revealNextHint} className="text-xs font-semibold text-[#D9A441] hover:text-[#b98a2f]">
                    One more hint →
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {phase === "feedback" && feedback && (
        <div>
          <div
            className={`flex items-start gap-3 rounded-xl px-4 py-3.5 mb-4 ${
              feedback.correct ? "bg-[#3E8E5A]/10" : "bg-[#C1443C]/8"
            }`}
          >
            {feedback.correct ? (
              <CheckCircle2 size={20} className="text-[#3E8E5A] shrink-0 mt-0.5" />
            ) : (
              <XCircle size={20} className="text-[#C1443C] shrink-0 mt-0.5" />
            )}
            <div>
              <span className={`font-bold text-sm block mb-0.5 ${feedback.correct ? "text-[#3E8E5A]" : "text-[#C1443C]"}`}>
                {feedback.correct ? "Correct!" : "Not quite"}
              </span>
              <span className="text-sm text-[#24314F]/80">{feedback.feedback}</span>
            </div>
          </div>

          {!feedback.correct && (
            <div className="bg-[#F6F4EE] rounded-xl p-4 mb-4 border border-[#24314F]/8">
              <span className="text-[11px] font-bold tracking-widest uppercase text-[#24314F]/50 mb-2 block">Full solution</span>
              <ol className="space-y-1.5">
                {problem.solutionSteps.map((s, i) => (
                  <li key={i} className="text-sm text-[#24314F]/80 flex gap-2">
                    <span className="font-mono text-[#2F6F5E] font-bold">{i + 1}.</span> {s}
                  </li>
                ))}
              </ol>
              <div className="mt-2 font-mono text-sm font-bold text-[#2F6F5E]">Answer: {problem.answer}</div>
            </div>
          )}

          <InkButton onClick={() => onResolved(feedback.correct)} icon={ChevronRight}>
            {quizMode ? (index + 1 < total ? "Next question" : "See results") : "Next problem"}
          </InkButton>
        </div>
      )}
    </Card>
  );
}

async function generateProblem(topic, level, avoidList) {
  const system =
    "You are a math problem generator for a beginner tutoring app. Create a single well-posed problem appropriate to the level. Respond ONLY with strict JSON, no markdown fences.";
  const user = `Topic: ${topic.name} (${topic.short}).
Student proficiency level: ${level} of 5 (1=very simple single-step, 5=multi-step but still beginner-appropriate, never beyond basic ${topic.name.toLowerCase()}).
${avoidList && avoidList.length ? `Avoid repeating these recent questions: ${JSON.stringify(avoidList)}.` : ""}
Return JSON exactly like:
{
  "question": "the problem as plain text, use mathematical notation where natural",
  "answer": "the correct final answer as a short string",
  "hints": ["gentle hint 1 that doesn't give away the answer", "hint 2, more specific"],
  "solutionSteps": ["step 1", "step 2", "step 3"],
  "difficulty": ${level}
}`;
  const text = await askClaude(system, user);
  return parseJSON(text);
}

/* ------------------------------------------------------------------ */
/*  Practice panel                                                     */
/* ------------------------------------------------------------------ */

function PracticePanel({ topic, level, onResult }) {
  const [problem, setProblem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [recent, setRecent] = useState([]);
  const [key, setKey] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    generateProblem(topic, level, recent)
      .then((p) => { setProblem(p); setLoading(false); })
      .catch((e) => { setError(e.message || "Couldn't create a problem."); setLoading(false); });
  }, [topic, level]); // eslint-disable-line

  useEffect(() => { load(); }, [topic, level]); // eslint-disable-line

  const handleResolved = (correct) => {
    onResult(correct);
    setRecent((r) => [...r.slice(-4), problem.question]);
    setKey((k) => k + 1);
    load();
  };

  if (loading) return <Card className="p-8"><Spinner label="Writing a new problem..." /></Card>;
  if (error) return <Card className="p-6"><ErrorBanner message={error} onRetry={load} /></Card>;

  return <ProblemCard key={key} problem={problem} index={0} total={1} onResolved={handleResolved} quizMode={false} />;
}

/* ------------------------------------------------------------------ */
/*  Quiz panel                                                         */
/* ------------------------------------------------------------------ */

function QuizPanel({ topic, level, onResult }) {
  const QUIZ_LEN = 5;
  const [phase, setPhase] = useState("intro"); // intro | loading | active | done
  const [problems, setProblems] = useState([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [error, setError] = useState(null);

  const start = async () => {
    setPhase("loading");
    setError(null);
    try {
      const list = [];
      for (let i = 0; i < QUIZ_LEN; i++) {
        const p = await generateProblem(topic, level, list.map((x) => x.question));
        list.push(p);
      }
      setProblems(list);
      setIdx(0);
      setScore(0);
      setPhase("active");
    } catch (e) {
      setError(e.message || "Couldn't build the quiz.");
      setPhase("intro");
    }
  };

  const handleResolved = (correct) => {
    onResult(correct);
    if (correct) setScore((s) => s + 1);
    if (idx + 1 < QUIZ_LEN) {
      setIdx((i) => i + 1);
    } else {
      setPhase("done");
    }
  };

  if (phase === "intro") {
    return (
      <Card className="p-8 text-center">
        <ListChecks size={32} className="mx-auto text-[#2F6F5E] mb-3" />
        <h3 className="font-serif text-2xl font-semibold text-[#24314F] mb-2">Quiz: {topic.name}</h3>
        <p className="text-[#24314F]/70 text-sm mb-6 max-w-sm mx-auto">
          {QUIZ_LEN} questions matched to your current level ({LEVEL_LABELS[level - 1]}). Answer independently — hints are there if you get stuck.
        </p>
        {error && <div className="mb-4"><ErrorBanner message={error} /></div>}
        <InkButton onClick={start} icon={PenLine} size="lg">Start quiz</InkButton>
      </Card>
    );
  }

  if (phase === "loading") return <Card className="p-8"><Spinner label="Building your quiz..." /></Card>;

  if (phase === "done") {
    const pct = Math.round((score / QUIZ_LEN) * 100);
    const good = pct >= 80;
    return (
      <Card className="p-8 text-center">
        <Award size={36} className={`mx-auto mb-3 ${good ? "text-[#D9A441]" : "text-[#2F6F5E]"}`} />
        <h3 className="font-serif text-2xl font-semibold text-[#24314F] mb-1">You scored {score}/{QUIZ_LEN}</h3>
        <p className="text-[#24314F]/70 text-sm mb-6">
          {good
            ? "Strong result — you're ready for a harder level on this topic."
            : pct >= 50
            ? "Good progress. A bit more practice at this level will help it stick."
            : "This one's still tricky — let's review the concept again before moving on."}
        </p>
        <InkButton onClick={() => setPhase("intro")} icon={RotateCcw} variant="ghost">Take another quiz</InkButton>
      </Card>
    );
  }

  return (
    <ProblemCard
      key={idx}
      problem={problems[idx]}
      index={idx}
      total={QUIZ_LEN}
      onResolved={handleResolved}
      quizMode={true}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Progress dashboard                                                 */
/* ------------------------------------------------------------------ */

function ProgressPanel({ progress, onJump }) {
  const entries = TOPICS.map((t) => ({ ...t, ...progress[t.id] }));
  const attemptedTopics = entries.filter((e) => e.attempted > 0);
  const totalAttempted = entries.reduce((s, e) => s + e.attempted, 0);
  const totalCorrect = entries.reduce((s, e) => s + e.correct, 0);

  const weakest = attemptedTopics
    .filter((e) => e.attempted >= 3)
    .sort((a, b) => a.correct / a.attempted - b.correct / b.attempted)[0];
  const readyToAdvance = attemptedTopics.find((e) => e.attempted >= 3 && e.correct / e.attempted >= 0.85 && e.level < 5);
  const untouched = TOPICS.find((t) => progress[t.id].attempted === 0);

  return (
    <div className="space-y-5">
      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-2 mb-5">
          <TrendingUp className="text-[#2F6F5E]" size={22} />
          <h2 className="font-serif text-2xl font-semibold text-[#24314F]">Your progress</h2>
        </div>

        {totalAttempted === 0 ? (
          <p className="text-[#24314F]/60 text-sm">
            No problems attempted yet — head to a topic's Practice tab to get started.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="bg-[#F6F4EE] rounded-xl p-4 text-center">
                <div className="font-mono text-2xl font-bold text-[#24314F]">{totalAttempted}</div>
                <div className="text-[11px] text-[#24314F]/50 font-semibold uppercase tracking-wide mt-1">Attempted</div>
              </div>
              <div className="bg-[#F6F4EE] rounded-xl p-4 text-center">
                <div className="font-mono text-2xl font-bold text-[#3E8E5A]">{totalCorrect}</div>
                <div className="text-[11px] text-[#24314F]/50 font-semibold uppercase tracking-wide mt-1">Correct</div>
              </div>
              <div className="bg-[#F6F4EE] rounded-xl p-4 text-center">
                <div className="font-mono text-2xl font-bold text-[#D9A441]">
                  {Math.round((totalCorrect / totalAttempted) * 100)}%
                </div>
                <div className="text-[11px] text-[#24314F]/50 font-semibold uppercase tracking-wide mt-1">Accuracy</div>
              </div>
            </div>

            <div className="space-y-2.5">
              {entries.map((e) => {
                const mastery = e.attempted > 0 ? e.correct / e.attempted : 0;
                return (
                  <div key={e.id} className="flex items-center gap-3">
                    <span className="w-32 shrink-0 text-sm font-semibold text-[#24314F] truncate">{e.name}</span>
                    <span className="flex-1 h-2 rounded-full bg-[#24314F]/8 overflow-hidden">
                      <span
                        className="block h-full rounded-full bg-gradient-to-r from-[#2F6F5E] to-[#3E8E5A]"
                        style={{ width: `${e.attempted > 0 ? Math.round(mastery * 100) : 0}%` }}
                      />
                    </span>
                    <span className="w-10 text-right font-mono text-xs text-[#24314F]/50">
                      {e.attempted > 0 ? `${Math.round(mastery * 100)}%` : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {(weakest || readyToAdvance || untouched) && (
        <Card className="p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-4">
            <Flag className="text-[#D9A441]" size={20} />
            <h3 className="font-serif text-xl font-semibold text-[#24314F]">Recommended next</h3>
          </div>
          <div className="space-y-2.5">
            {weakest && (
              <button onClick={() => onJump(weakest.id)} className="w-full text-left flex items-center gap-3 bg-[#C1443C]/6 hover:bg-[#C1443C]/12 rounded-xl px-4 py-3 transition-colors">
                <XCircle size={18} className="text-[#C1443C] shrink-0" />
                <span className="text-sm text-[#24314F]">
                  <b>Review {weakest.name}</b> — {Math.round((weakest.correct / weakest.attempted) * 100)}% accuracy so far, worth another pass.
                </span>
              </button>
            )}
            {readyToAdvance && (
              <button onClick={() => onJump(readyToAdvance.id)} className="w-full text-left flex items-center gap-3 bg-[#3E8E5A]/8 hover:bg-[#3E8E5A]/14 rounded-xl px-4 py-3 transition-colors">
                <CheckCircle2 size={18} className="text-[#3E8E5A] shrink-0" />
                <span className="text-sm text-[#24314F]">
                  <b>Level up in {readyToAdvance.name}</b> — you're doing great, try harder problems.
                </span>
              </button>
            )}
            {untouched && (
              <button onClick={() => onJump(untouched.id)} className="w-full text-left flex items-center gap-3 bg-[#2F6F5E]/6 hover:bg-[#2F6F5E]/12 rounded-xl px-4 py-3 transition-colors">
                <Sparkles size={18} className="text-[#2F6F5E] shrink-0" />
                <span className="text-sm text-[#24314F]">
                  <b>Start {untouched.name}</b> — a new topic waiting on your path.
                </span>
              </button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Chat / ask-the-tutor panel                                         */
/* ------------------------------------------------------------------ */

function ChatPanel({ topic }) {
  const [messages, setMessages] = useState([
    { role: "tutor", text: `Ask me anything about ${topic.name.toLowerCase()} — or any beginner math question at all.` },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const send = async () => {
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "student", text: q }]);
    setLoading(true);
    try {
      const system =
        "You are a friendly, patient math tutor for beginners. Answer clearly with short paragraphs and numbered steps when solving a problem. Keep it beginner-appropriate, plain language, no LaTeX. Keep responses fairly concise (under 180 words) unless a full derivation is truly needed. Do not use markdown headers or asterisks for bold; write plain sentences and use numbered lines for steps.";
      const user = `Current topic context: ${topic.name}. Student question: ${q}`;
      const text = await askClaude(system, user);
      setMessages((m) => [...m, { role: "tutor", text: text.trim() }]);
    } catch (e) {
      setError(e.message || "The tutor couldn't respond.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="flex flex-col h-[560px] p-0 overflow-hidden">
      <div className="px-6 py-4 border-b border-[#24314F]/10 flex items-center gap-2">
        <MessageCircle size={18} className="text-[#2F6F5E]" />
        <span className="font-serif font-semibold text-[#24314F]">Ask the tutor</span>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "student" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === "student"
                  ? "bg-[#2F6F5E] text-[#F6F4EE] rounded-br-sm"
                  : "bg-[#F6F4EE] text-[#24314F] rounded-bl-sm border border-[#24314F]/8"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-[#F6F4EE] rounded-2xl rounded-bl-sm border border-[#24314F]/8 px-4 py-2.5">
              <Loader2 size={15} className="animate-spin text-[#24314F]/40" />
            </div>
          </div>
        )}
        {error && <ErrorBanner message={error} onRetry={send} />}
        <div ref={endRef} />
      </div>
      <div className="border-t border-[#24314F]/10 p-4 flex gap-2.5">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Type a question..."
          className="flex-1 rounded-lg border border-[#24314F]/20 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6F5E]/40 focus:border-[#2F6F5E] bg-[#F6F4EE]/50"
        />
        <InkButton onClick={send} disabled={loading || !input.trim()} icon={Send}>Send</InkButton>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  App shell                                                          */
/* ------------------------------------------------------------------ */

const NAV = [
  { id: "learn", label: "Learn", icon: BookOpen },
  { id: "practice", label: "Practice", icon: PenLine },
  { id: "quiz", label: "Quiz", icon: ListChecks },
  { id: "chat", label: "Ask", icon: MessageCircle },
  { id: "progress", label: "Progress", icon: TrendingUp },
];

export default function MathTutorApp() {
  const [selectedTopic, setSelectedTopic] = useState(TOPICS[0].id);
  const [view, setView] = useState("learn");
  const [progress, setProgress] = useState(() =>
    Object.fromEntries(TOPICS.map((t) => [t.id, { level: 1, attempted: 0, correct: 0 }]))
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const topic = TOPICS.find((t) => t.id === selectedTopic);
  const level = progress[selectedTopic].level;

  const recordResult = (topicId, correct) => {
    setProgress((prev) => {
      const cur = prev[topicId];
      const attempted = cur.attempted + 1;
      const correctCount = cur.correct + (correct ? 1 : 0);
      let newLevel = cur.level;
      // simple adaptive rule, evaluated every 3 attempts
      if (attempted % 3 === 0) {
        const recentAccuracy = correctCount / attempted;
        if (recentAccuracy >= 0.85 && cur.level < 5) newLevel = cur.level + 1;
        else if (recentAccuracy < 0.4 && cur.level > 1) newLevel = cur.level - 1;
      }
      return { ...prev, [topicId]: { level: newLevel, attempted, correct: correctCount } };
    });
  };

  const jumpTo = (topicId) => {
    setSelectedTopic(topicId);
    setView("learn");
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F6F4EE]" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        ${FONT_IMPORT}
        .font-serif { font-family: 'Fraunces', serif; }
        .font-mono { font-family: 'JetBrains Mono', monospace; }
        body { background: #F6F4EE; }
        ::selection { background: #D9A44155; }
      `}</style>

      {/* Header */}
      <header className="border-b border-[#24314F]/10 bg-[#F6F4EE]/95 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#24314F] flex items-center justify-center">
              <span className="font-serif text-[#D9A441] font-bold text-lg">∑</span>
            </div>
            <div>
              <div className="font-serif font-semibold text-[#24314F] leading-none">Numberline</div>
              <div className="text-[10px] text-[#24314F]/45 font-semibold tracking-wide uppercase mt-0.5">Your math tutor</div>
            </div>
          </div>
          <button
            className="sm:hidden text-[#24314F]"
            onClick={() => setMobileNavOpen((o) => !o)}
            aria-label="Toggle topic menu"
          >
            {mobileNavOpen ? <XIcon size={22} /> : <ListChecks size={22} />}
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 grid sm:grid-cols-[220px_1fr] gap-6 sm:gap-8">
        {/* Sidebar: number line path */}
        <aside className={`${mobileNavOpen ? "block" : "hidden"} sm:block`}>
          <div className="sticky top-20">
            <span className="text-[11px] font-bold tracking-widest uppercase text-[#24314F]/40 mb-3 block px-1">
              Topics
            </span>
            <NumberLinePath topics={TOPICS} progress={progress} selected={selectedTopic} onSelect={jumpTo} />
          </div>
        </aside>

        {/* Main content */}
        <main>
          <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-[#24314F]">{topic.name}</h1>
              <p className="text-sm text-[#24314F]/50 mt-0.5">{topic.short} · {LEVEL_LABELS[level - 1]}</p>
            </div>
            <nav className="flex gap-1 bg-white rounded-xl p-1 border border-[#24314F]/10">
              {NAV.map((n) => (
                <button
                  key={n.id}
                  onClick={() => setView(n.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    view === n.id ? "bg-[#24314F] text-[#F6F4EE]" : "text-[#24314F]/60 hover:text-[#24314F]"
                  }`}
                >
                  <n.icon size={15} />
                  <span className="hidden md:inline">{n.label}</span>
                </button>
              ))}
            </nav>
          </div>

          {view === "learn" && <LearnPanel key={selectedTopic + level} topic={topic} level={level} />}
          {view === "practice" && (
            <PracticePanel key={selectedTopic} topic={topic} level={level} onResult={(c) => recordResult(selectedTopic, c)} />
          )}
          {view === "quiz" && (
            <QuizPanel key={selectedTopic} topic={topic} level={level} onResult={(c) => recordResult(selectedTopic, c)} />
          )}
          {view === "chat" && <ChatPanel key={selectedTopic} topic={topic} />}
          {view === "progress" && <ProgressPanel progress={progress} onJump={jumpTo} />}
        </main>
      </div>

      <footer className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 pt-2 text-center text-[11px] text-[#24314F]/35">
        Progress is kept for this session only.
      </footer>
    </div>
  );
}

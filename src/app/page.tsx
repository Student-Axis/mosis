"use client";

import {
  Activity,
  BarChart3,
  BrainCircuit,
  Check,
  ChevronRight,
  Clock3,
  Database,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from "firebase/auth";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
import { auth, db, firebaseApp, firebaseReady } from "@/lib/firebase";
import {
  ExamRecord,
  calculateAnalytics,
  formatDate,
} from "@/lib/analytics";

type FormState = {
  title: string;
  date: string;
  score: string;
  usedMinutes: string;
  totalMinutes: string;
};

const EMPTY_FORM: FormState = {
  title: "",
  date: "",
  score: "",
  usedMinutes: "",
  totalMinutes: "",
};

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="empty-chart">
      <BarChart3 size={22} />
      <span>{message}</span>
    </div>
  );
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [records, setRecords] = useState<ExamRecord[]>([]);
  const [goalScore, setGoalScore] = useState<number | null>(null);
  const [goalDraft, setGoalDraft] = useState("");
  const [loading, setLoading] = useState(firebaseReady);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const analytics = useMemo(() => calculateAnalytics(records), [records]);
  const latest = records[0] ?? null;
  const goalProgress = latest && goalScore
    ? Math.min(100, Math.round((latest.score / goalScore) * 100))
    : null;

  useEffect(() => {
    if (!firebaseReady || !auth || !db) {
      setLoading(false);
      return;
    }

    let stopRecords: (() => void) | undefined;
    let stopSettings: (() => void) | undefined;
    const stopAuth = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setRecords([]);
        setLoading(false);
        return;
      }

      setUser(currentUser);
      const examsQuery = query(
        collection(db!, "users", currentUser.uid, "exams"),
        orderBy("date", "desc"),
      );
      stopRecords = onSnapshot(
        examsQuery,
        (snapshot) => {
          setRecords(snapshot.docs.map((item) => ({
            id: item.id,
            ...(item.data() as Omit<ExamRecord, "id">),
          })));
          setLoading(false);
        },
        () => {
          setMessage("시험 기록을 불러오지 못했습니다. Firestore 설정을 확인해 주세요.");
          setLoading(false);
        },
      );
      stopSettings = onSnapshot(
        doc(db!, "users", currentUser.uid, "settings", "goals"),
        (snapshot) => {
          const value = snapshot.data()?.score;
          setGoalScore(typeof value === "number" ? value : null);
        },
      );
    });

    return () => {
      stopAuth();
      stopRecords?.();
      stopSettings?.();
    };
  }, []);

  const updateForm = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const loginWithGoogle = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      if (window.matchMedia("(max-width: 700px)").matches) {
        await signInWithRedirect(auth, provider);
      } else {
        await signInWithPopup(auth, provider);
      }
    } catch {
      setMessage("Google 로그인을 완료하지 못했습니다. Firebase 인증 설정을 확인해 주세요.");
    }
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
    setGoalScore(null);
    setAiFeedback(null);
  };

  const submitExam = async (event: FormEvent) => {
    event.preventDefault();
    if (!db || !user) return;

    const score = Number(form.score);
    const usedMinutes = Number(form.usedMinutes);
    const totalMinutes = Number(form.totalMinutes);
    if (!form.title.trim() || !form.date || score < 0 || score > 100 || usedMinutes <= 0 || totalMinutes <= 0 || usedMinutes > totalMinutes) {
      setMessage("입력값을 확인해 주세요. 풀이 시간은 전체 시간을 넘을 수 없습니다.");
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, "users", user.uid, "exams"), {
        title: form.title.trim(),
        date: form.date,
        score,
        usedMinutes,
        totalMinutes,
        createdAt: serverTimestamp(),
      });
      setForm(EMPTY_FORM);
      setSheetOpen(false);
      setMessage("시험 기록을 저장했습니다.");
    } catch {
      setMessage("저장하지 못했습니다. Firebase 연결을 확인해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  const saveGoal = async (event: FormEvent) => {
    event.preventDefault();
    if (!db || !user) return;
    const score = Number(goalDraft);
    if (score < 1 || score > 100) {
      setMessage("목표 점수는 1~100 사이로 입력해 주세요.");
      return;
    }
    await setDoc(doc(db, "users", user.uid, "settings", "goals"), {
      score,
      updatedAt: serverTimestamp(),
    });
    setGoalOpen(false);
    setMessage("목표를 저장했습니다.");
  };

  const removeRecord = async (id: string) => {
    if (!db || !user) return;
    await deleteDoc(doc(db, "users", user.uid, "exams", id));
    setMessage("기록을 삭제했습니다.");
  };

  const requestAiFeedback = async () => {
    if (!firebaseApp || records.length === 0) return;
    setAiLoading(true);
    setAiFeedback(null);
    try {
      const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
      const model = getGenerativeModel(ai, { model: "gemini-3.5-flash" });
      const payload = records.slice(0, 12).map(({ title, date, score, usedMinutes, totalMinutes }) => ({
        title, date, score, usedMinutes, totalMinutes,
      }));
      const result = await model.generateContent(
        `다음 모의고사 기록만 근거로 한국어 학습 피드백을 작성해줘. 3문장 이내, 구체적 수치 포함, 과도한 확신 금지. 기록: ${JSON.stringify(payload)}`,
      );
      setAiFeedback(result.response.text());
    } catch {
      setMessage("Firebase AI Logic과 App Check 설정을 확인해 주세요.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <main className="app-shell">
      <header className="mobile-header">
        <div className="brand-mark">M</div>
        <div>
          <span>MOSIS</span>
          <small>모의고사 분석</small>
        </div>
        {user ? (
          <>
            <button className="user-button" onClick={logout} aria-label="로그아웃" title="로그아웃">
              {(user.displayName?.trim()[0] ?? "G").toUpperCase()}
            </button>
            <button className="add-button" onClick={() => setSheetOpen(true)}>
              <Plus size={18} /> 기록
            </button>
          </>
        ) : (
          <button className="header-login" onClick={loginWithGoogle} disabled={!firebaseReady || loading}>로그인</button>
        )}
      </header>

      <section className="page-content">
        {!firebaseReady && (
          <div className="setup-banner">
            <Database size={18} />
            <div><strong>Firebase 연결 필요</strong><span>환경 변수를 설정하면 실제 기록 저장이 시작됩니다.</span></div>
          </div>
        )}

        {firebaseReady && !loading && !user && (
          <section className="login-card">
            <div className="google-mark">G</div>
            <div><span>PRIVATE ANALYTICS</span><h2>Google 계정으로 시작하세요</h2></div>
            <p>시험 기록은 로그인한 사용자 계정 아래에 분리 저장됩니다.</p>
            <button onClick={loginWithGoogle}><span>G</span> Google로 계속하기</button>
          </section>
        )}

        <div className="hero-copy">
          <span>MY PERFORMANCE</span>
          <h1>{records.length ? "최근 기록을 분석했어요" : "첫 시험을 기록해 보세요"}</h1>
          <p>{records.length ? `${records.length}개 시험 기록 기준` : "입력한 데이터만 분석하며 예시 수치는 표시하지 않습니다."}</p>
        </div>

        <section className="metric-grid" aria-label="핵심 분석 지표">
          <article className="metric-card primary-card">
            <div className="metric-label"><Check size={16} /> 최근 점수</div>
            <strong>{latest ? latest.score : "—"}<small>{latest ? "점" : ""}</small></strong>
            <span>{latest ? latest.title : "기록 없음"}</span>
          </article>
          <article className="metric-card">
            <div className="metric-label"><Clock3 size={16} /> 풀이 시간</div>
            <strong>{latest ? analytics.latestTimeRatio : "—"}<small>{latest ? "%" : ""}</small></strong>
            <span>{latest ? `${latest.usedMinutes}분 / ${latest.totalMinutes}분` : "기록 없음"}</span>
          </article>
          <article className="metric-card">
            <div className="metric-label"><Activity size={16} /> 상관관계</div>
            <strong>{analytics.correlation === null ? "—" : analytics.correlation.toFixed(2)}</strong>
            <span>{records.length < 3 ? "3회 이상 필요" : "시간 대비 점수"}</span>
          </article>
          <article className="metric-card goal-card" onClick={() => user && setGoalOpen(true)}>
            <div className="metric-label"><Target size={16} /> 목표 달성률</div>
            <strong>{goalProgress === null ? "—" : goalProgress}<small>{goalProgress === null ? "" : "%"}</small></strong>
            <span>{goalScore ? `목표 ${goalScore}점` : "목표 설정"}<ChevronRight size={13} /></span>
          </article>
        </section>

        <section className="analysis-card" id="trend">
          <div className="section-heading">
            <div><span>TREND</span><h2>점수 추이</h2></div>
            <div className="consistency"><small>표준편차</small><strong>{analytics.standardDeviation === null ? "—" : `${analytics.standardDeviation.toFixed(1)}점`}</strong></div>
          </div>
          {records.length ? (
            <div className="trend-chart" role="img" aria-label="시험별 점수 추이">
              {records.slice(0, 8).reverse().map((record) => (
                <div className="trend-column" key={record.id}>
                  <span>{record.score}</span>
                  <i style={{ height: `${Math.max(8, record.score)}%` }} />
                  <small>{formatDate(record.date)}</small>
                </div>
              ))}
            </div>
          ) : <EmptyChart message="점수 기록이 쌓이면 추이가 표시됩니다" />}
          <p className="analysis-note">{analytics.consistencyLabel}</p>
        </section>

        <section className="analysis-card" id="correlation">
          <div className="section-heading">
            <div><span>EFFICIENCY</span><h2>풀이 시간 대비 점수</h2></div>
            <TrendingUp size={19} />
          </div>
          {records.length >= 2 ? (
            <div className="scatter-chart" role="img" aria-label="풀이 시간 비율과 점수 분포">
              <span className="axis-title axis-score">점수</span>
              <span className="axis-title axis-time">시간 비율</span>
              {records.map((record) => {
                const ratio = Math.min(100, Math.round((record.usedMinutes / record.totalMinutes) * 100));
                return <i key={record.id} title={`${record.title}: ${record.score}점, ${ratio}%`} style={{ left: `${ratio}%`, bottom: `${record.score}%` }} />;
              })}
            </div>
          ) : <EmptyChart message="2회 이상 기록하면 분포를 확인할 수 있습니다" />}
        </section>

        <section className="analysis-card" id="distribution">
          <div className="section-heading">
            <div><span>DISTRIBUTION</span><h2>점수 분포 · 이상치</h2></div>
            <span className="count-badge">{analytics.outliers.length}개</span>
          </div>
          {records.length ? (
            <>
              <div className="distribution-bars">
                {analytics.distribution.map((bin) => (
                  <div key={bin.label}><i style={{ width: `${bin.percent}%` }} /><span>{bin.label}</span><strong>{bin.count}</strong></div>
                ))}
              </div>
              <div className="outlier-list">
                {analytics.outliers.length ? analytics.outliers.map((record) => (
                  <div key={record.id}><Activity size={16} /><span><strong>{record.title}</strong><small>{record.reason}</small></span></div>
                )) : <p>현재 통계 기준에서 발견된 이상치가 없습니다.</p>}
              </div>
            </>
          ) : <EmptyChart message="기록 후 실제 분포와 이상치를 계산합니다" />}
        </section>

        <section className="ai-card" id="feedback">
          <div className="ai-icon"><BrainCircuit size={24} /></div>
          <div><span>MOSIS AI</span><h2>실제 기록 기반 피드백</h2></div>
          {aiFeedback ? <p>{aiFeedback}</p> : <p>{records.length ? "저장된 기록만 Firebase AI Logic에 전달합니다." : "기록이 없으면 AI 분석을 요청하지 않습니다."}</p>}
          <button onClick={requestAiFeedback} disabled={!records.length || aiLoading || !firebaseReady}>
            <Sparkles size={15} /> {aiLoading ? "분석 중" : "피드백 생성"}
          </button>
        </section>

        <section className="records-section" id="records">
          <div className="section-heading"><div><span>HISTORY</span><h2>시험 기록</h2></div></div>
          {loading ? <div className="loading-state">기록 불러오는 중</div> : records.length ? records.map((record) => (
            <article className="record-row" key={record.id}>
              <div className="score-chip">{record.score}</div>
              <div><strong>{record.title}</strong><span>{record.date} · {record.usedMinutes}/{record.totalMinutes}분</span></div>
              <button aria-label={`${record.title} 삭제`} onClick={() => removeRecord(record.id)}><Trash2 size={16} /></button>
            </article>
          )) : <div className="record-empty">저장된 시험 기록이 없습니다.</div>}
        </section>
      </section>

      <nav className="bottom-nav" aria-label="하단 메뉴">
        <a href="#trend"><TrendingUp size={19} /><span>추이</span></a>
        <a href="#correlation"><Activity size={19} /><span>효율</span></a>
        <button className="nav-add" onClick={() => setSheetOpen(true)} disabled={!firebaseReady || !user}><Plus size={24} /></button>
        <a href="#distribution"><BarChart3 size={19} /><span>분포</span></a>
        <a href="#feedback"><BrainCircuit size={19} /><span>AI</span></a>
      </nav>

      {message && <div className="toast" role="status">{message}<button onClick={() => setMessage(null)}>×</button></div>}

      {sheetOpen && (
        <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSheetOpen(false)}>
          <form className="bottom-sheet" onSubmit={submitExam}>
            <div className="sheet-handle" />
            <div className="sheet-title"><div><span>NEW RECORD</span><h2>시험 기록 추가</h2></div><button type="button" onClick={() => setSheetOpen(false)}><X size={20} /></button></div>
            <label>시험 이름<input value={form.title} onChange={(e) => updateForm("title", e.target.value)} placeholder="시험 이름 입력" required /></label>
            <label>응시일<input type="date" value={form.date} onChange={(e) => updateForm("date", e.target.value)} required /></label>
            <div className="form-grid">
              <label>점수<input type="number" min="0" max="100" inputMode="decimal" value={form.score} onChange={(e) => updateForm("score", e.target.value)} placeholder="0–100" required /></label>
              <label>푼 시간<input type="number" min="1" inputMode="numeric" value={form.usedMinutes} onChange={(e) => updateForm("usedMinutes", e.target.value)} placeholder="분" required /></label>
              <label>전체 시간<input type="number" min="1" inputMode="numeric" value={form.totalMinutes} onChange={(e) => updateForm("totalMinutes", e.target.value)} placeholder="분" required /></label>
            </div>
            <button className="save-button" disabled={saving}>{saving ? "저장 중" : "기록 저장"}</button>
          </form>
        </div>
      )}

      {goalOpen && (
        <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setGoalOpen(false)}>
          <form className="bottom-sheet compact-sheet" onSubmit={saveGoal}>
            <div className="sheet-handle" />
            <div className="sheet-title"><div><span>GOAL</span><h2>목표 점수 설정</h2></div><button type="button" onClick={() => setGoalOpen(false)}><X size={20} /></button></div>
            <label>목표 점수<input type="number" min="1" max="100" inputMode="numeric" value={goalDraft} onChange={(e) => setGoalDraft(e.target.value)} placeholder={goalScore ? String(goalScore) : "1–100"} required /></label>
            <button className="save-button">목표 저장</button>
          </form>
        </div>
      )}
    </main>
  );
}

"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInAnonymously, signInWithPopup, signInWithRedirect, signOut, User } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
import { auth, db, firebaseApp, firebaseReady } from "@/lib/firebase";
import { ExamRecord } from "@/lib/analytics";

export type NewExam = Omit<ExamRecord, "id">;

type AppContextValue = {
  user: User | null;
  records: ExamRecord[];
  goalScore: number | null;
  loading: boolean;
  message: string | null;
  aiFeedback: string | null;
  aiLoading: boolean;
  firebaseReady: boolean;
  login: () => Promise<void>;
  loginAnonymously: () => Promise<void>;
  logout: () => Promise<void>;
  addExam: (exam: NewExam) => Promise<void>;
  removeExam: (id: string) => Promise<void>;
  saveGoal: (score: number) => Promise<void>;
  requestAiFeedback: () => Promise<void>;
  clearMessage: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [records, setRecords] = useState<ExamRecord[]>([]);
  const [goalScore, setGoalScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(firebaseReady);
  const [message, setMessage] = useState<string | null>(null);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (!firebaseReady || !auth || !db) {
      setLoading(false);
      return;
    }

    let stopRecords: (() => void) | undefined;
    let stopGoals: (() => void) | undefined;
    const stopAuth = onAuthStateChanged(auth, (currentUser) => {
      stopRecords?.();
      stopGoals?.();
      if (!currentUser) {
        setUser(null);
        setRecords([]);
        setGoalScore(null);
        setLoading(false);
        return;
      }

      setUser(currentUser);
      const examsQuery = query(collection(db!, "users", currentUser.uid, "exams"), orderBy("date", "desc"));
      stopRecords = onSnapshot(examsQuery, (snapshot) => {
        setRecords(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<ExamRecord, "id">) })));
        setLoading(false);
      }, () => {
        setMessage("시험 기록을 불러오지 못했습니다.");
        setLoading(false);
      });
      stopGoals = onSnapshot(doc(db!, "users", currentUser.uid, "settings", "goals"), (snapshot) => {
        const score = snapshot.data()?.score;
        setGoalScore(typeof score === "number" ? score : null);
      });
    });

    return () => {
      stopAuth();
      stopRecords?.();
      stopGoals?.();
    };
  }, []);

  const login = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      if (window.matchMedia("(max-width: 700px)").matches) await signInWithRedirect(auth, provider);
      else await signInWithPopup(auth, provider);
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : "unknown";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      if (code === "auth/popup-blocked") {
        await signInWithRedirect(auth, provider);
        return;
      }
      setMessage(`Google 로그인을 완료하지 못했습니다. (${code})`);
    }
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
    setAiFeedback(null);
  };

  const loginAnonymously = async () => {
    if (!auth) return;
    try {
      await signInAnonymously(auth);
    } catch {
      setMessage("익명 로그인을 시작하지 못했습니다. Firebase 인증 설정을 확인해 주세요.");
    }
  };

  const addExam = async (exam: NewExam) => {
    if (!db || !user) throw new Error("로그인이 필요합니다.");
    await addDoc(collection(db, "users", user.uid, "exams"), { ...exam, createdAt: serverTimestamp() });
    setMessage("시험 기록을 저장했습니다.");
  };

  const removeExam = async (id: string) => {
    if (!db || !user) return;
    await deleteDoc(doc(db, "users", user.uid, "exams", id));
    setMessage("기록을 삭제했습니다.");
  };

  const saveGoal = async (score: number) => {
    if (!db || !user) throw new Error("로그인이 필요합니다.");
    await setDoc(doc(db, "users", user.uid, "settings", "goals"), { score, updatedAt: serverTimestamp() });
    setMessage("목표를 저장했습니다.");
  };

  const requestAiFeedback = async () => {
    if (!firebaseApp || records.length === 0) return;
    setAiLoading(true);
    setAiFeedback(null);
    try {
      const model = getGenerativeModel(getAI(firebaseApp, { backend: new GoogleAIBackend() }), { model: "gemini-3.5-flash" });
      const data = records.slice(0, 12).map(({ title, date, score, usedMinutes, totalMinutes }) => ({ title, date, score, usedMinutes, totalMinutes }));
      const result = await model.generateContent(`다음 모의고사 기록만 근거로 한국어 학습 피드백을 작성해줘. 핵심 진단, 잘한 점, 다음 행동을 각각 한 문장으로 작성하고 구체적 수치를 포함해. 과도한 확신 금지. 기록: ${JSON.stringify(data)}`);
      setAiFeedback(result.response.text());
    } catch {
      setMessage("Firebase AI Logic과 App Check 설정을 확인해 주세요.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <AppContext.Provider value={{
      user, records, goalScore, loading, message, aiFeedback, aiLoading, firebaseReady,
      login, loginAnonymously, logout, addExam, removeExam, saveGoal, requestAiFeedback,
      clearMessage: () => setMessage(null),
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}

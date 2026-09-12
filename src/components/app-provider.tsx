"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { browserLocalPersistence, deleteUser as deleteFirebaseUser, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, setPersistence, signInAnonymously, signInWithPopup, signOut, User } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { addDoc, collection, deleteDoc, deleteField, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db, firebaseReady } from "@/lib/firebase";
import { ExamRecord } from "@/lib/analytics";
import { createRuleBasedFeedback } from "@/lib/feedback";

export type NewExam = Omit<ExamRecord, "id">;
type StoredExam = Omit<ExamRecord, "id"> & {
  createdAt?: { toMillis?: () => number; seconds?: number };
};

function createdAtMillis(createdAt: StoredExam["createdAt"]) {
  if (!createdAt) return 0;
  if (typeof createdAt.toMillis === "function") return createdAt.toMillis();
  return typeof createdAt.seconds === "number" ? createdAt.seconds * 1000 : 0;
}
export type GoalGrade = { gradingSystem: 5 | 9; grade: number };

type AppContextValue = {
  user: User | null;
  records: ExamRecord[];
  goalScore: number | null;
  goalScores: Record<string, number>;
  goalGrades: Record<string, GoalGrade>;
  gradingSystem: 5 | 9;
  loading: boolean;
  message: string | null;
  aiFeedback: string | null;
  aiLoading: boolean;
  firebaseReady: boolean;
  login: () => Promise<void>;
  loginAnonymously: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  addExam: (exam: NewExam) => Promise<void>;
  updateExam: (id: string, exam: NewExam) => Promise<void>;
  removeExam: (id: string) => Promise<void>;
  saveGoal: (subject: string, score: number, goalGrade?: GoalGrade) => Promise<void>;
  saveGradingSystem: (system: 5 | 9) => Promise<void>;
  requestAiFeedback: (subject?: string) => Promise<void>;
  clearMessage: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [records, setRecords] = useState<ExamRecord[]>([]);
  const [goalScore, setGoalScore] = useState<number | null>(null);
  const [goalScores, setGoalScores] = useState<Record<string, number>>({});
  const [goalGrades, setGoalGrades] = useState<Record<string, GoalGrade>>({});
  const [gradingSystem, setGradingSystem] = useState<5 | 9>(5);
  const [loading, setLoading] = useState(firebaseReady);
  const [message, setMessage] = useState<string | null>(null);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (!firebaseReady || !auth || !db) {
      setLoading(false);
      return;
    }

    void setPersistence(auth, browserLocalPersistence).catch(() => {
      setMessage("로그인 유지 설정을 적용하지 못했습니다.");
    });

    let stopRecords: (() => void) | undefined;
    let stopGoals: (() => void) | undefined;
    let stopPreferences: (() => void) | undefined;
    const stopAuth = onAuthStateChanged(auth, (currentUser) => {
      stopRecords?.();
      stopGoals?.();
      stopPreferences?.();
      if (!currentUser) {
        setUser(null);
        setRecords([]);
        setGoalScore(null);
        setGoalScores({});
        setGoalGrades({});
        setGradingSystem(5);
        setLoading(false);
        return;
      }

      setUser(currentUser);
      const examsQuery = query(collection(db!, "users", currentUser.uid, "exams"), orderBy("date", "desc"));
      stopRecords = onSnapshot(examsQuery, (snapshot) => {
        const sortedRecords = snapshot.docs
          .map((item, index) => ({ id: item.id, index, ...(item.data() as StoredExam) }))
          .sort((first, second) => {
            const dateDifference = Date.parse(`${second.date}T00:00:00Z`) - Date.parse(`${first.date}T00:00:00Z`);
            if (dateDifference) return dateDifference;
            return createdAtMillis(second.createdAt) - createdAtMillis(first.createdAt) || first.index - second.index;
          })
          .map((storedRecord) => {
            const { createdAt, index, ...record } = storedRecord;
            void createdAt;
            void index;
            return record;
          });
        setRecords(sortedRecords);
        setLoading(false);
      }, () => {
        setMessage("시험 기록을 불러오지 못했습니다.");
        setLoading(false);
      });
      stopGoals = onSnapshot(doc(db!, "users", currentUser.uid, "settings", "goals"), (snapshot) => {
        const data = snapshot.data();
        const savedGoals = data?.bySubject && typeof data.bySubject === "object" ? data.bySubject as Record<string, number> : {};
        const savedGrades = data?.gradesBySubject && typeof data.gradesBySubject === "object" ? data.gradesBySubject as Record<string, GoalGrade> : {};
        setGoalScores(savedGoals);
        setGoalGrades(savedGrades);
        const score = data?.score;
        setGoalScore(typeof score === "number" ? score : null);
      });
      stopPreferences = onSnapshot(doc(db!, "users", currentUser.uid, "settings", "preferences"), (snapshot) => {
        const savedSystem = snapshot.data()?.gradingSystem;
        setGradingSystem(savedSystem === 9 ? 9 : 5);
      });
    });

    return () => {
      stopAuth();
      stopRecords?.();
      stopGoals?.();
      stopPreferences?.();
    };
  }, []);

  useEffect(() => {
    const latestSubject = records[0]?.subject;
    if (latestSubject) setGoalScore(goalScores[latestSubject] ?? null);
  }, [records, goalScores]);

  const login = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithPopup(auth, provider);
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : "unknown";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      if (code === "auth/popup-blocked") {
        setMessage("로그인 팝업이 차단되었습니다. 브라우저에서 팝업을 허용한 뒤 다시 시도해 주세요.");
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

  const deleteAccount = async () => {
    if (!auth || !db || !user) throw new Error("로그인이 필요합니다.");
    const currentDb = db;
    const currentUser = user;
    try {
      if (!currentUser.isAnonymous) {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await reauthenticateWithPopup(currentUser, provider);
      }

      await Promise.all([
        ...records.map((record) => deleteDoc(doc(currentDb, "users", currentUser.uid, "exams", record.id))),
        deleteDoc(doc(currentDb, "users", currentUser.uid, "settings", "goals")),
        deleteDoc(doc(currentDb, "users", currentUser.uid, "settings", "preferences")),
      ]);
      await deleteFirebaseUser(currentUser);
      setRecords([]);
      setGoalScore(null);
      setGoalScores({});
      setGoalGrades({});
      setAiFeedback(null);
      setMessage("계정과 저장된 기록을 삭제했습니다.");
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : "unknown";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      setMessage(`계정을 삭제하지 못했습니다. 다시 로그인한 뒤 시도해 주세요. (${code})`);
      throw error;
    }
  };

  const loginAnonymously = async () => {
    if (!auth) return;
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInAnonymously(auth);
    } catch {
      setMessage("익명 로그인을 시작하지 못했습니다. Firebase 인증 설정을 확인해 주세요.");
    }
  };

  const addExam = async (exam: NewExam) => {
    if (!db || !user) throw new Error("로그인이 필요합니다.");
    const examData = Object.fromEntries(
      Object.entries(exam).filter(([, value]) => value !== undefined),
    );
    await addDoc(collection(db, "users", user.uid, "exams"), { ...examData, createdAt: serverTimestamp() });
    setMessage("시험 기록을 저장했습니다.");
  };

  const updateExam = async (id: string, exam: NewExam) => {
    if (!db || !user) throw new Error("로그인이 필요합니다.");
    await updateDoc(doc(db, "users", user.uid, "exams", id), {
      ...exam,
      guessedScore: exam.guessedScore ?? deleteField(),
      category: exam.category ?? deleteField(),
      maxScore: exam.maxScore ?? deleteField(),
      gradingSystem: exam.gradingSystem ?? deleteField(),
      grade: exam.grade ?? deleteField(),
      rank: exam.rank ?? deleteField(),
    });
    setMessage("시험 기록을 수정했습니다.");
  };

  const removeExam = async (id: string) => {
    if (!db || !user) return;
    await deleteDoc(doc(db, "users", user.uid, "exams", id));
    setMessage("기록을 삭제했습니다.");
  };

  const saveGoal = async (subject: string, score: number, goalGrade?: GoalGrade) => {
    if (!db || !user) throw new Error("로그인이 필요합니다.");
    const bySubject = { ...goalScores, [subject]: score };
    const gradesBySubject = { ...goalGrades };
    if (goalGrade) gradesBySubject[subject] = goalGrade;
    else delete gradesBySubject[subject];
    await setDoc(doc(db, "users", user.uid, "settings", "goals"), { bySubject, gradesBySubject, updatedAt: serverTimestamp() }, { merge: true });
    setGoalScores(bySubject);
    setGoalGrades(gradesBySubject);
    if (records[0]?.subject === subject) setGoalScore(score);
    setMessage(`${subject} 목표를 저장했습니다.`);
  };

  const saveGradingSystem = async (system: 5 | 9) => {
    if (!db || !user) return;
    setGradingSystem(system);
    try {
      await setDoc(doc(db, "users", user.uid, "settings", "preferences"), { gradingSystem: system, updatedAt: serverTimestamp() }, { merge: true });
    } catch {
      setMessage("등급제 설정을 저장하지 못했습니다.");
    }
  };

  const requestAiFeedback = async (subject?: string) => {
    const feedbackRecords = subject && subject !== "전체"
      ? records.filter((record) => (record.subject ?? "미분류") === subject)
      : records;
    if (feedbackRecords.length === 0) return;
    setAiLoading(true);
    setAiFeedback(null);
    const feedbackGoal = subject && subject !== "전체" ? goalScores[subject] ?? null : goalScore;
    setAiFeedback(createRuleBasedFeedback(feedbackRecords, feedbackGoal));
    setAiLoading(false);
  };

  return (
    <AppContext.Provider value={{
      user, records, goalScore, goalScores, goalGrades, gradingSystem, loading, message, aiFeedback, aiLoading, firebaseReady,
      login, loginAnonymously, logout, deleteAccount, addExam, updateExam, removeExam, saveGoal, saveGradingSystem, requestAiFeedback,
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

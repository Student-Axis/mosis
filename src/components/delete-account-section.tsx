"use client";

import Link from "next/link";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";

export function DeleteAccountSection() {
  const { user, loading, firebaseReady, deleteAccount } = useApp();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    const confirmed = window.confirm("MOSIS 계정과 저장된 시험 기록 및 설정을 모두 영구 삭제할까요? 이 작업은 되돌릴 수 없습니다.");
    if (!confirmed) return;
    setDeleting(true);
    try {
      await deleteAccount();
    } catch {
      // AppProvider displays a user-facing error message.
    } finally {
      setDeleting(false);
    }
  };

  if (!firebaseReady) return <p className="privacy-note">현재 계정 서비스를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.</p>;
  if (loading) return <p className="privacy-note">계정 상태를 확인하고 있습니다.</p>;
  if (!user) return <Link className="privacy-login-link" href="/login?next=%2Fprivacy%23delete-account">로그인 후 계정 삭제하기</Link>;

  return (
    <button className="delete-account-button" type="button" onClick={() => void handleDelete()} disabled={deleting}>
      <Trash2 size={18} />{deleting ? "계정과 기록을 삭제하는 중…" : "계정과 모든 기록 영구 삭제"}
    </button>
  );
}

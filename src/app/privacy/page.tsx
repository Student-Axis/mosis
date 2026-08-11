import type { Metadata } from "next";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { DeleteAccountSection } from "@/components/delete-account-section";

export const metadata: Metadata = {
  title: "개인정보처리방침 | MOSIS",
  description: "MOSIS의 개인정보 수집, 이용, 보관, 삭제 및 이용자 권리에 관한 안내",
};

export default function PrivacyPage() {
  return (
    <article className="privacy-page">
      <header className="privacy-hero">
        <ShieldCheck size={28} />
        <div><span>MOSIS</span><h1>개인정보처리방침</h1><p>시행일: 2026년 8월 9일</p></div>
      </header>

      <p className="privacy-lead">MOSIS 운영자(이하 “운영자”)는 모의고사 기록 분석 서비스 MOSIS를 제공하면서 이용자의 개인정보를 안전하게 처리하고, 관련 내용을 알기 쉽게 안내하기 위해 이 방침을 공개합니다.</p>

      <section><h2>1. 처리하는 정보</h2><ul>
        <li><strong>계정 정보:</strong> Firebase 사용자 식별자, 로그인 방식. Google 로그인 시 Google 계정의 이메일 주소, 표시 이름 및 프로필 이미지가 Firebase Authentication에서 처리될 수 있습니다. 익명 로그인은 임의의 사용자 식별자를 사용합니다.</li>
        <li><strong>시험 기록:</strong> 시험명, 과목, 시험일, 점수, 등급 또는 석차, 풀이 시간, 오답 원인.</li>
        <li><strong>설정 정보:</strong> 과목별 목표 점수와 목표 등급, 등급제 설정.</li>
        <li><strong>기술 정보:</strong> 인증 및 보안 제공 과정에서 IP 주소, 사용자 에이전트와 같은 접속 정보가 Firebase에 의해 자동 처리될 수 있습니다.</li>
      </ul></section>

      <section><h2>2. 이용 목적</h2><ul>
        <li>Google 또는 익명 로그인과 계정별 데이터 동기화</li>
        <li>시험 기록 저장, 조회, 수정 및 삭제</li>
        <li>점수 추이, 시간 사용률, 오답 원인과 목표 달성도 분석</li>
        <li>서비스 보안 유지, 오류 대응 및 부정 이용 방지</li>
      </ul><p>분석과 피드백은 이용자의 브라우저에서 정해진 규칙으로 계산되며, 시험 기록을 외부 생성형 AI 서비스로 전송하지 않습니다. 광고 또는 맞춤형 광고를 위한 정보 수집도 하지 않습니다.</p></section>

      <section><h2>3. 보관 기간과 삭제</h2><p>계정 정보와 이용자가 입력한 기록은 서비스 이용 중 보관하며, 이용자가 아래 삭제 기능을 실행하면 해당 계정에 연결된 시험 기록, 목표, 설정 및 Firebase Authentication 계정을 삭제합니다. 법령상 보관 의무가 별도로 발생하는 경우에는 해당 기간 동안 필요한 정보만 분리 보관할 수 있습니다.</p></section>

      <section id="delete-account" className="delete-account-section"><h2>4. 계정 및 데이터 삭제</h2><p>웹 또는 앱에서 로그인한 뒤 아래 버튼을 누르면 계정과 연결된 모든 MOSIS 기록을 직접 영구 삭제할 수 있습니다. Google 계정 자체는 삭제되지 않으며 MOSIS와의 연결 및 MOSIS 저장 데이터만 삭제됩니다.</p><DeleteAccountSection /></section>

      <section><h2>5. 처리 위탁 및 국외 처리</h2><p>운영자는 인증, 데이터 저장 및 웹 호스팅을 위해 Google LLC의 Firebase Authentication, Cloud Firestore 및 Firebase Hosting을 사용합니다. 서비스 제공 과정에서 계정·접속 정보와 이용자가 입력한 데이터가 암호화된 네트워크를 통해 미국을 포함한 Google 또는 그 처리자가 운영하는 데이터센터에서 처리될 수 있습니다. Google은 서비스 제공, 보안 및 장애 대응 목적으로 해당 정보를 처리합니다.</p></section>

      <section><h2>6. 제3자 제공</h2><p>운영자는 이용자의 정보를 판매하지 않으며, 법률상 의무가 있거나 이용자가 동의한 경우를 제외하고 독립적인 제3자에게 제공하지 않습니다. 위 Firebase 이용은 서비스 운영을 위한 처리 위탁에 해당합니다.</p></section>

      <section><h2>7. 기기 저장과 쿠키</h2><p>로그인 상태 유지를 위해 Firebase Authentication의 브라우저 로컬 저장소를 사용합니다. PWA 설치와 오프라인 화면 제공을 위해 서비스 워커가 앱 화면 파일을 기기에 캐시할 수 있으나, 시험 기록을 오프라인 캐시에 저장하지 않습니다. 별도의 광고·행태 분석 쿠키나 분석 SDK는 사용하지 않습니다.</p></section>

      <section><h2>8. 안전성 확보 조치</h2><ul><li>HTTPS를 통한 전송 구간 암호화</li><li>Firebase Authentication 기반 사용자 인증</li><li>Firestore 보안 규칙을 통한 본인 데이터만 접근 가능한 구조</li><li>서비스 운영에 필요한 범위로 정보 처리 최소화</li></ul></section>

      <section><h2>9. 이용자의 권리</h2><p>이용자는 앱에서 자신의 기록을 확인하거나 개별 삭제할 수 있고, 위 계정 삭제 기능으로 모든 계정 데이터를 삭제할 수 있습니다. 개인정보 처리에 관한 문의·정정·삭제 요청은 아래 문의 창구를 통해 접수할 수 있습니다.</p></section>

      <section><h2>10. 아동의 개인정보</h2><p>MOSIS는 만 14세 미만 아동을 대상으로 설계된 서비스가 아닙니다. 만 14세 미만 이용자는 법정대리인의 동의 없이 계정을 만들거나 개인정보를 입력해서는 안 됩니다. 관련 사실을 확인한 경우 해당 정보를 지체 없이 삭제합니다.</p></section>

      <section><h2>11. 문의처</h2><p><strong>서비스 및 개인정보 처리 주체:</strong> MOSIS 운영자</p><a className="privacy-contact-link" href="https://github.com/hwanghj09/mosis/issues/new" target="_blank" rel="noreferrer">개인정보 문의 접수 <ExternalLink size={15} /></a><p className="privacy-note">공개 문의 페이지에는 이메일, 시험 기록 등 민감한 정보를 작성하지 마세요. 필요한 경우 Play Store에 표시된 개발자 연락처를 이용할 수 있습니다.</p></section>

      <section><h2>12. 방침 변경</h2><p>서비스 기능이나 관련 법령이 변경되면 이 방침을 수정할 수 있으며, 중요한 변경은 시행 전에 서비스 화면을 통해 알립니다.</p></section>
    </article>
  );
}

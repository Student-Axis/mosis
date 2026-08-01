# MOSIS

모의고사 점수와 풀이 시간을 실제 사용자 기록만으로 분석하는 모바일 우선 Next.js 앱입니다.

## Firebase 설정

1. Firebase 프로젝트에서 Web App과 Firestore를 만듭니다.
2. Authentication에서 익명 로그인을 활성화합니다.
3. `.env.example`을 `.env.local`로 복사하고 Web App 구성값을 입력합니다.
4. AI 피드백 사용 시 Firebase AI Logic의 Gemini Developer API와 App Check를 활성화합니다.
5. `firebase use --add`로 프로젝트를 연결한 뒤 `firebase deploy --only firestore`로 보안 규칙을 배포합니다.
6. Firebase App Hosting에서 이 저장소를 연결하거나 App Hosting CLI로 백엔드를 생성합니다.

## 실행

```bash
npm install
npm run dev
```

실제 Firestore 기록이 없으면 점수, 차트, 상관관계, 이상치, AI 피드백을 생성하지 않습니다.

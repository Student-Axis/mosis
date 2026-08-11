# MOSIS

모의고사 점수와 풀이 시간을 실제 사용자 기록만으로 분석하는 모바일 우선 Next.js 앱입니다.

## Firebase 설정

1. Firebase 프로젝트에서 Web App과 Firestore를 만듭니다.
2. Authentication에서 익명 로그인을 활성화합니다.
3. `.env.example`을 `.env.local`로 복사하고 Web App 구성값을 입력합니다.
4. AI 피드백 사용 시 Firebase AI Logic의 Gemini Developer API와 App Check를 활성화합니다.
5. `firebase use --add`로 프로젝트를 연결합니다.
6. `npm run build && firebase deploy --only hosting,firestore`로 배포합니다.

## 실행

```bash
npm install
npm run dev
```

실제 Firestore 기록이 없으면 점수, 차트, 상관관계, 이상치, AI 피드백을 생성하지 않습니다.

## PWA 및 Play Store AAB

- PWA 주소: `https://mosis-hwanghj09.web.app`
- Android 패키지명: `com.mosis.pwa`
- Play Console 업로드 파일: `android/app-release-bundle.aab`
- Android 빌드: `cd android && npx @bubblewrap/cli build`

앱 업데이트에는 최초 생성된 `android/android.keystore`와
`android/.signing-passwords.txt`가 계속 필요합니다. 두 파일은 Git에서 제외되어 있으므로
반드시 별도의 안전한 장소에 함께 백업하세요. Play App Signing을 활성화한 뒤에는 Play
Console의 앱 서명 SHA-256 인증서를 `public/.well-known/assetlinks.json`에도 추가해야 합니다.

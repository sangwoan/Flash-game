# Google Play 출시 안내 (v3.36)

이 폴더에는 Play에 올릴 자료가 들어 있습니다. 빌드와 보안 작업은 끝났고, 아래 체크리스트의 남은 단계는
Play Console 계정 주인만 할 수 있습니다.

## 준비된 것

| 파일 | 내용 |
|---|---|
| `../brickmaster-play.aab` | Play에 올릴 앱 번들(versionCode 9, 3.36). 기존 키로 서명했고 targetSdk 36 |
| `listing.md` | 스토어 문구(한국어/영어): 이름, 간단한 설명, 자세한 설명 |
| `graphics/` | 아이콘 512, 그래픽 이미지 1024×500, 휴대전화 스크린샷(언어별 6장) |
| `../../brickmaster/play/privacy.html` | 개인정보처리방침(한/영). 게임 설정 화면에서도 링크됨 |

Play 빌드와 직접 설치 빌드의 차이:

| | Play 빌드 (`FLAVOR=play`, .aab) | 직접 설치 빌드 (`FLAVOR=direct`, .apk) |
|---|---|---|
| 권한 | 진동만 | 진동, 인터넷, 업데이트 설치 |
| 게임 업데이트 | Play 업데이트로만 | 실행할 때 서명된 game.html을 받음 |
| 앱 업데이트 | Play | 저장소의 version.json과 APK |
| 코드 | `src` + `src-play` (업데이터 없음) | `src` + `src-direct` |

## 먼저 정할 것: 앱 이름

"BRICKMASTER"는 LEGO가 미국에 등록한 상표입니다(등록번호 3770605, 16·28·41류, 갱신된 상태).
같은 이름으로 내면 상표권자가 신고했을 때 앱이 내려갈 수 있습니다. 출시 전에 이름을 바꾸기를 권합니다.
바꾸기로 하면 앱 이름(`res/values/strings.xml`), 게임 로고, 스토어 문구, 아이콘의 글자를 함께 바꿔야 합니다.
패키지 이름(`com.brickmaster.game`)은 사용자에게 보이지 않고, 지금 설치된 앱과 이어지려면 그대로 두는 편이 낫습니다.

## 체크리스트

1. **키 백업 (가장 중요)**: 서명 키 `brickmaster.p12`와 비밀번호를 안전한 곳 두 군데 이상에 보관하세요.
   이 키를 잃으면 직접 설치한 앱은 더 이상 업데이트할 수 없습니다. 저장소에는 절대 올리지 않습니다.
2. **개인정보처리방침 공개**
   - `brickmaster/play/privacy.html`의 노란 칸(문의 이메일 두 곳)을 채웁니다.
   - 저장소 Settings → Pages → Deploy from a branch → 이 브랜치, `/ (root)`를 켭니다.
   - 주소: `https://sangwoan.github.io/Flash-game/brickmaster/play/privacy.html` (게임 설정의 링크와 같음).
     저장소를 비공개로 바꾸면 GitHub Pages는 유료 요금제에서만 열립니다.
3. **개발자 계정**: [Play Console](https://play.google.com/console)에서 개인 계정을 만들고(등록비 25달러) 본인 확인을 마칩니다.
4. **앱 만들기**: 기본 언어 한국어, 앱 이름, "게임", "무료"를 고릅니다.
   패키지 이름 `com.brickmaster.game`이 이미 쓰이고 있으면 첫 업로드에서 거절됩니다. 그때는 알려 주세요.
5. **Play 앱 서명: 기존 키 사용**
   - 테스트 및 출시 → 앱 무결성 → Play 앱 서명에서 "다른 키 사용" / "Java 키 저장소에서 키 내보내기 및 업로드"를 고릅니다.
   - 콘솔이 주는 PEPK 도구와 암호화 키를 내려받고, 콘솔에 나온 명령을 그대로 실행하되 키 저장소와 별칭만 바꿉니다.
     예: `java -jar pepk.jar --keystore=brickmaster.p12 --alias=brickmaster --output=output.zip --include-cert --rsa-aes-encryption --encryption-key-path=encryption_public_key.pem`
   - 만들어진 `output.zip`을 올립니다.
   - 이렇게 하면 Play 앱과 직접 설치 앱의 서명이 같아서, 앱의 위변조 검사(Guard)도 그대로 통과합니다.
   - Google이 새 키를 만들게 했다면, 콘솔의 "앱 서명 키 인증서" SHA-256을 받아 `PLAY_CERT=... FLAVOR=play ./build.sh`로
     다시 빌드해야 합니다. 그러지 않으면 Play 앱이 자신을 "공식 앱이 아님"으로 표시합니다.
6. **내부 테스트**: 테스트 및 출시 → 테스트 → 내부 테스트에 `brickmaster-play.aab`를 올리고 내 폰에서 받아 봅니다.
7. **비공개 테스트 (개인 계정 필수)**: 2023년 11월 13일 이후 만든 개인 계정은 프로덕션 출시 전에
   **테스터 12명 이상이 14일 연속** 비공개 테스트에 참여해야 합니다(내부 테스트는 인정되지 않음).
   조직 계정(D-U-N-S 번호)은 이 조건이 없습니다.
8. **앱 콘텐츠** (정책 → 앱 콘텐츠): 아래 "답변"대로 입력합니다.
9. **스토어 등록정보**: `listing.md`의 문구와 `graphics/`의 이미지를 넣습니다.
10. **프로덕션 출시 신청**: 7번을 채우면 "프로덕션 액세스 신청"이 열립니다.

## 앱 콘텐츠 답변

| 항목 | 답변 |
|---|---|
| 개인정보처리방침 | 위 2번의 주소 |
| 광고 | 광고 없음 |
| 앱 액세스 | 모든 기능을 제한 없이 사용 가능(로그인 없음) |
| 데이터 보안 | 사용자 데이터를 수집하거나 공유하지 않음 (Play 빌드는 인터넷 권한 자체가 없음) |
| 계정 삭제 | 해당 없음(계정 없음) |
| 타깃 연령 | 13~15세, 16~17세, 18세 이상 (13세 미만을 고르면 가족 정책 심사가 추가됨) |
| 뉴스 앱, 정부 앱, 금융 기능, 건강 앱 | 아니요 |
| 콘텐츠 등급(IARC) | 카테고리 "게임". 폭력, 공포, 성적 내용, 욕설, 약물, 저속한 유머 없음. 사용자 간 소통·위치 공유·디지털 구매·무제한 인터넷 없음 |

콘텐츠 등급에서 "모의 도박"은 카지노 게임(슬롯, 포커, 룰렛 등)을 흉내 내는지 묻는 질문입니다.
레벨업 카드 중 "공 도박", "화력 도박", "더블 찬스", "잭팟"은 확률로 보상이 갈리는 카드일 뿐 돈이나 카지노 게임이 아니므로 "아니요"가 맞다고 봅니다.
다만 카드 이름에 "도박"이 들어가 있어 심사에서 질문이 올 수 있습니다. 걱정되면 이름을 "모험" 같은 말로 바꾸는 것도 방법입니다.

## 빌드

```
brickmaster-android/tools/get-tools.sh                 # SDK 36, build-tools 36.1.0, bundletool (해시 검사)
cd brickmaster && npm ci && cd ..                      # terser (릴리스 빌드)
KEYSTORE=... KS_PASS=... node brickmaster/build.js     # index.html + 서명된 brickmaster-android/game.html
cd brickmaster-android
KEYSTORE=... KS_PASS=... VERSION_CODE=9 VERSION_NAME=3.36 FLAVOR=play ./build.sh    # brickmaster-play.aab
KEYSTORE=... KS_PASS=... VERSION_CODE=9 VERSION_NAME=3.36 ./build.sh                # brickmaster.apk + version.json
```

업데이트를 낼 때마다 `VERSION_CODE`를 1씩 올립니다. Play와 직접 설치 빌드는 같은 번호를 써도 됩니다.
Play 빌드는 게임을 앱 안에 넣어 두므로, 게임만 바뀌어도 새 번들을 올려야 Play 사용자에게 전달됩니다.

## 보안과 부정행위 방지 (무엇을 막고 무엇을 못 막는지)

막는 것:
- **개조 APK**: 다른 키로 다시 서명했거나 디버그 가능하게 만든 앱은 시작 화면에 "공식 앱이 아님"을 띄웁니다(`Guard.appState`).
- **저장 파일 수정**: 저장할 때마다 HMAC으로 봉인합니다. 키는 설치마다 무작위이고, Android Keystore(보안 하드웨어)의 키로 감싸서만 보관합니다.
  앱 밖에서 고친 저장은 봉인이 맞지 않아, 마지막 정상 기록이나 WebView 쪽 사본으로 되돌립니다. 오탐으로 진행을 잃지 않도록 지우지는 않습니다.
- **콘솔 조작**: 배포본에서 테스트 훅(`window.__bm`)을 빼고 코드를 난독화했습니다(679KB → 408KB). WebView 디버깅도 꺼져 있습니다.
- **가짜 업데이트**: 직접 설치 앱은 앱 키로 서명된 game.html만 실행합니다. APK 업데이트도 서명이 같은지 확인한 뒤에만 제안합니다.
- **WebView 공격면**: 파일·콘텐츠 접근, 새 창, 위치 정보, 혼합 콘텐츠를 껐고, 앱 밖 주소로의 요청은 모두 막습니다. 링크는 http(s)만 브라우저로 엽니다.
- **백업 추출**: 백업에는 저장 데이터만 들어가고, Android 12 이상 기기에서는 `adb backup`으로 앱 데이터를 꺼낼 수 없습니다(targetSdk 31 이상인 앱). 그보다 오래된 기기에서 꺼내 고친 저장은 위의 봉인 검사에 걸립니다.

못 막는 것(솔직하게):
- 루팅 기기에서 앱 안에 코드를 주입하는 수준(Frida 등)의 공격은 클라이언트만으로 막을 수 없습니다.
- 오프라인 1인용 게임이라 부정행위의 피해는 본인에게만 갑니다. 나중에 랭킹, 유료 아이템, 보상형 광고를 넣는다면
  그때는 서버에서 진행을 검증하고 [Play Integrity API](https://developer.android.com/google/play/integrity)를 붙여야 합니다.
- 웹 버전(claude.ai)의 주간 랭킹은 서버 검증이 없어 조작된 점수를 완전히 막을 수 없습니다(훅 제거와 난독화로 어렵게만 했음).

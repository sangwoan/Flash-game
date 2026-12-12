# Google Play 스토어 등록정보 (복사해서 붙여 넣기용)

> 앱 이름의 "Brickmaster"는 LEGO가 미국에서 상표(BRICKMASTER, 등록번호 3770605)로 갖고 있습니다.
> 출시 전에 이름을 바꿀지 정하세요(README의 "먼저 정할 것"). 아래 문구는 이름만 바꿔 쓰면 됩니다.

## 한국어 (기본 언어)

**앱 이름** (최대 30자): `Brickmaster: 네온 벽돌깨기` (20자)

**간단한 설명** (최대 80자):
조준하고, 튕기고, 부숴라! 스킬 카드와 보스가 기다리는 네온 벽돌깨기 로그라이트

**자세한 설명** (최대 4000자):

한 번의 조준, 수십 개의 공. 네온 벽을 한꺼번에 무너뜨리는 쾌감을 느껴 보세요.

Brickmaster는 공을 쏘아 숫자가 적힌 벽돌을 깨는 턴제 벽돌깨기에, 판마다 달라지는 스킬 카드를 더한 로그라이트입니다. 벽돌이 바닥에 닿기 전에 모두 부수면 클리어!

■ 판마다 새로운 빌드
레벨업할 때마다 세 장의 카드 중 하나를 고릅니다. 화염탄, 연쇄 번개, 관통, 분열, 부식, 운석, 블랙홀, 서리, 거울 공, 철구… 조합에 따라 전혀 다른 판이 됩니다. 크게 이기거나 아무것도 못 얻는 도박 카드도 있습니다.

■ 40개 스테이지, 세계 일주
200개 레벨이 세계 곳곳의 풍경 위에서 펼쳐집니다. 스테이지마다 재생 벽돌, 유령 벽돌, 둥지, 슬라임 같은 특수 벽돌과 스킬을 쓰는 보스가 기다립니다. 트릭샷 금고와 총출동 스테이지도 있습니다.

■ 끝없는 성장
작업실에서 골드로 시작 공, 기본 화력, 치명타를 강화하고, 새 능력 카드를 사고, 카드 숙련도와 특화를 쌓으세요. 버튼을 꾹 누르면 연속으로 살 수 있습니다.

■ 나만의 공
공 스킨과 공 주변 빛(오라)을 골라 조합하세요. 별을 모두 모으면 특별한 완벽 스킨이 열립니다.

■ 무한 모드
끝없이 내려오는 벽에 맞서 최고 기록에 도전하세요.

■ 편하게 즐기기
· 광고 없음, 결제 없음, 회원가입 없음
· 인터넷 없이 플레이(데이터를 쓰지 않습니다)
· 구역마다 다른 배경 음악 8곡, 효과음과 음악 볼륨 따로 조절
· 한국어/영어

**카테고리**: 게임 > 아케이드 (또는 캐주얼) · **태그 예시**: 벽돌깨기, 로그라이트, 캐주얼, 싱글 플레이, 오프라인

## English

**App name** (max 30): `Brickmaster: Neon Breaker` (25)

**Short description** (max 80):
Aim, bounce, break! A neon brick-breaker roguelite with skill cards and bosses.

**Full description** (max 4000):

One aim, dozens of balls. Bring the whole neon wall down at once.

Brickmaster is a turn-based brick breaker (shoot your balls, break the numbered bricks) with a roguelite twist: every run you build a different set of skill cards. Clear the wall before it reaches the bottom!

■ A new build every run
Each level-up offers three cards. Fireball, chain zap, pierce, split, acid, meteor, black hole, frost, mirror ball, iron ball… every mix plays differently. Gamble cards can win big or give nothing.

■ 40 stages around the world
200 levels over landscapes from around the globe. Special bricks (regenerating, phasing, nests, slime) and bosses with their own skills. Trick-shot vaults and all-out stages too.

■ Grow without end
Spend gold in the workshop on starting balls, base power and crits, buy new ability cards, and build up card mastery and specialisations. Hold a button to keep buying.

■ Your ball, your style
Mix ball skins and auras (the glow around your ball). Collect every star in a block to unlock its perfect skin.

■ Endless mode
Hold out against a wall that never stops coming and chase your best score.

■ Play your way
· No ads, no purchases, no sign-up
· Plays offline (uses no data)
· 8 background tracks, one per zone, with separate effects and music volume
· Korean and English

## 그래픽 (graphics/)

| 항목 | 파일 | 규격 |
|---|---|---|
| 앱 아이콘 | `graphics/icon-512.png` | 512×512 PNG |
| 그래픽 이미지(피처 그래픽) | `graphics/feature-1024x500.png` | 1024×500 PNG, 투명 없음 |
| 휴대전화 스크린샷 | `graphics/screenshots/ko-*.jpg`, `en-*.jpg` | 1080×1920 JPEG, 언어별 6장 |

다시 만들기: `node brickmaster/tools/qa/custombuild.js brickmaster/tools/qa/out/game.html brickmaster/tools/qa/patch-none.js && node brickmaster-android/tools/store-shots.js`

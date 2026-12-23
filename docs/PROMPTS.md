# 와장창! 블록 탑 — 그림 프롬프트 (8장)

지금 게임 속 그림은 코드로 그린 임시 그림이에요(뒷마당 배경·별·손은 퐁퐁! 풍선 그림을 빌려 씀). 아래 그림을 **정해진 경로·이름 그대로** 넣으면 게임이 바꿔 씁니다. 작업 순서는 `docs/CODEX.md`.

| # | 그림 | 저장 경로 | 크기 | 게임에서 |
|---|---|---|---|---|
| 1 | 블록 시트 A | `assets/block/blocks-a.png` | 1536×1024 | 색 블록 5개 + 벽돌 |
| 2 | 블록 시트 B | `assets/block/blocks-b.png` | 1536×1024 | 선물·치즈·수박·식빵·책·지붕 |
| 3 | 수레·낙하산·폭발 | `assets/block/parts.png` | 1536×1024 | 탑 받침 수레, 블록 낙하산, 와장창 효과 |
| 4 | 하늘에 있는 것 | `assets/sky/sky.png` | 1536×1024 | 구름·새·열기구·비행기·연 |
| 5 | 우주에 있는 것 | `assets/sky/space.png` | 1536×1024 | 달·행성·로켓·위성·별·지구 |
| 6 | 도착 친구 | `assets/sky/friends.png` | 1536×1024 | 구름 병아리·조종사 곰·달토끼 |
| 7 | 동네 배경 | `assets/bg/town.png` | 1536×1024 | 첫 화면, 탑의 시작 |
| 8 | 앱 아이콘 | `assets/icon/icon.png` | 1024×1024 | 무브잼 게임팩·홈 화면 |

## 게임이 그림을 쓰는 방식 (꼭 지킬 것)

- 1~6번 시트는 **가로 3칸 × 세로 2줄**(칸마다 512×512). 순서는 윗줄 왼→오른쪽, 아랫줄 왼→오른쪽(①②③ / ④⑤⑥). 그림이 칸 밖으로 나가거나 옆 칸과 닿으면 안 됨. 비우라는 칸은 완전히 비움
- 투명 배경 PNG (안 되면 아주 깨끗한 흰색 단색. 그라데이션·바닥 그림자 금지)
- **1·2번 블록은 얼굴을 그리지 않음.** 게임이 표정(웃음·깜짝·어질어질)을 바꿔 가며 가운데에 그려요. 가운데는 무늬 없이 비워 두기
- 블록은 **정면에서 똑바로 본 납작한 직사각형, 가로:세로 = 2.1:1**. 위아래 변은 반듯한 수평(차곡차곡 쌓여야 함). 원근·기울임·윗면 보이기·**동그란 돌기 금지**
- 2번 ⑥ 지붕만 세모(가로:세로 = 2:1), 깃발은 그리지 않음(게임이 그림)

## 공통 스타일 (모든 그림 앞에)

```
Bright, cheerful children's game illustration, clean vector-like shapes with soft cel shading, thick but soft dark-navy outlines, saturated primary colors (red, yellow, blue, green, orange), friendly and simple for ages 3–7, high polish like a premium family console game. No text, no numbers, no letters, no logos, no watermark. No purple or pink gradients. Not resembling any existing cartoon, game, toy brand or character. No red cross symbols.
```

## 시트 공통 (1~6번)

```
A sprite sheet on a pure transparent (or plain flat white) background, laid out as an exact grid of 3 columns × 2 rows of equal 512×512 cells. One object per cell, centered, never touching the cell edges or neighbouring cells. No ground shadows, no scenery.
```

## 1. 블록 시트 A

```
Each cell: ONE chunky wooden toy block seen perfectly straight from the front, a flat rounded rectangle exactly 2.1 times wider than tall, 440 px wide, perfectly horizontal top and bottom edges, no perspective, no visible top or side face, no studs or bumps. Thin glossy highlight along the upper left, darker band along the bottom edge. The center area is plain and empty. NO face. All six the same size.
Order: ① red, ② yellow, ③ blue, ④ green, ⑤ orange, ⑥ terracotta brick block with cream mortar lines near the edges and a plain center.
```

## 2. 블록 시트 B

```
Each cell: ONE funny stackable block seen perfectly straight from the front, a flat rounded rectangle exactly 2.1 times wider than tall, 440 px wide, perfectly horizontal top and bottom edges, no perspective. The center area is plain. NO face.
Order: ① a wrapped gift box, white paper with small light-blue dots and two vertical red ribbons near the left and right, no bow; ② a slab of yellow cheese with holes only near the edges; ③ a rectangular slab of watermelon, red flesh, green striped rind along the bottom, a few seeds near the edges; ④ a loaf of toast bread with golden-brown crust all around; ⑤ a thick closed blue book lying flat seen from the page side, cream pages; ⑥ a triangular red tiled toy roof, exactly 2 times wider than tall, flat bottom, no flag, no chimney.
```

## 3. 수레·낙하산·폭발

```
Order: ① a red toy wagon seen straight from the side, flat yellow deck on top (perfectly horizontal), two dark wheels with yellow hubs, no handle, about 2.3 times wider than tall; ② an open round toy parachute with red and white panels and four thin strings meeting toward the bottom, no cargo; ③ a cartoon impact burst, spiky star shape, orange outside, yellow, white center, no letters; ④ ⑤ ⑥ completely empty.
```

## 4. 하늘에 있는 것

```
Order: ① a big fluffy white cloud, wide; ② a small round white cloud; ③ a small round white bird flying to the right, wings up; ④ a red-and-yellow hot air balloon with an empty basket; ⑤ a cute white-and-blue passenger airplane flying to the right, side view, no markings; ⑥ a yellow-and-blue diamond kite with a ribbon tail.
```

## 5. 우주에 있는 것

```
Order: ① a big round full moon, warm pale yellow with soft craters near the edges, no face, plain center; ② an orange planet with a yellow ring; ③ a white-and-red toy rocket pointing up and slightly right, with a small flame; ④ a small satellite with two blue solar panels; ⑤ a little cluster of five yellow stars; ⑥ a small round planet Earth, simple shapes.
```

## 6. 도착 친구

```
Three original characters, full body, front view, joyful, each about 80% of the cell height.
Order: ① a round baby chick sitting on a tiny cloud, both wings raised in cheer; ② a brown bear pilot with goggles on the forehead, leaning out of the open cockpit of a small blue-and-white toy airplane facing right, one paw waving; ③ a white rabbit in a simple traditional Korean jade-green vest, both arms raised in cheer (the Korean moon rabbit), no mortar; ④ ⑤ ⑥ the same three characters in the same order, mid-jump, eyes closed happily, same size as above.
```

## 7. 동네 배경

```
Full-bleed wide landscape, 1536×1024. A sunny morning in a small Korean neighborhood playground: open bright blue sky (top edge flat color #00A8FF, lighter toward the horizon), horizon at about 75% from the top, low colorful fence, a round tree at the far left, a small slide and a brick house corner at the far right. The bottom 22% is flat even green grass with no objects. The whole center and upper area is empty sky, no sun, no clouds. No people, no animals, no blocks.
```

## 8. 앱 아이콘

```
Square app icon, full-bleed, no rounded corners. A wobbling tower of five chunky toy blocks (red, yellow, blue, green, orange) with a red roof on top, leaning to one side against a bright sky-blue background; the middle red block has a big happy surprised face; two blocks at the bottom are tumbling away with a small orange-yellow impact burst and white dust puffs. Bold and readable at small sizes. Important shapes inside the central 80%.
```

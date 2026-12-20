let selectedStep = 1;

// 실제 윷놀이 확률 근사치 (도/개/걸/윷/모)
const YUT_PROBS = {
  1: 0.25,
  2: 0.375,
  3: 0.25,
  4: 0.0625,
  5: 0.0625
};

// 주요 지름길 진입 노드(단순화 모델: 5=우상단 코너, 10=좌상단 코너)
const SHORTCUT_NODES = new Set([5, 10]);
const FINISH_POS = 20;

document.querySelectorAll("#yutButtons button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#yutButtons button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedStep = Number(btn.dataset.step);
  });
});

function parseEnemies(raw) {
  return raw
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => !Number.isNaN(n) && n > 0 && n < FINISH_POS);
}

function scoreMove(pieceName, currentPos, step, enemies, shortcutBonus, allMyPositions) {
  if (currentPos >= FINISH_POS) {
    return { pieceName, score: -999, reason: "이미 완주한 말" };
  }

  let nextPos = currentPos === 0 ? step : currentPos + step;
  let score = 0;
  const reasons = [];

  // 1. 완주 점수
  if (nextPos >= FINISH_POS) {
    nextPos = FINISH_POS;
    score += 120;
    reasons.push("완주(+120)");
  } else {
    score += nextPos * 2.2;
    reasons.push(`진행도 ${nextPos}(+${(nextPos * 2.2).toFixed(1)})`);
  }

  // 2. 잡기 판정
  const captured = enemies.some((e) => e === nextPos);
  if (captured) {
    score += 75;
    reasons.push("상대 말 잡기 & 추가 턴(+75)");
  }

  // 3. 업기 판정 (내 다른 말과 같은 칸)
  const stacked = allMyPositions.some((p) => p > 0 && p < FINISH_POS && p === nextPos);
  if (stacked) {
    score += 35;
    reasons.push("업기 형성(+35)");
  }

  // 4. 지름길 진입 기회
  if (SHORTCUT_NODES.has(nextPos)) {
    score += shortcutBonus;
    reasons.push(`지름길 진입(+${shortcutBonus})`);
  }

  // 5. 피격 리스크(상대 말이 뒤 1~5칸 내에 있을 때 감점)
  const dangerCount = enemies.filter((e) => nextPos - e >= 1 && nextPos - e <= 5).length;
  if (dangerCount > 0 && nextPos < FINISH_POS) {
    const penalty = dangerCount * 18;
    score -= penalty;
    reasons.push(`잡힐 위험(-${penalty})`);
  }

  // 6. 윷/모 보너스 기대값 반영
  if (selectedStep === 4 || selectedStep === 5) {
    score += 15;
    reasons.push("추가 던지기 기회(+15)");
  }

  return { pieceName, nextPos, score, reason: reasons.join(", ") };
}

document.getElementById("calcBtn").addEventListener("click", () => {
  const my1 = Number(document.getElementById("my1").value) || 0;
  const my2 = Number(document.getElementById("my2").value) || 0;
  const shortcutBonus = Number(document.getElementById("shortcutBonus").value) || 18;
  const enemies = parseEnemies(document.getElementById("enemy").value);

  const candidates = [
    scoreMove("내 말 1", my1, selectedStep, enemies, shortcutBonus, [my2]),
    scoreMove("내 말 2", my2, selectedStep, enemies, shortcutBonus, [my1])
  ].sort((a, b) => b.score - a.score);

  const best = candidates[0];
  document.getElementById("recommendation").innerHTML =
    `<strong>${best.pieceName}</strong> 이동 추천 (예상 점수: <strong>${best.score.toFixed(1)}</strong>)`;

  const ul = document.getElementById("breakdown");
  ul.innerHTML = "";
  candidates.forEach((c) => {
    const li = document.createElement("li");
    li.textContent = `${c.pieceName} → ${c.nextPos ?? "불가"} | 점수 ${c.score.toFixed(1)} (${c.reason})`;
    ul.appendChild(li);
  });
});

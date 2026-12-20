let selectedStep = 1;

// 실제 윷놀이 29칸 그래프: 각 칸에서 "출발할 때" 다음 칸과 "지나칠 때" 다음 칸
// 0=대기, 1~20=외곽, 21~24=대각선1, 25=중앙(방), 26~29=대각선2, 99=완주
const NEXT_PASS = {
  0: 1,
  1: 2, 2: 3, 3: 4, 4: 5, 5: 6,
  6: 7, 7: 8, 8: 9, 9: 10, 10: 11,
  11: 12, 12: 13, 13: 14, 14: 15, 15: 16,
  16: 17, 17: 18, 18: 19, 19: 20, 20: 99,
  // 대각선 1: 5 → 21 → 22 → 25(방) → 23 → 24 → 15
  21: 22, 22: 25, 25: 23, 23: 24, 24: 15,
  // 대각선 2: 10 → 26 → 27 → 25(방) → 28 → 29 → 20
  26: 27, 27: 25, 28: 29, 29: 20
};

// 특정 노드에서 "딱 멈췄다가" 새로 출발할 때 지름길 진입 규칙
const NEXT_START = {
  5: 21,   // 우상단 모 → 대각선 1
  10: 26,  // 좌상단 모 → 대각선 2
  25: 28   // 중앙(방) → 무조건 빠른 출구(28→29→20)
};

// 백도(-1) 역이동 규칙
const PREV_NODE = {
  1: 20, 2: 1, 3: 2, 4: 3, 5: 4,
  6: 5, 7: 6, 8: 7, 9: 8, 10: 9,
  11: 10, 12: 11, 13: 12, 14: 13, 15: 14,
  16: 15, 17: 16, 18: 17, 19: 18, 20: 19,
  21: 5, 22: 21, 23: 25, 24: 23,
  25: 22, // 방에서는 22 또는 27에서 왔을 수 있어 대표값 22 사용
  26: 10, 27: 26, 28: 25, 29: 28
};

// 각 노드에서 완주(99)까지 남은 최단 거리 (진행도 점수 계산용)
const DIST_TO_FINISH = {
  0: 21,
  1: 20, 2: 19, 3: 18, 4: 17, 5: 12,
  6: 15, 7: 14, 8: 13, 9: 12, 10: 11,
  11: 10, 12: 9, 13: 8, 14: 7, 15: 6,
  16: 5, 17: 4, 18: 3, 19: 2, 20: 1,
  21: 11, 22: 10, 25: 4, 23: 8, 24: 7,
  26: 5, 27: 4, 28: 3, 29: 2,
  99: 0
};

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
    .filter((n) => !Number.isNaN(n) && n > 0 && n < 99);
}

// startNode에서 step만큼 이동한 도착 노드 반환
function simulateMove(startNode, step) {
  if (startNode === 99) return 99;
  if (step === -1) {
    if (startNode === 0) return null; // 대기석은 백도 불가
    return PREV_NODE[startNode] ?? 0;
  }

  let curr = startNode;
  for (let i = 0; i < step; i++) {
    if (curr === 99) break;
    if (i === 0 && NEXT_START[curr] !== undefined) {
      curr = NEXT_START[curr];
    } else {
      curr = NEXT_PASS[curr] ?? 99;
    }
  }
  return curr;
}

// 특정 enemyNode가 1~5칸 이동해서 targetNode를 잡을 수 있는지 검사
function canEnemyCapture(enemyNode, targetNode) {
  if (targetNode === 99 || targetNode === 0) return false;
  for (let s = 1; s <= 5; s++) {
    if (simulateMove(enemyNode, s) === targetNode) return true;
  }
  return false;
}

function getNodeName(node) {
  const names = {
    0: "대기석",
    5: "5(우상단 모)",
    10: "10(좌상단 모)",
    15: "15(좌하단 모)",
    20: "20(도착 직전)",
    25: "25(중앙 방)",
    99: "완주!"
  };
  return names[node] || `${node}번`;
}

function scoreMove(pieceName, currentPos, step, enemies, shortcutBonus, otherMyPositions) {
  if (currentPos === 99) {
    return { pieceName, nextPos: null, score: -999, reason: "이미 완주한 말" };
  }

  const nextPos = simulateMove(currentPos, step);
  if (nextPos === null) {
    return { pieceName, nextPos: null, score: -999, reason: "대기석에서 백도 이동 불가" };
  }

  let score = 0;
  const reasons = [];

  // 1. 완주 점수
  if (nextPos === 99) {
    score += 130;
    reasons.push("완주(+130)");
  } else {
    const oldDist = DIST_TO_FINISH[currentPos] ?? 20;
    const newDist = DIST_TO_FINISH[nextPos] ?? 20;
    const progressGain = (oldDist - newDist) * 4;
    score += progressGain;
    reasons.push(`거리 단축(${progressGain >= 0 ? "+" : ""}${progressGain.toFixed(0)})`);
  }

  // 2. 상대 말 잡기
  const capturedCount = enemies.filter((e) => e === nextPos).length;
  if (capturedCount > 0) {
    score += 80;
    reasons.push("상대 잡기+추가턴(+80)");
  }

  // 3. 내 말 업기
  const stacked = otherMyPositions.some((p) => p > 0 && p < 99 && p === nextPos);
  if (stacked) {
    score += 32;
    reasons.push("업기(+32)");
  }

  // 4. 지름길/방 진입 보너스
  if (nextPos === 5 || nextPos === 10 || nextPos === 25) {
    const bonus = nextPos === 25 ? Math.round(shortcutBonus * 1.3) : shortcutBonus;
    score += bonus;
    reasons.push(`${nextPos === 25 ? "중앙 방" : "지름길 코너"}(+${bonus})`);
  }

  // 5. 실제 그래프 기준 피격 리스크 (상대 말이 1~5칸으로 도달 가능)
  if (nextPos !== 99) {
    const dangerCount = enemies.filter((e) => canEnemyCapture(e, nextPos)).length;
    if (dangerCount > 0) {
      const penalty = dangerCount * (stacked ? 30 : 20);
      score -= penalty;
      reasons.push(`잡힐 위험 ${dangerCount}명(-${penalty})`);
    }
  }

  // 6. 윷/모 추가 던지기 기대값
  if (step === 4 || step === 5) {
    score += 12;
    reasons.push("추가 턴(+12)");
  }

  return { pieceName, nextPos, score, reason: reasons.join(", ") };
}

document.getElementById("calcBtn").addEventListener("click", () => {
  const my = [
    Number(document.getElementById("my1").value) || 0,
    Number(document.getElementById("my2").value) || 0,
    Number(document.getElementById("my3").value) || 0,
    Number(document.getElementById("my4").value) || 0
  ];
  const shortcutBonus = Number(document.getElementById("shortcutBonus").value) || 22;
  const enemies = parseEnemies(document.getElementById("enemy").value);

  const candidates = my.map((pos, idx) => {
    const others = my.filter((_, i) => i !== idx);
    return scoreMove(`내 말 ${idx + 1}`, pos, selectedStep, enemies, shortcutBonus, others);
  }).sort((a, b) => b.score - a.score);

  const best = candidates[0];
  document.getElementById("recommendation").innerHTML =
    best.nextPos === null
      ? "이동 가능한 말이 없습니다."
      : `<strong>${best.pieceName}</strong> → <strong>${getNodeName(best.nextPos)}</strong> 추천 (점수: <strong>${best.score.toFixed(1)}</strong>)`;

  const ul = document.getElementById("breakdown");
  ul.innerHTML = "";
  candidates.forEach((c) => {
    const li = document.createElement("li");
    li.textContent = `${c.pieceName} → ${c.nextPos === null ? "불가" : getNodeName(c.nextPos)} | ${c.score.toFixed(1)}점 (${c.reason})`;
    ul.appendChild(li);
  });
});

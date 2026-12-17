// sim.mjs - カオス人狼 1,000試合バランス検証スクリプト
const TOTAL_GAMES = 1000;

// 検証したい村の構成（10人村の例。自由に書き換えてOK）
const PLAYER_COUNT = 10;
const ROLE_CONFIG = {
  werewolf: 2,
  seer: 1,
  knight: 1,
  medium: 1,
  madman: 1,
};
const ALLOW_CONSECUTIVE_GUARD = false;
const SKILLS_ENABLED = true;

const ROLES = {
  villager: { id: 'villager', name: '市民', team: 'human', action: null },
  werewolf: { id: 'werewolf', name: '人狼', team: 'wolf', action: 'attack' },
  seer: { id: 'seer', name: '占い師', team: 'human', action: 'divine' },
  knight: { id: 'knight', name: '狩人', team: 'human', action: 'guard' },
  medium: { id: 'medium', name: '霊媒師', team: 'human', action: null },
  madman: { id: 'madman', name: '裏切り者', team: 'wolf_side', action: null },
};

const SKILLS = {
  beppan: { id: 'beppan', name: '別班', stars: 5, humanOnly: false, nonWolfOnly: true, uses: 2, timing: 'night', targetMode: 'single' },
  assassin: { id: 'assassin', name: '暗殺者', stars: 3, humanOnly: true, uses: 1, timing: 'night', targetMode: 'single' },
  dictator: { id: 'dictator', name: '独裁者', stars: 3, humanOnly: true, uses: 1, timing: 'day', targetMode: 'single' },
  lawyer: { id: 'lawyer', name: '弁護士', stars: 2, humanOnly: true, uses: 1, timing: 'post_exec', targetMode: 'none' },
  doctor: { id: 'doctor', name: '医者', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single' },
  mimic: { id: 'mimic', name: 'モノマネ師', stars: 2, humanOnly: false, uses: 1, timing: 'post_exec', targetMode: 'none' },
  hypnotist: { id: 'hypnotist', name: '催眠術師', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'double' },
  tough_guy: { id: 'tough_guy', name: 'タフガイ', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none' },
  mayor: { id: 'mayor', name: '社長', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none' },
  thief: { id: 'thief', name: '泥棒', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single' },
  invisible: { id: 'invisible', name: '透明人間', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'self' },
  bomber: { id: 'bomber', name: '爆弾魔', stars: 2, humanOnly: false, uses: 1, timing: 'death_revenge', targetMode: 'single' },
  jailer: { id: 'jailer', name: '看守', stars: 2, humanOnly: false, uses: 2, timing: 'night', targetMode: 'single' },
  avenger: { id: 'avenger', name: '復讐者', stars: 2, humanOnly: false, uses: 0, timing: 'passive', targetMode: 'none' },
  detective: { id: 'detective', name: '探偵', stars: 1, humanOnly: false, uses: 99, timing: 'night', targetMode: 'single' },
  reporter: { id: 'reporter', name: '記者', stars: 1, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single' },
  cursed_doll: { id: 'cursed_doll', name: '呪いの人形', stars: 1, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none' },
  salaryman: { id: 'salaryman', name: 'サラリーマン', stars: 1, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none' },
};

const ALL_SKILL_KEYS = Object.keys(SKILLS);
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

const canUseSkill = (player) => {
  if (!player?.skill) return false;
  const sk = SKILLS[player.skill];
  if (!sk) return false;
  if (sk.humanOnly && ROLES[player.role]?.team !== 'human') return false;
  if (sk.nonWolfOnly && player.role === 'werewolf') return false;
  return true;
};

const killPlayerInObj = (pObj, victimUid) => {
  if (!pObj[victimUid] || !pObj[victimUid].alive) return;
  pObj[victimUid].alive = false;
  pObj[victimUid].toughPending = false;
  Object.values(pObj).forEach((p) => {
    if (p.skill === 'avenger' && p.nemesisUid === victimUid && p.alive) {
      p.nemesisDeadBeforeMe = true;
    }
  });
};

const checkWin = (pObj) => {
  const al = Object.values(pObj).filter((p) => p.alive);
  const wolves = al.filter((p) => p.role === 'werewolf' && p.skill !== 'beppan').length;
  const nonWolves = al.length - wolves;
  const beppanAlive = al.some((p) => p.skill === 'beppan');
  if (wolves === 0) return beppanAlive ? 'beppan' : 'human';
  if (wolves >= nonWolves) return 'wolf';
  return null;
};

const isPlayerWin = (p, winner) => {
  let teamWon = false;
  if (p.skill === 'beppan') teamWon = winner === 'beppan';
  else if (ROLES[p.role]?.team === 'human') teamWon = winner === 'human';
  else teamWon = winner === 'wolf';
  if (p.skill === 'avenger' && !p.nemesisDeadBeforeMe) return false;
  return teamWon;
};

function setupGame() {
  const roleDeck = [];
  ['werewolf', 'seer', 'knight', 'medium', 'madman'].forEach((k) => {
    for (let i = 0; i < (ROLE_CONFIG[k] || 0); i++) roleDeck.push(k);
  });
  while (roleDeck.length < PLAYER_COUNT) roleDeck.push('villager');
  const shuffledRoles = shuffle(roleDeck);

  const pool = SKILLS_ENABLED ? ALL_SKILL_KEYS : [];
  const assignedSkills = new Array(PLAYER_COUNT).fill(null);

  if (SKILLS_ENABLED && pool.length > 0) {
    const n = PLAYER_COUNT;
    const isLargeVillage = n >= 13;
    const deck = [];

    ['beppan', 'assassin', 'dictator'].forEach((k) => {
      if (pool.includes(k) && Math.random() < 0.25) deck.push(k);
    });
    ['reporter', 'detective'].forEach((k) => {
      if (pool.includes(k) && Math.random() < 0.55) deck.push(k);
    });
    ['salaryman', 'cursed_doll'].forEach((k) => {
      if (pool.includes(k)) {
        const maxCount = isLargeVillage ? 2 : 1;
        for (let i = 0; i < maxCount; i++) {
          if (Math.random() < 0.55) deck.push(k);
        }
      }
    });

    const finalDeck = shuffle(deck).slice(0, n);
    const star2Pool = shuffle(pool.filter((k) => SKILLS[k]?.stars === 2));
    for (const k of star2Pool) {
      if (finalDeck.length >= n) break;
      finalDeck.push(k);
    }

    const playerOrder = shuffle(Array.from({ length: n }, (_, i) => i));
    const remainingDeck = shuffle(finalDeck);
    remainingDeck.sort((a, b) => {
      const score = (k) => (SKILLS[k].humanOnly ? 2 : SKILLS[k].nonWolfOnly ? 1 : 0);
      return score(b) - score(a);
    });

    remainingDeck.forEach((skKey) => {
      const sk = SKILLS[skKey];
      const targetIdx = playerOrder.find((pIdx) => {
        if (assignedSkills[pIdx] !== null) return false;
        const rKey = shuffledRoles[pIdx];
        if (sk.humanOnly && ROLES[rKey].team !== 'human') return false;
        if (sk.nonWolfOnly && rKey === 'werewolf') return false;
        return true;
      });
      if (targetIdx !== undefined) assignedSkills[targetIdx] = skKey;
    });
  }

  const players = {};
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const uid = `p${i}`;
    const sk = assignedSkills[i];
    players[uid] = {
      uid,
      alive: true,
      role: shuffledRoles[i],
      skill: sk,
      skillUses: sk ? SKILLS[sk].uses : 0,
      nemesisUid: null,
      nemesisDeadBeforeMe: false,
      toughPending: false,
      lastGuardedUid: null,
    };
  }

  Object.values(players).forEach((p) => {
    if (p.skill === 'avenger') {
      const others = Object.values(players).filter((o) => o.uid !== p.uid);
      if (others.length > 0) p.nemesisUid = pickRandom(others).uid;
    }
  });

  return players;
}

function runOneGame() {
  const players = setupGame();
  let day = 1;
  let cursedWolfUid = null;

  const getAlive = () => Object.values(players).filter((p) => p.alive);

  const handleBombRevenge = (bomberUid) => {
    const cands = getAlive().filter((p) => p.uid !== bomberUid);
    if (cands.length > 0) killPlayerInObj(players, pickRandom(cands).uid);
  };

  while (day <= 30) {
    // --- 昼：独裁者（ランダムに発動判定）---
    const dictator = getAlive().find((p) => p.skill === 'dictator' && canUseSkill(p) && p.skillUses > 0 && Math.random() < 0.35);
    if (dictator) {
      const cands = getAlive().filter((p) => p.uid !== dictator.uid);
      if (cands.length > 0) {
        dictator.skillUses = 0;
        const target = pickRandom(cands);
        killPlayerInObj(players, target.uid);
        if (target.skill === 'bomber') handleBombRevenge(target.uid);
        const w = checkWin(players);
        if (w) return { winner: w, day, players };
      }
    } else {
      // --- 投票 ---
      const alive = getAlive();
      const counts = {};
      alive.forEach((voter) => {
        if (cursedWolfUid === voter.uid) return;
        const cands = alive.filter((t) => t.uid !== voter.uid);
        if (!cands.length) return;
        const t = pickRandom(cands).uid;
        const weight = voter.skill === 'mayor' && canUseSkill(voter) ? 2 : 1;
        counts[t] = (counts[t] || 0) + weight;
      });
      let max = 0, cands = [];
      Object.entries(counts).forEach(([u, c]) => {
        if (c > max) { max = c; cands = [u]; }
        else if (c === max) cands.push(u);
      });
      const execUid = cands.length ? pickRandom(cands) : alive[0].uid;

      // 処刑後介入（モノマネ師・弁護士）
      let savedByLawyer = false;
      const mimic = alive.find((p) => p.skill === 'mimic' && canUseSkill(p) && p.skillUses > 0 && p.uid !== execUid);
      if (mimic && Math.random() < 0.5) {
        const copied = players[execUid]?.skill || null;
        mimic.skill = copied;
        mimic.skillUses = copied ? SKILLS[copied].uses : 0;
      }
      const lawyer = alive.find((p) => p.skill === 'lawyer' && canUseSkill(p) && p.skillUses > 0 && p.uid !== execUid);
      if (lawyer && Math.random() < 0.5) {
        lawyer.skillUses = 0;
        savedByLawyer = true;
      }

      if (!savedByLawyer) {
        killPlayerInObj(players, execUid);
        if (players[execUid]?.skill === 'bomber') handleBombRevenge(execUid);
      }

      // タフガイの遅延死
      getAlive().forEach((p) => {
        if (p.toughPending) killPlayerInObj(players, p.uid);
      });

      const w = checkWin(players);
      if (w) return { winner: w, day, players };
    }

    cursedWolfUid = null;

    // --- 夜 ---
    const aliveNight = getAlive();
    const roleActs = {};
    const skillActs = {};

    aliveNight.forEach((p) => {
      const r = ROLES[p.role];
      let others = aliveNight.filter((t) => t.uid !== p.uid);
      if (r?.action === 'guard' && !ALLOW_CONSECUTIVE_GUARD && p.lastGuardedUid) {
        others = others.filter((t) => t.uid !== p.lastGuardedUid);
      }
      if (r?.action && others.length > 0) {
        const validTargets = r.action === 'attack' ? others.filter((t) => t.role !== 'werewolf') : others;
        const t = (validTargets.length ? pickRandom(validTargets) : pickRandom(others)).uid;
        roleActs[p.uid] = { uid: p.uid, role: p.role, action: r.action, target: t };
      }

      const sk = SKILLS[p.skill];
      const skillOthers = aliveNight.filter((t) => t.uid !== p.uid);
      if (sk && canUseSkill(p) && sk.timing === 'night' && p.skillUses > 0 && Math.random() < 0.6) {
        if (sk.targetMode === 'self') skillActs[p.uid] = { uid: p.uid, skill: p.skill, target: p.uid, target2: null };
        else if (sk.targetMode === 'single' && skillOthers.length > 0) skillActs[p.uid] = { uid: p.uid, skill: p.skill, target: pickRandom(skillOthers).uid, target2: null };
        else if (sk.targetMode === 'double' && aliveNight.length >= 2) {
          const s = shuffle(aliveNight);
          skillActs[p.uid] = { uid: p.uid, skill: p.skill, target: s[0].uid, target2: s[1].uid };
        }
      }
    });

    const invisibleUids = new Set();
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'invisible' && players[sa.uid]?.alive && canUseSkill(players[sa.uid])) {
        invisibleUids.add(sa.uid);
        players[sa.uid].skillUses = Math.max(0, players[sa.uid].skillUses - 1);
      }
    });

    const jailedUids = new Set();
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'jailer' && players[sa.uid]?.alive && canUseSkill(players[sa.uid]) && !invisibleUids.has(sa.uid)) {
        players[sa.uid].skillUses = Math.max(0, players[sa.uid].skillUses - 1);
        if (sa.target && !invisibleUids.has(sa.target)) jailedUids.add(sa.target);
      }
    });

    const guardedUids = new Set();
    Object.values(roleActs).forEach((ra) => {
      if (jailedUids.has(ra.uid) || !players[ra.uid]?.alive) {
        if (ra.action === 'guard') players[ra.uid].lastGuardedUid = null;
        return;
      }
      if (ra.action === 'guard' && ra.target) {
        players[ra.uid].lastGuardedUid = ra.target;
        if (!invisibleUids.has(ra.target)) guardedUids.add(ra.target);
      }
    });

    const deadTonight = new Set();
    let bombVictimUid = null;

    const validWolfActs = Object.values(roleActs).filter((ra) => ra.action === 'attack' && !jailedUids.has(ra.uid) && players[ra.uid]?.alive);
    const wolfAct = validWolfActs.pop();
    if (wolfAct?.target) {
      const vp = players[wolfAct.target];
      if (!invisibleUids.has(wolfAct.target) && !guardedUids.has(wolfAct.target) && vp?.alive) {
        if (vp.skill === 'tough_guy' && canUseSkill(vp)) {
          vp.toughPending = true;
        } else {
          deadTonight.add(vp.uid);
          if (vp.skill === 'cursed_doll' && canUseSkill(vp)) cursedWolfUid = wolfAct.uid;
          if (vp.skill === 'bomber') bombVictimUid = vp.uid;
        }
      }
    }

    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !players[sa.uid]?.alive || !canUseSkill(players[sa.uid])) return;
      if (sa.skill === 'assassin' || sa.skill === 'beppan') {
        players[sa.uid].skillUses = Math.max(0, players[sa.uid].skillUses - 1);
        const tp = players[sa.target];
        if (sa.target && !invisibleUids.has(sa.target) && tp?.alive) {
          deadTonight.add(tp.uid);
          if (sa.skill === 'beppan' && ROLES[tp.role]?.team === 'human') {
            deadTonight.add(sa.uid);
          }
        }
      }
    });

    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'doctor' && !jailedUids.has(sa.uid) && players[sa.uid]?.alive && canUseSkill(players[sa.uid])) {
        players[sa.uid].skillUses = Math.max(0, players[sa.uid].skillUses - 1);
        if (sa.target && deadTonight.has(sa.target)) {
          deadTonight.delete(sa.target);
          if (bombVictimUid === sa.target) bombVictimUid = null;
        }
      }
    });

    deadTonight.forEach((uid) => {
      if (players[uid]?.alive) killPlayerInObj(players, uid);
    });

    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !players[sa.uid]?.alive || !canUseSkill(players[sa.uid])) return;
      if (sa.skill === 'thief' && sa.target && !invisibleUids.has(sa.target)) {
        const tp = players[sa.target];
        if (tp?.alive && tp.skill) {
          players[sa.uid].skill = tp.skill;
          players[sa.uid].skillUses = tp.skillUses;
          tp.skill = null;
          tp.skillUses = 0;
        } else {
          players[sa.uid].skillUses = 0;
        }
      }
      if (sa.skill === 'hypnotist' && sa.target && sa.target2 && !invisibleUids.has(sa.target) && !invisibleUids.has(sa.target2)) {
        const p1 = players[sa.target];
        const p2 = players[sa.target2];
        if (p1 && p2) {
          players[sa.uid].skillUses = 0;
          [p1.skill, p2.skill] = [p2.skill, p1.skill];
          [p1.skillUses, p2.skillUses] = [p2.skillUses, p1.skillUses];
        }
      }
    });

    if (bombVictimUid && !players[bombVictimUid]?.alive) {
      handleBombRevenge(bombVictimUid);
    }

    const wNight = checkWin(players);
    if (wNight) return { winner: wNight, day, players };

    day += 1;
  }

  return { winner: 'draw', day, players };
}

// === 実行＆集計 ===
const teamWins = { human: 0, wolf: 0, beppan: 0, draw: 0 };
const skillStats = {};
let totalDays = 0;

for (let i = 0; i < TOTAL_GAMES; i++) {
  const res = runOneGame();
  teamWins[res.winner] = (teamWins[res.winner] || 0) + 1;
  totalDays += res.day;
  Object.values(res.players).forEach((p) => {
    if (!p.skill) return;
    if (!skillStats[p.skill]) skillStats[p.skill] = { picks: 0, wins: 0 };
    skillStats[p.skill].picks += 1;
    if (isPlayerWin(p, res.winner)) skillStats[p.skill].wins += 1;
  });
}

console.log(`\n========================================`);
console.log(` カオス人狼 ${TOTAL_GAMES}試合シミュレーション結果`);
console.log(` 人数: ${PLAYER_COUNT}人 / 配役: ${JSON.stringify(ROLE_CONFIG)}`);
console.log(`========================================`);
console.log(`平均決着日数: ${(totalDays / TOTAL_GAMES).toFixed(2)} 日目`);
console.log(`人間陣営勝利: ${teamWins.human}回 (${((teamWins.human / TOTAL_GAMES) * 100).toFixed(1)}%)`);
console.log(`人狼陣営勝利: ${teamWins.wolf}回 (${((teamWins.wolf / TOTAL_GAMES) * 100).toFixed(1)}%)`);
console.log(`別班単独勝利: ${teamWins.beppan}回 (${((teamWins.beppan / TOTAL_GAMES) * 100).toFixed(1)}%)`);
if (teamWins.draw > 0) console.log(`引き分け/上限: ${teamWins.draw}回`);

console.log(`\n--- スキル別 勝率ランキング ---`);
Object.entries(skillStats)
  .sort((a, b) => b[1].wins / b[1].picks - a[1].wins / a[1].picks)
  .forEach(([sk, st]) => {
    const rate = ((st.wins / st.picks) * 100).toFixed(1);
    const name = SKILLS[sk]?.name || sk;
    console.log(`${name.padEnd(8, ' ')} : ${rate.padStart(5, ' ')}%  (${st.wins}/${st.picks})`);
  });
console.log(`========================================\n`);
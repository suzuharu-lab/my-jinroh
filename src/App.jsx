import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, onSnapshot, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Users, Moon, Sun, Shield, Eye, Skull, Award, Copy, Check, Play, RotateCcw, Crown, BookOpen, UserCheck, AlertCircle, Sparkles, LogOut, ChevronRight, Zap, Scale, Bomb, Crosshair, Ghost, Lock, Newspaper, Search, HeartPulse, Gavel, Repeat, Hand, Target, Bot, UserPlus, Trash2, ScrollText, Briefcase } from 'lucide-react';

const firebaseConfig = {
  apiKey: "AIzaSyDkvheZABNxTaIDZHB5fLD-B_E87XrzJPA",
  authDomain: "jinroh-app.firebaseapp.com",
  projectId: "jinroh-app",
  storageBucket: "jinroh-app.firebasestorage.app",
  messagingSenderId: "742193013605",
  appId: "1:742193013605:web:dce1cac627f52e0099778c",
  measurementId: "G-H5B3N7BZRX"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const ROLES = {
  villager: { id: 'villager', name: '市民', team: 'human', color: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30', icon: Users, desc: '能力はありません。昼の議論と投票で人狼を見つけ出し処刑します。', action: null },
  werewolf: { id: 'werewolf', name: '人狼', team: 'wolf', color: 'text-rose-400', bg: 'bg-rose-500/15', border: 'border-rose-500/30', icon: Skull, desc: '夜に陣営全体で1人を襲撃します。人間陣営の生存数以下まで減らせば勝利です。', action: 'attack' },
  seer: { id: 'seer', name: '占い師', team: 'human', color: 'text-sky-400', bg: 'bg-sky-500/15', border: 'border-sky-500/30', icon: Eye, desc: '毎晩1人を占い、「人狼」か「人間」かを知ることができます。', action: 'divine' },
  knight: { id: 'knight', name: '狩人', team: 'human', color: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/30', icon: Shield, desc: '毎晩自分以外の1人を人狼の襲撃から護衛できます。', action: 'guard' },
  medium: { id: 'medium', name: '霊媒師', team: 'human', color: 'text-purple-400', bg: 'bg-purple-500/15', border: 'border-purple-500/30', icon: BookOpen, desc: '昼の投票で処刑された人が「人狼」だったか「人間」だったか分かります。', action: null },
  madman: { id: 'madman', name: '裏切り者', team: 'wolf_side', color: 'text-orange-400', bg: 'bg-orange-500/15', border: 'border-orange-500/30', icon: UserCheck, desc: '人狼陣営の味方をする人間です。占い・霊媒では「人間」と出ます。', action: null },
};

// stars: 5&3=合算15%(重複なし), 2=50%(重複なし), 1=35%(重複あり)
const SKILLS = {
  // ★★★★★ (★3と合算で15%・重複なし)
  beppan: { id: 'beppan', name: '別班', stars: 5, humanOnly: false, uses: 2, timing: 'night', targetMode: 'single', icon: Crosshair, desc: '【陣営変化・2回/夜】別班陣営（単独勝利）になる。護衛貫通暗殺を持つが市民陣営を撃つと自決。人狼全滅時に生存で勝利横取り。' },

  // ★★★ (★5と合算で15%・重複なし)
  assassin: { id: 'assassin', name: '暗殺者', stars: 3, humanOnly: true, uses: 1, timing: 'night', targetMode: 'single', icon: Crosshair, desc: '【1回/夜】指定した1人を護衛を貫通して確実に暗殺する。（市民陣営限定）' },
  dictator: { id: 'dictator', name: '独裁者', stars: 3, humanOnly: true, uses: 1, timing: 'day', targetMode: 'single', icon: Gavel, desc: '【1回/昼】議論を強制終了し、投票なしで1人を即座に処刑する。（市民陣営限定）' },

  // ★★ (50%・重複なし)
  lawyer: { id: 'lawyer', name: '弁護士', stars: 2, humanOnly: true, uses: 1, timing: 'post_exec', targetMode: 'none', icon: Scale, desc: '【1回/処刑後】処刑決定直後に「異議あり！」でその日の処刑を無効にする。（市民陣営限定）' },
  doctor: { id: 'doctor', name: '医者', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single', icon: HeartPulse, desc: '【1回/夜】勘で1人を指定し、その晩に襲撃か暗殺で死亡していれば翌朝蘇生させる。' },
  mimic: { id: 'mimic', name: 'モノマネ師', stars: 2, humanOnly: false, uses: 1, timing: 'post_exec', targetMode: 'none', icon: Sparkles, desc: '【1回/処刑後】昼に処刑された人のスキルカードをコピーして自分のものにする。' },
  hypnotist: { id: 'hypnotist', name: '催眠術師', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'double', icon: Repeat, desc: '【1回/夜】2人を指定し、その2人のスキルカードを強制的に入れ替える。' },
  tough_guy: { id: 'tough_guy', name: 'タフガイ', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', icon: Shield, desc: '【常時】人狼に襲撃されてもすぐには死なず、翌日の投票後に死亡する。（市民陣営限定）' },
  mayor: { id: 'mayor', name: '社長', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', icon: Crown, desc: '【常時】昼の投票時、自分の投票が「2票分」としてカウントされる。（市民陣営限定）' },
  thief: { id: 'thief', name: '泥棒', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single', icon: Hand, desc: '【1回/夜】1人を指定し、その人のスキルカードを奪って自分のものにする。' },
  invisible: { id: 'invisible', name: '透明人間', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'self', icon: Eye, desc: '【1回/夜】気配を消し、その晩の襲撃・占い・暗殺・封印などあらゆる対象から外れる。' },
  bomber: { id: 'bomber', name: '爆弾魔', stars: 2, humanOnly: false, uses: 1, timing: 'death_revenge', targetMode: 'single', icon: Bomb, desc: '【死亡時】処刑または襲撃で死亡した際、指定した1人を道連れにする。' },
  jailer: { id: 'jailer', name: '看守', stars: 2, humanOnly: false, uses: 2, timing: 'night', targetMode: 'single', icon: Lock, desc: '【2回/夜】1人を指定し、その晩の役職能力およびスキル発動を完全に封じる。' },
  avenger: { id: 'avenger', name: '復讐者', stars: 2, humanOnly: false, uses: 0, timing: 'passive', targetMode: 'none', icon: Target, desc: '【常時】開始時にランダムで「宿敵」が決定。宿敵が自分より先に死亡＋決着まで生存で単独MVP。' },

  // ★ (35%・何人でも出現・重複あり)
  detective: { id: 'detective', name: '探偵', stars: 1, humanOnly: false, uses: 99, timing: 'night', targetMode: 'single', icon: Search, desc: '【毎晩】1人を指定し、その晩に何らかの行動を起こしたか（YES/NO）を知る。' },
  reporter: { id: 'reporter', name: '記者', stars: 1, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single', icon: Newspaper, desc: '【1回/夜】1人を指定し、その晩「誰に能力を使ったか」をGMから教えてもらえる。' },
  cursed_doll: { id: 'cursed_doll', name: '呪いの人形', stars: 1, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', icon: Ghost, desc: '【常時】人狼に襲撃死すると、翌日昼の投票で襲撃した人狼1人の投票が無効になる。（市民陣営限定）' },
  salaryman: { id: 'salaryman', name: 'サラリーマン', stars: 1, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', icon: Briefcase, desc: '【常時】開始時に「社長」が誰か分かる（社長からは誰がサラリーマンか分からない）。（市民陣営限定）' },
};

const ALL_SKILL_KEYS = Object.keys(SKILLS);
const renderStars = (n) => '★'.repeat(n);
const MARKS = ['', '⚪︎白', '⚫︎黒', '▲怪', '占', '霊', '狩', '別'];
const BOT_NAMES = ['アキラ', 'ユイ', 'レン', 'ミオ', 'カイト', 'サクラ', 'ハルト', 'ナナ', 'ソウタ', 'リコ', 'コウタ', 'ユウ', 'メイ', 'ダイキ', 'アオイ', 'ヒナタ', 'ツバサ', 'カナデ'];
const genCode = () => Math.floor(1000 + Math.random() * 9000).toString();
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
  return true;
};

export default function App() {
  const [user, setUser] = useState(null);
  const [name, setName] = useState(() => localStorage.getItem('jinroh_name') || '');
  const [codeIn, setCodeIn] = useState('');
  const [roomId, setRoomId] = useState(() => sessionStorage.getItem('jinroh_room') || '');
  const [room, setRoom] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [target, setTarget] = useState('');
  const [skillTarget, setSkillTarget] = useState('');
  const [skillTarget2, setSkillTarget2] = useState('');
  const [memos, setMemos] = useState({});
  const [sec, setSec] = useState(180);
  const [running, setRunning] = useState(false);
  const [showSkillSelect, setShowSkillSelect] = useState(false);
  const [controlUid, setControlUid] = useState('');

  useEffect(() => {
    setPersistence(auth, browserSessionPersistence)
      .then(() => signInAnonymously(auth))
      .catch(() => setErr('FirebaseのAuthenticationで「匿名」を有効にしてください'));
    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    if (!roomId) { setRoom(null); return; }
    return onSnapshot(doc(db, 'rooms', roomId), (snap) => {
      if (snap.exists()) { setRoom({ id: snap.id, ...snap.data() }); setErr(''); }
      else { setErr('部屋が見つかりません'); setRoomId(''); sessionStorage.removeItem('jinroh_room'); }
    }, () => setErr('Firestoreのルール設定を確認してください'));
  }, [roomId]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSec((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    setTarget('');
    setSkillTarget('');
    setSkillTarget2('');
    if (room?.phase === 'day') { setSec(180); setRunning(false); }
  }, [room?.phase, room?.day, controlUid]);

  const isHost = room?.hostId === user?.uid;
  const activeUid = (isHost && controlUid && room?.players?.[controlUid]) ? controlUid : user?.uid;
  const me = room?.players?.[activeUid] || null;
  const players = useMemo(() => Object.values(room?.players || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)), [room]);
  const alive = useMemo(() => players.filter((p) => p.alive), [players]);
  const dead = useMemo(() => players.filter((p) => !p.alive), [players]);

  const createRoom = async () => {
    if (!name.trim()) return setErr('ニックネームを入力してください');
    if (!user) return;
    setLoading(true); setErr('');
    localStorage.setItem('jinroh_name', name.trim());
    try {
      const code = genCode();
      await setDoc(doc(db, 'rooms', code), {
        hostId: user.uid, phase: 'lobby', day: 1,
        roleConfig: { werewolf: 1, seer: 1, knight: 1, medium: 0, madman: 0 },
        allowConsecutiveGuard: false,
        skillsEnabled: true,
        enabledSkills: ALL_SKILL_KEYS,
        players: { [user.uid]: { uid: user.uid, name: name.trim(), isBot: false, alive: true, role: null, skill: null, skillUses: 0, nemesisUid: null, bossUid: null, toughPending: false, lastGuardedUid: null, ready: false, joinedAt: Date.now() } },
        votes: {}, nightActions: {}, nightSkillActions: {}, divineResults: {}, mediumResults: [],
        privateLogs: {}, publicAnnouncements: [], gameLogs: [],
        pendingExecUid: null, pendingBombUid: null, pendingBombNext: null,
        cursedWolfUid: null, lastNightSummary: '', lastExecuted: null, winner: null, createdAt: serverTimestamp(),
      });
      setRoomId(code); sessionStorage.setItem('jinroh_room', code);
    } catch { setErr('部屋の作成に失敗しました'); }
    setLoading(false);
  };

  const joinRoom = async () => {
    if (!name.trim()) return setErr('ニックネームを入力してください');
    if (codeIn.length !== 4) return setErr('4桁の部屋番号を入力してください');
    if (!user) return;
    setLoading(true); setErr('');
    localStorage.setItem('jinroh_name', name.trim());
    try {
      const ref = doc(db, 'rooms', codeIn);
      const snap = await getDoc(ref);
      if (!snap.exists()) { setErr('その部屋番号は存在しません'); setLoading(false); return; }
      const d = snap.data();
      if (d.phase !== 'lobby' && !d.players?.[user.uid]) { setErr('すでにゲームが進行中です'); setLoading(false); return; }
      if (!d.players?.[user.uid]) {
        await updateDoc(ref, { [`players.${user.uid}`]: { uid: user.uid, name: name.trim(), isBot: false, alive: true, role: null, skill: null, skillUses: 0, nemesisUid: null, bossUid: null, toughPending: false, lastGuardedUid: null, ready: false, joinedAt: Date.now() } });
      }
      setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
    } catch { setErr('入室に失敗しました'); }
    setLoading(false);
  };

  const addBots = async (count) => {
    if (!isHost || players.length >= 25) return;
    const addCount = Math.min(count, 25 - players.length);
    const usedNames = new Set(players.map((p) => p.name));
    const updates = {};
    for (let i = 0; i < addCount; i++) {
      const botUid = `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${i}`;
      const baseName = BOT_NAMES.find((n) => !usedNames.has(`🤖${n}`)) || `Bot${players.length + i + 1}`;
      const botName = `🤖${baseName}`;
      usedNames.add(botName);
      updates[`players.${botUid}`] = {
        uid: botUid, name: botName, isBot: true, alive: true, role: null, skill: null,
        skillUses: 0, nemesisUid: null, bossUid: null, toughPending: false, lastGuardedUid: null, ready: true, joinedAt: Date.now() + i,
      };
    }
    await updateDoc(doc(db, 'rooms', roomId), updates);
  };

  const removeAllBots = async () => {
    if (!isHost) return;
    const kept = {};
    players.filter((p) => !p.isBot).forEach((p) => { kept[p.uid] = p; });
    setControlUid('');
    await updateDoc(doc(db, 'rooms', roomId), { players: kept });
  };

  const updateRole = (k, delta) => {
    if (!isHost) return;
    const next = Math.max(k === 'werewolf' ? 1 : 0, (room.roleConfig?.[k] || 0) + delta);
    updateDoc(doc(db, 'rooms', roomId), { [`roleConfig.${k}`]: next });
  };

  const toggleSkillPool = (sk) => {
    if (!isHost) return;
    const cur = room.enabledSkills || ALL_SKILL_KEYS;
    const next = cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk];
    updateDoc(doc(db, 'rooms', roomId), { enabledSkills: next });
  };

  const startGame = async () => {
    const cfg = room.roleConfig;
    const spec = (cfg.werewolf || 0) + (cfg.seer || 0) + (cfg.knight || 0) + (cfg.medium || 0) + (cfg.madman || 0);
    if (players.length < 3) return setErr('最低3人以上必要です');
    if (spec > players.length) return setErr('役職数が参加者数を超えています');
    if ((cfg.werewolf || 0) >= players.length - (cfg.werewolf || 0)) return setErr('開始時点で人狼が半数以上です');

    const roleDeck = [];
    ['werewolf', 'seer', 'knight', 'medium', 'madman'].forEach((k) => { for (let i = 0; i < (cfg[k] || 0); i++) roleDeck.push(k); });
    while (roleDeck.length < players.length) roleDeck.push('villager');
    const shuffledRoles = shuffle(roleDeck);

    const pool = room.skillsEnabled ? (room.enabledSkills || ALL_SKILL_KEYS) : [];
    const assignedSkills = new Array(players.length).fill(null);

    if (room.skillsEnabled && pool.length > 0) {
      const order = shuffle(players.map((_, i) => i));
      const usedUniqueSkills = new Set();

      const star5Pool = pool.filter((k) => SKILLS[k]?.stars === 5);
      const star3Pool = pool.filter((k) => SKILLS[k]?.stars === 3);
      const star2Pool = pool.filter((k) => SKILLS[k]?.stars === 2);
      const star1Pool = pool.filter((k) => SKILLS[k]?.stars === 1);

      order.forEach((pIdx) => {
        const isHuman = ROLES[shuffledRoles[pIdx]].team === 'human';
        const filterValid = (list, allowDup) =>
          list.filter((k) => (!SKILLS[k].humanOnly || isHuman) && (allowDup || !usedUniqueSkills.has(k)));

        const r = Math.random();
        let chosen = null;

        if (r < 0.15) {
          // 15%: ★5 または ★3（★5は★3より少し出にくく調整）
          const v5 = filterValid(star5Pool, false);
          const v3 = filterValid(star3Pool, false);
          if (v5.length > 0 && (v3.length === 0 || Math.random() < 0.35)) {
            chosen = pickRandom(v5);
          } else if (v3.length > 0) {
            chosen = pickRandom(v3);
          }
        } else if (r < 0.65) {
          // 50% (0.15 〜 0.65): ★2（重複なし）
          const v2 = filterValid(star2Pool, false);
          if (v2.length > 0) chosen = pickRandom(v2);
        }

        // 残り35% (0.65 〜 1.00)、または上位枠の重複なし候補が尽きた場合は ★1（重複あり）
        if (!chosen) {
          const v1 = filterValid(star1Pool, true);
          if (v1.length > 0) {
            chosen = pickRandom(v1);
          } else {
            const fallback = filterValid([...star2Pool, ...star3Pool, ...star5Pool], false);
            if (fallback.length > 0) chosen = pickRandom(fallback);
          }
        }

        if (chosen) {
          assignedSkills[pIdx] = chosen;
          if (SKILLS[chosen].stars >= 2) {
            usedUniqueSkills.add(chosen);
          }
        }
      });
    }

    const nextPlayers = {};
    players.forEach((p, idx) => {
      const rKey = shuffledRoles[idx];
      const chosenSkill = assignedSkills[idx];
      nextPlayers[p.uid] = {
        ...p, alive: true, role: rKey, skill: chosenSkill,
        skillUses: chosenSkill ? SKILLS[chosenSkill].uses : 0,
        nemesisUid: null, nemesisDeadBeforeMe: false, bossUid: null, toughPending: false, lastGuardedUid: null,
        ready: p.isBot ? true : false,
      };
    });

    const initLogs = [];
    const bossPlayer = Object.values(nextPlayers).find((p) => p.skill === 'mayor');

    Object.values(nextPlayers).forEach((p) => {
      if (p.skill === 'avenger') {
        const others = Object.values(nextPlayers).filter((o) => o.uid !== p.uid);
        if (others.length > 0) {
          const nem = pickRandom(others);
          nextPlayers[p.uid].nemesisUid = nem.uid;
          initLogs.push(`🎯 復讐者 ${p.name} の宿敵は ${nem.name} に決定`);
        }
      }
      if (p.skill === 'salaryman') {
        if (bossPlayer) {
          nextPlayers[p.uid].bossUid = bossPlayer.uid;
          initLogs.push(`💼 サラリーマン ${p.name} に社長（${bossPlayer.name}）の正体が伝達された`);
        } else {
          initLogs.push(`💼 サラリーマン ${p.name} が配置された（この村に社長は不在）`);
        }
      }
    });

    await updateDoc(doc(db, 'rooms', roomId), {
      phase: 'role_check', day: 1, players: nextPlayers, votes: {}, nightActions: {}, nightSkillActions: {},
      divineResults: {}, mediumResults: [], privateLogs: {}, publicAnnouncements: [],
      gameLogs: initLogs.length ? [{ title: 'ゲーム開始時', entries: initLogs }] : [],
      pendingExecUid: null, pendingBombUid: null, pendingBombNext: null, cursedWolfUid: null,
      lastNightSummary: '', lastExecuted: null, winner: null,
    });
    setRevealed(false); setErr('');
  };

  const autoFillBots = async () => {
    if (!isHost) return;
    if (room.phase === 'vote') {
      const nextVotes = { ...(room.votes || {}) };
      alive.filter((p) => p.isBot && !nextVotes[p.uid]).forEach((bot) => {
        const cands = alive.filter((t) => t.uid !== bot.uid);
        if (cands.length > 0) nextVotes[bot.uid] = pickRandom(cands).uid;
      });
      await updateDoc(doc(db, 'rooms', roomId), { votes: nextVotes });
    } else if (room.phase === 'night') {
      const nextRoleActs = { ...(room.nightActions || {}) };
      const nextSkillActs = { ...(room.nightSkillActions || {}) };
      alive.filter((p) => p.isBot).forEach((bot) => {
        const r = ROLES[bot.role];
        let others = alive.filter((t) => t.uid !== bot.uid);
        if (r?.action === 'guard' && !room.allowConsecutiveGuard && bot.lastGuardedUid) {
          others = others.filter((t) => t.uid !== bot.lastGuardedUid);
        }
        if (r?.action && !nextRoleActs[bot.uid] && others.length > 0) {
          const validTargets = r.action === 'attack' ? others.filter((t) => t.role !== 'werewolf') : others;
          const t = (validTargets.length ? pickRandom(validTargets) : pickRandom(others)).uid;
          nextRoleActs[bot.uid] = { uid: bot.uid, role: bot.role, action: r.action, target: t };
        }
        const sk = SKILLS[bot.skill];
        const skillOthers = alive.filter((t) => t.uid !== bot.uid);
        if (sk && canUseSkill(bot) && sk.timing === 'night' && bot.skillUses > 0 && !nextSkillActs[bot.uid] && Math.random() < 0.7) {
          if (sk.targetMode === 'self') {
            nextSkillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: bot.uid, target2: null };
          } else if (sk.targetMode === 'single' && skillOthers.length > 0) {
            nextSkillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: pickRandom(skillOthers).uid, target2: null };
          } else if (sk.targetMode === 'double' && alive.length >= 2) {
            const shuffled = shuffle(alive);
            nextSkillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: shuffled[0].uid, target2: shuffled[1].uid };
          }
        }
      });
      await updateDoc(doc(db, 'rooms', roomId), { nightActions: nextRoleActs, nightSkillActions: nextSkillActs });
    } else if (room.phase === 'bomb_revenge' && room.players[room.pendingBombUid]?.isBot) {
      const cands = alive.filter((p) => p.uid !== room.pendingBombUid);
      if (cands.length > 0) await executeBombRevenge(pickRandom(cands).uid);
    }
  };

  const killPlayerInObj = (pObj, victimUid) => {
    if (!pObj[victimUid] || !pObj[victimUid].alive) return;
    pObj[victimUid] = { ...pObj[victimUid], alive: false, toughPending: false };
    Object.values(pObj).forEach((p) => {
      if (p.skill === 'avenger' && p.nemesisUid === victimUid && p.alive) {
        pObj[p.uid] = { ...pObj[p.uid], nemesisDeadBeforeMe: true };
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

  const triggerDictator = async () => {
    if (!skillTarget || me?.skill !== 'dictator' || !canUseSkill(me) || me?.skillUses <= 0) return;
    const nextPlayers = { ...room.players };
    nextPlayers[activeUid] = { ...nextPlayers[activeUid], skillUses: 0 };
    killPlayerInObj(nextPlayers, skillTarget);
    const ep = nextPlayers[skillTarget];
    const med = [...(room.mediumResults || []), { day: room.day, name: ep?.name || '不明', isWolf: ep?.role === 'werewolf' }];
    const note = `⚖️ 独裁者（${me.name}）の権限により議論が強制終了し、${ep?.name} が処刑されました！`;
    const nextLogs = [...(room.gameLogs || []), { title: `${room.day}日目・昼（独裁者発動）`, entries: [note] }];

    if (ep?.skill === 'bomber') {
      await updateDoc(doc(db, 'rooms', roomId), {
        players: nextPlayers, lastExecuted: ep?.name || '', mediumResults: med, gameLogs: nextLogs,
        publicAnnouncements: [note], pendingBombUid: skillTarget, pendingBombNext: 'night', phase: 'bomb_revenge',
      });
      return;
    }

    const win = checkWin(nextPlayers);
    await updateDoc(doc(db, 'rooms', roomId), win
      ? { players: nextPlayers, lastExecuted: ep?.name || '', mediumResults: med, gameLogs: nextLogs, publicAnnouncements: [note], winner: win, phase: 'result' }
      : { players: nextPlayers, lastExecuted: ep?.name || '', mediumResults: med, gameLogs: nextLogs, publicAnnouncements: [note], nightActions: {}, nightSkillActions: {}, cursedWolfUid: null, phase: 'night' }
    );
  };

  const resolveVotes = async () => {
    const mergedVotes = { ...(room.votes || {}) };
    alive.filter((p) => p.isBot && !mergedVotes[p.uid]).forEach((bot) => {
      const cands = alive.filter((t) => t.uid !== bot.uid);
      if (cands.length > 0) mergedVotes[bot.uid] = pickRandom(cands).uid;
    });

    const counts = {};
    Object.entries(mergedVotes).forEach(([voterUid, targetUid]) => {
      if (room.cursedWolfUid === voterUid) return;
      const vp = room.players[voterUid];
      const isBoss = vp?.skill === 'mayor' && canUseSkill(vp);
      const weight = isBoss ? 2 : 1;
      counts[targetUid] = (counts[targetUid] || 0) + weight;
    });

    let max = 0, cands = [];
    Object.entries(counts).forEach(([u, c]) => { if (c > max) { max = c; cands = [u]; } else if (c === max) cands.push(u); });
    const execUid = cands.length ? pickRandom(cands) : alive[0]?.uid;

    const hasPostExecSkill = alive.some((p) => (p.skill === 'lawyer' || p.skill === 'mimic') && canUseSkill(p) && p.skillUses > 0 && p.uid !== execUid);
    if (hasPostExecSkill && execUid) {
      await updateDoc(doc(db, 'rooms', roomId), {
        votes: mergedVotes,
        pendingVoteLogs: [],
        pendingExecUid: execUid,
        lawyerUsedThisTurn: false,
        mimicUsedThisTurn: false,
        phase: 'post_exec',
      });
    } else {
      await finalizeExecution(execUid, false, null, [], []);
    }
  };

  const finalizeExecution = async (execUid, savedByLawyer, customPlayers = null, extraNotes = [], overrideVoteLogs = null) => {
    const nextPlayers = customPlayers ? { ...customPlayers } : { ...room.players };
    const nextPrivateLogs = { ...(room.privateLogs || {}) };
    const notes = [...extraNotes];
    const med = [...(room.mediumResults || [])];
    const logEntries = [...(overrideVoteLogs || room.pendingVoteLogs || [])];
    let lastExecName = '';

    if (savedByLawyer) {
      const msg = `⚖️ 弁護士の「異議あり！」により、${nextPlayers[execUid]?.name} の処刑は無効となりました！`;
      notes.push(msg);
      logEntries.push(msg);
    } else if (execUid && nextPlayers[execUid]) {
      killPlayerInObj(nextPlayers, execUid);
      const ep = nextPlayers[execUid];
      lastExecName = ep.name;
      med.push({ day: room.day, name: ep.name, isWolf: ep.role === 'werewolf' });
      const msg = `🔨 昼の投票で ${ep.name} が処刑されました。`;
      notes.push(msg);
      logEntries.push(msg);
    }

    Object.values(nextPlayers).forEach((p) => {
      if (p.alive && p.toughPending) {
        killPlayerInObj(nextPlayers, p.uid);
        if (!nextPrivateLogs[p.uid]) nextPrivateLogs[p.uid] = {};
        nextPrivateLogs[p.uid][`${room.day}_tough_die`] = `💪 昨晩の襲撃のダメージにより、投票終了後に力尽きて死亡しました。`;
      }
    });

    const nextLogs = logEntries.length > 0
      ? [...(room.gameLogs || []), { title: `${room.day}日目・昼の結果`, entries: logEntries }]
      : [...(room.gameLogs || [])];

    if (!savedByLawyer && execUid && nextPlayers[execUid]?.skill === 'bomber') {
      await updateDoc(doc(db, 'rooms', roomId), {
        players: nextPlayers, privateLogs: nextPrivateLogs, lastExecuted: lastExecName, mediumResults: med, gameLogs: nextLogs,
        publicAnnouncements: notes, pendingBombUid: execUid, pendingBombNext: 'night',
        pendingVoteLogs: [], cursedWolfUid: null, phase: 'bomb_revenge',
      });
      return;
    }

    const win = checkWin(nextPlayers);
    await updateDoc(doc(db, 'rooms', roomId), win
      ? { players: nextPlayers, privateLogs: nextPrivateLogs, lastExecuted: lastExecName, mediumResults: med, gameLogs: nextLogs, publicAnnouncements: notes, pendingVoteLogs: [], winner: win, cursedWolfUid: null, phase: 'result' }
      : { players: nextPlayers, privateLogs: nextPrivateLogs, lastExecuted: lastExecName, mediumResults: med, gameLogs: nextLogs, publicAnnouncements: notes, pendingVoteLogs: [], nightActions: {}, nightSkillActions: {}, cursedWolfUid: null, phase: 'night' }
    );
  };

  const usePostExecSkill = async (type) => {
    const execUid = room.pendingExecUid;
    if (!execUid || !me || !canUseSkill(me) || me.skillUses <= 0) return;
    const nextPlayers = { ...room.players };
    const execPlayer = nextPlayers[execUid];

    if (type === 'lawyer' && me.skill === 'lawyer') {
      nextPlayers[activeUid] = { ...nextPlayers[activeUid], skillUses: 0 };
      await finalizeExecution(execUid, true, nextPlayers);
    } else if (type === 'mimic' && me.skill === 'mimic') {
      const copiedSkill = execPlayer?.skill || null;
      nextPlayers[activeUid] = {
        ...nextPlayers[activeUid],
        skill: copiedSkill,
        skillUses: copiedSkill ? SKILLS[copiedSkill].uses : 0,
      };
      const isUsableNow = copiedSkill ? (!SKILLS[copiedSkill].humanOnly || ROLES[me.role]?.team === 'human') : false;
      const msg = copiedSkill
        ? `✨ モノマネ師の能力で処刑された ${execPlayer.name} のスキル「${SKILLS[copiedSkill].name}」をコピーしました！${!isUsableNow ? '（※市民陣営限定スキルのため発動はできません）' : ''}`
        : `✨ モノマネ師を発動しましたが、相手はスキルを持っていませんでした。`;
      const updatedVoteLogs = [...(room.pendingVoteLogs || []), `✨ ${me.name}（モノマネ師）が ${execPlayer.name} のスキル（${copiedSkill ? SKILLS[copiedSkill].name : 'なし'}）をコピー`];
      await updateDoc(doc(db, 'rooms', roomId), {
        players: nextPlayers,
        mimicUsedThisTurn: true,
        pendingVoteLogs: updatedVoteLogs,
        [`privateLogs.${activeUid}.${room.day}_mimic`]: msg,
      });
    }
  };

  const executeBombRevenge = async (victimUid) => {
    if (!victimUid) return;
    const nextPlayers = { ...room.players };
    const bomberName = nextPlayers[room.pendingBombUid]?.name || '爆弾魔';
    killPlayerInObj(nextPlayers, victimUid);
    const victimName = nextPlayers[victimUid]?.name || '不明';
    const bMsg = `💣 爆弾魔（${bomberName}）の道連れで ${victimName} が死亡しました！`;
    const notes = [...(room.publicAnnouncements || []), bMsg];
    const nextLogs = [...(room.gameLogs || []), { title: `${room.day}日目・爆弾魔道連れ`, entries: [bMsg] }];
    const nextPhase = room.pendingBombNext || 'night';
    const win = checkWin(nextPlayers);

    if (win) {
      await updateDoc(doc(db, 'rooms', roomId), { players: nextPlayers, publicAnnouncements: notes, gameLogs: nextLogs, pendingBombUid: null, winner: win, phase: 'result' });
    } else if (nextPhase === 'day') {
      await updateDoc(doc(db, 'rooms', roomId), { players: nextPlayers, publicAnnouncements: notes, gameLogs: nextLogs, pendingBombUid: null, day: (room.day || 1) + 1, votes: {}, nightActions: {}, nightSkillActions: {}, phase: 'day' });
    } else {
      await updateDoc(doc(db, 'rooms', roomId), { players: nextPlayers, publicAnnouncements: notes, gameLogs: nextLogs, pendingBombUid: null, nightActions: {}, nightSkillActions: {}, phase: 'night' });
    }
  };

  const submitNightRole = async () => {
    const r = ROLES[me.role];
    if (!target || !r?.action) return;
    if (r.action === 'guard' && !room.allowConsecutiveGuard && me.lastGuardedUid === target) return;
    await updateDoc(doc(db, 'rooms', roomId), {
      [`nightActions.${activeUid}`]: { uid: activeUid, role: me.role, action: r.action, target },
    });
  };

  const submitNightSkill = async () => {
    const sk = SKILLS[me?.skill];
    if (!sk || !canUseSkill(me) || sk.timing !== 'night' || me.skillUses <= 0) return;
    if (sk.targetMode === 'single' && !skillTarget) return;
    if (sk.targetMode === 'double' && (!skillTarget || !skillTarget2 || skillTarget === skillTarget2)) return;

    await updateDoc(doc(db, 'rooms', roomId), {
      [`nightSkillActions.${activeUid}`]: {
        uid: activeUid,
        skill: me.skill,
        target: sk.targetMode === 'self' ? activeUid : skillTarget,
        target2: sk.targetMode === 'double' ? skillTarget2 : null,
      },
    });
  };

  const resolveNight = async () => {
    const nextPlayers = { ...room.players };
    const roleActs = { ...(room.nightActions || {}) };
    const skillActs = { ...(room.nightSkillActions || {}) };
    const nightLogEntries = [];

    alive.filter((p) => p.isBot).forEach((bot) => {
      const r = ROLES[bot.role];
      let others = alive.filter((t) => t.uid !== bot.uid);
      if (r?.action === 'guard' && !room.allowConsecutiveGuard && bot.lastGuardedUid) {
        others = others.filter((t) => t.uid !== bot.lastGuardedUid);
      }
      if (r?.action && !roleActs[bot.uid] && others.length > 0) {
        const validTargets = r.action === 'attack' ? others.filter((t) => t.role !== 'werewolf') : others;
        const t = (validTargets.length ? pickRandom(validTargets) : pickRandom(others)).uid;
        roleActs[bot.uid] = { uid: bot.uid, role: bot.role, action: r.action, target: t };
      }
      const sk = SKILLS[bot.skill];
      const skillOthers = alive.filter((t) => t.uid !== bot.uid);
      if (sk && canUseSkill(bot) && sk.timing === 'night' && bot.skillUses > 0 && !skillActs[bot.uid] && Math.random() < 0.6) {
        if (sk.targetMode === 'self') skillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: bot.uid, target2: null };
        else if (sk.targetMode === 'single' && skillOthers.length > 0) skillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: pickRandom(skillOthers).uid, target2: null };
        else if (sk.targetMode === 'double' && alive.length >= 2) {
          const s = shuffle(alive);
          skillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: s[0].uid, target2: s[1].uid };
        }
      }
    });

    const nextPrivateLogs = { ...(room.privateLogs || {}) };
    const nextDivine = { ...(room.divineResults || {}) };
    const announcements = [];
    let nextCursedWolf = null;

    const addPrivate = (uid, text) => {
      if (!nextPrivateLogs[uid]) nextPrivateLogs[uid] = {};
      nextPrivateLogs[uid][`${room.day}_${Object.keys(nextPrivateLogs[uid]).length}`] = text;
    };

    // 1. 透明人間
    const invisibleUids = new Set();
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'invisible' && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid])) {
        invisibleUids.add(sa.uid);
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        addPrivate(sa.uid, `👻 ${room.day}日目夜：透明人間を発動し、あらゆる対象から外れました。`);
        nightLogEntries.push(`👻 ${nextPlayers[sa.uid]?.name} が【透明人間】を発動`);
      }
    });

    // 2. 看守（2回制限）
    const jailedUids = new Set();
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'jailer' && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid]) && !invisibleUids.has(sa.uid)) {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        if (sa.target && !invisibleUids.has(sa.target)) {
          jailedUids.add(sa.target);
          addPrivate(sa.target, `🔒 ${room.day}日目夜：看守に拘束され、今晩の行動・スキルが封印されました。`);
          nightLogEntries.push(`🔒 ${nextPlayers[sa.uid]?.name}（看守）が ${nextPlayers[sa.target]?.name} を拘束・封印`);
        }
      }
    });

    const actorTargets = {};
    Object.values(roleActs).forEach((ra) => {
      if (!jailedUids.has(ra.uid) && nextPlayers[ra.uid]?.alive) actorTargets[ra.uid] = ra.target;
    });
    Object.values(skillActs).forEach((sa) => {
      if (!jailedUids.has(sa.uid) && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid])) {
        actorTargets[sa.uid] = sa.target2 ? `${sa.target},${sa.target2}` : sa.target;
      }
    });

    // 3. 探偵・記者
    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !nextPlayers[sa.uid]?.alive || !canUseSkill(nextPlayers[sa.uid])) return;
      if (sa.skill === 'detective') {
        const acted = !invisibleUids.has(sa.target) && Boolean(actorTargets[sa.target]);
        addPrivate(sa.uid, `🔍 ${room.day}日目夜：${nextPlayers[sa.target]?.name} の夜の行動 → 【${acted ? 'YES（行動あり）' : 'NO（行動なし）'}】`);
        nightLogEntries.push(`🔍 ${nextPlayers[sa.uid]?.name}（探偵）が ${nextPlayers[sa.target]?.name} を調査 → ${acted ? 'YES' : 'NO'}`);
      }
      if (sa.skill === 'reporter') {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        const rawT = invisibleUids.has(sa.target) ? null : actorTargets[sa.target];
        const names = rawT ? rawT.split(',').map((id) => nextPlayers[id]?.name || '自分').join(' と ') : 'なし';
        addPrivate(sa.uid, `📰 ${room.day}日目夜：${nextPlayers[sa.target]?.name} の行動先 → 【${names}】`);
        nightLogEntries.push(`📰 ${nextPlayers[sa.uid]?.name}（記者）が ${nextPlayers[sa.target]?.name} を取材 → 対象:${names}`);
      }
    });

    // 4. 占い・護衛
    Object.values(nextPlayers).forEach((p) => {
      if (p.role === 'knight' && p.alive && !roleActs[p.uid]) {
        nextPlayers[p.uid] = { ...p, lastGuardedUid: null };
      }
    });

    const guardedUids = new Set();
    Object.values(roleActs).forEach((ra) => {
      if (jailedUids.has(ra.uid) || !nextPlayers[ra.uid]?.alive) {
        if (ra.action === 'guard' && nextPlayers[ra.uid]) {
          nextPlayers[ra.uid] = { ...nextPlayers[ra.uid], lastGuardedUid: null };
        }
        return;
      }
      if (ra.action === 'guard' && ra.target) {
        nextPlayers[ra.uid] = { ...nextPlayers[ra.uid], lastGuardedUid: ra.target };
        if (!invisibleUids.has(ra.target)) guardedUids.add(ra.target);
        nightLogEntries.push(`🛡️ ${nextPlayers[ra.uid]?.name}（狩人）が ${nextPlayers[ra.target]?.name} を護衛`);
      }
      if (ra.action === 'divine' && ra.target) {
        if (!nextDivine[ra.uid]) nextDivine[ra.uid] = {};
        if (invisibleUids.has(ra.target)) {
          nextDivine[ra.uid][room.day] = { targetName: `${nextPlayers[ra.target]?.name}（気配消失）`, isWolf: false };
          nightLogEntries.push(`🔮 ${nextPlayers[ra.uid]?.name}（占い師）が ${nextPlayers[ra.target]?.name} を占う → 透明人間で無効`);
        } else {
          const tp = nextPlayers[ra.target];
          const isW = tp?.role === 'werewolf';
          nextDivine[ra.uid][room.day] = { targetName: tp?.name, isWolf: isW };
          nightLogEntries.push(`🔮 ${nextPlayers[ra.uid]?.name}（占い師）が ${tp?.name} を占う → ${isW ? '人狼' : '人間'}`);
        }
      }
    });

    // 5. 人狼襲撃（陣営全体で1夜1人）
    const deadTonight = new Set();
    let bombVictimUid = null;

    const validWolfActs = Object.values(roleActs).filter((ra) => ra.action === 'attack' && !jailedUids.has(ra.uid) && nextPlayers[ra.uid]?.alive);
    const wolfAct = validWolfActs.pop();
    if (wolfAct?.target) {
      const vp = nextPlayers[wolfAct.target];
      nightLogEntries.push(`🐺 人狼陣営（代表:${nextPlayers[wolfAct.uid]?.name}）が ${vp?.name} を襲撃`);
      if (!invisibleUids.has(wolfAct.target) && !guardedUids.has(wolfAct.target) && vp?.alive) {
        if (vp.skill === 'tough_guy' && canUseSkill(vp)) {
          nextPlayers[vp.uid] = { ...vp, toughPending: true };
          addPrivate(vp.uid, `💪 ${room.day}日目夜：人狼に襲撃されましたがタフガイの能力で耐えました！（本日の投票後に死亡します）`);
        } else {
          deadTonight.add(vp.uid);
          if (vp.skill === 'cursed_doll' && canUseSkill(vp)) {
            nextCursedWolf = wolfAct.uid;
            addPrivate(wolfAct.uid, `🎎 呪いの人形の効果により、本日の昼の投票であなたの投票は無効化されます！`);
            nightLogEntries.push(`🎎 ${vp.name} の【呪いの人形】が発動し、${nextPlayers[wolfAct.uid]?.name} の翌日投票が無効に`);
          }
          if (vp.skill === 'bomber') bombVictimUid = vp.uid;
        }
      } else {
        nightLogEntries.push(`✨ 襲撃は護衛または透明人間により阻止された`);
      }
    }

    // 6. 暗殺者 & 別班
    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !nextPlayers[sa.uid]?.alive || !canUseSkill(nextPlayers[sa.uid])) return;
      if (sa.skill === 'assassin' || sa.skill === 'beppan') {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        const tp = nextPlayers[sa.target];
        const label = sa.skill === 'beppan' ? '別班' : '暗殺者';
        nightLogEntries.push(`🗡️ ${nextPlayers[sa.uid]?.name}（${label}）が ${tp?.name} を暗殺対象に選択`);
        if (sa.target && !invisibleUids.has(sa.target) && tp?.alive) {
          deadTonight.add(tp.uid);
          if (sa.skill === 'beppan' && ROLES[tp.role]?.team === 'human') {
            deadTonight.add(sa.uid);
            addPrivate(sa.uid, `⚠️ 市民陣営（${tp.name}）を誤って暗殺したため、別班のペナルティにより自決しました。`);
            nightLogEntries.push(`⚠️ ${nextPlayers[sa.uid]?.name}（別班）が市民陣営を誤射し自決`);
          }
        }
      }
    });

    // 7. 医者蘇生
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'doctor' && !jailedUids.has(sa.uid) && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid])) {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        const tp = nextPlayers[sa.target];
        if (sa.target && deadTonight.has(sa.target)) {
          deadTonight.delete(sa.target);
          if (bombVictimUid === sa.target) bombVictimUid = null;
          addPrivate(sa.uid, `💉 ${room.day}日目夜：見事 ${tp?.name} の蘇生に成功しました！`);
          nightLogEntries.push(`💉 ${nextPlayers[sa.uid]?.name}（医者）が ${tp?.name} の蘇生に成功！`);
        } else {
          nightLogEntries.push(`💉 ${nextPlayers[sa.uid]?.name}（医者）が ${tp?.name} を治療（対象外）`);
        }
      }
    });

    const deadNames = [];
    deadTonight.forEach((uid) => {
      if (nextPlayers[uid]?.alive) {
        deadNames.push(nextPlayers[uid].name);
        killPlayerInObj(nextPlayers, uid);
      }
    });

    // 8. 泥棒・催眠術師
    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !nextPlayers[sa.uid]?.alive || !canUseSkill(nextPlayers[sa.uid])) return;
      if (sa.skill === 'thief' && sa.target && !invisibleUids.has(sa.target)) {
        const tp = nextPlayers[sa.target];
        if (tp?.alive && tp.skill) {
          const stolen = tp.skill;
          const stolenUses = tp.skillUses;
          nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skill: stolen, skillUses: stolenUses };
          nextPlayers[sa.target] = { ...tp, skill: null, skillUses: 0 };
          const usable = !SKILLS[stolen].humanOnly || ROLES[nextPlayers[sa.uid].role]?.team === 'human';
          addPrivate(sa.uid, `🕵️ ${tp.name} からスキル「${SKILLS[stolen].name}」を盗みました！${!usable ? '（※市民陣営限定のため発動不可）' : ''}`);
          addPrivate(sa.target, `⚠️ 泥棒にスキル「${SKILLS[stolen].name}」を盗まれました！`);
          nightLogEntries.push(`🕵️ ${nextPlayers[sa.uid]?.name}（泥棒）が ${tp.name} から【${SKILLS[stolen].name}】を強奪`);
        } else {
          nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: 0 };
          addPrivate(sa.uid, `🕵️ 泥棒を発動しましたが、相手はスキルを持っていませんでした。`);
          nightLogEntries.push(`🕵️ ${nextPlayers[sa.uid]?.name}（泥棒）が ${tp?.name} を狙うもスキルなし`);
        }
      }
      if (sa.skill === 'hypnotist' && sa.target && sa.target2 && !invisibleUids.has(sa.target) && !invisibleUids.has(sa.target2)) {
        const p1 = nextPlayers[sa.target];
        const p2 = nextPlayers[sa.target2];
        if (p1 && p2) {
          nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: 0 };
          const s1 = p1.skill, u1 = p1.skillUses;
          const s2 = p2.skill, u2 = p2.skillUses;
          nextPlayers[p1.uid] = { ...p1, skill: s2, skillUses: u2 };
          nextPlayers[p2.uid] = { ...p2, skill: s1, skillUses: u1 };
          const u1Ok = s2 ? (!SKILLS[s2].humanOnly || ROLES[p1.role]?.team === 'human') : true;
          const u2Ok = s1 ? (!SKILLS[s1].humanOnly || ROLES[p2.role]?.team === 'human') : true;
          addPrivate(p1.uid, `🌀 催眠術師によりスキルが入れ替わりました！現在のスキル：${s2 ? SKILLS[s2].name : 'なし'}${!u1Ok ? '（※市民陣営限定のため発動不可）' : ''}`);
          addPrivate(p2.uid, `🌀 催眠術師によりスキルが入れ替わりました！現在のスキル：${s1 ? SKILLS[s1].name : 'なし'}${!u2Ok ? '（※市民陣営限定のため発動不可）' : ''}`);
          nightLogEntries.push(`🌀 ${nextPlayers[sa.uid]?.name}（催眠術師）が ${p1.name} と ${p2.name} のスキルを入替`);
        }
      }
    });

    const summary = deadNames.length > 0
      ? `朝になると、${deadNames.join(' と ')} が無残な姿で発見されました…`
      : '昨晩は誰も死亡しませんでした（平和な朝）。';
    announcements.push(summary);
    nightLogEntries.push(`☀️ 結果：${summary}`);

    const nextLogs = [...(room.gameLogs || []), { title: `${room.day}日目・夜の行動と結果`, entries: nightLogEntries }];

    if (bombVictimUid && !nextPlayers[bombVictimUid]?.alive) {
      await updateDoc(doc(db, 'rooms', roomId), {
        players: nextPlayers, divineResults: nextDivine, privateLogs: nextPrivateLogs, gameLogs: nextLogs,
        lastNightSummary: summary, publicAnnouncements: announcements, cursedWolfUid: nextCursedWolf,
        pendingBombUid: bombVictimUid, pendingBombNext: 'day', phase: 'bomb_revenge',
      });
      return;
    }

    const win = checkWin(nextPlayers);
    await updateDoc(doc(db, 'rooms', roomId), win
      ? { players: nextPlayers, divineResults: nextDivine, privateLogs: nextPrivateLogs, gameLogs: nextLogs, lastNightSummary: summary, publicAnnouncements: announcements, winner: win, phase: 'result' }
      : { players: nextPlayers, divineResults: nextDivine, privateLogs: nextPrivateLogs, gameLogs: nextLogs, lastNightSummary: summary, publicAnnouncements: announcements, cursedWolfUid: nextCursedWolf, day: (room.day || 1) + 1, votes: {}, nightActions: {}, nightSkillActions: {}, phase: 'day' }
    );
  };

  const backLobby = () => {
    const rp = {};
    players.forEach((p) => { rp[p.uid] = { ...p, alive: true, role: null, skill: null, skillUses: 0, nemesisUid: null, nemesisDeadBeforeMe: false, bossUid: null, toughPending: false, lastGuardedUid: null, ready: p.isBot ? true : false }; });
    setControlUid('');
    updateDoc(doc(db, 'rooms', roomId), {
      phase: 'lobby', day: 1, players: rp, votes: {}, nightActions: {}, nightSkillActions: {},
      divineResults: {}, mediumResults: [], privateLogs: {}, publicAnnouncements: [], gameLogs: [],
      pendingExecUid: null, pendingBombUid: null, pendingVoteLogs: [], cursedWolfUid: null, lastNightSummary: '', lastExecuted: null, winner: null,
    });
    setMemos({});
  };

  // --- 1. トップ画面 ---
  if (!roomId || !room) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex w-16 h-16 items-center justify-center rounded-2xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">
              <Moon className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-rose-400 bg-clip-text text-transparent">秒速人狼・スキル版</h1>
            <p className="text-sm text-slate-400">全18スキル（レアリティ制）＋詳細ログ搭載</p>
          </div>
          {err && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{err}</div>}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <input type="text" maxLength={10} placeholder="ニックネームを入力" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white" />
            <button onClick={createRoom} disabled={loading || !user} className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-white flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" />新しい部屋をつくる（ホスト）
            </button>
            <div className="flex gap-2 pt-2">
              <input type="text" maxLength={4} placeholder="4桁の部屋番号" value={codeIn} onChange={(e) => setCodeIn(e.target.value.replace(/\D/g, ''))} className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-center font-mono text-lg tracking-widest text-white" />
              <button onClick={joinRoom} disabled={loading || !user} className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-white">入室</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- 2. ロビー画面 ---
  if (room.phase === 'lobby') {
    const cfg = room.roleConfig || {};
    const spec = (cfg.werewolf || 0) + (cfg.seer || 0) + (cfg.knight || 0) + (cfg.medium || 0) + (cfg.madman || 0);
    const enabledList = room.enabledSkills || ALL_SKILL_KEYS;
    const botCount = players.filter((p) => p.isBot).length;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 pb-16">
        <div className="max-w-md mx-auto space-y-4">
          <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div><div className="text-xs text-slate-400">部屋番号</div><div className="text-3xl font-mono font-extrabold text-indigo-400">{roomId}</div></div>
            <div className="flex gap-2">
              <button onClick={() => { navigator.clipboard.writeText(roomId); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-bold flex items-center gap-1">
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}{copied ? 'コピー済' : '番号コピー'}
              </button>
              <button onClick={() => { setRoomId(''); sessionStorage.removeItem('jinroh_room'); }} className="p-2 rounded-xl bg-slate-800 text-slate-400"><LogOut className="w-4 h-4" /></button>
            </div>
          </div>
          {err && <div className="p-3 rounded-xl bg-rose-500/15 text-rose-300 text-sm">{err}</div>}

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm">参加者 ({players.length}人 {botCount > 0 && `/ うちBot ${botCount}人`})</div>
            </div>
            {isHost && (
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => addBots(1)} className="px-2.5 py-1.5 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5" />＋Bot 1人
                </button>
                {players.length < 17 && (
                  <button onClick={() => addBots(17 - players.length)} className="px-2.5 py-1.5 rounded-lg bg-purple-600/30 border border-purple-500/40 text-purple-300 text-xs font-bold flex items-center gap-1">
                    <Bot className="w-3.5 h-3.5" />17人までBot補充
                  </button>
                )}
                {botCount > 0 && (
                  <button onClick={removeAllBots} className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1">
                    <Trash2 className="w-3.5 h-3.5" />Bot全削除
                  </button>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {players.map((p) => (
                <div key={p.uid} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-sm">
                  <span className="truncate">{p.name}</span>{p.uid === room.hostId && <Crown className="w-4 h-4 text-amber-400" />}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="font-bold text-sm">役職設定</div>
            {['werewolf', 'seer', 'knight', 'medium', 'madman'].map((k) => {
              const r = ROLES[k]; const Icon = r.icon;
              return (
                <div key={k} className="flex items-center justify-between p-2 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="flex items-center gap-2 text-sm"><Icon className={`w-4 h-4 ${r.color}`} />{r.name}</div>
                  <div className="flex items-center gap-3">
                    {isHost && <button onClick={() => updateRole(k, -1)} className="w-7 h-7 rounded bg-slate-800 font-bold">−</button>}
                    <span className="font-mono font-bold">{cfg[k] || 0}</span>
                    {isHost && <button onClick={() => updateRole(k, 1)} className="w-7 h-7 rounded bg-slate-800 font-bold">＋</button>}
                  </div>
                </div>
              );
            })}
            <div className="flex justify-between p-2 text-sm text-slate-400"><span>市民（自動配分）</span><span className="font-bold text-emerald-400">{Math.max(0, players.length - spec)}</span></div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <Shield className="w-4 h-4" />狩人の二連続守り（連続ガード）
              </div>
              {isHost ? (
                <button
                  onClick={() => updateDoc(doc(db, 'rooms', roomId), { allowConsecutiveGuard: !room.allowConsecutiveGuard })}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${room.allowConsecutiveGuard ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                >
                  {room.allowConsecutiveGuard ? '可能（連続可）' : '不可能（連続禁止）'}
                </button>
              ) : (
                <span className="text-xs font-bold text-slate-300">{room.allowConsecutiveGuard ? '可能（連続可）' : '不可能（連続禁止）'}</span>
              )}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm"><Zap className="w-4 h-4 text-amber-400" />固有スキル配布（★が多いほどレア）</div>
              {isHost ? (
                <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { skillsEnabled: !room.skillsEnabled })} className={`px-3 py-1 rounded-lg text-xs font-bold ${room.skillsEnabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                  {room.skillsEnabled ? 'ON' : 'OFF'}
                </button>
              ) : <span className="text-xs font-bold text-amber-400">{room.skillsEnabled ? 'ON' : 'OFF'}</span>}
            </div>
            {room.skillsEnabled && (
              <>
                <button onClick={() => setShowSkillSelect(!showSkillSelect)} className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 flex justify-between items-center">
                  <span>登場スキル一覧・カスタム（{enabledList.length} / {ALL_SKILL_KEYS.length}種有効）</span>
                  <span>{showSkillSelect ? '▲ 閉じる' : '▼ 開く'}</span>
                </button>
                {showSkillSelect && (
                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                    {ALL_SKILL_KEYS.map((sk) => {
                      const s = SKILLS[sk]; const active = enabledList.includes(sk);
                      const starColor = s.stars >= 5 ? 'text-rose-400' : s.stars === 3 ? 'text-purple-400' : s.stars === 2 ? 'text-amber-400' : 'text-sky-400';
                      const rateText = (s.stars === 5 || s.stars === 3) ? '計15%' : s.stars === 2 ? '50%' : '35%';
                      return (
                        <div key={sk} onClick={() => isHost && toggleSkillPool(sk)} className={`p-2.5 rounded-xl border text-xs cursor-pointer ${active ? 'bg-amber-500/10 border-amber-500/40' : 'bg-slate-950 border-slate-800 opacity-50'}`}>
                          <div className="flex justify-between items-center font-bold text-slate-200">
                            <span className="flex items-center gap-1.5">
                              <span className={`${starColor} font-mono`}>{renderStars(s.stars)}</span>
                              <span>【{s.name}】</span>
                              <span className="text-[10px] font-normal text-slate-400">({rateText})</span>
                            </span>
                            <span className={active ? 'text-amber-400' : 'text-slate-500'}>{active ? '有効' : '除外'}</span>
                          </div>
                          <p className="text-slate-400 mt-1">{s.desc}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {isHost ? (
            <button onClick={startGame} className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 font-extrabold text-white flex items-center justify-center gap-2"><Play className="w-5 h-5" />役職とスキルを配って開始！</button>
          ) : (
            <div className="text-center p-4 rounded-2xl bg-slate-900 text-sm text-slate-400">ホストが開始するのを待っています…</div>
          )}
        </div>
      </div>
    );
  }

  // --- 3. 役職＆スキル確認画面 ---
  if (room.phase === 'role_check') {
    const r = ROLES[me?.role] || ROLES.villager; const Icon = r.icon;
    const sk = me?.skill ? SKILLS[me.skill] : null;
    const wolves = me?.role === 'werewolf' ? players.filter((p) => p.role === 'werewolf' && p.uid !== activeUid) : [];
    const nemesis = me?.nemesisUid ? room.players[me.nemesisUid] : null;
    const boss = me?.bossUid ? room.players[me.bossUid] : null;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          {isHost && players.some((p) => p.isBot) && (
            <div className="p-2.5 rounded-xl bg-purple-500/15 border border-purple-500/40 flex items-center justify-between text-xs">
              <span className="text-purple-300 font-bold flex items-center gap-1"><Bot className="w-4 h-4" />操作視点切替：</span>
              <select value={activeUid} onChange={(e) => { setControlUid(e.target.value); setRevealed(true); }} className="p-1.5 rounded bg-slate-950 border border-slate-700 text-white">
                {players.map((p) => <option key={p.uid} value={p.uid}>{p.name}（{ROLES[p.role]?.name}{p.skill ? `/${SKILLS[p.skill]?.name}` : ''}）</option>)}
              </select>
            </div>
          )}
          <h2 className="text-center font-bold text-lg">周りに見られないよう役職とスキルを確認</h2>
          {!revealed ? (
            <button onClick={() => setRevealed(true)} className="w-full h-60 rounded-3xl bg-slate-900 border-2 border-dashed border-indigo-500/50 flex flex-col items-center justify-center gap-2">
              <Eye className="w-10 h-10 text-indigo-400" /><span className="font-bold">タップして役職とスキルを見る</span>
            </button>
          ) : (
            <div className="space-y-3">
              <div className={`p-5 rounded-3xl border ${r.bg} ${r.border} text-center space-y-2`}>
                <div className="text-xs text-slate-400 font-bold">{me?.name} の役職</div>
                <Icon className={`w-10 h-10 mx-auto ${r.color}`} />
                <div className={`text-2xl font-black ${r.color}`}>{r.name}</div>
                <p className="text-xs text-slate-300">{r.desc}</p>
                {wolves.length > 0 && <div className="p-2 rounded-xl bg-rose-950 text-rose-200 text-xs">仲間の人狼：{wolves.map((w) => w.name).join('、')}</div>}
              </div>

              {sk && (
                <div className="p-5 rounded-3xl border bg-amber-500/10 border-amber-500/40 text-center space-y-2">
                  <div className="text-xs text-amber-400 font-bold flex items-center justify-center gap-1">
                    <Zap className="w-3.5 h-3.5" />固有スキルカード（レア度：{renderStars(sk.stars)}）
                  </div>
                  <div className="text-2xl font-black text-amber-300">【{sk.name}】</div>
                  <p className="text-xs text-slate-200 leading-relaxed">{sk.desc}</p>
                  {me.skill === 'beppan' && (
                    <div className="p-2 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-200 text-xs font-bold">
                      ※あなたは元の役職に関わらず「別班陣営（単独勝利）」に変化しました！
                    </div>
                  )}
                  {me.skill === 'avenger' && nemesis && (
                    <div className="p-2 rounded-xl bg-purple-950/80 border border-purple-500/40 text-purple-200 text-xs font-bold">
                      🎯 あなたの宿敵：【{nemesis.name}】
                    </div>
                  )}
                  {me.skill === 'salaryman' && (
                    <div className="p-2 rounded-xl bg-sky-950/80 border border-sky-500/40 text-sky-200 text-xs font-bold">
                      {boss ? `💼 この村の社長：【${boss.name}】（確定市民陣営）` : '💼 この村には「社長」がいません'}
                    </div>
                  )}
                </div>
              )}

              {!me?.ready ? (
                <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { [`players.${activeUid}.ready`]: true })} className="w-full py-3.5 rounded-xl bg-white text-slate-950 font-bold">確認しました！</button>
              ) : <div className="text-center text-emerald-400 font-bold text-sm">✓ 確認完了</div>}
            </div>
          )}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
            <span className="text-sm text-slate-400">確認済み：{players.filter((p) => p.ready).length} / {players.length}人</span>
            {isHost && <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { phase: 'day', votes: {}, nightActions: {}, nightSkillActions: {} })} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center gap-1">昼の議論へ<ChevronRight className="w-4 h-4" /></button>}
          </div>
        </div>
      </div>
    );
  }

  // --- 4. 結果画面 ---
  if (room.phase === 'result') {
    const winTitle = room.winner === 'beppan' ? '別班陣営の単独勝利（横取り）！' : room.winner === 'human' ? '人間陣営の勝利！' : '人狼陣営の勝利！';
    const winStyle = room.winner === 'beppan' ? 'bg-amber-500/15 border-amber-500/40 text-amber-400' : room.winner === 'human' ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400' : 'bg-rose-500/15 border-rose-500/40 text-rose-400';
    const avengerMvps = players.filter((p) => p.skill === 'avenger' && p.alive && p.nemesisDeadBeforeMe);

    const renderResultRow = (p) => {
      const r = ROLES[p.role] || ROLES.villager;
      const s = p.skill ? SKILLS[p.skill] : null;
      return (
        <div key={p.uid} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 text-xs">
          <span className={!p.alive ? 'line-through text-slate-500' : 'font-bold text-sm'}>{p.name}</span>
          <div className="flex items-center gap-2">
            {s && <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">{renderStars(s.stars)}【{s.name}】</span>}
            <span className={`font-bold ${r.color}`}>{r.name}</span>
          </div>
        </div>
      );
    };

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 pb-16">
        <div className="w-full max-w-md mx-auto space-y-5">
          <div className={`p-6 rounded-3xl border text-center space-y-2 ${winStyle}`}>
            <Award className="w-12 h-12 mx-auto" />
            <h1 className="text-2xl font-black">{winTitle}</h1>
            {avengerMvps.map((m) => (
              <div key={m.uid} className="mt-2 p-2 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-bold">
                🏆 復讐者MVP達成：{m.name}（宿敵 {room.players[m.nemesisUid]?.name} を撃破＆生存）
              </div>
            ))}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="font-bold text-sm text-slate-300">最終配役・スキル一覧</div>
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-emerald-400">🟢 生存者（{alive.length}人）</div>
              {alive.length > 0 ? alive.map(renderResultRow) : <div className="text-xs text-slate-500 pl-2">なし</div>}
            </div>
            {dead.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="text-xs font-bold text-slate-400">💀 死亡者（{dead.length}人）</div>
                {dead.map(renderResultRow)}
              </div>
            )}
          </div>

          {(room.gameLogs || []).length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="font-bold text-sm text-indigo-300 flex items-center gap-1.5">
                <ScrollText className="w-4 h-4" />全日程の処刑・夜行動ログ
              </div>
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {room.gameLogs.map((block, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
                    <div className="font-bold text-amber-400 border-b border-slate-800 pb-1">{block.title}</div>
                    {(block.entries || []).map((line, lIdx) => (
                      <div key={lIdx} className="text-slate-300 leading-relaxed">{line}</div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {isHost && <button onClick={backLobby} className="w-full py-4 rounded-2xl bg-indigo-600 font-bold text-white flex items-center justify-center gap-2"><RotateCcw className="w-5 h-5" />ロビーに戻る</button>}
        </div>
      </div>
    );
  }

  // --- 5. ゲーム進行画面 ---
  const myRole = ROLES[me?.role] || ROLES.villager;
  const mySkill = me?.skill ? SKILLS[me.skill] : null;
  const skillUsable = canUseSkill(me);
  const hasVoted = Boolean(room.votes?.[activeUid]);
  const hasActedRole = Boolean(room.nightActions?.[activeUid]);
  const hasActedSkill = Boolean(room.nightSkillActions?.[activeUid]);
  const myDivines = room.divineResults?.[activeUid] || {};
  const myLogs = room.privateLogs?.[activeUid] || {};
  const hasBots = players.some((p) => p.isBot);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 pb-24">
      <div className="max-w-md mx-auto space-y-4">
        {isHost && hasBots && (
          <div className="p-2.5 rounded-xl bg-purple-500/15 border border-purple-500/40 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-purple-300 font-bold flex items-center gap-1 shrink-0"><Bot className="w-4 h-4" />操作プレイヤー:</span>
              <select value={activeUid} onChange={(e) => setControlUid(e.target.value)} className="flex-1 p-1.5 rounded bg-slate-950 border border-slate-700 text-white">
                <optgroup label={`🟢 生存者 (${alive.length}人)`}>
                  {alive.map((p) => (
                    <option key={p.uid} value={p.uid}>
                      {p.name}（{ROLES[p.role]?.name}{p.skill ? `/${SKILLS[p.skill]?.name}` : ''}）
                    </option>
                  ))}
                </optgroup>
                {dead.length > 0 && (
                  <optgroup label={`💀 死亡者 (${dead.length}人)`}>
                    {dead.map((p) => (
                      <option key={p.uid} value={p.uid}>
                        {p.name}（{ROLES[p.role]?.name}{p.skill ? `/${SKILLS[p.skill]?.name}` : ''}）
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            {(room.phase === 'vote' || room.phase === 'night' || room.phase === 'bomb_revenge') && (
              <button onClick={autoFillBots} className="w-full py-1.5 rounded-lg bg-purple-600 text-white font-bold">
                🤖 Bot全員の未入力行動をランダムで自動入力する
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            {room.phase === 'night' ? <Moon className="w-5 h-5 text-indigo-400" /> : <Sun className="w-5 h-5 text-amber-400" />}
            {room.day}日目・{room.phase === 'day' ? '昼の議論' : room.phase === 'vote' ? '処刑投票' : room.phase === 'post_exec' ? '処刑確定' : room.phase === 'bomb_revenge' ? '道連れ発動' : '夜の行動'}
          </div>
          <button onClick={() => setRevealed(!revealed)} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold">
            {revealed ? `${myRole.name}${mySkill ? ` / ${mySkill.name}` : ''}` : '役職・スキル確認'}
          </button>
        </div>

        {revealed && (
          <div className="p-3 rounded-2xl bg-slate-900 border border-indigo-500/40 text-xs space-y-1.5">
            <div><strong className={myRole.color}>【役職：{myRole.name}】</strong> {myRole.desc}</div>
            {mySkill ? (
              <div>
                <strong className="text-amber-400">【スキル：{mySkill.name}（残{me.skillUses >= 90 ? '∞' : me.skillUses}回）】</strong> {mySkill.desc}
                {!skillUsable && <span className="block text-rose-400 font-bold mt-0.5">※市民陣営限定スキルのため、現在の陣営では発動できません</span>}
              </div>
            ) : <div className="text-slate-500">スキル：なし</div>}
            {me?.nemesisUid && <div className="text-purple-300 font-bold">🎯 宿敵：{room.players[me.nemesisUid]?.name}</div>}
            {me?.skill === 'salaryman' && (
              <div className="text-sky-300 font-bold">
                💼 {me?.bossUid ? `この村の社長：${room.players[me.bossUid]?.name}` : 'この村に社長はいません'}
              </div>
            )}
          </div>
        )}

        {!me?.alive && <div className="p-2.5 rounded-xl bg-slate-900 text-slate-400 text-xs text-center">{me?.name} は死亡しています（観戦中）</div>}

        {(room.publicAnnouncements || []).length > 0 && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs space-y-1">
            {room.publicAnnouncements.map((msg, i) => <div key={i}>{msg}</div>)}
          </div>
        )}

        {me?.role === 'seer' && Object.keys(myDivines).length > 0 && (
          <div className="p-3 rounded-xl bg-sky-500/15 text-xs space-y-1">
            <div className="font-bold text-sky-400">🔮 占い結果</div>
            {Object.entries(myDivines).map(([d, v]) => <div key={d}>{d}日目：{v.targetName} → <strong className={v.isWolf ? 'text-rose-400' : 'text-emerald-400'}>{v.isWolf ? '人狼' : '人間'}</strong></div>)}
          </div>
        )}
        {me?.role === 'medium' && (room.mediumResults || []).length > 0 && (
          <div className="p-3 rounded-xl bg-purple-500/15 text-xs space-y-1">
            <div className="font-bold text-purple-400">👻 霊媒結果</div>
            {room.mediumResults.map((v, i) => <div key={i}>{v.day}日目：{v.name} → <strong className={v.isWolf ? 'text-rose-400' : 'text-emerald-400'}>{v.isWolf ? '人狼' : '人間'}</strong></div>)}
          </div>
        )}
        {Object.keys(myLogs).length > 0 && (
          <div className="p-3 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-xs space-y-1">
            <div className="font-bold text-indigo-300">📩 個人レポート・スキル通知</div>
            {Object.entries(myLogs).map(([k, msg]) => <div key={k} className="text-slate-200">{msg}</div>)}
          </div>
        )}

        {/* === フェーズ：昼の議論 === */}
        {room.phase === 'day' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">議論タイマー</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-bold text-amber-400">{Math.floor(sec / 60)}:{(sec % 60).toString().padStart(2, '0')}</span>
                <button onClick={() => setRunning(!running)} className="px-2.5 py-1 rounded bg-slate-800 text-xs">{running ? '停止' : '開始'}</button>
              </div>
            </div>

            {me?.alive && me?.skill === 'dictator' && skillUsable && me?.skillUses > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 space-y-2">
                <div className="text-xs font-bold text-amber-300">⚖️ スキル発動：【独裁者】（ゲーム中1回）</div>
                <select value={skillTarget} onChange={(e) => setSkillTarget(e.target.value)} className="w-full p-2 rounded-lg bg-slate-950 border border-slate-700 text-xs">
                  <option value="">処刑する対象を選択…</option>
                  {alive.filter((p) => p.uid !== activeUid).map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                </select>
                <button onClick={triggerDictator} disabled={!skillTarget} className="w-full py-2 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-xs disabled:opacity-40">
                  議論を強制終了してこの人を処刑する！
                </button>
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-emerald-400 flex items-center justify-between">
                  <span>🟢 生存者（{alive.length}人）</span>
                  <span className="text-[11px] font-normal text-slate-400">タップで推理メモ切替</span>
                </div>
                {alive.map((p) => (
                  <div key={p.uid} onClick={() => setMemos((m) => ({ ...m, [p.uid]: MARKS[(MARKS.indexOf(m[p.uid] || '') + 1) % MARKS.length] }))} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                    <span className="text-sm font-medium text-slate-100">{p.name}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-xs text-indigo-300">{memos[p.uid] || 'メモ'}</span>
                  </div>
                ))}
              </div>

              {dead.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="text-xs font-bold text-slate-400">💀 死亡者（{dead.length}人）</div>
                  {dead.map((p) => (
                    <div key={p.uid} onClick={() => setMemos((m) => ({ ...m, [p.uid]: MARKS[(MARKS.indexOf(m[p.uid] || '') + 1) % MARKS.length] }))} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/50 border border-slate-900 cursor-pointer">
                      <span className="line-through text-slate-500 text-sm">{p.name}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-xs text-slate-400">{memos[p.uid] || 'メモ'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {isHost && <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { phase: 'vote', votes: {} })} className="w-full py-3 rounded-xl bg-rose-600 font-bold text-white">投票フェーズへ進む</button>}
          </div>
        )}

        {/* === フェーズ：処刑投票 === */}
        {room.phase === 'vote' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="font-bold text-sm">処刑する人に投票 ({Object.keys(room.votes || {}).length}/{alive.length}人完了)</div>
            {me?.skill === 'mayor' && skillUsable && (
              <div className="text-xs text-amber-400 font-bold">👑 社長パッシブ発動中：あなたの投票は「2票分」になります</div>
            )}
            {room.cursedWolfUid === activeUid && (
              <div className="text-xs text-rose-400 font-bold">🎎 呪いの人形により、今日のあなたの投票は無効化されます</div>
            )}
            {me?.alive && !hasVoted ? (
              <>
                <div className="space-y-1.5">
                  {alive.filter((p) => p.uid !== activeUid).map((p) => (
                    <button key={p.uid} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold ${target === p.uid ? 'bg-rose-500/20 border-rose-500 text-rose-300' : 'bg-slate-950 border-slate-800'}`}>{p.name}</button>
                  ))}
                </div>
                <button onClick={() => target && updateDoc(doc(db, 'rooms', roomId), { [`votes.${activeUid}`]: target })} disabled={!target} className="w-full py-3 rounded-xl bg-rose-600 disabled:opacity-40 font-bold text-white">この人に投票する</button>
              </>
            ) : <div className="text-center py-4 text-sm text-emerald-400 font-bold">✓ 投票完了（未投票Botは締切時に自動投票されます）</div>}
            {isHost && <button onClick={resolveVotes} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold">投票を締め切って結果を見る</button>}
          </div>
        )}

        {/* === フェーズ：処刑決定直後の介入 === */}
        {room.phase === 'post_exec' && (
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-3 text-center">
            <div className="text-xs text-amber-400 font-bold">処刑対象が決定しました</div>
            <div className="text-xl font-black text-rose-400">処刑予定：{room.players[room.pendingExecUid]?.name}</div>
            <p className="text-xs text-slate-400">対象スキル（弁護士・モノマネ師）を持つ人は発動できます。</p>

            {me?.alive && me?.skill === 'lawyer' && skillUsable && me?.skillUses > 0 && me.uid !== room.pendingExecUid && (
              <button onClick={() => usePostExecSkill('lawyer')} className="w-full py-3 rounded-xl bg-sky-500 text-slate-950 font-extrabold text-sm">
                ⚖️ 【弁護士】異議あり！（今日の処刑を無効にする）
              </button>
            )}
            {me?.alive && me?.skill === 'mimic' && skillUsable && me?.skillUses > 0 && !room.mimicUsedThisTurn && me.uid !== room.pendingExecUid && (
              <button onClick={() => usePostExecSkill('mimic')} className="w-full py-3 rounded-xl bg-purple-500 text-white font-extrabold text-sm">
                ✨ 【モノマネ師】処刑される人のスキルをコピーする！
              </button>
            )}
            {isHost && (
              <button onClick={() => finalizeExecution(room.pendingExecUid, false)} className="w-full py-3 rounded-xl bg-rose-600 font-bold text-white text-sm">
                処刑を確定して次へ進む
              </button>
            )}
          </div>
        )}

        {/* === フェーズ：爆弾魔の道連れ選択 === */}
        {room.phase === 'bomb_revenge' && (
          <div className="bg-slate-900 border border-rose-500/50 rounded-2xl p-4 space-y-3">
            <div className="font-bold text-sm text-rose-400">💣 爆弾魔の道連れ発動！</div>
            {room.pendingBombUid === activeUid ? (
              <>
                <p className="text-xs text-slate-300">道連れにして死亡させる生存者を1人選んでください。</p>
                <div className="space-y-1.5">
                  {alive.filter((p) => p.uid !== activeUid).map((p) => (
                    <button key={p.uid} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold ${target === p.uid ? 'bg-rose-500/20 border-rose-500 text-rose-300' : 'bg-slate-950 border-slate-800'}`}>{p.name}</button>
                  ))}
                </div>
                <button onClick={() => executeBombRevenge(target)} disabled={!target} className="w-full py-3 rounded-xl bg-rose-600 font-bold text-white disabled:opacity-40">道連れを確定する</button>
              </>
            ) : <div className="text-center py-4 text-xs text-slate-400">爆弾魔が道連れ対象を選択しています…</div>}
          </div>
        )}

        {/* === フェーズ：夜の行動 === */}
        {room.phase === 'night' && (
          <div className="space-y-3">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="font-bold text-sm flex items-center gap-2"><Moon className="w-4 h-4 text-indigo-400" />夜の役職行動（{myRole.name}）</div>
              {me?.alive && myRole.action && !hasActedRole ? (
                <>
                  <div className="space-y-1.5">
                    {alive.filter((p) => p.uid !== activeUid).map((p) => {
                      const blockedConsecutive = myRole.action === 'guard' && !room.allowConsecutiveGuard && me.lastGuardedUid === p.uid;
                      return (
                        <button
                          key={p.uid}
                          disabled={blockedConsecutive}
                          onClick={() => setTarget(p.uid)}
                          className={`w-full p-3 rounded-xl border text-left text-sm font-bold flex items-center justify-between ${
                            blockedConsecutive
                              ? 'bg-slate-950/40 border-slate-900 text-slate-600 cursor-not-allowed'
                              : target === p.uid
                                ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300'
                                : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <span>{p.name}</span>
                          {blockedConsecutive && <span className="text-xs text-slate-500">（前夜護衛済・連続不可）</span>}
                        </button>
                      );
                    })}
                  </div>
                  <button onClick={submitNightRole} disabled={!target} className="w-full py-3 rounded-xl bg-indigo-600 disabled:opacity-40 font-bold text-white">役職行動を確定する</button>
                </>
              ) : <div className="text-center py-2 text-xs text-slate-400">{hasActedRole ? '✓ 役職行動を送信しました' : 'あなたの役職の夜行動はありません'}</div>}
            </div>

            {me?.alive && mySkill && skillUsable && mySkill.timing === 'night' && me.skillUses > 0 && (
              <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-sm text-amber-300 flex items-center gap-1.5"><Zap className="w-4 h-4" />スキル：【{mySkill.name}】</span>
                  <span className="text-xs text-slate-400">残り {me.skillUses >= 90 ? '∞' : me.skillUses} 回</span>
                </div>
                <p className="text-xs text-slate-300">{mySkill.desc}</p>

                {!hasActedSkill ? (
                  <>
                    {mySkill.targetMode === 'single' && (
                      <div className="space-y-1.5">
                        {alive.filter((p) => p.uid !== activeUid).map((p) => (
                          <button key={p.uid} onClick={() => setSkillTarget(p.uid)} className={`w-full p-2.5 rounded-xl border text-left text-xs font-bold ${skillTarget === p.uid ? 'bg-amber-500/20 border-amber-500 text-amber-300' : 'bg-slate-950 border-slate-800'}`}>{p.name}</button>
                        ))}
                      </div>
                    )}
                    {mySkill.targetMode === 'double' && (
                      <div className="space-y-2">
                        <select value={skillTarget} onChange={(e) => setSkillTarget(e.target.value)} className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                          <option value="">1人目を選択…</option>
                          {alive.map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                        </select>
                        <select value={skillTarget2} onChange={(e) => setSkillTarget2(e.target.value)} className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                          <option value="">2人目を選択…</option>
                          {alive.filter((p) => p.uid !== skillTarget).map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                        </select>
                      </div>
                    )}
                    <button onClick={submitNightSkill} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm">
                      スキル【{mySkill.name}】を使用する
                    </button>
                  </>
                ) : <div className="text-center py-2 text-xs text-amber-400 font-bold">✓ スキル使用を予約しました</div>}
              </div>
            )}

            {isHost && (
              <button onClick={resolveNight} className="w-full py-3.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold">
                朝を迎える（未入力Botも自動行動して解決）
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
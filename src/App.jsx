import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, onSnapshot, updateDoc, deleteField } from 'firebase/firestore';
import { Users, Moon, Sun, Shield, Eye, Skull, Award, Copy, Check, Play, RotateCcw, Crown, BookOpen, UserCheck, AlertCircle, Sparkles, LogOut, ChevronRight, Zap, Bot, UserPlus, Trash2, ScrollText, BarChart3 } from 'lucide-react';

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

// public フォルダ内のメイン画像
const HERO_IMAGE = '/ogp.jpg';

// スキルキーと public/skills/ 内のファイル名のマッピング
const SKILL_IMAGE_MAP = {
  beppan: 'beppan.jpg',
  assassin: 'ansatsu.jpg',
  dictator: 'dokusai.jpg',
  lawyer: 'bengoshi.jpg',
  doctor: 'isya.jpg',
  mimic: 'monomane.jpg',
  hypnotist: 'saimin.jpg',
  tough_guy: 'tahugai.jpg',
  mayor: 'syatyo.jpg',
  thief: 'dorobo.jpg',
  invisible: 'tomei.jpg',
  bomber: 'bomber.jpg',
  jailer: 'kansyu.jpg',
  avenger: 'hukusyu.jpg',
  detective: 'tante.jpg',
  reporter: 'kisya.jpg',
  cursed_doll: 'noroi.jpg',
  salaryman: 'sarari.jpg',
};

const getSkillImage = (skillKey) => {
  const filename = SKILL_IMAGE_MAP[skillKey];
  return filename ? `/skills/${filename}` : null;
};

const ROLES = {
  villager: { id: 'villager', name: '市民', team: 'human', color: 'text-emerald-300', bg: 'bg-emerald-950/50', border: 'border-emerald-700/50', icon: Users, desc: '能力はありません。昼の議論と投票で人狼を見つけ出し処刑します。', action: null },
  werewolf: { id: 'werewolf', name: '人狼', team: 'wolf', color: 'text-red-400', bg: 'bg-red-950/60', border: 'border-red-700/60', icon: Skull, desc: '夜に陣営全体で1人を襲撃します。人間陣営の生存数以下まで減らせば勝利です。', action: 'attack' },
  seer: { id: 'seer', name: '占い師', team: 'human', color: 'text-sky-300', bg: 'bg-sky-950/50', border: 'border-sky-700/50', icon: Eye, desc: '毎晩1人を占い、「人狼」か「人間」かを知ることができます。', action: 'divine' },
  knight: { id: 'knight', name: '狩人', team: 'human', color: 'text-amber-300', bg: 'bg-amber-950/50', border: 'border-amber-700/50', icon: Shield, desc: '毎晩自分以外の1人を人狼の襲撃から護衛できます。', action: 'guard' },
  medium: { id: 'medium', name: '霊媒師', team: 'human', color: 'text-purple-300', bg: 'bg-purple-950/50', border: 'border-purple-700/50', icon: BookOpen, desc: '昼の投票で処刑された人が「人狼」だったか「人間」だったか分かります。', action: null },
  madman: { id: 'madman', name: '裏切り者', team: 'wolf_side', color: 'text-orange-300', bg: 'bg-orange-950/50', border: 'border-orange-700/50', icon: UserCheck, desc: '人狼陣営の味方をする人間です。占い・霊媒では「人間」と出ます。', action: null },
};

const SKILLS = {
  beppan: { name: '別班', stars: 5, nonWolfOnly: true, uses: 2, timing: 'night', targetMode: 'single', desc: '【陣営変化・2回/夜】別班陣営（単独勝利）になる。護衛貫通暗殺を持つが市民陣営を撃つと自決。人狼全滅時に生存で勝利横取り。（人間側限定）' },
  assassin: { name: '暗殺者', stars: 3, humanOnly: true, uses: 1, timing: 'night', targetMode: 'single', desc: '【1回/夜】指定した1人を護衛を貫通して確実に暗殺する。（市民陣営限定）' },
  dictator: { name: '独裁者', stars: 3, humanOnly: true, uses: 1, timing: 'day', targetMode: 'single', desc: '【1回/昼】議論を強制終了し、投票なしで1人を即座に処刑する。（市民陣営限定）' },
  lawyer: { name: '弁護士', stars: 2, nonWolfOnly: true, uses: 1, timing: 'post_exec', targetMode: 'none', desc: '【1回/処刑後】処刑決定直後に「異議あり！」でその日の処刑を無効にする。（人間限定・裏切り者可）' },
  doctor: { name: '医者', stars: 2, uses: 1, timing: 'night', targetMode: 'single', desc: '【1回/夜】勘で1人を指定し、その晩に襲撃か暗殺で死亡していれば翌朝蘇生させる。' },
  mimic: { name: 'モノマネ師', stars: 2, uses: 1, timing: 'post_exec', targetMode: 'none', desc: '【1回/処刑後】昼に処刑された人のスキルカードをコピーして自分のものにする。' },
  hypnotist: { name: '催眠術師', stars: 2, uses: 1, timing: 'night', targetMode: 'double', desc: '【1回/夜】2人を指定し、その2人のスキルカードを強制的に入れ替える。' },
  tough_guy: { name: 'タフガイ', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', desc: '【常時】人狼に襲撃されてもすぐには死なず、翌日の投票後に死亡する。（市民陣営限定）' },
  mayor: { name: '社長', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', desc: '【常時】昼の投票時、自分の投票が「2票分」としてカウントされ、同票時は自分の投票先が優先される。（市民陣営限定）' },
  thief: { name: '泥棒', stars: 2, uses: 1, timing: 'night', targetMode: 'single', desc: '【1回/夜】1人を指定し、その人のスキルカードを奪って自分のものにする。' },
  invisible: { name: '透明人間', stars: 2, uses: 1, timing: 'night', targetMode: 'self', desc: '【1回/夜】気配を消し、その晩の襲撃・占い・暗殺・封印などあらゆる対象から外れる。' },
  bomber: { name: '爆弾魔', stars: 2, uses: 1, timing: 'death_revenge', targetMode: 'single', desc: '【死亡時】処刑または襲撃で死亡した際、指定した1人を道連れにする。' },
  jailer: { name: '看守', stars: 2, uses: 2, timing: 'night', targetMode: 'single', desc: '【2回/夜】1人を指定し、その晩の役職能力およびスキル発動を完全に封じる。' },
  avenger: { name: '復讐者', stars: 2, uses: 0, timing: 'passive', targetMode: 'none', desc: '【常時】開始時にランダムで「宿敵」が決定。自分が死亡する前に宿敵が死亡していなければ、陣営が勝っても敗北（負け）になる。' },
  detective: { name: '探偵', stars: 1, uses: 99, timing: 'night', targetMode: 'single', desc: '【毎晩】1人を指定し、その晩に何らかの行動を起こしたか（YES/NO）を知る。' },
  reporter: { name: '記者', stars: 1, uses: 1, timing: 'night', targetMode: 'single', desc: '【1回/夜】1人を指定し、その晩「誰に能力を使ったか」をGMから教えてもらえる。' },
  cursed_doll: { name: '呪いの人形', stars: 1, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', desc: '【常時】人狼に襲撃死すると、翌日昼の投票で襲撃した人狼1人の投票が無効になる。（市民陣営限定）' },
  salaryman: { name: 'サラリーマン', stars: 1, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', desc: '【常時】開始時に「社長」が誰か分かる（社長からは誰がサラリーマンか分からない）。（市民陣営限定）' },
};

const ALL_SKILL_KEYS = Object.keys(SKILLS);
const MARKS = ['', '⚪︎白', '⚫︎黒', '▲怪', '占', '霊', '狩', '別'];
const BOT_NAMES = ['アキラ', 'ユイ', 'レン', 'ミオ', 'カイト', 'サクラ', 'ハルト', 'ナナ', 'ソウタ', 'リコ', 'コウタ', 'ユウ', 'メイ', 'ダイキ', 'アオイ', 'ヒナタ', 'ツバサ', 'カナデ'];
const renderStars = (n) => '★'.repeat(n);
const genCode = () => Math.floor(1000 + Math.random() * 9000).toString();
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const makeTimer = (sec, running = false) => ({
  timerRunning: running,
  timerSec: sec,
  timerEndAt: running ? Date.now() + sec * 1000 : null,
  timerUpdatedAt: Date.now(),
});

const canUseSkill = (player) => {
  const sk = player?.skill && SKILLS[player.skill];
  if (!sk) return false;
  if (sk.humanOnly && ROLES[player.role]?.team !== 'human') return false;
  if (sk.nonWolfOnly && player.role === 'werewolf') return false;
  return true;
};

const isPlayerWin = (p, winner) => {
  if (p.skill === 'avenger' && !p.nemesisDeadBeforeMe) return false;
  if (p.skill === 'beppan') return winner === 'beppan';
  return ROLES[p.role]?.team === 'human' ? winner === 'human' : winner === 'wolf';
};

const buildBotNight = (aliveList, roomData, skillChance) => {
  const roleActs = { ...(roomData.nightActions || {}) };
  const skillActs = { ...(roomData.nightSkillActions || {}) };
  const ready = { ...(roomData.nightReady || {}) };

  aliveList.filter((p) => p.isBot).forEach((bot) => {
    const r = ROLES[bot.role];
    let others = aliveList.filter((t) => t.uid !== bot.uid);
    if (r?.action === 'guard' && !roomData.allowConsecutiveGuard && bot.lastGuardedUid) {
      others = others.filter((t) => t.uid !== bot.lastGuardedUid);
    }
    if (r?.action && !roleActs[bot.uid] && others.length > 0) {
      const cands = r.action === 'attack' ? others.filter((t) => t.role !== 'werewolf') : others;
      roleActs[bot.uid] = { uid: bot.uid, role: bot.role, action: r.action, target: pickRandom(cands.length ? cands : others).uid };
    }
    const sk = SKILLS[bot.skill];
    const skillOthers = aliveList.filter((t) => t.uid !== bot.uid);
    if (sk && canUseSkill(bot) && sk.timing === 'night' && bot.skillUses > 0 && !skillActs[bot.uid] && Math.random() < skillChance) {
      if (sk.targetMode === 'self') {
        skillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: bot.uid, target2: null };
      } else if (sk.targetMode === 'single' && skillOthers.length > 0) {
        skillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: pickRandom(skillOthers).uid, target2: null };
      } else if (sk.targetMode === 'double' && aliveList.length >= 2) {
        const s = shuffle(aliveList);
        skillActs[bot.uid] = { uid: bot.uid, skill: bot.skill, target: s[0].uid, target2: s[1].uid };
      }
    }
    ready[bot.uid] = true;
  });

  return { roleActs, skillActs, ready };
};

const remapPlayerUid = (d, oldUid, newUid, existing) => {
  const nextPlayers = { ...(d.players || {}) };
  delete nextPlayers[oldUid];
  nextPlayers[newUid] = { ...existing, uid: newUid, lastSeen: Date.now() };
  Object.values(nextPlayers).forEach((p) => {
    const patch = {};
    if (p.nemesisUid === oldUid) patch.nemesisUid = newUid;
    if (p.bossUid === oldUid) patch.bossUid = newUid;
    if (p.lastGuardedUid === oldUid) patch.lastGuardedUid = newUid;
    if (Object.keys(patch).length) nextPlayers[p.uid] = { ...p, ...patch };
  });

  const swap = (id) => (id === oldUid ? newUid : id);
  const remapMap = (obj, fn) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [swap(k), fn(v)]));

  const nextDivine = { ...(d.divineResults || {}) };
  if (nextDivine[oldUid]) { nextDivine[newUid] = nextDivine[oldUid]; delete nextDivine[oldUid]; }
  const nextLogs = { ...(d.privateLogs || {}) };
  if (nextLogs[oldUid]) { nextLogs[newUid] = nextLogs[oldUid]; delete nextLogs[oldUid]; }

  const updates = {
    players: nextPlayers,
    votes: remapMap(d.votes, swap),
    nightActions: remapMap(d.nightActions, (v) => ({ ...v, uid: swap(v.uid), target: swap(v.target) })),
    nightSkillActions: remapMap(d.nightSkillActions, (v) => ({ ...v, uid: swap(v.uid), target: swap(v.target), target2: v.target2 ? swap(v.target2) : null })),
    nightReady: remapMap(d.nightReady, (v) => v),
    divineResults: nextDivine,
    privateLogs: nextLogs,
  };
  if (d.hostId === oldUid) updates.hostId = newUid;
  if (d.pendingExecUid === oldUid) updates.pendingExecUid = newUid;
  if (d.pendingBombUid === oldUid) updates.pendingBombUid = newUid;
  if (d.cursedWolfUid === oldUid) updates.cursedWolfUid = newUid;
  return updates;
};

const SkillCardImage = ({ skillKey, className = '' }) => {
  const src = getSkillImage(skillKey);
  const name = SKILLS[skillKey]?.name || '';
  if (!src) return null;
  return (
    <img
      src={src}
      alt={name}
      onError={(e) => { e.currentTarget.style.display = 'none'; }}
      className={className}
    />
  );
};

const WolfBackdrop = ({ children, mode = 'night' }) => {
  const bgMap = {
    top: 'from-[#1a0508] via-[#0b070c] to-[#050406]',
    day: 'from-[#1f1812] via-[#121010] to-[#090808]',
    vote: 'from-[#28070a] via-[#140608] to-[#090405]',
    night: 'from-[#0d0c1d] via-[#09060e] to-[#050307]',
    result: 'from-[#1f1508] via-[#100a08] to-[#070505]',
  };
  return (
    <div className={`min-h-screen bg-gradient-to-b ${bgMap[mode] || bgMap.night} text-stone-100 relative overflow-x-hidden`}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full bg-amber-200/[0.04] blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[400px] h-[400px] rounded-full bg-red-900/15 blur-3xl" />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
};

// ▼ 忍者AdMax（PC/SP広告切替タグ・auto.js 版）
const NINJA_AD_AUTO_SRC = 'https://adm.shinobi.jp/st/auto.js';
const NINJA_AD_ID = 'c4c56473820d8f2cc42c2e405c75d249';

const NinjaAd = () => {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.innerHTML = '';
    const s = document.createElement('script');
    s.src = NINJA_AD_AUTO_SRC;
    s.async = true;
    s.setAttribute('data-admax-id', NINJA_AD_ID);
    el.appendChild(s);

    return () => {
      el.innerHTML = '';
    };
  }, []);

  return (
    <div className="w-full pt-4">
      <div className="text-[10px] tracking-widest text-stone-500 text-center mb-1">
        スポンサーリンク
      </div>
      <div
        ref={containerRef}
        className="w-full flex flex-col items-center overflow-hidden rounded-xl min-h-[60px]"
      />
    </div>
  );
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
  const [showSkillSelect, setShowSkillSelect] = useState(false);
  const [controlUid, setControlUid] = useState('');
  const [confirmState, setConfirmState] = useState(null);

  const timerTickRef = useRef(null);
  const playersRef = useRef({});
  const seenMapRef = useRef({});
  playersRef.current = room?.players || {};

  const askConfirm = (message, onConfirm) => setConfirmState({ message, onConfirm });
  const patchRoom = (data) => updateDoc(doc(db, 'rooms', roomId), data).catch(() => setErr('通信エラーが発生しました'));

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

  const isHost = room?.hostId === user?.uid;

  useEffect(() => {
    if (!roomId || !user?.uid || !room || room.phase !== 'lobby') return;
    const hostId = room.hostId;

    const ping = () => {
      if (playersRef.current[user.uid]) {
        updateDoc(doc(db, 'rooms', roomId), { [`players.${user.uid}.lastSeen`]: Date.now() }).catch(() => {});
      }
    };
    ping();
    const pingTimer = setInterval(ping, 10000);

    const onUnload = () => {
      if (hostId !== user.uid) {
        updateDoc(doc(db, 'rooms', roomId), { [`players.${user.uid}`]: deleteField() }).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', onUnload);

    let cleanupTimer = null;
    if (isHost) {
      cleanupTimer = setInterval(() => {
        const now = Date.now();
        const updates = {};
        Object.keys(seenMapRef.current).forEach((uid) => {
          if (!playersRef.current[uid]) delete seenMapRef.current[uid];
        });
        Object.values(playersRef.current).forEach((p) => {
          if (p.isBot || p.uid === hostId) return;
          const prev = seenMapRef.current[p.uid];
          if (!prev || prev.val !== p.lastSeen) {
            seenMapRef.current[p.uid] = { val: p.lastSeen, at: now };
          } else if (now - prev.at > 45000) {
            updates[`players.${p.uid}`] = deleteField();
            delete seenMapRef.current[p.uid];
          }
        });
        if (Object.keys(updates).length) {
          updateDoc(doc(db, 'rooms', roomId), updates).catch(() => {});
        }
      }, 10000);
    }

    return () => {
      clearInterval(pingTimer);
      if (cleanupTimer) clearInterval(cleanupTimer);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [roomId, user?.uid, room?.phase, room?.hostId, isHost]);

  useEffect(() => {
    if (!room) { timerTickRef.current = null; return; }
    if (room.phase !== 'day' && room.phase !== 'night') return;

    const fallback = typeof room.timerSec === 'number' ? room.timerSec : (room.phase === 'night' ? 30 : 180);
    const updatedAt = room.timerUpdatedAt ?? 0;
    const isLiveUpdate = timerTickRef.current !== null && timerTickRef.current !== updatedAt;
    timerTickRef.current = updatedAt;

    let nextSec = fallback;
    if (!isLiveUpdate && room.timerRunning && room.timerEndAt) {
      const est = Math.round((room.timerEndAt - Date.now()) / 1000);
      nextSec = est >= 0 && est <= fallback ? est : fallback;
    }
    setSec(nextSec);

    if (!room.timerRunning) return;
    const id = setInterval(() => setSec((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [room?.phase, room?.day, room?.timerRunning, room?.timerSec, room?.timerUpdatedAt]);

  useEffect(() => {
    setTarget(''); setSkillTarget(''); setSkillTarget2('');
  }, [room?.phase, room?.day, controlUid]);

  const activeUid = (isHost && controlUid && room?.players?.[controlUid]) ? controlUid : user?.uid;
  const me = room?.players?.[activeUid] || null;
  const players = useMemo(() => Object.values(room?.players || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)), [room]);
  const alive = useMemo(() => players.filter((p) => p.alive), [players]);
  const dead = useMemo(() => players.filter((p) => !p.alive), [players]);

  const toggleDayTimer = () => {
    if (!isHost || (!room.timerRunning && sec <= 0)) return;
    patchRoom(makeTimer(sec, !room.timerRunning));
  };
  const addDayTimerSec = (delta) => {
    if (!isHost) return;
    patchRoom(makeTimer(Math.max(0, sec + delta), Boolean(room.timerRunning)));
  };
  const resetDayTimer = () => {
    if (!isHost) return;
    patchRoom(makeTimer(180, false));
  };

  const makePlayer = (uid, pName, isBot = false, joinedAt = Date.now()) => ({
    uid, name: pName, isBot, alive: true, role: null, skill: null, skillUses: 0,
    nemesisUid: null, nemesisDeadBeforeMe: false, bossUid: null, toughPending: false, lastGuardedUid: null,
    ready: isBot, joinedAt, lastSeen: Date.now(),
  });

  const createRoom = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setErr('ニックネームを入力してください');
    if (!user) return;
    setLoading(true); setErr('');
    localStorage.setItem('jinroh_name', trimmed);
    try {
      const code = genCode();
      await setDoc(doc(db, 'rooms', code), {
        hostId: user.uid, phase: 'lobby', day: 1, ...makeTimer(180, false),
        roleConfig: { werewolf: 1, seer: 1, knight: 1, medium: 0, madman: 0 },
        allowConsecutiveGuard: false, showVoteCounts: true, firstDaySeerMode: 'white',
        skillsEnabled: true, enabledSkills: ALL_SKILL_KEYS,
        players: { [user.uid]: makePlayer(user.uid, trimmed) },
        votes: {}, pendingVoteSummary: null, pendingMayorTieBreak: '', pendingVoteLogs: [],
        nightActions: {}, nightSkillActions: {}, nightReady: {},
        divineResults: {}, mediumResults: [], privateLogs: {}, publicAnnouncements: [], gameLogs: [],
        pendingExecUid: null, pendingBombUid: null, pendingBombNext: null,
        mimicUsedThisTurn: false, cursedWolfUid: null, winner: null,
      });
      setRoomId(code); sessionStorage.setItem('jinroh_room', code);
    } catch { setErr('部屋の作成に失敗しました'); }
    setLoading(false);
  };

  const joinRoom = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setErr('ニックネームを入力してください');
    if (codeIn.length !== 4) return setErr('4桁の部屋番号を入力してください');
    if (!user) return;
    setLoading(true); setErr('');
    localStorage.setItem('jinroh_name', trimmed);
    try {
      const ref = doc(db, 'rooms', codeIn);
      const snap = await getDoc(ref);
      if (!snap.exists()) { setErr('その部屋番号は存在しません'); setLoading(false); return; }
      const d = snap.data();

      if (d.players?.[user.uid]) {
        setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
        setLoading(false); return;
      }

      const existing = Object.values(d.players || {}).find((p) => !p.isBot && p.name === trimmed);
      if (existing) {
        await updateDoc(ref, remapPlayerUid(d, existing.uid, user.uid, existing));
        setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
        setLoading(false); return;
      }

      if (d.phase !== 'lobby') {
        setErr('すでにゲームが進行中です（途中復帰は同じ名前で入力してください）');
        setLoading(false); return;
      }

      await updateDoc(ref, { [`players.${user.uid}`]: makePlayer(user.uid, trimmed) });
      setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
    } catch { setErr('参加に失敗しました'); }
    setLoading(false);
  };

  const leaveLobby = async () => {
    if (room?.phase === 'lobby' && user && room.hostId !== user.uid) {
      await updateDoc(doc(db, 'rooms', roomId), { [`players.${user.uid}`]: deleteField() }).catch(() => {});
    }
    setRoomId(''); sessionStorage.removeItem('jinroh_room');
  };

  const addBots = (count) => {
    if (!isHost || players.length >= 25) return;
    const addCount = Math.min(count, 25 - players.length);
    const used = new Set(players.map((p) => p.name));
    const updates = {};
    for (let i = 0; i < addCount; i++) {
      const botUid = `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${i}`;
      const base = BOT_NAMES.find((n) => !used.has(`🤖${n}`)) || `Bot${players.length + i + 1}`;
      const botName = `🤖${base}`;
      used.add(botName);
      updates[`players.${botUid}`] = makePlayer(botUid, botName, true, Date.now() + i);
    }
    patchRoom(updates);
  };

  const removeAllBots = () => {
    if (!isHost) return;
    const kept = {};
    players.filter((p) => !p.isBot).forEach((p) => { kept[p.uid] = p; });
    setControlUid('');
    patchRoom({ players: kept });
  };

  const removePlayer = (targetUid) => {
    if (!isHost || targetUid === user?.uid) return;
    if (controlUid === targetUid) setControlUid('');
    patchRoom({ [`players.${targetUid}`]: deleteField() });
  };

  const updateRole = (k, delta) => {
    if (!isHost) return;
    patchRoom({ [`roleConfig.${k}`]: Math.max(k === 'werewolf' ? 1 : 0, (room.roleConfig?.[k] || 0) + delta) });
  };

  const toggleSkillPool = (sk) => {
    if (!isHost) return;
    const cur = room.enabledSkills || ALL_SKILL_KEYS;
    patchRoom({ enabledSkills: cur.includes(sk) ? cur.filter((x) => x !== sk) : [...cur, sk] });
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
      const n = players.length;
      const deck = [];
      ['beppan', 'assassin', 'dictator'].forEach((k) => { if (pool.includes(k) && Math.random() < 0.25) deck.push(k); });
      ['reporter', 'detective'].forEach((k) => { if (pool.includes(k) && Math.random() < 0.55) deck.push(k); });
      ['salaryman', 'cursed_doll'].forEach((k) => {
        if (!pool.includes(k)) return;
        for (let i = 0; i < (n >= 13 ? 2 : 1); i++) if (Math.random() < 0.55) deck.push(k);
      });

      const finalDeck = shuffle(deck).slice(0, n);
      shuffle(pool.filter((k) => SKILLS[k]?.stars === 2 && !finalDeck.includes(k))).forEach((k) => { if (finalDeck.length < n) finalDeck.push(k); });
      shuffle(pool.filter((k) => !finalDeck.includes(k))).forEach((k) => { if (finalDeck.length < n) finalDeck.push(k); });

      const playerOrder = shuffle(players.map((_, i) => i));
      const sortedDeck = shuffle(finalDeck).sort((a, b) => (SKILLS[b].humanOnly ? 2 : SKILLS[b].nonWolfOnly ? 1 : 0) - (SKILLS[a].humanOnly ? 2 : SKILLS[a].nonWolfOnly ? 1 : 0));

      sortedDeck.forEach((skKey) => {
        const sk = SKILLS[skKey];
        const idx = playerOrder.find((pIdx) => {
          if (assignedSkills[pIdx] !== null) return false;
          const rKey = shuffledRoles[pIdx];
          return !(sk.humanOnly && ROLES[rKey].team !== 'human') && !(sk.nonWolfOnly && rKey === 'werewolf');
        });
        if (idx !== undefined) assignedSkills[idx] = skKey;
      });

      playerOrder.forEach((pIdx) => {
        if (assignedSkills[pIdx] !== null) return;
        const rKey = shuffledRoles[pIdx];
        const valid = pool.filter((k) => {
          const sk = SKILLS[k];
          return !(sk.humanOnly && ROLES[rKey].team !== 'human') && !(sk.nonWolfOnly && rKey === 'werewolf');
        });
        if (valid.length) assignedSkills[pIdx] = pickRandom(valid);
      });
    }

    const nextPlayers = {};
    players.forEach((p, idx) => {
      const sk = assignedSkills[idx];
      nextPlayers[p.uid] = { ...p, alive: true, role: shuffledRoles[idx], skill: sk, skillUses: sk ? SKILLS[sk].uses : 0, nemesisUid: null, nemesisDeadBeforeMe: false, bossUid: null, toughPending: false, lastGuardedUid: null, ready: p.isBot };
    });

    const initLogs = [];
    const boss = Object.values(nextPlayers).find((p) => p.skill === 'mayor');
    Object.values(nextPlayers).forEach((p) => {
      if (p.skill === 'avenger') {
        const others = Object.values(nextPlayers).filter((o) => o.uid !== p.uid);
        if (others.length) {
          const nem = pickRandom(others);
          nextPlayers[p.uid].nemesisUid = nem.uid;
          initLogs.push(`🎯 復讐者 ${p.name} の宿敵は ${nem.name} に決定`);
        }
      }
      if (p.skill === 'salaryman') {
        if (boss) { nextPlayers[p.uid].bossUid = boss.uid; initLogs.push(`💼 サラリーマン ${p.name} に社長（${boss.name}）の正体が伝達された`); }
        else initLogs.push(`💼 サラリーマン ${p.name} が配置された（社長は不在）`);
      }
    });

    const initDivine = {};
    if (room.firstDaySeerMode !== 'free') {
      Object.values(nextPlayers).filter((p) => p.role === 'seer').forEach((s) => {
        const whites = Object.values(nextPlayers).filter((o) => o.uid !== s.uid && o.role !== 'werewolf');
        if (whites.length) {
          const picked = pickRandom(whites);
          initDivine[s.uid] = { 0: { targetName: `${picked.name}（初日確定白）`, isWolf: false } };
          initLogs.push(`🔮 占い師 ${s.name} に初日確定白（${picked.name}）が通知された`);
        }
      });
    }

    await patchRoom({
      phase: 'role_check', day: 1, ...makeTimer(180, false),
      players: nextPlayers, votes: {}, pendingVoteSummary: null, pendingMayorTieBreak: '', pendingVoteLogs: [],
      nightActions: {}, nightSkillActions: {}, nightReady: {},
      divineResults: initDivine, mediumResults: [], privateLogs: {}, publicAnnouncements: [],
      gameLogs: initLogs.length ? [{ title: 'ゲーム開始時', entries: initLogs }] : [],
      pendingExecUid: null, pendingBombUid: null, pendingBombNext: null, mimicUsedThisTurn: false, cursedWolfUid: null, winner: null,
    });
    setRevealed(false); setErr('');
  };

  const autoFillBots = async () => {
    if (!isHost) return;
    if (room.phase === 'vote') {
      const nextVotes = { ...(room.votes || {}) };
      alive.filter((p) => p.isBot && !nextVotes[p.uid]).forEach((bot) => {
        const cands = alive.filter((t) => t.uid !== bot.uid);
        if (cands.length) nextVotes[bot.uid] = pickRandom(cands).uid;
      });
      await patchRoom({ votes: nextVotes });
    } else if (room.phase === 'night') {
      const { roleActs, skillActs, ready } = buildBotNight(alive, room, 0.7);
      await patchRoom({ nightActions: roleActs, nightSkillActions: skillActs, nightReady: ready });
    } else if (room.phase === 'bomb_revenge' && room.players[room.pendingBombUid]?.isBot) {
      const cands = alive.filter((p) => p.uid !== room.pendingBombUid);
      if (cands.length) await executeBombRevenge(pickRandom(cands).uid);
    }
  };

  const killPlayerInObj = (pObj, victimUid) => {
    if (!pObj[victimUid]?.alive) return;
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
    if (wolves === 0) return al.some((p) => p.skill === 'beppan') ? 'beppan' : 'human';
    if (wolves >= al.length - wolves) return 'wolf';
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
      return patchRoom({ players: nextPlayers, mediumResults: med, gameLogs: nextLogs, publicAnnouncements: [note], pendingBombUid: skillTarget, pendingBombNext: 'night', ...makeTimer(180, false), phase: 'bomb_revenge' });
    }
    const win = checkWin(nextPlayers);
    await patchRoom(win
      ? { players: nextPlayers, mediumResults: med, gameLogs: nextLogs, publicAnnouncements: [note], winner: win, ...makeTimer(180, false), phase: 'result' }
      : { players: nextPlayers, mediumResults: med, gameLogs: nextLogs, publicAnnouncements: [note], nightActions: {}, nightSkillActions: {}, nightReady: {}, cursedWolfUid: null, ...makeTimer(30, true), phase: 'night' }
    );
  };

  const resolveVotes = async () => {
    const mergedVotes = { ...(room.votes || {}) };
    alive.filter((p) => p.isBot && !mergedVotes[p.uid]).forEach((bot) => {
      const cands = alive.filter((t) => t.uid !== bot.uid);
      if (cands.length) mergedVotes[bot.uid] = pickRandom(cands).uid;
    });

    const counts = {};
    Object.entries(mergedVotes).forEach(([voterUid, targetUid]) => {
      if (room.cursedWolfUid === voterUid) return;
      const vp = room.players[voterUid];
      counts[targetUid] = (counts[targetUid] || 0) + (vp?.skill === 'mayor' && canUseSkill(vp) ? 2 : 1);
    });

    const voteSummary = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([uid, count]) => ({ uid, name: room.players[uid]?.name || '不明', count }));
    let max = 0, cands = [];
    Object.entries(counts).forEach(([u, c]) => {
      if (c > max) { max = c; cands = [u]; }
      else if (c === max) cands.push(u);
    });

    let execUid = null, mayorMsg = '';
    if (cands.length > 1) {
      const mayor = alive.find((p) => p.skill === 'mayor' && canUseSkill(p));
      const mayorPick = mayor ? mergedVotes[mayor.uid] : null;
      if (mayorPick && cands.includes(mayorPick)) {
        execUid = mayorPick;
        mayorMsg = `👑 同票のため、社長の投票先（${room.players[execUid]?.name}）が優先的に処刑対象となりました！`;
      } else execUid = pickRandom(cands);
    } else execUid = cands[0] || alive[0]?.uid;

    const voteLogs = [];
    if (room.showVoteCounts !== false && voteSummary.length) voteLogs.push(`📊 投票結果：${voteSummary.map((v) => `${v.name} ${v.count}票`).join(' / ')}`);
    if (mayorMsg) voteLogs.push(mayorMsg);

    const hasPostExec = alive.some((p) => (p.skill === 'lawyer' || p.skill === 'mimic') && canUseSkill(p) && p.skillUses > 0 && p.uid !== execUid);
    if (hasPostExec && execUid) {
      await patchRoom({ votes: mergedVotes, pendingVoteSummary: voteSummary, pendingMayorTieBreak: mayorMsg, pendingVoteLogs: voteLogs, pendingExecUid: execUid, mimicUsedThisTurn: false, phase: 'post_exec' });
    } else {
      await finalizeExecution(execUid, false, null, voteLogs, voteSummary, mayorMsg);
    }
  };

  const finalizeExecution = async (execUid, savedByLawyer, customPlayers = null, overrideVoteLogs = null, overrideVoteSummary = null, overrideMayorMsg = null) => {
    const nextPlayers = customPlayers ? { ...customPlayers } : { ...room.players };
    const nextPrivateLogs = { ...(room.privateLogs || {}) };
    const notes = [];
    const med = [...(room.mediumResults || [])];
    const logEntries = [...(overrideVoteLogs || room.pendingVoteLogs || [])];
    const voteSummary = overrideVoteSummary ?? room.pendingVoteSummary;
    const mayorMsg = overrideMayorMsg ?? room.pendingMayorTieBreak;

    if (room.showVoteCounts !== false && Array.isArray(voteSummary) && voteSummary.length) notes.push(`📊 投票結果：${voteSummary.map((v) => `${v.name} ${v.count}票`).join(' / ')}`);
    if (mayorMsg) notes.push(mayorMsg);

    if (savedByLawyer) {
      const msg = `⚖️ 弁護士の「異議あり！」により、${nextPlayers[execUid]?.name} の処刑は無効となりました！`;
      notes.push(msg); logEntries.push(msg);
    } else if (execUid && nextPlayers[execUid]) {
      killPlayerInObj(nextPlayers, execUid);
      const ep = nextPlayers[execUid];
      med.push({ day: room.day, name: ep.name, isWolf: ep.role === 'werewolf' });
      const msg = `🔨 昼の投票で ${ep.name} が処刑されました。`;
      notes.push(msg); logEntries.push(msg);
    }

    Object.values(nextPlayers).forEach((p) => {
      if (p.alive && p.toughPending) {
        killPlayerInObj(nextPlayers, p.uid);
        if (!nextPrivateLogs[p.uid]) nextPrivateLogs[p.uid] = {};
        nextPrivateLogs[p.uid][`${room.day}_tough_die`] = '💪 昨晩の襲撃のダメージにより、投票終了後に力尽きて死亡しました。';
      }
    });

    const nextLogs = logEntries.length ? [...(room.gameLogs || []), { title: `${room.day}日目・昼の結果`, entries: logEntries }] : [...(room.gameLogs || [])];
    const common = { players: nextPlayers, privateLogs: nextPrivateLogs, mediumResults: med, gameLogs: nextLogs, publicAnnouncements: notes, pendingVoteLogs: [], pendingVoteSummary: null, pendingMayorTieBreak: '', cursedWolfUid: null };

    if (!savedByLawyer && execUid && nextPlayers[execUid]?.skill === 'bomber') {
      return patchRoom({ ...common, pendingBombUid: execUid, pendingBombNext: 'night', phase: 'bomb_revenge' });
    }
    const win = checkWin(nextPlayers);
    await patchRoom(win
      ? { ...common, winner: win, ...makeTimer(180, false), phase: 'result' }
      : { ...common, nightActions: {}, nightSkillActions: {}, nightReady: {}, ...makeTimer(30, true), phase: 'night' }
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
      const copied = execPlayer?.skill || null;
      nextPlayers[activeUid] = { ...nextPlayers[activeUid], skill: copied, skillUses: copied ? SKILLS[copied].uses : 0 };
      const usable = copied ? canUseSkill({ role: me.role, skill: copied }) : false;
      const msg = copied
        ? `✨ モノマネ師の能力で処刑された ${execPlayer.name} のスキル「${SKILLS[copied].name}」をコピーしました！${!usable ? '（※現在の陣営では発動できません）' : ''}`
        : '✨ モノマネ師を発動しましたが、相手はスキルを持っていませんでした。';
      await patchRoom({
        players: nextPlayers, mimicUsedThisTurn: true,
        pendingVoteLogs: [...(room.pendingVoteLogs || []), `✨ ${me.name}（モノマネ師）が ${execPlayer.name} のスキル（${copied ? SKILLS[copied].name : 'なし'}）をコピー`],
        [`privateLogs.${activeUid}.${room.day}_mimic`]: msg,
      });
    }
  };

  const executeBombRevenge = async (victimUid) => {
    if (!victimUid) return;
    const nextPlayers = { ...room.players };
    const bomberName = nextPlayers[room.pendingBombUid]?.name || '爆弾魔';
    killPlayerInObj(nextPlayers, victimUid);
    const bMsg = `💣 爆弾魔（${bomberName}）の道連れで ${nextPlayers[victimUid]?.name || '不明'} が死亡しました！`;
    const notes = [...(room.publicAnnouncements || []), bMsg];
    const nextLogs = [...(room.gameLogs || []), { title: `${room.day}日目・爆弾魔道連れ`, entries: [bMsg] }];
    const win = checkWin(nextPlayers);
    const common = { players: nextPlayers, publicAnnouncements: notes, gameLogs: nextLogs, pendingBombUid: null };

    if (win) return patchRoom({ ...common, ...makeTimer(180, false), winner: win, phase: 'result' });
    if (room.pendingBombNext === 'day') {
      return patchRoom({ ...common, day: (room.day || 1) + 1, ...makeTimer(180, false), votes: {}, nightActions: {}, nightSkillActions: {}, nightReady: {}, phase: 'day' });
    }
    return patchRoom({ ...common, nightActions: {}, nightSkillActions: {}, nightReady: {}, ...makeTimer(30, true), phase: 'night' });
  };

  const submitNightRole = () => {
    const r = ROLES[me.role];
    if (!target || !r?.action || (r.action === 'guard' && !room.allowConsecutiveGuard && me.lastGuardedUid === target)) return;
    patchRoom({ [`nightActions.${activeUid}`]: { uid: activeUid, role: me.role, action: r.action, target } });
  };

  const submitNightSkill = () => {
    const sk = SKILLS[me?.skill];
    if (!sk || !canUseSkill(me) || sk.timing !== 'night' || me.skillUses <= 0) return;
    if (sk.targetMode === 'single' && !skillTarget) return;
    if (sk.targetMode === 'double' && (!skillTarget || !skillTarget2 || skillTarget === skillTarget2)) return;
    patchRoom({
      [`nightSkillActions.${activeUid}`]: {
        uid: activeUid, skill: me.skill,
        target: sk.targetMode === 'self' ? activeUid : skillTarget,
        target2: sk.targetMode === 'double' ? skillTarget2 : null,
      },
    });
  };

  const resolveNight = async () => {
    const nextPlayers = { ...room.players };
    const { roleActs, skillActs } = buildBotNight(alive, room, 0.6);
    const nextPrivateLogs = { ...(room.privateLogs || {}) };
    const nextDivine = { ...(room.divineResults || {}) };
    const nightLogs = [];
    let nextCursedWolf = null;

    const addPrivate = (uid, text) => {
      if (!nextPrivateLogs[uid]) nextPrivateLogs[uid] = {};
      nextPrivateLogs[uid][`${room.day}_${Object.keys(nextPrivateLogs[uid]).length}`] = text;
    };

    const invisibleUids = new Set();
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'invisible' && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid])) {
        invisibleUids.add(sa.uid);
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        addPrivate(sa.uid, `👻 ${room.day}日目夜：透明人間を発動し、あらゆる対象から外れました。`);
        nightLogs.push(`👻 ${nextPlayers[sa.uid]?.name} が【透明人間】を発動`);
      }
    });

    const jailedUids = new Set();
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'jailer' && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid]) && !invisibleUids.has(sa.uid)) {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        if (sa.target && !invisibleUids.has(sa.target)) {
          jailedUids.add(sa.target);
          addPrivate(sa.target, `🔒 ${room.day}日目夜：看守に拘束され、今晩の行動・スキルが封印されました。`);
          nightLogs.push(`🔒 ${nextPlayers[sa.uid]?.name}（看守）が ${nextPlayers[sa.target]?.name} を拘束・封印`);
        }
      }
    });

    const actorTargets = {};
    Object.values(roleActs).forEach((ra) => { if (!jailedUids.has(ra.uid) && nextPlayers[ra.uid]?.alive) actorTargets[ra.uid] = ra.target; });
    Object.values(skillActs).forEach((sa) => { if (!jailedUids.has(sa.uid) && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid])) actorTargets[sa.uid] = sa.target2 ? `${sa.target},${sa.target2}` : sa.target; });

    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !nextPlayers[sa.uid]?.alive || !canUseSkill(nextPlayers[sa.uid])) return;
      if (sa.skill === 'detective') {
        const acted = !invisibleUids.has(sa.target) && Boolean(actorTargets[sa.target]);
        addPrivate(sa.uid, `🔍 ${room.day}日目夜：${nextPlayers[sa.target]?.name} の夜の行動 → 【${acted ? 'YES（行動あり）' : 'NO（行動なし）'}】`);
        nightLogs.push(`🔍 ${nextPlayers[sa.uid]?.name}（探偵）が ${nextPlayers[sa.target]?.name} を調査 → ${acted ? 'YES' : 'NO'}`);
      }
      if (sa.skill === 'reporter') {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        const rawT = invisibleUids.has(sa.target) ? null : actorTargets[sa.target];
        const names = rawT ? rawT.split(',').map((id) => nextPlayers[id]?.name || '自分').join(' と ') : 'なし';
        addPrivate(sa.uid, `📰 ${room.day}日目夜：${nextPlayers[sa.target]?.name} の行動先 → 【${names}】`);
        nightLogs.push(`📰 ${nextPlayers[sa.uid]?.name}（記者）が ${nextPlayers[sa.target]?.name} を取材 → 対象:${names}`);
      }
    });

    Object.values(nextPlayers).forEach((p) => { if (p.role === 'knight' && p.alive && !roleActs[p.uid]) nextPlayers[p.uid] = { ...p, lastGuardedUid: null }; });

    const guardedUids = new Set();
    Object.values(roleActs).forEach((ra) => {
      if (jailedUids.has(ra.uid) || !nextPlayers[ra.uid]?.alive) {
        if (ra.action === 'guard' && nextPlayers[ra.uid]) nextPlayers[ra.uid] = { ...nextPlayers[ra.uid], lastGuardedUid: null };
        return;
      }
      if (ra.action === 'guard' && ra.target) {
        nextPlayers[ra.uid] = { ...nextPlayers[ra.uid], lastGuardedUid: ra.target };
        if (!invisibleUids.has(ra.target)) guardedUids.add(ra.target);
        nightLogs.push(`🛡️ ${nextPlayers[ra.uid]?.name}（狩人）が ${nextPlayers[ra.target]?.name} を護衛`);
      }
      if (ra.action === 'divine' && ra.target) {
        if (!nextDivine[ra.uid]) nextDivine[ra.uid] = {};
        if (invisibleUids.has(ra.target)) {
          nextDivine[ra.uid][room.day] = { targetName: `${nextPlayers[ra.target]?.name}（気配消失）`, isWolf: false };
          nightLogs.push(`🔮 ${nextPlayers[ra.uid]?.name}（占い師）が ${nextPlayers[ra.target]?.name} を占う → 透明人間で無効`);
        } else {
          const tp = nextPlayers[ra.target];
          const isW = tp?.role === 'werewolf';
          nextDivine[ra.uid][room.day] = { targetName: tp?.name, isWolf: isW };
          nightLogs.push(`🔮 ${nextPlayers[ra.uid]?.name}（占い師）が ${tp?.name} を占う → ${isW ? '人狼' : '人間'}`);
        }
      }
    });

    const deadTonight = new Set();
    let bombVictimUid = null;
    const anyWolfJailed = Object.values(nextPlayers).some((p) => p.alive && p.role === 'werewolf' && jailedUids.has(p.uid));
    const wolfAct = Object.values(roleActs).filter((ra) => ra.action === 'attack' && !jailedUids.has(ra.uid) && nextPlayers[ra.uid]?.alive).pop();

    if (wolfAct?.target) {
      const vp = nextPlayers[wolfAct.target];
      nightLogs.push(`🐺 人狼陣営（代表:${nextPlayers[wolfAct.uid]?.name}）が ${vp?.name} を襲撃`);
      if (anyWolfJailed) {
        nightLogs.push('🔒 人狼が看守に拘束されたため、今晩の襲撃は阻止された！');
      } else if (!invisibleUids.has(wolfAct.target) && !guardedUids.has(wolfAct.target) && vp?.alive) {
        if (vp.skill === 'tough_guy' && canUseSkill(vp)) {
          nextPlayers[vp.uid] = { ...vp, toughPending: true };
          addPrivate(vp.uid, `💪 ${room.day}日目夜：人狼に襲撃されましたがタフガイの能力で耐えました！（本日の投票後に死亡します）`);
        } else {
          deadTonight.add(vp.uid);
          if (vp.skill === 'cursed_doll' && canUseSkill(vp)) {
            nextCursedWolf = wolfAct.uid;
            addPrivate(wolfAct.uid, '🎎 呪いの人形の効果により、本日の昼の投票であなたの投票は無効化されます！');
            nightLogs.push(`🎎 ${vp.name} の【呪いの人形】が発動し、${nextPlayers[wolfAct.uid]?.name} の翌日投票が無効に`);
          }
          if (vp.skill === 'bomber') bombVictimUid = vp.uid;
        }
      } else {
        nightLogs.push('✨ 襲撃は護衛または透明人間により阻止された');
      }
    }

    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !nextPlayers[sa.uid]?.alive || !canUseSkill(nextPlayers[sa.uid])) return;
      if (sa.skill === 'assassin' || sa.skill === 'beppan') {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        const tp = nextPlayers[sa.target];
        nightLogs.push(`🗡️ ${nextPlayers[sa.uid]?.name}（${sa.skill === 'beppan' ? '別班' : '暗殺者'}）が ${tp?.name} を暗殺対象に選択`);
        if (sa.target && !invisibleUids.has(sa.target) && tp?.alive) {
          deadTonight.add(tp.uid);
          if (sa.skill === 'beppan' && ROLES[tp.role]?.team === 'human') {
            deadTonight.add(sa.uid);
            addPrivate(sa.uid, `⚠️ 市民陣営（${tp.name}）を誤って暗殺したため、別班のペナルティにより自決しました。`);
            nightLogs.push(`⚠️ ${nextPlayers[sa.uid]?.name}（別班）が市民陣営を誤射し自決`);
          }
        }
      }
    });

    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'doctor' && !jailedUids.has(sa.uid) && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid])) {
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        const tp = nextPlayers[sa.target];
        if (sa.target && deadTonight.has(sa.target)) {
          deadTonight.delete(sa.target);
          if (bombVictimUid === sa.target) bombVictimUid = null;
          addPrivate(sa.uid, `💉 ${room.day}日目夜：見事 ${tp?.name} の蘇生に成功しました！`);
          nightLogs.push(`💉 ${nextPlayers[sa.uid]?.name}（医者）が ${tp?.name} の蘇生に成功！`);
        } else nightLogs.push(`💉 ${nextPlayers[sa.uid]?.name}（医者）が ${tp?.name} を治療（対象外）`);
      }
    });

    const deadNames = [];
    deadTonight.forEach((uid) => {
      if (nextPlayers[uid]?.alive) { deadNames.push(nextPlayers[uid].name); killPlayerInObj(nextPlayers, uid); }
    });

    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !nextPlayers[sa.uid]?.alive || !canUseSkill(nextPlayers[sa.uid])) return;
      if (sa.skill === 'thief' && sa.target && !invisibleUids.has(sa.target)) {
        const tp = nextPlayers[sa.target];
        if (tp?.alive && tp.skill) {
          const { skill: stolen, skillUses: stolenUses } = tp;
          nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skill: stolen, skillUses: stolenUses };
          nextPlayers[sa.target] = { ...tp, skill: null, skillUses: 0 };
          addPrivate(sa.uid, `🕵️ ${tp.name} からスキル「${SKILLS[stolen].name}」を盗みました！${!canUseSkill({ role: nextPlayers[sa.uid].role, skill: stolen }) ? '（※現在の陣営では発動不可）' : ''}`);
          addPrivate(sa.target, `⚠️ 泥棒にスキル「${SKILLS[stolen].name}」を盗まれました！`);
          nightLogs.push(`🕵️ ${nextPlayers[sa.uid]?.name}（泥棒）が ${tp.name} から【${SKILLS[stolen].name}】を強奪`);
        } else {
          nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: 0 };
          addPrivate(sa.uid, '🕵️ 泥棒を発動しましたが、相手はスキルを持っていませんでした。');
          nightLogs.push(`🕵️ ${nextPlayers[sa.uid]?.name}（泥棒）が ${tp?.name} を狙うもスキルなし`);
        }
      }
      if (sa.skill === 'hypnotist' && sa.target && sa.target2 && !invisibleUids.has(sa.target) && !invisibleUids.has(sa.target2)) {
        const p1 = nextPlayers[sa.target];
        const p2 = nextPlayers[sa.target2];
        if (p1 && p2) {
          const s1 = p1.skill, u1 = p1.uid === sa.uid ? 0 : p1.skillUses;
          const s2 = p2.skill, u2 = p2.uid === sa.uid ? 0 : p2.skillUses;
          nextPlayers[p1.uid] = { ...p1, skill: s2, skillUses: u2 };
          nextPlayers[p2.uid] = { ...p2, skill: s1, skillUses: u1 };
          if (sa.uid !== p1.uid && sa.uid !== p2.uid && nextPlayers[sa.uid]) {
            nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: 0 };
          }
          addPrivate(p1.uid, `🌀 催眠術師によりスキルが入れ替わりました！現在のスキル：${s2 ? SKILLS[s2].name : 'なし'}${s2 && !canUseSkill({ role: p1.role, skill: s2 }) ? '（※現在の陣営では発動不可）' : ''}`);
          addPrivate(p2.uid, `🌀 催眠術師によりスキルが入れ替わりました！現在のスキル：${s1 ? SKILLS[s1].name : 'なし'}${s1 && !canUseSkill({ role: p2.role, skill: s1 }) ? '（※現在の陣営では発動不可）' : ''}`);
          nightLogs.push(`🌀 ${nextPlayers[sa.uid]?.name}（催眠術師）が ${p1.name} と ${p2.name} のスキルを入替`);
        }
      }
    });

    const summary = deadNames.length ? `朝になると、${deadNames.join(' と ')} が無残な姿で発見されました…` : '昨晩は誰も死亡しませんでした（平和な朝）。';
    nightLogs.push(`☀️ 結果：${summary}`);
    const common = {
      players: nextPlayers, divineResults: nextDivine, privateLogs: nextPrivateLogs,
      gameLogs: [...(room.gameLogs || []), { title: `${room.day}日目・夜の行動と結果`, entries: nightLogs }],
      publicAnnouncements: [summary], cursedWolfUid: nextCursedWolf, ...makeTimer(180, false),
    };

    if (bombVictimUid && !nextPlayers[bombVictimUid]?.alive) {
      return patchRoom({ ...common, pendingBombUid: bombVictimUid, pendingBombNext: 'day', phase: 'bomb_revenge' });
    }
    const win = checkWin(nextPlayers);
    await patchRoom(win
      ? { ...common, winner: win, phase: 'result' }
      : { ...common, day: (room.day || 1) + 1, votes: {}, nightActions: {}, nightSkillActions: {}, nightReady: {}, phase: 'day' }
    );
  };

  const backLobby = () => {
    const rp = {};
    players.forEach((p) => { rp[p.uid] = makePlayer(p.uid, p.name, p.isBot, p.joinedAt); });
    setControlUid(''); setMemos({});
    patchRoom({
      phase: 'lobby', day: 1, ...makeTimer(180, false), players: rp,
      votes: {}, pendingVoteSummary: null, pendingMayorTieBreak: '', pendingVoteLogs: [],
      nightActions: {}, nightSkillActions: {}, nightReady: {},
      divineResults: {}, mediumResults: [], privateLogs: {}, publicAnnouncements: [], gameLogs: [],
      pendingExecUid: null, pendingBombUid: null, mimicUsedThisTurn: false, cursedWolfUid: null, winner: null,
    });
  };

  const renderConfirmModal = () => confirmState && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-xs bg-stone-950 border-2 border-amber-600/70 rounded-2xl p-5 space-y-4 text-center shadow-2xl">
        <div className="font-serif font-bold text-base text-amber-200 leading-relaxed">{confirmState.message}</div>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => setConfirmState(null)} className="py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 font-bold text-sm">いいえ</button>
          <button onClick={() => { const fn = confirmState.onConfirm; setConfirmState(null); fn(); }} className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-extrabold text-sm">はい</button>
        </div>
      </div>
    </div>
  );

  // --- 1. トップ画面 ---
  if (!roomId || !room) {
    return (
      <div className="min-h-screen bg-[#0b0708] text-stone-100 relative overflow-x-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -inset-6 bg-cover bg-center z-0"
          style={{
            backgroundImage: `url("${HERO_IMAGE}")`,
            filter: 'blur(22px) brightness(0.32) saturate(1.1)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background: 'radial-gradient(circle at 50% 15%, rgba(150, 28, 28, 0.22), rgba(7, 5, 6, 0.92) 70%)',
          }}
        />

        <main className="relative z-10 w-full max-w-xl mx-auto pb-12 sm:pt-5 sm:px-4">
          <h1 className="sr-only">カオス人狼｜アプリ不要・全18種スキルのブラウザ人狼ゲーム</h1>

          <div className="relative w-full bg-[#0b0708] sm:rounded-t-2xl sm:overflow-hidden sm:border sm:border-amber-500/35 sm:border-b-0 shadow-2xl">
            <img
              src={HERO_IMAGE}
              alt="カオス人狼｜アプリ不要・全18種スキルのブラウザ人狼ゲーム（3〜25人／完全無料）"
              className="w-full h-auto block"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-[#0b0708]/95"
            />
          </div>

          <section
            aria-label="ゲームを始める"
            className="relative -mt-3 mx-3 sm:mx-0 sm:-mt-2 px-5 py-6 bg-[#140c0e]/90 backdrop-blur-md border border-amber-500/45 rounded-2xl sm:rounded-t-none sm:rounded-b-2xl space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
          >
            {err && (
              <div role="alert" className="p-3 rounded-xl bg-red-950/85 border border-red-700/60 text-red-200 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{err}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="chaos-player-name" className="block text-xs font-bold text-amber-300/90 tracking-wider">
                プレイヤー名
              </label>
              <input
                id="chaos-player-name"
                type="text"
                maxLength={20}
                placeholder="ニックネームを入力"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
                className="w-full px-4 py-3 text-base rounded-xl bg-black/75 border border-amber-500/35 focus:border-amber-400 outline-none text-stone-100 placeholder-stone-500"
              />
            </div>

            <button
              type="button"
              onClick={createRoom}
              disabled={loading || !user}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-red-900 via-red-700 to-red-900 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed border border-amber-400/60 font-serif font-extrabold tracking-wider text-amber-100 shadow-[0_6px_18px_rgba(156,31,36,0.45)] flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5 text-amber-300" />
              {loading ? '準備中...' : '部屋を作る（ホスト）'}
            </button>

            <div className="flex items-center gap-2 py-0.5">
              <div className="h-px flex-1 bg-amber-500/25" />
              <span className="text-[11px] text-amber-200/60">または部屋番号で参加</span>
              <div className="h-px flex-1 bg-amber-500/25" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!loading && user) joinRoom();
              }}
              className="flex gap-2 w-full"
            >
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                value={codeIn}
                onChange={(e) => setCodeIn(e.target.value.replace(/\D/g, ''))}
                aria-label="4桁の部屋番号"
                className="flex-1 min-w-0 px-3 py-3 rounded-xl bg-black/75 border border-amber-500/35 focus:border-amber-400 outline-none text-center font-mono text-xl tracking-[0.25em] text-amber-300 placeholder-stone-600"
              />
              <button
                type="submit"
                disabled={loading || !user}
                className="shrink-0 whitespace-nowrap px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed border border-amber-300/60 font-serif font-extrabold text-stone-950"
              >
                参加
              </button>
            </form>
          </section>

          <section
            aria-label="カオス人狼の特徴"
            className="mt-4 mx-3 sm:mx-0 p-4 bg-[#100a0c]/80 border border-amber-500/25 rounded-2xl space-y-3"
          >
            <h2 className="text-sm font-serif font-bold text-amber-300 text-center">
              アプリ不要・3ステップで開始
            </h2>
            <ol className="list-decimal list-inside space-y-1 text-xs text-stone-200/90 leading-relaxed">
              <li>全員このURLを開くだけ（登録不要）</li>
              <li>ホストが部屋を作って4桁番号を共有</li>
              <li>名前と番号を入れて即スタート（3〜25人）</li>
            </ol>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {['別班', '独裁者', '弁護士', '爆弾魔', '社長', 'ほか全18種'].map((label) => (
                <span
                  key={label}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold text-amber-200 bg-red-950/60 border border-amber-500/35"
                >
                  {label}
                </span>
              ))}
            </div>
          </section>

          <div className="mx-3 sm:mx-0">
            <NinjaAd />
          </div>
        </main>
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
      <WolfBackdrop mode="top">
        {renderConfirmModal()}
        <div className="p-4 pb-16">
          <div className="max-w-md mx-auto space-y-4">
            <div className="flex items-center justify-between bg-stone-950/90 border border-amber-900/50 rounded-2xl p-4 shadow-lg">
              <div>
                <div className="text-[11px] text-amber-500/80 tracking-widest">部屋番号</div>
                <div className="text-3xl font-mono font-black tracking-[0.2em] text-amber-300">{roomId}</div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { navigator.clipboard.writeText(roomId); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs font-bold text-stone-200 flex items-center gap-1">
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}{copied ? 'コピー済' : 'コピー'}
                </button>
                <button onClick={leaveLobby} className="p-2 rounded-xl bg-stone-900 border border-stone-700 text-stone-400"><LogOut className="w-4 h-4" /></button>
              </div>
            </div>
            {err && <div className="p-3 rounded-xl bg-red-950/80 border border-red-700/50 text-red-200 text-sm">{err}</div>}

            <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-3">
              <div className="font-serif font-bold text-sm text-amber-200">参加者 ({players.length}人 {botCount > 0 && `/ Bot ${botCount}人`})</div>
              {isHost && (
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => addBots(1)} className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-amber-700/40 text-amber-300 text-xs font-bold flex items-center gap-1"><UserPlus className="w-3.5 h-3.5" />＋Bot 1人</button>
                  {players.length < 17 && <button onClick={() => addBots(17 - players.length)} className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-purple-700/50 text-purple-300 text-xs font-bold flex items-center gap-1"><Bot className="w-3.5 h-3.5" />17人までBot補充</button>}
                  {botCount > 0 && <button onClick={removeAllBots} className="px-2.5 py-1.5 rounded-lg bg-red-950/60 border border-red-800/60 text-red-300 text-xs font-bold flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" />Bot全削除</button>}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {players.map((p) => (
                  <div key={p.uid} className="px-3 py-2 rounded-xl bg-black/60 border border-stone-800 flex items-center justify-between gap-1 text-sm">
                    <span className="truncate text-stone-200">{p.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {p.uid === room.hostId && <Crown className="w-4 h-4 text-amber-400" />}
                      {isHost && p.uid !== room.hostId && (
                        <button onClick={() => askConfirm(`${p.name} を部屋から退出させますか？`, () => removePlayer(p.uid))} className="p-1 rounded-lg bg-red-950/60 hover:bg-red-900 border border-red-800/60 text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-2">
              <div className="font-serif font-bold text-sm text-amber-200">役職構成・ルール設定</div>
              {['werewolf', 'seer', 'knight', 'medium', 'madman'].map((k) => {
                const r = ROLES[k]; const Icon = r.icon;
                return (
                  <div key={k} className="flex items-center justify-between p-2.5 rounded-xl bg-black/60 border border-stone-800/80">
                    <div className="flex items-center gap-2 text-sm"><Icon className={`w-4 h-4 ${r.color}`} /><span className="font-medium">{r.name}</span></div>
                    <div className="flex items-center gap-3">
                      {isHost && <button onClick={() => updateRole(k, -1)} className="w-7 h-7 rounded bg-stone-800 border border-stone-700 font-bold">−</button>}
                      <span className="font-mono font-bold text-amber-300 w-4 text-center">{cfg[k] || 0}</span>
                      {isHost && <button onClick={() => updateRole(k, 1)} className="w-7 h-7 rounded bg-stone-800 border border-stone-700 font-bold">＋</button>}
                    </div>
                  </div>
                );
              })}
              <div className="flex justify-between p-2 text-sm text-stone-400"><span>市民（自動配分）</span><span className="font-bold text-emerald-400">{Math.max(0, players.length - spec)}</span></div>

              {[
                { icon: Shield, label: '狩人の連続ガード', on: Boolean(room.allowConsecutiveGuard), onText: '連続可', offText: '連続禁止', toggle: () => patchRoom({ allowConsecutiveGuard: !room.allowConsecutiveGuard }) },
                { icon: BarChart3, label: '処刑決定時の投票数表示', on: room.showVoteCounts !== false, onText: '表示', offText: '非表示', toggle: () => patchRoom({ showVoteCounts: !(room.showVoteCounts !== false) }) },
                { icon: Eye, label: '占い師の初日ルール', on: room.firstDaySeerMode !== 'free', onText: '確定白', offText: '自由に選べる', toggle: () => patchRoom({ firstDaySeerMode: room.firstDaySeerMode === 'free' ? 'white' : 'free' }) },
              ].map(({ icon: RuleIcon, label, on, onText, offText, toggle }) => (
                <div key={label} className="flex items-center justify-between pt-2 border-t border-stone-800">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300"><RuleIcon className="w-4 h-4" />{label}</div>
                  {isHost ? (
                    <button onClick={toggle} className={`px-3 py-1 rounded-lg text-xs font-bold border ${on ? 'bg-emerald-900/60 border-emerald-500/60 text-emerald-200' : 'bg-stone-900 border-stone-700 text-stone-300'}`}>{on ? onText : offText}</button>
                  ) : <span className="text-xs font-bold text-stone-300">{on ? onText : offText}</span>}
                </div>
              ))}
            </div>

            <div className="bg-stone-950/85 border border-amber-900/40 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-serif font-bold text-sm text-amber-300"><Zap className="w-4 h-4" />スキル</div>
                {isHost ? (
                  <button onClick={() => patchRoom({ skillsEnabled: !room.skillsEnabled })} className={`px-3 py-1 rounded-lg text-xs font-bold border ${room.skillsEnabled ? 'bg-amber-600 border-amber-400 text-stone-950' : 'bg-stone-900 border-stone-700 text-stone-400'}`}>{room.skillsEnabled ? 'ON' : 'OFF'}</button>
                ) : <span className="text-xs font-bold text-amber-400">{room.skillsEnabled ? 'ON' : 'OFF'}</span>}
              </div>
              {room.skillsEnabled && (
                <>
                  <button onClick={() => setShowSkillSelect(!showSkillSelect)} className="w-full py-2 px-3 rounded-xl bg-black/60 border border-stone-800 text-xs text-stone-300 flex justify-between items-center">
                    <span>登場スキル一覧・カスタム（{enabledList.length} / {ALL_SKILL_KEYS.length}種有効）</span>
                    <span>{showSkillSelect ? '▲ 閉じる' : '▼ 開く'}</span>
                  </button>
                  {showSkillSelect && (
                    <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                      <p className="text-[11px] text-amber-400/90 text-center pb-1">※星の数が多いほど、出現確率が低くなります。</p>
                      {ALL_SKILL_KEYS.map((sk) => {
                        const s = SKILLS[sk]; const active = enabledList.includes(sk);
                        const starColor = s.stars >= 5 ? 'text-red-400' : s.stars === 3 ? 'text-purple-400' : s.stars === 2 ? 'text-amber-400' : 'text-sky-400';
                        return (
                          <div key={sk} onClick={() => isHost && toggleSkillPool(sk)} className={`p-2 rounded-xl border text-xs cursor-pointer flex items-start gap-2.5 ${active ? 'bg-amber-950/30 border-amber-700/50' : 'bg-black/40 border-stone-900 opacity-45'}`}>
                            <SkillCardImage skillKey={sk} className="w-11 h-15 object-cover rounded-lg border border-amber-500/40 shrink-0 shadow" />
                            <div className="flex-1 min-w-0">
                              <div className="flex justify-between items-center font-bold text-stone-200">
                                <span className="flex items-center gap-1.5"><span className={`${starColor} font-mono`}>{renderStars(s.stars)}</span><span>【{s.name}】</span></span>
                                <span className={active ? 'text-amber-400' : 'text-stone-500'}>{active ? '有効' : '除外'}</span>
                              </div>
                              <p className="text-stone-400 mt-1 leading-relaxed">{s.desc}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {isHost ? (
              <button onClick={() => askConfirm('ゲームを開始しますか？', startGame)} className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-900 via-red-800 to-red-900 hover:from-red-800 hover:to-red-800 border border-amber-500/50 font-serif font-extrabold tracking-wider text-amber-100 shadow-lg flex items-center justify-center gap-2"><Play className="w-5 h-5 text-amber-300" />ゲームを開始する</button>
            ) : (
              <div className="text-center p-4 rounded-2xl bg-stone-950/80 border border-stone-800 text-sm text-stone-400">ホストの開始を待っています…</div>
            )}
            <NinjaAd />
          </div>
        </div>
      </WolfBackdrop>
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
      <WolfBackdrop mode="night">
        {renderConfirmModal()}
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-md space-y-5">
            {isHost && players.some((p) => p.isBot) && (
              <div className="p-2.5 rounded-xl bg-purple-950/50 border border-purple-700/50 flex items-center justify-between gap-2 text-xs">
                <span className="text-purple-200 font-bold flex items-center gap-1 shrink-0"><Bot className="w-4 h-4" />操作視点：</span>
                <select value={activeUid} onChange={(e) => { setControlUid(e.target.value); setRevealed(true); }} className="flex-1 min-w-0 p-1.5 rounded bg-black border border-stone-700 text-white">
                  {players.map((p) => <option key={p.uid} value={p.uid}>{p.name}（{ROLES[p.role]?.name}{p.skill ? `/${SKILLS[p.skill]?.name}` : ''}）</option>)}
                </select>
              </div>
            )}
            <h2 className="text-center font-serif font-bold text-lg text-amber-200 tracking-wide">役職・スキルの確認</h2>
            {!revealed ? (
              <button onClick={() => setRevealed(true)} className="w-full h-64 rounded-3xl bg-gradient-to-b from-stone-900 to-black border-2 border-amber-700/60 shadow-[0_0_40px_rgba(0,0,0,0.9)] flex flex-col items-center justify-center gap-3">
                <div className="w-16 h-16 rounded-full border border-amber-500/50 flex items-center justify-center bg-red-950/40"><Eye className="w-8 h-8 text-amber-400" /></div>
                <span className="font-serif font-bold text-amber-200 tracking-wider">タップしてカードをめくる</span>
              </button>
            ) : (
              <div className="space-y-3">
                <div className={`p-6 rounded-3xl border-2 ${r.bg} ${r.border} text-center space-y-2 shadow-2xl`}>
                  <div className="text-xs text-stone-400 font-bold tracking-widest">{me?.name} の正体</div>
                  <Icon className={`w-12 h-12 mx-auto ${r.color}`} />
                  <div className={`text-3xl font-serif font-black tracking-wider ${r.color}`}>{r.name}</div>
                  <p className="text-xs text-stone-200 leading-relaxed">{r.desc}</p>
                  {wolves.length > 0 && <div className="p-2 rounded-xl bg-red-950/90 border border-red-700/60 text-red-200 text-xs font-bold">仲間の人狼：{wolves.map((w) => w.name).join('、')}</div>}
                </div>

                {sk && (
                  <div className="p-5 rounded-3xl border-2 bg-amber-950/35 border-amber-600/60 text-center space-y-2.5 shadow-xl">
                    <div className="text-xs text-amber-400 font-bold flex items-center justify-center gap-1 tracking-widest"><Zap className="w-3.5 h-3.5" />スキルカード（{renderStars(sk.stars)}）</div>
                    <SkillCardImage skillKey={me.skill} className="w-36 h-48 mx-auto object-cover rounded-xl border-2 border-amber-500/70 shadow-lg shadow-black/60" />
                    <div className="text-2xl font-serif font-black text-amber-200">【{sk.name}】</div>
                    <p className="text-xs text-stone-200 leading-relaxed">{sk.desc}</p>
                    {me.skill === 'beppan' && <div className="p-2 rounded-xl bg-red-950/90 border border-red-700/60 text-red-200 text-xs font-bold">※あなたは元の役職に関わらず「別班陣営（単独勝利）」に変化しました！</div>}
                    {me.skill === 'avenger' && nemesis && <div className="p-2 rounded-xl bg-purple-950/90 border border-purple-700/60 text-purple-200 text-xs font-bold">🎯 あなたの宿敵：【{nemesis.name}】</div>}
                    {me.skill === 'salaryman' && <div className="p-2 rounded-xl bg-sky-950/90 border border-sky-700/60 text-sky-200 text-xs font-bold">{boss ? `💼 社長：【${boss.name}】（確定市民陣営）` : '💼 「社長」はいません'}</div>}
                  </div>
                )}

                {me?.role === 'seer' && (
                  <div className="p-4 rounded-2xl border bg-sky-950/50 border-sky-600/60 space-y-2 text-left">
                    <div className="text-xs font-bold text-sky-300">🔮 初日占い（{room.firstDaySeerMode === 'free' ? '自由に選べる' : '確定白'}）</div>
                    {room.divineResults?.[activeUid]?.[0] ? (
                      <div className="text-sm font-bold text-stone-100">
                        結果：{room.divineResults[activeUid][0].targetName} → <span className={room.divineResults[activeUid][0].isWolf ? 'text-red-400' : 'text-emerald-400'}>{room.divineResults[activeUid][0].isWolf ? '人狼' : '人間'}</span>
                      </div>
                    ) : room.firstDaySeerMode === 'free' && (
                      <>
                        <select value={target} onChange={(e) => setTarget(e.target.value)} className="w-full p-2.5 rounded-xl bg-black border border-stone-700 text-xs text-stone-100">
                          <option value="">占う相手を選択…</option>
                          {players.filter((p) => p.uid !== activeUid).map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                        </select>
                        <button disabled={!target} onClick={async () => {
                          const tp = room.players[target]; if (!tp) return;
                          const isW = tp.role === 'werewolf';
                          await patchRoom({
                            [`divineResults.${activeUid}.0`]: { targetName: tp.name, isWolf: isW },
                            gameLogs: [...(room.gameLogs || []), { title: '初日占い', entries: [`🔮 ${me.name}（占い師）が ${tp.name} を占う → ${isW ? '人狼' : '人間'}`] }],
                          });
                          setTarget('');
                        }} className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 disabled:opacity-40 text-white font-bold text-xs">この人を占う</button>
                      </>
                    )}
                  </div>
                )}

                {!me?.ready ? (
                  <button onClick={() => patchRoom({ [`players.${activeUid}.ready`]: true })} className="w-full py-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-serif font-extrabold tracking-wider">確認完了</button>
                ) : <div className="text-center text-emerald-400 font-bold text-sm">✓ 確認完了</div>}
              </div>
            )}
            <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 flex items-center justify-between gap-2">
              <span className="text-sm text-stone-400">確認済み：{players.filter((p) => p.ready).length} / {players.length}人</span>
              {isHost && <button onClick={() => askConfirm('昼の議論に進みますか？', () => patchRoom({ phase: 'day', ...makeTimer(180, false), votes: {}, nightActions: {}, nightSkillActions: {}, nightReady: {} }))} className="shrink-0 whitespace-nowrap px-4 py-2 rounded-xl bg-amber-600 text-stone-950 font-serif font-bold text-sm flex items-center gap-1">昼の議論へ<ChevronRight className="w-4 h-4" /></button>}
            </div>
          </div>
        </div>
      </WolfBackdrop>
    );
  }

  // --- 4. 結果画面 ---
  if (room.phase === 'result') {
    const winTitle = room.winner === 'beppan' ? '別班陣営の単独勝利（横取り）！' : room.winner === 'human' ? '人間陣営の勝利！' : '人狼陣営の勝利！';
    const winStyle = room.winner === 'beppan' ? 'bg-amber-950/60 border-amber-500/60 text-amber-300' : room.winner === 'human' ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300' : 'bg-red-950/70 border-red-600/60 text-red-400';

    const renderRow = (p) => {
      const r = ROLES[p.role] || ROLES.villager;
      const s = p.skill ? SKILLS[p.skill] : null;
      const won = isPlayerWin(p, room.winner);
      return (
        <div key={p.uid} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/60 border border-stone-800/80 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${won ? 'bg-emerald-900/80 text-emerald-300 border border-emerald-700/60' : 'bg-red-950/80 text-red-300 border border-red-800/60'}`}>{won ? '勝' : '負'}</span>
            <span className={!p.alive ? 'line-through text-stone-500 truncate' : 'font-bold text-sm text-stone-100 truncate'}>{p.name}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {p.skill === 'avenger' && !p.nemesisDeadBeforeMe && <span className="text-[10px] text-red-400 font-bold">（復讐失敗）</span>}
            {s && <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/50 text-amber-300 font-bold">{renderStars(s.stars)}【{s.name}】</span>}
            <span className={`font-bold ${r.color}`}>{r.name}</span>
          </div>
        </div>
      );
    };

    return (
      <WolfBackdrop mode="result">
        {renderConfirmModal()}
        <div className="p-4 pb-16">
          <div className="w-full max-w-md mx-auto space-y-5">
            <div className={`p-7 rounded-3xl border-2 text-center space-y-2 shadow-2xl ${winStyle}`}>
              <Award className="w-12 h-12 mx-auto" />
              <div className="text-[11px] tracking-[0.3em] opacity-80">GAME SET</div>
              <h1 className="text-2xl font-serif font-black tracking-wide">{winTitle}</h1>
            </div>

            <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-3">
              <div className="font-serif font-bold text-sm text-amber-200">最終配役・勝敗一覧</div>
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-emerald-400">🟢 生存者（{alive.length}人）</div>
                {alive.length ? alive.map(renderRow) : <div className="text-xs text-stone-500 pl-2">なし</div>}
              </div>
              {dead.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-stone-800">
                  <div className="text-xs font-bold text-stone-400">💀 死亡者（{dead.length}人）</div>
                  {dead.map(renderRow)}
                </div>
              )}
            </div>

            {(room.gameLogs || []).length > 0 && (
              <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-3">
                <div className="font-serif font-bold text-sm text-amber-300 flex items-center gap-1.5"><ScrollText className="w-4 h-4" />全日程の処刑・夜行動の記録</div>
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {room.gameLogs.map((block, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-black/60 border border-stone-800 space-y-1 text-xs">
                      <div className="font-serif font-bold text-amber-400 border-b border-stone-800 pb-1">{block.title}</div>
                      {(block.entries || []).map((line, lIdx) => <div key={lIdx} className="text-stone-300 leading-relaxed">{line}</div>)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isHost && <button onClick={() => askConfirm('ロビーに戻りますか？', backLobby)} className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-900 to-amber-900 border border-amber-500/40 font-serif font-bold text-amber-100 flex items-center justify-center gap-2"><RotateCcw className="w-5 h-5" />ロビーに戻る</button>}
            <NinjaAd />
          </div>
        </div>
      </WolfBackdrop>
    );
  }

  // --- 5. ゲーム進行画面 ---
  const myRole = ROLES[me?.role] || ROLES.villager;
  const mySkill = me?.skill ? SKILLS[me.skill] : null;
  const skillUsable = canUseSkill(me);
  const myDivines = room.divineResults?.[activeUid] || {};
  const myLogs = room.privateLogs?.[activeUid] || {};
  const phaseLabel = { day: '昼の議論', vote: '処刑投票', post_exec: '処刑確定', bomb_revenge: '道連れ発動', night: '夜の行動' }[room.phase] || '';
  const bgMode = room.phase === 'day' ? 'day' : room.phase === 'night' ? 'night' : 'vote';

  return (
    <WolfBackdrop mode={bgMode}>
      {renderConfirmModal()}
      <div className="p-4 pb-24">
        <div className="max-w-md mx-auto space-y-4">
          {isHost && players.some((p) => p.isBot) && (
            <div className="p-2.5 rounded-xl bg-purple-950/50 border border-purple-700/50 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-purple-200 font-bold flex items-center gap-1 shrink-0"><Bot className="w-4 h-4" />操作視点:</span>
                <select value={activeUid} onChange={(e) => setControlUid(e.target.value)} className="flex-1 min-w-0 p-1.5 rounded bg-black border border-stone-700 text-white">
                  <optgroup label={`🟢 生存者 (${alive.length}人)`}>{alive.map((p) => <option key={p.uid} value={p.uid}>{p.name}（{ROLES[p.role]?.name}{p.skill ? `/${SKILLS[p.skill]?.name}` : ''}）</option>)}</optgroup>
                  {dead.length > 0 && <optgroup label={`💀 死亡者 (${dead.length}人)`}>{dead.map((p) => <option key={p.uid} value={p.uid}>{p.name}（{ROLES[p.role]?.name}{p.skill ? `/${SKILLS[p.skill]?.name}` : ''}）</option>)}</optgroup>}
                </select>
              </div>
              {['vote', 'night', 'bomb_revenge'].includes(room.phase) && (
                <button onClick={autoFillBots} className="w-full py-1.5 rounded-lg bg-purple-800 hover:bg-purple-700 text-white font-bold">🤖 Botの行動を自動入力</button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 bg-stone-950/90 border border-amber-900/50 rounded-2xl px-4 py-3 shadow-lg">
            <div className="flex items-center gap-2 font-serif font-extrabold text-sm tracking-wide text-amber-200 min-w-0 truncate">
              {room.phase === 'night' ? <Moon className="w-5 h-5 text-indigo-300 shrink-0" /> : <Sun className="w-5 h-5 text-amber-400 shrink-0" />}
              <span className="truncate">{room.day}日目・{phaseLabel}</span>
            </div>
            <button onClick={() => setRevealed(!revealed)} className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-black/70 border border-amber-800/50 text-xs font-bold text-amber-200">
              {revealed ? `${myRole.name}${mySkill ? ` / ${mySkill.name}` : ''}` : '正体を確認'}
            </button>
          </div>

          {revealed && (
            <div className="p-3.5 rounded-2xl bg-stone-950/95 border border-amber-700/50 text-xs space-y-2 shadow-xl">
              <div className="flex items-start gap-3">
                {me?.skill && (
                  <SkillCardImage skillKey={me.skill} className="w-16 h-22 object-cover rounded-lg border border-amber-500/60 shrink-0 shadow-md" />
                )}
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div><strong className={myRole.color}>【役職：{myRole.name}】</strong> {myRole.desc}</div>
                  {mySkill ? (
                    <div>
                      <strong className="text-amber-300">【スキル：{mySkill.name}（残{me.skillUses >= 90 ? '∞' : me.skillUses}回）】</strong> {mySkill.desc}
                      {!skillUsable && <span className="block text-red-400 font-bold mt-0.5">※現在の陣営では発動できません</span>}
                    </div>
                  ) : <div className="text-stone-500">スキル：なし</div>}
                </div>
              </div>
              {me?.role === 'werewolf' && (
                <div className="p-2 rounded-lg bg-red-950/70 border border-red-800/60 text-red-200 font-bold">
                  🐺 仲間の人狼：{players.filter((p) => p.role === 'werewolf' && p.uid !== activeUid).map((w) => `${w.name}${!w.alive ? '(死亡)' : ''}`).join('、') || 'なし（あなただけ）'}
                </div>
              )}
              {me?.nemesisUid && <div className="text-purple-300 font-bold">🎯 宿敵：{room.players[me.nemesisUid]?.name}</div>}
              {me?.skill === 'salaryman' && <div className="text-sky-300 font-bold">💼 {me?.bossUid ? `社長：${room.players[me.bossUid]?.name}` : '社長はいません'}</div>}
            </div>
          )}

          {!me?.alive && <div className="p-2.5 rounded-xl bg-black/60 border border-stone-800 text-stone-400 text-xs text-center">{me?.name} は死亡しています（観戦中）</div>}
          {(room.publicAnnouncements || []).length > 0 && (
            <div className="p-3.5 rounded-xl bg-red-950/50 border border-amber-700/50 text-amber-100 text-xs space-y-1 font-medium">
              {room.publicAnnouncements.map((msg, i) => <div key={i}>{msg}</div>)}
            </div>
          )}
          {me?.role === 'seer' && Object.keys(myDivines).length > 0 && (
            <div className="p-3 rounded-xl bg-sky-950/50 border border-sky-700/50 text-xs space-y-1">
              <div className="font-bold text-sky-300">🔮 占いの啓示</div>
              {Object.entries(myDivines).sort((a, b) => Number(a[0]) - Number(b[0])).map(([d, v]) => (
                <div key={d}>{d === '0' ? '初日' : `${d}日目`}：{v.targetName} → <strong className={v.isWolf ? 'text-red-400' : 'text-emerald-400'}>{v.isWolf ? '人狼' : '人間'}</strong></div>
              ))}
            </div>
          )}
          {me?.role === 'medium' && (room.mediumResults || []).length > 0 && (
            <div className="p-3 rounded-xl bg-purple-950/50 border border-purple-700/50 text-xs space-y-1">
              <div className="font-bold text-purple-300">👻 霊媒の記録</div>
              {room.mediumResults.map((v, i) => <div key={i}>{v.day}日目：{v.name} → <strong className={v.isWolf ? 'text-red-400' : 'text-emerald-400'}>{v.isWolf ? '人狼' : '人間'}</strong></div>)}
            </div>
          )}
          {Object.keys(myLogs).length > 0 && (
            <div className="p-3 rounded-xl bg-stone-900/90 border border-amber-800/50 text-xs space-y-1">
              <div className="font-bold text-amber-300">📩 秘匿レポート</div>
              {Object.entries(myLogs).map(([k, msg]) => <div key={k} className="text-stone-200">{msg}</div>)}
            </div>
          )}

          {/* 昼の議論 */}
          {room.phase === 'day' && (
            <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-3 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-stone-400 font-serif">議論タイマー</span>
                <div className="flex items-center gap-1.5">
                  <span className={`font-mono text-2xl font-bold ${sec === 0 ? 'text-red-400 animate-pulse' : 'text-amber-300'}`}>{Math.floor(sec / 60)}:{(sec % 60).toString().padStart(2, '0')}</span>
                  {isHost && (
                    <>
                      <button onClick={toggleDayTimer} className="px-2.5 py-1 rounded bg-stone-800 border border-stone-700 text-xs font-bold">{room.timerRunning ? '停止' : '開始'}</button>
                      <button onClick={() => addDayTimerSec(30)} className="px-2 py-1 rounded bg-stone-800 border border-stone-700 text-xs font-bold">+30s</button>
                      <button onClick={resetDayTimer} className="px-2 py-1 rounded bg-stone-800 border border-stone-700 text-xs font-bold">↺</button>
                    </>
                  )}
                </div>
              </div>

              {me?.alive && me?.skill === 'dictator' && skillUsable && me?.skillUses > 0 && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-600/50 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <SkillCardImage skillKey="dictator" className="w-8 h-11 object-cover rounded border border-amber-500/60" />
                    <span>⚖️ スキル発動：【独裁者】（ゲーム中1回）</span>
                  </div>
                  <select value={skillTarget} onChange={(e) => setSkillTarget(e.target.value)} className="w-full p-2 rounded-lg bg-black border border-stone-700 text-xs">
                    <option value="">処刑する対象を選択…</option>
                    {alive.filter((p) => p.uid !== activeUid).map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                  </select>
                  <button onClick={() => askConfirm('独裁者を発動してこの人を処刑しますか？', triggerDictator)} disabled={!skillTarget} className="w-full py-2 rounded-lg bg-amber-600 text-stone-950 font-extrabold text-xs disabled:opacity-40">強制終了してこの人を処刑する</button>
                </div>
              )}

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-emerald-400 flex items-center justify-between">
                    <span>🟢 生存者（{alive.length}人）</span>
                    <span className="text-[11px] font-normal text-stone-400">タップで推理メモ切替</span>
                  </div>
                  {alive.map((p) => (
                    <div key={p.uid} onClick={() => setMemos((m) => ({ ...m, [p.uid]: MARKS[(MARKS.indexOf(m[p.uid] || '') + 1) % MARKS.length] }))} className="flex items-center justify-between p-2.5 rounded-xl bg-black/60 border border-stone-800 cursor-pointer hover:border-amber-800/60">
                      <span className="text-sm font-medium text-stone-100 truncate pr-2">{p.name}</span>
                      <span className="shrink-0 px-2 py-0.5 rounded bg-stone-900 border border-stone-700 text-xs text-amber-300">{memos[p.uid] || 'メモ'}</span>
                    </div>
                  ))}
                </div>
                {dead.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-stone-800">
                    <div className="text-xs font-bold text-stone-400">💀 死亡者（{dead.length}人）</div>
                    {dead.map((p) => (
                      <div key={p.uid} onClick={() => setMemos((m) => ({ ...m, [p.uid]: MARKS[(MARKS.indexOf(m[p.uid] || '') + 1) % MARKS.length] }))} className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-stone-900 cursor-pointer">
                        <span className="line-through text-stone-500 text-sm truncate pr-2">{p.name}</span>
                        <span className="shrink-0 px-2 py-0.5 rounded bg-stone-900 text-xs text-stone-500">{memos[p.uid] || 'メモ'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {isHost && <button onClick={() => askConfirm('投票へ進みますか？', () => patchRoom({ phase: 'vote', ...makeTimer(180, false), votes: {} }))} className="w-full py-3.5 rounded-xl bg-red-900 hover:bg-red-800 border border-red-600/50 font-serif font-bold tracking-wider text-stone-100">投票へ進む</button>}
            </div>
          )}

          {/* 処刑投票 */}
          {room.phase === 'vote' && (
            <div className="bg-stone-950/90 border border-red-900/60 rounded-2xl p-4 space-y-3 shadow-2xl">
              <div className="font-serif font-bold text-sm text-red-300">投票する人を選択 ({Object.keys(room.votes || {}).length}/{alive.length}人完了)</div>
              {me?.skill === 'mayor' && skillUsable && <div className="text-xs text-amber-300 font-bold">👑 社長パッシブ発動中：あなたの投票は「2票分」になり、同票時は優先されます</div>}
              {room.cursedWolfUid === activeUid && <div className="text-xs text-red-400 font-bold">🎎 呪いの人形により、今日のあなたの投票は無効化されます</div>}
              {me?.alive && !room.votes?.[activeUid] ? (
                <>
                  <div className="space-y-1.5">
                    {alive.filter((p) => p.uid !== activeUid).map((p) => (
                      <button key={p.uid} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold ${target === p.uid ? 'bg-red-950/80 border-red-500 text-red-200' : 'bg-black/60 border-stone-800 text-stone-200'}`}>{p.name}</button>
                    ))}
                  </div>
                  <button onClick={() => target && patchRoom({ [`votes.${activeUid}`]: target })} disabled={!target} className="w-full py-3 rounded-xl bg-red-800 hover:bg-red-700 disabled:opacity-40 font-serif font-bold text-white">この人に投票する</button>
                </>
              ) : <div className="text-center py-4 text-sm text-emerald-400 font-bold">✓ 投票完了（未投票Botは締切時に自動投票されます）</div>}
              {isHost && <button onClick={() => askConfirm('開票して処刑しますか？', resolveVotes)} className="w-full py-3 rounded-xl bg-amber-600 text-stone-950 font-serif font-extrabold">開票して処刑する</button>}
            </div>
          )}

          {/* 処刑決定直後の介入 */}
          {room.phase === 'post_exec' && (
            <div className="bg-stone-950/90 border-2 border-amber-700/60 rounded-2xl p-5 space-y-3 text-center shadow-2xl">
              <div className="text-xs text-amber-400 font-bold tracking-widest">処刑対象が決定しました</div>
              <div className="text-2xl font-serif font-black text-red-400">処刑予定：{room.players[room.pendingExecUid]?.name}</div>
              {room.pendingMayorTieBreak && <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-600/60 text-amber-200 text-xs font-bold">{room.pendingMayorTieBreak}</div>}
              {room.showVoteCounts !== false && Array.isArray(room.pendingVoteSummary) && room.pendingVoteSummary.length > 0 && (
                <div className="p-3 rounded-xl bg-black/60 border border-stone-800 text-left space-y-1 text-xs">
                  <div className="font-bold text-amber-300 mb-1">📊 投票数の内訳</div>
                  {room.pendingVoteSummary.map((v) => <div key={v.uid} className="flex justify-between text-stone-200"><span>{v.name}</span><span className="font-mono font-bold text-amber-300">{v.count} 票</span></div>)}
                </div>
              )}
              <p className="text-xs text-stone-400">対象スキル（弁護士・モノマネ師）を持つ人は発動できます。</p>
              {me?.alive && me?.skill === 'lawyer' && skillUsable && me?.skillUses > 0 && me.uid !== room.pendingExecUid && (
                <button onClick={() => usePostExecSkill('lawyer')} className="w-full py-3 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-extrabold text-sm flex items-center justify-center gap-2">
                  <SkillCardImage skillKey="lawyer" className="w-7 h-9 object-cover rounded border border-sky-300/60" />
                  <span>⚖️ 【弁護士】異議あり！（処刑無効）</span>
                </button>
              )}
              {me?.alive && me?.skill === 'mimic' && skillUsable && me?.skillUses > 0 && !room.mimicUsedThisTurn && me.uid !== room.pendingExecUid && (
                <button onClick={() => usePostExecSkill('mimic')} className="w-full py-3 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-extrabold text-sm flex items-center justify-center gap-2">
                  <SkillCardImage skillKey="mimic" className="w-7 h-9 object-cover rounded border border-purple-300/60" />
                  <span>✨ 【モノマネ師】スキルをコピーする！</span>
                </button>
              )}
              {isHost && <button onClick={() => askConfirm('処刑を確定して夜へ進みますか？', () => finalizeExecution(room.pendingExecUid, false))} className="w-full py-3 rounded-xl bg-red-800 hover:bg-red-700 font-serif font-bold text-white text-sm">処刑を確定して夜へ進む</button>}
            </div>
          )}

          {/* 爆弾魔の道連れ */}
          {room.phase === 'bomb_revenge' && (
            <div className="bg-stone-950/95 border-2 border-red-700/70 rounded-2xl p-4 space-y-3 shadow-2xl">
              <div className="font-serif font-bold text-sm text-red-400 flex items-center gap-2">
                <SkillCardImage skillKey="bomber" className="w-9 h-12 object-cover rounded border border-red-500/60" />
                <span>💣 爆弾魔の道連れ発動！</span>
              </div>
              {room.pendingBombUid === activeUid ? (
                <>
                  <p className="text-xs text-stone-300">道連れにして死亡させる生存者を1人選んでください。</p>
                  <div className="space-y-1.5">
                    {alive.filter((p) => p.uid !== activeUid).map((p) => (
                      <button key={p.uid} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold ${target === p.uid ? 'bg-red-950 border-red-500 text-red-200' : 'bg-black/60 border-stone-800'}`}>{p.name}</button>
                    ))}
                  </div>
                  <button onClick={() => executeBombRevenge(target)} disabled={!target} className="w-full py-3 rounded-xl bg-red-800 font-serif font-bold text-white disabled:opacity-40">道連れを確定する</button>
                </>
              ) : <div className="text-center py-4 text-xs text-stone-400">爆弾魔が道連れ対象を選択しています…</div>}
            </div>
          )}

          {/* 夜の行動 */}
          {room.phase === 'night' && (
            <div className="space-y-3">
              <div className="bg-stone-950/90 border border-indigo-800/60 rounded-2xl p-4 space-y-2.5 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-serif font-bold text-indigo-200 flex items-center gap-1.5"><Moon className="w-4 h-4 text-indigo-400" />夜の制限時間（30秒）</span>
                  <span className={`font-mono text-2xl font-black ${sec === 0 ? 'text-red-400 animate-pulse' : 'text-amber-300'}`}>0:{sec.toString().padStart(2, '0')}</span>
                </div>
                {sec === 0 && <div className="text-[11px] font-bold text-red-300 text-center bg-red-950/50 border border-red-800/50 rounded-lg py-1">時間終了！ホストがボタンを押すと夜が明けます</div>}
                <div className="p-2.5 rounded-xl bg-black/60 border border-stone-800 flex items-center justify-between text-xs">
                  <span className="text-stone-400 font-bold">夜の行動完了</span>
                  <span className="font-mono font-bold text-emerald-300 text-sm">{alive.filter((p) => Boolean(room.nightReady?.[p.uid])).length} / {alive.length}人</span>
                </div>
              </div>

              <div className="bg-stone-950/90 border border-stone-800 rounded-2xl p-4 space-y-3 shadow-xl">
                <div className="font-serif font-bold text-sm flex items-center gap-2 text-indigo-200"><Moon className="w-4 h-4 text-indigo-400" />夜の役職行動（{myRole.name}）</div>
                {me?.alive && myRole.action && !room.nightActions?.[activeUid] ? (
                  <>
                    <div className="space-y-1.5">
                      {alive.filter((p) => p.uid !== activeUid).map((p) => {
                        const blocked = myRole.action === 'guard' && !room.allowConsecutiveGuard && me.lastGuardedUid === p.uid;
                        const fellow = me?.role === 'werewolf' && p.role === 'werewolf';
                        return (
                          <button key={p.uid} disabled={blocked} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold flex items-center justify-between gap-2 ${blocked ? 'bg-black/30 border-stone-900 text-stone-600 cursor-not-allowed' : target === p.uid ? 'bg-indigo-950/80 border-indigo-500 text-indigo-200' : fellow ? 'bg-red-950/30 border-red-800/50 text-red-200' : 'bg-black/60 border-stone-800 text-stone-200'}`}>
                            <span className="truncate">{p.name}</span>
                            {blocked && <span className="shrink-0 text-xs text-stone-500">（前夜護衛済）</span>}
                            {fellow && <span className="shrink-0 text-xs text-red-400">🐺 仲間</span>}
                          </button>
                        );
                      })}
                    </div>
                    <button onClick={submitNightRole} disabled={!target} className="w-full py-3 rounded-xl bg-indigo-900 hover:bg-indigo-800 border border-indigo-500/40 disabled:opacity-40 font-serif font-bold text-white">決定する</button>
                  </>
                ) : <div className="text-center py-2 text-xs text-stone-400">{room.nightActions?.[activeUid] ? '✓ 役職行動を送信しました' : 'あなたの役職の夜行動はありません'}</div>}
              </div>

              {me?.alive && mySkill && skillUsable && mySkill.timing === 'night' && me.skillUses > 0 && (
                <div className="bg-stone-950/90 border border-amber-700/60 rounded-2xl p-4 space-y-3 shadow-xl">
                  <div className="flex items-start gap-3">
                    <SkillCardImage skillKey={me.skill} className="w-14 h-19 object-cover rounded-lg border border-amber-500/60 shrink-0 shadow" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-serif font-bold text-sm text-amber-300 flex items-center gap-1"><Zap className="w-4 h-4" />【{mySkill.name}】</span>
                        <span className="text-xs text-stone-400">残 {me.skillUses >= 90 ? '∞' : me.skillUses} 回</span>
                      </div>
                      <p className="text-xs text-stone-300 leading-relaxed">{mySkill.desc}</p>
                    </div>
                  </div>
                  {!room.nightSkillActions?.[activeUid] ? (
                    <>
                      {mySkill.targetMode === 'single' && (
                        <div className="space-y-1.5">
                          {alive.filter((p) => p.uid !== activeUid).map((p) => (
                            <button key={p.uid} onClick={() => setSkillTarget(p.uid)} className={`w-full p-2.5 rounded-xl border text-left text-xs font-bold ${skillTarget === p.uid ? 'bg-amber-950/80 border-amber-500 text-amber-200' : 'bg-black/60 border-stone-800 text-stone-200'}`}>{p.name}</button>
                          ))}
                        </div>
                      )}
                      {mySkill.targetMode === 'double' && (
                        <div className="space-y-2">
                          <select value={skillTarget} onChange={(e) => setSkillTarget(e.target.value)} className="w-full p-2.5 rounded-xl bg-black border border-stone-700 text-xs">
                            <option value="">1人目を選択…</option>
                            {alive.map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                          </select>
                          <select value={skillTarget2} onChange={(e) => setSkillTarget2(e.target.value)} className="w-full p-2.5 rounded-xl bg-black border border-stone-700 text-xs">
                            <option value="">2人目を選択…</option>
                            {alive.filter((p) => p.uid !== skillTarget).map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                          </select>
                        </div>
                      )}
                      <button onClick={submitNightSkill} className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-serif font-extrabold text-sm">【{mySkill.name}】を使う</button>
                    </>
                  ) : <div className="text-center py-2 text-xs text-amber-400 font-bold">✓ スキル使用を予約しました</div>}
                </div>
              )}

              {me?.alive && (
                <button disabled={Boolean(room.nightReady?.[activeUid])} onClick={() => patchRoom({ [`nightReady.${activeUid}`]: true })} className={`w-full py-3.5 rounded-xl font-serif font-extrabold tracking-wider border ${room.nightReady?.[activeUid] ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300 cursor-default' : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400/50 text-white'}`}>
                  {room.nightReady?.[activeUid] ? '✓ 夜の行動を完了しました' : '準備OK'}
                </button>
              )}

              {isHost && <button onClick={() => askConfirm('夜明けを迎えますか？', resolveNight)} className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-700 to-amber-600 hover:from-amber-600 hover:to-amber-500 text-stone-950 font-serif font-extrabold tracking-wider">夜明けを迎える</button>}
            </div>
          )}
        </div>
      </div>
    </WolfBackdrop>
  );
}
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, onSnapshot, updateDoc, deleteField, serverTimestamp, collection, addDoc, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { Users, Moon, Sun, Shield, Eye, Skull, Award, Copy, Check, Play, RotateCcw, Crown, BookOpen, UserCheck, AlertCircle, Sparkles, LogOut, ChevronRight, Zap, Scale, Bomb, Crosshair, Ghost, Lock, Newspaper, Search, HeartPulse, Gavel, Repeat, Hand, Target, Bot, UserPlus, Trash2, ScrollText, Briefcase, BarChart3, ArrowLeft } from 'lucide-react';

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
  villager: { id: 'villager', name: '市民', team: 'human', color: 'text-emerald-300', bg: 'bg-emerald-950/50', border: 'border-emerald-700/50', icon: Users, desc: '能力はありません。昼の議論と投票で人狼を見つけ出し処刑します。', action: null },
  werewolf: { id: 'werewolf', name: '人狼', team: 'wolf', color: 'text-red-400', bg: 'bg-red-950/60', border: 'border-red-700/60', icon: Skull, desc: '夜に陣営全体で1人を襲撃します。人間陣営の生存数以下まで減らせば勝利です。', action: 'attack' },
  seer: { id: 'seer', name: '占い師', team: 'human', color: 'text-sky-300', bg: 'bg-sky-950/50', border: 'border-sky-700/50', icon: Eye, desc: '毎晩1人を占い、「人狼」か「人間」かを知ることができます。', action: 'divine' },
  knight: { id: 'knight', name: '狩人', team: 'human', color: 'text-amber-300', bg: 'bg-amber-950/50', border: 'border-amber-700/50', icon: Shield, desc: '毎晩自分以外の1人を人狼の襲撃から護衛できます。', action: 'guard' },
  medium: { id: 'medium', name: '霊媒師', team: 'human', color: 'text-purple-300', bg: 'bg-purple-950/50', border: 'border-purple-700/50', icon: BookOpen, desc: '昼の投票で処刑された人が「人狼」だったか「人間」だったか分かります。', action: null },
  madman: { id: 'madman', name: '裏切り者', team: 'wolf_side', color: 'text-orange-300', bg: 'bg-orange-950/50', border: 'border-orange-700/50', icon: UserCheck, desc: '人狼陣営の味方をする人間です。占い・霊媒では「人間」と出ます。', action: null },
};

const SKILLS = {
  // ★★★★★
  beppan: { id: 'beppan', name: '別班', stars: 5, humanOnly: false, nonWolfOnly: true, uses: 2, timing: 'night', targetMode: 'single', icon: Crosshair, desc: '【陣営変化・2回/夜】別班陣営（単独勝利）になる。護衛貫通暗殺を持つが市民陣営を撃つと自決。人狼全滅時に生存で勝利横取り。（人間側限定）' },

  // ★★★
  assassin: { id: 'assassin', name: '暗殺者', stars: 3, humanOnly: true, uses: 1, timing: 'night', targetMode: 'single', icon: Crosshair, desc: '【1回/夜】指定した1人を護衛を貫通して確実に暗殺する。（市民陣営限定）' },
  dictator: { id: 'dictator', name: '独裁者', stars: 3, humanOnly: true, uses: 1, timing: 'day', targetMode: 'single', icon: Gavel, desc: '【1回/昼】議論を強制終了し、投票なしで1人を即座に処刑する。（市民陣営限定）' },

  // ★★
  lawyer: { id: 'lawyer', name: '弁護士', stars: 2, humanOnly: false, nonWolfOnly: true, uses: 1, timing: 'post_exec', targetMode: 'none', icon: Scale, desc: '【1回/処刑後】処刑決定直後に「異議あり！」でその日の処刑を無効にする。（人間限定・裏切り者可）' },
  doctor: { id: 'doctor', name: '医者', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single', icon: HeartPulse, desc: '【1回/夜】勘で1人を指定し、その晩に襲撃か暗殺で死亡していれば翌朝蘇生させる。' },
  mimic: { id: 'mimic', name: 'モノマネ師', stars: 2, humanOnly: false, uses: 1, timing: 'post_exec', targetMode: 'none', icon: Sparkles, desc: '【1回/処刑後】昼に処刑された人のスキルカードをコピーして自分のものにする。' },
  hypnotist: { id: 'hypnotist', name: '催眠術師', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'double', icon: Repeat, desc: '【1回/夜】2人を指定し、その2人のスキルカードを強制的に入れ替える。' },
  tough_guy: { id: 'tough_guy', name: 'タフガイ', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', icon: Shield, desc: '【常時】人狼に襲撃されてもすぐには死なず、翌日の投票後に死亡する。（市民陣営限定）' },
  mayor: { id: 'mayor', name: '社長', stars: 2, humanOnly: true, uses: 0, timing: 'passive', targetMode: 'none', icon: Crown, desc: '【常時】昼の投票時、自分の投票が「2票分」としてカウントされ、同票時は自分の投票先が優先される。（市民陣営限定）' },
  thief: { id: 'thief', name: '泥棒', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'single', icon: Hand, desc: '【1回/夜】1人を指定し、その人のスキルカードを奪って自分のものにする。' },
  invisible: { id: 'invisible', name: '透明人間', stars: 2, humanOnly: false, uses: 1, timing: 'night', targetMode: 'self', icon: Eye, desc: '【1回/夜】気配を消し、その晩の襲撃・占い・暗殺・封印などあらゆる対象から外れる。' },
  bomber: { id: 'bomber', name: '爆弾魔', stars: 2, humanOnly: false, uses: 1, timing: 'death_revenge', targetMode: 'single', icon: Bomb, desc: '【死亡時】処刑または襲撃で死亡した際、指定した1人を道連れにする。' },
  jailer: { id: 'jailer', name: '看守', stars: 2, humanOnly: false, uses: 2, timing: 'night', targetMode: 'single', icon: Lock, desc: '【2回/夜】1人を指定し、その晩の役職能力およびスキル発動を完全に封じる。' },
  avenger: { id: 'avenger', name: '復讐者', stars: 2, humanOnly: false, uses: 0, timing: 'passive', targetMode: 'none', icon: Target, desc: '【常時】開始時にランダムで「宿敵」が決定。自分が死亡する前に宿敵が死亡していなければ、陣営が勝っても敗北（負け）になる。' },

  // ★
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
  if (sk.nonWolfOnly && player.role === 'werewolf') return false;
  return true;
};

const isPlayerWinStatic = (p, winner) => {
  let teamWon = false;
  if (p.skill === 'beppan') {
    teamWon = winner === 'beppan';
  } else if (ROLES[p.role]?.team === 'human') {
    teamWon = winner === 'human';
  } else {
    teamWon = winner === 'wolf';
  }
  if (p.skill === 'avenger' && !p.nemesisDeadBeforeMe) return false;
  return teamWon;
};

const saveGameHistory = async (winner, pObj, day, currentRoomId) => {
  try {
    const pArr = Object.values(pObj);
    await addDoc(collection(db, 'game_history'), {
      roomId: currentRoomId,
      winner,
      day,
      playerCount: pArr.length,
      hasBots: pArr.some((p) => p.isBot),
      players: pArr.map((p) => ({
        name: p.name,
        role: p.role,
        skill: p.skill || null,
        alive: p.alive,
        isBot: Boolean(p.isBot),
        won: isPlayerWinStatic(p, winner),
      })),
      createdAt: serverTimestamp(),
      createdAtMs: Date.now(),
    });
  } catch (e) {
    console.error('history save failed:', e);
  }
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

  // 確認モーダル用ステート
  const [confirmState, setConfirmState] = useState(null);

  // 管理者ダッシュボード用ステート
  const [showAdmin, setShowAdmin] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // サーバー時刻とのズレ補正用
  const [clockOffset, setClockOffset] = useState(0);
  const clockReqRef = useRef(null);
  const clockSyncedKeyRef = useRef('');
  const playersRef = useRef({});
  playersRef.current = room?.players || {};

  const askConfirm = (message, onConfirm) => {
    setConfirmState({ message, onConfirm });
  };

  useEffect(() => {
    setPersistence(auth, browserSessionPersistence)
      .then(() => signInAnonymously(auth))
      .catch(() => setErr('FirebaseのAuthenticationで「匿名」を有効にしてください'));
    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    if (!roomId) { setRoom(null); return; }
    return onSnapshot(doc(db, 'rooms', roomId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const req = clockReqRef.current;
        if (req && !snap.metadata.hasPendingWrites) {
          const pData = data.players?.[req.uid];
          if (pData?.clockNonce === req.nonce && pData?.clockTs?.toMillis) {
            const t1 = Date.now();
            const srvMs = pData.clockTs.toMillis();
            setClockOffset(srvMs - Math.round((req.t0 + t1) / 2));
            clockReqRef.current = null;
          }
        }
        setRoom({ id: snap.id, ...data });
        setErr('');
      } else {
        setErr('部屋が見つかりません');
        setRoomId('');
        sessionStorage.removeItem('jinroh_room');
      }
    }, () => setErr('Firestoreのルール設定を確認してください'));
  }, [roomId]);

  const isHost = room?.hostId === user?.uid;
  const isMeInRoom = Boolean(user?.uid && room?.players?.[user.uid]);

  // 部屋入室・リロード時に1回だけサーバー時刻とのズレを測定
  useEffect(() => {
    if (!roomId) {
      clockSyncedKeyRef.current = '';
      clockReqRef.current = null;
      return;
    }
    if (!user?.uid || !isMeInRoom) return;
    const key = `${roomId}:${user.uid}`;
    if (clockSyncedKeyRef.current === key) return;
    clockSyncedKeyRef.current = key;
    const nonce = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    clockReqRef.current = { nonce, t0: Date.now(), uid: user.uid };
    updateDoc(doc(db, 'rooms', roomId), {
      [`players.${user.uid}.clockTs`]: serverTimestamp(),
      [`players.${user.uid}.clockNonce`]: nonce,
    }).catch(() => {});
  }, [roomId, user?.uid, isMeInRoom]);

  // ロビーにいる間の生存通知（lastSeen）＆タブ閉じ時の自動退出＆ホストの自動クリーンアップ
  useEffect(() => {
    if (!roomId || !user?.uid || !room || room.phase !== 'lobby') return;
    const hostId = room.hostId;

    const ping = () => {
      if (playersRef.current?.[user.uid]) {
        updateDoc(doc(db, 'rooms', roomId), {
          [`players.${user.uid}.lastSeen`]: Date.now() + clockOffset,
        }).catch(() => {});
      }
    };
    ping();
    const pingTimer = setInterval(ping, 10000);

    const handleBeforeUnload = () => {
      if (hostId !== user.uid && room.phase === 'lobby') {
        updateDoc(doc(db, 'rooms', roomId), {
          [`players.${user.uid}`]: deleteField(),
        }).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    let cleanupTimer = null;
    if (isHost) {
      cleanupTimer = setInterval(() => {
        if (clockReqRef.current || clockSyncedKeyRef.current !== `${roomId}:${user.uid}`) return;
        const now = Date.now() + clockOffset;
        const updates = {};
        let hasExpired = false;
        Object.values(playersRef.current || {}).forEach((p) => {
          if (!p.isBot && p.uid !== hostId && typeof p.lastSeen === 'number' && now - p.lastSeen > 35000) {
            updates[`players.${p.uid}`] = deleteField();
            hasExpired = true;
          }
        });
        if (hasExpired) {
          updateDoc(doc(db, 'rooms', roomId), updates).catch(() => {});
        }
      }, 10000);
    }

    return () => {
      clearInterval(pingTimer);
      if (cleanupTimer) clearInterval(cleanupTimer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [roomId, user?.uid, room?.phase, room?.hostId, isHost, clockOffset]);

  // 昼タイマーのサーバー時刻同期
  const dayTimerStartedMs = room?.dayTimerStartedAt?.toMillis?.() || 0;

  useEffect(() => {
    if (room?.phase !== 'day') return;
    const calc = () => {
      const baseRem = typeof room.dayTimerRemaining === 'number' ? room.dayTimerRemaining : 180;
      if (!room.dayTimerRunning) return baseRem;
      const serverNow = Date.now() + clockOffset;
      if (dayTimerStartedMs) {
        return Math.max(0, Math.ceil((baseRem * 1000 - Math.max(0, serverNow - dayTimerStartedMs)) / 1000));
      }
      if (room.dayTimerEndAt) {
        return Math.max(0, Math.ceil((room.dayTimerEndAt - serverNow) / 1000));
      }
      return baseRem;
    };
    setSec(calc());
    if (!room.dayTimerRunning) return;
    const id = setInterval(() => setSec(calc()), 250);
    return () => clearInterval(id);
  }, [room?.phase, room?.day, room?.dayTimerRunning, dayTimerStartedMs, room?.dayTimerEndAt, room?.dayTimerRemaining, clockOffset]);

  // 夜タイマー（30秒）のサーバー時刻同期
  const nightTimerStartedMs = room?.nightTimerStartedAt?.toMillis?.() || 0;

  useEffect(() => {
    if (room?.phase !== 'night') return;
    const duration = typeof room.nightTimerDuration === 'number' ? room.nightTimerDuration : 30;
    const calc = () => {
      const serverNow = Date.now() + clockOffset;
      if (nightTimerStartedMs) {
        return Math.max(0, Math.ceil((duration * 1000 - Math.max(0, serverNow - nightTimerStartedMs)) / 1000));
      }
      if (room.nightTimerEndAt) {
        return Math.max(0, Math.ceil((room.nightTimerEndAt - serverNow) / 1000));
      }
      return duration;
    };
    setSec(calc());
    const id = setInterval(() => setSec(calc()), 250);
    return () => clearInterval(id);
  }, [room?.phase, room?.day, nightTimerStartedMs, room?.nightTimerEndAt, room?.nightTimerDuration, clockOffset]);

  useEffect(() => {
    setTarget('');
    setSkillTarget('');
    setSkillTarget2('');
  }, [room?.phase, room?.day, controlUid]);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const q = query(collection(db, 'game_history'), orderBy('createdAtMs', 'desc'), limit(100));
      const snap = await getDocs(q);
      setHistoryList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (e) {
      setErr('履歴の読み込みに失敗しました');
    }
    setHistoryLoading(false);
  };

  const activeUid = (isHost && controlUid && room?.players?.[controlUid]) ? controlUid : user?.uid;
  const me = room?.players?.[activeUid] || null;
  const players = useMemo(() => Object.values(room?.players || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)), [room]);
  const alive = useMemo(() => players.filter((p) => p.alive), [players]);
  const dead = useMemo(() => players.filter((p) => !p.alive), [players]);

  const toggleDayTimer = async () => {
    if (!isHost) return;
    const serverNow = Date.now() + clockOffset;
    const baseRem = typeof room.dayTimerRemaining === 'number' ? room.dayTimerRemaining : 180;
    if (room.dayTimerRunning) {
      const rem = dayTimerStartedMs
        ? Math.max(0, Math.ceil((baseRem * 1000 - Math.max(0, serverNow - dayTimerStartedMs)) / 1000))
        : sec;
      await updateDoc(doc(db, 'rooms', roomId), {
        dayTimerRunning: false,
        dayTimerRemaining: rem,
        dayTimerStartedAt: null,
        dayTimerEndAt: null,
      });
    } else {
      if (baseRem <= 0) return;
      await updateDoc(doc(db, 'rooms', roomId), {
        dayTimerRunning: true,
        dayTimerRemaining: baseRem,
        dayTimerStartedAt: serverTimestamp(),
        dayTimerEndAt: serverNow + baseRem * 1000,
      });
    }
  };

  const addDayTimerSec = async (delta) => {
    if (!isHost) return;
    const serverNow = Date.now() + clockOffset;
    const baseRem = typeof room.dayTimerRemaining === 'number' ? room.dayTimerRemaining : 180;
    const currentRem = room.dayTimerRunning && dayTimerStartedMs
      ? Math.max(0, Math.ceil((baseRem * 1000 - Math.max(0, serverNow - dayTimerStartedMs)) / 1000))
      : (room.dayTimerRunning && room.dayTimerEndAt
        ? Math.max(0, Math.ceil((room.dayTimerEndAt - serverNow) / 1000))
        : baseRem);
    const nextRem = Math.max(0, currentRem + delta);
    if (room.dayTimerRunning) {
      await updateDoc(doc(db, 'rooms', roomId), {
        dayTimerRemaining: nextRem,
        dayTimerStartedAt: serverTimestamp(),
        dayTimerEndAt: serverNow + nextRem * 1000,
      });
    } else {
      await updateDoc(doc(db, 'rooms', roomId), {
        dayTimerRemaining: nextRem,
      });
    }
  };

  const resetDayTimer = async () => {
    if (!isHost) return;
    await updateDoc(doc(db, 'rooms', roomId), {
      dayTimerRunning: false,
      dayTimerRemaining: 180,
      dayTimerStartedAt: null,
      dayTimerEndAt: null,
    });
  };

  const createRoom = async () => {
    if (!name.trim()) return setErr('ニックネームを入力してください');
    if (!user) return;
    setLoading(true); setErr('');
    localStorage.setItem('jinroh_name', name.trim());
    try {
      const code = genCode();
      await setDoc(doc(db, 'rooms', code), {
        hostId: user.uid, phase: 'lobby', day: 1,
        dayTimerRunning: false, dayTimerRemaining: 180, dayTimerStartedAt: null, dayTimerEndAt: null,
        nightTimerStartedAt: null, nightTimerDuration: 30, nightTimerEndAt: null,
        roleConfig: { werewolf: 1, seer: 1, knight: 1, medium: 0, madman: 0 },
        allowConsecutiveGuard: false,
        showVoteCounts: true,
        firstDaySeerMode: 'white',
        skillsEnabled: true,
        enabledSkills: ALL_SKILL_KEYS,
        players: {
          [user.uid]: {
            uid: user.uid, name: name.trim(), isBot: false, alive: true, role: null, skill: null, skillUses: 0,
            nemesisUid: null, nemesisDeadBeforeMe: false, bossUid: null, toughPending: false, lastGuardedUid: null,
            ready: false, joinedAt: Date.now(), lastSeen: Date.now() + clockOffset,
          },
        },
        votes: {}, pendingVoteSummary: null, pendingMayorTieBreak: '', nightActions: {}, nightSkillActions: {}, nightReady: {},
        divineResults: {}, mediumResults: [],
        privateLogs: {}, publicAnnouncements: [], gameLogs: [],
        pendingExecUid: null, pendingBombUid: null, pendingBombNext: null,
        cursedWolfUid: null, lastNightSummary: '', lastExecuted: null, winner: null, createdAt: serverTimestamp(),
      });
      setRoomId(code); sessionStorage.setItem('jinroh_room', code);
    } catch { setErr('部屋の作成に失敗しました'); }
    setLoading(false);
  };

  const joinRoom = async () => {
    if (name.trim() === 'admin=stats' && codeIn === '2318') {
      setErr('');
      setShowAdmin(true);
      loadHistory();
      return;
    }

    const trimmedName = name.trim();
    if (!trimmedName) return setErr('ニックネームを入力してください');
    if (codeIn.length !== 4) return setErr('4桁の部屋番号を入力してください');
    if (!user) return;
    setLoading(true); setErr('');
    localStorage.setItem('jinroh_name', trimmedName);
    try {
      const ref = doc(db, 'rooms', codeIn);
      const snap = await getDoc(ref);
      if (!snap.exists()) { setErr('その部屋番号は存在しません'); setLoading(false); return; }
      const d = snap.data();

      // すでに同じUIDで参加している場合はそのまま復帰
      if (d.players?.[user.uid]) {
        setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
        setLoading(false);
        return;
      }

      // 同じ名前の既存プレイヤー（非Bot）がいる場合はデータごと引き継いで復帰
      const existingSameName = Object.values(d.players || {}).find(
        (p) => !p.isBot && p.name === trimmedName
      );

      if (existingSameName) {
        const oldUid = existingSameName.uid;
        const newUid = user.uid;
        const { clockTs: _cTs, clockNonce: _cNonce, ...restExisting } = existingSameName;
        const nextPlayers = { ...(d.players || {}) };
        delete nextPlayers[oldUid];
        nextPlayers[newUid] = { ...restExisting, uid: newUid, lastSeen: Date.now() + clockOffset };

        // 宿敵・社長・前夜護衛などの参照UIDも書き換える
        Object.values(nextPlayers).forEach((p) => {
          if (p.nemesisUid === oldUid) nextPlayers[p.uid] = { ...nextPlayers[p.uid], nemesisUid: newUid };
          if (p.bossUid === oldUid) nextPlayers[p.uid] = { ...nextPlayers[p.uid], bossUid: newUid };
          if (p.lastGuardedUid === oldUid) nextPlayers[p.uid] = { ...nextPlayers[p.uid], lastGuardedUid: newUid };
        });

        // 投票の引き継ぎ
        const nextVotes = {};
        Object.entries(d.votes || {}).forEach(([k, v]) => {
          nextVotes[k === oldUid ? newUid : k] = v === oldUid ? newUid : v;
        });

        // 夜の役職行動の引き継ぎ
        const nextNightActions = {};
        Object.entries(d.nightActions || {}).forEach(([k, v]) => {
          const nk = k === oldUid ? newUid : k;
          nextNightActions[nk] = {
            ...v,
            uid: v.uid === oldUid ? newUid : v.uid,
            target: v.target === oldUid ? newUid : v.target,
          };
        });

        // 夜のスキル行動の引き継ぎ
        const nextNightSkillActions = {};
        Object.entries(d.nightSkillActions || {}).forEach(([k, v]) => {
          const nk = k === oldUid ? newUid : k;
          nextNightSkillActions[nk] = {
            ...v,
            uid: v.uid === oldUid ? newUid : v.uid,
            target: v.target === oldUid ? newUid : v.target,
            target2: v.target2 === oldUid ? newUid : v.target2,
          };
        });

        // 夜の完了状態の引き継ぎ
        const nextNightReady = {};
        Object.entries(d.nightReady || {}).forEach(([k, v]) => {
          nextNightReady[k === oldUid ? newUid : k] = v;
        });

        // 占い結果・秘匿ログの引き継ぎ
        const nextDivine = { ...(d.divineResults || {}) };
        if (nextDivine[oldUid]) {
          nextDivine[newUid] = nextDivine[oldUid];
          delete nextDivine[oldUid];
        }
        const nextPrivateLogs = { ...(d.privateLogs || {}) };
        if (nextPrivateLogs[oldUid]) {
          nextPrivateLogs[newUid] = nextPrivateLogs[oldUid];
          delete nextPrivateLogs[oldUid];
        }

        const updates = {
          players: nextPlayers,
          votes: nextVotes,
          nightActions: nextNightActions,
          nightSkillActions: nextNightSkillActions,
          nightReady: nextNightReady,
          divineResults: nextDivine,
          privateLogs: nextPrivateLogs,
        };
        if (d.hostId === oldUid) updates.hostId = newUid;
        if (d.pendingExecUid === oldUid) updates.pendingExecUid = newUid;
        if (d.pendingBombUid === oldUid) updates.pendingBombUid = newUid;
        if (d.cursedWolfUid === oldUid) updates.cursedWolfUid = newUid;

        await updateDoc(ref, updates);
        setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
        setLoading(false);
        return;
      }

      if (d.phase !== 'lobby') {
        setErr('すでにゲームが進行中です（途中復帰は同じ名前で入力してください）');
        setLoading(false);
        return;
      }

      await updateDoc(ref, {
        [`players.${user.uid}`]: {
          uid: user.uid, name: trimmedName, isBot: false, alive: true, role: null, skill: null, skillUses: 0,
          nemesisUid: null, nemesisDeadBeforeMe: false, bossUid: null, toughPending: false, lastGuardedUid: null,
          ready: false, joinedAt: Date.now(), lastSeen: Date.now() + clockOffset,
        },
      });
      setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
    } catch { setErr('入室に失敗しました'); }
    setLoading(false);
  };

  const leaveLobby = async () => {
    if (room?.phase === 'lobby' && user && room.hostId !== user.uid) {
      await updateDoc(doc(db, 'rooms', roomId), {
        [`players.${user.uid}`]: deleteField(),
      }).catch(() => {});
    }
    setRoomId('');
    sessionStorage.removeItem('jinroh_room');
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
        skillUses: 0, nemesisUid: null, nemesisDeadBeforeMe: false, bossUid: null, toughPending: false, lastGuardedUid: null,
        ready: true, joinedAt: Date.now() + i,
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

  const removePlayer = async (targetUid) => {
    if (!isHost || targetUid === user?.uid) return;
    const nextPlayers = { ...(room.players || {}) };
    delete nextPlayers[targetUid];
    if (controlUid === targetUid) setControlUid('');
    await updateDoc(doc(db, 'rooms', roomId), { players: nextPlayers });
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
      const n = players.length;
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
      // ★2を優先的に補充し、それでも足りなければ有効なpool全体から補充
      const star2Pool = shuffle(pool.filter((k) => SKILLS[k]?.stars === 2 && !finalDeck.includes(k)));
      for (const k of star2Pool) {
        if (finalDeck.length >= n) break;
        finalDeck.push(k);
      }
      const otherPool = shuffle(pool.filter((k) => !finalDeck.includes(k)));
      for (const k of otherPool) {
        if (finalDeck.length >= n) break;
        finalDeck.push(k);
      }

      const playerOrder = shuffle(players.map((_, i) => i));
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

      // それでもスキルが割り当てられていないプレイヤーがいる場合（★1全削除などで不足した時）は
      // 条件に合うスキルをプール全体から重複許可で埋める
      playerOrder.forEach((pIdx) => {
        if (assignedSkills[pIdx] !== null) return;
        const rKey = shuffledRoles[pIdx];
        const validSkills = pool.filter((k) => {
          const sk = SKILLS[k];
          if (sk.humanOnly && ROLES[rKey].team !== 'human') return false;
          if (sk.nonWolfOnly && ROLES[rKey].team === 'wolf') return false;
          return true;
        });
        if (validSkills.length > 0) {
          assignedSkills[pIdx] = pickRandom(validSkills);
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

    const initDivine = {};
    if (room.firstDaySeerMode !== 'free') {
      const seers = Object.values(nextPlayers).filter((p) => p.role === 'seer');
      seers.forEach((s) => {
        const whiteCands = Object.values(nextPlayers).filter(
          (o) => o.uid !== s.uid && o.role !== 'werewolf'
        );
        if (whiteCands.length > 0) {
          const picked = pickRandom(whiteCands);
          initDivine[s.uid] = { 0: { targetName: `${picked.name}（初日確定白）`, isWolf: false } };
          initLogs.push(`🔮 占い師 ${s.name} に初日確定白（${picked.name}）が通知された`);
        }
      });
    }

    await updateDoc(doc(db, 'rooms', roomId), {
      phase: 'role_check', day: 1,
      dayTimerRunning: false, dayTimerRemaining: 180, dayTimerStartedAt: null, dayTimerEndAt: null,
      nightTimerStartedAt: null, nightTimerDuration: 30, nightTimerEndAt: null,
      players: nextPlayers, votes: {}, pendingVoteSummary: null, pendingMayorTieBreak: '',
      nightActions: {}, nightSkillActions: {}, nightReady: {},
      divineResults: initDivine, mediumResults: [], privateLogs: {}, publicAnnouncements: [],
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
      const nextReady = { ...(room.nightReady || {}) };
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
        nextReady[bot.uid] = true;
      });
      await updateDoc(doc(db, 'rooms', roomId), { nightActions: nextRoleActs, nightSkillActions: nextSkillActs, nightReady: nextReady });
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
        publicAnnouncements: [note], pendingBombUid: skillTarget, pendingBombNext: 'night',
        dayTimerRunning: false, dayTimerStartedAt: null, dayTimerEndAt: null, phase: 'bomb_revenge',
      });
      return;
    }

    const win = checkWin(nextPlayers);
    if (win) await saveGameHistory(win, nextPlayers, room.day, roomId);
    const serverNow = Date.now() + clockOffset;
    await updateDoc(doc(db, 'rooms', roomId), win
      ? { players: nextPlayers, lastExecuted: ep?.name || '', mediumResults: med, gameLogs: nextLogs, publicAnnouncements: [note], winner: win, dayTimerRunning: false, dayTimerStartedAt: null, dayTimerEndAt: null, phase: 'result' }
      : {
          players: nextPlayers, lastExecuted: ep?.name || '', mediumResults: med, gameLogs: nextLogs, publicAnnouncements: [note],
          nightActions: {}, nightSkillActions: {}, nightReady: {}, cursedWolfUid: null,
          dayTimerRunning: false, dayTimerStartedAt: null, dayTimerEndAt: null,
          nightTimerStartedAt: serverTimestamp(), nightTimerDuration: 30, nightTimerEndAt: serverNow + 30000,
          phase: 'night',
        }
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

    const voteSummary = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([uid, count]) => ({ uid, name: room.players[uid]?.name || '不明', count }));

    let max = 0, cands = [];
    Object.entries(counts).forEach(([u, c]) => {
      if (c > max) { max = c; cands = [u]; }
      else if (c === max) cands.push(u);
    });

    let execUid = null;
    let mayorTieBreakMsg = '';

    if (cands.length > 1) {
      const mayorPlayer = alive.find((p) => p.skill === 'mayor' && canUseSkill(p));
      const mayorVoteTarget = mayorPlayer ? mergedVotes[mayorPlayer.uid] : null;
      if (mayorVoteTarget && cands.includes(mayorVoteTarget)) {
        execUid = mayorVoteTarget;
        mayorTieBreakMsg = `👑 同票のため、社長の投票先（${room.players[execUid]?.name}）が優先的に処刑対象となりました！`;
      } else {
        execUid = pickRandom(cands);
      }
    } else {
      execUid = cands[0] || alive[0]?.uid;
    }

    const initialVoteLogs = [];
    if (room.showVoteCounts !== false && voteSummary.length > 0) {
      initialVoteLogs.push(`📊 投票結果：${voteSummary.map((v) => `${v.name} ${v.count}票`).join(' / ')}`);
    }
    if (mayorTieBreakMsg) {
      initialVoteLogs.push(mayorTieBreakMsg);
    }

    const hasPostExecSkill = alive.some((p) => (p.skill === 'lawyer' || p.skill === 'mimic') && canUseSkill(p) && p.skillUses > 0 && p.uid !== execUid);
    if (hasPostExecSkill && execUid) {
      await updateDoc(doc(db, 'rooms', roomId), {
        votes: mergedVotes,
        pendingVoteSummary: voteSummary,
        pendingMayorTieBreak: mayorTieBreakMsg,
        pendingVoteLogs: initialVoteLogs,
        pendingExecUid: execUid,
        lawyerUsedThisTurn: false,
        mimicUsedThisTurn: false,
        phase: 'post_exec',
      });
    } else {
      await finalizeExecution(execUid, false, null, [], initialVoteLogs, voteSummary, mayorTieBreakMsg);
    }
  };

  const finalizeExecution = async (execUid, savedByLawyer, customPlayers = null, extraNotes = [], overrideVoteLogs = null, overrideVoteSummary = null, overrideMayorMsg = null) => {
    const nextPlayers = customPlayers ? { ...customPlayers } : { ...room.players };
    const nextPrivateLogs = { ...(room.privateLogs || {}) };
    const notes = [...extraNotes];
    const med = [...(room.mediumResults || [])];
    const logEntries = [...(overrideVoteLogs || room.pendingVoteLogs || [])];
    const voteSummary = overrideVoteSummary ?? room.pendingVoteSummary;
    const mayorMsg = overrideMayorMsg ?? room.pendingMayorTieBreak;
    let lastExecName = '';

    if (room.showVoteCounts !== false && Array.isArray(voteSummary) && voteSummary.length > 0) {
      notes.push(`📊 投票結果：${voteSummary.map((v) => `${v.name} ${v.count}票`).join(' / ')}`);
    }
    if (mayorMsg) {
      notes.push(mayorMsg);
    }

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
        pendingVoteLogs: [], pendingVoteSummary: null, pendingMayorTieBreak: '', cursedWolfUid: null, phase: 'bomb_revenge',
      });
      return;
    }

    const win = checkWin(nextPlayers);
    if (win) await saveGameHistory(win, nextPlayers, room.day, roomId);
    const serverNow = Date.now() + clockOffset;
    await updateDoc(doc(db, 'rooms', roomId), win
      ? { players: nextPlayers, privateLogs: nextPrivateLogs, lastExecuted: lastExecName, mediumResults: med, gameLogs: nextLogs, publicAnnouncements: notes, pendingVoteLogs: [], pendingVoteSummary: null, pendingMayorTieBreak: '', winner: win, cursedWolfUid: null, phase: 'result' }
      : {
          players: nextPlayers, privateLogs: nextPrivateLogs, lastExecuted: lastExecName, mediumResults: med, gameLogs: nextLogs,
          publicAnnouncements: notes, pendingVoteLogs: [], pendingVoteSummary: null, pendingMayorTieBreak: '',
          nightActions: {}, nightSkillActions: {}, nightReady: {}, cursedWolfUid: null,
          nightTimerStartedAt: serverTimestamp(), nightTimerDuration: 30, nightTimerEndAt: serverNow + 30000,
          phase: 'night',
        }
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
      const isUsableNow = copiedSkill ? canUseSkill({ role: me.role, skill: copiedSkill }) : false;
      const msg = copiedSkill
        ? `✨ モノマネ師の能力で処刑された ${execPlayer.name} のスキル「${SKILLS[copiedSkill].name}」をコピーしました！${!isUsableNow ? '（※現在の陣営では発動できません）' : ''}`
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
      await saveGameHistory(win, nextPlayers, room.day, roomId);
      await updateDoc(doc(db, 'rooms', roomId), {
        players: nextPlayers, publicAnnouncements: notes, gameLogs: nextLogs, pendingBombUid: null,
        nightTimerStartedAt: null, nightTimerEndAt: null, winner: win, phase: 'result',
      });
    } else if (nextPhase === 'day') {
      await updateDoc(doc(db, 'rooms', roomId), {
        players: nextPlayers, publicAnnouncements: notes, gameLogs: nextLogs, pendingBombUid: null,
        day: (room.day || 1) + 1, dayTimerRunning: false, dayTimerRemaining: 180, dayTimerStartedAt: null, dayTimerEndAt: null,
        nightTimerStartedAt: null, nightTimerEndAt: null,
        votes: {}, nightActions: {}, nightSkillActions: {}, nightReady: {}, phase: 'day',
      });
    } else {
      const serverNow = Date.now() + clockOffset;
      await updateDoc(doc(db, 'rooms', roomId), {
        players: nextPlayers, publicAnnouncements: notes, gameLogs: nextLogs, pendingBombUid: null,
        nightActions: {}, nightSkillActions: {}, nightReady: {},
        nightTimerStartedAt: serverTimestamp(), nightTimerDuration: 30, nightTimerEndAt: serverNow + 30000,
        phase: 'night',
      });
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

    const invisibleUids = new Set();
    Object.values(skillActs).forEach((sa) => {
      if (sa.skill === 'invisible' && nextPlayers[sa.uid]?.alive && canUseSkill(nextPlayers[sa.uid])) {
        invisibleUids.add(sa.uid);
        nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: Math.max(0, nextPlayers[sa.uid].skillUses - 1) };
        addPrivate(sa.uid, `👻 ${room.day}日目夜：透明人間を発動し、あらゆる対象から外れました。`);
        nightLogEntries.push(`👻 ${nextPlayers[sa.uid]?.name} が【透明人間】を発動`);
      }
    });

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

    const deadTonight = new Set();
    let bombVictimUid = null;

    // 生存中の人狼のうち1人でも看守に拘束されたら襲撃を確実に阻止
    const anyWolfJailed = Object.values(nextPlayers).some(
      (p) => p.alive && p.role === 'werewolf' && jailedUids.has(p.uid)
    );
    const validWolfActs = Object.values(roleActs).filter((ra) => ra.action === 'attack' && !jailedUids.has(ra.uid) && nextPlayers[ra.uid]?.alive);
    const wolfAct = validWolfActs.pop();
    if (wolfAct?.target) {
      const vp = nextPlayers[wolfAct.target];
      nightLogEntries.push(`🐺 人狼陣営（代表:${nextPlayers[wolfAct.uid]?.name}）が ${vp?.name} を襲撃`);
      if (anyWolfJailed) {
        nightLogEntries.push(`🔒 人狼が看守に拘束されたため、今晩の襲撃は阻止された！`);
      } else if (!invisibleUids.has(wolfAct.target) && !guardedUids.has(wolfAct.target) && vp?.alive) {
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

    Object.values(skillActs).forEach((sa) => {
      if (jailedUids.has(sa.uid) || !nextPlayers[sa.uid]?.alive || !canUseSkill(nextPlayers[sa.uid])) return;
      if (sa.skill === 'thief' && sa.target && !invisibleUids.has(sa.target)) {
        const tp = nextPlayers[sa.target];
        if (tp?.alive && tp.skill) {
          const stolen = tp.skill;
          const stolenUses = tp.skillUses;
          nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skill: stolen, skillUses: stolenUses };
          nextPlayers[sa.target] = { ...tp, skill: null, skillUses: 0 };
          const usable = canUseSkill({ role: nextPlayers[sa.uid].role, skill: stolen });
          addPrivate(sa.uid, `🕵️ ${tp.name} からスキル「${SKILLS[stolen].name}」を盗みました！${!usable ? '（※現在の陣営では発動不可）' : ''}`);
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
          // 入れ替え前に両者のスキルと残回数を取得（自分が含まれる場合は催眠術師スキルを使用済みにする）
          const s1 = p1.skill;
          const u1 = p1.uid === sa.uid ? 0 : p1.skillUses;
          const s2 = p2.skill;
          const u2 = p2.uid === sa.uid ? 0 : p2.skillUses;

          nextPlayers[p1.uid] = { ...p1, skill: s2, skillUses: u2 };
          nextPlayers[p2.uid] = { ...p2, skill: s1, skillUses: u1 };

          // 催眠術師自身が交換対象に含まれていない場合のみ、催眠術師本人の残回数を0にする
          if (sa.uid !== p1.uid && sa.uid !== p2.uid && nextPlayers[sa.uid]) {
            nextPlayers[sa.uid] = { ...nextPlayers[sa.uid], skillUses: 0 };
          }

          const u1Ok = s2 ? canUseSkill({ role: p1.role, skill: s2 }) : true;
          const u2Ok = s1 ? canUseSkill({ role: p2.role, skill: s1 }) : true;
          addPrivate(p1.uid, `🌀 催眠術師によりスキルが入れ替わりました！現在のスキル：${s2 ? SKILLS[s2].name : 'なし'}${!u1Ok ? '（※現在の陣営では発動不可）' : ''}`);
          addPrivate(p2.uid, `🌀 催眠術師によりスキルが入れ替わりました！現在のスキル：${s1 ? SKILLS[s1].name : 'なし'}${!u2Ok ? '（※現在の陣営では発動不可）' : ''}`);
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
        pendingBombUid: bombVictimUid, pendingBombNext: 'day',
        nightTimerStartedAt: null, nightTimerEndAt: null, phase: 'bomb_revenge',
      });
      return;
    }

    const win = checkWin(nextPlayers);
    if (win) await saveGameHistory(win, nextPlayers, room.day, roomId);
    await updateDoc(doc(db, 'rooms', roomId), win
      ? {
          players: nextPlayers, divineResults: nextDivine, privateLogs: nextPrivateLogs, gameLogs: nextLogs,
          lastNightSummary: summary, publicAnnouncements: announcements,
          nightTimerStartedAt: null, nightTimerEndAt: null, winner: win, phase: 'result',
        }
      : {
          players: nextPlayers, divineResults: nextDivine, privateLogs: nextPrivateLogs, gameLogs: nextLogs,
          lastNightSummary: summary, publicAnnouncements: announcements, cursedWolfUid: nextCursedWolf,
          day: (room.day || 1) + 1, dayTimerRunning: false, dayTimerRemaining: 180, dayTimerStartedAt: null, dayTimerEndAt: null,
          nightTimerStartedAt: null, nightTimerEndAt: null,
          votes: {}, nightActions: {}, nightSkillActions: {}, nightReady: {}, phase: 'day',
        }
    );
  };

  const backLobby = () => {
    const rp = {};
    players.forEach((p) => {
      rp[p.uid] = {
        ...p, alive: true, role: null, skill: null, skillUses: 0, nemesisUid: null, nemesisDeadBeforeMe: false,
        bossUid: null, toughPending: false, lastGuardedUid: null, ready: p.isBot ? true : false, lastSeen: Date.now() + clockOffset,
      };
    });
    setControlUid('');
    updateDoc(doc(db, 'rooms', roomId), {
      phase: 'lobby', day: 1,
      dayTimerRunning: false, dayTimerRemaining: 180, dayTimerStartedAt: null, dayTimerEndAt: null,
      nightTimerStartedAt: null, nightTimerDuration: 30, nightTimerEndAt: null,
      players: rp, votes: {}, pendingVoteSummary: null, pendingMayorTieBreak: '',
      nightActions: {}, nightSkillActions: {}, nightReady: {},
      divineResults: {}, mediumResults: [], privateLogs: {}, publicAnnouncements: [], gameLogs: [],
      pendingExecUid: null, pendingBombUid: null, pendingVoteLogs: [], cursedWolfUid: null, lastNightSummary: '', lastExecuted: null, winner: null,
    });
    setMemos({});
  };

  // --- 確認モーダル（はい / いいえ） ---
  const renderConfirmModal = () => {
    if (!confirmState) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
        <div className="w-full max-w-xs bg-stone-950 border-2 border-amber-600/70 rounded-2xl p-5 space-y-4 text-center shadow-2xl">
          <div className="font-serif font-bold text-base text-amber-200 leading-relaxed">{confirmState.message}</div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setConfirmState(null)}
              className="py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 font-bold text-sm"
            >
              いいえ
            </button>
            <button
              onClick={() => {
                const fn = confirmState.onConfirm;
                setConfirmState(null);
                fn();
              }}
              className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-extrabold text-sm"
            >
              はい
            </button>
          </div>
        </div>
      </div>
    );
  };

  // --- 0. 管理者ダッシュボード（隠し画面） ---
  if (showAdmin) {
    const totalGames = historyList.length;
    const humanWins = historyList.filter((h) => h.winner === 'human').length;
    const wolfWins = historyList.filter((h) => h.winner === 'wolf').length;
    const beppanWins = historyList.filter((h) => h.winner === 'beppan').length;
    const pct = (n) => (totalGames ? Math.round((n / totalGames) * 100) : 0);

    const skillStats = {};
    historyList.forEach((h) => {
      (h.players || []).forEach((p) => {
        if (!p.skill) return;
        if (!skillStats[p.skill]) skillStats[p.skill] = { picks: 0, wins: 0 };
        skillStats[p.skill].picks += 1;
        if (p.won) skillStats[p.skill].wins += 1;
      });
    });
    const sortedSkills = Object.entries(skillStats).sort((a, b) => b[1].picks - a[1].picks);

    return (
      <WolfBackdrop mode="top">
        <div className="p-4 pb-16">
          <div className="max-w-md mx-auto space-y-4">
            <div className="flex items-center justify-between bg-stone-950/90 border border-amber-700/60 rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="font-serif font-bold text-amber-200 text-sm">管理者ダッシュボード</div>
                  <div className="text-[11px] text-stone-400">カオス人狼 戦績・履歴（直近100件）</div>
                </div>
              </div>
              <button onClick={() => setShowAdmin(false)} className="px-3 py-1.5 rounded-xl bg-stone-900 border border-stone-700 text-xs font-bold flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" />戻る
              </button>
            </div>

            {historyLoading ? (
              <div className="p-8 text-center text-sm text-stone-400">読み込み中…</div>
            ) : (
              <>
                <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-stone-400 font-bold">総プレイ回数</span>
                    <span className="text-2xl font-mono font-black text-amber-300">{totalGames} 回</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-800/50">
                      <div className="text-emerald-300 font-bold">人間陣営</div>
                      <div className="text-lg font-mono font-black text-emerald-200">{pct(humanWins)}%</div>
                      <div className="text-[10px] text-stone-400">{humanWins}勝</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-800/50">
                      <div className="text-red-400 font-bold">人狼陣営</div>
                      <div className="text-lg font-mono font-black text-red-200">{pct(wolfWins)}%</div>
                      <div className="text-[10px] text-stone-400">{wolfWins}勝</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-700/50">
                      <div className="text-amber-300 font-bold">別班単独</div>
                      <div className="text-lg font-mono font-black text-amber-200">{pct(beppanWins)}%</div>
                      <div className="text-[10px] text-stone-400">{beppanWins}勝</div>
                    </div>
                  </div>
                </div>

                {sortedSkills.length > 0 && (
                  <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-2">
                    <div className="font-serif font-bold text-sm text-amber-200">スキル別 勝率ランキング</div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {sortedSkills.map(([sk, st]) => {
                        const rate = Math.round((st.wins / st.picks) * 100);
                        return (
                          <div key={sk} className="flex items-center justify-between p-2 rounded-lg bg-black/60 border border-stone-800/80 text-xs">
                            <span className="font-bold text-stone-200">{SKILLS[sk]?.name || sk}</span>
                            <span className="font-mono text-amber-300">{rate}% <span className="text-stone-500">({st.wins}/{st.picks})</span></span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-2">
                  <div className="font-serif font-bold text-sm text-amber-200">対戦履歴一覧</div>
                  {historyList.length === 0 ? (
                    <div className="text-xs text-stone-500 py-4 text-center">まだ記録された対戦がありません</div>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                      {historyList.map((h) => {
                        const dateStr = h.createdAtMs ? new Date(h.createdAtMs).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
                        const winLabel = h.winner === 'beppan' ? '別班' : h.winner === 'human' ? '人間' : '人狼';
                        const winColor = h.winner === 'beppan' ? 'text-amber-300' : h.winner === 'human' ? 'text-emerald-300' : 'text-red-400';
                        return (
                          <div key={h.id} className="p-3 rounded-xl bg-black/60 border border-stone-800 text-xs space-y-1">
                            <div className="flex items-center justify-between font-bold">
                              <span className={winColor}>🏆 {winLabel}勝利</span>
                              <span className="text-stone-400 font-normal">{dateStr} / {h.playerCount}人 / {h.day}日目決着</span>
                            </div>
                            <div className="text-[11px] text-stone-400 leading-relaxed">
                              {(h.players || []).map((p, idx) => (
                                <span key={idx} className="inline-block mr-2">
                                  {p.won ? '○' : '×'}{p.name}({ROLES[p.role]?.name}{p.skill ? `/${SKILLS[p.skill]?.name}` : ''})
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </WolfBackdrop>
    );
  }

  // --- 1. トップ画面 ---
  if (!roomId || !room) {
    return (
      <WolfBackdrop mode="top">
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-md space-y-6">
            <div className="text-center space-y-3">
              <div className="inline-flex w-20 h-20 items-center justify-center rounded-full bg-gradient-to-b from-red-900/60 to-black border-2 border-amber-500/50 shadow-[0_0_30px_rgba(220,38,38,0.35)]">
                <Moon className="w-10 h-10 text-amber-300" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] tracking-[0.35em] text-amber-500/80 font-semibold uppercase">Chaos Werewolf · Skill Edition</p>
                <h1 className="text-4xl font-black tracking-wider font-serif bg-gradient-to-b from-amber-200 via-amber-400 to-red-500 bg-clip-text text-transparent drop-shadow">
                  カオス人狼
                </h1>
                <p className="text-xs text-stone-400">全18種の秘術カード × 疑心暗鬼の心理戦</p>
              </div>
            </div>
            {err && <div className="p-3 rounded-xl bg-red-950/80 border border-red-700/60 text-red-200 text-sm flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{err}</div>}
            <div className="bg-stone-950/85 backdrop-blur border border-amber-900/50 rounded-2xl p-6 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.7)]">
              <input type="text" maxLength={20} placeholder="村人としての名前を入力" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/70 border border-stone-700 focus:border-amber-500 outline-none text-stone-100 placeholder-stone-500" />
              <button onClick={createRoom} disabled={loading || !user} className="w-full py-3.5 rounded-xl bg-gradient-to-r from-red-900 via-red-800 to-red-900 hover:from-red-800 hover:to-red-800 border border-amber-500/40 font-serif font-bold tracking-wider text-amber-100 shadow-lg flex items-center justify-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-300" />新たな村を建てる（ホスト）
              </button>
              <div className="flex items-center gap-2 py-1">
                <div className="h-px flex-1 bg-stone-800" />
                <span className="text-[11px] text-stone-500">または招待コードで入村</span>
                <div className="h-px flex-1 bg-stone-800" />
              </div>
              <div className="flex gap-2 w-full">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="0000"
                  value={codeIn}
                  onChange={(e) => setCodeIn(e.target.value.replace(/\D/g, ''))}
                  className="flex-1 min-w-0 px-3 py-3 rounded-xl bg-black/70 border border-stone-700 focus:border-amber-500 outline-none text-center font-mono text-xl tracking-[0.25em] text-amber-300"
                />
                <button
                  onClick={joinRoom}
                  disabled={loading || !user}
                  className="shrink-0 whitespace-nowrap px-5 py-3 rounded-xl bg-amber-700 hover:bg-amber-600 border border-amber-400/40 font-serif font-bold text-stone-950"
                >
                  入村
                </button>
              </div>
            </div>
          </div>
        </div>
      </WolfBackdrop>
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
                <div className="text-[11px] text-amber-500/80 tracking-widest">村の合言葉（部屋番号）</div>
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
              <div className="font-serif font-bold text-sm text-amber-200">集まった村人 ({players.length}人 {botCount > 0 && `/ Bot ${botCount}人`})</div>
              {isHost && (
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => addBots(1)} className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-amber-700/40 text-amber-300 text-xs font-bold flex items-center gap-1">
                    <UserPlus className="w-3.5 h-3.5" />＋Bot 1人
                  </button>
                  {players.length < 17 && (
                    <button onClick={() => addBots(17 - players.length)} className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-purple-700/50 text-purple-300 text-xs font-bold flex items-center gap-1">
                      <Bot className="w-3.5 h-3.5" />17人までBot補充
                    </button>
                  )}
                  {botCount > 0 && (
                    <button onClick={removeAllBots} className="px-2.5 py-1.5 rounded-lg bg-red-950/60 border border-red-800/60 text-red-300 text-xs font-bold flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" />Bot全削除
                    </button>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {players.map((p) => (
                  <div key={p.uid} className="px-3 py-2 rounded-xl bg-black/60 border border-stone-800 flex items-center justify-between gap-1 text-sm">
                    <span className="truncate text-stone-200">{p.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {p.uid === room.hostId && <Crown className="w-4 h-4 text-amber-400" />}
                      {isHost && p.uid !== room.hostId && (
                        <button
                          onClick={() => askConfirm(`${p.name} を部屋から退出させますか？`, () => removePlayer(p.uid))}
                          className="p-1 rounded-lg bg-red-950/60 hover:bg-red-900 border border-red-800/60 text-red-300"
                          title="退出させる"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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

              <div className="flex items-center justify-between pt-2 border-t border-stone-800">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Shield className="w-4 h-4" />狩人の連続ガード
                </div>
                {isHost ? (
                  <button
                    onClick={() => updateDoc(doc(db, 'rooms', roomId), { allowConsecutiveGuard: !room.allowConsecutiveGuard })}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border ${room.allowConsecutiveGuard ? 'bg-emerald-900/60 border-emerald-500/60 text-emerald-200' : 'bg-stone-900 border-stone-700 text-stone-300'}`}
                  >
                    {room.allowConsecutiveGuard ? '連続可' : '連続禁止'}
                  </button>
                ) : (
                  <span className="text-xs font-bold text-stone-300">{room.allowConsecutiveGuard ? '連続可' : '連続禁止'}</span>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-stone-800">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <BarChart3 className="w-4 h-4" />処刑決定時の投票数表示
                </div>
                {isHost ? (
                  <button
                    onClick={() => updateDoc(doc(db, 'rooms', roomId), { showVoteCounts: !(room.showVoteCounts !== false) })}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border ${room.showVoteCounts !== false ? 'bg-emerald-900/60 border-emerald-500/60 text-emerald-200' : 'bg-stone-900 border-stone-700 text-stone-300'}`}
                  >
                    {room.showVoteCounts !== false ? '表示' : '非表示'}
                  </button>
                ) : (
                  <span className="text-xs font-bold text-stone-300">{room.showVoteCounts !== false ? '表示' : '非表示'}</span>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-stone-800">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Eye className="w-4 h-4" />占い師の初日ルール
                </div>
                {isHost ? (
                  <button
                    onClick={() =>
                      updateDoc(doc(db, 'rooms', roomId), {
                        firstDaySeerMode: room.firstDaySeerMode === 'free' ? 'white' : 'free',
                      })
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                      room.firstDaySeerMode === 'free'
                        ? 'bg-sky-900/60 border-sky-500/60 text-sky-200'
                        : 'bg-emerald-900/60 border-emerald-500/60 text-emerald-200'
                    }`}
                  >
                    {room.firstDaySeerMode === 'free' ? '自由に選べる' : '確定白'}
                  </button>
                ) : (
                  <span className="text-xs font-bold text-stone-300">
                    {room.firstDaySeerMode === 'free' ? '自由に選べる' : '確定白'}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-stone-950/85 border border-amber-900/40 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-serif font-bold text-sm text-amber-300"><Zap className="w-4 h-4" />秘術スキル</div>
                {isHost ? (
                  <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { skillsEnabled: !room.skillsEnabled })} className={`px-3 py-1 rounded-lg text-xs font-bold border ${room.skillsEnabled ? 'bg-amber-600 border-amber-400 text-stone-950' : 'bg-stone-900 border-stone-700 text-stone-400'}`}>
                    {room.skillsEnabled ? 'ON' : 'OFF'}
                  </button>
                ) : <span className="text-xs font-bold text-amber-400">{room.skillsEnabled ? 'ON' : 'OFF'}</span>}
              </div>
              {room.skillsEnabled && (
                <>
                  <button onClick={() => setShowSkillSelect(!showSkillSelect)} className="w-full py-2 px-3 rounded-xl bg-black/60 border border-stone-800 text-xs text-stone-300 flex justify-between items-center">
                    <span>登場スキル一覧・カスタム（{enabledList.length} / {ALL_SKILL_KEYS.length}種有効）</span>
                    <span>{showSkillSelect ? '▲ 閉じる' : '▼ 開く'}</span>
                  </button>
                  {showSkillSelect && (
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      <p className="text-[11px] text-amber-400/90 text-center pb-1">
                        ※星の数が多いほど、出現確率が低くなります。
                      </p>
                      {ALL_SKILL_KEYS.map((sk) => {
                        const s = SKILLS[sk]; const active = enabledList.includes(sk);
                        const starColor = s.stars >= 5 ? 'text-red-400' : s.stars === 3 ? 'text-purple-400' : s.stars === 2 ? 'text-amber-400' : 'text-sky-400';
                        return (
                          <div key={sk} onClick={() => isHost && toggleSkillPool(sk)} className={`p-2.5 rounded-xl border text-xs cursor-pointer ${active ? 'bg-amber-950/30 border-amber-700/50' : 'bg-black/40 border-stone-900 opacity-45'}`}>
                            <div className="flex justify-between items-center font-bold text-stone-200">
                              <span className="flex items-center gap-1.5">
                                <span className={`${starColor} font-mono`}>{renderStars(s.stars)}</span>
                                <span>【{s.name}】</span>
                              </span>
                              <span className={active ? 'text-amber-400' : 'text-stone-500'}>{active ? '有効' : '除外'}</span>
                            </div>
                            <p className="text-stone-400 mt-1">{s.desc}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {isHost ? (
              <button onClick={() => askConfirm('配役を開始してゲームに進みますか？', startGame)} className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-900 via-red-800 to-red-900 hover:from-red-800 hover:to-red-800 border border-amber-500/50 font-serif font-extrabold tracking-wider text-amber-100 shadow-lg flex items-center justify-center gap-2"><Play className="w-5 h-5 text-amber-300" />運命の配役を開始する</button>
            ) : (
              <div className="text-center p-4 rounded-2xl bg-stone-950/80 border border-stone-800 text-sm text-stone-400">村長（ホスト）の開始を待っています…</div>
            )}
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
            <h2 className="text-center font-serif font-bold text-lg text-amber-200 tracking-wide">秘匿カードの確認</h2>
            {!revealed ? (
              <button onClick={() => setRevealed(true)} className="w-full h-64 rounded-3xl bg-gradient-to-b from-stone-900 to-black border-2 border-amber-700/60 shadow-[0_0_40px_rgba(0,0,0,0.9)] flex flex-col items-center justify-center gap-3">
                <div className="w-16 h-16 rounded-full border border-amber-500/50 flex items-center justify-center bg-red-950/40">
                  <Eye className="w-8 h-8 text-amber-400" />
                </div>
                <span className="font-serif font-bold text-amber-200 tracking-wider">タップして正体と秘術をめくる</span>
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
                  <div className="p-5 rounded-3xl border-2 bg-amber-950/35 border-amber-600/60 text-center space-y-2 shadow-xl">
                    <div className="text-xs text-amber-400 font-bold flex items-center justify-center gap-1 tracking-widest">
                      <Zap className="w-3.5 h-3.5" />秘術カード（{renderStars(sk.stars)}）
                    </div>
                    <div className="text-2xl font-serif font-black text-amber-200">【{sk.name}】</div>
                    <p className="text-xs text-stone-200 leading-relaxed">{sk.desc}</p>
                    {me.skill === 'beppan' && (
                      <div className="p-2 rounded-xl bg-red-950/90 border border-red-700/60 text-red-200 text-xs font-bold">
                        ※あなたは元の役職に関わらず「別班陣営（単独勝利）」に変化しました！
                      </div>
                    )}
                    {me.skill === 'avenger' && nemesis && (
                      <div className="p-2 rounded-xl bg-purple-950/90 border border-purple-700/60 text-purple-200 text-xs font-bold">
                        🎯 あなたの宿敵：【{nemesis.name}】
                      </div>
                    )}
                    {me.skill === 'salaryman' && (
                      <div className="p-2 rounded-xl bg-sky-950/90 border border-sky-700/60 text-sky-200 text-xs font-bold">
                        {boss ? `💼 この村の社長：【${boss.name}】（確定市民陣営）` : '💼 この村には「社長」がいません'}
                      </div>
                    )}
                  </div>
                )}

                {me?.role === 'seer' && (
                  <div className="p-4 rounded-2xl border bg-sky-950/50 border-sky-600/60 space-y-2 text-left">
                    <div className="text-xs font-bold text-sky-300">
                      🔮 初日占い（{room.firstDaySeerMode === 'free' ? '自由に選べる' : '確定白'}）
                    </div>
                    {room.divineResults?.[activeUid]?.[0] ? (
                      <div className="text-sm font-bold text-stone-100">
                        結果：{room.divineResults[activeUid][0].targetName} →{' '}
                        <span className={room.divineResults[activeUid][0].isWolf ? 'text-red-400' : 'text-emerald-400'}>
                          {room.divineResults[activeUid][0].isWolf ? '人狼' : '人間'}
                        </span>
                      </div>
                    ) : room.firstDaySeerMode === 'free' ? (
                      <>
                        <select
                          value={target}
                          onChange={(e) => setTarget(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-black border border-stone-700 text-xs text-stone-100"
                        >
                          <option value="">占う相手を選択…</option>
                          {players.filter((p) => p.uid !== activeUid).map((p) => (
                            <option key={p.uid} value={p.uid}>{p.name}</option>
                          ))}
                        </select>
                        <button
                          disabled={!target}
                          onClick={async () => {
                            const tp = room.players[target];
                            if (!tp) return;
                            const isW = tp.role === 'werewolf';
                            await updateDoc(doc(db, 'rooms', roomId), {
                              [`divineResults.${activeUid}.0`]: { targetName: tp.name, isWolf: isW },
                              gameLogs: [
                                ...(room.gameLogs || []),
                                {
                                  title: '初日占い',
                                  entries: [`🔮 ${me.name}（占い師）が ${tp.name} を占う → ${isW ? '人狼' : '人間'}`],
                                },
                              ],
                            });
                            setTarget('');
                          }}
                          className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 disabled:opacity-40 text-white font-bold text-xs"
                        >
                          この人を占う
                        </button>
                      </>
                    ) : null}
                  </div>
                )}

                {!me?.ready ? (
                  <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { [`players.${activeUid}.ready`]: true })} className="w-full py-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-serif font-extrabold tracking-wider">確認を完了する</button>
                ) : <div className="text-center text-emerald-400 font-bold text-sm">✓ 確認完了</div>}
              </div>
            )}
            <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 flex items-center justify-between gap-2">
              <span className="text-sm text-stone-400">確認済み：{players.filter((p) => p.ready).length} / {players.length}人</span>
              {isHost && <button onClick={() => askConfirm('昼の議論に進みますか？', () => updateDoc(doc(db, 'rooms', roomId), { phase: 'day', dayTimerRunning: false, dayTimerRemaining: 180, dayTimerStartedAt: null, dayTimerEndAt: null, votes: {}, nightActions: {}, nightSkillActions: {}, nightReady: {} }))} className="shrink-0 whitespace-nowrap px-4 py-2 rounded-xl bg-amber-600 text-stone-950 font-serif font-bold text-sm flex items-center gap-1">昼の議論へ<ChevronRight className="w-4 h-4" /></button>}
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

    const renderResultRow = (p) => {
      const r = ROLES[p.role] || ROLES.villager;
      const s = p.skill ? SKILLS[p.skill] : null;
      const won = isPlayerWinStatic(p, room.winner);
      const avengerFailed = p.skill === 'avenger' && !p.nemesisDeadBeforeMe;
      return (
        <div key={p.uid} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/60 border border-stone-800/80 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${won ? 'bg-emerald-900/80 text-emerald-300 border border-emerald-700/60' : 'bg-red-950/80 text-red-300 border border-red-800/60'}`}>
              {won ? '勝' : '負'}
            </span>
            <span className={!p.alive ? 'line-through text-stone-500 truncate' : 'font-bold text-sm text-stone-100 truncate'}>{p.name}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {avengerFailed && <span className="text-[10px] text-red-400 font-bold">（復讐失敗）</span>}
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
                {alive.length > 0 ? alive.map(renderResultRow) : <div className="text-xs text-stone-500 pl-2">なし</div>}
              </div>
              {dead.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-stone-800">
                  <div className="text-xs font-bold text-stone-400">💀 死亡者（{dead.length}人）</div>
                  {dead.map(renderResultRow)}
                </div>
              )}
            </div>

            {(room.gameLogs || []).length > 0 && (
              <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-3">
                <div className="font-serif font-bold text-sm text-amber-300 flex items-center gap-1.5">
                  <ScrollText className="w-4 h-4" />全日程の処刑・夜行動の記録
                </div>
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {room.gameLogs.map((block, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-black/60 border border-stone-800 space-y-1 text-xs">
                      <div className="font-serif font-bold text-amber-400 border-b border-stone-800 pb-1">{block.title}</div>
                      {(block.entries || []).map((line, lIdx) => (
                        <div key={lIdx} className="text-stone-300 leading-relaxed">{line}</div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isHost && <button onClick={() => askConfirm('ロビー（村）へ戻りますか？', backLobby)} className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-900 to-amber-900 border border-amber-500/40 font-serif font-bold text-amber-100 flex items-center justify-center gap-2"><RotateCcw className="w-5 h-5" />ロビー（村）へ戻る</button>}
          </div>
        </div>
      </WolfBackdrop>
    );
  }

  // --- 5. ゲーム進行画面 ---
  const myRole = ROLES[me?.role] || ROLES.villager;
  const mySkill = me?.skill ? SKILLS[me.skill] : null;
  const skillUsable = canUseSkill(me);
  const hasVoted = Boolean(room.votes?.[activeUid]);
  const hasActedRole = Boolean(room.nightActions?.[activeUid]);
  const hasActedSkill = Boolean(room.nightSkillActions?.[activeUid]);
  const nightReadyDoneCount = alive.filter((p) => Boolean(room.nightReady?.[p.uid])).length;
  const hasNightReady = Boolean(room.nightReady?.[activeUid]);
  const myDivines = room.divineResults?.[activeUid] || {};
  const myLogs = room.privateLogs?.[activeUid] || {};
  const hasBots = players.some((p) => p.isBot);
  const bgMode = room.phase === 'day' ? 'day' : (room.phase === 'vote' || room.phase === 'post_exec' || room.phase === 'bomb_revenge') ? 'vote' : 'night';

  return (
    <WolfBackdrop mode={bgMode}>
      {renderConfirmModal()}
      <div className="p-4 pb-24">
        <div className="max-w-md mx-auto space-y-4">
          {isHost && hasBots && (
            <div className="p-2.5 rounded-xl bg-purple-950/50 border border-purple-700/50 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-purple-200 font-bold flex items-center gap-1 shrink-0"><Bot className="w-4 h-4" />操作視点:</span>
                <select value={activeUid} onChange={(e) => setControlUid(e.target.value)} className="flex-1 min-w-0 p-1.5 rounded bg-black border border-stone-700 text-white">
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
                <button onClick={autoFillBots} className="w-full py-1.5 rounded-lg bg-purple-800 hover:bg-purple-700 text-white font-bold">
                  🤖 Bot全員の未入力行動をランダムで自動入力する
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 bg-stone-950/90 border border-amber-900/50 rounded-2xl px-4 py-3 shadow-lg">
            <div className="flex items-center gap-2 font-serif font-extrabold text-sm tracking-wide text-amber-200 min-w-0 truncate">
              {room.phase === 'night' ? <Moon className="w-5 h-5 text-indigo-300 shrink-0" /> : <Sun className="w-5 h-5 text-amber-400 shrink-0" />}
              <span className="truncate">{room.day}日目・{room.phase === 'day' ? '昼の議論' : room.phase === 'vote' ? '処刑投票' : room.phase === 'post_exec' ? '処刑確定' : room.phase === 'bomb_revenge' ? '道連れ発動' : '夜の行動'}</span>
            </div>
            <button onClick={() => setRevealed(!revealed)} className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg bg-black/70 border border-amber-800/50 text-xs font-bold text-amber-200">
              {revealed ? `${myRole.name}${mySkill ? ` / ${mySkill.name}` : ''}` : '正体を確認'}
            </button>
          </div>

          {revealed && (
            <div className="p-3.5 rounded-2xl bg-stone-950/95 border border-amber-700/50 text-xs space-y-1.5 shadow-xl">
              <div><strong className={myRole.color}>【役職：{myRole.name}】</strong> {myRole.desc}</div>
              {mySkill ? (
                <div>
                  <strong className="text-amber-300">【秘術：{mySkill.name}（残{me.skillUses >= 90 ? '∞' : me.skillUses}回）】</strong> {mySkill.desc}
                  {!skillUsable && <span className="block text-red-400 font-bold mt-0.5">※現在の陣営では発動できません</span>}
                </div>
              ) : <div className="text-stone-500">秘術：なし</div>}
              {me?.role === 'werewolf' && (
                <div className="p-2 rounded-lg bg-red-950/70 border border-red-800/60 text-red-200 font-bold">
                  🐺 仲間の人狼：
                  {players.filter((p) => p.role === 'werewolf' && p.uid !== activeUid).length > 0
                    ? players
                        .filter((p) => p.role === 'werewolf' && p.uid !== activeUid)
                        .map((w) => `${w.name}${!w.alive ? '(死亡)' : ''}`)
                        .join('、')
                    : 'なし（あなただけ）'}
                </div>
              )}
              {me?.nemesisUid && <div className="text-purple-300 font-bold">🎯 宿敵：{room.players[me.nemesisUid]?.name}</div>}
              {me?.skill === 'salaryman' && (
                <div className="text-sky-300 font-bold">
                  💼 {me?.bossUid ? `この村の社長：${room.players[me.bossUid]?.name}` : 'この村に社長はいません'}
                </div>
              )}
            </div>
          )}

          {!me?.alive && <div className="p-2.5 rounded-xl bg-black/60 border border-stone-800 text-stone-400 text-xs text-center">{me?.name} はすでに命を落としています（霊界から観戦中）</div>}

          {(room.publicAnnouncements || []).length > 0 && (
            <div className="p-3.5 rounded-xl bg-red-950/50 border border-amber-700/50 text-amber-100 text-xs space-y-1 font-medium">
              {room.publicAnnouncements.map((msg, i) => <div key={i}>{msg}</div>)}
            </div>
          )}

          {me?.role === 'seer' && Object.keys(myDivines).length > 0 && (
            <div className="p-3 rounded-xl bg-sky-950/50 border border-sky-700/50 text-xs space-y-1">
              <div className="font-bold text-sky-300">🔮 占いの啓示</div>
              {Object.entries(myDivines)
                .sort((a, b) => Number(a[0]) - Number(b[0]))
                .map(([d, v]) => (
                  <div key={d}>
                    {d === '0' ? '初日' : `${d}日目`}：{v.targetName} →{' '}
                    <strong className={v.isWolf ? 'text-red-400' : 'text-emerald-400'}>
                      {v.isWolf ? '人狼' : '人間'}
                    </strong>
                  </div>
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

          {/* === フェーズ：昼の議論 === */}
          {room.phase === 'day' && (
            <div className="bg-stone-950/85 border border-stone-800 rounded-2xl p-4 space-y-3 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-stone-400 font-serif">議論タイマー</span>
                <div className="flex items-center gap-1.5">
                  <span className={`font-mono text-2xl font-bold ${sec === 0 ? 'text-red-400 animate-pulse' : 'text-amber-300'}`}>
                    {Math.floor(sec / 60)}:{(sec % 60).toString().padStart(2, '0')}
                  </span>
                  {isHost && (
                    <>
                      <button onClick={toggleDayTimer} className="px-2.5 py-1 rounded bg-stone-800 border border-stone-700 text-xs font-bold">
                        {room.dayTimerRunning ? '停止' : '開始'}
                      </button>
                      <button onClick={() => addDayTimerSec(30)} className="px-2 py-1 rounded bg-stone-800 border border-stone-700 text-xs font-bold">
                        +30s
                      </button>
                      <button onClick={resetDayTimer} className="px-2 py-1 rounded bg-stone-800 border border-stone-700 text-xs font-bold">
                        ↺
                      </button>
                    </>
                  )}
                </div>
              </div>

              {me?.alive && me?.skill === 'dictator' && skillUsable && me?.skillUses > 0 && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-600/50 space-y-2">
                  <div className="text-xs font-bold text-amber-300">⚖️ 秘術発動：【独裁者】（ゲーム中1回）</div>
                  <select value={skillTarget} onChange={(e) => setSkillTarget(e.target.value)} className="w-full p-2 rounded-lg bg-black border border-stone-700 text-xs">
                    <option value="">処刑する対象を選択…</option>
                    {alive.filter((p) => p.uid !== activeUid).map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                  </select>
                  <button onClick={() => askConfirm('独裁者を発動してこの人を処刑しますか？', triggerDictator)} disabled={!skillTarget} className="w-full py-2 rounded-lg bg-amber-600 text-stone-950 font-extrabold text-xs disabled:opacity-40">
                    議論を強制終了してこの人を処刑する！
                  </button>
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

              {isHost && <button onClick={() => askConfirm('処刑の投票へ進みますか？', () => updateDoc(doc(db, 'rooms', roomId), { phase: 'vote', dayTimerRunning: false, dayTimerStartedAt: null, dayTimerEndAt: null, votes: {} }))} className="w-full py-3.5 rounded-xl bg-red-900 hover:bg-red-800 border border-red-600/50 font-serif font-bold tracking-wider text-stone-100">処刑の投票へ進む</button>}
            </div>
          )}

          {/* === フェーズ：処刑投票 === */}
          {room.phase === 'vote' && (
            <div className="bg-stone-950/90 border border-red-900/60 rounded-2xl p-4 space-y-3 shadow-2xl">
              <div className="font-serif font-bold text-sm text-red-300">処刑する者を指名 ({Object.keys(room.votes || {}).length}/{alive.length}人完了)</div>
              {me?.skill === 'mayor' && skillUsable && (
                <div className="text-xs text-amber-300 font-bold">👑 社長パッシブ発動中：あなたの投票は「2票分」になり、同票時は優先されます</div>
              )}
              {room.cursedWolfUid === activeUid && (
                <div className="text-xs text-red-400 font-bold">🎎 呪いの人形により、今日のあなたの投票は無効化されます</div>
              )}
              {me?.alive && !hasVoted ? (
                <>
                  <div className="space-y-1.5">
                    {alive.filter((p) => p.uid !== activeUid).map((p) => (
                      <button key={p.uid} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold ${target === p.uid ? 'bg-red-950/80 border-red-500 text-red-200' : 'bg-black/60 border-stone-800 text-stone-200'}`}>{p.name}</button>
                    ))}
                  </div>
                  <button onClick={() => target && updateDoc(doc(db, 'rooms', roomId), { [`votes.${activeUid}`]: target })} disabled={!target} className="w-full py-3 rounded-xl bg-red-800 hover:bg-red-700 disabled:opacity-40 font-serif font-bold text-white">この者に投票する</button>
                </>
              ) : <div className="text-center py-4 text-sm text-emerald-400 font-bold">✓ 投票完了（未投票Botは締切時に自動投票されます）</div>}
              {isHost && <button onClick={() => askConfirm('開票して処刑を実行しますか？', resolveVotes)} className="w-full py-3 rounded-xl bg-amber-600 text-stone-950 font-serif font-extrabold">開票して処刑を実行する</button>}
            </div>
          )}

          {/* === フェーズ：処刑決定直後の介入 === */}
          {room.phase === 'post_exec' && (
            <div className="bg-stone-950/90 border-2 border-amber-700/60 rounded-2xl p-5 space-y-3 text-center shadow-2xl">
              <div className="text-xs text-amber-400 font-bold tracking-widest">処刑対象が決定しました</div>
              <div className="text-2xl font-serif font-black text-red-400">処刑予定：{room.players[room.pendingExecUid]?.name}</div>

              {room.pendingMayorTieBreak && (
                <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-600/60 text-amber-200 text-xs font-bold">
                  {room.pendingMayorTieBreak}
                </div>
              )}

              {room.showVoteCounts !== false && Array.isArray(room.pendingVoteSummary) && room.pendingVoteSummary.length > 0 && (
                <div className="p-3 rounded-xl bg-black/60 border border-stone-800 text-left space-y-1 text-xs">
                  <div className="font-bold text-amber-300 mb-1">📊 投票数の内訳</div>
                  {room.pendingVoteSummary.map((v) => (
                    <div key={v.uid} className="flex justify-between text-stone-200">
                      <span>{v.name}</span>
                      <span className="font-mono font-bold text-amber-300">{v.count} 票</span>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-stone-400">対象スキル（弁護士・モノマネ師）を持つ人は発動できます。</p>

              {me?.alive && me?.skill === 'lawyer' && skillUsable && me?.skillUses > 0 && me.uid !== room.pendingExecUid && (
                <button onClick={() => usePostExecSkill('lawyer')} className="w-full py-3 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-extrabold text-sm">
                  ⚖️ 【弁護士】異議あり！（今日の処刑を無効にする）
                </button>
              )}
              {me?.alive && me?.skill === 'mimic' && skillUsable && me?.skillUses > 0 && !room.mimicUsedThisTurn && me.uid !== room.pendingExecUid && (
                <button onClick={() => usePostExecSkill('mimic')} className="w-full py-3 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-extrabold text-sm">
                  ✨ 【モノマネ師】処刑される人のスキルをコピーする！
                </button>
              )}
              {isHost && (
                <button onClick={() => askConfirm('処刑を確定して夜へ進みますか？', () => finalizeExecution(room.pendingExecUid, false))} className="w-full py-3 rounded-xl bg-red-800 hover:bg-red-700 font-serif font-bold text-white text-sm">
                  処刑を確定して夜へ進む
                </button>
              )}
            </div>
          )}

          {/* === フェーズ：爆弾魔の道連れ選択 === */}
          {room.phase === 'bomb_revenge' && (
            <div className="bg-stone-950/95 border-2 border-red-700/70 rounded-2xl p-4 space-y-3 shadow-2xl">
              <div className="font-serif font-bold text-sm text-red-400">💣 爆弾魔の道連れ発動！</div>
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

          {/* === フェーズ：夜の行動 === */}
          {room.phase === 'night' && (
            <div className="space-y-3">
              <div className="bg-stone-950/90 border border-indigo-800/60 rounded-2xl p-4 space-y-2.5 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-serif font-bold text-indigo-200 flex items-center gap-1.5">
                    <Moon className="w-4 h-4 text-indigo-400" />夜の制限時間（30秒）
                  </span>
                  <span className={`font-mono text-2xl font-black ${sec === 0 ? 'text-red-400 animate-pulse' : 'text-amber-300'}`}>
                    0:{sec.toString().padStart(2, '0')}
                  </span>
                </div>
                {sec === 0 && (
                  <div className="text-[11px] font-bold text-red-300 text-center bg-red-950/50 border border-red-800/50 rounded-lg py-1">
                    時間終了！ホストがボタンを押すと夜が明けます
                  </div>
                )}
                <div className="p-2.5 rounded-xl bg-black/60 border border-stone-800 flex items-center justify-between text-xs">
                  <span className="text-stone-400 font-bold">夜の行動完了</span>
                  <span className="font-mono font-bold text-emerald-300 text-sm">{nightReadyDoneCount} / {alive.length}人</span>
                </div>
              </div>

              <div className="bg-stone-950/90 border border-stone-800 rounded-2xl p-4 space-y-3 shadow-xl">
                <div className="font-serif font-bold text-sm flex items-center gap-2 text-indigo-200"><Moon className="w-4 h-4 text-indigo-400" />夜の役職行動（{myRole.name}）</div>
                {me?.alive && myRole.action && !hasActedRole ? (
                  <>
                    <div className="space-y-1.5">
                      {alive.filter((p) => p.uid !== activeUid).map((p) => {
                        const blockedConsecutive = myRole.action === 'guard' && !room.allowConsecutiveGuard && me.lastGuardedUid === p.uid;
                        const isFellowWolf = me?.role === 'werewolf' && p.role === 'werewolf';
                        return (
                          <button
                            key={p.uid}
                            disabled={blockedConsecutive}
                            onClick={() => setTarget(p.uid)}
                            className={`w-full p-3 rounded-xl border text-left text-sm font-bold flex items-center justify-between gap-2 ${
                              blockedConsecutive
                                ? 'bg-black/30 border-stone-900 text-stone-600 cursor-not-allowed'
                                : target === p.uid
                                  ? 'bg-indigo-950/80 border-indigo-500 text-indigo-200'
                                  : isFellowWolf
                                    ? 'bg-red-950/30 border-red-800/50 text-red-200'
                                    : 'bg-black/60 border-stone-800 text-stone-200'
                            }`}
                          >
                            <span className="truncate">{p.name}</span>
                            {blockedConsecutive && <span className="shrink-0 text-xs text-stone-500">（前夜護衛済）</span>}
                            {isFellowWolf && <span className="shrink-0 text-xs text-red-400">🐺 仲間</span>}
                          </button>
                        );
                      })}
                    </div>
                    <button onClick={submitNightRole} disabled={!target} className="w-full py-3 rounded-xl bg-indigo-900 hover:bg-indigo-800 border border-indigo-500/40 disabled:opacity-40 font-serif font-bold text-white">役職行動を確定する</button>
                  </>
                ) : <div className="text-center py-2 text-xs text-stone-400">{hasActedRole ? '✓ 役職行動を送信しました' : 'あなたの役職の夜行動はありません'}</div>}
              </div>

              {me?.alive && mySkill && skillUsable && mySkill.timing === 'night' && me.skillUses > 0 && (
                <div className="bg-stone-950/90 border border-amber-700/60 rounded-2xl p-4 space-y-3 shadow-xl">
                  <div className="flex justify-between items-center">
                    <span className="font-serif font-bold text-sm text-amber-300 flex items-center gap-1.5"><Zap className="w-4 h-4" />秘術：【{mySkill.name}】</span>
                    <span className="text-xs text-stone-400">残り {me.skillUses >= 90 ? '∞' : me.skillUses} 回</span>
                  </div>
                  <p className="text-xs text-stone-300">{mySkill.desc}</p>

                  {!hasActedSkill ? (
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
                      <button onClick={submitNightSkill} className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-serif font-extrabold text-sm">
                        秘術【{mySkill.name}】を行使する
                      </button>
                    </>
                  ) : <div className="text-center py-2 text-xs text-amber-400 font-bold">✓ 秘術使用を予約しました</div>}
                </div>
              )}

              {me?.alive && (
                <button
                  disabled={hasNightReady}
                  onClick={() => updateDoc(doc(db, 'rooms', roomId), { [`nightReady.${activeUid}`]: true })}
                  className={`w-full py-3.5 rounded-xl font-serif font-extrabold tracking-wider border ${
                    hasNightReady
                      ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300 cursor-default'
                      : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400/50 text-white'
                  }`}
                >
                  {hasNightReady ? '✓ 夜の行動を完了しました' : '夜の行動完了（準備OK）'}
                </button>
              )}

              {isHost && (
                <button onClick={() => askConfirm('夜明けを迎えて結果を解決しますか？', resolveNight)} className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-700 to-amber-600 hover:from-amber-600 hover:to-amber-500 text-stone-950 font-serif font-extrabold tracking-wider">
                  夜明けを迎える（結果を解決）
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </WolfBackdrop>
  );
}
import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, onSnapshot, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Users, Moon, Sun, Shield, Eye, Skull, Award, Copy, Check, Play, RotateCcw, Crown, BookOpen, UserCheck, AlertCircle, Sparkles, LogOut, ChevronRight } from 'lucide-react';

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
  villager: { id: 'villager', name: '市民', color: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30', icon: Users, desc: '能力はありません。昼の議論と投票で人狼を見つけ出し処刑します。', action: null },
  werewolf: { id: 'werewolf', name: '人狼', color: 'text-rose-400', bg: 'bg-rose-500/15', border: 'border-rose-500/30', icon: Skull, desc: '夜に1人ずつ襲撃します。人間陣営の生存数以下まで減らせば勝利です。', action: 'attack' },
  seer: { id: 'seer', name: '占い師', color: 'text-sky-400', bg: 'bg-sky-500/15', border: 'border-sky-500/30', icon: Eye, desc: '毎晩1人を占い、「人狼」か「人間」かを知ることができます。', action: 'divine' },
  knight: { id: 'knight', name: '狩人', color: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/30', icon: Shield, desc: '毎晩自分以外の1人を人狼の襲撃から護衛できます。', action: 'guard' },
  medium: { id: 'medium', name: '霊媒師', color: 'text-purple-400', bg: 'bg-purple-500/15', border: 'border-purple-500/30', icon: BookOpen, desc: '昼の投票で処刑された人が「人狼」だったか「人間」だったか分かります。', action: null },
  madman: { id: 'madman', name: '裏切り者', color: 'text-orange-400', bg: 'bg-orange-500/15', border: 'border-orange-500/30', icon: UserCheck, desc: '人狼陣営の味方をする人間です。占い・霊媒では「人間」と出ます。', action: null },
};

const MARKS = ['', '⚪︎白', '⚫︎黒', '▲怪', '占', '霊', '狩'];
const genCode = () => Math.floor(1000 + Math.random() * 9000).toString();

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
  const [memos, setMemos] = useState({});
  const [sec, setSec] = useState(180);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    signInAnonymously(auth).catch(() => setErr('FirebaseのAuthenticationで「匿名」を有効にしてください'));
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
    if (room?.phase === 'day') { setSec(180); setRunning(false); }
  }, [room?.phase, room?.day]);

  const me = room?.players?.[user?.uid] || null;
  const isHost = room?.hostId === user?.uid;
  const players = useMemo(() => Object.values(room?.players || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)), [room]);
  const alive = useMemo(() => players.filter((p) => p.alive), [players]);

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
        players: { [user.uid]: { uid: user.uid, name: name.trim(), alive: true, role: null, ready: false, joinedAt: Date.now() } },
        votes: {}, nightActions: {}, divineResults: {}, mediumResults: [],
        lastNightSummary: '', lastExecuted: null, winner: null, createdAt: serverTimestamp(),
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
        await updateDoc(ref, { [`players.${user.uid}`]: { uid: user.uid, name: name.trim(), alive: true, role: null, ready: false, joinedAt: Date.now() } });
      }
      setRoomId(codeIn); sessionStorage.setItem('jinroh_room', codeIn);
    } catch { setErr('入室に失敗しました'); }
    setLoading(false);
  };

  const updateRole = (k, delta) => {
    if (!isHost) return;
    const next = Math.max(k === 'werewolf' ? 1 : 0, (room.roleConfig?.[k] || 0) + delta);
    updateDoc(doc(db, 'rooms', roomId), { [`roleConfig.${k}`]: next });
  };

  const startGame = async () => {
    const cfg = room.roleConfig;
    const spec = (cfg.werewolf || 0) + (cfg.seer || 0) + (cfg.knight || 0) + (cfg.medium || 0) + (cfg.madman || 0);
    if (players.length < 3) return setErr('最低3人以上必要です');
    if (spec > players.length) return setErr('役職数が参加者数を超えています');
    if ((cfg.werewolf || 0) >= players.length - (cfg.werewolf || 0)) return setErr('開始時点で人狼が半数以上です');

    const deck = [];
    ['werewolf', 'seer', 'knight', 'medium', 'madman'].forEach((k) => { for (let i = 0; i < (cfg[k] || 0); i++) deck.push(k); });
    while (deck.length < players.length) deck.push('villager');
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }

    const nextPlayers = {};
    players.forEach((p, idx) => { nextPlayers[p.uid] = { ...p, alive: true, role: deck[idx], ready: false }; });
    await updateDoc(doc(db, 'rooms', roomId), {
      phase: 'role_check', day: 1, players: nextPlayers, votes: {}, nightActions: {},
      divineResults: {}, mediumResults: [], lastNightSummary: '', lastExecuted: null, winner: null,
    });
    setRevealed(false); setErr('');
  };

  const checkWin = (pObj) => {
    const al = Object.values(pObj).filter((p) => p.alive);
    const w = al.filter((p) => p.role === 'werewolf').length;
    const h = al.filter((p) => p.role !== 'werewolf').length;
    if (w === 0) return 'human';
    if (w >= h) return 'wolf';
    return null;
  };

  const resolveVotes = async () => {
    const counts = {};
    Object.values(room.votes || {}).forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
    let max = 0, cands = [];
    Object.entries(counts).forEach(([u, c]) => { if (c > max) { max = c; cands = [u]; } else if (c === max) cands.push(u); });
    const execUid = cands.length ? cands[Math.floor(Math.random() * cands.length)] : alive[0]?.uid;
    const nextPlayers = { ...room.players };
    if (execUid && nextPlayers[execUid]) nextPlayers[execUid] = { ...nextPlayers[execUid], alive: false };
    const ep = nextPlayers[execUid];
    const med = [...(room.mediumResults || []), { day: room.day, name: ep?.name || '不明', isWolf: ep?.role === 'werewolf' }];
    const win = checkWin(nextPlayers);
    await updateDoc(doc(db, 'rooms', roomId), win
      ? { players: nextPlayers, lastExecuted: ep?.name || '', mediumResults: med, winner: win, phase: 'result' }
      : { players: nextPlayers, lastExecuted: ep?.name || '', mediumResults: med, nightActions: {}, phase: 'night' }
    );
  };

  const submitNight = async () => {
    const r = ROLES[me.role];
    if (!target || !r?.action) return;
    const upd = { [`nightActions.${user.uid}`]: { role: me.role, action: r.action, target } };
    if (me.role === 'seer') {
      const tp = room.players[target];
      upd[`divineResults.${user.uid}.${room.day}`] = { targetName: tp?.name, isWolf: tp?.role === 'werewolf' };
    }
    await updateDoc(doc(db, 'rooms', roomId), upd);
  };

  const resolveNight = async () => {
    const acts = Object.values(room.nightActions || {});
    const wolf = acts.filter((a) => a.action === 'attack').pop();
    const guards = acts.filter((a) => a.action === 'guard').map((a) => a.target);
    const nextPlayers = { ...room.players };
    let sum = '昨晩は誰も襲撃されませんでした（平和な朝）。';
    if (wolf?.target) {
      if (guards.includes(wolf.target)) sum = '昨晩は誰も襲撃されませんでした（狩人の護衛成功！）。';
      else if (nextPlayers[wolf.target]?.alive) {
        nextPlayers[wolf.target] = { ...nextPlayers[wolf.target], alive: false };
        sum = `朝になると、${nextPlayers[wolf.target].name} が無残な姿で発見されました…`;
      }
    }
    const win = checkWin(nextPlayers);
    await updateDoc(doc(db, 'rooms', roomId), win
      ? { players: nextPlayers, lastNightSummary: sum, winner: win, phase: 'result' }
      : { players: nextPlayers, lastNightSummary: sum, day: (room.day || 1) + 1, votes: {}, nightActions: {}, phase: 'day' }
    );
  };

  const backLobby = () => {
    const rp = {};
    players.forEach((p) => { rp[p.uid] = { ...p, alive: true, role: null, ready: false }; });
    updateDoc(doc(db, 'rooms', roomId), { phase: 'lobby', day: 1, players: rp, votes: {}, nightActions: {}, divineResults: {}, mediumResults: [], lastNightSummary: '', lastExecuted: null, winner: null });
    setMemos({});
  };

  if (!roomId || !room) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex w-16 h-16 items-center justify-center rounded-2xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">
              <Moon className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-rose-400 bg-clip-text text-transparent">秒速人狼</h1>
            <p className="text-sm text-slate-400">インストール不要・スマホ1台ずつで即スタート</p>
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

  if (room.phase === 'lobby') {
    const cfg = room.roleConfig || {};
    const spec = (cfg.werewolf || 0) + (cfg.seer || 0) + (cfg.knight || 0) + (cfg.medium || 0) + (cfg.madman || 0);
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4">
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
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="font-bold text-sm">参加者 ({players.length}人)</div>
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
          </div>
          {isHost ? (
            <button onClick={startGame} className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 font-extrabold text-white flex items-center justify-center gap-2"><Play className="w-5 h-5" />役職を配って開始！</button>
          ) : (
            <div className="text-center p-4 rounded-2xl bg-slate-900 text-sm text-slate-400">ホストが開始するのを待っています…</div>
          )}
        </div>
      </div>
    );
  }

  if (room.phase === 'role_check') {
    const r = ROLES[me?.role] || ROLES.villager; const Icon = r.icon;
    const wolves = me?.role === 'werewolf' ? players.filter((p) => p.role === 'werewolf' && p.uid !== user.uid) : [];
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          <h2 className="text-center font-bold text-lg">周りに見られないよう役職を確認</h2>
          {!revealed ? (
            <button onClick={() => setRevealed(true)} className="w-full h-56 rounded-3xl bg-slate-900 border-2 border-dashed border-indigo-500/50 flex flex-col items-center justify-center gap-2">
              <Eye className="w-10 h-10 text-indigo-400" /><span className="font-bold">タップして役職を見る</span>
            </button>
          ) : (
            <div className={`p-6 rounded-3xl border ${r.bg} ${r.border} text-center space-y-3`}>
              <Icon className={`w-12 h-12 mx-auto ${r.color}`} />
              <div className={`text-3xl font-black ${r.color}`}>{r.name}</div>
              <p className="text-sm text-slate-300">{r.desc}</p>
              {wolves.length > 0 && <div className="p-2 rounded-xl bg-rose-950 text-rose-200 text-sm">仲間の人狼：{wolves.map((w) => w.name).join('、')}</div>}
              {!me?.ready ? (
                <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { [`players.${user.uid}.ready`]: true })} className="w-full py-3 rounded-xl bg-white text-slate-950 font-bold">確認しました！</button>
              ) : <div className="text-emerald-400 font-bold text-sm">✓ 確認完了</div>}
            </div>
          )}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
            <span className="text-sm text-slate-400">確認済み：{players.filter((p) => p.ready).length} / {players.length}人</span>
            {isHost && <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { phase: 'day', votes: {}, nightActions: {} })} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center gap-1">昼の議論へ<ChevronRight className="w-4 h-4" /></button>}
          </div>
        </div>
      </div>
    );
  }

  if (room.phase === 'result') {
    const winH = room.winner === 'human';
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex items-center justify-center">
        <div className="w-full max-w-md space-y-5">
          <div className={`p-6 rounded-3xl border text-center space-y-2 ${winH ? 'bg-emerald-500/15 border-emerald-500/40' : 'bg-rose-500/15 border-rose-500/40'}`}>
            <Award className={`w-12 h-12 mx-auto ${winH ? 'text-emerald-400' : 'text-rose-400'}`} />
            <h1 className={`text-3xl font-black ${winH ? 'text-emerald-400' : 'text-rose-400'}`}>{winH ? '人間陣営の勝利！' : '人狼陣営の勝利！'}</h1>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            {players.map((p) => { const r = ROLES[p.role] || ROLES.villager; return (
              <div key={p.uid} className="flex justify-between p-2.5 rounded-xl bg-slate-950 text-sm">
                <span className={!p.alive ? 'line-through text-slate-500' : 'font-bold'}>{p.name}</span>
                <span className={`font-bold ${r.color}`}>{r.name}</span>
              </div>
            ); })}
          </div>
          {isHost && <button onClick={backLobby} className="w-full py-4 rounded-2xl bg-indigo-600 font-bold text-white flex items-center justify-center gap-2"><RotateCcw className="w-5 h-5" />ロビーに戻る</button>}
        </div>
      </div>
    );
  }

  const myRole = ROLES[me?.role] || ROLES.villager;
  const hasVoted = Boolean(room.votes?.[user?.uid]);
  const hasActed = Boolean(room.nightActions?.[user?.uid]);
  const myDivines = room.divineResults?.[user?.uid] || {};

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 pb-20">
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2 font-extrabold">
            {room.phase === 'night' ? <Moon className="w-5 h-5 text-indigo-400" /> : <Sun className="w-5 h-5 text-amber-400" />}
            {room.day}日目・{room.phase === 'day' ? '昼の議論' : room.phase === 'vote' ? '処刑投票' : '夜の行動'}
          </div>
          <button onClick={() => setRevealed(!revealed)} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold">{revealed ? myRole.name : '役職を見る'}</button>
        </div>

        {!me?.alive && <div className="p-2.5 rounded-xl bg-slate-900 text-slate-400 text-xs text-center">あなたは死亡しています（観戦中）</div>}
        {room.phase === 'day' && room.lastNightSummary && <div className="p-3 rounded-xl bg-amber-500/15 text-amber-200 text-sm">{room.lastNightSummary}</div>}
        {room.phase === 'night' && room.lastExecuted && <div className="p-3 rounded-xl bg-rose-500/15 text-rose-200 text-sm">昼の投票で <strong>{room.lastExecuted}</strong> が処刑されました。</div>}

        {me?.role === 'seer' && Object.keys(myDivines).length > 0 && (
          <div className="p-3 rounded-xl bg-sky-500/15 text-sm space-y-1">
            <div className="text-xs font-bold text-sky-400">🔮 占い結果</div>
            {Object.entries(myDivines).map(([d, v]) => <div key={d}>{d}日目：{v.targetName} → <strong className={v.isWolf ? 'text-rose-400' : 'text-emerald-400'}>{v.isWolf ? '人狼' : '人間'}</strong></div>)}
          </div>
        )}
        {me?.role === 'medium' && (room.mediumResults || []).length > 0 && (
          <div className="p-3 rounded-xl bg-purple-500/15 text-sm space-y-1">
            <div className="text-xs font-bold text-purple-400">👻 霊媒結果</div>
            {room.mediumResults.map((v, i) => <div key={i}>{v.day}日目：{v.name} → <strong className={v.isWolf ? 'text-rose-400' : 'text-emerald-400'}>{v.isWolf ? '人狼' : '人間'}</strong></div>)}
          </div>
        )}

        {room.phase === 'day' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">議論タイマー</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-bold text-amber-400">{Math.floor(sec / 60)}:{(sec % 60).toString().padStart(2, '0')}</span>
                <button onClick={() => setRunning(!running)} className="px-2.5 py-1 rounded bg-slate-800 text-xs">{running ? '停止' : '開始'}</button>
              </div>
            </div>
            <div className="text-xs text-slate-400">推理メモ（タップで印を切替）</div>
            <div className="space-y-1.5">
              {players.map((p) => (
                <div key={p.uid} onClick={() => setMemos((m) => ({ ...m, [p.uid]: MARKS[(MARKS.indexOf(m[p.uid] || '') + 1) % MARKS.length] }))} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <span className={!p.alive ? 'line-through text-slate-500 text-sm' : 'text-sm font-medium'}>{p.name}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-xs text-indigo-300">{memos[p.uid] || 'メモ'}</span>
                </div>
              ))}
            </div>
            {isHost && <button onClick={() => updateDoc(doc(db, 'rooms', roomId), { phase: 'vote', votes: {} })} className="w-full py-3 rounded-xl bg-rose-600 font-bold text-white">投票フェーズへ進む</button>}
          </div>
        )}

        {room.phase === 'vote' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="font-bold text-sm">処刑する人に投票 ({Object.keys(room.votes || {}).length}/{alive.length}人完了)</div>
            {me?.alive && !hasVoted ? (
              <>
                <div className="space-y-1.5">
                  {alive.filter((p) => p.uid !== user.uid).map((p) => (
                    <button key={p.uid} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold ${target === p.uid ? 'bg-rose-500/20 border-rose-500 text-rose-300' : 'bg-slate-950 border-slate-800'}`}>{p.name}</button>
                  ))}
                </div>
                <button onClick={() => target && updateDoc(doc(db, 'rooms', roomId), { [`votes.${user.uid}`]: target })} disabled={!target} className="w-full py-3 rounded-xl bg-rose-600 disabled:opacity-40 font-bold text-white">この人に投票する</button>
              </>
            ) : <div className="text-center py-4 text-sm text-emerald-400 font-bold">✓ 投票完了（全員の投票待ち…）</div>}
            {isHost && <button onClick={resolveVotes} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold">投票を締め切って処刑する</button>}
          </div>
        )}

        {room.phase === 'night' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="font-bold text-sm">夜の行動</div>
            {me?.alive && myRole.action && !hasActed ? (
              <>
                <div className="space-y-1.5">
                  {alive.filter((p) => p.uid !== user.uid).map((p) => (
                    <button key={p.uid} onClick={() => setTarget(p.uid)} className={`w-full p-3 rounded-xl border text-left text-sm font-bold ${target === p.uid ? 'bg-indigo-500/20 border-indigo-500 text-indigo-300' : 'bg-slate-950 border-slate-800'}`}>{p.name}</button>
                  ))}
                </div>
                <button onClick={submitNight} disabled={!target} className="w-full py-3 rounded-xl bg-indigo-600 disabled:opacity-40 font-bold text-white">対象を確定する</button>
              </>
            ) : <div className="text-center py-4 text-sm text-slate-400">{hasActed ? '✓ 夜の行動が完了しました' : '夜が明けるのを待っています…'}</div>}
            {isHost && <button onClick={resolveNight} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold">朝を迎える（夜の行動を確定）</button>}
          </div>
        )}
      </div>
    </div>
  );
}
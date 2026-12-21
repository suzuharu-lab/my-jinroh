import './TopScreen.css';

// publicフォルダ内の「人狼main.ogp.jpg」を読み込むパス（日本語をURL形式に変換済み）
const HERO_IMAGE = '/%E4%BA%BA%E7%8B%BCmain.ogp.jpg';

export default function TopScreen({
  playerName = '',
  setPlayerName = () => {},
  roomCode = '',
  setRoomCode = () => {},
  onCreateRoom = () => {},
  onJoinRoom = () => {},
  errorMessage = '',
  isLoading = false,
}) {
  const handleCreate = (e) => {
    e.preventDefault();
    if (!isLoading) onCreateRoom();
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (!isLoading) onJoinRoom();
  };

  return (
    <div className="chaos-page">
      {/* 画面全体の雰囲気を揃える薄いぼかし背景 */}
      <div
        className="chaos-bg-blur"
        style={{ backgroundImage: `url("${HERO_IMAGE}")` }}
        aria-hidden="true"
      />
      <div className="chaos-bg-overlay" aria-hidden="true" />

      <main className="chaos-container">
        {/* SEO用の見出し（画面上は画像タイトルをそのまま見せる） */}
        <h1 className="chaos-sr-only">
          カオス人狼｜アプリ不要・全18種スキルのブラウザ人狼ゲーム
        </h1>

        {/* 上部：文字が切れないメイン画像エリア */}
        <div className="chaos-hero">
          <img
            src={HERO_IMAGE}
            alt="カオス人狼｜アプリ不要・全18種スキルのブラウザ人狼ゲーム（3〜25人／完全無料）"
            className="chaos-hero-img"
          />
          <div className="chaos-hero-fade" aria-hidden="true" />
        </div>

        {/* 下部：名前・部屋番号・ボタンの操作パネル */}
        <section className="chaos-panel" aria-label="ゲームを始める">
          <div className="chaos-field">
            <label htmlFor="chaos-player-name" className="chaos-label">
              プレイヤー名
            </label>
            <input
              id="chaos-player-name"
              type="text"
              className="chaos-input"
              placeholder="ニックネームを入力"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={12}
              autoComplete="nickname"
            />
          </div>

          <button
            type="button"
            className="chaos-btn chaos-btn-primary"
            onClick={handleCreate}
            disabled={isLoading}
          >
            {isLoading ? '準備中...' : '新しく部屋を作る（ホスト）'}
          </button>

          <div className="chaos-divider">
            <span>または</span>
          </div>

          <form onSubmit={handleJoin} className="chaos-join-form">
            <div className="chaos-field">
              <label htmlFor="chaos-room-code" className="chaos-label">
                部屋番号（4桁）
              </label>
              <input
                id="chaos-room-code"
                type="text"
                inputMode="numeric"
                className="chaos-input chaos-input-code"
                placeholder="例：1234"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                maxLength={6}
              />
            </div>

            <button
              type="submit"
              className="chaos-btn chaos-btn-secondary"
              disabled={isLoading}
            >
              部屋に参加する
            </button>
          </form>

          {errorMessage && (
            <p className="chaos-error" role="alert">
              {errorMessage}
            </p>
          )}
        </section>

        {/* 遊び方＆注目スキル紹介（検索対策＋説明） */}
        <section className="chaos-info" aria-label="カオス人狼の特徴">
          <h2 className="chaos-info-title">アプリ不要・3ステップで開始</h2>
          <ol className="chaos-steps">
            <li>全員このURLを開くだけ（登録不要）</li>
            <li>ホストが部屋を作って4桁番号を共有</li>
            <li>名前と番号を入れて即スタート（3〜25人）</li>
          </ol>

          <div className="chaos-skills">
            <span className="chaos-skill-tag">別班</span>
            <span className="chaos-skill-tag">独裁者</span>
            <span className="chaos-skill-tag">弁護士</span>
            <span className="chaos-skill-tag">爆弾魔</span>
            <span className="chaos-skill-tag">社長</span>
            <span className="chaos-skill-tag">ほか全18種</span>
          </div>
        </section>
      </main>
    </div>
  );
}
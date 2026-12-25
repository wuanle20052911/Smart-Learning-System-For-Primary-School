import React, { useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import LessonGameSession from './LessonGameSession.jsx';
import LessonGameFrame from './LessonGameFrame.jsx';

export default function LessonMiniGames({ lessonTitle, games, hasStory, storyFinished = false, onBack, onContinue, onGameFinished }) {
  const [activeGame, setActiveGame] = useState(null);
  const [framedGame, setFramedGame] = useState(null);
  const backLabel = hasStory ? '← Xem lại truyện' : '← Quay lại bài học';
  return <section className="lesson-game-select" aria-label="Trò chơi của bài học">
    <header className="study-adventure-header">
      <div><span className="study-adventure-kicker">{storyFinished ? 'CÂU CHUYỆN ĐÃ KẾT THÚC' : 'TRÒ CHƠI CỦA BÀI HỌC'}</span><h2>{lessonTitle}</h2></div>
      <button className="lesson-close" type="button" onClick={onBack}>{backLabel}</button>
    </header>
    <div className="lesson-game-select-content">
      {activeGame
        ? <LessonGameSession
          gameType={activeGame.gameType}
          onBack={() => setActiveGame(null)}
          onFinished={onGameFinished && ((result) => onGameFinished({ ...result, title: activeGame.title }))}
        />
        : <>
          <div className="lesson-game-banner">
            <div className="lesson-game-select-heading">
              <span aria-hidden="true"><SystemIcon name="video-lesson" className="ui-icon-xl" /></span>
              <div>
                <small>CHẶNG TIẾP THEO</small>
                <h1><span>Cùng chinh phục</span><strong>{lessonTitle}!</strong></h1>
              </div>
            </div>
            <p className="lesson-game-select-intro">Mỗi trò chơi là một chặng riêng. Hoàn thành các thử thách để ôn lại kiến thức của bài nhé.</p>
          </div>
          <div className="lesson-game-grid">
            {games.map((game, index) => <button
              className="lesson-game-card"
              type="button"
              key={game.slug}
              // Game có sẵn trong ứng dụng chạy trực tiếp; game dạng trang HTML mở trong khung ngay tại đây.
              onClick={() => (game.gameType ? setActiveGame(game) : setFramedGame(game))}
            >
              <span className="lesson-game-icon" aria-hidden="true">{game.icon}</span>
              <small>TRÒ CHƠI {index + 1}</small>
              <strong>{game.title}</strong>
              <p>{game.description}</p>
              <span className="lesson-game-link">Bắt đầu chơi</span>
            </button>)}
          </div>
          <div className="lesson-game-select-actions">
            <button className="adventure-secondary-button" type="button" onClick={onBack}>{backLabel}</button>
            <button className="adventure-primary-button" type="button" onClick={onContinue}>Vào bài học →</button>
          </div>
        </>}
    </div>
    {framedGame && <LessonGameFrame game={framedGame} onClose={() => setFramedGame(null)} />}
  </section>;
}

import React, { useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';

const ACHIEVEMENT_ICON_MAP = {
  first_lesson: 'lesson',
  five_lessons: 'hardworking',
  high_scorer: 'excellent',
  streak_7: 'sun',
  weekly_challenger: 'ranking',
  fashion_collector: 'gift'
};

function getAchievementIconName(ach) {
  return ACHIEVEMENT_ICON_MAP[ach?.key] || 'badge';
}

export default function AvatarAchievementsView({
  wallet = { balance: 0, lifetime_earned: 0, lifetime_spent: 0 },
  stats = {},
  achievements = [],
  rewardRules = [],
  transactions = [],
  migrationReady = true,
  onClaimMilestone
}) {
  const [claimingKey, setClaimingKey] = useState('');
  const [claimMessage, setClaimMessage] = useState(null);

  const ruleMap = Object.fromEntries((rewardRules || []).map((r) => [r.rule_key, r]));
  const dailyCoins = ruleMap.daily_goal?.coins ?? 15;
  const weeklyCoins = ruleMap.weekly_challenge?.coins ?? 30;
  const streakCoins = ruleMap.streak_7_days?.coins ?? 50;
  const lessonCoins = ruleMap.lesson_complete?.coins ?? 10;
  const highScoreCoins = ruleMap.high_score?.coins ?? 20;
  const dailyCap = ruleMap.daily_cap?.coins ?? 150;

  const claim = async (milestone) => {
    setClaimingKey(milestone);
    setClaimMessage(null);
    try {
      const result = await onClaimMilestone(milestone);
      if (result?.reward?.awarded) {
        setClaimMessage({ type: 'success', text: `Tuyệt vời! Em vừa nhận +${result.reward.coins_added} Learning Coins!` });
      } else if (result?.reward?.reason === 'already_awarded') {
        setClaimMessage({ type: 'warn', text: 'Em đã nhận phần thưởng cho mốc này rồi nhé!' });
      } else if (result?.reward?.reason === 'daily_cap_reached') {
        setClaimMessage({ type: 'warn', text: `Em đã đạt giới hạn ${dailyCap} Learning Coins hôm nay. Ngày mai tiếp tục nhé!` });
      } else {
        setClaimMessage({ type: 'warn', text: 'Chưa thể nhận thưởng lúc này.' });
      }
    } catch (error) {
      setClaimMessage({ type: 'error', text: error.message || 'Chưa đủ điều kiện nhận thưởng.' });
    } finally {
      setClaimingKey('');
    }
  };

  return (
    <section className="ach-shell" aria-label="Thành tích học tập và Learning Coins">
      {/* 4 thẻ thống kê ví xu & chuỗi học */}
      <div className="ach-stats-row">
        <article className="ach-stat-card gold">
          <SystemIcon name="star" className="avatar-stat-icon" />
          <div>
            <small>Số dư Learning Coins</small>
            <strong>{Number(wallet.balance || 0).toLocaleString('vi-VN')}</strong>
          </div>
        </article>
        <article className="ach-stat-card violet">
          <SystemIcon name="sun" className="avatar-stat-icon" />
          <div>
            <small>Chuỗi ngày học liên tiếp</small>
            <strong>{stats.streakDays || 0} ngày</strong>
          </div>
        </article>
        <article className="ach-stat-card mint">
          <SystemIcon name="lesson" className="avatar-stat-icon" />
          <div>
            <small>Bài học đã hoàn thành</small>
            <strong>{stats.completedLessons || 0} bài</strong>
          </div>
        </article>
        <article className="ach-stat-card sky">
          <SystemIcon name="teacher-trophy" className="avatar-stat-icon" />
          <div>
            <small>Tổng xu đã tích lũy</small>
            <strong>{Number(wallet.lifetime_earned || 0).toLocaleString('vi-VN')}</strong>
          </div>
        </article>
      </div>

      {!migrationReady && (
        <div className="shop-notice warn" role="status">
          <span className="shop-notice-text"><SystemIcon name="info" className="avatar-ui-icon-sm" /> Quản trị viên cần chạy migration <code>supabase/059_avatar_companion_and_shop.sql</code> để lưu ví Learning Coins và thành tích vào cơ sở dữ liệu.</span>
        </div>
      )}

      {claimMessage && (
        <div className={`shop-notice ${claimMessage.type}`} role="status">
          {claimMessage.text}
        </div>
      )}

      <div className="ach-grid">
        {/* Cột trái: Nhiệm vụ nhận thưởng Learning Coins */}
        <section className="ach-card">
          <h2><SystemIcon name="badge" className="avatar-ui-icon" /> Nhiệm vụ nhận Learning Coins</h2>
          <p className="ach-sub">Học thật vui, nhận xu thật! Tối đa {dailyCap} xu mỗi ngày.</p>

          <div className="ach-quest-list">
            <article className="ach-quest-item">
              <div>
                <strong><SystemIcon name="schedule" className="avatar-ui-icon-sm" /> Mục tiêu học tập hằng ngày</strong>
                <small>Hoàn thành ít nhất 1 hoạt động học hôm nay ({stats.todayActivityCount || 0}/1)</small>
              </div>
              <button
                type="button"
                className="ach-claim-btn"
                disabled={!migrationReady || claimingKey === 'daily_goal'}
                onClick={() => claim('daily_goal')}
              >
                {claimingKey === 'daily_goal' ? '...' : <>+{dailyCoins} <SystemIcon name="star" className="avatar-ui-icon-xs" /></>}
              </button>
            </article>

            <article className="ach-quest-item">
              <div>
                <strong><SystemIcon name="ranking" className="avatar-ui-icon-sm" /> Thử thách tuần</strong>
                <small>Hoàn thành 3 hoạt động học tập trong tuần ({Math.min(3, stats.weeklyActivities || 0)}/3)</small>
              </div>
              <button
                type="button"
                className="ach-claim-btn"
                disabled={!migrationReady || claimingKey === 'weekly_challenge'}
                onClick={() => claim('weekly_challenge')}
              >
                {claimingKey === 'weekly_challenge' ? '...' : <>+{weeklyCoins} <SystemIcon name="star" className="avatar-ui-icon-xs" /></>}
              </button>
            </article>

            <article className="ach-quest-item">
              <div>
                <strong><SystemIcon name="sun" className="avatar-ui-icon-sm" /> Chuỗi 7 ngày chăm chỉ</strong>
                <small>Duy trì học tập liên tục 7 ngày ({Math.min(7, stats.streakDays || 0)}/7 ngày)</small>
              </div>
              <button
                type="button"
                className="ach-claim-btn"
                disabled={!migrationReady || claimingKey === 'streak_7_days'}
                onClick={() => claim('streak_7_days')}
              >
                {claimingKey === 'streak_7_days' ? '...' : <>+{streakCoins} <SystemIcon name="star" className="avatar-ui-icon-xs" /></>}
              </button>
            </article>
          </div>

          <div className="ach-auto-rules">
            <strong className="ach-inline-heading"><SystemIcon name="effort" className="avatar-ui-icon-sm" /> Thưởng tự động khi học tập:</strong>
            <ul>
              <li>Hoàn thành bài học hoặc nộp bài tập: <b>+{lessonCoins} Learning Coins</b></li>
              <li>Đạt điểm cao (≥ 80%) bài kiểm tra/luyện tập: <b>+{highScoreCoins} Learning Coins</b></li>
            </ul>
          </div>
        </section>

        {/* Cột phải: Huy hiệu thành tích & Trang phục mở khóa */}
        <section className="ach-card">
          <h2><SystemIcon name="teacher-trophy" className="avatar-ui-icon" /> Huy hiệu thành tích</h2>
          <p className="ach-sub">Chinh phục các cột mốc để nhận huy hiệu và trang phục đặc biệt.</p>

          <div className="ach-badge-grid">
            {(achievements.length ? achievements : [
              { key: 'first_lesson', title: 'Bước chân đầu tiên', description: 'Hoàn thành bài học đầu tiên.', reward_coins: 10, unlocked: false },
              { key: 'five_lessons', title: 'Ong chăm học giỏi', description: 'Hoàn thành 5 bài học.', reward_coins: 25, unlocked: false },
              { key: 'high_scorer', title: 'Ngôi sao điểm cao', description: 'Đạt từ 80% trở lên.', reward_coins: 20, unlocked: false },
              { key: 'streak_7', title: 'Chiến binh 7 ngày', description: 'Học liên tiếp 7 ngày (+ Mũ học viện).', reward_coins: 50, reward_item_id: 'hat-academy', unlocked: false }
            ]).map((ach) => (
              <article key={ach.key} className={`ach-badge-item${ach.unlocked ? ' unlocked' : ''}`}>
                <span className="ach-badge-icon" aria-hidden="true">
                  <SystemIcon name={getAchievementIconName(ach)} className="avatar-ach-badge-svg" />
                </span>
                <div>
                  <strong>{ach.title}</strong>
                  <small>{ach.description}</small>
                  <div className="ach-badge-meta">
                    <span>
                      <SystemIcon name={ach.unlocked ? 'completed' : 'unlock'} className="avatar-ui-icon-tiny" />
                      {ach.unlocked ? 'Đã mở khóa' : 'Chưa đạt'}
                    </span>
                    {ach.reward_coins > 0 && <b>+{ach.reward_coins} xu</b>}
                    {ach.reward_item_id && <b><SystemIcon name="gift" className="avatar-ui-icon-tiny" /> Trang phục đặc biệt</b>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Lịch sử nhận và tiêu Learning Coins */}
      <section className="ach-card ach-history-card">
        <h2><SystemIcon name="attendance" className="avatar-ui-icon" /> Lịch sử nhận &amp; tiêu Learning Coins</h2>
        {transactions.length ? (
          <div className="ach-tx-list">
            {transactions.map((tx) => (
              <div className="ach-tx-row" key={tx.id}>
                <div>
                  <strong>{tx.description || (tx.amount > 0 ? 'Nhận thưởng học tập' : 'Mua trang phục')}</strong>
                  <small>{new Date(tx.created_at).toLocaleString('vi-VN')}</small>
                </div>
                <span className={`ach-tx-amount ${tx.amount >= 0 ? 'plus' : 'minus'}`}>
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} <SystemIcon name="star" className="avatar-ui-icon-xs" />
                </span>
                <small className="ach-tx-bal">Số dư: {tx.balance_after} xu</small>
              </div>
            ))}
          </div>
        ) : (
          <p className="ach-empty">Chưa có giao dịch Learning Coins nào. Hoàn thành một bài học hoặc bài tập để nhận xu đầu tiên nhé!</p>
        )}
      </section>
    </section>
  );
}

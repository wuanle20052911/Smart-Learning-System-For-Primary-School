import React from 'react';
import './ErrorPage.css';

const VARIANTS = {
  404: {
    code: '404',
    title: 'Ôi! Không tìm thấy trang này',
    message: 'Có thể đường dẫn bị gõ nhầm, hoặc trang đã được chuyển đi chỗ khác rồi.',
    tone: 'blue'
  },
  403: {
    code: '403',
    title: 'Bạn chưa được vào trang này',
    message: 'Trang này chỉ dành cho tài khoản có quyền phù hợp. Hãy quay về khu vực của bạn nhé.',
    tone: 'amber'
  },
  500: {
    code: '500',
    title: 'Hệ thống đang gặp trục trặc',
    message: 'Đã có lỗi xảy ra khi tải trang. Bạn thử tải lại sau ít phút nhé, thầy cô kỹ thuật đang xử lý.',
    tone: 'red'
  },
  offline: {
    code: 'Mất mạng',
    title: 'Không có kết nối Internet',
    message: 'Hãy kiểm tra Wi-Fi hoặc dây mạng, rồi bấm "Thử lại".',
    tone: 'slate'
  }
};

export default function ErrorPage({
  status = 404,
  title,
  message,
  detail,
  homePath = '/',
  go,
  onRetry
}) {
  const variant = VARIANTS[status] || VARIANTS[500];
  const navigate = (target) => {
    if (go) go(target);
    else window.location.assign(target);
  };
  const retry = onRetry || (() => window.location.reload());
  const canGoBack = window.history.length > 1;
  const showRetry = status === 500 || status === 'offline';

  return (
    <main className={`error-page error-page--${variant.tone}`} role="alert" aria-live="polite">
      <div className="error-page-card">
        <div className="error-page-art" aria-hidden="true">
          <span className="error-page-bubble">?</span>
          <img src="/public/img/robot.png" alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
        </div>
        <p className="error-page-code">{variant.code}</p>
        <h1>{title || variant.title}</h1>
        <p className="error-page-message">{message || variant.message}</p>
        {detail ? (
          <details className="error-page-detail">
            <summary>Thông tin kỹ thuật</summary>
            <pre>{detail}</pre>
          </details>
        ) : null}
        <div className="error-page-actions">
          {showRetry ? (
            <button type="button" className="error-page-btn error-page-btn--primary" onClick={retry}>Thử lại</button>
          ) : null}
          <button
            type="button"
            className={`error-page-btn ${showRetry ? 'error-page-btn--ghost' : 'error-page-btn--primary'}`}
            onClick={() => navigate(homePath)}
          >
            Về trang chính
          </button>
          {canGoBack && !showRetry ? (
            <button type="button" className="error-page-btn error-page-btn--ghost" onClick={() => window.history.back()}>Quay lại</button>
          ) : null}
        </div>
      </div>
    </main>
  );
}

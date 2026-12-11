import React from 'react';
import ErrorPage from './ErrorPage.jsx';
import { authHeaders, readSession } from '../services/api.js';

// Báo lỗi màn hình bị sập về server để admin xem trong nhật ký lỗi; lỗi khi gửi thì bỏ qua.
function reportUiError(error, componentStack) {
  if (!readSession()?.access_token) return;
  fetch('/api/error-logs', {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify({
      message: String(error?.stack || error?.message || error).slice(0, 2000),
      detail: String(componentStack || '').slice(0, 2000),
      page: window.location.pathname
    })
  }).catch(() => {});
}

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info?.componentStack);
    reportUiError(error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const detail = import.meta.env.DEV ? (this.state.error.stack || String(this.state.error)) : undefined;
    return <ErrorPage status={500} detail={detail} />;
  }
}

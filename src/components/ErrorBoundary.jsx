import React from 'react';
import ErrorPage from './ErrorPage.jsx';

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
  }

  render() {
    if (!this.state.error) return this.props.children;
    const detail = import.meta.env.DEV ? (this.state.error.stack || String(this.state.error)) : undefined;
    return <ErrorPage status={500} detail={detail} />;
  }
}

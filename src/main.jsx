import { StrictMode, Component } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// If anything crashes, show a friendly fallback with a way to still order,
// instead of a blank white page.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('RISK EGYPT app error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-4">
          <h1 className="text-2xl font-black uppercase">Something went wrong</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Please refresh the page. You can also order directly on WhatsApp.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-3 rounded-xl bg-[#0a0a0a] dark:bg-white text-white dark:text-[#0a0a0a] text-xs font-black uppercase"
            >
              Refresh
            </button>
            <a
              href="https://wa.me/201004458459"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl border border-[#0a0a0a] dark:border-white text-xs font-black uppercase"
            >
              Order on WhatsApp
            </a>
          </div>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

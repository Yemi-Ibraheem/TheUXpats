import { Component, type ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Home from './Home';
import Admin from './Admin';
import Mastermind from './mastermind/Mastermind';

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100vh',
            background: '#12100e',
            color: '#f4ead5',
            padding: '3rem 2rem',
            fontFamily: 'Inter, sans-serif',
          }}
        >
          <h2 style={{ color: '#f2c96b', marginBottom: '0.75rem' }}>
            Mastermind encountered a runtime error
          </h2>
          <pre
            style={{
              background: '#1c1814',
              padding: '1rem',
              borderRadius: '10px',
              border: '1px solid rgba(217,164,65,0.3)',
              overflowX: 'auto',
              color: '#ffa588',
            }}
          >
            {this.state.error.message}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  return (
    <RouteErrorBoundary>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/mastermind" element={<Mastermind />} />
        <Route path="/mastermind/*" element={<Navigate to="/mastermind" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </RouteErrorBoundary>
  );
}

export default App;

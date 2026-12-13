import { Component, lazy, Suspense, type ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Home from './Home';
import { services } from './services';
const Admin = lazy(() => import('./Admin'));
const Mastermind = lazy(() => import('./mastermind/Mastermind'));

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
        {services.map(({path},i) => <Route key={path} path={path} element={<Home stage={i}/>} />)}
        <Route path="/admin" element={<Suspense fallback="Loading…"><Admin /></Suspense>} />
        <Route path="/mastermind" element={<Suspense fallback="Loading…"><Mastermind /></Suspense>} />
        <Route path="/mastermind/*" element={<Navigate to="/mastermind" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </RouteErrorBoundary>
  );
}

export default App;

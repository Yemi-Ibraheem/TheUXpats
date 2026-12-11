import { Routes, Route } from 'react-router-dom';
import Home from './Home';
import Admin from './Admin';
import Mastermind from './mastermind/Mastermind';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/mastermind" element={<Mastermind />} />
    </Routes>
  );
}

export default App;

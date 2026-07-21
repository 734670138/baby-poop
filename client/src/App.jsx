import { Routes, Route } from 'react-router-dom';
import BottomNav from './components/BottomNav.jsx';
import Toast from './components/Toast.jsx';
import Home from './pages/Home.jsx';
import Records from './pages/Records.jsx';
import Partner from './pages/Partner.jsx';
import Mine from './pages/Mine.jsx';
import Achievements from './pages/Achievements.jsx';

export default function App() {
  return (
    <div className="app">
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/records" element={<Records />} />
          <Route path="/partner" element={<Partner />} />
          <Route path="/mine" element={<Mine />} />
          <Route path="/achievements" element={<Achievements />} />
        </Routes>
      </main>
      <BottomNav />
      <Toast />
    </div>
  );
}

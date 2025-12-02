import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import MyTrips from './pages/MyTrips';
import Community from './pages/Community';
import About from './pages/About';
import Contact from './pages/Contact';
import Regions from './pages/Regions';
import TripPlanning from './pages/TripPlanning';
import FullItinerary from './pages/FullItinerary';
import ImportTrip from './pages/ImportTrip';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import Help from './pages/Help';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navigation from './components/Navigation';
import Footer from './components/Footer';
import TripModal from './components/TripModal';
import PlaceDetail from './pages/PlaceDetail';

function App() {
  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  return (
    <AuthProvider>
      <Router>
        <div className="flex flex-col min-h-screen bg-brand-background text-white">
          <Navigation onStartTrip={() => setIsTripModalOpen(true)} />
          <main className="flex-grow">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/my-trips" element={<ProtectedRoute><MyTrips /></ProtectedRoute>} />
              <Route path="/community" element={<Community />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              {/* Restored routes */}
              <Route path="/regions" element={<Regions />} />
              <Route path="/trip-planning" element={<TripPlanning />} />
              <Route path="/trip-planning/:id" element={<TripPlanning />} />
              <Route path="/full-itinerary/:id" element={<FullItinerary />} />
              <Route path="/import-trip" element={<ImportTrip />} />
              {/* Place Detail */}
              <Route path="/place" element={<PlaceDetail />} />
              {/* Legal */}
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              {/* Support */}
              <Route path="/help" element={<Help />} />
            </Routes>
          </main>
          {/* 全局开始行程弹窗 */}
          <TripModal isOpen={isTripModalOpen} onClose={() => setIsTripModalOpen(false)} />
          <Footer />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;

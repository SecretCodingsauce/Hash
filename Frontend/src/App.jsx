import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/Navbar.jsx";
import SearchPage from "./components/SearchPage.jsx";
import GameDetailsPage from "./components/GameDetails.jsx";
import ReviewFormPage from "./pages/ReviewFormPage";
import ReviewDetailsPage from "./pages/ReviewDetailsPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import ProfilePage from "./pages/ProfilePage.jsx";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<SearchPage />} />
          <Route path="/game/:gameId" element={<GameDetailsPage />} />
          <Route path="/game/:gameId/review" element={<ReviewFormPage />} />
          <Route path="/review/:reviewId" element={<ReviewDetailsPage />} />          
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/profile/:username" element={<ProfilePage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
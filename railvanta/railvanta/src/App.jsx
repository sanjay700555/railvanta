import { Routes, Route } from "react-router-dom";
import "./App.css";
import Navbar from "./Components/Navbar";
import Footer from "./Components/Footer";
import Home from "./pages/Home";
import Trains from "./pages/Trains";
import About from "./pages/About";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Booking from "./pages/Booking";
import MyBookings from "./pages/MyBookings";
import PnrStatus from "./pages/PnrStatus";
import Admin from "./pages/Admin";
function App() {
  return (
    <div className="app-layout">
      <Navbar />
  <div className="pages-content">
    <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/trains" element={<Trains />} />
        <Route path="/about" element={<About />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/book" element={<Booking />} />
        <Route path="/my-bookings" element={<MyBookings />} />
        <Route path="/pnr" element={<PnrStatus />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </div>
    <Footer/>
    </div>
      
  );
}

export default App;
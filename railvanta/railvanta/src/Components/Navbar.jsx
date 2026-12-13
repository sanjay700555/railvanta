import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Navbar() {
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <header>
      <h2>🚆 Railvanta</h2>

      <nav>
        <Link to="/">Home</Link>
        <Link to="/trains">Trains</Link>
        <Link to="/about">About</Link>
        <Link to="/pnr">PNR Status</Link>

        {!loading &&
          (user ? (
            <>
              <Link to="/my-bookings">My Bookings</Link>
              {user.role === "admin" && <Link to="/admin">Admin</Link>}
              <span>Hi, {user.name}</span>
              <button onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <button onClick={() => navigate("/login")}>Login</button>
              <button onClick={() => navigate("/signup")}>Sign Up</button>
            </>
          ))}
      </nav>
    </header>
  );
}

export default Navbar;
import { Link } from "react-router-dom";
import "./Footer.css";

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-content">
        <div>
          <h3>🚆 Railvanta</h3>
          <p>Railway reservation, simple and convenient.</p>
        </div>

        <div className="footer-links">
          <Link to="/">Home</Link>
          <Link to="/trains">Trains</Link>
          <Link to="/about">About</Link>
        </div>
      </div>

      <p className="footer-copy">
        © {new Date().getFullYear()} Railvanta. Demo project, not affiliated with IRCTC.
      </p>
    </footer>
  );
}

export default Footer;
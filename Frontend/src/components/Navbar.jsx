import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import styles from "./Navbar.module.css";

function Navbar() {
  const { user, logoutUser } = useAuth();

  return (
    <nav className={styles.navbar}>
      <div className={styles.navContent}>
        <Link to="/" className={styles.brand}>
          🎮 Hash
        </Link>

        <div className={styles.navLinks}>
          {user ? (
            <>
              <Link to={`/profile/${user.username}`} className={styles.username} style={{ textDecoration: "none" }}>
            @{user.username}
              </Link>
              <button onClick={logoutUser} className={styles.logoutBtn}>
                Log Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={styles.link}>
                Log In
              </Link>
              <Link to="/signup" className={styles.signupBtn}>
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;

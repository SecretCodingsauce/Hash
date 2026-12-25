import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api";
import styles from "./ProfilePage.module.css";

function ProfilePage() {
  const { username } = useParams();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await api.get(`/api/users/${username}`);
        setProfile(response.data);
      } catch (err) {
        setError(err.response?.status === 404 ? "User not found." : "Failed to load profile.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [username]);

  if (loading) return <div className={styles.statusMessage}>Loading profile...</div>;
  if (error) return <div className={styles.errorMessage}>{error}</div>;
  if (!profile) return null;

  return (
    <div className={styles.container}>
      {/* Top Profile Banner with Karma & Games Logged */}
      <div className={styles.profileHeader}>
        <div>
          <h1 className={styles.username}>@{profile.username}</h1>
          <p className={styles.joinedDate}>
            Member since {new Date(profile.created_at).toLocaleDateString()}
          </p>
        </div>

        <div className={styles.statsRow}>
          <div className={styles.statBox}>
            <span className={styles.statValue}>{profile.total_reviews}</span>
            <span className={styles.statLabel}>Reviews</span>
          </div>
          <div className={styles.statBox}>
            <span className={styles.statValue}>{profile.karma}</span>
            <span className={styles.statLabel}>Karma</span>
          </div>
        </div>
      </div>

      {/* User's Logged Reviews */}
      <h2 className={styles.sectionTitle}>Logged Games & Reviews</h2>

      {profile.reviews.length === 0 ? (
        <p className={styles.statusMessage}>@{profile.username} hasn't reviewed any games yet.</p>
      ) : (
        <div className={styles.reviewList}>
          {profile.reviews.map((rev) => (
            <div key={rev.id} className={styles.reviewCard}>
              <div className={styles.cardTop}>
                <Link to={`/game/${rev.igdb_game_id}`} className={styles.gameLink}>
                  {rev.game_name}
                </Link>
                <span className={styles.ratingBadge}>★ {rev.rating.toFixed(1)} / 5.0</span>
              </div>

              {rev.title && <h3 className={styles.reviewTitle}>{rev.title}</h3>}

              <div className={styles.metaBadges}>
                <span className={styles.statusBadge}>{rev.play_status}</span>
                {rev.platform && <span className={styles.platformBadge}>{rev.platform}</span>}
                {rev.contains_spoilers && <span className={styles.spoilerBadge}>⚠ Spoilers</span>}
              </div>

              {rev.review_text && !rev.contains_spoilers && (
                <p className={styles.reviewBody}>{rev.review_text}</p>
              )}

              <div className={styles.cardFooter}>
                <span>Logged on {new Date(rev.created_at).toLocaleDateString()}</span>
                <Link to={`/review/${rev.id}`} className={styles.discussionLink}>
                  View full review & discussion →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ProfilePage;

import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import styles from "./GameDetails.module.css";

function GameDetailsPage() {
  const { gameId } = useParams();
  const { user } = useAuth(); // Grab the currently logged-in user

  // Game & Reviews data state
  const [game, setGame] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const handleDeletePinnedReview = async () => {
  if (!userReview) return;
  if (!window.confirm("Are you sure you want to delete your review?")) return;

  try {
    await api.delete(`/api/reviews/${userReview.id}`);
    setReviews((prev) => prev.filter((r) => r.id !== userReview.id));
  } catch (err) {
    alert(err.response?.data?.detail || "Failed to delete review.");
  }
};

  useEffect(() => {
    const fetchPageData = async () => {
      setLoading(true);
      try {
        const [gameRes, reviewsRes] = await Promise.all([
          api.get(`/api/games/${gameId}`),
          api.get(`/api/games/${gameId}/reviews`),
        ]);
        setGame(gameRes.data);
        setReviews(reviewsRes.data);
      } catch (err) {
        setError("Could not load game details.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchPageData();
  }, [gameId]);

  if (loading) return <div className={styles.statusMessage}>Loading game details...</div>;
  if (error) return <div className={styles.errorMessage}>{error}</div>;
  if (!game) return null;

  const releaseYear = game.first_release_date
    ? new Date(game.first_release_date * 1000).getFullYear()
    : "TBA";

  const developer = game.involved_companies?.find((c) => c.developer)?.company?.name;

   const userReview = user ? reviews.find((r) => r.author.id === user.id) : null;
   const otherReviews = user ? reviews.filter((r) => r.author.id !== user.id) : reviews;

  return (
    <div className={styles.container}>
      <Link to="/" className={styles.backLink}>
        ← Back to Search
      </Link>

      {/* Top Game Info Section */}
      <div className={styles.headerLayout}>
        <div className={styles.coverColumn}>
          {game.cover?.url ? (
            <img src={game.cover.url} alt={game.name} className={styles.coverImage} />
          ) : (
            <div className={styles.noCover}>No Cover</div>
          )}
        </div>

        <div className={styles.infoColumn}>
          <h1 className={styles.gameTitle}>
            {game.name} <span className={styles.releaseYear}>({releaseYear})</span>
          </h1>

          {developer && (
            <p className={styles.developer}>
              Developed by <strong>{developer}</strong>
            </p>
          )}

          {game.genres && (
            <div className={styles.genreList}>
              {game.genres.map((genre) => (
                <span key={genre.id} className={styles.genreBadge}>
                  {genre.name}
                </span>
              ))}
            </div>
          )}

          <p className={styles.summary}>
            {game.summary || "No summary available for this title."}
          </p>
        </div>
      </div>

      {/* Bottom Reviews & Logging Section */}
      <div className={styles.reviewsSection}>
        <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
          Reviews ({reviews.length})</h2>

        {user ? (
          !userReview && (
              <Link to={`/game/${gameId}/review`} className={styles.leaveReviewBtn}>
                + Leave a Review
              </Link>
            )
          ) : (
            <Link to="/login" className={styles.loginLink}>
              Log in to leave a review
            </Link>
          )}
        </div>

        {userReview && (
          <div className={styles.userPinnedBox}>
            <div className={styles.pinnedHeader}>
              <span className={styles.pinnedLabel}>Your Review</span>
             <div className={styles.actionGroup}>
    <Link to={`/game/${gameId}/review`} className={styles.editBtn}>
      Edit Review
    </Link>
    <button onClick={handleDeletePinnedReview} className={styles.deleteBtn}>
      Delete
    </button>
  </div>
            </div>

            <div className={styles.reviewHeader}>
              <span className={styles.reviewerName}>@{userReview.author.username}</span>
              <span className={styles.ratingBadge}>★ {userReview.rating.toFixed(1)} / 5.0</span>
            </div>

            {userReview.title && <h3 className={styles.reviewTitle}>{userReview.title}</h3>}

            <div className={styles.metaBadges}>
              <span className={styles.statusBadge}>{userReview.play_status}</span>
              {userReview.platform && (
                <span className={styles.platformBadge}>{userReview.platform}</span>
              )}
              {userReview.contains_spoilers && (
                <span className={styles.spoilerBadge}>⚠ Spoilers</span>
              )}
            </div>

            {userReview.review_text && <p className={styles.reviewBody}>{userReview.review_text}</p>}

            <div className={styles.reviewFooter}>
              <span className={styles.reviewDate}>
                Logged on {new Date(userReview.created_at).toLocaleDateString()}
              </span>
              <Link to={`/review/${userReview.id}`} className={styles.readMoreLink}>
                View discussion →
              </Link>
            </div>
          </div>
        )}

        {otherReviews.length === 0 && !userReview ? (
          <p className={styles.statusMessage}>No reviews yet. Be the first to review this game!</p>
        ) : (
          <div className={styles.reviewList}>
            {otherReviews.map((rev) => (
              <Link key={rev.id} to={`/review/${rev.id}`} className={styles.reviewCardLink}>
                <div className={styles.reviewCard}>
                  <div className={styles.reviewHeader}>
                    <span className={styles.reviewerName}>@{rev.author.username}</span>
                    <span className={styles.ratingBadge}>★ {rev.rating.toFixed(1)} / 5.0</span>
                  </div>

                  {rev.title && <h3 className={styles.reviewTitle}>{rev.title}</h3>}

                  <div className={styles.metaBadges}>
                    <span className={styles.statusBadge}>{rev.play_status}</span>
                    {rev.platform && <span className={styles.platformBadge}>{rev.platform}</span>}
                    {rev.contains_spoilers && (
                      <span className={styles.spoilerBadge}>⚠ Spoilers</span>
                    )}
                  </div>
                   {rev.review_text && !rev.contains_spoilers && (
                    <p className={styles.reviewBody}>{rev.review_text}</p>
                  )}

                  <div className={styles.reviewFooter}>
                    <span className={styles.reviewDate}>
                      Logged on {new Date(rev.created_at).toLocaleDateString()}
                    </span>
                    <span className={styles.readMoreLink}>View full review & discussion →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
          
      </div>
    </div>
  );
}

export default GameDetailsPage;

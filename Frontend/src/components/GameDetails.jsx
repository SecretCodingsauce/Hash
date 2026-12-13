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

  // Review Form state (no username state needed anymore!)
  const [rating, setRating] = useState("5.0");
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Fetch game details AND existing reviews in parallel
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

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      // api.js automatically attaches your "Authorization: Bearer <token>" header!
      const response = await api.post("/api/reviews", {
        igdb_game_id: Number(gameId),
        game_name: game.name,
        rating: parseFloat(rating),
        review_text: reviewText.trim() || null,
      });

      // Add the newly created review (including nested author) to the top of the list
      setReviews((prevReviews) => [response.data, ...prevReviews]);
      setReviewText("");
    } catch (err) {
      setFormError(err.response?.data?.detail || "Failed to submit review.");
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className={styles.statusMessage}>Loading game details...</div>;
  if (error) return <div className={styles.errorMessage}>{error}</div>;
  if (!game) return null;

  const releaseYear = game.first_release_date
    ? new Date(game.first_release_date * 1000).getFullYear()
    : "TBA";

  const developer = game.involved_companies?.find((c) => c.developer)?.company?.name;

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
        <h2 className={styles.sectionTitle}>Review This Game</h2>

        {user ? (
          <form onSubmit={handleReviewSubmit} className={styles.reviewForm}>
            <div className={styles.inputGroup}>
              <label className={styles.label}>
                Logged in as <strong>@{user.username}</strong> — Rating
              </label>
              <select
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className={styles.select}
              >
                <option value="5.0">★★★★★ (5.0)</option>
                <option value="4.5">★★★★½ (4.5)</option>
                <option value="4.0">★★★★ (4.0)</option>
                <option value="3.5">★★★½ (3.5)</option>
                <option value="3.0">★★★ (3.0)</option>
                <option value="2.5">★★½ (2.5)</option>
                <option value="2.0">★★ (2.0)</option>
                <option value="1.5">★½ (1.5)</option>
                <option value="1.0">★ (1.0)</option>
                <option value="0.5">½ (0.5)</option>
              </select>
            </div>

            <div className={styles.inputGroup}>
              <label className={styles.label}>Review (Optional)</label>
              <textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Write your thoughts on the gameplay, story, or soundtrack..."
                className={styles.textarea}
              />
            </div>

            {formError && <p className={styles.errorMessage}>{formError}</p>}

            <button type="submit" disabled={submitting} className={styles.submitButton}>
              {submitting ? "sending..." : "Add Review"}
            </button>
          </form>
        ) : (
          <div className={styles.loginPrompt}>
            <Link to="/login" className={styles.loginLink}>Log in</Link> or{" "}
            <Link to="/signup" className={styles.loginLink}>sign up</Link> to review this game.
          </div>
        )}

        {/* Community Reviews List */}

        {reviews.length === 0 ? (
          <p className={styles.statusMessage}>No reviews yet. Be the first to log this game!</p>
        ) : (
          <div className={styles.reviewList}>
            {reviews.map((rev) => (
              <div key={rev.id} className={styles.reviewCard}>
                <div className={styles.reviewHeader}>
                  <span className={styles.reviewerName}>@{rev.author.username}</span>
                  <span className={styles.ratingBadge}>★ {rev.rating.toFixed(1)} / 5.0</span>
                </div>
                {rev.review_text && <p className={styles.reviewBody}>{rev.review_text}</p>}
                <span className={styles.reviewDate}>
                   {new Date(rev.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default GameDetailsPage;

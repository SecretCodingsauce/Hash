import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api"
import styles from "./GameDetails.module.css";

function GameDetails() {
  // 1. Grab the dynamic ":gameId" parameter from the browser URL
  const { gameId } = useParams();

  const [game, setGame] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Review Form state
  const [username, setUsername] = useState("");
  const [rating, setRating] = useState("5.0");
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // 2. Fetch game details automatically when the component mounts or gameId changes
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
    if (!username.trim()) {
      setFormError("Please enter your name.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const response = await api.post("/api/reviews", {
        igdb_game_id: Number(gameId),
        game_name: game.name,
        username: username.trim(),
        rating: parseFloat(rating),
        review_text: reviewText.trim() || null,
      });

      // Prepend the newly saved review to the top of the list immediately!
      setReviews((prevReviews) => [response.data, ...prevReviews]);

      // Reset the form text
      setReviewText("");
    } catch (err) {
      setFormError("Failed to submit review. Please try again.");
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className={styles.statusMessage}>Loading game details...</div>;
  if (error) return <div className={styles.errorMessage}>{error}</div>;
  if (!game) return null;

  // Convert IGDB's Unix timestamp (in seconds) into a readable year
  const releaseYear = game.first_release_date
    ? new Date(game.first_release_date * 1000).getFullYear()
    : "TBA";

  // Extract developer studio name if available
  const developer = game.involved_companies?.find((c) => c.developer)?.company?.name;

  return (
    <div className={styles.container}>
      <div className={{ maxWidth: "900px", margin: "0 auto" }}>
        <Link to="/" className={styles.backLink}>
          ← Back to Search
        </Link>

        <div className={styles.headerLayout}>
          {/* Left Column: Cover Art */}
          <div className={styles.coverColumn}>
            {game.cover?.url ? (
              <img
                src={game.cover.url}
                alt={game.name}
                className={styles.coverImage}
              />
            ) : (
              <div className={styles.noCover}>
                No Cover
              </div>
            )}
          </div>

          {/* Right Column: Metadata */}
          <div className={styles.infoColumn}>
            <h1 className={styles.gameTitle}>
              {game.name} <span className={styles.releaseYear}>({releaseYear})</span>
            </h1>

            {developer && (
              <p className={styles.developer}>
                Developed by <strong>{developer}</strong>
              </p>
            )}

            {/* Genres Badges */}
            {game.genres && (
              <div className={styles.genreList}>
                {game.genres.map((genre) => (
                  <span
                    key={genre.id}
                    className={styles.genreBadge}
                  >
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
        <h2 className={styles.sectionTitle}>Log & Review This Game</h2>

        <form onSubmit={handleReviewSubmit} className={styles.reviewForm}>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label className={styles.label}>Your Name</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., Tarnished"
                className={styles.input}
                required
              />
            </div>

            <div className={styles.inputGroup}>
              <label className={styles.label}>Rating</label>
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
            {submitting ? "Saving..." : "Save Log"}
          </button>
        </form>

        {/* Community Reviews List */}
        <h2 className={styles.sectionTitle}>Recent Reviews ({reviews.length})</h2>

        {reviews.length === 0 ? (
          <p className={styles.statusMessage}>No reviews yet. Be the first to log this game!</p>
        ) : (
          <div className={styles.reviewList}>
            {reviews.map((rev) => (
              <div key={rev.id} className={styles.reviewCard}>
                <div className={styles.reviewHeader}>
                  <span className={styles.reviewerName}>{rev.username}</span>
                  <span className={styles.ratingBadge}>★ {rev.rating.toFixed(1)} / 5.0</span>
                </div>
                {rev.review_text && <p className={styles.reviewBody}>{rev.review_text}</p>}
                <span className={styles.reviewDate}>
                  Logged on {new Date(rev.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

export default GameDetails;
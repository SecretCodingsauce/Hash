import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import styles from "./ReviewFormPage.module.css";

function ReviewFormPage() {
  const { gameId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [game, setGame] = useState(null);
  const [existingReviewId, setExistingReviewId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Form state
  const [title, setTitle] = useState("");
  const [rating, setRating] = useState("5.0");
  const [platform, setPlatform] = useState("");
  const [playStatus, setPlayStatus] = useState("completed");
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Redirect logged-out users to login
    if (!user) {
      navigate("/login");
      return;
    }

    const loadFormData = async () => {
      try {
        const [gameRes, reviewsRes] = await Promise.all([
          api.get(`/api/games/${gameId}`),
          api.get(`/api/games/${gameId}/reviews`),
        ]);
        setGame(gameRes.data);

        // Check if the logged-in user already reviewed this game
        const userReview = reviewsRes.data.find((r) => r.author.id === user.id);
        if (userReview) {
          setExistingReviewId(userReview.id);
          setTitle(userReview.title || "");
          setRating(userReview.rating.toFixed(1));
          setPlatform(userReview.platform || "");
          setPlayStatus(userReview.play_status || "completed");
          setContainsSpoilers(userReview.contains_spoilers || false);
          setReviewText(userReview.review_text || "");
        }
      } catch (err) {
        setError("Failed to load game data.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadFormData();
  }, [gameId, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const payload = {
      igdb_game_id: Number(gameId),
      game_name: game.name,
      title: title.trim() || null,
      platform: platform || null,
      play_status: playStatus,
      contains_spoilers: containsSpoilers,
      rating: parseFloat(rating),
      review_text: reviewText.trim() || null,
    };

    try {
      if (existingReviewId) {
        await api.put(`/api/reviews/${existingReviewId}`, payload);
      } else {
        await api.post("/api/reviews", payload);
      }
      navigate(`/game/${gameId}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save review.");
      setSubmitting(false);
    }
  };

  if (loading) return <div className={styles.container}>Loading editor...</div>;
  if (!game) return null;

  return (
    <div className={styles.container}>
      <Link to={`/game/${gameId}`} className={styles.backLink}>
        ← Back to {game.name}
      </Link>

      <div className={styles.gameBanner}>
        {game.cover?.url && (
          <img src={game.cover.url} alt={game.name} className={styles.miniCover} />
        )}
        <div>
          <h1 className={styles.pageTitle}>
            {existingReviewId ? "Edit Your Review" : "Write a Review"}
          </h1>
          <p className={styles.subtitle}>
            {game.name} • Logging as <strong>@{user?.username}</strong>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.inputGroup}>
          <label className={styles.label}>Review Headline (Optional)</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Summarize your thoughts in one line..."
            maxLength={120}
            className={styles.input}
          />
        </div>

        <div className={styles.formRow}>
          <div className={styles.inputGroup}>
            <label className={styles.label}>Rating</label>
            <select value={rating} onChange={(e) => setRating(e.target.value)} className={styles.select}>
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
            <label className={styles.label}>Play Status</label>
            <select value={playStatus} onChange={(e) => setPlayStatus(e.target.value)} className={styles.select}>
              <option value="completed">Completed</option>
              <option value="playing">Playing</option>
              <option value="dropped">Dropped</option>
              <option value="replay">Replay</option>
            </select>
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.label}>Platform (Optional)</label>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={styles.select}>
              <option value="">Select Platform...</option>
              {game.platforms?.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.label}>Your Review</label>
          <textarea
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="Share your full thoughts on gameplay, story, pacing, or music..."
            className={styles.textarea}
          />
        </div>

        <label className={styles.checkboxGroup}>
          <input
            type="checkbox"
            checked={containsSpoilers}
            onChange={(e) => setContainsSpoilers(e.target.checked)}
            className={styles.checkbox}
          />
          Contains story spoilers
        </label>

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.actions}>
          <button type="submit" disabled={submitting} className={styles.submitBtn}>
            {submitting ? "Saving..." : existingReviewId ? "Update Review" : "Publish Review"}
          </button>
          <Link to={`/game/${gameId}`} className={styles.cancelBtn}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

export default ReviewFormPage;

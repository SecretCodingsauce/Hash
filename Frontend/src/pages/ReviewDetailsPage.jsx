import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import styles from "./ReviewDetailsPage.module.css";

function ReviewDetailsPage() {
  const { reviewId } = useParams();
  const { user } = useAuth();

   const handleDeleteReview = async () => {
    // 1. Ask for confirmation before deleting
    const confirmed = window.confirm("Are you sure you want to delete this review?");
    if (!confirmed) return;

    try {
      // 2. Tell FastAPI to delete the review from PostgreSQL
      await api.delete(`/api/reviews/${reviewId}`);

      // 3. Send the user back to the game's page (since this review no longer exists!)
      navigate(`game/${review.igdb_game_id}`);
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to delete review.");
    }
  };

   const handleDeleteComment = async (commentId) => {
    const confirmed = window.confirm("Delete this comment?");
    if (!confirmed) return;

    try {
      // 1. Tell FastAPI to delete this specific comment
      await api.delete(`/api/comments/${commentId}`);

      // 2. Remove it from our React 'comments' list so it disappears immediately
      setComments((prevComments) =>
        prevComments.filter((comment) => comment.id !== commentId)
      );
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to delete comment.");
    }
  };

  const handleToggleReviewLike = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      const res = await api.post(`/api/reviews/${reviewId}/like`);
      setReview((prev) => ({
        ...prev,
        user_has_liked: res.data.liked,
        total_likes: res.data.total_likes,
      }));
    } catch (err) {
      console.error("Failed to toggle review like:", err);
    }
  };

  const handleToggleCommentLike = async (commentId) => {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      const res = await api.post(`/api/comments/${commentId}/like`);
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, user_has_liked: res.data.liked, total_likes: res.data.total_likes }
            : c
        )
      );
    } catch (err) {
      console.error("Failed to toggle comment like:", err);
    }
  };

  const [review, setReview] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Spoiler reveal state
  const [showSpoilers, setShowSpoilers] = useState(false);

  // Comment form state
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [commentError, setCommentError] = useState(null);

  useEffect(() => {
    const fetchReviewAndComments = async () => {
      setLoading(true);
      try {
        const [reviewRes, commentsRes] = await Promise.all([
          api.get(`/api/reviews/${reviewId}`),
          api.get(`/api/reviews/${reviewId}/comments`),
        ]);
        setReview(reviewRes.data);
        setComments(commentsRes.data);
      } catch (err) {
        setError("Could not load this review.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchReviewAndComments();
  }, [reviewId]);

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    setSubmitting(true);
    setCommentError(null);

    try {
      const response = await api.post(`/api/reviews/${reviewId}/comments`, {
        content: commentText.trim(),
      });

      // Append to the bottom of the chronological thread
      setComments((prev) => [...prev, response.data]);
      setCommentText("");
    } catch (err) {
      setCommentError(err.response?.data?.detail || "Failed to post comment.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className={styles.statusMessage}>Loading review...</div>;
  if (error) return <div className={styles.errorMessage}>{error}</div>;
  if (!review) return null;

  const isSpoilerHidden = review.contains_spoilers && !showSpoilers;

  return (
    <div className={styles.container}>
      <Link to={`/game/${review.igdb_game_id}`} className={styles.backLink}>
        ← Back to {review.game_name}
      </Link>

      {/* Main Review Article */}
      <article className={styles.reviewArticle}>
        <div className={styles.articleHeader}>
          <div>
            <h3 className={styles.gameName}>
              <Link to={`/game/${review.igdb_game_id}`} className={styles.gameLink}>
                {review.game_name}
              </Link>
            </h3>
            <p className={styles.authorLine}>
              Reviewed by <span className={styles.authorName}>@{review.author.username}</span> on{" "}
              {new Date(review.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className={styles.actionGroup}>

          <span className={styles.ratingBadge}>★ {review.rating.toFixed(1)} / 5.0</span>
           {user && user.id === review.author.id && (
              <button onClick={handleDeleteReview} className={styles.deleteBtn}>
                Delete Review
              </button>
            )}
            
        </div>
        </div>

        {review.title && <h1 className={styles.reviewTitle}>{review.title}</h1>}

        <div className={styles.metaBadges}>
          <span className={styles.statusBadge}>{review.play_status}</span>
          {review.platform && <span className={styles.platformBadge}>{review.platform}</span>}
          {review.contains_spoilers && <span className={styles.spoilerBadge}>⚠ Spoilers</span>}
        </div>

        {review.review_text ? (
          isSpoilerHidden ? (
            <div className={styles.spoilerBox}>
              <p style={{ margin: 0 }}>This review contains story spoilers.</p>
              <button onClick={() => setShowSpoilers(true)} className={styles.revealBtn}>
                Reveal Review
              </button>
            </div>
          ) : (
            <p className={styles.reviewBody}>{review.review_text}</p>
          )
        ) : (
          <p className={styles.noText}>Rated without written review.</p>
        )}
        <div className={styles.articleFooter}>
  <button
    onClick={handleToggleReviewLike}
    className={`${styles.likeBtn} ${review.user_has_liked ? styles.likeBtnActive : ""}`}
  >
    {review.user_has_liked ? "♥" : "♡"} {review.total_likes} {review.total_likes === 1 ? "Like" : "Likes"}
  </button>
</div>

      </article>

      {/* Discussion / Comments Section */}
      <section className={styles.commentsSection}>
        <h2 className={styles.sectionTitle}>Discussion ({comments.length})</h2>

        {user ? (
          <form onSubmit={handleCommentSubmit} className={styles.commentForm}>
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={`Add a comment as @${user.username}...`}
              maxLength={1000}
              className={styles.textarea}
              required
            />
            {commentError && <p className={styles.errorMessage}>{commentError}</p>}
            <button type="submit" disabled={submitting} className={styles.submitBtn}>
              {submitting ? "Posting..." : "Post Comment"}
            </button>
          </form>
        ) : (
          <div className={styles.loginPrompt}>
            <Link to="/login" className={styles.loginLink}>Log in</Link> or{" "}
            <Link to="/signup" className={styles.loginLink}>sign up</Link> to join the discussion.
          </div>
        )}

        {comments.length === 0 ? (
          <p className={styles.statusMessage}>No comments yet. Start the conversation!</p>
        ) : (
          <div className={styles.commentList}>
            {comments.map((comment) => (
              <div key={comment.id} className={styles.commentCard}>
                <div className={styles.commentHeader}>
                  <span className={styles.commentAuthor}>@{comment.author.username}</span>
                  <div className={styles.actionGroup}>
    <span className={styles.commentDate}>
      {new Date(comment.created_at).toLocaleDateString()}
    </span>

    <button
      onClick={() => handleToggleCommentLike(comment.id)}
      className={`${styles.likeBtn} ${comment.user_has_liked ? styles.likeBtnActive : ""}`}
    >
      {comment.user_has_liked ? "♥" : "♡"} {comment.total_likes}
    </button>

    {user && user.id === comment.author.id && (
      <button
        onClick={() => handleDeleteComment(comment.id)}
        className={styles.deleteBtn}
      >
        Delete
      </button>
    )}
  </div>
                  
  </div>
                <p className={styles.commentContent}>{comment.content}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default ReviewDetailsPage;

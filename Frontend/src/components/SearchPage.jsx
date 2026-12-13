import { useState } from "react";
import api from "../api"
import { Link } from "react-router-dom";
import styles from "./SearchPage.module.css"

function SearchPage() {
  const [query, setQuery] = useState("");
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault(); // Prevents the browser from refreshing the page on form submit
    if (!query.trim()) return;

    setLoading(true);
    setError(null);

    try {
      // Send GET request to your FastAPI backend
      const response = await api.get("/api/games/search", {
        params: { q: query },
      });
      setGames(response.data.results);
    } catch (err) {
      setError("Failed to fetch games. Is your FastAPI server running?");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      
        <h1 className={styles.title}>🎮 GameBoxd</h1>

        {/* Search Form */}
        <form onSubmit={handleSearch} className={styles.searchForm}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for a game (e.g., Hollow Knight)..."
            className={styles.searchInput}
          />
          <button
            type="submit"
            disabled={loading}
            className={styles.searchButton}
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        {/* Error Message */}
        {error && <p className={styles.error}>{error}</p>}

        {/* Letterboxd-Style Cover Grid */}
        <div className={styles.grid}>
          {games.map((game) => (
             <Link
              key={game.id}
              to={`/game/${game.id}`}
              className={styles.cardLink}
            >
            <div
              key={game.id}
              className={styles.card}
            >
              {game.cover?.url ? (
                <img
                  src={game.cover.url}
                  alt={game.name}
                  className={styles.coverImage}
                />
              ) : (
                <div className={styles.noCover}>
                  No Cover Art
                </div>
              )}
              <div className={styles.cardBody}>
                <h3 className={styles.cardTitle}>{game.name}</h3>
              </div>
            </div>
                </Link>
          ))}
        </div>
      </div>
   
  );
}

export default SearchPage;

             
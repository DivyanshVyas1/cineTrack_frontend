import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import client from "../../services/client";
import { buildTitleLink } from "../../utils/titleLink";
import { useMusicPlayer } from "../../app/providers/MusicPlayerProvider";
import "./MagicSearch.css";

const TYPES = [
  { id: "movie", label: "Movies", emoji: "🎬", placeholder: "e.g. guy stuck on mars growing potatoes" },
  { id: "series", label: "Web Shows", emoji: "📺", placeholder: "e.g. chemistry teacher builds an empire in an RV" },
  { id: "music", label: "Songs", emoji: "🎵", placeholder: "e.g. emotional Hindi song about rain and memories" },
  { id: "book", label: "Books", emoji: "📚", placeholder: "e.g. boy discovers he is a wizard at age 11" },
];

function MagicSearch() {
  const [prompt, setPrompt] = useState("");
  const [type, setType] = useState("movie");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [aiGuess, setAiGuess] = useState(null);
  const { playTrack, isTrackPlaying, isTrackBuffering } = useMusicPlayer();

  const currentType = TYPES.find((t) => t.id === type) || TYPES[0];

  const handleSearch = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setResults(null);
    setAiGuess(null);
    try {
      const { data } = await client.post("/search/magic", { prompt, type });
      setAiGuess(data.data.guess);
      setResults(data.data.results);
    } catch (err) {
      alert(err.response?.data?.message || "AI couldn't figure it out. Try adding more details!");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <section className="magic-search-container" aria-label="AI Magic Search">
      <div className="magic-search-glow" aria-hidden="true" />

      <div className="magic-search-header">
        <span className="magic-search-badge">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z" />
          </svg>
          AI Magic Search
        </span>
        <h3>Can&apos;t remember the name?</h3>
        <p>Describe the plot, a scene, or some lyrics and AI will find it for you.</p>
      </div>

      {/* Category pill selector */}
      <div className="magic-search-pills" role="tablist">
        {TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={type === t.id}
            className={`magic-pill${type === t.id ? " magic-pill--active" : ""}`}
            onClick={() => setType(t.id)}
          >
            <span>{t.emoji}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Inline prompt input + Find button */}
      <div className="magic-search-bar">
        <input
          type="text"
          placeholder={currentType.placeholder}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          className="magic-search-input"
          aria-label="Describe the title you are looking for"
        />

        <button
          type="button"
          onClick={handleSearch}
          disabled={loading || !prompt.trim()}
          className="magic-search-btn"
        >
          {loading ? (
            <>
              <motion.svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.85, ease: "linear" }}
              >
                <path d="M12 3a9 9 0 1 0 9 9" />
              </motion.svg>
              Finding…
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z" />
              </svg>
              Find
            </>
          )}
        </button>
      </div>

      {loading && (
        <div className="magic-search-loading">
          <span>AI is guessing the {currentType.label.toLowerCase().replace(/s$/, "")}...</span>
        </div>
      )}

      {results && (
        <div className="magic-search-results">
          {aiGuess?.title && (
            <div className="magic-search-guess">
              <span>AI guess:</span>
              <strong>
                {aiGuess.title} {aiGuess.year ? `(${aiGuess.year})` : ""}
              </strong>
            </div>
          )}

          {results.length > 0 ? (
            <div className="magic-search-results-grid">
              {results.map((item) => {
                const isSong = item.type === "music" || type === "music";
                const videoId = isSong ? item.videoId || item.externalId || item.previewUrl || "" : "";
                const href = buildTitleLink(item);
                const isPlaying = isSong && isTrackPlaying(videoId);
                const isBuffering = isSong && isTrackBuffering(videoId);

                return (
                  <div
                    key={item.externalId || item.title}
                    className={`magic-search-card${isSong ? " magic-search-card--music" : ""}`}
                  >
                    <div className="magic-search-card-media">
                      <Link to={href} style={{ display: "block", textDecoration: "none", color: "inherit" }}>
                        <img
                          src={item.poster || "/placeholder.jpg"}
                          alt={item.title}
                        />
                      </Link>
                      {isSong && videoId && (
                        <button
                          type="button"
                          className={`magic-search-card-play${isPlaying ? " magic-search-card-play--active" : ""}`}
                          aria-label={isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            playTrack({
                              videoId,
                              title: item.title,
                              artist: item.artistName || item.artist || "",
                              poster: item.poster || "",
                              href,
                              durationSeconds: Number(item.duration) || 0,
                            });
                          }}
                        >
                          {isPlaying && isBuffering ? (
                            <motion.svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              animate={{ rotate: 360 }}
                              transition={{ repeat: Infinity, duration: 0.85, ease: "linear" }}
                            >
                              <path d="M12 3a9 9 0 1 0 9 9" />
                            </motion.svg>
                          ) : isPlaying ? (
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                              <rect x="6" y="4" width="4" height="16" rx="1" />
                              <rect x="14" y="4" width="4" height="16" rx="1" />
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: "2px" }}>
                              <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                          )}
                        </button>
                      )}
                    </div>
                    <Link to={href} style={{ textDecoration: "none", color: "inherit" }}>
                      <h4>{item.title}</h4>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="sidebar-muted" style={{ margin: 0 }}>
              No exact matches found for this guess.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default MagicSearch;

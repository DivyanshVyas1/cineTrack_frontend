import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { fetchSearchSuggestions, searchUsers } from "../../services/searchService";
import { buildTitleLink } from "../../utils/titleLink";
import { useMusicPlayer } from "../../app/providers/MusicPlayerProvider";
import Avatar from "../ui/Avatar";
import "./UnifiedSearch.css";

const EMPTY_RESULTS = {
  users: [],
  movie: [],
  series: [],
  music: [],
  book: [],
};

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "users", label: "Users", emoji: "👤" },
  { id: "movie", label: "Movies", emoji: "🎬" },
  { id: "series", label: "Shows", emoji: "📺" },
  { id: "music", label: "Music", emoji: "🎵" },
  { id: "book", label: "Books", emoji: "📚" },
];

const FALLBACK_EMOJI = {
  movie: "🎬",
  series: "📺",
  music: "🎵",
  book: "📚",
};

function MediaThumb({ src, alt, type }) {
  const [failed, setFailed] = useState(false);
  const isMusic = type === "music";

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`unified-media-thumb${isMusic ? " unified-media-thumb--music" : ""}`}
      />
    );
  }

  return (
    <div
      className={`unified-media-thumb${isMusic ? " unified-media-thumb--music" : ""}`}
      aria-hidden="true"
    >
      {FALLBACK_EMOJI[type] || "🎬"}
    </div>
  );
}

function getSubtitle(item, type) {
  if (type === "music") return item.artistName || item.artist || item.album || "Song";
  if (type === "book") {
    const author = Array.isArray(item.authors) ? item.authors.join(", ") : item.author || item.overview;
    return [author, item.year].filter(Boolean).join(" · ") || "Book";
  }
  const year = item.releaseDate ? String(item.releaseDate).slice(0, 4) : item.year || "";
  return [type === "series" ? "Show" : "Movie", year].filter(Boolean).join(" · ");
}

function UnifiedSearch() {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [results, setResults] = useState(EMPTY_RESULTS);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const reqIdRef = useRef(0);
  const { playTrack, isTrackPlaying, isTrackBuffering } = useMusicPlayer();

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      reqIdRef.current += 1;
      setResults(EMPTY_RESULTS);
      setLoading(false);
      setHasSearched(false);
      return undefined;
    }

    const currentReq = ++reqIdRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [movieRes, seriesRes, musicRes, bookRes, usersRes] = await Promise.allSettled([
          fetchSearchSuggestions(q, "movie"),
          fetchSearchSuggestions(q, "series"),
          fetchSearchSuggestions(q, "music"),
          fetchSearchSuggestions(q, "book"),
          searchUsers(q),
        ]);

        if (reqIdRef.current !== currentReq) return;

        setResults({
          movie: movieRes.status === "fulfilled" ? movieRes.value.slice(0, 6) : [],
          series: seriesRes.status === "fulfilled" ? seriesRes.value.slice(0, 6) : [],
          music: musicRes.status === "fulfilled" ? musicRes.value.slice(0, 6) : [],
          book: bookRes.status === "fulfilled" ? bookRes.value.slice(0, 6) : [],
          users: usersRes.status === "fulfilled" ? usersRes.value.slice(0, 6) : [],
        });
        setHasSearched(true);
      } finally {
        if (reqIdRef.current === currentReq) {
          setLoading(false);
        }
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query]);

  const counts = {
    movie: results.movie.length,
    series: results.series.length,
    music: results.music.length,
    book: results.book.length,
    users: results.users.length,
  };
  const totalCount = counts.movie + counts.series + counts.music + counts.book + counts.users;
  const trimmed = query.trim();
  const showResultsArea = trimmed.length >= 2;

  const shouldShow = (catId) =>
    (activeFilter === "all" || activeFilter === catId) && counts[catId] > 0;

  const visibleCount =
    activeFilter === "all" ? totalCount : counts[activeFilter] || 0;

  const renderMediaSection = (type, label, emoji) => {
    if (!shouldShow(type)) return null;
    const list = results[type];

    return (
      <div key={type}>
        <h5 className="unified-group-title">
          <span>{emoji}</span>
          <span>{label}</span>
        </h5>
        <div className="unified-media-grid">
          {list.map((item, idx) => {
            const externalId = item.externalId || item.videoId || "";
            const href = buildTitleLink({ type, title: item.title, externalId });
            const key = `${type}-${externalId || item.title}-${idx}`;
            const isMusic = type === "music";
            const videoId = isMusic ? item.videoId || item.externalId || item.previewUrl || "" : "";
            const isPlaying = isMusic && isTrackPlaying(videoId);
            const isBuffering = isMusic && isTrackBuffering(videoId);

            return (
              <div key={key} className="unified-media-card">
                <Link to={href} className="unified-media-link">
                  <MediaThumb src={item.poster} alt={item.title} type={type} />
                  <div className="unified-media-info">
                    <div className="unified-media-title">{item.title}</div>
                    <div className="unified-media-sub">{getSubtitle(item, type)}</div>
                  </div>
                </Link>

                {isMusic && videoId && (
                  <button
                    type="button"
                    className={`unified-play-btn${isPlaying ? " unified-play-btn--active" : ""}`}
                    aria-label={isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
                    title={isPlaying ? "Pause" : "Play"}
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
                        width="13"
                        height="13"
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
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <rect x="6" y="4" width="4" height="16" rx="1" />
                        <rect x="14" y="4" width="4" height="16" rx="1" />
                      </svg>
                    ) : (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: "2px" }}>
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section className="unified-search" aria-label="Universal search">
      <div className="unified-search-bar">
        <span className="unified-search-icon" aria-hidden="true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </span>

        <input
          type="search"
          className="unified-search-input"
          placeholder="Search users, movies, shows, music, or books..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search users, movies, shows, music, or books"
        />

        {loading && (
          <motion.svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ff2a85"
            strokeWidth="2.5"
            strokeLinecap="round"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 0.85, ease: "linear" }}
            style={{ flexShrink: 0 }}
          >
            <path d="M12 3a9 9 0 1 0 9 9" />
          </motion.svg>
        )}

        {query && (
          <button
            type="button"
            className="unified-search-clear"
            onClick={() => {
              setQuery("");
              setActiveFilter("all");
            }}
            aria-label="Clear search"
            title="Clear"
          >
            ×
          </button>
        )}
      </div>

      {!showResultsArea ? (
        <p className="unified-hint">
          Searches users, movies, web shows, songs &amp; books all at once.
        </p>
      ) : (
        <>
          {/* Filter chips with live counts */}
          <div className="unified-search-chips" role="tablist">
            {CATEGORIES.map((cat) => {
              const count = cat.id === "all" ? totalCount : counts[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === cat.id}
                  className={`unified-chip${activeFilter === cat.id ? " unified-chip--active" : ""}`}
                  onClick={() => setActiveFilter(cat.id)}
                >
                  {cat.emoji && <span>{cat.emoji}</span>}
                  <span>{cat.label}</span>
                  {hasSearched && <span className="unified-chip-count">{count}</span>}
                </button>
              );
            })}
          </div>

          <div className="unified-results">
            {loading && !hasSearched ? (
              <div className="unified-skeleton-grid">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="unified-skeleton-card shimmer" />
                ))}
              </div>
            ) : hasSearched && !loading && visibleCount === 0 ? (
              <div className="unified-empty">
                No {activeFilter === "all" ? "results" : activeFilter} found for &ldquo;{trimmed}&rdquo;
              </div>
            ) : (
              <>
                {shouldShow("users") && (
                  <div>
                    <h5 className="unified-group-title">
                      <span>👤</span>
                      <span>Users</span>
                    </h5>
                    <div className="unified-users-grid">
                      {results.users.map((u) => (
                        <Link
                          key={u._id}
                          to={`/profile/${u.username}`}
                          className="unified-user-card"
                        >
                          <Avatar name={u.name} src={u.avatar} size={40} />
                          <div className="unified-user-meta">
                            <strong>{u.name}</strong>
                            <span>@{u.username}</span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {renderMediaSection("movie", "Movies", "🎬")}
                {renderMediaSection("series", "Web Shows", "📺")}
                {renderMediaSection("music", "Music", "🎵")}
                {renderMediaSection("book", "Books", "📚")}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default UnifiedSearch;

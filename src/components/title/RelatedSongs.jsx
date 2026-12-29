import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { fetchMusicRelated } from "../../services/musicService";
import { useMusicPlayer } from "../../app/providers/MusicPlayerProvider";
import { formatDuration } from "../../utils/titleLink";

export default function RelatedSongs({ videoId, title, artist }) {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const { playTrack, isTrackPlaying, isTrackBuffering } = useMusicPlayer();

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!videoId && !title && !artist) {
        setSongs([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const items = await fetchMusicRelated(videoId || "_", { title, artist });
        if (active) setSongs(items);
      } catch {
        if (active) setSongs([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [videoId, title, artist]);

  if (!loading && songs.length === 0) return null;

  return (
    <div className="tdp-section">
      <h3 className="tdp-section-title">Related Songs</h3>

      {loading ? (
        <div className="similar-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="similar-card">
              <div
                className="shimmer"
                style={{ paddingBottom: "100%", borderRadius: "10px", background: "rgba(255,255,255,0.06)" }}
              />
              <div
                className="shimmer"
                style={{ height: "12px", width: "80%", borderRadius: "4px", marginTop: "0.5rem", background: "rgba(255,255,255,0.06)" }}
              />
              <div
                className="shimmer"
                style={{ height: "10px", width: "55%", borderRadius: "4px", marginTop: "6px", background: "rgba(255,255,255,0.04)" }}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="similar-grid">
          {songs.map((song) => {
            const isPlaying = isTrackPlaying(song.videoId);
            const isBuffering = isTrackBuffering(song.videoId);
            const durationLabel = song.durationLabel || formatDuration(song.durationSeconds);

            return (
              <div key={song.videoId} className="similar-card">
                {/* Square Album Cover + centered play button */}
                <div style={{ position: "relative" }}>
                  <Link
                    to={song.href}
                    style={{ textDecoration: "none", color: "inherit", display: "block" }}
                  >
                    <div
                      style={{
                        position: "relative",
                        paddingBottom: "100%",
                        borderRadius: "10px",
                        overflow: "hidden",
                        background: "#111",
                        boxShadow: isPlaying
                          ? "0 8px 24px rgba(255,42,133,0.35), 0 0 0 2px #ff2a85"
                          : "0 4px 14px rgba(0,0,0,0.4)",
                        transition: "box-shadow 0.2s ease",
                      }}
                    >
                      {song.poster ? (
                        <img
                          src={song.poster}
                          alt={song.title}
                          loading="lazy"
                          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "2rem",
                          }}
                          aria-hidden="true"
                        >
                          🎵
                        </div>
                      )}

                      {/* Gradient overlay */}
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: "linear-gradient(to top, rgba(0,0,0,0.65) 0%, transparent 55%)",
                          pointerEvents: "none",
                        }}
                      />

                      {/* Duration badge */}
                      {durationLabel && (
                        <div
                          style={{
                            position: "absolute",
                            bottom: "6px",
                            right: "6px",
                            background: "rgba(0,0,0,0.72)",
                            borderRadius: "5px",
                            padding: "2px 6px",
                            fontSize: "0.62rem",
                            fontWeight: 700,
                            color: "rgba(255,255,255,0.88)",
                            backdropFilter: "blur(4px)",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {durationLabel}
                        </div>
                      )}
                    </div>
                  </Link>

                  {/* Play / Pause button */}
                  <button
                    type="button"
                    aria-label={isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
                    title={isPlaying ? "Pause" : "Play"}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      playTrack(song);
                    }}
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      transform: "translate(-50%, -50%)",
                      width: "38px",
                      height: "38px",
                      borderRadius: "50%",
                      border: isPlaying
                        ? "1px solid rgba(255,255,255,0.45)"
                        : "1px solid rgba(255,255,255,0.28)",
                      background: isPlaying ? "#ff2a85" : "rgba(0,0,0,0.68)",
                      backdropFilter: "blur(6px)",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      padding: 0,
                      zIndex: 2,
                      boxShadow: isPlaying
                        ? "0 6px 18px rgba(255,42,133,0.55)"
                        : "0 4px 14px rgba(0,0,0,0.5)",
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
                </div>

                {/* Song title & artist (always visible) */}
                <Link
                  to={song.href}
                  style={{ textDecoration: "none", color: "inherit", display: "block" }}
                >
                  <div
                    style={{
                      marginTop: "0.5rem",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      color: "#fff",
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      lineHeight: 1.3,
                    }}
                  >
                    {song.title}
                  </div>
                  <div
                    style={{
                      fontSize: "0.66rem",
                      color: "rgba(255,255,255,0.45)",
                      marginTop: "2px",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {song.artist || "Music"}
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { AnimatePresence, motion } from "framer-motion";
import { useMusicPlayer } from "../../app/providers/MusicPlayerProvider";
import { formatDuration } from "../../utils/titleLink";
import ExpandedMusicPlayer from "./ExpandedMusicPlayer";
import "./musicPlayer.css";

function GlobalMusicPlayer() {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    hasNext,
    hasPrev,
    expanded,
    toggleExpanded,
    playNext,
    playPrevious,
    togglePlay,
    seekTo,
    closePlayer,
  } = useMusicPlayer();

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleSeek = (e) => {
    if (!duration) return;
    const nextPercent = parseFloat(e.target.value);
    seekTo((nextPercent / 100) * duration);
  };

  const stop = (e) => {
    e.stopPropagation();
  };

  return (
    <>
      <ExpandedMusicPlayer />

      <AnimatePresence>
        {currentTrack && (
          <motion.aside
            initial={{ y: 90, opacity: 0, x: expanded ? 0 : "-50%" }}
            animate={{ y: 0, opacity: 1, x: expanded ? 0 : "-50%" }}
            exit={{ y: 90, opacity: 0, x: expanded ? 0 : "-50%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            onClick={toggleExpanded}
            aria-label="Global music player"
            className={`gmp-bar ${expanded ? "gmp-bar--expanded" : "gmp-bar--mini"}`}
            title={expanded ? "Click to minimize" : "Click to open Up Next, Lyrics & Related"}
          >
            {/* Top seek/progress bar */}
            <div
              onClick={stop}
              style={{ position: "relative", height: "4px", background: "rgba(255,255,255,0.1)" }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  bottom: 0,
                  width: `${progress}%`,
                  background: "linear-gradient(90deg, #ff2a85, #9370db)",
                  transition: "width 0.2s linear",
                }}
              />
              <input
                type="range"
                min="0"
                max="100"
                step="0.1"
                value={progress}
                onChange={handleSeek}
                onClick={stop}
                aria-label="Seek track"
                style={{
                  position: "absolute",
                  inset: "-6px 0",
                  width: "100%",
                  height: "16px",
                  opacity: 0,
                  cursor: duration > 0 ? "pointer" : "default",
                  margin: 0,
                }}
              />
            </div>

            {/* Main controls row */}
            <div className="gmp-inner">
              <div className="gmp-track-info">
                {currentTrack.poster ? (
                  <img
                    src={currentTrack.poster}
                    alt={currentTrack.title}
                    style={{
                      width: "42px",
                      height: "42px",
                      borderRadius: "8px",
                      objectFit: "cover",
                      flexShrink: 0,
                      boxShadow: "0 4px 12px rgba(0,0,0,0.45)",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "42px",
                      height: "42px",
                      borderRadius: "8px",
                      background: "linear-gradient(135deg, #1a1a2e, #2d1b4e)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.1rem",
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  >
                    🎵
                  </div>
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 700,
                      color: "#fff",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      lineHeight: 1.25,
                    }}
                  >
                    {currentTrack.title}
                  </div>
                  <div
                    style={{
                      fontSize: "0.72rem",
                      color: "rgba(255,255,255,0.55)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      marginTop: "2px",
                    }}
                  >
                    {currentTrack.artist || "Now playing"}
                  </div>
                </div>
              </div>

              <div className="gmp-controls" onClick={stop}>
                {duration > 0 && (
                  <span className="gmp-time">
                    {formatDuration(currentTime) || "0:00"} / {formatDuration(duration)}
                  </span>
                )}

                {/* Previous */}
                <button
                  type="button"
                  className="gmp-skip-btn"
                  onClick={playPrevious}
                  disabled={!hasPrev}
                  aria-label="Previous song"
                  title="Previous"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M6 6h2v12H6V6zm3.5 6l8.5 6V6l-8.5 6z" />
                  </svg>
                </button>

                {/* Play / Pause */}
                <motion.button
                  type="button"
                  onClick={togglePlay}
                  whileTap={{ scale: 0.92 }}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  title={isPlaying ? "Pause" : "Play"}
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    border: "none",
                    background: "linear-gradient(135deg, #ff2a85, #9370db)",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    padding: 0,
                    boxShadow: "0 4px 14px rgba(255,42,133,0.4)",
                  }}
                >
                  {isPlaying && isBuffering ? (
                    <motion.svg
                      width="15"
                      height="15"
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
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: "2px" }}>
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                  )}
                </motion.button>

                {/* Next */}
                <button
                  type="button"
                  className="gmp-skip-btn"
                  onClick={playNext}
                  disabled={!hasNext}
                  aria-label="Next song"
                  title="Next"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M16 6h2v12h-2V6zm-10 12l8.5-6L6 6v12z" />
                  </svg>
                </button>

                {/* Expand / Minimize chevron */}
                <button
                  type="button"
                  className="gmp-skip-btn gmp-skip-btn--expand"
                  onClick={toggleExpanded}
                  aria-label={expanded ? "Minimize player" : "Expand player"}
                  title={expanded ? "Minimize" : "Up Next & Lyrics"}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease",
                    }}
                  >
                    <polyline points="18 15 12 9 6 15" />
                  </svg>
                </button>

                {/* Close */}
                <button
                  type="button"
                  onClick={closePlayer}
                  aria-label="Close player"
                  title="Close player"
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "50%",
                    border: "1px solid rgba(255,255,255,0.1)",
                    background: "rgba(255,255,255,0.06)",
                    color: "rgba(255,255,255,0.7)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    padding: 0,
                    fontSize: "0.95rem",
                    lineHeight: 1,
                    marginLeft: "0.1rem",
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}

export default GlobalMusicPlayer;

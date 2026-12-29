import { motion } from "framer-motion";
import { formatDuration } from "../../utils/titleLink";
import { extractVideoId, useMusicPlayer } from "../../app/providers/MusicPlayerProvider";

function MusicAudioPlayer({
  src,
  durationSeconds = 0,
  className = "",
  title = "",
  artist = "",
  poster = "",
  href = "",
}) {
  const {
    currentTime,
    duration: activeDuration,
    playTrack,
    seekTo,
    isTrackActive,
    isTrackPlaying,
    isTrackBuffering,
  } = useMusicPlayer();

  const videoId = extractVideoId(src);
  if (!videoId) return null;

  const isActive = isTrackActive(videoId);
  const isPlaying = isTrackPlaying(videoId);
  const isBuffering = isTrackBuffering(videoId);
  const displayDuration = isActive && activeDuration > 0 ? activeDuration : durationSeconds || 0;
  const progress =
    isActive && displayDuration > 0 ? Math.min(100, (currentTime / displayDuration) * 100) : 0;

  const handleToggle = () => {
    playTrack({
      videoId,
      title,
      artist,
      poster,
      href,
      durationSeconds,
    });
  };

  const handleSeek = (e) => {
    const newProgress = parseFloat(e.target.value);
    if (!isActive || !displayDuration) return;
    seekTo((newProgress / 100) * displayDuration);
  };

  return (
    <div
      className={`custom-audio-player ${className}`.trim()}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.8rem",
        background: "rgba(255, 255, 255, 0.03)",
        borderRadius: "12px",
        padding: "0.6rem 1rem",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        width: "100%",
      }}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-label={isPlaying ? "Pause" : "Play"}
        style={{
          width: "36px",
          height: "36px",
          borderRadius: "50%",
          background: "linear-gradient(135deg, #ff2a85, #9370db)",
          color: "#fff",
          border: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          flexShrink: 0,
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
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" />
            <rect x="14" y="4" width="4" height="16" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: "2px" }}>
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        )}
      </button>

      <input
        type="range"
        min="0"
        max="100"
        value={progress}
        onChange={handleSeek}
        aria-label="Seek track"
        style={{
          flexGrow: 1,
          height: "4px",
          appearance: "none",
          background: `linear-gradient(to right, #ff2a85 ${progress}%, rgba(255,255,255,0.2) ${progress}%)`,
          borderRadius: "2px",
          outline: "none",
          cursor: isActive && displayDuration > 0 ? "pointer" : "default",
        }}
      />

      {displayDuration > 0 && (
        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", minWidth: "35px", textAlign: "right" }}>
          {formatDuration(displayDuration)}
        </span>
      )}
    </div>
  );
}

export default MusicAudioPlayer;

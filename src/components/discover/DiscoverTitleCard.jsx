import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { buildTitleLink } from "../../utils/titleLink";
import { extractVideoId, useMusicPlayer } from "../../app/providers/MusicPlayerProvider";

/* Star rating display */
function StarRating({ rating }) {
  const val = parseFloat(rating);
  const pct = (val / 10) * 100;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
      <div style={{ position: "relative", fontSize: "0.7rem", letterSpacing: "1px", color: "rgba(255,255,255,0.2)" }}>
        ★★★★★
        <div style={{ position: "absolute", top: 0, left: 0, overflow: "hidden", width: `${pct}%`, color: "#f59e0b", whiteSpace: "nowrap" }}>★★★★★</div>
      </div>
      <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#f59e0b" }}>{val.toFixed(1)}</span>
    </div>
  );
}

function DiscoverTitleCard({ entry, badgeLabel, badgeVariant = "blue", meta }) {
  const { playTrack, isTrackPlaying, isTrackBuffering } = useMusicPlayer();
  const item = entry.title || entry.movie || entry;
  const href = buildTitleLink(item);
  const isSong = item.type === "music";
  const videoId = isSong
    ? extractVideoId(item.youtubeVideoId || item.previewUrl || item.externalId)
    : "";
  const isPlaying = isSong && isTrackPlaying(videoId);
  const isBuffering = isSong && isTrackBuffering(videoId);

  const handlePlay = (e) => {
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
  };

  return (
    <div
      className="dtc-card"
      style={{
        display: "flex",
        flexDirection: "column",
        color: "inherit",
        borderRadius: "14px",
        overflow: "hidden",
        background: "rgba(255,255,255,0.03)",
        border: isPlaying
          ? "1px solid rgba(255,42,133,0.65)"
          : "1px solid rgba(255,255,255,0.07)",
        boxShadow: isPlaying ? "0 10px 28px rgba(255,42,133,0.22)" : "none",
        transition: "transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease",
        cursor: "pointer",
        position: "relative",
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = "translateY(-4px)";
        if (!isPlaying) e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)";
        e.currentTarget.style.boxShadow = isPlaying
          ? "0 12px 32px rgba(255,42,133,0.3)"
          : "0 12px 32px rgba(0,0,0,0.4)";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = "translateY(0)";
        if (!isPlaying) e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)";
        e.currentTarget.style.boxShadow = isPlaying
          ? "0 10px 28px rgba(255,42,133,0.22)"
          : "none";
      }}
    >
      {/* Poster + play button wrapper */}
      <div style={{ position: "relative", width: "100%", flexShrink: 0 }}>
        <Link to={href} style={{ display: "block", textDecoration: "none", color: "inherit" }}>
          <div style={{ position: "relative", width: "100%", paddingBottom: isSong ? "100%" : "140%", background: "#0f1117" }}>
            {item.poster ? (
              <img
                src={item.poster}
                alt={item.title}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <div style={{
                position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                background: "linear-gradient(135deg, #1e1e2e, #2a2a3e)",
                fontSize: "2.5rem",
              }}>
                {isSong ? "🎵" : "🎬"}
              </div>
            )}

            {/* Gradient overlay */}
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 55%)", pointerEvents: "none" }} />

            {/* Rating badge top-left */}
            {badgeLabel && (
              <div style={{
                position: "absolute", top: "8px", left: "8px",
                background: badgeVariant === "blue" ? "rgba(59,130,246,0.85)" : badgeVariant === "pink" ? "rgba(236,72,153,0.85)" : badgeVariant === "amber" ? "rgba(245,158,11,0.85)" : "rgba(34,197,94,0.85)",
                backdropFilter: "blur(4px)",
                color: "#fff", fontSize: "0.68rem", fontWeight: 800,
                padding: "3px 8px", borderRadius: "100px",
              }}>
                {badgeLabel}
              </div>
            )}
          </div>
        </Link>

        {/* Centered play/pause button for music banners */}
        {isSong && videoId && (
          <button
            type="button"
            onClick={handlePlay}
            aria-label={isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
            title={isPlaying ? "Pause" : "Play"}
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              border: isPlaying
                ? "1px solid rgba(255,255,255,0.45)"
                : "1px solid rgba(255,255,255,0.28)",
              background: isPlaying ? "#ff2a85" : "rgba(0,0,0,0.68)",
              backdropFilter: "blur(8px)",
              color: "#fff",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
              boxShadow: isPlaying
                ? "0 6px 20px rgba(255,42,133,0.55)"
                : "0 6px 18px rgba(0,0,0,0.5)",
              transition: "transform 0.15s ease, background 0.15s ease, box-shadow 0.15s ease",
              zIndex: 2,
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = "translate(-50%, -50%) scale(1.1)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "translate(-50%, -50%) scale(1)"; }}
          >
            {isPlaying && isBuffering ? (
              <motion.svg
                width="16"
                height="16"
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
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: "2px" }}>
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            )}
          </button>
        )}
      </div>

      {/* Body */}
      <Link
        to={href}
        style={{
          padding: "0.65rem 0.75rem 0.75rem",
          display: "flex",
          flexDirection: "column",
          gap: "3px",
          flex: 1,
          textDecoration: "none",
          color: "inherit",
        }}
      >
        <h4 style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, lineHeight: 1.3, color: "#fff", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
          {item.title}
        </h4>
        {item.artistName && (
          <p style={{ margin: 0, fontSize: "0.75rem", color: "rgba(255,255,255,0.5)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {item.artistName}
          </p>
        )}
        {meta && (
          <p style={{ margin: "2px 0 0", fontSize: "0.72rem", color: "rgba(255,255,255,0.4)" }}>
            {meta}
          </p>
        )}
        {badgeLabel && badgeLabel.includes("/") && (
          <StarRating rating={parseFloat(badgeLabel)} />
        )}
      </Link>
    </div>
  );
}

export default DiscoverTitleCard;

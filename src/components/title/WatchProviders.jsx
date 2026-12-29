import { useMemo, useState } from "react";

// Fallback OTT provider name → search link generator (used when Watchmode webUrl is unavailable)
const getProviderLink = (name, title) => {
  const q = encodeURIComponent(title || "");
  const n = (name || "").toLowerCase();
  if (n.includes("netflix")) return `https://www.netflix.com/search?q=${q}`;
  if (n.includes("prime") || n.includes("amazon")) return `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`;
  if (n.includes("hotstar") || n.includes("disney")) return `https://www.hotstar.com/in/search?q=${q}`;
  if (n.includes("apple")) return `https://tv.apple.com/search?term=${q}`;
  if (n.includes("jio")) return `https://www.jiocinema.com/search/${q}`;
  if (n.includes("mubi")) return `https://mubi.com/en/in/films`;
  if (n.includes("zee")) return `https://www.zee5.com/search?q=${q}`;
  if (n.includes("sony")) return `https://www.sonyliv.com/search?search_query=${q}`;
  if (n.includes("sun")) return `https://www.sunnxt.com/search?q=${q}`;
  return null;
};

const TYPE_LABEL = {
  free: "Free",
  stream: "Stream",
  rent: "Rent",
  buy: "Buy",
};

const TYPE_COLOR = {
  free: "#4ade80",
  stream: "#22c55e",
  rent: "#f59e0b",
  buy: "#60a5fa",
};

const REGION_LABEL = {
  IN: "🇮🇳 IN",
  US: "🇺🇸 US",
};

const formatPrice = (price, region) => {
  if (price == null || Number.isNaN(Number(price))) return "";
  const val = Number(price);
  if (val <= 0) return "";
  return region === "IN" ? `₹${val}` : `$${val.toFixed(2)}`;
};

export default function WatchProviders({ providers = [], title = "" }) {
  const hasRegions = useMemo(() => {
    const regions = new Set(providers.map((p) => p.region).filter(Boolean));
    return Array.from(regions);
  }, [providers]);

  const defaultRegion = hasRegions.includes("IN")
    ? "IN"
    : hasRegions[0] || null;

  const [selectedRegion, setSelectedRegion] = useState(defaultRegion);
  const [selectedType, setSelectedType] = useState("all");

  const activeRegion =
    selectedRegion && hasRegions.includes(selectedRegion)
      ? selectedRegion
      : defaultRegion;

  const regionFiltered = useMemo(() => {
    if (!hasRegions.length || !activeRegion) return providers;
    return providers.filter((p) => !p.region || p.region === activeRegion);
  }, [providers, hasRegions.length, activeRegion]);

  const availableTypes = useMemo(() => {
    const order = ["free", "stream", "rent", "buy"];
    const present = new Set(regionFiltered.map((p) => p.type).filter(Boolean));
    return order.filter((t) => present.has(t));
  }, [regionFiltered]);

  const activeType =
    selectedType === "all" || availableTypes.includes(selectedType)
      ? selectedType
      : "all";

  const visibleProviders = useMemo(() => {
    if (activeType === "all") return regionFiltered;
    return regionFiltered.filter((p) => p.type === activeType);
  }, [regionFiltered, activeType]);

  if (!providers.length) return null;

  const isDirectWatchmode = providers.some((p) => p.source === "watchmode" && p.webUrl);

  return (
    <div className="tdp-section">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem",
          flexWrap: "wrap",
          marginBottom: "0.85rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
          <h3 className="tdp-section-title" style={{ margin: 0 }}>
            Where to Watch
          </h3>
          {isDirectWatchmode && (
            <span
              style={{
                fontSize: "0.62rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                padding: "2px 7px",
                borderRadius: "999px",
                background: "rgba(34,197,94,0.12)",
                border: "1px solid rgba(34,197,94,0.3)",
                color: "#4ade80",
              }}
            >
              Direct Links
            </span>
          )}
        </div>

        {/* Region toggle (IN / US) when both are available */}
        {hasRegions.length > 1 && (
          <div style={{ display: "flex", gap: "0.35rem" }}>
            {hasRegions.map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setSelectedRegion(reg)}
                style={{
                  padding: "0.24rem 0.65rem",
                  borderRadius: "999px",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: "1px solid",
                  background: activeRegion === reg ? "rgba(255,42,133,0.22)" : "rgba(255,255,255,0.04)",
                  borderColor: activeRegion === reg ? "rgba(255,42,133,0.55)" : "rgba(255,255,255,0.12)",
                  color: activeRegion === reg ? "#fff" : "rgba(255,255,255,0.58)",
                }}
              >
                {REGION_LABEL[reg] || reg}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Type filter pills (All / Free / Stream / Rent / Buy) */}
      {availableTypes.length > 1 && (
        <div
          style={{
            display: "flex",
            gap: "0.4rem",
            flexWrap: "wrap",
            marginBottom: "0.85rem",
          }}
        >
          <button
            type="button"
            onClick={() => setSelectedType("all")}
            style={{
              padding: "0.22rem 0.65rem",
              borderRadius: "999px",
              fontSize: "0.7rem",
              fontWeight: 700,
              cursor: "pointer",
              border: "1px solid",
              background: activeType === "all" ? "rgba(255,255,255,0.14)" : "transparent",
              borderColor: activeType === "all" ? "rgba(255,255,255,0.32)" : "rgba(255,255,255,0.12)",
              color: activeType === "all" ? "#fff" : "rgba(255,255,255,0.55)",
            }}
          >
            All ({regionFiltered.length})
          </button>
          {availableTypes.map((t) => {
            const count = regionFiltered.filter((p) => p.type === t).length;
            const color = TYPE_COLOR[t] || "#fff";
            const isActive = activeType === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                style={{
                  padding: "0.22rem 0.65rem",
                  borderRadius: "999px",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: "1px solid",
                  background: isActive ? `${color}22` : "transparent",
                  borderColor: isActive ? `${color}70` : "rgba(255,255,255,0.12)",
                  color: isActive ? color : "rgba(255,255,255,0.55)",
                }}
              >
                {TYPE_LABEL[t]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Provider cards */}
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        {visibleProviders.map((p) => {
          const link = p.webUrl || getProviderLink(p.name, title);
          const tag = TYPE_LABEL[p.type] || "";
          const tagColor = TYPE_COLOR[p.type] || "#fff";
          const priceLabel = formatPrice(p.price, p.region);

          const content = (
            <div
              className="ott-chip"
              style={{
                cursor: link ? "pointer" : "default",
                transition: "transform 0.15s ease, border-color 0.15s ease, background 0.15s ease",
              }}
            >
              {p.logo ? (
                <img
                  src={p.logo}
                  alt={p.name}
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "8px",
                    objectFit: "contain",
                    background: "#fff",
                    padding: "2px",
                    flexShrink: 0,
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "8px",
                    background: "rgba(255,255,255,0.1)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.2rem",
                    flexShrink: 0,
                  }}
                >
                  🎬
                </div>
              )}

              <div>
                <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>
                  {p.name}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    marginTop: "2px",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.65rem",
                      fontWeight: 700,
                      color: tagColor,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    {tag}
                    {priceLabel ? ` · ${priceLabel}` : ""}
                  </span>
                  {p.format && (
                    <span
                      style={{
                        fontSize: "0.58rem",
                        fontWeight: 800,
                        padding: "1px 4px",
                        borderRadius: "4px",
                        background: "rgba(255,255,255,0.1)",
                        color: "rgba(255,255,255,0.75)",
                      }}
                    >
                      {p.format}
                    </span>
                  )}
                </div>
              </div>

              {link && (
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="2.5"
                  style={{ flexShrink: 0 }}
                >
                  <path d="M7 17L17 7M17 7H7M17 7v10" />
                </svg>
              )}
            </div>
          );

          return link ? (
            <a
              key={p.id}
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: "none" }}
              title={`Watch on ${p.name}`}
            >
              {content}
            </a>
          ) : (
            <div key={p.id}>{content}</div>
          );
        })}
      </div>
    </div>
  );
}

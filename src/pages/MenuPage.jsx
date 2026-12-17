import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, RefreshCw, Search, Store, X } from "lucide-react";
import { useCatalog } from "../context/CatalogContext";
import { MenuCard } from "../components/MenuCard";
import { usePageTitle } from "../utils/usePageTitle";
import "./MenuPage.css";

export function MenuPage() {
  const {
    loading,
    error,
    settings,
    kitchens,
    categories,
    menuItems,
    refreshCatalog,
    reloadCatalogSilent,
  } = useCatalog();

  useEffect(() => {
    reloadCatalogSilent();
  }, [reloadCatalogSilent]);

  const operatingHours = settings?.operatingHours || "10 PM – 6 AM";
  const businessName = settings?.businessName || "Midnight Monk";

  usePageTitle(
    `Menu — ${businessName} | Late-Night Food Delivery (${operatingHours})`,
    "Explore Midnight Monk's late-night meals, rice bowls, snacks, fast food, and beverages. Add items to your bag and order directly on WhatsApp."
  );

  const [selectedKitchenId, setSelectedKitchenId] = useState("All");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [query, setQuery] = useState("");

  // Reset selected filters automatically if a kitchen closes or category is disabled
  useEffect(() => {
    if (
      selectedKitchenId !== "All" &&
      !kitchens.some((k) => k.id === selectedKitchenId)
    ) {
      setSelectedKitchenId("All");
    }
  }, [kitchens, selectedKitchenId]);

  useEffect(() => {
    if (
      selectedCategory !== "All" &&
      !categories.some((c) => c.name === selectedCategory)
    ) {
      setSelectedCategory("All");
    }
  }, [categories, selectedCategory]);

  const categoryTabs = useMemo(
    () => ["All", ...categories.map((c) => c.name)],
    [categories]
  );

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return menuItems.filter((item) => {
      const matchesKitchen =
        selectedKitchenId === "All" || item.kitchenId === selectedKitchenId;
      const matchesCategory =
        selectedCategory === "All" || item.categoryName === selectedCategory;
      const matchesQuery =
        !normalizedQuery ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery) ||
        (item.categoryName || "").toLowerCase().includes(normalizedQuery) ||
        (item.kitchenName || "").toLowerCase().includes(normalizedQuery);
      return matchesKitchen && matchesCategory && matchesQuery;
    });
  }, [menuItems, selectedKitchenId, selectedCategory, query]);

  const selectedKitchen = useMemo(
    () => kitchens.find((k) => k.id === selectedKitchenId) || null,
    [kitchens, selectedKitchenId]
  );

  return (
    <div className="menu-page">
      <section className="menu-hero-header">
        <div className="container">
          <span className="eyebrow">
            Nightly Kitchen Menu &middot; {operatingHours}
          </span>
          <h1 className="display-title menu-page-title">Late-Night Menu</h1>
          <p className="menu-page-subtitle">
            Freshly cooked comfort meals, bowls, street snacks, and hot
            beverages from active neighbourhood kitchens. Live prices and
            availability sync directly with our kitchen console.
          </p>

          {kitchens.length > 0 && (
            <div className="kitchen-filter-bar" aria-label="Filter by kitchen">
              <span className="kitchen-filter-label mono">
                <Store size={14} aria-hidden="true" />
                Kitchen:
              </span>
              <button
                type="button"
                className={`kitchen-pill ${
                  selectedKitchenId === "All" ? "is-active" : ""
                }`}
                onClick={() => setSelectedKitchenId("All")}
              >
                All Open Kitchens ({kitchens.length})
              </button>
              {kitchens.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  className={`kitchen-pill ${
                    selectedKitchenId === k.id ? "is-active" : ""
                  }`}
                  onClick={() => setSelectedKitchenId(k.id)}
                >
                  {k.name}
                </button>
              ))}
            </div>
          )}

          {selectedKitchen && selectedKitchen.description && (
            <p
              style={{
                marginTop: 12,
                fontSize: "0.875rem",
                color: "var(--text-secondary)",
              }}
            >
              <strong>{selectedKitchen.name}:</strong>{" "}
              {selectedKitchen.description}
              {selectedKitchen.serviceArea ? ` · ${selectedKitchen.serviceArea}` : ""}
            </p>
          )}
        </div>
      </section>

      <section className="menu-controls-bar">
        <div className="container menu-controls-inner">
          <div
            className="category-tabs"
            role="tablist"
            aria-label="Filter menu by category"
          >
            {categoryTabs.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                className={`category-tab ${
                  selectedCategory === category ? "is-active" : ""
                }`}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="menu-search-wrap">
            <Search size={16} className="menu-search-icon" aria-hidden="true" />
            <label htmlFor="menu-search-input" className="sr-only">
              Search menu items
            </label>
            <input
              id="menu-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes..."
              className="menu-search-input"
            />
            {query && (
              <button
                type="button"
                className="menu-search-clear"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          {error ? (
            <div className="menu-empty-state">
              <AlertTriangle
                size={28}
                style={{ color: "var(--danger)", marginInline: "auto", marginBottom: 12 }}
              />
              <p className="menu-empty-title">Unable to Load Live Menu</p>
              <p className="menu-empty-sub">{error}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={refreshCatalog}
              >
                <RefreshCw size={15} />
                Retry Connection
              </button>
            </div>
          ) : loading ? (
            <div className="menu-empty-state">
              <p className="menu-empty-title">Loading live kitchen menu...</p>
              <p className="menu-empty-sub">
                Fetching current dishes, availability, and INR pricing.
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="menu-empty-state">
              <p className="menu-empty-title">
                {menuItems.length === 0
                  ? "No kitchens are open right now."
                  : "No dishes match your filter."}
              </p>
              <p className="menu-empty-sub">
                {menuItems.length === 0
                  ? `Kitchens operate during ${operatingHours} or may be temporarily paused.`
                  : "Try switching back to All categories or clearing your search term."}
              </p>
              {menuItems.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSelectedKitchenId("All");
                    setSelectedCategory("All");
                    setQuery("");
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="menu-results-meta">
                <span className="mono">
                  Showing {filteredItems.length}{" "}
                  {filteredItems.length === 1 ? "item" : "items"}
                  {selectedCategory !== "All" ? ` in ${selectedCategory}` : ""}
                </span>
              </div>
              <div className="menu-grid">
                {filteredItems.map((item) => (
                  <MenuCard key={item.id} item={item} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

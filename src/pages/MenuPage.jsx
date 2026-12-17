import { useMemo, useState } from "react";
import { Info, Search, X } from "lucide-react";
import { BUSINESS } from "../config/business";
import { MENU_CATEGORIES, MENU_IS_SAMPLE, MENU_ITEMS } from "../data/menu";
import { MenuCard } from "../components/MenuCard";
import { usePageTitle } from "../utils/usePageTitle";
import "./MenuPage.css";

export function MenuPage() {
  usePageTitle(
    "Menu — Midnight Monk | Late-Night Food Delivery (10 PM – 6 AM)",
    "Explore Midnight Monk's late-night meals, rice bowls, snacks, fast food, and beverages. Add items to your bag and order directly on WhatsApp."
  );

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return MENU_ITEMS.filter((item) => {
      const matchesCategory =
        selectedCategory === "All" || item.category === selectedCategory;
      const matchesQuery =
        !normalizedQuery ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [selectedCategory, query]);

  return (
    <div className="menu-page">
      <section className="menu-hero-header">
        <div className="container">
          <span className="eyebrow">
            Nightly Kitchen Menu &middot; {BUSINESS.operatingHoursDisplay}
          </span>
          <h1 className="display-title menu-page-title">
            Late-Night Menu
          </h1>
          <p className="menu-page-subtitle">
            Freshly cooked comfort meals, bowls, street snacks, and hot
            beverages. Add items to your bag and send your order directly on
            WhatsApp.
          </p>

          {MENU_IS_SAMPLE && (
            <div className="notice-banner menu-sample-notice">
              <Info size={18} className="notice-icon" aria-hidden="true" />
              <p>
                <strong>Sample Menu Notice:</strong> Items, photos, and INR
                prices shown below are editable placeholders for demonstration
                (configured in <code className="mono">src/data/menu.js</code>).
                Confirm actual kitchen availability on WhatsApp.
              </p>
            </div>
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
            {MENU_CATEGORIES.map((category) => (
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
          {filteredItems.length === 0 ? (
            <div className="menu-empty-state">
              <p className="menu-empty-title">No dishes match your filter.</p>
              <p className="menu-empty-sub">
                Try switching back to All categories or clearing your search
                term.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSelectedCategory("All");
                  setQuery("");
                }}
              >
                Reset Filters
              </button>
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

/**
 * Steam Store — Client-Side Interactivity
 * =========================================
 * Vanilla JS (no jQuery / no framework) for the ABP-based Steam Store UI.
 *
 * API conventions (Custom Controllers — NOT ABP auto-generated):
 *   GET    /api/app/game                              → GameDto[]
 *   GET    /api/app/game/{id}                         → GameDto
 *   POST   /api/app/shopping-cart/add-to-cart?gameId=xxx
 *   GET    /api/app/shopping-cart/cart-items           → ShoppingCartItemDto[]
 *   DELETE /api/app/shopping-cart/remove-from-cart?cartItemId=xxx
 *   POST   /api/app/shopping-cart/checkout
 *   GET    /api/app/user-game/owned-games              → UserGameDto[]
 *   POST   /api/app/user-game/install?gameId=xxx       → sets installed = true
 *   POST   /api/app/user-game/uninstall?gameId=xxx     → sets installed = false
 *   GET    /api/app/wishlist/items                      → WishlistDto[]
 *   POST   /api/app/wishlist/toggle?gameId=xxx          → toggle wishlist
 *   GET    /api/app/wishlist/is-wishlisted?gameId=xxx   → bool
 *   DELETE /api/app/wishlist/remove?gameId=xxx          → remove from wishlist
 *
 * GameType enum: SinglePlayer | Multiplayer | Coop | MMO
 */

"use strict";

/* ========================================================================
   1. CONSTANTS & CONFIG
   ======================================================================== */

const SteamStore = (() => {

  const API_BASE = "/api/app";

  const ENDPOINTS = {
    games:         () => `${API_BASE}/game`,
    gameById:      (id) => `${API_BASE}/game/${id}`,
    addToCart:     (gameId) => `${API_BASE}/shopping-cart/add-to-cart?gameId=${encodeURIComponent(gameId)}`,
    cartItems:     () => `${API_BASE}/shopping-cart/cart-items`,
    removeFromCart:(cartItemId) => `${API_BASE}/shopping-cart/remove-from-cart?cartItemId=${encodeURIComponent(cartItemId)}`,
    checkout:      () => `${API_BASE}/shopping-cart/checkout`,
    ownedGames:    () => `${API_BASE}/user-game/owned-games`,
    wishlistItems: () => `${API_BASE}/wishlist/items`,
    wishlistToggle:(gameId) => `${API_BASE}/wishlist/toggle?gameId=${encodeURIComponent(gameId)}`,
    wishlistCheck: (gameId) => `${API_BASE}/wishlist/is-wishlisted?gameId=${encodeURIComponent(gameId)}`,
    wishlistRemove:(gameId) => `${API_BASE}/wishlist/remove?gameId=${encodeURIComponent(gameId)}`,
    install:       (gameId) => `${API_BASE}/user-game/install?gameId=${encodeURIComponent(gameId)}`,
    uninstall:     (gameId) => `${API_BASE}/user-game/uninstall?gameId=${encodeURIComponent(gameId)}`,
  };

  const GAME_TYPES = [
    { value: "",            label: "All Types" },
    { value: "SinglePlayer", label: "Single Player" },
    { value: "Multiplayer",  label: "Multiplayer" },
    { value: "Coop",         label: "Co-op" },
    { value: "MMO",          label: "MMO" },
  ];

  const CAROUSEL_INTERVAL = 5000; // ms between auto-advances
  const CAROUSEL_TRANSITION = 600; // ms for CSS transition

  /* ========================================================================
     2. UTILITY HELPERS
     ======================================================================== */

  /**
   * Retrieve the ABP anti-forgery token that Razor Pages injects.
   * ABP typically renders  <input name="__RequestVerificationToken">  inside
   * forms, or stores it in  window.abp.antiForgery.token .
   */
  function getAntiForgeryToken() {
    // 1) Try ABP's global anti-forgery object
    if (window.abp && window.abp.antiForgery && window.abp.antiForgery.token) {
      return window.abp.antiForgery.token;
    }
    // 2) Try hidden input rendered by Razor
    const hiddenInput = document.querySelector('input[name="__RequestVerificationToken"]');
    if (hiddenInput) {
      return hiddenInput.value;
    }
    // 3) Meta tag fallback
    const meta = document.querySelector('meta[name="__RequestVerificationToken"]');
    if (meta) {
      return meta.getAttribute("content");
    }
    return null;
  }

  /**
   * Build standard fetch options with anti-forgery header + credentials.
   */
  function fetchOptions(method = "GET", body = null) {
    const token = getAntiForgeryToken();
    const headers = {
      "Accept": "application/json",
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    };
    if (token) {
      headers["RequestVerificationToken"] = token;
      // Also include as common ABP header
      headers["X-XSRF-TOKEN"] = token;
    }

    const opts = {
      method,
      headers,
      credentials: "include", // send cookies (auth session)
    };

    if (body !== null) {
      opts.body = JSON.stringify(body);
    }
    return opts;
  }

  /**
   * Wrapper around fetch that returns parsed JSON or throws with a friendly message.
   */
  async function apiFetch(url, method = "GET", body = null) {
    try {
      const response = await fetch(url, fetchOptions(method, body));

      if (!response.ok) {
        let errorMsg = `Request failed (${response.status})`;
        try {
          const errData = await response.json();
          if (errData.error && errData.error.message) {
            errorMsg = errData.error.message;
          } else if (typeof errData.error === "string") {
            errorMsg = errData.error;
          }
        } catch (_) {
          // response body was not JSON — use default message
        }

        if (response.status === 401) {
          errorMsg = "請先登入";
          // Auto redirect to login for 401 — but NOT if already on the login page
          if (!isAuthenticated() && !isLoginPage()) {
            window.location.href = "/Account/Login?ReturnUrl=" + encodeURIComponent(window.location.pathname + window.location.search);
          }
        }

        if (response.status === 405) {
          errorMsg = "操作不被允許 (405)，請重新整理頁面後再試";
        }

        throw new Error(errorMsg);
      }

      // 204 No Content
      if (response.status === 204) {
        return null;
      }

      return await response.json();
    } catch (err) {
      // Re-throw with context
      if (err instanceof TypeError && err.message.includes("fetch")) {
        throw new Error("Network error — please check your connection.");
      }
      throw err;
    }
  }

  /**
   * Check if current user is authenticated (reads data-authenticated from <html>).
   */
  function isAuthenticated() {
    return document.documentElement.dataset.authenticated === "true";
  }

  /**
   * Check if the current page is the login page.
   * Prevents infinite redirect loops when API calls return 401 on the login page.
   */
  function isLoginPage() {
    const path = window.location.pathname.toLowerCase();
    return path === "/account/login" || path.startsWith("/account/login/");
  }

  /**
   * Require authentication before proceeding; redirect to login if not.
   * Returns true if authenticated, false otherwise.
   */
  function requireAuth() {
    if (!isAuthenticated()) {
      if (!isLoginPage()) {
        window.location.href = "/Account/Login?ReturnUrl=" + encodeURIComponent(window.location.pathname + window.location.search);
      }
      return false;
    }
    return true;
  }

  /**
   * Format a decimal price for display.
   */
  function formatPrice(price) {
    if (price == null) return "—";
    return "$" + Number(price).toFixed(2);
  }

  /**
   * Format a date string for display.
   */
  function formatDate(dateStr) {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  /**
   * Escape HTML special characters to prevent XSS.
   */
  function escapeHtml(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  /**
   * Debounce helper.
   */
  function debounce(fn, delay) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  /* ========================================================================
     3. TOAST NOTIFICATION SYSTEM
     ======================================================================== */

  const Toast = (() => {
    const CONTAINER_ID = "steam-toast-container";
    const TOAST_LIFETIME = 4000; // ms

    function ensureContainer() {
      let container = document.getElementById(CONTAINER_ID);
      if (!container) {
        container = document.createElement("div");
        container.id = CONTAINER_ID;
        container.setAttribute("aria-live", "polite");
        Object.assign(container.style, {
          position: "fixed",
          top: "20px",
          right: "20px",
          zIndex: "99999",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          pointerEvents: "none",
          maxWidth: "400px",
        });
        document.body.appendChild(container);
      }
      return container;
    }

    function show(message, type = "info") {
      const container = ensureContainer();
      const toast = document.createElement("div");
      toast.className = `steam-toast steam-toast-${type}`;
      toast.innerHTML = `
        <div class="steam-toast-icon">${_icon(type)}</div>
        <div class="steam-toast-message">${escapeHtml(message)}</div>
        <button class="steam-toast-close" aria-label="Close">&times;</button>
      `;

      // Inline critical styles (no external CSS dependency)
      Object.assign(toast.style, {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "12px 18px",
        borderRadius: "6px",
        color: "#fff",
        fontFamily: "'Segoe UI', Arial, sans-serif",
        fontSize: "14px",
        pointerEvents: "auto",
        opacity: "0",
        transform: "translateX(40px)",
        transition: "opacity 0.3s ease, transform 0.3s ease",
        boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
        cursor: "default",
        lineHeight: "1.4",
      });

      const bgColors = {
        success: "linear-gradient(135deg, #1a6b3c, #27ae60)",
        error:   "linear-gradient(135deg, #9b1c1c, #e74c3c)",
        warning: "linear-gradient(135deg, #9a6e00, #f39c12)",
        info:    "linear-gradient(135deg, #1a3a6b, #2980b9)",
      };
      toast.style.background = bgColors[type] || bgColors.info;

      // Close button styles
      const closeBtn = toast.querySelector(".steam-toast-close");
      Object.assign(closeBtn.style, {
        background: "none",
        border: "none",
        color: "#fff",
        fontSize: "18px",
        cursor: "pointer",
        marginLeft: "auto",
        padding: "0 2px",
        lineHeight: "1",
        opacity: "0.7",
      });
      closeBtn.addEventListener("mouseenter", () => { closeBtn.style.opacity = "1"; });
      closeBtn.addEventListener("mouseleave", () => { closeBtn.style.opacity = "0.7"; });

      const removeToast = () => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(40px)";
        setTimeout(() => toast.remove(), 300);
      };
      closeBtn.addEventListener("click", removeToast);

      container.appendChild(toast);

      // Animate in
      requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateX(0)";
      });

      // Auto-remove
      const timer = setTimeout(removeToast, TOAST_LIFETIME);
      toast.addEventListener("mouseenter", () => clearTimeout(timer));
      toast.addEventListener("mouseleave", () => setTimeout(removeToast, 2000));
    }

    function _icon(type) {
      const icons = {
        success: "&#10003;",
        error:   "&#10007;",
        warning: "&#9888;",
        info:    "&#8505;",
      };
      return icons[type] || icons.info;
    }

    return {
      success: (msg) => show(msg, "success"),
      error:   (msg) => show(msg, "error"),
      warning: (msg) => show(msg, "warning"),
      info:    (msg) => show(msg, "info"),
    };
  })();

  /* ========================================================================
     4. GAME STORE MODULE
     ======================================================================== */

  const GameStore = (() => {
    let allGames = [];       // full dataset from API
    let filteredGames = [];  // after applying filters / search
    let currentTypeFilter = "";
    let currentSearchQuery = "";

    /**
     * Load games from the API and render them.
     */
    async function loadGames() {
      const container = _getStoreContainer();
      if (!container) return;

      try {
        container.innerHTML = _loadingSkeleton();
        allGames = await apiFetch(ENDPOINTS.games());
        applyFilters();
      } catch (err) {
        container.innerHTML = _errorMessage("無法載入遊戲", err.message);
        Toast.error(err.message);
      }
    }

    /**
     * Apply current search + type filter and re-render.
     */
    function applyFilters() {
      filteredGames = allGames.filter((game) => {
        const matchesType = !currentTypeFilter || game.type === currentTypeFilter;
        const matchesSearch = !currentSearchQuery ||
          game.name.toLowerCase().includes(currentSearchQuery.toLowerCase()) ||
          (game.description && game.description.toLowerCase().includes(currentSearchQuery.toLowerCase())) ||
          (game.tags && game.tags.some((t) => t.toLowerCase().includes(currentSearchQuery.toLowerCase())));
        return matchesType && matchesSearch;
      });

      renderGames();
      _updateResultCount();
    }

    /**
     * Render the filtered game list into the DOM.
     */
    function renderGames() {
      const container = _getStoreContainer();
      if (!container) return;

      if (filteredGames.length === 0) {
        container.innerHTML = _emptyState("找不到遊戲", "請調整篩選條件或搜尋關鍵字。");
        return;
      }

      container.innerHTML = filteredGames.map(_gameCardHtml).join("");

      // Attach "Add to Cart" button listeners
      container.querySelectorAll("[data-add-to-cart]").forEach((btn) => {
        btn.addEventListener("click", handleAddToCart);
      });

      // Attach "Wishlist" button listeners
      container.querySelectorAll("[data-add-to-wishlist]").forEach((btn) => {
        btn.addEventListener("click", handleAddToWishlist);
      });

      // Attach game detail click listeners
      container.querySelectorAll("[data-game-detail]").forEach((card) => {
        card.addEventListener("click", (e) => {
          // Don't navigate if clicking the add-to-cart or wishlist button
          if (e.target.closest("[data-add-to-cart]") || e.target.closest("[data-add-to-wishlist]")) return;
          const gameId = card.dataset.gameDetail;
          showGameDetail(gameId);
        });
      });
    }

    /**
     * Handle Add to Cart button click.
     */
    async function handleAddToCart(e) {
      e.stopPropagation();
      if (!requireAuth()) return;
      const btn = e.currentTarget;
      const gameId = btn.dataset.addToCart;

      btn.disabled = true;
      const originalText = btn.textContent;
      btn.textContent = "加入中...";

      try {
        await apiFetch(ENDPOINTS.addToCart(gameId), "POST");
        Toast.success("已加入購物車！");
        Cart.refreshBadge();
      } catch (err) {
        Toast.error(err.message || "加入購物車失敗。");
        btn.disabled = false;
        btn.textContent = originalText;
      }
    }

    /**
     * Handle Add to Wishlist button click.
     */
    async function handleAddToWishlist(e) {
      e.stopPropagation();
      const btn = e.currentTarget;
      const gameId = btn.dataset.addToWishlist;

      const nowWishlisted = await Wishlist.toggle(gameId);

      if (nowWishlisted) {
        Toast.success("已加入願望清單！");
        btn.textContent = "♥ 已收藏";
        btn.style.background = "linear-gradient(135deg,#6b3a1a,#a0522d)";
      } else if (nowWishlisted === false) {
        Toast.info("已從願望清單移除");
        btn.textContent = "♡ 願望清單";
        btn.style.background = "linear-gradient(135deg,#3d6c8e,#2a475e)";
      }
      // nowWishlisted === undefined means redirect to login happened
    }

    /**
     * Show a game detail modal/overlay.
     */
    async function showGameDetail(gameId) {
      let game = allGames.find((g) => g.id === gameId);
      if (!game) {
        try {
          game = await apiFetch(ENDPOINTS.gameById(gameId));
        } catch (err) {
          Toast.error(err.message);
          return;
        }
      }
      if (!game) return;

      const overlay = document.createElement("div");
      overlay.className = "steam-modal-overlay";
      Object.assign(overlay.style, {
        position: "fixed",
        inset: "0",
        background: "rgba(0,0,0,0.85)",
        zIndex: "10000",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      });

      const hasDiscount = game.discountPercentage > 0;
      const discountedPrice = hasDiscount ? game.price * (1 - game.discountPercentage / 100) : game.price;
      const isWishlisted = Wishlist.isWishlisted(gameId);

      overlay.innerHTML = `
        <div class="steam-modal" style="
          background: #1b2838; color: #c7d5e0; border-radius: 8px;
          max-width: 700px; width: 100%; max-height: 90vh; overflow-y: auto;
          font-family: 'Segoe UI', Arial, sans-serif; position: relative;
        ">
          <button class="steam-modal-close" style="
            position: absolute; top: 12px; right: 14px; background: none;
            border: none; color: #8f98a0; font-size: 28px; cursor: pointer;
            z-index: 1; line-height: 1;
          " aria-label="Close">&times;</button>

          ${game.coverImageUrl ? `<img src="${escapeHtml(game.coverImageUrl)}" alt="${escapeHtml(game.name)}" style="width:100%;max-height:320px;object-fit:cover;border-radius:8px 8px 0 0;">` : ""}

          <div style="padding: 24px 28px;">
            <h2 style="margin:0 0 8px;color:#fff;font-size:26px;">${escapeHtml(game.name)}</h2>

            <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;flex-wrap:wrap;">
              <span style="background:#3d6c8e;color:#fff;padding:3px 10px;border-radius:4px;font-size:13px;">
                ${escapeHtml(game.type || "Unknown")}
              </span>
              <span style="color:#8f98a0;font-size:13px;">${formatDate(game.releaseDate)}</span>
              ${game.developer ? `<span style="color:#8f98a0;font-size:13px;">by ${escapeHtml(game.developer)}</span>` : ""}
            </div>

            <p style="color:#acb2b8;line-height:1.6;margin-bottom:18px;">${escapeHtml(game.description) || "沒有描述。"}</p>

            ${game.tags && game.tags.length ? `
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:18px;">
                ${game.tags.map((t) => `<span style="background:rgba(255,255,255,0.08);color:#8f98a0;padding:3px 10px;border-radius:3px;font-size:12px;">${escapeHtml(t)}</span>`).join("")}
              </div>` : ""}

            <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
              ${hasDiscount ? `
                <span style="text-decoration:line-through;color:#8f98a0;font-size:16px;">${formatPrice(game.price)}</span>
                <span style="color:#a4d007;font-size:28px;font-weight:bold;">${formatPrice(discountedPrice)}</span>
                <span style="background:#4c6b22;color:#a4d007;padding:4px 10px;border-radius:3px;font-size:14px;font-weight:bold;">
                  -${game.discountPercentage}%
                </span>
              ` : `
                <span style="color:#a4d007;font-size:28px;font-weight:bold;">${formatPrice(game.price)}</span>
              `}

              <button data-add-to-cart="${game.id}" style="
                background:linear-gradient(135deg,#75b022,#588a1b);color:#d2efa9;
                border:none;padding:10px 28px;border-radius:4px;font-size:16px;cursor:pointer;
                font-weight:bold;letter-spacing:0.5px;
              ">加入購物車</button>

              <button data-modal-wishlist="${game.id}" style="
                background:${isWishlisted ? "linear-gradient(135deg,#6b3a1a,#a0522d)" : "linear-gradient(135deg,#3d6c8e,#2a475e)"};color:#fff;
                border:none;padding:10px 20px;border-radius:4px;font-size:14px;cursor:pointer;
                font-weight:bold;
              ">${isWishlisted ? "♥ 已收藏" : "♡ 願望清單"}</button>
            </div>

            ${game.screenshotUrls && game.screenshotUrls.length ? `
              <div style="margin-top:20px;">
                <h4 style="color:#fff;margin-bottom:10px;">螢幕截圖</h4>
                <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:8px;">
                  ${game.screenshotUrls.map((url) => `<img src="${escapeHtml(url)}" style="height:120px;border-radius:4px;flex-shrink:0;cursor:pointer;" alt="Screenshot">`).join("")}
                </div>
              </div>` : ""}
          </div>
        </div>
      `;

      document.body.appendChild(overlay);

      // Close handlers
      const closeModal = () => overlay.remove();
      overlay.querySelector(".steam-modal-close").addEventListener("click", closeModal);
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeModal();
      });
      document.addEventListener("keydown", function escHandler(e) {
        if (e.key === "Escape") {
          closeModal();
          document.removeEventListener("keydown", escHandler);
        }
      });

      // Attach add-to-cart in modal
      const modalAddBtn = overlay.querySelector("[data-add-to-cart]");
      if (modalAddBtn) {
        modalAddBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!requireAuth()) return;
          const gameId = modalAddBtn.dataset.addToCart;
          modalAddBtn.disabled = true;
          modalAddBtn.textContent = "加入中...";
          try {
            await apiFetch(ENDPOINTS.addToCart(gameId), "POST");
            Toast.success("已加入購物車！");
            Cart.refreshBadge();
            modalAddBtn.textContent = "已在購物車 ✓";
            modalAddBtn.style.opacity = "0.7";
          } catch (err) {
            Toast.error(err.message || "加入購物車失敗。");
            modalAddBtn.disabled = false;
            modalAddBtn.textContent = "加入購物車";
          }
        });
      }

      // Attach wishlist in modal
      const modalWishlistBtn = overlay.querySelector("[data-modal-wishlist]");
      if (modalWishlistBtn) {
        modalWishlistBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const gameId = modalWishlistBtn.dataset.modalWishlist;
          const nowWishlisted = await Wishlist.toggle(gameId);
          if (nowWishlisted) {
            Toast.success("已加入願望清單！");
            modalWishlistBtn.textContent = "♥ 已收藏";
            modalWishlistBtn.style.background = "linear-gradient(135deg,#6b3a1a,#a0522d)";
          } else if (nowWishlisted === false) {
            Toast.info("已從願望清單移除");
            modalWishlistBtn.textContent = "♡ 願望清單";
            modalWishlistBtn.style.background = "linear-gradient(135deg,#3d6c8e,#2a475e)";
          }
        });
      }
    }

    // --- DOM helpers ---

    function _getStoreContainer() {
      return document.getElementById("steam-game-grid") || document.querySelector("[data-game-store]");
    }

    function _gameCardHtml(game) {
      const hasDiscount = game.discountPercentage > 0;
      const discountedPrice = hasDiscount ? game.price * (1 - game.discountPercentage / 100) : game.price;
      const isWishlisted = Wishlist.isWishlisted(game.id);

      return `
        <div class="steam-game-card ss-game-card" data-game-detail="${game.id}" data-game-type="${escapeHtml(game.type || '')}" style="
          background: #1b2838; border-radius: 6px; overflow: hidden; cursor: pointer;
          transition: transform 0.2s ease, box-shadow 0.2s ease; position: relative;
        " onmouseenter="this.style.transform='translateY(-4px)';this.style.boxShadow='0 8px 25px rgba(0,0,0,0.5)'"
           onmouseleave="this.style.transform='';this.style.boxShadow=''">
          ${hasDiscount ? `<div style="position:absolute;top:10px;right:10px;background:#4c6b22;color:#a4d007;padding:3px 8px;border-radius:3px;font-size:12px;font-weight:bold;z-index:1;">-${game.discountPercentage}%</div>` : ""}
          ${game.coverImageUrl
            ? `<img src="${escapeHtml(game.coverImageUrl)}" alt="${escapeHtml(game.name)}" style="width:100%;height:180px;object-fit:cover;display:block;" loading="lazy">`
            : `<div style="width:100%;height:180px;background:#2a475e;display:flex;align-items:center;justify-content:center;color:#8f98a0;font-size:40px;">&#127918;</div>`}
          <div style="padding:12px 14px;">
            <h3 style="margin:0 0 6px;color:#fff;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escapeHtml(game.name)}
            </h3>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              <span style="background:rgba(255,255,255,0.08);color:#8f98a0;padding:2px 7px;border-radius:3px;font-size:11px;">
                ${escapeHtml(game.type || "")}
              </span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <div>
                ${hasDiscount
                  ? `<span style="text-decoration:line-through;color:#8f98a0;font-size:12px;">${formatPrice(game.price)}</span>
                     <span style="color:#a4d007;font-size:18px;font-weight:bold;margin-left:6px;">${formatPrice(discountedPrice)}</span>`
                  : `<span style="color:#a4d007;font-size:18px;font-weight:bold;">${formatPrice(game.price)}</span>`}
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <button data-add-to-wishlist="${game.id}" class="steam-btn-wishlist" style="
                  background:${isWishlisted ? "linear-gradient(135deg,#6b3a1a,#a0522d)" : "linear-gradient(135deg,#3d6c8e,#2a475e)"};color:#fff;
                  border:none;padding:6px 10px;border-radius:3px;font-size:13px;
                  cursor:pointer;font-weight:bold;
                ">${isWishlisted ? "♥" : "♡"}</button>
                <button data-add-to-cart="${game.id}" class="steam-btn-add-cart" style="
                  background:linear-gradient(135deg,#75b022,#588a1b);color:#d2efa9;
                  border:none;padding:6px 14px;border-radius:3px;font-size:13px;
                  cursor:pointer;font-weight:bold;
                ">加入購物車</button>
              </div>
            </div>
          </div>
        </div>`;
    }

    function _loadingSkeleton() {
      let html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;">';
      for (let i = 0; i < 8; i++) {
        html += `
          <div style="background:#1b2838;border-radius:6px;overflow:hidden;">
            <div style="width:100%;height:180px;background:linear-gradient(110deg,#2a475e 30%,#3d6c8e 50%,#2a475e 70%);background-size:200% 100%;animation:shimmer 1.5s infinite;"></div>
            <div style="padding:12px 14px;">
              <div style="height:16px;background:#2a475e;border-radius:3px;margin-bottom:8px;width:70%;"></div>
              <div style="height:12px;background:#2a475e;border-radius:3px;width:40%;"></div>
            </div>
          </div>`;
      }
      html += '</div><style>@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}</style>';
      return html;
    }

    function _emptyState(title, subtitle) {
      return `
        <div style="text-align:center;padding:60px 20px;color:#8f98a0;">
          <div style="font-size:48px;margin-bottom:16px;">&#128269;</div>
          <h3 style="color:#c7d5e0;margin:0 0 8px;">${escapeHtml(title)}</h3>
          <p style="margin:0;font-size:14px;">${escapeHtml(subtitle)}</p>
        </div>`;
    }

    function _errorMessage(title, detail) {
      return `
        <div style="text-align:center;padding:60px 20px;color:#e74c3c;">
          <div style="font-size:48px;margin-bottom:16px;">&#9888;</div>
          <h3 style="margin:0 0 8px;">${escapeHtml(title)}</h3>
          <p style="margin:0;font-size:14px;color:#8f98a0;">${escapeHtml(detail)}</p>
        </div>`;
    }

    function _updateResultCount() {
      const el = document.getElementById("steam-result-count");
      if (el) {
        el.textContent = `找到 ${filteredGames.length} 款遊戲`;
      }
    }

    // --- Public API ---

    return {
      loadGames,
      filterByType(type) {
        currentTypeFilter = type;
        applyFilters();
      },
      search(query) {
        currentSearchQuery = query;
        applyFilters();
      },
      getGames: () => allGames,
      getFilteredGames: () => filteredGames,
    };
  })();

  /* ========================================================================
     5. SHOPPING CART MODULE
     ======================================================================== */

  const Cart = (() => {
    let cartItems = [];

    /**
     * Load cart items and render.
     */
    async function loadCart() {
      const container = _getCartContainer();
      if (!container) return;

      try {
        container.innerHTML = _cartLoadingSkeleton();
        cartItems = await apiFetch(ENDPOINTS.cartItems());
        renderCart();
      } catch (err) {
        container.innerHTML = _errorMessage("無法載入購物車", err.message);
        Toast.error(err.message);
      }
    }

    /**
     * Render the cart page content.
     */
    function renderCart() {
      const container = _getCartContainer();
      if (!container) return;

      if (cartItems.length === 0) {
        container.innerHTML = _emptyState("您的購物車是空的", "瀏覽商店來加入遊戲吧！");
        _updateCartTotal(0);
        return;
      }

      const total = cartItems.reduce((sum, item) => sum + (item.totalPrice || item.unitPrice), 0);

      container.innerHTML = `
        <div class="steam-cart-list" style="display:flex;flex-direction:column;gap:12px;">
          ${cartItems.map(_cartItemHtml).join("")}
        </div>
        <div class="steam-cart-summary" style="
          margin-top:24px;padding:20px;background:#1b2838;border-radius:8px;
          display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;
        ">
          <div>
            <span style="color:#8f98a0;font-size:14px;">預估總額：</span>
            <span id="steam-cart-total" style="color:#a4d007;font-size:28px;font-weight:bold;margin-left:12px;">
              ${formatPrice(total)}
            </span>
          </div>
          <button id="steam-checkout-btn" style="
            background:linear-gradient(135deg,#75b022,#588a1b);color:#d2efa9;
            border:none;padding:14px 40px;border-radius:4px;font-size:18px;
            cursor:pointer;font-weight:bold;letter-spacing:0.5px;
          ">為自己購買</button>
        </div>`;

      // Attach event listeners
      container.querySelectorAll("[data-remove-item]").forEach((btn) => {
        btn.addEventListener("click", handleRemoveItem);
      });

      const checkoutBtn = document.getElementById("steam-checkout-btn");
      if (checkoutBtn) {
        checkoutBtn.addEventListener("click", handleCheckout);
      }
    }

    /**
     * Remove item from cart.
     */
    async function handleRemoveItem(e) {
      const cartItemId = e.currentTarget.dataset.removeItem;
      try {
        await apiFetch(ENDPOINTS.removeFromCart(cartItemId), "DELETE");
        Toast.success("已從購物車移除");
        await loadCart();
        refreshBadge();
      } catch (err) {
        Toast.error(err.message);
      }
    }

    /**
     * Handle checkout.
     */
    async function handleCheckout() {
      if (!requireAuth()) return;
      const btn = document.getElementById("steam-checkout-btn");
      if (!btn) return;

      btn.disabled = true;
      btn.textContent = "處理中...";

      try {
        await apiFetch(ENDPOINTS.checkout(), "POST");
        Toast.success("購買成功！請至遊戲庫查看。");
        await loadCart();
        refreshBadge();
      } catch (err) {
        Toast.error(err.message);
        btn.disabled = false;
        btn.textContent = "為自己購買";
      }
    }

    /**
     * Refresh the cart badge count in the nav bar.
     */
    async function refreshBadge() {
      const badge = document.getElementById("steam-cart-badge") || document.querySelector("[data-cart-badge]");
      if (!badge) return;

      // Don't call API if user is not authenticated
      if (!isAuthenticated()) {
        badge.textContent = "0";
        badge.style.display = "none";
        return;
      }

      try {
        const items = await apiFetch(ENDPOINTS.cartItems());
        const count = items ? items.length : 0;
        badge.textContent = count;
        badge.style.display = count > 0 ? "inline-flex" : "none";
      } catch (_) {
        // silent — badge is non-critical
      }
    }

    // --- DOM helpers ---

    function _getCartContainer() {
      return document.getElementById("steam-cart-container") || document.querySelector("[data-cart-page]");
    }

    function _cartItemHtml(item) {
      const totalPrice = item.totalPrice || item.unitPrice;
      return `
        <div class="steam-cart-item" data-cart-item-id="${item.id}" style="
          display:flex;gap:16px;padding:14px;background:#1b2838;border-radius:6px;
          align-items:center;flex-wrap:wrap;
        ">
          ${item.gameCoverImageUrl
            ? `<img src="${escapeHtml(item.gameCoverImageUrl)}" alt="${escapeHtml(item.gameName)}" style="width:80px;height:50px;object-fit:cover;border-radius:4px;flex-shrink:0;">`
            : `<div style="width:80px;height:50px;background:#2a475e;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;color:#8f98a0;">&#127918;</div>`}
          <div style="flex:1;min-width:140px;">
            <h4 style="margin:0 0 4px;color:#fff;font-size:15px;">${escapeHtml(item.gameName)}</h4>
            <span style="color:#8f98a0;font-size:13px;">${formatPrice(item.unitPrice)} / 個</span>
          </div>

          <span style="color:#a4d007;font-size:18px;font-weight:bold;min-width:70px;text-align:right;">
            ${formatPrice(totalPrice)}
          </span>
          <button data-remove-item="${item.id}" style="
            background:none;border:none;color:#e74c3c;cursor:pointer;font-size:18px;padding:4px;
          " title="移除" aria-label="移除項目">&times;</button>
        </div>`;
    }

    function _cartLoadingSkeleton() {
      let html = "";
      for (let i = 0; i < 3; i++) {
        html += `
          <div style="display:flex;gap:16px;padding:14px;background:#1b2838;border-radius:6px;align-items:center;">
            <div style="width:80px;height:50px;background:#2a475e;border-radius:4px;"></div>
            <div style="flex:1;">
              <div style="height:14px;background:#2a475e;border-radius:3px;width:60%;margin-bottom:8px;"></div>
              <div style="height:10px;background:#2a475e;border-radius:3px;width:30%;"></div>
            </div>
          </div>`;
      }
      return html;
    }

    function _emptyState(title, subtitle) {
      return `
        <div style="text-align:center;padding:60px 20px;color:#8f98a0;">
          <div style="font-size:48px;margin-bottom:16px;">&#128722;</div>
          <h3 style="color:#c7d5e0;margin:0 0 8px;">${escapeHtml(title)}</h3>
          <p style="margin:0;font-size:14px;">${escapeHtml(subtitle)}</p>
          <a href="/" style="display:inline-block;margin-top:16px;color:#66c0f4;text-decoration:none;">瀏覽商店</a>
        </div>`;
    }

    function _errorMessage(title, detail) {
      return `
        <div style="text-align:center;padding:60px 20px;color:#e74c3c;">
          <div style="font-size:48px;margin-bottom:16px;">&#9888;</div>
          <h3 style="margin:0 0 8px;">${escapeHtml(title)}</h3>
          <p style="margin:0;font-size:14px;color:#8f98a0;">${escapeHtml(detail)}</p>
        </div>`;
    }

    function _updateCartTotal(total) {
      const el = document.getElementById("steam-cart-total");
      if (el) el.textContent = formatPrice(total);
    }

    // --- Public API ---

    /**
     * Add a game to the cart. Can be called from external pages (e.g., GameDetail).
     */
    async function addToCart(gameId) {
      if (!requireAuth()) return;
      await apiFetch(ENDPOINTS.addToCart(gameId), "POST");
      Toast.success("已加入購物車！");
      refreshBadge();
    }

    return {
      loadCart,
      refreshBadge,
      addToCart,
      getItems: () => cartItems,
      getContainer: _getCartContainer,
      handleCheckout,
    };
  })();

  /* ========================================================================
     6. GAME LIBRARY MODULE
     ======================================================================== */

  const Library = (() => {
    let ownedGames = [];

    /**
     * Load owned games and render.
     */
    async function loadLibrary() {
      const container = _getLibraryContainer();
      if (!container) return;

      try {
        container.innerHTML = _loadingSkeleton();
        ownedGames = await apiFetch(ENDPOINTS.ownedGames());
        renderLibrary();
      } catch (err) {
        container.innerHTML = _errorMessage("無法載入遊戲庫", err.message);
        Toast.error(err.message);
      }
    }

    /**
     * Render the game library.
     */
    function renderLibrary() {
      const container = _getLibraryContainer();
      if (!container) return;

      if (ownedGames.length === 0) {
        container.innerHTML = _emptyState("您的遊戲庫是空的", "您購買的遊戲會顯示在這裡。");
        return;
      }

      container.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;">
          ${ownedGames.map(_libraryCardHtml).join("")}
        </div>`;

      // Wire up install/uninstall/cancel buttons
      _wireInstallButtons(container);
    }

    /**
     * Wire up install/uninstall toggle buttons on library items.
     */
    function _wireInstallButtons(container) {
      // Install buttons
      container.querySelectorAll('[data-install-game]').forEach(function(btn) {
        btn.addEventListener('click', async function(e) {
          e.preventDefault();
          e.stopPropagation();
          var gameId = btn.getAttribute('data-install-game');
          if (!gameId) return;

          btn.disabled = true;
          var originalText = btn.textContent;
          btn.textContent = '安裝中...';

          try {
            await apiFetch(ENDPOINTS.install(gameId), 'POST');

            // Update the parent library item's data attribute
            var item = btn.closest('[data-game-id]');
            if (item) {
              item.setAttribute('data-installed', 'true');
            }

            // Replace button area with installed label + uninstall button
            var area = btn.closest('[data-install-area]') || btn.parentElement;
            if (area) {
              area.innerHTML = '<span class="ss-library-installed-label">已安裝 ✓</span>' +
                '<button class="ss-library-uninstall-btn" data-uninstall-game="' + gameId + '">解除安裝</button>';
            }

            Toast.success('已安裝成功！');

            // Re-apply current filter
            var activeFilter = document.querySelector('.ss-library-filter-btn.active');
            if (activeFilter) {
              activeFilter.click();
            }
          } catch (err) {
            btn.textContent = originalText;
            btn.disabled = false;
            Toast.error(err.message || '安裝失敗');
          }
        });
      });

      // Uninstall buttons
      container.querySelectorAll('[data-uninstall-game]').forEach(function(btn) {
        btn.addEventListener('click', async function(e) {
          e.preventDefault();
          e.stopPropagation();
          var gameId = btn.getAttribute('data-uninstall-game');
          if (!gameId) return;

          btn.disabled = true;
          var originalText = btn.textContent;
          btn.textContent = '解除安裝中...';

          try {
            await apiFetch(ENDPOINTS.uninstall(gameId), 'POST');

            // Update the parent library item's data attribute
            var item = btn.closest('[data-game-id]');
            if (item) {
              item.setAttribute('data-installed', 'false');
            }

            // Replace button area with install button only
            var area = btn.closest('[data-install-area]') || btn.parentElement;
            if (area) {
              area.innerHTML = '<button data-install-game="' + gameId + '" style="\n                background:#fff;color:var(--ss-accent,#3b82f6);\n                border:1px solid var(--ss-accent,#3b82f6);padding:6px 16px;border-radius:var(--ss-radius-md,4px);font-size:0.8rem;\n                cursor:pointer;font-weight:600;\n              ">安裝</button>';
              _wireInstallButtons(area); // re-wire the new install button
            }

            Toast.success('解除安裝成功！');

            // Re-apply current filter
            var activeFilter = document.querySelector('.ss-library-filter-btn.active');
            if (activeFilter) {
              activeFilter.click();
            }
          } catch (err) {
            btn.textContent = originalText;
            btn.disabled = false;
            Toast.error(err.message || '解除安裝失敗');
          }
        });
      });
    }

    // --- DOM helpers ---

    function _getLibraryContainer() {
      return document.getElementById("steam-library-container") || document.querySelector("[data-library-page]");
    }

    function _libraryCardHtml(item) {
      const gameId = item.gameId || item.id;
      const isInstalled = item.installed === true;

      return `
        <div class="ss-library-item" data-game-id="${gameId}" data-installed="${isInstalled}" style="
          background:#1b2838;border-radius:6px;overflow:hidden;transition:transform 0.2s ease;
        " onmouseenter="this.style.transform='translateY(-3px)'" onmouseleave="this.style.transform=''">
          ${item.gameCoverImageUrl
            ? `<img src="${escapeHtml(item.gameCoverImageUrl)}" alt="${escapeHtml(item.gameName)}" style="width:100%;height:150px;object-fit:cover;display:block;" loading="lazy">`
            : `<div style="width:100%;height:150px;background:#2a475e;display:flex;align-items:center;justify-content:center;color:#8f98a0;font-size:40px;">&#127918;</div>`}
          <div style="padding:12px 14px;">
            <h4 class="ss-library-item-title" style="margin:0 0 6px;color:#fff;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escapeHtml(item.gameName)}
            </h4>
            <div style="display:flex;justify-content:space-between;color:#8f98a0;font-size:12px;">
              <span>購買日期：${formatDate(item.purchaseTime)}</span>
              <span style="color:#a4d007;">${formatPrice(item.purchasePrice)}</span>
            </div>
            <div style="margin-top:10px;" data-install-area="${gameId}">
              ${isInstalled
                ? '<span class="ss-library-installed-label" style="display:inline-block;padding:6px 14px;background:#e8f5e9;border:1px solid #4caf50;color:#2e7d32;border-radius:3px;font-size:12px;font-weight:bold;">已安裝 ✓</span>' +
                  '<button data-uninstall-game="' + gameId + '" style="margin-left:6px;padding:6px 10px;background:transparent;border:1px solid #ef5350;color:#ef5350;border-radius:3px;font-size:11px;cursor:pointer;font-weight:bold;">解除安裝</button>'
                : '<button data-install-game="' + gameId + '" style="background:#fff;color:var(--ss-accent,#3b82f6);border:1px solid var(--ss-accent,#3b82f6);padding:6px 16px;border-radius:var(--ss-radius-md,4px);font-size:0.8rem;cursor:pointer;font-weight:600;">安裝</button>'}
            </div>
          </div>
        </div>`;
    }

    function _loadingSkeleton() {
      let html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;">';
      for (let i = 0; i < 6; i++) {
        html += `
          <div style="background:#1b2838;border-radius:6px;overflow:hidden;">
            <div style="width:100%;height:150px;background:linear-gradient(110deg,#2a475e 30%,#3d6c8e 50%,#2a475e 70%);background-size:200% 100%;animation:shimmer 1.5s infinite;"></div>
            <div style="padding:12px 14px;">
              <div style="height:14px;background:#2a475e;border-radius:3px;margin-bottom:8px;width:70%;"></div>
              <div style="height:10px;background:#2a475e;border-radius:3px;width:50%;"></div>
            </div>
          </div>`;
      }
      html += '</div><style>@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}</style>';
      return html;
    }

    function _emptyState(title, subtitle) {
      return `
        <div style="text-align:center;padding:60px 20px;color:#8f98a0;">
          <div style="font-size:48px;margin-bottom:16px;">&#127918;</div>
          <h3 style="color:#c7d5e0;margin:0 0 8px;">${escapeHtml(title)}</h3>
          <p style="margin:0;font-size:14px;">${escapeHtml(subtitle)}</p>
          <a href="/" style="display:inline-block;margin-top:16px;color:#66c0f4;text-decoration:none;">前往商店</a>
        </div>`;
    }

    function _errorMessage(title, detail) {
      return `
        <div style="text-align:center;padding:60px 20px;color:#e74c3c;">
          <div style="font-size:48px;margin-bottom:16px;">&#9888;</div>
          <h3 style="margin:0 0 8px;">${escapeHtml(title)}</h3>
          <p style="margin:0;font-size:14px;color:#8f98a0;">${escapeHtml(detail)}</p>
        </div>`;
    }

    // --- Public API ---

    return {
      loadLibrary,
      getOwnedGames: () => ownedGames,
      getContainer: _getLibraryContainer,
      renderLibrary,
      _wireInstallButtons,
    };
  })();

  /* ========================================================================
     7. WISHLIST MODULE
     ======================================================================== */

  const Wishlist = (() => {
    // Cache of wishlisted game IDs (loaded from server)
    let items = [];
    let _loaded = false;

    /**
     * Initialize: load wishlisted game IDs from server API.
     * Falls back to empty list if not authenticated.
     */
    async function init() {
      // Don't call API if user is not authenticated — avoids 401 redirect loop on login page
      if (!isAuthenticated()) {
        items = [];
        _loaded = false;
        return;
      }
      try {
        const data = await apiFetch(ENDPOINTS.wishlistItems());
        items = data.map(w => w.gameId);
        _loaded = true;
      } catch (_) {
        // Not authenticated or error — keep empty
        items = [];
        _loaded = false;
      }
    }

    /**
     * Synchronous init from already-loaded data.
     * Used when init() has already been called.
     */
    function initSync() {
      // Fire-and-forget load
      init();
    }

    /**
     * Toggle a game's wishlist status via API.
     * Returns true if now wishlisted, false if removed.
     */
    async function toggle(gameId) {
      if (!gameId) return false;
      if (!requireAuth()) return false;

      try {
        await apiFetch(ENDPOINTS.wishlistToggle(gameId), "POST");
        // Update local cache
        const idx = items.indexOf(gameId);
        if (idx >= 0) {
          items.splice(idx, 1);
          return false; // removed
        } else {
          items.push(gameId);
          return true; // added
        }
      } catch (err) {
        Toast.error(err.message || "願望清單操作失敗");
        return false;
      }
    }

    /**
     * Remove a game from wishlist via API.
     */
    async function remove(gameId) {
      if (!gameId) return;
      try {
        await apiFetch(ENDPOINTS.wishlistRemove(gameId), "DELETE");
        const idx = items.indexOf(gameId);
        if (idx >= 0) items.splice(idx, 1);
      } catch (err) {
        Toast.error(err.message || "移除願望清單失敗");
      }
    }

    /**
     * Check if a game is wishlisted (uses cached data).
     */
    function isWishlisted(gameId) {
      return items.indexOf(gameId) >= 0;
    }

    /**
     * Return the array of wishlisted game IDs.
     */
    function getItems() {
      return [...items];
    }

    /**
     * Return the count of wishlisted games.
     */
    function getCount() {
      return items.length;
    }

    // Initialize on creation (fire-and-forget)
    initSync();

    return {
      init,
      toggle,
      remove,
      isWishlisted,
      getItems,
      getCount,
      refreshBadge() {
        var badge = document.querySelector('[data-wishlist-badge]');
        if (badge) {
          var count = getCount();
          badge.textContent = count;
          badge.style.display = count > 0 ? 'inline-flex' : 'none';
        }
      },
    };
  })();

  /* ========================================================================
     8. INSTALLER MODULE
     ======================================================================== */

  const Installer = (() => {
    const STORAGE_KEY = "steam_installed";
    const INSTALL_DURATION = 20000;  // 20 seconds total
    const TICK_INTERVAL = 200;       // update every 200ms
    const TOTAL_STEPS = INSTALL_DURATION / TICK_INTERVAL; // 100 steps

    // In-memory install state: { gameId: { progress, intervalId } }
    const activeInstalls = {};

    // Persisted state: { gameId: "installed" | "installing_N" }
    let installState = {};

    /**
     * Load persisted install state from localStorage.
     */
    function _loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        installState = raw ? JSON.parse(raw) : {};
        if (typeof installState !== "object" || Array.isArray(installState)) installState = {};
      } catch (_) {
        installState = {};
      }
    }

    /**
     * Save install state to localStorage.
     */
    function _saveState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(installState));
      } catch (_) {
        // localStorage may be full or unavailable
      }
    }

    /**
     * Check if a game is installed.
     */
    function isInstalled(gameId) {
      return installState[gameId] === "installed";
    }

    /**
     * Check if a game is currently installing.
     */
    function isInstalling(gameId) {
      const state = installState[gameId];
      return state && state !== "installed" && state.startsWith("installing_");
    }

    /**
     * Get current install progress percentage for a game.
     */
    function getProgress(gameId) {
      const state = installState[gameId];
      if (!state || !state.startsWith("installing_")) return 0;
      const pct = parseInt(state.replace("installing_", ""), 10);
      return isNaN(pct) ? 0 : Math.min(100, Math.max(0, pct));
    }

    /**
     * Start installing a game. Runs a 20-second progress animation.
     */
    function startInstall(gameId) {
      if (!gameId) return;
      // If already installed or already installing, do nothing
      if (isInstalled(gameId)) return;
      if (isInstalling(gameId)) return;

      // Set initial state
      installState[gameId] = "installing_0";
      _saveState();

      let step = 0;

      const intervalId = setInterval(() => {
        step++;
        const progress = Math.min(100, Math.round((step / TOTAL_STEPS) * 100));

        installState[gameId] = `installing_${progress}`;
        _saveState();

        // Update any visible progress bar for this game
        _updateProgressBar(gameId, progress);

        if (step >= TOTAL_STEPS) {
          clearInterval(intervalId);
          delete activeInstalls[gameId];
          installState[gameId] = "installed";
          _saveState();

          // Update the UI for this game in the library
          _updateLibraryCard(gameId);

          Toast.success("已安裝成功！");
        }
      }, TICK_INTERVAL);

      activeInstalls[gameId] = { progress: 0, intervalId };

      // Re-render the library card to show progress bar
      _updateLibraryCard(gameId);
    }

    /**
     * Cancel an ongoing install.
     */
    function cancelInstall(gameId) {
      if (!isInstalling(gameId)) return;

      // Clear the interval
      if (activeInstalls[gameId]) {
        clearInterval(activeInstalls[gameId].intervalId);
        delete activeInstalls[gameId];
      }

      // Remove from persisted state
      delete installState[gameId];
      _saveState();

      // Update the UI
      _updateLibraryCard(gameId);

      Toast.info("已取消安裝");
    }

    /**
     * Uninstall a game.
     */
    function uninstall(gameId) {
      if (!isInstalled(gameId)) return;

      delete installState[gameId];
      _saveState();

      // Update the UI
      _updateLibraryCard(gameId);

      Toast.info("解除安裝成功");
    }

    /**
     * Update the progress bar for a specific game if visible.
     */
    function _updateProgressBar(gameId, progress) {
      const bar = document.querySelector(`[data-install-progress-bar="${gameId}"]`);
      if (bar) {
        bar.style.width = `${progress}%`;
      }
      // Also update the percentage text
      const card = document.querySelector(`[data-game-id="${gameId}"]`);
      if (card) {
        const pctSpan = card.querySelector("[data-install-pct]");
        if (pctSpan) {
          pctSpan.textContent = `安裝中... ${progress}%`;
        }
      }
    }

    /**
     * Re-render a single library card to reflect install state changes.
     */
    function _updateLibraryCard(gameId) {
      // Re-render the entire library to keep things simple and consistent
      const container = Library.getContainer();
      if (container) {
        Library.renderLibrary();
      }
    }

    /**
     * Resume any installs that were in progress when the page was reloaded.
     */
    function _resumeInstalls() {
      Object.keys(installState).forEach((gameId) => {
        if (isInstalling(gameId)) {
          const currentProgress = getProgress(gameId);
          const currentStep = Math.round((currentProgress / 100) * TOTAL_STEPS);

          if (currentProgress >= 100) {
            // Was nearly done, mark as installed
            installState[gameId] = "installed";
            _saveState();
            return;
          }

          // Resume from where we left off
          let step = currentStep;

          const intervalId = setInterval(() => {
            step++;
            const progress = Math.min(100, Math.round((step / TOTAL_STEPS) * 100));

            installState[gameId] = `installing_${progress}`;
            _saveState();

            _updateProgressBar(gameId, progress);

            if (step >= TOTAL_STEPS) {
              clearInterval(intervalId);
              delete activeInstalls[gameId];
              installState[gameId] = "installed";
              _saveState();
              _updateLibraryCard(gameId);
              Toast.success("已安裝成功！");
            }
          }, TICK_INTERVAL);

          activeInstalls[gameId] = { progress: currentProgress, intervalId };
        }
      });
    }

    // Initialize on creation
    _loadState();
    _resumeInstalls();

    return {
      isInstalled,
      isInstalling,
      startInstall,
      cancelInstall,
      uninstall,
      getProgress,
    };
  })();

  /* ========================================================================
     9. FEATURED GAMES CAROUSEL / SLIDER
     ======================================================================== */

  const Carousel = (() => {
    let games = [];
    let currentIndex = 0;
    let autoPlayTimer = null;
    let isTransitioning = false;

    /**
     * Initialize the carousel. Uses the full game list and picks the first N
     * as "featured", or any game with discountPercentage > 0.
     */
    async function init() {
      const container = _getCarouselContainer();
      if (!container) return;

      try {
        // Load all games, then select featured
        const allGames = await apiFetch(ENDPOINTS.games());
        games = _pickFeatured(allGames);

        if (games.length === 0) {
          container.innerHTML = _emptyState();
          return;
        }

        render();
        startAutoPlay();
      } catch (err) {
        container.innerHTML = _errorMessage(err.message);
      }
    }

    /**
     * Pick featured games: prefer games with discounts, then newest by release date.
     */
    function _pickFeatured(allGames) {
      if (!allGames || allGames.length === 0) return [];

      // Sort: discount games first (highest discount first), then by releaseDate desc
      const sorted = [...allGames].sort((a, b) => {
        const aDiscount = a.discountPercentage || 0;
        const bDiscount = b.discountPercentage || 0;
        if (bDiscount !== aDiscount) return bDiscount - aDiscount;
        return new Date(b.releaseDate) - new Date(a.releaseDate);
      });

      // Take up to 8 featured games
      return sorted.slice(0, 8);
    }

    /**
     * Render the carousel.
     */
    function render() {
      const container = _getCarouselContainer();
      if (!container || games.length === 0) return;

      container.innerHTML = `
        <div class="steam-carousel" style="position:relative;overflow:hidden;border-radius:8px;">
          <div class="steam-carousel-track" style="
            display:flex;transition:transform ${CAROUSEL_TRANSITION}ms ease;
          ">
            ${games.map(_slideHtml).join("")}
          </div>
          ${games.length > 1 ? `
            <button class="steam-carousel-prev" aria-label="Previous" style="
              position:absolute;left:12px;top:50%;transform:translateY(-50%);
              background:rgba(0,0,0,0.6);color:#fff;border:none;width:40px;height:40px;
              border-radius:50%;cursor:pointer;font-size:20px;z-index:2;
              display:flex;align-items:center;justify-content:center;
            ">&#10094;</button>
            <button class="steam-carousel-next" aria-label="Next" style="
              position:absolute;right:12px;top:50%;transform:translateY(-50%);
              background:rgba(0,0,0,0.6);color:#fff;border:none;width:40px;height:40px;
              border-radius:50%;cursor:pointer;font-size:20px;z-index:2;
              display:flex;align-items:center;justify-content:center;
            ">&#10095;</button>
            <div class="steam-carousel-dots" style="
              position:absolute;bottom:14px;left:50%;transform:translateX(-50%);
              display:flex;gap:8px;z-index:2;
            ">
              ${games.map((_, i) => `
                <button class="steam-carousel-dot" data-slide="${i}" style="
                  width:${i === currentIndex ? "24px" : "10px"};height:10px;
                  border-radius:5px;border:none;cursor:pointer;
                  background:${i === currentIndex ? "#fff" : "rgba(255,255,255,0.4)"};
                  transition:width 0.3s ease, background 0.3s ease;
                " aria-label="Go to slide ${i + 1}"></button>
              `).join("")}
            </div>
          ` : ""}
        </div>`;

      _updateTrackPosition();

      // Event listeners
      const prevBtn = container.querySelector(".steam-carousel-prev");
      const nextBtn = container.querySelector(".steam-carousel-next");
      if (prevBtn) prevBtn.addEventListener("click", prev);
      if (nextBtn) nextBtn.addEventListener("click", next);

      container.querySelectorAll(".steam-carousel-dot").forEach((dot) => {
        dot.addEventListener("click", () => {
          goTo(parseInt(dot.dataset.slide, 10));
        });
      });

      // Pause on hover
      const carouselEl = container.querySelector(".steam-carousel");
      if (carouselEl) {
        carouselEl.addEventListener("mouseenter", stopAutoPlay);
        carouselEl.addEventListener("mouseleave", startAutoPlay);
      }

      // Attach add-to-cart buttons in slides
      container.querySelectorAll("[data-carousel-add-to-cart]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!requireAuth()) return;
          const gameId = btn.dataset.carouselAddToCart;
          btn.disabled = true;
          btn.textContent = "加入中...";
          try {
            await apiFetch(ENDPOINTS.addToCart(gameId), "POST");
            Toast.success("已加入購物車！");
            Cart.refreshBadge();
            btn.textContent = "已在購物車 ✓";
            btn.style.opacity = "0.7";
          } catch (err) {
            Toast.error(err.message || "加入購物車失敗。");
            btn.disabled = false;
            btn.textContent = "加入購物車";
          }
        });
      });
    }

    function _slideHtml(game) {
      const hasDiscount = game.discountPercentage > 0;
      const discountedPrice = hasDiscount ? game.price * (1 - game.discountPercentage / 100) : game.price;

      return `
        <div class="steam-carousel-slide" style="
          min-width:100%;position:relative;
        ">
          ${game.coverImageUrl
            ? `<img src="${escapeHtml(game.coverImageUrl)}" alt="${escapeHtml(game.name)}" style="width:100%;height:400px;object-fit:cover;display:block;">`
            : `<div style="width:100%;height:400px;background:linear-gradient(135deg,#1b2838,#2a475e);display:flex;align-items:center;justify-content:center;color:#8f98a0;font-size:60px;">&#127918;</div>`}
          <div style="
            position:absolute;bottom:0;left:0;right:0;
            background:linear-gradient(transparent,rgba(0,0,0,0.85));
            padding:40px 30px 24px;color:#fff;
          ">
            <h2 style="margin:0 0 6px;font-size:28px;">${escapeHtml(game.name)}</h2>
            <p style="margin:0 0 14px;color:#acb2b8;font-size:14px;max-width:600px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${escapeHtml(game.description) || ""}
            </p>
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
              ${hasDiscount ? `
                <span style="text-decoration:line-through;color:#8f98a0;font-size:16px;">${formatPrice(game.price)}</span>
                <span style="color:#a4d007;font-size:24px;font-weight:bold;">${formatPrice(discountedPrice)}</span>
                <span style="background:#4c6b22;color:#a4d007;padding:4px 10px;border-radius:3px;font-size:14px;font-weight:bold;">
                  -${game.discountPercentage}%
                </span>
              ` : `
                <span style="color:#a4d007;font-size:24px;font-weight:bold;">${formatPrice(game.price)}</span>
              `}
              <button data-carousel-add-to-cart="${game.id}" style="
                background:linear-gradient(135deg,#75b022,#588a1b);color:#d2efa9;
                border:none;padding:10px 24px;border-radius:4px;font-size:15px;
                cursor:pointer;font-weight:bold;
              ">加入購物車</button>
            </div>
          </div>
        </div>`;
    }

    function _updateTrackPosition() {
      const container = _getCarouselContainer();
      if (!container) return;
      const track = container.querySelector(".steam-carousel-track");
      if (track) {
        track.style.transform = `translateX(-${currentIndex * 100}%)`;
      }
    }

    function _updateDots() {
      const container = _getCarouselContainer();
      if (!container) return;
      container.querySelectorAll(".steam-carousel-dot").forEach((dot, i) => {
        const isActive = i === currentIndex;
        dot.style.width = isActive ? "24px" : "10px";
        dot.style.background = isActive ? "#fff" : "rgba(255,255,255,0.4)";
      });
    }

    function next() {
      if (isTransitioning) return;
      isTransitioning = true;
      currentIndex = (currentIndex + 1) % games.length;
      _updateTrackPosition();
      _updateDots();
      setTimeout(() => { isTransitioning = false; }, CAROUSEL_TRANSITION);
    }

    function prev() {
      if (isTransitioning) return;
      isTransitioning = true;
      currentIndex = (currentIndex - 1 + games.length) % games.length;
      _updateTrackPosition();
      _updateDots();
      setTimeout(() => { isTransitioning = false; }, CAROUSEL_TRANSITION);
    }

    function goTo(index) {
      if (isTransitioning || index === currentIndex) return;
      isTransitioning = true;
      currentIndex = index;
      _updateTrackPosition();
      _updateDots();
      setTimeout(() => { isTransitioning = false; }, CAROUSEL_TRANSITION);
    }

    function startAutoPlay() {
      stopAutoPlay();
      autoPlayTimer = setInterval(next, CAROUSEL_INTERVAL);
    }

    function stopAutoPlay() {
      if (autoPlayTimer) {
        clearInterval(autoPlayTimer);
        autoPlayTimer = null;
      }
    }

    function _getCarouselContainer() {
      return document.getElementById("steam-carousel") || document.querySelector("[data-carousel]");
    }

    function _emptyState() {
      return `
        <div style="text-align:center;padding:60px 20px;color:#8f98a0;background:#1b2838;border-radius:8px;">
          <p>尚無精選遊戲。</p>
        </div>`;
    }

    function _errorMessage(detail) {
      return `
        <div style="text-align:center;padding:40px 20px;color:#e74c3c;background:#1b2838;border-radius:8px;">
          <p>無法載入精選遊戲：${escapeHtml(detail)}</p>
        </div>`;
    }

    // --- Public API ---

    return {
      init,
      next,
      prev,
      goTo,
      startAutoPlay,
      stopAutoPlay,
    };
  })();

  /* ========================================================================
     10. PAGE INITIALIZATION & EVENT WIRING
     ======================================================================== */

  /**
   * Auto-detect which page we're on and initialize the appropriate modules.
   * Also wires up global UI elements like search bar, filter dropdown, nav badge.
   */
  function initPage() {
    const page = _detectPage();

    switch (page) {
      case "store":
        _initStorePage();
        break;
      case "cart":
        _initCartPage();
        break;
      case "library":
        _initLibraryPage();
        break;
      case "wishlist":
        _initWishlistPage();
        break;
      default:
        // Index / home page — show carousel + store preview
        _initIndexPage();
        break;
    }

    // Always try to refresh the cart badge (if the element exists)
    Cart.refreshBadge();

    // Refresh wishlist badge if exists
    _refreshWishlistBadge();
  }

  function _detectPage() {
    // Prefer explicit data attribute on <body> or a page indicator element
    const pageAttr = document.body.dataset.steamPage ||
                     document.querySelector("[data-steam-page]")?.dataset.steamPage;
    if (pageAttr) return pageAttr;

    // Fallback: try URL path
    const path = window.location.pathname.replace(/\/+$/, "").toLowerCase();
    if (path === "/wishlist" || path.startsWith("/wishlist/")) return "wishlist";
    if (path === "/cart" || path.startsWith("/cart/")) return "cart";
    if (path === "/library" || path.startsWith("/library/")) return "library";
    if (path === "/store" || path.startsWith("/store/")) return "store";

    // Fallback: try to detect by container presence
    if (document.getElementById("steam-cart-container") || document.querySelector("[data-cart-page]")) return "cart";
    if (document.getElementById("steam-library-container") || document.querySelector("[data-library-page]")) return "library";
    if (document.getElementById("steam-wishlist-container") || document.querySelector("[data-wishlist-page]")) return "wishlist";
    if (document.getElementById("steam-game-grid") || document.querySelector("[data-game-store]")) return "store";

    // Default: index page
    return "index";
  }

  function _initIndexPage() {
    // Carousel for featured games
    Carousel.init();

    // Also load a preview of the game store (if the container exists)
    const storeContainer = document.getElementById("steam-game-grid") ||
                           document.querySelector("[data-game-store]");
    if (storeContainer) {
      GameStore.loadGames();
      _wireSearchAndFilter();
    }

    // Category filter on store page
    _wireCategoryFilter();
  }

  function _initStorePage() {
    GameStore.loadGames();
    _wireSearchAndFilter();
    _wireCategoryFilter();
  }

  function _initCartPage() {
    // Only load cart via API if the container is empty (no server-rendered content)
    const container = Cart.getContainer();
    if (container && container.querySelector("[data-cart-item-id]")) {
      // Server-rendered cart content exists — just wire up event handlers
      _wireCartEvents(container);
    } else {
      // No server-rendered content — load from API
      Cart.loadCart();
    }
  }

  /**
   * Wire up event handlers for server-rendered cart items.
   */
  function _wireCartEvents(container) {
    // Remove item buttons
    container.querySelectorAll("[data-remove-item]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const cartItemId = btn.dataset.removeItem;
        try {
          await apiFetch(ENDPOINTS.removeFromCart(cartItemId), "DELETE");
          Toast.success("已從購物車移除");
          // Reload page to reflect changes
          window.location.reload();
        } catch (err) {
          Toast.error(err.message);
        }
      });
    });

    // Checkout button
    const checkoutBtn = document.getElementById("steam-checkout-btn");
    if (checkoutBtn) {
      checkoutBtn.addEventListener("click", Cart.handleCheckout);
    }
  }

  function _initLibraryPage() {
    // Only load via API if no server-rendered content
    const container = Library.getContainer();
    if (container && container.querySelector("[data-game-id]")) {
      // Server-rendered library content exists — wire up install buttons
      Library._wireInstallButtons(container);
    } else {
      Library.loadLibrary();
    }

    // Library filter buttons (全部/已安裝/未安裝)
    document.querySelectorAll('[data-filter]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        // Update active state
        document.querySelectorAll('[data-filter]').forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');

        var filter = btn.getAttribute('data-filter');
        var items = document.querySelectorAll('.ss-library-item');

        items.forEach(function(item) {
          var show = false;
          if (filter === 'all') show = true;
          else if (filter === 'installed') show = item.getAttribute('data-installed') === 'true';
          else if (filter === 'not-installed') show = item.getAttribute('data-installed') === 'false';
          item.style.display = show ? '' : 'none';
        });
      });
    });

    // Library search
    var librarySearchInput = document.getElementById('steam-library-search');
    if (librarySearchInput) {
      librarySearchInput.addEventListener('input', function() {
        var query = this.value.toLowerCase();
        document.querySelectorAll('.ss-library-item').forEach(function(item) {
          var title = item.querySelector('.ss-library-item-title');
          var name = title ? title.textContent.toLowerCase() : '';
          item.style.display = name.includes(query) ? '' : 'none';
        });
      });
    }
  }

  /**
   * Initialize the Wishlist page.
   */
  async function _initWishlistPage() {
    const container = _getWishlistContainer();
    if (!container) return;

    // Require login for wishlist page
    if (!requireAuth()) return;

    // Show loading skeleton
    container.innerHTML = _wishlistLoadingSkeleton();

    // Fetch wishlist from API
    let wishlistData = [];
    try {
      wishlistData = await apiFetch(ENDPOINTS.wishlistItems());
    } catch (_) {
      container.innerHTML = _wishlistEmptyState();
      return;
    }

    if (!wishlistData || wishlistData.length === 0) {
      container.innerHTML = _wishlistEmptyState();
      return;
    }

    container.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;">
        ${wishlistData.map(_wishlistCardHtmlFromDto).join("")}
      </div>`;

    // Wire up Remove from Wishlist buttons
    container.querySelectorAll("[data-remove-from-wishlist]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const gameId = btn.dataset.removeFromWishlist;
        await Wishlist.remove(gameId);
        Toast.info("已從願望清單移除");
        _refreshWishlistBadge();
        // Re-render wishlist page
        _initWishlistPage();
      });
    });

    // Wire up Add to Cart buttons on wishlist
    container.querySelectorAll("[data-wishlist-add-to-cart]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!requireAuth()) return;
        const gameId = btn.dataset.wishlistAddToCart;
        btn.disabled = true;
        btn.textContent = "加入中...";
        try {
          await apiFetch(ENDPOINTS.addToCart(gameId), "POST");
          Toast.success("已加入購物車！");
          Cart.refreshBadge();
          btn.textContent = "已在購物車 ✓";
          btn.style.opacity = "0.7";
        } catch (err) {
          Toast.error(err.message || "加入購物車失敗。");
          btn.disabled = false;
          btn.textContent = "加入購物車";
        }
      });
    });
  }

  function _getWishlistContainer() {
    return document.getElementById("steam-wishlist-container") || document.querySelector("[data-wishlist-page]");
  }

  function _wishlistCardHtml(game) {
    const hasDiscount = game.discountPercentage > 0;
    const discountedPrice = hasDiscount ? game.price * (1 - game.discountPercentage / 100) : game.price;

    return _buildWishlistCardHtml(game.id, game.name, game.type, game.price, game.discountPercentage, game.coverImageUrl, hasDiscount, discountedPrice);
  }

  function _wishlistCardHtmlFromDto(item) {
    const hasDiscount = item.discountPercentage > 0;
    const discountedPrice = hasDiscount ? item.price * (1 - item.discountPercentage / 100) : item.price;

    return _buildWishlistCardHtml(item.gameId, item.gameName, item.gameType, item.price, item.discountPercentage, item.gameCoverImageUrl, hasDiscount, discountedPrice);
  }

  function _buildWishlistCardHtml(id, name, type, price, discountPercentage, coverImageUrl, hasDiscount, discountedPrice) {

    return `
      <div class="steam-wishlist-card" style="
        background:#1b2838;border-radius:6px;overflow:hidden;
        transition:transform 0.2s ease, box-shadow 0.2s ease; position:relative;
      " onmouseenter="this.style.transform='translateY(-4px)';this.style.boxShadow='0 8px 25px rgba(0,0,0,0.5)'"
         onmouseleave="this.style.transform='';this.style.boxShadow=''">
        ${hasDiscount ? `<div style="position:absolute;top:10px;right:10px;background:#4c6b22;color:#a4d007;padding:3px 8px;border-radius:3px;font-size:12px;font-weight:bold;z-index:1;">-${discountPercentage}%</div>` : ""}
        ${coverImageUrl
          ? `<img src="${escapeHtml(coverImageUrl)}" alt="${escapeHtml(name)}" style="width:100%;height:180px;object-fit:cover;display:block;" loading="lazy">`
          : `<div style="width:100%;height:180px;background:#2a475e;display:flex;align-items:center;justify-content:center;color:#8f98a0;font-size:40px;">&#127918;</div>`}
        <div style="padding:12px 14px;">
          <h3 style="margin:0 0 6px;color:#fff;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${escapeHtml(name)}
          </h3>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="background:rgba(255,255,255,0.08);color:#8f98a0;padding:2px 7px;border-radius:3px;font-size:11px;">
              ${escapeHtml(type || "")}
            </span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div>
              ${hasDiscount
                ? `<span style="text-decoration:line-through;color:#8f98a0;font-size:12px;">${formatPrice(price)}</span>
                   <span style="color:#a4d007;font-size:18px;font-weight:bold;margin-left:6px;">${formatPrice(discountedPrice)}</span>`
                : `<span style="color:#a4d007;font-size:18px;font-weight:bold;">${formatPrice(price)}</span>`}
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button data-wishlist-add-to-cart="${id}" style="
              flex:1;background:linear-gradient(135deg,#75b022,#588a1b);color:#d2efa9;
              border:none;padding:8px 12px;border-radius:3px;font-size:13px;
              cursor:pointer;font-weight:bold;
            ">加入購物車</button>
            <button data-remove-from-wishlist="${id}" style="
              background:linear-gradient(135deg,#9b1c1c,#e74c3c);color:#fff;
              border:none;padding:8px 12px;border-radius:3px;font-size:13px;
              cursor:pointer;font-weight:bold;
            ">移除</button>
          </div>
        </div>
      </div>`;
  }

  function _wishlistEmptyState() {
    return `
      <div style="text-align:center;padding:60px 20px;color:#8f98a0;">
        <div style="font-size:48px;margin-bottom:16px;">&#10084;</div>
        <h3 style="color:#c7d5e0;margin:0 0 8px;">您的願望清單是空的</h3>
        <p style="margin:0;font-size:14px;">將感興趣的遊戲加入願望清單吧！</p>
        <a href="/" style="display:inline-block;margin-top:16px;color:#66c0f4;text-decoration:none;">瀏覽商店</a>
      </div>`;
  }

  function _wishlistLoadingSkeleton() {
    let html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;">';
    for (let i = 0; i < 4; i++) {
      html += `
        <div style="background:#1b2838;border-radius:6px;overflow:hidden;">
          <div style="width:100%;height:180px;background:linear-gradient(110deg,#2a475e 30%,#3d6c8e 50%,#2a475e 70%);background-size:200% 100%;animation:shimmer 1.5s infinite;"></div>
          <div style="padding:12px 14px;">
            <div style="height:16px;background:#2a475e;border-radius:3px;margin-bottom:8px;width:70%;"></div>
            <div style="height:12px;background:#2a475e;border-radius:3px;width:40%;"></div>
          </div>
        </div>`;
    }
    html += '</div><style>@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}</style>';
    return html;
  }

  /**
   * Refresh the wishlist badge count in the nav bar (if it exists).
   */
  function _refreshWishlistBadge() {
    const badge = document.getElementById("steam-wishlist-badge") || document.querySelector("[data-wishlist-badge]");
    if (!badge) return;

    const count = Wishlist.getCount();
    badge.textContent = count;
    badge.style.display = count > 0 ? "inline-flex" : "none";
  }

  /**
   * Wire up search input and type filter dropdown events.
   */
  function _wireSearchAndFilter() {
    // Search input
    const searchInput = document.getElementById("steam-search-input") ||
                        document.querySelector("[data-search-input]");
    if (searchInput) {
      searchInput.addEventListener("input", debounce((e) => {
        GameStore.search(e.target.value.trim());
      }, 300));
    }

    // Type filter dropdown
    const filterSelect = document.getElementById("steam-type-filter") ||
                         document.querySelector("[data-type-filter]");
    if (filterSelect) {
      // Populate options if empty
      if (filterSelect.options.length <= 1) {
        GAME_TYPES.forEach((t) => {
          const opt = document.createElement("option");
          opt.value = t.value;
          opt.textContent = t.label;
          filterSelect.appendChild(opt);
        });
      }
      filterSelect.addEventListener("change", (e) => {
        GameStore.filterByType(e.target.value);
      });
    }

    // Sort dropdown (optional)
    const sortSelect = document.getElementById("steam-sort-select") ||
                       document.querySelector("[data-sort-select]");
    if (sortSelect) {
      sortSelect.addEventListener("change", (e) => {
        _sortGames(e.target.value);
      });
    }
  }

  /**
   * Sort the currently filtered games.
   */
  function _sortGames(sortBy) {
    const games = GameStore.getFilteredGames();
    switch (sortBy) {
      case "price-asc":
        games.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        games.sort((a, b) => b.price - a.price);
        break;
      case "name-asc":
        games.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        break;
      case "name-desc":
        games.sort((a, b) => (b.name || "").localeCompare(a.name || ""));
        break;
      case "release-desc":
        games.sort((a, b) => new Date(b.releaseDate) - new Date(a.releaseDate));
        break;
      case "discount-desc":
        games.sort((a, b) => (b.discountPercentage || 0) - (a.discountPercentage || 0));
        break;
      default:
        // Default: no sort change
        return;
    }
    // Re-render via the internal render — we need to access the module's render
    // Since filteredGames is a reference, the sort is in-place. Re-trigger render.
    const container = document.getElementById("steam-game-grid") || document.querySelector("[data-game-store]");
    if (container) {
      // Force re-filter which re-renders.
      GameStore.search(document.getElementById("steam-search-input")?.value || "");
    }
  }

  /**
   * Wire up category filter buttons on the store page.
   */
  function _wireCategoryFilter() {
    document.querySelectorAll('[data-category-filter]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        document.querySelectorAll('[data-category-filter]').forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');

        var type = btn.getAttribute('data-category-filter');
        document.querySelectorAll('.ss-game-card[data-game-type]').forEach(function(card) {
          if (type === 'all' || card.getAttribute('data-game-type') === type) {
            card.style.display = '';
          } else {
            card.style.display = 'none';
          }
        });
      });
    });
  }

  /* ========================================================================
     11. PUBLIC API
     ======================================================================== */

  return {
    // Modules
    GameStore,
    Cart,
    Library,
    Wishlist,
    Installer,
    Carousel,
    Toast,

    // Config
    ENDPOINTS,

    // Utilities (exposed for external use / testing)
    apiFetch,
    formatPrice,
    formatDate,
    escapeHtml,

    // Initialization
    init: initPage,

    // Convenience methods
    loadGames:   () => GameStore.loadGames(),
    loadCart:    () => Cart.loadCart(),
    loadLibrary: () => Library.loadLibrary(),
    initCarousel:() => Carousel.init(),
  };

})();

/* ==========================================================================
   AUTO-INIT on DOMContentLoaded
   ========================================================================== */

let _steamStoreInitialized = false;
function _safeInit() {
  if (_steamStoreInitialized) return;
  _steamStoreInitialized = true;
  SteamStore.init();
}

document.addEventListener("DOMContentLoaded", _safeInit);

// Also support programmatic init (in case the script loads after DOMContentLoaded)
if (document.readyState !== "loading") {
  _safeInit();
}

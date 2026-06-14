/* Global Scripts - Further Steam */
(() => {
    // Update cart badge on all pages
    window.SteamStoreUtils = {
        updateCartBadge: async function() {
            try {
                const badge = document.getElementById('steam-cart-badge');
                if (!badge) return;
                
                const response = await fetch('/api/app/shopping-cart/cart-items', {
                    credentials: 'include'
                });
                
                if (response.ok) {
                    const items = await response.json();
                    const count = items ? items.length : 0;
                    badge.textContent = count;
                    badge.style.display = count > 0 ? 'flex' : 'none';
                } else {
                    badge.style.display = 'none';
                }
            } catch {
                const badge = document.getElementById('steam-cart-badge');
                if (badge) badge.style.display = 'none';
            }
        },
        
        isLoggedIn: function() {
            const userEl = document.querySelector('[data-user-name]');
            return userEl && userEl.dataset.userName !== '';
        }
    };
})();

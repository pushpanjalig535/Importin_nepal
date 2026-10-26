import { create } from 'zustand';

export interface CartItem {
  id: string;
  platformName: string;
  productTitle: string;
  productUrl: string;
  productImageUrl?: string | null;
  variantNotes?: string | null;
  unitPriceInr: number;
  quantity: number;
  weightKg: number;
}

interface CartStore {
  items: CartItem[];
  region: 'KATHMANDU_VALLEY' | 'OUTSIDE_VALLEY';
  isLoading: boolean;
  syncWithServer: () => Promise<void>;
  addItem: (item: Omit<CartItem, 'id'>) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  updateQuantity: (id: string, quantity: number) => Promise<void>;
  setRegion: (region: 'KATHMANDU_VALLEY' | 'OUTSIDE_VALLEY') => void;
  clearCart: () => Promise<void>;
  mergeGuestCart: () => Promise<void>;
}

export const useCartStore = create<CartStore>((set, get) => {
  // Sync on initial setup if running in browser
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      get().syncWithServer();
    }, 100);

    // Re-sync immediately on auth state change (login/logout/switch user)
    window.addEventListener('auth-change', () => {
      // Clear in-memory state first to prevent leaking between accounts
      set({ items: [], isLoading: true });
      get().syncWithServer();
    });
  }

  return {
    items: [],
    region: 'KATHMANDU_VALLEY',
    isLoading: false,

    syncWithServer: async () => {
      try {
        set({ isLoading: true });
        const res = await fetch('/api/cart', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          set({ items: data.items || [], isLoading: false });
        } else {
          set({ isLoading: false });
        }
      } catch {
        set({ isLoading: false });
      }
    },

    addItem: async (newItem) => {
      // Optimistic UI update
      const tempId = `temp_${Date.now()}`;
      set((state) => {
        const existing = state.items.find(
          (i) => i.productUrl === newItem.productUrl && i.variantNotes === newItem.variantNotes
        );
        if (existing) {
          return {
            items: state.items.map((i) =>
              i.id === existing.id ? { ...i, quantity: i.quantity + newItem.quantity } : i
            ),
          };
        }
        return {
          items: [...state.items, { ...newItem, id: tempId }],
        };
      });

      try {
        const res = await fetch('/api/cart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newItem),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.items) {
            set({ items: data.items });
          }
        }
      } catch (err) {
        console.error('Failed to add item to server cart', err);
      }
    },

    removeItem: async (id) => {
      set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
      try {
        await fetch(`/api/cart?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch (err) {
        console.error('Failed to remove item from server cart', err);
      }
    },

    updateQuantity: async (id, quantity) => {
      const cleanQty = Math.max(1, quantity);
      set((state) => ({
        items: state.items.map((item) => (item.id === id ? { ...item, quantity: cleanQty } : item)),
      }));

      try {
        const res = await fetch('/api/cart', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, quantity: cleanQty }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.items) {
            set({ items: data.items });
          }
        }
      } catch (err) {
        console.error('Failed to update item quantity on server cart', err);
      }
    },

    setRegion: (region) => set({ region }),

    clearCart: async () => {
      set({ items: [] });
      try {
        await fetch('/api/cart', { method: 'DELETE' });
      } catch (err) {
        console.error('Failed to clear server cart', err);
      }
    },

    mergeGuestCart: async () => {
      try {
        const res = await fetch('/api/cart/merge', { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          if (data.items) {
            set({ items: data.items });
          }
        }
      } catch (err) {
        console.error('Failed to merge guest cart', err);
      }
    },
  };
});

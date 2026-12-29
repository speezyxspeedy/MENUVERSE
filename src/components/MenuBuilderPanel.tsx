import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  IMG_BRUNCH,
  IMG_COFFEE,
  IMG_DESSERT,
  IMG_MATCHA,
  IMG_PASTA,
} from '../data/demoCafeBliss';
import { canAddMenuItemUnderPlan, formatMoney } from '../lib/pricing';
import {
  ItemAddon,
  ItemVariant,
  MenuCategory,
  MenuItem,
  Restaurant,
  SAAS_PLANS,
} from '../types/menuverse';
import { SafeImage } from './SafeImage';

interface MenuBuilderPanelProps {
  restaurant: Restaurant;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  onSaveCategory: (
    cat: Omit<MenuCategory, 'id' | 'restaurantId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onSaveItem: (
    item: Omit<MenuItem, 'id' | 'restaurantId' | 'views' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onNavigate: (to: string) => void;
}

const IMAGE_PRESETS = [IMG_COFFEE, IMG_BRUNCH, IMG_PASTA, IMG_DESSERT, IMG_MATCHA];

export const MenuBuilderPanel: React.FC<MenuBuilderPanelProps> = ({
  restaurant,
  categories,
  menuItems,
  onSaveCategory,
  onDeleteCategory,
  onSaveItem,
  onDeleteItem,
  onNavigate,
}) => {
  const [selectedCatFilter, setSelectedCatFilter] = useState<string>('all');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | undefined>();
  const [planError, setPlanError] = useState<string | null>(null);

  // Dish Form State
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('250');
  const [discountedPrice, setDiscountedPrice] = useState('');
  const [imageUrl, setImageUrl] = useState(IMG_PASTA);
  const [isVeg, setIsVeg] = useState(true);
  const [isBestseller, setIsBestseller] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [available, setAvailable] = useState(true);
  const [prepTimeMins, setPrepTimeMins] = useState('15');
  const [variants, setVariants] = useState<ItemVariant[]>([]);
  const [addons, setAddons] = useState<ItemAddon[]>([]);
  const [savingItem, setSavingItem] = useState(false);

  const sortedCategories = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const visibleDishes =
    selectedCatFilter === 'all'
      ? menuItems
      : menuItems.filter((i) => i.categoryId === selectedCatFilter);

  const planLimit = SAAS_PLANS[restaurant.planId].maxMenuItems;

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await onSaveCategory({
      name: catName.trim(),
      description: catDesc.trim(),
      sortOrder: sortedCategories.length,
      enabled: true,
    });
    setCatName('');
    setCatDesc('');
  };

  const moveCategory = async (cat: MenuCategory, dir: -1 | 1) => {
    const idx = sortedCategories.findIndex((c) => c.id === cat.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= sortedCategories.length) return;
    const other = sortedCategories[swapIdx];
    await Promise.all([
      onSaveCategory(
        {
          name: cat.name,
          description: cat.description,
          sortOrder: other.sortOrder,
          enabled: cat.enabled,
        },
        cat.id
      ),
      onSaveCategory(
        {
          name: other.name,
          description: other.description,
          sortOrder: cat.sortOrder,
          enabled: other.enabled,
        },
        other.id
      ),
    ]);
  };

  const openNewItemModal = () => {
    setPlanError(null);
    if (!canAddMenuItemUnderPlan(restaurant.planId, menuItems.length)) {
      setPlanError(
        `Your ${SAAS_PLANS[restaurant.planId].name} plan supports up to ${planLimit} dishes. Upgrade in Billing to add more.`
      );
      return;
    }
    setEditingItemId(undefined);
    setName('');
    setCategoryId(sortedCategories[0]?.id || '');
    setDescription('');
    setPrice('250');
    setDiscountedPrice('');
    setImageUrl(IMG_PASTA);
    setIsVeg(true);
    setIsBestseller(false);
    setIsFeatured(false);
    setAvailable(true);
    setPrepTimeMins('15');
    setVariants([]);
    setAddons([]);
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: MenuItem) => {
    setPlanError(null);
    setEditingItemId(item.id);
    setName(item.name);
    setCategoryId(item.categoryId);
    setDescription(item.description || '');
    setPrice(String(item.price));
    setDiscountedPrice(
      typeof item.discountedPrice === 'number' ? String(item.discountedPrice) : ''
    );
    setImageUrl(item.imageUrl || IMG_PASTA);
    setIsVeg(item.isVeg);
    setIsBestseller(item.isBestseller);
    setIsFeatured(item.isFeatured);
    setAvailable(item.available);
    setPrepTimeMins(String(item.prepTimeMins));
    setVariants(item.variants || []);
    setAddons(item.addons || []);
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !categoryId) return;
    const p = Math.max(0, Number(price) || 0);
    const dpRaw = discountedPrice.trim();
    const dp = dpRaw ? Math.min(p, Math.max(0, Number(dpRaw) || 0)) : undefined;
    setSavingItem(true);
    try {
      await onSaveItem(
        {
          categoryId,
          name: name.trim(),
          description: description.trim(),
          price: p,
          discountedPrice: dp,
          imageUrl: imageUrl.trim(),
          isVeg,
          isBestseller,
          isFeatured,
          available,
          prepTimeMins: Math.max(0, Number(prepTimeMins) || 10),
          variants: variants.filter((v) => v.name.trim()),
          addons: addons.filter((a) => a.name.trim()),
        },
        editingItemId
      );
      setItemModalOpen(false);
    } finally {
      setSavingItem(false);
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    await onSaveItem(
      {
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        price: item.price,
        discountedPrice: item.discountedPrice,
        imageUrl: item.imageUrl,
        isVeg: item.isVeg,
        isBestseller: item.isBestseller,
        isFeatured: item.isFeatured,
        available: !item.available,
        prepTimeMins: item.prepTimeMins,
        variants: item.variants,
        addons: item.addons,
      },
      item.id
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-zinc-900">Menu Builder</h2>
          <p className="mt-1 text-sm text-zinc-600 tabular-nums">
            {menuItems.length} of {planLimit >= 10000 ? 'unlimited' : planLimit} dishes used on{' '}
            {SAAS_PLANS[restaurant.planId].name} plan.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate(`/r/${restaurant.slug}`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
          >
            Preview Menu
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={openNewItemModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Dish
          </button>
        </div>
      </div>

      {planError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {planError}
        </div>
      )}

      {/* Categories Section */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-zinc-900">Categories</h3>
        <form onSubmit={handleAddCategory} className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="New category name (e.g., Wood-Fired Pizzas)"
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
          />
          <input
            type="text"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Short description (optional)"
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Add Category
          </button>
        </form>

        <div className="mt-4 divide-y divide-zinc-100 border-t border-zinc-100">
          {sortedCategories.map((cat, idx) => (
            <div key={cat.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-zinc-900">
                  {cat.name}{' '}
                  <span className="ml-2 text-xs font-normal text-zinc-500">
                    {cat.enabled ? 'Visible' : 'Hidden'} ·{' '}
                    {menuItems.filter((i) => i.categoryId === cat.id).length} dishes
                  </span>
                </p>
                {cat.description && (
                  <p className="truncate text-xs text-zinc-500">{cat.description}</p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => moveCategory(cat, -1)}
                  disabled={idx === 0}
                  className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 cursor-pointer"
                  aria-label="Move up"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  onClick={() => moveCategory(cat, 1)}
                  disabled={idx === sortedCategories.length - 1}
                  className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 cursor-pointer"
                  aria-label="Move down"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  onClick={() =>
                    onSaveCategory(
                      {
                        name: cat.name,
                        description: cat.description,
                        sortOrder: cat.sortOrder,
                        enabled: !cat.enabled,
                      },
                      cat.id
                    )
                  }
                  className="rounded px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                >
                  {cat.enabled ? 'Hide' : 'Show'}
                </button>
                <button
                  onClick={() => onDeleteCategory(cat.id)}
                  className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 cursor-pointer"
                  aria-label="Delete category"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelectedCatFilter('all')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
            selectedCatFilter === 'all'
              ? 'bg-zinc-900 text-white'
              : 'bg-zinc-100 text-zinc-600 hover:text-zinc-900'
          }`}
        >
          All Dishes ({menuItems.length})
        </button>
        {sortedCategories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCatFilter(cat.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              selectedCatFilter === cat.id
                ? 'bg-zinc-900 text-white'
                : 'bg-zinc-100 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Dishes List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visibleDishes.map((item) => {
          const catNameLabel =
            categories.find((c) => c.id === item.categoryId)?.name || 'Uncategorized';
          return (
            <div
              key={item.id}
              className="flex gap-4 rounded-xl border border-zinc-200 bg-white p-4"
            >
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                <SafeImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="text-xs text-zinc-500">
                  {catNameLabel} · {item.isVeg ? 'Veg' : 'Non-veg'}
                  {item.isBestseller ? ' · Bestseller' : ''}
                </p>
                <h4 className="mt-0.5 truncate text-sm font-semibold text-zinc-900">
                  {item.name}
                </h4>
                <p className="mt-1 text-xs font-medium tabular-nums text-zinc-700">
                  {formatMoney(item.discountedPrice ?? item.price, restaurant.currency)}
                  {typeof item.discountedPrice === 'number' &&
                    item.discountedPrice < item.price && (
                      <span className="ml-1.5 font-normal text-zinc-400 line-through">
                        {formatMoney(item.price, restaurant.currency)}
                      </span>
                    )}
                  {item.variants.length > 0 && ` · ${item.variants.length} sizes`}
                  {item.addons.length > 0 && ` · ${item.addons.length} add-ons`}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-2 text-xs">
                  <button
                    onClick={() => openEditItemModal(item)}
                    className="font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => toggleAvailability(item)}
                    className="font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
                  >
                    {item.available ? 'Mark Sold Out' : 'Mark Available'}
                  </button>
                  <button
                    onClick={() => onDeleteItem(item.id)}
                    className="font-medium text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Dish Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <h3 className="font-display text-xl font-semibold text-zinc-900">
                {editingItemId ? 'Edit Dish' : 'Add New Dish'}
              </h3>
              <button
                onClick={() => setItemModalOpen(false)}
                className="rounded p-1 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-zinc-700">Dish Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-700">Category</label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                  >
                    {sortedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-zinc-700">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-zinc-700">Price</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-700">Discount Price</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountedPrice}
                    onChange={(e) => setDiscountedPrice(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-700">Prep Mins</label>
                  <input
                    type="number"
                    min="0"
                    max="240"
                    value={prepTimeMins}
                    onChange={(e) => setPrepTimeMins(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm tabular-nums outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-zinc-700">Food Image URL</label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none"
                />
                <div className="mt-2 flex gap-2 overflow-x-auto">
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setImageUrl(preset)}
                      className={`h-12 w-16 shrink-0 overflow-hidden rounded border-2 cursor-pointer ${
                        imageUrl === preset ? 'border-teal-700' : 'border-transparent'
                      }`}
                    >
                      <img src={preset} alt="Preset" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs text-zinc-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isVeg} onChange={(e) => setIsVeg(e.target.checked)} />
                  Vegetarian
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isBestseller}
                    onChange={(e) => setIsBestseller(e.target.checked)}
                  />
                  Bestseller
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  Featured
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={available}
                    onChange={(e) => setAvailable(e.target.checked)}
                  />
                  Available
                </label>
              </div>

              {/* Variants Builder */}
              <div className="border-t border-zinc-200 pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-zinc-900">Sizes / Variants</p>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        { id: `v_${Date.now()}`, name: '', priceDelta: 0 },
                      ])
                    }
                    className="text-xs font-medium text-teal-700 cursor-pointer"
                  >
                    + Add Variant
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {variants.map((v, idx) => (
                    <div key={v.id} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="e.g., Large (300ml)"
                        value={v.name}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                          )
                        }
                        className="flex-1 rounded border border-zinc-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        placeholder="+/- price"
                        value={v.priceDelta}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, priceDelta: Number(e.target.value) || 0 } : row
                            )
                          )
                        }
                        className="w-24 rounded border border-zinc-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2 text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add-ons Builder */}
              <div className="border-t border-zinc-200 pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-zinc-900">Add-ons / Extra Toppings</p>
                  <button
                    type="button"
                    onClick={() =>
                      setAddons((prev) => [
                        ...prev,
                        { id: `a_${Date.now()}`, name: '', price: 0 },
                      ])
                    }
                    className="text-xs font-medium text-teal-700 cursor-pointer"
                  >
                    + Add Topping
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {addons.map((a, idx) => (
                    <div key={a.id} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="e.g., Extra Cheese"
                        value={a.name}
                        onChange={(e) =>
                          setAddons((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                          )
                        }
                        className="flex-1 rounded border border-zinc-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Price"
                        value={a.price}
                        onChange={(e) =>
                          setAddons((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, price: Number(e.target.value) || 0 } : row
                            )
                          )
                        }
                        className="w-24 rounded border border-zinc-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setAddons((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2 text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingItem}
                  className="rounded-lg bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {savingItem ? 'Saving...' : editingItemId ? 'Save Changes' : 'Create Dish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
